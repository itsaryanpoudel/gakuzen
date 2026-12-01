-- =====================================================================
-- 0019: Friends (owner, Dec 2026)
-- =====================================================================
-- Students can search usernames, send friend requests, accept or decline
-- requests, and keep track of their friends (flag, level, 🔥 streak,
-- "studied today", last active).
--
-- Privacy and safety:
-- - Search needs at least 3 letters of a username and shows only
--   username, flag and level (never real names or emails). People who
--   turned off "Allow friend requests" don't appear in search.
-- - Declining is silent: the sender keeps seeing "Request sent".
-- - Up to 20 new requests per Japan day and 300 friends per person.
-- - Only the two people involved can see a request or a friendship.
--   No table access for users: everything goes through these functions.
--
-- Safe to run more than once. Changes no existing data.

create table if not exists public.friendships (
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- one row per pair of people, whoever asked first
create unique index if not exists friendships_pair
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee on public.friendships (addressee, status);
alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;

alter table public.profiles add column if not exists allow_friend_requests boolean not null default true;

-- ---------------------------------------------------------------------
-- Helpers (internal)
-- ---------------------------------------------------------------------

-- An active account by username (null if none).
create or replace function public._active_user_id(p_username text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.profiles where username = lower(trim(coalesce(p_username, ''))) and status = 'active';
$$;

-- How p_other relates to p_me: friend / sent (my request, waiting) /
-- received (their request, waiting) / none. A request I sent that was
-- declined still reads "sent" (declining is silent); one I declined reads "none".
create or replace function public._friend_relation(p_me uuid, p_other uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when f.status = 'accepted' then 'friend'
      when f.requester = p_me then 'sent'
      when f.status = 'pending' then 'received'
      else 'none'
    end
    from public.friendships f
    where (f.requester = p_me and f.addressee = p_other) or (f.requester = p_other and f.addressee = p_me)
  ), 'none');
$$;

-- Current study streak and "studied today" (same rule as My Page: a day
-- counts with a finished quiz or 10+ flashcards, Japan time).
create or replace function public._study_streak(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with days as (
    select distinct d from (
      select (s.completed_at at time zone 'Asia/Tokyo')::date as d
      from public.quiz_sessions s
      where s.user_id = p_user and s.status = 'completed' and s.completed_at is not null
      union all
      select f.day from public.flashcard_days f where f.user_id = p_user and f.cards >= 10
    ) x
  ),
  runs as (
    select max(d) as last_day, count(*)::int as len
    from (select d, d - (row_number() over (order by d))::int as grp from days) i
    group by grp
  )
  select jsonb_build_object(
    'streak', coalesce((select len from runs where last_day >= public.tokyo_today() - 1 order by last_day desc limit 1), 0),
    'studied_today', exists (select 1 from days where d = public.tokyo_today())
  );
$$;

-- What a friends list / search shows about one person.
create or replace function public._friend_card(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'username', p.username,
    'country_code', p.country_code,
    'level', (public.growth_for_user(p.id, c.lifetime) ->> 'level')::int
  )
  from public.profiles p
  cross join lateral public.credit_totals(p.id) c
  where p.id = p_user;
$$;

revoke all on function public._active_user_id(text) from public, anon, authenticated;
revoke all on function public._friend_relation(uuid, uuid) from public, anon, authenticated;
revoke all on function public._study_streak(uuid) from public, anon, authenticated;
revoke all on function public._friend_card(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Search usernames (at least 3 letters; up to 20 people)
-- ---------------------------------------------------------------------
create or replace function public.search_people(p_q text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_q text := lower(trim(coalesce(p_q, '')));
begin
  if length(v_q) < 3 or length(v_q) > 30 or v_q !~ '^[a-z0-9_.-]+$' then
    raise exception 'invalid_request';
  end if;
  return coalesce((
    select jsonb_agg(public._friend_card(p.id) || jsonb_build_object('relation', public._friend_relation(v_me, p.id))
                     order by (p.username = v_q) desc, (left(p.username, length(v_q)) = v_q) desc, p.username)
    from (
      select p.id, p.username
      from public.profiles p
      where p.status = 'active' and p.id <> v_me and p.allow_friend_requests
        and position(v_q in p.username) > 0
      order by (p.username = v_q) desc, (left(p.username, length(v_q)) = v_q) desc, p.username
      limit 20
    ) p
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------
-- How I relate to one person (the button on their My Page)
-- ---------------------------------------------------------------------
create or replace function public.friend_status(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_other uuid := public._active_user_id(p_username);
begin
  if v_other is null then
    return null;
  end if;
  if v_other = v_me then
    return jsonb_build_object('relation', 'self', 'allow', true);
  end if;
  return jsonb_build_object(
    'relation', public._friend_relation(v_me, v_other),
    'allow', (select allow_friend_requests from public.profiles where id = v_other)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Send a request (or accept theirs if they already asked me)
-- Returns: sent / accepted / already_friends / already_sent
-- ---------------------------------------------------------------------
create or replace function public.send_friend_request(p_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_other uuid := public._active_user_id(p_username);
  v_row public.friendships;
begin
  if v_other is null then
    raise exception 'user_not_found';
  end if;
  if v_other = v_me then
    raise exception 'cannot_add_self';
  end if;
  select * into v_row from public.friendships
  where (requester = v_me and addressee = v_other) or (requester = v_other and addressee = v_me);
  if found then
    if v_row.status = 'accepted' then
      return 'already_friends';
    end if;
    if v_row.requester = v_me then
      return 'already_sent';
    end if;
    -- they asked me before (waiting, or I declined it then): we become friends
    if (select count(*) from public.friendships
        where status = 'accepted' and (requester = v_me or addressee = v_me)) >= 300 then
      raise exception 'friend_limit';
    end if;
    update public.friendships set status = 'accepted', responded_at = now()
    where requester = v_other and addressee = v_me;
    return 'accepted';
  end if;
  if not (select allow_friend_requests from public.profiles where id = v_other) then
    raise exception 'not_accepting_requests';
  end if;
  if (select count(*) from public.friendships
      where requester = v_me
        and created_at >= (public.tokyo_today()::timestamp at time zone 'Asia/Tokyo')) >= 20 then
    raise exception 'friend_request_limit';
  end if;
  if (select count(*) from public.friendships
      where status = 'accepted' and (requester = v_me or addressee = v_me)) >= 300 then
    raise exception 'friend_limit';
  end if;
  insert into public.friendships (requester, addressee) values (v_me, v_other);
  return 'sent';
end;
$$;

-- Accept or decline a request someone sent me (declining is silent).
create or replace function public.respond_friend_request(p_username text, p_accept boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_other uuid := public._active_user_id(p_username);
begin
  if v_other is null or not exists (
    select 1 from public.friendships where requester = v_other and addressee = v_me and status = 'pending'
  ) then
    raise exception 'request_not_found';
  end if;
  if coalesce(p_accept, false) and (select count(*) from public.friendships
      where status = 'accepted' and (requester = v_me or addressee = v_me)) >= 300 then
    raise exception 'friend_limit';
  end if;
  update public.friendships
  set status = case when coalesce(p_accept, false) then 'accepted' else 'declined' end, responded_at = now()
  where requester = v_other and addressee = v_me and status = 'pending';
  return case when coalesce(p_accept, false) then 'accepted' else 'declined' end;
end;
$$;

-- Take back a request I sent (still waiting, or silently declined).
create or replace function public.cancel_friend_request(p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_other uuid := (select id from public.profiles where username = lower(trim(coalesce(p_username, ''))));
begin
  delete from public.friendships
  where requester = v_me and addressee = v_other and status in ('pending', 'declined');
  if not found then
    raise exception 'request_not_found';
  end if;
end;
$$;

-- Stop being friends (either person can).
create or replace function public.remove_friend(p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_other uuid := (select id from public.profiles where username = lower(trim(coalesce(p_username, ''))));
begin
  delete from public.friendships
  where status = 'accepted'
    and ((requester = v_me and addressee = v_other) or (requester = v_other and addressee = v_me));
  if not found then
    raise exception 'friend_not_found';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- My friends, requests to me, and requests I sent
-- ---------------------------------------------------------------------
create or replace function public.my_friends()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  return jsonb_build_object(
    'friends', coalesce((
      select jsonb_agg(x.card order by x.last_active desc nulls last, x.card ->> 'username')
      from (
        select public._friend_card(o.id) || public._study_streak(o.id)
                 || jsonb_build_object('last_active', pr.last_seen_at, 'since', f.responded_at) as card,
               pr.last_seen_at as last_active
        from public.friendships f
        join public.profiles o on o.id = case when f.requester = v_me then f.addressee else f.requester end
        left join public.user_presence pr on pr.user_id = o.id
        where f.status = 'accepted' and (f.requester = v_me or f.addressee = v_me) and o.status = 'active'
      ) x
    ), '[]'::jsonb),
    'received', coalesce((
      select jsonb_agg(public._friend_card(f.requester) || jsonb_build_object('at', f.created_at) order by f.created_at desc)
      from public.friendships f join public.profiles o on o.id = f.requester
      where f.addressee = v_me and f.status = 'pending' and o.status = 'active'
    ), '[]'::jsonb),
    -- declined requests still show as "sent" (declining is silent)
    'sent', coalesce((
      select jsonb_agg(public._friend_card(f.addressee) || jsonb_build_object('at', f.created_at) order by f.created_at desc)
      from public.friendships f join public.profiles o on o.id = f.addressee
      where f.requester = v_me and f.status in ('pending', 'declined') and o.status = 'active'
    ), '[]'::jsonb),
    'allow_requests', (select allow_friend_requests from public.profiles where id = v_me)
  );
end;
$$;

-- Requests waiting for me (the red number on MENU → Friends).
create or replace function public.friend_request_count()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.friendships f join public.profiles o on o.id = f.requester
  where f.addressee = auth.uid() and f.status = 'pending' and o.status = 'active';
$$;

-- Settings → "Allow friend requests".
create or replace function public.set_allow_friend_requests(p_allow boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  update public.profiles set allow_friend_requests = coalesce(p_allow, true) where id = v_me;
end;
$$;

revoke all on function public.search_people(text) from public, anon;
revoke all on function public.friend_status(text) from public, anon;
revoke all on function public.send_friend_request(text) from public, anon;
revoke all on function public.respond_friend_request(text, boolean) from public, anon;
revoke all on function public.cancel_friend_request(text) from public, anon;
revoke all on function public.remove_friend(text) from public, anon;
revoke all on function public.my_friends() from public, anon;
revoke all on function public.friend_request_count() from public, anon;
revoke all on function public.set_allow_friend_requests(boolean) from public, anon;
grant execute on function
  public.search_people(text), public.friend_status(text), public.send_friend_request(text),
  public.respond_friend_request(text, boolean), public.cancel_friend_request(text), public.remove_friend(text),
  public.my_friends(), public.friend_request_count(), public.set_allow_friend_requests(boolean)
to authenticated;

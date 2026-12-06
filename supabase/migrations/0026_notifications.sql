-- =====================================================================
-- 0026: Notifications — the 🔔 bell (owner, Dec 2026)
-- =====================================================================
-- A bell at the top of every page with a red number for new ones, and a
-- Notifications page (newest first). Opening the page marks everything as
-- seen. Shown for 60 days.
--
-- What sends a notification:
-- - Kanji Fishing: someone asks to play / asks for a pass (to every admin);
--   the answer (play: yes / no; pass: given until …, declined, ended early)
--   to the person; a reminder one day before a pass ends.
-- - Friends: a friend request to you; your request was accepted.
-- - A new level; a new badge.
-- - A new event or announcement for you (Events & Announcements).
-- - You are in a new meeting room.
--
-- Most notifications are saved when the thing happens (triggers on the
-- existing tables, so no existing function changes). Events, meeting rooms
-- and the pass reminder are read straight from their own tables, so an
-- unpublished event or a closed room disappears from the list by itself.
-- A notification can never stop the real action: any problem while saving
-- one is ignored.
--
-- Safe to run more than once. Changes no existing data. Needs 0025.

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind ~ '^[a-z_]{1,40}$'),
  -- who it is about (e.g. who sent the friend request); shown as username
  actor uuid references public.profiles (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_time on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

-- When each person last opened the Notifications page.
create table if not exists public.notification_seen (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table public.notification_seen enable row level security;
revoke all on public.notification_seen from anon, authenticated;

-- Before someone first opens the page, only things after this count as new
-- (so nobody starts with a big red number of old events).
alter table public.platform_settings add column if not exists notifications_since timestamptz;
update public.platform_settings set notifications_since = now() where id and notifications_since is null;

-- ---------------------------------------------------------------------
-- Saving notifications (internal)
-- ---------------------------------------------------------------------
create or replace function public._notify(p_user uuid, p_kind text, p_actor uuid default null, p_data jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    return;
  end if;
  insert into public.notifications (user_id, kind, actor, data)
  values (p_user, p_kind, p_actor, coalesce(p_data, '{}'::jsonb));
exception when others then
  null; -- a notification must never stop the real action
end;
$$;

-- To every active admin (except the one who did it).
create or replace function public._notify_admins(p_kind text, p_actor uuid default null, p_data jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, actor, data)
  select p.id, p_kind, p_actor, coalesce(p_data, '{}'::jsonb)
  from public.profiles p
  where p.role = 'admin' and p.status = 'active' and p.id is distinct from p_actor;
exception when others then
  null;
end;
$$;

-- Kanji Fishing: asked to play (→ admins), yes / no (→ the person).
create or replace function public._tg_notify_fishing_access()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
    perform public._notify_admins('fishing_play_request', new.user_id);
  elsif new.status in ('approved', 'declined') and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform public._notify(new.user_id, 'fishing_play_' || new.status, new.decided_by);
  end if;
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_fishing_access on public.fishing_access;
create trigger notify_fishing_access after insert or update on public.fishing_access
  for each row execute function public._tg_notify_fishing_access();

-- Kanji Fishing: asked for a pass (→ admins), declined (→ the person).
create or replace function public._tg_notify_fishing_pass_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
    perform public._notify_admins('fishing_pass_request', new.user_id);
  elsif new.status = 'declined' and (tg_op = 'INSERT' or old.status is distinct from 'declined') then
    perform public._notify(new.user_id, 'fishing_pass_declined', new.decided_by);
  end if;
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_fishing_pass_request on public.fishing_pass_requests;
create trigger notify_fishing_pass_request after insert or update on public.fishing_pass_requests
  for each row execute function public._tg_notify_fishing_pass_request();

-- Kanji Fishing: a pass given or changed (→ the person, with the end), ended early.
create or replace function public._tg_notify_fishing_pass()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.until > now() then
      perform public._notify(old.user_id, 'fishing_pass_ended', auth.uid());
    end if;
  elsif new.until > now() and (tg_op = 'INSERT' or old.until is distinct from new.until) then
    perform public._notify(new.user_id, 'fishing_pass_given', new.given_by, jsonb_build_object('until', new.until));
  end if;
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_fishing_pass on public.fishing_passes;
create trigger notify_fishing_pass after insert or update or delete on public.fishing_passes
  for each row execute function public._tg_notify_fishing_pass();

-- Friends: a request to you; your request accepted. A request taken back
-- also takes its notification away. (Declining stays silent.)
create or replace function public._tg_notify_friendship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public._notify(new.addressee, 'friend_request', new.requester);
    end if;
  elsif tg_op = 'UPDATE' then
    if new.status = 'accepted' and old.status is distinct from 'accepted' then
      perform public._notify(new.requester, 'friend_accepted', new.addressee);
    end if;
  elsif old.status in ('pending', 'declined') then
    delete from public.notifications
    where user_id = old.addressee and kind = 'friend_request' and actor = old.requester;
  end if;
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_friendship on public.friendships;
create trigger notify_friendship after insert or update or delete on public.friendships
  for each row execute function public._tg_notify_friendship();

-- A new level (credits that count for the level went up). The level never
-- goes down, so each level is announced once.
create or replace function public._tg_notify_level()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sum bigint;
  v_before int;
  v_after jsonb;
  v_min int;
begin
  select coalesce(sum(lifetime_delta), 0) into v_sum from public.credit_transactions where user_id = new.user_id;
  v_before := (public.growth_for_user(new.user_id, greatest(v_sum - new.lifetime_delta, 0)::int) ->> 'level')::int;
  v_after := public.growth_for_user(new.user_id, greatest(v_sum, 0)::int);
  if (v_after ->> 'level')::int > v_before then
    v_min := coalesce((select fishing_min_level from public.platform_settings limit 1), 5);
    perform public._notify(new.user_id, 'level_up', null, jsonb_build_object(
      'level', (v_after ->> 'level')::int,
      'name', v_after ->> 'name',
      -- just reached the Kanji Fishing level
      'fishing', v_before < v_min and (v_after ->> 'level')::int >= v_min));
  end if;
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_level on public.credit_transactions;
create trigger notify_level after insert on public.credit_transactions
  for each row when (new.lifetime_delta > 0) execute function public._tg_notify_level();

-- A new badge (not the silent ones recorded for older accounts).
create or replace function public._tg_notify_badge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._notify(new.user_id, 'badge', null, jsonb_build_object('badge', new.badge_id));
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_badge on public.badge_awards;
create trigger notify_badge after insert on public.badge_awards
  for each row when (not new.silent and new.badge_id <> '_baseline') execute function public._tg_notify_badge();

-- ---------------------------------------------------------------------
-- Reading notifications
-- ---------------------------------------------------------------------

-- Everything for one person after p_from (saved ones + events + meeting
-- rooms + the pass reminder). Internal.
create or replace function public._notification_items(p_user uuid, p_from timestamptz)
returns table (id text, kind text, at timestamptz, actor uuid, data jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select 'n' || n.id, n.kind, n.created_at, n.actor, n.data
  from public.notifications n
  where n.user_id = p_user and n.created_at > p_from
  union all
  -- events and announcements for me (as on /events); one saved with an
  -- earlier publish date counts from when it was made
  select 'e' || e.id, 'event', greatest(e.publish_at, e.created_at), e.created_by,
         jsonb_build_object('id', e.id, 'title', e.title, 'category', e.category)
  from public.events e
  where e.status in ('published', 'completed')
    and greatest(e.publish_at, e.created_at) > p_from and e.publish_at <= now()
    and e.created_by is distinct from p_user
    and public._event_targets_user(e.id, p_user)
  union all
  -- open meeting rooms I am in (by my role or by name), not the ones I made
  select 'm' || r.id, 'meeting', greatest(r.created_at, coalesce(mp.added_at, r.created_at)), r.created_by,
         jsonb_build_object('id', r.id, 'title', r.title)
  from public.meeting_rooms r
  join public.profiles me on me.id = p_user and me.status = 'active'
  left join public.meeting_room_people mp on mp.room_id = r.id and mp.user_id = p_user
  where r.status = 'open'
    and r.created_by is distinct from p_user
    and (me.role = any (r.audience_roles) or mp.user_id is not null)
    and greatest(r.created_at, coalesce(mp.added_at, r.created_at)) > p_from
  union all
  -- Kanji Fishing: my pass ends within a day (passes longer than a day)
  select 'p' || floor(extract(epoch from f.until))::bigint, 'fishing_pass_ending', f.until - interval '1 day', null::uuid,
         jsonb_build_object('until', f.until)
  from public.fishing_passes f
  where f.user_id = p_user
    and f.until > now()
    and f.until - interval '1 day' <= now()
    and f.until - interval '1 day' > f.given_at
    and f.until - interval '1 day' > p_from;
$$;

-- When this person last opened the page (or when notifications started).
create or replace function public._notifications_seen_at(p_user uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select seen_at from public.notification_seen where user_id = p_user),
    greatest((select created_at from public.profiles where id = p_user),
             coalesce((select notifications_since from public.platform_settings limit 1), now()))
  );
$$;

-- The red number on the bell.
create or replace function public.my_notification_count()
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null or not exists (select 1 from public.profiles where id = v_me and status = 'active') then
    return 0;
  end if;
  return (select count(*)::int
          from public._notification_items(v_me, greatest(public._notifications_seen_at(v_me), now() - interval '60 days')));
end;
$$;

-- The Notifications page: newest first, the last 60 days, with "new" for
-- the ones since the page was last opened. Usernames are looked up now (so
-- a changed username shows the new one).
create or replace function public.my_notifications(p_limit int default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_seen timestamptz := public._notifications_seen_at(v_me);
begin
  return jsonb_build_object(
    'seen_at', v_seen,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id, 'kind', i.kind, 'at', i.at, 'data', i.data, 'new', i.at > v_seen,
               'actor', (select p.username from public.profiles p where p.id = i.actor))
             order by i.at desc, i.id desc)
      from (
        select * from public._notification_items(v_me, now() - interval '60 days') x
        order by x.at desc, x.id desc
        limit least(greatest(coalesce(p_limit, 50), 1), 100)
      ) i
    ), '[]'::jsonb)
  );
end;
$$;

-- Opening the page: everything so far counts as seen.
create or replace function public.mark_notifications_seen()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  insert into public.notification_seen (user_id, seen_at) values (v_me, now())
  on conflict (user_id) do update set seen_at = excluded.seen_at;
end;
$$;

revoke all on function public._notify(uuid, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public._notify_admins(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public._tg_notify_fishing_access() from public, anon, authenticated;
revoke all on function public._tg_notify_fishing_pass_request() from public, anon, authenticated;
revoke all on function public._tg_notify_fishing_pass() from public, anon, authenticated;
revoke all on function public._tg_notify_friendship() from public, anon, authenticated;
revoke all on function public._tg_notify_level() from public, anon, authenticated;
revoke all on function public._tg_notify_badge() from public, anon, authenticated;
revoke all on function public._notification_items(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public._notifications_seen_at(uuid) from public, anon, authenticated;
revoke all on function public.my_notification_count() from public, anon;
revoke all on function public.my_notifications(int) from public, anon;
revoke all on function public.mark_notifications_seen() from public, anon;
grant execute on function
  public.my_notification_count(), public.my_notifications(int), public.mark_notifications_seen()
to authenticated;

-- =====================================================================
-- 0025: Kanji Fishing passes (owner, Dec 2026)
-- =====================================================================
-- An admin can let someone play Kanji Fishing for a while even below
-- level 5 (Admin → Kanji Fishing → Give a pass: 1 day, 7 days, 30 days or
-- until a chosen date). During the pass they can play without asking.
-- When it ends the normal rule is back (below level 5 = locked); their
-- fish, storage and ranking stay. Every pass given or ended is logged.
--
-- Below the level, people can press "Ask for a pass" (one tap); admins see
-- the requests in Admin → Kanji Fishing and give a pass or decline. After a
-- decline they can ask again after one day.
--
-- Safe to run more than once. Changes no existing data. Needs 0023.

create table if not exists public.fishing_passes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  until timestamptz not null,
  given_by uuid references public.profiles (id) on delete set null,
  given_at timestamptz not null default now()
);
alter table public.fishing_passes enable row level security;
revoke all on public.fishing_passes from anon, authenticated;

-- "Ask for a pass": one row per person (the latest request).
create table if not exists public.fishing_pass_requests (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null check (status in ('pending', 'given', 'declined')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);
alter table public.fishing_pass_requests enable row level security;
revoke all on public.fishing_pass_requests from anon, authenticated;

-- Who may play. A pass counts as 'approved' (the round functions need no
-- change); fishing_status shows the pass's end as pass_until.
create or replace function public._fishing_access(p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_p public.profiles;
  v_s public.platform_settings;
  v_level int;
  v_status text;
begin
  select * into v_p from public.profiles where id = p_user and status = 'active';
  if not found then
    return 'locked';
  end if;
  if v_p.role = 'admin' then
    return 'admin';
  end if;
  if exists (select 1 from public.fishing_passes where user_id = p_user and until > now()) then
    return 'approved';
  end if;
  select * into v_s from public.platform_settings limit 1;
  v_level := (public.growth_for_user(p_user, (select lifetime from public.credit_totals(p_user))) ->> 'level')::int;
  if v_level < coalesce(v_s.fishing_min_level, 5) then
    return 'locked';
  end if;
  if coalesce(v_s.fishing_auto_approve, false) then
    return 'open';
  end if;
  select status into v_status from public.fishing_access where user_id = p_user;
  return coalesce(v_status, 'none');
end;
$$;
revoke all on function public._fishing_access(uuid) from public, anon, authenticated;

-- The start screen, now with pass_until (null = no pass) and pass_request
-- ({status: pending} while waiting, {status: declined, ask_after} for a day
-- after a decline; otherwise null).
create or replace function public.fishing_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_s public.platform_settings;
begin
  select * into v_s from public.platform_settings limit 1;
  return jsonb_build_object(
    'access', public._fishing_access(v_me),
    'pass_until', (select until from public.fishing_passes where user_id = v_me and until > now()),
    'pass_request', (select jsonb_build_object('status', r.status,
                                               'ask_after', case when r.status = 'declined' then r.decided_at + interval '1 day' end)
                     from public.fishing_pass_requests r
                     where r.user_id = v_me
                       and (r.status = 'pending' or (r.status = 'declined' and r.decided_at > now() - interval '1 day'))),
    'level', (public.growth_for_user(v_me, (select lifetime from public.credit_totals(v_me))) ->> 'level')::int,
    'min_level', coalesce(v_s.fishing_min_level, 5),
    'cost', coalesce(v_s.fishing_cost, 10),
    'balance', (select spendable from public.credit_totals(v_me)),
    'storage', (select jsonb_build_object('fish', count(*), 'kg', coalesce(sum(kg), 0)) from public.fishing_catches where user_id = v_me),
    'week_kg', coalesce((select b.kg from public._fishing_kg_board(v_me) b where b.user_id = v_me), 0),
    'rank', (select b.rank from public._fishing_kg_board(v_me) b where b.user_id = v_me),
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('username', t.username, 'country_code', t.country_code, 'kg', t.kg, 'fish', t.fish,
                                          'rank', t.rank, 'me', t.user_id = v_me) order by t.rank, t.username)
      from (
        select b.user_id, b.kg, b.fish, b.rank, p.username, p.country_code
        from public._fishing_kg_board(v_me) b join public.profiles p on p.id = b.user_id
        order by b.rank, p.username
        limit 10
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- Admin → Kanji Fishing, now with the passes that are still running and
-- the pass requests waiting for an answer.
create or replace function public.admin_fishing_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.platform_settings;
begin
  perform public.require_admin();
  select * into v_s from public.platform_settings limit 1;
  return jsonb_build_object(
    'auto_approve', coalesce(v_s.fishing_auto_approve, false),
    'min_level', coalesce(v_s.fishing_min_level, 5),
    'cost', coalesce(v_s.fishing_cost, 10),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'username', p.username, 'name', btrim(p.first_name || ' ' || p.last_name), 'role', p.role, 'status', a.status,
        'level', (public.growth_for_user(p.id, (select lifetime from public.credit_totals(p.id))) ->> 'level')::int,
        'requested_at', a.requested_at, 'decided_at', a.decided_at,
        'fish', (select count(*) from public.fishing_catches c where c.user_id = p.id),
        'kg', (select coalesce(sum(kg), 0) from public.fishing_catches c where c.user_id = p.id))
        order by (a.status = 'pending') desc, a.requested_at desc)
      from public.fishing_access a join public.profiles p on p.id = a.user_id
    ), '[]'::jsonb),
    'passes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'username', p.username, 'name', btrim(p.first_name || ' ' || p.last_name), 'role', p.role,
        'level', (public.growth_for_user(p.id, (select lifetime from public.credit_totals(p.id))) ->> 'level')::int,
        'until', f.until, 'given_at', f.given_at, 'given_by', g.username,
        'fish', (select count(*) from public.fishing_catches c where c.user_id = p.id),
        'kg', (select coalesce(sum(kg), 0) from public.fishing_catches c where c.user_id = p.id))
        order by f.until)
      from public.fishing_passes f
      join public.profiles p on p.id = f.user_id
      left join public.profiles g on g.id = f.given_by
      where f.until > now()
    ), '[]'::jsonb),
    'pass_requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'username', p.username, 'name', btrim(p.first_name || ' ' || p.last_name), 'role', p.role,
        'level', (public.growth_for_user(p.id, (select lifetime from public.credit_totals(p.id))) ->> 'level')::int,
        'requested_at', r.requested_at,
        'fish', (select count(*) from public.fishing_catches c where c.user_id = p.id),
        'kg', (select coalesce(sum(kg), 0) from public.fishing_catches c where c.user_id = p.id))
        order by r.requested_at)
      from public.fishing_pass_requests r
      join public.profiles p on p.id = r.user_id
      where r.status = 'pending'
    ), '[]'::jsonb),
    'week', (select jsonb_build_object('rounds', count(*), 'kg', coalesce(sum(total_kg), 0))
             from public.fishing_games where level = 'ALL' and started_at >= public._fishing_week_start())
  );
end;
$$;

-- Give (or change) a pass: until must be in the future, at most a year ahead.
create or replace function public.admin_give_fishing_pass(p_username text, p_until timestamptz)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_user uuid := (select id from public.profiles where username = lower(btrim(coalesce(p_username, ''))) and status = 'active');
begin
  if v_user is null then
    raise exception 'user_not_found';
  end if;
  if p_until is null or p_until <= now() or p_until > now() + interval '366 days' then
    raise exception 'invalid_request';
  end if;
  insert into public.fishing_passes (user_id, until, given_by, given_at)
  values (v_user, p_until, v_admin, now())
  on conflict (user_id) do update set until = excluded.until, given_by = excluded.given_by, given_at = excluded.given_at;
  -- a request waiting from this person is answered
  update public.fishing_pass_requests set status = 'given', decided_at = now(), decided_by = v_admin
  where user_id = v_user and status = 'pending';
  perform public.log_admin_action('fishing_pass_given', v_user, null, jsonb_build_object('until', p_until));
  return p_until;
end;
$$;

-- End a pass now.
create or replace function public.admin_end_fishing_pass(p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select id from public.profiles where username = lower(btrim(coalesce(p_username, ''))));
begin
  perform public.require_admin();
  if v_user is null then
    raise exception 'user_not_found';
  end if;
  delete from public.fishing_passes where user_id = v_user;
  perform public.log_admin_action('fishing_pass_ended', v_user, null, '{}'::jsonb);
end;
$$;

-- "Ask for a pass" (below the level only; at level 5+ it's "Ask to play").
-- Returns pending, or the access if they can already play.
create or replace function public.request_fishing_pass()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_a text := public._fishing_access(v_me);
  v_r public.fishing_pass_requests;
begin
  if v_a in ('admin', 'open', 'approved') then
    return v_a;
  end if;
  if v_a <> 'locked' then
    raise exception 'invalid_request';
  end if;
  select * into v_r from public.fishing_pass_requests where user_id = v_me;
  if found and v_r.status = 'pending' then
    return 'pending';
  end if;
  if found and v_r.status = 'declined' and v_r.decided_at > now() - interval '1 day' then
    raise exception 'fishing_pass_wait';
  end if;
  insert into public.fishing_pass_requests (user_id, status) values (v_me, 'pending')
  on conflict (user_id) do update set status = 'pending', requested_at = now(), decided_at = null, decided_by = null;
  return 'pending';
end;
$$;

-- Say no to a pass request (they can ask again after a day).
create or replace function public.admin_decline_fishing_pass(p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_user uuid := (select id from public.profiles where username = lower(btrim(coalesce(p_username, ''))));
begin
  update public.fishing_pass_requests set status = 'declined', decided_at = now(), decided_by = v_admin
  where user_id = v_user and status = 'pending';
  if not found then
    raise exception 'request_not_found';
  end if;
  perform public.log_admin_action('fishing_pass_declined', v_user, null, '{}'::jsonb);
end;
$$;

revoke all on function public.fishing_status() from public, anon;
revoke all on function public.admin_fishing_overview() from public, anon;
revoke all on function public.admin_give_fishing_pass(text, timestamptz) from public, anon;
revoke all on function public.admin_end_fishing_pass(text) from public, anon;
revoke all on function public.request_fishing_pass() from public, anon;
revoke all on function public.admin_decline_fishing_pass(text) from public, anon;
grant execute on function
  public.fishing_status(), public.admin_fishing_overview(),
  public.admin_give_fishing_pass(text, timestamptz), public.admin_end_fishing_pass(text),
  public.request_fishing_pass(), public.admin_decline_fishing_pass(text)
to authenticated;

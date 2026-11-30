-- =====================================================================
-- Gakuzen — Popup announcements, a roles list, daily bonus shown once
--
-- 1. Roles list (public.roles): student, teacher, admin. profiles.role now
--    refers to this list instead of a fixed check, so a role added later
--    automatically appears in "Popup announcements → audience" and in
--    Admin → View As. (Permissions for new roles still need code.)
-- 2. Popup announcements: admins write short messages (optional title and
--    link button) for all users or chosen roles. "Show once until closed",
--    or time-based (start + end) shown once per user or on every login
--    until it ends. Who saw, closed or clicked each one is stored per user
--    (popup_receipts), so a closed popup stays closed after logging out
--    and back in, on any device.
-- 3. Daily bonus pop-up: shown once per Japan calendar day per user, on
--    whichever device opens the dashboard first (daily_activity.bonus_seen_at).
--    The bonus itself and its amount are unchanged.
--
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after
-- 0001–0011). Safe to run twice. Existing data is not changed.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Roles
-- ---------------------------------------------------------------------
create table if not exists public.roles (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,29}$'),
  name text not null check (length(trim(name)) between 1 and 40),
  description text not null default '' check (length(description) <= 300),
  sort int not null default 100,
  built_in boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.roles (key, name, description, sort, built_in) values
  ('student', 'Student', 'Takes quizzes, keeps a Study Notebook and has a My Page.', 10, true),
  ('teacher', 'Teacher', 'Everything a student has, plus their own classes and messages to them.', 20, true),
  ('admin', 'Admin', 'Full access, including the admin panel.', 30, true)
on conflict (key) do nothing;

alter table public.roles enable row level security;
drop policy if exists "logged-in users read roles" on public.roles;
create policy "logged-in users read roles" on public.roles for select to authenticated using (true);
revoke all on public.roles from anon;
grant select on public.roles to authenticated;

-- profiles.role: from a fixed list to the roles table.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles drop constraint if exists profiles_role_fkey;
alter table public.profiles
  add constraint profiles_role_fkey foreign key (role) references public.roles (key) on update cascade;

-- ---------------------------------------------------------------------
-- 2. Popup announcements
-- ---------------------------------------------------------------------
create table if not exists public.popup_announcements (
  id uuid primary key default gen_random_uuid(),
  title text check (title is null or length(trim(title)) between 1 and 120),
  message text not null check (length(trim(message)) between 1 and 2000),
  -- https://… or a page on this site (/jlpt …)
  link_url text check (link_url is null or (length(link_url) <= 500 and link_url ~ '^(https?://[^[:space:]]+|/[^[:space:]]*)$')),
  link_label text check (link_label is null or length(trim(link_label)) between 1 and 40),
  -- null = everyone; otherwise role keys (public.roles)
  audience_roles text[] check (audience_roles is null or cardinality(audience_roles) between 1 and 50),
  -- until_closed: from publishing until each user closes it (once).
  -- scheduled: between starts_at and ends_at, once per user or on every login.
  display_type text not null check (display_type in ('until_closed', 'scheduled')),
  frequency text not null default 'once' check (frequency in ('once', 'every_login')),
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'off')),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint popup_display_ok check (
    (display_type = 'until_closed' and frequency = 'once' and starts_at is null and ends_at is null)
    or (display_type = 'scheduled' and starts_at is not null and ends_at is not null and ends_at > starts_at)
  )
);
create index if not exists popup_announcements_status_idx on public.popup_announcements (status, starts_at);

-- One row per user per popup ("once") or per user per login ("every_login").
create table if not exists public.popup_receipts (
  announcement_id uuid not null references public.popup_announcements (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- 'once', or the login session id for "every login" popups
  session_key text not null check (length(session_key) between 1 and 80),
  shown_at timestamptz not null default now(),
  closed_at timestamptz,
  clicked_at timestamptz,
  primary key (announcement_id, user_id, session_key)
);
create index if not exists popup_receipts_user_idx on public.popup_receipts (user_id);

-- Only the functions below read or write these tables.
alter table public.popup_announcements enable row level security;
alter table public.popup_receipts enable row level security;
revoke all on public.popup_announcements, public.popup_receipts from anon, authenticated;

-- The current login (Supabase puts a session id in the login token; a new
-- login gets a new one, refreshing the token keeps it).
create or replace function public._login_session()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id', 'none')
$$;

-- Is the popup published and inside its dates right now?
create or replace function public._popup_live(p public.popup_announcements)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p.status = 'published'
    and (p.starts_at is null or p.starts_at <= now())
    and (p.ends_at is null or p.ends_at > now())
$$;

-- What a popup looks like to the admin: draft / off / scheduled / active / expired.
create or replace function public._popup_state(p public.popup_announcements)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p.status = 'draft' then 'draft'
    when p.status = 'off' then 'off'
    when p.starts_at is not null and p.starts_at > now() then 'scheduled'
    when p.ends_at is not null and p.ends_at <= now() then 'expired'
    else 'active'
  end
$$;

-- Popups to show the logged-in user now, oldest first (up to 10).
-- p_view_as: admins previewing the site as another role (View As) — shows
-- that role's popups and ignores the admin's own "closed" records.
create or replace function public.my_popups(p_view_as text default null)
returns table (id uuid, title text, message text, link_url text, link_label text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_role text;
  v_session text := public._login_session();
  v_preview boolean := p_view_as is not null;
begin
  select p.role into v_role from public.profiles p where p.id = v_uid;
  if v_preview then
    if v_role <> 'admin' then
      raise exception 'admin_only' using errcode = '42501';
    end if;
    if not exists (select 1 from public.roles r where r.key = p_view_as) then
      raise exception 'popup_invalid_role';
    end if;
    v_role := p_view_as;
  end if;
  return query
    select a.id, a.title, a.message, a.link_url, a.link_label
    from public.popup_announcements a
    where public._popup_live(a)
      and (a.audience_roles is null or v_role = any (a.audience_roles))
      and (v_preview or not exists (
        select 1 from public.popup_receipts r
        where r.announcement_id = a.id and r.user_id = v_uid and r.closed_at is not null
          and r.session_key = case when a.frequency = 'once' then 'once' else v_session end
      ))
    order by coalesce(a.starts_at, a.created_at), a.created_at
    limit 10;
end;
$$;

-- The user saw ('shown'), closed ('closed') or pressed the link of ('clicked') a popup.
create or replace function public.popup_mark(p_id uuid, p_event text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_a public.popup_announcements;
  v_role text;
  v_key text;
begin
  if p_event not in ('shown', 'closed', 'clicked') then
    raise exception 'invalid_event';
  end if;
  select * into v_a from public.popup_announcements where id = p_id;
  if not found or v_a.status = 'draft' then
    raise exception 'popup_not_found';
  end if;
  select role into v_role from public.profiles where id = v_uid;
  if v_a.audience_roles is not null and not (v_role = any (v_a.audience_roles)) then
    return; -- not meant for this user: nothing to record
  end if;
  v_key := case when v_a.frequency = 'once' then 'once' else public._login_session() end;
  insert into public.popup_receipts (announcement_id, user_id, session_key)
  values (p_id, v_uid, v_key)
  on conflict do nothing;
  if p_event in ('closed', 'clicked') then
    update public.popup_receipts
    set closed_at = coalesce(closed_at, now()),
        clicked_at = case when p_event = 'clicked' then coalesce(clicked_at, now()) else clicked_at end
    where announcement_id = p_id and user_id = v_uid and session_key = v_key;
  end if;
end;
$$;

-- Admin: every popup with its state and simple numbers, newest change first.
create or replace function public.admin_list_popups()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(x order by x.updated_at desc)
    from (
      select a.id, a.title, a.message, a.link_url, a.link_label, a.audience_roles, a.display_type,
             a.frequency, a.starts_at, a.ends_at, a.status, a.created_at, a.updated_at,
             public._popup_state(a) as state,
             (select username from public.profiles where id = a.created_by) as created_by_username,
             (select count(*) from public.profiles p
               where p.status = 'active' and (a.audience_roles is null or p.role = any (a.audience_roles))) as audience_size,
             (select count(distinct r.user_id) from public.popup_receipts r where r.announcement_id = a.id) as reached,
             (select count(distinct r.user_id) from public.popup_receipts r where r.announcement_id = a.id and r.closed_at is not null) as closed,
             (select count(distinct r.user_id) from public.popup_receipts r where r.announcement_id = a.id and r.clicked_at is not null) as clicked,
             (select count(*) from public.popup_receipts r where r.announcement_id = a.id) as times_shown
      from public.popup_announcements a
    ) x
  ), '[]'::jsonb);
end;
$$;

-- Admin: create (p_id null) or update a popup. p: {title, message, link_url,
-- link_label, audience_roles (null = everyone), display_type, frequency,
-- starts_at, ends_at, status ('draft' or 'published')}. Returns the id.
create or replace function public.admin_save_popup(p_id uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_title text := nullif(trim(coalesce(p ->> 'title', '')), '');
  v_message text := trim(coalesce(p ->> 'message', ''));
  v_link text := nullif(trim(coalesce(p ->> 'link_url', '')), '');
  v_label text := nullif(trim(coalesce(p ->> 'link_label', '')), '');
  v_display text := coalesce(p ->> 'display_type', 'until_closed');
  v_freq text := coalesce(p ->> 'frequency', 'once');
  v_status text := coalesce(p ->> 'status', 'draft');
  v_starts timestamptz := nullif(p ->> 'starts_at', '')::timestamptz;
  v_ends timestamptz := nullif(p ->> 'ends_at', '')::timestamptz;
  v_roles text[];
  v_id uuid;
begin
  if length(v_message) = 0 or length(v_message) > 2000 then
    raise exception 'popup_message_required';
  end if;
  if v_title is not null and length(v_title) > 120 then
    raise exception 'invalid_title';
  end if;
  if v_link is not null and (length(v_link) > 500 or v_link !~ '^(https?://[^[:space:]]+|/[^[:space:]]*)$') then
    raise exception 'popup_invalid_link';
  end if;
  if v_link is null then
    v_label := null; -- no link, no button
  elsif v_label is not null and length(v_label) > 40 then
    raise exception 'popup_invalid_link';
  end if;
  if v_display not in ('until_closed', 'scheduled') or v_freq not in ('once', 'every_login')
     or v_status not in ('draft', 'published') then
    raise exception 'invalid_event';
  end if;
  if v_display = 'until_closed' then
    v_freq := 'once';
    v_starts := null;
    v_ends := null;
  elsif v_starts is null or v_ends is null or v_ends <= v_starts then
    raise exception 'invalid_dates';
  end if;
  -- audience: null = everyone; otherwise distinct, existing role keys
  if jsonb_typeof(p -> 'audience_roles') = 'array' then
    select array_agg(distinct x order by x) into v_roles from jsonb_array_elements_text(p -> 'audience_roles') x;
    if v_roles is null or exists (select 1 from unnest(v_roles) k where not exists (select 1 from public.roles r where r.key = k)) then
      raise exception 'popup_invalid_role';
    end if;
  end if;

  if p_id is null then
    insert into public.popup_announcements (title, message, link_url, link_label, audience_roles, display_type,
                                            frequency, starts_at, ends_at, status, created_by, updated_by)
    values (v_title, v_message, v_link, v_label, v_roles, v_display, v_freq, v_starts, v_ends, v_status, v_admin, v_admin)
    returning id into v_id;
  else
    update public.popup_announcements
    set title = v_title, message = v_message, link_url = v_link, link_label = v_label, audience_roles = v_roles,
        display_type = v_display, frequency = v_freq, starts_at = v_starts, ends_at = v_ends, status = v_status,
        updated_by = v_admin, updated_at = now()
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'popup_not_found';
    end if;
  end if;
  perform public.log_admin_action('save_popup', null, null,
    jsonb_build_object('popup', v_id, 'title', coalesce(v_title, left(v_message, 60)), 'status', v_status));
  return v_id;
end;
$$;

-- Admin: turn a popup on ('published') or off ('off'), or back to 'draft'.
create or replace function public.admin_set_popup_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
begin
  if p_status not in ('draft', 'published', 'off') then
    raise exception 'invalid_event';
  end if;
  update public.popup_announcements set status = p_status, updated_by = v_admin, updated_at = now() where id = p_id;
  if not found then
    raise exception 'popup_not_found';
  end if;
  perform public.log_admin_action('set_popup_status', null, null, jsonb_build_object('popup', p_id, 'status', p_status));
end;
$$;

-- Admin: delete a popup (and its seen/closed records).
create or replace function public.admin_delete_popup(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  perform public.require_admin();
  delete from public.popup_announcements where id = p_id returning coalesce(title, left(message, 60)) into v_title;
  if v_title is null then
    raise exception 'popup_not_found';
  end if;
  perform public.log_admin_action('delete_popup', null, null, jsonb_build_object('popup', p_id, 'title', v_title));
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Daily bonus pop-up: once per day, remembered in the database
-- ---------------------------------------------------------------------
alter table public.daily_activity add column if not exists bonus_seen_at timestamptz;

-- Called when the bonus pop-up is about to be shown. Returns true only for
-- the first call of the day, so two devices or tabs can't both show it.
create or replace function public.mark_daily_bonus_seen()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  update public.daily_activity
  set bonus_seen_at = now()
  where user_id = v_uid and day = public.tokyo_today() and bonus_seen_at is null;
  return found;
end;
$$;

-- Same as before, plus daily_bonus_unseen (today's bonus if its pop-up
-- hasn't been shown yet, otherwise 0).
create or replace function public.my_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_p public.profiles;
  v_spend int;
  v_life int;
  v_bonus int;
begin
  select * into v_p from public.profiles where id = v_uid;
  select spendable, lifetime into v_spend, v_life from public.credit_totals(v_uid);
  v_bonus := coalesce((
    select spendable_delta from public.credit_transactions
    where idempotency_key = 'daily:' || v_uid || ':' || public.tokyo_today()
  ), 0);
  return jsonb_build_object(
    'username', v_p.username,
    'first_name', v_p.first_name,
    'role', v_p.role,
    'show_in_community', v_p.show_in_community,
    'preferred_language', v_p.preferred_language,
    'joined_at', v_p.created_at,
    'spendable_credits', v_spend,
    'growth', public.growth_for_credits(v_life),
    'daily_bonus_today', v_bonus,
    'daily_bonus_unseen', case
      when v_bonus > 0 and exists (
        select 1 from public.daily_activity
        where user_id = v_uid and day = public.tokyo_today() and bonus_seen_at is null
      ) then v_bonus else 0 end,
    'completed_quizzes', (
      select count(*) from public.quiz_sessions
      where user_id = v_uid and status = 'completed' and mode = 'standard'
    ),
    'notebook_count', (select count(*) from public.notebook_entries where user_id = v_uid),
    'recent', coalesce((
      select jsonb_agg(r order by r.completed_at desc) from (
        select id, scope, category, correct_count, question_count, credits_change, completed_at
        from public.quiz_sessions
        where user_id = v_uid and status = 'completed' and mode = 'standard'
        order by completed_at desc limit 5
      ) r
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------
revoke execute on function
  public._login_session(),
  public._popup_live(public.popup_announcements),
  public._popup_state(public.popup_announcements)
from public, anon, authenticated;

revoke execute on function
  public.my_popups(text),
  public.popup_mark(uuid, text),
  public.admin_list_popups(),
  public.admin_save_popup(uuid, jsonb),
  public.admin_set_popup_status(uuid, text),
  public.admin_delete_popup(uuid),
  public.mark_daily_bonus_seen(),
  public.my_summary()
from public, anon;
grant execute on function
  public.my_popups(text),
  public.popup_mark(uuid, text),
  public.admin_list_popups(),
  public.admin_save_popup(uuid, jsonb),
  public.admin_set_popup_status(uuid, text),
  public.admin_delete_popup(uuid),
  public.mark_daily_bonus_seen(),
  public.my_summary()
to authenticated;

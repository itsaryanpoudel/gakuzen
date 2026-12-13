-- =====================================================================
-- 0046: Five roles, a tick-box permissions table, and blocking features
--       for one person (owner, Dec 2026)
-- =====================================================================
-- Roles: Admin, Sub-admin, Teacher, Senior student, Student.
-- Admin → Roles & Permissions: one column per role, one row per feature.
--   "Can use"    – study features (quizzes N5–N1 one by one, flashcards, …)
--   "Can manage" – parts of the admin panel (students, credits, events, …)
-- The Admin role always has everything and cannot be limited.
-- Admin → Students → a student → "Block features": turns study features off
-- for that one person (block / unblock only; nothing is deleted).
--
-- How "Can manage" works: every admin database function already calls
-- public.require_admin(). It now also lets in someone whose role has the
-- matching tick, looked up from the name of the function that asked
-- (public.admin_function_perms). Functions not listed stay Admin-only.
-- Non-admins can never act on an Admin, a Sub-admin or themselves.
--
-- Needs 0001–0045. Safe to run more than once. No existing data changed
-- (two new roles are added; nobody's role changes).

-- ---------- roles ----------
insert into public.roles (key, name, description, sort, built_in) values
  ('senior', 'Senior student', 'A student with a few extra tasks (for example, running meeting rooms).', 15, true),
  ('subadmin', 'Sub-admin', 'Helps run the site: the admin panel parts ticked in Roles & Permissions.', 25, true)
on conflict (key) do nothing;

-- ---------- the list of permissions ----------
create table if not exists public.permissions (
  key text primary key check (key ~ '^(use|m)_[a-z0-9_]{2,30}$'),
  grp text not null check (grp in ('use', 'manage')),
  sort int not null
);
insert into public.permissions (key, grp, sort) values
  ('use_n5', 'use', 1), ('use_n4', 'use', 2), ('use_n3', 'use', 3), ('use_n2', 'use', 4), ('use_n1', 'use', 5),
  ('use_flashcards', 'use', 6), ('use_notebook', 'use', 7), ('use_fishing', 'use', 8), ('use_battle', 'use', 9),
  ('use_aquarium', 'use', 10), ('use_friends', 'use', 11), ('use_meetings', 'use', 12), ('use_community', 'use', 13),
  ('m_students', 'manage', 20), ('m_suspend', 'manage', 21), ('m_credits', 'manage', 22), ('m_events', 'manage', 23),
  ('m_meetings', 'manage', 24), ('m_questions', 'manage', 25), ('m_games', 'manage', 26), ('m_messages', 'manage', 27),
  ('m_push', 'manage', 28), ('m_coupons', 'manage', 29), ('m_logs', 'manage', 30)
on conflict (key) do nothing;
alter table public.permissions enable row level security;
drop policy if exists "logged-in users read permissions" on public.permissions;
create policy "logged-in users read permissions" on public.permissions for select to authenticated using (true);
revoke all on public.permissions from anon;
grant select on public.permissions to authenticated;

-- ---------- ticks: which role has which permission ----------
create table if not exists public.role_permissions (
  role text not null references public.roles (key) on update cascade on delete cascade,
  perm text not null references public.permissions (key) on delete cascade,
  primary key (role, perm)
);
alter table public.role_permissions enable row level security;
revoke all on public.role_permissions from anon, authenticated;

-- Starting ticks (only for a role that has none yet, so a re-run keeps the admin's choices).
insert into public.role_permissions (role, perm)
select r.role, p.key
from (values ('student'), ('senior'), ('teacher'), ('subadmin')) r (role)
join public.permissions p on p.grp = 'use' or (r.role = 'subadmin') or (r.role = 'senior' and p.key = 'm_meetings')
where not exists (select 1 from public.role_permissions x where x.role = r.role)
on conflict do nothing;

-- ---------- features blocked for one person ----------
create table if not exists public.feature_blocks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  perm text not null references public.permissions (key) on delete cascade,
  reason text check (reason is null or length(reason) <= 200),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, perm)
);
alter table public.feature_blocks enable row level security;
revoke all on public.feature_blocks from anon, authenticated;

-- ---------- checks ----------
-- Does this person have this permission? (Admin: always. Suspended: never.)
create or replace function public.user_has_perm(p_user uuid, p_perm text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select p.status = 'active' and (
      p.role = 'admin'
      or (exists (select 1 from public.role_permissions r where r.role = p.role and r.perm = p_perm)
          and not exists (select 1 from public.feature_blocks b where b.user_id = p.id and b.perm = p_perm))
    )
    from public.profiles p where p.id = p_user
  ), false);
$$;

create or replace function public.has_perm(p_perm text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.user_has_perm(auth.uid(), p_perm);
$$;

-- Admin functions a non-admin may call, and the ticks that let them (any one).
create table if not exists public.admin_function_perms (
  fn text primary key,
  perms text[] not null
);
alter table public.admin_function_perms enable row level security;
revoke all on public.admin_function_perms from anon, authenticated;
insert into public.admin_function_perms (fn, perms) values
  ('admin_list_students', '{m_students,m_suspend,m_credits}'), ('admin_get_student', '{m_students,m_suspend,m_credits}'),
  ('admin_find_people', '{m_students,m_meetings,m_events}'), ('admin_reports', '{m_students}'),
  ('admin_referral_records', '{m_students}'), ('admin_referral_users', '{m_students}'),
  ('admin_set_student_status', '{m_suspend}'),
  ('admin_adjust_credits', '{m_credits}'), ('admin_edit_credit_transaction', '{m_credits}'),
  ('admin_delete_credit_transaction', '{m_credits}'), ('admin_award_event_reward', '{m_credits}'),
  ('admin_list_events', '{m_events}'), ('admin_list_popups', '{m_events}'), ('admin_save_popup', '{m_events}'),
  ('admin_delete_popup', '{m_events}'), ('admin_set_popup_status', '{m_events}'),
  ('admin_meeting_rooms', '{m_meetings}'), ('admin_get_meeting_room', '{m_meetings}'), ('admin_save_meeting_room', '{m_meetings}'),
  ('admin_close_meeting_room', '{m_meetings}'), ('admin_reopen_meeting_room', '{m_meetings}'),
  ('admin_erase_meeting_room', '{m_meetings}'), ('admin_delete_meeting_message', '{m_meetings}'),
  ('admin_mark_meeting_exported', '{m_meetings}'), ('admin_meeting_transcript', '{m_meetings}'),
  ('admin_apply_question_import', '{m_questions}'), ('admin_update_quiz_settings', '{m_questions}'),
  ('admin_save_jlpt_exam', '{m_questions}'), ('admin_delete_jlpt_exam', '{m_questions}'),
  ('admin_fishing_overview', '{m_games}'), ('admin_fishing_activity', '{m_games}'), ('admin_fishing_leaderboard', '{m_games}'),
  ('admin_fishing_results', '{m_games}'), ('admin_decide_fishing', '{m_games}'), ('admin_decline_fishing_pass', '{m_games}'),
  ('admin_end_fishing_pass', '{m_games}'), ('admin_give_fishing_pass', '{m_games}'), ('admin_set_fishing_auto_approve', '{m_games}'),
  ('admin_set_fishing_schedule', '{m_games}'), ('admin_battle_suspects', '{m_games}'),
  ('admin_aquarium_overview', '{m_games}'), ('admin_aquarium_decor', '{m_games}'), ('admin_set_aquarium_settings', '{m_games}'),
  ('admin_set_aquarium_sell', '{m_games}'), ('admin_set_decor', '{m_games}'),
  ('admin_species_list', '{m_games}'), ('admin_save_species', '{m_games}'), ('admin_species_events', '{m_games}'),
  ('admin_save_species_event', '{m_games}'), ('admin_delete_species_event', '{m_games}'), ('admin_species_event_catches', '{m_games}'),
  ('admin_contact_messages', '{m_messages}'), ('admin_set_contact_status', '{m_messages}'), ('admin_delete_contact_message', '{m_messages}'),
  ('admin_push_overview', '{m_push}'), ('admin_push_send', '{m_push}'),
  ('admin_coupons', '{m_coupons}'), ('admin_create_coupon', '{m_coupons}'), ('admin_set_coupon_active', '{m_coupons}')
on conflict (fn) do update set perms = excluded.perms;

-- The admin check: Admin as before; others only for listed functions they have a tick for.
create or replace function public.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_ctx text;
  v_fn text;
begin
  if public.is_admin() then
    return v_uid;
  end if;
  get diagnostics v_ctx = pg_context;
  -- line 1 is this function; line 2 is the admin function that asked
  -- the first function line after require_admin itself is the caller
  v_fn := substring(substr(v_ctx, strpos(v_ctx, E'\n') + 1)
    from '(?n)^(?:PL/pgSQL|SQL) function "?(?:[a-z_0-9]+\.)?([a-z_0-9]+)');
  if v_fn is not null and exists (
       select 1 from public.admin_function_perms f
       where f.fn = v_fn and exists (select 1 from unnest(f.perms) p where public.user_has_perm(v_uid, p))) then
    return v_uid;
  end if;
  raise exception 'admin_only' using errcode = '42501';
end;
$$;

-- Non-admins may not act on an Admin, a Sub-admin or themselves. Every admin
-- action about a person is written to the Admin Log in the same step, so a
-- refusal here undoes the action too.
create or replace function public._admin_log_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.target_user_id is not null and auth.uid() is not null and not public.is_admin()
     and (new.target_user_id = auth.uid()
          or exists (select 1 from public.profiles where id = new.target_user_id and role in ('admin', 'subadmin'))) then
    raise exception 'not_allowed_on_staff';
  end if;
  return new;
end;
$$;
drop trigger if exists admin_log_guard on public.admin_logs;
create trigger admin_log_guard before insert on public.admin_logs
  for each row execute function public._admin_log_guard();

-- ---------- study features: refuse writes when the feature is off ----------
create or replace function public._use_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perm text := tg_argv[0];
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_table_name = 'quiz_sessions' then
    v_perm := case when new.mode = 'notebook' then 'use_notebook'
                   when new.scope in ('N1', 'N2', 'N3', 'N4', 'N5') then 'use_' || lower(new.scope) end;
    -- "All levels" mixes every level, so it needs all five
    if v_perm is null and new.scope = 'ALL' and (not public.has_perm('use_n1') or not public.has_perm('use_n2')
        or not public.has_perm('use_n3') or not public.has_perm('use_n4') or not public.has_perm('use_n5')) then
      raise exception 'feature_blocked';
    end if;
  elsif tg_table_name = 'fishing_battles' and tg_op = 'UPDATE' then
    -- only accepting an invitation counts (other changes are time-outs etc.)
    if not (new.status = 'playing' and old.status = 'invited') then
      return new;
    end if;
  elsif tg_table_name = 'friendships' and tg_op = 'UPDATE' then
    if new.status is not distinct from old.status then
      return new;
    end if;
  end if;
  if v_perm is not null and not public.has_perm(v_perm) then
    raise exception 'feature_blocked';
  end if;
  return new;
end;
$$;

drop trigger if exists use_guard on public.quiz_sessions;
create trigger use_guard before insert on public.quiz_sessions for each row execute function public._use_guard();
drop trigger if exists use_guard on public.flashcard_progress;
create trigger use_guard before insert or update on public.flashcard_progress for each row execute function public._use_guard('use_flashcards');
drop trigger if exists use_guard on public.fishing_games;
create trigger use_guard before insert on public.fishing_games for each row execute function public._use_guard('use_fishing');
drop trigger if exists use_guard on public.fishing_battles;
create trigger use_guard before insert or update on public.fishing_battles for each row execute function public._use_guard('use_battle');
drop trigger if exists use_guard on public.fishing_battle_catches;
create trigger use_guard before insert on public.fishing_battle_catches for each row execute function public._use_guard('use_battle');
drop trigger if exists use_guard on public.aquarium_fish;
create trigger use_guard before insert or update on public.aquarium_fish for each row execute function public._use_guard('use_aquarium');
drop trigger if exists use_guard on public.aquarium_species;
create trigger use_guard before insert or update on public.aquarium_species for each row execute function public._use_guard('use_aquarium');
drop trigger if exists use_guard on public.aquarium_decor_owned;
create trigger use_guard before insert on public.aquarium_decor_owned for each row execute function public._use_guard('use_aquarium');
drop trigger if exists use_guard on public.aquarium_decor_placed;
create trigger use_guard before insert or update on public.aquarium_decor_placed for each row execute function public._use_guard('use_aquarium');
drop trigger if exists use_guard on public.friendships;
create trigger use_guard before insert or update on public.friendships for each row execute function public._use_guard('use_friends');
drop trigger if exists use_guard on public.meeting_messages;
create trigger use_guard before insert on public.meeting_messages for each row execute function public._use_guard('use_meetings');

-- ---------- what I may use / manage (for the app) ----------
create or replace function public.my_permissions()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'role', p.role,
    'perms', coalesce((select jsonb_agg(k.key order by k.sort) from public.permissions k where public.user_has_perm(p.id, k.key)), '[]'::jsonb),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('perm', b.perm, 'reason', b.reason) order by b.perm)
                         from public.feature_blocks b where b.user_id = p.id and p.role <> 'admin'), '[]'::jsonb))
  from public.profiles p where p.id = auth.uid();
$$;

-- ---------- admin: the tick table ----------
create or replace function public.admin_role_permissions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'roles', (select jsonb_agg(jsonb_build_object('key', r.key, 'name', r.name) order by r.sort) from public.roles r),
    'perms', (select jsonb_agg(jsonb_build_object('key', k.key, 'grp', k.grp) order by k.sort) from public.permissions k),
    'ticks', coalesce((select jsonb_agg(jsonb_build_object('role', x.role, 'perm', x.perm)) from public.role_permissions x), '[]'::jsonb));
end;
$$;

-- Replaces one role's ticks with p_perms. Admin only; the Admin role cannot be changed.
create or replace function public.admin_set_role_permissions(p_role text, p_perms text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text[];
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if p_role = 'admin' or not exists (select 1 from public.roles where key = p_role) then
    raise exception 'invalid_role';
  end if;
  if exists (select 1 from unnest(coalesce(p_perms, '{}')) x where x not in (select key from public.permissions)) then
    raise exception 'invalid_request';
  end if;
  select coalesce(array_agg(perm order by perm), '{}') into v_old from public.role_permissions where role = p_role;
  delete from public.role_permissions where role = p_role;
  insert into public.role_permissions (role, perm) select distinct p_role, x from unnest(coalesce(p_perms, '{}')) x;
  perform public.log_admin_action('set_role_permissions', null, null,
    jsonb_build_object('role', p_role, 'old', v_old, 'new', (select coalesce(array_agg(perm order by perm), '{}') from public.role_permissions where role = p_role)));
end;
$$;

-- Roles: any role except Admin (Admin is given in the Supabase SQL Editor only).
create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_active_user();
  v_old text;
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if p_role = 'admin' or not exists (select 1 from public.roles where key = p_role) then
    raise exception 'invalid_role';
  end if;
  if p_user = v_admin then
    raise exception 'cannot_change_own_status';
  end if;
  select role into v_old from public.profiles where id = p_user;
  if v_old is null then
    raise exception 'student_not_found';
  end if;
  if v_old = 'admin' then
    raise exception 'cannot_change_admin';
  end if;
  update public.profiles set role = p_role where id = p_user;
  perform public.log_admin_action('set_role', p_user, null, jsonb_build_object('old', v_old, 'new', p_role));
end;
$$;

-- ---------- block features for one person ----------
create or replace function public.admin_user_blocks(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.is_admin() or public.has_perm('m_suspend') or public.has_perm('m_students')) then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('perm', b.perm, 'reason', b.reason, 'created_at', b.created_at) order by b.perm)
                   from public.feature_blocks b where b.user_id = p_user), '[]'::jsonb);
end;
$$;

-- Sets exactly which study features are blocked for p_user (empty = none).
create or replace function public.admin_set_user_blocks(p_user uuid, p_perms text[], p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_old text[];
  v_new text[] := coalesce((select array_agg(distinct x order by x) from unnest(coalesce(p_perms, '{}')) x), '{}');
begin
  if not (public.is_admin() or public.has_perm('m_suspend')) then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'student_not_found';
  end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then
    raise exception 'cannot_change_admin';
  end if;
  if exists (select 1 from unnest(v_new) x where x not in (select key from public.permissions where grp = 'use'))
     or length(coalesce(p_reason, '')) > 200 then
    raise exception 'invalid_request';
  end if;
  select coalesce(array_agg(perm order by perm), '{}') into v_old from public.feature_blocks where user_id = p_user;
  if v_old = v_new then
    return public.admin_user_blocks(p_user);
  end if;
  delete from public.feature_blocks where user_id = p_user and not (perm = any (v_new));
  insert into public.feature_blocks (user_id, perm, reason, created_by)
  select p_user, x, nullif(btrim(coalesce(p_reason, '')), ''), v_me from unnest(v_new) x
  on conflict (user_id, perm) do update set reason = excluded.reason;
  -- logged with the person (this also stops non-admins blocking staff or themselves)
  perform public.log_admin_action('set_feature_blocks', p_user, p_reason, jsonb_build_object('old', v_old, 'new', v_new));
  return public.admin_user_blocks(p_user);
end;
$$;

-- Everyone with something blocked.
create or replace function public.admin_blocked_people()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.is_admin() or public.has_perm('m_suspend')) then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'role', p.role, 'perms', x.perms, 'since', x.since) order by x.since desc)
    from (select user_id, array_agg(perm order by perm) as perms, min(created_at) as since from public.feature_blocks group by user_id) x
    join public.profiles p on p.id = x.user_id), '[]'::jsonb);
end;
$$;

-- ---------- reading for Sub-admins (the admin pages read these tables) ----------
drop policy if exists "managers read profiles" on public.profiles;
create policy "managers read profiles" on public.profiles for select to authenticated
  using (public.has_perm('m_students') or public.has_perm('m_suspend') or public.has_perm('m_credits'));
drop policy if exists "managers read quiz sessions" on public.quiz_sessions;
create policy "managers read quiz sessions" on public.quiz_sessions for select to authenticated using (public.has_perm('m_students'));
drop policy if exists "managers read quiz answers" on public.quiz_answers;
create policy "managers read quiz answers" on public.quiz_answers for select to authenticated using (public.has_perm('m_students'));
drop policy if exists "managers read notebooks" on public.notebook_entries;
create policy "managers read notebooks" on public.notebook_entries for select to authenticated using (public.has_perm('m_students'));
drop policy if exists "managers read credits" on public.credit_transactions;
create policy "managers read credits" on public.credit_transactions for select to authenticated
  using (public.has_perm('m_students') or public.has_perm('m_credits') or public.has_perm('m_events'));
drop policy if exists "managers read questions" on public.questions;
create policy "managers read questions" on public.questions for select to authenticated using (public.has_perm('m_questions'));
drop policy if exists "managers read admin log" on public.admin_logs;
create policy "managers read admin log" on public.admin_logs for select to authenticated using (public.has_perm('m_logs'));

-- ---------- Events & Announcements for people with the "m_events" tick ----------
-- (same as 0006, with "admin" widened to Admin or the tick)
create or replace function public.event_visible(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or public.has_perm('m_events')
    or public._event_owner(p_event)
    or exists (
      select 1 from public.events e
      where e.id = p_event
        and e.status in ('published', 'completed')
        and e.publish_at <= now()
        and public._event_targets_user(e.id, auth.uid())
    );
$$;

create or replace function public._can_manage_event(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or public.has_perm('m_events') or exists (
    select 1 from public.events e
    join public.profiles p on p.id = auth.uid()
    where e.id = p_event and e.created_by = auth.uid()
      and p.role = 'teacher' and p.status = 'active'
  );
$$;

create or replace function public.save_event(p_id uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_role text;
  v_admin boolean;
  v_id uuid := p_id;
  v_title text := trim(coalesce(p ->> 'title', ''));
  v_desc text := coalesce(p ->> 'description', '');
  v_category text := coalesce(p ->> 'category', 'announcement');
  v_audience text := coalesce(p ->> 'audience', 'everyone');
  v_status text := coalesce(p ->> 'status', 'draft');
  v_image text := nullif(trim(coalesce(p ->> 'image_path', '')), '');
  v_reward int := nullif(trim(coalesce(p ->> 'reward_credits', '')), '')::int;
  v_starts timestamptz := public._parse_ts(p, 'starts_at');
  v_ends timestamptz := public._parse_ts(p, 'ends_at');
  v_publish timestamptz := coalesce(public._parse_ts(p, 'publish_at'), now());
  v_confirm boolean := coalesce((p ->> 'requires_confirmation')::boolean, false);
  v_confirm_by timestamptz := public._parse_ts(p, 'confirm_by');
  v_classes uuid[] := coalesce(array(select (jsonb_array_elements_text(coalesce(p -> 'class_ids', '[]'::jsonb)))::uuid), '{}');
  v_students uuid[] := coalesce(array(select (jsonb_array_elements_text(coalesce(p -> 'student_ids', '[]'::jsonb)))::uuid), '{}');
  v_old public.events;
begin
  select role into v_role from public.profiles where id = v_uid;
  v_admin := v_role = 'admin' or public.has_perm('m_events');
  if not v_admin and v_role <> 'teacher' then
    raise exception 'teacher_only' using errcode = '42501';
  end if;

  if length(v_title) < 1 or length(v_title) > 150 then
    raise exception 'invalid_title';
  end if;
  if v_status not in ('draft', 'published', 'completed') then
    raise exception 'invalid_status';
  end if;
  if v_audience not in ('everyone', 'classes', 'students') then
    raise exception 'invalid_audience';
  end if;
  if v_ends is not null and v_starts is not null and v_ends < v_starts then
    raise exception 'invalid_dates';
  end if;

  -- Teachers: plain messages to their own classes/students only.
  if not v_admin then
    v_category := 'announcement';
    v_image := null;
    v_reward := null;
    if v_audience = 'everyone' then
      raise exception 'teacher_audience';
    end if;
    if exists (
      select 1 from unnest(v_classes) c
      where not exists (select 1 from public.classes k where k.id = c and k.teacher_id = v_uid)
    ) then
      raise exception 'teacher_audience';
    end if;
    if exists (select 1 from unnest(v_students) s where not public.teaches(s)) then
      raise exception 'teacher_audience';
    end if;
  end if;

  if v_audience = 'classes' then
    v_students := '{}';
    if cardinality(v_classes) = 0 or exists (select 1 from unnest(v_classes) c where not exists (select 1 from public.classes k where k.id = c)) then
      raise exception 'choose_audience';
    end if;
  elsif v_audience = 'students' then
    v_classes := '{}';
    if cardinality(v_students) = 0 or exists (select 1 from unnest(v_students) s where not exists (select 1 from public.profiles x where x.id = s)) then
      raise exception 'choose_audience';
    end if;
  else
    v_classes := '{}';
    v_students := '{}';
  end if;

  if v_id is null then
    insert into public.events (title, description, category, image_path, reward_credits, starts_at, ends_at,
      publish_at, audience, requires_confirmation, confirm_by, status, created_by, created_by_role, updated_by)
    values (v_title, v_desc, v_category, v_image, v_reward, v_starts, v_ends, v_publish, v_audience,
      v_confirm, v_confirm_by, v_status, v_uid, case when v_admin then 'admin' else 'teacher' end, v_uid)
    returning id into v_id;
  else
    select * into v_old from public.events where id = v_id for update;
    if not found or not public._can_manage_event(v_id) then
      raise exception 'event_not_found';
    end if;
    -- A draft that is published now counts as new (unless it is scheduled for later).
    if v_old.status = 'draft' and v_status <> 'draft' and v_publish < now() then
      v_publish := now();
    end if;
    update public.events
    set title = v_title, description = v_desc,
        category = case when v_admin then v_category else v_old.category end,
        image_path = case when v_admin then v_image else v_old.image_path end,
        reward_credits = case when v_admin then v_reward else v_old.reward_credits end,
        starts_at = v_starts, ends_at = v_ends, publish_at = v_publish, audience = v_audience,
        requires_confirmation = v_confirm, confirm_by = v_confirm_by, status = v_status,
        updated_at = now(), updated_by = v_uid
    where id = v_id;
    delete from public.event_targets where event_id = v_id;
  end if;

  insert into public.event_targets (event_id, class_id) select v_id, c from unnest(v_classes) c;
  insert into public.event_targets (event_id, student_id) select v_id, s from unnest(v_students) s;

  if v_admin then
    perform public.log_admin_action(case when p_id is null then 'create_event' else 'update_event' end, null, null,
      jsonb_build_object('event_id', v_id, 'title', v_title, 'category', v_category, 'status', v_status, 'audience', v_audience));
  end if;
  return v_id;
end;
$$;

create or replace function public.set_event_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_active_user();
  if p_status not in ('draft', 'published', 'completed') then
    raise exception 'invalid_status';
  end if;
  if not public._can_manage_event(p_id) then
    raise exception 'event_not_found';
  end if;
  -- A draft that is published now counts as new (unless it is scheduled for later).
  update public.events
  set publish_at = case when status = 'draft' and p_status <> 'draft' and publish_at < now() then now() else publish_at end,
      status = p_status, updated_at = now(), updated_by = auth.uid()
  where id = p_id;
  if public.is_admin() or public.has_perm('m_events') then
    perform public.log_admin_action('set_event_status', null, null,
      jsonb_build_object('event_id', p_id, 'status', p_status, 'title', (select title from public.events where id = p_id)));
  end if;
end;
$$;

create or replace function public.delete_event(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_e public.events;
begin
  perform public.require_active_user();
  if not public._can_manage_event(p_id) then
    raise exception 'event_not_found';
  end if;
  delete from public.events where id = p_id returning * into v_e;
  if public.is_admin() or public.has_perm('m_events') then
    perform public.log_admin_action('delete_event', null, null,
      jsonb_build_object('event_id', p_id, 'title', v_e.title, 'category', v_e.category));
  end if;
  return v_e.image_path;
end;
$$;

-- event pictures: upload/replace/delete with the tick too
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    drop policy if exists "managers upload event images" on storage.objects;
    create policy "managers upload event images" on storage.objects
      for insert to authenticated with check (bucket_id = 'event-images' and public.has_perm('m_events'));
    drop policy if exists "managers update event images" on storage.objects;
    create policy "managers update event images" on storage.objects
      for update to authenticated using (bucket_id = 'event-images' and public.has_perm('m_events'));
    drop policy if exists "managers delete event images" on storage.objects;
    create policy "managers delete event images" on storage.objects
      for delete to authenticated using (bucket_id = 'event-images' and public.has_perm('m_events'));
  end if;
end;
$$;

revoke all on function public.user_has_perm(uuid, text), public.has_perm(text), public._admin_log_guard(), public._use_guard(),
  public.my_permissions(), public.admin_role_permissions(), public.admin_set_role_permissions(text, text[]),
  public.admin_user_blocks(uuid), public.admin_set_user_blocks(uuid, text[], text), public.admin_blocked_people()
  from public, anon, authenticated;
grant execute on function public.has_perm(text), public.my_permissions(), public.admin_role_permissions(),
  public.admin_set_role_permissions(text, text[]), public.admin_user_blocks(uuid), public.admin_set_user_blocks(uuid, text[], text),
  public.admin_blocked_people() to authenticated;

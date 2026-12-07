-- =====================================================================
-- 0029: "Welcome to Gakuzen" settings in the Admin panel (owner, Dec 2026)
-- =====================================================================
-- Admin → Welcome Animation: turn the dashboard's welcome animation on or
-- off for everyone, choose how long it lasts (2–10 seconds, default 4) and
-- how often it can play for one account (every 1–168 hours, default 3).
-- Students cannot change these.
--
-- Safe to run more than once. Changes no existing data. Needs 0028.

alter table public.platform_settings add column if not exists welcome_enabled boolean not null default true;
alter table public.platform_settings add column if not exists welcome_seconds int not null default 4;
alter table public.platform_settings add column if not exists welcome_every_hours int not null default 3;
alter table public.platform_settings drop constraint if exists platform_settings_welcome_seconds_range;
alter table public.platform_settings add constraint platform_settings_welcome_seconds_range check (welcome_seconds between 2 and 10);
alter table public.platform_settings drop constraint if exists platform_settings_welcome_hours_range;
alter table public.platform_settings add constraint platform_settings_welcome_hours_range check (welcome_every_hours between 1 and 168);

-- Same as 0028, but uses the settings: nothing when it is turned off, and
-- "how often" comes from the Admin panel instead of a fixed 3 hours.
create or replace function public.mark_welcome_seen()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_on boolean;
  v_hours int;
  v_rows int;
begin
  select welcome_enabled, welcome_every_hours into v_on, v_hours from public.platform_settings limit 1;
  if not coalesce(v_on, true) then
    return false;
  end if;
  insert into public.welcome_seen (user_id, seen_at)
  values (v_uid, now())
  on conflict (user_id) do update
    set seen_at = excluded.seen_at
    where public.welcome_seen.seen_at <= now() - make_interval(hours => coalesce(v_hours, 3));
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

-- Admin → Welcome Animation → Save. Logged in the Admin Log.
create or replace function public.admin_set_welcome_settings(p_enabled boolean, p_seconds int, p_every_hours int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_enabled is null or p_seconds is null or p_every_hours is null
     or p_seconds not between 2 and 10 or p_every_hours not between 1 and 168 then
    raise exception 'invalid_request';
  end if;
  update public.platform_settings
  set welcome_enabled = p_enabled, welcome_seconds = p_seconds, welcome_every_hours = p_every_hours,
      updated_at = now(), updated_by = auth.uid()
  where id;  -- the one settings row (Supabase refuses an UPDATE without WHERE)
  perform public.log_admin_action('welcome_settings', null, null,
    jsonb_build_object('on', p_enabled, 'seconds', p_seconds, 'every_hours', p_every_hours));
end;
$$;

revoke execute on function public.mark_welcome_seen(), public.admin_set_welcome_settings(boolean, int, int) from public, anon;
grant execute on function public.mark_welcome_seen(), public.admin_set_welcome_settings(boolean, int, int) to authenticated;

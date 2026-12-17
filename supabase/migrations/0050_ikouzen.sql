-- =====================================================================
-- 0050: Ikouzen (行こう善) part 1: a hidden outings section (owner, Dec 2026)
-- =====================================================================
-- Ikouzen lives at /ikouzen inside Gakuzen: weather, a rain and
-- temperature calendar, safety warnings and (later parts) places, events,
-- plans and a vegetable garden. It has no tile in the student MENU.
--
-- One shared password opens it. The admin sets and changes the password in
-- Admin → Ikouzen (only a bcrypt hash is kept). Whoever types it once
-- becomes a member and stays in on every device; the admin can remove a
-- member. Changing the password does not remove anyone already in.
-- Admins are always in. 10 wrong tries an hour at most (stops guessing).
--
-- Each member's settings (home area, favourite places) are private: only
-- they can read or change them, through the functions below.
--
-- Needs 0001, 0046. Safe to run more than once. No existing data changed.

create table if not exists public.ikouzen_settings (
  id int primary key default 1 check (id = 1),
  pass_hash text,
  updated_at timestamptz,
  updated_by uuid references public.profiles (id) on delete set null
);
insert into public.ikouzen_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.ikouzen_members (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now()
);

create table if not exists public.ikouzen_attempts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists ikouzen_attempts_user on public.ikouzen_attempts (user_id, created_at);

-- One row per member: home area and up to 3 favourite places (mini weather).
create table if not exists public.ikouzen_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  home_name text check (home_name is null or length(home_name) between 1 and 60),
  lat double precision check (lat is null or lat between -90 and 90),
  lon double precision check (lon is null or lon between -180 and 180),
  jma_office text check (jma_office is null or jma_office ~ '^[0-9]{6}$'),
  jma_area text check (jma_area is null or jma_area ~ '^[0-9]{7}$'),
  zone text check (zone is null or zone in ('cold', 'cool', 'temperate', 'warm', 'subtropical')),
  places jsonb not null default '[]'::jsonb check (jsonb_typeof(places) = 'array' and jsonb_array_length(places) <= 3),
  updated_at timestamptz not null default now()
);

alter table public.ikouzen_settings enable row level security;
alter table public.ikouzen_members enable row level security;
alter table public.ikouzen_attempts enable row level security;
alter table public.ikouzen_profiles enable row level security;
revoke all on public.ikouzen_settings, public.ikouzen_members, public.ikouzen_attempts, public.ikouzen_profiles
  from anon, authenticated;

-- Is this person in? (admins always are)
create or replace function public.is_ikouzen_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
      or exists (select 1 from public.ikouzen_members m join public.profiles p on p.id = m.user_id
                 where m.user_id = auth.uid() and p.status = 'active');
$$;

create or replace function public.require_ikouzen_member()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  if not public.is_ikouzen_member() then
    raise exception 'ikz_locked';
  end if;
  return v_me;
end;
$$;

-- Everything the page needs to start: am I in, is a password set, my settings.
create or replace function public.ikouzen_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_in boolean := public.is_ikouzen_member();
  v_p public.ikouzen_profiles;
begin
  if v_in then
    select * into v_p from public.ikouzen_profiles where user_id = v_me;
  end if;
  return jsonb_build_object(
    'member', v_in,
    'admin', public.is_admin(),
    'password_set', (select pass_hash is not null from public.ikouzen_settings where id = 1),
    'profile', case when v_in and v_p.user_id is not null then jsonb_build_object(
      'home_name', v_p.home_name, 'lat', v_p.lat, 'lon', v_p.lon,
      'jma_office', v_p.jma_office, 'jma_area', v_p.jma_area, 'zone', v_p.zone, 'places', v_p.places)
      else null end);
end;
$$;

-- Type the shared password. Answers {ok} or {ok:false, error}: wrong tries
-- are remembered, so they are answered, not raised.
create or replace function public.ikouzen_unlock(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_hash text := (select pass_hash from public.ikouzen_settings where id = 1);
begin
  if public.is_ikouzen_member() then
    return jsonb_build_object('ok', true);
  end if;
  if v_hash is null then
    return jsonb_build_object('ok', false, 'error', 'ikz_not_set');
  end if;
  if (select count(*) from public.ikouzen_attempts where user_id = v_me and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'ikz_too_many');
  end if;
  if p_password is null or length(p_password) > 64 or extensions.crypt(btrim(p_password), v_hash) <> v_hash then
    insert into public.ikouzen_attempts (user_id) values (v_me);
    return jsonb_build_object('ok', false, 'error', 'ikz_wrong');
  end if;
  insert into public.ikouzen_members (user_id) values (v_me) on conflict (user_id) do nothing;
  delete from public.ikouzen_attempts where user_id = v_me;
  return jsonb_build_object('ok', true);
end;
$$;

-- Save my home area and favourite places (members only; only my own row).
-- p_places: up to 3 of {name, lat, lon}.
create or replace function public.ikouzen_save_home(
  p_name text, p_lat double precision, p_lon double precision,
  p_office text, p_area text, p_zone text, p_places jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
  v_places jsonb := coalesce(p_places, '[]'::jsonb);
  v_p jsonb;
begin
  if p_name is null or length(btrim(p_name)) not between 1 and 60
     or p_lat is null or p_lat not between -90 and 90 or p_lon is null or p_lon not between -180 and 180
     or (p_office is not null and p_office !~ '^[0-9]{6}$')
     or (p_area is not null and p_area !~ '^[0-9]{7}$')
     or (p_zone is not null and p_zone not in ('cold', 'cool', 'temperate', 'warm', 'subtropical'))
     or jsonb_typeof(v_places) <> 'array' or jsonb_array_length(v_places) > 3 then
    raise exception 'invalid_request';
  end if;
  for v_p in select * from jsonb_array_elements(v_places) loop
    if jsonb_typeof(v_p) <> 'object' or length(btrim(coalesce(v_p ->> 'name', ''))) not between 1 and 40
       or jsonb_typeof(v_p -> 'lat') <> 'number' or jsonb_typeof(v_p -> 'lon') <> 'number'
       or (v_p ->> 'lat')::double precision not between -90 and 90
       or (v_p ->> 'lon')::double precision not between -180 and 180 then
      raise exception 'invalid_request';
    end if;
  end loop;
  insert into public.ikouzen_profiles as x (user_id, home_name, lat, lon, jma_office, jma_area, zone, places, updated_at)
  values (v_me, btrim(p_name), p_lat, p_lon, p_office, p_area, p_zone,
          (select coalesce(jsonb_agg(jsonb_build_object('name', btrim(e ->> 'name'),
                   'lat', (e ->> 'lat')::double precision, 'lon', (e ->> 'lon')::double precision)), '[]'::jsonb)
           from jsonb_array_elements(v_places) e), now())
  on conflict (user_id) do update set
    home_name = excluded.home_name, lat = excluded.lat, lon = excluded.lon,
    jma_office = excluded.jma_office, jma_area = excluded.jma_area, zone = excluded.zone,
    places = excluded.places, updated_at = now();
end;
$$;

-- Admin: is a password set, when it changed, and who is in.
create or replace function public.admin_ikouzen()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'password_set', (select pass_hash is not null from public.ikouzen_settings where id = 1),
    'updated_at', (select updated_at from public.ikouzen_settings where id = 1),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'username', p.username,
        'name', btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')),
        'joined_at', m.joined_at,
        'home', (select x.home_name from public.ikouzen_profiles x where x.user_id = p.id))
        order by m.joined_at)
      from public.ikouzen_members m join public.profiles p on p.id = m.user_id), '[]'::jsonb));
end;
$$;

-- Admin: set or change the shared password (4–64 characters).
create or replace function public.admin_set_ikouzen_password(p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_admin();
  v_pw text := btrim(coalesce(p_password, ''));
begin
  if length(v_pw) not between 4 and 64 then
    raise exception 'ikz_password_length';
  end if;
  update public.ikouzen_settings
  set pass_hash = extensions.crypt(v_pw, extensions.gen_salt('bf')), updated_at = now(), updated_by = v_me
  where id = 1;
  perform public.log_admin_action('ikouzen_password', null, null, '{}'::jsonb);
end;
$$;

-- Admin: take someone out (they need the password again to come back).
create or replace function public.admin_remove_ikouzen_member(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  delete from public.ikouzen_members where user_id = p_user;
  if not found then
    raise exception 'invalid_request';
  end if;
  perform public.log_admin_action('ikouzen_remove_member', p_user, null, '{}'::jsonb);
end;
$$;

revoke all on function public.is_ikouzen_member(), public.require_ikouzen_member(), public.ikouzen_status(),
  public.ikouzen_unlock(text),
  public.ikouzen_save_home(text, double precision, double precision, text, text, text, jsonb),
  public.admin_ikouzen(), public.admin_set_ikouzen_password(text), public.admin_remove_ikouzen_member(uuid)
  from public, anon, authenticated;
grant execute on function public.is_ikouzen_member(), public.require_ikouzen_member(), public.ikouzen_status(),
  public.ikouzen_unlock(text),
  public.ikouzen_save_home(text, double precision, double precision, text, text, text, jsonb),
  public.admin_ikouzen(), public.admin_set_ikouzen_password(text), public.admin_remove_ikouzen_member(uuid)
  to authenticated;

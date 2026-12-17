-- =====================================================================
-- 0051: Ikouzen part 2: my events/offers, saved places, day plan (Dec 2026)
-- =====================================================================
-- Places (onsen, parks, roadside stations ...) come from OpenStreetMap and
-- are not stored here. This file keeps only what each member adds, and it
-- is private: nobody else (not even admins) can read it.
--   * ikouzen_items  - events and special offers "added by you"
--   * ikouzen_saved  - places saved with the heart
--   * ikouzen_plan   - day plan stops (date, time, what)
-- Past items and plan days disappear from the lists by themselves the next
-- day (Japan time); they are deleted when the member adds something new.
--
-- Needs 0050. Safe to run more than once. No existing data changed.

create table if not exists public.ikouzen_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('event', 'offer')),
  title text not null check (length(title) between 1 and 80),
  starts date not null,
  ends date check (ends is null or ends >= starts),
  at_time text check (at_time is null or at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  place text check (place is null or length(place) <= 80),
  link text check (link is null or (length(link) <= 500 and link ~* '^https?://')),
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists ikouzen_items_user on public.ikouzen_items (user_id, starts);

create table if not exists public.ikouzen_saved (
  user_id uuid not null references public.profiles (id) on delete cascade,
  place_key text not null check (place_key ~ '^[nwr][0-9]{1,15}$'),
  name text not null check (length(name) between 1 and 80),
  kind text not null check (kind ~ '^[a-z]{2,12}$'),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  created_at timestamptz not null default now(),
  primary key (user_id, place_key)
);

create table if not exists public.ikouzen_plan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  at_time text check (at_time is null or at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  title text not null check (length(title) between 1 and 80),
  lat double precision check (lat is null or lat between -90 and 90),
  lon double precision check (lon is null or lon between -180 and 180),
  created_at timestamptz not null default now()
);
create index if not exists ikouzen_plan_user on public.ikouzen_plan (user_id, day);

alter table public.ikouzen_items enable row level security;
alter table public.ikouzen_saved enable row level security;
alter table public.ikouzen_plan enable row level security;
revoke all on public.ikouzen_items, public.ikouzen_saved, public.ikouzen_plan from anon, authenticated;

create or replace function public._ikz_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Tokyo')::date $$;

-- Everything I added: upcoming items, saved places, upcoming plan.
create or replace function public.ikouzen_my_lists()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
  v_today date := public._ikz_today();
begin
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', i.id, 'kind', i.kind, 'title', i.title, 'starts', i.starts, 'ends', i.ends,
        'time', i.at_time, 'place', i.place, 'link', i.link, 'note', i.note)
        order by i.starts, i.at_time nulls first)
      from public.ikouzen_items i where i.user_id = v_me and coalesce(i.ends, i.starts) >= v_today), '[]'::jsonb),
    'saved', coalesce((select jsonb_agg(jsonb_build_object(
        'key', s.place_key, 'name', s.name, 'kind', s.kind, 'lat', s.lat, 'lon', s.lon) order by s.created_at desc)
      from public.ikouzen_saved s where s.user_id = v_me), '[]'::jsonb),
    'plan', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'day', p.day, 'time', p.at_time, 'title', p.title, 'lat', p.lat, 'lon', p.lon)
        order by p.day, p.at_time nulls first, p.created_at)
      from public.ikouzen_plan p where p.user_id = v_me and p.day >= v_today), '[]'::jsonb));
end;
$$;

-- Add an event or special offer (at most 100 upcoming).
create or replace function public.ikouzen_add_item(
  p_kind text, p_title text, p_starts date, p_ends date, p_time text, p_place text, p_link text, p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
  v_today date := public._ikz_today();
  v_id uuid;
begin
  if p_kind not in ('event', 'offer') or length(btrim(coalesce(p_title, ''))) not between 1 and 80
     or p_starts is null or p_starts < v_today - 1 or p_starts > v_today + 730
     or (p_ends is not null and (p_ends < p_starts or p_ends > v_today + 730))
     or (nullif(btrim(p_time), '') is not null and btrim(p_time) !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
     or length(coalesce(p_place, '')) > 80 or length(coalesce(p_note, '')) > 300
     or (nullif(btrim(p_link), '') is not null and (length(btrim(p_link)) > 500 or btrim(p_link) !~* '^https?://')) then
    raise exception 'invalid_request';
  end if;
  delete from public.ikouzen_items where user_id = v_me and coalesce(ends, starts) < v_today;
  if (select count(*) from public.ikouzen_items where user_id = v_me) >= 100 then
    raise exception 'ikz_too_many_items';
  end if;
  insert into public.ikouzen_items (user_id, kind, title, starts, ends, at_time, place, link, note)
  values (v_me, p_kind, btrim(p_title), p_starts, p_ends, nullif(btrim(p_time), ''),
          nullif(btrim(p_place), ''), nullif(btrim(p_link), ''), nullif(btrim(p_note), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.ikouzen_delete_item(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  delete from public.ikouzen_items where id = p_id and user_id = v_me;
  if not found then raise exception 'invalid_request'; end if;
end;
$$;

-- Heart a place (or take the heart off). Answers true when it is now saved.
create or replace function public.ikouzen_toggle_save(
  p_key text, p_name text, p_kind text, p_lat double precision, p_lon double precision
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  delete from public.ikouzen_saved where user_id = v_me and place_key = p_key;
  if found then return false; end if;
  if p_key is null or p_key !~ '^[nwr][0-9]{1,15}$' or length(btrim(coalesce(p_name, ''))) not between 1 and 80
     or p_kind is null or p_kind !~ '^[a-z]{2,12}$'
     or p_lat is null or p_lat not between -90 and 90 or p_lon is null or p_lon not between -180 and 180 then
    raise exception 'invalid_request';
  end if;
  if (select count(*) from public.ikouzen_saved where user_id = v_me) >= 200 then
    raise exception 'ikz_too_many_items';
  end if;
  insert into public.ikouzen_saved (user_id, place_key, name, kind, lat, lon)
  values (v_me, p_key, btrim(p_name), p_kind, p_lat, p_lon);
  return true;
end;
$$;

-- Add a stop to a day plan (at most 60 upcoming stops).
create or replace function public.ikouzen_add_plan(
  p_day date, p_time text, p_title text, p_lat double precision, p_lon double precision
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
  v_today date := public._ikz_today();
  v_id uuid;
begin
  if p_day is null or p_day < v_today or p_day > v_today + 365
     or (nullif(btrim(p_time), '') is not null and btrim(p_time) !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
     or length(btrim(coalesce(p_title, ''))) not between 1 and 80
     or (p_lat is null) <> (p_lon is null)
     or (p_lat is not null and (p_lat not between -90 and 90 or p_lon not between -180 and 180)) then
    raise exception 'invalid_request';
  end if;
  delete from public.ikouzen_plan where user_id = v_me and day < v_today;
  if (select count(*) from public.ikouzen_plan where user_id = v_me) >= 60 then
    raise exception 'ikz_too_many_items';
  end if;
  insert into public.ikouzen_plan (user_id, day, at_time, title, lat, lon)
  values (v_me, p_day, nullif(btrim(p_time), ''), btrim(p_title), p_lat, p_lon)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.ikouzen_delete_plan(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  delete from public.ikouzen_plan where id = p_id and user_id = v_me;
  if not found then raise exception 'invalid_request'; end if;
end;
$$;

revoke all on function public._ikz_today(), public.ikouzen_my_lists(),
  public.ikouzen_add_item(text, text, date, date, text, text, text, text), public.ikouzen_delete_item(uuid),
  public.ikouzen_toggle_save(text, text, text, double precision, double precision),
  public.ikouzen_add_plan(date, text, text, double precision, double precision), public.ikouzen_delete_plan(uuid)
  from public, anon, authenticated;
grant execute on function public.ikouzen_my_lists(),
  public.ikouzen_add_item(text, text, date, date, text, text, text, text), public.ikouzen_delete_item(uuid),
  public.ikouzen_toggle_save(text, text, text, double precision, double precision),
  public.ikouzen_add_plan(date, text, text, double precision, double precision), public.ikouzen_delete_plan(uuid)
  to authenticated;

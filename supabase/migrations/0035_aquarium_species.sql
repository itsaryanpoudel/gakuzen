-- 0035: event species in the aquarium (special event species, Part 2).
--
-- A student can put each species they caught (0034) into their aquarium,
-- once per species, for free. They never die. Feeding is optional, free,
-- once per Japan day per creature, and only makes it grow (full size after
-- 30 feeds). Anyone logged in can see someone's creatures on their profile
-- (like the fish, 0030).
--
-- Needs 0030 and 0034. Safe to run twice. Nothing is deleted.

create table if not exists public.aquarium_species (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  species_id int not null references public.species (id),
  feeds int not null default 0 check (feeds >= 0),
  added_at timestamptz not null default now(),
  last_fed_at timestamptz,
  unique (user_id, species_id)
);
alter table public.aquarium_species enable row level security;
revoke all on public.aquarium_species from anon, authenticated;

-- Japan day of a moment (feeding resets at midnight Japan time).
create or replace function public._jst_day(p_at timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p_at at time zone 'Asia/Tokyo')::date;
$$;

create or replace function public._aq_species_json(a public.aquarium_species, s public.species)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', a.id, 'species', public._species_json(s), 'feeds', a.feeds, 'max_feeds', 30,
    'added_at', a.added_at, 'last_fed_at', a.last_fed_at,
    'fed_today', a.last_fed_at is not null and public._jst_day(a.last_fed_at) = public._jst_day(now()));
$$;

-- My creatures in the tank, and the caught species I can still add.
create or replace function public.my_aquarium_species()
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
    'tank', coalesce((
      select jsonb_agg(public._aq_species_json(a, s) order by a.added_at, a.id)
      from public.aquarium_species a join public.species s on s.id = a.species_id
      where a.user_id = v_me), '[]'::jsonb),
    'can_add', coalesce((
      select jsonb_agg(public._species_json(s) || jsonb_build_object('count', c.n)
                       order by public._rarity_rank(s.rarity) desc, s.id)
      from (select species_id, count(*) as n from public.species_catches where user_id = v_me group by species_id) c
      join public.species s on s.id = c.species_id
      where not exists (select 1 from public.aquarium_species a where a.user_id = v_me and a.species_id = c.species_id)),
      '[]'::jsonb)
  );
end;
$$;

-- Put a caught species into my aquarium: free, once per species.
create or replace function public.aquarium_add_species(p_species int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_a public.aquarium_species;
  v_s public.species;
begin
  if not exists (select 1 from public.species_catches where user_id = v_me and species_id = p_species) then
    raise exception 'species_not_caught';
  end if;
  insert into public.aquarium_species (user_id, species_id) values (v_me, p_species)
  on conflict (user_id, species_id) do nothing
  returning * into v_a;
  if v_a.id is null then
    raise exception 'aquarium_already_added';
  end if;
  select * into v_s from public.species where id = p_species;
  return jsonb_build_object('creature', public._aq_species_json(v_a, v_s));
end;
$$;

-- Feed one of my creatures: free, once per Japan day, up to 30 feeds (full size).
create or replace function public.aquarium_feed_species(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_a public.aquarium_species;
  v_s public.species;
begin
  select * into v_a from public.aquarium_species where id = p_id and user_id = v_me for update;
  if v_a.id is null then
    raise exception 'aquarium_fish_not_found';
  end if;
  if v_a.last_fed_at is not null and public._jst_day(v_a.last_fed_at) = public._jst_day(now()) then
    raise exception 'species_fed_today';
  end if;
  if v_a.feeds >= 30 then
    raise exception 'species_full_grown';
  end if;
  update public.aquarium_species set feeds = feeds + 1, last_fed_at = now() where id = v_a.id returning * into v_a;
  select * into v_s from public.species where id = v_a.species_id;
  return jsonb_build_object('creature', public._aq_species_json(v_a, v_s));
end;
$$;

-- Someone's creatures for their profile page (logged-in users). Nothing else about the person.
create or replace function public.get_aquarium_species(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_viewer uuid := public.require_active_user();
  v_user uuid := (select id from public.profiles where username = lower(btrim(coalesce(p_username, ''))) and status = 'active');
begin
  if v_user is null then
    return null;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'species', public._species_json(s), 'feeds', a.feeds)
                     order by a.added_at, a.id)
    from public.aquarium_species a join public.species s on s.id = a.species_id
    where a.user_id = v_user), '[]'::jsonb);
end;
$$;

revoke all on function public._jst_day(timestamptz) from public, anon, authenticated;
revoke all on function public._aq_species_json(public.aquarium_species, public.species) from public, anon, authenticated;
revoke all on function public.my_aquarium_species() from public, anon;
revoke all on function public.aquarium_add_species(int) from public, anon;
revoke all on function public.aquarium_feed_species(bigint) from public, anon;
revoke all on function public.get_aquarium_species(text) from public, anon;
grant execute on function public.my_aquarium_species() to authenticated;
grant execute on function public.aquarium_add_species(int) to authenticated;
grant execute on function public.aquarium_feed_species(bigint) to authenticated;
grant execute on function public.get_aquarium_species(text) to authenticated;

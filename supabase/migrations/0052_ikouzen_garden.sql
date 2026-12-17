-- =====================================================================
-- 0052: Ikouzen part 3: the vegetable garden (Dec 2026)
-- =====================================================================
-- The 40 built-in vegetables (months, depth, コツ ...) live in the app, not
-- here. This file keeps only what each member adds, and it is private:
-- nobody else (not even admins) can read it.
--   * ikouzen_vegs - "Add a vegetable": the member's own vegetables
--   * ikouzen_beds - "My garden": what is growing now (sown or planted on
--                    a day) so the app can remind about thinning, feeding
--                    and harvest
--
-- Needs 0050. Safe to run more than once. No existing data changed.

create table if not exists public.ikouzen_vegs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  type text not null check (type in ('leafy', 'fruit', 'root', 'bean', 'herb')),
  pic text not null check (pic ~ '^[a-z]{2,15}$'),
  sow smallint[] not null default '{}',
  plant smallint[] not null default '{}',
  harvest smallint[] not null default '{}',
  depth text check (depth is null or length(depth) <= 10),
  space smallint check (space is null or space between 1 and 300),
  days smallint check (days is null or days between 1 and 400),
  about text check (about is null or length(about) <= 300),
  tips text check (tips is null or length(tips) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ikouzen_vegs_user on public.ikouzen_vegs (user_id, created_at);

create table if not exists public.ikouzen_beds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  veg text check (veg is null or veg ~ '^[a-z]{2,15}$'),
  my_veg uuid references public.ikouzen_vegs (id) on delete cascade,
  how text not null check (how in ('sow', 'plant')),
  started date not null,
  place text check (place is null or length(place) <= 40),
  created_at timestamptz not null default now(),
  check ((veg is null) <> (my_veg is null))
);
create index if not exists ikouzen_beds_user on public.ikouzen_beds (user_id, started);

alter table public.ikouzen_vegs enable row level security;
alter table public.ikouzen_beds enable row level security;
revoke all on public.ikouzen_vegs, public.ikouzen_beds from anon, authenticated;

-- Months list check: 0–12 different months, each 1..12.
create or replace function public._ikz_months_ok(p smallint[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p is not null and cardinality(p) <= 12
     and not exists (select 1 from unnest(p) m where m is null or m not between 1 and 12)
     and cardinality(p) = (select count(distinct m) from unnest(p) m)
$$;

-- My vegetables and my beds.
create or replace function public.ikouzen_garden()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  return jsonb_build_object(
    'vegs', coalesce((select jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'type', g.type, 'pic', g.pic,
        'sow', to_jsonb(g.sow), 'plant', to_jsonb(g.plant), 'harvest', to_jsonb(g.harvest),
        'depth', g.depth, 'space', g.space, 'days', g.days, 'about', g.about, 'tips', g.tips)
        order by g.created_at)
      from public.ikouzen_vegs g where g.user_id = v_me), '[]'::jsonb),
    'beds', coalesce((select jsonb_agg(jsonb_build_object(
        'id', b.id, 'veg', b.veg, 'my_veg', b.my_veg, 'how', b.how, 'started', b.started, 'place', b.place)
        order by b.started, b.created_at)
      from public.ikouzen_beds b where b.user_id = v_me), '[]'::jsonb));
end;
$$;

-- Add (p_id null) or change one of my vegetables (at most 50).
create or replace function public.ikouzen_save_veg(
  p_id uuid, p_name text, p_type text, p_pic text,
  p_sow smallint[], p_plant smallint[], p_harvest smallint[],
  p_depth text, p_space smallint, p_days smallint, p_about text, p_tips text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
  v_id uuid;
begin
  if length(btrim(coalesce(p_name, ''))) not between 1 and 40
     or p_type is null or p_type not in ('leafy', 'fruit', 'root', 'bean', 'herb')
     or p_pic is null or p_pic !~ '^[a-z]{2,15}$'
     or not public._ikz_months_ok(coalesce(p_sow, '{}')) or not public._ikz_months_ok(coalesce(p_plant, '{}'))
     or not public._ikz_months_ok(coalesce(p_harvest, '{}'))
     or length(coalesce(p_depth, '')) > 10
     or (p_space is not null and p_space not between 1 and 300)
     or (p_days is not null and p_days not between 1 and 400)
     or length(coalesce(p_about, '')) > 300 or length(coalesce(p_tips, '')) > 1000 then
    raise exception 'invalid_request';
  end if;
  if p_id is null then
    if (select count(*) from public.ikouzen_vegs where user_id = v_me) >= 50 then
      raise exception 'ikz_too_many_items';
    end if;
    insert into public.ikouzen_vegs (user_id, name, type, pic, sow, plant, harvest, depth, space, days, about, tips)
    values (v_me, btrim(p_name), p_type, p_pic, coalesce(p_sow, '{}'), coalesce(p_plant, '{}'), coalesce(p_harvest, '{}'),
            nullif(btrim(p_depth), ''), p_space, p_days, nullif(btrim(p_about), ''), nullif(btrim(p_tips), ''))
    returning id into v_id;
  else
    update public.ikouzen_vegs set
      name = btrim(p_name), type = p_type, pic = p_pic,
      sow = coalesce(p_sow, '{}'), plant = coalesce(p_plant, '{}'), harvest = coalesce(p_harvest, '{}'),
      depth = nullif(btrim(p_depth), ''), space = p_space, days = p_days,
      about = nullif(btrim(p_about), ''), tips = nullif(btrim(p_tips), ''), updated_at = now()
    where id = p_id and user_id = v_me
    returning id into v_id;
    if v_id is null then raise exception 'invalid_request'; end if;
  end if;
  return v_id;
end;
$$;

-- Delete one of my vegetables (and its beds).
create or replace function public.ikouzen_delete_veg(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  delete from public.ikouzen_vegs where id = p_id and user_id = v_me;
  if not found then raise exception 'invalid_request'; end if;
end;
$$;

-- Start a bed: a built-in vegetable (p_veg) or one of mine (p_my_veg),
-- sown or planted on a day (at most 60 beds).
create or replace function public.ikouzen_add_bed(
  p_veg text, p_my_veg uuid, p_how text, p_started date, p_place text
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
  if (p_veg is null) = (p_my_veg is null)
     or (p_veg is not null and p_veg !~ '^[a-z]{2,15}$')
     or (p_my_veg is not null and not exists (select 1 from public.ikouzen_vegs where id = p_my_veg and user_id = v_me))
     or p_how is null or p_how not in ('sow', 'plant')
     or p_started is null or p_started < v_today - 365 or p_started > v_today + 60
     or length(coalesce(p_place, '')) > 40 then
    raise exception 'invalid_request';
  end if;
  if (select count(*) from public.ikouzen_beds where user_id = v_me) >= 60 then
    raise exception 'ikz_too_many_items';
  end if;
  insert into public.ikouzen_beds (user_id, veg, my_veg, how, started, place)
  values (v_me, p_veg, p_my_veg, p_how, p_started, nullif(btrim(p_place), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- Finished (harvested) or given up: take the bed away.
create or replace function public.ikouzen_delete_bed(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_ikouzen_member();
begin
  delete from public.ikouzen_beds where id = p_id and user_id = v_me;
  if not found then raise exception 'invalid_request'; end if;
end;
$$;

revoke all on function public._ikz_months_ok(smallint[]) from public, anon, authenticated;
revoke all on function public.ikouzen_garden() from public, anon;
revoke all on function public.ikouzen_save_veg(uuid, text, text, text, smallint[], smallint[], smallint[], text, smallint, smallint, text, text) from public, anon;
revoke all on function public.ikouzen_delete_veg(uuid) from public, anon;
revoke all on function public.ikouzen_add_bed(text, uuid, text, date, text) from public, anon;
revoke all on function public.ikouzen_delete_bed(uuid) from public, anon;
grant execute on function public.ikouzen_garden() to authenticated;
grant execute on function public.ikouzen_save_veg(uuid, text, text, text, smallint[], smallint[], smallint[], text, smallint, smallint, text, text) to authenticated;
grant execute on function public.ikouzen_delete_veg(uuid) to authenticated;
grant execute on function public.ikouzen_add_bed(text, uuid, text, date, text) to authenticated;
grant execute on function public.ikouzen_delete_bed(uuid) to authenticated;

-- =====================================================================
-- 0040: Aquarium decorations + diver (owner, Dec 2026)
-- =====================================================================
-- Students buy decorations with credits and place them in fixed spots of
-- their tank: background, sand colour, left / center / right floor and the
-- back corner. Items are bought once and kept forever (also when taken out).
-- The diver swims around the tank; tapping it feeds every hungry fish
-- (under 12 hours left) at the normal feeding price.
-- Helpful items (small effects, only while placed in the tank):
--   equipment spot (one of): bubbler (each feed lasts 10% longer),
--   auto_feeder (once a Japan day, the hungriest live fish gets +4 h),
--   filter (fish can be fed 12 h further ahead), thermometer (hours left
--   shown above each fish); feeding_ring in the back corner (feeding costs
--   1 credit less, never below 1); snail on a side floor (creatures grow
--   one extra step every 5th feed).
-- Friends and profile visitors see the decorations. Admin -> Aquarium can
-- change each price and turn items on/off.
--
-- Needs 0030, 0035, 0038. Safe to run more than once. Adds three tables; no
-- existing data is changed.

-- ---------- the shop list ----------
create table if not exists public.aquarium_decor_items (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  -- which spot it fits: side = left or right floor
  kind text not null check (kind in ('background', 'sand', 'center', 'side', 'corner', 'diver', 'equipment')),
  price int not null check (price between 0 and 100000),
  active boolean not null default true,
  sort int not null default 0
);
insert into public.aquarium_decor_items (key, kind, price, sort) values
  ('torii', 'center', 400, 10),
  ('lantern', 'side', 250, 20),
  ('bonsai', 'side', 300, 30),
  ('chest', 'center', 350, 40),
  ('bridge', 'center', 450, 50),
  ('bamboo', 'corner', 300, 60),
  ('sakura', 'corner', 350, 70),
  ('kanji_stone', 'side', 250, 80),
  ('daruma', 'side', 150, 90),
  ('castle', 'center', 600, 100),
  ('seaweed', 'side', 100, 110),
  ('volcano', 'corner', 400, 120),
  ('bg_fuji', 'background', 500, 130),
  ('bg_festival', 'background', 500, 140),
  ('bg_deep', 'background', 300, 150),
  ('sand_white', 'sand', 100, 160),
  ('sand_black', 'sand', 100, 170),
  ('sand_pink', 'sand', 100, 180),
  ('diver', 'diver', 700, 190),
  ('bubbler', 'equipment', 600, 200),
  ('auto_feeder', 'equipment', 800, 210),
  ('filter', 'equipment', 500, 220),
  ('thermometer', 'equipment', 200, 230),
  ('feeding_ring', 'corner', 400, 240),
  ('snail', 'side', 300, 250)
on conflict (key) do nothing;

-- ---------- what each student owns / where it is ----------
create table if not exists public.aquarium_decor_owned (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_key text not null references public.aquarium_decor_items (key) on update cascade,
  price int not null,
  bought_at timestamptz not null default now(),
  -- auto-feeder: the Japan day it last fed a fish
  last_used_day date,
  primary key (user_id, item_key)
);
create table if not exists public.aquarium_decor_placed (
  user_id uuid not null references public.profiles (id) on delete cascade,
  spot text not null check (spot in ('background', 'sand', 'left', 'center', 'right', 'corner', 'diver', 'equipment')),
  item_key text not null references public.aquarium_decor_items (key) on update cascade,
  placed_at timestamptz not null default now(),
  primary key (user_id, spot),
  unique (user_id, item_key)
);
alter table public.aquarium_decor_items enable row level security;
alter table public.aquarium_decor_owned enable row level security;
alter table public.aquarium_decor_placed enable row level security;
revoke all on public.aquarium_decor_items, public.aquarium_decor_owned, public.aquarium_decor_placed from anon, authenticated;

-- Does an item of this kind fit this spot?
create or replace function public._decor_fits(p_spot text, p_kind text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_spot = p_kind or (p_spot in ('left', 'right') and p_kind = 'side');
$$;

-- What a tank looks like: {spot: item} and the heaviest fish's kanji (for the kanji stone).
create or replace function public._aquarium_decor_json(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'placed', coalesce((select jsonb_object_agg(spot, item_key) from public.aquarium_decor_placed where user_id = p_user), '{}'::jsonb),
    'best_word', (select word from public.fishing_catches where user_id = p_user order by kg desc, caught_at limit 1));
$$;

-- My shop + my tank.
create or replace function public.my_aquarium_decor()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  return public._aquarium_decor_json(v_me) || jsonb_build_object(
    'balance', (select spendable from public.credit_totals(v_me)),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('key', i.key, 'kind', i.kind, 'price', i.price, 'owned', o.user_id is not null)
                       order by i.sort, i.key)
      from public.aquarium_decor_items i
      left join public.aquarium_decor_owned o on o.item_key = i.key and o.user_id = v_me
      where i.active or o.user_id is not null), '[]'::jsonb));
end;
$$;

-- Buy a decoration (once). It goes straight into a free spot that fits.
create or replace function public.aquarium_buy_decor(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_i public.aquarium_decor_items;
  v_spot text;
begin
  perform 1 from public.profiles where id = v_me for update;
  select * into v_i from public.aquarium_decor_items where key = p_key and active;
  if v_i.key is null then
    raise exception 'decor_not_found';
  end if;
  if exists (select 1 from public.aquarium_decor_owned where user_id = v_me and item_key = p_key) then
    raise exception 'decor_owned';
  end if;
  if (select spendable from public.credit_totals(v_me)) < v_i.price then
    raise exception 'aquarium_not_enough_credits';
  end if;
  insert into public.aquarium_decor_owned (user_id, item_key, price) values (v_me, p_key, v_i.price);
  if v_i.price > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_me, -v_i.price, 0, 'aquarium', 'Aquarium: bought ' || p_key, 'aquarium-decor:' || p_key,
            'aquarium-decor:' || v_me || ':' || p_key);
  end if;
  -- first free spot that fits (left before right)
  select s into v_spot
  from unnest(array['background', 'sand', 'left', 'center', 'right', 'corner', 'diver', 'equipment']) s
  where public._decor_fits(s, v_i.kind)
    and not exists (select 1 from public.aquarium_decor_placed where user_id = v_me and spot = s)
  limit 1;
  if v_spot is not null then
    insert into public.aquarium_decor_placed (user_id, spot, item_key) values (v_me, v_spot, p_key);
  end if;
  return public.my_aquarium_decor();
end;
$$;

-- Put one of my decorations in a spot (p_key null = empty the spot).
create or replace function public.aquarium_place_decor(p_spot text, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_kind text;
begin
  if p_spot is null or p_spot not in ('background', 'sand', 'left', 'center', 'right', 'corner', 'diver', 'equipment') then
    raise exception 'invalid_request';
  end if;
  if p_key is null then
    delete from public.aquarium_decor_placed where user_id = v_me and spot = p_spot;
    return public.my_aquarium_decor();
  end if;
  select i.kind into v_kind
  from public.aquarium_decor_owned o join public.aquarium_decor_items i on i.key = o.item_key
  where o.user_id = v_me and o.item_key = p_key;
  if v_kind is null then
    raise exception 'decor_not_owned';
  end if;
  if not public._decor_fits(p_spot, v_kind) then
    raise exception 'invalid_request';
  end if;
  -- an item is in one spot at a time
  delete from public.aquarium_decor_placed where user_id = v_me and (item_key = p_key or spot = p_spot);
  insert into public.aquarium_decor_placed (user_id, spot, item_key) values (v_me, p_spot, p_key);
  return public.my_aquarium_decor();
end;
$$;

-- Someone's tank decorations (profile, friends). Null for an unknown or inactive user.
create or replace function public.get_aquarium_decor(p_username text)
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
  return public._aquarium_decor_json(v_user);
end;
$$;

-- The diver: feed every hungry fish (under 12 hours left) once, at the normal price.
-- Stops when credits run out. Needs the diver in the tank.
create or replace function public.aquarium_feed_all()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_f record;
  v_fed int := 0;
  v_cost int := 0;
  v_r jsonb;
  v_short boolean := false;
begin
  if not exists (select 1 from public.aquarium_decor_placed where user_id = v_me and spot = 'diver') then
    raise exception 'decor_not_owned';
  end if;
  for v_f in
    select id from public.aquarium_fish
    where user_id = v_me and sold_at is null and fed_until > now() and fed_until <= now() + interval '12 hours'
    order by fed_until
  loop
    begin
      v_r := public.aquarium_feed(v_f.id);
      v_fed := v_fed + 1;
      v_cost := v_cost + (v_r ->> 'cost')::int;
    exception when others then
      if sqlerrm like '%aquarium_not_enough_credits%' then
        v_short := true;
        exit;
      end if;
      -- full or just died: skip this one
    end;
  end loop;
  return jsonb_build_object('fed', v_fed, 'cost', v_cost, 'short', v_short,
                            'balance', (select spendable from public.credit_totals(v_me)));
end;
$$;

-- ---------- admin ----------
create or replace function public.admin_aquarium_decor()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'key', i.key, 'kind', i.kind, 'price', i.price, 'active', i.active,
             'bought', (select count(*) from public.aquarium_decor_owned o where o.item_key = i.key),
             'placed', (select count(*) from public.aquarium_decor_placed p where p.item_key = i.key),
             'credits', (select coalesce(sum(o.price), 0) from public.aquarium_decor_owned o where o.item_key = i.key))
           order by i.sort, i.key)
    from public.aquarium_decor_items i), '[]'::jsonb);
end;
$$;

create or replace function public.admin_set_decor(p_key text, p_price int, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_price is null or p_active is null or p_price not between 0 and 100000 then
    raise exception 'invalid_request';
  end if;
  update public.aquarium_decor_items set price = p_price, active = p_active where key = p_key;
  if not found then
    raise exception 'decor_not_found';
  end if;
  perform public.log_admin_action('aquarium_decor_item', null, null,
    jsonb_build_object('key', p_key, 'price', p_price, 'active', p_active));
end;
$$;

-- ---------- helpful items ----------
-- Is this item placed in the student's tank right now?
create or replace function public._decor_on(p_user uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.aquarium_decor_placed where user_id = p_user and item_key = p_key);
$$;

-- The aquarium settings for one student, with their helpful items applied.
create or replace function public._aquarium_settings_for(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s jsonb := public._aquarium_settings();
  v_hours int := (v_s ->> 'feed_hours')::int;
  v_cost int := (v_s ->> 'feed_cost')::int;
begin
  if public._decor_on(p_user, 'bubbler') then
    v_s := v_s || jsonb_build_object('feed_hours', v_hours + greatest(1, round(v_hours * 0.1))::int);
  end if;
  if public._decor_on(p_user, 'filter') then
    v_s := v_s || jsonb_build_object('max_hours', (v_s ->> 'max_hours')::int + 12);
  end if;
  if v_cost > 0 and public._decor_on(p_user, 'feeding_ring') then
    v_s := v_s || jsonb_build_object('feed_cost', greatest(1, v_cost - 1));
  end if;
  if public._decor_on(p_user, 'thermometer') then
    v_s := v_s || jsonb_build_object('thermometer', true);
  end if;
  return v_s;
end;
$$;

-- Auto-feeder: once a Japan day, the hungriest live fish gets +4 hours
-- (free; never past the feeding limit). Runs when the student opens
-- My Aquarium or the dashboard. Returns the fish's word, or null.
create or replace function public.aquarium_auto_feed()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_today date := public._jst_day(now());
  v_f public.aquarium_fish;
  v_max timestamptz;
begin
  if not public._decor_on(v_me, 'auto_feeder') then
    return jsonb_build_object('fed', null);
  end if;
  perform 1 from public.aquarium_decor_owned where user_id = v_me and item_key = 'auto_feeder' for update;
  if exists (select 1 from public.aquarium_decor_owned
             where user_id = v_me and item_key = 'auto_feeder' and last_used_day >= v_today) then
    return jsonb_build_object('fed', null);
  end if;
  v_max := now() + make_interval(hours => (public._aquarium_settings_for(v_me) ->> 'max_hours')::int);
  select * into v_f from public.aquarium_fish
  where user_id = v_me and sold_at is null and fed_until > now() and fed_until < v_max
  order by fed_until limit 1 for update;
  if v_f.id is null then
    return jsonb_build_object('fed', null);
  end if;
  update public.aquarium_fish set fed_until = least(fed_until + interval '4 hours', v_max) where id = v_f.id;
  update public.aquarium_decor_owned set last_used_day = v_today where user_id = v_me and item_key = 'auto_feeder';
  return jsonb_build_object('fed', v_f.word, 'hours', 4);
end;
$$;

-- ---------- existing functions, now with the helpful items ----------
create or replace function public.my_aquarium()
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
    'settings', public._aquarium_settings_for(v_me),
    'sell', public._aquarium_sell_info(v_me),
    'balance', (select spendable from public.credit_totals(v_me)),
    'now', now(),
    'fish', coalesce((
      select jsonb_agg(public._aquarium_fish_json(f) order by (f.fed_until > now()) desc, f.added_at)
      from public.aquarium_fish f where f.user_id = v_me and f.sold_at is null), '[]'::jsonb),
    'catches', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'word', c.word, 'reading', c.reading, 'level', c.level,
                                          'kg', c.kg, 'golden', c.golden, 'caught_at', c.caught_at)
                       order by c.golden desc, c.kg desc, c.caught_at desc)
      from (select * from public.fishing_catches c
            where c.user_id = v_me and not exists (select 1 from public.aquarium_fish a where a.catch_id = c.id)
            order by c.golden desc, c.kg desc, c.caught_at desc limit 60) c), '[]'::jsonb)
  );
end;
$$;

create or replace function public.aquarium_feed(p_fish bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_s jsonb := public._aquarium_settings_for(v_me);
  v_cost int := (v_s ->> 'feed_cost')::int;
  v_add interval := make_interval(hours => (v_s ->> 'feed_hours')::int);
  v_max timestamptz := now() + make_interval(hours => (v_s ->> 'max_hours')::int);
  v_f public.aquarium_fish;
begin
  perform 1 from public.profiles where id = v_me for update;
  select * into v_f from public.aquarium_fish where id = p_fish and user_id = v_me for update;
  if v_f.id is null then
    raise exception 'aquarium_fish_not_found';
  end if;
  if v_f.sold_at is not null then
    raise exception 'aquarium_fish_not_found';
  end if;
  if v_f.fed_until <= now() then
    raise exception 'aquarium_fish_dead';
  end if;
  -- already full: another feed would not add a whole feed's time
  if v_f.fed_until + v_add > v_max + interval '1 minute' then
    raise exception 'aquarium_fish_full';
  end if;
  if (select spendable from public.credit_totals(v_me)) < v_cost then
    raise exception 'aquarium_not_enough_credits';
  end if;
  update public.aquarium_fish
  set fed_until = least(fed_until + v_add, v_max), feeds = feeds + 1, last_fed_at = now()
  where id = v_f.id
  returning * into v_f;
  if v_cost > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_me, -v_cost, 0, 'aquarium', 'Aquarium: fed ' || v_f.word, 'aquarium:' || v_f.id,
            'aquarium-feed:' || v_f.id || ':' || v_f.feeds);
  end if;
  return jsonb_build_object('fish', public._aquarium_fish_json(v_f), 'cost', v_cost,
                            'balance', (select spendable from public.credit_totals(v_me)));
end;
$$;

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
  select * into v_a from public.aquarium_species where id = p_id and user_id = v_me and sold_at is null for update;
  if v_a.id is null then
    raise exception 'aquarium_fish_not_found';
  end if;
  if v_a.last_fed_at is not null and public._jst_day(v_a.last_fed_at) = public._jst_day(now()) then
    raise exception 'species_fed_today';
  end if;
  if v_a.feeds >= 30 then
    raise exception 'species_full_grown';
  end if;
  -- snail helper: every 5th feed counts twice (never past full grown)
  update public.aquarium_species
  set feeds = least(30, feeds + 1 + case when (feeds + 1) % 5 = 0 and public._decor_on(v_me, 'snail') then 1 else 0 end),
      last_fed_at = now()
  where id = v_a.id returning * into v_a;
  select * into v_s from public.species where id = v_a.species_id;
  return jsonb_build_object('creature', public._aq_species_json(v_a, v_s));
end;
$$;


revoke all on function public._decor_fits(text, text), public._aquarium_decor_json(uuid), public._decor_on(uuid, text),
  public._aquarium_settings_for(uuid) from public, anon, authenticated;
revoke all on function public.my_aquarium_decor(), public.aquarium_buy_decor(text), public.aquarium_place_decor(text, text),
  public.get_aquarium_decor(text), public.aquarium_feed_all(), public.admin_aquarium_decor(),
  public.admin_set_decor(text, int, boolean), public.aquarium_auto_feed() from public, anon;
grant execute on function public.my_aquarium_decor(), public.aquarium_buy_decor(text), public.aquarium_place_decor(text, text),
  public.get_aquarium_decor(text), public.aquarium_feed_all(), public.admin_aquarium_decor(),
  public.admin_set_decor(text, int, boolean), public.aquarium_auto_feed() to authenticated;

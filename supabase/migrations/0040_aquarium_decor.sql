-- =====================================================================
-- 0040: Aquarium decorations + diver (owner, Dec 2026)
-- =====================================================================
-- Students buy decorations with credits and place them in fixed spots of
-- their tank: background, sand colour, left / center / right floor and the
-- back corner. Items are bought once and kept forever (also when taken out).
-- The diver swims around the tank; tapping it feeds every hungry fish
-- (under 12 hours left) at the normal feeding price.
-- Friends and profile visitors see the decorations. Admin -> Aquarium can
-- change each price and turn items on/off.
--
-- Needs 0030, 0038. Safe to run more than once. Adds three tables; no
-- existing data is changed.

-- ---------- the shop list ----------
create table if not exists public.aquarium_decor_items (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  -- which spot it fits: side = left or right floor
  kind text not null check (kind in ('background', 'sand', 'center', 'side', 'corner', 'diver')),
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
  ('diver', 'diver', 700, 190)
on conflict (key) do nothing;

-- ---------- what each student owns / where it is ----------
create table if not exists public.aquarium_decor_owned (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_key text not null references public.aquarium_decor_items (key) on update cascade,
  price int not null,
  bought_at timestamptz not null default now(),
  primary key (user_id, item_key)
);
create table if not exists public.aquarium_decor_placed (
  user_id uuid not null references public.profiles (id) on delete cascade,
  spot text not null check (spot in ('background', 'sand', 'left', 'center', 'right', 'corner', 'diver')),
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
  from unnest(array['background', 'sand', 'left', 'center', 'right', 'corner', 'diver']) s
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
  if p_spot is null or p_spot not in ('background', 'sand', 'left', 'center', 'right', 'corner', 'diver') then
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

revoke all on function public._decor_fits(text, text), public._aquarium_decor_json(uuid) from public, anon, authenticated;
revoke all on function public.my_aquarium_decor(), public.aquarium_buy_decor(text), public.aquarium_place_decor(text, text),
  public.get_aquarium_decor(text), public.aquarium_feed_all(), public.admin_aquarium_decor(),
  public.admin_set_decor(text, int, boolean) from public, anon;
grant execute on function public.my_aquarium_decor(), public.aquarium_buy_decor(text), public.aquarium_place_decor(text, text),
  public.get_aquarium_decor(text), public.aquarium_feed_all(), public.admin_aquarium_decor(),
  public.admin_set_decor(text, int, boolean) to authenticated;

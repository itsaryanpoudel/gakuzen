-- =====================================================================
-- 0038: Sell aquarium fish (owner, Dec 2026)
-- =====================================================================
-- A student can sell a fish or a special creature that is in their
-- aquarium for credits. Kanji fish by JLPT level (default N5 100, N4 120,
-- N3 150, N2 175, N1 200; golden x2), creatures by rarity (common 200,
-- rare 250, epic 350, legendary 500). At most 3 sales a Japan day. Prices
-- and the limit are set in Admin -> Aquarium (0 a day = selling is off).
--
-- A sold fish leaves the tank but is NOT deleted: it keeps its row with
-- sold_at / sold_price (history, admin pages, badges). The same catch can
-- never be added or sold twice. Credits from selling are spendable only
-- (they do not raise growth levels). Admins see sales in the activity
-- feed (0037) and Admin -> Aquarium.
--
-- Needs 0030, 0034, 0035, 0037. Safe to run more than once. No data is
-- deleted or changed; existing fish and creatures stay as they are.

-- ---------- settings (Admin -> Aquarium) ----------
alter table public.platform_settings add column if not exists aquarium_sell_prices jsonb not null
  default '{"N5":100,"N4":120,"N3":150,"N2":175,"N1":200,"common":200,"rare":250,"epic":350,"legendary":500}'::jsonb;
alter table public.platform_settings add column if not exists aquarium_sell_golden_x int not null default 2;
alter table public.platform_settings add column if not exists aquarium_sell_per_day int not null default 3;
alter table public.platform_settings drop constraint if exists platform_settings_aquarium_sell_range;
alter table public.platform_settings add constraint platform_settings_aquarium_sell_range check (
  aquarium_sell_golden_x between 1 and 10 and aquarium_sell_per_day between 0 and 100);

-- ---------- sold fish stay, marked as sold ----------
alter table public.aquarium_fish add column if not exists sold_at timestamptz;
alter table public.aquarium_fish add column if not exists sold_price int;
alter table public.aquarium_species add column if not exists sold_at timestamptz;
alter table public.aquarium_species add column if not exists sold_price int;
create index if not exists aquarium_fish_sold on public.aquarium_fish (sold_at) where sold_at is not null;
create index if not exists aquarium_species_sold on public.aquarium_species (sold_at) where sold_at is not null;

-- A species may be in the tank once at a time; after selling it, another catch of it can be added.
-- (Replaces the old one-row-per-species rule with "one unsold row per species". No rows change.)
create unique index if not exists aquarium_species_one_in_tank on public.aquarium_species (user_id, species_id) where sold_at is null;
alter table public.aquarium_species drop constraint if exists aquarium_species_user_id_species_id_key;

create or replace function public._aquarium_sell_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'prices', coalesce(s.aquarium_sell_prices, '{}'::jsonb),
    'golden_x', coalesce(s.aquarium_sell_golden_x, 2),
    'per_day', coalesce(s.aquarium_sell_per_day, 3))
  from public.platform_settings s where s.id;
$$;

-- How many sales I made today (Japan day).
create or replace function public._aquarium_sold_today(p_user uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select ((select count(*) from public.aquarium_fish
           where user_id = p_user and sold_at is not null and public._jst_day(sold_at) = public._jst_day(now()))
        + (select count(*) from public.aquarium_species
           where user_id = p_user and sold_at is not null and public._jst_day(sold_at) = public._jst_day(now())))::int;
$$;

-- Prices + how many sales are left today, for my aquarium page.
create or replace function public._aquarium_sell_info(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public._aquarium_sell_settings()
         || jsonb_build_object('sold_today', public._aquarium_sold_today(p_user));
$$;

-- ---------- selling ----------
-- Sell one of my kanji fish (alive, in the tank). Pays its level price (golden x golden_x).
create or replace function public.aquarium_sell_fish(p_fish bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_s jsonb := public._aquarium_sell_settings();
  v_f public.aquarium_fish;
  v_price int;
begin
  -- one sale at a time per account (no double selling from two tabs)
  perform 1 from public.profiles where id = v_me for update;
  select * into v_f from public.aquarium_fish where id = p_fish and user_id = v_me for update;
  if v_f.id is null or v_f.sold_at is not null then
    raise exception 'aquarium_fish_not_found';
  end if;
  if v_f.fed_until <= now() then
    raise exception 'aquarium_fish_dead';
  end if;
  if public._aquarium_sold_today(v_me) >= (v_s ->> 'per_day')::int then
    raise exception 'aquarium_sell_limit';
  end if;
  v_price := greatest(coalesce((v_s -> 'prices' ->> v_f.level)::int, 0), 0)
             * case when v_f.golden then (v_s ->> 'golden_x')::int else 1 end;
  -- leaves the tank now (its time ends at the sale, so badges count it as gone)
  update public.aquarium_fish set sold_at = now(), sold_price = v_price, fed_until = least(fed_until, now())
  where id = v_f.id;
  if v_price > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_me, v_price, 0, 'aquarium', 'Aquarium: sold ' || v_f.word, 'aquarium:' || v_f.id, 'aquarium-sell:fish:' || v_f.id);
  end if;
  return jsonb_build_object('price', v_price, 'balance', (select spendable from public.credit_totals(v_me)),
                            'sell', public._aquarium_sell_info(v_me));
end;
$$;

-- Sell one of my special creatures (in the tank). Pays its rarity price.
create or replace function public.aquarium_sell_species(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_s jsonb := public._aquarium_sell_settings();
  v_a public.aquarium_species;
  v_sp public.species;
  v_price int;
begin
  perform 1 from public.profiles where id = v_me for update;
  select * into v_a from public.aquarium_species where id = p_id and user_id = v_me for update;
  if v_a.id is null or v_a.sold_at is not null then
    raise exception 'aquarium_fish_not_found';
  end if;
  if public._aquarium_sold_today(v_me) >= (v_s ->> 'per_day')::int then
    raise exception 'aquarium_sell_limit';
  end if;
  select * into v_sp from public.species where id = v_a.species_id;
  v_price := greatest(coalesce((v_s -> 'prices' ->> v_sp.rarity)::int, 0), 0);
  update public.aquarium_species set sold_at = now(), sold_price = v_price where id = v_a.id;
  if v_price > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_me, v_price, 0, 'aquarium', 'Aquarium: sold ' || v_sp.name_en, 'aquarium-species:' || v_a.id,
            'aquarium-sell:species:' || v_a.id);
  end if;
  return jsonb_build_object('price', v_price, 'balance', (select spendable from public.credit_totals(v_me)),
                            'sell', public._aquarium_sell_info(v_me));
end;
$$;

-- Admin -> Aquarium: sell prices and the daily limit.
create or replace function public.admin_set_aquarium_sell(p_prices jsonb, p_golden_x int, p_per_day int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_clean jsonb := '{}'::jsonb;
begin
  perform public.require_admin();
  if p_prices is null or jsonb_typeof(p_prices) <> 'object' or p_golden_x is null or p_per_day is null
     or p_golden_x not between 1 and 10 or p_per_day not between 0 and 100 then
    raise exception 'invalid_request';
  end if;
  foreach v_key in array array['N5', 'N4', 'N3', 'N2', 'N1', 'common', 'rare', 'epic', 'legendary'] loop
    -- every price must be there, a whole number from 0 to 100,000
    if coalesce(jsonb_typeof(p_prices -> v_key), '') <> 'number' then
      raise exception 'invalid_request';
    end if;
    if (p_prices ->> v_key)::numeric <> floor((p_prices ->> v_key)::numeric)
       or (p_prices ->> v_key)::numeric not between 0 and 100000 then
      raise exception 'invalid_request';
    end if;
    v_clean := v_clean || jsonb_build_object(v_key, (p_prices ->> v_key)::int);
  end loop;
  update public.platform_settings
  set aquarium_sell_prices = v_clean, aquarium_sell_golden_x = p_golden_x, aquarium_sell_per_day = p_per_day,
      updated_at = now(), updated_by = auth.uid()
  where id;
  perform public.log_admin_action('aquarium_sell_settings', null, null,
    jsonb_build_object('prices', v_clean, 'golden_x', p_golden_x, 'per_day', p_per_day));
end;
$$;

-- ---------- existing functions: leave sold fish out ----------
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
    'settings', public._aquarium_settings(),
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
  v_s jsonb := public._aquarium_settings();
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

create or replace function public.get_aquarium(p_username text)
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
  return jsonb_build_object(
    'mine', v_user = v_viewer,
    'feed_hours', (public._aquarium_settings() ->> 'feed_hours')::int,
    'fish', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'word', f.word, 'level', f.level, 'golden', f.golden, 'feeds', f.feeds,
                                          'left_hours', round(extract(epoch from (f.fed_until - now())) / 3600.0, 2))
                       order by f.added_at)
      from public.aquarium_fish f where f.user_id = v_user and f.sold_at is null and f.fed_until > now()), '[]'::jsonb),
    'dead', (select count(*) from public.aquarium_fish f where f.user_id = v_user and f.sold_at is null and f.fed_until <= now())
  );
end;
$$;

create or replace function public.admin_aquarium_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'settings', public._aquarium_settings(),
    'totals', jsonb_build_object(
      'aquariums', (select count(distinct user_id) from public.aquarium_fish where sold_at is null),
      'alive', (select count(*) from public.aquarium_fish where sold_at is null and fed_until > now()),
      'dead', (select count(*) from public.aquarium_fish where sold_at is null and fed_until <= now()),
      'dying', (select count(*) from public.aquarium_fish where sold_at is null and fed_until > now() and fed_until <= now() + interval '24 hours'),
      'feeds', (select coalesce(sum(feeds), 0) from public.aquarium_fish),
      -- spent = money paid in the aquarium; sold = money paid out for sold fish and creatures (0038)
      'credits', (select coalesce(-sum(spendable_delta), 0) from public.credit_transactions where kind = 'aquarium' and spendable_delta < 0),
      'sold', (select count(*) from public.aquarium_fish where sold_at is not null)
              + (select count(*) from public.aquarium_species where sold_at is not null),
      'sold_credits', (select coalesce(sum(spendable_delta), 0) from public.credit_transactions
                       where kind = 'aquarium' and idempotency_key like 'aquarium-sell:%')),
    'sell', public._aquarium_sell_settings(),
    'aquariums', coalesce((
      select jsonb_agg(jsonb_build_object(
               'username', p.username, 'name', btrim(p.first_name || ' ' || p.last_name),
               'alive', a.alive, 'dead', a.dead, 'feeds', a.feeds, 'last_fed_at', a.last_fed_at,
               'next_death', a.next_death)
             order by a.alive desc, a.feeds desc)
      from (select user_id,
                   count(*) filter (where sold_at is null and fed_until > now()) as alive,
                   count(*) filter (where sold_at is null and fed_until <= now()) as dead,
                   sum(feeds) as feeds, max(last_fed_at) as last_fed_at,
                   min(fed_until) filter (where sold_at is null and fed_until > now()) as next_death
            from public.aquarium_fish group by user_id) a
      join public.profiles p on p.id = a.user_id), '[]'::jsonb),
    'strongest', coalesce((
      select jsonb_agg(x.j order by x.feeds desc, x.added_at)
      from (select jsonb_build_object('username', p.username, 'word', f.word, 'level', f.level, 'kg', f.kg,
                                      'golden', f.golden, 'feeds', f.feeds, 'added_at', f.added_at,
                                      'alive', f.fed_until > now(), 'sold', f.sold_at is not null) as j, f.feeds, f.added_at
            from public.aquarium_fish f join public.profiles p on p.id = f.user_id
            order by f.feeds desc, f.added_at limit 20) x), '[]'::jsonb),
    'dead_fish', coalesce((
      select jsonb_agg(x.j order by x.fed_until desc)
      from (select jsonb_build_object('username', p.username, 'word', f.word, 'level', f.level, 'feeds', f.feeds,
                                      'added_at', f.added_at, 'died_at', f.fed_until) as j, f.fed_until
            from public.aquarium_fish f join public.profiles p on p.id = f.user_id
            where f.sold_at is null and f.fed_until <= now() order by f.fed_until desc limit 100) x), '[]'::jsonb)
  );
end;
$$;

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
      where a.user_id = v_me and a.sold_at is null), '[]'::jsonb),
    'can_add', coalesce((
      select jsonb_agg(public._species_json(s) || jsonb_build_object('count', c.n)
                       order by public._rarity_rank(s.rarity) desc, s.id)
      from (select species_id, count(*) as n from public.species_catches where user_id = v_me group by species_id) c
      join public.species s on s.id = c.species_id
            -- not in the tank now, and caught more times than put in before (a sold one can be replaced by another catch)
      where not exists (select 1 from public.aquarium_species a where a.user_id = v_me and a.species_id = c.species_id and a.sold_at is null)
        and c.n > (select count(*) from public.aquarium_species a where a.user_id = v_me and a.species_id = c.species_id)),
      '[]'::jsonb)
  );
end;
$$;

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
  perform 1 from public.profiles where id = v_me for update;
  if not exists (select 1 from public.species_catches where user_id = v_me and species_id = p_species) then
    raise exception 'species_not_caught';
  end if;
  -- each catch can go into the tank once: after selling, only another catch of it can be added (0038)
  if (select count(*) from public.aquarium_species where user_id = v_me and species_id = p_species)
     >= (select count(*) from public.species_catches where user_id = v_me and species_id = p_species)
     and not exists (select 1 from public.aquarium_species where user_id = v_me and species_id = p_species and sold_at is null) then
    raise exception 'species_sold_already';
  end if;
  insert into public.aquarium_species (user_id, species_id) values (v_me, p_species)
  on conflict (user_id, species_id) where sold_at is null do nothing
  returning * into v_a;
  if v_a.id is null then
    raise exception 'aquarium_already_added';
  end if;
  select * into v_s from public.species where id = p_species;
  return jsonb_build_object('creature', public._aq_species_json(v_a, v_s));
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
  update public.aquarium_species set feeds = feeds + 1, last_fed_at = now() where id = v_a.id returning * into v_a;
  select * into v_s from public.species where id = v_a.species_id;
  return jsonb_build_object('creature', public._aq_species_json(v_a, v_s));
end;
$$;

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
    where a.user_id = v_user and a.sold_at is null), '[]'::jsonb);
end;
$$;

create or replace function public.admin_fishing_activity(
  p_type text default 'all', p_search text default null, p_days int default 7,
  p_limit int default 100, p_offset int default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_type text := case when p_type in ('solo', 'battle', 'golden', 'species', 'aquarium', 'pass') then p_type else 'all' end;
  v_q text := nullif(lower(btrim(coalesce(p_search, ''))), '');
  v_since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 366));
  v_limit int := least(greatest(coalesce(p_limit, 100), 1), 200);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
begin
  perform public.require_admin();
  return (
    with ev as (
      -- solo rounds
      select 'round'::text as type, 'solo'::text as grp, g.finished_at as at, g.user_id as u1, null::uuid as u2,
             jsonb_build_object('kg', coalesce(g.total_kg, 0), 'fish', coalesce(g.caught, 0),
                                'wrong', coalesce(g.wrong, 0), 'game_over', coalesce(g.wrong, 0) >= 2) as d
      from public.fishing_games g
      where g.finished_at >= v_since and v_type in ('all', 'solo')
      union all
      -- a new personal heaviest fish (solo rounds)
      select 'record', 'solo', c.caught_at, c.user_id, null,
             jsonb_build_object('word', c.word, 'reading', c.reading, 'level', c.level, 'kg', c.kg, 'before', c.prev)
      from (
        select fc.*, max(fc.kg) over (partition by fc.user_id order by fc.caught_at, fc.id
                                      rows between unbounded preceding and 1 preceding) as prev
        from public.fishing_catches fc
        where fc.game_id is not null and v_type in ('all', 'solo')
      ) c
      where c.caught_at >= v_since and c.prev is not null and c.kg > c.prev
      union all
      -- golden fish (solo rounds and battles)
      select 'golden', case when fc.game_id is null then 'battle' else 'solo' end, fc.caught_at, fc.user_id, null,
             jsonb_build_object('word', fc.word, 'reading', fc.reading, 'level', fc.level, 'kg', fc.kg,
                                'battle', fc.game_id is null)
      from public.fishing_catches fc
      where fc.golden and fc.caught_at >= v_since
        and (v_type in ('all', 'golden') or (v_type = 'solo' and fc.game_id is not null) or (v_type = 'battle' and fc.game_id is null))
      union all
      -- finished battles
      select 'battle', 'battle', b.finished_at, b.inviter, b.invitee,
             jsonb_build_object('kg1', b.inviter_kg, 'kg2', b.invitee_kg, 'fish1', b.inviter_fish, 'fish2', b.invitee_fish,
                                'result', b.result, 'winner', w.username, 'level', b.level)
      from public.fishing_battles b
      left join public.profiles w on w.id = b.winner
      where b.status = 'finished' and b.finished_at >= v_since and v_type in ('all', 'battle')
      union all
      -- invites that did not become a battle
      select 'battle_off', 'battle', b.created_at, b.inviter, b.invitee, jsonb_build_object('status', b.status)
      from public.fishing_battles b
      where b.status in ('declined', 'expired', 'cancelled') and b.created_at >= v_since and v_type in ('all', 'battle')
      union all
      -- special event species
      select 'species', 'species', sc.caught_at, sc.user_id, null,
             jsonb_build_object('name', s.name_en, 'name_ja', s.name_ja, 'rarity', s.rarity, 'credits', sc.credits)
      from public.species_catches sc
      join public.species s on s.id = sc.species_id
      where sc.caught_at >= v_since and v_type in ('all', 'species')
      union all
      -- aquarium: fish added / fed (from the credit history) / died (time ran out)
      select 'aquarium_add', 'aquarium', f.added_at, f.user_id, null,
             jsonb_build_object('word', f.word, 'level', f.level, 'kg', f.kg, 'golden', f.golden)
      from public.aquarium_fish f
      where f.added_at >= v_since and v_type in ('all', 'aquarium')
      union all
      select 'aquarium_feed', 'aquarium', t.created_at, t.user_id, null,
             jsonb_build_object('word', regexp_replace(t.reason, '^Aquarium: fed ', ''), 'credits', -t.spendable_delta)
      from public.credit_transactions t
      where t.kind = 'aquarium' and t.idempotency_key like 'aquarium-feed:%' and t.created_at >= v_since
        and v_type in ('all', 'aquarium')
      union all
      select 'aquarium_died', 'aquarium', f.fed_until, f.user_id, null,
             jsonb_build_object('word', f.word, 'level', f.level, 'feeds', f.feeds)
      from public.aquarium_fish f
      where f.sold_at is null and f.fed_until >= v_since and f.fed_until <= now() and v_type in ('all', 'aquarium')
      union all
      select 'aquarium_add', 'aquarium', a.added_at, a.user_id, null,
             jsonb_build_object('word', s.name_en, 'creature', true)
      from public.aquarium_species a
      join public.species s on s.id = a.species_id
      where a.added_at >= v_since and v_type in ('all', 'aquarium')
      union all
      -- sold fish and creatures (0038)
      select 'aquarium_sold', 'aquarium', f.sold_at, f.user_id, null,
             jsonb_build_object('word', f.word, 'level', f.level, 'golden', f.golden, 'credits', f.sold_price)
      from public.aquarium_fish f
      where f.sold_at >= v_since and v_type in ('all', 'aquarium')
      union all
      select 'aquarium_sold', 'aquarium', a.sold_at, a.user_id, null,
             jsonb_build_object('word', s.name_en, 'rarity', s.rarity, 'creature', true, 'credits', a.sold_price)
      from public.aquarium_species a
      join public.species s on s.id = a.species_id
      where a.sold_at >= v_since and v_type in ('all', 'aquarium')
      union all
      -- passes
      select 'pass_ask', 'pass', r.requested_at, r.user_id, null, jsonb_build_object('status', r.status)
      from public.fishing_pass_requests r
      where r.requested_at >= v_since and v_type in ('all', 'pass')
      union all
      select 'pass_given', 'pass', ps.given_at, ps.user_id, ps.given_by, jsonb_build_object('until', ps.until)
      from public.fishing_passes ps
      where ps.given_at >= v_since and v_type in ('all', 'pass')
    ), named as (
      select ev.*, p1.username as username, p2.username as other
      from ev
      join public.profiles p1 on p1.id = ev.u1
      left join public.profiles p2 on p2.id = ev.u2
      where v_q is null or p1.username like '%' || v_q || '%' or coalesce(p2.username, '') like '%' || v_q || '%'
    )
    select jsonb_build_object(
      'total', (select count(*) from named),
      'since', v_since,
      'counts', (select coalesce(jsonb_object_agg(type, n), '{}'::jsonb) from (select type, count(*) as n from named group by type) k),
      'list', coalesce((
        select jsonb_agg(jsonb_build_object('type', x.type, 'group', x.grp, 'at', x.at,
                                            'username', x.username, 'other', x.other, 'd', x.d) order by x.at desc, x.type)
        from (select * from named order by at desc, type limit v_limit offset v_offset) x
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public._aquarium_sell_settings(), public._aquarium_sold_today(uuid), public._aquarium_sell_info(uuid)
  from public, anon, authenticated;
revoke all on function public.aquarium_sell_fish(bigint), public.aquarium_sell_species(bigint),
  public.admin_set_aquarium_sell(jsonb, int, int) from public, anon;
grant execute on function public.aquarium_sell_fish(bigint), public.aquarium_sell_species(bigint),
  public.admin_set_aquarium_sell(jsonb, int, int) to authenticated;

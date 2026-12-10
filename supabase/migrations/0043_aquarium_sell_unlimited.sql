-- =====================================================================
-- 0043: Unlimited fish selling (owner, Dec 2026)
-- =====================================================================
-- "Sales a day" may now be -1 = unlimited (0 still = selling off, 1-100 =
-- that many a Japan day). The owner asked for unlimited, so the setting is
-- set to -1 now; an admin can change it in Admin -> Aquarium.
--
-- Needs 0038. Safe to run more than once. Only the one "sales a day"
-- setting changes; no other data is changed.

alter table public.platform_settings drop constraint if exists platform_settings_aquarium_sell_range;
alter table public.platform_settings add constraint platform_settings_aquarium_sell_range check (
  aquarium_sell_golden_x between 1 and 10 and aquarium_sell_per_day between -1 and 100);

update public.platform_settings set aquarium_sell_per_day = -1 where id;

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
  -- per_day -1 = unlimited (0043)
  if (v_s ->> 'per_day')::int >= 0 and public._aquarium_sold_today(v_me) >= (v_s ->> 'per_day')::int then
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
  -- per_day -1 = unlimited (0043)
  if (v_s ->> 'per_day')::int >= 0 and public._aquarium_sold_today(v_me) >= (v_s ->> 'per_day')::int then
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
     or p_golden_x not between 1 and 10 or p_per_day not between -1 and 100 then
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

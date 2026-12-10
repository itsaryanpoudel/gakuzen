-- =====================================================================
-- 0042: Free country flag for the aquarium (owner, Dec 2026)
-- =====================================================================
-- A new decoration spot "flag" with one free item: a waving flag of the
-- country the student chose (registration or Settings). It has its own
-- spot, so it never takes the place of a bought decoration. Friends see it
-- when they visit the tank. A student without a country is asked to choose
-- one in Settings first.
--
-- Needs 0007 (countries), 0040. Safe to run more than once. No data is
-- deleted or changed (only the two "allowed values" lists get 'flag').

alter table public.aquarium_decor_items drop constraint if exists aquarium_decor_items_kind_check;
alter table public.aquarium_decor_items add constraint aquarium_decor_items_kind_check
  check (kind in ('background', 'sand', 'center', 'side', 'corner', 'diver', 'equipment', 'flag'));
alter table public.aquarium_decor_placed drop constraint if exists aquarium_decor_placed_spot_check;
alter table public.aquarium_decor_placed add constraint aquarium_decor_placed_spot_check
  check (spot in ('background', 'sand', 'left', 'center', 'right', 'corner', 'diver', 'equipment', 'flag'));

insert into public.aquarium_decor_items (key, kind, price, sort) values ('country_flag', 'flag', 0, 5)
on conflict (key) do nothing;

-- What a tank looks like: {spot: item}, the heaviest fish's kanji and, when
-- the flag is in the tank, the owner's country code (for the flag picture).
create or replace function public._aquarium_decor_json(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'placed', coalesce((select jsonb_object_agg(spot, item_key) from public.aquarium_decor_placed where user_id = p_user), '{}'::jsonb),
    'best_word', (select word from public.fishing_catches where user_id = p_user order by kg desc, caught_at limit 1),
    'country', case when exists (select 1 from public.aquarium_decor_placed where user_id = p_user and spot = 'flag')
                    then (select country_code from public.profiles where id = p_user) end);
$$;

-- My shop: also my own country (to show my flag in the shop before it is placed).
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
    'my_country', (select country_code from public.profiles where id = v_me),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('key', i.key, 'kind', i.kind, 'price', i.price, 'owned', o.user_id is not null)
                       order by i.sort, i.key)
      from public.aquarium_decor_items i
      left join public.aquarium_decor_owned o on o.item_key = i.key and o.user_id = v_me
      where i.active or o.user_id is not null), '[]'::jsonb));
end;
$$;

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
  -- the flag shows the country chosen in Settings
  if v_i.kind = 'flag' and (select country_code from public.profiles where id = v_me) is null then
    raise exception 'decor_no_country';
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
  from unnest(array['background', 'sand', 'left', 'center', 'right', 'corner', 'diver', 'equipment', 'flag']) s
  where public._decor_fits(s, v_i.kind)
    and not exists (select 1 from public.aquarium_decor_placed where user_id = v_me and spot = s)
  limit 1;
  if v_spot is not null then
    insert into public.aquarium_decor_placed (user_id, spot, item_key) values (v_me, v_spot, p_key);
  end if;
  return public.my_aquarium_decor();
end;
$$;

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
  if p_spot is null or p_spot not in ('background', 'sand', 'left', 'center', 'right', 'corner', 'diver', 'equipment', 'flag') then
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

-- ---------- "What's new" announcement draft (admin publishes it) ----------
-- Students who open it get "▶ Show me how" (tour "flag" in src/lib/tours.ts).
insert into public.events (id, title, description, category, image_path, audience, status, created_by_role)
values (
  '0e5a0042-0000-4000-8000-000000000001',
  '🏳️ Your country''s flag in your aquarium · 国旗をかざろう · आफ्नो देशको झन्डा',
  $t$Show where you're from! Your country's flag can now wave in your aquarium, for free.

🏳️ Tap 🎨 Decorate → "My flag" → 🎁 Free. It has its own spot, so your other decorations stay.
🌏 It uses the country you chose in Settings. Friends see it when they visit your tank.
📺 New: tap the tank to watch it full screen. On a phone it turns sideways to fill the screen. Tap ← Back to return.

――――――――――
あなたの国の旗を水そうにかざれるようになりました(無料)!

🏳️ 🎨「かざる」→「国旗」→ 🎁「無料」をタップ。専用の場所に立つので、ほかのかざりはそのままです。
🌏 設定でえらんだ国の旗です。友だちも水そうを見に来たときに見られます。
📺 新しく:水そうをタップすると全画面で見られます。スマホでは横向きになって画面いっぱいに。「← もどる」で元にもどります。

――――――――――
तपाईं कहाँबाट हुनुहुन्छ देखाउनुहोस्! अब तपाईंको देशको झन्डा एक्वेरियममा निःशुल्क फहराउन सक्छ।

🏳️ 🎨 सजाउनुहोस् → "मेरो झन्डा" → 🎁 निःशुल्क थिच्नुहोस्। यसको आफ्नै ठाउँ छ, त्यसैले अरू सजावट जस्ताको तस्तै रहन्छन्।
🌏 सेटिङमा छानेको देशको झन्डा देखिन्छ। साथीहरूले तपाईंको ट्याङ्क हेर्दा देख्छन्।
📺 नयाँ: ट्याङ्क थिचेर पूरा स्क्रिनमा हेर्नुहोस्। फोनमा स्क्रिन भरिने गरी तेर्सो हुन्छ। फर्कन ← फर्कनुहोस् थिच्नुहोस्।$t$,
  'announcement', 'site/aquarium-flag.jpg', 'everyone', 'draft', 'admin'
)
on conflict (id) do nothing;

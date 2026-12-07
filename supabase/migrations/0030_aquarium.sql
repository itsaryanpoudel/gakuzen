-- =====================================================================
-- 0030: Aquarium (owner, Dec 2026)
-- =====================================================================
-- Students move fish they caught in Kanji Fishing into their own aquarium
-- (costs credits, default 200 per fish). Each fish has its own timer: a
-- feed (default 3 credits) adds time (default 24 hours, up to 7 days ahead)
-- and makes the fish stronger (strength = number of feeds). When the time
-- runs out the fish dies and stays in the aquarium's memorial. Prices and
-- times are set by admins (Admin → Aquarium), who also see every
-- aquarium, the dead fish and the strongest fish.
--
-- Safe to run more than once. Changes no existing data. Needs 0023.

-- ---------- settings (one row, Admin → Aquarium) ----------
alter table public.platform_settings add column if not exists aquarium_fish_cost int not null default 200;
alter table public.platform_settings add column if not exists aquarium_feed_cost int not null default 3;
alter table public.platform_settings add column if not exists aquarium_feed_hours int not null default 24;
alter table public.platform_settings add column if not exists aquarium_max_hours int not null default 168;
alter table public.platform_settings drop constraint if exists platform_settings_aquarium_range;
alter table public.platform_settings add constraint platform_settings_aquarium_range check (
  aquarium_fish_cost between 0 and 100000 and aquarium_feed_cost between 0 and 10000
  and aquarium_feed_hours between 1 and 168 and aquarium_max_hours between 1 and 720
  and aquarium_max_hours >= aquarium_feed_hours);

-- spending credits in the aquarium
alter table public.credit_transactions drop constraint if exists credit_transactions_kind_check;
alter table public.credit_transactions add constraint credit_transactions_kind_check check (kind in (
  'quiz_correct', 'quiz_wrong', 'quiz_skip', 'quiz_timeout',
  'daily_login', 'admin_add', 'admin_deduct', 'game', 'aquarium'
));

-- ---------- the fish ----------
-- A copy of the caught fish (so the aquarium keeps it as it was). Alive
-- while fed_until is in the future; it died at fed_until otherwise.
create table if not exists public.aquarium_fish (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  catch_id bigint unique references public.fishing_catches (id) on delete set null,
  word text not null,
  reading text not null,
  level text not null check (level in ('N5', 'N4', 'N3', 'N2', 'N1')),
  kg numeric(5, 1) not null,
  golden boolean not null default false,
  feeds int not null default 0,
  added_at timestamptz not null default now(),
  last_fed_at timestamptz,
  fed_until timestamptz not null
);
create index if not exists aquarium_fish_user on public.aquarium_fish (user_id, added_at);
create index if not exists aquarium_fish_until on public.aquarium_fish (fed_until);
alter table public.aquarium_fish enable row level security;
revoke all on public.aquarium_fish from anon, authenticated;

create or replace function public._aquarium_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'fish_cost', coalesce(s.aquarium_fish_cost, 200),
    'feed_cost', coalesce(s.aquarium_feed_cost, 3),
    'feed_hours', coalesce(s.aquarium_feed_hours, 24),
    'max_hours', coalesce(s.aquarium_max_hours, 168))
  from public.platform_settings s where s.id;
$$;

create or replace function public._aquarium_fish_json(f public.aquarium_fish)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', f.id, 'word', f.word, 'reading', f.reading, 'level', f.level, 'kg', f.kg, 'golden', f.golden,
    'feeds', f.feeds, 'added_at', f.added_at, 'last_fed_at', f.last_fed_at, 'fed_until', f.fed_until,
    'alive', f.fed_until > now());
$$;

-- ---------- student ----------
-- My aquarium: settings, balance, my fish (alive first) and the caught fish I can still add.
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
    'balance', (select spendable from public.credit_totals(v_me)),
    'now', now(),
    'fish', coalesce((
      select jsonb_agg(public._aquarium_fish_json(f) order by (f.fed_until > now()) desc, f.added_at)
      from public.aquarium_fish f where f.user_id = v_me), '[]'::jsonb),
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

-- Move a caught fish into my aquarium (pays the fish price). It starts with one feed's time.
create or replace function public.aquarium_add_fish(p_catch bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_s jsonb := public._aquarium_settings();
  v_cost int := (v_s ->> 'fish_cost')::int;
  v_c public.fishing_catches;
  v_f public.aquarium_fish;
begin
  -- one spend at a time per account (no double spending from two tabs)
  perform 1 from public.profiles where id = v_me for update;
  select * into v_c from public.fishing_catches where id = p_catch and user_id = v_me;
  if v_c.id is null then
    raise exception 'aquarium_fish_not_found';
  end if;
  if exists (select 1 from public.aquarium_fish where catch_id = p_catch) then
    raise exception 'aquarium_already_added';
  end if;
  if (select spendable from public.credit_totals(v_me)) < v_cost then
    raise exception 'aquarium_not_enough_credits';
  end if;
  insert into public.aquarium_fish (user_id, catch_id, word, reading, level, kg, golden, fed_until)
  values (v_me, v_c.id, v_c.word, v_c.reading, v_c.level, v_c.kg, v_c.golden,
          now() + make_interval(hours => (v_s ->> 'feed_hours')::int))
  returning * into v_f;
  if v_cost > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_me, -v_cost, 0, 'aquarium', 'Aquarium: new fish ' || v_c.word, 'aquarium:' || v_f.id, 'aquarium-add:' || v_f.id);
  end if;
  return jsonb_build_object('fish', public._aquarium_fish_json(v_f), 'cost', v_cost,
                            'balance', (select spendable from public.credit_totals(v_me)));
end;
$$;

-- Feed one of my living fish: pays the feed price, adds time (up to the
-- limit ahead) and one point of strength.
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

-- Someone's aquarium on their profile page (logged-in users): living fish
-- and how many have died. Nothing else about the person.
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
      from public.aquarium_fish f where f.user_id = v_user and f.fed_until > now()), '[]'::jsonb),
    'dead', (select count(*) from public.aquarium_fish f where f.user_id = v_user and f.fed_until <= now())
  );
end;
$$;

-- ---------- admin ----------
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
      'aquariums', (select count(distinct user_id) from public.aquarium_fish),
      'alive', (select count(*) from public.aquarium_fish where fed_until > now()),
      'dead', (select count(*) from public.aquarium_fish where fed_until <= now()),
      'dying', (select count(*) from public.aquarium_fish where fed_until > now() and fed_until <= now() + interval '24 hours'),
      'feeds', (select coalesce(sum(feeds), 0) from public.aquarium_fish),
      'credits', (select coalesce(-sum(spendable_delta), 0) from public.credit_transactions where kind = 'aquarium')),
    'aquariums', coalesce((
      select jsonb_agg(jsonb_build_object(
               'username', p.username, 'name', btrim(p.first_name || ' ' || p.last_name),
               'alive', a.alive, 'dead', a.dead, 'feeds', a.feeds, 'last_fed_at', a.last_fed_at,
               'next_death', a.next_death)
             order by a.alive desc, a.feeds desc)
      from (select user_id,
                   count(*) filter (where fed_until > now()) as alive,
                   count(*) filter (where fed_until <= now()) as dead,
                   sum(feeds) as feeds, max(last_fed_at) as last_fed_at,
                   min(fed_until) filter (where fed_until > now()) as next_death
            from public.aquarium_fish group by user_id) a
      join public.profiles p on p.id = a.user_id), '[]'::jsonb),
    'strongest', coalesce((
      select jsonb_agg(x.j order by x.feeds desc, x.added_at)
      from (select jsonb_build_object('username', p.username, 'word', f.word, 'level', f.level, 'kg', f.kg,
                                      'golden', f.golden, 'feeds', f.feeds, 'added_at', f.added_at,
                                      'alive', f.fed_until > now()) as j, f.feeds, f.added_at
            from public.aquarium_fish f join public.profiles p on p.id = f.user_id
            order by f.feeds desc, f.added_at limit 20) x), '[]'::jsonb),
    'dead_fish', coalesce((
      select jsonb_agg(x.j order by x.fed_until desc)
      from (select jsonb_build_object('username', p.username, 'word', f.word, 'level', f.level, 'feeds', f.feeds,
                                      'added_at', f.added_at, 'died_at', f.fed_until) as j, f.fed_until
            from public.aquarium_fish f join public.profiles p on p.id = f.user_id
            where f.fed_until <= now() order by f.fed_until desc limit 100) x), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_set_aquarium_settings(p_fish_cost int, p_feed_cost int, p_feed_hours int, p_max_hours int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_fish_cost is null or p_feed_cost is null or p_feed_hours is null or p_max_hours is null
     or p_fish_cost not between 0 and 100000 or p_feed_cost not between 0 and 10000
     or p_feed_hours not between 1 and 168 or p_max_hours not between 1 and 720 or p_max_hours < p_feed_hours then
    raise exception 'invalid_request';
  end if;
  update public.platform_settings
  set aquarium_fish_cost = p_fish_cost, aquarium_feed_cost = p_feed_cost,
      aquarium_feed_hours = p_feed_hours, aquarium_max_hours = p_max_hours,
      updated_at = now(), updated_by = auth.uid()
  where id;
  perform public.log_admin_action('aquarium_settings', null, null, jsonb_build_object(
    'fish_cost', p_fish_cost, 'feed_cost', p_feed_cost, 'feed_hours', p_feed_hours, 'max_hours', p_max_hours));
end;
$$;

revoke execute on function
  public._aquarium_settings(), public._aquarium_fish_json(public.aquarium_fish)
from public, anon, authenticated;
revoke execute on function
  public.my_aquarium(), public.aquarium_add_fish(bigint), public.aquarium_feed(bigint), public.get_aquarium(text),
  public.admin_aquarium_overview(), public.admin_set_aquarium_settings(int, int, int, int)
from public, anon;
grant execute on function
  public.my_aquarium(), public.aquarium_add_fish(bigint), public.aquarium_feed(bigint), public.get_aquarium(text),
  public.admin_aquarium_overview(), public.admin_set_aquarium_settings(int, int, int, int)
to authenticated;

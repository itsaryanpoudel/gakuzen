-- 0036: Kanji Fishing open days (owner, Dec 2026).
--
-- Students can play Kanji Fishing (rounds and battles) only on the open days,
-- Japan time — Saturday and Sunday to start with. Teachers and admins can
-- always play. Admin → Kanji Fishing → Open days: on/off, which days, and
-- optional opening hours. Storage, aquarium and collection stay open.
-- A round or battle that already started may finish after closing time.
--
-- Needs 0023, 0032. Safe to run twice. Nothing is deleted.

alter table public.platform_settings add column if not exists fishing_days_on boolean not null default true;
alter table public.platform_settings add column if not exists fishing_days int[] not null default '{6,7}';
alter table public.platform_settings add column if not exists fishing_open_from time;
alter table public.platform_settings add column if not exists fishing_open_to time;
alter table public.platform_settings drop constraint if exists platform_settings_fishing_days_check;
alter table public.platform_settings add constraint platform_settings_fishing_days_check check (
  fishing_days <@ '{1,2,3,4,5,6,7}'::int[]
  and ((fishing_open_from is null and fishing_open_to is null)
       or (fishing_open_from is not null and fishing_open_to is not null and fishing_open_from < fishing_open_to)));

-- Open now? Days are ISO (1 = Monday … 7 = Sunday), Japan time. Hours: from
-- (inclusive) to (exclusive); none = all day. Also the next opening and,
-- while open, when it closes (Sat + Sun all day = closes Sunday midnight).
create or replace function public._fishing_window(p_at timestamptz default now())
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.platform_settings;
  v_local timestamp := p_at at time zone 'Asia/Tokyo';
  v_days int[];
  v_from interval;
  v_to interval;
  v_open boolean;
  v_next timestamp;
  v_close timestamp;
  v_d date;
  i int;
begin
  select * into v_s from public.platform_settings limit 1;
  v_days := coalesce(v_s.fishing_days, '{6,7}');
  v_from := coalesce(v_s.fishing_open_from, '00:00')::interval;
  v_to := coalesce(v_s.fishing_open_to::interval, interval '24 hours');
  v_open := not coalesce(v_s.fishing_days_on, true)
            or (extract(isodow from v_local)::int = any (v_days)
                and v_local - date_trunc('day', v_local) >= v_from
                and v_local - date_trunc('day', v_local) < v_to);
  if coalesce(v_s.fishing_days_on, true) then
    if v_open then
      v_d := v_local::date;
      v_close := v_d + v_to;
      -- whole days in a row (e.g. Saturday + Sunday) stay open across midnight
      while v_from = interval '0' and v_to = interval '24 hours'
            and extract(isodow from v_d + 1)::int = any (v_days) and v_close < v_local + interval '8 days' loop
        v_d := v_d + 1;
        v_close := v_d + v_to;
      end loop;
    else
      for i in 0..7 loop
        v_d := v_local::date + i;
        if extract(isodow from v_d)::int = any (v_days) and v_d + v_from > v_local then
          v_next := v_d + v_from;
          exit;
        end if;
      end loop;
    end if;
  end if;
  return jsonb_build_object(
    'on', coalesce(v_s.fishing_days_on, true),
    'days', to_jsonb(v_days),
    'from', to_char(v_s.fishing_open_from, 'HH24:MI'),
    'to', to_char(v_s.fishing_open_to, 'HH24:MI'),
    'open', v_open,
    'next_open', v_next at time zone 'Asia/Tokyo',
    'closes_at', case when v_open and coalesce(v_s.fishing_days_on, true) then v_close at time zone 'Asia/Tokyo' end);
end;
$$;

-- Students: only on open days. Teachers and admins: always.
create or replace function public._fishing_require_open(p_user uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select role from public.profiles where id = p_user) in ('teacher', 'admin') then
    return;
  end if;
  if not (public._fishing_window() ->> 'open')::boolean then
    raise exception 'fishing_closed';
  end if;
end;
$$;

-- For the Kanji Fishing page: the open days and whether I can play now.
create or replace function public.fishing_schedule()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_w jsonb := public._fishing_window();
  v_staff boolean := (select role from public.profiles where id = v_me) in ('teacher', 'admin');
begin
  return v_w || jsonb_build_object('staff', v_staff, 'open_for_me', v_staff or (v_w ->> 'open')::boolean, 'now', now());
end;
$$;

-- Admin → Kanji Fishing → Open days.
create or replace function public.admin_set_fishing_schedule(p_on boolean, p_days int[], p_from text, p_to text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days int[] := (select coalesce(array_agg(distinct d order by d), '{}') from unnest(coalesce(p_days, '{}')) d);
  v_from time;
  v_to time;
begin
  perform public.require_admin();
  if not (v_days <@ '{1,2,3,4,5,6,7}'::int[]) then
    raise exception 'invalid_request';
  end if;
  if coalesce(p_on, true) and cardinality(v_days) = 0 then
    raise exception 'fishing_no_days';
  end if;
  if nullif(btrim(coalesce(p_from, '')), '') is not null or nullif(btrim(coalesce(p_to, '')), '') is not null then
    if coalesce(p_from, '') !~ '^\d{2}:\d{2}$' or coalesce(p_to, '') !~ '^\d{2}:\d{2}$' then
      raise exception 'fishing_bad_hours';
    end if;
    begin
      v_from := p_from::time;
      v_to := p_to::time;
    exception when others then
      raise exception 'fishing_bad_hours';
    end;
    if v_from >= v_to then
      raise exception 'fishing_bad_hours';
    end if;
  end if;
  update public.platform_settings
  set fishing_days_on = coalesce(p_on, true), fishing_days = v_days, fishing_open_from = v_from, fishing_open_to = v_to,
      updated_at = now(), updated_by = auth.uid()
  where id;
  perform public.log_admin_action('fishing_schedule', null, null,
    jsonb_build_object('on', coalesce(p_on, true), 'days', v_days, 'from', p_from, 'to', p_to));
  return public._fishing_window();
end;
$$;

-- The three places where play starts get the open-days check (bodies otherwise unchanged from 0023 / 0032).
create or replace function public.start_fishing_round()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_a text := public._fishing_access(v_me);
  v_cost int := coalesce((select fishing_cost from public.platform_settings limit 1), 10);
  v_words jsonb;
  v_id uuid;
begin
  perform public._fishing_require_open(v_me); -- 0036: open days
  if v_a = 'locked' then
    raise exception 'fishing_locked';
  end if;
  if v_a not in ('admin', 'open', 'approved') then
    raise exception 'fishing_no_access';
  end if;
  if (select spendable from public.credit_totals(v_me)) < v_cost then
    raise exception 'fishing_not_enough_credits';
  end if;
  -- 40 random words; then, separately, about 1 in 8 golden. (Written in steps on purpose: in one
  -- query Postgres reuses the shuffle's random() for "random() < 0.12", and nearly every fish
  -- came out golden.)
  with picked as materialized (
    select id, prompt, correct_answer, wrong_answers, level
    from public.questions
    where category = 'kanji' and question_type = 'reading' and is_active and level in ('N5', 'N4', 'N3', 'N2', 'N1')
    order by random()
    limit 40
  ), gold as materialized (
    select p.*, (random() * 100 < 12) as golden from picked p
  ), q as materialized (
    select g.*, public._fishing_kg(g.level, g.golden) as kg from gold g
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id, 'word', q.prompt, 'answer', q.correct_answer, 'near', to_jsonb(q.wrong_answers),
           'level', q.level, 'golden', q.golden, 'kg', q.kg)), '[]'::jsonb)
    into v_words
  from q;
  if jsonb_array_length(v_words) < 5 then
    raise exception 'no_questions_available';
  end if;
  insert into public.fishing_games (user_id, level, words, cost)
  values (v_me, 'ALL', (select jsonb_agg(jsonb_build_object('id', w ->> 'id', 'golden', (w ->> 'golden')::boolean,
                                                           'kg', (w ->> 'kg')::numeric, 'level', w ->> 'level'))
                        from jsonb_array_elements(v_words) w), v_cost)
  returning id into v_id;
  if v_cost > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_me, -v_cost, 0, 'game', 'Kanji Fishing round', 'fishing:' || v_id, 'fishing-cost:' || v_id);
  end if;
  return jsonb_build_object(
    'game', v_id,
    'cost', v_cost,
    'balance', (select spendable from public.credit_totals(v_me)),
    'words', v_words,
    'pool', coalesce((
      select jsonb_agg(r.correct_answer) from (
        select distinct correct_answer from public.questions
        where category = 'kanji' and question_type = 'reading' and is_active
        order by correct_answer limit 600
      ) r
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.battle_invite(p_username text, p_level text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_other uuid;
  v_cost int := coalesce((select fishing_cost from public.platform_settings limit 1), 10);
  v_id uuid;
begin
  perform public._fishing_require_open(v_me); -- 0036: open days
  if p_level is null or p_level not in ('N5', 'N4', 'N3', 'N2', 'N1', 'ALL') then
    raise exception 'invalid_request';
  end if;
  select id into v_other from public.profiles where username = lower(btrim(coalesce(p_username, ''))) and status = 'active';
  if v_other is null or v_other = v_me then
    raise exception 'battle_not_friend';
  end if;
  if not exists (select 1 from public.friendships
                 where status = 'accepted' and ((requester = v_me and addressee = v_other) or (requester = v_other and addressee = v_me))) then
    raise exception 'battle_not_friend';
  end if;
  if public._fishing_access(v_me) not in ('admin', 'open', 'approved') then
    raise exception 'fishing_no_access';
  end if;
  if public._fishing_access(v_other) not in ('admin', 'open', 'approved') then
    raise exception 'battle_friend_no_access';
  end if;
  if (select spendable from public.credit_totals(v_me)) < v_cost then
    raise exception 'fishing_not_enough_credits';
  end if;
  if not public._battle_online(v_other) then
    raise exception 'battle_friend_offline';
  end if;
  if public._battle_open(v_me) is not null then
    raise exception 'battle_busy';
  end if;
  if public._battle_open(v_other) is not null then
    raise exception 'battle_friend_busy';
  end if;
  insert into public.fishing_battles (inviter, invitee, level) values (v_me, v_other, p_level) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.battle_respond(p_battle uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_b public.fishing_battles;
  v_cost int := coalesce((select fishing_cost from public.platform_settings limit 1), 10);
  v_words jsonb;
begin
  if coalesce(p_accept, false) then
    perform public._fishing_require_open(v_me); -- 0036: open days
  end if;
  perform public._battle_tick(p_battle);
  select * into v_b from public.fishing_battles where id = p_battle and invitee = v_me for update;
  if not found then
    raise exception 'battle_not_found';
  end if;
  if v_b.status = 'expired' then
    raise exception 'battle_expired';
  end if;
  if v_b.status <> 'invited' then
    raise exception 'battle_not_found';
  end if;
  if not coalesce(p_accept, false) then
    update public.fishing_battles set status = 'declined' where id = p_battle;
    return public._battle_view(p_battle, v_me);
  end if;
  if public._fishing_access(v_me) not in ('admin', 'open', 'approved') then
    raise exception 'fishing_no_access';
  end if;
  if (select spendable from public.credit_totals(v_me)) < v_cost then
    raise exception 'fishing_not_enough_credits';
  end if;
  if public._fishing_access(v_b.inviter) not in ('admin', 'open', 'approved')
     or (select spendable from public.credit_totals(v_b.inviter)) < v_cost then
    update public.fishing_battles set status = 'cancelled' where id = p_battle;
    raise exception 'battle_friend_cannot';
  end if;
  -- the same 40 kanji for both (picked like a normal round, at the chosen level)
  with picked as materialized (
    select id, prompt, correct_answer, wrong_answers, level
    from public.questions
    where category = 'kanji' and question_type = 'reading' and is_active
      and level in ('N5', 'N4', 'N3', 'N2', 'N1') and (v_b.level = 'ALL' or level = v_b.level)
    order by random()
    limit 40
  ), gold as materialized (
    select p.*, (random() * 100 < 12) as golden from picked p
  ), q as materialized (
    select g.*, public._fishing_kg(g.level, g.golden) as kg from gold g
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id, 'word', q.prompt, 'answer', q.correct_answer, 'near', to_jsonb(q.wrong_answers),
           'level', q.level, 'golden', q.golden, 'kg', q.kg)), '[]'::jsonb)
    into v_words
  from q;
  if jsonb_array_length(v_words) < 5 then
    raise exception 'no_questions_available';
  end if;
  update public.fishing_battles
  set status = 'playing', words = v_words, started_at = now() + interval '5 seconds',
      ends_at = now() + interval '65 seconds', idx = 0, idx_since = now() + interval '5 seconds',
      inviter_seen = now(), invitee_seen = now()
  where id = p_battle;
  if v_cost > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_b.inviter, -v_cost, 0, 'game', 'Kanji Fishing battle', 'battle:' || p_battle, 'battle-cost:' || p_battle || ':' || v_b.inviter),
           (v_me, -v_cost, 0, 'game', 'Kanji Fishing battle', 'battle:' || p_battle, 'battle-cost:' || p_battle || ':' || v_me);
  end if;
  return public._battle_view(p_battle, v_me);
end;
$$;

revoke all on function public._fishing_window(timestamptz) from public, anon, authenticated;
revoke all on function public._fishing_require_open(uuid) from public, anon, authenticated;
revoke all on function public.fishing_schedule() from public, anon;
revoke all on function public.admin_set_fishing_schedule(boolean, int[], text, text) from public, anon;
grant execute on function public.fishing_schedule() to authenticated;
grant execute on function public.admin_set_fishing_schedule(boolean, int[], text, text) to authenticated;

-- =====================================================================
-- 0032: Kanji Fishing battle with a friend (owner, Dec 2026)
-- =====================================================================
-- Two friends fish in ONE shared pond, live:
--   - Invite a friend who is online (seen in the last 2 minutes); they
--     have 60 seconds to accept. The person inviting picks the level
--     (N5–N1, or ALL).
--   - Both pay the normal round price (fishing_cost, 10 credits) when the
--     battle starts. Both need Kanji Fishing access.
--   - Both see the same kanji. The first to catch the right fish gets it
--     (it disappears for the other) and the next kanji comes. A kanji
--     nobody catches in 8 seconds swims away. A wrong fish = 3 seconds
--     without fishing. Caught fish go to the fish storage as usual.
--   - After 60 seconds the most kg wins; same kg = a draw. Someone who
--     quits or disappears for 15 seconds loses.
--   - Badges: first battle, first win, 10 wins (get_badge_extras.battle).
--   - Admin → Kanji Fishing: a list of pairs who battle a lot where one
--     side nearly always wins or the loser catches almost nothing
--     (possible farming with a dummy account).
-- Safe to run more than once. Changes no existing data. Needs 0019, 0023,
-- 0016 (online), 0031.

create table if not exists public.fishing_battles (
  id uuid primary key default gen_random_uuid(),
  inviter uuid not null references public.profiles (id) on delete cascade,
  invitee uuid not null references public.profiles (id) on delete cascade,
  level text not null check (level in ('N5', 'N4', 'N3', 'N2', 'N1', 'ALL')),
  status text not null default 'invited' check (status in ('invited', 'declined', 'expired', 'cancelled', 'playing', 'finished')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 seconds',
  started_at timestamptz,
  ends_at timestamptz,
  words jsonb,
  idx int not null default 0,
  idx_since timestamptz,
  inviter_seen timestamptz,
  invitee_seen timestamptz,
  inviter_stun timestamptz,
  invitee_stun timestamptz,
  inviter_kg numeric(7, 1) not null default 0,
  invitee_kg numeric(7, 1) not null default 0,
  inviter_fish int not null default 0,
  invitee_fish int not null default 0,
  result text check (result in ('win', 'draw', 'forfeit')),
  winner uuid references public.profiles (id) on delete set null,
  finished_at timestamptz,
  check (inviter <> invitee)
);
create index if not exists fishing_battles_inviter on public.fishing_battles (inviter, created_at desc);
create index if not exists fishing_battles_invitee on public.fishing_battles (invitee, created_at desc);
create index if not exists fishing_battles_open on public.fishing_battles (status) where status in ('invited', 'playing');
alter table public.fishing_battles enable row level security;
revoke all on public.fishing_battles from anon, authenticated;

create table if not exists public.fishing_battle_catches (
  battle_id uuid not null references public.fishing_battles (id) on delete cascade,
  idx int not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  word text not null,
  reading text not null,
  level text not null,
  kg numeric(5, 1) not null,
  golden boolean not null default false,
  caught_at timestamptz not null default now(),
  primary key (battle_id, idx)
);
alter table public.fishing_battle_catches enable row level security;
revoke all on public.fishing_battle_catches from anon, authenticated;

-- ---------------------------------------------------------------------
-- Helpers (internal)
-- ---------------------------------------------------------------------

-- Ends a battle: p_quitter loses (forfeit); otherwise most kg wins, same kg = draw.
create or replace function public._battle_finish(p_battle uuid, p_quitter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.fishing_battles;
begin
  select * into v_b from public.fishing_battles where id = p_battle;
  if not found or v_b.status <> 'playing' then
    return;
  end if;
  update public.fishing_battles
  set status = 'finished',
      finished_at = now(),
      result = case when p_quitter is not null then 'forfeit' when inviter_kg = invitee_kg then 'draw' else 'win' end,
      winner = case
        when p_quitter is not null then case when p_quitter = inviter then invitee else inviter end
        when inviter_kg > invitee_kg then inviter
        when invitee_kg > inviter_kg then invitee
        else null end
  where id = p_battle;
end;
$$;

-- Brings a battle up to date: invite expiry, kanji that swam away (8 s
-- each), time up, and a player who disappeared (15 s without a check).
create or replace function public._battle_tick(p_battle uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.fishing_battles;
  v_n int;
  v_steps int;
begin
  select * into v_b from public.fishing_battles where id = p_battle for update;
  if not found then
    return;
  end if;
  if v_b.status = 'invited' and now() > v_b.expires_at then
    update public.fishing_battles set status = 'expired' where id = p_battle;
    return;
  end if;
  if v_b.status <> 'playing' then
    return;
  end if;
  if now() >= v_b.ends_at then
    perform public._battle_finish(p_battle, null);
    return;
  end if;
  if now() > v_b.started_at + interval '15 seconds' then
    if coalesce(v_b.inviter_seen, v_b.started_at) < now() - interval '15 seconds' then
      perform public._battle_finish(p_battle, v_b.inviter);
      return;
    elsif coalesce(v_b.invitee_seen, v_b.started_at) < now() - interval '15 seconds' then
      perform public._battle_finish(p_battle, v_b.invitee);
      return;
    end if;
  end if;
  v_n := jsonb_array_length(v_b.words);
  if now() >= v_b.idx_since + interval '8 seconds' then
    v_steps := floor(extract(epoch from now() - v_b.idx_since) / 8)::int;
    if v_b.idx + v_steps >= v_n then
      perform public._battle_finish(p_battle, null);
      return;
    end if;
    update public.fishing_battles
    set idx = idx + v_steps, idx_since = idx_since + v_steps * interval '8 seconds'
    where id = p_battle;
  end if;
end;
$$;

-- What a player sees: both scores, the current kanji, the last catches, the result.
create or replace function public._battle_view(p_battle uuid, p_me uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_b public.fishing_battles;
  v_am_inviter boolean;
  v_other uuid;
  v_w jsonb;
begin
  select * into v_b from public.fishing_battles where id = p_battle;
  v_am_inviter := v_b.inviter = p_me;
  v_other := case when v_am_inviter then v_b.invitee else v_b.inviter end;
  if v_b.status = 'playing' and now() >= v_b.started_at then
    v_w := v_b.words -> v_b.idx;
  end if;
  return jsonb_build_object(
    'id', v_b.id,
    'status', v_b.status,
    'level', v_b.level,
    'inviter', v_am_inviter,
    'opponent', (select username from public.profiles where id = v_other),
    'opponent_country', (select country_code from public.profiles where id = v_other),
    'expires_in', greatest(0, extract(epoch from v_b.expires_at - now())),
    'starts_in', case when v_b.started_at is null then null else greatest(0, extract(epoch from v_b.started_at - now())) end,
    'time_left', case when v_b.ends_at is null then null else greatest(0, extract(epoch from v_b.ends_at - now())) end,
    'idx', v_b.idx,
    'word', case when v_w is null then null else v_w || jsonb_build_object('left', greatest(0, 8 - extract(epoch from now() - v_b.idx_since))) end,
    'stun_left', greatest(0, coalesce(extract(epoch from (case when v_am_inviter then v_b.inviter_stun else v_b.invitee_stun end) - now()), 0)),
    'my_kg', case when v_am_inviter then v_b.inviter_kg else v_b.invitee_kg end,
    'their_kg', case when v_am_inviter then v_b.invitee_kg else v_b.inviter_kg end,
    'my_fish', case when v_am_inviter then v_b.inviter_fish else v_b.invitee_fish end,
    'their_fish', case when v_am_inviter then v_b.invitee_fish else v_b.inviter_fish end,
    'catches', coalesce((
      select jsonb_agg(jsonb_build_object('idx', c.idx, 'me', c.user_id = p_me, 'word', c.word, 'reading', c.reading,
                                          'kg', c.kg, 'golden', c.golden) order by c.idx desc)
      from (select * from public.fishing_battle_catches where battle_id = p_battle order by idx desc limit 40) c
    ), '[]'::jsonb),
    'result', case when v_b.status <> 'finished' then null
                   when v_b.result = 'draw' then 'draw'
                   when v_b.winner = p_me then 'win' else 'loss' end,
    'forfeit', v_b.result = 'forfeit',
    -- readings for the other fish in the pond (wrong answers to tap)
    'pool', case when v_b.status = 'playing' then coalesce((
      select jsonb_agg(distinct r) from (
        select w ->> 'answer' as r from jsonb_array_elements(v_b.words) w
        union all
        select jsonb_array_elements_text(w -> 'near') from jsonb_array_elements(v_b.words) w
      ) x where r is not null
    ), '[]'::jsonb) else '[]'::jsonb end,
    'balance', (select spendable from public.credit_totals(p_me))
  );
end;
$$;

-- Online = a page open in the last 2 minutes (the presence ping, 0016).
create or replace function public._battle_online(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_presence where user_id = p_user and last_seen_at > now() - interval '2 minutes');
$$;

-- An invite or battle that is still going (after bringing it up to date).
create or replace function public._battle_open(p_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  for v_id in
    select id from public.fishing_battles
    where status in ('invited', 'playing') and (inviter = p_user or invitee = p_user)
  loop
    perform public._battle_tick(v_id);
  end loop;
  select id into v_id from public.fishing_battles
  where status in ('invited', 'playing') and (inviter = p_user or invitee = p_user)
  order by created_at desc limit 1;
  return v_id;
end;
$$;

revoke all on function public._battle_finish(uuid, uuid) from public, anon, authenticated;
revoke all on function public._battle_tick(uuid) from public, anon, authenticated;
revoke all on function public._battle_view(uuid, uuid) from public, anon, authenticated;
revoke all on function public._battle_online(uuid) from public, anon, authenticated;
revoke all on function public._battle_open(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Students
-- ---------------------------------------------------------------------

-- My friends for the "Battle a friend" list: online?, can they fish?
create or replace function public.battle_friends()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'username', p.username, 'country_code', p.country_code,
             'online', public._battle_online(p.id),
             'can_fish', public._fishing_access(p.id) in ('admin', 'open', 'approved'))
           order by public._battle_online(p.id) desc, p.username)
    from public.friendships f
    join public.profiles p on p.id = case when f.requester = v_me then f.addressee else f.requester end
    where f.status = 'accepted' and (f.requester = v_me or f.addressee = v_me) and p.status = 'active'
  ), '[]'::jsonb);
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

-- The invite waiting for me (the pop-up), or null.
create or replace function public.my_battle_invite()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_id uuid := public._battle_open(v_me);
  v_b public.fishing_battles;
begin
  if v_id is null then
    return null;
  end if;
  select * into v_b from public.fishing_battles where id = v_id;
  if v_b.status = 'invited' and v_b.invitee = v_me then
    return jsonb_build_object('id', v_b.id, 'from', (select username from public.profiles where id = v_b.inviter),
                              'level', v_b.level, 'expires_in', greatest(0, extract(epoch from v_b.expires_at - now())),
                              'cost', coalesce((select fishing_cost from public.platform_settings limit 1), 10));
  end if;
  if v_b.status = 'playing' then
    -- a battle I'm in (e.g. after reloading the page): go back to it
    return jsonb_build_object('id', v_b.id, 'playing', true);
  end if;
  return null;
end;
$$;

-- Accept (both pay, the pond is filled) or decline.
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

-- The live state (asked about once a second). Also says "I'm still here".
create or replace function public.battle_state(p_battle uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  if not exists (select 1 from public.fishing_battles where id = p_battle and (inviter = v_me or invitee = v_me)) then
    raise exception 'battle_not_found';
  end if;
  update public.fishing_battles
  set inviter_seen = case when inviter = v_me then now() else inviter_seen end,
      invitee_seen = case when invitee = v_me then now() else invitee_seen end
  where id = p_battle and status = 'playing';
  perform public._battle_tick(p_battle);
  return public._battle_view(p_battle, v_me);
end;
$$;

-- "I caught kanji number p_idx": the first one wins it.
create or replace function public.battle_catch(p_battle uuid, p_idx int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_b public.fishing_battles;
  v_inv boolean;
  v_w jsonb;
  v_got boolean := false;
begin
  if not exists (select 1 from public.fishing_battles where id = p_battle and (inviter = v_me or invitee = v_me)) then
    raise exception 'battle_not_found';
  end if;
  perform public._battle_tick(p_battle);
  select * into v_b from public.fishing_battles where id = p_battle for update;
  v_inv := v_b.inviter = v_me;
  if v_b.status = 'playing' and now() >= v_b.started_at and v_b.idx = p_idx
     and coalesce(case when v_inv then v_b.inviter_stun else v_b.invitee_stun end, '-infinity') <= now() then
    v_w := v_b.words -> v_b.idx;
    insert into public.fishing_battle_catches (battle_id, idx, user_id, word, reading, level, kg, golden)
    values (p_battle, v_b.idx, v_me, v_w ->> 'word', v_w ->> 'answer', v_w ->> 'level', (v_w ->> 'kg')::numeric,
            coalesce((v_w ->> 'golden')::boolean, false));
    insert into public.fishing_catches (user_id, question_id, word, reading, level, kg, golden)
    values (v_me, v_w ->> 'id', v_w ->> 'word', v_w ->> 'answer', v_w ->> 'level', (v_w ->> 'kg')::numeric,
            coalesce((v_w ->> 'golden')::boolean, false));
    update public.fishing_battles
    set idx = idx + 1, idx_since = now(),
        inviter_kg = inviter_kg + case when v_inv then (v_w ->> 'kg')::numeric else 0 end,
        invitee_kg = invitee_kg + case when v_inv then 0 else (v_w ->> 'kg')::numeric end,
        inviter_fish = inviter_fish + case when v_inv then 1 else 0 end,
        invitee_fish = invitee_fish + case when v_inv then 0 else 1 end,
        inviter_seen = case when v_inv then now() else inviter_seen end,
        invitee_seen = case when v_inv then invitee_seen else now() end
    where id = p_battle;
    v_got := true;
    if v_b.idx + 1 >= jsonb_array_length(v_b.words) then
      perform public._battle_finish(p_battle, null);
    end if;
  end if;
  return public._battle_view(p_battle, v_me) || jsonb_build_object('got', v_got);
end;
$$;

-- A wrong fish: 3 seconds without fishing.
create or replace function public.battle_wrong(p_battle uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  if not exists (select 1 from public.fishing_battles where id = p_battle and (inviter = v_me or invitee = v_me)) then
    raise exception 'battle_not_found';
  end if;
  update public.fishing_battles
  set inviter_stun = case when inviter = v_me then now() + interval '3 seconds' else inviter_stun end,
      invitee_stun = case when invitee = v_me then now() + interval '3 seconds' else invitee_stun end
  where id = p_battle and status = 'playing';
  return public._battle_view(p_battle, v_me);
end;
$$;

-- Leave: cancels my invite, or loses the battle.
create or replace function public.battle_quit(p_battle uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_b public.fishing_battles;
begin
  perform public._battle_tick(p_battle);
  select * into v_b from public.fishing_battles where id = p_battle and (inviter = v_me or invitee = v_me) for update;
  if not found then
    raise exception 'battle_not_found';
  end if;
  if v_b.status = 'invited' then
    update public.fishing_battles set status = case when v_b.inviter = v_me then 'cancelled' else 'declined' end where id = p_battle;
  elsif v_b.status = 'playing' then
    perform public._battle_finish(p_battle, v_me);
  end if;
  return public._battle_view(p_battle, v_me);
end;
$$;

-- Battle history + totals (Kanji Fishing page).
create or replace function public.my_battles(p_limit int default 20)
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
    'played', (select count(*) from public.fishing_battles where status = 'finished' and (inviter = v_me or invitee = v_me)),
    'wins', (select count(*) from public.fishing_battles where status = 'finished' and winner = v_me),
    'draws', (select count(*) from public.fishing_battles where status = 'finished' and result = 'draw' and (inviter = v_me or invitee = v_me)),
    'list', coalesce((
      select jsonb_agg(x.j order by x.t desc) from (
        select b.finished_at as t, jsonb_build_object(
          'id', b.id,
          'opponent', (select username from public.profiles where id = case when b.inviter = v_me then b.invitee else b.inviter end),
          'level', b.level,
          'my_kg', case when b.inviter = v_me then b.inviter_kg else b.invitee_kg end,
          'their_kg', case when b.inviter = v_me then b.invitee_kg else b.inviter_kg end,
          'result', case when b.result = 'draw' then 'draw' when b.winner = v_me then 'win' else 'loss' end,
          'forfeit', b.result = 'forfeit',
          'at', b.finished_at) as j
        from public.fishing_battles b
        where b.status = 'finished' and (b.inviter = v_me or b.invitee = v_me)
        order by b.finished_at desc
        limit least(greatest(coalesce(p_limit, 20), 1), 100)
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Admin: possible farming (one person beating the same account again and again)
-- ---------------------------------------------------------------------
create or replace function public.admin_battle_suspects(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'winner', w.username, 'loser', l.username,
             'battles', s.battles, 'wins', s.wins, 'losses', s.losses, 'draws', s.battles - s.wins - s.losses,
             'forfeits', s.forfeits, 'loser_avg_kg', round(s.loser_avg_kg, 1), 'winner_avg_kg', round(s.winner_avg_kg, 1),
             'win_rate', round(100.0 * s.wins / s.battles), 'first_at', s.first_at, 'last_at', s.last_at,
             'reasons', s.reasons)
           order by s.score desc, s.battles desc)
    from (
      select a, b, battles, wins, losses, forfeits, loser_avg_kg, winner_avg_kg, first_at, last_at,
             array_remove(array[
               case when wins::numeric / battles >= 0.8 then 'wins_most' end,
               case when loser_avg_kg < 3 then 'loser_catches_little' end,
               case when forfeits::numeric / battles >= 0.5 then 'many_forfeits' end,
               case when battles >= 10 then 'many_battles' end
             ], null) as reasons,
             (case when wins::numeric / battles >= 0.8 then 2 else 0 end
              + case when loser_avg_kg < 3 then 2 else 0 end
              + case when forfeits::numeric / battles >= 0.5 then 1 else 0 end
              + case when battles >= 10 then 1 else 0 end) as score
      from (
        -- a = the player who won more often against b
        select case when wa >= wb then p1 else p2 end as a,
               case when wa >= wb then p2 else p1 end as b,
               n as battles,
               greatest(wa, wb) as wins, least(wa, wb) as losses, forfeits,
               case when wa >= wb then kg2 else kg1 end as loser_avg_kg,
               case when wa >= wb then kg1 else kg2 end as winner_avg_kg,
               first_at, last_at
        from (
          select least(inviter, invitee) as p1, greatest(inviter, invitee) as p2,
                 count(*) as n,
                 count(*) filter (where winner = least(inviter, invitee)) as wa,
                 count(*) filter (where winner = greatest(inviter, invitee)) as wb,
                 count(*) filter (where result = 'forfeit') as forfeits,
                 avg(case when inviter < invitee then inviter_kg else invitee_kg end) as kg1,
                 avg(case when inviter < invitee then invitee_kg else inviter_kg end) as kg2,
                 min(finished_at) as first_at, max(finished_at) as last_at
          from public.fishing_battles
          where status = 'finished' and finished_at > now() - v_days * interval '1 day'
          group by 1, 2
        ) g
        where n >= 3
      ) t
    ) s
    join public.profiles w on w.id = s.a
    join public.profiles l on l.id = s.b
    where cardinality(s.reasons) > 0
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.battle_friends() from public, anon;
revoke all on function public.battle_invite(text, text) from public, anon;
revoke all on function public.my_battle_invite() from public, anon;
revoke all on function public.battle_respond(uuid, boolean) from public, anon;
revoke all on function public.battle_state(uuid) from public, anon;
revoke all on function public.battle_catch(uuid, int) from public, anon;
revoke all on function public.battle_wrong(uuid) from public, anon;
revoke all on function public.battle_quit(uuid) from public, anon;
revoke all on function public.my_battles(int) from public, anon;
revoke all on function public.admin_battle_suspects(int) from public, anon;
grant execute on function public.battle_friends() to authenticated;
grant execute on function public.battle_invite(text, text) to authenticated;
grant execute on function public.my_battle_invite() to authenticated;
grant execute on function public.battle_respond(uuid, boolean) to authenticated;
grant execute on function public.battle_state(uuid) to authenticated;
grant execute on function public.battle_catch(uuid, int) to authenticated;
grant execute on function public.battle_wrong(uuid) to authenticated;
grant execute on function public.battle_quit(uuid) to authenticated;
grant execute on function public.my_battles(int) to authenticated;
grant execute on function public.admin_battle_suspects(int) to authenticated;

-- ---------------------------------------------------------------------
-- Badges: get_badge_extras (0031) also returns battle {played, wins}
-- ---------------------------------------------------------------------
create or replace function public.get_badge_extras(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
begin
  perform public.require_active_user();
  select id into v_uid from public.profiles where username = lower(btrim(coalesce(p_username, ''))) and status = 'active';
  if v_uid is null then
    return null;
  end if;
  return jsonb_build_object(
    'fish', (
      select jsonb_build_object('count', count(*), 'kg', coalesce(sum(kg), 0), 'golden', count(*) filter (where golden))
      from public.fishing_catches where user_id = v_uid
    ) || jsonb_build_object('top_weeks', (
      -- weeks (Japan time, from Monday) in which they caught the most kg;
      -- people who hide themselves from the community are left out, like the Top Fisherman list
      with w as (
        select date_trunc('week', c.caught_at at time zone 'Asia/Tokyo') as wk, c.user_id, sum(c.kg) as kg, max(c.caught_at) as last_at
        from public.fishing_catches c
        join public.profiles p on p.id = c.user_id and p.status = 'active' and (p.show_in_community or p.id = v_uid)
        group by 1, 2
      ), r as (
        select wk, user_id, rank() over (partition by wk order by kg desc, last_at) as rk from w
      )
      select count(*) from r where user_id = v_uid and rk = 1
    )),
    'aquarium', (
      select jsonb_build_object(
        'added', count(*),
        'strongest', coalesce(max(feeds), 0),
        'longest_days', coalesce(floor(max(extract(epoch from (least(fed_until, now()) - added_at))) / 86400), 0)
      )
      from public.aquarium_fish where user_id = v_uid
    ) || jsonb_build_object('most_alive', (
      -- a fish is alive from the moment it was added until its food ran out
      select coalesce(max(alive), 0) from (
        select sum(d) over (order by t, d desc) as alive
        from (
          select added_at as t, 1 as d from public.aquarium_fish where user_id = v_uid
          union all
          select fed_until, -1 from public.aquarium_fish where user_id = v_uid and fed_until <= now()
        ) e
      ) x
    )),
    'battle', jsonb_build_object(
      'played', (select count(*) from public.fishing_battles where status = 'finished' and (inviter = v_uid or invitee = v_uid)),
      'wins', (select count(*) from public.fishing_battles where status = 'finished' and winner = v_uid)
    ),
    'friends', (
      select count(*) from public.friendships f
      where f.status = 'accepted' and (f.requester = v_uid or f.addressee = v_uid)
    ),
    'cards', (
      with d as (select day from public.flashcard_days where user_id = v_uid and cards > 0),
      runs as (select count(*) as len from (select day, day - (row_number() over (order by day))::int as grp from d) g group by grp)
      select jsonb_build_object(
        'reviewed', (select coalesce(sum(cards), 0) from public.flashcard_days where user_id = v_uid),
        'best_streak', coalesce((select max(len) from runs), 0)
      )
    )
  );
end;
$$;

revoke all on function public.get_badge_extras(text) from public, anon;
grant execute on function public.get_badge_extras(text) to authenticated;

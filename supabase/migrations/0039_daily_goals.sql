-- =====================================================================
-- 0039: Daily goals reminder (owner, Dec 2026)
-- =====================================================================
-- A small 📋 button shows today's goals (Japan day):
--   * Quiz: answer 10 questions (correct or wrong; skips/timeouts don't count)
--   * Flashcards: 10 cards (same as the streak rule)
--   * Kanji Fishing: finish 1 round or battle — only for people who can fish
--     today (has access, and today is an open fishing day)
-- plus a "fish hungry" line when an aquarium fish has under 12 hours left.
-- When every goal is done the student can collect +5 credits once a day.
-- The goals popup opens by itself once a day while goals are left;
-- "Hide until tomorrow" hides the button for the rest of the day.
--
-- Needs 0013, 0022, 0025, 0032, 0035, 0036. Safe to run more than once.
-- Adds one table and the credit kind 'daily_goals'; no data is changed.

-- ---------- one row per student per Japan day (popup, hide, reward) ----------
create table if not exists public.daily_goals (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  popup_shown_at timestamptz,
  hidden_at timestamptz,
  claimed_at timestamptz,
  primary key (user_id, day)
);
alter table public.daily_goals enable row level security;
revoke all on public.daily_goals from anon, authenticated;

-- the reward is its own kind in the credit history
alter table public.credit_transactions drop constraint if exists credit_transactions_kind_check;
alter table public.credit_transactions add constraint credit_transactions_kind_check check (kind in (
  'quiz_correct', 'quiz_wrong', 'quiz_skip', 'quiz_timeout',
  'daily_login', 'admin_add', 'admin_deduct', 'game', 'aquarium', 'species', 'daily_goals'
));

-- The rules in one place: 10 questions, 10 cards, 1 fishing round, +5 credits, hungry under 12 hours.
create or replace function public._daily_goals(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_day date := public.tokyo_today();
  v_start timestamptz := (v_day::timestamp at time zone 'Asia/Tokyo');
  v_quiz int;
  v_cards int;
  v_fish_show boolean;
  v_fish_done boolean := false;
  v_s public.platform_settings;
  v_role text := (select role from public.profiles where id = p_user);
  v_left int;
  v_row public.daily_goals;
  v_hungry jsonb;
begin
  select count(*) into v_quiz
  from public.quiz_answers a join public.quiz_sessions q on q.id = a.session_id
  where q.user_id = p_user and q.started_at >= v_start - interval '1 day'
    and a.outcome in ('correct', 'wrong') and a.answered_at >= v_start;
  v_cards := coalesce((select cards from public.flashcard_days where user_id = p_user and day = v_day), 0);

  -- fishing goal only for people who can fish today
  select * into v_s from public.platform_settings limit 1;
  v_fish_show := public._fishing_access(p_user) in ('admin', 'approved', 'open')
    and (v_role in ('teacher', 'admin') or not coalesce(v_s.fishing_days_on, true)
         or extract(isodow from v_day)::int = any (coalesce(v_s.fishing_days, '{6,7}')));
  if v_fish_show then
    v_fish_done := exists (select 1 from public.fishing_games where user_id = p_user and finished_at >= v_start)
      or exists (select 1 from public.fishing_battles where (inviter = p_user or invitee = p_user)
                 and status = 'finished' and finished_at >= v_start);
  end if;

  v_left := (case when v_quiz >= 10 then 0 else 1 end) + (case when v_cards >= 10 then 0 else 1 end)
          + (case when v_fish_show and not v_fish_done then 1 else 0 end);
  select * into v_row from public.daily_goals where user_id = p_user and day = v_day;

  -- the aquarium fish closest to starving, if under 12 hours are left
  select jsonb_build_object('word', f.word, 'count', count(*) over (),
                            'hours', round(extract(epoch from (f.fed_until - now())) / 3600.0, 1))
  into v_hungry
  from public.aquarium_fish f
  where f.user_id = p_user and f.sold_at is null and f.fed_until > now() and f.fed_until <= now() + interval '12 hours'
  order by f.fed_until limit 1;

  return jsonb_build_object(
    'day', v_day,
    'quiz', jsonb_build_object('done', least(v_quiz, 10), 'need', 10),
    'cards', jsonb_build_object('done', least(v_cards, 10), 'need', 10),
    'fishing', case when v_fish_show then jsonb_build_object('done', case when v_fish_done then 1 else 0 end, 'need', 1) end,
    'hungry', v_hungry,
    'left', v_left,
    'reward', 5,
    'claimed', v_row.claimed_at is not null,
    'hidden', v_row.hidden_at is not null,
    'popup_due', v_left > 0 and v_row.popup_shown_at is null and v_row.hidden_at is null);
end;
$$;

-- My goals for today (read only; also allowed during View As).
create or replace function public.my_daily_goals()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return public._daily_goals(public.require_active_user());
end;
$$;

-- The goals popup is about to open by itself: true only the first time today, on any device.
create or replace function public.daily_goals_mark_shown()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  insert into public.daily_goals (user_id, day, popup_shown_at) values (v_me, public.tokyo_today(), now())
  on conflict (user_id, day) do update set popup_shown_at = now()
  where public.daily_goals.popup_shown_at is null and public.daily_goals.hidden_at is null;
  return found;
end;
$$;

-- "Hide until tomorrow": no button and no popup for the rest of the Japan day.
create or replace function public.daily_goals_hide()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  insert into public.daily_goals (user_id, day, hidden_at) values (v_me, public.tokyo_today(), now())
  on conflict (user_id, day) do update set hidden_at = coalesce(public.daily_goals.hidden_at, now());
end;
$$;

-- All goals done: collect the reward once a Japan day.
create or replace function public.daily_goals_claim()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_day date := public.tokyo_today();
  v_g jsonb;
  v_reward int;
begin
  perform 1 from public.profiles where id = v_me for update;
  v_g := public._daily_goals(v_me);
  if (v_g ->> 'left')::int > 0 then
    raise exception 'daily_goals_not_done';
  end if;
  if (v_g ->> 'claimed')::boolean then
    raise exception 'daily_goals_claimed';
  end if;
  v_reward := (v_g ->> 'reward')::int;
  insert into public.daily_goals (user_id, day, claimed_at) values (v_me, v_day, now())
  on conflict (user_id, day) do update set claimed_at = now();
  insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
  values (v_me, v_reward, v_reward, 'daily_goals', 'Daily goals done', 'daily-goals:' || v_day,
          'daily-goals:' || v_me || ':' || v_day);
  return public._daily_goals(v_me) || jsonb_build_object('balance', (select spendable from public.credit_totals(v_me)));
end;
$$;

revoke all on function public._daily_goals(uuid) from public, anon, authenticated;
revoke all on function public.my_daily_goals(), public.daily_goals_mark_shown(), public.daily_goals_hide(),
  public.daily_goals_claim() from public, anon;
grant execute on function public.my_daily_goals(), public.daily_goals_mark_shown(), public.daily_goals_hide(),
  public.daily_goals_claim() to authenticated;

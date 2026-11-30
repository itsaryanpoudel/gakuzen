-- =====================================================================
-- Gakuzen — Flashcards (vocabulary and kanji)
--
-- * Cards are made from the question bank — no new content: every active
--   kanji / vocabulary question ends its explanation with
--   "word（reading）— meaning"; questions about the same word at the same
--   level and type become one card. Vocabulary sentence questions add an
--   example sentence with its English. Grammar cards come later.
-- * Spaced repetition: "I know it" moves a card up a box (back after 1, 3,
--   7, 14, then 30 days); "Review again" puts it back to the start (due now).
-- * Words answered wrongly in a quiz after the last review come back first.
-- * "Difficult": cards the student got wrong 2+ times and hasn't mastered.
-- * A Japan calendar day with 10+ cards reviewed counts as a study day for
--   the 🔥 streak (get_profile_activity). No credits for flashcards.
--
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after
-- 0001–0012). Safe to run twice. Existing data is not changed.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Cards (from the question bank: always matches the active questions)
-- ---------------------------------------------------------------------

-- "学校（がっこう）— school" (last line of an explanation) →
-- {word, reading, meaning, example sentence, its English}; the example is
-- the first two lines of a vocabulary sentence explanation. Null if the
-- last line isn't "word（reading）— meaning" or "word — meaning".
create or replace function public._flashcard_parse(p_expl text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  with l as (select string_to_array(coalesce(p_expl, ''), E'\n') as a),
  m as (
    select a,
           regexp_match(a[array_length(a, 1)], '^(.+?)（([ぁ-ゖー・/]+)）\s*—\s*(.+)$') as m1,
           regexp_match(a[array_length(a, 1)], '^(\S+?)\s*—\s*(.+)$') as m2
    from l
  )
  select case when coalesce(m1[1], m2[1]) is null then null else array[
    trim(coalesce(m1[1], m2[1])),
    m1[2],
    trim(coalesce(m1[3], m2[2])),
    case when array_length(a, 1) = 3 then a[1] end,
    case when array_length(a, 1) = 3 then btrim(a[2], '“”"') end
  ] end
  from m
$$;

-- Worked out once when a question is saved (not on every page view).
alter table public.questions
  add column if not exists flashcard text[]
  generated always as (case when category in ('kanji', 'vocabulary') then public._flashcard_parse(explanation_en) end) stored;
create index if not exists questions_flashcard_idx
  on public.questions (category, level, (flashcard[1])) where is_active and flashcard is not null;

create or replace view public.flashcard_cards as
with w as (
  select q.id, q.level, q.category as deck, q.question_type, q.flashcard as f
  from public.questions q
  where q.is_active and q.section = 'jlpt' and q.level is not null
    and q.category in ('kanji', 'vocabulary') and q.flashcard is not null
),
examples as (
  -- the first vocabulary sentence question about the word: sentence + English
  select distinct on (w.level, w.f[1]) w.level, w.f[1] as word, w.f[4] as example_jp, w.f[5] as example_en
  from w
  where w.question_type = 'blank' and w.f[4] is not null
  order by w.level, w.f[1], w.id
)
select w.deck || ':' || w.level || ':' || w.f[1] as key,
       w.deck,
       w.level,
       w.f[1] as word,
       max(w.f[2]) as reading,
       (array_agg(w.f[3] order by w.id))[1] as meaning,
       min(w.id) as first_id,
       array_agg(w.id order by w.id) as question_ids,
       e.example_jp,
       e.example_en
from w
left join examples e on e.level = w.level and e.word = w.f[1]
group by w.deck, w.level, w.f[1], e.example_jp, e.example_en;

-- Only the functions below read it (they return just what a student needs).
revoke all on public.flashcard_cards from anon, authenticated;

-- ---------------------------------------------------------------------
-- Progress per student per card, and cards reviewed per day
-- ---------------------------------------------------------------------
create table if not exists public.flashcard_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  card_key text not null check (card_key ~ '^(kanji|vocabulary):N[1-5]:.{1,120}$'),
  box smallint not null default 0 check (box between 0 and 5),
  due_at timestamptz not null default now(),
  reviews int not null default 0,
  lapses int not null default 0,
  last_result text check (last_result in ('known', 'again')),
  last_reviewed_at timestamptz,
  primary key (user_id, card_key)
);
create index if not exists flashcard_progress_due_idx on public.flashcard_progress (user_id, due_at);

create table if not exists public.flashcard_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  cards int not null default 0,
  primary key (user_id, day)
);

alter table public.flashcard_progress enable row level security;
alter table public.flashcard_days enable row level security;
revoke all on public.flashcard_progress, public.flashcard_days from anon, authenticated;

-- ---------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------

-- Cards for one study session (up to p_limit), most useful first:
-- 1. missed in a quiz since the last review, 2. due for review, 3. new
-- (at most p_new, in question-bank order). p_mode 'difficult': the
-- difficult pile instead.
create or replace function public.my_flashcards(
  p_level text, p_deck text, p_mode text default 'study', p_limit int default 20, p_new int default 10
)
returns table (key text, word text, reading text, meaning text, example_jp text, example_en text, state text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  if p_level not in ('N1', 'N2', 'N3', 'N4', 'N5') or p_deck not in ('kanji', 'vocabulary')
     or p_mode not in ('study', 'difficult') then
    raise exception 'invalid_request';
  end if;
  p_limit := least(greatest(coalesce(p_limit, 20), 1), 50);
  p_new := least(greatest(coalesce(p_new, 10), 0), 50);
  return query
    with wrong as (
      -- the student's latest wrong / timed-out quiz answer per card
      select q.category || ':' || q.level || ':' || q.flashcard[1] as wkey,
             max(coalesce(a.answered_at, s.completed_at, s.started_at)) as at
      from public.quiz_sessions s
      join public.quiz_answers a on a.session_id = s.id
      join public.questions q on q.id = a.question_id
      where s.user_id = v_uid and a.outcome in ('wrong', 'timeout')
        and q.flashcard is not null and q.level = p_level and q.category = p_deck
      group by 1
    ),
    cards as (
      select c.key as ckey, c.word as cword, c.reading as creading, c.meaning as cmeaning,
             c.example_jp as cex_jp, c.example_en as cex_en, c.first_id,
             fp.box, fp.due_at, fp.lapses, fp.last_reviewed_at, fp.user_id is not null as seen,
             w.at as wrong_at
      from public.flashcard_cards c
      left join public.flashcard_progress fp on fp.user_id = v_uid and fp.card_key = c.key
      left join wrong w on w.wkey = c.key
      where c.level = p_level and c.deck = p_deck
    ),
    pick as (
      select k.*, case
               when p_mode = 'difficult' then 'difficult'
               when k.wrong_at is not null and k.wrong_at > coalesce(k.last_reviewed_at, '-infinity'::timestamptz) then 'missed'
               when k.seen and k.due_at <= now() then 'review'
               when not k.seen then 'new'
             end as st
      from cards k
    ),
    ranked as (
      select p.*, row_number() over (partition by p.st order by
               case when p.st = 'difficult' then -p.lapses else 0 end, p.due_at nulls last, p.first_id) as rn
      from pick p
      where (p_mode = 'difficult' and p.lapses >= 2 and p.box < 3)
         or (p_mode = 'study' and p.st is not null)
    )
    select r.ckey, r.cword, r.creading, r.cmeaning, r.cex_jp, r.cex_en, r.st
    from ranked r
    where r.st <> 'new' or r.rn <= p_new
    order by case r.st when 'missed' then 1 when 'review' then 2 when 'difficult' then 2 else 3 end, r.rn
    limit p_limit;
end;
$$;

-- The student's answer for one card. Returns the new box and when it's due.
create or replace function public.flashcard_answer(p_key text, p_known boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_box smallint;
  v_due timestamptz;
begin
  if p_known is null or p_key is null or p_key !~ '^(kanji|vocabulary):N[1-5]:.{1,120}$' then
    raise exception 'invalid_request';
  end if;
  -- the card must exist: an active question of that type and level about that word
  if not exists (
    select 1 from public.questions q
    where q.is_active and q.section = 'jlpt' and q.flashcard is not null
      and q.category = split_part(p_key, ':', 1) and q.level = split_part(p_key, ':', 2)
      and q.flashcard[1] = substring(p_key from '^[a-z]+:N[1-5]:(.*)$')
  ) then
    raise exception 'flashcard_not_found';
  end if;
  insert into public.flashcard_progress as fp (user_id, card_key, box, due_at, reviews, lapses, last_result, last_reviewed_at)
  values (
    v_uid, p_key,
    case when p_known then 1 else 0 end,
    case when p_known then now() + interval '1 day' else now() end,
    1, case when p_known then 0 else 1 end,
    case when p_known then 'known' else 'again' end, now()
  )
  on conflict (user_id, card_key) do update set
    box = case when p_known then least(fp.box + 1, 5) else 0 end,
    due_at = case when p_known then now() + case least(fp.box + 1, 5)
                 when 1 then interval '1 day' when 2 then interval '3 days' when 3 then interval '7 days'
                 when 4 then interval '14 days' else interval '30 days' end
               else now() end,
    reviews = fp.reviews + 1,
    lapses = fp.lapses + case when p_known then 0 else 1 end,
    last_result = case when p_known then 'known' else 'again' end,
    last_reviewed_at = now()
  returning box, due_at into v_box, v_due;

  insert into public.flashcard_days (user_id, day, cards) values (v_uid, public.tokyo_today(), 1)
  on conflict (user_id, day) do update set cards = public.flashcard_days.cards + 1;

  return jsonb_build_object('box', v_box, 'due_at', v_due);
end;
$$;

-- Overview per level and deck: cards, known (last answer "I know it"),
-- due now, new, difficult, missed in quizzes; plus cards reviewed today.
create or replace function public.my_flashcard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  return jsonb_build_object(
    'today', coalesce((select cards from public.flashcard_days where user_id = v_uid and day = public.tokyo_today()), 0),
    'decks', coalesce((
      with cards as (
        select distinct q.category as deck, q.level, q.category || ':' || q.level || ':' || q.flashcard[1] as ckey
        from public.questions q
        where q.is_active and q.section = 'jlpt' and q.flashcard is not null
          and q.category in ('kanji', 'vocabulary') and q.level is not null
      ),
      wrong as (
        select q.category || ':' || q.level || ':' || q.flashcard[1] as wkey,
               max(coalesce(a.answered_at, s.completed_at, s.started_at)) as at
        from public.quiz_sessions s
        join public.quiz_answers a on a.session_id = s.id
        join public.questions q on q.id = a.question_id
        where s.user_id = v_uid and a.outcome in ('wrong', 'timeout') and q.flashcard is not null
        group by 1
      )
      select jsonb_agg(jsonb_build_object(
               'level', x.level, 'deck', x.deck, 'total', x.total, 'learned', x.learned,
               'due', x.due, 'new', x.fresh, 'difficult', x.difficult, 'missed', x.missed)
             order by x.level desc, x.deck)
      from (
        select c.level, c.deck,
               count(*) as total,
               count(*) filter (where fp.box >= 1) as learned,
               count(*) filter (where fp.user_id is not null and fp.due_at <= now()) as due,
               count(*) filter (where fp.user_id is null) as fresh,
               count(*) filter (where fp.lapses >= 2 and fp.box < 3) as difficult,
               count(*) filter (where w.at > coalesce(fp.last_reviewed_at, '-infinity'::timestamptz)) as missed
        from cards c
        left join public.flashcard_progress fp on fp.user_id = v_uid and fp.card_key = c.ckey
        left join wrong w on w.wkey = c.ckey
        group by c.level, c.deck
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- Study streak: a day counts if the person finished a quiz OR reviewed 10+
-- flashcards (Japan time). Same output as before (migration 0008).
create or replace function public.get_profile_activity(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_today date := public.tokyo_today();
begin
  perform public.require_active_user();
  select id into v_uid from public.profiles where username = lower(p_username) and status = 'active';
  if v_uid is null then
    return null;
  end if;

  return (
    with days as (
      -- every Japan calendar day with a finished quiz (n = quizzes) or 10+ flashcards
      select d, sum(n)::int as n
      from (
        select (s.completed_at at time zone 'Asia/Tokyo')::date as d, count(*)::int as n
        from public.quiz_sessions s
        where s.user_id = v_uid and s.status = 'completed' and s.completed_at is not null
        group by 1
        union all
        select f.day, 0 from public.flashcard_days f where f.user_id = v_uid and f.cards >= 10
      ) x
      group by d
    ),
    islands as (
      -- consecutive days share the same "day minus position" value
      select d, d - (row_number() over (order by d))::int as grp from days
    ),
    runs as (
      select max(d) as last_day, count(*)::int as len from islands group by grp
    )
    select jsonb_build_object(
      'today', v_today,
      'days', coalesce((select jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d)
                        from days where d > v_today - 84), '[]'::jsonb),
      -- a streak is still alive today if the last study day was yesterday
      'current_streak', coalesce((select len from runs where last_day >= v_today - 1 order by last_day desc limit 1), 0),
      'best_streak', coalesce((select max(len) from runs), 0),
      'study_days', (select count(*) from days),
      'studied_today', exists (select 1 from days where d = v_today)
    )
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------
revoke execute on function
  public.my_flashcards(text, text, text, int, int),
  public.flashcard_answer(text, boolean),
  public.my_flashcard_summary(),
  public.get_profile_activity(text)
from public, anon;
grant execute on function
  public.my_flashcards(text, text, text, int, int),
  public.flashcard_answer(text, boolean),
  public.my_flashcard_summary(),
  public.get_profile_activity(text)
to authenticated;

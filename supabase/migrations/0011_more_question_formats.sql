-- =====================================================================
-- Gakuzen — two more JLPT-style question formats
--
-- * Kanji "writing" (question_type 'writing'): a word in hiragana, choose
--   how it is written in kanji (JLPT 表記).
-- * Vocabulary "in a sentence" uses the existing 'blank' type: a sentence
--   with a gap （　）, choose the word that fits (JLPT 文脈規定).
-- * Every sentence question ('blank': grammar AND vocabulary-in-a-sentence)
--   gets the longer "sentence" time (quiz_settings.grammar_seconds, shown
--   as "Sentence seconds" in Admin → Quiz Settings). Other questions keep
--   seconds_per_question. Nothing else changes.
--
-- Safe to run more than once.
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after 0001–0010).
-- =====================================================================

alter table public.questions drop constraint if exists questions_question_type_check;
alter table public.questions add constraint questions_question_type_check
  check (question_type in ('reading', 'meaning', 'blank', 'writing'));

-- p_scope: N1..N5 or ALL. p_category: kanji, vocabulary, grammar or mixed.
create or replace function public.start_quiz(p_scope text, p_category text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_settings public.quiz_settings;
  v_session uuid;
  v_inserted int;
  v_old public.quiz_sessions;
begin
  if p_scope not in ('N1', 'N2', 'N3', 'N4', 'N5', 'ALL') then
    raise exception 'invalid_scope';
  end if;
  if p_category not in ('kanji', 'vocabulary', 'grammar', 'mixed') then
    raise exception 'invalid_category';
  end if;

  select * into v_settings from public.quiz_settings where scope = p_scope;
  if not found then
    raise exception 'quiz_settings_missing';
  end if;

  -- Only one quiz at a time. Leaving a quiz while a question is on screen
  -- counts that question as timed out (so leaving can't dodge a penalty).
  for v_old in
    select * from public.quiz_sessions
    where user_id = v_uid and status = 'in_progress'
    for update
  loop
    perform public._abandon_session(v_old);
  end loop;

  insert into public.quiz_sessions (user_id, scope, category, question_count, seconds_per_question)
  values (
    v_uid, p_scope, p_category, v_settings.question_count,
    case when p_category = 'grammar' then v_settings.grammar_seconds else v_settings.seconds_per_question end
  )
  returning id into v_session;

  insert into public.quiz_answers
    (session_id, position, question_id, level, category, question_type, prompt, options, correct_index,
     explanation_en, explanation_ne, seconds)
  select v_session, row_number() over (), q.id, q.level, q.category, q.question_type, q.prompt,
         sh.opts, array_position(sh.opts, q.correct_answer) - 1, q.explanation_en, q.explanation_ne,
         case when q.question_type = 'blank' then v_settings.grammar_seconds else v_settings.seconds_per_question end
  from (
    select * from public.questions
    where is_active
      and section = 'jlpt'
      and (p_scope = 'ALL' or level = p_scope)
      and (p_category = 'mixed' or category = p_category)
    order by random()
    limit v_settings.question_count
  ) q
  cross join lateral (
    select array_agg(o order by random()) as opts
    from unnest(array[q.correct_answer] || q.wrong_answers) as o
  ) sh;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception 'no_questions_available';
  end if;

  update public.quiz_sessions set question_count = v_inserted where id = v_session;
  return v_session;
end;
$$;

-- Practice quiz built from the student's own Study Notebook.
create or replace function public.start_notebook_quiz()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_settings public.quiz_settings;
  v_session uuid;
  v_inserted int;
  v_old public.quiz_sessions;
  v_secs int;
  v_grammar_secs int;
begin
  select * into v_settings from public.quiz_settings where scope = 'ALL';
  v_secs := coalesce(v_settings.seconds_per_question, 15);
  v_grammar_secs := coalesce(v_settings.grammar_seconds, 30);

  for v_old in
    select * from public.quiz_sessions
    where user_id = v_uid and status = 'in_progress'
    for update
  loop
    perform public._abandon_session(v_old);
  end loop;

  insert into public.quiz_sessions (user_id, mode, scope, category, question_count, seconds_per_question)
  values (v_uid, 'notebook', 'ALL', 'mixed', coalesce(v_settings.question_count, 10), v_secs)
  returning id into v_session;

  insert into public.quiz_answers
    (session_id, position, question_id, level, category, question_type, prompt, options, correct_index,
     explanation_en, explanation_ne, seconds)
  select v_session, row_number() over (), q.id, q.level, q.category, q.question_type, q.prompt,
         sh.opts, array_position(sh.opts, q.correct_answer) - 1, q.explanation_en, q.explanation_ne,
         case when q.question_type = 'blank' then v_grammar_secs else v_secs end
  from (
    select q.* from public.notebook_entries n
    join public.questions q on q.id = n.question_id
    where n.user_id = v_uid and q.is_active
    order by random()
    limit coalesce(v_settings.question_count, 10)
  ) q
  cross join lateral (
    select array_agg(o order by random()) as opts
    from unnest(array[q.correct_answer] || q.wrong_answers) as o
  ) sh;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception 'notebook_empty';
  end if;

  update public.quiz_sessions set question_count = v_inserted where id = v_session;
  return v_session;
end;
$$;


revoke execute on function public.start_quiz(text, text), public.start_notebook_quiz() from public, anon;
grant execute on function public.start_quiz(text, text), public.start_notebook_quiz() to authenticated;

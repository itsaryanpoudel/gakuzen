-- =====================================================================
-- Gakuzen — Grammar (文法) test type
--
-- * Questions and quizzes accept the category 'grammar'. Grammar questions
--   are "fill in the blank" (question_type 'blank'): a sentence with
--   （　）and four choices.
-- * Grammar gets its own time per level: quiz_settings.grammar_seconds
--   (30 to start, changeable in Admin → Quiz settings). Every question in
--   a quiz now stores its own time (quiz_answers.seconds), so in a Mixed
--   quiz grammar questions get the grammar time while kanji/vocabulary
--   keep theirs. The server checks the time limit per question.
-- * Credits: the same per-level rules as kanji and vocabulary.
-- * get_profile_extras also returns grammar numbers for the grammar
--   badges and the Grammar bar on My Page.
--
-- Safe to run more than once.
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after 0001–0009).
-- =====================================================================

-- 1. Allow the new category and question type ---------------------------

alter table public.questions drop constraint if exists questions_category_check;
alter table public.questions add constraint questions_category_check
  check (category in ('kanji', 'vocabulary', 'grammar'));

alter table public.questions drop constraint if exists questions_question_type_check;
alter table public.questions add constraint questions_question_type_check
  check (question_type in ('reading', 'meaning', 'blank'));

alter table public.quiz_sessions drop constraint if exists quiz_sessions_category_check;
alter table public.quiz_sessions add constraint quiz_sessions_category_check
  check (category in ('kanji', 'vocabulary', 'grammar', 'mixed'));

-- 2. Time: grammar seconds per level, and a time per question -----------

alter table public.quiz_settings
  add column if not exists grammar_seconds int not null default 30
  check (grammar_seconds between 3 and 600);

-- NULL for questions of quizzes started before this update (they use the
-- quiz's seconds_per_question, as before).
alter table public.quiz_answers
  add column if not exists seconds int check (seconds is null or seconds between 3 and 600);

-- 3. Starting quizzes -----------------------------------------------------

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
         case when q.category = 'grammar' then v_settings.grammar_seconds else v_settings.seconds_per_question end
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
         case when q.category = 'grammar' then v_grammar_secs else v_secs end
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

-- 4. Showing and answering questions (time limit per question) -----------

-- Public (browser-safe) view of a question: NO correct answer.
create or replace function public._public_question(p_row public.quiz_answers)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'position', p_row.position,
    'question_id', p_row.question_id,
    'level', p_row.level,
    'category', p_row.category,
    'question_type', p_row.question_type,
    'prompt', p_row.prompt,
    'options', to_jsonb(p_row.options),
    'seconds', p_row.seconds
  );
$$;

-- Returns the question the student should see now, starting its timer
-- the first time it is shown. Reloading the page does NOT restart the
-- timer. If time already ran out, the question is recorded as a time-out
-- and returned together with its result.
create or replace function public.quiz_current(p_session uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_s public.quiz_sessions;
  v_row public.quiz_answers;
  v_result jsonb;
  v_secs int;
  v_session_json jsonb;
begin
  select * into v_s from public.quiz_sessions where id = p_session for update;
  if not found or v_s.user_id <> v_uid then
    raise exception 'quiz_not_found';
  end if;

  v_session_json := jsonb_build_object(
    'id', v_s.id, 'mode', v_s.mode, 'scope', v_s.scope, 'category', v_s.category,
    'question_count', v_s.question_count, 'seconds_per_question', v_s.seconds_per_question,
    'status', v_s.status
  );

  if v_s.status <> 'in_progress' then
    return jsonb_build_object('session', v_session_json, 'finished', true);
  end if;

  select * into v_row from public.quiz_answers
  where session_id = p_session and outcome is null
  order by position limit 1;

  if not found then
    -- Shouldn't happen (completion is recorded with the last answer).
    update public.quiz_sessions set status = 'completed', completed_at = now() where id = p_session;
    return jsonb_build_object('session', v_session_json, 'finished', true);
  end if;

  v_secs := coalesce(v_row.seconds, v_s.seconds_per_question);

  if v_row.shown_at is not null then
    if now() > v_row.shown_at + make_interval(secs => v_secs + public.quiz_grace_seconds()) then
      v_result := public._record_outcome(v_s, v_row.position, 'timeout', null);
      return jsonb_build_object(
        'session', v_session_json,
        'question', public._public_question(v_row),
        'result', v_result,
        'finished', false
      );
    end if;
  else
    update public.quiz_answers set shown_at = now()
    where session_id = p_session and position = v_row.position
    returning * into v_row;
  end if;

  return jsonb_build_object(
    'session', v_session_json,
    'question', public._public_question(v_row),
    'remaining_ms', greatest(
      0,
      floor(extract(epoch from (v_row.shown_at + make_interval(secs => v_secs) - now())) * 1000)
    )::bigint,
    'finished', false
  );
end;
$$;

-- Submits the student's action for the current question.
-- p_action: 'answer' (with p_choice), 'skip', or 'timeout'.
-- Calling it twice for the same question returns the first result and
-- never applies credits twice.
create or replace function public.quiz_submit(p_session uuid, p_position int, p_action text, p_choice int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_s public.quiz_sessions;
  v_row public.quiz_answers;
  v_first int;
  v_outcome text;
begin
  if p_action not in ('answer', 'skip', 'timeout') then
    raise exception 'invalid_action';
  end if;

  select * into v_s from public.quiz_sessions where id = p_session for update;
  if not found or v_s.user_id <> v_uid then
    raise exception 'quiz_not_found';
  end if;

  select * into v_row from public.quiz_answers where session_id = p_session and position = p_position;
  if not found then
    raise exception 'question_not_found';
  end if;

  -- Already answered: return the stored result (duplicate submission).
  if v_row.outcome is not null then
    return jsonb_build_object(
      'position', v_row.position,
      'outcome', v_row.outcome,
      'selected_index', v_row.selected_index,
      'correct_index', v_row.correct_index,
      'explanation_en', v_row.explanation_en,
      'explanation_ne', v_row.explanation_ne,
      'credit_change', v_row.credit_change,
      'finished', not exists (select 1 from public.quiz_answers where session_id = p_session and outcome is null),
      'duplicate', true
    );
  end if;

  if v_s.status <> 'in_progress' then
    raise exception 'quiz_not_active';
  end if;

  select min(position) into v_first from public.quiz_answers where session_id = p_session and outcome is null;
  if p_position <> v_first or v_row.shown_at is null then
    raise exception 'not_current_question';
  end if;

  if p_action = 'skip' then
    v_outcome := 'skipped';
  elsif p_action = 'timeout' then
    v_outcome := 'timeout';
  else
    if p_choice is null or p_choice < 0 or p_choice >= cardinality(v_row.options) then
      raise exception 'invalid_choice';
    end if;
    -- Answers arriving after this question's timer (plus a little leeway) are late.
    if now() > v_row.shown_at
               + make_interval(secs => coalesce(v_row.seconds, v_s.seconds_per_question) + public.quiz_grace_seconds()) then
      v_outcome := 'timeout';
    elsif p_choice = v_row.correct_index then
      v_outcome := 'correct';
    else
      v_outcome := 'wrong';
    end if;
  end if;

  return public._record_outcome(v_s, p_position, v_outcome, p_choice);
end;
$$;

-- 5. Admin: quiz settings now include grammar seconds --------------------

-- p_settings: [{"scope":"N5","question_count":10,"seconds_per_question":15,"grammar_seconds":30}, ...]
-- grammar_seconds may be left out (keeps the current value).
create or replace function public.admin_update_quiz_settings(p_settings jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_item jsonb;
  v_old jsonb;
begin
  select jsonb_agg(to_jsonb(q) order by scope) into v_old from public.quiz_settings q;
  for v_item in select * from jsonb_array_elements(p_settings) loop
    update public.quiz_settings
    set question_count = (v_item ->> 'question_count')::int,
        seconds_per_question = (v_item ->> 'seconds_per_question')::int,
        grammar_seconds = coalesce((v_item ->> 'grammar_seconds')::int, grammar_seconds),
        updated_at = now(), updated_by = v_admin
    where scope = v_item ->> 'scope';
    if not found then
      raise exception 'invalid_scope';
    end if;
  end loop;
  perform public.log_admin_action('update_quiz_settings', null, null,
    jsonb_build_object('old', v_old, 'new', p_settings));
end;
$$;

-- 6. My Page numbers: add grammar (quizzes finished, answers per level) ---

create or replace function public.get_profile_extras(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_p public.profiles;
begin
  perform public.require_active_user();
  select * into v_p from public.profiles where username = lower(p_username) and status = 'active';
  if not found then
    return null;
  end if;
  return (
    with ans as (
      select coalesce(a.level, s.scope) as lvl, a.category as cat, a.outcome
      from public.quiz_answers a
      join public.quiz_sessions s on s.id = a.session_id
      where s.user_id = v_p.id and s.mode = 'standard' and a.outcome is not null
    )
    select jsonb_build_object(
      'goal_level', v_p.goal_level,
      'goal_date', v_p.goal_date,
      'bio', v_p.bio,
      'levels', coalesce((
        select jsonb_object_agg(lvl, jsonb_build_object('answered', n, 'correct', c))
        from (select lvl, count(*) as n, count(*) filter (where outcome = 'correct') as c
              from ans where lvl in ('N1', 'N2', 'N3', 'N4', 'N5') group by lvl) x
      ), '{}'::jsonb),
      'categories', coalesce((
        select jsonb_object_agg(cat, jsonb_build_object('answered', n, 'correct', c))
        from (select cat, count(*) as n, count(*) filter (where outcome = 'correct') as c
              from ans group by cat) y
      ), '{}'::jsonb),
      'grammar', jsonb_build_object(
        'quizzes', (select count(*) from public.quiz_sessions s
                    where s.user_id = v_p.id and s.mode = 'standard' and s.status = 'completed'
                      and s.category = 'grammar'),
        'levels', coalesce((
          select jsonb_object_agg(lvl, jsonb_build_object('answered', n, 'correct', c))
          from (select lvl, count(*) as n, count(*) filter (where outcome = 'correct') as c
                from ans where cat = 'grammar' and lvl in ('N1', 'N2', 'N3', 'N4', 'N5') group by lvl) z
        ), '{}'::jsonb)
      )
    )
  );
end;
$$;

-- 7. Permissions (same as before) ----------------------------------------

revoke execute on function
  public.start_quiz(text, text),
  public.start_notebook_quiz(),
  public._public_question(public.quiz_answers),
  public.quiz_current(uuid),
  public.quiz_submit(uuid, int, text, int),
  public.admin_update_quiz_settings(jsonb),
  public.get_profile_extras(text)
from public, anon;
grant execute on function
  public.start_quiz(text, text),
  public.start_notebook_quiz(),
  public.quiz_current(uuid),
  public.quiz_submit(uuid, int, text, int),
  public.admin_update_quiz_settings(jsonb),
  public.get_profile_extras(text)
to authenticated;

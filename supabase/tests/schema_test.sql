-- Automated checks for supabase/migrations. Run with supabase/tests/run_tests.sh
-- Each DO block raises an exception (and stops the run) if a check fails.
\set ON_ERROR_STOP on
\set QUIET on

-- Ready-made announcement drafts (0041+) would change the event/popup counts
-- in the older checks: take them out here; the 0041 checks load them again.
delete from public.events where id::text like '0e5a00%';
delete from public.popup_announcements where id::text like '0e5a00%';

-- ---------- helpers ----------
create function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id)::text, false);
end $$;

create function pg_temp.expect_error(p_sql text, p_contains text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(p_contains in sqlerrm) = 0 then
      raise exception 'expected error containing "%", got "%"', p_contains, sqlerrm;
    end if;
    return;
  end;
  raise exception 'expected error "%" but statement succeeded: %', p_contains, p_sql;
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- ---------- users & usernames ----------
insert into auth.users (id, email, raw_user_meta_data, encrypted_password) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.dev', '{"first_name":"Aryan","last_name":"Poudel"}', extensions.crypt('secret-a', extensions.gen_salt('bf'))),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.dev', '{"first_name":"Aryan","last_name":"Poudel"}', null),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.dev', '{"first_name":"ARYAN ","last_name":"Poudel"}', null),
  ('00000000-0000-0000-0000-00000000000d', 'd@test.dev', '{"first_name":"José","last_name":"Núñez-Ortiz"}', null),
  ('00000000-0000-0000-0000-00000000000e', 'e@test.dev', '{"first_name":"太郎","last_name":"山田"}', null),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.dev', '{"first_name":"Ad","last_name":"Min"}', null);

do $$ begin
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 'aryan_poudel';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000b') = 'aryan_poudel1';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000c') = 'aryan_poudel2';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000d') = 'jose_nunezortiz';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000e') = 'student';
  raise notice 'OK usernames';
end $$;

-- ---------- test questions ----------
insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers, explanation_en) values
  ('T-N5-1', 'N5', 'kanji', 'reading', '学校', 'がっこう', '{がこう,がっこ,かっこう}', 'school'),
  ('T-N5-2', 'N5', 'kanji', 'reading', '先生', 'せんせい', '{せんせ,ぜんせい,せいせん}', 'teacher'),
  ('T-N5-3', 'N5', 'kanji', 'reading', '電車', 'でんしゃ', '{でんしゃあ,てんしゃ,でんじゃ}', null),
  ('T-N5-4', 'N5', 'kanji', 'reading', '時間', 'じかん', '{じがん,しかん,じかあん}', null),
  ('T-N5-5', 'N5', 'kanji', 'reading', '天気', 'てんき', '{でんき,てんぎ,てんけ}', null),
  ('T-N5-6', 'N5', 'vocabulary', 'meaning', '食べる', 'to eat', '{to drink,to see,to sleep}', null),
  ('T-N3-1', 'N3', 'kanji', 'reading', '経験', 'けいけん', '{けいげん,けけん,きょうけん}', null);
update public.quiz_settings set question_count = 5 where scope = 'N5';

-- ---------- quiz flow as student A ----------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');

-- Students can't read the question bank or write anything directly.
do $$ begin
  assert (select count(*) from public.questions) = 0, 'students must not read questions';
  raise notice 'OK question bank hidden';
end $$;
select pg_temp.expect_error($$insert into public.credit_transactions (user_id, spendable_delta, kind) values (auth.uid(), 1000, 'admin_add')$$, 'permission denied');
select pg_temp.expect_error($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'permission denied');
select pg_temp.expect_error($$select public.admin_list_students()$$, 'admin_only');
select pg_temp.expect_error($$select public._record_outcome(null, 1, 'correct', 0)$$, 'permission denied');

select public.start_quiz('N5', 'kanji') as sid \gset
select set_config('test.sid', :'sid', false);

do $$
declare
  v jsonb := public.quiz_current(current_setting('test.sid')::uuid);
begin
  assert v -> 'question' is not null;
  assert not (v -> 'question' ? 'correct_index'), 'correct answer must not be sent';
  assert (v -> 'question' ->> 'level') = 'N5';
  assert (v -> 'question' ->> 'category') = 'kanji';
  assert jsonb_array_length(v -> 'question' -> 'options') = 4;
  assert (v ->> 'remaining_ms')::int between 14000 and 15000;
  assert (v -> 'session' ->> 'question_count')::int = 5;
  -- The unanswered question's row (with its answer) is invisible.
  assert (select count(*) from public.quiz_answers where session_id = current_setting('test.sid')::uuid) = 0;
  raise notice 'OK quiz start + current question hides answer';
end $$;

-- Peek at the correct answer as the database owner (test only).
reset role;
select correct_index as ci from public.quiz_answers where session_id = :'sid' and position = 1 \gset
set role authenticated;

select set_config('test.ci', :'ci', false);

do $$
declare
  sid uuid := current_setting('test.sid')::uuid;
  ci int := current_setting('test.ci')::int;
  v jsonb;
  v2 jsonb;
begin
  perform public.quiz_current(sid);  -- same question again: timer NOT restarted
  v := public.quiz_submit(sid, 1, 'answer', ci);
  assert v ->> 'outcome' = 'correct', v::text;
  assert (v ->> 'credit_change')::int = 2;
  v2 := public.quiz_submit(sid, 1, 'answer', (ci + 1) % 4);
  assert (v2 ->> 'duplicate')::boolean and v2 ->> 'outcome' = 'correct', 'duplicate submit must return first result';
  assert (select count(*) from public.credit_transactions where user_id = auth.uid()) = 1, 'credits once only';
  raise notice 'OK correct answer + duplicate protection';

  -- Can't answer question 3 before 2, nor 2 before it is shown.
  begin
    perform public.quiz_submit(sid, 3, 'skip');
    raise exception 'should fail';
  exception when others then
    assert sqlerrm = 'not_current_question', sqlerrm;
  end;
  begin
    perform public.quiz_submit(sid, 2, 'skip');
    raise exception 'should fail';
  exception when others then
    assert sqlerrm = 'not_current_question', sqlerrm;
  end;
  raise notice 'OK order enforced';
end $$;

-- Question 2: wrong answer -> penalty + notebook
reset role;
select correct_index as ci from public.quiz_answers where session_id = :'sid' and position = 2 \gset
set role authenticated;
select set_config('test.ci', :'ci', false);
do $$
declare
  sid uuid := current_setting('test.sid')::uuid;
  ci int := current_setting('test.ci')::int;
  v jsonb;
begin
  perform public.quiz_current(sid);
  v := public.quiz_submit(sid, 2, 'answer', (ci + 1) % 4);
  assert v ->> 'outcome' = 'wrong';
  assert (v ->> 'credit_change')::int = -2;
  assert (v ->> 'correct_index')::int = ci;
  assert (select count(*) from public.notebook_entries where user_id = auth.uid() and reason = 'missed') = 1;
  -- Answered rows become visible for history.
  assert (select count(*) from public.quiz_answers where session_id = sid) = 2;
  raise notice 'OK wrong answer + notebook';

  -- Question 3: skip
  perform public.quiz_current(sid);
  v := public.quiz_submit(sid, 3, 'skip');
  assert v ->> 'outcome' = 'skipped' and (v ->> 'credit_change')::int = -1;
  raise notice 'OK skip';

  -- Question 4: shown, then time runs out (simulated below)
  perform public.quiz_current(sid);
end $$;

reset role;
update public.quiz_answers set shown_at = now() - interval '30 seconds' where session_id = :'sid' and position = 4;
set role authenticated;
do $$
declare
  sid uuid := current_setting('test.sid')::uuid;
  v jsonb;
begin
  v := public.quiz_current(sid);
  assert v -> 'result' ->> 'outcome' = 'timeout', v::text;
  assert (v -> 'result' ->> 'credit_change')::int = -1;
  raise notice 'OK timeout detected on reload';

  -- Question 5: answered too late -> counted as timeout, quiz completes
  perform public.quiz_current(sid);
end $$;

reset role;
update public.quiz_answers set shown_at = now() - interval '60 seconds' where session_id = :'sid' and position = 5;
set role authenticated;
do $$
declare
  sid uuid := current_setting('test.sid')::uuid;
  v jsonb;
  s record;
begin
  v := public.quiz_submit(sid, 5, 'answer', 0);
  assert v ->> 'outcome' = 'timeout', 'late answer must be a timeout';
  assert (v ->> 'finished')::boolean;
  select * into s from public.quiz_sessions where id = sid;
  assert s.status = 'completed' and s.correct_count = 1 and s.wrong_count = 1
     and s.skipped_count = 1 and s.timeout_count = 2 and s.credits_change = -3, row_to_json(s)::text;
  assert (public.quiz_current(sid) ->> 'finished')::boolean;
  raise notice 'OK late answer + completion';

  -- Save a correctly answered question to the notebook.
  perform public.notebook_save_from_quiz(sid, 1);
  assert (select count(*) from public.notebook_entries where user_id = auth.uid() and reason = 'saved') = 1;
  raise notice 'OK save correct answer to notebook';
end $$;

-- Daily bonus once per day
do $$ begin
  assert public.claim_daily_bonus() = 5;
  assert public.claim_daily_bonus() = 0;
  assert (public.my_summary() ->> 'spendable_credits')::int = 2, public.my_summary()::text; -- 2-2-1-1-1+5 = 2
  assert (public.my_summary() -> 'growth' ->> 'lifetime_credits')::int = 7;
  assert (public.my_summary() ->> 'completed_quizzes')::int = 1;
  raise notice 'OK daily bonus + summary (penalties do not reduce lifetime credits)';
end $$;

-- Leaving a quiz with a question on screen counts it as timed out.
do $$
declare
  s1 uuid := public.start_quiz('N5', 'mixed');
  s2 uuid;
begin
  perform public.quiz_current(s1);
  s2 := public.start_quiz('ALL', 'mixed');
  assert (select status from public.quiz_sessions where id = s1) = 'abandoned';
  assert (select timeout_count from public.quiz_sessions where id = s1) = 1;
  assert (select count(*) from public.quiz_sessions where user_id = auth.uid() and status = 'in_progress') = 1;
  raise notice 'OK abandon';
  -- Notebook practice quiz: no credits
  s2 := public.start_notebook_quiz();
  assert (select mode from public.quiz_sessions where id = s2) = 'notebook';
  perform public.quiz_current(s2);
  assert (public.quiz_submit(s2, 1, 'skip') ->> 'credit_change')::int = 0;
  raise notice 'OK notebook quiz';
end $$;

-- Public profile, activity feed, leaderboard expose no private data
do $$
declare
  p jsonb := public.get_public_profile('aryan_poudel');
begin
  assert p ->> 'username' = 'aryan_poudel';
  assert (p ->> 'total_quizzes')::int = 1;
  assert (p ->> 'highest_percent')::numeric = 20;
  assert p::text not like '%a@test.dev%' and p::text not like '%Poudel%' and not (p ? 'spendable_credits');
  assert not (p -> 'growth' ? 'lifetime_credits');
  -- Live Activity & Leaderboard are for teachers and admins only (0007).
  perform pg_temp.expect_error('select * from public.get_activity_feed(10)', 'teacher_only');
  perform pg_temp.expect_error($q$select * from public.get_leaderboard('all', 'highest')$q$, 'teacher_only');
  raise notice 'OK public profile; activity / leaderboard closed to students';
end $$;

-- Student B can't touch A's quiz
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error(format('select public.quiz_current(%L)', :'sid'), 'quiz_not_found');
do $$ begin
  assert (select count(*) from public.quiz_sessions) = 0, 'B must not see A''s quizzes';
  assert (select count(*) from public.notebook_entries) = 0;
  assert (select count(*) from public.credit_transactions) = 0;
  assert (select count(*) from public.profiles) = 1;
  raise notice 'OK isolation between students';
end $$;

-- Opting out of community hides from feed/leaderboard
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.update_my_settings(false, 'ne');
do $$ begin
  assert (select show_in_community from public.profiles where id = auth.uid()) = false;
  raise notice 'OK community opt-out saved (checked as admin in the 0007 tests)';
end $$;
select public.update_my_settings(true, 'ja');
do $$ begin
  assert (select preferred_language from public.profiles where id = auth.uid()) = 'ja';
  raise notice 'OK Japanese language setting';
end $$;
select pg_temp.expect_error($$select public.update_my_settings(true, 'fr')$$, 'invalid_language');
select public.update_my_settings(true, 'en');

-- ---------- username login ----------
reset role;
set role anon;
do $$ begin
  assert public.resolve_login_email('aryan_poudel', 'secret-a') = 'a@test.dev';
  assert public.resolve_login_email('Aryan_Poudel ', 'secret-a') = 'a@test.dev';
  assert public.resolve_login_email('aryan_poudel', 'wrong') is null;
  assert public.resolve_login_email('aryan_poudel1', '') is null;
  raise notice 'OK username login';
end $$;
select pg_temp.expect_error($$select public.start_quiz('N5','kanji')$$, 'permission denied');

-- ---------- admin ----------
reset role;
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000ad';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
do $$
declare
  a uuid := '00000000-0000-0000-0000-00000000000a';
  b uuid := '00000000-0000-0000-0000-00000000000b';
  t uuid;
  r jsonb;
  nb int;
begin
  assert (select count(*) from public.admin_list_students()) = 6;
  assert (select email from public.admin_list_students('aryan_poudel1')) = 'b@test.dev';
  assert (public.admin_get_student(a) ->> 'email') = 'a@test.dev';

  perform public.admin_adjust_credits(a, 'add', 100, 'Contest prize', true);
  perform public.admin_adjust_credits(a, 'deduct', 30, 'Correction', true);
  assert (public.admin_get_student(a) ->> 'spendable_credits')::int = 71;
  assert (public.admin_get_student(a) -> 'growth' ->> 'lifetime_credits')::int = 107, 'deduct must not lower growth';

  select id into t from public.credit_transactions where user_id = a and kind = 'admin_deduct';
  perform public.admin_edit_credit_transaction(t, -10, 0, 'Typo');
  assert (public.admin_get_student(a) ->> 'spendable_credits')::int = 91;
  perform public.admin_delete_credit_transaction(t, 'Mistake');
  assert (public.admin_get_student(a) ->> 'spendable_credits')::int = 101;
  assert (select count(*) from public.admin_logs where admin_username is distinct from 'SQL Editor') = 4;  -- 0017 adds one log row when installed
  raise notice 'OK admin credits + log';

  -- settings
  perform public.admin_update_quiz_settings('[{"scope":"N5","question_count":3,"seconds_per_question":20}]');
  assert (select question_count from public.quiz_settings where scope = 'N5') = 3;
  begin
    perform public.admin_update_credit_rules('[{"level":"N5","correct_reward":2,"wrong_penalty":1,"skip_penalty":3}]', 5);
    raise exception 'should fail';
  exception when check_violation then null;
  end;
  perform public.admin_update_credit_rules('[{"level":"N5","correct_reward":10,"wrong_penalty":3,"skip_penalty":1}]', 7, true);
  assert (select daily_login_bonus from public.platform_settings) = 7;
  assert (select credit_values_confirmed from public.platform_settings);
  raise notice 'OK admin settings';

  -- growth levels
  begin
    perform public.admin_preview_growth_levels('[{"level":1,"name":"A","min_lifetime_credits":5}]');
    raise exception 'should fail';
  exception when others then assert sqlerrm like '%level 1 must start at 0%', sqlerrm;
  end;
  begin
    perform public.admin_save_growth_levels('[{"level":1,"name":"A","min_lifetime_credits":0},{"level":2,"name":"B","min_lifetime_credits":0}]');
    raise exception 'should fail';
  exception when others then assert sqlerrm like '%more credits%', sqlerrm;
  end;
  assert (select students from public.admin_preview_growth_levels(
    '[{"level":1,"name":"New","min_lifetime_credits":0},{"level":2,"name":"Master","min_lifetime_credits":100}]') where level = 2) = 1;
  perform public.admin_save_growth_levels(
    '[{"level":1,"name":"New","min_lifetime_credits":0},{"level":2,"name":"Master","min_lifetime_credits":100}]');
  assert (public.admin_get_student(a) -> 'growth' ->> 'name') = 'Master';
  raise notice 'OK growth levels';

  nb := (select count(*) from public.notebook_entries where user_id = a);
  assert nb >= 5, nb::text;
  -- question import: T-N5-1 edited, T-N3-1 unchanged, NEW-1 new, others deactivated
  r := public.admin_apply_question_import(jsonb_build_array(
    jsonb_build_object('id','T-N5-1','level','N5','category','kanji','question_type','reading','prompt','学校',
      'correct_answer','がっこう','wrong_answers', jsonb_build_array('がこう','がっこ','かっこう'),'explanation_en','school (edited)'),
    jsonb_build_object('id','T-N3-1','level','N3','category','kanji','question_type','reading','prompt','経験',
      'correct_answer','けいけん','wrong_answers', jsonb_build_array('けいげん','けけん','きょうけん')),
    jsonb_build_object('id','NEW-1','level','N4','category','vocabulary','question_type','meaning','prompt','急ぐ',
      'correct_answer','to hurry','wrong_answers', jsonb_build_array('to rest','to wait','to return'))
  ), 'https://example.com/sheet.csv');
  assert (r ->> 'new')::int = 1 and (r ->> 'updated')::int = 1 and (r ->> 'deactivated')::int = 5, r::text;
  assert (select count(*) from public.questions) = 8, 'questions are never deleted';
  assert (select count(*) from public.notebook_entries where user_id = a) = nb, 'notebook survives import';
  raise notice 'OK question import';

  -- suspension
  perform public.admin_set_student_status(b, 'suspended', 'Spam');
  assert (select count(*) from public.admin_reports(7)) = 7;
  raise notice 'OK reports';
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$select public.start_quiz('N5','kanji')$$, 'account_suspended');
select pg_temp.expect_error($$select public.claim_daily_bonus()$$, 'account_suspended');
do $$ begin raise notice 'OK suspended student blocked'; end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select public.admin_set_student_status('00000000-0000-0000-0000-00000000000b', 'active', null);
select pg_temp.expect_error($$select public.admin_delete_student('00000000-0000-0000-0000-00000000000a', 'wrong_name', 'x')$$, 'confirmation_mismatch');
select pg_temp.expect_error($$select public.admin_delete_student('00000000-0000-0000-0000-0000000000ad', 'admin_min', 'x')$$, 'cannot_delete_self');
select public.admin_delete_student('00000000-0000-0000-0000-00000000000a', 'aryan_poudel', 'Requested by student');
reset role;
do $$ begin
  assert not exists (select 1 from public.profiles where username = 'aryan_poudel');
  assert not exists (select 1 from public.quiz_sessions where user_id = '00000000-0000-0000-0000-00000000000a');
  assert exists (select 1 from public.admin_logs where action = 'delete_student' and target_username = 'aryan_poudel');
  raise notice 'OK permanent deletion keeps admin log';
end $$;

-- A new registration after a deletion reuses the freed username.
insert into auth.users (email, raw_user_meta_data) values ('n@test.dev', '{"first_name":"Aryan","last_name":"Poudel"}');
do $$ begin
  assert (select username from public.profiles p join auth.users u on u.id = p.id where u.email = 'n@test.dev') = 'aryan_poudel';
  raise notice 'OK smallest free username reused';
end $$;


-- ---------- teachers & classes (0005) ----------
set role authenticated;
-- b = aryan_poudel1 (teacher), c = aryan_poudel2 & d = jose_nunezortiz (students)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_error($$select public.teacher_create_class('Mine')$$, 'teacher_only');
select pg_temp.expect_error($$select public.admin_set_role('00000000-0000-0000-0000-00000000000b', 'teacher')$$, 'admin_only');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select public.admin_set_role('00000000-0000-0000-0000-00000000000b', 'teacher');
select pg_temp.expect_error($$select public.admin_set_role('00000000-0000-0000-0000-0000000000ad', 'student')$$, 'cannot_change_own_status');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.teacher_create_class('N3 Morning') as cls \gset
select set_config('test.cls', :'cls', false);
select code as code from public.teacher_classes() \gset
select set_config('test.code', :'code', false);
do $$ begin
  assert current_setting('test.code') ~ '^[A-HJ-NP-Z2-9]{6}$', current_setting('test.code');
  assert (select count(*) from public.teacher_classes()) = 1;
  raise notice 'OK teacher creates class with code';
end $$;

-- c joins with the code (lower case + spaces are fine) and takes a quiz
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$
declare s uuid;
begin
  assert (public.join_class(' ' || lower(current_setting('test.code')) || ' ') ->> 'class_name') = 'N3 Morning';
  assert (select count(*) from public.my_classes()) = 1;
  begin
    perform public.join_class('ZZZZZZ');
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'class_not_found', sqlerrm;
  end;
  perform public.claim_daily_bonus();
  s := public.start_quiz('N5', 'kanji');
  perform public.quiz_current(s);
  perform public.quiz_submit(s, 1, 'skip');
  raise notice 'OK student joins class';
end $$;
-- d is not in the class
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$ declare s uuid; begin
  perform public.claim_daily_bonus();
  s := public.start_quiz('N5', 'kanji'); perform public.quiz_current(s); perform public.quiz_submit(s, 1, 'skip');
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$
declare
  c uuid := '00000000-0000-0000-0000-00000000000c';
  d uuid := '00000000-0000-0000-0000-00000000000d';
  j jsonb;
begin
  assert (select count(*) from public.quiz_sessions where user_id = c) = 1, 'teacher sees class student quizzes';
  assert (select count(*) from public.quiz_answers a join public.quiz_sessions s on s.id = a.session_id where s.user_id = c) = 1;
  assert (select count(*) from public.notebook_entries where user_id = c) >= 1;
  assert (select count(*) from public.quiz_sessions where user_id = d) = 0, 'teacher must not see other students';
  assert (select count(*) from public.credit_transactions where user_id = c) = 0, 'no credit transaction rows for teachers';
  j := public.teacher_get_student(c);
  assert j ->> 'email' = 'c@test.dev' and (j ->> 'spendable_credits')::int = 6 and (j -> 'growth' ->> 'level')::int >= 1, j::text;
  assert (select email from public.teacher_class_students(current_setting('test.cls')::uuid)) = 'c@test.dev';
  begin
    perform public.teacher_get_student(d);
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'student_not_found', sqlerrm;
  end;
  begin
    perform public.admin_list_students();
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'admin_only', sqlerrm;
  end;
  raise notice 'OK teacher sees only own students (name, email, credits, level, quizzes)';
end $$;
select pg_temp.expect_error($$insert into public.class_members (class_id, student_id) values (current_setting('test.cls')::uuid, '00000000-0000-0000-0000-00000000000d')$$, 'permission denied');

-- c leaves -> teacher loses access
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.leave_class(current_setting('test.cls')::uuid);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select count(*) from public.quiz_sessions where user_id = '00000000-0000-0000-0000-00000000000c') = 0;
  raise notice 'OK leaving a class removes teacher access';
end $$;

-- admin adds d manually; teacher sees d; new code; remove; delete
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select public.admin_class_add_student(current_setting('test.cls')::uuid, 'jose_nunezortiz');
do $$ begin
  assert (select members from public.admin_list_classes()) = 1;
  raise notice 'OK admin adds student to class';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$
declare old text := current_setting('test.code'); new_code text;
begin
  assert (select count(*) from public.quiz_sessions where user_id = '00000000-0000-0000-0000-00000000000d') = 1;
  new_code := public.teacher_new_class_code(current_setting('test.cls')::uuid);
  assert new_code <> old;
  perform public.teacher_remove_student(current_setting('test.cls')::uuid, '00000000-0000-0000-0000-00000000000d');
  assert (select count(*) from public.quiz_sessions where user_id = '00000000-0000-0000-0000-00000000000d') = 0;
  perform public.teacher_delete_class(current_setting('test.cls')::uuid);
  assert (select count(*) from public.teacher_classes()) = 0;
  raise notice 'OK new code / remove student / delete class';
end $$;

-- demoted teacher loses teacher functions
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select public.admin_set_role('00000000-0000-0000-0000-00000000000b', 'student');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$select * from public.teacher_classes()$$, 'teacher_only');
do $$ begin raise notice 'OK demoted teacher blocked'; end $$;
reset role;


-- ---------- events & announcements (0006) ----------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select public.admin_set_role('00000000-0000-0000-0000-00000000000b', 'teacher');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select public.teacher_create_class('Events Class') as ecls \gset
select set_config('test.ecls', :'ecls', false);
select code as ecode from public.teacher_classes() where name = 'Events Class' \gset
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.join_class(:'ecode');

-- Students can't manage anything
select pg_temp.expect_error($$select public.save_event(null, '{"title":"x","audience":"everyone"}')$$, 'teacher_only');
select pg_temp.expect_error($$select * from public.admin_list_events()$$, 'admin_only');

-- Admin creates entries
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select public.save_event(null, '{"title":"Welcome","description":"Hi all","category":"announcement","audience":"everyone","requires_confirmation":true,"status":"published"}') as e_all \gset
select public.save_event(null, jsonb_build_object('title','Class event','category','event','audience','classes','class_ids', jsonb_build_array(current_setting('test.ecls')),'status','draft')) as e_draft \gset
select public.save_event(null, '{"title":"Kanji challenge","category":"challenge","audience":"students","student_ids":["00000000-0000-0000-0000-00000000000d"],"reward_credits":50,"status":"published"}') as e_d \gset
select public.save_event(null, jsonb_build_object('title','Future news','category','announcement','audience','everyone','status','published','publish_at',(now() + interval '1 day')::text)) as e_future \gset
select set_config('test.e_all', :'e_all', false), set_config('test.e_draft', :'e_draft', false),
       set_config('test.e_d', :'e_d', false), set_config('test.e_future', :'e_future', false);
select pg_temp.expect_error($$select public.save_event(null, '{"title":"Bad","audience":"everyone","starts_at":"2026-12-10","ends_at":"2026-12-01"}')$$, 'invalid_dates');
select pg_temp.expect_error($$select public.save_event(null, '{"title":"No class","audience":"classes"}')$$, 'choose_audience');
do $$ begin
  assert (select count(*) from public.admin_list_events()) = 4;
  assert (select count(*) from public.admin_list_events('challenge')) = 1;
  assert (select count(*) from public.admin_list_events(null, 'draft')) = 1;
  assert (select count(*) from public.admin_list_events(null, null, 'kanji')) = 1;
  raise notice 'OK admin creates and lists events';
end $$;

-- Student c (in Events Class): sees only "Welcome" (draft, other student's and future are hidden)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert (select count(*) from public.my_events('current')) = 1, (select string_agg(title, ',') from public.my_events('current'));
  assert (select title from public.my_events('current')) = 'Welcome';
  assert (select count(*) from public.events) = 1, 'RLS must hide entries not meant for c';
  assert public.get_event(current_setting('test.e_d')::uuid) is null;
  assert public.get_event(current_setting('test.e_future')::uuid) is null;
  assert public.my_pending_confirmations() = 1;
  perform public.confirm_event(current_setting('test.e_all')::uuid);
  perform public.confirm_event(current_setting('test.e_all')::uuid);  -- pressing twice is fine
  assert public.my_pending_confirmations() = 0;
  assert (public.get_event(current_setting('test.e_all')::uuid) ->> 'confirmed_at') is not null;
  raise notice 'OK student sees only their entries and confirms';
end $$;
select pg_temp.expect_error(format('select public.confirm_event(%L)', :'e_d'), 'event_not_found');
select pg_temp.expect_error(format('select public.set_event_status(%L, ''draft'')', :'e_all'), 'event_not_found');
select pg_temp.expect_error(format('select public.delete_event(%L)', :'e_all'), 'event_not_found');
select pg_temp.expect_error(format('select * from public.event_confirmation_status(%L)', :'e_all'), 'event_not_found');
select pg_temp.expect_error($$insert into public.event_confirmations (event_id, user_id) values (current_setting('test.e_d')::uuid, auth.uid())$$, 'permission denied');

-- Student d sees Welcome + their challenge
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$ begin
  assert (select count(*) from public.my_events('current')) = 2;
  assert (select count(*) from public.event_confirmations) = 0, 'd must not see c''s confirmation';
  raise notice 'OK targeted student sees their challenge';
end $$;

-- Admin publishes the class event -> c sees it, d doesn't; confirmation overview
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
reset role;
update public.events set publish_at = now() - interval '3 days' where id = :'e_draft';
set role authenticated;
select public.set_event_status(:'e_draft', 'published');
do $$ begin
  assert (select publish_at > now() - interval '1 minute' from public.events where id = current_setting('test.e_draft')::uuid),
    'a draft published now counts as new';
  assert (select count(*) from public.event_confirmation_status(current_setting('test.e_all')::uuid)) = 5, 'everyone = all active non-admin accounts';
  assert (select count(*) from public.event_confirmation_status(current_setting('test.e_all')::uuid) where confirmed_at is not null) = 1;
  assert (select confirmed from public.event_counts(array[current_setting('test.e_all')::uuid])) = 1;
  raise notice 'OK admin sees who confirmed';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin assert (select count(*) from public.my_events('current')) = 2; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$ begin assert (select count(*) from public.my_events('current')) = 2; raise notice 'OK class targeting'; end $$;

-- Teacher b: messages to own class only
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$select public.save_event(null, '{"title":"All","audience":"everyone","status":"published"}')$$, 'teacher_audience');
select pg_temp.expect_error($$select public.save_event(null, '{"title":"Not mine","audience":"students","student_ids":["00000000-0000-0000-0000-00000000000d"],"status":"published"}')$$, 'teacher_audience');
select public.save_event(null, jsonb_build_object('title','Test on Friday','description','Bring a pencil','category','challenge','reward_credits',999,'audience','classes','class_ids', jsonb_build_array(current_setting('test.ecls')),'requires_confirmation',true,'status','published')) as e_t \gset
select set_config('test.e_t', :'e_t', false);
do $$ begin
  assert (select category from public.events where id = current_setting('test.e_t')::uuid) = 'announcement', 'teachers only send announcements';
  assert (select reward_credits from public.events where id = current_setting('test.e_t')::uuid) is null, 'teachers cannot set rewards';
  assert (select count(*) from public.teacher_list_events()) = 1;
  assert (select count(*) from public.my_events('current') m where m.title = 'Test on Friday') = 0, 'sender does not get own message';
  raise notice 'OK teacher sends message to own class';
end $$;
select pg_temp.expect_error(format('select public.set_event_status(%L, ''draft'')', :'e_all'), 'event_not_found');
select pg_temp.expect_error(format('select * from public.event_confirmation_status(%L)', :'e_all'), 'event_not_found');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.confirm_event(:'e_t');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select count(*) from public.event_confirmation_status(current_setting('test.e_t')::uuid)) = 1;
  assert (select confirmed_at from public.event_confirmation_status(current_setting('test.e_t')::uuid)) is not null;
  assert (select class_names from public.event_confirmation_status(current_setting('test.e_t')::uuid)) = 'Events Class';
  raise notice 'OK teacher sees who got it';
end $$;

-- Leaving the class removes the class message from c's list
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.leave_class(:'ecls');
do $$ begin
  assert (select count(*) from public.my_events('all') m where m.title = 'Test on Friday') = 0;
  raise notice 'OK class membership decides visibility';
end $$;

-- Rewards (once per student), completion, delete
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
do $$
declare r jsonb;
begin
  r := public.admin_award_event_reward(current_setting('test.e_d')::uuid, array['jose_nunezortiz', 'nobody']);
  assert (r ->> 'awarded')::int = 1 and r -> 'unknown' = '["nobody"]'::jsonb, r::text;
  r := public.admin_award_event_reward(current_setting('test.e_d')::uuid, array['jose_nunezortiz']);
  assert (r ->> 'already')::int = 1 and (r ->> 'awarded')::int = 0, r::text;
  assert (select count(*) from public.credit_transactions where source = 'event:' || current_setting('test.e_d')) = 1;
  begin
    perform public.admin_award_event_reward(current_setting('test.e_all')::uuid, array['jose_nunezortiz']);
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'no_reward', sqlerrm;
  end;
  perform public.set_event_status(current_setting('test.e_all')::uuid, 'completed');
  assert public.delete_event(current_setting('test.e_future')::uuid) is null;
  assert exists (select 1 from public.admin_logs where action = 'delete_event');
  assert exists (select 1 from public.admin_logs where action = 'award_event_reward');
  raise notice 'OK rewards, completion, delete';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert (select count(*) from public.my_events('past') m where m.title = 'Welcome') = 1;
  assert (select count(*) from public.my_events('current') m where m.title = 'Welcome') = 0;
  raise notice 'OK completed entries move to past';
end $$;
reset role;

-- =====================================================================
-- 0007: JLPT exam dates, country, referrals, staff-only Live Activity
-- =====================================================================
reset role;
do $$ begin
  assert (select count(*) from public.countries) >= 249;
  assert exists (select 1 from public.countries where code = 'NP' and name = 'Nepal');
  assert (select count(*) from public.profiles where referral_code is null) = 0;
  assert (select count(distinct referral_code) from public.profiles) = (select count(*) from public.profiles);
  assert (select bool_and(referral_code ~ '^[A-Z2-9]{8}$') from public.profiles);
  raise notice 'OK every account has a unique referral code';
end $$;
select referral_code as code_a from public.profiles where id = '00000000-0000-0000-0000-00000000000c' \gset
select referral_code as code_d from public.profiles where id = '00000000-0000-0000-0000-00000000000d' \gset
select referral_code as code_e from public.profiles where id = '00000000-0000-0000-0000-00000000000e' \gset

-- Sign-ups with country + referral (link / typed code, any letter case), invalid values ignored
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000f1', 'sakura@test.dev',
   jsonb_build_object('first_name','Sakura','last_name','Ito','country_code','JP','referral_code', :'code_a','referral_via','link'), now()),
  ('00000000-0000-0000-0000-0000000000f2', 'ram.k@gmail.com',
   jsonb_build_object('first_name','Ram','last_name','K','country_code','np','referral_code', lower(:'code_a'),'referral_via','code'), now()),
  ('00000000-0000-0000-0000-0000000000f3', 'hari@test.dev',
   jsonb_build_object('first_name','Hari','last_name','B','country_code','XX','referral_code', :'code_d'), now()),
  ('00000000-0000-0000-0000-0000000000f4', 'nobody@test.dev',
   jsonb_build_object('first_name','No','last_name','Body','referral_code','NOPE2345'), now()),
  ('00000000-0000-0000-0000-0000000000f5', 'pending@test.dev',
   jsonb_build_object('first_name','Pen','last_name','Ding','referral_code', :'code_a'), null),
  ('00000000-0000-0000-0000-0000000000f6', 'ramk+2@gmail.com',
   jsonb_build_object('first_name','Ram','last_name','K','referral_code', :'code_a'), now());
-- five sign-ups for e within minutes ("burst")
insert into auth.users (email, raw_user_meta_data, email_confirmed_at)
select 'burst' || i || '@test.dev', jsonb_build_object('first_name','Burst','last_name', i::text,'referral_code', :'code_e'), now()
from generate_series(1, 5) i;

do $$ begin
  assert (select country_code from public.profiles where id = '00000000-0000-0000-0000-0000000000f1') = 'JP';
  assert (select country_code from public.profiles where id = '00000000-0000-0000-0000-0000000000f2') = 'NP';
  assert (select country_code from public.profiles where id = '00000000-0000-0000-0000-0000000000f3') is null;
  assert (select via from public.referrals where referred_id = '00000000-0000-0000-0000-0000000000f1') = 'link';
  assert (select via from public.referrals where referred_id = '00000000-0000-0000-0000-0000000000f2') = 'code';
  assert not exists (select 1 from public.referrals where referred_id = '00000000-0000-0000-0000-0000000000f4');
  assert (select count(*) from public.referrals where referrer_id = '00000000-0000-0000-0000-00000000000c') = 4;
  raise notice 'OK sign-up saves country and referrer (link and code), ignores invalid ones';
end $$;

-- One referrer per account, no self-referral, nobody can change it
do $$ begin
  begin
    insert into public.referrals (referred_id, referrer_id, via, code_used)
    values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000d', 'code', 'X');
    raise exception 'should fail';
  exception when unique_violation then null;
  end;
  begin
    insert into public.referrals (referred_id, referrer_id, via, code_used)
    values ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000f4', 'code', 'X');
    raise exception 'should fail';
  exception when check_violation then null;
  end;
  update public.profiles set referral_code = 'AAAAAAAA' where id = '00000000-0000-0000-0000-00000000000c';
  assert (select referral_code from public.profiles where id = '00000000-0000-0000-0000-00000000000c') <> 'AAAAAAAA';
  raise notice 'OK one referrer per account, no self-referral, code fixed';
end $$;

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect_error($$update public.referrals set referrer_id = '00000000-0000-0000-0000-00000000000d'$$, 'permission denied');
select pg_temp.expect_error($$insert into public.referrals (referred_id, referrer_id, via, code_used) values ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000f1', 'code', 'X')$$, 'permission denied');
select pg_temp.expect_error($$delete from public.referrals$$, 'permission denied');
select pg_temp.expect_error($$select * from public.admin_referral_users()$$, 'admin_only');
select pg_temp.expect_error($$select * from public.admin_referral_records()$$, 'admin_only');
do $$ begin
  assert (select count(*) from public.referrals) = 1, 'sees only the row about herself';
  assert (select count(*) from public.my_referrals()) = 0;
  raise notice 'OK referrals cannot be changed through the website';
end $$;

-- Referrer A: totals, impact, list (confirmed accounts only, four fields)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$
declare s jsonb := public.my_referral_summary();
begin
  assert s ->> 'code' = (select referral_code from public.profiles where id = auth.uid());
  assert (s ->> 'total')::int = 3, s::text;          -- Sakura, Ram, Ram dup (pending not counted)
  assert (s ->> 'pending')::int = 1, s::text;
  assert (s ->> 'impact')::int = 3, s::text;         -- 1 + 1 + 1
  assert (select count(*) from public.my_referrals()) = 3;
  assert (select string_agg(username, ',' order by username) from public.my_referrals()) like 'ram_k%sakura_ito';
  assert (select full_name from public.my_referrals() where username = 'sakura_ito') = 'Sakura Ito';
  assert (select count(*) from public.referrals) = 4;
  raise notice 'OK total referrals and Referral Impact';
end $$;

-- Privacy: D sees only their own referral (Hari); A's list is invisible to D
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$ begin
  assert (select count(*) from public.my_referrals()) = 1;
  assert (select username from public.my_referrals()) = 'hari_b';
  assert (select count(*) from public.referrals) = 1;
  assert ((public.my_referral_summary()) ->> 'total')::int = 1;
  raise notice 'OK referral privacy between users';
end $$;

-- Levels go up and down -> Referral Impact follows the current levels
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
do $$
declare t uuid;
begin
  -- growth levels in this test: 1 = 0 credits, 2 = 100 credits
  perform public.admin_adjust_credits('00000000-0000-0000-0000-0000000000f1', 'add', 150, 'test', true);
  assert (select referral_impact from public.admin_referral_users('aryan_poudel2') where username = 'aryan_poudel2') = 4;
  perform public.admin_adjust_credits('00000000-0000-0000-0000-0000000000f2', 'add', 100, 'test', true);
  assert (select referral_impact from public.admin_referral_users('aryan_poudel2') where username = 'aryan_poudel2') = 5;
  -- a decrease: remove Sakura's credits again
  select id into t from public.credit_transactions where user_id = '00000000-0000-0000-0000-0000000000f1' and kind = 'admin_add';
  perform public.admin_delete_credit_transaction(t, 'test');
  assert (select referral_impact from public.admin_referral_users('aryan_poudel2') where username = 'aryan_poudel2') = 4;
  -- still listed when suspended (and still counted)
  perform public.admin_set_student_status('00000000-0000-0000-0000-0000000000f2', 'suspended', 'test');
  assert (select total_referrals from public.admin_referral_users('aryan_poudel2') where username = 'aryan_poudel2') = 3;
  raise notice 'OK Referral Impact follows level increases and decreases';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  assert (select level from public.my_referrals() where username = 'ram_k') = 2;
  assert (select level from public.my_referrals() where username = 'sakura_ito') = 1;
  assert ((public.my_referral_summary()) ->> 'impact')::int = 4;
  raise notice 'OK suspended referred users stay in the list';
end $$;

-- Admin: who referred whom, search, date filter, warning flags
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
do $$
declare f text[];
begin
  assert (select referred_by from public.admin_referral_users('sakura') where username = 'sakura_ito') = 'aryan_poudel2';
  assert (select pending_referrals from public.admin_referral_users('aryan_poudel2') where username = 'aryan_poudel2') = 1;
  assert (select count(*) from public.admin_referral_users(null, ((now() at time zone 'Asia/Tokyo')::date + 1), null)) = 0;
  assert (select count(*) from public.admin_referral_records()) = 10;
  assert (select count(*) from public.admin_referral_records('jose')) = 1;
  assert (select referrer_username from public.admin_referral_records('hari')) = 'jose_nunezortiz';
  assert (select count(*) from public.admin_referral_records(null, ((now() at time zone 'Asia/Tokyo')::date + 1))) = 0;
  select flags into f from public.admin_referral_records('pen_ding');
  assert f = array['unconfirmed'], f::text;
  select flags into f from public.admin_referral_records('ram_k1');
  assert 'same_email' = any (f) and 'same_name' = any (f), f::text;
  select flags into f from public.admin_referral_records('burst_1');
  assert 'burst' = any (f), f::text;
  select flags into f from public.admin_referral_records('sakura');
  assert f = '{}', f::text;
  assert (select count(*) from public.admin_referral_records(null, null, null, true)) = 8, 'flagged only: ram x2, pending, 5 burst';
  raise notice 'OK admin referral management';
end $$;

-- Registration page check (not logged in)
reset role;
select set_config('test.code_a', :'code_a', false);
select pg_temp.as_user(null);
set role anon;
do $$ begin
  assert public.referral_code_owner(lower(current_setting('test.code_a'))) = 'aryan_poudel2';
  assert public.referral_code_owner('NOPE2345') is null;
  raise notice 'OK referral code check on the registration page';
end $$;
select pg_temp.expect_error($$select public.my_referral_summary()$$, 'permission denied');
reset role;

-- Country: set in settings, shown on profiles
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select public.set_my_country('np');
select pg_temp.expect_error($$select public.set_my_country('ZZ')$$, 'invalid_country');
do $$ begin
  assert (select country_code from public.profiles where id = auth.uid()) = 'NP';
  assert public.get_user_country('sakura_ito') = 'JP';
  raise notice 'OK country in settings and profiles';
end $$;

-- JLPT exam dates: everyone reads, only admins change
do $$ begin
  assert (select count(*) from public.jlpt_exams where exam_date = '2026-12-06' and morning_start = '09:10' and afternoon_start = '15:10') = 1;
  raise notice 'OK exam dates readable';
end $$;
select pg_temp.expect_error($$select public.admin_save_jlpt_exam(null, '2027-07-04', '09:10', '15:10', null)$$, 'admin_only');
select pg_temp.expect_error($$insert into public.jlpt_exams (exam_date) values ('2027-07-04')$$, 'permission denied');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select public.admin_save_jlpt_exam(null, '2027-07-04', '09:10', '15:10', 'not official yet') as exam_id \gset
select pg_temp.expect_error($$select public.admin_save_jlpt_exam(null, '2027-07-04', '09:00', '15:00', null)$$, 'exam_date_exists');
select public.admin_save_jlpt_exam(:'exam_id', '2027-07-04', '09:30', '15:10', null);
do $$ begin
  assert (select morning_start from public.jlpt_exams where exam_date = '2027-07-04') = '09:30';
  assert exists (select 1 from public.admin_logs where action = 'save_jlpt_exam');
end $$;
select public.admin_delete_jlpt_exam(:'exam_id');
do $$ begin
  assert not exists (select 1 from public.jlpt_exams where exam_date = '2027-07-04');
  raise notice 'OK admin manages exam dates';
end $$;

-- Live Activity & Leaderboard: students blocked, teachers and admins allowed
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select pg_temp.expect_error($$select * from public.get_activity_feed(10)$$, 'teacher_only');
select pg_temp.expect_error($$select * from public.get_leaderboard('all', 'most')$$, 'teacher_only');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select role from public.profiles where id = auth.uid()) = 'teacher';
  assert exists (select 1 from public.get_activity_feed(10) where username = 'aryan_poudel2');
  assert exists (select 1 from public.get_leaderboard('all', 'most') where username = 'aryan_poudel2');
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
do $$ begin
  assert exists (select 1 from public.get_activity_feed(10) where username = 'aryan_poudel2');
  assert (select username from public.get_leaderboard('all', 'highest') limit 1) is not null;
  assert (select count(*) from public.get_leaderboard('N3', 'average')) = 0;
end $$;
reset role;
update public.profiles set show_in_community = false where id = '00000000-0000-0000-0000-00000000000c';
set role authenticated;
do $$ begin
  assert not exists (select 1 from public.get_activity_feed(50) where username = 'aryan_poudel2');
  assert not exists (select 1 from public.get_leaderboard('all', 'most') where username = 'aryan_poudel2');
  raise notice 'OK Live Activity: students blocked, teachers/admins allowed, opt-out respected';
end $$;
reset role;

-- =====================================================================
-- 0008: study streak and calendar on My Page
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'streak@test.dev', '{"first_name":"Streak","last_name":"Er"}', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'lapsed@test.dev', '{"first_name":"Lap","last_name":"Sed"}', now());
-- streak_er: today (2 quizzes), yesterday, 2 days ago = current 3;
-- 10..14 days ago = best 5; one 100 days ago (outside the 12-week calendar)
insert into public.quiz_sessions (user_id, mode, scope, category, question_count, seconds_per_question, status, completed_at)
select '00000000-0000-0000-0000-0000000000a1', m, 'N5', 'kanji', 5, 10, 'completed',
       ((public.tokyo_today() - k) + time '12:00') at time zone 'Asia/Tokyo'
from (values (0, 'standard'), (0, 'notebook'), (1, 'standard'), (2, 'standard'),
             (10, 'standard'), (11, 'standard'), (12, 'standard'), (13, 'standard'), (14, 'standard'),
             (100, 'standard')) v(k, m);
-- an unfinished quiz today doesn't count for lap_sed; last finished one 2 days ago
insert into public.quiz_sessions (user_id, scope, category, question_count, seconds_per_question, status, completed_at)
values ('00000000-0000-0000-0000-0000000000a2', 'N5', 'kanji', 5, 10, 'completed', ((public.tokyo_today() - 2) + time '08:00') at time zone 'Asia/Tokyo'),
       ('00000000-0000-0000-0000-0000000000a2', 'N5', 'kanji', 5, 10, 'in_progress', null);

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$
declare a jsonb := public.get_profile_activity('streak_er');
begin
  assert (a ->> 'current_streak')::int = 3, a::text;
  assert (a ->> 'best_streak')::int = 5, a::text;
  assert (a ->> 'study_days')::int = 9, a::text;
  assert (a ->> 'studied_today')::boolean, a::text;
  assert jsonb_array_length(a -> 'days') = 8, a::text;                  -- 100 days ago is outside the calendar
  assert (a -> 'days' -> -1 ->> 'n')::int = 2, a::text;                 -- today: 2 quizzes
  assert a::text not like '%credit%' and a::text not like '%@%';
  a := public.get_profile_activity('lap_sed');
  assert (a ->> 'current_streak')::int = 0 and (a ->> 'best_streak')::int = 1 and not (a ->> 'studied_today')::boolean, a::text;
  assert public.get_profile_activity('nobody_at_all') is null;
  raise notice 'OK study streak and calendar';
end $$;
reset role;
-- a streak whose last day was yesterday is still alive; suspended accounts are hidden
delete from public.quiz_sessions where user_id = '00000000-0000-0000-0000-0000000000a1' and completed_at > now() - interval '30 hours'
  and (completed_at at time zone 'Asia/Tokyo')::date = public.tokyo_today();
update public.profiles set status = 'suspended' where id = '00000000-0000-0000-0000-0000000000a2';
set role authenticated;
do $$
declare a jsonb := public.get_profile_activity('streak_er');
begin
  assert (a ->> 'current_streak')::int = 2 and not (a ->> 'studied_today')::boolean, a::text;
  assert public.get_profile_activity('lap_sed') is null;
  raise notice 'OK streak alive until the end of today; suspended profiles hidden';
end $$;
select pg_temp.as_user(null);
set role anon;
select pg_temp.expect_error($$select public.get_profile_activity('streak_er')$$, 'permission denied');
reset role;

-- =====================================================================
-- 0009: goal, bio, accuracy per level and category
-- =====================================================================
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.set_my_profile_extras('N3', ((now() at time zone 'Asia/Tokyo')::date + 30), '  I want to pass   N3
in December!  ');
select pg_temp.expect_error($$select public.set_my_profile_extras('N6', null, null)$$, 'invalid_goal');
select pg_temp.expect_error($$select public.set_my_profile_extras('N3', '2020-01-01', null)$$, 'invalid_goal');
select pg_temp.expect_error(format('select public.set_my_profile_extras(null, null, %L)', repeat('あ', 161)), 'bio_too_long');
select pg_temp.expect_error($$update public.profiles set bio = 'x' where id = auth.uid()$$, 'permission denied');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$
declare e jsonb := public.get_profile_extras('streak_er');
begin
  assert not (e ? 'avatar_emoji'), e::text;
  assert e ->> 'goal_level' = 'N3' and e ->> 'goal_date' is not null, e::text;
  assert e ->> 'bio' = 'I want to pass N3 in December!', e::text;
  assert public.get_profile_extras('nobody_here') is null;
  raise notice 'OK goal and bio saved and shown';
end $$;
reset role;
-- answers for accuracy: 3 correct + 1 wrong at N5 kanji, 1 correct N3 vocabulary (normal quizzes),
-- plus a notebook practice answer that must not count
insert into public.quiz_sessions (id, user_id, mode, scope, category, question_count, seconds_per_question, status, completed_at)
values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000a1', 'standard', 'ALL', 'mixed', 5, 10, 'completed', now()),
       ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-0000000000a1', 'notebook', 'ALL', 'mixed', 1, 10, 'completed', now());
insert into public.quiz_answers (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, outcome)
select '00000000-0000-0000-0000-00000000c001', g, 'T-N5-1', case when g = 5 then 'N3' else 'N5' end,
       case when g = 5 then 'vocabulary' else 'kanji' end, 'reading', '学校', array['a','b','c','d'], 0,
       case when g = 4 then 'wrong' else 'correct' end
from generate_series(1, 5) g;
insert into public.quiz_answers (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, outcome)
values ('00000000-0000-0000-0000-00000000c002', 1, 'T-N5-1', 'N5', 'kanji', 'reading', '学校', array['a','b','c','d'], 0, 'correct');
set role authenticated;
do $$
declare e jsonb := public.get_profile_extras('streak_er');
begin
  assert (e -> 'levels' -> 'N5' ->> 'answered')::int = 4 and (e -> 'levels' -> 'N5' ->> 'correct')::int = 3, e::text;
  assert (e -> 'levels' -> 'N3' ->> 'correct')::int = 1, e::text;
  assert (e -> 'categories' -> 'kanji' ->> 'answered')::int = 4 and (e -> 'categories' -> 'vocabulary' ->> 'answered')::int = 1, e::text;
  raise notice 'OK accuracy per level and category (notebook practice not counted)';
end $$;
select pg_temp.as_user(null);
set role anon;
select pg_temp.expect_error($$select public.get_profile_extras('streak_er')$$, 'permission denied');
reset role;

-- =====================================================================
-- 0010: grammar test type, grammar seconds, time per question
-- =====================================================================
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000b9', 'gram@test.dev', '{"first_name":"Gram","last_name":"Mar"}', now());
insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers, explanation_en) values
  ('T-N4-G1', 'N4', 'grammar', 'blank', '雨が降っている（　）、試合は中止になりました。', 'ので', '{のに,ても,ながら}', E'雨が降っているので、試合は中止になりました。\n"Because it is raining, the match was cancelled."\n〜ので = because'),
  ('T-N4-G2', 'N4', 'grammar', 'blank', '音楽を聞き（　）、勉強します。', 'ながら', '{ので,のに,ても}', null),
  ('T-N4-K1', 'N4', 'kanji', 'reading', '運動', 'うんどう', '{うんど,うんとう,うんどお}', null);
update public.quiz_settings set question_count = 3, seconds_per_question = 10 where scope = 'N4';
do $$ begin
  assert (select grammar_seconds from public.quiz_settings where scope = 'N4') = 30, 'grammar seconds default 30';
  raise notice 'OK grammar category accepted, grammar seconds default 30';
end $$;
select pg_temp.expect_error($$insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers) values ('T-BAD', 'N4', 'grammer', 'blank', 'x', 'y', '{z}')$$, 'questions_category_check');
select pg_temp.expect_error($$insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers) values ('T-BAD', 'N4', 'grammar', 'order', 'x', 'y', '{z}')$$, 'questions_question_type_check');

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b9');
select pg_temp.expect_error($$select public.start_quiz('N4', 'grammer')$$, 'invalid_category');
reset role;  -- (run as the owner so the checks can look at the stored rows; the functions still act as the student)
do $$
declare sid uuid; v jsonb; r jsonb;
begin
  -- a grammar quiz: only grammar questions, 30 s each
  sid := public.start_quiz('N4', 'grammar');
  assert (select count(*) from public.quiz_answers where session_id = sid) = 2;
  assert not exists (select 1 from public.quiz_answers where session_id = sid and (category <> 'grammar' or seconds <> 30));
  assert (select seconds_per_question from public.quiz_sessions where id = sid) = 30;
  v := public.quiz_current(sid);
  assert (v -> 'question' ->> 'seconds')::int = 30, v::text;
  assert (v ->> 'remaining_ms')::int between 25000 and 30000, v::text;
  assert v::text not like '%correct_index%', 'no answer leaked';
  -- 20 s after showing: still in time for grammar (30 s)
  update public.quiz_answers set shown_at = now() - interval '20 seconds' where session_id = sid and position = 1;
  v := public.quiz_current(sid);
  assert v -> 'result' is null and (v ->> 'remaining_ms')::int between 5000 and 10500, v::text;
  r := public.quiz_submit(sid, 1, 'answer', (select correct_index from public.quiz_answers where session_id = sid and position = 1));
  assert r ->> 'outcome' = 'correct', r::text;
  assert (r ->> 'credit_change')::int > 0, 'grammar earns the normal N4 credits';
  -- 40 s after showing: too late
  perform public.quiz_current(sid);
  update public.quiz_answers set shown_at = now() - interval '40 seconds' where session_id = sid and position = 2;
  r := public.quiz_submit(sid, 2, 'answer', 0);
  assert r ->> 'outcome' = 'timeout', r::text;
  raise notice 'OK grammar quiz: 30 s per question checked on the server, normal credits';

  -- a mixed quiz: kanji keeps 10 s, grammar gets 30 s
  sid := public.start_quiz('N4', 'mixed');
  assert (select count(*) from public.quiz_answers where session_id = sid) = 3;
  assert not exists (select 1 from public.quiz_answers where session_id = sid and category <> 'grammar' and seconds <> 10);
  assert exists (select 1 from public.quiz_answers where session_id = sid and category = 'grammar');
  assert not exists (select 1 from public.quiz_answers where session_id = sid and category = 'grammar' and seconds <> 30);
  assert (select seconds_per_question from public.quiz_sessions where id = sid) = 10;
  -- a kanji/vocabulary question 20 s after showing is late; a grammar one is not
  update public.quiz_answers set shown_at = now() - interval '20 seconds' where session_id = sid;
  for v in select jsonb_build_object('pos', position, 'cat', category) from public.quiz_answers where session_id = sid order by position loop
    r := public.quiz_current(sid);
    if v ->> 'cat' <> 'grammar' then
      assert r -> 'result' ->> 'outcome' = 'timeout', r::text;
    else
      assert r -> 'result' is null, r::text;
      perform public.quiz_submit(sid, (v ->> 'pos')::int, 'answer', 0);
    end if;
  end loop;
  raise notice 'OK mixed quiz: kanji/vocabulary 10 s, grammar 30 s';
end $$;
-- quizzes started before this update (no time per question) still work
do $$
declare sid uuid; v jsonb;
begin
  sid := public.start_quiz('N4', 'kanji');
  update public.quiz_answers set seconds = null where session_id = sid;
  v := public.quiz_current(sid);
  assert (v ->> 'remaining_ms')::int between 8000 and 10000 and v -> 'question' -> 'seconds' = 'null'::jsonb, v::text;
  raise notice 'OK old quizzes fall back to the quiz time';
end $$;
-- My Page grammar numbers
set role authenticated;
do $$
declare e jsonb := public.get_profile_extras('gram_mar');
begin
  assert (e -> 'grammar' ->> 'quizzes')::int = 1, e::text;
  -- (the mixed quiz picks 3 of 4 questions at random, so count what was really answered)
  assert (e -> 'grammar' -> 'levels' -> 'N4' ->> 'answered')::int = (
    select count(*) from public.quiz_answers a join public.quiz_sessions s on s.id = a.session_id
    where s.user_id = auth.uid() and s.mode = 'standard' and a.category = 'grammar' and a.outcome is not null), e::text;
  assert (e -> 'grammar' -> 'levels' -> 'N4' ->> 'answered')::int >= 3 and (e -> 'grammar' -> 'levels' -> 'N4' ->> 'correct')::int >= 1, e::text;
  assert (e -> 'categories' -> 'grammar' ->> 'answered') = (e -> 'grammar' -> 'levels' -> 'N4' ->> 'answered'), e::text;
  raise notice 'OK grammar numbers for My Page';
end $$;
-- admin: grammar seconds can be changed (and left out)
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
do $$ begin
  perform public.admin_update_quiz_settings('[{"scope":"N4","question_count":3,"seconds_per_question":12,"grammar_seconds":45}]');
  assert (select grammar_seconds from public.quiz_settings where scope = 'N4') = 45;
  perform public.admin_update_quiz_settings('[{"scope":"N4","question_count":3,"seconds_per_question":12}]');
  assert (select grammar_seconds from public.quiz_settings where scope = 'N4') = 45, 'left out = unchanged';
  begin
    perform public.admin_update_quiz_settings('[{"scope":"N4","question_count":3,"seconds_per_question":12,"grammar_seconds":2}]');
    raise exception 'should fail';
  exception when check_violation then null;
  end;
  raise notice 'OK admin grammar seconds';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b9');
select pg_temp.expect_error($$select public.admin_update_quiz_settings('[]')$$, 'admin_only');
reset role;

-- =====================================================================
-- 0011: kanji "writing" type; every sentence question gets the sentence time
-- =====================================================================
insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers, explanation_en) values
  ('T-N4-W1', 'N4', 'kanji', 'writing', 'うんてん', '運転', '{運伝,運点,雲転}', '運転（うんてん）— driving'),
  ('T-N4-C1', 'N4', 'vocabulary', 'blank', 'この靴は（　）、もう履けない。', '古くて', '{若くて,高くて,早くて}', null);
select pg_temp.expect_error($$insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers) values ('T-BAD2', 'N4', 'kanji', 'spelling', 'x', 'y', '{z}')$$, 'questions_question_type_check');
update public.quiz_settings set question_count = 10 where scope = 'N4';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b9');
do $$
declare sid uuid; v jsonb;
begin
  -- vocabulary quiz: the sentence question gets the sentence time (45), the meaning question the normal time (12)
  sid := public.start_quiz('N4', 'vocabulary');
  assert (select seconds from public.quiz_answers where session_id = sid and question_id = 'T-N4-C1') = 45;
  assert (select seconds from public.quiz_answers where session_id = sid and question_id = 'NEW-1') = 12;
  assert (select seconds_per_question from public.quiz_sessions where id = sid) = 12;
  -- kanji quiz: the writing question is a normal (short) question
  sid := public.start_quiz('N4', 'kanji');
  assert (select seconds from public.quiz_answers where session_id = sid and question_id = 'T-N4-W1') = 12;
  v := public.quiz_current(sid);
  assert v::text not like '%correct_index%';
  -- grammar keeps its sentence time
  sid := public.start_quiz('N4', 'grammar');
  assert not exists (select 1 from public.quiz_answers where session_id = sid and seconds <> 45);
  update public.quiz_sessions set status = 'abandoned' where id = sid;
  raise notice 'OK writing type; sentence questions (grammar and vocabulary) get the sentence time';
end $$;

-- =====================================================================
-- 0012: roles list, popup announcements, daily bonus pop-up once a day
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'pop1@test.dev', '{"first_name":"Pop","last_name":"Student"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'pop2@test.dev', '{"first_name":"Pop","last_name":"Teacher"}');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c2';
create function pg_temp.login(p_id uuid, p_session text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'session_id', p_session)::text, false);
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
do $$ begin
  assert (select string_agg(key, ',' order by sort) from public.roles) = 'student,senior,teacher,subadmin,admin';
  begin
    update public.profiles set role = 'wizard' where id = '00000000-0000-0000-0000-0000000000c1';
    raise exception 'should fail';
  exception when foreign_key_violation then null;
  end;
  -- a role added later is accepted (and is what the admin screens will list)
  insert into public.roles (key, name) values ('moderator', 'Moderator');
  update public.profiles set role = 'moderator' where id = '00000000-0000-0000-0000-0000000000c1';
  update public.profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000000c1';
  raise notice 'OK roles list: profiles.role must be a listed role; new roles can be added';
end $$;

-- admin creates popups
select pg_temp.login('00000000-0000-0000-0000-0000000000ad', 'admin-1');
set role authenticated;
select pg_temp.expect_error($$select * from public.popup_announcements$$, 'permission denied');
select pg_temp.expect_error($$select public.admin_save_popup(null, '{"message":"  "}')$$, 'popup_message_required');
select pg_temp.expect_error($$select public.admin_save_popup(null, '{"message":"x","link_url":"javascript:alert(1)"}')$$, 'popup_invalid_link');
select pg_temp.expect_error($$select public.admin_save_popup(null, '{"message":"x","audience_roles":["wizard"]}')$$, 'popup_invalid_role');
select pg_temp.expect_error($$select public.admin_save_popup(null, '{"message":"x","display_type":"scheduled","starts_at":"2030-01-02T00:00:00Z","ends_at":"2030-01-01T00:00:00Z"}')$$, 'invalid_dates');
create temp table pop_ids (name text primary key, id uuid);
grant all on pop_ids to authenticated;
insert into pop_ids values
  ('all_once', public.admin_save_popup(null, '{"title":"Welcome","message":"Hello everyone","status":"published"}')),
  ('students_link', public.admin_save_popup(null, '{"message":"New questions!","link_url":"/jlpt","link_label":"Try now","audience_roles":["student"],"status":"published"}')),
  ('teachers', public.admin_save_popup(null, '{"message":"Teacher meeting","audience_roles":["teacher"],"status":"published"}')),
  ('every_login', public.admin_save_popup(null, json_build_object('message', 'Exam week', 'display_type', 'scheduled', 'frequency', 'every_login',
      'starts_at', now() - interval '1 hour', 'ends_at', now() + interval '1 day', 'status', 'published')::jsonb)),
  ('future', public.admin_save_popup(null, json_build_object('message', 'Later', 'display_type', 'scheduled',
      'starts_at', now() + interval '1 day', 'ends_at', now() + interval '2 days', 'status', 'published')::jsonb)),
  ('expired', public.admin_save_popup(null, json_build_object('message', 'Old', 'display_type', 'scheduled',
      'starts_at', now() - interval '2 days', 'ends_at', now() - interval '1 day', 'status', 'published')::jsonb)),
  ('draft', public.admin_save_popup(null, '{"message":"Not yet"}')),
  ('link_no_label', public.admin_save_popup(null, '{"message":"No link","link_label":"ignored","status":"published","audience_roles":["admin"]}'));
do $$
declare l jsonb := public.admin_list_popups();
begin
  assert jsonb_array_length(l) = 8;
  assert (select x ->> 'state' from jsonb_array_elements(l) x where x ->> 'id' = (select id::text from pop_ids where name = 'future')) = 'scheduled';
  assert (select x ->> 'state' from jsonb_array_elements(l) x where x ->> 'id' = (select id::text from pop_ids where name = 'expired')) = 'expired';
  assert (select x ->> 'state' from jsonb_array_elements(l) x where x ->> 'id' = (select id::text from pop_ids where name = 'draft')) = 'draft';
  assert (select x ->> 'state' from jsonb_array_elements(l) x where x ->> 'id' = (select id::text from pop_ids where name = 'all_once')) = 'active';
  -- no link → no button text stored; until_closed → no dates, frequency once
  assert (select link_label is null from public.admin_list_popups() a, jsonb_to_recordset(a) as r(id uuid, link_label text) where r.id = (select id from pop_ids where name = 'link_no_label'));
  raise notice 'OK admin creates popups (checked: message, link, roles, dates) and sees draft/scheduled/active/expired';
end $$;

-- a student: sees "everyone" + "students" + "every login" (not teachers', future, expired, draft)
select pg_temp.login('00000000-0000-0000-0000-0000000000c1', 'phone-1');
do $$
declare got text;
begin
  select string_agg(coalesce(title, message), ' | ' order by coalesce(title, message)) into got from public.my_popups();
  assert got = 'Exam week | New questions! | Welcome', got;
  assert (select link_url || ' ' || link_label from public.my_popups() where message = 'New questions!') = '/jlpt Try now';
  perform public.popup_mark((select id from pop_ids where name = 'all_once'), 'shown');
  perform public.popup_mark((select id from pop_ids where name = 'all_once'), 'shown');   -- page reload: no duplicate
  perform public.popup_mark((select id from pop_ids where name = 'all_once'), 'closed');
  perform public.popup_mark((select id from pop_ids where name = 'students_link'), 'clicked');
  perform public.popup_mark((select id from pop_ids where name = 'every_login'), 'closed');
  assert not exists (select 1 from public.my_popups()), 'all closed for this login';
  perform pg_temp.expect_error(format('select public.popup_mark(%L, %L)', (select id from pop_ids where name = 'draft'), 'shown'), 'popup_not_found');
  perform pg_temp.expect_error(format('select public.popup_mark(%L, %L)', (select id from pop_ids where name = 'all_once'), 'opened'), 'invalid_event');
  raise notice 'OK student sees only popups for students/everyone, live now; closing, link clicks and reloads recorded once';
end $$;
-- the same student logs in again (new session) or on another phone: only the "every login" popup returns
select pg_temp.login('00000000-0000-0000-0000-0000000000c1', 'laptop-2');
do $$ begin
  assert (select string_agg(message, ',') from public.my_popups()) = 'Exam week';
  raise notice 'OK new login: closed "once" popups stay closed, the "every login" popup shows again';
end $$;
-- the teacher sees the teacher popup, not the students' one
select pg_temp.login('00000000-0000-0000-0000-0000000000c2', 't-1');
do $$
declare got text;
begin
  select string_agg(message, ' | ' order by message) into got from public.my_popups();
  assert got = 'Exam week | Hello everyone | Teacher meeting', got;
  -- marking a popup not meant for you records nothing
  perform public.popup_mark((select id from pop_ids where name = 'students_link'), 'closed');
  raise notice 'OK teacher gets teacher + everyone popups only';
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.popup_receipts where user_id = '00000000-0000-0000-0000-0000000000c2'
                     and announcement_id = (select id from pop_ids where name = 'students_link')), 'nothing recorded for a popup not meant for the teacher';
end $$;
set role authenticated;
select pg_temp.expect_error($$select * from public.my_popups('student')$$, 'admin_only');
select pg_temp.expect_error($$select public.admin_list_popups()$$, 'admin_only');
select pg_temp.expect_error($$select public.admin_save_popup(null, '{"message":"hi"}')$$, 'admin_only');

-- admin: View As preview of popups, numbers, on/off, edit, delete
select pg_temp.login('00000000-0000-0000-0000-0000000000ad', 'admin-1');
do $$
declare l jsonb; s jsonb;
begin
  assert (select string_agg(message, ' | ' order by message) from public.my_popups('student')) = 'Exam week | Hello everyone | New questions!';
  assert (select string_agg(message, ' | ' order by message) from public.my_popups('teacher')) = 'Exam week | Hello everyone | Teacher meeting';
  assert (select count(*) from public.my_popups('moderator')) = 2, 'a future role: everyone + every-login popups';
  perform pg_temp.expect_error($q$select * from public.my_popups('wizard')$q$, 'popup_invalid_role');
  l := public.admin_list_popups();
  select x into s from jsonb_array_elements(l) x where x ->> 'id' = (select id::text from pop_ids where name = 'all_once');
  assert (s ->> 'reached')::int = 1 and (s ->> 'closed')::int = 1 and (s ->> 'times_shown')::int = 1, s::text;
  select x into s from jsonb_array_elements(l) x where x ->> 'id' = (select id::text from pop_ids where name = 'students_link');
  assert (s ->> 'clicked')::int = 1 and (s ->> 'closed')::int = 1, s::text;
  assert (s ->> 'audience_size')::int = (select count(*) from public.profiles where role = 'student' and status = 'active'), s::text;
  select x into s from jsonb_array_elements(l) x where x ->> 'id' = (select id::text from pop_ids where name = 'every_login');
  assert (s ->> 'times_shown')::int = 1, 'student closed it in one login so far';
  -- turn off: nobody sees it; on again: it is back
  perform public.admin_set_popup_status((select id from pop_ids where name = 'teachers'), 'off');
  assert not exists (select 1 from public.my_popups('teacher') where message = 'Teacher meeting');
  perform public.admin_set_popup_status((select id from pop_ids where name = 'teachers'), 'published');
  assert exists (select 1 from public.my_popups('teacher') where message = 'Teacher meeting');
  -- edit keeps the records; changing to "everyone" makes the students see it too
  perform public.admin_save_popup((select id from pop_ids where name = 'teachers'), '{"message":"Teacher meeting","status":"published"}');
  assert exists (select 1 from public.my_popups('student') where message = 'Teacher meeting');
  perform public.admin_delete_popup((select id from pop_ids where name = 'expired'));
  assert jsonb_array_length(public.admin_list_popups()) = 7;
  perform pg_temp.expect_error(format('select public.admin_delete_popup(%L)', (select id from pop_ids where name = 'expired')), 'popup_not_found');
  assert exists (select 1 from public.admin_logs where action = 'save_popup') and exists (select 1 from public.admin_logs where action = 'delete_popup');
  raise notice 'OK admin: View As popups per role (incl. a new role), reached/closed/clicked numbers, on/off, edit, delete, log';
end $$;
-- deleting a popup removes its records
reset role;
do $$ begin
  assert not exists (select 1 from public.popup_receipts r where not exists (select 1 from public.popup_announcements a where a.id = r.announcement_id));
end $$;

-- daily bonus pop-up: shown once per day, even on two devices
update public.platform_settings set daily_login_bonus = 5 where id;
select pg_temp.login('00000000-0000-0000-0000-0000000000c1', 'phone-1');
set role authenticated;
do $$
declare a int; b int;
begin
  a := public.claim_daily_bonus();
  b := public.claim_daily_bonus();      -- second device / second login the same day
  assert a = 5 and b = 0, format('bonus given once: %s %s', a, b);
  assert (public.my_summary() ->> 'daily_bonus_today')::int = 5;
  assert (public.my_summary() ->> 'daily_bonus_unseen')::int = 5, 'not shown yet';
  assert public.mark_daily_bonus_seen() = true, 'first device shows it';
  assert public.mark_daily_bonus_seen() = false, 'second device / next login does not';
  assert (public.my_summary() ->> 'daily_bonus_unseen')::int = 0;
  assert (public.my_summary() ->> 'daily_bonus_today')::int = 5, 'the bonus itself is unchanged';
  raise notice 'OK daily bonus: given once a day, pop-up shown once a day across devices';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.credit_transactions where kind = 'daily_login' and user_id = '00000000-0000-0000-0000-0000000000c1') = 1;
  -- the next Japan day: available again
  update public.daily_activity set day = day - 1 where user_id = '00000000-0000-0000-0000-0000000000c1';
  update public.credit_transactions set idempotency_key = replace(idempotency_key, public.tokyo_today()::text, (public.tokyo_today() - 1)::text)
  where user_id = '00000000-0000-0000-0000-0000000000c1' and kind = 'daily_login';
end $$;
select pg_temp.login('00000000-0000-0000-0000-0000000000c1', 'phone-1');
set role authenticated;
do $$ begin
  assert public.claim_daily_bonus() = 5, 'new day, new bonus';
  assert (public.my_summary() ->> 'daily_bonus_unseen')::int = 5;
  assert public.mark_daily_bonus_seen();
  raise notice 'OK daily bonus: next day it comes back once';
end $$;
reset role;

-- =====================================================================
-- 0013: flashcards (vocabulary and kanji), spaced repetition, streak
-- =====================================================================
reset role;
insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers, explanation_en, is_active) values
  ('FC-K1', 'N3', 'kanji', 'reading', '状況', 'じょうきょう', '{じょきょう,じょうけい,しょうきょう}', '状況（じょうきょう）— situation', true),
  ('FC-W1', 'N3', 'kanji', 'writing', 'じょうきょう', '状況', '{状兄,伏況,状祝}', '状況（じょうきょう）— situation', true),
  ('FC-K2', 'N3', 'kanji', 'reading', '環境', 'かんきょう', '{かんけい,かんきゅう,がんきょう}', '環境（かんきょう）— environment', true),
  ('FC-V1', 'N3', 'vocabulary', 'meaning', '曖昧', 'vague', '{clear,strict,early}', '曖昧（あいまい）— vague', true),
  ('FC-C1', 'N3', 'vocabulary', 'blank', '返事が（　）で、分かりません。', '曖昧', '{派手,地味,平気}', E'返事が曖昧で、分かりません。\n“The reply is vague, so I don''t know.”\n曖昧（あいまい）— vague', true),
  ('FC-C2', 'N3', 'vocabulary', 'blank', '朝まで（　）眠りました。', 'ぐっすり', '{ぴったり,はっきり,にっこり}', E'朝までぐっすり眠りました。\n“I slept soundly until morning.”\nぐっすり — (sleep) soundly', true),
  ('FC-V2', 'N3', 'vocabulary', 'meaning', '退屈', 'boring', '{fun,busy,quiet}', '退屈（たいくつ）— boring', true),
  ('FC-OFF', 'N3', 'vocabulary', 'meaning', '昔', 'old days', '{future,now,today}', '昔（むかし）— the old days', false),
  ('FC-G1', 'N3', 'grammar', 'blank', 'x（　）', 'a', '{b,c,d}', E'x\n“x”\n〜ので — because', true);
do $$ begin
  assert (select count(*) from public.flashcard_cards where level = 'N3' and key like '%:N3:%' and key not like '%T-%') >= 4;
  assert (select array_to_string(array[word, reading, meaning, array_length(question_ids, 1)::text], '|') from public.flashcard_cards where key = 'kanji:N3:状況') = '状況|じょうきょう|situation|2', 'reading + writing questions = one card';
  assert (select example_jp || ' / ' || example_en from public.flashcard_cards where key = 'vocabulary:N3:曖昧') = '返事が曖昧で、分かりません。 / The reply is vague, so I don''t know.', 'example from the sentence question';
  assert (select reading is null and meaning = '(sleep) soundly' from public.flashcard_cards where key = 'vocabulary:N3:ぐっすり'), 'kana word: no reading';
  assert not exists (select 1 from public.flashcard_cards where key = 'vocabulary:N3:昔'), 'inactive questions are not cards';
  assert not exists (select 1 from public.flashcard_cards where deck not in ('kanji', 'vocabulary')), 'no grammar cards yet';
  raise notice 'OK flashcards are made from the question bank (one card per word, example sentences, no grammar, only active questions)';
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'fc1@test.dev', '{"first_name":"Flash","last_name":"Card"}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
set role authenticated;
select pg_temp.expect_error($$select * from public.flashcard_progress$$, 'permission denied');
select pg_temp.expect_error($$select * from public.flashcard_cards$$, 'permission denied');
select pg_temp.expect_error($$select * from public.my_flashcards('N9', 'vocabulary')$$, 'invalid_request');
select pg_temp.expect_error($$select public.flashcard_answer('vocabulary:N3:存在しない', true)$$, 'flashcard_not_found');
select pg_temp.expect_error($$select public.flashcard_answer('grammar:N3:x', true)$$, 'invalid_request');
do $$
declare got text; r jsonb;
begin
  -- a first session: new cards in question-bank order, at most p_new
  select string_agg(word || ':' || state, ',' order by word) into got from public.my_flashcards('N3', 'vocabulary');
  assert got like '%曖昧:new%' and got like '%ぐっすり:new%' and got like '%退屈:new%', got;
  assert (select count(*) from public.my_flashcards('N3', 'vocabulary', 'study', 20, 2)) = 2, 'p_new limits new cards';
  -- "I know it": back tomorrow (box 1); "Review again": due now (box 0)
  r := public.flashcard_answer('vocabulary:N3:曖昧', true);
  assert (r ->> 'box')::int = 1 and (r ->> 'due_at')::timestamptz between now() + interval '23 hours' and now() + interval '25 hours', r::text;
  r := public.flashcard_answer('vocabulary:N3:退屈', false);
  assert (r ->> 'box')::int = 0 and (r ->> 'due_at')::timestamptz <= now(), r::text;
  select string_agg(word || ':' || state, ',' order by state, word) into got from public.my_flashcards('N3', 'vocabulary');
  assert got = 'ぐっすり:new,退屈:review', got;
  raise notice 'OK flashcard session: new cards, "I know it" comes back tomorrow, "Review again" right away';
end $$;
-- spacing: 1, 3, 7, 14, 30 days
do $$
declare d text := '';
begin
  for i in 1..6 loop
    d := d || round(extract(epoch from ((public.flashcard_answer('kanji:N3:環境', true) ->> 'due_at')::timestamptz - now())) / 86400) || ',';
  end loop;
  assert d = '1,3,7,14,30,30,', d;
  assert (select (public.flashcard_answer('kanji:N3:環境', false) ->> 'box')::int) = 0, 'forgotten: back to the start';
  raise notice 'OK spacing 1 → 3 → 7 → 14 → 30 days; forgetting starts again';
end $$;
-- difficult pile: wrong twice and not mastered
do $$
declare got text;
begin
  perform public.flashcard_answer('vocabulary:N3:退屈', false);  -- second "again"
  select string_agg(word, ',') into got from public.my_flashcards('N3', 'vocabulary', 'difficult');
  assert got = '退屈', coalesce(got, '(none)');
  raise notice 'OK difficult pile';
end $$;
-- a quiz mistake brings the card back first ("missed"), until it is reviewed again
reset role;
do $$
declare sid uuid := gen_random_uuid();
begin
  insert into public.quiz_sessions (id, user_id, scope, category, question_count, seconds_per_question, status, correct_count, wrong_count, completed_at)
  values (sid, '00000000-0000-0000-0000-0000000000d1', 'N3', 'kanji', 1, 15, 'completed', 0, 1, now());
  insert into public.quiz_answers (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, outcome, answered_at)
  values (sid, 1, 'FC-W1', 'N3', 'kanji', 'writing', 'じょうきょう', '{状況,状兄}', 0, 'wrong', now());
end $$;
set role authenticated;
do $$
declare got text; s jsonb; credits int;
begin
  select word || ':' || state into got from public.my_flashcards('N3', 'kanji') limit 1;
  assert got = '状況:missed', got;
  s := (select x from jsonb_array_elements(public.my_flashcard_summary() -> 'decks') x where x ->> 'level' = 'N3' and x ->> 'deck' = 'kanji');
  assert (s ->> 'missed')::int = 1 and (s ->> 'total')::int >= 2, s::text;
  perform public.flashcard_answer('kanji:N3:状況', true);
  assert not exists (select 1 from public.my_flashcards('N3', 'kanji') where state = 'missed'), 'reviewed: no longer missed';
  s := (select x from jsonb_array_elements(public.my_flashcard_summary() -> 'decks') x where x ->> 'level' = 'N3' and x ->> 'deck' = 'vocabulary');
  assert (s ->> 'difficult')::int = 1 and (s ->> 'new')::int >= 1 and (s ->> 'due')::int = 1, s::text;
  raise notice 'OK quiz mistakes come back first as "missed"; the overview counts total / new / due / difficult / missed';
end $$;
-- the 🔥 streak: a day with 10+ cards counts; no credits for flashcards
reset role;
do $$
declare a jsonb;
begin
  delete from public.quiz_sessions where user_id = '00000000-0000-0000-0000-0000000000d1';
  update public.flashcard_days set cards = 9 where user_id = '00000000-0000-0000-0000-0000000000d1';
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000000d1')::text, false);
  a := public.get_profile_activity((select username from public.profiles where id = '00000000-0000-0000-0000-0000000000d1'));
  assert (a ->> 'study_days')::int = 0 and not (a ->> 'studied_today')::boolean, '9 cards: not a study day ' || a::text;
  insert into public.flashcard_days (user_id, day, cards) values ('00000000-0000-0000-0000-0000000000d1', public.tokyo_today() - 1, 12);
  update public.flashcard_days set cards = 10 where user_id = '00000000-0000-0000-0000-0000000000d1' and day = public.tokyo_today();
  a := public.get_profile_activity((select username from public.profiles where id = '00000000-0000-0000-0000-0000000000d1'));
  assert (a ->> 'study_days')::int = 2 and (a ->> 'current_streak')::int = 2 and (a ->> 'studied_today')::boolean, a::text;
  assert not exists (select 1 from public.credit_transactions where user_id = '00000000-0000-0000-0000-0000000000d1' and kind <> 'daily_login'), 'no credits for flashcards';
  raise notice 'OK 10+ flashcards in a day count for the streak (9 do not); no credits';
end $$;

-- =====================================================================
-- 0014: "You won a badge!" pop-up (badge_awards, claim_badges)
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'badge1@test.dev', '{"first_name":"New","last_name":"Badger"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'badge2@test.dev', '{"first_name":"Old","last_name":"Badger"}');
-- e2 stands for an account that existed before the migration
insert into public.badge_awards (user_id, badge_id) values ('00000000-0000-0000-0000-0000000000e2', '_baseline');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.expect_error($$select * from public.badge_awards$$, 'permission denied');
select pg_temp.expect_error($$insert into public.badge_awards (user_id, badge_id) values ('00000000-0000-0000-0000-0000000000e1', 'quiz-1')$$, 'permission denied');
select pg_temp.expect_error($$select public.claim_badges(array['Quiz-1'])$$, 'invalid_request');
select pg_temp.expect_error($$select public.claim_badges(array['quiz-1; drop table x'])$$, 'invalid_request');
select pg_temp.expect_error($$select public.claim_badges(array['_baseline'])$$, 'invalid_request');
select pg_temp.expect_error($$select public.claim_badges(null)$$, 'invalid_request');
select pg_temp.expect_error($$select public.claim_badges(array(select 'quiz-' || g from generate_series(1, 201) g))$$, 'invalid_request');
do $$
begin
  assert public.claim_badges('{}') = '{}'::text[], 'nothing earned yet';
  assert public.claim_badges(array['quiz-1', 'star-N5', 'quiz-1']) = array['quiz-1', 'star-N5'], 'new badges come back once (sorted, no duplicates)';
  assert public.claim_badges(array['quiz-1', 'star-N5']) = '{}'::text[], 'already congratulated: no second pop-up';
  assert public.claim_badges(array['quiz-1', 'star-N5', 'streak-3']) = array['streak-3'], 'only the newly won badge';
  assert public.claim_badges(array['quiz-1']) = '{}'::text[], 'a badge lost (e.g. accuracy dropped) and won again: no repeat';
  raise notice 'OK new badges are returned once per account; repeats and duplicates are not';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
do $$
begin
  assert public.claim_badges(array['quiz-1', 'quiz-10', 'perfect-1']) = '{}'::text[], 'existing account: old badges recorded silently';
  assert public.claim_badges(array['quiz-1', 'quiz-10', 'perfect-1', 'q-100']) = array['q-100'], 'after that, new badges get a pop-up';
  raise notice 'OK accounts from before this feature: first check is silent, later badges get the pop-up';
end $$;
reset role;
do $$
begin
  assert (select string_agg(badge_id, ',' order by badge_id) from public.badge_awards where user_id = '00000000-0000-0000-0000-0000000000e1') = 'quiz-1,star-N5,streak-3', 'stored per account';
  assert not exists (select 1 from public.badge_awards where badge_id = '_baseline' and user_id = '00000000-0000-0000-0000-0000000000e2'), 'baseline mark removed';
  assert (select count(*) from public.badge_awards where user_id = '00000000-0000-0000-0000-0000000000e2') = 4, 'other account separate';
  assert (select earned_at > now() - interval '1 minute' from public.badge_awards where user_id = '00000000-0000-0000-0000-0000000000e1' and badge_id = 'quiz-1'), 'date won';
  raise notice 'OK badges are stored per account with the date they were won';
end $$;

-- =====================================================================
-- 0015: dashboards for admins, teachers and other staff roles
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001a0', 'dash-admin@test.dev', '{"first_name":"Dash","last_name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000001a1', 'dash-t1@test.dev', '{"first_name":"Dash","last_name":"Teacher"}'),
  ('00000000-0000-0000-0000-0000000001a2', 'dash-t2@test.dev', '{"first_name":"Other","last_name":"Teacher"}'),
  ('00000000-0000-0000-0000-0000000001a3', 'dash-s1@test.dev', '{"first_name":"Dash","last_name":"One"}'),
  ('00000000-0000-0000-0000-0000000001a4', 'dash-s2@test.dev', '{"first_name":"Dash","last_name":"Two"}'),
  ('00000000-0000-0000-0000-0000000001a5', 'dash-s3@test.dev', '{"first_name":"Dash","last_name":"Three"}'),
  ('00000000-0000-0000-0000-0000000001a6', 'dash-mod@test.dev', '{"first_name":"Dash","last_name":"Mod"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000001a0';
update public.profiles set role = 'teacher' where id in ('00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-0000000001a2');
update public.profiles set country_code = 'NP', goal_level = 'N4' where id = '00000000-0000-0000-0000-0000000001a3';
insert into public.classes (id, teacher_id, name, code) values
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000001a1', 'Class One', 'DASHAA'),
  ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-0000000001a2', 'Class Two', 'DASHBB');
insert into public.class_members (class_id, student_id) values
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000001a3'),
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000001a4'),
  ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-0000000001a5');
insert into public.daily_activity (user_id, day) values
  ('00000000-0000-0000-0000-0000000001a3', public.tokyo_today()),
  ('00000000-0000-0000-0000-0000000001a5', public.tokyo_today()),
  ('00000000-0000-0000-0000-0000000001a4', public.tokyo_today() - 9);
insert into public.quiz_sessions (id, user_id, scope, category, question_count, seconds_per_question, status, correct_count, wrong_count, completed_at) values
  ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-0000000001a3', 'N3', 'kanji', 2, 15, 'completed', 1, 1, now()),
  ('00000000-0000-0000-0000-00000000d002', '00000000-0000-0000-0000-0000000001a5', 'N3', 'kanji', 1, 15, 'completed', 1, 0, now());
insert into public.quiz_answers (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, outcome, answered_at) values
  ('00000000-0000-0000-0000-00000000d001', 1, 'FC-K1', 'N3', 'kanji', 'reading', '状況', '{a,b}', 0, 'correct', now()),
  ('00000000-0000-0000-0000-00000000d001', 2, 'FC-K2', 'N3', 'kanji', 'reading', '環境', '{a,b}', 0, 'wrong', now()),
  ('00000000-0000-0000-0000-00000000d002', 1, 'FC-K1', 'N3', 'kanji', 'reading', '状況', '{a,b}', 0, 'correct', now());
insert into public.flashcard_days (user_id, day, cards) values ('00000000-0000-0000-0000-0000000001a3', public.tokyo_today(), 12);
insert into public.badge_awards (user_id, badge_id, silent) values
  ('00000000-0000-0000-0000-0000000001a3', 'quiz-1', false),
  ('00000000-0000-0000-0000-0000000001a5', 'quiz-1', false),
  ('00000000-0000-0000-0000-0000000001a4', 'quiz-10', true);
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason) values
  ('00000000-0000-0000-0000-0000000001a3', 7, 7, 'quiz_correct', 'test');

-- a student never gets this dashboard; bad input is refused
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a3');
set role authenticated;
select pg_temp.expect_error($$select public.staff_dashboard(1)$$, 'not_allowed');
select pg_temp.expect_error($$select public.admin_dashboard_settings()$$, 'admin_only');
select pg_temp.expect_error($$select * from public.role_dashboard_widgets$$, 'permission denied');

-- a teacher: the teacher boxes, counted only from their own class
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a1');
select pg_temp.expect_error($$select public.staff_dashboard(5)$$, 'invalid_request');
select pg_temp.expect_error($$select public.staff_dashboard(1, 'admin')$$, 'admin_only');
select pg_temp.expect_error($$select public.admin_set_dashboard_widgets('{"teacher": ["numbers"]}')$$, 'admin_only');
do $$
declare d jsonb := public.staff_dashboard(1);
begin
  assert d -> 'widgets' = '["numbers","online","live","people","accuracy","comeback","countries","top","attention"]'::jsonb, (d -> 'widgets')::text;
  assert d ->> 'scope' = 'classes' and (d ->> 'classes')::int = 1 and d ->> 'role' = 'teacher', 'teacher scope';
  assert (d #>> '{numbers,students,v}')::int = 2, 'two students in the class';
  assert (d #>> '{numbers,active,v}')::int = 1 and (d #>> '{numbers,quizzes,v}')::int = 1, 'only their students: ' || (d -> 'numbers')::text;
  assert (d #>> '{numbers,answers,v}')::int = 2 and (d #>> '{numbers,accuracy,v}')::numeric = 50 and (d #>> '{numbers,cards,v}')::int = 12, (d -> 'numbers')::text;
  assert (d #>> '{numbers,badges,v}')::int = 1, 'silent badges are not counted';
  assert jsonb_array_length(d #> '{numbers,active,s}') = 14, 'two-week trend line for "today"';
  assert not exists (select 1 from jsonb_array_elements(d -> 'live') e where e ->> 'username' not in (
    select username from public.profiles where id in ('00000000-0000-0000-0000-0000000001a3', '00000000-0000-0000-0000-0000000001a4'))), 'live: only their students';
  assert exists (select 1 from jsonb_array_elements(d -> 'live') e where e ->> 'kind' = 'quiz' and e ->> 'role' = 'student' and e ->> 'role_name' = 'Student'), 'live with role';
  assert (d #>> '{attention,inactive}')::int = 1 and d #> '{attention,suspended}' = 'null'::jsonb and d #> '{attention,popups}' = 'null'::jsonb, (d -> 'attention')::text;
  assert not (d ? 'credits') and not (d ? 'adminlog') and not (d ? 'bank'), 'no admin-only boxes';
  assert (select (e ->> 'credits')::int from jsonb_array_elements(d -> 'top') e limit 1) = 7, 'top: credits earned';
  assert (select (c ->> 'n')::int from jsonb_array_elements(d #> '{countries,top}') c where c ->> 'code' = 'NP') = 1, 'countries';
  assert (d #>> '{comeback,s3}') is not null and jsonb_array_length(d #> '{comeback,next_day}') = 2, 'come back + streaks';
  raise notice 'OK a teacher sees the teacher boxes, counted only from their own classes, with roles next to usernames';
end $$;

-- "See all" page of Live activity (teacher: own class only)
select pg_temp.expect_error($$select public.staff_activity(5)$$, 'invalid_request');
select pg_temp.expect_error($$select public.staff_activity(7, 'nope')$$, 'invalid_request');
select pg_temp.expect_error($$select public._staff_live('00000000-0000-0000-0000-0000000001a1', true, '{}', now() - interval '1 day', null, null, 10)$$, 'permission denied');
do $$
declare a jsonb := public.staff_activity(7);
begin
  assert jsonb_array_length(a -> 'items') >= 3 and not (a ->> 'has_more')::boolean and a ->> 'scope' = 'classes', a::text;
  assert not exists (select 1 from jsonb_array_elements(a -> 'items') e where e ->> 'username' not in (
    select username from public.profiles where id in ('00000000-0000-0000-0000-0000000001a3', '00000000-0000-0000-0000-0000000001a4'))), 'only their students';
  assert (select string_agg(distinct e ->> 'kind', ',') from jsonb_array_elements(public.staff_activity(7, 'quiz') -> 'items') e) = 'quiz', 'one kind';
  assert exists (select 1 from jsonb_array_elements(public.staff_activity(7, 'joined') -> 'items') e where e ->> 'kind' = 'joined_class'), 'class joins';
  assert jsonb_array_length(public.staff_activity(7, null, (a -> 'items' -> 0 ->> 'at')::timestamptz) -> 'items') = jsonb_array_length(a -> 'items') - 1, 'older than the first one';
  raise notice 'OK "See all" activity: newest first, kinds, older pages, only the teacher''s own students';
end $$;
reset role;
insert into public.role_dashboard_widgets (role_key, widget, enabled) values ('teacher', 'live', false)
  on conflict (role_key, widget) do update set enabled = false;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a1');
set role authenticated;
select pg_temp.expect_error($$select public.staff_activity(7)$$, 'not_allowed');
reset role;
delete from public.role_dashboard_widgets where role_key = 'teacher';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a3');
select pg_temp.expect_error($$select public.staff_activity(7)$$, 'not_allowed');

-- the admin: every box, everyone
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a0');
do $$
declare d jsonb := public.staff_dashboard(7);
begin
  assert jsonb_array_length(d -> 'widgets') = 12 and d ->> 'scope' = 'all', (d -> 'widgets')::text;
  assert (d #>> '{numbers,quizzes,v}')::int >= 2 and (d #>> '{numbers,active,v}')::int >= 2, 'everyone';
  assert d ? 'credits' and d ? 'adminlog' and d ? 'bank' and (d #>> '{attention,suspended}') is not null, 'admin-only boxes';
  assert (d #>> '{credits,earned}')::int >= 7, 'credits earned';
  assert jsonb_array_length(d #> '{numbers,active,s}') = 7, 'one point per day';
  d := public.staff_dashboard(1, 'teacher');
  assert d ->> 'role' = 'teacher' and (d ->> 'preview')::boolean and (d #>> '{numbers,students,v}')::int = 0 and not (d ? 'credits'),
    'View As teacher: teacher boxes, the admin''s own (empty) classes';
  raise notice 'OK the admin sees every box and everyone; View As shows the teacher boxes';
end $$;

-- Admin → Dashboard settings
select pg_temp.expect_error($$select public.admin_set_dashboard_widgets('{"teacher": ["credits"]}')$$, 'admin_only_widget');
select pg_temp.expect_error($$select public.admin_set_dashboard_widgets('{"student": []}')$$, 'invalid_role');
select pg_temp.expect_error($$select public.admin_set_dashboard_widgets('{"teacher": ["nope"]}')$$, 'invalid_request');
select pg_temp.expect_error($$select public.admin_set_dashboard_widgets('["teacher"]')$$, 'invalid_request');
reset role;
insert into public.roles (key, name, description, sort) values ('moderator', 'Moderator', 'test role', 40) on conflict do nothing;
update public.profiles set role = 'moderator' where id = '00000000-0000-0000-0000-0000000001a6';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a0');
set role authenticated;
do $$
declare s jsonb := public.admin_dashboard_settings();
begin
  assert not exists (select 1 from jsonb_array_elements(s -> 'roles') r where r ->> 'key' = 'student'), 'no student column';
  assert (select r -> 'enabled' from jsonb_array_elements(s -> 'roles') r where r ->> 'key' = 'moderator') = '[]'::jsonb, 'a new role starts with nothing';
  assert (select count(*) from jsonb_array_elements(s -> 'widgets') w where (w ->> 'admin_only')::boolean) = 2, 'two admin-only boxes';
  perform public.admin_set_dashboard_widgets('{"teacher": ["numbers", "live"], "moderator": ["numbers"]}');
  assert exists (select 1 from public.admin_logs l where l.action = 'dashboard_settings'), 'logged';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a1');
do $$
declare d jsonb := public.staff_dashboard(1);
begin
  assert d -> 'widgets' = '["numbers","live"]'::jsonb and not (d ? 'accuracy'), 'saved choice: ' || (d -> 'widgets')::text;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a6');
do $$
declare d jsonb := public.staff_dashboard(1);
begin
  assert d -> 'widgets' = '["numbers"]'::jsonb and (d #>> '{numbers,students,v}')::int = 0 and (d #>> '{numbers,quizzes,v}')::int = 0,
    'a new role sees only its ticked boxes, and no students without classes: ' || d::text;
  raise notice 'OK Admin → Dashboard settings: per-role checkboxes saved and logged; admin-only boxes locked; new roles start empty and see no one';
end $$;

-- badges recorded silently (accounts from before 0014) are marked
reset role;
do $$ begin
  assert (select string_agg(badge_id || ':' || silent, ',' order by badge_id) from public.badge_awards
          where user_id = '00000000-0000-0000-0000-0000000000e2') = 'perfect-1:true,q-100:false,quiz-1:true,quiz-10:true', 'silent baseline';
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000001a0')::text, false);
  assert (public.staff_dashboard(7) #>> '{numbers,badges,v}')::int = (
    select count(*) from public.badge_awards b where not b.silent and b.badge_id <> '_baseline'
      and b.earned_at >= ((public.tokyo_today() - 6)::timestamp at time zone 'Asia/Tokyo')), 'badges won = not silent';
  raise notice 'OK badges recorded silently are marked and left out of "badges won"';
end $$;

-- =====================================================================
-- 0016: dashboards — Online now, People (tabs + search), opt-out respected
-- =====================================================================
reset role;
delete from public.role_dashboard_widgets where role_key = 'teacher';  -- back to the defaults
-- 1a3 opts out of "Show me in Live Activity"; 1a4 and 1a5 are online
update public.profiles set show_in_community = false where id = '00000000-0000-0000-0000-0000000001a3';
update public.profiles set first_name = 'Sakura' where id = '00000000-0000-0000-0000-0000000001a4';
insert into public.user_presence (user_id, last_seen_at) values
  ('00000000-0000-0000-0000-0000000001a4', now() - interval '1 minute'),
  ('00000000-0000-0000-0000-0000000001a5', now() - interval '2 minutes'),
  ('00000000-0000-0000-0000-0000000001a3', now() - interval '3 minutes'),
  ('00000000-0000-0000-0000-0000000001a2', now() - interval '20 minutes')
on conflict (user_id) do update set last_seen_at = excluded.last_seen_at;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a4');
set role authenticated;
select pg_temp.expect_error($$select * from public.user_presence$$, 'permission denied');
select pg_temp.expect_error($$select public.staff_people()$$, 'not_allowed');
do $$
declare before timestamptz;
begin
  perform public.touch_presence();
  raise notice 'OK touch_presence';
end $$;

-- teacher 1a1: their class (1a3 opted out + online, 1a4 online); not 1a5 (other class)
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a1');
select pg_temp.expect_error($$select public.staff_people('All')$$, 'invalid_request');
select pg_temp.expect_error($$select public.staff_people('all', repeat('x', 61))$$, 'invalid_request');
do $$
declare d jsonb := public.staff_dashboard(1); p jsonb;
begin
  assert d -> 'widgets' = '["numbers","online","live","people","accuracy","comeback","countries","top","attention"]'::jsonb, (d -> 'widgets')::text;
  assert not (d ? 'questions') and not (d ? 'goals') and not (d ? 'charts'), 'three boxes removed';
  assert (d #>> '{online,n}')::int = 2, 'online in my class: ' || (d -> 'online')::text;
  assert (select string_agg(e ->> 'username', ',') from jsonb_array_elements(d #> '{online,items}') e)
       = (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001a4'), 'opted-out student not listed, other class not listed';
  assert not exists (select 1 from jsonb_array_elements(d -> 'live') e
                     where e ->> 'username' = (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001a3')), 'live: opt-out respected';
  assert not exists (select 1 from jsonb_array_elements(d -> 'top') e
                     where e ->> 'username' = (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001a3')), 'top: opt-out respected';
  p := public.staff_people();
  assert (p #>> '{counts,all}')::int = 2 and (p ->> 'total')::int = 2 and p ->> 'scope' = 'classes', p::text;
  assert (p -> 'items' -> 0 ->> 'username') = (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001a4'), 'most recently seen first';
  assert (public.staff_people('all', 'sakura') ->> 'total')::int = 1, 'search by name';
  assert (public.staff_people('teacher') ->> 'total')::int = 0, 'no teachers in a teacher''s list';
  raise notice 'OK teacher: Online now and People only from their own class; opted-out students not listed by name; 3 boxes removed';
end $$;

-- admin: everyone, tabs per role, search, paging
select pg_temp.as_user('00000000-0000-0000-0000-0000000001a0');
do $$
declare p jsonb := public.staff_people(); d jsonb := public.staff_dashboard(1);
begin
  assert (d #>> '{online,n}')::int = 3 and jsonb_array_length(d #> '{online,items}') = 2, 'admin: everyone online (opted-out one counted, not listed)';
  assert (p #>> '{counts,all}')::int = (select count(*) from public.profiles) and (p #>> '{counts,teacher}')::int >= 2, p -> 'counts';
  assert jsonb_array_length(p -> 'items') = 20 and (p ->> 'has_more')::boolean, '20 at a time';
  assert jsonb_array_length(public.staff_people('all', null, 20) -> 'items') >= 1, 'next page';
  assert (select bool_and(e ->> 'role' = 'teacher') from jsonb_array_elements(public.staff_people('teacher') -> 'items') e), 'teacher tab';
  assert exists (select 1 from jsonb_array_elements(p -> 'roles') r where r ->> 'key' = 'moderator'), 'roles added later get a tab';
  assert (public.staff_people('all', 'dash') ->> 'total')::int >= 6, 'search by username part';
  assert (public.staff_people('all', '%') ->> 'total')::int = 0, 'no wildcards';
  raise notice 'OK admin: People with a tab per role, search, 20 at a time; Online now for everyone';
end $$;
reset role;
update public.profiles set show_in_community = true where id = '00000000-0000-0000-0000-0000000001a3';

-- =====================================================================
-- 0017: levels twice as hard — nobody goes down
-- =====================================================================
reset role;
-- the one-time doubling ran when the file was installed, and was logged
do $$
declare l jsonb := (select details from public.admin_logs where admin_username = 'SQL Editor' and action = 'update_growth_levels');
begin
  assert (select growth_levels_doubled_at from public.platform_settings) is not null, 'marked as done';
  assert (select x ->> 'min_lifetime_credits' from jsonb_array_elements(l -> 'old') x where x ->> 'level' = '2') = '50', l::text;
  assert (select x ->> 'min_lifetime_credits' from jsonb_array_elements(l -> 'new') x where x ->> 'level' = '2') = '100', l::text;
  assert (select x ->> 'min_lifetime_credits' from jsonb_array_elements(l -> 'new') x where x ->> 'level' = '10') = '2340', l::text;
  assert (select x ->> 'min_lifetime_credits' from jsonb_array_elements(l -> 'new') x where x ->> 'level' = '30') = '19140', l::text;
  raise notice 'OK 0017: every level needs double the credits (Level 2: 100, Level 10: 2,340, Master: 19,140), logged once';
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001b0', 'lv-admin@test.dev', '{"first_name":"Level","last_name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000001b1', 'lv-teacher@test.dev', '{"first_name":"Level","last_name":"Teacher"}'),
  ('00000000-0000-0000-0000-0000000001b2', 'lv-s1@test.dev', '{"first_name":"Level","last_name":"Ten"}'),
  ('00000000-0000-0000-0000-0000000001b3', 'lv-s2@test.dev', '{"first_name":"Level","last_name":"New"}'),
  ('00000000-0000-0000-0000-0000000001b4', 'lv-s3@test.dev', '{"first_name":"Level","last_name":"Thirteen"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000001b0';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000001b1';
insert into public.classes (id, teacher_id, name, code) values
  ('00000000-0000-0000-0000-00000000c0b1', '00000000-0000-0000-0000-0000000001b1', 'Level Class', 'LEVELA');
insert into public.class_members (class_id, student_id) values
  ('00000000-0000-0000-0000-00000000c0b1', '00000000-0000-0000-0000-0000000001b2');
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason) values
  ('00000000-0000-0000-0000-0000000001b2', 1170, 1170, 'quiz_correct', 'test'),
  ('00000000-0000-0000-0000-0000000001b4', 2000, 2000, 'quiz_correct', 'test');

-- the admin puts back the starting numbers: 1b2 is Level 10 (1,170), 1b4 Level 13 (2,000)
select pg_temp.as_user('00000000-0000-0000-0000-0000000001b0');
set role authenticated;
create temp table lv_easy as
  select jsonb_agg(jsonb_build_object('level', n, 'name', case when n = 30 then 'Master' else 'Level ' || n end,
                   'min_lifetime_credits', case when n = 1 then 0 else 10 * (n - 1) * (n - 1) + 40 * (n - 1) end) order by n) as j
  from generate_series(1, 30) n;
create temp table lv_hard as
  select jsonb_agg(e || jsonb_build_object('min_lifetime_credits', (e ->> 'min_lifetime_credits')::int * 2) order by (e ->> 'level')::int) as j
  from lv_easy, jsonb_array_elements(lv_easy.j) e;
do $$
declare easy jsonb := (select j from lv_easy); hard jsonb := (select j from lv_hard);
begin
  perform public.admin_save_growth_levels(easy);
  assert (public.admin_get_student('00000000-0000-0000-0000-0000000001b2') #>> '{growth,level}')::int = 10, 'level 10 with the starting numbers';
  assert (public.admin_get_student('00000000-0000-0000-0000-0000000001b4') #>> '{growth,level}')::int = 13, 'level 13 with the starting numbers';
  -- preview of the doubled numbers: nobody goes down (1b2 would be 6, 1b4 would be 9)
  assert (select students from public.admin_preview_growth_levels(hard) where level = 10) >= 1, 'preview keeps level 10';
  assert (select students from public.admin_preview_growth_levels(hard) where level = 13) >= 1, 'preview keeps level 13';
  assert (select sum(students) from public.admin_preview_growth_levels(hard) where level in (6, 9)) = 0, 'preview: nobody drops to 6 or 9';
  perform public.admin_save_growth_levels(hard);
  raise notice 'OK 0017: Admin → Growth levels preview and save keep everyone''s level';
end $$;

-- everywhere the level is shown, 1b2 is still Level 10 (1,170 of the 2,800 needed for Level 11)
do $$
declare g jsonb := public.admin_get_student('00000000-0000-0000-0000-0000000001b2') -> 'growth';
begin
  assert (g ->> 'level')::int = 10 and g ->> 'name' = 'Level 10', g::text;
  assert (g ->> 'lifetime_credits')::int = 1170, 'credits unchanged';
  assert (g ->> 'current_min')::int = 1170 and (g ->> 'next_level')::int = 11 and (g ->> 'next_min')::int = 2800, g::text;
  assert (public.admin_get_student('00000000-0000-0000-0000-0000000001b4') #>> '{growth,level}')::int = 13, '1b4 keeps level 13';
  assert (public.admin_get_student('00000000-0000-0000-0000-0000000001b3') #>> '{growth,level}')::int = 1, 'new student: level 1';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001b2');
do $$
declare s jsonb := public.my_summary(); p jsonb := public.get_public_profile((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001b2'));
begin
  assert (s #>> '{growth,level}')::int = 10 and (s #>> '{growth,current_min}')::int = 1170 and (s #>> '{growth,next_min}')::int = 2800, s -> 'growth';
  assert (p #>> '{growth,level}')::int = 10 and (p ->> 'growth_percent')::int = 0 and not (p -> 'growth' ? 'current_min'), p::text;
end $$;
-- students cannot read or change floors
select pg_temp.expect_error($$select * from public.growth_level_floors$$, 'permission denied');
select pg_temp.expect_error($$select public.growth_for_user('00000000-0000-0000-0000-0000000001b2', 99999)$$, 'permission denied');
select pg_temp.expect_error($$select public._raise_growth_floors()$$, 'permission denied');
select pg_temp.expect_error($$insert into public.growth_level_floors (user_id, level) values ('00000000-0000-0000-0000-0000000001b3', 30)$$, 'permission denied');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001b1');
do $$
begin
  assert (public.teacher_get_student('00000000-0000-0000-0000-0000000001b2') #>> '{growth,level}')::int = 10, 'teacher: student page';
  assert (select level from public.teacher_class_students('00000000-0000-0000-0000-00000000c0b1')
          where student_id = '00000000-0000-0000-0000-0000000001b2') = 10, 'teacher: class list';
end $$;
reset role;
do $$
begin
  assert public._current_level('00000000-0000-0000-0000-0000000001b2') = 10, 'referrals use the kept level';
  assert not exists (select 1 from public.growth_level_floors where user_id = '00000000-0000-0000-0000-0000000001b3'), 'no floor for level 1';
  raise notice 'OK 0017: the kept level shows everywhere (My Page, public profile, admin, teacher, referrals); students cannot touch it';
end $$;

-- climbing again: at 2,340 still Level 10 (bar 72%), at 2,800 Level 11
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason) values
  ('00000000-0000-0000-0000-0000000001b2', 1170, 1170, 'quiz_correct', 'test');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001b2');
set role authenticated;
do $$
declare s jsonb := public.my_summary(); p jsonb := public.get_public_profile((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001b2'));
begin
  assert (s #>> '{growth,level}')::int = 10 and (s #>> '{growth,current_min}')::int = 1170, 'progress bar does not jump back: ' || (s -> 'growth')::text;
  assert (p ->> 'growth_percent')::int = 72, p::text;
end $$;
reset role;
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason) values
  ('00000000-0000-0000-0000-0000000001b2', 460, 460, 'quiz_correct', 'test');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001b2');
set role authenticated;
do $$
declare s jsonb := public.my_summary();
begin
  assert (s #>> '{growth,level}')::int = 11 and (s #>> '{growth,current_min}')::int = 2800 and (s #>> '{growth,next_min}')::int = 3300, s -> 'growth';
  raise notice 'OK 0017: students climb again with the doubled numbers; the progress bar never jumps back';
end $$;

-- fewer levels: a kept level is capped at the new top level; back to the test levels
select pg_temp.as_user('00000000-0000-0000-0000-0000000001b0');
do $$
begin
  perform public.admin_save_growth_levels('[{"level":1,"name":"A","min_lifetime_credits":0},{"level":2,"name":"B","min_lifetime_credits":10000},{"level":3,"name":"C","min_lifetime_credits":20000}]');
  assert (public.admin_get_student('00000000-0000-0000-0000-0000000001b2') -> 'growth') @> '{"level":3,"name":"C","next_level":null}', (public.admin_get_student('00000000-0000-0000-0000-0000000001b2') -> 'growth')::text;
  perform public.admin_save_growth_levels(
    '[{"level":1,"name":"New","min_lifetime_credits":0},{"level":2,"name":"Master","min_lifetime_credits":100}]');
  raise notice 'OK 0017: with fewer levels a kept level becomes the top level';
end $$;
reset role;

-- =====================================================================
-- 0018: my_badges — my own won badges, newest first
-- =====================================================================
reset role;
insert into public.badge_awards (user_id, badge_id, earned_at) values
  ('00000000-0000-0000-0000-0000000001b3', '_baseline', now() - interval '3 days'),
  ('00000000-0000-0000-0000-0000000001b3', 'quiz-1', now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000001b3', 'perfect-1', now() - interval '1 hour'),
  ('00000000-0000-0000-0000-0000000001b3', 'streak-3', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000001b4', 'quiz-10', now())
on conflict do nothing;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001b3');
set role authenticated;
do $$
begin
  assert (select string_agg(badge_id, ',') from public.my_badges()) = 'perfect-1,streak-3,quiz-1',
    (select string_agg(badge_id, ',') from public.my_badges());
  raise notice 'OK 0018: my_badges = only my own badges, newest first, without the _baseline marker';
end $$;
select pg_temp.expect_error($$select * from public.badge_awards$$, 'permission denied');
reset role;
set role anon;
select pg_temp.expect_error($$select * from public.my_badges()$$, 'permission denied');
reset role;
update public.profiles set status = 'suspended' where id = '00000000-0000-0000-0000-0000000001b3';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001b3');
set role authenticated;
select pg_temp.expect_error($$select * from public.my_badges()$$, 'suspend');
reset role;
update public.profiles set status = 'active' where id = '00000000-0000-0000-0000-0000000001b3';

-- =====================================================================
-- 0019: Friends — search, requests, accept / decline (silent), list
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001c0', 'fr-ana@test.dev', '{"first_name":"Ana","last_name":"Friend"}'),
  ('00000000-0000-0000-0000-0000000001c1', 'fr-bo@test.dev', '{"first_name":"Bo","last_name":"Friend"}'),
  ('00000000-0000-0000-0000-0000000001c2', 'fr-chi@test.dev', '{"first_name":"Chi","last_name":"Friend"}'),
  ('00000000-0000-0000-0000-0000000001c3', 'fr-dee@test.dev', '{"first_name":"Dee","last_name":"Friend"}'),
  ('00000000-0000-0000-0000-0000000001c4', 'fr-eve@test.dev', '{"first_name":"Eve","last_name":"Friend"}');
update public.profiles set allow_friend_requests = false where id = '00000000-0000-0000-0000-0000000001c3';
update public.profiles set status = 'suspended' where id = '00000000-0000-0000-0000-0000000001c4';
update public.profiles set country_code = 'NP' where id = '00000000-0000-0000-0000-0000000001c1';
create temp table fr_u as select id, username from public.profiles where id::text like '00000000-0000-0000-0000-0000000001c%';
grant select on fr_u to authenticated;

-- search
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c0');
set role authenticated;
select pg_temp.expect_error($$select public.search_people('bo')$$, 'invalid_request');
select pg_temp.expect_error($$select public.search_people('b%o')$$, 'invalid_request');
select pg_temp.expect_error($$select * from public.friendships$$, 'permission denied');
select pg_temp.expect_error($$select public._friend_card('00000000-0000-0000-0000-0000000001c1')$$, 'permission denied');
do $$
declare r jsonb := public.search_people('friend');
begin
  assert (select string_agg(e ->> 'username', ',' order by e ->> 'username') from jsonb_array_elements(r) e)
       = (select string_agg(username, ',' order by username) from fr_u where id::text in ('00000000-0000-0000-0000-0000000001c1', '00000000-0000-0000-0000-0000000001c2')),
    'finds Bo and Chi; not me, not Dee (no requests), not Eve (suspended): ' || r::text;
  assert (select bool_and(e ? 'level' and e ? 'country_code' and e ->> 'relation' = 'none' and not (e ? 'email') and not (e ? 'first_name'))
          from jsonb_array_elements(r) e), 'only username, flag, level, relation';
  assert (public.search_people((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1')) -> 0 ->> 'username')
       = (select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1'), 'exact username first';
  raise notice 'OK 0019: search needs 3+ letters, shows only username / flag / level, hides me, suspended and "no requests" people';
end $$;

-- send, limits, wrong targets
do $$
declare bo text := (select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1');
begin
  assert public.send_friend_request(bo) = 'sent';
  assert public.send_friend_request(upper(bo)) = 'already_sent';
  assert public.friend_status(bo) = '{"relation":"sent","allow":true}'::jsonb, public.friend_status(bo)::text;
  assert (public.my_friends() -> 'sent' -> 0 ->> 'username') = bo;
end $$;
select pg_temp.expect_error($$select public.send_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c0'))$$, 'cannot_add_self');
select pg_temp.expect_error($$select public.send_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c3'))$$, 'not_accepting_requests');
select pg_temp.expect_error($$select public.send_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c4'))$$, 'user_not_found');
select pg_temp.expect_error($$select public.send_friend_request('no_such_user_x')$$, 'user_not_found');
do $$
begin
  assert (public.friend_status((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c3')) ->> 'allow')::boolean = false;
  assert public.friend_status((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c0')) ->> 'relation' = 'self';
  assert public.friend_status((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c4')) is null, 'suspended: nothing';
end $$;

-- Bo sees the request, declines it silently, then adds Ana himself → friends
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c1');
do $$
declare ana text := (select username from fr_u where id = '00000000-0000-0000-0000-0000000001c0'); m jsonb;
begin
  assert public.friend_request_count() = 1;
  m := public.my_friends();
  assert m -> 'received' -> 0 ->> 'username' = ana and m -> 'received' -> 0 ? 'level', m::text;
  assert public.friend_status(ana) ->> 'relation' = 'received';
  assert public.respond_friend_request(ana, false) = 'declined';
  assert public.friend_request_count() = 0 and jsonb_array_length(public.my_friends() -> 'received') = 0;
  assert public.friend_status(ana) ->> 'relation' = 'none', 'after declining: Add friend again';
end $$;
select pg_temp.expect_error($$select public.respond_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c0'), true)$$, 'request_not_found');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c0');
do $$
declare bo text := (select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1');
begin
  assert public.friend_status(bo) ->> 'relation' = 'sent', 'declining is silent: Ana still sees "Request sent"';
  assert (public.my_friends() -> 'sent' -> 0 ->> 'username') = bo;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c1');
do $$
begin
  assert public.send_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c0')) = 'accepted',
    'Bo changed his mind: adding Ana accepts her old request';
  raise notice 'OK 0019: requests, silent decline, adding someone who asked you before makes you friends';
end $$;

-- friends list with progress; Chi asks Ana, Ana accepts; Chi studied today
reset role;
insert into public.quiz_sessions (user_id, scope, category, question_count, seconds_per_question, status, correct_count, wrong_count, completed_at) values
  ('00000000-0000-0000-0000-0000000001c2', 'N5', 'kanji', 3, 15, 'completed', 3, 0, now()),
  ('00000000-0000-0000-0000-0000000001c2', 'N5', 'kanji', 3, 15, 'completed', 2, 1, now() - interval '1 day');
insert into public.user_presence (user_id, last_seen_at) values ('00000000-0000-0000-0000-0000000001c2', now())
on conflict (user_id) do update set last_seen_at = excluded.last_seen_at;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c2');
set role authenticated;
do $$ begin assert public.send_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c0')) = 'sent'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c0');
do $$
declare chi text := (select username from fr_u where id = '00000000-0000-0000-0000-0000000001c2'); m jsonb; c jsonb;
begin
  assert public.respond_friend_request(chi, true) = 'accepted';
  m := public.my_friends();
  assert jsonb_array_length(m -> 'friends') = 2, m::text;
  c := m -> 'friends' -> 0;
  assert c ->> 'username' = chi, 'most recently active first';
  assert (c ->> 'streak')::int = 2 and (c ->> 'studied_today')::boolean and c ->> 'last_active' is not null and c ? 'level', c::text;
  assert not (c ? 'email') and not (c ? 'first_name'), 'no private data';
  assert (m ->> 'allow_requests')::boolean;
  raise notice 'OK 0019: friends list shows flag, level, streak, studied today, last active (most recent first)';
end $$;

-- remove, cancel, daily limit, setting
do $$
declare bo text := (select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1');
begin
  perform public.remove_friend(bo);
  assert public.friend_status(bo) ->> 'relation' = 'none' and jsonb_array_length(public.my_friends() -> 'friends') = 1;
  assert public.send_friend_request(bo) = 'sent';
  perform public.cancel_friend_request(bo);
  assert public.friend_status(bo) ->> 'relation' = 'none';
end $$;
select pg_temp.expect_error($$select public.remove_friend((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1'))$$, 'friend_not_found');
select pg_temp.expect_error($$select public.cancel_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1'))$$, 'request_not_found');
reset role;
insert into public.friendships (requester, addressee)
select '00000000-0000-0000-0000-0000000001c0', p.id from public.profiles p
where p.id::text not like '00000000-0000-0000-0000-0000000001c%' limit 20;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c0');
set role authenticated;
select pg_temp.expect_error($$select public.send_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1'))$$, 'friend_request_limit');
reset role;
delete from public.friendships where requester = '00000000-0000-0000-0000-0000000001c0' and addressee::text not like '00000000-0000-0000-0000-0000000001c%';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c1');
set role authenticated;
do $$
begin
  perform public.set_allow_friend_requests(false);
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001c0');
do $$
begin
  assert not exists (select 1 from jsonb_array_elements(public.search_people('friend')) e
                     where e ->> 'username' = (select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1')),
    'turned off: not in search';
  raise notice 'OK 0019: remove friend, cancel request, 20 requests a day, "Allow friend requests" off hides you from search';
end $$;
select pg_temp.expect_error($$select public.send_friend_request((select username from fr_u where id = '00000000-0000-0000-0000-0000000001c1'))$$, 'not_accepting_requests');
reset role;
set role anon;
select pg_temp.expect_error($$select public.my_friends()$$, 'permission denied');
reset role;

-- =====================================================================
-- 0020: Meeting rooms — admin-only rooms, live roles + named people,
-- messages, red dot, close → PDF → erase
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001d0', 'mr-admin@test.dev', '{"first_name":"Mira","last_name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000001d1', 'mr-teach@test.dev', '{"first_name":"Taro","last_name":"Teach"}'),
  ('00000000-0000-0000-0000-0000000001d2', 'mr-ana@test.dev', '{"first_name":"Ana","last_name":"Meet"}'),
  ('00000000-0000-0000-0000-0000000001d3', 'mr-bo@test.dev', '{"first_name":"Bo","last_name":"Meet"}'),
  ('00000000-0000-0000-0000-0000000001d4', 'mr-sus@test.dev', '{"first_name":"Sue","last_name":"Meet"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000001d0';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000001d1';
update public.profiles set status = 'suspended' where id = '00000000-0000-0000-0000-0000000001d4';
create temp table mr_u as select id, username from public.profiles where id::text like '00000000-0000-0000-0000-0000000001d%';
create temp table mr_room (id uuid);
grant select on mr_u to authenticated;
grant select, insert, delete on mr_room to authenticated;

-- only admins create rooms; no table access
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d2');
set role authenticated;
select pg_temp.expect_error($$select public.admin_save_meeting_room(null, 'x', null, array['student'], null)$$, 'admin_only');
select pg_temp.expect_error($$select public.admin_find_people('meet')$$, 'admin_only');
select pg_temp.expect_error($$select * from public.meeting_messages$$, 'permission denied');
select pg_temp.expect_error($$select * from public.meeting_rooms$$, 'permission denied');
select pg_temp.expect_error($$select public._meeting_can_join('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000')$$, 'permission denied');
do $$ begin assert public.my_meeting_rooms() = '[]'::jsonb and public.my_meeting_counts() = '{"rooms": 0, "unread": 0}'::jsonb; end $$;

-- admin: checks, people search, create "teachers + Ana"
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d0');
select pg_temp.expect_error($$select public.admin_save_meeting_room(null, '   ', null, array['teacher'], null)$$, 'invalid_title');
select pg_temp.expect_error($$select public.admin_save_meeting_room(null, 'Staff', null, null, null)$$, 'meeting_needs_people');
select pg_temp.expect_error($$select public.admin_save_meeting_room(null, 'Staff', null, array['wizard'], null)$$, 'meeting_invalid_role');
select pg_temp.expect_error($$select public.admin_save_meeting_room(null, 'Staff', null, null, array['no_such_user_x'])$$, 'user_not_found');
do $$
declare r jsonb := public.admin_find_people('meet'); v uuid;
begin
  assert (select count(*) from jsonb_array_elements(r) e where e ->> 'name' in ('Ana Meet', 'Bo Meet')) = 2, r::text;
  assert not exists (select 1 from jsonb_array_elements(r) e where e ->> 'name' = 'Sue Meet'), 'no suspended people';
  assert public.admin_find_people('m') = '[]'::jsonb, '2+ letters';
  v := public.admin_save_meeting_room(null, '  Staff meeting  ', 'Plans for December', array['teacher', 'teacher'],
                                      array[(select upper(username) from mr_u where id = '00000000-0000-0000-0000-0000000001d2')]);
  insert into mr_room values (v);
  r := public.admin_get_meeting_room(v);
  assert r ->> 'title' = 'Staff meeting' and r -> 'roles' = '["teacher"]'::jsonb and r ->> 'status' = 'open', r::text;
  assert jsonb_array_length(r -> 'named') = 1 and r -> 'named' -> 0 ->> 'name' = 'Ana Meet', r::text;
  assert (select (e ->> 'people')::int >= 3 from jsonb_array_elements(public.admin_meeting_rooms()) e where (e ->> 'id')::uuid = v),
    'admins + the teacher + Ana';
  raise notice 'OK 0020: only admins create rooms; title / people / role checks; people search (2+ letters, no suspended)';
end $$;

-- who can see it: the teacher (role) and Ana (named); not Bo, not the suspended account
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d1');
do $$
begin
  assert jsonb_array_length(public.my_meeting_rooms()) = 1 and public.my_meeting_rooms() -> 0 ->> 'title' = 'Staff meeting';
  assert (public.meeting_room((select id from mr_room)) -> 'room' ->> 'description') = 'Plans for December';
  assert not (public.meeting_room((select id from mr_room)) ->> 'is_admin')::boolean;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d3');
select pg_temp.expect_error($$select public.meeting_room((select id from mr_room))$$, 'meeting_not_found');
select pg_temp.expect_error($$select public.send_meeting_message((select id from mr_room), 'hi')$$, 'meeting_not_found');
do $$ begin assert public.my_meeting_rooms() = '[]'::jsonb; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d4');
select pg_temp.expect_error($$select public.meeting_room((select id from mr_room))$$, 'account_suspended');

-- roles are live: Bo becomes a teacher → he is in; back to student → out
reset role;
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000001d3';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d3');
set role authenticated;
do $$ begin assert jsonb_array_length(public.my_meeting_rooms()) = 1, 'new teacher joins automatically'; end $$;
reset role;
update public.profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000001d3';
set role authenticated;
do $$
begin
  assert public.my_meeting_rooms() = '[]'::jsonb;
  raise notice 'OK 0020: roles are live, named people are in, others / suspended are out';
end $$;

-- messages, unread red dot, read marks, "newer than"
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d1');
do $$
declare m jsonb;
begin
  m := public.send_meeting_message((select id from mr_room), E'  Hello 👋 こんにちは नमस्ते\r\n\n\n\nSee you  ');
  assert m ->> 'body' = E'Hello 👋 こんにちは नमस्ते\n\nSee you', m::text;
  assert (m ->> 'mine')::boolean and m ->> 'role' = 'teacher';
  assert public.my_meeting_counts() = '{"rooms": 1, "unread": 0}'::jsonb, 'my own message is not unread';
end $$;
select pg_temp.expect_error($$select public.send_meeting_message((select id from mr_room), E' \n ')$$, 'invalid_request');
select pg_temp.expect_error($$select public.send_meeting_message((select id from mr_room), repeat('あ', 1001))$$, 'message_too_long');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d2');
do $$
declare r jsonb; first_id bigint;
begin
  assert public.my_meeting_counts() = '{"rooms": 1, "unread": 1}'::jsonb, 'Ana has a red dot';
  r := public.my_meeting_rooms() -> 0;
  assert (r ->> 'unread')::int = 1 and (r ->> 'messages')::int = 1 and r ->> 'last_body' like 'Hello%', r::text;
  r := public.meeting_room((select id from mr_room));
  first_id := (r -> 'messages' -> 0 ->> 'id')::bigint;
  assert not (r -> 'messages' -> 0 ->> 'mine')::boolean;
  perform public.mark_meeting_read((select id from mr_room), first_id + 1000);
  assert (public.my_meeting_counts() ->> 'unread')::int = 0 and (public.my_meeting_rooms() -> 0 ->> 'unread')::int = 0;
  perform public.send_meeting_message((select id from mr_room), 'Thank you!');
  r := public.meeting_room((select id from mr_room), first_id);
  assert jsonb_array_length(r -> 'messages') = 1 and r -> 'messages' -> 0 ->> 'body' = 'Thank you!', 'only newer messages';
  raise notice 'OK 0020: send (cleaned up, 1,000 characters max), red dot, mark as read, only newer messages';
end $$;
-- 20 messages a minute per person
reset role;
insert into public.meeting_messages (room_id, user_id, username, role, body)
select (select id from mr_room), '00000000-0000-0000-0000-0000000001d2', 'x', 'student', 'spam' from generate_series(1, 20);
set role authenticated;
select pg_temp.expect_error($$select public.send_meeting_message((select id from mr_room), 'one more')$$, 'meeting_slow_down');
reset role;
delete from public.meeting_messages where body = 'spam';
set role authenticated;

-- admin: edit people (Ana out), delete a message, close
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d0');
do $$
declare v uuid := (select id from mr_room); mid bigint;
begin
  assert (public.meeting_room(v) ->> 'is_admin')::boolean;
  assert public.admin_save_meeting_room(v, 'Staff meeting', null, array['teacher'], null) = v;
  assert public.admin_get_meeting_room(v) ->> 'description' is null and jsonb_array_length(public.admin_get_meeting_room(v) -> 'named') = 0;
  mid := (select max((e ->> 'id')::bigint) from jsonb_array_elements(public.meeting_room(v) -> 'messages') e);
  perform public.admin_delete_meeting_message(mid);
  assert jsonb_array_length(public.meeting_room(v) -> 'messages') = 1, 'Ana''s "Thank you!" is gone';
end $$;
select pg_temp.expect_error($$select public.admin_delete_meeting_message(-1)$$, 'message_not_found');
select pg_temp.expect_error($$select public.admin_erase_meeting_room((select id from mr_room))$$, 'meeting_not_closed');
select pg_temp.expect_error($$select public.admin_mark_meeting_exported((select id from mr_room))$$, 'meeting_not_closed');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d2');
select pg_temp.expect_error($$select public.meeting_room((select id from mr_room))$$, 'meeting_not_found');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d1');
select pg_temp.expect_error($$select public.admin_close_meeting_room((select id from mr_room))$$, 'admin_only');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d0');
do $$
begin
  perform public.admin_close_meeting_room((select id from mr_room));
  assert public.meeting_room((select id from mr_room)) -> 'room' ->> 'status' = 'closed', 'admins can still read it';
  raise notice 'OK 0020: admin edits people (removed person loses access at once), deletes a message, closes';
end $$;
select pg_temp.expect_error($$select public.admin_close_meeting_room((select id from mr_room))$$, 'meeting_closed');
select pg_temp.expect_error($$select public.send_meeting_message((select id from mr_room), 'late')$$, 'meeting_closed');
select pg_temp.expect_error($$select public.admin_save_meeting_room((select id from mr_room), 'X', null, array['teacher'], null)$$, 'meeting_closed');
select pg_temp.expect_error($$select public.admin_erase_meeting_room((select id from mr_room))$$, 'meeting_pdf_first');

-- closed: members can't read or write, and the room leaves their list
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d1');
select pg_temp.expect_error($$select public.meeting_room((select id from mr_room))$$, 'meeting_closed');
select pg_temp.expect_error($$select public.send_meeting_message((select id from mr_room), 'late')$$, 'meeting_closed');
do $$ begin assert public.my_meeting_rooms() = '[]'::jsonb and public.my_meeting_counts() = '{"rooms": 0, "unread": 0}'::jsonb; end $$;

-- reopen → close → PDF data → mark downloaded → erase (one log line, no messages kept)
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d0');
do $$
declare v uuid := (select id from mr_room); t jsonb; e jsonb;
begin
  perform public.admin_reopen_meeting_room(v);
  assert public.admin_get_meeting_room(v) ->> 'status' = 'open';
  perform public.admin_close_meeting_room(v);
  t := public.admin_meeting_transcript(v);
  assert t -> 'room' ->> 'title' = 'Staff meeting' and t -> 'room' ->> 'closed_by' = (select username from mr_u where id = '00000000-0000-0000-0000-0000000001d0'), t::text;
  assert jsonb_array_length(t -> 'messages') = 1 and t -> 'messages' -> 0 ->> 'body' like 'Hello 👋%' and t -> 'messages' -> 0 ? 'at';
  assert public.admin_mark_meeting_exported(v) is not null;
  assert public.admin_get_meeting_room(v) ->> 'exported_at' is not null;
  e := public.admin_erase_meeting_room(v);
  assert e ->> 'title' = 'Staff meeting' and (e ->> 'messages')::int = 1, e::text;
  assert not exists (select 1 from jsonb_array_elements(public.admin_meeting_rooms()) x where (x ->> 'id')::uuid = v);
end $$;
select pg_temp.expect_error($$select public.admin_get_meeting_room((select id from mr_room))$$, 'meeting_not_found');
reset role;
do $$
declare v uuid := (select id from mr_room); l public.admin_logs;
begin
  assert not exists (select 1 from public.meeting_messages where room_id = v)
     and not exists (select 1 from public.meeting_room_people where room_id = v)
     and not exists (select 1 from public.meeting_reads where room_id = v), 'everything erased';
  select * into l from public.admin_logs where action = 'meeting_room_erased' order by id desc limit 1;
  assert l.details ->> 'title' = 'Staff meeting' and (l.details ->> 'messages')::int = 1 and l.details ? 'pdf_downloaded_at', l.details::text;
  assert position('Hello' in l.details::text) = 0, 'the log never keeps message text';
  assert (select count(*) from public.admin_logs where action like 'meeting_%' and details ->> 'title' = 'Staff meeting') >= 7,
    'created, updated, message deleted, closed, reopened, PDF, erased';
  raise notice 'OK 0020: reopen, PDF data, erase only after the PDF; erasing removes room, people, messages, read marks; one log line';
end $$;
set role anon;
select pg_temp.expect_error($$select public.my_meeting_rooms()$$, 'permission denied');
select pg_temp.expect_error($$select public.admin_meeting_rooms()$$, 'permission denied');
reset role;

-- =====================================================================
-- 0021: Meeting room members list (everyone in the room; online dot)
-- =====================================================================
reset role;
insert into public.user_presence (user_id, last_seen_at) values
  ('00000000-0000-0000-0000-0000000001d1', now()),
  ('00000000-0000-0000-0000-0000000001d2', now())
on conflict (user_id) do update set last_seen_at = excluded.last_seen_at;
update public.profiles set show_in_community = false where id = '00000000-0000-0000-0000-0000000001d2';
create temp table mm_expect as
  select count(*)::int as n from public.profiles
  where status = 'active' and (role in ('admin', 'teacher') or id = '00000000-0000-0000-0000-0000000001d2');
grant select on mm_expect to authenticated;
delete from mr_room;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d0');
set role authenticated;
do $$
begin
  insert into mr_room values (public.admin_save_meeting_room(null, 'Members test', null, array['teacher'],
    array[(select username from mr_u where id = '00000000-0000-0000-0000-0000000001d2')]));
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d2');
do $$
declare r jsonb := public.meeting_room_members((select id from mr_room)); first jsonb; ana jsonb;
begin
  assert (r ->> 'total')::int = (select n from mm_expect), r::text;
  first := r -> 'members' -> 0;
  assert first ->> 'username' = (select username from mr_u where id = '00000000-0000-0000-0000-0000000001d1')
     and (first ->> 'online')::boolean and first ->> 'role' = 'teacher', 'online teacher first: ' || first::text;
  select e into ana from jsonb_array_elements(r -> 'members') e where (e ->> 'me')::boolean;
  assert ana ->> 'username' = (select username from mr_u where id = '00000000-0000-0000-0000-0000000001d2')
     and not (ana ->> 'online')::boolean, '"show me" off: no green dot even when online: ' || ana::text;
  assert (r ->> 'online')::int = 1;
  assert not exists (select 1 from jsonb_array_elements(r -> 'members') e where e ? 'name' or e ? 'email' or e ? 'first_name'),
    'usernames only';
  assert (select bool_and(e ->> 'role' in ('admin', 'teacher')) from jsonb_array_elements(r -> 'members') e
          where not (e ->> 'me')::boolean), 'only the room''s people';
  raise notice 'OK 0021: members list = everyone in the room, usernames + role, online first, "show me" off = no dot';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d3');
select pg_temp.expect_error($$select public.meeting_room_members((select id from mr_room))$$, 'meeting_not_found');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d0');
do $$ begin perform public.admin_close_meeting_room((select id from mr_room)); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d1');
select pg_temp.expect_error($$select public.meeting_room_members((select id from mr_room))$$, 'meeting_closed');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001d0');
do $$
begin
  assert (public.meeting_room_members((select id from mr_room)) ->> 'total')::int > 0, 'admins can still see a closed room';
  raise notice 'OK 0021: outsiders get nothing; closed room: members locked out, admins still see it';
end $$;
reset role;
set role anon;
select pg_temp.expect_error($$select public.meeting_room_members('00000000-0000-0000-0000-000000000000')$$, 'permission denied');
reset role;

-- =====================================================================
-- 0022: Kanji Fishing — start, server scoring, credits (10 a day), weekly top 10
-- =====================================================================
reset role;
update public.platform_settings set fishing_days_on = false where true; -- 0036 open days: tested in their own block
-- 0023 switches the first version off; turned on again here only to test it
grant execute on function public.start_fishing(text), public.finish_fishing(uuid, jsonb), public.fishing_overview(text) to authenticated;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001e0', 'fi-ana@test.dev', '{"first_name":"Ana","last_name":"Fish"}'),
  ('00000000-0000-0000-0000-0000000001e1', 'fi-bo@test.dev', '{"first_name":"Bo","last_name":"Fish"}'),
  ('00000000-0000-0000-0000-0000000001e2', 'fi-cy@test.dev', '{"first_name":"Cy","last_name":"Fish"}');
update public.profiles set show_in_community = false where id = '00000000-0000-0000-0000-0000000001e2';
insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers) values
  ('T-FISH-N4-1', 'N4', 'kanji', 'reading', '運動', 'うんどう', '{うんとう,うんど,ゆんどう}'),
  ('T-FISH-N4-2', 'N4', 'kanji', 'reading', '旅行', 'りょこう', '{りょうこう,りょぎょう,たびこう}'),
  ('T-FISH-N4-3', 'N4', 'kanji', 'reading', '研究', 'けんきゅう', '{けんく,げんきゅう,けんきゅ}'),
  ('T-FISH-N4-4', 'N4', 'kanji', 'reading', '世界', 'せかい', '{せいかい,よかい,せがい}'),
  ('T-FISH-N4-5', 'N4', 'kanji', 'reading', '会議', 'かいぎ', '{かいき,あいぎ,かいぎい}'),
  ('T-FISH-N4-6', 'N4', 'kanji', 'reading', '意見', 'いけん', '{いげん,いみ,いけい}')
on conflict (id) do nothing;
create temp table fi_g (who text, id uuid);
grant select, insert, delete on fi_g to authenticated;

select pg_temp.as_user('00000000-0000-0000-0000-0000000001e0');
set role authenticated;
select pg_temp.expect_error($$select public.start_fishing('N3')$$, 'invalid_request');
select pg_temp.expect_error($$select * from public.fishing_games$$, 'permission denied');
do $$
declare r jsonb := public.start_fishing('N4'); w jsonb;
begin
  insert into fi_g values ('ana1', (r ->> 'game')::uuid);
  assert jsonb_array_length(r -> 'words') between 6 and 40, r::text;
  w := r -> 'words' -> 0;
  assert w ? 'id' and w ? 'word' and w ? 'answer' and jsonb_array_length(w -> 'near') = 3 and w ? 'golden', w::text;
  assert jsonb_array_length(r -> 'pool') >= 6 and r ->> 'level' = 'N4';
  assert (select bool_and(x ->> 'answer' is not null) from jsonb_array_elements(r -> 'words') x);
  raise notice 'OK 0022: start: N5/N4 only; 40 words max with reading, near-miss readings, golden flag; pool of readings';
end $$;
select pg_temp.expect_error($$select public.finish_fishing((select id from fi_g where who = 'ana1'), '[]')$$, 'fishing_too_early');

-- 60 seconds later: score is worked out here (combo, golden ×3); repeats and unknown words ignored
reset role;
update public.fishing_games g set started_at = now() - interval '65 seconds',
  words = (select jsonb_agg(jsonb_build_object('id', x ->> 'id', 'golden', (x ->> 'id') = 'T-FISH-N4-3')) from jsonb_array_elements(g.words) x)
where id = (select id from fi_g where who = 'ana1');
set role authenticated;
do $$
declare r jsonb;
begin
  r := public.finish_fishing((select id from fi_g where who = 'ana1'), '[
    {"q":"T-FISH-N4-1","r":"c"}, {"q":"T-FISH-N4-2","r":"c"}, {"q":"x","r":"w"},
    {"q":"T-FISH-N4-3","r":"c"}, {"q":"T-FISH-N4-4","r":"m"}, {"q":"T-FISH-N4-1","r":"c"}, {"q":"NOT-A-WORD","r":"c"}]');
  assert (r ->> 'caught')::int = 3 and (r ->> 'missed')::int = 1 and (r ->> 'wrong')::int = 1, r::text;
  assert (r ->> 'score')::int = 10 + 12 + 30 and (r ->> 'best_combo')::int = 2, 'combo + golden: ' || r::text;
  assert (r ->> 'credits')::int = 3 and (r ->> 'credits_today')::int = 3 and (r ->> 'new_best')::boolean and (r ->> 'rank')::int = 1, r::text;
  raise notice 'OK 0022: finish only after 50 s; points 10 + combo, golden ×3; repeats / unknown words ignored; 1 credit per fish';
end $$;
select pg_temp.expect_error($$select public.finish_fishing((select id from fi_g where who = 'ana1'), '[]')$$, 'fishing_finished');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001e1');
select pg_temp.expect_error($$select public.finish_fishing((select id from fi_g where who = 'ana1'), '[]')$$, 'fishing_not_found');

-- 10 credits a Japan day at most
reset role;
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source)
values ('00000000-0000-0000-0000-0000000001e0', 6, 6, 'game', 'Kanji Fishing', 'fishing:earlier');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001e0');
set role authenticated;
do $$ begin insert into fi_g values ('ana2', (public.start_fishing('N4') ->> 'game')::uuid); end $$;
reset role;
update public.fishing_games set started_at = now() - interval '61 seconds' where id = (select id from fi_g where who = 'ana2');
set role authenticated;
do $$
declare r jsonb;
begin
  r := public.finish_fishing((select id from fi_g where who = 'ana2'),
    '[{"q":"T-FISH-N4-1","r":"c"},{"q":"T-FISH-N4-2","r":"c"},{"q":"T-FISH-N4-3","r":"c"},{"q":"T-FISH-N4-5","r":"c"}]');
  assert (r ->> 'caught')::int = 4 and (r ->> 'credits')::int = 1 and (r ->> 'credits_today')::int = 10, 'only 1 left today: ' || r::text;
  assert not (r ->> 'new_best')::boolean or (r ->> 'score')::int > 52;
  assert (public.fishing_overview('N4') ->> 'credits_today')::int = 10;
  raise notice 'OK 0022: at most 10 fishing credits a Japan day; the score still counts';
end $$;

-- weekly top 10: Bo higher than Ana; Cy (show me off) highest but hidden from others; last week does not count
reset role;
insert into public.fishing_games (user_id, level, words, started_at, finished_at, score, caught, missed, wrong, best_combo, credits) values
  ('00000000-0000-0000-0000-0000000001e1', 'N4', '[]', now() - interval '5 minutes', now() - interval '4 minutes', 200, 9, 0, 0, 9, 0),
  ('00000000-0000-0000-0000-0000000001e2', 'N4', '[]', now() - interval '5 minutes', now() - interval '4 minutes', 300, 12, 0, 0, 12, 0),
  ('00000000-0000-0000-0000-0000000001e1', 'N4', '[]', now() - interval '9 days', now() - interval '9 days', 999, 30, 0, 0, 30, 0),
  ('00000000-0000-0000-0000-0000000001e1', 'N5', '[]', now() - interval '5 minutes', now() - interval '4 minutes', 50, 3, 0, 0, 3, 0);
select pg_temp.as_user('00000000-0000-0000-0000-0000000001e0');
set role authenticated;
do $$
declare o jsonb := public.fishing_overview('N4');
begin
  assert jsonb_array_length(o -> 'top') = 2, 'Cy hidden: ' || o::text;
  assert (o -> 'top' -> 0 ->> 'score')::int = 200 and (o -> 'top' -> 0 ->> 'rank')::int = 1, 'Bo first (last week''s 999 not counted)';
  assert (o -> 'top' -> 1 ->> 'me')::boolean and (o ->> 'rank')::int = 2 and (o ->> 'best')::int >= 52, o::text;
  assert not (o -> 'top' -> 0 ? 'first_name') and not (o -> 'top' -> 0 ? 'email'), 'usernames only';
  assert jsonb_array_length(public.fishing_overview('N5') -> 'top') = 1, 'levels apart';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001e2');
do $$
declare o jsonb := public.fishing_overview('N4');
begin
  assert (o ->> 'rank')::int = 1 and (o -> 'top' -> 0 ->> 'me')::boolean and jsonb_array_length(o -> 'top') = 3, 'Cy sees herself first: ' || o::text;
  raise notice 'OK 0022: weekly top 10 per level (this Japan week only); "show me" off = not shown to others, sees own rank';
end $$;
reset role;
do $$
begin
  assert (select lifetime from public.credit_totals('00000000-0000-0000-0000-0000000001e0')) >= 10, 'fishing credits count toward levels';
end $$;
set role anon;
select pg_temp.expect_error($$select public.fishing_overview('N5')$$, 'permission denied');
select pg_temp.expect_error($$select public.start_fishing('N5')$$, 'permission denied');
reset role;

reset role;
revoke all on function public.start_fishing(text), public.finish_fishing(uuid, jsonb), public.fishing_overview(text) from authenticated;

-- =====================================================================
-- 0023: Kanji Fishing new rules — access, 10 credits a round, kg by level,
-- storage, weekly kg ranking, wrong fish −3 s, old version switched off
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001f0', 'f2-low@test.dev', '{"first_name":"Low","last_name":"Angler"}'),
  ('00000000-0000-0000-0000-0000000001f1', 'f2-pro@test.dev', '{"first_name":"Pro","last_name":"Angler"}'),
  ('00000000-0000-0000-0000-0000000001f2', 'f2-two@test.dev', '{"first_name":"Two","last_name":"Angler"}'),
  ('00000000-0000-0000-0000-0000000001f3', 'f2-adm@test.dev', '{"first_name":"Adm","last_name":"Angler"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000001f3';
-- Pro and Two are level 5+ (lifetime 5,000) with 25 credits to spend; Low has 100 credits but a low level
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason) values
  ('00000000-0000-0000-0000-0000000001f0', 100, 100, 'admin_add', 'test'),
  ('00000000-0000-0000-0000-0000000001f1', 25, 5000, 'admin_add', 'test'),
  ('00000000-0000-0000-0000-0000000001f2', 25, 5000, 'admin_add', 'test');
insert into public.questions (id, level, category, question_type, prompt, correct_answer, wrong_answers) values
  ('T-F2-N1-1', 'N1', 'kanji', 'reading', '貢献', 'こうけん', '{こうげん,くけん,こけん}'),
  ('T-F2-N3-1', 'N3', 'kanji', 'reading', '経験', 'けいけん', '{けいげん,きょうけん,けけん}')
on conflict (id) do nothing;
-- earlier sections leave only 2 test levels: set 6 so 5,000 lifetime is level 6 and 100 is level 1
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$ begin perform public.admin_save_growth_levels('[{"level":1,"name":"L1","min_lifetime_credits":0},{"level":2,"name":"L2","min_lifetime_credits":200},{"level":3,"name":"L3","min_lifetime_credits":400},{"level":4,"name":"L4","min_lifetime_credits":800},{"level":5,"name":"L5","min_lifetime_credits":1600},{"level":6,"name":"L6","min_lifetime_credits":3200}]'); end $$;
reset role;
create temp table f2_g (who text, id uuid, words jsonb);
grant select, insert, delete, update on f2_g to authenticated;

select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
set role authenticated;
select pg_temp.expect_error($$select public.start_fishing('N5')$$, 'permission denied');
select pg_temp.expect_error($$select * from public.fishing_catches$$, 'permission denied');
do $$ begin assert public.fishing_status() ->> 'access' = 'locked' and (public.fishing_status() ->> 'min_level')::int = 5
             and (public.fishing_status() ->> 'cost')::int = 10, public.fishing_status()::text; end $$;
select pg_temp.expect_error($$select public.request_fishing_access()$$, 'fishing_locked');
select pg_temp.expect_error($$select public.start_fishing_round()$$, 'fishing_locked');

select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
do $$
begin
  assert public.fishing_status() ->> 'access' = 'none' and (public.fishing_status() ->> 'level')::int >= 5, public.fishing_status()::text;
  assert public.request_fishing_access() = 'pending';
  assert public.fishing_status() ->> 'access' = 'pending';
end $$;
select pg_temp.expect_error($$select public.start_fishing_round()$$, 'fishing_no_access');
select pg_temp.expect_error($$select public.admin_decide_fishing('x', true)$$, 'admin_only');
select pg_temp.expect_error($$select public.admin_set_fishing_auto_approve(true)$$, 'admin_only');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$
declare o jsonb := public.admin_fishing_overview();
begin
  assert not (o ->> 'auto_approve')::boolean and jsonb_array_length(o -> 'people') = 1 and o -> 'people' -> 0 ->> 'status' = 'pending', o::text;
  perform public.admin_decide_fishing((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f1'), true);
  assert public.fishing_status() ->> 'access' = 'admin', 'admins always';
  raise notice 'OK 0023: below level 5 locked; level 5+ requests, an admin approves (admins always may play); old free version off';
end $$;

-- Pro pays 10 credits a round (level stays); words from all levels with kg by level
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
do $$
declare r jsonb; before int := (public.fishing_status() ->> 'balance')::int; lv_before int; w jsonb;
begin
  lv_before := (public.fishing_status() ->> 'level')::int;
  assert public.fishing_status() ->> 'access' = 'approved';
  r := public.start_fishing_round();
  insert into f2_g values ('pro1', (r ->> 'game')::uuid, r -> 'words');
  assert (r ->> 'cost')::int = 10 and (r ->> 'balance')::int = before - 10, r::text;
  assert (public.fishing_status() ->> 'balance')::int = before - 10;
  assert (public.fishing_status() ->> 'level')::int = lv_before, 'paying never lowers the level';
  for w in select value from jsonb_array_elements(r -> 'words') loop
    assert w ? 'kg' and w ? 'level' and w ? 'answer', w::text;
    assert (w ->> 'kg')::numeric between
      (case w ->> 'level' when 'N5' then 0.5 when 'N4' then 1 when 'N3' then 2 when 'N2' then 4 else 8 end)
      and (case w ->> 'level' when 'N5' then 2 when 'N4' then 4 when 'N3' then 7 when 'N2' then 12 else 25 end) * (case when (w ->> 'golden')::boolean then 2 else 1 end),
      'kg by level (golden ×2): ' || w::text;
  end loop;
  assert (select count(distinct value ->> 'level') from jsonb_array_elements(r -> 'words')) >= 3, 'mixed levels';
  -- about 1 in 8 golden (once nearly all were: the shuffle's random() was reused)
  assert (select count(*) from jsonb_array_elements(r -> 'words') x where (x.value ->> 'golden')::boolean) <= 16, 'not all golden: ' || r::text;
  assert not exists (select 1 from jsonb_array_elements(r -> 'words') x
                     where not (x.value ->> 'golden')::boolean and (x.value ->> 'kg')::numeric >
                       case x.value ->> 'level' when 'N5' then 2 when 'N4' then 4 when 'N3' then 7 when 'N2' then 12 else 25 end), 'kg matches golden';
  raise notice 'OK 0023: a round costs 10 spendable credits (level unchanged); kanji from all levels; kg by level, golden ×2';
end $$;
select pg_temp.expect_error($$select public.finish_fishing_round((select id from f2_g where who = 'pro1'), '[]')$$, 'fishing_too_early');

-- after 52 s with 1 wrong fish (round 57 s): catch 2, one got away; storage + ranking
reset role;
update public.fishing_games set started_at = now() - interval '52 seconds' where id = (select id from f2_g where who = 'pro1');
set role authenticated;
do $$
declare g f2_g; r jsonb; s jsonb; w1 jsonb; w2 jsonb; w3 jsonb;
begin
  select * into g from f2_g where who = 'pro1';
  w1 := g.words -> 0; w2 := g.words -> 1; w3 := g.words -> 2;
  r := public.finish_fishing_round(g.id, jsonb_build_array(
    jsonb_build_object('q', w1 ->> 'id', 'r', 'c'), jsonb_build_object('q', 'x', 'r', 'w'),
    jsonb_build_object('q', w2 ->> 'id', 'r', 'c'), jsonb_build_object('q', w3 ->> 'id', 'r', 'm'), jsonb_build_object('q', w1 ->> 'id', 'r', 'c')));
  assert (r ->> 'caught')::int = 2 and (r ->> 'missed')::int = 1 and (r ->> 'wrong')::int = 1 and not (r ->> 'game_over')::boolean, r::text;
  assert (r ->> 'kg')::numeric = (w1 ->> 'kg')::numeric + (w2 ->> 'kg')::numeric, 'kg = the two fish: ' || r::text;
  assert (r -> 'heaviest' ->> 'kg')::numeric = greatest((w1 ->> 'kg')::numeric, (w2 ->> 'kg')::numeric) and (r ->> 'record')::boolean;
  assert (r ->> 'rank')::int = 1 and (r ->> 'week_kg')::numeric = (r ->> 'kg')::numeric;
  s := public.my_fish_storage();
  assert (s ->> 'fish')::int = 2 and (s ->> 'kg')::numeric = (r ->> 'kg')::numeric and jsonb_array_length(s -> 'list') = 2, s::text;
  assert s -> 'list' -> 0 ? 'word' and s -> 'list' -> 0 ? 'reading' and s -> 'list' -> 0 ? 'kg' and s -> 'heaviest' ? 'level';
  raise notice 'OK 0023: wrong fish = −3 s (57-s round accepted); catches stored with kg; heaviest + record; this week''s kg and rank';
end $$;
select pg_temp.expect_error($$select public.finish_fishing_round((select id from f2_g where who = 'pro1'), '[]')$$, 'fishing_finished');

-- not enough credits (15 left after the first round → one more, then 5 left)
do $$ begin insert into f2_g values ('pro2', (public.start_fishing_round() ->> 'game')::uuid, null); end $$;
select pg_temp.expect_error($$select public.start_fishing_round()$$, 'fishing_not_enough_credits');

-- Auto-approve: Two (level 5+, no request) can play; declined people can ask again
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$ begin perform public.admin_set_fishing_auto_approve(true); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
do $$ begin assert public.fishing_status() ->> 'access' = 'open'; insert into f2_g values ('two1', (public.start_fishing_round() ->> 'game')::uuid, null); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
do $$ begin assert public.fishing_status() ->> 'access' = 'locked', 'auto-approve still needs level 5'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$
begin
  perform public.admin_set_fishing_auto_approve(false);
  perform public.admin_decide_fishing((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f2'), false);
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
do $$
begin
  assert public.fishing_status() ->> 'access' = 'declined';
  assert public.request_fishing_access() = 'pending', 'declined can ask again';
  raise notice 'OK 0023: not enough credits refused; Auto-approve lets level 5+ in (not below); decline, then ask again';
end $$;

-- weekly Top Fisherman by kg; "show me" off hidden from others; last week not counted
-- (weights chosen so Pro's random catch — 2 fish, 1–100 kg — can't change the order)
reset role;
update public.profiles set show_in_community = false where id = '00000000-0000-0000-0000-0000000001f2';
insert into public.fishing_catches (user_id, word, reading, level, kg, caught_at) values
  ('00000000-0000-0000-0000-0000000001f2', '貢献', 'こうけん', 'N1', 500.0, now() - interval '1 minute'),
  ('00000000-0000-0000-0000-0000000001f0', '山', 'やま', 'N5', 0.5, now() - interval '1 minute'),
  ('00000000-0000-0000-0000-0000000001f0', '川', 'かわ', 'N5', 99.0, now() - interval '9 days');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
set role authenticated;
do $$
declare o jsonb := public.fishing_status();
begin
  assert jsonb_array_length(o -> 'top') = 2 and (o -> 'top' -> 0 ->> 'me')::boolean and (o ->> 'rank')::int = 1, 'Two hidden, Low''s 99 kg was last week: ' || o::text;
  assert not (o -> 'top' -> 0 ? 'first_name');
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
do $$
begin
  assert (public.fishing_status() ->> 'rank')::int = 1 and (public.fishing_status() ->> 'week_kg')::numeric = 500.0, 'Two sees herself first: ' || public.fishing_status()::text;
  raise notice 'OK 0023: Top Fisherman = this week''s total kg; "show me" off hidden from others; last week not counted';
end $$;
reset role;
set role anon;
select pg_temp.expect_error($$select public.fishing_status()$$, 'permission denied');
reset role;

-- =====================================================================
-- 0024: no database function changes rows without WHERE. Supabase refuses
-- an UPDATE / DELETE without WHERE coming from the website ("UPDATE requires
-- a WHERE clause"); the 0023 Auto-approve button failed this way.
-- =====================================================================
reset role;
create or replace function pg_temp.changes_without_where() returns text[] language plpgsql as $f$
declare f record; stmt text; bad text[] := '{}';
begin
  for f in select p.oid::regprocedure::text as name, p.prosrc
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
           where n.nspname = 'public' and l.lanname in ('plpgsql', 'sql') loop
    foreach stmt in array string_to_array(regexp_replace(f.prosrc, '--[^\n]*', '', 'g'), ';') loop
      if (stmt ~* '\mupdate\s+[a-z_."]+\s+(as\s+\w+\s+)?set\M' or stmt ~* '\mdelete\s+from\M') and stmt !~* '\mwhere\M' then
        bad := bad || (f.name || ': ' || left(regexp_replace(btrim(stmt), '\s+', ' ', 'g'), 90));
      end if;
    end loop;
  end loop;
  return bad;
end $f$;
-- the check itself works: a function without WHERE is found
create function public._t_no_where() returns void language plpgsql as $f$
begin
  update public.platform_settings set daily_login_bonus = daily_login_bonus;
end $f$;
do $$ begin assert pg_temp.changes_without_where()::text like '%_t_no_where%', 'the check finds a missing WHERE'; end $$;
drop function public._t_no_where();
do $$
begin
  assert cardinality(pg_temp.changes_without_where()) = 0, 'UPDATE / DELETE without WHERE: ' || array_to_string(pg_temp.changes_without_where(), ' | ');
  raise notice 'OK 0024: no database function changes rows without WHERE (Supabase refuses that from the website)';
end $$;
-- Auto-approve on / off works (only the settings row changes)
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$
begin
  perform public.admin_set_fishing_auto_approve(true);
  assert (public.admin_fishing_overview() ->> 'auto_approve')::boolean;
  perform public.admin_set_fishing_auto_approve(false);
  assert not (public.admin_fishing_overview() ->> 'auto_approve')::boolean;
end $$;
reset role;
do $$ begin assert (select count(*) from public.platform_settings) = 1, 'still one settings row'; end $$;

-- =====================================================================
-- 0025: Kanji Fishing passes — an admin lets someone below level 5 play
-- for a while; when the pass ends the normal rule is back
-- =====================================================================
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
set role authenticated;
do $$ begin assert public.fishing_status() ->> 'access' = 'locked' and public.fishing_status() -> 'pass_until' = 'null'::jsonb, public.fishing_status()::text; end $$;
select pg_temp.expect_error($q$select public.admin_give_fishing_pass('x', now() + interval '1 day')$q$, 'admin_only');
select pg_temp.expect_error($q$select public.admin_end_fishing_pass('x')$q$, 'admin_only');
select pg_temp.expect_error($q$select * from public.fishing_passes$q$, 'permission denied');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
select pg_temp.expect_error($q$select public.admin_give_fishing_pass('nobody_here', now() + interval '1 day')$q$, 'user_not_found');
select pg_temp.expect_error($q$select public.admin_give_fishing_pass((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0'), now() - interval '1 minute')$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_give_fishing_pass((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0'), now() + interval '400 days')$q$, 'invalid_request');
do $$
declare u text := (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0'); o jsonb;
begin
  perform public.admin_give_fishing_pass(u, now() + interval '7 days');
  o := public.admin_fishing_overview();
  assert jsonb_array_length(o -> 'passes') = 1 and o -> 'passes' -> 0 ->> 'username' = u
         and (o -> 'passes' -> 0 ->> 'level')::int < 5 and o -> 'passes' -> 0 ? 'given_by', o::text;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
do $$
declare r jsonb;
begin
  assert public.fishing_status() ->> 'access' = 'approved'
         and (public.fishing_status() ->> 'pass_until')::timestamptz > now() + interval '6 days', public.fishing_status()::text;
  assert (public.fishing_status() ->> 'level')::int < 5, 'still below level 5';
  r := public.start_fishing_round();
  assert (r ->> 'cost')::int = 10 and jsonb_array_length(r -> 'words') > 0, r::text;
  raise notice 'OK 0025: an admin gives a 7-day pass; below level 5 the person can play (pays 10 credits as usual)';
end $$;
-- the pass runs out → locked again
reset role;
update public.fishing_passes set until = now() - interval '1 minute' where user_id = '00000000-0000-0000-0000-0000000001f0';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
do $$ begin assert public.fishing_status() ->> 'access' = 'locked' and public.fishing_status() -> 'pass_until' = 'null'::jsonb, public.fishing_status()::text; end $$;
select pg_temp.expect_error($q$select public.start_fishing_round()$q$, 'fishing_locked');
-- a new pass, then ended early; both logged
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$
declare u text := (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0');
begin
  assert jsonb_array_length(public.admin_fishing_overview() -> 'passes') = 0, 'an ended pass is not listed';
  perform public.admin_give_fishing_pass(u, now() + interval '1 day');
  assert jsonb_array_length(public.admin_fishing_overview() -> 'passes') = 1;
  perform public.admin_end_fishing_pass(u);
  assert jsonb_array_length(public.admin_fishing_overview() -> 'passes') = 0;
end $$;
reset role;
do $$
begin
  assert (select count(*) from public.admin_logs where action = 'fishing_pass_given') = 2
         and (select count(*) from public.admin_logs where action = 'fishing_pass_ended') = 1, 'passes logged';
  assert not exists (select 1 from public.fishing_passes), 'ended pass removed';
  raise notice 'OK 0025: when the pass ends the normal rule is back (locked); end a pass early; every pass logged; admin only';
end $$;
set role anon;
select pg_temp.expect_error($q$select public.admin_give_fishing_pass('x', now() + interval '1 day')$q$, 'permission denied');
reset role;

-- 0025: "Ask for a pass" (below the level), admin declines or gives a pass
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
set role authenticated;
do $$ begin assert public.fishing_status() -> 'pass_request' = 'null'::jsonb, public.fishing_status()::text; end $$;
select pg_temp.expect_error($q$select * from public.fishing_pass_requests$q$, 'permission denied');
select pg_temp.expect_error($q$select public.admin_decline_fishing_pass('x')$q$, 'admin_only');
do $$
begin
  assert public.request_fishing_pass() = 'pending';
  assert public.request_fishing_pass() = 'pending', 'asking twice is fine';
  assert public.fishing_status() -> 'pass_request' ->> 'status' = 'pending', public.fishing_status()::text;
end $$;
-- level 5+ people ask to play instead; people who can play get their access back
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
do $$ begin assert public.request_fishing_pass() = 'approved'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
select pg_temp.expect_error($q$select public.request_fishing_pass()$q$, 'invalid_request');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$
declare u text := (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0'); o jsonb := public.admin_fishing_overview();
begin
  assert jsonb_array_length(o -> 'pass_requests') = 1 and o -> 'pass_requests' -> 0 ->> 'username' = u
         and (o -> 'pass_requests' -> 0 ->> 'level')::int < 5, o::text;
  perform public.admin_decline_fishing_pass(u);
  assert jsonb_array_length(public.admin_fishing_overview() -> 'pass_requests') = 0, 'declined: not waiting any more';
end $$;
select pg_temp.expect_error($q$select public.admin_decline_fishing_pass((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0'))$q$, 'request_not_found');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
do $$
begin
  assert public.fishing_status() -> 'pass_request' ->> 'status' = 'declined'
         and (public.fishing_status() -> 'pass_request' ->> 'ask_after')::timestamptz > now() + interval '23 hours', public.fishing_status()::text;
end $$;
select pg_temp.expect_error($q$select public.request_fishing_pass()$q$, 'fishing_pass_wait');
-- a day later they can ask again; giving a pass answers the request
reset role;
update public.fishing_pass_requests set decided_at = now() - interval '25 hours' where user_id = '00000000-0000-0000-0000-0000000001f0';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
do $$ begin assert public.fishing_status() -> 'pass_request' = 'null'::jsonb; assert public.request_fishing_pass() = 'pending'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$ begin perform public.admin_give_fishing_pass((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0'), now() + interval '1 day'); end $$;
reset role;
do $$
begin
  assert (select status from public.fishing_pass_requests where user_id = '00000000-0000-0000-0000-0000000001f0') = 'given';
  assert (select count(*) from public.admin_logs where action = 'fishing_pass_declined') = 1, 'decline logged';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
do $$
begin
  assert public.fishing_status() ->> 'access' = 'approved' and public.fishing_status() -> 'pass_request' = 'null'::jsonb, public.fishing_status()::text;
  raise notice 'OK 0025: below level 5 "Ask for a pass" → admin declines (ask again after a day) or gives a pass; level 5+ ask to play instead';
end $$;
reset role;

-- =====================================================================
-- 0026: Notifications — the bell (saved ones + events + meeting rooms +
-- the pass reminder), red number until the page is opened
-- =====================================================================
-- the admin was told about each pass request and request to play
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
select pg_temp.expect_error($q$select * from public.notifications$q$, 'permission denied');
select pg_temp.expect_error($q$select * from public.notification_seen$q$, 'permission denied');
select pg_temp.expect_error($q$select public._notify('00000000-0000-0000-0000-0000000001f0', 'x')$q$, 'permission denied');
do $$
declare
  low text := (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0');
  pro text := (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f1');
  items jsonb := public.my_notifications() -> 'items';
begin
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'fishing_pass_request' and i ->> 'actor' = low) = 2, items::text;
  assert exists (select 1 from jsonb_array_elements(items) i where i ->> 'kind' = 'fishing_play_request' and i ->> 'actor' = pro), items::text;
  assert public.my_notification_count() >= 3, 'red number for the admin';
end $$;
-- the person was told the answers (the expired-pass change in the 0025 test is not "given")
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
do $$
declare items jsonb := public.my_notifications() -> 'items';
begin
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'fishing_pass_given') = 3, items::text;
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'fishing_pass_ended') = 1, items::text;
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'fishing_pass_declined') = 1, items::text;
  assert (select i -> 'data' ->> 'until' from jsonb_array_elements(items) i where i ->> 'kind' = 'fishing_pass_given' order by i ->> 'at' desc limit 1)::timestamptz > now(), 'pass end in the notification';
  assert (select bool_and((i ->> 'new')::boolean) from jsonb_array_elements(items) i where i ->> 'kind' like 'fishing%'), 'new before the page is opened';
  assert public.my_notification_count() = (select count(*) from jsonb_array_elements(items) i where (i ->> 'new')::boolean), 'red number = new ones';
  assert public.my_notification_count() >= 5;
  -- opening the page: nothing new any more
  perform public.mark_notifications_seen();
  assert public.my_notification_count() = 0;
  assert not (select bool_or((i ->> 'new')::boolean) from jsonb_array_elements(public.my_notifications() -> 'items') i), 'seen';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
do $$
declare items jsonb := public.my_notifications() -> 'items';
begin
  assert exists (select 1 from jsonb_array_elements(items) i where i ->> 'kind' = 'fishing_play_approved'), items::text;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
do $$ begin assert exists (select 1 from jsonb_array_elements(public.my_notifications() -> 'items') i where i ->> 'kind' = 'fishing_play_declined'); end $$;
-- pass reminder: one day before the end of a longer pass
reset role;
update public.fishing_passes set given_at = now() - interval '6 days', until = now() + interval '20 hours'
where user_id = '00000000-0000-0000-0000-0000000001f0';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
do $$
declare items jsonb := public.my_notifications() -> 'items';
begin
  assert exists (select 1 from jsonb_array_elements(items) i
                 where i ->> 'kind' = 'fishing_pass_ending' and (i -> 'data' ->> 'until')::timestamptz > now()), items::text;
end $$;
reset role;
delete from public.fishing_passes where user_id = '00000000-0000-0000-0000-0000000001f0';
-- friends: a request (taken back = gone), then accepted
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
do $$ begin perform public.send_friend_request((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f2')); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
do $$
declare pro text := (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f1');
begin
  assert exists (select 1 from jsonb_array_elements(public.my_notifications() -> 'items') i where i ->> 'kind' = 'friend_request' and i ->> 'actor' = pro);
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
do $$ begin perform public.cancel_friend_request((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f2')); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
do $$ begin assert not exists (select 1 from jsonb_array_elements(public.my_notifications() -> 'items') i where i ->> 'kind' = 'friend_request'), 'taken back'; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
do $$ begin perform public.send_friend_request((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f2')); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
do $$ begin perform public.respond_friend_request((select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f1'), true); end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f1');
do $$
declare two text := (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f2');
begin
  assert exists (select 1 from jsonb_array_elements(public.my_notifications() -> 'items') i where i ->> 'kind' = 'friend_accepted' and i ->> 'actor' = two);
  raise notice 'OK 0026: Kanji Fishing requests reach every admin; answers, pass end reminder and friends reach the person; red number until the page is opened';
end $$;
-- a new level (with the Kanji Fishing hint at level 5), badges (not silent ones)
reset role;
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason)
values ('00000000-0000-0000-0000-0000000001f0', 0, 5000, 'admin_add', 'test');
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason)
values ('00000000-0000-0000-0000-0000000001f0', 0, 1, 'admin_add', 'test');
insert into public.badge_awards (user_id, badge_id) values ('00000000-0000-0000-0000-0000000001f0', 'quiz-1');
insert into public.badge_awards (user_id, badge_id, silent) values ('00000000-0000-0000-0000-0000000001f0', 'quiz-10', true);
-- an event for everyone, a draft and a later one; a meeting room for students and a closed one
insert into public.events (title, category, audience, status, created_by, created_by_role, publish_at) values
  ('Notif test event', 'event', 'everyone', 'published', '00000000-0000-0000-0000-0000000001f3', 'admin', now() - interval '1 minute'),
  ('Notif draft', 'event', 'everyone', 'draft', '00000000-0000-0000-0000-0000000001f3', 'admin', now() - interval '1 minute'),
  ('Notif later', 'announcement', 'everyone', 'published', '00000000-0000-0000-0000-0000000001f3', 'admin', now() + interval '1 day');
insert into public.meeting_rooms (title, audience_roles, created_by) values
  ('Notif room', '{student}', '00000000-0000-0000-0000-0000000001f3');
insert into public.meeting_rooms (title, audience_roles, created_by, status, closed_at) values
  ('Notif closed room', '{student}', '00000000-0000-0000-0000-0000000001f3', 'closed', now());
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
set role authenticated;
do $$
declare items jsonb := public.my_notifications() -> 'items';
begin
  -- the +1 credit after it is not another level
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'level_up' and (i -> 'data' ->> 'level')::int >= 5) = 1, items::text;
  assert (select (i -> 'data' ->> 'fishing')::boolean and i -> 'data' ? 'name'
          from jsonb_array_elements(items) i where i ->> 'kind' = 'level_up' and (i -> 'data' ->> 'level')::int >= 5), items::text;
  assert not (select bool_or((i -> 'data' ->> 'fishing')::boolean) from jsonb_array_elements(items) i
              where i ->> 'kind' = 'level_up' and (i -> 'data' ->> 'level')::int < 5), 'fishing hint only at level 5';
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'badge') = 1
         and exists (select 1 from jsonb_array_elements(items) i where i ->> 'kind' = 'badge' and i -> 'data' ->> 'badge' = 'quiz-1'), items::text;
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'event' and i -> 'data' ->> 'title' like 'Notif%') = 1
         and exists (select 1 from jsonb_array_elements(items) i where i ->> 'kind' = 'event' and i -> 'data' ->> 'title' = 'Notif test event'), items::text;
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'meeting' and i -> 'data' ->> 'title' like 'Notif%') = 1
         and exists (select 1 from jsonb_array_elements(items) i where i ->> 'kind' = 'meeting' and i -> 'data' ->> 'title' = 'Notif room'), items::text;
  assert (select bool_and((i ->> 'new')::boolean) from jsonb_array_elements(items) i
          where i ->> 'kind' = 'badge' or (i -> 'data' ->> 'level')::int >= 5 or i -> 'data' ->> 'title' like 'Notif%'), 'level, badge, event, room are new';
  assert public.my_notification_count() = (select count(*) from jsonb_array_elements(items) i where (i ->> 'new')::boolean), 'red number';
  assert (select bool_and(a >= b) from (
            select (i ->> 'at')::timestamptz a, lead((i ->> 'at')::timestamptz) over (order by n) b
            from jsonb_array_elements(items) with ordinality x(i, n)) t where b is not null), 'newest first';
  raise notice 'OK 0026: new level (Kanji Fishing hint), badge (silent ones skipped), published events and open meeting rooms for me (drafts, later events, closed rooms not)';
end $$;
-- the admin who made the event and the room is not told about them
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$ begin assert not exists (select 1 from jsonb_array_elements(public.my_notifications() -> 'items') i where i -> 'data' ->> 'title' like 'Notif%'); end $$;
-- a suspended account sees nothing; logged-out visitors can't call these
reset role;
update public.profiles set status = 'suspended' where id = '00000000-0000-0000-0000-0000000001f2';
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f2');
set role authenticated;
do $$ begin assert public.my_notification_count() = 0; end $$;
select pg_temp.expect_error($q$select public.my_notifications()$q$, 'account_suspended');
reset role;
update public.profiles set status = 'active' where id = '00000000-0000-0000-0000-0000000001f2';
set role anon;
select pg_temp.expect_error($q$select public.my_notifications()$q$, 'permission denied');
select pg_temp.expect_error($q$select public.my_notification_count()$q$, 'permission denied');
select pg_temp.expect_error($q$select public.mark_notifications_seen()$q$, 'permission denied');
reset role;
-- a notification that can't be saved never stops the real action
alter table public.notifications add constraint t_block_badge check (kind <> 'badge') not valid;
insert into public.badge_awards (user_id, badge_id) values ('00000000-0000-0000-0000-0000000001f0', 'quiz-50');
do $$
begin
  assert exists (select 1 from public.badge_awards where user_id = '00000000-0000-0000-0000-0000000001f0' and badge_id = 'quiz-50'), 'badge saved anyway';
  assert not exists (select 1 from public.notifications where kind = 'badge' and data ->> 'badge' = 'quiz-50');
end $$;
alter table public.notifications drop constraint t_block_badge;
do $$ begin raise notice 'OK 0026: only your own notifications; no table access; suspended = nothing; visitors refused; a failed notification never stops the action'; end $$;

-- =====================================================================
-- 0027: Contact Us messages — anyone can send (with spam limits); only
-- admins read them (🔔), mark done / new, delete (logged)
-- =====================================================================
reset role;
select set_config('request.jwt.claims', '{}', false);
set role anon;
select pg_temp.expect_error($q$select * from public.contact_messages$q$, 'permission denied');
select pg_temp.expect_error($q$select public.admin_contact_messages()$q$, 'permission denied');
select pg_temp.expect_error($q$select public.admin_set_contact_status(1, 'done')$q$, 'permission denied');
select pg_temp.expect_error($q$select public.admin_delete_contact_message(1)$q$, 'permission denied');
select pg_temp.expect_error($q$select public.send_contact_message('  ', 'a@b.co', 'question', 'Hello there, a question')$q$, 'contact_invalid_name');
select pg_temp.expect_error($q$select public.send_contact_message(repeat('x', 81), 'a@b.co', 'question', 'Hello there, a question')$q$, 'contact_invalid_name');
select pg_temp.expect_error($q$select public.send_contact_message('Sita', 'not-an-email', 'question', 'Hello there, a question')$q$, 'contact_invalid_email');
select pg_temp.expect_error($q$select public.send_contact_message('Sita', 'sita @example.com', 'question', 'Hello there, a question')$q$, 'contact_invalid_email');
select pg_temp.expect_error($q$select public.send_contact_message('Sita', 'sita@example.com', 'billing', 'Hello there, a question')$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.send_contact_message('Sita', 'sita@example.com', 'question', '  short    ')$q$, 'contact_message_length');
select pg_temp.expect_error($q$select public.send_contact_message('Sita', 'sita@example.com', 'question', repeat('a', 3001))$q$, 'contact_message_length');
do $$
declare v bigint;
begin
  v := public.send_contact_message('  Sita   Sharma ', ' Sita@Example.com ', 'question', '  How do I change my JLPT level?  ', 'ne');
  assert v > 0;
  perform public.send_contact_message('Sita', 'sita@example.com', 'problem', 'Second message here', 'xx');
  perform public.send_contact_message('Sita', 'SITA@example.com', 'other', 'Third message here!');
end $$;
-- a 4th from the same address within an hour
select pg_temp.expect_error($q$select public.send_contact_message('Sita', 'sita@example.com', 'other', 'Fourth message here')$q$, 'contact_too_many');
reset role;
do $$
begin
  assert (select count(*) from public.contact_messages where email = 'sita@example.com') = 3;
  assert exists (select 1 from public.contact_messages
                 where name = 'Sita Sharma' and message = 'How do I change my JLPT level?' and lang = 'ne'
                   and topic = 'question' and user_id is null and status = 'new');
  assert exists (select 1 from public.contact_messages where message = 'Second message here' and lang = 'en'), 'unknown language = en';
end $$;
-- logged in: linked to the account; 3 an hour per account, even with other addresses
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f0');
set role authenticated;
select pg_temp.expect_error($q$select public.admin_contact_messages()$q$, 'admin_only');
select pg_temp.expect_error($q$select public.admin_set_contact_status(1, 'done')$q$, 'admin_only');
select pg_temp.expect_error($q$select public.admin_delete_contact_message(1)$q$, 'admin_only');
select pg_temp.expect_error($q$select * from public.contact_messages$q$, 'permission denied');
do $$
begin
  perform public.send_contact_message('Low Student', 'low1@example.com', 'school', 'Our school wants to use Gakuzen');
  perform public.send_contact_message('Low Student', 'low2@example.com', 'school', 'Our school wants to use Gakuzen');
  perform public.send_contact_message('Low Student', 'low3@example.com', 'partnership', 'Our school wants to use Gakuzen');
end $$;
select pg_temp.expect_error($q$select public.send_contact_message('Low Student', 'low4@example.com', 'school', 'Our school wants to use Gakuzen')$q$, 'contact_too_many');
do $$ begin raise notice 'OK 0027: anyone can send a Contact message (name, valid email, topic, 10–3000 characters); 3 an hour per address or account; only admins can read them'; end $$;
-- the whole site: at most 30 in 10 minutes
reset role;
insert into public.contact_messages (name, email, topic, message, created_at)
select 'Flood', 'flood' || g || '@example.com', 'other', 'Flood message number ' || g, now() - interval '1 minute'
from generate_series(1, 30) g;
select set_config('request.jwt.claims', '{}', false);
set role anon;
select pg_temp.expect_error($q$select public.send_contact_message('New person', 'new@example.com', 'question', 'A normal question here')$q$, 'contact_too_many');
reset role;
update public.contact_messages set created_at = now() - interval '11 minutes' where name = 'Flood';
set role anon;
do $$ begin perform public.send_contact_message('New person', 'new@example.com', 'question', 'A normal question here'); end $$;
reset role;
delete from public.contact_messages where name = 'Flood';
-- admin: a 🔔 for each one, the list, done / new again, delete (logged)
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$
declare
  low text := (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f0');
  r jsonb := public.admin_contact_messages();
  items jsonb := public.my_notifications() -> 'items';
  v_id bigint;
begin
  assert (r -> 'counts' ->> 'new')::int = 7 and (r -> 'counts' ->> 'done')::int = 0 and (r -> 'counts' ->> 'all')::int = 7, r::text;
  assert jsonb_array_length(r -> 'items') = 7, r::text;
  assert (r -> 'items' -> 0 ->> 'name') = 'New person', 'newest first';
  assert (select count(*) from jsonb_array_elements(r -> 'items') i where i ->> 'username' = low and i ->> 'email' like 'low%') = 3, r::text;
  assert (select bool_and(i ->> 'username' is null) from jsonb_array_elements(r -> 'items') i where i ->> 'email' like 'sita%'), 'visitors have no account';
  assert (select count(*) from jsonb_array_elements(items) i where i ->> 'kind' = 'contact_message') = 7, items::text;
  assert exists (select 1 from jsonb_array_elements(items) i
                 where i ->> 'kind' = 'contact_message' and i -> 'data' ->> 'name' = 'Sita Sharma' and i -> 'data' ->> 'topic' = 'question'
                   and (i -> 'data' ->> 'id')::bigint > 0 and (i ->> 'new')::boolean), items::text;
  v_id := (select (i ->> 'id')::bigint from jsonb_array_elements(r -> 'items') i where i ->> 'name' = 'Sita Sharma');
  perform public.admin_set_contact_status(v_id, 'done');
  r := public.admin_contact_messages('done');
  assert jsonb_array_length(r -> 'items') = 1 and (r -> 'items' -> 0 ->> 'id')::bigint = v_id
         and r -> 'items' -> 0 ->> 'done_by' = (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f3')
         and (r -> 'items' -> 0 ->> 'done_at')::timestamptz <= now(), r::text;
  assert (r -> 'counts' ->> 'new')::int = 6 and (r -> 'counts' ->> 'done')::int = 1, r::text;
  assert jsonb_array_length(public.admin_contact_messages(null) -> 'items') = 7, 'all';
  assert jsonb_array_length(public.admin_contact_messages('new') -> 'items') = 6, 'new';
  perform public.admin_set_contact_status(v_id, 'new');
  r := public.admin_contact_messages();
  assert (r -> 'counts' ->> 'done')::int = 0;
  assert (select i ->> 'done_at' from jsonb_array_elements(r -> 'items') i where (i ->> 'id')::bigint = v_id) is null, 'reopened';
  perform public.admin_delete_contact_message((select (i ->> 'id')::bigint from jsonb_array_elements(r -> 'items') i where i ->> 'name' = 'New person'));
  assert (public.admin_contact_messages(null) -> 'counts' ->> 'all')::int = 6, 'deleted';
end $$;
select pg_temp.expect_error($q$select public.admin_set_contact_status(999999, 'done')$q$, 'message_not_found');
select pg_temp.expect_error($q$select public.admin_set_contact_status(1, 'spam')$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_delete_contact_message(999999)$q$, 'message_not_found');
reset role;
do $$
begin
  assert (select count(*) from public.admin_logs where action = 'contact_message_done') = 1;
  assert (select count(*) from public.admin_logs where action = 'contact_message_reopened') = 1;
  assert (select count(*) from public.admin_logs where action = 'contact_message_deleted' and not details ? 'message') = 1, 'deleted (logged without the text)';
  raise notice 'OK 0027: whole-site limit (30 in 10 minutes); admins get a 🔔 per message, see the newest first with the account (if any), mark done / new and delete — all logged';
end $$;

-- =====================================================================
-- 0028: "Welcome to Gakuzen" at most once every 3 hours per account
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000281', 'wel-1@test.dev', '{"first_name":"Wel","last_name":"One"}'),
  ('00000000-0000-0000-0000-000000000282', 'wel-2@test.dev', '{"first_name":"Wel","last_name":"Two"}');
-- nobody can read or change the table directly; visitors can't call the function
select set_config('request.jwt.claims', '{}', false);
set role anon;
select pg_temp.expect_error($q$select * from public.welcome_seen$q$, 'permission denied');
select pg_temp.expect_error($q$select public.mark_welcome_seen()$q$, 'permission denied');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000281');
set role authenticated;
select pg_temp.expect_error($q$select * from public.welcome_seen$q$, 'permission denied');
select pg_temp.expect_error($q$insert into public.welcome_seen (user_id) values ('00000000-0000-0000-0000-000000000281')$q$, 'permission denied');
select pg_temp.expect_error($q$update public.welcome_seen set seen_at = now() - interval '1 day'$q$, 'permission denied');
do $$
begin
  assert public.mark_welcome_seen() = true, 'first time: play it';
  assert public.mark_welcome_seen() = false, 'right after: not again (reload, other device, other tab)';
end $$;
-- another account is not affected
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000282');
set role authenticated;
do $$ begin assert public.mark_welcome_seen() = true, 'each account has its own 3 hours'; end $$;
-- 2 h 59 min later: still not; 3 hours later: again (once)
reset role;
update public.welcome_seen set seen_at = now() - interval '2 hours 59 minutes' where user_id = '00000000-0000-0000-0000-000000000281';
select pg_temp.as_user('00000000-0000-0000-0000-000000000281');
set role authenticated;
do $$ begin assert public.mark_welcome_seen() = false, 'under 3 hours'; end $$;
reset role;
update public.welcome_seen set seen_at = now() - interval '3 hours' where user_id = '00000000-0000-0000-0000-000000000281';
select pg_temp.as_user('00000000-0000-0000-0000-000000000281');
set role authenticated;
do $$
begin
  assert public.mark_welcome_seen() = true, '3 hours later: play it again';
  assert public.mark_welcome_seen() = false, 'and only once';
end $$;
reset role;
do $$
begin
  assert (select seen_at from public.welcome_seen where user_id = '00000000-0000-0000-0000-000000000281') > now() - interval '1 minute', 'time saved';
  assert (select count(*) from public.welcome_seen where user_id in ('00000000-0000-0000-0000-000000000281', '00000000-0000-0000-0000-000000000282')) = 2, 'one row per account';
end $$;
-- a suspended account gets an error (the dashboard then shows nothing)
update public.profiles set status = 'suspended' where id = '00000000-0000-0000-0000-000000000282';
update public.welcome_seen set seen_at = now() - interval '4 hours' where user_id = '00000000-0000-0000-0000-000000000282';
select pg_temp.as_user('00000000-0000-0000-0000-000000000282');
set role authenticated;
select pg_temp.expect_error($q$select public.mark_welcome_seen()$q$, 'account_suspended');
reset role;
update public.profiles set status = 'active' where id = '00000000-0000-0000-0000-000000000282';
-- deleting an account deletes its row
delete from auth.users where id = '00000000-0000-0000-0000-000000000282';
do $$
begin
  assert not exists (select 1 from public.welcome_seen where user_id = '00000000-0000-0000-0000-000000000282'), 'removed with the account';
  raise notice 'OK 0028: welcome at most once every 3 hours per account (any device); private table; suspended = error; removed with the account';
end $$;

-- =====================================================================
-- 0029: welcome settings (Admin → Welcome Animation): on/off, seconds, hours
-- =====================================================================
reset role;
do $$
begin
  assert (select welcome_enabled and welcome_seconds = 4 and welcome_every_hours = 3 from public.platform_settings where id), 'defaults: on, 4 s, every 3 h';
end $$;
-- visitors and students can't change them; students can read them (the dashboard needs the length)
select set_config('request.jwt.claims', '{}', false);
set role anon;
select pg_temp.expect_error($q$select public.admin_set_welcome_settings(true, 4, 3)$q$, 'permission denied');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000281');
set role authenticated;
select pg_temp.expect_error($q$select public.admin_set_welcome_settings(false, 4, 3)$q$, 'admin_only');
select pg_temp.expect_error($q$update public.platform_settings set welcome_enabled = false where id$q$, 'permission denied');
do $$ begin assert (select welcome_seconds from public.platform_settings) = 4, 'students can read the length'; end $$;
-- the admin: values outside the limits are refused
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
select pg_temp.expect_error($q$select public.admin_set_welcome_settings(true, 1, 3)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_welcome_settings(true, 11, 3)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_welcome_settings(true, 4, 0)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_welcome_settings(true, 4, 169)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_welcome_settings(null, 4, 3)$q$, 'invalid_request');
-- every hour, 6 seconds
select public.admin_set_welcome_settings(true, 6, 1);
reset role;
do $$ begin assert (select welcome_enabled and welcome_seconds = 6 and welcome_every_hours = 1 from public.platform_settings where id), 'saved'; end $$;
update public.welcome_seen set seen_at = now() - interval '61 minutes' where user_id = '00000000-0000-0000-0000-000000000281';
select pg_temp.as_user('00000000-0000-0000-0000-000000000281');
set role authenticated;
do $$
begin
  assert public.mark_welcome_seen() = true, 'every hour: due after 61 minutes';
  assert public.mark_welcome_seen() = false, 'then not again';
end $$;
-- turned off: never plays, nothing recorded
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
select public.admin_set_welcome_settings(false, 6, 1);
reset role;
update public.welcome_seen set seen_at = now() - interval '5 hours' where user_id = '00000000-0000-0000-0000-000000000281';
select pg_temp.as_user('00000000-0000-0000-0000-000000000281');
set role authenticated;
do $$ begin assert public.mark_welcome_seen() = false, 'off: never plays'; end $$;
reset role;
do $$ begin assert (select seen_at from public.welcome_seen where user_id = '00000000-0000-0000-0000-000000000281') < now() - interval '4 hours', 'off: nothing recorded'; end $$;
-- back on with the defaults; the changes are in the Admin Log
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
select public.admin_set_welcome_settings(true, 4, 3);
reset role;
do $$
begin
  assert (select count(*) from public.admin_logs where action = 'welcome_settings') = 3, 'logged';
  assert exists (select 1 from public.admin_logs where action = 'welcome_settings'
                 and details = '{"on": false, "seconds": 6, "every_hours": 1}'::jsonb), 'log details';
  raise notice 'OK 0029: admin sets the welcome on/off, 2–10 seconds and every 1–168 hours (logged); students can only read them; off = never plays';
end $$;

-- =====================================================================
-- 0030: Aquarium — add caught fish (credits), feed (credits, time, strength),
-- fish die when time runs out; admin prices + overview
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000301', 'aq-1@test.dev', '{"first_name":"Aqua","last_name":"One"}'),
  ('00000000-0000-0000-0000-000000000302', 'aq-2@test.dev', '{"first_name":"Aqua","last_name":"Two"}');
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, idempotency_key)
values ('00000000-0000-0000-0000-000000000301', 410, 410, 'admin_add', 'test', 'aq-test-1'),
       ('00000000-0000-0000-0000-000000000302', 50, 50, 'admin_add', 'test', 'aq-test-2');
insert into public.fishing_catches (user_id, word, reading, level, kg, golden) values
  ('00000000-0000-0000-0000-000000000301', '日', 'にち', 'N5', 1.2, false),
  ('00000000-0000-0000-0000-000000000301', '海', 'うみ', 'N4', 3.5, true),
  ('00000000-0000-0000-0000-000000000301', '魚', 'さかな', 'N5', 0.8, false),
  ('00000000-0000-0000-0000-000000000302', '川', 'かわ', 'N5', 1.0, false);
create temp table aq_ids as select c.id, c.word from public.fishing_catches c where c.word in ('日', '海', '魚', '川') and c.user_id::text like '%30_';
grant select on aq_ids to authenticated;
-- visitors: nothing; table closed to everyone
select set_config('request.jwt.claims', '{}', false);
set role anon;
select pg_temp.expect_error($q$select public.my_aquarium()$q$, 'permission denied');
select pg_temp.expect_error($q$select public.get_aquarium('x')$q$, 'permission denied');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000301');
set role authenticated;
select pg_temp.expect_error($q$select * from public.aquarium_fish$q$, 'permission denied');
select pg_temp.expect_error($q$select public._aquarium_settings()$q$, 'permission denied');
select pg_temp.expect_error($q$select public.admin_aquarium_overview()$q$, 'admin_only');
select pg_temp.expect_error($q$select public.admin_set_aquarium_settings(0, 0, 24, 168)$q$, 'admin_only');
do $$
declare r jsonb; v_balance int;
begin
  r := public.my_aquarium();
  assert r -> 'settings' = '{"fish_cost": 200, "feed_cost": 3, "feed_hours": 24, "max_hours": 168}'::jsonb, r::text;
  assert (r ->> 'balance')::int = 410 and jsonb_array_length(r -> 'fish') = 0 and jsonb_array_length(r -> 'catches') = 3, r::text;
  assert r -> 'catches' -> 0 ->> 'word' = '海', 'golden first';
  -- add two fish (200 each)
  r := public.aquarium_add_fish((select id from aq_ids where word = '海'));
  assert (r ->> 'balance')::int = 210 and (r ->> 'cost')::int = 200 and (r -> 'fish' ->> 'alive')::boolean
         and (r -> 'fish' ->> 'feeds')::int = 0 and (r -> 'fish' ->> 'golden')::boolean, r::text;
  assert (r -> 'fish' ->> 'fed_until')::timestamptz between now() + interval '23 hours 59 minutes' and now() + interval '24 hours 1 minute', 'starts with one feed of time';
  r := public.aquarium_add_fish((select id from aq_ids where word = '日'));
  assert (r ->> 'balance')::int = 10;
  r := public.my_aquarium();
  assert jsonb_array_length(r -> 'fish') = 2 and jsonb_array_length(r -> 'catches') = 1, 'added fish leave the list';
end $$;
reset role;
create temp table aq_fish as select id, word from public.aquarium_fish;
grant select on aq_fish to authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000301');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_add_fish((select id from aq_ids where word = '日'))$q$, 'aquarium_already_added');
select pg_temp.expect_error($q$select public.aquarium_add_fish((select id from aq_ids where word = '魚'))$q$, 'aquarium_not_enough_credits');
select pg_temp.expect_error($q$select public.aquarium_add_fish((select id from aq_ids where word = '川'))$q$, 'aquarium_fish_not_found');
-- feed: −3, +24 h, +1 strength
do $$
declare r jsonb; v_id bigint := (select id from aq_fish where word = '日'); v_before timestamptz;
begin
  v_before := (select (f ->> 'fed_until')::timestamptz from jsonb_array_elements(public.my_aquarium() -> 'fish') f where (f ->> 'id')::bigint = v_id);
  r := public.aquarium_feed(v_id);
  assert (r ->> 'balance')::int = 7 and (r ->> 'cost')::int = 3 and (r -> 'fish' ->> 'feeds')::int = 1, r::text;
  assert (r -> 'fish' ->> 'fed_until')::timestamptz = v_before + interval '24 hours', 'adds 24 hours';
  r := public.aquarium_feed(v_id);
  r := public.aquarium_feed(v_id);
  assert (r ->> 'balance')::int = 1 and (r -> 'fish' ->> 'feeds')::int = 3, r::text;
end $$;
select pg_temp.expect_error($q$select public.aquarium_feed((select id from aq_fish where word = '日'))$q$, 'aquarium_not_enough_credits');
-- someone else's fish can't be fed
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000302');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_feed((select id from aq_fish where word = '日'))$q$, 'aquarium_fish_not_found');
-- the profile view: living fish only, no times or ids of catches
do $$
declare r jsonb := public.get_aquarium('aqua_one');
begin
  assert r is not null and not (r ->> 'mine')::boolean and jsonb_array_length(r -> 'fish') = 2 and (r ->> 'dead')::int = 0, r::text;
  assert not (r -> 'fish' -> 0 ? 'fed_until'), 'no timers for others';
  assert public.get_aquarium('nobody_here') is null;
end $$;
-- full: can't feed past 7 days ahead; dead fish can't be fed
reset role;
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, idempotency_key)
values ('00000000-0000-0000-0000-000000000301', 100, 100, 'admin_add', 'test', 'aq-test-3');
update public.aquarium_fish set fed_until = now() + interval '160 hours' where word = '日';
update public.aquarium_fish set fed_until = now() - interval '1 minute' where word = '海';
select pg_temp.as_user('00000000-0000-0000-0000-000000000301');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_feed((select id from aq_fish where word = '日'))$q$, 'aquarium_fish_full');
select pg_temp.expect_error($q$select public.aquarium_feed((select id from aq_fish where word = '海'))$q$, 'aquarium_fish_dead');
do $$
declare r jsonb;
begin
  r := public.my_aquarium();
  assert (r -> 'fish' -> 0 ->> 'word') = '日' and (r -> 'fish' -> 0 ->> 'alive')::boolean, 'alive first';
  assert not (r -> 'fish' -> 1 ->> 'alive')::boolean, 'dead fish stay (memorial)';
  assert (public.get_aquarium('aqua_one') ->> 'dead')::int = 1 and jsonb_array_length(public.get_aquarium('aqua_one') -> 'fish') = 1;
  assert (public.get_aquarium('aqua_one') ->> 'mine')::boolean;
end $$;
-- partly full: the time is capped at 7 days ahead
reset role;
update public.aquarium_fish set fed_until = now() + interval '150 hours' where word = '日';
select pg_temp.as_user('00000000-0000-0000-0000-000000000301');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_feed((select id from aq_fish where word = '日'))$q$, 'aquarium_fish_full');
reset role;
update public.aquarium_fish set fed_until = now() + interval '140 hours' where word = '日';
select pg_temp.as_user('00000000-0000-0000-0000-000000000301');
set role authenticated;
do $$
declare r jsonb := public.aquarium_feed((select id from aq_fish where word = '日'));
begin
  assert (r -> 'fish' ->> 'fed_until')::timestamptz between now() + interval '163 hours 59 minutes' and now() + interval '164 hours 1 minute', r::text;
end $$;
-- admin: prices, overview, logged
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
select pg_temp.expect_error($q$select public.admin_set_aquarium_settings(200, 3, 48, 24)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_aquarium_settings(-1, 3, 24, 168)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_aquarium_settings(200, 3, 0, 168)$q$, 'invalid_request');
select public.admin_set_aquarium_settings(50, 1, 12, 48);
do $$
declare r jsonb := public.admin_aquarium_overview();
begin
  assert r -> 'settings' = '{"fish_cost": 50, "feed_cost": 1, "feed_hours": 12, "max_hours": 48}'::jsonb, r::text;
  assert (r -> 'totals' ->> 'aquariums')::int = 1 and (r -> 'totals' ->> 'alive')::int = 1 and (r -> 'totals' ->> 'dead')::int = 1, r::text;
  assert (r -> 'totals' ->> 'credits')::int = 400 + 3 * 4 and (r -> 'totals' ->> 'feeds')::int = 4, r::text;
  assert r -> 'aquariums' -> 0 ->> 'username' = 'aqua_one' and (r -> 'aquariums' -> 0 ->> 'alive')::int = 1, r::text;
  assert r -> 'strongest' -> 0 ->> 'word' = '日' and (r -> 'strongest' -> 0 ->> 'feeds')::int = 4, r::text;
  assert r -> 'dead_fish' -> 0 ->> 'word' = '海' and r -> 'dead_fish' -> 0 ->> 'username' = 'aqua_one', r::text;
end $$;
select public.admin_set_aquarium_settings(200, 3, 24, 168);
reset role;
do $$
begin
  assert (select count(*) from public.admin_logs where action = 'aquarium_settings') = 2, 'logged';
  assert (select count(*) from public.credit_transactions where kind = 'aquarium') = 6, 'every spend recorded';
  assert (select lifetime from public.credit_totals('00000000-0000-0000-0000-000000000301')) = 510, 'spending never lowers growth';
  raise notice 'OK 0030: aquarium — add caught fish (200), feed (−3, +24 h, +1 strength, max 7 days), dead fish stay, only my fish; admin prices (checked, logged) + overview';
end $$;
-- a suspended account can't use it
update public.profiles set status = 'suspended' where id = '00000000-0000-0000-0000-000000000302';
select pg_temp.as_user('00000000-0000-0000-0000-000000000302');
set role authenticated;
select pg_temp.expect_error($q$select public.my_aquarium()$q$, 'account_suspended');
reset role;
update public.profiles set status = 'active' where id = '00000000-0000-0000-0000-000000000302';

-- =====================================================================
-- 0031: more badges — numbers for the new badge series
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000311', 'bd-1@test.dev', '{"first_name":"Badge","last_name":"One"}'),
  ('00000000-0000-0000-0000-000000000312', 'bd-2@test.dev', '{"first_name":"Badge","last_name":"Two"}');
-- fishing: this week One has the most kg; 60 days ago Two had the most
insert into public.fishing_catches (user_id, word, reading, level, kg, golden, caught_at) values
  ('00000000-0000-0000-0000-000000000311', '一', 'いち', 'N5', 50.0, false, now()),
  ('00000000-0000-0000-0000-000000000311', '二', 'に', 'N5', 60.5, true, now()),
  ('00000000-0000-0000-0000-000000000312', '三', 'さん', 'N5', 100.0, false, now()), -- big enough to beat other tests' fish on any weekday
  ('00000000-0000-0000-0000-000000000311', '四', 'よん', 'N5', 1.0, false, now() - interval '60 days'),
  ('00000000-0000-0000-0000-000000000312', '五', 'ご', 'N5', 9.0, false, now() - interval '60 days');
-- aquarium: A lived 35 days (dead), B and C alive; at most 2 alive at the same time
insert into public.aquarium_fish (user_id, word, reading, level, kg, golden, feeds, added_at, last_fed_at, fed_until) values
  ('00000000-0000-0000-0000-000000000311', 'A', 'a', 'N5', 1, false, 12, now() - interval '40 days', now() - interval '6 days', now() - interval '5 days'),
  ('00000000-0000-0000-0000-000000000311', 'B', 'b', 'N5', 1, false, 3, now() - interval '10 days', now(), now() + interval '1 day'),
  ('00000000-0000-0000-0000-000000000311', 'C', 'c', 'N5', 1, false, 1, now() - interval '3 days', now(), now() + interval '2 days');
insert into public.friendships (requester, addressee, status, responded_at)
values ('00000000-0000-0000-0000-000000000311', '00000000-0000-0000-0000-000000000312', 'accepted', now());
-- flashcards: 3 days in a row, a 0-card day, then 1 day
insert into public.flashcard_days (user_id, day, cards) values
  ('00000000-0000-0000-0000-000000000311', public.tokyo_today() - 10, 20),
  ('00000000-0000-0000-0000-000000000311', public.tokyo_today() - 9, 15),
  ('00000000-0000-0000-0000-000000000311', public.tokyo_today() - 8, 10),
  ('00000000-0000-0000-0000-000000000311', public.tokyo_today() - 7, 0),
  ('00000000-0000-0000-0000-000000000311', public.tokyo_today() - 5, 5);
select pg_temp.as_user('00000000-0000-0000-0000-000000000312');
set role authenticated;
do $$
declare r jsonb := public.get_badge_extras('badge_one');
begin
  assert (r -> 'fish' ->> 'count')::int = 3 and (r -> 'fish' ->> 'kg')::numeric = 111.5 and (r -> 'fish' ->> 'golden')::int = 1, r::text;
  assert (r -> 'fish' ->> 'top_weeks')::int = 1, 'top fisherman this week only: ' || r::text;
  assert (public.get_badge_extras('badge_two') -> 'fish' ->> 'top_weeks')::int = 1, 'Two was top last week';
  assert (r -> 'aquarium' ->> 'added')::int = 3 and (r -> 'aquarium' ->> 'strongest')::int = 12, r::text;
  assert (r -> 'aquarium' ->> 'longest_days')::int = 35, r::text;
  assert (r -> 'aquarium' ->> 'most_alive')::int = 2, r::text;
  assert (r ->> 'friends')::int = 1 and (public.get_badge_extras('BADGE_TWO') ->> 'friends')::int = 1, r::text;
  assert (r -> 'cards' ->> 'reviewed')::int = 50 and (r -> 'cards' ->> 'best_streak')::int = 3, r::text;
  -- nothing yet → zeros
  r := public.get_badge_extras('badge_two');
  assert (r -> 'aquarium' ->> 'added')::int = 0 and (r -> 'aquarium' ->> 'most_alive')::int = 0 and (r -> 'cards' ->> 'best_streak')::int = 0, r::text;
  assert public.get_badge_extras('nobody_here') is null;
  raise notice 'OK 0031: badge numbers — fish, kg, golden, Top Fisherman weeks, aquarium (added, strongest, longest life, most alive at once), friends, flashcards (reviewed, best streak)';
end $$;
reset role;
-- a hidden person is not Top Fisherman for others; visitors can't call it
update public.profiles set show_in_community = false where id = '00000000-0000-0000-0000-000000000311';
select pg_temp.as_user('00000000-0000-0000-0000-000000000312');
set role authenticated;
do $$ begin
  assert (public.get_badge_extras('badge_two') -> 'fish' ->> 'top_weeks')::int = 2, 'with One hidden, Two leads both weeks';
end $$;
reset role;
update public.profiles set show_in_community = true where id = '00000000-0000-0000-0000-000000000311';
select set_config('request.jwt.claims', '{}', false);
set role anon;
select pg_temp.expect_error($q$select public.get_badge_extras('badge_one')$q$, 'permission denied');
reset role;

-- =====================================================================
-- 0032: Kanji Fishing battle — invite, shared pond, finish, history, admin list
-- =====================================================================
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000321', 'bt-1@test.dev', '{"first_name":"Bat","last_name":"One"}'),
  ('00000000-0000-0000-0000-000000000322', 'bt-2@test.dev', '{"first_name":"Bat","last_name":"Two"}'),
  ('00000000-0000-0000-0000-000000000323', 'bt-3@test.dev', '{"first_name":"Bat","last_name":"Three"}');
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, idempotency_key)
values ('00000000-0000-0000-0000-000000000321', 100, 100, 'admin_add', 'test', 'bt-test-1'),
       ('00000000-0000-0000-0000-000000000322', 100, 100, 'admin_add', 'test', 'bt-test-2'),
       ('00000000-0000-0000-0000-000000000323', 100, 100, 'admin_add', 'test', 'bt-test-3');
insert into public.friendships (requester, addressee, status, responded_at)
values ('00000000-0000-0000-0000-000000000321', '00000000-0000-0000-0000-000000000322', 'accepted', now());
create temp table bt_save as select fishing_auto_approve, fishing_min_level from public.platform_settings limit 1;
update public.platform_settings set fishing_auto_approve = true, fishing_min_level = 1 where true;
create temp table bt (k text primary key, id uuid);
grant all on bt to authenticated;
-- visitors: nothing; tables closed
select set_config('request.jwt.claims', '{}', false);
set role anon;
select pg_temp.expect_error($q$select public.battle_invite('bat_two', 'ALL')$q$, 'permission denied');
select pg_temp.expect_error($q$select public.my_battles()$q$, 'permission denied');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000321');
set role authenticated;
select pg_temp.expect_error($q$select * from public.fishing_battles$q$, 'permission denied');
select pg_temp.expect_error($q$select * from public.fishing_battle_catches$q$, 'permission denied');
-- not a friend / bad level / offline
select pg_temp.expect_error($q$select public.battle_invite('bat_three', 'ALL')$q$, 'battle_not_friend');
select pg_temp.expect_error($q$select public.battle_invite('bat_two', 'N9')$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.battle_invite('bat_two', 'ALL')$q$, 'battle_friend_offline');
reset role;
insert into public.user_presence (user_id, last_seen_at) values
  ('00000000-0000-0000-0000-000000000321', now()), ('00000000-0000-0000-0000-000000000322', now())
on conflict (user_id) do update set last_seen_at = now();
select pg_temp.as_user('00000000-0000-0000-0000-000000000321');
set role authenticated;
do $$
declare f jsonb := public.battle_friends();
begin
  assert jsonb_array_length(f) = 1 and f -> 0 ->> 'username' = 'bat_two' and (f -> 0 ->> 'online')::boolean and (f -> 0 ->> 'can_fish')::boolean, f::text;
end $$;
insert into bt values ('b1', public.battle_invite('bat_two', 'ALL'));
select pg_temp.expect_error($q$select public.battle_invite('bat_two', 'N5')$q$, 'battle_busy');
select pg_temp.expect_error($q$select public.battle_respond((select id from bt where k = 'b1'), true)$q$, 'battle_not_found');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000322');
set role authenticated;
do $$
declare i jsonb := public.my_battle_invite();
declare r jsonb;
begin
  assert i ->> 'from' = 'bat_one' and i ->> 'level' = 'ALL' and (i ->> 'expires_in')::numeric between 50 and 60, i::text;
  r := public.battle_respond((select id from bt where k = 'b1'), true);
  assert r ->> 'status' = 'playing' and r ->> 'opponent' = 'bat_one' and (r ->> 'starts_in')::numeric between 3 and 5, r::text;
  assert r -> 'word' = 'null'::jsonb and (r ->> 'balance')::int = 90, 'no kanji before the start; paid 10: ' || r::text;
  assert (public.my_battle_invite() ->> 'playing')::boolean, 'back to the battle';
end $$;
reset role;
do $$ begin
  assert (select spendable from public.credit_totals('00000000-0000-0000-0000-000000000321')) = 90, 'inviter paid 10';
end $$;
-- start now
update public.fishing_battles set started_at = now() - interval '1 second', idx_since = now() - interval '1 second', ends_at = now() + interval '59 seconds'
where id = (select id from bt where k = 'b1');
select pg_temp.as_user('00000000-0000-0000-0000-000000000322');
set role authenticated;
do $$
declare r jsonb := public.battle_catch((select id from bt where k = 'b1'), 0);
begin
  assert (r ->> 'got')::boolean and (r ->> 'idx')::int = 1 and (r ->> 'my_fish')::int = 1 and (r ->> 'my_kg')::numeric > 0, r::text;
  assert (r -> 'catches' -> 0 ->> 'me')::boolean and r -> 'word' ->> 'answer' is not null, r::text;
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000321');
set role authenticated;
do $$
declare r jsonb := public.battle_catch((select id from bt where k = 'b1'), 0);
begin
  assert not (r ->> 'got')::boolean and (r ->> 'their_fish')::int = 1 and not (r -> 'catches' -> 0 ->> 'me')::boolean, 'too late: ' || r::text;
  r := public.battle_catch((select id from bt where k = 'b1'), 1);
  assert (r ->> 'got')::boolean and (r ->> 'my_fish')::int = 1 and (r ->> 'idx')::int = 2, r::text;
  r := public.battle_wrong((select id from bt where k = 'b1'));
  assert (r ->> 'stun_left')::numeric > 2, r::text;
  r := public.battle_catch((select id from bt where k = 'b1'), 2);
  assert not (r ->> 'got')::boolean and (r ->> 'idx')::int = 2, 'stunned: ' || r::text;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.fishing_catches where user_id in ('00000000-0000-0000-0000-000000000321', '00000000-0000-0000-0000-000000000322')) = 2,
    'caught fish go to the storage';
end $$;
-- a kanji nobody catches swims away after 8 s
update public.fishing_battles set idx_since = now() - interval '17 seconds', invitee_stun = null where id = (select id from bt where k = 'b1');
select pg_temp.as_user('00000000-0000-0000-0000-000000000322');
set role authenticated;
do $$ begin
  assert (public.battle_state((select id from bt where k = 'b1')) ->> 'idx')::int = 4, 'two kanji swam away';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000323');
set role authenticated;
select pg_temp.expect_error($q$select public.battle_state((select id from bt where k = 'b1'))$q$, 'battle_not_found');
select pg_temp.expect_error($q$select public.battle_catch((select id from bt where k = 'b1'), 4)$q$, 'battle_not_found');
reset role;
-- time up: most kg wins (Two's fish weighs 1 kg more)
update public.fishing_battles set invitee_kg = inviter_kg + 1, ends_at = now() - interval '1 second' where id = (select id from bt where k = 'b1');
select pg_temp.as_user('00000000-0000-0000-0000-000000000321');
set role authenticated;
do $$
declare r jsonb := public.battle_state((select id from bt where k = 'b1'));
declare h jsonb;
begin
  assert r ->> 'status' = 'finished' and r ->> 'result' = 'loss' and not (r ->> 'forfeit')::boolean, r::text;
  h := public.my_battles();
  assert (h ->> 'played')::int = 1 and (h ->> 'wins')::int = 0 and h -> 'list' -> 0 ->> 'opponent' = 'bat_two' and h -> 'list' -> 0 ->> 'result' = 'loss', h::text;
  assert public.battle_catch((select id from bt where k = 'b1'), 4) ->> 'got' = 'false', 'no catches after the end';
end $$;
-- decline, cancel, expiry
insert into bt values ('b2', public.battle_invite('bat_two', 'N5'));
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000322');
set role authenticated;
do $$ begin
  assert public.battle_respond((select id from bt where k = 'b2'), false) ->> 'status' = 'declined';
  assert public.my_battle_invite() is null;
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000321');
set role authenticated;
insert into bt values ('b3', public.battle_invite('bat_two', 'N5'));
do $$ begin
  assert public.battle_quit((select id from bt where k = 'b3')) ->> 'status' = 'cancelled';
end $$;
insert into bt values ('b4', public.battle_invite('bat_two', 'ALL'));
reset role;
update public.fishing_battles set expires_at = now() - interval '1 second' where id = (select id from bt where k = 'b4');
select pg_temp.as_user('00000000-0000-0000-0000-000000000322');
set role authenticated;
select pg_temp.expect_error($q$select public.battle_respond((select id from bt where k = 'b4'), true)$q$, 'battle_expired');
-- forfeit: someone who quits loses (even with more kg); someone who disappears loses
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000321');
set role authenticated;
insert into bt values ('b5', public.battle_invite('bat_two', 'ALL'));
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000322');
set role authenticated;
select public.battle_respond((select id from bt where k = 'b5'), true);
do $$ begin
  assert public.battle_quit((select id from bt where k = 'b5')) ->> 'result' = 'loss';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000321');
set role authenticated;
insert into bt values ('b6', public.battle_invite('bat_two', 'ALL'));
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000322');
set role authenticated;
select public.battle_respond((select id from bt where k = 'b6'), true);
reset role;
update public.fishing_battles set started_at = now() - interval '30 seconds', ends_at = now() + interval '30 seconds',
  idx_since = now(), invitee_seen = now() - interval '20 seconds', invitee_kg = 50
where id = (select id from bt where k = 'b6');
select pg_temp.as_user('00000000-0000-0000-0000-000000000321');
set role authenticated;
do $$
declare r jsonb := public.battle_state((select id from bt where k = 'b6'));
declare h jsonb := public.my_battles();
begin
  assert r ->> 'result' = 'win' and (r ->> 'forfeit')::boolean, 'Two disappeared: ' || r::text;
  assert (h ->> 'played')::int = 3 and (h ->> 'wins')::int = 2, h::text;
  assert (public.get_badge_extras('bat_one') -> 'battle' ->> 'wins')::int = 2 and (public.get_badge_extras('bat_two') -> 'battle' ->> 'played')::int = 3,
    'badge numbers';
end $$;
select pg_temp.expect_error($q$select public.admin_battle_suspects()$q$, 'admin_only');
reset role;
do $$ begin
  assert (select spendable from public.credit_totals('00000000-0000-0000-0000-000000000322')) = 70, 'three battles played = 30 credits';
end $$;
-- admin: bat_one beat bat_two 2 of 3, both by forfeit → listed
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$
declare r jsonb := public.admin_battle_suspects(30);
begin
  assert jsonb_array_length(r) = 1 and r -> 0 ->> 'winner' = 'bat_one' and r -> 0 ->> 'loser' = 'bat_two', r::text;
  assert (r -> 0 ->> 'battles')::int = 3 and (r -> 0 ->> 'wins')::int = 2 and (r -> 0 ->> 'losses')::int = 1 and (r -> 0 ->> 'forfeits')::int = 2, r::text;
  assert r -> 0 -> 'reasons' ? 'many_forfeits', r::text;
  raise notice 'OK 0032: fishing battle — friends online only, invite/decline/cancel/expire, both pay 10, shared pond (first catch wins, too late, wrong = 3 s stun, kanji swim away after 8 s), fish to storage, most kg wins, quit/disappear loses, history, badge numbers, admin farming list';
end $$;
reset role;
update public.platform_settings set fishing_auto_approve = (select fishing_auto_approve from bt_save), fishing_min_level = (select fishing_min_level from bt_save) where true;

-- ---------------------------------------------------------------------
-- 0033: 2 wrong fish = game over; Admin → Kanji Fishing results
-- ---------------------------------------------------------------------
reset role;
create temp table go_save as select fishing_auto_approve, fishing_min_level from public.platform_settings;
update public.platform_settings set fishing_auto_approve = true, fishing_min_level = 1 where true;
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, idempotency_key)
values ('00000000-0000-0000-0000-000000000323', 100, 100, 'admin_add', 'test', 'go-test-1');
create temp table go_g (who text primary key, id uuid, words jsonb);
grant all on go_g to authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000323');
set role authenticated;
do $$
declare r jsonb;
begin
  r := public.start_fishing_round(); insert into go_g values ('a', (r ->> 'game')::uuid, r -> 'words');
  r := public.start_fishing_round(); insert into go_g values ('b', (r ->> 'game')::uuid, r -> 'words');
end $$;
-- one wrong fish right away: still too early to finish
select pg_temp.expect_error($q$select public.finish_fishing_round((select id from go_g where who = 'b'), '[{"q":"x","r":"w"}]')$q$, 'fishing_too_early');
do $$
declare g go_g; r jsonb; w1 jsonb; w2 jsonb;
begin
  select * into g from go_g where who = 'a';
  w1 := g.words -> 0; w2 := g.words -> 1;
  -- caught one, 2 wrong (game over, a few seconds in), then fishing on is ignored
  r := public.finish_fishing_round(g.id, jsonb_build_array(
    jsonb_build_object('q', w1 ->> 'id', 'r', 'c'), jsonb_build_object('q', 'x', 'r', 'w'), jsonb_build_object('q', 'x', 'r', 'w'),
    jsonb_build_object('q', w2 ->> 'id', 'r', 'c'), jsonb_build_object('q', 'x', 'r', 'w')));
  assert (r ->> 'game_over')::boolean and (r ->> 'wrong')::int = 2 and (r ->> 'caught')::int = 1, r::text;
  assert (r ->> 'kg')::numeric = (w1 ->> 'kg')::numeric, 'only the fish before game over: ' || r::text;
  raise notice 'OK 0033: 2 wrong fish = game over (early finish accepted, fish before it kept, nothing after it counts)';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.fishing_catches where game_id = (select id from go_g where who = 'a')) = 1;
  assert (select wrong from public.fishing_games where id = (select id from go_g where who = 'a')) = 2;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000323');
set role authenticated;
-- students cannot see the admin results
select pg_temp.expect_error($q$select public.admin_fishing_results()$q$, 'admin_only');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$
declare a jsonb := public.admin_fishing_results(); r jsonb; b jsonb; s jsonb; x jsonb;
begin
  assert (a ->> 'total')::int >= 3 and jsonb_array_length(a -> 'list') = (a ->> 'total')::int, a::text;
  -- newest first
  assert (a -> 'list' -> 0 ->> 'at')::timestamptz >= (a -> 'list' -> 1 ->> 'at')::timestamptz;
  r := public.admin_fishing_results('round', (select username from public.profiles where id = '00000000-0000-0000-0000-000000000323'));
  assert (r ->> 'total')::int = 1, r::text;  -- round b is not finished
  x := r -> 'list' -> 0;
  assert x ->> 'kind' = 'round' and (x ->> 'game_over')::boolean and x -> 'players' -> 0 ->> 'wrong' = '2'
     and (x -> 'players' -> 0 ->> 'fish')::int = 1 and (x -> 'players' -> 0 ->> 'credits')::int = 10, x::text;
  b := public.admin_fishing_results('battle');
  assert (b ->> 'total')::int >= 1 and not exists (select 1 from jsonb_array_elements(b -> 'list') e where e.value ->> 'kind' <> 'battle'), b::text;
  x := b -> 'list' -> 0;
  assert jsonb_array_length(x -> 'players') = 2 and x ? 'result' and x -> 'players' -> 0 ? 'kg' and x -> 'players' -> 0 ? 'winner', x::text;
  assert (x -> 'players' -> 0 ->> 'credits')::int = 10, 'battle cost: ' || x::text;
  s := public.admin_fishing_results('all', 'BAT_T');  -- case-insensitive part of a name
  assert (s ->> 'total')::int >= 1 and not exists (select 1 from jsonb_array_elements(s -> 'list') e
     where not exists (select 1 from jsonb_array_elements(e.value -> 'players') p where p.value ->> 'username' ilike '%bat_t%')), s::text;
  assert jsonb_array_length(public.admin_fishing_results('all', null, 1) -> 'list') = 1, 'limit';
  assert (public.admin_fishing_results('all', 'nobody-like-this') ->> 'total')::int = 0;
  raise notice 'OK 0033: admin results — every finished round and battle, newest first, filter rounds/battles, search by username, cost';
end $$;
reset role;
update public.platform_settings set fishing_auto_approve = (select fishing_auto_approve from go_save), fishing_min_level = (select fishing_min_level from go_save) where true;

-- ---------------------------------------------------------------------
-- 0034: special event species — library, events, catching, collection
-- ---------------------------------------------------------------------
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000341', 'sp-1@test.dev', '{"first_name":"Spe","last_name":"One"}'),
  ('00000000-0000-0000-0000-000000000342', 'sp-2@test.dev', '{"first_name":"Spe","last_name":"Two"}');
update public.profiles set goal_level = 'N5' where id in ('00000000-0000-0000-0000-000000000341', '00000000-0000-0000-0000-000000000342');
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, idempotency_key)
values ('00000000-0000-0000-0000-000000000341', 200, 200, 'admin_add', 'test', 'sp-test-1'),
       ('00000000-0000-0000-0000-000000000342', 200, 200, 'admin_add', 'test', 'sp-test-2');
create temp table sp_save as select fishing_auto_approve, fishing_min_level from public.platform_settings;
update public.platform_settings set fishing_auto_approve = true, fishing_min_level = 1 where true;
do $$ begin
  assert (select count(*) from public.species) = 100, 'the first 100 species';
  assert (select image from public.species where id = 44) = '/species/044.png';
  assert (select rarity from public.species where id = 44) = 'legendary';
end $$;
create temp table sp_x (k text primary key, v text);
grant all on sp_x to authenticated;

-- students: no admin functions, an empty collection, no events yet
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
select pg_temp.expect_error($q$select public.admin_species_list()$q$, 'admin_only');
select pg_temp.expect_error($q$select public.admin_save_species(null, 'X', '', 'fish', 'common', '/species/x.png')$q$, 'admin_only');
select pg_temp.expect_error($q$select public.admin_species_events()$q$, 'admin_only');
select pg_temp.expect_error($q$select public.species_roll('solo', gen_random_uuid())$q$, 'round_not_found');
select pg_temp.expect_error($q$select * from public.species$q$, 'permission denied');
do $$
declare c jsonb := public.my_species_collection();
begin
  assert jsonb_array_length(c -> 'species') = 100 and (c ->> 'collected')::int = 0, c::text;
  assert jsonb_array_length(public.my_species_events()) = 0;
end $$;

-- admin: library + an event (live) and a test-only event
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$
declare l jsonb := public.admin_species_list(); s jsonb; e jsonb;
begin
  assert jsonb_array_length(l) = 100 and l -> 0 ? 'caught', 'library';
  s := public.admin_save_species(null, 'Test Turtle', 'テスト亀', 'glide', 'rare', 'https://example.com/t.png');
  assert (s ->> 'id')::int = 101 and s ->> 'name_ja' = 'テスト亀', s::text;
  s := public.admin_save_species(101, 'Test Turtle', 'テスト亀', 'glide', 'epic', 'https://example.com/t.png', true);
  assert s ->> 'rarity' = 'epic' and (s ->> 'hidden')::boolean, s::text;
  e := public.admin_save_species_event(null, 'Sakura Festival', 'Catch them!', now() - interval '1 hour', now() + interval '1 day', 'live',
    '[{"species":44,"one_in":1,"total_limit":1,"bonus_credits":20,"notify":true,"places":"solo"},
      {"species":1,"one_in":1,"per_player":1,"notify":true},
      {"species":101,"one_in":1}]'::jsonb);
  insert into sp_x values ('ev', e ->> 'id');
  assert e ->> 'state' = 'live' and jsonb_array_length(e -> 'items') = 3, e::text;
  -- the 🔔 only stays on for legendary species
  assert (select bool_and(((i ->> 'notify')::boolean) = (i -> 'species' ->> 'rarity' = 'legendary')) from jsonb_array_elements(e -> 'items') i), e::text;
  e := public.admin_save_species_event(null, 'Secret test', '', now() - interval '1 hour', now() + interval '1 day', 'test', '[{"species":2,"one_in":1}]');
  insert into sp_x values ('test', e ->> 'id');
  assert e ->> 'state' = 'test';
  assert jsonb_array_length(public.my_species_events()) = 2, 'admins see test events';
end $$;
select pg_temp.expect_error($q$select public.admin_save_species(null, 'sakura koi', '', 'fish', 'common', '/species/011.png')$q$, 'species_name_taken');
select pg_temp.expect_error($q$select public.admin_save_species(null, 'Bad', '', 'fish', 'common', 'javascript:alert(1)')$q$, 'species_image_check');
select pg_temp.expect_error($q$select public.admin_save_species_event(null, 'Bad', '', now(), now() - interval '1 hour', 'live', '[]')$q$, 'invalid_dates');

-- who / where rules
reset role;
do $$
declare i public.species_event_items;
begin
  select * into i from public.species_event_items where event_id = (select v from sp_x where k = 'ev')::uuid and species_id = 44;
  assert public._species_item_open(i, '00000000-0000-0000-0000-000000000341', 'solo');
  assert not public._species_item_open(i, '00000000-0000-0000-0000-000000000341', 'battle'), 'solo only';
  i.who := 'class'; i.class_id := '00000000-0000-0000-0000-00000000c001';
  assert not public._species_item_open(i, '00000000-0000-0000-0000-000000000341', 'solo'), 'not in the class';
  i.who := 'level'; i.min_level := 999;
  assert not public._species_item_open(i, '00000000-0000-0000-0000-000000000341', 'solo'), 'level too low';
  select * into i from public.species_event_items where event_id = (select v from sp_x where k = 'test')::uuid;
  assert not public._species_item_open(i, '00000000-0000-0000-0000-000000000341', 'solo'), 'test events: admins only';
  assert public._species_item_open(i, '00000000-0000-0000-0000-0000000001f3', 'solo');
  select * into i from public.species_event_items where species_id = 101;
  assert not public._species_item_open(i, '00000000-0000-0000-0000-000000000341', 'solo'), 'hidden species';
end $$;

-- student 1: legendary first (rarest first); a wrong answer lets it go
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
do $$
declare g uuid; r jsonb; r2 jsonb; q jsonb; a jsonb;
begin
  assert jsonb_array_length(public.my_species_events()) = 1, 'students do not see test events';
  g := (public.start_fishing_round() ->> 'game')::uuid;
  r := public.species_roll('solo', g);
  assert r -> 'spawn' -> 'species' ->> 'id' = '44' and (r -> 'spawn' ->> 'at')::int between 8 and 60, r::text;
  r2 := public.species_roll('solo', g);
  assert r2 -> 'spawn' ->> 'id' = r -> 'spawn' ->> 'id', 'one roll per round';
  q := public.species_tap((r -> 'spawn' ->> 'id')::uuid);
  assert q ->> 'level' = 'N5' and (q ->> 'seconds')::int = 10 and jsonb_array_length(q -> 'choices') >= 3 and q ? 'word', q::text;
  assert not q ? 'answer', 'the answer is not sent';
  a := public.species_answer((r -> 'spawn' ->> 'id')::uuid, 'definitely-wrong');
  assert not (a ->> 'caught')::boolean and a ? 'answer', a::text;
  -- next round: it comes again (nobody has it yet)
  g := (public.start_fishing_round() ->> 'game')::uuid;
  r := public.species_roll('solo', g);
  assert r -> 'spawn' -> 'species' ->> 'id' = '44', r::text;
  perform public.species_tap((r -> 'spawn' ->> 'id')::uuid);
  insert into sp_x values ('s1', r -> 'spawn' ->> 'id');
end $$;
select pg_temp.expect_error($q$select public.species_tap((select v from sp_x where k = 's1')::uuid)$q$, 'species_gone');
reset role;
insert into sp_x select 'a1', q.correct_answer from public.species_spawns s join public.questions q on q.id = s.question_id
where s.id = (select v from sp_x where k = 's1')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
do $$
declare a jsonb; c jsonb; g uuid; r jsonb; q jsonb;
begin
  a := public.species_answer((select v from sp_x where k = 's1')::uuid, (select v from sp_x where k = 'a1'));
  assert (a ->> 'caught')::boolean and (a ->> 'first')::boolean and (a ->> 'credits')::int = 20 and (a ->> 'collected')::int = 1, a::text;
  c := public.my_species_collection();
  assert (c ->> 'collected')::int = 1
     and (select (x ->> 'count')::int from jsonb_array_elements(c -> 'species') x where x ->> 'id' = '44') = 1, 'in my collection';
  -- the only legendary is gone: now the common one
  g := (public.start_fishing_round() ->> 'game')::uuid;
  r := public.species_roll('solo', g);
  assert r -> 'spawn' -> 'species' ->> 'id' = '1', r::text;
  insert into sp_x values ('s2', r -> 'spawn' ->> 'id');
  q := public.species_tap((r -> 'spawn' ->> 'id')::uuid);
end $$;
select pg_temp.expect_error($q$select public.species_answer((select v from sp_x where k = 's1')::uuid, 'x')$q$, 'species_gone');
reset role;
-- answered too late (more than 10 s + 3 s)
update public.species_spawns set asked_at = now() - interval '20 seconds' where id = (select v from sp_x where k = 's2')::uuid;
insert into sp_x select 'a2', q.correct_answer from public.species_spawns s join public.questions q on q.id = s.question_id
where s.id = (select v from sp_x where k = 's2')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
do $$
declare a jsonb; g uuid; r jsonb;
begin
  a := public.species_answer((select v from sp_x where k = 's2')::uuid, (select v from sp_x where k = 'a2'));
  assert not (a ->> 'caught')::boolean and (a ->> 'late')::boolean, a::text;
  g := (public.start_fishing_round() ->> 'game')::uuid;
  r := public.species_roll('solo', g);
  assert r -> 'spawn' -> 'species' ->> 'id' = '1', r::text;
  perform public.species_tap((r -> 'spawn' ->> 'id')::uuid);
  insert into sp_x values ('s3', r -> 'spawn' ->> 'id');
end $$;
reset role;
insert into sp_x select 'a3', q.correct_answer from public.species_spawns s join public.questions q on q.id = s.question_id
where s.id = (select v from sp_x where k = 's3')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
do $$
declare a jsonb; g uuid; r jsonb;
begin
  a := public.species_answer((select v from sp_x where k = 's3')::uuid, (select v from sp_x where k = 'a3'));
  assert (a ->> 'caught')::boolean and (a ->> 'credits')::int = 0 and (a ->> 'collected')::int = 2, a::text;
  -- 1 per player reached and the legendary is gone: nothing comes now
  g := (public.start_fishing_round() ->> 'game')::uuid;
  r := public.species_roll('solo', g);
  assert r -> 'spawn' = 'null'::jsonb, r::text;
  assert public.species_roll('solo', g) -> 'spawn' = 'null'::jsonb, 'no second roll';
end $$;
reset role;
do $$ begin
  assert (select spendable_delta from public.credit_transactions where kind = 'species' and user_id = '00000000-0000-0000-0000-000000000341') = 20, 'bonus credits';
  assert (select count(*) from public.notifications where kind = 'species_legendary' and user_id = '00000000-0000-0000-0000-000000000342') = 1, '🔔 legendary to others';
  assert (select count(*) from public.notifications where kind = 'species_legendary' and user_id = '00000000-0000-0000-0000-000000000341') = 0, 'not to the catcher';
  assert (select count(*) from public.notifications where kind = 'species_legendary') = (select count(*) from public.profiles where status = 'active') - 1;
end $$;

-- student 2: the legendary is gone for everyone; the common one comes
select pg_temp.as_user('00000000-0000-0000-0000-000000000342');
set role authenticated;
do $$
declare g uuid := (public.start_fishing_round() ->> 'game')::uuid; r jsonb;
begin
  r := public.species_roll('solo', g);
  assert r -> 'spawn' -> 'species' ->> 'id' = '1', r::text;
end $$;

-- admin: catches list; an event with catches can't be deleted, an empty one can
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$
declare l jsonb := public.admin_species_event_catches((select v from sp_x where k = 'ev')::uuid); e jsonb;
begin
  assert jsonb_array_length(l) = 2 and l -> 0 ->> 'username' is not null, l::text;
  e := public.admin_species_events();
  assert (select (x ->> 'caught')::int from jsonb_array_elements(e -> 'events') x where x ->> 'id' = (select v from sp_x where k = 'ev')) = 2, e::text;
  assert (select (x ->> 'caught')::int from jsonb_array_elements(public.admin_species_list()) x where x ->> 'id' = '44') = 1;
  perform public.admin_delete_species_event((select v from sp_x where k = 'test')::uuid);
  assert jsonb_array_length(public.admin_species_events() -> 'events') = 1;
end $$;
select pg_temp.expect_error($q$select public.admin_delete_species_event((select v from sp_x where k = 'ev')::uuid)$q$, 'event_has_catches');
do $$ begin
  -- switching it off: nothing comes any more, but catches stay
  perform public.admin_save_species_event((select v from sp_x where k = 'ev')::uuid, 'Sakura Festival', '', now() - interval '1 hour', now() + interval '1 day', 'off', '[{"species":1,"one_in":1}]');
  raise notice 'OK 0034: event species — 100 in the library, admin add/edit/hide, live + test-only events, rarest first, 1 roll per round, bonus question (no answer sent, 10 s), wrong/late = escapes, total + per-player limits, bonus credits, 🔔 legendary only, collection book, catches kept (no delete)';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.species_catches) = 2, 'catches kept when an event is edited';
end $$;
update public.platform_settings set fishing_auto_approve = (select fishing_auto_approve from sp_save), fishing_min_level = (select fishing_min_level from sp_save) where true;


-- ---------------------------------------------------------------------
-- 0035: event species in the aquarium — free, one per species, never die, feed once a Japan day
-- ---------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
select pg_temp.expect_error($q$select * from public.aquarium_species$q$, 'permission denied');
select pg_temp.expect_error($q$select public.aquarium_add_species(2)$q$, 'species_not_caught');
do $$
declare m jsonb := public.my_aquarium_species(); a jsonb; b numeric := (public.my_aquarium() ->> 'balance')::numeric;
begin
  assert jsonb_array_length(m -> 'tank') = 0 and jsonb_array_length(m -> 'can_add') = 2, m::text;
  assert m -> 'can_add' -> 0 ->> 'id' = '44', 'rarest first';
  a := public.aquarium_add_species(44);
  assert a -> 'creature' -> 'species' ->> 'id' = '44' and (a -> 'creature' ->> 'feeds')::int = 0
     and not (a -> 'creature' ->> 'fed_today')::boolean, a::text;
  assert (public.my_aquarium() ->> 'balance')::numeric = b, 'adding is free';
  insert into sp_x values ('aq', a -> 'creature' ->> 'id');
  m := public.my_aquarium_species();
  assert jsonb_array_length(m -> 'tank') = 1 and jsonb_array_length(m -> 'can_add') = 1, m::text;
  a := public.aquarium_feed_species((select v from sp_x where k = 'aq')::bigint);
  assert (a -> 'creature' ->> 'feeds')::int = 1 and (a -> 'creature' ->> 'fed_today')::boolean, a::text;
  assert (public.my_aquarium() ->> 'balance')::numeric = b, 'feeding is free';
end $$;
select pg_temp.expect_error($q$select public.aquarium_add_species(44)$q$, 'aquarium_already_added');
select pg_temp.expect_error($q$select public.aquarium_feed_species((select v from sp_x where k = 'aq')::bigint)$q$, 'species_fed_today');
-- someone else can't feed it
reset role;
insert into sp_x select 'u1', username from public.profiles where id = '00000000-0000-0000-0000-000000000341';
select pg_temp.as_user('00000000-0000-0000-0000-000000000342');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_feed_species((select v from sp_x where k = 'aq')::bigint)$q$, 'aquarium_fish_not_found');
do $$
declare g jsonb := public.get_aquarium_species((select v from sp_x where k = 'u1'));
begin
  assert jsonb_array_length(g) = 1 and g -> 0 -> 'species' ->> 'id' = '44' and (g -> 0 ->> 'feeds')::int = 1, g::text;
  assert not (g -> 0 ? 'fed_today'), 'only what the profile needs';
  assert public.get_aquarium_species('nobody_here') is null;
end $$;
reset role;
-- next Japan day: can feed again; full size stops at 30
update public.aquarium_species set last_fed_at = now() - interval '1 day' where id = (select v from sp_x where k = 'aq')::bigint;
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
do $$ begin
  assert (public.aquarium_feed_species((select v from sp_x where k = 'aq')::bigint) -> 'creature' ->> 'feeds')::int = 2;
end $$;
reset role;
update public.aquarium_species set last_fed_at = now() - interval '1 day', feeds = 30 where id = (select v from sp_x where k = 'aq')::bigint;
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_feed_species((select v from sp_x where k = 'aq')::bigint)$q$, 'species_full_grown');
do $$ begin
  raise notice 'OK 0035: event species in the aquarium — free, one per species, rarest first, feed free once a Japan day, full size at 30, only the owner feeds, shown on the profile';
end $$;
reset role;


-- ---------------------------------------------------------------------
-- 0036: Kanji Fishing open days (students only; Japan time; admin settings)
-- ---------------------------------------------------------------------
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000361', 'fd-teacher@test.dev', '{"first_name":"Fd","last_name":"Teacher"}');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-000000000361';
update public.platform_settings set fishing_days_on = true, fishing_days = '{6,7}', fishing_open_from = null, fishing_open_to = null where true;
do $$
declare w jsonb;
begin
  -- Saturday 10:00 Japan: open until Monday 00:00
  w := public._fishing_window('2026-12-12 10:00+09');
  assert (w ->> 'open')::boolean and (w ->> 'closes_at')::timestamptz = '2026-12-14 00:00+09' and w -> 'next_open' = 'null'::jsonb, w::text;
  -- Friday 23:59 Japan (= Friday 20:44 in Nepal): closed, opens Saturday 00:00 Japan
  w := public._fishing_window('2026-12-11 23:59+09');
  assert not (w ->> 'open')::boolean and (w ->> 'next_open')::timestamptz = '2026-12-12 00:00+09', w::text;
  -- Tuesday: closed; Sunday 23:59 open, Monday 00:00 closed
  assert not (public._fishing_window('2026-12-08 12:00+09') ->> 'open')::boolean;
  assert (public._fishing_window('2026-12-13 23:59+09') ->> 'open')::boolean;
  assert not (public._fishing_window('2026-12-14 00:00+09') ->> 'open')::boolean;
  assert (public._fishing_window('2026-12-14 00:00+09') ->> 'next_open')::timestamptz = '2026-12-19 00:00+09';
end $$;
-- opening hours 09:00–21:00
update public.platform_settings set fishing_open_from = '09:00', fishing_open_to = '21:00' where true;
do $$
declare w jsonb;
begin
  w := public._fishing_window('2026-12-12 08:00+09');
  assert not (w ->> 'open')::boolean and (w ->> 'next_open')::timestamptz = '2026-12-12 09:00+09', w::text;
  w := public._fishing_window('2026-12-12 12:00+09');
  assert (w ->> 'open')::boolean and (w ->> 'closes_at')::timestamptz = '2026-12-12 21:00+09' and w ->> 'from' = '09:00', w::text;
  assert (public._fishing_window('2026-12-12 22:00+09') ->> 'next_open')::timestamptz = '2026-12-13 09:00+09';
  assert (public._fishing_window('2026-12-13 22:00+09') ->> 'next_open')::timestamptz = '2026-12-19 09:00+09';
end $$;
-- switched off = always open
update public.platform_settings set fishing_days_on = false where true;
do $$ begin
  assert (public._fishing_window('2026-12-08 03:00+09') ->> 'open')::boolean;
end $$;
-- closed right now (every day except today, all day): students blocked, teachers and admins not
update public.platform_settings set fishing_days_on = true, fishing_open_from = null, fishing_open_to = null,
  fishing_days = array(select d from generate_series(1, 7) d where d <> extract(isodow from now() at time zone 'Asia/Tokyo')::int)
where true;
do $$ begin
  perform public._fishing_require_open('00000000-0000-0000-0000-000000000361');
  perform public._fishing_require_open('00000000-0000-0000-0000-0000000001f3');
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000341');
set role authenticated;
select pg_temp.expect_error($q$select public.start_fishing_round()$q$, 'fishing_closed');
select pg_temp.expect_error($q$select public.battle_invite('sp_two', 'N5')$q$, 'fishing_closed');
select pg_temp.expect_error($q$select public._fishing_window()$q$, 'permission denied');
select pg_temp.expect_error($q$select public.admin_set_fishing_schedule(false, '{6,7}', null, null)$q$, 'admin_only');
do $$
declare w jsonb := public.fishing_schedule();
begin
  assert not (w ->> 'open')::boolean and not (w ->> 'open_for_me')::boolean and not (w ->> 'staff')::boolean, w::text;
  assert (w ->> 'next_open')::timestamptz > now() and (w ->> 'next_open')::timestamptz <= now() + interval '1 day', w::text;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000361');
set role authenticated;
do $$ begin
  assert (public.fishing_schedule() ->> 'open_for_me')::boolean, 'teachers can play';
end $$;
-- admin settings
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$ begin
  assert (public.fishing_schedule() ->> 'open_for_me')::boolean, 'admins can play';
end $$;
select pg_temp.expect_error($q$select public.admin_set_fishing_schedule(true, '{}', null, null)$q$, 'fishing_no_days');
select pg_temp.expect_error($q$select public.admin_set_fishing_schedule(true, '{6,7}', '21:00', '09:00')$q$, 'fishing_bad_hours');
select pg_temp.expect_error($q$select public.admin_set_fishing_schedule(true, '{6,7}', '09:00', null)$q$, 'fishing_bad_hours');
select pg_temp.expect_error($q$select public.admin_set_fishing_schedule(true, '{6,7}', '9am', '21:00')$q$, 'fishing_bad_hours');
select pg_temp.expect_error($q$select public.admin_set_fishing_schedule(true, '{0,8}', null, null)$q$, 'invalid_request');
do $$
declare w jsonb;
begin
  w := public.admin_set_fishing_schedule(true, '{7,6,6}', '10:00', '20:30');
  assert w -> 'days' = '[6, 7]'::jsonb and w ->> 'from' = '10:00' and w ->> 'to' = '20:30', w::text;
  w := public.admin_set_fishing_schedule(true, '{1,2,3,4,5,6,7}', '', '');
  assert w ->> 'from' is null and (w ->> 'open')::boolean, w::text;
  raise notice 'OK 0036: Kanji Fishing open days — Sat+Sun Japan time, opening hours, next opening / closing time, off = always open, students blocked (rounds + battles), teachers and admins always, admin settings checked and logged';
end $$;
reset role;
do $$ begin
  assert exists (select 1 from public.admin_logs where action = 'fishing_schedule'), 'logged';
end $$;
update public.platform_settings set fishing_days_on = false where true;

-- ---------------------------------------------------------------------
-- 0037: admin fishing leaderboard + activity feed (read-only, admins only)
-- ---------------------------------------------------------------------
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000371', 'lb-a@test.dev', '{"first_name":"Lbx","last_name":"Alpha"}'),
  ('00000000-0000-0000-0000-000000000372', 'lb-b@test.dev', '{"first_name":"Lbx","last_name":"Bravo"}'),
  ('00000000-0000-0000-0000-000000000373', 'lb-c@test.dev', '{"first_name":"Lbx","last_name":"Charlie"}');
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, idempotency_key)
values ('00000000-0000-0000-0000-000000000371', 100, 100, 'admin_add', 'test', 'lb-test-1');
create temp table lb_g (k text primary key, id uuid);
insert into lb_g values ('a_old', gen_random_uuid()), ('a_new', gen_random_uuid()), ('b', gen_random_uuid());
insert into public.fishing_games (id, user_id, level, words, started_at, finished_at, caught, missed, wrong, total_kg, cost) values
  ((select id from lb_g where k = 'a_old'), '00000000-0000-0000-0000-000000000371', 'ALL', '[]', now() - interval '40 days', now() - interval '40 days', 5, 0, 2, 50, 10),
  ((select id from lb_g where k = 'a_new'), '00000000-0000-0000-0000-000000000371', 'ALL', '[]', now() - interval '3 min', now() - interval '1 min', 3, 1, 0, 10, 10),
  ((select id from lb_g where k = 'b'), '00000000-0000-0000-0000-000000000372', 'ALL', '[]', now() - interval '4 min', now() - interval '2 min', 2, 0, 2, 20, 10);
insert into public.fishing_catches (user_id, game_id, word, reading, level, kg, golden, caught_at) values
  ('00000000-0000-0000-0000-000000000371', (select id from lb_g where k = 'a_old'), '山', 'やま', 'N5', 4, false, now() - interval '40 days'),
  ('00000000-0000-0000-0000-000000000371', (select id from lb_g where k = 'a_new'), '川', 'かわ', 'N5', 3, false, now() - interval '3 min'),
  ('00000000-0000-0000-0000-000000000371', (select id from lb_g where k = 'a_new'), '鯨', 'くじら', 'N1', 6, true, now() - interval '2 min'),
  ('00000000-0000-0000-0000-000000000372', (select id from lb_g where k = 'b'), '海', 'うみ', 'N4', 12, false, now() - interval '3 min'),
  ('00000000-0000-0000-0000-000000000372', (select id from lb_g where k = 'b'), '空', 'そら', 'N5', 8, false, now() - interval '3 min');
insert into public.fishing_battles (inviter, invitee, level, status, created_at, finished_at, inviter_kg, invitee_kg, inviter_fish, invitee_fish, result, winner) values
  ('00000000-0000-0000-0000-000000000371', '00000000-0000-0000-0000-000000000373', 'ALL', 'finished', now() - interval '10 min', now() - interval '9 min', 7, 9, 2, 3, 'win', '00000000-0000-0000-0000-000000000373'),
  ('00000000-0000-0000-0000-000000000373', '00000000-0000-0000-0000-000000000371', 'ALL', 'finished', now() - interval '8 min', now() - interval '7 min', 5, 5, 2, 2, 'draw', null),
  ('00000000-0000-0000-0000-000000000371', '00000000-0000-0000-0000-000000000373', 'ALL', 'declined', now() - interval '6 min', null, 0, 0, 0, 0, null, null);
insert into public.species_catches (user_id, species_id, credits, caught_at) values ('00000000-0000-0000-0000-000000000373', 1, 5, now() - interval '5 min');
insert into public.aquarium_fish (user_id, word, reading, level, kg, feeds, added_at, last_fed_at, fed_until) values
  ('00000000-0000-0000-0000-000000000371', '山', 'やま', 'N5', 4, 1, now() - interval '2 days', now() - interval '1 day', now() - interval '1 min');
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
values ('00000000-0000-0000-0000-000000000371', -3, 0, 'aquarium', 'Aquarium: fed 山', 'aquarium:lb', 'aquarium-feed:lb:1');
insert into public.fishing_pass_requests (user_id, status, requested_at) values ('00000000-0000-0000-0000-000000000372', 'given', now() - interval '20 min');
insert into public.fishing_passes (user_id, until, given_by, given_at) values
  ('00000000-0000-0000-0000-000000000372', now() + interval '7 days', '00000000-0000-0000-0000-0000000001f3', now() - interval '15 min');
create temp table lb_u as select id, username from public.profiles where id in
  ('00000000-0000-0000-0000-000000000371', '00000000-0000-0000-0000-000000000372', '00000000-0000-0000-0000-000000000373');
grant select on lb_u to authenticated;
-- students cannot see it
select pg_temp.as_user('00000000-0000-0000-0000-000000000371');
set role authenticated;
select pg_temp.expect_error($q$select public.admin_fishing_leaderboard()$q$, 'admin_only');
select pg_temp.expect_error($q$select public.admin_fishing_activity()$q$, 'admin_only');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$
declare
  ua text := (select username from lb_u where id = '00000000-0000-0000-0000-000000000371');
  ub text := (select username from lb_u where id = '00000000-0000-0000-0000-000000000372');
  uc text := (select username from lb_u where id = '00000000-0000-0000-0000-000000000373');
  l jsonb; a jsonb; b jsonb; c jsonb; f jsonb; n jsonb;
begin
  -- solo, all time, by kg
  l := public.admin_fishing_leaderboard('solo', 'all', 'kg');
  select e.value into a from jsonb_array_elements(l -> 'list') e where e.value ->> 'username' = ua;
  select e.value into b from jsonb_array_elements(l -> 'list') e where e.value ->> 'username' = ub;
  assert l ->> 'mode' = 'solo' and l ->> 'sort' = 'kg' and l ->> 'since' is null, l::text;
  assert (a ->> 'kg')::numeric = 60 and (a ->> 'rounds')::int = 2 and (a ->> 'fish')::int = 8 and (a ->> 'golden')::int = 1
     and (a ->> 'best_kg')::numeric = 6 and a ->> 'best_word' = '鯨' and (a ->> 'game_overs')::int = 1 and a ? 'level' and a ? 'country', a::text;
  assert (b ->> 'kg')::numeric = 20 and (b ->> 'best_kg')::numeric = 12, b::text;
  assert (a ->> 'rank')::int < (b ->> 'rank')::int, 'more kg ranks higher';
  -- this month: the 40-day-old round is left out
  l := public.admin_fishing_leaderboard('solo', 'month', 'kg');
  select e.value into a from jsonb_array_elements(l -> 'list') e where e.value ->> 'username' = ua;
  assert (a ->> 'kg')::numeric = 10 and (a ->> 'rounds')::int = 1 and (a ->> 'fish')::int = 3, a::text;
  -- biggest fish sort: Bravo (12 kg) before Alpha (6 kg)
  l := public.admin_fishing_leaderboard('solo', 'all', 'best');
  select e.value into a from jsonb_array_elements(l -> 'list') e where e.value ->> 'username' = ua;
  select e.value into b from jsonb_array_elements(l -> 'list') e where e.value ->> 'username' = ub;
  assert (b ->> 'rank')::int < (a ->> 'rank')::int and l ->> 'sort' = 'best', l::text;
  -- unknown sort falls back
  assert public.admin_fishing_leaderboard('solo', 'nope', 'nope') ->> 'sort' = 'kg';
  assert public.admin_fishing_leaderboard('solo', 'nope', 'nope') ->> 'period' = 'week';
  -- battles
  l := public.admin_fishing_leaderboard('battle', 'all', 'wins');
  select e.value into a from jsonb_array_elements(l -> 'list') e where e.value ->> 'username' = ua;
  select e.value into c from jsonb_array_elements(l -> 'list') e where e.value ->> 'username' = uc;
  assert (c ->> 'played')::int = 2 and (c ->> 'wins')::int = 1 and (c ->> 'draws')::int = 1 and (c ->> 'losses')::int = 0
     and (c ->> 'kg')::numeric = 14 and (c ->> 'rate')::int = 50, c::text;
  assert (a ->> 'played')::int = 2 and (a ->> 'wins')::int = 0 and (a ->> 'losses')::int = 1 and (a ->> 'kg')::numeric = 12, a::text;
  assert (c ->> 'rank')::int < (a ->> 'rank')::int, 'more wins ranks higher';
  assert (l -> 'totals' ->> 'battles')::int >= 2 and (l -> 'totals' ->> 'draws')::int >= 1, l::text;
  assert not exists (select 1 from jsonb_array_elements(l -> 'list') e where e.value ->> 'username' = ub), 'no battles = not listed';
  assert jsonb_array_length(public.admin_fishing_leaderboard('battle', 'all', 'wins', 1) -> 'list') = 1, 'limit';
  -- activity feed for Alpha (last 7 days)
  f := public.admin_fishing_activity('all', ua, 7);
  n := f -> 'counts';
  assert (n ->> 'round')::int = 1 and (n ->> 'record')::int = 1 and (n ->> 'golden')::int = 1 and (n ->> 'battle')::int = 2
     and (n ->> 'battle_off')::int = 1 and (n ->> 'aquarium_add')::int = 1 and (n ->> 'aquarium_feed')::int = 1
     and (n ->> 'aquarium_died')::int = 1 and not n ? 'species' and not n ? 'pass_ask', n::text;
  assert (f -> 'list' -> 0 ->> 'at')::timestamptz >= (f -> 'list' -> 1 ->> 'at')::timestamptz, 'newest first';
  select e.value into a from jsonb_array_elements(f -> 'list') e where e.value ->> 'type' = 'record';
  assert a -> 'd' ->> 'word' = '鯨' and (a -> 'd' ->> 'before')::numeric = 4, a::text;
  select e.value into a from jsonb_array_elements(f -> 'list') e where e.value ->> 'type' = 'battle' and e.value -> 'd' ->> 'result' = 'win';
  assert a -> 'd' ->> 'winner' = uc and a ->> 'username' = ua and a ->> 'other' = uc, a::text;
  -- groups
  f := public.admin_fishing_activity('solo', ua, 7);
  assert not exists (select 1 from jsonb_array_elements(f -> 'list') e where e.value ->> 'type' not in ('round', 'record', 'golden')), f::text;
  assert (f ->> 'total')::int = 3, f::text;
  f := public.admin_fishing_activity('battle', ua, 7);
  assert (f ->> 'total')::int = 3 and not exists (select 1 from jsonb_array_elements(f -> 'list') e where e.value ->> 'group' <> 'battle'), f::text;
  f := public.admin_fishing_activity('species', uc, 7);
  assert (f ->> 'total')::int = 1 and f -> 'list' -> 0 -> 'd' ->> 'name' is not null, f::text;
  f := public.admin_fishing_activity('pass', ub, 7);
  assert (f -> 'counts' ->> 'pass_ask')::int = 1 and (f -> 'counts' ->> 'pass_given')::int = 1, f::text;
  -- the other player of a battle finds it too; paging; 40-day-old round only with 60 days
  assert (public.admin_fishing_activity('battle', uc, 7) ->> 'total')::int = 3;
  assert jsonb_array_length(public.admin_fishing_activity('all', ua, 7, 2, 0) -> 'list') = 2;
  assert (public.admin_fishing_activity('solo', ua, 60) -> 'counts' ->> 'round')::int = 2;
  assert (public.admin_fishing_activity('all', 'nobody-like-this') ->> 'total')::int = 0;
  raise notice 'OK 0037: admin fishing leaderboard (solo / battles, week / month / all time, sorts, everyone incl. hidden) and activity feed (rounds, records, golden, battles, invites, species, aquarium, passes; groups, search, days, paging)';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- 0038: sell aquarium fish and creatures (3 a Japan day, prices by level / rarity)
-- ---------------------------------------------------------------------
reset role;
-- (0043 makes selling unlimited; these checks test the 3-a-day limit)
update public.platform_settings set aquarium_sell_per_day = 3 where id;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000381', 'sell-a@test.dev', '{"first_name":"Sell","last_name":"Alpha"}'),
  ('00000000-0000-0000-0000-000000000382', 'sell-b@test.dev', '{"first_name":"Sell","last_name":"Bravo"}');
create temp table sl_x (k text primary key, v bigint);
grant select on sl_x to authenticated;
with f as (
  insert into public.aquarium_fish (user_id, word, reading, level, kg, golden, feeds, added_at, fed_until) values
    ('00000000-0000-0000-0000-000000000381', '山', 'やま', 'N5', 3, false, 2, now() - interval '1 day', now() + interval '1 day'),
    ('00000000-0000-0000-0000-000000000381', '鯨', 'くじら', 'N1', 9, true, 0, now() - interval '1 day', now() + interval '1 day'),
    ('00000000-0000-0000-0000-000000000381', '川', 'かわ', 'N4', 2, false, 0, now() - interval '3 day', now() - interval '1 hour'),
    ('00000000-0000-0000-0000-000000000381', '海', 'うみ', 'N4', 4, false, 0, now() - interval '1 day', now() + interval '1 day')
  returning id, word)
insert into sl_x select word, id from f;
insert into sl_x select 'legend', min(id) from public.species where rarity = 'legendary';
insert into public.species_catches (user_id, species_id, credits, caught_at)
select '00000000-0000-0000-0000-000000000381', v, 0, now() - interval '1 hour' from sl_x where k = 'legend';
select pg_temp.as_user('00000000-0000-0000-0000-000000000381');
set role authenticated;
do $$
declare m jsonb := public.my_aquarium(); a jsonb; b numeric := (m ->> 'balance')::numeric; s jsonb;
begin
  assert m -> 'sell' -> 'prices' ->> 'N5' = '100' and (m -> 'sell' ->> 'per_day')::int = 3
     and (m -> 'sell' ->> 'sold_today')::int = 0 and (m -> 'sell' ->> 'golden_x')::int = 2, m::text;
  a := public.aquarium_sell_fish((select v from sl_x where k = '山'));
  assert (a ->> 'price')::int = 100 and (a ->> 'balance')::numeric = b + 100 and (a -> 'sell' ->> 'sold_today')::int = 1, a::text;
  a := public.aquarium_sell_fish((select v from sl_x where k = '鯨'));
  assert (a ->> 'price')::int = 400, 'golden N1 = 200 x 2';
  -- creature: put in the tank, then sell (legendary 500)
  s := public.aquarium_add_species((select v from sl_x where k = 'legend')::int);
  a := public.aquarium_sell_species((s -> 'creature' ->> 'id')::bigint);
  assert (a ->> 'price')::int = 500 and (a -> 'sell' ->> 'sold_today')::int = 3, a::text;
  -- sold ones leave the tank but are not counted as dead
  m := public.my_aquarium();
  assert jsonb_array_length(m -> 'fish') = 2 and not exists (select 1 from jsonb_array_elements(m -> 'fish') e
         where e.value ->> 'word' in ('山', '鯨')), m::text;
  assert jsonb_array_length(public.my_aquarium_species() -> 'tank') = 0, 'creature left the tank';
  assert jsonb_array_length(public.my_aquarium_species() -> 'can_add') = 0, 'the one catch was sold: cannot add it again';
  -- selling gives spendable credits only (no growth)
  assert (select sum(lifetime_delta) from public.credit_transactions
          where user_id = '00000000-0000-0000-0000-000000000381' and idempotency_key like 'aquarium-sell:%') = 0;
  assert (select sum(spendable_delta) from public.credit_transactions
          where user_id = '00000000-0000-0000-0000-000000000381' and idempotency_key like 'aquarium-sell:%') = 1000;
end $$;
-- the daily limit (3), a sold fish, a dead fish, a creature that can't be re-added
select pg_temp.expect_error($q$select public.aquarium_sell_fish((select v from sl_x where k = '海'))$q$, 'aquarium_sell_limit');
select pg_temp.expect_error($q$select public.aquarium_sell_fish((select v from sl_x where k = '山'))$q$, 'aquarium_fish_not_found');
select pg_temp.expect_error($q$select public.aquarium_feed((select v from sl_x where k = '山'))$q$, 'aquarium_fish_not_found');
select pg_temp.expect_error($q$select public.aquarium_add_species((select v from sl_x where k = 'legend')::int)$q$, 'species_sold_already');
reset role;
-- next Japan day: the limit is new again; a dead fish can't be sold; a 2nd catch of the species can be added
update public.aquarium_fish set sold_at = sold_at - interval '1 day' where user_id = '00000000-0000-0000-0000-000000000381' and sold_at is not null;
update public.aquarium_species set sold_at = sold_at - interval '1 day' where user_id = '00000000-0000-0000-0000-000000000381' and sold_at is not null;
insert into public.species_catches (user_id, species_id, credits, caught_at)
select '00000000-0000-0000-0000-000000000381', v, 0, now() from sl_x where k = 'legend';
select pg_temp.as_user('00000000-0000-0000-0000-000000000381');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_sell_fish((select v from sl_x where k = '川'))$q$, 'aquarium_fish_dead');
do $$ begin
  assert (public.my_aquarium() -> 'sell' ->> 'sold_today')::int = 0;
  assert jsonb_array_length(public.my_aquarium_species() -> 'can_add') = 1, 'a new catch can go in';
  assert public.aquarium_add_species((select v from sl_x where k = 'legend')::int) -> 'creature' ->> 'id' is not null;
  assert (public.aquarium_sell_fish((select v from sl_x where k = '海')) ->> 'price')::int = 120;
end $$;
-- someone else can't sell my fish; profiles don't show sold fish
reset role;
insert into sl_x select 'u', 0 from public.profiles where id = '00000000-0000-0000-0000-000000000381';
create temp table sl_u as select username from public.profiles where id = '00000000-0000-0000-0000-000000000381';
grant select on sl_u to authenticated;
insert into public.aquarium_fish (user_id, word, reading, level, kg, added_at, fed_until)
values ('00000000-0000-0000-0000-000000000381', '空', 'そら', 'N5', 1, now(), now() + interval '1 day');
insert into sl_x select 'sky', max(id) from public.aquarium_fish where user_id = '00000000-0000-0000-0000-000000000381' and word = '空';
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_sell_fish((select v from sl_x where k = 'sky'))$q$, 'aquarium_fish_not_found');
select pg_temp.expect_error($q$select public.admin_set_aquarium_sell('{}', 2, 3)$q$, 'admin_only');
do $$
declare g jsonb := public.get_aquarium((select username from sl_u));
begin
  assert jsonb_array_length(g -> 'fish') = 1 and (g ->> 'dead')::int = 1, g::text;
end $$;
-- admin: settings checked and logged; overview + activity show the sales
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
select pg_temp.expect_error($q$select public.admin_set_aquarium_sell('{"N5":100}', 2, 3)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_aquarium_sell('{"N5":-1,"N4":1,"N3":1,"N2":1,"N1":1,"common":1,"rare":1,"epic":1,"legendary":1}', 2, 3)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_aquarium_sell('{"N5":1.5,"N4":1,"N3":1,"N2":1,"N1":1,"common":1,"rare":1,"epic":1,"legendary":1}', 2, 3)$q$, 'invalid_request');
select pg_temp.expect_error($q$select public.admin_set_aquarium_sell('{"N5":1,"N4":1,"N3":1,"N2":1,"N1":1,"common":1,"rare":1,"epic":1,"legendary":1}', 0, 3)$q$, 'invalid_request');
do $$
declare o jsonb; f jsonb;
begin
  o := public.admin_aquarium_overview();
  assert (o -> 'totals' ->> 'sold')::int >= 4 and (o -> 'totals' ->> 'sold_credits')::int >= 1120, o -> 'totals';
  assert not exists (select 1 from jsonb_array_elements(o -> 'dead_fish') e where e.value ->> 'username' = (select username from sl_u) and e.value ->> 'word' in ('山', '鯨', '海')), 'sold is not dead';
  f := public.admin_fishing_activity('aquarium', (select username from sl_u), 7);
  assert (f -> 'counts' ->> 'aquarium_sold')::int = 4 and (f -> 'counts' ->> 'aquarium_died')::int = 1, f -> 'counts';
  assert exists (select 1 from jsonb_array_elements(f -> 'list') e
                 where e.value ->> 'type' = 'aquarium_sold' and e.value -> 'd' ->> 'word' = '鯨' and (e.value -> 'd' ->> 'credits')::int = 400), f::text;
  perform public.admin_set_aquarium_sell('{"N5":10,"N4":20,"N3":30,"N2":40,"N1":50,"common":1,"rare":2,"epic":3,"legendary":4,"extra":9}', 3, 0);
  o := public.admin_aquarium_overview();
  assert o -> 'sell' -> 'prices' ->> 'N5' = '10' and not (o -> 'sell' -> 'prices' ? 'extra') and (o -> 'sell' ->> 'per_day')::int = 0, o -> 'sell';
end $$;
-- 0 a day = selling is off
select pg_temp.as_user('00000000-0000-0000-0000-000000000381');
set role authenticated;
select pg_temp.expect_error($q$select public.aquarium_sell_fish((select v from sl_x where k = 'sky'))$q$, 'aquarium_sell_limit');
reset role;
do $$ begin
  assert exists (select 1 from public.admin_logs where action = 'aquarium_sell_settings'), 'logged';
  raise notice 'OK 0038: sell aquarium fish (level price, golden x2) and creatures (rarity price), 3 a Japan day, 0 = off, sold fish stay (not dead, not in the tank, not on the profile), a catch is sold once, spendable only, admin settings checked and logged, overview + activity';
end $$;
update public.platform_settings set aquarium_sell_per_day = 3, aquarium_sell_golden_x = 2,
  aquarium_sell_prices = '{"N5":100,"N4":120,"N3":150,"N2":175,"N1":200,"common":200,"rare":250,"epic":350,"legendary":500}' where id;

-- ---------------------------------------------------------------------
-- 0039: daily goals (10 questions, 10 cards, 1 fishing round, +5 once a day)
-- ---------------------------------------------------------------------
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000391', 'goal-a@test.dev', '{"first_name":"Goal","last_name":"Alpha"}');
create temp table dg_s as select fishing_days_on from public.platform_settings where id;
update public.platform_settings set fishing_days_on = false where id;
select pg_temp.as_user('00000000-0000-0000-0000-000000000391');
set role authenticated;
do $$
declare g jsonb := public.my_daily_goals();
begin
  assert (g -> 'quiz' ->> 'done')::int = 0 and (g -> 'cards' ->> 'need')::int = 10, g::text;
  assert g -> 'fishing' = 'null'::jsonb or g -> 'fishing' is null, 'no fishing goal without access';
  assert (g ->> 'left')::int = 2 and (g ->> 'popup_due')::boolean and (g ->> 'reward')::int = 5, g::text;
  assert public.daily_goals_mark_shown(), 'first popup today';
  assert not public.daily_goals_mark_shown(), 'only once a day';
  assert not (public.my_daily_goals() ->> 'popup_due')::boolean, 'popup no longer due';
  perform pg_temp.expect_error('select public.daily_goals_claim()', 'daily_goals_not_done');
end $$;
-- quiz: 9 correct today + 1 skipped + 1 yesterday = still 9; then one more
reset role;
insert into public.quiz_sessions (id, user_id, scope, category, question_count, seconds_per_question, status, started_at)
values ('00000000-0000-0000-0000-0000000003a1', '00000000-0000-0000-0000-000000000391', 'N5', 'kanji', 12, 20, 'in_progress', now() - interval '1 minute');
insert into public.quiz_answers (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, outcome, answered_at)
select '00000000-0000-0000-0000-0000000003a1', n, (select id from public.questions limit 1), 'N5', 'kanji', 'reading', 'p', '{a,b,c,d}', 0,
       case when n = 10 then 'skipped' else 'correct' end, now()
from generate_series(1, 10) n;
insert into public.flashcard_days (user_id, day, cards) values ('00000000-0000-0000-0000-000000000391', public.tokyo_today(), 10);
select pg_temp.as_user('00000000-0000-0000-0000-000000000391');
set role authenticated;
do $$
declare g jsonb := public.my_daily_goals();
begin
  assert (g -> 'quiz' ->> 'done')::int = 9 and (g -> 'cards' ->> 'done')::int = 10 and (g ->> 'left')::int = 1, g::text;
end $$;
reset role;
insert into public.quiz_answers (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, outcome, answered_at)
values ('00000000-0000-0000-0000-0000000003a1', 11, (select id from public.questions limit 1), 'N5', 'kanji', 'reading', 'p', '{a,b,c,d}', 0, 'wrong', now());
-- a fishing pass: now the fishing goal shows too
insert into public.fishing_passes (user_id, until) values ('00000000-0000-0000-0000-000000000391', now() + interval '1 day');
-- a hungry fish (5 hours left) and a well-fed one
insert into public.aquarium_fish (user_id, word, reading, level, kg, golden, feeds, added_at, fed_until) values
  ('00000000-0000-0000-0000-000000000391', '空', 'そら', 'N5', 1, false, 0, now() - interval '1 day', now() + interval '5 hours'),
  ('00000000-0000-0000-0000-000000000391', '雨', 'あめ', 'N5', 1, false, 0, now() - interval '1 day', now() + interval '40 hours');
select pg_temp.as_user('00000000-0000-0000-0000-000000000391');
set role authenticated;
do $$
declare g jsonb := public.my_daily_goals();
begin
  assert (g -> 'quiz' ->> 'done')::int = 10 and (g -> 'fishing' ->> 'done')::int = 0 and (g ->> 'left')::int = 1, g::text;
  assert g -> 'hungry' ->> 'word' = '空' and (g -> 'hungry' ->> 'count')::int = 1, g::text;
  perform pg_temp.expect_error('select public.daily_goals_claim()', 'daily_goals_not_done');
end $$;
reset role;
insert into public.fishing_games (user_id, level, words, started_at, finished_at, score, caught, missed, wrong, credits)
values ('00000000-0000-0000-0000-000000000391', 'N5', '[]', now() - interval '2 minute', now(), 0, 0, 0, 0, 0);
select pg_temp.as_user('00000000-0000-0000-0000-000000000391');
set role authenticated;
do $$
declare g jsonb := public.my_daily_goals(); b numeric := (public.my_aquarium() ->> 'balance')::numeric; c jsonb;
begin
  assert (g ->> 'left')::int = 0 and not (g ->> 'claimed')::boolean, g::text;
  c := public.daily_goals_claim();
  assert (c ->> 'claimed')::boolean and (c ->> 'balance')::numeric = b + 5, c::text;
  perform pg_temp.expect_error('select public.daily_goals_claim()', 'daily_goals_claimed');
  perform public.daily_goals_hide();
  assert (public.my_daily_goals() ->> 'hidden')::boolean, 'hidden until tomorrow';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.credit_transactions
          where user_id = '00000000-0000-0000-0000-000000000391' and kind = 'daily_goals' and lifetime_delta = 5) = 1, 'one reward';
  assert (select popup_shown_at is not null and hidden_at is not null from public.daily_goals
          where user_id = '00000000-0000-0000-0000-000000000391'), 'row kept';
end $$;
update public.platform_settings set fishing_days_on = (select fishing_days_on from dg_s) where id;
set role anon;
select pg_temp.expect_error('select public.my_daily_goals()', 'permission denied');
reset role;
do $$ begin
  raise notice 'OK 0039: daily goals (10 answered questions today, 10 cards, 1 fishing round only with access, hungry fish under 12 h), popup once a day, hide until tomorrow, +5 once when all done';
end $$;

-- ---------------------------------------------------------------------
-- 0040: aquarium decorations (buy once, fixed spots) + diver (feed all hungry fish)
-- ---------------------------------------------------------------------
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000401', 'decor-a@test.dev', '{"first_name":"Decor","last_name":"Alpha"}'),
  ('00000000-0000-0000-0000-000000000402', 'decor-b@test.dev', '{"first_name":"Decor","last_name":"Bravo"}');
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
values ('00000000-0000-0000-0000-000000000401', 2000, 0, 'admin_add', 'test', 'test', 'decor-test-1');
insert into public.fishing_catches (user_id, word, reading, level, kg, golden, caught_at) values
  ('00000000-0000-0000-0000-000000000401', '鯛', 'たい', 'N3', 12.5, false, now()),
  ('00000000-0000-0000-0000-000000000401', '貝', 'かい', 'N5', 1.0, false, now());
insert into public.aquarium_fish (user_id, word, reading, level, kg, golden, feeds, added_at, fed_until) values
  ('00000000-0000-0000-0000-000000000401', '雲', 'くも', 'N5', 1, false, 0, now() - interval '1 day', now() + interval '3 hours'),
  ('00000000-0000-0000-0000-000000000401', '星', 'ほし', 'N5', 1, false, 0, now() - interval '1 day', now() + interval '8 hours'),
  ('00000000-0000-0000-0000-000000000401', '月', 'つき', 'N5', 1, false, 0, now() - interval '1 day', now() + interval '40 hours');
select pg_temp.as_user('00000000-0000-0000-0000-000000000401');
set role authenticated;
do $$
declare d jsonb := public.my_aquarium_decor(); b int := (d ->> 'balance')::int; r jsonb;
begin
  assert jsonb_array_length(d -> 'items') >= 25 and d -> 'placed' = '{}'::jsonb and d ->> 'best_word' = '鯛', d::text;
  perform pg_temp.expect_error('select public.aquarium_feed_all()', 'decor_not_owned');
  d := public.aquarium_buy_decor('lantern');
  assert d -> 'placed' ->> 'left' = 'lantern' and (d ->> 'balance')::int = b - 250, d::text;
  d := public.aquarium_buy_decor('daruma');
  assert d -> 'placed' ->> 'right' = 'daruma', 'second side item goes right';
  perform pg_temp.expect_error($q$select public.aquarium_buy_decor('lantern')$q$, 'decor_owned');
  perform pg_temp.expect_error($q$select public.aquarium_buy_decor('nope')$q$, 'decor_not_found');
  -- move: lantern to the right replaces daruma there; left is now empty
  d := public.aquarium_place_decor('right', 'lantern');
  assert d -> 'placed' ->> 'right' = 'lantern' and d -> 'placed' ->> 'left' is null, d::text;
  perform pg_temp.expect_error($q$select public.aquarium_place_decor('center', 'daruma')$q$, 'invalid_request');
  perform pg_temp.expect_error($q$select public.aquarium_place_decor('center', 'torii')$q$, 'decor_not_owned');
  d := public.aquarium_place_decor('right', null);
  assert d -> 'placed' ->> 'right' is null and exists (select 1 from jsonb_array_elements(d -> 'items') x where x ->> 'key' = 'lantern' and (x ->> 'owned')::boolean), 'kept after taking out';
  d := public.aquarium_buy_decor('bg_fuji');
  assert d -> 'placed' ->> 'background' = 'bg_fuji', d::text;
  -- diver feeds the 2 hungry fish (3 h, 8 h), not the full one
  d := public.aquarium_buy_decor('diver');
  b := (d ->> 'balance')::int;
  r := public.aquarium_feed_all();
  assert (r ->> 'fed')::int = 2 and (r ->> 'balance')::int = b - (r ->> 'cost')::int and not (r ->> 'short')::boolean, r::text;
  r := public.aquarium_feed_all();
  assert (r ->> 'fed')::int = 0, 'nobody hungry any more';
  -- others see my tank
  assert (public.get_aquarium_decor('decor_alpha') -> 'placed' ->> 'diver') = 'diver';
end $$;
-- not enough credits
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
select pg_temp.expect_error($q$select public.aquarium_buy_decor('castle')$q$, 'aquarium_not_enough_credits');
select pg_temp.expect_error($q$select public.admin_set_decor('castle', 1, true)$q$, 'admin_only');
do $$ begin
  assert public.get_aquarium_decor('decor_alpha') -> 'placed' ->> 'background' = 'bg_fuji', 'friends see it';
  assert public.my_aquarium_decor() -> 'placed' = '{}'::jsonb;
end $$;
-- admin: price + off
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$
declare a jsonb;
begin
  perform public.admin_set_decor('castle', 650, false);
  perform pg_temp.expect_error($q$select public.admin_set_decor('castle', -1, true)$q$, 'invalid_request');
  a := public.admin_aquarium_decor();
  assert exists (select 1 from jsonb_array_elements(a) x where x ->> 'key' = 'castle' and (x ->> 'price')::int = 650 and not (x ->> 'active')::boolean), a::text;
  assert exists (select 1 from jsonb_array_elements(a) x where x ->> 'key' = 'lantern' and (x ->> 'bought')::int >= 1 and (x ->> 'credits')::int >= 250), a::text;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
do $$ begin
  assert not exists (select 1 from jsonb_array_elements(public.my_aquarium_decor() -> 'items') x where x ->> 'key' = 'castle'), 'off items are not sold';
end $$;
reset role;
update public.aquarium_decor_items set price = 600, active = true where key = 'castle';
do $$ begin
  assert (select count(*) from public.credit_transactions where idempotency_key like 'aquarium-decor:00000000-0000-0000-0000-000000000401:%' and lifetime_delta = 0) = 4, 'spendable only';
  assert exists (select 1 from public.admin_logs where action = 'aquarium_decor_item'), 'logged';
  raise notice 'OK 0040: aquarium decorations — buy once (credits, spendable only), auto-placed in a free spot, move between left/right, only fitting spots, kept when taken out, friends see them, kanji stone word; diver feeds hungry fish; admin price + on/off (logged)';
end $$;

-- 0040 helpful items: bubbler, filter, feeding ring, auto-feeder, thermometer, snail
reset role;
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
values ('00000000-0000-0000-0000-000000000402', 5000, 0, 'admin_add', 'test', 'test', 'decor-test-2');
insert into public.aquarium_fish (user_id, word, reading, level, kg, golden, feeds, added_at, fed_until) values
  ('00000000-0000-0000-0000-000000000402', '犬', 'いぬ', 'N5', 1, false, 0, now() - interval '1 day', now() + interval '5 hours'),
  ('00000000-0000-0000-0000-000000000402', '猫', 'ねこ', 'N5', 1, false, 0, now() - interval '1 day', now() + interval '20 hours');
insert into public.aquarium_species (user_id, species_id, feeds)
values ('00000000-0000-0000-0000-000000000402', (select min(id) from public.species), 4);
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
set role authenticated;
do $$
declare d jsonb; r jsonb; st jsonb; f bigint := (select (x ->> 'id')::bigint from jsonb_array_elements(public.my_aquarium() -> 'fish') x where x ->> 'word' = '猫');
  before timestamptz; after timestamptz; sp bigint := (select (x ->> 'id')::bigint from jsonb_array_elements(public.my_aquarium_species() -> 'tank') x limit 1);
begin
  st := public.my_aquarium() -> 'settings';
  assert (st ->> 'feed_hours')::int = 24 and (st ->> 'feed_cost')::int = 3 and st -> 'thermometer' is null, st::text;
  -- bubbler: each feed lasts 10% longer (24 h -> 26 h)
  d := public.aquarium_buy_decor('bubbler');
  assert d -> 'placed' ->> 'equipment' = 'bubbler', d::text;
  assert (public.my_aquarium() -> 'settings' ->> 'feed_hours')::int = 26, 'bubbler';
  before := (select (x ->> 'fed_until')::timestamptz from jsonb_array_elements(public.my_aquarium() -> 'fish') x where x ->> 'word' = '猫');
  r := public.aquarium_feed(f);
  after := (r -> 'fish' ->> 'fed_until')::timestamptz;
  assert after - before = interval '26 hours', (after - before)::text;
  -- only one equipment: the filter waits in the bag until placed (replaces the bubbler)
  d := public.aquarium_buy_decor('filter');
  assert d -> 'placed' ->> 'equipment' = 'bubbler', 'equipment spot is taken';
  d := public.aquarium_place_decor('equipment', 'filter');
  st := public.my_aquarium() -> 'settings';
  assert (st ->> 'max_hours')::int = 180 and (st ->> 'feed_hours')::int = 24, st::text;
  perform pg_temp.expect_error($q$select public.aquarium_place_decor('left', 'filter')$q$, 'invalid_request');
  -- feeding ring (back corner): 1 credit less
  d := public.aquarium_buy_decor('feeding_ring');
  assert d -> 'placed' ->> 'corner' = 'feeding_ring', d::text;
  r := public.aquarium_feed(f);
  assert (r ->> 'cost')::int = 2, r::text;
  -- auto-feeder: once a day, the hungriest live fish gets +4 h
  d := public.aquarium_buy_decor('auto_feeder');
  r := public.aquarium_auto_feed();
  assert r ->> 'fed' is null, 'not placed yet';
  d := public.aquarium_place_decor('equipment', 'auto_feeder');
  r := public.aquarium_auto_feed();
  assert r ->> 'fed' = '犬', r::text;
  assert (select (x ->> 'fed_until')::timestamptz from jsonb_array_elements(public.my_aquarium() -> 'fish') x where x ->> 'word' = '犬') > now() + interval '8 hours 59 minutes', '+4 h';
  r := public.aquarium_auto_feed();
  assert r ->> 'fed' is null, 'once a day';
  -- thermometer flag
  d := public.aquarium_buy_decor('thermometer');
  d := public.aquarium_place_decor('equipment', 'thermometer');
  assert (public.my_aquarium() -> 'settings' ->> 'thermometer')::boolean, 'thermometer';
  -- snail: the 5th feed counts twice
  d := public.aquarium_buy_decor('snail');
  assert d -> 'placed' ->> 'left' = 'snail', d::text;
  r := public.aquarium_feed_species(sp);
  assert (r -> 'creature' ->> 'feeds')::int = 6, r::text;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000401');
do $$ begin
  assert public.aquarium_auto_feed() ->> 'fed' is null, 'no auto-feeder';
  raise notice 'OK 0040 helpful items: bubbler +10%% per feed, filter +12 h limit, feeding ring −1 credit, auto-feeder +4 h once a day, thermometer flag, snail double 5th feed; one equipment at a time';
end $$;
reset role;

-- 0041: "What's new" announcement drafts (admin publishes them)
reset role;
\ir ../migrations/0041_announce_whats_new.sql
\ir ../migrations/0041_announce_whats_new.sql
do $$ begin
  assert (select status from public.events where id = '0e5a0041-0000-4000-8000-000000000001') = 'draft', 'event draft';
  assert (select image_path from public.events where id = '0e5a0041-0000-4000-8000-000000000001') = 'site/aquarium-decor.jpg', 'site picture';
  assert (select status from public.popup_announcements where id = '0e5a0041-0000-4000-8000-000000000002') = 'draft', 'popup draft';
  assert (select count(*) from public.events where id::text like '0e5a0041-%') = 5, 'five event drafts (run twice, still five)';
  assert not exists (select 1 from public.events where id::text like '0e5a0041-%' and (status <> 'draft' or image_path not like 'site/%.jpg')), 'all drafts with a site picture';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
set role authenticated;
do $$ begin
  assert not exists (select 1 from public.my_popups() p where p.id = '0e5a0041-0000-4000-8000-000000000002'), 'students do not see the draft popup';
  assert not exists (select 1 from public.events where id::text like '0e5a0041-%'), 'students do not see the draft events';
  raise notice 'OK 0041: 5 announcements + popup are drafts with a site picture; students do not see them until published';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- 0042: free country flag in the aquarium (own spot, needs a country)
-- ---------------------------------------------------------------------
reset role;
update public.profiles set country_code = null where id = '00000000-0000-0000-0000-000000000401';
select pg_temp.as_user('00000000-0000-0000-0000-000000000401');
set role authenticated;
do $$
declare d jsonb := public.my_aquarium_decor();
begin
  assert d ->> 'my_country' is null, d::text;
  assert exists (select 1 from jsonb_array_elements(d -> 'items') i where i ->> 'key' = 'country_flag' and (i ->> 'price')::int = 0 and i ->> 'kind' = 'flag'), 'free flag in the shop';
  perform pg_temp.expect_error($q$select public.aquarium_buy_decor('country_flag')$q$, 'decor_no_country');
end $$;
reset role;
update public.profiles set country_code = 'NP' where id = '00000000-0000-0000-0000-000000000401';
select pg_temp.as_user('00000000-0000-0000-0000-000000000401');
set role authenticated;
do $$
declare b int := (public.my_aquarium_decor() ->> 'balance')::int; before jsonb := public.my_aquarium_decor() -> 'placed'; d jsonb;
begin
  d := public.aquarium_buy_decor('country_flag');
  assert d -> 'placed' ->> 'flag' = 'country_flag' and d ->> 'country' = 'NP' and (d ->> 'balance')::int = b, d::text;
  assert (d -> 'placed') - 'flag' = before, 'other spots untouched';
  perform pg_temp.expect_error($q$select public.aquarium_place_decor('center', 'country_flag')$q$, 'invalid_request');
  perform pg_temp.expect_error($q$select public.aquarium_place_decor('flag', 'lantern')$q$, 'invalid_request');
  d := public.aquarium_place_decor('flag', null);
  assert d -> 'placed' ->> 'flag' is null and d ->> 'country' is null, 'taken out: no country shown';
  d := public.aquarium_place_decor('flag', 'country_flag');
  assert d ->> 'country' = 'NP';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000402');
do $$ begin
  assert public.get_aquarium_decor('decor_alpha') ->> 'country' = 'NP', 'friends see the flag';
  assert public.get_aquarium_decor('decor_bravo') ->> 'country' is null, 'no flag placed: no country';
  raise notice 'OK 0042: free country flag (own spot, needs a country, friends see it)';
end $$;
reset role;
\ir ../migrations/0042_aquarium_flag.sql
do $$ begin
  assert (select status from public.events where id = '0e5a0042-0000-4000-8000-000000000001') = 'draft', 'flag announcement is a draft';
  assert (select count(*) from public.aquarium_decor_items where key = 'country_flag') = 1, 'run twice: one flag item';
end $$;

-- ---------------------------------------------------------------------
-- 0043: unlimited selling (-1)
-- ---------------------------------------------------------------------
reset role;
\ir ../migrations/0043_aquarium_sell_unlimited.sql
do $$ begin
  assert (select aquarium_sell_per_day from public.platform_settings where id) = -1, 'unlimited after 0043';
end $$;
insert into public.aquarium_fish (user_id, word, reading, level, kg, golden, fed_until)
select '00000000-0000-0000-0000-000000000381', w, 'x', 'N5', 1, false, now() + interval '1 day'
from unnest(array['一','二','三','四','五','六']) w;
select pg_temp.as_user('00000000-0000-0000-0000-000000000381');
set role authenticated;
do $$
declare i bigint; n int := 0;
begin
  for i in select (f ->> 'id')::bigint from jsonb_array_elements(public.my_aquarium() -> 'fish') f where f ->> 'word' in ('一','二','三','四','五','六') loop
    perform public.aquarium_sell_fish(i);
    n := n + 1;
  end loop;
  assert n = 6, 'sold 6 more today (no limit)';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
do $$ begin
  perform pg_temp.expect_error('select public.admin_set_aquarium_sell(''{}''::jsonb, 2, -2)', 'invalid_request');
  raise notice 'OK 0043: sales a day -1 = unlimited (6 more sold after the old limit); -2 refused';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- 0044: phone notifications (web push)
-- ---------------------------------------------------------------------
\ir ../migrations/0044_push_notifications.sql
\ir ../migrations/0044_push_notifications.sql
-- students cannot read the tables
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
do $$ begin
  perform pg_temp.expect_error('select * from public.push_subscriptions', 'permission denied');
  perform pg_temp.expect_error('select * from public.push_queue', 'permission denied');
  perform pg_temp.expect_error('select public.admin_push_send(''a'',''b'',null,''everyone'')', 'admin_only');
  perform pg_temp.expect_error('select public.push_subscribe(''http://x'', repeat(''k'',30), repeat(''a'',10), ''en'')', 'invalid_request');
  assert (public.push_subscribe('https://push.test/b1', repeat('k', 30), repeat('a', 10), 'ja') ->> 'phones')::int = 1;
  assert (public.push_subscribe('https://push.test/b1', repeat('k', 30), repeat('a', 10), 'ne') ->> 'phones')::int = 1, 'same phone once';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000381');
set role authenticated;
do $$ begin
  perform public.push_subscribe('https://push.test/a1', repeat('k', 30), repeat('a', 10), 'en');
end $$;
reset role;
-- a friend request makes a push for b; a fish with under 12 hours makes one for a
select public._notify('00000000-0000-0000-0000-000000000382', 'friend_request', '00000000-0000-0000-0000-000000000381');
update public.aquarium_fish set fed_until = now() + interval '3 hours'
where user_id = '00000000-0000-0000-0000-000000000381' and sold_at is null and fed_until > now();
-- without the secret nothing can be taken
set role anon;
do $$ begin
  perform pg_temp.expect_error('select public.push_claim(''nope-nope-nope-nope-nope-nope-nope-nope'', true)', 'not_allowed');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$ declare o jsonb; begin
  perform pg_temp.expect_error('select public.admin_set_push_keys(''abc'', ''x'')', 'invalid_request');
  o := public.admin_set_push_keys(encode(sha256(convert_to('test-secret-0123456789-abcdefghijkl', 'UTF8')), 'hex'), repeat('B', 87));
  assert (o ->> 'ready')::boolean and (o ->> 'people')::int = 2, o::text;
  perform pg_temp.expect_error('select public.admin_push_send('''',''b'',null,''everyone'')', 'invalid_request');
  perform pg_temp.expect_error('select public.admin_push_send(''a'',''b'',''https://evil.test'',''everyone'')', 'invalid_request');
  assert public.admin_push_send('Hello', 'Test message', '/events', 'everyone') = 2;
  assert public.admin_push_send('Hi me', 'Only me', null, 'me') = 0, 'admin has no phone';
end $$;
reset role;
set role anon;
do $$ declare c jsonb; c2 jsonb; begin
  c := public.push_claim('test-secret-0123456789-abcdefghijkl', true);
  assert jsonb_array_length(c) = 4, c::text;
  assert exists (select 1 from jsonb_array_elements(c) e where e.value ->> 'kind' = 'friend_request'
                 and e.value ->> 'lang' = 'ne' and e.value -> 'data' ->> 'username' is not null), c::text;
  assert exists (select 1 from jsonb_array_elements(c) e where e.value ->> 'kind' = 'fish_hungry'
                 and e.value ->> 'endpoint' = 'https://push.test/a1'), c::text;
  -- taken once only; the fish reminder comes once a day
  c2 := public.push_claim('test-secret-0123456789-abcdefghijkl', true);
  assert jsonb_array_length(c2) = 0, c2::text;
  perform public.push_report('test-secret-0123456789-abcdefghijkl', array['https://push.test/b1'], array['https://push.test/a1']);
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.push_subscriptions where endpoint = 'https://push.test/b1'), 'gone phone forgotten';
  assert (select last_ok_at is not null from public.push_subscriptions where endpoint = 'https://push.test/a1');
  assert (select status from public.events where id = '0e5a0044-0000-4000-8000-000000000001') = 'draft', 'announcement draft';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000381');
set role authenticated;
do $$ begin
  assert (public.push_unsubscribe('https://push.test/a1') ->> 'phones')::int = 0;
  raise notice 'OK 0044: push subscribe/unsubscribe, friend + fish + admin pushes queued, secret needed, gone phones removed';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- 0045: coupon codes
-- ---------------------------------------------------------------------
\ir ../migrations/0045_coupons.sql
\ir ../migrations/0045_coupons.sql
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
do $$ begin
  perform pg_temp.expect_error('select public.admin_create_coupon(''ABCD1234'', 50, 2, null)', 'admin_only');
  perform pg_temp.expect_error('select * from public.coupons', 'permission denied');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.admin_create_coupon(''abc'', 50, 2, null)', 'invalid_request');
  perform public.admin_create_coupon('gift2026', 50, 2, 'New year');
  perform pg_temp.expect_error('select public.admin_create_coupon(''GIFT2026'', 5, 1, null)', 'coupon_exists');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare r jsonb; b0 numeric := (public.my_aquarium() ->> 'balance')::numeric; i int; begin
  r := public.redeem_coupon(' gift-2026 ');
  assert (r ->> 'ok')::boolean and (r ->> 'credits')::int = 50, r::text;
  assert (public.my_aquarium() ->> 'balance')::numeric = b0 + 50, 'credits added';
  assert public.redeem_coupon('GIFT2026') ->> 'error' = 'coupon_used', 'once per person';
  for i in 1..10 loop r := public.redeem_coupon('WRONG' || i); end loop;
  assert r ->> 'error' = 'coupon_invalid', r::text;
  assert public.redeem_coupon('GIFT2026') ->> 'error' = 'coupon_too_many', '10 wrong tries an hour';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000381');
set role authenticated;
do $$ begin
  assert (public.redeem_coupon('GIFT2026') ->> 'ok')::boolean, 'second person';
end $$;
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000451', 'coupon-c@test.dev', '{"first_name":"Cou","last_name":"Pon"}');
select pg_temp.as_user('00000000-0000-0000-0000-000000000451');
set role authenticated;
do $$ begin
  assert public.redeem_coupon('GIFT2026') ->> 'error' = 'coupon_full', 'max 2 people';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$ declare c jsonb := public.admin_coupons() -> 0; begin
  assert (c ->> 'uses')::int = 2 and jsonb_array_length(c -> 'people') = 2, c::text;
  perform public.admin_set_coupon_active((c ->> 'id')::bigint, false);
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.admin_logs where action in ('coupon_create', 'coupon_off')) = 2, 'logged';
  assert (select sum(spendable_delta) from public.credit_transactions where kind = 'coupon') = 100;
  raise notice 'OK 0045: coupons (8 characters, credits, max people, once each, 10 wrong tries/hour, off switch, logged)';
end $$;

-- ---------------------------------------------------------------------
-- 0046: roles, tick table, feature blocks
-- ---------------------------------------------------------------------
\ir ../migrations/0046_roles_permissions.sql
\ir ../migrations/0046_roles_permissions.sql
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000461', 'sub-a@test.dev', '{"first_name":"Sub","last_name":"Admin"}'),
  ('00000000-0000-0000-0000-000000000462', 'senior-a@test.dev', '{"first_name":"Sen","last_name":"Ior"}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.admin_set_role(''00000000-0000-0000-0000-000000000461'', ''admin'')', 'invalid_role');
  perform public.admin_set_role('00000000-0000-0000-0000-000000000461', 'subadmin');
  perform public.admin_set_role('00000000-0000-0000-0000-000000000462', 'senior');
  assert jsonb_array_length(public.admin_role_permissions() -> 'roles') >= 5, 'five roles';
end $$;
reset role;
-- Sub-admin: managing students and credits works; roles, deleting, staff and self do not
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.profiles;
  assert n > 3, 'sub-admin reads profiles';
  perform public.admin_adjust_credits('00000000-0000-0000-0000-000000000382', 'add', 5, 'gift');
  perform pg_temp.expect_error('select public.admin_adjust_credits(''00000000-0000-0000-0000-000000000461'', ''add'', 5, ''me'')', 'not_allowed_on_staff');
  perform pg_temp.expect_error('select public.admin_adjust_credits(''00000000-0000-0000-0000-0000000001f3'', ''add'', 5, ''x'')', 'not_allowed_on_staff');
  perform pg_temp.expect_error('select public.admin_set_role(''00000000-0000-0000-0000-000000000382'', ''teacher'')', 'admin_only');
  perform pg_temp.expect_error('select public.admin_role_permissions()', 'admin_only');
  perform pg_temp.expect_error('select public.admin_update_credit_rules(''[]''::jsonb, 5, false)', 'admin_only');
  assert (select count(*) from public.admin_coupons()) = 1, 'coupons with tick';
end $$;
reset role;
-- untick: refused
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$ begin
  perform public.admin_set_role_permissions('subadmin', array['use_n5', 'm_students']);
  perform pg_temp.expect_error('select public.admin_set_role_permissions(''admin'', ''{}'')', 'invalid_role');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.admin_adjust_credits(''00000000-0000-0000-0000-000000000382'', ''add'', 5, ''gift'')', 'admin_only');
  perform pg_temp.expect_error('select public.admin_coupons()', 'admin_only');
  perform pg_temp.expect_error('select public.start_quiz(''N4'', ''kanji'')', 'feature_blocked');
  assert public.my_permissions() -> 'perms' = '["use_n5", "m_students"]'::jsonb, public.my_permissions()::text;
end $$;
reset role;
-- Senior: meeting rooms only
select pg_temp.as_user('00000000-0000-0000-0000-000000000462');
set role authenticated;
do $$ begin
  perform public.admin_meeting_rooms();
  perform pg_temp.expect_error('select public.admin_coupons()', 'admin_only');
end $$;
reset role;
-- Block N5 + aquarium for one student
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$ declare r jsonb; begin
  perform pg_temp.expect_error('select public.admin_set_user_blocks(''00000000-0000-0000-0000-000000000382'', array[''m_students''], null)', 'invalid_request');
  r := public.admin_set_user_blocks('00000000-0000-0000-0000-000000000382', array['use_n5', 'use_aquarium'], 'Please rest');
  assert jsonb_array_length(r) = 2, r::text;
  assert jsonb_array_length(public.admin_blocked_people()) = 1;
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.start_quiz(''N5'', ''kanji'')', 'feature_blocked');
  perform pg_temp.expect_error('select public.start_quiz(''ALL'', ''kanji'')', 'feature_blocked');
  perform public.start_quiz('N4', 'kanji');
  assert public.my_permissions() -> 'blocked' @> '[{"perm": "use_n5", "reason": "Please rest"}]'::jsonb, public.my_permissions()::text;
  assert not (public.my_permissions() -> 'perms' ? 'use_aquarium');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$ begin
  perform public.admin_set_user_blocks('00000000-0000-0000-0000-000000000382', '{}', null);
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ begin
  perform public.start_quiz('N5', 'kanji');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.admin_logs where action = 'set_feature_blocks') = 2, 'blocks logged';
  raise notice 'OK 0046: 5 roles, tick table, sub-admin limited to ticks (not on staff/self), senior meetings, feature blocks stop quizzes';
end $$;

-- ---------------------------------------------------------------------
-- 0047: Game World hero names (unique, rules, rude words, 5 changes a day)
-- ---------------------------------------------------------------------
\ir ../migrations/0047_game_hero_names.sql
\ir ../migrations/0047_game_hero_names.sql
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare r jsonb; begin
  assert public.my_game_hero() ->> 'name' is null, 'no name yet';
  assert public.set_game_hero_name('A') ->> 'error' = 'name_invalid', 'too short';
  assert public.set_game_hero_name('ThirteenChars') ->> 'error' = 'name_invalid', 'too long';
  assert public.set_game_hero_name('Ar yan') ->> 'error' = 'name_invalid', 'no spaces';
  assert public.set_game_hero_name('Ar<b>') ->> 'error' = 'name_invalid', 'no symbols';
  assert public.set_game_hero_name('Admin99') ->> 'error' = 'name_not_allowed', 'staff look-alike';
  assert public.set_game_hero_name('Sh1tLord') ->> 'error' = 'name_not_allowed', 'number look-alike';
  assert public.set_game_hero_name('しねしね') ->> 'error' = 'name_not_allowed', 'japanese';
  assert public.set_game_hero_name('Fukuda') ->> 'ok' = 'true', 'normal surname is fine';
  r := public.set_game_hero_name('  Ｓａｋｕｒａ ');
  assert r ->> 'ok' = 'true' and r ->> 'name' = 'Sakura', r::text;
  assert public.my_game_hero() ->> 'name' = 'Sakura';
  assert public.set_game_hero_name('Sakura') ->> 'ok' = 'true', 'same name again is fine';
  perform pg_temp.expect_error('select * from public.game_heroes', 'permission denied');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ begin
  assert public.set_game_hero_name('SAKURA') ->> 'error' = 'name_taken', 'capitals count as the same';
  assert public.set_game_hero_name('さくら') ->> 'ok' = 'true', 'hiragana';
  assert public.set_game_hero_name('सकुरा') ->> 'ok' = 'true', 'nepali';
  assert public.set_game_hero_name('桜2') ->> 'ok' = 'true', 'kanji + number';
  assert public.set_game_hero_name('Hana') ->> 'ok' = 'true';
  assert public.set_game_hero_name('Momo') ->> 'ok' = 'true';
  assert public.set_game_hero_name('Hana2') ->> 'error' = 'name_too_many', 'five changes a day';
  assert public.my_game_hero() ->> 'name' = 'Momo';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ begin
  assert public.set_game_hero_name('さくら') ->> 'ok' = 'true', 'old names are free again';
end $$;
reset role;
do $$ begin
  update public.game_heroes set changed_at = now() - interval '2 days' where name = 'Momo';
  assert (select count(*) from public.game_heroes) = 2;
  raise notice 'OK 0047: hero names (2–12, en/ja/ne letters, unique ignoring capitals/full-width, rude + staff names refused, 5 changes a day)';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ begin
  assert public.set_game_hero_name('Hana3') ->> 'ok' = 'true', 'new day, can change again';
end $$;
reset role;

-- ---------------------------------------------------------------------
-- 0048: Game World race rooms
-- ---------------------------------------------------------------------
\ir ../migrations/0048_game_race.sql
\ir ../migrations/0048_game_race.sql
create temp table race (k text primary key, v text);
grant all on race to authenticated;
-- no hero name → cannot make or join a room
select pg_temp.as_user('00000000-0000-0000-0000-000000000462');
set role authenticated;
do $$ begin
  assert public.game_create_room('fox') ->> 'error' = 'name_needed';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare r jsonb; begin
  perform pg_temp.expect_error('select public.game_create_room(''dragon'')', 'invalid_request');
  r := public.game_create_room('fox');
  assert r ->> 'ok' = 'true' and r ->> 'code' ~ '^[A-Z]{4}$', r::text;
  insert into race values ('room', r ->> 'room'), ('code', r ->> 'code');
  assert public.game_start_room((r ->> 'room')::uuid) ->> 'error' = 'need_players', 'one player cannot start';
  perform pg_temp.expect_error('select * from public.game_rooms', 'permission denied');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room'); r jsonb; begin
  perform pg_temp.expect_error(format('select public.game_room_state(%L)', v_room), 'not_in_room');
  assert public.game_join_room('ZZZZ', 'ninja') ->> 'error' = 'room_not_found';
  r := public.game_join_room(lower((select v from race where k = 'code')), 'ninja');
  assert r ->> 'ok' = 'true' and (r ->> 'room')::uuid = v_room, r::text;
  r := public.game_room_state(v_room);
  assert r ->> 'status' = 'waiting' and (r ->> 'me')::int = 2 and (r ->> 'host')::int = 1, r::text;
  assert jsonb_array_length(r -> 'players') = 2 and r -> 'players' -> 1 ->> 'name' = 'Hana3', r::text;
  assert public.game_start_room(v_room) ->> 'error' = 'not_host';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room'); begin
  assert public.game_start_room(v_room) ->> 'ok' = 'true';
  assert public.game_take_chest(v_room, 0) ->> 'error' = 'not_playing', 'not before the 3-2-1';
  -- skip the countdown for the test
  reset role;
  update public.game_rooms set started_at = now() - interval '1 second' where id = v_room;
  set role authenticated;
  perform pg_temp.expect_error(format('select public.game_take_chest(%L, 2)', v_room), 'invalid_request'); -- copy 2 needs 3 players
  assert public.game_take_chest(v_room, 0) ->> 'ok' = 'true';
  assert public.game_take_chest(v_room, 1) ->> 'error' = 'have_word', 'one copy of each word';
  assert public.game_take_chest(v_room, 10) ->> 'ok' = 'true';
  assert public.game_take_chest(v_room, 100) ->> 'ok' = 'true';
  assert public.game_finish_race(v_room) ->> 'error' = 'missing_words';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room'); r jsonb; begin
  assert public.game_take_chest(v_room, 0) ->> 'error' = 'taken', 'first one wins the chest';
  assert public.game_take_chest(v_room, 1) ->> 'ok' = 'true';
  assert public.game_take_chest(v_room, 11) ->> 'ok' = 'true';
  assert public.game_take_chest(v_room, 101) ->> 'ok' = 'true';
  assert public.game_take_chest(v_room, 102) ->> 'ok' = 'true';
  assert public.game_take_chest(v_room, 103) ->> 'ok' = 'true';
  assert public.game_take_chest(v_room, 20) ->> 'error' = 'bag_full', '5 words at most';
  perform public.game_drop_chest(v_room, 103);
  assert public.game_take_chest(v_room, 20) ->> 'ok' = 'true';
  r := public.game_room_state(v_room);
  assert jsonb_array_length(r -> 'chests') = 8 and r -> 'chests' @> '[[0, 1], [20, 2]]', r::text;
  assert (r -> 'players' -> 1 ->> 'words')::int = 3;
  r := public.game_finish_race(v_room);
  assert r ->> 'ok' = 'true' and (r ->> 'place')::int = 1, r::text;
  assert public.game_take_chest(v_room, 103) ->> 'error' = 'not_playing', 'finished players stop';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room'); r jsonb; begin
  r := public.game_room_state(v_room);
  assert r ->> 'status' = 'playing' and (r ->> 'first') is not null, 'others get 60 more seconds';
  reset role;
  update public.game_rooms set first_finish_at = now() - interval '61 seconds' where id = v_room;
  set role authenticated;
  r := public.game_room_state(v_room);
  assert r ->> 'status' = 'done', r::text;
  assert (r -> 'players' -> 0 ->> 'place')::int = 2 and (r -> 'players' -> 1 ->> 'place')::int = 1, r::text;
  -- a new room: joining it leaves the old one; leaving passes the host on
  r := public.game_create_room('robot');
  insert into race values ('room2', r ->> 'room'), ('code2', r ->> 'code');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room2'); r jsonb; begin
  assert public.game_join_room((select v from race where k = 'code2'), 'fox') ->> 'ok' = 'true';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room2'); begin
  perform public.game_leave_room(v_room);
  perform pg_temp.expect_error(format('select public.game_room_state(%L)', v_room), 'not_in_room');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room2'); r jsonb; begin
  r := public.game_room_state(v_room);
  assert (r ->> 'host')::int = 2 and r -> 'players' -> 0 ->> 'left' = 'true', r::text;
end $$;
reset role;
do $$ begin
  raise notice 'OK 0048: race rooms (name needed, 4-letter code, host starts with 2+, one taker per chest, one copy per word, bag of 5, drop frees a chest, server-checked finish and places, 60 s after the winner, leave passes host)';
end $$;

-- ---------------------------------------------------------------------
-- 0049: Treasure Race freeze attacks
-- ---------------------------------------------------------------------
\ir ../migrations/0049_game_freeze.sql
\ir ../migrations/0049_game_freeze.sql
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare r jsonb; begin
  r := public.game_create_room('fox');
  insert into race values ('room3', r ->> 'room'), ('code3', r ->> 'code');
  assert (public.game_room_state((r ->> 'room')::uuid) ->> 'freeze')::boolean = false, 'off by default';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room3'); begin
  assert public.game_join_room((select v from race where k = 'code3'), 'ninja') ->> 'ok' = 'true';
  assert public.game_set_room_freeze(v_room, true) ->> 'error' = 'not_host';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room3'); r jsonb; begin
  assert public.game_freeze_player(v_room, 2) ->> 'error' = 'freeze_off';
  assert public.game_set_room_freeze(v_room, true) ->> 'ok' = 'true';
  assert (public.game_room_state(v_room) ->> 'freeze')::boolean, 'host turned it on';
  assert public.game_freeze_player(v_room, 2) ->> 'error' = 'not_playing', 'not before the start';
  assert public.game_start_room(v_room) ->> 'ok' = 'true';
  assert public.game_set_room_freeze(v_room, false) ->> 'error' = 'room_started';
  reset role;
  update public.game_rooms set started_at = now() - interval '1 second' where id = v_room;
  set role authenticated;
  assert public.game_freeze_player(v_room, 1) ->> 'error' = 'no_target', 'cannot freeze yourself';
  assert public.game_freeze_player(v_room, 3) ->> 'error' = 'no_target';
  assert public.game_freeze_player(v_room, 2) ->> 'ok' = 'true';
  assert public.game_freeze_player(v_room, 2) ->> 'error' = 'cooldown', 'once every 8 s';
  r := public.game_room_state(v_room);
  assert (r -> 'players' -> 0 ->> 'froze')::int = 1 and (r -> 'players' -> 1 ->> 'frozen')::int = 1
    and (r -> 'players' -> 1 ->> 'fz') is not null, r::text;
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room3'); begin
  assert public.game_freeze_player(v_room, 1) ->> 'ok' = 'true', 'the frozen one can still shoot back later';
end $$;
reset role;
-- shooter 1 cools down, but player 2 still has a shield
update public.game_room_players set shot_at = now() - interval '9 seconds' where slot = 1 and room_id = (select v from race where k = 'room3')::uuid;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ declare v_room uuid := (select v from race where k = 'room3'); begin
  assert public.game_freeze_player(v_room, 2) ->> 'error' = 'shielded', '5 s frozen + 3 s shield';
  reset role;
  update public.game_room_players set frozen_at = now() - interval '9 seconds' where slot = 2 and room_id = v_room;
  set role authenticated;
  assert public.game_freeze_player(v_room, 2) ->> 'ok' = 'true';
  assert (public.game_room_state(v_room) -> 'players' -> 0 ->> 'froze')::int = 2;
  perform pg_temp.expect_error('select froze from public.game_room_players', 'permission denied');
end $$;
reset role;
do $$ begin
  raise notice 'OK 0049: freeze attacks (off by default, host-only switch before start, not yourself, 8 s cooldown, 3 s shield after 5 s, counts in room state)';
end $$;

-- ---------------------------------------------------------------------
-- 0050: Ikouzen (shared password, members, private home area)
-- ---------------------------------------------------------------------
\ir ../migrations/0050_ikouzen.sql
\ir ../migrations/0050_ikouzen.sql
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000501', 'ikz-a@test.dev', '{"first_name":"Iko","last_name":"A"}'),
  ('00000000-0000-0000-0000-000000000502', 'ikz-b@test.dev', '{"first_name":"Iko","last_name":"B"}');
select pg_temp.as_user('00000000-0000-0000-0000-000000000501');
set role authenticated;
do $$ declare r jsonb; begin
  r := public.ikouzen_status();
  assert not (r ->> 'member')::boolean and not (r ->> 'password_set')::boolean, r::text;
  assert public.ikouzen_unlock('anything') ->> 'error' = 'ikz_not_set';
  perform pg_temp.expect_error('select public.ikouzen_save_home(''Home'', 35, 139, null, null, null, ''[]'')', 'ikz_locked');
  perform pg_temp.expect_error('select public.admin_set_ikouzen_password(''abcd'')', 'admin');
  perform pg_temp.expect_error('select * from public.ikouzen_settings', 'permission denied');
end $$;
reset role;
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000502';
select pg_temp.as_user('00000000-0000-0000-0000-000000000502');
set role authenticated;
do $$ begin
  assert (public.ikouzen_status() ->> 'member')::boolean, 'admins are always in';
  perform pg_temp.expect_error('select public.admin_set_ikouzen_password(''abc'')', 'ikz_password_length');
  perform public.admin_set_ikouzen_password(' hana2026 ');
  assert (public.admin_ikouzen() ->> 'password_set')::boolean;
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000501');
set role authenticated;
do $$ declare i int; r jsonb; begin
  assert public.ikouzen_unlock('wrong') ->> 'error' = 'ikz_wrong';
  assert public.ikouzen_unlock(' hana2026') ->> 'ok' = 'true', 'spaces trimmed';
  assert (public.ikouzen_status() ->> 'member')::boolean;
  perform public.ikouzen_save_home('Kawagoe', 35.92, 139.49, '110000', '1120100', 'temperate',
    '[{"name":"Beach","lat":35.3,"lon":139.5}]');
  r := public.ikouzen_status() -> 'profile';
  assert r ->> 'home_name' = 'Kawagoe' and r ->> 'jma_area' = '1120100' and jsonb_array_length(r -> 'places') = 1, r::text;
  perform pg_temp.expect_error('select public.ikouzen_save_home(''X'', 95, 139, null, null, null, ''[]'')', 'invalid_request');
  perform pg_temp.expect_error('select public.ikouzen_save_home(''X'', 35, 139, ''11'', null, null, ''[]'')', 'invalid_request');
  perform pg_temp.expect_error($q$select public.ikouzen_save_home('X', 35, 139, null, null, null, '[{"name":"a","lat":1,"lon":2},{"name":"b","lat":1,"lon":2},{"name":"c","lat":1,"lon":2},{"name":"d","lat":1,"lon":2}]')$q$, 'invalid_request');
  perform pg_temp.expect_error('select * from public.ikouzen_profiles', 'permission denied');
end $$;
reset role;
-- 10 wrong tries an hour at most
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000503', 'ikz-c@test.dev', '{"first_name":"Iko","last_name":"C"}');
select pg_temp.as_user('00000000-0000-0000-0000-000000000503');
set role authenticated;
do $$ declare i int; begin
  for i in 1..10 loop
    assert public.ikouzen_unlock('nope') ->> 'error' = 'ikz_wrong';
  end loop;
  assert public.ikouzen_unlock('hana2026') ->> 'error' = 'ikz_too_many', 'locked out even with the right password';
  assert public.ikouzen_status() -> 'profile' = 'null'::jsonb;
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000502');
set role authenticated;
do $$ declare r jsonb; begin
  r := public.admin_ikouzen();
  assert jsonb_array_length(r -> 'members') = 1 and r -> 'members' -> 0 ->> 'home' = 'Kawagoe', r::text;
  perform public.admin_set_ikouzen_password('newpass');
  perform public.admin_remove_ikouzen_member('00000000-0000-0000-0000-000000000501');
  assert jsonb_array_length(public.admin_ikouzen() -> 'members') = 0;
  perform pg_temp.expect_error('select public.admin_remove_ikouzen_member(''00000000-0000-0000-0000-000000000501'')', 'invalid_request');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000501');
set role authenticated;
do $$ begin
  assert not (public.ikouzen_status() ->> 'member')::boolean, 'removed';
  assert public.ikouzen_unlock('hana2026') ->> 'error' = 'ikz_wrong', 'old password no longer works';
  assert public.ikouzen_unlock('newpass') ->> 'ok' = 'true';
  assert public.ikouzen_status() -> 'profile' ->> 'home_name' = 'Kawagoe', 'settings kept';
end $$;
reset role;
do $$ begin
  raise notice 'OK 0050: Ikouzen (no password = nobody in, admins always in, bcrypt password trimmed, 10 tries/hour, private home area with checks, admin list/change/remove)';
end $$;

-- ---------------------------------------------------------------------
-- 0051: Ikouzen part 2 (my events/offers, saved places, day plan)
-- ---------------------------------------------------------------------
\ir ../migrations/0051_ikouzen_outings.sql
\ir ../migrations/0051_ikouzen_outings.sql
select pg_temp.as_user('00000000-0000-0000-0000-000000000501');
set role authenticated;
do $$ declare d date := (now() at time zone 'Asia/Tokyo')::date; r jsonb; v_id uuid; begin
  v_id := public.ikouzen_add_item('event', ' Winter Fireworks ', d + 2, null, '19:00', 'Bay park', 'https://example.jp/hanabi', null);
  perform public.ikouzen_add_item('offer', 'Onsen -20%', d, d + 30, '', '', '', 'Mon-Thu');
  perform pg_temp.expect_error(format('select public.ikouzen_add_item(%L, %L, %L::date, null, null, null, null, null)', 'party', 'x', d), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_item(%L, %L, %L::date, null, null, null, %L, null)', 'event', 'x', d, 'javascript:alert(1)'), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_item(%L, %L, %L::date, null, %L, null, null, null)', 'event', 'x', d, '25:00'), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_item(%L, %L, %L::date, %L::date, null, null, null, null)', 'event', 'x', d, d - 1), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_item(%L, %L, %L::date, null, null, null, null, null)', 'event', '', d), 'invalid_request');
  assert public.ikouzen_toggle_save('n123', 'Riverside onsen', 'onsen', 35.9, 139.5) = true;
  assert public.ikouzen_toggle_save('w77', 'Lake park', 'park', 35.8, 139.4) = true;
  assert public.ikouzen_toggle_save('w77', 'Lake park', 'park', 35.8, 139.4) = false, 'second tap removes the heart';
  perform pg_temp.expect_error('select public.ikouzen_toggle_save(''x1'', ''A'', ''onsen'', 1, 1)', 'invalid_request');
  perform public.ikouzen_add_plan(d + 3, '10:00', 'Coast road', 35.3, 139.9);
  perform public.ikouzen_add_plan(d + 3, null, 'Lunch', null, null);
  perform pg_temp.expect_error(format('select public.ikouzen_add_plan(%L::date, null, %L, null, null)', d - 1, 'Old'), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_plan(%L::date, null, %L, 35, null)', d, 'Half'), 'invalid_request');
  r := public.ikouzen_my_lists();
  assert jsonb_array_length(r -> 'items') = 2 and r -> 'items' -> 0 ->> 'title' = 'Onsen -20%' and r -> 'items' -> 1 ->> 'title' = 'Winter Fireworks', r::text;
  assert r -> 'items' -> 0 -> 'time' = 'null'::jsonb and r -> 'items' -> 0 -> 'link' = 'null'::jsonb, 'blank fields become empty';
  assert jsonb_array_length(r -> 'saved') = 1 and r -> 'saved' -> 0 ->> 'key' = 'n123';
  assert jsonb_array_length(r -> 'plan') = 2 and r -> 'plan' -> 0 ->> 'title' = 'Lunch', 'no time first';
  perform public.ikouzen_delete_item(v_id);
  assert jsonb_array_length(public.ikouzen_my_lists() -> 'items') = 1;
end $$;
reset role;
-- an old event disappears from the list the next day
update public.ikouzen_items set starts = starts - 40, ends = ends - 40 where title = 'Onsen -20%';
select pg_temp.as_user('00000000-0000-0000-0000-000000000501');
set role authenticated;
do $$ begin
  assert jsonb_array_length(public.ikouzen_my_lists() -> 'items') = 0, 'past offer hidden';
end $$;
reset role;
-- private: another member (the admin) sees only their own; a locked person sees nothing
select pg_temp.as_user('00000000-0000-0000-0000-000000000502');
set role authenticated;
do $$ declare r jsonb := public.ikouzen_my_lists(); begin
  assert jsonb_array_length(r -> 'items') = 0 and jsonb_array_length(r -> 'saved') = 0 and jsonb_array_length(r -> 'plan') = 0, r::text;
end $$;
reset role;
do $$ declare v uuid := (select id from public.ikouzen_plan limit 1); begin
  perform set_config('ikz.plan', v::text, false);
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-000000000502');
set role authenticated;
do $$ begin
  perform pg_temp.expect_error(format('select public.ikouzen_delete_plan(%L::uuid)', current_setting('ikz.plan')), 'invalid_request');
  perform pg_temp.expect_error('select * from public.ikouzen_items', 'permission denied');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000503');
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.ikouzen_my_lists()', 'ikz_locked');
  perform pg_temp.expect_error('select public.ikouzen_toggle_save(''n1'', ''A'', ''onsen'', 1, 1)', 'ikz_locked');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.ikouzen_plan) = 2, 'other people cannot delete my plan';
  raise notice 'OK 0051: Ikouzen part 2 (events/offers with checks, past items hidden, hearts toggle, day plan, private to each member, locked people refused)';
end $$;

-- ---------------------------------------------------------------------
-- 0052: Ikouzen part 3 (my vegetables, my beds)
-- ---------------------------------------------------------------------
\ir ../migrations/0052_ikouzen_garden.sql
\ir ../migrations/0052_ikouzen_garden.sql
select pg_temp.as_user('00000000-0000-0000-0000-000000000501');
set role authenticated;
do $$ declare d date := (now() at time zone 'Asia/Tokyo')::date; r jsonb; v uuid; b uuid; begin
  v := public.ikouzen_save_veg(null, ' Okinawa spinach ', 'leafy', 'spinach', '{4,5,6}', '{5}', '{6,7,8,9}', '1', 30::smallint, 45::smallint, 'Purple leaves', 'Cut and it grows back');
  perform pg_temp.expect_error('select public.ikouzen_save_veg(null, '''', ''leafy'', ''spinach'', ''{}'', ''{}'', ''{}'', null, null, null, null, null)', 'invalid_request');
  perform pg_temp.expect_error('select public.ikouzen_save_veg(null, ''A'', ''tree'', ''spinach'', ''{}'', ''{}'', ''{}'', null, null, null, null, null)', 'invalid_request');
  perform pg_temp.expect_error('select public.ikouzen_save_veg(null, ''A'', ''leafy'', ''Spin ach'', ''{}'', ''{}'', ''{}'', null, null, null, null, null)', 'invalid_request');
  perform pg_temp.expect_error('select public.ikouzen_save_veg(null, ''A'', ''leafy'', ''spinach'', ''{13}'', ''{}'', ''{}'', null, null, null, null, null)', 'invalid_request');
  perform pg_temp.expect_error('select public.ikouzen_save_veg(null, ''A'', ''leafy'', ''spinach'', ''{4,4}'', ''{}'', ''{}'', null, null, null, null, null)', 'invalid_request');
  perform pg_temp.expect_error('select public.ikouzen_save_veg(null, ''A'', ''leafy'', ''spinach'', ''{}'', ''{}'', ''{}'', null, 0::smallint, null, null, null)', 'invalid_request');
  assert public.ikouzen_save_veg(v, 'Okinawa spinach', 'leafy', 'komatsuna', '{4,5}', '{}', '{6,7}', null, null, 50::smallint, null, null) = v, 'edit keeps the id';
  b := public.ikouzen_add_bed('tomato', null, 'plant', d - 10, 'Planter 1');
  perform public.ikouzen_add_bed(null, v, 'sow', d, null);
  perform pg_temp.expect_error(format('select public.ikouzen_add_bed(%L, %L::uuid, %L, %L::date, null)', 'tomato', v, 'plant', d), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_bed(null, null, %L, %L::date, null)', 'plant', d), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_bed(%L, null, %L, %L::date, null)', 'tomato', 'grow', d), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_bed(%L, null, %L, %L::date, null)', 'tomato', 'plant', d + 90), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_bed(null, %L::uuid, %L, %L::date, null)', gen_random_uuid(), 'sow', d), 'invalid_request');
  r := public.ikouzen_garden();
  assert jsonb_array_length(r -> 'vegs') = 1 and r -> 'vegs' -> 0 ->> 'name' = 'Okinawa spinach' and r -> 'vegs' -> 0 ->> 'pic' = 'komatsuna', r::text;
  assert r -> 'vegs' -> 0 -> 'sow' = '[4, 5]'::jsonb and r -> 'vegs' -> 0 -> 'plant' = '[]'::jsonb and r -> 'vegs' -> 0 -> 'depth' = 'null'::jsonb, r::text;
  assert jsonb_array_length(r -> 'beds') = 2 and r -> 'beds' -> 0 ->> 'veg' = 'tomato' and r -> 'beds' -> 0 ->> 'place' = 'Planter 1', r::text;
  perform public.ikouzen_delete_bed(b);
  assert jsonb_array_length(public.ikouzen_garden() -> 'beds') = 1;
  perform set_config('ikz.veg', v::text, false);
end $$;
reset role;
-- private: the admin (another member) sees and changes nothing of mine; locked people are refused
select pg_temp.as_user('00000000-0000-0000-0000-000000000502');
set role authenticated;
do $$ declare r jsonb := public.ikouzen_garden(); v uuid := current_setting('ikz.veg')::uuid; begin
  assert jsonb_array_length(r -> 'vegs') = 0 and jsonb_array_length(r -> 'beds') = 0, r::text;
  perform pg_temp.expect_error(format('select public.ikouzen_delete_veg(%L::uuid)', v), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_save_veg(%L::uuid, %L, %L, %L, null, null, null, null, null, null, null, null)', v, 'Mine now', 'leafy', 'spinach'), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_bed(null, %L::uuid, %L, current_date, null)', v, 'sow'), 'invalid_request');
  perform pg_temp.expect_error('select * from public.ikouzen_vegs', 'permission denied');
  perform pg_temp.expect_error('select * from public.ikouzen_beds', 'permission denied');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000503');
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.ikouzen_garden()', 'ikz_locked');
  perform pg_temp.expect_error('select public.ikouzen_add_bed(''tomato'', null, ''plant'', current_date, null)', 'ikz_locked');
end $$;
reset role;
-- deleting my vegetable also takes its beds away
select pg_temp.as_user('00000000-0000-0000-0000-000000000501');
set role authenticated;
do $$ begin
  perform public.ikouzen_delete_veg(current_setting('ikz.veg')::uuid);
  assert public.ikouzen_garden() = '{"vegs": [], "beds": []}'::jsonb, public.ikouzen_garden()::text;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.ikouzen_beds) = 0 and (select count(*) from public.ikouzen_vegs) = 0;
  raise notice 'OK 0052: Ikouzen part 3 (my vegetables with checks and edit, beds with reminders data, delete takes beds, private to each member, locked people refused)';
end $$;

-- ---------------------------------------------------------------------
-- 0053: Ikouzen photo album (private)
-- ---------------------------------------------------------------------
\ir ../migrations/0053_ikouzen_album.sql
\ir ../migrations/0053_ikouzen_album.sql
select pg_temp.as_user('00000000-0000-0000-0000-000000000501');
set role authenticated;
do $$ declare d date := (now() at time zone 'Asia/Tokyo')::date; r jsonb;
  a uuid := '11111111-1111-1111-1111-111111111111'; b uuid := '22222222-2222-2222-2222-222222222222'; begin
  perform public.ikouzen_add_photo(a, 'onsen', ' Kusatsu ', 'Hot!', d - 3, 1600, 1200, 300000);
  perform public.ikouzen_add_photo(b, 'food', '', '', d, 1200, 1600, 250000);
  perform pg_temp.expect_error(format('select public.ikouzen_add_photo(%L::uuid, %L, null, null, %L::date, 10, 10, 10)', a, 'onsen', d), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_photo(gen_random_uuid(), %L, null, null, %L::date, 10, 10, 10)', 'beach', d), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_photo(gen_random_uuid(), %L, null, null, %L::date, 10, 10, 10)', 'park', d + 5), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_photo(gen_random_uuid(), %L, null, null, %L::date, 10, 10, 3000000)', 'park', d), 'invalid_request');
  r := public.ikouzen_album();
  assert jsonb_array_length(r -> 'photos') = 2 and (r ->> 'bytes')::int = 550000, r::text;
  assert r -> 'photos' -> 0 ->> 'cat' = 'food' and r -> 'photos' -> 0 -> 'place' = 'null'::jsonb, 'newest first, blanks empty';
  assert r -> 'photos' -> 1 ->> 'place' = 'Kusatsu' and r -> 'photos' -> 1 ->> 'path' = '00000000-0000-0000-0000-000000000501/' || a || '.jpg'
     and r -> 'photos' -> 1 ->> 'thumb' like '%_t.jpg', r::text;
  perform public.ikouzen_edit_photo(b, 'festival', 'Kawagoe', 'Lanterns', d - 1);
  assert public.ikouzen_album() -> 'photos' -> 0 ->> 'cat' = 'festival';
  assert public.ikouzen_delete_photo(a) = '00000000-0000-0000-0000-000000000501/' || a, 'delete answers the file name';
  assert jsonb_array_length(public.ikouzen_album() -> 'photos') = 1;
end $$;
reset role;
-- private: another member (admin) sees none and cannot change or delete mine; locked people refused
select pg_temp.as_user('00000000-0000-0000-0000-000000000502');
set role authenticated;
do $$ declare b uuid := '22222222-2222-2222-2222-222222222222'; begin
  assert jsonb_array_length(public.ikouzen_album() -> 'photos') = 0;
  perform pg_temp.expect_error(format('select public.ikouzen_delete_photo(%L::uuid)', b), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_edit_photo(%L::uuid, %L, null, null, current_date)', b, 'park'), 'invalid_request');
  perform pg_temp.expect_error(format('select public.ikouzen_add_photo(%L::uuid, %L, null, null, current_date, 1, 1, 1)', b, 'park'), 'invalid_request');
  perform pg_temp.expect_error('select * from public.ikouzen_photos', 'permission denied');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000503');
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.ikouzen_album()', 'ikz_locked');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.ikouzen_photos) = 1;
  raise notice 'OK 0053: Ikouzen album (add with checks, newest first, edit, delete answers file name, private to each member, locked people refused)';
end $$;

-- 0054: Treasure Hunt save (solo): one per player, private, size limit
-- ---------------------------------------------------------------------
\ir ../migrations/0054_game_save.sql
\ir ../migrations/0054_game_save.sql
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ begin
  assert public.game_load() is null, 'no save yet';
  assert public.game_save('{"v":1,"seed":42,"round":0}') ->> 'ok' = 'true';
  assert public.game_load() ->> 'seed' = '42';
  assert public.game_save('{"v":1,"seed":42,"round":2}') ->> 'ok' = 'true', 'a new save replaces the old one';
  assert public.game_load() ->> 'round' = '2';
  assert public.game_save('[1,2]') ->> 'error' = 'bad_save', 'only an object';
  assert public.game_save(null) ->> 'error' = 'bad_save';
  assert public.game_save(jsonb_build_object('big', repeat(md5(random()::text), 4000))) ->> 'error' = 'too_big', 'at most 64 KB';
  assert public.game_load() ->> 'round' = '2', 'a refused save changes nothing';
  perform pg_temp.expect_error('select * from public.game_saves', 'permission denied');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000461');
set role authenticated;
do $$ begin
  assert public.game_load() is null, 'another player cannot see my save';
  perform public.game_save('{"v":1,"seed":7}');
  assert public.game_clear() ->> 'ok' = 'true';
  assert public.game_load() is null, 'New game forgets the save';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$ begin
  assert public.game_load() ->> 'round' = '2', 'their New game did not touch mine';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.game_saves) = 1;
  raise notice 'OK 0054: game save (one per player, replace, load, clear, objects only, 64 KB limit, private)';
end $$;

-- 0055: Japanese Zero Course: sign-up choice, lesson stars, credits once, staff views
-- ---------------------------------------------------------------------
\ir ../migrations/0055_zero_course.sql
\ir ../migrations/0055_zero_course.sql
-- the part 1 state (0056 later opens lessons 22-50)
update public.zero_settings set max_lesson = 21;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000055a1', 'z1@test.dev', '{"first_name":"Zero","last_name":"One","start_path":"zero"}'),
  ('00000000-0000-0000-0000-0000000055a2', 'z2@test.dev', '{"first_name":"Zero","last_name":"Two","start_path":"jlpt"}'),
  ('00000000-0000-0000-0000-0000000055a3', 'z3@test.dev', '{"first_name":"Zero","last_name":"Three","start_path":"hacker"}'),
  ('00000000-0000-0000-0000-0000000055b1', 'zt@test.dev', '{"first_name":"Zero","last_name":"Teacher"}');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000055b1';
insert into public.classes (id, teacher_id, name, code) values
  ('00000000-0000-0000-0000-00000000c055', '00000000-0000-0000-0000-0000000055b1', 'Zero Class', 'ZERKAA');
insert into public.class_members (class_id, student_id) values
  ('00000000-0000-0000-0000-00000000c055', '00000000-0000-0000-0000-0000000055a1');
do $$ begin
  assert (select start_path from public.profiles where id = '00000000-0000-0000-0000-0000000055a1') = 'zero', 'zero chosen';
  assert (select start_path from public.profiles where id = '00000000-0000-0000-0000-0000000055a2') = 'jlpt', 'jlpt chosen';
  assert (select start_path from public.profiles where id = '00000000-0000-0000-0000-0000000055a3') is null, 'unknown choice is ignored';
  assert (select start_path from public.profiles where id = '00000000-0000-0000-0000-00000000000a') is null, 'existing accounts are not asked';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-0000000055a1') = 'zero_one', 'sign-up still names the account';
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a1');
set role authenticated;
do $$
declare r jsonb; b0 int; b1 int;
begin
  r := public.my_zero_progress();
  assert r ->> 'start_path' = 'zero' and (r ->> 'max_lesson')::int = 21 and jsonb_array_length(r -> 'lessons') = 0;
  assert (r -> 'credits' ->> 'lesson')::int = 2;
  perform pg_temp.expect_error('select public.zero_complete(2, 8, 8)', 'zero_locked');
  perform pg_temp.expect_error('select public.zero_complete(22, 8, 8)', 'zero_bad_lesson');
  perform pg_temp.expect_error('select public.zero_complete(0, 8, 8)', 'zero_bad_lesson');
  perform pg_temp.expect_error('select public.zero_complete(1, 9, 8)', 'zero_bad_score');
  perform pg_temp.expect_error('select public.zero_complete(1, 2, 2)', 'zero_bad_score');
  -- 5 of 10 wrong = still a pass (half), 1 star
  r := public.zero_complete(1, 4, 10);
  assert r ->> 'passed' = 'false' and (r ->> 'stars')::int = 0 and (r ->> 'credits')::int = 0, 'more than half wrong = try again';
  perform pg_temp.expect_error('select public.zero_complete(2, 8, 8)', 'zero_locked');
  r := public.zero_complete(1, 5, 10);
  assert r ->> 'passed' = 'true' and (r ->> 'stars')::int = 1 and r ->> 'first' = 'true' and (r ->> 'credits')::int = 2, r::text;
  b0 := (r ->> 'balance')::int - 2;
  r := public.zero_complete(1, 10, 10);
  assert (r ->> 'stars')::int = 3 and (r ->> 'best')::int = 3 and r ->> 'first' = 'false' and (r ->> 'credits')::int = 0, 'replay: stars yes, credits no';
  r := public.zero_complete(1, 8, 10);
  assert (r ->> 'stars')::int = 2 and (r ->> 'best')::int = 3, 'best stars are kept';
  r := public.zero_complete(2, 8, 8);
  assert (r ->> 'credits')::int = 2 and (r ->> 'passed_count')::int = 2;
  b1 := (r ->> 'balance')::int;
  r := public.my_zero_progress();
  assert jsonb_array_length(r -> 'lessons') = 2;
  assert (r -> 'lessons' -> 0 ->> 'tries')::int = 4 and (r -> 'lessons' -> 0 ->> 'stars')::int = 3;
  assert b1 = b0 + 4, 'two lessons = 4 credits, replays give nothing';
  assert public.set_start_path('jlpt') = 'jlpt';
  assert public.my_zero_progress() ->> 'start_path' = 'jlpt';
  perform public.set_start_path('zero');
  perform pg_temp.expect_error('select public.set_start_path(''nope'')', 'bad_start_path');
  perform pg_temp.expect_error('select * from public.zero_progress', 'permission denied');
  perform pg_temp.expect_error('update public.zero_settings set credits_lesson = 999', 'permission denied');
  perform pg_temp.expect_error('select public.admin_zero_overview()', 'admin_only');
  perform pg_temp.expect_error('select public.admin_zero_save_settings(true, 9, 9, 9)', 'admin_only');
  perform pg_temp.expect_error('select * from public.teacher_class_zero(''00000000-0000-0000-0000-00000000c055'')', 'teacher');
  assert (public.get_badge_extras('zero_one') -> 'zero' ->> 'passed')::int = 2;
  assert public.get_badge_extras('zero_one') -> 'zero' ->> 'hira' = 'false';
end $$;
reset role;
-- lessons 3..13 passed directly (test shortcut) -> review 13 gives 5 credits and the Hiragana badge
insert into public.zero_progress (user_id, lesson, best_stars, tries, passed_at)
select '00000000-0000-0000-0000-0000000055a1', g, 2, 1, now() from generate_series(3, 12) g;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a1');
set role authenticated;
do $$ declare r jsonb; begin
  r := public.zero_complete(13, 20, 20);
  assert (r ->> 'credits')::int = 5, 'review test = 5 credits';
  assert public.get_badge_extras('zero_one') -> 'zero' ->> 'hira' = 'true';
end $$;
reset role;
-- teacher sees own class only
select pg_temp.as_user('00000000-0000-0000-0000-0000000055b1');
set role authenticated;
do $$ declare r record; begin
  select * into r from public.teacher_class_zero('00000000-0000-0000-0000-00000000c055');
  assert r.student_id = '00000000-0000-0000-0000-0000000055a1' and r.passed = 13 and r.stars = 3 + 3 + 2 * 10 + 3, r::text;
  perform pg_temp.expect_error('select * from public.teacher_class_zero(''00000000-0000-0000-0000-00000000c001'')', 'class_not_found');
end $$;
reset role;
-- admin: overview, list, settings
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
set role authenticated;
do $$ declare r jsonb; n int; begin
  r := public.admin_zero_overview();
  assert (r ->> 'started')::int = 1 and (r ->> 'graduated')::int = 0;
  assert (r -> 'signups' ->> 'zero')::int = 1 and (r -> 'signups' ->> 'jlpt')::int = 1;
  assert jsonb_array_length(r -> 'lessons') = 50 and (r -> 'lessons' -> 0 ->> 'passed')::int = 1;
  select count(*) into n from public.admin_zero_students('zero_o');
  assert n = 1;
  select count(*) into n from public.admin_zero_students('nobody_here');
  assert n = 0;
  r := public.admin_zero_save_settings(true, 3, 6, 25);
  assert (r ->> 'credits_lesson')::int = 3 and (r ->> 'credits_grad')::int = 25;
  perform pg_temp.expect_error('select public.admin_zero_save_settings(true, -1, 6, 25)', 'zero_bad_credits');
  perform public.admin_zero_save_settings(false, 3, 6, 25);
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a2');
set role authenticated;
do $$ begin
  assert public.my_zero_progress() ->> 'enabled' = 'false';
  perform pg_temp.expect_error('select public.zero_complete(1, 8, 8)', 'zero_closed');
end $$;
reset role;
update public.zero_settings set enabled = true, credits_lesson = 2, credits_review = 5, credits_grad = 20;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a2');
set role authenticated;
do $$ begin
  assert (public.zero_complete(1, 6, 6) ->> 'credits')::int = 2, 'course back on';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.credit_transactions where kind = 'zero_course') = 4;
  assert (select count(distinct idempotency_key) from public.credit_transactions where kind = 'zero_course') = 4;
  raise notice 'OK 0055: Zero Course (sign-up choice, unlock order, stars, pass at half, credits on first pass only, review 5, settings, on/off, teacher own class, admin overview, badges)';
end $$;

-- ---------------------------------------------------------------------
-- 0056: Zero Course part 2: lessons 22-50 open, pass dates, graduation
-- ---------------------------------------------------------------------
\ir ../migrations/0056_zero_course_part2.sql
\ir ../migrations/0056_zero_course_part2.sql
do $$ begin
  assert (select max_lesson from public.zero_settings) = 50, 'lessons 22-50 open';
end $$;
-- zero_one has passed 1..13; lessons 14..41 passed directly (test shortcut)
insert into public.zero_progress (user_id, lesson, best_stars, tries, passed_at)
select '00000000-0000-0000-0000-0000000055a1', g, 3, 1, now() from generate_series(14, 41) g;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a1');
set role authenticated;
do $$ declare r jsonb; l jsonb; begin
  r := public.my_zero_progress();
  assert (r ->> 'max_lesson')::int = 50;
  select x into l from jsonb_array_elements(r -> 'lessons') x where (x ->> 'lesson')::int = 1;
  assert l ->> 'passed_on' = to_char((now() at time zone 'Asia/Tokyo')::date, 'YYYY-MM-DD'), l::text;
  perform pg_temp.expect_error('select public.zero_complete(43, 8, 8)', 'zero_locked');
  r := public.zero_complete(42, 20, 20);
  assert (r ->> 'credits')::int = 5, 'kanji review = 5 credits';
  assert public.get_badge_extras('zero_one') -> 'zero' ->> 'kanji' = 'true', 'Kanji Starter';
  assert public.get_badge_extras('zero_one') -> 'zero' ->> 'grad' = 'false';
end $$;
reset role;
insert into public.zero_progress (user_id, lesson, best_stars, tries, passed_at)
select '00000000-0000-0000-0000-0000000055a1', g, 3, 1, now() from generate_series(43, 49) g;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a1');
set role authenticated;
do $$ declare r jsonb; l jsonb; begin
  perform pg_temp.expect_error('select public.zero_complete(51, 8, 8)', 'zero_bad_lesson');
  r := public.zero_complete(50, 14, 30);
  assert (r ->> 'passed') = 'false', 'graduation: more than half wrong fails';
  assert (r ->> 'credits')::int = 0;
  r := public.zero_complete(50, 28, 30);
  assert (r ->> 'passed') = 'true' and (r ->> 'stars')::int = 2 and (r ->> 'credits')::int = 20, r::text;
  assert (r ->> 'passed_count')::int = 50;
  r := public.zero_complete(50, 30, 30);
  assert (r ->> 'credits')::int = 0 and (r ->> 'best')::int = 3, 'graduation credits once';
  assert public.get_badge_extras('zero_one') -> 'zero' ->> 'grad' = 'true', 'Graduate badge';
  select x into l from jsonb_array_elements(public.my_zero_progress() -> 'lessons') x where (x ->> 'lesson')::int = 50;
  assert l ->> 'passed_on' is not null and (l ->> 'stars')::int = 3;
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
set role authenticated;
do $$ declare r jsonb; begin
  r := public.admin_zero_overview();
  assert (r ->> 'graduated')::int = 1, r::text;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.credit_transactions where kind = 'zero_course' and user_id = '00000000-0000-0000-0000-0000000055a1' and source = 'zero:50') = 1;
  raise notice 'OK 0056: Zero Course part 2 (lessons 22-50 open, pass dates, kanji review 5, graduation 20 once, Kanji Starter + Graduate badges)';
end $$;

-- ---------------------------------------------------------------------
-- 0057: JLPT application guide numbers (admin-edited, per exam)
-- ---------------------------------------------------------------------
\ir ../migrations/0057_jlpt_apply_guide.sql
\ir ../migrations/0057_jlpt_apply_guide.sql
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
set role authenticated;
do $$ declare v uuid; e record; begin
  select id into v from public.jlpt_exams where exam_date = '2026-12-06';
  perform public.admin_save_jlpt_guide(v, '2026-08-01', '2026-08-31', 7500, '2026-11-05', '2027-01-26', '  Apply by 17:00  ');
  select * into e from public.jlpt_exams where id = v;
  assert e.apply_from = '2026-08-01' and e.apply_until = '2026-08-31' and e.fee_yen = 7500, e::text;
  assert e.voucher_from = '2026-11-05' and e.results_from = '2027-01-26' and e.guide_note = 'Apply by 17:00';
  -- empty values clear (not known yet)
  perform public.admin_save_jlpt_guide(v, null, null, null, null, null, '');
  select * into e from public.jlpt_exams where id = v;
  assert e.apply_from is null and e.fee_yen is null and e.guide_note is null;
  perform pg_temp.expect_error(format('select public.admin_save_jlpt_guide(%L, ''2026-09-01'', ''2026-08-01'', null, null, null, null)', v), 'invalid_guide_dates');
  perform pg_temp.expect_error(format('select public.admin_save_jlpt_guide(%L, null, ''2026-12-06'', null, null, null, null)', v), 'invalid_guide_dates');
  perform pg_temp.expect_error(format('select public.admin_save_jlpt_guide(%L, null, null, null, null, ''2026-12-06'', null)', v), 'invalid_guide_dates');
  perform pg_temp.expect_error(format('select public.admin_save_jlpt_guide(%L, null, null, 200000, null, null, null)', v), 'invalid_fee');
  perform pg_temp.expect_error('select public.admin_save_jlpt_guide(gen_random_uuid(), null, null, null, null, null, null)', 'invalid_exam');
  -- the old save function still works and keeps the guide numbers
  perform public.admin_save_jlpt_guide(v, '2026-08-01', '2026-08-31', 7500, null, null, null);
  perform public.admin_save_jlpt_exam(v, '2026-12-06', '09:10', '15:10', 'Official (JEES)');
  assert (select fee_yen from public.jlpt_exams where id = v) = 7500, 'exam save keeps guide numbers';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a1');
set role authenticated;
do $$ declare v uuid; begin
  select id into v from public.jlpt_exams where exam_date = '2026-12-06';
  assert (select fee_yen from public.jlpt_exams where id = v) = 7500, 'students can read the guide numbers';
  perform pg_temp.expect_error(format('select public.admin_save_jlpt_guide(%L, null, null, null, null, null, null)', v), 'admin_only');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.admin_logs where action = 'save_jlpt_guide') >= 3;
  raise notice 'OK 0057: JLPT guide numbers (save, clear, date/fee checks, exam save keeps them, students read only)';
end $$;

-- ---------------------------------------------------------------------
-- 0058: Daily life (日常): themes, drafts, lesson parts, quiz, progress
-- ---------------------------------------------------------------------
\ir ../migrations/0058_daily_life.sql
\ir ../migrations/0058_daily_life.sql
do $$ begin
  assert (select count(*) from public.daily_themes) = 10, '10 themes';
  assert (select code from public.daily_themes where position = 4) = 'disaster', 'disaster is 4th';
  assert (select has_quiz from public.daily_themes where code = 'food') = false, 'food: lesson only';
end $$;
insert into public.daily_parts (id, theme, position, title_en, title_ja, title_ne) values
  ('00000000-0000-0000-0000-0000000d1001', 'numbers_time', 901, 'P1', 'P1', 'P1'),
  ('00000000-0000-0000-0000-0000000d1002', 'numbers_time', 902, 'P2', 'P2', 'P2'),
  ('00000000-0000-0000-0000-0000000d1003', 'numbers_time', 903, 'P3 (drafts only)', 'P3', 'P3'),
  ('00000000-0000-0000-0000-0000000d1004', 'food', 901, 'F1', 'F1', 'F1'),
  ('00000000-0000-0000-0000-0000000d1005', 'food', 902, 'F2', 'F2', 'F2');
insert into public.daily_items (id, part_id, theme, position, ja, kana, meaning_en) values
  ('00000000-0000-0000-0000-0000000d2001', '00000000-0000-0000-0000-0000000d1001', 'numbers_time', 1, '一', 'いち', 'one'),
  ('00000000-0000-0000-0000-0000000d2002', '00000000-0000-0000-0000-0000000d1001', 'numbers_time', 2, '二', 'に', 'two'),
  ('00000000-0000-0000-0000-0000000d2003', '00000000-0000-0000-0000-0000000d1002', 'numbers_time', 1, '三', 'さん', 'three'),
  ('00000000-0000-0000-0000-0000000d2004', '00000000-0000-0000-0000-0000000d1003', 'numbers_time', 1, '四', 'よん', 'four'),
  ('00000000-0000-0000-0000-0000000d2005', '00000000-0000-0000-0000-0000000d1004', 'food', 1, 'ご飯', 'ごはん', 'rice'),
  ('00000000-0000-0000-0000-0000000d2006', '00000000-0000-0000-0000-0000000d1005', 'food', 1, 'パン', 'ぱん', 'bread');
do $$ begin
  -- (the seeded lesson words from 0059/0060 are loaded too: all drafts as well)
  assert (select count(*) from public.daily_items where status = 'draft') = 6 + (select count(*) from public.daily_items i join public.daily_parts p on p.id = i.part_id where p.position < 900), 'new items start as drafts';
end $$;
-- a student sees no drafts
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a1');
set role authenticated;
do $$ declare r jsonb; begin
  assert (select count(*) from public.daily_items) = 0, 'students never see drafts';
  r := public.my_daily_progress();
  assert jsonb_array_length(r) = 10 and (r -> 0 ->> 'pct')::int = 0 and (r -> 0 ->> 'items')::int = 0, r::text;
  perform pg_temp.expect_error('select public.daily_read_part(''00000000-0000-0000-0000-0000000d1001'')', 'daily_bad_part');
  perform pg_temp.expect_error('select public.admin_daily_set_status(array[''00000000-0000-0000-0000-0000000d2001''::uuid], ''published'')', 'admin_only');
  perform pg_temp.expect_error('select public.admin_daily_overview()', 'admin_only');
  perform pg_temp.expect_error('insert into public.daily_progress (user_id, theme) values (auth.uid(), ''money'')', 'permission denied');
  perform pg_temp.expect_error('update public.daily_items set status = ''published''', 'permission denied');
end $$;
reset role;
-- the admin reviews (sees drafts), edits and publishes parts 1-2 and food
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
set role authenticated;
do $$ declare n int; r jsonb; begin
  assert (select count(*) from public.daily_items) = 6 + (select count(*) from public.daily_items i join public.daily_parts p on p.id = i.part_id where p.position < 900), 'admins see drafts';
  perform public.admin_daily_save_item('00000000-0000-0000-0000-0000000d2002', ' 二 ', 'に', ' two (2) ', 'दुई', '二人です。', 'Two people.', null, '', null);
  assert (select meaning_en from public.daily_items where id = '00000000-0000-0000-0000-0000000d2002') = 'two (2)';
  assert (select note_en from public.daily_items where id = '00000000-0000-0000-0000-0000000d2002') is null, 'empty = no tip';
  perform pg_temp.expect_error('select public.admin_daily_save_item(''00000000-0000-0000-0000-0000000d2002'', '' '', null, ''x'', null, null, null, null, null, null)', 'daily_item_required');
  perform pg_temp.expect_error('select public.admin_daily_save_item(gen_random_uuid(), ''x'', null, ''x'', null, null, null, null, null, null)', 'daily_bad_item');
  perform pg_temp.expect_error('select public.admin_daily_set_status(array[]::uuid[], ''live'')', 'daily_bad_status');
  n := public.admin_daily_set_status(array['00000000-0000-0000-0000-0000000d2001', '00000000-0000-0000-0000-0000000d2002',
         '00000000-0000-0000-0000-0000000d2003', '00000000-0000-0000-0000-0000000d2005', '00000000-0000-0000-0000-0000000d2006']::uuid[], 'published');
  assert n = 5, n::text;
  assert public.admin_daily_set_status(array['00000000-0000-0000-0000-0000000d2001']::uuid[], 'published') = 0, 'already published';
  r := public.admin_daily_overview();
  assert (r -> 0 ->> 'published')::int = 3 and (r -> 0 ->> 'drafts')::int = 1 + 125, r::text;
  perform pg_temp.expect_error('select public.admin_daily_save_settings(2, 5, 5)', 'daily_bad_settings');
  perform public.admin_daily_save_settings(3, 6, 70);
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a1');
set role authenticated;
do $$ declare r jsonb; b0 int; begin
  assert (select count(*) from public.daily_items) = 5, 'students see published items only';
  perform pg_temp.expect_error('select public.daily_read_part(''00000000-0000-0000-0000-0000000d1003'')', 'daily_bad_part');
  perform pg_temp.expect_error('select public.daily_quiz_complete(''numbers_time'', 9, 10)', 'daily_lesson_first');
  perform pg_temp.expect_error('select public.daily_quiz_complete(''food'', 9, 10)', 'daily_no_quiz');
  r := public.daily_read_part('00000000-0000-0000-0000-0000000d1001');
  assert (r ->> 'pct')::int = 25 and (r ->> 'credits')::int = 0 and r ->> 'lesson_done' = 'false', r::text;
  b0 := (r ->> 'balance')::int;
  r := public.daily_read_part('00000000-0000-0000-0000-0000000d1001');
  assert (r ->> 'parts_read')::int = 1, 'reading twice counts once';
  r := public.daily_read_part('00000000-0000-0000-0000-0000000d1002');
  assert (r ->> 'pct')::int = 50 and r ->> 'lesson_done' = 'true' and (r ->> 'credits')::int = 3, r::text;
  perform pg_temp.expect_error('select public.daily_quiz_complete(''numbers_time'', 11, 10)', 'daily_bad_score');
  perform pg_temp.expect_error('select public.daily_quiz_complete(''numbers_time'', 2, 3)', 'daily_bad_score');
  perform pg_temp.expect_error('select public.daily_quiz_complete(''nope'', 2, 10)', 'daily_no_quiz');
  r := public.daily_quiz_complete('numbers_time', 6, 10);
  assert r ->> 'passed' = 'false' and (r ->> 'credits')::int = 0 and (r ->> 'pct')::int = 50, r::text;
  r := public.daily_quiz_complete('numbers_time', 7, 10);
  assert r ->> 'passed' = 'true' and r ->> 'first' = 'true' and (r ->> 'credits')::int = 6 and (r ->> 'pct')::int = 100, r::text;
  r := public.daily_quiz_complete('numbers_time', 10, 10);
  assert (r ->> 'credits')::int = 0 and (r ->> 'quiz_best')::int = 100, 'quiz credits once';
  assert (r ->> 'balance')::int = b0 + 9, 'lesson 3 + quiz 6';
  -- food: lesson only, so the lesson is 100 %
  r := public.daily_read_part('00000000-0000-0000-0000-0000000d1004');
  assert (r ->> 'pct')::int = 50, r::text;
  r := public.daily_read_part('00000000-0000-0000-0000-0000000d1005');
  assert (r ->> 'pct')::int = 100 and (r ->> 'credits')::int = 3, r::text;
  r := public.my_daily_progress();
  assert (r -> 0 ->> 'pct')::int = 100 and (r -> 8 ->> 'pct')::int = 100 and (r -> 1 ->> 'pct')::int = 0, r::text;
  assert (select count(*) from public.daily_progress) = 2, 'own progress rows';
end $$;
reset role;
-- publishing a new part lowers the lesson share until it is read (quiz share stays)
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
set role authenticated;
select public.admin_daily_set_status(array['00000000-0000-0000-0000-0000000d2004']::uuid[], 'published');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000055a1');
set role authenticated;
do $$ declare r jsonb; begin
  r := public.my_daily_progress();
  assert (r -> 0 ->> 'pct')::int = 83 and (r -> 0 ->> 'parts_total')::int = 3, r::text;
  r := public.daily_read_part('00000000-0000-0000-0000-0000000d1003');
  assert (r ->> 'pct')::int = 100 and (r ->> 'credits')::int = 0, 'lesson credits once';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.credit_transactions where kind = 'daily_life' and user_id = '00000000-0000-0000-0000-0000000055a1') = 3;
  assert (select count(*) from public.admin_logs where action = 'daily_published') = 3;
  assert (select count(*) from public.admin_logs where action = 'daily_edit_item') = 1;
  raise notice 'OK 0058: Daily life (10 themes, drafts hidden from students, admin edit + publish, parts read, lesson 50 + quiz 50, food 100, credits once)';
end $$;

-- 0059: numbers_time lesson content, all drafts, safe to run twice
\ir ../migrations/0059_daily_numbers_time.sql
\ir ../migrations/0059_daily_numbers_time.sql
do $$ begin
  assert (select count(*) from public.daily_parts where theme = 'numbers_time' and position < 900) = 9, '9 lesson parts';
  assert (select count(*) from public.daily_items i join public.daily_parts p on p.id = i.part_id
          where p.theme = 'numbers_time' and p.position < 900 and i.status = 'draft' and i.theme = p.theme) = 125, '125 draft words';
  raise notice 'OK 0059: numbers_time content (9 parts, 125 words, all drafts, runs twice)';
end $$;

-- 0060: greetings, factory_safety, disaster lesson content, all drafts, safe to run twice
\ir ../migrations/0060_daily_greetings_safety_disaster.sql
\ir ../migrations/0060_daily_greetings_safety_disaster.sql
do $$ begin
  assert (select count(*) from public.daily_parts where theme = 'greetings') = 8, '8 greetings parts';
  assert (select count(*) from public.daily_parts where theme = 'factory_safety') = 9, '9 safety parts';
  assert (select count(*) from public.daily_parts where theme = 'disaster') = 7, '7 disaster parts';
  assert (select count(*) from public.daily_items where theme = 'greetings' and status = 'draft') = 118, '118 greetings drafts';
  assert (select count(*) from public.daily_items where theme = 'factory_safety' and status = 'draft') = 125, '125 safety drafts';
  assert (select count(*) from public.daily_items where theme = 'disaster' and status = 'draft') = 80, '80 disaster drafts';
  assert not exists (select 1 from public.daily_items i join public.daily_parts p on p.id = i.part_id where i.theme <> p.theme), 'items sit in their own theme';
  assert (select count(*) from public.daily_items where theme = 'numbers_time' and status = 'draft' and position < 900) >= 125, 'theme 1 untouched';
  raise notice 'OK 0060: greetings 118, factory_safety 125, disaster 80 words (all drafts, runs twice)';
end $$;

-- 0061: work_manners, health, living, transport, food, money lesson content, all drafts, safe to run twice
\ir ../migrations/0061_daily_work_health_living_transport_food_money.sql
\ir ../migrations/0061_daily_work_health_living_transport_food_money.sql
do $$
declare
  want constant jsonb := '{"work_manners":[7,83],"health":[6,89],"living":[6,73],"transport":[5,62],"food":[6,80],"money":[5,60]}';
  k text;
begin
  for k in select jsonb_object_keys(want) loop
    assert (select count(*) from public.daily_parts where theme = k and position < 900) = (want -> k ->> 0)::int, k || ' parts';
    assert (select count(*) from public.daily_items i join public.daily_parts p on p.id = i.part_id
            where p.theme = k and p.position < 900 and i.status = 'draft') = (want -> k ->> 1)::int, k || ' drafts';
  end loop;
  assert not exists (select 1 from public.daily_items i join public.daily_parts p on p.id = i.part_id where i.theme <> p.theme), 'items sit in their own theme';
  assert (select count(*) from public.daily_items where theme in ('greetings', 'factory_safety', 'disaster')) = 323, 'themes 2-4 untouched';
  assert (select count(*) from public.daily_themes t where exists (select 1 from public.daily_parts p where p.theme = t.code and p.position < 900)) = 10, 'all 10 themes have lessons';
  raise notice 'OK 0061: work_manners 83, health 89, living 73, transport 62, food 80, money 60 words (all drafts, runs twice)';
end $$;

-- 0062: send credits as a gift (direct or by code), congratulations pop-up once, 🔔, name shown or hidden
\ir ../migrations/0062_credit_gifts.sql
\ir ../migrations/0062_credit_gifts.sql
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
do $$ begin
  perform pg_temp.expect_error('select public.admin_send_credits(array[''x''], 500, null, true)', 'admin_only');
  perform pg_temp.expect_error('select public.admin_credit_gifts()', 'admin_only');
  perform pg_temp.expect_error('select * from public.credit_gifts', 'permission denied');
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000001f3');
set role authenticated;
do $$
declare
  a text := (select username from public.profiles where id = '00000000-0000-0000-0000-000000000382');
  b text := (select username from public.profiles where id = '00000000-0000-0000-0000-000000000381');
  r jsonb;
begin
  perform pg_temp.expect_error('select public.admin_send_credits(array[]::text[], 500, null, true)', 'invalid_request');
  perform pg_temp.expect_error('select public.admin_send_credits(array[''x''], 0, null, true)', 'invalid_request');
  perform pg_temp.expect_error(format('select public.admin_send_credits(array[%L], 500, repeat(''x'', 201), true)', a), 'invalid_request');
  -- shown name, written with @ and capitals, plus one unknown name
  r := public.admin_send_credits(array['@' || upper(a), 'nobody_here_x'], 500, ' Happy new year! ', true);
  assert (r ->> 'sent')::int = 1 and r -> 'missing' = '["nobody_here_x"]'::jsonb, r::text;
  -- hidden name
  r := public.admin_send_credits(array[b, b], 30, null, false);
  assert (r ->> 'sent')::int = 1, 'same name twice = one gift: ' || r::text;
  r := public.admin_credit_gifts();
  assert jsonb_array_length(r) = 2 and (r -> 0 ->> 'to') = b and not (r -> 0 ->> 'seen')::boolean, r::text;
  -- codes can show the sender and a message; the old 4-argument call still works
  perform public.admin_create_coupon('SHOWNAME', 20, 5, null, true, 'From the team');
  perform public.admin_create_coupon('HIDENAME', 20, 5, null);
  r := (select x from jsonb_array_elements(public.admin_coupons()) x where x ->> 'code' = 'SHOWNAME');
  assert (r ->> 'show_name')::boolean and r ->> 'message' = 'From the team', r::text;
end $$;
reset role;
-- (0045's limit is 10 wrong tries an hour, and this person used them up there)
delete from public.coupon_attempts where user_id = '00000000-0000-0000-0000-000000000382';
select set_config('gz.admin_name', (select username from public.profiles where id = '00000000-0000-0000-0000-0000000001f3'), false);
select pg_temp.as_user('00000000-0000-0000-0000-000000000382');
set role authenticated;
do $$
declare
  admin_name text := current_setting('gz.admin_name');
  b0 numeric := (public.my_aquarium() ->> 'balance')::numeric;
  g jsonb;
  r jsonb;
begin
  g := public.take_credit_gifts();
  assert jsonb_array_length(g) = 1 and (g -> 0 ->> 'credits')::int = 500 and g -> 0 ->> 'from' = admin_name
         and g -> 0 ->> 'message' = 'Happy new year!', g::text;
  assert public.take_credit_gifts() = '[]'::jsonb, 'pop-up only once';
  assert exists (select 1 from jsonb_array_elements(public.my_notifications(60) -> 'items') n
                 where n ->> 'kind' = 'credit_gift' and n ->> 'actor' = admin_name and (n -> 'data' ->> 'credits')::int = 500), '🔔 with name';
  -- a code that shows the name
  r := public.redeem_coupon('SHOWNAME');
  assert (r ->> 'ok')::boolean and r ->> 'from' = admin_name and r ->> 'message' = 'From the team', r::text;
  r := public.redeem_coupon('HIDENAME');
  assert (r ->> 'ok')::boolean and r ->> 'from' is null, r::text;
  assert (public.my_aquarium() ->> 'balance')::numeric = b0 + 40, 'codes add credits';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-000000000381');
set role authenticated;
do $$ declare g jsonb := public.take_credit_gifts(); begin
  assert jsonb_array_length(g) = 1 and (g -> 0 ->> 'credits')::int = 30 and g -> 0 ->> 'from' is null, 'hidden name: ' || g::text;
  assert exists (select 1 from jsonb_array_elements(public.my_notifications(60) -> 'items') n
                 where n ->> 'kind' = 'credit_gift' and n ->> 'actor' is null), '🔔 without name';
end $$;
reset role;
do $$ begin
  assert (select sum(spendable_delta) from public.credit_transactions where source like 'gift:%') = 530, 'gift credits';
  assert (select sum(lifetime_delta) from public.credit_transactions where source like 'gift:%') = 0, 'spendable only';
  assert (select count(*) from public.admin_logs where action = 'credits_gift') = 2, 'logged';
  assert (select count(*) from public.credit_gifts where seen_at is null) = 0, 'all seen';
  raise notice 'OK 0062: send credits (direct or by code), pop-up once, 🔔, name shown/hidden, logged';
end $$;

\echo 'ALL TESTS PASSED'

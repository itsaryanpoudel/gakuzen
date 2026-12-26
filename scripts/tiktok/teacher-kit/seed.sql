-- Made-up sample data for filming the teacher pages. Local test database only.
do $$
declare
  t uuid := '00000000-0000-4000-8000-000000000001';
  cls uuid := '00000000-0000-4000-8000-0000000000c1';
  names text[][] := array[
    ['Sita','Gurung','NP'],['Ram','Thapa','NP'],['Anisha','Rai','JP'],['Bikash','Tamang','NP'],
    ['Priya','Shrestha','JP'],['Suman','Magar','NP'],['Kabita','Karki','NP'],['Nabin','Adhikari','JP']];
  sid uuid; s uuid; i int; d int; k int; q record; n int; ok int; started timestamptz; correct boolean; pos int;
  ev uuid := '00000000-0000-4000-8000-0000000000e1';
begin
  insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
  values (t, 'teacher@example.test', '{"first_name":"Yuki","last_name":"Sato","country_code":"JP"}', now());
  update public.profiles set role = 'teacher', username = 'sato_sensei' where id = t;
  insert into public.classes (id, teacher_id, name, code, created_at) values (cls, t, 'N5 Morning Class', '7KX4PQ', now() - interval '20 days');

  for i in 1 .. array_length(names, 1) loop
    sid := ('00000000-0000-4000-8000-0000000001' || lpad(i::text, 2, '0'))::uuid;
    insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
    values (sid, 'student' || i || '@example.test',
      jsonb_build_object('first_name', names[i][1], 'last_name', names[i][2], 'country_code', names[i][3], 'start_path', 'jlpt'), now());
    update public.profiles set created_at = now() - interval '18 days', goal_level = 'N5' where id = sid;
    insert into public.class_members (class_id, student_id, joined_at) values (cls, sid, now() - interval '18 days' + (i || ' hours')::interval);

    -- quizzes over the last 8 days (more for the keen ones)
    for d in 0 .. 7 loop
      continue when (i + d) % 3 = 0 and d > 0;
      for k in 1 .. (case when i <= 3 then 2 else 1 end) loop
        s := gen_random_uuid();
        started := date_trunc('day', now()) - (d || ' days')::interval + ((8 + i + k * 3) || ' hours')::interval;
        if started > now() then started := now() - ((i * 7 + k * 20) || ' minutes')::interval; end if;
        n := 10; ok := 0; pos := 0;
        insert into public.quiz_sessions (id, user_id, section, mode, scope, category, question_count, seconds_per_question, status, started_at, completed_at)
        values (s, sid, 'jlpt', 'standard', 'N5', case when k = 1 then 'kanji' else 'vocabulary' end, n, 20, 'completed', started, started + interval '4 minutes');
        for q in select * from public.questions where level = 'N5' and category = case when k = 1 then 'kanji' else 'vocabulary' end order by md5(id || s::text) limit n loop
          pos := pos + 1;
          correct := (abs(hashtext(q.id || s::text)) % 100) < 55 + i * 4;
          if correct then ok := ok + 1; end if;
          insert into public.quiz_answers (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, explanation_en,
            shown_at, answered_at, outcome, selected_index, seconds)
          values (s, pos, q.id, q.level, q.category, q.question_type, q.prompt, array[q.correct_answer] || q.wrong_answers[1:3], 0, q.explanation_en,
            started + (pos * 20 || ' seconds')::interval, started + (pos * 20 + 8 || ' seconds')::interval,
            case when correct then 'correct' else 'wrong' end, case when correct then 0 else 1 end, 8);
        end loop;
        update public.quiz_sessions set correct_count = ok, wrong_count = n - ok, skipped_count = 0, timeout_count = 0 where id = s;
      end loop;
      insert into public.flashcard_days (user_id, day, cards) values (sid, (now() - (d || ' days')::interval)::date, 10 + i) on conflict do nothing;
      insert into public.daily_activity (user_id, day) values (sid, (now() - (d || ' days')::interval)::date) on conflict do nothing;
    end loop;

    -- online now: 5 of 8 have a page open; 3 of them answered in the last few minutes
    if i <= 5 then insert into public.user_presence (user_id, last_seen_at) values (sid, now() - (i || ' seconds')::interval); end if;
  end loop;
  insert into public.user_presence (user_id, last_seen_at) values (t, now());

  -- a message to the class, read by 6 of 8
  insert into public.events (id, title, description, category, audience, requires_confirmation, status, created_by, created_by_role, publish_at, created_at)
  values (ev, 'Mock test on Friday', 'We will do an N5 mock test on Friday at 10:00. Please practise kanji every day this week!',
    'announcement', 'classes', true, 'published', t, 'teacher', now() - interval '1 day', now() - interval '1 day');
  insert into public.event_targets (event_id, class_id) values (ev, cls);
  insert into public.event_confirmations (event_id, user_id, confirmed_at)
  select ev, ('00000000-0000-4000-8000-0000000001' || lpad(g::text, 2, '0'))::uuid, now() - ((g * 37) || ' minutes')::interval from generate_series(1, 6) g;
end $$;

-- An earlier week (a copy, one answer worse per quiz), so "compared with the 7 days before" is normal.
create temp table m as select id old, gen_random_uuid() new from public.quiz_sessions where started_at > now() - interval '8 days';
insert into public.quiz_sessions (id, user_id, section, mode, scope, category, question_count, seconds_per_question, status, correct_count, wrong_count, skipped_count, timeout_count, credits_change, started_at, completed_at)
select m.new, user_id, section, mode, scope, category, question_count, seconds_per_question, status, greatest(0, correct_count - 1), least(10, wrong_count + 1), skipped_count, timeout_count, credits_change, started_at - interval '7 days 2 hours', completed_at - interval '7 days 2 hours'
from public.quiz_sessions s join m on m.old = s.id;
insert into public.quiz_answers (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, explanation_en, shown_at, answered_at, outcome, selected_index, seconds)
select m.new, position, question_id, level, category, question_type, prompt, options, correct_index, explanation_en, shown_at - interval '7 days 2 hours', answered_at - interval '7 days 2 hours',
  case when position = 1 then 'wrong' else outcome end, case when position = 1 then 1 else selected_index end, seconds
from public.quiz_answers a join m on m.old = a.session_id;
insert into public.flashcard_days (user_id, day, cards) select user_id, day - 7, cards - 2 from public.flashcard_days on conflict do nothing;
insert into public.daily_activity (user_id, day) select user_id, day - 7 from public.daily_activity on conflict do nothing;

-- Credits for every correct answer.
insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, created_at)
select s.user_id, 1, 1, 'quiz_correct', 'sample', a.answered_at
from public.quiz_answers a join public.quiz_sessions s on s.id = a.session_id where a.outcome = 'correct';
update public.quiz_sessions set credits_change = correct_count;

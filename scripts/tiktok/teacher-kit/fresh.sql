update public.user_presence set last_seen_at = now() - interval '20 seconds' * (abs(hashtext(user_id::text)) % 6);
with latest as (
  select distinct on (user_id) id, user_id from public.quiz_sessions
  where user_id in ('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000103')
  order by user_id, started_at desc),
moved as (
  update public.quiz_sessions s set started_at = now() - interval '6 minutes' - (right(l.user_id::text, 1)::int * interval '1 minute'),
    completed_at = now() - interval '2 minutes' - (right(l.user_id::text, 1)::int * interval '1 minute')
  from latest l where s.id = l.id returning s.id, s.started_at)
update public.quiz_answers a set shown_at = m.started_at + a.position * interval '20 seconds',
  answered_at = m.started_at + a.position * interval '20 seconds' + interval '8 seconds'
from moved m where a.session_id = m.id;

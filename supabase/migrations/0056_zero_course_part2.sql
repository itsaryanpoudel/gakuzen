-- =====================================================================
-- 0056: Japanese Zero Course, part 2 (owner, Dec 2026)
-- =====================================================================
-- Part 2 of the course adds lessons 22-50 to the app (first words,
-- numbers and time, first kanji, first sentences and the graduation test).
--
-- * zero_settings.max_lesson goes from 21 to 50, so lessons 22-50 can be
--   finished. (The app still only opens the lessons it has.)
-- * my_zero_progress also gives the day each lesson was first passed
--   (Japan time), so the graduation certificate can show its date.
-- * Credits, stars, unlocking and badges are unchanged (0055 already gives
--   +5 for the review tests 28/35/42/49 and +20 for the graduation test 50,
--   and get_badge_extras already knows Kanji Starter (42) and Graduate (50)).
--
-- Needs 0055. Safe to run more than once. No learner data changed.

alter table public.zero_settings alter column max_lesson set default 50;
update public.zero_settings set max_lesson = 50, updated_at = now() where max_lesson < 50;

/** The learner's course page: settings, sign-up choice and every lesson tried
 *  (with the day it was first passed, Japan time). */
create or replace function public.my_zero_progress()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  s public.zero_settings;
begin
  select * into s from public.zero_settings where id;
  return jsonb_build_object(
    'enabled', coalesce(s.enabled, true),
    'max_lesson', coalesce(s.max_lesson, 50),
    'credits', jsonb_build_object('lesson', coalesce(s.credits_lesson, 2), 'review', coalesce(s.credits_review, 5), 'grad', coalesce(s.credits_grad, 20)),
    'start_path', (select start_path from public.profiles where id = v_me),
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'lesson', lesson,
        'stars', best_stars,
        'passed', passed_at is not null,
        'passed_on', to_char((passed_at at time zone 'Asia/Tokyo')::date, 'YYYY-MM-DD'),
        'tries', tries
      ) order by lesson)
      from public.zero_progress where user_id = v_me
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.my_zero_progress() from public, anon;
grant execute on function public.my_zero_progress() to authenticated;

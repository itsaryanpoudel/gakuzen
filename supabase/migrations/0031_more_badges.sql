-- =====================================================================
-- 0031: twice as many badges (owner, Dec 2026)
-- =====================================================================
-- My Page badges go from 30 to 57 (+3 battle badges later). Bigger goals
-- for the existing series are calculated from numbers the app already has;
-- the new series need a few more numbers, which this read-only function
-- returns for one student:
--   fish      Kanji Fishing: fish caught, kg caught, golden fish, and how
--             many Japan weeks they were Top Fisherman (#1 by kg)
--   aquarium  fish ever put in the aquarium, most fish alive at the same
--             time, strongest fish (feeds), longest a fish has lived (days)
--   friends   accepted friends now
--   cards     flashcards reviewed, best flashcard streak (days in a row)
-- Like the rest of a profile, any logged-in student can see these numbers.
-- Safe to run more than once. Changes no data. Needs 0013, 0019, 0023, 0030.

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

-- =====================================================================
-- Gakuzen — "You won a badge!" pop-up
--
-- * Badges are still calculated from each student's results (lib/badges.ts).
--   This table only remembers which badges a student has already been
--   congratulated for, and when they were first won, so the pop-up shows
--   once per badge for the account (not again on another phone or after
--   logging in again).
-- * Students who already have badges when this is installed are not
--   flooded with pop-ups for old badges: their first check records what
--   they have without a pop-up; only badges won after that get one.
-- * No table access for users: only claim_badges().
--
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after
-- 0001–0013). Safe to run twice. Existing data is not changed.
-- =====================================================================

do $$
begin
  if to_regclass('public.badge_awards') is null then
    create table public.badge_awards (
      user_id uuid not null references public.profiles (id) on delete cascade,
      -- e.g. quiz-1, streak-7, star-N3. '_baseline' marks an account that
      -- existed before this table: its first check gives no pop-ups.
      badge_id text not null check (badge_id ~ '^([a-z]{1,20}(-[A-Za-z0-9]{1,10})?|_baseline)$'),
      earned_at timestamptz not null default now(),
      primary key (user_id, badge_id)
    );
    insert into public.badge_awards (user_id, badge_id)
    select id, '_baseline' from public.profiles;
  end if;
end;
$$;

alter table public.badge_awards enable row level security;
revoke all on public.badge_awards from anon, authenticated;

-- The student's currently earned badges (as calculated by the app) →
-- the ones not congratulated before, which the app then shows in a pop-up.
-- Each badge is returned once only, even with two tabs open at once.
create or replace function public.claim_badges(p_ids text[])
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_baseline boolean;
  v_new text[];
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_ids is null or cardinality(p_ids) > 200
     or exists (select 1 from unnest(p_ids) b where b is null or b !~ '^[a-z]{1,20}(-[A-Za-z0-9]{1,10})?$') then
    raise exception 'invalid_request';
  end if;

  -- First check for an account from before this feature: record silently.
  delete from public.badge_awards where user_id = v_uid and badge_id = '_baseline';
  v_baseline := found;

  with ins as (
    insert into public.badge_awards (user_id, badge_id)
    select distinct v_uid, b from unnest(p_ids) b
    on conflict do nothing
    returning badge_id
  )
  select coalesce(array_agg(badge_id order by badge_id), '{}') into v_new from ins;

  return case when v_baseline then '{}'::text[] else v_new end;
end;
$$;

revoke all on function public.claim_badges(text[]) from public, anon;
grant execute on function public.claim_badges(text[]) to authenticated;

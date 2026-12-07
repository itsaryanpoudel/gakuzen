-- =====================================================================
-- 0028: "Welcome to Gakuzen" at most once every 3 hours (owner, Dec 2026)
-- =====================================================================
-- The short welcome animation on the dashboard used to play once a day,
-- together with the daily login bonus. Now it plays at most once every
-- 3 hours per account (on any phone or computer). The daily bonus stays
-- once a day and is not changed.
--
-- One small private table remembers when each account last saw the
-- animation. Nobody can read it directly; only the function below uses it.
-- Deleted together with the account.
--
-- Safe to run more than once. Changes no existing data. Needs 0001.

create table if not exists public.welcome_seen (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table public.welcome_seen enable row level security;
revoke all on public.welcome_seen from anon, authenticated;

-- Called by the dashboard before it plays the animation. Returns true
-- (and remembers the time) only if this account has not seen it in the
-- last 3 hours, so two devices or tabs can't both play it.
create or replace function public.mark_welcome_seen()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_rows int;
begin
  insert into public.welcome_seen (user_id, seen_at)
  values (v_uid, now())
  on conflict (user_id) do update
    set seen_at = excluded.seen_at
    where public.welcome_seen.seen_at <= now() - interval '3 hours';
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

revoke execute on function public.mark_welcome_seen() from public, anon;
grant execute on function public.mark_welcome_seen() to authenticated;

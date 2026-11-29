-- =====================================================================
-- Gakuzen — explicit table permissions
--
-- Newer Supabase projects don't automatically give the website's roles
-- permission to read new tables. Row Level Security (set up in 0001)
-- still decides WHICH rows each user can see — this only allows the
-- reads at all. Safe to run more than once.
--
-- HOW TO RUN: Supabase → SQL Editor → paste → Run (after 0001 and 0002).
-- =====================================================================

grant usage on schema public to anon, authenticated;

grant select on
  public.profiles,
  public.questions,
  public.quiz_settings,
  public.credit_rules,
  public.platform_settings,
  public.growth_levels,
  public.quiz_sessions,
  public.quiz_answers,
  public.notebook_entries,
  public.credit_transactions,
  public.daily_activity,
  public.admin_logs
to authenticated;

-- Students may delete entries from their own Study Notebook (RLS checks ownership).
grant delete on public.notebook_entries to authenticated;

-- Make sure every account has a profile (e.g. accounts created while the
-- setup was being installed).
insert into public.profiles (id, username, first_name, last_name)
select u.id,
       public.generate_username(coalesce(u.raw_user_meta_data ->> 'first_name', ''), coalesce(u.raw_user_meta_data ->> 'last_name', '')),
       coalesce(u.raw_user_meta_data ->> 'first_name', ''),
       coalesce(u.raw_user_meta_data ->> 'last_name', '')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
order by u.created_at;

-- =====================================================================
-- Gakuzen — allow Japanese ('ja') as an interface language.
-- HOW TO RUN: Supabase → SQL Editor → paste → Run. Safe to run again.
-- =====================================================================

alter table public.profiles drop constraint if exists profiles_preferred_language_check;
alter table public.profiles
  add constraint profiles_preferred_language_check check (preferred_language in ('en', 'ja', 'ne'));

create or replace function public.update_my_settings(p_show_in_community boolean, p_language text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  if p_language not in ('en', 'ja', 'ne') then
    raise exception 'invalid_language';
  end if;
  update public.profiles
  set show_in_community = coalesce(p_show_in_community, show_in_community),
      preferred_language = p_language
  where id = v_uid;
end;
$$;

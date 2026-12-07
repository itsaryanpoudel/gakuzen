-- =====================================================================
-- 0024: fix Admin → Kanji Fishing → "Turn Auto-approve on / off"
--
-- On Supabase the button failed with "UPDATE requires a WHERE clause":
-- Supabase refuses an UPDATE or DELETE without WHERE when it comes from the
-- website (a safety rule), and the 0023 function changed the settings
-- without saying which row. Same function, now changing only the one
-- settings row (`where id`, like the other settings functions).
--
-- Changes no data. Safe to run twice. Needs 0023.
-- =====================================================================

create or replace function public.admin_set_fishing_auto_approve(p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.platform_settings
  set fishing_auto_approve = coalesce(p_on, false), updated_at = now(), updated_by = auth.uid()
  where id;
  perform public.log_admin_action('fishing_auto_approve', null, null, jsonb_build_object('on', coalesce(p_on, false)));
end;
$$;

revoke all on function public.admin_set_fishing_auto_approve(boolean) from public, anon;
grant execute on function public.admin_set_fishing_auto_approve(boolean) to authenticated;

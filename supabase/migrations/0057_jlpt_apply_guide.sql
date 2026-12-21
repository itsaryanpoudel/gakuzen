-- =====================================================================
-- Gakuzen — JLPT application guide (numbers that change every exam)
--
-- The "How to apply" guide (/jlpt/apply) explains the steps, which do
-- not change. The numbers that change every exam (application period,
-- fee, when the exam voucher arrives, when results come out) are saved
-- with each exam date and edited in Admin → JLPT Exam Dates. When a
-- value is empty, the guide says "check the official site".
-- These are the numbers for applying IN JAPAN (JEES / MyJLPT).
--
-- Adds nullable columns only; no data is changed. Safe to run twice.
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after 0007).
-- =====================================================================

alter table public.jlpt_exams
  add column if not exists apply_from date,
  add column if not exists apply_until date,
  add column if not exists fee_yen integer,
  add column if not exists voucher_from date,
  add column if not exists results_from date,
  add column if not exists guide_note text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'jlpt_exams_guide_check') then
    alter table public.jlpt_exams add constraint jlpt_exams_guide_check check (
      (fee_yen is null or fee_yen between 0 and 100000)
      and (guide_note is null or length(guide_note) <= 300)
      and (apply_from is null or apply_until is null or apply_from <= apply_until)
      and (apply_until is null or apply_until < exam_date)
      and (voucher_from is null or voucher_from <= exam_date)
      and (results_from is null or results_from > exam_date)
    );
  end if;
end;
$$;

-- Saves the guide numbers of one exam (admin only). Empty = not known yet.
create or replace function public.admin_save_jlpt_guide(
  p_id uuid,
  p_apply_from date,
  p_apply_until date,
  p_fee_yen integer,
  p_voucher_from date,
  p_results_from date,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_date date;
begin
  select exam_date into v_date from public.jlpt_exams where id = p_id;
  if v_date is null then
    raise exception 'invalid_exam';
  end if;
  if p_fee_yen is not null and (p_fee_yen < 0 or p_fee_yen > 100000) then
    raise exception 'invalid_fee';
  end if;
  if (p_apply_from is not null and p_apply_until is not null and p_apply_from > p_apply_until)
     or (p_apply_until is not null and p_apply_until >= v_date)
     or (p_voucher_from is not null and p_voucher_from > v_date)
     or (p_results_from is not null and p_results_from <= v_date) then
    raise exception 'invalid_guide_dates';
  end if;
  update public.jlpt_exams
  set apply_from = p_apply_from,
      apply_until = p_apply_until,
      fee_yen = p_fee_yen,
      voucher_from = p_voucher_from,
      results_from = p_results_from,
      guide_note = nullif(left(trim(coalesce(p_note, '')), 300), ''),
      updated_at = now(),
      updated_by = v_admin
  where id = p_id;
  perform public.log_admin_action('save_jlpt_guide', null, null,
    jsonb_build_object('date', v_date, 'apply_from', p_apply_from, 'apply_until', p_apply_until,
                       'fee_yen', p_fee_yen, 'voucher_from', p_voucher_from, 'results_from', p_results_from));
end;
$$;

revoke all on function public.admin_save_jlpt_guide(uuid, date, date, integer, date, date, text) from public, anon;
grant execute on function public.admin_save_jlpt_guide(uuid, date, date, integer, date, date, text) to authenticated;

import type { createClient } from '@/lib/supabase/server'
import { examCalendar, nextExam, DEFAULT_AFTERNOON, DEFAULT_MORNING } from './jlpt-exams'

/**
 * The yearly numbers for the "How to apply" guide (migration 0057): saved
 * with each exam in Admin → JLPT Exam Dates. Empty = not announced yet; the
 * guide then says "check the official site". These are for Japan only.
 */
export interface GuideExam {
  date: string
  morning: string
  afternoon: string
  estimated: boolean
  applyFrom: string | null
  applyUntil: string | null
  feeYen: number | null
  voucherFrom: string | null
  resultsFrom: string | null
  note: string | null
}

/** Official sites (stable addresses; the guide always links to them). */
export const JLPT_OFFICIAL = 'https://www.jlpt.jp/'
export const JLPT_OFFICIAL_EN = 'https://www.jlpt.jp/e/'
export const MYJLPT = 'https://info.jees-jlpt.jp/'

type Row = {
  exam_date: string
  morning_start: string
  afternoon_start: string
  apply_from?: string | null
  apply_until?: string | null
  fee_yen?: number | null
  voucher_from?: string | null
  results_from?: string | null
  guide_note?: string | null
}

/** The next exam (saved or estimated) with its guide numbers. */
export async function loadGuideExam(supabase: ReturnType<typeof createClient>, now = Date.now()): Promise<GuideExam | null> {
  const since = new Date(now - 86400000).toISOString().slice(0, 10)
  const full = await supabase
    .from('jlpt_exams')
    .select('exam_date, morning_start, afternoon_start, apply_from, apply_until, fee_yen, voucher_from, results_from, guide_note')
    .gte('exam_date', since)
    .order('exam_date')
    .limit(6)
  // Before migration 0057 the new columns do not exist yet: dates only.
  const res = full.error
    ? await supabase.from('jlpt_exams').select('exam_date, morning_start, afternoon_start').gte('exam_date', since).order('exam_date').limit(6)
    : full
  const rows = (res.data ?? []) as Row[]
  const saved = rows.map((r) => ({ date: r.exam_date, morning: r.morning_start.slice(0, 5), afternoon: r.afternoon_start.slice(0, 5) }))
  const next = nextExam(examCalendar(saved, now), null, now)
  if (!next) return null
  const row = rows.find((r) => r.exam_date === next.date)
  return {
    date: next.date,
    morning: next.morning || DEFAULT_MORNING,
    afternoon: next.afternoon || DEFAULT_AFTERNOON,
    estimated: Boolean(next.estimated),
    applyFrom: row?.apply_from ?? null,
    applyUntil: row?.apply_until ?? null,
    feeYen: row?.fee_yen ?? null,
    voucherFrom: row?.voucher_from ?? null,
    resultsFrom: row?.results_from ?? null,
    note: row?.guide_note ?? null,
  }
}

/** Where the application period stands today (Japan date). */
export function applyStatus(e: GuideExam, now = Date.now()): 'open' | 'soon' | 'closed' | 'unknown' {
  const today = new Date(now + 9 * 3600000).toISOString().slice(0, 10)
  if (e.applyUntil && today > e.applyUntil) return 'closed'
  if (e.applyFrom && today < e.applyFrom) return 'soon'
  if (e.applyFrom && e.applyUntil) return 'open'
  return 'unknown'
}

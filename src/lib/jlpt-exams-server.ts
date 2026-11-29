import type { createClient } from '@/lib/supabase/server'
import type { ExamDate } from './jlpt-exams'

/** Upcoming JLPT exams for the countdown (from yesterday, so today's still counts). */
export async function loadExamDates(supabase: ReturnType<typeof createClient>): Promise<ExamDate[]> {
  const { data } = await supabase
    .from('jlpt_exams')
    .select('exam_date, morning_start, afternoon_start')
    .gte('exam_date', new Date(Date.now() - 86400000).toISOString().slice(0, 10))
    .order('exam_date')
    .limit(6)
  return ((data ?? []) as { exam_date: string; morning_start: string; afternoon_start: string }[]).map((e) => ({
    date: e.exam_date,
    morning: e.morning_start.slice(0, 5),
    afternoon: e.afternoon_start.slice(0, 5),
  }))
}

// JLPT exam dates for the countdown on the JLPT page.
// Official dates/times come from the database (Admin → JLPT Exam Dates).
// If no future date has been entered yet, the countdown uses the usual
// rule (first Sunday of July and of December, Japan) and says the date is
// estimated, so it never shows a date that has already passed.

export interface ExamDate {
  date: string // 'YYYY-MM-DD' (Japan)
  morning: string // 'HH:MM' start for N1, N2
  afternoon: string // 'HH:MM' start for N3, N4, N5
  estimated?: boolean
}

export const DEFAULT_MORNING = '09:10'
export const DEFAULT_AFTERNOON = '15:10'

/** Start time in ms for a level ('N1'…'N5'; anything else = the first start of the day). */
export function examStart(e: ExamDate, level?: string | null): number {
  const time = level && ['N3', 'N4', 'N5'].includes(level) ? e.afternoon : e.morning
  const [y, m, d] = e.date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  return Date.UTC(y, m - 1, d, hh - 9, mm) // Japan = UTC+9, no daylight saving
}

function firstSunday(year: number, month: number): string {
  const day = new Date(Date.UTC(year, month - 1, 1)).getUTCDay() // 0 = Sunday
  const date = 1 + ((7 - day) % 7)
  return `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
}

/** Saved dates plus estimated ones for months that have no saved date. */
export function examCalendar(saved: ExamDate[], now = Date.now()): ExamDate[] {
  const year = new Date(now).getUTCFullYear()
  const months = new Set(saved.map((e) => e.date.slice(0, 7)))
  const estimates: ExamDate[] = []
  for (let y = year; y <= year + 2; y++) {
    for (const m of [7, 12]) {
      const date = firstSunday(y, m)
      if (!months.has(date.slice(0, 7))) {
        estimates.push({ date, morning: DEFAULT_MORNING, afternoon: DEFAULT_AFTERNOON, estimated: true })
      }
    }
  }
  return [...saved, ...estimates].sort((a, b) => a.date.localeCompare(b.date))
}

/** The next exam whose start (for this level) is still in the future. */
export function nextExam(calendar: ExamDate[], level: string | null, now = Date.now()): ExamDate | null {
  return calendar.find((e) => examStart(e, level) > now) ?? null
}

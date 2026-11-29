import { LOCALES, type Lang } from '@/lib/i18n'

export interface Activity {
  today: string // 'YYYY-MM-DD' (Japan)
  days: { d: string; n: number }[]
  current_streak: number
  best_streak: number
  study_days: number
  studied_today: boolean
}

const WEEKS = 12
const DAY = 86400000

const toUtc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const shade = (n: number) =>
  n <= 0 ? 'bg-sand/50' : n === 1 ? 'bg-mint/35' : n <= 3 ? 'bg-mint/65' : 'bg-mint'

/**
 * Study calendar: the last 12 weeks, one square per day (weeks as columns,
 * Sunday on top). Greener = more quizzes finished that day (Japan time).
 */
export function StudyCalendar({
  activity,
  lang,
  labels,
}: {
  activity: Activity
  lang: Lang
  labels: { title: string; sub: string; less: string; more: string; dayCount: string; dayNone: string }
}) {
  const locale = LOCALES[lang]
  const today = toUtc(activity.today)
  const counts = new Map(activity.days.map((x) => [x.d, x.n]))
  // First column starts on the Sunday 11 weeks before this week's Sunday.
  const start = today - new Date(today).getUTCDay() * DAY - (WEEKS - 1) * 7 * DAY
  const weeks = Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => start + (w * 7 + d) * DAY),
  )
  const fmt = (ms: number, o: Intl.DateTimeFormatOptions) => new Date(ms).toLocaleDateString(locale, { timeZone: 'UTC', ...o })
  const monthLabel = (week: number[], w: number) => {
    const firstOfMonth = week.find((ms) => new Date(ms).getUTCDate() === 1)
    if (w === 0) return fmt(week[0], { month: 'short' })
    return firstOfMonth ? fmt(firstOfMonth, { month: 'short' }) : ''
  }
  const dayNames = [1, 3, 5].map((i) => ({ i, label: fmt(Date.UTC(2023, 0, 1 + i), { weekday: 'narrow' }) }))

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5" data-testid="study-calendar">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg text-ink">📅 {labels.title}</h2>
        <span className="text-xs text-ink/50">{labels.sub}</span>
      </div>
      <div className="mt-3 flex gap-1.5">
        {/* weekday labels */}
        <div className="grid shrink-0 grid-rows-[auto_repeat(7,minmax(0,1fr))] gap-[3px] pr-0.5 text-[9px] leading-none text-ink/40">
          <span className="h-3" />
          {Array.from({ length: 7 }, (_, d) => (
            <span key={d} className="flex items-center">
              {dayNames.find((x) => x.i === d)?.label ?? ''}
            </span>
          ))}
        </div>
        <div className="grid min-w-0 flex-1 grid-cols-12 gap-[3px]">
          {weeks.map((week, w) => (
            <div key={w} className="grid grid-rows-[auto_repeat(7,minmax(0,1fr))] gap-[3px]">
              <span className="h-3 overflow-visible whitespace-nowrap text-[9px] leading-3 text-ink/40">{monthLabel(week, w)}</span>
              {week.map((ms) => {
                const key = iso(ms)
                const future = ms > today
                const n = counts.get(key) ?? 0
                const label = (n ? labels.dayCount.replace('{n}', String(n)) : labels.dayNone).replace(
                  '{date}',
                  fmt(ms, { month: 'short', day: 'numeric' }),
                )
                return future ? (
                  <span key={key} className="aspect-square rounded-[3px]" aria-hidden="true" />
                ) : (
                  <span
                    key={key}
                    title={label}
                    aria-label={label}
                    data-day={key}
                    data-n={n}
                    className={`aspect-square rounded-[3px] ${shade(n)} ${ms === today ? 'ring-2 ring-indigo/60 ring-offset-1' : ''}`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 text-[10px] text-ink/50">
        {labels.less}
        {[0, 1, 2, 4].map((n) => (
          <span key={n} className={`h-2.5 w-2.5 rounded-[2px] ${shade(n)}`} aria-hidden="true" />
        ))}
        {labels.more}
      </div>
    </section>
  )
}

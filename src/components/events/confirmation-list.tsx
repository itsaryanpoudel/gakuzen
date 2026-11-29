import { personName, type ConfirmationRow } from '@/lib/events'

/**
 * Who has pressed "OK, got it" (✓) and who hasn't yet (まだ / Not yet).
 * Server component; text comes from the page (admin = English).
 */
export function ConfirmationList({
  rows,
  labels,
  formatDate,
}: {
  rows: ConfirmationRow[]
  labels: { title: string; count: string; gotIt: string; notYet: string; none: string }
  formatDate: (iso: string) => string
}) {
  const done = rows.filter((r) => r.confirmed_at)
  const waiting = rows.filter((r) => !r.confirmed_at)
  const pct = rows.length ? Math.round((100 * done.length) / rows.length) : 0

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg text-ink">{labels.title}</h2>
        <p className="text-sm font-medium text-ink" data-testid="got-it-count">
          {labels.count.replace('{n}', String(done.length)).replace('{total}', String(rows.length))}
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand/40">
        <div className="h-full rounded-full bg-correct transition-all" style={{ width: `${pct}%` }} />
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-ink/50">{labels.none}</p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-vermillion">
              {labels.notYet} · {waiting.length}
            </h3>
            <ul className="space-y-1" data-testid="not-yet-list">
              {waiting.map((r) => (
                <li key={r.user_id} className="flex items-center gap-2 rounded-lg bg-vermillion/5 px-3 py-1.5 text-sm">
                  <span className="text-vermillion" aria-hidden="true">●</span>
                  <span className="min-w-0 flex-1 truncate">
                    {personName(r)} <span className="text-ink/40">@{r.username}</span>
                  </span>
                  {r.class_names && <span className="shrink-0 text-xs text-ink/40">{r.class_names}</span>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-correct">
              {labels.gotIt} · {done.length}
            </h3>
            <ul className="space-y-1" data-testid="got-it-list">
              {done.map((r) => (
                <li key={r.user_id} className="flex items-center gap-2 rounded-lg bg-correct/5 px-3 py-1.5 text-sm">
                  <span className="text-correct" aria-hidden="true">✓</span>
                  <span className="min-w-0 flex-1 truncate">
                    {personName(r)} <span className="text-ink/40">@{r.username}</span>
                  </span>
                  <span className="shrink-0 text-xs text-ink/40">{formatDate(r.confirmed_at!)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}

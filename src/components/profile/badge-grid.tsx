import type { Badge } from '@/lib/badges'

/** Colourful badges; locked ones are grey with how far along the student is. */
export function BadgeGrid({
  badges,
  t,
}: {
  badges: Badge[]
  t: (key: string, values?: Record<string, string | number>) => string
}) {
  const earned = badges.filter((b) => b.earned).length
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand sm:p-5" data-testid="badges">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg text-ink">🏅 {t('profile.badges')}</h2>
        <span className="text-xs font-semibold text-ink/60" data-testid="badges-count">
          {t('profile.badgesCount', { n: earned, total: badges.length })}
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
        {badges.map((b, i) => {
          const base = b.level ? 'badge.star' : `badge.${b.id}`
          const title = t(`${base}.title`, { level: b.level ?? '' })
          const desc = t(`${base}.desc`, { level: b.level ?? '' })
          const progress = Math.round((100 * b.current) / Math.max(1, b.target))
          return (
            <li
              key={b.id}
              title={desc}
              className={`flex flex-col items-center rounded-2xl px-1.5 py-2.5 text-center ${b.earned ? 'bg-paper motion-safe:animate-tile-in' : 'bg-sand/20'}`}
              style={b.earned ? { animationDelay: `${i * 25}ms` } : undefined}
              data-testid={`badge-${b.id}`}
              data-earned={b.earned || undefined}
            >
              <span
                className={`relative flex h-12 w-12 items-center justify-center rounded-full text-2xl ${
                  b.earned ? `bg-gradient-to-br ${b.tone} shadow-md` : 'bg-sand/60 grayscale'
                }`}
                aria-hidden
              >
                <span className={b.earned ? '' : 'opacity-40'}>{b.emoji}</span>
                {b.level && (
                  <span className="absolute -bottom-1 rounded-full bg-white px-1.5 text-[9px] font-bold leading-4 text-ink shadow-sm">
                    {b.level}
                  </span>
                )}
              </span>
              <span className={`mt-1.5 text-[11px] font-semibold leading-tight ${b.earned ? 'text-ink' : 'text-ink/50'}`}>{title}</span>
              {b.earned ? (
                <span className="mt-0.5 text-[10px] font-semibold text-correct">{t('badge.earned')}</span>
              ) : (
                <>
                  <span className="mt-1 h-1 w-full max-w-[4.5rem] overflow-hidden rounded-full bg-sand/70">
                    <span className="block h-full rounded-full bg-indigo/60" style={{ width: `${progress}%` }} />
                  </span>
                  <span className="mt-0.5 text-[10px] tabular-nums text-ink/50">
                    {t(b.percent ? 'badge.progressPct' : 'badge.progress', { n: b.current.toLocaleString('en-US'), target: b.target.toLocaleString('en-US') })}
                  </span>
                </>
              )}
              <span className="sr-only">{desc}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

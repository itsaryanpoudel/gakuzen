import Link from 'next/link'
import type { Badge } from '@/lib/badges'

/** How many badge icons fit on the Home badges card; the rest become "+N". */
export const HOME_BADGES_SHOWN = 6

/**
 * The badges card on Home (design A): won badges as shiny medals that pop in
 * (newest first), the badge you are closest to with its progress, and a
 * "See all" link. Tapping it opens all badges on My Page.
 */
export function HomeBadges({
  badges,
  titles,
  href,
  label,
  heading,
  seeAll,
  next,
}: {
  badges: Badge[]
  /** Translated badge names, same order as `badges` (shown on hover and read by screen readers). */
  titles: string[]
  href: string
  label: string
  /** "Badges · 3 earned" */
  heading: string
  seeAll: string
  /** The closest badge not won yet ("Almost!"), if any. */
  next: { badge: Badge; title: string; text: string } | null
}) {
  if (badges.length === 0 && !next) return null
  const shown = badges.slice(0, HOME_BADGES_SHOWN)
  const more = badges.length - shown.length
  const pct = next ? Math.max(4, Math.min(100, (100 * next.badge.current) / Math.max(1, next.badge.target))) : 0
  const r = 18
  const c = 2 * Math.PI * r
  return (
    <div className="gzd-rise rounded-2xl bg-[#FFF9DB] p-3 ring-1 ring-[#FFE066]" style={{ animationDelay: '120ms' }} data-testid="home-badges-card">
      <div className="flex items-center justify-between gap-2 text-sm font-bold text-ink">
        <span>🏅 {heading}</span>
        <Link href={href} className="text-xs font-semibold text-indigo hover:underline">
          {seeAll} →
        </Link>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {badges.length > 0 && (
          <Link
            href={href}
            className="flex min-w-0 items-center gap-1.5 rounded-full transition active:scale-[0.97]"
            aria-label={`${label}: ${titles.join(', ')}`}
            data-testid="home-badges"
          >
            {shown.map((b, i) => (
              <span
                key={b.id}
                title={titles[i]}
                className={`gzd-medal flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-base shadow-sm ring-2 ring-white ${b.tone}`}
                style={{ animationDelay: `${300 + i * 110}ms` }}
                data-badge={b.id}
                aria-hidden
              >
                {b.emoji}
                {b.level && (
                  <span className="absolute bottom-0 rounded-full bg-white px-1 text-[8px] font-bold leading-3 text-ink">{b.level}</span>
                )}
              </span>
            ))}
            {more > 0 && (
              <span className="rounded-full bg-[#FFE066] px-1.5 text-xs font-bold leading-5 text-[#5C3B00]" aria-hidden data-testid="home-badges-more">
                +{more}
              </span>
            )}
          </Link>
        )}
        {next && (
          <Link href={href} className="ml-auto flex shrink-0 items-center gap-2 rounded-xl bg-white/70 py-1 pl-1 pr-2" data-testid="home-next-badge">
            <span className="relative h-10 w-10 shrink-0">
              <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" aria-hidden>
                <circle cx="21" cy="21" r={r} fill="#fff" stroke="#E9ECEF" strokeWidth="4" />
                <circle
                  cx="21"
                  cy="21"
                  r={r}
                  fill="none"
                  stroke="#F59F00"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={c}
                  className="motion-safe:animate-ring-fill"
                  style={{ strokeDashoffset: c * (1 - pct / 100), ['--ring-c' as string]: `${c}` }}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-base grayscale-[60%]" aria-hidden>
                {next.badge.emoji}
              </span>
            </span>
            <span className="min-w-0 text-left leading-tight">
              <span className="block max-w-[7.5rem] truncate text-[11px] font-bold text-ink">{next.title}</span>
              <span className="block text-[10px] font-semibold text-[#B35C00]">{next.text}</span>
            </span>
          </Link>
        )}
      </div>
    </div>
  )
}

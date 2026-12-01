import Link from 'next/link'
import type { Badge } from '@/lib/badges'

/** How many badge icons fit next to the level on the Home card; the rest become "+N". */
export const HOME_BADGES_SHOWN = 6

/**
 * The badges a student has won, as small round icons on the Home card
 * (newest first). Tapping them opens all badges on My Page.
 */
export function HomeBadges({
  badges,
  titles,
  href,
  label,
}: {
  badges: Badge[]
  /** Translated badge names, same order as `badges` (shown on hover and read by screen readers). */
  titles: string[]
  href: string
  label: string
}) {
  if (badges.length === 0) return null
  const shown = badges.slice(0, HOME_BADGES_SHOWN)
  const more = badges.length - shown.length
  return (
    <Link
      href={href}
      className="flex items-center rounded-full py-0.5 pl-0.5 pr-1 transition active:scale-[0.97]"
      aria-label={`${label}: ${titles.join(', ')}`}
      data-testid="home-badges"
    >
      <span className="flex -space-x-1.5">
        {shown.map((b, i) => (
          <span
            key={b.id}
            title={titles[i]}
            className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm ring-2 ring-white/70 ${b.tone}`}
            data-badge={b.id}
            aria-hidden
          >
            {b.emoji}
            {b.level && (
              <span className="absolute -bottom-1.5 rounded-full bg-white px-1 text-[8px] font-bold leading-3 text-ink">{b.level}</span>
            )}
          </span>
        ))}
      </span>
      {more > 0 && (
        <span className="ml-1.5 rounded-full bg-white/25 px-1.5 text-xs font-bold leading-5" aria-hidden data-testid="home-badges-more">
          +{more}
        </span>
      )}
    </Link>
  )
}

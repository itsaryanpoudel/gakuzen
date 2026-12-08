import Link from 'next/link'
import type { ReactNode } from 'react'
import { LevelRing } from '@/components/profile/level-ring'

/**
 * The welcome card at the top of Home (design A, Dec 2026): a compact white
 * card with the level ring, a waving "Welcome back", flag + username + role,
 * the study streak, and a thin progress bar with the credits to the next level.
 */
export function HomeHero({
  hello,
  username,
  flag,
  role,
  addCountry,
  level,
  levelText,
  levelWord,
  percent,
  progressText,
  progressLabel,
  streak,
}: {
  hello: string
  username: string
  flag: ReactNode
  role: ReactNode
  addCountry: { href: string; label: string } | null
  level: number
  levelText: string
  levelWord: string
  percent: number
  progressText: string
  progressLabel: string
  /** "5-day streak" (null = no streak yet). */
  streak: string | null
}) {
  return (
    <div className="gzd-rise rounded-3xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="home-hero">
      <div className="flex items-center gap-3">
        <LevelRing level={level} percent={percent} word={levelWord} light className="h-[72px] w-[72px]" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/50">
            {hello}
            <span className="gzd-wave text-sm" aria-hidden>
              👋
            </span>
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            {flag}
            <h1 className="min-w-0 break-all font-heading text-xl text-ink" data-testid="dash-username">
              {username}
            </h1>
            {role}
          </div>
          {addCountry && (
            <Link href={addCountry.href} className="mt-0.5 inline-block text-xs text-indigo underline underline-offset-2">
              + {addCountry.label}
            </Link>
          )}
          {streak && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#FFE3E3] px-2 py-0.5 text-[11px] font-bold text-[#C92A2A]" data-testid="home-streak">
              <span className="gzd-flicker" aria-hidden>
                🔥
              </span>
              {streak}
            </span>
          )}
        </div>
      </div>
      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-indigo/10"
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={progressLabel}
      >
        <div className="gzd-fill h-full rounded-full bg-indigo" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-ink/60">
        <span className="font-semibold text-ink/80">{levelText}</span> · {progressText}
      </p>
    </div>
  )
}

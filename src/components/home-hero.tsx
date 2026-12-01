import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { LevelRing } from '@/components/profile/level-ring'

/**
 * The welcome card at the top of Home (owner's choice, Dec 2026: navy):
 * "WELCOME BACK", flag + username + role, won badges, the level ring, and a
 * thin progress bar with the level name and the credits to the next level.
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
  badges,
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
  badges: ReactNode
}) {
  const bar = (track: string, fill: string, h: string) => (
    <div
      className={`${h} w-full rounded-full ${track}`}
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={progressLabel}
    >
      <div className={`${h} rounded-full ${fill} transition-all`} style={{ width: `${percent}%` }} />
    </div>
  )

    return (
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-[#0B3A7E] to-indigo p-5 text-white shadow-lg motion-safe:animate-rise sm:p-7" data-testid="home-hero">
        <Image src="/brand/logo-mark.png" alt="" width={384} height={203} className="pointer-events-none absolute -right-8 -top-3 w-44 opacity-[0.08]" aria-hidden />
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">{hello}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {flag}
              <h1 className="min-w-0 break-all font-heading text-2xl sm:text-3xl" data-testid="dash-username">
                {username}
              </h1>
              {role}
            </div>
            {addCountry && (
              <Link href={addCountry.href} className="mt-1 inline-block text-xs text-white/80 underline underline-offset-2">
                + {addCountry.label}
              </Link>
            )}
            <div className="mt-3">{badges}</div>
          </div>
          <LevelRing level={level} percent={percent} word={levelWord} className="h-20 w-20 sm:h-24 sm:w-24" />
        </div>
        <div className="relative mt-5">{bar('bg-white/15', 'bg-sun', 'h-1.5')}</div>
        <p className="relative mt-2 text-xs text-white/70">
          <span className="font-semibold text-white/90">{levelText}</span> · {progressText}
        </p>
      </div>
    )
}

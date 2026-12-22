'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import type { FishingSchedule } from '@/lib/fishing'
import { left } from '@/components/fishing/fishing-closed'

/**
 * Kanji Fishing tile on Home: two little fish swim across, and on closed days
 * a live "Opens in 1d 4h" countdown (migration 0036); "Open now!" when you can play.
 */
export function FishingTile({ s, lang, title, delay }: { s: FishingSchedule | null; lang: Lang; title: string; delay: number }) {
  const t = makeT(lang)
  const [skew] = useState(() => (s ? Date.parse(s.now) - Date.now() : 0))
  const [now, setNow] = useState(() => Date.now())
  const closed = !!s && !s.open_for_me
  useEffect(() => {
    if (!closed) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [closed])
  const at = closed && s?.next_open ? Date.parse(s.next_open) : null
  return (
    <Link
      href="/fishing"
      className="gzd-rise relative flex flex-col gap-0.5 overflow-hidden rounded-2xl bg-[#E3FAFC] px-2.5 py-2 ring-1 ring-[#99E9F2] transition active:scale-[0.96]"
      style={{ animationDelay: `${delay}ms` }}
      data-testid="dash-fishing"
    >
      <span className="relative block h-7" aria-hidden>
        <svg className="gzd-swim absolute left-0 top-1.5" width="26" height="15" viewBox="0 0 34 20">
          <path d="M2 10c6-8 16-9 24-3l6-5v16l-6-5c-8 6-18 5-24-3z" fill="#0B7285" />
          <circle cx="22" cy="9" r="1.6" fill="#E3FAFC" />
        </svg>
        <svg className="gzd-swim absolute left-10 top-0" style={{ animationDuration: '8s', animationDelay: '-3s' }} width="18" height="11" viewBox="0 0 34 20">
          <path d="M2 10c6-8 16-9 24-3l6-5v16l-6-5c-8 6-18 5-24-3z" fill="#F59F00" />
        </svg>
      </span>
      <span className="text-[13px] font-bold leading-tight text-ink">{title}</span>
      <span className="text-[11px] font-semibold tabular-nums text-[#0B7285]" data-testid="dash-fishing-state" suppressHydrationWarning>
        {closed ? (at ? `${t('fd.opensIn')} ${left(at - (now + skew), t)}` : t('fd.closedTitle')) : `● ${t('home.fishOpen')}`}
      </span>
    </Link>
  )
}

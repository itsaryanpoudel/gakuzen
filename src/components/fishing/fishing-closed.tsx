'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { makeT, type Lang } from '@/lib/i18n'
import { dayNames, type FishingSchedule } from '@/lib/fishing'

export function left(ms: number, t: ReturnType<typeof makeT>) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return t('fd.inDays', { d, h })
  if (h > 0) return t('fd.inHours', { h, m })
  return t('fd.inMinutes', { m: Math.max(m, 0), s: s % 60 })
}

/** Which days and hours (Japan time) Kanji Fishing is open, as one line. */
export function openDaysLine(s: FishingSchedule, lang: Lang, locale: string) {
  const t = makeT(lang)
  const days = dayNames(s.days, locale)
  return s.from && s.to ? t('fd.daysHours', { days, from: s.from, to: s.to }) : t('fd.daysAllDay', { days })
}

/**
 * Kanji Fishing start screen on a closed day (migration 0036): when it opens
 * (countdown, in the student's own time) instead of the Start button.
 * Teachers and admins see a small note instead and can still play.
 */
export function FishingClosed({ s, lang, locale }: { s: FishingSchedule; lang: Lang; locale: string }) {
  const t = makeT(lang)
  const router = useRouter()
  const [skew] = useState(() => Date.parse(s.now) - Date.now())
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const at = s.next_open ? Date.parse(s.next_open) : null
  const ms = at ? at - (now + skew) : null
  useEffect(() => {
    if (ms !== null && ms <= 0) router.refresh()
  }, [ms !== null && ms <= 0]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="rounded-2xl bg-white/10 p-3 text-sm" data-testid="fish-closed">
      <p className="text-base font-black">📅 {t('fd.closedTitle')}</p>
      <p className="mt-0.5 text-white/85" data-testid="fish-closed-days" suppressHydrationWarning>{openDaysLine(s, lang, locale)}</p>
      {at && ms !== null && (
        <div className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-center">
          <p className="text-xs text-white/75">{t('fd.opensIn')}</p>
          <p className="font-heading text-2xl" data-testid="fish-closed-countdown" suppressHydrationWarning>{left(ms, t)}</p>
          <p className="text-xs text-white/75" suppressHydrationWarning>
            {new Date(at).toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      )}
      <p className="mt-2 text-xs text-white/70">{t('fd.closedMore')}</p>
    </div>
  )
}

/** Teachers/admins on a closed day: they can still play. */
export function FishingStaffNote({ s, lang, locale }: { s: FishingSchedule; lang: Lang; locale: string }) {
  const t = makeT(lang)
  return (
    <p className="mb-2 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold" data-testid="fish-staff-open" suppressHydrationWarning>
      🧑‍🏫 {t('fd.staffNote')} · {openDaysLine(s, lang, locale)}
    </p>
  )
}

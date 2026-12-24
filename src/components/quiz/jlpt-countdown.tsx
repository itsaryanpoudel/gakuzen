'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { LOCALES, makeT, type Lang } from '@/lib/i18n'
import { examCalendar, examStart, nextExam, type ExamDate } from '@/lib/jlpt-exams'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Thin one-line countdown (days, hours, minutes, seconds) to the next JLPT
 * exam. Updates every second and moves on to the next exam by itself once
 * the start time has passed. With a level chosen (JLPT page) it counts to
 * that level's start (N1/N2 morning, N3–N5 afternoon in Japan); otherwise
 * to the first start of the day. Full details are in the tooltip.
 */
export function JlptCountdown({
  exams,
  lang,
  level = null,
  href,
  sticky = false,
  className = '',
  applyHref = '/jlpt/apply',
  below,
}: {
  exams: ExamDate[]
  lang: Lang
  level?: string | null
  href?: string
  /** Stay just below the top header while the page scrolls. */
  sticky?: boolean
  className?: string
  /** "How to apply" button next to the bar (null = none). */
  applyHref?: string | null
  /** Shown under the countdown row (inside the sticky strip), e.g. the dictionary search bar. */
  below?: ReactNode
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const calendar = useMemo(() => examCalendar(exams, now ?? Date.now()), [exams, now])
  const lvl = level && level !== 'ALL' ? level : null
  const exam = now === null ? null : nextExam(calendar, lvl, now)
  const left = exam && now !== null ? Math.max(0, examStart(exam, lvl) - now) : null
  const parts =
    left === null
      ? null
      : [Math.floor(left / 86400000), Math.floor(left / 3600000) % 24, Math.floor(left / 60000) % 60, Math.floor(left / 1000) % 60]

  const date = (o: Intl.DateTimeFormatOptions) =>
    exam ? new Date(examStart(exam, null)).toLocaleDateString(LOCALES[lang], { timeZone: 'Asia/Tokyo', ...o }) : ''
  const levelTime = exam && lvl ? (['N3', 'N4', 'N5'].includes(lvl) ? exam.afternoon : exam.morning) : null
  const details = exam
    ? [
        lvl && levelTime
          ? t('jlpt.countdown.forLevel', { level: lvl, time: levelTime })
          : t('jlpt.countdown.times', { morning: exam.morning, afternoon: exam.afternoon }),
        exam.estimated ? t('jlpt.countdown.estimated') : '',
      ]
        .filter(Boolean)
        .join(' ')
    : ''
  const short = [t('jlpt.countdown.d'), t('jlpt.countdown.h'), t('jlpt.countdown.m'), t('jlpt.countdown.s')]
  const long = [t('jlpt.countdown.days'), t('jlpt.countdown.hours'), t('jlpt.countdown.minutes'), t('jlpt.countdown.seconds')]

  const body = (
    <>
      <span aria-hidden="true">⏳</span>
      <span className="min-w-0 truncate font-semibold sm:shrink-0" data-testid="countdown-label">
        {t('jlpt.countdown.title')}
      </span>
      {/* Date (and the chosen level's start) on larger screens; in the tooltip on phones. */}
      <span className="hidden min-w-0 truncate text-white/85 sm:inline" data-testid="countdown-date">
        {date({ weekday: 'short', month: 'short', day: 'numeric' })}
        {levelTime && (
          <span data-testid="countdown-times">
            {' · '}
            {lvl} {levelTime}
          </span>
        )}
        {exam?.estimated && <span className="text-sun"> ({t('jlpt.countdown.est')})</span>}
      </span>
      <span className="ml-auto flex shrink-0 items-baseline gap-1 font-bold tabular-nums" role="timer" aria-live="off">
        {short.map((u, i) => (
          <span key={u + i} className="flex items-baseline">
            {i > 0 && (
              <span className="mx-1 hidden font-normal text-white/50 sm:inline" aria-hidden="true">
                :
              </span>
            )}
            <span data-testid={`countdown-${i}`}>{parts ? pad(parts[i]) : '--'}</span>
            <span className="ml-px text-[10px] font-medium text-white/75 sm:hidden">{u}</span>
            <span className="ml-1 hidden text-xs font-medium text-white/75 sm:inline">{long[i]}</span>
          </span>
        ))}
      </span>
      {details && <span className="sr-only">{details}</span>}
    </>
  )

  const title = [date({ weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }), details].filter(Boolean).join(' — ')
  const cls = `flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo to-grape px-3 py-1.5 text-xs text-white shadow-sm sm:gap-2 sm:px-4 sm:text-sm`
  const bar = href ? (
    <Link href={href} title={title} className={`${cls} transition active:scale-[0.99]`} data-testid="jlpt-countdown">
      {body}
    </Link>
  ) : (
    <div title={title} className={cls} data-testid="jlpt-countdown">
      {body}
    </div>
  )
  const row = (
    <div className={`flex items-center gap-1.5 sm:gap-2 ${sticky ? '' : className}`}>
      {bar}
      {applyHref && (
        <Link
          href={applyHref}
          className="flex shrink-0 items-center gap-1 rounded-full bg-sun px-2.5 py-1.5 text-xs font-bold text-ink shadow-sm transition hover:brightness-105 active:scale-[0.97] sm:px-3.5 sm:text-sm"
          data-testid="jlpt-apply-btn"
        >
          <span aria-hidden="true">📝</span>
          {t('apply.button')}
        </Link>
      )}
    </div>
  )
  if (!sticky)
    return below ? (
      <div className={className}>
        {row}
        <div className="mt-2">{below}</div>
      </div>
    ) : (
      row
    )
  // Full-width strip (page background) so content scrolls underneath it.
  return (
    <div
      className={`sticky z-20 -mx-4 bg-paper/90 px-4 py-2 backdrop-blur sm:-mx-5 sm:px-5 ${className}`}
      style={{ top: 'var(--header-h, 64px)' }}
      data-testid="countdown-sticky"
    >
      {below ? (
        // Phones: under the countdown row. Computers: on the same line (keeps the strip thin).
        <div className="lg:flex lg:items-center lg:gap-2">
          <div className="lg:min-w-0 lg:flex-1">{row}</div>
          <div className="mt-2 lg:mt-0 lg:w-[24rem] lg:shrink-0">{below}</div>
        </div>
      ) : (
        row
      )}
    </div>
  )
}

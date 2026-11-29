'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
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
  className = '',
}: {
  exams: ExamDate[]
  lang: Lang
  level?: string | null
  href?: string
  className?: string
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
      <span className="shrink-0 font-semibold">
        <span className="sm:hidden">{t('jlpt.countdown.short')}</span>
        <span className="hidden sm:inline">{t('jlpt.countdown.title')}</span>
      </span>
      <span className="min-w-0 truncate text-white/85" data-testid="countdown-date">
        <span className="sm:hidden">{date({ month: 'short', day: 'numeric' })}</span>
        <span className="hidden sm:inline">{date({ weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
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

  const cls = `flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo to-grape px-3 py-1.5 text-xs text-white shadow-sm sm:gap-2 sm:px-4 sm:text-sm ${className}`
  return href ? (
    <Link href={href} title={details} className={`${cls} transition active:scale-[0.99]`} data-testid="jlpt-countdown">
      {body}
    </Link>
  ) : (
    <div title={details} className={cls} data-testid="jlpt-countdown">
      {body}
    </div>
  )
}

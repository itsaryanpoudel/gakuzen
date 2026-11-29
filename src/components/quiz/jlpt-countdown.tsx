'use client'

import { useEffect, useMemo, useState } from 'react'
import { LOCALES, makeT, type Lang } from '@/lib/i18n'
import { examCalendar, examStart, nextExam, type ExamDate } from '@/lib/jlpt-exams'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Live countdown (days, hours, minutes, seconds) to the next JLPT exam.
 * Updates every second and moves on to the next exam by itself once the
 * start time has passed. With a level chosen, it counts to that level's
 * start time (N1/N2 morning, N3–N5 afternoon in Japan).
 */
export function JlptCountdown({ exams, lang, level }: { exams: ExamDate[]; lang: Lang; level: string | null }) {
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

  const dateText = exam
    ? new Date(examStart(exam, null)).toLocaleDateString(LOCALES[lang], {
        timeZone: 'Asia/Tokyo',
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : ''
  const units = [t('jlpt.countdown.days'), t('jlpt.countdown.hours'), t('jlpt.countdown.minutes'), t('jlpt.countdown.seconds')]

  return (
    <section
      className="mt-4 rounded-2xl bg-gradient-to-br from-indigo to-grape p-4 text-white shadow-md sm:p-5"
      aria-labelledby="jlpt-countdown-title"
      data-testid="jlpt-countdown"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 id="jlpt-countdown-title" className="text-sm font-semibold text-white/90">
          ⏳ {t('jlpt.countdown.title')}
        </h2>
        <p className="text-sm font-bold" data-testid="countdown-date">
          {dateText}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] items-start text-center" role="timer" aria-live="off">
        {units.map((u, i) => (
          <div key={u} className="contents">
            <div>
              <p className="font-heading text-3xl tabular-nums leading-none sm:text-4xl" data-testid={`countdown-${i}`}>
                {parts ? pad(parts[i]) : '--'}
              </p>
              <p className="mt-1 text-[11px] text-white/80 sm:text-xs">{u}</p>
            </div>
            {i < 3 && (
              <span className="font-heading text-2xl leading-none text-white/50 sm:text-3xl" aria-hidden="true">
                :
              </span>
            )}
          </div>
        ))}
      </div>
      {exam && (
        <p className="mt-3 text-[11px] leading-snug text-white/85 sm:text-xs" data-testid="countdown-times">
          {lvl
            ? t('jlpt.countdown.forLevel', { level: lvl, time: ['N3', 'N4', 'N5'].includes(lvl) ? exam.afternoon : exam.morning })
            : t('jlpt.countdown.times', { morning: exam.morning, afternoon: exam.afternoon })}
          {exam.estimated && <span className="mt-0.5 block text-sun">{t('jlpt.countdown.estimated')}</span>}
        </p>
      )}
    </section>
  )
}

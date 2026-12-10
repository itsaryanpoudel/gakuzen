'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { goalsHiddenOn, type DailyGoals, type GoalCount } from '@/lib/daily-goals'
import { claimGoalsAction, getDailyGoalsAction, hideGoalsAction, markGoalsShownAction } from '@/app/actions/daily-goals'

/**
 * 📋 Daily goals (migration 0039): a small floating button with a red number
 * (goals left today). Tapping it opens a closable popup with today's goals.
 * Once a Japan day, while goals are left, the popup opens by itself — after
 * the welcome animation, the daily bonus and any other popup are closed.
 */
export function DailyGoalsButton({ lang }: { lang: Lang }) {
  const t = useMemo(() => makeT(lang), [lang])
  const path = usePathname()
  const [goals, setGoals] = useState<DailyGoals | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const autoTried = useRef(false)

  const load = useCallback(() => {
    getDailyGoalsAction()
      .then((g) => g && setGoals(g))
      .catch(() => {})
  }, [])

  // fresh numbers on every page and when the app comes back to the front
  useEffect(load, [load, path])
  useEffect(() => {
    const onFocus = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [load])

  const away = goalsHiddenOn(path)

  // Opens by itself once a day: wait until no celebration or other popup is open.
  useEffect(() => {
    if (!goals?.popup_due || autoTried.current || away) return
    let stop = false
    let quietFor = 0
    const timer = setInterval(() => {
      const quiet =
        !document.documentElement.hasAttribute('data-celebrating') && !document.querySelector('[role="dialog"]')
      quietFor = quiet ? quietFor + 1 : 0
      if (quietFor < 3 || stop) return // quiet for about 1.5 seconds
      clearInterval(timer)
      autoTried.current = true
      markGoalsShownAction()
        .then((first) => {
          if (first && !stop) setOpen(true)
        })
        .catch(() => {})
    }, 500)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [goals?.popup_due, away])

  useEffect(() => {
    if (away) setOpen(false)
  }, [away])

  if (!goals || goals.hidden || away) return null

  const badge = goals.left > 0 ? String(goals.left) : goals.claimed ? null : '🎁'

  const claim = async () => {
    setBusy(true)
    setMsg(null)
    const r = await claimGoalsAction()
    setBusy(false)
    if (r.ok) {
      setGoals(r.data)
      setMsg(t('dg.claimed', { n: r.data.reward }))
    } else setMsg(r.error)
  }
  const hide = async () => {
    setOpen(false)
    if (await hideGoalsAction()) setGoals({ ...goals, hidden: true })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMsg(null)
          setOpen(true)
          load()
        }}
        aria-label={t('dg.open')}
        className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl shadow-lg shadow-navy/20 ring-1 ring-sand transition active:scale-90 xl:bottom-8 xl:right-8"
        data-testid="goals-button"
      >
        <span aria-hidden>📋</span>
        {badge && (
          <span
            className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white"
            data-testid="goals-badge"
          >
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-ink/40 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:items-center sm:pb-0"
          role="dialog"
          aria-modal="true"
          aria-labelledby="goals-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto motion-safe:animate-pop rounded-3xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            data-testid="goals-popup"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('dg.close')}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-xl text-ink/50 hover:bg-sand/40 hover:text-ink"
              data-testid="goals-close"
            >
              ✕
            </button>
            <h2 id="goals-title" className="pr-10 font-heading text-xl text-ink">
              📋 {t('dg.title')}
            </h2>
            <p className="mt-1 text-sm text-ink/60">
              {goals.left > 0 ? t('dg.left', { n: goals.left }) : t('dg.allDone')}
            </p>

            <ul className="mt-4 space-y-2.5">
              <Goal emoji="✏️" label={t('dg.quiz', { n: goals.quiz.need })} g={goals.quiz} href="/jlpt" go={t('dg.go')} id="quiz" onGo={() => setOpen(false)} />
              <Goal emoji="🃏" label={t('dg.cards', { n: goals.cards.need })} g={goals.cards} href="/flashcards" go={t('dg.go')} id="cards" onGo={() => setOpen(false)} />
              {goals.fishing && (
                <Goal emoji="🎣" label={t('dg.fishing')} g={goals.fishing} href="/fishing" go={t('dg.go')} id="fishing" onGo={() => setOpen(false)} />
              )}
            </ul>

            {goals.hungry && (
              <Link
                href="/aquarium"
                onClick={() => setOpen(false)}
                className="mt-3 flex items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200"
                data-testid="goals-hungry"
              >
                <span aria-hidden className="text-lg">🐠</span>
                <span className="flex-1">
                  {goals.hungry.count > 1
                    ? t('dg.hungryMany', { word: goals.hungry.word, n: goals.hungry.count - 1, h: Math.max(1, Math.floor(goals.hungry.hours)) })
                    : t('dg.hungry', { word: goals.hungry.word, h: Math.max(1, Math.floor(goals.hungry.hours)) })}
                </span>
                <span aria-hidden>→</span>
              </Link>
            )}

            <div className="mt-4 rounded-2xl bg-sand/30 p-3 text-center">
              {goals.left === 0 && !goals.claimed ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={claim}
                  className="w-full rounded-xl bg-indigo px-4 py-3 font-semibold text-white shadow-sm transition active:scale-[0.97] disabled:opacity-60"
                  data-testid="goals-claim"
                >
                  🎁 {t('dg.claim', { n: goals.reward })}
                </button>
              ) : (
                <p className="text-sm text-ink/70" data-testid="goals-reward">
                  {goals.claimed ? `🎉 ${t('dg.claimedToday', { n: goals.reward })}` : `🎁 ${t('dg.reward', { n: goals.reward })}`}
                </p>
              )}
              {msg && (
                <p className="mt-2 text-sm font-semibold text-ink" role="status" data-testid="goals-msg">
                  {msg}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={hide}
              className="mt-3 block w-full py-1 text-center text-xs text-ink/50 underline-offset-2 hover:text-ink hover:underline"
              data-testid="goals-hide"
            >
              {t('dg.hide')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function Goal({ emoji, label, g, href, go, id, onGo }: {
  emoji: string; label: string; g: GoalCount; href: string; go: string; id: string; onGo: () => void
}) {
  const done = g.done >= g.need
  const pct = Math.min(100, Math.round((g.done / g.need) * 100))
  return (
    <li className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ring-1 ${done ? 'bg-emerald-50 ring-emerald-200' : 'bg-white ring-sand'}`} data-testid={`goal-${id}`} data-done={done ? '1' : '0'}>
      <span aria-hidden className="text-2xl">{done ? '✅' : emoji}</span>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${done ? 'text-emerald-800' : 'text-ink'}`}>{label}</p>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand/60">
            <div className={`h-full rounded-full ${done ? 'bg-emerald-500' : 'bg-indigo'}`} style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs tabular-nums text-ink/60" data-testid={`goal-${id}-count`}>
            {g.done}/{g.need}
          </span>
        </div>
      </div>
      {!done && (
        <Link href={href} onClick={onGo} className="rounded-full bg-indigo/10 px-3 py-1.5 text-xs font-bold text-indigo hover:bg-indigo/20">
          {go}
        </Link>
      )}
    </li>
  )
}

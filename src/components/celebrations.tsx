'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { markDailyBonusSeenAction } from '@/app/actions/popups'

const COLORS = ['#2F5BD3', '#F5A524', '#16A673', '#F76B5B', '#7048E8', '#3B9EFF']

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/** A short burst of confetti (no library). Skipped when "reduce motion" is on. */
export function Confetti({ fire }: { fire: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!fire || reducedMotion()) return
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = window.innerWidth * dpr
    canvas.height = window.innerHeight * dpr
    ctx.scale(dpr, dpr)
    const w = window.innerWidth
    const h = window.innerHeight
    const parts = Array.from({ length: 140 }, () => ({
      x: w / 2 + (Math.random() - 0.5) * w * 0.3,
      y: h * 0.35,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 13 - 4,
      size: 5 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }))
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = now - start
      ctx.clearRect(0, 0, w, h)
      for (const p of parts) {
        p.vy += 0.35
        p.vx *= 0.99
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vr
        ctx.save()
        ctx.globalAlpha = Math.max(0, 1 - t / 2200)
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
        ctx.restore()
      }
      if (t < 2200) raf = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, w, h)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [fire])
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[60] h-full w-full" aria-hidden />
}

interface Item {
  emoji: string
  title: string
  body: string
  ok: string
  confetti: boolean
}

function read(key: string) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* private mode etc. — celebrations are optional */
  }
}

/**
 * Pop-ups for happy moments, shown one after another:
 * - the daily login bonus: once per Japan calendar day for the account (not
 *   per device) — the database decides which page view gets to show it, and
 *
 * - "Level up!" when the growth level is higher than the last one seen on
 *   this device (the first visit just remembers the level).
 * Optionally fires confetti straight away (e.g. a perfect quiz score).
 */
export function Celebrations({
  lang,
  userId,
  bonus = 0,
  level,
  levelLabel,
  confettiNow = false,
}: {
  lang: Lang
  userId: string
  /** Today's bonus if its pop-up hasn't been shown yet (my_summary.daily_bonus_unseen). */
  bonus?: number
  level?: number
  levelLabel?: string
  confettiNow?: boolean
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const [queue, setQueue] = useState<Item[]>([])
  const [fire, setFire] = useState(0)

  useEffect(() => {
    const items: Item[] = []
    if (typeof level === 'number') {
      const key = `gz-level-${userId}`
      const prev = Number(read(key))
      if (read(key) !== null && level > prev) {
        items.push({
          emoji: '🆙',
          title: t('levelup.title'),
          body: t('levelup.body', { level: levelLabel ?? String(level) }),
          ok: t('levelup.ok'),
          confetti: true,
        })
      }
      if (read(key) === null || level > prev) write(key, String(level))
    }
    setQueue(items)
    if (confettiNow) setFire(Date.now())
  }, [level, levelLabel, userId, confettiNow, t])

  // Daily bonus: ask the database first. Only the first page view of the day
  // (on any phone or computer) gets "true"; everything later shows nothing.
  const [bonusPending, setBonusPending] = useState(bonus > 0)
  useEffect(() => {
    if (!(bonus > 0)) return
    markDailyBonusSeenAction()
      .then((first) => {
        if (first) {
          setQueue((q) => [{ emoji: '🎁', title: t('bonus.title'), body: t('bonus.body', { n: bonus }), ok: t('bonus.ok'), confetti: false }, ...q])
        }
      })
      .catch(() => {})
      .finally(() => setBonusPending(false))
  }, [bonus, t])

  // Other pop-ups (announcements) wait while a celebration is open or still being checked.
  const busy = bonusPending || queue.length > 0
  useEffect(() => {
    const el = document.documentElement
    if (busy) el.setAttribute('data-celebrating', '1')
    else el.removeAttribute('data-celebrating')
    return () => el.removeAttribute('data-celebrating')
  }, [busy])

  const current = queue[0]
  useEffect(() => {
    if (current?.confetti) setFire(Date.now())
  }, [current])

  return (
    <>
      <Confetti fire={fire} />
      {current && (
        <div
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-ink/40 px-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="celebration-title"
          onClick={() => setQueue((q) => q.slice(1))}
        >
          <div
            className="w-full max-w-sm motion-safe:animate-pop rounded-3xl bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-5xl" aria-hidden>
              {current.emoji}
            </p>
            <h2 id="celebration-title" className="mt-3 font-heading text-2xl text-ink">
              {current.title}
            </h2>
            <p className="mt-2 text-ink/70">{current.body}</p>
            <button
              type="button"
              autoFocus
              onClick={() => setQueue((q) => q.slice(1))}
              className="mt-6 w-full rounded-xl bg-indigo px-5 py-3 font-semibold text-white shadow-sm transition active:scale-[0.97]"
            >
              {current.ok}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

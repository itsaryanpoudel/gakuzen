'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { markDailyBonusSeenAction, markWelcomeSeenAction, takeCreditGiftsAction } from '@/app/actions/popups'
import { checkNewBadgesAction, type WonBadge } from '@/app/actions/badges'
import { WelcomeSplash } from './welcome-splash'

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
  /** A short message under the text (a credit gift's message from the admin). */
  note?: string
  /** "You won a badge!": the new badges and the link to them on My Page. */
  badges?: WonBadge[]
  link?: { href: string; label: string }
}

/** A won badge: the same round, colourful medal as on My Page. */
function WonMedal({ b, big }: { b: WonBadge; big: boolean }) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br shadow-md ${b.tone} ${
        big ? 'h-20 w-20 text-4xl' : 'h-12 w-12 text-2xl'
      }`}
      aria-hidden
    >
      {b.emoji}
      {b.level && (
        <span className="absolute -bottom-1 rounded-full bg-white px-1.5 text-[10px] font-bold leading-4 text-ink shadow-sm">{b.level}</span>
      )}
    </span>
  )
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
 * - (dashboard) the "Welcome to Gakuzen" animation (WelcomeSplash), at most
 *   once every few hours for the account (not per device) — the database
 *   decides which page view gets to play it; Admin → Welcome Animation sets
 *   on/off, the length and how often. It comes first.
 * - the daily login bonus: once per Japan calendar day for the account (not
 *   per device) — the database decides which page view gets to show it.
 * - "Level up!" when the growth level is higher than the last one seen on
 *   this device (the first visit just remembers the level).
 * - "You won a badge!" (checkBadges): badges won since the last check, once
 *   per account (the database remembers them), with a link to My Page.
 * Optionally fires confetti straight away (e.g. a perfect quiz score).
 */
export function Celebrations({
  lang,
  userId,
  bonus = 0,
  level,
  levelLabel,
  confettiNow = false,
  checkBadges = false,
  welcome: canWelcome = false,
  welcomeSeconds = 4,
  checkGifts = false,
}: {
  lang: Lang
  userId: string
  /** Today's bonus if its pop-up hasn't been shown yet (my_summary.daily_bonus_unseen). */
  bonus?: number
  level?: number
  levelLabel?: string
  confettiNow?: boolean
  /** Look for newly won badges (dashboard, quiz results, flashcards). */
  checkBadges?: boolean
  /** Play "Welcome to Gakuzen" if it is due (dashboard; Admin → Welcome Animation sets how often). */
  welcome?: boolean
  /** How long the welcome lasts (Admin → Welcome Animation). */
  welcomeSeconds?: number
  /** Show "Congratulations! You got 500 credits" for credits an admin sent (dashboard, migration 0062). */
  checkGifts?: boolean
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

  // "Welcome to Gakuzen": ask the database first. Only one page view in the
  // chosen hours (on any phone or computer) gets "true". Other pop-ups wait
  // until the answer is known and the animation has finished.
  const [welcomePending, setWelcomePending] = useState(canWelcome)
  const [welcome, setWelcome] = useState(false)
  useEffect(() => {
    if (!canWelcome) return
    markWelcomeSeenAction()
      .then((play) => {
        if (play) setWelcome(true)
      })
      .catch(() => {})
      .finally(() => setWelcomePending(false))
  }, [canWelcome])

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

  // New badges: the server works them out and the database hands each one
  // out once; they are shown after the bonus / level-up pop-ups.
  const [badgesPending, setBadgesPending] = useState(checkBadges)
  useEffect(() => {
    if (!checkBadges) return
    checkNewBadgesAction()
      .then((res) => {
        if (!res) return
        const n = res.badges.length
        setQueue((q) => [
          ...q,
          {
            emoji: '🏅',
            title: t('badgeWon.title'),
            body: n === 1 ? t('badgeWon.one') : t('badgeWon.many', { n }),
            ok: t('badgeWon.close'),
            confetti: true,
            badges: res.badges,
            link: { href: res.href, label: t('badgeWon.see') },
          },
        ])
      })
      .catch(() => {})
      .finally(() => setBadgesPending(false))
  }, [checkBadges, t])

  // Credits sent by an admin (migration 0062): one pop-up per gift, first in line.
  const [giftsPending, setGiftsPending] = useState(checkGifts)
  useEffect(() => {
    if (!checkGifts) return
    takeCreditGiftsAction()
      .then((gifts) => {
        if (!gifts.length) return
        setQueue((q) => [
          ...gifts.map((g) => ({
            emoji: '🎁',
            title: t('gift.title'),
            body: g.from ? t('gift.from', { n: g.credits.toLocaleString('en'), user: g.from }) : t('gift.fromTeam', { n: g.credits.toLocaleString('en') }),
            note: g.message ?? undefined,
            ok: t('gift.ok'),
            confetti: true,
          })),
          ...q,
        ])
      })
      .catch(() => {})
      .finally(() => setGiftsPending(false))
  }, [checkGifts, t])

  // Other pop-ups (announcements) wait while a celebration is open or still being checked.
  const busy = welcomePending || bonusPending || badgesPending || giftsPending || welcome || queue.length > 0
  useEffect(() => {
    const el = document.documentElement
    if (busy) el.setAttribute('data-celebrating', '1')
    else el.removeAttribute('data-celebrating')
    return () => el.removeAttribute('data-celebrating')
  }, [busy])

  const endWelcome = useCallback(() => setWelcome(false), [])
  const current = welcome || welcomePending ? undefined : queue[0]
  useEffect(() => {
    if (current?.confetti) setFire(Date.now())
  }, [current])

  return (
    <>
      <Confetti fire={fire} />
      {welcome && <WelcomeSplash top={t('welcome.top')} line={t('welcome.line')} skip={t('welcome.skip')} latin={lang === 'en'} seconds={welcomeSeconds} onDone={endWelcome} />}
      {current && (
        <div
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-ink/40 px-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="celebration-title"
          onClick={() => setQueue((q) => q.slice(1))}
        >
          <div
            className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto motion-safe:animate-pop rounded-3xl bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
            data-testid={current.badges ? 'badge-won-popup' : 'celebration'}
          >
            {!current.badges && (
              <p className="text-5xl" aria-hidden>
                {current.emoji}
              </p>
            )}
            <h2 id="celebration-title" className={`font-heading text-2xl text-ink ${current.badges ? '' : 'mt-3'}`}>
              {current.title}
            </h2>
            <p className="mt-2 text-ink/70" data-testid="celebration-body">{current.body}</p>
            {current.note ? (
              <p className="mt-3 rounded-2xl bg-[#FFF4D6] px-4 py-3 text-sm italic text-[#6B4300]" data-testid="celebration-note">
                “{current.note}”
              </p>
            ) : null}
            {current.badges?.length === 1 && (
              <div className="mt-4 flex flex-col items-center" data-testid={`badge-won-${current.badges[0].id}`}>
                <WonMedal b={current.badges[0]} big />
                <p className="mt-3 font-heading text-xl text-ink">{current.badges[0].title}</p>
                <p className="mt-1 text-sm text-ink/60">{current.badges[0].meaning}</p>
              </div>
            )}
            {current.badges && current.badges.length > 1 && (
              <ul className="mt-4 flex flex-wrap justify-center gap-x-2 gap-y-3">
                {current.badges.slice(0, 6).map((b) => (
                  <li key={b.id} className="flex w-[30%] flex-col items-center" data-testid={`badge-won-${b.id}`}>
                    <WonMedal b={b} big={false} />
                    <span className="mt-1.5 line-clamp-2 text-xs font-semibold leading-tight text-ink">{b.title}</span>
                  </li>
                ))}
              </ul>
            )}
            {current.badges && current.badges.length > 6 && (
              <p className="mt-2 text-xs text-ink/50">{t('badgeWon.more', { n: current.badges.length - 6 })}</p>
            )}
            {current.link ? (
              <>
                <Link
                  href={current.link.href}
                  autoFocus
                  onClick={() => setQueue((q) => q.slice(1))}
                  className="mt-6 block w-full rounded-xl bg-indigo px-5 py-3 font-semibold text-white shadow-sm transition active:scale-[0.97]"
                  data-testid="badge-won-see"
                >
                  {current.link.label} →
                </Link>
                <button
                  type="button"
                  onClick={() => setQueue((q) => q.slice(1))}
                  className="mt-2 block w-full py-1.5 text-sm text-ink/60 hover:text-ink"
                  data-testid="badge-won-close"
                >
                  {current.ok}
                </button>
              </>
            ) : (
              <button
                type="button"
                autoFocus
                onClick={() => setQueue((q) => q.slice(1))}
                className="mt-6 w-full rounded-xl bg-indigo px-5 py-3 font-semibold text-white shadow-sm transition active:scale-[0.97]"
              >
                {current.ok}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}

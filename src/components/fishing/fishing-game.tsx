'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Flag } from '@/components/flag'
import { isCountryCode } from '@/lib/countries'
import { FishingSound } from '@/lib/fishing-sound'
import {
  FISHING_LEVELS,
  FISHING_SECONDS,
  fishPoints,
  type FishingEvent,
  type FishingLevel,
  type FishingOverview,
  type FishingResult,
  type FishingStart,
} from '@/lib/fishing'
import { finishFishingAction, fishingOverviewAction, startFishingAction } from '@/app/actions/fishing'
import type { Pond3D } from './pond-3d'

export type FishingLabels = Record<
  | 'title' | 'intro' | 'how1' | 'how2' | 'how3' | 'level' | 'start' | 'starting' | 'best' | 'thisWeek' | 'creditsToday'
  | 'top' | 'topEmpty' | 'you' | 'tapReading' | 'combo' | 'gotAway' | 'go' | 'timeUp' | 'caught' | 'missed' | 'wrong'
  | 'bestCombo' | 'credits' | 'creditsLeft' | 'capped' | 'newBest' | 'rank' | 'again' | 'back' | 'saving' | 'quit'
  | 'quitConfirm' | 'sound' | 'points' | 'noWebgl',
  string
>

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

type Phase = 'lobby' | 'starting' | 'countdown' | 'playing' | 'saving' | 'results'
interface Pop {
  id: number
  x: number
  y: number
  text: string
  kind: 'good' | 'bad' | 'gold'
}

/**
 * Kanji Fishing (migration 0022): the start screen (level, best, rank,
 * credits today, weekly top 10), the 60-second 3D round, and the results.
 */
export function FishingGame({
  initialLevel,
  initialOverview,
  labels: L,
}: {
  initialLevel: FishingLevel
  initialOverview: FishingOverview | null
  labels: FishingLabels
}) {
  const [phase, setPhase] = useState<Phase>('lobby')
  const [level, setLevel] = useState<FishingLevel>(initialLevel)
  const [overview, setOverview] = useState<FishingOverview | null>(initialOverview)
  const [error, setError] = useState<string | null>(null)
  const [muted, setMuted] = useState(false)
  const [count, setCount] = useState(3)
  const [timeLeft, setTimeLeft] = useState(FISHING_SECONDS)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [word, setWord] = useState<{ word: string; answer: string } | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [pops, setPops] = useState<Pop[]>([])
  const [result, setResult] = useState<FishingResult | null>(null)

  const sound = useRef<FishingSound | null>(null)
  const pondHost = useRef<HTMLDivElement>(null)
  const pondBox = useRef<HTMLDivElement>(null)
  const pond = useRef<Pond3D | null>(null)
  const game = useRef<FishingStart | null>(null)
  const idx = useRef(-1)
  const correctKey = useRef<string | null>(null)
  const events = useRef<FishingEvent[]>([])
  const comboRef = useRef(0)
  const running = useRef(false)
  const timers = useRef<number[]>([])
  const decoyN = useRef(0)
  const popN = useRef(0)

  useEffect(() => {
    sound.current = new FishingSound()
    setMuted(sound.current.muted)
    return () => sound.current?.dispose()
  }, [])

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
  const clearTimers = () => {
    timers.current.forEach((t) => {
      window.clearTimeout(t)
      window.clearInterval(t)
    })
    timers.current = []
  }

  const pop = (x: number, y: number, text: string, kind: Pop['kind']) => {
    const id = ++popN.current
    setPops((p) => [...p, { id, x, y, text, kind }])
    later(() => setPops((p) => p.filter((q) => q.id !== id)), 900)
  }

  const loadOverview = useCallback(async (lv: FishingLevel) => {
    const res = await fishingOverviewAction(lv)
    if (res.ok) setOverview(res.data)
  }, [])

  // ---------- the round
  const spawnDecoy = useCallback((reading?: string) => {
    const g = game.current, p = pond.current
    if (!g || !p || !running.current || p.count >= 9) return
    const w = g.words[idx.current]
    let r = reading && !p.hasReading(reading) ? reading : undefined
    for (let i = 0; !r && i < 6; i++) {
      const pick = Math.random() < 0.55 && w ? w.near[Math.floor(Math.random() * w.near.length)] : g.pool[Math.floor(Math.random() * g.pool.length)]
      if (pick && pick !== w?.answer && !p.hasReading(pick)) r = pick
    }
    if (!r || r === w?.answer) return
    p.addFish({ key: `d${++decoyN.current}`, reading: r, golden: Math.random() < 0.08, correct: false, seconds: 6.5 + Math.random() * 3 })
  }, [])

  const endRound = useCallback(async () => {
    if (!running.current) return
    running.current = false
    clearTimers()
    sound.current?.stopAmbient()
    sound.current?.end()
    setPhase('saving')
    const g = game.current
    if (!g) return
    const res = await finishFishingAction(g.game, events.current)
    pond.current?.dispose()
    pond.current = null
    if (res.ok) {
      setResult(res.data)
      setPhase('results')
    } else {
      setError(res.error)
      setPhase('lobby')
    }
    loadOverview(g.level)
  }, [loadOverview])

  const nextWord = useCallback(() => {
    const g = game.current, p = pond.current
    if (!g || !p || !running.current) return
    idx.current += 1
    if (idx.current >= g.words.length) {
      endRound()
      return
    }
    const w = g.words[idx.current]
    setWord({ word: w.word, answer: w.answer })
    p.removeReading(w.answer)
    correctKey.current = `c${idx.current}`
    p.addFish({ key: correctKey.current, reading: w.answer, golden: w.golden, correct: true, seconds: 7.5 })
    w.near.slice(0, 2).forEach((r, i) => later(() => spawnDecoy(r), 300 + i * 450))
  }, [endRound, spawnDecoy])

  const onTap = useCallback(
    (key: string, x: number, y: number) => {
      const g = game.current, p = pond.current
      if (!running.current || !g || !p) return
      const w = g.words[idx.current]
      if (key === correctKey.current && w) {
        comboRef.current += 1
        const pts = fishPoints(comboRef.current, w.golden)
        events.current.push({ q: w.id, r: 'c' })
        setCombo(comboRef.current)
        setScore((s) => s + pts)
        p.catchFish(key)
        sound.current?.catch(w.golden, comboRef.current)
        pop(x, y - 20, `+${pts}`, w.golden ? 'gold' : 'good')
        correctKey.current = null
        later(nextWord, 380)
      } else {
        comboRef.current = 0
        events.current.push({ q: w?.id ?? '', r: 'w' })
        setCombo(0)
        p.scareFish(key)
        sound.current?.wrong()
        pop(x, y - 20, '✗', 'bad')
        // a little shake of the pond (without rebuilding it: that would lose the 3D pond)
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          pondBox.current?.animate(
            [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }],
            { duration: 320, easing: 'ease-in-out' },
          )
        }
      }
    },
    [nextWord],
  )

  const onEscape = useCallback(
    (key: string) => {
      const g = game.current
      if (!running.current || !g || key !== correctKey.current) return
      const w = g.words[idx.current]
      comboRef.current = 0
      setCombo(0)
      events.current.push({ q: w.id, r: 'm' })
      sound.current?.gotAway()
      setBanner(fill(L.gotAway, { word: w.word, reading: w.answer }))
      later(() => setBanner(null), 1400)
      correctKey.current = null
      later(nextWord, 500)
    },
    [L.gotAway, nextWord],
  )

  // the pond is created when the round screen appears
  useEffect(() => {
    if (phase !== 'countdown' || pond.current || !pondHost.current) return
    let cancelled = false
    import('./pond-3d')
      .then(({ Pond3D }) => {
        if (cancelled || !pondHost.current) return
        try {
          pond.current = new Pond3D(pondHost.current, { onTap: (k, x, y) => onTapRef.current(k, x, y), onEscape: (k) => onEscapeRef.current(k) })
        } catch {
          setError(L.noWebgl)
          setPhase('lobby')
          return
        }
        // 3, 2, 1, go!
        setCount(3)
        sound.current?.tick()
        later(() => {
          setCount(2)
          sound.current?.tick()
        }, 700)
        later(() => {
          setCount(1)
          sound.current?.tick()
        }, 1400)
        later(() => {
          setCount(0)
          setPhase('playing')
          sound.current?.start()
          sound.current?.startAmbient()
          running.current = true
          const t0 = performance.now()
          let lastTick = -1
          timers.current.push(
            window.setInterval(() => {
              const left = Math.max(0, FISHING_SECONDS - (performance.now() - t0) / 1000)
              setTimeLeft(left)
              const s = Math.ceil(left)
              if (s <= 5 && s > 0 && s !== lastTick) {
                lastTick = s
                sound.current?.tick()
              }
              if (left <= 0) endRoundRef.current()
            }, 100),
          )
          timers.current.push(window.setInterval(() => spawnDecoyRef.current(), 650))
          nextWordRef.current()
        }, 2100)
      })
      .catch(() => {
        setError(L.noWebgl)
        setPhase('lobby')
      })
    return () => {
      cancelled = true
    }
  }, [phase, L.noWebgl])

  // latest versions of the callbacks for the pond and timers
  const onTapRef = useRef(onTap)
  const onEscapeRef = useRef(onEscape)
  const nextWordRef = useRef(nextWord)
  const endRoundRef = useRef(endRound)
  const spawnDecoyRef = useRef(spawnDecoy)
  onTapRef.current = onTap
  onEscapeRef.current = onEscape
  nextWordRef.current = nextWord
  endRoundRef.current = endRound
  spawnDecoyRef.current = spawnDecoy

  // leaving the page mid-round: stop everything
  useEffect(
    () => () => {
      running.current = false
      clearTimers()
      pond.current?.dispose()
      pond.current = null
    },
    [],
  )

  const start = async () => {
    sound.current?.unlock() // phones only allow sound after a tap
    setError(null)
    setPhase('starting')
    const res = await startFishingAction(level)
    if (!res.ok) {
      setError(res.error)
      setPhase('lobby')
      return
    }
    game.current = res.data
    idx.current = -1
    events.current = []
    comboRef.current = 0
    correctKey.current = null
    setScore(0)
    setCombo(0)
    setTimeLeft(FISHING_SECONDS)
    setWord(null)
    setResult(null)
    setPhase('countdown')
  }

  const quit = () => {
    if (!window.confirm(L.quitConfirm)) return
    running.current = false
    clearTimers()
    sound.current?.stopAmbient()
    pond.current?.dispose()
    pond.current = null
    setPhase('lobby')
  }

  const toggleSound = () => {
    const m = !muted
    setMuted(m)
    sound.current?.setMuted(m)
  }

  const soundButton = (
    <button
      type="button"
      onClick={toggleSound}
      aria-label={L.sound}
      aria-pressed={!muted}
      className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-lg backdrop-blur hover:bg-white/30"
      data-testid="fish-sound"
    >
      {muted ? '🔇' : '🔊'}
    </button>
  )

  // ---------- the round screen (full screen)
  if (phase === 'countdown' || phase === 'playing' || phase === 'saving') {
    const urgent = timeLeft <= 10
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[#0b3d66] via-[#11699c] to-[#0b4f7c] text-white" data-no-pull data-testid="fish-round">
        <div className="flex items-center gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button type="button" onClick={quit} className="rounded-full bg-white/20 px-3 py-2 text-sm font-semibold backdrop-blur hover:bg-white/30" data-testid="fish-quit">
            ✕ {L.quit}
          </button>
          <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-white/20">
            <div
              className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-100 ${urgent ? 'bg-[#ff6b6b]' : 'bg-[#ffd34d]'}`}
              style={{ width: `${(timeLeft / FISHING_SECONDS) * 100}%` }}
            />
          </div>
          <span className={`w-10 text-right font-mono text-lg font-bold ${urgent ? 'animate-pulse text-[#ffb3b3]' : ''}`} data-testid="fish-time">
            {Math.ceil(timeLeft)}
          </span>
          {soundButton}
        </div>

        <div className="flex items-center justify-between px-4 pb-2">
          <span className="text-lg font-black" data-testid="fish-score">
            ⭐ {score} <span className="text-xs font-semibold text-white/70">{L.points}</span>
          </span>
          {combo >= 2 && (
            <span key={combo} className="motion-safe:animate-pop rounded-full bg-gradient-to-r from-[#ff8a3d] to-[#ff4f8b] px-3 py-1 text-sm font-black shadow" data-testid="fish-combo">
              🔥 {fill(L.combo, { n: combo })}
            </span>
          )}
        </div>

        <div className="mx-auto w-full max-w-md px-4">
          <div className="rounded-3xl bg-white px-5 py-3 text-center text-ink shadow-xl ring-4 ring-white/30" data-testid="fish-word">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink/50">{L.tapReading}</p>
            <p key={word?.word ?? '-'} className="motion-safe:animate-pop font-heading text-5xl leading-tight" lang="ja">
              {word?.word ?? '…'}
            </p>
          </div>
        </div>

        <div ref={pondBox} className="relative mt-2 flex-1">
          <div ref={pondHost} className="absolute inset-0 overflow-hidden" data-testid="fish-pond" />
          {pops.map((p) => (
            <span
              key={p.id}
              className={`gz-pop pointer-events-none absolute z-10 -translate-x-1/2 text-2xl font-black drop-shadow ${
                p.kind === 'bad' ? 'text-[#ff6b6b]' : p.kind === 'gold' ? 'text-[#ffd34d]' : 'text-[#7dffb6]'
              }`}
              style={{ left: p.x, top: p.y }}
            >
              {p.text}
            </span>
          ))}
          {banner && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-4" data-testid="fish-gotaway">
              <span className="motion-safe:animate-pop rounded-full bg-black/55 px-4 py-2 text-base font-bold backdrop-blur" lang="ja">
                💨 {banner}
              </span>
            </div>
          )}
          {phase === 'countdown' && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <span key={count} className="motion-safe:animate-pop font-heading text-8xl font-black drop-shadow-lg">
                {count > 0 ? count : L.go}
              </span>
            </div>
          )}
          {phase === 'saving' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0b3d66]/70 backdrop-blur-sm">
              <span className="font-heading text-4xl font-black">{L.timeUp}</span>
              <span className="text-sm text-white/80">{L.saving}</span>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ---------- results
  if (phase === 'results' && result) {
    const stat = (icon: string, n: number, label: string, id: string) => (
      <div className="rounded-2xl bg-white/10 p-3 text-center" data-testid={`fish-res-${id}`}>
        <p className="text-2xl">{icon}</p>
        <p className="font-heading text-2xl">{n}</p>
        <p className="text-[11px] text-white/70">{label}</p>
      </div>
    )
    return (
      <section className="mx-auto max-w-md px-4 py-6" data-testid="fish-results">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-b from-[#0b3d66] to-[#11699c] p-5 text-center text-white shadow-xl">
          <p className="text-sm font-bold uppercase tracking-wide text-white/70">{L.timeUp}</p>
          <p className="mt-1 font-heading text-6xl font-black" data-testid="fish-final-score">
            ⭐ {result.score}
          </p>
          {result.new_best && result.score > 0 && (
            <p className="motion-safe:animate-pop mt-2 inline-block rounded-full bg-[#ffd34d] px-4 py-1 text-sm font-black text-[#5a3d00]" data-testid="fish-newbest">
              {L.newBest}
            </p>
          )}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {stat('🐟', result.caught, L.caught, 'caught')}
            {stat('💨', result.missed, L.missed, 'missed')}
            {stat('✗', result.wrong, L.wrong, 'wrong')}
            {stat('🔥', result.best_combo, L.bestCombo, 'combo')}
          </div>
          <div className="mt-4 rounded-2xl bg-white/10 p-3 text-sm" data-testid="fish-res-credits">
            {result.credits > 0 ? (
              <p className="text-lg font-black text-[#7dffb6]">{fill(L.credits, { n: result.credits })}</p>
            ) : result.caught > 0 ? (
              <p className="text-white/85">{L.capped}</p>
            ) : null}
            <p className="text-white/70">{fill(L.creditsLeft, { n: result.credits_today, max: result.credits_cap })}</p>
            {result.rank && <p className="mt-1 font-bold text-[#ffd34d]">🏆 {fill(L.rank, { n: result.rank })}</p>}
          </div>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => setPhase('lobby')} className="flex-1 rounded-2xl bg-white/15 py-3 font-bold hover:bg-white/25" data-testid="fish-back">
              {L.back}
            </button>
            <button
              type="button"
              onClick={start}
              className="flex-[2] rounded-2xl bg-gradient-to-r from-[#ffb02e] to-[#ff6b3d] py-3 text-lg font-black shadow-lg hover:brightness-105 active:scale-95"
              data-testid="fish-again"
            >
              🎣 {L.again}
            </button>
          </div>
        </div>
      </section>
    )
  }

  // ---------- start screen
  const o = overview
  const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`)
  return (
    <section className="mx-auto max-w-md px-4 py-5 sm:py-8" data-testid="fish-lobby">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#0b3d66] via-[#11699c] to-[#19a0c9] p-5 text-white shadow-xl">
        <div className="pointer-events-none absolute -right-6 -top-6 text-[110px] opacity-20" aria-hidden>
          🐟
        </div>
        <div className="flex items-start justify-between gap-2">
          <h1 className="font-heading text-3xl leading-tight">🎣 {L.title}</h1>
          {soundButton}
        </div>
        <p className="mt-1 text-sm text-white/85">{L.intro}</p>

        <div className="mt-4 flex gap-2" role="radiogroup" aria-label={L.level}>
          {FISHING_LEVELS.map((lv) => (
            <button
              key={lv}
              type="button"
              role="radio"
              aria-checked={level === lv}
              onClick={() => {
                setLevel(lv)
                loadOverview(lv)
              }}
              className={`flex-1 rounded-2xl py-2.5 text-lg font-black transition ${
                level === lv ? 'bg-white text-[#0b3d66] shadow-lg' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              data-testid={`fish-level-${lv}`}
            >
              {lv}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-white/10 p-2">
            <p className="text-[11px] text-white/70">{L.best}</p>
            <p className="font-heading text-xl" data-testid="fish-best">{o?.best ?? '—'}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-2">
            <p className="text-[11px] text-white/70">{L.thisWeek}</p>
            <p className="font-heading text-xl" data-testid="fish-rank">{o?.rank ? `#${o.rank}` : '—'}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-2">
            <p className="text-[11px] text-white/70">{L.creditsToday}</p>
            <p className="font-heading text-xl" data-testid="fish-credits">
              {o ? `${o.credits_today}/${o.credits_cap}` : '—'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={start}
          disabled={phase === 'starting'}
          className="mt-4 w-full rounded-2xl bg-gradient-to-r from-[#ffb02e] to-[#ff6b3d] py-4 text-xl font-black shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-70"
          data-testid="fish-start"
        >
          {phase === 'starting' ? L.starting : `🎣 ${L.start}`}
        </button>
        {error && (
          <p className="mt-3 rounded-xl bg-[#ff6b6b]/25 px-3 py-2 text-sm" role="alert" data-testid="fish-error">
            {error}
          </p>
        )}
      </div>

      <ul className="mt-4 space-y-1.5 rounded-2xl bg-white p-4 text-sm text-ink/75 shadow-sm ring-1 ring-sand">
        <li>🀄 {L.how1}</li>
        <li>👆 {L.how2}</li>
        <li>💨 {L.how3}</li>
      </ul>

      <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-top">
        <h2 className="font-heading text-lg text-ink">🏆 {L.top} · {level}</h2>
        {!o || o.top.length === 0 ? (
          <p className="mt-2 text-sm text-ink/50">{L.topEmpty}</p>
        ) : (
          <ol className="mt-2 space-y-1">
            {o.top.map((r) => (
              <li
                key={r.username}
                className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm ${r.me ? 'bg-indigo/10 font-bold text-indigo' : 'text-ink'}`}
                data-testid="fish-top-row"
              >
                <span className="w-8 text-center">{medal(r.rank)}</span>
                {r.country_code && isCountryCode(r.country_code) ? (
                  <Flag code={r.country_code} className="h-3.5 w-5 shrink-0 rounded-sm" />
                ) : (
                  <span className="w-5" />
                )}
                <span className="min-w-0 flex-1 truncate">
                  {r.username}
                  {r.me && <span className="font-normal text-ink/50"> ({L.you})</span>}
                </span>
                <span className="font-heading">{r.score}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}

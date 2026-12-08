'use client'

import { GuideSpot, guideOff, setGuideOff, type GuideLabels } from '@/components/guide-spot'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Flag } from '@/components/flag'
import { isCountryCode } from '@/lib/countries'
import { FishingSound } from '@/lib/fishing-sound'
import {
  FISHING_SECONDS,
  MAX_WRONG,
  WRONG_PENALTY,
  type FishingLabels,
  canFish,
  fishSize,
  kg,
  passEnd,
  type FishingEvent,
  type FishingResult,
  type FishingStart,
  type FishingSchedule,
  type FishingStatus,
  type FishingWord,
} from '@/lib/fishing'
import { SpeciesEncounter } from '@/components/species/species-encounter'
import { SpeciesEventBanner } from '@/components/species/species-event-banner'
import { FishingClosed, FishingStaffNote } from './fishing-closed'
import type { Lang } from '@/lib/i18n'
import type { ActiveSpeciesEvent } from '@/lib/species'
import { finishFishingAction, fishingStatusAction, requestFishingAccessAction, requestFishingPassAction, startFishingAction } from '@/app/actions/fishing'
import type { Pond3D } from './pond-3d'

export type { FishingLabels }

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
 * Kanji Fishing (migration 0023): the start screen (who may play, cost,
 * credits, my storage, this week's Top Fisherman), the 60-second 3D round
 * (kanji from N5–N1, weight by level, a wrong fish = −3 s and a heart; the
 * 2nd wrong fish = game over, migration 0033), and the results.
 */
export function FishingGame({
  initialStatus,
  labels: L,
  locale,
  lang = 'en',
  events: speciesEvents = [],
  extra,
  schedule = null,
  guide,
}: {
  initialStatus: FishingStatus | null
  labels: FishingLabels
  /** for dates, e.g. 'ja-JP' */
  locale: string
  lang?: Lang
  /** special events going on now (migration 0034) */
  events?: ActiveSpeciesEvent[]
  /** shown under the start box on the start screen (⚔️ Battle a friend) */
  extra?: React.ReactNode
  /** open days (migration 0036); null before it is run */
  schedule?: FishingSchedule | null
  /** first-time guide step 1 (only for players who never added a fish to the aquarium) */
  guide?: { labels: GuideLabels; text: string } | null
}) {
  // guided arrows: checked after load (uses this phone's memory)
  const [guideOn, setGuideOn] = useState(false)
  useEffect(() => {
    if (guide && !guideOff()) setGuideOn(true)
  }, [guide])
  const [phase, setPhase] = useState<Phase>('lobby')
  const [status, setStatus] = useState<FishingStatus | null>(initialStatus)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [muted, setMuted] = useState(false)
  const [count, setCount] = useState(3)
  const [timeLeft, setTimeLeft] = useState(FISHING_SECONDS)
  const [roundKg, setRoundKg] = useState(0)
  const [combo, setCombo] = useState(0)
  const [word, setWord] = useState<FishingWord | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [hit, setHit] = useState(0) // bumps on a wrong fish: the clock flashes red
  const [wrongs, setWrongs] = useState(0) // hearts lost this round
  const [over, setOver] = useState(false) // 2 wrong fish: game over
  const [lastChance, setLastChance] = useState(0) // > 0 while "Last chance!" shows (the key restarts it)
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
  const wrongRef = useRef(0)
  const running = useRef(false)
  const pausedAt = useRef<number | null>(null) // a bonus question is open: the clock and pond wait
  const [roundId, setRoundId] = useState<string | null>(null)
  const endsAt = useRef(0) // performance.now() when the round ends (a wrong fish brings it 3 s closer)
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

  const loadStatus = useCallback(async () => {
    const res = await fishingStatusAction()
    if (res.ok) setStatus(res.data)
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
    // other fish are all sizes too, so the size never gives the answer away
    const size = fishSize(Math.random() < 0.7 ? 0.5 + Math.random() * 6 : 6 + Math.random() * 18)
    p.addFish({ key: `d${++decoyN.current}`, reading: r, golden: Math.random() < 0.08, correct: false, seconds: 6.5 + Math.random() * 3, size })
  }, [])

  const endRound = useCallback(async () => {
    if (!running.current) return
    running.current = false
    clearTimers()
    sound.current?.stopAmbient()
    sound.current?.end()
    setTimeLeft(0)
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
    loadStatus()
  }, [loadStatus])

  const nextWord = useCallback(() => {
    const g = game.current, p = pond.current
    if (!g || !p || !running.current) return
    idx.current += 1
    if (idx.current >= g.words.length) {
      endRound()
      return
    }
    const w = g.words[idx.current]
    setWord(w)
    p.removeReading(w.answer)
    correctKey.current = `c${idx.current}`
    p.addFish({ key: correctKey.current, reading: w.answer, golden: w.golden, correct: true, seconds: 7.5, size: fishSize(w.kg) })
    w.near.slice(0, 2).forEach((r, i) => later(() => spawnDecoy(r), 300 + i * 450))
  }, [endRound, spawnDecoy])

  // a special creature's bonus question (0034): the clock and the pond wait, then go on
  const pauseRound = useCallback((on: boolean) => {
    if (on) {
      if (pausedAt.current == null) pausedAt.current = performance.now()
      pond.current?.setPaused(true)
      sound.current?.stopAmbient()
    } else if (pausedAt.current != null) {
      endsAt.current += performance.now() - pausedAt.current
      pausedAt.current = null
      pond.current?.setPaused(false)
      if (running.current) sound.current?.startAmbient()
    }
  }, [])

  const onTap = useCallback(
    (key: string, x: number, y: number) => {
      const g = game.current, p = pond.current
      if (!running.current || !g || !p || wrongRef.current >= MAX_WRONG || pausedAt.current != null) return
      const w = g.words[idx.current]
      if (key === correctKey.current && w) {
        comboRef.current += 1
        events.current.push({ q: w.id, r: 'c' })
        setCombo(comboRef.current)
        setRoundKg((k) => Math.round((k + Number(w.kg)) * 10) / 10)
        p.catchFish(key)
        sound.current?.catch(w.golden, comboRef.current)
        pop(x, y - 20, `+${kg(w.kg)} kg`, w.golden ? 'gold' : 'good')
        correctKey.current = null
        later(nextWord, 380)
      } else {
        // a wrong fish: 3 seconds off the clock, a heart, and the combo resets
        comboRef.current = 0
        events.current.push({ q: w?.id ?? '', r: 'w' })
        wrongRef.current += 1
        setWrongs(wrongRef.current)
        const gameOver = wrongRef.current >= MAX_WRONG
        if (!gameOver) endsAt.current -= WRONG_PENALTY * 1000
        setCombo(0)
        setHit((h) => h + 1)
        p.scareFish(key)
        sound.current?.wrong()
        pop(x, y - 20, gameOver ? '💔' : `💔 ${L.penalty}`, 'bad')
        // a little shake of the pond (without rebuilding it: that would lose the 3D pond)
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          pondBox.current?.animate(
            [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }],
            { duration: 320, easing: 'ease-in-out' },
          )
        }
        if (wrongRef.current === MAX_WRONG - 1) {
          // one heart left: "Last chance!" fades in and out over the pond (taps go through it)
          const n = Date.now()
          setLastChance(n)
          later(() => setLastChance((c) => (c === n ? 0 : c)), 1900)
        }
        if (gameOver) {
          setLastChance(0)
          // the 2nd wrong fish: game over (the shake plays first)
          setOver(true)
          later(() => endRoundRef.current(), 600)
        }
      }
    },
    [nextWord, L.penalty],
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
          endsAt.current = performance.now() + FISHING_SECONDS * 1000
          let lastTick = -1
          timers.current.push(
            window.setInterval(() => {
              if (pausedAt.current != null) return
              const left = Math.max(0, (endsAt.current - performance.now()) / 1000)
              setTimeLeft(left)
              const s = Math.ceil(left)
              if (s <= 5 && s > 0 && s !== lastTick) {
                lastTick = s
                sound.current?.tick()
              }
              if (left <= 0) endRoundRef.current()
            }, 100),
          )
          timers.current.push(window.setInterval(() => pausedAt.current == null && spawnDecoyRef.current(), 650))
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
    const res = await startFishingAction()
    if (!res.ok) {
      setError(res.error)
      setPhase('lobby')
      loadStatus()
      return
    }
    game.current = res.data
    pausedAt.current = null
    setRoundId(res.data.game)
    setStatus((s) => (s ? { ...s, balance: res.data.balance } : s))
    idx.current = -1
    events.current = []
    comboRef.current = 0
    wrongRef.current = 0
    setWrongs(0)
    setOver(false)
    setLastChance(0)
    correctKey.current = null
    setRoundKg(0)
    setCombo(0)
    setTimeLeft(FISHING_SECONDS)
    setWord(null)
    setResult(null)
    setPhase('countdown')
  }

  const ask = async () => {
    setError(null)
    setAsking(true)
    const res = await requestFishingAccessAction()
    setAsking(false)
    if (!res.ok) setError(res.error)
    loadStatus()
  }

  // Below the level: ask an admin for a pass (0025)
  const askPass = async () => {
    setError(null)
    setAsking(true)
    const res = await requestFishingPassAction()
    setAsking(false)
    if (!res.ok) setError(res.error)
    loadStatus()
  }

  const quit = () => {
    if (!window.confirm(fill(L.quitConfirm, { n: status?.cost ?? 10 }))) return
    running.current = false
    clearTimers()
    sound.current?.stopAmbient()
    pond.current?.dispose()
    pond.current = null
    setPhase('lobby')
    loadStatus()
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
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg backdrop-blur hover:bg-white/30"
      data-testid="fish-sound"
    >
      {muted ? '🔇' : '🔊'}
    </button>
  )

  const s = status
  const cost = s?.cost ?? 10
  const enough = !!s && s.balance >= cost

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
          <span
            key={hit}
            className={`w-10 text-right font-mono text-lg font-bold ${hit ? 'gz-time-hit' : ''} ${urgent ? 'animate-pulse text-[#ffb3b3]' : ''}`}
            data-testid="fish-time"
          >
            {Math.ceil(timeLeft)}
          </span>
          {soundButton}
        </div>

        <div className="flex items-center justify-between px-4 pb-2">
          <span className="flex items-center gap-3">
            <span className="text-lg font-black" data-testid="fish-kg">
              ⚖️ {kg(roundKg)} <span className="text-xs font-semibold text-white/70">kg</span>
            </span>
            <span
              className="flex gap-0.5 text-lg"
              role="img"
              aria-label={fill(L.hearts, { n: MAX_WRONG - wrongs })}
              data-testid="fish-hearts"
              data-left={MAX_WRONG - wrongs}
            >
              {Array.from({ length: MAX_WRONG }, (_, i) => (
                <span key={`${i}-${i < MAX_WRONG - wrongs}`} className={i < MAX_WRONG - wrongs ? '' : 'motion-safe:animate-pop opacity-40 grayscale'} aria-hidden>
                  {i < MAX_WRONG - wrongs ? '❤️' : '💔'}
                </span>
              ))}
            </span>
          </span>
          {combo >= 2 && (
            <span key={combo} className="motion-safe:animate-pop rounded-full bg-gradient-to-r from-[#ff8a3d] to-[#ff4f8b] px-3 py-1 text-sm font-black shadow" data-testid="fish-combo">
              🔥 {fill(L.combo, { n: combo })}
            </span>
          )}
        </div>

        <div className="mx-auto w-full max-w-md px-4">
          <div className="relative rounded-3xl bg-white px-5 py-3 text-center text-ink shadow-xl ring-4 ring-white/30" data-testid="fish-word">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink/50">{L.tapReading}</p>
            <p key={word?.word ?? '-'} className="motion-safe:animate-pop font-heading text-5xl leading-tight" lang="ja">
              {word?.word ?? '…'}
            </p>
            {word && (
              <span className="absolute right-3 top-3 rounded-full bg-indigo/10 px-2 py-0.5 text-xs font-black text-indigo" data-testid="fish-word-level">
                {word.level}
              </span>
            )}
          </div>
        </div>

        <div ref={pondBox} className="relative mt-2 flex-1">
          <div ref={pondHost} className="absolute inset-0 overflow-hidden" data-testid="fish-pond" />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <SpeciesEncounter place="solo" round={roundId} active={phase === 'playing'} lang={lang} onPause={pauseRound} />
          </div>
          {pops.map((p) => (
            <span
              key={p.id}
              className={`gz-pop pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap text-2xl font-black drop-shadow ${
                p.kind === 'bad' ? 'text-[#ff6b6b]' : p.kind === 'gold' ? 'text-[#ffd34d]' : 'text-[#7dffb6]'
              }`}
              style={{ left: p.x, top: p.y }}
              data-testid={`fish-pop-${p.kind}`}
            >
              {p.text}
            </span>
          ))}
          {lastChance > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-[22%] z-10 flex justify-center px-4" role="status" data-testid="fish-last-chance">
              <span
                key={lastChance}
                className="gz-last-chance rounded-3xl bg-[#e03131]/85 px-6 py-3 text-center font-heading text-3xl font-black text-white shadow-2xl ring-4 ring-white/40 backdrop-blur-sm"
              >
                ❤️ {L.lastChance}
                <span className="mt-0.5 block font-sans text-sm font-bold text-white/90">{L.lastChanceNote}</span>
              </span>
            </div>
          )}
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
              <span className="font-heading text-4xl font-black" data-testid="fish-saving-title">{over ? L.gameOver : L.timeUp}</span>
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
    const h = result.heaviest
    const again = result.balance >= cost
    return (
      <section className="mx-auto max-w-md px-4 py-6" data-testid="fish-results">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-b from-[#0b3d66] to-[#11699c] p-5 text-center text-white shadow-xl">
          <p className={`text-sm font-bold uppercase tracking-wide ${result.game_over ? 'text-[#ffb3b3]' : 'text-white/70'}`} data-testid="fish-res-title" data-over={result.game_over ? '1' : '0'}>
            {result.game_over ? `💔 ${L.gameOver}` : L.timeUp}
          </p>
          {result.game_over && <p className="mb-1 text-xs text-white/70" data-testid="fish-gameover-note">{L.gameOverNote}</p>}
          <p className="text-xs text-white/70">{L.totalKg}</p>
          <p className="font-heading text-6xl font-black" data-testid="fish-total-kg">
            {kg(result.kg)} <span className="text-2xl">kg</span>
          </p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {stat('🐟', result.caught, L.caught, 'caught')}
            {stat('💨', result.missed, L.missed, 'missed')}
            {stat('✗', result.wrong, L.wrong, 'wrong')}
            {stat('🔥', result.best_combo, L.bestCombo, 'combo')}
          </div>
          {h && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/10 p-3 text-left" data-testid="fish-heaviest">
              <span className="text-3xl" aria-hidden>
                {h.golden ? '🌟' : '🐟'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-white/70">{L.heaviest}</p>
                <p className="truncate font-heading text-xl" lang="ja">
                  {h.word} <span className="text-sm text-white/80">{h.reading}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="font-heading text-xl">{kg(h.kg)} kg</p>
                <p className="text-[11px] font-bold text-white/70">{h.level}</p>
              </div>
            </div>
          )}
          {result.record && (
            <p className="motion-safe:animate-pop mt-3 inline-block rounded-full bg-[#ffd34d] px-4 py-1 text-sm font-black text-[#5a3d00]" data-testid="fish-record">
              {L.record}
            </p>
          )}
          <div className="mt-3 rounded-2xl bg-white/10 p-3 text-sm" data-testid="fish-res-week">
            <p className="font-bold text-[#ffd34d]">
              🏆 {fill(L.weekLine, { kg: kg(result.week_kg) })}
              {result.rank ? ` · #${result.rank}` : ''}
            </p>
            <p className="mt-0.5 text-white/75" data-testid="fish-res-balance">
              {fill(L.balance, { n: result.balance })}
            </p>
          </div>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => setPhase('lobby')} className="flex-1 rounded-2xl bg-white/15 py-3 font-bold hover:bg-white/25" data-testid="fish-back">
              {L.back}
            </button>
            <button
              type="button"
              onClick={start}
              disabled={!again}
              className="flex-[2] rounded-2xl bg-gradient-to-r from-[#ffb02e] to-[#ff6b3d] py-3 text-lg font-black shadow-lg hover:brightness-105 active:scale-95 disabled:opacity-50"
              data-testid="fish-again"
            >
              🎣 {fill(L.again, { n: cost })}
            </button>
          </div>
          {!again && <p className="mt-2 text-xs text-white/80">{fill(L.needCredits, { n: cost })}</p>}
        </div>
        <Link href="/fishing/storage" className="mt-3 block text-center text-sm font-semibold text-indigo hover:underline" data-testid="fish-storage-link">
          🧺 {L.storageLink} →
        </Link>
        <Link href="/aquarium" className="mt-2 block text-center text-sm font-semibold text-[#0B7285] hover:underline" data-testid="fish-aquarium-link">
          {L.aquariumLink} →
        </Link>
        <Link href="/fishing/collection" className="mt-2 block text-center text-sm font-semibold text-[#9b4de0] hover:underline" data-testid="fish-collection-link">
          {L.collectionLink} →
        </Link>
        {guideOn && guide && result.caught > 0 && (
          <GuideSpot
            target="fish-aquarium-link"
            text={guide.text}
            step={1}
            total={4}
            labels={guide.labels}
            onSkip={() => {
              setGuideOff('skip')
              setGuideOn(false)
            }}
          />
        )}
      </section>
    )
  }

  // ---------- start screen
  const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`)
  const box = 'rounded-2xl bg-white/10 p-3 text-sm'
  let access: React.ReactNode = null
  if (s?.access === 'locked')
    access = (
      <div className={box} data-testid="fish-locked">
        <p className="text-base font-black">🔒 {fill(L.locked, { n: s.min_level })}</p>
        <p className="mt-0.5 text-white/80">{fill(L.lockedYou, { n: s.level })}</p>
        {s.pass_request?.status === 'pending' ? (
          <p className="mt-3 rounded-xl bg-white/15 px-3 py-2 font-semibold" data-testid="fish-pass-asked">
            ⏳ {L.passAsked}
          </p>
        ) : s.pass_request?.status === 'declined' ? (
          <p className="mt-3 rounded-xl bg-white/15 px-3 py-2 font-semibold" data-testid="fish-pass-declined">
            {fill(L.passDeclined, { date: passEnd(s.pass_request.ask_after ?? new Date().toISOString(), locale) })}
          </p>
        ) : s.pass_request === undefined ? null : (
          <div className="mt-3 border-t border-white/15 pt-3">
            <p className="text-white/85">{fill(L.askPassNote, { n: s.min_level })}</p>
            <button
              type="button"
              onClick={askPass}
              disabled={asking}
              className="mt-2 w-full rounded-2xl bg-gradient-to-r from-[#ffd34d] to-[#ffb02e] py-3 text-base font-black text-[#5c3b00] shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-70"
              data-testid="fish-ask-pass"
            >
              {asking ? L.asking : `🎟️ ${L.askPass}`}
            </button>
          </div>
        )}
      </div>
    )
  else if (s?.access === 'none' || s?.access === 'declined')
    access = (
      <div className={box} data-testid={s.access === 'none' ? 'fish-ask-box' : 'fish-declined'}>
        <p className="font-semibold">{s.access === 'none' ? L.askTitle : L.declined}</p>
        <button
          type="button"
          onClick={ask}
          disabled={asking}
          className="mt-3 w-full rounded-2xl bg-gradient-to-r from-[#ffb02e] to-[#ff6b3d] py-3 text-lg font-black shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-70"
          data-testid="fish-ask"
        >
          {asking ? L.asking : `🙋 ${s.access === 'none' ? L.ask : L.askAgain}`}
        </button>
      </div>
    )
  else if (s?.access === 'pending')
    access = (
      <div className={box} data-testid="fish-pending">
        <p className="font-semibold">⏳ {L.pending}</p>
      </div>
    )
  else if (schedule && !schedule.open_for_me)
    access = <FishingClosed s={schedule} lang={lang} locale={locale} />
  else if (s && canFish(s.access))
    access = (
      <>
        {schedule && schedule.staff && schedule.on && !schedule.open && <FishingStaffNote s={schedule} lang={lang} locale={locale} />}
        {s.pass_until && s.access !== 'admin' && (
          <p className="mb-2 rounded-xl bg-[#ffd34d]/20 px-3 py-1.5 text-sm font-bold text-[#ffe9a3]" data-testid="fish-pass">
            {fill(L.passUntil, { date: passEnd(s.pass_until, locale) })}
          </p>
        )}
        <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm" data-testid="fish-cost">
          <span className="font-bold">🎟️ {fill(L.cost, { n: cost })}</span>
          <span className="text-white/85" data-testid="fish-balance">
            {fill(L.balance, { n: s.balance })}
          </span>
        </p>
        <button
          type="button"
          onClick={start}
          disabled={phase === 'starting' || !enough}
          className="mt-2 w-full rounded-2xl bg-gradient-to-r from-[#ffb02e] to-[#ff6b3d] py-4 text-xl font-black shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
          data-testid="fish-start"
        >
          {phase === 'starting' ? L.starting : `🎣 ${L.start}`}
        </button>
        {!enough && (
          <p className="mt-2 text-sm text-white/85" data-testid="fish-need">
            {fill(L.needCredits, { n: cost })}
          </p>
        )}
      </>
    )

  return (
    <section className="mx-auto max-w-md px-4 py-5 sm:py-8" data-testid="fish-lobby" data-access={s?.access ?? ''}>
      <SpeciesEventBanner events={speciesEvents} lang={lang} locale={locale} />
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#0b3d66] via-[#11699c] to-[#19a0c9] p-5 text-white shadow-xl">
        <div className="pointer-events-none absolute -right-6 -top-6 text-[110px] opacity-20" aria-hidden>
          🐟
        </div>
        <div className="flex items-start justify-between gap-2">
          <h1 className="font-heading text-2xl leading-tight sm:text-3xl">🎣 {L.title}</h1>
          {soundButton}
        </div>
        <p className="mt-1 text-sm text-white/85">{L.intro}</p>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Link href="/fishing/storage" className="rounded-2xl bg-white/10 p-2 transition hover:bg-white/20" data-testid="fish-storage">
            <p className="text-[11px] text-white/70">🧺 {L.storage}</p>
            <p className="font-heading text-xl">{s ? kg(s.storage.kg) : '—'}</p>
            <p className="text-[10px] text-white/70">{s ? fill(L.storageLine, { n: s.storage.fish }) : ''}</p>
          </Link>
          <div className="rounded-2xl bg-white/10 p-2">
            <p className="text-[11px] text-white/70">⚖️ {L.thisWeek}</p>
            <p className="font-heading text-xl" data-testid="fish-week-kg">
              {s ? kg(s.week_kg) : '—'}
            </p>
            <p className="text-[10px] text-white/70">kg</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-2">
            <p className="text-[11px] text-white/70">🏆 {L.rankShort}</p>
            <p className="font-heading text-xl" data-testid="fish-rank">
              {s?.rank ? `#${s.rank}` : '—'}
            </p>
          </div>
        </div>

        <div className="mt-4">{access}</div>
        {error && (
          <p className="mt-3 rounded-xl bg-[#ff6b6b]/25 px-3 py-2 text-sm" role="alert" data-testid="fish-error">
            {error}
          </p>
        )}
      </div>

      {extra}

      <ul className="mt-4 space-y-1.5 rounded-2xl bg-white p-4 text-sm text-ink/75 shadow-sm ring-1 ring-sand">
        <li>🀄 {L.how1}</li>
        <li>👆 {L.how2}</li>
        <li>💨 {L.how3}</li>
        <li>⚖️ {L.how4}</li>
      </ul>

      <Link href="/fishing/collection" className="mt-3 flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-ink shadow-sm ring-1 ring-sand hover:bg-paper" data-testid="fish-collection">
        <span>{L.collectionLink}</span>
        <span aria-hidden>→</span>
      </Link>

      <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="fish-top">
        <h2 className="font-heading text-lg text-ink">🏆 {L.top}</h2>
        {!s || s.top.length === 0 ? (
          <p className="mt-2 text-sm text-ink/50">{L.topEmpty}</p>
        ) : (
          <ol className="mt-2 space-y-1">
            {s.top.map((r) => (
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
                <span className="text-xs text-ink/50">🐟 {r.fish}</span>
                <span className="w-16 text-right font-heading">{kg(r.kg)} kg</span>
              </li>
            ))}
          </ol>
        )}
        {s?.rank && !s.top.some((r) => r.me) && (
          <p className="mt-2 rounded-xl bg-indigo/10 px-3 py-1.5 text-sm font-bold text-indigo" data-testid="fish-my-rank">
            #{s.rank} · {L.you} · {kg(s.week_kg)} kg
          </p>
        )}
      </div>
    </section>
  )
}

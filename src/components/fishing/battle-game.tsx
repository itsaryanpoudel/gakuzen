'use client'

import { SpeciesEncounter } from '@/components/species/species-encounter'
import type { Lang } from '@/lib/i18n'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Flag } from '@/components/flag'
import { isCountryCode } from '@/lib/countries'
import { FishingSound } from '@/lib/fishing-sound'
import { FISHING_SECONDS, fishSize, kg } from '@/lib/fishing'
import { BATTLE_POLL_MS, BATTLE_STUN, type BattleState, type BattleWord, type BattleLabels } from '@/lib/battle'
import { battleCatchAction, battleInviteAction, battleQuitAction, battleStateAction, battleWrongAction } from '@/app/actions/battle'
import type { Pond3D } from './pond-3d'


const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

interface Pop {
  id: number
  x: number
  y: number
  text: string
  kind: 'good' | 'bad' | 'gold'
}

/**
 * Kanji Fishing battle (migration 0032): one pond shared by two friends.
 * The server says which kanji is on now; the first to catch its fish gets
 * it. The browser asks for the live state about once a second.
 */
export function BattleGame({ initial, me, labels: L, lang = 'en' }: { initial: BattleState; me: string; labels: BattleLabels; lang?: Lang }) {
  const router = useRouter()
  const [st, setSt] = useState<BattleState>(initial)
  const [word, setWord] = useState<BattleWord | null>(null)
  const [timeLeft, setTimeLeft] = useState<number>(FISHING_SECONDS)
  const [count, setCount] = useState<number>(0)
  const [stun, setStun] = useState(0)
  const [banner, setBanner] = useState<{ text: string; kind: 'them' | 'late' } | null>(null)
  const [pops, setPops] = useState<Pop[]>([])
  const [muted, setMuted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const id = initial.id
  const sound = useRef<FishingSound | null>(null)
  const pondHost = useRef<HTMLDivElement>(null)
  const pondBox = useRef<HTMLDivElement>(null)
  const pond = useRef<Pond3D | null>(null)
  const pondFailed = useRef(false)
  const curIdx = useRef(-1)
  const correctKey = useRef<string | null>(null)
  const caughtKeys = useRef(new Set<string>())
  const seenCatch = useRef(new Set<number>())
  const pool = useRef<string[]>([])
  const wordRef = useRef<BattleWord | null>(null)
  const endsAt = useRef(0)
  const startAt = useRef(0)
  const stunUntil = useRef(0)
  const timers = useRef<number[]>([])
  const popN = useRef(0)
  const decoyN = useRef(0)
  const alive = useRef(true)
  const stRef = useRef(st)
  stRef.current = st

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
  const pop = (x: number, y: number, text: string, kind: Pop['kind']) => {
    const n = ++popN.current
    setPops((p) => [...p, { id: n, x, y, text, kind }])
    later(() => setPops((p) => p.filter((q) => q.id !== n)), 900)
  }
  const flash = (text: string, kind: 'them' | 'late') => {
    setBanner({ text, kind })
    later(() => setBanner((b) => (b?.text === text ? null : b)), 1600)
  }

  useEffect(() => {
    sound.current = new FishingSound()
    setMuted(sound.current.muted)
    return () => sound.current?.dispose()
  }, [])

  const spawnDecoy = useCallback((reading?: string) => {
    const p = pond.current
    const w = wordRef.current
    if (!p || p.count >= 9 || stRef.current.status !== 'playing' || Date.now() < startAt.current) return
    let r = reading && !p.hasReading(reading) ? reading : undefined
    for (let i = 0; !r && i < 6; i++) {
      const pick = Math.random() < 0.5 && w ? w.near[Math.floor(Math.random() * w.near.length)] : pool.current[Math.floor(Math.random() * pool.current.length)]
      if (pick && pick !== w?.answer && !p.hasReading(pick)) r = pick
    }
    if (!r || r === w?.answer) return
    const size = fishSize(Math.random() < 0.7 ? 0.5 + Math.random() * 6 : 6 + Math.random() * 18)
    p.addFish({ key: `d${++decoyN.current}`, reading: r, golden: Math.random() < 0.08, correct: false, seconds: 6.5 + Math.random() * 3, size })
  }, [])

  /** Puts the server's kanji in the pond (a new one, or after the pond was made). */
  const showWord = useCallback(
    (s: BattleState) => {
      const p = pond.current
      if (!p || !s.word || s.status !== 'playing') return
      if (s.idx === curIdx.current) return
      // the last kanji is over: caught by my friend, or it swam away
      const old = correctKey.current
      if (old && !caughtKeys.current.has(old)) {
        const theirs = s.catches.find((c) => c.idx === curIdx.current && !c.me)
        if (theirs) p.catchFish(old)
        else p.drop(old)
      }
      curIdx.current = s.idx
      wordRef.current = s.word
      setWord(s.word)
      const key = `c${s.idx}`
      correctKey.current = key
      p.removeReading(s.word.answer)
      p.addFish({ key, reading: s.word.answer, golden: s.word.golden, correct: true, seconds: Math.max(3, s.word.left), size: fishSize(s.word.kg) })
      s.word.near.slice(0, 2).forEach((r, i) => later(() => spawnDecoy(r), 250 + i * 400))
    },
    [spawnDecoy],
  )

  /** Takes in a state from the server. */
  const apply = useCallback(
    (s: BattleState) => {
      if (!alive.current) return
      setSt(s)
      if (s.pool?.length) pool.current = s.pool
      if (s.time_left != null) endsAt.current = Date.now() + s.time_left * 1000
      if (s.starts_in != null) startAt.current = Date.now() + s.starts_in * 1000
      if (s.stun_left > 0) stunUntil.current = Math.max(stunUntil.current, Date.now() + s.stun_left * 1000)
      // my friend's catches
      for (const c of s.catches) {
        if (seenCatch.current.has(c.idx)) continue
        seenCatch.current.add(c.idx)
        if (!c.me) {
          flash(fill(L.theyCaught, { name: s.opponent, word: c.word, kg: kg(c.kg) }), 'them')
          sound.current?.gotAway()
        }
      }
      showWord(s)
      if (s.status === 'finished') {
        sound.current?.stopAmbient()
        sound.current?.end()
      }
    },
    [L.theyCaught, showWord],
  )

  // ask the server for the live state; faster while playing
  useEffect(() => {
    alive.current = true
    let t = 0
    const tick = async () => {
      const s = stRef.current
      if (['finished', 'declined', 'expired', 'cancelled'].includes(s.status)) return
      const res = await battleStateAction(id)
      if (!alive.current) return
      if (res.ok) apply(res.data)
      const next = res.ok ? res.data : stRef.current
      if (!['finished', 'declined', 'expired', 'cancelled'].includes(next.status)) {
        t = window.setTimeout(tick, next.status === 'playing' ? BATTLE_POLL_MS : 1500)
      }
    }
    apply(initial)
    t = window.setTimeout(tick, 600)
    return () => {
      alive.current = false
      window.clearTimeout(t)
      timers.current.forEach((x) => {
        window.clearTimeout(x)
        window.clearInterval(x)
      })
      timers.current = []
      pond.current?.dispose()
      pond.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // the clock (and the 3, 2, 1 before the start)
  useEffect(() => {
    if (st.status !== 'playing' && st.status !== 'invited') return
    let lastTick = -1
    let started = false
    const iv = window.setInterval(() => {
      const now = Date.now()
      if (stRef.current.status === 'playing') {
        const c = Math.ceil((startAt.current - now) / 1000)
        setCount(Math.max(0, c))
        if (c > 0 && c <= 3 && c !== lastTick) {
          lastTick = c
          sound.current?.tick()
        }
        if (c <= 0 && !started) {
          started = true
          sound.current?.start()
          sound.current?.startAmbient()
        }
        const left = Math.max(0, (endsAt.current - now) / 1000)
        setTimeLeft(left)
      } else {
        setTimeLeft(Math.max(0, (endsAt.current - now) / 1000))
      }
      setStun(Math.max(0, Math.ceil((stunUntil.current - now) / 1000)))
    }, 100)
    const decoys = window.setInterval(() => spawnDecoy(), 650)
    return () => {
      window.clearInterval(iv)
      window.clearInterval(decoys)
    }
  }, [st.status, spawnDecoy])

  // the pond appears with the battle
  useEffect(() => {
    if (st.status !== 'playing' || pond.current || pondFailed.current || !pondHost.current) return
    let cancelled = false
    import('./pond-3d')
      .then(({ Pond3D }) => {
        if (cancelled || !pondHost.current) return
        try {
          pond.current = new Pond3D(pondHost.current, { onTap: (k, x, y) => onTapRef.current(k, x, y), onEscape: () => {} })
        } catch {
          pondFailed.current = true
          setError(L.noWebgl)
          return
        }
        showWord(stRef.current)
      })
      .catch(() => {
        pondFailed.current = true
        setError(L.noWebgl)
      })
    return () => {
      cancelled = true
    }
  }, [st.status, L.noWebgl, showWord])

  const onTap = useCallback(
    (key: string, x: number, y: number) => {
      const p = pond.current
      const s = stRef.current
      if (!p || s.status !== 'playing' || Date.now() < startAt.current) return
      if (Date.now() < stunUntil.current) return
      const w = wordRef.current
      if (key === correctKey.current && w) {
        const idx = curIdx.current
        caughtKeys.current.add(key)
        p.catchFish(key)
        sound.current?.catch(w.golden, 1)
        pop(x, y - 20, `+${kg(w.kg)} kg`, w.golden ? 'gold' : 'good')
        battleCatchAction(id, idx).then((res) => {
          if (!res.ok) return
          if (!res.data.got) flash(fill(L.tooLate, { name: res.data.opponent }), 'late')
          apply(res.data)
        })
      } else {
        stunUntil.current = Date.now() + BATTLE_STUN * 1000
        setStun(BATTLE_STUN)
        p.scareFish(key)
        sound.current?.wrong()
        pop(x, y - 20, '✗', 'bad')
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          pondBox.current?.animate(
            [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(0)' }],
            { duration: 300 },
          )
        }
        battleWrongAction(id).catch(() => {})
      }
    },
    [id, apply, L.tooLate],
  )
  const onTapRef = useRef(onTap)
  onTapRef.current = onTap

  const leave = async () => {
    if (st.status === 'playing' && !window.confirm(L.leaveConfirm)) return
    setBusy(true)
    const res = await battleQuitAction(id)
    setBusy(false)
    if (res.ok) {
      pond.current?.dispose()
      pond.current = null
      apply(res.data)
    } else setError(res.error)
  }

  const again = async () => {
    setBusy(true)
    setError(null)
    const res = await battleInviteAction(st.opponent, st.level)
    setBusy(false)
    if (res.ok) router.push(`/fishing/battle/${res.data}`)
    else setError(res.error)
  }

  const toggleSound = () => {
    const m = !muted
    setMuted(m)
    sound.current?.setMuted(m)
  }

  const levelName = st.level === 'ALL' ? L.allLevels : st.level
  const opp = (
    <span className="inline-flex items-center gap-1">
      {st.opponent_country && isCountryCode(st.opponent_country) && <Flag code={st.opponent_country} className="h-3 w-4 rounded-sm" />}
      {st.opponent}
    </span>
  )

  // ---------- the battle (full screen)
  if (st.status === 'playing') {
    const total = Math.max(st.my_kg + st.their_kg, 1)
    const urgent = timeLeft <= 10
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[#3b1d6e] via-[#11699c] to-[#0b4f7c] text-white" data-no-pull data-testid="battle-round">
        <div className="flex items-center gap-2 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button type="button" onClick={leave} disabled={busy} className="rounded-full bg-white/20 px-3 py-2 text-sm font-semibold backdrop-blur hover:bg-white/30" data-testid="battle-leave">
            ✕ {L.leave}
          </button>
          <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-white/20">
            <div className={`absolute inset-y-0 left-0 rounded-full ${urgent ? 'bg-[#ff6b6b]' : 'bg-[#ffd34d]'}`} style={{ width: `${(timeLeft / FISHING_SECONDS) * 100}%` }} />
          </div>
          <span className={`w-10 text-right font-mono text-lg font-bold ${urgent ? 'animate-pulse text-[#ffb3b3]' : ''}`} data-testid="battle-time">
            {Math.ceil(timeLeft)}
          </span>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={L.sound}
            aria-pressed={!muted}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg backdrop-blur hover:bg-white/30"
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </div>

        {/* the score: me vs my friend */}
        <div className="px-4 pb-2" data-testid="battle-score">
          <div className="flex items-end justify-between text-sm font-bold">
            <span data-testid="battle-my-kg">
              {L.you} · ⚖️ {kg(st.my_kg)} kg <span className="font-normal text-white/70">({fill(L.fishN, { n: st.my_fish })})</span>
            </span>
            <span className="text-right" data-testid="battle-their-kg">
              {opp} · {kg(st.their_kg)} kg
            </span>
          </div>
          <div className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-white/20">
            <div className="bg-[#7dffb6] transition-[width] duration-300" style={{ width: `${(st.my_kg / total) * 100}%` }} />
            <div className="ml-auto bg-[#ff9f6b] transition-[width] duration-300" style={{ width: `${(st.their_kg / total) * 100}%` }} />
          </div>
        </div>

        <div className="mx-auto w-full max-w-md px-4">
          <div className="relative rounded-3xl bg-white px-5 py-3 text-center text-ink shadow-xl ring-4 ring-white/30" data-testid="battle-word">
            <p className="px-8 text-[11px] font-bold uppercase tracking-wide text-ink/50">{L.tapReading}</p>
            <p key={word?.word ?? '-'} className="motion-safe:animate-pop font-heading text-5xl leading-tight" lang="ja">
              {count > 0 ? '…' : (word?.word ?? '…')}
            </p>
            {word && count <= 0 && (
              <span className="absolute right-3 top-3 rounded-full bg-indigo/10 px-2 py-0.5 text-xs font-black text-indigo">{word.level}</span>
            )}
          </div>
        </div>

        <div ref={pondBox} className="relative mt-2 flex-1">
          <div ref={pondHost} className="absolute inset-0 overflow-hidden" data-testid="battle-pond" />
          {/* a special event creature just for me (0034); the battle clock keeps running */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <SpeciesEncounter place="battle" round={id} active={st.status === 'playing'} lang={lang} />
          </div>
          {pops.map((p) => (
            <span
              key={p.id}
              className={`gz-pop pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap text-2xl font-black drop-shadow ${
                p.kind === 'bad' ? 'text-[#ff6b6b]' : p.kind === 'gold' ? 'text-[#ffd34d]' : 'text-[#7dffb6]'
              }`}
              style={{ left: p.x, top: p.y }}
            >
              {p.text}
            </span>
          ))}
          {banner && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-4" data-testid={banner.kind === 'them' ? 'battle-they-caught' : 'battle-too-late'}>
              <span className={`motion-safe:animate-pop rounded-full px-4 py-2 text-base font-bold backdrop-blur ${banner.kind === 'them' ? 'bg-[#ff9f6b]/80' : 'bg-black/60'}`} lang="ja">
                {banner.text}
              </span>
            </div>
          )}
          {stun > 0 && count <= 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center" data-testid="battle-stunned">
              <span className="rounded-full bg-[#ff6b6b]/90 px-4 py-2 text-base font-black shadow">{fill(L.stunned, { n: stun })}</span>
            </div>
          )}
          {count > 0 && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2" data-testid="battle-countdown">
              <span className="text-lg font-bold">{L.getReady}</span>
              <span key={count} className="motion-safe:animate-pop font-heading text-8xl font-black drop-shadow-lg">
                {count}
              </span>
            </div>
          )}
          {error && (
            <p className="absolute inset-x-4 bottom-4 z-30 rounded-xl bg-[#ff6b6b]/90 px-3 py-2 text-sm" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    )
  }

  // ---------- waiting for my friend to accept
  if (st.status === 'invited') {
    const left = Math.max(0, Math.ceil(st.expires_in))
    return (
      <section className="mx-auto max-w-md px-4 py-10" data-testid="battle-waiting">
        <div className="rounded-3xl bg-gradient-to-b from-[#3b1d6e] to-[#11699c] p-6 text-center text-white shadow-xl">
          <p className="text-5xl" aria-hidden>
            ⚔️
          </p>
          <h1 className="mt-2 font-heading text-2xl">{L.title}</h1>
          <p className="mt-1 text-sm text-white/80">
            {L.level}: {levelName}
          </p>
          <p className="mt-4 text-lg font-bold">{fill(L.waiting, { name: st.opponent })}</p>
          <p className="mt-1 text-sm text-white/80 motion-safe:animate-pulse" data-testid="battle-waiting-left">
            {fill(L.waitingLeft, { n: left })}
          </p>
          <button type="button" onClick={leave} disabled={busy} className="mt-5 w-full rounded-2xl bg-white/15 py-3 font-bold hover:bg-white/25" data-testid="battle-cancel">
            {L.cancel}
          </button>
        </div>
      </section>
    )
  }

  // ---------- results
  if (st.status === 'finished') {
    const r = st.result
    const head = r === 'win' ? L.win : r === 'draw' ? L.draw : fill(L.loss, { name: st.opponent })
    const note = st.forfeit ? (r === 'win' ? fill(L.forfeitWin, { name: st.opponent }) : L.forfeitLoss) : null
    return (
      <section className="mx-auto max-w-md px-4 py-6" data-testid="battle-results" data-result={r ?? ''}>
        <div className="overflow-hidden rounded-3xl bg-gradient-to-b from-[#3b1d6e] to-[#11699c] p-5 text-center text-white shadow-xl">
          <p className="text-sm font-bold uppercase tracking-wide text-white/70">{L.timeUp}</p>
          <p className="motion-safe:animate-pop mt-1 font-heading text-4xl font-black" data-testid="battle-result">
            {r === 'win' ? '🏆 ' : r === 'draw' ? '🤝 ' : ''}
            {head}
          </p>
          {note && (
            <p className="mt-1 text-sm text-white/80" data-testid="battle-forfeit">
              {note}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className={`rounded-2xl p-3 ${r === 'win' ? 'bg-[#ffd34d]/25 ring-2 ring-[#ffd34d]' : 'bg-white/10'}`}>
              <p className="text-xs text-white/70">
                {L.you} ({me})
              </p>
              <p className="font-heading text-3xl" data-testid="battle-res-my-kg">
                {kg(st.my_kg)} <span className="text-base">kg</span>
              </p>
              <p className="text-xs text-white/70">{fill(L.fishN, { n: st.my_fish })}</p>
            </div>
            <div className={`rounded-2xl p-3 ${r === 'loss' ? 'bg-[#ffd34d]/25 ring-2 ring-[#ffd34d]' : 'bg-white/10'}`}>
              <p className="text-xs text-white/70">{opp}</p>
              <p className="font-heading text-3xl" data-testid="battle-res-their-kg">
                {kg(st.their_kg)} <span className="text-base">kg</span>
              </p>
              <p className="text-xs text-white/70">{fill(L.fishN, { n: st.their_fish })}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-white/75">{fill(L.balance, { n: st.balance })}</p>
          {error && (
            <p className="mt-3 rounded-xl bg-[#ff6b6b]/25 px-3 py-2 text-sm" role="alert" data-testid="battle-error">
              {error}
            </p>
          )}
          <div className="mt-5 flex gap-3">
            <Link href="/fishing" className="flex-1 rounded-2xl bg-white/15 py-3 font-bold hover:bg-white/25" data-testid="battle-back">
              {L.back}
            </Link>
            <button
              type="button"
              onClick={again}
              disabled={busy}
              className="flex-[2] rounded-2xl bg-gradient-to-r from-[#ffb02e] to-[#ff6b3d] py-3 text-lg font-black shadow-lg hover:brightness-105 active:scale-95 disabled:opacity-50"
              data-testid="battle-again"
            >
              ⚔️ {L.again}
            </button>
          </div>
        </div>
      </section>
    )
  }

  // ---------- declined / expired / cancelled
  const msg = st.status === 'declined' ? L.declined : st.status === 'expired' ? L.expired : L.cancelled
  return (
    <section className="mx-auto max-w-md px-4 py-10" data-testid="battle-ended" data-status={st.status}>
      <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-sand">
        <p className="text-4xl" aria-hidden>
          🎣
        </p>
        <p className="mt-2 text-lg font-bold text-ink">{fill(msg, { name: st.opponent })}</p>
        {error && (
          <p className="mt-3 rounded-xl bg-incorrect/10 px-3 py-2 text-sm text-incorrect" role="alert" data-testid="battle-error">
            {error}
          </p>
        )}
        <div className="mt-5 flex gap-3">
          <Link href="/fishing" className="flex-1 rounded-2xl bg-sand/60 py-3 font-bold text-ink hover:bg-sand" data-testid="battle-back">
            {L.back}
          </Link>
          {st.inviter && (
            <button type="button" onClick={again} disabled={busy} className="flex-1 rounded-2xl bg-indigo py-3 font-bold text-white hover:brightness-110 disabled:opacity-50" data-testid="battle-again">
              {L.inviteAgain}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

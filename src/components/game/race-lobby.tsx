'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { createGameClient } from '@/lib/supabase/client'
import { RaceNet, type RaceState } from '@/game/race'
import { loadSettings } from '@/game/settings'
import { raceBase } from '@/game/constants'

export type RaceText = {
  title: string
  help: string
  make: string
  join: string
  codePh: string
  code: string
  share: string
  waiting: string
  start: string
  leave: string
  hostStarts: string
  host: string
  you: string
  close: string
  errNotFound: string
  errFull: string
  errStarted: string
  errNet: string
  freeze: string
  freezeHelp: string
  on: string
  off: string
}

const ICON: Record<string, string> = { explorer: '🧭', ninja: '🥷', robot: '🤖', fox: '🦊' }

/**
 * 👥 Multiplayer race lobby (migration 0048): make a room or join with a
 * 4-letter code, see who is in, the host starts. Then the game takes over.
 */
export function RaceLobby({
  text,
  onBegin,
  onClose,
  onSeed,
}: {
  text: RaceText
  onBegin: (net: RaceNet) => void
  onClose: () => void
  /** the room's seed: the game builds the room's map while everyone waits */
  onSeed?: (seed: number) => void
}) {
  const sb = useMemo(() => createGameClient(), [])
  const [net, setNet] = useState<RaceNet | null>(null)
  const [st, setSt] = useState<RaceState | null>(null)
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const begun = useRef(false)

  const errText = (e?: string) =>
    e === 'room_not_found' ? text.errNotFound : e === 'room_full' ? text.errFull : e === 'room_started' ? text.errStarted : text.errNet

  async function enter(make: boolean) {
    if (busy) return
    setBusy(true)
    setErr('')
    // the race database knows 4 heroes: send the closest one (the real one goes with the moves)
    const hero = raceBase(loadSettings().hero)
    const r = make ? await RaceNet.create(sb, hero) : await RaceNet.join(sb, code, hero)
    setBusy(false)
    if (!r.ok) return setErr(errText(r.error))
    const n = new RaceNet(sb, r.room)
    n.onState = setSt
    n.poll(1000)
    setNet(n)
  }

  // in a room: every racer gets the same map (built from the room's seed)
  const roomSeed = st?.seed
  useEffect(() => {
    if (roomSeed !== undefined) onSeed?.(roomSeed)
  }, [roomSeed, onSeed])

  // the host pressed Start: hand the room to the game
  useEffect(() => {
    if (net && st?.status === 'playing' && !begun.current) {
      begun.current = true
      net.onState = undefined
      onBegin(net)
    }
  }, [net, st, onBegin])

  // closing the page while waiting: stop reading the room
  useEffect(() => () => {
    if (!begun.current) net?.stop()
  }, [net])

  async function leave() {
    await net?.leave()
    setNet(null)
    setSt(null)
  }

  async function start() {
    if (!net || busy) return
    setBusy(true)
    const r = await net.start()
    setBusy(false)
    if (!r.ok) setErr(errText(r.error))
  }

  async function toggleFreeze() {
    if (!net || busy || !st) return
    setBusy(true)
    const r = await net.setFreeze(!st.freeze)
    setBusy(false)
    if (!r.ok) setErr(errText(r.error))
  }

  const me = st?.players.find((p) => p.slot === st.me)
  const isHost = !!st && st.host === st.me
  const active = st?.players.filter((p) => !p.left) ?? []

  return (
    <div className="absolute inset-0 z-10 flex items-start justify-center overflow-y-auto bg-black/50 p-3 pt-14 sm:items-center sm:pt-3" data-testid="race-lobby">
      <div className="relative w-full max-w-md rounded-2xl border-4 border-[#1c7ed6] bg-[#f1f8ff] p-4 text-[#13294b] shadow-xl">
        <button
          type="button"
          onClick={() => (net ? leave() : onClose())}
          className="absolute right-3 top-2 text-2xl font-bold text-[#13294b]/70"
          aria-label={text.close}
          data-testid="race-close"
        >
          ✕
        </button>
        <h2 className="text-center font-heading text-xl font-bold">👥 {text.title}</h2>
        {!net ? (
          <>
            <p className="mt-1 text-center text-xs leading-snug text-[#33507a]">{text.help}</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => enter(true)}
              className="mt-4 w-full rounded-xl bg-[#1c7ed6] py-3 text-lg font-bold text-white disabled:opacity-50"
              data-testid="race-make"
            >
              ＋ {text.make}
            </button>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                enter(false)
              }}
            >
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))
                  setErr('')
                }}
                placeholder={text.codePh}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="w-0 flex-1 rounded-xl border-2 border-[#1c7ed6] bg-white px-3 py-2 text-center text-xl font-bold tracking-[0.3em] outline-none"
                style={{ fontSize: 20 }}
                data-testid="race-code-input"
              />
              <button
                type="submit"
                disabled={busy || code.length !== 4}
                className="rounded-xl bg-[#f76707] px-5 py-2 font-bold text-white disabled:opacity-50"
                data-testid="race-join"
              >
                {text.join}
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="mt-2 text-center text-xs text-[#33507a]">{text.code}</p>
            <p className="text-center font-mono text-4xl font-bold tracking-[0.3em]" data-testid="race-code">
              {st?.code ?? '····'}
            </p>
            <p className="text-center text-xs text-[#33507a]">{text.share}</p>
            <ul className="mt-3 space-y-1" data-testid="race-players">
              {active.map((p) => (
                <li key={p.slot} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 font-bold">
                  <span className="text-xl">{ICON[p.hero]}</span>
                  <span className="flex-1 truncate">{p.name}</span>
                  {p.slot === st?.host && <span className="rounded bg-[#ffd43b] px-2 text-xs">{text.host}</span>}
                  {p.slot === me?.slot && <span className="rounded bg-[#d0ebff] px-2 text-xs">{text.you}</span>}
                </li>
              ))}
            </ul>
            {st?.freeze !== undefined && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-white px-3 py-2" data-testid="race-freeze">
                <div className="flex-1">
                  <p className="font-bold">❄️ {text.freeze}</p>
                  <p className="text-xs leading-snug text-[#33507a]">{text.freezeHelp}</p>
                </div>
                {isHost ? (
                  <button
                    type="button"
                    onClick={toggleFreeze}
                    disabled={busy}
                    aria-pressed={st.freeze}
                    className={`min-w-16 rounded-full px-4 py-1.5 font-bold text-white disabled:opacity-50 ${st.freeze ? 'bg-[#1c7ed6]' : 'bg-[#adb5bd]'}`}
                    data-testid="race-freeze-toggle"
                  >
                    {st.freeze ? text.on : text.off}
                  </button>
                ) : (
                  <span className={`rounded-full px-3 py-1 text-sm font-bold ${st.freeze ? 'bg-[#d0ebff]' : 'bg-[#e9ecef]'}`} data-testid="race-freeze-state">
                    {st.freeze ? text.on : text.off}
                  </span>
                )}
              </div>
            )}
            <p className="mt-2 text-center text-sm text-[#33507a]">{text.waiting}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={leave} className="flex-1 rounded-xl bg-[#dee2e6] py-2 font-bold" data-testid="race-leave">
                {text.leave}
              </button>
              {isHost ? (
                <button
                  type="button"
                  onClick={start}
                  disabled={busy || active.length < 2}
                  className="flex-1 rounded-xl bg-[#2f9e44] py-2 font-bold text-white disabled:opacity-50"
                  data-testid="race-start"
                >
                  ▶ {text.start}
                </button>
              ) : (
                <p className="flex-1 self-center text-center text-xs text-[#33507a]">{text.hostStarts}</p>
              )}
            </div>
          </>
        )}
        {err && (
          <p className="mt-2 text-center text-sm font-bold text-red-600" data-testid="race-error">
            {err}
          </p>
        )}
      </div>
    </div>
  )
}

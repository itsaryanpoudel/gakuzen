'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { GameLabels } from '@/game/constants'
import { clearGameSaveAction, saveGameAction, setHeroNameAction } from '@/app/game/actions'
import { localSaveKey, readSave, type GameSave } from '@/game/save'
import type { GameControl } from '@/game/start'
import { RaceLobby, type RaceText } from './race-lobby'
import { mapSeedFor } from '@/game/world/seeds'

/** a random one of the checked maps */
const randomMap = () => mapSeedFor(Math.floor(Math.random() * 1e9))

type NameText = { title: string; help: string; placeholder: string; save: string; cancel: string }

/**
 * Game World (Phaser 3). Fills the screen above the site; Phaser is loaded
 * only in the browser (dynamic import) and destroyed when you leave.
 */
export function GameWorld({
  name,
  color,
  labels,
  lang,
  back,
  quitText,
  menuText,
  loading,
  heroName,
  namesReady,
  nameText,
  raceText,
  saves,
  saved,
  saveKey,
}: {
  name: string
  color: string
  labels: GameLabels
  lang: 'en' | 'ja' | 'ne'
  back: string
  quitText: { title: string; help: string; no: string; yes: string }
  /** during a game the top button is ← Menu: back to the start menu */
  menuText: { back: string; title: string; help: string; yes: string }
  loading: string
  heroName: string | null
  namesReady: boolean
  nameText: NameText
  /** null = the race SQL (0048) is not run yet: Multiplayer stays "coming soon" */
  raceText: RaceText | null
  /** 💾 the save SQL (0054) is run: saves also go to the account (else only this device) */
  saves: boolean
  /** 💾 the account's saved solo game (null = none) */
  saved: GameSave | null
  /** 💾 whose copy on this device */
  saveKey: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const router = useRouter()
  // "Name your hero" box: opened by the game, closed with the saved name ('' = cancelled)
  const [ask, setAsk] = useState<{ done: (name: string) => void } | null>(null)
  const [draft, setDraft] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const current = useRef(heroName)
  const ctl = useRef<GameControl | null>(null)
  const [raceOpen, setRaceOpen] = useState(false)
  const raceOn = !!raceText
  // "Quit the game?" box for the Home button (on the start menu), or
  // "Back to the menu?" while a game is being played
  const [quit, setQuit] = useState(false)
  const [playing, setPlaying] = useState(false)
  // bumping this rebuilds the game from the start menu
  const [run, setRun] = useState(0)
  // phones held upright: the game is drawn already turned sideways (like
  // other phone games), so the player just turns the phone and plays
  const [turned, setTurned] = useState<{ w: number; h: number } | null>(null)
  useEffect(() => {
    const mq = window.matchMedia('(orientation: portrait) and (max-width: 767px)')
    const update = () => setTurned(mq.matches ? { w: window.innerWidth, h: window.innerHeight } : null)
    update()
    mq.addEventListener('change', update)
    window.addEventListener('resize', update)
    return () => {
      mq.removeEventListener('change', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  // 💾 the saved solo game: the account's copy, or this device's when it is
  // newer (closed before the last save reached the server)
  const stored = useRef<GameSave | null | undefined>(undefined)
  if (stored.current === undefined) {
    let mine: GameSave | null = null
    try {
      if (typeof window !== 'undefined') mine = readSave(JSON.parse(localStorage.getItem(localSaveKey(saveKey)) ?? 'null'))
    } catch {
      mine = null
    }
    // (with the SQL run, no account save = "New game" was chosen somewhere: forget this device's copy)
    stored.current = mine && (saves ? !!saved && mine.at > saved.at : true) ? mine : saved
  }
  const sending = useRef<{ timer: number; busy: boolean; next: GameSave | null }>({ timer: 0, busy: false, next: null })
  /** send the newest save to the account (one at a time) */
  const sendNow = useCallback(() => {
    const q = sending.current
    window.clearTimeout(q.timer)
    q.timer = 0
    if (!saves || q.busy || !q.next) return
    const data = q.next
    q.next = null
    q.busy = true
    saveGameAction(data)
      .catch(() => ({ ok: false }))
      .then(() => {
        q.busy = false
        if (q.next) sendNow()
      })
  }, [saves])
  const onSave = useCallback(
    (s: GameSave) => {
      stored.current = s
      try {
        localStorage.setItem(localSaveKey(saveKey), JSON.stringify(s))
      } catch {
        // private mode: only the account copy
      }
      const q = sending.current
      q.next = s
      // at most one send every 5 seconds
      if (!q.timer && !q.busy) q.timer = window.setTimeout(sendNow, 5000)
    },
    [saveKey, sendNow],
  )
  const clearSave = useCallback(() => {
    stored.current = null
    const q = sending.current
    window.clearTimeout(q.timer)
    q.timer = 0
    q.next = null
    try {
      localStorage.removeItem(localSaveKey(saveKey))
    } catch {
      // nothing to remove
    }
    if (saves) clearGameSaveAction().catch(() => null)
  }, [saveKey, saves])
  // closing the tab, switching apps or locking the phone: save at once
  useEffect(() => {
    const now = () => {
      ctl.current?.save()
      sendNow()
    }
    const hidden = () => document.visibilityState === 'hidden' && now()
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('pagehide', now)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('pagehide', now)
      now()
    }
  }, [sendNow])
  // the map: a new random one every game (or the saved game's); in a race, the room's map
  const [seed, setSeed] = useState(() => stored.current?.seed ?? randomMap())
  const raceOpenRef = useRef(false)
  raceOpenRef.current = raceOpen
  function toMenu() {
    ctl.current?.save()
    setQuit(false)
    setPlaying(false)
    setReady(false)
    setSeed(stored.current?.seed ?? randomMap())
    setRun((n) => n + 1)
  }
  /** joined a race room: build the room's map now (under the lobby), so it is ready at Start */
  const roomMap = useCallback((roomSeed: number) => {
    const m = mapSeedFor(roomSeed)
    setSeed((old) => {
      if (old !== m) setReady(false)
      return m
    })
  }, [])
  function askQuit() {
    if (quit) return
    ctl.current?.pause(true)
    setQuit(true)
  }
  function stay() {
    setQuit(false)
    ctl.current?.pause(false)
  }

  useEffect(() => {
    let game: GameControl | null = null
    let cancelled = false
    import('@/game/start').then(({ startGame }) => {
      if (cancelled || !box.current) return
      game = ctl.current = startGame(box.current, {
        name,
        heroName: current.current,
        askName: namesReady
          ? (done) => {
              setDraft(current.current ?? '')
              setErr('')
              setAsk({ done })
            }
          : undefined,
        openRace: raceOn
          ? () => {
              ctl.current?.pause(true)
              setRaceOpen(true)
            }
          : undefined,
        color,
        labels,
        lang,
        seed,
        exit: () => router.push('/dashboard'),
        onPlay: () => setPlaying(true),
        // 💾 ▶ Continue is offered only on the saved game's own map
        save: stored.current && stored.current.seed === seed ? stored.current : null,
        onSave,
        clearSave,
      })
      // rebuilt while the race lobby is open: keep this game paused under it too
      if (raceOpenRef.current) game.pause(true)
      setReady(true)
    })
    // no page scrolling, rubber-band bounce or pull-to-refresh while the game
    // is open (only here: every other page keeps pull-to-refresh)
    const roots = [document.documentElement, document.body]
    const prev = roots.map((el) => [el.style.overflow, el.style.overscrollBehavior])
    for (const el of roots) {
      el.style.overflow = 'hidden'
      el.style.overscrollBehavior = 'none'
    }
    return () => {
      cancelled = true
      game?.save()
      game?.stop()
      ctl.current = null
      roots.forEach((el, i) => {
        el.style.overflow = prev[i][0]
        el.style.overscrollBehavior = prev[i][1]
      })
    }
  }, [name, color, labels, lang, namesReady, raceOn, run, seed, onSave, clearSave])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!ask || busy) return
    setBusy(true)
    const r = await setHeroNameAction(draft.trim())
    setBusy(false)
    if (!r.ok) return setErr(r.message)
    current.current = r.name
    ask.done(r.name)
    setAsk(null)
  }

  function cancel() {
    ask?.done('')
    setAsk(null)
  }

  return (
    <div
      className="fixed inset-0 z-[70] select-none bg-[#8fd3ff]"
      style={
        turned
          ? // turned a quarter clockwise around its top-left corner, placed at the right edge
            { touchAction: 'none', inset: 'auto', top: 0, left: turned.w, width: turned.h, height: turned.w, transform: 'rotate(90deg)', transformOrigin: 'top left' }
          : { touchAction: 'none' }
      }
      data-testid="game-world"
      data-turned={turned ? '1' : '0'}
      // no "pull down to reload" here: on an upright phone the game is turned
      // sideways, so pushing the joystick looks like a pull-down
      data-no-pull
    >
      <div ref={box} className="absolute inset-0" data-turned={turned ? '1' : '0'} />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center font-heading text-xl text-white drop-shadow">{loading}</div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2">
        <button
          type="button"
          onClick={askQuit}
          className="pointer-events-auto rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-ink shadow"
          data-testid="game-back"
        >
          ← {playing ? menuText.back : back}
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="Gakuzen" className="h-8 w-auto drop-shadow" onError={(e) => (e.currentTarget.style.display = 'none')} />
        <span className="w-20" />
      </div>
      {raceOpen && raceText && (
        <RaceLobby
          text={raceText}
          onSeed={roomMap}
          onClose={() => {
            setRaceOpen(false)
            ctl.current?.pause(false)
          }}
          onBegin={(net) => {
            setRaceOpen(false)
            ctl.current?.pause(false)
            ctl.current?.startRace(net)
          }}
        />
      )}
      {quit && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/50 p-3" data-testid="game-quit">
          <div className="w-full max-w-sm rounded-2xl border-4 border-[#8a5a2b] bg-[#fff8e7] p-4 text-center text-[#3b1f0b] shadow-xl">
            <h2 className="font-heading text-xl font-bold">{playing ? `🏯 ${menuText.title}` : `🚪 ${quitText.title}`}</h2>
            <p className="mt-1 text-sm leading-snug text-[#6b4a2b]">{playing ? menuText.help : quitText.help}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={stay} autoFocus className="flex-1 rounded-xl bg-[#2f9e44] py-2 font-bold text-white" data-testid="game-quit-no">
                {quitText.no}
              </button>
              <button
                type="button"
                onClick={() => (playing ? toMenu() : router.push('/dashboard'))}
                className="flex-1 rounded-xl bg-[#ead9b8] py-2 font-bold"
                data-testid="game-quit-yes"
              >
                {playing ? menuText.yes : quitText.yes}
              </button>
            </div>
          </div>
        </div>
      )}
      {ask && (
        <div className="absolute inset-0 z-10 flex items-start justify-center overflow-y-auto bg-black/50 p-3 pt-14 sm:items-center sm:pt-3" data-testid="hero-name">
          <form onSubmit={save} className="w-full max-w-sm rounded-2xl border-4 border-[#8a5a2b] bg-[#fff8e7] p-4 text-[#3b1f0b] shadow-xl">
            <h2 className="text-center font-heading text-xl font-bold">✏️ {nameText.title}</h2>
            <p className="mt-1 text-center text-xs leading-snug text-[#6b4a2b]">{nameText.help}</p>
            <input
              autoFocus
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                setErr('')
              }}
              maxLength={12}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={nameText.placeholder}
              className="mt-3 w-full rounded-xl border-2 border-[#8a5a2b] bg-white px-3 py-2 text-center text-lg font-bold outline-none focus:border-[#f76707]"
              style={{ fontSize: 18 }}
              data-testid="hero-name-input"
            />
            {err && (
              <p className="mt-2 text-center text-sm font-bold text-red-600" data-testid="hero-name-error">
                {err}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={cancel} className="flex-1 rounded-xl bg-[#ead9b8] py-2 font-bold" data-testid="hero-name-cancel">
                {nameText.cancel}
              </button>
              <button
                type="submit"
                disabled={busy || draft.trim().length < 2}
                className="flex-1 rounded-xl bg-[#f76707] py-2 font-bold text-white disabled:opacity-50"
                data-testid="hero-name-save"
              >
                {busy ? '…' : nameText.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

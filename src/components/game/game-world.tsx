'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { GameLabels } from '@/game/constants'
import { setHeroNameAction } from '@/app/game/actions'
import type { GameControl } from '@/game/start'
import { RaceLobby, type RaceText } from './race-lobby'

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
  rotate,
  heroName,
  namesReady,
  nameText,
  raceText,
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
  rotate: string
  heroName: string | null
  namesReady: boolean
  nameText: NameText
  /** null = the race SQL (0048) is not run yet: Multiplayer stays "coming soon" */
  raceText: RaceText | null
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
  function toMenu() {
    setQuit(false)
    setPlaying(false)
    setReady(false)
    setRun((n) => n + 1)
  }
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
        seed: 7,
        exit: () => router.push('/dashboard'),
        onPlay: () => setPlaying(true),
      })
      setReady(true)
    })
    // no page scrolling / pull-to-refresh while playing
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      cancelled = true
      game?.stop()
      ctl.current = null
      html.style.overflow = prev
    }
  }, [name, color, labels, lang, namesReady, raceOn, run])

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
    <div className="fixed inset-0 z-[70] select-none bg-[#8fd3ff]" style={{ touchAction: 'none' }} data-testid="game-world">
      <div ref={box} className="absolute inset-0" />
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
      {/* phones held upright: ask to turn sideways */}
      <div className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-ink/80 p-6 text-center text-lg font-bold text-white portrait:max-md:flex">
        📱↻ {rotate}
      </div>
    </div>
  )
}

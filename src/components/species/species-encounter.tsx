'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { speciesAnswerAction, speciesRollAction, speciesTapAction } from '@/app/actions/species'
import { makeT, type Lang } from '@/lib/i18n'
import { RARITY_STYLE, speciesName, type SpeciesAnswer, type SpeciesQuestion, type SpeciesSpawn } from '@/lib/species'
import { SpeciesArt } from './species-art'
import { SpeciesCongrats } from './species-congrats'

const CROSS_MS = 6500
const LOW = new Set(['crab', 'shell'])

/**
 * A special event creature in Kanji Fishing (migration 0034).
 * Asks once per round whether one comes; it swims sideways across the pond
 * at a random moment. Tapping it asks a bonus kanji question (10 s): in a
 * solo round the clock pauses (onPause), in a battle it keeps running.
 * A right answer catches it (big "Congratulations!" popup).
 */
export function SpeciesEncounter({
  place, round, active, lang, onPause, onBusy,
}: {
  place: 'solo' | 'battle'
  /** the round or battle id (null = no round) */
  round: string | null
  /** true while the round is being played */
  active: boolean
  lang: Lang
  /** solo rounds: pause / resume the clock and the pond */
  onPause?: (paused: boolean) => void
  /** a question or popup is open (e.g. stop ending the round meanwhile) */
  onBusy?: (busy: boolean) => void
}) {
  const t = makeT(lang)
  const [spawn, setSpawn] = useState<SpeciesSpawn | null>(null)
  const [show, setShow] = useState<{ dir: 1 | -1; top: number } | null>(null)
  const [q, setQ] = useState<SpeciesQuestion | null>(null)
  const [left, setLeft] = useState(10)
  const [sending, setSending] = useState(false)
  const [miss, setMiss] = useState<SpeciesAnswer | null>(null)
  const [won, setWon] = useState<SpeciesAnswer | null>(null)
  const rolled = useRef<string | null>(null)
  const timers = useRef<number[]>([])
  const answered = useRef(false)

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])

  // once per round: does a creature come?
  useEffect(() => {
    if (!round || !active || rolled.current === round) return
    rolled.current = round
    setSpawn(null)
    setShow(null)
    speciesRollAction(place, round).then((r) => {
      if (!r.ok || !r.data.spawn) return
      const sp = r.data.spawn
      setSpawn(sp)
      later(() => {
        const low = LOW.has(sp.species.kind)
        setShow({ dir: Math.random() < 0.5 ? 1 : -1, top: low ? 72 + Math.random() * 8 : 30 + Math.random() * 30 })
        // not tapped: it swims away
        later(() => setShow((s) => (s && !answered.current ? null : s)), CROSS_MS)
      }, Math.max(2, sp.at) * 1000)
    })
  }, [round, active, place])

  // the round ended before it came: forget it
  useEffect(() => {
    if (!active && !q && !won && !miss) setShow(null)
  }, [active, q, won, miss])

  const finish = useCallback(() => {
    onPause?.(false)
    onBusy?.(false)
  }, [onPause, onBusy])

  const answer = useCallback(
    async (choice: string) => {
      if (!spawn || answered.current) return
      answered.current = true
      setSending(true)
      const r = await speciesAnswerAction(spawn.id, choice)
      setSending(false)
      setQ(null)
      if (r.ok && r.data.caught) setWon(r.data)
      else {
        setMiss(r.ok ? r.data : { caught: false, species: spawn.species })
        later(() => {
          setMiss(null)
          finish()
        }, 2200)
      }
    },
    [spawn, finish],
  )

  // 10-second countdown for the bonus question
  useEffect(() => {
    if (!q) return
    const end = performance.now() + q.seconds * 1000
    const id = window.setInterval(() => {
      const l = Math.max(0, (end - performance.now()) / 1000)
      setLeft(l)
      if (l <= 0) {
        window.clearInterval(id)
        answer('')
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [q, answer])

  const tap = async () => {
    if (!spawn || q || sending || answered.current === true) return
    setShow(null)
    onPause?.(true)
    onBusy?.(true)
    setSending(true)
    const r = await speciesTapAction(spawn.id)
    setSending(false)
    if (!r.ok) {
      finish()
      return
    }
    answered.current = false
    setLeft(r.data.seconds)
    setQ(r.data)
  }

  const name = spawn ? speciesName(spawn.species, lang) : ''
  return (
    <>
      {show && spawn && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation()
            tap()
          }}
          className="sp-cross pointer-events-auto absolute z-20 -translate-y-1/2 touch-none"
          style={{ top: `${show.top}%`, animationDuration: `${CROSS_MS}ms`, animationDirection: show.dir === 1 ? 'normal' : 'reverse' }}
          aria-label={`${name} — ${t('sp.tap')}`}
          data-testid="sp-creature"
          data-species={spawn.species.id}
        >
          <span className={`sp-bubble mb-1 block rounded-full px-2 py-0.5 text-xs font-black shadow ${RARITY_STYLE[spawn.species.rarity].badge}`}>
            ✨ {t('sp.tap')}
          </span>
          <SpeciesArt s={spawn.species} flip={show.dir === 1} className="h-20 w-20 sm:h-24 sm:w-24" />
        </button>
      )}

      {q && spawn && (
        <div className="pointer-events-auto fixed inset-0 z-[65] flex items-center justify-center bg-[#04182b]/55 px-4" role="dialog" aria-modal data-testid="sp-question">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 text-center text-ink shadow-2xl">
            <div className="mx-auto -mt-14 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-b from-[#eaf7ff] to-[#bfe4fa] ring-4 ring-white">
              <SpeciesArt s={spawn.species} className="h-20 w-20" />
            </div>
            <p className="mt-2 font-heading text-xl font-black text-indigo">{t('sp.qTitle')}</p>
            <p className="text-sm text-ink/70">{t('sp.qSub', { name })}</p>
            <p className="mt-1 text-xs font-semibold text-ink/50">{place === 'solo' ? t('sp.paused') : t('sp.battleRuns')}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand/60">
              <div className={`h-full rounded-full transition-[width] duration-100 ${left <= 3 ? 'bg-incorrect' : 'bg-indigo'}`} style={{ width: `${(left / q.seconds) * 100}%` }} />
            </div>
            <p className="mt-1 text-xs tabular-nums text-ink/50" data-testid="sp-q-time">
              {Math.ceil(left)}
            </p>
            <p className="mt-2 text-5xl font-bold" data-testid="sp-q-word">
              {q.word}
            </p>
            <p className="mt-1 text-xs text-ink/50">
              {t('sp.qRead')} · {q.level}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {q.choices.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={sending}
                  onClick={() => answer(c)}
                  className="rounded-2xl bg-indigo/10 px-3 py-3 text-lg font-bold text-indigo transition hover:bg-indigo/20 active:scale-95 disabled:opacity-50"
                  data-testid="sp-choice"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {miss && (
        <div className="pointer-events-none fixed inset-x-0 top-1/3 z-[65] flex justify-center px-4" role="status" data-testid="sp-miss">
          <div className="sp-fade rounded-3xl bg-[#04182b]/80 px-6 py-4 text-center text-white shadow-xl">
            <p className="text-lg font-black">{miss.late ? t('sp.tooLate') : miss.gone ? t('sp.gone') : t('sp.gotAway')}</p>
            {miss.answer && <p className="mt-1 text-sm text-white/85">{t('sp.answerWas', { answer: miss.answer })}</p>}
          </div>
        </div>
      )}

      {won && (
        <SpeciesCongrats
          a={won}
          lang={lang}
          onClose={() => {
            setWon(null)
            finish()
          }}
        />
      )}
    </>
  )
}

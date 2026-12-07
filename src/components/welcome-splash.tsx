'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'

// Petals that fly out from the middle: [x, y, turn] (distance in px, rotation in degrees).
const PETALS: [number, number, number][] = [
  [-170, -120, -160], [150, -140, 140], [-210, 30, 200], [200, 50, -180], [-120, 150, 120],
  [110, 170, -140], [-40, -190, 90], [30, 200, -100], [-240, -60, 240], [240, -40, -220],
  [-80, -150, 60], [170, 110, 160],
]
const WORD = 'Gakuzen'

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * "Welcome to Gakuzen": a full-screen animation of under 2 seconds, played
 * on the dashboard at most once every 3 hours (see Celebrations). The logo spins
 * in with rings, petals burst out, the letters drop in one by one and a
 * shine passes over the word, then everything fades away. A tap (or Skip)
 * ends it at once. With "reduce motion" on, it simply fades in and out.
 */
export function WelcomeSplash({
  top,
  line,
  skip,
  latin,
  onDone,
}: {
  /** "Welcome to" in the visitor's language */
  top: string
  /** a short friendly line under the name */
  line: string
  skip: string
  /** true for English: the top line is spaced out in capitals. Wide letter
   * spacing breaks Nepali script (and looks odd in Japanese), so it is only
   * used for English. */
  latin: boolean
  onDone: () => void
}) {
  const [leaving, setLeaving] = useState(false)
  const done = useRef(false)
  const finish = useRef(onDone)
  finish.current = onDone

  const end = useCallback(() => {
    if (done.current) return
    done.current = true
    finish.current()
  }, [])

  useEffect(() => {
    const calm = reducedMotion()
    const fade = window.setTimeout(() => setLeaving(true), calm ? 1100 : 1550)
    const stop = window.setTimeout(end, calm ? 1450 : 1950)
    return () => {
      window.clearTimeout(fade)
      window.clearTimeout(stop)
    }
  }, [end])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${top} ${WORD}`.trim()}
      onClick={end}
      className={`fixed inset-0 z-[70] flex cursor-pointer select-none items-center justify-center overflow-hidden bg-gradient-to-br from-navy via-indigo to-grape transition-all duration-[400ms] ease-in ${
        leaving ? 'scale-110 opacity-0' : 'animate-fade-in opacity-100'
      }`}
      data-testid="welcome-splash"
    >
      {/* soft lights */}
      <span className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-sky/30 blur-3xl" aria-hidden />
      <span className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-coral/30 blur-3xl" aria-hidden />

      <div className="relative flex flex-col items-center px-6 text-center text-white">
        {/* rings + petals start behind the logo */}
        <div className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
          {[0, 250, 500].map((d) => (
            <span
              key={d}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/60 opacity-0 motion-safe:animate-welcome-ring"
              style={{ animationDelay: `${150 + d}ms` }}
              aria-hidden
            />
          ))}
          {PETALS.map(([dx, dy, rot], i) => (
            <span
              key={i}
              className="pointer-events-none absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 text-xl opacity-0 motion-safe:animate-welcome-petal"
              style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--rot': `${rot}deg`, animationDelay: `${250 + (i % 4) * 40}ms` } as CSSProperties}
              aria-hidden
            >
              🌸
            </span>
          ))}
          <span className="absolute inset-1 rounded-full bg-white shadow-2xl shadow-black/30 motion-safe:animate-welcome-logo" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mark.png" alt="" className="relative h-16 w-16 object-contain motion-safe:animate-welcome-logo sm:h-20 sm:w-20" />
        </div>

        <p
          className={`mt-6 font-bold text-white/80 motion-safe:animate-welcome-up ${
            latin ? 'text-sm uppercase tracking-[0.35em] sm:text-base' : 'text-base sm:text-lg'
          }`}
          style={{ animationDelay: '300ms' }}
          data-testid="welcome-top"
        >
          {top}
        </p>
        <p className="relative mt-1 overflow-hidden px-2 font-heading text-6xl leading-tight sm:text-8xl" aria-hidden>
          {WORD.split('').map((ch, i) => (
            <span key={i} className="inline-block motion-safe:animate-welcome-letter" style={{ animationDelay: `${420 + i * 60}ms` }}>
              {ch}
            </span>
          ))}
          <span
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[120%] bg-gradient-to-r from-transparent via-white/60 to-transparent motion-safe:animate-welcome-shine"
            style={{ animationDelay: '1000ms' }}
          />
        </p>
        <p className="mt-1 font-heading text-2xl text-white/75 motion-safe:animate-welcome-up sm:text-3xl" lang="ja" style={{ animationDelay: '800ms' }} aria-hidden>
          学善
        </p>
        <p className="mt-4 text-base font-semibold text-white/90 motion-safe:animate-welcome-up sm:text-lg" style={{ animationDelay: '950ms' }}>
          {line}
        </p>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          end()
        }}
        className="absolute bottom-6 right-5 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white/90 ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25"
        data-testid="welcome-skip"
      >
        {skip} ›
      </button>
    </div>
  )
}

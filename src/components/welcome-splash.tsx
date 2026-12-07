'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

// Petals that fly out from the middle: [x, y, turn] (distance in px, rotation in degrees).
const PETALS: [number, number, number][] = [
  [-170, -120, -160], [150, -140, 140], [-210, 30, 200], [200, 50, -180], [-120, 150, 120],
  [110, 170, -140], [-40, -190, 90], [30, 200, -100], [-240, -60, 240], [240, -40, -220],
  [-80, -150, 60], [170, 110, 160],
]
// Petals that drift down the screen while the animation stays up (longer
// lengths): [left %, sideways drift px, turn, fall time s, size class].
const FALLING: [number, number, number, number, string][] = [
  [6, 40, 280, 3.6, 'text-base'], [18, -30, -220, 4.4, 'text-xl'], [31, 50, 300, 3.9, 'text-sm'],
  [44, -40, -260, 4.8, 'text-lg'], [57, 30, 240, 3.5, 'text-base'], [69, -50, -300, 4.2, 'text-xl'],
  [81, 40, 260, 3.8, 'text-sm'], [93, -30, -240, 4.6, 'text-lg'], [12, 20, 200, 5, 'text-sm'], [75, -20, -200, 4.9, 'text-base'],
]
const WORD = 'Gakuzen'
const FADE_MS = 400

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * "Welcome to Gakuzen": a full-screen animation on the dashboard (how long
 * it lasts and how often it plays are set in Admin → Welcome Animation; see
 * Celebrations). The logo spins in with rings, petals burst out, the letters
 * drop in one by one and a shine passes over the word. With a longer length
 * the opening is a little slower and then the logo floats, petals fall and
 * the shine passes again until it fades away. A tap (or Skip) ends it at
 * once. With "reduce motion" on, it simply fades in and out (shorter).
 */
export function WelcomeSplash({
  top,
  line,
  skip,
  latin,
  seconds = 4,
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
  /** how long it lasts, 2–10 seconds (Admin → Welcome Animation) */
  seconds?: number
  onDone: () => void
}) {
  const [leaving, setLeaving] = useState(false)
  const done = useRef(false)
  const finish = useRef(onDone)
  finish.current = onDone

  const total = Math.round(Math.min(10, Math.max(2, Number.isFinite(seconds) ? seconds : 4)) * 1000)
  // The opening (logo, rings, letters) takes about 1.5 s at the shortest
  // length; with more time it plays up to 1.5× slower.
  const k = Math.min(1.5, Math.max(1, total / 2000))
  const ms = useCallback((n: number) => `${Math.round(n * k)}ms`, [k])
  const at = (delay: number, duration: number): CSSProperties => ({ animationDelay: ms(delay), animationDuration: ms(duration) })
  const opened = Math.round(1300 * k) // when the opening has finished
  const long = total >= 3000
  // the shine passes again every 1.7 s while there is time
  const shines = useMemo(() => {
    const list = [Math.round(1000 * k)]
    while (list[list.length - 1] + 1700 + 700 * k < total - FADE_MS) list.push(list[list.length - 1] + 1700)
    return list
  }, [k, total])

  const end = useCallback(() => {
    if (done.current) return
    done.current = true
    finish.current()
  }, [])

  useEffect(() => {
    const calm = reducedMotion()
    const last = calm ? Math.min(total, 2000) - 550 : total - 50
    const fade = window.setTimeout(() => setLeaving(true), last - (calm ? 350 : FADE_MS))
    const stop = window.setTimeout(end, last)
    return () => {
      window.clearTimeout(fade)
      window.clearTimeout(stop)
    }
  }, [end, total])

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
      data-seconds={total / 1000}
    >
      {/* soft lights */}
      <span className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-sky/30 blur-3xl" aria-hidden />
      <span className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-coral/30 blur-3xl" aria-hidden />

      {/* petals falling while it stays up (only with a longer length) */}
      {long &&
        FALLING.map(([left, sway, rot, fall, size], i) => (
          <span
            key={`f${i}`}
            className={`pointer-events-none absolute -top-10 opacity-0 motion-safe:animate-welcome-fall ${size}`}
            style={
              {
                left: `${left}%`,
                '--sway': `${sway}px`,
                '--rot': `${rot}deg`,
                animationDuration: `${fall}s`,
                animationDelay: `${Math.round(opened * 0.6 + i * 220)}ms`,
              } as CSSProperties
            }
            aria-hidden
          >
            🌸
          </span>
        ))}

      <div className="relative flex flex-col items-center px-6 text-center text-white">
        {/* rings + petals start behind the logo */}
        <div className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
          {[0, 250, 500].map((d) => (
            <span
              key={d}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/60 opacity-0 motion-safe:animate-welcome-ring"
              style={at(150 + d, 1100)}
              aria-hidden
            />
          ))}
          {PETALS.map(([dx, dy, rot], i) => (
            <span
              key={i}
              className="pointer-events-none absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 text-xl opacity-0 motion-safe:animate-welcome-petal"
              style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--rot': `${rot}deg`, ...at(250 + (i % 4) * 40, 1400) } as CSSProperties}
              aria-hidden
            >
              🌸
            </span>
          ))}
          {/* the logo gently floats once it has landed */}
          <div
            className={`absolute inset-0 flex items-center justify-center ${long ? 'motion-safe:animate-welcome-float' : ''}`}
            style={long ? { animationDelay: `${opened}ms` } : undefined}
          >
            <span className="absolute inset-1 rounded-full bg-white shadow-2xl shadow-black/30 motion-safe:animate-welcome-logo" style={at(0, 650)} aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-mark.png"
              alt=""
              className="relative h-16 w-16 object-contain motion-safe:animate-welcome-logo sm:h-20 sm:w-20"
              style={at(0, 650)}
            />
          </div>
        </div>

        <p
          className={`mt-6 font-bold text-white/80 motion-safe:animate-welcome-up ${
            latin ? 'text-sm uppercase tracking-[0.35em] sm:text-base' : 'text-base sm:text-lg'
          }`}
          style={at(300, 450)}
          data-testid="welcome-top"
        >
          {top}
        </p>
        <p className="relative mt-1 overflow-hidden px-2 font-heading text-6xl leading-tight sm:text-8xl" aria-hidden>
          {WORD.split('').map((ch, i) => (
            <span key={i} className="inline-block motion-safe:animate-welcome-letter" style={at(420 + i * 60, 520)}>
              {ch}
            </span>
          ))}
          {shines.map((delay) => (
            <span
              key={delay}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[120%] bg-gradient-to-r from-transparent via-white/60 to-transparent motion-safe:animate-welcome-shine"
              style={{ animationDelay: `${delay}ms`, animationDuration: ms(700) }}
            />
          ))}
        </p>
        <p className="mt-1 font-heading text-2xl text-white/75 motion-safe:animate-welcome-up sm:text-3xl" lang="ja" style={at(800, 450)} aria-hidden>
          学善
        </p>
        <p className="mt-4 text-base font-semibold text-white/90 motion-safe:animate-welcome-up sm:text-lg" style={at(950, 450)}>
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

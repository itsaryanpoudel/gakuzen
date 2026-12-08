'use client'

import { useEffect, useRef, useState } from 'react'
import { GAKU_STROKES, ZEN_STROKES } from './kanji-strokes'

const STROKE_MS = 260 // one stroke
const GAP_MS = 90 // pause between strokes

/**
 * 学善 written stroke by stroke in the real stroke order (KanjiVG data)
 * when it scrolls into view, with small stroke numbers. "Write again" replays.
 */
export function KanjiDraw({ again, strokesLabel }: { again: string; strokesLabel: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [run, setRun] = useState(0) // 0 = not started; bump to replay
  const [still, setStill] = useState(false)

  useEffect(() => {
    setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setRun((r) => (r === 0 ? 1 : r))
          io.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const kanji = (strokes: string[], offset: number, label: string) => (
    <svg viewBox="0 0 109 109" className="h-full w-full" role="img" aria-label={label}>
      {/* practice grid like a 練習 sheet */}
      <rect x="1" y="1" width="107" height="107" rx="6" fill="none" stroke="#e8b9a8" strokeWidth="0.8" />
      <path d="M54.5 2v105M2 54.5h105" stroke="#f1d2c6" strokeWidth="0.6" strokeDasharray="3 3" />
      {/* faint full character underneath */}
      {strokes.map((d, i) => (
        <path key={`g${i}`} d={d} fill="none" stroke="#18212F" strokeOpacity="0.07" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {strokes.map((d, i) => {
        const delay = (offset + i) * (STROKE_MS + GAP_MS)
        return (
          <path
            key={`${run}-${i}`}
            d={d}
            pathLength={1}
            fill="none"
            stroke="#18212F"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={run && !still ? 'about-stroke' : ''}
            style={
              run && !still
                ? { animationDelay: `${delay}ms`, animationDuration: `${STROKE_MS}ms` }
                : { strokeDasharray: 1, strokeDashoffset: run || still ? 0 : 1 }
            }
          />
        )
      })}
    </svg>
  )

  return (
    <div ref={box} className="flex flex-col items-center" data-testid="about-kanji-draw" data-run={run}>
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <div className="aspect-square w-36 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-[#f1d2c6] sm:w-48">{kanji(GAKU_STROKES, 0, '学')}</div>
        <div className="aspect-square w-36 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-[#f1d2c6] sm:w-48">
          {kanji(ZEN_STROKES, GAKU_STROKES.length, '善')}
        </div>
      </div>
      <p className="mt-3 text-xs text-ink/50">{strokesLabel}</p>
      <button
        type="button"
        onClick={() => setRun((r) => r + 1)}
        className="mt-2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-quiz shadow-sm ring-1 ring-quiz/30 transition hover:bg-quiz/5 active:scale-95"
        data-testid="about-kanji-again"
      >
        ✍️ {again}
      </button>
    </div>
  )
}

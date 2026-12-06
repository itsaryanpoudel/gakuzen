'use client'

import { useEffect, useState } from 'react'
import type { Lang } from '@/lib/i18n'
import { LOADING_WORDS, type LoadingWord } from '@/lib/loading-words'

// Sakura petals around the logo: left position (%), size (px), delay and length of the fall (s)
const PETALS = [
  [8, 14, 0, 3.4],
  [22, 10, 1.2, 4.1],
  [38, 12, 0.5, 3.7],
  [55, 9, 2.0, 4.4],
  [68, 13, 0.9, 3.2],
  [82, 11, 1.6, 4.0],
  [93, 9, 0.3, 3.9],
]

/**
 * Shown while a page is loading: the logo gently bouncing, sakura petals
 * drifting down, "Loading…" and an easy Japanese word to learn while
 * waiting. Used when an everyday page is opened (loading.tsx → route-loading.tsx;
 * fades in after a moment so quick pages don't flash it) and when a link is slow
 * (navigation-progress.tsx; `instant`, it already waited half a second).
 */
export function LoadingScreen({ lang, title, learn, instant = false }: { lang: Lang; title: string; learn: string; instant?: boolean }) {
  // the word is picked in the browser (a new one each time)
  const [w, setW] = useState<LoadingWord | null>(null)
  useEffect(() => setW(LOADING_WORDS[Math.floor(Math.random() * LOADING_WORDS.length)]), [])

  return (
    <div
      className={`${instant ? 'gz-fade-in-now' : 'gz-fade-in'} mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-12 text-center`}
      role="status"
      aria-live="polite"
      data-testid="loading-screen"
    >
      <div className="relative h-36 w-56" aria-hidden>
        {PETALS.map(([left, size, delay, dur], i) => (
          <span
            key={i}
            className="gz-petal absolute top-0 rounded-[80%_0_80%_0] bg-gradient-to-br from-[#FFD1DC] to-[#F48FB1]"
            style={{ left: `${left}%`, width: size, height: size * 0.8, animationDelay: `${delay}s`, animationDuration: `${dur}s` }}
          />
        ))}
        <div className="gz-bob absolute left-1/2 top-1/2 -ml-12 -mt-12 flex h-24 w-24 items-center justify-center rounded-3xl bg-white shadow-lg ring-1 ring-sand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mark.png" alt="" className="h-16 w-16 object-contain" />
        </div>
      </div>

      <p className="mt-4 flex items-center gap-2 font-heading text-xl text-ink">
        {title}
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="gz-dot h-1.5 w-1.5 rounded-full bg-indigo" style={{ animationDelay: `${i * 0.18}s` }} />
          ))}
        </span>
      </p>

      <div
        className={`mt-6 w-full max-w-[16rem] rounded-2xl bg-white px-5 py-4 shadow-sm ring-1 ring-sand transition-opacity duration-300 ${w ? 'opacity-100' : 'opacity-0'}`}
        data-testid="loading-word"
      >
        <p className="text-[11px] font-bold uppercase tracking-wide text-vermillion">{learn}</p>
        {w && (
          <>
            <p className="mt-2 text-sm text-ink/50" lang="ja">
              {w.kana}
            </p>
            <p className="text-3xl text-ink" lang="ja">
              {w.word}
            </p>
            <p className="mt-1 text-sm font-semibold text-ink/70">— {lang === 'ne' ? w.ne : w.en}</p>
          </>
        )}
      </div>
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'

// Each kana grew out of a kanji: hiragana from its cursive form, katakana from a part of it.
const PAIRS = [
  { kanji: '安', kana: 'あ', romaji: 'a' },
  { kanji: '阿', kana: 'ア', romaji: 'a' },
  { kanji: '以', kana: 'い', romaji: 'i' },
  { kanji: '加', kana: 'か', romaji: 'ka' },
  { kanji: '多', kana: 'タ', romaji: 'ta' },
  { kanji: '奴', kana: 'ぬ', romaji: 'nu' },
]

/** 安 slowly melting into あ (and 阿 → ア …): a little history of the kana, on a loop. */
export function KanaOrigin({ fromLabel }: { fromLabel: string }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') setI((n) => (n + 1) % PAIRS.length)
    }, 3200)
    return () => window.clearInterval(t)
  }, [])
  const p = PAIRS[i]
  return (
    <div className="flex flex-col items-center" data-testid="about-kana-origin">
      <div key={i} className="about-morph relative h-40 w-40 sm:h-48 sm:w-48" lang="ja" aria-live="polite">
        <span className="about-morph-from absolute inset-0 flex items-center justify-center font-heading text-[7rem] leading-none text-ink/80 sm:text-[8.5rem]">
          {p.kanji}
        </span>
        <span className="about-morph-to absolute inset-0 flex items-center justify-center font-heading text-[7rem] leading-none text-quiz sm:text-[8.5rem]">
          {p.kana}
        </span>
      </div>
      <p className="mt-2 font-semibold text-ink/70">
        <span lang="ja">{p.kana}</span> ({p.romaji}) ← {fromLabel} <span lang="ja">{p.kanji}</span>
      </p>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {PAIRS.map((_, n) => (
          <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-5 bg-quiz' : 'w-1.5 bg-ink/15'}`} />
        ))}
      </div>
    </div>
  )
}

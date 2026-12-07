'use client'

import { useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { WelcomeSplash } from '@/components/welcome-splash'

const LANGS: [Lang, string][] = [
  ['en', 'English'],
  ['ja', '日本語'],
  ['ne', 'नेपाली'],
]

/**
 * Admin → Welcome Animation: play the animation here, in any of the three
 * languages, with the length currently typed in the form (before saving).
 * Nothing is recorded; students are not affected.
 */
export function WelcomePreview({ inputId, fallback }: { inputId: string; fallback: number }) {
  const [playing, setPlaying] = useState<{ lang: Lang; seconds: number } | null>(null)

  function play(lang: Lang) {
    const el = document.getElementById(inputId) as HTMLInputElement | null
    const n = Number(el?.value)
    setPlaying({ lang, seconds: Number.isInteger(n) && n >= 2 && n <= 10 ? n : fallback })
  }

  const t = playing ? makeT(playing.lang) : null
  return (
    <div className="mt-8 rounded-2xl border border-sand bg-white p-5">
      <h2 className="font-heading text-lg text-ink">Preview</h2>
      <p className="mt-1 text-sm text-ink/60">
        Plays the animation here with the length typed above (even before saving). Students are not affected.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {LANGS.map(([lang, label]) => (
          <button
            key={lang}
            type="button"
            onClick={() => play(lang)}
            className="rounded-xl border border-indigo/30 bg-indigo/5 px-4 py-2 text-sm font-medium text-indigo transition hover:bg-indigo/10 active:scale-[0.97]"
            data-testid={`welcome-preview-${lang}`}
          >
            ▶ {label}
          </button>
        ))}
      </div>
      {playing && t && (
        <WelcomeSplash
          key={`${playing.lang}-${playing.seconds}-${Date.now()}`}
          top={t('welcome.top')}
          line={t('welcome.line')}
          skip={t('welcome.skip')}
          latin={playing.lang === 'en'}
          seconds={playing.seconds}
          onDone={() => setPlaying(null)}
        />
      )}
    </div>
  )
}

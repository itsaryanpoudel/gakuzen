'use client'

import { useEffect, useRef } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { RARITY_STYLE, speciesName, type SpeciesAnswer } from '@/lib/species'
import { SpeciesArt } from './species-art'

/**
 * The big see-through "Congratulations!" after catching an event species:
 * picture, name, rarity, sparkles. Fades away by itself (or tap to close).
 */
export function SpeciesCongrats({ a, lang, onClose }: { a: SpeciesAnswer; lang: Lang; onClose: () => void }) {
  const t = makeT(lang)
  const s = a.species
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const id = window.setTimeout(() => close.current(), 4200)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <div
      className="sp-congrats pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-[#04182b]/45 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-live="assertive"
      onClick={onClose}
      data-testid="sp-congrats"
      data-species={s.id}
    >
      <div className="sp-congrats-card relative w-full max-w-sm rounded-[2rem] bg-white/20 p-6 text-center text-white shadow-2xl ring-1 ring-white/40 backdrop-blur-md">
        {/* sparkles */}
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            className="sp-spark pointer-events-none absolute text-lg"
            style={{ left: `${8 + ((i * 37) % 84)}%`, top: `${6 + ((i * 53) % 80)}%`, animationDelay: `${(i % 6) * 0.18}s` }}
            aria-hidden
          >
            {i % 3 ? '✦' : '✨'}
          </span>
        ))}
        <p className="font-heading text-3xl font-black drop-shadow" data-testid="sp-congrats-title">
          🎉 {t('sp.congrats')}
        </p>
        <div className="sp-congrats-pop mx-auto mt-3 flex h-40 w-40 items-center justify-center rounded-full bg-gradient-to-b from-white/50 to-white/10 ring-2 ring-white/50">
          <SpeciesArt s={s} className="h-32 w-32" />
        </div>
        <p className="mt-3 text-xl font-black drop-shadow" data-testid="sp-congrats-name">
          {t('sp.youCaught', { name: speciesName(s, lang) })}
        </p>
        <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-black uppercase tracking-wide ${RARITY_STYLE[s.rarity].badge}`}>
          {t(`sp.rarity.${s.rarity}`)}
        </span>
        <p className="mt-2 text-sm font-semibold text-white/90">{a.first ? t('sp.newOne') : t('sp.again')}</p>
        <p className="mt-1 text-sm text-white/85">
          {a.credits ? <span className="mr-2 rounded-full bg-[#ffd34d] px-2 py-0.5 font-black text-[#5a3d00]">{t('sp.bonus', { n: a.credits })}</span> : null}
          {a.collected != null && t('sp.collected', { n: a.collected })}
        </p>
      </div>
    </div>
  )
}

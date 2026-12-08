'use client'

import { useState } from 'react'
import { makeT, type Lang } from '@/lib/i18n'
import { RARITY_STYLE, speciesName, type CollectionSpecies } from '@/lib/species'
import { SpeciesArt } from './species-art'

type Filter = 'all' | 'mine' | 'missing'

/** The collection book grid: caught species in colour (tap for details), the rest as dark "???" shadows. */
export function CollectionBook({ list, lang, locale }: { list: CollectionSpecies[]; lang: Lang; locale: string }) {
  const t = makeT(lang)
  const [f, setF] = useState<Filter>('all')
  const [open, setOpen] = useState<CollectionSpecies | null>(null)
  const shown = list.filter((s) => (f === 'mine' ? s.count > 0 : f === 'missing' ? s.count === 0 : true))

  return (
    <div className="mt-4">
      <div className="flex gap-2" role="tablist">
        {(['all', 'mine', 'missing'] as Filter[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={f === k}
            onClick={() => setF(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ring-1 ${f === k ? 'bg-indigo text-paper ring-indigo' : 'bg-white text-ink ring-sand'}`}
            data-testid={`sp-filter-${k}`}
          >
            {t(k === 'all' ? 'sp.filterAll' : k === 'mine' ? 'sp.filterMine' : 'sp.filterMissing')}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="mt-6 text-center text-sm text-ink/60">{t('sp.none')}</p>}
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {shown.map((s) => {
          const have = s.count > 0
          return (
            <button
              key={s.id}
              type="button"
              disabled={!have}
              onClick={() => setOpen(s)}
              className={`relative rounded-2xl p-2 text-center ring-2 transition ${
                have ? `bg-gradient-to-b from-[#eaf7ff] to-[#cde9fa] hover:-translate-y-0.5 ${RARITY_STYLE[s.rarity].ring} ${RARITY_STYLE[s.rarity].glow}` : 'bg-[#e9edf2] ring-transparent'
              }`}
              data-testid="sp-book-card"
              data-have={have ? '1' : '0'}
              data-id={s.id}
            >
              <span className="absolute left-2 top-1 text-[10px] text-ink/40">No.{s.id}</span>
              {have && s.count > 1 && <span className="absolute right-2 top-1 text-[10px] font-bold text-indigo">{t('sp.times', { n: s.count })}</span>}
              <span className={have ? '' : 'opacity-60 [filter:brightness(0)_opacity(0.35)]'}>
                <SpeciesArt s={s} className="mx-auto h-16 w-16 sm:h-20 sm:w-20" still={!have} />
              </span>
              <p className="mt-1 truncate text-xs font-bold text-ink">{have ? speciesName(s, lang) : t('sp.unknown')}</p>
              {have && <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${RARITY_STYLE[s.rarity].badge}`}>{t(`sp.rarity.${s.rarity}`)}</span>}
            </button>
          )
        })}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 px-4" onClick={() => setOpen(null)} role="dialog" data-testid="sp-book-detail">
          <div className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-full bg-gradient-to-b from-[#eaf7ff] to-[#bfe4fa]">
              <SpeciesArt s={open} className="h-28 w-28" />
            </div>
            <p className="mt-3 font-heading text-xl text-ink">{speciesName(open, lang)}</p>
            {lang !== 'ja' && open.name_ja && <p className="text-sm text-ink/60">{open.name_ja}</p>}
            <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold ${RARITY_STYLE[open.rarity].badge}`}>{t(`sp.rarity.${open.rarity}`)}</span>
            <p className="mt-2 text-sm text-ink/70">{t('sp.times', { n: open.count })}</p>
            {open.first_at && (
              <p className="text-xs text-ink/50">
                {t('sp.firstAt', { date: new Date(open.first_at).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Tokyo' }) })}
              </p>
            )}
            <button type="button" onClick={() => setOpen(null)} className="mt-4 w-full rounded-xl bg-indigo py-2.5 text-sm font-semibold text-paper">
              {t('sp.close')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

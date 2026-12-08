'use client'

import Link from 'next/link'
import { makeT, type Lang } from '@/lib/i18n'
import { RARITY_STYLE, speciesName, type ActiveSpeciesEvent } from '@/lib/species'
import { SpeciesArt } from './species-art'

/** Kanji Fishing start screen: the special events going on now (migration 0034). */
export function SpeciesEventBanner({ events, lang, locale }: { events: ActiveSpeciesEvent[]; lang: Lang; locale: string }) {
  const t = makeT(lang)
  if (!events.length) return null
  return (
    <div className="mb-4 space-y-3">
      {events.map((e) => (
        <div
          key={e.id}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#ff7eb3] via-[#ff9a5a] to-[#ffd34d] p-4 text-[#3b1600] shadow-lg"
          data-testid="sp-event-banner"
        >
          {e.test && (
            <p className="mb-1 inline-block rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-bold" data-testid="sp-event-test">
              🧪 {t('sp.eventTest')}
            </p>
          )}
          <p className="font-heading text-xl font-black">🎉 {e.title}</p>
          <p className="text-xs font-semibold opacity-80">
            {t('sp.eventEnds', {
              date: new Date(e.ends_at).toLocaleString(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' }),
            })}
          </p>
          <p className="mt-1 text-sm">{e.message || t('sp.eventHint')}</p>
          <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
            {e.species.slice(0, 15).map((s) => (
              <span key={s.id} title={speciesName(s, lang)} className={`shrink-0 rounded-xl bg-white/60 p-1 ring-2 ${RARITY_STYLE[s.rarity].ring}`}>
                <SpeciesArt s={s} className="h-11 w-11" />
              </span>
            ))}
          </div>
          <Link href="/fishing/collection" className="mt-2 inline-block rounded-full bg-white/80 px-3 py-1 text-xs font-bold hover:bg-white" data-testid="sp-collection-link">
            📖 {t('sp.collection')} →
          </Link>
        </div>
      ))}
    </div>
  )
}

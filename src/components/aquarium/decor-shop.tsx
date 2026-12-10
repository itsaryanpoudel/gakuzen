'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { Flag } from '@/components/flag'
import { buyDecorAction, placeDecorAction } from '@/app/actions/decor'
import { DECOR_SPOTS, HELPFUL, fits, type DecorItem, type DecorSpot, type MyDecor } from '@/lib/decor'
import { makeT, type Lang } from '@/lib/i18n'
import { BG_THEMES, DecorArt, SAND_COLORS } from './decor-art'

type T = ReturnType<typeof makeT>
const tr = (t: T, key: string, v?: Record<string, string | number>) => (t as unknown as (k: string, v?: Record<string, string | number>) => string)(key, v)

const SPOT_ICON: Record<DecorSpot, string> = { background: '🖼️', sand: '🏖️', left: '⬅️', center: '⏺️', right: '➡️', corner: '↖️', diver: '🤿', equipment: '⚙️', flag: '🏳️' }

/** A small picture of an item for the shop list. */
function Preview({ item, word, country }: { item: DecorItem; word: string | null; country?: string | null }) {
  if (item.kind === 'flag')
    return (
      <span className="flex h-full w-full items-center justify-center rounded-lg bg-gradient-to-b from-[#d0ebff] to-[#a5d8ff]">
        {country ? <Flag code={country} className="decor-flag h-10 w-[3.75rem]" /> : <span className="text-3xl" aria-hidden>🏳️</span>}
      </span>
    )
  if (item.kind === 'background') {
    const b = BG_THEMES[item.key]
    return <span className="block h-full w-full rounded-lg" style={{ backgroundImage: `linear-gradient(${b.top}, ${b.mid}, ${b.bottom})` }} />
  }
  if (item.kind === 'sand') return <span className="block h-full w-full rounded-lg ring-1 ring-black/10" style={{ background: SAND_COLORS[item.key] }} />
  return <DecorArt k={item.key} word={word} />
}

/**
 * 🎨 Decorate (migration 0040): pick a spot of the tank, then buy an item
 * for it (once, with credits) or put one you own there. Owned items stay
 * yours when taken out.
 */
export function DecorShop({ decor, onChange, lang, locale }: {
  decor: MyDecor
  onChange: (d: MyDecor) => void
  lang: Lang
  locale: string
}) {
  const t = useMemo(() => makeT(lang), [lang])
  const [spot, setSpot] = useState<DecorSpot>('center')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<DecorItem | null>(null)
  const [pending, start] = useTransition()
  const here = decor.placed[spot] ?? null
  const items = decor.items.filter((i) => fits(spot, i.kind))
  const name = (k: string) => tr(t, `dec.item.${k}`)

  const run = (fn: () => Promise<{ ok: true; data: MyDecor } | { ok: false; error: string }>) => {
    setError('')
    start(async () => {
      const r = await fn()
      if (!r.ok) return setError(r.error)
      onChange(r.data)
    })
  }

  return (
    <div className="mt-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand" data-testid="decor-shop">
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist">
        {DECOR_SPOTS.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={spot === s}
            onClick={() => {
              setSpot(s)
              setConfirm(null)
            }}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${spot === s ? 'bg-indigo text-white ring-indigo' : 'bg-white text-ink/70 ring-sand'}`}
            data-testid={`decor-tab-${s}`}
          >
            <span aria-hidden>{SPOT_ICON[s]}</span> {tr(t, `dec.spot.${s}`)}
            {decor.placed[s] && <span className="ml-1" aria-hidden>●</span>}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink/60">{tr(t, spot === 'diver' ? 'dec.diverHelp' : spot === 'equipment' ? 'dec.equipHelp' : spot === 'flag' ? 'dec.flagHelp' : 'dec.spotHelp')}</p>

      <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((i) => {
          const inHere = here === i.key
          const elsewhere = !inHere && Object.values(decor.placed).includes(i.key)
          return (
            <li key={i.key} className={`flex flex-col rounded-xl p-2 ring-1 ${inHere ? 'bg-[#E6FCF5] ring-[#63E6BE]' : 'bg-white ring-sand'}`} data-testid={`decor-item-${i.key}`}>
              <div className="mx-auto h-16 w-20">
                <Preview item={i} word={decor.best_word} country={decor.my_country} />
              </div>
              <p className="mt-1 text-center text-xs font-semibold text-ink">{name(i.key)}</p>
              {HELPFUL.has(i.key) && (
                <p className="mt-0.5 text-center text-[11px] leading-tight text-[#0B7285]" data-testid={`decor-effect-${i.key}`}>
                  ✨ {tr(t, `dec.effect.${i.key}`)}
                </p>
              )}
              {i.owned ? (
                inHere ? (
                  <button type="button" disabled={pending} onClick={() => run(() => placeDecorAction(spot, null))}
                    className="mt-1.5 rounded-lg bg-white px-2 py-1.5 text-xs font-semibold text-ink/70 ring-1 ring-sand" data-testid={`decor-remove-${i.key}`}>
                    ✓ {tr(t, 'dec.takeOut')}
                  </button>
                ) : (
                  <button type="button" disabled={pending} onClick={() => run(() => placeDecorAction(spot, i.key))}
                    className="mt-1.5 rounded-lg bg-indigo/10 px-2 py-1.5 text-xs font-bold text-indigo" data-testid={`decor-place-${i.key}`}>
                    {tr(t, elsewhere ? 'dec.moveHere' : 'dec.place')}
                  </button>
                )
              ) : i.kind === 'flag' && !decor.my_country ? (
                <Link href="/settings" className="mt-1.5 rounded-lg bg-indigo/10 px-2 py-1.5 text-center text-xs font-bold text-indigo" data-testid="decor-flag-settings">
                  {tr(t, 'dec.flagNoCountry')}
                </Link>
              ) : i.price === 0 ? (
                <button type="button" disabled={pending} onClick={() => run(() => buyDecorAction(i.key))}
                  className="mt-1.5 rounded-lg bg-[#D3F9D8] px-2 py-1.5 text-xs font-bold text-[#2B8A3E] ring-1 ring-[#8CE99A]" data-testid={`decor-buy-${i.key}`}>
                  🎁 {tr(t, 'dec.free')}
                </button>
              ) : (
                <button type="button" disabled={pending} onClick={() => setConfirm(i)}
                  className="mt-1.5 rounded-lg bg-[#FFF3BF] px-2 py-1.5 text-xs font-bold text-[#E67700] ring-1 ring-[#FFD43B]" data-testid={`decor-buy-${i.key}`}>
                  🪙 {i.price.toLocaleString(locale)}
                </button>
              )}
            </li>
          )
        })}
      </ul>

      {error && (
        <p className="mt-2 rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral" role="alert" data-testid="decor-error">
          {error}
        </p>
      )}

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-6" role="dialog" aria-modal="true" onClick={() => setConfirm(null)}>
          <div className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-xl" onClick={(e) => e.stopPropagation()} data-testid="decor-confirm">
            <div className="mx-auto h-20 w-24">
              <Preview item={confirm} word={decor.best_word} />
            </div>
            <p className="mt-2 font-heading text-lg text-ink">{tr(t, 'dec.buyTitle', { name: name(confirm.key) })}</p>
            {HELPFUL.has(confirm.key) && <p className="mt-1 text-xs text-[#0B7285]">✨ {tr(t, `dec.effect.${confirm.key}`)}</p>}
            <p className="mt-1 text-sm text-ink/60">{tr(t, 'dec.buyText', { n: confirm.price.toLocaleString(locale), b: decor.balance.toLocaleString(locale) })}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setConfirm(null)} className="flex-1 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink/70 ring-1 ring-sand">
                {tr(t, 'aq.cancel')}
              </button>
              <button
                type="button"
                disabled={pending || decor.balance < confirm.price}
                onClick={() => {
                  const k = confirm.key
                  setConfirm(null)
                  run(() => buyDecorAction(k))
                }}
                className="flex-1 rounded-xl bg-indigo px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="decor-buy-yes"
              >
                {tr(t, 'dec.buy')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

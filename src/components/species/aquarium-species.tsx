'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { addSpeciesToAquariumAction, feedSpeciesAction } from '@/app/actions/species'
import { makeT, type Lang } from '@/lib/i18n'
import {
  CREATURE_MAX_FEEDS, RARITY_STYLE, creatureScale, speciesName,
  type AquaCreature, type MySpeciesAquarium, type Species, type SpeciesKind,
} from '@/lib/species'
import { SpeciesArt } from './species-art'

/** Stable "random" 0..1 per creature and salt (so it moves the same way every visit). */
function seed(id: number, salt: number) {
  const x = Math.sin(id * 9301 + salt * 49297) * 233280
  return x - Math.floor(x)
}

/** How each kind moves: speed (px/s), whether it turns round, where it lives. */
const MOVE: Record<SpeciesKind, { speed: number; turns: boolean; bottom: boolean }> = {
  fish: { speed: 16, turns: true, bottom: false },
  eel: { speed: 12, turns: true, bottom: false },
  crab: { speed: 10, turns: false, bottom: true },
  jelly: { speed: 5, turns: false, bottom: false },
  glide: { speed: 9, turns: true, bottom: false },
  shell: { speed: 0, turns: false, bottom: true },
  gadget: { speed: 5, turns: false, bottom: false },
}

/**
 * Event creatures moving in the aquarium water, on top of the fish tank
 * (3D or emoji): fish swim and turn, eels snake up and down, crabs walk
 * sideways on the sand and stop now and then, jellies rise and sink, turtles
 * and rays glide slowly, shells sit on the sand and shine, gadgets bob.
 * Bigger with every feed. Nothing to tap.
 */
export function SpeciesSwimmers({ list, small }: { list: { id: number; species: Species; feeds: number }[]; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const els = useRef(new Map<number, HTMLDivElement>())
  const listRef = useRef(list)
  listRef.current = list

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const state = new Map<number, { x: number; dir: number }>()
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const W = box.current?.clientWidth ?? 0
      const H = box.current?.clientHeight ?? 0
      const T = now / 1000
      for (const c of listRef.current) {
        const el = els.current.get(c.id)
        if (!el || !W) continue
        const m = MOVE[c.species.kind] ?? MOVE.fish
        const size = el.offsetWidth
        const r1 = seed(c.id, 1)
        const r2 = seed(c.id, 2)
        let st = state.get(c.id)
        if (!st) {
          st = { x: r1 * Math.max(1, W - size), dir: r2 > 0.5 ? 1 : -1 }
          state.set(c.id, st)
        }
        const maxX = Math.max(0, W - size)
        // crabs walk, then stop for a moment
        const go = c.species.kind === 'crab' ? (Math.sin(T * 0.7 + r1 * 6) > -0.6 ? 1 : 0) : 1
        if (!reduce) st.x += st.dir * m.speed * (0.8 + r2 * 0.5) * go * dt
        if (st.x <= 0) { st.x = 0; st.dir = 1 }
        if (st.x >= maxX) { st.x = maxX; st.dir = -1 }
        const lane = 0.06 + r2 * 0.72 // swimmers keep to their own depth (top to near the sand)
        let y: number
        let rot = 0
        switch (c.species.kind) {
          case 'eel':
            y = H * lane + Math.sin(T * 1.6 + st.x * 0.03) * 16
            rot = Math.cos(T * 1.6 + st.x * 0.03) * 10 * st.dir
            break
          case 'jelly':
            y = H * (0.15 + r2 * 0.35) + Math.sin(T * 0.6 + r1 * 6) * H * 0.12
            break
          case 'glide':
            y = H * lane + Math.sin(T * 0.45 + r1 * 6) * 14
            rot = Math.sin(T * 0.45 + r1 * 6) * -6
            break
          case 'gadget':
            y = H * (0.2 + r2 * 0.4) + Math.sin(T * 1.1 + r1 * 6) * 6
            rot = Math.sin(T * 0.8 + r1 * 3) * 8
            break
          case 'crab':
          case 'shell':
            y = H - size * 0.92 - 2
            break
          default:
            y = H * lane + Math.sin(T * 0.9 + r1 * 6) * 9
        }
        if (reduce) y = m.bottom ? H - size * 0.92 - 2 : H * lane
        y = Math.max(0, Math.min(H - size * 0.8, y))
        // pictures face left: flip when moving right
        const flip = m.turns && st.dir > 0 ? -1 : 1
        el.style.transform = `translate(${st.x}px, ${y}px) rotate(${rot}deg) scaleX(${flip})`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const base = small ? 34 : 48
  return (
    <div ref={box} className="absolute inset-0 overflow-hidden" style={{ pointerEvents: 'none' }} data-testid="aq-creatures" aria-hidden>
      {list.map((c) => {
        // shells and pearls lie small on the sand
        const size = Math.round(base * creatureScale(c.feeds) * (c.species.kind === 'shell' ? 0.5 : 1))
        return (
          <div
            key={c.id}
            ref={(el) => {
              if (el) els.current.set(c.id, el)
              else els.current.delete(c.id)
            }}
            className="absolute left-0 top-0 will-change-transform"
            style={{ width: size, height: size, transform: 'translate(-200px, 0)' }}
            data-testid="aq-creature"
            data-species={c.species.id}
            data-kind={c.species.kind}
          >
            <SpeciesArt s={c.species} className="h-full w-full" />
          </div>
        )
      })}
    </div>
  )
}

/**
 * My Aquarium: the event creatures' cards (free feed once a day → grows,
 * never dies) and "Add from my collection" (free, one of each species).
 */
export function SpeciesAquariumPanel({
  data, onChange, onFed, lang, sellPrices, onSell,
}: {
  data: MySpeciesAquarium
  onChange: (d: MySpeciesAquarium) => void
  onFed: () => void
  lang: Lang
  /** selling (migration 0038): prices by rarity; no Sell button without them */
  sellPrices?: Record<string, number>
  onSell?: (c: AquaCreature, name: string) => void
}) {
  const t = makeT(lang)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const [grew, setGrew] = useState<number | null>(null)

  function feed(id: number) {
    setError('')
    start(async () => {
      const r = await feedSpeciesAction(id)
      if (!r.ok) return setError(r.error)
      onChange({ ...data, tank: data.tank.map((c) => (c.id === id ? r.data.creature : c)) })
      onFed()
      setGrew(id)
      window.setTimeout(() => setGrew((g) => (g === id ? null : g)), 1400)
    })
  }

  function add(speciesId: number) {
    setError('')
    start(async () => {
      const r = await addSpeciesToAquariumAction(speciesId)
      if (!r.ok) return setError(r.error)
      onChange({ tank: [...data.tank, r.data.creature], can_add: data.can_add.filter((s) => s.id !== speciesId) })
      setPicking(false)
    })
  }

  if (!data.tank.length && !data.can_add.length) return null

  return (
    <div className="mt-5 rounded-2xl bg-gradient-to-br from-[#f3ecff] to-[#e3f4ff] p-3.5 ring-1 ring-[#d9ccff]" data-testid="aq-species">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-lg text-ink">✨ {t('aqs.title')}</h2>
        <span className="text-xs text-ink/60">{t('aqs.count', { n: data.tank.length })}</span>
      </div>
      <p className="mt-0.5 text-xs text-ink/60">{t('aqs.rule', { n: CREATURE_MAX_FEEDS })}</p>
      {error && (
        <p className="mt-2 rounded-xl bg-coral/10 px-3 py-2 text-sm text-coral" role="alert" data-testid="aqs-error">
          {error}
        </p>
      )}

      {data.tank.length > 0 && (
        <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {data.tank.map((c) => {
            const grown = c.feeds >= c.max_feeds
            return (
              <li key={c.id} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand" data-testid="aqs-card" data-id={c.id}>
                <div className="flex items-center gap-3">
                  <span className={`shrink-0 rounded-xl bg-[#eaf7ff] p-1 ring-2 ${RARITY_STYLE[c.species.rarity].ring} ${grew === c.id ? 'motion-safe:animate-bounce' : ''}`}>
                    <SpeciesArt s={c.species} className="h-11 w-11" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading leading-tight text-ink">{speciesName(c.species, lang)}</p>
                    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${RARITY_STYLE[c.species.rarity].badge}`}>
                      {t(`sp.rarity.${c.species.rarity}`)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={pending || c.fed_today || grown}
                    onClick={() => feed(c.id)}
                    className="shrink-0 rounded-xl bg-gradient-to-b from-[#B197FC] to-[#7048E8] px-3 py-2 text-sm font-bold text-white shadow-sm transition active:scale-[0.95] disabled:from-[#ced4da] disabled:to-[#adb5bd]"
                    data-testid="aqs-feed"
                  >
                    {grown ? t('aqs.grown') : c.fed_today ? t('aqs.fedToday') : `🍤 ${t('aqs.feed')}`}
                  </button>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand/40">
                  <span
                    className="block h-2 rounded-full bg-gradient-to-r from-[#B197FC] to-[#ff7eb3] transition-all duration-700"
                    style={{ width: `${Math.max(3, (Math.min(c.feeds, c.max_feeds) / c.max_feeds) * 100)}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-xs text-ink/60" data-testid="aqs-size">
                    📏 {t('aqs.size', { n: c.feeds, max: c.max_feeds })} · {t('aqs.never')}
                  </p>
                  {sellPrices && onSell && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => onSell(c, speciesName(c.species, lang))}
                      className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-[#E67700] ring-1 ring-[#FFD43B] transition hover:bg-[#FFF3BF] active:scale-[0.95] disabled:opacity-50"
                      data-testid="aqs-sell"
                    >
                      {t('aq.sell', { n: Math.max(0, sellPrices[c.species.rarity] ?? 0) })}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {data.can_add.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setError('')
            setPicking(true)
          }}
          className="mt-3 w-full rounded-2xl bg-gradient-to-r from-[#7048E8] to-[#D6336C] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition active:scale-[0.98]"
          data-testid="aqs-add"
        >
          ➕ {t('aqs.add', { n: data.can_add.length })} <span className="font-medium text-white/85">({t('aqs.free')})</span>
        </button>
      )}

      {picking && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/50 p-3 sm:items-center" onClick={() => setPicking(false)} role="dialog" aria-modal="true">
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl bg-paper p-4 shadow-2xl motion-safe:animate-fade-in" onClick={(e) => e.stopPropagation()} data-testid="aqs-picker">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg text-ink">{t('aqs.pickTitle')}</h2>
              <button type="button" onClick={() => setPicking(false)} className="rounded-full px-2 text-ink/60" aria-label={t('sp.close')}>
                ✕
              </button>
            </div>
            <p className="mt-1 text-xs text-ink/60">{t('aqs.pickHint')}</p>
            {error && (
              <p className="mt-2 rounded-xl bg-coral/10 px-3 py-2 text-sm text-coral" role="alert">
                {error}
              </p>
            )}
            <ul className="mt-3 space-y-2">
              {data.can_add.map((s) => (
                <li key={s.id} className="flex items-center gap-3 rounded-xl bg-white p-2.5 ring-1 ring-sand">
                  <span className={`rounded-xl bg-[#eaf7ff] p-1 ring-2 ${RARITY_STYLE[s.rarity].ring}`}>
                    <SpeciesArt s={s} className="h-10 w-10" still />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-ink">{speciesName(s, lang)}</p>
                    <p className="text-xs text-ink/60">{t(`sp.rarity.${s.rarity}`)}</p>
                  </div>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => add(s.id)}
                    className="rounded-xl bg-[#7048E8] px-3 py-1.5 text-sm font-bold text-white transition active:scale-[0.95] disabled:opacity-50"
                    data-testid="aqs-add-one"
                    data-id={s.id}
                  >
                    {t('aqs.addThis')}
                  </button>
                </li>
              ))}
            </ul>
            <Link href="/fishing/collection" className="mt-3 inline-block text-sm font-semibold text-indigo hover:underline">
              📖 {t('sp.collection')} →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

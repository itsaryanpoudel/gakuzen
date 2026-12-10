'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { addAquariumFishAction, feedAquariumFishAction, sellAquariumAction } from '@/app/actions/aquarium'
import { FISH_EMOJI, fishEnergy, fishSellPrice, type AquaFish, type MyAquarium } from '@/lib/aquarium'
import { FishTank } from './fish-tank'
import { SpeciesAquariumPanel } from '@/components/species/aquarium-species'
import type { AquaCreature, MySpeciesAquarium } from '@/lib/species'
import type { Lang } from '@/lib/i18n'
import { GuideSpot, guideOff, setGuideOff, type GuideLabels } from '@/components/guide-spot'
import { diverFeedAction } from '@/app/actions/decor'
import type { MyDecor } from '@/lib/decor'
import { makeT } from '@/lib/i18n'
import { DecorShop } from './decor-shop'

/** Texts for the first-time guide (steps 2–4; step 1 is on the fishing results). */
export type AquaGuideTexts = { labels: GuideLabels; add: string; pick: string; feed: string }

export type AquaLabels = Record<
  | 'balance' | 'rule' | 'empty' | 'add' | 'addCost' | 'pickTitle' | 'pickEmpty' | 'goFish' | 'addThis' | 'close'
  | 'feed' | 'full' | 'left' | 'hungry' | 'strength' | 'memorial' | 'died' | 'added' | 'd' | 'h' | 'm' | 'alive'
  | 'sell' | 'sellTitle' | 'sellText' | 'sellLeft' | 'sellNone' | 'sellYes' | 'cancel' | 'sold',
  string
>

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? `{${k}}`))

/**
 * My Aquarium (migration 0030): the tank, a card for each living fish with
 * its time left and a Feed button (a red "−3" floats up and food drops into
 * the water), "Add a fish" from the fish caught in Kanji Fishing, and the
 * memorial for fish that died. The database decides prices and times.
 */
export function AquariumView({
  initial, labels: L, locale, special, lang, guide, decor: decorInitial, autoFed,
}: {
  initial: MyAquarium
  labels: AquaLabels
  locale: string
  /** event creatures (migration 0035); null before it is run */
  special?: MySpeciesAquarium | null
  lang: Lang
  /** first-time guided arrows (shown until the first fish is added) */
  guide?: AquaGuideTexts
  /** decorations (migration 0040); null before it is run */
  decor?: MyDecor | null
  /** the auto-feeder fed this fish when the page opened (migration 0040) */
  autoFed?: string | null
}) {
  const [decor, setDecor] = useState<MyDecor | null>(decorInitial ?? null)
  const [shopOpen, setShopOpen] = useState(false)
  const [diverKey, setDiverKey] = useState(0)
  const dt = makeT(lang) as unknown as (k: string, v?: Record<string, string | number>) => string
  const [data, setData] = useState(initial)
  const [sp, setSp] = useState<MySpeciesAquarium | null>(special ?? null)
  const [spFeedKey, setSpFeedKey] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(() => (autoFed ? (makeT(lang) as unknown as (k: string, v?: Record<string, string | number>) => string)('dec.autoFed', { word: autoFed, h: 4 }) : ''))
  const [pops, setPops] = useState<{ key: number; fish: number; cost: number }[]>([])
  const [pending, start] = useTransition()
  // selling (migration 0038): the fish or creature waiting for "Are you sure?"
  const [selling, setSelling] = useState<{ kind: 'fish' | 'creature'; id: number; word: string; price: number } | null>(null)
  // the server clock can differ from the phone's clock
  const [skew] = useState(() => Date.parse(initial.now) - Date.now())
  // guided arrows: only for players who never added a fish (checked after load: it uses this phone's memory)
  const [guideOn, setGuideOn] = useState(false)
  useEffect(() => {
    if (guide && initial.fish.length === 0 && initial.catches.length > 0 && !guideOff()) setGuideOn(true)
  }, [guide, initial.fish.length, initial.catches.length])
  const endGuide = (how: 'skip' | 'done') => {
    setGuideOff(how)
    setGuideOn(false)
  }

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const t = now + skew
  const s = data.settings
  const leftMs = (f: AquaFish) => Date.parse(f.fed_until) - t
  const living = data.fish.filter((f) => leftMs(f) > 0)
  const dead = data.fish.filter((f) => leftMs(f) <= 0)

  function dur(ms: number) {
    const min = Math.max(0, Math.floor(ms / 60000))
    const d = Math.floor(min / 1440)
    const h = Math.floor((min % 1440) / 60)
    const m = min % 60
    if (d > 0) return h > 0 ? `${fill(L.d, { n: d })} ${fill(L.h, { n: h })}` : fill(L.d, { n: d })
    if (h > 0) return m > 0 ? `${fill(L.h, { n: h })} ${fill(L.m, { n: m })}` : fill(L.h, { n: h })
    if (min > 0) return fill(L.m, { n: m })
    return `${Math.max(0, Math.ceil(ms / 1000))} s`
  }

  function feed(f: AquaFish) {
    setError('')
    if (guideOn) endGuide('done')
    start(async () => {
      const r = await feedAquariumFishAction(f.id)
      if (!r.ok) return setError(r.error)
      const key = Date.now()
      setPops((p) => [...p, { key, fish: f.id, cost: r.data.cost }])
      window.setTimeout(() => setPops((p) => p.filter((x) => x.key !== key)), 1400)
      setData((d) => ({ ...d, balance: r.data.balance, fish: d.fish.map((x) => (x.id === f.id ? r.data.fish : x)) }))
    })
  }

  function add(catchId: number) {
    setError('')
    start(async () => {
      const r = await addAquariumFishAction(catchId)
      if (!r.ok) return setError(r.error)
      setData((d) => ({
        ...d,
        balance: r.data.balance,
        fish: [...d.fish, r.data.fish],
        catches: d.catches.filter((c) => c.id !== catchId),
      }))
      setPicking(false)
      setNotice(fill(L.added, { word: r.data.fish.word }))
      window.setTimeout(() => setNotice(''), 3000)
    })
  }

  const sell = data.sell
  // per_day -1 = unlimited (0043), 0 = selling off
  const sellUnlimited = !!sell && sell.per_day < 0
  const sellOn = !!sell && sell.per_day !== 0
  const sellsLeft = sell ? (sellUnlimited ? Infinity : Math.max(0, sell.per_day - sell.sold_today)) : 0
  const askSellCreature = sell && sellOn
    ? (c: AquaCreature, name: string) => {
        setError('')
        setSelling({ kind: 'creature', id: c.id, word: name, price: Math.max(0, sell.prices[c.species.rarity] ?? 0) })
      }
    : undefined

  function confirmSell() {
    if (!selling) return
    const x = selling
    setError('')
    start(async () => {
      const r = await sellAquariumAction(x.kind, x.id)
      setSelling(null)
      if (!r.ok) return setError(r.error)
      setData((d) => ({ ...d, balance: r.data.balance, sell: r.data.sell, fish: x.kind === 'fish' ? d.fish.filter((f) => f.id !== x.id) : d.fish }))
      if (x.kind === 'creature') setSp((p) => (p ? { ...p, tank: p.tank.filter((c) => c.id !== x.id) } : p))
      setNotice(fill(L.sold, { word: x.word, n: r.data.price }))
      window.setTimeout(() => setNotice(''), 4000)
    })
  }

  const fullAt = (f: AquaFish) => leftMs(f) + s.feed_hours * 3600_000 > s.max_hours * 3600_000 + 60_000
  const feedKey = Math.max(pops.length ? pops[pops.length - 1].key : 0, spFeedKey, diverKey)

  // the diver feeds every hungry fish (migration 0040)
  function diverFeed() {
    setError('')
    start(async () => {
      const r = await diverFeedAction()
      if (!r.ok) return setError(r.error)
      if (r.data.aquarium) setData(r.data.aquarium)
      if (decor) setDecor({ ...decor, balance: r.data.aquarium?.balance ?? decor.balance })
      if (r.data.fed > 0) setDiverKey(Date.now())
      setNotice(
        r.data.fed > 0
          ? dt('dec.diverFed', { n: r.data.fed, c: r.data.cost }) + (r.data.short ? ' ' + dt('dec.diverShort') : '')
          : r.data.short ? dt('dec.diverShort') : dt('dec.diverNone'),
      )
      window.setTimeout(() => setNotice(''), 3500)
    })
  }
  const tankFish = living.map((f) => ({
    ...f,
    energy: fishEnergy(leftMs(f), s.feed_hours * 3600_000, f.feeds),
    // thermometer (migration 0040): hours left shown above the fish
    hoursLeft: s.thermometer ? Math.max(0, Math.floor(leftMs(f) / 3600_000)) : undefined,
  }))

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[#FFF3BF] px-3 py-1 text-sm font-bold text-[#E67700] ring-1 ring-[#FFD43B]" data-testid="aq-balance">
          🪙 {fill(L.balance, { n: data.balance.toLocaleString(locale) })}
        </span>
        <span className="text-xs text-ink/60">{fill(L.alive, { n: living.length })}</span>
      </div>

      <div className="mt-3">
        <FishTank
          fish={tankFish}
          feedKey={feedKey}
          species={sp?.tank}
          decor={decor}
          onDiver={diverFeed}
          diverLabel={dt('dec.diverTap')}
          diverBusy={pending}
        >
          {living.length === 0 && !sp?.tank.length && (
            <p className="absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-xl bg-white/85 p-3 text-center text-sm text-ink" data-testid="aq-empty">
              {L.empty}
            </p>
          )}
        </FishTank>
      </div>

      {decor && (
        <>
          <button
            type="button"
            onClick={() => setShopOpen((o) => !o)}
            className={`decor-btn mt-3 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-base font-bold transition active:scale-95 ${
              shopOpen ? 'decor-btn-open text-indigo ring-1 ring-sand' : 'text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.25)]'
            }`}
            aria-expanded={shopOpen}
            data-testid="decor-open"
          >
            <span className="decor-btn-brush text-xl" aria-hidden>🎨</span>
            {dt(shopOpen ? 'dec.close' : 'dec.open')}
            {!shopOpen && (
              <span className="relative ml-0.5 inline-block h-3 w-3" aria-hidden>
                <span className="decor-btn-spark absolute inset-0 text-[11px] leading-none">✨</span>
              </span>
            )}
          </button>
          {decor.placed.diver && <span className="ml-2 text-xs text-ink/60">🤿 {dt('dec.diverTap')}</span>}
          {shopOpen && (
            <DecorShop
              decor={decor}
              lang={lang}
              locale={locale}
              onChange={(d) => {
                setDecor(d)
                if (d.aquarium) setData(d.aquarium)
                else setData((x) => ({ ...x, balance: d.balance }))
              }}
            />
          )}
        </>
      )}

      <p className="mt-2 text-xs text-ink/60" data-testid="aq-rule">
        {fill(L.rule, { cost: s.feed_cost, time: dur(s.feed_hours * 3600_000), max: dur(s.max_hours * 3600_000) })}
      </p>

      {error && (
        <p className="mt-3 rounded-xl bg-coral/10 px-3 py-2 text-sm text-coral" role="alert" data-testid="aq-error">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-3 rounded-xl bg-[#E6FCF5] px-3 py-2 text-sm font-semibold text-[#087F5B]" role="status" data-testid="aq-notice">
          {notice}
        </p>
      )}

      <ul className="mt-3 grid gap-2.5 sm:grid-cols-2" data-testid="aq-list">
        {living.map((f) => {
          const ms = leftMs(f)
          const hungry = ms < 12 * 3600_000
          const pct = Math.max(2, Math.min(100, (ms / (s.max_hours * 3600_000)) * 100))
          const full = fullAt(f)
          return (
            <li key={f.id} className="relative rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand" data-testid={`aq-fish-${f.id}`}>
              <div className="flex items-center gap-3">
                <span className={`text-3xl ${f.golden ? 'drop-shadow-[0_0_6px_rgba(255,212,59,0.9)]' : ''}`} aria-hidden>
                  {FISH_EMOJI[f.level]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-lg leading-tight text-ink" lang="ja">
                    {f.golden && '✨'}
                    {f.word} <span className="text-xs font-normal text-ink/50">{f.reading}</span>
                  </p>
                  <p className="text-xs text-ink/60">
                    {f.level} · {f.kg} kg · <span className="font-semibold text-indigo">💪 {fill(L.strength, { n: f.feeds })}</span>
                  </p>
                </div>
                <div className="relative">
                  <button
                    type="button"
                    disabled={pending || full}
                    onClick={() => feed(f)}
                    className="rounded-xl bg-gradient-to-b from-[#FFA94D] to-[#E8590C] px-3 py-2 text-sm font-bold text-white shadow-sm transition active:scale-[0.95] disabled:opacity-50"
                    data-testid={`aq-feed-${f.id}`}
                  >
                    {full ? L.full : `🍤 ${fill(L.feed, { n: s.feed_cost })}`}
                  </button>
                  {pops
                    .filter((p) => p.fish === f.id)
                    .map((p) => (
                      <span
                        key={p.key}
                        className="pointer-events-none absolute -top-2 right-1 text-lg font-black text-coral motion-safe:animate-minus-up"
                        data-testid="aq-minus"
                      >
                        −{p.cost}
                      </span>
                    ))}
                </div>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand/40">
                <span
                  className={`block h-2 rounded-full transition-all duration-700 ${hungry ? 'bg-coral' : 'bg-gradient-to-r from-[#38D9A9] to-[#0CA678]'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className={`text-xs ${hungry ? 'font-bold text-coral' : 'text-ink/60'}`} data-testid={`aq-left-${f.id}`}>
                  ⏳ {fill(L.left, { t: dur(ms) })}
                  {hungry && ` · ${L.hungry}`}
                </p>
                {sell && sellOn && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      setError('')
                      setSelling({ kind: 'fish', id: f.id, word: f.word, price: fishSellPrice(sell, f) })
                    }}
                    className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-[#E67700] ring-1 ring-[#FFD43B] transition hover:bg-[#FFF3BF] active:scale-[0.95] disabled:opacity-50"
                    data-testid={`aq-sell-${f.id}`}
                  >
                    {fill(L.sell, { n: fishSellPrice(sell, f) })}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {sp && (
        <SpeciesAquariumPanel
          data={sp}
          onChange={setSp}
          onFed={() => setSpFeedKey(Date.now())}
          lang={lang}
          sellPrices={sell && sellOn ? sell.prices : undefined}
          onSell={askSellCreature}
        />
      )}

      <button
        type="button"
        onClick={() => {
          setError('')
          setPicking(true)
        }}
        className="mt-4 w-full rounded-2xl bg-gradient-to-r from-[#22B8CF] to-[#0B7285] px-4 py-3 text-base font-bold text-white shadow-sm transition active:scale-[0.98]"
        data-testid="aq-add"
      >
        ➕ {L.add} <span className="text-sm font-medium text-white/85">({fill(L.addCost, { n: s.fish_cost })})</span>
      </button>

      {dead.length > 0 && (
        <details className="mt-5 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand" data-testid="aq-memorial">
          <summary className="cursor-pointer font-heading text-ink">
            {L.memorial} ({dead.length})
          </summary>
          <ul className="mt-2 space-y-1 text-sm text-ink/70">
            {dead.map((f) => (
              <li key={f.id} className="flex items-center gap-2">
                <span className="grayscale" aria-hidden>{FISH_EMOJI[f.level]}</span>
                <span lang="ja">{f.word}</span>
                <span className="text-xs text-ink/50">
                  💪 {f.feeds} · {fill(L.died, { date: new Date(f.fed_until).toLocaleDateString(locale) })}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {picking && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/50 p-3 sm:items-center" onClick={() => setPicking(false)} role="dialog" aria-modal="true">
          <div
            className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl bg-paper p-4 shadow-2xl motion-safe:animate-fade-in"
            onClick={(e) => e.stopPropagation()}
            data-testid="aq-picker"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg text-ink">{L.pickTitle}</h2>
              <button type="button" onClick={() => setPicking(false)} className="rounded-full px-2 text-ink/60" aria-label={L.close}>
                ✕
              </button>
            </div>
            <p className="mt-1 text-xs text-ink/60">🪙 {fill(L.balance, { n: data.balance.toLocaleString(locale) })}</p>
            {error && (
              <p className="mt-2 rounded-xl bg-coral/10 px-3 py-2 text-sm text-coral" role="alert">
                {error}
              </p>
            )}
            {data.catches.length === 0 ? (
              <div className="mt-4 text-center">
                <p className="text-sm text-ink/70" data-testid="aq-pick-empty">{L.pickEmpty}</p>
                <Link href="/fishing" className="mt-3 inline-block rounded-xl bg-[#0B7285] px-4 py-2 text-sm font-bold text-white">
                  {L.goFish}
                </Link>
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.catches.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-xl bg-white p-2.5 ring-1 ring-sand" data-testid={`aq-catch-${c.id}`}>
                    <span className="text-2xl" aria-hidden>{FISH_EMOJI[c.level]}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-heading text-ink" lang="ja">
                        {c.golden && '✨'}
                        {c.word} <span className="text-xs text-ink/50">{c.reading}</span>
                      </p>
                      <p className="text-xs text-ink/60">{c.level} · {c.kg} kg</p>
                    </div>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => add(c.id)}
                      className="rounded-xl bg-[#0B7285] px-3 py-1.5 text-sm font-bold text-white transition active:scale-[0.95] disabled:opacity-50"
                      data-testid={`aq-add-${c.id}`}
                    >
                      {fill(L.addThis, { n: s.fish_cost })}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {selling && sell && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/50 p-3 sm:items-center" onClick={() => setSelling(null)} role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl bg-paper p-5 text-center shadow-2xl motion-safe:animate-fade-in" onClick={(e) => e.stopPropagation()} data-testid="aq-sell-confirm">
            <p className="text-4xl" aria-hidden>💰</p>
            <h2 className="mt-1 font-heading text-xl text-ink" lang="ja">{fill(L.sellTitle, { word: selling.word })}</h2>
            <p className="mt-1 text-sm text-ink/70">{fill(L.sellText, { n: selling.price })}</p>
            {!sellUnlimited && (
              <p className={`mt-2 text-xs ${sellsLeft > 0 ? 'text-ink/50' : 'font-bold text-coral'}`} data-testid="aq-sell-left">
                {sellsLeft > 0 ? fill(L.sellLeft, { n: sellsLeft, max: sell.per_day }) : L.sellNone}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setSelling(null)} className="flex-1 rounded-xl border border-sand py-2.5 text-sm">
                {L.cancel}
              </button>
              <button
                type="button"
                disabled={pending || sellsLeft === 0}
                onClick={confirmSell}
                className="flex-1 rounded-xl bg-gradient-to-b from-[#FFD43B] to-[#F59F00] py-2.5 text-sm font-bold text-ink shadow-sm transition active:scale-[0.97] disabled:opacity-50"
                data-testid="aq-sell-yes"
              >
                {L.sellYes} +{selling.price}
              </button>
            </div>
          </div>
        </div>
      )}

      {guideOn && guide && (() => {
        const first = data.fish[0]
        const spot =
          first
            ? { step: 4, target: `aq-feed-${first.id}`, text: guide.feed }
            : picking && data.catches[0]
              ? { step: 3, target: `aq-add-${data.catches[0].id}`, text: fill(guide.pick, { n: s.fish_cost }) }
              : picking
                ? null
                : { step: 2, target: 'aq-add', text: guide.add }
        return spot ? (
          <GuideSpot
            key={spot.step}
            {...spot}
            total={4}
            labels={guide.labels}
            onSkip={() => endGuide('skip')}
            onDone={spot.step === 4 ? () => endGuide('done') : undefined}
          />
        ) : null
      })()}
    </div>
  )
}

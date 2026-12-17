'use client'

// Ikouzen part 2: search + quick buttons, day plan, my events and special
// offers ("added by you" + smart "Look on" links), best this season,
// onsen, drives, parks, fruit picking, roadside stations, rainy-day ideas
// and saved places. Places come from OpenStreetMap via the phone.

import { useEffect, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import type { DictKey, makeT } from '@/lib/i18n'
import type { Forecast } from '@/lib/ikouzen/data'
import { KIND_EMOJI, googleUrl, loadPlaces, routeUrl, tiktokUrl, type Place, type PlaceKind } from '@/lib/ikouzen/places'
import { halfToMonth, seasonNow } from '@/lib/ikouzen/season'
import { addItem, addPlan, deleteItem, deletePlan, toggleSave, type IkzItem, type IkzLists, type IkzProfile } from '@/app/ikouzen/actions'

type T = ReturnType<typeof makeT>

export interface OutingsData {
  today: string
  forecast: Forecast | null
  lists: IkzLists
  pref: string | null
}

const dateOf = (s: string) => new Date(s + 'T12:00:00+09:00')
const addDays = (s: string, n: number) => {
  const d = dateOf(s)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
/** Next Saturday (today if it is Saturday). */
const nextSat = (today: string) => addDays(today, (6 - dateOf(today).getUTCDay() + 7) % 7)

export const fmtMin = (t: T, m: number) =>
  m < 60 ? t('ikz2.min', { n: String(m) }) : t('ikz2.hmin', { h: String(Math.floor(m / 60)), m: String(m % 60).padStart(2, '0') })

const fmtDay = (loc: string, s: string) => dateOf(s).toLocaleDateString(loc, { weekday: 'short', month: 'short', day: 'numeric' })

function dayWx(f: Forecast | null, d: string) {
  return f?.days.find((x) => x.date === d) ?? null
}

/** Extra alert lines for the Alerts box: my events/offers and plan stops soon. */
export function outingAlerts(t: T, loc: string, o: OutingsData): string[] {
  const out: string[] = []
  const soon = [o.today, addDays(o.today, 1), addDays(o.today, 2)]
  for (const i of o.lists.items) {
    if (i.kind !== 'event' || !soon.includes(i.starts)) continue
    const w = dayWx(o.forecast, i.starts)
    const day = i.starts === o.today ? t('ikz2.today') : fmtDay(loc, i.starts)
    out.push(t('ikz2.alertEvent', { title: i.title, day, wx: w ? (w.rain >= 50 ? t('ikz2.rainPct', { n: String(w.rain) }) : t('ikz2.dryPct', { n: String(w.rain) })) : '' }))
  }
  const rainyPlanDays = new Set(o.lists.plan.filter((p) => soon.includes(p.day) && (dayWx(o.forecast, p.day)?.rain ?? 0) >= 50).map((p) => p.day))
  for (const d of rainyPlanDays) out.push(t('ikz2.alertPlanRain', { day: d === o.today ? t('ikz2.today') : fmtDay(loc, d), n: String(dayWx(o.forecast, d)?.rain ?? 0) }))
  return out
}

const INDOOR: PlaceKind[] = ['museum', 'aquarium', 'mall', 'cinema']

/** Album link that opens "Add photos" with the category and place filled in. */
const PHOTO_CAT: Record<string, string> = { onsen: 'onsen', sento: 'onsen', park: 'park', zoo: 'park', lake: 'park', fall: 'park', fruit: 'food', michi: 'drive', view: 'drive' }
const photoLink = (kind: string, name: string) => `/ikouzen/album?add=1&cat=${PHOTO_CAT[kind] ?? 'other'}&place=${encodeURIComponent(name.slice(0, 60))}`

export function Outings({ t, lang, loc, profile, o }: { t: T; lang: string; loc: string; profile: IkzProfile; o: OutingsData }) {
  const router = useRouter()
  const [places, setPlaces] = useState<Place[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [more, setMore] = useState<Record<string, boolean>>({})
  const [form, setForm] = useState<null | 'event' | 'offer' | 'plan'>(null)
  const [planFor, setPlanFor] = useState<{ title: string; lat: number | null; lon: number | null } | null>(null)
  const [hearts, setHearts] = useState<Set<string>>(() => new Set(o.lists.saved.map((s) => s.key)))
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, start] = useTransition()

  useEffect(() => setHearts(new Set(o.lists.saved.map((s) => s.key))), [o.lists.saved])
  useEffect(() => {
    if (profile.lat == null || profile.lon == null) return
    let live = true
    setFailed(false)
    loadPlaces(profile.lat, profile.lon, lang)
      .then((p) => live && setPlaces(p))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [profile.lat, profile.lon, lang, tries])

  const ql = q.trim().toLowerCase()
  const kindName = (k: string) => t(`ikz2.k.${k}` as DictKey)
  const hit = (s: string) => !ql || s.toLowerCase().includes(ql)
  const placeHit = (p: Place) => hit(p.name) || hit(kindName(p.kind))
  const of = (kinds: PlaceKind[], f?: (p: Place) => boolean) => (places ?? []).filter((p) => kinds.includes(p.kind) && (!f || f(p)) && placeHit(p))
  const today = o.forecast?.days[0]
  const rainyToday = (today?.rain ?? 0) >= 50
  const town = profile.home_name ?? ''
  const pref = o.pref ?? ''
  const year = o.today.slice(0, 4)
  const month = String(Number(o.today.slice(5, 7)))

  const done = (r: string | null, ok?: string) => {
    if (r === null) {
      setMsg(ok ?? null)
      setForm(null)
      setPlanFor(null)
      router.refresh()
    } else setMsg(t(r === 'too_many' ? 'ikz2.tooMany' : r === 'invalid' ? 'ikz2.invalid' : 'ikz.wxError'))
  }

  const heart = (p: { key: string; name: string; kind: string; lat: number; lon: number }) => {
    const on = !hearts.has(p.key)
    setHearts((h) => {
      const n = new Set(h)
      if (on) n.add(p.key)
      else n.delete(p.key)
      return n
    })
    start(async () => done(await toggleSave(p)))
  }

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const placeRows = (id: string, list: Place[], label?: (p: Place) => string) => {
    const shown = list.slice(0, more[id] ? 15 : 5)
    return (
      <>
        {shown.map((p) => (
          <div key={p.key}>
            <div className="ikz-row" data-testid="ikz-place" onClick={() => setOpen(open === p.key ? null : p.key)}>
              <span className="ikz-ri">{KIND_EMOJI[p.kind]}</span>
              <span className="ikz-rm">
                <b>{label ? label(p) : p.name}</b>
                <small>
                  {kindName(p.kind)} · {p.km} km{p.fee ? ` · ${p.fee === 'free' ? t('ikz2.free') : p.fee}` : ''}
                </small>
              </span>
              <span className="ikz-rr">
                {fmtMin(t, p.min)}
                <button
                  className={`ikz-heart${hearts.has(p.key) ? ' on' : ''}`}
                  aria-label={t('ikz2.save')}
                  data-testid="ikz-heart"
                  onClick={(e) => {
                    e.stopPropagation()
                    heart(p)
                  }}
                >
                  {hearts.has(p.key) ? '♥' : '♡'}
                </button>
              </span>
            </div>
            {open === p.key ? (
              <div className="ikz-rd" data-testid="ikz-place-detail">
                {p.hours ? <div>🕘 {p.hours}</div> : null}
                {p.web ? <div><a href={p.web} target="_blank" rel="noopener noreferrer">🔗 {t('ikz2.website')}</a></div> : null}
                <div className="ikz-btns">
                  <a className="ikz-btn" href={routeUrl(p.lat, p.lon)} target="_blank" rel="noopener noreferrer" data-testid="ikz-route">🚗 {t('ikz2.route')}</a>
                  <button className="ikz-btn ikz-btn2" onClick={() => { setPlanFor({ title: p.name, lat: p.lat, lon: p.lon }); setForm('plan'); setTimeout(() => go('ikz-s-plan'), 50) }} data-testid="ikz-to-plan">＋ {t('ikz2.toPlan')}</button>
                  <a className="ikz-btn ikz-btn2" href={photoLink(p.kind, p.name)} data-testid="ikz-place-photo">📷 {t('ikz4.addPhoto')}</a>
                </div>
                <small className="ikz-src">{t('ikz2.driveNote')}</small>
              </div>
            ) : null}
          </div>
        ))}
        {list.length > 5 && !more[id] ? (
          <button className="ikz-morebtn" onClick={() => setMore({ ...more, [id]: true })}>{t('ikz2.showMore', { n: String(Math.min(list.length, 15) - 5) })}</button>
        ) : null}
        {!list.length ? <p className="ikz-empty">{ql ? t('ikz2.noMatch') : t('ikz2.nonePlaces')}</p> : null}
      </>
    )
  }

  const itemRows = (kind: 'event' | 'offer') => {
    const list = o.lists.items.filter((i) => i.kind === kind && (hit(i.title) || hit(i.place ?? '') || hit(i.note ?? '')))
    return list.length ? list.map((i) => <ItemRow key={i.id} t={t} loc={loc} i={i} f={o.forecast} onDelete={() => start(async () => done(await deleteItem(i.id)))} />) : (
      <p className="ikz-empty">{t(kind === 'event' ? 'ikz2.noEvents' : 'ikz2.noOffers')}</p>
    )
  }

  const links = (list: [string, string][]) => (
    <div className="ikz-links">
      {t('ikz2.lookOn')}
      {list.map(([label, url]) => (
        <a key={label} href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a>
      ))}
    </div>
  )

  const season = seasonNow(dateOf(o.today), profile.zone).filter((s) => hit(t(`ikz.s.${s.id}` as DictKey)))
  const planDays = [...new Set(o.lists.plan.map((p) => p.day))]
  const indoor = of(INDOOR)
  const loading = places === null && !failed

  const rainySec = (
    <Sec id="ikz-s-rainy" title={t('ikz2.rainy')} testid="ikz-rainy">
      {rainyToday ? <div className="ikz-tip2">☔ {t('ikz2.rainyToday', { n: String(today?.rain ?? 0) })}</div> : null}
      {places ? placeRows('rainy', indoor) : null}
    </Sec>
  )

  return (
    <div data-testid="ikz-outings">
      <div className="ikz-find">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ikz2.searchPh')} data-testid="ikz-find" />
        {q ? <button onClick={() => setQ('')} aria-label="clear">✕</button> : null}
      </div>
      <div className="ikz-chips">
        {([
          ['plan', '🗓️'], ['offers', '🏷️'], ['events', '🎆'], ['season', '🌸'], ['onsen', '♨️'], ['drives', '🚗'],
          ['parks', '🌳'], ['rainy', '☔'], ['fruit', '🍓'], ['michi', '🛣️'], ['saved', '♥'],
        ] as const).map(([id, e]) => (
          <button key={id} onClick={() => go(`ikz-s-${id}`)}>{e} {t(`ikz2.q.${id}` as DictKey)}</button>
        ))}
      </div>
      {msg ? <p className="ikz-msg">{msg}</p> : null}
      {loading ? <p className="ikz-empty" data-testid="ikz-places-loading">{t('ikz2.loading')}</p> : null}
      {failed ? (
        <p className="ikz-err" data-testid="ikz-places-error">
          {t('ikz2.placesFail')} <button className="ikz-q" onClick={() => setTries(tries + 1)}>{t('ikz2.retry')}</button>
        </p>
      ) : null}

      {/* ---------------- plan ---------------- */}
      <Sec id="ikz-s-plan" title={t('ikz2.plan')} testid="ikz-plan"
        right={<button className="ikz-add" onClick={() => { setPlanFor(null); setForm(form === 'plan' ? null : 'plan') }} data-testid="ikz-plan-add">＋ {t('ikz2.addStop')}</button>}>
        {form === 'plan' ? (
          <PlanForm t={t} today={o.today} def={nextSat(o.today)} preset={planFor} busy={busy}
            onSave={(s) => start(async () => done(await addPlan(s), t('ikz.saved')))} onCancel={() => setForm(null)} />
        ) : null}
        {planDays.length ? planDays.map((d) => {
          const w = dayWx(o.forecast, d)
          return (
            <div key={d} className="ikz-planday" data-testid="ikz-planday">
              <div className="ikz-pdh">
                <b>{fmtDay(loc, d)}</b>
                {w ? <span className={w.rain >= 50 ? 'ikz-wet' : ''}>{w.max}°/{w.min}° · ☔ {w.rain}%</span> : null}
              </div>
              {o.lists.plan.filter((p) => p.day === d).map((p) => (
                <div key={p.id} className="ikz-plan" data-testid="ikz-stop">
                  <b>{p.time ?? '—'}</b>
                  <span>{p.title}</span>
                  {p.lat != null && p.lon != null ? <a href={routeUrl(p.lat, p.lon)} target="_blank" rel="noopener noreferrer">🚗</a> : null}
                  <button className="ikz-x" aria-label={t('ikz.remove')} onClick={() => start(async () => done(await deletePlan(p.id)))}>✕</button>
                </div>
              ))}
              {w && w.rain >= 50 ? <div className="ikz-tip2">☔ {t('ikz2.planRain', { n: String(w.rain) })}</div> : null}
            </div>
          )
        }) : form !== 'plan' ? <p className="ikz-empty">{t('ikz2.noPlan')}</p> : null}
      </Sec>

      {rainyToday ? rainySec : null}

      {/* ---------------- offers ---------------- */}
      <Sec id="ikz-s-offers" title={t('ikz2.offers')} testid="ikz-offers"
        right={<button className="ikz-add" onClick={() => setForm(form === 'offer' ? null : 'offer')} data-testid="ikz-offer-add">＋ {t('ikz2.add')}</button>}>
        {links([
          [t('ikz2.l.cityOffers'), googleUrl(`${town} キャンペーン 割引 ${year}`)],
          [t('ikz2.l.onsenDeals'), googleUrl(`${pref} 日帰り温泉 クーポン`)],
          [t('ikz2.l.museumFree'), googleUrl(`${pref} 美術館 博物館 無料の日`)],
          [t('ikz2.l.tiktokFood'), tiktokUrl(`${town} グルメ`)],
        ])}
        {form === 'offer' ? <ItemForm t={t} kind="offer" today={o.today} busy={busy} onSave={(i) => start(async () => done(await addItem(i), t('ikz.saved')))} onCancel={() => setForm(null)} /> : null}
        {itemRows('offer')}
      </Sec>

      {/* ---------------- events ---------------- */}
      <Sec id="ikz-s-events" title={t('ikz2.events')} testid="ikz-events"
        right={<button className="ikz-add" onClick={() => setForm(form === 'event' ? null : 'event')} data-testid="ikz-event-add">＋ {t('ikz2.add')}</button>}>
        {links([
          [t('ikz2.l.fireworks'), googleUrl(`${pref} 花火大会 ${year}`)],
          [t('ikz2.l.festivals'), googleUrl(`${town} 祭り ${month}月`)],
          [t('ikz2.l.cityEvents'), googleUrl(`${town} イベント 今週末`)],
          [t('ikz2.l.tiktok'), tiktokUrl(`${town} イベント`)],
        ])}
        {form === 'event' ? <ItemForm t={t} kind="event" today={o.today} busy={busy} onSave={(i) => start(async () => done(await addItem(i), t('ikz.saved')))} onCancel={() => setForm(null)} /> : null}
        {itemRows('event')}
      </Sec>

      {/* ---------------- season ---------------- */}
      <Sec id="ikz-s-season" title={t('ikz2.season')} testid="ikz-season">
        {season.map((s) => {
          const m = halfToMonth(s.start)
          const when = s.state === 'now' ? t('ikz2.inSeason') : t(m.late ? 'ikz2.fromLate' : 'ikz2.fromEarly', { m: new Date(2026, m.month - 1, 1).toLocaleDateString(loc, { month: 'short' }) })
          return (
            <a key={s.id} className="ikz-row" href={googleUrl(`${pref} ${s.jp}`)} target="_blank" rel="noopener noreferrer" data-testid="ikz-season-item">
              <span className="ikz-ri">{s.emoji}</span>
              <span className="ikz-rm"><b>{t(`ikz.s.${s.id}` as DictKey)}</b><small>{t('ikz2.seasonLook')}</small></span>
              <span className={`ikz-rr${s.state === 'now' ? ' ikz-g' : ''}`}>{when}</span>
            </a>
          )
        })}
        {!season.length ? <p className="ikz-empty">{t('ikz2.noMatch')}</p> : null}
      </Sec>

      {places ? (
        <>
          <Sec id="ikz-s-onsen" title={t('ikz2.onsen')} testid="ikz-onsen">{placeRows('onsen', of(['onsen', 'sento']))}</Sec>
          <Sec id="ikz-s-drives" title={t('ikz2.drives')} testid="ikz-drives">
            {placeRows('drives', of(['view', 'lake', 'fall'], (p) => p.km >= 12), (p) => t('ikz2.driveTo', { name: p.name }))}
          </Sec>
          <Sec id="ikz-s-parks" title={t('ikz2.parks')} testid="ikz-parks">
            {placeRows('parks', of(['park', 'zoo']).sort((a, b) => Number(b.notable) - Number(a.notable) || a.km - b.km))}
          </Sec>
          <Sec id="ikz-s-fruit" title={t('ikz2.fruit')} testid="ikz-fruit">
            {placeRows('fruit', of(['fruit']))}
            {links([[t('ikz2.l.fruit'), googleUrl(`${pref} 果物狩り ${month}月`)]])}
          </Sec>
          <Sec id="ikz-s-michi" title={t('ikz2.michi')} testid="ikz-michi">{placeRows('michi', of(['michi']))}</Sec>
        </>
      ) : null}

      {rainyToday ? null : rainySec}

      {/* ---------------- saved ---------------- */}
      <Sec id="ikz-s-saved" title={t('ikz2.saved')} testid="ikz-saved">
        {o.lists.saved.filter((s) => hit(s.name)).map((s) => (
          <div key={s.key} className="ikz-row" data-testid="ikz-saved-item">
            <span className="ikz-ri">{KIND_EMOJI[s.kind as PlaceKind] ?? '📍'}</span>
            <span className="ikz-rm"><b>{s.name}</b><small>{kindName(s.kind)}</small></span>
            <span className="ikz-rr">
              <a href={photoLink(s.kind, s.name)} aria-label={t('ikz4.addPhoto')} data-testid="ikz-saved-photo">📷</a>
              <a href={routeUrl(s.lat, s.lon)} target="_blank" rel="noopener noreferrer">🚗</a>
              <button className="ikz-heart on" aria-label={t('ikz.remove')} onClick={() => heart(s)}>♥</button>
            </span>
          </div>
        ))}
        {!o.lists.saved.length ? <p className="ikz-empty">{t('ikz2.noSaved')}</p> : null}
      </Sec>
      <p className="ikz-src">{t('ikz2.osmNote')}</p>
    </div>
  )
}

function Sec({ id, title, right, testid, children }: { id: string; title: string; right?: ReactNode; testid: string; children: ReactNode }) {
  return (
    <section id={id} data-testid={testid} className="ikz-block">
      <div className="ikz-sec"><b>{title}</b>{right}</div>
      <div className="ikz-list">{children}</div>
    </section>
  )
}

function ItemRow({ t, loc, i, f, onDelete }: { t: T; loc: string; i: IkzItem; f: Forecast | null; onDelete: () => void }) {
  const w = dayWx(f, i.starts)
  const when = `${fmtDay(loc, i.starts)}${i.ends && i.ends !== i.starts ? ` – ${fmtDay(loc, i.ends)}` : ''}${i.time ? ` · ${i.time}` : ''}`
  return (
    <div className="ikz-row" data-testid="ikz-item">
      <span className="ikz-ri">{i.kind === 'event' ? '🎆' : '🏷️'}</span>
      <span className="ikz-rm">
        <b>{i.title}<span className="ikz-mine">{t('ikz2.mine')}</span></b>
        <small>{when}{i.place ? ` · ${i.place}` : ''}{i.note ? ` · ${i.note}` : ''}</small>
      </span>
      <span className="ikz-rr">
        {w ? <span className={w.rain >= 50 ? 'ikz-wet' : 'ikz-g'}>☔ {w.rain}%</span> : null}
        {i.link ? <a href={i.link} target="_blank" rel="noopener noreferrer" aria-label="link">↗</a> : null}
        <button className="ikz-x" aria-label={t('ikz.remove')} onClick={onDelete} data-testid="ikz-item-del">✕</button>
      </span>
    </div>
  )
}

function ItemForm({ t, kind, today, busy, onSave, onCancel }: {
  t: T; kind: 'event' | 'offer'; today: string; busy: boolean
  onSave: (i: { kind: string; title: string; starts: string; ends?: string; time?: string; place?: string; link?: string; note?: string }) => void
  onCancel: () => void
}) {
  const [v, setV] = useState({ title: '', starts: today, ends: '', time: '', place: '', link: '', note: '' })
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })
  return (
    <form className="ikz-form" data-testid="ikz-item-form" onSubmit={(e) => { e.preventDefault(); onSave({ kind, ...v }) }}>
      <input required maxLength={80} value={v.title} onChange={set('title')} placeholder={t(kind === 'event' ? 'ikz2.f.eventName' : 'ikz2.f.offerName')} data-testid="ikz-f-title" />
      <div className="ikz-frow">
        <label>{t(kind === 'event' ? 'ikz2.f.date' : 'ikz2.f.from')}<input type="date" required min={today} value={v.starts} onChange={set('starts')} data-testid="ikz-f-date" /></label>
        <label>{t('ikz2.f.until')}<input type="date" min={v.starts} value={v.ends} onChange={set('ends')} /></label>
        <label>{t('ikz2.f.time')}<input type="time" value={v.time} onChange={set('time')} data-testid="ikz-f-time" /></label>
      </div>
      <input maxLength={80} value={v.place} onChange={set('place')} placeholder={t('ikz2.f.place')} data-testid="ikz-f-place" />
      <input type="url" maxLength={500} value={v.link} onChange={set('link')} placeholder={t('ikz2.f.link')} />
      <input maxLength={300} value={v.note} onChange={set('note')} placeholder={t('ikz2.f.note')} />
      <div className="ikz-btns">
        <button className="ikz-btn" disabled={busy} data-testid="ikz-f-save">{t('ikz2.f.save')}</button>
        <button type="button" className="ikz-btn ikz-btn2" onClick={onCancel}>{t('ikz2.f.cancel')}</button>
      </div>
    </form>
  )
}

function PlanForm({ t, today, def, preset, busy, onSave, onCancel }: {
  t: T; today: string; def: string; preset: { title: string; lat: number | null; lon: number | null } | null; busy: boolean
  onSave: (s: { day: string; time?: string; title: string; lat?: number | null; lon?: number | null }) => void
  onCancel: () => void
}) {
  const [v, setV] = useState({ day: def, time: '', title: preset?.title ?? '' })
  useEffect(() => setV((x) => ({ ...x, title: preset?.title ?? x.title })), [preset])
  return (
    <form className="ikz-form" data-testid="ikz-plan-form" onSubmit={(e) => { e.preventDefault(); onSave({ ...v, lat: preset?.lat ?? null, lon: preset?.lon ?? null }) }}>
      <input required maxLength={80} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder={t('ikz2.f.stop')} data-testid="ikz-p-title" />
      <div className="ikz-frow">
        <label>{t('ikz2.f.date')}<input type="date" required min={today} value={v.day} onChange={(e) => setV({ ...v, day: e.target.value })} data-testid="ikz-p-day" /></label>
        <label>{t('ikz2.f.time')}<input type="time" value={v.time} onChange={(e) => setV({ ...v, time: e.target.value })} data-testid="ikz-p-time" /></label>
      </div>
      <div className="ikz-btns">
        <button className="ikz-btn" disabled={busy} data-testid="ikz-p-save">{t('ikz2.f.save')}</button>
        <button type="button" className="ikz-btn ikz-btn2" onClick={onCancel}>{t('ikz2.f.cancel')}</button>
      </div>
    </form>
  )
}

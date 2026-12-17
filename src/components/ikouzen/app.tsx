'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALES, makeT, type DictKey, type Lang } from '@/lib/i18n'
import type { Day, Forecast, MonthNormal, Warning } from '@/lib/ikouzen/data'
import type { TownHit } from '@/lib/ikouzen/data'
import { addPlace, findTowns, removePlace, setExactPosition, setHome, type IkzProfile } from '@/app/ikouzen/actions'
import { WARN_ICON, WX, wxKind } from './icons'
import { Outings, outingAlerts } from './outings'
import type { IkzLists } from '@/app/ikouzen/actions'
import type { GardenSummary } from '@/lib/ikouzen/garden-view'
import { GardenCard, gardenAlerts } from './garden-card'
import { AlbumCard } from './album-card'

export interface AlbumSummary { count: number; thumbs: string[] }

export interface IkzData {
  today: string
  forecast: Forecast | null
  warnings: Warning[] | null
  normals: MonthNormal[]
  past: Day[]
  places: { name: string; temp: number | null; code: number | null }[]
  lists: IkzLists
  pref: string | null
  garden: GardenSummary | null
  album?: AlbumSummary | null
}

type View = 'main' | 'guide' | 'settings'
type T = ReturnType<typeof makeT>

const Svg = ({ html, className }: { html: string; className?: string }) => (
  <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
)
const dateOf = (s: string) => new Date(s + 'T12:00:00+09:00')

export function IkouzenApp({ lang, profile, data }: { lang: Lang; profile: IkzProfile | null; data: IkzData | null }) {
  const t = makeT(lang)
  const [view, setView] = useState<View>(data ? 'main' : 'settings')
  // First home area just saved: the page now has weather, so show it.
  const [hadData, setHadData] = useState(!!data)
  if (data && !hadData) {
    setHadData(true)
    setView('main')
  }
  return (
    <div className="ikz" data-testid="ikz-app">
      <div className="ikz-screen">
        {view === 'main' && data && profile ? (
          <Main t={t} lang={lang} profile={profile} data={data} go={setView} />
        ) : view === 'guide' ? (
          <Guide t={t} back={() => setView(data ? 'main' : 'settings')} />
        ) : (
          <Settings t={t} profile={profile} back={data ? () => setView('main') : null} guide={() => setView('guide')} />
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ main

function Main({ t, lang, profile, data, go }: { t: T; lang: Lang; profile: IkzProfile; data: IkzData; go: (v: View) => void }) {
  const loc = LOCALES[lang]
  const f = data.forecast
  const today = f?.days[0]
  const hours = f?.hours.slice(0, 10) ?? []
  const rainAt = hours.find((h) => h.rain >= 50)
  const tip = !f ? null : rainAt ? t('ikz.tipRain', { h: String(Number(rainAt.time.slice(11, 13))) }) : hours.some((h) => h.rain >= 30) ? t('ikz.tipShowers') : t('ikz.tipDry')
  const frostMin = f ? Math.min(f.days[0]?.min ?? 99, f.days[1]?.min ?? 99) : 99
  const o = { today: data.today, forecast: f, lists: data.lists, pref: data.pref }
  const extra = [...outingAlerts(t, loc, o), ...gardenAlerts(t, data.garden)]
  return (
    <div className="ikz-view" data-testid="ikz-main">
      <div className="ikz-top">
        <b>{dateOf(data.today).toLocaleDateString(loc, { weekday: 'short', month: 'short', day: 'numeric' })}</b>
        <span>
          {profile.home_name}
          <button className="ikz-q" onClick={() => go('guide')} data-testid="ikz-guide-btn">{t('ikz.howTo')}</button>
          <button className="ikz-q" onClick={() => go('settings')} data-testid="ikz-settings-btn">{t('ikz.settings')}</button>
        </span>
      </div>

      {!f || !today ? (
        <p className="ikz-err" data-testid="ikz-wx-error">{t('ikz.wxError')}</p>
      ) : (
        <div className="ikz-wx" data-testid="ikz-weather">
          <Svg html={WX[wxKind(f.now.code)]} className="ikz-wxicon" />
          <div>
            <span className="ikz-t" data-testid="ikz-now">{f.now.temp}°</span>{' '}
            <span className="ikz-d">
              {t(`ikz.wx.${wxKind(f.now.code)}` as DictKey)} · {today.max}° / {today.min}° · {t('ikz.wind', { n: String(f.now.wind) })}
            </span>
          </div>
          <div className="ikz-hours">
            {hours.map((h) => (
              <div key={h.time}>
                <i><span style={{ height: `${h.rain}%` }} /></i>
                {Number(h.time.slice(11, 13))}h {h.rain}%
              </div>
            ))}
          </div>
          {tip ? <div className="ikz-tip" data-testid="ikz-tip">{tip}</div> : null}
        </div>
      )}

      {data.places.length ? (
        <div className="ikz-places" data-testid="ikz-places">
          {data.places.map((p) => (
            <div key={p.name}>
              {p.name}
              <span>
                <Svg html={WX[wxKind(p.code)]} className="ikz-mini" />
                {p.temp == null ? '–' : `${p.temp}°`}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="ikz-sec"><b>{t('ikz.alerts')}</b></div>
      <div className="ikz-list" data-testid="ikz-alerts">
        {(data.warnings ?? []).map((w) => (
          <div key={w.code} className={`ikz-alert ikz-${w.level}`} data-testid="ikz-warning">
            <Svg html={WARN_ICON} className="ikz-warnicon" />
            {t(`ikz.w.${w.code}` as DictKey)}
          </div>
        ))}
        {rainAt ? <div className="ikz-alert"><i />{tip}</div> : null}
        {extra.map((a) => <div key={a} className="ikz-alert" data-testid="ikz-outing-alert"><i />{a}</div>)}
        {frostMin <= 0 ? <div className="ikz-alert ikz-frost" data-testid="ikz-frost"><i />{t('ikz.frost', { n: String(frostMin) })}</div> : null}
        {data.warnings && data.warnings.length === 0 ? <div className="ikz-alert ikz-calm"><i />{t('ikz.noAlerts')}</div> : null}
        {data.warnings === null && profile.jma_area ? <div className="ikz-alert ikz-calm"><i />{t('ikz.warnFail')}</div> : null}
        <p className="ikz-src">{t('ikz.warnSource')}</p>
      </div>

      <Calendar t={t} loc={loc} data={data} />

      {data.garden ? <GardenCard t={t} loc={loc} g={data.garden} /> : null}

      {data.album ? <AlbumCard t={t} a={data.album} /> : null}

      <Outings t={t} lang={lang} loc={loc} profile={profile} o={o} />

      <p className="ikz-src">{t('ikz.dataNote')}</p>
    </div>
  )
}

// -------------------------------------------------------------- calendar

function Cell({ d, today, past }: { d: Day; today?: boolean; past?: boolean }) {
  return (
    <div className={`ikz-cd${today ? ' ikz-today' : ''}${d.min < 0 ? ' ikz-frostday' : ''}${past ? ' ikz-past' : ''}`} data-testid="ikz-day">
      <span className="ikz-dn">{Number(d.date.slice(8, 10))}</span>
      <Svg html={WX[wxKind(d.code)]} className="ikz-cdicon" />
      <span className="ikz-hi">{d.max}°</span>/<span className="ikz-lo">{d.min}°</span>
      {d.rain >= 0 ? (
        <>
          <span className="ikz-rp"><i style={{ width: `${d.rain}%` }} /></span>
          {d.rain}%
        </>
      ) : (
        <span className="ikz-mm">{Math.round(d.mm)}mm</span>
      )}
    </div>
  )
}

function Calendar({ t, loc, data }: { t: T; loc: string; data: IkzData }) {
  const [tab, setTab] = useState<'2w' | 'month' | 'year'>('2w')
  const days = data.forecast?.days ?? []
  const wd = (s: string) => dateOf(s).toLocaleDateString(loc, { weekday: 'short' })
  // month view: every day of this month, Sunday first
  const ym = data.today.slice(0, 7)
  const nDays = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate()
  const firstDow = dateOf(ym + '-01').getDay()
  const byDate = new Map<string, { d: Day; past: boolean }>()
  data.past.forEach((d) => byDate.set(d.date, { d, past: true }))
  days.forEach((d) => byDate.set(d.date, { d, past: false }))
  const sun = new Date('2026-12-13T12:00:00+09:00') // a Sunday
  const weekNames = Array.from({ length: 7 }, (_, i) => new Date(sun.getTime() + i * 86400000).toLocaleDateString(loc, { weekday: 'short' }))
  const curMonth = Number(data.today.slice(5, 7))
  const maxMm = Math.max(1, ...data.normals.map((n) => n.mm))
  return (
    <>
      <div className="ikz-sec">
        <b>{t('ikz.calTitle')}</b>
        <div className="ikz-tabs" role="tablist">
          {(['2w', 'month', 'year'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} data-testid={`ikz-tab-${k}`}>
              {t(k === '2w' ? 'ikz.cal2w' : k === 'month' ? 'ikz.calMonth' : 'ikz.calYear')}
            </button>
          ))}
        </div>
      </div>
      <div className="ikz-cal" data-testid={`ikz-cal-${tab}`}>
        {tab === '2w' ? (
          <>
            <div className="ikz-calh">{days.slice(0, 7).map((d) => <span key={d.date}>{wd(d.date)}</span>)}</div>
            <div className="ikz-calg">{days.slice(0, 14).map((d, i) => <Cell key={d.date} d={d} today={i === 0} />)}</div>
            <div className="ikz-calk">{t('ikz.calKey')}</div>
          </>
        ) : tab === 'month' ? (
          <>
            <div className="ikz-mhead">{dateOf(ym + '-15').toLocaleDateString(loc, { year: 'numeric', month: 'long' })}</div>
            <div className="ikz-calh">{weekNames.map((w) => <span key={w}>{w}</span>)}</div>
            <div className="ikz-calg">
              {Array.from({ length: firstDow }, (_, i) => <div key={'b' + i} />)}
              {Array.from({ length: nDays }, (_, i) => {
                const date = `${ym}-${String(i + 1).padStart(2, '0')}`
                const x = byDate.get(date)
                return x ? (
                  <Cell key={date} d={x.d} today={date === data.today} past={x.past} />
                ) : (
                  <div key={date} className="ikz-cd ikz-empty"><span className="ikz-dn">{i + 1}</span></div>
                )
              })}
            </div>
            <div className="ikz-calk">{t('ikz.calKey')} · {t('ikz.calKeyMonth')}</div>
          </>
        ) : (
          <>
            <div className="ikz-calk" style={{ marginTop: 0 }}>{t('ikz.yearHelp')}</div>
            {data.normals.length === 0 ? <p className="ikz-err">{t('ikz.wxError')}</p> : null}
            {data.normals.map((n) => (
              <div key={n.month} className={`ikz-yr${n.month === curMonth ? ' on' : ''}`} data-testid="ikz-month">
                <b>{dateOf(`2026-${String(n.month).padStart(2, '0')}-15`).toLocaleDateString(loc, { month: 'short' })}</b>
                <span><span className="ikz-hi">{n.max}°</span> / <span className="ikz-lo">{n.min}°</span></span>
                <span className="ikz-rp ikz-rpy"><i style={{ width: `${(n.mm / maxMm) * 100}%` }} /></span>
                <span className="ikz-yrmm">{n.mm} mm · {t('ikz.rainyDays', { n: String(n.rainyDays) })}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  )
}

// ---------------------------------------------------------------- guide

function Guide({ t, back }: { t: T; back: () => void }) {
  return (
    <div className="ikz-view" data-testid="ikz-guide">
      <div className="ikz-gh">
        <button className="ikz-q" onClick={back}>{t('ikz.back')}</button>
        <b>{t('ikz.guideTitle')}</b>
      </div>
      {[1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 7].map((i) => (
        <div className="ikz-gs" key={i}>
          <b>{t(`ikz.g${i}t` as DictKey)}</b>
          <ol>{t(`ikz.g${i}b` as DictKey).split('\n').map((l) => <li key={l}>{l}</li>)}</ol>
        </div>
      ))}
    </div>
  )
}

// ------------------------------------------------------------- settings

function Settings({ t, profile, back, guide }: { t: T; profile: IkzProfile | null; back: (() => void) | null; guide: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<TownHit[] | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, start] = useTransition()
  const hasHome = !!profile?.home_name
  const done = (r: string | null) => {
    if (r === null) {
      setMsg(t('ikz.saved'))
      setHits(null)
      setQ('')
      router.refresh()
    } else setMsg(t(r === 'not_found' ? 'ikz.notFound' : r === 'full' ? 'ikz.full' : 'ikz.wxError'))
  }
  return (
    <div className="ikz-view" data-testid="ikz-settings">
      <div className="ikz-gh">
        {back ? <button className="ikz-q" onClick={back}>{t('ikz.back')}</button> : null}
        <b>{hasHome ? t('ikz.settings') : t('ikz.setupTitle')}</b>
        <button className="ikz-q" style={{ marginLeft: 'auto' }} onClick={guide}>{t('ikz.howTo')}</button>
      </div>
      <div className="ikz-gs">
        <b>{t('ikz.homeArea')}{hasHome ? `: ${profile!.home_name}` : ''}</b>
        <p>{t('ikz.setupHelp')}</p>
        <form
          className="ikz-search"
          onSubmit={(e) => {
            e.preventDefault()
            setMsg(null)
            start(async () => setHits(await findTowns(q)))
          }}
        >
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ikz.townSearch')} maxLength={30} data-testid="ikz-town-q" />
          <button type="submit" disabled={busy || !q.trim()} data-testid="ikz-town-search">{t('ikz.search')}</button>
        </form>
        {hits && hits.length === 0 ? <p className="ikz-err">{t('ikz.noTowns')}</p> : null}
        {hits?.map((h) => (
          <div key={h.area} className="ikz-hit" data-testid="ikz-town">
            <div><b>{h.name}</b> <span>{h.pref} · {h.en}</span></div>
            <div className="ikz-hitb">
              <button disabled={busy} onClick={() => start(async () => done(await setHome(h)))} data-testid="ikz-set-home">{t('ikz.setHome')}</button>
              {hasHome ? (
                <button disabled={busy || (profile?.places.length ?? 0) >= 3} onClick={() => start(async () => done(await addPlace(h)))} data-testid="ikz-add-place">
                  {t('ikz.addFav')}
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {hasHome ? (
          <button
            className="ikz-q ikz-gps"
            disabled={busy}
            data-testid="ikz-gps"
            onClick={() => {
              if (!navigator.geolocation) return setMsg(t('ikz.gpsFail'))
              navigator.geolocation.getCurrentPosition(
                (p) => start(async () => {
                  const r = await setExactPosition(p.coords.latitude, p.coords.longitude)
                  setMsg(r ? t('ikz.gpsFail') : t('ikz.gpsDone'))
                  router.refresh()
                }),
                () => setMsg(t('ikz.gpsFail')),
                { timeout: 15000 },
              )
            }}
          >
            📍 {t('ikz.useGps')}
          </button>
        ) : null}
        {msg ? <p className="ikz-msg" role="status" data-testid="ikz-msg">{msg}</p> : null}
      </div>
      {hasHome ? (
        <div className="ikz-gs" data-testid="ikz-fav-list">
          <b>{t('ikz.favPlaces')}</b>
          {profile!.places.map((p, i) => (
            <div key={p.name + i} className="ikz-hit">
              <div><b>{p.name}</b></div>
              <button className="ikz-q" disabled={busy} onClick={() => start(async () => done(await removePlace(i)))}>{t('ikz.remove')}</button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

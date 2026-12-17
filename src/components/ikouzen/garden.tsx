'use client'

// Ikouzen part 3: the garden screens (list, my beds, add a vegetable, start growing).
import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALES, makeT, type DictKey, type Lang } from '@/lib/i18n'
import type { GBed, GItem } from '@/lib/ikouzen/garden-view'
import { VEG_PIC, vegPic } from '@/lib/ikouzen/veg-art'
import { addBed, deleteBed, deleteVeg, saveVeg, type IkzMyVeg } from '@/app/ikouzen/garden/actions'

type T = ReturnType<typeof makeT>
const Pic = ({ id, className }: { id: string; className?: string }) => (
  <span className={className ?? 'ikg-pic'} aria-hidden="true" dangerouslySetInnerHTML={{ __html: vegPic(id) }} />
)
const monthName = (loc: string, m: number) => new Date(2026, m - 1, 15).toLocaleDateString(loc, { month: 'short' })
const errText = (t: T, e: string) => t(e === 'too_many' ? 'ikz3.tooMany' : e === 'invalid' ? 'ikz3.invalid' : 'ikz.wxError')

/** "Thin out in 3 days", "Harvest now" ... */
export function jobText(t: T, b: { job: string; inDays: number }) {
  const what = t(`ikz3.job.${b.job}` as DictKey)
  return b.inDays <= 0 ? t('ikz3.jobNow', { job: what }) : b.inDays === 1 ? t('ikz3.jobTomorrow', { job: what }) : t('ikz3.jobIn', { job: what, n: String(b.inDays) })
}

// ------------------------------------------------------------- the list page

type Tab = 'sow' | 'plant' | 'harvest' | 'all' | 'mine'

export function GardenApp({ lang, items, beds, today, zone }: { lang: Lang; items: GItem[]; beds: GBed[]; today: string; zone: string | null }) {
  const t = makeT(lang)
  const loc = LOCALES[lang]
  const [month, setMonth] = useState(Number(today.slice(5, 7)))
  // open on the first of Sow / Plant / Harvest that has something this month
  const [tab, setTab] = useState<Tab>(() => {
    const m = Number(today.slice(5, 7))
    return (['sow', 'plant', 'harvest'] as const).find((k) => items.some((i) => i[k].includes(m))) ?? 'all'
  })
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return items.filter((i) => {
      if (s) return i.name.toLowerCase().includes(s) || i.jp.includes(s) || i.key.includes(s)
      if (tab === 'mine') return i.mine
      if (tab === 'all') return true
      return i[tab].includes(month)
    })
  }, [items, q, tab, month])
  const count = (k: 'sow' | 'plant' | 'harvest') => items.filter((i) => i[k].includes(month)).length
  const mine = items.filter((i) => i.mine)

  return (
    <div className="ikz" data-testid="ikg-app">
      <div className="ikz-screen">
        <div className="ikz-top">
          <span><Link href="/ikouzen" className="ikz-q" data-testid="ikg-back">← {t('ikz3.back')}</Link></span>
          <b>{t('ikz3.title')}</b>
          <span className="ikg-month">
            <button className="ikz-q" onClick={() => setMonth(((month + 10) % 12) + 1)} aria-label="prev" data-testid="ikg-prev">‹</button>
            <b data-testid="ikg-monthname">{monthName(loc, month)}</b>
            <button className="ikz-q" onClick={() => setMonth((month % 12) + 1)} aria-label="next" data-testid="ikg-next">›</button>
          </span>
        </div>

        <div className="ikg-tip" data-testid="ikg-monthtip">
          <b>{t('ikz3.thisMonth', { m: monthName(loc, month) })}</b> {t(`ikz3.m${month}` as DictKey)}
          {zone && zone !== 'temperate' ? <span className="ikg-zone"> · {t(`ikz3.zone.${zone}` as DictKey)}</span> : null}
        </div>

        <div className="ikz-sec"><b>{t('ikz3.myBeds')}</b><StartBed t={t} items={items} today={today} /></div>
        <div className="ikz-list" data-testid="ikg-beds">
          {beds.length ? beds.map((b) => <BedRow key={b.id} t={t} loc={loc} b={b} today={today} />) : <p className="ikz-empty">{t('ikz3.noBeds')}</p>}
        </div>

        <div className="ikz-find">
          <span aria-hidden="true">🔍</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ikz3.find')} data-testid="ikg-find" />
          {q ? <button onClick={() => setQ('')} aria-label="clear">×</button> : null}
        </div>
        <div className="ikz-chips ikg-tabs">
          {(['sow', 'plant', 'harvest', 'all', 'mine'] as Tab[]).map((k) => (
            <button key={k} className={tab === k && !q ? 'on' : ''} onClick={() => { setTab(k); setQ('') }} data-testid={`ikg-tab-${k}`}>
              {t(`ikz3.tab.${k}` as DictKey)}
              {k === 'sow' || k === 'plant' || k === 'harvest' ? ` ${count(k)}` : k === 'mine' ? ` ${mine.length}` : ''}
            </button>
          ))}
        </div>

        <div className="ikg-grid" data-testid="ikg-grid">
          {shown.map((i) => (
            <Link key={i.key} href={`/ikouzen/garden/${i.key}`} className="ikg-card" data-testid="ikg-card" data-key={i.key}>
              <Pic id={i.pic} />
              <b>{i.name}</b>
              {i.jp && lang !== 'ja' ? <small>{i.jp}</small> : null}
              <span className="ikg-tags">
                {i.ease === 1 ? <i className="ikg-easy">{t('ikz3.easy')}</i> : null}
                {i.pots ? <i>{t('ikz3.potOk')}</i> : null}
                {i.mine ? <i className="ikg-minetag">{t('ikz3.mineTag')}</i> : null}
              </span>
            </Link>
          ))}
          {tab === 'mine' && !q ? (
            <button className="ikg-card ikg-addcard" onClick={() => setAdding(true)} data-testid="ikg-add">
              <Pic id="sprout" />
              <b>{t('ikz3.addVeg')}</b>
              <small>{t('ikz3.addVegNote')}</small>
            </button>
          ) : null}
        </div>
        {!shown.length && !(tab === 'mine' && !q) ? <p className="ikz-empty">{t('ikz3.nothing')}</p> : null}
        {tab !== 'mine' ? (
          <button className="ikz-morebtn" onClick={() => { setTab('mine'); setAdding(true) }} data-testid="ikg-add2">+ {t('ikz3.addVeg')}</button>
        ) : null}
        {adding ? <VegForm t={t} loc={loc} close={() => setAdding(false)} /> : null}
        <p className="ikz-src">{t('ikz3.note')}</p>
      </div>
    </div>
  )
}

function BedRow({ t, loc, b, today }: { t: T; loc: string; b: GBed; today: string }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const age = Math.round((Date.parse(today) - Date.parse(b.started)) / 86400000)
  return (
    <div className="ikz-row ikg-bed" data-testid="ikg-bed">
      <Link href={`/ikouzen/garden/${b.key}`}><Pic id={b.pic} className="ikg-mini" /></Link>
      <div className="ikz-rm">
        <b>{b.name}</b>{b.place ? <span className="ikz-rd"> · {b.place}</span> : null}
        <span className="ikz-rd">
          {t(b.how === 'sow' ? 'ikz3.sownOn' : 'ikz3.plantedOn', { d: new Date(b.started + 'T12:00:00+09:00').toLocaleDateString(loc, { month: 'short', day: 'numeric' }) })}
          {age >= 0 ? ` · ${t('ikz3.daysOld', { n: String(age) })}` : ''}
        </span>
      </div>
      <span className={`ikg-job${b.inDays <= 2 ? ' ikg-soon' : ''}`} data-testid="ikg-job">{jobText(t, b)}</span>
      <button className="ikz-x" disabled={busy} title={t('ikz3.done')} aria-label={t('ikz3.done')} data-testid="ikg-bed-del"
        onClick={() => { if (confirm(t('ikz3.doneAsk', { name: b.name }))) start(async () => { await deleteBed(b.id); router.refresh() }) }}>✓</button>
    </div>
  )
}

/** "+ Start growing": pick a vegetable, sown or planted, the day and where. */
export function StartBed({ t, items, today, fixed }: { t: T; items: GItem[]; today: string; fixed?: GItem }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [veg, setVeg] = useState(fixed?.key ?? '')
  const [how, setHow] = useState<'sow' | 'plant'>(fixed && !fixed.sow.length && fixed.plant.length ? 'plant' : 'sow')
  const [day, setDay] = useState(today)
  const [place, setPlace] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, start] = useTransition()
  if (!open) return <button className="ikz-q ikg-start" onClick={() => setOpen(true)} data-testid="ikg-start">{fixed ? t('ikz3.startThis') : `+ ${t('ikz3.start')}`}</button>
  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="ikz-form ikg-startform" data-testid="ikg-startform">
      {fixed ? null : (
        <select value={veg} onChange={(e) => setVeg(e.target.value)} data-testid="ikg-s-veg">
          <option value="">{t('ikz3.pickVeg')}</option>
          {sorted.map((i) => <option key={i.key} value={i.key}>{i.name}</option>)}
        </select>
      )}
      <div className="ikz-frow">
        <label><input type="radio" checked={how === 'sow'} onChange={() => setHow('sow')} data-testid="ikg-s-sow" /> {t('ikz3.howSow')}</label>
        <label><input type="radio" checked={how === 'plant'} onChange={() => setHow('plant')} data-testid="ikg-s-plant" /> {t('ikz3.howPlant')}</label>
      </div>
      <div className="ikz-frow">
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} data-testid="ikg-s-day" />
        <input value={place} maxLength={40} onChange={(e) => setPlace(e.target.value)} placeholder={t('ikz3.where')} data-testid="ikg-s-place" />
      </div>
      {err ? <p className="ikz-err">{err}</p> : null}
      <div className="ikz-btns">
        <button className="ikz-btn" disabled={busy || !veg} data-testid="ikg-s-save" onClick={() => start(async () => {
          const e = await addBed({ veg, how, started: day, place })
          if (e) return setErr(errText(t, e))
          setOpen(false)
          setPlace('')
          router.refresh()
        })}>{t('ikz2.f.save')}</button>
        <button className="ikz-btn ikz-btn2" onClick={() => setOpen(false)}>{t('ikz2.f.cancel')}</button>
      </div>
    </div>
  )
}

// ------------------------------------------------------ add / edit my vegetable

const TYPES = ['leafy', 'fruit', 'root', 'bean', 'herb'] as const

export function VegForm({ t, loc, close, edit }: { t: T; loc: string; close: () => void; edit?: IkzMyVeg }) {
  const router = useRouter()
  const [v, setV] = useState<Partial<IkzMyVeg>>(edit ?? { type: 'leafy', pic: 'sprout', sow: [], plant: [], harvest: [] })
  const [err, setErr] = useState<string | null>(null)
  const [busy, start] = useTransition()
  const set = (k: keyof IkzMyVeg, val: unknown) => setV((o) => ({ ...o, [k]: val }))
  const toggle = (k: 'sow' | 'plant' | 'harvest', m: number) =>
    setV((o) => ({ ...o, [k]: (o[k] ?? []).includes(m) ? (o[k] ?? []).filter((x) => x !== m) : [...(o[k] ?? []), m].sort((a, b) => a - b) }))
  return (
    <div className="ikg-sheet" role="dialog" data-testid="ikg-vegform">
      <div className="ikg-sheetin">
        <b className="ikg-h">{edit ? t('ikz3.editVeg') : t('ikz3.addVeg')}</b>
        <p className="ikz-rd">{t('ikz3.private')}</p>
        <input value={v.name ?? ''} maxLength={40} onChange={(e) => set('name', e.target.value)} placeholder={t('ikz3.f.name')} data-testid="ikg-f-name" />
        <div className="ikz-chips ikg-types">
          {TYPES.map((k) => (
            <button key={k} className={v.type === k ? 'on' : ''} onClick={() => set('type', k)} data-testid={`ikg-f-type-${k}`}>{t(`ikz3.type.${k}` as DictKey)}</button>
          ))}
        </div>
        <span className="ikz-rd">{t('ikz3.f.pic')}</span>
        <div className="ikg-pics" data-testid="ikg-f-pics">
          {Object.keys(VEG_PIC).map((id) => (
            <button key={id} className={v.pic === id ? 'on' : ''} onClick={() => set('pic', id)} aria-label={id} data-testid={`ikg-f-pic-${id}`}>
              <Pic id={id} className="ikg-mini" />
            </button>
          ))}
        </div>
        {(['sow', 'plant', 'harvest'] as const).map((k) => (
          <div key={k} className="ikg-mrow">
            <span>{t(`ikz3.row.${k}` as DictKey)}</span>
            <div className="ikg-ms">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <button key={m} className={(v[k] ?? []).includes(m) ? `on ikg-${k}` : ''} onClick={() => toggle(k, m)} data-testid={`ikg-f-${k}-${m}`}>
                  {monthName(loc, m).slice(0, 3)}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="ikz-frow">
          <input value={v.depth ?? ''} maxLength={10} onChange={(e) => set('depth', e.target.value)} placeholder={t('ikz3.f.depth')} data-testid="ikg-f-depth" />
          <input value={v.space ?? ''} inputMode="numeric" onChange={(e) => set('space', e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder={t('ikz3.f.space')} data-testid="ikg-f-space" />
          <input value={v.days ?? ''} inputMode="numeric" onChange={(e) => set('days', e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder={t('ikz3.f.days')} data-testid="ikg-f-days" />
        </div>
        <textarea value={v.about ?? ''} maxLength={300} rows={2} onChange={(e) => set('about', e.target.value)} placeholder={t('ikz3.f.about')} data-testid="ikg-f-about" />
        <textarea value={v.tips ?? ''} maxLength={1000} rows={4} onChange={(e) => set('tips', e.target.value)} placeholder={t('ikz3.f.tips')} data-testid="ikg-f-tips" />
        {err ? <p className="ikz-err">{err}</p> : null}
        <div className="ikz-btns">
          <button className="ikz-btn" disabled={busy || !(v.name ?? '').trim()} data-testid="ikg-f-save" onClick={() => start(async () => {
            const r = await saveVeg(v)
            if (r.error) return setErr(errText(t, r.error))
            close()
            if (!edit && r.id) router.push(`/ikouzen/garden/my-${r.id}`)
            else router.refresh()
          })}>{t('ikz2.f.save')}</button>
          <button className="ikz-btn ikz-btn2" onClick={close}>{t('ikz2.f.cancel')}</button>
        </div>
      </div>
    </div>
  )
}

/** Buttons on my own vegetable's page: Edit, Delete. */
export function MyVegButtons({ lang, veg }: { lang: Lang; veg: IkzMyVeg }) {
  const t = makeT(lang)
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [busy, start] = useTransition()
  return (
    <>
      <div className="ikz-btns">
        <button className="ikz-btn ikz-btn2" onClick={() => setEditing(true)} data-testid="ikg-edit">{t('ikz3.edit')}</button>
        <button className="ikz-btn ikz-btn2 ikg-del" disabled={busy} data-testid="ikg-delete" onClick={() => {
          if (confirm(t('ikz3.deleteAsk', { name: veg.name }))) start(async () => { await deleteVeg(veg.id); router.push('/ikouzen/garden') })
        }}>{t('ikz3.delete')}</button>
      </div>
      {editing ? <VegForm t={t} loc={LOCALES[lang]} close={() => setEditing(false)} edit={veg} /> : null}
    </>
  )
}

/** "Start growing this" on a vegetable's page. */
export function StartThis({ lang, item, today }: { lang: Lang; item: GItem; today: string }) {
  return <StartBed t={makeT(lang)} items={[item]} today={today} fixed={item} />
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { LOCALES, makeT, type DictKey } from '@/lib/i18n'
import { VEG_BY_ID, vegMonths, type Veg } from '@/lib/ikouzen/garden'
import { VEG_JP, vegTexts } from '@/lib/ikouzen/garden-text'
import { gardenView } from '@/lib/ikouzen/garden-view'
import { STEP_PIC, vegPic } from '@/lib/ikouzen/veg-art'
import { MyVegButtons, StartThis } from '@/components/ikouzen/garden'
import type { IkzProfile } from '../../actions'
import type { IkzGarden } from '../actions'
import '../../ikouzen.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Ikouzen 行こう善', robots: { index: false, follow: false } }

const ymd = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })
const Html = ({ html, className }: { html: string; className: string }) => (
  <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
)

// vegetables that need an insect net from day one / a stake or net to climb
const NET = new Set(['komatsuna', 'mizuna', 'cabbage', 'hakusai', 'chingensai', 'broccoli', 'daikon', 'kabu', 'radish'])
const STAKE = new Set(['tomato', 'eggplant', 'cucumber', 'piman', 'shishito', 'goya', 'snappea'])

type T = ReturnType<typeof makeT>
/** "📷 Add photo" → the album with Garden + this vegetable filled in. */
const PhotoLink = ({ t, name }: { t: T; name: string }) => (
  <Link className="ikz-btn ikz-btn2 ika-photolink" href={`/ikouzen/album?add=1&cat=garden&place=${encodeURIComponent(name.slice(0, 60))}`} data-testid="ikg-photo">
    📷 {t('ikz4.addPhoto')}
  </Link>
)

function steps(t: T, v: Veg): [string, string][] {
  const s: [string, string][] = []
  s.push(['soil', v.pots && v.pot ? t('ikz3.st.soilPot', { pot: String(v.pot) }) : t('ikz3.st.soil')])
  if (v.method === 'direct') s.push(['sow', t('ikz3.st.sow', { depth: v.depth })])
  else if (v.method === 'seedling') s.push(['plant', t('ikz3.st.plant', { space: String(v.space) })])
  else if (v.method === 'tuber') s.push(['tuber', t('ikz3.st.tuber', { depth: v.depth, space: String(v.space) })])
  else if (v.method === 'bulb') s.push(['plant', t('ikz3.st.bulb', { depth: v.depth, space: String(v.space) })])
  else s.push(['plant', t('ikz3.st.runner', { space: String(v.space) })])
  if (NET.has(v.id)) s.push(['net', t('ikz3.st.net')])
  s.push(['water', t('ikz3.st.water')])
  if (v.method === 'direct' && v.thin) s.push(['thin', t('ikz3.st.thin', { n: String(v.thin), space: String(v.space) })])
  if (STAKE.has(v.id)) s.push(['stake', t('ikz3.st.stake')])
  s.push(['feed', t('ikz3.st.feed', { n: String(v.feed) })])
  s.push(['harvest', t('ikz3.st.harvest', { days: v.days })])
  return s
}

function YearBar({ t, loc, m, now }: { t: T; loc: string; m: { sow: number[]; plant: number[]; harvest: number[] }; now: number }) {
  const rows = (['sow', 'plant', 'harvest'] as const).filter((k) => m[k].length)
  return (
    <div className="ikg-year" data-testid="ikg-year">
      <div className="ikg-yrow ikg-yhead">
        <span />
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} className={i + 1 === now ? 'ikg-now' : ''}>{new Date(2026, i, 15).toLocaleDateString(loc, { month: 'narrow' })}</i>
        ))}
      </div>
      {rows.map((k) => (
        <div key={k} className="ikg-yrow" data-testid={`ikg-year-${k}`}>
          <span>{t(`ikz3.row.${k}` as DictKey)}</span>
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} className={`${m[k].includes(i + 1) ? `on ikg-${k}` : ''}${i + 1 === now ? ' ikg-now' : ''}`} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** One vegetable: picture, facts, months for my area, how to grow with pictures, コツ, problems. */
export default async function VegPage({ params }: { params: { id: string } }) {
  const { supabase } = await requireStudent()
  const lang = getLang()
  const t = makeT(lang)
  const loc = LOCALES[lang]
  const { data: status } = await supabase.rpc('ikouzen_status')
  if (!status?.member) redirect('/ikouzen')
  const zone = ((status.profile ?? null) as IkzProfile | null)?.zone ?? null
  const today = ymd(new Date())
  const now = Number(today.slice(5, 7))
  const id = String(params.id)

  const top = (
    <div className="ikz-top">
      <span><Link href="/ikouzen/garden" className="ikz-q" data-testid="ikg-back">← {t('ikz3.title')}</Link></span>
    </div>
  )

  // ---- one of my own vegetables
  if (id.startsWith('my-')) {
    const { data } = await supabase.rpc('ikouzen_garden')
    const g = (data ?? null) as IkzGarden | null
    const mine = g?.vegs.find((x) => `my-${x.id}` === id)
    if (!mine) notFound()
    const { items } = await gardenView(lang, zone, g, today)
    const item = items.find((i) => i.key === id)!
    return (
      <div className="ikz" data-testid="ikg-detail">
        <div className="ikz-screen">
          {top}
          <div className="ikg-hero">
            <Html html={vegPic(mine.pic)} className="ikg-big" />
            <div>
              <h1 data-testid="ikg-name">{mine.name}</h1>
              <span className="ikg-tags"><i className="ikg-minetag">{t('ikz3.mineTag')}</i><i>{t(`ikz3.type.${mine.type}` as DictKey)}</i></span>
              {mine.about ? <p>{mine.about}</p> : null}
            </div>
          </div>
          <div className="ikg-facts">
            {mine.depth ? <div><span>{t('ikz3.fact.depth')}</span><b>{mine.depth} cm</b></div> : null}
            {mine.space ? <div><span>{t('ikz3.fact.space')}</span><b>{mine.space} cm</b></div> : null}
            {mine.days ? <div><span>{t('ikz3.fact.days')}</span><b>{t('ikz3.daysN', { n: String(mine.days) })}</b></div> : null}
          </div>
          <YearBar t={t} loc={loc} m={mine} now={now} />
          <div className="ikg-startrow"><StartThis lang={lang} item={item} today={today} /></div>
          <PhotoLink t={t} name={mine.name} />
          {mine.tips ? (
            <>
              <div className="ikz-sec"><b>{t('ikz3.tips')}</b></div>
              <div className="ikz-list ikg-tips" data-testid="ikg-tips">
                {mine.tips.split('\n').filter((l) => l.trim()).map((l, i) => <p key={i}>{l}</p>)}
              </div>
            </>
          ) : null}
          <p className="ikz-src">{t('ikz3.private')}</p>
          <MyVegButtons lang={lang} veg={mine} />
        </div>
      </div>
    )
  }

  // ---- a built-in vegetable
  const v = VEG_BY_ID[id]
  if (!v) notFound()
  const text = (await vegTexts(lang))[id]
  const m = vegMonths(v, zone)
  const { items } = await gardenView(lang, zone, null, today)
  const item = items.find((i) => i.key === id)!
  const names = Object.fromEntries(items.map((i) => [i.key, i.name]))
  const yes = (b: boolean) => (b ? t('ikz3.yes') : t('ikz3.no'))
  return (
    <div className="ikz" data-testid="ikg-detail">
      <div className="ikz-screen">
        {top}
        <div className="ikg-hero">
          <Html html={vegPic(id)} className="ikg-big" />
          <div>
            <h1 data-testid="ikg-name">{text.name}</h1>
            {lang !== 'ja' ? <small className="ikg-jp">{VEG_JP[id]}</small> : null}
            <span className="ikg-tags">
              <i className={v.ease === 1 ? 'ikg-easy' : ''}>{t(`ikz3.ease${v.ease}` as DictKey)}</i>
              <i>{t(`ikz3.type.${v.type}` as DictKey)}</i>
            </span>
            <p>{text.desc}</p>
          </div>
        </div>

        <div className="ikg-facts" data-testid="ikg-facts">
          <div><span>{t('ikz3.fact.method')}</span><b>{t(`ikz3.method.${v.method}` as DictKey)}</b></div>
          <div><span>{t('ikz3.fact.depth')}</span><b>{v.depth === '—' ? '—' : `${v.depth} cm`}</b></div>
          <div><span>{t('ikz3.fact.space')}</span><b>{v.space} cm</b></div>
          <div><span>{t('ikz3.fact.days')}</span><b>{t('ikz3.daysN', { n: v.days })}</b></div>
          <div><span>{t('ikz3.fact.temp')}</span><b>{v.temp}°C</b></div>
          <div><span>{t('ikz3.fact.pot')}</span><b>{v.pots && v.pot ? t('ikz3.potDepth', { n: String(v.pot) }) : t('ikz3.no')}</b></div>
          <div><span>{t('ikz3.fact.shade')}</span><b>{yes(v.shade)}</b></div>
          <div><span>{t('ikz3.fact.frost')}</span><b>{yes(v.frost)}</b></div>
        </div>

        <div className="ikz-sec"><b>{t('ikz3.when')}</b>{zone ? <span className="ikg-zone">{t(`ikz3.zone.${zone}` as DictKey)}</span> : null}</div>
        <YearBar t={t} loc={loc} m={m} now={now} />
        <div className="ikg-startrow"><StartThis lang={lang} item={item} today={today} /></div>
        <PhotoLink t={t} name={text.name} />

        <div className="ikz-sec"><b>{t('ikz3.how')}</b></div>
        <ol className="ikg-steps" data-testid="ikg-steps">
          {steps(t, v).map(([pic, s], i) => (
            <li key={i} data-testid="ikg-step">
              <Html html={STEP_PIC[pic]} className="ikg-stpic" />
              <span><b>{i + 1}.</b> {s}</span>
            </li>
          ))}
        </ol>

        <div className="ikz-sec"><b>{t('ikz3.tips')}</b></div>
        <div className="ikz-list ikg-tips" data-testid="ikg-tips">
          {text.tips.map(([h, b], i) => <p key={i}><b>{h}</b> {b}</p>)}
        </div>

        <div className="ikz-sec"><b>{t('ikz3.problems')}</b></div>
        <div className="ikz-list ikg-tips" data-testid="ikg-problems">
          {text.problems.map((p, i) => <p key={i}>{p}</p>)}
        </div>

        {v.friends.length ? (
          <>
            <div className="ikz-sec"><b>{t('ikz3.friends')}</b></div>
            <div className="ikg-friends">
              {v.friends.filter((f) => VEG_BY_ID[f]).map((f) => (
                <Link key={f} href={`/ikouzen/garden/${f}`} className="ikg-friend" data-testid="ikg-friend">
                  <Html html={vegPic(f)} className="ikg-mini" />{names[f]}
                </Link>
              ))}
            </div>
          </>
        ) : null}
        <p className="ikz-src">{t('ikz3.note')}</p>
      </div>
    </div>
  )
}

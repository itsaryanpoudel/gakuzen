'use client'

// The "My garden" card on Ikouzen's main screen + garden reminders for Alerts.
import Link from 'next/link'
import type { makeT } from '@/lib/i18n'
import type { GardenSummary } from '@/lib/ikouzen/garden-view'
import { vegPic } from '@/lib/ikouzen/veg-art'
import { jobText } from './garden'

type T = ReturnType<typeof makeT>

export function gardenAlerts(t: T, g: GardenSummary | null): string[] {
  return (g?.soon ?? []).map((b) => t('ikz3.alert', { name: b.name, job: jobText(t, b) }))
}

export function GardenCard({ t, loc, g }: { t: T; loc: string; g: GardenSummary }) {
  const month = new Date(2026, g.month - 1, 15).toLocaleDateString(loc, { month: 'long' })
  const jobs = [...g.sow, ...g.plant.filter((p) => !g.sow.some((s) => s.key === p.key))]
  const now = (jobs.length ? jobs : g.harvest).slice(0, 8)
  return (
    <>
      <div className="ikz-sec"><b>{t('ikz3.cardTitle', { m: month })}</b></div>
      <Link href="/ikouzen/garden" className="ikz-list ikg-cardmain" data-testid="ikz-garden">
        <span className="ikg-counts">
          <i className="ikg-sow">{t('ikz3.cSow', { n: String(g.sow.length) })}</i>
          <i className="ikg-plant">{t('ikz3.cPlant', { n: String(g.plant.length) })}</i>
          <i className="ikg-harvest">{t('ikz3.cHarvest', { n: String(g.harvest.length) })}</i>
          {g.beds ? <i>{t('ikz3.cBeds', { n: String(g.beds) })}</i> : null}
        </span>
        <span className="ikg-row8">
          {now.map((v) => (
            <span key={v.key} title={v.name} className="ikg-mini" aria-hidden="true" dangerouslySetInnerHTML={{ __html: vegPic(v.pic) }} />
          ))}
        </span>
        <span className="ikg-open">{t('ikz3.open')} ›</span>
      </Link>
    </>
  )
}

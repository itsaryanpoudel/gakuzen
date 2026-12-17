// Server-side: turns the built-in vegetables + my vegetables + my beds into
// what the garden screens show (names in the reader's language, months moved
// for the home area's climate, the next job for each bed).
import type { Lang } from '@/lib/i18n'
import type { IkzGarden } from '@/app/ikouzen/garden/actions'
import { VEGS, VEG_BY_ID, nextJob, vegMonths, type Job, type VegType } from './garden'
import { VEG_JP, vegTexts } from './garden-text'

export interface GItem {
  key: string // built-in id, or "my-<uuid>"
  name: string
  jp: string
  type: VegType
  ease: 1 | 2 | 3 | 0 // 0 = my own (not rated)
  pots: boolean
  pic: string
  mine: boolean
  sow: number[]
  plant: number[]
  harvest: number[]
}
export interface GBed {
  id: string
  key: string
  name: string
  pic: string
  how: 'sow' | 'plant'
  started: string
  place: string | null
  job: Job
  inDays: number
}

export async function gardenView(lang: Lang, zone: string | null, g: IkzGarden | null, today: string) {
  const text = await vegTexts(lang)
  const items: GItem[] = VEGS.map((x) => ({
    key: x.id, name: text[x.id]?.name ?? x.id, jp: VEG_JP[x.id] ?? '', type: x.type, ease: x.ease, pots: x.pots,
    pic: x.id, mine: false, ...vegMonths(x, zone),
  }))
  for (const m of g?.vegs ?? []) {
    items.push({ key: `my-${m.id}`, name: m.name, jp: '', type: m.type, ease: 0, pots: false, pic: m.pic, mine: true,
      sow: m.sow ?? [], plant: m.plant ?? [], harvest: m.harvest ?? [] })
  }
  const byKey = new Map(items.map((i) => [i.key, i]))
  const beds: GBed[] = []
  for (const b of g?.beds ?? []) {
    const key = b.veg ?? `my-${b.my_veg}`
    const it = byKey.get(key)
    if (!it) continue
    const v = b.veg ? VEG_BY_ID[b.veg] : null
    const my = b.my_veg ? g?.vegs.find((x) => x.id === b.my_veg) : null
    // sowing a "seedling" vegetable in a pot first: everything comes about a month later
    const late = v && b.how === 'sow' && v.method !== 'direct' ? 30 : 0
    const plan = v
      ? { thin: b.how === 'sow' && v.method === 'direct' ? v.thin : undefined, feed: v.feed + late, days: String(Number(v.days.match(/\d+/)?.[0] ?? 60) + late) }
      : { feed: 21, days: String(my?.days ?? 60) }
    const j = nextJob(plan, b.started, today)
    beds.push({ id: b.id, key, name: it.name, pic: it.pic, how: b.how, started: b.started, place: b.place, job: j.job, inDays: j.inDays })
  }
  beds.sort((a, b) => a.inDays - b.inDays)
  return { items, beds }
}

/** For the main screen card: this month's jobs and beds that need something soon. */
export async function gardenSummary(lang: Lang, zone: string | null, g: IkzGarden | null, today: string) {
  const { items, beds } = await gardenView(lang, zone, g, today)
  const m = Number(today.slice(5, 7))
  const pick = (f: (i: GItem) => boolean) => items.filter(f).map((i) => ({ key: i.key, name: i.name, pic: i.pic }))
  return {
    month: m,
    sow: pick((i) => i.sow.includes(m)),
    plant: pick((i) => i.plant.includes(m)),
    harvest: items.filter((i) => i.harvest.includes(m)).length,
    beds: beds.length,
    soon: beds.filter((b) => b.inDays <= 2),
  }
}
export type GardenSummary = Awaited<ReturnType<typeof gardenSummary>>

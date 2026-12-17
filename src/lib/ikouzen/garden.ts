// Ikouzen part 3: the vegetable garden. 40 vegetables with sowing, planting
// and harvest months for a temperate (Kanto/Kansai, 中間地) home garden; the
// months move later in cold areas and earlier in warm ones. Words for each
// vegetable (description, tips, problems) are in garden-text-<lang>.ts.

export type VegType = 'leafy' | 'fruit' | 'root' | 'bean' | 'herb'
export type Method = 'direct' | 'seedling' | 'tuber' | 'bulb' | 'runner'

export interface Veg {
  id: string
  type: VegType
  ease: 1 | 2 | 3 // 1 = very easy
  method: Method
  pots: boolean // fine in a pot or planter
  shade: boolean // half-shade OK
  frost: boolean // takes light frost
  sow: number[] // months to sow seeds (1–12)
  plant: number[] // months to plant seedlings / tubers / bulbs
  harvest: number[]
  depth: string // sow or plant depth, cm
  space: number // cm between plants (after thinning)
  days: string // days from sowing/planting to first harvest
  pot: number // planter depth in cm (0 = not for pots)
  temp: string // grows well at, °C
  thin?: number // days after sowing to thin (direct sowing)
  feed: number // days after start for the first extra fertiliser
  friends: string[] // good neighbours (ids)
}

const v = (
  id: string, type: VegType, ease: 1 | 2 | 3, method: Method, flags: string,
  sow: number[], plant: number[], harvest: number[],
  depth: string, space: number, days: string, pot: number, temp: string, feed: number, friends: string[], thin?: number,
): Veg => ({ id, type, ease, method, pots: flags.includes('p'), shade: flags.includes('s'), frost: flags.includes('f'),
  sow, plant, harvest, depth, space, days, pot, temp, feed, friends, thin })

export const VEGS: Veg[] = [
  // leafy
  v('komatsuna', 'leafy', 1, 'direct', 'psf', [3, 4, 5, 6, 7, 8, 9, 10], [], [4, 5, 6, 7, 8, 9, 10, 11, 12, 1], '1', 5, '30–50', 15, '5–30', 14, ['lettuce', 'carrot'], 7),
  v('spinach', 'leafy', 2, 'direct', 'psf', [3, 4, 9, 10, 11], [], [4, 5, 6, 10, 11, 12, 1, 2], '1', 6, '30–50', 15, '5–20', 14, ['negi', 'komatsuna'], 10),
  v('mizuna', 'leafy', 1, 'direct', 'psf', [3, 4, 5, 9, 10], [], [4, 5, 6, 10, 11, 12, 1], '1', 10, '30–60', 15, '5–25', 14, ['carrot'], 7),
  v('lettuce', 'leafy', 1, 'direct', 'ps', [3, 4, 8, 9, 10], [4, 9, 10], [5, 6, 10, 11, 12], '0.5', 20, '40–60', 15, '15–20', 14, ['komatsuna', 'broccoli'], 10),
  v('cabbage', 'leafy', 3, 'seedling', 'f', [2, 3, 7, 8], [3, 4, 8, 9], [6, 7, 11, 12, 1], '1', 40, '70–90', 30, '15–20', 21, ['lettuce', 'shungiku']),
  v('hakusai', 'leafy', 3, 'seedling', 'f', [8, 9], [9], [11, 12, 1], '1', 45, '60–90', 0, '15–20', 21, ['negi']),
  v('shungiku', 'leafy', 1, 'direct', 'psf', [3, 4, 9, 10], [], [5, 6, 10, 11, 12], '0.5', 15, '40–50', 15, '15–20', 14, ['cabbage'], 10),
  v('chingensai', 'leafy', 1, 'direct', 'psf', [4, 5, 6, 7, 8, 9, 10], [], [5, 6, 7, 8, 9, 10, 11, 12], '1', 15, '40–50', 15, '15–25', 14, ['negi'], 7),
  v('negi', 'leafy', 2, 'direct', 'psf', [3, 4, 9, 10], [6, 7], [5, 6, 10, 11, 12, 1, 2], '0.5', 3, '60–90', 20, '15–20', 30, ['spinach', 'cucumber'], 20),
  v('nira', 'leafy', 1, 'seedling', 'psf', [3, 4], [6, 7], [4, 5, 6, 7, 8, 9, 10], '0.5', 20, '90', 20, '5–25', 30, ['tomato']),
  // fruit
  v('tomato', 'fruit', 2, 'seedling', 'p', [], [4, 5], [7, 8, 9], '—', 50, '60–80', 30, '20–30', 21, ['basil', 'nira']),
  v('eggplant', 'fruit', 2, 'seedling', 'p', [], [5], [6, 7, 8, 9, 10], '—', 60, '50–60', 30, '22–30', 21, ['nira', 'peanut']),
  v('cucumber', 'fruit', 2, 'seedling', 'p', [5, 6], [4, 5], [6, 7, 8, 9], '1', 50, '40–60', 30, '20–28', 14, ['negi']),
  v('piman', 'fruit', 1, 'seedling', 'p', [], [5], [6, 7, 8, 9, 10], '—', 50, '50–60', 30, '20–30', 21, ['negi', 'basil']),
  v('shishito', 'fruit', 1, 'seedling', 'p', [], [5], [6, 7, 8, 9, 10], '—', 50, '50–60', 30, '20–30', 21, ['negi']),
  v('okra', 'fruit', 1, 'direct', 'p', [5, 6], [], [7, 8, 9, 10], '1–2', 30, '60–70', 30, '20–30', 30, ['edamame'], 20),
  v('zucchini', 'fruit', 2, 'seedling', '', [5], [4, 5], [6, 7, 8], '1–2', 90, '40–50', 0, '20–25', 21, ['negi']),
  v('kabocha', 'fruit', 2, 'seedling', '', [4, 5], [5], [7, 8], '1–2', 100, '90–100', 0, '20–25', 21, ['negi', 'corn']),
  v('goya', 'fruit', 1, 'seedling', 'p', [5], [5], [7, 8, 9], '1–2', 60, '70–90', 30, '25–30', 21, ['negi']),
  v('strawberry', 'fruit', 2, 'runner', 'pf', [], [10, 11], [4, 5, 6], '—', 30, '180–220', 20, '17–20', 60, ['negi']),
  v('corn', 'fruit', 2, 'direct', '', [4, 5], [], [7, 8], '2–3', 30, '80–90', 0, '22–30', 30, ['edamame', 'kabocha'], 14),
  // beans
  v('edamame', 'bean', 1, 'direct', 'p', [4, 5, 6], [], [7, 8, 9], '2', 25, '75–90', 20, '20–30', 0, ['corn', 'okra'], 14),
  v('ingen', 'bean', 1, 'direct', 'p', [4, 5, 6, 7, 8], [], [6, 7, 8, 9, 10], '2', 25, '50–60', 20, '15–25', 21, ['corn'], 14),
  v('snappea', 'bean', 2, 'direct', 'pf', [10, 11], [], [4, 5, 6], '2', 25, '180–220', 20, '15–20', 90, ['spinach'], 14),
  v('peanut', 'bean', 1, 'direct', '', [5, 6], [], [9, 10, 11], '2–3', 30, '120–150', 0, '25–30', 0, ['eggplant'], 14),
  // roots
  v('daikon', 'root', 1, 'direct', 'f', [3, 4, 8, 9], [], [5, 6, 10, 11, 12, 1, 2], '1', 30, '60–90', 0, '15–20', 21, ['negi', 'kabu'], 10),
  v('radish', 'root', 1, 'direct', 'psf', [3, 4, 5, 6, 9, 10, 11], [], [4, 5, 6, 7, 10, 11, 12], '1', 5, '20–40', 15, '15–25', 0, ['lettuce'], 7),
  v('carrot', 'root', 2, 'direct', 'pf', [3, 4, 7, 8], [], [6, 7, 10, 11, 12, 1], '0.5', 10, '100–120', 30, '15–20', 30, ['komatsuna', 'edamame'], 14),
  v('kabu', 'root', 1, 'direct', 'psf', [3, 4, 5, 9, 10], [], [4, 5, 6, 10, 11, 12], '1', 10, '40–50', 15, '15–20', 14, ['negi', 'lettuce'], 7),
  v('potato', 'root', 1, 'tuber', 'p', [], [2, 3, 8, 9], [6, 7, 11, 12], '8–10', 30, '90–100', 30, '15–20', 30, ['negi']),
  v('sweetpotato', 'root', 1, 'tuber', 'p', [], [5, 6], [9, 10, 11], '5', 35, '120–150', 30, '25–30', 0, ['peanut']),
  v('satoimo', 'root', 2, 'tuber', 's', [], [4, 5], [10, 11], '5–8', 45, '180', 0, '25–30', 30, ['ginger']),
  v('onion', 'root', 2, 'bulb', 'f', [9], [11], [5, 6], '1–2', 12, '210', 20, '15–20', 30, ['strawberry']),
  v('garlic', 'root', 1, 'bulb', 'pf', [], [9, 10], [5, 6], '5', 15, '240', 20, '15–20', 30, ['strawberry']),
  v('ginger', 'root', 2, 'tuber', 'ps', [], [4, 5], [8, 9, 10, 11], '5', 25, '120–180', 30, '25–30', 30, ['satoimo']),
  v('broccoli', 'leafy', 2, 'seedling', 'f', [7, 8], [8, 9], [10, 11, 12, 1], '1', 45, '80–90', 30, '15–20', 21, ['lettuce']),
  // herbs
  v('shiso', 'herb', 1, 'seedling', 'ps', [4, 5], [5], [6, 7, 8, 9, 10], '0', 30, '40–50', 15, '20–25', 30, ['tomato']),
  v('basil', 'herb', 1, 'seedling', 'p', [4, 5], [5, 6], [6, 7, 8, 9, 10], '0.5', 30, '40–60', 15, '20–30', 21, ['tomato', 'piman']),
  v('parsley', 'herb', 2, 'seedling', 'psf', [3, 4, 9], [4, 5, 10], [5, 6, 7, 8, 9, 10, 11, 12], '0', 20, '70–90', 15, '15–20', 30, ['tomato']),
  v('mitsuba', 'herb', 1, 'direct', 'ps', [3, 4, 5, 6, 9], [], [5, 6, 7, 8, 9, 10], '0', 10, '40–60', 15, '15–22', 21, ['shiso'], 14),
]

export const VEG_BY_ID: Record<string, Veg> = Object.fromEntries(VEGS.map((x) => [x.id, x]))

const ZONE_SHIFT: Record<string, number> = { cold: 1, cool: 1, temperate: 0, warm: 0, subtropical: -1 }

/** Months moved for the climate zone: spring/summer jobs later when cold, autumn jobs earlier. */
export function zonedMonths(months: number[], zone: string | null): number[] {
  const z = ZONE_SHIFT[zone ?? 'temperate'] ?? 0
  if (!z) return months
  return [...new Set(months.map((m) => {
    const d = m >= 8 && m <= 11 ? -z : z // autumn sowing: earlier where it is cold
    return ((m - 1 + d + 12) % 12) + 1
  }))].sort((a, b) => a - b)
}

export function vegMonths(x: Veg, zone: string | null) {
  return { sow: zonedMonths(x.sow, zone), plant: zonedMonths(x.plant, zone), harvest: zonedMonths(x.harvest, zone) }
}

/** What to sow, plant and harvest this month in this zone. */
export function gardenNow(month: number, zone: string | null) {
  const sow: Veg[] = []
  const plant: Veg[] = []
  const harvest: Veg[] = []
  for (const x of VEGS) {
    const m = vegMonths(x, zone)
    if (m.sow.includes(month)) sow.push(x)
    if (m.plant.includes(month)) plant.push(x)
    if (m.harvest.includes(month)) harvest.push(x)
  }
  return { sow, plant, harvest }
}

export type Job = 'thin' | 'feed' | 'harvest' | 'check'

/** Reminder for a bed started on `start` (sown or planted): the next job and in how many days. */
export function nextJob(x: { thin?: number; feed: number; days: string }, start: string, today: string): { job: Job; inDays: number } {
  const age = Math.round((Date.parse(today) - Date.parse(start)) / 86400000)
  const firstHarvest = Number(String(x.days).match(/\d+/)?.[0] ?? 60)
  const jobs: [Job, number][] = []
  if (x.thin) jobs.push(['thin', x.thin])
  if (x.feed) jobs.push(['feed', x.feed])
  jobs.push(['harvest', firstHarvest])
  for (const [job, at] of jobs) if (age <= at) return { job, inDays: at - age }
  return { job: 'harvest', inDays: 0 }
}

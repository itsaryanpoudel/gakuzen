/** Aquarium (migration 0030): shapes returned by the database. */
export type Level = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'

export interface AquaFish {
  id: number
  word: string
  reading: string
  level: Level
  kg: number
  golden: boolean
  feeds: number
  added_at: string
  last_fed_at: string | null
  fed_until: string
  alive: boolean
}

export interface AquaCatch {
  id: number
  word: string
  reading: string
  level: Level
  kg: number
  golden: boolean
  caught_at: string
}

export interface AquaSettings {
  fish_cost: number
  feed_cost: number
  feed_hours: number
  max_hours: number
  /** thermometer placed (migration 0040): show hours left above each fish */
  thermometer?: boolean
}

/** Selling (migration 0038): prices by JLPT level and creature rarity, golden ×, sales a Japan day. */
export interface AquaSell {
  prices: Record<string, number>
  golden_x: number
  per_day: number
  sold_today: number
}

/** What a kanji fish sells for. */
export const fishSellPrice = (s: AquaSell, f: Pick<AquaFish, 'level' | 'golden'>) =>
  Math.max(0, s.prices[f.level] ?? 0) * (f.golden ? s.golden_x : 1)

export interface MyAquarium {
  settings: AquaSettings
  /** missing until migration 0038 is run */
  sell?: AquaSell
  balance: number
  now: string
  fish: AquaFish[]
  catches: AquaCatch[]
}

/** Someone's aquarium on a profile page (living fish only). */
export interface PublicAquarium {
  mine: boolean
  feed_hours: number
  fish: { id: number; word: string; level: Level; golden: boolean; feeds: number; left_hours: number }[]
  dead: number
}

/** A different fish for each JLPT level. */
export const FISH_EMOJI: Record<Level, string> = { N5: '🐟', N4: '🐠', N3: '🐡', N2: '🐬', N1: '🐋' }

/** Fish grow with every feed: 1× to 2× (at 40 feeds). */
export function fishScale(feeds: number) {
  return 1 + Math.min(40, Math.max(0, feeds)) * 0.025
}

/** Stable "random" numbers per fish (so it swims the same way every time). */
export function fishSeed(id: number) {
  const x = Math.sin(id * 9301 + 49297) * 233280
  return x - Math.floor(x)
}

/** Genki = time left (a full feed's time or more = fully fed) and strength (more feeds = faster). */
export function fishEnergy(leftMs: number, feedMs: number, feeds: number) {
  const full = Math.max(0, Math.min(1, leftMs / Math.max(1, feedMs)))
  const strong = Math.min(40, Math.max(0, feeds)) / 40
  return Math.max(0.08, Math.min(1, full * 0.7 + strong * 0.3 + 0.1))
}

/**
 * Kanji Fishing (migration 0022): a 60-second 3D game. Shared types and
 * the rules the browser shows (the database works out the real score).
 */
export const FISHING_LEVELS = ['N5', 'N4'] as const
export type FishingLevel = (typeof FISHING_LEVELS)[number]
export const FISHING_SECONDS = 60

export interface FishingWord {
  id: string
  word: string // kanji, e.g. 空
  answer: string // reading, e.g. そら
  near: string[] // near-miss readings (swim too)
  golden: boolean
}

export interface FishingStart {
  game: string
  level: FishingLevel
  words: FishingWord[]
  pool: string[] // other readings of the level, for the extra fish
}

/** What happened, in order: c = caught, m = got away (word lost), w = wrong fish tapped. */
export interface FishingEvent {
  q: string
  r: 'c' | 'm' | 'w'
}

export interface FishingResult {
  score: number
  caught: number
  missed: number
  wrong: number
  best_combo: number
  credits: number
  credits_today: number
  credits_cap: number
  previous_best: number | null
  new_best: boolean
  rank: number | null
}

export interface FishingTopRow {
  username: string
  country_code: string | null
  score: number
  rank: number
  me: boolean
}

export interface FishingOverview {
  level: FishingLevel
  best: number | null
  week_best: number | null
  rank: number | null
  credits_today: number
  credits_cap: number
  top: FishingTopRow[]
}

/** Points for a caught fish (same rule as the database): 10 + 2 per fish already in the combo (up to +10), ×3 golden. */
export function fishPoints(combo: number, golden: boolean): number {
  const p = 10 + 2 * Math.min(combo - 1, 5)
  return golden ? p * 3 : p
}

export function isFishingLevel(v: unknown): v is FishingLevel {
  return typeof v === 'string' && (FISHING_LEVELS as readonly string[]).includes(v)
}

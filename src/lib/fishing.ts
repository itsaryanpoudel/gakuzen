/**
 * Kanji Fishing (migrations 0022 + 0023): a 60-second 3D game. Shared types
 * and the rules the browser shows — the database checks everything again.
 *
 * Rules (owner, Dec 2026): a round costs 10 credits (no credits back);
 * kanji from all levels N5–N1; each fish has a weight by level (golden ×2)
 * and goes to your fish storage; Top Fisherman = most kg this week; a wrong
 * fish takes 3 seconds off the clock; level 5+ and an admin's OK (or
 * Auto-approve) to play — or an admin's pass for a while, at any level (0025).
 */
export const FISHING_SECONDS = 60
/** Seconds a wrong fish takes off the round. */
export const WRONG_PENALTY = 3
/** Hearts in a normal round (migration 0033): the 2nd wrong fish = game over. Not in battles. */
export const MAX_WRONG = 2

export type FishLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'

/** Weight range per level, kg (same as the database; golden fish weigh twice as much). */
export const KG_RANGE: Record<FishLevel, [number, number]> = {
  N5: [0.5, 2],
  N4: [1, 4],
  N3: [2, 7],
  N2: [4, 12],
  N1: [8, 25],
}

/** 'admin' / 'open' (Auto-approve) / 'approved' can play. */
export type FishingAccess = 'admin' | 'open' | 'approved' | 'pending' | 'declined' | 'none' | 'locked'
export const canFish = (a: FishingAccess | undefined | null) => a === 'admin' || a === 'open' || a === 'approved'

export interface FishingWord {
  id: string
  word: string // kanji, e.g. 経験
  answer: string // reading, e.g. けいけん
  near: string[] // near-miss readings (swim too)
  level: FishLevel
  golden: boolean
  kg: number
}

export interface FishingStart {
  game: string
  cost: number
  balance: number
  words: FishingWord[]
  pool: string[] // other readings, for the extra fish
}

/** What happened, in order: c = caught, m = got away (word lost), w = wrong fish tapped. */
export interface FishingEvent {
  q: string
  r: 'c' | 'm' | 'w'
}

export interface FishCatch {
  word: string
  reading: string
  level: FishLevel
  kg: number
  golden: boolean
  at?: string
}

export interface FishingResult {
  caught: number
  missed: number
  wrong: number
  /** 2 wrong fish ended the round (migration 0033) */
  game_over?: boolean
  best_combo: number
  kg: number
  heaviest: FishCatch | null
  record: boolean // heaviest fish you have ever caught
  week_kg: number
  rank: number | null
  balance: number
}

export interface FishingTopRow {
  username: string
  country_code: string | null
  kg: number
  fish: number
  rank: number
  me: boolean
}

export interface FishingStatus {
  access: FishingAccess
  /** an admin's pass (0025): may play until then, even below the level */
  pass_until: string | null
  /** "Ask for a pass" (0025): waiting, or declined (ask again after ask_after); null otherwise */
  pass_request: { status: 'pending' | 'declined'; ask_after: string | null } | null
  level: number
  min_level: number
  cost: number
  balance: number
  storage: { fish: number; kg: number }
  week_kg: number
  rank: number | null
  top: FishingTopRow[]
}

export interface FishStorage {
  fish: number
  kg: number
  levels: { level: FishLevel; fish: number; kg: number }[]
  heaviest: FishCatch | null
  list: FishCatch[]
}

export interface AdminFishingPerson {
  username: string
  name: string
  role: string
  status: 'pending' | 'approved' | 'declined'
  level: number
  requested_at: string
  decided_at: string | null
  fish: number
  kg: number
}

/** A pass that is still running (0025): plays until `until`, even below the level. */
export interface AdminFishingPass {
  username: string
  name: string
  role: string
  level: number
  until: string
  given_at: string
  given_by: string | null
  fish: number
  kg: number
}

/** Someone below the level who pressed "Ask for a pass" (0025). */
export interface AdminFishingPassRequest {
  username: string
  name: string
  role: string
  level: number
  requested_at: string
  fish: number
  kg: number
}

export interface AdminFishingOverview {
  auto_approve: boolean
  min_level: number
  cost: number
  people: AdminFishingPerson[]
  passes: AdminFishingPass[]
  pass_requests: AdminFishingPassRequest[]
  week: { rounds: number; kg: number }
}

/** The texts the game screen needs (fish.<key> in src/lib/i18n). */
export const FISHING_LABEL_KEYS = [
  'title', 'intro', 'how1', 'how2', 'how3', 'how4', 'start', 'starting', 'cost', 'balance', 'needCredits', 'storage',
  'storageLine', 'thisWeek', 'rankShort', 'top', 'topEmpty', 'you', 'tapReading', 'combo', 'gotAway', 'go', 'timeUp',
  'caught', 'missed', 'wrong', 'bestCombo', 'penalty', 'totalKg', 'heaviest', 'record', 'weekLine', 'again', 'back',
  'saving', 'quit', 'quitConfirm', 'sound', 'noWebgl', 'locked', 'lockedYou', 'askTitle', 'ask', 'asking', 'pending',
  'declined', 'askAgain', 'storageLink', 'aquariumLink', 'collectionLink', 'passUntil', 'askPass', 'askPassNote', 'passAsked', 'passDeclined',
  'gameOver', 'gameOverNote', 'hearts', 'lastChance', 'lastChanceNote',
] as const
export type FishingLabels = Record<(typeof FISHING_LABEL_KEYS)[number], string>

/** 12.5 → "12.5", 3 → "3.0" (weights always show one decimal). */
export const kg = (n: number | string | null | undefined) => (Number(n) || 0).toFixed(1)

/** "13 Dec, 18:30 GMT+9" — a pass's end, in Japan time (the same on the server and in the browser). */
export const passEnd = (iso: string, locale: string) =>
  new Date(iso).toLocaleString(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo', timeZoneName: 'short' })

/** Fish size on screen by weight: 0.5 kg → small, 25 kg+ → big. */
export const fishSize = (weight: number) => 0.8 + 0.6 * Math.min(Math.max(weight, 0) / 20, 1)

/** Admin → Kanji Fishing → Match results (admin_fishing_results, migration 0033). */
export interface AdminFishingResultPlayer {
  username: string
  fish: number
  kg: number
  credits: number
  winner: boolean
  /** normal rounds only */
  wrong?: number
  missed?: number
}
export interface AdminFishingResult {
  kind: 'round' | 'battle'
  id: string
  at: string
  level: string
  players: AdminFishingResultPlayer[]
  /** battles: win | draw | forfeit */
  result: string | null
  game_over: boolean
  forfeit: boolean
}
export interface AdminFishingResults {
  total: number
  list: AdminFishingResult[]
}

/** Open days (migration 0036): students play only on these days (Japan time); teachers and admins always. */
export interface FishingSchedule {
  on: boolean
  /** ISO days: 1 = Monday … 7 = Sunday */
  days: number[]
  from: string | null
  to: string | null
  open: boolean
  next_open: string | null
  closes_at: string | null
  staff: boolean
  open_for_me: boolean
  now: string
}

/** Short day names in a language (1 = Monday … 7 = Sunday). */
export function dayNames(days: number[], locale: string) {
  return days.map((d) => new Date(Date.UTC(2024, 0, d)).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' })).join(', ')
}

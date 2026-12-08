/** Special event species (migration 0034): shapes returned by the database. */

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
/** How it moves: fish swim, eels slither, crabs walk on the sand, jellies pulse, glide, shells sit, gadgets float. */
export type SpeciesKind = 'fish' | 'eel' | 'crab' | 'jelly' | 'glide' | 'shell' | 'gadget'

export const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary']
export const SPECIES_KINDS: SpeciesKind[] = ['fish', 'eel', 'crab', 'jelly', 'glide', 'shell', 'gadget']
export const SPECIES_BUCKET = 'species-images'
export const SPECIES_IMAGE_TYPES = ['image/png', 'image/webp']
export const MAX_SPECIES_IMAGE_BYTES = 1024 * 1024

export interface Species {
  id: number
  name_en: string
  name_ja: string
  kind: SpeciesKind
  rarity: Rarity
  image: string
}

export interface AdminSpecies extends Species {
  hidden: boolean
  caught: number
  players: number
}

/** Who can see a species in an event. */
export type SpeciesWho = 'all' | 'level' | 'class'
export type SpeciesPlaces = 'solo' | 'battle' | 'both'
export type EventMode = 'off' | 'test' | 'live'

export interface SpeciesEventItem {
  species: Species
  one_in: number
  total_limit: number | null
  per_player: number | null
  who: SpeciesWho
  min_level: number | null
  class_id: string | null
  question_level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1' | null
  places: SpeciesPlaces
  bonus_credits: number
  notify: boolean
  caught?: number
}

export interface SpeciesEvent {
  id: string
  title: string
  message: string
  starts_at: string
  ends_at: string
  mode: EventMode
  state: 'off' | 'soon' | 'test' | 'live' | 'ended'
  caught: number
  items: SpeciesEventItem[]
}

/** An event going on now (the banner in Kanji Fishing). */
export interface ActiveSpeciesEvent {
  id: string
  title: string
  message: string
  ends_at: string
  test: boolean
  species: Species[]
}

export interface SpeciesSpawn {
  id: string
  /** seconds into the round when it swims across */
  at: number
  species: Species
}

export interface SpeciesQuestion {
  word: string
  level: string
  seconds: number
  choices: string[]
}

export interface SpeciesAnswer {
  caught: boolean
  first?: boolean
  credits?: number
  collected?: number
  balance?: number
  /** the right reading (when it got away) */
  answer?: string
  late?: boolean
  /** the last one was just taken by someone else */
  gone?: boolean
  species: Species
}

export interface CollectionSpecies extends Species {
  count: number
  first_at: string | null
}

export interface SpeciesCollection {
  species: CollectionSpecies[]
  collected: number
}

/** Suggested settings for a new species in an event (all can be changed). */
export const RARITY_DEFAULTS: Record<Rarity, { one_in: number; total_limit: number | null }> = {
  common: { one_in: 5, total_limit: null },
  rare: { one_in: 15, total_limit: null },
  epic: { one_in: 40, total_limit: 30 },
  legendary: { one_in: 100, total_limit: 5 },
}

export const RARITY_STYLE: Record<Rarity, { badge: string; ring: string; glow: string }> = {
  common: { badge: 'bg-[#7a8b99] text-white', ring: 'ring-[#c5ced6]', glow: '' },
  rare: { badge: 'bg-[#2f7de1] text-white', ring: 'ring-[#8fbaf0]', glow: '' },
  epic: { badge: 'bg-[#9b4de0] text-white', ring: 'ring-[#c9a3f0]', glow: 'shadow-[0_0_14px_rgba(155,77,224,0.45)]' },
  legendary: {
    badge: 'bg-gradient-to-r from-[#f5a400] to-[#e8452c] text-white',
    ring: 'ring-[#f5c542]',
    glow: 'shadow-[0_0_18px_rgba(245,180,0,0.65)]',
  },
}

/** A species name in the reader's language (Japanese name in Japanese when there is one). */
export function speciesName(s: Pick<Species, 'name_en' | 'name_ja'>, locale: string) {
  return locale === 'ja' && s.name_ja ? s.name_ja : s.name_en
}

/** Picture addresses the database accepts: an app picture or an https link. */
export function validSpeciesImage(v: string) {
  return /^(\/species\/[a-z0-9_-]+\.(png|webp)|https:\/\/[^\s"<>]+)$/.test(v)
}

/** Part 2 (migration 0035): an event creature in my aquarium. */
export interface AquaCreature {
  id: number
  species: Species
  feeds: number
  max_feeds: number
  added_at: string
  last_fed_at: string | null
  fed_today: boolean
}

export interface MySpeciesAquarium {
  tank: AquaCreature[]
  /** caught species not in the tank yet (rarest first) */
  can_add: (Species & { count: number })[]
}

/** Someone's creatures on their profile. */
export interface PublicCreature {
  id: number
  species: Species
  feeds: number
}

/** Creatures grow with every daily feed: 1× to 2× at 30 feeds. */
export const CREATURE_MAX_FEEDS = 30
export function creatureScale(feeds: number) {
  return 1 + Math.min(CREATURE_MAX_FEEDS, Math.max(0, feeds)) / CREATURE_MAX_FEEDS
}

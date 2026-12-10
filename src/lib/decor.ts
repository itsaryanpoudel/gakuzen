/** Aquarium decorations (migration 0040). */
export type DecorKind = 'background' | 'sand' | 'center' | 'side' | 'corner' | 'diver' | 'equipment' | 'flag'
export type DecorSpot = 'background' | 'sand' | 'left' | 'center' | 'right' | 'corner' | 'diver' | 'equipment' | 'flag'
export const DECOR_SPOTS: DecorSpot[] = ['flag', 'background', 'sand', 'left', 'center', 'right', 'corner', 'diver', 'equipment']

/** Items with a small helpful effect (only while placed). */
export const HELPFUL = new Set(['bubbler', 'auto_feeder', 'filter', 'thermometer', 'feeding_ring', 'snail'])

export interface DecorItem { key: string; kind: DecorKind; price: number; owned: boolean }
/** How a tank is decorated: {spot: item key} and the heaviest fish's kanji (for the kanji stone). */
export interface TankDecor {
  placed: Partial<Record<DecorSpot, string>>
  best_word: string | null
  /** country code, only while the flag is in the tank (0042) */
  country?: string | null
}
export interface MyDecor extends TankDecor {
  balance: number
  /** my own country (Settings), for the flag in the shop */
  my_country?: string | null
  items: DecorItem[]
  /** the fresh aquarium after buying/placing (helpful items change feeding) */
  aquarium?: import('./aquarium').MyAquarium | null
}

export const fits = (spot: DecorSpot, kind: DecorKind) => spot === kind || ((spot === 'left' || spot === 'right') && kind === 'side')

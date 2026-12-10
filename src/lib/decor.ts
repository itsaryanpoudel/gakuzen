/** Aquarium decorations (migration 0040). */
export type DecorKind = 'background' | 'sand' | 'center' | 'side' | 'corner' | 'diver' | 'equipment'
export type DecorSpot = 'background' | 'sand' | 'left' | 'center' | 'right' | 'corner' | 'diver' | 'equipment'
export const DECOR_SPOTS: DecorSpot[] = ['background', 'sand', 'left', 'center', 'right', 'corner', 'diver', 'equipment']

/** Items with a small helpful effect (only while placed). */
export const HELPFUL = new Set(['bubbler', 'auto_feeder', 'filter', 'thermometer', 'feeding_ring', 'snail'])

export interface DecorItem { key: string; kind: DecorKind; price: number; owned: boolean }
/** How a tank is decorated: {spot: item key} and the heaviest fish's kanji (for the kanji stone). */
export interface TankDecor { placed: Partial<Record<DecorSpot, string>>; best_word: string | null }
export interface MyDecor extends TankDecor {
  balance: number
  items: DecorItem[]
  /** the fresh aquarium after buying/placing (helpful items change feeding) */
  aquarium?: import('./aquarium').MyAquarium | null
}

export const fits = (spot: DecorSpot, kind: DecorKind) => spot === kind || ((spot === 'left' || spot === 'right') && kind === 'side')

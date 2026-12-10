/** Aquarium decorations (migration 0040). */
export type DecorKind = 'background' | 'sand' | 'center' | 'side' | 'corner' | 'diver'
export type DecorSpot = 'background' | 'sand' | 'left' | 'center' | 'right' | 'corner' | 'diver'
export const DECOR_SPOTS: DecorSpot[] = ['background', 'sand', 'left', 'center', 'right', 'corner', 'diver']

export interface DecorItem { key: string; kind: DecorKind; price: number; owned: boolean }
/** How a tank is decorated: {spot: item key} and the heaviest fish's kanji (for the kanji stone). */
export interface TankDecor { placed: Partial<Record<DecorSpot, string>>; best_word: string | null }
export interface MyDecor extends TankDecor { balance: number; items: DecorItem[] }

export const fits = (spot: DecorSpot, kind: DecorKind) => spot === kind || ((spot === 'left' || spot === 'right') && kind === 'side')

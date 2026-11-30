// Flashcards (migration 0013): cards made from the vocabulary and kanji
// questions, studied with spaced repetition.
export type FlashDeck = 'vocabulary' | 'kanji'
export const FLASH_DECKS: FlashDeck[] = ['vocabulary', 'kanji']

export interface Flashcard {
  key: string
  word: string
  reading: string | null
  meaning: string
  example_jp: string | null
  example_en: string | null
  /** missed (wrong in a quiz) · review (due) · new · difficult */
  state: 'missed' | 'review' | 'new' | 'difficult'
}

export interface DeckSummary {
  level: string
  deck: FlashDeck
  total: number
  learned: number
  due: number
  new: number
  difficult: number
  missed: number
}

export interface FlashSummary {
  today: number
  decks: DeckSummary[]
}

/** Same icon and colours as the Kanji / Vocabulary quiz cards. */
export const DECK_LOOK: Record<FlashDeck, { icon: string; text: string; bar: string; tint: string }> = {
  vocabulary: { icon: '語', text: 'text-indigo', bar: 'bg-sky', tint: 'bg-sky/10' },
  kanji: { icon: '漢', text: 'text-coral', bar: 'bg-coral', tint: 'bg-coral/10' },
}

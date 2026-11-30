// Goal, bio and accuracy numbers on My Page (migration 0009).

export interface LevelCount {
  answered: number
  correct: number
}

export interface ProfileExtras {
  goal_level: string | null
  goal_date: string | null
  bio: string | null
  levels: Partial<Record<'N1' | 'N2' | 'N3' | 'N4' | 'N5', LevelCount>>
  categories: Partial<Record<'kanji' | 'vocabulary' | 'grammar', LevelCount>>
  /** Missing until migration 0010 has been run. */
  grammar?: { quizzes: number; levels: Partial<Record<'N1' | 'N2' | 'N3' | 'N4' | 'N5', LevelCount>> }
}

/** Ring / badge colour per JLPT level (same as the level cards). */
export const LEVEL_HEX: Record<string, string> = {
  N5: '#0CA678',
  N4: '#1C7ED6',
  N3: '#E8590C',
  N2: '#E03131',
  N1: '#6741D9',
}

export const pct = (c?: LevelCount) => (c && c.answered ? Math.round((100 * c.correct) / c.answered) : 0)

// Avatar, goal and bio on My Page (stored on profiles, migration 0009).

/** Must match public._avatar_emojis() in supabase/migrations/0009_profile_extras.sql. */
export const AVATAR_EMOJIS = [
  '🐱', '🐶', '🦊', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🐰', '🐻', '🐧',
  '🦉', '🐢', '🐬', '🦄', '🌸', '🌻', '🍙', '🍣', '🍵', '🗻', '⛩️', '🎌',
  '📚', '✏️', '🎧', '⚽', '🎸', '🚀', '⭐', '🌈',
] as const

export const AVATAR_COLORS = ['indigo', 'sky', 'mint', 'sun', 'coral', 'grape', 'pink', 'teal'] as const
export type AvatarColor = (typeof AVATAR_COLORS)[number]

export const AVATAR_BG: Record<AvatarColor, string> = {
  indigo: 'from-[#4C6EF5] to-[#364FC7]',
  sky: 'from-[#74C0FC] to-[#1C7ED6]',
  mint: 'from-[#63E6BE] to-[#0CA678]',
  sun: 'from-[#FFD43B] to-[#F59F00]',
  coral: 'from-[#FFA8A8] to-[#F03E3E]',
  grape: 'from-[#B197FC] to-[#7048E8]',
  pink: 'from-[#FAA2C1] to-[#D6336C]',
  teal: 'from-[#66D9E8] to-[#1098AD]',
}

export interface LevelCount {
  answered: number
  correct: number
}

export interface ProfileExtras {
  avatar_emoji: string | null
  avatar_color: AvatarColor | null
  goal_level: string | null
  goal_date: string | null
  bio: string | null
  levels: Partial<Record<'N1' | 'N2' | 'N3' | 'N4' | 'N5', LevelCount>>
  categories: Partial<Record<'kanji' | 'vocabulary', LevelCount>>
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

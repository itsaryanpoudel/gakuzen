/**
 * Achievements shown on public profiles. They are calculated from quiz
 * results on the fly (nothing extra is stored), so they can be changed
 * here at any time without losing data.
 *
 * PLACEHOLDER LIST — the final achievements have not been confirmed by
 * the project owner. See docs/PROJECT_DECISIONS.md.
 */
export interface ProfileStats {
  total_quizzes: number
  perfect_count: number
  levels_tried: number
  growth: { level: number }
}

/** Titles and descriptions are translated: keys `ach.<id>.title` / `ach.<id>.desc`. */
export interface Achievement {
  id: 'first-quiz' | 'ten-quizzes' | 'fifty-quizzes' | 'perfect' | 'all-levels' | 'level-ten'
  earned: (s: ProfileStats) => boolean
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-quiz', earned: (s) => s.total_quizzes >= 1 },
  { id: 'ten-quizzes', earned: (s) => s.total_quizzes >= 10 },
  { id: 'fifty-quizzes', earned: (s) => s.total_quizzes >= 50 },
  { id: 'perfect', earned: (s) => s.perfect_count >= 1 },
  { id: 'all-levels', earned: (s) => s.levels_tried >= 5 },
  { id: 'level-ten', earned: (s) => s.growth.level >= 10 },
]

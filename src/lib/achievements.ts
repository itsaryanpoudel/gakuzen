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

export interface Achievement {
  id: string
  title: string
  description: string
  earned: (s: ProfileStats) => boolean
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-quiz', title: 'First Step', description: 'Completed a first quiz', earned: (s) => s.total_quizzes >= 1 },
  { id: 'ten-quizzes', title: 'Steady Learner', description: 'Completed 10 quizzes', earned: (s) => s.total_quizzes >= 10 },
  { id: 'fifty-quizzes', title: 'Dedicated', description: 'Completed 50 quizzes', earned: (s) => s.total_quizzes >= 50 },
  { id: 'perfect', title: 'Perfect Score', description: 'Answered every question correctly in a quiz', earned: (s) => s.perfect_count >= 1 },
  { id: 'all-levels', title: 'Explorer', description: 'Completed quizzes at all five JLPT levels', earned: (s) => s.levels_tried >= 5 },
  { id: 'level-ten', title: 'Growing Strong', description: 'Reached growth level 10', earned: (s) => s.growth.level >= 10 },
]

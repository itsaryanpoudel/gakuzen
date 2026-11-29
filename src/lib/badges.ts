// Collectible badges on My Page. Calculated from the student's results
// every time (nothing is stored), so the list can change at any time.
// Titles/descriptions: i18n keys `badge.<id>.title` / `.desc`
// (level stars use `badge.star.*` with {level}).
import { pct, type LevelCount } from './profile-extras'

export interface BadgeStats {
  total_quizzes: number
  total_questions: number
  perfect_count: number
  levels_tried: number
  growth_level: number
  best_streak: number
  levels: Partial<Record<string, LevelCount>>
}

export interface Badge {
  id: string
  emoji: string
  /** Tailwind gradient for an earned badge. */
  tone: string
  earned: boolean
  current: number
  target: number
  /** Progress is a percentage (level stars after 50 answers). */
  percent?: boolean
  level?: string
}

const T = {
  blue: 'from-[#4DABF7] to-[#1C7ED6]',
  orange: 'from-[#FFA94D] to-[#E8590C]',
  green: 'from-[#38D9A9] to-[#0CA678]',
  purple: 'from-[#B197FC] to-[#7048E8]',
  pink: 'from-[#F783AC] to-[#D6336C]',
  gold: 'from-[#FFD43B] to-[#F59F00]',
  red: 'from-[#FF8787] to-[#E03131]',
}

const count = (id: string, emoji: string, tone: string, current: number, target: number): Badge => ({
  id,
  emoji,
  tone,
  current: Math.min(current, target),
  target,
  earned: current >= target,
})

export function computeBadges(s: BadgeStats): Badge[] {
  const stars: Badge[] = ['N5', 'N4', 'N3', 'N2', 'N1'].map((lv) => {
    const c = s.levels[lv]
    const answered = c?.answered ?? 0
    const accuracy = pct(c)
    const enough = answered >= 50
    return {
      id: `star-${lv}`,
      emoji: '⭐',
      tone: T.gold,
      level: lv,
      earned: enough && accuracy >= 80,
      // first 50 answers, then the accuracy towards 80%
      current: enough ? Math.min(accuracy, 80) : answered,
      target: enough ? 80 : 50,
      percent: enough,
    }
  })
  return [
    count('quiz-1', '📝', T.blue, s.total_quizzes, 1),
    count('quiz-10', '📚', T.blue, s.total_quizzes, 10),
    count('quiz-50', '🏅', T.blue, s.total_quizzes, 50),
    count('quiz-100', '🏆', T.blue, s.total_quizzes, 100),
    count('q-100', '✍️', T.green, s.total_questions, 100),
    count('q-500', '🧠', T.green, s.total_questions, 500),
    count('q-1000', '🌟', T.green, s.total_questions, 1000),
    count('perfect-1', '🎯', T.pink, s.perfect_count, 1),
    count('perfect-5', '💎', T.pink, s.perfect_count, 5),
    count('perfect-20', '👑', T.pink, s.perfect_count, 20),
    count('streak-3', '🔥', T.orange, s.best_streak, 3),
    count('streak-7', '⚡', T.orange, s.best_streak, 7),
    count('streak-30', '🌋', T.orange, s.best_streak, 30),
    count('level-5', '🌱', T.purple, s.growth_level, 5),
    count('level-10', '🌿', T.purple, s.growth_level, 10),
    count('level-20', '🌳', T.purple, s.growth_level, 20),
    count('explorer', '🗾', T.red, s.levels_tried, 5),
    ...stars,
  ]
}

// Collectible badges on My Page. Calculated from the student's results
// every time (nothing is stored), so the list can change at any time.
// Titles/descriptions: i18n keys `badge.<id>.title` / `.desc`
// (level stars use `badge.star.*`, grammar stars `badge.gstar.*`, with {level}).
// Popup texts: `badge.m.<group>` (what it means) and `badge.h.<group>` or
// `badge.h.<id>` (how to get it; the id version is for the "first …" badges).
import { pct, type LevelCount, type ProfileExtras } from './profile-extras'

export interface BadgeStats {
  total_quizzes: number
  total_questions: number
  perfect_count: number
  levels_tried: number
  growth_level: number
  best_streak: number
  levels: Partial<Record<string, LevelCount>>
  /** Grammar: finished Grammar quizzes, and answers per level (migration 0010). */
  grammar_quizzes: number
  grammar_levels: Partial<Record<string, LevelCount>>
}

export interface Badge {
  id: string
  /** Series the badge belongs to (quiz, q, perfect, streak, level, explorer, star, grammar, gstar):
   *  picks the "what it means" / "how to get it" texts in the badge popup. */
  group: string
  emoji: string
  /** Tailwind gradient for an earned badge. */
  tone: string
  earned: boolean
  current: number
  target: number
  /** Progress is a percentage (level stars after 50 answers). */
  percent?: boolean
  level?: string
  /** i18n key prefix when it isn't `badge.<id>` (the level stars). */
  i18n?: string
}

const T = {
  blue: 'from-[#4DABF7] to-[#1C7ED6]',
  orange: 'from-[#FFA94D] to-[#E8590C]',
  green: 'from-[#38D9A9] to-[#0CA678]',
  purple: 'from-[#B197FC] to-[#7048E8]',
  pink: 'from-[#F783AC] to-[#D6336C]',
  gold: 'from-[#FFD43B] to-[#F59F00]',
  red: 'from-[#FF8787] to-[#E03131]',
  teal: 'from-[#63E6BE] to-[#0CA678]',
}

const count = (id: string, emoji: string, tone: string, current: number, target: number): Badge => ({
  id,
  group: id.split('-')[0],
  emoji,
  tone,
  current: Math.min(current, target),
  target,
  earned: current >= target,
})

/** A star per JLPT level: 50+ answers at that level with 80%+ correct. */
function levelStars(prefix: string, i18n: string, emoji: string, tone: string, levels: Partial<Record<string, LevelCount>>): Badge[] {
  return ['N5', 'N4', 'N3', 'N2', 'N1'].map((lv) => {
    const c = levels[lv]
    const answered = c?.answered ?? 0
    const accuracy = pct(c)
    const enough = answered >= 50
    return {
      id: `${prefix}-${lv}`,
      group: prefix,
      emoji,
      tone,
      level: lv,
      i18n,
      earned: enough && accuracy >= 80,
      // first 50 answers, then the accuracy towards 80%
      current: enough ? Math.min(accuracy, 80) : answered,
      target: enough ? 80 : 50,
      percent: enough,
    }
  })
}

export function computeBadges(s: BadgeStats): Badge[] {
  const grammarAnswered = Object.values(s.grammar_levels).reduce((n, c) => n + (c?.answered ?? 0), 0)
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
    ...levelStars('star', 'badge.star', '⭐', T.gold, s.levels),
    // Grammar (文法)
    count('grammar-1', '🖋️', T.teal, s.grammar_quizzes, 1),
    count('grammar-100', '📖', T.teal, grammarAnswered, 100),
    count('grammar-500', '🎓', T.teal, grammarAnswered, 500),
    ...levelStars('gstar', 'badge.gstar', '💮', T.teal, s.grammar_levels),
  ]
}

/** The numbers the badges are calculated from (get_public_profile + get_profile_activity + get_profile_extras). */
export function badgeStatsFrom(
  p: { total_quizzes: number; total_questions: number; perfect_count: number; levels_tried: number; growth: { level: number } },
  bestStreak: number,
  extras: ProfileExtras,
): BadgeStats {
  return {
    total_quizzes: p.total_quizzes,
    total_questions: p.total_questions,
    perfect_count: p.perfect_count,
    levels_tried: p.levels_tried,
    growth_level: p.growth.level,
    best_streak: bestStreak,
    levels: extras.levels,
    grammar_quizzes: extras.grammar?.quizzes ?? 0,
    grammar_levels: extras.grammar?.levels ?? {},
  }
}

/** i18n keys for a badge's name and "what it means" (with the {level} value for the stars). */
export function badgeTextKeys(b: Badge) {
  return { title: `${b.i18n ?? `badge.${b.id}`}.title`, meaning: `badge.m.${b.group}`, values: { level: b.level ?? '' } }
}

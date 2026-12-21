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
  /** Fishing, Aquarium, friends and flashcards (migration 0031; zeros before it is run). */
  more: BadgeExtras
}

/** The numbers from get_badge_extras (migration 0031). */
export interface BadgeExtras {
  fish: { count: number; kg: number; golden: number; top_weeks: number }
  aquarium: { added: number; strongest: number; longest_days: number; most_alive: number }
  friends: number
  cards: { reviewed: number; best_streak: number }
  /** Kanji Fishing battles (migration 0032): finished battles and wins. */
  battle: { played: number; wins: number }
  /** Japanese Zero Course (migration 0055): lessons passed, and the big review tests passed. */
  zero: { passed: number; hira: boolean; kata: boolean; kanji: boolean; grad: boolean }
}

export const EMPTY_BADGE_EXTRAS: BadgeExtras = {
  fish: { count: 0, kg: 0, golden: 0, top_weeks: 0 },
  aquarium: { added: 0, strongest: 0, longest_days: 0, most_alive: 0 },
  friends: 0,
  cards: { reviewed: 0, best_streak: 0 },
  battle: { played: 0, wins: 0 },
  zero: { passed: 0, hira: false, kata: false, kanji: false, grad: false },
}

/** Reads get_badge_extras' answer safely (missing numbers = 0, e.g. before 0031 is run). */
export function badgeExtrasFrom(raw: unknown): BadgeExtras {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const part = (k: string) => (o[k] && typeof o[k] === 'object' ? (o[k] as Record<string, unknown>) : {})
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0)
  const f = part('fish')
  const a = part('aquarium')
  const c = part('cards')
  const b = part('battle')
  const z = part('zero')
  return {
    fish: { count: n(f.count), kg: n(f.kg), golden: n(f.golden), top_weeks: n(f.top_weeks) },
    aquarium: { added: n(a.added), strongest: n(a.strongest), longest_days: n(a.longest_days), most_alive: n(a.most_alive) },
    friends: n(o.friends),
    cards: { reviewed: n(c.reviewed), best_streak: n(c.best_streak) },
    battle: { played: n(b.played), wins: n(b.wins) },
    zero: { passed: n(z.passed), hira: z.hira === true, kata: z.kata === true, kanji: z.kanji === true, grad: z.grad === true },
  }
}

export interface Badge {
  id: string
  /** Series the badge belongs to (quiz, q, perfect, streak, level, explorer, star, grammar, gstar,
   *  fish, golden, kg, topfish, aqua, aquaalive, strong, aquadays, friend, cards, cardstreak, battle, battlewin, zerohira, zerokata, zerokanji, zerograd):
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
  sea: 'from-[#66D9E8] to-[#1098AD]',
  indigo: 'from-[#91A7FF] to-[#4263EB]',
  lime: 'from-[#A9E34B] to-[#66A80F]',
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
  const m = s.more
  return [
    count('quiz-1', '📝', T.blue, s.total_quizzes, 1),
    count('quiz-10', '📚', T.blue, s.total_quizzes, 10),
    count('quiz-50', '🏅', T.blue, s.total_quizzes, 50),
    count('quiz-100', '🏆', T.blue, s.total_quizzes, 100),
    count('quiz-250', '🎖️', T.blue, s.total_quizzes, 250),
    count('quiz-500', '🏛️', T.blue, s.total_quizzes, 500),
    count('q-100', '✍️', T.green, s.total_questions, 100),
    count('q-500', '🧠', T.green, s.total_questions, 500),
    count('q-1000', '🌟', T.green, s.total_questions, 1000),
    count('q-2500', '💫', T.green, s.total_questions, 2500),
    count('q-5000', '🌌', T.green, s.total_questions, 5000),
    count('perfect-1', '🎯', T.pink, s.perfect_count, 1),
    count('perfect-5', '💎', T.pink, s.perfect_count, 5),
    count('perfect-20', '👑', T.pink, s.perfect_count, 20),
    count('perfect-50', '🏵️', T.pink, s.perfect_count, 50),
    count('perfect-100', '💯', T.pink, s.perfect_count, 100),
    count('streak-3', '🔥', T.orange, s.best_streak, 3),
    count('streak-7', '⚡', T.orange, s.best_streak, 7),
    count('streak-14', '☄️', T.orange, s.best_streak, 14),
    count('streak-30', '🌋', T.orange, s.best_streak, 30),
    count('streak-100', '☀️', T.orange, s.best_streak, 100),
    count('level-5', '🌱', T.purple, s.growth_level, 5),
    count('level-10', '🌿', T.purple, s.growth_level, 10),
    count('level-20', '🌳', T.purple, s.growth_level, 20),
    count('level-30', '🌸', T.purple, s.growth_level, 30),
    count('explorer', '🗾', T.red, s.levels_tried, 5),
    ...levelStars('star', 'badge.star', '⭐', T.gold, s.levels),
    // Grammar (文法)
    count('grammar-1', '🖋️', T.teal, s.grammar_quizzes, 1),
    count('grammar-100', '📖', T.teal, grammarAnswered, 100),
    count('grammar-500', '🎓', T.teal, grammarAnswered, 500),
    count('grammar-1000', '📜', T.teal, grammarAnswered, 1000),
    ...levelStars('gstar', 'badge.gstar', '💮', T.teal, s.grammar_levels),
    // Kanji Fishing
    count('fish-1', '🎣', T.sea, m.fish.count, 1),
    count('fish-50', '🐟', T.sea, m.fish.count, 50),
    count('fish-500', '🐋', T.sea, m.fish.count, 500),
    count('golden-1', '✨', T.gold, m.fish.golden, 1),
    count('kg-100', '⚖️', T.sea, Math.floor(m.fish.kg), 100),
    count('topfish', '🥇', T.gold, m.fish.top_weeks, 1),
    // Aquarium
    count('aqua-1', '🐠', T.sea, m.aquarium.added, 1),
    count('aquaalive-5', '🪸', T.sea, m.aquarium.most_alive, 5),
    count('strong-10', '💪', T.lime, m.aquarium.strongest, 10),
    count('strong-30', '🦈', T.lime, m.aquarium.strongest, 30),
    count('aquadays-30', '🗓️', T.lime, m.aquarium.longest_days, 30),
    // Friends
    count('friend-1', '🤝', T.indigo, m.friends, 1),
    count('friend-5', '👫', T.indigo, m.friends, 5),
    count('friend-20', '🎉', T.indigo, m.friends, 20),
    // Flashcards
    count('cards-1', '🃏', T.indigo, m.cards.reviewed, 1),
    count('cardstreak-7', '📅', T.indigo, m.cards.best_streak, 7),
    count('cards-1000', '🗂️', T.indigo, m.cards.reviewed, 1000),
    // Kanji Fishing battles
    count('battle-1', '⚔️', T.red, m.battle.played, 1),
    count('battlewin-1', '🏆', T.red, m.battle.wins, 1),
    count('battlewin-10', '👑', T.red, m.battle.wins, 10),
    // Japanese Zero Course: pass the Hiragana review (lesson 13) / Katakana review (lesson 21)
    count('zerohira-1', 'あ', T.pink, m.zero.hira ? 1 : 0, 1),
    count('zerokata-1', 'ア', T.purple, m.zero.kata ? 1 : 0, 1),
    // … the kanji review (lesson 42) / the graduation test (lesson 50)
    count('zerokanji-1', '漢', T.teal, m.zero.kanji ? 1 : 0, 1),
    count('zerograd-1', '🎓', T.gold, m.zero.grad ? 1 : 0, 1),
  ]
}

/** The numbers the badges are calculated from (get_public_profile + get_profile_activity + get_profile_extras + get_badge_extras). */
export function badgeStatsFrom(
  p: { total_quizzes: number; total_questions: number; perfect_count: number; levels_tried: number; growth: { level: number } },
  bestStreak: number,
  extras: ProfileExtras,
  more: BadgeExtras = EMPTY_BADGE_EXTRAS,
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
    more,
  }
}

/** i18n keys for a badge's name and "what it means" (with the {level} value for the stars). */
export function badgeTextKeys(b: Badge) {
  return { title: `${b.i18n ?? `badge.${b.id}`}.title`, meaning: `badge.m.${b.group}`, values: { level: b.level ?? '' } }
}

import data from './n5-vocabulary.json'
import type { QuestionRuby, RubySegs } from './index'

/**
 * Furigana for the N5 vocabulary questions (owner, Dec 2026: N5 students
 * found the kanji hard). Made by scripts/build-furigana.mjs from the
 * built-in question list and checked by hand (scripts/furigana-fixes.txt).
 * A text that isn't in the list (e.g. edited in the sheet since) is simply
 * shown without readings. Server only: the list is ~110 KB.
 */
const MAP = data as unknown as Record<string, RubySegs>

export const hasFurigana = (level: string | null | undefined, category: string | null | undefined) =>
  level === 'N5' && category === 'vocabulary'

export function furiganaOf(text: string | null | undefined): RubySegs | null {
  return text ? (MAP[text.trim()] ?? null) : null
}

/** Readings for a question's text, answer choices and example sentence — N5 vocabulary only. */
export function furiganaForQuestion(q: {
  level: string | null
  category: string
  prompt: string
  options: string[]
  explanation_en?: string | null
}): QuestionRuby | undefined {
  if (!hasFurigana(q.level, q.category)) return undefined
  return {
    prompt: furiganaOf(q.prompt),
    options: q.options.map((o) => furiganaOf(o)),
    explanation: furiganaOf(q.explanation_en?.split('\n')[0]),
  }
}

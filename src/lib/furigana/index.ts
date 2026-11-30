/**
 * Furigana (small readings above kanji). A text is a list of segments:
 * ["学校", "がっこう"] = kanji with its reading, ["へ"] = plain text.
 * The readings themselves are in n5-vocabulary.json (server only — see
 * server.ts); pages pass the segments they need to the screens.
 */
export type RubySeg = [string] | [string, string]
export type RubySegs = RubySeg[]

/** Readings for one question (null = show the plain text). */
export interface QuestionRuby {
  prompt: RubySegs | null
  options: (RubySegs | null)[]
  /** The first line of the explanation (the example sentence). */
  explanation: RubySegs | null
}

export const segsText = (segs: RubySegs) => segs.map((s) => s[0]).join('')

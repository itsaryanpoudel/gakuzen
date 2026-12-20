// Japanese Zero Course: the 50 lessons, their teaching cards and the quiz
// maker. Lessons above ZERO_BUILT are shown on the map as "coming soon"
// (the database setting zero_settings.max_lesson decides what can be
// finished). Words for every lesson are in text-<lang>.ts.

import { HIRA_BASIC, HIRA_DAKU, HIRA_YOON, KANA_BY_CH, KATA_BASIC, KATA_DAKU, KATA_YOON } from './kana'

/** Lessons with content in the app so far (part 1 of the build). */
export const ZERO_BUILT = 21
export const ZERO_TOTAL = 50

export type LessonKind = 'lesson' | 'review' | 'grad'
export type PartId = 1 | 2 | 3 | 4 | 5 | 6 | 7

export const REVIEWS = [13, 21, 28, 35, 42, 49]

export function lessonKind(n: number): LessonKind {
  if (n === 50) return 'grad'
  return REVIEWS.includes(n) ? 'review' : 'lesson'
}

export function partOf(n: number): PartId {
  if (n <= 13) return 1
  if (n <= 21) return 2
  if (n <= 28) return 3
  if (n <= 35) return 4
  if (n <= 42) return 5
  if (n <= 49) return 6
  return 7
}

export const PART_EMOJI: Record<PartId, string> = { 1: 'あ', 2: 'ア', 3: '💬', 4: '🔢', 5: '漢', 6: '📝', 7: '🎓' }

// The big character shown on each lesson's map stop.
export const LESSON_MARK: Record<number, string> = {
  1: 'あ', 2: 'か', 3: 'さ', 4: 'た', 5: 'な', 6: 'は', 7: 'ま', 8: 'や', 9: 'ら', 10: 'が', 11: 'きゃ', 12: 'っ', 13: '⭐',
  14: 'ア', 15: 'サ', 16: 'ナ', 17: 'マ', 18: 'ガ', 19: 'ティ', 20: 'シツ', 21: '⭐',
  22: '👋', 23: '🙋', 24: '👪', 25: '🍙', 26: '🏠', 27: '🎨', 28: '⭐',
  29: '1', 30: '万', 31: '円', 32: '曜', 33: '月', 34: '時', 35: '⭐',
  36: '一', 37: '百', 38: '日', 39: '山', 40: '人', 41: '大', 42: '⭐',
  43: 'これ', 44: 'です', 45: 'か?', 46: 'ます', 47: 'を', 48: 'ません', 49: '⭐', 50: '🎓',
}

// ---------------------------------------------------------------------
// Teaching cards
// ---------------------------------------------------------------------
export type Card =
  | { t: 'kana'; ch: string }
  | { t: 'rule'; id: string; show?: string; say?: string }
  | { t: 'group'; chars: string[] }
  | { t: 'pair'; id: string; chars: string[] }
  | { t: 'words'; id: string; words: [string, string, string][] }

// ---------------------------------------------------------------------
// Quiz
// ---------------------------------------------------------------------
export type QuizKind = 'see' | 'say' | 'listen' | 'match'

export type Question =
  /** show a character, choose its romaji */
  | { kind: 'see'; ch: string; options: string[]; answer: string }
  /** show romaji, choose the character */
  | { kind: 'say'; ro: string; options: string[]; answer: string }
  /** play the sound, choose the character */
  | { kind: 'listen'; ch: string; options: string[]; answer: string }
  /** match 4 characters with their romaji */
  | { kind: 'match'; pairs: [string, string][] }
  /** hear a word, choose how it is written (small っ, long sounds) */
  | { kind: 'word'; say: string; options: string[]; answer: string; ro: string }

export interface LessonDef {
  n: number
  cards: Card[]
  /** characters asked in the quiz */
  pool: string[]
  /** characters that may appear as wrong answers (already learned) */
  extra: string[]
  size: number
  pattern: QuizKind[]
  /** look-alike sets: wrong answers come from the same set first */
  sets?: string[][]
  /** lesson 12: words that sound almost the same */
  wordPairs?: [string, string, string, string][] // [a, a romaji, b, b romaji]
}

const kanaCards = (chars: string[]): Card[] => chars.map((ch) => ({ t: 'kana', ch }))
const upTo = (list: string[], last: string) => list.slice(0, list.indexOf(last) + 1)
const LESSON_PATTERN: QuizKind[] = ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see']
const REVIEW_PATTERN: QuizKind[] = ['see', 'say', 'listen', 'see', 'say', 'listen', 'match', 'see', 'listen', 'say']

function basic(n: number, chars: string, before: string[]): LessonDef {
  const pool = chars.split('')
  return { n, cards: kanaCards(pool), pool, extra: before, size: 8, pattern: LESSON_PATTERN }
}

const H = HIRA_BASIC
const K = KATA_BASIC

export const LESSONS: Record<number, LessonDef> = {
  1: basic(1, 'あいうえお', []),
  2: basic(2, 'かきくけこ', upTo(H, 'お')),
  3: basic(3, 'さしすせそ', upTo(H, 'こ')),
  4: basic(4, 'たちつてと', upTo(H, 'そ')),
  5: basic(5, 'なにぬねの', upTo(H, 'と')),
  6: basic(6, 'はひふへほ', upTo(H, 'の')),
  7: basic(7, 'まみむめも', upTo(H, 'ほ')),
  8: basic(8, 'やゆよわをん', upTo(H, 'も')),
  9: basic(9, 'らりるれろ', upTo(H, 'ん')),
  10: {
    n: 10,
    cards: [
      { t: 'rule', id: 'daku', show: 'か → が' },
      { t: 'group', chars: ['が', 'ぎ', 'ぐ', 'げ', 'ご'] },
      { t: 'group', chars: ['ざ', 'じ', 'ず', 'ぜ', 'ぞ'] },
      { t: 'group', chars: ['だ', 'ぢ', 'づ', 'で', 'ど'] },
      { t: 'group', chars: ['ば', 'び', 'ぶ', 'べ', 'ぼ'] },
      { t: 'rule', id: 'handaku', show: 'は → ぱ' },
      { t: 'group', chars: ['ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ'] },
    ],
    pool: HIRA_DAKU.filter((c) => c !== 'ぢ' && c !== 'づ'),
    extra: H,
    size: 10,
    pattern: ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see', 'listen', 'say'],
  },
  11: {
    n: 11,
    cards: [
      { t: 'rule', id: 'yoon', show: 'き + ゃ → きゃ' },
      { t: 'group', chars: ['きゃ', 'きゅ', 'きょ'] },
      { t: 'group', chars: ['しゃ', 'しゅ', 'しょ'] },
      { t: 'group', chars: ['ちゃ', 'ちゅ', 'ちょ'] },
      { t: 'group', chars: ['にゃ', 'ひゃ', 'みゃ', 'りゃ'] },
      { t: 'group', chars: ['ぎゃ', 'じゃ', 'びゃ', 'ぴゃ'] },
    ],
    pool: HIRA_YOON,
    extra: [],
    size: 10,
    pattern: ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see', 'listen', 'say'],
  },
  12: {
    n: 12,
    cards: [
      { t: 'rule', id: 'sokuon', show: 'き っ て', say: 'きって' },
      { t: 'words', id: 'sokuon', words: [['きって', 'kitte', '📮'], ['がっこう', 'gakkou', '🏫'], ['ねっこ', 'nekko', '🌱']] },
      { t: 'rule', id: 'long', show: 'おかあさん' },
      { t: 'words', id: 'long', words: [['おかあさん', 'okaasan', '👩'], ['おにいさん', 'oniisan', '👦'], ['せんせい', 'sensei', '🧑‍🏫'], ['おとうさん', 'otousan', '👨']] },
    ],
    pool: [],
    extra: [],
    size: 8,
    pattern: [],
    wordPairs: [
      ['きて', 'kite', 'きって', 'kitte'],
      ['おばさん', 'obasan', 'おばあさん', 'obaasan'],
      ['おじさん', 'ojisan', 'おじいさん', 'ojiisan'],
      ['さか', 'saka', 'さっか', 'sakka'],
      ['ここ', 'koko', 'こうこう', 'koukou'],
      ['ゆき', 'yuki', 'ゆうき', 'yuuki'],
      ['いえ', 'ie', 'いいえ', 'iie'],
      ['まくら', 'makura', 'まっくら', 'makkura'],
      ['とる', 'toru', 'とおる', 'tooru'],
      ['かた', 'kata', 'かった', 'katta'],
    ],
  },
  13: {
    n: 13,
    cards: [{ t: 'rule', id: 'review1' }],
    pool: [...H, ...HIRA_DAKU.filter((c) => c !== 'ぢ' && c !== 'づ'), ...HIRA_YOON.filter((_, i) => i % 3 === 0)],
    extra: [],
    size: 20,
    pattern: REVIEW_PATTERN,
  },
  14: {
    n: 14,
    cards: [{ t: 'rule', id: 'kata', show: 'か → カ' }, ...kanaCards(['ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'キ', 'ク', 'ケ', 'コ'])],
    pool: upTo(K, 'コ'),
    extra: [],
    size: 10,
    pattern: ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see', 'listen', 'say'],
  },
  15: { ...basic(15, 'サシスセソタチツテト', upTo(K, 'コ')), size: 10, pattern: ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see', 'listen', 'say'] },
  16: { ...basic(16, 'ナニヌネノハヒフヘホ', upTo(K, 'ト')), size: 10, pattern: ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see', 'listen', 'say'] },
  17: { ...basic(17, 'マミムメモヤユヨラリルレロワヲン', upTo(K, 'ホ')), size: 10, pattern: ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see', 'match', 'say'] },
  18: {
    n: 18,
    cards: [
      { t: 'rule', id: 'daku_k', show: 'カ → ガ' },
      { t: 'group', chars: ['ガ', 'ギ', 'グ', 'ゲ', 'ゴ'] },
      { t: 'group', chars: ['ザ', 'ジ', 'ズ', 'ゼ', 'ゾ'] },
      { t: 'group', chars: ['ダ', 'デ', 'ド', 'バ', 'ビ', 'ブ', 'ベ', 'ボ'] },
      { t: 'group', chars: ['パ', 'ピ', 'プ', 'ペ', 'ポ'] },
      { t: 'rule', id: 'bar', show: 'コーヒー' },
    ],
    pool: KATA_DAKU,
    extra: K,
    size: 10,
    pattern: ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see', 'listen', 'say'],
  },
  19: {
    n: 19,
    cards: [
      { t: 'rule', id: 'yoon_k', show: 'シ + ャ → シャ' },
      { t: 'group', chars: ['キャ', 'シャ', 'チャ', 'ジャ', 'ニュ', 'ジュ', 'チョ', 'ショ'] },
      { t: 'rule', id: 'foreign', show: 'テ + ィ → ティ' },
      { t: 'group', chars: ['ティ', 'ディ', 'ファ', 'フィ', 'フェ', 'フォ'] },
      { t: 'group', chars: ['ウィ', 'ウェ', 'チェ', 'シェ', 'ジェ'] },
    ],
    pool: KATA_YOON,
    extra: [],
    size: 10,
    pattern: ['see', 'say', 'listen', 'see', 'match', 'listen', 'say', 'see', 'listen', 'say'],
  },
  20: {
    n: 20,
    cards: [
      { t: 'pair', id: 'shitsu', chars: ['シ', 'ツ'] },
      { t: 'pair', id: 'son', chars: ['ソ', 'ン'] },
      { t: 'pair', id: 'kuketa', chars: ['ク', 'ケ', 'タ'] },
      { t: 'pair', id: 'waufu', chars: ['ワ', 'ウ', 'フ'] },
      { t: 'pair', id: 'nusu', chars: ['ヌ', 'ス'] },
      { t: 'pair', id: 'koyuro', chars: ['コ', 'ユ', 'ロ'] },
    ],
    pool: ['シ', 'ツ', 'ソ', 'ン', 'ク', 'ケ', 'タ', 'ワ', 'ウ', 'フ', 'ヌ', 'ス', 'コ', 'ユ', 'ロ'],
    extra: K,
    size: 10,
    pattern: ['say', 'see', 'say', 'listen', 'say', 'see', 'listen', 'say', 'see', 'say'],
    sets: [['シ', 'ツ', 'ミ'], ['ソ', 'ン', 'リ'], ['ク', 'ケ', 'タ'], ['ワ', 'ウ', 'フ'], ['ヌ', 'ス', 'メ'], ['コ', 'ユ', 'ロ']],
  },
  21: {
    n: 21,
    cards: [{ t: 'rule', id: 'review2' }],
    pool: [...K.filter((c) => c !== 'ヲ'), ...KATA_DAKU, ...KATA_YOON.filter((_, i) => i % 2 === 0)],
    extra: [],
    size: 20,
    pattern: REVIEW_PATTERN,
  },
}

// ---------------------------------------------------------------------
// Making a quiz
// ---------------------------------------------------------------------
type Rand = () => number

export function shuffle<T>(list: T[], rand: Rand = Math.random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const roOf = (ch: string) => KANA_BY_CH[ch]?.ro ?? ch
/** Same sound? (を is "o (wo)" but sounds like お.) */
const soundOf = (ch: string) => roOf(ch).split(' ')[0]

/** 3 wrong answers for a character, never with the same romaji. */
function wrongs(def: LessonDef, ch: string, rand: Rand): string[] {
  const ro = soundOf(ch)
  const ok = (c: string) => c !== ch && soundOf(c) !== ro
  const out: string[] = []
  const add = (list: string[]) => {
    for (const c of shuffle(list, rand)) {
      if (out.length >= 3) return
      if (ok(c) && !out.includes(c) && !out.some((o) => soundOf(o) === soundOf(c))) out.push(c)
    }
  }
  const set = def.sets?.find((s) => s.includes(ch))
  if (set) add(set)
  add(def.pool)
  add(def.extra)
  return out
}

/** The questions for one go at a lesson. Every character of a lesson is asked at least once. */
export function makeQuiz(def: LessonDef, opts: { voice: boolean; rand?: Rand } = { voice: true }): Question[] {
  const rand = opts.rand ?? Math.random
  if (def.wordPairs) {
    return shuffle(def.wordPairs, rand).slice(0, def.size).map(([a, ar, b, br]) => {
      const pickA = rand() < 0.5
      return { kind: 'word', say: pickA ? a : b, ro: pickA ? ar : br, options: shuffle([a, b], rand), answer: pickA ? a : b }
    })
  }
  let order: string[] = []
  const next = () => {
    if (!order.length) order = shuffle(def.pool, rand)
    return order.pop() as string
  }
  const qs: Question[] = []
  for (let i = 0; i < def.size; i++) {
    let kind = def.pattern[i % def.pattern.length]
    if (kind === 'listen' && !opts.voice) kind = 'say'
    if (kind === 'match') {
      const picked: string[] = []
      for (const c of shuffle(def.pool, rand)) {
        if (picked.length >= 4) break
        if (!picked.some((p) => soundOf(p) === soundOf(c))) picked.push(c)
      }
      qs.push({ kind: 'match', pairs: picked.map((c) => [c, roOf(c)]) })
      continue
    }
    const ch = next()
    const options = shuffle([ch, ...wrongs(def, ch, rand)], rand)
    if (kind === 'see') qs.push({ kind, ch, options: options.map(roOf), answer: roOf(ch) })
    else if (kind === 'say') qs.push({ kind, ro: roOf(ch), options, answer: ch })
    else qs.push({ kind: 'listen', ch, options, answer: ch })
  }
  return qs
}

/** Stars as the database gives them: 3 = no mistakes, 2 = 1–2, 1 = passed, 0 = try again. */
export function starsFor(correct: number, total: number): number {
  const wrong = total - correct
  if (wrong * 2 > total) return 0
  if (wrong === 0) return 3
  return wrong <= 2 ? 2 : 1
}

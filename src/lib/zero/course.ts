// Japanese Zero Course: the 50 lessons, their teaching cards and the quiz
// maker. Lessons above ZERO_BUILT are shown on the map as "coming soon"
// (the database setting zero_settings.max_lesson decides what can be
// finished). Words for every lesson are in text-<lang>.ts (lessons 1–21)
// and text2-<lang>.ts (22–50); the part 2 words themselves are in items.ts.

import { HIRA_BASIC, HIRA_DAKU, HIRA_YOON, KANA_BY_CH, KATA_BASIC, KATA_DAKU, KATA_YOON } from './kana'
import { ITEMS, SENTS, SENTS_OF } from './items'

/** Lessons with content in the app (part 1: 1–21, part 2: 22–50). */
export const ZERO_BUILT = 50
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
  /** part 2: a list of words/numbers (items.ts) under a heading (rules[head]) */
  | { t: 'items'; head: string; ids: string[] }
  /** part 2: one kanji with its story and example words */
  | { t: 'kanji'; id: string; ex?: string[] }
  /** part 2: a few kanji side by side */
  | { t: 'kgrid'; head: string; ids: string[] }
  /** part 2: example sentences with their meaning */
  | { t: 'sents'; head: string; ids: string[] }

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
  // ---- part 2 (ids are items.ts / sentence ids) ----
  /** show a word or kanji, choose its meaning */
  | { kind: 'mean'; id: string; options: string[]; answer: string }
  /** show a meaning, choose the word or kanji */
  | { kind: 'pick'; id: string; options: string[]; answer: string }
  /** hear a word, choose it */
  | { kind: 'hear'; id: string; options: string[]; answer: string }
  /** show a kanji, choose how it is read (hiragana) */
  | { kind: 'read'; id: string; options: string[]; answer: string }
  /** match 4 words with their meanings */
  | { kind: 'wmatch'; pairs: string[] }
  /** a sentence with a gap: choose the missing word (answer = the word) */
  | { kind: 'fill'; id: string; options: string[]; answer: string }
  /** show a sentence, choose what it means */
  | { kind: 'smean'; id: string; options: string[]; answer: string }

export type VKind = 'mean' | 'pick' | 'hear' | 'read' | 'wmatch' | 'fill' | 'smean'

/** Part 2 quiz: words (items.ts ids) and sentences to ask about. */
export interface VocabSpec {
  pool: string[]
  /** words that may appear as wrong answers (already learned) */
  extra?: string[]
  sents?: string[]
  pattern: VKind[]
}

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
  /** part 2 lessons ask about words, kanji and sentences */
  vocab?: VocabSpec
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
// Part 2 (lessons 22–50): words, numbers, kanji, sentences
// ---------------------------------------------------------------------
const W_PATTERN: VKind[] = ['mean', 'pick', 'hear', 'mean', 'wmatch', 'pick', 'hear', 'mean', 'pick', 'mean']
const WR_PATTERN: VKind[] = ['mean', 'pick', 'hear', 'mean', 'pick', 'wmatch', 'hear', 'mean', 'pick', 'mean']
const K_PATTERN: VKind[] = ['mean', 'read', 'pick', 'read', 'wmatch', 'mean', 'read', 'pick', 'mean', 'read']
const S_PATTERN: VKind[] = ['fill', 'mean', 'fill', 'smean', 'pick', 'fill', 'smean', 'fill', 'mean', 'fill']
const SR_PATTERN: VKind[] = ['fill', 'smean', 'mean', 'fill', 'pick', 'fill', 'smean', 'wmatch', 'fill', 'smean']

const items = (head: string, ids: string[]): Card => ({ t: 'items', head, ids })
const kanji = (id: string, ...ex: string[]): Card => ({ t: 'kanji', id, ex })
const rule = (id: string, show?: string, say?: string): Card => ({ t: 'rule', id, show, say })

function vocab(n: number, cards: Card[], spec: Omit<VocabSpec, 'pattern'> & { pattern?: VKind[] }, size = 10): LessonDef {
  return { n, cards, pool: [], extra: [], size, pattern: [], vocab: { pattern: W_PATTERN, ...spec } }
}

/** Every word taught in a lesson's cards (for the review tests). */
function taught(...lessons: number[]): string[] {
  const out: string[] = []
  for (const n of lessons) for (const id of PART2[n].vocab?.pool ?? []) if (!out.includes(id)) out.push(id)
  return out
}

const PART2: Record<number, LessonDef> = {
  22: vocab(22, [
    rule('greet', 'こんにちは'),
    items('greet_time', ['おはようございます', 'こんにちは', 'こんばんは', 'おやすみなさい']),
    items('greet_polite', ['ありがとうございます', 'すみません', 'さようなら', 'いただきます']),
    items('hai', ['はい', 'いいえ']),
  ], { pool: ['おはようございます', 'こんにちは', 'こんばんは', 'おやすみなさい', 'ありがとうございます', 'すみません', 'さようなら', 'いただきます', 'はい', 'いいえ'] }),
  23: vocab(23, [
    rule('jiko', 'はじめまして'),
    items('jiko_words', ['はじめまして', 'よろしくおねがいします', 'わたし', 'あなた', 'なまえ']),
    items('jobs', ['がくせい', 'かいしゃいん', 'ともだち']),
    items('jin', ['にほん', 'ネパール', 'にほんじん', 'ネパールじん']),
  ], { pool: ['はじめまして', 'よろしくおねがいします', 'わたし', 'あなた', 'なまえ', 'がくせい', 'かいしゃいん', 'ともだち', 'にほん', 'ネパール', 'にほんじん', 'ネパールじん'] }),
  24: vocab(24, [
    rule('family', 'ちち ・ おとうさん'),
    items('my_family', ['かぞく', 'ちち', 'はは', 'あに', 'あね']),
    items('my_family2', ['おとうと', 'いもうと', 'おっと', 'つま', 'こども']),
  ], { pool: ['かぞく', 'ちち', 'はは', 'あに', 'あね', 'おとうと', 'いもうと', 'おっと', 'つま', 'こども'] }),
  25: vocab(25, [
    items('food', ['ごはん', 'パン', 'たまご', 'やさい', 'くだもの']),
    items('food2', ['にく', 'さかな', 'みず', 'おちゃ', 'ぎゅうにゅう']),
    rule('gohan', 'あさ + ごはん', 'あさごはん'),
    items('meals', ['あさごはん', 'ひるごはん', 'ばんごはん', 'おいしい']),
  ], { pool: ['ごはん', 'パン', 'たまご', 'やさい', 'くだもの', 'にく', 'さかな', 'みず', 'おちゃ', 'ぎゅうにゅう', 'あさごはん', 'ひるごはん', 'ばんごはん', 'おいしい'] }),
  26: vocab(26, [
    rule('things', 'コンビニ'),
    items('things_list', ['ほん', 'かばん', 'けいたい', 'かぎ', 'くつ', 'とけい']),
    items('places', ['いえ', 'えき', 'がっこう', 'びょういん', 'ぎんこう']),
    items('shops', ['トイレ', 'コンビニ', 'スーパー']),
  ], { pool: ['ほん', 'かばん', 'けいたい', 'かぎ', 'くつ', 'とけい', 'いえ', 'えき', 'がっこう', 'びょういん', 'ぎんこう', 'トイレ', 'コンビニ', 'スーパー'] }),
  27: vocab(27, [
    items('colours', ['あか', 'あお', 'しろ', 'くろ', 'きいろ', 'みどり']),
    rule('iadj', 'おおきい いぬ', 'おおきいいぬ'),
    items('adj', ['おおきい', 'ちいさい', 'あたらしい', 'ふるい']),
    items('adj2', ['たかい', 'やすい', 'あつい', 'さむい']),
  ], { pool: ['あか', 'あお', 'しろ', 'くろ', 'きいろ', 'みどり', 'おおきい', 'ちいさい', 'あたらしい', 'ふるい', 'たかい', 'やすい', 'あつい', 'さむい'] }),
  29: vocab(29, [
    rule('num', 'いち に さん', 'いち、に、さん'),
    items('num1', ['ゼロ', 'いち', 'に', 'さん', 'よん', 'ご']),
    items('num2', ['ろく', 'なな', 'はち', 'きゅう', 'じゅう']),
    rule('num11', 'じゅう + いち → じゅういち'),
    items('num3', ['じゅういち', 'にじゅう', 'さんじゅうご']),
  ], { pool: ['ゼロ', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう', 'じゅう', 'じゅういち', 'にじゅう', 'さんじゅうご'] }),
  30: vocab(30, [
    rule('hyaku', 'さん + ひゃく → さんびゃく'),
    items('hundreds', ['ひゃく', 'にひゃく', 'さんびゃく', 'ごひゃく', 'ろっぴゃく', 'はっぴゃく']),
    items('thousands', ['せん', 'にせん', 'さんぜん', 'はっせん']),
    rule('man', 'いちまん'),
  ], { pool: ['ひゃく', 'にひゃく', 'さんびゃく', 'ごひゃく', 'ろっぴゃく', 'はっぴゃく', 'せん', 'にせん', 'さんぜん', 'はっせん', 'いちまん'] }),
  31: vocab(31, [
    rule('yen', '¥100 = ひゃくえん'),
    items('coins', ['じゅうえん', 'ごじゅうえん', 'ひゃくえん', 'ごひゃくえん']),
    items('notes', ['せんえん', 'ごせんえん', 'いちまんえん']),
    items('prices', ['さんびゃくえん', 'ななひゃくえん', 'せんごひゃくえん']),
    rule('ikura', 'これは いくらですか。', 'これはいくらですか'),
    items('money', ['いくら', 'おかね']),
  ], { pool: ['じゅうえん', 'ごじゅうえん', 'ひゃくえん', 'ごひゃくえん', 'せんえん', 'ごせんえん', 'いちまんえん', 'さんびゃくえん', 'ななひゃくえん', 'せんごひゃくえん', 'いくら', 'おかね'], extra: ['たかい', 'やすい', 'コンビニ', 'スーパー'] }),
  32: vocab(32, [
    rule('youbi', 'げつ + ようび', 'げつようび'),
    items('days1', ['げつようび', 'かようび', 'すいようび', 'もくようび']),
    items('days2', ['きんようび', 'どようび', 'にちようび']),
    rule('kinou', 'きのう・きょう・あした', 'きのう、きょう、あした'),
    items('when', ['きのう', 'きょう', 'あした', 'なんようび']),
  ], { pool: ['げつようび', 'かようび', 'すいようび', 'もくようび', 'きんようび', 'どようび', 'にちようび', 'きのう', 'きょう', 'あした', 'なんようび'] }),
  33: vocab(33, [
    rule('gatsu', 'し + がつ → しがつ'),
    items('months1', ['いちがつ', 'にがつ', 'さんがつ', 'しがつ', 'ごがつ', 'ろくがつ']),
    items('months2', ['しちがつ', 'はちがつ', 'くがつ', 'じゅうがつ', 'じゅういちがつ', 'じゅうにがつ']),
    rule('dates', 'ついたち・ふつか・みっか', 'ついたち、ふつか、みっか'),
    items('dates_list', ['ついたち', 'ふつか', 'みっか', 'とおか']),
  ], { pool: ['いちがつ', 'にがつ', 'さんがつ', 'しがつ', 'ごがつ', 'ろくがつ', 'しちがつ', 'はちがつ', 'くがつ', 'じゅうがつ', 'じゅういちがつ', 'じゅうにがつ', 'ついたち', 'ふつか', 'みっか', 'とおか'] }),
  34: vocab(34, [
    rule('ji', 'さん + じ → さんじ'),
    items('hours', ['いちじ', 'よじ', 'しちじ', 'はちじ', 'くじ', 'じゅうにじ']),
    items('half', ['さんじはん', 'ろくじはん', 'ごぜん', 'ごご']),
    rule('fun', 'いま なんじですか。', 'いまなんじですか'),
    items('mins', ['ごふん', 'じゅっぷん', 'いま', 'なんじ']),
  ], { pool: ['いちじ', 'よじ', 'しちじ', 'はちじ', 'くじ', 'じゅうにじ', 'さんじはん', 'ろくじはん', 'ごぜん', 'ごご', 'ごふん', 'じゅっぷん', 'いま', 'なんじ'] }),
  36: vocab(36, [
    rule('kanji', '一 二 三', 'いち、に、さん'),
    { t: 'kgrid', head: 'k123', ids: ['一', '二', '三'] },
    kanji('四'), kanji('五'), kanji('六'), kanji('七'), kanji('八'), kanji('九'), kanji('十'),
  ], { pool: ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'], pattern: K_PATTERN }),
  37: vocab(37, [
    rule('bignum_k', '三 + 百 → 三百', 'さんびゃく'),
    kanji('百', '三百'), kanji('千', '五千'), kanji('万', '二万'), kanji('円', '百円', '五百円', '千円'),
  ], { pool: ['百', '千', '万', '円', '三百', '五千', '二万', '百円', '五百円', '千円'], pattern: K_PATTERN }),
  38: vocab(38, [
    rule('days_k', '月曜日', 'げつようび'),
    kanji('日', '日曜日'), kanji('月', '月曜日'), kanji('火', '火曜日'), kanji('水', '水曜日'),
    kanji('木', '木曜日'), kanji('金', '金曜日'), kanji('土', '土曜日'),
  ], { pool: ['日', '月', '火', '水', '木', '金', '土', '月曜日', '水曜日', '日曜日'], pattern: K_PATTERN }),
  39: vocab(39, [
    kanji('山', '富士山', '火山'), kanji('川'), kanji('田', '田中'),
    rule('trees', '木 → 林 → 森', 'き、はやし、もり'),
    kanji('林'), kanji('森'),
  ], { pool: ['山', '川', '田', '林', '森', '木', '火山', '富士山'], pattern: K_PATTERN }, 8),
  40: vocab(40, [
    kanji('人', '三人'), kanji('口'), kanji('目'), kanji('手'), kanji('子', '女の子', '男の子'), kanji('女'), kanji('男'),
  ], { pool: ['人', '口', '目', '手', '子', '女', '男', '女の子', '男の子', '三人'], pattern: K_PATTERN }),
  41: vocab(41, [
    kanji('大きい', '大学'), kanji('小さい'), kanji('上', '山の上'), kanji('下'), kanji('中'), kanji('本', '日本'),
  ], { pool: ['大きい', '小さい', '上', '下', '中', '本', '日本', '大学', '山の上'], pattern: K_PATTERN }),
  43: vocab(43, [
    rule('kosoa', 'これ・それ・あれ・どれ', 'これ、それ、あれ、どれ'),
    items('kosoa_things', ['これ', 'それ', 'あれ', 'どれ']),
    items('kosoa_places', ['ここ', 'そこ', 'あそこ', 'どこ']),
    { t: 'sents', head: 'examples', ids: SENTS_OF[43] },
  ], { pool: ['これ', 'それ', 'あれ', 'どれ', 'ここ', 'そこ', 'あそこ', 'どこ'], sents: SENTS_OF[43], pattern: S_PATTERN }),
  44: vocab(44, [
    rule('wa', 'わたし は がくせい です', 'わたしはがくせいです'),
    rule('janai', 'がくせい じゃないです', 'がくせいじゃないです'),
    items('wa_words', ['〜は', '〜です', '〜じゃないです', '〜の']),
    { t: 'sents', head: 'examples', ids: SENTS_OF[44] },
  ], { pool: ['〜は', '〜です', '〜じゃないです', '〜の'], extra: ['わたし', 'あなた', 'がくせい', 'せんせい'], sents: SENTS_OF[44], pattern: S_PATTERN }),
  45: vocab(45, [
    rule('ka', 'がくせいです → がくせいですか', 'がくせいですか'),
    rule('qwords', 'なん・だれ・いつ・どこ', 'なん、だれ、いつ、どこ'),
    items('q_words', ['〜か', 'なん', 'だれ', 'いつ', 'そうです', 'ちがいます']),
    { t: 'sents', head: 'examples', ids: SENTS_OF[45] },
  ], { pool: ['〜か', 'なん', 'だれ', 'いつ', 'そうです', 'ちがいます'], extra: ['どこ', 'いくら', 'なんじ', 'なんようび'], sents: SENTS_OF[45], pattern: S_PATTERN }),
  46: vocab(46, [
    rule('masu', 'たべ + ます', 'たべます'),
    items('verbs1', ['たべます', 'のみます', 'いきます', 'きます', 'かえります', 'みます']),
    items('verbs2', ['よみます', 'かきます', 'ききます', 'かいます', 'ねます', 'おきます', 'べんきょうします']),
    rule('masu_obj', 'ごはん を たべます', 'ごはんをたべます'),
    { t: 'sents', head: 'examples', ids: SENTS_OF[46] },
  ], { pool: ['たべます', 'のみます', 'いきます', 'きます', 'かえります', 'みます', 'よみます', 'かきます', 'ききます', 'かいます', 'ねます', 'おきます', 'べんきょうします'], sents: SENTS_OF[46], pattern: S_PATTERN }),
  47: vocab(47, [
    rule('wo', 'パン を たべます', 'パンをたべます'),
    rule('ni_de', 'がっこう に いきます', 'がっこうにいきます'),
    items('particles', ['〜を', '〜に', '〜で', '〜と']),
    { t: 'sents', head: 'examples', ids: SENTS_OF[47] },
  ], { pool: ['〜を', '〜に', '〜で', '〜と'], extra: ['〜は', '〜の', '〜か'], sents: SENTS_OF[47], pattern: S_PATTERN }),
  48: vocab(48, [
    rule('masen', 'たべます → たべません', 'たべません'),
    rule('mashita', 'たべます → たべました', 'たべました'),
    items('past', ['たべません', 'たべました', 'のみません', 'いきました', 'いきませんでした', 'みました']),
    items('time_words', ['まいにち', 'けさ', 'きのう', 'あした']),
    { t: 'sents', head: 'examples', ids: SENTS_OF[48] },
  ], { pool: ['たべません', 'たべました', 'のみません', 'いきました', 'いきませんでした', 'みました', 'まいにち', 'けさ', 'きのう', 'あした'], sents: SENTS_OF[48], pattern: S_PATTERN }),
}

PART2[28] = vocab(28, [rule('review3')], { pool: taught(22, 23, 24, 25, 26, 27), pattern: WR_PATTERN }, 20)
PART2[35] = vocab(35, [rule('review4')], { pool: taught(29, 30, 31, 32, 33, 34), pattern: WR_PATTERN }, 20)
PART2[42] = vocab(42, [rule('review5')], { pool: taught(36, 37, 38, 39, 40, 41), pattern: K_PATTERN }, 20)
PART2[49] = vocab(49, [rule('review6')], { pool: taught(43, 44, 45, 46, 47, 48), sents: [43, 44, 45, 46, 47, 48].flatMap((n) => SENTS_OF[n]), pattern: SR_PATTERN }, 20)
/** The graduation test: a bit of everything (see makeGradQuiz). */
PART2[50] = { n: 50, cards: [rule('grad')], pool: [], extra: [], size: 30, pattern: [] }

Object.assign(LESSONS, PART2)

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
export interface QuizOpts {
  voice: boolean
  rand?: Rand
  /** the meaning shown for a part 2 word (so two words that mean the same are never both offered) */
  meaning?: (id: string) => string
}

export function makeQuiz(def: LessonDef, opts: QuizOpts = { voice: true }): Question[] {
  const rand = opts.rand ?? Math.random
  if (def.n === 50) return makeGradQuiz({ ...opts, rand })
  if (def.vocab) return makeVocabQuiz(def.vocab, def.size, { ...opts, rand })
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

// ---------------------------------------------------------------------
// Part 2 quizzes
// ---------------------------------------------------------------------
const meaningKey = (id: string, meaning?: (id: string) => string) => ITEMS[id]?.lit ?? (meaning ? meaning(id) : id)
const soundKey = (id: string) => (ITEMS[id]?.kana ?? id).replace(/[〜\s]/g, '')
const typeOf = (id: string) => (ITEMS[id]?.kana ? 'kanji' : ITEMS[id]?.lit ? 'lit' : 'word')

/** 3 wrong answers for a word: never the same meaning (or, for reading questions, the same reading). */
function vocabWrongs(id: string, kind: VKind, spec: VocabSpec, rand: Rand, meaning?: (id: string) => string): string[] {
  const clash = (a: string, b: string) =>
    a === b || (kind === 'read' ? soundKey(a) === soundKey(b) : meaningKey(a, meaning) === meaningKey(b, meaning) || (kind === 'hear' && soundKey(a) === soundKey(b)))
  const out: string[] = []
  const add = (list: string[], sameType: boolean) => {
    for (const c of shuffle(list, rand)) {
      if (out.length >= 3) return
      if (!ITEMS[c] || (sameType && typeOf(c) !== typeOf(id))) continue
      if (kind === 'read' && !ITEMS[c].kana) continue
      if (kind === 'hear' && c.startsWith('〜')) continue
      if (clash(c, id) || out.some((o) => clash(o, c))) continue
      out.push(c)
    }
  }
  const all = [...spec.pool, ...(spec.extra ?? [])]
  add(spec.pool, true)
  add(all, true)
  add(all, false)
  return out
}

function makeVocabQuiz(spec: VocabSpec, size: number, opts: QuizOpts & { rand: Rand }): Question[] {
  const { rand, meaning } = opts
  const sents = spec.sents ?? []
  let order: string[] = []
  let sOrder: string[] = []
  const nextItem = (ok: (id: string) => boolean) => {
    for (let tries = 0; tries < 2; tries++) {
      if (!order.length) order = shuffle(spec.pool, rand)
      const i = order.findIndex(ok)
      if (i >= 0) return order.splice(i, 1)[0]
      order = []
    }
    return null
  }
  const nextSent = () => {
    if (!sOrder.length) sOrder = shuffle(sents, rand)
    return sOrder.pop() as string
  }
  const qs: Question[] = []
  for (let i = 0; i < size; i++) {
    let kind = spec.pattern[i % spec.pattern.length]
    if ((kind === 'fill' || kind === 'smean') && sents.length < 4) kind = 'mean'
    if (kind === 'hear' && !opts.voice) kind = 'pick'
    if (kind === 'wmatch') {
      const picked: string[] = []
      for (const c of shuffle(spec.pool, rand)) {
        if (picked.length >= 4) break
        if (!picked.some((p) => meaningKey(p, meaning) === meaningKey(c, meaning))) picked.push(c)
      }
      if (picked.length === 4) {
        qs.push({ kind: 'wmatch', pairs: picked })
        continue
      }
      kind = 'mean'
    }
    if (kind === 'fill') {
      const st = SENTS[nextSent()]
      qs.push({ kind: 'fill', id: st.id, options: shuffle([st.blank, ...st.wrong.slice(0, 3)], rand), answer: st.blank })
      continue
    }
    if (kind === 'smean') {
      const id = nextSent()
      const wrong: string[] = []
      for (const c of shuffle(sents, rand)) {
        if (wrong.length >= 3) break
        if (c !== id && meaningKey(c, meaning) !== meaningKey(id, meaning) && !wrong.some((x) => meaningKey(x, meaning) === meaningKey(c, meaning))) wrong.push(c)
      }
      qs.push({ kind: 'smean', id, options: shuffle([id, ...wrong], rand), answer: id })
      continue
    }
    if (kind === 'read' && !spec.pool.some((x) => ITEMS[x]?.kana)) kind = 'mean'
    if (kind === 'hear' && !spec.pool.some((x) => !x.startsWith('〜'))) kind = 'pick'
    const id = nextItem((x) => (kind === 'read' ? Boolean(ITEMS[x]?.kana) : kind === 'hear' ? !x.startsWith('〜') : true))
    if (!id) continue
    qs.push({ kind, id, options: shuffle([id, ...vocabWrongs(id, kind, spec, rand, meaning)], rand), answer: id } as Question)
  }
  return qs
}

/** Lesson 50: 6 kana, 8 words and numbers, 8 kanji, 8 sentences (30 questions). */
function makeGradQuiz(opts: QuizOpts & { rand: Rand }): Question[] {
  const kana = [
    ...makeQuiz({ ...LESSONS[13], size: 3, pattern: ['see', 'say', 'see'] }, opts),
    ...makeQuiz({ ...LESSONS[21], size: 3, pattern: ['say', 'see', 'say'] }, opts),
  ]
  const part = (lessons: number[], pattern: VKind[], sents?: string[]) =>
    makeVocabQuiz({ pool: lessons.flatMap((n) => LESSONS[n].vocab?.pool ?? []), sents, pattern }, 8, opts)
  return [
    ...kana,
    ...part([22, 23, 24, 25, 26, 27, 29, 30, 31, 32, 33, 34], ['mean', 'pick', 'hear', 'mean', 'pick', 'hear', 'mean', 'pick']),
    ...part([36, 37, 38, 39, 40, 41], ['mean', 'read', 'pick', 'read', 'mean', 'read', 'pick', 'mean']),
    ...part([43, 44, 45, 46, 47, 48], ['fill', 'smean', 'fill', 'mean', 'fill', 'smean', 'fill', 'fill'], [43, 44, 45, 46, 47, 48].flatMap((n) => SENTS_OF[n])),
  ]
}

/** Stars as the database gives them: 3 = no mistakes, 2 = 1–2, 1 = passed, 0 = try again. */
export function starsFor(correct: number, total: number): number {
  const wrong = total - correct
  if (wrong * 2 > total) return 0
  if (wrong === 0) return 3
  return wrong <= 2 ? 2 : 1
}

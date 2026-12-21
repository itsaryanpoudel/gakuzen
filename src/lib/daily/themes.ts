/**
 * Daily life (日常) section — migrations 0058/0059.
 * Ten themes in a fixed order. Lesson content lives in the database
 * (daily_parts / daily_items); students only get PUBLISHED items.
 * The theme quiz is made here, in the browser, from those items.
 */

export const DAILY_THEMES = [
  'numbers_time',
  'greetings',
  'factory_safety',
  'disaster',
  'work_manners',
  'health',
  'living',
  'transport',
  'food',
  'money',
] as const
export type DailyTheme = (typeof DAILY_THEMES)[number]

export const THEME_EMOJI: Record<DailyTheme, string> = {
  numbers_time: '🔢',
  greetings: '👋',
  factory_safety: '🦺',
  disaster: '🆘',
  work_manners: '🤝',
  health: '🏥',
  living: '🏠',
  transport: '🚃',
  food: '🍙',
  money: '💴',
}

/** Card colours (top → bottom of the gradient). */
export const THEME_TILE: Record<DailyTheme, string> = {
  numbers_time: 'from-[#74C0FC] to-[#1971C2]',
  greetings: 'from-[#FFD8A8] to-[#F76707]',
  factory_safety: 'from-[#FFE066] to-[#F08C00]',
  disaster: 'from-[#FFA8A8] to-[#E03131]',
  work_manners: 'from-[#B2F2BB] to-[#2F9E44]',
  health: 'from-[#99E9F2] to-[#0C8599]',
  living: 'from-[#D0BFFF] to-[#7048E8]',
  transport: 'from-[#A5D8FF] to-[#364FC7]',
  food: 'from-[#FFC9C9] to-[#C2255C]',
  money: 'from-[#C0EB75] to-[#5C940D]',
}

export const isDailyTheme = (s: string): s is DailyTheme => (DAILY_THEMES as readonly string[]).includes(s)

export interface DailyItem {
  id: string
  part_id: string
  position: number
  ja: string
  kana: string | null
  meaning_en: string
  meaning_ne: string | null
  example_ja: string | null
  example_en: string | null
  example_ne: string | null
  note_en: string | null
  note_ne: string | null
  status: 'draft' | 'published'
}

export interface DailyPart {
  id: string
  position: number
  title_en: string
  title_ja: string
  title_ne: string
  items: DailyItem[]
}

export interface ThemeProgress {
  theme: DailyTheme
  has_quiz: boolean
  parts_total: number
  parts_read: number
  items: number
  lesson_done: boolean
  quiz_best: number
  quiz_passed: boolean
  pct: number
}

export function progressByTheme(data: unknown): Partial<Record<DailyTheme, ThemeProgress>> {
  const out: Partial<Record<DailyTheme, ThemeProgress>> = {}
  if (Array.isArray(data)) for (const r of data as ThemeProgress[]) if (r && isDailyTheme(r.theme)) out[r.theme] = r
  return out
}

type L = 'en' | 'ja' | 'ne'

/** The meaning in the reader's language (Japanese readers get English, the Nepali text falls back to English). */
export const meaningIn = (it: DailyItem, lang: L) => (lang === 'ne' && it.meaning_ne ? it.meaning_ne : it.meaning_en)
export const exampleIn = (it: DailyItem, lang: L) => (lang === 'ne' && it.example_ne ? it.example_ne : it.example_en)
export const noteIn = (it: DailyItem, lang: L) => (lang === 'ne' && it.note_ne ? it.note_ne : it.note_en)
export const partTitle = (p: Pick<DailyPart, 'title_en' | 'title_ja' | 'title_ne'>, lang: L) =>
  lang === 'ja' ? p.title_ja : lang === 'ne' ? p.title_ne : p.title_en

/** What the voice reads for a word: its reading when there is one ("から まで" → "から、まで"). */
export const sayOf = (it: Pick<DailyItem, 'ja' | 'kana'>) => (it.kana || it.ja).replace(/[〜~]/g, '').replace(/\s*[/・]\s*|\s+/g, '、')

// ---------------------------------------------------------------------------
// Quiz
// ---------------------------------------------------------------------------

export type QuizKind = 'meaning' | 'reverse' | 'listen' | 'blank'

export interface QuizQuestion {
  kind: QuizKind
  item: DailyItem
  /** item ids, one of them is item.id */
  options: string[]
  /** blank: the example sentence split around the word */
  before?: string
  after?: string
}

export const QUIZ_SIZE = 10

export function shuffle<T>(a: T[], rnd: () => number = Math.random): T[] {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

/** Wrong answers: never the same Japanese, the same reading or the same meaning as the right one. */
function distractors(item: DailyItem, pool: DailyItem[], n: number, rnd: () => number): DailyItem[] {
  const out: DailyItem[] = []
  const seenJa = new Set([item.ja, item.kana ?? item.ja])
  const seenMeaning = new Set([item.meaning_en.toLowerCase()])
  // same lesson part first: closer wrong answers are better practice
  const near = shuffle(pool.filter((o) => o.part_id === item.part_id), rnd)
  const far = shuffle(pool.filter((o) => o.part_id !== item.part_id), rnd)
  for (const o of [...near, ...far]) {
    if (out.length >= n) break
    if (o.id === item.id || seenJa.has(o.ja) || seenJa.has(o.kana ?? o.ja) || seenMeaning.has(o.meaning_en.toLowerCase())) continue
    out.push(o)
    seenJa.add(o.ja)
    seenJa.add(o.kana ?? o.ja)
    seenMeaning.add(o.meaning_en.toLowerCase())
  }
  return out
}

/**
 * Ten questions from the published words of a theme:
 * meaning (word → meaning), reverse (meaning → word), listen (hear → word,
 * only when the device has a Japanese voice) and blank (fill the word into
 * its example sentence).
 */
export function makeDailyQuiz(items: DailyItem[], opts: { voice: boolean; size?: number; rnd?: () => number }): QuizQuestion[] {
  const rnd = opts.rnd ?? Math.random
  const size = Math.min(opts.size ?? QUIZ_SIZE, items.length)
  if (items.length < 4) return []
  const picked = shuffle(items, rnd).slice(0, size)
  const kinds: QuizKind[] = opts.voice ? ['meaning', 'listen', 'reverse', 'blank'] : ['meaning', 'reverse', 'blank']
  return picked.map((item, i) => {
    let kind = kinds[i % kinds.length]
    let before: string | undefined
    let after: string | undefined
    if (kind === 'blank') {
      const at = item.example_ja ? item.example_ja.indexOf(item.ja) : -1
      if (at < 0) kind = 'meaning'
      else {
        before = item.example_ja!.slice(0, at)
        after = item.example_ja!.slice(at + item.ja.length)
      }
    }
    const wrong = distractors(item, items, 3, rnd)
    return { kind, item, options: shuffle([item, ...wrong], rnd).map((o) => o.id), before, after }
  })
}

// Words for the Japanese Zero Course in each site language. Loaded only
// on the course pages (each language is its own file).
import type { Lang } from '@/lib/i18n'
import type { PartId } from './course'

export interface ZeroText {
  parts: Record<PartId, string>
  /** lesson titles 1–50 */
  titles: Record<number, string>
  /** what Gakuzen Sensei says when a lesson starts */
  intros: Record<number, string>
  /** memory story for each basic kana (hiragana and katakana) */
  stories: Record<string, string>
  /** meaning of each example word */
  words: Record<string, string>
  /** explanation cards (dakuten, small ゃ, small っ, katakana, …) */
  rules: Record<string, { title: string; body: string }>
  /** look-alike katakana tips */
  pairs: Record<string, string>
  /** meaning of each part 2 sentence (lessons 43–50) */
  sents: Record<string, string>
}

/** Part 2 texts (lessons 22–50), kept in their own files and merged in. */
export interface ZeroText2 {
  intros: Record<number, string>
  rules: Record<string, { title: string; body: string }>
  words: Record<string, string>
  stories: Record<string, string>
  sents: Record<string, string>
}

export type ZeroText1 = Omit<ZeroText, 'sents'>

function merge(a: ZeroText1, b: ZeroText2): ZeroText {
  return {
    ...a,
    intros: { ...a.intros, ...b.intros },
    rules: { ...a.rules, ...b.rules },
    words: { ...a.words, ...b.words },
    stories: { ...a.stories, ...b.stories },
    sents: b.sents,
  }
}

export async function zeroText(lang: Lang): Promise<ZeroText> {
  if (lang === 'ja') {
    const [a, b] = await Promise.all([import('./text-ja'), import('./text2-ja')])
    return merge(a.ZERO_JA, b.ZERO2_JA)
  }
  if (lang === 'ne') {
    const [a, b] = await Promise.all([import('./text-ne'), import('./text2-ne')])
    return merge(a.ZERO_NE, b.ZERO2_NE)
  }
  const [a, b] = await Promise.all([import('./text-en'), import('./text2-en')])
  return merge(a.ZERO_EN, b.ZERO2_EN)
}

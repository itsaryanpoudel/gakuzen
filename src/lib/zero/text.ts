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
}

export async function zeroText(lang: Lang): Promise<ZeroText> {
  if (lang === 'ja') return (await import('./text-ja')).ZERO_JA
  if (lang === 'ne') return (await import('./text-ne')).ZERO_NE
  return (await import('./text-en')).ZERO_EN
}

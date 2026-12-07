/**
 * Interface text in English (default), Japanese and Nepali.
 *
 * - Only INTERFACE text lives here (en.ts, ja.ts, ne.ts). Japanese
 *   question content is never translated, and question explanations come
 *   from the question bank (explanation_en / explanation_ne).
 * - A key missing from ja.ts or ne.ts falls back to English automatically,
 *   so a missing translation shows English rather than something invented.
 * - To add a language: add it to LANGS and LANG_LABELS, create a
 *   dictionary file, and add it to `dictionaries` below (plus the
 *   preferred_language check in the database).
 */
import { en } from './en'
import { ja } from './ja'
import { ne } from './ne'

export const LANGS = ['en', 'ja', 'ne'] as const
export type Lang = (typeof LANGS)[number]
export const LANG_COOKIE = 'lang'

/** How each language is named in the language switcher. */
export const LANG_LABELS: Record<Lang, string> = { en: 'EN', ja: '日本語', ne: 'नेपाली' }

/** BCP-47 locale for dates and numbers. */
export const LOCALES: Record<Lang, string> = { en: 'en-GB', ja: 'ja-JP', ne: 'ne-NP' }

export type DictKey = keyof typeof en
export type Dict = Record<DictKey, string>

const dictionaries: Record<Lang, Partial<Dict>> = { en, ja, ne }

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value)
}

/** Full dictionary for a language, with English filling any gaps. */
export function getDictionary(lang: Lang): Dict {
  return { ...en, ...dictionaries[lang] } as Dict
}

/** Replaces {placeholders} in a dictionary string. A missing text (e.g. a new
 *  credit kind without a label yet) shows as an empty string instead of
 *  crashing the whole page. */
export function format(text: string | undefined, values: Record<string, string | number> = {}): string {
  if (typeof text !== 'string') return ''
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in values ? String(values[k]) : `{${k}}`))
}

/** A translation function for one language (usable on server or client). */
export function makeT(lang: Lang) {
  const dict = getDictionary(lang)
  return (key: DictKey, values?: Record<string, string | number>) => format(dict[key], values)
}
export type T = ReturnType<typeof makeT>

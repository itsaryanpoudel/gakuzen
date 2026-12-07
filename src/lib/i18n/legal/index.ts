/**
 * The Privacy Policy and Terms pages, in English, Japanese and Nepali.
 *
 * These long texts live here instead of en.ts / ja.ts / ne.ts so they are
 * only loaded by the two (server) pages and never added to the app code
 * that every page sends to the browser.
 *
 * Every sentence describes what Gakuzen really does (checked against the
 * database functions in supabase/migrations). When a feature changes, update
 * the matching sentence in all three languages and LEGAL_UPDATED.
 *
 * Inline marks in the text: **bold** and [link text](/page) (links to pages
 * on this site only).
 */
import type { Lang } from '../index'
import { en } from './en'
import { ja } from './ja'
import { ne } from './ne'

/** The date shown as "Last updated" on both pages (YYYY-MM-DD). */
export const LEGAL_UPDATED = '2026-12-07'

export type LegalKind = 'privacy' | 'terms'

export type LegalBlock =
  /** a paragraph */
  | { p: string }
  /** a bullet list (an optional sentence before it) */
  | { lead?: string; list: string[] }
  /** a highlighted box */
  | { note: string }
  /** small cards: who can see what */
  | { cards: { emoji: string; title: string; text: string }[] }

export interface LegalSection {
  /** the #anchor (the same in every language) */
  id: string
  emoji: string
  title: string
  blocks: LegalBlock[]
}

export interface LegalDoc {
  title: string
  kicker: string
  intro: string
  glance: { emoji: string; title: string; text: string }[]
  sections: LegalSection[]
  contactTitle: string
  contactBody: string
}

export interface LegalTexts {
  ui: {
    updated: string
    glance: string
    onThisPage: string
    contactCta: string
    backToTop: string
    /** names of the two pages for the switch at the top */
    privacy: string
    terms: string
    /** "Read the …" under the last section */
    readOther: { privacy: string; terms: string }
  }
  privacy: LegalDoc
  terms: LegalDoc
}

const texts: Record<Lang, LegalTexts> = { en, ja, ne }

export function getLegalTexts(lang: Lang): LegalTexts {
  return texts[lang] ?? en
}

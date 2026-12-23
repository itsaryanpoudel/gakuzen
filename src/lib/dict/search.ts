// Gakuzen dictionary search (runs in the browser).
// Data: public/dict/words.json + kanji.json, built by scripts/build-dict.mjs
// from JMdict / KANJIDIC2 (EDRDG, CC BY-SA 4.0).
//
// A search can be Japanese (食べる, たべる, タベル), romaji (taberu) or English
// (eat). Results are ranked: exact match → starts with → contains, then by how
// common the word's kanji are.
import { isHiragana, isRomaji, toHiragana } from 'wanakana'

export type RawWord = [kanji: string, kana: string, uk: 0 | 1, senses: [pos: string, gloss: string][]]
export type RawKanji = [char: string, meanings: string, on: string, kun: string, strokes: number, grade: number, jlpt: number, freq: number]

export interface Word {
  id: number
  kanji: string[]
  kana: string[]
  /** shown big: the kana when the word is usually written in kana */
  head: string
  /** small reading above the word (empty when head is already kana) */
  reading: string
  /** other ways of writing it */
  also: string[]
  senses: { pos: string[]; gloss: string[] }[]
}

export interface Kanji {
  char: string
  meanings: string[]
  on: string[]
  kun: string[]
  strokes: number
  grade: number
  /** JLPT level ('N5', 'N4', 'N2–N3', 'N1'), '' = none */
  jlpt: string
  freq: number
}

interface Indexed {
  w: Word
  kanaH: string[]
  kanaLoose: string[]
  gloss: string[][] // per sense, lower-case, without "to " and (notes)
  rank: number // smaller = more common
}

export interface DictIndex {
  words: Indexed[]
  kanji: Map<string, Kanji>
  kanjiList: Kanji[]
}

/** katakana → hiragana (ー stays) */
export function kataToHira(s: string): string {
  return s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
}

/**
 * A forgiving form of a kana word for romaji searches: は/わ, を/お, づ/ず,
 * ぢ/じ count as the same, and long vowels may be left out
 * ("konnichiwa" → こんにちは, "tokyo" → とうきょう).
 */
export function looseKana(s: string): string {
  return s
    .replace(/は/g, 'わ')
    .replace(/を/g, 'お')
    .replace(/づ/g, 'ず')
    .replace(/ぢ/g, 'じ')
    .replace(/([おこごそぞとどのほぼぽもよょろ])[うお]/g, '$1')
    .replace(/ー/g, '')
}

const JA = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆ヵヶ]/
const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々]/g

// KANJIDIC still uses the old 4-level JLPT (before 2010). Old level 2 was
// split into today's N3 and N2, so those kanji show "N2–N3".
const JLPT_NEW: Record<number, string> = { 4: 'N5', 3: 'N4', 2: 'N2–N3', 1: 'N1' }

export function cleanGloss(g: string): string {
  return g
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^\s*to\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function buildIndex(rawWords: RawWord[], rawKanji: RawKanji[]): DictIndex {
  const kanjiList: Kanji[] = rawKanji.map(([char, m, on, kun, strokes, grade, jlpt, freq]) => ({
    char,
    meanings: m ? m.split('; ') : [],
    on: on ? on.split('、') : [],
    kun: kun ? kun.split('、') : [],
    strokes,
    grade,
    jlpt: JLPT_NEW[jlpt] ?? '',
    freq,
  }))
  const kanji = new Map(kanjiList.map((k) => [k.char, k]))
  const words: Indexed[] = rawWords.map(([k, r, uk, senses], id) => {
    const kanjiForms = k ? k.split('|') : []
    const kanaForms = r.split('|')
    const useKana = uk === 1 || kanjiForms.length === 0
    const head = useKana ? kanaForms[0] : kanjiForms[0]
    const w: Word = {
      id,
      kanji: kanjiForms,
      kana: kanaForms,
      head,
      reading: useKana ? '' : kanaForms[0],
      also: [...(useKana ? kanjiForms : kanjiForms.slice(1))].slice(0, 4),
      senses: senses.map(([pos, gloss]) => ({ pos: pos ? pos.split('|') : [], gloss: gloss.split('; ') })),
    }
    // how common: the average frequency rank of the word's kanji (kana-only words in the middle)
    const chars = (kanjiForms[0] ?? '').match(KANJI) ?? []
    const ranks = chars.map((c) => kanji.get(c)?.freq || 3000)
    const rank = ranks.length ? ranks.reduce((a, b) => a + b, 0) / ranks.length : 1200
    return {
      w,
      kanaH: kanaForms.map(kataToHira),
      kanaLoose: kanaForms.map((f) => looseKana(kataToHira(f))),
      gloss: w.senses.map((s) => s.gloss.map(cleanGloss)),
      rank,
    }
  })
  return { words, kanji, kanjiList }
}

function scoreJa(e: Indexed, q: string, qh: string): number {
  let best = 0
  for (const f of e.w.kanji) {
    if (f === q) best = Math.max(best, 100)
    else if (f.startsWith(q)) best = Math.max(best, 70 - Math.min(20, f.length - q.length))
    else if (q.length >= 2 && f.includes(q)) best = Math.max(best, 35)
  }
  for (const f of e.kanaH) {
    if (f === qh) best = Math.max(best, 96)
    else if (f.startsWith(qh)) best = Math.max(best, 66 - Math.min(20, f.length - qh.length))
    else if (qh.length >= 2 && f.includes(qh)) best = Math.max(best, 32)
  }
  return best
}

function scoreLoose(e: Indexed, ql: string): number {
  let best = 0
  for (const f of e.kanaLoose) {
    if (f === ql) best = Math.max(best, 86)
    else if (ql.length >= 3 && f.startsWith(ql)) best = Math.max(best, 50 - Math.min(20, f.length - ql.length))
  }
  return best
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function scoreEn(e: Indexed, q: string, re: RegExp): number {
  let best = 0
  e.gloss.forEach((sense, si) => {
    sense.forEach((g, gi) => {
      let s = 0
      if (g === q) s = 90 - si * 6 - gi * 2
      else if (re.test(g)) s = 55 - si * 6 - Math.min(10, g.length / 8)
      else if (g.startsWith(q)) s = 40 - si * 6
      if (s > best) best = s
    })
  })
  return best
}

export interface SearchResult {
  words: Word[]
  kanji: Kanji[]
  /** total number of matching words (words holds at most `limit`) */
  total: number
}

export function search(index: DictIndex, input: string, limit = 50): SearchResult {
  const q = input.normalize('NFKC').trim()
  if (!q) return { words: [], kanji: [], total: 0 }
  const scored: { e: Indexed; s: number }[] = []
  let kanji: Kanji[] = []

  if (JA.test(q)) {
    const qh = kataToHira(q)
    for (const e of index.words) {
      const s = scoreJa(e, q, qh)
      if (s > 0) scored.push({ e, s })
    }
    const chars = Array.from(new Set(q.match(KANJI) ?? [])).slice(0, 8)
    kanji = chars.map((c) => index.kanji.get(c)).filter((k): k is Kanji => Boolean(k))
  } else {
    const ql = q.toLowerCase()
    // romaji → kana (only when it converts fully, e.g. "taberu" → たべる)
    const hira = isRomaji(ql) ? toHiragana(ql.replace(/\s+/g, '')) : ''
    const asKana = hira && isHiragana(hira) ? hira : ''
    const re = new RegExp(`(^|[^a-z])${escapeRe(ql)}($|[^a-z])`)
    for (const e of index.words) {
      let s = scoreEn(e, ql, re)
      if (asKana) {
        s = Math.max(s, scoreJa(e, asKana, asKana) - 4)
        if (s < 80) s = Math.max(s, scoreLoose(e, looseKana(asKana)))
      }
      if (s > 0) scored.push({ e, s })
    }
    // kanji whose meaning is exactly the English word ("water" → 水)
    kanji = index.kanjiList.filter((k) => k.meanings.some((m) => cleanGloss(m) === ql)).slice(0, 4)
  }

  scored.sort((a, b) => b.s - a.s || a.e.rank - b.e.rank || a.e.w.head.length - b.e.w.head.length || a.e.w.id - b.e.w.id)
  return { words: scored.slice(0, limit).map((x) => x.e.w), kanji, total: scored.length }
}

// Part-of-speech codes (JMdict) → the label groups shown on the cards.
export type PosGroup =
  | 'noun' | 'verbIchidan' | 'verbGodan' | 'verbSuru' | 'verbIrregular' | 'adjI' | 'adjNa' | 'adjNo'
  | 'adverb' | 'expression' | 'particle' | 'counter' | 'suffix' | 'prefix' | 'pronoun' | 'conjunction'
  | 'interjection' | 'auxiliary' | 'number'

export function posGroup(code: string): PosGroup | null {
  if (code === 'num') return 'number'
  if (code === 'pn') return 'pronoun'
  if (code === 'n-suf' || code === 'suf') return 'suffix'
  if (code === 'n-pref' || code === 'pref') return 'prefix'
  if (code.startsWith('n')) return 'noun'
  if (code.startsWith('v1')) return 'verbIchidan'
  if (code.startsWith('v5') || code.startsWith('v4') || code.startsWith('v2')) return 'verbGodan'
  if (code.startsWith('vs')) return 'verbSuru'
  if (code === 'vk' || code === 'vz' || code === 'vn' || code === 'vr') return 'verbIrregular'
  if (code === 'adj-i' || code === 'adj-ix') return 'adjI'
  if (code === 'adj-na') return 'adjNa'
  if (code === 'adj-no') return 'adjNo'
  if (code.startsWith('adv')) return 'adverb'
  if (code === 'exp') return 'expression'
  if (code === 'prt') return 'particle'
  if (code === 'ctr') return 'counter'
  if (code === 'conj') return 'conjunction'
  if (code === 'int') return 'interjection'
  if (code.startsWith('aux') || code === 'cop') return 'auxiliary'
  return null
}

export function posGroups(codes: string[]): PosGroup[] {
  const out: PosGroup[] = []
  for (const c of codes) {
    const g = posGroup(c)
    if (g && !out.includes(g)) out.push(g)
  }
  return out.slice(0, 3)
}

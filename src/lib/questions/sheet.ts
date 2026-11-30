/**
 * Reading the question source (a Google Sheet, or any CSV link) and
 * comparing it with the question bank in the database.
 *
 * Expected columns (first row = headers; order doesn't matter):
 *   id, level, category, question_type, question, correct_answer,
 *   wrong_answer_1, wrong_answer_2, wrong_answer_3, explanation_en, explanation_ne
 * (wrong_answer_4 and wrong_answer_5 are optional.)
 * See docs/ADMIN_GUIDE.md and content/questions.csv for an example.
 */

export interface SheetQuestion {
  id: string
  level: string
  category: string
  question_type: string
  prompt: string
  correct_answer: string
  wrong_answers: string[]
  explanation_en: string | null
  explanation_ne: string | null
}

export interface RowError {
  row: number // spreadsheet row number (header = 1)
  id: string
  message: string
}

export const REQUIRED_COLUMNS = [
  'id',
  'level',
  'category',
  'question_type',
  'question',
  'correct_answer',
  'wrong_answer_1',
] as const

const LEVELS = ['N1', 'N2', 'N3', 'N4', 'N5']
const CATEGORIES = ['kanji', 'vocabulary', 'grammar']
const TYPES = ['reading', 'writing', 'meaning', 'blank']
// Which question types each category may use.
const TYPES_FOR: Record<string, string[]> = {
  kanji: ['reading', 'writing'],
  vocabulary: ['meaning', 'blank'],
  grammar: ['blank'],
}
// The gap in a sentence question (grammar or vocabulary): （　） (full- or half-width brackets).
const GAP = /（\s*）|\(\s*\)/

/** Standard CSV parsing (quoted fields, commas and newlines inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

/**
 * Turns a normal Google Sheets link into its CSV export link.
 * Works for links like .../spreadsheets/d/<ID>/edit#gid=<GID> when the
 * sheet is shared as "Anyone with the link can view", and leaves
 * "Publish to web" CSV links (…/pub?output=csv) unchanged.
 */
export function toCsvUrl(input: string): string {
  const url = input.trim()
  const m = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)
  if (!m || /\/pub\b/.test(url) || /\/export\b/.test(url)) return url
  const gid = url.match(/[#&?]gid=(\d+)/)?.[1]
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}`
}

/** Checks every row. Returns the valid questions and a list of problems. */
export function validateRows(rows: string[][]): { questions: SheetQuestion[]; errors: RowError[] } {
  const errors: RowError[] = []
  const questions: SheetQuestion[] = []
  if (rows.length === 0) {
    return { questions, errors: [{ row: 1, id: '', message: 'The sheet is empty.' }] }
  }
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c))
  if (missing.length) {
    return {
      questions,
      errors: [{ row: 1, id: '', message: `Missing column(s): ${missing.join(', ')}` }],
    }
  }
  const col = (name: string) => header.indexOf(name)
  const seen = new Map<string, number>()

  rows.slice(1).forEach((r, i) => {
    const rowNo = i + 2
    if (r.every((v) => v.trim() === '')) return // blank line
    const get = (name: string) => (col(name) >= 0 ? (r[col(name)] ?? '').trim() : '')
    const id = get('id')
    const problems: string[] = []

    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) problems.push('ID must be 1–40 letters, numbers, - or _')
    if (seen.has(id)) problems.push(`duplicate ID (also on row ${seen.get(id)})`)
    const level = get('level').toUpperCase()
    if (!LEVELS.includes(level)) problems.push('level must be N1, N2, N3, N4 or N5')
    const category = get('category').toLowerCase()
    if (!CATEGORIES.includes(category)) problems.push('category must be kanji, vocabulary or grammar')
    const type = get('question_type').toLowerCase()
    if (!TYPES.includes(type)) problems.push('question_type must be reading, writing, meaning or blank')
    else if (TYPES_FOR[category] && !TYPES_FOR[category].includes(type))
      problems.push(`${category} questions use question_type ${TYPES_FOR[category].join(' or ')}`)
    const prompt = get('question')
    if (!prompt) problems.push('question is empty')
    else if (type === 'blank' && prompt.split(GAP).length !== 2) problems.push('a sentence question needs exactly one gap （　）')
    const correct = get('correct_answer')
    if (!correct) problems.push('correct_answer is empty')
    const wrong = ['wrong_answer_1', 'wrong_answer_2', 'wrong_answer_3', 'wrong_answer_4', 'wrong_answer_5']
      .map(get)
      .filter(Boolean)
    if (wrong.length < 1) problems.push('at least one wrong answer is needed')
    const all = [correct, ...wrong]
    if (new Set(all).size !== all.length) problems.push('answer options must all be different')

    if (id) seen.set(id, rowNo)
    if (problems.length) {
      errors.push({ row: rowNo, id, message: problems.join('; ') })
      return
    }
    questions.push({
      id,
      level,
      category,
      question_type: type,
      prompt,
      correct_answer: correct,
      wrong_answers: wrong,
      explanation_en: get('explanation_en') || null,
      explanation_ne: get('explanation_ne') || null,
    })
  })

  return { questions, errors }
}

export interface DbQuestion extends SheetQuestion {
  is_active: boolean
}

export interface ImportDiff {
  added: SheetQuestion[]
  edited: { before: DbQuestion; after: SheetQuestion }[]
  unchanged: number
  removed: DbQuestion[] // active in the database but missing from the sheet
}

function same(a: SheetQuestion, b: DbQuestion) {
  return (
    b.is_active &&
    a.level === b.level &&
    a.category === b.category &&
    a.question_type === b.question_type &&
    a.prompt === b.prompt &&
    a.correct_answer === b.correct_answer &&
    JSON.stringify(a.wrong_answers) === JSON.stringify(b.wrong_answers) &&
    (a.explanation_en ?? null) === (b.explanation_en ?? null) &&
    (a.explanation_ne ?? null) === (b.explanation_ne ?? null)
  )
}

/** What would change if the sheet were applied to the database. */
export function diffQuestions(sheet: SheetQuestion[], db: DbQuestion[]): ImportDiff {
  const byId = new Map(db.map((q) => [q.id, q]))
  const sheetIds = new Set(sheet.map((q) => q.id))
  const diff: ImportDiff = { added: [], edited: [], unchanged: 0, removed: [] }
  for (const q of sheet) {
    const existing = byId.get(q.id)
    if (!existing) diff.added.push(q)
    else if (same(q, existing)) diff.unchanged++
    else diff.edited.push({ before: existing, after: q })
  }
  diff.removed = db.filter((q) => q.is_active && !sheetIds.has(q.id))
  return diff
}

/** Short fingerprint so "Apply" can confirm the sheet didn't change since the preview. */
export async function fingerprint(questions: SheetQuestion[]): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(questions))
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

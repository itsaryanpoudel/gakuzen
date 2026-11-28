// Builds supabase/migrations/0002_question_bank.sql from content/questions.csv.
// Usage: node scripts/build-question-seed.mjs
// content/questions.csv is the same file you import into Google Sheets.
import { readFileSync, writeFileSync } from 'node:fs'

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += c
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row) }
  return rows.filter((r) => r.some((v) => v.trim() !== ''))
}

const q = (s) => (s === '' || s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`)

const [header, ...data] = parseCsv(readFileSync('content/questions.csv', 'utf8').replace(/^﻿/, ''))
const col = Object.fromEntries(header.map((h, i) => [h.trim(), i]))
const values = data.map((r) => {
  const get = (k) => (r[col[k]] ?? '').trim()
  const wrong = ['wrong_answer_1', 'wrong_answer_2', 'wrong_answer_3', 'wrong_answer_4', 'wrong_answer_5']
    .filter((k) => k in col).map(get).filter(Boolean)
  return `  (${q(get('id'))}, 'jlpt', ${q(get('level'))}, ${q(get('category'))}, ${q(get('question_type'))}, ${q(get('question'))}, ${q(get('correct_answer'))}, array[${wrong.map(q).join(', ')}], ${q(get('explanation_en'))}, ${q(get('explanation_ne'))})`
})

const sql = `-- =====================================================================
-- Gakuzen — starter JLPT question bank (${values.length} questions)
-- GENERATED from content/questions.csv by scripts/build-question-seed.mjs.
-- Do not edit by hand: edit the CSV (or the Google Sheet) instead.
--
-- HOW TO RUN: after 0001_initial_schema.sql, paste this whole file into
-- Supabase → SQL Editor → Run. Running it again is safe (existing IDs
-- are skipped). Later updates go through Admin → Questions instead.
-- =====================================================================
insert into public.questions
  (id, section, level, category, question_type, prompt, correct_answer, wrong_answers, explanation_en, explanation_ne)
values
${values.join(',\n')}
on conflict (id) do nothing;
`
writeFileSync('supabase/migrations/0002_question_bank.sql', sql)
console.log(`Wrote ${values.length} questions to supabase/migrations/0002_question_bank.sql`)

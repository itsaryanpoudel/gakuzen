// Builds a Daily life (日常) seed migration from content/daily/<theme>.json.
// Usage: node scripts/build-daily-seed.mjs 0059_daily_numbers_time numbers_time [more themes…]
//
// Every item goes in as a DRAFT. Students see nothing until the owner
// publishes it in Admin → Daily life. Running the SQL twice is safe (ids are
// fixed and existing rows are left alone, so edits made in Admin are kept).
import { readFileSync, writeFileSync } from 'node:fs'

const [name, ...themes] = process.argv.slice(2)
if (!name || themes.length === 0) {
  console.error('usage: node scripts/build-daily-seed.mjs <migration_name> <theme> [theme…]')
  process.exit(1)
}

const LIMITS = { ja: 60, kana: 80, en: 120, ne: 160, ex: 120, exEn: 200, exNe: 260, tip: 240, tipNe: 320 }
const q = (s) => (s === '' || s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`)
const problems = []
let total = 0
const out = [
  `-- =====================================================================`,
  `-- Gakuzen — Daily life (日常) lesson content: ${themes.join(', ')}`,
  `-- Made by scripts/build-daily-seed.mjs from content/daily/*.json.`,
  `-- Everything goes in as a DRAFT: students see nothing until it is`,
  `-- reviewed and published in Admin → Daily life. Safe to run twice.`,
  `-- Needs 0058_daily_life.sql first.`,
  `-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run.`,
  `-- =====================================================================`,
  ``,
]

for (const theme of themes) {
  const data = JSON.parse(readFileSync(`content/daily/${theme}.json`, 'utf8'))
  if (data.theme !== theme) problems.push(`${theme}: "theme" field says ${data.theme}`)
  const seen = new Set()
  out.push(`-- ${theme} ----------------------------------------------------------`)
  out.push(`insert into public.daily_parts (id, theme, position, title_en, title_ja, title_ne) values`)
  out.push(
    data.parts
      .map((p, i) => `  (md5('daily-part:${theme}:${i + 1}')::uuid, '${theme}', ${i + 1}, ${q(p.en)}, ${q(p.ja)}, ${q(p.ne)})`)
      .join(',\n') + '\non conflict do nothing;',
  )
  out.push(`insert into public.daily_items (id, part_id, theme, position, ja, kana, meaning_en, meaning_ne, example_ja, example_en, example_ne, note_en, note_ne) values`)
  const rows = []
  data.parts.forEach((p, i) => {
    if (!p.en || !p.ja || !p.ne) problems.push(`${theme} part ${i + 1}: title missing`)
    p.items.forEach((it, j) => {
      const at = `${theme} part ${i + 1} item ${j + 1} (${it.ja})`
      for (const k of ['ja', 'en', 'ne']) if (!it[k]) problems.push(`${at}: ${k} missing`)
      for (const [k, max] of Object.entries(LIMITS)) if (it[k] && [...it[k]].length > max) problems.push(`${at}: ${k} longer than ${max}`)
      if (Boolean(it.ex) !== Boolean(it.exEn)) problems.push(`${at}: example needs both ja and en`)
      if (seen.has(it.ja)) problems.push(`${at}: same Japanese twice in this theme`)
      seen.add(it.ja)
      total++
      rows.push(
        `  (md5('daily-item:${theme}:${i + 1}:${j + 1}')::uuid, md5('daily-part:${theme}:${i + 1}')::uuid, '${theme}', ${j + 1}, ` +
          [it.ja, it.kana, it.en, it.ne, it.ex, it.exEn, it.exNe, it.tip, it.tipNe].map(q).join(', ') +
          ')',
      )
    })
  })
  out.push(rows.join(',\n') + '\non conflict do nothing;\n')
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
writeFileSync(`supabase/migrations/${name}.sql`, out.join('\n'))
console.log(`wrote supabase/migrations/${name}.sql (${total} items)`)

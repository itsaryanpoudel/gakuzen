// Builds src/lib/questions/builtin.ts from content/questions.csv, so the
// admin "Update from Gakuzen's built-in question list" button always uses
// the questions in this project. Runs automatically before `npm run build`
// (see "prebuild" in package.json); run it by hand after editing the CSV:
//   node scripts/build-builtin-questions.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const csv = readFileSync(new URL('../content/questions.csv', import.meta.url), 'utf8')
const out = `// GENERATED from content/questions.csv by scripts/build-builtin-questions.mjs.
// Do not edit by hand: edit the CSV, then run the script (it also runs before every build).
export const BUILTIN_QUESTIONS_CSV: string = ${JSON.stringify(csv)}
`
writeFileSync(new URL('../src/lib/questions/builtin.ts', import.meta.url), out)
// Count rows, not lines: explanations can contain line breaks inside quotes.
let rows = 0
let quoted = false
for (const ch of csv.trim()) {
  if (ch === '"') quoted = !quoted
  else if (ch === '\n' && !quoted) rows++
}
console.log(`builtin questions: ${rows} rows`)

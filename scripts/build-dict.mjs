// Builds the Gakuzen dictionary files (public/dict/) from jmdict-simplified:
//   https://github.com/scriptin/jmdict-simplified/releases
// Download "jmdict-eng-common-<ver>.json.zip" and "kanjidic2-en-<ver>.json.zip",
// unzip them, then run:
//   node scripts/build-dict.mjs <jmdict-eng-common.json> <kanjidic2-en.json>
//
// Data: JMdict and KANJIDIC2 by the Electronic Dictionary Research and
// Development Group (EDRDG), used under CC BY-SA 4.0
// (https://www.edrdg.org/edrdg/licence.html). The files in public/dict are
// shared under the same licence.
//
// Output (compact, so phones download as little as possible):
//   words.json  { v, date, w: [[kanji, kana, uk, senses], ...] }
//     kanji/kana: forms joined with "|" (common forms first, search-only forms left out)
//     uk: 1 when the word is usually written in kana
//     senses: [[partOfSpeech joined with "|", meanings joined with "; "], ...] (max 5)
//   kanji.json  { v, date, k: [[char, meanings, on, kun, strokes, grade, jlpt, freq], ...] }
//     only kanji with a school grade, a JLPT level or a frequency rank
import { readFileSync, writeFileSync } from 'node:fs'

const [jmPath, kdPath] = process.argv.slice(2)
if (!jmPath || !kdPath) {
  console.error('usage: node scripts/build-dict.mjs <jmdict-eng-common.json> <kanjidic2-en.json>')
  process.exit(1)
}
const VERSION = 1
const jm = JSON.parse(readFileSync(jmPath, 'utf8'))
const kd = JSON.parse(readFileSync(kdPath, 'utf8'))

const SKIP = new Set(['sK', 'sk', 'oK', 'ok', 'iK', 'ik', 'io'])
const forms = (list) =>
  list
    .filter((f) => !f.tags.some((t) => SKIP.has(t)))
    .sort((a, b) => Number(b.common) - Number(a.common))
    .map((f) => f.text)
    .filter((t, i, a) => a.indexOf(t) === i)

const words = []
for (const e of jm.words) {
  const kanji = forms(e.kanji)
  const kana = forms(e.kana)
  if (!kana.length) continue
  const senses = e.sense.slice(0, 5).map((s) => [
    s.partOfSpeech.join('|'),
    s.gloss
      .slice(0, 6)
      .map((g) => g.text)
      .join('; '),
  ])
  const uk = e.sense[0]?.misc.includes('uk') ? 1 : 0
  words.push([kanji.join('|'), kana.join('|'), uk, senses])
}

const kanji = []
for (const c of kd.characters) {
  const m = c.misc
  if (!m.grade && !m.jlptLevel && !m.frequency) continue
  const g = c.readingMeaning?.groups?.[0]
  if (!g) continue
  const meanings = g.meanings.filter((x) => x.lang === 'en').map((x) => x.value)
  if (!meanings.length) continue
  const on = g.readings.filter((r) => r.type === 'ja_on').map((r) => r.value)
  const kun = g.readings.filter((r) => r.type === 'ja_kun').map((r) => r.value)
  kanji.push([c.literal, meanings.slice(0, 6).join('; '), on.join('、'), kun.join('、'), m.strokeCounts[0] ?? 0, m.grade ?? 0, m.jlptLevel ?? 0, m.frequency ?? 0])
}
kanji.sort((a, b) => (a[7] || 9999) - (b[7] || 9999))

writeFileSync('public/dict/words.json', JSON.stringify({ v: VERSION, date: jm.dictDate, w: words }))
writeFileSync('public/dict/kanji.json', JSON.stringify({ v: VERSION, date: kd.dictDate, k: kanji }))
console.log(`words: ${words.length}, kanji: ${kanji.length}`)

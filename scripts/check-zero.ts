// Zero Course check: every lesson's words exist in en/ja/ne, every card's
// characters are known, and 200 random quizzes per lesson are well formed
// (right number of questions, 4 different answers with no two that sound the
// same, the right answer among them, every character of a lesson asked).
// Run: npx tsx scripts/check-zero.ts   (exits with 1 if it finds a problem)
import { KANA, KANA_BY_CH, HIRA_BASIC, KATA_BASIC } from '../src/lib/zero/kana'
import { LESSONS, LESSON_MARK, ZERO_BUILT, ZERO_TOTAL, makeQuiz, starsFor } from '../src/lib/zero/course'
import { ZERO_EN } from '../src/lib/zero/text-en'
import { ZERO_JA } from '../src/lib/zero/text-ja'
import { ZERO_NE } from '../src/lib/zero/text-ne'

const problems: string[] = []
const bad = (s: string) => problems.push(s)
const texts = { en: ZERO_EN, ja: ZERO_JA, ne: ZERO_NE }

// seeded random so a failure can be repeated
let seed = 12345
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)

for (const [lang, t] of Object.entries(texts)) {
  for (let n = 1; n <= ZERO_TOTAL; n++) {
    if (!t.titles[n]) bad(`${lang}: no title for lesson ${n}`)
    if (n <= ZERO_BUILT && !t.intros[n]) bad(`${lang}: no intro for lesson ${n}`)
  }
  for (const ch of [...HIRA_BASIC, ...KATA_BASIC]) if (!t.stories[ch]) bad(`${lang}: no story for ${ch}`)
  for (const kk of KANA) if (kk.word && !t.words[kk.word]) bad(`${lang}: no meaning for ${kk.word}`)
  for (const def of Object.values(LESSONS)) {
    for (const c of def.cards) {
      if (c.t === 'rule' && !t.rules[c.id]) bad(`${lang}: no rule ${c.id}`)
      if (c.t === 'pair' && !t.pairs[c.id]) bad(`${lang}: no look-alike tip ${c.id}`)
      if (c.t === 'words') for (const [w] of c.words) if (!t.words[w]) bad(`${lang}: no meaning for ${w}`)
    }
    for (const [a, , b] of def.wordPairs ?? []) for (const w of [a, b]) if (!t.words[w]) bad(`${lang}: no meaning for ${w}`)
  }
  for (const key of Object.keys(t.words)) if (/[a-z]/i.test(key)) bad(`${lang}: word key looks wrong: ${key}`)
}

for (let n = 1; n <= ZERO_TOTAL; n++) if (!LESSON_MARK[n]) bad(`no map mark for lesson ${n}`)

for (let n = 1; n <= ZERO_BUILT; n++) {
  const def = LESSONS[n]
  if (!def) { bad(`lesson ${n} has no content`); continue }
  if (!def.cards.length) bad(`lesson ${n}: no teaching cards`)
  for (const c of def.cards) {
    const chars = c.t === 'kana' ? [c.ch] : c.t === 'group' || c.t === 'pair' ? c.chars : []
    for (const ch of chars) if (!KANA_BY_CH[ch]) bad(`lesson ${n}: unknown character ${ch}`)
  }
  for (const ch of [...def.pool, ...def.extra]) if (!KANA_BY_CH[ch]) bad(`lesson ${n}: unknown quiz character ${ch}`)
  if (def.size < 4 || def.size > 40) bad(`lesson ${n}: ${def.size} questions (database allows 4–40)`)
  const asked = new Set<string>()
  for (let i = 0; i < 200; i++) {
    for (const voice of [true, false]) {
      const qs = makeQuiz(def, { voice, rand })
      if (qs.length !== def.size) bad(`lesson ${n}: ${qs.length} questions, expected ${def.size}`)
      for (const q of qs) {
        if (!voice && q.kind === 'listen') bad(`lesson ${n}: listening question without a voice`)
        if (q.kind === 'match') {
          if (q.pairs.length !== 4) bad(`lesson ${n}: match with ${q.pairs.length} pairs`)
          if (new Set(q.pairs.map((p) => p[1].split(' ')[0])).size !== q.pairs.length) bad(`lesson ${n}: match with two same sounds`)
          q.pairs.forEach((p) => asked.add(p[0]))
          continue
        }
        const need = q.kind === 'word' ? 2 : 4
        if (q.options.length !== need) bad(`lesson ${n}: ${q.kind} with ${q.options.length} answers: ${q.options.join(' ')}`)
        if (!q.options.includes(q.answer)) bad(`lesson ${n}: right answer missing`)
        if (new Set(q.options).size !== q.options.length) bad(`lesson ${n}: same answer twice`)
        if (q.kind === 'see') {
          if (new Set(q.options.map((o) => o.split(' ')[0])).size !== q.options.length) bad(`lesson ${n}: two answers sound the same: ${q.options.join(' ')}`)
          asked.add(q.ch)
        } else if (q.kind === 'say' || q.kind === 'listen') {
          const sounds = q.options.map((o) => KANA_BY_CH[o].ro.split(' ')[0])
          if (new Set(sounds).size !== sounds.length) bad(`lesson ${n}: two answers sound the same: ${q.options.join(' ')}`)
          asked.add(q.answer)
        }
      }
    }
  }
  for (const ch of def.pool) if (!asked.has(ch)) bad(`lesson ${n}: ${ch} is never asked`)
}

const starCases: [number, number, number][] = [[8, 8, 3], [7, 8, 2], [6, 8, 2], [5, 8, 1], [4, 8, 1], [3, 8, 0], [20, 20, 3], [10, 20, 1], [9, 20, 0]]
for (const [c, t, s] of starCases) if (starsFor(c, t) !== s) bad(`stars for ${c}/${t} should be ${s}`)

const uniq = [...new Set(problems)]
if (uniq.length) {
  console.log(`${uniq.length} problem(s):\n` + uniq.slice(0, 80).join('\n'))
  process.exit(1)
}
console.log(`Zero Course OK: ${ZERO_BUILT} lessons, ${KANA.length} characters, 400 quizzes per lesson checked, en/ja/ne complete.`)

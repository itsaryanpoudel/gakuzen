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
import { ZERO2_EN } from '../src/lib/zero/text2-en'
import { ZERO2_JA } from '../src/lib/zero/text2-ja'
import { ZERO2_NE } from '../src/lib/zero/text2-ne'
import { ITEMS, SENTS } from '../src/lib/zero/items'

const problems: string[] = []
const bad = (s: string) => problems.push(s)
const texts = { en: ZERO_EN, ja: ZERO_JA, ne: ZERO_NE }

// seeded random so a failure can be repeated
let seed = 12345
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)

for (const [lang, t] of Object.entries(texts)) {
  for (let n = 1; n <= ZERO_TOTAL; n++) {
    if (!t.titles[n]) bad(`${lang}: no title for lesson ${n}`)
    if (n <= 21 && !t.intros[n]) bad(`${lang}: no intro for lesson ${n}`)
  }
  for (const ch of [...HIRA_BASIC, ...KATA_BASIC]) if (!t.stories[ch]) bad(`${lang}: no story for ${ch}`)
  for (const kk of KANA) if (kk.word && !t.words[kk.word]) bad(`${lang}: no meaning for ${kk.word}`)
  for (const def of Object.values(LESSONS).filter((d) => d.n <= 21)) {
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

for (let n = 1; n <= Math.min(21, ZERO_BUILT); n++) {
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
        if (q.kind === 'wmatch') { bad(`lesson ${n}: word match in a kana lesson`); continue }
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

// ---------------------------------------------------------------------
// Part 2 (lessons 22–50): words, numbers, kanji, sentences
// ---------------------------------------------------------------------
const texts2 = { en: ZERO2_EN, ja: ZERO2_JA, ne: ZERO2_NE }
const sameKeys = (what: string, a: object, b: object, lang: string) => {
  const ka = Object.keys(a), kb = new Set(Object.keys(b))
  for (const k of ka) if (!kb.has(k)) bad(`${lang}: ${what} "${k}" is in English but missing here`)
  for (const k of kb) if (!ka.includes(k)) bad(`${lang}: ${what} "${k}" is here but not in English`)
}
for (const [lang, t] of Object.entries(texts2)) {
  if (lang !== 'en') {
    sameKeys('intro', ZERO2_EN.intros, t.intros, lang)
    sameKeys('rule', ZERO2_EN.rules, t.rules, lang)
    sameKeys('word', ZERO2_EN.words, t.words, lang)
    sameKeys('story', ZERO2_EN.stories, t.stories, lang)
    sameKeys('sentence', ZERO2_EN.sents, t.sents, lang)
  }
  for (const k of Object.keys(t.words)) if (!ITEMS[k]) bad(`${lang}: meaning for unknown word ${k}`)
  for (const k of Object.keys(t.words)) if (ITEMS[k]?.lit) bad(`${lang}: ${k} has a fixed meaning, no text needed`)
  for (const k of Object.keys(t.sents)) if (!SENTS[k]) bad(`${lang}: meaning for unknown sentence ${k}`)
  for (const k of Object.keys(t.stories)) if (!ITEMS[k] && !/^[\u4e00-\u9fff]$/.test(k)) bad(`${lang}: story for unknown kanji ${k}`)
  for (const [k, r] of Object.entries(t.rules)) if (!r.title) bad(`${lang}: rule ${k} has no title`)
  for (const it of Object.values(ITEMS)) if (!it.lit && !t.words[it.id]) bad(`${lang}: no meaning for ${it.id}`)
  for (const st of Object.values(SENTS)) if (!t.sents[st.id]) bad(`${lang}: no meaning for sentence ${st.id}`)
  for (const v of [...Object.values(t.words), ...Object.values(t.sents), ...Object.values(t.intros)]) if (!v.trim()) bad(`${lang}: empty text`)
}
for (const it of Object.values(ITEMS)) {
  if (!it.ro) bad(`word ${it.id}: no romaji`)
  if (/[\u4e00-\u9fff]/.test(it.id) && !it.kana) bad(`word ${it.id}: kanji without a reading`)
}
for (const st of Object.values(SENTS)) {
  if (st.wrong.length < 3) bad(`sentence ${st.id}: fewer than 3 wrong choices`)
  if (st.wrong.includes(st.blank) || new Set(st.wrong).size !== st.wrong.length) bad(`sentence ${st.id}: repeated choice`)
  if (st.before + st.blank + st.after !== st.id) bad(`sentence ${st.id}: parts don't add up`)
}

const all2 = (lang: keyof typeof texts2) => ({ ...texts[lang], ...texts2[lang], words: { ...texts[lang].words, ...texts2[lang].words }, rules: { ...texts[lang].rules, ...texts2[lang].rules }, stories: { ...texts[lang].stories, ...texts2[lang].stories } })
const sk = (id: string) => (ITEMS[id]?.kana ?? id).replace(/[〜\s]/g, '')
for (let n = 22; n <= ZERO_BUILT; n++) {
  const def = LESSONS[n]
  if (!def) { bad(`lesson ${n} has no content`); continue }
  if (!def.cards.length) bad(`lesson ${n}: no teaching cards`)
  if (def.size < 4 || def.size > 40) bad(`lesson ${n}: ${def.size} questions (database allows 4–40)`)
  for (const lang of ['en', 'ja', 'ne'] as const) {
    const t = all2(lang)
    if (!t.intros[n]) bad(`${lang}: no intro for lesson ${n}`)
    for (const c of def.cards) {
      if (c.t === 'rule' && !t.rules[c.id]) bad(`${lang}: no rule ${c.id}`)
      if ((c.t === 'items' || c.t === 'kgrid' || c.t === 'sents') && !t.rules[c.head]) bad(`${lang}: no heading ${c.head}`)
      if (c.t === 'kanji' && !t.stories[c.id]) bad(`${lang}: no story for kanji ${c.id}`)
      if (c.t === 'kgrid') for (const id of c.ids) if (!t.stories[id]) bad(`${lang}: no story for kanji ${id}`)
    }
  }
  for (const c of def.cards) {
    if (c.t === 'items') for (const id of c.ids) if (!ITEMS[id]) bad(`lesson ${n}: unknown word ${id}`)
    if (c.t === 'kanji') for (const id of [c.id, ...(c.ex ?? [])]) if (!ITEMS[id]?.kana) bad(`lesson ${n}: unknown kanji word ${id}`)
    if (c.t === 'kgrid') for (const id of c.ids) if (!ITEMS[id]?.kana) bad(`lesson ${n}: unknown kanji ${id}`)
    if (c.t === 'sents') for (const id of c.ids) if (!SENTS[id]) bad(`lesson ${n}: unknown sentence ${id}`)
  }
  const v = def.vocab
  if (n !== 50 && !v) { bad(`lesson ${n}: no quiz words`); continue }
  for (const id of [...(v?.pool ?? []), ...(v?.extra ?? [])]) if (!ITEMS[id]) bad(`lesson ${n}: unknown quiz word ${id}`)
  for (const id of v?.sents ?? []) if (!SENTS[id]) bad(`lesson ${n}: unknown quiz sentence ${id}`)
  const asked = new Set<string>()
  for (const lang of ['en', 'ja', 'ne'] as const) {
    const t = all2(lang)
    const mean = (id: string) => ITEMS[id]?.lit ?? t.words[id] ?? t.sents[id] ?? id
    for (let i = 0; i < 100; i++) {
      for (const voice of [true, false]) {
        const qs = makeQuiz(def, { voice, rand, meaning: mean })
        if (qs.length !== def.size) bad(`lesson ${n}: ${qs.length} questions, expected ${def.size}`)
        for (const q of qs) {
          if (q.kind === 'wmatch') {
            if (q.pairs.length !== 4) bad(`lesson ${n}: word match with ${q.pairs.length} pairs`)
            if (new Set(q.pairs.map(mean)).size !== q.pairs.length) bad(`${lang} lesson ${n}: word match with two same meanings: ${q.pairs.join(' ')}`)
            q.pairs.forEach((p) => asked.add(p))
            continue
          }
          if (q.kind === 'match') continue
          if (q.options.length !== (q.kind === 'word' ? 2 : 4)) bad(`lesson ${n}: ${q.kind} with ${q.options.length} answers: ${q.options.join(' ')}`)
          if (!q.options.includes(q.answer)) bad(`lesson ${n}: right answer missing`)
          if (new Set(q.options).size !== q.options.length) bad(`lesson ${n}: same answer twice`)
          if (q.kind === 'hear' && !voice) bad(`lesson ${n}: listening question without a voice`)
          if (q.kind === 'mean' || q.kind === 'pick' || q.kind === 'smean') {
            if (new Set(q.options.map(mean)).size !== q.options.length) bad(`${lang} lesson ${n}: two answers mean the same: ${q.options.map(mean).join(' | ')}`)
          }
          if (q.kind === 'read' || q.kind === 'hear') {
            if (new Set(q.options.map(sk)).size !== q.options.length) bad(`lesson ${n}: two answers sound the same: ${q.options.join(' ')}`)
          }
          if (q.kind === 'read' && q.options.some((o) => !ITEMS[o]?.kana)) bad(`lesson ${n}: reading question with a non-kanji answer`)
          if (q.kind === 'fill' && !SENTS[q.id]) bad(`lesson ${n}: fill with unknown sentence`)
          if (q.kind === 'mean' || q.kind === 'pick' || q.kind === 'hear' || q.kind === 'read') asked.add(q.id)
          if (q.kind === 'fill' || q.kind === 'smean') asked.add(q.id)
        }
      }
    }
  }
  if (v && ![28, 35, 42, 49].includes(n)) for (const id of v.pool) if (!asked.has(id)) bad(`lesson ${n}: ${id} is never asked`)
}

const starCases: [number, number, number][] = [[8, 8, 3], [7, 8, 2], [6, 8, 2], [5, 8, 1], [4, 8, 1], [3, 8, 0], [20, 20, 3], [10, 20, 1], [9, 20, 0]]
for (const [c, t, s] of starCases) if (starsFor(c, t) !== s) bad(`stars for ${c}/${t} should be ${s}`)

const uniq = [...new Set(problems)]
if (uniq.length) {
  console.log(`${uniq.length} problem(s):\n` + uniq.slice(0, 80).join('\n'))
  process.exit(1)
}
console.log(`Zero Course OK: ${ZERO_BUILT} lessons, ${KANA.length} characters, ${Object.keys(ITEMS).length} words, ${Object.keys(SENTS).length} sentences, quizzes checked, en/ja/ne complete.`)

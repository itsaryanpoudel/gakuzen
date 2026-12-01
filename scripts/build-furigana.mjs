#!/usr/bin/env node
/**
 * Furigana (readings above kanji) for the N5 vocabulary questions.
 *
 * Reads content/questions.csv, takes every N5 vocabulary question, and for
 * each text with kanji (the question, the Japanese answer choices and the
 * example sentence in the explanation) works out the reading of each kanji
 * word with the kuromoji dictionary. Readings that a dictionary gets wrong
 * (dates, counters …) are fixed by hand in scripts/furigana-fixes.txt.
 * Writes src/lib/furigana/n5-vocabulary.json: { text: [[kanji, reading] | [kana], …] }.
 *
 * Run from the repository root (kuromoji is not a project dependency):
 *   npm i --no-save kuromoji@0.1.2 && node scripts/build-furigana.mjs
 * Prints texts it is unsure about; after changing questions, run it again.
 */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
const kuromoji = require(process.env.KUROMOJI_PATH ?? 'kuromoji')
const DICT = (process.env.KUROMOJI_PATH ?? require.resolve('kuromoji').replace(/src\/kuromoji\.js$|dist\/.*$/, '')).replace(/\/?$/, '/') + 'dict'

// --- CSV (quoted fields, newlines inside quotes)
function parseCsv(text) {
  const rows = []
  let row = [], field = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ } else if (c === '"') q = false; else field += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows
}

const KANJI = /[㐀-鿿々〆ヶ〇]/
const kata2hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

function merge(segs) {
  const out = []
  for (const s of segs) {
    const last = out[out.length - 1]
    if (s.length === 1 && last && last.length === 1) last[0] += s[0]
    else out.push([...s])
  }
  return out
}

/** "今日[きょう]は二十日[はつか]です。" → segments (a hand-written fix). Kanji without [ ] get no reading. */
export function parseFix(s) {
  const out = []
  const re = /([㐀-鿿々〆ヶ〇]+)(?:\[([^\]]+)\])?|([^㐀-鿿々〆ヶ〇]+)/g
  let m
  while ((m = re.exec(s))) out.push(m[3] !== undefined ? [m[3]] : m[2] ? [m[1], m[2]] : [m[1]])
  return merge(out)
}
const segText = (segs) => segs.map((s) => s[0]).join('')

/** Readings the dictionary picks wrongly everywhere in N5 ("kanji:wrong" → right reading). */
const TOKEN_FIXES = {
  '日本:にっぽん': 'にほん',
  '辛:つら': 'から', // spicy
  '弾:はじ': 'ひ', // ピアノを弾く
  '被:こうむ': 'かぶ', // 帽子を被る
  '角:かく': 'かど', // 角を曲がる
  '木:こ': 'き', // 木の葉
}
const fixToken = (s) => (s.length === 2 && TOKEN_FIXES[`${s[0]}:${s[1]}`] ? [s[0], TOKEN_FIXES[`${s[0]}:${s[1]}`]] : s)

/** One token: split surface into kanji runs with their part of the reading (okurigana stay plain). */
function align(surface, reading) {
  if (!KANJI.test(surface)) return [[surface]]
  const r = kata2hira(reading)
  const parts = surface.match(/[㐀-鿿々〆ヶ]+|[^㐀-鿿々〆ヶ]+/g)
  const pattern = new RegExp('^' + parts.map((p) => (KANJI.test(p) ? '(.+?)' : `(${kata2hira(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`)).join('') + '$')
  const m = pattern.exec(r)
  if (!m) return null // can't align: report
  return parts.map((p, i) => (KANJI.test(p) ? [p, m[i + 1]] : [p]))
}

const csv = parseCsv(readFileSync('content/questions.csv', 'utf8'))
const head = csv[0]
const col = (name) => head.indexOf(name)
const texts = new Set()
for (const r of csv.slice(1)) {
  if (r[col('level')] !== 'N5' || r[col('category')] !== 'vocabulary') continue
  const add = (s) => { s = (s ?? '').trim(); if (KANJI.test(s)) texts.add(s) }
  add(r[col('question')])
  if (r[col('question_type')] === 'blank') {
    for (const c of ['correct_answer', 'wrong_answer_1', 'wrong_answer_2', 'wrong_answer_3']) add(r[col(c)])
    add((r[col('explanation_en')] ?? '').split('\n')[0])
  }
}

const fixes = new Map()
for (const line of readFileSync('scripts/furigana-fixes.txt', 'utf8').split('\n')) {
  const s = line.trim()
  if (!s || s.startsWith('#')) continue
  const segs = parseFix(s)
  fixes.set(segText(segs), segs)
}

kuromoji.builder({ dicPath: DICT }).build((err, tokenizer) => {
  if (err) throw err
  const out = {}
  const unsure = []
  for (const text of [...texts].sort()) {
    if (fixes.has(text)) { out[text] = fixes.get(text); continue }
    const segs = []
    for (const tok of tokenizer.tokenize(text)) {
      const a = tok.reading && tok.reading !== '*' ? align(tok.surface_form, tok.reading) : KANJI.test(tok.surface_form) ? null : [[tok.surface_form]]
      if (!a) { unsure.push(`${text}  ← ${tok.surface_form}`); segs.push([tok.surface_form]); continue }
      segs.push(...a.map(fixToken))
    }
    out[text] = merge(segs)
  }
  writeFileSync('src/lib/furigana/n5-vocabulary.json', JSON.stringify(out) + '\n')
  console.log(`${Object.keys(out).length} texts (${fixes.size} fixed by hand), ${unsure.length} unsure`)
  for (const u of unsure) console.log('UNSURE', u)
})

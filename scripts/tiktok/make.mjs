#!/usr/bin/env node
// Gakuzen TikTok video maker.
//
//   node scripts/tiktok/make.mjs                 every video in videos.json, Nepali + English
//   node scripts/tiktok/make.mjs 01 04 --lang ne  only videos whose id starts with 01 or 04, Nepali only
//   options: --out <dir> (default scripts/tiktok/out)  --no-narration (preview without Nepali/English voice)
//            --plan (print each scene's start and length, no video)
//
// Each video comes out as out/<id>/<id>_<lang>.mp4 (1080x1920, 30 fps, H.264 + AAC)
// plus cover_<lang>.jpg and caption_<lang>.txt, ready to upload.
// Scenes are drawn as an HTML page in Chromium (Playwright), one frame at a time,
// timed to the voices; audio.py makes the voices, music and sound effects.
import { createRequire } from 'node:module'
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const { chromium } = createRequire(import.meta.url)('playwright')
const W = 1080, H = 1920, FPS = 30

// ---------- arguments ----------
const argv = process.argv.slice(2)
const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 ? argv.splice(i, 2)[1] : dflt }
const LANGS = opt('--lang', 'en').split(',')  // Nepali needs the Azure key: --lang ne or --lang ne,en
const OUT = path.resolve(opt('--out', path.join(HERE, 'out')))
const NO_NARR = argv.includes('--no-narration') ? (argv.splice(argv.indexOf('--no-narration'), 1), true) : false
const PLAN = argv.includes('--plan') ? (argv.splice(argv.indexOf('--plan'), 1), true) : false  // timings only, no render
// --script (with --plan): also print every voice line with its start time, to record voices elsewhere
const SCRIPT = argv.includes('--script') ? (argv.splice(argv.indexOf('--script'), 1), true) : false
// --voicescript (with --plan): write docs/marketing/voice-scripts/<id>.md (text to paste into
// ElevenLabs) + voiceover/<id>/script.json (expected line lengths, used by voiceover.py)
const VOICESCRIPT = argv.includes('--voicescript') ? (argv.splice(argv.indexOf('--voicescript'), 1), true) : false
const ONLY = argv.filter((a) => !a.startsWith('--'))

const spec = JSON.parse(fs.readFileSync(path.join(HERE, 'videos.json'), 'utf8'))
const videos = spec.videos.filter((v) => !ONLY.length || ONLY.some((p) => v.id.startsWith(p)))
if (!videos.length) { console.error('no matching videos'); process.exit(1) }

const JP = /[\u3040-\u30ff\u3400-\u9fff\uff01-\uff5e]/
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// Which voice reads each narration language. Nepali: Microsoft Azure by default;
// GAKUZEN_NE_VOICE=piper uses the offline voice (poor pronunciation, previews only).
const ENGINE = { ne: process.env.GAKUZEN_NE_VOICE || 'azure', en: 'piper', ja: 'openjtalk' }
// あ on its own uses the owner's chosen recording (sounds/ja_a.wav); same pattern as audio.py.
const FIXED_JA = /^[あア][ー〜。、！!？?\s]*$/
const key = (lang, text) => crypto.createHash('sha1').update(lang + '|' + (lang === 'ja' && FIXED_JA.test(text.trim()) ? 'fixed-a1' : ENGINE[lang]) + '|' + text).digest('hex').slice(0, 14)

// ---------- voices ----------
// What the narrator says for a text: its spoken override, else the text itself.
// Japanese characters can't be read by the Nepali/English voices, so those lines
// need a "say" override in videos.json; without one they're shown but not read.
function spoken(lang, text, say) {
  const s = (say?.[lang] ?? text?.[lang])?.replace(/\[\[|\]\]/g, '')
  if (!s) return null
  // Owner rule: every video has a voice all the way through. A line the narrator
  // can't read (Japanese characters) must get a "say" with how to read it.
  if (lang !== 'ja' && JP.test(s.replace(MARK, ''))) throw new Error(`voice rule: the narrator can't read "${s}". Add a "say" (${lang}) for it in videos.json, with Japanese words in {{ }}.`)
  return s
}
// Owner rule: Japanese words are never read with an English accent. In a narrator
// line, {{みず}} is spoken by the Japanese voice; {{かんじ|kanji}} is spoken in
// Japanese but shown as "kanji" in the subtitles.
const MARK = /\{\{(.+?)(?:\|(.+?))?\}\}/g
function segments(lang, s) {
  // A Japanese version: the whole line is read by the Japanese voice ({{かな|漢字}} → かな).
  if (lang === 'ja') return [{ lang: 'ja', text: s.replace(MARK, (_, r) => r).trim(), pause: 0 }]
  const out = []
  let pause = 0
  for (const part of s.split(/(\{\{.+?\}\})/)) {
    if (!part) continue
    const m = part.match(/^\{\{(.+?)(?:\|(.+?))?\}\}$/)
    if (m) { out.push({ lang: 'ja', text: m[1], pause }); pause = 0; continue }
    const t = part.trim()
    if (/[A-Za-z0-9\u0900-\u097f]/.test(t)) { out.push({ lang, text: t, pause }); pause = 0 }
    else pause += /[.!?]/.test(t) ? 0.25 : /[,:;]/.test(t) ? 0.12 : 0  // punctuation alone: just a pause
  }
  return out
}
const shown = (s) => s.replace(MARK, (_, r, d) => d ?? r)  // the words as subtitles show them
// The end card: shared text, which a video can override (e.g. a "next episode" line).
const endOf = (video) => ({ ...spec.end, ...(video.end || {}) })
const SCREENS = path.join(HERE, 'screens')
// A phone shot's picture: "src" is one file, or one per language ({ "en": …, "ja": … }).
const srcOf = (sh, lang) => (typeof sh.src === 'object' ? sh.src[lang] ?? sh.src.en : sh.src)

// Owner rule (2026-12-25): no single Japanese vowel spoken on its own (あ い う え お,
// or を, which sounds like お). The voices can't say them well yet: speak a word
// that contains the sound instead (あさ, いぬ, コーヒーを…). Letters may still be shown.
const LONE_VOWEL = /^[あいうえおアイウエオをヲ][ー〜。、！!？?\s]*$/
const noLoneVowel = (video, t) => {
  if (LONE_VOWEL.test(t.trim())) throw new Error(`vowel rule: ${video.id} speaks "${t}" on its own. Say a word with that sound instead (e.g. あさ), or leave it unspoken.`)
}

function voiceLines(video, lang) {
  const lines = []
  const narr = (text, say) => {
    const s = spoken(lang, text, say)
    if (s && !NO_NARR) for (const g of segments(lang, s)) {
      if (g.lang === 'ja') noLoneVowel(video, g.text)
      lines.push({ key: key(g.lang, g.text), lang: g.lang, text: g.text, ...(g.lang === 'ja' ? {} : { engine: ENGINE[g.lang] }) })
    }
  }
  const ja = (s) => { if (s) { noLoneVowel(video, s); lines.push({ key: key('ja', s), lang: 'ja', text: s }) } }
  for (const sc of video.scenes) {
    if (sc.type === 'hook' || sc.type === 'text') narr(sc.text, sc.say)
    if (sc.type === 'fix') { narr(sc.title, sc.titleSay); ja(sc.wrong.say); narr(sc.why, sc.whySay); ja(sc.right.say); narr(sc.fix, sc.fixSay) }
    if (sc.type === 'phone') for (const sh of sc.shots) narr(sh.text, sh.say)
    if (sc.type === 'quiz') { narr(sc.prompt, sc.promptSay); ja(sc.say); narr(sc.explain, sc.explainSay) }
    if (sc.type === 'cards') {
      narr(sc.title, sc.titleSay)
      for (const it of sc.items) {
        if (it.label) narr(it.label, it.labelSay)
        ja(it.say); narr(it.mean, it.meanSay)
        if (it.reply) { ja(it.reply.say); narr(it.reply.mean, it.reply.meanSay) }
      }
    }
    if (sc.type === 'end') narr(null, endOf(video).say)
  }
  return lines
}

function makeVoices(lines, dir, lang) {
  if (!lines.length) return {}
  const f = path.join(dir, `lines_${lang}.json`)
  fs.writeFileSync(f, JSON.stringify(lines))
  const out = execFileSync('python3', [path.join(HERE, 'audio.py'), 'voices', f, path.join(OUT, '_voices')], { encoding: 'utf8' })
  return JSON.parse(out.trim().split('\n').pop())
}

// Own voice recording (voiceover/<id>/clips.json + the audio file): each narrator or Japanese
// line of the video, in order, plays the next clip instead of a computer voice. Made with
// e.g. ElevenLabs from docs/marketing/voice-scripts/<id>.md (one file; clips = its pause-split lines).
// A Japanese version keeps its own recording in voiceover/<id>.ja/.
const voDir = (video, lang) => path.join(HERE, 'voiceover', lang === 'en' ? video.id : `${video.id}.${lang}`)
function voiceover(video, lang) {
  const dir = voDir(video, lang)
  const cfg = path.join(dir, 'clips.json')
  if (!fs.existsSync(cfg)) return null
  const { file, clips } = JSON.parse(fs.readFileSync(cfg, 'utf8'))
  const out = path.join(OUT, '_voiceover', path.basename(dir))
  fs.mkdirSync(out, { recursive: true })
  return clips.map((c, i) => {
    const f = path.join(out, `${String(i + 1).padStart(2, '0')}.wav`)
    if (!fs.existsSync(f)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(c.from), '-to', String(c.to), '-i', path.join(dir, file),
      '-ar', '48000', '-ac', '1', '-af', 'afade=t=in:d=0.02,areverse,afade=t=in:d=0.04,areverse', f])
    return { file: f, dur: c.to - c.from, text: c.text }
  })
}

// The owner's voice workflow (rule, 2026-12-26): script first → owner makes ONE ElevenLabs
// file from the paste block → voiceover.py cuts it into lines → render.
// A line as pasted: capital first letter and a full stop for English, so the voice pauses after it
const pasteLine = (t) => {
  t = t.replace(/[“”]/g, '')
  if (!/[A-Za-z]/.test(t)) return t
  t = t.charAt(0).toUpperCase() + t.slice(1)
  return /[.!?。]$/.test(t) ? t : t + '.'
}
function writeVoiceScript(video, calls, T, lang = 'en') {
  const vdir = voDir(video, lang), name = path.basename(vdir)
  if (fs.existsSync(path.join(vdir, 'clips.json'))) {
    console.log(`  (voiceover/${name} already has the owner's recording; script not rewritten)`)
    return
  }
  const title = (video.series?.en ? `${video.series.en}: ${video.id}` : video.id) + (lang === 'ja' ? ' (Japanese version)' : '')
  const how = lang === 'ja'
    ? `Use a **Multilingual** model and one **Japanese** voice (a native Japanese speaker) for everything. Copy only
the lines inside the box and make ONE audio file; the empty lines give pauses, where the video tool cuts it.
Gakuzen is written がくぜん so it is said the right way.`
    : `Use a **Multilingual** model and one voice for everything. Copy only the lines inside the box and make
ONE audio file; the empty lines give pauses, where the video tool cuts it. Japanese words are in kana so
they are said the Japanese way. Listen that single Japanese words (e.g. め) sound Japanese.`
  const rows = calls.map((c, i) => {
    const max = (i + 1 < calls.length ? calls[i + 1].t : T) - c.t
    return `| ${String(i + 1).padStart(2, '0')} | ${c.t.toFixed(1)} s | ${max.toFixed(1)} s | ${pasteLine(c.text)} |`
  })
  const md = `# Voice script: \`${video.id}\`

${title}. About **${T.toFixed(1)} s**. Made with \`node scripts/tiktok/make.mjs ${video.id}${lang === 'en' ? '' : ' --lang ' + lang} --plan --voicescript\`.

## Paste this into ElevenLabs (text only)

${how}

\`\`\`
${calls.map((c) => pasteLine(c.text)).join('\n\n')}
\`\`\`

## Timing (for the video tool, do not paste)

Start = when the line plays in the video now; Max = room before the next line (scenes stretch if longer).

| Line | Start | Max | Text |
|---|---|---|---|
${rows.join('\n')}
`
  const docs = path.join(HERE, '..', '..', 'docs', 'marketing', 'voice-scripts')
  fs.mkdirSync(docs, { recursive: true })
  fs.writeFileSync(path.join(docs, `${name}.md`), md)
  fs.mkdirSync(vdir, { recursive: true })
  fs.writeFileSync(path.join(vdir, 'script.json'), JSON.stringify({ lines: calls.map((c) => ({ text: pasteLine(c.text), dur: +c.dur.toFixed(2) })) }, null, 1) + '\n')
  console.log(`  voice script → docs/marketing/voice-scripts/${name}.md (${calls.length} lines)`)
}

// ---------- timeline + page ----------
function build(video, lang, durs) {
  const tracks = []
  const events = []
  const vo = lang === 'en' || lang === 'ja' ? voiceover(video, lang) : null
  let voN = 0
  const calls = []  // one per voice line, in order: { t, text (kana for Japanese words), dur }
  const voNext = (t, text) => {
    const c = vo[voN++]
    if (!c) throw new Error(`voiceover: ${video.id} needs more clips than the ${vo.length} in voiceover/${video.id}/clips.json`)
    events.push({ t, kind: 'voice', file: c.file, lang: 'own', text: c.text, dur: c.dur, gain: 1 })
    return c.dur
  }
  const tr = (points, easing = 'cubic-bezier(.2,.8,.2,1)') => { tracks.push({ points, easing }); return `a${tracks.length - 1}` }
  const vis = (tIn, tOut, from = 'translateY(40px)', to = 'none') => {
    const p = [[tIn, `opacity:0;transform:${from}`], [tIn + 0.35, `opacity:1;transform:${to}`]]
    if (tOut != null) p.push([tOut - 0.25, `opacity:1;transform:${to}`], [tOut, `opacity:0;transform:${to}`])
    return tr(p)
  }
  const sfx = (t, name, gain = 1) => events.push({ t, kind: 'sfx', name, gain })
  const subs = []
  let voiced = 0
  const norm = (x) => String(x ?? '').toLowerCase().replace(/\[\[|\]\]/g, '').replace(/[^a-z0-9\u0900-\u097f\u3040-\u30ff\u3400-\u9fff]+/g, '')
  // say a narrator line at t; returns its length (a reading pause in preview).
  // Subtitles show the spoken words whenever they aren't already on screen.
  const narr = (t, text, say, sub = true) => {
    const s = spoken(lang, text, say)
    if (!s) return 0
    voiced++
    let d = 0
    if (NO_NARR) d = Math.min(3.5, 0.6 + shown(s).length * 0.055)
    else if (vo) d = voNext(t, s)
    else {
      calls.push({ t, text: s.replace(MARK, (_, r) => r).replace(/\s+([.,!?])/g, '$1'), dur: 0 })
      // English and Japanese pieces play one after another, with a short breath between
      segments(lang, s).forEach((g, i) => {
        if (i) d += 0.06 + g.pause
        const k = key(g.lang, g.text)
        events.push({ t: t + d, kind: 'voice', file: path.join(OUT, '_voices', `${k}.wav`), lang: g.lang, text: g.text, dur: durs[k] })
        d += durs[k]
      })
      calls[calls.length - 1].dur = d
    }
    if (sub && norm(shown(s)) !== norm(text?.[lang])) subs.push({ t, d, s: shown(s) })
    return d
  }
  const ja = (t, s) => {
    if (!s) return 0
    if (vo) return voNext(t, s)
    const k = key('ja', s)
    calls.push({ t, text: s, dur: durs[k] })
    events.push({ t, kind: 'voice', file: path.join(OUT, '_voices', `${k}.wav`), lang: 'ja', text: s, dur: durs[k] })
    return durs[k]
  }
  const L = (o) => esc(o?.[lang] ?? '')

  const scenes = []
  let t = 0
  for (const [si, sc] of video.scenes.entries()) {
    const t0 = t
    let html = '', dur = 0
    voiced = 0
    if (sc.type === 'hook') {
      // The first second decides whether people keep watching: everything is on
      // screen from frame 0, punches in with an impact, and teases the Japanese.
      sfx(t0, 'impact', 1)
      sfx(t0 + 0.05, 'whoosh', 0.5)
      const tease = sc.tease ?? []
      tease.forEach((_, i) => sfx(t0 + 0.12 + i * 0.12, 'pop', 0.7))
      const v = narr(t0 + 0.15, sc.text, sc.say, false)  // the hook card already shows the words
      dur = Math.max(2.6, 0.15 + v + 0.7)
      const hl = (str) => esc(str).replace(/\[\[(.+?)\]\]/g, (_, w) => `<mark class="${tr([[t0 + 0.3, 'transform:scale(1)'], [t0 + 0.45, 'transform:scale(1.1) rotate(-2deg)'], [t0 + 0.65, 'transform:scale(1)'], [t0 + 1.5, 'transform:scale(1)'], [t0 + 1.65, 'transform:scale(1.07) rotate(1deg)'], [t0 + 1.85, 'transform:scale(1)']], 'ease-out')}">${w}</mark>`)
      const teaseHtml = tease.length ? `<div class="tease">${tease.map((g, i) => {
        const chars = tease.reduce((a, x) => a + [...x].length, 0)  // all cards fit on one line
        const fs = Math.min(tease.length > 2 ? 170 : 230, Math.floor((780 - tease.length * 94) / chars))
        return `<div class="tg ${tr([[t0, `transform:scale(${i === 0 ? 1 : 0}) rotate(${i % 2 ? 6 : -6}deg)`], [t0 + 0.12 + i * 0.12, 'transform:scale(0) rotate(0)'], [t0 + 0.38 + i * 0.12, `transform:scale(1) rotate(${i % 2 ? 4 : -4}deg)`]], 'cubic-bezier(.2,1.6,.4,1)')} jp" style="font-size:${fs}px">${esc(g)}</div>`
      }).join('')}</div>` : ''
      html = `${teaseHtml}
        <div class="hook ${tr([[t0, 'transform:scale(1.1) rotate(-1.5deg)'], [t0 + 0.28, 'transform:scale(1) rotate(0)'], [t0 + 0.34, 'transform:translateX(-10px)'], [t0 + 0.4, 'transform:translateX(10px)'], [t0 + 0.46, 'transform:none']], 'cubic-bezier(.2,1.3,.4,1)')}">
          <div class="t">${hl(sc.text?.[lang] ?? '')}</div></div>
        ${sc.tag ? `<div class="tag ${tr([[t0, 'opacity:1;transform:scale(1)'], [t0 + 0.9, 'opacity:1;transform:scale(1)'], [t0 + 1.1, 'opacity:1;transform:scale(1.08)'], [t0 + 1.3, 'opacity:1;transform:scale(1)'], [t0 + 1.9, 'opacity:1;transform:scale(1)'], [t0 + 2.1, 'opacity:1;transform:scale(1.08)'], [t0 + 2.3, 'opacity:1;transform:scale(1)']])}">${L(sc.tag)}</div>` : ''}`
    }
    if (sc.type === 'quiz') {
      sfx(t0, 'pop')
      const vp = narr(t0 + 0.4, sc.prompt, sc.promptSay)
      const c = t0 + 0.4 + Math.max(vp, 0.8) + 0.3
      for (let i = 0; i < 3; i++) sfx(c + i, 'tick', 0.4)
      const r = c + 3
      // noReveal: a "comment your answer" quiz. The answer is not shown (pin it as a comment).
      sfx(r, sc.noReveal ? 'pop' : 'ding', 0.7)
      const vj = sc.noReveal ? 0 : ja(r + 0.4, sc.say)
      const te = sc.noReveal ? r + 0.25 : r + 0.4 + vj + 0.35
      const ve = narr(te, sc.explain, sc.explainSay)
      if (sc.noReveal && !ve) throw new Error('a noReveal quiz needs an explain line (e.g. "Comment your answer!")')
      dur = te - t0 + Math.max(ve, 1.6) + 0.8
      const four = sc.choices.length > 2
      const okCls = tr([[r, 'opacity:0;transform:scale(1.15)'], [r + 0.3, 'opacity:1;transform:scale(1)']])
      const dimCls = tr([[r, 'opacity:1'], [r + 0.3, 'opacity:.35']])
      const cfs = (ch) => Math.min(four ? 110 : 190, Math.floor(350 / [...ch.jp].length))
      const reveal = !sc.noReveal
      const choices = sc.choices.map((ch, i) => `<div class="choice ${four ? 'four' : ''} ${reveal && i !== sc.correct ? dimCls : ''}" style="font-size:${cfs(ch)}px">
          <span class="jp">${esc(ch.jp)}</span>${reveal && i === sc.correct ? `<div class="ok ${okCls}"><span class="jp">${esc(ch.jp)}</span><i>✓</i></div>` : ''}</div>`).join('')
      const ring = tr([[c, 'stroke-dashoffset:0'], [c + 3, 'stroke-dashoffset:597']], 'linear')
      const nums = [3, 2, 1].map((n, i) => `<div class="n ${tr([[c + i - 0.01, 'opacity:0;transform:scale(1.4)'], [c + i + 0.15, 'opacity:1;transform:scale(1)'], [c + i + 0.85, 'opacity:1;transform:scale(1)'], [c + i + 1, 'opacity:0;transform:scale(.8)']])}">${n}</div>`).join('')
      html = `<div class="pill">${L(sc.label)}</div>
        <div class="prompt">${L(sc.prompt)}</div>
        ${sc.big ? `<div class="bigbox"><div class="big jp" style="font-size:${Math.min([...sc.big].length <= 3 ? 150 : 64, Math.floor(740 / [...sc.big].length))}px">${esc(sc.big)}</div>${sc.bigKana ? `<div class="bigk jp">${esc(sc.bigKana)}</div>` : ''}</div>` : ''}
        <div class="choices ${four ? 'four' : ''}">${choices}</div>
        <div class="slot">
          <div class="count ${tr([[c - 0.3, 'opacity:0'], [c, 'opacity:1'], [r - 0.05, 'opacity:1'], [r + 0.2, 'opacity:0']])}">
            <svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="95" fill="#fff" stroke="#DCE3EF" stroke-width="10"/>
            <circle class="${ring}" cx="100" cy="100" r="95" fill="none" stroke="#C8102E" stroke-width="10" stroke-dasharray="597" stroke-linecap="round"/></svg>${nums}</div>
          <div class="explain ${vis(te - 0.1, null, 'translateY(30px)')}">${L(sc.explain)}</div>
        </div>`
    }
    if (sc.type === 'cards') {
      const vt = narr(t0 + 0.3, sc.title, sc.titleSay)
      // no title: the first card comes in straight away instead of after an empty pause
      let s = t0 + 0.3 + (sc.title ? Math.max(vt, 0.7) + 0.3 : 0)
      const n = sc.items.length
      const parts = []
      sc.items.forEach((it, i) => {
        const a = s
        sfx(a, 'pop', 0.8)
        const vl = it.label ? narr(a + 0.3, it.label, it.labelSay) : 0
        const vj = ja(a + 0.3 + (vl ? vl + 0.25 : 0), it.say) + (vl ? vl + 0.25 : 0)
        const tm = a + 0.3 + vj + 0.3
        const vm = narr(tm, it.mean, it.meanSay)
        let e = tm + Math.max(vm, 1.0) + 0.45
        let reply = ''
        if (it.reply) {
          const rr = e
          sfx(rr, 'pop', 0.6)
          const vr = ja(rr + 0.25, it.reply.say)
          const trm = rr + 0.25 + vr + 0.3
          const vrm = narr(trm, it.reply.mean, it.reply.meanSay)
          e = trm + Math.max(vrm, 1.0) + 0.5
          reply = `<div class="reply ${vis(rr, null, 'translateY(30px)')}"><div class="lab">${lang === 'ne' ? 'तपाईंको जवाफ' : 'You say'}</div>
            <div class="j jp" style="font-size:${Math.min(70, Math.floor(700 / [...it.reply.jp].length))}px">${esc(it.reply.jp)}</div>
            ${it.reply.kana ? `<div class="k jp">${esc(it.reply.kana)}</div>` : ''}<div class="m">${L(it.reply.mean)}</div></div>`
        }
        const len = [...it.jp].length
        if (sc.mode === 'one') {
          const last = i === n - 1
          parts.push(`<div class="one ${vis(a, last ? null : e, 'translateX(80px)', 'none')}">
            <div class="counter ${it.label ? 'lab' : ''}">${it.label ? L(it.label) : `${i + 1} / ${n}`}</div>
            <div class="j jp" style="font-size:${Math.min(220, Math.floor(760 / len))}px">${esc(it.jp)}</div>
            ${it.kana ? `<div class="k jp" style="font-size:${Math.min(48, Math.floor(780 / [...it.kana].length))}px">${esc(it.kana)}</div>` : ''}
            <div class="m ${vis(tm - 0.1, null, 'translateY(20px)')}">${L(it.mean)}</div>${reply}</div>`)
        } else {
          // short words keep the reading beside them; longer ones get it on its own line
          const inline = it.kana && len + [...it.kana].length <= 8
          const size = Math.min(n >= 5 ? 66 : 88, Math.floor((inline ? 560 : 720) / len))
          parts.push(`<div class="row ${vis(a, null, 'translateX(-60px)')}">
            <div class="j jp" style="font-size:${size}px">${esc(it.jp)}${inline ? ` <span class="k">${esc(it.kana)}</span>` : ''}</div>
            ${it.kana && !inline ? `<div class="kl jp">${esc(it.kana)}</div>` : ''}
            <div class="m ${vis(tm - 0.1, null, 'translateY(16px)')}">${L(it.mean)}</div></div>`)
        }
        s = e
      })
      dur = s - t0 + 0.6
      html = `<div class="title">${L(sc.title)}</div>
        ${sc.mode === 'one' ? `<div class="stack">${parts.join('')}</div>` : `<div class="list ${n >= 5 ? 'tight' : ''}">${parts.join('')}</div>`}`
    }
    if (sc.type === 'fix') {
      sfx(t0, 'pop', 0.8)
      const vt = narr(t0 + 0.2, sc.title, sc.titleSay)
      const w = t0 + 0.2 + Math.max(vt, 0.6) + 0.2
      const vw = ja(w + 0.3, sc.wrong.say)
      const x = w + 0.3 + vw + 0.25  // cross it out
      sfx(x, 'buzz', 0.6)
      const vy = narr(x + 0.45, sc.why, sc.whySay)
      const r = x + 0.45 + Math.max(vy, 1) + 0.35  // the right way
      sfx(r, 'ding', 0.6)
      const vr = ja(r + 0.3, sc.right.say)
      const f = r + 0.3 + vr + 0.25
      const vf = narr(f, sc.fix, sc.fixSay)
      dur = f - t0 + Math.max(vf, 1.2) + 0.8
      const card = (o, cls, mk) => {
        const len = [...o.jp].length
        return `<div class="j jp" style="font-size:${Math.min(80, Math.floor(700 / len))}px">${esc(o.jp)}</div>${o.kana ? `<div class="k jp" style="font-size:${Math.min(36, Math.floor(700 / [...o.kana].length))}px">${esc(o.kana)}</div>` : ''}<div class="mk ${cls}">${mk}</div>`
      }
      html = `<div class="pill">${L(sc.title)}</div>
        <div class="fx bad ${vis(w, null, 'translateX(-70px)')}">${card(sc.wrong, '', '✗')}
          <div class="strike ${tr([[x, 'transform:scaleX(0)'], [x + 0.3, 'transform:scaleX(1)']])}"></div></div>
        <div class="why bad ${vis(x + 0.35, null, 'translateY(20px)')}">${L(sc.why)}</div>
        <div class="fx good ${vis(r, null, 'translateX(70px)')}">${card(sc.right, 'g', '✓')}</div>
        <div class="why good ${vis(f - 0.1, null, 'translateY(20px)')}">${L(sc.fix)}</div>`
    }
    if (sc.type === 'phone') {
      // A phone showing real screens filmed from the live site (screens.mjs):
      // { src, scroll } scrolls a whole-page shot; { seq } plays a typed search;
      // { clip, from, to, skip } plays part of a recorded page tour.
      let s = t0 + 0.2
      const caps = [], imgs = []
      const W_SCREEN = 440, CSS_W = 390
      const ph = tr([[t0, 'transform:translateY(70px) rotate(-3deg)'], [t0 + 0.55, 'transform:none']], 'cubic-bezier(.2,1.2,.4,1)')
      sc.shots.forEach((sh, i) => {
        const a = s
        if (i > 0) sfx(a, 'whoosh', 0.35)
        const v = narr(a + 0.25, sh.text, sh.say)
        // { clip, from, to }: plays the recorded page tour (screens.mjs CLIPS) between two of its steps, in real time
        let clip = null
        if (sh.clip) {
          const dir = path.join(SCREENS, `clip_${sh.clip}`)
          const T = JSON.parse(fs.readFileSync(path.join(dir, 'times.json'), 'utf8'))
          const f0 = Math.round(((T[sh.from] ?? 0) + (sh.skip ?? 0)) * T.fps) + 1
          const f1 = Math.round((sh.to ? T[sh.to] : T._end) * T.fps)
          clip = { dir, fps: T.fps, f0, f1, len: (f1 - f0) / T.fps }
        }
        const e = a + Math.max(clip ? clip.len : sh.seq ? 3.6 : 3.0, 0.25 + v + 0.7)
        const last = i === sc.shots.length - 1
        caps.push(`<div class="${vis(a, last ? null : e, 'translateY(24px)', 'none')}">${L(sh.text)}</div>`)
        const showCls = i === 0 ? (last ? '' : tr([[0, 'opacity:1'], [e - 0.2, 'opacity:1'], [e, 'opacity:0']])) : tr([[a - 0.01, 'opacity:0'], [a + 0.3, 'opacity:1'], ...(last ? [] : [[e - 0.2, 'opacity:1'], [e, 'opacity:0']])])
        if (clip) {
          // the last frame holds if the voice runs longer than the clip
          const frames = []
          for (let f = clip.f0; f <= clip.f1; f++) {
            const ta = a + (f - clip.f0) / clip.fps, tb = f === clip.f1 ? null : a + (f + 1 - clip.f0) / clip.fps
            const pts = f === clip.f0 ? [[0, 'opacity:1']] : [[ta - 0.001, 'opacity:0'], [ta, 'opacity:1']]
            if (tb != null) pts.push([tb - 0.001, 'opacity:1'], [tb, 'opacity:0'])
            frames.push(`<img class="${tr(pts, 'linear')}" src="${pathToFileURL(path.join(clip.dir, String(f).padStart(4, '0') + '.jpg'))}">`)
          }
          imgs.push(`<div class="shot ${showCls}">${frames.join('')}</div>`)
        } else if (sh.seq) {
          const files = fs.readdirSync(SCREENS).filter((f) => f.startsWith(sh.seq + '_')).sort((p, q) => parseInt(p.split('_').pop()) - parseInt(q.split('_').pop()))
          const typeEnd = a + 0.4 + (e - a) * 0.4
          const frames = files.map((f, k) => {
            const ta = a + 0.4 + ((typeEnd - a - 0.4) * k) / Math.max(1, files.length - 1)
            const tb = k === files.length - 1 ? null : a + 0.4 + ((typeEnd - a - 0.4) * (k + 1)) / Math.max(1, files.length - 1)
            const pts = k === 0 ? [[0, 'opacity:1']] : [[ta - 0.001, 'opacity:0'], [ta, 'opacity:1']]
            if (tb != null) pts.push([tb - 0.001, 'opacity:1'], [tb, 'opacity:0'])
            return `<img class="${tr(pts, 'linear')}" src="${pathToFileURL(path.join(SCREENS, f))}">`
          }).join('')
          imgs.push(`<div class="shot ${showCls}">${frames}</div>`)
        } else {
          const px = (sh.scroll || 0) * (W_SCREEN / CSS_W)
          const mv = px ? tr([[a + 0.8, 'transform:translateY(0)'], [e - 0.3, `transform:translateY(-${px}px)`]], 'cubic-bezier(.45,0,.25,1)') : ''
          imgs.push(`<div class="shot ${showCls}"><img class="${mv}" src="${pathToFileURL(path.join(SCREENS, srcOf(sh, lang)))}"></div>`)
        }
        s = e
      })
      dur = s - t0 + 0.3
      html = `<div class="ph-wrap"><div class="ph-cap">${caps.join('')}</div>
        <div class="phone ${ph}"><div class="screen">${imgs.join('')}</div><div class="notch"></div></div></div>`
    }
    if (sc.type === 'text') {
      sfx(t0, 'pop')
      const v = narr(t0 + 0.3, sc.text, sc.say)
      dur = Math.max(2.2, 0.3 + v + 0.8)
      html = `<div class="say ${tr([[t0, 'transform:scale(.8)'], [t0 + 0.4, 'transform:scale(1)']], 'cubic-bezier(.2,1.5,.4,1)')}">${L(sc.text)}</div>`
    }
    if (sc.type === 'end') {
      const E = endOf(video)
      sfx(t0, 'chime')
      const v = narr(t0 + 0.4, null, E.say, false)  // the card shows the words
      const need = Math.max(video.short ? 1.8 : 3.2, 0.4 + v + (video.short ? 0.5 : 0.8))
      if (video.length) {
        // Exactly video.length seconds: the end card takes whatever time is left.
        const left = video.length - t0
        if (left < need - 1e-6 && PLAN) console.log(`  ! ${(t0 + need - video.length).toFixed(1)} s too long for ${video.length} s`)
        else if (left < need - 1e-6) throw new Error(`${video.id} is ${(t0 + need - video.length).toFixed(1)} s too long for ${video.length} s: shorten a scene`)
        dur = Math.max(left, need)
      } else dur = need
      html = `<div class="endcard ${tr([[t0, 'transform:translateY(60px)'], [t0 + 0.5, 'transform:none']])}">
        <div class="logo"><img src="${pathToFileURL(path.join(ROOT, 'public/brand/logo-full.png'))}"></div>
        <div class="et">${L(E.text)}</div><div class="es">${L(E.sub)} <span>↑</span></div>
        ${E.next ? `<div class="next ${vis(t0 + 0.9, null, 'translateY(20px)')}">${L(E.next)}</div>` : ''}</div>`
      if (!voiced && !NO_NARR) throw new Error(`voice rule: ${video.id} end card has no English voice`)
      scenes.push({ t0, dur, html, end: true })
      t += dur
      continue
    }
    if (!voiced && !NO_NARR) throw new Error(`voice rule: ${video.id} scene ${si + 1} (${sc.type}) has no English voice. Add narration.`)
    scenes.push({ t0, dur, html })
    t += dur
  }
  const T = Math.ceil(t * FPS - 1e-6) / FPS

  // Subtitles: spoken words split into short lines, timed across each voice line.
  const subHtml = subs.map(({ t: st, d, s: words }) => {
    const chunks = []
    for (const w of words.split(/\s+/)) {
      const c = chunks[chunks.length - 1]
      if (c && (c + ' ' + w).length <= 34) chunks[chunks.length - 1] = c + ' ' + w
      else chunks.push(w)
    }
    const total = chunks.reduce((n, c) => n + c.length, 0)
    let a = st
    return chunks.map((c) => {  // spelled-out words read back as normal text
      const b = a + (d * c.length) / total
      c = c.replace(/\bJ L P T\b/g, 'JLPT').replace(/\bN (one|two|three|four|five)\b/gi, (_, n) => 'N' + (['one', 'two', 'three', 'four', 'five'].indexOf(n.toLowerCase()) + 1)).replace(/\bGakuzen dot com\b/gi, 'gakuzen.com').replace(/ dot com\b/gi, '.com')
      const el = `<div class="sub ${tr([[a - 0.001, 'opacity:0'], [a, 'opacity:1'], [b + 0.08, 'opacity:1'], [b + 0.081, 'opacity:0']], 'linear')}"><span>${esc(c)}</span></div>`
      a = b
      return el
    }).join('')
  }).join('')

  // Scene containers fade in/out; the last scene stays to the end.
  const body = scenes.map((s, i) => {
    const last = i === scenes.length - 1
    const cls = i === 0
      ? tr([[0, 'opacity:1;transform:none'], [s.dur - 0.25, 'opacity:1;transform:none'], [s.dur, 'opacity:0;transform:none']])
      : vis(s.t0, last ? null : s.t0 + s.dur, s.end ? 'none' : 'scale(.97)', 'none')
    return s.end ? `<div class="endbg ${cls}">${s.html}</div>` : `<div class="scene ${cls}">${s.html}</div>`
  }).join('\n')

  const blob = (x, y, size, color, dx, dy) => `<div class="blob ${tr([[0, `transform:translate(0,0)`], [T, `transform:translate(${dx}px,${dy}px)`]], 'ease-in-out')}" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${color}"></div>`
  const css = tracks.map(({ points, easing }, i) => {
    const pts = [...points].sort((a, b) => a[0] - b[0])
    const frames = [[0, pts[0][1]], ...pts.map(([tt, c]) => [Math.min(100, Math.max(0, (tt / T) * 100)), c]), [100, pts[pts.length - 1][1]]]
    return `@keyframes a${i}{${frames.map(([p, c]) => `${p.toFixed(4)}%{${c}}`).join('')}}.a${i}{animation:a${i} ${T}s ${easing} 0s both}`
  }).join('\n')

  const font = (f) => pathToFileURL(path.join(ROOT, 'public/fonts/pdf', f)).href
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
${lang === 'ja' ? 'body{word-break:auto-phrase;line-break:strict}' : ''}
@font-face{font-family:GzNe;src:url(${font('Mukta-Regular.ttf')});font-weight:400}
@font-face{font-family:GzNe;src:url(${font('Mukta-Bold.ttf')});font-weight:700}
@font-face{font-family:GzJP;src:url(${font('NotoSansJP-Regular.ttf')})}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;overflow:hidden;font-family:GzNe,GzJP,sans-serif;color:#18212F}
.jp{font-family:GzJP,GzNe,sans-serif}
.bg{position:absolute;inset:0;background:linear-gradient(165deg,#F3F6FB 0%,#E4ECFF 55%,#FFF1DE 100%);overflow:hidden}
.blob{position:absolute;border-radius:50%;filter:blur(70px);opacity:.5}
/* centred, and below TikTok's top tabs (owner, 2026-12-26) */
.header{position:absolute;left:0;right:0;top:218px;display:flex;align-items:center;justify-content:center;gap:16px}
.header img{height:72px}.header b{font-size:42px;color:#00224D}.header span{font-family:GzJP;font-size:34px;color:#00224D;opacity:.75}
.scene{position:absolute;left:130px;top:306px;width:820px;height:1150px;display:flex;flex-direction:column;justify-content:center;gap:34px}
.hook{background:#00224D;border-radius:52px;padding:70px 50px;text-align:center;box-shadow:0 34px 70px rgba(0,34,77,.32);border-bottom:16px solid #C8102E}
.hook .t{color:#fff;font-size:100px;line-height:1.18;font-weight:700}
.hook mark{display:inline-block;color:#00224D;background:#F5A524;padding:0 14px;margin:6px 0;border-radius:14px;line-height:1.15}
.tease{display:flex;justify-content:center;gap:26px}
.tg{white-space:nowrap;background:#fff;border-radius:40px;padding:10px 34px;line-height:1.2;box-shadow:0 18px 40px rgba(24,33,47,.16);border:6px solid #DCE3EF;color:#18212F}
.tag{align-self:center;background:#C8102E;color:#fff;font-size:52px;font-weight:700;padding:14px 44px;border-radius:999px;box-shadow:0 14px 30px rgba(200,16,46,.3)}
.pill{align-self:center;background:#C8102E;color:#fff;font-size:42px;font-weight:700;padding:10px 38px;border-radius:999px}
.prompt{font-size:76px;font-weight:700;text-align:center;line-height:1.2;color:#00224D}
.bigbox{background:#fff;border-radius:36px;padding:30px 20px;box-shadow:0 14px 30px rgba(24,33,47,.10);text-align:center}
.big{font-size:64px}.bigk{font-size:38px;color:#2F5BD3;margin-top:6px}
.choices{display:grid;grid-template-columns:1fr 1fr;gap:28px}
.choice{position:relative;height:300px;background:#fff;border-radius:40px;border:6px solid #DCE3EF;display:flex;align-items:center;justify-content:center;font-size:190px;box-shadow:0 14px 30px rgba(24,33,47,.10);overflow:hidden}
.choice.four{height:170px;font-size:110px}
.ok{position:absolute;inset:-6px;background:#1F9D55;color:#fff;display:flex;align-items:center;justify-content:center;border-radius:40px}
.ok i{position:absolute;right:22px;top:12px;font-style:normal;font-size:60px;font-family:GzNe}
.slot{position:relative;height:250px;flex-shrink:0}
.count{position:absolute;left:50%;top:10px;width:210px;height:210px;margin-left:-105px}
.count svg{position:absolute;inset:0;transform:rotate(-90deg)}
.count .n{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:120px;font-weight:700;color:#C8102E}
.explain{position:absolute;inset:0;background:#FFF6DC;border:5px solid #F5A524;border-radius:34px;padding:24px 34px;font-size:50px;line-height:1.3;display:flex;align-items:center;justify-content:center;text-align:center}
.title{font-size:70px;font-weight:700;text-align:center;color:#00224D}
.list{display:flex;flex-direction:column;gap:24px}.list.tight{gap:18px}
.row{background:#fff;border-radius:32px;padding:20px 34px;border-left:16px solid #2F5BD3;box-shadow:0 12px 26px rgba(24,33,47,.09)}
.row .j{line-height:1.25}.row .k{font-size:34px;color:#2F5BD3;margin-left:8px}
.row .kl{font-size:34px;color:#2F5BD3;line-height:1.2}
.row .m{font-size:46px;line-height:1.25;margin-top:2px}
.stack{position:relative;height:880px}
.one{position:absolute;left:0;right:0;top:0;bottom:0;justify-content:center;background:#fff;border-radius:48px;padding:40px 40px 50px;text-align:center;box-shadow:0 24px 50px rgba(24,33,47,.12);display:flex;flex-direction:column;align-items:center;gap:14px;border-top:16px solid #2F5BD3}
.one .counter{font-size:36px;color:#6B7A93;font-weight:700}
.one .j{line-height:1.15}.one .k{color:#2F5BD3}
.one .m{font-size:62px;font-weight:700;line-height:1.25;color:#00224D}
.reply{margin-top:16px;width:100%;background:#E7F6EE;border:5px solid #1F9D55;border-radius:32px;padding:20px 24px;display:flex;flex-direction:column;gap:6px;align-items:center}
.reply .lab{font-size:36px;color:#1F9D55;font-weight:700}.reply .k{font-size:36px}.reply .m{font-size:48px;font-weight:400;color:#18212F}
.say{background:#fff;border-radius:52px;padding:80px 56px;text-align:center;font-size:84px;font-weight:700;line-height:1.25;color:#00224D;box-shadow:0 24px 50px rgba(24,33,47,.12);border:8px solid #F5A524}
.endbg{position:absolute;inset:0;background:linear-gradient(170deg,#00224D 0%,#0B3A80 100%);display:flex;align-items:center;justify-content:center}
.endcard{display:flex;flex-direction:column;align-items:center;gap:44px;margin-top:-120px;width:820px}
.endcard .logo{background:#fff;border-radius:48px;padding:40px 60px}.endcard .logo img{width:560px;display:block}
.et{color:#fff;font-size:78px;font-weight:700;text-align:center;line-height:1.2}.es{color:#F5A524;font-size:60px;font-weight:700}
.next{background:rgba(255,255,255,.12);border:3px solid rgba(255,255,255,.35);color:#fff;font-size:44px;font-weight:700;padding:14px 36px;border-radius:999px}
.series{margin-left:14px;background:#00224D;color:#fff;font-size:26px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:10px 26px;border-radius:999px;border-bottom:5px solid #C8102E}
.sub{position:absolute;left:130px;width:820px;top:1468px;text-align:center}
.sub span{display:inline-block;background:rgba(0,34,77,.9);color:#fff;font-size:46px;font-weight:700;line-height:1.25;padding:10px 28px;border-radius:20px;box-shadow:0 10px 24px rgba(0,34,77,.25)}
.one .counter.lab{background:#00224D;color:#fff;border-radius:999px;padding:8px 30px;font-size:38px}
.fx{position:relative;background:#fff;border-radius:38px;padding:26px 30px;border:7px solid #C8102E;text-align:center;box-shadow:0 14px 30px rgba(24,33,47,.10)}
.fx.good{border-color:#1F9D55;background:#E7F6EE}
.fx .j{line-height:1.25}.fx .k{color:#2F5BD3;margin-top:4px}
.fx .mk{position:absolute;right:-16px;top:-26px;width:86px;height:86px;border-radius:50%;background:#C8102E;color:#fff;font-size:52px;font-family:GzNe;font-weight:700;display:flex;align-items:center;justify-content:center}
.fx .mk.g{background:#1F9D55}
.fx .strike{position:absolute;left:26px;right:26px;top:50%;height:9px;margin-top:-4px;background:#C8102E;border-radius:5px;transform-origin:left center}
.why{font-size:50px;font-weight:700;line-height:1.25;text-align:center;color:#C8102E}.why.good{color:#1F9D55}
.ph-wrap{display:flex;flex-direction:column;align-items:center;gap:22px}
.ph-cap{position:relative;height:136px;width:100%}
.ph-cap>div{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:56px;font-weight:700;line-height:1.18;color:#00224D}
.phone{position:relative;width:472px;height:984px;background:#0E1420;border-radius:64px;padding:16px;box-shadow:0 40px 80px rgba(0,34,77,.35),inset 0 0 0 3px #39424F}
.screen{position:relative;width:440px;height:952px;border-radius:48px;overflow:hidden;background:#F3F6FB}
.shot{position:absolute;inset:0}.shot img{position:absolute;left:0;top:0;width:440px}
.notch{position:absolute;left:50%;top:28px;width:120px;height:34px;margin-left:-60px;background:#0E1420;border-radius:20px}
${css}
</style></head><body>
<div class="bg">${blob(-160, 260, 620, '#9CC3FF', 120, 80)}${blob(620, 1080, 560, '#FFD27A', -120, -90)}${blob(80, 1500, 480, '#9FE3C5', 160, -60)}</div>
<div class="header"><img src="${pathToFileURL(path.join(ROOT, 'public/brand/logo-mark.png'))}"><b>Gakuzen</b><span>学善</span>${video.series ? `<div class="series">${L(video.series)}</div>` : ''}</div>
${body}
${subHtml}
</body></html>`
  if (vo && voN !== vo.length) throw new Error(`voiceover: ${video.id} used ${voN} of the ${vo.length} clips in voiceover/${video.id}/clips.json`)
  return { html, T, events, scenes, calls }
}

// ---------- render ----------
async function render(browser, html, T, file, coverAt, coverFile) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  const tmp = file.replace(/\.mp4$/, '.html')
  fs.writeFileSync(tmp, html)
  await page.goto(pathToFileURL(tmp).href)
  await page.evaluate(() => document.fonts.ready)
  // every picture loaded and decoded first (page tours have hundreds of frames)
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
  await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()))
  const seek = (ms) => page.evaluate((m) => document.getAnimations().forEach((a) => { a.currentTime = m }), ms)
  await seek(coverAt * 1000)
  await page.screenshot({ path: coverFile, type: 'jpeg', quality: 92 })
  const audio = file.replace(/\.mp4$/, '.wav')
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', file],
  { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))))
  const frames = Math.round(T * FPS)
  for (let f = 0; f < frames; f++) {
    await seek((f / FPS) * 1000)
    const buf = await page.screenshot({ type: 'jpeg', quality: 90 })
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r))
  }
  ff.stdin.end()
  await done
  await page.close()
  fs.rmSync(tmp)
}

// Real screens for phone scenes: film them from the live site if any are missing.
const needs = videos.flatMap((v) => v.scenes.filter((sc) => sc.type === 'phone').flatMap((sc) => sc.shots))
const missing = needs.some((sh) => !sh.clip && (sh.seq ? !fs.existsSync(path.join(SCREENS, `${sh.seq}_0.png`)) : LANGS.some((l) => !fs.existsSync(path.join(SCREENS, srcOf(sh, l))))))
if (missing) { console.log('• filming real screens from the live site'); await (await import('./screens.mjs')).capture() }
for (const name of new Set(needs.filter((sh) => sh.clip).map((sh) => sh.clip))) {
  if (!fs.existsSync(path.join(SCREENS, `clip_${name}`, 'times.json'))) { console.log(`• recording the ${name} page tour`); await (await import('./screens.mjs')).captureClip(name) }
}

const browser = await chromium.launch()
for (const v of videos) {
  for (const lang of LANGS) {
    const dir = path.join(OUT, v.id)
    fs.mkdirSync(dir, { recursive: true })
    console.log(`• ${v.id} [${lang}]`)
    const durs = makeVoices(voiceLines(v, lang), dir, lang)
    const { html, T, events, scenes, calls } = build(v, lang, durs)
    if (PLAN) {
      scenes.forEach((sc, i) => console.log(`  ${String(i + 1).padStart(2)}  ${v.scenes[i].type.padEnd(6)} ${sc.t0.toFixed(1).padStart(5)} s  +${sc.dur.toFixed(1)} s`))
      console.log(`  total ${T.toFixed(1)} s`)
      if (SCRIPT) events.filter((e) => e.kind === 'voice').sort((a, b) => a.t - b.t)
        .forEach((e) => console.log(`  ${e.t.toFixed(2).padStart(6)} s  ${e.lang === 'ja' ? 'JA' : e.lang === 'own' ? 'VO' : 'EN'}  ${e.dur.toFixed(2)} s  ${e.text}`))
      if (VOICESCRIPT && (lang === 'en' || lang === 'ja')) writeVoiceScript(v, calls, T, lang)
      fs.rmSync(path.join(dir, `lines_${lang}.json`), { force: true })
      continue
    }
    const file = path.join(dir, `${v.id}_${lang}.mp4`)
    fs.writeFileSync(file.replace(/\.mp4$/, '.json'), JSON.stringify({ duration: T, events, musicSeed: parseInt(v.id, 10) || 1 }))
    execFileSync('python3', [path.join(HERE, 'audio.py'), 'mix', file.replace(/\.mp4$/, '.json'), file.replace(/\.mp4$/, '.wav')])
    await render(browser, html, T, file, 1.2, path.join(dir, `cover_${lang}.jpg`))
    fs.writeFileSync(path.join(dir, `caption_${lang}.txt`), (v.caption?.[lang] ?? '') + '\n')
    for (const ext of ['.wav', '.json']) fs.rmSync(file.replace(/\.mp4$/, ext))
    fs.rmSync(path.join(dir, `lines_${lang}.json`), { force: true })
    console.log(`  ✓ ${path.relative(ROOT, file)} (${T.toFixed(1)} s)`)
  }
}
await browser.close()

#!/usr/bin/env node
// Gakuzen TikTok video maker.
//
//   node scripts/tiktok/make.mjs                 every video in videos.json, Nepali + English
//   node scripts/tiktok/make.mjs 01 04 --lang ne  only videos whose id starts with 01 or 04, Nepali only
//   options: --out <dir> (default scripts/tiktok/out)  --no-narration (preview without Nepali/English voice)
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
const ONLY = argv.filter((a) => !a.startsWith('--'))

const spec = JSON.parse(fs.readFileSync(path.join(HERE, 'videos.json'), 'utf8'))
const videos = spec.videos.filter((v) => !ONLY.length || ONLY.some((p) => v.id.startsWith(p)))
if (!videos.length) { console.error('no matching videos'); process.exit(1) }

const JP = /[\u3040-\u30ff\u3400-\u9fff\uff01-\uff5e]/
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// Which voice reads each narration language. Nepali: Microsoft Azure by default;
// GAKUZEN_NE_VOICE=piper uses the offline voice (poor pronunciation, previews only).
const ENGINE = { ne: process.env.GAKUZEN_NE_VOICE || 'azure', en: 'piper', ja: 'openjtalk' }
const key = (lang, text) => crypto.createHash('sha1').update(lang + '|' + ENGINE[lang] + '|' + text).digest('hex').slice(0, 14)

// ---------- voices ----------
// What the narrator says for a text: its spoken override, else the text itself.
// Japanese characters can't be read by the Nepali/English voices, so those lines
// need a "say" override in videos.json; without one they're shown but not read.
function spoken(lang, text, say) {
  const s = (say?.[lang] ?? text?.[lang])?.replace(/\[\[|\]\]/g, '')
  if (!s) return null
  if (JP.test(s)) { console.warn(`  ! not narrated (has Japanese, add a "say"): ${s}`); return null }
  return s
}

function voiceLines(video, lang) {
  const lines = []
  const narr = (text, say) => { const s = spoken(lang, text, say); if (s && !NO_NARR) lines.push({ key: key(lang, s), lang, text: s, engine: ENGINE[lang] }) }
  const ja = (s) => { if (s) lines.push({ key: key('ja', s), lang: 'ja', text: s }) }
  for (const sc of video.scenes) {
    if (sc.type === 'hook' || sc.type === 'text') narr(sc.text, sc.say)
    if (sc.type === 'quiz') { narr(sc.prompt, sc.promptSay); ja(sc.say); narr(sc.explain, sc.explainSay) }
    if (sc.type === 'cards') {
      narr(sc.title, sc.titleSay)
      for (const it of sc.items) {
        ja(it.say); narr(it.mean, it.meanSay)
        if (it.reply) { ja(it.reply.say); narr(it.reply.mean, it.reply.meanSay) }
      }
    }
    if (sc.type === 'end') narr(null, spec.end.say)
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

// ---------- timeline + page ----------
function build(video, lang, durs) {
  const tracks = []
  const events = []
  const tr = (points, easing = 'cubic-bezier(.2,.8,.2,1)') => { tracks.push({ points, easing }); return `a${tracks.length - 1}` }
  const vis = (tIn, tOut, from = 'translateY(40px)', to = 'none') => {
    const p = [[tIn, `opacity:0;transform:${from}`], [tIn + 0.35, `opacity:1;transform:${to}`]]
    if (tOut != null) p.push([tOut - 0.25, `opacity:1;transform:${to}`], [tOut, `opacity:0;transform:${to}`])
    return tr(p)
  }
  const sfx = (t, name, gain = 1) => events.push({ t, kind: 'sfx', name, gain })
  // say a narrator line at t; returns its length (0 if not narrated, a reading pause in preview)
  const narr = (t, text, say) => {
    const s = spoken(lang, text, say)
    if (!s) return 0
    if (NO_NARR) return Math.min(3.5, 0.6 + s.length * 0.055)
    const k = key(lang, s)
    events.push({ t, kind: 'voice', file: path.join(OUT, '_voices', `${k}.wav`) })
    return durs[k]
  }
  const ja = (t, s) => {
    if (!s) return 0
    const k = key('ja', s)
    events.push({ t, kind: 'voice', file: path.join(OUT, '_voices', `${k}.wav`) })
    return durs[k]
  }
  const L = (o) => esc(o?.[lang] ?? '')

  const scenes = []
  let t = 0
  for (const sc of video.scenes) {
    const t0 = t
    let html = '', dur = 0
    if (sc.type === 'hook') {
      // The first second decides whether people keep watching: everything is on
      // screen from frame 0, punches in with an impact, and teases the Japanese.
      sfx(t0, 'impact', 1)
      sfx(t0 + 0.05, 'whoosh', 0.5)
      const tease = sc.tease ?? []
      tease.forEach((_, i) => sfx(t0 + 0.12 + i * 0.12, 'pop', 0.7))
      const v = narr(t0 + 0.15, sc.text, sc.say)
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
      sfx(r, 'ding', 0.7)
      const vj = ja(r + 0.4, sc.say)
      const te = r + 0.4 + vj + 0.35
      const ve = narr(te, sc.explain, sc.explainSay)
      dur = te - t0 + Math.max(ve, 1.6) + 0.8
      const four = sc.choices.length > 2
      const okCls = tr([[r, 'opacity:0;transform:scale(1.15)'], [r + 0.3, 'opacity:1;transform:scale(1)']])
      const dimCls = tr([[r, 'opacity:1'], [r + 0.3, 'opacity:.35']])
      const choices = sc.choices.map((ch, i) => `<div class="choice ${four ? 'four' : ''} ${i === sc.correct ? '' : dimCls}">
          <span class="jp">${esc(ch.jp)}</span>${i === sc.correct ? `<div class="ok ${okCls}"><span class="jp">${esc(ch.jp)}</span><i>✓</i></div>` : ''}</div>`).join('')
      const ring = tr([[c, 'stroke-dashoffset:0'], [c + 3, 'stroke-dashoffset:597']], 'linear')
      const nums = [3, 2, 1].map((n, i) => `<div class="n ${tr([[c + i - 0.01, 'opacity:0;transform:scale(1.4)'], [c + i + 0.15, 'opacity:1;transform:scale(1)'], [c + i + 0.85, 'opacity:1;transform:scale(1)'], [c + i + 1, 'opacity:0;transform:scale(.8)']])}">${n}</div>`).join('')
      html = `<div class="pill">${L(sc.label)}</div>
        <div class="prompt">${L(sc.prompt)}</div>
        ${sc.big ? `<div class="bigbox"><div class="big jp" style="font-size:${Math.min(64, Math.floor(740 / [...sc.big].length))}px">${esc(sc.big)}</div>${sc.bigKana ? `<div class="bigk jp">${esc(sc.bigKana)}</div>` : ''}</div>` : ''}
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
      let s = t0 + 0.3 + Math.max(vt, 0.7) + 0.3
      const n = sc.items.length
      const parts = []
      sc.items.forEach((it, i) => {
        const a = s
        sfx(a, 'pop', 0.8)
        const vj = ja(a + 0.3, it.say)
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
            <div class="counter">${i + 1} / ${n}</div>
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
    if (sc.type === 'text') {
      sfx(t0, 'pop')
      const v = narr(t0 + 0.3, sc.text, sc.say)
      dur = Math.max(2.2, 0.3 + v + 0.8)
      html = `<div class="say ${tr([[t0, 'transform:scale(.8)'], [t0 + 0.4, 'transform:scale(1)']], 'cubic-bezier(.2,1.5,.4,1)')}">${L(sc.text)}</div>`
    }
    if (sc.type === 'end') {
      sfx(t0, 'chime')
      const v = narr(t0 + 0.5, null, spec.end.say)
      dur = Math.max(3.2, 0.5 + v + 1.2)
      html = `<div class="endcard ${tr([[t0, 'transform:translateY(60px)'], [t0 + 0.5, 'transform:none']])}">
        <div class="logo"><img src="${pathToFileURL(path.join(ROOT, 'public/brand/logo-full.png'))}"></div>
        <div class="et">${L(spec.end.text)}</div><div class="es">${L(spec.end.sub)} <span>↑</span></div></div>`
      scenes.push({ t0, dur, html, end: true })
      t += dur
      continue
    }
    scenes.push({ t0, dur, html })
    t += dur
  }
  const T = Math.ceil(t * FPS) / FPS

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
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:GzNe;src:url(${font('Mukta-Regular.ttf')});font-weight:400}
@font-face{font-family:GzNe;src:url(${font('Mukta-Bold.ttf')});font-weight:700}
@font-face{font-family:GzJP;src:url(${font('NotoSansJP-Regular.ttf')})}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;overflow:hidden;font-family:GzNe,GzJP,sans-serif;color:#18212F}
.jp{font-family:GzJP,GzNe,sans-serif}
.bg{position:absolute;inset:0;background:linear-gradient(165deg,#F3F6FB 0%,#E4ECFF 55%,#FFF1DE 100%);overflow:hidden}
.blob{position:absolute;border-radius:50%;filter:blur(70px);opacity:.5}
.header{position:absolute;left:70px;top:150px;display:flex;align-items:center;gap:16px}
.header img{height:80px}.header b{font-size:46px;color:#00224D}.header span{font-family:GzJP;font-size:38px;color:#00224D;opacity:.75}
.scene{position:absolute;left:70px;top:280px;width:840px;height:1190px;display:flex;flex-direction:column;justify-content:center;gap:34px}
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
.slot{position:relative;height:250px}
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
.stack{position:relative;height:900px}
.one{position:absolute;left:0;right:0;top:0;background:#fff;border-radius:48px;padding:40px 40px 50px;text-align:center;box-shadow:0 24px 50px rgba(24,33,47,.12);display:flex;flex-direction:column;align-items:center;gap:14px;border-top:16px solid #2F5BD3}
.one .counter{font-size:36px;color:#6B7A93;font-weight:700}
.one .j{line-height:1.15}.one .k{color:#2F5BD3}
.one .m{font-size:62px;font-weight:700;line-height:1.25;color:#00224D}
.reply{margin-top:16px;width:100%;background:#E7F6EE;border:5px solid #1F9D55;border-radius:32px;padding:20px 24px;display:flex;flex-direction:column;gap:6px;align-items:center}
.reply .lab{font-size:36px;color:#1F9D55;font-weight:700}.reply .k{font-size:36px}.reply .m{font-size:48px;font-weight:400;color:#18212F}
.say{background:#fff;border-radius:52px;padding:80px 56px;text-align:center;font-size:84px;font-weight:700;line-height:1.25;color:#00224D;box-shadow:0 24px 50px rgba(24,33,47,.12);border:8px solid #F5A524}
.endbg{position:absolute;inset:0;background:linear-gradient(170deg,#00224D 0%,#0B3A80 100%);display:flex;align-items:center;justify-content:center}
.endcard{display:flex;flex-direction:column;align-items:center;gap:44px;margin-top:-120px;width:840px;margin-right:140px;margin-left:100px}
.endcard .logo{background:#fff;border-radius:48px;padding:40px 60px}.endcard .logo img{width:560px;display:block}
.et{color:#fff;font-size:78px;font-weight:700;text-align:center}.es{color:#F5A524;font-size:60px;font-weight:700}
${css}
</style></head><body>
<div class="bg">${blob(-160, 260, 620, '#9CC3FF', 120, 80)}${blob(620, 1080, 560, '#FFD27A', -120, -90)}${blob(80, 1500, 480, '#9FE3C5', 160, -60)}</div>
<div class="header"><img src="${pathToFileURL(path.join(ROOT, 'public/brand/logo-mark.png'))}"><b>Gakuzen</b><span>学善</span></div>
${body}
</body></html>`
  return { html, T, events, scenes }
}

// ---------- render ----------
async function render(browser, html, T, file, coverAt, coverFile) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  const tmp = file.replace(/\.mp4$/, '.html')
  fs.writeFileSync(tmp, html)
  await page.goto(pathToFileURL(tmp).href)
  await page.evaluate(() => document.fonts.ready)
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

const browser = await chromium.launch()
for (const v of videos) {
  for (const lang of LANGS) {
    const dir = path.join(OUT, v.id)
    fs.mkdirSync(dir, { recursive: true })
    console.log(`• ${v.id} [${lang}]`)
    const durs = makeVoices(voiceLines(v, lang), dir, lang)
    const { html, T, events } = build(v, lang, durs)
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

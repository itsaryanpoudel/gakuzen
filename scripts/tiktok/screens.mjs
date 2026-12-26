#!/usr/bin/env node
// Films real Gakuzen screens for the "phone" scenes, fresh from the live site,
// so videos only ever show the real product (never mock-ups).
//
//   node scripts/tiktok/screens.mjs            (make.mjs runs it when a screen is missing)
//
// Saves iPhone-size PNGs in scripts/tiktok/screens/ (git-ignored):
//   <page>.png (first screen), <page>_full.png (whole page, for scrolling),
//   dict_<word>_<n>.png (a real dictionary search, typed one letter at a time).
//   clip_<name>/ (a recorded page tour: node scripts/tiktok/screens.mjs --clip about_tour).
// Only public pages: never log in, never create accounts or change data.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIR = path.join(HERE, 'screens')
const SITE = process.env.GAKUZEN_SITE || 'https://gakuzen.vercel.app'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

// Words typed into the dictionary (one sequence of frames each).
export const DICT_WORDS = ['eat', 'sumimasen', 'sayounara']
const PAGES = [['home', '/'], ['register', '/register'], ['about', '/about'], ['dictionary', '/dictionary']]

export async function capture() {
  fs.mkdirSync(DIR, { recursive: true })
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'en-US' })
  const page = await ctx.newPage()
  for (const [name, url] of PAGES) {
    await page.goto(SITE + url, { waitUntil: 'networkidle' })
    await page.waitForTimeout(2500)  // let entrance animations finish
    await page.screenshot({ path: path.join(DIR, `${name}.png`) })
    await page.screenshot({ path: path.join(DIR, `${name}_full.png`), fullPage: true })
    console.log(`  screen ${name}`)
  }
  for (const word of DICT_WORDS) {
    await page.goto(SITE + '/dictionary', { waitUntil: 'networkidle' })
    const box = page.locator('input[type=search], input[type=text], input:not([type])').first()
    await box.click()
    await page.screenshot({ path: path.join(DIR, `dict_${word}_0.png`) })
    for (let i = 1; i <= word.length; i++) {
      await page.keyboard.type(word[i - 1])
      await page.waitForTimeout(120)
      await page.screenshot({ path: path.join(DIR, `dict_${word}_${i}.png`) })
    }
    await page.waitForTimeout(2500)  // results
    await page.screenshot({ path: path.join(DIR, `dict_${word}_${word.length + 1}.png`) })
    console.log(`  dictionary search "${word}"`)
  }
  await browser.close()
}

// ---------- clips: real page recordings (for "clip" shots in phone scenes) ----------
// A clip is a choreographed visit to one public page, recorded as video and
// split into frames: screens/clip_<name>/0001.jpg … plus times.json, which says
// when each step (scroll target) started, in seconds from the clip start.
// Steps: [label, scrollY or null, hold seconds]. Scrolling is smooth, so the
// page's own scroll-in animations play exactly as a visitor sees them.
export const CLIPS = {
  about_tour: {
    url: '/about',
    steps: [
      ['hero', 0, 3.2],
      ['name', 880, 5.5],      // 学善 written stroke by stroke
      ['stats', 1500, 3.0],    // numbers count up
      ['zero', 2690, 3.4],     // Zero Course demo
      ['jlpt', 3270, 3.4],     // quiz demo
      ['fishing', 4885, 3.4],  // Kanji Fishing demo
      ['final', 9433, 3.0],    // bottom: "Your Japanese journey starts with one あ"
    ],
  },
}

async function smoothScroll(page, y, ms = 900) {
  await page.evaluate(([to, dur]) => new Promise((done) => {
    const from = scrollY, t0 = performance.now()
    const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
    const step = (now) => { const k = Math.min(1, (now - t0) / dur); scrollTo(0, from + (to - from) * ease(k)); k < 1 ? requestAnimationFrame(step) : done() }
    requestAnimationFrame(step)
  }), [y, ms])
}

export async function captureClip(name) {
  const def = CLIPS[name]
  const out = path.join(DIR, `clip_${name}`)
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch()
  // exactly the phone screen in the videos (440 × 952), one pixel per pixel: sharp.
  // (Chrome's screencast ignores the pixel ratio, so the viewport sets the size.)
  // Scroll targets in CLIPS are for this width.
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 440, height: 952 }, deviceScaleFactor: 1, locale: 'en-US' })
  const page = await ctx.newPage()
  await page.goto(SITE + def.url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  // Chrome's screencast gives ~60 frames a second with timestamps (screenshots manage ~6)
  const cdp = await ctx.newCDPSession(page)
  const frames = []
  cdp.on('Page.screencastFrame', async (f) => {
    frames.push({ t: f.metadata.timestamp, data: f.data })
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1000, maxHeight: 2000, everyNthFrame: 1 })
  await page.waitForTimeout(300)
  const now = () => page.evaluate(() => performance.timeOrigin + performance.now()).then((ms) => ms / 1000)
  const start = await now()
  const times = {}
  for (const [label, y, hold] of def.steps) {
    times[label] = (await now()) - start
    if (y != null) await smoothScroll(page, y)
    await page.waitForTimeout(hold * 1000)
  }
  times._end = (await now()) - start
  await cdp.send('Page.stopScreencast')
  await browser.close()
  // resample to a steady 30 fps: each output frame shows the latest screencast frame
  const FPS_OUT = 30
  let k = 0, n = 0
  for (let i = 0; i * (1 / FPS_OUT) <= times._end; i++) {
    const t = start + i / FPS_OUT
    while (k + 1 < frames.length && frames[k + 1].t <= t) k++
    fs.writeFileSync(path.join(out, `${String(++n).padStart(4, '0')}.jpg`), Buffer.from(frames[k].data, 'base64'))
  }
  fs.writeFileSync(path.join(out, 'times.json'), JSON.stringify({ fps: FPS_OUT, ...times }, null, 1))
  console.log(`  clip ${name}: ${n} frames from ${frames.length} screencast frames`, JSON.stringify(times))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const clip = process.argv.indexOf('--clip')
  if (clip > 0) await captureClip(process.argv[clip + 1])
  else await capture()
}

#!/usr/bin/env node
// Films real Gakuzen screens for the "phone" scenes, fresh from the live site,
// so videos only ever show the real product (never mock-ups).
//
//   node scripts/tiktok/screens.mjs            (make.mjs runs it when a screen is missing)
//
// Saves iPhone-size PNGs in scripts/tiktok/screens/ (git-ignored):
//   <page>.png (first screen), <page>_full.png (whole page, for scrolling),
//   dict_<word>_<n>.png (a real dictionary search, typed one letter at a time).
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await capture()

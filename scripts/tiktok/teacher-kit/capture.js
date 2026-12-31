const { chromium, devices } = require('playwright')
const { sign } = require('./mock-supabase.js')
const T = '00000000-0000-4000-8000-000000000001'
const exp = Math.floor(Date.now() / 1000) + 86400
const tok = sign({ sub: T, role: 'authenticated', aud: 'authenticated', email: 'teacher@example.test', exp })
const user = { id: T, aud: 'authenticated', role: 'authenticated', email: 'teacher@example.test', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' }
const val = 'base64-' + Buffer.from(JSON.stringify({ access_token: tok, refresh_token: 'r', token_type: 'bearer', expires_in: 86400, expires_at: exp, user })).toString('base64url')
const OUT = require('path').join(__dirname, '../screens/')
const C = '00000000-0000-4000-8000-0000000000c1', S = '00000000-0000-4000-8000-000000000101'
const shots = [
  ['teacher_classes', '/teacher/classes/' + C, 0, 330],
  ['teacher_online', '/teacher', 0, 480],
  ['teacher_numbers', '/teacher?days=7', 118, 0],
  ['teacher_student', '/teacher/students/' + S + '/quiz/' + process.env.SID, 0, 520],
  ['teacher_message', '/teacher/messages/00000000-0000-4000-8000-0000000000e1', 40, 0],
]
;(async () => {
  const b = await chromium.launch()
  for (const [name, url, y, extra] of shots) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 + extra }, deviceScaleFactor: 3, locale: 'en-US' })
    await ctx.addCookies([{ name: 'sb-localhost-auth-token', value: val, domain: 'localhost', path: '/' }, { name: 'lang', value: 'en', domain: 'localhost', path: '/' }])
    const p = await ctx.newPage()
    await p.goto('http://localhost:3456' + url, { waitUntil: 'networkidle' })
    await p.evaluate((y) => window.scrollTo(0, y), y)
    await p.waitForTimeout(3000)
    await p.screenshot({ path: OUT + name + '.png' })
    console.log(name, extra)
    await ctx.close()
  }
  await b.close()
})()

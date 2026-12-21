'use client'

// The Zero Course graduation certificate: drawn on a canvas (1200×1600,
// about 3× the size it is shown at, so it stays sharp on retina screens and
// when saved). The picture on the screen IS the saved picture.
//
// Art (docs/GAKUZEN_ART_BIBLE.md): washi paper with soft fibres and light
// from the top left, a navy and gold double frame with cloud corners, the
// Gakuzen logo, Gakuzen Sensei (the same vector art as the lessons) and a
// round-cornered vermilion 学善 hanko. No pixel art, nothing blocky.

import { useEffect, useRef, useState } from 'react'
import type { Lang } from '@/lib/i18n'
import { GakuzenSensei } from './gakuzen-sensei'

export interface CertTexts {
  title: string
  course: string
  line: string
  done: string
  date: string
  stars: string
  sensei: string
  save: string
  making: string
  saved: string
  help: string
  error: string
}

const W = 1200
const H = 1600
const INK = '#1f2433'
const NAVY = '#24315e'
const GOLD = '#c9962a'
const GOLD_LIGHT = '#ecc764'

/** Small seeded random, so every certificate has the same paper. */
function seeded(seed: number) {
  let s = seed
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = fail
    img.src = src
  })
}

/** Lines of at most maxW pixels (Japanese breaks anywhere, others at spaces). */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, cjk: boolean): string[] {
  const parts = cjk ? Array.from(text) : text.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const p of parts) {
    const next = cur ? (cjk ? cur + p : `${cur} ${p}`) : p
    // keep Japanese punctuation at the end of a line, never at the start
    if (ctx.measureText(next).width > maxW && cur && !(cjk && /^[、。)」・]$/.test(p))) {
      lines.push(cur)
      cur = p
    } else cur = next
  }
  if (cur) lines.push(cur)
  return lines
}

/** Text that shrinks until it fits maxW. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, size: number, family: string, maxW: number, weight = '') {
  let s = size
  do {
    ctx.font = `${weight} ${s}px ${family}`.trim()
    if (ctx.measureText(text).width <= maxW) break
    s -= 2
  } while (s > 24)
}

function paper(ctx: CanvasRenderingContext2D) {
  // base with light from the top left
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#fbf5e6')
  g.addColorStop(0.55, '#f5ecd6')
  g.addColorStop(1, '#ecdfc2')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W * 0.28, H * 0.2, 40, W * 0.28, H * 0.2, W * 0.9)
  glow.addColorStop(0, 'rgba(255,255,250,0.55)')
  glow.addColorStop(1, 'rgba(255,255,250,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  // washi fibres: soft curved strands
  const r = seeded(5150)
  ctx.lineCap = 'round'
  for (let i = 0; i < 340; i++) {
    const x = r() * W
    const y = r() * H
    const len = 18 + r() * 70
    const a = r() * Math.PI * 2
    ctx.strokeStyle = `rgba(${140 + r() * 40},${110 + r() * 30},${60 + r() * 30},${0.05 + r() * 0.09})`
    ctx.lineWidth = 0.8 + r() * 1.6
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + Math.cos(a + 0.6) * len * 0.6, y + Math.sin(a + 0.6) * len * 0.6, x + Math.cos(a) * len, y + Math.sin(a) * len)
    ctx.stroke()
  }
  // a few soft round flecks
  for (let i = 0; i < 70; i++) {
    const x = r() * W
    const y = r() * H
    const rad = 1.5 + r() * 4
    const f = ctx.createRadialGradient(x, y, 0, x, y, rad)
    f.addColorStop(0, `rgba(170,135,80,${0.12 + r() * 0.12})`)
    f.addColorStop(1, 'rgba(170,135,80,0)')
    ctx.fillStyle = f
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
  }
  // darker, soft edges
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.78)
  v.addColorStop(0, 'rgba(120,90,40,0)')
  v.addColorStop(1, 'rgba(120,90,40,0.16)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, W, H)
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function frame(ctx: CanvasRenderingContext2D) {
  ctx.save()
  ctx.shadowColor = 'rgba(40,30,10,0.18)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetX = 2
  ctx.shadowOffsetY = 3
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 10
  roundRect(ctx, 52, 52, W - 104, H - 104, 30)
  ctx.stroke()
  ctx.restore()
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 3
  roundRect(ctx, 76, 76, W - 152, H - 152, 20)
  ctx.stroke()
  // cloud corners (three gold arcs in each corner)
  const corners: [number, number, number][] = [
    [76, 76, 0],
    [W - 76, 76, Math.PI / 2],
    [W - 76, H - 76, Math.PI],
    [76, H - 76, -Math.PI / 2],
  ]
  for (const [cx, cy, rot] of corners) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rot)
    const gg = ctx.createLinearGradient(0, 0, 90, 90)
    gg.addColorStop(0, GOLD_LIGHT)
    gg.addColorStop(1, GOLD)
    ctx.strokeStyle = gg
    ctx.lineCap = 'round'
    for (const [r, w] of [
      [30, 6],
      [50, 4],
      [68, 2.5],
    ] as const) {
      ctx.lineWidth = w
      ctx.beginPath()
      ctx.arc(14, 14, r, 0, Math.PI / 2)
      ctx.stroke()
    }
    ctx.fillStyle = GOLD
    ctx.beginPath()
    ctx.arc(14, 14, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

function divider(ctx: CanvasRenderingContext2D, y: number) {
  const g = ctx.createLinearGradient(330, 0, 870, 0)
  g.addColorStop(0, 'rgba(201,150,42,0)')
  g.addColorStop(0.5, GOLD)
  g.addColorStop(1, 'rgba(201,150,42,0)')
  ctx.strokeStyle = g
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(330, y)
  ctx.lineTo(870, y)
  ctx.stroke()
  ctx.fillStyle = GOLD
  ctx.beginPath()
  ctx.moveTo(W / 2, y - 11)
  ctx.lineTo(W / 2 + 11, y)
  ctx.lineTo(W / 2, y + 11)
  ctx.lineTo(W / 2 - 11, y)
  ctx.closePath()
  ctx.fill()
}

/** Round-cornered vermilion seal with 学善 in white, slightly turned. */
function hanko(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, mincho: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.08)
  // ink edge that is a little uneven (smooth wobble, like a real stamp)
  const half = size / 2
  ctx.beginPath()
  const steps = 120
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2
    // superellipse = rounded square
    const c = Math.cos(t)
    const s = Math.sin(t)
    const k = 0.18
    const px = Math.sign(c) * Math.pow(Math.abs(c), k * 2) * half
    const py = Math.sign(s) * Math.pow(Math.abs(s), k * 2) * half
    const wob = 1 + Math.sin(t * 7) * 0.008 + Math.sin(t * 13 + 1) * 0.006
    if (i === 0) ctx.moveTo(px * wob, py * wob)
    else ctx.lineTo(px * wob, py * wob)
  }
  ctx.closePath()
  const g = ctx.createLinearGradient(-half, -half, half, half)
  g.addColorStop(0, '#d9483d')
  g.addColorStop(1, '#b22a22')
  ctx.fillStyle = g
  ctx.globalAlpha = 0.92
  ctx.fill()
  // inner line
  ctx.globalAlpha = 1
  ctx.strokeStyle = 'rgba(255,240,235,0.9)'
  ctx.lineWidth = 4
  roundRect(ctx, -half + 14, -half + 14, size - 28, size - 28, 20)
  ctx.stroke()
  ctx.fillStyle = '#fff6f2'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 ${size * 0.36}px ${mincho}`
  ctx.fillText('学', 0, -size * 0.19)
  ctx.fillText('善', 0, size * 0.2)
  ctx.restore()
}

async function draw(
  canvas: HTMLCanvasElement,
  o: { name: string; lang: Lang; texts: CertTexts; heading: string; body: string; senseiSvg: string | null },
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  const { texts, lang } = o
  const cjk = lang === 'ja'
  const mincho = `${o.heading}, 'Hiragino Mincho ProN', 'Yu Mincho', serif`
  const body = `${o.body}, system-ui, sans-serif`
  paper(ctx)
  frame(ctx)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  const [logo, sensei] = await Promise.all([
    loadImage('/brand/logo-full.png').catch(() => null),
    o.senseiSvg ? loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(o.senseiSvg)}`).catch(() => null) : null,
  ])
  if (logo) {
    const lw = 270
    ctx.drawImage(logo, (W - lw) / 2, 118, lw, (lw * logo.height) / logo.width)
  }

  ctx.fillStyle = INK
  fitFont(ctx, texts.title, 82, mincho, 920, '700')
  ctx.fillText(texts.title, W / 2, 445)
  ctx.fillStyle = NAVY
  fitFont(ctx, texts.course, 40, mincho, 900)
  ctx.fillText(texts.course, W / 2, 505)
  divider(ctx, 552)

  ctx.fillStyle = 'rgba(31,36,51,0.7)'
  ctx.font = `32px ${body}`
  ctx.fillText(texts.line, W / 2, 630)

  // the name, gold underline
  ctx.fillStyle = INK
  fitFont(ctx, o.name, 100, mincho, 900, '700')
  ctx.fillText(o.name, W / 2, 750)
  const ug = ctx.createLinearGradient(260, 0, 940, 0)
  ug.addColorStop(0, 'rgba(201,150,42,0)')
  ug.addColorStop(0.15, GOLD)
  ug.addColorStop(0.85, GOLD)
  ug.addColorStop(1, 'rgba(201,150,42,0)')
  ctx.strokeStyle = ug
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(260, 782)
  ctx.lineTo(940, 782)
  ctx.stroke()

  ctx.fillStyle = 'rgba(31,36,51,0.82)'
  ctx.font = `34px ${body}`
  const lines = wrap(ctx, texts.done, 880, cjk).slice(0, 5)
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 860 + i * 54))

  // date and stars
  const y0 = 860 + lines.length * 54 + 50
  ctx.fillStyle = NAVY
  ctx.font = `600 34px ${body}`
  ctx.fillText(texts.date, W / 2, y0)
  ctx.font = `34px ${body}`
  ctx.fillText(texts.stars, W / 2, y0 + 56)

  // Gakuzen Sensei with his "signature"
  if (sensei) ctx.drawImage(sensei, 110, 1100, 340, 340)
  ctx.strokeStyle = 'rgba(31,36,51,0.45)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(130, 1452)
  ctx.lineTo(450, 1452)
  ctx.stroke()
  ctx.fillStyle = INK
  ctx.font = `600 30px ${mincho}`
  ctx.fillText(texts.sensei, 290, 1494)

  hanko(ctx, 930, 1300, 200, mincho)
}

function senseiMarkup(holder: HTMLElement | null): string | null {
  const svg = holder?.querySelector('svg')
  if (!svg) return null
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', '680')
  copy.setAttribute('height', '680')
  return new XMLSerializer().serializeToString(copy)
}

export function ZeroCertificate({ name, lang, texts }: { name: string; lang: Lang; texts: CertTexts }) {
  const holder = useRef<HTMLDivElement>(null)
  const fontProbe = useRef<HTMLSpanElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [state, setState] = useState<'making' | 'ready' | 'error'>('making')
  const [note, setNote] = useState('')

  useEffect(() => {
    let gone = false
    let made: string | null = null
    ;(async () => {
      try {
        if (document.fonts?.ready) await document.fonts.ready
        const heading = fontProbe.current ? getComputedStyle(fontProbe.current).fontFamily : 'serif'
        const bodyFont = getComputedStyle(document.body).fontFamily
        // make sure the heading font has the glyphs we need before drawing
        await document.fonts?.load(`700 80px ${heading}`, `${texts.title}${name}学善`).catch(() => undefined)
        const canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        await draw(canvas, { name, lang, texts, heading, body: bodyFont, senseiSvg: senseiMarkup(holder.current) })
        const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
        if (!blob) throw new Error('no picture')
        if (gone) return
        made = URL.createObjectURL(blob)
        setUrl(made)
        setFile(new File([blob], 'gakuzen-certificate.png', { type: 'image/png' }))
        setState('ready')
      } catch {
        if (!gone) setState('error')
      }
    })()
    return () => {
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [name, lang, texts])

  async function save() {
    if (!file || !url) return
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
    if (nav.canShare?.({ files: [file] }) && nav.share) {
      try {
        await nav.share({ files: [file], title: texts.title })
        return
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return
      }
    }
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setNote(texts.saved)
  }

  return (
    <div className="mt-4">
      {/* the sensei is copied from here into the picture */}
      <div ref={holder} className="hidden" aria-hidden>
        <GakuzenSensei pose="cheer" size={340} still />
      </div>
      <span ref={fontProbe} className="pointer-events-none absolute -left-[9999px] font-heading" aria-hidden>
        学
      </span>

      <div className="overflow-hidden rounded-xl bg-[#f5ecd6] shadow-md ring-1 ring-sand" style={{ aspectRatio: `${W} / ${H}` }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`${texts.title}: ${name}`} className="h-full w-full" data-testid="zero-cert-img" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-ink/55" data-testid="zero-cert-wait">
            {state === 'error' ? texts.error : texts.making}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={save}
        disabled={state !== 'ready'}
        className="mt-4 w-full rounded-2xl bg-[#c8372d] py-3.5 font-heading text-lg text-white shadow-sm transition active:scale-[0.97] disabled:opacity-50"
        data-testid="zero-cert-save"
      >
        {texts.save}
      </button>
      <p className="mt-2 text-xs text-ink/55">{note || texts.help}</p>
    </div>
  )
}

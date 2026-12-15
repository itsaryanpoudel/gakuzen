// Painted ground art (see docs/GAKUZEN_ART_BIBLE.md). Drawn once at start-up
// at 2× size and shown at 1×, so it stays sharp on retina screens.
//
// The collision tilemap is not changed: it stays invisible and a separate
// *visual* tilemap shows these tiles. Each ground tile picks a version by
// which sides touch air (rounded corners, grass caps, lit and shaded edges),
// and air above or below the ground gets small tufts (grass, flowers, snow,
// moss, roots, icicles) so the ground never looks like a grid of boxes.

import type Phaser from 'phaser'
import { T, TILE, TILE_COUNT, ONE_WAY } from './constants'

type Ctx = CanvasRenderingContext2D

/** Painted size of one tile (2× the 50 px game tile). */
export const HD = TILE * 2
/** Cell size in the atlas (2 px extruded border on each side). */
const CELL = HD + 4
/** Versions per side-mask (picked by position so the ground doesn't repeat). */
export const VARIANTS = 2
/** Columns per tile type in the atlas: 16 side-masks × versions. */
export const COLS_PER_TYPE = 16 * VARIANTS

// side-mask bits: which sides touch air
const TOP = 1
const RIGHT = 2
const BOTTOM = 4
const LEFT = 8
const RAD = 26

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Rounded outline of a tile: sides that touch other ground are pushed out
 *  of the cell, so only the air sides get edges and round corners. */
function edgePath(ctx: Ctx, m: number, inset: number, rad = RAD, x0 = 0, y0 = 0, x1 = HD, y1 = HD) {
  const l = m & LEFT ? x0 + inset : -30
  const t = m & TOP ? y0 + inset : -30
  const r = m & RIGHT ? x1 - inset : HD + 30
  const b = m & BOTTOM ? y1 - inset : HD + 30
  const rr = Math.max(0, rad - inset)
  const tl = m & TOP && m & LEFT ? rr : 0
  const tr = m & TOP && m & RIGHT ? rr : 0
  const br = m & BOTTOM && m & RIGHT ? rr : 0
  const bl = m & BOTTOM && m & LEFT ? rr : 0
  ctx.beginPath()
  ctx.moveTo(l + tl, t)
  ctx.lineTo(r - tr, t)
  if (tr) ctx.quadraticCurveTo(r, t, r, t + tr)
  ctx.lineTo(r, b - br)
  if (br) ctx.quadraticCurveTo(r, b, r - br, b)
  ctx.lineTo(l + bl, b)
  if (bl) ctx.quadraticCurveTo(l, b, l, b - bl)
  ctx.lineTo(l, t + tl)
  if (tl) ctx.quadraticCurveTo(l, t, l + tl, t)
  ctx.closePath()
}

interface Mat {
  top: string
  bottom: string
  line: string // outline (a darker shade, never black)
  dots: string[] // pebble / blotch colours
}

const MATS: Partial<Record<number, Mat>> = {
  [T.GRASS]: { top: '#a8763f', bottom: '#87582d', line: '#5c3a1c', dots: ['#b8864f', '#7d5029', '#c49463'] },
  [T.DIRT]: { top: '#a8763f', bottom: '#87582d', line: '#5c3a1c', dots: ['#b8864f', '#7d5029', '#c49463'] },
  [T.STONE]: { top: '#8d95a8', bottom: '#727a8e', line: '#4b5163', dots: ['#a3abbd', '#666d80'] },
  [T.SNOW]: { top: '#a8763f', bottom: '#87582d', line: '#5c3a1c', dots: ['#b8864f', '#7d5029', '#c49463'] },
  [T.SAND]: { top: '#f4d998', bottom: '#e2bd72', line: '#a9823f', dots: ['#fbe7b5', '#d8b064', '#e9c98a'] },
  [T.BEDROCK]: { top: '#454858', bottom: '#33353f', line: '#202129', dots: ['#525566', '#2a2c35'] },
  [T.CAVE_WALL]: { top: '#4d465b', bottom: '#3e384a', line: '#2c2736', dots: ['#5a5269', '#38323f'] },
  [T.ROCK]: { top: '#93836e', bottom: '#786956', line: '#4f4335', dots: ['#a69680', '#6c5e4c'] },
  [T.ROCK2]: { top: '#93836e', bottom: '#786956', line: '#4f4335', dots: ['#9c8c76', '#6c5e4c', '#a69680'] },
}

/** Soft painted pebbles and blotches that stay inside the tile, so tiles
 *  join without seams. */
function blotches(ctx: Ctx, rnd: () => number, cols: string[], n: number, min: number, max: number) {
  for (let i = 0; i < n; i++) {
    const rx = min + rnd() * (max - min)
    const ry = rx * (0.55 + rnd() * 0.3)
    const x = 6 + rx + rnd() * (HD - 12 - rx * 2)
    const y = 6 + ry + rnd() * (HD - 12 - ry * 2)
    const c = cols[Math.floor(rnd() * cols.length)]
    ctx.globalAlpha = 0.55 + rnd() * 0.35
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.8, 0, Math.PI * 2)
    ctx.fill()
    // tiny top-left highlight on pebbles
    ctx.globalAlpha = 0.35
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.ellipse(x, y, rx * 0.7, ry * 0.6, 0, Math.PI * 1.05, Math.PI * 1.55)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

function baseFill(ctx: Ctx, color: string) {
  // one flat colour: a gradient inside every tile would show the grid
  ctx.fillStyle = color
  ctx.fillRect(0, 0, HD, HD)
}

/** Curved cracks / strata lines for rock. */
function strata(ctx: Ctx, rnd: () => number, color: string, light: string) {
  // the lines meet the tile edges at fixed heights, so they join up with
  // the tile next door whatever version it is
  for (const y of [50]) {
    const a = y - 14 + rnd() * 28
    const b = y - 14 + rnd() * 28
    ctx.strokeStyle = color
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(-2, y)
    ctx.bezierCurveTo(33, a, 66, b, HD + 2, y)
    ctx.stroke()
    ctx.strokeStyle = light
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-2, y + 3)
    ctx.bezierCurveTo(33, a + 3, 66, b + 3, HD + 2, y + 3)
    ctx.stroke()
  }
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  for (let i = 0; i < 2; i++) {
    const x = 18 + rnd() * 64
    const y = 8 + rnd() * 60
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x - 6 + rnd() * 12, y + 8, x - 4 + rnd() * 8, y + 16)
    ctx.stroke()
  }
}

/** A couple of big soft rocks inside the tile (light top-left, dark bottom). */
function softRocks(ctx: Ctx, rnd: () => number, mm: Mat) {
  for (let i = 0; i < 2; i++) {
    const rx = 12 + rnd() * 10
    const ry = rx * (0.55 + rnd() * 0.2)
    const x = 8 + rx + rnd() * (HD - 16 - rx * 2)
    const y = 8 + ry + rnd() * (HD - 16 - ry * 2)
    ctx.globalAlpha = 0.5
    ctx.fillStyle = mm.line
    ctx.beginPath()
    ctx.ellipse(x + 2, y + 3, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 0.9
    ctx.fillStyle = mm.dots[0]
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 0.35
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.ellipse(x - rx * 0.3, y - ry * 0.4, rx * 0.45, ry * 0.3, -0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
}

/** Masonry with rounded, softly lit stones. */
function masonry(ctx: Ctx, rnd: () => number, base: string, light: string, dark: string, mortar: string, rows: number) {
  ctx.fillStyle = mortar
  ctx.fillRect(0, 0, HD, HD)
  const h = HD / rows
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? HD / 4 : 0
    const n = 2
    for (let k = -1; k < n; k++) {
      const w = HD / n
      let x = off + k * w + 2.5
      let ww = w - 5
      if (x < 0) (ww += x - 2.5), (x = 2.5)
      if (x + ww > HD - 2.5) ww = HD - 2.5 - x
      if (ww < 8) continue
      const y = r * h + 2.5
      const hh = h - 5
      const g = ctx.createLinearGradient(0, y, 0, y + hh)
      g.addColorStop(0, light)
      g.addColorStop(0.35, base)
      g.addColorStop(1, dark)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.roundRect(x, y, ww, hh, 7)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      ctx.beginPath()
      ctx.roundRect(x + 4, y + 3, ww * (0.4 + rnd() * 0.3), 4, 2)
      ctx.fill()
    }
  }
}

/** Grass cap on top: light blades, wavy edge with tongues hanging down. */
function grassCap(ctx: Ctx, m: number, rnd: () => number) {
  const depth = 30
  ctx.beginPath()
  ctx.moveTo(-10, -10)
  ctx.lineTo(HD + 10, -10)
  ctx.lineTo(HD + 10, depth)
  // wavy bottom edge with 3 tongues; ends meet the neighbour at y=depth
  const tongues = [
    [82 + rnd() * 8, 10 + rnd() * 10],
    [50 + rnd() * 8, 8 + rnd() * 12],
    [16 + rnd() * 10, 10 + rnd() * 10],
  ]
  let px = HD + 10
  for (const [tx, len] of tongues) {
    ctx.bezierCurveTo(px - 6, depth, tx + 9, depth - 2, tx + 7, depth + len * 0.6)
    ctx.quadraticCurveTo(tx, depth + len + 4, tx - 7, depth + len * 0.6)
    px = tx - 7
  }
  ctx.bezierCurveTo(px - 3, depth - 2, 4, depth, -10, depth)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, 0, 0, depth + 22)
  g.addColorStop(0, '#a6ec6c')
  g.addColorStop(0.45, '#6cc94a')
  g.addColorStop(1, '#3f9a36')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#2f7a2c'
  ctx.lineWidth = 3
  ctx.stroke()
  // blade highlights
  ctx.strokeStyle = 'rgba(214,255,160,0.85)'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  for (let x = 4 + rnd() * 6; x < HD - 2; x += 9 + rnd() * 6) {
    ctx.beginPath()
    ctx.moveTo(x, 13 + rnd() * 6)
    ctx.quadraticCurveTo(x + 2, 7, x + 4 + rnd() * 3, 3 + rnd() * 3)
    ctx.stroke()
  }
  // darker blades lower down
  ctx.strokeStyle = 'rgba(47,122,44,0.55)'
  for (let x = 8 + rnd() * 6; x < HD - 4; x += 12 + rnd() * 8) {
    ctx.beginPath()
    ctx.moveTo(x, depth - 2)
    ctx.quadraticCurveTo(x + 1, depth - 8, x + 3, depth - 14)
    ctx.stroke()
  }
  // left / right side: grass hangs a little down the side
  for (const side of [LEFT, RIGHT]) {
    if (!(m & side)) continue
    const x = side === LEFT ? 0 : HD
    const d = side === LEFT ? 1 : -1
    ctx.fillStyle = '#4fae3c'
    ctx.beginPath()
    ctx.moveTo(x, depth - 6)
    ctx.quadraticCurveTo(x + d * 10, depth + 6, x + d * 2, depth + 18)
    ctx.quadraticCurveTo(x - d * 2, depth + 8, x, depth - 6)
    ctx.fill()
  }
}

/** Snow cap: soft and thick with a blue shadow and drips. */
function snowCap(ctx: Ctx, rnd: () => number) {
  const depth = 52
  ctx.beginPath()
  ctx.moveTo(-10, -10)
  ctx.lineTo(HD + 10, -10)
  ctx.lineTo(HD + 10, depth)
  let x = HD + 10
  while (x > -10) {
    const w = 16 + rnd() * 14
    const nx = x - w
    ctx.quadraticCurveTo(x - w / 2, depth + 6 + rnd() * 12, nx, depth)
    x = nx
  }
  ctx.closePath()
  ctx.fillStyle = '#cfe0f5'
  ctx.fill()
  ctx.save()
  ctx.translate(0, -5)
  ctx.fillStyle = '#f7fbff'
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.ellipse(10 + rnd() * 80, 6 + rnd() * 8, 6 + rnd() * 6, 2.5, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Thin coloured rim on a top surface (moss, light stone, sand ripple...). */
function rimCap(ctx: Ctx, color: string, shadow: string, depth: number, rnd: () => number, wavy: boolean) {
  ctx.beginPath()
  ctx.moveTo(-10, -10)
  ctx.lineTo(HD + 10, -10)
  ctx.lineTo(HD + 10, depth)
  if (wavy) {
    let x = HD + 10
    while (x > -10) {
      const w = 14 + rnd() * 16
      ctx.quadraticCurveTo(x - w / 2, depth + 3 + rnd() * 8, x - w, depth)
      x -= w
    }
  } else ctx.lineTo(-10, depth)
  ctx.closePath()
  ctx.fillStyle = shadow
  ctx.fill()
  ctx.save()
  ctx.translate(0, -3)
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}

function mossCap(ctx: Ctx, rnd: () => number) {
  rimCap(ctx, '#7cc451', '#4f8f36', 12, rnd, true)
  ctx.fillStyle = 'rgba(200,255,150,0.7)'
  for (let x = 6 + rnd() * 8; x < HD - 4; x += 14 + rnd() * 10) {
    ctx.beginPath()
    ctx.ellipse(x, 4, 4, 2, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Shading on the air sides: lit left, shaded right and bottom (light from
 *  the upper left), then a soft outline. */
function edges(ctx: Ctx, m: number) {
  if (m & LEFT) {
    const g = ctx.createLinearGradient(0, 0, 14, 0)
    g.addColorStop(0, 'rgba(255,255,255,0.22)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 14, HD)
  }
  if (m & RIGHT) {
    const g = ctx.createLinearGradient(HD, 0, HD - 18, 0)
    g.addColorStop(0, 'rgba(20,10,30,0.28)')
    g.addColorStop(1, 'rgba(20,10,30,0)')
    ctx.fillStyle = g
    ctx.fillRect(HD - 18, 0, 18, HD)
  }
  if (m & BOTTOM) {
    const g = ctx.createLinearGradient(0, HD, 0, HD - 22)
    g.addColorStop(0, 'rgba(20,10,30,0.35)')
    g.addColorStop(1, 'rgba(20,10,30,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, HD - 22, HD, 22)
  }
}

function outline(ctx: Ctx, m: number, line: string) {
  if (!m) return
  edgePath(ctx, m, 1.5)
  ctx.strokeStyle = line
  ctx.lineWidth = 3.5
  ctx.stroke()
}

/** A solid ground tile (most kinds). */
function paintSolid(ctx: Ctx, type: number, m: number, rnd: () => number) {
  ctx.save()
  edgePath(ctx, m, 0)
  ctx.clip()
  const mat = MATS[type]
  switch (type) {
    case T.BRICK:
      masonry(ctx, rnd, '#aaa4ba', '#c3bed1', '#8e88a2', '#77708c', 4)
      break
    case T.BRICK_WALL:
      masonry(ctx, rnd, '#7f7792', '#918aa3', '#6a637d', '#5c556f', 4)
      break
    case T.RUIN:
      masonry(ctx, rnd, '#9ea7ac', '#b7bfc3', '#828b90', '#636b70', 3)
      ctx.fillStyle = 'rgba(111,174,72,0.55)'
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.ellipse(10 + rnd() * 80, 10 + rnd() * 80, 6 + rnd() * 6, 3 + rnd() * 3, rnd(), 0, Math.PI * 2)
        ctx.fill()
      }
      break
    default: {
      const mm = mat ?? MATS[T.DIRT]!
      baseFill(ctx, mm.top)
      if (type === T.ROCK || type === T.ROCK2 || type === T.BEDROCK || type === T.STONE) {
        strata(ctx, rnd, mm.line + '55', mm.dots[0] + '88')
        softRocks(ctx, rnd, mm)
        blotches(ctx, rnd, mm.dots, 4, 5, 10)
      } else if (type === T.SAND) {
        ctx.strokeStyle = 'rgba(200,160,90,0.45)'
        ctx.lineWidth = 2
        for (let i = 0; i < 4; i++) {
          const y = 18 + i * 22
          ctx.beginPath()
          ctx.moveTo(-2, y)
          ctx.bezierCurveTo(30, y - 6 + rnd() * 12, 60, y - 6 + rnd() * 12, HD + 2, y)
          ctx.stroke()
        }
        blotches(ctx, rnd, mm.dots, 5, 2, 4)
      } else {
        blotches(ctx, rnd, mm.dots, 7, 4, 9)
        if (type === T.GRASS || type === T.DIRT) {
          // thin roots
          ctx.strokeStyle = 'rgba(92,58,28,0.55)'
          ctx.lineWidth = 2
          ctx.lineCap = 'round'
          for (let i = 0; i < 2; i++) {
            const x = 15 + rnd() * 70
            const y = 20 + rnd() * 50
            ctx.beginPath()
            ctx.moveTo(x, y)
            ctx.bezierCurveTo(x + 8, y + 6, x - 6, y + 12, x + 4, y + 20)
            ctx.stroke()
          }
        }
      }
    }
  }
  const line = mat?.line ?? (type === T.RUIN ? '#4f575c' : type === T.BRICK ? '#5f5875' : '#4a4360')
  edges(ctx, m)
  if (m & TOP) {
    if (type === T.GRASS) grassCap(ctx, m, rnd)
    else if (type === T.SNOW) snowCap(ctx, rnd)
    else if (type === T.ROCK || type === T.ROCK2 || type === T.RUIN) mossCap(ctx, rnd)
    else if (type === T.SAND) rimCap(ctx, '#fff0c6', '#e6c47e', 8, rnd, true)
    else if (type === T.DIRT) rimCap(ctx, '#c08a52', '#8f5f31', 7, rnd, true)
    else if (type === T.BRICK) rimCap(ctx, '#d6d1e2', '#8e88a2', 9, rnd, false)
    else if (type === T.STONE || type === T.BEDROCK) rimCap(ctx, mat!.dots[0], mat!.line, 6, rnd, true)
  }
  outline(ctx, m, m & TOP && (type === T.GRASS || type === T.SNOW) ? 'rgba(30,40,30,0.45)' : line)
  ctx.restore()
}

/** Wooden plank bridge (one-way): board in the top part of the tile. */
function paintPlank(ctx: Ctx, m: number, rnd: () => number) {
  const y0 = 4
  const y1 = 38
  const l = m & LEFT ? 3 : -20
  const r = m & RIGHT ? HD - 3 : HD + 20
  // shadow under the board
  ctx.fillStyle = 'rgba(40,20,10,0.25)'
  ctx.beginPath()
  ctx.roundRect(l + 2, y1 - 4, r - l - 4, 10, 6)
  ctx.fill()
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, '#e6b076')
  g.addColorStop(0.4, '#c98b4b')
  g.addColorStop(1, '#94602e')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.roundRect(l, y0, r - l, y1 - y0, 9)
  ctx.fill()
  ctx.strokeStyle = '#6b4220'
  ctx.lineWidth = 3
  ctx.stroke()
  // wood grain
  ctx.strokeStyle = 'rgba(122,74,30,0.5)'
  ctx.lineWidth = 1.8
  for (let i = 0; i < 2; i++) {
    const y = 14 + i * 10 + rnd() * 3
    ctx.beginPath()
    ctx.moveTo(Math.max(l, 0) + 4, y)
    ctx.bezierCurveTo(30, y - 3, 60, y + 3, Math.min(r, HD) - 4, y)
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(255,240,210,0.4)'
  ctx.beginPath()
  ctx.roundRect(Math.max(l, 0) + 6, y0 + 4, Math.min(r, HD) - Math.max(l, 0) - 12, 4, 2)
  ctx.fill()
  // nails
  ctx.fillStyle = '#5a3a1e'
  for (const x of [14, HD - 14]) {
    ctx.beginPath()
    ctx.arc(x, 21, 3, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Fluffy cloud platform (one-way). */
function paintCloud(ctx: Ctx, m: number, rnd: () => number) {
  const puffs: [number, number, number][] = []
  const l = m & LEFT
  const r = m & RIGHT
  for (let x = l ? 22 : -10; x <= (r ? HD - 22 : HD + 10); x += 20) puffs.push([x, 22 + rnd() * 4, 18 + rnd() * 6])
  // shadow side
  ctx.fillStyle = '#c9daf5'
  ctx.beginPath()
  for (const [x, y, s] of puffs) ctx.moveTo(x + s, y + 8), ctx.arc(x, y + 8, s, 0, Math.PI * 2)
  ctx.rect(l ? 20 : -10, 22, (r ? HD - 20 : HD + 10) - (l ? 20 : -10), 22)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  for (const [x, y, s] of puffs) ctx.moveTo(x + s, y), ctx.arc(x, y, s, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  for (const [x, y, s] of puffs) {
    ctx.beginPath()
    ctx.ellipse(x - s * 0.3, y - s * 0.4, s * 0.4, s * 0.25, -0.4, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Japanese tiled roof (one-way): rows of round tiles, curled ends. */
function paintRoof(ctx: Ctx, m: number) {
  const l = m & LEFT ? 0 : -10
  const r = m & RIGHT ? HD : HD + 10
  const g = ctx.createLinearGradient(0, 0, 0, 36)
  g.addColorStop(0, '#e2574a')
  g.addColorStop(1, '#a52d23')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.roundRect(l, 2, r - l, 32, m & (LEFT | RIGHT) ? 8 : 0)
  ctx.fill()
  // round tile rows
  for (let x = 6; x < HD; x += 14) {
    const tg = ctx.createLinearGradient(x - 5, 0, x + 5, 0)
    tg.addColorStop(0, '#f07a6c')
    tg.addColorStop(1, '#b8382c')
    ctx.fillStyle = tg
    ctx.beginPath()
    ctx.roundRect(x - 5, 4, 10, 28, 5)
    ctx.fill()
  }
  ctx.fillStyle = '#7d1f18'
  ctx.fillRect(l, 31, r - l, 5)
  ctx.fillStyle = 'rgba(255,255,255,0.25)'
  ctx.fillRect(l, 4, r - l, 3)
  // curled eave ends
  for (const [side, x] of [
    [LEFT, 4],
    [RIGHT, HD - 4],
  ] as const) {
    if (!(m & side)) continue
    ctx.fillStyle = '#7d1f18'
    ctx.beginPath()
    ctx.arc(x, 6, 6, 0, Math.PI * 2)
    ctx.fill()
  }
}

function paintTile(ctx: Ctx, type: number, m: number, v: number) {
  const rnd = rng(type * 977 + m * 31 + v * 7919 + 13)
  if (type === T.PLANK) paintPlank(ctx, m, rnd)
  else if (type === T.CLOUD) paintCloud(ctx, m, rnd)
  else if (type === T.ROOF) paintRoof(ctx, m)
  else paintSolid(ctx, type, m, rnd)
}

// ---- tufts: small art in the air cell above / below the ground ----

export const TUFT = {
  GRASS: 0, // 0–3
  SNOW: 4, // 4–5
  SAND: 6,
  MOSS: 7, // 7–8
  ROOTS: 9, // 9–10 (hanging under dirt / grass)
  ICICLES: 11,
  DRIPS: 12, // moss drips under rock
  STONE: 13, // small pebbles on stone
} as const
const TUFT_COUNT = 14

function paintTuft(ctx: Ctx, i: number) {
  const rnd = rng(i * 4241 + 5)
  const B = HD // bottom of the cell = top of the ground below
  ctx.lineCap = 'round'
  if (i <= 3) {
    // grass blades rising from the ground, sometimes flowers
    for (let k = 0; k < 9; k++) {
      const x = 6 + rnd() * (HD - 12)
      const h = 10 + rnd() * 16
      const lean = (rnd() - 0.5) * 12
      ctx.strokeStyle = rnd() < 0.5 ? '#5cbf43' : '#7fd85a'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x, B + 2)
      ctx.quadraticCurveTo(x + lean * 0.3, B - h * 0.6, x + lean, B - h)
      ctx.stroke()
    }
    const flowers = i === 1 ? 2 : i === 3 ? 1 : 0
    const cols = ['#ffd43b', '#ff8fab', '#ffffff', '#b197fc']
    for (let k = 0; k < flowers; k++) {
      const x = 20 + rnd() * 60
      const h = 16 + rnd() * 10
      ctx.strokeStyle = '#3f9a36'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, B + 2)
      ctx.quadraticCurveTo(x + 3, B - h / 2, x, B - h)
      ctx.stroke()
      ctx.fillStyle = cols[Math.floor(rnd() * cols.length)]
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2
        ctx.beginPath()
        ctx.ellipse(x + Math.cos(a) * 4, B - h + Math.sin(a) * 4, 3.4, 2.4, a, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#f59f00'
      ctx.beginPath()
      ctx.arc(x, B - h, 2.4, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (i <= 5) {
    // snow drift bumps
    ctx.fillStyle = '#f7fbff'
    for (let k = 0; k < 2; k++) {
      const x = 15 + rnd() * 70
      ctx.beginPath()
      ctx.ellipse(x, B, 14 + rnd() * 12, 6 + rnd() * 4, 0, Math.PI, 0)
      ctx.fill()
    }
  } else if (i === TUFT.SAND) {
    ctx.fillStyle = '#f9e4b0'
    ctx.beginPath()
    ctx.ellipse(30 + rnd() * 40, B, 10, 3, 0, Math.PI, 0)
    ctx.fill()
    ctx.fillStyle = '#ffd8c2'
    ctx.beginPath()
    ctx.ellipse(60 + rnd() * 20, B - 2, 4, 3, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (i <= 8 || i === TUFT.STONE) {
    // little moss clumps and pebbles
    for (let k = 0; k < 2; k++) {
      const x = 15 + rnd() * 70
      ctx.fillStyle = i === TUFT.STONE ? '#a3abbd' : '#9a8a75'
      ctx.beginPath()
      ctx.ellipse(x, B - 2, 5 + rnd() * 3, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      if (i !== TUFT.STONE) {
        ctx.fillStyle = '#6fbf4a'
        ctx.beginPath()
        ctx.ellipse(x + 8, B - 1, 7, 4, 0, Math.PI, 0)
        ctx.fill()
      }
    }
  } else if (i <= 10) {
    // roots and moss hanging from a ceiling (top of the cell)
    for (let k = 0; k < 3; k++) {
      const x = 12 + rnd() * 76
      const h = 10 + rnd() * 18
      ctx.strokeStyle = '#6b4423'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(x, -2)
      ctx.bezierCurveTo(x + 5, h * 0.3, x - 5, h * 0.7, x + 2, h)
      ctx.stroke()
    }
    ctx.fillStyle = '#4fae3c'
    ctx.beginPath()
    ctx.ellipse(20 + rnd() * 60, 0, 12, 6, 0, 0, Math.PI)
    ctx.fill()
  } else if (i === TUFT.ICICLES) {
    for (let k = 0; k < 4; k++) {
      const x = 10 + rnd() * 80
      const h = 8 + rnd() * 16
      const g = ctx.createLinearGradient(x, 0, x, h)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(1, 'rgba(180,215,255,0.6)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(x - 4, -1)
      ctx.lineTo(x + 4, -1)
      ctx.lineTo(x, h)
      ctx.closePath()
      ctx.fill()
    }
  } else if (i === TUFT.DRIPS) {
    ctx.fillStyle = '#5f9e3f'
    for (let k = 0; k < 3; k++) {
      const x = 12 + rnd() * 76
      const h = 6 + rnd() * 10
      ctx.beginPath()
      ctx.moveTo(x - 5, -1)
      ctx.quadraticCurveTo(x - 4, h, x, h + 2)
      ctx.quadraticCurveTo(x + 4, h, x + 5, -1)
      ctx.fill()
    }
  }
}

/** Blit one painted cell (from its own small canvas) into the atlas with a
 *  2 px copied border, so no seams show when the camera zooms. Copying from
 *  a separate canvas avoids slow read-backs of the big atlas canvas. */
function blit(ctx: Ctx, src: HTMLCanvasElement, x: number, y: number, extrudeEdges: boolean) {
  const s = HD
  ctx.drawImage(src, x, y)
  if (!extrudeEdges) return
  ctx.drawImage(src, 0, 0, 1, s, x - 2, y, 2, s)
  ctx.drawImage(src, s - 1, 0, 1, s, x + s, y, 2, s)
  ctx.drawImage(src, 0, 0, s, 1, x, y - 2, s, 2)
  ctx.drawImage(src, 0, s - 1, s, 1, x, y + s, s, 2)
}

function cellCanvas(): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = HD
  c.height = HD
  return [c, c.getContext('2d')!]
}

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  if (scene.textures.exists(key)) return
  const tex = scene.textures.createCanvas(key, w, h)
  if (!tex) return
  draw(tex.getContext())
  tex.refresh()
}

/** Draw the painted tile atlas ('terrain') and the tuft atlas ('tufts'). */
export function makeTerrainTextures(scene: Phaser.Scene) {
  // soft oval contact shadow for heroes and enemies
  canvasTex(scene, 'soft-shadow', 64, 20, (ctx) => {
    ctx.save()
    ctx.scale(1, 20 / 64)
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
    g.addColorStop(0, 'rgba(20,10,30,0.7)')
    g.addColorStop(0.6, 'rgba(20,10,30,0.35)')
    g.addColorStop(1, 'rgba(20,10,30,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    ctx.restore()
  })
  const [cell, cctx] = cellCanvas()
  canvasTex(scene, 'terrain', CELL * COLS_PER_TYPE, CELL * TILE_COUNT, (ctx) => {
    for (let type = 0; type < TILE_COUNT; type++)
      for (let m = 0; m < 16; m++)
        for (let v = 0; v < VARIANTS; v++) {
          cctx.clearRect(0, 0, HD, HD)
          cctx.save()
          paintTile(cctx, type, m, v)
          cctx.restore()
          blit(ctx, cell, (m * VARIANTS + v) * CELL + 2, type * CELL + 2, !ONE_WAY.has(type))
        }
  })
  canvasTex(scene, 'tufts', CELL * TUFT_COUNT, CELL, (ctx) => {
    for (let i = 0; i < TUFT_COUNT; i++) {
      cctx.clearRect(0, 0, HD, HD)
      cctx.save()
      paintTuft(cctx, i)
      cctx.restore()
      blit(ctx, cell, i * CELL + 2, 2, false)
    }
  })
}

// ---- building the visual layers from the world grid ----

const isAir = (t: number | undefined) => t === undefined || t < 0
const hash = (r: number, c: number) => {
  let h = (r * 73856093) ^ (c * 19349663)
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995)
  return ((h ^ (h >>> 15)) >>> 0) % 1000
}

/** Which sides of tile (r, c) touch air (or a different one-way piece). */
function sideMask(grid: number[][], r: number, c: number, open: (r: number, c: number) => boolean) {
  const t = grid[r][c]
  const air = (rr: number, cc: number) => {
    if (rr < 0 || rr >= grid.length || cc < 0 || cc >= grid[0].length) return false
    const n = grid[rr][cc]
    if (ONE_WAY.has(t)) return n !== t
    return isAir(n) ? open(rr, cc) : ONE_WAY.has(n)
  }
  return (air(r - 1, c) ? TOP : 0) | (air(r, c + 1) ? RIGHT : 0) | (air(r + 1, c) ? BOTTOM : 0) | (air(r, c - 1) ? LEFT : 0)
}

/** Tile numbers for the painted layer (same grid, -1 = nothing). */
export function terrainData(grid: number[][], open: (r: number, c: number) => boolean = () => true): number[][] {
  return grid.map((row, r) =>
    row.map((t, c) => {
      if (isAir(t)) return -1
      const m = sideMask(grid, r, c, open)
      return t * COLS_PER_TYPE + m * VARIANTS + (hash(r, c) % VARIANTS)
    }),
  )
}

/** Tuft numbers for the air cells above / below the ground (-1 = nothing). */
export function tuftData(grid: number[][], skip: (r: number, c: number) => boolean): number[][] {
  const rows = grid.length
  return grid.map((row, r) =>
    row.map((t, c) => {
      if (!isAir(t) || skip(r, c)) return -1
      const h = hash(r, c)
      const below = r + 1 < rows ? grid[r + 1][c] : -1
      const above = r > 0 ? grid[r - 1][c] : -1
      if (!isAir(below)) {
        if (below === T.GRASS) return h < 750 ? TUFT.GRASS + (h % 4) : -1
        if (h > 450) return -1
        if (below === T.SNOW) return TUFT.SNOW + (h % 2)
        if (below === T.SAND) return h < 200 ? TUFT.SAND : -1
        if (below === T.ROCK || below === T.ROCK2 || below === T.RUIN) return TUFT.MOSS + (h % 2)
        if (below === T.STONE) return h < 250 ? TUFT.STONE : -1
      }
      if (!isAir(above) && !ONE_WAY.has(above) && h < 500) {
        if (above === T.GRASS || above === T.DIRT) return TUFT.ROOTS + (h % 2)
        if (above === T.SNOW) return TUFT.ICICLES
        if (above === T.ROCK || above === T.ROCK2) return TUFT.DRIPS
      }
      return -1
    }),
  )
}

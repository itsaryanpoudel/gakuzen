// All Game World pictures are drawn here with code (original cartoon art,
// no image files to license). Made once when the game starts and kept as
// textures (the tileset is one atlas image).

import type Phaser from 'phaser'
import { TILE, TILE_COUNT, T, type HeroKind } from './constants'
import type { DecoKind } from './world/generate'

type Ctx = CanvasRenderingContext2D

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  if (scene.textures.exists(key)) return
  const tex = scene.textures.createCanvas(key, w, h)
  if (!tex) return
  draw(tex.getContext())
  tex.refresh()
}

/** Tiny deterministic speckles so tiles don't look flat. */
function speckle(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, n: number, seed: number) {
  ctx.fillStyle = color
  let s = seed
  for (let i = 0; i < n; i++) {
    s = (s * 9301 + 49297) % 233280
    const px = x + (s / 233280) * w
    s = (s * 9301 + 49297) % 233280
    const py = y + (s / 233280) * h
    ctx.fillRect(Math.floor(px), Math.floor(py), 3, 3)
  }
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawTile(ctx: Ctx, i: number, x: number) {
  const S = TILE
  const dirt = () => {
    ctx.fillStyle = '#9c6b3f'
    ctx.fillRect(x, 0, S, S)
    speckle(ctx, x, 0, S, S, '#86592f', 14, i * 31 + 7)
    speckle(ctx, x, 0, S, S, '#b37e4c', 8, i * 17 + 3)
  }
  switch (i) {
    case T.GRASS: {
      dirt()
      // thick grass with a light top, darker underside and tongues hanging down
      const g = ctx.createLinearGradient(0, 0, 0, 22)
      g.addColorStop(0, '#8ee05f')
      g.addColorStop(1, '#4fae3c')
      ctx.fillStyle = g
      ctx.fillRect(x, 0, S, 18)
      ctx.fillStyle = '#4fae3c'
      for (const [k, len] of [
        [2, 9],
        [13, 5],
        [21, 11],
        [33, 6],
        [41, 9],
      ])
        roundRect(ctx, x + k, 14, 7, len, 3), ctx.fill()
      ctx.fillStyle = '#3d8f30'
      ctx.fillRect(x, 17, S, 2)
      ctx.fillStyle = '#a8ef74'
      for (let k = 1; k < S; k += 6) ctx.fillRect(x + k, 1 + (k % 3), 2, 4)
      ctx.fillStyle = '#ffe066'
      ctx.fillRect(x + 17, 6, 3, 3)
      ctx.fillStyle = '#ff8fab'
      ctx.fillRect(x + 37, 8, 3, 3)
      break
    }
    case T.DIRT:
      dirt()
      break
    case T.STONE:
      ctx.fillStyle = '#7d8597'
      ctx.fillRect(x, 0, S, S)
      ctx.fillStyle = '#6c7386'
      ctx.fillRect(x, 24, S, 3)
      ctx.fillRect(x + 22, 0, 3, 24)
      ctx.fillRect(x + 8, 27, 3, 23)
      speckle(ctx, x, 0, S, S, '#959cae', 8, 11)
      break
    case T.SNOW:
      ctx.fillStyle = '#8a92a5'
      ctx.fillRect(x, 0, S, S)
      ctx.fillStyle = '#f4f9ff'
      ctx.fillRect(x, 0, S, 18)
      ctx.fillStyle = '#dbe8f7'
      for (let k = 0; k < S; k += 12) ctx.fillRect(x + k, 18, 8, 5)
      break
    case T.PLANK:
      ctx.fillStyle = '#c98b4b'
      roundRect(ctx, x + 1, 2, S - 2, 16, 4)
      ctx.fill()
      ctx.fillStyle = '#a86e35'
      ctx.fillRect(x + 1, 13, S - 2, 5)
      ctx.fillStyle = '#e8b277'
      ctx.fillRect(x + 4, 4, S - 8, 3)
      ctx.fillStyle = '#7a4a1e'
      ctx.fillRect(x + 6, 8, 3, 3)
      ctx.fillRect(x + S - 9, 8, 3, 3)
      break
    case T.BRICK:
      ctx.fillStyle = '#a9a3b8'
      ctx.fillRect(x, 0, S, S)
      ctx.fillStyle = '#8c86a0'
      ctx.fillRect(x, 12, S, 3)
      ctx.fillRect(x, 37, S, 3)
      ctx.fillRect(x + 25, 0, 3, 12)
      ctx.fillRect(x + 10, 15, 3, 22)
      ctx.fillRect(x + 36, 15, 3, 22)
      ctx.fillRect(x + 25, 40, 3, 10)
      break
    case T.CLOUD:
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(x + 12, 14, 11, 0, Math.PI * 2)
      ctx.arc(x + 26, 9, 13, 0, Math.PI * 2)
      ctx.arc(x + 40, 14, 11, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#e3eeff'
      ctx.fillRect(x + 2, 16, S - 4, 7)
      break
    case T.SAND:
      ctx.fillStyle = '#f2d48a'
      ctx.fillRect(x, 0, S, S)
      speckle(ctx, x, 0, S, S, '#e2bf6c', 14, 5)
      break
    case T.BEDROCK:
      ctx.fillStyle = '#3c3f4f'
      ctx.fillRect(x, 0, S, S)
      speckle(ctx, x, 0, S, S, '#2c2e3a', 14, 9)
      break
    case T.CAVE_WALL:
      ctx.fillStyle = '#4a4357'
      ctx.fillRect(x, 0, S, S)
      speckle(ctx, x, 0, S, S, '#3d3749', 12, 13)
      speckle(ctx, x, 0, S, S, '#574f66', 6, 21)
      break
    case T.BRICK_WALL:
      ctx.fillStyle = '#7d7590'
      ctx.fillRect(x, 0, S, S)
      ctx.fillStyle = '#6a6380'
      ctx.fillRect(x, 24, S, 2)
      ctx.fillRect(x + 25, 0, 2, 24)
      ctx.fillRect(x + 12, 26, 2, 24)
      break
    case T.ROCK: {
      // cliff rock: warm grey-brown strata, cracks, pebbles, moss
      ctx.fillStyle = '#8a7a66'
      ctx.fillRect(x, 0, S, S)
      ctx.fillStyle = '#7a6a57'
      ctx.fillRect(x, 15, S, 4)
      ctx.fillRect(x, 36, S, 3)
      ctx.fillStyle = '#9d8d77'
      ctx.fillRect(x, 19, S, 3)
      ctx.fillRect(x + 4, 4, 14, 6)
      ctx.fillRect(x + 28, 26, 16, 6)
      ctx.strokeStyle = '#5e5143'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x + 30, 0)
      ctx.lineTo(x + 26, 9)
      ctx.lineTo(x + 31, 15)
      ctx.moveTo(x + 12, 22)
      ctx.lineTo(x + 8, 31)
      ctx.lineTo(x + 13, 36)
      ctx.stroke()
      speckle(ctx, x, 0, S, S, '#6b5c4b', 10, 41)
      ctx.fillStyle = '#5f9e3f'
      roundRect(ctx, x + 36, 40, 12, 7, 3)
      ctx.fill()
      ctx.fillStyle = '#76b84f'
      roundRect(ctx, x + 2, 27, 8, 5, 2)
      ctx.fill()
      break
    }
    case T.ROCK2: {
      ctx.fillStyle = '#76685a'
      ctx.fillRect(x, 0, S, S)
      ctx.fillStyle = '#86786a'
      roundRect(ctx, x + 3, 3, 20, 14, 5)
      ctx.fill()
      roundRect(ctx, x + 26, 20, 21, 15, 5)
      ctx.fill()
      roundRect(ctx, x + 5, 31, 17, 15, 5)
      ctx.fill()
      ctx.fillStyle = '#655849'
      ctx.fillRect(x + 3, 15, 20, 3)
      ctx.fillRect(x + 26, 33, 21, 3)
      ctx.fillRect(x + 5, 44, 17, 3)
      speckle(ctx, x, 0, S, S, '#5c5042', 8, 77)
      ctx.fillStyle = '#5f9e3f'
      roundRect(ctx, x + 24, 2, 10, 5, 2)
      ctx.fill()
      break
    }
    case T.RUIN:
      ctx.fillStyle = '#9aa3a8'
      ctx.fillRect(x, 0, S, S)
      ctx.fillStyle = '#5f676c'
      ctx.fillRect(x, 0, S, 2)
      ctx.fillRect(x, 24, S, 3)
      ctx.fillRect(x + 24, 0, 3, 24)
      ctx.fillRect(x + 10, 27, 3, 23)
      ctx.fillRect(x + 38, 27, 3, 23)
      ctx.fillStyle = '#b4bcc0'
      ctx.fillRect(x + 3, 4, 18, 3)
      ctx.fillRect(x + 15, 30, 20, 3)
      ctx.fillStyle = '#6fae48'
      roundRect(ctx, x, 0, 20, 6, 3)
      ctx.fill()
      roundRect(ctx, x + 30, 0, 14, 5, 2)
      ctx.fill()
      ctx.fillRect(x + 4, 6, 4, 8)
      break
    case T.ROOF:
      ctx.fillStyle = '#c0392b'
      roundRect(ctx, x, 0, S, 18, 3)
      ctx.fill()
      ctx.fillStyle = '#e74c3c'
      for (let k = 0; k < S; k += 12) ctx.fillRect(x + k, 2, 8, 10)
      break
  }
}

/** Player character frames (48 × 64): 0–1 idle, 2–5 run, 6 jump, 7 fall. */
export const HERO_W = 72
export const HERO_H = 104
/**
 * Treasure explorer frames:
 * 0–3 breathing · 4–7 heavy breathing · 8 blink · 9–10 look around ·
 * 11–12 adjust hat · 13–14 check compass · 15–22 run · 23 take-off ·
 * 24 jump (tuck) · 25 fall · 26 land · 27–28 swim · 29 lantern beam
 */
export const HERO_FRAMES = 30

/** Lighter (amt > 0) or darker (amt < 0) version of a #rrggbb colour. */
function shade(hex: string, amt: number): string {
  let r: number, g: number, b: number
  if (hex.startsWith('rgb')) [r, g, b] = hex.match(/\d+/g)!.map(Number)
  else {
    const n = parseInt(hex.slice(1), 16)
    ;[r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]
  }
  const ch = (v: number) => Math.round(Math.min(255, Math.max(0, amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))))
  return `rgb(${ch(r)},${ch(g)},${ch(b)})`
}

/** A limb drawn as a lit cylinder: dark edge, base colour, highlight on the
 *  side facing the light (upper left), so it reads as round, not flat. */
function tube(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, c: string) {
  const dx = x2 - x1
  const dy = y2 - y1
  const L = Math.hypot(dx, dy) || 1
  let nx = -dy / L
  let ny = dx / L
  if (nx + ny > 0) (nx = -nx), (ny = -ny)
  ctx.lineCap = 'round'
  const seg = (o: number, ww: number, col: string) => {
    ctx.strokeStyle = col
    ctx.lineWidth = ww
    ctx.beginPath()
    ctx.moveTo(x1 + nx * o, y1 + ny * o)
    ctx.lineTo(x2 + nx * o, y2 + ny * o)
    ctx.stroke()
  }
  seg(0, w, shade(c, -0.32))
  seg(w * 0.1, w * 0.78, c)
  seg(w * 0.24, w * 0.32, shade(c, 0.28))
}

/** A sphere-shaded ellipse (highlight upper left, shadow lower right). */
function sphere(ctx: Ctx, x: number, y: number, rx: number, ry: number, c: string) {
  const g = ctx.createRadialGradient(x - rx * 0.38, y - ry * 0.42, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.05)
  g.addColorStop(0, shade(c, 0.32))
  g.addColorStop(0.45, c)
  g.addColorStop(1, shade(c, -0.3))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

/** Shiny eye highlight. */
function glint(ctx: Ctx, x: number, y: number, r = 0.6) {
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/** Boot / shoe with a rounded toe and a light top. */
function boot(ctx: Ctx, x: number, y: number, w: number, h: number, c: string) {
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, shade(c, 0.25))
  g.addColorStop(1, shade(c, -0.3))
  ctx.fillStyle = g
  roundRect(ctx, x, y, w, h, h / 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.25)'
  roundRect(ctx, x + w * 0.45, y + 1, w * 0.4, 1.6, 0.8)
  ctx.fill()
}

/** One pose: angles in radians from straight down, + = forward (right). */
interface Pose {
  lean?: number
  breath?: number
  bob?: number
  back: [number, number] // back leg: hip, knee (knee ≤ 0 bends the shin back)
  front: [number, number]
  armB: [number, number] // back arm: shoulder, elbow (≥ 0 bends forward)
  armF: [number, number]
  air?: boolean
  tilt?: number // head down (+) / up (−)
  look?: 1 | -1 // −1 = looking back
  eyes?: 'open' | 'closed'
  mouth?: 'smile' | 'open' | 'flat'
  hatLift?: number
  flow?: number // scarf tail
  prop?: 'compass' | 'lantern' | 'compass2'
}

const STAND: Pose = { lean: 0.03, back: [-0.06, 0], front: [0.08, 0], armB: [-0.08, 0.15], armF: [0.1, 0.2], flow: 3 }
const RUN_H = [0.6, 0.38, 0.08, -0.3, -0.5, -0.25, 0.17, 0.5]
const RUN_K = [-0.15, -0.45, -0.3, -0.2, -0.5, -1.3, -1.4, -0.7]

function heroPoses(): Pose[] {
  const P: Pose[] = []
  for (const b of [0, 0.8, 1.6, 0.8]) P.push({ ...STAND, breath: b, armF: [0.1 + b * 0.02, 0.2], armB: [-0.08 - b * 0.02, 0.15] })
  for (const b of [0, 1.6, 3, 1.6])
    P.push({ lean: 0.38, breath: b, back: [-0.1, -0.35], front: [0.35, -0.45], armB: [0.45, -0.1], armF: [0.6, -0.15], mouth: 'open', flow: 2, tilt: -0.1 })
  P.push({ ...STAND, eyes: 'closed' })
  P.push({ ...STAND, look: -1, tilt: -0.05 })
  P.push({ ...STAND, look: 1, tilt: -0.25, mouth: 'flat' })
  P.push({ ...STAND, armF: [2.3, 1.5] })
  P.push({ ...STAND, armF: [2.5, 1.3], hatLift: 3, mouth: 'flat' })
  P.push({ ...STAND, armF: [0.45, 1.55], tilt: 0.35, mouth: 'flat', prop: 'compass' })
  P.push({ ...STAND, armF: [0.45, 1.55], tilt: 0.4, mouth: 'smile', prop: 'compass2' })
  for (let i = 0; i < 8; i++) {
    const j = (i + 4) % 8
    P.push({
      lean: 0.2,
      bob: [-1, -3, -2, 0, -1, -3, -2, 0][i],
      front: [RUN_H[i], RUN_K[i]],
      back: [RUN_H[j], RUN_K[j]],
      armF: [-RUN_H[j] * 0.9, 1.3],
      armB: [-RUN_H[i] * 0.9, 1.3],
      flow: 14 + (i % 2) * 3,
      mouth: 'flat',
    })
  }
  P.push({ lean: 0.28, back: [-0.45, -0.2], front: [0.35, -0.9], armB: [-0.7, 0.3], armF: [2, 0.3], air: true, flow: 8 })
  P.push({ lean: 0.1, back: [0.6, -1.3], front: [0.9, -1.5], armB: [2.2, 0.3], armF: [2.6, 0.4], air: true, flow: 6, mouth: 'open' })
  P.push({ lean: -0.05, back: [-0.15, -0.3], front: [0.25, -0.4], armB: [-1.9, -0.2], armF: [1.9, 0.2], air: true, flow: -6, mouth: 'open' })
  P.push({ lean: 0.32, back: [0.15, -1.1], front: [0.75, -1.4], armB: [-0.2, 0.4], armF: [0.6, 0.6], flow: 4 })
  P.push({ lean: 0.75, back: [-0.55, -0.2], front: [-0.3, -0.5], armB: [0.6, 0.2], armF: [1.9, 0.2], air: true, flow: 10, tilt: -0.6 })
  P.push({ lean: 0.75, back: [-0.3, -0.5], front: [-0.6, -0.15], armB: [1.6, 0.3], armF: [0.9, 0.5], air: true, flow: 10, tilt: -0.6 })
  P.push({ ...STAND, lean: 0.06, armF: [1.25, 0.05], prop: 'lantern', mouth: 'open' })
  return P
}

const THIGH = 20
const SHIN = 20
const UPPER = 15
const FORE = 14
const ext = (x: number, y: number, a: number, l: number): [number, number] => [x + Math.sin(a) * l, y + Math.cos(a) * l]

function drawExplorer(ctx: Ctx, p: Pose, scarf: string) {
  const lean = p.lean ?? 0
  const look = p.look ?? 1
  const hipX = 36 - lean * 14
  // put the lowest foot on the ground (unless in the air)
  const footDy = (h: number, k: number) => Math.cos(h) * THIGH + Math.cos(h + k) * SHIN
  const hipY = (p.air ? (lean > 0.7 ? 62 : 60) : 102 - Math.max(footDy(...p.back), footDy(...p.front))) + (p.bob ?? 0)
  const spine = 26 + (p.breath ?? 0) * 0.5
  const [shX, shY] = [hipX + Math.sin(lean) * spine, hipY - Math.cos(lean) * spine]
  const nX = Math.cos(lean)
  const nY = Math.sin(lean)
  const tilt = lean * 0.5 + (p.tilt ?? 0)
  const [hdX, hdY] = [shX + Math.sin(tilt) * 12, shY - Math.cos(tilt) * 12 - 1]
  const PANTS = '#6b5b3e'
  const SHIRT = '#c9b48a'
  const SKIN = '#e8b48f'
  const line = (x1: number, y1: number, x2: number, y2: number, w: number, c: string) => {
    ctx.strokeStyle = c
    ctx.lineWidth = w
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  const leg = ([h, k]: [number, number], dark: number) => {
    const [kx, ky] = ext(hipX, hipY, h, THIGH)
    const [fx, fy] = ext(kx, ky, h + k, SHIN)
    tube(ctx, hipX, hipY, kx, ky, 10, shade(PANTS, dark))
    tube(ctx, kx, ky, fx, fy, 8.5, shade(PANTS, dark))
    // boot (points forward)
    boot(ctx, fx - 5, fy - 6, 14, 8, shade('#5a3a20', dark))
    line(fx - 4, fy - 6, fx + 4, fy - 6, 2.5, shade('#6b4423', dark))
  }
  const arm = ([s, e]: [number, number], dark: number) => {
    const [ex, ey] = ext(shX, shY + 2, s, UPPER)
    const [hx, hy] = ext(ex, ey, s + e, FORE)
    tube(ctx, shX, shY + 2, ex, ey, 8.5, shade(SHIRT, dark - 0.05))
    tube(ctx, ex, ey, hx, hy, 6.5, shade(SKIN, dark))
    sphere(ctx, hx, hy, 3.7, 3.7, shade(SKIN, dark))
    return [hx, hy] as [number, number]
  }

  // scarf tail (behind everything)
  const flow = p.flow ?? 3
  ctx.strokeStyle = shade(scarf, -0.15)
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(shX - 3, shY - 1)
  ctx.quadraticCurveTo(shX - 8 - flow * 0.5, shY + 6, shX - 6 - flow, shY + 14 - Math.max(0, flow) * 0.5)
  ctx.stroke()
  arm(p.armB, -0.3)
  leg(p.back, -0.3)
  // satchel behind the hip
  ctx.fillStyle = '#7a4a26'
  roundRect(ctx, hipX - nX * 13 - 6, hipY - 10 + nY * 3, 12, 14, 3)
  ctx.fill()
  ctx.fillStyle = '#5e3a1d'
  ctx.fillRect(hipX - nX * 13 - 6, hipY - 10 + nY * 3, 12, 4)
  // torso (shirt) with shading, pocket, buttons
  const g = ctx.createLinearGradient(hipX - 9, 0, hipX + 11, 0)
  g.addColorStop(0, '#8f7b54')
  g.addColorStop(0.55, '#d8c59c')
  g.addColorStop(1, '#b5a074')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(shX - nX * 8, shY - nY * 8)
  ctx.quadraticCurveTo(shX + nX * 11, shY + 6, shX + nX * 9, shY + nY * 9 + 4)
  ctx.lineTo(hipX + nX * 8, hipY + nY * 8)
  ctx.lineTo(hipX - nX * 8, hipY - nY * 8)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#8f7b54'
  for (let i = 0; i < 3; i++) ctx.fillRect(shX + nX * 6 + (hipX - shX) * (i * 0.3 + 0.15), shY + (hipY - shY) * (i * 0.3 + 0.15), 1.6, 1.6)
  // belt + buckle, strap
  line(hipX - nX * 8, hipY - nY * 8 - 1, hipX + nX * 8, hipY + nY * 8 - 1, 4, '#4a2f1a')
  ctx.fillStyle = '#d4a017'
  ctx.fillRect(hipX + nX * 5 - 2, hipY + nY * 5 - 3, 4, 4)
  line(shX + nX * 5, shY + 1, hipX - nX * 9, hipY - 6, 2.5, '#6b4423')
  // lantern on the belt (unless it is in the hand)
  if (p.prop !== 'lantern') {
    const lx = hipX + nX * 9
    const ly = hipY + 2
    ctx.fillStyle = '#3b3b3b'
    ctx.fillRect(lx - 3, ly, 6, 2)
    ctx.fillStyle = '#ffd96a'
    ctx.fillRect(lx - 2.5, ly + 2, 5, 6)
    ctx.fillStyle = '#3b3b3b'
    ctx.fillRect(lx - 3, ly + 8, 6, 2)
  }
  leg(p.front, 0)
  // neck + scarf knot
  line(shX, shY, hdX - Math.sin(tilt) * 2, hdY + 6, 6, shade(SKIN, -0.1))
  ctx.fillStyle = scarf
  ctx.beginPath()
  ctx.ellipse(shX + 1, shY, 8, 4, lean, 0, Math.PI * 2)
  ctx.fill()
  // head
  ctx.save()
  ctx.translate(hdX, hdY)
  ctx.rotate(tilt * 0.6)
  ctx.scale(look, 1)
  sphere(ctx, 0, 0, 9, 10.5, SKIN)
  sphere(ctx, 9.6, 1, 2, 2.4, '#e0a47e') // nose
  ctx.fillStyle = 'rgba(240,120,110,0.35)' // cheek
  ctx.beginPath()
  ctx.ellipse(5, 3.6, 2.6, 1.6, 0, 0, Math.PI * 2)
  ctx.fill()
  sphere(ctx, -4, -2, 6.5, 8, '#4a2f1a') // hair at the back
  ctx.fillStyle = '#d99a78' // ear
  ctx.beginPath()
  ctx.ellipse(-2, 1, 2.5, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()
  if (p.eyes === 'closed') {
    line(3.5, -1, 7.5, -1, 1.5, '#2b1d14')
  } else {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.ellipse(5.6, -1.4, 2.2, 1.7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#2b1d14'
    ctx.beginPath()
    ctx.arc(6.4, -1.3, 1.3, 0, Math.PI * 2)
    ctx.fill()
    glint(ctx, 6.9, -1.9, 0.55)
  }
  line(3, -4.6, 8, -4.2, 1.4, '#4a2f1a') // eyebrow
  if (p.mouth === 'open') {
    ctx.fillStyle = '#7a2e22'
    ctx.beginPath()
    ctx.ellipse(6, 5.5, 2, 1.8, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (p.mouth === 'flat') {
    line(4.5, 5.5, 7.5, 5.5, 1.2, '#9a5544')
  } else {
    ctx.strokeStyle = '#9a5544'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(6, 3.6, 2.4, 0.3, Math.PI - 0.3)
    ctx.stroke()
  }
  // wide-brim hat
  const hl = p.hatLift ?? 0
  sphere(ctx, 1, -7 - hl, 15, 3.4, '#8a6a3a')
  {
    const hg = ctx.createLinearGradient(-7, 0, 9, 0)
    hg.addColorStop(0, '#c49a5c')
    hg.addColorStop(0.5, '#9c7a45')
    hg.addColorStop(1, '#6e5230')
    ctx.fillStyle = hg
    roundRect(ctx, -7, -16 - hl, 16, 10, 4)
    ctx.fill()
  }
  ctx.fillStyle = '#4a2f1a'
  ctx.fillRect(-7, -9.5 - hl, 16, 2.5)
  ctx.restore()
  // front arm + what it holds
  const [hx, hy] = arm(p.armF, 0)
  if (p.prop === 'compass' || p.prop === 'compass2') {
    ctx.fillStyle = '#c9a227'
    ctx.beginPath()
    ctx.arc(hx + 2, hy - 2, 4.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f8f9fa'
    ctx.beginPath()
    ctx.arc(hx + 2, hy - 2, 3.2, 0, Math.PI * 2)
    ctx.fill()
    const a = p.prop === 'compass' ? -0.6 : 0.4
    line(hx + 2, hy - 2, hx + 2 + Math.sin(a) * 3, hy - 2 - Math.cos(a) * 3, 1.2, '#c92a2a')
  }
  if (p.prop === 'lantern') {
    const glow = ctx.createRadialGradient(hx + 4, hy + 4, 1, hx + 4, hy + 4, 14)
    glow.addColorStop(0, 'rgba(255,244,190,1)')
    glow.addColorStop(1, 'rgba(255,212,59,0)')
    ctx.fillStyle = glow
    ctx.fillRect(hx - 10, hy - 10, 28, 28)
    ctx.fillStyle = '#3b3b3b'
    ctx.fillRect(hx, hy + 1, 8, 2)
    ctx.fillStyle = '#fff3bf'
    ctx.fillRect(hx + 0.5, hy + 3, 7, 8)
    ctx.fillStyle = '#3b3b3b'
    ctx.fillRect(hx, hy + 11, 8, 2)
  }
}


/** Shared skeleton for the other heroes: same poses, own colours and parts. */
function rig(ctx: Ctx, p: Pose) {
  const lean = p.lean ?? 0
  const look = p.look ?? 1
  const hipX = 36 - lean * 14
  const footDy = (h: number, k: number) => Math.cos(h) * THIGH + Math.cos(h + k) * SHIN
  const hipY = (p.air ? (lean > 0.7 ? 62 : 60) : 102 - Math.max(footDy(...p.back), footDy(...p.front))) + (p.bob ?? 0)
  const spine = 26 + (p.breath ?? 0) * 0.5
  const shX = hipX + Math.sin(lean) * spine
  const shY = hipY - Math.cos(lean) * spine
  const nX = Math.cos(lean)
  const nY = Math.sin(lean)
  const tilt = lean * 0.5 + (p.tilt ?? 0)
  const hdX = shX + Math.sin(tilt) * 12
  const hdY = shY - Math.cos(tilt) * 12 - 1
  const line = (x1: number, y1: number, x2: number, y2: number, w: number, c: string) => {
    ctx.strokeStyle = c
    ctx.lineWidth = w
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  const dot = (x: number, y: number, r: number, c: string) => {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const legPts = ([h, k]: [number, number]) => {
    const [kx, ky] = ext(hipX, hipY, h, THIGH)
    const [fx, fy] = ext(kx, ky, h + k, SHIN)
    return { kx, ky, fx, fy }
  }
  const armPts = ([a, e]: [number, number]) => {
    const [ex, ey] = ext(shX, shY + 2, a, UPPER)
    const [hx, hy] = ext(ex, ey, a + e, FORE)
    return { ex, ey, hx, hy }
  }
  /** torso shape between shoulders and hips (w = half width) */
  const torso = (fill: string | CanvasGradient, wTop = 8, wHip = 8) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.moveTo(shX - nX * wTop, shY - nY * wTop)
    ctx.quadraticCurveTo(shX + nX * (wTop + 3), shY + 6, shX + nX * (wTop + 1), shY + nY * 9 + 4)
    ctx.lineTo(hipX + nX * wHip, hipY + nY * wHip)
    ctx.lineTo(hipX - nX * wHip, hipY - nY * wHip)
    ctx.closePath()
    ctx.fill()
  }
  const eyes = (x: number, y: number, white = '#ffffff', pupil = '#2b1d14') => {
    if (p.eyes === 'closed') return line(x - 2, y, x + 2, y, 1.5, pupil)
    ctx.fillStyle = white
    ctx.beginPath()
    ctx.ellipse(x, y, 2.3, 1.9, 0, 0, Math.PI * 2)
    ctx.fill()
    dot(x + 0.8, y + 0.1, 1.3, pupil)
    glint(ctx, x + 1.3, y - 0.5, 0.55)
  }
  const mouth = (x: number, y: number, c = '#9a5544') => {
    if (p.mouth === 'open') {
      ctx.fillStyle = '#7a2e22'
      ctx.beginPath()
      ctx.ellipse(x, y, 2, 1.8, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (p.mouth === 'flat') line(x - 1.5, y, x + 1.5, y, 1.2, c)
    else {
      ctx.strokeStyle = c
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(x, y - 1.9, 2.4, 0.3, Math.PI - 0.3)
      ctx.stroke()
    }
  }
  const head = (draw: () => void) => {
    ctx.save()
    ctx.translate(hdX, hdY)
    ctx.rotate(tilt * 0.6)
    ctx.scale(look, 1)
    draw()
    ctx.restore()
  }
  const props = (hx: number, hy: number) => {
    if (p.prop === 'compass' || p.prop === 'compass2') {
      dot(hx + 2, hy - 2, 4.5, '#c9a227')
      dot(hx + 2, hy - 2, 3.2, '#f8f9fa')
      const a = p.prop === 'compass' ? -0.6 : 0.4
      line(hx + 2, hy - 2, hx + 2 + Math.sin(a) * 3, hy - 2 - Math.cos(a) * 3, 1.2, '#c92a2a')
    }
    if (p.prop === 'lantern') {
      const glow = ctx.createRadialGradient(hx + 4, hy + 4, 1, hx + 4, hy + 4, 14)
      glow.addColorStop(0, 'rgba(255,244,190,1)')
      glow.addColorStop(1, 'rgba(255,212,59,0)')
      ctx.fillStyle = glow
      ctx.fillRect(hx - 10, hy - 10, 28, 28)
      ctx.fillStyle = '#3b3b3b'
      ctx.fillRect(hx, hy + 1, 8, 2)
      ctx.fillStyle = '#fff3bf'
      ctx.fillRect(hx + 0.5, hy + 3, 7, 8)
      ctx.fillStyle = '#3b3b3b'
      ctx.fillRect(hx, hy + 11, 8, 2)
    }
  }
  return { lean, look, hipX, hipY, shX, shY, nX, nY, tilt, hdX, hdY, line, dot, legPts, armPts, torso, eyes, mouth, head, props, flow: p.flow ?? 3 }
}

/** Ninja girl: navy outfit, long ponytail, headband in the player's colour. */
function drawNinja(ctx: Ctx, p: Pose, accent: string) {
  const R = rig(ctx, p)
  const SKIN = '#f1c7a5'
  const HAIR = '#1f1a24'
  const SUIT = '#2f3352'
  // ponytail + headband tails flowing behind
  const fl = R.flow
  const hx0 = R.hdX - 6
  const hy0 = R.hdY - 5
  ctx.fillStyle = HAIR
  ctx.beginPath()
  ctx.moveTo(hx0, hy0 - 3)
  ctx.quadraticCurveTo(hx0 - 10 - fl * 0.6, hy0 + 2, hx0 - 8 - fl, hy0 + 20 - Math.max(0, fl) * 0.6)
  ctx.quadraticCurveTo(hx0 - 4 - fl * 0.4, hy0 + 8, hx0 + 2, hy0 + 3)
  ctx.closePath()
  ctx.fill()
  R.line(hx0, hy0 - 4, hx0 - 9 - fl * 0.8, hy0 - 1 + Math.max(0, 6 - fl) * 0.8, 2.6, shade(accent, -0.1))
  R.line(hx0, hy0 - 3, hx0 - 7 - fl * 0.6, hy0 + 4 + Math.max(0, 6 - fl) * 0.6, 2.6, shade(accent, -0.25))
  const limb = (pts: ReturnType<typeof R.legPts>, dark: number) => {
    tube(ctx, R.hipX, R.hipY, pts.kx, pts.ky, 9, shade(SUIT, dark))
    tube(ctx, pts.kx, pts.ky, pts.fx, pts.fy, 7.5, shade(SUIT, dark))
    // wrapped shin + split-toe boot
    tube(ctx, pts.kx + (pts.fx - pts.kx) * 0.45, pts.ky + (pts.fy - pts.ky) * 0.45, pts.fx, pts.fy - 3, 7.5, shade('#d9d4c7', dark))
    boot(ctx, pts.fx - 5, pts.fy - 5, 13, 6.5, shade('#2a2a38', dark))
  }
  const arm = (a: [number, number], dark: number) => {
    const q = R.armPts(a)
    tube(ctx, R.shX, R.shY + 2, q.ex, q.ey, 8, shade(SUIT, dark))
    tube(ctx, q.ex, q.ey, q.hx, q.hy, 6.5, shade(SUIT, dark - 0.08))
    tube(ctx, q.ex + (q.hx - q.ex) * 0.5, q.ey + (q.hy - q.ey) * 0.5, q.hx, q.hy, 6.8, shade('#d9d4c7', dark))
    sphere(ctx, q.hx, q.hy, 3.5, 3.5, shade(SKIN, dark))
    return q
  }
  arm(p.armB, -0.3)
  limb(R.legPts(p.back), -0.3)
  // small scroll on the back
  ctx.fillStyle = '#e9d8a6'
  roundRect(ctx, R.shX - R.nX * 11 - 3, R.shY + 2, 6, 16, 3)
  ctx.fill()
  R.line(R.shX - R.nX * 11, R.shY + 2, R.shX - R.nX * 11, R.shY + 18, 1.4, '#b5651d')
  const g = ctx.createLinearGradient(R.hipX - 9, 0, R.hipX + 11, 0)
  g.addColorStop(0, shade(SUIT, -0.3))
  g.addColorStop(0.55, shade(SUIT, 0.18))
  g.addColorStop(1, shade(SUIT, -0.05))
  R.torso(g, 7.5, 7.5)
  // crossed collar + sash in the player's colour
  R.line(R.shX + R.nX * 6, R.shY + 1, R.shX + R.nX * 1, R.shY + 10, 2.5, '#d9d4c7')
  R.line(R.hipX - R.nX * 8, R.hipY - R.nY * 8 - 2, R.hipX + R.nX * 8, R.hipY + R.nY * 8 - 2, 5, accent)
  R.line(R.hipX - R.nX * 7, R.hipY - 1, R.hipX - R.nX * 12, R.hipY + 8, 3, shade(accent, -0.2))
  limb(R.legPts(p.front), 0)
  R.line(R.shX, R.shY, R.hdX - Math.sin(R.tilt) * 2, R.hdY + 6, 5.5, shade(SKIN, -0.1))
  R.head(() => {
    sphere(ctx, 0, 0, 9.6, 9.6, SKIN)
    // hair: top, back and side bangs
    ctx.fillStyle = HAIR
    ctx.beginPath()
    ctx.ellipse(-2, -4, 10, 7.5, 0.1, Math.PI, Math.PI * 2.05)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(-5, 0, 6, 9, 0.15, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(4, -7)
    ctx.lineTo(9, -3)
    ctx.lineTo(3, -3)
    ctx.fill()
    // headband with a metal plate
    ctx.fillStyle = accent
    ctx.fillRect(-9, -7.5 - (p.hatLift ?? 0) * 0.3, 19, 3.6)
    ctx.fillStyle = '#ced4da'
    roundRect(ctx, 2, -8 - (p.hatLift ?? 0) * 0.3, 7, 4.6, 1.2)
    ctx.fill()
    R.eyes(5.6, -0.8, '#ffffff', '#3b2a4a')
    R.line(3.6, -3.4, 7.8, -3.8, 1.2, HAIR)
    R.dot(7.5, 3.5, 1.4, 'rgba(240,120,120,0.45)')
    R.mouth(6, 5.4)
  })
  const q = arm(p.armF, 0)
  R.props(q.hx, q.hy)
}

/** Little robot: round metal body, screen face, antenna light in the player's colour. */
function drawRobot(ctx: Ctx, p: Pose, accent: string) {
  const R = rig(ctx, p)
  const METAL = '#9aa5b4'
  const DARK = '#5b6676'
  const limb = (pts: ReturnType<typeof R.legPts>, dark: number) => {
    tube(ctx, R.hipX, R.hipY, pts.kx, pts.ky, 6, shade(DARK, dark))
    tube(ctx, pts.kx, pts.ky, pts.fx, pts.fy, 6, shade(DARK, dark))
    sphere(ctx, pts.kx, pts.ky, 4, 4, shade(METAL, dark))
    boot(ctx, pts.fx - 6, pts.fy - 6, 15, 7, shade(METAL, dark))
    ctx.fillStyle = shade(accent, dark)
    ctx.fillRect(pts.fx - 5, pts.fy - 1.5, 13, 1.6)
  }
  const arm = (a: [number, number], dark: number) => {
    const q = R.armPts(a)
    tube(ctx, R.shX, R.shY + 2, q.ex, q.ey, 5.5, shade(DARK, dark))
    tube(ctx, q.ex, q.ey, q.hx, q.hy, 5.5, shade(DARK, dark))
    sphere(ctx, q.ex, q.ey, 3.4, 3.4, shade(METAL, dark))
    sphere(ctx, q.hx, q.hy, 4, 4, shade(METAL, dark))
    R.dot(q.hx + 1.5, q.hy + 1, 1.5, shade(DARK, dark))
    return q
  }
  arm(p.armB, -0.3)
  limb(R.legPts(p.back), -0.3)
  // jet pack
  ctx.fillStyle = '#6c7a89'
  roundRect(ctx, R.shX - R.nX * 13 - 5, R.shY + 2, 8, 17, 3)
  ctx.fill()
  if (p.air) {
    ctx.fillStyle = 'rgba(255,170,60,0.85)'
    ctx.beginPath()
    ctx.moveTo(R.shX - R.nX * 13 - 4, R.shY + 19)
    ctx.lineTo(R.shX - R.nX * 13 - 1, R.shY + 28)
    ctx.lineTo(R.shX - R.nX * 13 + 2, R.shY + 19)
    ctx.fill()
  }
  // round body with a chest light
  const cx = (R.shX + R.hipX) / 2
  const cy = (R.shY + R.hipY) / 2 + 1
  const g = ctx.createRadialGradient(cx + 3, cy - 4, 2, cx, cy, 16)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.25, '#d5dce5')
  g.addColorStop(0.75, METAL)
  g.addColorStop(1, '#6b7787')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(cx, cy, 11.5, 15, R.lean, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = DARK
  ctx.lineWidth = 1.5
  ctx.stroke()
  R.dot(cx + R.nX * 3, cy - 2, 3.6, '#20252c')
  R.dot(cx + R.nX * 3, cy - 2, 2.4, p.eyes === 'closed' ? shade(accent, -0.4) : accent)
  ctx.fillStyle = DARK
  for (let i = 0; i < 3; i++) ctx.fillRect(cx + R.nX * 2 - 4 + i * 3, cy + 6, 2, 3)
  limb(R.legPts(p.front), 0)
  R.line(R.shX, R.shY, R.hdX, R.hdY + 7, 4, DARK)
  R.head(() => {
    // antenna (rises when the "hat" is lifted)
    const al = p.hatLift ?? 0
    R.line(-1, -9, -2, -17 - al, 1.6, DARK)
    R.dot(-2, -18 - al, 2.6, accent)
    {
      const hg = ctx.createRadialGradient(-4, -6, 1, 0, 0, 16)
      hg.addColorStop(0, '#ffffff')
      hg.addColorStop(0.3, '#d5dce5')
      hg.addColorStop(1, '#6b7787')
      ctx.fillStyle = hg
    }
    roundRect(ctx, -10, -10, 21, 19, 6)
    ctx.fill()
    ctx.strokeStyle = DARK
    ctx.lineWidth = 1.4
    ctx.stroke()
    // screen face
    ctx.fillStyle = '#1c2530'
    roundRect(ctx, -3, -6.5, 12.5, 12, 4)
    ctx.fill()
    const eye = '#7cf0ff'
    if (p.eyes === 'closed') R.line(3.2, -1.5, 7.6, -1.5, 1.6, eye)
    else {
      ctx.fillStyle = eye
      roundRect(ctx, 2.8, -3.6, 2.4, 4, 1)
      ctx.fill()
      roundRect(ctx, 6.4, -3.6, 2.4, 4, 1)
      ctx.fill()
    }
    if (p.mouth === 'open') R.dot(5.6, 3, 1.5, eye)
    else R.line(4, 2.8, 7.4, 2.8, 1.2, eye)
    R.dot(-5.5, 0, 2.2, DARK) // ear bolt
  })
  const q = arm(p.armF, 0)
  R.props(q.hx, q.hy)
}

/** Samurai fox: orange fur, white kimono, indigo hakama, katana, bushy tail. */
function drawFox(ctx: Ctx, p: Pose, accent: string) {
  const R = rig(ctx, p)
  const FUR = '#e8772e'
  const CREAM = '#fff4e6'
  const HAKAMA = '#3b4a8c'
  // bushy tail behind
  const fl = R.flow
  const tx = R.hipX - R.nX * 7
  const ty = R.hipY - 2
  ctx.fillStyle = FUR
  ctx.beginPath()
  ctx.moveTo(tx, ty - 4)
  ctx.quadraticCurveTo(tx - 16 - fl * 0.5, ty - 14 + fl * 0.3, tx - 20 - fl * 0.6, ty - 2 + Math.max(0, fl) * 0.2)
  ctx.quadraticCurveTo(tx - 12, ty + 8, tx, ty + 4)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = CREAM
  ctx.beginPath()
  ctx.ellipse(tx - 18 - fl * 0.55, ty - 3 + Math.max(0, fl) * 0.15, 4.5, 3.5, -0.4, 0, Math.PI * 2)
  ctx.fill()
  const limb = (pts: ReturnType<typeof R.legPts>, dark: number) => {
    tube(ctx, R.hipX, R.hipY, pts.kx, pts.ky, 12, shade(HAKAMA, dark))
    tube(ctx, pts.kx, pts.ky, pts.fx, pts.fy - 2, 10, shade(HAKAMA, dark))
    // fur paw + sandal
    boot(ctx, pts.fx - 4, pts.fy - 6, 11, 6, shade(FUR, dark))
    ctx.fillStyle = shade('#6b4423', dark)
    ctx.fillRect(pts.fx - 5, pts.fy - 1, 14, 2)
  }
  const arm = (a: [number, number], dark: number) => {
    const q = R.armPts(a)
    tube(ctx, R.shX, R.shY + 2, q.ex, q.ey, 9.5, shade(CREAM, dark - 0.08))
    tube(ctx, q.ex, q.ey, q.hx, q.hy, 6, shade(FUR, dark))
    sphere(ctx, q.hx, q.hy, 3.9, 3.9, shade(FUR, dark))
    return q
  }
  arm(p.armB, -0.3)
  limb(R.legPts(p.back), -0.3)
  // katana at the hip (behind the body)
  const kx = R.hipX - R.nX * 4
  R.line(kx + 10, R.hipY - 6, kx - 16, R.hipY + 4, 3.4, '#1f1f28')
  R.line(kx + 10, R.hipY - 6, kx + 16, R.hipY - 8.5, 3, '#8a5a2b')
  R.dot(kx + 9.5, R.hipY - 6, 2.4, '#c9a227')
  const g = ctx.createLinearGradient(R.hipX - 9, 0, R.hipX + 11, 0)
  g.addColorStop(0, '#b9c0c9')
  g.addColorStop(0.6, '#ffffff')
  g.addColorStop(1, '#e3e7ec')
  R.torso(g, 8.5, 8)
  R.line(R.shX + R.nX * 7, R.shY, R.shX - R.nX * 1, R.shY + 12, 2.2, FUR)
  // obi belt in the player's colour
  R.line(R.hipX - R.nX * 8.5, R.hipY - R.nY * 8 - 2, R.hipX + R.nX * 8.5, R.hipY + R.nY * 8 - 2, 5.5, accent)
  limb(R.legPts(p.front), 0)
  R.line(R.shX, R.shY, R.hdX - Math.sin(R.tilt) * 2, R.hdY + 6, 6, FUR)
  R.head(() => {
    // ears
    const al = (p.hatLift ?? 0) * 0.6
    for (const [ex, sz] of [[-5, 1], [2, 0.9]] as [number, number][]) {
      ctx.fillStyle = FUR
      ctx.beginPath()
      ctx.moveTo(ex - 4 * sz, -6)
      ctx.lineTo(ex + 0.5, -17 * sz - al)
      ctx.lineTo(ex + 5 * sz, -6)
      ctx.fill()
      ctx.fillStyle = '#3b2a1e'
      ctx.beginPath()
      ctx.moveTo(ex - 1.4 * sz, -13 * sz - al)
      ctx.lineTo(ex + 0.5, -17 * sz - al)
      ctx.lineTo(ex + 2.4 * sz, -13 * sz - al)
      ctx.fill()
    }
    sphere(ctx, 0, 0, 9.5, 9.5, FUR)
    // long snout + cream cheeks
    ctx.fillStyle = CREAM
    ctx.beginPath()
    ctx.moveTo(1, 1)
    ctx.quadraticCurveTo(8, -2, 15, 3)
    ctx.quadraticCurveTo(9, 9, 0, 8)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = FUR
    ctx.beginPath()
    ctx.moveTo(1, -1)
    ctx.quadraticCurveTo(9, -4, 15, 2.5)
    ctx.quadraticCurveTo(8, 0.5, 1, 2)
    ctx.closePath()
    ctx.fill()
    sphere(ctx, 15, 2.6, 1.9, 1.9, '#3a302a')
    R.eyes(5, -2.6, '#fff8e1', '#2b1d14')
    R.line(2.8, -5.4, 7, -5.2, 1.2, '#7a3b12')
    if (p.mouth === 'open') R.dot(9.5, 6, 1.6, '#7a2e22')
    else R.line(7, 6, 11, 5.6, 1, '#7a3b12')
    // headband
    ctx.fillStyle = accent
    ctx.fillRect(-9, -6.5, 15, 2.6)
  })
  const q = arm(p.armF, 0)
  R.props(q.hx, q.hy)
}

const DRAW: Record<HeroKind, (ctx: Ctx, p: Pose, accent: string) => void> = {
  explorer: drawExplorer,
  ninja: drawNinja,
  robot: drawRobot,
  fox: drawFox,
}

/** The treasure explorer (faces right). The scarf uses the player's colour. */
export function makeHero(scene: Phaser.Scene, key: string, color: string, kind: HeroKind = 'explorer') {
  const poses = heroPoses()
  canvasTex(scene, key, HERO_W * HERO_FRAMES, HERO_H, (ctx) => {
    poses.forEach((p, f) => {
      ctx.save()
      ctx.translate(f * HERO_W, 0)
      ctx.beginPath()
      ctx.rect(0, 0, HERO_W, HERO_H)
      ctx.clip()
      DRAW[kind](ctx, p, color)
      ctx.restore()
    })
  })
  const tex = scene.textures.get(key)
  for (let f = 0; f < HERO_FRAMES; f++) tex.add(f, 0, f * HERO_W, 0, HERO_W, HERO_H)
}

function drawDeco(ctx: Ctx, kind: DecoKind, w: number, h: number) {
  const g = (c: string) => (ctx.fillStyle = c)
  const circle = (x: number, y: number, r: number) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const trunk = (x: number, top: number, wid: number) => {
    g('#7a4a24')
    ctx.fillRect(x - wid / 2, top, wid, h - top)
    g('#653c1c')
    ctx.fillRect(x - wid / 2, top, wid / 3, h - top)
  }
  const cx = w / 2
  switch (kind) {
    case 'tree':
      trunk(cx, h * 0.5, 18)
      g('#3e9e3a')
      circle(cx, h * 0.32, 52)
      circle(cx - 40, h * 0.45, 36)
      circle(cx + 40, h * 0.45, 36)
      g('#5ec254')
      circle(cx - 14, h * 0.25, 30)
      circle(cx + 22, h * 0.36, 22)
      break
    case 'pine':
    case 'snowpine':
      trunk(cx, h * 0.75, 14)
      for (let i = 0; i < 4; i++) {
        g(i % 2 ? '#2f7d4f' : '#378f5a')
        ctx.beginPath()
        const top = h * 0.05 + i * h * 0.17
        ctx.moveTo(cx, top)
        ctx.lineTo(cx - 30 - i * 12, top + h * 0.26)
        ctx.lineTo(cx + 30 + i * 12, top + h * 0.26)
        ctx.fill()
        if (kind === 'snowpine') {
          g('#f4f9ff')
          ctx.beginPath()
          ctx.moveTo(cx, top)
          ctx.lineTo(cx - 14 - i * 5, top + h * 0.1)
          ctx.lineTo(cx + 14 + i * 5, top + h * 0.1)
          ctx.fill()
        }
      }
      break
    case 'sakura':
      trunk(cx, h * 0.5, 16)
      g('#f7a8c4')
      circle(cx, h * 0.32, 48)
      circle(cx - 38, h * 0.45, 32)
      circle(cx + 38, h * 0.45, 32)
      g('#ffc6da')
      circle(cx - 12, h * 0.25, 26)
      circle(cx + 20, h * 0.38, 18)
      g('#ffffff')
      for (let i = 0; i < 14; i++) circle(cx - 50 + ((i * 37) % 100), h * 0.15 + ((i * 53) % 90), 3)
      break
    case 'bush':
      g('#4aa843')
      circle(cx - 18, h - 18, 20)
      circle(cx + 18, h - 18, 20)
      circle(cx, h - 28, 24)
      g('#6cc95c')
      circle(cx - 6, h - 34, 10)
      break
    case 'flower':
      for (let i = 0; i < 3; i++) {
        const fx = 10 + i * 14
        g('#3e9e3a')
        ctx.fillRect(fx - 1, h - 22, 3, 22)
        g(['#ff6b8a', '#ffd43b', '#b197fc'][i])
        circle(fx, h - 24, 6)
        g('#fff3bf')
        circle(fx, h - 24, 2.5)
      }
      break
    case 'house': {
      // walls + door + window (the red roof is walk-on tiles above)
      g('#fff7e8')
      ctx.fillRect(6, 10, w - 12, h - 10)
      g('#e9dcc4')
      ctx.fillRect(6, 10, w - 12, 8)
      g('#8b5a2b')
      roundRect(ctx, cx - 18, h - 70, 36, 70, 6)
      ctx.fill()
      g('#f5c542')
      circle(cx + 10, h - 34, 3)
      g('#9fd8ff')
      ctx.fillRect(22, 40, 40, 34)
      ctx.fillRect(w - 62, 40, 40, 34)
      g('#8b5a2b')
      ctx.fillRect(41, 40, 3, 34)
      ctx.fillRect(w - 43, 40, 3, 34)
      break
    }
    case 'fence':
      g('#d9a066')
      ctx.fillRect(4, h - 30, w - 8, 6)
      ctx.fillRect(4, h - 16, w - 8, 6)
      for (let fx = 6; fx < w; fx += 16) ctx.fillRect(fx, h - 40, 7, 40)
      break
    case 'crop':
      for (let i = 0; i < 3; i++) {
        const fx = 8 + i * 16
        g('#4f9a2f')
        ctx.fillRect(fx, h - 30, 4, 30)
        g('#f2b632')
        circle(fx + 2, h - 34, 6)
        g('#7cc142')
        ctx.beginPath()
        ctx.ellipse(fx + 8, h - 16, 7, 3, -0.5, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    case 'rock':
      g('#8e96a8')
      ctx.beginPath()
      ctx.ellipse(cx, h - 14, w / 2 - 4, 16, 0, Math.PI, 0)
      ctx.fill()
      g('#a7aec0')
      ctx.beginPath()
      ctx.ellipse(cx - 6, h - 20, 10, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'lantern':
      g('#3b2a1a')
      ctx.fillRect(cx - 3, 30, 6, h - 30)
      g('#e03131')
      roundRect(ctx, cx - 14, 6, 28, 30, 10)
      ctx.fill()
      g('#ffd8a8')
      ctx.fillRect(cx - 8, 14, 16, 3)
      ctx.fillRect(cx - 8, 24, 16, 3)
      g('#3b2a1a')
      ctx.fillRect(cx - 9, 2, 18, 5)
      break
    case 'torii':
      g('#e8590c')
      ctx.fillRect(18, 30, 14, h - 30)
      ctx.fillRect(w - 32, 30, 14, h - 30)
      ctx.fillRect(4, 18, w - 8, 14)
      ctx.fillRect(14, 48, w - 28, 10)
      g('#212529')
      ctx.fillRect(0, 10, w, 10)
      break
    case 'flag':
      g('#5c3d1e')
      ctx.fillRect(4, 0, 5, h)
      g('#e03131')
      ctx.beginPath()
      ctx.moveTo(9, 4)
      ctx.lineTo(w - 2, 18)
      ctx.lineTo(9, 32)
      ctx.fill()
      g('#ffffff')
      circle(24, 18, 6)
      break
    case 'crystal':
      for (const [dx, hh, col] of [
        [-12, 0.7, '#9775fa'],
        [10, 0.55, '#66d9e8'],
        [0, 0.95, '#b197fc'],
      ] as [number, number, string][]) {
        g(col)
        ctx.beginPath()
        ctx.moveTo(cx + dx, h - h * hh)
        ctx.lineTo(cx + dx + 9, h)
        ctx.lineTo(cx + dx - 9, h)
        ctx.fill()
        g('rgba(255,255,255,0.5)')
        ctx.fillRect(cx + dx - 2, h - h * hh + 10, 3, h * hh * 0.5)
      }
      break
    case 'mushroom':
      g('#fff3e0')
      ctx.fillRect(cx - 5, h - 20, 10, 20)
      g('#e03131')
      ctx.beginPath()
      ctx.ellipse(cx, h - 20, 18, 12, 0, Math.PI, 0)
      ctx.fill()
      g('#ffffff')
      circle(cx - 7, h - 25, 3)
      circle(cx + 6, h - 27, 3)
      break
    case 'boat':
      g('#8b5a2b')
      ctx.beginPath()
      ctx.moveTo(4, h - 24)
      ctx.lineTo(w - 4, h - 24)
      ctx.lineTo(w - 18, h - 2)
      ctx.lineTo(18, h - 2)
      ctx.fill()
      g('#5c3d1e')
      ctx.fillRect(cx - 2, 8, 4, h - 32)
      g('#fff8e1')
      ctx.beginPath()
      ctx.moveTo(cx + 2, 10)
      ctx.lineTo(cx + 34, h - 30)
      ctx.lineTo(cx + 2, h - 30)
      ctx.fill()
      break
    case 'sign':
      g('#7a4a24')
      ctx.fillRect(cx - 3, 24, 6, h - 24)
      g('#d9a066')
      roundRect(ctx, 4, 4, w - 8, 28, 5)
      ctx.fill()
      g('#5c3d1e')
      ctx.font = 'bold 16px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('→ 冒険', cx, 24)
      break
    case 'tower':
      break
    case 'torch':
      g('#5c3d1e')
      ctx.fillRect(cx - 3, 18, 6, h - 18)
      g('#ff922b')
      circle(cx, 14, 9)
      g('#ffd43b')
      circle(cx, 16, 5)
      break
    case 'windmill': {
      // tapered white-plaster tower, wooden roof, door + window (blades are separate)
      g('#e9e1d2')
      ctx.beginPath()
      ctx.moveTo(cx - 52, h)
      ctx.lineTo(cx - 30, 58)
      ctx.lineTo(cx + 30, 58)
      ctx.lineTo(cx + 52, h)
      ctx.fill()
      g('#cfc4b0')
      ctx.beginPath()
      ctx.moveTo(cx + 10, h)
      ctx.lineTo(cx + 8, 58)
      ctx.lineTo(cx + 30, 58)
      ctx.lineTo(cx + 52, h)
      ctx.fill()
      g('#8a5a32')
      ctx.beginPath()
      ctx.moveTo(cx - 40, 62)
      ctx.lineTo(cx, 14)
      ctx.lineTo(cx + 40, 62)
      ctx.fill()
      g('#6e4524')
      ctx.fillRect(cx - 40, 58, 80, 6)
      g('#6b4423')
      roundRect(ctx, cx - 14, h - 44, 28, 44, 12)
      ctx.fill()
      g('#7fb8e6')
      roundRect(ctx, cx - 10, 92, 20, 22, 8)
      ctx.fill()
      g('#5b3a1f')
      ctx.fillRect(cx - 1, 92, 2, 22)
      break
    }
    case 'watchtower': {
      // round stone tower, wooden lookout, red cone roof + flag
      const tw = 64
      g('#a7a39a')
      ctx.fillRect(cx - tw / 2, 96, tw, h - 96)
      g('#8f8b82')
      for (let y = 104; y < h; y += 16) for (let x = (y / 16) % 2 ? 0 : 10; x < tw; x += 20) ctx.fillRect(cx - tw / 2 + x, y, 2, 14)
      for (let y = 102; y < h; y += 16) ctx.fillRect(cx - tw / 2, y, tw, 2)
      g('#7e7a71')
      ctx.fillRect(cx + tw / 2 - 14, 96, 14, h - 96)
      g('#3b2f2a')
      roundRect(ctx, cx - 9, 140, 18, 28, 9)
      ctx.fill()
      g('#8a5a32')
      ctx.fillRect(cx - 44, 80, 88, 18)
      g('#6e4524')
      for (let x = -40; x <= 40; x += 16) ctx.fillRect(cx + x - 2, 62, 4, 20)
      ctx.fillRect(cx - 44, 60, 88, 5)
      g('#d64534')
      ctx.beginPath()
      ctx.moveTo(cx - 50, 62)
      ctx.lineTo(cx, 12)
      ctx.lineTo(cx + 50, 62)
      ctx.fill()
      g('#b3392b')
      ctx.beginPath()
      ctx.moveTo(cx, 12)
      ctx.lineTo(cx + 50, 62)
      ctx.lineTo(cx + 14, 62)
      ctx.fill()
      g('#5b3a1f')
      ctx.fillRect(cx - 1, 0, 3, 14)
      g('#e03131')
      ctx.beginPath()
      ctx.moveTo(cx + 2, 1)
      ctx.lineTo(cx + 22, 5)
      ctx.lineTo(cx + 2, 10)
      ctx.fill()
      break
    }
    case 'vine': {
      // hangs from the top edge down
      ctx.strokeStyle = '#3f8f35'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(cx, 0)
      for (let y = 0; y <= h - 6; y += 8) ctx.lineTo(cx + Math.sin(y / 14) * 6, y)
      ctx.stroke()
      for (let y = 10; y < h - 6; y += 14) {
        const x = cx + Math.sin(y / 14) * 6
        g(y % 28 ? '#5cb84a' : '#4aa33d')
        ctx.beginPath()
        ctx.ellipse(x + (y % 28 ? 6 : -6), y, 6, 3.5, y % 28 ? 0.5 : -0.5, 0, Math.PI * 2)
        ctx.fill()
      }
      g('#ff8fab')
      circle(cx + 3, h - 30, 3)
      break
    }
    case 'rail': {
      // rope bridge: a post on the left and two sagging ropes to the next post
      g('#6e4524')
      ctx.fillRect(2, 8, 6, h - 8)
      g('#8a5a32')
      ctx.fillRect(2, 8, 3, h - 8)
      ctx.strokeStyle = '#c9a26b'
      ctx.lineWidth = 2.5
      for (const y0 of [10, 24]) {
        ctx.beginPath()
        ctx.moveTo(5, y0)
        ctx.quadraticCurveTo(30, y0 + 10, 55, y0)
        ctx.stroke()
      }
      break
    }
    case 'well':
      g('#868e96')
      roundRect(ctx, 6, h - 34, w - 12, 34, 6)
      ctx.fill()
      g('#5c3d1e')
      ctx.fillRect(10, 10, 6, h - 40)
      ctx.fillRect(w - 16, 10, 6, h - 40)
      g('#c0392b')
      ctx.fillRect(2, 4, w - 4, 10)
      break
  }
}

export const DECO_SIZE: Record<DecoKind, [number, number]> = {
  tree: [180, 240],
  pine: [140, 230],
  snowpine: [140, 230],
  sakura: [170, 220],
  bush: [90, 60],
  flower: [48, 40],
  house: [250, 200],
  fence: [100, 44],
  crop: [56, 48],
  rock: [80, 40],
  lantern: [40, 110],
  torii: [160, 170],
  flag: [60, 70],
  crystal: [60, 70],
  mushroom: [40, 34],
  boat: [130, 110],
  sign: [80, 70],
  tower: [10, 10],
  torch: [24, 60],
  well: [70, 100],
  windmill: [150, 230],
  watchtower: [120, 260],
  vine: [36, 160],
  rail: [50, 44],
}

/** oni colours: the red roaming oni, and the guards of the 4 Energy Gates */
const ONI_COLORS: [string, { body: string; limb: string; belly: string; boot: string; hand: string; line: string; mouth: string }][] = [
  ['oni', { body: '#e04434', limb: '#d63a2f', belly: '#f07b68', boot: '#8a1f17', hand: '#c8322a', line: '#3a0d0d', mouth: '#5a0d0d' }],
  ['oni-water', { body: '#3d7bd9', limb: '#346fc9', belly: '#86b6f2', boot: '#1d3f7a', hand: '#2f63b5', line: '#0d1f3a', mouth: '#0d2a5a' }],
  ['oni-forest', { body: '#3fa65a', limb: '#379650', belly: '#8ed6a0', boot: '#1d5a2c', hand: '#2f8445', line: '#0d2a14', mouth: '#0d3a1a' }],
  ['oni-thunder', { body: '#8a5ad9', limb: '#7c4ec9', belly: '#c3a6f2', boot: '#43207a', hand: '#6f45b5', line: '#22103a', mouth: '#2f0d5a' }],
]

export function makeTextures(scene: Phaser.Scene) {
  // tileset atlas: one row of tiles
  // tileset atlas with a 1 px copied border around every tile ("extruded"),
  // so no thin lines show between tiles when the camera zooms
  const P = TILE + 2
  canvasTex(scene, 'tiles', P * TILE_COUNT, P, (ctx) => {
    for (let i = 0; i < TILE_COUNT; i++) {
      ctx.save()
      ctx.translate(i * P + 1 - i * TILE, 1)
      ctx.beginPath()
      ctx.rect(i * TILE, 0, TILE, TILE)
      ctx.clip()
      drawTile(ctx, i, i * TILE)
      ctx.restore()
      const x = i * P + 1
      ctx.drawImage(ctx.canvas, x, 1, 1, TILE, x - 1, 1, 1, TILE)
      ctx.drawImage(ctx.canvas, x + TILE - 1, 1, 1, TILE, x + TILE, 1, 1, TILE)
      ctx.drawImage(ctx.canvas, x - 1, 1, P, 1, x - 1, 0, P, 1)
      ctx.drawImage(ctx.canvas, x - 1, TILE, P, 1, x - 1, TILE + 1, P, 1)
    }
  })
  for (const kind of Object.keys(DECO_SIZE) as DecoKind[]) {
    const [w, h] = DECO_SIZE[kind]
    canvasTex(scene, `deco-${kind}`, w, h, (ctx) => drawDeco(ctx, kind, w, h))
  }
  // windmill sails (turned by the world scene)
  canvasTex(scene, 'windmill-blades', 200, 200, (ctx) => {
    ctx.translate(100, 100)
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2)
      ctx.fillStyle = '#6e4524'
      ctx.fillRect(-3, 0, 6, 96)
      ctx.fillStyle = 'rgba(245,238,222,0.95)'
      ctx.fillRect(4, 22, 22, 72)
      ctx.strokeStyle = '#8a5a32'
      ctx.lineWidth = 1.5
      for (let y = 30; y < 94; y += 12) {
        ctx.beginPath()
        ctx.moveTo(4, y)
        ctx.lineTo(26, y)
        ctx.stroke()
      }
    }
    ctx.fillStyle = '#5b3a1f'
    ctx.beginPath()
    ctx.arc(0, 0, 9, 0, Math.PI * 2)
    ctx.fill()
  })
  // parallax layers (tiled horizontally)
  canvasTex(scene, 'bg-mountains', 1024, 360, (ctx) => {
    // two ranges of snowy peaks: far (pale) and near (blue), shaded sides
    const range = (base: string, shadeC: string, peaks: [number, number][], snow: boolean) => {
      ctx.fillStyle = base
      ctx.beginPath()
      ctx.moveTo(0, 360)
      for (const [px, py] of peaks) ctx.lineTo(px, py)
      ctx.lineTo(1024, 360)
      ctx.fill()
      for (let i = 1; i < peaks.length - 1; i++) {
        const [px, py] = peaks[i]
        const [nx, ny] = peaks[i + 1]
        if (py > peaks[i - 1][1] || py > ny) continue
        ctx.fillStyle = shadeC
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(nx, ny)
        ctx.lineTo(nx, 360)
        ctx.lineTo(px + 12, 360)
        ctx.fill()
        if (snow) {
          ctx.fillStyle = '#f4f8fc'
          ctx.beginPath()
          ctx.moveTo(px, py)
          ctx.lineTo(px - 38, py + 46)
          ctx.lineTo(px - 18, py + 38)
          ctx.lineTo(px - 4, py + 52)
          ctx.lineTo(px + 14, py + 36)
          ctx.lineTo(px + 34, py + 44)
          ctx.fill()
        }
      }
    }
    range('#c3d4ea', '#b1c4de', [[0, 230], [110, 130], [230, 210], [340, 100], [470, 200], [590, 120], [720, 220], [850, 90], [960, 200], [1024, 230]], true)
    range('#8fa9cf', '#7b96bf', [[0, 300], [70, 210], [190, 290], [300, 180], [420, 280], [520, 200], [640, 300], [760, 170], [880, 280], [1024, 300]], true)
    ctx.clearRect(0, 357, 1024, 3) // hidden by the next layer; stops a wrap line at the top
  })
  canvasTex(scene, 'bg-forest', 1024, 240, (ctx) => {
    // misty pine forest silhouettes, two rows
    const pines = (y0: number, color: string, step: number, size: number, seed: number) => {
      ctx.fillStyle = color
      for (let x = -20, i = 0; x < 1044; x += step, i++) {
        const h = size * (0.7 + (((i * 37 + seed) % 11) / 11) * 0.6)
        ctx.beginPath()
        ctx.moveTo(x, y0 - h)
        ctx.lineTo(x - h * 0.32, y0)
        ctx.lineTo(x + h * 0.32, y0)
        ctx.fill()
      }
      ctx.fillRect(0, y0 - 2, 1024, 240 - y0 + 2)
    }
    pines(150, '#6f9ab0', 26, 90, 3)
    pines(200, '#4f7f8f', 34, 110, 7)
    ctx.clearRect(0, 237, 1024, 3)
  })
  canvasTex(scene, 'balloon', 70, 100, (ctx) => {
    ctx.strokeStyle = '#6b4423'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(22, 62)
    ctx.lineTo(28, 84)
    ctx.moveTo(48, 62)
    ctx.lineTo(42, 84)
    ctx.stroke()
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#e03131'
      ctx.beginPath()
      ctx.ellipse(35, 34, 32 - i * 5.5, 32, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#8a5a32'
    ctx.fillRect(26, 84, 18, 13)
  })
  canvasTex(scene, 'bg-hills', 1024, 260, (ctx) => {
    ctx.fillStyle = '#7fbf7a'
    ctx.beginPath()
    ctx.moveTo(0, 260)
    for (let x = 0; x <= 1024; x += 8) ctx.lineTo(x, 120 + 40 * Math.sin((x / 1024) * Math.PI * 4) + 18 * Math.sin((x / 1024) * Math.PI * 10))
    ctx.lineTo(1024, 260)
    ctx.fill()
    ctx.fillStyle = '#5ea85a'
    for (let x = 30; x < 1024; x += 90) {
      ctx.beginPath()
      ctx.arc(x, 150 + 30 * Math.sin(x / 80), 22, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  canvasTex(scene, 'cloud', 220, 90, (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    for (const [x, y, r] of [
      [50, 55, 32],
      [95, 38, 40],
      [145, 50, 34],
      [180, 62, 24],
    ]) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  canvasTex(scene, 'water', 100, 100, (ctx) => {
    ctx.fillStyle = 'rgba(56,150,230,0.72)'
    ctx.fillRect(0, 0, 100, 100)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    for (let y = 8; y < 100; y += 22)
      for (let x = (y * 7) % 30; x < 100; x += 40) ctx.fillRect(x, y, 18, 3)
  })
  canvasTex(scene, 'lava', 100, 100, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 100)
    g.addColorStop(0, '#ffd43b')
    g.addColorStop(0.18, '#ff8c1a')
    g.addColorStop(0.6, '#e8400c')
    g.addColorStop(1, '#8a1c06')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 100, 100)
    ctx.fillStyle = 'rgba(255,236,150,0.7)'
    for (const [x, y, r] of [[18, 30, 5], [62, 52, 7], [84, 22, 4], [40, 74, 6], [8, 86, 3]]) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(255,255,200,0.55)'
    for (let x = 0; x < 100; x += 25) ctx.fillRect(x + 4, 3, 14, 3)
  })
  canvasTex(scene, 'waterfall', 100, 100, (ctx) => {
    ctx.fillStyle = 'rgba(120,200,255,0.85)'
    ctx.fillRect(0, 0, 100, 100)
    ctx.fillStyle = 'rgba(255,255,255,0.6)'
    for (let x = 4; x < 100; x += 14) for (let y = (x * 13) % 40; y < 100; y += 36) ctx.fillRect(x, y, 4, 22)
  })
  // treasure chest (closed / open) and the magic orb
  const chest = (ctx: Ctx, open: boolean) => {
    ctx.fillStyle = '#8a4b1c'
    ctx.fillRect(2, 18, 40, 22)
    ctx.fillStyle = '#ffd43b'
    ctx.fillRect(2, 18, 40, 4)
    ctx.fillRect(19, 18, 6, 22)
    if (open) {
      ctx.fillStyle = '#3b1f0b'
      ctx.fillRect(4, 12, 36, 8)
      ctx.fillStyle = '#fff3bf'
      ctx.beginPath()
      ctx.arc(22, 14, 8, Math.PI, 0)
      ctx.fill()
      ctx.fillStyle = '#a0582a'
      ctx.fillRect(2, 0, 40, 10)
    } else {
      ctx.fillStyle = '#a0582a'
      ctx.beginPath()
      ctx.moveTo(2, 18)
      ctx.quadraticCurveTo(22, 2, 42, 18)
      ctx.fill()
      ctx.fillStyle = '#ffd43b'
      ctx.fillRect(18, 14, 8, 10)
    }
    ctx.strokeStyle = '#3b1f0b'
    ctx.lineWidth = 2
    ctx.strokeRect(2, 18, 40, 22)
  }
  // drawn on a 44 × 42 grid, shown 30% bigger (57 × 55)
  const big = (draw: (ctx: Ctx) => void) => (ctx: Ctx) => {
    ctx.save()
    ctx.scale(1.3, 1.3)
    draw(ctx)
    ctx.restore()
  }
  canvasTex(scene, 'chest', 57, 55, big((ctx) => chest(ctx, false)))
  canvasTex(scene, 'chest-open', 57, 55, big((ctx) => chest(ctx, true)))
  canvasTex(scene, 'chest-lock', 57, 55, big((ctx) => {
    chest(ctx, false)
    // iron bands and a big padlock
    ctx.fillStyle = '#5c6470'
    ctx.fillRect(2, 26, 40, 4)
    ctx.strokeStyle = '#3b3f46'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(22, 22, 5, Math.PI, 0)
    ctx.stroke()
    ctx.fillStyle = '#c0c6cf'
    ctx.fillRect(15, 22, 14, 13)
    ctx.strokeStyle = '#3b3f46'
    ctx.lineWidth = 2
    ctx.strokeRect(15, 22, 14, 13)
    ctx.fillStyle = '#3b3f46'
    ctx.fillRect(21, 26, 2, 5)
  }))
  canvasTex(scene, 'orb', 28, 28, (ctx) => {
    const g = ctx.createRadialGradient(14, 14, 2, 14, 14, 14)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.35, '#ffe8a3')
    g.addColorStop(1, 'rgba(250,176,5,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 28, 28)
  })
  // ❄️ ice block around a frozen hero (race freeze attacks)
  canvasTex(scene, 'ice', 72, 104, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 72, 104)
    g.addColorStop(0, 'rgba(230,248,255,0.78)')
    g.addColorStop(0.5, 'rgba(150,215,255,0.55)')
    g.addColorStop(1, 'rgba(110,180,240,0.7)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(10, 4)
    ctx.lineTo(62, 2)
    ctx.lineTo(70, 30)
    ctx.lineTo(68, 96)
    ctx.lineTo(56, 102)
    ctx.lineTo(8, 100)
    ctx.lineTo(2, 70)
    ctx.lineTo(4, 20)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(14, 14)
    ctx.lineTo(24, 40)
    ctx.moveTo(52, 60)
    ctx.lineTo(60, 84)
    ctx.stroke()
  })
  // 🚪 Kanji door (50 × 200): a wooden gate with iron bands and a 漢 plate
  canvasTex(scene, 'kdoor', 50, 200, (ctx) => {
    ctx.fillStyle = '#8a5a2b'
    ctx.fillRect(0, 0, 50, 200)
    ctx.fillStyle = '#6f4520'
    for (const x of [12, 25, 38]) ctx.fillRect(x - 1, 0, 2, 200)
    ctx.fillStyle = '#495057'
    for (const y of [22, 100, 176]) ctx.fillRect(0, y, 50, 8)
    ctx.fillStyle = '#ffd43b'
    ctx.fillRect(7, 44, 36, 36)
    ctx.strokeStyle = '#5a3416'
    ctx.lineWidth = 3
    ctx.strokeRect(7, 44, 36, 36)
    ctx.fillStyle = '#c92a2a'
    ctx.font = 'bold 28px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('漢', 25, 63)
    ctx.strokeStyle = '#3b2412'
    ctx.lineWidth = 4
    ctx.strokeRect(0, 0, 50, 200)
  })
  // 👹 oni guard (faces right): red ogre with horns, tiger-striped cloth and a katana held up in front
  // red oni (and the fire-gate guards); blue, green and purple guard the other Energy Gates
  for (const [key, p] of ONI_COLORS) canvasTex(scene, key, 96, 136, (ctx) => {
    const line = (w: number) => {
      ctx.strokeStyle = p.line
      ctx.lineWidth = w
    }
    // legs + feet
    tube(ctx, 37, 102, 37, 126, 14, p.limb)
    tube(ctx, 61, 102, 61, 126, 14, p.limb)
    boot(ctx, 27, 127, 20, 9, p.boot)
    boot(ctx, 51, 127, 20, 9, p.boot)
    // body
    sphere(ctx, 49, 78, 27, 30, p.body)
    line(2.5)
    ctx.stroke()
    sphere(ctx, 49, 82, 15, 18, p.belly)
    // tiger-striped cloth
    ctx.fillStyle = '#f5b82e'
    ctx.fillRect(24, 94, 50, 14)
    ctx.fillStyle = '#2b1a0f'
    for (const x of [28, 38, 48, 58, 68]) {
      ctx.beginPath()
      ctx.moveTo(x, 94)
      ctx.lineTo(x + 4, 101)
      ctx.lineTo(x, 108)
      ctx.lineTo(x + 2, 101)
      ctx.closePath()
      ctx.fill()
    }
    // arms: the back one on the hip, the front one holding the sword
    tube(ctx, 26, 68, 21, 92, 15, p.limb)
    tube(ctx, 64, 70, 72, 88, 16, p.limb)
    sphere(ctx, 71, 90, 7, 7, p.hand)
    // head: wild hair, horns, angry face, fangs
    ctx.fillStyle = '#1f1a24'
    ctx.beginPath()
    ctx.arc(49, 34, 25, Math.PI * 0.95, Math.PI * 2.05)
    ctx.fill()
    for (const x of [26, 34, 64, 72]) {
      ctx.beginPath()
      ctx.moveTo(x - 5, 30)
      ctx.lineTo(x, 18)
      ctx.lineTo(x + 5, 30)
      ctx.fill()
    }
    sphere(ctx, 49, 40, 21, 20, p.body)
    line(2.5)
    ctx.stroke()
    ctx.fillStyle = '#fff4d6'
    for (const [x, d] of [
      [37, -1],
      [61, 1],
    ]) {
      ctx.beginPath()
      ctx.moveTo(x - 5, 24)
      ctx.quadraticCurveTo(x + d * 2, 10, x + d * 7, 2)
      ctx.lineTo(x + 5, 24)
      ctx.closePath()
      ctx.fill()
      line(1.5)
      ctx.stroke()
    }
    // brows + eyes
    line(3.5)
    ctx.beginPath()
    ctx.moveTo(36, 32)
    ctx.lineTo(46, 36)
    ctx.moveTo(62, 32)
    ctx.lineTo(52, 36)
    ctx.stroke()
    ctx.fillStyle = '#ffe066'
    ctx.beginPath()
    ctx.arc(42, 40, 4, 0, Math.PI * 2)
    ctx.arc(56, 40, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1b1b1b'
    ctx.beginPath()
    ctx.arc(43, 40, 2, 0, Math.PI * 2)
    ctx.arc(57, 40, 2, 0, Math.PI * 2)
    ctx.fill()
    // mouth with two fangs
    ctx.fillStyle = p.mouth
    ctx.beginPath()
    ctx.ellipse(49, 51, 9, 4, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(42, 48)
    ctx.lineTo(45, 48)
    ctx.lineTo(43.5, 54)
    ctx.moveTo(53, 48)
    ctx.lineTo(56, 48)
    ctx.lineTo(54.5, 54)
    ctx.fill()
    // katana held up in front: long steel blade, gold guard, wrapped handle
    ctx.save()
    ctx.translate(74, 96)
    ctx.rotate(0.18)
    ctx.fillStyle = '#e9ecef'
    ctx.beginPath()
    ctx.moveTo(-3, -8)
    ctx.lineTo(3, -8)
    ctx.lineTo(3, -82)
    ctx.quadraticCurveTo(2, -90, -3, -92)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#adb5bd'
    ctx.fillRect(1, -84, 2, 76)
    ctx.fillStyle = '#f2c94c'
    ctx.fillRect(-8, -10, 16, 5)
    ctx.fillStyle = '#2b2b3a'
    ctx.fillRect(-3, -5, 6, 26)
    ctx.fillStyle = '#c9a227'
    for (let y = -2; y < 20; y += 6) ctx.fillRect(-3, y, 6, 2)
    ctx.restore()
    ctx.fillStyle = p.hand
    ctx.beginPath()
    ctx.arc(74, 92, 7, 0, Math.PI * 2)
    ctx.fill()
  })
  // effect pictures: dust, petal, leaf, coin, glow, water drop, bird (2 frames)
  const blob = (key: string, r: number, inner: string, outer: string) =>
    canvasTex(scene, key, r * 2, r * 2, (ctx) => {
      const g = ctx.createRadialGradient(r, r, 0, r, r, r)
      g.addColorStop(0, inner)
      g.addColorStop(1, outer)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, r * 2, r * 2)
    })
  blob('dust', 10, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)')
  blob('glow', 40, 'rgba(255,230,120,0.75)', 'rgba(255,212,59,0)')
  blob('drop', 5, 'rgba(220,240,255,1)', 'rgba(120,190,255,0.2)')
  canvasTex(scene, 'petal', 12, 10, (ctx) => {
    ctx.fillStyle = '#ffb3cf'
    ctx.beginPath()
    ctx.ellipse(6, 5, 6, 3.5, 0.4, 0, Math.PI * 2)
    ctx.fill()
  })
  canvasTex(scene, 'leaf', 14, 10, (ctx) => {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.ellipse(7, 5, 7, 3.5, -0.3, 0, Math.PI * 2)
    ctx.fill()
  })
  canvasTex(scene, 'coin', 14, 14, (ctx) => {
    ctx.fillStyle = '#f59f00'
    ctx.beginPath()
    ctx.arc(7, 7, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffd43b'
    ctx.beginPath()
    ctx.arc(7, 7, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff3bf'
    ctx.fillRect(5, 4, 2, 6)
  })
  // collectable gold coin (bigger, with a rim and a star)
  canvasTex(scene, 'gold', 34, 34, (ctx) => {
    ctx.fillStyle = '#c77c02'
    ctx.beginPath()
    ctx.arc(17, 17, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fcc419'
    ctx.beginPath()
    ctx.arc(17, 17, 13, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffe066'
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const r = i % 2 ? 3.5 : 8
      ctx.lineTo(17 + Math.cos(a) * r, 17 + Math.sin(a) * r)
    }
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.fillRect(9, 8, 3, 8)
  })
  canvasTex(scene, 'bird', 64, 20, (ctx) => {
    ctx.strokeStyle = '#2b2b3a'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    for (const [x0, up] of [
      [0, true],
      [32, false],
    ] as const) {
      ctx.beginPath()
      ctx.moveTo(x0 + 3, up ? 5 : 14)
      ctx.quadraticCurveTo(x0 + 10, up ? 2 : 16, x0 + 16, 11)
      ctx.quadraticCurveTo(x0 + 22, up ? 2 : 16, x0 + 29, up ? 5 : 14)
      ctx.stroke()
    }
  })
  const birdTex = scene.textures.get('bird')
  birdTex.add(0, 0, 0, 0, 32, 20)
  birdTex.add(1, 0, 32, 0, 32, 20)
  // the Home Door (stone arch, wooden door, glowing window) and hint arrow
  canvasTex(scene, 'door', 96, 132, (ctx) => {
    ctx.fillStyle = '#8d8f99'
    ctx.beginPath()
    ctx.moveTo(4, 132)
    ctx.lineTo(4, 48)
    ctx.arc(48, 48, 44, Math.PI, 0)
    ctx.lineTo(92, 132)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#6b6d77'
    ctx.lineWidth = 2
    for (let y = 60; y < 132; y += 16) {
      ctx.beginPath()
      ctx.moveTo(4, y)
      ctx.lineTo(16, y)
      ctx.moveTo(80, y)
      ctx.lineTo(92, y)
      ctx.stroke()
    }
    ctx.fillStyle = '#7a4a22'
    ctx.beginPath()
    ctx.moveTo(16, 132)
    ctx.lineTo(16, 52)
    ctx.arc(48, 52, 32, Math.PI, 0)
    ctx.lineTo(80, 132)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#5a3416'
    ctx.lineWidth = 3
    for (const x of [32, 48, 64]) {
      ctx.beginPath()
      ctx.moveTo(x, 30)
      ctx.lineTo(x, 132)
      ctx.stroke()
    }
    ctx.fillStyle = '#ffe066'
    ctx.beginPath()
    ctx.arc(48, 46, 11, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#7a4a22'
    ctx.beginPath()
    ctx.moveTo(48, 35)
    ctx.lineTo(48, 57)
    ctx.moveTo(37, 46)
    ctx.lineTo(59, 46)
    ctx.stroke()
    ctx.fillStyle = '#ffd43b'
    ctx.beginPath()
    ctx.arc(66, 92, 4, 0, Math.PI * 2)
    ctx.fill()
  })
  canvasTex(scene, 'arrow', 40, 40, (ctx) => {
    ctx.fillStyle = '#ffd43b'
    ctx.strokeStyle = '#7a4a00'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(38, 20)
    ctx.lineTo(14, 4)
    ctx.lineTo(18, 20)
    ctx.lineTo(14, 36)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  })
  canvasTex(scene, 'spark', 8, 8, (ctx) => {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(4, 4, 4, 0, Math.PI * 2)
    ctx.fill()
  })
}

/** 👹😋 The red oni eating the hero ("tummy ache"): 7 poses drawn at 2× in the
 *  same shapes as the oni above, shown at half size in place of the oni.
 *  Each frame is 128 × 160 (the oni's 96 × 136 plus room for the open jaw and
 *  the full belly); the feet sit at the bottom middle, like the oni.
 *  0 mouth opening · 1 mouth wide · 2 full + happy · 3 turning green ·
 *  4 green + sick · 5 BLEH (spits out) · 6 dizzy, getting better
 *  ("turning green" starts with the face, so the colours never go muddy) */
export const ONI_EAT = { w: 128, h: 160, k: 2, frames: 7 }
interface OniPose {
  jaw?: number
  belly?: number
  green?: number
  /** only the face turns green */
  greenFace?: number
  cheeks?: number
  eyes?: 'angry' | 'happy' | 'sick'
  armF?: 'rest' | 'reach' | 'tummy'
  armB?: 'hip' | 'tummy'
}
const ONI_EAT_POSES: OniPose[] = [
  { jaw: 0.5, armF: 'reach' },
  { jaw: 1, armF: 'reach' },
  { belly: 1, eyes: 'happy', cheeks: 1, armF: 'tummy', armB: 'tummy' },
  { belly: 1, greenFace: 1, eyes: 'sick', armF: 'tummy', armB: 'tummy' },
  { belly: 1, green: 1, eyes: 'sick', cheeks: 0.4, armF: 'tummy', armB: 'tummy' },
  { jaw: 1, belly: 0.3, green: 1, eyes: 'sick', armF: 'reach' },
  { greenFace: 1, eyes: 'sick' },
]
function mixHex(a: string, b: string, t: number) {
  const p = (h: string) => {
    const n = parseInt(h.slice(1), 16)
    return [n >> 16, (n >> 8) & 255, n & 255]
  }
  const A = p(a)
  const B = p(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
/** The "tummy ache" colours: green, except for the green forest oni, which
 *  goes pale yellow instead (green on green would not show). */
const SICK: Record<string, [string, string, string, string]> = {
  default: ['#5fa84a', '#549a40', '#9fd88a', '#4a8a38'],
  'oni-forest': ['#c9c25a', '#bab24e', '#ece79a', '#a8a044'],
}
function drawOniPose(ctx: Ctx, pose: OniPose, key = 'oni') {
  const P = (ONI_COLORS.find(([k]) => k === key) ?? ONI_COLORS[0])[1]
  const [sBody, sLimb, sBelly, sHand] = SICK[key] ?? SICK.default
  const { jaw = 0, belly = 0, green = 0, greenFace = 0, cheeks = 0, eyes = 'angry', armF = 'rest', armB = 'hip' } = pose
  const body = mixHex(P.body, sBody, green)
  const face = mixHex(P.body, sBody, Math.max(green, greenFace))
  const limb = mixHex(P.limb, sLimb, green)
  const bel = mixHex(P.belly, sBelly, green)
  const hand = mixHex(P.hand, sHand, green)
  const outline = (w: number) => {
    ctx.strokeStyle = P.line
    ctx.lineWidth = w
  }
  // legs + feet
  tube(ctx, 37, 102, 37, 126, 14, limb)
  tube(ctx, 61, 102, 61, 126, 14, limb)
  boot(ctx, 27, 127, 20, 9, P.boot)
  boot(ctx, 51, 127, 20, 9, P.boot)
  // back arm
  if (armB === 'tummy') {
    tube(ctx, 26, 68, 34, 92, 15, limb)
    sphere(ctx, 38, 92, 7, 7, hand)
  } else tube(ctx, 26, 68, 21, 92, 15, limb)
  // body, fuller after a meal
  sphere(ctx, 49 + belly * 4, 78 + belly * 2, 27 + belly * 9, 30 + belly * 5, body)
  outline(2.5)
  ctx.stroke()
  sphere(ctx, 49 + belly * 6, 82 + belly * 2, 15 + belly * 9, 18 + belly * 6, bel)
  // tiger-striped cloth (stretched over the belly)
  const cy = 94 + belly * 4
  ctx.fillStyle = '#f5b82e'
  ctx.fillRect(24 - belly * 4, cy, 50 + belly * 12, 14)
  ctx.fillStyle = '#2b1a0f'
  for (const x0 of [28, 38, 48, 58, 68]) {
    const x = x0 + belly * (x0 - 48) * 0.2
    ctx.beginPath()
    ctx.moveTo(x, cy)
    ctx.lineTo(x + 4, cy + 7)
    ctx.lineTo(x, cy + 14)
    ctx.lineTo(x + 2, cy + 7)
    ctx.closePath()
    ctx.fill()
  }
  // head: the top tips back around the back of the jaw to open the mouth
  const hx = 32
  const hy = 49
  const a = jaw * 1.05
  const jb = jaw * 0.45
  const L = 36
  const head = (rx: number, ry: number) => {
    sphere(ctx, 49, 40, rx, ry, face)
    outline(2.5)
    ctx.stroke()
  }
  ctx.save() // lower jaw
  ctx.translate(hx, hy)
  ctx.rotate(jb)
  ctx.translate(-hx, -hy)
  ctx.beginPath()
  ctx.rect(0, hy, 96, 40)
  ctx.clip()
  head(21 + cheeks * 6, 20 + cheeks * 3)
  ctx.restore()
  if (jaw > 0.02) {
    const U = [hx + Math.cos(-a) * L, hy + Math.sin(-a) * L]
    const D = [hx + Math.cos(jb) * L, hy + Math.sin(jb) * L]
    ctx.save()
    ctx.fillStyle = P.mouth
    ctx.beginPath()
    ctx.moveTo(hx, hy)
    ctx.lineTo(D[0], D[1])
    ctx.quadraticCurveTo(hx + L * 0.72, (U[1] + D[1]) / 2, U[0], U[1])
    ctx.closePath()
    ctx.fill()
    ctx.clip()
    ctx.fillStyle = '#2a0505'
    ctx.beginPath()
    ctx.ellipse(hx + 4, hy - 2, 9 * jaw + 2, 12 * jaw + 2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.save() // tongue + lower teeth
    ctx.translate(hx, hy)
    ctx.rotate(jb)
    ctx.translate(-hx, -hy)
    ctx.fillStyle = '#e8606a'
    ctx.beginPath()
    ctx.ellipse(hx + 16, hy - 1, 13, 4 + jaw * 2, 0, Math.PI, 0)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    for (const x of [hx + 14, hx + 22, hx + 30]) {
      ctx.beginPath()
      ctx.moveTo(x - 2.5, hy + 1)
      ctx.lineTo(x + 2.5, hy + 1)
      ctx.lineTo(x, hy - 3 - jaw * 3)
      ctx.fill()
    }
    outline(2)
    ctx.beginPath()
    ctx.moveTo(hx + 2, hy)
    ctx.lineTo(hx + L, hy)
    ctx.stroke()
    ctx.restore()
  }
  ctx.save() // top of the head
  ctx.translate(hx, hy)
  ctx.rotate(-a)
  ctx.translate(-hx, -hy)
  ctx.beginPath()
  ctx.rect(-20, -20, 140, hy + 20)
  ctx.clip()
  ctx.fillStyle = '#1f1a24'
  ctx.beginPath()
  ctx.arc(49, 34, 25, Math.PI * 0.95, Math.PI * 2.05)
  ctx.fill()
  for (const x of [26, 34, 64, 72]) {
    ctx.beginPath()
    ctx.moveTo(x - 5, 30)
    ctx.lineTo(x, 18)
    ctx.lineTo(x + 5, 30)
    ctx.fill()
  }
  head(21 + cheeks * 6, 20 + cheeks * 3)
  ctx.fillStyle = '#fff4d6'
  for (const [x, d] of [
    [37, -1],
    [61, 1],
  ]) {
    ctx.beginPath()
    ctx.moveTo(x - 5, 24)
    ctx.quadraticCurveTo(x + d * 2, 10, x + d * 7, 2)
    ctx.lineTo(x + 5, 24)
    ctx.closePath()
    ctx.fill()
    outline(1.5)
    ctx.stroke()
  }
  // brows + eyes: angry, happy (closed smiles) or sick (spirals)
  outline(3.5)
  ctx.beginPath()
  if (eyes === 'happy') {
    ctx.moveTo(38, 36)
    ctx.lineTo(46, 33)
    ctx.moveTo(60, 36)
    ctx.lineTo(52, 33)
  } else if (eyes === 'sick') {
    ctx.moveTo(36, 34)
    ctx.lineTo(46, 31)
    ctx.moveTo(62, 34)
    ctx.lineTo(52, 31)
  } else {
    ctx.moveTo(36, 32)
    ctx.lineTo(46, 36)
    ctx.moveTo(62, 32)
    ctx.lineTo(52, 36)
  }
  ctx.stroke()
  if (eyes === 'happy') {
    outline(2.5)
    ctx.beginPath()
    ctx.arc(42, 42, 4, Math.PI * 1.1, Math.PI * 1.9)
    ctx.moveTo(52.4, 40.6)
    ctx.arc(56, 42, 4, Math.PI * 1.1, Math.PI * 1.9)
    ctx.stroke()
  } else if (eyes === 'sick') {
    outline(2)
    for (const ex of [42, 56]) {
      ctx.beginPath()
      for (let i = 0; i < 9; i++) ctx.lineTo(ex + Math.cos(i * 0.9) * i * 0.55, 40 + Math.sin(i * 0.9) * i * 0.55)
      ctx.stroke()
    }
  } else {
    ctx.fillStyle = '#ffe066'
    ctx.beginPath()
    ctx.arc(42, 40, 4, 0, Math.PI * 2)
    ctx.arc(56, 40, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1b1b1b'
    ctx.beginPath()
    ctx.arc(43, 40, 2, 0, Math.PI * 2)
    ctx.arc(57, 40, 2, 0, Math.PI * 2)
    ctx.fill()
  }
  if (cheeks > 0.1) {
    ctx.fillStyle = `rgba(255,140,140,${cheeks * 0.6})`
    ctx.beginPath()
    ctx.arc(34, 46, 5, 0, Math.PI * 2)
    ctx.arc(64, 46, 5, 0, Math.PI * 2)
    ctx.fill()
  }
  if (jaw > 0.02) {
    ctx.fillStyle = '#ffffff'
    for (const x of [hx + 10, hx + 18, hx + 28]) {
      ctx.beginPath()
      ctx.moveTo(x - 2.5, hy - 1)
      ctx.lineTo(x + 2.5, hy - 1)
      ctx.lineTo(x, hy + 3 + jaw * 2)
      ctx.fill()
    }
    outline(2)
    ctx.beginPath()
    ctx.moveTo(hx + 2, hy - 1)
    ctx.lineTo(hx + L, hy - 1)
    ctx.stroke()
  } else {
    ctx.fillStyle = P.mouth
    ctx.beginPath()
    ctx.ellipse(49, 50, 9, 3.5, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(42, 47)
  ctx.lineTo(45, 47)
  ctx.lineTo(43.5, 53 + jaw * 3)
  ctx.moveTo(53, 47)
  ctx.lineTo(56, 47)
  ctx.lineTo(54.5, 53 + jaw * 3)
  ctx.fill()
  ctx.restore()
  // front arm: reaching, rubbing the tummy, or holding the katana
  if (armF === 'reach') {
    tube(ctx, 64, 70, 90, 72, 16, limb)
    sphere(ctx, 93, 72, 8, 8, hand)
  } else if (armF === 'tummy') {
    tube(ctx, 64, 70, 62, 94, 16, limb)
    sphere(ctx, 60, 95, 7, 7, hand)
  } else {
    tube(ctx, 64, 70, 72, 88, 16, limb)
    ctx.save()
    ctx.translate(74, 96)
    ctx.rotate(0.18)
    ctx.fillStyle = '#e9ecef'
    ctx.beginPath()
    ctx.moveTo(-3, -8)
    ctx.lineTo(3, -8)
    ctx.lineTo(3, -82)
    ctx.quadraticCurveTo(2, -90, -3, -92)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#adb5bd'
    ctx.fillRect(1, -84, 2, 76)
    ctx.fillStyle = '#f2c94c'
    ctx.fillRect(-8, -10, 16, 5)
    ctx.fillStyle = '#2b2b3a'
    ctx.fillRect(-3, -5, 6, 26)
    ctx.restore()
    sphere(ctx, 71, 90, 7, 7, hand)
  }
}
/** The eating-oni texture for an oni colour: 'oni' → 'oni-eat', 'oni-water' → 'oni-water-eat' … */
export const oniEatKey = (oniKey: string) => `${oniKey}-eat`
export function makeOniEatTextures(scene: Phaser.Scene) {
  const { w, h, k, frames } = ONI_EAT
  for (const [key] of ONI_COLORS) {
    const tk = oniEatKey(key)
    canvasTex(scene, tk, w * k * frames, h * k, (ctx) => {
      ONI_EAT_POSES.forEach((pose, f) => {
        ctx.save()
        ctx.translate(f * w * k, 0)
        ctx.scale(k, k)
        ctx.translate((w - 96) / 2, h - 136) // the oni's own 96 × 136 drawing, feet at the bottom
        drawOniPose(ctx, pose, key)
        ctx.restore()
      })
    })
    const tex = scene.textures.get(tk)
    if (!tex.has('0')) for (let f = 0; f < frames; f++) tex.add(f, 0, f * w * k, 0, w * k, h * k)
  }
  // ⭐ a small dizzy star (2×) and a sweat drop (2×)
  canvasTex(scene, 'dizzy-star', 28, 28, (ctx) => {
    const g = ctx.createRadialGradient(11, 10, 1, 14, 14, 13)
    g.addColorStop(0, '#fff6bf')
    g.addColorStop(0.5, '#ffd43b')
    g.addColorStop(1, '#f59f00')
    ctx.fillStyle = g
    ctx.strokeStyle = '#a86a00'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const an = -Math.PI / 2 + (i * Math.PI) / 5
      const r = i % 2 ? 5.5 : 12
      ctx.lineTo(14 + Math.cos(an) * r, 14 + Math.sin(an) * r)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  })
  canvasTex(scene, 'sweat-drop', 16, 24, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 16, 24)
    g.addColorStop(0, '#d0ebff')
    g.addColorStop(1, '#4dabf7')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(8, 1)
    ctx.quadraticCurveTo(15, 13, 14, 17)
    ctx.arc(8, 17, 6, 0, Math.PI)
    ctx.quadraticCurveTo(1, 13, 8, 1)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.beginPath()
    ctx.ellipse(6, 15, 1.6, 2.6, -0.3, 0, Math.PI * 2)
    ctx.fill()
  })
}

/** shared painting helpers (the boss oni art uses them too) */
export { canvasTex, roundRect, shade, sphere, tube }

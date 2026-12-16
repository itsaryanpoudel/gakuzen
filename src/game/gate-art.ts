// ⛩️ Energy Gates: the 4 glowing stone arches where you fill in the
// sentences (they replaced the single Home Door). Each has a floating energy
// crystal with a kanji (炎 fire, 水 water, 森 forest, 雷 thunder), glowing
// runes down both pillars and coloured mist inside.
//
// Art Bible: every picture is painted ONCE at 2× when the game starts (no
// drawing on a canvas while playing). The movement comes from tweens,
// additive glows and a few drifting puffs. Light from the top-left.

import Phaser from 'phaser'
import { GATE_KEYS, type GateKey } from './world/gates'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
/** painted at 2×, shown at half size */
const K = 2

// The gate is drawn on a 260 × 320 board; the ground is at BOT and the
// doorway is centred on CX. Each layer is cut to its own box.
const CX = 130
const TOP = 78
const W2 = 52
const TH = 18
const BOT = 242
const CRY = TOP - 44
type Box = [number, number, number, number]
const ARCH_BOX: Box = [CX - 82, TOP - 26, 164, BOT - TOP + 32]
const DOOR_BOX: Box = [CX - W2, TOP, W2 * 2, BOT - TOP]
const CRYSTAL_BOX: Box = [CX - 50, CRY - 50, 100, 100]

export interface GateColor {
  core: string
  hi: string
  deep: string
  /** Phaser tint numbers */
  tint: number
  light: number
  kanji: string
  /** guard oni picture */
  oni: string
}

export const GATE_COLORS: Record<GateKey, GateColor> = {
  fire: { core: '#ff6b6b', hi: '#fff0f0', deep: '#7a1a1a', tint: 0xff6b6b, light: 0xffd7d2, kanji: '炎', oni: 'oni' },
  water: { core: '#4dabf7', hi: '#eef8ff', deep: '#123f7a', tint: 0x4dabf7, light: 0xd2ebff, kanji: '水', oni: 'oni-water' },
  forest: { core: '#51cf66', hi: '#f0fff2', deep: '#145a2a', tint: 0x51cf66, light: 0xd2fad7, kanji: '森', oni: 'oni-forest' },
  thunder: { core: '#b197fc', hi: '#f6f1ff', deep: '#3b1f7a', tint: 0xb197fc, light: 0xe4d7ff, kanji: '雷', oni: 'oni-thunder' },
}

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`
}
/** tiny deterministic random numbers, so the art is the same every time */
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function boxTex(scene: Phaser.Scene, key: string, [x, y, w, h]: Box, draw: (c: Ctx) => void) {
  if (scene.textures.exists(key)) return
  const tex = scene.textures.createCanvas(key, w * K, h * K)
  if (!tex) return
  const c = tex.getContext()
  c.save()
  c.scale(K, K)
  c.translate(-x, -y)
  draw(c)
  c.restore()
  tex.refresh()
}

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

/** a soft-cornered stone block, lit from the top */
function block(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const g = c.createLinearGradient(x, y, x + w * 0.4, y + h)
  g.addColorStop(0, '#b4b0c2')
  g.addColorStop(1, '#55516a')
  c.fillStyle = g
  rr(c, x, y, w, h, r)
  c.fill()
  c.strokeStyle = 'rgba(20,18,30,0.35)'
  c.lineWidth = 1.2
  c.stroke()
  c.strokeStyle = 'rgba(255,255,255,0.35)'
  c.beginPath()
  c.moveTo(x + r, y + 1)
  c.lineTo(x + w - r, y + 1)
  c.stroke()
}

function archPath(c: Ctx) {
  c.beginPath()
  c.moveTo(CX - W2, BOT)
  c.lineTo(CX - W2, TOP + W2)
  c.arc(CX, TOP + W2, W2, Math.PI, 0)
  c.lineTo(CX + W2, BOT)
  c.closePath()
}

/** the stone arch, keystone and base stones (the same for all 4 gates) */
function drawArch(c: Ctx) {
  // soft contact shadow on the ground
  c.save()
  c.translate(CX, BOT + 1)
  c.scale(1, 0.16)
  const sh = c.createRadialGradient(0, 0, 10, 0, 0, 86)
  sh.addColorStop(0, 'rgba(20,16,30,0.35)')
  sh.addColorStop(1, 'rgba(20,16,30,0)')
  c.fillStyle = sh
  c.beginPath()
  c.arc(0, 0, 86, 0, TAU)
  c.fill()
  c.restore()
  // the arch ring + pillars
  const w = W2
  c.save()
  c.beginPath()
  c.moveTo(CX - w - TH, BOT)
  c.lineTo(CX - w - TH, TOP + w)
  c.arc(CX, TOP + w, w + TH, Math.PI, 0)
  c.lineTo(CX + w + TH, BOT)
  c.lineTo(CX + w, BOT)
  c.lineTo(CX + w, TOP + w)
  c.arc(CX, TOP + w, w, 0, Math.PI, true)
  c.lineTo(CX - w, BOT)
  c.closePath()
  const g = c.createLinearGradient(CX - w - TH, TOP, CX + w + TH, BOT)
  g.addColorStop(0, '#9c98ab')
  g.addColorStop(1, '#3e3b4a')
  c.fillStyle = g
  c.fill()
  c.strokeStyle = 'rgba(20,18,30,0.4)'
  c.lineWidth = 1.6
  c.stroke()
  c.restore()
  // light rim on the top-left of the ring
  c.save()
  c.strokeStyle = 'rgba(255,255,255,0.28)'
  c.lineWidth = 2
  c.beginPath()
  c.arc(CX, TOP + w, w + TH - 2, Math.PI * 1.02, Math.PI * 1.55)
  c.stroke()
  c.beginPath()
  c.moveTo(CX - w - TH + 2, TOP + w)
  c.lineTo(CX - w - TH + 2, BOT - 6)
  c.stroke()
  c.restore()
  // stone joints
  c.strokeStyle = 'rgba(0,0,0,0.2)'
  c.lineWidth = 1.2
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI + (k / 8) * Math.PI
    c.beginPath()
    c.moveTo(CX + Math.cos(a) * w, TOP + w + Math.sin(a) * w)
    c.lineTo(CX + Math.cos(a) * (w + TH), TOP + w + Math.sin(a) * (w + TH))
    c.stroke()
  }
  for (let y = TOP + w + 26; y < BOT; y += 26)
    for (const sd of [-1, 1]) {
      c.beginPath()
      c.moveTo(CX + sd * w, y)
      c.lineTo(CX + sd * (w + TH), y)
      c.stroke()
    }
  // the dark rune groove the energy flows along
  for (const sd of [-1, 1]) {
    const R = W2 + 9
    c.beginPath()
    c.moveTo(CX, TOP + W2 - R)
    c.arc(CX, TOP + W2, R, -Math.PI / 2, sd > 0 ? 0 : Math.PI, sd < 0)
    c.lineTo(CX + sd * R, BOT - 8)
    c.strokeStyle = 'rgba(25,20,40,0.45)'
    c.lineWidth = 4
    c.stroke()
  }
  // keystone + base rune stones with dark sockets
  block(c, CX - 14, TOP - 22, 28, 24, 4)
  c.fillStyle = 'rgba(25,20,40,0.6)'
  c.beginPath()
  c.arc(CX, TOP - 10, 5, 0, TAU)
  c.fill()
  for (const sd of [-1, 1]) {
    const x = CX + sd * (W2 + 9)
    block(c, x - 16, BOT - 14, 32, 16, 5)
    c.fillStyle = 'rgba(25,20,40,0.6)'
    c.beginPath()
    c.ellipse(x, BOT - 7, 7, 3, 0, 0, TAU)
    c.fill()
  }
}

/** glowing runes along the groove, keystone + base sockets (drawn with an additive blend) */
function drawRunes(c: Ctx, col: GateColor) {
  for (const sd of [-1, 1]) {
    const R = W2 + 9
    c.save()
    c.beginPath()
    c.moveTo(CX, TOP + W2 - R)
    c.arc(CX, TOP + W2, R, -Math.PI / 2, sd > 0 ? 0 : Math.PI, sd < 0)
    c.lineTo(CX + sd * R, BOT - 8)
    c.strokeStyle = rgba(col.core, 0.45)
    c.lineWidth = 5
    c.shadowColor = col.core
    c.shadowBlur = 10
    c.stroke()
    c.setLineDash([10, 12])
    c.strokeStyle = col.hi
    c.lineWidth = 2.6
    c.shadowBlur = 12
    c.stroke()
    c.restore()
  }
  c.save()
  c.shadowColor = col.core
  c.shadowBlur = 12
  c.fillStyle = col.hi
  c.beginPath()
  c.arc(CX, TOP - 10, 4.5, 0, TAU)
  c.fill()
  for (const sd of [-1, 1]) {
    c.beginPath()
    c.ellipse(CX + sd * (W2 + 9), BOT - 7, 6.5, 2.8, 0, 0, TAU)
    c.fill()
  }
  c.restore()
}

function puff(c: Ctx, x: number, y: number, r: number, color: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, rgba(color, a))
  g.addColorStop(1, rgba(color, 0))
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}

/** the mist inside the doorway: deep colour at the edges, light in the middle */
function drawMist(c: Ctx, col: GateColor, lit: boolean) {
  c.save()
  archPath(c)
  c.clip()
  const g = c.createRadialGradient(CX, BOT - 70, 4, CX, BOT - 70, 130)
  g.addColorStop(0, lit ? col.hi : rgba(col.core, 0.8))
  g.addColorStop(0.5, lit ? col.core : col.deep)
  g.addColorStop(1, col.deep)
  c.fillStyle = g
  c.fillRect(CX - W2, TOP, W2 * 2, BOT - TOP)
  // soft light rays from the far side
  c.globalCompositeOperation = 'lighter'
  for (let k = 0; k < 4; k++) {
    const x = CX - 36 + k * 24
    const rg = c.createLinearGradient(x - 9, 0, x + 9, 0)
    rg.addColorStop(0, 'rgba(255,255,255,0)')
    rg.addColorStop(0.5, `rgba(255,255,255,${lit ? 0.12 : 0.05})`)
    rg.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = rg
    c.fillRect(x - 9, TOP, 18, BOT - TOP)
  }
  c.globalCompositeOperation = 'source-over'
  // still clouds of mist (moving puffs are added on top in the game)
  for (let i = 0; i < 12; i++) puff(c, CX + (rnd(i) - 0.5) * 90, BOT - 10 - rnd(i + 9) * 140, 18 + rnd(i + 3) * 18, lit ? col.hi : col.core, lit ? 0.3 : 0.18)
  // shade under the top of the arch (depth)
  const sh = c.createLinearGradient(0, TOP, 0, TOP + 50)
  sh.addColorStop(0, 'rgba(10,8,20,0.45)')
  sh.addColorStop(1, 'rgba(10,8,20,0)')
  c.fillStyle = sh
  c.fillRect(CX - W2, TOP, W2 * 2, 50)
  c.restore()
}

/** the crackling energy barrier across a guarded doorway (2 pictures to flicker between) */
function drawBarrier(c: Ctx, col: GateColor, seed: number) {
  c.save()
  archPath(c)
  c.clip()
  c.fillStyle = rgba(col.core, 0.16)
  c.fillRect(CX - W2, TOP, W2 * 2, BOT - TOP)
  // faint honeycomb
  c.strokeStyle = rgba(col.hi, 0.18)
  c.lineWidth = 1
  for (let y = TOP; y < BOT; y += 14)
    for (let x = CX - W2 + ((y / 14) % 2) * 8; x < CX + W2; x += 16) {
      c.beginPath()
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU
        const px = x + Math.cos(a) * 7
        const py = y + Math.sin(a) * 7
        if (k) c.lineTo(px, py)
        else c.moveTo(px, py)
      }
      c.closePath()
      c.stroke()
    }
  // crackling bolts
  c.strokeStyle = col.hi
  c.shadowColor = col.core
  c.shadowBlur = 8
  c.lineWidth = 1.8
  for (let b = 0; b < 5; b++) {
    let x = CX - W2
    let y = TOP + 34 + b * 30 + (rnd(seed * 17 + b) - 0.5) * 12
    c.beginPath()
    c.moveTo(x, y)
    while (x < CX + W2) {
      x += 9
      y += (rnd(seed * 7 + b * 13 + x) - 0.5) * 14
      c.lineTo(x, y)
    }
    c.stroke()
  }
  c.restore()
}

/** the floating faceted crystal with its kanji (light from the top-left) */
function drawCrystal(c: Ctx, col: GateColor) {
  const x = CX
  const y = CRY
  const s = 14
  const h = c.createRadialGradient(x, y, 2, x, y, s * 3.2)
  h.addColorStop(0, rgba(col.core, 0.7))
  h.addColorStop(1, rgba(col.core, 0))
  c.fillStyle = h
  c.beginPath()
  c.arc(x, y, s * 3.2, 0, TAU)
  c.fill()
  const top: [number, number] = [x, y - s * 1.5]
  const bot: [number, number] = [x, y + s * 1.5]
  const l: [number, number] = [x - s, y - s * 0.2]
  const r: [number, number] = [x + s, y - s * 0.2]
  const m: [number, number] = [x - s * 0.15, y - s * 0.35]
  const face = (pts: [number, number][], fill: string) => {
    c.fillStyle = fill
    c.beginPath()
    c.moveTo(...pts[0])
    for (const p of pts.slice(1)) c.lineTo(...p)
    c.closePath()
    c.fill()
  }
  c.save()
  c.shadowColor = col.core
  c.shadowBlur = 22
  face([top, l, m], col.hi)
  face([top, m, r], col.core)
  face([l, bot, m], rgba(col.core, 0.9))
  face([m, bot, r], col.deep)
  c.restore()
  c.strokeStyle = 'rgba(255,255,255,0.65)'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(...top)
  c.lineTo(...l)
  c.lineTo(...bot)
  c.lineTo(...r)
  c.closePath()
  c.stroke()
  // a glint on the top-left facet
  c.fillStyle = '#ffffff'
  c.beginPath()
  c.moveTo(x - s * 0.45, y - s * 0.95)
  c.lineTo(x - s * 0.35, y - s * 0.7)
  c.lineTo(x - s * 0.45, y - s * 0.45)
  c.lineTo(x - s * 0.55, y - s * 0.7)
  c.closePath()
  c.fill()
  c.save()
  c.fillStyle = '#ffffff'
  c.shadowColor = col.deep
  c.shadowBlur = 4
  c.font = `bold ${s * 0.95}px serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(col.kanji, x, y + s * 0.3)
  c.restore()
}

export const EBALL_FRAMES = 3
export const EBALL_TINT = 0xff2b2b
const EBALL_BOX: Box = [-28, -28, 56, 56]
/** The energy-ball picture to show at this moment (the lightning flickers). */
export const eballKey = (time: number) => `eball-red-${Math.floor(time / 70) % EBALL_FRAMES}`

/** 🔴⚡ A glowing red ball with a dark rim (so it shows on light skies) and
 *  white-gold lightning bolts jumping out of it. `f` picks the bolt pattern. */
function drawRedBall(c: Ctx, f: number) {
  // soft red glow around everything
  const glow = c.createRadialGradient(0, 0, 6, 0, 0, 27)
  glow.addColorStop(0, 'rgba(255,40,40,0.75)')
  glow.addColorStop(0.5, 'rgba(230,20,30,0.35)')
  glow.addColorStop(1, 'rgba(200,0,20,0)')
  c.fillStyle = glow
  c.beginPath()
  c.arc(0, 0, 27, 0, TAU)
  c.fill()
  // lightning bolts: jagged lines from the ball outwards
  const bolts: [number, number][][] = []
  for (let i = 0; i < 5; i++) {
    const a = f * 0.9 + (i * TAU) / 5 + (rnd(f * 17 + i) - 0.5) * 0.7
    const len = 20 + rnd(f * 31 + i) * 6
    const pts: [number, number][] = []
    for (let j = 0; j <= 4; j++) {
      const r = 10 + ((len - 10) * j) / 4
      const side = j === 0 ? 0 : (rnd(f * 53 + i * 7 + j) - 0.5) * 7
      pts.push([Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side])
    }
    bolts.push(pts)
  }
  const line = (pts: [number, number][]) => {
    c.beginPath()
    pts.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.stroke()
  }
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.strokeStyle = 'rgba(150,0,16,0.9)'
  c.lineWidth = 3.4
  bolts.forEach(line)
  c.save()
  c.shadowColor = '#ff4040'
  c.shadowBlur = 6
  c.strokeStyle = '#fff4c2'
  c.lineWidth = 1.5
  bolts.forEach(line)
  c.restore()
  // the ball: dark rim, then a hot red sphere with a white-gold heart
  c.fillStyle = '#4a0008'
  c.beginPath()
  c.arc(0, 0, 12.5, 0, TAU)
  c.fill()
  const g = c.createRadialGradient(-2.5, -2.5, 0, 0, 0, 11.5)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.18, '#fff1a8')
  g.addColorStop(0.42, '#ff5a4a')
  g.addColorStop(0.75, '#e3101f')
  g.addColorStop(1, '#8c0012')
  c.fillStyle = g
  c.beginPath()
  c.arc(0, 0, 11.5, 0, TAU)
  c.fill()
  // a little crackle across the ball
  c.save()
  c.beginPath()
  c.arc(0, 0, 11, 0, TAU)
  c.clip()
  c.strokeStyle = 'rgba(255,250,220,0.85)'
  c.lineWidth = 0.9
  const a0 = f * 2.1
  c.beginPath()
  for (let j = 0; j <= 5; j++) {
    const t = -10 + j * 4
    const side = (rnd(f * 71 + j) - 0.5) * 5
    const x = Math.cos(a0) * t - Math.sin(a0) * side
    const y = Math.sin(a0) * t + Math.cos(a0) * side
    if (j) c.lineTo(x, y)
    else c.moveTo(x, y)
  }
  c.stroke()
  c.restore()
  // shine on the top left
  c.fillStyle = 'rgba(255,255,255,0.7)'
  c.beginPath()
  c.ellipse(-4.5, -5, 3.2, 2, -0.6, 0, TAU)
  c.fill()
}

/** Paint every gate picture once (called from the boot scene). */
export function makeGateTextures(scene: Phaser.Scene) {
  boxTex(scene, 'gate-arch', ARCH_BOX, drawArch)
  for (const k of GATE_KEYS) {
    const col = GATE_COLORS[k]
    boxTex(scene, `gate-runes-${k}`, ARCH_BOX, (c) => drawRunes(c, col))
    boxTex(scene, `gate-mist-${k}`, DOOR_BOX, (c) => drawMist(c, col, false))
    boxTex(scene, `gate-mistlit-${k}`, DOOR_BOX, (c) => drawMist(c, col, true))
    boxTex(scene, `gate-barrier-${k}-0`, DOOR_BOX, (c) => drawBarrier(c, col, 1))
    boxTex(scene, `gate-barrier-${k}-1`, DOOR_BOX, (c) => drawBarrier(c, col, 2))
    boxTex(scene, `gate-crystal-${k}`, CRYSTAL_BOX, (c) => drawCrystal(c, col))
  }
  // 🔴⚡ the guards' energy ball: one red ball crackling with lightning for every
  // gate (easy to see on any sky). 3 pictures with different bolts, swapped fast
  // in the game so the lightning flickers.
  for (let f = 0; f < EBALL_FRAMES; f++) boxTex(scene, `eball-red-${f}`, EBALL_BOX, (c) => drawRedBall(c, f))
  // white pieces, tinted in the game
  boxTex(scene, 'gate-ring', [-34, -18, 68, 36], (c) => {
    c.strokeStyle = '#ffffff'
    c.shadowColor = '#ffffff'
    c.shadowBlur = 6
    c.lineWidth = 2
    c.beginPath()
    c.ellipse(0, 0, 22, 10, 0, 0, TAU)
    c.stroke()
  })
  for (const [key, r, a] of [
    ['gate-puff', 24, 1],
    ['gate-halo', 64, 0.9],
    ['gate-mote', 5, 1],
  ] as [string, number, number][])
    boxTex(scene, key, [-r, -r, r * 2, r * 2], (c) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
      g.addColorStop(0, `rgba(255,255,255,${a})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(-r, -r, r * 2, r * 2)
    })
}

/** How a gate sits in the world: the doorway rectangle you stand in to answer. */
export const GATE_DOOR = { w: W2 * 2, h: BOT - TOP - 10 }

/**
 * One Energy Gate in the world. `power` 0..1 drives everything: dim with a
 * crackling barrier when guarded, energy flowing and a bright crystal when open.
 */
export class EnergyGate {
  power = 0
  private parts: Phaser.GameObjects.Image[] = []
  private halo: Phaser.GameObjects.Image
  private mist: Phaser.GameObjects.Image
  private mistLit: Phaser.GameObjects.Image
  private runes: Phaser.GameObjects.Image
  private barrier: Phaser.GameObjects.Image
  private crystal: Phaser.GameObjects.Image
  private crystalGlow: Phaser.GameObjects.Image
  private spill: Phaser.GameObjects.Image[] = []
  private puffs: { img: Phaser.GameObjects.Image; t: number; x: number; sp: number }[] = []
  private motes: { img: Phaser.GameObjects.Image; t: number }[] = []
  private nextRing = 0
  private flick = 0
  readonly col: GateColor

  constructor(
    private scene: Phaser.Scene,
    readonly key: GateKey,
    readonly x: number,
    readonly y: number,
  ) {
    const col = (this.col = GATE_COLORS[key])
    // board → world: the board's (CX, BOT) is the gate's foot (x, y)
    const at = (b: Box, tex: string, depth: number, add = false) => {
      const img = scene.add
        .image(x - CX + b[0], y - BOT + b[1], tex)
        .setOrigin(0)
        .setScale(1 / K)
        .setDepth(depth)
      if (add) img.setBlendMode(Phaser.BlendModes.ADD)
      this.parts.push(img)
      return img
    }
    this.halo = scene.add.image(x, y - 95, 'gate-halo').setScale(1.6, 1.9).setTint(col.tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(-0.95)
    this.parts.push(this.halo)
    this.mist = at(DOOR_BOX, `gate-mist-${key}`, -0.9)
    this.mistLit = at(DOOR_BOX, `gate-mistlit-${key}`, -0.89)
    // rising puffs of mist inside the doorway (behind the stone)
    for (let i = 0; i < 6; i++) {
      const img = scene.add.image(x, y, 'gate-puff').setTint(col.light).setDepth(-0.88)
      this.puffs.push({ img, t: rnd(i + 40), x: (rnd(i + 50) - 0.5) * 60, sp: 0.18 + rnd(i + 60) * 0.12 })
      this.parts.push(img)
    }
    at(ARCH_BOX, 'gate-arch', -0.8)
    this.runes = at(ARCH_BOX, `gate-runes-${key}`, -0.79, true)
    this.barrier = at(DOOR_BOX, `gate-barrier-${key}-0`, -0.78, true)
    // energy motes flowing down the rune groove
    for (let i = 0; i < 6; i++) {
      const img = scene.add.image(x, y, 'gate-mote').setTint(col.light).setBlendMode(Phaser.BlendModes.ADD).setDepth(-0.77)
      this.motes.push({ img, t: i / 6 })
      this.parts.push(img)
    }
    this.crystalGlow = scene.add.image(x, y - BOT + CRY, 'gate-halo').setScale(0.9).setTint(col.tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(-0.76)
    this.parts.push(this.crystalGlow)
    this.crystal = at(CRYSTAL_BOX, `gate-crystal-${key}`, -0.75)
    // the crystal floats up and down
    scene.tweens.add({ targets: [this.crystal, this.crystalGlow], y: '-=4', yoyo: true, repeat: -1, duration: 1100, ease: 'Sine.InOut' })
    // mist spilling out over the ground in front
    for (let i = 0; i < 4; i++) {
      const img = scene.add.image(x, y + 2, 'gate-puff').setTint(col.light).setScale(2.4, 0.5).setAlpha(0).setDepth(0.6)
      this.spill.push(img)
      this.parts.push(img)
      scene.tweens.add({
        targets: img,
        x: x + (i % 2 ? 1 : -1) * 110,
        alpha: { from: 0.55, to: 0 },
        duration: 2600,
        delay: i * 650,
        repeat: -1,
      })
    }
    this.setPower(0)
  }

  /** dim + barrier (guarded) … bright and flowing (open) */
  setPower(p: number) {
    this.power = p
    this.halo.setAlpha(0.15 + 0.3 * p)
    this.mistLit.setAlpha(p)
    this.runes.setAlpha(0.15 + 0.85 * p)
    this.barrier.setVisible(p < 0.45).setAlpha(((0.45 - p) / 0.45) * 0.95)
    this.crystal.setTint(p > 0.5 ? 0xffffff : 0x9a96aa)
    this.crystalGlow.setAlpha(0.1 + 0.45 * p)
    for (const s of this.spill) s.setVisible(p > 0.3)
  }

  /** Power up: energy flows, the crystal lights, a white flash. Calls done when open. */
  powerUp(done?: () => void) {
    const st = { p: this.power }
    this.scene.tweens.add({
      targets: st,
      p: 1,
      duration: 1500,
      ease: 'Sine.In',
      onUpdate: () => this.setPower(st.p),
      onComplete: () => {
        this.flash()
        done?.()
      },
    })
  }

  flash() {
    const f = this.scene.add.image(this.x, this.y - 85, 'gate-halo').setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD).setDepth(6).setScale(0.6)
    this.scene.tweens.add({ targets: f, scale: 3.4, alpha: { from: 1, to: 0 }, duration: 600, ease: 'Quad.Out', onComplete: () => f.destroy() })
  }

  /** Called every frame; only does work while the gate is on screen. */
  update(time: number, dtMs: number, view: Phaser.Geom.Rectangle) {
    const on = view.right > this.x - 120 && view.x < this.x + 120 && view.bottom > this.y - 260 && view.y < this.y + 40
    if (!on) return
    const p = this.power
    // rising mist puffs: fade in at the bottom, out near the arch top
    for (const q of this.puffs) {
      q.t = (q.t + (dtMs / 1000) * q.sp * (0.6 + p)) % 1
      const yy = this.y - 10 - q.t * 130
      q.img
        .setPosition(this.x + q.x + Math.sin((q.t + q.x) * TAU) * 6, yy)
        .setScale(0.8 + q.t * 0.6)
        .setAlpha(Math.sin(q.t * Math.PI) * (0.25 + 0.4 * p))
    }
    // motes flow from the keystone down both pillars
    const R = W2 + 9
    const arc = (Math.PI / 2) * R
    const len = arc + (BOT - 8 - (TOP + W2))
    this.motes.forEach((m, i) => {
      m.t = (m.t + (dtMs / 1000) * 0.35) % 1
      const sd = i % 2 ? 1 : -1
      const d = m.t * len
      let mx: number
      let my: number
      if (d < arc) {
        const a = -Math.PI / 2 + sd * (d / R)
        mx = CX + Math.cos(a) * R
        my = TOP + W2 + Math.sin(a) * R
      } else {
        mx = CX + sd * R
        my = TOP + W2 + (d - arc)
      }
      m.img.setPosition(this.x - CX + mx, this.y - BOT + my).setAlpha(p * Math.sin(m.t * Math.PI))
    })
    // energy rings pulse out of the crystal
    if (time > this.nextRing && p > 0.2) {
      this.nextRing = time + 700
      const ring = this.scene.add
        .image(this.x, this.crystalGlow.y, 'gate-ring')
        .setTint(this.col.tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(-0.74)
        .setScale(0.4)
      this.scene.tweens.add({ targets: ring, scale: 1.8, alpha: { from: 0.8 * p, to: 0 }, duration: 1300, ease: 'Quad.Out', onComplete: () => ring.destroy() })
    }
    // the barrier crackles: swap pictures and flicker
    if (this.barrier.visible && time > this.flick) {
      this.flick = time + 70 + Math.random() * 90
      this.barrier.setTexture(`gate-barrier-${this.key}-${Math.random() < 0.5 ? 0 : 1}`).setFlipX(Math.random() < 0.5)
      this.barrier.setAlpha(((0.45 - p) / 0.45) * (0.6 + Math.random() * 0.4))
    }
  }

  destroy() {
    for (const img of this.parts) {
      this.scene.tweens.killTweensOf(img)
      img.destroy()
    }
    this.parts = []
  }
}

/** A small still Energy Gate (open, glowing) for the How to Play cards. Its foot is at (x, y). */
export function miniGate(scene: Phaser.Scene, key: GateKey, x: number, y: number, s: number) {
  const img = (b: Box, tex: string, add = false) => {
    const i = scene.add.image((b[0] - CX) * s, (b[1] - BOT) * s, tex).setOrigin(0).setScale(s / K)
    if (add) i.setBlendMode(Phaser.BlendModes.ADD)
    return i
  }
  return scene.add.container(x, y, [
    scene.add.image(0, -95 * s, 'gate-halo').setScale(2 * s).setTint(GATE_COLORS[key].tint).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6),
    img(DOOR_BOX, `gate-mistlit-${key}`),
    img(ARCH_BOX, 'gate-arch'),
    img(ARCH_BOX, `gate-runes-${key}`, true),
    img(CRYSTAL_BOX, `gate-crystal-${key}`),
  ])
}

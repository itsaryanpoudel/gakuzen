// The 20 heroes (grown-up, slim, fierce look) and their magic balls, all drawn
// with code (original designs, no image files). Every hero uses the same
// skeleton, size and 30 poses, so the physics body and the moves never change;
// only the look differs. Pictures are painted at 2× (HERO_K) and shown at half
// size, so they stay sharp on retina screens and when the menu shows them big.
//
// Every magic ball flies at the same speed, as far, and is equally strong:
// only its colours, sparkles and burst are the hero's own.

import type Phaser from 'phaser'
import { HERO_KINDS, type HeroKind } from './constants'
import { HERO_FRAMES, HERO_H, HERO_W, boot, ext, glint, heroPoses, roundRect, shade, sphere, tube, type Ctx, type Pose } from './textures'

/** hero pictures are painted this many times bigger than they are shown */
export const HERO_K = 2
/** the base scale for any sprite showing a hero picture */
export const HERO_S = 1 / HERO_K
const COLS = 15

type Head = 'human' | 'fox' | 'cat' | 'bunny' | 'panda' | 'tanuki' | 'owl' | 'robot' | 'knight'
type Hair = 'short' | 'spiky' | 'pony' | 'long' | 'bob'
type Hat = 'safari' | 'headband' | 'wizard' | 'witch' | 'pirate' | 'tiara' | 'wrap' | 'cloud' | 'leaf' | 'bee' | 'flower' | 'dragon' | 'dino' | 'astro'
export type Particle = 'sparkle' | 'shuriken' | 'ring' | 'flame' | 'flake' | 'leaf' | 'bubble' | 'petal' | 'bolt' | 'star' | 'drop' | 'bat' | 'smoke' | 'diamond' | 'dot' | 'sand' | 'hex' | 'rock'
type Deco = 'none' | 'rays' | 'ring' | 'flames' | 'void' | 'planet' | 'swirl' | 'cracks' | 'bubbles' | 'moon' | 'shuriken' | 'leaf'

export interface MagicSpec {
  /** ball colour ('rainbow' = a rainbow ball) */
  core: string
  /** the bright middle (default white) */
  inner?: string
  glow: string
  /** what flies off it (trail and burst) */
  part: Particle
  /** particle colour(s) */
  pc: string | string[]
  deco: Deco
  /** glowing magic (added light) or solid stuff (rock, honey, bats) */
  add: boolean
}

interface HeroSpec {
  head?: Head
  /** skin, fur or metal */
  skin: string
  /** snout / belly fur */
  muzzle?: string
  hair?: [Hair, string]
  hat?: Hat
  hatCol?: string
  body: string
  /** forearm colour (default: the body colour) */
  sleeve?: string
  hands?: string
  legs: string
  boots: string
  /** a skirt / robe / hakama over the thighs */
  robe?: string
  /** the player's colour goes here */
  acc: 'scarf' | 'belt' | 'none'
  cape?: string
  wings?: 'bee' | 'dragon'
  tail?: 'fox' | 'cat' | 'tanuki' | 'dino'
  stripes?: boolean
  belly?: string
  beads?: boolean
  armor?: boolean
  patch?: boolean
  spike?: string
  magic: MagicSpec
}

const M = (core: string, glow: string, part: Particle, pc: string | string[], deco: Deco, add: boolean, inner?: string): MagicSpec => ({ core, glow, part, pc, deco, add, inner })

export const HEROES: Record<HeroKind, HeroSpec> = {
  explorer: { skin: '#e3ad86', hair: ['short', '#4a2f1a'], hat: 'safari', hatCol: '#b8935a', body: '#c9b48a', legs: '#6b5b3e', boots: '#5a3a20', acc: 'scarf', magic: M('#ffc21a', '#ffb703', 'sparkle', '#fff3a3', 'rays', true) },
  ninja: { skin: '#f1c7a5', hair: ['pony', '#1f1a24'], hat: 'headband', body: '#2f3352', legs: '#262a45', boots: '#1f1a24', acc: 'belt', magic: M('#8f5bd9', '#b794f6', 'shuriken', '#eef0f8', 'shuriken', false) },
  robot: { head: 'robot', skin: '#b8c4d6', body: '#9aa8bf', sleeve: '#8a98b0', hands: '#7d8aa3', legs: '#6c7a92', boots: '#4a5670', acc: 'belt', magic: M('#2fc4ff', '#7fe3ff', 'ring', '#b5f4ff', 'ring', true) },
  fox: { head: 'fox', skin: '#ea8a3a', muzzle: '#fff4e6', tail: 'fox', body: '#f4efe6', hands: '#ea8a3a', robe: '#3b4a8a', legs: '#3b4a8a', boots: '#2b2b3a', acc: 'belt', magic: M('#6fc8ff', '#bdeaff', 'flame', '#9fe2ff', 'none', true) },
  bunny: { head: 'bunny', skin: '#f2ede6', muzzle: '#ffffff', body: '#8ecbff', hands: '#f2ede6', legs: '#dfe9f5', boots: '#b9c8dc', acc: 'scarf', magic: M('#9fdcff', '#d8f3ff', 'flake', '#ffffff', 'none', true) },
  panda: { head: 'panda', skin: '#f7f5f0', muzzle: '#ffffff', body: '#f59f3a', sleeve: '#2a2030', hands: '#2a2030', robe: '#c46f1e', legs: '#2a2030', boots: '#1e1622', beads: true, acc: 'belt', magic: M('#6fd17a', '#b6f0a0', 'leaf', '#8bd96b', 'swirl', false) },
  dragon: { skin: '#f1c7a5', hair: ['short', '#3a2420'], hat: 'dragon', hatCol: '#d9382a', wings: 'dragon', body: '#d9382a', legs: '#3a2a40', boots: '#2a1f2e', acc: 'belt', magic: M('#ff6a00', '#ffb347', 'flame', '#ff9a1f', 'flames', true) },
  sea: { skin: '#e9b994', hair: ['long', '#159a92'], hat: 'tiara', body: '#4ec9c0', robe: '#2fb0a6', legs: '#2b8f88', boots: '#d8f3ef', acc: 'belt', magic: M('#3fb6ff', '#9fe0ff', 'bubble', '#e0f6ff', 'bubbles', false) },
  sakura: { skin: '#f1c7a5', hair: ['bob', '#3a2020'], hat: 'flower', body: '#ff9ebd', robe: '#e0709a', legs: '#c94f7c', boots: '#7a2a4a', acc: 'belt', magic: M('#ff9ebd', '#ffd1df', 'petal', '#ffc2d4', 'none', false) },
  cat: { head: 'cat', skin: '#f5c22e', muzzle: '#fff8dc', tail: 'cat', body: '#2d2a4a', hands: '#f5c22e', legs: '#211f38', boots: '#16142a', acc: 'belt', magic: M('#ffe44d', '#fff59e', 'bolt', '#fff36b', 'none', true) },
  owl: { head: 'owl', skin: '#8a5a3c', muzzle: '#e8d2b0', hat: 'wizard', hatCol: '#3b4fb8', body: '#3b4fb8', hands: '#8a5a3c', robe: '#2f3f9a', legs: '#2a3580', boots: '#e8a13a', acc: 'belt', magic: M('#f6efc4', '#fff9dc', 'star', '#ffe066', 'moon', true) },
  pirate: { skin: '#d9a27a', hair: ['short', '#2a1d16'], hat: 'pirate', patch: true, body: '#b83232', legs: '#3a3a5a', boots: '#2a1d16', acc: 'belt', magic: M('#4a4f63', '#9fd4f0', 'drop', '#5cc8ff', 'none', false, '#b5bdd4') },
  astro: { skin: '#f1c7a5', hair: ['bob', '#6a3f22'], hat: 'astro', body: '#eef2f8', hands: '#dfe5ee', legs: '#cfd6e2', boots: '#8a94a8', acc: 'belt', magic: M('#7a6bff', '#b9b0ff', 'dot', '#ffd6a5', 'planet', false) },
  witch: { skin: '#f1c7a5', hair: ['long', '#5a3290'], hat: 'witch', hatCol: '#2e2340', body: '#5b3a8a', robe: '#4a2e75', legs: '#2a2040', boots: '#2a2040', acc: 'belt', magic: M('#7be07b', '#c3f7a0', 'bat', '#4a2f78', 'bubbles', false) },
  tanuki: { head: 'tanuki', skin: '#9a6b4a', muzzle: '#f4e4cc', tail: 'tanuki', hat: 'leaf', body: '#5f8f4e', hands: '#7a5236', legs: '#3e5f34', boots: '#3a2a20', acc: 'belt', magic: M('#b6e06b', '#e3f5b8', 'smoke', '#f4f1ea', 'leaf', false) },
  knight: { head: 'knight', skin: '#5a5578', body: '#4a4566', sleeve: '#3a3550', hands: '#3a3550', legs: '#2e2a40', boots: '#24202f', cape: '#7a3cff', armor: true, acc: 'belt', magic: M('#3a2060', '#9d6bff', 'diamond', '#c9a3ff', 'void', false, '#d4b5ff') },
  cloud: { skin: '#f1c7a5', hair: ['short', '#6aa8e0'], hat: 'cloud', body: '#7cc4ff', legs: '#4a8fd6', boots: '#3a6fb0', acc: 'scarf', magic: M('rainbow', '#fff2b3', 'dot', ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'], 'none', false) },
  desert: { skin: '#b5835a', hat: 'wrap', hatCol: '#e9c48a', body: '#d9a35b', legs: '#8a5a3c', boots: '#6b4423', acc: 'scarf', magic: M('#f2c46b', '#ffe2a8', 'sand', '#e3a94e', 'swirl', false) },
  bee: { skin: '#f1c7a5', hair: ['bob', '#3a2a20'], hat: 'bee', wings: 'bee', stripes: true, body: '#ffc61a', legs: '#2a2030', boots: '#1e1622', acc: 'none', magic: M('#ffaa1a', '#ffd47a', 'hex', '#ffc233', 'none', false) },
  dino: { skin: '#f1c7a5', hair: ['short', '#5a3a22'], hat: 'dino', hatCol: '#5fbf5a', spike: '#ffd43b', tail: 'dino', belly: '#f2e6a6', body: '#5fbf5a', legs: '#3e8a3b', boots: '#2f6a2d', acc: 'none', magic: M('#a07c5a', '#e0c9a6', 'rock', '#8a6a4a', 'cracks', false, '#e2cbac') },
}

export const isHero = (k: unknown): k is HeroKind => typeof k === 'string' && (HERO_KINDS as readonly string[]).includes(k)
export const heroTex = (k: HeroKind) => `hero-${k}`
export const orbTex = (k: HeroKind) => `orb-${k}`
export const partTex = (k: HeroKind) => `mp-${k}`
/** a white soft glow, tinted per hero (96 px) */
export const GLOW = 'glow-w'
const hex = (c: string) => parseInt(c.slice(1), 16)
/** the magic's glow colour as a number (for tints) */
export const magicGlow = (k: HeroKind) => hex(HEROES[k].magic.glow)
export const magicAdd = (k: HeroKind) => HEROES[k].magic.add
/** a tint for the white rainbow sparkles; undefined = particles keep their own colours */
export const magicTint = (k: HeroKind): number[] | undefined => {
  const pc = HEROES[k].magic.pc
  return Array.isArray(pc) ? pc.map(hex) : undefined
}

// ---------------------------------------------------------------- skeleton

const TH = 22
const SH = 22
const UP = 14.5
const FO = 14
const SPINE = 25
const NECK = 9.5

function rigA(p: Pose) {
  const lean = p.lean ?? 0
  const look = p.look ?? 1
  const hipX = 36 - lean * 14
  const footDy = (h: number, k: number) => Math.cos(h) * TH + Math.cos(h + k) * SH
  const hipY = (p.air ? (lean > 0.7 ? 57 : 55) : 102 - Math.max(footDy(...p.back), footDy(...p.front))) + (p.bob ?? 0)
  const spine = SPINE + (p.breath ?? 0) * 0.4
  const shX = hipX + Math.sin(lean) * spine
  const shY = hipY - Math.cos(lean) * spine
  const tilt = lean * 0.5 + (p.tilt ?? 0)
  return {
    lean,
    look,
    hipX,
    hipY,
    shX,
    shY,
    nX: Math.cos(lean),
    nY: Math.sin(lean),
    tilt,
    hdX: shX + Math.sin(tilt) * NECK,
    hdY: shY - Math.cos(tilt) * NECK,
    flow: p.flow ?? 3,
  }
}
type Rig = ReturnType<typeof rigA>

const line = (ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, c: string) => {
  ctx.strokeStyle = c
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}
const fillPath = (ctx: Ctx, d: string, c: string | CanvasGradient, alpha = 1) => {
  ctx.globalAlpha = alpha
  ctx.fillStyle = c
  ctx.fill(new Path2D(d))
  ctx.globalAlpha = 1
}
const dot = (ctx: Ctx, x: number, y: number, r: number, c: string) => {
  ctx.fillStyle = c
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}
const ell = (ctx: Ctx, x: number, y: number, rx: number, ry: number, rot: number, c: string, alpha = 1) => {
  ctx.globalAlpha = alpha
  ctx.fillStyle = c
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
}
const DARK = '#1e1418'

// ---------------------------------------------------------------- one hero, one pose

export function drawHero(ctx: Ctx, p: Pose, S: HeroSpec, accent: string) {
  const R = rigA(p)
  const { hipX, hipY, shX, shY, nX, nY, flow } = R
  const legPts = ([h, k]: [number, number]) => {
    const [kx, ky] = ext(hipX, hipY, h, TH)
    const [fx, fy] = ext(kx, ky, h + k, SH)
    return { kx, ky, fx, fy }
  }
  const leg = (a: [number, number], dark: number) => {
    const q = legPts(a)
    tube(ctx, hipX, hipY, q.kx, q.ky, 7.6, shade(S.legs, dark))
    tube(ctx, q.kx, q.ky, q.fx, q.fy, 6.4, shade(S.legs, dark))
    boot(ctx, q.fx - 4.5, q.fy - 5.5, 12, 6.5, shade(S.boots, dark))
    return q
  }
  const arm = ([a, e]: [number, number], dark: number) => {
    const [ex, ey] = ext(shX, shY + 2, a, UP)
    const [hx, hy] = ext(ex, ey, a + e, FO)
    tube(ctx, shX, shY + 2, ex, ey, 5.8, shade(S.body, dark - 0.04))
    tube(ctx, ex, ey, hx, hy, 4.8, shade(S.sleeve ?? S.body, dark))
    sphere(ctx, hx, hy, 2.6, 2.6, shade(S.hands ?? S.skin, dark))
    return [hx, hy] as [number, number]
  }

  // --- behind the body: cape, wings, tail, scarf tail
  if (S.cape) {
    const tipX = shX - 12 - flow * 0.9
    fillPath(ctx, `M${shX + 1} ${shY - 1}Q${shX - 9 - flow * 0.4} ${shY + 16} ${tipX} ${hipY + 26}L${shX - 3 - flow * 0.3} ${hipY + 28}Q${shX - 2} ${shY + 18} ${shX + 3} ${shY + 2}Z`, S.cape)
    fillPath(ctx, `M${shX - 2} ${shY + 4}Q${shX - 8 - flow * 0.3} ${shY + 18} ${tipX + 2} ${hipY + 25}L${tipX + 6} ${hipY + 26}Q${shX - 4} ${shY + 18} ${shX} ${shY + 4}Z`, shade(S.cape, -0.3))
  }
  if (S.wings === 'bee') {
    ell(ctx, shX - 8, shY + 1, 9, 3.6, -0.5, '#e3f6ff', 0.7)
    ell(ctx, shX - 6, shY + 6, 7, 2.8, -0.2, '#d2ecfa', 0.7)
    ctx.strokeStyle = 'rgba(120,160,200,0.6)'
    ctx.lineWidth = 0.6
    ctx.beginPath()
    ctx.ellipse(shX - 8, shY + 1, 9, 3.6, -0.5, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (S.wings === 'dragon') {
    const w = shade(S.body, -0.22)
    fillPath(ctx, `M${shX - 1} ${shY + 2}Q${shX - 10} ${shY - 16} ${shX - 21} ${shY - 12}L${shX - 17} ${shY - 6}L${shX - 21} ${shY - 2}L${shX - 15} ${shY + 1}L${shX - 17} ${shY + 6}Q${shX - 8} ${shY + 4} ${shX - 1} ${shY + 8}Z`, w)
    line(ctx, shX - 1, shY + 2, shX - 21, shY - 12, 1.2, shade(S.body, -0.45))
  }
  if (S.tail) {
    const tx = hipX - nX * 4.5
    const ty = hipY - 3
    const f = flow * 0.25
    if (S.tail === 'fox') {
      fillPath(ctx, `M${tx} ${ty}Q${tx - 9} ${ty + 9} ${tx - 18 - f} ${ty + 3}Q${tx - 23 - f} ${ty - 4} ${tx - 19 - f} ${ty - 11}Q${tx - 14} ${ty - 3} ${tx - 3} ${ty - 5}Z`, S.skin)
      fillPath(ctx, `M${tx - 18 - f} ${ty + 3}Q${tx - 23 - f} ${ty - 4} ${tx - 19 - f} ${ty - 11}Q${tx - 15 - f} ${ty - 5} ${tx - 14 - f} ${ty + 2}Z`, S.muzzle ?? '#fff')
    } else if (S.tail === 'tanuki') {
      fillPath(ctx, `M${tx} ${ty}Q${tx - 10} ${ty + 10} ${tx - 17 - f} ${ty + 3}Q${tx - 21 - f} ${ty - 5} ${tx - 15 - f} ${ty - 9}Q${tx - 11} ${ty - 2} ${tx - 3} ${ty - 5}Z`, S.skin)
      line(ctx, tx - 11, ty + 3, tx - 9, ty - 4, 2.4, shade(S.skin, -0.5))
      line(ctx, tx - 16 - f, ty + 1, tx - 14 - f, ty - 6, 2.4, shade(S.skin, -0.5))
    } else if (S.tail === 'cat') {
      ctx.strokeStyle = S.skin
      ctx.lineWidth = 2.6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.quadraticCurveTo(tx - 12 - f, ty + 6, tx - 14 - f, ty - 5)
      ctx.quadraticCurveTo(tx - 15 - f, ty - 13, tx - 10 - f, ty - 15)
      ctx.stroke()
    } else {
      // dino: a thick tail down to the ground, spikes on top
      fillPath(ctx, `M${tx + 1} ${ty - 3}Q${tx - 10} ${ty + 4} ${tx - 22 - f} ${ty + 30}Q${tx - 9} ${ty + 15} ${tx + 1} ${ty + 6}Z`, S.body)
      for (const k of [0.3, 0.55, 0.78]) {
        const x = tx + 1 + (-23 - f) * k
        const y = ty - 3 + 33 * k * k
        fillPath(ctx, `M${x + 2} ${y - 1}L${x - 2} ${y - 5}L${x - 1.5} ${y + 1}Z`, S.spike ?? '#ffd43b')
      }
    }
  }
  if (S.acc === 'scarf') {
    ctx.strokeStyle = shade(accent, -0.15)
    ctx.lineWidth = 3.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(shX - 2, shY - 1)
    ctx.quadraticCurveTo(shX - 7 - flow * 0.5, shY + 5, shX - 5 - flow, shY + 12 - Math.max(0, flow) * 0.5)
    ctx.stroke()
  }
  // long hair hangs behind the shoulders
  if (S.hair?.[0] === 'long') {
    const h = S.hair[1]
    const t = R.tilt * 0.6
    const bx = R.hdX - 6 * Math.cos(t)
    const by = R.hdY - 6
    fillPath(ctx, `M${bx + 3} ${by - 3}Q${bx - 5 - flow * 0.2} ${by + 4} ${bx - 4 - flow * 0.5} ${by + 22}Q${bx + 1} ${by + 24} ${bx + 4} ${by + 20}Q${bx + 2} ${by + 10} ${bx + 7} ${by + 4}Z`, shade(h, -0.1))
  }

  // --- far limbs
  arm(p.armB, -0.3)
  leg(p.back, -0.3)

  // --- torso
  const wTop = 6.4
  const wHip = 5
  {
    const g = ctx.createLinearGradient(hipX - 7, 0, hipX + 8, 0)
    g.addColorStop(0, shade(S.body, -0.25))
    g.addColorStop(0.55, shade(S.body, 0.08))
    g.addColorStop(1, shade(S.body, -0.12))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(shX - nX * wTop, shY - nY * wTop)
    ctx.quadraticCurveTo(shX + nX * (wTop + 3), shY + 5, shX + nX * (wTop + 0.5), shY + nY * 8 + 5)
    ctx.lineTo(hipX + nX * wHip, hipY + nY * wHip)
    ctx.lineTo(hipX - nX * wHip, hipY - nY * wHip)
    ctx.closePath()
    ctx.fill()
  }
  const along = (k: number, off: number): [number, number] => [shX + (hipX - shX) * k + nX * off, shY + (hipY - shY) * k + nY * off]
  if (S.belly) {
    const [a1, b1] = along(0.18, 1)
    const [a2, b2] = along(0.2, wTop + 0.5)
    const [a3, b3] = along(0.95, wHip)
    const [a4, b4] = along(0.95, 0.5)
    fillPath(ctx, `M${a1} ${b1}L${a2} ${b2}L${a3} ${b3}L${a4} ${b4}Z`, S.belly)
  }
  if (S.stripes)
    for (const k of [0.35, 0.65]) {
      const [x1, y1] = along(k, -wTop + 0.4)
      const [x2, y2] = along(k, wTop - 0.2)
      line(ctx, x1, y1, x2, y2, 3.2, '#2a2030')
    }
  if (S.beads)
    for (let i = 0; i < 7; i++) {
      const k = i / 6
      dot(ctx, shX - nX * 2 + (hipX + nX * 3 - shX + nX * 2) * k * 0.8, shY + 1 + (hipY - 6 - shY) * k, 1.1, '#7a4a2a')
    }
  if (S.armor) {
    sphere(ctx, shX - nX * 1, shY + 2, 4.2, 3.6, shade(S.skin, 0.05))
    const [x1, y1] = along(0.3, wTop - 1)
    line(ctx, x1, y1 - 3, x1 - nX * 4, y1 + 4, 1, 'rgba(255,255,255,0.35)')
  }
  if (S.acc === 'belt') {
    line(ctx, hipX - nX * wHip, hipY - nY * wHip - 1.5, hipX + nX * wHip, hipY + nY * wHip - 1.5, 2.8, accent)
    dot(ctx, hipX + nX * 3.6, hipY + nY * 3.6 - 1.5, 1.1, '#ffe8a3')
  }
  if (S.hat === 'astro') ell(ctx, shX + 0.5, shY - 0.5, 5.2, 2.4, R.lean, '#cfd6e2')

  // --- near leg, robe over the thighs
  const qF = leg(p.front, 0)
  if (S.robe) {
    const qB = legPts(p.back)
    const bot = (q: { kx: number; ky: number; fx: number; fy: number }) => [q.kx + (q.fx - q.kx) * 0.35, q.ky + (q.fy - q.ky) * 0.35]
    const [bx1, by1] = bot(qB)
    const [fx1, fy1] = bot(qF)
    const lo = Math.min(bx1, fx1) - 4
    const hi = Math.max(bx1, fx1) + 4
    const g = ctx.createLinearGradient(lo, 0, hi, 0)
    g.addColorStop(0, shade(S.robe, -0.25))
    g.addColorStop(0.6, S.robe)
    g.addColorStop(1, shade(S.robe, -0.1))
    fillPath(ctx, `M${hipX - nX * (wHip + 0.5)} ${hipY - 4}L${hipX + nX * (wHip + 0.8)} ${hipY - 4}L${hi} ${Math.max(by1, fy1) + 2}Q${(lo + hi) / 2} ${Math.max(by1, fy1) + 4} ${lo} ${Math.max(by1, fy1) + 2}Z`, g)
    if (S.acc === 'belt') line(ctx, hipX - nX * wHip, hipY - 4.5, hipX + nX * (wHip + 0.5), hipY - 4.5, 2.6, accent)
  }

  // --- neck + head
  line(ctx, shX, shY, R.hdX - Math.sin(R.tilt) * 2, R.hdY + 5, 4.4, shade(S.head === 'robot' || S.head === 'knight' ? '#4a5266' : S.skin, -0.18))
  if (S.acc === 'scarf') ell(ctx, shX + 0.6, shY - 0.4, 6, 2.8, R.lean, accent)
  ctx.save()
  ctx.translate(R.hdX, R.hdY)
  ctx.rotate(R.tilt * 0.6)
  ctx.scale(R.look, 1)
  drawHead(ctx, p, S, accent, flow)
  ctx.restore()

  // --- near arm + what it holds
  const [hx, hy] = arm(p.armF, 0)
  if (p.prop === 'compass' || p.prop === 'compass2') {
    dot(ctx, hx + 2, hy - 2, 3.8, '#c9a227')
    dot(ctx, hx + 2, hy - 2, 2.7, '#f8f9fa')
    const a = p.prop === 'compass' ? -0.6 : 0.4
    line(ctx, hx + 2, hy - 2, hx + 2 + Math.sin(a) * 2.5, hy - 2 - Math.cos(a) * 2.5, 1, '#c92a2a')
  }
  if (p.prop === 'lantern') handOrb(ctx, hx + 4, hy - 1, 5, S.magic)
}

/** the hero's own magic ball glowing in the hand (the casting pose) */
function handOrb(ctx: Ctx, x: number, y: number, r: number, m: MagicSpec) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6)
  g.addColorStop(0, m.glow)
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.globalAlpha = 0.7
  ctx.fillStyle = g
  ctx.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2)
  ctx.globalAlpha = 1
  ballBody(ctx, x, y, r, m)
}

// ---------------------------------------------------------------- heads (profile, facing right; origin = skull centre)

function drawHead(ctx: Ctx, p: Pose, S: HeroSpec, accent: string, flow: number) {
  const head = S.head ?? 'human'
  const closed = p.eyes === 'closed'
  const eye = (x: number, y: number, iris = DARK, size = 1) => {
    if (closed) return line(ctx, x - 1.4 * size, y, x + 1.2 * size, y, 0.9, DARK)
    ell(ctx, x, y, 1.5 * size, 1 * size, 0.05, '#ffffff')
    dot(ctx, x + 0.6 * size, y + 0.05, 0.75 * size, iris)
    glint(ctx, x + 0.85 * size, y - 0.3 * size, 0.3)
  }
  const brow = (c: string, x1 = 2.3, y1 = -3.4, x2 = 5.9, y2 = -2.2, w = 1.25) => line(ctx, x1, y1, x2, y2, w, c)
  const mouthLine = (x: number, y: number, c: string) => {
    if (p.mouth === 'open') ell(ctx, x + 0.6, y, 1.1, 0.9, 0, '#5a1e18')
    else line(ctx, x - 0.6, y + 0.3, x + 1.2, y, 0.8, c)
  }
  const hairBack = () => {
    if (!S.hair) return
    const [style, h] = S.hair
    if (style === 'pony') {
      fillPath(ctx, `M-5 -7Q${-11 - flow * 0.5} -7.5 ${-13 - flow * 0.7} ${4 - flow * 0.3}Q${-9 - flow * 0.3} -1 -5 -3Z`, shade(h, -0.08))
    }
  }
  const hairFront = () => {
    if (!S.hair) return
    const [style, h] = S.hair
    const g = ctx.createLinearGradient(-6, -9, 4, 2)
    g.addColorStop(0, shade(h, 0.18))
    g.addColorStop(1, shade(h, -0.15))
    fillPath(ctx, 'M-7 1.5Q-8.2 -7.6 -0.5 -8.7Q6 -9.1 6.9 -3.2Q5.4 -5 3.2 -4.8Q1.5 -3.4 -0.2 -4.4Q-2.6 -1 -3.4 1.2Q-5 3 -7 1.5Z', g)
    if (style === 'spiky') fillPath(ctx, 'M-6 -6L-9.5 -9.2L-4 -8.3ZM-3 -8.5L-5 -12L0 -9ZM0.5 -8.8L1 -12.5L4 -8.3ZM3.5 -8L6.5 -10.5L6.2 -5.5Z', h)
    if (style === 'bob') fillPath(ctx, 'M-7 1Q-8 6.5 -4.8 7.2L-2.5 6.6Q-3.6 3 -3 0.4Z', shade(h, -0.08))
    if (style === 'long') fillPath(ctx, 'M-7 1Q-8.4 7 -6 10L-3 8.8Q-3.8 4 -3 0.4Z', shade(h, -0.08))
    if (style === 'pony') line(ctx, -5.6, -5.6, -4.6, -3.2, 1.6, accent)
    line(ctx, -4, -7, 2, -7.6, 0.8, 'rgba(255,255,255,0.3)')
  }
  const humanFace = () => {
    sphere(ctx, -0.6, -0.8, 6.4, 7.2, S.skin)
    const g = ctx.createLinearGradient(0, -6, 4, 7)
    g.addColorStop(0, shade(S.skin, 0.06))
    g.addColorStop(1, shade(S.skin, -0.14))
    fillPath(ctx, 'M-3.6 3.4Q-1 7.6 3.6 6.9Q5.4 6.5 5.6 5L5.5 4.6Q6.1 4.1 5.6 3.3Q6.6 2.6 7.3 1.4L6.9 0.9Q6.2 -0.6 5.9 -2.4Q5.8 -4.6 3.5 -6.2Z', g)
    fillPath(ctx, 'M-3.6 3.4Q-1 7.6 3.6 6.9Q1.6 5.6 -1.2 4.6Z', 'rgba(60,20,10,0.14)')
    ell(ctx, -1.9, 0.8, 1.4, 2.1, 0, shade(S.skin, -0.16))
    eye(4.3, -1.3)
    brow(S.hair ? shade(S.hair[1], -0.2) : '#2a1c14')
    mouthLine(4.4, 4.5, shade(S.skin, -0.45))
  }

  switch (head) {
    case 'human': {
      hairBack()
      humanFace()
      hairFront()
      break
    }
    case 'fox':
    case 'cat':
    case 'tanuki': {
      const fur = S.skin
      const lite = S.muzzle ?? '#fff'
      const cat = head === 'cat'
      const tan = head === 'tanuki'
      // far ear
      if (tan) sphere(ctx, -3.6, -6.4, 2.6, 2.6, shade(fur, -0.3))
      else fillPath(ctx, cat ? 'M-4 -5L-4.6 -13L0 -6.6Z' : 'M-3.5 -5.5L-4 -15L0.5 -7Z', shade(fur, -0.25))
      sphere(ctx, -1, -0.5, 6.3, 6.8, fur)
      const tip = cat ? 8.2 : tan ? 9 : 10.2
      fillPath(ctx, `M2 -3Q6 -2 ${tip} 1.6Q${tip - 0.2} 3 ${tip - 1.7} 3.2Q6 3.6 4.5 5.2Q1 6.8 -2 5Z`, fur)
      fillPath(ctx, `M3 3.4Q6.5 3.4 ${tip - 1.2} 2.6Q${tip - 2.2} 4.4 5 5.6Q2.5 6.6 0 5.6Z`, lite)
      fillPath(ctx, 'M-2.4 2.6Q-0.6 7.6 3 6.2Q0 5 -0.6 2.2Z', lite)
      if (tan) fillPath(ctx, 'M1.2 -2.6Q4 -3.6 6.8 -1.6Q6 1 3.6 0.8Q1.6 0.6 1.2 -2.6Z', shade(fur, -0.55))
      sphere(ctx, tip - 0.3, 1.3, 1.2, 1, DARK)
      // near ear
      if (tan) {
        sphere(ctx, -1.2, -7, 2.8, 2.8, shade(fur, -0.15))
        dot(ctx, -1.2, -7, 1.3, shade(fur, -0.5))
      } else {
        fillPath(ctx, cat ? 'M-1.5 -6L0.6 -13.6L3.4 -6.2Z' : 'M-1.5 -6L0.8 -15.5L3.5 -6.2Z', fur)
        fillPath(ctx, cat ? 'M-0.4 -6.8L0.7 -11.4L2.3 -6.8Z' : 'M-0.4 -7L0.9 -13L2.4 -7Z', cat ? '#ffb3c0' : lite)
      }
      eye(4.3, -1.6, tan ? '#3a2418' : '#5a3a10')
      brow(shade(fur, -0.55), 2.3, -3.8, 6, -2.6, 1.3)
      line(ctx, 5.2, 4.1, tip - 1.8, 3.4, 0.7, DARK)
      if (cat) {
        line(ctx, 6, 2.4, 10.5, 1.4, 0.4, 'rgba(30,20,24,0.6)')
        line(ctx, 6, 3, 10.4, 3.2, 0.4, 'rgba(30,20,24,0.6)')
      }
      break
    }
    case 'bunny': {
      const fur = S.skin
      for (const [a, dark] of [[-0.62, -0.15], [-0.32, 0]] as const) {
        ctx.save()
        ctx.translate(-1.5, -6)
        ctx.rotate(a - flow * 0.01)
        ell(ctx, 0, -8, 2.6, 8.4, 0, shade(fur, dark))
        ell(ctx, 0.3, -8, 1.2, 6.4, 0, '#ffc2cf')
        ctx.restore()
      }
      sphere(ctx, -0.8, -0.6, 6.4, 6.9, fur)
      fillPath(ctx, 'M2.5 -2.4Q7.8 -1.2 8 1.6Q7.6 4 5 5Q1 6.6 -2 5Z', fur)
      sphere(ctx, 7.6, 1, 1, 0.8, '#f497b0')
      eye(4.2, -1.4, '#7a2e3a')
      brow(shade(fur, -0.55))
      line(ctx, 5, 4, 6.8, 3.6, 0.7, '#7a5560')
      break
    }
    case 'panda': {
      sphere(ctx, -3.2, -6.6, 2.7, 2.7, DARK)
      sphere(ctx, -0.8, -0.6, 6.6, 7, S.skin)
      fillPath(ctx, 'M2.5 -2.5Q7.4 -1.4 7.8 1.6Q7.4 4 5 5Q1 6.6 -2 5Z', S.skin)
      sphere(ctx, -0.6, -7.3, 2.6, 2.6, '#2a2030')
      ell(ctx, 4.2, -1.1, 2.5, 1.9, -0.3, DARK)
      if (closed) line(ctx, 3.2, -1.2, 5.2, -1.2, 0.8, '#ffffff')
      else {
        dot(ctx, 4.6, -1.2, 0.95, '#ffffff')
        dot(ctx, 4.9, -1.2, 0.55, DARK)
      }
      brow(DARK, 2.4, -4.2, 6, -3.2, 1.2)
      sphere(ctx, 7.6, 1, 1.1, 0.9, DARK)
      line(ctx, 5, 4.1, 6.8, 3.6, 0.7, DARK)
      break
    }
    case 'owl': {
      fillPath(ctx, 'M-3 -6L-5.5 -11.5L0 -7Z', shade(S.skin, -0.25))
      sphere(ctx, -0.4, -0.4, 7.2, 7.4, S.skin)
      ell(ctx, 2.6, 0.4, 4.4, 5.6, 0, S.muzzle ?? '#e8d2b0')
      fillPath(ctx, 'M0 -6.6L-1.5 -12L3 -7Z', shade(S.skin, -0.1))
      if (closed) line(ctx, 3, -1, 6, -1, 1, DARK)
      else {
        dot(ctx, 4.4, -1, 2.2, '#ffcf4a')
        dot(ctx, 4.9, -0.9, 1.15, DARK)
        glint(ctx, 5.2, -1.4, 0.35)
      }
      brow(shade(S.skin, -0.5), 1.8, -4.2, 6.4, -2.6, 1.6)
      fillPath(ctx, 'M6 -0.6Q8.8 0.2 8.2 2.8Q7.6 1.6 6.3 1.6Z', '#f59f3a')
      break
    }
    case 'robot': {
      const g = ctx.createLinearGradient(-6, -8, 6, 6)
      g.addColorStop(0, shade(S.skin, 0.3))
      g.addColorStop(0.55, S.skin)
      g.addColorStop(1, shade(S.skin, -0.3))
      line(ctx, -1, -7, -2.2, -12.4, 1, '#6c7a92')
      sphere(ctx, -2.3, -13, 1.6, 1.6, accent)
      ctx.fillStyle = g
      roundRect(ctx, -6.8, -7.6, 13.8, 14, 4)
      ctx.fill()
      fillPath(ctx, 'M-6.8 3L7 3L6.6 5.6Q4 6.6 -4.6 6.4Q-6.8 6 -6.8 3Z', 'rgba(20,30,50,0.22)')
      ctx.fillStyle = '#16202c'
      roundRect(ctx, 1, -3.8, 6.4, 4.8, 1.6)
      ctx.fill()
      if (closed) line(ctx, 2.4, -1.4, 6.4, -1.4, 0.8, '#7ff6ff')
      else fillPath(ctx, 'M2.2 -2.7L6.8 -1.6L6.8 -0.5L2.2 -1.3Z', '#7ff6ff')
      sphere(ctx, -2.4, 0, 1.7, 1.7, '#7d8aa3')
      line(ctx, 3, 4.4, 6, 4.4, 0.7, '#4a5670')
      break
    }
    case 'knight': {
      fillPath(ctx, `M-1 -8Q${-8 - flow * 0.4} -12 ${-14 - flow * 0.8} ${-4 - flow * 0.2}Q${-8 - flow * 0.3} -7.5 -3 -5Z`, S.cape ? shade(S.cape, 0.2) : accent)
      sphere(ctx, -0.5, -0.8, 6.8, 7.6, S.skin)
      const g = ctx.createLinearGradient(0, -7, 6, 6)
      g.addColorStop(0, shade(S.skin, 0.25))
      g.addColorStop(1, shade(S.skin, -0.25))
      fillPath(ctx, 'M0.6 -6.8Q7.4 -5.2 7.6 0.5Q7.4 5.6 3.4 7.1L-2 6.2Q0.6 0 0.6 -6.8Z', g)
      fillPath(ctx, 'M2 -2.6L7.6 -1.7L7.6 -0.4L2 -1.2Z', '#100c18')
      if (!closed) ell(ctx, 5.2, -1.3, 1.1, 0.45, 0.1, '#d4b5ff')
      line(ctx, -3, -6, 3, -7.2, 0.8, 'rgba(255,255,255,0.35)')
      dot(ctx, 2.6, 3, 0.5, shade(S.skin, -0.4))
      dot(ctx, 4.4, 3.2, 0.5, shade(S.skin, -0.4))
      break
    }
  }

  // hats and hoods
  const hc = S.hatCol ?? accent
  switch (S.hat) {
    case 'safari': {
      ell(ctx, 0.5, -6.6, 10.5, 2, 0, shade(hc, -0.18))
      const g = ctx.createLinearGradient(-6, 0, 6, 0)
      g.addColorStop(0, shade(hc, 0.15))
      g.addColorStop(1, shade(hc, -0.2))
      ctx.fillStyle = g
      roundRect(ctx, -6, -12.4, 11.5, 6.4, 3)
      ctx.fill()
      ctx.fillStyle = shade(hc, -0.5)
      ctx.fillRect(-6, -7.8, 11.5, 1.6)
      break
    }
    case 'headband':
      fillPath(ctx, 'M-6.8 -3.4Q0 -6.4 6.2 -4.4L6.1 -2.8Q0 -4.8 -6.9 -1.8Z', accent)
      ctx.strokeStyle = shade(accent, -0.1)
      ctx.lineWidth = 1.5
      ctx.lineCap = 'round'
      for (const d of [0, 2.4]) {
        ctx.beginPath()
        ctx.moveTo(-6.6, -2.6)
        ctx.quadraticCurveTo(-9 - flow * 0.3, -3 + d, -12 - flow * 0.6, -1 + d + flow * 0.08)
        ctx.stroke()
      }
      break
    case 'wizard':
      ell(ctx, 0, -6.8, 10, 2.2, 0, shade(hc, -0.25))
      fillPath(ctx, `M-6.5 -7.5Q-3.5 -15 ${-10 - flow * 0.3} -20Q-1.5 -16 6 -7.5Z`, hc)
      fillPath(ctx, `M2 -7.5Q-1.5 -15 ${-10 - flow * 0.3} -20Q-0.5 -16 6 -7.5Z`, shade(hc, -0.2))
      starAt(ctx, -2, -11, 1.7, '#ffd43b')
      break
    case 'witch':
      ell(ctx, 0, -6.6, 12, 2, 0, hc)
      fillPath(ctx, `M-6 -7L-3 -15Q-5 -19 ${-10 - flow * 0.3} -20Q-3 -19.5 -0.5 -15L5.8 -7Z`, hc)
      fillPath(ctx, 'M-6 -8.8L5.5 -8.8L5.8 -7L-6.1 -7Z', accent)
      break
    case 'pirate':
      fillPath(ctx, 'M-9.5 -5.6Q-6 -14 0.5 -13.6Q7 -13 9.6 -5.6Q4 -8.6 0 -8.4Q-5 -8.2 -9.5 -5.6Z', '#211a22')
      line(ctx, -9, -5.9, 9, -5.9, 0.7, '#d4a017')
      dot(ctx, 0.5, -10.6, 1.3, '#f8f9fa')
      break
    case 'tiara':
      fillPath(ctx, 'M-2 -7.6Q0 -12.6 3 -8Z', '#ffc9d6')
      line(ctx, 0.4, -8, 0.6, -11, 0.4, '#f497b0')
      dot(ctx, -3.2, -7.8, 0.8, '#ffffff')
      dot(ctx, 4.2, -7.4, 0.8, '#ffffff')
      break
    case 'wrap':
      fillPath(ctx, `M-6.4 -2Q${-10 - flow * 0.4} 1 ${-12 - flow * 0.6} 7Q${-8 - flow * 0.2} 4 -5.6 0Z`, shade(hc, -0.15))
      sphere(ctx, -0.6, -0.8, 6.4, 7.2, S.skin)
      fillPath(ctx, 'M-7.2 0Q-8.6 -9.6 0 -9.9Q6.9 -9.8 7.1 -4Q0 -6 -6.4 0.4Z', hc)
      line(ctx, -6, -6, 5, -7.6, 0.6, shade(hc, -0.25))
      line(ctx, -6.8, -2.6, 6, -5.4, 0.6, shade(hc, -0.25))
      humanFaceOnly(ctx, p, S)
      dot(ctx, 4.2, -6.2, 2, '#6b4a2a')
      dot(ctx, 4.2, -6.2, 1.4, '#8fd3ff')
      break
    case 'cloud':
      for (const [x, y, r] of [[-5, -6.5, 3.2], [-1, -8.6, 3.8], [3.4, -7.4, 3.2], [-6.4, -3, 2.4]] as const) sphere(ctx, x, y, r, r * 0.9, '#ffffff')
      break
    case 'leaf':
      ctx.save()
      ctx.translate(0, -9)
      ctx.rotate(-0.5)
      ell(ctx, 0, -3, 2.2, 4, 0, '#6bbf4e')
      line(ctx, 0, 1, 0, -6, 0.5, '#3e8a3b')
      ctx.restore()
      break
    case 'bee':
      ctx.strokeStyle = DARK
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.moveTo(1, -7.6)
      ctx.quadraticCurveTo(3, -12, 6, -14)
      ctx.moveTo(-1, -8)
      ctx.quadraticCurveTo(0, -12.5, 2, -15)
      ctx.stroke()
      dot(ctx, 6, -14, 1.2, DARK)
      dot(ctx, 2, -15, 1.2, DARK)
      break
    case 'flower':
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        ell(ctx, -3 + Math.cos(a) * 1.5, -6.6 + Math.sin(a) * 1.5, 1.3, 0.9, a, '#ffc2d4')
      }
      dot(ctx, -3, -6.6, 0.7, '#ffd43b')
      break
    case 'dragon':
    case 'dino': {
      const g = ctx.createLinearGradient(-8, -9, 4, 6)
      g.addColorStop(0, shade(hc, 0.15))
      g.addColorStop(1, shade(hc, -0.25))
      fillPath(ctx, 'M4.6 -6.6Q-0.5 -10.6 -6 -7Q-9.2 -3 -8 3Q-7 7.6 -3.4 8.6L-2.2 4Q-3 0 -1.5 -3Q1 -5.6 4.8 -4.4Z', g)
      if (S.hat === 'dragon') {
        fillPath(ctx, 'M-2.4 -8.6Q-7 -12.6 -11.4 -11.4Q-7 -9.6 -4.6 -6.6Z', '#fff1c9')
        fillPath(ctx, 'M1 -8.6Q-2 -13 -5.6 -13Q-2 -11 -1 -7.8Z', '#f0dfb0')
      } else for (const [x, y, dx, dy] of [[1.6, -8.6, 0.6, -3.6], [-2.6, -9.2, -1.4, -3.6], [-6.2, -6.6, -3.2, -2.4], [-8.2, -2.2, -3.8, -0.4]] as const) fillPath(ctx, `M${x - 1.4} ${y + 0.6}L${x + dx} ${y + dy}L${x + 1.4} ${y - 0.2}Z`, S.spike ?? '#ffd43b')
      break
    }
    case 'astro': {
      ctx.globalAlpha = 0.18
      dot(ctx, 0.6, -0.2, 10.6, '#bfe8ff')
      ctx.globalAlpha = 1
      ctx.strokeStyle = 'rgba(238,244,255,0.95)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(0.6, -0.2, 10.6, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(0.6, -0.2, 8.4, -2.6, -1.7)
      ctx.stroke()
      break
    }
  }
  if (S.patch) {
    line(ctx, -6.4, -4.4, 6.2, -3, 0.7, DARK)
    ell(ctx, 4.5, -1.2, 1.9, 1.6, 0, DARK)
  }
}

/** the desert ranger's face under the turban (no hair) */
function humanFaceOnly(ctx: Ctx, p: Pose, S: HeroSpec) {
  const g = ctx.createLinearGradient(0, -6, 4, 7)
  g.addColorStop(0, shade(S.skin, 0.06))
  g.addColorStop(1, shade(S.skin, -0.14))
  fillPath(ctx, 'M-3.6 3.4Q-1 7.6 3.6 6.9Q5.4 6.5 5.6 5L5.5 4.6Q6.1 4.1 5.6 3.3Q6.6 2.6 7.3 1.4L6.9 0.9Q6.2 -0.6 5.9 -2.4Q5.8 -4 4.2 -4.6Z', g)
  ell(ctx, -1.9, 0.8, 1.4, 2.1, 0, shade(S.skin, -0.16))
  if (p.eyes === 'closed') line(ctx, 2.9, -1.3, 5.5, -1.3, 0.9, DARK)
  else {
    ell(ctx, 4.3, -1.3, 1.5, 1, 0.05, '#ffffff')
    dot(ctx, 4.9, -1.25, 0.75, DARK)
  }
  line(ctx, 2.3, -3.2, 5.9, -2.2, 1.25, '#2a1c14')
  if (p.mouth === 'open') ell(ctx, 5, 4.5, 1.1, 0.9, 0, '#5a1e18')
  else line(ctx, 3.8, 4.8, 5.6, 4.5, 0.8, shade(S.skin, -0.45))
}

function starAt(ctx: Ctx, x: number, y: number, r: number, c: string) {
  ctx.fillStyle = c
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const q = i % 2 ? r * 0.45 : r
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q)
  }
  ctx.closePath()
  ctx.fill()
}

// ---------------------------------------------------------------- textures

/** Make (once) the 30-frame sheet for one hero: painted at 2×, 15 frames a row.
 *  Frames are named 0–29 like before. Returns the texture key. */
export function makeHero(scene: Phaser.Scene, kind: HeroKind, color: string) {
  const key = heroTex(kind)
  if (scene.textures.exists(key)) return key
  const W = HERO_W * HERO_K
  const H = HERO_H * HERO_K
  const tex = scene.textures.createCanvas(key, W * COLS, H * Math.ceil(HERO_FRAMES / COLS))
  if (!tex) return key
  const ctx = tex.getContext()
  heroPoses().forEach((p, f) => {
    ctx.save()
    ctx.translate((f % COLS) * W, Math.floor(f / COLS) * H)
    ctx.beginPath()
    ctx.rect(0, 0, W, H)
    ctx.clip()
    ctx.scale(HERO_K, HERO_K)
    drawHero(ctx, p, HEROES[kind], color)
    ctx.restore()
  })
  tex.refresh()
  for (let f = 0; f < HERO_FRAMES; f++) tex.add(f, 0, (f % COLS) * W, Math.floor(f / COLS) * H, W, H)
  return key
}

/** One picture of all 20 heroes from the chest up (for the hero picker),
 *  frame = hero id. Each cell is 72 × 64 shown (144 × 128 painted). */
export const PORTRAIT = { w: 72, h: 64 }
export function makePortraits(scene: Phaser.Scene, color: string) {
  const key = 'hero-portraits'
  if (scene.textures.exists(key)) return key
  const W = PORTRAIT.w * HERO_K
  const H = PORTRAIT.h * HERO_K
  const cols = 5
  const tex = scene.textures.createCanvas(key, W * cols, H * Math.ceil(HERO_KINDS.length / cols))
  if (!tex) return key
  const ctx = tex.getContext()
  const pose = heroPoses()[0]
  HERO_KINDS.forEach((k, i) => {
    ctx.save()
    ctx.translate((i % cols) * W, Math.floor(i / cols) * H)
    ctx.beginPath()
    ctx.rect(0, 0, W, H)
    ctx.clip()
    ctx.scale(HERO_K, HERO_K)
    // zoomed in on the head and chest
    ctx.translate(PORTRAIT.w / 2, 31)
    ctx.scale(1.5, 1.5)
    ctx.translate(-37, -24)
    drawHero(ctx, pose, HEROES[k], color)
    ctx.restore()
    tex.add(k, 0, (i % cols) * W, Math.floor(i / cols) * H, W, H)
  })
  tex.refresh()
  return key
}

// ---------------------------------------------------------------- magic

/** the ball itself (gradient body, decoration, shine) at (x, y), radius r */
export function ballBody(ctx: Ctx, x: number, y: number, r: number, m: MagicSpec) {
  ctx.save()
  ctx.translate(x, y)
  const deco = m.deco
  if (deco === 'rays')
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4
      const b = 0.2
      fillPath(ctx, `M${Math.cos(a - b) * r * 1.1} ${Math.sin(a - b) * r * 1.1}L${Math.cos(a) * r * 1.75} ${Math.sin(a) * r * 1.75}L${Math.cos(a + b) * r * 1.1} ${Math.sin(a + b) * r * 1.1}Z`, m.glow)
    }
  if (deco === 'flames')
    for (const [dx, dy, rot, s] of [[-0.55, -0.7, -0.45, 0.7], [0, -1, 0, 0.85], [0.55, -0.7, 0.45, 0.7]] as const) {
      ctx.save()
      ctx.translate(dx * r, dy * r)
      ctx.rotate(rot)
      paintPart(ctx, 'flame', m.glow, r * s)
      ctx.restore()
    }
  if (deco === 'void') {
    ctx.strokeStyle = m.glow
    ctx.lineWidth = r * 0.16
    ctx.setLineDash([r * 0.9, r * 0.5])
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  }
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.05, 0, 0, r)
  if (m.core === 'rainbow') {
    ;['#ffffff', '#ffe066', '#ff8fab', '#74c0fc', '#9775fa'].forEach((c, i) => g.addColorStop([0, 0.35, 0.6, 0.85, 1][i], c))
  } else {
    g.addColorStop(0, m.inner ?? '#ffffff')
    g.addColorStop(0.3, m.inner ?? shade(m.core, 0.45))
    g.addColorStop(0.78, m.core)
    g.addColorStop(1, shade(m.core, -0.3))
  }
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()
  const pc = Array.isArray(m.pc) ? m.pc[0] : m.pc
  if (deco === 'ring' || deco === 'planet') {
    ctx.strokeStyle = pc
    ctx.lineWidth = r * (deco === 'ring' ? 0.12 : 0.17)
    ctx.beginPath()
    if (deco === 'ring') ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2)
    else ctx.ellipse(0, 0, r * 1.75, r * 0.46, -0.31, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (deco === 'swirl') {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'
    ctx.lineWidth = r * 0.12
    ctx.stroke(new Path2D(`M${-r * 0.65} 0A${r * 0.65} ${r * 0.65} 0 1 1 0 ${r * 0.65}A${r * 0.42} ${r * 0.42} 0 1 1 ${r * 0.25} ${-r * 0.2}`))
  }
  if (deco === 'cracks') {
    ctx.strokeStyle = shade(m.core, -0.45)
    ctx.lineWidth = r * 0.1
    ctx.stroke(new Path2D(`M${-r * 0.55} ${-r * 0.2}L${-r * 0.1} 0L${-r * 0.25} ${r * 0.5}M${-r * 0.1} 0L${r * 0.4} ${-r * 0.12}L${r * 0.62} ${r * 0.3}`))
  }
  if (deco === 'bubbles') for (const [dx, dy, s] of [[0.35, 0.3, 0.16], [-0.2, 0.45, 0.1], [0.5, -0.15, 0.08]] as const) dot(ctx, dx * r, dy * r, s * r, 'rgba(255,255,255,0.6)')
  if (deco === 'moon') fillPath(ctx, `M${r * 0.15} ${-r * 0.8}A${r * 0.82} ${r * 0.82} 0 0 1 ${r * 0.15} ${r * 0.8}A${r * 0.62} ${r * 0.62} 0 0 0 ${r * 0.15} ${-r * 0.8}Z`, shade(m.core, -0.25), 0.55)
  if (deco === 'shuriken') {
    ctx.save()
    ctx.rotate(0.35)
    paintPart(ctx, 'shuriken', '#eef0f8', r * 0.62)
    ctx.restore()
  }
  if (deco === 'leaf') {
    ctx.save()
    ctx.rotate(-0.6)
    paintPart(ctx, 'leaf', '#4fae4f', r * 0.75)
    ctx.restore()
  }
  ell(ctx, -r * 0.32, -r * 0.42, r * 0.3, r * 0.17, -0.5, '#ffffff', 0.75)
  ctx.restore()
}

/** one particle shape (centred at 0,0, about `s` in radius) */
export function paintPart(ctx: Ctx, t: Particle, c: string, s: number) {
  const F = (d: string, col = c, a = 1) => fillPath(ctx, d, col, a)
  switch (t) {
    case 'sparkle':
      return F(`M0 ${-s}Q${s * 0.18} ${-s * 0.18} ${s} 0Q${s * 0.18} ${s * 0.18} 0 ${s}Q${-s * 0.18} ${s * 0.18} ${-s} 0Q${-s * 0.18} ${-s * 0.18} 0 ${-s}Z`)
    case 'shuriken':
      F(`M0 ${-s}Q${s * 0.3} ${-s * 0.3} ${s} 0Q${s * 0.3} ${s * 0.3} 0 ${s}Q${-s * 0.3} ${s * 0.3} ${-s} 0Q${-s * 0.3} ${-s * 0.3} 0 ${-s}Z`)
      return dot(ctx, 0, 0, s * 0.2, '#5a5f75')
    case 'ring':
      ctx.strokeStyle = c
      ctx.lineWidth = s * 0.28
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2)
      return ctx.stroke()
    case 'flame':
      F(`M0 ${-s * 1.2}Q${s * 0.9} ${-s * 0.1} ${s * 0.6} ${s * 0.5}Q0 ${s * 1.1} ${-s * 0.6} ${s * 0.5}Q${-s * 0.9} ${-s * 0.1} 0 ${-s * 1.2}Z`)
      return F(`M0 ${-s * 0.3}Q${s * 0.4} ${s * 0.15} ${s * 0.25} ${s * 0.45}Q0 ${s * 0.7} ${-s * 0.25} ${s * 0.45}Q${-s * 0.4} ${s * 0.15} 0 ${-s * 0.3}Z`, '#ffffff', 0.65)
    case 'flake':
      for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) line(ctx, Math.sin(a) * s, -Math.cos(a) * s, -Math.sin(a) * s, Math.cos(a) * s, s * 0.22, c)
      return
    case 'leaf':
      F(`M${-s} 0Q0 ${-s * 0.9} ${s} 0Q0 ${s * 0.9} ${-s} 0Z`)
      return line(ctx, -s, 0, s * 0.8, 0, s * 0.12, shade(c, -0.35))
    case 'bubble':
      ctx.globalAlpha = 0.3
      dot(ctx, 0, 0, s * 0.8, c)
      ctx.globalAlpha = 1
      ctx.strokeStyle = c
      ctx.lineWidth = s * 0.16
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2)
      ctx.stroke()
      return dot(ctx, -s * 0.3, -s * 0.3, s * 0.18, '#ffffff')
    case 'petal':
      return F(`M0 ${s}Q${-s * 0.95} ${s * 0.1} ${-s * 0.4} ${-s * 0.7}L0 ${-s * 0.35}L${s * 0.4} ${-s * 0.7}Q${s * 0.95} ${s * 0.1} 0 ${s}Z`)
    case 'bolt':
      return F(`M${s * 0.25} ${-s * 1.1}L${-s * 0.55} ${s * 0.15}H${-s * 0.02}L${-s * 0.25} ${s * 1.1}L${s * 0.6} ${-s * 0.2}H${s * 0.05}Z`)
    case 'star':
      return starAt(ctx, 0, 0, s, c)
    case 'drop':
      F(`M0 ${-s}Q${s * 0.75} 0 ${s * 0.6} ${s * 0.35}A${s * 0.62} ${s * 0.62} 0 0 1 ${-s * 0.6} ${s * 0.35}Q${-s * 0.75} 0 0 ${-s}Z`)
      return dot(ctx, -s * 0.2, s * 0.2, s * 0.15, 'rgba(255,255,255,0.7)')
    case 'bat':
      F(`M0 ${-s * 0.2}Q${s * 0.3} ${-s * 0.6} ${s * 0.4} ${-s * 0.2}Q${s * 0.8} ${-s * 0.6} ${s * 1.2} ${-s * 0.3}Q${s} 0 ${s * 0.9} ${s * 0.3}Q${s * 0.6} ${s * 0.05} ${s * 0.4} ${s * 0.3}Q${s * 0.2} ${s * 0.05} 0 ${s * 0.4}Q${-s * 0.2} ${s * 0.05} ${-s * 0.4} ${s * 0.3}Q${-s * 0.6} ${s * 0.05} ${-s * 0.9} ${s * 0.3}Q${-s} 0 ${-s * 1.2} ${-s * 0.3}Q${-s * 0.8} ${-s * 0.6} ${-s * 0.4} ${-s * 0.2}Q${-s * 0.3} ${-s * 0.6} 0 ${-s * 0.2}Z`)
      dot(ctx, -s * 0.12, 0, s * 0.08, '#ffe066')
      return dot(ctx, s * 0.12, 0, s * 0.08, '#ffe066')
    case 'smoke':
      dot(ctx, -s * 0.45, s * 0.15, s * 0.55, c)
      dot(ctx, s * 0.45, s * 0.15, s * 0.55, c)
      return dot(ctx, 0, -s * 0.25, s * 0.65, c)
    case 'diamond':
      F(`M0 ${-s}L${s * 0.5} 0L0 ${s}L${-s * 0.5} 0Z`)
      return F(`M0 ${-s}L${s * 0.5} 0H0Z`, '#ffffff', 0.45)
    case 'dot':
      dot(ctx, 0, 0, s * 0.55, c)
      return dot(ctx, -s * 0.18, -s * 0.18, s * 0.18, 'rgba(255,255,255,0.7)')
    case 'sand':
      for (const [x, y, r] of [[0, 0, 0.32], [0.6, 0.3, 0.24], [-0.5, 0.4, 0.2], [0.1, -0.55, 0.18]] as const) dot(ctx, x * s, y * s, r * s, c)
      return
    case 'hex': {
      ctx.beginPath()
      for (let i = 0; i < 6; i++) ctx[i ? 'lineTo' : 'moveTo'](Math.cos((i * Math.PI) / 3) * s * 0.8, Math.sin((i * Math.PI) / 3) * s * 0.8)
      ctx.closePath()
      ctx.fillStyle = c
      ctx.fill()
      ctx.strokeStyle = shade(c, -0.3)
      ctx.lineWidth = s * 0.12
      return ctx.stroke()
    }
    case 'rock':
      F(`M${-s * 0.8} ${-s * 0.2}L${-s * 0.2} ${-s * 0.8}L${s * 0.7} ${-s * 0.4}L${s * 0.8} ${s * 0.4}L0 ${s * 0.8}L${-s * 0.7} ${s * 0.5}Z`)
      return F(`M${-s * 0.8} ${-s * 0.2}L${-s * 0.2} ${-s * 0.8}L${s * 0.7} ${-s * 0.4}L0 0Z`, '#ffffff', 0.22)
  }
}

/** Orb + particle pictures for one hero's magic (made once):
 *  `orb-<hero>` 56 × 56 painted, shown at half size like the old 28 px orb;
 *  `mp-<hero>` 32 × 32 painted particle (white for the rainbow, tinted). */
export function makeMagic(scene: Phaser.Scene, kind: HeroKind) {
  const m = HEROES[kind].magic
  // a white soft glow (tinted to each hero's magic colour)
  if (!scene.textures.exists(GLOW)) {
    const t = scene.textures.createCanvas(GLOW, 96, 96)
    if (t) {
      const ctx = t.getContext()
      const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
      g.addColorStop(0, 'rgba(255,255,255,0.9)')
      g.addColorStop(0.35, 'rgba(255,255,255,0.45)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 96, 96)
      t.refresh()
    }
  }
  if (!scene.textures.exists(orbTex(kind))) {
    const t = scene.textures.createCanvas(orbTex(kind), 56, 56)
    if (t) {
      const ctx = t.getContext()
      const g = ctx.createRadialGradient(28, 28, 6, 28, 28, 28)
      g.addColorStop(0, m.glow)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.globalAlpha = 0.55
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 56, 56)
      ctx.globalAlpha = 1
      ballBody(ctx, 28, 28, m.deco === 'planet' || m.deco === 'rays' ? 13 : 15, m)
      t.refresh()
    }
  }
  if (!scene.textures.exists(partTex(kind))) {
    const t = scene.textures.createCanvas(partTex(kind), 32, 32)
    if (t) {
      const ctx = t.getContext()
      ctx.translate(16, 16)
      paintPart(ctx, m.part, Array.isArray(m.pc) ? '#ffffff' : m.pc, 12)
      t.refresh()
    }
  }
}

/** Make the hero's frames and magic pictures if they are not there yet. */
export function ensureHero(scene: Phaser.Scene, kind: HeroKind, color: string) {
  makeHero(scene, kind, color)
  makeMagic(scene, kind)
  return heroTex(kind)
}

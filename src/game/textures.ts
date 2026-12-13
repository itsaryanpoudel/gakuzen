// All Game World pictures are drawn here with code (original cartoon art,
// no image files to license). Made once when the game starts and kept as
// textures (the tileset is one atlas image).

import type Phaser from 'phaser'
import { TILE, TILE_COUNT, T } from './constants'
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
    case T.GRASS:
      dirt()
      ctx.fillStyle = '#5cc24a'
      ctx.fillRect(x, 0, S, 16)
      ctx.fillStyle = '#7fdc5e'
      ctx.fillRect(x, 0, S, 6)
      ctx.fillStyle = '#5cc24a'
      for (let k = 0; k < S; k += 10) ctx.fillRect(x + k, 16, 6, 5)
      break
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
export const HERO_W = 64
export const HERO_H = 80
/** Frames: 0–1 idle (breathing), 2 blink, 3–8 run, 9 jump, 10 fall, 11 cast. */
export const HERO_FRAMES = 12

/** Lighter (amt > 0) or darker (amt < 0) version of a #rrggbb colour. */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.round(Math.min(255, Math.max(0, amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))))
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`
}

function star(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
}

/** The young wizard (faces right). Robe, hat and cape use the player's colour. */
export function makeHero(scene: Phaser.Scene, key: string, color: string) {
  const robe = color
  const hat = shade(color, -0.2)
  const cape = shade(color, -0.45)
  const lining = shade(color, 0.35)
  const RUN = [
    { leg: 12, bob: -1 },
    { leg: 6, bob: -3 },
    { leg: -4, bob: -1 },
    { leg: -12, bob: -1 },
    { leg: -6, bob: -3 },
    { leg: 4, bob: -1 },
  ]
  canvasTex(scene, key, HERO_W * HERO_FRAMES, HERO_H, (ctx) => {
    for (let f = 0; f < HERO_FRAMES; f++) {
      ctx.save()
      ctx.translate(f * HERO_W, 0)
      const run = f >= 3 && f <= 8 ? RUN[f - 3] : null
      const jump = f === 9
      const fall = f === 10
      const cast = f === 11
      const bob = run ? run.bob : f === 1 ? 1 : jump ? -2 : 0
      const legA = run ? run.leg : jump ? -10 : fall ? 6 : 0
      const legB = run ? -run.leg : jump ? 8 : fall ? -6 : 0
      const cx = 30
      // cape: hangs (idle), waves (run), lifts (jump), flies up (fall)
      const flow = run ? 16 + (f % 2) * 4 : jump ? 12 : fall ? 10 : cast ? 8 : 4
      const tipY = fall ? 36 : jump ? 70 : run ? 66 - (f % 3) * 3 : 72
      ctx.fillStyle = cape
      ctx.beginPath()
      ctx.moveTo(cx - 4, 33 + bob)
      ctx.quadraticCurveTo(cx - 8 - flow * 0.5, 50 + bob, cx - 6 - flow, tipY)
      ctx.lineTo(cx - flow * 0.6, tipY + (fall ? -6 : 3))
      ctx.quadraticCurveTo(cx - 2, 56 + bob, cx + 4, 36 + bob)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = lining
      ctx.globalAlpha = 0.35
      ctx.beginPath()
      ctx.moveTo(cx - 3, 35 + bob)
      ctx.quadraticCurveTo(cx - 6 - flow * 0.4, 50 + bob, cx - 5 - flow * 0.8, tipY - 2)
      ctx.lineTo(cx - 2, 46 + bob)
      ctx.fill()
      ctx.globalAlpha = 1
      // backpack
      ctx.fillStyle = '#8b5a2b'
      roundRect(ctx, cx - 15, 38 + bob, 10, 16, 3)
      ctx.fill()
      ctx.fillStyle = '#b07a43'
      ctx.fillRect(cx - 14, 42 + bob, 8, 3)
      // legs + boots
      ctx.strokeStyle = '#3b2a4a'
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(cx - 3, 60 + bob)
      ctx.lineTo(cx - 3 + legA * 0.55, 74)
      ctx.moveTo(cx + 4, 60 + bob)
      ctx.lineTo(cx + 4 + legB * 0.55, 74)
      ctx.stroke()
      ctx.fillStyle = '#5a3416'
      roundRect(ctx, cx - 7 + legA * 0.55, 72, 11, 7, 3)
      ctx.fill()
      roundRect(ctx, cx + 0 + legB * 0.55, 72, 11, 7, 3)
      ctx.fill()
      // robe (wider at the hem) + gold trim + belt
      ctx.fillStyle = robe
      ctx.beginPath()
      ctx.moveTo(cx - 8, 34 + bob)
      ctx.lineTo(cx + 10, 34 + bob)
      ctx.lineTo(cx + 14 + (run ? 2 : 0), 63 + bob)
      ctx.lineTo(cx - 12, 63 + bob)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      ctx.fillRect(cx - 5, 36 + bob, 4, 24)
      ctx.fillStyle = '#ffd43b'
      ctx.fillRect(cx - 12, 60 + bob, 26 + (run ? 2 : 0), 3)
      ctx.fillStyle = '#5a3416'
      ctx.fillRect(cx - 9, 49 + bob, 21, 4)
      ctx.fillStyle = '#ffd43b'
      ctx.fillRect(cx + 2, 49 + bob, 4, 4)
      // arm + wand
      const armAng = cast ? -0.1 : run ? (run.leg / 12) * 0.6 + 0.9 : jump ? 0.15 : fall ? 0.6 : 1.25
      const ax = cx + 4
      const ay = 38 + bob
      const hx = ax + Math.cos(armAng) * 14
      const hy = ay + Math.sin(armAng) * 14
      ctx.strokeStyle = robe
      ctx.lineWidth = 7
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(hx, hy)
      ctx.stroke()
      const wAng = cast ? 0 : armAng - 1.2
      const wx = hx + Math.cos(wAng) * 15
      const wy = hy + Math.sin(wAng) * 15
      ctx.strokeStyle = '#7a4a22'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(hx, hy)
      ctx.lineTo(wx, wy)
      ctx.stroke()
      if (cast) {
        const g = ctx.createRadialGradient(wx, wy, 1, wx, wy, 9)
        g.addColorStop(0, 'rgba(255,255,255,1)')
        g.addColorStop(1, 'rgba(177,151,252,0)')
        ctx.fillStyle = g
        ctx.fillRect(wx - 9, wy - 9, 18, 18)
      }
      ctx.fillStyle = '#ffd43b'
      star(ctx, wx, wy, cast ? 5 : 4)
      ctx.fillStyle = '#f7d3ad'
      ctx.beginPath()
      ctx.arc(hx, hy, 3.5, 0, Math.PI * 2)
      ctx.fill()
      // head
      const hyH = 27 + bob
      ctx.fillStyle = '#f7d3ad'
      ctx.beginPath()
      ctx.arc(cx + 2, hyH, 11, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#4a2e1a'
      ctx.beginPath()
      ctx.arc(cx - 6, hyH - 2, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(cx - 9, hyH - 6, 6, 12)
      // eye (blink on frame 2), cheek, smile
      if (f === 2) {
        ctx.strokeStyle = '#1b1b1b'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(cx + 5, hyH + 1)
        ctx.lineTo(cx + 10, hyH + 1)
        ctx.stroke()
      } else {
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.ellipse(cx + 8, hyH, 3, 4, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#1b1b1b'
        ctx.beginPath()
        ctx.arc(cx + 9, hyH + 0.5, 2, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(cx + 9, hyH - 1, 1, 1)
      }
      ctx.fillStyle = 'rgba(255,120,120,0.55)'
      ctx.beginPath()
      ctx.arc(cx + 5, hyH + 6, 2.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#8a3b2a'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(cx + 9, hyH + 5, 3, 0.2, Math.PI * 0.8)
      ctx.stroke()
      // hat: brim, cone (tip bends back when moving), gold band, star
      const bend = run ? -10 : jump ? -6 : fall ? 6 : 0
      ctx.fillStyle = hat
      ctx.beginPath()
      ctx.moveTo(cx - 9, hyH - 8)
      ctx.quadraticCurveTo(cx + 2 + bend * 0.3, hyH - 22, cx - 6 + bend, hyH - 26)
      ctx.quadraticCurveTo(cx + 8, hyH - 18, cx + 13, hyH - 8)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(cx + 2, hyH - 8, 16, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffd43b'
      ctx.fillRect(cx - 7, hyH - 12, 19, 3)
      star(ctx, cx + 4, hyH - 17, 3.5)
      ctx.restore()
    }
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
}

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
  // parallax layers (tiled horizontally)
  canvasTex(scene, 'bg-mountains', 1024, 360, (ctx) => {
    ctx.fillStyle = '#9db7d8'
    ctx.beginPath()
    ctx.moveTo(0, 360)
    const peaks = [0, 160, 300, 470, 620, 800, 940, 1024]
    const hs = [220, 90, 200, 60, 180, 110, 210, 220]
    peaks.forEach((px, i) => ctx.lineTo(px, hs[i]))
    ctx.lineTo(1024, 360)
    ctx.fill()
    ctx.fillStyle = '#eef4fb'
    for (const [px, py] of [
      [160, 90],
      [470, 60],
      [800, 110],
    ]) {
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px - 34, py + 40)
      ctx.lineTo(px + 34, py + 40)
      ctx.fill()
    }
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
  canvasTex(scene, 'chest', 44, 42, (ctx) => chest(ctx, false))
  canvasTex(scene, 'chest-open', 44, 42, (ctx) => chest(ctx, true))
  canvasTex(scene, 'orb', 28, 28, (ctx) => {
    const g = ctx.createRadialGradient(14, 14, 2, 14, 14, 14)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.35, '#d0bfff')
    g.addColorStop(1, 'rgba(132,94,247,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 28, 28)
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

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
export const HERO_W = 48
export const HERO_H = 64
export function makeHero(scene: Phaser.Scene, key: string, shirt: string) {
  const frames = 8
  canvasTex(scene, key, HERO_W * frames, HERO_H, (ctx) => {
    for (let f = 0; f < frames; f++) {
      const x0 = f * HERO_W
      const bob = f === 1 ? 1 : f >= 2 && f <= 5 ? (f % 2 === 0 ? -2 : 0) : 0
      const legA = f >= 2 && f <= 5 ? [10, -6, -10, 6][f - 2] : f === 6 ? -8 : f === 7 ? 6 : 0
      const legB = f >= 2 && f <= 5 ? -[10, -6, -10, 6][f - 2] : f === 6 ? 6 : f === 7 ? -4 : 0
      const cx = x0 + 24
      // backpack (behind)
      ctx.fillStyle = '#8b5a2b'
      roundRect(ctx, cx - 17, 26 + bob, 11, 20, 4)
      ctx.fill()
      ctx.fillStyle = '#a8713c'
      ctx.fillRect(cx - 16, 31 + bob, 9, 3)
      // legs
      ctx.strokeStyle = '#2f3e5c'
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(cx - 3, 46 + bob)
      ctx.lineTo(cx - 3 + legA * 0.5, 60)
      ctx.moveTo(cx + 4, 46 + bob)
      ctx.lineTo(cx + 4 + legB * 0.5, 60)
      ctx.stroke()
      // shoes
      ctx.fillStyle = '#222'
      ctx.fillRect(cx - 6 + legA * 0.5, 58, 8, 5)
      ctx.fillRect(cx + 1 + legB * 0.5, 58, 8, 5)
      // body
      ctx.fillStyle = shirt
      roundRect(ctx, cx - 9, 25 + bob, 19, 23, 6)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.25)'
      ctx.fillRect(cx - 7, 27 + bob, 4, 18)
      // strap
      ctx.fillStyle = '#6b4220'
      ctx.fillRect(cx - 6, 25 + bob, 3, 22)
      // arm
      ctx.strokeStyle = '#f2c79a'
      ctx.lineWidth = 6
      ctx.beginPath()
      const armSwing = f >= 2 && f <= 5 ? -legA * 0.6 : f === 6 ? -12 : 0
      ctx.moveTo(cx + 2, 30 + bob)
      ctx.lineTo(cx + 2 + armSwing * 0.5, 44 + bob + (f === 6 ? -10 : 0))
      ctx.stroke()
      // head
      ctx.fillStyle = '#f7d3ad'
      ctx.beginPath()
      ctx.arc(cx + 1, 15 + bob, 11, 0, Math.PI * 2)
      ctx.fill()
      // hair + headband
      ctx.fillStyle = '#2b2118'
      ctx.beginPath()
      ctx.arc(cx + 1, 12 + bob, 11, Math.PI, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(cx - 10, 10 + bob, 6, 8)
      ctx.fillStyle = shirt
      ctx.fillRect(cx - 10, 9 + bob, 22, 4)
      // eye + cheek
      ctx.fillStyle = '#1b1b1b'
      ctx.fillRect(cx + 6, 15 + bob, 3, 4)
      ctx.fillStyle = 'rgba(255,120,120,0.5)'
      ctx.fillRect(cx + 3, 20 + bob, 4, 2)
    }
  })
  const tex = scene.textures.get(key)
  for (let f = 0; f < frames; f++) tex.add(f, 0, f * HERO_W, 0, HERO_W, HERO_H)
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
  canvasTex(scene, 'spark', 8, 8, (ctx) => {
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(4, 4, 4, 0, Math.PI * 2)
    ctx.fill()
  })
}

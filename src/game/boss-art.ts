// 👹 Boss Oni art: the big boss of each round (one colour and one weapon
// each), its baby oni, the boss arena (ground strip + floating islands) and
// the special-attack effects.
//
// Art Bible: every picture is painted ONCE at 2× (canvas paths, gradients,
// sphere shading, top-left light, soft outlines). The boss is painted in 6
// poses (idle, blink, roar, arm up, strike, hurt) and the game only swaps
// pictures and moves them with tweens — nothing is drawn while playing.
// Only the boss of the current fight is painted, and its pictures are
// removed again after the fight (memory on phones).

import Phaser from 'phaser'
import { canvasTex, roundRect as rr, shade, sphere, tube } from './textures'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
/** painted at 2×, shown at half size */
export const BOSS_K = 2
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// ---------- small painting helpers ----------
function ell(g: Ctx, x: number, y: number, rx: number, ry: number, fill: string | null, line?: string, lw = 3) {
  if (fill) {
    g.fillStyle = fill
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, TAU)
    g.fill()
  }
  if (line) {
    g.strokeStyle = line
    g.lineWidth = lw
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, TAU)
    g.stroke()
  }
}
function ball(g: Ctx, x: number, y: number, rx: number, ry: number, c: string, line?: string, lw = 3) {
  sphere(g, x, y, rx, ry, c)
  if (line) ell(g, x, y, rx, ry, null, line, lw)
}
function horn(g: Ctx, x: number, y: number, len: number, lean: number, w: number, c1: string, c2: string, line: string) {
  const gr = g.createLinearGradient(x, y, x + lean, y - len)
  gr.addColorStop(0, c1)
  gr.addColorStop(1, c2)
  g.fillStyle = gr
  g.beginPath()
  g.moveTo(x - w / 2, y)
  g.quadraticCurveTo(x - w * 0.35 + lean * 0.15, y - len * 0.65, x + lean, y - len)
  g.quadraticCurveTo(x + w * 0.55 + lean * 0.55, y - len * 0.45, x + w / 2, y)
  g.closePath()
  g.fill()
  g.strokeStyle = line
  g.lineWidth = 2.5
  g.stroke()
  g.strokeStyle = 'rgba(255,255,255,0.55)'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(x - w * 0.2, y - 4)
  g.quadraticCurveTo(x - w * 0.15 + lean * 0.2, y - len * 0.55, x + lean * 0.8, y - len * 0.88)
  g.stroke()
}
function spikes(g: Ctx, cx: number, cy: number, r: number, n: number, len: number, col: string, wob: number, a0: number, a1: number) {
  g.fillStyle = col
  g.beginPath()
  g.moveTo(cx + Math.cos(a0) * r * 0.8, cy + Math.sin(a0) * r * 0.8 + 10)
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n)
    const am = a0 + (a1 - a0) * ((i + 0.5) / n)
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
    if (i < n) g.lineTo(cx + Math.cos(am) * (r + len + Math.sin(wob + i) * 4), cy + Math.sin(am) * (r + len + Math.sin(wob + i * 1.7) * 4))
  }
  g.lineTo(cx + Math.cos(a1) * r * 0.8, cy + Math.sin(a1) * r * 0.8 + 10)
  g.closePath()
  g.fill()
}
function glow(g: Ctx, x: number, y: number, r: number, c: string, a = 1) {
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.globalAlpha = Math.max(0, Math.min(1, a))
  const gr = g.createRadialGradient(x, y, 0, x, y, r)
  gr.addColorStop(0, c)
  gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fill()
  g.restore()
}
function jp(g: Ctx, txt: string, x: number, y: number, size: number, fill: string, stroke?: string, lw?: number) {
  g.save()
  g.font = `bold ${size}px "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if (stroke) {
    g.lineJoin = 'round'
    g.strokeStyle = stroke
    g.lineWidth = lw ?? size * 0.18
    g.strokeText(txt, x, y)
  }
  g.fillStyle = fill
  g.fillText(txt, x, y)
  g.restore()
}
function tiger(g: Ctx, x0: number, x1: number, y0: number, y1: number) {
  g.fillStyle = '#f5b82e'
  g.beginPath()
  g.moveTo(x0, y0)
  g.quadraticCurveTo((x0 + x1) / 2, y0 + 8, x1, y0)
  g.lineTo(x1 - 6, y1)
  g.quadraticCurveTo((x0 + x1) / 2, y1 + 10, x0 + 6, y1)
  g.closePath()
  g.fill()
  g.strokeStyle = '#8a5a00'
  g.lineWidth = 2.5
  g.stroke()
  g.fillStyle = '#2b1a0f'
  for (let x = x0 + 10; x < x1 - 6; x += 15) {
    g.beginPath()
    g.moveTo(x, y0 + 4)
    g.lineTo(x + 6, y0 + 12)
    g.lineTo(x, y1 + 2)
    g.lineTo(x + 2, y0 + 12)
    g.closePath()
    g.fill()
  }
}
function heartShape(g: Ctx, x: number, y: number, r: number) {
  g.save()
  g.translate(x, y)
  const gr = g.createLinearGradient(0, -r, 0, r)
  gr.addColorStop(0, '#ff8787')
  gr.addColorStop(1, '#e03131')
  g.fillStyle = gr
  g.beginPath()
  g.moveTo(0, r * 0.9)
  g.bezierCurveTo(-r * 1.6, -r * 0.1, -r * 0.7, -r * 1.3, 0, -r * 0.45)
  g.bezierCurveTo(r * 0.7, -r * 1.3, r * 1.6, -r * 0.1, 0, r * 0.9)
  g.fill()
  g.strokeStyle = '#ffffff'
  g.lineWidth = 1.8
  g.stroke()
  g.restore()
}

// ---------- the bosses ----------
interface Pal {
  skin: string
  limb: string
  dark: string
  belly: string
  line: string
  hair: string
  brow?: string
  mouth?: string
  foot?: string
}
interface St {
  t: number
  roar: number
  up: number
  hand: [number, number]
  head: [number, number]
  P: Pal
}
type Part = (g: Ctx, S: St) => void
export interface BossDef {
  n: number
  /** the boss's colour (HUD bar, question card, effects) */
  color: number
  pal: Pal
  eye?: string
  eye2?: string
  noCloth?: boolean
  back?: Part
  body?: Part
  hairBack?: Part
  horns?: Part
  head?: Part
  front?: Part
  wrist?: Part
  fx?: Part
  /** parts painted as their own picture so the game can move them */
  split?: { back?: boolean; fx?: boolean }
}
const pal = (skin: string, o: Partial<Pal> = {}): Pal => ({
  skin,
  limb: shade(skin, -0.06),
  dark: shade(skin, -0.2),
  belly: shade(skin, 0.35),
  line: shade(skin, -0.7),
  hair: '#24182a',
  ...o,
})

/** Bosses for rounds 1–10 (round 11+ goes around again). */
export const BOSSES: BossDef[] = [
  {
    n: 1, // Kanabo King: crown, tiger cape, iron club
    color: 0xe04434,
    pal: pal('#e04434'),
    back(g) {
      g.fillStyle = '#f08c2e'
      g.beginPath()
      g.moveTo(-50, -168)
      g.lineTo(46, -168)
      g.quadraticCurveTo(84, -90, 78, -26)
      g.quadraticCurveTo(0, -12, -84, -26)
      g.quadraticCurveTo(-88, -100, -50, -168)
      g.fill()
      g.strokeStyle = '#7a3a00'
      g.lineWidth = 3
      g.stroke()
      g.fillStyle = '#2b1a0f'
      for (const [sx, sy] of [[-70, -60], [-74, -100], [66, -70], [70, -110], [-60, -140]]) {
        g.beginPath()
        g.moveTo(sx, sy)
        g.lineTo(sx + 12, sy + 6)
        g.lineTo(sx, sy + 10)
        g.closePath()
        g.fill()
      }
    },
    head(g, S) {
      const [hx, hy] = S.head
      const gr = g.createLinearGradient(0, hy - 48, 0, hy - 26)
      gr.addColorStop(0, '#fff1a8')
      gr.addColorStop(1, '#d49b00')
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(hx - 30, hy - 28)
      for (let i = 0; i <= 4; i++) {
        const px = hx - 30 + i * 15
        g.lineTo(px - 7.5, hy - 34)
        g.lineTo(px, hy - 52)
        g.lineTo(px + 7.5, hy - 34)
      }
      g.lineTo(hx + 30, hy - 28)
      g.closePath()
      g.fill()
      g.strokeStyle = '#7a5200'
      g.lineWidth = 2
      g.stroke()
      ball(g, hx, hy - 36, 5, 5, '#e03131')
      ball(g, hx - 18, hy - 35, 3, 3, '#4dabf7')
      ball(g, hx + 18, hy - 35, 3, 3, '#4dabf7')
    },
    front(g, S) {
      const [hx, hy] = S.hand
      g.save()
      g.translate(hx, hy)
      g.rotate(lerp(0.45, 0.9, S.up))
      const gr = g.createLinearGradient(-14, 0, 14, 0)
      gr.addColorStop(0, '#5c6070')
      gr.addColorStop(0.4, '#9aa0b0')
      gr.addColorStop(1, '#2e3140')
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(-6, 10)
      g.lineTo(6, 10)
      g.lineTo(16, -120)
      g.quadraticCurveTo(0, -140, -16, -120)
      g.closePath()
      g.fill()
      g.strokeStyle = '#1b1d26'
      g.lineWidth = 2.5
      g.stroke()
      for (let k = 0; k < 4; k++) for (const sx of [-1, 0, 1]) ball(g, sx * (8 + k * 1.5), -40 - k * 22, 3.4, 3.4, '#f2c94c')
      g.fillStyle = '#8a1f17'
      rr(g, -7, -4, 14, 22, 5)
      g.fill()
      g.restore()
    },
  },
  {
    n: 2, // Thunder Drummer: ring of drums, white spiky hair, drumstick
    color: 0x3d7bd9,
    pal: pal('#3d7bd9', { hair: '#f4f7ff', brow: '#f4f7ff' }),
    eye: '#ffd43b',
    back(g, S) {
      g.strokeStyle = '#8a5a2b'
      g.lineWidth = 7
      g.beginPath()
      g.arc(4, -150, 112, Math.PI * 1.02, Math.PI * 1.98)
      g.stroke()
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (1.06 + i * 0.176)
        const dx = 4 + Math.cos(a) * 112
        const dy = -150 + Math.sin(a) * 112
        const hit = S.roar > 0.3 && i % 2 === 0
        g.save()
        g.translate(dx, dy)
        g.rotate(a + Math.PI / 2)
        g.fillStyle = '#b8401f'
        rr(g, -17, -10, 34, 20, 6)
        g.fill()
        g.strokeStyle = '#5a1a0a'
        g.lineWidth = 2
        g.stroke()
        ell(g, 0, -10, 17, 6, hit ? '#fffbe0' : '#f2e3c0', '#5a1a0a', 2)
        g.fillStyle = '#e03131'
        g.beginPath()
        g.arc(0, -10, 3.5, 0, TAU)
        g.fill()
        for (const tx of [-12, -4, 4, 12]) ball(g, tx, 1, 1.8, 1.8, '#f2c94c')
        g.restore()
        if (hit) glow(g, dx, dy, 34, 'rgba(160,210,255,0.9)')
      }
    },
    hairBack(g, S) {
      spikes(g, S.head[0], S.head[1] - 8, 44, 9, 22, '#f4f7ff', S.t * 3, Math.PI * 0.85, Math.PI * 2.15)
    },
    front(g, S) {
      const [hx, hy] = S.hand
      g.save()
      g.translate(hx, hy)
      g.rotate(lerp(-0.3, -1.6, S.up))
      g.fillStyle = '#d9a066'
      rr(g, -4, -70, 8, 74, 4)
      g.fill()
      ball(g, 0, -72, 8, 8, '#f2e3c0', '#5a3a1a', 2)
      g.restore()
    },
    fx(g, S) {
      if (S.roar < 0.3) return
      g.strokeStyle = '#fff6a0'
      g.lineWidth = 3
      for (let i = 0; i < 3; i++) {
        const a = 0.6 + i * 2.1
        const bx = Math.cos(a) * 120
        const by = -180 + Math.sin(a) * 60
        g.beginPath()
        g.moveTo(bx, by)
        g.lineTo(bx + 8, by + 12)
        g.lineTo(bx - 2, by + 16)
        g.lineTo(bx + 6, by + 30)
        g.stroke()
      }
    },
  },
  {
    n: 3, // Scroll Sage: indigo robe, long beard, brush, 火 水 木 scrolls circling
    color: 0x3fa65a,
    pal: pal('#3fa65a', { hair: '#f8f9fa', brow: '#f8f9fa' }),
    noCloth: true,
    split: { fx: true },
    body(g) {
      const gr = g.createLinearGradient(-60, 0, 60, 0)
      gr.addColorStop(0, '#2f3a8f')
      gr.addColorStop(0.5, '#4553b8')
      gr.addColorStop(1, '#232c6e')
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(-52, -160)
      g.lineTo(52, -160)
      g.quadraticCurveTo(76, -80, 70, -18)
      g.lineTo(-70, -18)
      g.quadraticCurveTo(-76, -80, -52, -160)
      g.fill()
      g.strokeStyle = '#141a4a'
      g.lineWidth = 3
      g.stroke()
      g.strokeStyle = '#f2c94c'
      g.lineWidth = 5
      g.beginPath()
      g.moveTo(-20, -160)
      g.quadraticCurveTo(0, -110, 10, -20)
      g.stroke()
      g.fillStyle = '#c92a2a'
      rr(g, -64, -86, 132, 14, 6)
      g.fill()
    },
    hairBack(g, S) {
      ball(g, S.head[0] - 6, S.head[1] - 46, 14, 12, '#f8f9fa', '#adb5bd', 2)
    },
    horns(g, S) {
      horn(g, S.head[0] - 26, S.head[1] - 26, 26, -10, 12, '#fff4d6', '#f2c94c', S.P.line)
      horn(g, S.head[0] + 30, S.head[1] - 26, 26, 10, 12, '#fff4d6', '#f2c94c', S.P.line)
    },
    head(g, S) {
      const [hx, hy] = S.head
      g.fillStyle = '#f8f9fa'
      g.beginPath()
      g.moveTo(hx - 24, hy + 18)
      g.quadraticCurveTo(hx - 30, hy + 70, hx + 4, hy + 104)
      g.quadraticCurveTo(hx + 34, hy + 70, hx + 32, hy + 18)
      g.quadraticCurveTo(hx + 4, hy + 40 + S.roar * 14, hx - 24, hy + 18)
      g.fill()
      g.strokeStyle = '#ced4da'
      g.lineWidth = 2
      g.stroke()
    },
    front(g, S) {
      const [hx, hy] = S.hand
      g.save()
      g.translate(hx, hy)
      g.rotate(lerp(0.2, -0.9, S.up))
      g.fillStyle = '#a0662f'
      rr(g, -5, -90, 10, 100, 5)
      g.fill()
      g.fillStyle = '#f8f9fa'
      g.beginPath()
      g.moveTo(-9, -88)
      g.quadraticCurveTo(0, -128, 9, -88)
      g.fill()
      g.fillStyle = '#1b1b2f'
      g.beginPath()
      g.moveTo(-6, -110)
      g.quadraticCurveTo(0, -130, 6, -110)
      g.fill()
      g.restore()
    },
  },
  {
    n: 4, // Shogun Oni: lacquered armour, glowing 鬼 chest, helmet with gold crest, sword
    color: 0x8a5ad9,
    pal: pal('#8a5ad9'),
    body(g) {
      for (let r = 0; r < 4; r++) {
        const yy = -160 + r * 22
        const gr = g.createLinearGradient(0, yy, 0, yy + 20)
        gr.addColorStop(0, '#a3283b')
        gr.addColorStop(1, '#5e1220')
        g.fillStyle = gr
        rr(g, -50 + r * 2, yy, 104 - r * 4, 20, 6)
        g.fill()
        g.strokeStyle = '#2e0610'
        g.lineWidth = 2
        g.stroke()
        g.fillStyle = '#f2c94c'
        for (let k = -40; k <= 44; k += 12) {
          g.beginPath()
          g.arc(k + 2, yy + 10, 1.8, 0, TAU)
          g.fill()
        }
      }
      ball(g, 4, -122, 18, 18, '#2e0610', '#f2c94c', 3)
      jp(g, '鬼', 4, -122, 22, '#ffd43b')
      glow(g, 4, -122, 30, 'rgba(255,212,59,0.5)', 0.8)
      for (let k = 0; k < 4; k++) {
        g.fillStyle = k % 2 ? '#7a1a2b' : '#5e1220'
        rr(g, -56 + k * 29, -72, 27, 34, 5)
        g.fill()
        g.strokeStyle = '#f2c94c'
        g.lineWidth = 1.5
        g.stroke()
      }
      for (const d of [-1, 1])
        for (let k = 0; k < 3; k++) {
          g.fillStyle = k % 2 ? '#7a1a2b' : '#a3283b'
          rr(g, d * 58 - 22, -168 + k * 14, 44, 13, 5)
          g.fill()
          g.strokeStyle = '#f2c94c'
          g.lineWidth = 1.5
          g.stroke()
        }
    },
    hairBack(g, S) {
      const [hx, hy] = S.head
      g.fillStyle = '#3b1f2b'
      g.beginPath()
      g.moveTo(hx - 54, hy + 4)
      g.quadraticCurveTo(hx, hy - 10, hx + 56, hy + 4)
      g.lineTo(hx + 62, hy + 20)
      g.quadraticCurveTo(hx, hy + 6, hx - 60, hy + 20)
      g.closePath()
      g.fill()
      g.strokeStyle = '#f2c94c'
      g.lineWidth = 2
      g.stroke()
    },
    horns(g, S) {
      const [hx, hy] = S.head
      g.fillStyle = '#2b1d2f'
      g.beginPath()
      g.arc(hx, hy - 6, 47, Math.PI, TAU)
      g.closePath()
      g.fill()
      g.strokeStyle = '#f2c94c'
      g.lineWidth = 2.5
      g.stroke()
      horn(g, hx - 30, hy - 36, 50, -22, 16, '#fff4d6', '#f2c94c', S.P.line)
      horn(g, hx + 34, hy - 36, 50, 22, 16, '#fff4d6', '#f2c94c', S.P.line)
      const gr = g.createLinearGradient(0, hy - 90, 0, hy - 40)
      gr.addColorStop(0, '#fff1a8')
      gr.addColorStop(1, '#c48a00')
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(hx, hy - 44)
      g.quadraticCurveTo(hx - 40, hy - 64, hx - 52, hy - 100)
      g.quadraticCurveTo(hx - 24, hy - 70, hx, hy - 62)
      g.quadraticCurveTo(hx + 24, hy - 70, hx + 56, hy - 100)
      g.quadraticCurveTo(hx + 40, hy - 64, hx, hy - 44)
      g.fill()
      g.strokeStyle = '#7a5200'
      g.lineWidth = 1.5
      g.stroke()
    },
    front(g, S) {
      const [hx, hy] = S.hand
      g.save()
      g.translate(hx, hy)
      g.rotate(lerp(-0.25, -1.3, S.up))
      const gr = g.createLinearGradient(-6, 0, 8, 0)
      gr.addColorStop(0, '#f8f9fa')
      gr.addColorStop(1, '#adb5bd')
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(-5, -14)
      g.lineTo(6, -14)
      g.lineTo(8, -170)
      g.quadraticCurveTo(4, -186, -5, -188)
      g.closePath()
      g.fill()
      g.strokeStyle = '#495057'
      g.lineWidth = 1.5
      g.stroke()
      g.fillStyle = '#f2c94c'
      rr(g, -13, -18, 26, 6, 3)
      g.fill()
      g.fillStyle = '#2b2b3a'
      rr(g, -5, -12, 10, 34, 4)
      g.fill()
      g.restore()
    },
  },
  {
    n: 5, // Golden Sun Oni: turning halo of rays, forehead gem, beads, ring staff
    color: 0xf0b429,
    pal: pal('#f0b429', { line: '#6b4400', hair: '#7a2e0e' }),
    eye: '#e8590c',
    split: { back: true },
    back(g) {
      for (let i = 0; i < 16; i++) {
        g.save()
        g.rotate((i * TAU) / 16)
        const gr = g.createLinearGradient(0, 60, 0, 120)
        gr.addColorStop(0, 'rgba(255,200,60,0.95)')
        gr.addColorStop(1, 'rgba(255,140,0,0)')
        g.fillStyle = gr
        g.beginPath()
        g.moveTo(-10, 58)
        g.lineTo(0, 124 + (i % 2) * 16)
        g.lineTo(10, 58)
        g.fill()
        g.restore()
      }
      glow(g, 0, 0, 110, 'rgba(255,214,90,0.55)')
      ell(g, 0, 0, 70, 70, null, '#ffd43b', 5)
    },
    head(g, S) {
      const [hx, hy] = S.head
      ball(g, hx + 4, hy - 30, 6, 7, '#e03131', '#6b0000', 1.5)
    },
    body(g) {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.15 + i * 0.087)
        ball(g, 4 + Math.cos(a) * 46, -170 + Math.sin(a) * 30, 6, 6, i === 4 ? '#e03131' : '#8a4b1f', '#3a1a00', 1.2)
      }
    },
    wrist(g, S) {
      const [hx, hy] = S.hand
      ell(g, hx - 6, hy + 10, 14, 6, null, '#ffd43b', 5)
    },
    front(g, S) {
      const [hx, hy] = S.hand
      g.save()
      g.translate(hx, hy)
      g.rotate(lerp(0.05, -0.5, S.up))
      g.fillStyle = '#c48a00'
      rr(g, -4, -150, 8, 170, 4)
      g.fill()
      ell(g, 0, -162, 20, 22, null, '#ffd43b', 5)
      for (const d of [-1, 1]) ell(g, d * 14, -150, 6, 6, null, '#ffe066', 3)
      g.restore()
    },
  },
  {
    n: 6, // Shadow Ninja Oni: dark smoke, spiky hair, red headband with tails, glowing violet eyes, shuriken
    color: 0x6741d9,
    pal: pal('#3a3550', { hair: '#14101f', line: '#0d0a16' }),
    eye: '#be4bdb',
    eye2: '#f3d9fa',
    back(g) {
      for (let i = 0; i < 5; i++) {
        const a = (0.3 + i * 0.2) % 1
        puff(g, -60 + i * 30 + Math.sin(i) * 10, -40 - a * 120, 18 + a * 18, 0.18 * (1 - a), '#6741d9')
      }
    },
    hairBack(g, S) {
      spikes(g, S.head[0], S.head[1] - 6, 44, 7, 16, '#14101f', 0.6, Math.PI * 1.02, Math.PI * 1.98)
    },
    head(g, S) {
      const [hx, hy] = S.head
      g.fillStyle = '#e03131'
      rr(g, hx - 47, hy - 24, 94, 13, 6)
      g.fill()
      g.strokeStyle = '#7a0d0d'
      g.lineWidth = 2
      g.stroke()
      const w = 4
      g.fillStyle = '#e03131'
      g.beginPath()
      g.moveTo(hx - 44, hy - 20)
      g.quadraticCurveTo(hx - 80, hy - 26 + w, hx - 110, hy - 8 - w)
      g.lineTo(hx - 106, hy + 2 - w)
      g.quadraticCurveTo(hx - 78, hy - 14 + w, hx - 44, hy - 12)
      g.fill()
      g.beginPath()
      g.moveTo(hx - 44, hy - 16)
      g.quadraticCurveTo(hx - 70, hy + 4 - w, hx - 96, hy + 24 + w)
      g.lineTo(hx - 90, hy + 30 + w)
      g.quadraticCurveTo(hx - 66, hy + 10, hx - 44, hy - 10)
      g.fill()
      glow(g, hx - 13, hy - 4, 16, 'rgba(190,75,219,0.6)')
      glow(g, hx + 21, hy - 4, 16, 'rgba(190,75,219,0.6)')
    },
    body(g) {
      g.fillStyle = '#24203a'
      g.beginPath()
      g.moveTo(-60, -150)
      g.lineTo(60, -150)
      g.lineTo(20, -100)
      g.lineTo(-20, -100)
      g.closePath()
      g.fill()
    },
    front(g, S) {
      const [hx, hy] = S.hand
      g.save()
      g.translate(hx + 6, hy - 30)
      g.rotate(0.4)
      shurikenShape(g, 30)
      g.restore()
    },
  },
  {
    n: 7, // Snow Oni: ice-blue skin, icicle horns, fluffy snow collar, ice club, snowflakes
    color: 0x74c0fc,
    pal: pal('#dbe9fa', { line: '#3b5b85', hair: '#9ec5f0', brow: '#5c86c0', foot: '#5c86c0' }),
    eye: '#1c7ed6',
    eye2: '#d0ebff',
    horns(g, S) {
      const [hx, hy] = S.head
      for (const [ox, d, l] of [
        [-24, -1, 54],
        [26, 1, 54],
        [0, 0, 34],
      ])
        horn(g, hx + ox, hy - 32, l, d * 12, 16, 'rgba(165,216,255,0.95)', 'rgba(255,255,255,0.95)', '#3b5b85')
    },
    body(g) {
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (1.05 + i * 0.09)
        ball(g, 4 + Math.cos(a) * 56, -150 + Math.sin(a) * -18 + 10, 15, 13, '#ffffff', '#b8cde6', 1.5)
      }
    },
    fx(g) {
      for (let i = 0; i < 14; i++) {
        g.save()
        g.translate(((i * 53 + 9) % 260) - 130, ((i * 37 + 15) % 260) - 250)
        g.rotate(i)
        g.strokeStyle = 'rgba(255,255,255,0.9)'
        g.lineWidth = 1.5
        for (let k = 0; k < 3; k++) {
          g.rotate(Math.PI / 3)
          g.beginPath()
          g.moveTo(-5, 0)
          g.lineTo(5, 0)
          g.stroke()
        }
        g.restore()
      }
    },
    front(g, S) {
      const [hx, hy] = S.hand
      g.save()
      g.translate(hx, hy)
      g.rotate(lerp(0.4, 0.8, S.up))
      g.fillStyle = 'rgba(165,216,255,0.92)'
      g.beginPath()
      g.moveTo(-6, 8)
      g.lineTo(6, 8)
      g.lineTo(20, -100)
      g.lineTo(0, -132)
      g.lineTo(-20, -100)
      g.closePath()
      g.fill()
      g.strokeStyle = '#3b5b85'
      g.lineWidth = 2
      g.stroke()
      g.strokeStyle = 'rgba(255,255,255,0.8)'
      g.beginPath()
      g.moveTo(-4, -10)
      g.lineTo(-10, -98)
      g.stroke()
      g.restore()
    },
  },
  {
    n: 8, // Sakura Oni: pink skin, long dark hair with blossoms, white sash, big folding fan
    color: 0xf07fa8,
    pal: pal('#f07fa8', { hair: '#3b1830' }),
    eye: '#d6336c',
    hairBack(g, S) {
      const [hx, hy] = S.head
      g.fillStyle = '#3b1830'
      g.beginPath()
      g.arc(hx, hy - 6, 50, Math.PI * 0.9, Math.PI * 2.1)
      g.lineTo(hx + 52, hy + 40)
      g.quadraticCurveTo(hx + 30, hy + 10, hx + 30, hy - 10)
      g.lineTo(hx - 30, hy - 10)
      g.quadraticCurveTo(hx - 30, hy + 10, hx - 52, hy + 40)
      g.closePath()
      g.fill()
    },
    head(g, S) {
      const [hx, hy] = S.head
      for (const [fx, fy, r] of [
        [-30, -34, 10],
        [-14, -42, 8],
        [36, -30, 9],
      ])
        flower(g, hx + fx, hy + fy, r)
    },
    fx(g) {
      for (let i = 0; i < 12; i++) {
        g.save()
        g.translate(((i * 41 + 12) % 280) - 140 + Math.sin(i) * 10, ((i * 29 + 14) % 270) - 260)
        g.rotate(i)
        g.fillStyle = '#ffc9de'
        g.beginPath()
        g.ellipse(0, 0, 5, 3, 0, 0, TAU)
        g.fill()
        g.restore()
      }
    },
    body(g) {
      g.fillStyle = '#ffffff'
      rr(g, -60, -88, 124, 12, 6)
      g.fill()
      flower(g, 40, -82, 9)
    },
    front(g, S) {
      const [hx, hy] = S.hand
      const op = lerp(0.7, 1.3, S.up)
      g.save()
      g.translate(hx, hy - 6)
      g.rotate(-0.6)
      for (let i = -6; i <= 6; i++) {
        g.save()
        g.rotate(i * 0.12 * op)
        g.fillStyle = i % 2 ? '#fff0f6' : '#ffdeeb'
        g.beginPath()
        g.moveTo(-3, 0)
        g.lineTo(-7, -70)
        g.lineTo(7, -70)
        g.lineTo(3, 0)
        g.fill()
        g.restore()
      }
      g.strokeStyle = '#c2255c'
      g.lineWidth = 2
      g.beginPath()
      g.arc(0, 0, 70, -Math.PI / 2 - 0.78 * op, -Math.PI / 2 + 0.78 * op)
      g.stroke()
      flower(g, 0, -46, 9)
      g.restore()
    },
  },
  {
    n: 9, // Volcano Oni: rock skin with glowing cracks, flame hair, smoke, lava fists
    color: 0xff6b00,
    pal: pal('#4b3b44', { line: '#140c10', hair: '#ff922b', brow: '#ff6b00', foot: '#2b1d22', belly: '#6b4a3f' }),
    eye: '#ff6b00',
    eye2: '#fff3bf',
    back(g) {
      for (let i = 0; i < 4; i++) {
        const a = (0.2 + i * 0.25) % 1
        puff(g, -20 + i * 14, -230 - a * 90, 14 + a * 22, 0.25 * (1 - a), '#5c5f66')
      }
    },
    hairBack(g, S) {
      const [hx, hy] = S.head
      for (let i = 0; i < 7; i++) {
        const fx = hx - 42 + i * 14
        const h = 30 + Math.sin(3 + i * 1.7) * 9 + (i === 3 ? 14 : 0)
        const gr = g.createLinearGradient(0, hy - 20, 0, hy - 30 - h)
        gr.addColorStop(0, '#ff6b00')
        gr.addColorStop(1, 'rgba(255,230,120,0.9)')
        g.fillStyle = gr
        g.beginPath()
        g.moveTo(fx - 10, hy - 22)
        g.quadraticCurveTo(fx - 8, hy - 30 - h * 0.6, fx + Math.sin(2.4 + i) * 4, hy - 30 - h)
        g.quadraticCurveTo(fx + 10, hy - 30 - h * 0.5, fx + 10, hy - 22)
        g.fill()
      }
      glow(g, hx, hy - 40, 60, 'rgba(255,140,0,0.4)')
    },
    body(g) {
      glow(g, 8, -106, 48, 'rgba(255,120,0,0.5)')
      crack(g, [
        [-40, -150],
        [-28, -130],
        [-34, -110],
        [-20, -92],
      ])
      crack(g, [
        [30, -160],
        [22, -140],
        [36, -122],
        [28, -100],
      ])
      crack(g, [
        [-8, -126],
        [6, -110],
        [0, -96],
        [14, -84],
      ])
    },
    head(g, S) {
      crack(g, [
        [S.head[0] - 30, S.head[1] - 20],
        [S.head[0] - 22, S.head[1] - 6],
        [S.head[0] - 30, S.head[1] + 8],
      ])
    },
    wrist(g, S) {
      glow(g, S.hand[0], S.hand[1], 28, 'rgba(255,120,0,0.7)')
    },
    fx(g, S) {
      if (S.roar < 0.3) return
      for (let i = 0; i < 5; i++) {
        const k = (0.9 + i * 0.2) % 1
        glow(g, S.head[0] + 30 + k * 90, S.head[1] + 28 - Math.sin(k * 3) * 10, 18 + k * 12, 'rgba(255,140,0,0.8)', 1 - k)
      }
    },
  },
  {
    n: 10, // Sea Oni: teal skin, coral horns, seaweed hair, shell necklace, bubbles, golden trident
    color: 0x22a99a,
    pal: pal('#22a99a', { hair: '#2b8a3e', line: '#0b3d37' }),
    eye: '#fab005',
    horns(g, S) {
      const [hx, hy] = S.head
      for (const d of [-1, 1]) {
        const bx = hx + d * 24
        const by = hy - 30
        g.strokeStyle = '#ff8787'
        g.lineCap = 'round'
        g.lineWidth = 9
        g.beginPath()
        g.moveTo(bx, by)
        g.lineTo(bx + d * 12, by - 40)
        g.moveTo(bx + d * 5, by - 18)
        g.lineTo(bx + d * 22, by - 26)
        g.moveTo(bx + d * 9, by - 30)
        g.lineTo(bx - d * 2, by - 48)
        g.stroke()
        g.strokeStyle = 'rgba(255,255,255,0.5)'
        g.lineWidth = 2
        g.beginPath()
        g.moveTo(bx - 2, by - 4)
        g.lineTo(bx + d * 10, by - 36)
        g.stroke()
      }
    },
    hairBack(g, S) {
      const [hx, hy] = S.head
      for (let i = 0; i < 8; i++) {
        const d = i < 4 ? -1 : 1
        const sx = hx + d * (30 + (i % 4) * 5)
        const w = Math.sin(1 + i) * 6
        g.strokeStyle = i % 2 ? '#2b8a3e' : '#40a957'
        g.lineWidth = 9
        g.lineCap = 'round'
        g.beginPath()
        g.moveTo(sx, hy - 30)
        g.quadraticCurveTo(sx + d * 14 + w, hy + 10, sx + d * 22 - w, hy + 46 + (i % 3) * 8)
        g.stroke()
      }
    },
    body(g) {
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.2 + i * 0.1)
        shell(g, 4 + Math.cos(a) * 44, -168 + Math.sin(a) * 26, i)
      }
    },
    fx(g) {
      for (let i = 0; i < 9; i++) {
        const a = (0.15 + i * 0.11) % 1
        const r = 4 + (i % 3) * 2
        ell(g, -100 + i * 25 + Math.sin(i) * 6, -20 - a * 240, r, r, 'rgba(200,245,255,0.25)', 'rgba(255,255,255,0.7)', 1.5)
      }
    },
    front(g, S) {
      const [hx, hy] = S.hand
      g.save()
      g.translate(hx, hy)
      g.rotate(lerp(0.1, -0.6, S.up))
      const gr = g.createLinearGradient(-4, 0, 4, 0)
      gr.addColorStop(0, '#ffe066')
      gr.addColorStop(1, '#c48a00')
      g.fillStyle = gr
      rr(g, -4, -170, 8, 190, 4)
      g.fill()
      g.strokeStyle = '#ffd43b'
      g.lineWidth = 6
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(-22, -168)
      g.quadraticCurveTo(-22, -150, 0, -150)
      g.quadraticCurveTo(22, -150, 22, -168)
      g.moveTo(0, -150)
      g.lineTo(0, -200)
      g.stroke()
      g.fillStyle = '#ffd43b'
      for (const px of [-22, 0, 22]) {
        g.beginPath()
        g.moveTo(px - 6, px ? -166 : -196)
        g.lineTo(px, px ? -184 : -214)
        g.lineTo(px + 6, px ? -166 : -196)
        g.fill()
      }
      g.restore()
    },
  },
]
function puff(g: Ctx, x: number, y: number, r: number, a: number, c: string) {
  g.save()
  g.globalAlpha = Math.max(0, a)
  g.fillStyle = c
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fill()
  g.restore()
}
function flower(g: Ctx, x: number, y: number, r: number) {
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + 0.1
    ball(g, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.55, r * 0.55, '#ffd0e1')
  }
  ball(g, x, y, r * 0.3, r * 0.3, '#f59f00')
}
function crack(g: Ctx, pts: number[][]) {
  g.save()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.strokeStyle = 'rgba(255,120,0,0.45)'
  g.lineWidth = 8
  g.beginPath()
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.stroke()
  g.strokeStyle = '#ffd43b'
  g.lineWidth = 2.5
  g.stroke()
  g.restore()
}
function shell(g: Ctx, x: number, y: number, i: number) {
  g.save()
  g.translate(x, y)
  g.rotate(i * 0.4)
  const gr = g.createLinearGradient(0, -7, 0, 7)
  gr.addColorStop(0, '#fff0f6')
  gr.addColorStop(1, '#f783ac')
  g.fillStyle = gr
  g.beginPath()
  g.moveTo(0, 7)
  g.lineTo(-8, -3)
  g.quadraticCurveTo(0, -11, 8, -3)
  g.closePath()
  g.fill()
  g.strokeStyle = '#a61e4d'
  g.lineWidth = 1
  g.stroke()
  g.restore()
}
/** a 4-point steel throwing star centred on 0,0 */
function shurikenShape(g: Ctx, r: number) {
  const gr = g.createLinearGradient(-r, -r, r, r)
  gr.addColorStop(0, '#f1f3f5')
  gr.addColorStop(1, '#868e96')
  g.fillStyle = gr
  g.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    g.lineTo(Math.cos(a + 0.785) * r * 0.27, Math.sin(a + 0.785) * r * 0.27)
  }
  g.closePath()
  g.fill()
  g.strokeStyle = '#343a40'
  g.lineWidth = Math.max(1.5, r * 0.07)
  g.lineJoin = 'round'
  g.stroke()
  g.strokeStyle = 'rgba(255,255,255,0.7)'
  g.lineWidth = 1.2
  g.beginPath()
  g.moveTo(-r * 0.15, -r * 0.15)
  g.lineTo(-r * 0.7, -r * 0.05)
  g.stroke()
  ell(g, 0, 0, r * 0.14, r * 0.14, '#343a40')
}
/** the boss for a round (1-based): round 1 → boss 1 … then around again */
export const bossFor = (round: number) => BOSSES[(Math.max(1, round) - 1) % BOSSES.length]

function face(g: Ctx, S: St, B: BossDef, blink: boolean, dizzy: boolean) {
  const { P, head, roar } = S
  const cx = head[0] + 4
  const cy = head[1]
  for (const d of [-1, 1]) {
    const ex = cx + d * 17
    const ey = cy - 4
    g.fillStyle = '#fffbe8'
    g.beginPath()
    g.ellipse(ex, ey, 11.5, blink ? 1.5 : 12.5, 0, 0, TAU)
    g.fill()
    g.strokeStyle = P.line
    g.lineWidth = 2.5
    g.stroke()
    if (dizzy) {
      // swirly eyes
      g.strokeStyle = P.line
      g.lineWidth = 2
      g.beginPath()
      for (let a = 0; a < TAU * 2; a += 0.3) g.lineTo(ex + Math.cos(a) * a * 0.75, ey + Math.sin(a) * a * 0.75)
      g.stroke()
    } else if (!blink) {
      const gr = g.createRadialGradient(ex + 3, ey, 1, ex + 3, ey, 8)
      gr.addColorStop(0, B.eye2 || '#fff3a0')
      gr.addColorStop(1, B.eye || '#f2a900')
      g.fillStyle = gr
      g.beginPath()
      g.arc(ex + 3, ey + 1, 7.5, 0, TAU)
      g.fill()
      g.fillStyle = '#1b1b1b'
      g.beginPath()
      g.arc(ex + 4, ey + 1, 3.8, 0, TAU)
      g.fill()
      g.fillStyle = '#fff'
      g.beginPath()
      g.arc(ex + 1.5, ey - 3, 2.2, 0, TAU)
      g.fill()
    }
    g.fillStyle = P.brow || P.hair
    g.beginPath()
    g.moveTo(cx + d * 5, cy - 15 + roar * 2)
    g.quadraticCurveTo(cx + d * 18, cy - 26, cx + d * 30, cy - 24)
    g.lineTo(cx + d * 29, cy - 17)
    g.quadraticCurveTo(cx + d * 17, cy - 18, cx + d * 6, cy - 9 + roar * 2)
    g.closePath()
    g.fill()
  }
  ball(g, cx, cy + 11, 7, 5.5, P.dark)
  const my = cy + 25
  if (roar > 0.05) {
    g.fillStyle = P.mouth || '#4a0d10'
    g.beginPath()
    g.ellipse(cx, my + roar * 5, 17 + roar * 5, 4 + roar * 12, 0, 0, TAU)
    g.fill()
    g.strokeStyle = P.line
    g.lineWidth = 2.5
    g.stroke()
    g.fillStyle = '#e8606a'
    g.beginPath()
    g.ellipse(cx, my + roar * 13, 10, 5, 0, 0, TAU)
    g.fill()
    g.fillStyle = '#fff'
    for (const tx of [-10, -3.5, 3.5, 10]) {
      g.beginPath()
      g.moveTo(cx + tx - 3, my - 3)
      g.lineTo(cx + tx + 3, my - 3)
      g.lineTo(cx + tx, my + 3)
      g.fill()
    }
    for (const d of [-1, 1]) {
      g.beginPath()
      g.moveTo(cx + d * 15 - 3, my + roar * 15)
      g.lineTo(cx + d * 15 + 3, my + roar * 15)
      g.lineTo(cx + d * 16, my + roar * 15 - 12)
      g.closePath()
      g.fill()
    }
  } else {
    g.strokeStyle = P.line
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(cx - 16, my - 2)
    g.quadraticCurveTo(cx, my + 6, cx + 16, my - 2)
    g.stroke()
    g.fillStyle = '#fff'
    for (const d of [-1, 1]) {
      g.beginPath()
      g.moveTo(cx + d * 10 - 3, my + 1)
      g.lineTo(cx + d * 10 + 3, my + 1)
      g.lineTo(cx + d * 11, my - 9)
      g.closePath()
      g.fill()
      g.strokeStyle = P.line
      g.lineWidth = 1.2
      g.stroke()
    }
  }
}

interface Pose {
  t: number
  roar?: number
  up?: number
  blink?: boolean
  dizzy?: boolean
}
/** The boss body (local units: feet at 0,0, about 240 tall, facing right). */
function drawBoss(g: Ctx, B: BossDef, pose: Pose) {
  const P = B.pal
  const { t, roar = 0, up = 0 } = pose
  const hand: [number, number] = [lerp(70, 104, up), lerp(-86, -236, up)]
  const handB: [number, number] = [lerp(-66, -100, up * 0.6), lerp(-88, -210, up * 0.6)]
  const head: [number, number] = [4, -190 - roar * 4]
  const S: St = { t, roar, up, hand, head, P }
  if (B.back && !B.split?.back) B.back(g, S)
  const ub = up * 0.6
  tube(g, -44, -150, lerp(-74, -86, ub), lerp(-118, -160, ub), 30, P.limb)
  tube(g, lerp(-74, -86, ub), lerp(-118, -160, ub), handB[0], handB[1], 28, P.limb)
  ball(g, handB[0], handB[1], 15, 15, P.dark, P.line, 2.5)
  tube(g, -26, -64, -28, -14, 32, P.limb)
  tube(g, 26, -64, 30, -14, 32, P.limb)
  for (const fx of [-30, 34]) {
    const gr = g.createLinearGradient(0, -20, 0, 2)
    gr.addColorStop(0, shade(P.foot || '#4a2a1a', 0.25))
    gr.addColorStop(1, shade(P.foot || '#4a2a1a', -0.3))
    g.fillStyle = gr
    rr(g, fx - 24, -18, 48, 18, 9)
    g.fill()
  }
  ball(g, 0, -114, 64, 60, P.skin, P.line, 3.5)
  ball(g, 8, -106, 40, 40, P.belly)
  if (!B.noCloth) tiger(g, -58, 60, -72, -44)
  B.body?.(g, S)
  B.hairBack?.(g, S)
  ball(g, head[0] - 42, head[1] + 2, 10, 13, P.skin, P.line, 2.5)
  ball(g, head[0] + 44, head[1] + 2, 10, 13, P.skin, P.line, 2.5)
  ball(g, head[0], head[1], 46, 42, P.skin, P.line, 3.5)
  if (B.horns) B.horns(g, S)
  else for (const [hx, d] of [[-22, -1], [26, 1]]) horn(g, head[0] + hx, head[1] - 30, 46, d * 14, 18, '#fff4d6', '#f2c94c', P.line)
  face(g, S, B, !!pose.blink, !!pose.dizzy)
  B.head?.(g, S)
  const el: [number, number] = [lerp(82, 96, up), lerp(-118, -160, up)]
  tube(g, 46, -150, el[0], el[1], 32, P.limb)
  tube(g, el[0], el[1], hand[0], hand[1], 30, P.limb)
  B.front?.(g, S)
  ball(g, hand[0], hand[1], 16, 16, P.dark, P.line, 2.5)
  B.wrist?.(g, S)
  if (B.fx && !B.split?.fx) B.fx(g, S)
}

/** the boss board: local x −160…230, y −340…12 (feet at 0,0) */
const BX0 = -160
const BY0 = -340
const BW = 390
const BH = 352
/** boss pictures, in order */
export const BOSS_FRAME = { idle: 0, blink: 1, roar: 2, raise: 3, strike: 4, hurt: 5 } as const
const POSES: Pose[] = [
  { t: 0.3 },
  { t: 0.3, blink: true },
  { t: 0.3, roar: 1, up: 0.55 },
  { t: 0.3, roar: 0.35, up: 1 },
  { t: 0.3, roar: 0.75, up: -0.25 },
  { t: 0.3, roar: 0.45, dizzy: true },
]
/** where the feet are in a boss picture (as Phaser origin) */
export const BOSS_ORIGIN = { x: -BX0 / BW, y: -BY0 / BH }
/** where the boss's mouth is, from its feet (local units, facing right) */
export const BOSS_MOUTH = { x: 8, y: -165 }

export const bossKey = (n: number) => `boss-${n}`

/** Paint one boss (6 poses in a 3 × 2 sheet, 2340 × 1408) plus its baby,
 *  and its moving parts. Removed again with `removeBossTextures`. */
export function makeBossTextures(scene: Phaser.Scene, B: BossDef) {
  const key = bossKey(B.n)
  const fw = BW * BOSS_K
  const fh = BH * BOSS_K
  canvasTex(scene, key, fw * 3, fh * 2, (g) => {
    POSES.forEach((pose, f) => {
      g.save()
      g.translate((f % 3) * fw, Math.floor(f / 3) * fh)
      g.scale(BOSS_K, BOSS_K)
      g.translate(-BX0, -BY0)
      drawBoss(g, B, pose)
      g.restore()
    })
  })
  const tex = scene.textures.get(key)
  if (!tex.has('0')) POSES.forEach((_, f) => tex.add(f, 0, (f % 3) * fw, Math.floor(f / 3) * fh, fw, fh))
  // 🌞 the halo turns on its own (boss 5)
  if (B.split?.back && B.back) {
    canvasTex(scene, `${key}-back`, 300 * BOSS_K, 300 * BOSS_K, (g) => {
      g.scale(BOSS_K, BOSS_K)
      g.translate(150, 150)
      B.back!(g, { t: 0, roar: 0, up: 0, hand: [0, 0], head: [0, 0], P: B.pal })
    })
  }
  // 📜 the three scrolls circle the sage (boss 3)
  if (B.split?.fx) {
    ;['火', '水', '木'].forEach((k, i) =>
      canvasTex(scene, `${key}-scroll${i}`, 60 * BOSS_K, 70 * BOSS_K, (g) => {
        g.scale(BOSS_K, BOSS_K)
        g.translate(30, 35)
        glow(g, 0, 0, 28, 'rgba(255,240,170,0.35)')
        g.fillStyle = '#fff6e0'
        rr(g, -16, -22, 32, 44, 3)
        g.fill()
        g.strokeStyle = '#c9a66b'
        g.lineWidth = 1.5
        g.stroke()
        g.fillStyle = '#8a5a2b'
        rr(g, -20, -26, 40, 6, 3)
        g.fill()
        rr(g, -20, 20, 40, 6, 3)
        g.fill()
        jp(g, k, 0, 0, 22, '#1b1b2f')
      }),
    )
  }
  makeBabyTexture(scene, B)
}
export function removeBossTextures(scene: Phaser.Scene, n: number) {
  const key = bossKey(n)
  for (const k of [key, `${key}-back`, `${key}-scroll0`, `${key}-scroll1`, `${key}-scroll2`, `${key}-baby`]) if (scene.textures.exists(k)) scene.textures.remove(k)
}

// ---------- baby oni ----------
/** baby board: local x −26…26, y −70…8, faces LEFT (flip to face right) */
const BABY = { x0: -26, y0: -70, w: 52, h: 78 }
export const BABY_ORIGIN = { x: -BABY.x0 / BABY.w, y: -BABY.y0 / BABY.h }
function drawBaby(g: Ctx, B: BossDef, dizzy: boolean) {
  const P = B.pal
  ell(g, 0, 0, 16, 4, 'rgba(0,0,0,0.18)')
  tube(g, -7, -14, -8, -3, 8, P.limb)
  tube(g, 7, -14, 8, -3, 8, P.limb)
  ball(g, 0, -20, 15, 14, P.skin, P.line, 2)
  ball(g, 2, -18, 9, 8, P.belly)
  tiger(g, -13, 14, -14, -8)
  ball(g, 0, -44, 18, 16, P.skin, P.line, 2)
  horn(g, -1, -58, 12, 0, 8, '#fff4d6', '#f2c94c', P.line)
  for (const d of [-1, 1]) {
    const ex = -2 + d * 7 - 4
    ell(g, ex, -45, 5, 5.5, '#fffbe8', P.line, 1.5)
    if (dizzy) {
      g.strokeStyle = P.line
      g.lineWidth = 1.3
      g.beginPath()
      for (let a = 0; a < TAU * 1.6; a += 0.35) g.lineTo(ex + Math.cos(a) * a * 0.42, -45 + Math.sin(a) * a * 0.42)
      g.stroke()
    } else {
      ell(g, ex - 1, -44, 2.6, 2.6, '#1b1b1b')
      ell(g, ex - 2, -46, 1, 1, '#fff')
    }
  }
  g.strokeStyle = P.line
  g.lineWidth = 1.6
  g.beginPath()
  if (dizzy) g.ellipse(-4, -36, 3, 2.4, 0, 0, TAU)
  else g.arc(-4, -38, 4, 0.2, Math.PI - 0.2)
  g.stroke()
  g.fillStyle = 'rgba(255,140,140,0.5)'
  g.beginPath()
  g.arc(-15, -40, 3, 0, TAU)
  g.arc(8, -40, 3, 0, TAU)
  g.fill()
}
function makeBabyTexture(scene: Phaser.Scene, B: BossDef) {
  const key = `${bossKey(B.n)}-baby`
  const fw = BABY.w * BOSS_K
  const fh = BABY.h * BOSS_K
  canvasTex(scene, key, fw * 2, fh, (g) => {
    ;[false, true].forEach((dizzy, f) => {
      g.save()
      g.translate(f * fw, 0)
      g.scale(BOSS_K, BOSS_K)
      g.translate(-BABY.x0, -BABY.y0)
      drawBaby(g, B, dizzy)
      g.restore()
    })
  })
  const tex = scene.textures.get(key)
  if (!tex.has('0')) for (let f = 0; f < 2; f++) tex.add(f, 0, f * fw, 0, fw, fh)
}

// ---------- the arena + attack effects (the same for every boss) ----------
/** floating island board: 150 wide, the grass top at y = 14 */
export const ISLAND = { w: 150, h: 72, top: 14 }
/** ground strip: one tile is 512 wide; the grass top is at y = GROUND_TOP */
export const GROUND = { w: 512, h: 300, top: 18 }
export function makeArenaTextures(scene: Phaser.Scene) {
  const K = BOSS_K
  // 🏝️ a floating island: grass cap, rounded rocky underside (no square blocks)
  canvasTex(scene, 'boss-island', (ISLAND.w + 12) * K, ISLAND.h * K, (g) => {
    g.scale(K, K)
    g.translate(6, ISLAND.top)
    const w = ISLAND.w
    const cx = w / 2
    const dg = g.createLinearGradient(0, 0, 0, 52)
    dg.addColorStop(0, '#9c6b3f')
    dg.addColorStop(1, '#5e3b22')
    g.fillStyle = dg
    g.beginPath()
    g.moveTo(0, 6)
    g.quadraticCurveTo(8, 30, cx - 26, 46)
    g.quadraticCurveTo(cx, 58, cx + 24, 46)
    g.quadraticCurveTo(w - 6, 30, w, 6)
    g.closePath()
    g.fill()
    g.strokeStyle = '#4a2c16'
    g.lineWidth = 2
    g.stroke()
    g.strokeStyle = 'rgba(255,255,255,0.18)'
    g.beginPath()
    g.moveTo(16, 14)
    g.quadraticCurveTo(cx - 14, 26, cx - 30, 36)
    g.stroke()
    for (const [px, py, r] of [[cx - 30, 22, 6], [cx + 18, 30, 5], [cx + 42, 16, 4]]) ball(g, px, py, r, r * 0.8, '#7d5a3c')
    const gg = g.createLinearGradient(0, -5, 0, 12)
    gg.addColorStop(0, '#8ce99a')
    gg.addColorStop(1, '#2f9e44')
    g.fillStyle = gg
    g.beginPath()
    g.moveTo(-4, 4)
    g.quadraticCurveTo(-4, -5, 8, -5)
    g.lineTo(w - 8, -5)
    g.quadraticCurveTo(w + 4, -5, w + 4, 4)
    for (let k = 0; k <= 10; k++) {
      const px = w + 4 - (k * (w + 8)) / 10
      g.quadraticCurveTo(px - 3, 14, px - (w + 8) / 20, 8)
    }
    g.closePath()
    g.fill()
    g.strokeStyle = '#237032'
    g.lineWidth = 1.5
    g.stroke()
    g.strokeStyle = '#2f9e44'
    g.lineWidth = 2
    g.lineCap = 'round'
    for (let k = 0; k < 9; k++) {
      const px = 8 + (k * (w - 16)) / 8
      g.beginPath()
      g.moveTo(px, -4)
      g.lineTo(px - 2, -10 - (k % 2) * 3)
      g.stroke()
    }
  })
  // 🌱 the arena floor: a seamless painted strip (grass lip, warm soil, soft stones)
  canvasTex(scene, 'boss-ground', GROUND.w * K, GROUND.h * K, (g) => {
    g.scale(K, K)
    const W = GROUND.w
    const top = GROUND.top
    const dg = g.createLinearGradient(0, top, 0, GROUND.h)
    dg.addColorStop(0, '#8a5d36')
    dg.addColorStop(0.35, '#6b4428')
    dg.addColorStop(1, '#3f2716')
    g.fillStyle = dg
    g.fillRect(0, top, W, GROUND.h - top)
    // soft layered bands (repeat every 512 so the strip has no seam)
    for (let b = 0; b < 3; b++) {
      g.strokeStyle = `rgba(255,220,170,${0.08 - b * 0.02})`
      g.lineWidth = 6
      g.beginPath()
      for (let x = 0; x <= W; x += 8) g.lineTo(x, top + 60 + b * 70 + Math.sin((x / W) * TAU * (b + 1)) * 8)
      g.stroke()
    }
    let s = 11
    const rnd = () => ((s = (s * 9301 + 49297) % 233280), s / 233280)
    for (let i = 0; i < 22; i++) {
      const x = rnd() * W
      const y = top + 40 + rnd() * (GROUND.h - top - 60)
      const r = 5 + rnd() * 9
      for (const ox of [0, -W, W]) ball(g, x + ox, y, r, r * 0.7, i % 3 ? '#7d5a3c' : '#8f6a48')
    }
    // grass lip with tufts
    const gg = g.createLinearGradient(0, top - 10, 0, top + 18)
    gg.addColorStop(0, '#8ce99a')
    gg.addColorStop(1, '#2f9e44')
    g.fillStyle = gg
    g.beginPath()
    g.moveTo(0, top - 6)
    for (let x = 0; x <= W; x += 16) g.lineTo(x, top - 6 + Math.sin((x / W) * TAU * 4) * 2)
    g.lineTo(W, top + 8)
    for (let x = W; x >= 0; x -= 16) g.quadraticCurveTo(x - 8, top + 20, x - 16, top + 10)
    g.closePath()
    g.fill()
    g.strokeStyle = '#2f9e44'
    g.lineWidth = 2
    g.lineCap = 'round'
    for (let x = 6; x < W; x += 13) {
      g.beginPath()
      g.moveTo(x, top - 4)
      g.lineTo(x - 2, top - 12 - ((x * 7) % 5))
      g.stroke()
    }
  })
  // 💥 club shockwave (rolls along the floor; feet at bottom middle)
  canvasTex(scene, 'boss-wave', 110 * K, 70 * K, (g) => {
    g.scale(K, K)
    const x = 80
    const G = 66
    glow(g, x - 6, G - 22, 40, 'rgba(255,120,60,0.9)', 0.8)
    const gr = g.createLinearGradient(x - 70, 0, x + 10, 0)
    gr.addColorStop(0, 'rgba(255,255,255,0)')
    gr.addColorStop(1, 'rgba(255,120,60,0.95)')
    g.fillStyle = gr
    g.beginPath()
    g.moveTo(x - 76, G + 2)
    g.quadraticCurveTo(x - 20, G - 12, x - 6, G - 52)
    g.quadraticCurveTo(x + 10, G - 22, x + 18, G + 2)
    g.closePath()
    g.fill()
    g.strokeStyle = 'rgba(255,255,255,0.9)'
    g.lineWidth = 2.5
    g.beginPath()
    g.moveTo(x - 44, G - 6)
    g.quadraticCurveTo(x - 14, G - 16, x - 6, G - 48)
    g.stroke()
    for (let k = 0; k < 3; k++) ball(g, x - 14 - k * 20, G - 5 - k * 3, 10 - k * 2, 8 - k * 2, '#e9dcc9')
  })
  // ⚡ thunder bolt (top to bottom, 400 tall)
  canvasTex(scene, 'boss-bolt', 80 * K, 400 * K, (g) => {
    g.scale(K, K)
    const pts: [number, number][] = [[40, 0]]
    for (let y = 30, k = 0; y < 400; y += 30, k++) pts.push([40 + (k % 2 ? 14 : -12), y])
    pts.push([40, 400])
    g.lineJoin = 'round'
    for (const [w, c] of [[16, 'rgba(120,190,255,0.5)'], [7, '#fff6a0'], [3, '#ffffff']] as [number, string][]) {
      g.strokeStyle = c
      g.lineWidth = w
      g.beginPath()
      pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)))
      g.stroke()
    }
  })
  // ⭕ a warning ring on the floor
  canvasTex(scene, 'boss-warn', 100 * K, 30 * K, (g) => {
    g.scale(K, K)
    g.fillStyle = 'rgba(255,255,255,0.28)'
    g.strokeStyle = 'rgba(255,255,255,0.95)'
    g.lineWidth = 3
    g.setLineDash([7, 5])
    g.beginPath()
    g.ellipse(50, 15, 46, 11, 0, 0, TAU)
    g.fill()
    g.stroke()
  })
  // 🪨 kanji rocks
  ;['岩', '石', '山'].forEach((k, i) =>
    canvasTex(scene, `boss-rock${i}`, 64 * K, 60 * K, (g) => {
      g.scale(K, K)
      ball(g, 32, 30, 28, 25, '#8d8d99', '#3d3d48', 2.5)
      jp(g, k, 32, 31, 30, '#2b2b3a', 'rgba(255,255,255,0.65)', 4)
    }),
  )
  // 🌙 sword crescent (flies right)
  canvasTex(scene, 'boss-slash', 100 * K, 90 * K, (g) => {
    g.scale(K, K)
    g.translate(50, 45)
    glow(g, 10, 0, 44, 'rgba(190,140,255,0.92)', 0.8)
    g.fillStyle = 'rgba(214,186,255,0.95)'
    g.beginPath()
    g.arc(0, 0, 38, -1.2, 1.2)
    g.arc(-16, 0, 34, 1.1, -1.1, true)
    g.closePath()
    g.fill()
    g.strokeStyle = 'rgba(255,255,255,0.9)'
    g.lineWidth = 2
    g.stroke()
  })
  // ☀️ sun beam along the floor (a soft gold band, 64 tall, stretched)
  canvasTex(scene, 'boss-beam', 64 * K, 80 * K, (g) => {
    g.scale(K, K)
    const gr = g.createLinearGradient(0, 0, 0, 80)
    gr.addColorStop(0, 'rgba(255,214,90,0)')
    gr.addColorStop(0.3, 'rgba(255,214,90,0.85)')
    gr.addColorStop(0.55, 'rgba(255,250,220,1)')
    gr.addColorStop(0.8, 'rgba(255,190,60,0.85)')
    gr.addColorStop(1, 'rgba(255,170,40,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 64, 80)
  })
  // ❤️ the baby's one heart, and the crown for beating a boss
  canvasTex(scene, 'boss-heart', 24 * K, 22 * K, (g) => {
    g.scale(K, K)
    heartShape(g, 12, 12, 8)
  })
  canvasTex(scene, 'boss-crown', 80 * K, 60 * K, (g) => {
    g.scale(K, K)
    glow(g, 40, 32, 34, 'rgba(255,214,90,0.7)')
    const gr = g.createLinearGradient(0, 10, 0, 52)
    gr.addColorStop(0, '#fff1a8')
    gr.addColorStop(0.5, '#ffd43b')
    gr.addColorStop(1, '#d49b00')
    g.fillStyle = gr
    g.beginPath()
    g.moveTo(12, 48)
    g.lineTo(8, 18)
    g.lineTo(24, 32)
    g.lineTo(40, 10)
    g.lineTo(56, 32)
    g.lineTo(72, 18)
    g.lineTo(68, 48)
    g.closePath()
    g.fill()
    g.strokeStyle = '#7a5200'
    g.lineWidth = 2.5
    g.stroke()
    ball(g, 40, 38, 5, 5, '#e03131')
    ball(g, 24, 40, 3.5, 3.5, '#4dabf7')
    ball(g, 56, 40, 3.5, 3.5, '#4dabf7')
    for (const x of [8, 40, 72]) ball(g, x, x === 40 ? 10 : 18, 4, 4, '#fff6bf')
  })
  // 6 🌀 shuriken (spun by the game) with a faint violet glow
  canvasTex(scene, 'boss-shuriken', 64 * K, 64 * K, (g) => {
    g.scale(K, K)
    glow(g, 32, 32, 30, 'rgba(190,75,219,0.55)')
    g.translate(32, 32)
    shurikenShape(g, 24)
  })
  // 7 ❄️ snowball: a soft white ball with a blue shadow side and sparkles
  canvasTex(scene, 'boss-snowball', 64 * K, 64 * K, (g) => {
    g.scale(K, K)
    glow(g, 32, 32, 31, 'rgba(208,235,255,0.6)')
    const gr = g.createRadialGradient(24, 22, 3, 32, 32, 24)
    gr.addColorStop(0, '#ffffff')
    gr.addColorStop(0.65, '#e7f5ff')
    gr.addColorStop(1, '#a5c8ec')
    g.fillStyle = gr
    g.beginPath()
    g.arc(32, 32, 23, 0, TAU)
    g.fill()
    g.strokeStyle = '#5c86c0'
    g.lineWidth = 2
    g.stroke()
    for (const [x, y, r] of [
      [40, 40, 3],
      [26, 42, 2.4],
      [42, 26, 2],
    ])
      ell(g, x, y, r, r * 0.8, 'rgba(92,134,192,0.35)')
    ell(g, 24, 22, 6, 4, 'rgba(255,255,255,0.95)')
  })
  // 8 🌸 petal gust: a swirl of wind streaks and petals (faces right)
  canvasTex(scene, 'boss-gust', 240 * K, 90 * K, (g) => {
    g.scale(K, K)
    const gr = g.createLinearGradient(0, 0, 240, 0)
    gr.addColorStop(0, 'rgba(255,222,235,0)')
    gr.addColorStop(0.7, 'rgba(255,222,235,0.55)')
    gr.addColorStop(1, 'rgba(255,240,246,0.9)')
    g.fillStyle = gr
    g.beginPath()
    g.moveTo(0, 45)
    g.quadraticCurveTo(120, 4, 226, 18)
    g.quadraticCurveTo(244, 45, 226, 72)
    g.quadraticCurveTo(120, 86, 0, 45)
    g.fill()
    g.strokeStyle = 'rgba(255,255,255,0.85)'
    g.lineCap = 'round'
    for (const [y, l, w] of [
      [26, 150, 3],
      [45, 200, 4],
      [62, 130, 3],
    ]) {
      g.lineWidth = w
      g.beginPath()
      g.moveTo(232 - l, y + 6)
      g.quadraticCurveTo(232 - l / 2, y - 6, 226, y)
      g.stroke()
    }
    for (let i = 0; i < 16; i++) {
      const x = 70 + ((i * 47) % 160)
      const y = 18 + ((i * 29) % 56)
      g.save()
      g.translate(x, y)
      g.rotate(i * 0.9)
      const pg = g.createLinearGradient(-6, 0, 6, 0)
      pg.addColorStop(0, '#ffdeeb')
      pg.addColorStop(1, i % 3 ? '#f783ac' : '#faa2c1')
      g.fillStyle = pg
      g.beginPath()
      g.moveTo(-7, 0)
      g.quadraticCurveTo(0, -6, 7, -1)
      g.lineTo(4, 1)
      g.quadraticCurveTo(0, 5, -7, 0)
      g.fill()
      g.restore()
    }
  })
  // 9 🌋 lava blob (glowing, dripping) and the burning puddle it leaves
  canvasTex(scene, 'boss-lava', 60 * K, 60 * K, (g) => {
    g.scale(K, K)
    glow(g, 30, 30, 30, 'rgba(255,120,0,0.75)')
    const gr = g.createRadialGradient(24, 22, 2, 30, 30, 20)
    gr.addColorStop(0, '#fff3bf')
    gr.addColorStop(0.45, '#ffa94d')
    gr.addColorStop(1, '#d9480f')
    g.fillStyle = gr
    g.beginPath()
    g.moveTo(30, 10)
    g.bezierCurveTo(46, 12, 50, 30, 44, 40)
    g.bezierCurveTo(38, 50, 22, 50, 16, 40)
    g.bezierCurveTo(10, 30, 14, 12, 30, 10)
    g.fill()
    g.strokeStyle = '#7a1f00'
    g.lineWidth = 2
    g.stroke()
    ell(g, 24, 20, 5, 3.5, 'rgba(255,255,255,0.8)')
  })
  canvasTex(scene, 'boss-puddle', 130 * K, 40 * K, (g) => {
    g.scale(K, K)
    glow(g, 65, 26, 60, 'rgba(255,110,0,0.55)')
    const gr = g.createLinearGradient(0, 14, 0, 36)
    gr.addColorStop(0, '#ffd43b')
    gr.addColorStop(0.5, '#ff6b00')
    gr.addColorStop(1, '#b02a00')
    g.fillStyle = gr
    g.beginPath()
    g.ellipse(65, 26, 56, 11, 0, 0, TAU)
    g.fill()
    g.strokeStyle = '#5c1500'
    g.lineWidth = 2
    g.stroke()
    for (const [x, r] of [
      [44, 4],
      [72, 5],
      [90, 3],
    ])
      ball(g, x, 22, r, r * 0.8, '#fff3bf')
  })
  // 10 🌊 tidal wave: a curling crest with foam (rolls right)
  canvasTex(scene, 'boss-tide', 200 * K, 150 * K, (g) => {
    g.scale(K, K)
    const G2 = 146
    const gr = g.createLinearGradient(0, 20, 0, G2)
    gr.addColorStop(0, '#66d9e8')
    gr.addColorStop(0.5, '#1c9aa8')
    gr.addColorStop(1, '#0b5d66')
    g.fillStyle = gr
    g.beginPath()
    g.moveTo(0, G2)
    g.quadraticCurveTo(40, G2 - 40, 90, G2 - 96)
    g.bezierCurveTo(118, G2 - 134, 176, G2 - 136, 190, G2 - 104)
    g.bezierCurveTo(176, G2 - 116, 150, G2 - 112, 146, G2 - 90)
    g.quadraticCurveTo(150, G2 - 40, 196, G2)
    g.closePath()
    g.fill()
    g.strokeStyle = '#0b3d37'
    g.lineWidth = 2.5
    g.stroke()
    // light on the face of the wave
    g.strokeStyle = 'rgba(255,255,255,0.45)'
    g.lineWidth = 5
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(40, G2 - 20)
    g.quadraticCurveTo(80, G2 - 70, 110, G2 - 108)
    g.stroke()
    // foam on the crest and at the foot
    for (const [x, y, r] of [
      [104, G2 - 116, 9],
      [122, G2 - 126, 11],
      [144, G2 - 130, 10],
      [164, G2 - 126, 9],
      [182, G2 - 112, 8],
      [176, G2 - 6, 9],
      [158, G2 - 4, 7],
      [192, G2 - 4, 6],
    ])
      ball(g, x, y, r, r * 0.85, '#ffffff')
  })
}

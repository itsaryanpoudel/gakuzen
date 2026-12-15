// 🎨 Shiny popup art (Art Bible §8): rounded cards with a soft shadow, a
// gentle gradient, a light top edge and a gold rim; glossy answer buttons.
// Painted once on a small canvas at 2× and cached by size, so opening a
// popup again costs nothing and nothing is redrawn per frame.
import Phaser from 'phaser'

/** Canvas pixels per screen pixel (sharp on retina screens). */
const K = 2
/** Room around the card for its shadow, in screen pixels. */
export const CARD_PAD = 18

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`
const mix = (a: number, b: number, t: number) => {
  const ca = Phaser.Display.Color.IntegerToColor(a)
  const cb = Phaser.Display.Color.IntegerToColor(b)
  return Phaser.Display.Color.GetColor(
    Math.round(ca.red + (cb.red - ca.red) * t),
    Math.round(ca.green + (cb.green - ca.green) * t),
    Math.round(ca.blue + (cb.blue - ca.blue) * t),
  )
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Card textures are big; keep only the last few (popups change size). */
const recentCards: string[] = []
const KEEP_CARDS = 4

function paint(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return key
  if (key.startsWith('ui-card-')) {
    recentCards.push(key)
    while (recentCards.length > KEEP_CARDS) {
      const old = recentCards.shift()!
      if (scene.textures.exists(old)) scene.textures.remove(old)
    }
  }
  const tex = scene.textures.createCanvas(key, Math.ceil(w * K), Math.ceil(h * K))
  if (!tex) return key
  const ctx = tex.getContext()
  ctx.scale(K, K)
  draw(ctx)
  tex.refresh()
  return key
}

/** A popup card `w × h` (screen px) in colour `base`; the texture is
 *  `CARD_PAD` bigger on every side for the shadow. */
export function cardTexture(scene: Phaser.Scene, w: number, h: number, base: number) {
  w = Math.round(w)
  h = Math.round(h)
  const key = `ui-card-${w}x${h}-${base.toString(16)}`
  const P = CARD_PAD
  return paint(scene, key, w + P * 2, h + P * 2, (ctx) => {
    const r = Math.min(24, h / 4)
    // soft drop shadow
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 8
    rounded(ctx, P, P, w, h, r)
    ctx.fillStyle = hex(base)
    ctx.fill()
    ctx.restore()
    // body: lighter at the top, deeper at the bottom
    rounded(ctx, P, P, w, h, r)
    const g = ctx.createLinearGradient(0, P, 0, P + h)
    g.addColorStop(0, hex(mix(base, 0x8f7bff, 0.38)))
    g.addColorStop(0.45, hex(base))
    g.addColorStop(1, hex(mix(base, 0x000000, 0.35)))
    ctx.fillStyle = g
    ctx.fill()
    // a soft glow from the top middle (light from above)
    ctx.save()
    rounded(ctx, P, P, w, h, r)
    ctx.clip()
    const rg = ctx.createRadialGradient(P + w / 2, P - h * 0.1, 10, P + w / 2, P, Math.max(w, h) * 0.7)
    rg.addColorStop(0, 'rgba(255,255,255,0.22)')
    rg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = rg
    ctx.fillRect(P, P, w, h)
    // glossy band over the top part
    const sh = ctx.createLinearGradient(0, P, 0, P + Math.min(70, h * 0.4))
    sh.addColorStop(0, 'rgba(255,255,255,0.16)')
    sh.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = sh
    ctx.fillRect(P, P, w, Math.min(70, h * 0.4))
    // a few faint stars for sparkle
    ctx.fillStyle = 'rgba(255,240,180,0.35)'
    const stars = [[0.07, 0.18], [0.93, 0.22], [0.12, 0.82], [0.88, 0.78], [0.5, 0.06], [0.3, 0.12], [0.72, 0.1]]
    for (const [sx, sy] of stars) {
      const cx = P + sx * w, cy = P + sy * h, s = 2.4
      ctx.beginPath()
      ctx.moveTo(cx, cy - s * 2)
      ctx.quadraticCurveTo(cx, cy, cx + s * 2, cy)
      ctx.quadraticCurveTo(cx, cy, cx, cy + s * 2)
      ctx.quadraticCurveTo(cx, cy, cx - s * 2, cy)
      ctx.quadraticCurveTo(cx, cy, cx, cy - s * 2)
      ctx.fill()
    }
    ctx.restore()
    // gold rim (bright at the top) and a thin light inner line
    rounded(ctx, P + 1.5, P + 1.5, w - 3, h - 3, r)
    const gold = ctx.createLinearGradient(0, P, 0, P + h)
    gold.addColorStop(0, '#fff3bf')
    gold.addColorStop(0.35, '#ffd43b')
    gold.addColorStop(1, '#e8a317')
    ctx.strokeStyle = gold
    ctx.lineWidth = 3
    ctx.stroke()
    rounded(ctx, P + 5, P + 5, w - 10, h - 10, Math.max(4, r - 4))
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 1
    ctx.stroke()
  })
}

/** A glossy rounded answer button `w × h` (screen px) in colour `base`;
 *  a darker lip underneath makes it look pressable. */
export function buttonTexture(scene: Phaser.Scene, w: number, h: number, base: number) {
  w = Math.round(w)
  h = Math.round(h)
  const key = `ui-btn-${w}x${h}-${base.toString(16)}`
  const lip = 5
  return paint(scene, key, w, h + lip, (ctx) => {
    const r = Math.min(18, h / 2.4)
    // the lip (button's side, seen from the front)
    rounded(ctx, 0, lip, w, h, r)
    ctx.fillStyle = hex(mix(base, 0x000000, 0.5))
    ctx.fill()
    // face
    rounded(ctx, 0, 0, w, h, r)
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, hex(mix(base, 0xffffff, 0.28)))
    g.addColorStop(1, hex(mix(base, 0x000000, 0.12)))
    ctx.fillStyle = g
    ctx.fill()
    // glossy top half
    ctx.save()
    rounded(ctx, 0, 0, w, h, r)
    ctx.clip()
    const gl = ctx.createLinearGradient(0, 0, 0, h * 0.55)
    gl.addColorStop(0, 'rgba(255,255,255,0.42)')
    gl.addColorStop(1, 'rgba(255,255,255,0.04)')
    ctx.fillStyle = gl
    rounded(ctx, 4, 3, w - 8, h * 0.5, Math.max(4, r - 3))
    ctx.fill()
    ctx.restore()
    // gold edge
    rounded(ctx, 1, 1, w - 2, h - 2, r)
    ctx.strokeStyle = 'rgba(255,224,102,0.95)'
    ctx.lineWidth = 2
    ctx.stroke()
  })
}

/** Lip height under a `buttonTexture` (screen px). */
export const BUTTON_LIP = 5
/** Scale to draw a ui-art texture at screen size. */
export const UI_SCALE = 1 / K

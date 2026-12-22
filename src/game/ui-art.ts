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

/** Is a texture still shown by anything (in any scene, inside containers too)?
 *  Removing a texture that an image still uses crashes the WebGL renderer
 *  (e.g. the boss bar is made once and shown again at the next boss). */
function inUse(scene: Phaser.Scene, key: string) {
  const uses = (list: Phaser.GameObjects.GameObject[]): boolean =>
    list.some((o) => {
      const t = (o as Phaser.GameObjects.Image).texture
      if (t && t.key === key) return true
      const kids = (o as Phaser.GameObjects.Container).list
      return Array.isArray(kids) && uses(kids)
    })
  return scene.game.scene.scenes.some((s) => s.sys.displayList && uses(s.sys.displayList.list))
}

function paint(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return key
  if (key.startsWith('ui-card-')) {
    recentCards.push(key)
    // drop the oldest cards nobody shows any more (cards still on screen stay)
    for (let i = 0; i < recentCards.length - 1 && recentCards.length > KEEP_CARDS; ) {
      const old = recentCards[i]
      if (!scene.textures.exists(old)) recentCards.splice(i, 1)
      else if (inUse(scene, old)) i++
      else {
        scene.textures.remove(old)
        recentCards.splice(i, 1)
      }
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

/** 🏁 The big "Round N" card at the start of a new round: a warm sunset
 *  ribbon card (light from the top left), gold rim, glossy top and a few
 *  soft sparkles. Painted once per size at 2×; `CARD_PAD` bigger on every
 *  side for the shadow. */
export function roundCardTexture(scene: Phaser.Scene, w: number, h: number) {
  w = Math.round(w)
  h = Math.round(h)
  const P = CARD_PAD
  return paint(scene, `ui-round-${w}x${h}`, w + P * 2, h + P * 2, (ctx) => {
    const r = Math.min(26, h / 3.2)
    // soft drop shadow
    ctx.save()
    ctx.shadowColor = 'rgba(40,10,0,0.55)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 9
    rounded(ctx, P, P, w, h, r)
    ctx.fillStyle = '#c2410c'
    ctx.fill()
    ctx.restore()
    // body: golden orange at the top left, deep red-orange at the bottom right
    rounded(ctx, P, P, w, h, r)
    const g = ctx.createLinearGradient(P, P, P + w * 0.35, P + h)
    g.addColorStop(0, '#ffb347')
    g.addColorStop(0.5, '#f76707')
    g.addColorStop(1, '#c2410c')
    ctx.fillStyle = g
    ctx.fill()
    ctx.save()
    rounded(ctx, P, P, w, h, r)
    ctx.clip()
    // light from the top left
    const rg = ctx.createRadialGradient(P + w * 0.22, P - h * 0.2, 8, P + w * 0.22, P, Math.max(w, h) * 0.75)
    rg.addColorStop(0, 'rgba(255,255,255,0.32)')
    rg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = rg
    ctx.fillRect(P, P, w, h)
    // glossy band over the top
    const sh = ctx.createLinearGradient(0, P, 0, P + h * 0.45)
    sh.addColorStop(0, 'rgba(255,255,255,0.28)')
    sh.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = sh
    rounded(ctx, P + 6, P + 4, w - 12, h * 0.42, Math.max(6, r - 6))
    ctx.fill()
    // soft sparkles in the corners
    const stars: [number, number, number][] = [[0.07, 0.3, 4], [0.13, 0.74, 2.6], [0.93, 0.28, 3.4], [0.87, 0.76, 2.4], [0.24, 0.16, 2], [0.78, 0.14, 2.2]]
    for (const [sx, sy, s] of stars) {
      const cx = P + sx * w
      const cy = P + sy * h
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 3.2)
      halo.addColorStop(0, 'rgba(255,248,220,0.55)')
      halo.addColorStop(1, 'rgba(255,248,220,0)')
      ctx.fillStyle = halo
      ctx.fillRect(cx - s * 3.2, cy - s * 3.2, s * 6.4, s * 6.4)
      ctx.fillStyle = 'rgba(255,250,230,0.9)'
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
    gold.addColorStop(0.4, '#ffd43b')
    gold.addColorStop(1, '#e8a317')
    ctx.strokeStyle = gold
    ctx.lineWidth = 3.5
    ctx.stroke()
    rounded(ctx, P + 6, P + 6, w - 12, h - 12, Math.max(4, r - 5))
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'
    ctx.lineWidth = 1.2
    ctx.stroke()
  })
}

/** Lip height under a `buttonTexture` (screen px). */
export const BUTTON_LIP = 5
/** Scale to draw a ui-art texture at screen size. */
export const UI_SCALE = 1 / K

/** 📜 Quest step badge: a round glossy disc, gold when `on` (the step that
 *  is lighting up), purple otherwise. `r` is the radius in screen px. */
export function questStepTexture(scene: Phaser.Scene, r: number, on: boolean) {
  r = Math.round(r)
  const key = `ui-qstep-${r}-${on ? 1 : 0}`
  const P = 14
  const s = (r + P) * 2
  return paint(scene, key, s, s, (ctx) => {
    const c = r + P
    ctx.save()
    ctx.shadowColor = on ? 'rgba(255,212,59,0.9)' : 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = on ? 16 : 8
    ctx.beginPath()
    ctx.arc(c, c, r, 0, Math.PI * 2)
    const g = ctx.createRadialGradient(c - r * 0.3, c - r * 0.35, r * 0.1, c, c, r)
    g.addColorStop(0, on ? '#fff3bf' : '#9775fa')
    g.addColorStop(0.45, on ? '#ffd43b' : '#7048e8')
    g.addColorStop(1, on ? '#f08c00' : '#4c2bb0')
    ctx.fillStyle = g
    ctx.fill()
    ctx.restore()
    // glossy cap
    ctx.beginPath()
    ctx.ellipse(c, c - r * 0.45, r * 0.62, r * 0.36, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(c, c, r - 1.5, 0, Math.PI * 2)
    ctx.strokeStyle = on ? '#fff9db' : 'rgba(255,255,255,0.4)'
    ctx.lineWidth = 3
    ctx.stroke()
  })
}

/** A soft see-through row behind one quest sentence. */
export function questRowTexture(scene: Phaser.Scene, w: number, h: number) {
  w = Math.round(w)
  h = Math.round(h)
  const key = `ui-qrow-${w}x${h}`
  return paint(scene, key, w, h, (ctx) => {
    rounded(ctx, 0, 0, w, h, Math.min(14, h / 3))
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(255,255,255,0.11)')
    g.addColorStop(1, 'rgba(255,255,255,0.04)')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'
    ctx.lineWidth = 1
    ctx.stroke()
  })
}

/** The blank in a quest sentence: a glowing pill. 'empty' = gold (find the
 *  word), 'bag' = blue (the word is in the bag), 'done' = green (filled). */
export function questPillTexture(scene: Phaser.Scene, w: number, h: number, state: 'empty' | 'bag' | 'done') {
  w = Math.round(w)
  h = Math.round(h)
  const key = `ui-qpill-${w}x${h}-${state}`
  const P = 10
  const col = { empty: ['#ffd43b', 'rgba(255,212,59,0.14)', 'rgba(255,212,59,0.9)'], bag: ['#74c0fc', 'rgba(116,192,252,0.18)', 'rgba(77,171,247,0.9)'], done: ['#8ce99a', 'rgba(64,192,87,0.55)', 'rgba(64,192,87,0.9)'] }[state]
  return paint(scene, key, w + P * 2, h + P * 2, (ctx) => {
    rounded(ctx, P, P, w, h, h / 2)
    ctx.fillStyle = col[1]
    ctx.fill()
    ctx.save()
    ctx.shadowColor = col[2]
    ctx.shadowBlur = 10
    rounded(ctx, P + 1.5, P + 1.5, w - 3, h - 3, h / 2 - 1.5)
    ctx.strokeStyle = col[0]
    ctx.lineWidth = 2.5
    ctx.stroke()
    ctx.restore()
  })
}

/** A rounded progress bar `w × h`: the dark track, or the gold fill. */
export function questBarTexture(scene: Phaser.Scene, w: number, h: number, fill: boolean) {
  w = Math.max(Math.round(h), Math.round(w))
  h = Math.round(h)
  const key = `ui-qbar-${w}x${h}-${fill ? 1 : 0}`
  return paint(scene, key, w, h, (ctx) => {
    rounded(ctx, 0, 0, w, h, h / 2)
    if (fill) {
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#ffe066')
      g.addColorStop(1, '#f59f00')
      ctx.fillStyle = g
      ctx.fill()
      rounded(ctx, 3, 2, w - 6, h * 0.4, h / 4)
      ctx.fillStyle = 'rgba(255,255,255,0.4)'
      ctx.fill()
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.38)'
      ctx.fill()
    }
  })
}

/** 🧰 One dot of the dotted line from the "Tap to open" button to its chest:
 *  gold with a dark edge, so it shows on bright skies and dark caves. */
export function chestDotTexture(scene: Phaser.Scene) {
  return paint(scene, 'ui-chest-dot', 12, 12, (ctx) => {
    const g = ctx.createRadialGradient(4.6, 4.6, 0.5, 6, 6, 5)
    g.addColorStop(0, '#fffbe6')
    g.addColorStop(0.5, '#ffd43b')
    g.addColorStop(1, '#f08c00')
    ctx.beginPath()
    ctx.arc(6, 6, 4.4, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(92,40,0,0.85)'
    ctx.lineWidth = 1.4
    ctx.stroke()
  })
}

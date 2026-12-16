// 🤸 Jump tricks and 🪂 the parachute. Both are looks only: the physics
// body jumps and lands exactly as before (Art Bible §11 #9). A trick turns,
// spins or stretches the hero picture for half a second; the parachute
// opens after a long fall and lets the hero float down slowly, still
// steering left and right. The parachute is painted once at 2×.
import Phaser from 'phaser'

export type Trick = 'front' | 'back' | 'spin' | 'star' | 'tuck'
export const TRICKS: Trick[] = ['front', 'back', 'spin', 'star', 'tuck']

export const TRICK = {
  /** wait this long after take-off (only a full jump does a trick) */
  delayMs: 110,
  ms: { front: 560, back: 560, spin: 500, star: 520, tuck: 600 } as Record<Trick, number>,
}

export const CHUTE = {
  /** falling this far (8 tiles) opens it; a normal jump falls about 4 */
  openFallPx: 400,
  /** and only when really falling fast (a teleport has no speed) */
  openSpeed: 600,
  /** gentle falling speed under the parachute */
  glideVy: 190,
  /** where the strings meet, above the hero's middle */
  hangY: -34,
}

/** A random trick, never the same one twice in a row. */
export function pickTrick(last: Trick | null): Trick {
  const pool = TRICKS.filter((t) => t !== last)
  return pool[Math.floor(Math.random() * pool.length)]
}

/** How the picture looks at progress `p` (0…1) of trick `t`, facing `dir`
 *  (1 = right, -1 = left): turn angle in degrees, scale, and whether to
 *  show the arms-out pose. Eased so every trick starts and ends gently. */
export function trickPose(t: Trick, p: number, dir: number) {
  const e = 0.5 - 0.5 * Math.cos(Math.PI * p)
  const mid = Math.sin(Math.PI * p)
  switch (t) {
    case 'front':
      return { angle: 360 * e * dir, sx: 1 - 0.08 * mid, sy: 1 - 0.08 * mid, cast: false }
    case 'back':
      return { angle: -360 * e * dir, sx: 1 - 0.08 * mid, sy: 1 - 0.08 * mid, cast: false }
    case 'spin': {
      const c = Math.cos(2 * Math.PI * e)
      return { angle: 0, sx: Math.sign(c || 1) * Math.max(0.12, Math.abs(c)), sy: 1 + 0.05 * mid, cast: false }
    }
    case 'star':
      return { angle: Math.sin(2 * Math.PI * p) * 8 * dir, sx: 1 + 0.16 * mid, sy: 1 + 0.12 * mid, cast: p > 0.15 && p < 0.85 }
    case 'tuck':
      return { angle: 720 * e * dir, sx: 1 - 0.2 * mid, sy: 1 - 0.2 * mid, cast: false }
  }
}

/** The parachute: a round canopy with soft panels in Gakuzen purple and
 *  gold, top-left light, and 4 strings meeting at the bottom middle. */
export function makeParachuteTexture(scene: Phaser.Scene) {
  if (scene.textures.exists('parachute')) return
  const K = 2
  const W = 104
  const H = 96
  const tex = scene.textures.createCanvas('parachute', W * K, H * K)
  if (!tex) return
  const ctx = tex.getContext()
  ctx.scale(K, K)
  const cx = W / 2
  const top = 6
  const rimY = 40
  const R = 48
  // strings first (behind the canopy)
  ctx.strokeStyle = 'rgba(80,60,40,0.75)'
  ctx.lineWidth = 1.2
  const meet = { x: cx, y: H - 2 }
  for (const sx of [cx - R + 4, cx - R * 0.38, cx + R * 0.38, cx + R - 4]) {
    ctx.beginPath()
    ctx.moveTo(sx, rimY)
    ctx.lineTo(meet.x, meet.y)
    ctx.stroke()
  }
  // canopy: a dome with a scalloped bottom edge
  const dome = () => {
    ctx.beginPath()
    ctx.moveTo(cx - R, rimY)
    ctx.bezierCurveTo(cx - R, top - 2, cx + R, top - 2, cx + R, rimY)
    const n = 6
    for (let i = n; i > 0; i--) {
      const x1 = cx - R + (2 * R * i) / n
      const x0 = cx - R + (2 * R * (i - 1)) / n
      ctx.quadraticCurveTo((x0 + x1) / 2, rimY - 7, x0, rimY)
    }
    ctx.closePath()
  }
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 3
  dome()
  ctx.fillStyle = '#7048e8'
  ctx.fill()
  ctx.restore()
  // panels: alternate purple and gold, each with a soft shade
  ctx.save()
  dome()
  ctx.clip()
  const n = 6
  for (let i = 0; i < n; i++) {
    const x0 = cx - R + (2 * R * i) / n
    const x1 = x0 + (2 * R) / n
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    if (i % 2) {
      g.addColorStop(0, '#ffe066')
      g.addColorStop(1, '#f59f00')
    } else {
      g.addColorStop(0, '#9775fa')
      g.addColorStop(1, '#5f3dc4')
    }
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(cx + (x0 - cx) * 0.15, top)
    ctx.lineTo(x0, rimY + 2)
    ctx.lineTo(x1, rimY + 2)
    ctx.lineTo(cx + (x1 - cx) * 0.15, top)
    ctx.closePath()
    ctx.fill()
  }
  // light from the top-left, shade at the bottom
  const lg = ctx.createRadialGradient(cx - 20, top + 6, 4, cx - 10, top + 14, 60)
  lg.addColorStop(0, 'rgba(255,255,255,0.45)')
  lg.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = lg
  ctx.fillRect(0, 0, W, rimY + 4)
  const sh = ctx.createLinearGradient(0, rimY - 14, 0, rimY + 2)
  sh.addColorStop(0, 'rgba(40,20,90,0)')
  sh.addColorStop(1, 'rgba(40,20,90,0.35)')
  ctx.fillStyle = sh
  ctx.fillRect(0, rimY - 14, W, 18)
  ctx.restore()
  // a thin outline
  dome()
  ctx.strokeStyle = 'rgba(43,29,107,0.6)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  tex.refresh()
}

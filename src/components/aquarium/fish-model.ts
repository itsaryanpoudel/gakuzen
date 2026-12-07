/**
 * Realistic 3D fish for the Aquarium (three.js; loaded only with the tank).
 * The body is a turned (lathe) shape, flattened sideways, with a painted skin:
 * dark back → coloured sides → white belly, real scales (colour + bump), a
 * smooth head with a gill plate, lateral line and the design's pattern
 * (koi patches, trout spots, mackerel stripes). Fins are see-through with
 * rays; the back fin is spiky and striped; the tail is forked. Six designs.
 */
import * as THREE from 'three'
const S = THREE.MathUtils.smoothstep
const C = (h: string) => new THREE.Color(h)
type Ctx = CanvasRenderingContext2D
function cv(w: number, h: number, fn: (g: Ctx, w: number, h: number) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d') as Ctx, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t }
function cvRaw(w: number, h: number, fn: (g: Ctx, w: number, h: number) => void) { const t = cv(w, h, fn); t.colorSpace = THREE.NoColorSpace; return t }
const rnd = (seed: number) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 }

// ---- body profile: t = 0 (mouth) … 1 (tail root) → relative radius
function prof(t: number) {
  if (t < 0.33) return 0.16 + 0.84 * Math.pow(Math.sin((t / 0.33) * Math.PI / 2), 0.85)
  if (t < 0.92) { const k = (t - 0.33) / 0.59; return 0.27 + 0.73 * Math.pow(Math.cos(k * Math.PI / 2), 1.1) }
  return 0.27 + (t - 0.92) * 0.5
}
const R = 0.44, L = 1.1

export type Fins = [string, string, string]
export interface Design {
  name: string; back: string; flank: string; belly: string; edge: string; head: string; lip: string; iris: string
  dorsal: Fins; tail: Fins; side: Fins; low: Fins; deep: number; pattern?: 'koi' | 'trout' | 'mackerel'; golden?: boolean
}
export type DesignKey = 'sunset' | 'koi' | 'trout' | 'mackerel' | 'snapper' | 'golden'

/** Designs. back/flank/belly = body colours; edge = light scale edges; fins = [base, rays, tip]. */
export const SPECIES: Record<DesignKey, Design> = {
  sunset: { name: 'Sunset bream', back: '#3d3f1a', flank: '#2f7fc1', belly: '#f3efe4', edge: '#e2c044', head: '#5c5a22', lip: '#ff8a4c',
    dorsal: ['#e0a92e', '#2a1d12', '#3a2614'], tail: ['#c98a3a', '#2a1a10', '#1d130b'], side: ['#f4c34a', '#2f6fa8', '#6aa9d8'], low: ['#ffd36b', '#d99a2b', '#fff1c2'], deep: 0.78, iris: '#f0b429' },
  koi: { name: 'Koi', back: '#f8f4ee', flank: '#fbf7f1', belly: '#ffffff', edge: '#ffffff', head: '#f6efe6', lip: '#f0a28f', pattern: 'koi',
    dorsal: ['#f6c7a8', '#e5764c', '#fff3ea'], tail: ['#f8d3ba', '#e86d3f', '#fff6ef'], side: ['#fff1e6', '#f2a37e', '#ffffff'], low: ['#fff1e6', '#f2a37e', '#ffffff'], deep: 0.72, iris: '#d9c9a0' },
  trout: { name: 'Rainbow trout', back: '#46562c', flank: '#b7c1b2', belly: '#f4f4ef', edge: '#d9e0c8', head: '#5f6a3a', lip: '#c98a7a', pattern: 'trout',
    dorsal: ['#7c8550', '#3c4222', '#a3aa78'], tail: ['#7c8550', '#3c4222', '#9aa070'], side: ['#d8b09a', '#a07a62', '#efd7c8'], low: ['#e7c4b0', '#b98a72', '#f6e6dc'], deep: 0.62, iris: '#e8c26a' },
  mackerel: { name: 'Mackerel', back: '#1f5e6e', flank: '#c9d6dc', belly: '#f7f9fa', edge: '#7fd4df', head: '#2c6c78', lip: '#8a9aa0', pattern: 'mackerel',
    dorsal: ['#3d6670', '#18343b', '#7aa3ad'], tail: ['#2f5862', '#12282d', '#4f7d88'], side: ['#9fb6bd', '#5c767e', '#d5e2e6'], low: ['#d5e2e6', '#9fb6bd', '#eef4f6'], deep: 0.58, iris: '#cfd8da' },
  snapper: { name: 'Red snapper', back: '#b8322a', flank: '#ec7b6a', belly: '#fbe3dc', edge: '#ffc2b4', head: '#c4443a', lip: '#e0564a',
    dorsal: ['#e8574a', '#9b211b', '#ffb0a3'], tail: ['#e05a4c', '#8f1f18', '#ff9b8c'], side: ['#f6a091', '#c4473c', '#ffd8d0'], low: ['#f9b2a5', '#d0574b', '#ffe2db'], deep: 0.8, iris: '#f2c443' },
  golden: { name: 'Golden', back: '#b86e00', flank: '#f5b20f', belly: '#fff0b8', edge: '#fff3a6', head: '#d08a10', lip: '#ff9d3c', golden: true,
    dorsal: ['#ffc93c', '#c97a00', '#fff2b0'], tail: ['#ffc93c', '#b86e00', '#fff2b0'], side: ['#ffd76a', '#d18e0d', '#fff4c8'], low: ['#ffd76a', '#d18e0d', '#fff4c8'], deep: 0.8, iris: '#fff0a0' },
}

interface Blob { u: number; v: number; r: number; c: string }
function colorAt(sp: Design, u: number, v: number, blobs: Blob[]) {
  const up = Math.sin(u * Math.PI * 2) // 1 = back, −1 = belly
  let c = C(sp.belly).lerp(C(sp.flank), S(up, -0.75, -0.2)).lerp(C(sp.back), S(up, 0.15, 0.75))
  if (sp.pattern === 'trout' && Math.abs(up + 0.02) < 0.22 && v > 0.18) c.lerp(C('#d9537a'), 0.75 * (1 - Math.abs(up + 0.02) / 0.22))
  if (sp.pattern === 'mackerel' && up > 0.25 && Math.sin(v * 70 + Math.sin(u * 60) * 2.2) > 0.25) c.lerp(C('#0b1d22'), 0.85)
  if (sp.pattern === 'koi') for (const b of blobs) { const du = Math.min(Math.abs(u - b.u), 1 - Math.abs(u - b.u)) * 2.6, dv = v - b.v; if (du * du + dv * dv < b.r * b.r) c = C(b.c) }
  return c
}

function skin(sp: Design, seed: number) {
  const r = rnd(seed), blobs: Blob[] = []
  if (sp.pattern === 'koi') {
    for (let i = 0; i < 9; i++) blobs.push({ u: 0.05 + r() * 0.45 + (r() > 0.5 ? 0.5 : 0), v: 0.08 + r() * 0.75, r: 0.07 + r() * 0.12, c: '#e2401f' })
    for (let i = 0; i < 9; i++) blobs[i].u = 0.25 + (blobs[i].u - 0.25) * 0.55 // mostly on the back
    for (let i = 0; i < 3; i++) blobs.push({ u: 0.2 + r() * 0.1, v: 0.3 + r() * 0.5, r: 0.025 + r() * 0.03, c: '#151515' })
  }
  const W = 1024, H = 512, cw = 46, ch = 18
  const bumpC = document.createElement('canvas'); bumpC.width = W; bumpC.height = H; const bg = bumpC.getContext('2d') as Ctx
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, W, H)
  const map = cv(W, H, (g) => {
    // base
    for (let x = 0; x < W; x += 2) for (let y = 0; y < H; y += 8) { g.fillStyle = '#' + colorAt(sp, x / W, y / H, blobs).getHexString(); g.fillRect(x, y, 2, 8) }
    // scales: draw from the tail to the head so the front scales overlap the back ones
    const rows = Math.ceil(H / ch)
    for (let j = rows; j >= 0; j--) {
      const cy = j * ch
      for (let i = -1; i <= W / cw + 1; i++) {
        const cx = i * cw + (j % 2) * cw / 2, u = ((cx % W) + W) % W / W, v = cy / H
        if (v < 0.17) continue
        const base = colorAt(sp, u, v, blobs), up = Math.sin(u * Math.PI * 2)
        const strong = 0.35 + 0.65 * S(up, -0.6, 0.6) // scales show most on the back, faint on the belly
        const edge = base.clone().lerp(C(sp.edge), (0.2 + 0.5 * S(up, -0.2, 0.8)) * strong)
        const dark = base.clone().multiplyScalar(1 - 0.22 * strong)
        const gr = g.createRadialGradient(cx, cy - ch * 0.35, 1, cx, cy, cw * 0.62)
        gr.addColorStop(0, '#' + dark.getHexString()); gr.addColorStop(0.6, '#' + base.getHexString()); gr.addColorStop(0.95, '#' + edge.getHexString()); gr.addColorStop(1, '#' + base.getHexString())
        g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, cw * 0.6, ch * 1.05, 0, 0, Math.PI * 2); g.fill()
        const bgr = bg.createRadialGradient(cx, cy - ch * 0.3, 1, cx, cy, cw * 0.62)
        bgr.addColorStop(0, '#707070'); bgr.addColorStop(0.75, '#a8a8a8'); bgr.addColorStop(0.94, '#c0c0c0'); bgr.addColorStop(1, '#5a5a5a')
        bg.fillStyle = bgr; bg.beginPath(); bg.ellipse(cx, cy, cw * 0.6, ch * 1.05, 0, 0, Math.PI * 2); bg.fill()
      }
    }
    // trout spots
    if (sp.pattern === 'trout') { for (let i = 0; i < 520; i++) { const x = r() * W, y = (0.15 + r() * 0.85) * H, up = Math.sin(x / W * Math.PI * 2); if (up < -0.1) continue; g.fillStyle = 'rgba(25,25,15,.8)'; g.beginPath(); g.arc(x, y, 2 + r() * 3.5, 0, 7); g.fill() } }
    // head: smooth skin, gill plate, cheek
    for (let x = 0; x < W; x += 2) {
      const u = x / W, up = Math.sin(u * Math.PI * 2)
      const c = colorAt(sp, u, 0.3, []).lerp(C(sp.head), 0.35 * S(up, -0.2, 0.6)).lerp(C(sp.belly), 0.4 * S(-up, 0.1, 0.8))
      const gr = g.createLinearGradient(0, 0, 0, 0.2 * H); gr.addColorStop(0, '#' + c.clone().multiplyScalar(0.85).getHexString()); gr.addColorStop(0.85, '#' + c.getHexString()); gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr; g.fillRect(x, 0, 2, 0.2 * H)
    }
    bg.fillStyle = '#808080'; bg.fillRect(0, 0, W, 0.17 * H)
    // gill plate edge (both sides: u≈0 and u≈0.5) — curved line + highlight
    for (const u0 of [0, 0.5]) for (const [col, off, lw] of [['rgba(0,0,0,.28)', 0, 3], ['rgba(255,255,255,.25)', -3, 2]] as [string, number, number][]) {
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath()
      for (let k = -1; k <= 1; k += 0.05) { const x = (u0 + k * 0.17) * W, y = (0.165 + 0.04 * (1 - k * k)) * H + off; k === -1 ? g.moveTo(x, y) : g.lineTo(x, y) }
      g.stroke()
    }
    // lateral line
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2
    for (const u0 of [0.03, 0.47]) { g.beginPath(); for (let y = 0.2 * H; y < 0.97 * H; y += 4) { const x = (u0 + 0.03 * Math.sin(y / H * 3)) * W; y === 0.2 * H ? g.moveTo(x, y) : g.lineTo(x, y) } g.stroke() }
  })
  const bump = new THREE.CanvasTexture(bumpC); bump.flipY = false
  return { map, bump }
}

// fin texture: u across the fin base, v from the body (0) to the tip (1); vertical rays
function finTex([base, ray, tip]: Fins, { stripes = false, radial = false } = {}) {
  return cv(256, 256, (g, w, h) => {
    const gr = radial ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h)
    gr.addColorStop(0, base); gr.addColorStop(0.75, base); gr.addColorStop(1, tip)
    g.fillStyle = gr; g.fillRect(0, 0, w, h)
    g.strokeStyle = ray; g.lineWidth = stripes ? 7 : 2.2; g.globalAlpha = stripes ? 0.85 : 0.6
    if (radial) for (let i = 0; i <= 20; i++) { g.beginPath(); g.moveTo(0, h / 2 + (i / 20 - 0.5) * 30); g.lineTo(w, (i / 20) * h); g.stroke() }
    else for (let i = 0; i <= 18; i++) { const x = (i / 18) * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, h); g.stroke() }
    g.globalAlpha = 1
  })
}
const finAlpha = cvRaw(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff'); gr.addColorStop(0.6, '#ddd'); gr.addColorStop(1, '#888'); g.fillStyle = gr; g.fillRect(0, 0, w, h) })
const tailAlpha = cvRaw(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(0.7, '#ddd'); gr.addColorStop(1, '#999'); g.fillStyle = gr; g.fillRect(0, 0, w, h) })
const finMat = (map: THREE.Texture, alpha: THREE.Texture = finAlpha, o = 0.92) => new THREE.MeshPhysicalMaterial({ map, alphaMap: alpha, transparent: true, opacity: o, side: THREE.DoubleSide, roughness: 0.45, clearcoat: 0.4, depthWrite: false })

/** A fin strip along the body: from t0 to t1, height(k) for k 0..1, on the back (+1) or belly (−1). */
function finStrip(topY: (t: number) => number, t0: number, t1: number, height: (k: number) => number, side: number, spiky: boolean) {
  const M = 40, pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i <= M; i++) {
    const k = i / M, t = t0 + (t1 - t0) * k, x = L - 2 * L * t, y0 = side * (topY(t) - 0.015)
    let hgt = height(k); if (spiky) hgt *= 0.82 + 0.18 * Math.abs(Math.sin(k * Math.PI * 7))
    pos.push(x, y0, 0, x - 0.08 * hgt, y0 + side * hgt, 0); uv.push(k, 0, k, 1)
    if (i < M) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}

export interface FishParts { tailPivot: THREE.Group; pecs: THREE.Mesh[]; body: THREE.Mesh; base: Float32Array }

// skins are shared per design (making one takes a moment)
const skins = new Map<string, { map: THREE.Texture; bump: THREE.Texture }>()
const finTexCache = new Map<string, THREE.Texture>()
const ft = (f: Fins, o?: { stripes?: boolean; radial?: boolean }) => {
  const k = f.join() + JSON.stringify(o ?? {})
  let t = finTexCache.get(k)
  if (!t) finTexCache.set(k, (t = finTex(f, o)))
  return t
}

export function makeFish(key: DesignKey, seed = 1) {
  const sp = SPECIES[key], deep = sp.deep, thin = 0.34
  const grp = new THREE.Group()
  const pts = [new THREE.Vector2(0.001, -L - 0.005)]
  const n = 48; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector2(R * prof(t), t * 2 * L - L)) }
  pts.push(new THREE.Vector2(0.001, L + 0.001))
  const geo = new THREE.LatheGeometry(pts, 40); geo.rotateZ(Math.PI / 2)
  // flatten sideways, taller back than belly
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y * deep * (y > 0 ? 1.08 : 0.95)); p.setZ(i, p.getZ(i) * thin) }
  // lathe uv: u around, v along → make v = t (0 mouth … 1 tail)
  const uvA = geo.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setY(i, Math.min(1, Math.max(0, (L - p.getX(i)) / (2 * L))))
  geo.computeVertexNormals()
  const sk = `${key}:${seed}`
  if (!skins.has(sk)) skins.set(sk, skin(sp, seed))
  const { map, bump } = skins.get(sk)!
  const mat = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.38, metalness: sp.golden ? 0.5 : 0.08, clearcoat: 0.9, clearcoatRoughness: 0.25, iridescence: sp.golden ? 0.2 : 0.45, iridescenceIOR: 1.35, sheen: 0.4, sheenColor: C('#bfefff'), emissive: sp.golden ? C('#ff9a00') : C('#000'), emissiveIntensity: sp.golden ? 0.15 : 0 })
  const body = new THREE.Mesh(geo, mat); grp.add(body)
  const topY = (t: number) => R * prof(t) * deep * 1.08, botY = (t: number) => R * prof(t) * deep * 0.95
  // dorsal (spiky, striped), anal, pelvic, pectoral
  const dorsal = new THREE.Mesh(finStrip(topY, 0.3, 0.74, (k) => (0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.12)), 0.7) + 0.02) * (1 - 0.35 * k), 1, true), finMat(ft(sp.dorsal, { stripes: true })))
  grp.add(dorsal)
  const anal = new THREE.Mesh(finStrip(botY, 0.66, 0.84, (k) => 0.16 * Math.sin(Math.PI * Math.min(1, k * 1.1 + 0.05)), -1, false), finMat(ft(sp.low)))
  grp.add(anal)
  // tail (forked)
  const ts = new THREE.Shape(); ts.moveTo(0, 0.09); ts.bezierCurveTo(-0.22, 0.14, -0.48, 0.38, -0.78, 0.56); ts.bezierCurveTo(-0.62, 0.22, -0.56, 0.06, -0.5, 0); ts.bezierCurveTo(-0.56, -0.06, -0.62, -0.22, -0.78, -0.56); ts.bezierCurveTo(-0.48, -0.38, -0.22, -0.14, 0, -0.09); ts.lineTo(0, 0.09)
  const tg = new THREE.ShapeGeometry(ts, 24); { const q = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, -q.getX(i) / 0.78, (q.getY(i) + 0.56) / 1.12) }
  const tailPivot = new THREE.Group(); tailPivot.position.x = -L + 0.02; tailPivot.scale.setScalar(0.85); tailPivot.add(new THREE.Mesh(tg, finMat(ft(sp.tail, { radial: true }), tailAlpha, 0.95))); grp.add(tailPivot)
  // pectoral (behind the gill, on the side) + pelvic (under the belly)
  const ps = new THREE.Shape(); ps.moveTo(0, 0); ps.bezierCurveTo(-0.1, 0.12, -0.34, 0.13, -0.44, 0.04); ps.bezierCurveTo(-0.3, -0.05, -0.12, -0.05, 0, 0)
  const pg = new THREE.ShapeGeometry(ps, 14); { const q = pg.attributes.position, uv = pg.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, (q.getY(i) + 0.05) / 0.18, -q.getX(i) / 0.44) }
  const sideMat = finMat(ft(sp.side), finAlpha, 0.88)
  const pecs = [1, -1].map((sd) => { const m = new THREE.Mesh(pg, sideMat); m.scale.setScalar(1.25); m.position.set(0.52, -0.06, sd * 0.1); m.rotation.set(0, sd * 0.85, -0.35); grp.add(m); return m })
  const lowMat = finMat(ft(sp.low), finAlpha, 0.9)
  for (const sd of [1, -1]) { const m = new THREE.Mesh(pg, lowMat); m.scale.set(0.8, 0.8, 0.8); m.position.set(0.2, -botY(0.4) + 0.03, sd * 0.03); m.rotation.set(sd * 0.25, 0, -1.0); grp.add(m) }
  // eye: dark rim, iris, pupil, shine
  const et = 0.1, ex = L - 2 * L * et, eyR = R * prof(et), ey = eyR * deep * 0.32, ez = Math.sqrt(Math.max(0, 1 - Math.pow(ey / (eyR * deep * 1.08), 2))) * eyR * thin
  for (const sd of [1, -1]) {
    const rim = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), new THREE.MeshPhysicalMaterial({ color: C(sp.head).multiplyScalar(0.5), roughness: 0.4 })); rim.position.set(ex, ey, sd * (ez - 0.01)); rim.scale.z = 0.45; grp.add(rim)
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.062, 24, 16), new THREE.MeshPhysicalMaterial({ color: sp.iris, roughness: 0.15, metalness: 0.4, clearcoat: 1 })); iris.position.set(ex, ey, sd * (ez + 0.006)); iris.scale.z = 0.45; grp.add(iris)
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.034, 18, 12), new THREE.MeshPhysicalMaterial({ color: 0x030303, roughness: 0, clearcoat: 1 })); pu.position.set(ex + 0.004, ey, sd * (ez + 0.024)); pu.scale.z = 0.5; grp.add(pu)
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(ex + 0.018, ey + 0.02, sd * (ez + 0.04)); grp.add(hl)
  }
  // mouth: lips + dark opening
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.018, 10, 24), new THREE.MeshPhysicalMaterial({ color: sp.lip, roughness: 0.35, clearcoat: 0.6 })); lip.position.set(L - 0.01, 0.0, 0); lip.rotation.y = Math.PI / 2; lip.scale.set(1, 0.75, 0.62); grp.add(lip)
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), new THREE.MeshBasicMaterial({ color: 0x1a0d0a })); hole.position.set(L + 0.002, 0, 0); hole.rotation.y = Math.PI / 2; hole.scale.y = 0.7; grp.add(hole)
  const parts: FishParts = { tailPivot, pecs, body, base: (geo.attributes.position.array as Float32Array).slice() }
  grp.userData = parts
  return grp
}

/** Swim motion: body wave + tail + fins (s = seconds, ph = phase, speed 0..1). */
export function animateFish(f: THREE.Group, s: number, ph: number, speed = 0.6) {
  const u = f.userData as FishParts, w = 5 + speed * 7
  u.tailPivot.rotation.y = Math.sin(s * w + ph - 1.2) * (0.3 + 0.2 * speed)
  u.pecs.forEach((m, i) => (m.rotation.y = (i ? -1 : 1) * (0.45 + Math.sin(s * 4 + i + ph) * 0.3)))
  const pa = u.body.geometry.attributes.position
  for (let i = 0; i < pa.count; i++) { const x = u.base[i * 3]; const k = S(-x, -0.4, 1.1); pa.setZ(i, u.base[i * 3 + 2] + Math.sin(s * w + ph - x * 2.4) * 0.07 * k) }
  pa.needsUpdate = true; u.body.geometry.computeVertexNormals()
}

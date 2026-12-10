/**
 * Shop decorations (migration 0040) as real 3D objects in the tank.
 * Each maker returns a group standing on y = 0 (the sand); group.userData.tick
 * (t) animates it (lantern glow, chest lid, bamboo sway, falling petals…).
 */
import * as THREE from 'three'
import { canvasTex, taperTube, barkMaterial } from './scenery-3d'

type Tick = (t: number) => void
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o })
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  return m
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
const cyl = (r0: number, r1: number, h: number, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n)

/** stone with a little algae on it */
function stoneMat(base = '#8d8a80') {
  const map = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 500; i++) {
      const v = rand(-40, 40)
      g.fillStyle = v > 25 ? 'rgba(80,120,50,.35)' : `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 200})`
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2)
    }
  })
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95 })
}

function glowSprite(color: string, size: number) {
  const map = canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    gr.addColorStop(0, color)
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, w, h)
  })
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
  s.scale.setScalar(size)
  return s
}

function torii() {
  const g = new THREE.Group()
  const red = std('#c92a2a', { roughness: 0.6 }), black = std('#1f1f1f')
  for (const x of [-0.32, 0.32]) {
    g.add(mesh(cyl(0.045, 0.055, 0.8), red, x, 0.4, 0))
    g.add(mesh(cyl(0.07, 0.07, 0.08), black, x, 0.04, 0))
  }
  g.add(mesh(box(0.78, 0.06, 0.07), red, 0, 0.62, 0))
  const top = new THREE.Shape()
  top.moveTo(-0.52, 0.06); top.quadraticCurveTo(0, -0.02, 0.52, 0.06); top.lineTo(0.5, 0); top.quadraticCurveTo(0, -0.08, -0.5, 0); top.closePath()
  const kasagi = new THREE.Mesh(new THREE.ExtrudeGeometry(top, { depth: 0.1, bevelEnabled: false }), black)
  kasagi.position.set(0, 0.82, -0.05)
  g.add(kasagi)
  g.add(mesh(box(0.9, 0.05, 0.09), red, 0, 0.8, 0))
  g.add(mesh(box(0.05, 0.14, 0.04), red, 0, 0.7, 0.02))
  return g
}

function lantern() {
  const g = new THREE.Group()
  const st = stoneMat()
  g.add(mesh(cyl(0.2, 0.24, 0.08, 8), st, 0, 0.04, 0))
  g.add(mesh(cyl(0.06, 0.08, 0.35, 8), st, 0, 0.25, 0))
  g.add(mesh(cyl(0.16, 0.12, 0.06, 6), st, 0, 0.45, 0))
  // fire box with glowing windows
  const glow = std('#ffd8a8', { emissive: new THREE.Color('#ffb347'), emissiveIntensity: 1.4 })
  g.add(mesh(box(0.2, 0.17, 0.2), glow, 0, 0.565, 0))
  for (const [x, z] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) g.add(mesh(box(0.035, 0.18, 0.035), st, x, 0.565, z))
  g.add(mesh(new THREE.ConeGeometry(0.27, 0.16, 6), st, 0, 0.73, 0))
  g.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), st, 0, 0.83, 0))
  const halo = glowSprite('rgba(255,190,90,.9)', 0.9)
  halo.position.set(0, 0.57, 0.05)
  g.add(halo)
  g.userData.tick = ((t: number) => {
    const k = 0.85 + Math.sin(t * 2.3) * 0.08 + Math.sin(t * 7.1) * 0.05
    glow.emissiveIntensity = 1.4 * k
    halo.material.opacity = k
  }) as Tick
  return g
}

function bonsai() {
  const g = new THREE.Group()
  // a rock with a little twisted tree on top
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), stoneMat('#7d7a70'))
  rock.scale.set(1.2, 0.7, 1)
  rock.position.y = 0.18
  g.add(rock)
  const bark = barkMaterial()
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  g.add(taperTube([V(0, 0.35, 0), V(0.08, 0.5, 0), V(-0.06, 0.65, 0.02), V(0.1, 0.8, 0)], 0.05, 0.02, bark, 16, 6))
  g.add(taperTube([V(-0.03, 0.62, 0.02), V(-0.2, 0.7, 0), V(-0.3, 0.72, 0.02)], 0.025, 0.01, bark, 8, 5))
  const leaf = std('#2f6b3a', { flatShading: true })
  for (const [x, y, z, r] of [[0.12, 0.86, 0, 0.16], [-0.3, 0.76, 0.02, 0.12], [-0.05, 0.92, 0.04, 0.12], [0.24, 0.8, -0.04, 0.1]]) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf)
    c.scale.y = 0.6
    c.position.set(x, y, z)
    g.add(c)
  }
  return g
}

function chest() {
  const g = new THREE.Group()
  const wood = std('#7a4a26'), iron = std('#3a3a3a', { metalness: 0.6, roughness: 0.4 }), gold = std('#ffd43b', { metalness: 0.9, roughness: 0.25, emissive: new THREE.Color('#7a5a00'), emissiveIntensity: 0.6 })
  g.add(mesh(box(0.6, 0.3, 0.36), wood, 0, 0.15, 0))
  for (const x of [-0.22, 0.22]) g.add(mesh(box(0.05, 0.31, 0.37), iron, x, 0.15, 0))
  for (let i = 0; i < 9; i++) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 10), gold, rand(-0.2, 0.2), 0.31, rand(-0.1, 0.1)))
  // the lid opens on a hinge at the back
  const lid = new THREE.Group()
  lid.position.set(0, 0.3, -0.18)
  const lg = new THREE.CylinderGeometry(0.18, 0.18, 0.6, 16, 1, false, 0, Math.PI)
  lg.rotateZ(Math.PI / 2)
  lg.rotateX(Math.PI / 2)
  const lidMesh = mesh(lg, wood, 0, 0, 0.18)
  lidMesh.scale.y = 0.6
  lid.add(lidMesh)
  g.add(lid)
  g.add(mesh(box(0.08, 0.1, 0.03), gold, 0, 0.26, 0.19))
  const shine = glowSprite('rgba(255,220,100,.8)', 0.6)
  shine.position.set(0, 0.36, 0)
  g.add(shine)
  g.userData.tick = ((t: number) => {
    const open = Math.max(0, Math.sin(t * 0.5)) ** 2
    lid.rotation.x = -open * 0.7
    shine.material.opacity = open
  }) as Tick
  return g
}

function bridge() {
  const g = new THREE.Group()
  const red = std('#c92a2a', { roughness: 0.6 }), wood = std('#8a5a3c')
  // arched deck
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 12; i++) {
    const x = -0.75 + (i / 12) * 1.5
    pts.push(new THREE.Vector3(x, 0.05 + Math.cos((x / 0.75) * Math.PI / 2) * 0.35, 0))
  }
  for (let i = 0; i < 12; i++) {
    const a = pts[i], b = pts[i + 1]
    const plank = mesh(box(a.distanceTo(b) + 0.01, 0.04, 0.4), wood, (a.x + b.x) / 2, (a.y + b.y) / 2, 0)
    plank.rotation.z = Math.atan2(b.y - a.y, b.x - a.x)
    g.add(plank)
  }
  for (const z of [-0.19, 0.19]) {
    const rail = new THREE.CatmullRomCurve3(pts.map((p) => p.clone().setY(p.y + 0.2).setZ(z)))
    g.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 24, 0.018, 6, false), red))
    for (let i = 0; i <= 12; i += 3) g.add(mesh(cyl(0.02, 0.02, 0.22, 6), red, pts[i].x, pts[i].y + 0.1, z))
  }
  for (const x of [-0.75, 0.75]) for (const z of [-0.19, 0.19]) g.add(mesh(cyl(0.03, 0.03, 0.28, 8), red, x, 0.14, z))
  return g
}

function bamboo() {
  const g = new THREE.Group()
  const stems: THREE.Group[] = []
  const green = std('#7fb04a', { roughness: 0.5 }), node = std('#5f8a32')
  const leaf = new THREE.MeshStandardMaterial({ color: '#5c9a3a', side: THREE.DoubleSide, roughness: 0.6 })
  for (let k = 0; k < 5; k++) {
    const s = new THREE.Group()
    const h = rand(1.6, 2.5), r = rand(0.035, 0.05)
    for (let y = 0; y < h; y += 0.3) {
      s.add(mesh(cyl(r, r, 0.29, 10), green, 0, y + 0.15, 0))
      s.add(mesh(cyl(r * 1.15, r * 1.15, 0.025, 10), node, 0, y + 0.3, 0))
    }
    for (let i = 0; i < 6; i++) {
      const lg = new THREE.PlaneGeometry(0.05, 0.28)
      lg.translate(0, 0.14, 0)
      const l = mesh(lg, leaf, 0, h * rand(0.6, 1), 0)
      l.rotation.set(rand(0.6, 1.2), rand(0, 6.3), 0)
      s.add(l)
    }
    s.position.set(rand(-0.25, 0.25), 0, rand(-0.2, 0.2))
    s.userData.ph = rand(0, 6)
    stems.push(s)
    g.add(s)
  }
  g.userData.tick = ((t: number) => {
    for (const s of stems) s.rotation.z = Math.sin(t * 0.8 + s.userData.ph) * 0.04
  }) as Tick
  return g
}

function sakura() {
  const g = new THREE.Group()
  const bark = new THREE.MeshStandardMaterial({ color: '#4a3326', roughness: 0.95 })
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  g.add(taperTube([V(0, 0, 0), V(0.05, 0.5, 0), V(-0.05, 1.0, 0), V(0.05, 1.4, 0)], 0.09, 0.04, bark, 20, 8))
  g.add(taperTube([V(0, 0.8, 0), V(-0.3, 1.1, 0.05), V(-0.55, 1.25, 0)], 0.05, 0.02, bark, 12, 6))
  g.add(taperTube([V(0.02, 1.0, 0), V(0.35, 1.25, -0.05), V(0.55, 1.35, 0)], 0.045, 0.02, bark, 12, 6))
  const pink = std('#e8668e', { flatShading: true, roughness: 0.7 }), pink2 = std('#f290ae', { flatShading: true, roughness: 0.7 })
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.14, 0.24), 1), i % 2 ? pink : pink2)
    c.position.set(rand(-0.65, 0.65), rand(1.15, 1.6), rand(-0.25, 0.25))
    c.scale.y = 0.7
    g.add(c)
  }
  // petals drifting down through the water
  const pm = new THREE.MeshBasicMaterial({ color: '#ffc9d8', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  const petals: THREE.Mesh[] = []
  for (let i = 0; i < 10; i++) {
    const p = mesh(new THREE.CircleGeometry(0.025, 5), pm, rand(-0.7, 0.7), rand(0, 1.5), rand(-0.3, 0.3))
    p.userData.sp = rand(0.08, 0.16)
    p.userData.x = p.position.x
    petals.push(p)
    g.add(p)
  }
  let last = 0
  g.userData.tick = ((t: number) => {
    const dt = Math.min(0.05, t - last)
    last = t
    for (const p of petals) {
      p.position.y -= p.userData.sp * dt
      p.position.x = p.userData.x + Math.sin(t + p.userData.sp * 40) * 0.12
      p.rotation.set(t * 1.3 + p.userData.sp * 9, t, 0)
      if (p.position.y < 0.02) p.position.y = 1.5
    }
  }) as Tick
  return g
}

function kanjiStone(word: string | null) {
  const g = new THREE.Group()
  const face = canvasTex(256, 320, (c, w, h) => {
    c.fillStyle = '#7b786f'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) {
      const v = rand(-1, 1)
      c.fillStyle = v > 0.7 ? 'rgba(80,120,50,.3)' : `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) * 0.15})`
      c.fillRect(Math.random() * w, Math.random() * h, 3, 3)
    }
    const text = word || '学'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const size = text.length > 1 ? Math.min(150, 300 / text.length) : 170
    c.font = `bold ${size}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif`
    // carved: dark groove with a light lower edge
    c.fillStyle = 'rgba(255,255,255,.25)'
    c.fillText(text, w / 2 + 2, h / 2 + 3)
    c.fillStyle = '#2b2a26'
    c.fillText(text, w / 2, h / 2)
  })
  const geo = new THREE.BoxGeometry(0.5, 0.62, 0.16, 4, 4, 1)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), x = p.getX(i)
    if (y > 0.2) p.setX(i, x * (1 - (y - 0.2) * 0.9))
    p.setZ(i, p.getZ(i) * (1 + Math.sin(x * 9 + y * 7) * 0.12))
  }
  geo.computeVertexNormals()
  const rock = stoneMat('#7b786f')
  const mats = [rock, rock, rock, rock, new THREE.MeshStandardMaterial({ map: face, roughness: 0.9 }), rock]
  const st = new THREE.Mesh(geo, mats)
  st.position.y = 0.3
  st.rotation.x = -0.06
  g.add(st)
  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), stoneMat('#6e6b63'))
  base.scale.set(1.6, 0.4, 1)
  base.position.y = 0.02
  g.add(base)
  return g
}

function daruma() {
  const g = new THREE.Group()
  const face = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#d62828'
    c.fillRect(0, 0, w, h)
    // face is on the front (middle of the texture)
    c.fillStyle = '#fff4e6'
    c.beginPath(); c.ellipse(w * 0.5, h * 0.45, w * 0.12, h * 0.25, 0, 0, Math.PI * 2); c.fill()
    c.fillStyle = '#111'
    c.beginPath(); c.arc(w * 0.465, h * 0.42, 5, 0, 7); c.fill()
    c.lineWidth = 3
    c.strokeStyle = '#111'
    c.beginPath(); c.arc(w * 0.535, h * 0.42, 5, 0, 7); c.stroke()
    c.beginPath(); c.moveTo(w * 0.44, h * 0.32); c.quadraticCurveTo(w * 0.47, h * 0.28, w * 0.49, h * 0.33); c.stroke()
    c.beginPath(); c.moveTo(w * 0.51, h * 0.33); c.quadraticCurveTo(w * 0.53, h * 0.28, w * 0.56, h * 0.32); c.stroke()
    c.fillStyle = '#ffd43b'
    c.font = 'bold 22px serif'
    c.textAlign = 'center'
    c.fillText('福', w * 0.5, h * 0.88)
  })
  const geo = new THREE.SphereGeometry(0.22, 24, 16)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    p.setY(i, y * (y > 0 ? 1.05 : 0.9))
  }
  geo.computeVertexNormals()
  // rotate so the texture's middle (the face) looks at the camera
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: face, roughness: 0.35 }))
  body.rotation.y = -Math.PI / 2
  body.position.y = 0.2
  g.add(body)
  g.userData.tick = ((t: number) => {
    g.rotation.z = Math.sin(t * 1.1) * 0.06
  }) as Tick
  return g
}

function castle() {
  const g = new THREE.Group()
  const stone = stoneMat('#9a968c'), white = std('#f3f1ea'), roof = std('#2f4f4f', { roughness: 0.5 }), gold = std('#e0b43b', { metalness: 0.8, roughness: 0.3 })
  const baseGeo = new THREE.CylinderGeometry(0.42, 0.55, 0.28, 4)
  baseGeo.rotateY(Math.PI / 4)
  g.add(mesh(baseGeo, stone, 0, 0.14, 0))
  const tiers = [[0.62, 0.22], [0.46, 0.2], [0.32, 0.18]]
  let y = 0.28
  for (const [w, h] of tiers) {
    g.add(mesh(box(w * 0.85, h, w * 0.7), white, 0, y + h / 2, 0))
    for (let i = -1; i <= 1; i++) g.add(mesh(box(0.05, 0.05, 0.01), roof, i * w * 0.22, y + h * 0.55, w * 0.35 + 0.006))
    const rg = new THREE.ConeGeometry(w * 0.8, 0.14, 4)
    rg.rotateY(Math.PI / 4)
    rg.scale(1, 1, 0.82)
    g.add(mesh(rg, roof, 0, y + h + 0.06, 0))
    y += h + 0.1
  }
  for (const x of [-0.07, 0.07]) {
    const f = mesh(new THREE.ConeGeometry(0.025, 0.08, 6), gold, x, y + 0.02, 0)
    f.rotation.z = x > 0 ? -0.6 : 0.6
    g.add(f)
  }
  return g
}

function seaweed() {
  const g = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({ color: '#3f8a3a', side: THREE.DoubleSide, roughness: 0.6 })
  const blades: THREE.Mesh[] = []
  for (let i = 0; i < 7; i++) {
    const h = rand(0.9, 1.6)
    const geo = new THREE.PlaneGeometry(0.12, h, 1, 14)
    geo.translate(0, h / 2, 0)
    const pa = geo.attributes.position
    for (let k = 0; k < pa.count; k++) {
      const y = pa.getY(k) / h
      pa.setX(k, pa.getX(k) * (1 - y * 0.6) * (1 + Math.sin(y * 20) * 0.25))
    }
    const b = mesh(geo, mat, rand(-0.2, 0.2), 0, rand(-0.15, 0.15))
    b.rotation.y = rand(0, 3)
    b.userData = { base: (pa.array as Float32Array).slice(), ph: rand(0, 6) }
    blades.push(b)
    g.add(b)
  }
  g.userData.tick = ((t: number) => {
    for (const b of blades) {
      const pa = b.geometry.attributes.position, base = b.userData.base as Float32Array
      for (let i = 0; i < pa.count; i++) {
        const y = base[i * 3 + 1]
        pa.setZ(i, base[i * 3 + 2] + Math.sin(t * 1.4 + b.userData.ph + y * 2) * 0.12 * y)
      }
      pa.needsUpdate = true
    }
  }) as Tick
  return g
}

function volcano() {
  const g = new THREE.Group()
  const geo = new THREE.CylinderGeometry(0.14, 0.7, 0.75, 20, 6, true)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = 1 + Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5 + p.getY(i) * 6) * 0.08
    p.setX(i, p.getX(i) * k)
    p.setZ(i, p.getZ(i) * k)
  }
  geo.computeVertexNormals()
  g.add(mesh(geo, stoneMat('#4a4440'), 0, 0.375, 0))
  const lava = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), std('#ff6b1a', { emissive: new THREE.Color('#ff4500'), emissiveIntensity: 1.6 }))
  lava.rotation.x = -Math.PI / 2
  lava.position.y = 0.7
  g.add(lava)
  const halo = glowSprite('rgba(255,120,40,.9)', 0.8)
  halo.position.y = 0.78
  g.add(halo)
  const bm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, roughness: 0, clearcoat: 1 })
  const bubbles: THREE.Mesh[] = []
  for (let i = 0; i < 8; i++) {
    const b = mesh(new THREE.SphereGeometry(rand(0.025, 0.05), 8, 6), bm, rand(-0.05, 0.05), 0.75 + i * 0.4, 0)
    b.userData.sp = rand(0.5, 0.9)
    bubbles.push(b)
    g.add(b)
  }
  let last = 0
  g.userData.tick = ((t: number) => {
    const dt = Math.min(0.05, t - last)
    last = t
    halo.material.opacity = 0.75 + Math.sin(t * 3) * 0.25
    for (const b of bubbles) {
      b.position.y += b.userData.sp * dt
      b.position.x = Math.sin(t * 3 + b.position.y * 5) * 0.05
      if (b.position.y > 4) b.position.y = 0.75
    }
  }) as Tick
  return g
}

/** A scuba diver (wetsuit, yellow tank, mask, fins). Faces +x. */
export function makeDiver() {
  const g = new THREE.Group()
  const suit = std('#1d2a3a', { roughness: 0.5 }), stripe = std('#1c7ed6', { roughness: 0.5 }), skin = std('#e0b38a'), tank = std('#fab005', { metalness: 0.4, roughness: 0.35 }), fin = std('#f76707', { roughness: 0.5 })
  const glass = new THREE.MeshPhysicalMaterial({ color: '#a5d8ff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.7, clearcoat: 1 })
  // body lies horizontal along x (head at +x)
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 6, 12), suit)
  body.rotation.z = Math.PI / 2
  g.add(body)
  const band = mesh(cyl(0.165, 0.165, 0.06, 16), stripe, 0.05, 0, 0)
  band.rotation.z = Math.PI / 2
  g.add(band)
  const head = mesh(new THREE.SphereGeometry(0.13, 16, 12), suit, 0.5, 0.05, 0)
  g.add(head)
  g.add(mesh(new THREE.SphereGeometry(0.08, 12, 8), skin, 0.58, 0.02, 0))
  const mask = mesh(box(0.05, 0.08, 0.16), glass, 0.63, 0.06, 0)
  g.add(mask)
  const t1 = mesh(cyl(0.08, 0.08, 0.5, 14), tank, 0.05, 0.2, 0)
  t1.rotation.z = Math.PI / 2
  g.add(t1)
  g.add(mesh(cyl(0.012, 0.012, 0.25, 6), suit, 0.42, 0.18, 0.05))
  // arms forward
  for (const z of [-0.14, 0.14]) {
    const a = mesh(new THREE.CapsuleGeometry(0.045, 0.3, 4, 8), suit, 0.45, -0.08, z)
    a.rotation.z = Math.PI / 2 + 0.3
    g.add(a)
  }
  // legs + fins kick
  const legs: THREE.Group[] = []
  for (const z of [-0.07, 0.07]) {
    const leg = new THREE.Group()
    leg.position.set(-0.38, 0, z)
    const l = mesh(new THREE.CapsuleGeometry(0.06, 0.35, 4, 8), suit, -0.22, 0, 0)
    l.rotation.z = Math.PI / 2
    leg.add(l)
    const f = mesh(box(0.32, 0.015, 0.14), fin, -0.55, 0, 0)
    leg.add(f)
    legs.push(leg)
    g.add(leg)
  }
  g.userData.kick = (t: number) => {
    legs[0].rotation.z = Math.sin(t * 5) * 0.25
    legs[1].rotation.z = -Math.sin(t * 5) * 0.25
  }
  return g
}

// ---------- helpful items (migration 0040) ----------
/** y = absolute height in the tank for items that hang on the glass or float */
function bubbler() {
  const g = new THREE.Group()
  const stone = new THREE.Mesh(cyl(0.16, 0.18, 0.1, 14), std('#5c6b73', { roughness: 1 }))
  stone.position.y = 0.05
  g.add(stone)
  // a thin air hose up the back glass
  g.add(mesh(cyl(0.015, 0.015, 5.6, 6), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.5 }), -0.25, 2.8, -0.1))
  const bm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, roughness: 0, clearcoat: 1 })
  const bubbles: THREE.Mesh[] = []
  for (let i = 0; i < 26; i++) {
    const b = mesh(new THREE.SphereGeometry(rand(0.02, 0.06), 8, 6), bm, rand(-0.12, 0.12), rand(0.1, 5.6), rand(-0.12, 0.12))
    b.userData.sp = rand(0.8, 1.6)
    bubbles.push(b)
    g.add(b)
  }
  let last = 0
  g.userData.tick = ((t: number) => {
    const dt = Math.min(0.05, t - last)
    last = t
    for (const b of bubbles) {
      b.position.y += b.userData.sp * dt
      b.position.x += Math.sin(t * 4 + b.position.y * 3) * 0.08 * dt
      if (b.position.y > 5.6) b.position.set(rand(-0.12, 0.12), 0.1, rand(-0.12, 0.12))
    }
  }) as Tick
  return g
}

function autoFeeder() {
  const g = new THREE.Group()
  g.userData.y = 2.75
  const body = std('#f1f3f5', { roughness: 0.4 }), dark = std('#343a40', { roughness: 0.5 })
  g.add(mesh(box(0.5, 0.32, 0.36), body, 0, 0.16, 0))
  const screen = std('#74c0fc', { emissive: new THREE.Color('#1c7ed6'), emissiveIntensity: 0.6 })
  g.add(mesh(box(0.22, 0.1, 0.01), screen, 0, 0.2, 0.185))
  // a clear hopper with food on top
  g.add(mesh(cyl(0.12, 0.12, 0.25, 14), new THREE.MeshPhysicalMaterial({ color: '#e7f5ff', transparent: true, opacity: 0.45, roughness: 0.05 }), 0, 0.44, 0))
  g.add(mesh(cyl(0.1, 0.1, 0.12, 14), std('#e67700'), 0, 0.38, 0))
  g.add(mesh(box(0.08, 0.08, 0.08), dark, 0, -0.04, 0.1))
  // a few pellets fall now and then
  const pm = std('#c76b1c')
  const pellets: THREE.Mesh[] = []
  for (let i = 0; i < 5; i++) {
    const p = mesh(new THREE.SphereGeometry(0.025, 6, 5), pm, rand(-0.05, 0.05), -0.1, 0.1)
    p.userData.off = i * 0.25
    pellets.push(p)
    g.add(p)
  }
  g.userData.tick = ((t: number) => {
    const c = t % 12
    for (const p of pellets) {
      const k = c - p.userData.off
      p.visible = k > 0 && k < 6
      p.position.y = -0.1 - Math.max(0, k) * 0.5
      p.position.x = Math.sin(k * 2 + p.userData.off * 9) * 0.08
    }
  }) as Tick
  return g
}

function filter() {
  const g = new THREE.Group()
  const black = std('#2b2f33', { roughness: 0.45 }), grey = std('#495057')
  g.add(mesh(box(0.42, 1.6, 0.3), black, 0, 0.8, 0))
  for (let i = 0; i < 9; i++) g.add(mesh(box(0.3, 0.035, 0.01), grey, 0, 0.3 + i * 0.13, 0.156))
  g.add(mesh(cyl(0.05, 0.05, 1.4, 10), black, 0.3, 2.3, -0.05))
  const out = mesh(cyl(0.04, 0.04, 0.3, 8), black, 0.42, 3.0, -0.05)
  out.rotation.z = Math.PI / 2
  g.add(out)
  // water flow: a few small bubbles from the outlet
  const bm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, roughness: 0 })
  const bubbles: THREE.Mesh[] = []
  for (let i = 0; i < 8; i++) {
    const b = mesh(new THREE.SphereGeometry(rand(0.02, 0.04), 6, 5), bm, 0.6, 3.0, -0.05)
    b.userData.ph = i / 8
    bubbles.push(b)
    g.add(b)
  }
  g.userData.tick = ((t: number) => {
    for (const b of bubbles) {
      const k = (t * 0.5 + b.userData.ph) % 1
      b.position.set(0.6 + k * 1.2, 3.0 - k * 0.4 + Math.sin(k * 9) * 0.05, -0.05)
    }
  }) as Tick
  return g
}

function thermometer() {
  const g = new THREE.Group()
  g.userData.y = -0.2
  const glass = new THREE.MeshPhysicalMaterial({ color: '#f8f9fa', transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1 })
  g.add(mesh(cyl(0.06, 0.06, 1.1, 14), glass, 0, 0.6, 0))
  const red = std('#e03131', { emissive: new THREE.Color('#c92a2a'), emissiveIntensity: 0.4 })
  g.add(mesh(cyl(0.025, 0.025, 0.7, 8), red, 0, 0.45, 0))
  g.add(mesh(new THREE.SphereGeometry(0.08, 12, 10), red, 0, 0.08, 0))
  for (let i = 0; i < 6; i++) g.add(mesh(box(0.05, 0.01, 0.01), std('#343a40'), 0.07, 0.35 + i * 0.12, 0.04))
  for (const y of [0.25, 1.0]) g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshPhysicalMaterial({ color: '#dee2e6', transparent: true, opacity: 0.6 }), 0, y, -0.06))
  return g
}

function feedingRing() {
  const g = new THREE.Group()
  g.userData.y = 3.05
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 10, 32), std('#ff922b', { roughness: 0.4 }))
  ring.rotation.x = Math.PI / 2
  g.add(ring)
  const pm = std('#a0522d')
  for (let i = 0; i < 9; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, 0.3)
    g.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), pm, Math.cos(a) * r, 0.01, Math.sin(a) * r))
  }
  g.userData.tick = ((t: number) => {
    g.position.y = 3.05 + Math.sin(t * 0.9) * 0.03
    g.rotation.y = Math.sin(t * 0.3) * 0.3
  }) as Tick
  return g
}

function snail() {
  const g = new THREE.Group()
  const s = new THREE.Group()
  const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.3, 4, 10), std('#e8c39e', { roughness: 0.6 }))
  foot.rotation.z = Math.PI / 2
  foot.position.y = 0.07
  s.add(foot)
  // a spiral shell
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 4, r = 0.2 * (1 - i / 48)
    pts.push(new THREE.Vector3(Math.cos(a) * r * 0.5, 0.22 + Math.sin(a) * r, i * 0.002))
  }
  s.add(taperTube(pts, 0.09, 0.02, std('#b5651d', { roughness: 0.4 }), 60, 10))
  for (const z of [-0.035, 0.035]) {
    const st = mesh(cyl(0.012, 0.012, 0.14, 6), std('#e8c39e'), 0.24, 0.17, z)
    st.rotation.z = -0.4
    s.add(st)
    s.add(mesh(new THREE.SphereGeometry(0.02, 6, 5), std('#212529'), 0.27, 0.24, z))
  }
  g.add(s)
  g.userData.tick = ((t: number) => {
    const k = Math.sin(t * 0.08)
    s.position.x = k * 0.35
    s.rotation.y = Math.cos(t * 0.08) >= 0 ? 0 : Math.PI
  }) as Tick
  return g
}

const MAKERS: Record<string, (word: string | null) => THREE.Group> = {
  torii, lantern, bonsai, chest, bridge, bamboo, sakura, daruma, castle, seaweed, volcano,
  kanji_stone: kanjiStone,
  bubbler, filter, thermometer, snail, auto_feeder: autoFeeder, feeding_ring: feedingRing,
}

/** Items that look like rocks/stones: placed at the back of their side. */
export const BACK_ITEMS = new Set(['kanji_stone', 'bonsai'])

export function makeDecor(key: string, word: string | null): THREE.Group | null {
  const m = MAKERS[key]
  return m ? m(word) : null
}

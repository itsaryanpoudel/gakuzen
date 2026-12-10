/**
 * The standard tank's scenery (same for everyone): a big driftwood log with
 * branches rising on the right, mossy boulders at the back left, corals and
 * short plants at the front. All shapes are made in code (no downloads).
 */
import * as THREE from 'three'

const rand = (a: number, b: number) => a + Math.random() * (b - a)

export function canvasTex(w: number, h: number, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  fn(c.getContext('2d') as CanvasRenderingContext2D, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** cheap smooth noise (sum of sines), good enough for rocks and bark */
const noise = (x: number, y: number, z: number) =>
  Math.sin(x * 1.7 + z * 0.9) * 0.5 + Math.sin(y * 2.3 + x * 1.3) * 0.3 + Math.sin(z * 3.1 + y * 1.1) * 0.2

/** A tube along points that gets thinner from r0 to r1, with a bumpy surface. */
export function taperTube(pts: THREE.Vector3[], r0: number, r1: number, mat: THREE.Material, seg = 40, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(pts)
  const geo = new THREE.TubeGeometry(curve, seg, 1, radial, false)
  const p = geo.attributes.position
  const c = new THREE.Vector3(), v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / (radial + 1))
    const u = ring / seg
    curve.getPointAt(u, c)
    v.fromBufferAttribute(p, i).sub(c)
    const r = (r0 + (r1 - r0) * Math.pow(u, 0.8)) * (1 + noise(v.x * 4 + u * 9, v.y * 4, v.z * 4) * 0.18)
    v.multiplyScalar(r).add(c)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return new THREE.Mesh(geo, mat)
}

export function barkMaterial() {
  const map = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#5b4632'
    g.fillRect(0, 0, w, h)
    // long grooves along the wood (u = along the length)
    for (let i = 0; i < 70; i++) {
      const y = Math.random() * h
      g.strokeStyle = Math.random() < 0.5 ? 'rgba(30,20,12,.55)' : 'rgba(160,130,95,.35)'
      g.lineWidth = rand(0.6, 2.2)
      g.beginPath()
      g.moveTo(0, y)
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 2)
      g.stroke()
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(${rand(60, 140)},${rand(45, 110)},${rand(30, 80)},.4)`
      g.fillRect(Math.random() * w, Math.random() * h, 2, 1)
    }
  })
  map.repeat.set(3, 1)
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95 })
}

function driftwood(sand: number) {
  const g = new THREE.Group()
  const m = barkMaterial()
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  // the main log lies on the sand, rising to the right-back
  g.add(taperTube([V(0.9, sand + 0.15, -1.3), V(2.0, sand + 0.3, -1.9), V(3.1, sand + 0.55, -2.4), V(4.4, sand + 1.0, -2.9), V(5.4, sand + 1.6, -3.1)], 0.32, 0.22, m, 48, 12))
  // branches that rise up into the water
  const branches: [THREE.Vector3[], number, number][] = [
    [[V(3.0, sand + 0.5, -2.4), V(2.8, sand + 1.6, -2.6), V(2.3, sand + 2.9, -2.9), V(1.6, sand + 4.0, -3.1), V(1.1, sand + 4.8, -3.2)], 0.18, 0.04],
    [[V(3.9, sand + 0.8, -2.7), V(4.0, sand + 2.0, -2.9), V(3.6, sand + 3.3, -3.0), V(3.9, sand + 4.6, -3.3)], 0.16, 0.035],
    [[V(2.8, sand + 1.9, -2.6), V(3.3, sand + 2.6, -2.5), V(3.4, sand + 3.4, -2.3)], 0.07, 0.02],
    [[V(2.2, sand + 3.0, -2.9), V(1.6, sand + 3.3, -2.7), V(1.2, sand + 3.2, -2.6)], 0.06, 0.015],
    [[V(1.6, sand + 0.25, -1.6), V(1.0, sand + 0.9, -1.9), V(0.7, sand + 1.5, -2.2)], 0.08, 0.02],
    [[V(4.8, sand + 1.3, -3.0), V(5.4, sand + 2.4, -3.2), V(5.2, sand + 3.6, -3.4)], 0.12, 0.03],
  ]
  for (const [pts, a, b] of branches) g.add(taperTube(pts, a, b, m, 32, 8))
  return g
}

/** A lumpy boulder; the upward-facing parts are covered in green moss. */
function boulder(r: number, squash: number, seed: number, mat: THREE.Material) {
  const geo = new THREE.IcosahedronGeometry(r, 4)
  const p = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = v.clone().normalize()
    const k = 1 + noise(n.x * 2 + seed, n.y * 2, n.z * 2 - seed) * 0.16 + noise(n.x * 7, n.y * 7 + seed, n.z * 7) * 0.04
    p.setXYZ(i, v.x * k, Math.max(v.y * k * squash, -r * 0.25), v.z * k)
  }
  geo.computeVertexNormals()
  const nrm = geo.attributes.normal
  const cols = new Float32Array(p.count * 3)
  const rock = new THREE.Color('#8a8f87'), moss = new THREE.Color('#4f7a2c'), dark = new THREE.Color('#3f5f24')
  const c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const up = nrm.getY(i) + noise(p.getX(i) * 6, p.getY(i) * 6, p.getZ(i) * 6) * 0.35
    const t = THREE.MathUtils.smoothstep(up, 0.25, 0.7)
    c.copy(rock).lerp(Math.random() < 0.5 ? moss : dark, t)
    cols.set([c.r, c.g, c.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  return new THREE.Mesh(geo, mat)
}

/** A branching coral (pink or cream). */
function coral(color: string, h: number) {
  const g = new THREE.Group()
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
  const tip = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).offsetHSL(0, -0.1, 0.12), roughness: 0.6 })
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, len)
    const geo = new THREE.CylinderGeometry(r * 0.7, r, len, 7)
    geo.translate(0, len / 2, 0)
    const mesh = new THREE.Mesh(geo, depth === 0 ? tip : m)
    mesh.position.copy(from)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    g.add(mesh)
    if (depth === 0) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r * 0.75, 8, 6), tip)
      ball.position.copy(to)
      g.add(ball)
      return
    }
    const n = depth > 1 ? 3 : 2
    for (let i = 0; i < n; i++) {
      const d = dir.clone().add(new THREE.Vector3(rand(-0.7, 0.7), rand(0.1, 0.5), rand(-0.7, 0.7))).normalize()
      grow(to, d, len * rand(0.6, 0.8), r * 0.7, depth - 1)
    }
  }
  grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), h * 0.35, h * 0.08, 3)
  return g
}

/** A round brain coral with grooves. */
function brainCoral(r: number) {
  const map = canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#e9dcc0'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(150,120,80,.6)'
    g.lineWidth = 2
    for (let i = 0; i < 26; i++) {
      g.beginPath()
      let x = Math.random() * w, y = Math.random() * h
      g.moveTo(x, y)
      for (let k = 0; k < 8; k++) {
        x += rand(-10, 10)
        y += rand(-6, 6)
        g.lineTo(x, y)
      }
      g.stroke()
    }
  })
  const geo = new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)
  geo.scale(1, 0.7, 1)
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.85 }))
}

/** Short grass blades for the front of the tank. */
function grassTuft(mat: THREE.Material, n: number) {
  const g = new THREE.Group()
  for (let i = 0; i < n; i++) {
    const h = rand(0.25, 0.6)
    const geo = new THREE.PlaneGeometry(0.06, h, 1, 4)
    geo.translate(0, h / 2, 0)
    const pa = geo.attributes.position
    for (let k = 0; k < pa.count; k++) {
      const y = pa.getY(k) / h
      pa.setX(k, pa.getX(k) * (1 - y * 0.8))
      pa.setZ(k, y * y * 0.12)
    }
    const b = new THREE.Mesh(geo, mat)
    b.position.set(rand(-0.25, 0.25), 0, rand(-0.15, 0.15))
    b.rotation.set(rand(-0.25, 0.25), rand(0, 6.3), rand(-0.3, 0.3))
    g.add(b)
  }
  return g
}

/** Everything above, placed in the tank. Returns the group to add to the scene. */
export function buildScenery(sand: number) {
  const s = new THREE.Group()
  s.add(driftwood(sand))

  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
  for (const [x, z, r, sq, rot] of [
    [-3.4, -3.3, 1.35, 0.85, 0.3], [-1.9, -3.9, 0.95, 0.9, 1.2], [-4.9, -2.3, 0.9, 0.8, 2.1],
    [-4.3, -1.1, 0.45, 0.75, 0.5], [1.1, -4.3, 0.6, 0.7, 2.6], [4.9, -1.2, 0.55, 0.7, 1.4], [-0.5, -2.9, 0.3, 0.6, 0.9],
  ]) {
    const b = boulder(r, sq, x * 3 + z, rockMat)
    b.position.set(x, sand - 0.05, z)
    b.rotation.y = rot
    s.add(b)
  }
  // small pebbles scattered on the sand
  const pebM = new THREE.MeshStandardMaterial({ color: '#9a978d', roughness: 1 })
  for (let i = 0; i < 26; i++) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(0.04, 0.11), 1), pebM)
    p.scale.y = 0.6
    p.position.set(rand(-5, 5), sand + 0.01, rand(-2.5, 1.6))
    s.add(p)
  }

  for (const [x, z, col, h] of [[-3.9, 1.1, '#f29fb5', 0.75], [-2.0, 1.3, '#f6d7c3', 0.5], [1.9, 1.15, '#f3e6c8', 0.65], [1.2, 0.75, '#ef8fa6', 0.5], [-4.8, -0.1, '#f6d7c3', 0.55]] as [number, number, string, number][]) {
    const c = coral(col, h)
    c.position.set(x, sand, z)
    c.rotation.y = rand(0, 6)
    s.add(c)
  }
  const bc = brainCoral(0.32)
  bc.position.set(-1.6, sand - 0.02, 1.2)
  s.add(bc)
  const bc2 = brainCoral(0.22)
  bc2.position.set(4.0, sand - 0.02, 1.2)
  s.add(bc2)

  const grassM = new THREE.MeshStandardMaterial({ color: '#4c9a3a', roughness: 0.7, side: THREE.DoubleSide })
  for (const [x, z, n] of [[-3.0, 1.35, 14], [-0.6, 1.4, 10], [0.8, 1.35, 12], [3.3, 1.3, 14], [-4.6, 0.9, 10], [1.4, -1.1, 8], [-1.2, -2.0, 10]]) {
    const t = grassTuft(grassM, n)
    t.position.set(x, sand, z)
    s.add(t)
  }
  return s
}

/**
 * The 3D pond for Kanji Fishing (three.js, loaded only on the game page).
 * Colourful low-poly fish swim across at different depths with their reading
 * floating above them (sharp HTML labels), seaweed sways, bubbles rise and
 * lily pads float. Caught fish leap out with a splash; a wrong fish darts
 * away. Taps go to the nearest fish (or the label that was touched).
 */
import * as THREE from 'three'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

export interface FishSpec {
  key: string
  reading: string
  golden: boolean
  correct: boolean
  /** seconds to cross the pond */
  seconds: number
  /** body size, 1 = normal (heavier fish are bigger) */
  size?: number
}

interface Fish {
  spec: FishSpec
  group: THREE.Group
  tail: THREE.Group
  label: CSS2DObject
  labelEl: HTMLElement
  lane: number
  dir: 1 | -1
  speed: number
  baseY: number
  phase: number
  state: 'swim' | 'caught' | 'scared'
  t: number // seconds in the current state
  mats: THREE.MeshStandardMaterial[]
}

interface Drop {
  mesh: THREE.Mesh
  v: THREE.Vector3
  life: number
}

// Depth lanes: far (top of the screen) → near (bottom). Near fish look bigger.
const LANES = [
  { z: -7.4, y: 0.2 },
  { z: -5.2, y: 0.1 },
  { z: -3.2, y: 0.0 },
  { z: -1.3, y: -0.05 },
  { z: 0.5, y: -0.1 },
  { z: 2.3, y: -0.15 },
]
const COLOURS = [0xff7a45, 0xff4f8b, 0x3ccf7a, 0x3f8cff, 0xa463ff, 0xffb02e, 0x19c2b8, 0xff6b6b]
const WATER_Y = 1.6

export class Pond3D {
  private renderer: THREE.WebGLRenderer
  private labels: CSS2DRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private fish = new Map<string, Fish>()
  private laneLast: number[] = LANES.map(() => -10)
  private drops: Drop[] = []
  private rings: { mesh: THREE.Mesh; t: number }[] = []
  private weeds: THREE.Group[] = []
  private bubbles: THREE.InstancedMesh
  private bubbleData: { x: number; y: number; z: number; s: number; v: number }[] = []
  private pads: THREE.Group[] = []
  private clock = new THREE.Clock()
  private raf = 0
  private time = 0
  private geo: Record<string, THREE.BufferGeometry> = {}
  private observer: ResizeObserver
  private disposed = false
  /** a bonus question is open (0034): everything waits */
  private paused = false

  constructor(
    private host: HTMLElement,
    private events: { onTap: (key: string, x: number, y: number) => void; onEscape: (key: string) => void },
  ) {
    const w = host.clientWidth || 360
    const h = host.clientHeight || 480
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 500 ? 1.5 : 2))
    this.renderer.setSize(w, h)
    this.renderer.domElement.style.display = 'block'
    host.appendChild(this.renderer.domElement)

    this.labels = new CSS2DRenderer()
    this.labels.setSize(w, h)
    Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' })
    host.appendChild(this.labels.domElement)

    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 60)
    this.placeCamera(w, h)

    this.scene.fog = new THREE.Fog(0x0e4f78, 11, 30)
    this.scene.add(new THREE.HemisphereLight(0xdff6ff, 0x24527a, 1.6))
    const sun = new THREE.DirectionalLight(0xfff4d6, 1.6)
    sun.position.set(4, 10, 6)
    this.scene.add(sun)

    this.geo = {
      body: new THREE.SphereGeometry(0.5, 20, 14),
      tail: new THREE.ConeGeometry(0.32, 0.55, 10),
      fin: new THREE.ConeGeometry(0.16, 0.36, 8),
      eye: new THREE.SphereGeometry(0.075, 10, 8),
      pupil: new THREE.SphereGeometry(0.04, 8, 6),
      drop: new THREE.SphereGeometry(0.06, 6, 5),
      ring: new THREE.RingGeometry(0.3, 0.42, 32),
    }
    this.buildPond()
    this.bubbles = this.buildBubbles()

    host.addEventListener('pointerdown', this.onPointer)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.loop()
  }

  /** A tall phone screen sees the pond from higher up, so the far fish still fit. */
  private placeCamera(w: number, h: number) {
    const tall = h / w > 1.1
    this.camera.aspect = w / h
    this.camera.fov = tall ? 52 : 42
    this.camera.position.set(0, tall ? 10.5 : 8, tall ? 9 : 10)
    this.camera.lookAt(0, -0.6, tall ? -2.6 : -2.2)
    this.camera.updateProjectionMatrix()
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h)
    this.labels.setSize(w, h)
    this.placeCamera(w, h)
  }

  // ---------- the pond: sand, pebbles, seaweed, light, water surface, lily pads
  private buildPond() {
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(60, 40, 1, 1), new THREE.MeshStandardMaterial({ color: 0xe9d6a4, roughness: 1 }))
    sand.rotation.x = -Math.PI / 2
    sand.position.y = -1.4
    this.scene.add(sand)

    const pebble = new THREE.SphereGeometry(0.25, 8, 6)
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(pebble, new THREE.MeshStandardMaterial({ color: [0xb7a37a, 0x9c8f7a, 0xcab68b, 0x8a9aa0][i % 4], roughness: 1 }))
      m.position.set((Math.random() - 0.5) * 22, -1.35, -8 + Math.random() * 13)
      m.scale.set(0.6 + Math.random(), 0.35, 0.6 + Math.random())
      this.scene.add(m)
    }

    const stalk = new THREE.CylinderGeometry(0.05, 0.09, 1, 6)
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Group()
      const h = 1.2 + Math.random() * 1.6
      const blade = new THREE.Mesh(stalk, new THREE.MeshStandardMaterial({ color: [0x2f9e5b, 0x3fbf6f, 0x1f7a4a][i % 3], roughness: 0.8 }))
      blade.scale.y = h
      blade.position.y = h / 2
      g.add(blade)
      const side = i % 2 ? 1 : -1
      g.position.set(side * (3 + Math.random() * 6), -1.4, -7 + Math.random() * 11)
      g.userData.phase = Math.random() * 6
      g.userData.base = 0
      this.weeds.push(g)
      this.scene.add(g)
    }

    // soft light rays from the surface
    for (let i = 0; i < 5; i++) {
      const ray = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 9),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending }),
      )
      ray.position.set(-6 + i * 3, 1, -5 + (i % 2) * 2)
      ray.rotation.z = 0.35
      ray.userData.phase = i
      ray.userData.base = 0.35
      this.scene.add(ray)
      this.weeds.push(ray as unknown as THREE.Group)
    }

    const surface = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 40),
      new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.07, depthWrite: false }),
    )
    surface.rotation.x = -Math.PI / 2
    surface.position.y = WATER_Y
    this.scene.add(surface)

    // lily pads with a pink flower, floating at the edges
    const padGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.05, 20, 1, false, 0.4, Math.PI * 2 - 0.4)
    const petal = new THREE.ConeGeometry(0.12, 0.34, 6)
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group()
      g.add(new THREE.Mesh(padGeo, new THREE.MeshStandardMaterial({ color: 0x3caf5a, roughness: 0.7 })))
      if (i % 2 === 0) {
        for (let k = 0; k < 6; k++) {
          const p = new THREE.Mesh(petal, new THREE.MeshStandardMaterial({ color: 0xff9ec4, roughness: 0.5 }))
          p.position.set(Math.cos((k / 6) * Math.PI * 2) * 0.12, 0.18, Math.sin((k / 6) * Math.PI * 2) * 0.12)
          p.rotation.set(Math.sin((k / 6) * Math.PI * 2) * 0.5, 0, -Math.cos((k / 6) * Math.PI * 2) * 0.5)
          g.add(p)
        }
      }
      g.position.set(i < 2 ? -5.5 - i : 5.5 + (i - 2), WATER_Y, -6 + i * 2.2)
      g.userData.phase = i * 1.7
      this.pads.push(g)
      this.scene.add(g)
    }
  }

  private buildBubbles() {
    const n = 40
    const mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.06, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.55, roughness: 0.1 }),
      n,
    )
    for (let i = 0; i < n; i++) {
      this.bubbleData.push({ x: (Math.random() - 0.5) * 14, y: -1.4 + Math.random() * 3, z: -7 + Math.random() * 11, s: 0.5 + Math.random() * 1.2, v: 0.4 + Math.random() * 0.6 })
    }
    this.scene.add(mesh)
    return mesh
  }

  // ---------- fish
  /** Half the visible width at a lane (where fish come in and leave). */
  private edge(lane: number) {
    const p = new THREE.Vector3(0, LANES[lane].y, LANES[lane].z)
    const d = this.camera.position.distanceTo(p)
    return d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect + 1.4
  }

  private pickLane(correct: boolean): number {
    const now = this.time
    const count = LANES.map((_, i) => [...this.fish.values()].filter((f) => f.lane === i && f.state === 'swim').length)
    const lanes = LANES.map((_, i) => i).filter((i) => (correct ? i >= 1 && i <= 4 : true))
    lanes.sort((a, b) => count[a] - count[b] || this.laneLast[a] - this.laneLast[b])
    const free = lanes.find((i) => now - this.laneLast[i] > 1.3)
    return free ?? lanes[0]
  }

  get count() {
    return [...this.fish.values()].filter((f) => f.state === 'swim').length
  }

  hasReading(reading: string) {
    return [...this.fish.values()].some((f) => f.state === 'swim' && f.spec.reading === reading)
  }

  addFish(spec: FishSpec) {
    if (this.disposed) return
    const lane = this.pickLane(spec.correct)
    this.laneLast[lane] = this.time
    const dir: 1 | -1 = lane % 2 === 0 ? 1 : -1
    const colour = spec.golden ? 0xffcf3d : COLOURS[Math.floor(Math.random() * COLOURS.length)]
    const mat = new THREE.MeshStandardMaterial({
      color: colour,
      roughness: spec.golden ? 0.25 : 0.45,
      metalness: spec.golden ? 0.55 : 0.05,
      emissive: spec.golden ? 0x7a5200 : 0x000000,
      emissiveIntensity: spec.golden ? 0.5 : 0,
    })
    const belly = new THREE.MeshStandardMaterial({ color: new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.55), roughness: 0.6 })
    const finMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colour).multiplyScalar(0.8), roughness: 0.5 })
    const g = new THREE.Group()
    // the fish's body in its own group, sized by weight (g itself shrinks when caught / scared)
    const size = Math.min(Math.max(spec.size ?? 1, 0.6), 1.6)
    const fishBody = new THREE.Group()
    fishBody.scale.setScalar(size)
    g.add(fishBody)
    const body = new THREE.Mesh(this.geo.body, mat)
    body.scale.set(1.55, 0.78, 0.55)
    fishBody.add(body)
    const under = new THREE.Mesh(this.geo.body, belly)
    under.scale.set(1.3, 0.5, 0.5)
    under.position.y = -0.1
    fishBody.add(under)
    const tail = new THREE.Group()
    const tailMesh = new THREE.Mesh(this.geo.tail, finMat)
    tailMesh.rotation.z = Math.PI / 2
    tailMesh.position.x = -0.25
    tail.add(tailMesh)
    tail.position.x = -0.7
    fishBody.add(tail)
    const fin = new THREE.Mesh(this.geo.fin, finMat)
    fin.position.set(0, 0.38, 0)
    fin.rotation.z = -0.5
    fishBody.add(fin)
    for (const side of [1, -1]) {
      const eye = new THREE.Mesh(this.geo.eye, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }))
      eye.position.set(0.5, 0.1, 0.2 * side)
      fishBody.add(eye)
      const pupil = new THREE.Mesh(this.geo.pupil, new THREE.MeshStandardMaterial({ color: 0x111111 }))
      pupil.position.set(0.56, 0.1, 0.24 * side)
      fishBody.add(pupil)
    }
    if (dir === -1) g.rotation.y = Math.PI

    const L = LANES[lane]
    const edge = this.edge(lane)
    g.position.set(-dir * edge, L.y, L.z)
    this.scene.add(g)

    const el = document.createElement('div')
    el.dataset.fish = spec.key
    el.setAttribute('data-testid', 'fish')
    el.setAttribute('data-reading', spec.reading)
    el.setAttribute('data-golden', spec.golden ? '1' : '0')
    el.textContent = spec.reading
    const near = L.z > 0
    Object.assign(el.style, {
      pointerEvents: 'auto',
      cursor: 'pointer',
      padding: near ? '5px 12px' : '4px 10px',
      borderRadius: '999px',
      fontWeight: '800',
      fontSize: near ? '19px' : lane <= 1 ? '15px' : '17px',
      color: '#16213a',
      background: spec.golden ? 'linear-gradient(135deg,#fff7cf,#ffd34d)' : 'rgba(255,255,255,0.95)',
      boxShadow: spec.golden ? '0 0 0 2px #f5a524, 0 4px 14px rgba(255,190,40,.7)' : '0 3px 10px rgba(0,30,60,.25)',
      whiteSpace: 'nowrap',
      userSelect: 'none',
      WebkitUserSelect: 'none',
      transition: 'transform .15s, background .15s, opacity .3s',
      touchAction: 'manipulation',
    })
    const label = new CSS2DObject(el)
    label.position.set(0, 0.78 * size, 0)
    g.add(label)

    this.fish.set(spec.key, {
      spec,
      group: g,
      tail,
      label,
      labelEl: el,
      lane,
      dir,
      speed: (edge * 2) / spec.seconds,
      baseY: L.y,
      phase: Math.random() * 6,
      state: 'swim',
      t: 0,
      mats: [mat, belly, finMat],
    })
  }

  /** Remove swimming fish with this reading (it became the answer of the new word). */
  removeReading(reading: string) {
    for (const f of this.fish.values()) {
      if (f.state === 'swim' && !f.spec.correct && f.spec.reading === reading) this.remove(f.spec.key)
    }
  }

  /** Take a fish out of the pond at once (battle: its kanji is over). */
  drop(key: string) {
    this.remove(key)
  }

  /** Caught: the fish leaps out of the water with a splash. */
  catchFish(key: string) {
    const f = this.fish.get(key)
    if (!f || f.state !== 'swim') return
    f.state = 'caught'
    f.t = 0
    f.labelEl.style.transform = 'scale(1.25)'
    f.labelEl.style.background = '#3fd68b'
    f.labelEl.style.color = '#fff'
    this.splash(f.group.position.x, f.group.position.z, f.spec.golden)
  }

  /** Wrong fish: it flashes red and darts away fast. */
  scareFish(key: string) {
    const f = this.fish.get(key)
    if (!f || f.state !== 'swim') return
    f.state = 'scared'
    f.t = 0
    f.labelEl.style.background = '#ff6b6b'
    f.labelEl.style.color = '#fff'
    f.labelEl.textContent = `✗ ${f.spec.reading}`
    for (const m of f.mats) {
      m.emissive = new THREE.Color(0xff2a2a)
      m.emissiveIntensity = 0.5
    }
  }

  private splash(x: number, z: number, golden: boolean) {
    const ring = new THREE.Mesh(
      this.geo.ring,
      new THREE.MeshBasicMaterial({ color: golden ? 0xffe27a : 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.set(x, WATER_Y + 0.01, z)
    this.scene.add(ring)
    this.rings.push({ mesh: ring, t: 0 })
    const mat = new THREE.MeshStandardMaterial({ color: golden ? 0xffe27a : 0xdff6ff, transparent: true, opacity: 0.9 })
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(this.geo.drop, mat)
      d.position.set(x, WATER_Y, z)
      const a = Math.random() * Math.PI * 2
      this.drops.push({ mesh: d, v: new THREE.Vector3(Math.cos(a) * 1.8, 3 + Math.random() * 2.5, Math.sin(a) * 1.8), life: 0.9 })
      this.scene.add(d)
    }
  }

  private remove(key: string) {
    const f = this.fish.get(key)
    if (!f) return
    this.fish.delete(key)
    f.group.remove(f.label)
    f.labelEl.remove()
    this.scene.remove(f.group)
    for (const m of f.mats) m.dispose()
  }

  /** Where a fish is on screen (for the "+12" pop-ups). */
  screenPos(key: string): { x: number; y: number } | null {
    const f = this.fish.get(key)
    if (!f) return null
    const p = f.group.position.clone().project(this.camera)
    return { x: ((p.x + 1) / 2) * this.host.clientWidth, y: ((1 - p.y) / 2) * this.host.clientHeight }
  }

  // ---------- taps: the touched label, else the nearest fish within reach
  private onPointer = (e: PointerEvent) => {
    const rect = this.host.getBoundingClientRect()
    const x = e.clientX - rect.left, y = e.clientY - rect.top
    const hit = (e.target as HTMLElement | null)?.closest?.('[data-fish]') as HTMLElement | null
    if (hit?.dataset.fish && this.fish.get(hit.dataset.fish)?.state === 'swim') {
      e.preventDefault()
      this.events.onTap(hit.dataset.fish, x, y)
      return
    }
    let best: string | null = null
    let bestD = Infinity
    for (const f of this.fish.values()) {
      if (f.state !== 'swim') continue
      const s = this.screenPos(f.spec.key)
      if (!s) continue
      const d = Math.hypot(s.x - x, s.y - 10 - y)
      if (d < bestD) {
        bestD = d
        best = f.spec.key
      }
    }
    if (best && bestD < 64) {
      e.preventDefault()
      this.events.onTap(best, x, y)
    }
  }

  // ---------- every frame
  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    const dt = this.paused ? (this.clock.getDelta(), 0) : Math.min(this.clock.getDelta(), 0.05)
    this.time += dt
    const t = this.time

    for (const f of [...this.fish.values()]) {
      f.t += dt
      const g = f.group
      if (f.state === 'swim' || f.state === 'scared') {
        const speed = f.state === 'scared' ? f.speed * 4 : f.speed
        g.position.x += speed * dt * f.dir
        g.position.y = f.baseY + Math.sin(t * 2 + f.phase) * 0.08
        f.tail.rotation.y = Math.sin(t * (f.state === 'scared' ? 26 : 10) + f.phase) * 0.55
        g.rotation.z = Math.sin(t * 3 + f.phase) * 0.06
        if (f.state === 'scared') g.scale.setScalar(Math.max(0.2, 1 - f.t * 0.6))
        if (Math.abs(g.position.x) > this.edge(f.lane) + 0.2 || (f.state === 'scared' && f.t > 1.4)) {
          const escaped = f.state === 'swim'
          this.remove(f.spec.key)
          if (escaped) this.events.onEscape(f.spec.key)
        }
      } else {
        // caught: leap up out of the water with a spin, then gone
        const k = f.t / 0.75
        g.position.y = f.baseY + Math.sin(Math.min(k, 1) * Math.PI) * 2.6 + k * 1.2
        g.rotation.z = k * Math.PI * 2 * f.dir
        g.scale.setScalar(Math.max(0, 1 - k * 0.7))
        f.labelEl.style.opacity = String(Math.max(0, 1 - k))
        if (k >= 1) this.remove(f.spec.key)
      }
    }

    for (const d of [...this.drops]) {
      d.life -= dt
      d.v.y -= 9 * dt
      d.mesh.position.addScaledVector(d.v, dt)
      if (d.life <= 0) {
        this.scene.remove(d.mesh)
        this.drops.splice(this.drops.indexOf(d), 1)
      }
    }
    for (const r of [...this.rings]) {
      r.t += dt
      r.mesh.scale.setScalar(1 + r.t * 6)
      ;(r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - r.t * 1.4)
      if (r.t > 0.7) {
        this.scene.remove(r.mesh)
        ;(r.mesh.material as THREE.Material).dispose()
        this.rings.splice(this.rings.indexOf(r), 1)
      }
    }
    for (const w of this.weeds) w.rotation.z = (w.userData.base as number) + Math.sin(t * 1.2 + (w.userData.phase as number)) * 0.12
    for (const p of this.pads) {
      p.position.y = WATER_Y + Math.sin(t * 1.5 + (p.userData.phase as number)) * 0.04
      p.rotation.y = Math.sin(t * 0.3 + (p.userData.phase as number)) * 0.3
    }
    const m = new THREE.Matrix4()
    this.bubbleData.forEach((b, i) => {
      b.y += b.v * dt
      if (b.y > WATER_Y) b.y = -1.4
      m.makeScale(b.s, b.s, b.s).setPosition(b.x + Math.sin(t * 2 + i) * 0.1, b.y, b.z)
      this.bubbles.setMatrixAt(i, m)
    })
    this.bubbles.instanceMatrix.needsUpdate = true

    this.renderer.render(this.scene, this.camera)
    this.labels.render(this.scene, this.camera)
  }

  setPaused(on: boolean) {
    this.paused = on
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.host.removeEventListener('pointerdown', this.onPointer)
    for (const k of [...this.fish.keys()]) this.remove(k)
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    Object.values(this.geo).forEach((g) => g.dispose())
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.labels.domElement.remove()
  }
}

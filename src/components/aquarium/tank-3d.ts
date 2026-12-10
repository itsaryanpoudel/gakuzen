/**
 * The Aquarium's 3D tank (three.js; loaded only when a tank is on the page).
 * Sand with moving sunlight ripples, light shafts, rocks, swaying seaweed,
 * bubbles and floating specks; realistic fish (fish-model.ts) that each swim
 * on their own: genki fish (energy near 1) are fast, hungry fish slow. When
 * food is dropped (tiny hiragana), every fish turns and swims to the nearest
 * one and eats it. Word labels and the food are sharp HTML (CSS2D) so tests
 * and screen readers can find them. "Reduce motion": the fish stay still.
 */
import * as THREE from 'three'
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { makeFish, animateFish, type DesignKey } from './fish-model'

export interface Tank3DFish {
  id: number
  word: string
  design: DesignKey
  golden: boolean
  /** 1 = normal size; grows with strength */
  scale: number
  /** 0 (very hungry) … 1 (full and strong) */
  energy: number
}

interface Swimmer {
  spec: Tank3DFish
  group: THREE.Group
  label: CSS2DObject
  labelEl: HTMLElement
  shadow: THREE.Mesh
  pos: THREE.Vector3
  target: THREE.Vector3
  yaw: number
  rest: number
  phase: number
}
interface Food { obj: CSS2DObject; el: HTMLElement; pos: THREE.Vector3; landed: number }

const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
// where the fish may swim
const BOX = { x: 3.4, yMin: -1.4, yMax: 1.6, zMin: -2.2, zMax: 1.2 }
const SAND = -2.45
// fish size in the tank (× growth from feeding)
const FISH = 0.9

function tex(w: number, h: number, fn: (g: CanvasRenderingContext2D, w: number, h: number) => void, color = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  fn(c.getContext('2d') as CanvasRenderingContext2D, w, h)
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  return t
}
const rand = (a: number, b: number) => a + Math.random() * (b - a)

export class Tank3D {
  private renderer: THREE.WebGLRenderer
  private labels: CSS2DRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private swimmers = new Map<number, Swimmer>()
  private food: Food[] = []
  private raf = 0
  private last = 0
  private time = 0
  private visible = true
  private observer: ResizeObserver
  private io: IntersectionObserver
  private still: boolean
  private animated: { weeds: THREE.Mesh[]; caustics: THREE.Texture[]; shafts: THREE.Mesh[]; bubbles: THREE.Mesh[]; specks: THREE.Points | null } = {
    weeds: [], caustics: [], shafts: [], bubbles: [], specks: null,
  }
  private shadowTex: THREE.Texture
  private sandMat: THREE.MeshStandardMaterial | null = null
  private theme = ''

  constructor(private host: HTMLElement, opts: { small?: boolean } = {}) {
    const w = host.clientWidth || 360
    const h = host.clientHeight || 240
    this.still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.small ? 1.5 : 2))
    this.renderer.setSize(w, h)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    Object.assign(this.renderer.domElement.style, { display: 'block', position: 'absolute', inset: '0' })
    host.appendChild(this.renderer.domElement)

    this.labels = new CSS2DRenderer()
    this.labels.setSize(w, h)
    Object.assign(this.labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' })
    host.appendChild(this.labels.domElement)

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 60)
    this.placeCamera(w, h)
    this.shadowTex = tex(64, 32, (g, cw, ch) => {
      const gr = g.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2)
      gr.addColorStop(0, 'rgba(0,30,40,.45)')
      gr.addColorStop(1, 'rgba(0,30,40,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, cw, ch)
    })
    this.build()

    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    // pause while the tank is scrolled out of view (saves battery)
    this.io = new IntersectionObserver((e) => (this.visible = e.some((x) => x.isIntersecting)))
    this.io.observe(host)
    this.last = performance.now()
    this.loop()
  }

  private placeCamera(w: number, h: number) {
    const aspect = w / h
    this.camera.aspect = aspect
    // narrow tanks move the camera back so the whole width fits
    this.camera.position.set(0, 0.2, Math.max(8, 12.5 / aspect))
    this.camera.lookAt(0, 0.15, 0)
    this.camera.updateProjectionMatrix()
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h)
    this.labels.setSize(w, h)
    this.placeCamera(w, h)
  }

  // ---------- water, sand, rocks, plants, light
  private build() {
    const s = this.scene
    s.fog = new THREE.Fog(0x0f6f86, 7, 22)
    s.background = tex(2, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h)
      gr.addColorStop(0, '#7fd3e0')
      gr.addColorStop(0.35, '#1f9bb3')
      gr.addColorStop(1, '#073f52')
      g.fillStyle = gr
      g.fillRect(0, 0, w, h)
    })
    s.add(new THREE.HemisphereLight(0xcff4ff, 0x24413a, 1.1))
    const sun = new THREE.DirectionalLight(0xfff6e0, 2.8)
    sun.position.set(1.5, 10, 4)
    s.add(sun)
    const rim = new THREE.DirectionalLight(0x8ee8ff, 1.3)
    rim.position.set(-5, 1, -5)
    s.add(rim)
    const warm = new THREE.DirectionalLight(0xffb060, 1.2)
    warm.position.set(4, 4, -4)
    s.add(warm)

    // sand
    const sandTex = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#d9c08a'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 7000; i++) {
        const v = 150 + Math.random() * 90
        g.fillStyle = `rgba(${v},${(v * 0.86) | 0},${(v * 0.62) | 0},${Math.random() * 0.5})`
        g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5)
      }
    })
    sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping
    sandTex.repeat.set(8, 4)
    const sandGeo = new THREE.PlaneGeometry(30, 14, 60, 30)
    sandGeo.rotateX(-Math.PI / 2)
    const p = sandGeo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      p.setY(i, Math.sin(x * 1.1 + z * 0.6) * 0.1 + Math.sin(x * 3.1) * 0.03 + Math.cos(z * 2.3) * 0.05)
    }
    sandGeo.computeVertexNormals()
    this.sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 })
    const sand = new THREE.Mesh(sandGeo, this.sandMat)
    sand.position.y = SAND - 0.15
    s.add(sand)

    // moving sunlight ripples on the sand (two layers that drift)
    const caus = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#000'
      g.fillRect(0, 0, w, h)
      const pts: [number, number][] = []
      for (let i = 0; i < 34; i++) pts.push([Math.random() * w, Math.random() * h])
      for (let y = 0; y < h; y += 2)
        for (let x = 0; x < w; x += 2) {
          let d1 = 1e9, d2 = 1e9
          for (const [px, py] of pts)
            for (const ox of [-w, 0, w])
              for (const oy of [-h, 0, h]) {
                const d = Math.hypot(x - px - ox, y - py - oy)
                if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d
              }
          const e = d2 - d1
          if (e < 3) {
            g.fillStyle = `rgba(255,255,255,${(1 - e / 3) * 0.7})`
            g.fillRect(x, y, 2, 2)
          }
        }
    }, false)
    caus.wrapS = caus.wrapT = THREE.RepeatWrapping
    caus.repeat.set(5, 2.5)
    const caus2 = caus.clone()
    caus2.repeat.set(3.7, 1.9)
    for (const [t, o] of [[caus, 0.35], [caus2, 0.25]] as [THREE.Texture, number][]) {
      const m = new THREE.Mesh(sandGeo, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }))
      m.position.y = SAND - 0.13
      s.add(m)
      this.animated.caustics.push(t)
    }

    // rocks
    const rockTex = tex(128, 128, (g, w, h) => {
      g.fillStyle = '#6b6f66'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 900; i++) {
        const v = 70 + Math.random() * 80
        g.fillStyle = `rgba(${v},${v},${v - 10},.5)`
        g.beginPath()
        g.arc(Math.random() * w, Math.random() * h, Math.random() * 3, 0, 7)
        g.fill()
      }
    })
    const rockM = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.95 })
    for (const [x, z, r] of [[-3.9, -1.2, 0.8], [3.3, -2.2, 1.1], [-2.7, 0.4, 0.45], [4.3, 0.6, 0.55], [0.8, -3.5, 0.7]]) {
      const geo = new THREE.IcosahedronGeometry(r, 2)
      const q = geo.attributes.position
      for (let i = 0; i < q.count; i++) {
        const k = 1 + (Math.sin(q.getX(i) * 5) + Math.cos(q.getY(i) * 4 + q.getZ(i) * 3)) * 0.08
        q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * 0.6, q.getZ(i) * k)
      }
      geo.computeVertexNormals()
      const m = new THREE.Mesh(geo, rockM)
      m.position.set(x, SAND - 0.05, z)
      s.add(m)
    }

    // seaweed
    const weedTex = tex(64, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, h, 0, 0)
      gr.addColorStop(0, '#1e5e2f')
      gr.addColorStop(1, '#7bd389')
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(w * 0.2, h)
      g.quadraticCurveTo(0, h * 0.4, w * 0.5, 0)
      g.quadraticCurveTo(w, h * 0.4, w * 0.8, h)
      g.fill()
      g.strokeStyle = 'rgba(20,60,30,.5)'
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(w / 2, h)
      g.lineTo(w / 2, 8)
      g.stroke()
    })
    const weedM = new THREE.MeshStandardMaterial({ map: weedTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6 })
    for (let i = 0; i < 14; i++) {
      const x = (i % 2 ? 1 : -1) * rand(3, 5.2) + (i > 11 ? rand(-2, 2) : 0), z = rand(-4, -0.5), h = rand(1.8, 4.2)
      const geo = new THREE.PlaneGeometry(0.45, h, 1, 12)
      geo.translate(0, h / 2, 0)
      const m = new THREE.Mesh(geo, weedM)
      m.position.set(x, SAND - 0.15, z)
      m.rotation.y = Math.random() * 3
      m.userData = { base: (geo.attributes.position.array as Float32Array).slice(), ph: Math.random() * 6 }
      s.add(m)
      this.animated.weeds.push(m)
    }

    // light shafts
    const shaftTex = tex(64, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0)
      gr.addColorStop(0, 'rgba(255,255,255,0)')
      gr.addColorStop(0.5, 'rgba(255,255,255,1)')
      gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, w, h)
      const v = g.createLinearGradient(0, 0, 0, h)
      v.addColorStop(0, 'rgba(0,0,0,0)')
      v.addColorStop(1, 'rgba(0,0,0,1)')
      g.globalCompositeOperation = 'destination-out'
      g.fillStyle = v
      g.fillRect(0, 0, w, h)
    })
    for (const [x, rz, o, wd] of [[-2, 0.22, 0.16, 1.4], [1.2, -0.15, 0.12, 0.9], [3, -0.3, 0.1, 1.2], [-0.4, 0.05, 0.08, 0.7]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, 11), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }))
      m.position.set(x, 2.5, -2.5)
      m.rotation.z = rz
      m.userData.o = o
      s.add(m)
      this.animated.shafts.push(m)
    }

    // floating specks + bubbles
    const N = 200, pp = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) pp.set([rand(-6, 6), rand(-2.5, 3.5), rand(-4, 4)], i * 3)
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3))
    this.animated.specks = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xe6fbff, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false }))
    s.add(this.animated.specks)
    const bubM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0, clearcoat: 1, metalness: 0.2 })
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(rand(0.04, 0.09), 10, 8), bubM)
      b.position.set(3.3 + rand(-0.15, 0.15), rand(-2.3, 3.7), -2.2)
      b.userData.sp = rand(0.6, 1.2)
      s.add(b)
      this.animated.bubbles.push(b)
    }
  }

  // ---------- fish
  /** Add / update / remove fish to match the list (cheap to call often). */
  setFish(list: Tank3DFish[]) {
    const keep = new Set(list.map((f) => f.id))
    for (const id of [...this.swimmers.keys()]) if (!keep.has(id)) this.removeFish(id)
    list.forEach((f, i) => {
      const sw = this.swimmers.get(f.id)
      if (sw) {
        sw.spec = f
        sw.group.scale.setScalar(FISH * f.scale)
        sw.labelEl.dataset.energy = f.energy.toFixed(2)
        return
      }
      this.addFish(f, i, list.length)
    })
  }

  private addFish(f: Tank3DFish, i: number, n: number) {
    const group = makeFish(f.design, f.id % 7)
    group.scale.setScalar(FISH * f.scale)
    const r = Math.abs(Math.sin(f.id * 12.9898) * 43758.5453) % 1
    const pos = new THREE.Vector3(-BOX.x + ((i + 0.5) / Math.max(1, n)) * 2 * BOX.x, BOX.yMin + 0.3 + r * (BOX.yMax - BOX.yMin - 0.6), BOX.zMin + ((r * 7) % 1) * (BOX.zMax - BOX.zMin))
    group.position.copy(pos)
    const yaw = r > 0.5 ? 0 : Math.PI
    group.rotation.y = yaw
    this.scene.add(group)
    const el = document.createElement('span')
    el.className = `whitespace-nowrap rounded-full px-1.5 text-[10px] font-bold leading-4 text-ink ${f.golden ? 'bg-[#FFD43B]' : 'bg-white/80'}`
    el.lang = 'ja'
    el.textContent = `${f.golden ? '✨' : ''}${f.word}`
    el.dataset.testid = `tank-fish-${f.id}`
    el.setAttribute('data-testid', `tank-fish-${f.id}`)
    el.dataset.energy = f.energy.toFixed(2)
    const label = new CSS2DObject(el)
    this.scene.add(label)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2
    this.scene.add(shadow)
    this.swimmers.set(f.id, { spec: f, group, label, labelEl: el, shadow, pos, target: pos.clone(), yaw, rest: 0, phase: r * 10 })
  }

  private removeFish(id: number) {
    const sw = this.swimmers.get(id)
    if (!sw) return
    this.scene.remove(sw.group, sw.label, sw.shadow)
    sw.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    sw.labelEl.remove()
    this.swimmers.delete(id)
  }

  /** Drop a handful of hiragana food from the top. */
  drop(seed: number) {
    if (this.still) return
    for (let i = 0; i < 7; i++) {
      const el = document.createElement('span')
      el.className = 'text-[13px] font-bold leading-none text-[#7A3E00] [text-shadow:0_1px_0_rgba(255,255,255,.9)]'
      el.lang = 'ja'
      el.setAttribute('data-testid', 'aq-food')
      el.textContent = KANA[Math.floor(Math.abs(Math.sin(seed * 7 + i * 13.1)) * KANA.length) % KANA.length]
      const obj = new CSS2DObject(el)
      const pos = new THREE.Vector3(-2.6 + (i / 6) * 5.2 + rand(-0.3, 0.3), BOX.yMax + 0.6 + rand(0, 0.8), rand(-1, 1))
      obj.position.copy(pos)
      this.scene.add(obj)
      this.food.push({ obj, el, pos, landed: 0 })
    }
  }

  private removeFood(f: Food) {
    this.scene.remove(f.obj)
    f.el.remove()
    this.food = this.food.filter((x) => x !== f)
  }

  // ---------- every frame
  private step(dt: number) {
    const t = (this.time += dt)
    // food sinks, then lies on the sand for a few seconds
    for (const f of [...this.food]) {
      if (f.pos.y > SAND + 0.1) f.pos.y -= 0.42 * dt
      else f.landed += dt
      f.pos.x += Math.sin(t * 2 + f.pos.z * 3) * 0.05 * dt
      f.obj.position.copy(f.pos)
      f.el.style.opacity = String(Math.max(0, 1 - Math.max(0, f.landed - 4) / 2))
      if (f.landed > 6) this.removeFood(f)
    }

    for (const sw of this.swimmers.values()) {
      const e = sw.spec.energy
      let speed = 0.35 + e * 1.65 // units per second
      // hunt the nearest food that is already in the water
      let best: Food | null = null, bd = Infinity
      for (const f of this.food) {
        if (f.pos.y > BOX.yMax + 0.2) continue
        const d = f.pos.distanceTo(sw.pos)
        if (d < bd) { bd = d; best = f }
      }
      if (best) {
        sw.target.copy(best.pos)
        sw.target.y = Math.max(BOX.yMin - 0.4, best.pos.y)
        speed *= 1.9
        if (bd < 0.6 * FISH * sw.spec.scale + 0.15) this.removeFood(best)
      } else if (sw.pos.distanceTo(sw.target) < 0.25) {
        sw.rest -= dt
        if (sw.rest <= 0) {
          sw.target.set(rand(-BOX.x, BOX.x), rand(BOX.yMin, BOX.yMax), rand(BOX.zMin, BOX.zMax))
          sw.rest = (1 - e) * 2.5 * Math.random()
        }
      }
      const d = sw.target.clone().sub(sw.pos)
      const dist = d.length()
      if (dist > 0.02) {
        // turn smoothly toward where it is going, then swim forward
        const want = Math.atan2(-d.z, d.x)
        let diff = want - sw.yaw
        diff = Math.atan2(Math.sin(diff), Math.cos(diff))
        sw.yaw += diff * Math.min(1, dt * (2 + e * 4))
        const move = Math.min(dist, speed * dt) * (0.35 + 0.65 * Math.max(0, Math.cos(diff)))
        sw.pos.addScaledVector(d.normalize(), move)
      }
      sw.group.position.set(sw.pos.x, sw.pos.y + Math.sin(t * 1.1 + sw.phase) * 0.05, sw.pos.z)
      sw.group.rotation.set(0, sw.yaw, Math.sin(t * 1.1 + sw.phase + 1) * 0.04 + Math.max(-0.35, Math.min(0.35, (sw.target.y - sw.pos.y) * 0.25)))
      animateFish(sw.group, t, sw.phase, best ? 1 : e)
      sw.label.position.set(sw.pos.x, sw.pos.y - 0.4 * FISH * sw.spec.scale - 0.15, sw.pos.z)
      sw.shadow.position.set(sw.pos.x, SAND - 0.08, sw.pos.z)
      sw.shadow.scale.setScalar(sw.spec.scale * FISH * (1 - (sw.pos.y - SAND) / 9))
    }

    // water life
    for (const w of this.animated.weeds) {
      const pa = (w.geometry as THREE.BufferGeometry).attributes.position, b = w.userData.base as Float32Array
      for (let i = 0; i < pa.count; i++) pa.setX(i, b[i * 3] + Math.sin(t * 1.3 + w.userData.ph + b[i * 3 + 1] * 0.8) * 0.07 * b[i * 3 + 1])
      pa.needsUpdate = true
    }
    this.animated.caustics[0]?.offset.set(t * 0.02, t * 0.013)
    this.animated.caustics[1]?.offset.set(-t * 0.015, t * 0.02)
    this.animated.shafts.forEach((m, i) => ((m.material as THREE.MeshBasicMaterial).opacity = m.userData.o * (0.75 + 0.25 * Math.sin(t * 0.7 + i * 2))))
    const sp = this.animated.specks?.geometry.attributes.position
    if (sp) {
      for (let i = 0; i < sp.count; i++) {
        const y = sp.getY(i) + 0.12 * dt
        sp.setY(i, y > 3.5 ? -2.5 : y)
      }
      sp.needsUpdate = true
    }
    for (const b of this.animated.bubbles) {
      b.position.y += b.userData.sp * dt
      b.position.x += Math.sin(t * 3 + b.position.y * 4) * 0.1 * dt
      if (b.position.y > 4) b.position.y = -2.3
    }
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    if (!this.visible) return
    if (!this.still) this.step(dt)
    else if (this.time === 0) this.step(0.0001)
    this.renderer.render(this.scene, this.camera)
    this.labels.render(this.scene, this.camera)
  }

  /**
   * Decorations (migration 0040): a background picture and a sand colour.
   * bg = { top, mid, bottom, fog, key } or null for the normal water; sand = '#rrggbb' or null.
   */
  setTheme(bg: { top: string; mid: string; bottom: string; fog: number; key: string } | null, sand: string | null) {
    const id = `${bg?.key ?? ''}|${sand ?? ''}`
    if (id === this.theme) return
    this.theme = id
    const s = this.scene
    const old = s.background as THREE.Texture | null
    s.background = tex(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h)
      gr.addColorStop(0, bg?.top ?? '#7fd3e0')
      gr.addColorStop(0.35, bg?.mid ?? '#1f9bb3')
      gr.addColorStop(1, bg?.bottom ?? '#073f52')
      g.fillStyle = gr
      g.fillRect(0, 0, w, h)
      if (bg?.key === 'bg_fuji') {
        // a far mountain with snow, seen through the water
        g.globalAlpha = 0.55
        g.fillStyle = '#3d6f99'
        g.beginPath(); g.moveTo(w * 0.12, h * 0.78); g.lineTo(w * 0.44, h * 0.26); g.lineTo(w * 0.56, h * 0.26); g.lineTo(w * 0.88, h * 0.78); g.fill()
        g.fillStyle = '#f8f9fa'
        g.beginPath(); g.moveTo(w * 0.36, h * 0.39); g.lineTo(w * 0.44, h * 0.26); g.lineTo(w * 0.56, h * 0.26); g.lineTo(w * 0.64, h * 0.39)
        g.lineTo(w * 0.57, h * 0.35); g.lineTo(w * 0.5, h * 0.4); g.lineTo(w * 0.43, h * 0.35); g.fill()
        g.globalAlpha = 1
      } else if (bg?.key === 'bg_festival') {
        // fireworks and a line of paper lanterns
        const fw = [[0.2, 0.2, '#ff8787'], [0.55, 0.12, '#ffd43b'], [0.82, 0.24, '#74c0fc']] as const
        for (const [x, y, c] of fw) {
          g.strokeStyle = c; g.globalAlpha = 0.7; g.lineWidth = 2
          for (let a = 0; a < 12; a++) {
            const an = (a / 12) * Math.PI * 2
            g.beginPath(); g.moveTo(w * x + Math.cos(an) * 6, h * y + Math.sin(an) * 6)
            g.lineTo(w * x + Math.cos(an) * 22, h * y + Math.sin(an) * 22); g.stroke()
          }
        }
        g.globalAlpha = 0.85
        g.strokeStyle = '#2b2b2b'; g.lineWidth = 1
        g.beginPath(); g.moveTo(0, h * 0.42); g.quadraticCurveTo(w / 2, h * 0.52, w, h * 0.42); g.stroke()
        for (let i = 1; i < 10; i++) {
          const x = (i / 10) * w, y = h * 0.42 + Math.sin((i / 10) * Math.PI) * h * 0.1
          g.fillStyle = i % 2 ? '#ff6b6b' : '#ffa94d'
          g.beginPath(); g.ellipse(x, y + 8, 6, 8, 0, 0, Math.PI * 2); g.fill()
        }
        g.globalAlpha = 1
      } else if (bg?.key === 'bg_deep') {
        for (let i = 0; i < 60; i++) {
          g.fillStyle = `rgba(180,220,255,${Math.random() * 0.35})`
          g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5)
        }
      }
    })
    old?.dispose()
    if (s.fog) (s.fog as THREE.Fog).color.setHex(bg?.fog ?? 0x0f6f86)
    if (this.sandMat) {
      const m = this.sandMat.map
      this.sandMat.map = tex(256, 256, (g, w, h) => {
        g.fillStyle = sand ?? '#d9c08a'
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 7000; i++) {
          const v = Math.random() * 60 - 30
          g.fillStyle = v > 0 ? `rgba(255,255,255,${Math.random() * 0.25})` : `rgba(0,0,0,${Math.random() * 0.2})`
          g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5)
        }
      })
      this.sandMat.map.wrapS = this.sandMat.map.wrapT = THREE.RepeatWrapping
      this.sandMat.map.repeat.set(8, 4)
      this.sandMat.needsUpdate = true
      m?.dispose()
    }
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.io.disconnect()
    for (const id of [...this.swimmers.keys()]) this.removeFish(id)
    for (const f of [...this.food]) this.removeFood(f)
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      mesh.geometry?.dispose()
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
    this.labels.domElement.remove()
  }
}

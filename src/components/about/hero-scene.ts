/**
 * The 3D scene at the top of the About page (three.js, loaded only there):
 * Mt Fuji at dawn, a vermilion torii standing in a calm lake, sakura petals
 * falling, and kana / kanji drifting up like lanterns. The sky is the CSS
 * gradient behind the transparent canvas. The camera sways gently and
 * follows the pointer and the page scroll a little.
 */
import * as THREE from 'three'

const KANA = ['あ', 'ア', '学', '善', 'か', 'カ', '日', '本', '語', 'の', 'さ', '字', '漢', 'ひ', 'ら', 'が', 'な', '夢', '友', '山']

interface Petal { x: number; y: number; z: number; vy: number; sway: number; phase: number; rx: number; ry: number; spin: number; s: number }

export interface HeroSceneOptions {
  /** fewer petals and no motion (prefers-reduced-motion) */
  still?: boolean
}

export class HeroScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private clock = new THREE.Clock()
  private raf = 0
  private running = false
  private disposed = false
  private petals: THREE.InstancedMesh
  private petalData: Petal[] = []
  private torii!: THREE.Group
  private fuji!: THREE.Mesh
  private toriiRefl!: THREE.Group
  private portrait = false
  private glyphs: { sprite: THREE.Sprite; vy: number; phase: number; base: number }[] = []
  private water: THREE.Mesh
  private sunGlow!: THREE.Sprite
  private pointer = { x: 0, y: 0 }
  private target = { x: 0, y: 0 }
  private scroll = 0
  private ro: ResizeObserver
  private textures: THREE.Texture[] = []
  private still: boolean

  constructor(private host: HTMLElement, opts: HeroSceneOptions = {}) {
    this.still = !!opts.still
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    this.renderer.domElement.dataset.testid = 'about-hero-canvas'
    this.renderer.domElement.style.display = 'block'
    host.appendChild(this.renderer.domElement)

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200)
    this.camera.position.set(0, 2.2, 14)

    // light: soft sky + warm low sun from the right
    this.scene.add(new THREE.HemisphereLight(0xfff1e6, 0x4a6c9b, 1.6))
    const sun = new THREE.DirectionalLight(0xffd6a8, 2.2)
    sun.position.set(8, 6, 4)
    this.scene.add(sun)
    this.scene.fog = new THREE.Fog(0xf3d3dc, 45, 120)

    this.buildSun()
    this.buildMountains()
    this.water = this.buildWater()
    this.buildTorii()
    this.petals = this.buildPetals(this.still ? 60 : 170)
    this.buildGlyphs(this.still ? 8 : 16)

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    window.addEventListener('pointermove', this.onPointer, { passive: true })
    window.addEventListener('scroll', this.onScroll, { passive: true })
    this.onScroll()
    if (this.still) this.renderOnce()
  }

  // ---------- building the scene
  private buildSun() {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128)
    grad.addColorStop(0, 'rgba(255,248,235,1)')
    grad.addColorStop(0.25, 'rgba(255,214,170,0.9)')
    grad.addColorStop(0.6, 'rgba(255,170,150,0.25)')
    grad.addColorStop(1, 'rgba(255,160,150,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 256, 256)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    this.textures.push(tex)
    this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }))
    this.sunGlow.scale.set(16, 16, 1)
    this.sunGlow.position.set(5.5, 7.5, -40)
    this.scene.add(this.sunGlow)
  }

  private buildMountains() {
    // Fuji: a lathe with concave sides and a flat top, snow on the upper part (vertex colours)
    const prof: THREE.Vector2[] = []
    const H = 9
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      const r = 0.7 + 13 * Math.pow(1 - t, 1.9)
      prof.push(new THREE.Vector2(r, t * H))
    }
    prof.push(new THREE.Vector2(0, H))
    const geo = new THREE.LatheGeometry(prof, 64)
    const pos = geo.attributes.position
    const colors: number[] = []
    const rock = new THREE.Color(0x5b6fa3)
    const rockLow = new THREE.Color(0x7d8fbf)
    const snow = new THREE.Color(0xfdfcff)
    const tmp = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      const x = pos.getX(i), z = pos.getZ(i)
      // jagged snow line: higher on some ridges
      const ang = Math.atan2(z, x)
      const line = H * 0.62 + Math.sin(ang * 9) * 0.45 + Math.sin(ang * 23) * 0.2
      if (y > line) tmp.copy(snow)
      else tmp.copy(rockLow).lerp(rock, Math.min(1, y / (H * 0.6)))
      colors.push(tmp.r, tmp.g, tmp.b)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const fuji = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: false }))
    fuji.position.set(-2, -1.2, -30)
    this.scene.add(fuji)
    this.fuji = fuji

    // nearer soft hills in two blues
    const hill = (x: number, z: number, r: number, h: number, color: number) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 1 }))
      m.scale.set(r, h, r * 0.6)
      m.position.set(x, -1.2, z)
      this.scene.add(m)
    }
    hill(-16, -24, 10, 2.6, 0x6f86b8)
    hill(15, -22, 11, 2.2, 0x6f86b8)
    hill(-9, -16, 7, 1.4, 0x557099)
    hill(10, -15, 6, 1.2, 0x557099)
  }

  private buildWater() {
    const geo = new THREE.PlaneGeometry(120, 60, 60, 30)
    geo.rotateX(-Math.PI / 2)
    const mat = new THREE.MeshStandardMaterial({ color: 0x8fb4e0, roughness: 0.25, metalness: 0.35, transparent: true, opacity: 0.92 })
    const water = new THREE.Mesh(geo, mat)
    water.position.set(0, -1.2, -10)
    this.scene.add(water)
    return water
  }

  private buildTorii() {
    const red = new THREE.MeshStandardMaterial({ color: 0xe0452b, roughness: 0.55 })
    const black = new THREE.MeshStandardMaterial({ color: 0x1d1d24, roughness: 0.6 })
    const g = new THREE.Group()
    const pillar = (x: number) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 5.2, 20), red)
      p.position.set(x, 1.4, 0)
      g.add(p)
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 20), black)
      foot.position.set(x, -1.0, 0)
      g.add(foot)
    }
    pillar(-1.7)
    pillar(1.7)
    // nuki (lower beam)
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 0.24), red)
    nuki.position.y = 2.95
    g.add(nuki)
    // gakuzuka (small post) between the beams
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 0.22), red)
    post.position.y = 3.45
    g.add(post)
    // kasagi (top beam) with upturned ends: a bent box
    const top = new THREE.BoxGeometry(5.8, 0.34, 0.42, 24, 1, 1)
    const tp = top.attributes.position
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i)
      tp.setY(i, tp.getY(i) + Math.pow(Math.abs(x) / 2.9, 2.6) * 0.42)
    }
    top.computeVertexNormals()
    const kasagi = new THREE.Mesh(top, red)
    kasagi.position.y = 3.95
    g.add(kasagi)
    const cap = new THREE.BoxGeometry(6.1, 0.16, 0.5, 24, 1, 1)
    const cp = cap.attributes.position
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i)
      cp.setY(i, cp.getY(i) + Math.pow(Math.abs(x) / 3.05, 2.6) * 0.46)
    }
    cap.computeVertexNormals()
    const capM = new THREE.Mesh(cap, black)
    capM.position.y = 4.2
    g.add(capM)
    g.position.set(4.2, 0, -5)
    g.rotation.y = -0.35
    g.scale.setScalar(0.95)
    this.scene.add(g)
    this.torii = g
    // its reflection: a flipped, faded copy under the water line
    const refl = g.clone()
    refl.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) m.material = new THREE.MeshBasicMaterial({ color: (m.material as THREE.MeshStandardMaterial).color, transparent: true, opacity: 0.28, depthWrite: false })
    })
    refl.scale.y = -0.95
    refl.position.y = -2.4
    this.scene.add(refl)
    this.toriiRefl = refl
  }

  private buildPetals(n: number) {
    // a petal: rounded with a small notch at the tip
    const s = new THREE.Shape()
    s.moveTo(0, -0.5)
    s.bezierCurveTo(0.45, -0.3, 0.5, 0.25, 0.12, 0.5)
    s.lineTo(0, 0.38)
    s.lineTo(-0.12, 0.5)
    s.bezierCurveTo(-0.5, 0.25, -0.45, -0.3, 0, -0.5)
    const geo = new THREE.ShapeGeometry(s, 6)
    // unlit, so a petal never turns dark when its back faces the light
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.92, fog: false })
    const mesh = new THREE.InstancedMesh(geo, mat, n)
    const shades = [0xffc4d2, 0xffb0c4, 0xff9eb8, 0xffd6e0]
    for (let i = 0; i < n; i++) {
      mesh.setColorAt(i, new THREE.Color(shades[i % shades.length]))
      this.petalData.push({
        x: (Math.random() - 0.5) * 26,
        y: Math.random() * 14 - 2,
        z: -Math.random() * 16 + 6,
        vy: 0.5 + Math.random() * 0.7,
        sway: 0.4 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        spin: 0.6 + Math.random() * 1.6,
        s: 0.12 + Math.random() * 0.1,
      })
    }
    mesh.frustumCulled = false
    this.scene.add(mesh)
    return mesh
  }

  private buildGlyphs(n: number) {
    for (let i = 0; i < n; i++) {
      const ch = KANA[i % KANA.length]
      const c = document.createElement('canvas')
      c.width = c.height = 128
      const g = c.getContext('2d')!
      g.font = '700 92px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Sans JP",serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.shadowColor = 'rgba(255,190,170,0.9)'
      g.shadowBlur = 18
      g.fillStyle = 'rgba(255,255,255,0.95)'
      g.fillText(ch, 64, 70)
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      this.textures.push(tex)
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.0, depthWrite: false }))
      const size = 0.7 + Math.random() * 0.7
      sp.scale.set(size, size, 1)
      const base = (Math.random() - 0.5) * 22
      sp.position.set(base, Math.random() * 10 - 1, -4 - Math.random() * 14)
      this.scene.add(sp)
      this.glyphs.push({ sprite: sp, vy: 0.25 + Math.random() * 0.3, phase: Math.random() * Math.PI * 2, base })
    }
  }

  // ---------- running
  start() {
    if (this.running || this.disposed || this.still) return
    this.running = true
    this.clock.getDelta()
    const loop = () => {
      if (!this.running) return
      this.raf = requestAnimationFrame(loop)
      this.tick(Math.min(this.clock.getDelta(), 0.05))
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
  }

  private m4 = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler()
  private v = new THREE.Vector3()
  private sc = new THREE.Vector3()

  private tick(dt: number) {
    const t = this.clock.elapsedTime
    // petals fall, sway and tumble; back to the top when they reach the water
    this.petalData.forEach((p, i) => {
      p.y -= p.vy * dt
      p.x += Math.sin(t * p.sway + p.phase) * 0.6 * dt + 0.25 * dt
      p.rx += p.spin * dt
      p.ry += p.spin * 0.7 * dt
      if (p.y < -1.3 || p.x > 14) {
        p.y = 10 + Math.random() * 4
        p.x = (Math.random() - 0.5) * 26
      }
      this.setPetal(i, p)
    })
    this.petals.instanceMatrix.needsUpdate = true
    // glyphs rise slowly and fade in / out
    for (const g of this.glyphs) {
      const s = g.sprite
      s.position.y += g.vy * dt
      s.position.x = g.base + Math.sin(t * 0.4 + g.phase) * 0.5
      if (s.position.y > 10) {
        s.position.y = -1
        g.base = (Math.random() - 0.5) * 22
      }
      const y = s.position.y
      ;(s.material as THREE.SpriteMaterial).opacity = Math.max(0, Math.min(1, (y + 1) / 2.5, (10 - y) / 3)) * 0.75
    }
    // a slow shimmer on the lake
    const wp = (this.water.geometry as THREE.BufferGeometry).attributes.position
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i), z = wp.getZ(i)
      wp.setY(i, Math.sin(x * 0.6 + t * 0.8) * 0.05 + Math.cos(z * 0.9 + t * 0.6) * 0.05)
    }
    wp.needsUpdate = true
    ;(this.water.geometry as THREE.BufferGeometry).computeVertexNormals()
    this.sunGlow.material.opacity = 0.9 + Math.sin(t * 0.5) * 0.1
    this.moveCamera(t)
    this.renderer.render(this.scene, this.camera)
  }

  private setPetal(i: number, p: Petal) {
    this.e.set(p.rx, p.ry, 0)
    this.q.setFromEuler(this.e)
    this.v.set(p.x, p.y, p.z)
    this.sc.setScalar(p.s)
    this.m4.compose(this.v, this.q, this.sc)
    this.petals.setMatrixAt(i, this.m4)
  }

  private moveCamera(t: number) {
    this.target.x += (this.pointer.x - this.target.x) * 0.04
    this.target.y += (this.pointer.y - this.target.y) * 0.04
    const sway = this.still ? 0 : Math.sin(t * 0.15) * 0.4
    this.camera.position.x = sway + this.target.x * 0.9
    this.camera.position.y = 2.2 + this.target.y * 0.4 + this.scroll * 1.6
    // phones: look further down, so the horizon (Fuji, torii) sits in the top part above the headline
    this.camera.lookAt(this.portrait ? 1 : 0, (this.portrait ? -4.5 : 2.4) - this.scroll * 0.6, -20)
  }

  private renderOnce() {
    this.petalData.forEach((p, i) => this.setPetal(i, p))
    this.petals.instanceMatrix.needsUpdate = true
    for (const g of this.glyphs) (g.sprite.material as THREE.SpriteMaterial).opacity = 0.55
    this.moveCamera(0)
    this.renderer.render(this.scene, this.camera)
  }

  private onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return // on phones the scene follows the scroll only
    this.pointer.x = (e.clientX / window.innerWidth - 0.5) * 2
    this.pointer.y = -(e.clientY / window.innerHeight - 0.5) * 2
  }

  private onScroll = () => {
    const h = this.host.clientHeight || 1
    this.scroll = Math.max(0, Math.min(1, window.scrollY / h))
    if (this.still) this.renderOnce()
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.camera.aspect = w / h
    // narrow phones: step back so Fuji and the torii both fit, and a slightly smaller torii
    this.portrait = w < h
    this.camera.fov = this.portrait ? 62 : 42
    const s = this.portrait ? 0.8 : 0.95
    this.torii.scale.setScalar(s)
    this.toriiRefl.scale.set(s, -s, s)
    // wide screens: the headline is on the left, so Fuji and the torii stand on the right
    const wide = w / h > 1.25
    this.torii.position.x = this.toriiRefl.position.x = this.portrait ? 3.6 : wide ? 7.6 : 4.2
    this.fuji.position.x = this.portrait ? -2 : wide ? 9 : 2
    this.camera.updateProjectionMatrix()
    if (this.still || !this.running) this.renderOnce()
  }

  dispose() {
    this.disposed = true
    this.stop()
    this.ro.disconnect()
    window.removeEventListener('pointermove', this.onPointer)
    window.removeEventListener('scroll', this.onScroll)
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    this.textures.forEach((t) => t.dispose())
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}

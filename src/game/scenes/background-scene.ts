// Sky, sun, far mountains, hills and clouds behind the world. Its own camera
// (no zoom); it reads the world camera every frame to move each layer at a
// different speed (parallax), horizontally and vertically.
// 🎨 A theme (src/game/themes.ts) recolours all of this and adds its own
// weather (petals, rain, fireworks, aurora …). Underground the theme fades
// away and the dark cave colour shows, as before.

import Phaser from 'phaser'
import { dprOf, uiCamera, view } from '../view'
import { BASE_ROW, TILE } from '../constants'
import { THEMES, type Theme, type ThemeFx } from '../themes'

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter

export class BackgroundScene extends Phaser.Scene {
  private mountains!: Phaser.GameObjects.TileSprite
  private hills!: Phaser.GameObjects.TileSprite
  private forest!: Phaser.GameObjects.TileSprite
  private balloon!: Phaser.GameObjects.Image
  private balloonX = 0
  private clouds: { img: Phaser.GameObjects.Image; speed: number; depthF: number; baseY: number; wx: number }[] = []
  private sun!: Phaser.GameObjects.Arc
  private halo!: Phaser.GameObjects.Image
  private sky = new Phaser.Display.Color(143, 211, 255)
  private target = new Phaser.Display.Color(143, 211, 255)
  /** theme layers */
  private grad!: Phaser.GameObjects.Graphics
  private stars: { dot: Phaser.GameObjects.Arc; phase: number; fx: number; fy: number }[] = []
  private extras!: Phaser.GameObjects.Container
  private fog!: Phaser.GameObjects.Graphics
  private bow!: Phaser.GameObjects.Graphics
  private aurora: Phaser.GameObjects.Image[] = []
  private emitters: Emitter[] = []
  private spawnRect = new Phaser.Geom.Rectangle(0, 0, 1, 1)
  private nextBurst = 0
  private nextFlash = 0
  /** the theme in use (index into THEMES) */
  themeIndex = 0
  private theme: Theme = THEMES[0]
  private under = false
  private gradAlpha = 0

  constructor() {
    super('bg')
  }

  create() {
    uiCamera(this)
    const { width, height } = view(this)
    this.grad = this.add.graphics()
    for (let i = 0; i < 150; i++) {
      const dot = this.add.circle(0, 0, i % 7 === 0 ? 2 : 1.2, 0xffffff).setVisible(false)
      this.stars.push({ dot, phase: Math.random() * 6.3, fx: Math.random(), fy: Math.random() * 0.62 })
    }
    this.halo = this.add.image(0, 0, 'dust').setScale(14).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD)
    this.sun = this.add.circle(width * 0.8, height * 0.18, 46, 0xfff3bf).setAlpha(0.9)
    this.bow = this.add.graphics().setVisible(false)
    this.aurora = [0x63e6be, 0x38d9a9, 0x9775fa].map((c, i) =>
      this.add.image(0, 0, 'dust').setTint(c).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setData('i', i),
    )
    this.mountains = this.add.tileSprite(0, 0, width, 360, 'bg-mountains').setOrigin(0, 1)
    this.balloon = this.add.image(0, 0, 'balloon').setScale(0.8)
    this.balloonX = width * 0.35
    this.forest = this.add.tileSprite(0, 0, width, 240, 'bg-forest').setOrigin(0, 1).setAlpha(0.95)
    this.hills = this.add.tileSprite(0, 0, width, 260, 'bg-hills').setOrigin(0, 1)
    for (let i = 0; i < 9; i++) {
      const depthF = 0.05 + (i % 3) * 0.05
      const wx = Math.random() * width * 1.5
      const img = this.add
        .image(wx, 0, 'cloud')
        .setScale(0.6 + (i % 3) * 0.3)
        .setAlpha(0.85)
      this.clouds.push({ img, speed: 4 + (i % 4) * 3, depthF, baseY: 40 + ((i * 53) % 220), wx })
    }
    this.fog = this.add.graphics().setVisible(false)
    this.extras = this.add.container(0, 0)
    this.makeFxTextures()
    this.scale.on('resize', this.layout, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this))
    this.layout()
    this.setTheme(this.themeIndex)
  }

  private makeFxTextures() {
    if (!this.textures.exists('bg-drop')) {
      const t = this.textures.createCanvas('bg-drop', 3, 18)
      if (t) {
        const ctx = t.getContext()
        const g = ctx.createLinearGradient(0, 0, 0, 18)
        g.addColorStop(0, 'rgba(255,255,255,0)')
        g.addColorStop(1, 'rgba(230,240,255,0.9)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 3, 18)
        t.refresh()
      }
    }
    if (!this.textures.exists('bg-bubble')) {
      const t = this.textures.createCanvas('bg-bubble', 18, 18)
      if (t) {
        const ctx = t.getContext()
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(9, 9, 7, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = 'rgba(255,255,255,0.6)'
        ctx.fillRect(5, 5, 3, 3)
        t.refresh()
      }
    }
  }

  private layout() {
    const { width, height } = view(this)
    this.mountains.setSize(width, 360)
    this.hills.setSize(width, 260)
    this.forest.setSize(width, 240)
    this.drawGradient()
    this.drawRainbow()
    for (const s of this.stars) s.dot.setPosition(s.fx * width, s.fy * height)
    for (const a of this.aurora) a.setScale((width / 10) * 0.9, 9 + a.getData('i') * 3)
    // weather spawns across the new screen size
    if (this.emitters.length) {
      this.startFx(this.theme.fx)
      this.applyUnder()
    }
  }

  private drawGradient() {
    const { width, height } = view(this)
    const t = this.theme
    this.grad.clear()
    this.grad.fillGradientStyle(t.top, t.top, t.bottom, t.bottom, 1)
    this.grad.fillRect(0, 0, width, height)
  }

  private drawRainbow() {
    const { width, height } = view(this)
    this.bow.clear()
    const cols = [0xff6b6b, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0x748ffc, 0xb197fc]
    const r0 = Math.max(width, height) * 0.42
    cols.forEach((c, i) => {
      this.bow.lineStyle(10, c, 0.45)
      this.bow.beginPath()
      this.bow.arc(width * 0.35, height * 0.85, r0 - i * 10, Math.PI, Math.PI * 2)
      this.bow.strokePath()
    })
  }

  /** Pick one of the 50 themes (the world does this from the map's seed). */
  setTheme(index: number) {
    this.themeIndex = ((index % THEMES.length) + THEMES.length) % THEMES.length
    const t = (this.theme = THEMES[this.themeIndex])
    if (!this.grad) return // not created yet: create() applies it
    this.drawGradient()
    this.mountains.setTint(t.mt)
    this.forest.setTint(t.fo)
    this.hills.setTint(t.hi)
    this.balloon.setTint(t.mt === 0xffffff ? 0xffffff : t.cl)
    this.balloon.setVisible(!t.stars)
    for (const c of this.clouds) c.img.setTint(t.cl).setAlpha(t.ca ?? 0.85)
    this.sun.setVisible(t.sun !== 0).setFillStyle(t.sun || 0xfff3bf).setRadius(t.moon ? 34 : 46)
    this.halo.setTint(t.sun || 0xffffff).setAlpha(t.moon ? 0.25 : 0)
    this.bow.setVisible(t.fx === 'rainbow')
    this.fog.setVisible(t.fx === 'mist' || t.fx === 'storm' || t.fx === 'blizzard')
    this.startFx(t.fx)
    this.applyUnder()
  }

  /** Called by the world scene: sky colour for the zone (darker underground). */
  setSky(color: number, under = false) {
    this.target = Phaser.Display.Color.ValueToColor(color)
    if (under !== this.under) {
      this.under = under
      this.applyUnder()
    }
  }

  /** Underground the theme's sky and weather go away. */
  private applyUnder() {
    const off = this.under
    for (const e of this.emitters) off ? e.stop() : e.start()
    for (const s of this.stars) s.dot.setVisible(!off && this.stars.indexOf(s) < (this.theme.stars ?? 0))
    this.extras.setVisible(!off)
  }

  private startFx(fx: ThemeFx) {
    for (const e of this.emitters) e.destroy()
    this.emitters = []
    this.extras.removeAll(true)
    for (const a of this.aurora) {
      this.tweens.killTweensOf(a)
      a.setAlpha(0)
    }
    const { width, height } = view(this)
    const top = new Phaser.Geom.Rectangle(-60, -30, width + 160, 10)
    const bottom = new Phaser.Geom.Rectangle(0, height * 0.75, width, height * 0.25)
    const field = new Phaser.Geom.Rectangle(0, 0, width, height * 0.7)
    this.spawnRect = top
    const add = (key: string, rect: Phaser.Geom.Rectangle, cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig) => {
      const e = this.add.particles(0, 0, key, { ...cfg, emitZone: { type: 'random', source: rect as unknown as Phaser.Types.GameObjects.Particles.RandomZoneSource } })
      this.extras.add(e)
      this.emitters.push(e)
      return e
    }
    switch (fx) {
      case 'petals':
        add('petal', top, { speedY: { min: 40, max: 90 }, speedX: { min: -50, max: 10 }, lifespan: 12000, rotate: { start: 0, end: 360 }, frequency: 160, scale: { min: 1.2, max: 1.8 } })
        break
      case 'leaves':
        add('leaf', top, { speedY: { min: 50, max: 100 }, speedX: { min: -70, max: 0 }, lifespan: 11000, rotate: { start: 0, end: 540 }, frequency: 220, scale: { min: 1.2, max: 1.6 }, tint: [0xe03131, 0xf76707, 0xfab005] })
        break
      case 'ginkgo':
        add('leaf', top, { speedY: { min: 40, max: 90 }, speedX: { min: -50, max: 10 }, lifespan: 12000, rotate: { start: 0, end: 540 }, frequency: 200, scale: { min: 1.2, max: 1.6 }, tint: [0xffd43b, 0xfcc419, 0xffe066] })
        break
      case 'snow':
        add('dust', top, { speedY: { min: 40, max: 100 }, speedX: { min: -30, max: 30 }, lifespan: 14000, scale: { min: 0.3, max: 0.7 }, frequency: 45, alpha: 0.95 })
        break
      case 'blizzard':
        add('dust', new Phaser.Geom.Rectangle(width, -40, 40, height), { speedY: { min: 60, max: 140 }, speedX: { min: -420, max: -240 }, lifespan: 5000, scale: { min: 0.3, max: 0.8 }, frequency: 10, alpha: 0.9 })
        break
      case 'rain':
      case 'storm':
        add('bg-drop', top, { speedY: { min: 750, max: 950 }, speedX: { min: -140, max: -100 }, rotate: 8, lifespan: 1600, frequency: fx === 'storm' ? 6 : 14, alpha: 0.7, scale: { min: 0.8, max: 1.3 } })
        break
      case 'fireflies':
        add('dust', bottom, { speedX: { min: -14, max: 14 }, speedY: { min: -18, max: 6 }, lifespan: 5000, frequency: 220, scale: { min: 0.5, max: 1.1 }, alpha: { start: 1, end: 0 }, tint: [0xd8f5a2, 0xffec99], blendMode: 'ADD' })
        break
      case 'lanterns':
        add('dust', new Phaser.Geom.Rectangle(0, height, width, 20), { speedY: { min: -40, max: -18 }, speedX: { min: -8, max: 8 }, lifespan: 26000, frequency: 700, scale: { min: 1.6, max: 2.6 }, alpha: 0.95, tint: [0xff922b, 0xffa94d, 0xff6b6b], blendMode: 'ADD' })
        break
      case 'fireworks': {
        const e = add('spark', field, { speed: { min: 90, max: 260 }, lifespan: 1300, gravityY: 110, scale: { start: 1.3, end: 0 }, emitting: false, blendMode: 'ADD' })
        e.stop()
        break
      }
      case 'embers':
        add('spark', bottom, { speedY: { min: -140, max: -60 }, speedX: { min: -30, max: 30 }, lifespan: 5000, frequency: 90, scale: { start: 1, end: 0 }, tint: [0xff6b6b, 0xff922b, 0xffd43b], blendMode: 'ADD' })
        break
      case 'bubbles':
        add('bg-bubble', new Phaser.Geom.Rectangle(0, height, width, 20), { speedY: { min: -90, max: -40 }, speedX: { min: -12, max: 12 }, lifespan: 12000, frequency: 260, scale: { min: 0.6, max: 1.4 }, alpha: 0.8 })
        break
      case 'sparkle':
        add('spark', field, { speed: { min: 0, max: 10 }, lifespan: 1400, frequency: 140, scale: { start: 0, end: 1.2 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD' })
        break
      case 'wisps':
        add('dust', bottom, { speedX: { min: -30, max: 30 }, speedY: { min: -26, max: -8 }, lifespan: 7000, frequency: 600, scale: { min: 1.2, max: 2.2 }, alpha: { start: 0.7, end: 0 }, tint: [0xb2f2bb, 0xd0bfff], blendMode: 'ADD' })
        break
      case 'sand':
        add('dust', new Phaser.Geom.Rectangle(-40, height * 0.35, 20, height * 0.6), { speedX: { min: 200, max: 340 }, speedY: { min: -20, max: 20 }, lifespan: 6000, frequency: 40, scale: { min: 0.2, max: 0.45 }, alpha: 0.7, tint: 0xffd8a8 })
        break
      case 'aurora':
        this.aurora.forEach((a, i) => {
          this.tweens.add({ targets: a, alpha: { from: 0.12, to: 0.34 }, duration: 3000 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
        })
        break
      default:
        break
    }
  }

  update(time: number, dtMs: number) {
    const world = this.scene.get('world')
    const cam = world?.cameras?.main
    if (!cam) return
    const { width, height } = view(this)
    // ease the sky colour towards the zone's colour
    const k = Math.min(1, dtMs / 600)
    const mix = (a: number, b: number) => Math.round(a + (b - a) * k)
    this.sky = new Phaser.Display.Color(mix(this.sky.red, this.target.red), mix(this.sky.green, this.target.green), mix(this.sky.blue, this.target.blue))
    this.cameras.main.setBackgroundColor(this.sky.color)
    // the theme's sky lies over the zone's colour (gone underground)
    const want = this.under ? 0 : this.theme.a
    this.gradAlpha += (want - this.gradAlpha) * k
    this.grad.setAlpha(this.gradAlpha)

    // vertical parallax: how far the camera is above/below normal ground level
    const groundScreen = ((BASE_ROW * TILE - cam.worldView.centerY) * cam.zoom) / dprOf(this)
    const lift = Phaser.Math.Clamp(groundScreen * 0.18, -height * 0.4, height * 0.5)
    const horizon = height * 0.72 + lift
    this.mountains.y = horizon + 40
    this.mountains.tilePositionX = cam.scrollX * 0.06
    this.forest.y = horizon + 110 + lift * 0.2
    this.forest.tilePositionX = cam.scrollX * 0.11
    this.balloonX += (dtMs / 1000) * 6
    const bx = ((((this.balloonX - cam.scrollX * 0.04) % (width + 300)) + width + 300) % (width + 300)) - 150
    this.balloon.setPosition(bx, height * 0.22 + lift * 0.2 + Math.sin(this.balloonX / 40) * 8)
    this.hills.y = horizon + 150 + lift * 0.4
    this.hills.tilePositionX = cam.scrollX * 0.18
    this.sun.y = height * 0.18 + lift * 0.1
    this.sun.x = width * 0.8
    this.halo.setPosition(this.sun.x, this.sun.y)
    const dt = dtMs / 1000
    for (const cl of this.clouds) {
      // wx = position in "cloud space"; on screen it moves slower than the world
      cl.wx -= cl.speed * dt
      let screenX = cl.wx - cam.scrollX * cl.depthF
      const span = width + 500
      while (screenX < -250) {
        cl.wx += span
        screenX += span
      }
      while (screenX > width + 250) {
        cl.wx -= span
        screenX -= span
      }
      cl.img.setPosition(screenX, cl.baseY + lift * 0.3)
    }
    // theme extras
    const t = this.theme
    if (t.stars && !this.under) {
      for (let i = 0; i < t.stars; i++) {
        const s = this.stars[i]
        s.dot.setAlpha(0.45 + 0.55 * Math.abs(Math.sin(time / 900 + s.phase)))
        s.dot.y = s.fy * height + lift * 0.1
      }
    }
    if (this.bow.visible) this.bow.y = lift * 0.3
    if (this.fog.visible) {
      this.fog.clear()
      const c = t.fx === 'storm' ? 0x343a40 : 0xffffff
      this.fog.fillGradientStyle(c, c, c, c, 0, 0, 0.55, 0.55)
      this.fog.fillRect(0, horizon - 120, width, 240)
    }
    if (t.fx === 'aurora') {
      this.aurora.forEach((a, i) => a.setPosition(width / 2 + Math.sin(time / (4000 + i * 1300) + i) * width * 0.12, height * (0.16 + i * 0.07) + lift * 0.1))
    }
    if (!this.under && t.fx === 'fireworks' && time > this.nextBurst && this.emitters[0]) {
      this.nextBurst = time + 900 + Math.random() * 900
      const e = this.emitters[0]
      const cols = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xf783ac, 0xb197fc]
      e.setParticleTint(cols[Math.floor(Math.random() * cols.length)])
      e.explode(46, width * (0.15 + Math.random() * 0.7), height * (0.1 + Math.random() * 0.3))
    }
    if (!this.under && t.fx === 'storm' && time > this.nextFlash) {
      this.nextFlash = time + 5000 + Math.random() * 6000
      this.cameras.main.flash(160, 230, 235, 255)
    }
  }
}

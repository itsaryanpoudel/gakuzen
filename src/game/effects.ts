// Visual effects for the world: dust, landing puffs, water splashes, magic
// trail, chest glow + coins, falling petals / leaves / snow, cave fireflies
// and birds. Kept small so phones stay smooth.

import Phaser from 'phaser'
import type { ZoneKey } from './constants'

type Weather = 'petals' | 'leaves' | 'snow' | 'none'
const WEATHER: Partial<Record<ZoneKey, Weather>> = {
  village: 'petals',
  farm: 'petals',
  forest: 'leaves',
  river: 'leaves',
  mountains: 'snow',
  sky: 'none',
}
const BIRD_ZONES = new Set<ZoneKey>(['village', 'farm', 'forest', 'river', 'harbor', 'treasure'])

export class Effects {
  private dust: Phaser.GameObjects.Particles.ParticleEmitter
  private water: Phaser.GameObjects.Particles.ParticleEmitter
  private coins: Phaser.GameObjects.Particles.ParticleEmitter
  private weather: Record<Exclude<Weather, 'none'>, Phaser.GameObjects.Particles.ParticleEmitter>
  private weatherRect = new Phaser.Geom.Rectangle(0, 0, 1, 1)
  private fireflies: Phaser.GameObjects.Particles.ParticleEmitter
  private fireRect = new Phaser.Geom.Rectangle(0, 0, 1, 1)
  private nextBirds = 0

  constructor(private scene: Phaser.Scene) {
    this.dust = scene.add
      .particles(0, 0, 'dust', {
        speed: { min: 10, max: 60 },
        angle: { min: 200, max: 340 },
        lifespan: 450,
        scale: { start: 1.4, end: 0.2 },
        alpha: { start: 0.85, end: 0 },
        tint: 0xe9dcc6,
        emitting: false,
      })
      .setDepth(3)
    this.water = scene.add
      .particles(0, 0, 'drop', {
        speed: { min: 120, max: 320 },
        angle: { min: 230, max: 310 },
        gravityY: 900,
        lifespan: 700,
        scale: { start: 1.2, end: 0.4 },
        emitting: false,
      })
      .setDepth(6)
    this.coins = scene.add
      .particles(0, 0, 'coin', {
        speed: { min: 150, max: 380 },
        angle: { min: 235, max: 305 },
        gravityY: 1100,
        lifespan: 900,
        rotate: { min: 0, max: 360 },
        scale: { start: 1.4, end: 0.8 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      })
      .setDepth(6)
    const fall = (texture: string, cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig) =>
      scene.add
        .particles(0, 0, texture, {
          emitZone: { type: 'random', source: this.weatherRect } as Phaser.Types.GameObjects.Particles.EmitZoneData,
          emitting: false,
          ...cfg,
        })
        .setDepth(8)
    this.weather = {
      petals: fall('petal', { speedY: { min: 40, max: 90 }, speedX: { min: -50, max: 10 }, lifespan: 9000, rotate: { start: 0, end: 360 }, frequency: 120, alpha: 0.95, scale: { min: 1.2, max: 1.7 } }),
      leaves: fall('leaf', { speedY: { min: 50, max: 100 }, speedX: { min: -60, max: 0 }, lifespan: 8000, rotate: { start: 0, end: 540 }, frequency: 200, scale: { min: 1.1, max: 1.5 }, tint: [0x69db7c, 0xffa94d, 0xffd43b] }),
      snow: fall('dust', { speedY: { min: 40, max: 110 }, speedX: { min: -30, max: 30 }, lifespan: 9000, scale: { min: 0.3, max: 0.6 }, frequency: 30, alpha: 0.95 }),
    }
    this.fireflies = scene.add
      .particles(0, 0, 'glow', {
        emitZone: { type: 'random', source: this.fireRect } as Phaser.Types.GameObjects.Particles.EmitZoneData,
        speed: { min: 5, max: 25 },
        lifespan: 3000,
        scale: { min: 0.18, max: 0.32 },
        alpha: { start: 0.9, end: 0 },
        tint: 0xfff59d,
        frequency: 110,
        blendMode: 'ADD',
        emitting: false,
      })
      .setDepth(8)
  }

  /** gold sparkles (star jump) */
  sparkle(x: number, y: number, n = 12) {
    if (!this.sparks) {
      this.sparks = this.scene.add
        .particles(0, 0, 'spark', { speed: { min: 60, max: 190 }, lifespan: 520, scale: { start: 1.3, end: 0 }, tint: [0xffd43b, 0xffffff, 0xb197fc], blendMode: 'ADD', emitting: false })
        .setDepth(3)
    }
    this.sparks.emitParticleAt(x, y, n)
  }
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter | null = null

  runDust(x: number, y: number) {
    this.dust.emitParticleAt(x, y, 2)
  }

  landPuff(x: number, y: number, strength: number) {
    this.dust.emitParticleAt(x, y, Math.round(4 + strength * 8))
  }

  splash(x: number, y: number) {
    this.water.emitParticleAt(x, y, 14)
  }

  bubble(x: number, y: number) {
    const b = this.scene.add.image(x, y, 'drop').setDepth(6).setScale(0.8).setAlpha(0.8)
    this.scene.tweens.add({ targets: b, y: y - 70, x: x + Phaser.Math.Between(-10, 10), alpha: 0, duration: 1100, onComplete: () => b.destroy() })
  }

  /** Golden lantern-light trail that follows a light orb until it is gone. */
  orbTrail(orb: Phaser.GameObjects.Image, tex?: string, tint?: number[]) {
    // tex = a hero's own magic bits (painted at 2×, so shown smaller, spinning)
    const own = tex
      ? { scale: { start: 0.42, end: 0 }, rotate: { min: 0, max: 360 }, ...(tint ? { tint } : {}) }
      : { scale: { start: 0.9, end: 0 }, tint: [0xffe8a3, 0xffffff, 0xfab005], blendMode: 'ADD' }
    const trail = this.scene.add
      .particles(0, 0, tex ?? 'spark', {
        follow: orb,
        lifespan: 320,
        speed: { min: 5, max: 40 },
        alpha: { start: 0.9, end: 0 },
        frequency: 16,
        ...own,
      })
      .setDepth(3)
    orb.once('destroy', () => {
      trail.stop()
      this.scene.time.delayedCall(400, () => trail.destroy())
    })
  }

  /** A closed chest gently bobs with a soft glow behind it. */
  chestIdle(img: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
    const glow = this.scene.add.image(img.x, img.y + 4, 'glow').setDepth(0.5).setBlendMode(Phaser.BlendModes.ADD)
    this.scene.tweens.add({ targets: glow, scale: { from: 0.8, to: 1.15 }, alpha: { from: 0.55, to: 0.95 }, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.InOut', delay: Math.random() * 900 })
    this.scene.tweens.add({ targets: img, y: img.y - 4, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.InOut', delay: Math.random() * 700 })
    return glow
  }

  /** Chest opens: stop bobbing, glow fades, coins burst, small camera shake. */
  chestOpen(img: Phaser.GameObjects.Image, glow: Phaser.GameObjects.Image, baseY: number) {
    this.scene.tweens.killTweensOf(img)
    this.scene.tweens.killTweensOf(glow)
    img.y = baseY
    this.scene.tweens.add({ targets: img, scaleX: { from: 1.25, to: 1 }, scaleY: { from: 0.8, to: 1 }, duration: 260, ease: 'Back.Out' })
    this.scene.tweens.add({ targets: glow, scale: 2.2, alpha: 0, duration: 600, onComplete: () => glow.destroy() })
    this.coins.emitParticleAt(img.x, img.y - 16, 18)
    this.scene.cameras.main.shake(160, 0.004)
  }

  /** Weather + fireflies follow the camera; birds now and then. */
  /** `themeWeather`: the background theme has its own weather, so the area's is off */
  update(time: number, zone: ZoneKey, under: boolean, themeWeather = false) {
    const v = this.scene.cameras.main.worldView
    this.weatherRect.setTo(v.x - 100, v.y - 40, v.width + 300, 20)
    const kind = under || themeWeather ? 'none' : (WEATHER[zone] ?? 'none')
    for (const [k, e] of Object.entries(this.weather)) {
      const on = k === kind
      if (on !== e.emitting) on ? e.start() : e.stop()
    }
    this.fireRect.setTo(v.x, v.y, v.width, v.height)
    if (under !== this.fireflies.emitting) under ? this.fireflies.start() : this.fireflies.stop()
    if (!under && BIRD_ZONES.has(zone) && time > this.nextBirds) {
      this.nextBirds = time + Phaser.Math.Between(7000, 13000)
      this.flock(v)
    }
  }

  private flock(v: Phaser.Geom.Rectangle) {
    const fromLeft = Math.random() < 0.5
    const y0 = v.y + v.height * Phaser.Math.FloatBetween(0.1, 0.3)
    const n = Phaser.Math.Between(2, 4)
    for (let i = 0; i < n; i++) {
      const bird = this.scene.add.sprite(fromLeft ? v.x - 60 - i * 40 : v.right + 60 + i * 40, y0 + (i % 2) * 18 - i * 6, 'bird', 0).setDepth(-0.5).setScale(0.9)
      bird.setFlipX(!fromLeft)
      bird.play('bird-flap')
      this.scene.tweens.add({
        targets: bird,
        x: fromLeft ? v.right + 200 : v.x - 200,
        y: bird.y - Phaser.Math.Between(20, 80),
        duration: Phaser.Math.Between(6000, 8000),
        onComplete: () => bird.destroy(),
      })
    }
  }
}

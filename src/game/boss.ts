// 👹 Boss stage: after every solo round (all 3 sentences filled) the hero
// meets that round's Boss Oni in a small arena. The boss roars out baby oni
// (1 heart each); magic on a baby makes it dizzy and asks a 5-second kanji
// reading question with this round's words. Right → the baby goes poof and
// the boss loses a heart; wrong (or time up) → the baby wakes up and the
// boss uses its special attack. 5 right answers beat the boss (👑 crown star).
// The hero has the normal 2 hearts: at 0 the boss eats the hero, and the
// player picks Try again or Continue (the round still counts, no crown).
//
// The fight runs inside WorldScene so the real movement, tricks, magic,
// charge shot, jutsu and hearts all work as usual. The arena is built just
// past the right edge of the world (nothing of the world can be seen from
// it) on the same ground height, so the sky and parallax stay the same.
// Everything in the fight runs on the boss's own clock, which stops while a
// question is open.

import Phaser from 'phaser'
import { BASE_ROW, TILE, WORLD_H, WORLD_W } from './constants'
import { HERO_H } from './textures'
import {
  BABY_ORIGIN,
  BOSS_FRAME,
  BOSS_K,
  BOSS_MOUTH,
  BOSS_ORIGIN,
  GROUND,
  ISLAND,
  bossFor,
  bossKey,
  makeArenaTextures,
  makeBossTextures,
  removeBossTextures,
  type BossDef,
} from './boss-art'
import { bossQuestion } from './puzzles'
import type { GameOptions, WorldScene } from './scenes/world-scene'

/** the arena: left edge, play width and floor (same height as the world's base ground) */
export const ARENA = { x: WORLD_W + 1200, w: 1150, ground: BASE_ROW * TILE }
export const BOSS = {
  hp: 5,
  /** seconds to answer a baby's question */
  questionS: 5,
  maxBabies: 3,
  /** world px per boss drawing unit (the boss is about 3 × the hero) */
  scale: 1.25,
  babyScale: 1.1,
  /** boss feet (from the arena's left edge) */
  x: 200,
  /** a full roar → attack loop */
  loopS: 6.6,
}
/** the two floating islands (centre x from the arena's left edge, top above the floor) */
const ISLANDS = [
  { x: 600, up: 150 },
  { x: 900, up: 150 },
]

/** What the round screen needs when the fight ends. */
export interface RoundResult {
  stars: number
  ms: number
  mistakes: number
}

interface Baby {
  img: Phaser.GameObjects.Image
  heart: Phaser.GameObjects.Image
  x: number
  y: number
  state: 'pop' | 'walk' | 'dizzy' | 'gone'
  /** pop: from (fx,fy) to x; walk: hop from fx to tx */
  fx: number
  fy: number
  tx: number
  t0: number
  nextHop: number
}
interface Attack {
  t0: number
  update: (tl: number) => boolean // true = finished
  destroy: () => void
}

export class BossFight {
  readonly def: BossDef
  hp = BOSS.hp
  /** the boss's own clock (s); stops while a question is open */
  t = 0
  state: 'intro' | 'fight' | 'question' | 'eaten' | 'won' | 'over' = 'intro'
  babies: Baby[] = []
  private w: WorldScene
  private round: number
  private result: RoundResult
  private saved: { x: number; y: number }
  private objs: Phaser.GameObjects.GameObject[] = []
  private boss!: Phaser.GameObjects.Image
  private halo: Phaser.GameObjects.Image | null = null
  private scrolls: Phaser.GameObjects.Image[] = []
  private islands: Phaser.GameObjects.Zone[] = []
  private islandCollider: Phaser.Physics.Arcade.Collider | null = null
  private attack: Attack | null = null
  private nextSpawn = 1.4
  private nextAttack = 4.0
  /** the boss's pose is held until this time (then idle / blink) */
  private poseUntil = 0
  private hurtShown = 0
  private asked: string[] = []
  private questionBaby: Baby | null = null

  constructor(w: WorldScene, round: number, result: RoundResult) {
    this.w = w
    this.round = round
    this.result = result
    this.def = bossFor(round)
    this.saved = { x: w.player.x, y: w.player.y }
  }

  // ---------- helpers ----------
  private get gy() {
    return ARENA.ground
  }
  get bx() {
    return ARENA.x + BOSS.x
  }
  private get L() {
    return (this.w.registry.get('opts') as GameOptions).labels
  }
  private get heroFeet() {
    return this.w.player.y + HERO_H / 2 - 2
  }
  private add<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.objs.push(o)
    return o
  }
  /** the hero's body box overlaps a circle */
  private heroHitCircle(x: number, y: number, r: number) {
    const b = this.w.player.body as Phaser.Physics.Arcade.Body
    const cx = Phaser.Math.Clamp(x, b.left, b.right)
    const cy = Phaser.Math.Clamp(y, b.top, b.bottom)
    return (x - cx) ** 2 + (y - cy) ** 2 < r * r
  }
  /** the hero is touched anywhere along a path (from last frame to now), so a
   *  fast thing can never jump past the hero on a slow phone */
  private heroHitPath(x0: number, y0: number, x1: number, y1: number, r: number) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * 0.8)))
    for (let i = 1; i <= steps; i++) if (this.heroHitCircle(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, r)) return true
    return false
  }
  /** the hero's x is between two x's (with some room): a sweep along the floor */
  private heroInSweep(xa: number, xb: number, room: number) {
    const px = this.w.player.x
    return px > Math.min(xa, xb) - room && px < Math.max(xa, xb) + room
  }
  private hurt(fromX: number) {
    if (this.state !== 'fight') return
    this.w.hurtHero(fromX)
  }
  private pose(frame: number, holdS: number) {
    this.boss.setFrame(frame)
    this.poseUntil = this.t + holdS
  }

  // ---------- start ----------
  start() {
    const w = this.w
    const cam = w.cameras.main
    w.controls.locked = true
    w.warping = true
    w.stopCharge()
    cam.fadeOut(260, 10, 8, 20)
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.build()
      cam.fadeIn(380, 10, 8, 20)
      w.warping = false
      w.controls.locked = false
      w.events.emit('boss', { n: this.def.n, hp: this.hp, max: BOSS.hp, color: this.def.color, intro: true })
    })
  }

  private build() {
    const w = this.w
    const gy = this.gy
    makeArenaTextures(w)
    makeBossTextures(w, this.def)
    // the world's physics + camera move to the arena
    w.physics.world.setBounds(ARENA.x, gy - 1400, ARENA.w, 1400)
    const cam = w.cameras.main
    cam.stopFollow()
    cam.removeBounds()
    this.centerCamera()
    // painted floor (wide, so a wide phone screen never sees an edge) + deep soil under it
    this.add(w.add.tileSprite(ARENA.x - 1600, gy - GROUND.top, ARENA.w + 3200, GROUND.h, 'boss-ground').setOrigin(0).setTileScale(1 / BOSS_K).setDepth(0.9))
    this.add(w.add.rectangle(ARENA.x - 1600, gy + GROUND.h - GROUND.top - 2, ARENA.w + 3200, 1400, 0x3f2716).setOrigin(0).setDepth(0.9))
    // a big torii behind the boss and stone lanterns at both walls (the edges of the arena)
    this.add(w.add.image(ARENA.x + ARENA.w * 0.42, gy, 'deco-torii').setOrigin(0.5, 1).setScale(1.9).setTint(0xd8c8c0).setDepth(0.5))
    for (const x of [ARENA.x - 10, ARENA.x + ARENA.w + 10]) this.add(w.add.image(x, gy + 4, 'deco-lantern').setOrigin(0.5, 1).setScale(1.15).setDepth(0.95))
    // floating islands (one-way: jump up through them, land on top)
    for (const isl of ISLANDS) {
      const x = ARENA.x + isl.x
      const top = this.gy - isl.up
      this.add(w.add.image(x, top, 'boss-island').setOrigin(0.5, ISLAND.top / ISLAND.h).setScale(1 / BOSS_K).setDepth(1))
      const z = this.add(w.add.zone(x, top + 8, ISLAND.w - 10, 16))
      w.physics.add.existing(z, true)
      const body = z.body as Phaser.Physics.Arcade.StaticBody
      body.checkCollision.down = false
      body.checkCollision.left = false
      body.checkCollision.right = false
      this.islands.push(z)
    }
    this.islandCollider = w.physics.add.collider(w.player, this.islands)
    // the boss
    const key = bossKey(this.def.n)
    if (this.def.split?.back) this.halo = this.add(w.add.image(this.bx + 4 * BOSS.scale, gy - 180 * BOSS.scale, `${key}-back`).setScale(BOSS.scale / BOSS_K).setDepth(1.3).setAlpha(0.95))
    this.boss = this.add(w.add.image(this.bx, gy, key, BOSS_FRAME.idle).setOrigin(BOSS_ORIGIN.x, BOSS_ORIGIN.y).setScale(BOSS.scale / BOSS_K).setDepth(1.4))
    if (this.def.split?.fx) this.scrolls = [0, 1, 2].map((i) => this.add(w.add.image(this.bx, gy, `${key}-scroll${i}`).setScale(BOSS.scale / BOSS_K).setDepth(1.45)))
    this.add(w.add.image(this.bx, gy + 2, 'soft-shadow').setScale(4.2, 1.6).setAlpha(0.35).setDepth(1.3))
    // the hero walks in on the right, facing the boss
    const body = w.player.body as Phaser.Physics.Arcade.Body
    body.reset(ARENA.x + ARENA.w - 170, gy - 60)
    w.player.setFlipX(true)
    w.heroHp = 2
    w.events.emit('hearts', w.heroHp)
    // intro roar
    w.time.delayedCall(500, () => {
      if (this.state !== 'intro') return
      this.pose(BOSS_FRAME.roar, 0.9)
      w.sfx.play('thud')
      w.cameras.main.shake(380, 0.01)
      w.comicWord(this.L.bossRoar, this.bx + 30, gy - 330, '#ffd43b', '#5a0d0d', -6)
    })
    w.time.delayedCall(1300, () => this.state === 'intro' && (this.state = 'fight'))
  }

  /** Whole arena in view, floor about 72 % down the screen. On touch screens
   *  the Jump / ✨ / 🥷 buttons cover the bottom-right corner, so the camera
   *  zooms out a little and keeps the arena in the free area on the left. */
  private centerCamera() {
    const cam = this.w.cameras.main
    if (this.touch) {
      const zoom = Phaser.Math.Clamp(Math.min(cam.height / 820, (cam.width - 230) / 1260), 0.45, 1.4)
      if (Math.abs(cam.zoom - zoom) > 0.001) cam.setZoom(zoom)
      const vw = cam.width / zoom
      const vh = cam.height / zoom
      cam.centerOn(ARENA.x - 40 + vw / 2, this.gy - vh * 0.22)
      return
    }
    const vh = cam.height / cam.zoom
    cam.centerOn(ARENA.x + ARENA.w / 2, this.gy - vh * 0.22)
  }

  /** a touch screen (on-screen buttons) */
  private get touch() {
    return this.w.sys.game.device.input.touch
  }

  // ---------- every frame ----------
  update(_time: number, dtMs: number) {
    if (this.state === 'over') return
    if (!this.boss) return // still fading in
    this.centerCamera()
    const dt = Math.min(dtMs, 50) / 1000
    const live = this.state === 'fight' || this.state === 'intro' || this.state === 'won'
    if (this.state !== 'question' && this.state !== 'eaten') this.t += dt
    const t = this.t
    // idle life: breathing, blinking, the turning halo, circling scrolls
    const br = Math.sin(t * 3.2) * 0.022
    if (this.state !== 'won') this.boss.setScale((BOSS.scale / BOSS_K) * (1 - br * 0.5), (BOSS.scale / BOSS_K) * (1 + br))
    if (t > this.poseUntil && this.state !== 'won' && this.state !== 'eaten') this.boss.setFrame(t % 2.6 > 2.45 ? BOSS_FRAME.blink : BOSS_FRAME.idle)
    if (this.halo) this.halo.rotation += dt * (this.attack ? 2.4 : 0.6) * (live ? 1 : 0)
    this.scrolls.forEach((sc, i) => {
      const a = t * 1.2 + (i * Math.PI * 2) / 3
      sc.setPosition(this.bx + (Math.cos(a) * 112 + 8) * BOSS.scale, this.gy + (-96 + Math.sin(a) * 26 + Math.sin(t * 3 + i) * 5) * BOSS.scale)
      sc.setDepth(Math.sin(a) < 0 ? 1.35 : 1.45).setRotation(Math.sin(t * 2 + i) * 0.12)
    })
    if (this.hurtShown && t > this.hurtShown) {
      this.hurtShown = 0
      this.boss.clearTint()
    }
    if (this.state !== 'fight') {
      this.updateBabies(t, false)
      return
    }
    // the loop: roar out babies, then the special attack
    if (t >= this.nextSpawn) {
      this.nextSpawn = t + BOSS.loopS
      this.roarBabies()
    }
    if (!this.attack && t >= this.nextAttack) {
      this.nextAttack = t + BOSS.loopS
      this.startAttack()
    }
    if (this.attack && this.attack.update(t - this.attack.t0)) {
      this.attack.destroy()
      this.attack = null
    }
    this.updateBabies(t, true)
    this.checkOrbs()
    // walking into the boss hurts (and pushes you back)
    const b = this.w.player.body as Phaser.Physics.Arcade.Body
    if (b.left < this.bx + 80 * BOSS.scale && this.heroFeet > this.gy - 230 * BOSS.scale) this.hurt(this.bx)
  }

  // ---------- baby oni ----------
  private roarBabies() {
    this.pose(BOSS_FRAME.roar, 0.9)
    this.w.sfx.play('whoosh')
    this.w.cameras.main.shake(200, 0.004)
    const alive = this.babies.filter((b) => b.state !== 'gone').length
    const n = Math.min(2, BOSS.maxBabies - alive)
    for (let i = 0; i < n; i++) this.w.time.delayedCall(250 + i * 260, () => this.state === 'fight' && this.spawnBaby(i))
  }

  private spawnBaby(i: number) {
    const w = this.w
    const mx = this.bx + BOSS_MOUTH.x * BOSS.scale
    const my = this.gy + BOSS_MOUTH.y * BOSS.scale
    const key = `${bossKey(this.def.n)}-baby`
    const img = this.add(w.add.image(mx, my, key, 0).setOrigin(BABY_ORIGIN.x, BABY_ORIGIN.y).setScale(0.3 / BOSS_K).setDepth(1.6))
    const heart = this.add(w.add.image(mx, my, 'boss-heart').setScale(0.5 / BOSS_K).setDepth(1.65))
    const land = this.bx + (150 + i * 70 + Math.random() * 60) * 1
    this.babies.push({ img, heart, x: mx, y: my, state: 'pop', fx: mx, fy: my, tx: land, t0: this.t, nextHop: 0 })
  }

  private updateBabies(t: number, active: boolean) {
    const heroX = this.w.player.x
    const s = BOSS.babyScale / BOSS_K
    for (const b of this.babies) {
      if (b.state === 'gone') continue
      let sx = 1
      let sy = 1
      if (b.state === 'pop') {
        const p = Math.min(1, (t - b.t0) / 0.6)
        b.x = Phaser.Math.Linear(b.fx, b.tx, p)
        b.y = Phaser.Math.Linear(b.fy, this.gy, p) - Math.sin(p * Math.PI) * 120
        b.img.setScale(Phaser.Math.Linear(0.3 / BOSS_K, s, Math.min(1, p * 1.6)))
        if (p >= 1) {
          b.state = 'walk'
          b.nextHop = t + 0.5
          this.w.fx.landPuff(b.x, this.gy, 0.4)
        }
      } else if (b.state === 'walk') {
        // little hops toward the hero, a short rest between them
        if (active && t >= b.nextHop) {
          b.fx = b.x
          const dir = Math.sign(heroX - b.x) || 1
          b.tx = Phaser.Math.Clamp(b.x + dir * 56, this.bx + 130, ARENA.x + ARENA.w - 30)
          b.t0 = t
          b.nextHop = t + 0.95 + Math.random() * 0.35
        }
        const p = Math.min(1, (t - b.t0) / 0.42)
        if (p < 1) {
          b.x = Phaser.Math.Linear(b.fx, b.tx, p)
          b.y = this.gy - Math.sin(p * Math.PI) * 30
          sy = p < 0.5 ? 1.08 : 0.96
          sx = 2 - sy
        } else {
          b.y = this.gy
          const q = Math.sin(t * 6 + b.fx) * 0.03
          sy = 1 + q
          sx = 1 - q
        }
        b.img.setFlipX(heroX > b.x) // the picture faces left: turn it to look at the hero
        b.img.setScale(s * sx, s * sy)
        // touching a baby costs a heart
        if (active && this.heroHitCircle(b.x, b.y - 34 * BOSS.babyScale, 26)) this.hurt(b.x)
      } else if (b.state === 'dizzy') {
        b.img.setAngle(Math.sin(t * 14) * 6)
      }
      b.img.setPosition(b.x, b.y)
      b.heart.setPosition(b.x, b.y - 84 * BOSS.babyScale).setVisible(b.state !== 'pop' || t - b.t0 > 0.4)
    }
    this.babies = this.babies.filter((b) => b.state !== 'gone')
  }

  /** magic: a baby gets dizzy (→ question); the boss just shrugs it off */
  private checkOrbs() {
    for (const o of [...this.w.orbs.getChildren()] as Phaser.GameObjects.Image[]) {
      if (!o.active) continue
      const big = o.getData('big') === true
      const r = big ? 46 : 32
      const baby = this.babies.find((b) => b.state === 'walk' && Phaser.Math.Distance.Between(o.x, o.y, b.x, b.y - 34 * BOSS.babyScale) < r)
      if (baby) {
        this.w.popOrb(o)
        this.hitBaby(baby)
        return
      }
      if (o.x < this.bx + 70 * BOSS.scale && o.y > this.gy - 260 * BOSS.scale) {
        this.w.popOrb(o)
        this.w.fx.sparkle(o.x, o.y, 6)
        this.w.sfx.play('thud')
        this.w.tweens.add({ targets: this.boss, x: this.bx - 6, yoyo: true, duration: 70 })
      }
    }
  }

  /** a baby is hit: dizzy, and its kanji question opens (the clock stops) */
  hitBaby(b: Baby) {
    if (this.state !== 'fight') return
    const w = this.w
    b.state = 'dizzy'
    b.img.setFrame(1).setScale(BOSS.babyScale / BOSS_K)
    b.y = this.gy
    w.sfx.play('thud')
    w.fx.sparkle(b.x, b.y - 40, 10)
    this.state = 'question'
    this.questionBaby = b
    w.physics.world.pause()
    const q = bossQuestion(w.round, Math.random, this.asked)
    this.asked.push(q.word.jp)
    w.lockQ = { ...q, boss: true }
    w.events.emit('lock', w.lockQ)
  }

  /** the player answered (choice −1 = time ran out) */
  answer(ok: boolean) {
    const w = this.w
    const b = this.questionBaby
    this.questionBaby = null
    w.physics.world.resume()
    if (this.state !== 'question') return
    this.state = 'fight'
    if (!b) return
    if (ok) {
      w.sfx.play('ok')
      this.poof(b)
      this.hp = Math.max(0, this.hp - 1)
      this.boss.setTintFill(0xffffff)
      this.hurtShown = this.t + 0.12
      this.pose(BOSS_FRAME.hurt, 0.6)
      w.cameras.main.shake(220, 0.008)
      w.comicWord('-1', this.bx + 40, this.gy - 300, '#ff6b6b', '#5a0d0d', 6)
      w.events.emit('boss', { n: this.def.n, hp: this.hp, max: BOSS.hp, color: this.def.color })
      if (this.hp <= 0) this.win()
    } else {
      w.sfx.play('wrong')
      // the baby wakes up, and the angry boss attacks straight away
      b.state = 'walk'
      b.img.setFrame(0).setAngle(0)
      b.nextHop = this.t + 0.6
      if (!this.attack) this.nextAttack = this.t + 0.5
      this.nextSpawn = Math.max(this.nextSpawn, this.t + 3.5)
    }
  }

  private poof(b: Baby) {
    const w = this.w
    b.state = 'gone'
    w.fx.sparkle(b.x, b.y - 40, 16)
    w.fx.landPuff(b.x, b.y, 0.8)
    const g = w.add.image(b.x, b.y - 36, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(3).setScale(0.4)
    w.tweens.add({ targets: g, scale: 1.6, alpha: 0, duration: 380, onComplete: () => g.destroy() })
    w.tweens.add({ targets: [b.img, b.heart], scale: 0, alpha: 0, duration: 220, ease: 'Back.In', onComplete: () => (b.img.destroy(), b.heart.destroy()) })
  }

  // ---------- special attacks ----------
  private startAttack() {
    this.attack?.destroy()
    this.attack = null
    const n = this.def.n
    const label = (this.L as Record<string, string>)[`bossAtk_${n}`] ?? ''
    if (label) this.w.comicWord(label, this.bx + 60, this.gy - 330, '#ffffff', '#1b1b2f', -4)
    const t0 = this.t
    const hard = this.round > BOSS_ROUNDS
    const make = [this.clubSlam, this.thunderDrums, this.kanjiRain, this.doubleSlash, this.sunBeam, this.shuriken, this.snowballs, this.petalGust, this.lavaSpit, this.tidalWave][(n - 1) % 10]
    this.attack = { t0, ...make.call(this, hard) }
  }

  /** 1 💥 Club slam: a shockwave rolls along the floor — jump over it */
  private clubSlam(hard: boolean) {
    const w = this.w
    const waves: { img: Phaser.GameObjects.Image; born: number }[] = []
    const fire = (at: number) => waves.push({ img: w.add.image(this.bx + 130, this.gy + 2, 'boss-wave').setOrigin(0.75, 1).setScale(1.35 / BOSS_K).setDepth(3).setVisible(false), born: at })
    fire(0.6)
    if (hard) fire(1.3)
    let struck = 0
    return {
      update: (tl: number) => {
        if (tl < 0.6) this.pose(BOSS_FRAME.raise, 0.1)
        else if (struck < waves.filter((v) => tl >= v.born).length) {
          struck++
          this.pose(BOSS_FRAME.strike, 0.45)
          w.sfx.play('thud')
          w.cameras.main.shake(260, 0.012)
          w.fx.landPuff(this.bx + 120, this.gy, 1)
          if (struck < waves.length) w.time.delayedCall(10, () => this.pose(BOSS_FRAME.raise, 0.5))
        }
        let done = true
        for (const v of waves) {
          if (tl < v.born) {
            done = false
            continue
          }
          const x = this.bx + 130 + (tl - v.born) * 560
          const was = v.img.visible ? v.img.x : x
          v.img.setVisible(x < ARENA.x + ARENA.w + 40).setX(x)
          if (x < ARENA.x + ARENA.w + 40) done = false
          if (this.heroInSweep(was - 30, x - 30, 40) && this.heroFeet > this.gy - 58) this.hurt(this.bx)
        }
        return done
      },
      destroy: () => waves.forEach((v) => v.img.destroy()),
    }
  }

  /** 2 ⚡ Thunder drums: warning rings, then lightning strikes there — run away */
  private thunderDrums(hard: boolean) {
    const w = this.w
    const lo = this.bx + 160
    const hi = ARENA.x + ARENA.w - 50
    const hx = this.w.player.x
    const xs = [hx, hx - 190, hx + 190, ...(hard ? [hx - 380, hx + 380] : [])].map((x) => Phaser.Math.Clamp(x, lo, hi))
    const rings = xs.map((x) => w.add.image(x, this.gy + 2, 'boss-warn').setScale(1 / BOSS_K).setTint(0x74c0fc).setDepth(1.2).setAlpha(0))
    const bolts = xs.map((x) => w.add.image(x, this.gy + 6, 'boss-bolt').setOrigin(0.5, 1).setScale(1 / BOSS_K, 2.4 / BOSS_K).setBlendMode(Phaser.BlendModes.ADD).setDepth(3).setVisible(false))
    let flashed = false
    return {
      update: (tl: number) => {
        if (tl < 1.1) this.pose(BOSS_FRAME.roar, 0.1)
        rings.forEach((r) => r.setAlpha(tl < 0.95 ? 0.5 + Math.sin(tl * 18) * 0.4 : 0))
        const on = tl >= 0.95 && tl < 1.35
        bolts.forEach((b) => b.setVisible(on).setAlpha(on ? 1 - (tl - 0.95) / 0.5 : 0))
        if (on && !flashed) {
          flashed = true
          w.sfx.play('thud')
          w.cameras.main.flash(120, 200, 230, 255)
          w.cameras.main.shake(200, 0.01)
        }
        if (on) for (const x of xs) if (Math.abs(this.w.player.x - x) < 40) this.hurt(x)
        return tl > 1.5
      },
      destroy: () => [...rings, ...bolts].forEach((o) => o.destroy()),
    }
  }

  /** 3 🪨 Kanji rain: 岩 石 山 rocks fall where the shadows are — move away */
  private kanjiRain(hard: boolean) {
    const w = this.w
    const lo = this.bx + 160
    const hi = ARENA.x + ARENA.w - 50
    const hx = this.w.player.x
    const xs = [hx, hx - 170, hx + 170, ...(hard ? [hx - 340] : [])].map((x) => Phaser.Math.Clamp(x, lo, hi))
    const rocks = xs.map((x, i) => ({
      x,
      at: 0.55 + i * 0.16,
      img: w.add.image(x, this.gy - 900, `boss-rock${i % 3}`).setScale(1.2 / BOSS_K).setDepth(3),
      warn: w.add.image(x, this.gy + 2, 'boss-warn').setScale(0.8 / BOSS_K).setTint(0x9a9aae).setDepth(1.2).setAlpha(0),
      landed: false,
    }))
    return {
      update: (tl: number) => {
        if (tl < 0.5) this.pose(BOSS_FRAME.raise, 0.1)
        for (const r of rocks) {
          r.warn.setAlpha(tl < r.at + 0.5 ? Math.min(1, tl / 0.3) * (0.55 + Math.sin(tl * 16) * 0.3) : 0)
          const p = Phaser.Math.Clamp((tl - r.at) / 0.5, 0, 1)
          const y = Phaser.Math.Linear(this.gy - 900, this.gy - 34, p * p)
          const was = r.img.y
          r.img.setY(y)
          if (p > 0 && !r.landed && this.heroHitPath(r.x, was, r.x, y, 34)) this.hurt(r.x)
          if (p >= 1 && !r.landed) {
            r.landed = true
            w.sfx.play('thud')
            w.fx.landPuff(r.x, this.gy, 0.9)
            w.cameras.main.shake(120, 0.006)
          }
          if (tl > r.at + 1.1) r.img.setAlpha(Math.max(0, 1 - (tl - r.at - 1.1) / 0.4))
        }
        return tl > rocks[rocks.length - 1].at + 1.6
      },
      destroy: () => rocks.forEach((r) => (r.img.destroy(), r.warn.destroy())),
    }
  }

  /** 4 🌙 Double slash: two low sword crescents fly across — jump each one */
  private doubleSlash(hard: boolean) {
    const w = this.w
    const times = hard ? [0.5, 0.9, 1.3] : [0.5, 0.95]
    const cuts = times.map((at) => ({ at, img: w.add.image(this.bx + 130, this.gy - 42, 'boss-slash').setScale(1 / BOSS_K).setBlendMode(Phaser.BlendModes.ADD).setDepth(3).setVisible(false), fired: false }))
    return {
      update: (tl: number) => {
        let done = true
        for (const c of cuts) {
          if (tl < c.at) {
            done = false
            if (tl > c.at - 0.35) this.pose(BOSS_FRAME.raise, 0.1)
            continue
          }
          if (!c.fired) {
            c.fired = true
            this.pose(BOSS_FRAME.strike, 0.3)
            w.sfx.play('whoosh')
          }
          const x = this.bx + 130 + (tl - c.at) * 640
          const was = c.img.visible ? c.img.x : x
          c.img.setVisible(x < ARENA.x + ARENA.w + 60).setX(x)
          if (x < ARENA.x + ARENA.w + 60) done = false
          if (this.heroInSweep(was, x, 34) && this.heroFeet > this.gy - 74) this.hurt(this.bx)
        }
        return done
      },
      destroy: () => cuts.forEach((c) => c.img.destroy()),
    }
  }

  /** 5 ☀️ Sun beam: the floor glows, then burns — hop onto an island */
  private sunBeam(hard: boolean) {
    const w = this.w
    const x0 = this.bx + 110
    const len = ARENA.x + ARENA.w - x0 + 40
    const beam = w.add.image(x0, this.gy + 10, 'boss-beam').setOrigin(0, 1).setDisplaySize(len, 80).setBlendMode(Phaser.BlendModes.ADD).setDepth(3).setAlpha(0)
    const warnS = hard ? 0.95 : 1.15
    let lit = false
    return {
      update: (tl: number) => {
        this.pose(tl < warnS ? BOSS_FRAME.roar : BOSS_FRAME.raise, 0.1)
        if (tl < warnS) beam.setAlpha(0.12 + Math.abs(Math.sin(tl * 9)) * 0.18).setDisplaySize(len, 30)
        else if (tl < warnS + 0.8) {
          if (!lit) {
            lit = true
            w.sfx.play('whoosh')
            w.cameras.main.flash(140, 255, 230, 150)
          }
          beam.setAlpha(1).setDisplaySize(len, 80 + Math.sin(tl * 30) * 6)
          if (this.w.player.x > x0 && this.heroFeet > this.gy - 60) this.hurt(x0)
        } else beam.setAlpha(Math.max(0, 1 - (tl - warnS - 0.8) / 0.25))
        return tl > warnS + 1.1
      },
      destroy: () => beam.destroy(),
    }
  }

  /** the boss's raised hand in the world (where things are thrown from) */
  private get handPos() {
    return { x: this.bx + 112 * BOSS.scale, y: this.gy - 230 * BOSS.scale }
  }
  private get mouthPos() {
    return { x: this.bx + BOSS_MOUTH.x * BOSS.scale + 20, y: this.gy + BOSS_MOUTH.y * BOSS.scale }
  }
  /** a thrown thing left the arena (or hit the floor) */
  private gone(x: number, y: number) {
    return x > ARENA.x + ARENA.w + 60 || x < ARENA.x - 60 || y > this.gy + 10
  }

  /** 6 🌀 Shuriken: spinning stars thrown straight at the hero — jump or run aside */
  private shuriken(hard: boolean) {
    const w = this.w
    const n = hard ? 5 : 3
    const spread = [0, -0.13, 0.13, -0.26, 0.26]
    const stars = Array.from({ length: n }, (_, i) => ({
      at: 0.5 + i * 0.14,
      img: w.add.image(0, 0, 'boss-shuriken').setScale(0.9 / BOSS_K).setDepth(3).setVisible(false),
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      fired: false,
      alive: true,
    }))
    return {
      update: (tl: number) => {
        let done = true
        stars.forEach((s, i) => {
          if (!s.alive) return
          done = false
          if (tl < s.at) {
            this.pose(BOSS_FRAME.raise, 0.1)
            return
          }
          if (!s.fired) {
            // aimed at where the hero is right now (the first one exactly)
            s.fired = true
            const h = this.handPos
            const a = Math.atan2(w.player.y - h.y, w.player.x - h.x) + spread[i]
            Object.assign(s, { x: h.x, y: h.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560 })
            s.img.setVisible(true)
            this.pose(BOSS_FRAME.strike, 0.2)
            w.sfx.play('whoosh')
          }
          const dt = Math.min(0.05, tl - (s.img.getData('tl') ?? s.at))
          s.img.setData('tl', tl)
          const x0 = s.x
          const y0 = s.y
          s.x += s.vx * dt
          s.y += s.vy * dt
          s.img.setPosition(s.x, s.y).setAngle(tl * 900)
          if (this.heroHitPath(x0, y0, s.x, s.y, 20)) this.hurt(this.bx)
          if (this.gone(s.x, s.y)) {
            s.alive = false
            if (s.y > this.gy) w.fx.landPuff(s.x, this.gy, 0.4)
            s.img.setVisible(false)
          }
        })
        return done
      },
      destroy: () => stars.forEach((s) => s.img.destroy()),
    }
  }

  /** 7 ❄️ Snowballs: big snowballs are lobbed to where the blue rings are — step away */
  private snowballs(hard: boolean) {
    const w = this.w
    const lo = this.bx + 170
    const hi = ARENA.x + ARENA.w - 50
    const hx = w.player.x
    const xs = [hx, hx - 210, hx + 210, ...(hard ? [hx - 420] : [])].map((x) => Phaser.Math.Clamp(x, lo, hi))
    const flight = 0.95
    const balls = xs.map((x, i) => ({
      x,
      at: 0.45 + i * 0.22,
      img: w.add.image(0, 0, 'boss-snowball').setScale(1.3 / BOSS_K).setDepth(3).setVisible(false),
      warn: w.add.image(x, this.gy + 2, 'boss-warn').setScale(0.9 / BOSS_K).setTint(0xa5d8ff).setDepth(1.2).setAlpha(0),
      landed: false,
    }))
    return {
      update: (tl: number) => {
        if (tl < 0.45) this.pose(BOSS_FRAME.raise, 0.1)
        const h = this.handPos
        for (const b of balls) {
          b.warn.setAlpha(tl < b.at + flight ? Math.min(1, tl / 0.25) * (0.55 + Math.sin(tl * 14) * 0.3) : 0)
          if (tl < b.at || b.landed) continue
          if (tl - b.at < 0.05) this.pose(BOSS_FRAME.strike, 0.2)
          const p = Math.min(1, (tl - b.at) / flight)
          // a high lob from the hand to the ring
          const x = Phaser.Math.Linear(h.x, b.x, p)
          const y = Phaser.Math.Linear(h.y, this.gy - 30, p) - Math.sin(p * Math.PI) * 260
          const x0 = b.img.visible ? b.img.x : x
          const y0 = b.img.visible ? b.img.y : y
          b.img.setVisible(true).setPosition(x, y).setAngle(p * 540)
          if (p > 0.5 && this.heroHitPath(x0, y0, x, y, 30)) this.hurt(x)
          if (p >= 1) {
            b.landed = true
            b.img.setVisible(false)
            w.sfx.play('thud')
            w.fx.landPuff(b.x, this.gy, 1.1)
            w.fx.sparkle(b.x, this.gy - 24, 8)
            // the splash hurts right next to it
            if (Math.abs(w.player.x - b.x) < 46 && this.heroFeet > this.gy - 70) this.hurt(b.x)
          }
        }
        return balls.every((b) => b.landed) && tl > balls[balls.length - 1].at + flight + 0.3
      },
      destroy: () => balls.forEach((b) => (b.img.destroy(), b.warn.destroy())),
    }
  }

  /** 8 🌸 Petal gust: the fan sends a gust low along the floor (jump!), and
   *  when harder a second one high up (stay on the ground!) */
  private petalGust(hard: boolean) {
    const w = this.w
    const lanes = [{ at: 0.75, y: this.gy - 34, low: true }, ...(hard ? [{ at: 1.6, y: this.gy - 190, low: false }] : [])]
    const gusts = lanes.map((l) => ({
      ...l,
      img: w.add.image(0, l.y, 'boss-gust').setOrigin(1, 0.5).setScale(1.3 / BOSS_K).setDepth(3).setVisible(false),
      // swirling petals at the fan while it winds up
      warn: w.add.image(this.bx + 150, l.y, 'boss-gust').setScale(0.35 / BOSS_K).setDepth(3).setAlpha(0),
    }))
    return {
      update: (tl: number) => {
        let done = true
        for (const gu of gusts) {
          const x = this.bx + 140 + (tl - gu.at) * 760
          if (tl < gu.at) {
            done = false
            this.pose(BOSS_FRAME.raise, 0.1)
            gu.warn.setAlpha(Math.min(1, (tl - gu.at + 0.6) / 0.3)).setAngle(tl * 400)
            continue
          }
          gu.warn.setAlpha(0)
          if (tl - gu.at < 0.05) {
            this.pose(BOSS_FRAME.strike, 0.35)
            w.sfx.play('whoosh')
          }
          if (x - 240 < ARENA.x + ARENA.w + 40) done = false
          gu.img.setVisible(true).setX(x).setAlpha(Math.min(1, (tl - gu.at) / 0.15))
          // the front of the gust sweeps over the hero
          const px = w.player.x
          const body = w.player.body as Phaser.Physics.Arcade.Body
          const inLane = gu.low ? this.heroFeet > this.gy - 66 : body.top < this.gy - 120
          if (px < x && px > x - 130 && inLane) this.hurt(this.bx)
        }
        return done
      },
      destroy: () => gusts.forEach((g) => (g.img.destroy(), g.warn.destroy())),
    }
  }

  /** 9 🌋 Lava spit: blobs fly from the mouth and leave burning puddles — keep off them */
  private lavaSpit(hard: boolean) {
    const w = this.w
    const lo = this.bx + 170
    const hi = ARENA.x + ARENA.w - 60
    const hx = w.player.x
    const xs = [hx, hx + 160, hx - 160, ...(hard ? [hx + 320, hx - 320] : [])].map((x) => Phaser.Math.Clamp(x, lo, hi))
    const flight = 0.75
    const puddleS = 1.8
    const blobs = xs.map((x, i) => ({
      x,
      at: 0.6 + i * 0.18,
      img: w.add.image(0, 0, 'boss-lava').setScale(1.1 / BOSS_K).setDepth(3).setVisible(false),
      pool: w.add.image(x, this.gy + 6, 'boss-puddle').setOrigin(0.5, 0.75).setScale(1 / BOSS_K).setDepth(1.3).setAlpha(0),
      landed: -1,
    }))
    return {
      update: (tl: number) => {
        this.pose(tl < 0.6 ? BOSS_FRAME.roar : BOSS_FRAME.strike, 0.1)
        const m = this.mouthPos
        let done = true
        for (const b of blobs) {
          if (tl < b.at) {
            done = false
            continue
          }
          if (b.landed < 0) {
            done = false
            const p = Math.min(1, (tl - b.at) / flight)
            const x = Phaser.Math.Linear(m.x, b.x, p)
            const y = Phaser.Math.Linear(m.y, this.gy - 14, p) - Math.sin(p * Math.PI) * 170
            const x0 = b.img.visible ? b.img.x : x
            const y0 = b.img.visible ? b.img.y : y
            b.img.setVisible(true).setPosition(x, y).setAngle(Math.atan2(this.gy - m.y, b.x - m.x) * 57 * p)
            if (this.heroHitPath(x0, y0, x, y, 24)) this.hurt(x)
            if (p >= 1) {
              b.landed = tl
              b.img.setVisible(false)
              w.sfx.play('thud')
              w.fx.landPuff(b.x, this.gy, 0.6)
            }
            continue
          }
          // the puddle burns for a while, then cools down
          const age = tl - b.landed
          if (age < puddleS) {
            done = false
            b.pool.setAlpha(age < 0.15 ? age / 0.15 : age > puddleS - 0.4 ? (puddleS - age) / 0.4 : 0.85 + Math.sin(tl * 12) * 0.15)
            if (Math.abs(w.player.x - b.x) < 50 && this.heroFeet > this.gy - 24) this.hurt(b.x)
          } else b.pool.setAlpha(0)
        }
        return done
      },
      destroy: () => blobs.forEach((b) => (b.img.destroy(), b.pool.destroy())),
    }
  }

  /** 10 🌊 Tidal wave: the trident calls a big wave that rolls across the
   *  arena — jump it at the right moment or stand on an island */
  private tidalWave(hard: boolean) {
    const w = this.w
    const times = hard ? [0.9, 2.0] : [0.9]
    const waves = times.map((at) => ({ at, img: w.add.image(this.bx + 120, this.gy + 6, 'boss-tide').setOrigin(0.85, 1).setScale(0.2 / BOSS_K, 0.2 / BOSS_K).setDepth(3).setVisible(false), rose: false }))
    return {
      update: (tl: number) => {
        let done = true
        for (const v of waves) {
          if (tl < v.at) {
            done = false
            if (tl > v.at - 0.7) this.pose(BOSS_FRAME.raise, 0.1)
            continue
          }
          if (!v.rose) {
            v.rose = true
            this.pose(BOSS_FRAME.strike, 0.4)
            w.sfx.play('whoosh')
            w.cameras.main.shake(300, 0.006)
          }
          const age = tl - v.at
          // it rises out of the floor, then rolls right
          const grow = Math.min(1, age / 0.35)
          const x = this.bx + 120 + Math.max(0, age - 0.2) * 400
          v.img.setVisible(x < ARENA.x + ARENA.w + 200).setX(x).setScale((0.4 + grow * 0.6) / BOSS_K, grow / BOSS_K)
          if (x < ARENA.x + ARENA.w + 200) done = false
          // the front of the wave (about 110 px tall) hits what it meets
          if (grow >= 1 && w.player.x < x && w.player.x > x - 70 && this.heroFeet > this.gy - 110) this.hurt(x)
        }
        return done
      },
      destroy: () => waves.forEach((v) => v.img.destroy()),
    }
  }

  // ---------- the end ----------
  private win() {
    const w = this.w
    this.state = 'won'
    this.attack?.destroy()
    this.attack = null
    w.controls.locked = true
    for (const b of this.babies) this.poof(b)
    w.sfx.play('fanfare')
    this.boss.setFrame(BOSS_FRAME.hurt)
    // dizzy stars, then it tips over and fades away
    const stars = [0, 1, 2].map(() => this.add(w.add.image(this.bx, this.gy - 270, 'dizzy-star').setDepth(3)))
    const spin = { a: 0 }
    w.tweens.add({
      targets: spin,
      a: Math.PI * 6,
      duration: 1500,
      onUpdate: () => stars.forEach((st, i) => st.setPosition(this.bx + 4 + Math.cos(spin.a + i * 2.1) * 44, this.gy - 280 + Math.sin(spin.a + i * 2.1) * 10)),
    })
    w.tweens.add({ targets: [this.boss, this.halo, ...this.scrolls].filter(Boolean), angle: -80, alpha: 0, delay: 900, duration: 900, ease: 'Quad.In' })
    w.time.delayedCall(1700, () => {
      w.fx.landPuff(this.bx - 60, this.gy, 1)
      w.cameras.main.shake(200, 0.01)
      stars.forEach((s) => s.setVisible(false))
      // 👑 the crown pops up and flies to the hero
      const crown = this.add(w.add.image(this.bx, this.gy - 200, 'boss-crown').setScale(0.2 / BOSS_K).setDepth(6))
      w.tweens.add({ targets: crown, y: this.gy - 330, scale: 1.4 / BOSS_K, duration: 500, ease: 'Back.Out' })
      w.tweens.add({
        targets: crown,
        x: w.player.x,
        y: w.player.y - 90,
        scale: 0.7 / BOSS_K,
        delay: 900,
        duration: 600,
        ease: 'Cubic.In',
        onComplete: () => {
          w.fx.sparkle(crown.x, crown.y, 18)
          w.sfx.play('chime')
        },
      })
    })
    w.time.delayedCall(3600, () => this.end(true))
  }

  /** 0 hearts in the arena: the boss eats the hero */
  heroDown() {
    if (this.state !== 'fight') return
    const w = this.w
    this.state = 'eaten'
    this.attack?.destroy()
    this.attack = null
    w.warping = true
    w.controls.locked = true
    const body = w.player.body as Phaser.Physics.Arcade.Body
    body.setVelocity(0, 0).setAcceleration(0, 0).setAllowGravity(false)
    this.boss.setFrame(BOSS_FRAME.roar)
    const mouth = { x: this.bx + BOSS_MOUTH.x * BOSS.scale, y: this.gy + BOSS_MOUTH.y * BOSS.scale }
    const img = w.add.image(w.player.x, w.player.y, w.look.texture.key, w.look.frame.name).setFlipX(w.look.flipX).setDepth(1.6)
    w.look.setAlpha(0)
    w.nameTag.setAlpha(0)
    w.sfx.play('whoosh')
    w.tweens.add({
      targets: img,
      x: mouth.x,
      y: mouth.y,
      scale: 0.15,
      angle: 540,
      duration: 650,
      ease: 'Cubic.In',
      onComplete: () => {
        img.destroy()
        this.boss.setFrame(BOSS_FRAME.idle)
        w.sfx.play('gulp')
        w.cameras.main.shake(160, 0.006)
        w.comicWord(this.L.oniGulp, this.bx + 20, this.gy - 330, '#ffd43b', '#5a0d0d', -8)
        w.tweens.add({ targets: this.boss, scaleX: (1.08 * BOSS.scale) / BOSS_K, duration: 140, yoyo: true, repeat: 2, ease: 'Sine.InOut' })
      },
    })
    w.time.delayedCall(1500, () => w.events.emit('bossLost'))
  }

  /** after being eaten: BLEH, the hero lands back on the right */
  private spitOut(then: () => void) {
    const w = this.w
    const mouth = { x: this.bx + BOSS_MOUTH.x * BOSS.scale, y: this.gy + BOSS_MOUTH.y * BOSS.scale }
    const landX = ARENA.x + ARENA.w - 170
    this.boss.setFrame(BOSS_FRAME.strike)
    w.sfx.play('bleh')
    w.comicWord(this.L.oniBleh, this.bx + 40, this.gy - 330, '#b2f2bb', '#2b5a2b', 8)
    const img = w.add.image(mouth.x, mouth.y, w.look.texture.key, w.look.frame.name).setScale(0.3).setDepth(1.6)
    const k = { p: 0 }
    w.tweens.add({
      targets: k,
      p: 1,
      duration: 700,
      onUpdate: () => {
        img.setPosition(Phaser.Math.Linear(mouth.x, landX, k.p), Phaser.Math.Linear(mouth.y, this.gy - HERO_H / 2, k.p) - Math.sin(k.p * Math.PI) * 160)
        img.setScale(0.3 + 0.7 * k.p).setAngle(k.p * 720)
      },
      onComplete: () => {
        img.destroy()
        const body = w.player.body as Phaser.Physics.Arcade.Body
        body.reset(landX, this.gy - HERO_H / 2 - 4)
        body.setAllowGravity(true)
        w.player.setFlipX(true)
        w.look.setAlpha(1)
        w.nameTag.setAlpha(1)
        w.fx.landPuff(landX, this.gy, 0.6)
        w.sfx.play('land')
        then()
      },
    })
  }

  /** "Try again": a fresh fight with the same boss */
  retry() {
    if (this.state !== 'eaten') return
    this.spitOut(() => {
      const w = this.w
      for (const b of this.babies) this.poof(b)
      this.hp = BOSS.hp
      this.asked = []
      this.t = 0
      this.poseUntil = 0
      this.nextSpawn = 1.4
      this.nextAttack = 4.0
      w.heroHp = 2
      w.events.emit('hearts', w.heroHp)
      w.events.emit('boss', { n: this.def.n, hp: this.hp, max: BOSS.hp, color: this.def.color })
      w.warping = false
      w.controls.locked = false
      this.state = 'fight'
    })
  }

  /** "Continue": the round still counts, without the crown */
  giveUp() {
    if (this.state !== 'eaten') return
    this.spitOut(() => this.w.time.delayedCall(400, () => this.end(false)))
  }

  /** test helper / skip: finish the fight now */
  finish(won: boolean) {
    if (this.state === 'over') return
    if (!this.boss) return void this.w.time.delayedCall(100, () => this.finish(won))
    this.end(won)
  }

  /** back to the world: everything of the arena goes, the round screen opens */
  private end(won: boolean) {
    if (this.state === 'over') return
    const w = this.w
    this.state = 'over'
    this.attack?.destroy()
    this.attack = null
    if (w.lockQ?.boss) w.lockQ = null
    w.physics.world.resume()
    const cam = w.cameras.main
    w.controls.locked = true
    cam.fadeOut(260, 10, 8, 20)
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      for (const b of this.babies) {
        b.img.destroy()
        b.heart.destroy()
      }
      this.babies = []
      this.islandCollider?.destroy()
      for (const o of this.objs) o.destroy()
      this.objs = []
      this.islands = []
      removeBossTextures(w, this.def.n)
      w.physics.world.setBounds(0, 0, WORLD_W, WORLD_H)
      cam.setBounds(0, 0, WORLD_W, WORLD_H)
      const body = w.player.body as Phaser.Physics.Arcade.Body
      body.reset(this.saved.x, this.saved.y)
      body.setAllowGravity(true)
      w.look.setAlpha(1)
      w.nameTag.setAlpha(1)
      w.fitCamera()
      cam.startFollow(w.player, true, 0.08, 0.08)
      cam.centerOn(w.player.x, w.player.y)
      cam.fadeIn(300, 10, 8, 20)
      w.warping = false
      w.controls.locked = false
      w.heroHp = 2
      w.events.emit('hearts', w.heroHp)
      w.boss = null
      w.events.emit('bossEnd')
      w.events.emit('roundDone', { ...this.result, crown: won })
    })
  }
}

/** bosses drawn so far (round 6 onward goes around again, harder) */
export const BOSS_ROUNDS = 10

// The giant scrolling world: tilemap (50,000 × 4,000 px), water and
// waterfall, decorations created per chunk near the camera, the player with
// gravity / jumping, the following camera, treasure chests and the magic shot.

import Phaser from 'phaser'
import { CHUNK_COLS, ONE_WAY, PLAYER, TILE, WORLD_H, WORLD_W, type GameLabels } from '../constants'
import { DECO_SIZE, HERO_H, HERO_W, makeHero } from '../textures'
import { generateWorld, zoneAt, type Deco, type WorldData } from '../world/generate'
import { placeChests } from '../world/chests'
import { N5_WORDS, type GameWord } from '../words'
import type { Controls } from '../controls'
import { Effects } from '../effects'
import type { BackgroundScene } from './background-scene'

export interface GameOptions {
  name: string
  color: string
  labels: GameLabels
  seed: number
  /** interface language: which meaning to show for chest words */
  lang: 'en' | 'ja' | 'ne'
}

/** A chest in the world (tests read x / y / opened). */
export interface Chest {
  id: number
  x: number
  y: number
  word: GameWord
  opened: boolean
  img: Phaser.Physics.Arcade.Image
  glow: Phaser.GameObjects.Image
}

const MAGIC = { speed: 900, lifeMs: 650, cooldownMs: 350 }

export class WorldScene extends Phaser.Scene {
  world!: WorldData
  player!: Phaser.Physics.Arcade.Sprite
  /** what you see: follows the physics body, squashes and stretches */
  look!: Phaser.GameObjects.Sprite
  private fx!: Effects
  private wasGround = true
  private lastVy = 0
  private wasWater = false
  private nextDust = 0
  private nextBubble = 0
  private nameTag!: Phaser.GameObjects.Text
  private keys!: {
    left: Phaser.Input.Keyboard.Key[]
    right: Phaser.Input.Keyboard.Key[]
    jump: Phaser.Input.Keyboard.Key[]
    magic: Phaser.Input.Keyboard.Key[]
  }
  chests: Chest[] = []
  /** words collected this visit, newest last */
  backpack: GameWord[] = []
  private orbs!: Phaser.Physics.Arcade.Group
  private lastMagic = -1e9
  private castUntil = 0
  private controls!: Controls
  private lastGround = 0
  private jumpPressedAt = -1e9
  private jumpWasDown = false
  private zoneKey = ''
  private wasUnder = false
  private waterRects: Phaser.Geom.Rectangle[] = []
  private waterSprites: Phaser.GameObjects.TileSprite[] = []
  private falls: Phaser.GameObjects.TileSprite[] = []
  private chunks = new Map<number, Phaser.GameObjects.Image[]>()
  private pool = new Map<string, Phaser.GameObjects.Image[]>()

  constructor() {
    super('world')
  }

  create() {
    const opts = this.registry.get('opts') as GameOptions
    this.controls = this.registry.get('controls') as Controls
    makeHero(this, 'hero-me', opts.color)
    this.world = generateWorld(opts.seed)

    // ---- tilemaps (background walls, then the solid layer) ----
    const backMap = this.make.tilemap({ data: this.world.back, tileWidth: TILE, tileHeight: TILE })
    const backSet = backMap.addTilesetImage('tiles', 'tiles', TILE, TILE, 1, 2)!
    backMap.createLayer(0, backSet, 0, 0)!.setDepth(-5)
    const map = this.make.tilemap({ data: this.world.tiles, tileWidth: TILE, tileHeight: TILE })
    const set = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 1, 2)!
    const layer = map.createLayer(0, set, 0, 0)!.setDepth(0)
    layer.setCollisionByExclusion([-1], true)
    layer.forEachTile((t) => {
      if (ONE_WAY.has(t.index)) t.setCollision(false, false, true, false)
    })

    // ---- water + waterfalls ----
    for (const w of this.world.water) {
      const r = new Phaser.Geom.Rectangle(w.col * TILE, w.row * TILE, w.cols * TILE, w.rows * TILE)
      this.waterRects.push(r)
      this.waterSprites.push(this.add.tileSprite(r.x, r.y, r.width, r.height, 'water').setOrigin(0).setDepth(5))
    }
    for (const f of this.world.waterfalls) {
      const s = this.add
        .tileSprite(f.col * TILE, f.topRow * TILE, TILE * 2, (f.bottomRow - f.topRow) * TILE, 'waterfall')
        .setOrigin(0)
        .setDepth(-1)
        .setAlpha(0.9)
      this.falls.push(s)
      this.add.particles(f.col * TILE + TILE, f.bottomRow * TILE, 'spark', {
        speed: { min: 40, max: 160 },
        angle: { min: 200, max: 340 },
        lifespan: 700,
        gravityY: 300,
        scale: { start: 1, end: 0 },
        quantity: 2,
        frequency: 60,
        alpha: { start: 0.8, end: 0 },
      }).setDepth(6)
    }

    // ---- player ----
    // idle = breathing with a blink now and then
    this.anims.create({ key: 'idle', frames: this.anims.generateFrameNumbers('hero-me', { frames: [0, 0, 1, 1, 0, 0, 1, 1, 0, 2, 0, 1] }), frameRate: 3, repeat: -1 })
    this.anims.create({ key: 'run', frames: this.anims.generateFrameNumbers('hero-me', { start: 3, end: 8 }), frameRate: 14, repeat: -1 })
    this.anims.create({ key: 'jump', frames: [{ key: 'hero-me', frame: 9 }] })
    this.anims.create({ key: 'fall', frames: [{ key: 'hero-me', frame: 10 }] })
    this.anims.create({ key: 'cast', frames: [{ key: 'hero-me', frame: 11 }] })
    if (!this.anims.exists('bird-flap')) this.anims.create({ key: 'bird-flap', frames: this.anims.generateFrameNumbers('bird', { frames: [0, 1] }), frameRate: 7, repeat: -1 })
    this.fx = new Effects(this)
    this.player = this.physics.add.sprite(this.world.spawn.x, this.world.spawn.y, 'hero-me', 0).setVisible(false)
    this.look = this.add.sprite(this.player.x, this.player.y, 'hero-me', 0).setOrigin(0.5, 1).setDepth(2)
    // after physics has moved the body: put the picture + name tag on it
    this.events.on('postupdate', () => {
      this.look.setPosition(this.player.x, this.player.y + HERO_H / 2).setFlipX(this.player.flipX)
      this.nameTag.setPosition(this.player.x, this.player.y - HERO_H / 2 - 2)
    })
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setSize(24, 56).setOffset((HERO_W - 24) / 2, HERO_H - 58)
    body.setMaxVelocity(PLAYER.speed * 1.6, PLAYER.maxFall)
    body.setDragX(PLAYER.accel)
    this.player.setCollideWorldBounds(true)
    this.physics.add.collider(this.player, layer)
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H)

    // ---- treasure chests: open by walking into them or hitting them with magic ----
    const chestGroup = this.physics.add.staticGroup()
    for (const spot of placeChests(this.world, opts.seed)) {
      const img = chestGroup.create(spot.x, spot.y - 21, 'chest') as Phaser.Physics.Arcade.Image
      img.setDepth(1).setData('id', spot.id)
      const glow = this.fx.chestIdle(img)
      this.chests.push({ id: spot.id, x: spot.x, y: spot.y, word: N5_WORDS[spot.word], opened: false, img, glow })
    }
    this.orbs = this.physics.add.group({ allowGravity: false })
    this.physics.add.overlap(this.player, chestGroup, (_p, c) => this.openChest((c as Phaser.GameObjects.Image).getData('id')))
    this.physics.add.overlap(this.orbs, chestGroup, (o, c) => {
      const id = (c as Phaser.GameObjects.Image).getData('id') as number
      if (this.chests[id].opened) return
      this.removeOrb(o as Phaser.GameObjects.Image)
      this.openChest(id)
    })
    this.physics.add.collider(this.orbs, layer, (o) => this.popOrb(o as Phaser.GameObjects.Image))
    this.nameTag = this.add
      .text(0, 0, opts.name, { fontFamily: 'sans-serif', fontSize: '14px', color: '#ffffff', stroke: '#1b1b1b', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(3)

    // ---- camera: follows the player inside the world's edges ----
    const cam = this.cameras.main
    cam.setBounds(0, 0, WORLD_W, WORLD_H)
    cam.startFollow(this.player, true, 0.1, 0.1)
    cam.setRoundPixels(true)
    this.fitCamera()
    this.scale.on('resize', this.fitCamera, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.fitCamera, this))

    // ---- keyboard ----
    const kb = this.input.keyboard!
    const K = Phaser.Input.Keyboard.KeyCodes
    this.keys = {
      left: [kb.addKey(K.A), kb.addKey(K.LEFT)],
      right: [kb.addKey(K.D), kb.addKey(K.RIGHT)],
      jump: [kb.addKey(K.SPACE), kb.addKey(K.W), kb.addKey(K.UP)],
      magic: [kb.addKey(K.F), kb.addKey(K.X)],
    }
    for (const k of this.keys.magic) k.on('down', () => this.controls.magicTaps++)

    this.updateChunks()
  }

  /** Show about 800 world pixels of height (more on big screens), never the whole world. */
  private fitCamera() {
    const cam = this.cameras.main
    const { width, height } = this.scale
    cam.setSize(width, height)
    const zoom = Phaser.Math.Clamp(height / 800, 0.6, 1.4)
    cam.setZoom(zoom)
    cam.setDeadzone(width * 0.12 / zoom, height * 0.18 / zoom)
  }

  /** Shoot a magic orb the way the player is facing. */
  private fireMagic(time: number) {
    if (time - this.lastMagic < MAGIC.cooldownMs) return
    this.lastMagic = time
    this.castUntil = time + 220
    const dir = this.player.flipX ? -1 : 1
    const orb = this.orbs.create(this.player.x + dir * 34, this.player.y - 4, 'orb') as Phaser.Physics.Arcade.Image
    orb.setDepth(4).setBlendMode(Phaser.BlendModes.ADD)
    ;(orb.body as Phaser.Physics.Arcade.Body).setCircle(10, 4, 4).setVelocityX(dir * MAGIC.speed)
    this.tweens.add({ targets: orb, scale: { from: 0.8, to: 1.25 }, yoyo: true, repeat: -1, duration: 120 })
    this.fx.orbTrail(orb)
    this.time.delayedCall(MAGIC.lifeMs, () => this.popOrb(orb))
    this.events.emit('magic')
  }

  private popOrb(orb: Phaser.GameObjects.Image) {
    if (!orb.active) return
    const burst = this.add.particles(orb.x, orb.y, 'spark', {
      speed: { min: 60, max: 200 },
      lifespan: 350,
      scale: { start: 0.9, end: 0 },
      tint: 0xb197fc,
      quantity: 10,
      emitting: false,
    }).setDepth(4)
    burst.explode(10)
    this.time.delayedCall(400, () => burst.destroy())
    this.removeOrb(orb)
  }

  private removeOrb(orb: Phaser.GameObjects.Image) {
    this.tweens.killTweensOf(orb)
    orb.destroy()
  }

  /** Open a chest: lid opens, its word floats up and flies into the backpack. */
  openChest(id: number) {
    const chest = this.chests[id]
    if (!chest || chest.opened) return
    chest.opened = true
    chest.img.setTexture('chest-open')
    this.fx.chestOpen(chest.img, chest.glow, chest.y - 21)
    this.backpack.push(chest.word)
    const word = this.add
      .text(chest.x, chest.y - 50, chest.word.jp, {
        fontFamily: 'sans-serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#fff3bf',
        stroke: '#5f3dc4',
        strokeThickness: 6,
      })
      .setOrigin(0.5, 1)
      .setDepth(7)
    this.tweens.add({
      targets: word,
      y: chest.y - 110,
      duration: 500,
      ease: 'Back.Out',
      onComplete: () =>
        this.tweens.add({
          targets: word,
          x: () => this.player.x,
          y: () => this.player.y - 20,
          scale: 0.3,
          alpha: 0.2,
          delay: 250,
          duration: 450,
          ease: 'Cubic.In',
          onComplete: () => word.destroy(),
        }),
    })
    const sparkle = this.add.particles(chest.x, chest.y - 30, 'spark', {
      speed: { min: 80, max: 260 },
      angle: { min: 200, max: 340 },
      lifespan: 600,
      gravityY: 400,
      scale: { start: 1.2, end: 0 },
      tint: [0xffd43b, 0xffffff, 0xb197fc],
      emitting: false,
    }).setDepth(6)
    sparkle.explode(24)
    this.time.delayedCall(700, () => sparkle.destroy())
    this.events.emit('collect', chest.word, this.backpack.length)
  }

  /** Squash / stretch the picture (not the physics body), then spring back. */
  private squash(sx: number, sy: number) {
    this.tweens.killTweensOf(this.look)
    this.look.setScale(sx, sy)
    this.tweens.add({ targets: this.look, scaleX: 1, scaleY: 1, duration: 220, ease: 'Back.Out' })
  }

  private inWater(): boolean {
    const b = this.player.body as Phaser.Physics.Arcade.Body
    return this.waterRects.some((r) => r.contains(b.center.x, b.center.y))
  }

  // ---- decorations: only the chunks near the camera exist ----
  private takeImage(key: string): Phaser.GameObjects.Image {
    const list = this.pool.get(key)
    const img = list?.pop()
    if (img) return img.setActive(true).setVisible(true)
    return this.add.image(0, 0, key)
  }

  private updateChunks() {
    const view = this.cameras.main.worldView
    const chunkPx = CHUNK_COLS * TILE
    const first = Math.max(0, Math.floor((view.x - 600) / chunkPx))
    const last = Math.min(this.world.decos.length - 1, Math.floor((view.right + 600) / chunkPx))
    for (const [i, imgs] of this.chunks) {
      if (i < first || i > last) {
        for (const img of imgs) {
          img.setActive(false).setVisible(false)
          const key = img.texture.key
          if (!this.pool.has(key)) this.pool.set(key, [])
          this.pool.get(key)!.push(img)
        }
        this.chunks.delete(i)
      }
    }
    for (let i = first; i <= last; i++) {
      if (this.chunks.has(i)) continue
      const imgs = this.world.decos[i].map((d: Deco) => {
        const img = this.takeImage(`deco-${d.kind}`)
        const [, h] = DECO_SIZE[d.kind]
        img
          .setOrigin(0.5, 1)
          .setPosition(d.x, d.y + (d.kind === 'boat' ? 6 : 2))
          .setScale(d.scale)
          .setFlipX(d.flip)
          .setDepth(d.kind === 'house' || d.kind === 'torii' ? -2 : d.kind === 'flower' || d.kind === 'crop' ? 1 : -1)
          .setTint(d.tint ?? 0xffffff)
        if (d.kind === 'house') img.setDisplaySize(DECO_SIZE.house[0] * d.scale, h)
        return img
      })
      this.chunks.set(i, imgs)
    }
  }

  update(time: number, dtMs: number) {
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const opts = this.registry.get('opts') as GameOptions
    const down = (ks: Phaser.Input.Keyboard.Key[]) => ks.some((k) => k.isDown)
    let dir = (down(this.keys.right) ? 1 : 0) - (down(this.keys.left) ? 1 : 0)
    if (dir === 0 && Math.abs(this.controls.touchX) > 0.2) dir = this.controls.touchX
    const jumpDown = down(this.keys.jump) || this.controls.touchJump
    const water = this.inWater()

    // run (accelerate, then drag stops you)
    body.setAccelerationX(dir * PLAYER.accel * (water ? 0.5 : 1))
    const max = PLAYER.speed * (water ? 0.55 : 1) * Math.max(0.35, Math.abs(dir) || 1)
    if (Math.abs(body.velocity.x) > max) body.setVelocityX(Math.sign(body.velocity.x) * max)
    if (dir !== 0) this.player.setFlipX(dir < 0)

    // jump: coyote time + jump buffer + shorter jump when released early
    const onGround = body.blocked.down || body.touching.down
    if (onGround) this.lastGround = time
    if (jumpDown && !this.jumpWasDown) this.jumpPressedAt = time
    if (water) {
      body.setGravityY(-PLAYER.gravity * 0.7)
      if (body.velocity.y > 160) body.setVelocityY(160)
      if (jumpDown && !this.jumpWasDown) body.setVelocityY(-PLAYER.jump * 0.55)
    } else {
      body.setGravityY(0)
      if (time - this.jumpPressedAt < PLAYER.bufferMs && time - this.lastGround < PLAYER.coyoteMs) {
        body.setVelocityY(-PLAYER.jump)
        this.squash(0.82, 1.18)
        this.jumpPressedAt = -1e9
        this.lastGround = -1e9
      }
      if (!jumpDown && body.velocity.y < -PLAYER.jump * 0.45) body.setVelocityY(-PLAYER.jump * 0.45)
    }
    this.jumpWasDown = jumpDown

    // magic: one shot per press (holding repeats after the cooldown)
    const magicDown = down(this.keys.magic) || this.controls.touchMagic
    if (this.controls.magicTaps > 0 || (magicDown && time - this.lastMagic > MAGIC.cooldownMs * 2)) {
      if (time - this.lastMagic >= MAGIC.cooldownMs) {
        this.controls.magicTaps = 0
        this.fireMagic(time)
      }
    }

    // animation
    // landing puff + squash, running dust, water splash + bubbles
    const feetY = this.player.y + HERO_H / 2 - 2
    if (onGround && !this.wasGround && this.lastVy > 300) {
      this.fx.landPuff(this.player.x, feetY, Math.min(1, this.lastVy / PLAYER.maxFall))
      this.squash(1.22, 0.8)
    }
    if (onGround && Math.abs(body.velocity.x) > 200 && time > this.nextDust) {
      this.nextDust = time + 110
      this.fx.runDust(this.player.x - Math.sign(body.velocity.x) * 10, feetY)
    }
    if (water && !this.wasWater && this.lastVy > 120) {
      const r = this.waterRects.find((q) => q.contains(body.center.x, body.center.y))
      if (r) this.fx.splash(this.player.x, r.y)
    }
    if (water && time > this.nextBubble) {
      this.nextBubble = time + 650
      this.fx.bubble(this.player.x + (this.player.flipX ? -12 : 12), this.player.y - 20)
    }
    this.wasGround = onGround
    this.wasWater = water
    this.lastVy = body.velocity.y

    const anim = time < this.castUntil ? 'cast' : !onGround ? (body.velocity.y < 0 ? 'jump' : 'fall') : Math.abs(body.velocity.x) > 20 ? 'run' : 'idle'
    if (this.look.anims.currentAnim?.key !== anim) this.look.play(anim, true)

    // water + waterfall motion
    for (const w of this.waterSprites) w.tilePositionX += dtMs * 0.03
    for (const f of this.falls) f.tilePositionY -= dtMs * 0.45

    this.updateChunks()

    // zone + underground → HUD banner and sky colour
    const col = Phaser.Math.Clamp(Math.floor(this.player.x / TILE), 0, this.world.surface.length - 1)
    const zone = zoneAt(col)
    const under = this.player.y > (this.world.surface[col] + 3) * TILE
    const bg = this.scene.get('bg') as BackgroundScene
    this.fx.update(time, zone.key, under)
    if (zone.key !== this.zoneKey || under !== this.wasUnder) {
      this.zoneKey = zone.key
      this.wasUnder = under
      bg.setSky(under ? 0x2b2438 : zone.sky)
      this.events.emit('zone', under ? opts.labels.underground : opts.labels[`zone_${zone.key}`])
    }
  }
}

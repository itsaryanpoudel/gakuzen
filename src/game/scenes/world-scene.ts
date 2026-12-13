// The giant scrolling world: tilemap (50,000 × 4,000 px), water and
// waterfall, decorations created per chunk near the camera, the player with
// gravity / jumping, and the following camera.

import Phaser from 'phaser'
import { CHUNK_COLS, ONE_WAY, PLAYER, TILE, WORLD_H, WORLD_W, type GameLabels } from '../constants'
import { DECO_SIZE, HERO_H, HERO_W, makeHero } from '../textures'
import { generateWorld, zoneAt, type Deco, type WorldData } from '../world/generate'
import type { Controls } from '../controls'
import type { BackgroundScene } from './background-scene'

export interface GameOptions {
  name: string
  color: string
  labels: GameLabels
  seed: number
}

export class WorldScene extends Phaser.Scene {
  world!: WorldData
  player!: Phaser.Physics.Arcade.Sprite
  private nameTag!: Phaser.GameObjects.Text
  private keys!: {
    left: Phaser.Input.Keyboard.Key[]
    right: Phaser.Input.Keyboard.Key[]
    jump: Phaser.Input.Keyboard.Key[]
  }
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
    this.anims.create({ key: 'idle', frames: this.anims.generateFrameNumbers('hero-me', { frames: [0, 1] }), frameRate: 2, repeat: -1 })
    this.anims.create({ key: 'run', frames: this.anims.generateFrameNumbers('hero-me', { frames: [2, 3, 4, 5] }), frameRate: 12, repeat: -1 })
    this.anims.create({ key: 'jump', frames: [{ key: 'hero-me', frame: 6 }] })
    this.anims.create({ key: 'fall', frames: [{ key: 'hero-me', frame: 7 }] })
    this.player = this.physics.add.sprite(this.world.spawn.x, this.world.spawn.y, 'hero-me', 0).setDepth(2)
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setSize(24, 56).setOffset((HERO_W - 24) / 2, HERO_H - 58)
    body.setMaxVelocity(PLAYER.speed * 1.6, PLAYER.maxFall)
    body.setDragX(PLAYER.accel)
    this.player.setCollideWorldBounds(true)
    this.physics.add.collider(this.player, layer)
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H)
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
    }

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
        this.jumpPressedAt = -1e9
        this.lastGround = -1e9
      }
      if (!jumpDown && body.velocity.y < -PLAYER.jump * 0.45) body.setVelocityY(-PLAYER.jump * 0.45)
    }
    this.jumpWasDown = jumpDown

    // animation
    const anim = !onGround ? (body.velocity.y < 0 ? 'jump' : 'fall') : Math.abs(body.velocity.x) > 20 ? 'run' : 'idle'
    if (this.player.anims.currentAnim?.key !== anim) this.player.play(anim, true)
    this.nameTag.setPosition(this.player.x, this.player.y - HERO_H / 2 - 4)

    // water + waterfall motion
    for (const w of this.waterSprites) w.tilePositionX += dtMs * 0.03
    for (const f of this.falls) f.tilePositionY -= dtMs * 0.45

    this.updateChunks()

    // zone + underground → HUD banner and sky colour
    const col = Phaser.Math.Clamp(Math.floor(this.player.x / TILE), 0, this.world.surface.length - 1)
    const zone = zoneAt(col)
    const under = this.player.y > (this.world.surface[col] + 3) * TILE
    const bg = this.scene.get('bg') as BackgroundScene
    if (zone.key !== this.zoneKey || under !== this.wasUnder) {
      this.zoneKey = zone.key
      this.wasUnder = under
      bg.setSky(under ? 0x2b2438 : zone.sky)
      this.events.emit('zone', under ? opts.labels.underground : opts.labels[`zone_${zone.key}`])
    }
  }
}

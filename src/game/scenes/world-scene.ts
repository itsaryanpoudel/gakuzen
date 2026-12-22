// The giant scrolling world: tilemap (50,000 × 4,000 px), water and
// waterfall, decorations created per chunk near the camera, the player with
// gravity / jumping, the following camera, the magic shot, and the sentence
// puzzle: each round hides the 3 missing words (+ wrong words) in chests;
// bring them in the bag to any of the 4 Energy Gates (beat its 2 guard oni first).

import Phaser from 'phaser'
import { CHUNK_COLS, CHUNK_ROWS, ONE_WAY, PLAYER, TILE, WORLD_H, WORLD_W, type GameLabels } from '../constants'
import { DECO_SIZE, HERO_H, HERO_W, ONI_EAT, oniEatKey } from '../textures'
import { dprOf, view } from '../view'
import { GLOW, HERO_S, ensureHero, heroTex, isHero, magicAdd, magicGlow, magicTint, orbTex, partTex } from '../hero-art'
import type { HeroKind } from '../constants'
import { CHUNKS_X, CHUNKS_Y, generateWorld, zoneAt, type Deco, type WorldData } from '../world/generate'
import { placeChests, type ChestSpot } from '../world/chests'
import { placeGates, type GateSpot } from '../world/gates'
import { EBALL_TINT, EnergyGate, GATE_COLORS, GATE_DOOR, eballKey } from '../gate-art'
import { BAG_SIZE, HINT_AFTER_MS, buildRound, lockQuestion, starsFor, type GameWord, type LockQuestion, type Round } from '../puzzles'
import { rng } from '../world/generate'
import { RACE_EMOJI, type GhostPos, type RaceMagic, type RaceNet, type RaceState } from '../race'
import type { Controls } from '../controls'
import type { GameSettings } from '../settings'
import type { GameSound } from '../sound'
import { Effects } from '../effects'
import { terrainData, tuftData, HD } from '../terrain-art'
import { THEMES, themeFor } from '../themes'
import { playJutsu } from '../jutsu-fx'
import { BossFight } from '../boss'
import { SAVE_VERSION, type GameSave, type SavedOni, type SavedRound } from '../save'
import { CHUTE, TRICK, makeParachuteTexture, pickTrick, trickPose, type Trick } from '../hero-moves'
import type { BackgroundScene } from './background-scene'

export interface GameOptions {
  name: string
  /** the hero's unique name (0047); null until the player chooses one */
  heroName: string | null
  /** open the page's multiplayer race lobby */
  openRace?: () => void
  /** open the page's "Name your hero" box; done(name) after a save */
  askName?: (done: (name: string) => void) => void
  color: string
  labels: GameLabels
  seed: number
  /** interface language: which meaning to show for words / sentences */
  lang: 'en' | 'ja' | 'ne'
  /** leave the game (← Back to Gakuzen in the start menu) */
  exit?: () => void
  /** told when a game starts (the page's top button then means ← Menu) */
  onPlay?: () => void
  /** 💾 the player's saved solo game on this map (0054), shown as ▶ Continue */
  save?: GameSave | null
  /** 💾 a new snapshot of the solo game (the page keeps it on the device + the server) */
  onSave?: (s: GameSave) => void
  /** 💾 "New game": forget the saved game */
  clearSave?: () => void
}

/** 👹 An oni (solo only): guards a chest or an Energy Gate, or roams. Magic hits defeat it for the round. */
export interface Oni {
  img: Phaser.Physics.Arcade.Image
  pips: Phaser.GameObjects.Text
  /** the chest it guards (-1 = none) */
  chest: number
  /** the Energy Gate it guards (-1 = none): gate guards throw energy balls */
  gate: number
  hp: number
  /** full hearts (3 for chest oni and roamers, 4 for gate guards) */
  max: number
  /** gate guards: the next energy ball (scene time) and the one growing in its hand */
  nextShot: number
  charge: Phaser.GameObjects.Image | null
  chargeAt: number
  dead: boolean
  /** patrol: walks between minX and maxX beside its chest */
  minX: number
  maxX: number
  dir: number
  /** standing still (on guard) until this time */
  waitUntil: number
  /** knocked back by magic: no walking until this time */
  stunUntil: number
  nextPuff: number
}

/** ⛩️ An Energy Gate: fill in the sentences here once its 2 guards are beaten (always open in a race). */
export interface Gate {
  spot: GateSpot
  art: EnergyGate
  /** the doorway: stand in it to answer */
  rect: Phaser.Geom.Rectangle
  open: boolean
  label: Phaser.GameObjects.Text
}

/** ❤️ hero hearts (solo); gate guards: hearts, energy-ball speed, how near you must be */
export const HERO_HEARTS = 2
/** safe time (ms) at the start of a new round: nothing can hit the hero */
export const ROUND_SAFE_MS = 3500
export const GUARD = { hp: 4, ballSpeed: 250, range: 460, chargeMs: 550, gapMs: 2300, ballLifeMs: 3200, hurtSafeMs: 1500 }

/** A chest in this round (tests read x / y / opened / word). */
export interface Chest {
  id: number
  x: number
  y: number
  word: GameWord
  opened: boolean
  img: Phaser.Physics.Arcade.Image
  glow: Phaser.GameObjects.Image
  /** just dropped back: don't reopen until the player steps away */
  hold?: boolean
  /** 🔒 opens only after a quick reading question */
  locked?: boolean
  /** wrong answer: stays shut until this time */
  lockUntil?: number
  /** ✋ "Leave it" pressed: can't open again until this time (no accidental re-taps) */
  leaveUntil?: number
  /** the small countdown shown on the chest while it waits */
  leaveTag?: Phaser.GameObjects.Text
  /** race: the chest's number on the server (right word w copy c = w*10+c, wrong words 100+) */
  sid?: number
  /** race: taken by another player (their slot) */
  other?: number
  /** race: asking the server right now */
  pending?: boolean
}

/** Another player's hero in a race. */
interface Ghost {
  look: Phaser.GameObjects.Sprite
  tag: Phaser.GameObjects.Text
  tx: number
  ty: number
  /** frozen until (this device's time, ms) and the ice on them */
  iceUntil?: number
  ice?: Phaser.GameObjects.Image
}

/** A Kanji door in the world: answer to open (from the far side it opens by itself). */
interface KDoor {
  img: Phaser.GameObjects.Image
  x: number
  open: boolean
  until: number
}

/** freeze attacks: 5 s frozen, then 3 s shield; one shot every 8 s */
const ICE = { ms: 5000, shieldMs: 3000, coolMs: 8000 }

// magic flies 450 px/s for 2.6 s (about 23 tiles), slow enough to see it
// coming and dodge. In a race a freeze only counts in the first 1.3 s
// (about one screen), so nobody can freeze a racer they cannot see.
/** chests are drawn 57 × 55: their middle sits this far above the ground */
const CHEST_UP = 27
/** ✋ after "Leave it" a chest stays shut this long */
export const LEAVE_WAIT_MS = 5000
/** 👹😋 the oni-eats-the-hero moments (ms from the touch): swallowed, turns green, sick, spits out, hero lands, can move again */
const ONI_EAT_MS = { gulp: 380, green: 1000, sick: 1350, bleh: 1950, land: 2400, done: 2700 }
const MAGIC = { speed: 450, lifeMs: 2600, cooldownMs: 350, freezeMs: 1300 }
// 🎯 charge shot: hold the magic button; after `fullMs` a big orb is ready
// (twice as big, a bit slower, same reach, 2 hits on an oni, harder to jump
// over in a race). Letting go earlier shoots a normal orb. A big shot needs
// `restMs` before the next one. Charging shows from `showMs` held.
export const CHARGE = { showMs: 180, fullMs: 1000, scale: 2.2, speed: 0.8, restMs: 1500 }
// 🥷 jutsu: vanish (animation chosen in Settings) and reappear up to 8 tiles ahead (through thin
// walls or past an oni), then wait 8 s before the next one
export const JUTSU = { tiles: 8, cooldownMs: 8000 }

export class WorldScene extends Phaser.Scene {
  world!: WorldData
  player!: Phaser.Physics.Arcade.Sprite
  /** what you see: follows the physics body, squashes and stretches */
  look!: Phaser.GameObjects.Sprite
  fx!: Effects
  private wasGround = true
  private lastVy = 0
  // 🤸 a random trick on every full jump; 🪂 a parachute after a long fall
  trick: { kind: Trick; start: number; dir: number } | null = null
  private lastTrick: Trick | null = null
  private jumpAt = -1e9
  private trickPending = false
  private nextTrail = 0
  chute!: Phaser.GameObjects.Image
  chuteOpen = false
  private fallTop = 0
  private chuteVy = 0
  private wasWater = false
  private nextDust = 0
  private nextBubble = 0
  nameTag!: Phaser.GameObjects.Text
  private keys!: {
    left: Phaser.Input.Keyboard.Key[]
    right: Phaser.Input.Keyboard.Key[]
    jump: Phaser.Input.Keyboard.Key[]
    magic: Phaser.Input.Keyboard.Key[]
  }
  chests: Chest[] = []
  /** multiplayer race (null = playing alone) */
  race: RaceNet | null = null
  /** race: this device's time when the race starts (after 3-2-1) */
  raceGo = 0
  private raceLive = false
  raceFinished = false
  raceOver = false
  ghosts = new Map<number, Ghost>()
  private nextPos = 0
  private bubbles = new Map<number, Phaser.GameObjects.Text>()
  /** the bag: up to BAG_SIZE words, newest last */
  backpack: GameWord[] = []
  round!: Round
  roundIndex = 0
  filled = [false, false, false]
  mistakes = 0
  roundStart = 0
  /** ⛩️ the 4 Energy Gates (tests read them) */
  gates: Gate[] = []
  /** ❤️ the hero's hearts (solo): an energy ball takes one, 0 = back to the start */
  heroHp = HERO_HEARTS
  hurtUntil = 0
  private balls!: Phaser.Physics.Arcade.Group
  /** the guarded gate the player is standing in (-1 = none) */
  private inSealed = -1
  /** 🥷 the next jutsu is ready at this time (scene time) */
  jutsuReadyAt = 0
  /** 🥷 in the middle of a jutsu animation: no moving */
  jutsuBusy = false
  /** standing in an open Energy Gate (the HUD shows a button to answer) */
  atDoor = false
  private spots: ChestSpot[] = []
  private chestGroup!: Phaser.Physics.Arcade.StaticGroup
  private arrow!: Phaser.GameObjects.Image
  private lastFullMsg = 0
  /** the open lock question (the HUD shows it) */
  lockQ: (LockQuestion & { chest?: number; door?: number; ice?: boolean; boss?: boolean }) | null = null
  /** 👹 the boss fight after a solo round (null = none) */
  boss: BossFight | null = null
  /** 🎨 background theme (index into THEMES) */
  themeIndex = 0
  /** the chest whose "what's inside" popup is open (nothing is taken yet) */
  peek: number | null = null
  /** the chest the hero is standing at (its "Tap to open" button shows) */
  nearChest: number | null = null
  private nearRing!: Phaser.GameObjects.Image
  /** Kanji doors (tests read them) */
  doors: KDoor[] = []
  /** race freeze: I am frozen until (scene time) / shielded until */
  frozenUntil = 0
  private shieldUntil = 0
  private myIce?: Phaser.GameObjects.Image
  private nextShot = 0
  /** last freeze time (server ms) seen per slot, so each freeze shows once */
  private iceSeen = new Map<number, number>()
  /** 👹 oni guards of this round (solo only) */
  onis: Oni[] = []
  private oniGroup!: Phaser.Physics.Arcade.StaticGroup
  private oniSafeUntil = 0
  orbs!: Phaser.Physics.Arcade.Group
  private lastMagic = -1e9
  private castUntil = 0
  /** 🎯 when the magic button went down (0 = not held) */
  private chargeFrom = 0
  /** 🎯 the glow in the hero's hand while charging */
  private chargeFx: Phaser.GameObjects.GameObject[] = []
  private chargeFull = false
  private nextStep = 0
  get sfx() {
    return this.registry.get('sound') as GameSound
  }
  /** true while the start menu is open */
  attract = false
  private landUntil = 0
  private pantUntil = 0
  private runSince = 0
  private stillSince = 0
  private fidget = 0
  controls!: Controls
  private lastGround = 0
  private jumpPressedAt = -1e9
  private jumpWasDown = false
  private zoneKey = ''
  private wasUnder = false
  private waterRects: Phaser.Geom.Rectangle[] = []
  private waterSprites: Phaser.GameObjects.TileSprite[] = []
  private lavaRects: Phaser.Geom.Rectangle[] = []
  private lavaSprites: Phaser.GameObjects.TileSprite[] = []
  /** last place the player stood safely (lava sends you back here) */
  private safe = { x: 0, y: 0 }
  private burnedAt = 0
  private falls: Phaser.GameObjects.TileSprite[] = []
  private chunks = new Map<number, Phaser.GameObjects.Image[]>()
  /** windmill sails that are on screen (turned every frame) */
  private spinning = new Set<Phaser.GameObjects.Image>()
  /** gold coins per chunk (collected ones are removed) */
  private coinChunks = new Map<number, Phaser.GameObjects.Image[]>()
  /** gold coins picked up this visit */
  coinCount = 0
  /** 💾 which coins (number in the map's coin list) were picked up */
  private coinsGot = new Set<number>()
  /** 💾 came back from a saved game (the HUD says "Resumed…") */
  resumed = false
  /** 💾 a race was played in this game: it is not saved any more */
  private raced = false
  /** the round's boss is beaten (or given up): the next save starts the next round */
  private roundOver = false
  private playing = false
  private saveDirty = false
  private nextSave = 0
  private savedAt = { x: 0, y: 0 }
  /** the chests that were locked when the round began */
  private lockedAtStart = new Set<number>()
  private pool = new Map<string, Phaser.GameObjects.Image[]>()

  constructor() {
    super('world')
  }

  create() {
    const opts = this.registry.get('opts') as GameOptions
    this.controls = this.registry.get('controls') as Controls
    // only the chosen hero's pictures are made (20 sheets would use a lot of memory)
    ensureHero(this, this.hero, opts.color)
    // the physics body keeps its own blank 72 × 104 picture (the hero pictures are painted at 2×)
    if (!this.textures.exists('hero-body')) this.textures.createCanvas('hero-body', HERO_W, HERO_H)
    this.world = generateWorld(opts.seed)
    // 🎨 the background theme comes from the same seed (racers share it)
    this.themeIndex = themeFor(opts.seed)
    const bgScene = this.scene.get('bg') as BackgroundScene
    bgScene.setTheme(this.themeIndex)

    // ---- tilemaps (background walls, then the solid layer) ----
    // The collision layer is invisible; painted 2× tiles are shown instead
    // (terrain-art.ts), so the look never changes how the ground behaves.
    const tiles = this.world.tiles
    const hdLayer = (data: number[][], key: string, depth: number) => {
      const m = this.make.tilemap({ data, tileWidth: HD, tileHeight: HD, insertNull: true })
      return m.createLayer(0, m.addTilesetImage(key, key, HD, HD, 2, 4)!, 0, 0)!.setScale(TILE / HD).setDepth(depth)
    }
    hdLayer(terrainData(this.world.back, (r, c) => tiles[r][c] < 0), 'terrain', -5).forEachTile((t) => {
      if (t && t.index >= 0) t.tint = 0xc9c4d2
    })
    const map = this.make.tilemap({ data: tiles, tileWidth: TILE, tileHeight: TILE })
    const set = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 1, 2)!
    const layer = map.createLayer(0, set, 0, 0)!.setDepth(0).setVisible(false)
    layer.setCollisionByExclusion([-1], true)
    layer.forEachTile((t) => {
      if (ONE_WAY.has(t.index)) t.setCollision(false, false, true, false)
    })
    hdLayer(terrainData(tiles), 'terrain', 0)
    const wet = (r: number, c: number) =>
      [...this.world.water, ...this.world.lava].some((w) => c >= w.col && c < w.col + w.cols && r >= w.row - 1 && r < w.row + w.rows)
    hdLayer(tuftData(tiles, wet), 'tufts', 0.5)

    // ---- gold coins ----
    this.world.coins.forEach((c, ci) => {
      const i = Math.floor(c.x / (CHUNK_COLS * TILE))
      if (!this.coinChunks.has(i)) this.coinChunks.set(i, [])
      this.coinChunks.get(i)!.push(this.add.image(c.x, c.y, 'gold').setDepth(2).setData('ci', ci))
    })
    // ---- water + waterfalls ----
    for (const w of this.world.water) {
      const r = new Phaser.Geom.Rectangle(w.col * TILE, w.row * TILE, w.cols * TILE, w.rows * TILE)
      this.waterRects.push(r)
      this.waterSprites.push(this.add.tileSprite(r.x, r.y, r.width, r.height, 'water').setOrigin(0).setDepth(5))
    }
    for (const l of this.world.lava) {
      const r = new Phaser.Geom.Rectangle(l.col * TILE, l.row * TILE + 14, l.cols * TILE, l.rows * TILE - 14)
      this.lavaRects.push(r)
      this.lavaSprites.push(this.add.tileSprite(r.x, r.y, r.width, r.height, 'lava').setOrigin(0).setDepth(5).setTileScale(1, r.height / 100))
      this.add.image(r.centerX, r.y, 'glow').setScale(Math.max(1.5, l.cols * 0.7), 1.4).setTint(0xff6a00).setAlpha(0.55).setDepth(4).setBlendMode(Phaser.BlendModes.ADD)
      this.add.particles(r.x, r.y, 'spark', {
        x: { min: 0, max: r.width },
        speedY: { min: -140, max: -60 },
        lifespan: 800,
        scale: { start: 0.9, end: 0 },
        tint: [0xffd43b, 0xff6a00],
        frequency: 220,
        alpha: { start: 0.9, end: 0 },
      }).setDepth(6)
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
    this.buildHeroAnims()
    if (!this.anims.exists('bird-flap')) this.anims.create({ key: 'bird-flap', frames: this.anims.generateFrameNumbers('bird', { frames: [0, 1] }), frameRate: 7, repeat: -1 })
    this.fx = new Effects(this)
    this.player = this.physics.add.sprite(this.world.spawn.x, this.world.spawn.y, 'hero-body').setVisible(false)
    this.look = this.add.sprite(this.player.x, this.player.y, this.heroKey, 0).setOrigin(0.5, 1).setScale(HERO_S).setDepth(2)
    makeParachuteTexture(this)
    this.chute = this.add.image(this.player.x, this.player.y, 'parachute').setOrigin(0.5, 1).setDepth(1.98).setScale(0.5).setVisible(false)
    // soft contact shadow under the feet (2.5D look; fades when in the air)
    const feetShadow = this.add.image(this.player.x, this.player.y, 'soft-shadow').setDepth(1.95)
    // after physics has moved the body: put the picture + name tag on it
    this.events.on('postupdate', () => {
      const onGround = (this.player.body as Phaser.Physics.Arcade.Body).blocked.down
      feetShadow.setPosition(this.player.x, this.player.y + HERO_H / 2 - 4).setAlpha(onGround && this.look.visible ? 0.5 : 0).setVisible(this.look.visible)
      // during a trick the picture turns around its middle, not its feet
      this.look.setPosition(this.player.x, this.player.y + (this.trick ? 0 : HERO_H / 2)).setFlipX(this.player.flipX)
      if (this.chute.visible) this.chute.setPosition(this.player.x, this.player.y + CHUTE.hangY)
      // under the parachute the name sits above the canopy
      this.nameTag.setPosition(this.player.x, this.player.y - HERO_H / 2 - 2 - (this.chute.visible ? 92 : 0))
    })
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setSize(26, 86).setOffset((HERO_W - 26) / 2, HERO_H - 88)
    body.setMaxVelocity(PLAYER.speed * 1.6, PLAYER.maxFall)
    body.setDragX(PLAYER.accel)
    this.player.setCollideWorldBounds(true)
    this.physics.add.collider(this.player, layer)
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H)

    // ---- treasure chests: standing next to one shows a "Tap to open" button
    // (nothing pops up by itself); magic opens one from a distance ----
    const chestGroup = (this.chestGroup = this.physics.add.staticGroup())
    this.spots = placeChests(this.world, opts.seed)
    this.orbs = this.physics.add.group({ allowGravity: false })
    // a soft gold ring under the chest you are standing at
    this.nearRing = this.add.image(0, 0, 'gate-ring').setTint(0xffd43b).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.9).setVisible(false)
    this.physics.add.overlap(this.orbs, chestGroup, (o, c) => {
      const id = (c as Phaser.GameObjects.Image).getData('id') as number
      // a guarded chest lets magic fly past to the oni
      if (this.chests[id].opened || this.guarded(id)) return
      this.removeOrb(o as Phaser.GameObjects.Image)
      this.openChest(id)
    })
    this.physics.add.collider(this.orbs, layer, (o) => this.popOrb(o as Phaser.GameObjects.Image))
    // 👹 oni guards: touching one makes it eat you (and spit you out), 3 magic hits defeat it
    this.oniGroup = this.physics.add.staticGroup()
    this.physics.add.overlap(this.player, this.oniGroup, (_p, o) => this.touchOni((o as Phaser.GameObjects.Image).getData('i') as number))
    this.physics.add.overlap(this.orbs, this.oniGroup, (orb, o) => this.hitOni(orb as Phaser.GameObjects.Image, (o as Phaser.GameObjects.Image).getData('i') as number))

    // ---- Kanji doors: tunnel shortcuts that open after a right answer ----
    this.doors = []
    for (const d of this.world.doors) {
      const img = this.physics.add.staticImage(d.col * TILE + TILE / 2, (d.row + d.rows) * TILE, 'kdoor').setOrigin(0.5, 1).setDepth(1)
      img.setDisplaySize(TILE, d.rows * TILE).refreshBody()
      const i = this.doors.length
      this.doors.push({ img, x: img.x, open: false, until: 0 })
      this.physics.add.collider(this.player, img, () => this.touchDoor(i))
      this.physics.add.collider(this.orbs, img, (o) => this.popOrb(o as Phaser.GameObjects.Image))
    }

    // ---- ⛩️ the 4 Energy Gates: bring words to any of them ----
    this.gates = placeGates(this.world).map((spot) => {
      const art = new EnergyGate(this, spot.key, spot.x, spot.y)
      const name = opts.labels[`gate_${spot.key}`]
      const label = this.add
        .text(spot.x, spot.y - 238, `${GATE_COLORS[spot.key].kanji} ${name}`, { fontFamily: 'sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#ffffff', stroke: GATE_COLORS[spot.key].deep, strokeThickness: 5 })
        .setOrigin(0.5, 1)
        .setDepth(3)
      const rect = new Phaser.Geom.Rectangle(spot.x - GATE_DOOR.w / 2, spot.y - GATE_DOOR.h, GATE_DOOR.w, GATE_DOOR.h)
      return { spot, art, rect, open: true, label }
    })
    // 🔮 the gate guards' energy balls: one hit = one heart; your magic can knock them out of the air
    this.balls = this.physics.add.group({ allowGravity: false })
    this.physics.add.overlap(this.player, this.balls, (_p, b) => {
      const ball = b as Phaser.Physics.Arcade.Image
      if (!ball.active) return
      this.popBall(ball)
      this.hurtHero(ball.x)
    })
    this.physics.add.overlap(this.orbs, this.balls, (o, b) => {
      this.popBall(b as Phaser.Physics.Arcade.Image)
      this.popOrb(o as Phaser.GameObjects.Image)
    })
    this.physics.add.collider(this.balls, layer, (b) => this.popBall(b as Phaser.Physics.Arcade.Image))
    this.arrow = this.add.image(0, 0, 'arrow').setDepth(7).setVisible(false)
    this.tweens.add({ targets: this.arrow, scale: { from: 0.9, to: 1.15 }, yoyo: true, repeat: -1, duration: 400 })
    this.nameTag = this.add
      .text(0, 0, opts.heroName ?? opts.name, { fontFamily: 'sans-serif', fontSize: '17px', fontStyle: 'bold', color: '#ffffff', stroke: '#1b1b1b', strokeThickness: 5 })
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
    kb.addKey(K.C).on('down', () => this.controls.jutsuTaps++)

    this.updateChunks()
    this.startRound(0)
    // 💾 anything that changes the game is saved a moment later (solo only)
    for (const ev of ['bag', 'gateOpen', 'guardDown', 'oniDown', 'hearts', 'coins', 'round', 'bossComing']) this.events.on(ev, () => this.markSave())
    this.events.on('roundDone', () => {
      this.roundOver = true
      this.markSave(true)
    })
    // start menu first: the player waits while the camera drifts over the world
    this.attract = true
    this.controls.locked = true
    this.cameras.main.stopFollow()
    this.scene.launch('menu')
  }

  /** Start Game (from the menu): follow the player, fresh round timer, HUD on. */
  begin() {
    if (!this.attract) return
    this.attract = false
    this.controls.locked = false
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08)
    if (!this.resumed) this.roundStart = this.time.now
    this.playing = true
    this.markSave()
    this.scene.launch('hud')
    ;(this.registry.get('opts') as GameOptions).onPlay?.()
  }

  /** Fit about 800 world px of height and 1,150 px of width, so a turned
   *  phone zooms out to show the same area (never the whole world). */
  fitCamera() {
    const cam = this.cameras.main
    const { width, height } = this.scale
    cam.setSize(width, height)
    // (the sizes are device pixels: the zoom also covers retina sharpness)
    const v = view(this)
    const zoom = Phaser.Math.Clamp(Math.min(v.height / 800, v.width / 1150), 0.5, 1.4) * dprOf(this)
    cam.setZoom(zoom)
    cam.setDeadzone(width * 0.12 / zoom, height * 0.18 / zoom)
  }

  /** the chosen hero's texture */
  get heroKey() {
    return heroTex(this.hero)
  }

  /** the chosen hero */
  get hero(): HeroKind {
    return (this.registry.get('settings') as GameSettings).hero
  }

  /** Make (once) a hero's pictures + magic, e.g. for the picker or a racer. */
  ensureHero(k: HeroKind) {
    return ensureHero(this, k, (this.registry.get('opts') as GameOptions).color)
  }

  /** Free a hero's big picture sheet when nobody shows it any more (saves memory). */
  freeHero(k: HeroKind) {
    const key = heroTex(k)
    if (k === this.hero || !this.textures.exists(key) || [...this.ghosts.values()].some((g) => g.look.texture.key === key)) return
    this.textures.remove(key)
  }

  /** (Re)make the player animations from the chosen hero's frames. */
  buildHeroAnims() {
    const key = this.heroKey
    const A = (name: string, frames: number[], frameRate: number, repeat = -1) => {
      if (this.anims.exists(name)) this.anims.remove(name)
      this.anims.create({ key: name, frames: this.anims.generateFrameNumbers(key, { frames }), frameRate, repeat })
    }
    A('idle', [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 8, 0], 5)
    A('pant', [4, 5, 6, 7, 6, 5], 7)
    A('look', [9, 9, 9, 0, 10, 10, 10, 0], 3, 0)
    A('hat', [11, 12, 12, 11, 0], 4, 0)
    A('compass', [13, 13, 14, 14, 13, 14, 14, 0], 3, 0)
    A('run', [15, 16, 17, 18, 19, 20, 21, 22], 16)
    A('jump', [23, 24], 10, 0)
    A('fall', [25], 1)
    A('land', [26], 1)
    A('swim', [27, 28], 4)
    A('cast', [29], 1)
  }

  /** The hero got a (new) name: show it above the head. */
  setHeroName(name: string) {
    const opts = this.registry.get('opts') as GameOptions
    opts.heroName = name
    this.nameTag?.setText(name)
  }

  /** Switch hero (from the menu): new frames, same place. */
  setHero() {
    this.ensureHero(this.hero)
    this.buildHeroAnims()
    this.look?.setTexture(this.heroKey, 0)
    this.look?.play('idle')
  }

  // ---------- multiplayer race ----------

  /** The host pressed Start: same sentences and chests for everyone, back to the start line. */
  startRace(net: RaceNet) {
    this.race = net
    this.raced = true
    this.raceFinished = false
    this.raceOver = false
    this.raceLive = false
    this.filled = [false, false, false]
    const st = net.state!
    this.raceGo = Date.now() + ((st.start ?? st.now) - st.now)
    this.startRound(0)
    ;(this.player.body as Phaser.Physics.Arcade.Body).reset(this.world.spawn.x, this.world.spawn.y)
    net.onState = (s) => this.applyRace(s)
    net.onPos = (p) => this.moveGhost(p)
    net.onEmoji = (slot, e) => this.showEmoji(slot, e)
    net.onMagic = (m) => this.otherMagic(m)
    net.connect()
    net.poll(1000)
    this.applyRace(st)
  }

  /** New room state (every second, or right after someone takes a chest). */
  private applyRace(s: RaceState) {
    if (!this.race) return
    if (s.start) this.raceGo = Date.now() + (s.start - s.now)
    this.seeIce(s)
    const by = new Map(s.chests)
    for (const c of this.chests) {
      const who = c.sid === undefined ? undefined : by.get(c.sid)
      if (who && who !== s.me) {
        if (c.other === undefined) this.markOther(c, who)
        else c.other = who
      } else if (!who && c.other !== undefined && !c.opened) this.unmarkOther(c)
    }
    // players who left: their hero goes
    for (const p of s.players) if (p.left) this.removeGhost(p.slot)
    this.events.emit('race', s)
    if (s.status === 'done' && !this.raceOver) {
      this.raceOver = true
      this.raceLive = false
      this.events.emit('raceEnd', s)
    }
  }

  /** Someone else has this chest: open and empty for you. */
  private markOther(c: Chest, slot: number) {
    c.other = slot
    // someone took the chest whose popup I have open
    if (this.peek === c.id) {
      this.peek = null
      this.events.emit('peekGone')
    }
    this.tweens.killTweensOf(c.img)
    c.img.setTexture('chest-open').setAlpha(0.5).setY(c.y - CHEST_UP)
    c.glow.setVisible(false)
  }

  /** They put the word back: the chest is closed again. */
  private unmarkOther(c: Chest) {
    c.other = undefined
    c.img.setTexture(c.locked ? 'chest-lock' : 'chest').setAlpha(1)
    c.glow.setVisible(true)
  }

  private moveGhost(p: GhostPos) {
    const st = this.race?.state
    if (!st || p.s === st.me) return
    const pl = st.players.find((x) => x.slot === p.s)
    if (!pl || pl.left) return
    let g = this.ghosts.get(p.s)
    if (!g) {
      const look = this.add.sprite(p.x, p.y + HERO_H / 2, this.ensureHero(pl.hero), 0).setOrigin(0.5, 1).setScale(HERO_S).setDepth(1.9).setAlpha(0.9)
      const tag = this.add
        .text(p.x, p.y - HERO_H / 2 - 2, pl.name, { fontFamily: 'sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#ffe066', stroke: '#1b1b1b', strokeThickness: 5 })
        .setOrigin(0.5, 1)
        .setDepth(3)
      g = { look, tag, tx: p.x, ty: p.y }
      this.ghosts.set(p.s, g)
    }
    g.tx = p.x
    g.ty = p.y
    // their real hero (the database only knows the 4 first ones)
    if (isHero(p.h) && g.look.texture.key !== heroTex(p.h)) g.look.setTexture(this.ensureHero(p.h), 0)
    g.look.setFrame(p.fr).setFlipX(p.f)
  }

  private removeGhost(slot: number) {
    const g = this.ghosts.get(slot)
    if (!g) return
    g.look.destroy()
    g.tag.destroy()
    g.ice?.destroy()
    this.ghosts.delete(slot)
    this.bubbles.get(slot)?.destroy()
    this.bubbles.delete(slot)
  }

  /** 👋 😂 👍 ❗ 🆘 above your hero, and everyone sees it. */
  sendEmoji(e: string) {
    if (!this.race?.state || !(RACE_EMOJI as readonly string[]).includes(e)) return
    this.race.sendEmoji(e)
    this.showEmoji(this.race.state.me, e)
  }

  private showEmoji(slot: number, e: string) {
    this.bubbles.get(slot)?.destroy()
    const b = this.add.text(0, 0, e, { fontSize: '34px', backgroundColor: 'rgba(255,255,255,0.9)', padding: { x: 6, y: 2 } }).setOrigin(0.5, 1).setDepth(8)
    this.bubbles.set(slot, b)
    this.tweens.add({ targets: b, scale: { from: 0.3, to: 1 }, duration: 250, ease: 'Back.Out' })
    this.time.delayedCall(2500, () => {
      if (this.bubbles.get(slot) !== b) return
      this.bubbles.delete(slot)
      this.tweens.add({ targets: b, alpha: 0, duration: 300, onComplete: () => b.destroy() })
    })
  }

  /** Each frame in a race: 3-2-1, send where you are, move the others smoothly. */
  private updateRace(time: number) {
    const net = this.race
    if (!net?.state) return
    if (!this.raceLive && !this.raceOver && Date.now() >= this.raceGo && net.state.status === 'playing') {
      this.raceLive = true
      this.roundStart = this.time.now
      this.events.emit('raceGo')
    }
    if (!this.raceLive && !this.raceOver) this.controls.locked = true
    if (time >= this.nextPos) {
      this.nextPos = time + 100
      net.sendPos({ s: net.state.me, x: Math.round(this.player.x), y: Math.round(this.player.y), fr: Number(this.look.frame.name) || 0, f: this.player.flipX, h: this.hero })
    }
    for (const g of this.ghosts.values()) {
      const x = g.look.x + (g.tx - g.look.x) * 0.3
      const y = g.look.y + (g.ty + HERO_H / 2 - g.look.y) * 0.3
      g.look.setPosition(x, y)
      g.tag.setPosition(x, y - HERO_H - 2)
    }
    for (const [slot, b] of this.bubbles) {
      const g = slot === net.state.me ? null : this.ghosts.get(slot)
      if (g) b.setPosition(g.look.x, g.look.y - HERO_H - 24)
      else if (slot === net.state.me) b.setPosition(this.player.x, this.player.y - HERO_H / 2 - 26)
    }
  }

  /** Results seen: leave the room and play on alone. */
  endRace() {
    const net = this.race
    this.race = null
    this.raceLive = false
    this.raceOver = false
    this.raceFinished = false
    net?.leave()
    for (const slot of [...this.ghosts.keys()]) this.removeGhost(slot)
    for (const b of this.bubbles.values()) b.destroy()
    this.bubbles.clear()
    this.unfreezeMe()
    this.iceSeen.clear()
    this.controls.locked = false
    this.startRound(0)
  }

  // ---------- Kanji doors ----------
  private touchDoor(i: number) {
    const door = this.doors[i]
    if (door.open || this.lockQ || this.attract) return
    // from the far side (east) it just opens: a door never traps anyone
    if (this.player.x > door.x) return this.openDoor(i)
    if (this.time.now < door.until) {
      if (this.time.now - this.lastFullMsg > 1500) {
        this.lastFullMsg = this.time.now
        this.sfx.play('thud')
        this.events.emit('lockWait')
      }
      return
    }
    this.lockQ = { ...lockQuestion(Math.random, ''), door: i }
    this.sfx.play('tick')
    this.events.emit('lock', this.lockQ)
  }

  openDoor(i: number) {
    const door = this.doors[i]
    if (door.open) return
    door.open = true
    ;(door.img.body as Phaser.Physics.Arcade.StaticBody).enable = false
    this.markSave()
    this.sfx.play('creak')
    this.tweens.add({ targets: door.img, y: door.img.y - door.img.displayHeight + 12, alpha: 0.35, duration: 700, ease: 'Cubic.Out' })
  }

  // ---------- race freeze attacks ----------
  /** my orb flew into another hero: ask the server (it checks cooldown and shield) */
  private hitGhost(orb: Phaser.GameObjects.Image, slot: number) {
    this.popOrb(orb)
    const net = this.race
    if (!net || this.time.now < this.nextShot) return
    this.nextShot = this.time.now + ICE.coolMs
    net.freeze(slot).then((r) => {
      if (!r.ok && r.error !== 'cooldown') this.nextShot = 0 // shielded / no target: shoot again soon
    })
  }

  /** room state says someone was frozen (once per freeze) */
  private seeIce(s: RaceState) {
    for (const p of s.players) {
      if (!p.fz || this.iceSeen.get(p.slot) === p.fz) continue
      const first = !this.iceSeen.has(p.slot) && !this.raceLive
      this.iceSeen.set(p.slot, p.fz)
      const left = ICE.ms - (s.now - p.fz)
      if (first || left < 300) continue
      if (p.slot === s.me) this.freezeMe(left)
      else this.iceGhost(p.slot, left)
    }
  }

  private iceGhost(slot: number, ms: number) {
    const g = this.ghosts.get(slot)
    if (!g) return
    g.ice?.destroy()
    g.iceUntil = Date.now() + ms
    g.ice = this.add.image(g.look.x, g.look.y, 'ice').setOrigin(0.5, 1).setDepth(2.5)
    this.tweens.add({ targets: g.ice, scale: { from: 1.4, to: 1 }, duration: 200, ease: 'Back.Out' })
    this.fx.splash(g.look.x, g.look.y - HERO_H / 2)
    this.sfx.play('thud')
  }

  private thawGhost(g: Ghost) {
    if (!g.ice) return
    this.fx.splash(g.look.x, g.look.y - HERO_H / 2)
    g.ice.destroy()
    g.ice = undefined
  }

  /** I was hit: frozen in ice; a right answer breaks it early. */
  freezeMe(ms: number = ICE.ms) {
    const now = this.time.now
    if (this.frozenUntil > now) return
    this.frozenUntil = now + ms
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setVelocityX(0).setAccelerationX(0)
    this.myIce?.destroy()
    this.myIce = this.add.image(this.player.x, this.player.y + HERO_H / 2, 'ice').setOrigin(0.5, 1).setDepth(4.5)
    this.tweens.add({ targets: this.myIce, scale: { from: 1.4, to: 1 }, duration: 200, ease: 'Back.Out' })
    this.cameras.main.flash(250, 160, 220, 255)
    this.sfx.play('thud')
    if (this.lockQ && !this.lockQ.ice) this.cancelLock()
    this.leavePeek()
    this.lockQ = { ...lockQuestion(Math.random, ''), ice: true }
    this.events.emit('lock', this.lockQ)
  }

  unfreezeMe() {
    if (!this.frozenUntil) return
    this.frozenUntil = 0
    this.shieldUntil = this.time.now + ICE.shieldMs
    this.fx.splash(this.player.x, this.player.y)
    this.sfx.play('splash')
    this.myIce?.destroy()
    this.myIce = undefined
    this.player.setTint(0x9fe3ff)
    this.time.delayedCall(ICE.shieldMs, () => this.player.clearTint())
    if (this.lockQ?.ice) {
      this.lockQ = null
      this.events.emit('iceEnd')
    }
  }

  /** each frame in a race: orbs hitting heroes, ice timing */
  private updateIce() {
    const now = this.time.now
    if (this.frozenUntil && now >= this.frozenUntil) this.unfreezeMe()
    if (this.myIce) this.myIce.setPosition(this.player.x, this.player.y + HERO_H / 2)
    const st = this.race?.state
    for (const [slot, g] of this.ghosts) {
      if (g.ice) {
        if (Date.now() >= (g.iceUntil ?? 0)) this.thawGhost(g)
        else g.ice.setPosition(g.look.x, g.look.y)
      }
      if (!st?.freeze || !this.raceLive || this.raceFinished || g.ice) continue
      if (st.players.find((p) => p.slot === slot)?.done) continue
      for (const o of this.orbs.getChildren() as Phaser.GameObjects.Image[]) {
        // check the whole stretch the orb flew since the last frame (a slow phone can skip past a hero)
        const px = (o.getData('px') as number | undefined) ?? o.x
        const lo = Math.min(px, o.x) - 30
        const hi = Math.max(px, o.x) + 30
        const big = o.getData('big') === true
        if (now - ((o.getData('born') as number | undefined) ?? now) > MAGIC.freezeMs / (big ? CHARGE.speed : 1)) continue // too far to freeze
        const pad = big ? 26 : 0 // a big orb is harder to jump over
        if (o.active && g.look.x > lo && g.look.x < hi && o.y > g.look.y - HERO_H - pad && o.y < g.look.y + pad) {
          this.hitGhost(o, slot)
          break
        }
      }
    }
    for (const o of this.orbs.getChildren() as Phaser.GameObjects.Image[]) o.setData('px', o.x)
  }

  /** Touched lava: a flash, a puff of sparks, back to the last safe ground. */
  burn(time: number) {
    this.burnedAt = time
    const body = this.player.body as Phaser.Physics.Arcade.Body
    this.fx.splash(this.player.x, this.player.y)
    this.sfx.play('thud')
    this.cameras.main.flash(250, 255, 120, 40)
    this.cameras.main.shake(180, 0.006)
    body.reset(this.safe.x || this.world.spawn.x, (this.safe.y || this.world.spawn.y) - 8)
    this.events.emit('burned')
  }

  warping = false
  /** Stuck? Go back to the start (you wait a moment first, longer in a race). */
  warpHome() {
    if (this.attract || this.warping) return
    this.warping = true
    this.controls.locked = true
    const body = this.player.body as Phaser.Physics.Arcade.Body
    this.sfx.play('whoosh')
    this.cameras.main.fadeOut(300, 255, 255, 255)
    this.time.delayedCall(350, () => {
      body.reset(this.world.spawn.x, this.world.spawn.y - 8)
      this.safe = { x: this.world.spawn.x, y: this.world.spawn.y }
      this.cameras.main.fadeIn(400, 255, 255, 255)
    })
    this.time.delayedCall(this.race ? 5000 : 1200, () => {
      this.warping = false
      this.controls.locked = false
    })
  }

  /** Shoot a magic orb the way the player is facing. */
  private fireMagic(time: number, big = false) {
    if (time < this.lastMagic + MAGIC.cooldownMs) return
    this.sfx.play('whoosh')
    if (big) this.sfx.play('thud')
    // a big shot needs a longer rest before the next one
    this.lastMagic = big ? time + CHARGE.restMs - MAGIC.cooldownMs : time
    this.castUntil = time + 220
    const dir = this.player.flipX ? -1 : 1
    const k = this.hero
    const orb = this.orbs.create(this.player.x + dir * (big ? 46 : 34), this.player.y + 18, orbTex(k)) as Phaser.Physics.Arcade.Image
    orb.setDepth(4).setBlendMode(magicAdd(k) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setData('born', this.time.now).setData('big', big).setData('hero', k)
    const speed = MAGIC.speed * (big ? CHARGE.speed : 1)
    const life = MAGIC.lifeMs / (big ? CHARGE.speed : 1)
    // the ball picture is painted at 2× (shown at half size): same 10 px hit circle as always
    const ob = (orb.body as Phaser.Physics.Arcade.Body).setCircle(20, 8, 8).setVelocityX(dir * speed)
    ob.radius = 10
    const s = (big ? CHARGE.scale : 1) * HERO_S
    this.tweens.add({ targets: orb, scale: { from: 0.8 * s, to: 1.25 * s }, yoyo: true, repeat: -1, duration: 120 })
    this.magicTrail(orb, k)
    if (big) this.magicTrail(orb, k)
    this.time.delayedCall(life, () => this.popOrb(orb))
    this.events.emit('magic')
    // in a race everyone else sees the ball too
    const net = this.race
    if (net?.state && this.raceLive) net.sendMagic({ s: net.state.me, x: Math.round(orb.x), y: Math.round(orb.y), d: dir, h: k, ...(big ? { b: true } : {}) })
  }

  /** 🎯 the orb growing in the hero's hand while the magic button is held */
  private drawCharge(time: number) {
    const held = time - this.chargeFrom
    const ready = held >= CHARGE.showMs && time >= this.lastMagic + MAGIC.cooldownMs
    this.chargeFx.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(ready))
    if (!ready) return
    const k = Math.min(1, (held - CHARGE.showMs) / (CHARGE.fullMs - CHARGE.showMs))
    const dir = this.player.flipX ? -1 : 1
    const x = this.player.x + dir * 30
    const y = this.player.y + 14
    if (!this.chargeFx.length) {
      // made once per charge, then only moved and grown
      // in the hero's own magic colours
      const h = this.hero
      const tint = magicTint(h)
      this.chargeFx.push(
        this.add.image(x, y, GLOW).setTint(magicGlow(h)).setBlendMode(Phaser.BlendModes.ADD).setDepth(3),
        this.add.image(x, y, orbTex(h)).setBlendMode(magicAdd(h) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setDepth(4),
        this.add.circle(x, y, 22).setDepth(4),
      )
      for (let i = 0; i < 14; i++) {
        const sp = this.add.image(x, y, partTex(h)).setScale(0.45).setDepth(4)
        if (tint) sp.setTint(tint[i % tint.length])
        this.chargeFx.push(sp)
      }
    }
    const [glow, ball, ring, ...sparks] = this.chargeFx as [Phaser.GameObjects.Image, Phaser.GameObjects.Image, Phaser.GameObjects.Arc, ...Phaser.GameObjects.Image[]]
    const pulse = 1 + 0.08 * Math.sin(time / 50)
    glow.setPosition(x, y).setScale((0.5 + 1.4 * k) * pulse).setAlpha(0.5 + 0.4 * k)
    ball.setPosition(x, y).setScale((0.5 + 1.6 * k) * pulse * HERO_S)
    ring.setPosition(x, y).setRadius(22 + 30 * k).setStrokeStyle(3, magicGlow(this.hero), 0.4 + 0.5 * k)
    const n = Math.round(4 + 10 * k)
    sparks.forEach((sp, i) => {
      const a = (i / n) * Math.PI * 2 + time / 300
      sp.setVisible(i < n).setPosition(x + Math.cos(a) * (40 + 30 * k), y + Math.sin(a) * (40 + 30 * k)).setAngle(a * 57)
    })
    if (k >= 1 && !this.chargeFull) {
      this.chargeFull = true
      this.sfx.play('chime')
      const t = this.add.text(x, y - 95, 'MAX!', { fontFamily: 'sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#ffd43b', stroke: '#7a4b00', strokeThickness: 5 }).setOrigin(0.5).setDepth(6)
      this.tweens.add({ targets: t, y: t.y - 24, alpha: 0, duration: 700, onComplete: () => t.destroy() })
    } else if (k < 1 && Math.floor(held / 200) !== Math.floor((held - 17) / 200)) this.sfx.play('tick')
  }

  stopCharge() {
    this.chargeFrom = 0
    this.chargeFull = false
    this.chargeFx.forEach((o) => o.destroy())
    this.chargeFx = []
  }

  /** Another racer's ✨ ball: only a picture here (their game + the server
   *  decide hits). It stops at a hero who turns to ice, or at the end. */
  private otherMagic(m: RaceMagic) {
    const big = m.b === true
    const s = big ? CHARGE.scale : 1
    const speed = MAGIC.speed * (big ? CHARGE.speed : 1)
    const life = MAGIC.lifeMs / (big ? CHARGE.speed : 1)
    // their own hero's ball (older games send no hero: the explorer's sun ball)
    const h: HeroKind = isHero(m.h) ? m.h : 'explorer'
    this.ensureHero(h)
    const orb = this.add.image(m.x, m.y, orbTex(h)).setDepth(4).setBlendMode(magicAdd(h) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setData('hero', h)
    this.tweens.add({ targets: orb, scale: { from: 0.8 * s * HERO_S, to: 1.25 * s * HERO_S }, yoyo: true, repeat: -1, duration: 120 })
    this.magicTrail(orb, h)
    if (big) this.magicTrail(orb, h)
    this.sfx.play('whoosh')
    const born = this.time.now
    this.tweens.add({
      targets: orb,
      x: m.x + m.d * speed * (life / 1000),
      duration: life,
      onUpdate: () => {
        if (this.time.now - born > MAGIC.freezeMs / (big ? CHARGE.speed : 1) + 300) return
        const pad = big ? 26 : 0
        const near = (x: number, y: number) => Math.abs(orb.x - x) < 36 && orb.y > y - HERO_H - pad && orb.y < y + pad
        const me = this.frozenUntil > this.time.now && near(this.player.x, this.player.y + HERO_H / 2)
        const them = [...this.ghosts].some(([slot, g]) => slot !== m.s && g.ice && near(g.look.x, g.look.y))
        if (me || them) this.popOrb(orb)
      },
      onComplete: () => this.popOrb(orb),
    })
  }

  popOrb(orb: Phaser.GameObjects.Image) {
    if (!orb.active) return
    const h = (orb.getData('hero') as HeroKind | undefined) ?? this.hero
    // the hero's own burst: a flash of its glow + its own bits flying out
    const flash = this.add.image(orb.x, orb.y, GLOW).setTint(magicGlow(h)).setBlendMode(Phaser.BlendModes.ADD).setDepth(4).setScale(0.6)
    this.tweens.add({ targets: flash, scale: 1.4, alpha: 0, duration: 260, onComplete: () => flash.destroy() })
    const burst = this.add.particles(orb.x, orb.y, partTex(h), {
      speed: { min: 60, max: 200 },
      lifespan: 380,
      scale: { start: 0.5, end: 0 },
      rotate: { min: 0, max: 360 },
      ...(magicTint(h) ? { tint: magicTint(h) } : {}),
      quantity: 10,
      emitting: false,
    }).setDepth(4)
    burst.explode(10)
    this.time.delayedCall(450, () => burst.destroy())
    this.removeOrb(orb)
  }

  /** the hero's own magic bits trailing behind a flying ball */
  magicTrail(orb: Phaser.GameObjects.Image, h: HeroKind) {
    this.fx.orbTrail(orb, partTex(h), magicTint(h))
  }

  private removeOrb(orb: Phaser.GameObjects.Image) {
    this.tweens.killTweensOf(orb)
    orb.destroy()
  }

  /** New round: 3 sentences; their words + wrong words go into chests. */
  startRound(n: number) {
    for (const c of this.chests) {
      this.tweens.killTweensOf(c.img)
      this.tweens.killTweensOf(c.glow)
      c.glow.destroy()
      c.img.destroy()
    }
    this.chests = []
    this.backpack = []
    this.roundIndex = n
    this.roundOver = false
    const race = this.race?.state
    // race: everyone gets the room's sentences, each right word once per player
    const copies = race ? race.n : 1
    this.round = race ? buildRound(0, race.seed) : buildRound(n, (this.registry.get('opts') as GameOptions).seed)
    this.filled = [false, false, false]
    this.mistakes = 0
    this.roundStart = this.time.now
    // later rounds hide words farther away (each spot = one 1,000 px stretch)
    const R = rng(race ? race.seed : n * 7919 + 3)
    const far = Math.min(this.spots.length - 1, 10 + n * 4 + (copies - 1) * 4)
    const pick = (from: number, to: number, ok: (s: ChestSpot) => boolean) =>
      this.spots.slice(from, to + 1).filter((s) => ok(s) && !this.nearGate(s.x, s.y)).sort(() => R() - 0.5)
    const taken = new Set<number>()
    const answers = pick(1, far, (s) => s.open).slice(0, 3 * copies)
    answers.forEach((s) => taken.add(s.id))
    const decoys = pick(1, Math.min(this.spots.length - 1, far + 14), (s) => !taken.has(s.id)).slice(0, this.round.decoys.length)
    const words: [ChestSpot, GameWord, number][] = [
      ...answers.map((s, i) => [s, this.round.sentences[i % 3].answer, (i % 3) * 10 + Math.floor(i / 3)] as [ChestSpot, GameWord, number]),
      ...decoys.map((s, i) => [s, this.round.decoys[i], 100 + i] as [ChestSpot, GameWord, number]),
    ]
    // about 1 in 3 chests is locked 🔒 (always one right word among them)
    const lockSet = new Set<number>([Math.floor(R() * 3)])
    while (lockSet.size < Math.round(words.length / 3)) lockSet.add(3 + Math.floor(R() * (words.length - 3)))
    this.lockedAtStart = lockSet
    this.lockQ = null
    this.peek = null
    words.forEach(([spot, word, sid], id) => {
      const locked = lockSet.has(id)
      const img = this.chestGroup.create(spot.x, spot.y - CHEST_UP, locked ? 'chest-lock' : 'chest') as Phaser.Physics.Arcade.Image
      img.setDepth(1).setData('id', id)
      const glow = this.fx.chestIdle(img)
      this.chests.push({ id, x: spot.x, y: spot.y, word, opened: false, img, glow, locked, sid })
    })
    this.placeOnis(n, R)
    // ⛩️ a gate is open when nobody guards it (always in a race); hearts refill
    this.gates.forEach((g, i) => {
      g.open = !this.onis.some((o) => o.gate === i && !o.dead)
      g.art.setPower(g.open ? 1 : 0)
    })
    this.inSealed = -1
    this.heroHp = HERO_HEARTS
    this.events.emit('hearts', this.heroHp)
    for (const b of this.balls.getChildren().slice() as Phaser.Physics.Arcade.Image[]) b.destroy()
    this.events.emit('round', this.round)
    this.events.emit('bag')
  }

  /** true while `nextRound` sets up the next round (the HUD then shows the big "Round N" card) */
  roundGo = false

  /** ▶ Next round (solo): a short fade, back to the start, then the new
   *  round's words and guards. The hero is safe for a few seconds, so no
   *  guard can hit them the moment the round begins. (A race keeps its
   *  own start; it has no guards.) */
  nextRound() {
    const n = this.roundIndex + 1
    if (this.race) return this.startRound(n)
    const cam = this.cameras.main
    const body = this.player.body as Phaser.Physics.Arcade.Body
    this.warping = true
    this.controls.locked = true
    cam.fadeOut(280, 10, 8, 20)
    // (a timer, not the fade's "complete" event: if another fade is already
    // running, that event may never come and the hero would stay locked)
    this.time.delayedCall(320, () => {
      body.reset(this.world.spawn.x, this.world.spawn.y - 8)
      this.safe = { x: this.world.spawn.x, y: this.world.spawn.y }
      cam.centerOn(this.player.x, this.player.y)
      this.roundGo = true
      this.startRound(n)
      this.roundGo = false
      this.hurtUntil = this.time.now + ROUND_SAFE_MS
      cam.fadeIn(380, 10, 8, 20)
      this.time.delayedCall(380, () => {
        this.warping = false
        this.controls.locked = false
      })
    })
  }

  /** Is this place in front of (or right beside) an Energy Gate? Chests and roaming oni keep away. */
  private nearGate(x: number, y: number) {
    return this.gates.some((g) => Math.abs(g.spot.x - x) < 170 && Math.abs(g.spot.y - y) < 180)
  }

  // ---------- 👹 oni guards (solo only, never in a Treasure Race) ----------
  private clearOnis() {
    for (const o of this.onis) {
      this.tweens.killTweensOf(o.img)
      o.img.destroy()
      o.pips.destroy()
      o.charge?.destroy()
    }
    this.onis = []
  }

  /** Put oni next to some chests (always one right word): 2 in round 1, one more each round, 6 at most. */
  private placeOnis(n: number, _R: () => number) {
    this.clearOnis()
    if (this.race || !this.chests.length) return
    // different every game (not tied to the round number)
    const R = Math.random
    const tiles = this.world.tiles
    const free = (r: number, c: number) => tiles[r]?.[c] !== undefined && tiles[r][c] < 0
    const hazard = (px: number, py: number) => [...this.waterRects, ...this.lavaRects].some((q) => q.contains(px, py - 30))
    // the oni needs ground under its feet and 3 free tiles above, not in water or lava
    const okAt = (px: number, row: number) => {
      const c = Math.floor(px / TILE)
      return tiles[row]?.[c] >= 0 && free(row - 1, c) && free(row - 2, c) && free(row - 3, c) && !hazard(px, row * TILE)
    }
    const add = (x: number, row: number, minX: number, maxX: number, chest: number, flip: boolean, gate = -1) => this.addOni(x, row, minX, maxX, chest, flip, gate)

    // 1) guards: next to random chests (always one with a right word)
    const guards = Math.min(5, 2 + n)
    const answers = this.chests.filter((c) => c.id < 3).sort(() => R() - 0.5)
    const others = this.chests.filter((c) => c.id >= 3).sort(() => R() - 0.5)
    let onAnswer = false
    for (const chest of [...answers, ...others]) {
      if (this.onis.length >= guards) break
      // the first guard goes on a right-word chest (the next one if there is no room)
      if (chest.id < 3 && onAnswer) continue
      const row = Math.round(chest.y / TILE)
      for (const dx of R() < 0.5 ? [80, -80] : [-80, 80]) {
        const x = chest.x + dx
        if (!okAt(x, row)) continue
        // patrol stretch: on its own side of the chest, 55–160 px from it, only over safe ground
        const sg = Math.sign(dx)
        let a = x
        let b = x
        while (Math.abs(a - sg * 10 - chest.x) >= 55 && okAt(a - sg * 10, row)) a -= sg * 10
        while (Math.abs(b + sg * 10 - chest.x) <= 160 && okAt(b + sg * 10, row)) b += sg * 10
        add(x, row, Math.min(a, b), Math.max(a, b), chest.id, dx < 0)
        if (chest.id < 3) onAnswer = true
        break
      }
    }

    // 2) roamers: 2–3 oni patrolling random places anywhere (paths, caves,
    //    islands), away from home, chests and each other; they guard nothing
    const roam = 2 + Math.floor(R() * 2)
    const sp = this.world.spawn
    const far = (x: number, y: number) =>
      Math.hypot(x - sp.x, y - sp.y) > 900 &&
      !this.gates.some((g) => Math.abs(g.spot.x - x) < 450 && Math.abs(g.spot.y - y) < 220) &&
      this.chests.every((c) => Math.abs(c.x - x) > 200 || Math.abs(c.y - y) > 150) &&
      this.onis.every((o) => Math.abs(o.img.x - x) > 500 || Math.abs(o.img.y - y) > 200)
    let tries = 0
    let made = 0
    while (made < roam && tries++ < 400) {
      const col = 2 + Math.floor(R() * (tiles[0].length - 4))
      // the standing spots in this column, top to bottom
      const rows: number[] = []
      for (let r = 4; r < tiles.length; r++) if (tiles[r][col] >= 0 && free(r - 1, col) && free(r - 2, col) && free(r - 3, col)) rows.push(r)
      if (!rows.length) continue
      const row = rows[Math.floor(R() * rows.length)]
      const x = col * TILE + TILE / 2
      if (!okAt(x, row) || !far(x, row * TILE)) continue
      let a = x
      let b = x
      while (x - a < 140 && okAt(a - 10, row)) a -= 10
      while (b - x < 140 && okAt(b + 10, row)) b += 10
      if (b - a < 60) continue // needs a little room to walk
      add(x, row, a, b, -1, R() < 0.5)
      made++
    }

    // 3) ⛩️ 2 guards at every Energy Gate, one on each side, in the gate's colour
    this.gates.forEach((g, gi) => {
      const row = Math.round(g.spot.y / TILE)
      for (const sd of [-1, 1]) {
        let x = g.spot.x + sd * 120
        // nearer the gate if the ground runs out
        while (!okAt(x, row) && Math.abs(x - g.spot.x) > 80) x -= sd * 10
        if (!okAt(x, row)) x = g.spot.x + sd * 90
        let a = x
        let b = x
        while (Math.abs(a - sd * 10 - g.spot.x) >= 85 && okAt(a - sd * 10, row)) a -= sd * 10
        while (Math.abs(b + sd * 10 - g.spot.x) <= 210 && okAt(b + sd * 10, row)) b += sd * 10
        add(x, row, Math.min(a, b), Math.max(a, b), -1, sd < 0, gi) // facing out, watching for you
      }
    })
  }

  /** one oni standing on `row` at x, walking between minX and maxX (also used to bring back a saved game) */
  private addOni(x: number, row: number, minX: number, maxX: number, chest: number, flip: boolean, gate = -1): Oni {
    const R = Math.random
    const y = row * TILE
    const i = this.onis.length
    const max = gate >= 0 ? GUARD.hp : 3
    const img = this.oniGroup.create(x, y, gate >= 0 ? GATE_COLORS[this.gates[gate].spot.key].oni : 'oni') as Phaser.Physics.Arcade.Image
    img.setOrigin(0.5, 1).setDepth(1.5).setFlipX(flip).setData('i', i)
    img.refreshBody()
    ;(img.body as Phaser.Physics.Arcade.StaticBody).setSize(46, 112).setOffset(25, 24)
    // heavy breathing: the chest heaves up and the body squashes a little
    this.tweens.add({ targets: img, scaleY: { from: 0.97, to: 1.07 }, scaleX: { from: 1.03, to: 0.97 }, yoyo: true, repeat: -1, duration: 650, ease: 'Sine.InOut' })
    const pips = this.add
      .text(x, y - 142, '❤'.repeat(max), { fontFamily: 'sans-serif', fontSize: '16px', color: '#ff4d4d', stroke: '#ffffff', strokeThickness: 3 })
      .setOrigin(0.5, 1)
      .setDepth(3)
    this.onis.push({ img, pips, chest, gate, hp: max, max, nextShot: 0, charge: null, chargeAt: 0, dead: false, minX, maxX, dir: R() < 0.5 ? -1 : 1, waitUntil: R() * 1500, stunUntil: 0, nextPuff: 0 })
    return this.onis[i]
  }

  /** Oni on guard: they pace beside their chest with heavy, stomping steps,
   *  stop to watch (facing you when you are close) and pant out puffs of
   *  breath. Only oni near the screen do the extra puffs. */
  private updateOnis(time: number, dtMs: number) {
    const view = this.cameras.main.worldView
    for (const o of this.onis) {
      if (o.dead || !o.img.active) continue
      const img = o.img
      const near = Math.abs(this.player.x - img.x) < 420 && Math.abs(this.player.y - img.y) < 200
      if (time < o.stunUntil) continue
      if (o.gate >= 0 && this.guardShoot(o, time)) continue
      if (time < o.waitUntil || o.maxX - o.minX < 20) {
        // on guard: stand still, watch the player when close
        if (near) img.setFlipX(this.player.x < img.x)
        img.setAngle(img.angle * 0.8)
      } else {
        const step = (45 * dtMs) / 1000
        let x = img.x + o.dir * step
        img.setFlipX(o.dir < 0)
        if (x <= o.minX || x >= o.maxX) {
          x = Phaser.Math.Clamp(x, o.minX, o.maxX)
          o.dir = -o.dir
          o.waitUntil = time + 1200 + Math.random() * 1400
        }
        // heavy steps: a slow side-to-side stomp
        img.setAngle(Math.sin(time / 140) * 3.5)
        ;(img.body as Phaser.Physics.Arcade.StaticBody).reset(x, img.y)
        o.pips.setX(x)
      }
      // a puff of breath from the mouth now and then
      if (time >= o.nextPuff && view.contains(img.x, img.y - 60)) {
        o.nextPuff = time + (near ? 900 : 1500) + Math.random() * 400
        const f = img.flipX ? -1 : 1
        const puff = this.add.circle(img.x + f * 20, img.y - 104, 6, 0xffffff, 0.75).setDepth(1.6)
        this.tweens.add({ targets: puff, x: puff.x + f * 26, y: puff.y - 10, scale: 2.4, alpha: 0, duration: 700, ease: 'Quad.Out', onComplete: () => puff.destroy() })
      }
    }
  }

  /** 🥷 Jutsu: the hero vanishes (in the style chosen in Settings) and reappears up to
   *  8 tiles ahead in the way they face. It can pass a thin wall or an oni,
   *  but never lands inside rock, in lava, outside the world, or past a shut
   *  Kanji door. If there is no room at all, nothing happens (no wait). */
  jutsu(): boolean {
    const now = this.time.now
    if (this.attract || this.warping || this.jutsuBusy || this.frozenUntil > now) return false
    if (now < this.jutsuReadyAt) {
      this.events.emit('jutsuWait', Math.ceil((this.jutsuReadyAt - now) / 1000))
      return false
    }
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const dir = this.player.flipX ? -1 : 1
    const tiles = this.world.tiles
    const r0 = Math.floor((body.y + 2) / TILE)
    const r1 = Math.floor((body.bottom - 2) / TILE)
    const clear = (left: number) => {
      const wb = this.physics.world.bounds // (the whole world, or the boss arena)
      if (left < wb.x + 4 || left + body.width > wb.right - 4) return false
      const c0 = Math.floor(left / TILE)
      const c1 = Math.floor((left + body.width) / TILE)
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++) {
          const t = tiles[r]?.[c] ?? -1
          if (t >= 0 && !ONE_WAY.has(t)) return false
        }
      const cx = left + body.width / 2
      return !this.lavaRects.some((q) => q.contains(cx, body.bottom - 4))
    }
    // a shut Kanji door in the way stops the jutsu just before it
    let maxD = JUTSU.tiles * TILE
    for (const d of this.doors) {
      if (d.open) continue
      const top = d.img.y - d.img.displayHeight
      if (body.bottom <= top || body.y >= d.img.y) continue
      const ahead = (d.x - this.player.x) * dir
      if (ahead > 0) maxD = Math.min(maxD, ahead - 40)
    }
    let land: number | null = null
    for (let dist = maxD; dist >= 2 * TILE; dist -= 10) {
      if (clear(body.x + dir * dist)) {
        land = dist
        break
      }
    }
    if (land === null) {
      this.fx.splash(this.player.x, this.player.y - 40)
      this.sfx.play('thud')
      return false
    }
    this.jutsuReadyAt = now + JUTSU.cooldownMs
    this.jutsuBusy = true
    this.sfx.play('whoosh')
    const style = (this.registry.get('settings') as GameSettings).jutsu
    playJutsu(this, this.player, this.look, this.nameTag, style, this.player.x + dir * land, () => (this.jutsuBusy = false))
    this.events.emit('jutsu', JUTSU.cooldownMs)
    return true
  }

  /** ⛩️ A gate guard near the hero: an energy ball grows in its hand, then flies at
   *  the hero. Returns true while it is busy throwing (it stands still). */
  private guardShoot(o: Oni, time: number): boolean {
    const img = o.img
    const dx = this.player.x - img.x
    const can = !this.attract && !this.race && !this.warping && !this.controls.locked && Math.abs(dx) < GUARD.range && Math.abs(this.player.y - img.y) < 240
    if (o.charge) {
      const f = img.flipX ? -1 : 1
      const hx = img.x + f * 30
      const hy = img.y - 96
      o.charge.setPosition(hx, hy).setTexture(eballKey(time))
      if (!can) {
        o.charge.destroy()
        o.charge = null
        o.nextShot = time + 800
        return false
      }
      if (time < o.chargeAt) return true
      // throw: aimed at where the hero is now (you can dodge, or shoot it down)
      o.charge.destroy()
      o.charge = null
      o.nextShot = time + GUARD.gapMs + Math.random() * 900
      const ball = this.balls.create(hx, hy, eballKey(time)) as Phaser.Physics.Arcade.Image
      ball.setScale(0.7).setDepth(4).setData('born', time).setData('tint', EBALL_TINT)
      ;(ball.body as Phaser.Physics.Arcade.Body).setCircle(16, 40, 40)
      const a = Phaser.Math.Angle.Between(hx, hy, this.player.x, this.player.y)
      ;(ball.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(a) * GUARD.ballSpeed, Math.sin(a) * GUARD.ballSpeed)
      this.tweens.add({ targets: ball, scale: { from: 0.64, to: 0.76 }, yoyo: true, repeat: -1, duration: 160 })
      this.tweens.add({ targets: img, angle: f * 8, yoyo: true, duration: 120 })
      this.sfx.play('whoosh')
      return false
    }
    if (!can || time < o.nextShot) return false
    // first sight: a short pause before the first throw
    if (o.nextShot === 0) {
      o.nextShot = time + 500 + Math.random() * 1200
      return false
    }
    img.setFlipX(dx < 0).setAngle(0)
    o.chargeAt = time + GUARD.chargeMs
    const f = dx < 0 ? -1 : 1
    o.charge = this.add.image(img.x + f * 30, img.y - 96, eballKey(time)).setDepth(4).setScale(0.1)
    this.tweens.add({ targets: o.charge, scale: 0.7, duration: GUARD.chargeMs, ease: 'Quad.In' })
    return true
  }

  /** An energy ball ends: a small coloured burst. */
  private popBall(ball: Phaser.Physics.Arcade.Image) {
    if (!ball.active) return
    const fx = this.add.image(ball.x, ball.y, 'gate-halo').setTint(ball.getData('tint') ?? 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setDepth(4).setScale(0.15)
    this.tweens.add({ targets: fx, scale: 0.6, alpha: { from: 0.9, to: 0 }, duration: 260, onComplete: () => fx.destroy() })
    this.tweens.killTweensOf(ball)
    ball.destroy()
  }

  /** Energy balls fade out after a while, leaving a short glowing trail. */
  private updateBalls(time: number) {
    for (const b of this.balls.getChildren().slice() as Phaser.Physics.Arcade.Image[]) {
      if (time - (b.getData('born') as number) > GUARD.ballLifeMs) {
        this.popBall(b)
        continue
      }
      b.setTexture(eballKey(time))
      if (time > ((b.getData('trail') as number) ?? 0)) {
        b.setData('trail', time + 60)
        const t = this.add.image(b.x, b.y, 'gate-mote').setTint(b.getData('tint')).setBlendMode(Phaser.BlendModes.ADD).setDepth(3.9).setScale(1.6)
        this.tweens.add({ targets: t, alpha: 0, scale: 0.4, duration: 300, onComplete: () => t.destroy() })
      }
    }
  }

  /** ❤️ The hero is hit (energy ball or a gate guard): one heart less. With one
   *  heart left a see-through "last chance" note shows; at 0 hearts the hero goes
   *  back to the start, keeps every word in the bag, and the hearts refill. */
  hurtHero(fromX: number) {
    const now = this.time.now
    if (this.race || this.attract || this.warping || this.controls.locked || now < this.hurtUntil) return
    this.hurtUntil = now + GUARD.hurtSafeMs
    this.heroHp = Math.max(0, this.heroHp - 1)
    this.sfx.play('thud')
    this.cameras.main.shake(200, 0.008)
    this.cameras.main.flash(160, 255, 80, 80)
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setVelocity((this.player.x < fromX ? -1 : 1) * 260, -260)
    this.events.emit('hearts', this.heroHp)
    if (this.heroHp === 1) this.events.emit('lastChance')
    if (this.heroHp > 0) return
    this.sfx.play('wrong')
    if (this.boss) return this.boss.heroDown()
    // the nearest gate guard eats the hero (words stay in the bag); far from
    // every guard (should not happen) the hero goes back to the start instead
    const guard = this.nearestGuard(1200)
    if (guard) {
      this.hurtUntil = now + ONI_EAT_MS.done + 1500
      this.eatHero(guard, false)
    } else {
      this.events.emit('heroDown')
      this.warpHome()
    }
    this.time.delayedCall(guard ? ONI_EAT_MS.land : 450, () => {
      this.heroHp = HERO_HEARTS
      this.events.emit('hearts', this.heroHp)
    })
  }

  /** The living gate guard closest to the hero (within `range` px), if any. */
  private nearestGuard(range: number): Oni | null {
    let best: Oni | null = null
    let bd = range
    for (const o of this.onis) {
      if (o.dead || o.gate < 0) continue
      const d = Phaser.Math.Distance.Between(o.img.x, o.img.y, this.player.x, this.player.y)
      if (d < bd) (bd = d), (best = o)
    }
    return best
  }

  /** ⛩️ Both guards beaten: the gate powers up and opens. */
  private openGate(i: number) {
    const g = this.gates[i]
    if (!g || g.open) return
    this.sfx.play('chime')
    g.art.powerUp(() => {
      g.open = true
      this.sfx.play('ok')
      this.fx.splash(g.spot.x, g.spot.y - 90)
      this.events.emit('gateOpen', g.spot.key)
    })
  }

  /** A magic orb hits an oni: 3 hits (4 for a gate guard) and it falls and disappears for good. */
  private hitOni(orb: Phaser.GameObjects.Image, i: number) {
    const o = this.onis[i]
    if (!orb.active || !o || o.dead) return
    const big = orb.getData('big') === true
    this.popOrb(orb)
    o.hp = Math.max(0, o.hp - (big ? 2 : 1))
    this.sfx.play('thud')
    o.img.setTintFill(0xffffff)
    this.time.delayedCall(90, () => o.img.active && o.img.clearTint())
    o.stunUntil = this.time.now + 450
    if (o.charge) {
      // hit while throwing: the energy ball fizzles out
      o.charge.destroy()
      o.charge = null
      o.nextShot = this.time.now + 900
    }
    o.img.setFlipX(orb.x < o.img.x) // turns to face the magic
    this.tweens.add({ targets: o.img, angle: orb.x < o.img.x ? 6 : -6, yoyo: true, duration: 90 })
    o.pips.setText('❤'.repeat(o.hp) + '♡'.repeat(o.max - o.hp))
    if (o.hp > 0) return
    o.dead = true
    ;(o.img.body as Phaser.Physics.Arcade.StaticBody).enable = false
    this.sfx.play('ok')
    if (o.gate >= 0) {
      const left = this.onis.filter((q) => q.gate === o.gate && !q.dead).length
      this.events.emit('guardDown', left)
      if (!left) this.openGate(o.gate)
    } else this.events.emit('oniDown')
    this.tweens.killTweensOf(o.img)
    this.tweens.add({ targets: [o.img, o.pips], alpha: 0, duration: 700, delay: 150, onComplete: () => (o.img.setVisible(false), o.pips.setVisible(false)) })
    this.tweens.add({ targets: o.img, angle: o.img.flipX ? -90 : 90, y: o.img.y + 6, duration: 450, ease: 'Quad.In' })
    this.fx.splash(o.img.x, o.img.y - 50)
  }

  /** Touching a living chest oni or roamer: the oni eats the hero (and gets a
   *  tummy ache), every word goes back into its chest, and the hero is spat out
   *  right next to it (not sent home). */
  private touchOni(i: number) {
    const o = this.onis[i]
    // a gate guard's touch costs one heart (like its energy balls)
    if (o && !o.dead && o.gate >= 0) return this.hurtHero(o.img.x)
    if (!o || o.dead || this.race || this.attract || this.warping || this.time.now < this.oniSafeUntil) return
    this.oniSafeUntil = this.time.now + ONI_EAT_MS.done + 2500
    this.eatHero(o)
  }

  /** Every word goes back into its chest and the bag is emptied (the round starts over). */
  private oniPenalty() {
    for (const c of this.chests) {
      if (!c.opened) continue
      c.opened = false
      c.img.setTexture(c.locked ? 'chest-lock' : 'chest').setScale(1)
      c.glow = this.fx.chestIdle(c.img)
    }
    this.backpack = []
    this.filled = [false, false, false]
    this.events.emit('bag')
  }

  /** Where the spat-out hero lands: a little way from the oni, on the side the
   *  hero came from, only over the same safe ground (else where they stood). */
  private spitSpot(o: Oni): number {
    const away = Math.sign(this.player.x - o.img.x) || (o.img.flipX ? -1 : 1)
    const tiles = this.world.tiles
    const row = Math.floor((this.player.y + HERO_H / 2 + 4) / TILE)
    const hazard = (px: number) => [...this.waterRects, ...this.lavaRects].some((q) => q.contains(px, this.player.y))
    const ok = (px: number) => {
      const c = Math.floor(px / TILE)
      return px > 40 && px < WORLD_W - 40 && tiles[row]?.[c] >= 0 && tiles[row - 1]?.[c] < 0 && tiles[row - 2]?.[c] < 0 && !hazard(px)
    }
    let x = this.player.x
    if (!ok(x)) return x // caught in the air or on a ledge: drop back where they were
    const want = Math.max(Math.abs(this.player.x - o.img.x), 100) - Math.abs(this.player.x - o.img.x) + 40
    for (let d = 10; d <= want; d += 10) {
      if (!ok(this.player.x + away * d)) break
      x = this.player.x + away * d
    }
    return x
  }

  /** 😋 A comic word ("GULP!", "BLEH!") pops up over the oni and floats away. */
  comicWord(text: string, x: number, y: number, fill: string, stroke: string, tilt: number) {
    const t = this.add
      .text(x, y, text, { fontFamily: 'sans-serif', fontSize: '26px', fontStyle: '900', color: fill, stroke, strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(5)
      .setAngle(tilt)
      .setScale(0.3)
    this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.Out' })
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, delay: 650, duration: 400, ease: 'Sine.In', onComplete: () => t.destroy() })
  }

  /** 👹😋🤢 The oni eats the hero: mouth opens wide, the hero spins in, GULP,
   *  a full happy belly, then it turns green with a tummy ache, BLEH, and the
   *  hero tumbles out next to it, dizzy. About 2.7 s; the oni stays sick for a
   *  moment after so the hero can get away. A chest oni or roamer sends every
   *  word back into its chest (`penalty`); a gate guard does not. */
  private eatHero(o: Oni, penalty = true) {
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const T = ONI_EAT_MS
    this.warping = true
    this.controls.locked = true
    body.setVelocity(0, 0)
    body.setAcceleration(0, 0)
    body.setAllowGravity(false) // (the parachute and any trick end by themselves while `warping`)
    const face = this.player.x < o.img.x ? -1 : 1
    const ox = o.img.x
    const oy = o.img.y
    o.stunUntil = this.time.now + T.done + 1500
    o.img.setFlipX(face < 0).setVisible(false)
    if (o.charge) {
      o.charge.destroy()
      o.charge = null
    }
    // the eating oni (drawn at 2×, shown at half size so it matches the oni)
    const actor = this.add
      .sprite(ox, oy, oniEatKey(o.img.texture.key), 0)
      .setOrigin(0.5, 1)
      .setScale(1 / ONI_EAT.k)
      .setFlipX(face < 0)
      .setDepth(1.5)
    const mouth = { x: ox + face * 14, y: oy - 95 }
    const frame = (f: number) => actor.active && actor.setFrame(f)
    const later = (ms: number, fn: () => void) => this.time.delayedCall(ms, fn)
    // a stand-in for the hero picture (spins around its middle)
    const heroImg = (x: number, y: number) =>
      this.add.image(x, y, this.look.texture.key, this.look.frame.name).setOrigin(0.5).setScale(HERO_S).setFlipX(this.look.flipX).setDepth(1.6)
    const midY = this.player.y
    const inHero = heroImg(this.player.x, midY)
    this.look.setAlpha(0)
    this.nameTag.setAlpha(0)
    later(70, () => frame(1))
    this.sfx.play('whoosh')
    this.tweens.add({ targets: inHero, x: mouth.x, y: mouth.y, scale: 0.2 * HERO_S, angle: -face * 540, duration: T.gulp - 60, delay: 60, ease: 'Cubic.In', onComplete: () => inHero.destroy() })
    const labels = (this.registry.get('opts') as GameOptions).labels
    later(T.gulp, () => {
      frame(2)
      this.sfx.play('gulp')
      this.cameras.main.shake(140, 0.005)
      this.comicWord(labels.oniGulp, ox, oy - 188, '#ffd43b', '#5a0d0d', -8)
      if (penalty) this.oniPenalty()
      // the full belly wobbles
      this.tweens.add({ targets: actor, scaleX: 1.08 / ONI_EAT.k, duration: 130, yoyo: true, repeat: 2, ease: 'Sine.InOut' })
    })
    later(T.green, () => frame(3))
    later(T.sick, () => {
      frame(4)
      // queasy sway + sweat drops
      this.tweens.add({ targets: actor, angle: { from: -5, to: 5 }, duration: 110, yoyo: true, repeat: 3, ease: 'Sine.InOut', onComplete: () => actor.active && actor.setAngle(0) })
      for (const [dx, d] of [
        [-30, 0],
        [32, 220],
      ]) {
        const drop = this.add.image(ox + dx, oy - 125, 'sweat-drop').setScale(0.5).setDepth(1.7).setAlpha(0)
        this.tweens.add({ targets: drop, alpha: 1, y: drop.y + 22, delay: d, duration: 420, ease: 'Sine.In', yoyo: true, hold: 80, onComplete: () => drop.destroy() })
      }
    })
    const landX = this.spitSpot(o)
    later(T.bleh, () => {
      frame(5)
      this.sfx.play('bleh')
      this.comicWord(labels.oniBleh, ox + face * 30, oy - 192, '#b2f2bb', '#2b5a2b', 8)
      this.fx.sparkle(mouth.x, mouth.y, 12)
      const out = heroImg(mouth.x, mouth.y).setScale(0.3 * HERO_S)
      const k = { t: 0 }
      this.tweens.add({
        targets: k,
        t: 1,
        duration: T.land - T.bleh,
        ease: 'Linear',
        onUpdate: () => {
          const p = k.t
          out.setPosition(Phaser.Math.Linear(mouth.x, landX, p), Phaser.Math.Linear(mouth.y, midY, p) - Math.sin(p * Math.PI) * 70)
          out.setScale((0.3 + 0.7 * Phaser.Math.Easing.Cubic.Out(p)) * HERO_S).setAngle(face * p * 720)
        },
        onComplete: () => out.destroy(),
      })
    })
    later(T.land, () => {
      frame(6)
      body.reset(landX, this.player.y)
      body.setAllowGravity(true)
      this.player.setFlipX(face > 0) // looking back at the oni
      this.look.setAlpha(1)
      this.nameTag.setAlpha(1)
      this.sfx.play('land')
      this.fx.landPuff(landX, this.player.y + HERO_H / 2, 0.6)
      this.events.emit(penalty ? 'oniCaught' : 'guardCaught')
      // dizzy stars circle the hero's head for a moment
      const stars = [0, 1, 2].map(() => this.add.image(landX, midY, 'dizzy-star').setScale(0.5).setDepth(3))
      const spin = { a: 0 }
      this.tweens.add({
        targets: spin,
        a: Math.PI * 4,
        duration: 1300,
        onUpdate: () =>
          stars.forEach((st, n) => {
            const an = spin.a + (n * Math.PI * 2) / 3
            st.setPosition(this.player.x + Math.cos(an) * 20, this.player.y - HERO_H / 2 - 8 + Math.sin(an) * 6).setAlpha(Math.min(1, 4 - spin.a / Math.PI))
          }),
        onComplete: () => stars.forEach((st) => st.destroy()),
      })
    })
    later(T.done, () => {
      this.warping = false
      this.controls.locked = false
    })
    later(T.done + 500, () => {
      actor.destroy()
      if (!o.dead && o.img.active) o.img.setVisible(true)
    })
  }

  /** Is this chest guarded by a living oni? */
  guarded(id: number): boolean {
    return !this.race && this.onis.some((o) => !o.dead && o.chest === id)
  }

  /** Put the selected bag word into a blank. */
  placeWord(bagIndex: number, slot: number): 'ok' | 'wrong' | 'filled' {
    if (this.filled[slot]) return 'filled'
    const word = this.backpack[bagIndex]
    if (!word) return 'wrong'
    if (word.jp !== this.round.sentences[slot].answer.jp) {
      this.mistakes++
      this.sfx.play('wrong')
      return 'wrong'
    }
    this.filled[slot] = true
    this.sfx.play('ok')
    this.backpack.splice(bagIndex, 1)
    this.events.emit('bag')
    if (this.filled.every(Boolean) && this.race) {
      this.raceFinished = true
      this.time.delayedCall(650, () => this.sfx.play('fanfare'))
      this.race.finish().then((r) => this.events.emit('raceFinish', r.place ?? null))
    } else if (this.filled.every(Boolean)) {
      if (this.attract || this.boss) {
        const ms = this.time.now - this.roundStart
        this.events.emit('roundDone', { stars: starsFor(this.mistakes, ms), ms, mistakes: this.mistakes })
      } else this.bossAfterRound()
    }
    return 'ok'
  }

  /** 👹 every solo round ends with that round's Boss Oni (also after coming back to a saved game) */
  private bossAfterRound() {
    const ms = this.time.now - this.roundStart
    const result = { stars: starsFor(this.mistakes, ms), ms, mistakes: this.mistakes }
    this.sfx.play('fanfare')
    this.events.emit('bossComing')
    this.time.delayedCall(1200, () => {
      if (this.boss || this.race) return
      this.boss = new BossFight(this, this.round.number, result)
      this.boss.start()
    })
  }

  // ---------- 💾 saving a solo game ----------
  /** something changed: save soon (`now` = at the next frame) */
  markSave(now = false) {
    this.saveDirty = true
    if (now) this.nextSave = 0
  }

  private get canSave() {
    const opts = this.registry.get('opts') as GameOptions
    return !!opts.onSave && this.playing && !this.attract && !this.race && !this.raced
  }

  /** 💾 save right now (the page calls this when it is closed or hidden) */
  flushSave() {
    if (!this.canSave) return
    this.saveDirty = false
    this.nextSave = this.time.now + 2000
    const snap = this.snapshot()
    // (the spot really saved: mid-jump that is the last safe one, so landing saves again)
    this.savedAt = { x: snap.x, y: snap.y }
    ;(this.registry.get('opts') as GameOptions).onSave!(snap)
  }

  /** at most every 2 s after a change; the hero's spot every 5 s while walking */
  private autoSave(time: number) {
    if (!this.canSave || time < this.nextSave) return
    const moved = Math.abs(this.player.x - this.savedAt.x) + Math.abs(this.player.y - this.savedAt.y) > 40
    if (this.saveDirty || (moved && time > this.nextSave + 3000)) this.flushSave()
  }

  /** everything needed to come back to this exact spot */
  snapshot(): GameSave {
    const opts = this.registry.get('opts') as GameOptions
    // in a boss fight the hero is in the arena: save the spot it came from
    // (in the air or in water: the last place it stood safely, so it never comes back mid-jump)
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const standing = body.blocked.down && !this.inWater()
    const spot = this.boss?.saved ?? (standing || !this.safe.x ? { x: this.player.x, y: this.player.y } : this.safe)
    const doors = this.doors.flatMap((d, i) => (d.open ? [i] : []))
    const base = { v: SAVE_VERSION as typeof SAVE_VERSION, seed: opts.seed, at: Date.now(), x: Math.round(spot.x), y: Math.round(spot.y), coins: this.coinCount, got: [...this.coinsGot], doors }
    const flip = this.player.flipX ? { flip: 1 as const } : {}
    // round won (boss done): coming back starts the next round
    if (this.roundOver) return { ...base, ...flip, round: this.roundIndex + 1 }
    const used = new Set<number>()
    const bag = this.backpack.map((w) => {
      const c = this.chests.find((q) => q.opened && q.word === w && !used.has(q.id))
      if (c) used.add(c.id)
      return c ? c.id : -1
    }).filter((id) => id >= 0)
    const r: SavedRound = {
      opened: this.chests.filter((c) => c.opened).map((c) => c.id),
      bag,
      filled: [...this.filled],
      unlocked: this.chests.filter((c) => !c.locked && this.lockedAtStart.has(c.id)).map((c) => c.id),
      onis: this.onis
        .filter((o) => !o.dead)
        .map((o): SavedOni => [Math.round(o.img.x), Math.round(o.img.y / TILE), o.minX, o.maxX, o.chest, o.gate, o.hp]),
      gates: this.gates.flatMap((g, i) => (g.open ? [i] : [])),
      hp: this.heroHp,
      mistakes: this.mistakes,
      ms: Math.max(0, Math.round(this.time.now - this.roundStart)),
      ...(this.filled.every(Boolean) ? { boss: 1 as const } : {}),
    }
    return { ...base, ...flip, round: this.roundIndex, r }
  }

  /** ▶ Continue: put the saved game back (before begin()) */
  restore(s: GameSave) {
    this.resumed = true
    // coins picked up and doors opened stay that way (the whole visit)
    this.coinCount = s.coins
    this.coinsGot = new Set(s.got)
    for (const list of this.coinChunks.values())
      for (let j = list.length - 1; j >= 0; j--)
        if (this.coinsGot.has(list[j].getData('ci') as number)) {
          list[j].destroy()
          list.splice(j, 1)
        }
    this.events.emit('coins', this.coinCount)
    for (const i of s.doors) {
      const d = this.doors[i]
      if (!d || d.open) continue
      d.open = true
      ;(d.img.body as Phaser.Physics.Arcade.StaticBody).enable = false
      d.img.setY(d.img.y - d.img.displayHeight + 12).setAlpha(0.35)
    }
    this.startRound(s.round)
    const r = s.r
    if (r) {
      for (const id of r.unlocked) {
        const c = this.chests[id]
        if (c) (c.locked = false), c.img.setTexture('chest')
      }
      for (const id of r.opened) {
        const c = this.chests[id]
        if (!c) continue
        c.opened = true
        this.tweens.killTweensOf(c.img)
        this.tweens.killTweensOf(c.glow)
        c.glow.destroy()
        c.img.setTexture('chest-open').setY(c.y - CHEST_UP)
      }
      this.backpack = r.bag.flatMap((id) => (this.chests[id]?.opened ? [this.chests[id].word] : []))
      this.filled = r.filled.map(Boolean)
      this.mistakes = r.mistakes
      this.roundStart = this.time.now - r.ms
      // the oni still standing, where they were (beaten ones stay gone)
      this.clearOnis()
      for (const [x, row, minX, maxX, chest, gate, hp] of r.onis) {
        if (gate >= this.gates.length) continue
        const o = this.addOni(x, row, minX, maxX, chest, false, gate)
        o.hp = Math.max(1, Math.min(o.max, hp))
        o.pips.setText('❤'.repeat(o.hp) + '♡'.repeat(o.max - o.hp))
      }
      this.gates.forEach((g, i) => {
        g.open = r.gates.includes(i) || !this.onis.some((o) => o.gate === i && !o.dead)
        g.art.setPower(g.open ? 1 : 0)
      })
      this.heroHp = Math.max(1, Math.min(HERO_HEARTS, r.hp))
      this.events.emit('hearts', this.heroHp)
      this.events.emit('bag')
    }
    const body = this.player.body as Phaser.Physics.Arcade.Body
    // (a few px higher: it drops onto the ground, so thin platforms hold it too)
    const x = Phaser.Math.Clamp(s.x, 20, WORLD_W - 20)
    const y = Phaser.Math.Clamp(s.y - 6, 20, WORLD_H - 20)
    body.reset(x, y)
    this.player.setFlipX(!!s.flip)
    this.safe = { x, y }
    this.savedAt = { x, y }
    this.cameras.main.centerOn(x, y)
    this.updateChunks()
  }

  /** after the "Resumed" message: a round with all 3 blanks filled goes on to its boss */
  afterResume() {
    if (this.filled.every(Boolean) && !this.boss && !this.roundOver && !this.race) this.bossAfterRound()
  }

  /** Take a word out of the bag: it goes back into its chest. */
  dropWord(bagIndex: number): Promise<void> | undefined {
    let sent: Promise<void> | undefined
    const [word] = this.backpack.splice(bagIndex, 1)
    const chest = this.chests.find((c) => c.opened && c.word === word)
    if (chest) {
      if (this.race && chest.sid !== undefined) sent = this.race.drop(chest.sid)
      chest.opened = false
      chest.hold = true
      chest.img.setTexture('chest').setScale(1)
      chest.glow = this.fx.chestIdle(chest.img)
    }
    this.events.emit('bag')
    return sent
  }

  /** Answer the lock question: right → the chest opens; wrong → shut for 5 s. */
  answerLock(choice: number): boolean {
    const q = this.lockQ
    if (!q) return false
    this.lockQ = null
    if (q.boss) {
      const ok = choice === q.correct
      this.boss?.answer(ok)
      return ok
    }
    if (q.ice) {
      if (choice === q.correct) {
        this.sfx.play('ok')
        this.unfreezeMe()
        return true
      }
      this.sfx.play('wrong')
      return false
    }
    if (q.door !== undefined) {
      const door = this.doors[q.door]
      if (choice === q.correct) {
        this.sfx.play('ok')
        this.openDoor(q.door)
        return true
      }
      door.until = this.time.now + 5000
      this.sfx.play('wrong')
      return false
    }
    const chest = this.chests[q.chest!]
    if (choice === q.correct) {
      chest.locked = false
      chest.img.setTexture('chest')
      this.sfx.play('ok')
      this.openChest(chest.id)
      return true
    }
    chest.lockUntil = this.time.now + 5000
    this.lastFullMsg = this.time.now + 1500 // let the 'wrong' message show first
    this.sfx.play('wrong')
    return false
  }

  /** Lock question closed without answering: a short pause before it asks again. */
  cancelLock() {
    const q = this.lockQ
    if (!q) return
    if (q.boss) {
      // closing a boss question counts as a wrong answer
      this.lockQ = null
      this.boss?.answer(false)
      return
    }
    if (q.door !== undefined) this.doors[q.door].until = this.time.now + 1500
    else if (q.chest !== undefined) this.chests[q.chest].lockUntil = this.time.now + 1500
    this.lockQ = null
  }

  /** Open a chest: lid opens, its word floats up and flies into the bag. */
  openChest(id: number) {
    const chest = this.chests[id]
    if (!chest || chest.opened || chest.pending || this.frozenUntil > this.time.now) return
    // just left: the chest stays shut for a few seconds (its countdown shows how long)
    if (this.time.now < (chest.leaveUntil ?? 0)) return
    if (this.race && (chest.other || !this.raceLive || this.raceFinished)) {
      if (chest.other && this.time.now - this.lastFullMsg > 2000) {
        this.lastFullMsg = this.time.now
        this.events.emit('raceTaken')
      }
      return
    }
    if (this.guarded(id)) {
      if (this.time.now - this.lastFullMsg > 2000) {
        this.lastFullMsg = this.time.now
        this.sfx.play('thud')
        this.events.emit('oniGuard')
      }
      return
    }
    if (chest.locked) {
      if (this.lockQ) return
      if (this.time.now < (chest.lockUntil ?? 0)) {
        if (this.time.now - this.lastFullMsg > 1500) {
          this.lastFullMsg = this.time.now
          this.sfx.play('thud')
          this.events.emit('lockWait')
          this.tweens.add({ targets: chest.img, angle: { from: -6, to: 6 }, yoyo: true, repeat: 2, duration: 60, onComplete: () => chest.img.setAngle(0) })
        }
        return
      }
      this.lockQ = { ...lockQuestion(Math.random, chest.word.jp), chest: id }
      this.sfx.play('tick')
      this.events.emit('lock', this.lockQ)
      return
    }
    // show what is inside: the player chooses (bag full → choose a word to throw away)
    if (this.peek !== null || this.lockQ) return
    this.peek = id
    this.sfx.play(this.backpack.length >= BAG_SIZE ? 'thud' : 'creak')
    this.tweens.add({ targets: chest.img, scaleX: { from: 1.15, to: 1 }, scaleY: { from: 0.9, to: 1 }, duration: 240, ease: 'Back.Out' })
    // alone the world waits while you choose; in a race the others keep going
    this.fx.sparkle(chest.x, chest.img.y - 8, 14)
    if (!this.race) this.scene.pause()
    this.events.emit('peek', chest)
  }

  /** 🧰 Which chest the hero stands at, if any: its "Tap to open" button
   *  shows at the bottom of the screen (the HUD listens for 'chestNear'). */
  private updateNearChest() {
    const now = this.time.now
    let near: number | null = null
    if (!this.attract && !this.warping && !this.jutsuBusy && this.peek === null && !this.lockQ && this.frozenUntil <= now && !(this.race && (!this.raceLive || this.raceFinished))) {
      let best = Infinity
      for (const c of this.chests) {
        if (c.opened || c.pending || c.other !== undefined || now < (c.leaveUntil ?? 0)) continue
        const dx = Math.abs(this.player.x - c.x)
        const dy = Math.abs(this.player.y - c.img.y)
        if (dx < 62 && dy < 80 && dx < best) {
          best = dx
          near = c.id
        }
      }
    }
    if (near === this.nearChest) return
    this.nearChest = near
    this.tweens.killTweensOf(this.nearRing)
    if (near === null) this.nearRing.setVisible(false)
    else {
      const c = this.chests[near]
      this.nearRing.setPosition(c.x, c.img.y + c.img.displayHeight / 2 - 4).setVisible(true).setAlpha(0.9)
      this.tweens.add({ targets: this.nearRing, scaleX: { from: 1.15, to: 1.4 }, scaleY: { from: 0.9, to: 1.1 }, alpha: { from: 0.95, to: 0.55 }, yoyo: true, repeat: -1, duration: 650, ease: 'Sine.InOut' })
    }
    this.events.emit('chestNear', near)
  }

  /** The "Tap to open" button (or E / Enter): open the chest you stand at. */
  tapChest() {
    const id = this.nearChest
    if (id === null || this.peek !== null || this.lockQ) return
    this.openChest(id)
  }

  /** The popup closed: the world runs again. (A pause asked for in the same
   *  moment can land after this, so look once more right after.) */
  private wake() {
    this.scene.resume()
    setTimeout(() => {
      if (this.sys?.settings && this.peek === null && this.scene.isPaused()) this.scene.resume()
    }, 0)
  }

  /** Popup: close it without taking the word (walk away and back to see it again). */
  leavePeek() {
    const id = this.peek
    if (id === null) return
    this.peek = null
    const chest = this.chests[id]
    if (chest) {
      chest.hold = true
      chest.leaveUntil = this.time.now + LEAVE_WAIT_MS
      chest.leaveTag?.destroy()
      chest.leaveTag = this.add
        .text(chest.x, chest.img.y - chest.img.displayHeight / 2 - 6, `⏳ ${Math.ceil(LEAVE_WAIT_MS / 1000)}`, { fontFamily: 'sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#1b1b2fcc', padding: { x: 7, y: 2 } })
        .setOrigin(0.5, 1)
        .setDepth(6)
    }
    this.wake()
  }

  /** Keeps the chest countdowns ticking and removes them when the wait is over. */
  private tickLeaveTags(now: number) {
    for (const c of this.chests) {
      if (!c.leaveTag) continue
      const left = (c.leaveUntil ?? 0) - now
      if (left <= 0 || c.opened) {
        c.leaveTag.destroy()
        c.leaveTag = undefined
        continue
      }
      c.leaveTag.setText(`⏳ ${Math.ceil(left / 1000)}`)
    }
  }

  /** Popup: put the word in the bag. With `drop`, that bag word is thrown
   *  away first (it goes back into its own chest). */
  takePeek(drop?: number): boolean {
    const id = this.peek
    if (id === null) return false
    this.peek = null
    this.wake()
    const chest = this.chests[id]
    if (!chest || chest.opened || chest.other !== undefined) return false
    if (drop !== undefined && this.backpack[drop]) {
      const thrown = this.backpack[drop]
      const sent = this.dropWord(drop)
      this.events.emit('threw', thrown)
      if (sent) {
        // race: the server must hear about the thrown word before the new one
        chest.pending = true
        sent.then(() => {
          chest.pending = false
          if (this.race && !chest.opened && chest.other === undefined) this.take(chest)
        })
        return true
      }
    }
    if (this.backpack.length >= BAG_SIZE) {
      this.events.emit('bagFull')
      this.sfx.play('thud')
      chest.hold = true
      return false
    }
    this.take(chest)
    return true
  }

  /** The word goes into the bag (in a race: if the server says it is still there). */
  private take(chest: Chest) {
    if (this.race && chest.sid !== undefined) {
      // first to the server gets it
      chest.pending = true
      this.race.take(chest.sid).then((r) => {
        chest.pending = false
        if (!this.race) return
        if (r.ok) return this.reveal(chest)
        chest.hold = true
        if (r.error === 'taken') {
          this.markOther(chest, -1)
          this.events.emit('raceTaken')
          this.race.refresh()
        } else if (r.error === 'have_word') this.events.emit('raceHave')
        else if (r.error === 'bag_full') this.events.emit('bagFull')
      })
      return
    }
    this.reveal(chest)
  }

  /** The chest opens: its word flies into the bag. */
  private reveal(chest: Chest) {
    chest.opened = true
    chest.img.setTexture('chest-open')
    this.fx.chestOpen(chest.img, chest.glow, chest.y - CHEST_UP)
    this.sfx.play('creak')
    this.time.delayedCall(260, () => this.sfx.play('chime'))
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
    this.events.emit('bag')
  }

  /** After 2 minutes: an arrow points to the nearest needed word (or the nearest gate). */
  private updateHint(time: number) {
    const easy = (this.registry.get('settings') as GameSettings).controls === 'easy'
    if (this.attract || time - this.roundStart < (easy ? HINT_AFTER_MS / 4 : HINT_AFTER_MS) || this.filled.every(Boolean)) {
      this.arrow.setVisible(false)
      return
    }
    const need = this.round.sentences
      .filter((s, i) => !this.filled[i] && !this.backpack.some((w) => w.jp === s.answer.jp))
      .map((s) => s.answer.jp)
    // the nearest open gate (any gate while all are guarded), unless a needed word is nearer
    const open = this.gates.filter((g) => g.open)
    const gate = (open.length ? open : this.gates).reduce((a, g) => (Math.abs(g.spot.x - this.player.x) < Math.abs(a.spot.x - this.player.x) ? g : a))
    let tx = gate.rect.centerX
    let ty = gate.rect.centerY
    let best = Infinity
    for (const c of this.chests) {
      if (c.opened || c.other || !need.includes(c.word.jp)) continue
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, c.x, c.y)
      if (d < best) {
        best = d
        tx = c.x
        ty = c.y - 20
      }
    }
    const a = Phaser.Math.Angle.Between(this.player.x, this.player.y, tx, ty)
    this.arrow
      .setVisible(Phaser.Math.Distance.Between(this.player.x, this.player.y, tx, ty) > 120)
      .setPosition(this.player.x + Math.cos(a) * 80, this.player.y - 10 + Math.sin(a) * 80)
      .setRotation(a)
  }

  /** 🤸 Tricks + 🪂 parachute (looks only; see hero-moves.ts). Returns true
   *  while the star jump wants the arms-out pose. */
  private updateMoves(time: number, onGround: boolean, water: boolean, jumpDown: boolean, body: Phaser.Physics.Arcade.Body): boolean {
    const busy = this.jutsuBusy || this.warping
    // --- parachute ---
    if (onGround || water || busy) {
      if (this.chuteOpen) this.closeChute()
      this.fallTop = this.player.y
    } else {
      // the highest point since leaving the ground
      this.fallTop = Math.min(this.fallTop, this.player.y)
      if (!this.chuteOpen && body.velocity.y > CHUTE.openSpeed && this.player.y - this.fallTop > CHUTE.openFallPx) this.openChute()
      if (this.chuteOpen) {
        // ease the fall down to a gentle glide (the physics speed limit, so it
        // is the same on slow and fast devices)
        this.chuteVy = Math.max(CHUTE.glideVy, this.chuteVy * 0.86)
        body.maxVelocity.y = this.chuteVy
        this.chute.setAngle(Math.sin(time / 380) * 5 + Phaser.Math.Clamp(-body.velocity.x * 0.025, -12, 12))
      }
    }
    // --- tricks ---
    if (this.trickPending && time - this.jumpAt > TRICK.delayMs) {
      this.trickPending = false
      // only on a full jump (still holding jump, still going up)
      if (!onGround && !water && !busy && !this.chuteOpen && jumpDown && body.velocity.y < 0) {
        const kind = pickTrick(this.lastTrick)
        this.lastTrick = kind
        this.tweens.killTweensOf(this.look)
        this.look.setOrigin(0.5, 0.5)
        this.trick = { kind, start: time, dir: this.player.flipX ? -1 : 1 }
        if (kind === 'star') this.fx.sparkle(this.player.x, this.player.y - 10, 14)
        if (kind === 'spin' || kind === 'tuck') this.sfx.play('whoosh')
      }
    }
    if (!this.trick) return false
    const { kind, start, dir } = this.trick
    const p = (time - start) / TRICK.ms[kind]
    if (p >= 1 || onGround || water || busy || this.chuteOpen) {
      this.endTrick()
      return false
    }
    const pose = trickPose(kind, p, dir)
    this.look.setAngle(pose.angle).setScale(pose.sx * HERO_S, pose.sy * HERO_S)
    if (kind === 'tuck' && time > this.nextTrail) {
      this.nextTrail = time + 45
      this.fx.runDust(this.player.x, this.player.y)
    }
    return pose.cast
  }

  private endTrick() {
    this.trick = null
    this.look.setAngle(0).setOrigin(0.5, 1)
    // a landing squash may have just started: let it play
    if (!this.tweens.isTweening(this.look)) this.look.setScale(HERO_S)
  }

  private openChute() {
    if (this.trick) this.endTrick()
    this.chuteOpen = true
    this.chuteVy = Math.max(CHUTE.glideVy, (this.player.body as Phaser.Physics.Arcade.Body).velocity.y)
    this.tweens.killTweensOf(this.chute)
    this.chute.setVisible(true).setAlpha(1).setScale(0.18, 0.06).setAngle(0).setPosition(this.player.x, this.player.y + CHUTE.hangY)
    this.tweens.add({ targets: this.chute, scaleX: 0.75, scaleY: 0.75, duration: 380, ease: 'Back.Out' })
    this.sfx.play('whoosh')
    this.events.emit('chute')
  }

  private closeChute() {
    this.chuteOpen = false
    ;(this.player.body as Phaser.Physics.Arcade.Body).maxVelocity.y = PLAYER.maxFall
    this.tweens.killTweensOf(this.chute)
    this.tweens.add({ targets: this.chute, scaleY: 0.05, alpha: 0, duration: 220, ease: 'Sine.In', onComplete: () => this.chute.setVisible(false) })
  }

  /** Squash / stretch the picture (not the physics body), then spring back. */
  private squash(sx: number, sy: number) {
    this.tweens.killTweensOf(this.look)
    this.look.setScale(sx * HERO_S, sy * HERO_S)
    this.tweens.add({ targets: this.look, scaleX: HERO_S, scaleY: HERO_S, duration: 220, ease: 'Back.Out' })
  }

  private inWater(): boolean {
    const b = this.player.body as Phaser.Physics.Arcade.Body
    return this.waterRects.some((r) => r.contains(b.center.x, b.center.y))
  }

  // ---- gold coins: spin the ones nearby, collect on touch ----
  private updateCoins(time: number) {
    const ci = Math.floor(this.player.x / (CHUNK_COLS * TILE))
    const spin = Math.cos(time / 260)
    for (let i = ci - 2; i <= ci + 2; i++) {
      const list = this.coinChunks.get(i)
      if (!list) continue
      for (let j = list.length - 1; j >= 0; j--) {
        const c = list[j]
        c.scaleX = 0.25 + 0.75 * Math.abs(spin)
        if (Math.abs(c.x - this.player.x) < 34 && Math.abs(c.y - this.player.y) < 60) {
          list.splice(j, 1)
          this.collectCoin(c)
        }
      }
    }
  }

  private collectCoin(c: Phaser.GameObjects.Image) {
    this.coinCount++
    this.coinsGot.add(c.getData('ci') as number)
    this.sfx.play('coin')
    this.events.emit('coins', this.coinCount)
    this.tweens.add({ targets: c, y: c.y - 50, alpha: 0, scale: 1.4, duration: 380, ease: 'Quad.Out', onComplete: () => c.destroy() })
  }

  // ---- decorations: only the chunks near the camera exist ----
  private takeImage(key: string): Phaser.GameObjects.Image {
    const list = this.pool.get(key)
    const img = list?.pop()
    if (img) return img.setActive(true).setVisible(true)
    return this.add.image(0, 0, key)
  }

  private updateChunks() {
    // only the 20 × 20-tile chunks around the camera exist (left/right and up/down)
    const view = this.cameras.main.worldView
    const cw = CHUNK_COLS * TILE
    const ch = CHUNK_ROWS * TILE
    const x0 = Math.max(0, Math.floor((view.x - 600) / cw))
    const x1 = Math.min(CHUNKS_X - 1, Math.floor((view.right + 600) / cw))
    const y0 = Math.max(0, Math.floor((view.y - 600) / ch))
    const y1 = Math.min(CHUNKS_Y - 1, Math.floor((view.bottom + 600) / ch))
    const want = new Set<number>()
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) want.add(cy * CHUNKS_X + cx)
    for (const [i, imgs] of this.chunks) {
      if (!want.has(i)) {
        for (const img of imgs) {
          this.spinning.delete(img)
          img.setActive(false).setVisible(false)
          const key = img.texture.key
          if (!this.pool.has(key)) this.pool.set(key, [])
          this.pool.get(key)!.push(img)
        }
        this.chunks.delete(i)
      }
    }
    for (const i of want) {
      if (this.chunks.has(i)) continue
      const imgs = this.world.decos[i].map((d: Deco) => {
        const img = this.takeImage(`deco-${d.kind}`)
        const [, h] = DECO_SIZE[d.kind]
        img
          .setOrigin(0.5, 1)
          .setPosition(d.x, d.y + (d.kind === 'boat' ? 6 : 2))
          .setScale(d.scale)
          .setFlipX(d.flip)
          .setDepth(d.kind === 'house' || d.kind === 'torii' || d.kind === 'windmill' || d.kind === 'watchtower' ? -2 : d.kind === 'flower' || d.kind === 'crop' || d.kind === 'vine' ? 1 : -1)
          .setTint(d.tint ?? 0xffffff)
        if (d.kind === 'house') img.setDisplaySize(DECO_SIZE.house[0] * d.scale, h)
        return img
      })
      for (const d of this.world.decos[i]) {
        if (d.kind !== 'windmill') continue
        const blades = this.takeImage('windmill-blades')
          .setOrigin(0.5)
          .setPosition(d.x, d.y + 2 - (DECO_SIZE.windmill[1] - 52) * d.scale)
          .setScale(0.95 * d.scale)
          .setFlipX(false)
          .setTint(0xffffff)
          .setDepth(-1.5)
        this.spinning.add(blades)
        imgs.push(blades)
      }
      this.chunks.set(i, imgs)
    }
  }

  /** ❤️ just hit: the hero blinks while safe for a moment */
  private blinkHurt(time: number) {
    if (this.warping) return
    if (time < this.hurtUntil && !this.jutsuBusy) this.look.setAlpha(Math.floor(time / 90) % 2 ? 0.35 : 1)
    else if (this.hurtUntil && !this.jutsuBusy) {
      this.hurtUntil = 0
      this.look.setAlpha(1)
    }
  }

  update(time: number, dtMs: number) {
    const body = this.player.body as Phaser.Physics.Arcade.Body
    if (this.attract) {
      const cam = this.cameras.main
      cam.scrollX += dtMs * 0.04
      // the hero stays about 62 % down the screen (at any zoom)
      cam.scrollY += ((this.player.y - cam.height / 2 - (cam.height * 0.12) / cam.zoom) - cam.scrollY) * 0.05
    }
    const opts = this.registry.get('opts') as GameOptions
    this.autoSave(time)
    if (this.race) {
      this.updateRace(time)
      this.updateIce()
    } else if (this.onis.length && !this.boss) this.updateOnis(time, dtMs)
    const down = (ks: Phaser.Input.Keyboard.Key[]) => ks.some((k) => k.isDown)
    const locked = this.controls.locked || this.frozenUntil > this.time.now || this.jutsuBusy
    let dir = locked ? 0 : (down(this.keys.right) ? 1 : 0) - (down(this.keys.left) ? 1 : 0)
    if (!locked && dir === 0 && Math.abs(this.controls.touchX) > 0.2) dir = this.controls.touchX
    const jumpDown = !locked && (down(this.keys.jump) || this.controls.touchJump)
    if (locked) this.controls.magicTaps = 0
    if (this.controls.jutsuTaps > 0) {
      this.controls.jutsuTaps = 0
      if (!locked) this.jutsu()
    }
    const water = this.inWater()

    // run (accelerate, then drag stops you)
    body.setAccelerationX(dir * PLAYER.accel * (water ? 0.5 : 1))
    const max = PLAYER.speed * (water ? 0.55 : 1) * Math.max(0.35, Math.abs(dir) || 1)
    if (Math.abs(body.velocity.x) > max) body.setVelocityX(Math.sign(body.velocity.x) * max)
    if (dir !== 0) this.player.setFlipX(dir < 0)

    // jump: coyote time + jump buffer + shorter jump when released early
    const onGround = body.blocked.down || body.touching.down
    // lava: remember safe ground, and send the player back there on a touch
    const feet = new Phaser.Geom.Rectangle(body.x + 4, body.bottom - 10, body.width - 8, 12)
    const nearLava = this.lavaRects.some((q) => Phaser.Geom.Intersects.RectangleToRectangle(feet, new Phaser.Geom.Rectangle(q.x - 40, q.y - 30, q.width + 80, q.height + 30)))
    if (onGround && !water && !nearLava) this.safe = { x: this.player.x, y: this.player.y }
    if (time > this.burnedAt + 600 && this.lavaRects.some((q) => Phaser.Geom.Intersects.RectangleToRectangle(feet, q))) this.burn(time)
    if (onGround) this.lastGround = time
    if (jumpDown && !this.jumpWasDown) this.jumpPressedAt = time
    if (water) {
      body.setGravityY(-PLAYER.gravity * 0.7)
      if (body.velocity.y > 160) body.setVelocityY(160)
      if (jumpDown && !this.jumpWasDown) {
        // at the top of the water (head out) you can jump out properly
        const pool = this.waterRects.find((q) => q.contains(body.center.x, body.center.y))
        const atTop = !!pool && body.center.y < pool.y + 50
        body.setVelocityY(-PLAYER.jump * (atTop ? 1.3 : 0.55))
      }
    } else {
      body.setGravityY(0)
      if (time - this.jumpPressedAt < PLAYER.bufferMs && time - this.lastGround < PLAYER.coyoteMs) {
        body.setVelocityY(-PLAYER.jump)
        this.squash(0.82, 1.18)
        this.sfx.play('jump')
        this.jumpAt = time
        this.trickPending = true
        this.jumpPressedAt = -1e9
        this.lastGround = -1e9
      }
      if (!jumpDown && body.velocity.y < -PLAYER.jump * 0.45) body.setVelocityY(-PLAYER.jump * 0.45)
    }
    this.jumpWasDown = jumpDown

    // magic: tap = normal orb; hold = 🎯 charge, let go = big orb when full
    const magicDown = !locked && (down(this.keys.magic) || this.controls.touchMagic)
    if (locked) this.stopCharge()
    else if (magicDown) {
      if (!this.chargeFrom) this.chargeFrom = time
      this.controls.magicTaps = 0
      this.drawCharge(time)
    } else if (this.chargeFrom) {
      const held = time - this.chargeFrom
      this.stopCharge()
      this.fireMagic(time, held >= CHARGE.fullMs)
    } else if (this.controls.magicTaps > 0) {
      // a tap shorter than one frame
      this.controls.magicTaps = 0
      this.fireMagic(time)
    }

    // animation
    // landing puff + squash, running dust, water splash + bubbles
    const feetY = this.player.y + HERO_H / 2 - 2
    if (onGround && !this.wasGround && this.lastVy > 300) {
      this.fx.landPuff(this.player.x, feetY, Math.min(1, this.lastVy / PLAYER.maxFall))
      this.sfx.play('land')
      this.squash(1.22, 0.8)
      this.landUntil = time + 130
      if (this.lastVy > PLAYER.maxFall * 0.8) this.pantUntil = time + 2500
    }
    if (onGround && Math.abs(body.velocity.x) > 200 && time > this.nextDust) {
      this.nextDust = time + 110
      this.fx.runDust(this.player.x - Math.sign(body.velocity.x) * 10, feetY)
    }
    if (onGround && !water && Math.abs(body.velocity.x) > 60 && time > this.nextStep) {
      this.nextStep = time + (Math.abs(body.velocity.x) > 250 ? 250 : 340)
      this.sfx.play('step')
    }
    if (water && !this.wasWater && this.lastVy > 120) {
      const r = this.waterRects.find((q) => q.contains(body.center.x, body.center.y))
      if (r) this.fx.splash(this.player.x, r.y)
      this.sfx.play('splash')
    }
    if (water && time > this.nextBubble) {
      this.nextBubble = time + 650
      this.fx.bubble(this.player.x + (this.player.flipX ? -12 : 12), this.player.y - 20)
    }
    this.wasGround = onGround
    this.wasWater = water
    this.lastVy = body.velocity.y

    const running = onGround && Math.abs(body.velocity.x) > 20
    if (!running) this.runSince = 0
    else if (!this.runSince) this.runSince = time
    else if (time - this.runSince > 2000) this.pantUntil = time + 3000
    if (running || !onGround) this.stillSince = time
    const trickCast = this.updateMoves(time, onGround, water, jumpDown, body)
    let anim = 'idle'
    if (time < this.castUntil || trickCast) anim = 'cast'
    else if (water && !onGround) anim = 'swim'
    else if (!onGround) anim = body.velocity.y < 0 ? 'jump' : 'fall'
    else if (time < this.landUntil) anim = 'land'
    else if (running) anim = 'run'
    else if (time < this.pantUntil) anim = 'pant'
    else {
      // standing still: now and then look around, fix the hat or check the compass
      const cur = this.look.anims.currentAnim?.key
      const fidgeting = (cur === 'look' || cur === 'hat' || cur === 'compass') && this.look.anims.isPlaying
      if (fidgeting) anim = cur
      else if (time - this.stillSince > 4500) {
        anim = ['look', 'hat', 'compass'][this.fidget++ % 3]
        this.stillSince = time
      }
    }
    if (this.look.anims.currentAnim?.key !== anim) this.look.play(anim, true)

    // water + waterfall motion
    for (const w of this.waterSprites) w.tilePositionX += dtMs * 0.03
    for (const l of this.lavaSprites) l.tilePositionX += dtMs * 0.012
    for (const f of this.falls) f.tilePositionY -= dtMs * 0.45

    this.updateChunks()
    for (const b of this.spinning) b.rotation += dtMs * 0.0012
    this.updateCoins(time)
    if (this.boss) {
      // 👹 in the boss arena: no zones, gates, chests or hints
      this.boss.update(time, dtMs)
      this.updateBalls(time)
      this.blinkHurt(time)
      return
    }

    // zone + underground → HUD banner and sky colour
    const col = Phaser.Math.Clamp(Math.floor(this.player.x / TILE), 0, this.world.surface.length - 1)
    const row = Math.floor(this.player.y / TILE)
    const zone = zoneAt(col, row)
    // the sky islands are above the ground, the treasure valley is a world of its own (not "underground")
    const under = zone.key !== 'treasure' && zone.key !== 'sky' && this.player.y > (this.world.surface[col] + 3) * TILE
    const bg = this.scene.get('bg') as BackgroundScene
    this.fx.update(time, zone.key, under, THEMES[this.themeIndex].fx !== '')
    this.sfx.setZone(zone.key, under)

    // ⛩️ standing in an open Energy Gate shows a "tap to answer" button (it
    // never opens by itself, so jumping around a gate never gets you stuck);
    // a guarded gate says to beat its guards first
    const view = this.cameras.main.worldView
    for (const g of this.gates) g.art.update(time, dtMs, view)
    const at = this.gates.findIndex((g) => g.rect.contains(this.player.x, this.player.y))
    const inDoor = at >= 0 && this.gates[at].open
    if (inDoor !== this.atDoor) {
      this.atDoor = inDoor
      this.events.emit('doorNear', inDoor)
    }
    const sealed = at >= 0 && !this.gates[at].open ? at : -1
    if (sealed !== this.inSealed) {
      this.inSealed = sealed
      if (sealed >= 0 && !this.attract) this.events.emit('gateSealed')
    }
    this.updateBalls(time)
    this.blinkHurt(time)
    this.updateHint(time)
    this.tickLeaveTags(time)
    this.updateNearChest()
    for (const c of this.chests) if (c.hold && Phaser.Math.Distance.Between(this.player.x, this.player.y, c.x, c.y - CHEST_UP) > 80) c.hold = false
    if (zone.key !== this.zoneKey || under !== this.wasUnder) {
      this.zoneKey = zone.key
      this.wasUnder = under
      bg.setSky(under ? 0x2b2438 : zone.sky, under)
      this.events.emit('zone', under ? opts.labels.underground : opts.labels[`zone_${zone.key}`])
    }
  }
}

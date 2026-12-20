// Start menu: shown over the slowly drifting world before play begins.
// ▶ Start Game · 👥 Multiplayer (coming soon) · ⚙️ Settings · ❓ How to Play ·
// ← Back to Gakuzen. Settings are remembered on this device (localStorage).

import Phaser from 'phaser'
import { dprOf, uiCamera, view } from '../view'
import { saveSettings, type GameSettings } from '../settings'
import { JUTSU_ICON, JUTSU_STYLES, type JutsuStyle } from '../jutsu-styles'
import type { GameSound } from '../sound'
import { HERO_KINDS, type HeroKind } from '../constants'
import { HERO_H } from '../textures'
import { GLOW, HERO_S, PORTRAIT, magicAdd, magicGlow, magicTint, makePortraits, orbTex, partTex } from '../hero-art'
import { miniGate } from '../gate-art'
import type { GameOptions, WorldScene } from './world-scene'
import type { RaceNet } from '../race'

const FONT = 'sans-serif'
type Btn = Phaser.GameObjects.Container

export class MenuScene extends Phaser.Scene {
  private opts!: GameOptions
  private settings!: GameSettings
  private root!: Phaser.GameObjects.Container
  private shade!: Phaser.GameObjects.Graphics
  private title!: Phaser.GameObjects.Text
  private hero!: Phaser.GameObjects.Sprite
  /** light rays + a turning magic circle behind / under the big hero */
  private rays!: Phaser.GameObjects.Image
  private ring!: Phaser.GameObjects.Graphics
  private motes!: Phaser.GameObjects.Particles.ParticleEmitter
  private startGlow!: Phaser.GameObjects.Image
  /** the hero picker's "show this hero" (set while the picker is open) */
  private showPick: ((k: HeroKind) => void) | null = null
  buttons: Btn[] = []
  private toast!: Phaser.GameObjects.Text
  /** the open panel (settings / how to play), if any */
  panel: Phaser.GameObjects.Container | null = null
  panelKind: 'settings' | 'how' | 'hero' | 'newgame' | null = null
  /** the hero picker was opened by ▶ Start (so it shows ▶ instead of ✕) */
  private pickThenStart = false
  /** ▶ Continue was tapped (a hero or name is chosen first) */
  private resumeNext = false
  private leaving = false
  /** the How to Play demos' timers and moving parts (stopped when the panel closes) */
  private demo: { timers: Phaser.Time.TimerEvent[]; objs: Phaser.GameObjects.GameObject[] } = { timers: [], objs: [] }

  constructor() {
    super('menu')
  }

  create() {
    this.opts = this.registry.get('opts') as GameOptions
    this.settings = this.registry.get('settings') as GameSettings
    this.leaving = false
    uiCamera(this)
    this.panel = null
    this.panelKind = null
    const L = this.opts.labels
    this.shade = this.add.graphics()
    this.root = this.add.container(0, 0)
    makeMenuTextures(this)
    // ✨ magic sparkles floating up over the whole screen, in the hero's colour
    this.motes = this.add.particles(0, 0, 'spark', {
      x: { min: 0, max: 1 },
      y: 0,
      lifespan: { min: 3500, max: 6500 },
      speedY: { min: -40, max: -14 },
      speedX: { min: -10, max: 10 },
      scale: { start: 0.9, end: 0 },
      alpha: { start: 0.9, end: 0 },
      blendMode: 'ADD',
      frequency: 140,
    })
    this.title = this.add
      .text(0, 0, L.menuTitle, { fontFamily: FONT, fontSize: '50px', fontStyle: '900', color: '#ffd43b', stroke: '#2b1406', strokeThickness: 10, align: 'center', padding: { x: 8, y: 8 } })
      .setOrigin(0.5)
      .setShadow(0, 5, 'rgba(0,0,0,0.45)', 8, true, true)
    // gold → orange inside the letters, with a light sweeping across now and then
    const tg = this.title.context.createLinearGradient(0, 0, 0, this.title.height)
    tg.addColorStop(0.15, '#fff3a3')
    tg.addColorStop(0.55, '#ffc21a')
    tg.addColorStop(0.95, '#ff7a1a')
    this.title.setFill(tg)
    this.title.preFX?.addShine(0.5, 0.35, 5)
    this.tweens.add({ targets: this.title, angle: { from: -1.2, to: 1.2 }, yoyo: true, repeat: -1, duration: 2200, ease: 'Sine.InOut' })
    // light rays + a magic circle under the big hero
    this.rays = this.add.image(0, 0, 'menu-rays').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55)
    this.tweens.add({ targets: this.rays, angle: 360, repeat: -1, duration: 40000 })
    this.tweens.add({ targets: this.rays, alpha: { from: 0.35, to: 0.65 }, yoyo: true, repeat: -1, duration: 2600, ease: 'Sine.InOut' })
    this.ring = this.add.graphics()
    // the hero, big, breathing; now and then looks around / fixes the hat / shows off its magic
    this.hero = this.add.sprite(0, 0, this.worldScene.heroKey, 0).setOrigin(0.5, 1)
    this.hero.play('idle')
    this.time.addEvent({
      delay: 4200,
      loop: true,
      callback: () => {
        if (this.panel || this.leaving || !this.hero.visible) return
        const k = Phaser.Utils.Array.GetRandom(['look', 'hat', 'magic', 'magic'])
        if (k === 'magic') return this.showOff()
        this.hero.play(k)
        this.hero.once('animationcomplete', () => this.hero.play('idle'))
      },
    })
    this.startGlow = this.add.image(0, 0, GLOW).setTint(0xff922b).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7)
    this.tweens.add({ targets: this.startGlow, alpha: { from: 0.35, to: 0.85 }, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.InOut' })
    this.heroColours()
    // 💾 a saved solo game: ▶ Continue (Round N) + New Game instead of Start
    const save = this.opts.save
    const items: [string, number, () => void, string?][] = [
      ...(save
        ? ([
            [`▶  ${L.continueGame.replace('{n}', String(save.round + 1))}`, 0xf76707, () => this.startGame(true)],
            [`✨  ${L.newGame}`, 0x0ca678, () => this.openPanel('newgame')],
          ] as [string, number, () => void][])
        : ([[`▶  ${L.start}`, 0xf76707, () => this.startGame()]] as [string, number, () => void][])),
      [`🧑  ${L.character}`, 0xae3ec9, () => this.openPanel('hero')],
      [`👥  ${L.multiplayer}`, 0x1c7ed6, () => this.openRace(), this.opts.openRace ? undefined : L.comingSoon],
      [`⚙️  ${L.settings}`, 0x495057, () => this.openPanel('settings')],
      [`❓  ${L.howTo}`, 0x2f9e44, () => this.openPanel('how')],
      [`←  ${L.backGakuzen}`, 0xffffff, () => this.exit()],
    ]
    this.buttons = items.map(([text, color, fn, badge]) => this.button(text, color, fn, badge))
    this.root.add([this.motes, this.rays, this.ring, this.hero, this.title, this.startGlow, ...this.buttons])
    this.toast = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#fff3bf', backgroundColor: 'rgba(95,61,196,0.92)', padding: { x: 14, y: 8 } })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(30)
    const kb = this.input.keyboard
    kb?.on('keydown-ENTER', () => !this.panel && this.startGame(!!this.opts.save))
    kb?.on('keydown-ESC', () => this.closePanel())
    this.scale.on('resize', this.layout, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this))
    this.layout()
    // fade in: the title drops in, the buttons slide in one by one, the Start button breathes
    this.root.setAlpha(0)
    this.tweens.add({ targets: this.root, alpha: 1, duration: 400 })
    const ty = this.title.y
    this.tweens.add({ targets: this.title, y: { from: ty - 60, to: ty }, duration: 650, ease: 'Bounce.Out' })
    this.buttons.forEach((b, i) => {
      const x = b.x
      b.setAlpha(0)
      this.tweens.add({ targets: b, x: { from: x + 90, to: x }, alpha: 1, delay: i * 50, duration: 340, ease: 'Back.Out' })
    })
    this.tweens.add({ targets: this.buttons[0], scaleX: '*=1.04', scaleY: '*=1.04', yoyo: true, repeat: -1, delay: 700, duration: 700, ease: 'Sine.InOut' })
    // ❓ How to Play opens by itself the first time on this device
    let seen = true
    try {
      seen = localStorage.getItem('gakuzen.game.howSeen') === '1'
      if (!seen) localStorage.setItem('gakuzen.game.howSeen', '1')
    } catch {
      seen = true
    }
    if (!seen) this.openPanel('how')
  }

  /** a rounded button: colour block + label (white button = dark text) */
  private button(text: string, color: number, fn: () => void, badge?: string): Btn {
    const w = 300
    const h = 54
    const light = color === 0xffffff
    // a glossy pill: soft shadow, darker bottom, light top shine, white rim
    const c0 = Phaser.Display.Color.IntegerToColor(color)
    const dark = Phaser.Display.Color.GetColor(c0.red * 0.72, c0.green * 0.72, c0.blue * 0.72)
    const g = this.add.graphics()
    g.fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2 + 2, -h / 2 + 6, w, h, h / 2)
    g.fillStyle(light ? 0xd9c8a8 : dark, 1).fillRoundedRect(-w / 2, -h / 2 + 3, w, h, h / 2)
    g.fillStyle(color, light ? 0.95 : 1).fillRoundedRect(-w / 2, -h / 2, w, h - 3, h / 2)
    g.fillStyle(0xffffff, light ? 0.5 : 0.22).fillRoundedRect(-w / 2 + 10, -h / 2 + 4, w - 20, h * 0.36, h * 0.18)
    g.lineStyle(2.5, 0xffffff, light ? 0 : 0.8).strokeRoundedRect(-w / 2, -h / 2, w, h - 1, h / 2)
    const t = this.add
      .text(0, -1, text, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: light ? '#3b1f0b' : '#ffffff' })
      .setOrigin(0.5)
      .setShadow(0, 2, light ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.3)', 2)
    const parts: Phaser.GameObjects.GameObject[] = [g, t]
    if (badge) {
      parts.push(
        this.add
          .text(w / 2 - 6, -h / 2 - 4, badge, { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#3b1f0b', backgroundColor: '#ffd43b', padding: { x: 6, y: 2 } })
          .setOrigin(1, 0.5),
      )
    }
    const c = this.add.container(0, 0, parts).setSize(w, h)
    c.setInteractive({ useHandCursor: true })
    c.on('pointerover', () => this.tweens.add({ targets: c, scale: c.getData('s') * 1.05, duration: 120 }))
    c.on('pointerout', () => this.tweens.add({ targets: c, scale: c.getData('s'), duration: 120 }))
    c.on('pointerdown', () => {
      if (this.panel || this.leaving) return
      this.tick()
      this.tweens.add({ targets: c, scale: c.getData('s') * 0.92, yoyo: true, duration: 80, onComplete: fn })
    })
    c.setData('s', 1)
    return c
  }

  private layout() {
    const { width, height } = view(this)
    // (7 buttons with a saved game: a little smaller to fit)
    const s = Math.min(1, height / (560 + Math.max(0, this.buttons.length - 6) * 60), width / 720)
    this.shade.clear()
    this.shade.fillGradientStyle(0x0b1030, 0x0b1030, 0x0b1d3a, 0x0b1d3a, 0.7, 0.7, 0.15, 0.15).fillRect(0, 0, width, height * 0.5)
    this.shade.fillGradientStyle(0x0b1d3a, 0x0b1d3a, 0x0b1030, 0x0b1030, 0.15, 0.15, 0.65, 0.65).fillRect(0, height * 0.5, width, height * 0.5)
    // darker at the sides (a soft vignette)
    this.shade.fillGradientStyle(0x060818, 0x060818, 0x060818, 0x060818, 0.45, 0, 0.45, 0).fillRect(0, 0, width * 0.18, height)
    this.shade.fillGradientStyle(0x060818, 0x060818, 0x060818, 0x060818, 0, 0.45, 0, 0.45).fillRect(width * 0.82, 0, width * 0.18, height)
    this.motes.setConfig({ ...this.motes.config, x: { min: 0, max: width }, y: height + 10 })
    this.heroColours()
    this.title.setPosition(width / 2, 52 + 44 * s).setScale(Math.min(s * 1.1, (width - 40) / (this.title.width || 1)))
    const top = 96 + 84 * s
    const gap = 60 * s
    const wide = width >= 640
    const bx = wide ? width * 0.62 : width / 2
    this.buttons.forEach((b, i) => {
      b.setData('s', s)
      b.setScale(s).setPosition(bx, top + i * gap)
    })
    this.startGlow.setPosition(bx, top).setScale((340 * s) / 96, (90 * s) / 96)
    this.hero.setVisible(wide).setScale(2.3 * s * HERO_S).setX(width * 0.27)
    this.rays.setVisible(wide).setScale((300 * s) / 256)
    this.ring.setVisible(wide)
    this.toast.setPosition(width / 2, height - 40)
    if (this.panelKind) this.openPanel(this.panelKind)
  }

  private tick() {
    // after the first tap the browser allows sound: start it, then click
    const snd = this.registry.get('sound') as GameSound
    snd.start()
    snd.play('tick')
  }

  private get worldScene() {
    return this.scene.get('world') as WorldScene
  }

  /** Pick a hero: remembered on this device, the world switches at once. */
  pickHero(k: HeroKind) {
    this.settings.hero = k
    this.settings.heroChosen = true
    saveSettings(this.settings)
    this.registry.set('settings', this.settings)
    const prev = this.hero.texture.key.replace(/^hero-/, '') as HeroKind
    this.worldScene.setHero()
    this.hero.setTexture(this.worldScene.heroKey, 0).play('idle')
    this.heroColours()
    this.tick()
    if (this.panelKind === 'hero' && this.showPick) this.showPick(k)
    else this.openPanel('hero')
    // the old hero's big picture sheet is not needed any more
    if (prev !== k) this.worldScene.freeHero(prev)
  }

  /** the floating sparkles + rays + magic circle take the hero's magic colour */
  private heroColours() {
    const c = magicGlow(this.settings.hero)
    this.motes?.setParticleTint(c)
    this.rays?.setTint(c)
  }

  /** ✨ the big hero throws its own magic ball up into the sky, where it bursts */
  private showOff() {
    const h = this.settings.hero
    const sc = this.hero.scaleX / HERO_S
    this.hero.play('cast')
    this.time.delayedCall(700, () => this.hero.active && this.hero.play('idle'))
    const x0 = this.hero.x + 31 * sc
    const y0 = this.hero.y - 62 * sc
    const orb = this.add.image(x0, y0, orbTex(h)).setScale(HERO_S * sc * 0.9).setBlendMode(magicAdd(h) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
    const tint = magicTint(h)
    const trail = this.add.particles(0, 0, partTex(h), { follow: orb, lifespan: 420, speed: { min: 5, max: 40 }, scale: { start: 0.5 * sc, end: 0 }, alpha: { start: 0.9, end: 0 }, rotate: { min: 0, max: 360 }, frequency: 18, ...(tint ? { tint } : {}) })
    this.root.add([trail, orb])
    const { width } = view(this)
    const tx = Math.min(width * 0.45, x0 + 130 * sc)
    const ty = Math.max(150, y0 - 60 * sc)
    const k = { t: 0 }
    ;(this.registry.get('sound') as GameSound).play('whoosh')
    this.tweens.add({
      targets: k,
      t: 1,
      duration: 650,
      ease: 'Sine.Out',
      onUpdate: () => orb.setPosition(Phaser.Math.Linear(x0, tx, k.t), Phaser.Math.Linear(y0, ty, k.t) - Math.sin(k.t * Math.PI) * 40 * sc).setAngle(k.t * 360),
      onComplete: () => {
        const flash = this.add.image(orb.x, orb.y, GLOW).setTint(magicGlow(h)).setBlendMode(Phaser.BlendModes.ADD).setScale(0.5 * sc)
        this.tweens.add({ targets: flash, scale: 2.4 * sc, alpha: 0, duration: 420, onComplete: () => flash.destroy() })
        const burst = this.add.particles(orb.x, orb.y, partTex(h), { speed: { min: 60, max: 220 }, lifespan: 700, scale: { start: 0.55 * sc, end: 0 }, rotate: { min: 0, max: 360 }, gravityY: 120, emitting: false, ...(tint ? { tint } : {}) })
        this.root.add([flash, burst])
        burst.explode(18)
        orb.destroy()
        trail.stop()
        this.time.delayedCall(900, () => (trail.destroy(), burst.destroy()))
      },
    })
  }

  /** 👥 Multiplayer: the race lobby (a hero name first). */
  openRace() {
    if (!this.opts.openRace) return this.say(`👥 ${this.opts.labels.comingSoon}`)
    if (this.leaving) return
    this.tick()
    if (!this.opts.heroName) return this.askName(() => this.opts.openRace?.())
    this.opts.openRace()
  }

  /** The host pressed Start: everyone's world gets the race, the menu fades. */
  startRace(net: RaceNet) {
    if (this.leaving) return
    this.leaving = true
    this.closePanel()
    this.worldScene.startRace(net)
    this.tweens.add({
      targets: [this.root, this.shade],
      alpha: 0,
      duration: 350,
      onComplete: () => {
        this.worldScene.begin()
        this.scene.stop()
      },
    })
  }

  /** Open the page's name box; the world shows the new name at once. */
  askName(after?: () => void) {
    if (!this.opts.askName) return
    this.tick()
    this.opts.askName((name) => {
      this.worldScene.setHeroName(name)
      if (after) after()
    })
  }

  update() {
    // keep the big explorer standing on the ground line of the world behind
    const w = this.scene.get('world') as WorldScene
    const cam = w.cameras.main
    const feet = ((w.player.y + HERO_H / 2 - cam.worldView.y) * cam.zoom) / dprOf(this)
    this.hero.setY(Math.min(view(this).height - 8, feet + 4))
    const sc = this.hero.scaleX / HERO_S
    this.rays.setPosition(this.hero.x, this.hero.y - 52 * sc)
    // the magic circle turns under the feet (drawn flat, like on the ground)
    const r = this.ring.clear()
    if (!this.hero.visible) return
    const c = magicGlow(this.settings.hero)
    const cx = this.hero.x
    const cy = this.hero.y - 2
    const rx = 46 * sc
    const ry = 11 * sc
    const t = this.time.now / 2400
    r.lineStyle(2.4 * sc * 0.6, c, 0.85).strokeEllipse(cx, cy, rx * 2, ry * 2)
    r.lineStyle(1.4 * sc * 0.6, 0xffffff, 0.55).strokeEllipse(cx, cy, rx * 1.55, ry * 1.55)
    for (let i = 0; i < 12; i++) {
      const a = t + (i / 12) * Math.PI * 2
      const near = Math.sin(a) > 0 ? 1 : 0.45
      r.fillStyle(i % 3 ? c : 0xffffff, 0.9 * near).fillCircle(cx + Math.cos(a) * rx * 0.88, cy + Math.sin(a) * ry * 0.88, (i % 3 ? 1.6 : 2.4) * sc * 0.6)
    }
  }

  private say(text: string) {
    this.toast.setText(text)
    this.tweens.killTweensOf(this.toast)
    this.toast.setAlpha(1)
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1800, duration: 500 })
  }

  /** ▶ Start Game: fade the menu out and let the world begin. */
  startGame(resume = this.resumeNext) {
    if (this.leaving) return
    this.resumeNext = resume && !!this.opts.save
    // first time: choose a hero before playing
    if (!this.settings.heroChosen) {
      this.pickThenStart = true
      this.openPanel('hero')
      return
    }
    // then a hero name (unique, saved on the server) before playing
    if (!this.opts.heroName && this.opts.askName) {
      this.closePanel()
      this.askName(() => this.startGame(resume))
      return
    }
    const save = this.resumeNext ? this.opts.save : null
    this.leaving = true
    this.closePanel()
    this.tweens.add({
      targets: [this.root, this.shade],
      alpha: 0,
      duration: 350,
      onComplete: () => {
        const w = this.scene.get('world') as WorldScene
        // 💾 ▶ Continue: the saved game comes back first (the exact same spot)
        if (save) w.restore(save)
        w.begin()
        this.scene.stop()
      },
    })
  }

  /** ✨ New Game → "Start over": the saved game is forgotten, a fresh game begins */
  private startOver() {
    this.opts.clearSave?.()
    this.opts.save = null
    this.resumeNext = false
    this.closePanel()
    this.startGame(false)
  }

  private exit() {
    if (this.opts.exit) this.opts.exit()
    else window.location.href = '/dashboard'
  }

  // ---------- panels ----------
  closePanel() {
    this.pickThenStart = false
    this.showPick = null
    this.stopDemos()
    this.panel?.destroy()
    this.panel = null
    this.panelKind = null
  }

  openPanel(kind: 'settings' | 'how' | 'hero' | 'newgame') {
    this.stopDemos()
    this.showPick = null
    this.panel?.destroy()
    this.panelKind = kind
    const { width, height } = view(this)
    const L = this.opts.labels
    // Settings is drawn at full size and shrunk to fit small screens
    const fit = kind === 'settings' ? Math.min(1, (width - 24) / 540, (height - 64) / 470) : 1
    const pw = kind === 'settings' ? 540 : Math.min(width - 24, kind === 'newgame' ? 440 : 760)
    const ph = kind === 'settings' ? 470 : Math.min(height - 64, kind === 'how' ? 470 : kind === 'newgame' ? 220 : 440)
    // a little lower than centre: the page's ← Home bar sits on top
    const p = this.add.container(width / 2, Math.max(height / 2, 52 + (ph * fit) / 2)).setDepth(20).setScale(fit)
    const block = this.add.rectangle(0, 0, (width * 2) / fit, (height * 2) / fit, 0x000000, 0.45).setInteractive()
    block.on('pointerdown', () => this.closePanel())
    const bg = this.add.graphics()
    bg.fillStyle(0xfff8e7, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 20)
    bg.lineStyle(5, 0x8a5a2b, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 20)
    const hit = this.add.zone(0, 0, pw, ph).setInteractive() // taps inside don't close
    const head = this.add
      .text(0, -ph / 2 + 30, kind === 'how' ? `❓ ${L.howTo}` : kind === 'hero' ? `🧑 ${L.chooseHero}` : kind === 'newgame' ? `✨ ${L.startOverTitle}` : `⚙️ ${L.settings}`, { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#3b1f0b' })
      .setOrigin(0.5)
    const starting = kind === 'hero' && this.pickThenStart
    const close = starting
      ? this.chip(`▶  ${L.start}`, true, () => {
          this.closePanel()
          this.startGame()
        })
      : this.chip(`✕ ${L.close}`, false, () => this.closePanel())
    close.setPosition(0, ph / 2 - 30)
    p.add([block, bg, hit, head, close])
    if (kind === 'hero' && this.opts.askName) {
      // ✏️ the hero's name, next to Start / Close
      const nm = this.opts.heroName
      const nameChip = this.chip(nm ? `✏️ ${L.nameSet}: ${nm}` : `✏️ ${L.nameTitle}`, false, () =>
        this.askName(() => this.openPanel('hero')),
      )
      const gap = 12
      const total = nameChip.width + gap + close.width
      nameChip.setPosition(-total / 2 + nameChip.width / 2, ph / 2 - 30)
      close.setPosition(total / 2 - close.width / 2, ph / 2 - 30)
      p.add(nameChip)
    }
    if (kind === 'newgame') {
      // "Start a new game?": keep (left, highlighted) or start over
      const help = this.add
        .text(0, -18, L.startOverHelp.replace('{n}', String((this.opts.save?.round ?? 0) + 1)), { fontFamily: FONT, fontSize: '17px', color: '#6b4a2b', align: 'center', wordWrap: { width: pw - 48 } })
        .setOrigin(0.5)
      close.destroy()
      const keep = this.chip(`💾 ${L.startOverNo}`, true, () => this.closePanel())
      const over = this.chip(`✨ ${L.startOverYes}`, false, () => this.startOver())
      keep.setName('keep')
      over.setName('over')
      const gap = 14
      const total = keep.width + gap + over.width
      keep.setPosition(-total / 2 + keep.width / 2, ph / 2 - 40)
      over.setPosition(total / 2 - over.width / 2, ph / 2 - 40)
      p.add([help, keep, over])
    } else if (kind === 'settings') this.fillSettings(p, pw)
    else if (kind === 'hero') this.fillHero(p, pw, ph)
    else this.fillHow(p, pw, ph)
    this.panel = p
  }

  /** small pill button; `on` = highlighted */
  private chip(text: string, on: boolean, fn: () => void) {
    const t = this.add
      .text(0, 0, text, {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: on ? '#ffffff' : '#3b1f0b',
        backgroundColor: on ? '#f76707' : '#ead9b8',
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
    t.on('pointerdown', fn)
    return t
  }

  private setSetting<K extends keyof GameSettings>(k: K, v: GameSettings[K]) {
    this.settings[k] = v
    saveSettings(this.settings)
    this.registry.set('settings', this.settings)
    ;(this.registry.get('sound') as GameSound).apply(this.settings)
    this.tick()
    this.events.emit('settings', this.settings)
    this.openPanel('settings')
  }

  private fillSettings(p: Phaser.GameObjects.Container, pw: number) {
    const L = this.opts.labels
    const st = this.settings
    const lx = -pw / 2 + 28
    const row = (y: number, label: string, parts: Phaser.GameObjects.Text[]) => {
      p.add(this.add.text(lx, y, label, { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#3b1f0b' }).setOrigin(0, 0.5))
      let x = pw / 2 - 28 - parts.length * 100 + 50
      for (const t of parts) {
        t.setPosition(x, y)
        x += 100
        p.add(t)
      }
    }
    row(-140, `🔊 ${L.sound}`, [this.chip(L.on, st.sound, () => this.setSetting('sound', true)), this.chip(L.off, !st.sound, () => this.setSetting('sound', false))])
    const vol = this.add.text(0, 0, `${Math.round(st.music * 100)}%`, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#3b1f0b' }).setOrigin(0.5)
    row(-82, `🎵 ${L.music}`, [
      this.chip('−', false, () => this.setSetting('music', Math.max(0, Math.round(st.music * 10 - 1) / 10))),
      vol,
      this.chip('+', false, () => this.setSetting('music', Math.min(1, Math.round(st.music * 10 + 1) / 10))),
    ])
    row(-24, `🎮 ${L.controls}`, [
      this.chip(L.normal, st.controls === 'normal', () => this.setSetting('controls', 'normal')),
      this.chip(L.easy, st.controls === 'easy', () => this.setSetting('controls', 'easy')),
    ])
    p.add(
      this.add
        .text(0, 12, L.easyHelp, { fontFamily: FONT, fontSize: '14px', color: '#6b4f2a', align: 'center', wordWrap: { width: pw - 40 } })
        .setOrigin(0.5, 0),
    )
    // 🥷 how the jutsu looks: 5 picture chips + the chosen style's name
    const names: Record<JutsuStyle, string> = {
      dash: L.jutsuDash,
      smoke: L.jutsuSmoke,
      log: L.jutsuLog,
      leaves: L.jutsuLeaves,
      shadow: L.jutsuShadow,
    }
    const jy = 100
    p.add(this.add.text(lx, jy, `🥷 ${L.jutsuStyle}`, { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#3b1f0b' }).setOrigin(0, 0.5))
    const step = Math.min(62, (pw - 190) / JUTSU_STYLES.length)
    JUTSU_STYLES.forEach((k, i) => {
      const c = this.chip(JUTSU_ICON[k], st.jutsu === k, () => this.setSetting('jutsu', k))
      c.setName(`jutsu-${k}`)
      c.setPosition(pw / 2 - 28 - c.width / 2 - (JUTSU_STYLES.length - 1 - i) * step, jy)
      p.add(c)
    })
    p.add(this.add.text(pw / 2 - 28, jy + 34, names[st.jutsu], { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#7048e8' }).setOrigin(1, 0.5))
  }

  /** 20 heroes in a grid; the chosen one throws its own magic ball at a
   *  target on the left, again and again (all balls fly the same speed). */
  private fillHero(p: Phaser.GameObjects.Container, pw: number, ph: number) {
    const L = this.opts.labels
    const portraits = makePortraits(this, this.opts.color)
    const top = -ph / 2 + 54
    const bottom = ph / 2 - 58
    const ah = bottom - top
    // left: the stage; right: the grid
    const sw = Math.min(300, Math.round(pw * 0.38))
    const sx = -pw / 2 + 14
    const gx = sx + sw + 12
    const gw = pw / 2 - 14 - gx
    const lab = 40 // the names under the stage
    const sh = ah - lab
    const stage = this.add.graphics()
    stage.fillGradientStyle(0x1b1640, 0x1b1640, 0x3b2a6b, 0x3b2a6b, 1).fillRoundedRect(sx, top, sw, sh, 14)
    const gy = top + sh * 0.82
    stage.fillStyle(0x2a2050, 1).fillRoundedRect(sx, gy, sw, top + sh - gy, { tl: 0, tr: 0, bl: 14, br: 14 })
    stage.lineStyle(2, 0x8a5a2b, 1).strokeRoundedRect(sx, top, sw, sh, 14)
    for (let i = 0; i < 14; i++) stage.fillStyle(0xffffff, 0.25 + (i % 3) * 0.2).fillCircle(sx + 10 + ((i * 53) % (sw - 20)), top + 8 + ((i * 37) % (sh * 0.6)), i % 4 ? 1 : 1.6)
    const hk = Math.min(1.9, (sh * 0.7) / 104)
    const hx = sx + sw * 0.24
    const tx = sx + sw * 0.8
    const hero = this.add.sprite(hx, gy, this.worldScene.heroKey, 0).setOrigin(0.5, 1).setScale(hk * HERO_S).play('idle')
    const target = this.add.image(tx, gy, 'oni').setOrigin(0.5, 1).setScale(0.34 * hk).setFlipX(true)
    const name = this.add.text(sx + sw / 2, top + sh + 4, '', { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#3b1f0b' }).setOrigin(0.5, 0)
    const magic = this.add.text(sx + sw / 2, top + sh + 23, '', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#7048e8' }).setOrigin(0.5, 0)
    p.add([stage, target, hero, name, magic])
    let shotParts: Phaser.GameObjects.GameObject[] = []
    const clearShot = () => {
      for (const o of shotParts) {
        this.tweens.killTweensOf(o)
        o.destroy()
      }
      shotParts = []
    }
    const shoot = () => {
      const h = this.settings.hero
      clearShot()
      hero.play('cast')
      const x0 = hx + 31 * hk
      const y0 = gy - 62 * hk
      const orb = this.add.image(x0, y0, orbTex(h)).setScale(HERO_S * hk).setBlendMode(magicAdd(h) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
      const tint = magicTint(h)
      const trail = this.add.particles(0, 0, partTex(h), { follow: orb, lifespan: 320, speed: { min: 5, max: 40 }, scale: { start: 0.42 * hk, end: 0 }, alpha: { start: 0.9, end: 0 }, rotate: { min: 0, max: 360 }, frequency: 16, ...(tint ? { tint } : {}) })
      shotParts.push(trail, orb)
      p.add([trail, orb])
      this.tweens.add({ targets: orb, scale: { from: 0.8 * HERO_S * hk, to: 1.25 * HERO_S * hk }, yoyo: true, repeat: -1, duration: 120 })
      // the same speed for every hero (450 px a second, like in the game)
      const hitX = tx - 12 * hk
      this.tweens.add({
        targets: orb,
        x: hitX,
        duration: (Math.abs(hitX - x0) / (450 * hk)) * 1000,
        onComplete: () => {
          hero.play('idle')
          trail.stop()
          orb.setVisible(false)
          const flash = this.add.image(hitX, y0, GLOW).setTint(magicGlow(h)).setBlendMode(Phaser.BlendModes.ADD).setScale(0.4 * hk)
          const burst = this.add.particles(hitX, y0, partTex(h), { speed: { min: 50, max: 180 }, lifespan: 420, scale: { start: 0.5 * hk, end: 0 }, rotate: { min: 0, max: 360 }, emitting: false, ...(tint ? { tint } : {}) })
          shotParts.push(flash, burst)
          p.add([flash, burst])
          burst.explode(12)
          this.tweens.add({ targets: flash, scale: 1.5 * hk, alpha: 0, duration: 300 })
          target.setTintFill(0xffffff)
          this.demo.timers.push(this.time.delayedCall(90, () => target.active && target.clearTint()))
          this.tweens.add({ targets: target, x: { from: tx + 6, to: tx }, duration: 160, ease: 'Back.Out' })
        },
      })
    }
    // the grid: 5 × 4 portraits
    const cols = 5
    const rows = Math.ceil(HERO_KINDS.length / cols)
    const gap = 6
    const cw = (gw - gap * (cols - 1)) / cols
    const ch = (ah - gap * (rows - 1)) / rows
    const pk = Math.min(cw / PORTRAIT.w, (ch - 2) / PORTRAIT.h) * HERO_S
    const frames: Phaser.GameObjects.Graphics[] = []
    HERO_KINDS.forEach((k, i) => {
      const x = gx + (i % cols) * (cw + gap)
      const y = top + Math.floor(i / cols) * (ch + gap)
      const bg = this.add.graphics()
      bg.fillGradientStyle(0xcfe9ff, 0xcfe9ff, 0x9fcdf5, 0x9fcdf5, 1).fillRoundedRect(x, y, cw, ch, 10)
      const img = this.add.image(x + cw / 2, y + ch, portraits, k).setOrigin(0.5, 1).setScale(pk)
      const fr = this.add.graphics()
      frames.push(fr)
      const hit = this.add.zone(x + cw / 2, y + ch / 2, cw, ch).setInteractive({ useHandCursor: true }).setName(`hero-${k}`)
      hit.on('pointerdown', () => {
        if (this.settings.hero !== k) this.pickHero(k)
      })
      // a little hop when you tap it
      hit.on('pointerdown', () => this.tweens.add({ targets: img, y: { from: y + ch - 6, to: y + ch }, duration: 260, ease: 'Bounce.Out' }))
      p.add([bg, img, fr, hit])
    })
    const show = (k: HeroKind) => {
      HERO_KINDS.forEach((h, i) => {
        const x = gx + (i % cols) * (cw + gap)
        const y = top + Math.floor(i / cols) * (ch + gap)
        const on = h === k
        frames[i].clear().lineStyle(on ? 4 : 1.5, on ? 0xf76707 : 0x6f8fb0, 1).strokeRoundedRect(x, y, cw, ch, 10)
        if (on) frames[i].fillStyle(0xf76707, 1).fillCircle(x + cw - 9, y + 9, 8).fillStyle(0xffffff, 1).fillCircle(x + cw - 9, y + 9, 3)
      })
      hero.setTexture(this.worldScene.heroKey, 0).play('idle')
      name.setText(L[`hero_${k}`])
      magic.setText(`✨ ${L[`magic_${k}`]}`)
      const fit = Math.min(1, (sw - 8) / (name.width || 1))
      name.setScale(fit)
      magic.setScale(Math.min(1, (sw - 8) / (magic.width || 1)))
      clearShot()
      this.demo.timers.push(this.time.delayedCall(250, shoot))
    }
    this.showPick = show
    show(this.settings.hero)
    this.demo.objs.push(hero, target)
    this.demo.timers.push(this.time.addEvent({ delay: 1500, loop: true, callback: shoot }))
    p.once('destroy', clearShot)
  }

  private stopDemos() {
    for (const t of this.demo.timers) t.remove()
    for (const o of this.demo.objs) this.tweens.killTweensOf(o)
    this.demo = { timers: [], objs: [] }
  }

  /** ❓ How to Play: 4 cards, each with a little looping demo made from the
   *  game's own pictures (hero, chest, Energy Gate, oni, magic). */
  private fillHow(p: Phaser.GameObjects.Container, pw: number, ph: number) {
    const L = this.opts.labels
    const four = pw >= 640
    const cols = four ? 4 : 2
    const rows = four ? 1 : 2
    const gap = 10
    const cw = (pw - 32 - gap * (cols - 1)) / cols
    const avail = ph - 60 - 66
    const tl = four ? 66 : 40 // room for the words under each picture
    const ch = (avail - gap * (rows - 1)) / rows - tl
    const y0 = -ph / 2 + 56
    const texts = [L.how1, L.how2, L.how3, L.how4]
    const hk = this.worldScene.heroKey
    const k = Math.max(0.35, Math.min(1, cw / 190, ch / 150))
    const T = (x: number, y: number, t: string, size: number, color = '#3b1f0b', bg?: string) =>
      this.add.text(x, y, t, { fontFamily: FONT, fontSize: `${Math.round(size)}px`, fontStyle: 'bold', color, backgroundColor: bg, padding: bg ? { x: 4, y: 2 } : undefined }).setOrigin(0.5)
    const loop = (ms: number, fn: () => void, objs: Phaser.GameObjects.GameObject[]) => {
      this.demo.objs.push(...objs)
      fn()
      this.demo.timers.push(this.time.addEvent({ delay: ms, loop: true, callback: fn }))
    }
    const later = (ms: number, fn: () => void) => this.demo.timers.push(this.time.delayedCall(ms, fn))
    for (let i = 0; i < 4; i++) {
      const x = -pw / 2 + 16 + (i % cols) * (cw + gap)
      const y = y0 + Math.floor(i / cols) * (ch + tl + gap)
      const g = this.add.graphics()
      g.fillStyle(0xbfe3ff, 1).fillRoundedRect(x, y, cw, ch, 12)
      const gy = y + ch * 0.78 // the ground line
      g.fillStyle(0x7ec850, 1).fillRect(x, gy, cw, 6)
      g.fillStyle(0x9a6b3f, 1).fillRoundedRect(x, gy + 6, cw, y + ch - gy - 6, { tl: 0, tr: 0, bl: 12, br: 12 })
      const num = this.add.circle(x + 15, y + 15, 12, 0xf76707).setStrokeStyle(2, 0xffffff)
      const nt = T(x + 15, y + 15, String(i + 1), 14, '#ffffff')
      const txt = this.add
        .text(x + cw / 2, y + ch + 5, texts[i], { fontFamily: FONT, fontSize: four ? '13px' : '12px', color: '#3b1f0b', align: 'center', wordWrap: { width: cw - 2 } })
        .setOrigin(0.5, 0)
      const parts: Phaser.GameObjects.GameObject[] = []
      const hero = this.add.sprite(0, gy, hk, 0).setOrigin(0.5, 1).setScale(0.62 * k * HERO_S)
      const flash = this.add.rectangle(x + cw / 2, y + ch / 2, cw, ch, 0xffffff, 0).setOrigin(0.5)
      if (i === 0) {
        // 1. run to a chest, it opens, the word flies into the bag
        const cx = x + cw * 0.72
        const chest = this.add.image(cx, gy, 'chest').setOrigin(0.5, 1).setScale(1.1 * k)
        const word = T(cx, gy - 30 * k, 'ねこ', 17 * k, '#3b1f0b', '#fff8e7')
        const bag = T(x + cw - 34, y + 16, '🎒 0/5', 14 * k, '#ffffff', 'rgba(0,0,0,0.35)')
        parts.push(chest, hero, word, bag)
        loop(3400, () => {
          chest.setTexture('chest')
          word.setAlpha(0).setPosition(cx, gy - 30 * k).setScale(1)
          bag.setText('🎒 0/5')
          hero.setPosition(x + cw * 0.15, gy).setFlipX(false).play('run')
          this.tweens.add({
            targets: hero, x: cx - 34 * k, duration: 1100,
            onComplete: () => {
              hero.play('cast')
              chest.setTexture('chest-open')
              word.setAlpha(1)
              this.tweens.add({ targets: word, y: gy - 60 * k, duration: 350, ease: 'Back.Out' })
              this.tweens.add({ targets: word, x: bag.x, y: bag.y, scale: 0.3, alpha: 0, delay: 650, duration: 450, onComplete: () => { bag.setText('🎒 1/5'); this.tweens.add({ targets: bag, scale: { from: 1.3, to: 1 }, duration: 250 }) } })
              later(700, () => hero.play('idle'))
            },
          })
        }, [hero, chest, word, bag])
      } else if (i === 1) {
        // 2. run to an Energy Gate with the word, the blank fills, stars
        const dx = x + cw * 0.2
        const door = miniGate(this, 'water', dx, gy, 0.26 * k)
        const line = T(x + cw * 0.6, y + 22 * k + 10, 'ねこ が ＿＿', 14 * k, '#3b1f0b', '#fff8e7')
        const stars = T(x + cw * 0.6, y + 50 * k + 14, '⭐⭐⭐', 15 * k)
        parts.push(door, hero, line, stars)
        loop(3400, () => {
          line.setText('ねこ が ＿＿').setColor('#3b1f0b')
          stars.setAlpha(0)
          hero.setPosition(x + cw * 0.85, gy).setFlipX(true).play('run')
          this.tweens.add({
            targets: hero, x: dx + 26 * k, duration: 1100,
            onComplete: () => {
              hero.play('idle')
              line.setText('ねこ が [ねこ]').setColor('#2b8a3e')
              this.tweens.add({ targets: line, scale: { from: 1.25, to: 1 }, duration: 300 })
              this.tweens.add({ targets: stars, alpha: 1, scale: { from: 0.3, to: 1 }, delay: 350, duration: 400, ease: 'Back.Out' })
            },
          })
        }, [hero, line, stars])
      } else if (i === 2) {
        // 3. run into an oni: flash, back home, the bag is empty again
        const ox = x + cw * 0.72
        const oni = this.add.image(ox, gy, 'oni').setOrigin(0.5, 1).setScale(0.42 * k).setFlipX(true)
        const door = { x: x + cw * 0.12 } // the start
        const bag = T(x + cw - 34, y + 16, '🎒 2/5', 14 * k, '#ffffff', 'rgba(0,0,0,0.35)')
        const bang = T(ox - 26 * k, gy - 60 * k, '💥', 26 * k)
        parts.push(oni, hero, bag, bang, flash)
        this.tweens.add({ targets: oni, scaleY: oni.scaleY * 1.03, yoyo: true, repeat: -1, duration: 700 })
        loop(3600, () => {
          bang.setAlpha(0)
          bag.setText('🎒 2/5').setColor('#ffffff')
          hero.setAlpha(1).setPosition(x + cw * 0.28, gy).setFlipX(false).play('run')
          this.tweens.add({
            targets: hero, x: ox - 30 * k, duration: 1000,
            onComplete: () => {
              hero.play('fall')
              bang.setAlpha(1)
              flash.setFillStyle(0xff4040, 0.6)
              this.tweens.add({ targets: flash, fillAlpha: 0, duration: 400 })
              this.tweens.add({
                targets: hero, alpha: 0, duration: 350, delay: 200,
                onComplete: () => {
                  bang.setAlpha(0)
                  hero.setPosition(door.x + 22 * k, gy).play('idle')
                  bag.setText('🎒 0/5').setColor('#ff8787')
                  this.tweens.add({ targets: hero, alpha: 1, duration: 300 })
                },
              })
            },
          })
        }, [hero, oni, bag, bang, flash])
      } else {
        // 4. magic: three shots, the hearts go, the oni falls, the chest is free
        const ox = x + cw * 0.66
        const chest = this.add.image(x + cw * 0.88, gy, 'chest').setOrigin(0.5, 1).setScale(0.9 * k)
        const oni = this.add.image(ox, gy, 'oni').setOrigin(0.5, 1).setScale(0.42 * k).setFlipX(true)
        const hearts = T(ox, gy - 66 * k, '❤❤❤', 13 * k, '#ff4d4d')
        const mh = this.settings.hero
        const orb = this.add.image(0, 0, orbTex(mh)).setScale(0.7 * k * HERO_S).setBlendMode(magicAdd(mh) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
        const key = T(x + cw - 34, y + 16, '✨ / F', 13 * k, '#ffffff', 'rgba(240,140,0,0.9)')
        parts.push(chest, oni, hero, hearts, orb, key)
        loop(4200, () => {
          let hp = 3
          chest.setTexture('chest')
          oni.setAlpha(1).setAngle(0).setY(gy).clearTint()
          hearts.setText('❤❤❤').setAlpha(1)
          orb.setAlpha(0)
          hero.setPosition(x + cw * 0.16, gy).setFlipX(false).play('idle')
          const shoot = (n: number) => {
            hero.play('cast')
            this.tweens.add({ targets: key, scale: { from: 1.25, to: 1 }, duration: 200 })
            orb.setAlpha(1).setPosition(hero.x + 20 * k, gy - 50 * k)
            this.tweens.add({
              targets: orb, x: ox - 10 * k, duration: 320,
              onComplete: () => {
                orb.setAlpha(0)
                hp--
                hearts.setText('❤'.repeat(hp) + '♡'.repeat(3 - hp))
                oni.setTintFill(0xffffff)
                later(90, () => oni.clearTint())
                if (hp === 0) {
                  hearts.setAlpha(0)
                  this.tweens.add({ targets: oni, angle: 80, alpha: 0, y: gy + 10, duration: 500, onComplete: () => chest.setTexture('chest-open') })
                  hero.play('idle')
                } else if (n < 3) later(380, () => shoot(n + 1))
              },
            })
          }
          later(500, () => shoot(1))
        }, [hero, oni, hearts, orb, key, chest])
      }
      p.add([g, ...parts, flash, num, nt, txt])
    }
  }
}

/** The menu's light rays (white, tinted to the hero's magic colour). */
function makeMenuTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('menu-rays')) return
  const t = scene.textures.createCanvas('menu-rays', 512, 512)
  if (!t) return
  const ctx = t.getContext()
  ctx.translate(256, 256)
  const n = 14
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const w = i % 2 ? 0.09 : 0.14
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 256)
    g.addColorStop(0, 'rgba(255,255,255,0.55)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, 256, a - w, a + w)
    ctx.closePath()
    ctx.fill()
  }
  const c = ctx.createRadialGradient(0, 0, 0, 0, 0, 130)
  c.addColorStop(0, 'rgba(255,255,255,0.5)')
  c.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = c
  ctx.fillRect(-256, -256, 512, 512)
  t.refresh()
}

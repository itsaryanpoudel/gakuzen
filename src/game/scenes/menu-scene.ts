// Start menu: shown over the slowly drifting world before play begins.
// ▶ Start Game · 👥 Multiplayer (coming soon) · ⚙️ Settings · ❓ How to Play ·
// ← Back to Gakuzen. Settings are remembered on this device (localStorage).

import Phaser from 'phaser'
import { saveSettings, type GameSettings } from '../settings'
import { JUTSU_ICON, JUTSU_STYLES, type JutsuStyle } from '../jutsu-styles'
import type { GameSound } from '../sound'
import { HERO_KINDS, type HeroKind } from '../constants'
import { HERO_H } from '../textures'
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
  private buttons: Btn[] = []
  private toast!: Phaser.GameObjects.Text
  /** the open panel (settings / how to play), if any */
  panel: Phaser.GameObjects.Container | null = null
  panelKind: 'settings' | 'how' | 'hero' | null = null
  /** the hero picker was opened by ▶ Start (so it shows ▶ instead of ✕) */
  private pickThenStart = false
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
    this.panel = null
    this.panelKind = null
    const L = this.opts.labels
    this.shade = this.add.graphics()
    this.root = this.add.container(0, 0)
    this.title = this.add
      .text(0, 0, L.menuTitle, { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#ffd43b', stroke: '#3b1f0b', strokeThickness: 9, align: 'center' })
      .setOrigin(0.5)
      .setShadow(0, 4, 'rgba(0,0,0,0.35)', 6, true, true)
    this.tweens.add({ targets: this.title, angle: { from: -1.5, to: 1.5 }, yoyo: true, repeat: -1, duration: 1800, ease: 'Sine.InOut' })
    // the explorer, big, breathing; now and then looks around / fixes the hat / checks the compass
    this.hero = this.add.sprite(0, 0, this.worldScene.heroKey, 0).setOrigin(0.5, 1)
    this.hero.play('idle')
    this.time.addEvent({
      delay: 5000,
      loop: true,
      callback: () => {
        const k = Phaser.Utils.Array.GetRandom(['look', 'hat', 'compass'])
        this.hero.play(k)
        this.hero.once('animationcomplete', () => this.hero.play('idle'))
      },
    })
    const items: [string, number, () => void, string?][] = [
      [`▶  ${L.start}`, 0xf76707, () => this.startGame()],
      [`🧑  ${L.character}`, 0xae3ec9, () => this.openPanel('hero')],
      [`👥  ${L.multiplayer}`, 0x1c7ed6, () => this.openRace(), this.opts.openRace ? undefined : L.comingSoon],
      [`⚙️  ${L.settings}`, 0x495057, () => this.openPanel('settings')],
      [`❓  ${L.howTo}`, 0x2f9e44, () => this.openPanel('how')],
      [`←  ${L.backGakuzen}`, 0xffffff, () => this.exit()],
    ]
    this.buttons = items.map(([text, color, fn, badge]) => this.button(text, color, fn, badge))
    this.root.add([this.title, this.hero, ...this.buttons])
    this.toast = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#fff3bf', backgroundColor: 'rgba(95,61,196,0.92)', padding: { x: 14, y: 8 } })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(30)
    const kb = this.input.keyboard
    kb?.on('keydown-ENTER', () => !this.panel && this.startGame())
    kb?.on('keydown-ESC', () => this.closePanel())
    this.scale.on('resize', this.layout, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this))
    this.layout()
    // fade in
    this.root.setAlpha(0)
    this.tweens.add({ targets: this.root, alpha: 1, duration: 500 })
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
    const g = this.add.graphics()
    g.fillStyle(0x000000, 0.25).fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, 16)
    g.fillStyle(color, light ? 0.92 : 1).fillRoundedRect(-w / 2, -h / 2, w, h, 16)
    g.lineStyle(3, 0xffffff, light ? 0 : 0.85).strokeRoundedRect(-w / 2, -h / 2, w, h, 16)
    const t = this.add
      .text(0, 0, text, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: light ? '#3b1f0b' : '#ffffff' })
      .setOrigin(0.5)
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
    const { width, height } = this.scale
    const s = Math.min(1, height / 560, width / 720)
    this.shade.clear()
    this.shade.fillGradientStyle(0x0b1d3a, 0x0b1d3a, 0x0b1d3a, 0x0b1d3a, 0.55, 0.55, 0.15, 0.15).fillRect(0, 0, width, height * 0.5)
    this.shade.fillGradientStyle(0x0b1d3a, 0x0b1d3a, 0x0b1d3a, 0x0b1d3a, 0.15, 0.15, 0.55, 0.55).fillRect(0, height * 0.5, width, height * 0.5)
    this.title.setPosition(width / 2, 52 + 44 * s).setScale(Math.min(s * 1.1, (width - 40) / (this.title.width || 1)))
    const top = 70 + 80 * s
    const gap = 60 * s
    const wide = width >= 640
    const bx = wide ? width * 0.62 : width / 2
    this.buttons.forEach((b, i) => {
      b.setData('s', s)
      b.setScale(s).setPosition(bx, top + i * gap)
    })
    this.hero.setVisible(wide).setScale(2.3 * s).setX(width * 0.27)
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
    this.worldScene.setHero()
    this.hero.setTexture(this.worldScene.heroKey, 0).play('idle')
    this.tick()
    this.openPanel('hero')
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
    const feet = (w.player.y + HERO_H / 2 - cam.worldView.y) * cam.zoom
    this.hero.setY(Math.min(this.scale.height - 8, feet + 4))
  }

  private say(text: string) {
    this.toast.setText(text)
    this.tweens.killTweensOf(this.toast)
    this.toast.setAlpha(1)
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1800, duration: 500 })
  }

  /** ▶ Start Game: fade the menu out and let the world begin. */
  startGame() {
    if (this.leaving) return
    // first time: choose a hero before playing
    if (!this.settings.heroChosen) {
      this.pickThenStart = true
      this.openPanel('hero')
      return
    }
    // then a hero name (unique, saved on the server) before playing
    if (!this.opts.heroName && this.opts.askName) {
      this.closePanel()
      this.askName(() => this.startGame())
      return
    }
    this.leaving = true
    this.closePanel()
    this.tweens.add({
      targets: [this.root, this.shade],
      alpha: 0,
      duration: 350,
      onComplete: () => {
        ;(this.scene.get('world') as WorldScene).begin()
        this.scene.stop()
      },
    })
  }

  private exit() {
    if (this.opts.exit) this.opts.exit()
    else window.location.href = '/dashboard'
  }

  // ---------- panels ----------
  closePanel() {
    this.pickThenStart = false
    this.stopDemos()
    this.panel?.destroy()
    this.panel = null
    this.panelKind = null
  }

  openPanel(kind: 'settings' | 'how' | 'hero') {
    this.stopDemos()
    this.panel?.destroy()
    this.panelKind = kind
    const { width, height } = this.scale
    const L = this.opts.labels
    // Settings is drawn at full size and shrunk to fit small screens
    const fit = kind === 'settings' ? Math.min(1, (width - 24) / 540, (height - 64) / 470) : 1
    const pw = kind === 'settings' ? 540 : Math.min(width - 24, 760)
    const ph = kind === 'settings' ? 470 : Math.min(height - 64, kind === 'how' ? 470 : 420)
    // a little lower than centre: the page's ← Home bar sits on top
    const p = this.add.container(width / 2, Math.max(height / 2, 52 + (ph * fit) / 2)).setDepth(20).setScale(fit)
    const block = this.add.rectangle(0, 0, (width * 2) / fit, (height * 2) / fit, 0x000000, 0.45).setInteractive()
    block.on('pointerdown', () => this.closePanel())
    const bg = this.add.graphics()
    bg.fillStyle(0xfff8e7, 1).fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 20)
    bg.lineStyle(5, 0x8a5a2b, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 20)
    const hit = this.add.zone(0, 0, pw, ph).setInteractive() // taps inside don't close
    const head = this.add
      .text(0, -ph / 2 + 30, kind === 'how' ? `❓ ${L.howTo}` : kind === 'hero' ? `🧑 ${L.chooseHero}` : `⚙️ ${L.settings}`, { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#3b1f0b' })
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
    if (kind === 'settings') this.fillSettings(p, pw)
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

  /** 4 hero cards, each running in place; the chosen one is highlighted. */
  private fillHero(p: Phaser.GameObjects.Container, pw: number, ph: number) {
    const L = this.opts.labels
    const n = HERO_KINDS.length
    const gap = 10
    const cw = (pw - 32 - gap * (n - 1)) / n
    const ch = ph - 140
    const y0 = -ph / 2 + 56
    HERO_KINDS.forEach((k, i) => {
      const on = this.settings.hero === k
      const x = -pw / 2 + 16 + i * (cw + gap)
      const g = this.add.graphics()
      g.fillStyle(on ? 0xffe8cc : 0xbfe3ff, 1).fillRoundedRect(x, y0, cw, ch, 14)
      g.fillStyle(0x7ec850, 1).fillRect(x, y0 + ch - 44, cw, 8)
      g.fillStyle(0x9a6b3f, 1).fillRoundedRect(x, y0 + ch - 36, cw, 36, { tl: 0, tr: 0, bl: 14, br: 14 })
      g.lineStyle(on ? 5 : 2, on ? 0xf76707 : 0x8a5a2b, 1).strokeRoundedRect(x, y0, cw, ch, 14)
      const k2 = Math.min(1.6, (ch - 70) / 104, cw / 80)
      const spr = this.add.sprite(x + cw / 2, y0 + ch - 44, `hero-${k}`, 0).setOrigin(0.5, 1).setScale(k2)
      if (on) spr.play(`pick-${k}`)
      const name = this.add
        .text(x + cw / 2, y0 + ch - 18, L[`hero_${k}`], { fontFamily: FONT, fontSize: `${cw < 120 ? 13 : 16}px`, fontStyle: 'bold', color: '#ffffff', align: 'center', wordWrap: { width: cw - 6 } })
        .setOrigin(0.5)
      const hit = this.add.zone(x + cw / 2, y0 + ch / 2, cw, ch).setInteractive({ useHandCursor: true })
      hit.on('pointerdown', () => this.pickHero(k))
      p.add([g, spr, name, hit])
      if (on) p.add(this.add.text(x + cw - 8, y0 + 8, '✔', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#f76707' }).setOrigin(1, 0))
    })
  }

  private stopDemos() {
    for (const t of this.demo.timers) t.remove()
    for (const o of this.demo.objs) this.tweens.killTweensOf(o)
    this.demo = { timers: [], objs: [] }
  }

  /** ❓ How to Play: 4 cards, each with a little looping demo made from the
   *  game's own pictures (hero, chest, Home Door, oni, magic). */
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
      const hero = this.add.sprite(0, gy, hk, 0).setOrigin(0.5, 1).setScale(0.62 * k)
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
        // 2. run home with the word, the blank fills, stars
        const dx = x + cw * 0.2
        const door = this.add.image(dx, gy, 'door').setOrigin(0.5, 1).setScale(0.42 * k)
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
        const door = this.add.image(x + cw * 0.12, gy, 'door').setOrigin(0.5, 1).setScale(0.3 * k)
        const bag = T(x + cw - 34, y + 16, '🎒 2/5', 14 * k, '#ffffff', 'rgba(0,0,0,0.35)')
        const bang = T(ox - 26 * k, gy - 60 * k, '💥', 26 * k)
        parts.push(door, oni, hero, bag, bang, flash)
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
        const orb = this.add.image(0, 0, 'orb').setScale(0.7 * k)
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

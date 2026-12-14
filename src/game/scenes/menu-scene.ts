// Start menu: shown over the slowly drifting world before play begins.
// ▶ Start Game · 👥 Multiplayer (coming soon) · ⚙️ Settings · ❓ How to Play ·
// ← Back to Gakuzen. Settings are remembered on this device (localStorage).

import Phaser from 'phaser'
import { saveSettings, type GameSettings } from '../settings'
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
    this.panel?.destroy()
    this.panel = null
    this.panelKind = null
  }

  openPanel(kind: 'settings' | 'how' | 'hero') {
    this.panel?.destroy()
    this.panelKind = kind
    const { width, height } = this.scale
    const L = this.opts.labels
    const pw = Math.min(width - 24, kind === 'settings' ? 540 : 760)
    const ph = Math.min(height - 64, kind === 'settings' ? 370 : 420)
    // a little lower than centre: the page's ← Home bar sits on top
    const p = this.add.container(width / 2, Math.max(height / 2, 52 + ph / 2)).setDepth(20)
    const block = this.add.rectangle(0, 0, width * 2, height * 2, 0x000000, 0.45).setInteractive()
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
    row(-92, `🔊 ${L.sound}`, [this.chip(L.on, st.sound, () => this.setSetting('sound', true)), this.chip(L.off, !st.sound, () => this.setSetting('sound', false))])
    const vol = this.add.text(0, 0, `${Math.round(st.music * 100)}%`, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#3b1f0b' }).setOrigin(0.5)
    row(-34, `🎵 ${L.music}`, [
      this.chip('−', false, () => this.setSetting('music', Math.max(0, Math.round(st.music * 10 - 1) / 10))),
      vol,
      this.chip('+', false, () => this.setSetting('music', Math.min(1, Math.round(st.music * 10 + 1) / 10))),
    ])
    row(24, `🎮 ${L.controls}`, [
      this.chip(L.normal, st.controls === 'normal', () => this.setSetting('controls', 'normal')),
      this.chip(L.easy, st.controls === 'easy', () => this.setSetting('controls', 'easy')),
    ])
    p.add(
      this.add
        .text(0, 60, L.easyHelp, { fontFamily: FONT, fontSize: '14px', color: '#6b4f2a', align: 'center', wordWrap: { width: pw - 40 } })
        .setOrigin(0.5, 0),
    )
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

  private fillHow(p: Phaser.GameObjects.Container, pw: number, ph: number) {
    const L = this.opts.labels
    const n = 3
    const gap = 12
    const cw = (pw - 40 - gap * (n - 1)) / n
    const ch = ph - 190
    const y0 = -ph / 2 + 60
    const texts = [L.how1, L.how2, L.how3]
    for (let i = 0; i < n; i++) {
      const x = -pw / 2 + 20 + i * (cw + gap)
      const g = this.add.graphics()
      g.fillStyle(0xbfe3ff, 1).fillRoundedRect(x, y0, cw, ch, 14)
      g.fillStyle(0x7ec850, 1).fillRect(x, y0 + ch * 0.5, cw, 8)
      g.fillStyle(0x9a6b3f, 1).fillRoundedRect(x, y0 + ch * 0.5 + 8, cw, ch * 0.5 - 8, { tl: 0, tr: 0, bl: 14, br: 14 })
      const num = this.add.circle(x + 18, y0 + 18, 14, 0xf76707).setStrokeStyle(2, 0xffffff)
      const nt = this.add.text(x + 18, y0 + 18, String(i + 1), { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5)
      const gy = y0 + ch * 0.5
      const pics: Phaser.GameObjects.GameObject[] = []
      const k = Math.min(1, cw / 220, ch / 170)
      if (i === 0) {
        pics.push(this.add.text(x + cw / 2, gy - 30 * k, '📜', { fontSize: `${Math.round(48 * k)}px` }).setOrigin(0.5))
        pics.push(
          this.add
            .text(x + cw / 2, gy + 26, 'ねこ が ＿＿ 。', { fontFamily: FONT, fontSize: `${Math.round(18 * k)}px`, fontStyle: 'bold', color: '#3b1f0b', backgroundColor: '#fff8e7', padding: { x: 6, y: 3 } })
            .setOrigin(0.5),
        )
      } else if (i === 1) {
        pics.push(this.add.image(x + cw * 0.3, gy, 'chest-open').setOrigin(0.5, 1).setScale(1.4 * k))
        pics.push(this.add.sprite(x + cw * 0.7, gy, this.worldScene.heroKey, 29).setOrigin(0.5, 1).setScale(0.8 * k).setFlipX(true))
        pics.push(this.add.text(x + cw / 2, gy + 26, '🎒 ＋1', { fontFamily: FONT, fontSize: `${Math.round(20 * k)}px`, fontStyle: 'bold', color: '#fff3bf' }).setOrigin(0.5))
      } else {
        pics.push(this.add.image(x + cw * 0.35, gy, 'door').setOrigin(0.5, 1).setScale(0.65 * k))
        pics.push(this.add.sprite(x + cw * 0.72, gy, this.worldScene.heroKey, 0).setOrigin(0.5, 1).setScale(0.8 * k).setFlipX(true))
        pics.push(this.add.text(x + cw / 2, gy + 26, '⭐⭐⭐', { fontSize: `${Math.round(20 * k)}px` }).setOrigin(0.5))
      }
      const txt = this.add
        .text(x + cw / 2, y0 + ch + 8, texts[i], { fontFamily: FONT, fontSize: '14px', color: '#3b1f0b', align: 'center', wordWrap: { width: cw - 4 } })
        .setOrigin(0.5, 0)
      p.add([g, num, nt, ...pics, txt])
    }
  }
}

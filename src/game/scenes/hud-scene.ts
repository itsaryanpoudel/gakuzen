// Fixed interface on top of the world (does not scroll): zone name banner,
// position, help text, backpack (collected words), and on touch screens a
// joystick + Jump and Magic buttons.

import Phaser from 'phaser'
import { TILE, WORLD_COLS } from '../constants'
import type { Controls } from '../controls'
import type { GameWord } from '../words'
import type { GameOptions, WorldScene } from './world-scene'

export class HudScene extends Phaser.Scene {
  private banner!: Phaser.GameObjects.Text
  private pos!: Phaser.GameObjects.Text
  private help?: Phaser.GameObjects.Text
  private controls!: Controls
  private stickBase?: Phaser.GameObjects.Arc
  private stickKnob?: Phaser.GameObjects.Arc
  private jumpBtn?: Phaser.GameObjects.Container
  private stickPointer: number | null = null
  private jumpPointer: number | null = null
  private magicBtn?: Phaser.GameObjects.Container
  private magicPointer: number | null = null
  private bag!: Phaser.GameObjects.Text
  private panel!: Phaser.GameObjects.Container
  private panelBg!: Phaser.GameObjects.Rectangle
  private panelText!: Phaser.GameObjects.Text
  private toast!: Phaser.GameObjects.Text
  private opts!: GameOptions

  constructor() {
    super('hud')
  }

  create() {
    const opts = this.registry.get('opts') as GameOptions
    this.opts = opts
    this.controls = this.registry.get('controls') as Controls
    this.banner = this.add
      .text(0, 0, '', {
        fontFamily: 'sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b1b1b',
        strokeThickness: 6,
      })
      .setOrigin(0.5, 0)
      .setAlpha(0)
    this.pos = this.add
      .text(0, 0, '', { fontFamily: 'monospace', fontSize: '12px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.35)', padding: { x: 6, y: 3 } })
      .setOrigin(0, 1)
    // backpack button (top right) + word list panel + "you got" message
    this.bag = this.add
      .text(0, 0, '🎒 0', { fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#3b1f0b', backgroundColor: 'rgba(255,255,255,0.9)', padding: { x: 12, y: 6 } })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.togglePanel())
    this.panelBg = this.add.rectangle(0, 0, 10, 10, 0x1b1b2f, 0.97).setStrokeStyle(3, 0xffd43b).setOrigin(0.5, 0)
    this.panelText = this.add
      .text(0, 0, '', { fontFamily: 'sans-serif', fontSize: '18px', color: '#ffffff', lineSpacing: 8, align: 'left' })
      .setOrigin(0.5, 0)
    this.panel = this.add.container(0, 0, [this.panelBg, this.panelText]).setVisible(false).setDepth(10)
    this.panelBg.setInteractive().on('pointerdown', () => this.togglePanel())
    this.toast = this.add
      .text(0, 0, '', { fontFamily: 'sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#fff3bf', backgroundColor: 'rgba(95,61,196,0.85)', padding: { x: 14, y: 8 } })
      .setOrigin(0.5, 0)
      .setAlpha(0)
    this.input.keyboard?.on('keydown-B', () => this.togglePanel())

    const touch = this.sys.game.device.input.touch
    if (!touch) {
      this.help = this.add
        .text(0, 0, opts.labels.help, { fontFamily: 'sans-serif', fontSize: '16px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.45)', padding: { x: 10, y: 6 } })
        .setOrigin(0.5, 1)
      this.time.delayedCall(8000, () => this.tweens.add({ targets: this.help, alpha: 0, duration: 800 }))
    } else {
      this.makeTouchControls()
    }
    const world = this.scene.get('world') as WorldScene
    world.events.on('zone', this.showZone, this)
    world.events.on('collect', this.onCollect, this)
    this.events.once('shutdown', () => {
      world.events.off('zone', this.showZone, this)
      world.events.off('collect', this.onCollect, this)
    })
    this.scale.on('resize', this.layout, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this))
    this.layout()
  }

  private showZone(name: string) {
    this.banner.setText(name)
    this.tweens.killTweensOf(this.banner)
    this.banner.setAlpha(0).setScale(0.8)
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 300, ease: 'Back.Out' })
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 2200, duration: 600 })
  }

  private meaning(w: GameWord): string {
    return this.opts.lang === 'ne' ? w.ne : this.opts.lang === 'ja' ? '' : w.en
  }

  private line(w: GameWord): string {
    const m = this.meaning(w)
    return `${w.jp}（${w.kana}）${m ? '  ' + m : ''}`
  }

  private onCollect(w: GameWord, count: number) {
    this.bag.setText(`🎒 ${count}`)
    this.tweens.add({ targets: this.bag, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.Out' })
    this.toast.setText(`🎒 +1   ${this.line(w)}`)
    this.tweens.killTweensOf(this.toast)
    this.toast.setAlpha(1)
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 2200, duration: 500 })
    if (this.panel.visible) this.fillPanel()
  }

  private fillPanel() {
    const words = (this.scene.get('world') as WorldScene).backpack
    const lines = words.length ? words.slice(-12).reverse().map((w) => this.line(w)) : [this.opts.labels.backpackEmpty]
    this.panelText.setText([`🎒 ${this.opts.labels.backpack} (${words.length})`, '', ...lines])
    this.panelBg.setSize(Math.max(260, this.panelText.width + 48), this.panelText.height + 36)
    this.panelText.setPosition(0, 18)
  }

  private togglePanel() {
    this.panel.setVisible(!this.panel.visible)
    if (this.panel.visible) this.fillPanel()
  }

  private makeTouchControls() {
    this.input.addPointer(2)
    this.stickBase = this.add.circle(0, 0, 64, 0xffffff, 0.18).setStrokeStyle(3, 0xffffff, 0.5)
    this.stickKnob = this.add.circle(0, 0, 30, 0xffffff, 0.55)
    const circle = this.add.circle(0, 0, 46, 0xff7a1a, 0.85).setStrokeStyle(4, 0xffffff, 0.9)
    const label = this.add.text(0, 0, '⤒', { fontSize: '34px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)
    this.jumpBtn = this.add.container(0, 0, [circle, label])
    const mc = this.add.circle(0, 0, 40, 0x845ef7, 0.88).setStrokeStyle(4, 0xffffff, 0.9)
    const ml = this.add.text(0, 0, '✨', { fontSize: '30px' }).setOrigin(0.5)
    this.magicBtn = this.add.container(0, 0, [mc, ml])

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const { width } = this.scale
      if (this.bag.getBounds().contains(p.x, p.y) || this.panel.visible) return
      const m = this.magicBtn!
      if (Phaser.Math.Distance.Between(p.x, p.y, m.x, m.y) < 58 && this.magicPointer === null) {
        this.magicPointer = p.id
        this.controls.touchMagic = true
        this.controls.magicTaps++
        m.setScale(0.9)
      } else if (p.x < width / 2 && this.stickPointer === null) {
        this.stickPointer = p.id
        this.stickBase!.setPosition(p.x, p.y)
        this.stickKnob!.setPosition(p.x, p.y)
      } else if (p.x >= width / 2 && this.jumpPointer === null) {
        this.jumpPointer = p.id
        this.controls.touchJump = true
        this.jumpBtn!.setScale(0.9)
      }
    })
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id !== this.stickPointer) return
      const dx = Phaser.Math.Clamp(p.x - this.stickBase!.x, -60, 60)
      const dy = Phaser.Math.Clamp(p.y - this.stickBase!.y, -60, 60)
      this.stickKnob!.setPosition(this.stickBase!.x + dx, this.stickBase!.y + dy)
      this.controls.touchX = dx / 60
    })
    const up = (p: Phaser.Input.Pointer) => {
      if (p.id === this.stickPointer) {
        this.stickPointer = null
        this.controls.touchX = 0
        this.layout()
      }
      if (p.id === this.magicPointer) {
        this.magicPointer = null
        this.controls.touchMagic = false
        this.magicBtn!.setScale(1)
      }
      if (p.id === this.jumpPointer) {
        this.jumpPointer = null
        this.controls.touchJump = false
        this.jumpBtn!.setScale(1)
      }
    }
    this.input.on('pointerup', up)
    this.input.on('pointerupoutside', up)
  }

  private layout() {
    const { width, height } = this.scale
    this.banner.setPosition(width / 2, 64)
    this.pos.setPosition(this.stickBase ? width / 2 : 8, height - 8).setOrigin(this.stickBase ? 0.5 : 0, 1)
    this.help?.setPosition(width / 2, height - 20)
    if (this.stickPointer === null) {
      this.stickBase?.setPosition(110, height - 110)
      this.stickKnob?.setPosition(110, height - 110)
    }
    this.jumpBtn?.setPosition(width - 100, height - 100)
    this.magicBtn?.setPosition(width - 215, height - 70)
    this.bag.setPosition(width - 12, 10)
    this.panel.setPosition(width / 2, 60)
    this.toast.setPosition(width / 2, 110)
  }

  update() {
    const world = this.scene.get('world') as WorldScene
    if (!world.player) return
    const col = Math.floor(world.player.x / TILE)
    this.pos.setText(`${Math.round(world.player.x)} / ${WORLD_COLS * TILE}`)
    this.pos.setData('col', col)
  }
}

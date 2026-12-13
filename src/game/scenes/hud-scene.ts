// Fixed interface on top of the world (does not scroll): zone name banner,
// position, help text, and on touch screens a joystick + Jump button.

import Phaser from 'phaser'
import { TILE, WORLD_COLS } from '../constants'
import type { Controls } from '../controls'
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

  constructor() {
    super('hud')
  }

  create() {
    const opts = this.registry.get('opts') as GameOptions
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
    this.events.once('shutdown', () => world.events.off('zone', this.showZone, this))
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

  private makeTouchControls() {
    this.input.addPointer(2)
    this.stickBase = this.add.circle(0, 0, 64, 0xffffff, 0.18).setStrokeStyle(3, 0xffffff, 0.5)
    this.stickKnob = this.add.circle(0, 0, 30, 0xffffff, 0.55)
    const circle = this.add.circle(0, 0, 46, 0xff7a1a, 0.85).setStrokeStyle(4, 0xffffff, 0.9)
    const label = this.add.text(0, 0, '⤒', { fontSize: '34px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)
    this.jumpBtn = this.add.container(0, 0, [circle, label])

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const { width } = this.scale
      if (p.x < width / 2 && this.stickPointer === null) {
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
  }

  update() {
    const world = this.scene.get('world') as WorldScene
    if (!world.player) return
    const col = Math.floor(world.player.x / TILE)
    this.pos.setText(`${Math.round(world.player.x)} / ${WORLD_COLS * TILE}`)
    this.pos.setData('col', col)
  }
}

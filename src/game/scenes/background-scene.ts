// Sky, sun, far mountains, hills and clouds behind the world. Its own camera
// (no zoom); it reads the world camera every frame to move each layer at a
// different speed (parallax), horizontally and vertically.

import Phaser from 'phaser'
import { BASE_ROW, TILE } from '../constants'

export class BackgroundScene extends Phaser.Scene {
  private mountains!: Phaser.GameObjects.TileSprite
  private hills!: Phaser.GameObjects.TileSprite
  private forest!: Phaser.GameObjects.TileSprite
  private balloon!: Phaser.GameObjects.Image
  private balloonX = 0
  private clouds: { img: Phaser.GameObjects.Image; speed: number; depthF: number; baseY: number; wx: number }[] = []
  private sun!: Phaser.GameObjects.Arc
  private sky = new Phaser.Display.Color(143, 211, 255)
  private target = new Phaser.Display.Color(143, 211, 255)

  constructor() {
    super('bg')
  }

  create() {
    const { width, height } = this.scale
    this.sun = this.add.circle(width * 0.8, height * 0.18, 46, 0xfff3bf).setAlpha(0.9)
    this.mountains = this.add.tileSprite(0, 0, width, 360, 'bg-mountains').setOrigin(0, 1)
    this.balloon = this.add.image(0, 0, 'balloon').setScale(0.8)
    this.balloonX = width * 0.35
    this.forest = this.add.tileSprite(0, 0, width, 240, 'bg-forest').setOrigin(0, 1).setAlpha(0.95)
    this.hills = this.add.tileSprite(0, 0, width, 260, 'bg-hills').setOrigin(0, 1)
    for (let i = 0; i < 9; i++) {
      const depthF = 0.05 + (i % 3) * 0.05
      const wx = Math.random() * width * 1.5
      const img = this.add
        .image(wx, 0, 'cloud')
        .setScale(0.6 + (i % 3) * 0.3)
        .setAlpha(0.85)
      this.clouds.push({ img, speed: 4 + (i % 4) * 3, depthF, baseY: 40 + ((i * 53) % 220), wx })
    }
    this.scale.on('resize', this.layout, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this))
    this.layout()
  }

  private layout() {
    const { width } = this.scale
    this.mountains.setSize(width, 360)
    this.hills.setSize(width, 260)
    this.forest.setSize(width, 240)
  }

  /** Called by the world scene: sky colour for the zone (darker underground). */
  setSky(color: number) {
    this.target = Phaser.Display.Color.ValueToColor(color)
  }

  update(_t: number, dtMs: number) {
    const world = this.scene.get('world')
    const cam = world?.cameras?.main
    if (!cam) return
    const { width, height } = this.scale
    // ease the sky colour towards the zone's colour
    const k = Math.min(1, dtMs / 600)
    const mix = (a: number, b: number) => Math.round(a + (b - a) * k)
    this.sky = new Phaser.Display.Color(mix(this.sky.red, this.target.red), mix(this.sky.green, this.target.green), mix(this.sky.blue, this.target.blue))
    this.cameras.main.setBackgroundColor(this.sky.color)

    // vertical parallax: how far the camera is above/below normal ground level
    const groundScreen = (BASE_ROW * TILE - cam.worldView.centerY) * cam.zoom
    const lift = Phaser.Math.Clamp(groundScreen * 0.18, -height * 0.4, height * 0.5)
    const horizon = height * 0.72 + lift
    this.mountains.y = horizon + 40
    this.mountains.tilePositionX = cam.scrollX * 0.06
    this.forest.y = horizon + 110 + lift * 0.2
    this.forest.tilePositionX = cam.scrollX * 0.11
    this.balloonX += (dtMs / 1000) * 6
    const bx = ((((this.balloonX - cam.scrollX * 0.04) % (width + 300)) + width + 300) % (width + 300)) - 150
    this.balloon.setPosition(bx, height * 0.22 + lift * 0.2 + Math.sin(this.balloonX / 40) * 8)
    this.hills.y = horizon + 150 + lift * 0.4
    this.hills.tilePositionX = cam.scrollX * 0.18
    this.sun.y = height * 0.18 + lift * 0.1
    this.sun.x = width * 0.8
    const dt = dtMs / 1000
    for (const cl of this.clouds) {
      // wx = position in "cloud space"; on screen it moves slower than the world
      cl.wx -= cl.speed * dt
      let screenX = cl.wx - cam.scrollX * cl.depthF
      const span = width + 500
      while (screenX < -250) {
        cl.wx += span
        screenX += span
      }
      while (screenX > width + 250) {
        cl.wx -= span
        screenX -= span
      }
      cl.img.setPosition(screenX, cl.baseY + lift * 0.3)
    }
  }
}

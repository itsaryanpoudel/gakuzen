// Makes all pictures first, then starts the background, world and HUD
// (in that drawing order).

import Phaser from 'phaser'
import { makeTextures } from '../textures'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot')
  }

  create() {
    makeTextures(this)
    this.scene.launch('bg')
    this.scene.launch('world')
    this.scene.launch('hud')
  }
}

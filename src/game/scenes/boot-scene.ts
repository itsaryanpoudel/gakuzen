// Makes all pictures first, then starts the background and the world; the
// world opens the start menu, and Start Game opens the HUD.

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
  }
}

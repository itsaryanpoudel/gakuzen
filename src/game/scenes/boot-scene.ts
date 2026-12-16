// Makes all pictures first, then starts the background and the world; the
// world opens the start menu, and Start Game opens the HUD.

import Phaser from 'phaser'
import { makeOniEatTextures, makeTextures } from '../textures'
import { makeTerrainTextures } from '../terrain-art'
import { makeGateTextures } from '../gate-art'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot')
  }

  create() {
    makeTextures(this)
    makeOniEatTextures(this)
    makeTerrainTextures(this)
    makeGateTextures(this)
    this.scene.launch('bg')
    this.scene.launch('world')
  }
}

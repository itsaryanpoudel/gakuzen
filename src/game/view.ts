// Sharp drawing on retina screens: the canvas has device pixels (up to 2 per
// CSS pixel), while every layout keeps working in CSS pixels. UI scenes zoom
// their camera by the pixel ratio; the world camera folds it into its zoom.

import type Phaser from 'phaser'

/** device pixels per CSS pixel the game draws at (1 on normal screens, up to 2 on retina) */
export const dprOf = (scene: Phaser.Scene) => (scene.registry.get('dpr') as number | undefined) || 1

/** the screen size in CSS pixels (what layouts use) */
export const view = (scene: Phaser.Scene) => {
  const d = dprOf(scene)
  return { width: scene.scale.width / d, height: scene.scale.height / d }
}

/** a UI scene draws in CSS pixels: its camera zooms by the pixel ratio */
export const uiCamera = (scene: Phaser.Scene) => scene.cameras.main.setOrigin(0, 0).setZoom(dprOf(scene))

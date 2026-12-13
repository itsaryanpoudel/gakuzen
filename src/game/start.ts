// Starts the Phaser game inside a page element; returns a function that
// destroys it (called when the player leaves the page). Only ever imported
// with import() from a client component, so Phaser never runs on the server.

import Phaser from 'phaser'
import { PLAYER } from './constants'
import { newControls } from './controls'
import { loadSettings } from './settings'
import { GameSound } from './sound'
import { BackgroundScene } from './scenes/background-scene'
import { BootScene } from './scenes/boot-scene'
import { HudScene } from './scenes/hud-scene'
import { MenuScene } from './scenes/menu-scene'
import { WorldScene, type GameOptions } from './scenes/world-scene'

export function startGame(parent: HTMLElement, opts: GameOptions): () => void {
  const settings = loadSettings()
  // while the page's name box is open the game must not take key presses or
  // taps (a tap on Save would also press the menu button under it)
  const ask = opts.askName
  if (ask)
    opts.askName = (done) => {
      const pause = (on: boolean) => {
        game.input.enabled = !on
        if (game.input.keyboard) game.input.keyboard.enabled = !on
      }
      pause(true)
      ask((name) => {
        // let the finishing tap end first
        window.setTimeout(() => pause(false), 150)
        if (name) done(name)
      })
    }
  const sound = new GameSound(settings)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#8fd3ff',
    // min size: a 0×0 canvas (page closing, hidden tab) breaks WebGL buffers
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth || 800, height: parent.clientHeight || 600, min: { width: 320, height: 200 } },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: PLAYER.gravity }, tileBias: 40 } },
    input: { activePointers: 3 },
    render: { antialias: true, powerPreference: 'high-performance' },
    fps: { target: 60 },
    banner: false,
    callbacks: {
      preBoot: (g) => {
        g.registry.set('opts', opts)
        g.registry.set('controls', newControls())
        g.registry.set('settings', settings)
        g.registry.set('sound', sound)
      },
    },
    scene: [BootScene, BackgroundScene, WorldScene, HudScene, MenuScene],
  })
  // read-only handle for automated tests (position, camera); no secrets
  ;(window as unknown as { __gakuzenGame?: Phaser.Game }).__gakuzenGame = game
  // phone turned or browser bars moved: re-measure once the size has settled,
  // so the game always fills (and fits) the screen
  let fitTimer = 0
  const refit = () => {
    window.clearTimeout(fitTimer)
    fitTimer = window.setTimeout(() => {
      window.scrollTo(0, 0)
      game.scale.refresh()
    }, 250)
  }
  // iOS Safari ignores user-scalable=no: block pinch and double-tap zoom here
  const noGesture = (e: Event) => e.preventDefault()
  const noPinch = (e: TouchEvent) => e.touches.length > 1 && e.preventDefault()
  window.addEventListener('orientationchange', refit)
  window.addEventListener('resize', refit)
  window.visualViewport?.addEventListener('resize', refit)
  document.addEventListener('gesturestart', noGesture)
  document.addEventListener('gesturechange', noGesture)
  document.addEventListener('touchmove', noPinch, { passive: false })
  return () => {
    window.clearTimeout(fitTimer)
    window.removeEventListener('orientationchange', refit)
    window.removeEventListener('resize', refit)
    window.visualViewport?.removeEventListener('resize', refit)
    document.removeEventListener('gesturestart', noGesture)
    document.removeEventListener('gesturechange', noGesture)
    document.removeEventListener('touchmove', noPinch)
    delete (window as unknown as { __gakuzenGame?: Phaser.Game }).__gakuzenGame
    game.destroy(true)
    sound.destroy()
  }
}

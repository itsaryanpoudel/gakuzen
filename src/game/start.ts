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
import type { RaceNet } from './race'

export interface GameControl {
  /** destroy the game (leaving the page) */
  stop: () => void
  /** while a page box (name, race lobby) is open the game takes no keys or taps */
  pause: (on: boolean) => void
  /** the host pressed Start: the race begins in this game */
  startRace: (net: RaceNet) => void
  /** 💾 save the solo game now (the page is being closed or hidden) */
  save: () => void
}

export function startGame(parent: HTMLElement, opts: GameOptions): GameControl {
  const settings = loadSettings()
  // a tap on Save would also press the menu button under it
  // each open box (name, race lobby) holds the pause; taps come back when all close
  let holds = 0
  const pause = (on: boolean) => {
    holds = Math.max(0, holds + (on ? 1 : -1))
    if (on) {
      game.input.enabled = false
      if (game.input.keyboard) game.input.keyboard.enabled = false
    } else
      // let the finishing tap end first
      window.setTimeout(() => {
        if (holds > 0) return
        game.input.enabled = true
        if (game.input.keyboard) game.input.keyboard.enabled = true
      }, 150)
  }
  const ask = opts.askName
  // asked twice before the box closes (Start tapped twice): it holds the
  // pause only once, so taps always come back when the box closes
  let asking = false
  if (ask)
    opts.askName = (done) => {
      if (!asking) pause(true)
      asking = true
      ask((name) => {
        if (asking) pause(false)
        asking = false
        if (name) done(name)
      })
    }
  const sound = new GameSound(settings)
  // 🔍 retina screens: draw with up to 2 device pixels per CSS pixel (sharp, not
  // blurry), but keep the canvas at most ~4 million pixels so phones stay fast
  const cssW = () => (parent.dataset.turned === '1' ? parent.clientWidth : parent.getBoundingClientRect().width) || 800
  const cssH = () => (parent.dataset.turned === '1' ? parent.clientHeight : parent.getBoundingClientRect().height) || 600
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4e6 / Math.max(1, cssW() * cssH()))))
  sharpText(dpr)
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
        g.registry.set('dpr', dpr)
      },
    },
    scene: [BootScene, BackgroundScene, WorldScene, HudScene, MenuScene],
  })
  // phone held upright: the page draws the game turned a quarter clockwise
  // (data-turned on the parent). Phaser does not know, so turn each touch
  // back into game coordinates here.
  const input = game.input as unknown as {
    transformPointer: (p: Phaser.Input.Pointer, pageX: number, pageY: number, wasMove: boolean) => void
  }
  const plainTransform = input.transformPointer.bind(game.input)
  input.transformPointer = (pointer, pageX, pageY, wasMove) => {
    if (parent.dataset.turned !== '1') return plainTransform(pointer, pageX, pageY, wasMove)
    const c = game.canvas
    const r = c.getBoundingClientRect()
    const cx = pageY - window.scrollY - r.top
    const cy = r.right - (pageX - window.scrollX)
    pointer.prevPosition.copy(pointer.position)
    pointer.position.set((cx * game.scale.width) / (c.offsetWidth || 1), (cy * game.scale.height) / (c.offsetHeight || 1))
  }
  // …and measure the turned box by its own width × height (the browser's
  // outer bounds of a turned box are still upright). The game's size is the
  // box in device pixels (× dpr); the canvas is shown at the box's CSS size.
  const scaler = game.scale as unknown as {
    getParentBounds: () => boolean
    updateScale: () => void
    parentSize: Phaser.Structs.Size
    canvasBounds: Phaser.Geom.Rectangle
  }
  scaler.getParentBounds = () => {
    const w = Math.round(cssW() * dpr)
    const h = Math.round(cssH() * dpr)
    if (scaler.parentSize.width !== w || scaler.parentSize.height !== h) {
      scaler.parentSize.setSize(w, h)
      return true
    }
    const c = game.canvas
    if (!c) return false
    const r = c.getBoundingClientRect()
    return r.x !== scaler.canvasBounds.x || r.y !== scaler.canvasBounds.y
  }
  const plainScale = scaler.updateScale.bind(game.scale)
  scaler.updateScale = () => {
    plainScale()
    // (Phaser then measures the canvas: taps map to device pixels by itself)
    const c = game.canvas
    if (!c) return
    c.style.width = `${c.width / dpr}px`
    c.style.height = `${c.height / dpr}px`
  }
  game.scale.refresh()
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
  // the page turns the game box on upright phones: re-measure then too
  const boxWatch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refit)
  boxWatch?.observe(parent)
  window.addEventListener('resize', refit)
  window.visualViewport?.addEventListener('resize', refit)
  document.addEventListener('gesturestart', noGesture)
  document.addEventListener('gesturechange', noGesture)
  document.addEventListener('touchmove', noPinch, { passive: false })
  const stop = () => {
    window.clearTimeout(fitTimer)
    window.removeEventListener('orientationchange', refit)
    boxWatch?.disconnect()
    window.removeEventListener('resize', refit)
    window.visualViewport?.removeEventListener('resize', refit)
    document.removeEventListener('gesturestart', noGesture)
    document.removeEventListener('gesturechange', noGesture)
    document.removeEventListener('touchmove', noPinch)
    delete (window as unknown as { __gakuzenGame?: Phaser.Game }).__gakuzenGame
    // leaving the page in a race: leave the room too
    ;(game.scene.getScene('world') as WorldScene | null)?.race?.leave()
    game.destroy(true)
    sound.destroy()
  }
  return {
    stop,
    pause,
    save: () => {
      try {
        const w = game.scene.getScene('world') as WorldScene | null
        if (w?.sys?.isActive() && w.player) w.flushSave()
      } catch {
        // the game is already gone
      }
    },
    // (the map may still be building if the room's map was just made: wait for the menu)
    startRace: (net) => {
      const go = () => {
        if (game.scene.isActive('menu')) (game.scene.getScene('menu') as MenuScene).startRace(net)
        else window.setTimeout(go, 100)
      }
      go()
    },
  }
}

/** Every text is drawn with `dpr` pixels per CSS pixel, so words stay sharp
 *  on retina screens (patched once on Phaser's `this.add.text`). */
function sharpText(dpr: number) {
  const proto = Phaser.GameObjects.GameObjectFactory.prototype as unknown as {
    text: (...a: unknown[]) => Phaser.GameObjects.Text
    __plainText?: (...a: unknown[]) => Phaser.GameObjects.Text
  }
  const plain = (proto.__plainText ??= proto.text)
  proto.text = function (this: unknown, ...a: unknown[]) {
    const t = plain.apply(this, a)
    if (dpr > 1) t.setResolution(dpr)
    return t
  }
}

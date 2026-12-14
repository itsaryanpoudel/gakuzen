// One shared "what is the player pressing" object. The keyboard (WorldScene)
// and the touch joystick / Jump button (HudScene) both write into it.

export interface Controls {
  /** −1 … 1 from the joystick (0 = not touching). */
  touchX: number
  /** Jump button held. */
  touchJump: boolean
  /** Magic button held. */
  touchMagic: boolean
  /** Magic presses not handled yet (a quick tap is never lost between frames). */
  magicTaps: number
  /** 🥷 jutsu presses not handled yet */
  jutsuTaps: number
  /** a screen (Home Door, round done) is open: the player stands still */
  locked: boolean
}

export function newControls(): Controls {
  return { touchX: 0, touchJump: false, touchMagic: false, magicTaps: 0, jutsuTaps: 0, locked: false }
}

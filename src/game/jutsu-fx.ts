// 🥷 Jutsu animations. The player picks one in ⚙️ Settings (speed dash is
// the default). Each style moves the hero's body to the landing spot at once,
// hides the real hero, plays the effect with stand-in pictures, and then calls
// `done` when the hero is visible again (between about 0.25 and 0.8 s).

import Phaser from 'phaser'

import type { JutsuStyle } from './jutsu-styles'
import { HERO_S } from './hero-art'

type Hero = Phaser.Physics.Arcade.Sprite
interface Fadeable {
  setAlpha(a: number): unknown
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t))

/** `p` is the physics body (invisible); `look` is the hero picture the player sees. */
export function playJutsu(scene: Phaser.Scene, p: Hero, look: Phaser.GameObjects.Sprite, tag: Fadeable, style: JutsuStyle, to: number, done: () => void) {
  const body = p.body as Phaser.Physics.Arcade.Body
  const feet = p.getBottomCenter()
  const from = feet.x
  const fy = body.bottom
  const dist = to - p.x
  body.reset(to, p.y)
  body.setVelocity(0, 0)
  body.setAllowGravity(false)
  look.setAlpha(0)
  tag.setAlpha(0)
  const to2 = from + dist // landing spot, measured at the feet
  const T = (c: Phaser.Types.Tweens.TweenBuilderConfig) => scene.tweens.add(c)
  const after = (ms: number, fn: () => void) => T({ targets: { v: 0 }, v: 1, duration: ms, onComplete: fn })
  const stand = (x: number) =>
    scene.add.image(x, feet.y, look.texture.key, look.frame.name).setOrigin(0.5, 1).setScale(HERO_S).setFlipX(look.flipX).setDepth(2.5)
  let ended = false
  const finish = () => {
    if (ended) return
    ended = true
    look.setAlpha(1)
    tag.setAlpha(1)
    body.setAllowGravity(true)
    done()
  }
  // a burst of smoke balls
  const puff = (x: number, col = [0xf1f3f5, 0xced4da], n = 12, r = 16) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const c = scene.add.circle(x + Math.cos(a) * 8, fy - 42 + Math.sin(a) * 22, r + (i % 3) * 4, col[i % col.length], 1).setDepth(6)
      T({ targets: c, x: c.x + Math.cos(a) * 50, y: c.y + Math.sin(a) * 40 - 16, scale: 1.9, alpha: 0, duration: 800, ease: 'Quad.Out', onComplete: () => c.destroy() })
    }
  }

  if (style === 'smoke') {
    // ☁️ a puff where the hero was and another where they land, with a few leaves
    puff(from)
    puff(to2)
    for (let i = 0; i < 5; i++) {
      const l = scene.add.image(from, fy - 40, 'leaf').setDepth(6).setScale(1.4)
      T({ targets: l, x: from + (Math.random() - 0.5) * 140, y: fy - 40 + Math.random() * 70, angle: Math.random() * 360, alpha: 0, duration: 900, onComplete: () => l.destroy() })
    }
    after(300, finish)
  } else if (style === 'log') {
    // 🪵 substitution: a wooden log is left behind and falls over
    const g = scene.add
      .container(from, fy, [
        scene.add.rectangle(0, -36, 30, 72, 0x8b5a2b).setStrokeStyle(3, 0x5a3416),
        scene.add.ellipse(0, -72, 30, 12, 0xd29a55).setStrokeStyle(2, 0x5a3416),
        scene.add.rectangle(-6, -40, 3, 30, 0x5a3416),
      ])
      .setDepth(2.5)
    puff(from)
    T({ targets: g, angle: look.flipX ? -90 : 90, y: fy + 4, delay: 300, duration: 450, ease: 'Bounce.Out' })
    T({ targets: g, alpha: 0, delay: 1100, duration: 300, onComplete: () => g.destroy() })
    after(350, () => {
      puff(to2)
      finish()
    })
  } else if (style === 'leaves') {
    // 🍃 a whirl of leaves wraps the hero and carries them across
    const a = stand(from)
    const b = stand(to2).setAlpha(0)
    const L: Phaser.GameObjects.Image[] = []
    for (let i = 0; i < 18; i++) L.push(scene.add.image(from, fy - 45, 'leaf').setDepth(6).setScale(1.5))
    T({
      targets: { t: 0 },
      t: 1,
      duration: 800,
      onUpdate: (tw) => {
        const t = tw.progress
        const cx = lerp(from, to2, smooth((t - 0.3) / 0.4))
        a.setAlpha(1 - smooth(t / 0.3))
        b.setAlpha(smooth((t - 0.7) / 0.3))
        const r = 40 - 10 * Math.sin(t * Math.PI)
        L.forEach((l, i) => {
          const an = t * 18 + (i / 18) * Math.PI * 2
          l.setPosition(cx + Math.cos(an) * r, fy - 45 + Math.sin(an) * r * 1.2 - (i % 3) * 6).setAngle(an * 57)
          l.setAlpha(t > 0.85 ? (1 - t) / 0.15 : 1)
        })
      },
      onComplete: () => {
        L.forEach((l) => l.destroy())
        a.destroy()
        b.destroy()
        finish()
      },
    })
  } else if (style === 'shadow') {
    // 🌑 sink into a shadow, slide along the ground, rise out of it
    const sh = scene.add.ellipse(from, fy, 70, 16, 0x15121f, 0.85).setDepth(2.4).setScale(0, 1)
    const rim = scene.add.ellipse(from, fy, 78, 20).setStrokeStyle(2, 0x7048e8, 0.8).setDepth(2.4).setScale(0, 1)
    const wisp = (x: number) => {
      const w = scene.add.circle(x + (Math.random() - 0.5) * 40, fy - 4, 4 + Math.random() * 4, 0x3b2f6b, 0.8).setDepth(2.6)
      T({ targets: w, y: w.y - 30 - Math.random() * 20, alpha: 0, scale: 0.3, duration: 500, onComplete: () => w.destroy() })
    }
    const tint = (img: Phaser.GameObjects.Image, k: number) =>
      img.setTint(Phaser.Display.Color.GetColor(255 - 200 * k, 255 - 210 * k, 255 - 150 * k))
    const a = stand(from)
    T({ targets: [sh, rim], scaleX: 1, duration: 120, ease: 'Back.Out' })
    T({
      targets: a,
      scaleY: 0,
      duration: 200,
      ease: 'Quad.In',
      onUpdate: (tw) => tint(a, tw.progress),
      onComplete: () => {
        a.destroy()
        for (let i = 0; i < 4; i++) wisp(from)
        let last = 0
        T({
          targets: [sh, rim],
          x: `+=${dist}`,
          duration: 230,
          ease: 'Cubic.InOut',
          onUpdate: (tw) => {
            if (tw.progress - last > 0.2) {
              last = tw.progress
              wisp(sh.x)
            }
          },
          onComplete: () => {
            const c = stand(to2).setScale(HERO_S, 0)
            tint(c, 1)
            for (let i = 0; i < 4; i++) wisp(to2)
            T({
              targets: c,
              scaleY: HERO_S,
              duration: 200,
              ease: 'Back.Out',
              onUpdate: (tw) => tint(c, 1 - tw.progress),
              onComplete: () => {
                c.destroy()
                finish()
              },
            })
            T({ targets: [sh, rim], scaleX: 0, alpha: 0, delay: 120, duration: 180, onComplete: () => (sh.destroy(), rim.destroy()) })
          },
        })
      },
    })
  } else {
    // 💨 speed dash (default): a purple streak and a row of fading afterimages
    const streak = scene.add.rectangle(from, fy - 45, Math.abs(dist), 60, 0xb197fc, 0.7).setOrigin(dist < 0 ? 1 : 0, 0.5).setDepth(2.4).setScale(0.02, 1)
    T({ targets: streak, scaleX: 1, duration: 200, ease: 'Cubic.Out' })
    T({ targets: streak, alpha: 0, delay: 200, duration: 300, onComplete: () => streak.destroy() })
    for (let i = 0; i < 7; i++) {
      const s = stand(lerp(from, to2, i / 6)).setTint(0x7048e8).setAlpha(0)
      T({ targets: s, alpha: { from: 0.7, to: 0 }, delay: i * 30, duration: 400, onComplete: () => s.destroy() })
    }
    after(220, () => {
      for (let i = 0; i < 6; i++) {
        const c = scene.add.circle(to2 + (i - 3) * 8, fy - 4, 6, 0xc8b28a, 0.9).setDepth(6)
        T({ targets: c, x: c.x + (i - 3) * 10, y: c.y - 14, alpha: 0, scale: 1.8, duration: 400, onComplete: () => c.destroy() })
      }
      finish()
    })
  }
  // safety: never leave the hero hidden (e.g. if the tweens are cut short)
  scene.time.delayedCall(1500, finish)
}

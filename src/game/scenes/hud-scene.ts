// Fixed interface on top of the world (does not scroll): zone banner,
// position, help, 📜 quest + 🎒 bag buttons, the screens (quest, bag, Home
// Door fill-in, round complete) and on touch screens a joystick + Jump and
// Magic buttons.

import Phaser from 'phaser'
import { TILE, WORLD_COLS } from '../constants'
import type { Controls } from '../controls'
import { saveSettings, type GameSettings } from '../settings'
import type { GameSound } from '../sound'
import { BAG_SIZE, splitBlank, type GameWord, type Round } from '../puzzles'
import type { GameOptions, WorldScene } from './world-scene'

type Modal = 'quest' | 'bag' | 'fill' | 'done'
const FONT = 'sans-serif'

export class HudScene extends Phaser.Scene {
  private banner!: Phaser.GameObjects.Text
  private pos!: Phaser.GameObjects.Text
  private help?: Phaser.GameObjects.Text
  private controls!: Controls
  private opts!: GameOptions
  private stickBase?: Phaser.GameObjects.Arc
  private stickKnob?: Phaser.GameObjects.Arc
  private jumpBtn?: Phaser.GameObjects.Container
  private magicBtn?: Phaser.GameObjects.Container
  private stickPointer: number | null = null
  private jumpPointer: number | null = null
  private magicPointer: number | null = null
  private bag!: Phaser.GameObjects.Text
  private questBtn!: Phaser.GameObjects.Text
  private toast!: Phaser.GameObjects.Text
  /** the open screen (tests read it) */
  modalKind: Modal | null = null
  private modal: Phaser.GameObjects.Container | null = null
  private selected: number | null = null
  private doneInfo = { stars: 0, ms: 0 }

  constructor() {
    super('hud')
  }

  private btnScale = 1
  private soundBtn!: Phaser.GameObjects.Text
  private coinText!: Phaser.GameObjects.Text

  /** 🔊 / 🔇: sound on or off, remembered like the menu setting */
  toggleSound() {
    const st = this.registry.get('settings') as GameSettings
    st.sound = !st.sound
    saveSettings(st)
    const snd = this.registry.get('sound') as GameSound
    snd.start()
    snd.apply(st)
    snd.play('tick')
    this.updateSoundBtn()
  }
  private updateSoundBtn() {
    this.soundBtn.setText((this.registry.get('settings') as GameSettings).sound ? '🔊' : '🔇')
  }

  private get world() {
    return this.scene.get('world') as WorldScene
  }

  create() {
    const opts = (this.opts = this.registry.get('opts') as GameOptions)
    this.controls = this.registry.get('controls') as Controls
    this.banner = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffffff', stroke: '#1b1b1b', strokeThickness: 6, align: 'center' })
      .setOrigin(0.5, 0)
      .setAlpha(0)
    this.pos = this.add
      .text(0, 0, '', { fontFamily: 'monospace', fontSize: '12px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.35)', padding: { x: 6, y: 3 } })
      .setOrigin(0, 1)
    const btn = { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#3b1f0b', backgroundColor: 'rgba(255,255,255,0.92)', padding: { x: 12, y: 6 } }
    this.bag = this.add.text(0, 0, '', btn).setOrigin(1, 0).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggle('bag'))
    this.coinText = this.add
      .text(12, 58, '🪙 0', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffe066', stroke: '#3b1f0b', strokeThickness: 5 })
      .setOrigin(0, 0)
    this.soundBtn = this.add.text(0, 0, '', btn).setOrigin(1, 0).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggleSound())
    this.updateSoundBtn()
    this.questBtn = this.add.text(0, 0, '📜', btn).setOrigin(1, 0).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggle('quest'))
    this.toast = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#fff3bf', backgroundColor: 'rgba(95,61,196,0.9)', padding: { x: 14, y: 8 }, align: 'center' })
      .setOrigin(0.5, 0)
      .setAlpha(0)
      .setDepth(20)
    const kb = this.input.keyboard
    kb?.on('keydown-B', () => this.toggle('bag'))
    kb?.on('keydown-Q', () => this.toggle('quest'))
    kb?.on('keydown-M', () => this.toggleSound())
    kb?.on('keydown-ESC', () => this.modalKind !== 'done' && this.close())

    if (!this.sys.game.device.input.touch) {
      this.help = this.add
        .text(0, 0, opts.labels.help, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.45)', padding: { x: 10, y: 6 } })
        .setOrigin(0.5, 1)
      this.time.delayedCall(10000, () => this.tweens.add({ targets: this.help, alpha: 0, duration: 800 }))
    } else {
      this.makeTouchControls()
    }
    const w = this.world
    const on: [string, (...a: never[]) => void][] = [
      ['zone', this.showZone],
      ['collect', this.onCollect],
      ['bag', this.updateBag],
      ['bagFull', () => this.say(`🎒 ${opts.labels.bagFull}`)],
      [
        'coins',
        (n: number) => {
          this.coinText.setText(`🪙 ${n}`)
          this.tweens.add({ targets: this.coinText, scale: { from: 1.3, to: 1 }, duration: 200 })
        },
      ],
      ['round', this.onRound],
      ['door', () => !this.modal && this.open('fill')],
      [
        'roundDone',
        (info: { stars: number; ms: number }) => {
          this.doneInfo = info
          this.time.delayedCall(700, () => this.open('done'))
        },
      ],
    ]
    for (const [ev, fn] of on) w.events.on(ev, fn, this)
    this.events.once('shutdown', () => {
      for (const [ev, fn] of on) w.events.off(ev, fn, this)
    })
    this.scale.on('resize', this.layout, this)
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this))
    this.layout()
    this.updateBag()
    if (w.round) this.onRound(w.round)
  }

  // ---------- small helpers ----------
  private meaning(w: GameWord) {
    return this.opts.lang === 'ne' ? w.ne : this.opts.lang === 'ja' ? '' : w.en
  }
  private wordText(w: GameWord) {
    return w.jp === w.kana ? w.jp : `${w.jp}（${w.kana}）`
  }
  private say(text: string) {
    this.toast.setText(text)
    this.tweens.killTweensOf(this.toast)
    this.toast.setAlpha(1)
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 2200, duration: 500 })
  }
  private showZone(name: string) {
    this.banner.setText(name)
    this.tweens.killTweensOf(this.banner)
    this.banner.setAlpha(0).setScale(0.8)
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 300, ease: 'Back.Out' })
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 2200, duration: 600 })
  }
  private onCollect(w: GameWord) {
    const m = this.meaning(w)
    this.say(`🎒 +1   ${this.wordText(w)}${m ? '  ' + m : ''}`)
    this.tweens.add({ targets: this.bag, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.Out' })
  }
  private updateBag() {
    this.bag.setText(`🎒 ${this.world.backpack.length}/${BAG_SIZE}`)
    this.layout()
    if (this.modalKind === 'bag' || this.modalKind === 'fill') this.open(this.modalKind)
  }
  private onRound(r: Round) {
    this.showZone(`${this.opts.labels.round.replace('{n}', String(r.number))}\n${this.opts.labels.findWords}`)
    this.time.delayedCall(900, () => !this.modal && this.open('quest'))
  }

  // ---------- screens ----------
  private toggle(kind: Modal) {
    if (this.modalKind === kind) this.close()
    else if (this.modalKind !== 'done') this.open(kind)
  }

  close() {
    this.modal?.destroy()
    this.modal = null
    this.modalKind = null
    this.selected = null
    this.controls.locked = false
  }

  /** Builds (or rebuilds) a screen in the middle. */
  open(kind: Modal) {
    this.modal?.destroy()
    this.modalKind = kind
    this.controls.locked = true
    this.controls.touchX = 0
    this.controls.touchJump = false
    const { width, height } = this.scale
    const fs = height < 500 ? 17 : 21
    const W = Math.min(820, width - 16)
    const items: Phaser.GameObjects.GameObject[] = []
    const shade = this.add.rectangle(0, 0, width, height, 0x000000, 0.45).setOrigin(0).setInteractive()
    const bg = this.add.rectangle(width / 2, 0, W, 10, 0x1b1b2f, 0.97).setStrokeStyle(3, 0xffd43b).setOrigin(0.5, 0)
    items.push(shade, bg)
    const L = this.opts.labels
    const w = this.world
    let y = 14
    const text = (x: number, t: string, size = fs, color = '#ffffff', bold = false) => {
      const o = this.add.text(x, y, t, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' })
      items.push(o)
      return o
    }
    const title = (t: string) => {
      text(width / 2, t, fs + 3, '#ffd43b', true).setOrigin(0.5, 0)
      y += fs + 14
    }
    const left = width / 2 - W / 2 + 20

    if (kind === 'quest' || kind === 'fill') {
      title(kind === 'quest' ? `📜 ${L.quest} — ${L.round.replace('{n}', String(w.round.number))}` : `🏠 ${L.fillTitle}`)
      if (kind === 'fill') {
        text(width / 2, L.fillHelp, fs - 4, '#c5c9d6').setOrigin(0.5, 0)
        y += fs + 2
      }
      w.round.sentences.forEach((s, i) => {
        const [before, after] = splitBlank(s)
        const a = text(left, `${i + 1}. ${before}`)
        const filled = w.filled[i]
        const bw = Math.max(96, (filled ? this.wordText(s.answer).length : 4) * fs + 16)
        const box = this.add
          .rectangle(a.x + a.width + 6, y - 3, bw, fs + 12, filled ? 0x2b8a3e : 0x343a55)
          .setOrigin(0, 0)
          .setStrokeStyle(2, filled ? 0x8ce99a : 0xffd43b)
        items.push(box)
        if (filled) {
          items.push(
            this.add.text(box.x + bw / 2, y + 3, this.wordText(s.answer), { fontFamily: FONT, fontSize: `${fs}px`, color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5, 0),
          )
        } else if (kind === 'fill') {
          box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.tapBlank(i, box))
        }
        text(box.x + bw + 6, after)
        y += fs + 12
        const m = this.opts.lang === 'ne' ? s.ne : this.opts.lang === 'en' ? s.en : ''
        if (m) {
          text(left + 22, m, fs - 5, '#a5abc0')
          y += fs - 2
        }
        y += 8
      })
      if (kind === 'fill') {
        // the bag's words as buttons: tap one, then tap a blank
        y += 4
        let x = left
        w.backpack.forEach((word, i) => {
          const sel = this.selected === i
          const t = this.add
            .text(x, y, this.wordText(word), {
              fontFamily: FONT,
              fontSize: `${fs}px`,
              fontStyle: 'bold',
              color: sel ? '#1b1b2f' : '#ffffff',
              backgroundColor: sel ? '#ffd43b' : '#5f3dc4',
              padding: { x: 12, y: 8 },
            })
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.selectWord(i))
          items.push(t)
          x += t.width + 10
          if (x > width / 2 + W / 2 - 140) {
            x = left
            y += fs + 26
          }
        })
        if (!w.backpack.length) text(left, L.backpackEmpty, fs - 2, '#c5c9d6')
        y += fs + 26
      } else {
        text(width / 2, L.goDoor, fs - 3, '#c5c9d6').setOrigin(0.5, 0)
        y += fs + 6
      }
    } else if (kind === 'bag') {
      title(`🎒 ${L.backpack} (${w.backpack.length}/${BAG_SIZE})`)
      if (!w.backpack.length) {
        text(width / 2, L.backpackEmpty, fs - 2, '#c5c9d6').setOrigin(0.5, 0)
        y += fs + 10
      } else {
        text(width / 2, L.tapToDrop, fs - 4, '#c5c9d6').setOrigin(0.5, 0)
        y += fs + 4
        w.backpack.forEach((word, i) => {
          const m = this.meaning(word)
          text(width / 2, `✕   ${this.wordText(word)}${m ? '   ' + m : ''}`)
            .setOrigin(0.5, 0)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => w.dropWord(i))
          y += fs + 12
        })
      }
    } else {
      title(`🎉 ${L.roundDone}`)
      const stars = text(width / 2, '⭐'.repeat(this.doneInfo.stars) + '☆'.repeat(3 - this.doneInfo.stars), fs + 18)
      stars.setOrigin(0.5, 0)
      this.tweens.add({ targets: stars, scale: { from: 0.3, to: 1 }, duration: 500, ease: 'Back.Out' })
      y += fs + 30
      const s = Math.round(this.doneInfo.ms / 1000)
      text(width / 2, `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, fs, '#c5c9d6').setOrigin(0.5, 0)
      y += fs + 16
      const next = text(width / 2, L.nextRound, fs + 2, '#1b1b2f', true)
        .setOrigin(0.5, 0)
        .setBackgroundColor('#ffd43b')
        .setPadding(18, 10, 18, 10)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.nextRound())
      y += next.height + 14
    }
    if (kind !== 'done') {
      const x = this.add
        .text(width / 2 + W / 2 - 10, 10, '✕', { fontFamily: FONT, fontSize: `${fs + 6}px`, color: '#ffffff', fontStyle: 'bold' })
        .setOrigin(1, 0)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.close())
      items.push(x)
    }
    bg.setSize(W, y + 6)
    const top = Math.max(6, (height - (y + 6)) / 2)
    for (const o of items) if (o !== shade) (o as unknown as Phaser.GameObjects.Components.Transform).y += top
    this.modal = this.add.container(0, 0, items).setDepth(10)
  }

  // actions (also used by tests)
  selectWord(i: number) {
    this.selected = this.selected === i ? null : i
    this.open('fill')
  }

  tapBlank(slot: number, box?: Phaser.GameObjects.Rectangle) {
    if (this.selected === null) {
      if (box) this.tweens.add({ targets: box, x: box.x + 6, yoyo: true, repeat: 2, duration: 50 })
      return 'none'
    }
    const res = this.world.placeWord(this.selected, slot)
    this.selected = null
    if (res === 'wrong') {
      this.say('❌')
      if (box) {
        box.setFillStyle(0xc92a2a)
        this.tweens.add({ targets: box, x: box.x + 8, yoyo: true, repeat: 3, duration: 50, onComplete: () => this.modalKind === 'fill' && this.open('fill') })
      }
    } else if (this.modalKind === 'fill') this.open('fill')
    return res
  }

  nextRound() {
    this.close()
    this.world.startRound(this.world.roundIndex + 1)
  }

  // ---------- touch controls ----------
  private makeTouchControls() {
    this.input.addPointer(2)
    const big = (this.registry.get('settings') as GameSettings).controls === 'easy' ? 1.3 : 1
    this.btnScale = big
    this.stickBase = this.add.circle(0, 0, 64, 0xffffff, 0.18).setStrokeStyle(3, 0xffffff, 0.5)
    this.stickKnob = this.add.circle(0, 0, 30, 0xffffff, 0.55)
    const circle = this.add.circle(0, 0, 46, 0xff7a1a, 0.85).setStrokeStyle(4, 0xffffff, 0.9)
    const label = this.add.text(0, 0, '⤒', { fontSize: '34px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)
    this.jumpBtn = this.add.container(0, 0, [circle, label])
    const mc = this.add.circle(0, 0, 40, 0xf08c00, 0.88).setStrokeStyle(4, 0xffffff, 0.9)
    const ml = this.add.text(0, 0, '✨', { fontSize: '30px' }).setOrigin(0.5)
    this.magicBtn = this.add.container(0, 0, [mc, ml]).setScale(big)
    this.jumpBtn.setScale(big)
    this.stickBase.setScale(big)

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const { width } = this.scale
      if (this.modal || this.bag.getBounds().contains(p.x, p.y) || this.questBtn.getBounds().contains(p.x, p.y) || this.soundBtn.getBounds().contains(p.x, p.y)) return
      const m = this.magicBtn!
      if (Phaser.Math.Distance.Between(p.x, p.y, m.x, m.y) < 58 * this.btnScale && this.magicPointer === null) {
        this.magicPointer = p.id
        this.controls.touchMagic = true
        this.controls.magicTaps++
        m.setScale(0.9 * this.btnScale)
      } else if (p.x < width / 2 && this.stickPointer === null) {
        this.stickPointer = p.id
        this.stickBase!.setPosition(p.x, p.y)
        this.stickKnob!.setPosition(p.x, p.y)
      } else if (p.x >= width / 2 && this.jumpPointer === null) {
        this.jumpPointer = p.id
        this.controls.touchJump = true
        this.jumpBtn!.setScale(0.9 * this.btnScale)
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
      if (p.id === this.magicPointer) {
        this.magicPointer = null
        this.controls.touchMagic = false
        this.magicBtn!.setScale(this.btnScale)
      }
      if (p.id === this.jumpPointer) {
        this.jumpPointer = null
        this.controls.touchJump = false
        this.jumpBtn!.setScale(this.btnScale)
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
    this.magicBtn?.setPosition(width - 100 - 115 * this.btnScale, height - 70)
    this.bag?.setPosition(width - 12, 10)
    this.questBtn?.setPosition(width - 24 - (this.bag?.width ?? 80), 10)
    this.soundBtn?.setPosition(width - 38 - (this.bag?.width ?? 80) - (this.questBtn?.width ?? 40), 10)
    this.toast?.setPosition(width / 2, 120)
  }

  update() {
    const world = this.world
    if (!world.player) return
    this.pos.setText(`${Math.round(world.player.x)} / ${WORLD_COLS * TILE}`)
  }
}

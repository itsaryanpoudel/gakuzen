// Fixed interface on top of the world (does not scroll): zone banner,
// position, help, 🗺️ map + 📜 quest + 🎒 bag buttons, the screens (quest, bag, Home
// Door fill-in, round complete) and on touch screens a joystick + Jump and
// Magic buttons.

import Phaser from 'phaser'
import { dprOf, uiCamera, view } from '../view'
import { BUTTON_LIP, CARD_PAD, UI_SCALE, buttonTexture, cardTexture, roundCardTexture, chestDotTexture, questBarTexture, questPillTexture, questRowTexture, questStepTexture } from '../ui-art'
import { T, TILE, WORLD_COLS, WORLD_ROWS } from '../constants'
import { zoneAt } from '../world/generate'
import type { Controls } from '../controls'
import { saveSettings, type GameSettings } from '../settings'
import type { GameSound } from '../sound'
import { BAG_SIZE, splitBlank, type GameWord, type Round } from '../puzzles'
import { HERO_HEARTS, JUTSU, type Gate, type GameOptions, type WorldScene } from './world-scene'
import { BOSS } from '../boss'
import { GATE_COLORS } from '../gate-art'
import { RACE_EMOJI, type RaceState } from '../race'
import { THEMES } from '../themes'

/** tile colours for the maps */
const MAP_COL: Record<number, number> = {
  [T.GRASS]: 0x5cb85c, [T.DIRT]: 0x8b5a2b, [T.STONE]: 0x8a8f98, [T.SNOW]: 0xf1f5f9, [T.PLANK]: 0xd29a55,
  [T.BRICK]: 0xa0522d, [T.CLOUD]: 0xffffff, [T.SAND]: 0xe9d18a, [T.BEDROCK]: 0x2f2f38, [T.ROOF]: 0xc0392b,
  [T.ROCK]: 0x8f7a62, [T.RUIN]: 0x9a9d88, [T.ROCK2]: 0x6e5f50,
}

type Modal = 'quest' | 'bag' | 'fill' | 'done' | 'map' | 'lock' | 'race' | 'world' | 'peek' | 'bossLost'

const HERO_ICON: Record<string, string> = { explorer: '🧭', ninja: '🥷', robot: '🤖', fox: '🦊' }
const MEDAL = ['🥇', '🥈', '🥉', '4️⃣']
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
  /** 🥷 jutsu button (touch: above ✨; computer: bottom right, or the C key) */
  jutsuBtn!: Phaser.GameObjects.Container
  private jutsuShade!: Phaser.GameObjects.Graphics
  private jutsuNum!: Phaser.GameObjects.Text
  private stickPointer: number | null = null
  private jumpPointer: number | null = null
  private magicPointer: number | null = null
  private bag!: Phaser.GameObjects.Text
  /** "word went back to its chest" waiting to be shown with the next +1 */
  private thrown = ''
  private questBtn!: Phaser.GameObjects.Text
  /** ⛩️ "tap here to answer" button, shown while standing in an open Energy Gate */
  doorBtn!: Phaser.GameObjects.Text
  /** 🧰 the gold "Tap to open" button (shows while the hero stands at a chest) */
  private chestPill?: Phaser.GameObjects.Container
  /** the dotted line from that button up to the chest */
  private chestDots: Phaser.GameObjects.Image[] = []
  /** ❤️ the hero's hearts (solo) */
  private hearts!: Phaser.GameObjects.Text
  /** 💔 the see-through "last chance" note */
  private lastNote?: Phaser.GameObjects.Text
  private roundBox?: Phaser.GameObjects.Container
  private lastEdge?: Phaser.GameObjects.Graphics
  private mapBtn!: Phaser.GameObjects.Text
  private worldBtn!: Phaser.GameObjects.Text
  private mapPulse?: Phaser.Tweens.Tween
  private toast!: Phaser.GameObjects.Text
  /** the open screen (tests read it) */
  modalKind: Modal | null = null
  private modal: Phaser.GameObjects.Container | null = null
  private selected: number | null = null
  private doneInfo: { stars: number; ms: number; crown?: boolean } = { stars: 0, ms: 0 }
  /** 👹 the boss's name + hearts at the bottom of the screen during a boss fight */
  private bossBar?: Phaser.GameObjects.Container
  private bossFill?: Phaser.GameObjects.Graphics
  private bossHp = { hp: 0, max: 1, shown: 0 }
  /** the boss question's 5-second timer */
  private bossTimer?: Phaser.Time.TimerEvent
  /** race: who is where, the 3-2-1, the emoji buttons */
  private raceBar?: Phaser.GameObjects.Text
  private countdown?: Phaser.GameObjects.Text
  private emojiRow: Phaser.GameObjects.Text[] = []
  raceState: RaceState | null = null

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
    uiCamera(this)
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
      .text(12, 58, `🪙 ${this.world.coinCount}`, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffe066', stroke: '#3b1f0b', strokeThickness: 5 })
      .setOrigin(0, 0)
    this.hearts = this.add
      .text(12, 92, '', { fontFamily: 'sans-serif', fontSize: '24px', color: '#ff4d6d', stroke: '#ffffff', strokeThickness: 4 })
      .setOrigin(0, 0)
    this.showHearts(this.world.heroHp)
    this.soundBtn = this.add.text(0, 0, '', btn).setOrigin(1, 0).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggleSound())
    this.updateSoundBtn()
    this.questBtn = this.add.text(0, 0, '📜', btn).setOrigin(1, 0).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggle('quest'))
    this.mapBtn = this.add.text(0, 0, '🗺️', btn).setOrigin(1, 0).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggle('map'))
    this.worldBtn = this.add.text(0, 0, '🌏', btn).setOrigin(1, 0).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggle('world'))
    this.doorBtn = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#3b1f0b', backgroundColor: '#ffd43b', padding: { x: 18, y: 10 } })
      .setOrigin(0.5)
      .setDepth(5)
      .setVisible(false)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.openDoor())
    this.toast = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#fff3bf', backgroundColor: 'rgba(95,61,196,0.9)', padding: { x: 14, y: 8 }, align: 'center' })
      .setOrigin(0.5, 0)
      .setAlpha(0)
      .setDepth(20)
    const kb = this.input.keyboard
    kb?.on('keydown-B', () => this.toggle('bag'))
    kb?.on('keydown-Q', () => this.toggle('quest'))
    kb?.on('keydown-M', () => this.toggle('map'))
    kb?.on('keydown-O', () => this.toggle('world'))
    kb?.on('keydown-E', () => (this.world.atDoor ? this.openDoor() : this.tapChest()))
    kb?.on('keydown-ENTER', () => (this.world.atDoor ? this.openDoor() : this.tapChest()))
    kb?.on('keydown-N', () => this.toggleSound())
    kb?.on('keydown-ESC', () => this.modalKind !== 'done' && this.modalKind !== 'race' && this.modalKind !== 'bossLost' && !(this.modalKind === 'lock' && this.world.lockQ?.boss) && this.close())
    RACE_EMOJI.forEach((e, i) => kb?.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][i]}`, () => this.world.race && this.world.sendEmoji(e)))

    // 🥷 jutsu button: a round purple button with a cooldown shade and seconds
    const jc = this.add.circle(0, 0, 34, 0x7048e8, 0.9).setStrokeStyle(4, 0xffffff, 0.9)
    const jl = this.add.text(0, 0, '🥷', { fontSize: '28px' }).setOrigin(0.5)
    this.jutsuShade = this.add.graphics()
    this.jutsuNum = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#1b1b2f', strokeThickness: 4 }).setOrigin(0.5)
    this.jutsuBtn = this.add.container(0, 0, [jc, jl, this.jutsuShade, this.jutsuNum]).setDepth(4)
    if (!this.sys.game.device.input.touch) {
      jc.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.controls.jutsuTaps++)
    }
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
      ['peek', () => this.open('peek')],
      ['chestNear', () => this.updateChestPill()],
      [
        'peekGone',
        () => {
          if (this.modalKind === 'peek') this.close()
          this.say(`🏃 ${opts.labels.raceTaken}`)
        },
      ],
      [
        'threw',
        (w: GameWord) => {
          // shown together with the "+1" of the new word
          this.thrown = `🗑 ${opts.labels.threwAway.replace('{w}', this.wordText(w))}`
          this.say(this.thrown)
        },
      ],
      ['lock', () => this.open('lock')],
      ['lockWait', () => this.say(`🔒 ${opts.labels.lockWait}`)],
      ['oniGuard', () => this.say(opts.labels.oniGuard)],
      ['oniCaught', () => this.say(opts.labels.oniCaught)],
      ['guardCaught', () => this.say(opts.labels.guardCaught)],
      [
        'bossComing',
        () => {
          if (this.modalKind === 'fill') this.close()
          this.showBanner(`👹 ${opts.labels.bossComing}`)
        },
      ],
      ['boss', (b: { n: number; hp: number; max: number; color: number; intro?: boolean }) => this.showBoss(b)],
      ['bossEnd', () => this.hideBoss()],
      ['bossLost', () => this.open('bossLost')],
      ['oniDown', () => this.say(opts.labels.oniDown)],
      ['guardDown', (left: number) => left > 0 && this.say(opts.labels.guardDown)],
      ['gateSealed', () => this.say(opts.labels.gateSealed)],
      ['gateOpen', (key: 'fire' | 'water' | 'forest' | 'thunder') => this.say(opts.labels.gateOpen.replace('{g}', opts.labels[`gate_${key}`]))],
      ['hearts', (n: number) => this.showHearts(n)],
      ['lastChance', () => this.lastChance()],
      ['heroDown', () => this.say(opts.labels.heroDown)],
      ['jutsuWait', (n: number) => this.say(`🥷 ${opts.labels.jutsuWait.replace('{n}', String(n))}`)],
      ['jutsu', () => this.tweens.add({ targets: this.jutsuBtn, scale: { from: 1.25 * this.btnScale, to: this.btnScale }, duration: 250 })],
      [
        'iceEnd',
        () => {
          if (this.modalKind !== 'lock') return
          this.modal?.destroy()
          this.modal = null
          this.modalKind = null
          this.controls.locked = false
          this.say(`❄️ ${opts.labels.iceFree}`)
        },
      ],
      [
        'coins',
        (n: number) => {
          this.coinText.setText(`🪙 ${n}`)
          this.tweens.add({ targets: this.coinText, scale: { from: 1.3, to: 1 }, duration: 200 })
        },
      ],
      ['round', this.onRound],
      ['race', this.onRace],
      [
        'raceGo',
        () => {
          if (this.modalKind === 'quest') this.close()
          this.controls.locked = !!this.modal
          this.showCount('GO!', '#8ce99a')
        },
      ],
      ['raceTaken', () => this.say(`🏃 ${opts.labels.raceTaken}`)],
      ['raceHave', () => this.say(`🎒 ${opts.labels.raceHave}`)],
      ['raceFinish', (place: number | null) => this.say(`🏁 ${opts.labels.raceFinished.replace('{n}', place ? MEDAL[place - 1] ?? String(place) : '…')}`)],
      [
        'raceEnd',
        (st: RaceState) => {
          this.raceState = st
          this.time.delayedCall(600, () => this.open('race'))
        },
      ],
      ['doorNear', () => this.updateDoorBtn()],
      [
        'roundDone',
        (info: { stars: number; ms: number; crown?: boolean }) => {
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
    // a quick look at the whole world, then zoom into the hero (not in a race)
    if (!this.world.race) this.showWorld(true)
    // 🎨 today's background theme
    const th = THEMES[w.themeIndex]
    const thName = th && opts.labels[`theme_${th.key}`]
    // (waits while a popup is open, so it never sits on top of the quest card)
    if (thName) {
      const msg = `${th.emoji} ${opts.labels.themeToday.replace('{t}', thName)}`
      const showTheme = () => (this.modal ? this.time.delayedCall(700, showTheme) : this.say(msg))
      this.time.delayedCall(w.race ? 1500 : 4200, showTheme)
    }
    this.updateBag()
    if (w.round) this.onRound(w.round)
    if (w.race?.state) this.onRace(w.race.state)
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
  /** Big 3-2-1 / GO! in the middle. */
  private showCount(t: string, color = '#ffffff') {
    if (!this.countdown) {
      this.countdown = this.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: '96px', fontStyle: 'bold', color: '#ffffff', stroke: '#1b1b1b', strokeThickness: 10 })
        .setOrigin(0.5)
        .setDepth(30)
    }
    const c = this.countdown
    if (c.text === t && c.alpha > 0) return
    c.setText(t).setColor(color).setPosition(view(this).width / 2, view(this).height / 2).setAlpha(1).setScale(1.6)
    this.tweens.killTweensOf(c)
    this.tweens.add({ targets: c, scale: 1, duration: 300, ease: 'Back.Out' })
    this.tweens.add({ targets: c, alpha: 0, delay: 650, duration: 300 })
  }

  /** Race state: the players list (top left) and the 3-2-1. */
  private onRace(st: RaceState | null) {
    this.raceState = st
    if (!st) {
      this.raceBar?.destroy()
      this.raceBar = undefined
      for (const b of this.emojiRow) b.destroy()
      this.emojiRow = []
      return
    }
    if (!this.raceBar) {
      this.raceBar = this.add
        .text(12, 92, '', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff', backgroundColor: 'rgba(27,27,47,0.75)', padding: { x: 10, y: 6 }, lineSpacing: 4 })
        .setDepth(5)
      // 👋 😂 👍 ❗ 🆘 (keys 1–5)
      this.emojiRow = RACE_EMOJI.map((e) =>
        this.add
          .text(0, 0, e, { fontSize: '24px', backgroundColor: 'rgba(255,255,255,0.85)', padding: { x: 6, y: 4 } })
          .setOrigin(0.5, 1)
          .setDepth(5)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => this.world.sendEmoji(e)),
      )
      this.layout()
    }
    const net = this.world.race
    const left = st.first ? Math.max(0, Math.ceil((st.first + 60000 - (net?.now() ?? st.now)) / 1000)) : null
    const lines = st.players
      .filter((p) => !p.left)
      .map((p) => `${p.slot === st.me ? '▶ ' : ''}${HERO_ICON[p.hero] ?? ''} ${p.name}  ${'●'.repeat(p.words)}${'○'.repeat(3 - p.words)}${p.done ? '  🏁' : ''}`)
    if (left !== null && st.status === 'playing') lines.push(`⏱ ${this.opts.labels.raceHurry.replace('{n}', String(left))}`)
    this.raceBar.setText(lines.join('\n'))
    if (st.status === 'playing' && st.start && net) {
      const s = Math.ceil((st.start - net.now()) / 1000)
      if (s > 0 && s <= 4) this.showCount(String(Math.min(3, s)))
    }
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
    this.say(`${this.thrown ? this.thrown + '\n' : ''}🎒 +1   ${this.wordText(w)}${m ? '  ' + m : ''}`)
    this.thrown = ''
    this.tweens.add({ targets: this.bag, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.Out' })
  }
  private updateBag() {
    this.bag.setText(`🎒 ${this.world.backpack.length}/${BAG_SIZE}`)
    this.layout()
    if (this.modalKind === 'bag' || this.modalKind === 'fill') this.open(this.modalKind)
  }
  private onRound(r: Round) {
    // ▶ a new round after "Next round": the big Round card first, then the quest
    if (this.world.roundGo) {
      this.roundCard(r.number)
      this.time.delayedCall(2800, () => !this.modal && this.open('quest'))
      return
    }
    this.showZone(`${this.opts.labels.round.replace('{n}', String(r.number))}\n${this.opts.labels.findWords}`)
    this.time.delayedCall(900, () => !this.modal && this.open('quest'))
  }

  /** 🏁 "Round N" in big letters on a painted card: pops in, stays a moment,
   *  floats up and fades. It never blocks taps. */
  private roundCard(n: number) {
    const { width, height } = view(this)
    this.roundBox?.destroy()
    const W = Math.min(width - 32, 420)
    const big = this.add
      .text(0, 0, this.opts.labels.round.replace('{n}', String(n)), { fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color: '#ffffff', stroke: '#7a2a00', strokeThickness: 7 })
      .setOrigin(0.5)
      .setShadow(0, 3, 'rgba(60,20,0,0.45)', 6, true, true)
    const sub = this.add
      .text(0, 0, this.opts.labels.roundGo, { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#fff8e1', stroke: '#7a2a00', strokeThickness: 4, align: 'center', wordWrap: { width: W - 48, useAdvancedWrap: true } })
      .setOrigin(0.5, 0)
    // the card grows with the text (Japanese / Nepali lines are longer)
    const H = Math.max(128, 18 + big.height + 2 + sub.height + 18)
    big.setY(-H / 2 + 14 + big.height / 2)
    sub.setY(-H / 2 + 14 + big.height + 2)
    const card = this.add.image(0, 0, roundCardTexture(this, W, H)).setScale(UI_SCALE)
    const box = this.add.container(width / 2, Math.round(height * 0.36), [card, big, sub]).setDepth(30).setAlpha(0).setScale(0.55)
    this.roundBox = box
    ;(this.registry.get('sound') as GameSound).play('fanfare')
    this.tweens.add({ targets: box, alpha: 1, scale: 1, duration: 380, ease: 'Back.Out' })
    this.tweens.add({ targets: big, scale: { from: 1, to: 1.06 }, yoyo: true, repeat: 1, duration: 420, delay: 380, ease: 'Sine.InOut' })
    this.tweens.add({
      targets: box,
      alpha: 0,
      y: box.y - 40,
      delay: 2000,
      duration: 500,
      ease: 'Sine.In',
      onComplete: () => {
        box.destroy()
        if (this.roundBox === box) this.roundBox = undefined
      },
    })
  }

  /** 💾 back from a saved game: a big "Resumed from your previous session" note */
  private resumedNote() {
    this.banner.setWordWrapWidth(Math.min(view(this).width - 40, 560))
    this.showBanner(`💾 ${this.opts.labels.resumed}`)
    this.say(this.opts.labels.round.replace('{n}', String(this.world.round.number)))
    this.time.delayedCall(1800, () => this.world.afterResume())
  }

  /** ❤️ hearts left (hidden in a race: no guards there) */
  private showHearts(n: number) {
    if (!this.hearts) return
    const max = HERO_HEARTS
    this.hearts.setText('❤'.repeat(n) + '♡'.repeat(Math.max(0, max - n))).setVisible(!this.world.race)
    this.tweens.add({ targets: this.hearts, scale: { from: 1.35, to: 1 }, duration: 260, ease: 'Back.Out' })
  }

  /** 💔 One heart left: a see-through note that fades by itself. It never
   *  blocks taps or stops the game, and a soft red glow pulses at the edges. */
  private lastChance() {
    const { width, height } = view(this)
    if (!this.lastNote) {
      this.lastNote = this.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: '#ffffff', stroke: '#5c0a1e', strokeThickness: 4, backgroundColor: 'rgba(200,30,60,0.32)', padding: { x: 14, y: 8 }, align: 'center' })
        .setOrigin(0.5)
        .setDepth(19)
        .setAlpha(0)
      this.lastEdge = this.add.graphics().setDepth(18).setAlpha(0)
    }
    const note = this.lastNote
    const edge = this.lastEdge!
    note.setText(this.opts.labels.lastChance).setPosition(width / 2, Math.round(height * 0.7)).setWordWrapWidth(Math.min(width - 40, 520))
    edge.clear().lineStyle(16, 0xff2b4a, 1).strokeRect(0, 0, width, height)
    this.tweens.killTweensOf([note, edge])
    note.setAlpha(0).setScale(0.9)
    this.tweens.add({ targets: note, alpha: 1, scale: 1, duration: 220, ease: 'Back.Out' })
    this.tweens.add({ targets: note, alpha: 0, delay: 2300, duration: 700 })
    edge.setAlpha(0)
    this.tweens.add({ targets: edge, alpha: 0.35, yoyo: true, repeat: 1, duration: 380 })
  }

  /** Show the ⛩️ button while standing in an open Energy Gate and no box is open. */
  private updateDoorBtn() {
    if (!this.doorBtn) return
    const show = this.world.atDoor && !this.modal && !this.world.boss
    if (show && !this.doorBtn.visible) {
      const touch = !!this.stickBase
      this.doorBtn.setText(`⛩️ ${this.opts.labels.doorOpen}${touch ? '' : '  (E)'}`).setVisible(true)
      this.tweens.add({ targets: this.doorBtn, scale: { from: 0.6, to: 1 }, duration: 250, ease: 'Back.Out' })
    } else if (!show) this.doorBtn.setVisible(false)
  }

  /** 🧰 The gold "Tap to open" button: shows at the bottom while the hero
   *  stands at a chest and no popup is open. Nothing opens by itself. */
  private updateChestPill() {
    const show = this.world.nearChest !== null && !this.modal && !this.modalKind && !this.world.boss
    if (show && !this.chestPill) {
      const touch = !!this.stickBase
      const label = this.add
        .text(0, -2, `🧰  ${this.opts.labels.chestTapOpen}${touch ? '' : '  (E)'}`, { fontFamily: FONT, fontSize: '21px', fontStyle: 'bold', color: '#ffffff' })
        .setOrigin(0.5)
        .setShadow(0, 2, 'rgba(120,50,0,0.6)', 3, true, true)
      const pw = Math.round(label.width + 56)
      const ph = 48
      const face = this.add.image(0, 0, buttonTexture(this, pw, ph, 0xf59f00)).setScale(UI_SCALE).setOrigin(0.5, (ph / 2) / (ph + BUTTON_LIP))
      face.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.tapChest())
      this.chestPill = this.add.container(0, 0, [face, label]).setDepth(8).setVisible(false)
      for (let i = 0; i < 9; i++) this.chestDots.push(this.add.image(0, 0, chestDotTexture(this)).setScale(UI_SCALE).setDepth(7.9).setVisible(false))
      this.layout()
    }
    const pill = this.chestPill
    if (!pill) return
    if (show && !pill.visible) {
      this.tweens.killTweensOf(pill)
      pill.setVisible(true).setScale(0.5).setAlpha(0)
      this.tweens.add({ targets: pill, scale: 1, alpha: 1, duration: 260, ease: 'Back.Out' })
      // a gentle "press me" pulse
      this.tweens.add({ targets: pill, scale: { from: 1, to: 1.05 }, yoyo: true, repeat: -1, duration: 600, delay: 300, ease: 'Sine.InOut' })
    } else if (!show && pill.visible) {
      this.tweens.killTweensOf(pill)
      pill.setVisible(false)
      for (const d of this.chestDots) d.setVisible(false)
    }
  }

  /** The "Tap to open" button (or E / Enter): the chest opens. */
  tapChest() {
    if (this.modal || this.world.nearChest === null) return
    this.world.tapChest()
  }

  /** ⛩️ pressed (button, E or Enter) while in an open Energy Gate: the fill-in screen. */
  openDoor() {
    if (!this.world.atDoor || this.modal || this.world.boss) return
    this.open('fill')
  }

  // ---------- screens ----------
  private toggle(kind: Modal) {
    // 👹 in the boss arena: no map / world view, and nothing over a boss question
    if (this.world.boss && (kind === 'map' || kind === 'world' || this.modalKind === 'lock' || this.modalKind === 'bossLost')) {
      if (kind === 'map' || kind === 'world') this.say(`👹 ${this.opts.labels.bossBusy}`)
      return
    }
    if (this.modalKind === kind) this.close()
    else if (this.modalKind !== 'done' && this.modalKind !== 'race') this.open(kind)
  }

  close() {
    this.bossTimer?.remove()
    this.bossTimer = undefined
    if (this.modalKind === 'lock') this.world.cancelLock()
    if (this.modalKind === 'peek') this.world.leavePeek()
    this.mapPulse?.remove()
    this.mapPulse = undefined
    this.modal?.destroy()
    this.modal = null
    this.modalKind = null
    this.selected = null
    this.controls.locked = false
    this.updateDoorBtn()
    this.updateChestPill()
  }

  /** Builds (or rebuilds) a screen in the middle. */
  open(kind: Modal) {
    // another screen over the chest popup: the chest stays shut
    if (this.modalKind === 'peek' && kind !== 'peek') this.world.leavePeek()
    if (kind === 'world') return this.showWorld(false)
    this.mapPulse?.remove()
    this.mapPulse = undefined
    this.modal?.destroy()
    this.modalKind = kind
    this.doorBtn?.setVisible(false)
    this.modal = null
    this.updateChestPill()
    this.controls.locked = true
    this.controls.touchX = 0
    this.controls.touchJump = false
    if (kind === 'quest') return this.openQuest()
    if (kind === 'peek') {
      const chest = this.world.peek !== null ? this.world.chests[this.world.peek] : null
      if (chest && this.world.backpack.length < BAG_SIZE) return this.openPeekCard(chest.word)
    }
    const { width, height } = view(this)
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

    if (kind === 'fill') {
      title(`🏠 ${L.fillTitle}`)
      text(width / 2, L.fillHelp, fs - 4, '#c5c9d6').setOrigin(0.5, 0)
      y += fs + 2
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
        } else {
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
      {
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
      }
    } else if (kind === 'peek') {
      const chest = w.peek !== null ? w.chests[w.peek] : null
      if (!chest) {
        for (const o of items) o.destroy()
        this.modalKind = null
        this.controls.locked = false
        return
      }
      const word = chest.word
      const full = w.backpack.length >= BAG_SIZE
      // a message bubble would sit on top of the card
      this.tweens.killTweensOf(this.toast)
      this.toast.setAlpha(0)
      const m = this.meaning(word)
      // a bobbing chest and sparkles (the shiny card is drawn for every popup)
      bg.setFillStyle(0x2a1f55, 0.97)
      const icon = text(width / 2, '🧰', fs * 2.2).setOrigin(0.5, 0)
      this.tweens.add({ targets: icon, angle: { from: -6, to: 6 }, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.InOut' })
      y += fs * 2.2 + 8
      text(width / 2, L.chestInside, fs, '#ffd43b', true).setOrigin(0.5, 0)
      y += fs + 8
      const big = this.add
        .text(width / 2, y, word.jp, { fontFamily: FONT, fontSize: `${full ? fs * 2 : fs * 3}px`, fontStyle: 'bold', color: '#fff3bf', stroke: '#7048e8', strokeThickness: 6 })
        .setOrigin(0.5, 0)
      items.push(big)
      this.tweens.add({ targets: big, scale: { from: 0.4, to: 1 }, duration: 380, ease: 'Back.Out' })
      y += big.height + 4
      const sub = [word.kana !== word.jp ? word.kana : '', m].filter(Boolean).join('  ·  ')
      if (sub) {
        text(width / 2, sub, fs - 1, '#c5c9d6').setOrigin(0.5, 0)
        y += fs + 10
      }
      const button = (x: number, label: string, fill: string, color: string, onTap: () => void) => {
        const b = text(x, label, fs, color, true)
          .setOrigin(0.5, 0)
          .setBackgroundColor(fill)
          .setPadding(18, 10, 18, 10)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', onTap)
        return b
      }
      if (!full) {
        y += 6
        const take = button(width / 2 - 10, `🎒 ${L.putInBag}`, '#ffd43b', '#1b1b2f', () => this.takePeek())
        take.setOrigin(1, 0)
        button(width / 2 + 10, `✋ ${L.leaveIt}`, '#495057', '#ffffff', () => this.close()).setOrigin(0, 0)
        y += take.height + 14
      } else {
        // the bag is full: step 1 throw a word away, step 2 the new word goes in
        text(width / 2, `🎒 ${L.bagFullStep1.split('{n}').join(String(BAG_SIZE))}`, fs - 3, '#ffa8a8', true).setOrigin(0.5, 0).setWordWrapWidth(W - 40).setAlign('center')
        y += fs + 12
        const rowW = Math.min(W - 40, 460)
        w.backpack.forEach((bw, i) => {
          const row = this.add.rectangle(width / 2, y, rowW, fs + 18, 0xffffff, 0.08).setOrigin(0.5, 0)
          items.push(row)
          const bm = this.meaning(bw)
          text(width / 2 - rowW / 2 + 12, `${this.wordText(bw)}${bm ? '  ·  ' + bm : ''}`, fs - 2).setY(y + 8)
          const bin = text(width / 2 + rowW / 2 - 10, '🗑', fs - 2, '#ffffff', true)
            .setOrigin(1, 0)
            .setY(y + 4)
            .setBackgroundColor('#e03131')
            .setPadding(10, 4, 10, 4)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.takePeek(i))
          row.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.takePeek(i))
          void bin
          y += fs + 24
        })
        text(width / 2, L.bagFullStep2.replace('{w}', word.jp), fs - 4, '#c5c9d6').setOrigin(0.5, 0).setWordWrapWidth(W - 40).setAlign('center')
        y += fs + 12
        const leave = button(width / 2, `✋ ${L.leaveIt}`, '#495057', '#ffffff', () => this.close())
        y += leave.height + 14
      }
    } else if (kind === 'lock') {
      const q = w.lockQ
      if (!q) {
        for (const o of items) o.destroy()
        this.modalKind = null
        this.controls.locked = false
        return
      }
      title(q.boss ? `👶👹 ${L.bossQuiz}` : q.ice ? `❄️ ${L.iceTitle}` : q.door !== undefined ? `🚪 ${L.doorTitle}` : `🔒 ${L.lockTitle}`)
      bg.setFillStyle(q.ice ? 0x1c3a63 : q.boss ? 0x4a1630 : 0x2a1f55, 0.97)
      if (q.boss) {
        // ⏱ 5 seconds: a bar that runs down (orange, red at the end) + the seconds
        const bw = Math.min(W - 80, 420)
        const track = this.add.rectangle(width / 2, y, bw, 12, 0xffffff, 0.16).setOrigin(0.5, 0)
        const bar = this.add.rectangle(width / 2 - bw / 2, y, bw, 12, 0xf59f00).setOrigin(0, 0)
        const secs = text(width / 2 + bw / 2 + 10, String(BOSS.questionS), fs - 2, '#ffd43b', true).setOrigin(0, 0.3)
        items.push(track, bar)
        const t0 = this.time.now
        this.bossTimer = this.time.addEvent({
          delay: 50,
          loop: true,
          callback: () => {
            const left = Math.max(0, BOSS.questionS * 1000 - (this.time.now - t0))
            bar.width = (bw * left) / (BOSS.questionS * 1000)
            bar.setFillStyle(left < 1600 ? 0xe03131 : 0xf59f00)
            secs.setText(String(Math.ceil(left / 1000)))
            if (left <= 0) {
              this.bossTimer?.remove()
              this.bossTimer = undefined
              if (this.modalKind === 'lock' && this.world.lockQ === q) this.answerLock(-1)
            }
          },
        })
        y += 26
      }
      const big = text(width / 2, q.word.jp, fs * 3, '#ffffff', true).setOrigin(0.5, 0)
      big.setStroke(q.ice ? '#1971c2' : '#7048e8', 8).setShadow(0, 4, 'rgba(0,0,0,0.45)', 6, true, true)
      this.tweens.add({ targets: big, scale: { from: 0.5, to: 1 }, duration: 420, ease: 'Back.Out' })
      y += fs * 3 + 16
      text(width / 2, L.lockAsk, fs, '#d0d4f0').setOrigin(0.5, 0)
      y += fs + 18
      const bw = Math.min(220, (W - 60) / 3)
      const bh = Math.round(fs * 2.4)
      const tex = buttonTexture(this, bw, bh, q.ice ? 0x228be6 : 0x6741d9)
      q.choices.forEach((c, i) => {
        const bx = width / 2 + (i - 1) * (bw + 12)
        const b = this.add.image(bx, y, tex).setOrigin(0.5, 0).setScale(UI_SCALE).setInteractive({ useHandCursor: true })
        const label = this.add.text(bx, y + bh / 2, c, { fontFamily: FONT, fontSize: `${fs + 2}px`, color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setShadow(0, 2, 'rgba(0,0,0,0.35)', 2, true, true)
        // pressed: the button sinks onto its lip
        const sink = (d: number) => { b.y += d; label.y += d }
        b.on('pointerover', () => b.setTint(0xe6e0ff))
          .on('pointerout', () => b.clearTint())
          .on('pointerdown', () => {
            if (b.getData('down')) return
            b.setData('down', true)
            sink(3)
            this.time.delayedCall(90, () => { if (this.modalKind === 'lock' && this.world.lockQ === q) this.answerLock(i) })
          })
        items.push(b, label)
      })
      y += bh + BUTTON_LIP + 18
    } else if (kind === 'map') {
      y = this.buildMap(items, y, W, fs)
      const home = text(width / 2, L.warpHome, fs, '#1b1b2f', true)
        .setOrigin(0.5, 0)
        .setBackgroundColor('#ffd43b')
        .setPadding(16, 8, 16, 8)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          this.close()
          w.warpHome()
        })
      y += home.height + 12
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
    } else if (kind === 'race') {
      // the "You finished" message would cover the results
      this.tweens.killTweensOf(this.toast)
      this.toast.setAlpha(0)
      title(`🏁 ${L.raceResults}`)
      const st = this.raceState
      const rows = [...(st?.players ?? [])].sort((a, b) => (a.place ?? 9) - (b.place ?? 9))
      for (const p of rows) {
        const me = p.slot === st?.me
        const ice = st?.freeze ? `   ❄️${p.froze ?? 0} 🧊${p.frozen ?? 0}` : ''
        const t = text(width / 2, `${MEDAL[(p.place ?? 4) - 1] ?? '·'}  ${HERO_ICON[p.hero] ?? ''} ${p.name}   ${'●'.repeat(p.words)}${'○'.repeat(3 - p.words)}${ice}${p.left ? '  ↩' : ''}`, fs + 2, me ? '#ffd43b' : '#ffffff', me)
        t.setOrigin(0.5, 0)
        y += fs + 16
      }
      y += 6
      const ok = text(width / 2, `✔ ${L.raceOk}`, fs + 2, '#1b1b2f', true)
        .setOrigin(0.5, 0)
        .setBackgroundColor('#ffd43b')
        .setPadding(18, 10, 18, 10)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          this.close()
          this.world.endRace()
          this.onRace(null)
        })
      y += ok.height + 14
    } else if (kind === 'bossLost') {
      // 👹😋 eaten by the boss: try again, or go on without the crown
      title(`👹 ${L.bossLostTitle}`)
      bg.setFillStyle(0x4a1630, 0.97)
      text(width / 2, L.bossLostHelp, fs - 2, '#ffd8e4').setOrigin(0.5, 0).setWordWrapWidth(W - 40).setAlign('center')
      y += fs * 2 + 14
      const bw = Math.min(240, (W - 60) / 2)
      const bh = Math.round(fs * 2.4)
      const choices: [string, number, () => void][] = [
        [`🔁 ${L.bossTryAgain}`, 0xf59f00, () => this.bossChoice(true)],
        [`➡️ ${L.bossContinue}`, 0x6741d9, () => this.bossChoice(false)],
      ]
      choices.forEach(([label, base, onTap], i) => {
        const bx = width / 2 + (i - 0.5) * (bw + 14)
        const b = this.add.image(bx, y, buttonTexture(this, bw, bh, base)).setOrigin(0.5, 0).setScale(UI_SCALE).setInteractive({ useHandCursor: true })
        const lb = this.add.text(bx, y + bh / 2, label, { fontFamily: FONT, fontSize: `${fs}px`, color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setShadow(0, 2, 'rgba(0,0,0,0.35)', 2, true, true)
        b.on('pointerdown', () => {
          if (b.getData('down')) return
          b.setData('down', true)
          b.y += 3
          lb.y += 3
          this.time.delayedCall(90, onTap)
        })
        items.push(b, lb)
      })
      y += bh + BUTTON_LIP + 18
    } else {
      title(`🎉 ${L.roundDone}`)
      const crown = this.doneInfo.crown
      const stars = text(width / 2, '⭐'.repeat(this.doneInfo.stars) + '☆'.repeat(3 - this.doneInfo.stars) + (crown === undefined ? '' : crown ? ' 👑' : ' ♔'), fs + 18)
      stars.setOrigin(0.5, 0)
      this.tweens.add({ targets: stars, scale: { from: 0.3, to: 1 }, duration: 500, ease: 'Back.Out' })
      y += fs + 30
      if (crown !== undefined) {
        text(width / 2, crown ? `👑 ${L.bossCrown}` : L.bossNoCrown, fs - 2, crown ? '#ffd43b' : '#c5c9d6', crown).setOrigin(0.5, 0).setWordWrapWidth(W - 40).setAlign('center')
        y += fs + 12
      }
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
    if (kind !== 'done' && kind !== 'race' && kind !== 'bossLost' && !(kind === 'lock' && w.lockQ?.boss)) {
      const x = this.add
        .text(width / 2 + W / 2 - 10, 10, '✕', { fontFamily: FONT, fontSize: `${fs + 6}px`, color: '#ffffff', fontStyle: 'bold' })
        .setOrigin(1, 0)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.close())
      items.push(x)
    }
    bg.setSize(W, y + 6)
    // the shiny card (Art Bible §8) drawn behind everything; `bg` stays as
    // the card's size and colour but is not drawn itself
    const card = this.add.image(width / 2 - W / 2 - CARD_PAD, -CARD_PAD, cardTexture(this, W, y + 6, bg.fillColor)).setOrigin(0).setScale(UI_SCALE)
    bg.setVisible(false)
    items.splice(items.indexOf(bg), 0, card)
    const top = Math.max(6, (height - (y + 6)) / 2)
    for (const o of items) if (o !== shade) (o as unknown as Phaser.GameObjects.Components.Transform).y += top
    this.modal = this.add.container(0, 0, items).setDepth(10)
    if (kind === 'peek' || kind === 'lock') {
      // pop in from the middle; gold sparkles around the card
      const card = items.filter((o) => o !== shade)
      for (const o of card) {
        const t = o as unknown as Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Alpha
        const oy = t.y
        t.y = oy + 24
        t.setAlpha?.(0)
        this.tweens.add({ targets: o, y: oy, alpha: 1, duration: 260, ease: 'Back.Out' })
      }
      if (this.textures.exists('spark')) {
        const sp = this.add.particles(width / 2, top + 40, 'spark', { speed: { min: 60, max: 200 }, lifespan: 700, scale: { start: 1, end: 0 }, tint: [0xffd43b, 0xffffff, 0xb197fc], emitting: false })
        this.modal.add(sp)
        sp.explode(26)
      }
    }
  }

  /** 🧰 What is inside the chest, as a small card at the bottom of the screen
   *  (the world above stays in view): the word, its reading and meaning,
   *  "Put in bag" and "Leave it". (A full bag uses the bigger popup.) */
  private openPeekCard(word: GameWord) {
    const { width, height } = view(this)
    const L = this.opts.labels
    const fs = height < 500 ? 17 : 21
    const W = Math.min(460, width - 24)
    const pad = 18
    const left = width / 2 - W / 2
    // a message bubble would sit on top of the card
    this.tweens.killTweensOf(this.toast)
    this.toast.setAlpha(0)
    const m = this.meaning(word)
    const sub = [word.kana !== word.jp ? word.kana : '', m].filter(Boolean).join('  ·  ')
    const found = this.add.text(0, 0, `✨ ${L.chestFound}`, { fontFamily: FONT, fontSize: `${fs - 5}px`, fontStyle: 'bold', color: '#ffd43b' }).setOrigin(1, 0)
    const big = this.add.text(0, 0, word.jp, { fontFamily: FONT, fontSize: `${fs * 2}px`, fontStyle: 'bold', color: '#ffffff', stroke: '#7048e8', strokeThickness: 5 }).setOrigin(0, 0.5)
    if (big.width > W * 0.5) big.setFontSize(Math.max(fs, Math.floor((fs * 2 * W * 0.5) / big.width)))
    const subT = this.add
      .text(0, 0, sub, { fontFamily: FONT, fontSize: `${fs - 2}px`, fontStyle: 'bold', color: '#e6e1ff', wordWrap: { width: Math.max(80, W - pad * 2 - big.width - 14) } })
      .setOrigin(0, 0.5)
    const rowH = Math.max(big.height, subT.height)
    const bh = Math.round(fs * 2.1)
    const bw = (W - pad * 2 - 12) / 2
    const H = Math.round(12 + found.height + 2 + rowH + 10 + bh + BUTTON_LIP + 14)
    const top = height - H - 12
    const card = this.add.image(left - CARD_PAD, top - CARD_PAD, cardTexture(this, W, H, 0x2f2470)).setOrigin(0).setScale(UI_SCALE)
    found.setPosition(left + W - pad, top + 10)
    const rowY = top + 12 + found.height + 2 + rowH / 2
    big.setPosition(left + pad, rowY)
    subT.setPosition(left + pad + big.width + 14, rowY)
    const items: Phaser.GameObjects.GameObject[] = [card, found, big, subT]
    const by = rowY + rowH / 2 + 10
    const button = (x: number, label: string, base: number, color: string, onTap: () => void) => {
      const b = this.add.image(x, by, buttonTexture(this, bw, bh, base)).setOrigin(0).setScale(UI_SCALE).setInteractive({ useHandCursor: true })
      const t = this.add.text(x + bw / 2, by + bh / 2, label, { fontFamily: FONT, fontSize: `${fs}px`, fontStyle: 'bold', color }).setOrigin(0.5)
      if (t.width > bw - 12) t.setFontSize(Math.floor((fs * (bw - 12)) / t.width))
      // pressed: the button sinks onto its lip
      b.on('pointerdown', () => {
        if (b.getData('down')) return
        b.setData('down', true)
        b.y += 3
        t.y += 3
        this.time.delayedCall(90, () => this.modalKind === 'peek' && onTap())
      })
      items.push(b, t)
    }
    button(left + pad, `🎒 ${L.putInBag}`, 0xf59f00, '#2b1600', () => this.takePeek())
    button(left + pad + bw + 12, `✋ ${L.leaveIt}`, 0x495057, '#ffffff', () => this.close())
    this.modal = this.add.container(0, 0, items).setDepth(10)
    // slides up from the bottom; the word pops in
    this.modal.y = H + 30
    this.tweens.add({ targets: this.modal, y: 0, duration: 320, ease: 'Back.Out' })
    this.tweens.add({ targets: big, scale: { from: 0.4, to: 1 }, duration: 380, delay: 140, ease: 'Back.Out' })
  }

  /** 📜 The quest card: 3 big steps that light up in turn (open chests →
   *  collect the words → bring them to a gate), the sentences with a
   *  glowing blank each, how many words are found, and a Start button.
   *  All art is painted once (ui-art); only tweens move it. */
  private openQuest() {
    const { width, height } = view(this)
    const L = this.opts.labels
    const w = this.world
    const sentences = w.round.sentences
    const n = sentences.length
    const inBag = (i: number) => w.backpack.some((b) => b.jp === sentences[i].answer.jp)
    const found = sentences.filter((_, i) => w.filled[i] || inBag(i)).length
    const W = Math.min(820, width - 16)
    const left = width / 2 - W / 2
    const meaningOf = (i: number) => (this.opts.lang === 'ne' ? sentences[i].ne : this.opts.lang === 'en' ? sentences[i].en : '')
    const shade = this.add.rectangle(0, 0, width, height, 0x0a0820, 0.5).setOrigin(0).setInteractive()

    // lay everything out at font size `fs`; smaller fonts if it would not fit
    const build = (fs: number) => {
      const items: Phaser.GameObjects.GameObject[] = []
      const tx = (x: number, y: number, t: string, size: number, color: string, bold = true) => {
        const o = this.add.text(x, y, t, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' })
        items.push(o)
        return o
      }
      let y = 12
      const title = tx(width / 2, y, `📜 ${L.quest} — ${L.round.replace('{n}', String(w.round.number))}`, fs + 3, '#ffd43b').setOrigin(0.5, 0).setStroke('#2b1d6b', 4)
      y += title.height + 6
      // ① ② ③ steps
      const R = fs < 19 ? 25 : 31
      const gap = Math.min(220, (W - 40) / 3)
      const stepY = y + R + 2
      const steps = [
        ['🧰', `1  ${L.questStep1}`],
        ['🎒', `2  ${L.questStep2.replace('{n}', String(n))}`],
        ['⛩️', `3  ${L.questStep3}`],
      ]
      const discs: Phaser.GameObjects.Image[] = []
      const icons: Phaser.GameObjects.Text[] = []
      const labels: Phaser.GameObjects.Text[] = []
      const arrows: Phaser.GameObjects.GameObject[] = []
      steps.forEach(([e, l], i) => {
        const sx = width / 2 + (i - 1) * gap
        if (i < 2) {
          const g = this.add.graphics()
          g.fillStyle(0xffd43b, 0.75)
          const a = sx + R + 10, b = sx + gap - R - 16
          for (let d = a; d < b; d += 13) g.fillRoundedRect(d, stepY - 1.5, Math.min(7, b - d), 3, 1.5)
          g.fillTriangle(b + 2, stepY - 6, b + 2, stepY + 6, b + 11, stepY)
          items.push(g)
          arrows.push(g)
          // a little light runs along the arrow
          if (this.textures.exists('spark')) {
            const dot = this.add.image(a, stepY, 'spark').setScale(1.4).setTint(0xfff3bf).setBlendMode(Phaser.BlendModes.ADD)
            items.push(dot)
            arrows.push(dot)
            dot.setData('run', [a, b])
          }
        }
        const disc = this.add.image(sx, stepY, questStepTexture(this, R, false)).setScale(UI_SCALE)
        const icon = tx(sx, stepY, e, Math.round(R * 1.05), '#ffffff', false).setOrigin(0.5)
        const label = tx(sx, stepY + R + 6, l, fs - 3, '#d0bfff').setOrigin(0.5, 0)
        if (label.width > gap - 6) label.setFontSize(Math.max(10, Math.floor(((fs - 3) * (gap - 6)) / label.width)))
        items.splice(items.indexOf(icon), 0, disc)
        discs.push(disc)
        icons.push(icon)
        labels.push(label)
      })
      y = stepY + R + 6 + labels[0].height + 10
      // the sentences, one soft row each
      const rowW = W - 40
      const pillW = Math.max(84, fs * 4.6)
      const pillH = fs + 12
      const pills: Phaser.GameObjects.GameObject[] = []
      const rows: Phaser.GameObjects.GameObject[][] = []
      sentences.forEach((s, i) => {
        const row: Phaser.GameObjects.GameObject[] = []
        const [before, after] = splitBlank(s)
        const done = w.filled[i]
        const bag = !done && inBag(i)
        const word = done ? this.wordText(s.answer) : ''
        let size = fs
        const x0 = left + 20 + 44
        const room = rowW - 58
        const m = meaningOf(i)
        // sentence parts
        const mk = (t: string, sz: number) => tx(0, 0, t, sz, '#ffffff')
        let a = mk(before, size), b = mk(after, size)
        let pw = pillW
        if (done) {
          const probe = this.add.text(0, 0, word, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold' })
          pw = Math.max(pillW, probe.width + 24)
          probe.destroy()
        }
        while (a.width + b.width + pw + 12 > room && size > 12) {
          size -= 1
          a.setFontSize(size)
          b.setFontSize(size)
          if (!done) pw = Math.max(70, size * 4.6)
        }
        const mt = m ? tx(0, 0, m, Math.max(11, fs - 5), '#b8b0e0', false) : null
        const one = !mt || a.width + b.width + pw + 12 + mt.width + 18 <= room
        const h1 = Math.max(pillH, a.height) + 10
        const rh = one ? h1 : h1 + (mt ? mt.height + 2 : 0)
        const rowImg = this.add.image(left + 20, y, questRowTexture(this, rowW, rh)).setOrigin(0).setScale(UI_SCALE)
        items.splice(items.indexOf(a), 0, rowImg)
        row.push(rowImg)
        const cy = y + h1 / 2
        const badge = this.add.graphics()
        badge.fillStyle(0xffd43b, 1).fillCircle(left + 20 + 22, cy, 12)
        items.push(badge)
        const num = tx(left + 20 + 22, cy + 1, String(i + 1), 14, '#2b1d6b').setOrigin(0.5)
        row.push(badge, num)
        a.setPosition(x0, cy).setOrigin(0, 0.5)
        const px = x0 + a.width + (before ? 6 : 0)
        const pill = this.add.image(px + pw / 2, cy, questPillTexture(this, pw, pillH, done ? 'done' : bag ? 'bag' : 'empty')).setScale(UI_SCALE)
        items.push(pill)
        const inside = tx(px + pw / 2, cy + 1, done ? word : bag ? '🎒' : '?', done ? size : fs, done ? '#ffffff' : bag ? '#a5d8ff' : '#ffd43b').setOrigin(0.5)
        if (done) inside.setStroke('#1b5e20', 3)
        b.setPosition(px + pw + 6, cy).setOrigin(0, 0.5)
        row.push(a, pill, inside, b)
        if (!done) pills.push(pill, inside)
        if (mt) {
          if (one) mt.setPosition(left + 20 + rowW - 16, cy).setOrigin(1, 0.5)
          else mt.setPosition(x0, y + h1 - 4).setOrigin(0, 0)
          row.push(mt)
        }
        rows.push(row)
        y += rh + 8
      })
      // words found + Start
      y += 6
      const bh = fs < 19 ? 42 : 50
      const goText = this.add.text(0, 0, L.questGo, { fontFamily: FONT, fontSize: `${fs + 2}px`, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setStroke('#a33c00', 3)
      const bw = Math.max(150, goText.width + 60)
      const goImg = this.add.image(0, 0, buttonTexture(this, bw, bh, 0xf76707)).setScale(UI_SCALE).setOrigin(0.5, 0.5 * (bh / (bh + BUTTON_LIP)))
      const go = this.add.container(left + W - 20 - bw / 2, y + bh / 2, [goImg, goText]).setSize(bw, bh).setInteractive({ useHandCursor: true })
      go.on('pointerdown', () => this.close())
      items.push(go)
      const fy = y + bh / 2
      const fl = tx(left + 28, fy, L.questFound, fs - 3, '#d0bfff').setOrigin(0, 0.5)
      const barX = fl.x + fl.width + 12
      const barW = Math.max(60, Math.min(220, left + W - 40 - bw - 70 - barX))
      const track = this.add.image(barX, fy, questBarTexture(this, barW, 14, false)).setOrigin(0, 0.5).setScale(UI_SCALE)
      items.push(track)
      let fill: Phaser.GameObjects.Image | null = null
      if (found) {
        fill = this.add.image(barX, fy, questBarTexture(this, (barW * found) / n, 14, true)).setOrigin(0, 0.5).setScale(UI_SCALE)
        items.push(fill)
      }
      const fc = tx(barX + barW + 10, fy, `${found} / ${n}`, fs - 2, '#ffd43b').setOrigin(0, 0.5)
      y += bh + 14
      return { items, y, discs, icons, labels, arrows, rows, pills, go, bottom: [fl, track, fill, fc].filter(Boolean) as Phaser.GameObjects.GameObject[], R }
    }
    let fs = height < 500 ? 17 : 21
    let L2 = build(fs)
    while (L2.y > height - 8 && fs > 13) {
      for (const o of L2.items) o.destroy()
      fs -= 1
      L2 = build(fs)
    }
    const { items, y, discs, icons, labels, arrows, rows, pills, go, bottom, R } = L2
    const card = this.add.image(left - CARD_PAD, -CARD_PAD, cardTexture(this, W, y, 0x2f2470)).setOrigin(0).setScale(UI_SCALE)
    const close = this.add
      .text(left + W - 12, 10, '✕', { fontFamily: FONT, fontSize: `${fs + 6}px`, color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.close())
    const all = [card, ...items, close]
    const top = Math.max(4, (height - y) / 2)
    for (const o of all) (o as unknown as Phaser.GameObjects.Components.Transform).y += top
    this.modal = this.add.container(0, 0, [shade, ...all]).setDepth(10)

    // ---- animation (eased tweens only, Art Bible §6) ----
    const anim: Phaser.GameObjects.GameObject[] = [...all]
    const pop = (o: Phaser.GameObjects.GameObject, delay: number, dx = 0, dy = 16) => {
      const t = o as unknown as Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Alpha
      const ox = t.x, oy = t.y
      t.x = ox + dx
      t.y = oy + dy
      t.setAlpha(0)
      this.tweens.add({ targets: o, x: ox, y: oy, alpha: 1, delay, duration: 300, ease: 'Back.Out' })
    }
    pop(card, 0, 0, 24)
    pop(close, 0, 0, 24)
    pop(items[0], 60, 0, 24)
    discs.forEach((d, i) => {
      for (const o of [d, icons[i], labels[i]]) pop(o, 160 + i * 130, 0, 12)
      d.setScale(0)
      this.tweens.add({ targets: d, scale: UI_SCALE, delay: 160 + i * 130, duration: 380, ease: 'Back.Out' })
    })
    for (const a of arrows) pop(a, 520, 0, 0)
    rows.forEach((row, i) => row.forEach((o) => pop(o, 600 + i * 120, 30, 0)))
    for (const o of bottom) pop(o, 900, 0, 10)
    pop(go, 900, 0, 10)
    // a light runs along each arrow
    for (const a of arrows) {
      const run = a.getData?.('run') as number[] | undefined
      if (!run) continue
      this.tweens.add({ targets: a, x: { from: run[0], to: run[1] }, delay: 700, duration: 900, repeat: -1, ease: 'Sine.InOut' })
    }
    // the blanks breathe; Start pulses
    for (let i = 0; i < pills.length; i += 2) {
      const p = pills[i] as Phaser.GameObjects.Image
      const q = pills[i + 1] as Phaser.GameObjects.Text
      this.tweens.add({ targets: p, scaleX: UI_SCALE * 1.06, scaleY: UI_SCALE * 1.1, delay: 1000 + i * 80, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
      this.tweens.add({ targets: q, y: q.y - 3, delay: 1000 + i * 80, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
    }
    this.tweens.add({ targets: go, scale: 1.05, delay: 1300, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
    // the steps light up one after another
    let on = -1
    const light = () => {
      if (on >= 0) {
        discs[on].setTexture(questStepTexture(this, R, false))
        labels[on].setColor('#d0bfff')
      }
      on = (on + 1) % discs.length
      discs[on].setTexture(questStepTexture(this, R, true))
      labels[on].setColor('#ffe066')
      const ic = icons[on]
      const iy = ic.y
      this.tweens.add({ targets: ic, y: iy - 6, scale: 1.15, duration: 220, yoyo: true, ease: 'Sine.Out', onComplete: () => ic.setY(iy) })
    }
    let ev: Phaser.Time.TimerEvent | null = null
    const first = this.time.delayedCall(560, () => {
      light()
      ev = this.time.addEvent({ delay: 950, loop: true, callback: light })
    })
    this.modal.once('destroy', () => {
      first.remove()
      ev?.remove()
      this.tweens.killTweensOf(anim)
    })
  }

  /** Chest popup: put the word in the bag (throwing away bag word `drop` first if the bag is full). */
  takePeek(drop?: number) {
    this.modal?.destroy()
    this.modal = null
    this.modalKind = null
    this.controls.locked = false
    this.world.takePeek(drop)
    this.updateDoorBtn()
  }

  /** 🌏 The whole world on one screen, drawn once from the tile data at
   *  1 pixel per tile (700 × 160): light enough for any phone. With `intro`
   *  it shows for a moment at the start, then zooms into the hero and fades. */
  showWorld(intro: boolean) {
    this.mapPulse?.remove()
    this.modal?.destroy()
    this.modalKind = 'world'
    this.controls.locked = true
    this.controls.touchX = 0
    this.controls.touchJump = false
    const { width, height } = view(this)
    const w = this.world
    const L = this.opts.labels
    if (!this.textures.exists('worldmap')) this.paintWorld()
    const fs = height < 500 ? 16 : 20
    const top = fs + 64
    const k = Math.min((width - 24) / WORLD_COLS, (height - top - fs - 34) / WORLD_ROWS)
    const mw = WORLD_COLS * k
    const mh = WORLD_ROWS * k
    const mx = (width - mw) / 2
    const my = top + (height - top - fs - 34 - mh) / 2
    const items: Phaser.GameObjects.GameObject[] = []
    const shade = this.add.rectangle(0, 0, width, height, 0x0b0b18, 1).setOrigin(0).setInteractive()
    items.push(shade)
    const map: Phaser.GameObjects.GameObject[] = [this.add.image(mx, my, 'worldmap').setOrigin(0).setScale(k)]
    map.push(this.add.rectangle(mx, my, mw, mh).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.8))
    const sx = (x: number) => mx + (x / TILE) * k
    const sy = (y: number) => my + (y / TILE) * k
    const ms = Math.max(5, k * 2.2)
    for (const c of w.chests) if (!c.opened) map.push(this.add.rectangle(sx(c.x), sy(c.y) - ms / 2, ms * 1.3, ms, 0xf0a830).setStrokeStyle(1, 0x5a3416))
    for (const o of w.onis) if (!o.dead) map.push(this.add.text(sx(o.img.x), sy(o.img.y), '👹', { fontSize: `${Math.round(ms * 1.8)}px` }).setOrigin(0.5))
    for (const g of w.gates) map.push(this.gateMark(sx(g.spot.x), sy(g.spot.y) - ms * 1.2, ms * 1.4, g))
    const hx = sx(w.player.x)
    const hy = sy(w.player.y)
    const ring = this.add.circle(hx, hy, ms * 1.6, 0xff3b3b, 0.35)
    map.push(ring, this.add.circle(hx, hy, ms * 0.8, 0xff3b3b).setStrokeStyle(2, 0xffffff))
    this.mapPulse = this.tweens.add({ targets: ring, scale: { from: 0.6, to: 1.8 }, alpha: { from: 0.8, to: 0 }, duration: 900, repeat: -1 })
    const tag = this.add
      .text(hx, hy - ms * 2, `▼ ${L.youAreHere}`, { fontFamily: FONT, fontSize: `${fs - 4}px`, color: '#ffffff', fontStyle: 'bold', backgroundColor: 'rgba(220,40,40,0.92)', padding: { x: 6, y: 2 } })
      .setOrigin(0.5, 1)
    tag.x = Math.max(tag.width / 2 + 4, Math.min(width - tag.width / 2 - 4, hx))
    map.push(tag)
    const layer = this.add.container(0, 0, map)
    items.push(layer)
    // the title sits just above the map (the page's logo is at the very top)
    items.push(this.add.text(mx + 4, my - 8, `🌏 ${L.worldView}`, { fontFamily: FONT, fontSize: `${fs + 3}px`, color: '#ffd43b', fontStyle: 'bold' }).setOrigin(0, 1))
    const hint = this.add.text(width / 2, height - 14, L.worldTap, { fontFamily: FONT, fontSize: `${fs - 3}px`, color: '#c5c9d6' }).setOrigin(0.5, 1)
    items.push(hint)
    const box = (this.modal = this.add.container(0, 0, items).setDepth(10))
    let done = false
    const finish = () => {
      if (done || this.modal !== box) return
      done = true
      this.close()
    }
    shade.on('pointerdown', () => {
      if (!intro) return finish()
      zoomIn(250)
    })
    // the zoom: grow the picture around the hero until it is about the size
    // of the real view, while it fades away and the game shows through
    const zoomIn = (ms = 900) => {
      if (done || this.modal !== box) return
      done = true
      this.tweens.killTweensOf(layer)
      const cam = w.cameras.main
      const z = Math.min(14, (TILE * cam.zoom) / dprOf(this) / k / 3)
      // aim at where the hero really is on screen (near the edges of the
      // world the camera stops, so that is not always the middle)
      const tx = ((w.player.x - cam.worldView.x) * cam.zoom) / dprOf(this)
      const ty = ((w.player.y - cam.worldView.y) * cam.zoom) / dprOf(this)
      tag.setVisible(false)
      this.tweens.add({ targets: layer, scale: z, x: tx - hx * z, y: ty - hy * z, duration: ms, ease: 'Cubic.In' })
      this.tweens.add({
        targets: box,
        alpha: 0,
        delay: ms * 0.45,
        duration: ms * 0.55,
        onComplete: () => {
          if (this.modal !== box) return
          this.close()
          // then the round's quest, as before the zoom was added
          // (💾 back from a saved game: "Resumed…" instead, then play on)
          if (intro && !w.race && w.resumed) this.resumedNote()
          else if (intro && !w.race) this.open('quest')
        },
      })
    }
    if (intro) {
      w.cameras.main.centerOn(w.player.x, w.player.y)
      hint.setVisible(false)
      this.time.delayedCall(1600, () => zoomIn())
    }
  }

  /** Paints the whole world, 1 pixel per tile, into the 'worldmap' texture. */
  private paintWorld() {
    const data = this.world.world
    const tex = this.textures.createCanvas('worldmap', WORLD_COLS, WORLD_ROWS)!
    const ctx = tex.getContext()
    const img = ctx.createImageData(WORLD_COLS, WORLD_ROWS)
    const px = img.data
    const put = (c: number, r: number, n: number, a = 255) => {
      if (c < 0 || r < 0 || c >= WORLD_COLS || r >= WORLD_ROWS) return
      const i = (r * WORLD_COLS + c) * 4
      px[i] = (n >> 16) & 255
      px[i + 1] = (n >> 8) & 255
      px[i + 2] = n & 255
      px[i + 3] = a
    }
    for (let r = 0; r < WORLD_ROWS; r++)
      for (let c = 0; c < WORLD_COLS; c++) {
        const t = data.tiles[r]?.[c] ?? -1
        const b = data.back[r]?.[c] ?? -1
        put(c, r, t >= 0 ? (MAP_COL[t] ?? 0x777777) : b >= 0 ? (b === T.BRICK_WALL ? 0x5a3f3a : 0x3b3440) : r > data.surface[c] ? 0x241f2a : zoneAt(c, r).sky)
      }
    const fill = (c0: number, r0: number, cs: number, rs: number, n: number) => {
      for (let r = r0; r < r0 + rs; r++) for (let c = c0; c < c0 + cs; c++) put(c, r, n)
    }
    for (const wt of data.water) fill(wt.col, wt.row, wt.cols, wt.rows, 0x409cff)
    for (const l of data.lava) fill(l.col, l.row, l.cols, l.rows, 0xff6a1a)
    for (const f of data.waterfalls) fill(f.col, f.topRow, 1, f.bottomRow - f.topRow, 0xa5d8ff)
    ctx.putImageData(img, 0, 0)
    tex.refresh()
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST)
  }

  /** ⛩️ a gate on a map: a gem in the gate's colour (faded while guarded) */
  private gateMark(x: number, y: number, size: number, g: Gate) {
    return this.add
      .rectangle(x, y, size, size, GATE_COLORS[g.spot.key].tint)
      .setAngle(45)
      .setStrokeStyle(2, 0xffffff)
      .setAlpha(g.open ? 1 : 0.55)
  }

  /** 🗺️ The mini map: the area around the player drawn tile by tile, with
   *  "You are here", unopened chests, the Energy Gates and a whole-world strip. */
  private buildMap(items: Phaser.GameObjects.GameObject[], y: number, W: number, fs: number) {
    const { width, height } = view(this)
    const w = this.world
    const data = w.world
    const L = this.opts.labels
    const pc = Math.floor(w.player.x / TILE)
    const pr = Math.floor(w.player.y / TILE)
    const zone = zoneAt(pc, pr)
    const under = zone.key !== 'sky' && zone.key !== 'treasure' && pr > data.surface[Math.max(0, Math.min(WORLD_COLS - 1, pc))] + 2
    const name = under ? L.underground : L[`zone_${zone.key}`]
    items.push(this.add.text(width / 2, y, `🗺️ ${L.map} — ${name}`, { fontFamily: FONT, fontSize: `${fs + 3}px`, color: '#ffd43b', fontStyle: 'bold' }).setOrigin(0.5, 0))
    y += fs + 16
    // size: about 160 columns wide, as many rows as fit
    const mw = W - 32
    const p = Math.max(2, Math.min(6, Math.floor(mw / 150)))
    const cols = Math.min(WORLD_COLS, Math.floor(mw / p))
    const maxH = Math.max(90, Math.min(height - y - 110, 380))
    const rows = Math.min(WORLD_ROWS, Math.floor(maxH / p))
    const c0 = Math.max(0, Math.min(WORLD_COLS - cols, pc - Math.floor(cols / 2)))
    const r0 = Math.max(0, Math.min(WORLD_ROWS - rows, pr - Math.floor(rows / 2)))
    const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
    const COL = MAP_COL
    if (this.textures.exists('minimap')) this.textures.remove('minimap')
    const tex = this.textures.createCanvas('minimap', cols * p, rows * p)!
    const ctx = tex.getContext()
    for (let c = 0; c < cols; c++) {
      const col = c0 + c
      for (let r = 0; r < rows; r++) {
        const row = r0 + r
        const sky = hex(zoneAt(col, row).sky)
        const t = data.tiles[row]?.[col] ?? -1
        const b = data.back[row]?.[col] ?? -1
        ctx.fillStyle = t >= 0 ? hex(COL[t] ?? 0x777777) : b >= 0 ? (b === T.BRICK_WALL ? '#5a3f3a' : '#3b3440') : row > data.surface[col] ? '#241f2a' : sky
        ctx.fillRect(c * p, r * p, p, p)
      }
    }
    ctx.fillStyle = 'rgba(64,156,255,0.85)'
    for (const wt of data.water) ctx.fillRect((wt.col - c0) * p, (wt.row - r0) * p, wt.cols * p, wt.rows * p)
    ctx.fillStyle = '#ff6a1a'
    for (const l of data.lava) ctx.fillRect((l.col - c0) * p, (l.row - r0) * p, l.cols * p, l.rows * p)
    ctx.fillStyle = 'rgba(165,216,255,0.9)'
    for (const f of data.waterfalls) ctx.fillRect((f.col - c0) * p, (f.topRow - r0) * p, p, (f.bottomRow - f.topRow) * p)
    tex.refresh()
    const mx = width / 2 - (cols * p) / 2
    const my = y
    items.push(this.add.image(mx, my, 'minimap').setOrigin(0))
    items.push(this.add.rectangle(mx, my, cols * p, rows * p).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.8))
    const inView = (x: number, yy: number) => x >= c0 * TILE && x < (c0 + cols) * TILE && yy >= r0 * TILE && yy < (r0 + rows) * TILE
    const sx = (x: number) => mx + (x / TILE - c0) * p
    const sy = (yy: number) => my + (yy / TILE - r0) * p
    const ms = Math.max(9, p * 2.4)
    // unopened chests (never shows which word is inside)
    for (const c of w.chests) {
      if (c.opened || !inView(c.x, c.y)) continue
      items.push(this.add.rectangle(sx(c.x), sy(c.y) - ms / 2, ms * 1.3, ms, 0xf0a830).setStrokeStyle(2, 0x5a3416))
    }
    for (const g of w.gates) if (inView(g.spot.x, g.spot.y - 1)) items.push(this.gateMark(sx(g.spot.x), sy(g.spot.y) - ms, ms * 1.2, g))
    // you are here
    const px = sx(w.player.x)
    const py = sy(w.player.y)
    const ring = this.add.circle(px, py, ms * 1.1, 0xff3b3b, 0.35)
    const dot = this.add.circle(px, py, ms * 0.55, 0xff3b3b).setStrokeStyle(2, 0xffffff)
    items.push(ring, dot)
    this.mapPulse = this.tweens.add({ targets: ring, scale: { from: 0.6, to: 1.6 }, alpha: { from: 0.8, to: 0 }, duration: 900, repeat: -1 })
    const tag = this.add
      .text(px, py - ms * 1.3, `▼ ${L.youAreHere}`, { fontFamily: FONT, fontSize: `${fs - 4}px`, color: '#ffffff', fontStyle: 'bold', backgroundColor: 'rgba(220,40,40,0.92)', padding: { x: 6, y: 2 } })
      .setOrigin(0.5, 1)
    tag.x = Math.max(mx + tag.width / 2 + 2, Math.min(mx + cols * p - tag.width / 2 - 2, px))
    if (tag.y - tag.height < my) tag.setOrigin(0.5, 0).setText(`▲ ${L.youAreHere}`).setY(py + ms * 1.3)
    items.push(tag)
    y += rows * p + 14
    // whole world strip: the 10 areas, a marker where you are
    const sw = cols * p
    const sh = fs < 20 ? 14 : 18
    for (const z of data.zones as { key: string; from: number; to: number; sky: number; rows?: unknown }[]) {
      if (z.rows) continue // sky islands / treasure valley are above / below the strip
      const zx = mx + (z.from / WORLD_COLS) * sw
      const zw = ((z.to - z.from) / WORLD_COLS) * sw
      const cur = z.key === zoneAt(pc).key
      items.push(this.add.rectangle(zx, y, zw, sh, z.sky, cur ? 1 : 0.55).setOrigin(0).setStrokeStyle(cur ? 3 : 1, cur ? 0xffd43b : 0x1b1b2f))
    }
    const vx = mx + (c0 / WORLD_COLS) * sw
    items.push(this.add.rectangle(vx, y - 2, Math.max(3, (cols / WORLD_COLS) * sw), sh + 4).setOrigin(0).setStrokeStyle(2, 0xffffff))
    items.push(this.add.triangle(mx + (w.player.x / (WORLD_COLS * TILE)) * sw, y + sh + 2, 0, 10, 7, 0, 14, 10, 0xff3b3b).setOrigin(0.5, 0))
    y += sh + 22
    return y
  }

  // actions (also used by tests)
  /** Pick a reading on the lock screen. */
  answerLock(i: number) {
    this.bossTimer?.remove()
    this.bossTimer = undefined
    const ice = !!this.world.lockQ?.ice
    const boss = !!this.world.lockQ?.boss
    const was = this.modal
    const ok = this.world.answerLock(i)
    // a right answer on a locked chest opens its "what's inside" popup straight away
    if (this.modal === was) {
      this.modal?.destroy()
      this.modal = null
      this.modalKind = null
      this.controls.locked = false
    }
    if (boss) this.say(ok ? `✨ ${this.opts.labels.bossRight}` : `💢 ${this.opts.labels.bossWrong}`)
    else if (ice) this.say(ok ? `❄️ ${this.opts.labels.iceFree}` : `❄️ ${this.opts.labels.iceWrong}`)
    else if (!ok) this.say(`🔒 ${this.opts.labels.lockWrong}`)
  }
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

  /** 👹 after being eaten: Try again (same boss) or Continue (no crown) */
  bossChoice(again: boolean) {
    if (this.modalKind !== 'bossLost') return
    this.close()
    const b = this.world.boss
    if (!b) return
    if (again) b.retry()
    else b.giveUp()
  }

  /** a big centred line for a moment (the banner) */
  private showBanner(text: string) {
    this.tweens.killTweensOf(this.banner)
    this.banner.setText(text).setAlpha(0).setScale(0.6)
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 300, ease: 'Back.Out' })
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 2200, duration: 500 })
  }

  /** 👹 the boss bar: name + a heart bar that slides down when hit */
  private showBoss(b: { n: number; hp: number; max: number; color: number; intro?: boolean }) {
    const L = this.opts.labels as Record<string, string>
    const name = L[`boss_${b.n}`] ?? ''
    if (!this.bossBar) {
      const W = 270
      const H = 52
      const card = this.add.image(-W / 2 - CARD_PAD, -CARD_PAD, cardTexture(this, W, H, 0x1b1530)).setOrigin(0).setScale(UI_SCALE).setAlpha(0.92)
      const tag = this.add.text(-W / 2 + 12, 7, 'BOSS', { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffd43b' })
      const label = this.add.text(-W / 2 + 60, 6, '', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffffff' }).setName('name')
      const track = this.add.graphics()
      track.fillStyle(0xffffff, 0.15).fillRoundedRect(-W / 2 + 12, 30, W - 24, 12, 6)
      this.bossFill = this.add.graphics()
      this.bossBar = this.add.container(0, 0, [card, tag, label, track, this.bossFill]).setDepth(6)
      this.layout()
    }
    ;(this.bossBar.getByName('name') as Phaser.GameObjects.Text).setText(name)
    this.bossBar.setVisible(true)
    this.bossHp.hp = b.hp
    this.bossHp.max = b.max
    if (b.intro) {
      this.bossHp.shown = b.hp
      this.showBanner(`👹 ${name}`)
      this.bossBar.setAlpha(0)
      this.tweens.add({ targets: this.bossBar, alpha: 1, duration: 400 })
    }
    this.drawBossFill()
  }
  private drawBossFill() {
    const g = this.bossFill
    if (!g) return
    const W = 270
    const p = Phaser.Math.Clamp(this.bossHp.shown / this.bossHp.max, 0, 1)
    g.clear()
    if (p <= 0) return
    const w = Math.max(12, (W - 24) * p)
    g.fillStyle(0xff6b6b, 1).fillRoundedRect(-W / 2 + 12, 30, w, 12, 6)
    g.fillStyle(0xffffff, 0.35).fillRoundedRect(-W / 2 + 14, 31, w - 4, 4, 2)
  }
  private hideBoss() {
    this.bossBar?.setVisible(false)
  }

  nextRound() {
    this.close()
    this.world.nextRound()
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

    // (pointer x / y are device pixels: the HUD works in CSS pixels)
    const css = (q: Phaser.Input.Pointer) => ({ id: q.id, x: q.x / dprOf(this), y: q.y / dprOf(this) })
    this.input.on('pointerdown', (q: Phaser.Input.Pointer) => {
      const p = css(q)
      const { width } = view(this)
      if (this.modal || this.bag.getBounds().contains(p.x, p.y) || this.questBtn.getBounds().contains(p.x, p.y) || this.mapBtn.getBounds().contains(p.x, p.y) || this.worldBtn.getBounds().contains(p.x, p.y) || (this.doorBtn.visible && this.doorBtn.getBounds().contains(p.x, p.y)) || (this.chestPill?.visible && this.chestPill.getBounds().contains(p.x, p.y)) || this.soundBtn.getBounds().contains(p.x, p.y)) return
      const m = this.magicBtn!
      if (Phaser.Math.Distance.Between(p.x, p.y, this.jutsuBtn.x, this.jutsuBtn.y) < 46 * this.btnScale) {
        this.controls.jutsuTaps++
        return
      }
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
    this.input.on('pointermove', (q: Phaser.Input.Pointer) => {
      const p = css(q)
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
    const { width, height } = view(this)
    this.banner.setPosition(width / 2, 64)
    this.pos.setPosition(this.stickBase ? width / 2 : 8, height - 8).setOrigin(this.stickBase ? 0.5 : 0, 1)
    this.help?.setPosition(width / 2, height - 20)
    if (this.stickPointer === null) {
      this.stickBase?.setPosition(110, height - 110)
      this.stickKnob?.setPosition(110, height - 110)
    }
    this.jumpBtn?.setPosition(width - 100, height - 100)
    this.magicBtn?.setPosition(width - 100 - 115 * this.btnScale, height - 70)
    if (this.magicBtn) this.jutsuBtn?.setPosition(width - 100 - 115 * this.btnScale, height - 70 - 92 * this.btnScale).setScale(this.btnScale)
    else this.jutsuBtn?.setPosition(width - 56, height - 64)
    this.bag?.setPosition(width - 12, 10)
    this.questBtn?.setPosition(width - 24 - (this.bag?.width ?? 80), 10)
    this.mapBtn?.setPosition(width - 36 - (this.bag?.width ?? 80) - (this.questBtn?.width ?? 40), 10)
    this.worldBtn?.setPosition(width - 48 - (this.bag?.width ?? 80) - (this.questBtn?.width ?? 40) - (this.mapBtn?.width ?? 40), 10)
    this.soundBtn?.setPosition(width - 60 - (this.bag?.width ?? 80) - (this.questBtn?.width ?? 40) - (this.mapBtn?.width ?? 40) - (this.worldBtn?.width ?? 40), 10)
    this.toast?.setPosition(width / 2, 120)
    this.bossBar?.setPosition(width / 2, height - (this.stickBase ? 74 : 92))
    this.doorBtn?.setPosition(width / 2, height - (this.stickBase ? 150 : 120))
    // between the joystick and the buttons (above the race emoji row in a race)
    this.chestPill?.setPosition(width / 2, height - (this.stickBase ? (this.world.race ? 140 : 96) : 84))
    const ew = 46
    this.emojiRow.forEach((b, i) => b.setPosition(width / 2 + (i - 2) * ew, height - (this.stickBase ? 74 : 56)))
  }

  update() {
    const world = this.world
    if (!world.player) return
    // 👹 the boss bar slides down to the boss's hearts
    if (this.bossBar?.visible && this.bossHp.shown !== this.bossHp.hp) {
      const d = this.bossHp.hp - this.bossHp.shown
      this.bossHp.shown = Math.abs(d) < 0.03 ? this.bossHp.hp : this.bossHp.shown + d * 0.12
      this.drawBossFill()
    }
    // 🥷 cooldown: a dark slice that shrinks, and the seconds left
    const left = world.jutsuReadyAt - world.time.now
    this.jutsuShade.clear()
    if (left > 0) {
      const f = left / JUTSU.cooldownMs
      this.jutsuShade.fillStyle(0x000000, 0.55).slice(0, 0, 34, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2, false).fillPath()
      this.jutsuNum.setText(String(Math.ceil(left / 1000)))
    } else this.jutsuNum.setText('')
    const st = world.race?.state
    if (st?.status === 'playing' && st.start && !world.raceOver) {
      const s = Math.ceil((st.start - world.race!.now()) / 1000)
      if (s > 0 && s <= 3) this.showCount(String(s))
    }
    this.pos.setVisible(!world.boss).setText(`${Math.round(world.player.x)} / ${WORLD_COLS * TILE}`)
    this.updateChestDots()
  }

  /** The dotted line from the "Tap to open" button up to its chest: the dots
   *  creep along a curve (only moved, never redrawn). */
  private updateChestDots() {
    const pill = this.chestPill
    const id = this.world.nearChest
    if (!pill?.visible || id === null) return
    const c = this.world.chests[id]
    const cam = this.world.cameras.main
    const ex = ((c.x - cam.worldView.x) * cam.zoom) / dprOf(this)
    const ey = ((c.img.y + c.img.displayHeight / 2 - cam.worldView.y) * cam.zoom) / dprOf(this)
    const sx = pill.x
    const sy = pill.y - 28
    const cx = (sx + ex) / 2 + (ex > sx ? 40 : -40)
    const cy = Math.min(sy, ey) - 30
    const n = this.chestDots.length
    const phase = (this.time.now / 700) % 1
    this.chestDots.forEach((d, i) => {
      const u = (i + phase) / n
      const a = 1 - u
      d.setPosition(a * a * sx + 2 * a * u * cx + u * u * ex, a * a * sy + 2 * a * u * cy + u * u * ey)
      d.setAlpha(Math.min(1, u * 5, (1 - u) * 5) * 0.9).setVisible(true)
    })
  }
}

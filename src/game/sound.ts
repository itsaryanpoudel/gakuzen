// Game sounds, all made by code with the Web Audio API (no sound files).
// Nothing plays until the player's first tap / key press (browser rule).
// Sound effects: footsteps, jump, land, lantern whoosh, chest creak,
// collect chime, splash, right / wrong, round fanfare.
// Background sounds per zone: birds, soft water drops, light wind, cave drips
// (no loud static: the old river / waterfall hiss was too noisy).
// Gentle background music: slow warm chords and a soft koto-like pluck on a
// five-note Japanese-style scale, made fresh every 8-second bar (never the
// same twice), quiet and low. The 🎵 volume in the menu sets music + zone sounds.

import type { ZoneKey } from './constants'
import type { GameSettings } from './settings'

export type Sfx = 'step' | 'jump' | 'land' | 'whoosh' | 'creak' | 'chime' | 'splash' | 'ok' | 'wrong' | 'fanfare' | 'thud' | 'tick' | 'coin' | 'gulp' | 'bleh'
type Ambient = 'birds' | 'water' | 'wind' | 'drips' | 'none'

const ZONE_AMBIENT: Record<ZoneKey | 'under', Ambient> = {
  village: 'birds',
  farm: 'birds',
  forest: 'birds',
  river: 'water',
  harbor: 'water',
  mountains: 'wind',
  castle: 'wind',
  sky: 'wind',
  treasure: 'wind',
  caves: 'drips',
  under: 'drips',
}

const SFX_VOL = 0.45
const AMBIENT_VOL = 0.35
const MUSIC_VOL = 0.8

/** 🎵 the music: D major pentatonic (D E F♯ A B), notes as MIDI numbers */
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81] // D4 … A5 (the pluck)
const BAR = 8 // seconds per chord
const CHORDS = [
  { bass: 38, pad: [50, 57, 64] }, // D (add 9)
  { bass: 35, pad: [47, 54, 62] }, // Bm
  { bass: 43, pad: [55, 59, 64] }, // G6
  { bass: 45, pad: [57, 62, 64] }, // A sus
]
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

export class GameSound {
  ctx: AudioContext | null = null
  /** how many times each effect played (read by automated tests) */
  played: Record<string, number> = {}
  ambient: Ambient = 'none'
  private settings: GameSettings
  private master!: GainNode
  private sfx!: GainNode
  private amb!: GainNode
  private music!: GainNode
  private musicTimer: ReturnType<typeof setInterval> | null = null
  private musicAt = 0
  private bar = 0
  private melody = 2
  /** music bars played so far (read by automated tests) */
  musicBars = 0
  private noise!: AudioBuffer
  private loop: AudioNode[] = []
  private loopTimer: ReturnType<typeof setTimeout> | null = null
  private wanted: Ambient = 'none'
  private stepFoot = 0
  private readonly unlock = () => this.start()

  constructor(settings: GameSettings) {
    this.settings = { ...settings }
    window.addEventListener('pointerdown', this.unlock)
    window.addEventListener('keydown', this.unlock)
  }

  /** first touch / key: make the audio context (or wake it up) */
  start() {
    if (typeof AudioContext === 'undefined') return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.master = ctx.createGain()
      this.master.connect(ctx.destination)
      this.sfx = ctx.createGain()
      this.sfx.gain.value = SFX_VOL
      this.sfx.connect(this.master)
      this.amb = ctx.createGain()
      this.amb.connect(this.master)
      // music bus with a soft echo
      this.music = ctx.createGain()
      this.music.gain.value = 0
      this.music.connect(this.master)
      const echo = ctx.createDelay(1)
      echo.delayTime.value = 0.42
      const fb = ctx.createGain()
      fb.gain.value = 0.28
      const wet = ctx.createGain()
      wet.gain.value = 0.35
      this.music.connect(echo)
      echo.connect(fb).connect(echo)
      echo.connect(wet).connect(this.master)
      // 2 s of white noise, reused by every noisy sound
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const d = this.noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      this.apply(this.settings)
      this.startAmbient(this.wanted)
      this.musicTimer = setInterval(() => this.scheduleMusic(), 1000)
      this.scheduleMusic()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  /** settings changed (menu or 🔊 button) */
  apply(s: GameSettings) {
    this.settings = { ...s }
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(s.sound ? 1 : 0, t, 0.05)
    this.amb.gain.setTargetAtTime(AMBIENT_VOL * s.music, t, 0.2)
    this.music.gain.setTargetAtTime(MUSIC_VOL * s.music, t, 0.4)
  }

  get on() {
    return this.settings.sound
  }

  destroy() {
    window.removeEventListener('pointerdown', this.unlock)
    window.removeEventListener('keydown', this.unlock)
    if (this.loopTimer) clearTimeout(this.loopTimer)
    if (this.musicTimer) clearInterval(this.musicTimer)
    this.musicTimer = null
    void this.ctx?.close()
    this.ctx = null
  }

  // ---------- building blocks ----------
  private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  }

  private tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, out: AudioNode = this.sfx) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
    this.env(g, t, peak, Math.min(0.01, dur / 4), dur)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  private hiss(filter: BiquadFilterType, f0: number, f1: number, q: number, t: number, dur: number, peak: number, out: AudioNode = this.sfx) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = filter
    f.Q.value = q
    f.frequency.setValueAtTime(f0, t)
    f.frequency.exponentialRampToValueAtTime(f1, t + dur)
    const g = ctx.createGain()
    this.env(g, t, peak, Math.min(0.02, dur / 4), dur)
    src.connect(f).connect(g).connect(out)
    src.start(t, Math.random() * 1.5)
    src.stop(t + dur + 0.05)
  }

  // ---------- sound effects ----------
  play(kind: Sfx) {
    this.played[kind] = (this.played[kind] ?? 0) + 1
    if (!this.ctx || this.ctx.state !== 'running' || !this.settings.sound) return
    const t = this.ctx.currentTime + 0.005
    switch (kind) {
      case 'step': {
        // soft scuff, left/right feet a little different
        const f = (this.stepFoot = 1 - this.stepFoot) ? 700 : 560
        this.hiss('lowpass', f, f * 0.6, 1, t, 0.06, 0.5)
        this.tone('sine', 110, 70, t, 0.05, 0.25)
        break
      }
      case 'jump':
        this.tone('square', 260, 620, t, 0.14, 0.08)
        this.hiss('bandpass', 900, 2200, 2, t, 0.12, 0.15)
        break
      case 'land':
        this.tone('sine', 140, 45, t, 0.16, 0.7)
        this.hiss('lowpass', 900, 200, 1, t, 0.14, 0.45)
        break
      case 'whoosh':
        // lantern light: airy sweep + a little sparkle
        this.hiss('bandpass', 600, 3200, 3, t, 0.28, 0.5)
        this.tone('triangle', 1250, 1900, t + 0.03, 0.2, 0.08)
        break
      case 'creak': {
        // wooden lid: a wobbly low saw through a narrow filter
        const ctx = this.ctx
        const o = ctx.createOscillator()
        o.type = 'sawtooth'
        o.frequency.setValueAtTime(95, t)
        o.frequency.linearRampToValueAtTime(150, t + 0.18)
        o.frequency.linearRampToValueAtTime(110, t + 0.36)
        const f = ctx.createBiquadFilter()
        f.type = 'bandpass'
        f.frequency.value = 900
        f.Q.value = 6
        const g = ctx.createGain()
        this.env(g, t, 0.35, 0.03, 0.36)
        o.connect(f).connect(g).connect(this.sfx)
        o.start(t)
        o.stop(t + 0.45)
        this.tone('sine', 90, 60, t + 0.33, 0.12, 0.4) // lid thump
        break
      }
      case 'chime':
        this.tone('sine', 1318, 1318, t, 0.5, 0.22)
        this.tone('sine', 1976, 1976, t + 0.09, 0.6, 0.18)
        this.tone('triangle', 2637, 2637, t + 0.09, 0.3, 0.05)
        break
      case 'splash':
        this.hiss('highpass', 900, 500, 0.7, t, 0.45, 0.6)
        this.hiss('bandpass', 400, 200, 1, t, 0.3, 0.4)
        break
      case 'ok':
        this.tone('sine', 880, 880, t, 0.18, 0.25)
        this.tone('sine', 1318, 1318, t + 0.08, 0.3, 0.25)
        break
      case 'wrong':
        this.tone('square', 220, 150, t, 0.25, 0.08)
        this.tone('square', 233, 155, t, 0.25, 0.06)
        break
      case 'fanfare':
        ;[523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, t + i * 0.12, i === 3 ? 0.7 : 0.18, 0.22))
        this.tone('sine', 2093, 2093, t + 0.36, 0.8, 0.06)
        break
      case 'thud':
        this.tone('sine', 120, 60, t, 0.2, 0.5)
        break
      case 'coin':
        this.tone('sine', 1568, 1568, t, 0.07, 0.16)
        this.tone('sine', 2349, 2349, t + 0.06, 0.22, 0.16)
        break
      case 'tick':
        this.tone('sine', 1500, 1200, t, 0.04, 0.12)
        break
      case 'gulp':
        // 👹 a big cartoon swallow: a wobbly low "glunk" sliding down
        this.tone('sine', 420, 90, t, 0.32, 0.55)
        this.tone('triangle', 210, 70, t + 0.05, 0.28, 0.25)
        this.hiss('lowpass', 500, 150, 1, t, 0.2, 0.25)
        break
      case 'bleh':
        // 👹🤢 spitting out: a buzzy "bleh" and a little puff of air
        this.tone('sawtooth', 190, 120, t, 0.3, 0.12)
        this.tone('square', 150, 95, t + 0.02, 0.26, 0.05)
        this.hiss('bandpass', 1800, 700, 1.5, t, 0.22, 0.35)
        break
    }
  }

  // ---------- 🎵 background music ----------
  /** keeps about 2.5 s of music booked ahead (called every second) */
  private scheduleMusic() {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || !this.settings.sound || this.settings.music <= 0) return
    const now = ctx.currentTime
    if (this.musicAt < now) this.musicAt = now + 0.2
    while (this.musicAt < now + 2.5) {
      this.musicBar(this.musicAt)
      this.musicAt += BAR
    }
  }

  /** one 8-second bar: a warm pad chord, a soft bass note and a few plucks */
  private musicBar(t: number) {
    const ctx = this.ctx!
    const ch = CHORDS[this.bar % CHORDS.length]
    this.bar++
    this.musicBars++
    // pad: two slightly detuned soft voices per note, through a dark filter
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 850
    lp.Q.value = 0.4
    const pg = ctx.createGain()
    pg.gain.setValueAtTime(0.0001, t)
    pg.gain.linearRampToValueAtTime(0.05, t + 2.6)
    pg.gain.setValueAtTime(0.05, t + BAR - 1.2)
    pg.gain.linearRampToValueAtTime(0.0001, t + BAR + 1.8)
    lp.connect(pg).connect(this.music)
    for (const m of ch.pad)
      for (const cents of [-5, 5]) {
        const o = ctx.createOscillator()
        o.type = 'triangle'
        o.frequency.value = hz(m)
        o.detune.value = cents
        o.connect(lp)
        o.start(t)
        o.stop(t + BAR + 2)
      }
    // bass: one round low note
    const b = ctx.createOscillator()
    b.type = 'sine'
    b.frequency.value = hz(ch.bass)
    const bg = ctx.createGain()
    bg.gain.setValueAtTime(0.0001, t)
    bg.gain.linearRampToValueAtTime(0.09, t + 0.6)
    bg.gain.exponentialRampToValueAtTime(0.0001, t + BAR - 0.5)
    b.connect(bg).connect(this.music)
    b.start(t)
    b.stop(t + BAR)
    // pluck: a gentle walk on the scale, about half the beats are quiet
    for (let beat = 0; beat < BAR; beat++) {
      if (Math.random() > (beat === 0 ? 0.75 : 0.42)) continue
      this.melody = Math.max(0, Math.min(SCALE.length - 1, this.melody + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]))
      const at = t + beat + (Math.random() < 0.25 ? 0.5 : 0)
      this.pluck(hz(SCALE[this.melody]), at, beat === 0 ? 0.055 : 0.04)
    }
  }

  /** a soft koto-like note: quick start, long gentle fade */
  private pluck(f: number, t: number, peak: number) {
    const ctx = this.ctx!
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(2600, t)
    lp.frequency.exponentialRampToValueAtTime(700, t + 1.2)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9)
    lp.connect(g).connect(this.music)
    for (const [type, mul, lvl] of [['triangle', 1, 1], ['sine', 2, 0.35]] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f * mul
      const og = ctx.createGain()
      og.gain.value = lvl
      o.connect(og).connect(lp)
      o.start(t)
      o.stop(t + 2)
    }
  }

  // ---------- background sounds ----------
  /** called every frame with where the player is; changes only when the zone does */
  setZone(zone: ZoneKey, underground: boolean) {
    const want = ZONE_AMBIENT[underground ? 'under' : zone]
    if (want === this.wanted) return
    this.wanted = want
    if (this.ctx) this.startAmbient(want)
  }

  private stopAmbient() {
    if (this.loopTimer) clearTimeout(this.loopTimer)
    this.loopTimer = null
    const t = this.ctx?.currentTime ?? 0
    for (const n of this.loop) {
      if (n instanceof GainNode) n.gain.setTargetAtTime(0, t, 0.4)
      if (n instanceof AudioScheduledSourceNode) n.stop(t + 2)
    }
    this.loop = []
  }

  private startAmbient(kind: Ambient) {
    this.stopAmbient()
    this.ambient = kind
    const ctx = this.ctx
    if (!ctx || kind === 'none') return
    const t = ctx.currentTime
    // steady bed: filtered noise with a slow wobble (wind gusts / river flow)
    const bed = (type: BiquadFilterType, freq: number, q: number, level: number, lfoHz: number, lfoDepth: number) => {
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      const f = ctx.createBiquadFilter()
      f.type = type
      f.frequency.value = freq
      f.Q.value = q
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.setTargetAtTime(level, t, 1)
      const lfo = ctx.createOscillator()
      lfo.frequency.value = lfoHz
      const depth = ctx.createGain()
      depth.gain.value = lfoDepth
      lfo.connect(depth).connect(f.frequency)
      src.connect(f).connect(g).connect(this.amb)
      src.start(t)
      lfo.start(t)
      this.loop.push(src, lfo, g)
    }
    // random one-off sounds (bird chirps, water drips) scheduled with a timer
    const sprinkle = (minMs: number, maxMs: number, fn: () => void) => {
      const next = () => {
        this.loopTimer = setTimeout(() => {
          if (this.ctx?.state === 'running' && this.settings.sound) fn()
          next()
        }, minMs + Math.random() * (maxMs - minMs))
      }
      next()
    }
    if (kind === 'wind') bed('lowpass', 320, 0.7, 0.14, 0.11, 140) // a light breeze, kept low
    if (kind === 'water') {
      // no rushing static: now and then a soft, low water drop
      sprinkle(1800, 5200, () => {
        const f = 420 + Math.random() * 260
        const t0 = this.ctx!.currentTime
        this.tone('sine', f, f * 1.5, t0, 0.12, 0.09, this.amb)
      })
    }
    if (kind === 'birds') {
      bed('lowpass', 300, 0.7, 0.08, 0.1, 80) // very light breeze
      sprinkle(900, 3500, () => {
        const n = 1 + Math.floor(Math.random() * 4)
        const base = 2400 + Math.random() * 1600
        const t0 = this.ctx!.currentTime
        for (let i = 0; i < n; i++) this.tone('sine', base, base * (0.7 + Math.random() * 0.6), t0 + i * 0.11, 0.08, 0.07, this.amb)
      })
    }
    if (kind === 'drips') {
      bed('lowpass', 180, 1, 0.25, 0.05, 40) // cave hum
      sprinkle(700, 2600, () => {
        const f = 1100 + Math.random() * 900
        const t0 = this.ctx!.currentTime
        this.tone('sine', f, f * 1.6, t0, 0.09, 0.2, this.amb)
        this.tone('sine', f, f * 1.6, t0 + 0.22, 0.09, 0.06, this.amb) // echo
      })
    }
  }
}

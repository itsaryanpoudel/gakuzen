/**
 * Kanji Fishing sounds, made in the browser with the Web Audio API (no sound
 * files to download). Phones only allow sound after a tap, so `unlock()` is
 * called from the Start button. Muting is remembered on this device.
 */
type Ctx = AudioContext

const MUTE_KEY = 'gz-fishing-muted'

export class FishingSound {
  private ctx: Ctx | null = null
  private master: GainNode | null = null
  private ambient: { stop: () => void } | null = null
  muted = false

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1'
    } catch {
      this.muted = false
    }
  }

  /** Must run inside a tap (iPhone / iPad rule). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.7
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }

  setMuted(m: boolean) {
    this.muted = m
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0')
    } catch {
      // private mode: not remembered
    }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.05)
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.25, slideTo?: number) {
    const ctx = this.ctx, out = this.master
    if (!ctx || !out) return
    const t = ctx.currentTime + start
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  private noise(start: number, dur: number, filter: BiquadFilterType, freq: number, vol = 0.3, sweepTo?: number) {
    const ctx = this.ctx, out = this.master
    if (!ctx || !out) return
    const t = ctx.currentTime + start
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buf
    const f = ctx.createBiquadFilter()
    f.type = filter
    f.frequency.setValueAtTime(freq, t)
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(out)
    src.start(t)
    src.stop(t + dur)
  }

  /** Caught! A bright little arpeggio (more sparkle for a golden fish), plus a splash. */
  catch(golden: boolean, combo: number) {
    const base = 880 * Math.pow(2, Math.min(combo - 1, 6) / 12) // a bit higher with each fish in a row
    this.noise(0, 0.25, 'bandpass', 1800, 0.18)
    ;[1, 1.25, 1.5].forEach((m, i) => this.tone(base * m, 0.04 + i * 0.06, 0.22, 'triangle', 0.22))
    if (golden) [2, 2.5, 3, 4].forEach((m, i) => this.tone(base * m, 0.25 + i * 0.05, 0.25, 'sine', 0.12))
  }

  /** Wrong fish: a low "bloop" and a small splash. */
  wrong() {
    this.tone(260, 0, 0.28, 'sine', 0.3, 110)
    this.noise(0, 0.18, 'lowpass', 900, 0.12)
  }

  /** The right fish swam away: a falling whoosh. */
  gotAway() {
    this.noise(0, 0.5, 'bandpass', 1400, 0.22, 300)
    this.tone(520, 0.05, 0.4, 'sine', 0.12, 260)
  }

  /** Last seconds: a soft tick. */
  tick() {
    this.tone(1320, 0, 0.06, 'square', 0.06)
  }

  /** Round start: three rising notes. */
  start() {
    ;[523, 659, 784].forEach((f, i) => this.tone(f, i * 0.12, 0.2, 'triangle', 0.2))
  }

  /** Time's up: a short fanfare. */
  end() {
    ;[784, 988, 1175, 1568].forEach((f, i) => this.tone(f, i * 0.11, 0.35, 'triangle', 0.2))
    this.tone(392, 0, 0.6, 'sine', 0.15)
  }

  /** Gentle water and bubbles in the background while playing. */
  startAmbient() {
    const ctx = this.ctx, out = this.master
    if (!ctx || !out || this.ambient) return
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = last * 0.985 + (Math.random() * 2 - 1) * 0.015 // soft brown noise = water
      d[i] = last * 6
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 600
    const g = ctx.createGain()
    g.gain.value = 0.08
    src.connect(f).connect(g).connect(out)
    src.start()
    const bubbles = window.setInterval(() => {
      if (Math.random() < 0.5) this.tone(500 + Math.random() * 700, 0, 0.07, 'sine', 0.035, 900 + Math.random() * 900)
    }, 700)
    this.ambient = {
      stop: () => {
        window.clearInterval(bubbles)
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.2)
        src.stop(ctx.currentTime + 0.8)
      },
    }
  }

  stopAmbient() {
    this.ambient?.stop()
    this.ambient = null
  }

  dispose() {
    this.stopAmbient()
    this.ctx?.close().catch(() => {})
    this.ctx = null
    this.master = null
  }
}

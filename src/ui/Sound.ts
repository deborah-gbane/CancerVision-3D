/**
 * Ambiance sonore et signaux discrets (Web Audio, 100 % procédural : aucun fichier)
 * ------------------------------------------------------------------
 *  - nappe d'ambiance : accord tenu, filtré, lentement modulé (style documentaire)
 *  - signaux : bip de scanner, passage d'étape, geste reconnu, succès, souffle de zoom
 * Coupé par défaut, mémorisé. Le navigateur n'autorise le son qu'après un premier geste.
 */
const KEY = 'cv3d.sound'

export type Cue = 'tick' | 'step' | 'gesture' | 'success' | 'whoosh' | 'scan'

export class Sound {
  enabled = false
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private ambience: GainNode | null = null

  constructor() {
    try {
      this.enabled = localStorage.getItem(KEY) === '1'
    } catch {
      /* ignore */
    }
  }

  /** Crée le contexte audio (à appeler depuis une interaction). */
  private ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return this.ctx
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    this.ctx = new Ctx()
    this.master = this.ctx.createGain()
    this.master.gain.value = 0.5
    this.master.connect(this.ctx.destination)
    return this.ctx
  }

  setEnabled(on: boolean) {
    this.enabled = on
    try {
      localStorage.setItem(KEY, on ? '1' : '0')
    } catch {
      /* ignore */
    }
    if (on) this.startAmbience()
    else this.stopAmbience()
  }

  /** À appeler à la première interaction : démarre l'ambiance si le son est activé. */
  unlock() {
    if (this.enabled) this.startAmbience()
  }

  private startAmbience() {
    const ctx = this.ensure()
    if (!ctx || !this.master || this.ambience) return
    const g = ctx.createGain()
    g.gain.value = 0
    g.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 4)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 700
    lp.Q.value = 0.6
    // respiration lente du filtre
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.value = 0.05
    lfoGain.gain.value = 260
    lfo.connect(lfoGain).connect(lp.frequency)
    lfo.start()
    // accord ouvert (la, mi, la, do#) légèrement désaccordé
    for (const [f, type, vol] of [
      [110, 'sine', 0.5],
      [164.8, 'triangle', 0.25],
      [220.4, 'sine', 0.3],
      [277.2, 'sine', 0.12],
      [329.6, 'sine', 0.08],
    ] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f
      o.detune.value = (Math.random() - 0.5) * 8
      const og = ctx.createGain()
      og.gain.value = vol
      o.connect(og).connect(lp)
      o.start()
    }
    lp.connect(g).connect(this.master)
    this.ambience = g
  }

  private stopAmbience() {
    if (!this.ctx || !this.ambience) return
    const g = this.ambience
    g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1)
    setTimeout(() => g.disconnect(), 1200)
    this.ambience = null
  }

  cue(kind: Cue) {
    if (!this.enabled) return
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const t = ctx.currentTime
    const tone = (freq: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine', glide?: number) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = type
      o.frequency.setValueAtTime(freq, t + start)
      if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + start + dur)
      g.gain.setValueAtTime(0, t + start)
      g.gain.linearRampToValueAtTime(vol, t + start + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur)
      o.connect(g).connect(this.master!)
      o.start(t + start)
      o.stop(t + start + dur + 0.05)
    }
    switch (kind) {
      case 'tick':
        tone(1800, 0, 0.06, 0.05)
        break
      case 'scan':
        tone(1320, 0, 0.12, 0.035, 'sine')
        tone(1760, 0.14, 0.12, 0.025, 'sine')
        break
      case 'step':
        tone(523, 0, 0.35, 0.07, 'triangle')
        tone(784, 0.08, 0.4, 0.05, 'sine')
        break
      case 'gesture':
        tone(880, 0, 0.12, 0.06, 'sine', 1320)
        break
      case 'success':
        tone(523, 0, 0.3, 0.07, 'triangle')
        tone(659, 0.1, 0.3, 0.06, 'triangle')
        tone(784, 0.2, 0.5, 0.06, 'triangle')
        break
      case 'whoosh': {
        const len = 0.5
        const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate)
        const data = buf.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length)
        const src = ctx.createBufferSource()
        src.buffer = buf
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.setValueAtTime(400, t)
        bp.frequency.exponentialRampToValueAtTime(2400, t + len)
        const g = ctx.createGain()
        g.gain.value = 0.05
        src.connect(bp).connect(g).connect(this.master)
        src.start(t)
        break
      }
    }
  }
}

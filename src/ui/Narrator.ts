/**
 * Voix off (synthèse vocale du navigateur, en français)
 * ------------------------------------------------------------------
 * Voix de documentaire : posée, douce, scientifique. Elle dit le script de
 * src/content/narration.ts (jamais le texte de l'interface), phrase par phrase,
 * avec de courtes respirations. API Web Speech, aucun fichier audio.
 * Activée par défaut (le navigateur attend une première interaction pour parler),
 * désactivable et mémorisée par visiteur.
 *  - say()   : remplace ce qui est en cours
 *  - queue() : s'enchaîne après
 */
import { NARRATION } from '../content/narration'
import { textKey } from '../utils/hash'

const KEY = 'cv3d.voice'

export class Narrator {
  enabled = false
  /** voix enregistrée : empreinte du texte → fichier audio (public/audio/narration/) */
  private recorded: Record<string, string> = {}
  private audio: HTMLAudioElement | null = null
  private audioQueue: string[] = []
  private voice: SpeechSynthesisVoice | null = null
  readonly supported = typeof window !== 'undefined' && 'speechSynthesis' in window

  constructor() {
    if (!this.supported) return
    try {
      this.enabled = localStorage.getItem(KEY) !== '0'
    } catch {
      this.enabled = true
    }
    const pick = () => {
      const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('fr'))
      // préférence : voix « premium / naturelles », puis voix féminines douces, puis toute voix française
      const fr = voices.filter((v) => /fr-FR/i.test(v.lang))
      const pool = fr.length ? fr : voices
      this.voice =
        pool.find((v) => /premium|enhanced|natural|neural|amélioré/i.test(v.name)) ??
        pool.find((v) => /audrey|amélie|aurélie|marie|denise|julie|hortense|virginie|google français/i.test(v.name)) ??
        pool.find((v) => v.localService) ??
        pool[0] ??
        null
    }
    pick()
    speechSynthesis.addEventListener?.('voiceschanged', pick)
    void this.loadRecorded()

    // une seule voix à la fois, même avec plusieurs onglets ou fenêtres ouverts :
    // l'onglet qui parle fait taire les autres, un onglet caché se tait
    try {
      this.channel = new BroadcastChannel('cv3d-voice')
      this.channel.onmessage = (e) => {
        if (e.data?.speaking && e.data.tab !== this.tab) this.stop()
      }
    } catch {
      /* BroadcastChannel indisponible */
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop()
    })
  }

  private channel: BroadcastChannel | null = null
  private readonly tab = Math.random().toString(36).slice(2)

  /** Annonce aux autres onglets que celui-ci prend la parole. */
  private claim() {
    this.channel?.postMessage({ speaking: true, tab: this.tab })
  }

  /** Charge la liste des enregistrements s'il y en a (sinon : synthèse vocale). */
  private async loadRecorded() {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}audio/narration/manifest.json`)
      if (!res.ok || !res.headers.get('content-type')?.includes('json')) return
      this.recorded = await res.json()
      console.info(`[Voix] ${Object.keys(this.recorded).length} narrations enregistrées disponibles`)
    } catch {
      /* pas d'enregistrements : synthèse vocale */
    }
  }

  get hasRecordings() {
    return Object.keys(this.recorded).length > 0
  }

  private playFile(file: string) {
    this.audio = new Audio(`${import.meta.env.BASE_URL}audio/narration/${file}`)
    this.audio.volume = 0.95
    this.audio.addEventListener('ended', () => {
      const next = this.audioQueue.shift()
      if (next) this.speakNow(next)
      else this.audio = null
    })
    void this.audio.play().catch(() => (this.audio = null))
  }

  /** Enregistrement s'il existe pour ce texte exact, sinon synthèse. */
  private speakNow(text: string) {
    const file = this.recorded[textKey(text)]
    if (file) return this.playFile(file)
    this.synthesize(text)
  }

  setEnabled(on: boolean) {
    this.enabled = on && this.supported
    try {
      localStorage.setItem(KEY, on ? '1' : '0')
    } catch {
      /* ignore */
    }
    if (!on) this.stop()
  }

  say(text: string) {
    if (!this.enabled) return
    this.stop()
    this.queue(text)
  }

  queue(text: string) {
    if (!this.enabled || !text || document.hidden) return
    this.claim()
    // un enregistrement en cours : on attend sa fin
    if (this.audio) return void this.audioQueue.push(text)
    if (this.recorded[textKey(text)] && speechSynthesis.speaking) speechSynthesis.cancel()
    this.speakNow(text)
  }

  private synthesize(text: string) {
    const clean = text.replace(/[«»]/g, '').replace(/≈/g, 'environ ').replace(/\s+/g, ' ').trim()
    // une phrase par énoncé : le moteur marque une vraie pause entre chacune
    for (const sentence of clean.split(/(?<=[.!?…])\s+/)) {
      if (!sentence) continue
      const u = new SpeechSynthesisUtterance(sentence)
      u.lang = 'fr-FR'
      if (this.voice) u.voice = this.voice
      u.rate = 0.9 // posé
      u.pitch = 0.97 // timbre doux, légèrement grave
      u.volume = 0.9
      speechSynthesis.speak(u)
    }
  }

  stop() {
    this.audioQueue = []
    if (this.audio) {
      this.audio.pause()
      this.audio = null
    }
    if (this.supported) speechSynthesis.cancel()
  }
}

/** Les panneaux publient le texte de narration ; l'App décide s'il faut le dire. */
export function narrate(text: string) {
  window.dispatchEvent(new CustomEvent('cv:narrate', { detail: text }))
}

/** Narration par clé du script documentaire (ex. 'compare', 'prevention.mammo'). */
export function narrateKey(path: string) {
  let v: unknown = NARRATION
  for (const k of path.split('.')) v = (v as Record<string, unknown>)?.[k]
  if (typeof v === 'string') narrate(v)
}

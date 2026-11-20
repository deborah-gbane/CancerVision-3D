/**
 * État global + machine à états des modes
 * ------------------------------------------------------------------
 * Les trois modes sont des interrupteurs INDÉPENDANTS et combinables.
 * La machine ne gère pas des « écrans » exclusifs mais les transitions
 * de chaque interrupteur (ex. : activer « éclatée » anime l'écartement
 * vers la dernière valeur choisie, le désactiver le ramène à 0).
 *
 * Abonnement par clé : store.on('modes', fn) n'est appelé que si `modes` change.
 */
import type { LayerId } from '../content/layers'
import type { CutMode } from '../anatomy/LayerSystem'

export type ModeName = 'cinematic' | 'anatomic' | 'exploded'
export type QualityTier = 'high' | 'medium' | 'low'
export type IntroPhase = 'pending' | 'playing' | 'done'

export interface AppState {
  modes: Record<ModeName, boolean>
  /** écartement demandé (curseur) 0..1 — mémorisé quand on coupe le mode */
  explodeTarget: number
  paused: boolean
  reducedMotion: boolean
  section: number
  intro: IntroPhase
  hovered: LayerId | null
  selected: LayerId | null
  cut: CutMode
  cutOffset: number
  quality: QualityTier
  fps: number
}

type Listener<K extends keyof AppState> = (value: AppState[K], prev: AppState[K]) => void

export class Store {
  private s: AppState
  private listeners = new Map<keyof AppState, Set<Listener<any>>>()

  constructor(initial: AppState) {
    this.s = initial
  }

  get state(): Readonly<AppState> {
    return this.s
  }

  get<K extends keyof AppState>(k: K): AppState[K] {
    return this.s[k]
  }

  set(patch: Partial<AppState>) {
    const prev = this.s
    this.s = { ...prev, ...patch }
    for (const k of Object.keys(patch) as (keyof AppState)[]) {
      if (prev[k] === this.s[k]) continue
      this.listeners.get(k)?.forEach((fn) => fn(this.s[k], prev[k]))
    }
  }

  on<K extends keyof AppState>(k: K, fn: Listener<K>): () => void {
    if (!this.listeners.has(k)) this.listeners.set(k, new Set())
    this.listeners.get(k)!.add(fn)
    return () => this.listeners.get(k)!.delete(fn)
  }

  /* ---------- transitions de modes ---------- */

  toggleMode(m: ModeName, force?: boolean) {
    const on = force ?? !this.s.modes[m]
    if (this.s.modes[m] === on) return
    this.set({ modes: { ...this.s.modes, [m]: on } })
  }

  /** Curseur d'écartement : le déplacer active/désactive automatiquement la vue éclatée. */
  setExplode(v: number) {
    const modes = { ...this.s.modes, exploded: v > 0.001 }
    this.set({ explodeTarget: v, modes })
  }
}

export function createStore(): Store {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const mobile = window.matchMedia('(pointer: coarse)').matches
  return new Store({
    modes: { cinematic: true, anatomic: true, exploded: false },
    explodeTarget: 0.7,
    paused: false,
    reducedMotion: reduced,
    section: 1,
    intro: 'pending',
    hovered: null,
    selected: null,
    cut: 'none',
    cutOffset: 0,
    quality: mobile ? 'medium' : 'high',
    fps: 60,
  })
}

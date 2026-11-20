/**
 * Contrat commun des chapitres 5 à 8 (les chapitres 2 à 4, plus anciens,
 * sont câblés directement dans l'App mais suivent la même logique).
 * L'App arbitre les ressources partagées : tumeur, effets de peau, étiquettes.
 */
import type * as THREE from 'three'
import type { ScannerScene } from '../scenes/ScannerScene'
import type { CameraDirector } from '../core/CameraDirector'
import type { Store } from '../core/Store'
import type { Tags } from '../ui/Tags'
import type { StageTumor } from '../scenes/StageTumor'
import type { Inflammation } from '../scenes/Inflammation'
import type { SkinDeformer } from '../scenes/WarningSigns'

export interface TumorRequest {
  stage: number
  tumor?: boolean
  nodes?: boolean
}

export interface SkinRequest {
  /** relief + lymphatiques dermiques */
  v: number
  /** rougeur */
  red: number
}

export interface Chapter {
  readonly active: boolean
  enter(): Promise<void>
  exit(): Promise<void>
  nav?(dir: 1 | -1): void
  replay?(): void
  update(time: number, dt: number): void
  tagStep?(): number
  tumorState?(): TumorRequest | null
  skin?(): SkinRequest | null
}

export interface ChapterDeps {
  ui: HTMLElement
  world: ScannerScene
  director: CameraDirector
  renderer: THREE.WebGLRenderer
  camera: THREE.PerspectiveCamera
  store: Store
  tags: Tags
  stageTumor: StageTumor
  inflammation: Inflammation
  deformer: SkinDeformer
  say: (text: string) => void
  toast: (text: string) => void
  isReducedMotion: () => boolean
}

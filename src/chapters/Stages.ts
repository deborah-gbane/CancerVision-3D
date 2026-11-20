/**
 * Chapitre 4 — Propagation et stades
 * ------------------------------------------------------------------
 * Un seul paramètre continu, le stade (0 → 4), pilote toute la scène :
 *   taille de la tumeur · ganglions atteints · extension à la peau (III) ·
 *   métastases à distance (IV, particules du chapitre 2) · carte du corps.
 * Le curseur se manipule librement ; la caméra recadre quand le stade
 * entier change (après une courte pause, pour ne pas suivre chaque pixel).
 */
import * as THREE from 'three'
import gsap from 'gsap'
import { STAGES } from '../content/stages'
import type { StageTumor } from '../scenes/StageTumor'
import { tumorDiameterCm } from '../scenes/StageTumor'
import type { Metastasis } from '../scenes/Metastasis'
import type { ScannerScene } from '../scenes/ScannerScene'
import { type CameraDirector, SHOTS, type Shot } from '../core/CameraDirector'
import type { StagesPanel } from '../ui/StagesPanel'
import type { Tags } from '../ui/Tags'

export interface StagesDeps {
  world: ScannerScene
  tumor: StageTumor
  meta: Metastasis
  director: CameraDirector
  panel: StagesPanel
  tags: Tags
  say: (text: string) => void
  isReducedMotion: () => boolean
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const SHOT_BY_STAGE: (() => Shot)[] = [
  () => SHOTS.breast(),
  () => SHOTS.breast(),
  () => ({ position: V(4.4, 2.6, 6.8), target: V(1.05, 1.25, 0.55) }),
  () => ({ position: V(4.0, 3.3, 8.2), target: V(0.75, 1.55, 0.45) }),
  () => ({ position: V(2.6, 1.7, 10.8), target: V(0.15, 0.85, 0.2) }),
]

const sstep = THREE.MathUtils.smoothstep

export class Stages {
  active = false
  readonly stage = { v: 0 }
  private shotIndex = -1
  private settleTimer = 0
  private lastRound = -1
  private readonly d: StagesDeps

  constructor(deps: StagesDeps) {
    this.d = deps
    this.registerTags()
  }

  private get reduced() {
    return this.d.isReducedMotion()
  }

  get round(): number {
    return Math.min(4, Math.max(0, Math.round(this.stage.v)))
  }

  /** 0 → 0,15 : voie lymphatique seule (stades II-III) ; 0,15 → 1 : voies sanguines (IV). */
  get metaParam(): number {
    const s = this.stage.v
    if (s < 1.6) return 0
    if (s < 3.4) return 0.15 * sstep(s, 1.6, 2.4)
    return 0.15 + 0.85 * sstep(s, 3.4, 4)
  }

  /** Demande d'affichage de la tumeur (arbitrée par l'App). */
  tumorState(): { stage: number; tumor?: boolean; nodes?: boolean } | null {
    return this.active ? { stage: this.stage.v } : null
  }

  /** Atteinte cutanée possible au stade III (T4) : légère rougeur. */
  get skin(): number {
    return this.active ? 0.3 * sstep(this.stage.v, 2.75, 3.25) : 0
  }

  async enter() {
    const d = this.d
    this.active = true
    this.stage.v = 0
    this.shotIndex = -1
    this.lastRound = -1
    d.panel.setVisible(true)
    gsap.to(d.world.layers, { innerReveal: 0.25, skinRealism: 0.35, duration: this.reduced ? 0 : 1.2 })
    await d.director.flyTo(SHOT_BY_STAGE[0](), 1.8)
    this.shotIndex = 0
    d.say('Faites glisser le curseur du stade 0 au stade IV')
  }

  async exit() {
    const d = this.d
    gsap.killTweensOf(this.stage)
    this.stage.v = 0
    d.panel.setVisible(false)
    gsap.to(d.world.layers, { innerReveal: 1, skinRealism: 1, duration: this.reduced ? 0 : 1 })
    await d.director.flyTo(SHOTS.breast(), 1.6)
    this.active = false
  }

  /** Curseur : suivi direct. */
  scrub(v: number) {
    gsap.killTweensOf(this.stage)
    this.stage.v = THREE.MathUtils.clamp(v, 0, 4)
  }

  go(stage: number) {
    const target = THREE.MathUtils.clamp(Math.round(stage), 0, 4)
    gsap.to(this.stage, { v: target, duration: this.reduced ? 0 : 1.6, ease: 'power2.inOut', overwrite: true })
  }

  /** Lecture automatique 0 → IV, avec une pause sur chaque stade. */
  play() {
    gsap.killTweensOf(this.stage)
    this.stage.v = 0
    if (this.reduced) return this.go(4)
    const tl = gsap.timeline()
    for (let i = 1; i <= 4; i++) tl.to(this.stage, { v: i, duration: 2.2, ease: 'power1.inOut' }, '+=1.4')
  }

  update(time: number) {
    const d = this.d
    const s = this.stage.v
    if (!this.active) return
    d.meta.update(this.metaParam, time, this.reduced, false)

    // recadrage quand le stade entier change et reste stable 0,45 s
    const r = this.round
    if (r !== this.lastRound) {
      this.lastRound = r
      this.settleTimer = time
      d.say(`Stade ${STAGES[r].roman} : ${STAGES[r].title}`)
    }
    if (r !== this.shotIndex && time - this.settleTimer > 0.45 && !d.director.flying) {
      this.shotIndex = r
      void d.director.flyTo(SHOT_BY_STAGE[r](), 1.8)
    }

    const meta = this.metaParam
    d.panel.update({
      stage: s,
      diameterCm: tumorDiameterCm(s),
      nodes: d.tumor.countNodes(s),
      sites: {
        breast: 1,
        nodes: sstep(s, 1.6, 2),
        bone: sstep(meta, 0.3, 0.45),
        lungs: sstep(meta, 0.45, 0.6),
        liver: sstep(meta, 0.65, 0.8),
        brain: sstep(meta, 0.85, 1),
      },
    })
  }

  get tagStep() {
    return 200 + this.round
  }

  private registerTags() {
    const { tumor, meta, tags, world } = this.d
    const ws = world.scene
    tags.add(ws, tumor.anchors.tumor, 'Tumeur', [200, 201, 202, 203, 204], '#FF2E4D', -1)
    tags.add(ws, tumor.anchors.axilla, 'Ganglions axillaires', [202, 203, 204], '#3DFFA8')
    tags.add(ws, tumor.anchors.supra, 'Ganglions sus-claviculaires', [203, 204], '#3DFFA8')
    tags.add(ws, tumor.anchors.internal, 'Chaîne mammaire interne', [203], '#3DFFA8', -1)
    tags.add(ws, meta.anchors.lungs, 'Poumons', [204], '#FF2E4D', -1)
    tags.add(ws, meta.anchors.liver, 'Foie', [204], '#FF2E4D', -1)
    tags.add(ws, meta.anchors.bone, 'Os', [204], '#FF2E4D')
    tags.add(ws, meta.anchors.brain, 'Cerveau', [204], '#FF2E4D')
  }
}

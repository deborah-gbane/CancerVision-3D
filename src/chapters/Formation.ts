/**
 * Chapitre 2 — Comment le cancer apparaît
 * ------------------------------------------------------------------
 * Orchestration des 8 étapes :
 *  - entrée : zoom continu sein → lobule → canal, l'iris du microscope se
 *    referme, la scène cellulaire prend le relais, l'iris se rouvre ;
 *  - étapes 1-7 : la scène cellulaire interpole ses paramètres vers la cible
 *    de l'étape (réversible : Précédent marche aussi bien que Suivant) ;
 *  - étape 8 : retour au corps-hologramme pour suivre les métastases.
 *
 * Une seule transition à la fois : un clic pendant un vol est mémorisé
 * et exécuté à la fin (on ne perd pas l'intention de l'utilisateur).
 */
import * as THREE from 'three'
import gsap from 'gsap'
import { FORMATION_STEPS } from '../content/formation'
import { type FormationParams, MICRO_TAGS, MM_PER_MICRO_UNIT, type MicroScene, ZERO_PARAMS } from '../scenes/MicroScene'
import type { Metastasis } from '../scenes/Metastasis'
import type { ScannerScene } from '../scenes/ScannerScene'
import { type CameraDirector, SHOTS, type Shot } from '../core/CameraDirector'
import { LEFT_BREAST, MM_PER_UNIT } from '../anatomy/torsoMath'
import { SCOPE_MICRO, SCOPE_OPEN, type Scope } from '../ui/Scope'
import type { StepPanel } from '../ui/StepPanel'
import type { Tags } from '../ui/Tags'
import type { HUD } from '../ui/HUD'

export type SceneKind = 'macro' | 'micro' | 'receptor'

export interface FormationDeps {
  world: ScannerScene
  micro: MicroScene
  meta: Metastasis
  director: CameraDirector
  scope: Scope
  panel: StepPanel
  tags: Tags
  hud: HUD
  say: (text: string) => void
  setScene: (kind: SceneKind) => void
  isReducedMotion: () => boolean
}

/** Paramètres cibles de chaque étape (cumulatifs). */
const T = (p: Partial<FormationParams>): FormationParams => ({ ...ZERO_PARAMS, ...p })
const TARGETS: FormationParams[] = [
  T({}),
  T({ mutate: 1, dna: 1 }),
  T({ mutate: 1, hyper: 1 }),
  T({ mutate: 1, hyper: 1, atypia: 1 }),
  T({ mutate: 1, hyper: 1, atypia: 1, insitu: 1 }),
  T({ mutate: 1, hyper: 1, atypia: 1, insitu: 1, crack: 1, invade: 1 }),
  T({ mutate: 1, hyper: 1, atypia: 1, insitu: 1, crack: 1, invade: 1, angio: 1 }),
  T({ mutate: 1, hyper: 1, atypia: 1, insitu: 1, crack: 1, invade: 1, angio: 1, meta: 1 }),
]

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const MICRO_SHOTS: Shot[] = [
  { position: V(1.5, 4.2, 16), target: V(0, -0.5, -1.2) },
  { position: V(1.8, 1.2, 14), target: V(0, -0.2, 1.6) },
  { position: V(2, 2.4, 12.5), target: V(0.2, -1.4, -1) },
  { position: V(2.2, 0.4, 11.5), target: V(0.6, -1.7, -1) },
  { position: V(-1.5, 0.8, 15), target: V(0.5, -0.5, -0.8) },
  { position: V(3.6, -4.4, 11.5), target: V(1, -3.8, -2) },
  { position: V(7.5, -3.8, 16), target: V(2, -4.8, -2.6) },
]
const META_SHOT: Shot = { position: V(2.6, 1.7, 10.8), target: V(0.15, 0.85, 0.2) }

export class Formation {
  step = 1
  where: SceneKind = 'macro'
  active = false
  readonly params: FormationParams = { ...ZERO_PARAMS }
  busy = false
  private pending: number | null = null
  private readonly d: FormationDeps
  private readonly mag = { v: 1 }

  constructor(deps: FormationDeps) {
    this.d = deps
    this.registerTags()
  }

  private get reduced() {
    return this.d.isReducedMotion()
  }

  /** Étape demandée en dernier (celle en attente si une transition est en cours). */
  get goal() {
    return this.pending ?? this.step
  }

  /** Plan rapproché sur un canal du sein détaillé (point de bascule macro ↔ micro). */
  private ductShot(): Shot {
    const target = this.d.world.layers.byId.L5.anchor.getWorldPosition(new THREE.Vector3())
    return { position: target.clone().addScaledVector(LEFT_BREAST.normal, 0.42).add(V(0.04, 0.05, 0)), target }
  }

  private setMag(v: number, duration: number) {
    gsap.to(this.mag, {
      v,
      duration: this.reduced ? 0 : duration,
      ease: 'power2.in',
      onUpdate: () => this.d.scope.setMagnification(`×${Math.round(this.mag.v)}`),
    })
  }

  /* ================================================================ */
  async enter() {
    const d = this.d
    this.active = true
    this.busy = true
    this.step = 1
    Object.assign(this.params, ZERO_PARAMS)
    d.panel.show(1)
    d.panel.setVisible(true)

    // 1. sein → lobule → canal : la caméra plonge, le champ se resserre
    d.say('Zoom : du sein vers un lobule…')
    d.scope.setMagnification('×1')
    this.mag.v = 1
    this.setMag(40, 2.4)
    void d.scope.to(34, 'vmin', 2.4)
    setTimeout(() => this.where === 'macro' && d.say('… puis dans un canal galactophore.'), this.reduced ? 0 : 1300)
    await d.director.flyTo(this.ductShot(), 2.4, 'power2.in')

    // 2. bascule sous l'iris fermé
    await d.scope.to(0, 'vmin', 0.45, 'power2.in')
    this.where = 'micro'
    d.setScene('micro')
    d.scope.setReticle(true)
    d.director.jumpTo({ position: V(0, 12, 70), target: V(0, -0.5, -1.2) })

    // 3. arrivée au niveau cellulaire
    this.setMag(400, 2.4)
    void d.scope.to(SCOPE_MICRO, 'vmin', 1.1, 'power2.out')
    await d.director.flyTo(MICRO_SHOTS[0], 2.6, 'power3.out')
    d.say(FORMATION_STEPS[0].title)
    this.finish()
  }

  /** Termine en accéléré le mouvement en cours : on ne quitte jamais le chapitre au milieu d'un changement d'échelle. */
  private async settle() {
    this.pending = null
    gsap.globalTimeline.timeScale(8)
    while (this.busy) await new Promise((r) => setTimeout(r, 30))
    gsap.globalTimeline.timeScale(1)
  }

  async exit() {
    const d = this.d
    await this.settle()
    this.busy = true
    d.panel.setVisible(false)
    if (this.where === 'micro') {
      await d.scope.to(0, 'vmin', 0.45, 'power2.in')
      d.setScene('macro')
      this.where = 'macro'
      d.scope.setReticle(false)
      d.director.jumpTo(this.ductShot())
    }
    gsap.killTweensOf(this.params)
    Object.assign(this.params, ZERO_PARAMS)
    gsap.to(d.world.layers, { innerReveal: 1, skinRealism: 1, duration: this.reduced ? 0 : 1.2 })
    void d.scope.to(SCOPE_OPEN, 'vmax', 1.1, 'power2.out')
    await d.director.flyTo(SHOTS.breast(), 2.4, 'power2.out')
    this.active = false
    this.busy = false
  }

  /* ================================================================ */
  async go(step: number) {
    step = THREE.MathUtils.clamp(step, 1, 8)
    if (!this.active || step === this.step) return
    if (this.busy) {
      this.pending = step
      return
    }
    this.busy = true
    const d = this.d
    this.step = step
    d.panel.show(step)
    d.say(FORMATION_STEPS[step - 1].title)

    if (step === 8 && this.where === 'micro') {
      await this.toMacro()
    } else if (step < 8 && this.where === 'macro') {
      await this.toMicro(MICRO_SHOTS[step - 1])
    } else {
      void d.director.flyTo(MICRO_SHOTS[step - 1], 2.2)
      this.tweenParams(step)
    }
    this.finish()
  }

  /** Rejoue l'étape courante depuis l'état de l'étape précédente. */
  replay() {
    if (!this.active || this.busy) return
    Object.assign(this.params, TARGETS[Math.max(0, this.step - 2)])
    if (this.step === 2) this.params.dna = 0
    this.tweenParams(this.step)
  }

  private tweenParams(step: number, delay = 0) {
    gsap.to(this.params, {
      ...TARGETS[step - 1],
      duration: this.reduced ? 0 : step === 8 ? 5 : 2.8,
      delay: this.reduced ? 0 : delay,
      ease: step === 8 ? 'none' : 'power2.inOut',
      overwrite: true,
    })
  }

  private async toMicro(shot: Shot) {
    const d = this.d
    gsap.to(d.world.layers, { innerReveal: 1, skinRealism: 1, duration: 0.4 })
    void d.director.flyTo(this.ductShot(), 1.4, 'power2.in')
    await d.scope.to(0, 'vmin', 1.4, 'power2.in')
    this.where = 'micro'
    d.setScene('micro')
    d.scope.setReticle(true)
    d.scope.setMagnification('×400')
    d.director.jumpTo({ position: shot.position.clone().multiplyScalar(2.5), target: shot.target })
    this.tweenParams(this.step)
    void d.scope.to(SCOPE_MICRO, 'vmin', 1, 'power2.out')
    await d.director.flyTo(shot, 1.8, 'power3.out')
  }

  private async toMacro() {
    const d = this.d
    await d.scope.to(0, 'vmin', 0.6, 'power2.in')
    this.where = 'macro'
    d.setScene('macro')
    d.scope.setReticle(false)
    d.director.jumpTo(this.ductShot())
    // le sein s'estompe pour laisser voir la tumeur et les voies de dissémination
    gsap.to(d.world.layers, { innerReveal: 0.22, skinRealism: 0.3, duration: this.reduced ? 0 : 1.2 })
    void d.scope.to(SCOPE_OPEN, 'vmax', 1.2, 'power2.out')
    await d.director.flyTo(META_SHOT, 3, 'power2.inOut')
    this.tweenParams(8)
  }

  private finish() {
    this.busy = false
    if (this.pending !== null) {
      const p = this.pending
      this.pending = null
      void this.go(p)
    }
  }

  /* ================================================================ */
  update(time: number) {
    const d = this.d
    if (!this.active) return
    if (this.where === 'micro') d.micro.update(this.params, time, this.step, this.reduced)
    else d.meta.update(this.params.meta, time, this.reduced)
    d.hud.setOptics(this.where === 'micro' ? MM_PER_MICRO_UNIT : MM_PER_UNIT, this.where === 'macro')
  }

  private registerTags() {
    const { micro, meta, tags, world } = this.d
    const ms = micro.scene
    const pink = '#F49AC1'
    const gold = '#FFC857'
    const red = '#FF2E4D'
    tags.add(ms, MICRO_TAGS.epithelium, 'Cellules épithéliales', [1], pink)
    tags.add(ms, MICRO_TAGS.membrane, 'Membrane basale', [1], gold)
    tags.add(ms, MICRO_TAGS.myo, 'Cellules myoépithéliales', [1], '#C9B6FF')
    tags.add(ms, MICRO_TAGS.lumen, 'Lumière du canal', [1], '#7DF9FF')
    tags.add(ms, micro.helixAnchors.brca, 'BRCA1 / BRCA2 : réparation de l’ADN', [2], red)
    tags.add(ms, micro.helixAnchors.her2, 'HER2 : amplification', [2], gold)
    tags.add(ms, micro.helixAnchors.nucleus, 'Noyau de la cellule mutée', [2], '#9B7BFF', -1)
    tags.add(ms, MICRO_TAGS.hyper, 'Cellules en excès', [3], pink)
    tags.add(ms, MICRO_TAGS.atypia, 'Noyaux gros, sombres, irréguliers', [4], '#9B7BFF')
    tags.add(ms, MICRO_TAGS.intact, 'Membrane basale intacte', [5], gold, -1)
    tags.add(ms, MICRO_TAGS.filled, 'Canal rempli de cellules anormales', [5], red)
    tags.add(ms, MICRO_TAGS.crack, 'Rupture de la membrane', [6], gold)
    tags.add(ms, MICRO_TAGS.fat, 'Tissu adipeux envahi', [6], '#F3DE9A', -1)
    tags.add(ms, MICRO_TAGS.vessels, 'Nouveaux vaisseaux (VEGF)', [7], '#FF3B4E')
    const ws = world.scene
    tags.add(ws, meta.anchors.tumor, 'Tumeur primitive', [8], red)
    tags.add(ws, meta.anchors.nodes, 'Ganglions axillaires', [8], '#3DFFA8')
    tags.add(ws, meta.anchors.lungs, 'Poumons', [8], red, -1)
    tags.add(ws, meta.anchors.liver, 'Foie', [8], red, -1)
    tags.add(ws, meta.anchors.bone, 'Os', [8], red)
    tags.add(ws, meta.anchors.brain, 'Cerveau', [8], red)
  }
}

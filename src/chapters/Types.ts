/**
 * Chapitre 3 — Types de cancer
 * ------------------------------------------------------------------
 * Chaque type est montré là où il se distingue le mieux :
 *   1. canalaire in situ    → échelle cellulaire : canal rempli, membrane intacte
 *   2. canalaire infiltrant → échelle cellulaire : masse cohésive, membrane rompue, néo-vaisseaux
 *   3. lobulaire infiltrant → lobule : acini remplis, cellules isolées « en file indienne »
 *   4. inflammatoire        → échelle anatomique : rougeur, peau d'orange, lymphatiques dermiques bouchés
 *   5. triple négatif       → vue « récepteurs » : comparaison des profils RE / RP / HER2
 * Les changements d'échelle passent sous l'iris du microscope (aucune coupure visible).
 */
import * as THREE from 'three'
import gsap from 'gsap'
import { CANCER_TYPES, type ReceptorProfile } from '../content/types'
import { type FormationParams, LOBULE_CENTER, MICRO_TAGS, MM_PER_MICRO_UNIT, type MicroScene, ZERO_PARAMS } from '../scenes/MicroScene'
import { MM_PER_RECEPTOR_UNIT, PROFILE_LEVELS, type ReceptorLevels, type ReceptorScene } from '../scenes/ReceptorScene'
import type { Inflammation } from '../scenes/Inflammation'
import type { ScannerScene } from '../scenes/ScannerScene'
import { type CameraDirector, SHOTS, type Shot } from '../core/CameraDirector'
import { BREAST, MM_PER_UNIT, breastPolar } from '../anatomy/torsoMath'
import { SCOPE_MICRO, SCOPE_OPEN, type Scope } from '../ui/Scope'
import type { TypesPanel } from '../ui/TypesPanel'
import type { Tags } from '../ui/Tags'
import type { HUD } from '../ui/HUD'
import type { SceneKind } from './Formation'

export interface TypesDeps {
  world: ScannerScene
  micro: MicroScene
  receptor: ReceptorScene
  inflammation: Inflammation
  director: CameraDirector
  scope: Scope
  panel: TypesPanel
  tags: Tags
  hud: HUD
  say: (text: string) => void
  setScene: (kind: SceneKind) => void
  isReducedMotion: () => boolean
}

interface View {
  scene: SceneKind
  shot: () => Shot
  params?: Partial<FormationParams>
  inflam?: number
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const INSITU = { mutate: 1, hyper: 1, atypia: 1, insitu: 1 }
const VIEWS: View[] = [
  { scene: 'micro', params: INSITU, shot: () => ({ position: V(-1.5, 2.6, 15), target: V(0.5, -0.5, -0.8) }) },
  { scene: 'micro', params: { ...INSITU, crack: 1, invade: 1, angio: 1 }, shot: () => ({ position: V(6.5, -3.2, 15.5), target: V(1.5, -4.2, -2.2) }) },
  {
    scene: 'micro',
    params: { lobular: 1 },
    shot: () => {
      const target = LOBULE_CENTER.clone().add(V(0.6, -0.4, 0))
      return { position: target.clone().add(V(-2, 3, 14)), target }
    },
  },
  {
    scene: 'macro',
    inflam: 1,
    // plus près que le plan anatomique : la peau d'orange doit se voir
    shot: () => {
      const b = SHOTS.breast()
      return { position: b.position.clone().lerp(b.target, 0.4), target: b.target }
    },
  },
  { scene: 'receptor', shot: () => ({ position: V(3.6, 2, 14.5), target: V(0, 0, 0) }) },
]

export class Types {
  index = 1
  where: SceneKind = 'macro'
  active = false
  readonly params: FormationParams = { ...ZERO_PARAMS }
  readonly fx = { inflam: 0 }
  readonly receptors: ReceptorLevels = { ...PROFILE_LEVELS.tn }
  busy = false
  private pending: number | null = null
  private readonly d: TypesDeps

  constructor(deps: TypesDeps) {
    this.d = deps
    this.registerTags()
  }

  private get reduced() {
    return this.d.isReducedMotion()
  }

  /** Type demandé en dernier (celui en attente si une transition est en cours). */
  get goal() {
    return this.pending ?? this.index
  }

  async enter() {
    this.active = true
    this.index = 0
    this.d.panel.resetProfile()
    this.d.panel.setVisible(true)
    await this.go(1)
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
    gsap.to(this.fx, { inflam: 0, duration: this.reduced ? 0 : 0.8 })
    if (this.where !== 'macro') await this.swap('macro', SHOTS.breast())
    else await d.director.flyTo(SHOTS.breast(), 1.6)
    gsap.killTweensOf(this.params)
    Object.assign(this.params, ZERO_PARAMS)
    this.active = false
    this.busy = false
  }

  async go(index: number) {
    index = THREE.MathUtils.clamp(index, 1, CANCER_TYPES.length)
    if (!this.active || index === this.index) return
    if (this.busy) {
      this.pending = index
      return
    }
    this.busy = true
    const d = this.d
    this.index = index
    const view = VIEWS[index - 1]
    d.panel.show(index)
    d.say(CANCER_TYPES[index - 1].name)

    // l'inflammation ne concerne que le type 4
    gsap.to(this.fx, { inflam: 0, duration: this.reduced ? 0 : 0.6, overwrite: true })
    if (view.scene !== this.where) {
      if (view.scene === 'micro') this.resetParams() // on arrive sur un tissu « neuf » qui évolue sous nos yeux
      await this.swap(view.scene, view.shot())
    } else {
      void d.director.flyTo(view.shot(), 2.2)
    }
    this.animate(view)
    this.finish()
  }

  /** Rejoue l'animation du type courant depuis un tissu sain. */
  replay() {
    if (!this.active || this.busy) return
    const view = VIEWS[this.index - 1]
    if (view.scene === 'micro') this.resetParams()
    if (view.inflam) this.fx.inflam = 0
    if (view.scene === 'receptor') Object.assign(this.receptors, PROFILE_LEVELS.luminal)
    this.animate(view)
  }

  setProfile(p: ReceptorProfile) {
    gsap.to(this.receptors, { ...PROFILE_LEVELS[p], duration: this.reduced ? 0 : 1.6, ease: 'power2.inOut', overwrite: true })
  }

  private resetParams() {
    gsap.killTweensOf(this.params)
    Object.assign(this.params, ZERO_PARAMS)
  }

  private animate(view: View) {
    const dur = this.reduced ? 0 : 3
    if (view.scene === 'micro') gsap.to(this.params, { ...ZERO_PARAMS, ...view.params, duration: dur, ease: 'power2.inOut', overwrite: true })
    if (view.inflam) gsap.to(this.fx, { inflam: view.inflam, duration: dur, delay: this.reduced ? 0 : 0.6, ease: 'power1.inOut', overwrite: true })
    if (view.scene === 'receptor') this.setProfile(this.d.panel.currentProfile)
  }

  /** Changement d'échelle sous l'iris fermé. */
  private async swap(to: SceneKind, landing: Shot) {
    const d = this.d
    const closed = to !== 'macro'
    await d.scope.to(0, 'vmin', 0.55, 'power2.in')
    this.where = to
    d.setScene(to)
    d.scope.setReticle(closed)
    d.scope.setMagnification(to === 'receptor' ? '×1000' : '×400')
    const back = landing.position.clone().sub(landing.target).multiplyScalar(2.2).add(landing.target)
    d.director.jumpTo({ position: back, target: landing.target })
    void d.scope.to(closed ? SCOPE_MICRO : SCOPE_OPEN, closed ? 'vmin' : 'vmax', 1, 'power2.out')
    await d.director.flyTo(landing, 1.8, 'power3.out')
  }

  private finish() {
    this.busy = false
    if (this.pending !== null) {
      const p = this.pending
      this.pending = null
      void this.go(p)
    }
  }

  update(time: number) {
    const d = this.d
    if (!this.active) return
    if (this.where === 'micro') d.micro.update(this.params, time, 0, this.reduced)
    else if (this.where === 'receptor') d.receptor.update(this.receptors, time, this.reduced)
    d.hud.setOptics(this.where === 'micro' ? MM_PER_MICRO_UNIT : this.where === 'receptor' ? MM_PER_RECEPTOR_UNIT : MM_PER_UNIT, this.where === 'macro')
  }

  /** Identifiant d'étiquettes du type courant (101 → 105, distinct des étapes du chapitre 2). */
  get tagStep() {
    return 100 + this.index
  }

  private registerTags() {
    const { micro, receptor, inflammation, tags, world } = this.d
    const ms = micro.scene
    tags.add(ms, MICRO_TAGS.intact, 'Membrane basale intacte', [101], '#FFC857', -1)
    tags.add(ms, MICRO_TAGS.filled, 'Canal rempli de cellules anormales', [101], '#FF2E4D')
    tags.add(ms, MICRO_TAGS.crack, 'Membrane franchie', [102], '#FFC857')
    tags.add(ms, MICRO_TAGS.vessels, 'Néo-vaisseaux', [102], '#FF3B4E')
    tags.add(ms, MICRO_TAGS.fat, 'Masse dans le tissu adipeux', [102], '#F3DE9A', -1)
    tags.add(ms, micro.lobuleAnchors.acinus, 'Acini du lobule remplis', [103], '#F49AC1', -1)
    tags.add(ms, micro.lobuleAnchors.chain, 'Cellules isolées « en file indienne »', [103], '#FF2E4D', -1)
    tags.add(world.scene, inflammation.anchor, 'Lymphatiques de la peau bouchés', [104], '#FF2E4D')
    tags.add(world.scene, breastPolar(BREAST.R * 0.75, 2.4, 1.02), 'Peau d’orange, rougeur', [104], '#FFB0A0', -1)
    const rs = receptor.scene
    tags.add(rs, receptor.anchors.her2, 'Récepteurs HER2 (membrane)', [105], '#FFC857')
    tags.add(rs, receptor.anchors.er, 'Récepteurs RE / RP (noyau)', [105], '#00E5FF')
    tags.add(rs, receptor.anchors.cell, 'Cellule tumorale', [105], '#FF9EC4', -1)
  }
}

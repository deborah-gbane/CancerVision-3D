/**
 * Chapitre 9 — Parcours de soins : de la consultation au suivi.
 * Chaque étape a sa mise en scène 3D (CareFX) et sa narration documentaire.
 */
import * as THREE from 'three'
import gsap from 'gsap'
import type { Chapter, ChapterDeps, SkinRequest, TumorRequest } from './Chapter'
import { SHOTS, type Shot } from '../core/CameraDirector'
import { CARE_STEPS } from '../content/care'
import { CareFX, type CareParams, ZERO_CARE } from '../scenes/CareJourney3D'
import { Ultrasound } from '../scenes/Prevention3D'
import { CarePanel } from '../ui/ChapterPanels'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export class Care implements Chapter {
  active = false
  index = 0
  readonly p: CareParams = { ...ZERO_CARE }
  private readonly fx = new CareFX()
  private readonly probe = new Ultrasound()
  private readonly d: ChapterDeps
  readonly panel: CarePanel
  private tl: gsap.core.Timeline | null = null

  constructor(d: ChapterDeps) {
    this.d = d
    this.panel = new CarePanel(d.ui)
    this.panel.onGo = (i) => this.go(i)
    d.world.scene.add(this.fx.group, this.probe.group)
    this.probe.transform = (p) => d.world.layers.sizePoint(p)
    const ws = d.world.scene
    d.tags.add(ws, this.fx.tumorCenter, 'Lésion', [900, 901, 902], '#FF2E4D', -1)
    d.tags.add(ws, this.fx.tumorCenter, 'Marge de tissu sain', [904], '#3DFFA8', -1)
    d.tags.add(ws, this.fx.sentinelPos, 'Ganglion sentinelle', [904], '#7DB4FF')
    d.tags.add(ws, this.fx.tumorCenter, 'Zone traitée', [905], '#FFC857', -1)
    d.tags.add(ws, V(0.18, 0.95, 0.15), 'Traitement dans tout le corps', [906], '#7DF9FF', -1)
  }

  private shot(i: number): Shot {
    const b = SHOTS.breast()
    if (CARE_STEPS[i].id === 'rcp' || CARE_STEPS[i].id === 'treatments') return { position: V(2.4, 1.6, 10), target: V(0.3, 0.8, 0.3) }
    if (CARE_STEPS[i].id === 'radio') return { position: V(0.6, 2.2, 8.5), target: V(0.4, 0.7, 0.6) }
    return { position: b.position.clone().lerp(b.target, 0.25), target: b.target }
  }

  go(i: number) {
    this.index = THREE.MathUtils.clamp(i, 0, CARE_STEPS.length - 1)
    const id = CARE_STEPS[this.index].id
    this.panel.show(this.index)
    this.d.say(CARE_STEPS[this.index].title)
    const reduced = this.d.isReducedMotion()
    const dur = reduced ? 0 : 1.4
    this.tl?.kill()
    const tl = gsap.timeline()
    this.tl = tl
    const target: Partial<CareParams> = { ...ZERO_CARE }
    if (id === 'biopsy') target.needle = 1
    if (id === 'radio') Object.assign(target, { removed: 1, beams: 1, scar: 0.5 })
    if (id === 'treatments') Object.assign(target, { removed: 1, drugs: 1, scar: 0.6 })
    if (id === 'followup') Object.assign(target, { removed: 1, scar: 1 })
    if (id === 'surgery') {
      // marge et ganglion sentinelle repérés, puis exérèse
      tl.to(this.p, { ...ZERO_CARE, margin: 1, sentinel: 1, duration: dur })
      tl.to(this.p, { removed: 1, duration: reduced ? 0 : 1.6 }, reduced ? 0 : '+=2.2')
    } else tl.to(this.p, { ...target, duration: dur, ease: 'power2.inOut' })
    // peau translucide pendant les soins, réaliste au moment du suivi
    gsap.to(this.d.world.layers, { skinRealism: id === 'followup' ? 1 : 0.45, duration: dur })
    void this.d.director.flyTo(this.shot(this.index), 1.8)
  }

  async enter() {
    this.active = true
    this.panel.setVisible(true)
    this.go(0)
  }

  async exit() {
    this.active = false
    this.tl?.kill()
    Object.assign(this.p, ZERO_CARE)
    this.fx.update(this.p, false, 0)
    this.probe.update(false, 0, false)
    gsap.to(this.d.world.layers, { skinRealism: 1, duration: 1 })
    this.panel.setVisible(false)
    await this.d.director.flyTo(SHOTS.breast(), 1.4)
  }

  nav(dir: 1 | -1) {
    this.go(this.index + dir)
  }
  replay() {
    Object.assign(this.p, ZERO_CARE)
    this.go(this.index)
  }

  update(time: number) {
    if (!this.active) return
    this.fx.update(this.p, true, time)
    this.probe.update(CARE_STEPS[this.index].id === 'imaging', time, this.d.isReducedMotion())
  }

  tagStep() {
    return 900 + this.index
  }
  tumorState(): TumorRequest | null {
    if (!this.active || this.p.removed > 0.6) return null
    return { stage: 1.5, tumor: true, nodes: false }
  }
  skin(): SkinRequest | null {
    return null
  }
}

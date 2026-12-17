/**
 * Chapitres 5 à 8 : comparaison, signes d'alerte, prévention, quiz.
 * Chacun respecte le contrat `Chapter` ; l'App arbitre la tumeur et les effets de peau.
 */
import * as THREE from 'three'
import gsap from 'gsap'
import type { Chapter, ChapterDeps, SkinRequest, TumorRequest } from './Chapter'
import { SHOTS, type Shot } from '../core/CameraDirector'
import { Crust, Discharge, SkinDeformer } from '../scenes/WarningSigns'
import { Mammograph, PalpationHand, Ultrasound } from '../scenes/Prevention3D'
import { ComparePanel, PreventionPanel, QuizPanel, SignsPanel, type PreventionTab } from '../ui/ChapterPanels'
import { QUIZ, SIGNS, type SignId } from '../content/chapters58'
import type { LayerId } from '../content/layers'
import { LEFT_BREAST, breastPolar } from '../anatomy/torsoMath'
import { narrate } from '../ui/Narrator'
import { NARRATION } from '../content/narration'

const F = LEFT_BREAST
const closer = (s: Shot, k: number): Shot => ({ position: s.position.clone().lerp(s.target, k), target: s.target })

/* ================================================================== */
/* 5. Comparaison sain / malade                                        */
/* ================================================================== */
export class Compare implements Chapter {
  active = false
  private readonly d: ChapterDeps
  readonly panel: ComparePanel

  constructor(d: ChapterDeps) {
    this.d = d
    this.panel = new ComparePanel(d.ui)
    const ws = d.world.scene
    const nipple = breastPolar(0, 0, 1).addScaledVector(F.normal, 0.08)
    d.tags.add(ws, nipple.clone().setX(-nipple.x), 'Sein sain', [500], '#3DFFA8', -1)
    d.tags.add(ws, nipple, 'Sein atteint', [500], '#FF2E4D')
    d.tags.add(ws, d.stageTumor.anchors.tumor, 'Masse irrégulière (≈ 4 cm)', [500], '#FF2E4D')
    d.tags.add(ws, d.stageTumor.anchors.axilla, 'Ganglions atteints', [500], '#FF2E4D')
  }

  async enter() {
    const d = this.d
    this.active = true
    this.panel.setVisible(true)
    // peau translucide : on voit la masse et les ganglions du côté atteint
    gsap.to(d.world.layers, { skinRealism: 0.5, duration: 1.2 })
    d.say('Sein droit sain, sein gauche atteint')
    await d.director.flyTo({ position: new THREE.Vector3(0.2, 1.3, 8.2), target: new THREE.Vector3(0, 0.7, 0.75) }, 1.8)
  }

  async exit() {
    this.active = false
    this.d.deformer.update({ dimple: 0, nipple: 0, shape: 0 })
    gsap.to(this.d.world.layers, { skinRealism: 1, duration: 1 })
    this.panel.setVisible(false)
    await this.d.director.flyTo(SHOTS.breast(), 1.4)
  }

  update() {
    if (!this.active) return
    // signes visibles du côté atteint : fossette et mamelon légèrement rétracté
    this.d.deformer.update({ dimple: 0.7, nipple: 0.45, shape: 0 })
  }

  tagStep() {
    return 500
  }
  tumorState(): TumorRequest | null {
    return this.active ? { stage: 2.4, tumor: true, nodes: true } : null
  }
  skin(): SkinRequest | null {
    return this.active ? { v: 0.45, red: 0.12 } : null
  }
}

/* ================================================================== */
/* 6. Signes d'alerte                                                  */
/* ================================================================== */
type SignParams = Record<SignId, number>
const ZERO_SIGNS: SignParams = { lump: 0, dimple: 0, nipple: 0, discharge: 0, orange: 0, redness: 0, node: 0, shape: 0, wound: 0 }

export class Signs implements Chapter {
  active = false
  index = 0
  readonly p: SignParams = { ...ZERO_SIGNS }
  private readonly discharge: Discharge
  private readonly crust: Crust
  private readonly d: ChapterDeps
  readonly panel: SignsPanel

  constructor(d: ChapterDeps) {
    this.d = d
    this.panel = new SignsPanel(d.ui)
    this.panel.onPick = (i) => this.go(i)
    this.discharge = new Discharge(d.world.layers)
    this.crust = new Crust(d.world.layers)
    const ws = d.world.scene
    const n = F.normal
    d.tags.add(ws, d.stageTumor.anchors.tumor, 'Masse dure, indolore', [600], '#FF2E4D')
    d.tags.add(ws, SkinDeformer.dimplePoint(), 'Fossette : la peau est tirée', [601], '#FFB0A0')
    d.tags.add(ws, breastPolar(0, 0, 1).addScaledVector(n, 0.02), 'Mamelon rentré', [602], '#FFB0A0', -1)
    d.tags.add(ws, breastPolar(0.2, -Math.PI / 2 + 0.15, 1), 'Écoulement spontané', [603], '#FFE29A')
    d.tags.add(ws, breastPolar(0.4, 2.4, 1.02), 'Pores creusés, peau épaissie', [604], '#FFB0A0', -1)
    d.tags.add(ws, breastPolar(0.35, -2.2, 1.02), 'Rougeur étendue, chaleur', [605], '#FF2E4D', -1)
    d.tags.add(ws, d.stageTumor.anchors.axilla, 'Ganglion dur sous le bras', [606], '#FF2E4D')
    d.tags.add(ws, breastPolar(Math.hypot(SkinDeformer.BULGE.u, SkinDeformer.BULGE.v), Math.atan2(SkinDeformer.BULGE.v, SkinDeformer.BULGE.u), 1.02), 'Contour modifié', [607], '#FFB0A0')
    d.tags.add(ws, breastPolar(0.15, 0.5, 1.02), 'Croûtes, plaie qui ne guérit pas', [608], '#FF2E4D')
  }

  private shot(id: SignId): Shot {
    const b = SHOTS.breast()
    if (id === 'node') return { position: new THREE.Vector3(4.4, 2.6, 6.8), target: new THREE.Vector3(1.05, 1.25, 0.55) }
    if (id === 'nipple' || id === 'discharge') {
      const t = breastPolar(0, 0, 1)
      return { position: t.clone().addScaledVector(F.tangent, 2.4).addScaledVector(F.normal, 2).add(new THREE.Vector3(0, -0.2, 0)), target: t }
    }
    if (id === 'wound') {
      const t = breastPolar(0, 0, 1)
      return { position: t.clone().addScaledVector(F.normal, 2.3).addScaledVector(F.tangent, 0.5), target: t }
    }
    if (id === 'dimple') {
      const t = SkinDeformer.dimplePoint()
      return { position: t.clone().addScaledVector(F.normal, 2.6).addScaledVector(F.tangent, 1.2).add(new THREE.Vector3(0, -0.9, 0)), target: t }
    }
    return closer(b, 0.3)
  }

  go(i: number) {
    this.index = THREE.MathUtils.clamp(i, 0, SIGNS.length - 1)
    const id = SIGNS[this.index].id
    this.panel.show(this.index)
    this.d.say(SIGNS[this.index].title)
    gsap.to(this.p, { ...ZERO_SIGNS, [id]: 1, duration: this.d.isReducedMotion() ? 0 : 1.6, ease: 'power2.inOut', overwrite: true })
    void this.d.director.flyTo(this.shot(id), 1.8)
  }

  async enter() {
    this.active = true
    this.panel.setVisible(true)
    gsap.to(this.d.world.layers, { innerReveal: 0.35, duration: 1 })
    this.go(0)
  }

  async exit() {
    this.active = false
    gsap.killTweensOf(this.p)
    Object.assign(this.p, ZERO_SIGNS)
    this.d.deformer.update({ dimple: 0, nipple: 0, shape: 0 })
    this.discharge.update(0, 0)
    this.crust.update(0)
    this.panel.setVisible(false)
    gsap.to(this.d.world.layers, { innerReveal: 1, duration: 1 })
    await this.d.director.flyTo(SHOTS.breast(), 1.4)
  }

  nav(dir: 1 | -1) {
    this.go(this.index + dir)
  }
  replay() {
    Object.assign(this.p, ZERO_SIGNS)
    this.go(this.index)
  }

  update(time: number) {
    if (!this.active) return
    this.d.deformer.update({ dimple: this.p.dimple, nipple: this.p.nipple, shape: this.p.shape })
    this.discharge.update(this.p.discharge, time)
    this.crust.update(this.p.wound)
  }

  tagStep() {
    return 600 + this.index
  }
  tumorState(): TumorRequest | null {
    if (!this.active) return null
    if (this.p.node > 0.02) return { stage: 2.4, tumor: false, nodes: true }
    if (this.p.lump > 0.02) return { stage: 0.6 + 0.8 * this.p.lump, tumor: true, nodes: false }
    return null
  }
  skin(): SkinRequest | null {
    if (!this.active) return null
    return { v: Math.max(this.p.orange * 0.75, this.p.redness * 0.6), red: Math.max(this.p.redness, this.p.orange * 0.12) }
  }
}

/* ================================================================== */
/* 7. Prévention et dépistage                                          */
/* ================================================================== */
const TAB_ORDER: PreventionTab[] = ['palpation', 'mammo', 'echo', 'risk', 'screening', 'where']

export class Prevention implements Chapter {
  active = false
  private readonly hand = new PalpationHand()
  private readonly mammo = new Mammograph()
  private readonly echo = new Ultrasound()
  private echoTimer = 0
  private readonly compress = { v: 0 }
  private captureId = 0
  private readonly d: ChapterDeps
  readonly panel: PreventionPanel
  private readonly ct = { scale: new THREE.Vector3(), offset: new THREE.Vector3() }

  constructor(d: ChapterDeps) {
    this.d = d
    this.panel = new PreventionPanel(d.ui)
    d.world.scene.add(this.hand.group, this.mammo.group, this.echo.group)
    this.hand.transform = (p) => d.world.layers.sizePoint(p)
    this.echo.transform = (p) => d.world.layers.sizePoint(p)
    this.panel.onTab = (t) => this.setTab(t)
    this.panel.onPattern = (p) => (this.hand.pattern = p)
    this.panel.onCapture = () => this.capture()
    this.panel.onAnomaly = () => setTimeout(() => this.capture(), 60)
    this.panel.onPalpMode = (m) => this.setPalpMode(m)
    this.panel.onPalpReset = () => {
      this.hand.resetExercise()
      this.announced = false
      this.panel.setCoverage(0)
    }
    this.hand.onCoverage = (r) => {
      this.panel.setCoverage(r)
      if (r >= 0.9 && !this.announced) {
        this.announced = true
        narrate(NARRATION.prevention.coverageDone)
      }
    }
    this.hand.onLumpFound = () => {
      this.panel.setFound()
      d.say('Zone plus ferme sous les doigts')
      d.toast('Anomalie trouvée')
      narrate(NARRATION.prevention.lumpFound)
    }
  }

  private announced = false
  private readonly ray = new THREE.Raycaster()

  /** Autopalpation interactive : la personne palpe (webcam ou souris). */
  get interactive() {
    return this.active && this.tab === 'palpation' && this.panel.palpMode === 'you'
  }

  /** Ouvre directement l'autopalpation « À vous ». */
  startInteractive() {
    if (this.tab !== 'palpation') this.setTab('palpation')
    if (this.panel.palpMode !== 'you') {
      this.panel.palpMode = 'you'
      this.panel.show('palpation')
      this.setPalpMode('you')
    }
  }

  private setPalpMode(m: 'demo' | 'you') {
    this.hand.interactive = m === 'you'
    this.hand.setInput(null)
    this.hand.resetExercise()
    this.announced = false
    // en mode « À vous », glisser sur le sein palpe au lieu de faire tourner la vue
    this.d.director.controls.enabled = m !== 'you'
    if (m === 'you') {
      this.d.store.toggleMode('cinematic', false)
      void this.d.director.flyTo({ position: breastPolar(0, 0, 1).addScaledVector(F.normal, 5.2).add(new THREE.Vector3(-0.4, 0.5, 0)), target: breastPolar(0, 0, 0.6) }, 1.4)
    }
  }

  /** Point de la peau sous un point de l'écran (NDC) → (u, v) du sein, ou null. */
  private skinUV(ndc: { x: number; y: number }): { u: number; v: number } | null {
    const skin = this.d.world.layers.byId.L1.group.getObjectByName('L1_Peau_Surface')
    if (!skin) return null
    this.ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), this.d.camera)
    const hit = this.ray.intersectObject(skin, false)[0]
    if (!hit) return null
    const rel = hit.point.clone().sub(F.center)
    return { u: rel.dot(F.tangent), v: rel.dot(F.bitangent) }
  }

  /**
   * Entrée webcam : les vraies pulpes (index, majeur, annulaire) à l'écran (NDC).
   * Chaque doigt posé sur le sein palpe exactement là où on le voit.
   */
  palpateFingers(tips: { x: number; y: number }[] | null) {
    if (!this.interactive) return
    if (!tips) return this.hand.setTouches(null)
    const uvs = tips.map((t) => this.skinUV(t)).filter((x): x is { u: number; v: number } => !!x)
    this.hand.setTouches(uvs.length ? uvs : null)
  }

  /** Entrée souris / tactile : point de l'écran (NDC), ou null quand on relâche. */
  palpateAtScreen(ndc: { x: number; y: number } | null) {
    if (!this.interactive) return
    this.hand.setInput(ndc ? this.skinUV(ndc) : null)
  }

  get tab() {
    return this.panel.tab
  }

  private mammoShot(): Shot {
    const t = this.d.world.layers.compressPivot.clone()
    return { position: t.clone().addScaledVector(F.tangent, 4.4).addScaledVector(F.normal, 2.6).add(new THREE.Vector3(0, 0.8, 0)), target: t }
  }

  setTab(t: PreventionTab) {
    const d = this.d
    const reduced = d.isReducedMotion()
    if (t !== 'palpation' && this.panel.palpMode === 'you') {
      this.panel.palpMode = 'demo'
      this.setPalpMode('demo')
    }
    this.panel.show(t)
    const id = ++this.captureId
    if (t === 'mammo') {
      void d.director.flyTo(this.mammoShot(), 1.6)
      gsap.to(this.compress, {
        v: 1,
        duration: reduced ? 0 : 2.6,
        delay: reduced ? 0 : 0.8,
        ease: 'power2.inOut',
        overwrite: true,
        onComplete: () => id === this.captureId && this.capture(),
      })
    } else {
      gsap.to(this.compress, { v: 0, duration: reduced ? 0 : 1.2, ease: 'power2.out', overwrite: true })
      const shot =
        t === 'echo'
          ? { position: breastPolar(0, 0, 1).addScaledVector(F.normal, 3.4).addScaledVector(F.tangent, -1.6).add(new THREE.Vector3(0, 1.4, 0)), target: breastPolar(0, 0, 0.7) }
          : t === 'palpation'
            ? closer(SHOTS.breast(), 0.1)
            : SHOTS.breast()
      void d.director.flyTo(shot, 1.6)
    }
  }

  /** Cliché après une frame (la tumeur éventuelle doit être en place). */
  private capture() {
    if (this.tab !== 'mammo') return
    requestAnimationFrame(() => {
      const tumor = this.panel.anomaly ? this.d.stageTumor.group : null
      const canvas = this.mammo.capture(this.d.renderer, this.d.world.layers, tumor)
      this.panel.setFilm(canvas)
      this.d.say(this.panel.anomaly ? 'Une opacité dense et des micro-calcifications apparaissent en blanc.' : 'Cliché normal : glande claire, graisse sombre.')
    })
  }

  async enter() {
    this.active = true
    this.panel.setVisible(true)
    this.setTab('palpation')
  }

  async exit() {
    this.active = false
    this.captureId++
    gsap.killTweensOf(this.compress)
    this.compress.v = 0
    this.d.world.layers.compress = 0
    this.d.stageTumor.group.scale.set(1, 1, 1)
    this.d.stageTumor.group.position.set(0, 0, 0)
    this.panel.palpMode = 'demo'
    this.setPalpMode('demo')
    this.hand.update(false, 0, false)
    this.mammo.update(false, 0, new THREE.Vector3())
    this.echo.update(false, 0, false)
    this.panel.setVisible(false)
    await this.d.director.flyTo(SHOTS.breast(), 1.4)
  }

  nav(dir: 1 | -1) {
    const i = THREE.MathUtils.clamp(TAB_ORDER.indexOf(this.tab) + dir, 0, TAB_ORDER.length - 1)
    this.setTab(TAB_ORDER[i])
  }

  update(time: number) {
    if (!this.active) return
    const layers = this.d.world.layers
    layers.compress = this.compress.v
    // la tumeur éventuelle suit la compression du sein
    layers.compressTransform(this.ct)
    this.d.stageTumor.group.scale.copy(this.ct.scale)
    this.d.stageTumor.group.position.copy(this.ct.offset)
    this.hand.cameraMode = this.panel.cameraOn
    this.hand.update(this.tab === 'palpation', time, this.d.isReducedMotion())
    this.mammo.update(this.tab === 'mammo', this.compress.v, layers.compressPivot)
    this.echo.update(this.tab === 'echo', time, this.d.isReducedMotion())
    // image échographique rafraîchie ~8 fois par seconde
    if (this.tab === 'echo' && time - this.echoTimer > 0.12) {
      this.echoTimer = time
      const c = this.panel.echoCanvas
      if (c) this.echo.render(c, this.panel.anomaly, layers.morph.L4 ?? 1)
    }
  }

  tagStep() {
    return 700 + TAB_ORDER.indexOf(this.tab)
  }
  tumorState(): TumorRequest | null {
    return this.active && this.tab === 'mammo' && this.panel.anomaly ? { stage: 1.2, tumor: true, nodes: false } : null
  }
}

/* ================================================================== */
/* 8. Quiz                                                             */
/* ================================================================== */
export class Quiz implements Chapter {
  active = false
  index = 0
  picking = false
  private answered = false
  private results: (boolean | null)[] = []
  private readonly d: ChapterDeps
  readonly panel: QuizPanel
  onSection: (s: number) => void = () => {}

  constructor(d: ChapterDeps) {
    this.d = d
    this.panel = new QuizPanel(d.ui)
    this.panel.onChoice = (i) => this.choose(i)
    this.panel.onNext = () => this.next()
    this.panel.onRestart = () => this.start()
    this.panel.onSection = (s) => this.onSection(s)
  }

  private start() {
    this.index = 0
    this.results = QUIZ.map(() => null)
    this.show()
  }

  private show() {
    const q = QUIZ[this.index]
    this.answered = false
    this.picking = q.kind === 'pick'
    // questions « à pointer » : couches écartées pour viser plus facilement, sans étiquette
    this.d.store.setExplode(this.picking ? 0.65 : 0)
    this.d.store.set({ selected: null, hovered: null })
    this.panel.question(this.index, q, this.results)
  }

  private score() {
    return this.results.filter((r) => r === true).length
  }

  choose(i: number) {
    const q = QUIZ[this.index]
    if (this.answered || q.kind !== 'choice') return
    this.answered = true
    const ok = i === q.answer
    this.results[this.index] = ok
    this.panel.markChoice(i, ok)
    this.panel.feedback(ok, q)
  }

  /** Réponse par sélection 3D (souris, tactile ou index pointé). */
  pick(layer: LayerId) {
    const q = QUIZ[this.index]
    if (!this.active || this.answered || q.kind !== 'pick') return
    this.answered = true
    this.picking = false
    const ok = layer === q.answer
    this.results[this.index] = ok
    this.d.store.set({ selected: q.answer as LayerId }) // contour sur la bonne réponse
    this.panel.feedback(ok, q, ok ? undefined : layer)
  }

  next() {
    if (this.index + 1 >= QUIZ.length) {
      this.picking = false
      this.d.store.setExplode(0)
      this.d.store.set({ selected: null })
      this.panel.result(this.score(), this.results)
      return
    }
    this.index++
    this.show()
  }

  async enter() {
    this.active = true
    this.panel.setVisible(true)
    await this.d.director.flyTo(SHOTS.breast(), 1.4)
    this.start()
  }

  async exit() {
    this.active = false
    this.picking = false
    this.d.store.setExplode(0)
    this.d.store.set({ selected: null, hovered: null })
    this.panel.setVisible(false)
  }

  update() {}
}

/**
 * Orchestrateur
 * ------------------------------------------------------------------
 * Assemble renderer, scène, post-traitement, caméra, UI, et traduit
 * les changements d'état (Store) en transitions visuelles. C'est ici
 * que vit la « machine à états » de la fusion des trois modes :
 *
 *   cinematic ─┐                 ┌─ caméra : balancement / vols
 *   anatomic  ─┼─► Store ──► App ┼─ couches : opacités, survol, étiquettes
 *   exploded  ─┘                 └─ éclatement animé + recadrage
 *
 * Aucun mode n'en annule un autre : chacun pilote un sous-système distinct.
 */
import * as THREE from 'three'
import gsap from 'gsap'
import { createStore, type Store, type ModeName } from './Store'
import { PostFX } from './PostFX'
import { AdaptiveQuality, pixelRatioFor } from './Quality'
import { CameraDirector, SHOTS } from './CameraDirector'
import { Picker } from './Picker'
import { ScannerScene } from '../scenes/ScannerScene'
import { IntroSequence } from '../scenes/IntroSequence'
import { BREAST } from '../anatomy/torsoMath'
import { LAYER_BY_ID, type LayerId } from '../content/layers'
import { SECTIONS } from '../content/sections'
import { Loader } from '../ui/Loader'
import { HUD } from '../ui/HUD'
import { Labels } from '../ui/Labels'
import { InfoPanel, LayerPanel } from '../ui/Panels'
import { Controls } from '../ui/Controls'
import { Subtitles, Toast } from '../ui/Feedback'
import { html } from '../ui/dom'
import { Scope } from '../ui/Scope'
import { Tags } from '../ui/Tags'
import { StepPanel } from '../ui/StepPanel'
import { MicroScene } from '../scenes/MicroScene'
import { Metastasis } from '../scenes/Metastasis'
import { Formation, type SceneKind } from '../chapters/Formation'
import { HandTracker, type TrackerError } from '../gestures/HandTracker'
import { GestureController } from '../gestures/GestureController'
import { GestureCalibration, GesturePanel } from '../ui/GesturePanel'
import { ReceptorScene } from '../scenes/ReceptorScene'
import { Inflammation } from '../scenes/Inflammation'
import { Types } from '../chapters/Types'
import { TypesPanel } from '../ui/TypesPanel'
import { StageTumor } from '../scenes/StageTumor'
import { Stages } from '../chapters/Stages'
import { StagesPanel } from '../ui/StagesPanel'
import { Narrator } from '../ui/Narrator'
import { Sound } from '../ui/Sound'
import { Chat } from '../ui/Chat'
import { MirrorView } from '../ui/MirrorView'
import { VoiceCommands, type VoiceAction } from '../ui/VoiceCommands'
import { NARRATION } from '../content/narration'
import { installGlossaryTooltip } from '../ui/glossary'
import { Tour } from '../chapters/Tour'
import type { Chapter } from '../chapters/Chapter'
import { Compare, Prevention, Quiz, Signs } from '../chapters/Chapters58'
import { Care } from '../chapters/Care'
import { SkinDeformer } from '../scenes/WarningSigns'
import { DARK_TONES } from '../anatomy/textures'
import { Morphology, type AgeGroup, type BreastSize } from '../anatomy/Morphology'
import { CellInspector } from '../ui/CellInspector'
import { CELLS, type CellType } from '../content/cells'

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

export class App {
  private readonly root: HTMLElement
  private readonly stage: HTMLElement
  private readonly ui: HTMLElement
  private readonly store: Store
  private readonly renderer: THREE.WebGLRenderer
  private readonly camera: THREE.PerspectiveCamera
  private readonly world = new ScannerScene()
  private readonly mobile = window.matchMedia('(pointer: coarse)').matches

  private postfx!: PostFX
  private director!: CameraDirector
  private picker!: Picker
  private intro!: IntroSequence
  private quality!: AdaptiveQuality
  private hud!: HUD
  private labels!: Labels
  private layerPanel!: LayerPanel
  private info!: InfoPanel
  private controls!: Controls
  private subtitles!: Subtitles
  private toast!: Toast
  private scope!: Scope
  private tags!: Tags
  private stepPanel!: StepPanel
  private micro!: MicroScene
  private meta!: Metastasis
  private formation!: Formation
  /** scène réellement rendue (le chapitre 2 alterne macro ↔ micro) */
  private activeKind: SceneKind = 'macro'
  private transitioning = false
  private tracker!: HandTracker
  private gestures!: GestureController
  private gesturePanel!: GesturePanel
  private gesturesStarting = false
  private calibration!: GestureCalibration
  private receptor!: ReceptorScene
  private inflammation!: Inflammation
  private types!: Types
  /** microscope à cellule (chapitres 2 et 3) */
  private inspector!: CellInspector
  private cellHover: { type: CellType; key: string } | null = null
  private cellTip!: HTMLElement
  private typesPanel!: TypesPanel
  private stageTumor!: StageTumor
  private stages!: Stages
  private stagesPanel!: StagesPanel
  private readonly narrator = new Narrator()
  private readonly sound = new Sound()
  private readonly voiceCmd = new VoiceCommands()
  private classroom = false
  private chat!: Chat
  private mirror!: MirrorView
  private morphology!: Morphology
  private lastScanY = 10
  private tour!: Tour
  private compare!: Compare
  private signs!: Signs
  private prevention!: Prevention
  private quiz!: Quiz
  /** chapitres 5 → 8 (contrat commun) */
  private chapters: Record<number, Chapter> = {}

  private readonly timer = new THREE.Timer()
  private elapsed = 0
  private uiTick = 0
  private pointer: { x: number; y: number; dirty: boolean; inside: boolean } = { x: 0, y: 0, dirty: false, inside: false }
  private down = { x: 0, y: 0 }
  private size = { w: 1, h: 1 }
  /** narration au zoom : on présente la structure observée une fois la caméra posée */
  private zoomNarr = { lastDist: 0, stableSince: 0, said: null as LayerId | null }
  /** décalage horizontal du centre de projection (laisse la place au panneau de droite) */
  private viewShift = 0
  private viewShiftY = 0
  private viewShiftApplied = -1

  constructor(root: HTMLElement) {
    this.root = root
    this.store = createStore()
    this.stage = html(`<div class="stage" role="region" aria-label="Visualisation 3D"></div>`)
    this.ui = html(`<main class="ui" aria-label="CancerVision 3D"><h1 class="sr-only">CancerVision 3D : comprendre le cancer du sein en 3D</h1></main>`)
    root.append(this.stage, this.ui)

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.localClippingEnabled = true
    this.renderer.setPixelRatio(pixelRatioFor(this.store.get('quality')))
    this.renderer.domElement.setAttribute('aria-label', 'Visualisation 3D du torse et du sein')
    this.renderer.domElement.setAttribute('role', 'img')
    this.stage.append(this.renderer.domElement)

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.05, 120)
  }

  /* ================================================================ */
  async start() {
    const loader = new Loader(this.root)
    const progress = async (r: number, label: string) => {
      loader.set(r, label)
      await nextFrame()
    }

    await progress(0.02, 'Préparation de la 3D')
    await this.world.build(this.renderer, progress)

    await progress(0.76, 'Échelle cellulaire')
    this.micro = new MicroScene(this.world.scene.environment)
    this.meta = new Metastasis()
    this.world.scene.add(this.meta.group)
    this.receptor = new ReceptorScene(this.world.scene.environment)
    this.inflammation = new Inflammation(this.world.layers)
    this.stageTumor = new StageTumor()
    this.world.scene.add(this.stageTumor.group)

    await progress(0.8, 'Lumières')
    this.postfx = new PostFX(this.renderer, this.world.scene, this.camera)
    this.director = new CameraDirector(this.camera, this.renderer.domElement)
    this.director.reducedMotion = this.store.get('reducedMotion')
    this.picker = new Picker(this.camera, this.world.layers)
    this.quality = new AdaptiveQuality(this.store.get('quality'), (q) => this.store.set({ quality: q }), this.mobile)

    await progress(0.86, 'Interface')
    this.buildUI()
    this.bindState()
    this.bindInput()
    this.resize()
    new ResizeObserver(() => this.resize()).observe(this.stage)

    await progress(0.92, 'Derniers réglages')
    this.director.jumpTo(SHOTS.wide())
    await this.renderer.compileAsync(this.world.scene, this.camera)
    await this.renderer.compileAsync(this.micro.scene, this.camera)
    await this.renderer.compileAsync(this.receptor.scene, this.camera)

    await progress(1, 'Prêt')
    this.renderer.setAnimationLoop((t) => this.frame(t))
    this.postfx.setQuality(this.store.get('quality'))
    this.director.setCinematic(this.store.get('modes').cinematic)
    void loader.hide()
    // gestes : rallumés automatiquement s'ils étaient actifs à la dernière visite
    let gesturesWereOn = false
    try {
      gesturesWereOn = localStorage.getItem('cv3d.gestures.on') === '1'
    } catch {
      /* ignore */
    }
    if (gesturesWereOn && !this.mobile) void this.toggleGestures(true)
    // lien direct vers un chapitre (#chapitre-7) : pas d'intro
    const direct = this.hashChapter()
    if (direct > 1) void this.changeSectionAwait(direct)
    else this.playIntro()
    window.addEventListener('hashchange', () => {
      const n = this.hashChapter()
      if (n) void this.changeSectionAwait(n)
    })
  }

  private hashChapter() {
    const n = Number(/^#chapitre-(\d)$/.exec(location.hash)?.[1] ?? 0)
    return SECTIONS.some((s) => s.ready && s.index === n) ? n : 0
  }

  /* ================================================================ */
  private buildUI() {
    const blackout = html(`<div class="blackout" aria-hidden="true"></div>`)
    this.ui.append(blackout)
    this.hud = new HUD(this.ui)
    this.labels = new Labels(this.ui)
    this.labels.onSelect = (id) => this.select(id)
    this.subtitles = new Subtitles(this.ui)
    this.toast = new Toast(this.ui)

    this.morphology = new Morphology(this.world.layers)
    this.layerPanel = new LayerPanel(this.ui, {
      morph: (kind, v) => {
        if (kind === 'tone') {
          this.morphology.setTone(v)
          this.inflammation.dark = DARK_TONES.includes(v)
        }
        if (kind === 'size') this.morphology.setSize(v as BreastSize)
        if (kind === 'age') {
          this.morphology.setAge(v as AgeGroup)
          if (v !== 'middle') this.narrator.say(v === 'young' ? NARRATION.morph.young : NARRATION.morph.senior)
        }
      },
      opacity: (id, v) => this.world.layers.setOpacity(id, v),
      select: (id) => this.select(id),
      cut: (mode) => this.store.set({ cut: mode }),
      cutOffset: (v) => this.store.set({ cutOffset: v }),
    })
    this.info = new InfoPanel(this.ui)
    this.info.onClose = () => this.store.set({ selected: null })

    this.controls = new Controls(this.ui, {
      toggle: (m) => this.store.toggleMode(m),
      explode: (v) => this.store.setExplode(v),
      pause: () => this.store.set({ paused: !this.store.get('paused') }),
      reset: () => this.resetView(),
      replay: () => void this.changeSectionAwait(1).then(() => this.playIntro()),
      reducedMotion: () => this.store.set({ reducedMotion: !this.store.get('reducedMotion') }),
      skipIntro: () => this.intro.skip(),
      section: (i) => this.goToSection(i),
      gestures: () => void this.toggleGestures(),
      voice: () => this.toggleVoice(),
      textSize: () => this.cycleTextSize(),
      listen: () => this.toggleListening(),
      classroom: () => this.toggleClassroom(),
      sound: () => {
        this.sound.setEnabled(!this.sound.enabled)
        this.controls.setSound(this.sound.enabled)
        this.toast.show(this.sound.enabled ? 'Ambiance sonore activée' : 'Ambiance sonore coupée')
      },
      tour: () => (this.tour.running ? this.tour.stop() : void this.tour.start()),
    })
    this.controls.setVoice(this.narrator.enabled, this.narrator.supported)
    this.cycleTextSize(true)
    this.controls.setSound(this.sound.enabled)
    this.controls.setListen(false, this.voiceCmd.supported)
    this.voiceCmd.onAction = (a, heard) => this.runVoice(a, heard)
    this.voiceCmd.onUnknown = (heard) => this.toast.show(`« ${heard.trim()} » : commande non reconnue (dites « aide »)`)
    this.voiceCmd.onError = (m) => {
      this.toast.show(m)
      this.controls.setListen(false, true)
    }
    if (new URLSearchParams(location.search).has('classe')) this.toggleClassroom(true)

    // assistant « Une question ? »
    this.chat = new Chat(this.ui)
    this.chat.onPalpate = () => {
      this.chat.toggle(false)
      void this.startPalpation()
    }
    this.chat.onChapter = (n) => {
      this.chat.toggle(false)
      this.goToSection(n)
    }
    this.chat.onAnswer = () => this.sound.cue('tick')
    this.chat.onSpeak = (t) => {
      if (!this.narrator.enabled) this.toggleVoice()
      this.narrator.say(t)
    }
    this.chat.onToast = (t) => this.toast.show(t)
    // le navigateur n'autorise le son qu'après une interaction
    const unlock = () => {
      this.sound.unlock()
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    // un signal doux à chaque nouveau contenu (étape, type, stade, fiche…)
    window.addEventListener('cv:narrate', () => this.sound.cue('step'))
    this.subtitles.onSay = (t) => this.narrator.say(t)
    // chaque nouveau contenu remplace la narration en cours (pas d'accumulation)
    window.addEventListener('cv:narrate', (e) => this.narrator.say((e as CustomEvent<string>).detail))
    installGlossaryTooltip(this.ui)
    this.buildGestures()

    this.scope = new Scope(this.ui)
    this.scope.reducedMotion = this.store.get('reducedMotion')
    this.tags = new Tags(this.ui)
    this.stepPanel = new StepPanel(this.ui, {
      go: (step) => void this.formation.go(step),
      replay: () => {
        this.resume()
        this.formation.replay()
      },
    })
    this.formation = new Formation({
      world: this.world,
      micro: this.micro,
      meta: this.meta,
      director: this.director,
      scope: this.scope,
      panel: this.stepPanel,
      tags: this.tags,
      hud: this.hud,
      say: (t) => this.subtitles.say(t, 3500),
      setScene: (k) => this.setScene(k),
      isReducedMotion: () => this.store.get('reducedMotion'),
    })

    this.inspector = new CellInspector(this.ui)
    this.inspector.onOpen = (type) => {
      this.sound.cue('gesture')
      this.subtitles.say(CELLS[type].name, 3000)
      this.narrator.say(`${CELLS[type].name}. ${CELLS[type].text}`)
    }
    this.cellTip = html(`<div class="cell-tip" aria-hidden="true" hidden><b></b><span>🤏 Pincez ou cliquez pour la saisir</span></div>`)
    this.ui.append(this.cellTip)

    this.typesPanel = new TypesPanel(this.ui, {
      go: (i) => void this.types.go(i),
      profile: (p) => this.types.setProfile(p),
    })
    this.types = new Types({
      world: this.world,
      micro: this.micro,
      receptor: this.receptor,
      inflammation: this.inflammation,
      director: this.director,
      scope: this.scope,
      panel: this.typesPanel,
      tags: this.tags,
      hud: this.hud,
      say: (t) => this.subtitles.say(t, 3500),
      setScene: (k) => this.setScene(k),
      isReducedMotion: () => this.store.get('reducedMotion'),
    })

    this.stagesPanel = new StagesPanel(this.ui, {
      scrub: (v) => this.stages.scrub(v),
      go: (st) => {
        this.resume()
        this.stages.go(st)
      },
      play: () => {
        this.resume()
        this.stages.play()
      },
      microscope: (step) => void this.openFormationStep(step),
    })
    this.stages = new Stages({
      world: this.world,
      tumor: this.stageTumor,
      meta: this.meta,
      director: this.director,
      panel: this.stagesPanel,
      tags: this.tags,
      say: (t) => this.subtitles.say(t, 3000),
      isReducedMotion: () => this.store.get('reducedMotion'),
    })

    const deps = {
      ui: this.ui,
      world: this.world,
      director: this.director,
      renderer: this.renderer,
      camera: this.camera,
      store: this.store,
      tags: this.tags,
      stageTumor: this.stageTumor,
      inflammation: this.inflammation,
      deformer: new SkinDeformer(this.world.layers),
      say: (t: string) => this.subtitles.say(t, 3500),
      toast: (t: string) => this.toast.show(t),
      isReducedMotion: () => this.store.get('reducedMotion'),
    }
    this.compare = new Compare(deps)
    this.signs = new Signs(deps)
    this.prevention = new Prevention(deps)
    this.quiz = new Quiz(deps)
    this.quiz.onSection = (sec) => this.goToSection(sec)
    this.prevention.panel.onStartCamera = () => void this.toggleGestures(true)
    this.chapters = { 5: this.compare, 6: this.signs, 7: this.prevention, 8: this.quiz, 9: new Care(deps) }
    // petits écrans : le texte est ouvert d'emblée, et chaque panneau peut se replier sur son titre
    this.ui.querySelectorAll<HTMLElement>('.panel-step').forEach((panel) => {
      panel.classList.add('expanded')
      const btn = html<HTMLButtonElement>(`<button type="button" class="panel-toggle mono" aria-expanded="true">Réduire</button>`)
      btn.addEventListener('click', () => {
        const open = panel.classList.toggle('expanded')
        btn.setAttribute('aria-expanded', String(open))
        btn.textContent = open ? 'Réduire' : 'Détails'
      })
      panel.prepend(btn)
    })

    this.tour = new Tour({
      section: (i) => this.changeSectionAwait(i),
      currentSection: () => this.store.get('section'),
      readySections: () => SECTIONS.filter((x) => x.ready).map((x) => x.index),
      say: (t) => this.subtitles.say(t, 4500, true),
      explode: (on) => this.store.toggleMode('exploded', on),
      formationGo: (st) => void this.formation.go(st),
      typesGo: (i) => void this.types.go(i),
      stagesPlay: () => this.stages.play(),
      chapterStep: (sec, i) => {
        if (sec === 9) this.chapters[9].nav?.(1)
        if (sec === 6) this.signs.go([0, 1, 2, 4][i - 1] ?? 0)
        if (sec === 7) this.prevention.setTab((['palpation', 'mammo', 'risk', 'screening'] as const)[i - 1] ?? 'palpation')
      },
      onState: (on) => {
        this.controls.setTour(on)
        if (on) this.store.toggleMode('cinematic', true)
      },
    })
    // toute interaction volontaire interrompt la visite
    const interrupt = (e: Event) => {
      if (!this.tour.running) return
      if ((e.target as HTMLElement).closest?.('[data-act="tour"]')) return
      this.tour.stop()
      this.toast.show('Visite interrompue : vous avez la main')
    }
    this.ui.addEventListener('pointerdown', interrupt, true)
    this.renderer.domElement.addEventListener('pointerdown', interrupt, true)
    this.renderer.domElement.addEventListener('wheel', interrupt, { passive: true })

    this.intro = new IntroSequence({
      world: this.world,
      director: this.director,
      blackout,
      say: (t) => this.subtitles.say(t),
    })
  }

  /* ================================================================ */
  /* Contrôle gestuel                                                  */
  /* ================================================================ */
  private buildGestures() {
    this.tracker = new HandTracker()
    this.gesturePanel = new GesturePanel(this.ui, this.tracker.video)
    this.gesturePanel.onClose = () => void this.toggleGestures(false)
    this.calibration = new GestureCalibration(this.ui)
    this.gesturePanel.onRecalibrate = () => void this.calibration.start()
    const s = this.store
    // pendant la calibration, les gestes sont reconnus mais sans effet
    const live = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => {
      if (this.calibration.running) return
      if (this.tour?.running) this.tour.stop() // un geste volontaire reprend la main
      fn(...a)
    }
    this.gestures = new GestureController({
      // microscope ouvert : la main fait tourner (et zoomer) la cellule saisie
      rotate: live((az, pol) => (this.inspector.open ? this.inspector.rotate(-az, -pol) : this.director.orbitBy(az, pol))),
      zoom: live((f) => (this.inspector.open ? this.inspector.zoom(f) : this.director.dollyBy(f))),
      canExplode: () => s.get('section') === 1 && s.get('intro') === 'done' && !this.transitioning,
      // hystérésis : s'ouvre au-delà de 12 %, se referme sous 3 % (pas de va-et-vient de caméra)
      explode: live((v: number) => {
        const on = s.get('modes').exploded
        if (!on && v < 0.12) return
        s.setExplode(on && v < 0.03 ? 0 : Math.max(v, 0.04))
      }),
      togglePause: live(() => s.set({ paused: !s.get('paused') })),
      // l'index est une souris : sur un élément de l'interface, il le vise ; sinon il vise la 3D
      point: (ndc) => {
        this.gestureScroll(ndc)
        const el = ndc ? this.uiAt(ndc) : null
        this.setUiTarget(el)
        if (ndc) this.pointer.x = ndc.x
        if (ndc && !el) this.pointer = { x: ndc.x, y: ndc.y, dirty: true, inside: true }
        else {
          this.pointer.inside = false
          s.set({ hovered: null })
          this.hud.setPointer(null)
        }
      },
      getHovered: () => (this.uiTarget ? `ui:${this.uiIds.get(this.uiTarget)}` : this.cellHover ? this.cellHover.key : s.get('hovered')),
      select: live(() => {
        // clic gestuel sur l'interface (bouton, onglet, étape, curseur…)
        if (this.uiTarget) return this.gestureClick(this.uiTarget)
        if (this.cellHover) return this.grabCell()
        const h = s.get('hovered')
        if (h && s.get('section') === 8 && this.quiz.picking) return this.quiz.pick(h)
        if (h && s.get('section') === 1) {
          s.set({ selected: h })
          this.subtitles.say(LAYER_BY_ID[h].name, 2500)
        }
      }),
      swipe: live((dir: 1 | -1) => {
        if (!this.stepNav(dir)) this.goToSection(s.get('section') + dir)
      }),
      // ✌️ : ferme la fenêtre ouverte, de la plus « haute » à la plus basse
      close: live(() => this.closeTopWindow()),
      // claquement de doigts : étape (ou chapitre) suivante
      snap: live(() => {
        if (!this.stepNav(1)) this.goToSection(s.get('section') + 1)
      }),
      // autopalpation : les vraies pulpes, là où on les voit à l'écran
      palpate: (p, lm) => this.prevention.palpateFingers(p && lm ? [8, 12, 16].map((i) => this.camToNdc(lm[i].x, lm[i].y)) : null),
    })
    this.gestures.onStatus = (st) => {
      this.gesturePanel.setStatus(st)
      this.calibration.feed(st.label, performance.now() / 1000)
    }
    this.gesturePanel.onNewGesture = () => this.sound.cue('gesture')
    this.gesturePanel.onNextGestures = (snap, swipe) => {
      this.gestures.useSnap = snap
      this.gestures.useSwipe = swipe
    }
    this.gesturePanel.onSensitivity = (v) => (this.gestures.sensitivity = v)
    // vue miroir plein écran : la webcam devient le fond de la scène
    this.mirror = new MirrorView(this.ui, this.tracker.video, [this.world.scene, this.micro.scene, this.receptor.scene])
    this.gesturePanel.onMirror = (on) => this.mirror.setEnabled(on)
    this.tracker.onFrame = (f) => {
      this.gestures.mode = this.prevention?.interactive ? 'palpate' : 'navigate'
      // vue miroir : le curseur est exactement sous le bout du doigt affiché
      this.gestures.mapPoint = this.mirror.enabled ? (x, y) => this.mirror.toScreen01(x, y) : null
      this.gesturePanel.draw(f)
      this.mirror.draw(f)
      this.gestures.update(f)
    }
  }

  /* ---------- microscope à cellule (chapitres 2 et 3) ---------- */
  private get cellChapter() {
    const sec = this.store.get('section')
    return ((sec === 2 && this.formation.active) || (sec === 3 && this.types.active)) && !this.transitioning && (this.activeKind === 'micro' || this.activeKind === 'receptor')
  }

  /** Cellule sous un point de l'écran (NDC) dans la scène affichée. */
  private pickCell(ndc: { x: number; y: number }) {
    if (this.activeKind === 'receptor') {
      const p = this.receptor.pick(ndc, this.camera)
      return p ? { type: 'receptor' as CellType, key: 'cell:receptor', hover: null } : null
    }
    const h = this.micro.pick(ndc, this.camera)
    return h ? { type: h.type, key: `cell:${h.type}:${h.index}`, hover: h } : null
  }

  private setCellHover(ndc: { x: number; y: number } | null) {
    const hit = ndc ? this.pickCell(ndc) : null
    this.micro.setHover(hit?.hover ?? null)
    this.cellHover = hit ? { type: hit.type, key: hit.key } : null
    this.cellTip.hidden = !hit
    if (hit && ndc) {
      this.cellTip.querySelector('b')!.textContent = CELLS[hit.type].name
      this.cellTip.style.left = `${((ndc.x + 1) / 2) * innerWidth}px`
      this.cellTip.style.top = `${((1 - ndc.y) / 2) * innerHeight}px`
    }
  }

  /** Saisit la cellule pointée : elle s'ouvre en grand dans le microscope. */
  private grabCell() {
    if (!this.cellHover) return
    const type = this.cellHover.type
    this.setCellHover(null)
    const lv = this.receptor.levels
    this.inspector.show(type, type === 'receptor' ? { her2: lv.her2, er: Math.max(lv.er, lv.pr) } : undefined)
  }

  /** Point de l'image caméra (0..1, miroir) → écran (NDC), comme le curseur gestuel. */
  private camToNdc(x: number, y: number) {
    const m = this.mirror.enabled ? this.mirror.toScreen01(x, y) : { x: 0.5 + (x - 0.5) * 1.45, y: 0.5 + (y - 0.5) * 1.45 }
    return { x: m.x * 2 - 1, y: -(m.y * 2 - 1) }
  }

  /** Ferme la fenêtre au premier plan (équivalent d'Échap). */
  private closeTopWindow() {
    if (this.calibration.running) return this.calibration.finish()
    if (this.inspector.open) return this.inspector.close()
    if (this.chat.open) return this.chat.toggle(false)
    if (this.store.get('selected')) return this.store.set({ selected: null })
    const help = this.ui.querySelector('.gesture-panel.help')
    if (help) return help.querySelector<HTMLButtonElement>('.gp-help')?.click()
    const expanded = this.ui.querySelector<HTMLElement>('.panel-step.expanded > .panel-toggle')
    if (expanded) return expanded.click()
    if (this.intro.playing) return this.intro.skip()
    this.toast.show('Aucune fenêtre à fermer')
  }

  /* ---------- l'index comme souris, sur tout le site ---------- */
  private uiTarget: HTMLElement | null = null
  /** un numéro stable par élément : un tremblement ne remet pas la sélection à zéro */
  private readonly uiIds = new WeakMap<HTMLElement, number>()
  private uiCount = 0
  // pas d'attribut data-* ici : les panneaux en portent aussi, et un panneau entier était visé à la place de ses boutons
  private static readonly CLICKABLE =
    'button:not(:disabled), a[href], input[type="checkbox"], input[type="range"], [role="tab"], [role="radio"]'

  /** Élément d'interface cliquable sous le doigt (hors scène 3D et calques décoratifs). */
  private uiAt(ndc: { x: number; y: number }): HTMLElement | null {
    const x = ((ndc.x + 1) / 2) * innerWidth
    const y = ((1 - ndc.y) / 2) * innerHeight
    const away = (e: HTMLElement) => {
      const r = e.getBoundingClientRect()
      return Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom) // distance au bord, négative à l'intérieur
    }
    const hit = document.elementFromPoint(x, y) as HTMLElement | null
    let el = hit?.closest<HTMLElement>(App.CLICKABLE) ?? null
    // aimantation : la cible visée tient jusqu'à 22 px autour d'elle, 5 px seulement si le doigt est déjà sur la voisine
    if (this.uiTarget?.isConnected && away(this.uiTarget) < (el ? 5 : 22)) return this.uiTarget
    if (!hit || hit.tagName === 'CANVAS') return null
    // entre deux petites cibles : la plus proche du même groupe
    if (!el) el = [...(hit.closest('.glass, .chat')?.querySelectorAll<HTMLElement>(App.CLICKABLE) ?? [])].filter((e) => away(e) < 14).sort((a, b) => away(a) - away(b))[0] ?? null
    if (!el || el.closest('[inert]')) return null
    const r = el.getBoundingClientRect()
    return r.width * r.height < innerWidth * innerHeight * 0.25 ? el : null
  }

  /**
   * Défilement au geste : l'index pointé dans la bande haute ou basse d'un
   * panneau qui déborde le fait défiler (comme une molette).
   */
  private scrollEl: HTMLElement | null = null
  private gestureScroll(ndc: { x: number; y: number } | null) {
    let target: HTMLElement | null = null
    let dir = 0
    if (ndc) {
      const x = ((ndc.x + 1) / 2) * innerWidth
      const y = ((1 - ndc.y) / 2) * innerHeight
      let el = document.elementFromPoint(x, y) as HTMLElement | null
      if (el?.closest('[role="radio"]')) el = null // sur un choix (couleur, taille…), le panneau ne bouge pas
      while (el && el !== this.ui) {
        const oy = getComputedStyle(el).overflowY
        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 4) break
        el = el.parentElement
      }
      if (el && el !== this.ui) {
        const r = el.getBoundingClientRect()
        const band = Math.min(70, r.height * 0.2)
        if (y < r.top + band && el.scrollTop > 0) dir = -1
        else if (y > r.bottom - band && el.scrollTop + el.clientHeight < el.scrollHeight - 1) dir = 1
        if (dir) {
          target = el
          // plus le doigt est près du bord, plus ça défile vite
          const depth = dir < 0 ? 1 - (y - r.top) / band : 1 - (r.bottom - y) / band
          el.scrollTop += dir * (4 + 10 * THREE.MathUtils.clamp(depth, 0, 1))
        }
      }
    }
    if (this.scrollEl && this.scrollEl !== target) this.scrollEl.classList.remove('gesture-scroll-up', 'gesture-scroll-down')
    this.scrollEl = target
    target?.classList.toggle('gesture-scroll-up', dir < 0)
    target?.classList.toggle('gesture-scroll-down', dir > 0)
  }

  private setUiTarget(el: HTMLElement | null) {
    if (el === this.uiTarget) return
    this.uiTarget?.classList.remove('gesture-hover')
    this.uiTarget = el
    if (el) {
      if (!this.uiIds.has(el)) this.uiIds.set(el, ++this.uiCount)
      el.classList.add('gesture-hover')
    }
  }

  /** « Clic » d'un geste : bouton, case, onglet… ; sur un curseur, place la valeur sous le doigt. */
  private gestureClick(el: HTMLElement) {
    this.sound.cue('gesture')
    if (el instanceof HTMLInputElement && el.type === 'range') {
      const r = el.getBoundingClientRect()
      const ratio = THREE.MathUtils.clamp((this.lastPointX - r.left) / r.width, 0, 1)
      const min = Number(el.min || 0)
      const max = Number(el.max || 100)
      el.value = String(min + ratio * (max - min))
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    el.click()
  }

  private get lastPointX() {
    return ((this.pointer.x + 1) / 2) * innerWidth
  }

  /** Démarre / arrête la webcam. En cas de refus, la souris, le tactile et le clavier restent actifs. */
  private async toggleGestures(force?: boolean) {
    const on = force ?? !this.tracker.active
    if (this.gesturesStarting) return
    try {
      localStorage.setItem('cv3d.gestures.on', on ? '1' : '0')
    } catch {
      /* stockage indisponible */
    }
    if (!on) {
      this.setUiTarget(null)
      this.tracker.stop()
      if (this.calibration.running) this.calibration.finish()
      this.gestures.reset()
      this.mirror.setEnabled(false)
      this.gesturePanel.setVisible(false)
      this.controls.setGestures(false)
      this.prevention.panel.setCamera(false)
      return
    }
    this.gesturesStarting = true
    this.gesturePanel.setVisible(true)
    this.gesturePanel.setMessage('Autorisez la webcam…')
    try {
      await this.tracker.start()
      this.gesturePanel.setMessage('Montrez votre main à la caméra')
      this.controls.setGestures(true)
      this.mirror.setEnabled(this.gesturePanel.mirror)
      this.prevention.panel.setCamera(true)
      this.toast.show('Contrôle gestuel actif')
      // en mode gestuel, la voix accompagne : approchez-vous d'une structure pour qu'elle la présente
      if (!this.narrator.enabled && this.narrator.supported) {
        this.narrator.setEnabled(true)
        this.controls.setVoice(true, true)
      }
      if (!GestureCalibration.done) {
        await this.calibration.start()
        this.toast.show('Calibration terminée : à vous de jouer')
      }
    } catch (err) {
      const messages: Record<TrackerError, string> = {
        denied: 'Webcam refusée : la souris, le tactile et le clavier restent disponibles',
        'no-camera': 'Aucune webcam détectée : la souris et le clavier restent disponibles',
        unsupported: 'Navigateur incompatible avec la webcam',
        model: 'Modèle de détection des mains indisponible',
      }
      this.toast.show(messages[err as TrackerError] ?? 'Contrôle gestuel indisponible')
      this.gesturePanel.setVisible(false)
      this.controls.setGestures(false)
    } finally {
      this.gesturesStarting = false
    }
  }

  /* ================================================================ */
  /* Machine à états : chaque clé déclenche sa transition              */
  /* ================================================================ */
  private bindState() {
    const s = this.store
    const layers = this.world.layers
    const explodeObjs = () => layers.layers.map((l) => layers.explodeBy[l.id])

    s.on('modes', (m, prev) => {
      // --- cinématique : la caméra se balance / devient libre
      if (m.cinematic !== prev.cinematic) this.director.setCinematic(m.cinematic)

      // --- anatomique : panneau des couches, survol, fiches
      if (m.anatomic !== prev.anatomic) {
        this.layerPanel.setVisible(m.anatomic && s.get('section') === 1)
        if (!m.anatomic) s.set({ hovered: null, selected: null })
      }

      // --- éclatée : animation en cascade (0,08 s entre couches) + recadrage
      if (m.exploded !== prev.exploded) {
        let target = 0
        if (m.exploded) {
          target = s.get('explodeTarget') > 0.05 ? s.get('explodeTarget') : 0.7
          if (target !== s.get('explodeTarget')) s.set({ explodeTarget: target })
        }
        gsap.to(explodeObjs(), {
          v: target,
          duration: s.get('reducedMotion') ? 0 : 1.2,
          ease: 'power3.inOut',
          stagger: { each: 0.08, from: m.exploded ? 'start' : 'end' },
          overwrite: true,
        })
        if (s.get('intro') === 'done') void this.director.flyTo(m.exploded ? SHOTS.exploded() : SHOTS.breast(), 2)
      }
      this.refreshUI()
    })

    // curseur d'écartement : suivi direct, sans cascade
    s.on('explodeTarget', (v) => {
      if (s.get('modes').exploded) gsap.to(explodeObjs(), { v, duration: 0.3, ease: 'power2.out', overwrite: true })
    })

    s.on('hovered', (id) => {
      this.updateOutline()
      this.layerPanel.setHighlight(id)
      this.renderer.domElement.style.cursor = id ? 'pointer' : ''
    })
    s.on('selected', (id) => {
      this.info.show(s.get('section') === 1 ? id : null)
      this.updateOutline()
    })

    // plan de coupe : le plan « entre » dans le sein en douceur
    const cut = { offset: 0 }
    s.on('cut', (mode) => {
      if (s.get('intro') === 'done' && !s.get('modes').exploded) {
        void this.director.flyTo(mode === 'none' ? SHOTS.breast() : SHOTS[mode](), 1.8)
      }
      if (mode === 'none') return layers.setCut('none')
      cut.offset = BREAST.R * 1.2
      layers.setCut(mode, cut.offset)
      gsap.to(cut, {
        offset: s.get('cutOffset') * BREAST.R,
        duration: s.get('reducedMotion') ? 0 : 1.2,
        ease: 'power2.out',
        onUpdate: () => layers.setCut(s.get('cut'), cut.offset),
      })
    })
    s.on('cutOffset', (v) => {
      gsap.killTweensOf(cut)
      cut.offset = v * BREAST.R
      layers.setCut(s.get('cut'), cut.offset)
    })

    s.on('paused', (p) => {
      // pas de pause au milieu d'un changement de scène : l'écran resterait noir, le chapitre à moitié ouvert
      if (p && (this.transitioning || this.formation.busy || this.types.busy)) return void s.set({ paused: false })
      if (p) gsap.globalTimeline.pause()
      else gsap.globalTimeline.resume()
      this.toast.show(p ? 'Animation en pause' : 'Animation reprise')
      this.refreshUI()
    })

    s.on('reducedMotion', (r) => {
      this.director.reducedMotion = r
      this.scope.reducedMotion = r
      document.documentElement.classList.toggle('reduce-motion', r)
      if (r && this.intro.playing) this.intro.skip()
      this.toast.show(r ? 'Animations réduites' : 'Animations normales')
      this.refreshUI()
    })

    s.on('quality', (q) => {
      this.renderer.setPixelRatio(pixelRatioFor(q))
      this.postfx.setQuality(q)
      this.resize()
    })

    s.on('intro', () => this.refreshUI())
    s.on('section', (sec) => {
      this.ui.dataset.section = String(sec)
      this.layerPanel.setVisible(sec === 1 && s.get('modes').anatomic)
      this.refreshUI()
    })
    this.ui.dataset.section = '1'

    document.documentElement.classList.toggle('reduce-motion', s.get('reducedMotion'))
    this.layerPanel.setVisible(s.get('modes').anatomic)
    this.director.onMove = this.scope.onMove = () => this.resume()
    this.director.onUserTakeover = () => {
      s.toggleMode('cinematic', false)
      this.toast.show('Cinématique coupée : contrôle manuel')
    }
  }

  private updateOutline() {
    const id = this.store.get('hovered') ?? this.store.get('selected')
    this.postfx.outline.selectedObjects = id ? [this.world.layers.byId[id].group] : []
  }

  private refreshUI() {
    this.controls.sync(this.store.state, this.world.layers.explodeAmount)
    this.hud.setState(this.store.state)
  }

  /* ================================================================ */
  private playIntro() {
    this.resume()
    this.store.set({ intro: 'playing', selected: null, hovered: null })
    this.store.setExplode(0)
    if (this.store.get('reducedMotion')) {
      this.intro.skip()
      this.store.set({ intro: 'done' })
      return
    }
    this.narrator.say(NARRATION.intro)
    void this.intro.play().then(() => {
      this.store.set({ intro: 'done' })
      this.narrator.queue(NARRATION.zoomHint)
    })
  }

  private resetView() {
    if (this.transitioning) return
    // hors du chapitre 1 : retour au cadrage prévu pour l'étape (pas au sein, qui n'est pas dans la scène du microscope)
    if (this.store.get('section') !== 1) return void this.director.flyTo(this.director.home, 1.4)
    const exploded = this.store.get('modes').exploded
    void this.director.flyTo(exploded ? SHOTS.exploded() : SHOTS.breast(), 1.4)
  }

  private select(id: LayerId | null) {
    if (!this.store.get('modes').anatomic && id) this.store.toggleMode('anatomic', true)
    this.store.set({ selected: this.store.get('selected') === id ? null : id })
    if (id) this.subtitles.say(LAYER_BY_ID[id].name, 2500)
  }

  private goToSection(i: number) {
    const s = SECTIONS.find((x) => x.index === i)
    if (!s) return
    this.inspector.close()
    if (!s.ready) {
      this.toast.show(`Chapitre ${String(i).padStart(2, '0')} · ${s.title} : en préparation`)
      return
    }
    const from = this.store.get('section')
    if (this.transitioning) {
      this.wish = i // clic pendant une transition : on y va juste après
      return
    }
    if (i === from) return
    void this.changeSection(from, i)
    // chapitres 2 et 3 : on peut saisir les cellules (une fois par visite)
    if ((i === 2 || i === 3) && !this.cellHintShown) {
      this.cellHintShown = true
      setTimeout(() => this.toast.show(this.tracker.active ? 'Astuce : pointez ☝️ une cellule puis pincez 🤏 pour la saisir' : 'Astuce : cliquez sur une cellule pour l’examiner'), 4500)
    }
  }
  private cellHintShown = false
  private wish: number | null = null

  /** Taille du texte des panneaux : 100 % → 115 % → 130 % (mémorisée). */
  private cycleTextSize(init = false) {
    const sizes = [1, 1.15, 1.3]
    const labels = ['normale', 'grande', 'très grande']
    let i = 0
    try {
      i = Number(localStorage.getItem('cv3d.text') ?? 0) || 0
    } catch {
      /* ignore */
    }
    if (!init) i = (i + 1) % sizes.length
    document.documentElement.style.setProperty('--ui-scale', String(sizes[i]))
    this.controls.setTextSize(labels[i])
    if (!init) this.toast.show(`Texte : taille ${labels[i]}`)
    try {
      localStorage.setItem('cv3d.text', String(i))
    } catch {
      /* ignore */
    }
  }

  /** Autopalpation avec sa propre main : chapitre 7, mode « À vous », webcam allumée. */
  private async startPalpation() {
    await this.changeSectionAwait(7)
    this.prevention.startInteractive()
    if (!this.tracker.active && !this.mobile) await this.toggleGestures(true)
  }

  /** Commandes vocales : micro du navigateur, commandes simples en français. */
  private toggleListening() {
    if (this.voiceCmd.listening) {
      this.voiceCmd.stop()
      this.controls.setListen(false, true)
      return this.toast.show('Commandes vocales coupées')
    }
    this.voiceCmd.start()
    this.controls.setListen(true, true)
    this.toast.show('Je vous écoute : dites « suivant », « montre les canaux », « aide »… (audio traité par le service de reconnaissance du navigateur)')
  }

  private runVoice(a: VoiceAction, heard: string) {
    const s = this.store
    this.sound.cue('gesture')
    this.toast.show(`🎙️ « ${heard.trim()} »`)
    if (this.tour.running && a.kind !== 'tour') this.tour.stop()
    switch (a.kind) {
      case 'next':
      case 'prev': {
        const dir = a.kind === 'next' ? 1 : -1
        if (!this.stepNav(dir)) this.goToSection(s.get('section') + dir)
        break
      }
      case 'pause':
        s.set({ paused: true })
        break
      case 'resume':
        s.set({ paused: false })
        break
      case 'explode':
        if (s.get('section') === 1) s.toggleMode('exploded', true)
        break
      case 'collapse':
        s.toggleMode('exploded', false)
        break
      case 'closer':
        this.director.dollyBy(0.75)
        break
      case 'farther':
        this.director.dollyBy(1.33)
        break
      case 'show':
        if (s.get('section') !== 1) void this.changeSectionAwait(1).then(() => this.select(a.layer as LayerId))
        else this.select(a.layer as LayerId)
        break
      case 'chapter':
        this.goToSection(a.n)
        break
      case 'tour':
        void this.tour.start()
        break
      case 'mute':
        if (this.narrator.enabled) this.toggleVoice()
        break
      case 'unmute':
        if (!this.narrator.enabled) this.toggleVoice()
        break
      case 'help':
        this.subtitles.say('Dites : suivant, précédent, pause, reprends, vue éclatée, referme, approche, recule, montre les canaux, chapitre trois, visite guidée, silence.', 7000)
        break
    }
  }

  /** Mode classe : projection en grand, interface épurée, plein écran. */
  private toggleClassroom(force?: boolean) {
    this.classroom = force ?? !this.classroom
    document.documentElement.classList.toggle('classroom', this.classroom)
    this.controls.setClassroom(this.classroom)
    if (this.classroom) {
      document.documentElement.style.setProperty('--ui-scale', '1.3')
      this.store.toggleMode('cinematic', true)
      // les gestes restent disponibles en classe (la miniature passe en format réduit)
      void document.documentElement.requestFullscreen?.().catch(() => {})
      this.toast.show('Mode classe : plein écran, grand texte')
    } else {
      this.cycleTextSize(true)
      if (document.fullscreenElement) void document.exitFullscreen()
    }
  }

  private toggleVoice() {
    this.narrator.setEnabled(!this.narrator.enabled)
    this.controls.setVoice(this.narrator.enabled, this.narrator.supported)
    this.toast.show(this.narrator.enabled ? 'Voix off activée' : 'Voix off coupée')
    if (this.narrator.enabled) this.narrator.say('Voix off activée.')
  }

  /** Changement de chapitre attendu jusqu'au bout (visite guidée, liens entre chapitres). */
  private async changeSectionAwait(to: number) {
    while (this.transitioning) await new Promise((r) => setTimeout(r, 100))
    const from = this.store.get('section')
    if (from !== to) await this.changeSection(from, to)
  }

  /** Lien « Voir au microscope » du chapitre 4 → étape correspondante du chapitre 2. */
  private async openFormationStep(step: number) {
    await this.changeSectionAwait(2)
    await this.formation.go(step)
  }

  /** Transition entre chapitres : on quitte proprement l'un avant d'entrer dans l'autre. */
  private async changeSection(from: number, to: number) {
    this.transitioning = true
    this.resume()
    if (this.intro.playing) this.intro.skip()
    this.store.set({ intro: 'done' })
    if (from === 1) {
      // réinitialiser l'état anatomique (vue éclatée, coupe, sélection)
      this.store.setExplode(0)
      this.store.set({ cut: 'none', selected: null, hovered: null })
    }
    if (from === 2) await this.formation.exit()
    if (from === 3) await this.types.exit()
    if (from === 4) await this.stages.exit()
    if (this.chapters[from]) await this.chapters[from].exit()
    this.store.set({ section: to })
    history.replaceState(null, '', `#chapitre-${to}`) // le lien copié ouvre ce chapitre
    // ← → servent aux étapes dans les chapitres ; à la rotation au chapitre 1
    this.director.controls.stopListenToKeyEvents()
    if (to === 1) this.director.controls.listenToKeyEvents(window)
    if (to === 2) await this.formation.enter()
    if (to === 3) await this.types.enter()
    if (to === 4) await this.stages.enter()
    if (this.chapters[to]) await this.chapters[to].enter()
    this.transitioning = false
    const w = this.wish
    this.wish = null
    if (w !== null) this.goToSection(w)
  }

  /** Toute navigation met fin à la pause : en pause, les transitions ne finiraient jamais. */
  private resume() {
    if (this.store.get('paused')) this.store.set({ paused: false })
  }

  /**
   * Quand on s'approche (molette, pincement, geste de zoom) et que la vue se pose,
   * la voix présente la structure au centre de l'écran, comme dans un documentaire.
   */
  private zoomNarration(s: Readonly<import('./Store').AppState>) {
    const z = this.zoomNarr
    if (s.section !== 1 || s.intro !== 'done' || !this.narrator.enabled || this.tour.running || this.director.flying || this.transitioning) return
    const now = performance.now() / 1000
    const dist = this.director.focusDistance
    if (Math.abs(dist - z.lastDist) > 0.008) z.stableSince = now
    z.lastDist = dist
    if (dist > 6.2) z.said = null // on s'est éloigné : la prochaine approche sera commentée
    if (dist > 5.4 || now - z.stableSince < 0.9) return
    const hit = this.picker.pick(0, 0)?.layer ?? this.nearestLayerToCenter()
    if (!hit || hit === z.said) return
    z.said = hit
    this.sound.cue('whoosh')
    this.subtitles.say(LAYER_BY_ID[hit].name, 3000)
    this.narrator.say(NARRATION.layers[hit])
  }

  private nearestLayerToCenter(): LayerId | null {
    let best: LayerId | null = null
    let bestD = 0.4
    const v = new THREE.Vector3()
    for (const l of this.world.layers.layers) {
      if (!l.group.visible) continue
      l.anchor.getWorldPosition(v).project(this.camera)
      const d = Math.hypot(v.x, v.y)
      if (v.z < 1 && d < bestD) {
        bestD = d
        best = l.id
      }
    }
    return best
  }

  private sceneOf(kind: SceneKind): THREE.Scene {
    return kind === 'micro' ? this.micro.scene : kind === 'receptor' ? this.receptor.scene : this.world.scene
  }

  /** Chapitre « à étapes » courant (2 ou 3), pour la navigation clavier et les swipes. */
  private stepNav(dir: 1 | -1): boolean {
    this.resume()
    const sec = this.store.get('section')
    if (sec === 2) void this.formation.go(this.formation.goal + dir)
    else if (sec === 3) void this.types.go(this.types.goal + dir)
    else if (sec === 4) this.stages.go(this.stages.round + dir)
    else if (this.chapters[sec]?.nav) this.chapters[sec].nav!(dir)
    else return false
    return true
  }

  private setScene(kind: SceneKind) {
    this.activeKind = kind
    this.postfx.setScene(this.sceneOf(kind))
    this.postfx.setSceneBloom(kind === 'macro' ? 'macro' : 'micro')
    this.hud.setPointer(null)
  }

  /* ================================================================ */
  /* Entrées : souris / tactile / clavier                              */
  /* ================================================================ */
  private bindInput() {
    const el = this.renderer.domElement
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      this.pointer = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1, dirty: true, inside: true }
    })
    el.addEventListener('pointerleave', () => {
      this.pointer.inside = false
      this.store.set({ hovered: null })
      this.hud.setPointer(null)
    })
    // autopalpation « À vous » à la souris / au doigt : on glisse sur le sein
    const toNdc = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }
    }
    let palpating = false
    el.addEventListener('pointerdown', (e) => {
      if (!this.prevention.interactive) return
      palpating = true
      el.setPointerCapture(e.pointerId)
      this.prevention.palpateAtScreen(toNdc(e))
    })
    el.addEventListener('pointermove', (e) => palpating && this.prevention.palpateAtScreen(toNdc(e)))
    el.addEventListener('pointerup', () => {
      if (palpating) this.prevention.palpateAtScreen(null)
      palpating = false
    })
    el.addEventListener('pointerdown', (e) => (this.down = { x: e.clientX, y: e.clientY }))
    el.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) return // glissement = rotation
      if (this.cellChapter && !this.inspector.open) {
        const r0 = el.getBoundingClientRect()
        this.setCellHover({ x: ((e.clientX - r0.left) / r0.width) * 2 - 1, y: -((e.clientY - r0.top) / r0.height) * 2 + 1 })
        return this.grabCell()
      }
      const quizPick = this.store.get('section') === 8 && this.quiz.picking
      if (!quizPick && (!this.store.get('modes').anatomic || this.store.get('intro') !== 'done' || this.store.get('section') !== 1)) return
      const r = el.getBoundingClientRect()
      const hit = this.picker.pick(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      if (quizPick) {
        if (hit) this.quiz.pick(hit.layer)
        return
      }
      this.store.set({ selected: hit && hit.layer !== this.store.get('selected') ? hit.layer : null })
    })

    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement
      const typing = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes((t as HTMLInputElement).type))
      if (typing) return
      if (t.tagName === 'INPUT' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (this.tour.running && k !== 't' && k !== 'v') {
        this.tour.stop()
        this.toast.show('Visite interrompue : vous avez la main')
        if (k === 'escape') return
      }
      const ch2 = this.store.get('section') !== 1 // tout chapitre autre que l'anatomie
      if (ch2 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && t.tagName !== 'INPUT') {
        e.preventDefault()
        return void this.stepNav(e.key === 'ArrowRight' ? 1 : -1)
      }
      if (ch2 && (k === 'a' || k === 'e' || k === '[' || k === ']')) return
      const modes: Record<string, ModeName> = { c: 'cinematic', a: 'anatomic', e: 'exploded' }
      if (modes[k]) return this.store.toggleMode(modes[k])
      if (k === ' ' && t.tagName !== 'BUTTON') {
        e.preventDefault()
        return this.store.set({ paused: !this.store.get('paused') })
      }
      if (k === 'r') {
        const sec = this.store.get('section')
        this.resume()
        if (sec === 4) return this.stages.play()
        if (this.chapters[sec]?.replay) return this.chapters[sec].replay!()
        return sec === 2 ? this.formation.replay() : sec === 3 ? this.types.replay() : this.resetView()
      }
      if (k === 'g' && !this.mobile) return void this.toggleGestures()
      if (k === 'v') return this.toggleVoice()
      if (k === 'l') return this.toggleListening()
      if (k === 'p') return this.toggleClassroom()
      if (k === 'm') return (this.ui.querySelector('[data-act="sound"]') as HTMLButtonElement).click()
      if (k === 't') return this.tour.running ? this.tour.stop() : void this.tour.start()
      if (k === 'escape') {
        if (this.inspector.open) return this.inspector.close()
        if (this.intro.playing) return this.intro.skip()
        return this.store.set({ selected: null })
      }
      if (k === '[' || k === ']') {
        const v = THREE.MathUtils.clamp(this.store.get('explodeTarget') + (k === ']' ? 0.1 : -0.1), 0, 1)
        return this.store.setExplode(this.store.get('modes').exploded || k === ']' ? v : 0)
      }
      if (k === 'pagedown' || k === 'pageup') this.goToSection(this.store.get('section') + (k === 'pagedown' ? 1 : -1))
    })
  }

  private resize() {
    const w = this.stage.clientWidth || window.innerWidth
    const h = this.stage.clientHeight || window.innerHeight
    this.size = { w, h }
    this.renderer.setSize(w, h, false)
    this.postfx?.setSize(w, h)
    this.camera.aspect = w / h
    // en portrait (mobile) on élargit le champ pour garder le sein cadré
    this.camera.fov = w < h ? 50 : 35
    this.camera.updateProjectionMatrix()
    this.viewShiftApplied = -1 // réappliquer le décalage avec la nouvelle taille
  }

  /* ================================================================ */
  /* Boucle                                                            */
  /* ================================================================ */
  private frame(timestamp: number) {
    this.timer.update(timestamp)
    const dt = Math.min(this.timer.getDelta(), 0.1)
    const s = this.store.state
    if (!s.paused) this.elapsed += dt

    this.quality.sample(dt)
    this.director.update(dt, s.paused)
    const ch1 = (s.section === 1 || (s.section === 8 && this.quiz.picking)) && !this.transitioning
    if (this.activeKind === 'macro') {
      this.world.holoOpacity = 1 - 0.62 * this.world.layers.explodeAmount
      this.world.update(this.elapsed, dt, s.paused, s.reducedMotion)
    }
    this.formation.update(this.elapsed)
    this.types.update(this.elapsed)
    this.stages.update(this.elapsed)
    for (const ch of Object.values(this.chapters)) ch.update(this.elapsed, dt)

    // arbitrage des ressources partagées : tumeur et effets de peau
    const chs = Object.values(this.chapters)
    const tumorReq = this.stages.tumorState() ?? chs.map((c) => c.tumorState?.() ?? null).find((r) => r) ?? null
    this.stageTumor.update(tumorReq?.stage ?? 0, !!tumorReq, this.elapsed, { tumor: tumorReq?.tumor, nodes: tumorReq?.nodes })
    const skins = chs.map((c) => c.skin?.() ?? null).filter((x) => x !== null)
    const base = Math.max(this.types.fx.inflam, this.stages.skin)
    this.inflammation.update(Math.max(base, ...skins.map((x) => x!.v)), this.elapsed, Math.max(base, ...skins.map((x) => x!.red)))
    // métastases masquées hors des chapitres qui les utilisent
    if (!(this.formation.active && this.formation.where === 'macro') && !this.stages.active) this.meta.update(0, 0, false)
    if (!this.formation.active && !this.types.active) this.hud.setOptics(100, true)

    // survol (au plus un raycast par frame, seulement si la souris a bougé)
    if (ch1 && this.pointer.dirty && this.pointer.inside && s.modes.anatomic && s.intro === 'done' && !this.director.flying) {
      this.pointer.dirty = false
      const hit = this.picker.pick(this.pointer.x, this.pointer.y)
      if ((hit?.layer ?? null) !== s.hovered) this.store.set({ hovered: hit?.layer ?? null })
      this.hud.setPointer(hit?.point ?? null)
    }

    // chapitres 2 et 3 : la cellule sous le doigt (ou la souris) s'illumine
    if (this.cellChapter && !this.inspector.open && this.pointer.inside && !this.director.flying) {
      if (this.pointer.dirty) {
        this.pointer.dirty = false
        this.setCellHover({ x: this.pointer.x, y: this.pointer.y })
      }
    } else if (this.cellHover || !this.cellTip.hidden) this.setCellHover(null)

    this.zoomNarration(s)
    // bip du scanner quand la ligne de balayage passe sur le sein
    if (this.activeKind === 'macro') {
      const by = 0.72
      if (this.lastScanY > by && this.world.scanY <= by) this.sound.cue('scan')
      this.lastScanY = this.world.scanY
    }

    // chapitres : le sujet glisse vers la gauche pour ne pas passer sous le panneau d'étape
    const wantShift = s.section !== 1 && this.size.w > 820 ? 0.11 : 0
    this.viewShift += (wantShift - this.viewShift) * Math.min(1, dt * 3)
    // téléphone : le sujet monte dans l'espace libre au-dessus du texte (128 px = en-tête et numéros de chapitres)
    const sheet = s.section !== 1 && this.size.w <= 820 ? this.ui.querySelector('.panel-step.open.expanded') : null
    const wantY = sheet ? Math.max(0, 0.5 - (128 + sheet.getBoundingClientRect().top) / 2 / this.size.h) : 0
    this.viewShiftY += (wantY - this.viewShiftY) * Math.min(1, dt * 3)
    if (Math.abs(this.viewShift + this.viewShiftY - this.viewShiftApplied) > 1e-4) {
      this.viewShiftApplied = this.viewShift + this.viewShiftY
      const { w: vw, h: vh } = this.size
      if (this.viewShiftApplied < 1e-3) this.camera.clearViewOffset()
      else this.camera.setViewOffset(vw, vh, vw * this.viewShift, vh * this.viewShiftY, vw, vh)
      this.scope.el.style.setProperty('--cx', `${(50 - this.viewShift * 100).toFixed(2)}%`)
      this.scope.el.style.setProperty('--cy', `${(46 - this.viewShiftY * 100 + (this.viewShiftY > 0.01 ? 4 : 0)).toFixed(2)}%`)
    }

    this.postfx.setDepthOfField(s.modes.cinematic, this.director.focusDistance)
    this.postfx.render()

    const { w, h } = this.size
    const anat = s.section === 1 && !this.transitioning
    this.labels.update(this.camera, this.world.layers, w, h, s.hovered, s.modes.anatomic && anat, anat ? this.world.layers.explodeAmount : 0)
    const tagStep =
      s.section === 2 ? this.formation.step : s.section === 3 ? this.types.tagStep : s.section === 4 ? this.stages.tagStep : (this.chapters[s.section]?.tagStep?.() ?? 0)
    this.tags.update(this.camera, this.sceneOf(this.activeKind), tagStep, w, h)
    this.hud.update(this.camera, this.director.focusDistance, this.world.scanY, h)

    // rafraîchissement UI à 4 Hz (fps, curseur animé)
    this.uiTick += dt
    if (this.uiTick > 0.25) {
      this.uiTick = 0
      this.store.set({ fps: Math.round(this.quality.fps) })
      this.refreshUI()
    }
  }
}

/**
 * Traduction des gestes en commandes
 * ------------------------------------------------------------------
 *   main ouverte qui bouge   → rotation orbitale
 *   pincement + monter/baisser → zoom avant / arrière
 *   deux mains qui s'écartent → vue éclatée (écartement proportionnel)
 *   poing fermé (maintenu)   → pause / reprise
 *   index pointé             → pointeur 3D ; immobile 1,2 s sur une structure → sélection
 *   index pointé puis plié vers le pouce → clic sur ce qui était visé
 *   swipe gauche / droite    → étape (ou chapitre) suivante / précédente
 *
 * Robustesse :
 *  - posture validée après 3 images identiques (anti-clignotement) ;
 *  - signaux continus lissés par filtre One Euro ;
 *  - swipe = déplacement horizontal rapide (> 25 % du champ en < 0,3 s),
 *    pendant lequel la rotation est suspendue pour ne pas « tirer » le modèle ;
 *  - délais de grâce (cooldown) après pause et swipe.
 */
import { OneEuroFilter, OneEuroFilter2D } from './OneEuroFilter.ts'
import { classifyPose, isSnapReady, isSnapReleased, palmCenter, type Pose } from './poses.ts'
import type { HandFrame } from './HandTracker'

export interface GestureActions {
  rotate: (dAzimuth: number, dPolar: number) => void
  zoom: (factor: number) => void
  explode: (v: number) => void
  canExplode: () => boolean
  togglePause: () => void
  point: (ndc: { x: number; y: number } | null) => void
  getHovered: () => string | null
  select: () => void
  swipe: (dir: 1 | -1) => void
  /** claquement de doigts → suivant */
  snap: () => void
  /** ✌️ maintenu : fermer la fenêtre ouverte */
  close: () => void
  /** mode autopalpation : position des pulpes (0..1, image en miroir) */
  palpate: (p: { x: number; y: number } | null, landmarks?: { x: number; y: number; z: number }[]) => void
}

export type GestureLabel = 'none' | 'open' | 'pinch' | 'fist' | 'point' | 'two' | 'swipe-left' | 'swipe-right' | 'snap' | 'snapready' | 'palpate' | 'peace' | 'tap'

export interface GestureStatus {
  label: GestureLabel
  /** progression de la sélection par immobilité (0..1) */
  dwell: number
  /** position du pointeur à l'écran (0..1), si index pointé */
  cursor: { x: number; y: number } | null
}

const STABLE_FRAMES = 3
const DWELL_TIME = 1.2
const SWIPE_DIST = 0.25
const SWIPE_WINDOW = 0.3
const ROT_GAIN = 4.2 // radians pour une traversée complète du champ

export class GestureController {
  onStatus: (s: GestureStatus) => void = () => {}
  /** multiplicateur de rotation / zoom (réglable dans le panneau) */
  sensitivity = 1
  /** 'palpate' : la main sert à palper le sein (chapitre 7) au lieu de piloter la caméra */
  mode: 'navigate' | 'palpate' = 'navigate'
  /**
   * Conversion image caméra (0..1) → écran (0..1). En vue miroir, c'est le
   * recadrage « cover » de la vidéo : le curseur tombe alors exactement sur le
   * bout du doigt dessiné. Sans vue miroir : zone de confort agrandie.
   */
  mapPoint: ((x: number, y: number) => { x: number; y: number }) | null = null
  /** gestes « suivant » activés (réglables dans le panneau) */
  useSnap = true
  useSwipe = true
  private snapReadySince = 0
  private snapReadyLast = -1
  private snapCooldown = 0
  private snapLabelUntil = 0
  private readonly pads = new OneEuroFilter2D(1.2, 1.0)
  private palpating = false
  /** clic « dans l'air » : pointer puis pincer rapidement */
  private lastPointT = -1
  /** visées des dernières 0,4 s : en se pliant, l'index descend et quitte la cible, on clique donc là où il visait avant */
  private aims: { ndc: { x: number; y: number }; key: string | null }[] = []
  private aimTimes: number[] = []
  private tapping = false
  private tapLabelUntil = 0
  private closeArmed = true
  private closeCooldown = 0
  private readonly a: GestureActions

  private pose: Pose = 'none'
  private candidate: Pose = 'none'
  private candidateFrames = 0
  private poseSince = 0

  private readonly palm = new OneEuroFilter2D(1.0, 0.8)
  private readonly tip = new OneEuroFilter2D(0.9, 1.2)
  private readonly spread = new OneEuroFilter(0.8, 0.3)
  private last: { x: number; y: number } | null = null
  private history: { x: number; y: number; t: number }[] = []

  private swipeUntil = 0
  private swipeLabel: GestureLabel = 'none'
  private pauseArmed = true
  private pauseCooldown = 0
  private dwellStart = 0
  private dwellTarget: string | null = null
  private lastExplode = -1
  private pointing = false

  constructor(actions: GestureActions) {
    this.a = actions
  }

  reset() {
    this.pose = this.candidate = 'none'
    this.candidateFrames = 0
    this.palm.reset()
    this.tip.reset()
    this.spread.reset()
    this.last = null
    this.history = []
    this.pointing = this.tapping = false
    this.aims = []
    this.aimTimes = []
    this.a.point(null)
    this.dwellTarget = null
  }

  update(f: HandFrame) {
    const t = f.time
    let status: GestureStatus = { label: 'none', dwell: 0, cursor: null }

    /* ---------- claquement de doigts (détecté sur la posture brute : le geste dure 1 à 3 images) ---------- */
    if (f.hands.length >= 1) {
      const lm0 = f.hands[0].landmarks
      if (isSnapReady(lm0)) {
        if (this.snapReadyLast < 0 || t - this.snapReadyLast > 0.2) this.snapReadySince = t
        this.snapReadyLast = t
      } else if (this.useSnap && this.snapReadyLast > 0 && t - this.snapReadyLast < 0.3 && this.snapReadyLast - this.snapReadySince > 0.08 && t > this.snapCooldown && isSnapReleased(lm0)) {
        this.snapReadyLast = -1
        this.snapCooldown = t + 1
        this.snapLabelUntil = t + 0.9
        this.a.snap()
      }
    }

    /* ---------- mode autopalpation : la main palpe le sein ---------- */
    if (this.mode === 'palpate') {
      const lm0 = f.hands[0]?.landmarks
      if (lm0 && classifyPose(lm0) !== 'fist') {
        // centre des pulpes de l'index, du majeur et de l'annulaire
        const x = (lm0[8].x + lm0[12].x + lm0[16].x) / 3
        const y = (lm0[8].y + lm0[12].y + lm0[16].y) / 3
        this.palpating = true
        this.a.palpate(this.pads.filter(x, y, t), lm0)
        this.onStatus({ label: t < this.snapLabelUntil ? 'snap' : 'palpate', dwell: 0, cursor: null })
      } else {
        if (this.palpating) this.a.palpate(null)
        this.palpating = false
        this.pads.reset()
        this.onStatus({ label: t < this.snapLabelUntil ? 'snap' : 'none', dwell: 0, cursor: null })
      }
      return
    }
    if (this.palpating) {
      this.palpating = false
      this.a.palpate(null)
    }

    /* ---------- deux mains : vue éclatée ---------- */
    if (f.hands.length >= 2) {
      this.leavePointing()
      this.last = null
      const [a, b] = f.hands.map((h) => palmCenter(h.landmarks))
      const dist = this.spread.filter(Math.hypot(a.x - b.x, a.y - b.y), t)
      if (this.a.canExplode()) {
        const v = Math.min(1, Math.max(0, (dist - 0.18) / 0.42))
        if (Math.abs(v - this.lastExplode) > 0.01) {
          this.lastExplode = v
          this.a.explode(v)
        }
      }
      this.onStatus({ label: 'two', dwell: 0, cursor: null })
      return
    }
    this.spread.reset()
    this.lastExplode = -1

    if (f.hands.length === 0) {
      this.leavePointing()
      this.last = null
      this.history = []
      this.setPose('none', t)
      this.onStatus({ label: t < this.swipeUntil ? this.swipeLabel : 'none', dwell: 0, cursor: null })
      return
    }

    /* ---------- une main ---------- */
    const lm = f.hands[0].landmarks
    let raw = classifyPose(lm, this.pose === 'pinch')
    // les autres doigts sont déjà repliés : un index qui se plie ressemble à un poing. Juste après une visée, c'est un clic.
    if (raw === 'fist' && (this.tapping || this.aimed(t))) raw = 'pinch'
    this.debounce(raw, t)
    const pose = this.pose

    const pc = palmCenter(lm)
    const palm = this.palm.filter(pc.x, pc.y, t)

    // historique pour le swipe (main ouverte uniquement)
    if (pose === 'open') {
      this.history.push({ x: palm.x, y: palm.y, t })
      while (this.history.length && t - this.history[0].t > SWIPE_WINDOW) this.history.shift()
    } else this.history = []

    switch (pose) {
      case 'open': {
        const swiped = this.detectSwipe(t)
        if (!swiped && this.last && t > this.swipeUntil) {
          const dx = palm.x - this.last.x
          const dy = palm.y - this.last.y
          // vitesse instantanée élevée = début probable de swipe : pas de rotation
          if (Math.hypot(dx, dy) < 0.035) this.a.rotate(-dx * ROT_GAIN * this.sensitivity, -dy * ROT_GAIN * 0.7 * this.sensitivity)
        }
        this.last = { ...palm }
        this.leavePointing()
        status.label = t < this.swipeUntil ? this.swipeLabel : 'open'
        break
      }
      case 'peace': {
        // ✌️ maintenu 0,3 s : ferme la fenêtre ouverte
        this.last = null
        this.leavePointing()
        if (this.closeArmed && t - this.poseSince > 0.3 && t > this.closeCooldown) {
          this.closeArmed = false
          this.closeCooldown = t + 1
          this.a.close()
        }
        status.label = 'peace'
        break
      }
      case 'pinch': {
        // pincement juste après avoir visé un bouton = clic
        const aim = t - this.poseSince < 0.05 ? this.aimed(t) : null
        if (aim) {
          this.aims = []
          this.aimTimes = []
          this.tapping = true
          this.tapLabelUntil = t + 0.7
          this.a.point(aim) // revient sur la cible visée
          this.a.select()
        }
        const mid = { x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 }
        const p = this.tip.filter(mid.x, mid.y, t)
        if (this.last) {
          const dy = p.y - this.last.y
          // main qui monte (dy < 0) → on se rapproche
          if (!this.tapping && Math.abs(dy) < 0.05) this.a.zoom(Math.exp(dy * 3.2 * this.sensitivity))
        }
        this.last = { ...p }
        this.leavePointing()
        status.label = 'pinch'
        break
      }
      case 'fist': {
        this.last = null
        this.leavePointing()
        if (this.pauseArmed && t - this.poseSince > 0.35 && t > this.pauseCooldown) {
          this.pauseArmed = false
          this.pauseCooldown = t + 1
          this.a.togglePause()
        }
        status.label = 'fist'
        break
      }
      case 'point': {
        this.last = null
        if (raw !== 'point') break // l'index se plie : on garde la dernière visée
        const p = this.tip.filter(lm[8].x, lm[8].y, t)
        const m = this.mapPoint ? this.mapPoint(p.x, p.y) : { x: 0.5 + (p.x - 0.5) * 1.45, y: 0.5 + (p.y - 0.5) * 1.45 }
        const sx = Math.min(1, Math.max(0, m.x))
        const sy = Math.min(1, Math.max(0, m.y))
        this.pointing = true
        const ndc = { x: sx * 2 - 1, y: -(sy * 2 - 1) }
        this.a.point(ndc)
        this.lastPointT = t
        this.aims.push({ ndc, key: this.a.getHovered() })
        this.aimTimes.push(t)
        while (t - this.aimTimes[0] > 0.4) {
          this.aims.shift()
          this.aimTimes.shift()
        }
        status = { label: 'point', cursor: { x: sx, y: sy }, dwell: this.updateDwell(t) }
        break
      }
      default:
        this.last = null
        this.leavePointing()
    }
    if (pose !== 'pinch') this.tapping = false
    if (pose !== 'fist') this.pauseArmed = true
    if (pose !== 'peace') this.closeArmed = true
    if (t < this.tapLabelUntil) status.label = 'tap'
    if (pose === 'snapready') status.label = 'snapready'
    if (t < this.snapLabelUntil) status.label = 'snap'
    this.onStatus(status)
  }

  /* ---------------------------------------------------------------- */
  /** Cible la plus longtemps visée dans les dernières 0,4 s (null : rien de visé, ou visée trop ancienne). */
  private aimed(t: number) {
    if (t - this.lastPointT > 0.6) return null
    const n = new Map<string, number>()
    for (const a of this.aims) if (a.key) n.set(a.key, (n.get(a.key) ?? 0) + 1)
    const key = [...n].sort((a, b) => b[1] - a[1])[0]
    return key && key[1] >= 3 ? this.aims.findLast((a) => a.key === key[0])!.ndc : null
  }

  private debounce(raw: Pose, t: number) {
    if (raw === this.candidate) this.candidateFrames++
    else {
      this.candidate = raw
      this.candidateFrames = 1
    }
    if (this.candidateFrames >= STABLE_FRAMES && this.candidate !== this.pose) this.setPose(this.candidate, t)
  }

  private setPose(p: Pose, t: number) {
    if (p === this.pose) return
    this.pose = p
    this.poseSince = t
    this.last = null
    this.tip.reset()
  }

  private detectSwipe(t: number): boolean {
    if (!this.useSwipe || t < this.swipeUntil || this.history.length < 3) return false
    const first = this.history[0]
    const lastH = this.history[this.history.length - 1]
    const dx = lastH.x - first.x
    const dy = lastH.y - first.y
    if (Math.abs(dx) > SWIPE_DIST && Math.abs(dy) < Math.abs(dx) * 0.5) {
      // main qui part vers la gauche = page suivante (comme tourner une page)
      const dir: 1 | -1 = dx < 0 ? 1 : -1
      this.a.swipe(dir)
      this.swipeLabel = dx < 0 ? 'swipe-left' : 'swipe-right'
      this.swipeUntil = t + 0.9
      this.history = []
      return true
    }
    return false
  }

  private updateDwell(t: number): number {
    const h = this.a.getHovered()
    if (!h) {
      this.dwellTarget = null
      return 0
    }
    if (h !== this.dwellTarget) {
      this.dwellTarget = h
      this.dwellStart = t
    }
    const p = (t - this.dwellStart) / DWELL_TIME
    if (p >= 1) {
      this.a.select()
      this.dwellStart = t + 1.5 // pas de re-sélection immédiate
      return 1
    }
    return Math.max(0, p)
  }

  /** Ne libère le pointeur qu'une fois, à la sortie de la posture (n'écrase pas le survol souris). */
  private leavePointing() {
    if (this.pointing) {
      this.pointing = false
      this.a.point(null)
    }
    this.dwellTarget = null
  }
}

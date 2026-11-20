/**
 * Retour visuel du contrôle gestuel
 *  - miniature webcam (miroir) + squelette des mains en cyan
 *  - pastille du geste reconnu (icône + action)
 *  - aide repliable listant les gestes
 *  - curseur « main » à l'écran quand l'index pointe, avec anneau de sélection
 */
import type { GestureLabel, GestureStatus } from '../gestures/GestureController'
import { HAND_CONNECTIONS, type HandFrame } from '../gestures/HandTracker'
import { $, html } from './dom'

const LABELS: Record<GestureLabel, [string, string]> = {
  none: ['·', 'Montrez votre main'],
  open: ['✋', 'Main ouverte : rotation'],
  pinch: ['🤏', 'Pincement : zoom (montez / descendez)'],
  fist: ['✊', 'Poing : pause / reprise'],
  point: ['☝️', 'Index : viser · 1 s ou pincer pour cliquer'],
  peace: ['✌️', 'V : fermer la fenêtre'],
  tap: ['👌', 'Pincement : clic'],
  two: ['🙌', 'Deux mains : vue éclatée'],
  'swipe-left': ['👈', 'Swipe : suivant'],
  'swipe-right': ['👉', 'Swipe : précédent'],
  snap: ['🫰', 'Claquement : suivant'],
  snapready: ['🫰', 'Prêt à claquer…'],
  palpate: ['🖐️', 'Palpation en cours'],
}

const HELP: [string, string][] = [
  ['✋', 'Main ouverte qui bouge : tourner le modèle'],
  ['🤏', 'Pincer puis monter / descendre : zoomer'],
  ['🙌', 'Deux mains qui s’écartent : vue éclatée'],
  ['✊', 'Poing fermé : pause / reprise'],
  ['☝️', 'Index pointé : viser un bouton ou une structure ; rester 1 s, ou pincer, pour cliquer'],
  ['✌️', 'V (index + majeur) : fermer la fenêtre ouverte'],
  ['🫰', 'Claquer des doigts : étape suivante'],
  ['👈', 'Swipe gauche / droite : étape suivante / précédente'],
  ['🖐️', 'Autopalpation « À vous » : bougez la main pour palper'],
]

export class GesturePanel {
  readonly el: HTMLElement
  readonly cursor: HTMLElement
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly chipIcon: HTMLElement
  private readonly chipText: HTMLElement
  private readonly status: HTMLElement
  readonly pop: HTMLElement
  private lastLabel: GestureLabel = 'none'
  /** geste nouvellement reconnu (pour le son) */
  onNewGesture: (label: GestureLabel) => void = () => {}
  onClose: () => void = () => {}
  onSensitivity: (v: number) => void = () => {}
  onRecalibrate: () => void = () => {}
  onNextGestures: (snap: boolean, swipe: boolean) => void = () => {}
  onMirror: (on: boolean) => void = () => {}
  /** vue miroir plein écran demandée */
  mirror = true

  constructor(parent: HTMLElement, video: HTMLVideoElement) {
    this.el = html(`
      <section class="glass gesture-panel" aria-label="Contrôle gestuel" inert>
        <header>
          <span class="eyebrow mono">Gestes · webcam</span>
          <button type="button" class="gp-help" aria-expanded="false" title="Liste des gestes">?</button>
          <button type="button" class="gp-close" aria-label="Arrêter le contrôle gestuel">×</button>
        </header>
        <div class="gp-video"><canvas></canvas><p class="gp-status mono">Initialisation…</p></div>
        <div class="gp-chip" role="status" aria-live="polite"><span class="gp-icon">·</span><span class="gp-text">Montrez votre main</span></div>
        <ul class="gp-list">${HELP.map(([i, t]) => `<li><span>${i}</span>${t}</li>`).join('')}</ul>
        <label class="check gp-mirror"><input type="checkbox" data-mirror checked /> Plein écran (miroir)</label>
        <div class="gp-next"><span class="mono">Suivant par</span>
          <label class="check"><input type="checkbox" data-next-g="snap" checked /> 🫰 claquement</label>
          <label class="check"><input type="checkbox" data-next-g="swipe" checked /> 👈 swipe</label></div>
        <label class="gp-sens"><span class="mono">Sensibilité</span><input class="range" type="range" min="40" max="200" value="100" aria-label="Sensibilité des gestes" /></label>
        <button type="button" class="gp-recal mono">Recalibrer</button>
        <p class="gp-privacy">Analyse locale : aucune image ne quitte votre appareil.</p>
      </section>`)
    this.cursor = html(`<div class="hand-cursor" aria-hidden="true"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18"/><circle class="dwell" cx="22" cy="22" r="18"/></svg><i></i></div>`)
    const box = $(this.el, '.gp-video')
    video.classList.add('gp-cam')
    box.prepend(video)
    this.canvas = $<HTMLCanvasElement>(this.el, 'canvas')
    this.ctx = this.canvas.getContext('2d')!
    this.chipIcon = $(this.el, '.gp-icon')
    this.chipText = $(this.el, '.gp-text')
    this.status = $(this.el, '.gp-status')
    const help = $(this.el, '.gp-help')
    help.addEventListener('click', () => {
      const open = this.el.classList.toggle('help')
      help.setAttribute('aria-expanded', String(open))
    })
    $(this.el, '.gp-close').addEventListener('click', () => this.onClose())
    const sens = $<HTMLInputElement>(this.el, '.gp-sens input')
    sens.addEventListener('input', () => this.onSensitivity(Number(sens.value) / 100))
    $(this.el, '.gp-recal').addEventListener('click', () => this.onRecalibrate())
    const mirrorBox = $<HTMLInputElement>(this.el, '[data-mirror]')
    mirrorBox.addEventListener('change', () => {
      this.mirror = mirrorBox.checked
      this.onMirror(this.mirror)
    })
    const snapBox = $<HTMLInputElement>(this.el, '[data-next-g="snap"]')
    const swipeBox = $<HTMLInputElement>(this.el, '[data-next-g="swipe"]')
    const emit = () => this.onNextGestures(snapBox.checked, swipeBox.checked)
    snapBox.addEventListener('change', emit)
    swipeBox.addEventListener('change', emit)
    this.pop = html(`<div class="gesture-pop" aria-hidden="true"><span></span><b></b></div>`)
    parent.append(this.el, this.cursor, this.pop)
  }

  /** Grande icône éphémère au centre : confirme les gestes qui déclenchent une action. */
  private flash(label: GestureLabel) {
    const [icon, text] = LABELS[label]
    this.pop.querySelector('span')!.textContent = icon
    this.pop.querySelector('b')!.textContent = text.split(' : ')[1] ?? text
    this.pop.classList.remove('on')
    void this.pop.offsetWidth
    this.pop.classList.add('on')
  }

  setVisible(on: boolean) {
    this.el.classList.toggle('open', on)
    this.el.inert = !on
    document.querySelector('.ui')?.classList.toggle('gestures-on', on)
    if (!on) this.cursor.classList.remove('on')
  }

  setMessage(text: string | null) {
    this.status.textContent = text ?? ''
    this.status.classList.toggle('on', !!text)
  }

  /** Dessine le squelette des mains (coordonnées déjà en miroir). */
  draw(f: HandFrame) {
    const c = this.canvas
    const w = (c.width = c.clientWidth * devicePixelRatio)
    const h = (c.height = c.clientHeight * devicePixelRatio)
    const g = this.ctx
    g.clearRect(0, 0, w, h)
    g.lineWidth = 2 * devicePixelRatio
    g.lineCap = 'round'
    for (const hand of f.hands) {
      const lm = hand.landmarks
      g.strokeStyle = 'rgba(0, 229, 255, 0.9)'
      g.shadowColor = '#00E5FF'
      g.shadowBlur = 6
      g.beginPath()
      for (const [a, b] of HAND_CONNECTIONS) {
        g.moveTo(lm[a].x * w, lm[a].y * h)
        g.lineTo(lm[b].x * w, lm[b].y * h)
      }
      g.stroke()
      g.shadowBlur = 0
      for (let i = 0; i < lm.length; i++) {
        g.fillStyle = i === 4 || i === 8 ? '#FFC857' : '#E8F4F8'
        g.beginPath()
        g.arc(lm[i].x * w, lm[i].y * h, (i === 4 || i === 8 ? 3 : 2) * devicePixelRatio, 0, Math.PI * 2)
        g.fill()
      }
    }
    if (f.hands.length) this.setMessage(null)
  }

  setStatus(s: GestureStatus) {
    if (s.label !== this.lastLabel) {
      if (s.label !== 'none' && s.label !== 'snapready') {
        this.onNewGesture(s.label)
        this.chipIcon.parentElement!.classList.remove('flash')
        void this.chipIcon.offsetWidth
        this.chipIcon.parentElement!.classList.add('flash')
      }
      if (['snap', 'swipe-left', 'swipe-right', 'fist', 'peace', 'tap'].includes(s.label)) this.flash(s.label)
      this.lastLabel = s.label
    }
    const [icon, text] = LABELS[s.label]
    if (this.chipText.textContent !== text) {
      this.chipIcon.textContent = icon
      this.chipText.textContent = text
      this.el.dataset.gesture = s.label
    }
    const cur = this.cursor
    cur.classList.toggle('on', !!s.cursor)
    if (s.cursor) {
      cur.style.transform = `translate(${(s.cursor.x * innerWidth).toFixed(1)}px, ${(s.cursor.y * innerHeight).toFixed(1)}px)`
      cur.style.setProperty('--p', s.dwell.toFixed(3))
    }
  }
}

/**
 * Calibration (≈ 10 s, au premier lancement) : on vérifie que les trois postures
 * de base sont bien reconnues avec la caméra et la lumière de la personne.
 * Pendant la calibration, les gestes ne déclenchent aucune action.
 */
const CALIB: { label: GestureLabel; icon: string; text: string; hold: number }[] = [
  { label: 'open', icon: '✋', text: 'Montrez votre main ouverte, paume vers l’écran', hold: 0.8 },
  { label: 'fist', icon: '✊', text: 'Fermez le poing', hold: 0.6 },
  { label: 'point', icon: '☝️', text: 'Pointez l’index vers l’écran', hold: 0.8 },
  { label: 'pinch', icon: '🤏', text: 'Pincez le pouce et l’index', hold: 0.6 },
]
const CALIB_KEY = 'cv3d.gestures.calibrated'

export class GestureCalibration {
  readonly el: HTMLElement
  private step = 0
  private since = 0
  private resolve: (() => void) | null = null

  constructor(parent: HTMLElement) {
    this.el = html(`
      <div class="calib" role="dialog" aria-modal="false" aria-label="Calibration des gestes" hidden>
        <div class="glass calib-card">
          <span class="eyebrow mono">Calibration · 10 secondes</span>
          <h2>On vérifie que la caméra vous voit bien</h2>
          <ol>${CALIB.map((c) => `<li><span class="calib-icon">${c.icon}</span><span>${c.text}</span><i class="calib-bar"><b></b></i></li>`).join('')}</ol>
          <p class="calib-tip">Conseils : bonne lumière, main à 40-70 cm, fond peu chargé.</p>
          <button type="button" class="btn" data-skip>Passer</button>
        </div>
      </div>`)
    $(this.el, '[data-skip]').addEventListener('click', () => this.finish())
    parent.append(this.el)
  }

  static get done(): boolean {
    try {
      return localStorage.getItem(CALIB_KEY) === '1'
    } catch {
      return false
    }
  }

  get running() {
    return this.resolve !== null
  }

  start(): Promise<void> {
    this.step = 0
    this.since = 0
    this.el.hidden = false
    this.render(0)
    return new Promise((r) => (this.resolve = r))
  }

  /** À appeler à chaque image analysée. */
  feed(label: GestureLabel, t: number) {
    if (!this.running) return
    const c = CALIB[this.step]
    if (label === c.label) {
      if (!this.since) this.since = t
      const p = Math.min(1, (t - this.since) / c.hold)
      this.render(p)
      if (p >= 1) {
        this.step++
        this.since = 0
        if (this.step >= CALIB.length) return this.finish()
        this.render(0)
      }
    } else {
      this.since = 0
      this.render(0)
    }
  }

  private render(p: number) {
    this.el.querySelectorAll('li').forEach((li, i) => {
      li.classList.toggle('done', i < this.step)
      li.classList.toggle('current', i === this.step)
      ;(li.querySelector('b') as HTMLElement).style.width = `${i < this.step ? 100 : i === this.step ? p * 100 : 0}%`
    })
  }

  finish() {
    try {
      localStorage.setItem(CALIB_KEY, '1')
    } catch {
      /* stockage indisponible : on recalibrera la prochaine fois */
    }
    this.el.hidden = true
    this.resolve?.()
    this.resolve = null
  }
}

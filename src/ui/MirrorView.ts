/**
 * Vue miroir plein écran (mode gestuel)
 * ------------------------------------------------------------------
 * Comme un miroir augmenté : la webcam devient le fond de toute la scène 3D
 * (en miroir, recadrée pour couvrir l'écran sans déformation), le modèle
 * holographique flotte devant la personne, et le squelette de ses mains est
 * dessiné en grand, exactement sur ses mains.
 *
 * La vidéo est un fond de scène Three.js (VideoTexture) : le post-traitement
 * (bloom, tone mapping) s'applique normalement, sans problème de transparence.
 */
import * as THREE from 'three'
import { HAND_CONNECTIONS, type HandFrame } from '../gestures/HandTracker'
import { html } from './dom'

const HAND_COLORS = ['#B48CFF', '#FFC857'] // une couleur par main, comme une signature visuelle

export class MirrorView {
  enabled = false
  readonly overlay: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly texture: THREE.VideoTexture
  private readonly video: HTMLVideoElement
  private readonly scenes: { scene: THREE.Scene; bg: THREE.Color | THREE.Texture | null }[]
  /** affichage de la vidéo à l'écran (mode « cover ») */
  private disp = { w: 1, h: 1, x0: 0, y0: 0 }

  constructor(parent: HTMLElement, video: HTMLVideoElement, scenes: THREE.Scene[]) {
    this.video = video
    this.texture = new THREE.VideoTexture(video)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.scenes = scenes.map((scene) => ({ scene, bg: scene.background as THREE.Color | null }))
    this.overlay = html<HTMLCanvasElement>(`<canvas class="hand-overlay" aria-hidden="true"></canvas>`)
    this.ctx = this.overlay.getContext('2d')!
    parent.prepend(this.overlay)
    video.addEventListener('loadedmetadata', () => this.layout())
    window.addEventListener('resize', () => this.layout())
  }

  setEnabled(on: boolean) {
    this.enabled = on
    for (const s of this.scenes) {
      s.scene.background = on ? this.texture : s.bg
      // fond légèrement assombri : l'hologramme reste lisible et la vidéo ne déclenche pas le bloom
      s.scene.backgroundIntensity = on ? 0.62 : 1
    }
    document.querySelector('.ui')?.classList.toggle('mirror', on)
    this.overlay.classList.toggle('on', on)
    if (!on) this.ctx.clearRect(0, 0, this.overlay.width, this.overlay.height)
    this.layout()
  }

  /** Recadrage « cover » + miroir, appliqué à la texture et au dessin des mains. */
  layout() {
    const W = innerWidth
    const H = innerHeight
    const vw = this.video.videoWidth || 640
    const vh = this.video.videoHeight || 480
    const scale = Math.max(W / vw, H / vh)
    const dw = vw * scale
    const dh = vh * scale
    this.disp = { w: dw, h: dh, x0: (dw - W) / 2, y0: (dh - H) / 2 }
    // miroir horizontal : x de la texture inversé
    this.texture.repeat.set(-W / dw, H / dh)
    this.texture.offset.set(1 - (dw - W) / (2 * dw), (dh - H) / (2 * dh))
    this.overlay.width = W * devicePixelRatio
    this.overlay.height = H * devicePixelRatio
  }

  /** Point de l'image caméra (0..1, déjà en miroir) → position à l'écran (0..1). */
  toScreen01(x: number, y: number): { x: number; y: number } {
    const { w, h, x0, y0 } = this.disp
    return { x: (x * w - x0) / innerWidth, y: (y * h - y0) / innerHeight }
  }

  /** Dessine les mains à taille réelle, sur l'image miroir. */
  draw(f: HandFrame) {
    if (!this.enabled) return
    const g = this.ctx
    const dpr = devicePixelRatio
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, innerWidth, innerHeight)
    const { w, h, x0, y0 } = this.disp
    // les points MediaPipe sont déjà en miroir (x inversé par le tracker)
    const X = (x: number) => x * w - x0
    const Y = (y: number) => y * h - y0
    f.hands.forEach((hand, k) => {
      const lm = hand.landmarks
      const color = HAND_COLORS[k % 2]
      g.lineWidth = 3
      g.lineCap = 'round'
      g.strokeStyle = color
      g.shadowColor = color
      g.shadowBlur = 12
      g.beginPath()
      for (const [a, b] of HAND_CONNECTIONS) {
        g.moveTo(X(lm[a].x), Y(lm[a].y))
        g.lineTo(X(lm[b].x), Y(lm[b].y))
      }
      g.stroke()
      g.shadowBlur = 0
      for (let i = 0; i < lm.length; i++) {
        const tip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20
        g.fillStyle = '#ffffff'
        g.beginPath()
        g.arc(X(lm[i].x), Y(lm[i].y), tip ? 6 : 4, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = color
        g.lineWidth = 2
        g.stroke()
      }
    })
    // deux mains : distance affichée entre les paumes (repère pour la vue éclatée)
    if (f.hands.length === 2) {
      const [a, b] = f.hands.map((hd) => hd.landmarks[9])
      g.setLineDash([6, 6])
      g.strokeStyle = 'rgba(255,255,255,0.7)'
      g.lineWidth = 1.5
      g.beginPath()
      g.moveTo(X(a.x), Y(a.y))
      g.lineTo(X(b.x), Y(b.y))
      g.stroke()
      g.setLineDash([])
    }
  }
}

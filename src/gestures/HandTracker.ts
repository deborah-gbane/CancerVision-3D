/**
 * Suivi des mains par webcam (MediaPipe Hand Landmarker)
 * ------------------------------------------------------------------
 *  - Tout est local : le flux vidéo ne quitte jamais le navigateur.
 *  - La bibliothèque (~150 kB) et le modèle (7,5 Mo) ne sont chargés
 *    qu'au premier clic sur « Gestes » : aucun coût pour qui ne s'en sert pas.
 *  - Délégué GPU si possible, repli CPU sinon.
 *  - Détection cadencée sur les nouvelles images de la caméra
 *    (requestVideoFrameCallback), indépendamment du rendu 3D.
 */
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'

export interface TrackedHand {
  /** 21 points normalisés, X déjà inversé (effet miroir : on bouge à droite → ça va à droite) */
  landmarks: { x: number; y: number; z: number }[]
  /** main de la personne (MediaPipe) : 'Left' | 'Right' */
  side: string
}

export interface HandFrame {
  hands: TrackedHand[]
  /** secondes (horloge performance) */
  time: number
}

export type TrackerError = 'denied' | 'no-camera' | 'unsupported' | 'model'

const BASE = import.meta.env.BASE_URL

export class HandTracker {
  readonly video: HTMLVideoElement
  onFrame: (f: HandFrame) => void = () => {}
  private landmarker: HandLandmarker | null = null
  private stream: MediaStream | null = null
  private running = false
  private lastVideoTime = -1
  private rafId = 0

  constructor() {
    this.video = document.createElement('video')
    this.video.playsInline = true
    this.video.muted = true
    this.video.setAttribute('aria-hidden', 'true')
  }

  get active() {
    return this.running
  }

  async start(): Promise<void> {
    if (this.running) return
    if (!navigator.mediaDevices?.getUserMedia) throw 'unsupported' satisfies TrackerError

    // 1. caméra (demande d'autorisation)
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user', frameRate: { ideal: 30 } },
        audio: false,
      })
    } catch (e) {
      const name = (e as DOMException)?.name
      throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'no-camera') satisfies TrackerError
    }
    this.video.srcObject = this.stream
    await this.video.play()

    // 2. modèle (chargé une seule fois)
    if (!this.landmarker) {
      try {
        this.landmarker = await createLandmarker()
      } catch (e) {
        console.error('[Gestes] modèle indisponible', e)
        this.stop()
        throw 'model' satisfies TrackerError
      }
    }

    this.running = true
    this.loop()
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.rafId)
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.video.srcObject = null
    this.lastVideoTime = -1
  }

  private loop = () => {
    if (!this.running) return
    const v = this.video
    if (v.readyState >= 2 && v.currentTime !== this.lastVideoTime && this.landmarker) {
      this.lastVideoTime = v.currentTime
      const now = performance.now()
      const res = this.landmarker.detectForVideo(v, now)
      this.onFrame({
        time: now / 1000,
        hands: res.landmarks.map((lm: NormalizedLandmark[], i: number) => ({
          landmarks: lm.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z })),
          side: res.handedness[i]?.[0]?.categoryName ?? '',
        })),
      })
    }
    const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback
    if (rvfc) rvfc.call(v, this.loop)
    else this.rafId = requestAnimationFrame(this.loop)
  }
}

async function createLandmarker(): Promise<HandLandmarker> {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
  const fileset = await FilesetResolver.forVisionTasks(`${BASE}mediapipe`)
  const opts = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: `${BASE}models/hand_landmarker.task`, delegate },
    runningMode: 'VIDEO' as const,
    numHands: 2,
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.5,
  })
  try {
    return await HandLandmarker.createFromOptions(fileset, opts('GPU'))
  } catch (e) {
    console.warn('[Gestes] délégué GPU indisponible, repli CPU', e)
    return HandLandmarker.createFromOptions(fileset, opts('CPU'))
  }
}

/** Connexions du squelette de la main (pour le dessin). */
export const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
]

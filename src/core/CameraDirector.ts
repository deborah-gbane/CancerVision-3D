/**
 * Réalisateur caméra
 * ------------------------------------------------------------------
 * Trois régimes, choisis automatiquement :
 *  - vol scripté (flyTo) : trajectoire CatmullRomCurve3 avec point de
 *    passage surélevé, easing doux, cible interpolée en parallèle ;
 *  - cinématique : balancement lent autour de la cible (azimut ± 28°,
 *    légère respiration en distance et en hauteur), sans à-coup au démarrage ;
 *  - libre : OrbitControls (souris, tactile, clavier, et plus tard gestes).
 */
import * as THREE from 'three'
import gsap from 'gsap'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { LEFT_BREAST } from '../anatomy/torsoMath'

export interface Shot {
  position: THREE.Vector3
  target: THREE.Vector3
}

const C = LEFT_BREAST.center
const N = LEFT_BREAST.normal
const T = LEFT_BREAST.tangent

export const SHOTS = {
  wide: (): Shot => ({ position: new THREE.Vector3(0, 0.4, 16), target: new THREE.Vector3(0, 0.2, 0) }),
  torso: (): Shot => ({ position: new THREE.Vector3(2.6, 1.6, 10.5), target: new THREE.Vector3(0.3, 0.6, 0.3) }),
  breast: (): Shot => {
    const target = C.clone().addScaledVector(N, 0.2)
    return { position: target.clone().addScaledVector(N, 6.8).add(new THREE.Vector3(-1.6, 0.9, 0)), target }
  },
  /** coupe sagittale : la moitié latérale est retirée → on regarde la face de coupe depuis +X */
  sagittal: (): Shot => {
    const target = C.clone().addScaledVector(N, 0.25)
    return { position: target.clone().add(new THREE.Vector3(5.4, 0.7, 1.6)), target }
  },
  /** coupe axiale : le haut est retiré → vue plongeante */
  axial: (): Shot => {
    const target = C.clone().addScaledVector(N, 0.25)
    return { position: target.clone().add(new THREE.Vector3(0.8, 4.6, 3.4)), target }
  },
  exploded: (): Shot => {
    const target = C.clone().addScaledVector(N, 1.25).add(new THREE.Vector3(0, 0.12, 0))
    return { position: target.clone().addScaledVector(T, 5.6).addScaledVector(N, 2.4).add(new THREE.Vector3(0, 1.1, 0)), target }
  },
}

export class CameraDirector {
  readonly controls: OrbitControls
  readonly camera: THREE.PerspectiveCamera
  cinematic = false
  reducedMotion = false
  /** appelé quand l'utilisateur reprend la main pendant la cinématique */
  onUserTakeover: () => void = () => {}

  /** appelé à chaque vol : un déplacement demandé met fin à la pause (sinon il n'arriverait jamais) */
  onMove: () => void = () => {}
  /** dernier cadrage demandé (bouton « recentrer ») */
  home: Shot = SHOTS.breast()

  private flight: gsap.core.Tween | null = null
  private phase = 0
  private sway = { azimuth: 0, elevation: 0, radius: 6 }
  private readonly tmp = new THREE.Vector3()
  private readonly sph = new THREE.Spherical()

  constructor(camera: THREE.PerspectiveCamera, dom: HTMLElement) {
    this.camera = camera
    this.controls = new OrbitControls(camera, dom)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.07
    this.controls.enablePan = true
    this.controls.minDistance = 1.6
    this.controls.maxDistance = 22
    this.controls.listenToKeyEvents(window)
    // Reprise en main : seulement sur un vrai glissement (> 6 px) ou la molette,
    // pas sur un simple clic de sélection.
    let down: { x: number; y: number } | null = null
    dom.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }))
    window.addEventListener('pointerup', () => (down = null))
    dom.addEventListener('pointermove', (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) this.takeover()
    })
    dom.addEventListener('wheel', () => this.takeover(), { passive: true })
  }

  private takeover() {
    if (this.cinematic && !this.flight) this.onUserTakeover()
  }

  get target(): THREE.Vector3 {
    return this.controls.target
  }

  get flying(): boolean {
    return this.flight !== null
  }

  jumpTo(shot: Shot) {
    this.home = shot
    this.flight?.kill()
    this.flight = null
    this.controls.enabled = true // un vol coupé laissait la souris bloquée
    this.camera.position.copy(shot.position)
    this.controls.target.copy(shot.target)
    this.camera.lookAt(shot.target)
    this.captureSway()
  }

  /** Vol le long d'une courbe Catmull-Rom. Résout la promesse à l'arrivée. */
  flyTo(shot: Shot, duration = 2.4, ease = 'power2.inOut'): Promise<void> {
    this.onMove()
    this.home = shot
    if (this.reducedMotion || duration <= 0) {
      this.jumpTo(shot)
      return Promise.resolve()
    }
    this.flight?.kill()
    const from = this.camera.position.clone()
    const fromTarget = this.controls.target.clone()
    // point de passage : milieu surélevé et légèrement reculé → arc naturel
    const mid = from.clone().lerp(shot.position, 0.5)
    const lift = from.distanceTo(shot.position) * 0.18
    mid.y += lift
    mid.addScaledVector(mid.clone().sub(shot.target).normalize(), lift * 0.6)
    const curve = new THREE.CatmullRomCurve3([from, mid, shot.position], false, 'centripetal')

    const state = { t: 0 }
    this.controls.enabled = false
    return new Promise((resolve) => {
      this.flight = gsap.to(state, {
        t: 1,
        duration,
        ease,
        onUpdate: () => {
          curve.getPointAt(state.t, this.camera.position)
          this.controls.target.lerpVectors(fromTarget, shot.target, state.t)
          this.camera.lookAt(this.controls.target)
        },
        onComplete: () => {
          this.flight = null
          this.controls.enabled = true
          this.captureSway()
          resolve()
        },
        onInterrupt: () => resolve(), // vol remplacé par un autre : ne jamais laisser un chapitre attendre
      })
    })
  }

  setCinematic(on: boolean) {
    this.cinematic = on
    if (on) this.captureSway()
  }

  /** Mémorise la position courante comme centre du balancement (évite tout saut). */
  private captureSway() {
    this.sph.setFromVector3(this.tmp.subVectors(this.camera.position, this.controls.target))
    this.sway = { azimuth: this.sph.theta, elevation: this.sph.phi, radius: this.sph.radius }
    this.phase = 0
  }

  update(dt: number, paused: boolean) {
    if (this.flight) return
    if (this.cinematic && !paused) {
      this.phase += dt * (this.reducedMotion ? 0.06 : 0.16)
      const p = this.phase
      this.sph.set(
        this.sway.radius * (1 + 0.05 * Math.sin(p * 0.5)),
        this.sway.elevation + 0.07 * Math.sin(p * 0.7),
        this.sway.azimuth + 0.5 * Math.sin(p),
      )
      this.camera.position.setFromSpherical(this.sph).add(this.controls.target)
      this.camera.lookAt(this.controls.target)
    } else {
      this.controls.update()
    }
  }

  /**
   * Rotation orbitale programmatique (gestes). Comme un glisser souris :
   * coupe la cinématique et respecte les limites d'OrbitControls.
   */
  orbitBy(dAzimuth: number, dPolar: number) {
    if (this.flight) return
    this.takeover()
    this.sph.setFromVector3(this.tmp.subVectors(this.camera.position, this.controls.target))
    this.sph.theta += dAzimuth
    this.sph.phi = THREE.MathUtils.clamp(this.sph.phi + dPolar, 0.15, Math.PI - 0.15)
    this.camera.position.setFromSpherical(this.sph).add(this.controls.target)
    this.camera.lookAt(this.controls.target)
  }

  /** Zoom programmatique : factor < 1 rapproche. */
  dollyBy(factor: number) {
    if (this.flight) return
    this.takeover()
    this.sph.setFromVector3(this.tmp.subVectors(this.camera.position, this.controls.target))
    this.sph.radius = THREE.MathUtils.clamp(this.sph.radius * factor, this.controls.minDistance, this.controls.maxDistance)
    this.camera.position.setFromSpherical(this.sph).add(this.controls.target)
  }

  /** Distance caméra → cible (pour la profondeur de champ et l'échelle du HUD). */
  get focusDistance(): number {
    return this.camera.position.distanceTo(this.controls.target)
  }
}

/**
 * Intro cinématique (GSAP)
 * ------------------------------------------------------------------
 *  0.0 s  écran noir → fondu
 *  0.6 s  balayage du scanner : le torse apparaît sous la ligne
 *  4.2 s  vol caméra vers le sein (Catmull-Rom)
 *  6.0 s  apparition des structures internes
 *  7.2 s  la peau passe d'hologramme à réaliste
 *  9.6 s  main à l'utilisateur
 * Passable à tout moment (bouton ou Échap) : on saute à l'état final.
 */
import gsap from 'gsap'
import type { ScannerScene } from './ScannerScene'
import { type CameraDirector, SHOTS } from '../core/CameraDirector'
import { Y_MAX, Y_MIN } from '../anatomy/torsoMath'
import { sharedScanUniforms } from '../shaders/hologram'
import { INTRO_NARRATION } from '../content/sections'

export interface IntroDeps {
  world: ScannerScene
  director: CameraDirector
  blackout: HTMLElement
  say: (text: string) => void
}

export class IntroSequence {
  private tl: gsap.core.Timeline | null = null
  private resolve: (() => void) | null = null
  private readonly d: IntroDeps

  constructor(deps: IntroDeps) {
    this.d = deps
  }

  /** État de départ : rien n'est visible. */
  private reset() {
    const { world, director, blackout } = this.d
    sharedScanUniforms.uRevealY.value = Y_MAX + 0.5
    world.scanAuto = false
    world.scanY = Y_MAX + 0.3
    world.layers.innerReveal = 0
    world.layers.skinRealism = 0
    director.jumpTo(SHOTS.wide())
    blackout.style.opacity = '1'
  }

  play(): Promise<void> {
    this.tl?.kill()
    this.reset()
    const { world, director, blackout, say } = this.d
    const reveal = sharedScanUniforms.uRevealY

    return new Promise((resolve) => {
      this.resolve = resolve
      const tl = gsap.timeline({ onComplete: () => this.finish() })
      this.tl = tl

      tl.to(blackout, { opacity: 0, duration: 0.9, ease: 'power1.out' }, 0)

      // balayage : la ligne descend, le corps apparaît au-dessus d'elle
      const sweep = { y: Y_MAX + 0.3 }
      tl.to(
        sweep,
        {
          y: Y_MIN - 0.3,
          duration: 3.4,
          ease: 'power1.inOut',
          onUpdate: () => {
            world.scanY = sweep.y
            reveal.value = sweep.y
          },
        },
        0.6,
      )

      // vol caméra (la timeline attend la fin du vol via une durée équivalente)
      tl.call(() => void director.flyTo(SHOTS.breast(), 3.4, 'power3.inOut'), [], 4.2)

      tl.to(world.layers, { innerReveal: 1, duration: 1.6, ease: 'power1.out' }, 6.0)
      tl.to(world.layers, { skinRealism: 1, duration: 1.8, ease: 'power2.inOut' }, 7.2)
      tl.call(() => (world.scanAuto = true), [], 7.6)

      for (const n of INTRO_NARRATION) tl.call(() => say(n.text), [], n.t)
      tl.to({}, { duration: 0.01 }, 9.8)
    })
  }

  /** Saute à l'état final (Échap, bouton « Passer », ou animations réduites). */
  skip() {
    const { world, director, blackout, say } = this.d
    this.tl?.kill()
    this.tl = null
    gsap.killTweensOf(world.layers)
    sharedScanUniforms.uRevealY.value = Y_MIN - 1
    world.layers.innerReveal = 1
    world.layers.skinRealism = 1
    world.scanAuto = true
    blackout.style.opacity = '0'
    director.jumpTo(SHOTS.breast())
    say(INTRO_NARRATION[INTRO_NARRATION.length - 1].text)
    this.finish()
  }

  get playing() {
    return this.tl !== null
  }

  private finish() {
    this.tl = null
    sharedScanUniforms.uRevealY.value = Y_MIN - 1
    this.resolve?.()
    this.resolve = null
  }
}

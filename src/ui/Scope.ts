/**
 * Vignette « microscope »
 * Un masque noir percé d'un disque dont le rayon (--r) est animé :
 *  - grand ouvert (hors écran) à l'échelle anatomique,
 *  - cercle de ~47 vmin à l'échelle cellulaire (+ réticule et grossissement),
 *  - fermé (0) au moment où l'on change de scène : la coupure est invisible.
 */
import gsap from 'gsap'
import { $, html } from './dom'

export const SCOPE_OPEN = 150 // vmax : aucune vignette
export const SCOPE_MICRO = 47 // vmin

export class Scope {
  readonly el: HTMLElement
  private readonly mag: HTMLElement
  private readonly state = { r: SCOPE_OPEN, unit: 'vmax' as 'vmax' | 'vmin' }
  reducedMotion = false
  /** voir CameraDirector.onMove */
  onMove: () => void = () => {}

  constructor(parent: HTMLElement) {
    this.el = html(`
      <div class="scope" aria-hidden="true">
        <div class="scope-reticle"><i></i><i></i><span class="scope-mag mono">×1</span></div>
      </div>`)
    this.mag = $(this.el, '.scope-mag')
    parent.prepend(this.el)
    this.apply()
  }

  private apply() {
    this.el.style.setProperty('--r', `${this.state.r}${this.state.unit}`)
  }

  setMagnification(text: string) {
    this.mag.textContent = text
  }

  setReticle(on: boolean) {
    this.el.classList.toggle('micro', on)
  }

  /** Anime le rayon. On convertit vmax ↔ vmin au passage par 0 (fermé). */
  to(r: number, unit: 'vmax' | 'vmin', duration: number, ease = 'power2.inOut'): Promise<void> {
    this.onMove()
    if (this.reducedMotion) duration = Math.min(duration, 0.15)
    if (unit !== this.state.unit) {
      // conversion approximative pour éviter un saut visuel
      const ratio = Math.max(innerWidth, innerHeight) / Math.min(innerWidth, innerHeight)
      this.state.r = unit === 'vmin' ? this.state.r * ratio : this.state.r / ratio
      this.state.unit = unit
    }
    return new Promise((resolve) => {
      gsap.to(this.state, { r, duration, ease, overwrite: true, onUpdate: () => this.apply(), onComplete: () => resolve(), onInterrupt: () => resolve() })
    })
  }
}

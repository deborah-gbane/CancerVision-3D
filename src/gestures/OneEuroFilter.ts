/**
 * Filtre One Euro (Casiez, Roussel & Vogel, CHI 2012)
 * ------------------------------------------------------------------
 * Passe-bas dont la fréquence de coupure s'adapte à la vitesse :
 *  - main immobile → coupure basse → tremblements gommés ;
 *  - main rapide → coupure haute → pas de retard perceptible.
 *
 * minCutoff : lissage au repos (Hz) — plus bas = plus lisse
 * beta      : réactivité à la vitesse — plus haut = moins de latence
 */
export class OneEuroFilter {
  private x: number | null = null
  private dx = 0
  private t = 0
  private readonly minCutoff: number
  private readonly beta: number
  private readonly dCutoff: number

  constructor(minCutoff = 1.2, beta = 0.02, dCutoff = 1) {
    this.minCutoff = minCutoff
    this.beta = beta
    this.dCutoff = dCutoff
  }

  private static alpha(cutoff: number, dt: number) {
    const tau = 1 / (2 * Math.PI * cutoff)
    return 1 / (1 + tau / dt)
  }

  /** @param t temps en secondes */
  filter(value: number, t: number): number {
    if (this.x === null) {
      this.x = value
      this.t = t
      return value
    }
    const dt = Math.max(1e-3, t - this.t)
    this.t = t
    const rawDx = (value - this.x) / dt
    this.dx += OneEuroFilter.alpha(this.dCutoff, dt) * (rawDx - this.dx)
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx)
    this.x += OneEuroFilter.alpha(cutoff, dt) * (value - this.x)
    return this.x
  }

  reset() {
    this.x = null
    this.dx = 0
  }
}

/** Filtre One Euro sur un point 2D. */
export class OneEuroFilter2D {
  private readonly fx: OneEuroFilter
  private readonly fy: OneEuroFilter
  constructor(minCutoff?: number, beta?: number) {
    this.fx = new OneEuroFilter(minCutoff, beta)
    this.fy = new OneEuroFilter(minCutoff, beta)
  }
  filter(x: number, y: number, t: number): { x: number; y: number } {
    return { x: this.fx.filter(x, t), y: this.fy.filter(y, t) }
  }
  reset() {
    this.fx.reset()
    this.fy.reset()
  }
}

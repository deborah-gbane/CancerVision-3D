/**
 * Qualité adaptative
 * ------------------------------------------------------------------
 * Mesure le temps de frame (moyenne glissante). Si les fps restent
 * sous le seuil ~2 s, on descend d'un palier ; s'ils restent confortables
 * ~6 s, on remonte. Paliers : résolution interne, bloom, DOF, SMAA.
 */
import type { QualityTier } from './Store'

const TIERS: QualityTier[] = ['low', 'medium', 'high']

export class AdaptiveQuality {
  private avg = 1 / 60
  private lowTime = 0
  private highTime = 0
  private readonly targetFps: number
  private tier: QualityTier
  private readonly onChange: (t: QualityTier) => void

  constructor(tier: QualityTier, onChange: (t: QualityTier) => void, mobile: boolean) {
    this.tier = tier
    this.onChange = onChange
    this.targetFps = mobile ? 30 : 60
  }

  get fps() {
    return 1 / this.avg
  }

  /** dt en secondes */
  sample(dt: number) {
    if (dt <= 0 || dt > 0.5) return // onglet en arrière-plan
    this.avg += (dt - this.avg) * 0.05
    const fps = this.fps
    const i = TIERS.indexOf(this.tier)

    if (fps < this.targetFps * 0.82 && i > 0) {
      this.lowTime += dt
      this.highTime = 0
      if (this.lowTime > 2) this.setTier(TIERS[i - 1])
    } else if (fps > this.targetFps * 0.97 && i < TIERS.length - 1) {
      this.highTime += dt
      this.lowTime = 0
      if (this.highTime > 6) this.setTier(TIERS[i + 1])
    } else {
      this.lowTime = this.highTime = 0
    }
  }

  private setTier(t: QualityTier) {
    this.tier = t
    this.lowTime = this.highTime = 0
    this.onChange(t)
  }
}

export function pixelRatioFor(tier: QualityTier): number {
  const dpr = window.devicePixelRatio || 1
  return Math.min(dpr, tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1)
}

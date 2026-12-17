/**
 * Diversité des corps : carnation, taille du sein, âge (densité mammaire)
 * ------------------------------------------------------------------
 *  - carnation : régénère la texture de peau des deux seins
 *  - taille : homothétie des couches L1 → L7 autour de la base du sein
 *  - âge : proportion glande / graisse. Un sein jeune est dense (glande
 *    abondante, mammographie plus difficile à lire) ; après la ménopause,
 *    la graisse remplace une partie de la glande.
 */
import type * as THREE from 'three'
import type { LayerSystem } from './LayerSystem'
import { DEFAULT_TONE, SKIN_TONES, createSkinTextures } from './textures'
import { AREOLA_RATIO } from './Breast'

export type BreastSize = 'S' | 'M' | 'L'
export type AgeGroup = 'young' | 'middle' | 'senior'

export const SIZE_SCALE: Record<BreastSize, number> = { S: 0.82, M: 1, L: 1.2 }
const AGE_MORPH: Record<AgeGroup, { L2: number; L4: number; L5: number }> = {
  young: { L2: 0.7, L4: 1, L5: 1 },
  middle: { L2: 1, L4: 1, L5: 1 },
  senior: { L2: 1.2, L4: 0.3, L5: 0.5 },
}

export class Morphology {
  tone = DEFAULT_TONE
  sizeKey: BreastSize = 'M'
  age: AgeGroup = 'middle'
  private readonly layers: LayerSystem
  private readonly cache = new Map<string, THREE.Texture>()

  constructor(layers: LayerSystem) {
    this.layers = layers
  }

  setTone(id: string) {
    const tone = SKIN_TONES.find((t) => t.id === id)
    if (!tone) return
    this.tone = id
    let map = this.cache.get(id)
    if (!map) {
      map = createSkinTextures(AREOLA_RATIO, tone).map
      this.cache.set(id, map)
    }
    // peau des deux seins (le sein droit a son propre matériau)
    for (const e of this.layers.byId.L1.mats) {
      const m = e.mat as THREE.MeshPhysicalMaterial
      if (m.map) m.map = map
    }
  }

  setSize(s: BreastSize) {
    this.sizeKey = s
    this.layers.size = SIZE_SCALE[s]
  }

  setAge(a: AgeGroup) {
    this.age = a
    Object.assign(this.layers.morph, AGE_MORPH[a])
  }

  get dense() {
    return this.age === 'young'
  }
}

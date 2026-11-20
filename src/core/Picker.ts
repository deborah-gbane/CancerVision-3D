/**
 * Sélection 3D par raycast
 * ------------------------------------------------------------------
 * Source d'entrée agnostique : souris/tactile aujourd'hui, index pointé
 * (MediaPipe) au chapitre gestes — les deux appellent `pointAt(ndc)`.
 *
 * Règle : la peau (L1) enveloppe tout ; si une structure interne est
 * touchée derrière elle et que la peau est translucide, on préfère
 * la structure interne.
 */
import * as THREE from 'three'
import type { LayerId } from '../content/layers'
import type { LayerSystem } from '../anatomy/LayerSystem'

export interface PickResult {
  layer: LayerId
  point: THREE.Vector3
}

export class Picker {
  private readonly ray = new THREE.Raycaster()
  private readonly ndc = new THREE.Vector2()
  private readonly camera: THREE.Camera
  private readonly layers: LayerSystem

  constructor(camera: THREE.Camera, layers: LayerSystem) {
    this.camera = camera
    this.layers = layers
  }

  pick(ndcX: number, ndcY: number): PickResult | null {
    this.ndc.set(ndcX, ndcY)
    this.ray.setFromCamera(this.ndc, this.camera)
    const hits = this.ray.intersectObjects(this.layers.pickables, true)
    const usable = hits.filter((h) => {
      const id = h.object.userData.layerId as LayerId | undefined
      return id && this.layers.effectiveOpacity(this.layers.byId[id]) > 0.12
    })
    if (!usable.length) return null
    const skinOpacity = this.layers.effectiveOpacity(this.layers.byId.L1)
    const inner = skinOpacity < 0.9 ? usable.find((h) => h.object.userData.layerId !== 'L1') : undefined
    const h = inner ?? usable[0]
    return { layer: h.object.userData.layerId as LayerId, point: h.point.clone() }
  }
}

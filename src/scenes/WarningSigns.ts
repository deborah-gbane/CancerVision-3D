/**
 * Chapitre 6 — signes visibles sur la peau du sein détaillé
 *  - SkinDeformer : fossette (rétraction cutanée), mamelon rétracté,
 *    voussure (changement de forme) par déformation des sommets de L1
 *  - Discharge   : gouttelettes qui perlent du mamelon et glissent sur la peau
 * La géométrie d'origine est conservée et restaurée à zéro.
 */
import * as THREE from 'three'
import type { LayerSystem } from '../anatomy/LayerSystem'
import { BREAST, LEFT_BREAST, breastPolar } from '../anatomy/torsoMath'

export interface DeformParams {
  dimple: number
  nipple: number
  shape: number
}

const g2 = (du: number, dv: number, s: number) => Math.exp(-(du * du + dv * dv) / (2 * s * s))

export class SkinDeformer {
  private readonly geo: THREE.BufferGeometry
  private readonly orig: Float32Array
  private readonly uv: Float32Array // coordonnées (u, v) dans le repère du sein
  private last = ''
  /** points d'intérêt (pour les étiquettes et la caméra) */
  static readonly DIMPLE = { u: BREAST.R * 0.44, v: -BREAST.R * 0.3 }
  static readonly BULGE = { u: BREAST.R * 0.38, v: BREAST.R * 0.36 }

  constructor(layers: LayerSystem) {
    const mesh = layers.byId.L1.group.getObjectByName('L1_Peau_Surface') as THREE.Mesh
    this.geo = mesh.geometry
    const pos = this.geo.attributes.position as THREE.BufferAttribute
    this.orig = new Float32Array(pos.array as Float32Array)
    this.uv = new Float32Array(pos.count * 2)
    const F = LEFT_BREAST
    const p = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      p.fromArray(this.orig, i * 3).sub(F.center)
      this.uv[i * 2] = p.dot(F.tangent)
      this.uv[i * 2 + 1] = p.dot(F.bitangent)
    }
  }

  update(d: DeformParams) {
    const key = `${d.dimple.toFixed(3)}|${d.nipple.toFixed(3)}|${d.shape.toFixed(3)}`
    if (key === this.last) return
    this.last = key
    const pos = this.geo.attributes.position as THREE.BufferAttribute
    const arr = pos.array as Float32Array
    const n = LEFT_BREAST.normal
    const D = SkinDeformer.DIMPLE
    const B = SkinDeformer.BULGE
    for (let i = 0; i < pos.count; i++) {
      const u = this.uv[i * 2]
      const v = this.uv[i * 2 + 1]
      const r = Math.hypot(u, v)
      let disp = 0
      if (d.dimple) disp -= 0.085 * d.dimple * g2(u - D.u, v - D.v, 0.05) - 0.012 * d.dimple * g2(u - D.u, v - D.v, 0.13) // creux + bourrelet
      if (d.nipple) disp -= 0.085 * d.nipple * (1 - THREE.MathUtils.smoothstep(r, 0.02, 0.1))
      if (d.shape) disp += 0.08 * d.shape * g2(u - B.u, v - B.v, 0.2)
      arr[i * 3] = this.orig[i * 3] + n.x * disp
      arr[i * 3 + 1] = this.orig[i * 3 + 1] + n.y * disp
      arr[i * 3 + 2] = this.orig[i * 3 + 2] + n.z * disp
    }
    pos.needsUpdate = true
    this.geo.computeVertexNormals()
    this.geo.computeBoundingSphere()
  }

  /** Point de la fossette à la surface (ancre d'étiquette). */
  static dimplePoint() {
    return breastPolar(Math.hypot(SkinDeformer.DIMPLE.u, SkinDeformer.DIMPLE.v), Math.atan2(SkinDeformer.DIMPLE.v, SkinDeformer.DIMPLE.u), 1)
  }
}

export class Discharge {
  readonly group = new THREE.Group()
  private readonly drops: THREE.InstancedMesh
  private readonly path: THREE.CatmullRomCurve3
  private readonly m = new THREE.Matrix4()
  private readonly p = new THREE.Vector3()
  private readonly N = 9

  constructor(layers: LayerSystem) {
    const n = LEFT_BREAST.normal
    // du bout du mamelon vers le bas, en suivant la peau
    const pts = [0, 0.03, 0.08, 0.16, 0.26, 0.38, 0.5].map((r, i) => breastPolar(r, -Math.PI / 2 + 0.15, 1).addScaledVector(n, i === 0 ? 0.07 : i === 1 ? 0.035 : 0.012))
    this.path = new THREE.CatmullRomCurve3(pts)
    this.drops = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.014, 14, 10),
      new THREE.MeshPhysicalMaterial({ color: '#FFF1C2', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85, emissive: new THREE.Color('#a87a20'), emissiveIntensity: 0.3 }),
      this.N,
    )
    this.drops.renderOrder = 9
    this.drops.frustumCulled = false
    this.group.add(this.drops)
    this.group.visible = false
    layers.byId.L1.group.add(this.group) // suit la peau
  }

  update(v: number, time: number) {
    this.group.visible = v > 0.01
    if (!this.group.visible) return
    for (let i = 0; i < this.N; i++) {
      const t = (time * 0.12 + i / this.N) % 1
      this.path.getPointAt(t, this.p)
      // la goutte grossit au mamelon puis s'étire en glissant
      const s = v * Math.min(1, t * 6) * (1 - t * 0.5)
      this.m.makeScale(s, s * (1 + t * 0.8), s).setPosition(this.p)
      this.drops.setMatrixAt(i, this.m)
    }
    this.drops.instanceMatrix.needsUpdate = true
  }
}

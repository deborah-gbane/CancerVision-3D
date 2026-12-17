/**
 * Chapitre 6 — signes visibles sur la peau du sein détaillé
 *  - SkinDeformer : fossette (rétraction cutanée), mamelon rétracté,
 *    voussure (changement de forme) par déformation des sommets de L1
 *  - Crust       : croûtes et plaie du mamelon (maladie de Paget)
 *  - Discharge   : gouttelettes qui perlent du mamelon et glissent sur la peau
 * La géométrie d'origine est conservée et restaurée à zéro.
 */
import * as THREE from 'three'
import type { LayerSystem } from '../anatomy/LayerSystem'
import { BREAST, LEFT_BREAST, breastPolar } from '../anatomy/torsoMath'
import { createRng } from '../utils/random'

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

/** Plaque de croûtes sur l'aréole, d'un seul côté, aux bords nets. */
export class Crust {
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>

  constructor(layers: LayerSystem) {
    const R = 0.17
    const rings = new THREE.RingGeometry(0.001, 1, 64, 14)
    const pos = rings.attributes.position as THREE.BufferAttribute
    const p = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i)) * R
      breastPolar(r, Math.atan2(pos.getY(i), pos.getX(i)), 1, p)
      const lift = 0.012 + (r < 0.05 ? 0.062 * Math.pow(1 - (r / 0.05) ** 2, 0.55) : 0)
      p.addScaledVector(LEFT_BREAST.normal, lift)
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    rings.computeVertexNormals()
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')!
    const rng = createRng(77)
    const blob = (x: number, y: number, r: number, color: string) => {
      const gr = g.createRadialGradient(x, y, r * 0.5, x, y, r)
      gr.addColorStop(0, color)
      gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'))
      g.fillStyle = gr
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    const spot = (max: number) => {
      const a = rng.range(0, Math.PI * 2)
      const r = Math.sqrt(rng.range(0, 1)) * max
      return [256 + Math.cos(a) * r, 256 + Math.sin(a) * r * 0.85] as const
    }
    for (let i = 0; i < 70; i++) blob(...spot(165), rng.range(22, 46), 'rgba(140,42,44,0.55)') // peau à vif
    for (let i = 0; i < 150; i++) blob(...spot(160), rng.range(5, 17), `rgba(${rng.range(175, 225) | 0},${rng.range(130, 165) | 0},${rng.range(70, 105) | 0},0.85)`) // croûtes
    for (let i = 0; i < 40; i++) blob(...spot(150), rng.range(3, 8), 'rgba(70,16,20,0.9)')
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    const mat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2, roughness: 0.75, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    this.mesh = new THREE.Mesh(rings, mat)
    this.mesh.renderOrder = 9
    this.mesh.visible = false
    layers.byId.L1.group.add(this.mesh) // suit la peau
  }

  update(v: number) {
    this.mesh.visible = v > 0.01
    this.mesh.material.opacity = v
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

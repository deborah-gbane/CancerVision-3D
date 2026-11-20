/**
 * Étape 8 — Métastase, dans le corps-hologramme
 * ------------------------------------------------------------------
 * Particules lumineuses (InstancedMesh, ~260 instances) qui suivent des
 * trajectoires Catmull-Rom : tumeur → ganglions axillaires → veine
 * sous-clavière → cœur → organes cibles. Chaque voie s'allume à son tour
 * (lymphe d'abord, puis os, poumons, foie, cerveau) et l'organe atteint
 * pulse en rouge.
 */
import * as THREE from 'three'
import { createHologramMaterial } from '../shaders/hologram'
import { breastPolar, BREAST, frontPoint } from '../anatomy/torsoMath'

interface Route {
  curve: THREE.CatmullRomCurve3
  start: number // seuil d'activation (0..1 du paramètre meta)
  organ: Organ | null
}
interface Organ {
  id: string
  mesh: THREE.Object3D
  mat: THREE.ShaderMaterial
  start: number
}

const PER_ROUTE = 44

export class Metastasis {
  readonly group = new THREE.Group()
  readonly anchors: Record<'tumor' | 'nodes' | 'lungs' | 'liver' | 'bone' | 'brain', THREE.Object3D>
  private readonly routes: Route[] = []
  private readonly organs: Organ[] = []
  private readonly particles: THREE.InstancedMesh
  private readonly tumor: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>
  private readonly m = new THREE.Matrix4()
  private readonly p = new THREE.Vector3()
  private readonly cold = new THREE.Color('#7DF9FF')
  private readonly hot = new THREE.Color('#FF2E4D')

  constructor() {
    this.group.name = 'Metastases'
    this.group.visible = false

    const tumorPos = breastPolar(BREAST.R * 0.45, 0.5, 0.5)
    const node = frontPoint(1.38, 1.5, 0.78)
    const subclavian = new THREE.Vector3(0.9, 2.32, 0.35)
    const heart = new THREE.Vector3(0.18, 0.95, 0.15)

    // --- organes cibles (hologrammes simplifiés)
    const organ = (id: string, geo: THREE.BufferGeometry, pos: THREE.Vector3, start: number, scale = new THREE.Vector3(1, 1, 1)) => {
      const mat = createHologramMaterial({ color: '#7DF9FF', opacity: 0, fresnelPower: 1.8, base: 0.06, grid: 0.2 })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.copy(pos)
      mesh.scale.copy(scale)
      mesh.renderOrder = 11
      this.group.add(mesh)
      const o = { id, mesh, mat, start }
      this.organs.push(o)
      return o
    }
    const sphere = new THREE.SphereGeometry(1, 40, 28)
    const lungR = organ('lungs', sphere, new THREE.Vector3(-0.62, 1.25, 0.02), 0.35, new THREE.Vector3(0.5, 0.95, 0.55))
    organ('lungs', sphere, new THREE.Vector3(0.64, 1.2, 0.02), 0.35, new THREE.Vector3(0.44, 0.9, 0.55))
    const liver = organ('liver', sphere, new THREE.Vector3(-0.45, -0.38, 0.25), 0.55, new THREE.Vector3(0.88, 0.42, 0.58))
    liver.mesh.rotation.z = 0.25
    const bone = organ('bone', new THREE.CylinderGeometry(0.19, 0.19, 1.1, 24, 6, true), new THREE.Vector3(0, -1.35, -0.48), 0.2)
    const brain = organ('brain', new THREE.TorusGeometry(0.22, 0.02, 8, 48), new THREE.Vector3(0, 3.45, 0), 0.75)
    const nodes = organ('nodes', new THREE.SphereGeometry(0.11, 20, 14), node, 0)

    // --- tumeur primitive
    this.tumor = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.55), toneMapped: false }))
    this.tumor.position.copy(tumorPos)
    this.group.add(this.tumor)

    // --- voies de dissémination
    const route = (pts: THREE.Vector3[], start: number, target: Organ | null) =>
      this.routes.push({ curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), start, organ: target })
    const lymph = [tumorPos, breastPolar(BREAST.R * 1.05, 0.7, 0.55), node.clone().add(new THREE.Vector3(0.05, -0.1, 0.08)), node]
    const toHeart = [...lymph, new THREE.Vector3(1.15, 1.95, 0.35), subclavian, new THREE.Vector3(0.45, 1.5, 0.25), heart]
    route(lymph, 0, nodes)
    route([...toHeart, new THREE.Vector3(0.1, 0.2, -0.2), new THREE.Vector3(0, -0.8, -0.45), bone.mesh.position], 0.2, bone)
    route([...toHeart, new THREE.Vector3(0.45, 1.25, 0.1), new THREE.Vector3(0.66, 1.35, 0.02)], 0.35, lungR)
    route([...toHeart, new THREE.Vector3(-0.3, 1.1, 0.12), new THREE.Vector3(-0.62, 1.3, 0.02)], 0.35, lungR)
    route([...toHeart, new THREE.Vector3(-0.15, 0.4, 0.2), liver.mesh.position], 0.55, liver)
    route([...toHeart, new THREE.Vector3(0.15, 2.0, 0.05), new THREE.Vector3(0.08, 2.9, 0.05), brain.mesh.position], 0.75, brain)

    this.particles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.35, 0.5), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      this.routes.length * PER_ROUTE,
    )
    this.particles.frustumCulled = false
    this.particles.renderOrder = 12
    this.group.add(this.particles)

    const anchor = (p: THREE.Vector3) => {
      const o = new THREE.Object3D()
      o.position.copy(p)
      this.group.add(o)
      return o
    }
    this.anchors = {
      tumor: anchor(tumorPos),
      nodes: anchor(node),
      lungs: anchor(new THREE.Vector3(-0.85, 1.7, 0.1)),
      liver: anchor(new THREE.Vector3(-0.9, -0.3, 0.4)),
      bone: anchor(new THREE.Vector3(0.05, -1.8, -0.35)),
      brain: anchor(brain.mesh.position),
    }
  }

  /** Clipping du torse (plans de coupe) : les organes suivent le même réglage. */
  get materials(): THREE.Material[] {
    return this.organs.map((o) => o.mat)
  }

  /** @param showTumor false quand un autre module dessine la tumeur (chapitre 4) */
  update(meta: number, time: number, reducedMotion: boolean, showTumor = true) {
    this.group.visible = meta > 0.001
    if (!this.group.visible) return
    const speed = reducedMotion ? 0.03 : 0.09
    const pulse = 0.5 + 0.5 * Math.sin(time * 4)

    this.tumor.visible = showTumor
    this.tumor.scale.setScalar(meta * (1 + 0.15 * pulse))

    let k = 0
    for (const r of this.routes) {
      const on = THREE.MathUtils.smoothstep(meta, r.start, r.start + 0.15)
      for (let i = 0; i < PER_ROUTE; i++, k++) {
        if (on <= 0.001) {
          this.particles.setMatrixAt(k, this.m.makeScale(0, 0, 0))
          continue
        }
        const t = (time * speed + i / PER_ROUTE) % 1
        r.curve.getPointAt(t, this.p)
        const s = 0.022 * on * Math.min(1, t * 8, (1 - t) * 8) * (0.8 + 0.4 * ((i * 7) % 5) / 5)
        this.particles.setMatrixAt(k, this.m.makeScale(s, s, s).setPosition(this.p))
      }
    }
    this.particles.instanceMatrix.needsUpdate = true

    // organes atteints : apparaissent puis pulsent en rouge
    for (const o of this.organs) {
      const hit = THREE.MathUtils.smoothstep(meta, o.start + 0.1, o.start + 0.25)
      const show = THREE.MathUtils.smoothstep(meta, 0, 0.2)
      o.mat.uniforms.uOpacity.value = show * (0.35 + 0.5 * hit)
      ;(o.mat.uniforms.uColor.value as THREE.Color).copy(this.cold).lerp(this.hot, hit * (0.65 + 0.35 * pulse))
    }
  }
}

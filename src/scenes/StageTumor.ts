/**
 * Chapitre 4 — tumeur et ganglions pilotés par le stade (0 → 4, continu)
 * ------------------------------------------------------------------
 *  - tumeur : masse irrégulière (bruit de déplacement) dont le diamètre suit
 *    les seuils TNM : in situ (< 0,5 cm) → 2 cm (I) → 5 cm (II) → > 5 cm (III-IV)
 *  - au stade 0, une coque dorée rappelle que la lésion reste dans le canal
 *  - ganglions : axillaires (1-3 au stade II, puis ≥ 4), sus-claviculaires et
 *    mammaires internes (III) passent du vert au rouge pulsé
 * Les métastases à distance (IV) réutilisent Metastasis (chapitre 2).
 */
import * as THREE from 'three'
import { BREAST, breastPolar, frontPoint, ribAB } from '../anatomy/torsoMath'

/** Diamètre tumoral (cm) en fonction du stade continu. 1 unité = 10 cm. */
export function tumorDiameterCm(stage: number): number {
  const keys: [number, number][] = [
    [0, 0.4],
    [1, 1.6],
    [2, 3.6],
    [3, 6],
    [4, 6.5],
  ]
  const s = THREE.MathUtils.clamp(stage, 0, 4)
  const i = Math.min(3, Math.floor(s))
  const t = s - i
  return THREE.MathUtils.lerp(keys[i][1], keys[i + 1][1], t * t * (3 - 2 * t))
}

interface Node {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>
  /** stade à partir duquel le ganglion est atteint */
  at: number
  group: 'axilla' | 'supra' | 'internal'
}

export class StageTumor {
  readonly group = new THREE.Group()
  readonly anchors: Record<'tumor' | 'axilla' | 'supra' | 'internal', THREE.Object3D>
  readonly center = breastPolar(BREAST.R * 0.45, 0.5, 0.5)
  private readonly tumor: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshPhysicalMaterial>
  private readonly shell: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
  private readonly nodes: Node[] = []
  private readonly green = new THREE.Color('#3DFFA8')
  private readonly red = new THREE.Color('#FF2E4D')

  constructor() {
    this.group.name = 'Stades'
    this.group.visible = false

    // masse irrégulière : bruit de déplacement radial (spicules)
    const geo = new THREE.IcosahedronGeometry(1, 5)
    const pos = geo.attributes.position as THREE.BufferAttribute
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize()
      const n =
        0.16 * Math.sin(v.x * 5.1 + v.y * 2.3) * Math.cos(v.z * 4.7) +
        0.1 * Math.sin(v.y * 9.3 + v.z * 7.1) +
        0.12 * Math.max(0, Math.sin(v.x * 13 + v.y * 11 + v.z * 7)) ** 6 // spicules
      v.multiplyScalar(1 + n)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    geo.computeVertexNormals()
    this.tumor = new THREE.Mesh(
      geo,
      new THREE.MeshPhysicalMaterial({ color: '#FF3D5A', emissive: new THREE.Color('#9a0820'), emissiveIntensity: 0.9, roughness: 0.4, clearcoat: 0.6, sheen: 0.5, sheenColor: new THREE.Color('#ff9aa8') }),
    )
    this.tumor.position.copy(this.center)
    this.tumor.renderOrder = 9
    this.shell = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 20),
      new THREE.MeshBasicMaterial({ color: '#FFC857', transparent: true, opacity: 0.5, wireframe: true, depthWrite: false }),
    )
    this.shell.position.copy(this.center)
    this.group.add(this.tumor, this.shell)

    // ganglions : chaîne axillaire (niveaux I → III), sus-claviculaires, mammaires internes
    const node = (p: THREE.Vector3, at: number, group: Node['group'], r = 0.045) => {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(r, 18, 12),
        new THREE.MeshStandardMaterial({ color: '#3DFFA8', emissive: new THREE.Color('#3DFFA8'), emissiveIntensity: 0.4, roughness: 0.4, transparent: true, opacity: 0 }),
      )
      mesh.scale.set(1.4, 1, 0.9)
      mesh.position.copy(p)
      mesh.renderOrder = 10
      this.group.add(mesh)
      this.nodes.push({ mesh, at, group })
    }
    const axilla: [number, number, number][] = [
      [1.5, 1.32, 1.6],
      [1.44, 1.45, 1.8],
      [1.36, 1.58, 2.0],
      [1.3, 1.7, 2.5],
      [1.22, 1.82, 2.6],
      [1.16, 1.95, 2.7],
      [1.1, 2.06, 2.8],
      [1.04, 2.16, 2.9],
      [1.0, 2.26, 3.0],
    ]
    for (const [x, y, at] of axilla) node(frontPoint(x, y, 0.8), at, 'axilla')
    node(new THREE.Vector3(0.62, 2.58, 0.4), 3.15, 'supra')
    node(new THREE.Vector3(0.78, 2.6, 0.32), 3.25, 'supra')
    for (const [y, at] of [
      [1.0, 3.1],
      [1.45, 3.2],
    ] as const)
      node(new THREE.Vector3(0.3, y, ribAB(y).b * 0.86), at, 'internal', 0.03)

    const anchor = (p: THREE.Vector3) => {
      const o = new THREE.Object3D()
      o.position.copy(p)
      this.group.add(o)
      return o
    }
    this.anchors = {
      tumor: anchor(this.center),
      axilla: anchor(frontPoint(1.36, 1.58, 0.8)),
      supra: anchor(new THREE.Vector3(0.7, 2.62, 0.38)),
      internal: anchor(new THREE.Vector3(0.3, 1.2, ribAB(1.2).b * 0.86)),
    }
  }

  /** Matériaux (pour les plans de coupe du chapitre 5). */
  get materials(): THREE.Material[] {
    return [this.tumor.material, this.shell.material, ...this.nodes.map((n) => n.mesh.material)]
  }

  /** Nombre de ganglions atteints (pour l'affichage). */
  countNodes(stage: number) {
    return this.nodes.filter((n) => stage >= n.at).length
  }

  update(stage: number, visible: boolean, time: number, opts: { tumor?: boolean; nodes?: boolean } = {}) {
    this.group.visible = visible
    if (!visible) return
    this.tumor.visible = opts.tumor ?? true
    for (const n of this.nodes) n.mesh.visible = opts.nodes ?? true
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2)
    const r = tumorDiameterCm(stage) / 20 // rayon en unités (1 u = 10 cm)
    this.tumor.scale.setScalar(r * (1 + 0.04 * pulse))
    this.tumor.rotation.y = time * 0.05
    const inSitu = 1 - THREE.MathUtils.smoothstep(stage, 0.35, 0.8)
    this.shell.visible = inSitu > 0.01 && this.tumor.visible
    this.shell.scale.setScalar(r * 1.6)
    this.shell.material.opacity = 0.55 * inSitu
    this.tumor.material.emissiveIntensity = 0.6 + 0.5 * pulse

    for (const n of this.nodes) {
      const hit = THREE.MathUtils.smoothstep(stage, n.at - 0.12, n.at + 0.05)
      const m = n.mesh.material
      m.opacity = 0.75
      m.color.copy(this.green).lerp(this.red, hit)
      m.emissive.copy(m.color)
      m.emissiveIntensity = 0.35 + hit * (0.6 + 0.6 * pulse)
      n.mesh.scale.set(1.4, 1, 0.9).multiplyScalar(1 + 0.35 * hit)
    }
  }
}

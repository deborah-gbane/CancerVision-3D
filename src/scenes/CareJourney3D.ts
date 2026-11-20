/**
 * Chapitre 9 — objets 3D du parcours de soins
 *  - aiguille de biopsie (entrée, prélèvement, retrait)
 *  - marge chirurgicale autour de la tumeur, puis exérèse
 *  - ganglion sentinelle repéré (bleu), puis retiré
 *  - faisceaux de radiothérapie tangentiels
 *  - médicaments (particules cyan) qui convergent vers le sein
 *  - cicatrice de tumorectomie
 * Tout est piloté par un jeu de paramètres continus (0..1).
 */
import * as THREE from 'three'
import { BREAST, LEFT_BREAST, breastPolar, frontPoint } from '../anatomy/torsoMath'
import { tube } from '../anatomy/geometryUtils'

export interface CareParams {
  needle: number
  margin: number
  removed: number
  sentinel: number
  beams: number
  drugs: number
  scar: number
}
export const ZERO_CARE: CareParams = { needle: 0, margin: 0, removed: 0, sentinel: 0, beams: 0, drugs: 0, scar: 0 }

const F = LEFT_BREAST

export class CareFX {
  readonly group = new THREE.Group()
  readonly tumorCenter = breastPolar(BREAST.R * 0.45, 0.5, 0.5)
  readonly sentinelPos = frontPoint(1.5, 1.32, 0.8)
  private readonly needle = new THREE.Group()
  private readonly marginShell: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
  private readonly sentinel: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
  private readonly beams: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>[] = []
  private readonly drugs: THREE.InstancedMesh
  private readonly drugPaths: THREE.CatmullRomCurve3[] = []
  private readonly scar: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  private readonly m = new THREE.Matrix4()
  private readonly p = new THREE.Vector3()
  private readonly needleDir: THREE.Vector3

  constructor() {
    this.group.visible = false
    // aiguille : tige fine + embase, orientée de l'extérieur (latéral) vers la tumeur
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.1, 8), new THREE.MeshPhysicalMaterial({ color: '#dfe7ee', metalness: 0.9, roughness: 0.2 }))
    shaft.position.y = 0.55
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 16), new THREE.MeshPhysicalMaterial({ color: '#7DF9FF', roughness: 0.3, transparent: true, opacity: 0.85 }))
    hub.position.y = 1.2
    this.needle.add(shaft, hub)
    this.needleDir = F.tangent.clone().multiplyScalar(0.8).addScaledVector(F.normal, 0.55).add(new THREE.Vector3(0, 0.15, 0)).normalize()
    this.needle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.needleDir)

    this.marginShell = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 20), new THREE.MeshBasicMaterial({ color: '#3DFFA8', wireframe: true, transparent: true, opacity: 0 }))
    this.marginShell.position.copy(this.tumorCenter)
    this.sentinel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.8, 3), toneMapped: false, transparent: true }))
    this.sentinel.position.copy(this.sentinelPos)

    // deux faisceaux tangentiels qui se croisent sur le sein
    for (const side of [1, -1]) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.42, 5, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: '#FFC857', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      )
      const dir = F.tangent.clone().multiplyScalar(side).addScaledVector(F.normal, 0.9).normalize()
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
      beam.position.copy(breastPolar(0, 0, 0.5)).addScaledVector(dir, 2.2)
      beam.renderOrder = 12
      this.beams.push(beam)
    }

    // trajets des médicaments : depuis le cœur, par les vaisseaux, vers le sein
    const heart = new THREE.Vector3(0.18, 0.95, 0.15)
    for (let i = 0; i < 6; i++) {
      const end = breastPolar(BREAST.R * (0.3 + 0.1 * i), i * 1.1, 0.55)
      const mid = heart.clone().lerp(end, 0.5).add(new THREE.Vector3(0.2, 0.3 - i * 0.1, 0.15))
      this.drugPaths.push(new THREE.CatmullRomCurve3([heart, mid, end]))
    }
    this.drugs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.018, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.2, 2.6), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      this.drugPaths.length * 30,
    )
    this.drugs.frustumCulled = false
    this.drugs.renderOrder = 12

    // cicatrice : courte ligne courbe sur la peau, au-dessus de la tumeur retirée
    const pts = [-1, -0.5, 0, 0.5, 1].map((k) => breastPolar(BREAST.R * 0.45, 0.5 + k * 0.28, 1.004))
    this.scar = new THREE.Mesh(tube(pts, 0.007, 32, 6), new THREE.MeshStandardMaterial({ color: '#c86b6b', roughness: 0.6, transparent: true, opacity: 0 }))
    this.scar.renderOrder = 9

    this.group.add(this.needle, this.marginShell, this.sentinel, ...this.beams, this.drugs, this.scar)
  }

  update(p: CareParams, visible: boolean, time: number) {
    this.group.visible = visible
    if (!visible) return
    // aiguille : approche, entrée jusqu'à la tumeur, petit va-et-vient (prélèvement), retrait
    this.needle.visible = p.needle > 0.01
    const cycle = (time * 0.25) % 1
    const depth = THREE.MathUtils.smoothstep(cycle, 0.1, 0.45) - THREE.MathUtils.smoothstep(cycle, 0.75, 1)
    const fire = cycle > 0.5 && cycle < 0.6 ? 0.03 * Math.sin((cycle - 0.5) * 60) : 0
    this.needle.position.copy(this.tumorCenter).addScaledVector(this.needleDir, (1 - depth) * 0.75 + 0.02 - fire + (1 - p.needle) * 2)

    const mm = this.marginShell.material
    mm.opacity = 0.6 * p.margin * (1 - p.removed)
    this.marginShell.scale.setScalar(1 - 0.3 * p.removed)
    const sm = this.sentinel.material
    sm.opacity = p.sentinel * (1 - p.removed) * (0.6 + 0.4 * Math.sin(time * 4))
    this.sentinel.visible = sm.opacity > 0.01

    for (const b of this.beams) b.material.opacity = p.beams * (0.12 + 0.06 * Math.sin(time * 6))

    let k = 0
    for (const path of this.drugPaths) {
      for (let i = 0; i < 30; i++, k++) {
        const t = (time * 0.12 + i / 30) % 1
        const s = p.drugs * 1.2 * Math.min(1, t * 6, (1 - t) * 6)
        path.getPointAt(t, this.p)
        this.drugs.setMatrixAt(k, this.m.makeScale(s, s, s).setPosition(this.p))
      }
    }
    this.drugs.instanceMatrix.needsUpdate = true
    this.drugs.visible = p.drugs > 0.01
    this.scar.material.opacity = p.scar
    this.scar.visible = p.scar > 0.01
  }
}

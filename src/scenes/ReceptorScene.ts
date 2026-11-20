/**
 * Vue « récepteurs » : une cellule tumorale agrandie et son profil biologique
 * ------------------------------------------------------------------
 *  - HER2 : récepteurs à la surface de la membrane (antennes dorées)
 *  - RE / RP : récepteurs hormonaux dans le noyau (points cyan / verts)
 * Les trois profils (hormonosensible, HER2+, triple négatif) sont des
 * cibles d'interpolation : on passe de l'un à l'autre en douceur.
 * Échelle : 1 unité ≈ 2,5 µm (cellule de ~15 µm de diamètre).
 */
import * as THREE from 'three'
import { createRng } from '../utils/random'
import { merge } from '../anatomy/geometryUtils'
import { createFresnelMaterial } from '../shaders/micro'
import type { ReceptorProfile } from '../content/types'

export const MM_PER_RECEPTOR_UNIT = 0.0025

export interface ReceptorLevels {
  her2: number
  er: number
  pr: number
}

/** Niveaux visibles par profil (fraction des récepteurs affichés). */
export const PROFILE_LEVELS: Record<ReceptorProfile, ReceptorLevels> = {
  luminal: { her2: 0.06, er: 1, pr: 0.8 },
  her2: { her2: 1, er: 0.25, pr: 0.1 },
  tn: { her2: 0.02, er: 0, pr: 0 },
}

const CELL_R = 3
const NUC_R = 1.3
const N_HER2 = 300
const N_HR = 80

export class ReceptorScene {
  readonly scene = new THREE.Scene()
  readonly anchors: Record<'her2' | 'er' | 'cell' | 'nucleus', THREE.Object3D>
  private readonly spin = new THREE.Group()
  /** niveaux affichés (pour le microscope à cellule) */
  levels: ReceptorLevels = { her2: 0, er: 0, pr: 0 }
  private cellMesh!: THREE.Mesh
  private readonly ray = new THREE.Raycaster()
  private readonly her2: THREE.InstancedMesh
  private readonly er: THREE.InstancedMesh
  private readonly pr: THREE.InstancedMesh
  private readonly her2M: THREE.Matrix4[] = []
  private readonly erM: THREE.Matrix4[] = []
  private readonly prM: THREE.Matrix4[] = []
  private readonly zero = new THREE.Matrix4().makeScale(0, 0, 0)
  private readonly tmp = new THREE.Matrix4()
  private readonly sc = new THREE.Matrix4()

  constructor(environment: THREE.Texture | null) {
    const s = this.scene
    s.background = new THREE.Color('#05070D')
    s.environment = environment
    s.environmentIntensity = 0.5
    const key = new THREE.DirectionalLight('#fff3ea', 2.2)
    key.position.set(5, 7, 8)
    const rim = new THREE.DirectionalLight('#00E5FF', 2)
    rim.position.set(-6, -2, -6)
    s.add(key, rim, new THREE.HemisphereLight('#c9e6ff', '#2a0f1c', 0.5))
    s.add(this.spin)

    const rng = createRng(31)

    // membrane + cytoplasme
    const cell = new THREE.Mesh(
      new THREE.SphereGeometry(CELL_R, 64, 48),
      new THREE.MeshPhysicalMaterial({ color: '#FF7FA6', roughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color('#ffd0e4'), transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    )
    cell.renderOrder = 2
    const rimShell = new THREE.Mesh(new THREE.SphereGeometry(CELL_R * 1.005, 64, 48), createFresnelMaterial('#FF9EC4'))
    rimShell.material.uniforms.uOpacity.value = 0.6
    const nucleus = new THREE.Mesh(
      new THREE.SphereGeometry(NUC_R, 48, 32),
      new THREE.MeshPhysicalMaterial({ color: '#5B3FD0', roughness: 0.35, clearcoat: 0.5, transparent: true, opacity: 0.55, depthWrite: false }),
    )
    nucleus.renderOrder = 1
    // petits organites pour donner de la matière au cytoplasme
    const orgGeo: THREE.BufferGeometry[] = []
    for (let i = 0; i < 40; i++) {
      const g = new THREE.SphereGeometry(1, 10, 8)
      const r = rng.range(0.08, 0.2)
      g.scale(r * 2.2, r, r)
      g.rotateZ(rng.range(0, 3))
      const d = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize().multiplyScalar(rng.range(NUC_R + 0.4, CELL_R - 0.4))
      g.translate(d.x, d.y, d.z)
      orgGeo.push(g)
    }
    const organelles = new THREE.Mesh(merge(orgGeo), new THREE.MeshStandardMaterial({ color: '#FFC2D6', roughness: 0.6, transparent: true, opacity: 0.5 }))
    this.spin.add(nucleus, organelles, cell, rimShell)
    this.cellMesh = cell

    // HER2 : tige + tête, orientée selon la normale (répartition de Fibonacci)
    const stalk = new THREE.CylinderGeometry(0.035, 0.035, 0.42, 6)
    stalk.translate(0, 0.21, 0)
    const head = new THREE.SphereGeometry(0.1, 10, 8)
    head.translate(0, 0.46, 0)
    this.her2 = new THREE.InstancedMesh(
      merge([stalk, head]),
      new THREE.MeshPhysicalMaterial({ color: '#FFC857', emissive: new THREE.Color('#8a5a00'), emissiveIntensity: 0.22, roughness: 0.3, clearcoat: 1 }),
      N_HER2,
    )
    const up = new THREE.Vector3(0, 1, 0)
    const golden = Math.PI * (3 - Math.sqrt(5))
    const order = Array.from({ length: N_HER2 }, (_, i) => i).sort(() => rng.next() - 0.5) // ordre d'apparition aléatoire
    for (let k = 0; k < N_HER2; k++) {
      const i = order[k]
      const y = 1 - (i / (N_HER2 - 1)) * 2
      const rr = Math.sqrt(1 - y * y)
      const n = new THREE.Vector3(Math.cos(golden * i) * rr, y, Math.sin(golden * i) * rr)
      const q = new THREE.Quaternion().setFromUnitVectors(up, n)
      this.her2M.push(new THREE.Matrix4().compose(n.clone().multiplyScalar(CELL_R - 0.02), q, new THREE.Vector3(1, 1, 1)))
    }

    // récepteurs hormonaux nucléaires
    const dot = new THREE.IcosahedronGeometry(0.075, 1)
    const hrMat = (c: string) => new THREE.MeshPhysicalMaterial({ color: c, emissive: new THREE.Color(c), emissiveIntensity: 0.7, roughness: 0.3 })
    this.er = new THREE.InstancedMesh(dot, hrMat('#00E5FF'), N_HR)
    this.pr = new THREE.InstancedMesh(dot, hrMat('#3DFFA8'), N_HR)
    for (const list of [this.erM, this.prM]) {
      for (let i = 0; i < N_HR; i++) {
        const d = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize().multiplyScalar(NUC_R * Math.cbrt(rng.range(0.15, 0.92)))
        list.push(new THREE.Matrix4().makeTranslation(d.x, d.y, d.z))
      }
    }
    for (const m of [this.her2, this.er, this.pr]) m.frustumCulled = false
    this.spin.add(this.her2, this.er, this.pr)

    // ancres d'étiquettes (fixes, indépendantes de la rotation)
    const anchor = (x: number, y: number, z: number) => {
      const o = new THREE.Object3D()
      o.position.set(x, y, z)
      s.add(o)
      return o
    }
    this.anchors = {
      her2: anchor(1.9, 2.5, 1.2),
      er: anchor(0.5, 0.3, 1.1),
      cell: anchor(-2.4, -1.6, 1.0),
      nucleus: anchor(-0.7, 0.9, 0.9),
    }
  }

  /** La cellule est-elle sous ce point de l'écran (NDC) ? */
  pick(ndc: { x: number; y: number }, camera: THREE.Camera): THREE.Vector3 | null {
    this.ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera)
    return this.ray.intersectObject(this.cellMesh, false)[0]?.point ?? null
  }

  update(levels: ReceptorLevels, time: number, reducedMotion: boolean) {
    this.levels = levels
    this.spin.rotation.y = time * (reducedMotion ? 0.03 : 0.12)
    this.spin.rotation.x = 0.25 * Math.sin(time * 0.2)
    const apply = (mesh: THREE.InstancedMesh, mats: THREE.Matrix4[], level: number) => {
      const n = mats.length
      for (let i = 0; i < n; i++) {
        // apparition progressive (petite montée en échelle au seuil)
        const a = THREE.MathUtils.clamp(level * n - i, 0, 1)
        if (a <= 0) mesh.setMatrixAt(i, this.zero)
        else mesh.setMatrixAt(i, this.tmp.copy(mats[i]).multiply(this.sc.makeScale(a, a, a)))
      }
      mesh.instanceMatrix.needsUpdate = true
    }
    apply(this.her2, this.her2M, levels.her2)
    apply(this.er, this.erM, levels.er)
    apply(this.pr, this.prM, levels.pr)
  }
}

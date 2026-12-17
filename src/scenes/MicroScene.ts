/**
 * Scène microscopique : un canal galactophore coupé dans sa longueur
 * ------------------------------------------------------------------
 * Échelle : 1 unité = 10 µm. Le canal suit l'axe X ; on a retiré sa moitié
 * avant (z > 0) comme sur une lame d'histologie : on voit la paroi du fond
 * « de face » et les deux bords coupés « de profil » (rangées du haut et du bas).
 *
 *   de l'extérieur vers l'axe :
 *   tissu adipeux → membrane basale (or) → cellules myoépithéliales →
 *   cellules épithéliales luminales → lumière du canal
 *
 * Toute l'évolution (étapes 1 → 7) est pilotée par un jeu de paramètres
 * continus (FormationParams) : la scène est donc réversible, on peut aller
 * en avant comme en arrière, et chaque état intermédiaire est valide.
 */
import * as THREE from 'three'
import type { CellType } from '../content/cells'
import { createRng } from '../utils/random'
import { merge, taperedTube } from '../anatomy/geometryUtils'
import { createFresnelMaterial, createMembraneMaterial } from '../shaders/micro'

export const UM_PER_UNIT = 10
export const MM_PER_MICRO_UNIT = UM_PER_UNIT / 1000

export interface FormationParams {
  mutate: number
  dna: number
  hyper: number
  atypia: number
  insitu: number
  crack: number
  invade: number
  angio: number
  meta: number
  /** chapitre 3 : carcinome lobulaire (remplissage des acini puis infiltration en file indienne) */
  lobular: number
}

export const ZERO_PARAMS: FormationParams = { mutate: 0, dna: 0, hyper: 0, atypia: 0, insitu: 0, crack: 0, invade: 0, angio: 0, meta: 0, lobular: 0 }

/* ---------- Géométrie du canal ---------- */
const RD = 3.0 // membrane basale
const R_MYO = 2.86
const R_CELL = 2.35 // centre des cellules luminales
const HALF_LEN = 9.5
const CRACK = { x: 1, theta: 0.76 * Math.PI }

/** θ = 0 : haut, π/2 : fond, π : bas. z ≤ 0 pour θ ∈ [0, π]. */
export function ductPoint(x: number, theta: number, r: number, out = new THREE.Vector3()) {
  return out.set(x, r * Math.cos(theta), -r * Math.sin(theta))
}
function radialDir(theta: number, out = new THREE.Vector3()) {
  return out.set(0, Math.cos(theta), -Math.sin(theta))
}

const smooth = (t: number) => {
  const c = THREE.MathUtils.clamp(t, 0, 1)
  return c * c * (3 - 2 * c)
}

interface Cell {
  kind: 'lining' | 'abnormal' | 'migrant' | 'twin'
  home: THREE.Vector3
  theta: number
  quat: THREE.Quaternion
  /** irrégularité propre à la cellule (atypie) */
  warp: THREE.Vector3
  warpRot: THREE.Quaternion
  lesion: number // 0..1 : appartenance à la zone lésionnelle
  seed: number
  // cellules anormales
  order?: number
  hyperPos?: THREE.Vector3
  insituPos?: THREE.Vector3
  invasivePos?: THREE.Vector3
  invasive?: boolean
  isHyper?: boolean
}

export const MICRO_TAGS = {
  // dans le disque du microscope, sinon le trait finit dans le noir
  epithelium: ductPoint(-4, 0.12 * Math.PI, R_CELL),
  membrane: ductPoint(-5, 0.03 * Math.PI, RD),
  myo: ductPoint(-2.6, 0.96 * Math.PI, R_MYO),
  lumen: new THREE.Vector3(-4, 0.2, 0.2),
  hyper: ductPoint(0, 0.72 * Math.PI, 1.3),
  atypia: ductPoint(0.6, 0.78 * Math.PI, 1.7),
  intact: ductPoint(4.5, 0.97 * Math.PI, RD),
  filled: new THREE.Vector3(2.5, 0.4, 0.2),
  crack: ductPoint(CRACK.x, CRACK.theta, RD),
  fat: new THREE.Vector3(-2.6, -6.2, -3.5),
  vessels: new THREE.Vector3(5.5, -6.4, -2.6),
}

/** Unité terminale ductulo-lobulaire : au bout du canal (x > 9,5), un lobule de 8 acini. */
export const LOBULE_CENTER = new THREE.Vector3(14.6, 0.2, -1.4)
const ACINUS_R = 0.95

interface LobCell {
  pos: THREE.Vector3
  normal: THREE.Vector3
  kind: 'lining' | 'fill' | 'chain'
  order: number
  seed: number
}

export class MicroScene {
  readonly scene = new THREE.Scene()
  readonly helixAnchors: Record<'brca' | 'her2' | 'nucleus', THREE.Object3D>
  private readonly cells: Cell[] = []
  private readonly cellMesh: THREE.InstancedMesh
  private readonly nucMesh: THREE.InstancedMesh
  private readonly cellMat: THREE.MeshPhysicalMaterial
  private readonly nucMat: THREE.MeshPhysicalMaterial
  private readonly membrane: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly helixRoot = new THREE.Group()
  private readonly helixSpin = new THREE.Group()
  private readonly rungs: THREE.InstancedMesh
  private readonly rungBase: THREE.Color[] = []
  private readonly envelope: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private readonly vessels: { mesh: THREE.Mesh; depth: number; segments: number; radial: number }[] = []
  private readonly vesselMat: THREE.MeshPhysicalMaterial
  private mutated = 0
  private twinParent = 0
  private readonly crackPoint = ductPoint(CRACK.x, CRACK.theta, RD)
  private readonly crackInner = ductPoint(CRACK.x, CRACK.theta, RD - 0.6)
  private readonly acini: THREE.Vector3[] = []
  private readonly lobCells: LobCell[] = []
  private lobMesh!: THREE.InstancedMesh
  private lobNuc!: THREE.InstancedMesh
  readonly lobuleAnchors = { acinus: new THREE.Object3D(), chain: new THREE.Object3D() }
  private myoMesh!: THREE.InstancedMesh
  private fatMesh!: THREE.InstancedMesh
  /** derniers paramètres affichés : l'état d'une cellule pointée en dépend */
  private lastP: FormationParams | null = null
  /** cellule survolée (doigt, souris) : halo lumineux qui la suit */
  private hover: { mesh: THREE.Mesh; index: number; point?: THREE.Vector3 } | null = null
  private readonly halo: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>
  private readonly pickRay = new THREE.Raycaster()

  // temporaires
  private readonly m4 = new THREE.Matrix4()
  private readonly v = new THREE.Vector3()
  private readonly v2 = new THREE.Vector3()
  private readonly s = new THREE.Vector3()
  private readonly q = new THREE.Quaternion()
  private readonly c = new THREE.Color()

  private static readonly COL = {
    cell: new THREE.Color('#F49AC1'),
    cellBad: new THREE.Color('#FF3D62'),
    nuc: new THREE.Color('#5B3FD0'),
    nucBad: new THREE.Color('#17072F'),
    mutant: new THREE.Color('#FF2E4D'),
  }

  constructor(environment: THREE.Texture | null) {
    const scene = this.scene
    scene.background = new THREE.Color('#05070D')
    scene.environment = environment
    scene.environmentIntensity = 0.45
    const key = new THREE.DirectionalLight('#fff3ea', 2.0)
    key.position.set(4, 8, 10)
    const rim = new THREE.DirectionalLight('#00E5FF', 1.6)
    rim.position.set(-6, -3, -8)
    scene.add(key, rim, new THREE.HemisphereLight('#c9e6ff', '#2a0f1c', 0.6))

    const rng = createRng(77)

    /* ---------- Cellules ---------- */
    this.buildLining(rng)
    this.buildAbnormal(rng)
    this.buildMigrants(rng)
    this.cells.push(this.makeCell('twin', new THREE.Vector3(), 0, rng))

    this.cellMat = new THREE.MeshPhysicalMaterial({
      roughness: 0.45,
      sheen: 0.35,
      sheenColor: new THREE.Color('#ffd0e4'),
      clearcoat: 0.25,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
    // toujours transparent : changer `transparent` à chaud exigerait une recompilation
    this.nucMat = new THREE.MeshPhysicalMaterial({
      roughness: 0.35,
      clearcoat: 0.5,
      emissive: new THREE.Color('#1b0b4a'),
      emissiveIntensity: 0.6,
      transparent: true,
    })
    const cellGeo = new THREE.IcosahedronGeometry(0.5, 3)
    this.cellMesh = new THREE.InstancedMesh(cellGeo, this.cellMat, this.cells.length)
    this.nucMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 2), this.nucMat, this.cells.length)
    this.cellMesh.renderOrder = 3
    this.cellMesh.frustumCulled = this.nucMesh.frustumCulled = false
    scene.add(this.nucMesh, this.cellMesh)

    this.buildMyoepithelium(rng)

    /* ---------- Membrane basale ---------- */
    const mg = new THREE.CylinderGeometry(RD, RD, HALF_LEN * 2, 128, 1, true, Math.PI / 2, Math.PI)
    mg.rotateZ(-Math.PI / 2)
    this.membrane = new THREE.Mesh(mg, createMembraneMaterial(RD, new THREE.Vector2(CRACK.x, CRACK.theta)))
    this.membrane.renderOrder = 2
    scene.add(this.membrane)

    this.buildLobule(rng)
    this.buildStroma(rng)
    this.vesselMat = new THREE.MeshPhysicalMaterial({
      color: '#FF3B4E',
      emissive: new THREE.Color('#7a0014'),
      emissiveIntensity: 0.8,
      roughness: 0.3,
      clearcoat: 0.8,
    })
    this.buildVessels(rng)

    /* ---------- Noyau agrandi + double hélice ---------- */
    this.envelope = new THREE.Mesh(new THREE.SphereGeometry(2.5, 48, 32), createFresnelMaterial('#9B7BFF'))
    this.rungs = this.buildHelix()
    this.helixRoot.position.set(0, -0.2, 1.6)
    this.helixRoot.add(this.envelope, this.helixSpin)
    const anchor = (x: number, y: number) => {
      const o = new THREE.Object3D()
      o.position.set(x, y, 0)
      this.helixRoot.add(o)
      return o
    }
    this.helixAnchors = { brca: anchor(-0.25, 0.95), her2: anchor(1.85, -0.95), nucleus: anchor(-1.9, 1.5) }
    scene.add(this.helixRoot)

    this.halo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.5, 3),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 2.6), toneMapped: false, transparent: true, opacity: 0.55, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    this.halo.matrixAutoUpdate = false
    this.halo.visible = false
    this.halo.renderOrder = 6
    scene.add(this.halo)
  }

  /* ================================================================ */
  private makeCell(kind: Cell['kind'], home: THREE.Vector3, theta: number, rng: ReturnType<typeof createRng>): Cell {
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), radialDir(theta))
    const warp = new THREE.Vector3(rng.range(0.65, 1.45), rng.range(0.6, 1.5), rng.range(0.65, 1.4))
    const warpRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(rng.range(-0.9, 0.9), rng.range(-0.9, 0.9), rng.range(-0.9, 0.9)))
    const dTheta = theta - CRACK.theta
    const lesion = Math.exp(-(home.x * home.x) / 22) * Math.exp(-(dTheta * dTheta) / 0.9)
    return { kind, home, theta, quat, warp, warpRot, lesion, seed: rng.next() }
  }

  /** Épithélium luminal : une seule couche régulière sur la demi-circonférence. */
  private buildLining(rng: ReturnType<typeof createRng>) {
    const cols = 20
    const rows = 9
    let best = Infinity
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        // fenêtre sur le fond du canal (rangées centrales retirées) : on voit la lumière,
        // la couche myoépithéliale et la membrane, comme sur une coupe longitudinale
        if (j >= 3 && j <= 5) continue
        const x = -HALF_LEN + 0.5 + (i + (j % 2) * 0.5) * ((HALF_LEN * 2 - 1) / cols)
        const theta = ((j + 0.5) / rows) * Math.PI + rng.range(-0.03, 0.03)
        const cell = this.makeCell('lining', ductPoint(x, theta, R_CELL), theta, rng)
        const d = Math.hypot(x - 0.3, (theta - CRACK.theta) * R_CELL)
        if (d < best) {
          best = d
          this.mutated = this.cells.length
        }
        this.cells.push(cell)
      }
    }
    // cellule qui se divise à l'étape 1 : rangée du haut, à gauche (bien visible de profil)
    this.twinParent = this.cells.findIndex((c) => c.home.x < -3 && c.theta < 0.25)
  }

  /** Réserve de cellules anormales, avec leurs positions pour chaque stade. */
  private buildAbnormal(rng: ReturnType<typeof createRng>) {
    const HYPER = 150
    const TOTAL = 430
    const gauss = () => (rng.next() + rng.next() + rng.next() - 1.5) * 1.4
    for (let i = 0; i < TOTAL; i++) {
      const isHyper = i < HYPER
      let pos: THREE.Vector3
      let theta: number
      if (isHyper) {
        // empilement sur 1 puis 2 couches supplémentaires, centré sur la lésion
        const layer = i < 95 ? 1 : 2
        theta = THREE.MathUtils.clamp(CRACK.theta + gauss() * 0.45, 0.06 * Math.PI, 0.98 * Math.PI)
        const x = gauss() * 2.3
        pos = ductPoint(x, theta, R_CELL - 0.78 * layer + rng.range(-0.12, 0.12))
      } else {
        // remplissage de la lumière (demi-cylindre, légèrement au-delà de la coupe)
        theta = rng.range(-0.06, 1.06) * Math.PI
        const r = 1.75 * Math.sqrt(rng.next())
        const x = THREE.MathUtils.clamp(gauss() * 3.2, -7.5, 7.5)
        pos = ductPoint(x, theta, r)
      }
      const cell = this.makeCell('abnormal', pos.clone(), theta, rng)
      cell.order = i
      cell.isHyper = isHyper
      cell.hyperPos = pos.clone()
      cell.insituPos = pos.clone()
      cell.lesion = 1
      cell.invasive = i % 3 === 0 && i > HYPER / 2
      if (cell.invasive) {
        const th = rng.range(0.56, 0.95) * Math.PI
        cell.invasivePos = ductPoint(CRACK.x + gauss() * 1.6, th, RD + 0.5 + 3.6 * Math.sqrt(rng.next()))
      }
      this.cells.push(cell)
    }
  }

  /** Cellules qui sortent en continu par la brèche (boucle de l'étape 6). */
  private buildMigrants(rng: ReturnType<typeof createRng>) {
    for (let i = 0; i < 18; i++) {
      const cell = this.makeCell('migrant', new THREE.Vector3(), CRACK.theta, rng)
      cell.order = i
      cell.invasivePos = ductPoint(CRACK.x + rng.range(-2.5, 2.5), rng.range(0.6, 0.94) * Math.PI, RD + rng.range(2, 4.8))
      this.cells.push(cell)
    }
  }

  private buildMyoepithelium(rng: ReturnType<typeof createRng>) {
    const list: THREE.Matrix4[] = []
    for (let x = -HALF_LEN + 0.4; x < HALF_LEN; x += 0.75) {
      for (let j = 0; j < 12; j++) {
        const theta = ((j + 0.5 + (Math.round(x) % 2) * 0.5) / 12) * Math.PI
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), radialDir(theta))
        list.push(new THREE.Matrix4().compose(ductPoint(x + rng.range(-0.1, 0.1), theta, R_MYO), q, new THREE.Vector3(0.75, 0.2, 1.3)))
      }
    }
    const mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.5, 2),
      new THREE.MeshPhysicalMaterial({ color: '#C9B6FF', roughness: 0.5, sheen: 0.5, transparent: true, opacity: 0.75, depthWrite: false }),
      list.length,
    )
    list.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.renderOrder = 1
    this.myoMesh = mesh
    this.scene.add(mesh)
  }

  /** Stroma : adipocytes (grandes cellules claires) et fibres de collagène. */
  private buildStroma(rng: ReturnType<typeof createRng>) {
    const fat: { p: THREE.Vector3; r: number }[] = []
    for (let tries = 0; tries < 4000 && fat.length < 110; tries++) {
      const r = rng.range(0.9, 1.7)
      const p = new THREE.Vector3(rng.range(-13, 21), rng.range(-11, 11), rng.range(-8, -0.6))
      const axial = Math.hypot(p.y, p.z)
      if (axial < RD + 0.35 + r) continue
      if (this.acini.some((a) => a.distanceTo(p) < ACINUS_R + 0.4 + r)) continue
      if (this.lobCells.some((c) => c.kind === 'chain' && c.pos.distanceTo(p) < r + 0.3)) continue
      if (fat.some((f) => f.p.distanceTo(p) < (f.r + r) * 0.98)) continue
      fat.push({ p, r })
    }
    const mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 2),
      new THREE.MeshPhysicalMaterial({ color: '#F6E6A8', roughness: 0.3, sheen: 0.6, sheenColor: new THREE.Color('#fff7d6'), transparent: true, opacity: 0.28, depthWrite: false }),
      fat.length,
    )
    const m = new THREE.Matrix4()
    fat.forEach((f, i) => mesh.setMatrixAt(i, m.makeScale(f.r, f.r * 0.92, f.r).setPosition(f.p)))
    mesh.renderOrder = 0
    this.fatMesh = mesh
    this.scene.add(mesh)

    const fibers: THREE.BufferGeometry[] = []
    for (let i = 0; i < 26; i++) {
      const y = rng.range(-10, 10)
      const z = rng.range(-7, -3.4)
      if (Math.abs(y) < RD + 0.5 && z > -RD - 0.5) continue
      const pts = Array.from({ length: 6 }, (_, k) => new THREE.Vector3(-13 + k * 6.8, y + Math.sin(k * 1.7 + i) * 0.6, z + Math.cos(k + i) * 0.4))
      fibers.push(taperedTube(pts, 0.05, 0.05, 40, 4))
    }
    const fib = new THREE.Mesh(merge(fibers), new THREE.MeshStandardMaterial({ color: '#E8A7BE', roughness: 0.6, transparent: true, opacity: 0.45 }))
    this.scene.add(fib)
  }

  /** Arbres vasculaires qui poussent vers la tumeur (croissance par drawRange). */
  private buildVessels(rng: ReturnType<typeof createRng>) {
    const target = ductPoint(CRACK.x, 0.8 * Math.PI, RD + 2.6)
    const grow = (start: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number, radius: number) => {
      const pts = [start.clone()]
      const d = dir.clone()
      const p = start.clone()
      for (let k = 0; k < 4; k++) {
        const toward = this.v.subVectors(target, p).normalize()
        d.lerp(toward, 0.35).add(new THREE.Vector3(rng.range(-0.3, 0.3), rng.range(-0.3, 0.3), rng.range(-0.2, 0.2))).normalize()
        p.addScaledVector(d, len / 4)
        pts.push(p.clone())
      }
      const tubular = 28
      const radial = 7
      const geo = taperedTube(pts, radius, radius * 0.7, tubular, radial)
      geo.setDrawRange(0, 0)
      const mesh = new THREE.Mesh(geo, this.vesselMat)
      mesh.frustumCulled = false
      this.scene.add(mesh)
      this.vessels.push({ mesh, depth, segments: tubular, radial })
      if (depth < 3) {
        for (let b = 0; b < 2; b++) {
          const nd = d.clone().add(new THREE.Vector3(rng.range(-0.7, 0.7), rng.range(-0.7, 0.7), rng.range(-0.4, 0.4))).normalize()
          grow(p, nd, len * 0.72, depth + 1, radius * 0.68)
        }
      }
    }
    grow(new THREE.Vector3(11, -7.5, -4), new THREE.Vector3(-1, 0.4, 0.2).normalize(), 4.2, 0, 0.2)
    grow(new THREE.Vector3(-9, -9, -3.5), new THREE.Vector3(1, 0.5, 0.2).normalize(), 4.4, 0, 0.2)
  }

  private buildHelix(): THREE.InstancedMesh {
    const N = 36
    const LEN = 6
    const RAD = 0.75
    const strand = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.13, 12, 8),
      new THREE.MeshPhysicalMaterial({ color: '#4FD8F0', emissive: new THREE.Color('#00667a'), emissiveIntensity: 0.3, roughness: 0.3, clearcoat: 1 }),
      N * 2,
    )
    const rungGeo = new THREE.CylinderGeometry(0.075, 0.075, 1, 10)
    const rungs = new THREE.InstancedMesh(rungGeo, new THREE.MeshPhysicalMaterial({ roughness: 0.5 }), N)
    const palette = [new THREE.Color('#3DFFA8'), new THREE.Color('#7DF9FF'), new THREE.Color('#D9C8FF'), new THREE.Color('#FFE29A')]
    const m = new THREE.Matrix4()
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < N; i++) {
      const x = -LEN / 2 + (LEN * i) / (N - 1)
      const ang = i * 0.55
      a.set(x, Math.cos(ang) * RAD, Math.sin(ang) * RAD)
      b.set(x, -Math.cos(ang) * RAD, -Math.sin(ang) * RAD)
      strand.setMatrixAt(i * 2, m.makeTranslation(a.x, a.y, a.z))
      strand.setMatrixAt(i * 2 + 1, m.makeTranslation(b.x, b.y, b.z))
      const dir = this.v.subVectors(b, a)
      const q = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize())
      rungs.setMatrixAt(i, m.compose(a.clone().lerp(b, 0.5), q, new THREE.Vector3(1, dir.length(), 1)))
      const col = palette[(i * 7) % 4]
      this.rungBase.push(col.clone())
      rungs.setColorAt(i, col)
    }
    this.helixSpin.add(strand, rungs)
    return rungs
  }

  /* ================================================================ */
  /** Mise à jour d'une frame. `time` en secondes (figé pendant la pause). */
  update(p: FormationParams, time: number, step: number, reducedMotion: boolean) {
    this.lastP = p
    const C = MicroScene.COL
    const breathe = reducedMotion ? 0 : 1

    // --- membrane
    const mu = this.membrane.material.uniforms
    mu.uTime.value = time
    mu.uCrack.value = p.crack
    mu.uGlow.value = p.insitu * (1 - p.crack)

    // --- double hélice dans le noyau agrandi
    const dna = smooth(p.dna)
    this.helixRoot.visible = dna > 0.01
    this.helixRoot.scale.setScalar(0.2 + 0.8 * dna)
    this.helixSpin.rotation.x = time * 0.5 * (reducedMotion ? 0.2 : 1)
    this.envelope.material.uniforms.uOpacity.value = dna * 0.25
    const pulse = 0.5 + 0.5 * Math.sin(time * 4)
    for (let i = 0; i < this.rungBase.length; i++) {
      this.c.copy(this.rungBase[i])
      if (i >= 15 && i <= 20) this.c.lerp(C.mutant, p.mutate * (0.75 + 0.25 * pulse)) // BRCA1/2
      if (i >= 28 && i <= 31) this.c.lerp(new THREE.Color('#FFC857'), p.mutate) // HER2
      this.rungs.setColorAt(i, this.c)
    }
    this.rungs.instanceColor!.needsUpdate = true

    // les cellules s'effacent derrière le noyau agrandi
    this.cellMat.opacity = 0.52 * (1 - 0.88 * dna)
    this.nucMat.opacity = 1 - 0.9 * dna
    ;(this.myoMesh.material as THREE.Material).opacity = 0.75 * (1 - 0.92 * dna) // sinon l'ADN se perd sur un fond blanc
    // à fort grossissement du noyau muté, les autres noyaux gêneraient la lecture
    this.nucMesh.visible = dna < 0.6

    // --- vaisseaux : croissance branche par branche
    for (const ves of this.vessels) {
      const prog = THREE.MathUtils.clamp(p.angio * 4.2 - ves.depth, 0, 1)
      ves.mesh.geometry.setDrawRange(0, Math.floor(prog * ves.segments) * ves.radial * 6)
      ves.mesh.visible = prog > 0
    }
    this.vesselMat.emissiveIntensity = 0.6 + 0.4 * Math.sin(time * 3) * breathe

    // --- cellules
    for (let i = 0; i < this.cells.length; i++) {
      const cell = this.cells[i]
      let scale = 1
      let atyp = 0
      let bad = 0
      this.q.copy(cell.quat)
      this.s.set(0.95, 0.82, 0.95)

      if (cell.kind === 'lining') {
        this.v.copy(cell.home)
        atyp = p.atypia * cell.lesion
        if (i === this.mutated) bad = Math.max(p.mutate * (0.6 + 0.4 * pulse), atyp)
        else bad = atyp * 0.8
        // en vue « ADN », la cellule mutée grossit (c'est son noyau qu'on regarde)
        if (i === this.mutated) scale = 1 + 0.25 * p.mutate * (1 - p.hyper)
      } else if (cell.kind === 'abnormal') {
        const o = cell.order!
        const origin = this.cells[this.mutated].home
        let a: number
        if (cell.isHyper) a = smooth(p.hyper * 1.6 - (o / 150) * 0.6)
        else a = smooth(p.insitu * 1.7 - ((o - 150) / 280) * 0.7)
        if (a <= 0.001) {
          this.hide(i)
          continue
        }
        this.v.lerpVectors(origin, cell.insituPos!, a)
        scale = 0.4 + 0.6 * a
        atyp = p.atypia
        bad = 0.35 + 0.65 * p.atypia
        // invasion : sortie par la brèche puis dispersion dans le stroma
        if (cell.invasive && p.invade > 0) {
          const t = smooth(p.invade * 1.5 - (o / 430) * 0.5)
          if (t < 0.5) this.v.lerp(this.crackInner, t * 2)
          else this.v.copy(this.crackPoint).lerp(cell.invasivePos!, (t - 0.5) * 2)
          // reptation (boucle) une fois sorties
          if (t >= 1) this.v.addScaledVector(this.v2.subVectors(cell.invasivePos!, this.crackPoint).normalize(), 0.18 * Math.sin(time * 1.4 + cell.seed * 20) * breathe)
        }
      } else if (cell.kind === 'migrant') {
        const w = smooth((p.invade - 0.6) * 2.5)
        if (w <= 0.001) {
          this.hide(i)
          continue
        }
        const ph = (time * 0.07 + cell.order! / 18) % 1
        this.v.copy(this.crackInner).lerp(cell.invasivePos!, ph)
        scale = w * Math.sin(Math.PI * ph) ** 0.5
        atyp = 1
        bad = 1
      } else {
        // division contrôlée (étape 1) : une cellule fille naît, puis une cellule s'élimine dans la lumière
        const w = step === 1 ? 1 - smooth(p.mutate * 3) : 0
        if (w <= 0.001 || reducedMotion) {
          this.hide(i)
          continue
        }
        const parent = this.cells[this.twinParent]
        const ph = (time / 6) % 1
        const out = THREE.MathUtils.smoothstep(ph, 0, 0.35) // bourgeonnement
        const shed = THREE.MathUtils.smoothstep(ph, 0.55, 1) // élimination
        radialDir(parent.theta, this.v2)
        this.v.copy(parent.home).addScaledVector(this.v2, -0.75 * out - 1.2 * shed).add(new THREE.Vector3(0.35 * out, 0, 0))
        scale = w * out * (1 - shed) * 0.9
        this.q.copy(parent.quat)
      }

      if (scale <= 0.001) {
        this.hide(i)
        continue
      }

      // respiration légère (vivant), plus marquée pour les cellules atypiques
      const b = 1 + 0.03 * Math.sin(time * 1.6 + cell.seed * 30) * breathe * (1 + atyp)
      this.s.multiplyScalar(scale * b)
      if (atyp > 0) {
        this.s.multiply(this.v2.set(1, 1, 1).lerp(cell.warp, atyp))
        this.q.slerp(this.q.clone().multiply(cell.warpRot), atyp)
      }
      this.m4.compose(this.v, this.q, this.s)
      this.cellMesh.setMatrixAt(i, this.m4)
      this.cellMesh.setColorAt(i, this.c.copy(C.cell).lerp(C.cellBad, bad))

      // noyau : légèrement basal, plus gros et plus sombre en cas d'atypie
      const ns = Math.min(this.s.x, this.s.y, this.s.z) * (0.5 + 0.34 * atyp)
      radialDir(cell.theta, this.v2)
      this.v.addScaledVector(this.v2, 0.08 * scale)
      this.m4.compose(this.v, this.q, this.v2.set(ns, ns * (1 + 0.25 * atyp), ns))
      this.nucMesh.setMatrixAt(i, this.m4)
      this.nucMesh.setColorAt(i, this.c.copy(C.nuc).lerp(C.nucBad, Math.max(atyp, i === this.mutated ? p.mutate * 0.6 : 0)))
    }
    this.updateLobule(p.lobular, time, breathe)
    this.updateHalo(time)
    this.cellMesh.instanceMatrix.needsUpdate = true
    this.nucMesh.instanceMatrix.needsUpdate = true
    this.cellMesh.instanceColor!.needsUpdate = true
    this.nucMesh.instanceColor!.needsUpdate = true
  }

  /** Lobule : acini (sacs de cellules) reliés au canal par de fins ductules. */
  private buildLobule(rng: ReturnType<typeof createRng>) {
    const L = LOBULE_CENTER
    for (let tries = 0; tries < 500 && this.acini.length < 8; tries++) {
      const c = L.clone().add(new THREE.Vector3(rng.range(-2.3, 2.3), rng.range(-2.3, 2.3), rng.range(-1.4, 0.6)))
      if (this.acini.every((a) => a.distanceTo(c) > ACINUS_R * 2.15)) this.acini.push(c)
    }
    // ductules : du bout du canal vers chaque acinus
    const ducts: THREE.BufferGeometry[] = []
    const start = new THREE.Vector3(HALF_LEN - 0.2, 0, -0.9)
    const hub = L.clone().add(new THREE.Vector3(-1.6, 0, 0.2))
    ducts.push(taperedTube([start, start.clone().lerp(hub, 0.5).add(new THREE.Vector3(0, 0.3, 0)), hub], 0.55, 0.38, 24, 10))
    for (const a of this.acini) ducts.push(taperedTube([hub, hub.clone().lerp(a, 0.5).add(new THREE.Vector3(0, 0, 0.2)), a], 0.32, 0.25, 16, 8))
    const ductMesh = new THREE.Mesh(
      merge(ducts),
      new THREE.MeshPhysicalMaterial({ color: '#F49AC1', roughness: 0.5, sheen: 0.4, transparent: true, opacity: 0.4, depthWrite: false }),
    )
    ductMesh.renderOrder = 1
    this.scene.add(ductMesh)

    // membrane basale de chaque acinus
    const shell = new THREE.SphereGeometry(ACINUS_R + 0.06, 32, 20)
    const shellMat = createFresnelMaterial('#FFC857')
    shellMat.uniforms.uOpacity.value = 0.7
    for (const a of this.acini) {
      const m = new THREE.Mesh(shell, shellMat)
      m.position.copy(a)
      this.scene.add(m)
    }

    // cellules : revêtement (sphère de Fibonacci), remplissage (néoplasie lobulaire), chaînes infiltrantes
    const golden = Math.PI * (3 - Math.sqrt(5))
    this.acini.forEach((a, ai) => {
      for (let k = 0; k < 16; k++) {
        const y = 1 - (k / 15) * 2
        const rr = Math.sqrt(1 - y * y)
        const n = new THREE.Vector3(Math.cos(golden * k) * rr, y, Math.sin(golden * k) * rr)
        this.lobCells.push({ pos: a.clone().addScaledVector(n, ACINUS_R - 0.3), normal: n, kind: 'lining', order: ai, seed: rng.next() })
      }
      for (let k = 0; k < 7; k++) {
        const n = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize()
        this.lobCells.push({ pos: a.clone().addScaledVector(n, rng.range(0, 0.42)), normal: n, kind: 'fill', order: ai * 7 + k, seed: rng.next() })
      }
    })
    for (let c = 0; c < 10; c++) {
      const a = this.acini[c % this.acini.length]
      const out = a.clone().sub(L).normalize().add(new THREE.Vector3(rng.range(-0.5, 0.5), rng.range(-0.6, 0.6), rng.range(-0.3, 0.1))).normalize()
      const p0 = a.clone().addScaledVector(out, ACINUS_R + 0.15)
      const bend = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-0.4, 0.2)).multiplyScalar(1.4)
      const curve = new THREE.CatmullRomCurve3([p0, p0.clone().addScaledVector(out, 2.2).add(bend), p0.clone().addScaledVector(out, 4.8).add(bend.multiplyScalar(-0.6))])
      for (let j = 0; j < 10; j++) {
        const t = j / 9
        this.lobCells.push({ pos: curve.getPointAt(t), normal: curve.getTangentAt(t), kind: 'chain', order: j, seed: rng.next() })
      }
      if (c === 1) this.lobuleAnchors.chain.position.copy(curve.getPointAt(0.6))
    }
    this.lobuleAnchors.acinus.position.copy(this.acini[0]).add(new THREE.Vector3(0, ACINUS_R, 0))
    this.scene.add(this.lobuleAnchors.acinus, this.lobuleAnchors.chain)

    const cellGeo = new THREE.IcosahedronGeometry(0.5, 2)
    this.lobMesh = new THREE.InstancedMesh(cellGeo, this.cellMat, this.lobCells.length)
    this.lobNuc = new THREE.InstancedMesh(cellGeo, this.nucMat, this.lobCells.length)
    this.lobMesh.renderOrder = 3
    this.lobMesh.frustumCulled = this.lobNuc.frustumCulled = false
    this.scene.add(this.lobNuc, this.lobMesh)
  }

  private updateLobule(lobular: number, time: number, breathe: number) {
    const C = MicroScene.COL
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < this.lobCells.length; i++) {
      const c = this.lobCells[i]
      let a = 1
      let bad = smooth(lobular * 2) * 0.8
      this.v.copy(c.pos)
      if (c.kind === 'fill') a = smooth(lobular * 2.6 - (c.order / 56) * 1.2)
      else if (c.kind === 'chain') {
        a = smooth(((lobular - 0.4) / 0.6) * 1.4 - (c.order / 10) * 0.9)
        // reptation le long de la chaîne
        this.v.addScaledVector(c.normal, 0.12 * Math.sin(time * 1.3 + c.seed * 12) * breathe)
        bad = 1
      }
      if (a <= 0.001) {
        this.m4.makeScale(0, 0, 0)
        this.lobMesh.setMatrixAt(i, this.m4)
        this.lobNuc.setMatrixAt(i, this.m4)
        continue
      }
      // cellules lobulaires infiltrantes : petites, rondes, uniformes et isolées (perte de l'E-cadhérine)
      const size = c.kind === 'chain' ? 0.36 : c.kind === 'fill' ? 0.48 : 0.62
      this.q.setFromUnitVectors(up, c.normal)
      this.s.set(1, c.kind === 'lining' ? 0.7 : 1, 1).multiplyScalar(size * a * (1 + 0.03 * Math.sin(time * 1.6 + c.seed * 30) * breathe))
      this.m4.compose(this.v, this.q, this.s)
      this.lobMesh.setMatrixAt(i, this.m4)
      this.lobMesh.setColorAt(i, this.c.copy(C.cell).lerp(C.cellBad, bad))
      this.s.multiplyScalar(0.52)
      this.m4.compose(this.v, this.q, this.s)
      this.lobNuc.setMatrixAt(i, this.m4)
      this.lobNuc.setColorAt(i, this.c.copy(C.nuc).lerp(C.nucBad, bad * 0.6))
    }
    this.lobMesh.instanceMatrix.needsUpdate = this.lobNuc.instanceMatrix.needsUpdate = true
    this.lobMesh.instanceColor!.needsUpdate = this.lobNuc.instanceColor!.needsUpdate = true
  }

  /* ---------------- cellules que l'on pointe et saisit ---------------- */

  /** Cellule sous un point de l'écran (NDC), avec son état actuel. */
  pick(ndc: { x: number; y: number }, camera: THREE.Camera): { type: CellType; mesh: THREE.Mesh; index: number; point: THREE.Vector3 } | null {
    this.pickRay.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera)
    const targets: THREE.Object3D[] = [this.cellMesh, this.lobMesh, this.myoMesh, this.fatMesh, ...this.vessels.filter((v) => v.mesh.visible).map((v) => v.mesh)]
    for (const hit of this.pickRay.intersectObjects(targets, false)) {
      const mesh = hit.object as THREE.Mesh
      const i = hit.instanceId ?? -1
      if (mesh instanceof THREE.InstancedMesh) {
        mesh.getMatrixAt(i, this.m4)
        if (this.s.setFromMatrixScale(this.m4).x < 0.05) continue // cellule masquée
      }
      const type = this.cellType(mesh, i)
      if (type) return { type, mesh, index: i, point: hit.point.clone() }
    }
    return null
  }

  private cellType(mesh: THREE.Mesh, i: number): CellType | null {
    const p = this.lastP ?? ZERO_PARAMS
    if (mesh === this.myoMesh) return 'myo'
    if (mesh === this.fatMesh) return 'adipocyte'
    if (mesh === this.lobMesh) {
      const c = this.lobCells[i]
      return c.kind === 'lining' && p.lobular < 0.3 ? 'acinar' : 'lobular'
    }
    if (mesh === this.cellMesh) {
      const c = this.cells[i]
      if (c.kind === 'twin') return 'daughter'
      if (c.kind === 'migrant') return 'migrant'
      if (c.kind === 'abnormal') {
        if (c.invasive && p.invade > 0.3) return 'invasive'
        if (c.isHyper && p.insitu < 0.3) return p.atypia > 0.3 ? 'atypical' : 'hyper'
        return 'insitu'
      }
      if (p.atypia * c.lesion > 0.3) return 'atypical'
      if (i === this.mutated && p.mutate > 0.3) return 'mutated'
      return 'normal'
    }
    return 'vessel'
  }

  /** Allume (ou éteint) le halo autour de la cellule pointée. */
  setHover(h: { mesh: THREE.Mesh; index: number; point?: THREE.Vector3 } | null) {
    this.hover = h
    this.halo.visible = !!h
  }

  private updateHalo(time: number) {
    const h = this.hover
    if (!h) return
    if (h.mesh instanceof THREE.InstancedMesh) {
      h.mesh.getMatrixAt(h.index, this.m4)
      // le halo du lobule / des cellules (rayon 0,5) ; adipocytes : géométrie de rayon 1
      const k = (h.mesh === this.fatMesh ? 2 : 1) * (1.3 + 0.06 * Math.sin(time * 6))
      this.halo.matrix.copy(this.m4).multiply(new THREE.Matrix4().makeScale(k, k, k))
    } else {
      // vaisseau : halo au point touché
      if (h.point) this.halo.matrix.makeScale(0.9, 0.9, 0.9).setPosition(h.point)
    }
  }

  private hide(i: number) {
    this.m4.makeScale(0, 0, 0)
    this.cellMesh.setMatrixAt(i, this.m4)
    this.nucMesh.setMatrixAt(i, this.m4)
  }

  /** Position de la cellule mutée (cible du zoom sur l'ADN). */
  get mutatedPosition(): THREE.Vector3 {
    return this.cells[this.mutated].home
  }
}

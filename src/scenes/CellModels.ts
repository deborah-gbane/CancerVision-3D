/**
 * Modèles 3D « grossis » d'une cellule, pour le microscope à cellule.
 * Tout est procédural : membrane translucide, cytoplasme granuleux,
 * mitochondries, réticulum, noyau (taille, couleur et forme selon l'état),
 * nucléoles, prolongements des cellules qui migrent, récepteurs.
 * Les couleurs correspondent aux pastilles de la fiche (content/cells.ts).
 */
import * as THREE from 'three'
import type { CellType } from '../content/cells'
import { createRng } from '../utils/random'

interface Spec {
  shape: 'round' | 'columnar' | 'spindle'
  /** 0 = régulière, 1 = très déformée */
  irregular: number
  nucleus: number // rayon relatif du noyau
  nucleusColor: string
  nucleoli: number
  chromatin: number // amas de chromatine
  pseudopods: number
  membrane: string
  mutation?: boolean
  her2?: number
  er?: number
}

const SPECS: Partial<Record<CellType, Spec>> = {
  normal: { shape: 'columnar', irregular: 0, nucleus: 0.3, nucleusColor: '#7B5BFF', nucleoli: 1, chromatin: 0, pseudopods: 0, membrane: '#F49AC1' },
  acinar: { shape: 'round', irregular: 0, nucleus: 0.3, nucleusColor: '#7B5BFF', nucleoli: 1, chromatin: 0, pseudopods: 0, membrane: '#F49AC1' },
  mutated: { shape: 'columnar', irregular: 0.05, nucleus: 0.32, nucleusColor: '#7B5BFF', nucleoli: 1, chromatin: 0, pseudopods: 0, membrane: '#F49AC1', mutation: true },
  hyper: { shape: 'round', irregular: 0.15, nucleus: 0.36, nucleusColor: '#6A48F0', nucleoli: 1, chromatin: 2, pseudopods: 0, membrane: '#F7A0B8' },
  atypical: { shape: 'round', irregular: 0.45, nucleus: 0.44, nucleusColor: '#4E2FB8', nucleoli: 2, chromatin: 6, pseudopods: 0, membrane: '#FF7FA0' },
  insitu: { shape: 'round', irregular: 0.7, nucleus: 0.52, nucleusColor: '#3A1F8F', nucleoli: 3, chromatin: 12, pseudopods: 0, membrane: '#FF5A7E' },
  invasive: { shape: 'round', irregular: 0.85, nucleus: 0.5, nucleusColor: '#2E1878', nucleoli: 3, chromatin: 12, pseudopods: 5, membrane: '#FF3D62' },
  migrant: { shape: 'round', irregular: 0.8, nucleus: 0.46, nucleusColor: '#2E1878', nucleoli: 2, chromatin: 10, pseudopods: 8, membrane: '#FF2E4D' },
  lobular: { shape: 'round', irregular: 0.1, nucleus: 0.36, nucleusColor: '#3A1F8F', nucleoli: 1, chromatin: 4, pseudopods: 0, membrane: '#FF6B8A' },
  receptor: { shape: 'round', irregular: 0.5, nucleus: 0.48, nucleusColor: '#3A1F8F', nucleoli: 2, chromatin: 8, pseudopods: 0, membrane: '#FF7FA0', her2: 1, er: 1 },
}

/** Bosses douces et reproductibles (somme de sinus) pour déformer une sphère. */
function deform(geo: THREE.BufferGeometry, amount: number, seed: number, scale = new THREE.Vector3(1, 1, 1)) {
  const pos = geo.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const n = v.clone().normalize()
    const bump =
      Math.sin(n.x * 3.1 + seed) * Math.sin(n.y * 2.7 + seed * 1.7) * Math.sin(n.z * 3.4 + seed * 0.6) * 0.6 +
      Math.sin(n.x * 6.3 + seed * 2.1) * Math.sin(n.y * 5.9 - seed) * 0.25
    v.multiplyScalar(1 + amount * 0.22 * bump).multiply(scale)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

const glass = (color: string, opacity: number) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 0.6, sheen: 0.5, sheenColor: new THREE.Color('#ffe0ee'), transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })
const solid = (color: string, emissive = 0.15) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 0.4, emissive: new THREE.Color(color), emissiveIntensity: emissive })

/** Point au hasard dans une boule, hors d'une sphère interdite (le noyau). */
function inside(rng: ReturnType<typeof createRng>, r: number, avoid: number, out = new THREE.Vector3()) {
  for (let k = 0; k < 40; k++) {
    out.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1))
    if (out.lengthSq() > 1) continue
    out.multiplyScalar(r)
    if (out.length() > avoid) return out
  }
  return out.set(r * 0.8, 0, 0)
}

/** Cellule générique (épithéliale, atypique, cancéreuse…). */
function buildCell(spec: Spec, seed: number): THREE.Group {
  const rng = createRng(seed)
  const g = new THREE.Group()
  const shapeScale = spec.shape === 'columnar' ? new THREE.Vector3(0.8, 1.2, 0.8) : spec.shape === 'spindle' ? new THREE.Vector3(1.8, 0.45, 0.6) : new THREE.Vector3(1, 1, 1)

  // membrane
  const mem = deform(new THREE.IcosahedronGeometry(1, 6), spec.irregular, seed, shapeScale)
  const membrane = new THREE.Mesh(mem, glass(spec.membrane, 0.3))
  membrane.renderOrder = 5
  const rim = new THREE.Mesh(mem, new THREE.MeshBasicMaterial({ color: spec.membrane, transparent: true, opacity: 0.18, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }))
  rim.scale.setScalar(1.02)
  g.add(membrane, rim)

  // prolongements (pseudopodes) des cellules qui envahissent
  for (let i = 0; i < spec.pseudopods; i++) {
    const dir = new THREE.Vector3(rng.range(-1, 1), rng.range(-0.6, 0.6), rng.range(-1, 1)).normalize()
    const len = rng.range(0.45, 0.85)
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rng.range(0.12, 0.2), len, 16, 1, true), glass('#FF2E4D', 0.45))
    cone.geometry.translate(0, len / 2, 0)
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    cone.position.copy(dir).multiplyScalar(0.82)
    cone.name = 'pseudopod'
    cone.userData.phase = rng.range(0, Math.PI * 2)
    g.add(cone)
  }

  // noyau
  const nr = spec.nucleus
  const nucGeo = deform(new THREE.IcosahedronGeometry(nr, 5), spec.irregular * 1.2, seed + 3)
  const nucleus = new THREE.Mesh(nucGeo, new THREE.MeshPhysicalMaterial({ color: spec.nucleusColor, roughness: 0.35, clearcoat: 0.6, transparent: true, opacity: 0.82, emissive: new THREE.Color(spec.nucleusColor), emissiveIntensity: 0.25 }))
  nucleus.renderOrder = 4
  if (spec.shape === 'columnar') nucleus.position.y = -0.3 // noyau basal
  g.add(nucleus)
  const nucleolusGeo = new THREE.IcosahedronGeometry(1, 2)
  for (let i = 0; i < spec.nucleoli; i++) {
    const m = new THREE.Mesh(nucleolusGeo, solid('#B0124A', 0.35))
    m.scale.setScalar(nr * (spec.nucleoli > 1 ? 0.17 : 0.22))
    m.position.copy(inside(rng, nr * 0.5, 0)).add(nucleus.position)
    g.add(m)
  }
  for (let i = 0; i < spec.chromatin; i++) {
    const m = new THREE.Mesh(nucleolusGeo, solid('#4A2A8A', 0.1))
    m.scale.set(nr * rng.range(0.08, 0.15), nr * rng.range(0.06, 0.12), nr * rng.range(0.08, 0.15))
    m.position.copy(inside(rng, nr * 0.85, nr * 0.3)).add(nucleus.position)
    g.add(m)
  }
  if (spec.mutation) {
    // le gène muté : un petit segment d'ADN rouge qui pulse
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(nr * 0.28, nr * 0.06, 64, 8, 2, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.3, 0.45), toneMapped: false }))
    knot.position.copy(nucleus.position)
    knot.name = 'mutation'
    g.add(knot)
  }

  // mitochondries
  const mitoGeo = new THREE.CapsuleGeometry(0.045, 0.16, 4, 10)
  const mitoMat = solid('#FF9F6B', 0.25)
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(mitoGeo, mitoMat)
    m.position.copy(inside(rng, 0.72, nr + 0.08)).multiply(shapeScale)
    m.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3))
    g.add(m)
  }
  // réticulum : arcs autour du noyau
  const erMat = new THREE.MeshBasicMaterial({ color: '#7FDBFF', transparent: true, opacity: 0.45 })
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(nr + 0.1 + i * 0.05, 0.012, 6, 64, Math.PI * rng.range(0.6, 1.2)), erMat)
    t.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3))
    t.position.copy(nucleus.position)
    g.add(t)
  }
  // granules du cytoplasme
  const gran = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.018, 0), new THREE.MeshBasicMaterial({ color: '#FFE3F0', transparent: true, opacity: 0.7 }), 90)
  const mm = new THREE.Matrix4()
  for (let i = 0; i < 90; i++) gran.setMatrixAt(i, mm.makeTranslation(inside(rng, 0.85, nr + 0.03).multiply(shapeScale)))
  g.add(gran)

  // récepteurs : HER2 à la surface, RE/RP dans le noyau
  if (spec.her2) {
    const n = Math.round(160 * spec.her2)
    const stalk = new THREE.CylinderGeometry(0.008, 0.008, 0.09, 5).translate(0, 0.045, 0)
    const head = new THREE.IcosahedronGeometry(0.026, 1).translate(0, 0.1, 0)
    const st = new THREE.InstancedMesh(stalk, solid('#FFC857', 0.3), n)
    const hd = new THREE.InstancedMesh(head, new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.5, 0.5), toneMapped: false }), n)
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < n; i++) {
      // répartition uniforme (spirale de Fibonacci)
      const y = 1 - (2 * (i + 0.5)) / n
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.39996
      const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
      q.setFromUnitVectors(up, d)
      mm.compose(d.clone().multiplyScalar(0.98), q, new THREE.Vector3(1, 1, 1))
      st.setMatrixAt(i, mm)
      hd.setMatrixAt(i, mm)
    }
    g.add(st, hd)
  }
  if (spec.er) {
    const n = Math.round(40 * spec.er)
    const dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.028, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.8, 2), toneMapped: false }), n)
    for (let i = 0; i < n; i++) dots.setMatrixAt(i, mm.makeTranslation(inside(rng, nr * 0.85, 0).add(nucleus.position)))
    g.add(dots)
  }
  return g
}

function buildMyo(): THREE.Group {
  const g = new THREE.Group()
  const mem = deform(new THREE.IcosahedronGeometry(1, 5), 0.05, 2, new THREE.Vector3(1.8, 0.42, 0.62))
  g.add(new THREE.Mesh(mem, glass('#C9B6FF', 0.3)))
  const fibMat = solid('#3DFFA8', 0.5)
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.8, 6), fibMat)
    f.rotation.z = Math.PI / 2
    f.position.set(0, ((i % 3) - 1) * 0.12, (Math.floor(i / 3) - 1) * 0.18)
    g.add(f)
  }
  const nuc = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.MeshPhysicalMaterial({ color: '#7B5BFF', transparent: true, opacity: 0.85, roughness: 0.35 }))
  nuc.scale.set(0.55, 0.16, 0.22)
  g.add(nuc)
  return g
}

function buildAdipocyte(): THREE.Group {
  const g = new THREE.Group()
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 5), glass('#F6E6A8', 0.22)))
  const lipid = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 5), new THREE.MeshPhysicalMaterial({ color: '#FFD98A', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.55, emissive: new THREE.Color('#5a4410'), emissiveIntensity: 0.4 }))
  g.add(lipid)
  const nuc = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.MeshPhysicalMaterial({ color: '#7B5BFF', roughness: 0.35 }))
  nuc.scale.set(0.32, 0.1, 0.26)
  nuc.position.set(0, 0.99, 0)
  g.add(nuc)
  return g
}

function buildVessel(): THREE.Group {
  const g = new THREE.Group()
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.2, 48, 1, true), glass('#FF9EC4', 0.28))
  wall.rotation.z = Math.PI / 2
  g.add(wall)
  // cellules endothéliales : noyaux allongés sur la paroi
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    const n = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), solid('#7B5BFF', 0.2))
    n.scale.set(0.22, 0.05, 0.08)
    n.position.set(-1.3 + (i % 5) * 0.65, Math.cos(a) * 0.62, Math.sin(a) * 0.62)
    g.add(n)
  }
  // globules rouges (disques biconcaves simplifiés) qui circulent
  const rbcGeo = new THREE.TorusGeometry(0.12, 0.07, 12, 24)
  const rbcMat = solid('#FF3B4E', 0.35)
  const rng = createRng(9)
  for (let i = 0; i < 16; i++) {
    const r = new THREE.Mesh(rbcGeo, rbcMat)
    r.userData = { x0: rng.range(-1.6, 1.6), y: rng.range(-0.35, 0.35), z: rng.range(-0.35, 0.35), speed: rng.range(0.35, 0.6) }
    r.rotation.set(rng.range(0, 3), rng.range(0, 3), 0)
    r.name = 'rbc'
    g.add(r)
  }
  return g
}

function buildDividing(): THREE.Group {
  const g = new THREE.Group()
  const spec = SPECS.normal!
  for (const s of [-1, 1]) {
    const c = buildCell({ ...spec, shape: 'round', nucleus: 0.28 }, 11 + s)
    c.scale.setScalar(0.72)
    c.position.x = s * 0.55
    c.name = 'half'
    c.userData.side = s
    g.add(c)
  }
  return g
}

/** Modèle 3D d'une cellule, centré à l'origine, d'environ 1 unité de rayon. */
export function buildCellModel(type: CellType, receptors?: { her2: number; er: number }): THREE.Group {
  if (type === 'myo') return buildMyo()
  if (type === 'adipocyte') return buildAdipocyte()
  if (type === 'vessel') return buildVessel()
  if (type === 'daughter') return buildDividing()
  const spec = SPECS[type] ?? SPECS.normal!
  // récepteurs : ceux du profil affiché dans la scène (HER2+, hormonodépendant, triple négatif)
  return buildCell(type === 'receptor' && receptors ? { ...spec, her2: receptors.her2, er: receptors.er } : spec, type.length * 7 + 1)
}

/** Petites animations « vivantes » (prolongements, ADN muté, globules, division). */
export function animateCellModel(g: THREE.Object3D, time: number) {
  g.traverse((o) => {
    if (o.name === 'pseudopod') o.scale.y = 0.85 + 0.25 * Math.sin(time * 1.8 + o.userData.phase)
    else if (o.name === 'mutation') {
      o.rotation.y = time * 0.8
      o.scale.setScalar(1 + 0.12 * Math.sin(time * 5))
    } else if (o.name === 'rbc') {
      const u = o.userData
      o.position.set(((u.x0 + time * u.speed + 1.6) % 3.2) - 1.6, u.y, u.z)
      o.rotation.x += 0.01
    } else if (o.name === 'half') o.position.x = o.userData.side * (0.5 + 0.08 * Math.sin(time * 0.9))
  })
}

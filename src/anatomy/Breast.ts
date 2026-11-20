/**
 * Sein détaillé, couches L1 → L7 (procédural)
 * ------------------------------------------------------------------
 * Chaque couche est un THREE.Group nommé comme dans la spec Blender
 * (L1_Peau, L2_Adipeux…) pour pouvoir être remplacé tel quel par le GLB.
 *
 * Toutes les positions passent par breastPolar(r, φ, s) :
 *   r : distance à l'axe du sein, φ : angle (0 = latéral, π/2 = haut),
 *   s : profondeur (0 = sur le pectoral, 1 = sous la peau).
 * Le quadrant supéro-externe (φ ∈ [0, π/2]) est volontairement plus riche
 * en glande, comme dans la réalité.
 */
import * as THREE from 'three'
import type { LayerId } from '../content/layers'
import { createRng, type Rng } from '../utils/random'
import { gridGeometry, merge, taperedTube, tube } from './geometryUtils'
import { createSkinTextures } from './textures'
import { BREAST, LEFT_BREAST, breastPolar, frontPoint, ribAB } from './torsoMath'
import { applySubsurface } from '../shaders/subsurface'

export interface BuiltLayer {
  id: LayerId
  group: THREE.Group
  /** point d'ancrage de l'étiquette (enfant du groupe → suit l'éclatement) */
  anchor: THREE.Object3D
}

const R = BREAST.R
const F = LEFT_BREAST
const P = (r: number, phi: number, s: number) => breastPolar(Math.min(r, R * 1.4), phi, s)

function makeAnchor(group: THREE.Group, p: THREE.Vector3): THREE.Object3D {
  const a = new THREE.Object3D()
  a.position.copy(p)
  a.name = `${group.name}_ancre`
  group.add(a)
  return a
}

function layerGroup(name: string): THREE.Group {
  const g = new THREE.Group()
  g.name = name
  return g
}

/* ================================================================== */
/* L1 — Peau, aréole, mamelon                                          */
/* ================================================================== */
const AREOLA_R = 0.19
const NIPPLE_R = 0.055
/** rapport aréole / demi-taille du patch de peau (pour régénérer la texture) */
export const AREOLA_RATIO = AREOLA_R / (BREAST.R * 1.22)

function buildSkinLayer(): BuiltLayer {
  const group = layerGroup('L1_Peau')
  const Rs = R * 1.22
  const geo = gridGeometry(128, 64, (u, v, out) => {
    const phi = u * Math.PI * 2
    const r = v * v * Rs // densité plus forte au centre (mamelon)
    out.copy(P(r, phi, 1))
    // mamelon + légère saillie de l'aréole
    let lift = 0.003
    if (r < NIPPLE_R) lift += 0.06 * Math.pow(1 - (r / NIPPLE_R) ** 2, 0.55)
    if (r < AREOLA_R) lift += 0.006 * Math.pow(1 - (r / AREOLA_R) ** 2, 0.5)
    out.addScaledVector(F.normal, lift)
  })
  // UV planaires : (0.5, 0.5) = apex
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    const r = v * v * Rs
    const phi = u * Math.PI * 2
    uv.setXY(i, 0.5 + (Math.cos(phi) * r) / (2 * Rs), 0.5 + (Math.sin(phi) * r) / (2 * Rs))
  }

  const tex = createSkinTextures(AREOLA_R / Rs)
  const mat = new THREE.MeshPhysicalMaterial({
    map: tex.map,
    bumpMap: tex.bump,
    bumpScale: 0.4,
    alphaMap: tex.alpha,
    roughness: 0.52,
    sheen: 0.5,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#ffb4a0'),
    clearcoat: 0.12,
    clearcoatRoughness: 0.7,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  applySubsurface(mat, '#ff5a45', 0.45)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'L1_Peau_Surface'
  group.add(mesh)
  return { id: 'L1', group, anchor: makeAnchor(group, P(AREOLA_R * 0.8, 0.6, 1)) }
}

/* ================================================================== */
/* L2 — Tissu adipeux (lobules graisseux instanciés)                   */
/* ================================================================== */
function buildFatLayer(rng: Rng): BuiltLayer {
  const group = layerGroup('L2_Adipeux')
  const COUNT = 460
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.38,
    sheen: 0.5,
    sheenColor: new THREE.Color('#fff4c8'),
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  })
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mat, COUNT)
  mesh.name = 'L2_Adipeux_Lobules'
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const sc = new THREE.Vector3()
  const base = new THREE.Color('#F3DE9A')
  const c = new THREE.Color()
  for (let i = 0; i < COUNT; i++) {
    const r = R * 0.96 * Math.sqrt(rng.next())
    const phi = rng.range(0, Math.PI * 2)
    // graisse sous-cutanée (majoritaire) et rétro-mammaire (fine couche)
    const s = rng.next() < 0.78 ? rng.range(0.58, 0.93) : rng.range(0.05, 0.16)
    const p = P(r, phi, s)
    const thick = P(r, phi, 1).distanceTo(P(r, phi, 0))
    const rad = Math.min(rng.range(0.04, 0.085), thick * 0.3 + 0.01)
    e.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3))
    q.setFromEuler(e)
    sc.set(rad * rng.range(0.9, 1.3), rad, rad * rng.range(0.7, 1))
    m.compose(p, q, sc)
    mesh.setMatrixAt(i, m)
    mesh.setColorAt(i, c.copy(base).offsetHSL(rng.range(-0.02, 0.02), 0, rng.range(-0.06, 0.04)))
  }
  mesh.computeBoundingSphere()
  group.add(mesh)
  return { id: 'L2', group, anchor: makeAnchor(group, P(R * 0.6, 2.4, 0.85)) }
}

/* ================================================================== */
/* L3 — Ligaments de Cooper                                            */
/* ================================================================== */
function buildCooperLayer(rng: Rng): BuiltLayer {
  const group = layerGroup('L3_Cooper')
  const geos: THREE.BufferGeometry[] = []
  let anchor = new THREE.Vector3()
  for (let i = 0; i < 84; i++) {
    const phi = rng.range(0, Math.PI * 2)
    const r0 = R * 0.88 * Math.sqrt(rng.range(0.03, 1))
    const a = P(r0, phi, rng.range(0.14, 0.3))
    const mid = P(r0 * 1.05 + 0.01, phi + rng.range(-0.06, 0.06), 0.62)
    const end1 = P(Math.min(r0 * 1.1 + 0.03, R * 0.9), phi + rng.range(-0.08, 0.08), 0.985)
    const end2 = P(Math.min(r0 * 1.18 + 0.05, R * 0.92), phi + rng.range(0.05, 0.16), 0.985)
    geos.push(tube([a, mid, end1], 0.0036, 14, 4))
    geos.push(tube([mid, mid.clone().lerp(end2, 0.5), end2], 0.0028, 8, 4))
    if (i === 3) anchor = mid
  }
  const mat = new THREE.MeshStandardMaterial({
    color: '#EEF4FF',
    emissive: new THREE.Color('#8fd8ff'),
    emissiveIntensity: 0.35,
    roughness: 0.4,
  })
  const mesh = new THREE.Mesh(merge(geos), mat)
  mesh.name = 'L3_Cooper_Ligaments'
  group.add(mesh)
  return { id: 'L3', group, anchor: makeAnchor(group, anchor) }
}

/* ================================================================== */
/* L4 + L5 — Lobes, lobules et canaux galactophores                    */
/* ================================================================== */
function buildGlandLayers(rng: Rng): [BuiltLayer, BuiltLayer] {
  const lobes = layerGroup('L4_Lobes')
  const ducts = layerGroup('L5_Canaux')
  const ductGeos: THREE.BufferGeometry[] = []
  const lobulePos: THREE.Vector3[] = []
  const LOBES = 17

  const clamp = (r: number) => Math.min(r, R * 0.93)
  let ductAnchor = new THREE.Vector3()
  let lobeAnchor = new THREE.Vector3()

  /** Grappe de lobules (unités terminales ductulo-lobulaires) autour de c */
  const cluster = (c: THREE.Vector3, n: number) => {
    for (let k = 0; k < n; k++) {
      lobulePos.push(
        c.clone().add(new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(0.032)),
      )
    }
  }

  for (let i = 0; i < LOBES; i++) {
    const phi = (i / LOBES) * Math.PI * 2 + rng.range(-0.12, 0.12)
    const upperOuter = phi > -0.2 && phi < Math.PI / 2 + 0.2
    let rl = R * rng.range(0.4, 0.68) + (upperOuter ? R * 0.12 : 0)
    if (i === 2) rl = R * 0.92 // prolongement axillaire (queue de Spence)
    const sl = rng.range(0.3, 0.48)

    // canal principal : mamelon → sinus lactifère → lobe
    const nipple = P(0.008, phi, 1.04)
    const sinus = P(0.07, phi, 0.84)
    const mid = P(rl * 0.5, phi + rng.range(-0.05, 0.05), (0.84 + sl) / 2 + 0.06)
    const end = P(clamp(rl), phi, sl)
    ductGeos.push(taperedTube([nipple, sinus, mid, end], 0.011, 0.0065, 32, 6))
    // dilatation du sinus lactifère
    const sg = new THREE.SphereGeometry(1, 10, 8)
    sg.scale(0.02, 0.02, 0.02)
    sg.translate(sinus.x, sinus.y, sinus.z)
    ductGeos.push(sg)
    if (i === 1) ductAnchor = mid

    // branche latérale à mi-parcours
    const sideTarget = P(clamp(rl * 0.62), phi + rng.range(0.2, 0.35), sl + 0.12)
    ductGeos.push(taperedTube([mid, mid.clone().lerp(sideTarget, 0.5), sideTarget], 0.0055, 0.003, 12, 5))
    cluster(sideTarget, 6)

    // ramification terminale
    const branches = 3 + Math.floor(rng.next() * 2)
    for (let b = 0; b < branches; b++) {
      const target = P(
        clamp(rl + rng.range(-0.1, 0.13)),
        phi + rng.range(-0.3, 0.3) * (0.35 / Math.max(rl, 0.25)),
        THREE.MathUtils.clamp(sl + rng.range(-0.14, 0.16), 0.12, 0.8),
      )
      const bm = end.clone().lerp(target, 0.5).addScaledVector(F.normal, rng.range(-0.02, 0.02))
      ductGeos.push(taperedTube([end, bm, target], 0.0055, 0.0032, 12, 5))
      for (let t = 0; t < 2; t++) {
        const twig = target.clone().add(new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(0.055))
        ductGeos.push(taperedTube([target, target.clone().lerp(twig, 0.5), twig], 0.003, 0.0018, 6, 4))
        cluster(twig, 7)
        if (i === 5 && b === 0 && t === 0) lobeAnchor = twig
      }
    }
  }

  // canaux
  const ductMat = new THREE.MeshPhysicalMaterial({
    color: '#D9C8FF',
    emissive: new THREE.Color('#5b3fd0'),
    emissiveIntensity: 0.35,
    roughness: 0.3,
    clearcoat: 0.6,
  })
  const ductMesh = new THREE.Mesh(merge(ductGeos), ductMat)
  ductMesh.name = 'L5_Canaux_Arbre'
  ducts.add(ductMesh)

  // lobules (instanciés)
  const lobMat = new THREE.MeshPhysicalMaterial({
    color: '#FF7EB0',
    emissive: new THREE.Color('#7d1846'),
    emissiveIntensity: 0.45,
    roughness: 0.35,
    sheen: 0.6,
    sheenColor: new THREE.Color('#ffc2da'),
  })
  const lob = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lobMat, lobulePos.length)
  lob.name = 'L4_Lobules'
  const m = new THREE.Matrix4()
  lobulePos.forEach((p, i) => {
    const s = rng.range(0.013, 0.022)
    m.makeScale(s, s, s).setPosition(p)
    lob.setMatrixAt(i, m)
  })
  lob.computeBoundingSphere()
  lobes.add(lob)

  return [
    { id: 'L4', group: lobes, anchor: makeAnchor(lobes, lobeAnchor) },
    { id: 'L5', group: ducts, anchor: makeAnchor(ducts, ductAnchor) },
  ]
}

/* ================================================================== */
/* L6 — Ganglions et vaisseaux lymphatiques                            */
/* ================================================================== */
function buildLymphLayer(rng: Rng): BuiltLayer {
  const group = layerGroup('L6_Lymphe')
  const nodeGeos: THREE.BufferGeometry[] = []
  const vesselGeos: THREE.BufferGeometry[] = []
  const nodes: THREE.Vector3[] = []

  // ganglions axillaires (niveaux I à III, du bas-latéral vers le haut-médial)
  for (let i = 0; i < 15; i++) {
    const t = i / 14
    const x = THREE.MathUtils.lerp(1.5, 1.05, t) + rng.range(-0.09, 0.09)
    const y = THREE.MathUtils.lerp(1.3, 2.15, t) + rng.range(-0.08, 0.08)
    nodes.push(frontPoint(x, y, rng.range(0.72, 0.84)))
  }
  // chaîne mammaire interne, derrière les cartilages costaux
  const internal: THREE.Vector3[] = []
  for (const y of [0.55, 1.0, 1.45, 1.9]) {
    internal.push(new THREE.Vector3(0.3, y, ribAB(y).b * 0.86))
  }

  for (const p of [...nodes, ...internal]) {
    const g = new THREE.SphereGeometry(1, 14, 10)
    const r = internal.includes(p) ? 0.022 : rng.range(0.032, 0.055)
    g.scale(r * 1.45, r, r * 0.9)
    g.rotateZ(rng.range(0, Math.PI))
    g.translate(p.x, p.y, p.z)
    nodeGeos.push(g)
  }

  // plexus sous-aréolaire (anneau)
  const ring: THREE.Vector3[] = []
  for (let k = 0; k <= 24; k++) ring.push(P(0.21, (k / 24) * Math.PI * 2, 0.86))
  vesselGeos.push(tube(ring, 0.004, 64, 4))

  // collecteurs vers l'aisselle (la majorité du drainage)
  for (let i = 0; i < 9; i++) {
    const phi = rng.range(-0.9, 1.6)
    const start = P(R * rng.range(0.2, 0.75), phi, rng.range(0.6, 0.85))
    const exit = P(R * 1.05, rng.range(0.4, 0.9), 0.5)
    const target = nodes[Math.floor(rng.range(0, 5))]
    vesselGeos.push(tube([start, start.clone().lerp(exit, 0.6), exit, target], 0.0042, 36, 4))
  }
  // vers la chaîne mammaire interne (quadrants internes)
  for (let i = 0; i < 3; i++) {
    const start = P(R * rng.range(0.3, 0.7), Math.PI + rng.range(-0.5, 0.5), 0.55)
    const target = internal[i + 1]
    vesselGeos.push(tube([start, P(R * 1.02, Math.PI, 0.3), target], 0.004, 30, 4))
  }
  // chaînage des ganglions axillaires vers la veine sous-clavière
  vesselGeos.push(tube([...nodes.filter((_, i) => i % 2 === 0), new THREE.Vector3(0.95, 2.36, 0.4)], 0.005, 60, 4))

  const nodeMat = new THREE.MeshPhysicalMaterial({
    color: '#3DFFA8',
    emissive: new THREE.Color('#1fd184'),
    emissiveIntensity: 0.75,
    roughness: 0.35,
    clearcoat: 0.4,
  })
  const vesselMat = new THREE.MeshStandardMaterial({
    color: '#3DFFA8',
    emissive: new THREE.Color('#1fd184'),
    emissiveIntensity: 0.5,
    roughness: 0.5,
  })
  const nodesMesh = new THREE.Mesh(merge(nodeGeos), nodeMat)
  nodesMesh.name = 'L6_Ganglions_Axillaires'
  const vesselsMesh = new THREE.Mesh(merge(vesselGeos), vesselMat)
  vesselsMesh.name = 'L6_Vaisseaux_Lymphatiques'
  group.add(nodesMesh, vesselsMesh)
  return { id: 'L6', group, anchor: makeAnchor(group, nodes[6]) }
}

/* ================================================================== */
/* L7 — Artères et veines                                              */
/* ================================================================== */
function buildBloodLayer(rng: Rng): BuiltLayer {
  const group = layerGroup('L7_Vaisseaux')
  const arteries: THREE.BufferGeometry[] = []
  const veins: THREE.BufferGeometry[] = []

  /** Arbre intra-mammaire depuis un point d'entrée (r, φ) vers l'aréole */
  const tree = (entry: THREE.Vector3, phi: number, out: THREE.BufferGeometry[], radius: number, sBias: number) => {
    const inner = P(R * 0.55, phi + rng.range(-0.15, 0.15), 0.5 + sBias)
    const areola = P(rng.range(0.17, 0.24), phi + rng.range(-0.3, 0.3), 0.82 + sBias * 0.5)
    out.push(taperedTube([entry, inner, areola], radius, radius * 0.45, 32, 6))
    for (let b = 0; b < 2; b++) {
      const tip = P(R * rng.range(0.35, 0.8), phi + rng.range(-0.6, 0.6), rng.range(0.35, 0.8) + sBias)
      out.push(taperedTube([inner, inner.clone().lerp(tip, 0.5), tip], radius * 0.6, radius * 0.25, 14, 5))
    }
  }

  // artère thoracique latérale : tronc vertical sur la paroi latérale
  const lat = [2.05, 1.7, 1.35, 1.0, 0.65].map((y) => frontPoint(1.5 - (2.05 - y) * 0.05, y, 0.86))
  arteries.push(taperedTube(lat, 0.012, 0.007, 40, 6))
  // artère thoracique interne : derrière le sternum
  const int = [2.2, 1.6, 1.0, 0.4].map((y) => new THREE.Vector3(0.26, y, ribAB(y).b * 0.84))
  arteries.push(taperedTube(int, 0.012, 0.009, 40, 6))

  // branches perforantes et arbres intra-mammaires
  for (const [k, phi] of [
    [1, 0.35],
    [2, -0.05],
    [3, -0.4],
  ] as const) {
    const entry = P(R * 0.98, phi, 0.4)
    arteries.push(tube([lat[k], lat[k].clone().lerp(entry, 0.5), entry], 0.007, 16, 5))
    tree(entry, phi, arteries, 0.0065, 0)
  }
  for (const [y, phi] of [
    [1.6, Math.PI - 0.5],
    [1.2, Math.PI - 0.1],
    [0.8, Math.PI + 0.35],
  ] as const) {
    const from = new THREE.Vector3(0.26, y, ribAB(y).b * 0.84)
    const entry = P(R * 0.98, phi, 0.35)
    arteries.push(tube([from, from.clone().lerp(entry, 0.5).add(new THREE.Vector3(0, 0, 0.08)), entry], 0.0075, 16, 5))
    tree(entry, phi, arteries, 0.007, 0)
  }

  // veines superficielles : réseau sous-cutané qui rayonne de l'aréole
  for (let i = 0; i < 7; i++) {
    const phi = (i / 7) * Math.PI * 2 + rng.range(-0.2, 0.2)
    const pts = [0.22, 0.4, 0.6, 0.85, 1.05].map((f, j) => P(R * f, phi + Math.sin(j * 1.7 + i) * 0.12, 0.93 - j * 0.03))
    veins.push(taperedTube(pts, 0.004, 0.008, 30, 5))
  }
  // veines profondes satellites des troncs artériels
  const offset = (pts: THREE.Vector3[]) => pts.map((p) => p.clone().addScaledVector(F.bitangent, 0.03).add(new THREE.Vector3(0, 0, 0.01)))
  veins.push(taperedTube(offset(lat), 0.015, 0.009, 40, 6))
  veins.push(taperedTube(offset(int), 0.014, 0.011, 40, 6))
  for (const phi of [0.15, -0.25, Math.PI - 0.3, Math.PI + 0.15]) {
    tree(P(R * 0.98, phi, 0.45), phi, veins, 0.007, 0.1)
  }

  const artMat = new THREE.MeshPhysicalMaterial({
    color: '#FF3B4E',
    emissive: new THREE.Color('#6a0010'),
    emissiveIntensity: 0.6,
    roughness: 0.3,
    clearcoat: 0.7,
  })
  const veinMat = new THREE.MeshPhysicalMaterial({
    color: '#3D6BFF',
    emissive: new THREE.Color('#0b1a73'),
    emissiveIntensity: 0.6,
    roughness: 0.3,
    clearcoat: 0.7,
  })
  const art = new THREE.Mesh(merge(arteries), artMat)
  art.name = 'L7_Arteres'
  const vei = new THREE.Mesh(merge(veins), veinMat)
  vei.name = 'L7_Veines'
  group.add(art, vei)
  return { id: 'L7', group, anchor: makeAnchor(group, lat[1].clone().lerp(P(R * 0.98, 0.35, 0.4), 0.7)) }
}

/* ================================================================== */
export function buildBreastLayers(): BuiltLayer[] {
  const rng = createRng(2026)
  const [lobes, ducts] = buildGlandLayers(rng)
  return [
    buildSkinLayer(),
    buildFatLayer(rng),
    buildCooperLayer(rng),
    lobes,
    ducts,
    buildLymphLayer(rng),
    buildBloodLayer(rng),
  ]
}

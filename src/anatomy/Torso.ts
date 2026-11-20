/**
 * Torse de contexte (procédural, en attendant torso.glb)
 * ------------------------------------------------------------------
 *  - Peau holographique cyan (shader fresnel + scan)
 *  - Colonne vertébrale (contexte, non sélectionnable)
 *  - Couche L8 « paroi » : côtes, sternum, clavicules (blanc translucide)
 *    et muscle grand pectoral (rouge-rosé, fibres visibles)
 */
import * as THREE from 'three'
import { createHologramMaterial } from '../shaders/hologram'
import { gridGeometry, merge, tube } from './geometryUtils'
import { createFiberTexture } from './textures'
import { BREAST, Y_MAX, Y_MIN, frontPoint, ribAB, ribPoint, skinAB, skinPoint } from './torsoMath'

export interface TorsoParts {
  skin: THREE.Mesh
  spine: THREE.Mesh
  /** Couche L8 complète (os + muscle), insérée ensuite dans le système de couches */
  wall: THREE.Group
  bones: THREE.Mesh
  pectoral: THREE.Mesh
  materials: {
    skin: THREE.ShaderMaterial
    bone: THREE.ShaderMaterial
    spine: THREE.ShaderMaterial
    pectoral: THREE.MeshPhysicalMaterial
  }
}

/* ---------- Peau ---------- */
function buildSkin(): THREE.BufferGeometry {
  return gridGeometry(200, 170, (u, v, out) => {
    const theta = (u - 0.5) * Math.PI * 2 // u = 0.5 → face avant
    const y = Y_MIN + v * (Y_MAX - Y_MIN)
    skinPoint(theta, y, out)
  })
}

/* ---------- Côtes ---------- */
function buildRibs(): THREE.BufferGeometry[] {
  const geos: THREE.BufferGeometry[] = []
  for (const side of [1, -1] as const) {
    for (let i = 0; i < 12; i++) {
      const yBack = 2.25 - i * 0.31
      // côtes vraies (1-7) → sternum ; fausses (8-10) → rebord costal ; flottantes (11-12)
      const thetaEnd = i < 7 ? 0.16 + i * 0.015 : i < 10 ? 0.5 + (i - 7) * 0.22 : 1.75 + (i - 10) * 0.3
      const drop = 0.5 + i * 0.035
      const pts: THREE.Vector3[] = []
      const N = 14
      for (let k = 0; k <= N; k++) {
        const t = k / N
        const theta = side * (Math.PI + (thetaEnd - Math.PI) * t)
        // la côte descend vers l'avant puis remonte légèrement (cartilage)
        let y = yBack - drop * THREE.MathUtils.smoothstep(t, 0, 0.78)
        if (i < 7) y += 0.22 * THREE.MathUtils.smoothstep(t, 0.78, 1)
        const k3 = THREE.MathUtils.lerp(0.78, 0.97, Math.sin(t * Math.PI * 0.5))
        pts.push(ribPoint(theta, y, k3))
      }
      const r = i === 0 ? 0.03 : 0.036 - i * 0.0012
      geos.push(tube(pts, r, 48, 6))
    }
  }
  return geos
}

/* ---------- Sternum ---------- */
function buildSternum(): THREE.BufferGeometry {
  const g = new THREE.CapsuleGeometry(0.1, 1.7, 6, 12)
  g.scale(1, 1, 0.32)
  g.translate(0, 1.32, 0)
  // plaquer sur la face avant de la cage, en suivant sa courbure
  const pos = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const { b } = ribAB(y)
    // élargissement du manubrium en haut
    const widen = 1 + 0.5 * THREE.MathUtils.smoothstep(y, 1.9, 2.25)
    pos.setX(i, pos.getX(i) * widen)
    pos.setZ(i, pos.getZ(i) + b * 0.99)
  }
  g.computeVertexNormals()
  return g
}

/* ---------- Clavicules ---------- */
function buildClavicles(): THREE.BufferGeometry[] {
  return ([1, -1] as const).map((s) =>
    tube(
      [
        new THREE.Vector3(s * 0.14, 2.3, ribAB(2.3).b + 0.04),
        new THREE.Vector3(s * 0.6, 2.42, 0.6),
        new THREE.Vector3(s * 1.1, 2.5, 0.36),
        new THREE.Vector3(s * 1.42, 2.55, 0.08),
      ],
      0.042,
      40,
      8,
    ),
  )
}

/* ---------- Colonne ---------- */
function buildSpine(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = []
  for (let y = Y_MIN + 0.1; y < Y_MAX + 0.1; y += 0.22) {
    const zBack = -skinAB(y).b * 0.88 * 0.62
    const body = new THREE.CylinderGeometry(0.13, 0.13, 0.15, 14)
    body.translate(0, y, zBack + 0.08)
    const process = new THREE.BoxGeometry(0.04, 0.08, 0.2)
    process.translate(0, y - 0.02, zBack - 0.13)
    geos.push(body.toNonIndexed(), process.toNonIndexed())
  }
  return merge(geos)
}

/* ---------- Grand pectoral ---------- */
function buildPectoral(side: 1 | -1): THREE.BufferGeometry {
  // ligne d'origine : moitié médiale de la clavicule → bord du sternum → côtes 5-6
  const origin = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.85, 2.36, 0),
    new THREE.Vector3(side * 0.4, 2.32, 0),
    new THREE.Vector3(side * 0.16, 2.1, 0),
    new THREE.Vector3(side * 0.15, 1.2, 0),
    new THREE.Vector3(side * 0.22, 0.35, 0),
    new THREE.Vector3(side * 0.55, 0.05, 0),
  ])
  const insertion = new THREE.Vector3(side * 1.58, 1.84, 0)
  const o = new THREE.Vector3()
  return gridGeometry(48, 40, (u, v, out) => {
    // u : le long des fibres (origine → humérus), v : le long de la ligne d'origine
    origin.getPointAt(v, o)
    const ins = insertion.clone().add(new THREE.Vector3(0, (v - 0.5) * -0.22, 0))
    const ease = u * u * (3 - 2 * u)
    const x = THREE.MathUtils.lerp(o.x, ins.x, u)
    const y = THREE.MathUtils.lerp(o.y, ins.y, ease * 0.6 + u * 0.4)
    // le muscle est plus épais au centre ; on reste sous le plan rétro-mammaire
    const k = BREAST.kIn - 0.015 - 0.02 * Math.sin(u * Math.PI)
    frontPoint(x, y, k, out)
  })
}

export function buildTorso(): TorsoParts {
  const skinMat = createHologramMaterial({ color: '#00E5FF', opacity: 0.9, fresnelPower: 2.0, base: 0.03, grid: 0.35 })
  const boneMat = createHologramMaterial({ color: '#DDEFFF', opacity: 0.42, fresnelPower: 1.6, base: 0.05, grid: 0.03 })

  boneMat.userData.alwaysRevealed = true
  const skin = new THREE.Mesh(buildSkin(), skinMat)
  skin.name = 'Torse_Peau_Holo'
  skin.renderOrder = 10

  // matériau distinct : la colonne n'appartient pas à la couche L8
  const spineMat = createHologramMaterial({ color: '#DDEFFF', opacity: 0.25, fresnelPower: 1.6, base: 0.04, grid: 0.03 })
  const spine = new THREE.Mesh(buildSpine(), spineMat)
  spine.name = 'Colonne'

  const bones = new THREE.Mesh(
    merge([...buildRibs(), buildSternum().toNonIndexed(), ...buildClavicles()].map((g) => (g.index ? g.toNonIndexed() : g))),
    boneMat,
  )
  bones.name = 'L8_Cage'

  const fibers = createFiberTexture()
  const pectoralMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: fibers,
    bumpMap: fibers,
    bumpScale: 2.5,
    roughness: 0.48,
    sheen: 0.25,
    sheenColor: new THREE.Color('#ff7d93'),
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
    emissive: new THREE.Color('#3a0710'),
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const pectoral = new THREE.Mesh(merge([buildPectoral(1), buildPectoral(-1)]), pectoralMat)
  pectoral.name = 'L8_Pectoral'

  const wall = new THREE.Group()
  wall.name = 'L8_Paroi'
  wall.add(bones, pectoral)

  return { skin, spine, wall, bones, pectoral, materials: { skin: skinMat, bone: boneMat, spine: spineMat, pectoral: pectoralMat } }
}

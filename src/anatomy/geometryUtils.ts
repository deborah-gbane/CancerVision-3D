import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Grille paramétrique (u, v) ∈ [0,1]² → surface. Les UV suivent (u, v).
 * Plus souple que ParametricGeometry : la fonction écrit dans un vecteur réutilisé.
 */
export function gridGeometry(
  nu: number,
  nv: number,
  fn: (u: number, v: number, out: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3)
  const uv = new Float32Array((nu + 1) * (nv + 1) * 2)
  const p = new THREE.Vector3()
  let i = 0
  for (let j = 0; j <= nv; j++) {
    for (let k = 0; k <= nu; k++) {
      const u = k / nu
      const v = j / nv
      fn(u, v, p)
      pos.set([p.x, p.y, p.z], i * 3)
      uv.set([u, v], i * 2)
      i++
    }
  }
  const index: number[] = []
  for (let j = 0; j < nv; j++) {
    for (let k = 0; k < nu; k++) {
      const a = j * (nu + 1) + k
      const b = a + nu + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Tube le long d'une courbe Catmull-Rom passant par `points`. */
export function tube(points: THREE.Vector3[], radius: number, tubular = 24, radial = 6): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  return new THREE.TubeGeometry(curve, tubular, radius, radial, false)
}

/** Tube à rayon dégressif (canaux, vaisseaux) : du rayon r0 au rayon r1. */
export function taperedTube(points: THREE.Vector3[], r0: number, r1: number, tubular = 24, radial = 6): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  const g = new THREE.TubeGeometry(curve, tubular, 1, radial, false)
  // On recalcule chaque anneau autour de son point de courbe avec le bon rayon.
  const pos = g.attributes.position as THREE.BufferAttribute
  const c = new THREE.Vector3()
  const p = new THREE.Vector3()
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular
    curve.getPointAt(t, c)
    const r = THREE.MathUtils.lerp(r0, r1, t)
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j
      p.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c)
      pos.setXYZ(idx, p.x, p.y, p.z)
    }
  }
  return g
}

export function merge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(geos, false)
  geos.forEach((g) => g.dispose())
  if (!merged) throw new Error('Fusion de géométries impossible (attributs incompatibles)')
  return merged
}

/**
 * Géométrie de référence du torse
 * ------------------------------------------------------------------
 * Tant que les modèles Blender (public/models/*.glb) ne sont pas livrés,
 * tout le corps est construit à partir de CES fonctions. Elles garantissent
 * que peau, côtes, muscle et couches mammaires restent parfaitement
 * emboîtés : chaque couche est une interpolation entre deux surfaces.
 *
 * Repère : Y vers le haut, +Z = face antérieure (la patiente regarde la caméra),
 * +X = côté GAUCHE de la patiente (droite de l'écran).
 * Échelle : 1 unité = 100 mm.
 */
import * as THREE from 'three'

export const MM_PER_UNIT = 100
export const Y_MIN = -3
export const Y_MAX = 3

/* ---------- Interpolation Catmull-Rom 1D sur des profils ---------- */
type Key = readonly number[] // [y, v1, v2, ...]

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
}

function sampleProfile(keys: readonly Key[], y: number, idx: number): number {
  if (y <= keys[0][0]) return keys[0][idx]
  const last = keys.length - 1
  if (y >= keys[last][0]) return keys[last][idx]
  let i = 0
  while (keys[i + 1][0] < y) i++
  const k0 = keys[Math.max(0, i - 1)]
  const k1 = keys[i]
  const k2 = keys[i + 1]
  const k3 = keys[Math.min(last, i + 2)]
  const t = (y - k1[0]) / (k2[0] - k1[0])
  return catmull(k0[idx], k1[idx], k2[idx], k3[idx], t)
}

/** Profil de la peau : [y, demi-largeur a, demi-profondeur b] */
const SKIN_PROFILE: Key[] = [
  [-3.0, 1.5, 0.98],
  [-2.2, 1.3, 0.9],
  [-1.5, 1.22, 0.86],
  [-0.6, 1.36, 0.94],
  [0.4, 1.52, 1.02],
  [1.2, 1.62, 1.04],
  [1.9, 1.78, 0.96],
  [2.4, 1.72, 0.8],
  [2.75, 1.2, 0.62],
  [3.0, 0.62, 0.5],
]

/** Profil de la cage thoracique (indépendant des épaules) */
const RIB_PROFILE: Key[] = [
  [-1.6, 1.22, 0.8],
  [-0.4, 1.36, 0.88],
  [0.6, 1.32, 0.9],
  [1.6, 1.12, 0.8],
  [2.35, 0.72, 0.56],
]

export function skinAB(y: number): { a: number; b: number } {
  return { a: sampleProfile(SKIN_PROFILE, y, 1), b: sampleProfile(SKIN_PROFILE, y, 2) }
}
export function ribAB(y: number): { a: number; b: number } {
  return { a: sampleProfile(RIB_PROFILE, y, 1), b: sampleProfile(RIB_PROFILE, y, 2) }
}

/** Le dos est un peu plus plat que la face avant (raccord continu). */
function backFactor(cos: number): number {
  return cos >= 0 ? 1 : 1 - 0.12 * Math.min(1, -cos / 0.4)
}

/** Point de la surface « sans seins », à l'échelle k (1 = peau, <1 = plus profond). */
export function basePoint(theta: number, y: number, k = 1, out = new THREE.Vector3()): THREE.Vector3 {
  const { a, b } = skinAB(y)
  const c = Math.cos(theta)
  return out.set(k * a * Math.sin(theta), y, k * b * c * backFactor(c))
}

/** Point de la cage thoracique. */
export function ribPoint(theta: number, y: number, k = 1, out = new THREE.Vector3()): THREE.Vector3 {
  const { a, b } = ribAB(y)
  const c = Math.cos(theta)
  return out.set(k * a * Math.sin(theta), y, k * b * c * backFactor(c))
}

/** Projette (x, y) sur la face avant de la surface de base. */
export function frontPoint(x: number, y: number, k = 1, out = new THREE.Vector3()): THREE.Vector3 {
  const { a } = skinAB(y)
  const theta = Math.asin(THREE.MathUtils.clamp(x / a, -0.995, 0.995))
  return basePoint(theta, y, k, out)
}

/* ------------------------------------------------------------------ */
/* Sein : repère local                                                 */
/* ------------------------------------------------------------------ */
export const BREAST = {
  x: 0.8, // |x| du centre de la base (80 mm de la ligne médiane)
  y: 0.72,
  R: 0.64, // rayon de la base (64 mm)
  H: 0.5, // projection maximale (50 mm)
  kIn: 0.92, // profondeur du plan rétro-mammaire (fascia du pectoral)
}

export interface BreastFrame {
  side: 1 | -1
  center: THREE.Vector3 // centre de la base, sur la peau « sans sein »
  normal: THREE.Vector3 // axe de projection (vers le mamelon)
  tangent: THREE.Vector3 // vers l'extérieur (latéral)
  bitangent: THREE.Vector3 // vers le haut
}

function makeFrame(side: 1 | -1): BreastFrame {
  const center = frontPoint(side * BREAST.x, BREAST.y)
  const { a, b } = skinAB(BREAST.y)
  const theta = Math.asin(center.x / a)
  // normale de l'ellipse + légère inclinaison vers le bas (ptose physiologique)
  const normal = new THREE.Vector3(Math.sin(theta) / a, -0.12, Math.cos(theta) / b).normalize()
  const xAxis = new THREE.Vector3(side, 0, 0)
  const tangent = xAxis.clone().addScaledVector(normal, -xAxis.dot(normal)).normalize()
  const bitangent = new THREE.Vector3().crossVectors(normal, tangent).multiplyScalar(side)
  return { side, center, normal, tangent, bitangent }
}

/** Sein gauche (côté +X) = sein détaillé ; sein droit = silhouette holographique seule. */
export const LEFT_BREAST = makeFrame(1)
export const RIGHT_BREAST = makeFrame(-1)

/** Profil du dôme, ρ = r / R. Dérivée nulle au bord → raccord lisse avec le torse. */
export function domeProfile(rho: number): number {
  if (rho >= 1) return 0
  return Math.pow(1 - rho * rho, 1.3)
}

const _d = new THREE.Vector3()
/** Ajoute le relief des deux seins à un point de la surface de base. */
export function addBreastRelief(p: THREE.Vector3): THREE.Vector3 {
  for (const f of [LEFT_BREAST, RIGHT_BREAST]) {
    const rho = _d.subVectors(p, f.center).length() / BREAST.R
    if (rho < 1) p.addScaledVector(f.normal, BREAST.H * domeProfile(rho))
  }
  return p
}

/** Peau complète du torse (base + seins). */
export function skinPoint(theta: number, y: number, out = new THREE.Vector3()): THREE.Vector3 {
  return addBreastRelief(basePoint(theta, y, 1, out))
}

const _q = new THREE.Vector3()
const _inner = new THREE.Vector3()
/**
 * Point à l'intérieur du sein détaillé.
 * @param u  coordonnée latérale (tangente) en unités
 * @param v  coordonnée verticale (bitangente) en unités
 * @param s  0 = plan rétro-mammaire (sur le pectoral), 1 = peau
 */
export function breastPoint(u: number, v: number, s: number, out = new THREE.Vector3(), f = LEFT_BREAST): THREE.Vector3 {
  _q.copy(f.center).addScaledVector(f.tangent, u).addScaledVector(f.bitangent, v)
  const skin = frontPoint(_q.x, _q.y, 1, out)
  addBreastRelief(skin)
  frontPoint(_q.x, _q.y, BREAST.kIn, _inner)
  return out.lerpVectors(_inner, skin, s)
}

/** Version polaire : r en unités, phi en radians (0 = latéral, π/2 = haut). */
export function breastPolar(r: number, phi: number, s: number, out = new THREE.Vector3()): THREE.Vector3 {
  return breastPoint(r * Math.cos(phi), r * Math.sin(phi), s, out)
}

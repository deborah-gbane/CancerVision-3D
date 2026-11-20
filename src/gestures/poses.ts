/**
 * Reconnaissance de postures de la main à partir des 21 points MediaPipe.
 * Règles géométriques simples, invariantes à la taille de la main
 * (tout est rapporté à la distance poignet → base du majeur).
 *
 *   0 poignet · 4 pouce · 8 index · 12 majeur · 16 annulaire · 20 auriculaire
 *   6/10/14/18 : articulations intermédiaires (PIP)
 */
export type Pose = 'open' | 'fist' | 'pinch' | 'point' | 'peace' | 'snapready' | 'none'
export type P = { x: number; y: number; z?: number }

const d = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y)
/**
 * Distance 3D (MediaPipe donne une profondeur z à la même échelle que x) :
 * indispensable quand on pointe le doigt VERS l'écran, le doigt paraît alors
 * très court sur l'image alors qu'il est bien tendu.
 */
const d3 = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0))

const TIPS = [8, 12, 16, 20]
const PIPS = [6, 10, 14, 18]

export function handSize(lm: P[]): number {
  return d(lm[0], lm[9]) || 1e-3
}

/** Un doigt est tendu si sa pointe est nettement plus loin du poignet que son articulation. */
export function fingersExtended(lm: P[]): boolean[] {
  return TIPS.map((tip, i) => d3(lm[0], lm[tip]) > d3(lm[0], lm[PIPS[i]]) * 1.12)
}

/**
 * Armement du claquement de doigts : pouce contre la pulpe du majeur,
 * majeur relevé (pas replié dans la paume comme dans un poing), index à l'écart.
 */
export function isSnapReady(lm: P[]): boolean {
  const s = handSize(lm)
  return d(lm[4], lm[12]) / s < 0.3 && d(lm[0], lm[12]) > d(lm[0], lm[9]) * 1.2 && d(lm[4], lm[8]) / s > 0.35
}

/** Après le claquement : majeur rabattu dans la paume, pouce et majeur séparés. */
export function isSnapReleased(lm: P[]): boolean {
  const s = handSize(lm)
  return d(lm[4], lm[12]) / s > 0.5 && d(lm[0], lm[12]) < d(lm[0], lm[9]) * 1.15
}

export function pinchRatio(lm: P[]): number {
  return d(lm[4], lm[8]) / handSize(lm)
}

/**
 * @param wasPinching hystérésis : on entre en pincement sous 0,30, on en sort au-dessus de 0,45
 */
export function classifyPose(lm: P[], wasPinching = false): Pose {
  const ext = fingersExtended(lm)
  const n = ext.filter(Boolean).length
  // poing : les quatre doigts repliés (vérifié avant le pincement, car le pouce
  // d'un poing fermé touche souvent l'index)
  if (isSnapReady(lm)) return 'snapready'
  if (n === 0) return 'fist'
  if (pinchRatio(lm) < (wasPinching ? 0.45 : 0.3)) return 'pinch'
  if (ext[0] && !ext[1] && !ext[2] && !ext[3]) return 'point'
  if (ext[0] && ext[1] && !ext[2] && !ext[3]) return 'peace'
  if (n >= 4) return 'open'
  return 'none'
}

/** Centre de la paume : moyenne poignet + bases des doigts (stable quand les doigts bougent). */
export function palmCenter(lm: P[]): { x: number; y: number } {
  const ids = [0, 5, 9, 13, 17]
  return { x: ids.reduce((s, i) => s + lm[i].x, 0) / 5, y: ids.reduce((s, i) => s + lm[i].y, 0) / 5 }
}

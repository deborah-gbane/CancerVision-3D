/**
 * Textures procédurales (Canvas 2D)
 * ------------------------------------------------------------------
 * Remplaçantes des textures KTX2 attendues de Blender (voir docs/BLENDER_SPEC.md).
 * Elles sont générées une fois au chargement, en ~10 ms.
 */
import * as THREE from 'three'
import { createRng } from '../utils/random'

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return [c, c.getContext('2d')!]
}

export interface SkinTone {
  id: string
  label: string
  base: string
  /** variations aléatoires de la carnation (r, g, b de base) */
  rgb: [number, number, number]
  areola: [string, string, string]
  nipple: string
  montgomery: string
}

/** Cinq carnations, de claire à très foncée : chaque sein est différent. */
export const SKIN_TONES: SkinTone[] = [
  { id: 'claire', label: 'Claire', base: '#efc7b0', rgb: [200, 140, 115], areola: ['#b5736a', '#c4867b', 'rgba(205,150,135,0.5)'], nipple: '#94544b', montgomery: 'rgba(150,85,75,0.55)' },
  { id: 'medium', label: 'Médium', base: '#d7a88f', rgb: [150, 90, 70], areola: ['#8a4a3c', '#9c5848', 'rgba(176,110,92,0.55)'], nipple: '#6e372d', montgomery: 'rgba(120,62,50,0.6)' },
  { id: 'mate', label: 'Mate', base: '#b27b5c', rgb: [120, 70, 45], areola: ['#5e3324', '#6e3d2c', 'rgba(120,70,50,0.55)'], nipple: '#4a271b', montgomery: 'rgba(80,40,28,0.6)' },
  { id: 'foncee', label: 'Foncée', base: '#7b4d35', rgb: [80, 45, 28], areola: ['#3b2017', '#46271c', 'rgba(80,46,32,0.55)'], nipple: '#2c1710', montgomery: 'rgba(50,26,18,0.65)' },
  { id: 'tres-foncee', label: 'Très foncée', base: '#4f3022', rgb: [52, 28, 18], areola: ['#24130d', '#2c1811', 'rgba(52,29,20,0.55)'], nipple: '#1a0d08', montgomery: 'rgba(28,14,9,0.7)' },
]
/** Le site s'adresse d'abord à la Côte d'Ivoire. */
export const DEFAULT_TONE = 'foncee'
/** Carnations où une rougeur se voit peu : elle paraît violacée ou plus foncée. */
export const DARK_TONES = ['foncee', 'tres-foncee']

/**
 * Peau du sein : carnation, aréole, tubercules de Montgomery, mamelon.
 * L'UV (0.5, 0.5) correspond à l'apex du sein.
 * @param areolaRatio rayon de l'aréole / demi-taille du patch
 */
export function createSkinTextures(areolaRatio: number, tone: SkinTone = SKIN_TONES.find((t) => t.id === DEFAULT_TONE)!) {
  const S = 1024
  const rng = createRng(11)
  const [c, g] = canvas(S)
  const cx = S / 2
  const ar = areolaRatio * cx

  // carnation de base + variations douces
  g.fillStyle = tone.base
  g.fillRect(0, 0, S, S)
  const [r0, g0, b0] = tone.rgb
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${r0 + rng.range(0, 60)}, ${g0 + rng.range(0, 40)}, ${b0 + rng.range(0, 30)}, 0.035)`
    g.beginPath()
    g.arc(rng.range(0, S), rng.range(0, S), rng.range(8, 50), 0, Math.PI * 2)
    g.fill()
  }

  // aréole : dégradé radial plus pigmenté
  const grad = g.createRadialGradient(cx, cx, ar * 0.15, cx, cx, ar * 1.08)
  grad.addColorStop(0, tone.areola[0])
  grad.addColorStop(0.75, tone.areola[1])
  grad.addColorStop(0.95, tone.areola[2])
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  g.fillStyle = grad
  g.beginPath()
  g.arc(cx, cx, ar * 1.08, 0, Math.PI * 2)
  g.fill()

  // tubercules de Montgomery
  for (let i = 0; i < 14; i++) {
    const a = rng.range(0, Math.PI * 2)
    const r = ar * rng.range(0.55, 0.92)
    g.fillStyle = tone.montgomery
    g.beginPath()
    g.arc(cx + Math.cos(a) * r, cx + Math.sin(a) * r, rng.range(4, 8), 0, Math.PI * 2)
    g.fill()
  }

  // mamelon
  const ng = g.createRadialGradient(cx, cx, 0, cx, cx, ar * 0.3)
  ng.addColorStop(0, tone.nipple)
  ng.addColorStop(1, 'rgba(0, 0, 0, 0)')
  g.fillStyle = ng
  g.beginPath()
  g.arc(cx, cx, ar * 0.3, 0, Math.PI * 2)
  g.fill()

  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4

  // relief (bump) : grain de peau + tubercules
  const [bc, bg] = canvas(512)
  bg.fillStyle = '#808080'
  bg.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 6000; i++) {
    const v = 110 + rng.range(0, 40)
    bg.fillStyle = `rgb(${v},${v},${v})`
    bg.fillRect(rng.range(0, 512), rng.range(0, 512), 1.5, 1.5)
  }
  const bump = new THREE.CanvasTexture(bc)

  // alpha : fondu au bord du patch pour se raccorder au torse holographique
  const [ac, ag] = canvas(256)
  const agr = ag.createRadialGradient(128, 128, 0, 128, 128, 128)
  agr.addColorStop(0, '#fff')
  agr.addColorStop(0.84, '#fff')
  agr.addColorStop(1, '#000')
  ag.fillStyle = agr
  ag.fillRect(0, 0, 256, 256)
  const alpha = new THREE.CanvasTexture(ac)

  return { map, bump, alpha }
}

/** Fibres musculaires : stries parallèles le long de l'axe U. */
export function createFiberTexture() {
  const rng = createRng(5)
  const [c, g] = canvas(512)
  g.fillStyle = '#8f2236'
  g.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 512; y += 2) {
    const l = rng.range(-30, 40)
    g.fillStyle = `rgb(${165 + l}, ${45 + l * 0.5}, ${62 + l * 0.5})`
    g.fillRect(0, y, 512, rng.range(0.8, 1.6))
  }
  // sillons entre faisceaux
  for (let y = 0; y < 512; y += rng.range(10, 20)) {
    g.fillStyle = 'rgba(40, 6, 14, 0.75)'
    g.fillRect(0, y, 512, 1.6)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1, 3)
  return tex
}

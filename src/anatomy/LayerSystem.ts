/**
 * Système de couches
 * ------------------------------------------------------------------
 * Point unique de contrôle des 8 couches : opacité, visibilité,
 * éclatement radial, plans de coupe, ordre de rendu, sélection,
 * sein droit en miroir, morphologie (taille, densité) et compression.
 * Les modes (anatomique / éclatée / cinématique) ne touchent jamais
 * les matériaux directement : ils passent par cette API.
 */
import * as THREE from 'three'
import { LAYER_BY_ID, type LayerId, type LayerInfo } from '../content/layers'
import type { BuiltLayer } from './Breast'
import { LEFT_BREAST, frontPoint } from './torsoMath'
import { applySubsurface } from '../shaders/subsurface'

interface MatEntry {
  mat: THREE.Material
  base: number
  /** matériaux toujours transparents (peau, graisse, hologramme) */
  alwaysTransparent: boolean
  /** ignore le fondu d'intro (squelette holographique, révélé par le scan lui-même) */
  alwaysRevealed: boolean
}

export interface Layer {
  id: LayerId
  info: LayerInfo
  group: THREE.Group
  anchor: THREE.Object3D
  /** curseur utilisateur 0..1 */
  opacity: number
  mats: MatEntry[]
  /** copie en miroir pour le sein droit (L1 → L7) */
  mirror: THREE.Group | null
}

export type CutMode = 'none' | 'sagittal' | 'axial'

/** Écart entre deux couches à 100 % d'éclatement (unités = 100 mm) */
const EXPLODE_STEP = 0.34

export class LayerSystem {
  readonly layers: Layer[] = []
  readonly byId = {} as Record<LayerId, Layer>
  readonly root = new THREE.Group()
  /** facteur appliqué à toutes les couches internes (fondu d'intro) */
  innerReveal = 1
  /** 0 = peau holographique seule, 1 = peau réaliste (intro cinématique) */
  skinRealism = 1

  /**
   * Écartement par couche (0..1). Objets {v} animables par GSAP : l'App
   * les anime avec un décalage de 0,08 s pour l'effet « planche qui s'ouvre ».
   */
  readonly explodeBy = {} as Record<LayerId, { v: number }>

  /** Morphologie : taille du sein (homothétie autour de la base) et densité par couche (âge). */
  size = 1
  readonly morph: Partial<Record<LayerId, number>> = {}
  private readonly sizeCenter = LEFT_BREAST.center.clone()

  /** Compression mammographique 0..1 (couches L1 → L7 aplaties de haut en bas). */
  compress = 0
  readonly compressPivot = LEFT_BREAST.center.clone().addScaledVector(LEFT_BREAST.normal, 0.2)
  private readonly ct = { scale: new THREE.Vector3(), offset: new THREE.Vector3() }

  private readonly clipPlane = new THREE.Plane()
  private cutMode: CutMode = 'none'
  private readonly extraClippable: THREE.Material[] = []

  constructor(built: BuiltLayer[], wall: THREE.Group) {
    this.root.name = 'Sein_Couches'
    const wallAnchor = new THREE.Object3D()
    frontPoint(1.05, 1.62, 0.9, wallAnchor.position)
    wall.add(wallAnchor)
    const all: BuiltLayer[] = [...built, { id: 'L8', group: wall, anchor: wallAnchor }]

    for (const b of all) {
      const info = LAYER_BY_ID[b.id]
      const layer: Layer = { id: b.id, info, group: b.group, anchor: b.anchor, opacity: 1, mats: [], mirror: null }
      const seen = new Set<THREE.Material>()
      b.group.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return
        const mesh = o as THREE.Mesh
        mesh.userData.layerId = b.id
        // couches profondes d'abord, peau en dernier (les translucides se superposent correctement)
        mesh.renderOrder = 9 - info.index
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          if (seen.has(m)) continue
          seen.add(m)
          layer.mats.push({ mat: m, base: readOpacity(m), alwaysTransparent: m.transparent, alwaysRevealed: !!m.userData.alwaysRevealed })
        }
      })
      this.byId[b.id] = layer
      this.explodeBy[b.id] = { v: 0 }
      if (b.id !== 'L8') layer.mirror = this.makeMirror(layer)
      this.layers.push(layer)
      this.root.add(b.group)
    }
    this.layers.sort((a, b) => a.info.index - b.info.index)
  }

  /**
   * Sein droit : symétrique exact du sein gauche par rapport au plan sagittal médian.
   * Géométries et matériaux partagés (opacité, coupes et survol s'appliquent aux deux),
   * sauf la peau : géométrie et matériau propres, pour que les signes cliniques
   * (fossette, rougeur…) puissent ne toucher qu'un seul sein.
   */
  private makeMirror(layer: Layer): THREE.Group {
    const m = layer.group.clone(true)
    m.name = `${layer.group.name}_Droit`
    m.scale.x = -1
    m.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || mesh.name !== 'L1_Peau_Surface') return
      mesh.geometry = mesh.geometry.clone()
      const mat = (mesh.material as THREE.MeshPhysicalMaterial).clone()
      applySubsurface(mat, '#ff5a45', 0.45)
      mesh.material = mat
      layer.mats.push({ mat, base: mat.opacity, alwaysTransparent: true, alwaysRevealed: false })
    })
    layer.group.add(m)
    return m
  }

  /** Matériaux hors couches qui doivent aussi être coupés (torse holographique). */
  addClippable(...mats: THREE.Material[]) {
    this.extraClippable.push(...mats)
  }

  get pickables(): THREE.Object3D[] {
    return this.layers.filter((l) => l.group.visible).map((l) => l.group)
  }

  setOpacity(id: LayerId, v: number) {
    this.byId[id].opacity = THREE.MathUtils.clamp(v, 0, 1)
  }

  effectiveOpacity(l: Layer): number {
    const reveal = l.id === 'L1' ? this.skinRealism : this.innerReveal
    return Math.min(1, l.opacity * reveal * (this.morph[l.id] ?? 1))
  }

  /** Applique la taille courante à un point du sein gauche (objets posés sur la peau). */
  sizePoint(p: THREE.Vector3): THREE.Vector3 {
    return p.sub(this.sizeCenter).multiplyScalar(this.size).add(this.sizeCenter)
  }

  /** Fixe immédiatement l'écartement de toutes les couches. */
  setExplode(amount: number) {
    for (const l of this.layers) this.explodeBy[l.id].v = amount
  }
  get explodeAmount(): number {
    return Math.max(...this.layers.map((l) => this.explodeBy[l.id].v))
  }

  /** Échelle et translation de compression, applicables à d'autres objets (tumeur). */
  compressTransform(out: { scale: THREE.Vector3; offset: THREE.Vector3 }) {
    const c = this.compress
    out.scale.set(1 + 0.14 * c, 1 - 0.42 * c, 1 + 0.1 * c)
    const P = this.compressPivot
    out.offset.set(P.x * (1 - out.scale.x), P.y * (1 - out.scale.y), P.z * (1 - out.scale.z))
    return out
  }

  /** Chaque couche glisse le long de l'axe du sein ; L1 part le plus loin, L8 reste en place. */
  private applyExplode() {
    const n = LEFT_BREAST.normal
    this.compressTransform(this.ct)
    for (const l of this.layers) {
      const a = this.explodeBy[l.id].v
      const order = 8 - l.info.index
      l.group.position.copy(n).multiplyScalar(order * EXPLODE_STEP * a)
      // léger éventail vers le haut pour que les couches ne se masquent pas
      l.group.position.y += order * 0.03 * a
      if (l.info.index <= 7) {
        // taille (homothétie de centre C) puis compression : p' = Pc + Sc ⊙ (C + s(p − C) − Pc)
        const s = this.size
        const C = this.sizeCenter
        l.group.scale.copy(this.ct.scale).multiplyScalar(s)
        l.group.position.add(this.ct.offset)
        l.group.position.x += this.ct.scale.x * (1 - s) * C.x
        l.group.position.y += this.ct.scale.y * (1 - s) * C.y
        l.group.position.z += this.ct.scale.z * (1 - s) * C.z
      } else l.group.scale.set(1, 1, 1)
      if (l.mirror) {
        // le sein droit est le symétrique exact (axe miroir) ; masqué pendant la mammographie du sein gauche
        l.mirror.position.set((-2 * l.group.position.x) / l.group.scale.x, 0, 0)
        l.mirror.visible = this.compress === 0
      }
    }
  }

  /** Plan de coupe. offset en unités autour du centre du sein. */
  setCut(mode: CutMode, offset = 0) {
    const c = LEFT_BREAST.center.clone().addScaledVector(LEFT_BREAST.normal, 0.25)
    if (mode === 'sagittal') this.clipPlane.set(new THREE.Vector3(-1, 0, 0), c.x + offset)
    else if (mode === 'axial') this.clipPlane.set(new THREE.Vector3(0, -1, 0), c.y + offset)

    if (mode !== this.cutMode) {
      this.cutMode = mode
      const planes = mode === 'none' ? [] : [this.clipPlane]
      const mats = [...this.layers.flatMap((l) => l.mats.map((e) => e.mat)), ...this.extraClippable]
      for (const m of mats) {
        m.clippingPlanes = planes
        m.clipShadows = true
        m.needsUpdate = true
      }
    }
  }

  /** À appeler à chaque frame (coût négligeable : ~15 matériaux). */
  update() {
    this.applyExplode()
    for (const l of this.layers) {
      const o = this.effectiveOpacity(l)
      l.group.visible = o > 0.01 || l.mats.some((e) => e.alwaysRevealed && l.opacity > 0.01)
      for (const e of l.mats) {
        const eo = e.alwaysRevealed ? l.opacity : o
        writeOpacity(e.mat, e.base * eo)
        e.mat.visible = eo > 0.01
        if (!e.alwaysTransparent) {
          const t = eo < 0.999
          if (e.mat.transparent !== t) {
            e.mat.transparent = t
            e.mat.depthWrite = !t
            e.mat.needsUpdate = true
          }
        }
      }
    }
  }
}

function readOpacity(m: THREE.Material): number {
  const u = (m as THREE.ShaderMaterial).uniforms?.uOpacity
  return u ? (u.value as number) : m.opacity
}
function writeOpacity(m: THREE.Material, v: number) {
  const u = (m as THREE.ShaderMaterial).uniforms?.uOpacity
  if (u) u.value = v
  else m.opacity = v
}

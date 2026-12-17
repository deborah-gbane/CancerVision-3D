/**
 * Cancer inflammatoire : effet sur la peau du sein détaillé (L1)
 * ------------------------------------------------------------------
 *  - rougeur diffuse en plaques (emissiveMap) couvrant plus d'un tiers du sein
 *  - « peau d'orange » : relief de petits pores creusés (bumpMap dédiée)
 *  - réseau lymphatique dermique bouché : fins vaisseaux juste sous la peau,
 *    ponctués d'amas de cellules tumorales (emboles), qui pulsent
 * Le matériau d'origine est restauré quand l'effet retombe à 0.
 */
import * as THREE from 'three'
import type { LayerSystem } from '../anatomy/LayerSystem'
import { BREAST, breastPolar } from '../anatomy/torsoMath'
import { merge, tube } from '../anatomy/geometryUtils'
import { createRng } from '../utils/random'

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D) => void, srgb = false) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

export class Inflammation {
  readonly group = new THREE.Group()
  readonly anchor = new THREE.Object3D()
  private readonly skin: THREE.MeshPhysicalMaterial
  private readonly original: { bump: THREE.Texture | null; bumpScale: number; color: THREE.Color }
  readonly orangePeel: THREE.Texture
  readonly redness: THREE.Texture
  private readonly lymphMat: THREE.MeshStandardMaterial
  private readonly emboli: THREE.MeshBasicMaterial
  /** peau foncée : la zone atteinte paraît violacée et plus sombre, pas rouge vif */
  dark = true
  private level = 0
  private signature = ''

  constructor(layers: LayerSystem) {
    this.skin = layers.byId.L1.mats[0].mat as THREE.MeshPhysicalMaterial
    this.original = { bump: this.skin.bumpMap, bumpScale: this.skin.bumpScale, color: this.skin.color.clone() }
    const rng = createRng(404)

    this.orangePeel = canvasTex(1024, (g) => {
      g.fillStyle = '#9a9a9a'
      g.fillRect(0, 0, 1024, 1024)
      for (let i = 0; i < 9000; i++) {
        const x = rng.range(0, 1024)
        const y = rng.range(0, 1024)
        const r = rng.range(2, 4.5)
        const gr = g.createRadialGradient(x, y, 0, x, y, r)
        gr.addColorStop(0, 'rgba(20,20,20,0.9)')
        gr.addColorStop(1, 'rgba(154,154,154,0)')
        g.fillStyle = gr
        g.fillRect(x - r, y - r, r * 2, r * 2)
      }
    })
    this.redness = canvasTex(
      512,
      (g) => {
        g.fillStyle = '#000'
        g.fillRect(0, 0, 512, 512)
        // plaques confluentes, plus intenses dans la moitié inférieure
        for (let i = 0; i < 26; i++) {
          const x = rng.range(110, 400)
          const y = rng.range(150, 430)
          const r = rng.range(60, 150)
          const gr = g.createRadialGradient(x, y, 0, x, y, r)
          gr.addColorStop(0, `rgba(255,70,50,${rng.range(0.35, 0.7)})`)
          gr.addColorStop(1, 'rgba(255,70,50,0)')
          g.fillStyle = gr
          g.fillRect(x - r, y - r, r * 2, r * 2)
        }
      },
      true,
    )

    // lymphatiques dermiques (juste sous la peau) avec emboles tumoraux
    const vessels: THREE.BufferGeometry[] = []
    const beads: THREE.BufferGeometry[] = []
    for (let i = 0; i < 26; i++) {
      const phi = rng.range(0, Math.PI * 2)
      const r0 = BREAST.R * rng.range(0.15, 0.5)
      const pts = [0, 1, 2, 3].map((k) => breastPolar(Math.min(BREAST.R * 1.05, r0 + k * 0.14), phi + Math.sin(k + i) * 0.25, 0.975))
      vessels.push(tube(pts, 0.0035, 20, 4))
      for (let b = 0; b < 2; b++) {
        const p = new THREE.CatmullRomCurve3(pts).getPointAt(rng.range(0.2, 0.9))
        const g = new THREE.IcosahedronGeometry(0.011, 1)
        g.translate(p.x, p.y, p.z)
        beads.push(g)
      }
    }
    this.lymphMat = new THREE.MeshStandardMaterial({ color: '#FF7A6A', emissive: new THREE.Color('#ff2e4d'), emissiveIntensity: 0.6, transparent: true, opacity: 0 })
    this.emboli = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.35, 0.45), toneMapped: false, transparent: true, opacity: 0 })
    const vMesh = new THREE.Mesh(merge(vessels), this.lymphMat)
    const bMesh = new THREE.Mesh(merge(beads), this.emboli)
    // dessinés après la peau (qui n'écrit pas la profondeur) → visibles « sous » la surface
    vMesh.renderOrder = bMesh.renderOrder = 9
    this.group.add(vMesh, bMesh)
    this.group.visible = false
    this.anchor.position.copy(breastPolar(BREAST.R * 0.45, -0.9, 1))
    this.group.add(this.anchor)
    // le réseau suit la peau quand la vue éclatée la déplace
    layers.byId.L1.group.add(this.group)
  }

  /** @param v relief + lymphatiques ; @param red rougeur (par défaut = v) */
  update(v: number, time: number, red = v) {
    if (v === 0 && red === 0 && this.level === 0) return
    this.level = Math.max(v, red)
    const skin = this.skin
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.2)
    if (v > 0.001 || red > 0.001) {
      // la texture est rouge : beaucoup de bleu pour obtenir du violet
      if (this.dark) skin.emissive.setRGB(0.3, 0.02, 4)
      else skin.emissive.set('#ff3b2f')
      skin.emissiveMap = this.redness
      skin.emissiveIntensity = red * (this.dark ? 0.3 + 0.06 * pulse : 0.55 + 0.15 * pulse) // chaleur : légère pulsation
      skin.color.copy(this.original.color).lerp(new THREE.Color(this.dark ? '#7a4a72' : '#ffb0a0'), red * 0.6)
      skin.bumpMap = v > 0.3 ? this.orangePeel : this.original.bump
      skin.bumpScale = v > 0.3 ? 1.6 * v : this.original.bumpScale
    } else {
      skin.emissiveIntensity = 0
      skin.emissiveMap = null
      skin.color.copy(this.original.color)
      skin.bumpMap = this.original.bump
      skin.bumpScale = this.original.bumpScale
    }
    // recompilation seulement si une texture apparaît / disparaît (pas à chaque frame)
    const sig = `${!!skin.emissiveMap}-${skin.bumpMap === this.orangePeel}`
    if (sig !== this.signature) {
      this.signature = sig
      skin.needsUpdate = true
    }
    this.group.visible = v > 0.001
    this.lymphMat.opacity = v * 0.85
    this.emboli.opacity = v * (0.6 + 0.4 * pulse)
  }
}

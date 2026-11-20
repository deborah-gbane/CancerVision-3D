/**
 * Scène principale : torse en mode scanner + sein détaillé
 * ------------------------------------------------------------------
 * Contenu :
 *  - environnement « studio médical » (RoomEnvironment pré-filtré PMREM ;
 *    remplaçable par un HDRI dans public/hdri/)
 *  - lumière clé chaude douce, lumière de remplissage, rim light cyan
 *  - portique : nappe laser + anneau qui suivent la ligne de scan, plateau gradué
 *  - torse holographique, colonne, couches L1 → L8
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildTorso, type TorsoParts } from '../anatomy/Torso'
import { buildBreastLayers } from '../anatomy/Breast'
import { LayerSystem } from '../anatomy/LayerSystem'
import { Y_MAX, Y_MIN } from '../anatomy/torsoMath'
import { sharedScanUniforms } from '../shaders/hologram'
import { createFloorMaterial, createScanSheetMaterial } from '../shaders/scanRig'
import { applyGLBLayers, loadOptionalGLB } from '../core/Assets'

export type Progress = (ratio: number, label: string) => Promise<void>

export class ScannerScene {
  readonly scene = new THREE.Scene()
  torso!: TorsoParts
  layers!: LayerSystem

  /** Ligne de scan : hauteur courante (monde) */
  scanY = Y_MAX + 0.3
  /** Pendant l'intro, le scan est piloté par la timeline ; ensuite il boucle. */
  scanAuto = false
  /** opacité globale du portique (nappe + anneau) */
  rigOpacity = 1
  /** opacité de la peau holographique (baisse en vue éclatée) */
  holoOpacity = 1

  private sheet!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private ring!: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
  private floor!: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>
  private scanClock = 0

  async build(renderer: THREE.WebGLRenderer, progress: Progress) {
    const scene = this.scene
    scene.background = new THREE.Color('#05070D')
    scene.fog = new THREE.FogExp2('#05070D', 0.018)

    await progress(0.08, 'Environnement d’éclairage')
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.32
    pmrem.dispose()

    const key = new THREE.DirectionalLight('#fff1e6', 2.1)
    key.position.set(6, 5, 3.5)
    const fill = new THREE.DirectionalLight('#b9d4ff', 0.45)
    fill.position.set(-5, 1, 3)
    const rim = new THREE.DirectionalLight('#00E5FF', 2.2)
    rim.position.set(-2, 3, -6)
    const rim2 = new THREE.DirectionalLight('#00E5FF', 1.2)
    rim2.position.set(6, -1, -3)
    scene.add(key, fill, rim, rim2, new THREE.AmbientLight('#0b1a2a', 0.6))

    await progress(0.2, 'Torse et squelette')
    this.torso = buildTorso()

    await progress(0.42, 'Couches mammaires')
    const built = buildBreastLayers()

    await progress(0.6, 'Modèles Blender (optionnels)')
    const gltf = await loadOptionalGLB(renderer, `${import.meta.env.BASE_URL}models/breast.glb`)
    if (gltf) {
      const groups = Object.fromEntries([...built.map((b) => [b.group.name, b.group]), ['L8_Paroi', this.torso.wall]])
      const replaced = applyGLBLayers(gltf, groups)
      console.info('[Scene] couches remplacées par le GLB :', replaced)
    }

    this.layers = new LayerSystem(built, this.torso.wall)
    this.layers.addClippable(this.torso.materials.skin, this.torso.materials.spine)

    scene.add(this.torso.skin, this.torso.spine, this.layers.root)

    await progress(0.72, 'Portique du scanner')
    this.buildRig()
  }

  private buildRig() {
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.2), createScanSheetMaterial())
    this.sheet.rotation.x = -Math.PI / 2
    this.sheet.renderOrder = 20

    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.45, 0.008, 6, 160),
      new THREE.MeshBasicMaterial({ color: '#7DF9FF', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    this.ring.rotation.x = Math.PI / 2
    this.ring.scale.set(1, 0.78, 1)

    this.floor = new THREE.Mesh(new THREE.CircleGeometry(5, 96), createFloorMaterial())
    this.floor.rotation.x = -Math.PI / 2
    this.floor.position.y = Y_MIN - 0.25

    this.scene.add(this.sheet, this.ring, this.floor)
  }

  update(time: number, dt: number, paused: boolean, reducedMotion: boolean) {
    if (!paused) {
      sharedScanUniforms.uTime.value = time
      this.sheet.material.uniforms.uTime.value = time
      this.floor.material.uniforms.uTime.value = time
    }
    if (this.scanAuto && !paused) {
      // balayage haut → bas, puis courte pause hors du corps
      this.scanClock += dt * (reducedMotion ? 0.25 : 1)
      const period = 7
      const t = (this.scanClock % period) / period
      this.scanY = THREE.MathUtils.lerp(Y_MAX + 0.3, Y_MIN - 0.3, Math.min(1, t / 0.82))
    }
    sharedScanUniforms.uScanY.value = this.scanY

    // le portique suit la ligne ; il s'éteint hors du corps
    const inside = THREE.MathUtils.smoothstep(this.scanY, Y_MIN - 0.3, Y_MIN + 0.1) * (1 - THREE.MathUtils.smoothstep(this.scanY, Y_MAX - 0.1, Y_MAX + 0.3))
    const o = this.rigOpacity * inside
    this.sheet.position.y = this.ring.position.y = this.scanY
    this.sheet.material.uniforms.uOpacity.value = o
    this.ring.material.opacity = o * 0.45
    this.sheet.visible = this.ring.visible = o > 0.005

    this.torso.materials.skin.uniforms.uOpacity.value = 0.9 * this.holoOpacity
    this.torso.materials.spine.uniforms.uOpacity.value = 0.25 * this.holoOpacity
    this.layers.update()
  }
}

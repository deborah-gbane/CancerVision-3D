/**
 * Chaîne de post-traitement
 * ------------------------------------------------------------------
 *   Render → Outline (survol) → Bloom → Profondeur de champ → Output (tone mapping, sRGB) → SMAA
 *
 * SSAO : volontairement absent de la scène holographique. Les matériaux
 * additifs n'écrivent pas de profondeur, l'occlusion ambiante y produirait
 * des halos sombres. GTAOPass sera activé avec les modèles opaques réalistes
 * (chapitres « comparaison » et « prévention »).
 */
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import type { QualityTier } from './Store'

export class PostFX {
  readonly composer: EffectComposer
  readonly outline: OutlinePass
  readonly bloom: UnrealBloomPass
  readonly bokeh: BokehPass
  private readonly smaa: SMAAPass
  private readonly renderPass: RenderPass
  private dofWanted = false
  private tier: QualityTier = 'high'
  private readonly renderer: THREE.WebGLRenderer

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.renderer = renderer
    const size = renderer.getSize(new THREE.Vector2())
    this.composer = new EffectComposer(renderer)
    this.renderPass = new RenderPass(scene, camera)
    this.composer.addPass(this.renderPass)

    this.outline = new OutlinePass(size.clone(), scene, camera)
    this.outline.visibleEdgeColor.set('#00E5FF')
    this.outline.hiddenEdgeColor.set('#0a4b5c')
    this.outline.edgeStrength = 4
    this.outline.edgeGlow = 0.6
    this.outline.edgeThickness = 1.2
    this.outline.pulsePeriod = 0
    this.composer.addPass(this.outline)

    this.bloom = new UnrealBloomPass(size.clone(), 0.6, 0.4, 0.82)
    this.composer.addPass(this.bloom)

    this.bokeh = new BokehPass(scene, camera, { focus: 6, aperture: 0.0004, maxblur: 0.0035 })
    this.bokeh.enabled = false
    this.composer.addPass(this.bokeh)

    this.composer.addPass(new OutputPass())
    this.smaa = new SMAAPass()
    this.composer.addPass(this.smaa)
  }

  /** Bascule toute la chaîne sur une autre scène (macro ↔ micro), sans recréer les passes. */
  setScene(scene: THREE.Scene) {
    this.renderPass.scene = scene
    this.outline.renderScene = scene
    this.outline.selectedObjects = []
    this.bokeh.scene = scene
  }

  setSize(w: number, h: number) {
    this.composer.setSize(w, h)
  }

  /** Profondeur de champ : seulement en mode cinématique et en qualité haute. */
  setDepthOfField(on: boolean, focusDistance: number) {
    this.dofWanted = on
    this.bokeh.enabled = on && this.tier === 'high'
    const u = this.bokeh.uniforms as Record<string, THREE.IUniform>
    u.focus.value = focusDistance
  }

  /** Facteur de bloom selon l'échelle : les scènes cellulaires, très claires, en demandent moins. */
  private sceneBloom = { strength: 1, threshold: 0.82 }
  setSceneBloom(kind: 'macro' | 'micro') {
    this.sceneBloom = kind === 'macro' ? { strength: 1, threshold: 0.82 } : { strength: 0.6, threshold: 0.95 }
    this.setQuality(this.tier)
  }

  setQuality(tier: QualityTier) {
    this.tier = tier
    this.bloom.threshold = this.sceneBloom.threshold
    this.bloom.strength = (tier === 'low' ? 0.4 : 0.6) * this.sceneBloom.strength
    this.bloom.radius = tier === 'low' ? 0.25 : 0.4
    this.smaa.enabled = tier !== 'low'
    this.bokeh.enabled = this.dofWanted && tier === 'high'
  }

  render() {
    this.composer.render()
  }

  dispose() {
    this.composer.dispose()
    this.renderer.dispose()
  }
}

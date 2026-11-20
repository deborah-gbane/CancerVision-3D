/**
 * Microscope à cellule (chapitres 2 et 3)
 * ------------------------------------------------------------------
 * On saisit une cellule de la scène (pincement, clic) : elle apparaît en
 * grand, en 3D, avec sa fiche. On la fait tourner (main ouverte, glisser),
 * on zoome (pincement, molette), on la compare à une cellule saine,
 * puis on la relâche (✌️, Échap, bouton).
 *
 * Rendu indépendant (son propre canvas WebGL, créé à la première ouverture) :
 * la cellule reste nette, quel que soit le flou ou le bloom de la scène.
 */
import * as THREE from 'three'
import { CELLS, type CellType } from '../content/cells'
import { animateCellModel, buildCellModel } from '../scenes/CellModels'
import { html } from './dom'

const STATUS: Record<string, string> = { sain: 'Cellule saine', alerte: 'Signal d’alerte', cancer: 'Cellule cancéreuse', autre: 'Tissu de soutien' }

export class CellInspector {
  readonly el: HTMLElement
  open = false
  type: CellType | null = null
  onClose: () => void = () => {}
  onOpen: (type: CellType) => void = () => {}
  private renderer: THREE.WebGLRenderer | null = null
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
  private readonly pivot = new THREE.Group()
  private readonly rot = { az: 0.6, pol: 0.25, vaz: 0, vpol: 0 }
  private dist = 5.2
  private baseDist = 3.7
  private comparing = false
  private receptors: { her2: number; er: number } | undefined
  private raf = 0
  private lastInput = 0
  private readonly canvas: HTMLCanvasElement
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(parent: HTMLElement) {
    this.el = html(`
      <section class="cell-inspector glass" role="dialog" aria-modal="false" aria-label="Microscope à cellule" hidden>
        <div class="ci-view">
          <canvas aria-hidden="true"></canvas>
          <span class="ci-scale mono">× 4 000 · cellule ≈ 10 µm</span>
          <span class="ci-legend mono" hidden><b>Saine</b><b>Examinée</b></span>
          <p class="ci-hint mono">✋ main ouverte : tourner · 🤏 pincer : zoomer · ✌️ : relâcher<br/>Souris : glisser pour tourner, molette pour zoomer</p>
        </div>
        <div class="ci-info">
          <span class="eyebrow mono">Microscope · cellule saisie</span>
          <h3 class="ci-name"></h3>
          <p class="ci-tag"></p>
          <span class="ci-status"></span>
          <p class="ci-text"></p>
          <ul class="ci-features"></ul>
          <div class="ci-actions">
            <button type="button" class="btn ci-compare">Comparer avec une cellule saine</button>
            <button type="button" class="btn primary ci-close">Relâcher la cellule</button>
          </div>
        </div>
      </section>`)
    parent.append(this.el)
    this.canvas = this.el.querySelector('canvas')!
    this.el.querySelector('.ci-close')!.addEventListener('click', () => this.close())
    this.el.querySelector('.ci-compare')!.addEventListener('click', () => this.setCompare(!this.comparing))

    // souris / tactile : glisser pour tourner, molette pour zoomer
    let drag: { x: number; y: number } | null = null
    this.canvas.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY }
      this.canvas.setPointerCapture(e.pointerId)
    })
    this.canvas.addEventListener('pointermove', (e) => {
      if (!drag) return
      this.rotate(((e.clientX - drag.x) / 200) * 1, ((e.clientY - drag.y) / 200) * 1)
      drag = { x: e.clientX, y: e.clientY }
    })
    this.canvas.addEventListener('pointerup', () => (drag = null))
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.zoom(Math.exp(-e.deltaY * 0.0012))
      },
      { passive: false },
    )

    this.scene.add(new THREE.HemisphereLight('#dff1ff', '#2a0f1c', 1.4))
    const key = new THREE.DirectionalLight('#fff3ea', 2.4)
    key.position.set(3, 5, 6)
    const rim = new THREE.DirectionalLight('#00E5FF', 2)
    rim.position.set(-5, -2, -4)
    this.scene.add(key, rim, this.pivot)
  }

  /** Saisit une cellule : ouvre le microscope sur ce type. */
  show(type: CellType, receptors?: { her2: number; er: number }) {
    const info = CELLS[type]
    this.type = type
    this.receptors = receptors
    this.el.querySelector('.ci-name')!.textContent = info.name
    this.el.querySelector('.ci-tag')!.textContent = info.tag
    const st = this.el.querySelector<HTMLElement>('.ci-status')!
    st.textContent = STATUS[info.status]
    st.dataset.s = info.status
    this.el.querySelector('.ci-text')!.textContent = info.text
    this.el.querySelector('.ci-features')!.innerHTML = info.features.map((f) => `<li><i style="--c:${f.color}"></i><span><b>${f.label}</b> ${f.text}</span></li>`).join('')
    const cmp = this.el.querySelector<HTMLButtonElement>('.ci-compare')!
    cmp.hidden = !info.compare
    this.comparing = false
    this.rot.az = 0.6
    this.rot.pol = 0.25
    // cellules allongées (myoépithéliale, vaisseau) : un peu plus de recul
    this.baseDist = type === 'myo' || type === 'vessel' || type === 'daughter' ? 5.8 : 4.6
    this.dist = this.baseDist
    this.build()
    this.el.hidden = false
    requestAnimationFrame(() => this.el.classList.add('on'))
    if (!this.open) {
      this.open = true
      this.loop()
    }
    this.onOpen(type)
  }

  close() {
    if (!this.open) return
    this.open = false
    cancelAnimationFrame(this.raf)
    this.el.classList.remove('on')
    setTimeout(() => {
      if (!this.open) this.el.hidden = true
    }, 250)
    this.onClose()
  }

  /** Rotation (radians) : main ouverte qui bouge, ou glisser de la souris. */
  rotate(dAz: number, dPol: number) {
    this.rot.vaz = dAz
    this.rot.vpol = dPol
    this.rot.az += dAz
    this.rot.pol = THREE.MathUtils.clamp(this.rot.pol + dPol, -1.3, 1.3)
    this.lastInput = performance.now()
  }

  zoom(f: number) {
    this.dist = THREE.MathUtils.clamp(this.dist / f, 2.4, 10)
    this.lastInput = performance.now()
  }

  private setCompare(on: boolean) {
    this.comparing = on
    this.el.querySelector('.ci-compare')!.textContent = on ? 'Voir la cellule seule' : 'Comparer avec une cellule saine'
    this.el.querySelector<HTMLElement>('.ci-legend')!.hidden = !on
    this.build()
  }

  private build() {
    for (const c of [...this.pivot.children]) {
      this.pivot.remove(c)
      c.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose()
      })
    }
    if (!this.type) return
    const main = buildCellModel(this.type, this.receptors)
    if (this.comparing) {
      const healthy = buildCellModel(this.type === 'lobular' ? 'acinar' : 'normal')
      healthy.position.x = -1.3
      healthy.scale.setScalar(0.8)
      main.position.x = 1.3
      main.scale.setScalar(0.9)
      this.pivot.add(healthy, main)
      this.dist = 8.4
    } else {
      this.pivot.add(main)
      this.dist = this.baseDist
    }
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true })
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping
      this.renderer.outputColorSpace = THREE.SRGBColorSpace
    }
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    if (!w || !h) return
    if (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false)
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
    }
    const t = performance.now() / 1000
    // inertie après un geste, puis rotation lente automatique quand on ne touche plus
    const idle = performance.now() - this.lastInput > 1500
    if (idle) {
      this.rot.vaz *= 0.92
      this.rot.vpol *= 0.92
      this.rot.az += this.rot.vaz * 0.15 + (this.reduced ? 0 : 0.004)
      this.rot.pol = THREE.MathUtils.clamp(this.rot.pol + this.rot.vpol * 0.15, -1.3, 1.3)
    }
    // chaque cellule tourne sur elle-même (en comparaison, elles restent côte à côte)
    for (const c of this.pivot.children) c.rotation.set(this.rot.pol, this.rot.az, 0)
    this.camera.position.set(0, 0, this.dist)
    this.camera.lookAt(0, 0, 0)
    if (!this.reduced) animateCellModel(this.pivot, t)
    this.renderer.render(this.scene, this.camera)
  }
}

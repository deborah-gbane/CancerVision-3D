/**
 * HUD scanner (DOM, police JetBrains Mono)
 *  - haut droite : identifiant patient fictif, horodatage, séquence, mode, étape, fps
 *  - gauche : règle verticale graduée + curseur de la ligne de scan (Y en mm)
 *  - bas gauche : trièdre X/Y/Z, barre d'échelle, coordonnées du pointeur
 *  - cadre : coins de visée
 */
import * as THREE from 'three'
import { MM_PER_UNIT } from '../anatomy/torsoMath'
import type { AppState } from '../core/Store'
import { $, fmt, html } from './dom'
import { SECTIONS } from '../content/sections'

const NICE_MM = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500]
const fmtLen = (mm: number) => (mm < 1 ? `${Math.round(mm * 1000)} µm` : `${mm} mm`)

export class HUD {
  readonly el: HTMLElement
  private readonly clock: HTMLElement
  private readonly mode: HTMLElement
  private readonly step: HTMLElement
  private readonly perf: HTMLElement
  private readonly scanMark: HTMLElement
  private readonly scanText: HTMLElement
  private readonly coords: HTMLElement
  private readonly scaleBar: HTMLElement
  private readonly scaleText: HTMLElement
  private readonly axes: SVGElement
  private lastClock = 0
  private mmPerUnit = MM_PER_UNIT
  private scanOn = true
  private readonly v = new THREE.Vector3()

  constructor(parent: HTMLElement) {
    this.el = html(`
      <div class="hud" aria-hidden="true">
        <div class="hud-frame"><i></i><i></i><i></i><i></i></div>

        <div class="hud-tr mono">
          <div class="hud-row"><span>ID</span><b>CV3D-ANON-0427</b></div>
          <div class="hud-row"><span>SUJET</span><b>F · 45 ans · fictif</b></div>
          <div class="hud-row"><span>DATE</span><b data-clock>—</b></div>
          <div class="hud-row"><span>SÉQ.</span><b>CT-HOLO · 1,0 mm · 120 kV</b></div>
          <div class="hud-sep"></div>
          <div class="hud-row"><span>MODE</span><b data-mode>—</b></div>
          <div class="hud-row"><span>CHAP.</span><b data-step>01/08</b></div>
          <div class="hud-row"><span>RENDU</span><b data-perf>— fps</b></div>
        </div>

        <div class="hud-ruler">
          <div class="hud-scan" data-scan><span class="mono" data-scan-text>Y +000.0</span></div>
        </div>

        <div class="hud-bl mono">
          <svg class="hud-axes" viewBox="-30 -30 60 60" data-axes>
            <line data-ax="x" stroke="#FF2E4D"/><line data-ax="y" stroke="#3DFFA8"/><line data-ax="z" stroke="#00E5FF"/>
            <text data-lb="x" fill="#FF2E4D">X</text><text data-lb="y" fill="#3DFFA8">Y</text><text data-lb="z" fill="#00E5FF">Z</text>
          </svg>
          <div class="hud-bl-text">
            <div class="hud-scale"><span data-scale-bar></span><b data-scale-text>100 mm</b></div>
            <div class="hud-coords" data-coords>X —  Y —  Z —</div>
          </div>
        </div>
      </div>`)
    this.clock = $(this.el, '[data-clock]')
    this.mode = $(this.el, '[data-mode]')
    this.step = $(this.el, '[data-step]')
    this.perf = $(this.el, '[data-perf]')
    this.scanMark = $(this.el, '[data-scan]')
    this.scanText = $(this.el, '[data-scan-text]')
    this.coords = $(this.el, '[data-coords]')
    this.scaleBar = $(this.el, '[data-scale-bar]')
    this.scaleText = $(this.el, '[data-scale-text]')
    this.axes = this.el.querySelector('[data-axes]')!
    parent.append(this.el)
  }

  setState(s: Readonly<AppState>) {
    const m = [s.modes.cinematic && 'CIN', s.modes.anatomic && 'ANA', s.modes.exploded && 'ÉCL'].filter(Boolean)
    this.mode.textContent = m.length ? m.join(' + ') : 'LIBRE'
    this.step.textContent = `${String(s.section).padStart(2, '0')}/${String(SECTIONS.length).padStart(2, '0')}`
    const tier = { high: 'HAUTE', medium: 'MOY.', low: 'BASSE' }[s.quality]
    this.perf.textContent = `${Math.round(s.fps)} fps · ${tier}`
  }

  /** Échelle de la scène active (mm par unité) ; le curseur de scan n'existe qu'à l'échelle anatomique. */
  setOptics(mmPerUnit: number, scan: boolean) {
    this.mmPerUnit = mmPerUnit
    this.scanOn = scan
  }

  setPointer(p: THREE.Vector3 | null) {
    this.coords.textContent = p
      ? `X ${fmt(p.x * MM_PER_UNIT)}  Y ${fmt(p.y * MM_PER_UNIT)}  Z ${fmt(p.z * MM_PER_UNIT)} mm`
      : 'X —  Y —  Z —'
  }

  update(camera: THREE.PerspectiveCamera, focusDistance: number, scanY: number, viewportH: number) {
    // horloge (1 Hz)
    const now = performance.now()
    if (now - this.lastClock > 1000) {
      this.lastClock = now
      const d = new Date()
      this.clock.textContent = `${d.toLocaleDateString('fr-FR')} ${d.toLocaleTimeString('fr-FR')}`
    }

    // curseur de scan projeté à l'écran
    this.v.set(0, scanY, 0).project(camera)
    const y = (1 - (this.v.y * 0.5 + 0.5)) * viewportH
    const visible = this.scanOn && this.v.z < 1 && y > 0 && y < viewportH
    this.scanMark.style.transform = `translateY(${y.toFixed(1)}px)`
    this.scanMark.style.opacity = visible ? '1' : '0'
    this.scanText.textContent = `Y ${fmt(scanY * MM_PER_UNIT)}`

    // échelle : pixels par unité à la distance de mise au point
    const pxPerUnit = viewportH / (2 * focusDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
    const pxPerMm = pxPerUnit / this.mmPerUnit
    const mm = NICE_MM.find((n) => n * pxPerMm >= 60) ?? 500
    this.scaleBar.style.width = `${Math.min(160, mm * pxPerMm).toFixed(0)}px`
    this.scaleText.textContent = fmtLen(mm)

    // trièdre : axes monde exprimés dans le repère caméra
    const inv = camera.matrixWorldInverse
    for (const [ax, vec] of [
      ['x', [1, 0, 0]],
      ['y', [0, 1, 0]],
      ['z', [0, 0, 1]],
    ] as const) {
      this.v.set(vec[0], vec[1], vec[2]).transformDirection(inv)
      const x = this.v.x * 20
      const yy = -this.v.y * 20
      const line = this.axes.querySelector(`[data-ax="${ax}"]`)!
      line.setAttribute('x1', '0')
      line.setAttribute('y1', '0')
      line.setAttribute('x2', x.toFixed(1))
      line.setAttribute('y2', yy.toFixed(1))
      const lb = this.axes.querySelector(`[data-lb="${ax}"]`)!
      lb.setAttribute('x', (x * 1.3 - 3).toFixed(1))
      lb.setAttribute('y', (yy * 1.3 + 3).toFixed(1))
    }
  }
}

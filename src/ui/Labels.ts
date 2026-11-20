/**
 * Étiquettes 3D reliées par des lignes
 * ------------------------------------------------------------------
 *  - Mode anatomique : une étiquette près de la structure survolée.
 *  - Vue éclatée : planche d'atlas — étiquettes numérotées alignées en
 *    colonne, reliées à leur couche par une ligne coudée.
 * Rendu DOM + SVG (net à toute résolution, accessible, pas de texture).
 */
import * as THREE from 'three'
import { LAYERS, type LayerId } from '../content/layers'
import type { LayerSystem } from '../anatomy/LayerSystem'
import { html } from './dom'

const NS = 'http://www.w3.org/2000/svg'

export class Labels {
  readonly el: HTMLElement
  private readonly svg: SVGSVGElement
  private readonly items = new Map<LayerId, { tag: HTMLElement; line: SVGPolylineElement; dot: SVGCircleElement }>()
  private readonly v = new THREE.Vector3()
  private column = 0 // 0..1, fondu de la colonne d'atlas
  onSelect: (id: LayerId) => void = () => {}

  constructor(parent: HTMLElement) {
    this.el = html(`<div class="labels"><svg class="labels-svg" aria-hidden="true"></svg></div>`)
    this.svg = this.el.querySelector('svg')!
    for (const l of LAYERS) {
      const tag = html(`
        <button class="label" type="button" style="--c:${l.color}" tabindex="-1">
          <span class="label-n mono">${String(l.index).padStart(2, '0')}</span>
          <span class="label-t">${l.name}</span>
        </button>`)
      tag.addEventListener('click', () => this.onSelect(l.id))
      const line = document.createElementNS(NS, 'polyline')
      line.setAttribute('stroke', l.color)
      const dot = document.createElementNS(NS, 'circle')
      dot.setAttribute('r', '3')
      dot.setAttribute('fill', l.color)
      this.svg.append(line, dot)
      this.el.append(tag)
      this.items.set(l.id, { tag, line, dot })
    }
    parent.append(this.el)
  }

  /**
   * @param hovered structure survolée (mode anatomique)
   * @param explode 0..1 — au-delà de 0.15 la colonne d'atlas apparaît
   */
  update(camera: THREE.Camera, layers: LayerSystem, w: number, h: number, hovered: LayerId | null, anatomic: boolean, explode: number) {
    this.column += ((explode > 0.15 ? 1 : 0) - this.column) * 0.12
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`)

    // positions écran des ancres
    const pts = new Map<LayerId, { x: number; y: number; ok: boolean }>()
    let maxX = 0
    for (const l of layers.layers) {
      l.anchor.getWorldPosition(this.v).project(camera)
      const x = (this.v.x * 0.5 + 0.5) * w
      const y = (1 - (this.v.y * 0.5 + 0.5)) * h
      const ok = this.v.z < 1 && l.group.visible
      pts.set(l.id, { x, y, ok })
      if (ok) maxX = Math.max(maxX, x)
    }

    // colonne : à droite des structures, bornée par l'écran
    const colX = Math.min(Math.max(maxX + 90, w * 0.58), w - 300)
    const gap = Math.min(40, (h - 260) / 8)
    const top = h / 2 - (gap * 7) / 2

    for (const l of layers.layers) {
      const it = this.items.get(l.id)!
      const p = pts.get(l.id)!
      const isHover = anatomic && hovered === l.id
      const colAlpha = p.ok ? this.column : 0
      const hoverAlpha = isHover && p.ok ? 1 : 0
      const alpha = Math.max(colAlpha, hoverAlpha)

      let lx: number
      let ly: number
      if (colAlpha > 0.02) {
        lx = colX
        ly = top + (l.info.index - 1) * gap
      } else {
        lx = p.x + 60
        ly = p.y - 42
      }
      it.tag.style.transform = `translate(${lx.toFixed(1)}px, ${(ly - 13).toFixed(1)}px)`
      it.tag.style.opacity = alpha.toFixed(3)
      it.tag.classList.toggle('hot', isHover)
      it.tag.tabIndex = alpha > 0.5 ? 0 : -1
      it.tag.style.pointerEvents = alpha > 0.5 ? 'auto' : 'none'

      const elbowX = lx - 18
      it.line.setAttribute('points', `${p.x.toFixed(1)},${p.y.toFixed(1)} ${elbowX.toFixed(1)},${ly.toFixed(1)} ${(lx - 4).toFixed(1)},${ly.toFixed(1)}`)
      it.line.style.opacity = (alpha * 0.85).toFixed(3)
      it.dot.setAttribute('cx', p.x.toFixed(1))
      it.dot.setAttribute('cy', p.y.toFixed(1))
      it.dot.style.opacity = alpha.toFixed(3)
    }
  }
}

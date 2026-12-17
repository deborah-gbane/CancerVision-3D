/**
 * Étiquettes contextuelles des chapitres (légendes de planche).
 * Chaque étiquette est rattachée à un objet 3D, à une scène et à une liste
 * d'étapes ; elle n'apparaît que lorsque les trois correspondent.
 */
import * as THREE from 'three'
import { html } from './dom'

const NS = 'http://www.w3.org/2000/svg'

interface Tag {
  anchor: THREE.Object3D
  scene: THREE.Scene
  steps: number[]
  el: HTMLElement
  line: SVGPolylineElement
  side: 1 | -1
  alpha: number
  width?: number
}

export class Tags {
  readonly el: HTMLElement
  private readonly svg: SVGSVGElement
  private readonly tags: Tag[] = []
  private readonly v = new THREE.Vector3()

  constructor(parent: HTMLElement) {
    this.el = html(`<div class="tags"><svg class="labels-svg" aria-hidden="true"></svg></div>`)
    this.svg = this.el.querySelector('svg')!
    parent.append(this.el)
  }

  add(scene: THREE.Scene, anchor: THREE.Object3D | THREE.Vector3, text: string, steps: number[], color = '#7DF9FF', side: 1 | -1 = 1) {
    let obj: THREE.Object3D
    if (anchor instanceof THREE.Vector3) {
      obj = new THREE.Object3D()
      obj.position.copy(anchor)
      scene.add(obj)
    } else obj = anchor
    const el = html(`<div class="tag" style="--c:${color}"><span>${text}</span></div>`)
    const line = document.createElementNS(NS, 'polyline')
    line.setAttribute('stroke', color)
    this.svg.append(line)
    this.el.append(el)
    this.tags.push({ anchor: obj, scene, steps, el, line, side, alpha: 0 })
  }

  update(camera: THREE.Camera, active: THREE.Scene | null, step: number, w: number, h: number) {
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    // zones à éviter : panneaux ouverts (fiche, étape, gestes)
    const avoid = [...document.querySelectorAll<HTMLElement>('.panel-step.open, .panel-right.open, .gesture-panel.open')].map((e) => e.getBoundingClientRect())
    const placed: { t: Tag; x: number; y: number; lx: number; ly: number; side: 1 | -1; w: number }[] = []

    for (const t of this.tags) {
      const want = active === t.scene && t.steps.includes(step) && isVisible(t.anchor)
      t.anchor.getWorldPosition(this.v).project(camera)
      const ok = want && this.v.z < 1 && Math.abs(this.v.x) < 1.1 && Math.abs(this.v.y) < 1.1
      t.alpha += ((ok ? 1 : 0) - t.alpha) * 0.12
      if (t.alpha < 0.01) {
        t.el.style.opacity = '0'
        t.line.style.opacity = '0'
        continue
      }
      const x = (this.v.x * 0.5 + 0.5) * w
      const y = (1 - (this.v.y * 0.5 + 0.5)) * h
      const tw = (t.width ||= t.el.offsetWidth || 160)
      // côté préféré, sauf s'il fait sortir l'étiquette de l'écran ou passer sous un panneau
      let side = t.side
      const hits = (sd: 1 | -1) => {
        const lx = x + sd * 56
        const left = sd > 0 ? lx : lx - tw
        const right = left + tw
        if (left < 8 || right > w - 8) return true
        return avoid.some((r) => right > r.left - 6 && left < r.right + 6 && y - 34 > r.top - 20 && y - 34 < r.bottom + 20)
      }
      if (hits(side) && !hits(-side as 1 | -1)) side = -side as 1 | -1
      // petit écran : l'étiquette reste entière à l'écran, et s'efface si sa cible est sous le texte
      const left = THREE.MathUtils.clamp(side > 0 ? x + 56 : x - 56 - tw, 8, Math.max(8, w - 8 - tw))
      if (w <= 820 && avoid.some((r) => y > r.top)) {
        t.alpha = 0
        t.el.style.opacity = t.line.style.opacity = '0'
        continue
      }
      placed.push({ t, x, y, lx: side > 0 ? left : left + tw, ly: w <= 820 ? Math.max(144, y - 34) : y - 34, side, w: tw })
    }

    // anti-chevauchement : relaxation verticale des étiquettes qui se recouvrent
    placed.sort((a, b) => a.ly - b.ly)
    const H = 30
    for (let i = 1; i < placed.length; i++) {
      const p = placed[i]
      for (let j = 0; j < i; j++) {
        const q = placed[j]
        const pl = p.side > 0 ? p.lx : p.lx - p.w
        const ql = q.side > 0 ? q.lx : q.lx - q.w
        const overlapX = pl < ql + q.w && ql < pl + p.w
        if (overlapX && p.ly < q.ly + H) p.ly = q.ly + H
      }
    }

    for (const p of placed) {
      const { t, x, y, lx, ly, side } = p
      t.el.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) translate(${side > 0 ? '0' : '-100%'}, -50%)`
      t.el.style.opacity = t.alpha.toFixed(3)
      t.line.setAttribute('points', `${x.toFixed(1)},${y.toFixed(1)} ${(lx - side * 14).toFixed(1)},${ly.toFixed(1)} ${lx.toFixed(1)},${ly.toFixed(1)}`)
      t.line.style.opacity = (t.alpha * 0.8).toFixed(3)
    }
  }
}

function isVisible(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false
  return true
}

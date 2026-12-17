/**
 * Panneaux latéraux
 *  - LayerPanel (gauche, mode anatomique) : opacité par couche, coupe sagittale/axiale
 *  - InfoPanel (droite, au clic) : nom, rôle, schéma 2D, fait clé, sources
 */
import { LAYERS, LAYER_BY_ID, SOURCES, type LayerId } from '../content/layers'
import { DEFAULT_TONE, SKIN_TONES } from '../anatomy/textures'
import type { CutMode } from '../anatomy/LayerSystem'
import { SAGITTAL_SCHEMA } from './schema'
import { $, html } from './dom'
import { glossify } from './glossary'
import { narrate } from './Narrator'
import { NARRATION } from '../content/narration'

export interface LayerPanelHandlers {
  morph: (kind: 'tone' | 'size' | 'age', value: string) => void
  opacity: (id: LayerId, v: number) => void
  select: (id: LayerId) => void
  cut: (mode: CutMode) => void
  cutOffset: (v: number) => void
}

export class LayerPanel {
  readonly el: HTMLElement
  private readonly rows = new Map<LayerId, HTMLElement>()

  constructor(parent: HTMLElement, h: LayerPanelHandlers) {
    this.el = html(`
      <aside class="glass panel-left" aria-label="Couches anatomiques">
        <header class="panel-h">
          <span class="eyebrow mono">01 · Anatomie</span>
          <h2>Couches du sein</h2>
          <button class="panel-toggle mono" type="button" aria-expanded="false">Afficher</button>
        </header>
        <div class="morph">
          <span class="eyebrow mono">Morphologie</span>
          <div class="tones" role="radiogroup" aria-label="Carnation">${SKIN_TONES.map((t) => `<button type="button" role="radio" data-morph="tone" data-v="${t.id}" aria-checked="${t.id === DEFAULT_TONE}" title="${t.label}" aria-label="Carnation ${t.label.toLowerCase()}" style="--c:${t.base}"></button>`).join('')}</div>
          <div class="seg" role="radiogroup" aria-label="Taille du sein">${(['S', 'M', 'L'] as const).map((s) => `<button type="button" role="radio" data-morph="size" data-v="${s}" aria-checked="${s === 'M'}">${{ S: 'Petit', M: 'Moyen', L: 'Grand' }[s]}</button>`).join('')}</div>
          <div class="seg" role="radiogroup" aria-label="Âge">${(
            [
              ['young', '30 ans'],
              ['middle', '50 ans'],
              ['senior', '70 ans'],
            ] as const
          )
            .map(([v, l]) => `<button type="button" role="radio" data-morph="age" data-v="${v}" aria-checked="${v === 'middle'}">${l}</button>`)
            .join('')}</div>
          <p class="morph-note"></p>
        </div>
        <ol class="layer-list">
          ${LAYERS.map(
            (l) => `
            <li class="layer-row" data-id="${l.id}" style="--c:${l.color}">
              <button class="layer-name" type="button" aria-label="Afficher la fiche : ${l.name}">
                <span class="layer-n mono">${String(l.index).padStart(2, '0')}</span><i></i>${l.short}
              </button>
              <input class="range" type="range" min="0" max="100" value="100" aria-label="Opacité : ${l.name}" />
            </li>`,
          ).join('')}
        </ol>
        <div class="cut">
          <span class="eyebrow mono">Plan de coupe</span>
          <div class="seg" role="radiogroup" aria-label="Plan de coupe">
            <button type="button" role="radio" aria-checked="true" data-cut="none">Aucun</button>
            <button type="button" role="radio" aria-checked="false" data-cut="sagittal">Sagittal</button>
            <button type="button" role="radio" aria-checked="false" data-cut="axial">Axial</button>
          </div>
          <input class="range" type="range" min="-100" max="100" value="0" data-cut-offset aria-label="Position du plan de coupe" disabled />
        </div>
      </aside>`)

    for (const row of this.el.querySelectorAll<HTMLElement>('.layer-row')) {
      const id = row.dataset.id as LayerId
      this.rows.set(id, row)
      const input = $<HTMLInputElement>(row, 'input')
      input.addEventListener('input', () => {
        h.opacity(id, Number(input.value) / 100)
        row.classList.toggle('off', input.value === '0')
      })
      $(row, '.layer-name').addEventListener('click', () => h.select(id))
    }

    // petits écrans : panneau replié par défaut pour ne pas masquer le modèle
    const toggle = $(this.el, '.panel-toggle')
    toggle.addEventListener('click', () => {
      const open = this.el.classList.toggle('expanded')
      toggle.setAttribute('aria-expanded', String(open))
      toggle.textContent = open ? 'Masquer' : 'Afficher'
    })

    this.el.querySelectorAll<HTMLButtonElement>('[data-morph]').forEach((b) =>
      b.addEventListener('click', () => {
        const kind = b.dataset.morph as 'tone' | 'size' | 'age'
        this.el.querySelectorAll(`[data-morph="${kind}"]`).forEach((x) => x.setAttribute('aria-checked', String(x === b)))
        h.morph(kind, b.dataset.v!)
        if (kind === 'age') {
          const notes: Record<string, string> = {
            young: 'Sein jeune : la glande est abondante et dense. À la mammographie, elle apparaît blanche, comme une anomalie : l’image est plus difficile à lire.',
            middle: '',
            senior: 'Après la ménopause, la graisse remplace une grande partie de la glande : le sein est moins dense et la mammographie plus facile à lire.',
          }
          this.el.querySelector('.morph-note')!.textContent = notes[b.dataset.v!]
        }
      }),
    )

    const offset = $<HTMLInputElement>(this.el, '[data-cut-offset]')
    offset.addEventListener('input', () => h.cutOffset(Number(offset.value) / 100))
    this.el.querySelectorAll<HTMLButtonElement>('[data-cut]').forEach((b) =>
      b.addEventListener('click', () => {
        const mode = b.dataset.cut as CutMode
        this.el.querySelectorAll('[data-cut]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
        offset.disabled = mode === 'none'
        h.cut(mode)
      }),
    )
    parent.append(this.el)
  }

  setHighlight(id: LayerId | null) {
    this.rows.forEach((row, rid) => row.classList.toggle('hot', rid === id))
  }

  setVisible(on: boolean) {
    this.el.classList.toggle('hidden', !on)
    this.el.inert = !on
  }
}

export class InfoPanel {
  readonly el: HTMLElement
  onClose: () => void = () => {}

  constructor(parent: HTMLElement) {
    this.el = html(`
      <aside class="glass panel-right" aria-live="polite" aria-label="Fiche de la structure" inert>
        <button class="close" type="button" aria-label="Fermer la fiche">×</button>
        <div class="info-body"></div>
      </aside>`)
    $(this.el, '.close').addEventListener('click', () => this.onClose())
    parent.append(this.el)
  }

  show(id: LayerId | null) {
    if (!id) {
      this.el.classList.remove('open')
      this.el.inert = true
      return
    }
    const l = LAYER_BY_ID[id]
    $(this.el, '.info-body').innerHTML = `
      <span class="eyebrow mono" style="color:${l.color}">Structure ${String(l.index).padStart(2, '0')} / 08</span>
      <h2>${l.name}</h2>
      <p class="info-role">${glossify(l.role)}</p>
      <figure class="info-schema" data-active="${l.id}">
        ${SAGITTAL_SCHEMA}
        <figcaption class="mono">Coupe sagittale schématique</figcaption>
      </figure>
      <div class="info-fact" style="--c:${l.color}">
        <span class="eyebrow mono">À retenir</span>
        <p>${glossify(l.fact)}</p>
      </div>
      <p class="info-src">Sources : ${SOURCES.map((s) => `<a href="${s.url}" target="_blank" rel="noopener">${s.name}</a>`).join(', ')}.</p>`
    this.el.classList.add('open')
    this.el.inert = false
    narrate(NARRATION.layers[l.id])
  }
}

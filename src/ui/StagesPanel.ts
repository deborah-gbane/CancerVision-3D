/**
 * Chapitre 4 : curseur temporel « Stade 0 → IV », fiche du stade,
 * mesures en direct et carte du corps entier des sites atteints.
 */
import { STAGES, STAGE_DISCLAIMER } from '../content/stages'
import { $, html } from './dom'
import { glossify } from './glossary'
import { narrate } from './Narrator'
import { NARRATION } from '../content/narration'

export interface StagesHandlers {
  scrub: (v: number) => void
  go: (stage: number) => void
  play: () => void
  /** ouvre l'étape correspondante du chapitre 2 (échelle cellulaire) */
  microscope: (formationStep: number) => void
}

/** Stade → étape du chapitre 2 qui le montre au microscope. */
const MICRO_STEP = [5, 6, 6, 7, 8]

export interface StageReadout {
  stage: number
  diameterCm: number
  nodes: number
  sites: Record<'breast' | 'nodes' | 'bone' | 'lungs' | 'liver' | 'brain', number>
}

/** Silhouette schématique (face) + points des sites. */
const BODY_MAP = /* svg */ `
<svg class="body-map" viewBox="0 0 120 230" role="img" aria-label="Carte du corps : sites atteints">
  <g class="bm-body">
    <circle cx="60" cy="20" r="13"/>
    <path d="M47 36 h26 l4 8 c10 2 16 8 18 18 l6 44 -8 2 -8-40 -2 50 c0 6 2 12 2 20 l-4 66 h-10 l-3-62 -4 0 -3 62 h-10 l-4-66 c0-8 2-14 2-20 l-2-50 -8 40 -8-2 6-44 c2-10 8-16 18-18 z"/>
  </g>
  <g class="bm-sites">
    <circle data-site="brain" cx="60" cy="18" r="5"/>
    <ellipse data-site="lungs" cx="51" cy="62" rx="6" ry="11"/>
    <ellipse data-site="lungs" cx="69" cy="62" rx="6" ry="11"/>
    <ellipse data-site="liver" cx="53" cy="86" rx="9" ry="5"/>
    <circle data-site="nodes" cx="77" cy="56" r="3"/>
    <circle data-site="breast" cx="70" cy="68" r="4"/>
    <rect data-site="bone" x="58" y="44" width="4" height="70" rx="2"/>
    <ellipse data-site="bone" cx="60" cy="124" rx="12" ry="5"/>
    <rect data-site="bone" x="48" y="140" width="4" height="40" rx="2"/>
  </g>
</svg>`

export class StagesPanel {
  readonly panel: HTMLElement
  readonly scrubber: HTMLElement
  private readonly body: HTMLElement
  private readonly range: HTMLInputElement
  private readonly readout: HTMLElement
  private readonly map: HTMLElement
  private shown = -1

  constructor(parent: HTMLElement, h: StagesHandlers) {
    this.panel = html(`
      <aside class="glass panel-step panel-stages" aria-label="Stade du cancer" inert>
        <span class="eyebrow mono">04 · Propagation et stades</span>
        <div class="stage-top">
          <div class="step-body" aria-live="polite"></div>
          <figure class="stage-map">${BODY_MAP}<figcaption class="mono">Sites atteints</figcaption></figure>
        </div>
        <dl class="stage-readout"></dl>
        <p class="stage-disclaimer">${STAGE_DISCLAIMER}</p>
      </aside>`)
    this.scrubber = html(`
      <div class="glass stage-scrubber" inert>
        <button type="button" class="icon" data-play title="Animer de 0 à IV" aria-label="Animer la progression du stade 0 au stade IV">
          <svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg></button>
        <div class="stage-track">
          <input class="range" type="range" min="0" max="400" value="0" step="1" aria-label="Stade, de 0 à IV" />
          <div class="stage-ticks">${STAGES.map((s) => `<button type="button" data-stage="${s.index}" class="mono">${s.roman}</button>`).join('')}</div>
        </div>
      </div>`)
    this.body = $(this.panel, '.step-body')
    this.readout = $(this.panel, '.stage-readout')
    this.map = $(this.panel, '.stage-map')
    this.range = $<HTMLInputElement>(this.scrubber, 'input')
    this.range.addEventListener('input', () => h.scrub(Number(this.range.value) / 100))
    $(this.scrubber, '[data-play]').addEventListener('click', h.play)
    this.body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-micro]')
      if (b) h.microscope(Number(b.dataset.micro))
    })
    this.scrubber.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((b) => b.addEventListener('click', () => h.go(Number(b.dataset.stage))))
    parent.append(this.panel, this.scrubber)
  }

  update(r: StageReadout) {
    const idx = Math.min(4, Math.max(0, Math.round(r.stage)))
    if (idx !== this.shown) {
      this.shown = idx
      const s = STAGES[idx]
      this.body.innerHTML = `
        <div class="stage-num"><span class="mono">Stade</span><b>${s.roman}</b></div>
        <div class="mono stage-tnm">${s.tnm}</div>
        <h2>${s.title}</h2>
        <p>${glossify(s.text)}</p>
        ${s.note ? `<div class="step-note ${s.note.tone ?? 'info'}"><span class="eyebrow mono">${s.note.label}</span><p>${glossify(s.note.text)}</p></div>` : ''}
        <button type="button" class="btn stage-link" data-micro="${MICRO_STEP[idx]}">Voir au microscope →</button>`
      narrate(NARRATION.stages[idx])
      this.scrubber.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((b) => b.classList.toggle('on', Number(b.dataset.stage) === idx))
    }
    if (document.activeElement !== this.range) this.range.value = String(Math.round(r.stage * 100))
    this.range.style.setProperty('--p', String(r.stage / 4))
    const distant = (['bone', 'lungs', 'liver', 'brain'] as const).filter((k) => r.sites[k] > 0.5)
    const names = { bone: 'os', lungs: 'poumons', liver: 'foie', brain: 'cerveau' }
    this.readout.innerHTML = `
      <div><dt class="mono">Taille</dt><dd>≈ ${r.diameterCm.toFixed(1).replace('.', ',')} cm</dd></div>
      <div><dt class="mono">Ganglions</dt><dd>${r.nodes === 0 ? 'aucun' : `${r.nodes} atteint${r.nodes > 1 ? 's' : ''}`}</dd></div>
      <div><dt class="mono">À distance</dt><dd>${distant.length ? distant.map((k) => names[k]).join(', ') : 'aucun site'}</dd></div>`
    this.map.querySelectorAll<SVGElement>('[data-site]').forEach((el) => {
      const v = r.sites[el.dataset.site as keyof StageReadout['sites']]
      el.style.opacity = String(0.15 + 0.85 * v)
      el.classList.toggle('hot', v > 0.5)
    })
  }

  setVisible(on: boolean) {
    for (const el of [this.panel, this.scrubber]) {
      el.classList.toggle('open', on)
      el.inert = !on
    }
    if (on) this.shown = -1
  }
}

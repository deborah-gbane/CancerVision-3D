/**
 * Panneau d'étape (chapitre « formation ») + frise de progression 1 → 8.
 */
import { FORMATION_STEPS } from '../content/formation'
import { $, html } from './dom'
import { glossify } from './glossary'
import { narrate } from './Narrator'
import { NARRATION } from '../content/narration'

export interface StepHandlers {
  go: (step: number) => void
  replay: () => void
}

export class StepPanel {
  readonly panel: HTMLElement
  readonly rail: HTMLElement
  private readonly body: HTMLElement
  private readonly prev: HTMLButtonElement
  private readonly next: HTMLButtonElement

  constructor(parent: HTMLElement, h: StepHandlers) {
    this.panel = html(`
      <aside class="glass panel-step" aria-label="Étape du chapitre" inert>
        <span class="eyebrow mono">02 · Comment le cancer apparaît</span>
        <div class="step-body" aria-live="polite"></div>
        <div class="step-nav">
          <button type="button" class="btn" data-prev>← Précédent</button>
          <button type="button" class="icon" data-replay title="Rejouer l'étape" aria-label="Rejouer l'étape">
            <svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg></button>
          <button type="button" class="btn primary" data-next>Suivant →</button>
        </div>
      </aside>`)
    this.rail = html(`
      <nav class="step-rail" aria-label="Étapes de la formation du cancer" inert>
        <span class="step-rail-fill"></span>
        <ol>${FORMATION_STEPS.map(
          (s) => `<li><button type="button" data-step="${s.index}" aria-label="Étape ${s.index} : ${s.title}">
            <b class="mono">${s.index}</b><span>${s.short}</span></button></li>`,
        ).join('')}</ol>
      </nav>`)
    this.body = $(this.panel, '.step-body')
    this.prev = $(this.panel, '[data-prev]')
    this.next = $(this.panel, '[data-next]')
    this.prev.addEventListener('click', () => h.go(Number(this.panel.dataset.step) - 1))
    this.next.addEventListener('click', () => h.go(Number(this.panel.dataset.step) + 1))
    $(this.panel, '[data-replay]').addEventListener('click', h.replay)
    this.rail.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => b.addEventListener('click', () => h.go(Number(b.dataset.step))))
    parent.append(this.panel, this.rail)
  }

  show(step: number) {
    const s = FORMATION_STEPS[step - 1]
    this.panel.dataset.step = String(step)
    this.body.innerHTML = `
      <div class="step-num mono">Étape <b>${String(step).padStart(2, '0')}</b> / 08</div>
      <h2>${s.title}</h2>
      <p>${glossify(s.text)}</p>
      ${s.note ? `<div class="step-note ${s.note.tone ?? 'info'}"><span class="eyebrow mono">${s.note.label}</span><p>${glossify(s.note.text)}</p></div>` : ''}`
    narrate(NARRATION.formation[step])
    this.prev.disabled = step <= 1
    this.next.disabled = step >= 8
    this.rail.style.setProperty('--progress', String((step - 1) / 7))
    this.rail.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => {
      const n = Number(b.dataset.step)
      b.classList.toggle('done', n < step)
      if (n === step) b.setAttribute('aria-current', 'step')
      else b.removeAttribute('aria-current')
    })
  }

  setVisible(on: boolean) {
    for (const el of [this.panel, this.rail]) {
      el.classList.toggle('open', on)
      el.inert = !on
    }
  }
}

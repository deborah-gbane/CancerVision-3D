/**
 * Chapitre 3 : fiche du type de cancer + onglets des 5 types.
 * Pour le triple négatif, un sélecteur compare les profils de récepteurs.
 */
import { CANCER_TYPES, RECEPTOR_PROFILES, type ReceptorProfile } from '../content/types'
import { $, html } from './dom'
import { glossify } from './glossary'
import { narrate } from './Narrator'
import { NARRATION } from '../content/narration'

export interface TypesHandlers {
  go: (index: number) => void
  profile: (p: ReceptorProfile) => void
}

export class TypesPanel {
  readonly panel: HTMLElement
  readonly rail: HTMLElement
  private readonly body: HTMLElement
  private readonly prev: HTMLButtonElement
  private readonly next: HTMLButtonElement
  private profile: ReceptorProfile = 'tn'

  constructor(parent: HTMLElement, h: TypesHandlers) {
    this.panel = html(`
      <aside class="glass panel-step panel-types" aria-label="Type de cancer" inert>
        <span class="eyebrow mono">03 · Types de cancer</span>
        <div class="step-body" aria-live="polite"></div>
        <div class="step-nav">
          <button type="button" class="btn" data-prev>← Précédent</button>
          <button type="button" class="btn primary" data-next>Suivant →</button>
        </div>
      </aside>`)
    this.rail = html(`
      <nav class="type-tabs" aria-label="Types de cancer du sein" inert>
        ${CANCER_TYPES.map((t) => `<button type="button" data-type="${t.index}"><b class="mono">${t.index}</b>${t.short}</button>`).join('')}
      </nav>`)
    this.body = $(this.panel, '.step-body')
    this.prev = $(this.panel, '[data-prev]')
    this.next = $(this.panel, '[data-next]')
    this.prev.addEventListener('click', () => h.go(Number(this.panel.dataset.index) - 1))
    this.next.addEventListener('click', () => h.go(Number(this.panel.dataset.index) + 1))
    this.rail.querySelectorAll<HTMLButtonElement>('[data-type]').forEach((b) => b.addEventListener('click', () => h.go(Number(b.dataset.type))))
    this.body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-profile]')
      if (!b) return
      this.profile = b.dataset.profile as ReceptorProfile
      this.renderProfiles()
      narrate(NARRATION.profiles[this.profile])
      h.profile(this.profile)
    })
    parent.append(this.panel, this.rail)
  }

  show(index: number) {
    const t = CANCER_TYPES[index - 1]
    this.panel.dataset.index = String(index)
    this.body.innerHTML = `
      <div class="step-num mono">Type <b>${String(index).padStart(2, '0')}</b> / 05</div>
      <h2>${t.name}</h2>
      <dl class="type-facts">
        <div><dt class="mono">Naît dans</dt><dd>${t.origin}</dd></div>
        <div><dt class="mono">Fréquence</dt><dd>${t.frequency}</dd></div>
      </dl>
      <p>${glossify(t.text)}</p>
      ${t.id === 'tn' ? `<div class="profiles"><span class="eyebrow mono">Comparer les profils</span><div class="seg" role="radiogroup" aria-label="Profil de récepteurs">${RECEPTOR_PROFILES.map((p) => `<button type="button" role="radio" data-profile="${p.id}">${p.label}</button>`).join('')}</div><p class="profile-text"></p><ul class="legend mono"><li><i style="--c:#FFC857"></i>HER2 (membrane)</li><li><i style="--c:#00E5FF"></i>RE (noyau)</li><li><i style="--c:#3DFFA8"></i>RP (noyau)</li></ul></div>` : ''}
      <div class="step-note ${t.key.tone ?? 'info'}"><span class="eyebrow mono">${t.key.label}</span><p>${glossify(t.key.text)}</p></div>`
    narrate(NARRATION.types[t.id])
    if (t.id === 'tn') this.renderProfiles()
    this.prev.disabled = index <= 1
    this.next.disabled = index >= CANCER_TYPES.length
    this.rail.querySelectorAll<HTMLButtonElement>('[data-type]').forEach((b) => {
      if (Number(b.dataset.type) === index) b.setAttribute('aria-current', 'true')
      else b.removeAttribute('aria-current')
    })
  }

  private renderProfiles() {
    this.body.querySelectorAll('[data-profile]').forEach((b) => b.setAttribute('aria-checked', String((b as HTMLElement).dataset.profile === this.profile)))
    const txt = this.body.querySelector('.profile-text')
    if (txt) txt.textContent = RECEPTOR_PROFILES.find((p) => p.id === this.profile)!.text
  }

  get currentProfile() {
    return this.profile
  }

  resetProfile() {
    this.profile = 'tn'
  }

  setVisible(on: boolean) {
    for (const el of [this.panel, this.rail]) {
      el.classList.toggle('open', on)
      el.inert = !on
    }
  }
}

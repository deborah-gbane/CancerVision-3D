/** Écran de chargement : double hélice d'ADN animée + pourcentage réel des étapes. */
import { html, $ } from './dom'

export class Loader {
  readonly el: HTMLElement
  private readonly pct: HTMLElement
  private readonly label: HTMLElement
  private readonly bar: HTMLElement

  constructor(parent: HTMLElement) {
    const pairs = Array.from({ length: 14 }, (_, i) => `<span class="dna-pair" style="--i:${i}"><i></i><b></b><i></i></span>`).join('')
    this.el = html(`
      <div class="loader" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Chargement">
        <div class="dna" aria-hidden="true">${pairs}</div>
        <div class="loader-pct mono">0%</div>
        <div class="loader-bar"><span></span></div>
        <div class="loader-label mono">Initialisation</div>
      </div>`)
    this.pct = $(this.el, '.loader-pct')
    this.label = $(this.el, '.loader-label')
    this.bar = $(this.el, '.loader-bar span')
    parent.append(this.el)
  }

  set(ratio: number, label: string) {
    const p = Math.round(ratio * 100)
    this.pct.textContent = `${p}%`
    this.label.textContent = label
    this.bar.style.width = `${p}%`
    this.el.setAttribute('aria-valuenow', String(p))
  }

  async hide() {
    this.el.classList.add('done')
    await new Promise((r) => setTimeout(r, 700))
    this.el.remove()
  }
}

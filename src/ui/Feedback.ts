/** Sous-titres de narration (aria-live) et notifications brèves. */
import { html } from './dom'

export class Subtitles {
  readonly el: HTMLElement
  private timer = 0
  /** relais vers la voix off */
  onSay: (text: string) => void = () => {}


  constructor(parent: HTMLElement) {
    this.el = html(`<div class="subtitles" aria-live="polite" role="status"></div>`)
    parent.append(this.el)
  }

  /** @param speak true seulement pour les phrases écrites pour la voix (intro, visite) */
  say(text: string, hold = 5200, speak = false) {
    if (speak) this.onSay(text)
    clearTimeout(this.timer)
    this.el.classList.remove('on')
    void this.el.offsetWidth
    this.el.textContent = text
    this.el.classList.add('on')
    this.timer = window.setTimeout(() => this.el.classList.remove('on'), hold)
  }
}

export class Toast {
  private readonly el: HTMLElement
  private timer = 0

  constructor(parent: HTMLElement) {
    this.el = html(`<div class="toast mono" role="status" aria-live="polite"></div>`)
    parent.append(this.el)
  }

  show(text: string) {
    clearTimeout(this.timer)
    this.el.textContent = text
    this.el.classList.add('on')
    this.timer = window.setTimeout(() => this.el.classList.remove('on'), 2600)
  }
}

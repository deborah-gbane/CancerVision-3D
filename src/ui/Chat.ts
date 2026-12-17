/**
 * Assistante « Une question ? » — interface de discussion professionnelle
 * ------------------------------------------------------------------
 *  - IA (Claude, via /api/assistant) quand le serveur est configuré, fondée sur
 *    les extraits du site ; sinon base de réponses préparées, locale
 *  - avatar, statut, indicateur « en train d'écrire », heure, sources,
 *    écoute, copie, avis 👍 👎, thèmes, dictée vocale, nouvelle conversation
 *  - un symptôme décrit déclenche toujours le bandeau d'orientation médicale
 */
import { Assistant, type Answer } from '../chat/Assistant'
import { CHAT_SUGGESTIONS, CHAT_SYMPTOM_NOTE } from '../content/faq'
import { SECTIONS } from '../content/sections'
import { $, html } from './dom'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Mise en forme légère : paragraphes, listes à tirets, **gras**. */
function render(text: string): string {
  const blocks = esc(text).split(/\n{2,}/)
  return blocks
    .map((b) => {
      const lines = b.split('\n')
      if (lines.every((l) => /^\s*[-•]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${l.replace(/^\s*[-•]\s+/, '')}</li>`).join('')}</ul>`
      return `<p>${lines.join('<br>')}</p>`
    })
    .join('')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
}

const TOPICS: { icon: string; label: string; q: string }[] = [
  { icon: '🔬', label: 'Comprendre', q: 'Qu’est-ce que le cancer du sein ?' },
  { icon: '⚠️', label: 'Signes d’alerte', q: 'Quels sont les signes d’alerte ?' },
  { icon: '🩺', label: 'Dépistage', q: 'À quel âge faut-il se faire dépister ?' },
  { icon: '📍', label: 'Où aller en CI', q: 'Où se faire dépister en Côte d’Ivoire ?' },
  { icon: '💊', label: 'Traitements', q: 'Quels sont les traitements ?' },
  { icon: '✋', label: 'Autopalpation', q: 'Comment faire l’autopalpation ?' },
]

type Mode = 'ia' | 'local'

export class Chat {
  readonly fab: HTMLButtonElement
  readonly panel: HTMLElement
  private readonly log: HTMLElement
  private readonly input: HTMLTextAreaElement
  private readonly bot = new Assistant()
  private history: { role: 'user' | 'assistant'; content: string }[] = []
  private mode: Mode = 'local'
  private busy = false
  onChapter: (n: number) => void = () => {}
  onPalpate: () => void = () => {}
  onAnswer: (a: Answer) => void = () => {}
  onSpeak: (text: string) => void = () => {}
  onToast: (text: string) => void = () => {}

  constructor(parent: HTMLElement) {
    this.fab = html<HTMLButtonElement>(`<button type="button" class="chat-fab" aria-expanded="false" aria-controls="chat-panel"><span class="chat-avatar sm" aria-hidden="true"></span><b>Une question ?</b></button>`)
    this.panel = html(`
      <section class="chat" id="chat-panel" role="dialog" aria-label="Assistante CancerVision : questions sur le cancer du sein" inert>
        <header class="chat-head">
          <span class="chat-avatar" aria-hidden="true"></span>
          <div class="chat-id">
            <strong>Assistante CancerVision</strong>
            <span class="chat-status"><i></i><span data-mode-label>Réponses préparées · pas encore relues par un médecin</span></span>
          </div>
          <button type="button" class="chat-icon" data-new title="Nouvelle conversation" aria-label="Nouvelle conversation"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg></button>
          <button type="button" class="chat-icon" data-wide title="Agrandir" aria-label="Agrandir la fenêtre"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></button>
          <button type="button" class="chat-icon" data-close title="Fermer" aria-label="Fermer la discussion"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        </header>
        <div class="chat-log" role="log" aria-live="polite"></div>
        <div class="chat-sugg" aria-label="Suggestions"></div>
        <form class="chat-form">
          <textarea rows="1" placeholder="Posez votre question…" aria-label="Votre question" maxlength="500"></textarea>
          <button type="button" class="chat-icon" data-mic title="Dicter" aria-label="Dicter la question"><svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
          <button type="submit" class="chat-send" aria-label="Envoyer"><svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2-7z"/></svg></button>
        </form>
        <p class="chat-foot">Information éducative, ne remplace pas un avis médical. Urgence : SAMU <b>185</b>.</p>
      </section>`)
    this.log = $(this.panel, '.chat-log')
    this.input = $<HTMLTextAreaElement>(this.panel, 'textarea')

    this.fab.addEventListener('click', () => this.toggle())
    $(this.panel, '[data-close]').addEventListener('click', () => this.toggle(false))
    $(this.panel, '[data-new]').addEventListener('click', () => this.reset())
    $(this.panel, '[data-wide]').addEventListener('click', () => this.panel.classList.toggle('wide'))
    $(this.panel, '[data-mic]').addEventListener('click', () => this.dictate())
    $(this.panel, 'form').addEventListener('submit', (e) => {
      e.preventDefault()
      void this.send(this.input.value)
    })
    this.input.addEventListener('input', () => this.autosize())
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        void this.send(this.input.value)
      }
    })
    this.panel.addEventListener('click', (e) => {
      const t = e.target as HTMLElement
      const q = t.closest<HTMLElement>('[data-q]')
      if (q) void this.send(q.dataset.q!)
      const c = t.closest<HTMLElement>('[data-ch]')
      if (c) this.onChapter(Number(c.dataset.ch))
      if (t.closest('[data-palpate]')) this.onPalpate()
      const act = t.closest<HTMLElement>('[data-act-msg]')
      if (act) this.messageAction(act)
    })
    this.panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.toggle(false)
      e.stopPropagation() // la saisie ne déclenche pas les raccourcis du site
    })
    parent.append(this.fab, this.panel)
    this.reset()
    void this.probeAI()
  }

  /** L'IA est-elle disponible (fonction serveur configurée) ? */
  private async probeAI() {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/assistant`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      // 400 = la fonction existe et répond (question vide) ; 503 = pas de clé ; 404 = pas de fonction
      if (res.status === 400) this.setMode('ia')
    } catch {
      /* hors ligne : base locale */
    }
  }

  private setMode(m: Mode) {
    this.mode = m
    this.panel.querySelector('[data-mode-label]')!.textContent = m === 'ia' ? 'IA · pas encore relue par un médecin' : 'Réponses préparées · pas encore relues par un médecin'
    this.panel.classList.toggle('ai', m === 'ia')
  }

  get open() {
    return this.panel.classList.contains('open')
  }

  toggle(force?: boolean) {
    const on = force ?? !this.open
    this.panel.classList.toggle('open', on)
    this.panel.inert = !on
    this.fab.setAttribute('aria-expanded', String(on))
    this.fab.classList.toggle('hidden', on)
    if (on) setTimeout(() => this.input.focus(), 60)
    else this.fab.focus()
  }

  /** Nouvelle conversation : accueil et thèmes. */
  reset() {
    this.history = []
    this.log.innerHTML = `
      <div class="chat-welcome">
        <span class="chat-avatar lg" aria-hidden="true"></span>
        <h3>Bonjour, je suis l’assistante CancerVision.</h3>
        <p>Je réponds à vos questions sur le cancer du sein : comprendre, reconnaître les signes, se faire dépister en Côte d’Ivoire, se soigner. Je ne remplace pas un médecin.</p>
        <div class="chat-topics">${TOPICS.map((t) => `<button type="button" data-q="${esc(t.q)}"><span>${t.icon}</span>${t.label}</button>`).join('')}</div>
      </div>`
    this.suggest([])
  }

  private time() {
    return new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  }

  private autosize() {
    this.input.style.height = 'auto'
    this.input.style.height = `${Math.min(120, this.input.scrollHeight)}px`
  }

  private userBubble(text: string) {
    this.log.append(html(`<div class="msg me"><div class="bubble"><p>${esc(text)}</p></div><time>${this.time()}</time></div>`))
    this.scroll()
  }

  private typing(): HTMLElement {
    const el = html(`<div class="msg bot typing"><span class="chat-avatar sm" aria-hidden="true"></span><div class="bubble"><i></i><i></i><i></i></div></div>`)
    this.log.append(el)
    this.scroll()
    return el
  }

  private botBubble(text: string, opts: { chapter?: number; action?: 'palpate'; symptom?: boolean; matched?: string; source: Mode }) {
    const ch = opts.chapter ? SECTIONS.find((s) => s.index === opts.chapter) : undefined
    const alert = opts.symptom
      ? `<div class="msg-alert"><strong>À faire :</strong> consultez rapidement un médecin ou une sage-femme. Le plus souvent, la cause est bénigne. Urgence : SAMU <b>185</b>.</div>`
      : ''
    const el = html(`
      <div class="msg bot">
        <span class="chat-avatar sm" aria-hidden="true"></span>
        <div class="msg-body">
          <div class="bubble">${alert}${opts.matched ? `<p class="msg-q">${esc(opts.matched)}</p>` : ''}${render(text)}
            ${opts.action === 'palpate' ? `<button type="button" class="msg-cta" data-palpate>✋ Palper avec ma main</button>` : ''}
            ${ch ? `<button type="button" class="msg-link" data-ch="${ch.index}">Approfondir · Chapitre ${ch.index}, ${ch.title} →</button>` : ''}
          </div>
          <div class="msg-meta">
            <time>${this.time()}</time>
            <span class="msg-src">${opts.source === 'ia' ? 'IA · d’après les textes du site' : 'D’après OMS, INCa, PNLCa'}</span>
            <span class="msg-actions">
              <button type="button" data-act-msg="speak" title="Écouter" aria-label="Écouter la réponse">🔊</button>
              <button type="button" data-act-msg="copy" title="Copier" aria-label="Copier la réponse">⧉</button>
              <button type="button" data-act-msg="up" title="Réponse utile" aria-label="Réponse utile">👍</button>
              <button type="button" data-act-msg="down" title="Réponse à améliorer" aria-label="Réponse à améliorer">👎</button>
            </span>
          </div>
        </div>
      </div>`)
    el.dataset.text = text
    this.log.append(el)
    this.scroll()
  }

  private messageAction(btn: HTMLElement) {
    const msg = btn.closest<HTMLElement>('.msg')!
    const text = msg.dataset.text ?? ''
    const kind = btn.dataset.actMsg
    if (kind === 'speak') this.onSpeak(text)
    if (kind === 'copy') void navigator.clipboard?.writeText(text).then(() => this.onToast('Réponse copiée'))
    if (kind === 'up' || kind === 'down') {
      msg.querySelectorAll('[data-act-msg="up"], [data-act-msg="down"]').forEach((b) => b.classList.toggle('on', b === btn))
      this.onToast(kind === 'up' ? 'Merci pour votre retour' : 'Merci : nous améliorerons cette réponse')
    }
  }

  private scroll() {
    this.log.scrollTop = this.log.scrollHeight
  }

  private suggest(list: string[]) {
    $(this.panel, '.chat-sugg').innerHTML = list.map((q) => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')
  }

  /** Dictée vocale (reconnaissance du navigateur). */
  private dictate() {
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!Ctor) return this.onToast('Dictée non disponible dans ce navigateur')
    this.onToast('Dictée : votre voix peut être envoyée au fournisseur du navigateur (Google, Apple…) pour être transcrite')
    const rec = new Ctor()
    rec.lang = 'fr-FR'
    rec.interimResults = false
    const mic = $(this.panel, '[data-mic]')
    mic.classList.add('on')
    rec.onresult = (e: any) => {
      this.input.value = e.results[0][0].transcript
      this.autosize()
    }
    rec.onend = () => mic.classList.remove('on')
    rec.start()
  }

  /** Réponse de l'IA, ou null si elle n'est pas disponible. */
  private async askAI(question: string): Promise<string | null> {
    if (this.mode !== 'ia') return null
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 25000)
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/assistant`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question, history: this.history.slice(-8), context: this.bot.context(question) }),
        signal: ctrl.signal,
      })
      const data = (await res.json()) as { answer?: string; error?: string }
      if (res.status === 503) this.setMode('local')
      return data.answer ?? null
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }

  async send(raw: string) {
    const q = raw.trim()
    if (!q || this.busy) return
    this.busy = true
    this.input.value = ''
    this.autosize()
    this.log.querySelector('.chat-welcome')?.remove()
    this.userBubble(q)
    this.suggest([])
    const dots = this.typing()
    const local = this.bot.ask(q)
    const started = performance.now()
    const ai = local.fixed ? null : await this.askAI(q)
    // la réponse locale « s'écrit » brièvement, comme une vraie conversation
    const wait = Math.max(0, Math.min(1400, 450 + local.text.length * 2) - (performance.now() - started))
    await new Promise((r) => setTimeout(r, ai ? 0 : wait))
    dots.remove()
    // le bandeau « À faire » porte déjà l'orientation médicale : pas de doublon dans le texte
    const localText = local.symptom ? local.text.replace(`${CHAT_SYMPTOM_NOTE}\n\n`, '').replace(CHAT_SYMPTOM_NOTE, '').trim() || CHAT_SYMPTOM_NOTE : local.text
    const text = ai ?? localText
    this.botBubble(text, { chapter: local.chapter, action: local.action, symptom: local.symptom, matched: ai ? undefined : local.matched, source: ai ? 'ia' : 'local' })
    this.history.push({ role: 'user', content: q }, { role: 'assistant', content: text })
    this.suggest(local.related.length ? local.related : CHAT_SUGGESTIONS.slice(0, 3))
    this.onAnswer({ ...local, text })
    this.busy = false
  }
}

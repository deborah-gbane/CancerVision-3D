/**
 * Panneaux des chapitres 5 à 8.
 * Même gabarit que les chapitres précédents (.panel-step) : repliables sur
 * mobile, textes passés au glossaire, lus par la voix off.
 */
import {
  COMPARE_ROWS,
  PALPATION_NOTE,
  PALPATION_PATTERNS,
  PALPATION_STEPS,
  QUIZ,
  RISK_FACTORS,
  SCREENING,
  SCREENING_NOTE,
  SCREENING_FORM_NOTE,
  screeningAdvice,
  SIGNS,
  SIGNS_NOTE,
  type PalpationPattern,
  type QuizQuestion,
} from '../content/chapters58'
import { LAYER_BY_ID, type LayerId } from '../content/layers'
import { CARE_STEPS } from '../content/care'
import { TESTIMONIALS } from '../content/testimonials'
import { CI_EMERGENCY, CI_KEY_FACTS, CI_SITES, CI_SOURCES } from '../content/cotedivoire'
import { $, html } from './dom'
import { glossify } from './glossary'
import { narrate, narrateKey } from './Narrator'
import { NARRATION } from '../content/narration'

function panel(parent: HTMLElement, eyebrow: string, extraClass = '') {
  const el = html(`<aside class="glass panel-step ${extraClass}" inert><span class="eyebrow mono">${eyebrow}</span><div class="step-body" aria-live="polite"></div></aside>`)
  parent.append(el)
  return { el, body: $(el, '.step-body') }
}
function setOpen(els: HTMLElement[], on: boolean) {
  for (const el of els) {
    el.classList.toggle('open', on)
    el.inert = !on
  }
}

/* ================================================================== */
/* 5. Comparaison                                                      */
/* ================================================================== */
export class ComparePanel {
  readonly el: HTMLElement

  constructor(parent: HTMLElement) {
    const p = panel(parent, '05 · Sain / malade', 'panel-compare')
    this.el = p.el
    p.body.innerHTML = `
      <h2>Deux seins, deux histoires</h2>
      <p>${glossify('À gauche de l’écran, le sein droit est sain. À droite, le sein gauche porte un carcinome infiltrant d’environ 4 cm, avec des ganglions de l’aisselle atteints. Tournez la vue pour les comparer sous tous les angles.')}</p>
      <table class="compare-table">
        <thead><tr><th></th><th class="ok">Sain</th><th class="bad">Atteint</th></tr></thead>
        <tbody>${COMPARE_ROWS.map(([k, a, b]) => `<tr><th scope="row">${k}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody>
      </table>`
  }

  setVisible(on: boolean) {
    setOpen([this.el], on)
    if (on) narrateKey('compare')
  }
}

/* ================================================================== */
/* 6. Signes d'alerte                                                  */
/* ================================================================== */
export class SignsPanel {
  readonly el: HTMLElement
  private readonly body: HTMLElement
  onPick: (i: number) => void = () => {}

  constructor(parent: HTMLElement) {
    const p = panel(parent, '06 · Signes d’alerte', 'panel-signs')
    this.el = p.el
    this.body = p.body
    this.body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-sign]')
      if (b) this.onPick(Number(b.dataset.sign))
    })
  }

  show(index: number) {
    const s = SIGNS[index]
    this.body.innerHTML = `
      <div class="step-num mono">Signe <b>${String(index + 1).padStart(2, '0')}</b> / ${String(SIGNS.length).padStart(2, '0')}</div>
      <h2>${s.title}</h2>
      <p>${glossify(s.text)}</p>
      <ul class="sign-grid">${SIGNS.map((x, i) => `<li><button type="button" data-sign="${i}" ${i === index ? 'aria-current="true"' : ''}><span aria-hidden="true">${x.icon}</span>${x.title}</button></li>`).join('')}</ul>
      <div class="step-note hope"><span class="eyebrow mono">À retenir</span><p>${SIGNS_NOTE}</p></div>`
    narrate(NARRATION.signs[s.id])
  }

  setVisible(on: boolean) {
    setOpen([this.el], on)
  }
}

/* ================================================================== */
/* 7. Prévention et dépistage                                          */
/* ================================================================== */
export type PreventionTab = 'palpation' | 'mammo' | 'echo' | 'risk' | 'screening' | 'where'
const TABS: { id: PreventionTab; label: string }[] = [
  { id: 'palpation', label: 'Autopalpation' },
  { id: 'mammo', label: 'Mammographie' },
  { id: 'echo', label: 'Échographie' },
  { id: 'risk', label: 'Facteurs de risque' },
  { id: 'screening', label: 'Calendrier' },
  { id: 'where', label: 'Où se dépister' },
]

export class PreventionPanel {
  readonly el: HTMLElement
  readonly tabs: HTMLElement
  private readonly body: HTMLElement
  tab: PreventionTab = 'palpation'
  pattern: PalpationPattern = 'circular'
  anomaly = false
  palpMode: 'demo' | 'you' = 'demo'
  country: 'ci' | 'fr' = 'ci'
  onPalpMode: (m: 'demo' | 'you') => void = () => {}
  onPalpReset: () => void = () => {}
  onStartCamera: () => void = () => {}
  /** la webcam est-elle active (affiche ou non le bouton) */
  cameraOn = false
  onTab: (t: PreventionTab) => void = () => {}
  onPattern: (p: PalpationPattern) => void = () => {}
  onCapture: () => void = () => {}
  onAnomaly: (on: boolean) => void = () => {}

  constructor(parent: HTMLElement) {
    const p = panel(parent, '07 · Prévention et dépistage', 'panel-prevention')
    this.el = p.el
    this.body = p.body
    this.tabs = html(`<nav class="type-tabs" aria-label="Prévention" inert>${TABS.map((t, i) => `<button type="button" data-tab="${t.id}"><b class="mono">${i + 1}</b>${t.label}</button>`).join('')}</nav>`)
    parent.append(this.tabs)
    this.tabs.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')
      if (b) this.onTab(b.dataset.tab as PreventionTab)
    })
    this.body.addEventListener('click', (e) => {
      const t = e.target as HTMLElement
      const pat = t.closest<HTMLElement>('[data-pattern]')
      if (pat) {
        this.pattern = pat.dataset.pattern as PalpationPattern
        this.body.querySelectorAll('[data-pattern]').forEach((b) => b.setAttribute('aria-checked', String(b === pat)))
        this.onPattern(this.pattern)
      }
      if (t.closest('[data-capture]')) this.onCapture()
      const pm = t.closest<HTMLElement>('[data-pmode]')
      if (pm && pm.dataset.pmode !== this.palpMode) {
        this.palpMode = pm.dataset.pmode as 'demo' | 'you'
        this.show('palpation')
        this.onPalpMode(this.palpMode)
      }
      if (t.closest('[data-preset]')) this.onPalpReset()
      if (t.closest('[data-cam]')) this.onStartCamera()
      const c = t.closest<HTMLElement>('[data-country]')
      if (c) {
        this.country = c.dataset.country as 'ci' | 'fr'
        this.show(this.tab)
      }
      const an = t.closest<HTMLInputElement>('[data-anomaly]')
      if (an) {
        this.anomaly = an.checked
        this.onAnomaly(this.anomaly)
      }
    })
  }

  show(tab: PreventionTab) {
    this.tab = tab
    this.tabs.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => (b.dataset.tab === tab ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')))
    const seg = `<div class="seg seg-2" role="radiogroup" aria-label="Pays">
          <button type="button" role="radio" data-country="ci" aria-checked="${this.country === 'ci'}">🇨🇮 Côte d’Ivoire</button>
          <button type="button" role="radio" data-country="fr" aria-checked="${this.country === 'fr'}">🇫🇷 France</button></div>`
    let html2 = ''
    if (tab === 'palpation') {
      const modes = `<div class="seg seg-2" role="radiogroup" aria-label="Mode">
          <button type="button" role="radio" data-pmode="demo" aria-checked="${this.palpMode === 'demo'}">Démonstration</button>
          <button type="button" role="radio" data-pmode="you" aria-checked="${this.palpMode === 'you'}">À vous</button></div>`
      html2 =
        this.palpMode === 'demo'
          ? `
        <h2>L’autopalpation, geste par geste</h2>
        ${modes}
        <div class="seg" role="radiogroup" aria-label="Parcours de palpation">${PALPATION_PATTERNS.map((p) => `<button type="button" role="radio" data-pattern="${p.id}" aria-checked="${p.id === this.pattern}">${p.label}</button>`).join('')}</div>
        <ol class="howto">${PALPATION_STEPS.map((s) => `<li>${glossify(s)}</li>`).join('')}</ol>
        <div class="step-note"><span class="eyebrow mono">Bon à savoir</span><p>${glossify(PALPATION_NOTE)}</p></div>`
          : `
        <h2>À vous de palper</h2>
        ${modes}
        ${this.cameraOn ? '<p class="cam-on mono">✋ Webcam active : posez vos doigts sur le sein, à l’écran.</p>' : '<button type="button" class="btn primary cam-btn" data-cam>✋ Palper avec ma main (webcam)</button>'}
        <ul class="howto palp-you">
          <li><b>Webcam ✋</b> : pas de main de synthèse, c’est <b>votre vraie main</b> qui palpe. Placez-la sur le sein que vous voyez à l’écran : la pulpe de l’index, du majeur et de l’annulaire devient un point lumineux, et chaque zone touchée s’allume. Palpez par petits cercles.</li>
          <li><b>Souris / tactile</b> : maintenez le clic (ou le doigt) et glissez sur le sein.</li>
        </ul>
        <div class="cov" aria-live="polite"><span class="mono">Sein examiné</span><span class="cov-bar"><b></b></span><output class="mono">0 %</output></div>
        <p class="palp-goal">Une petite zone plus ferme est cachée : parcourez tout le sein pour la trouver.</p>
        <button type="button" class="btn" data-preset>Recommencer</button>`
      narrate(this.palpMode === 'demo' ? NARRATION.prevention.palpation : NARRATION.prevention.interactive)
    } else if (tab === 'mammo') {
      html2 = `
        <h2>La mammographie</h2>
        <p>${glossify('Le sein est comprimé quelques secondes entre deux plaques pour étaler les tissus et réduire la dose de rayons. La graisse apparaît sombre, la glande claire ; une tumeur ou des micro-calcifications apparaissent en blanc.')}</p>
        <figure class="xray"><div class="xray-film" aria-live="polite"><span class="mono">Compression en cours…</span></div><figcaption class="mono">Image simulée à but pédagogique</figcaption></figure>
        <div class="xray-actions">
          <label class="check"><input type="checkbox" data-anomaly ${this.anomaly ? 'checked' : ''}/> Avec une anomalie</label>
          <button type="button" class="btn" data-capture>Refaire le cliché</button>
        </div>`
      narrate(NARRATION.prevention.mammo)
    } else if (tab === 'echo') {
      html2 = `
        <h2>L’échographie</h2>
        <p>${glossify('Une sonde posée sur la peau envoie des ultrasons et capte leurs échos, sans rayons X. La graisse est sombre, les cloisons et la glande plus claires. Une masse suspecte est souvent sombre, irrégulière, plus haute que large, avec une ombre derrière elle.')}</p>
        <figure class="xray"><canvas class="echo-film" aria-label="Image échographique simulée"></canvas><figcaption class="mono">Coupe simulée sous la sonde · graduations en cm</figcaption></figure>
        <div class="xray-actions"><label class="check"><input type="checkbox" data-anomaly ${this.anomaly ? 'checked' : ''}/> Avec une anomalie</label></div>`
      narrate(NARRATION.prevention.echo)
    } else if (tab === 'where') {
      if (this.country === 'ci') {
        const group = (title: string, f: (s: (typeof CI_SITES)[number]) => boolean) =>
          `<h3 class="mono">${title}</h3><ul class="sites">${CI_SITES.filter(f)
            .map((s) => `<li class="site ${s.kind}"><strong>${s.name}</strong><span class="site-city">${s.city}</span><span class="site-offer">${s.offer}</span><a class="site-src" href="${CI_SOURCES[s.source].url}" target="_blank" rel="noopener">source</a></li>`)
            .join('')}</ul>`
        html2 = `
          <h2>Où se faire dépister ?</h2>
          ${seg}
          <ul class="facts">${CI_KEY_FACTS.map((f) => `<li>${glossify(f)}</li>`).join('')}</ul>
          ${group('Abidjan · dépistage', (s) => s.region === 'Abidjan' && s.kind === 'depistage')}
          ${group('Intérieur du pays', (s) => s.region === 'Intérieur' && s.kind !== 'mobile')}
          ${group('Dépistage itinérant', (s) => s.kind === 'mobile')}
          ${group('Traitement', (s) => s.kind === 'traitement')}
          <div class="step-note alert"><span class="eyebrow mono">Urgences</span><p>${CI_EMERGENCY.map((e) => `${e.label} : <b class="mono">${e.number}</b>`).join(' · ')}</p></div>
          <p class="form-note">Liste établie le 17/12/2026 d’après des sources publiques (<a href="${CI_SOURCES.pnlca.url}" target="_blank" rel="noopener">PNLCa</a>, <a href="${CI_SOURCES['aip-mobile'].url}" target="_blank" rel="noopener">AIP</a>, <a href="${CI_SOURCES.uicc.url}" target="_blank" rel="noopener">UICC</a>, <a href="${CI_SOURCES.urgences.url}" target="_blank" rel="noopener">numéros d’urgence</a>). Elle n’est pas exhaustive : renseignez-vous auprès de votre centre de santé ou du PNLCa avant de vous déplacer.</p>`
        narrate(NARRATION.prevention.whereCI)
      } else {
        html2 = `
          <h2>Où se faire dépister ?</h2>
          ${seg}
          <ul class="facts">
            <li>${glossify('De 50 à 74 ans, l’Assurance maladie vous invite par courrier tous les 2 ans à une mammographie de dépistage, prise en charge à 100 % sans avance de frais.')}</li>
            <li>${glossify('Avec ce courrier, choisissez un radiologue agréé dans la liste jointe. Sans invitation, votre médecin traitant, votre gynécologue ou votre sage-femme peut vous orienter.')}</li>
            <li>${glossify('Le centre régional de coordination des dépistages des cancers (CRCDC) de votre région répond aux questions et organise une seconde lecture des clichés.')}</li>
          </ul>
          <p class="form-note">Plus d’informations : <a href="https://www.e-cancer.fr" target="_blank" rel="noopener">Institut national du cancer</a>. Urgences : <b class="mono">15</b> (SAMU) ou <b class="mono">112</b>.</p>`
        narrate(NARRATION.prevention.whereFR)
      }
    } else if (tab === 'risk') {
      const group = (k: string, title: string) =>
        `<h3 class="mono">${title}</h3><ul class="risk-grid">${RISK_FACTORS.filter((r) => r.kind === k)
          .map((r) => `<li class="risk ${r.kind}"><span class="risk-icon" aria-hidden="true">${r.icon}</span><div><strong>${r.title}</strong><p>${glossify(r.text)}</p></div></li>`)
          .join('')}</ul>`
      html2 = `<h2>Ce qui influence le risque</h2>${group('protect', 'Protège')}${group('risk', 'Augmente le risque (modifiable)')}${group('fixed', 'Non modifiable')}`
      narrate(NARRATION.prevention.risk)
    } else {
      const ages = [20, 30, 40, 50, 60, 70, 80]
      const pct = (a: number) => ((a - 20) / 60) * 100
      html2 = `
        <h2>Quand se faire dépister ?</h2>
        ${seg}
        <div class="timeline">
          <div class="tl-axis">${ages.map((a) => `<span style="left:${pct(a)}%">${a}</span>`).join('')}</div>
          ${SCREENING[this.country].map((s) => `<div class="tl-row"><span class="tl-bar ${s.tone}" style="left:${pct(s.from)}%;width:${pct(s.to) - pct(s.from)}%"></span><strong>${s.title}</strong><p>${glossify(s.text)}</p></div>`).join('')}
        </div>
        <form class="my-screening" onsubmit="return false" aria-label="Mon dépistage">
          <h3 class="mono">Mon dépistage</h3>
          <label class="age">Âge <input type="number" min="15" max="100" value="45" name="age" inputmode="numeric" /> ans</label>
          <label class="check"><input type="checkbox" name="family" /> Cancers du sein ou de l’ovaire dans ma famille proche</label>
          <label class="check"><input type="checkbox" name="brca" /> Mutation génétique connue (BRCA1, BRCA2…)</label>
          <label class="check"><input type="checkbox" name="chestRadiation" /> Radiothérapie du thorax dans l’enfance ou la jeunesse</label>
          <label class="check"><input type="checkbox" name="personal" /> Antécédent personnel de cancer du sein</label>
          <ul class="advice" aria-live="polite"></ul>
          <p class="form-note">${SCREENING_FORM_NOTE[this.country]}</p>
        </form>
        <div class="step-note alert"><span class="eyebrow mono">Important</span><p>${SCREENING_NOTE}</p></div>`
      narrate(this.country === 'ci' ? NARRATION.prevention.screeningCI : NARRATION.prevention.screeningFR)
    }
    this.body.innerHTML = html2
    const form = this.body.querySelector<HTMLFormElement>('.my-screening')
    if (form) {
      const render = () => {
        const val = (n: string) => (form.elements.namedItem(n) as HTMLInputElement)
        const advice = screeningAdvice({
          age: Number(val('age').value) || 0,
          family: val('family').checked,
          brca: val('brca').checked,
          chestRadiation: val('chestRadiation').checked,
          personal: val('personal').checked,
        }, this.country)
        form.querySelector('.advice')!.innerHTML = advice.map((a) => `<li class="${a.tone}">${glossify(a.text)}</li>`).join('')
      }
      form.addEventListener('input', render)
      render()
    }
  }

  get echoCanvas(): HTMLCanvasElement | null {
    return this.body.querySelector('.echo-film')
  }

  setCamera(on: boolean) {
    this.cameraOn = on
    if (this.tab === 'palpation' && this.palpMode === 'you') {
      const btn = this.body.querySelector('[data-cam]')
      const note = this.body.querySelector('.cam-on')
      if (on && btn) btn.outerHTML = '<p class="cam-on mono">✋ Webcam active : posez vos doigts sur le sein, à l’écran.</p>'
      if (!on && note) note.outerHTML = '<button type="button" class="btn primary cam-btn" data-cam>✋ Palper avec ma main (webcam)</button>'
    }
  }

  setCoverage(r: number) {
    const b = this.body.querySelector<HTMLElement>('.cov-bar b')
    const o = this.body.querySelector('.cov output')
    if (b) b.style.width = `${Math.round(r * 100)}%`
    if (o) o.textContent = `${Math.round(r * 100)} %`
  }

  setFound() {
    const g = this.body.querySelector('.palp-goal')
    if (g) {
      g.textContent = 'Zone plus ferme trouvée : dans la réalité, montrez-la à un médecin.'
      g.classList.add('found')
    }
  }

  setFilm(canvas: HTMLCanvasElement | null, label?: string) {
    const film = this.body.querySelector('.xray-film')
    if (!film) return
    film.innerHTML = ''
    if (canvas) film.append(canvas)
    else film.innerHTML = `<span class="mono">${label ?? ''}</span>`
  }

  setVisible(on: boolean) {
    setOpen([this.el, this.tabs], on)
  }
}

/* ================================================================== */
/* 8. Quiz                                                             */
/* ================================================================== */
export class QuizPanel {
  readonly el: HTMLElement
  private readonly body: HTMLElement
  onChoice: (i: number) => void = () => {}
  onNext: () => void = () => {}
  onRestart: () => void = () => {}
  onSection: (s: number) => void = () => {}

  constructor(parent: HTMLElement) {
    const p = panel(parent, '08 · Quiz', 'panel-quiz')
    this.el = p.el
    this.body = p.body
    this.body.addEventListener('click', (e) => {
      const t = e.target as HTMLElement
      const c = t.closest<HTMLElement>('[data-choice]')
      if (c && !c.hasAttribute('disabled')) this.onChoice(Number(c.dataset.choice))
      if (t.closest('[data-next]')) this.onNext()
      if (t.closest('[data-restart]')) this.onRestart()
      const s = t.closest<HTMLElement>('[data-goto]')
      if (s) this.onSection(Number(s.dataset.goto))
    })
  }

  private dots(index: number, results: (boolean | null)[]) {
    return `<ol class="quiz-dots" aria-label="Progression">${QUIZ.map((_, i) => `<li class="${results[i] === true ? 'ok' : results[i] === false ? 'ko' : ''} ${i === index ? 'cur' : ''}"></li>`).join('')}</ol>`
  }

  question(index: number, q: QuizQuestion, results: (boolean | null)[]) {
    const choices =
      q.kind === 'choice'
        ? `<div class="quiz-choices">${q.choices.map((c, i) => `<button type="button" class="btn" data-choice="${i}">${c}</button>`).join('')}</div>`
        : `<p class="quiz-pick mono">👆 Visez la structure dans la scène 3D et cliquez (ou pointez l’index 1 s).</p>`
    this.body.innerHTML = `
      ${this.dots(index, results)}
      <div class="step-num mono">Question <b>${index + 1}</b> / ${QUIZ.length}</div>
      <h2>${q.prompt}</h2>
      ${choices}
      <div class="quiz-feedback" aria-live="assertive"></div>`
    narrate(`Question ${index + 1}. ${q.prompt}`)
  }

  feedback(ok: boolean, q: QuizQuestion, picked?: LayerId) {
    const fb = $(this.body, '.quiz-feedback')
    const wrong = picked ? ` Vous avez désigné : ${LAYER_BY_ID[picked].name.toLowerCase()}.` : ''
    fb.innerHTML = `
      <div class="step-note ${ok ? 'hope' : 'alert'}"><span class="eyebrow mono">${ok ? 'Bonne réponse' : 'Pas tout à fait'}</span><p>${ok ? '' : wrong} ${glossify(q.explain)}</p></div>
      <button type="button" class="btn primary" data-next>Suivant →</button>`
    if (q.kind === 'choice')
      this.body.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((b) => {
        b.disabled = true
        const i = Number(b.dataset.choice)
        if (i === q.answer) b.classList.add('right')
      })
    narrate(`${ok ? 'Bonne réponse.' : 'Pas tout à fait.'} ${q.explain}`)
    ;($(this.body, '[data-next]') as HTMLButtonElement).focus()
  }

  markChoice(i: number, ok: boolean) {
    this.body.querySelector(`[data-choice="${i}"]`)?.classList.add(ok ? 'right' : 'wrong')
  }

  result(score: number, results: (boolean | null)[]) {
    const total = QUIZ.length
    const msg =
      score === total ? 'Parfait : vous connaissez l’essentiel !' : score >= total * 0.6 ? 'Très bien : quelques notions à revoir.' : 'Un bon début : revoyez les chapitres pour aller plus loin.'
    this.body.innerHTML = `
      ${this.dots(-1, results)}
      <div class="quiz-score"><b>${score}</b><span class="mono">/ ${total}</span></div>
      <h2>${msg}</h2>
      <p>${glossify('Le message clé : connaître ses seins, consulter au moindre changement, et participer au dépistage organisé à partir de 50 ans.')}</p>
      <div class="quiz-links">
        <button type="button" class="btn" data-goto="6">Revoir les signes d’alerte</button>
        <button type="button" class="btn" data-goto="7">Revoir le dépistage</button>
      </div>
      <button type="button" class="btn primary" data-restart>Recommencer</button>`
    narrate(`${score} sur ${total}. ${msg}`)
  }

  setVisible(on: boolean) {
    setOpen([this.el], on)
  }
}

/* ================================================================== */
/* 9. Parcours de soins                                                */
/* ================================================================== */
export class CarePanel {
  readonly el: HTMLElement
  private readonly body: HTMLElement
  onGo: (i: number) => void = () => {}

  constructor(parent: HTMLElement) {
    const p = panel(parent, '09 · Parcours de soins', 'panel-care')
    this.el = p.el
    this.body = p.body
    this.body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-care]')
      if (b) this.onGo(Number(b.dataset.care))
    })
  }

  show(index: number) {
    const s = CARE_STEPS[index]
    const n = CARE_STEPS.length
    const testimonials =
      s.id === 'followup' && TESTIMONIALS.length
        ? `<h3 class="mono">Témoignages</h3><ul class="testimonials">${TESTIMONIALS.map((t) => `<li><blockquote>« ${t.quote} »</blockquote><cite>${t.name}${t.age ? `, ${t.age} ans` : ''}</cite>${t.audio ? `<audio controls preload="none" src="${import.meta.env.BASE_URL}audio/temoignages/${t.audio}"></audio>` : ''}</li>`).join('')}</ul>`
        : ''
    this.body.innerHTML = `
      <ol class="care-rail" aria-label="Étapes du parcours">${CARE_STEPS.map((c, i) => `<li><button type="button" data-care="${i}" title="${c.title}" aria-label="${i + 1}. ${c.title}" ${i === index ? 'aria-current="step"' : ''} class="${i < index ? 'done' : ''}">${i + 1}</button></li>`).join('')}</ol>
      <div class="step-num mono">Étape <b>${String(index + 1).padStart(2, '0')}</b> / ${String(n).padStart(2, '0')} · ${s.short}</div>
      <h2>${s.title}</h2>
      <p>${glossify(s.text)}</p>
      ${s.note ? `<div class="step-note ${s.note.tone ?? 'info'}"><span class="eyebrow mono">${s.note.label}</span><p>${glossify(s.note.text)}</p></div>` : ''}
      ${testimonials}
      <div class="step-nav">
        <button type="button" class="btn" data-care="${Math.max(0, index - 1)}" ${index === 0 ? 'disabled' : ''}>← Précédent</button>
        <button type="button" class="btn primary" data-care="${Math.min(n - 1, index + 1)}" ${index === n - 1 ? 'disabled' : ''}>Suivant →</button>
      </div>`
    narrate(NARRATION.care[s.id])
  }

  setVisible(on: boolean) {
    setOpen([this.el], on)
  }
}

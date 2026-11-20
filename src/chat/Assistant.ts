/**
 * Assistant « Une question ? » — 100 % local, sans serveur ni IA externe
 * ------------------------------------------------------------------
 * Recherche dans une base de réponses validées : la FAQ, plus les contenus
 * du site (couches, étapes, types, signes, parcours de soins, glossaire).
 * Jamais d'invention : sous un seuil de confiance, l'assistant le dit et
 * oriente vers un professionnel. Les questions ne quittent pas l'appareil.
 */
import { CHAT_FALLBACK, CHAT_SYMPTOM_NOTE, FAQ } from '../content/faq'
import { GLOSSARY } from '../content/glossary'
import { LAYERS } from '../content/layers'
import { SIGNS } from '../content/chapters58'
import { CANCER_TYPES } from '../content/types'
import { CARE_STEPS } from '../content/care'
import { FORMATION_STEPS } from '../content/formation'

export interface Answer {
  text: string
  chapter?: number
  action?: 'palpate'
  /** questions proches, proposées en suggestion */
  related: string[]
  confident: boolean
  symptom: boolean
}

interface Doc {
  q: string
  a: string
  chapter?: number
  action?: 'palpate'
  keys: string[] // mots-clés forts
  words: string[] // mots de la question
}

const STOP = new Set(
  'le la les un une des du de d l a au aux et ou est ce que qui quoi quel quelle quels quelles en dans sur pour par avec sans se sa son ses mon ma mes ton ta tes je j tu il elle on nous vous ils elles me te moi y il faut peut peux pas ne plus tres bien comment pourquoi combien cela ca c qu est-ce est ce cette ces etre avoir fait faire sont ont dois doit-on doit on veut dire si alors donc mais leur leurs lui'.split(
    ' ',
  ),
)

export function normalize(s: string): string[] {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 && /[sx]$/.test(w) ? w.slice(0, -1) : w))
}

/** Correspondance souple : identique, ou racine commune d'au moins 5 lettres (dépister ≈ dépistage). */
function match(a: string, b: string): number {
  if (a === b) return 1
  const n = Math.min(a.length, b.length)
  let i = 0
  while (i < n && a[i] === b[i]) i++
  if (i >= 5) return 0.85
  if (i >= 4 && n <= 5) return 0.7
  return 0
}

const SYMPTOM = /\b(j ai|jai|je sens|je remarque|je vois|ma (mere|soeur|fille|femme|amie) a|mon sein|j ai mal)\b/
const SYMPTOM_WORDS = /\b(boule|bosse|grosseur|masse|nodule|douleur|mal|ecoulement|sang|rougeur|rouge|retracte|fossette|creux|gonfle|ganglion)\b/

export class Assistant {
  private readonly docs: Doc[] = []
  private readonly idf = new Map<string, number>()

  constructor() {
    const add = (q: string, a: string, keys: string[], chapter?: number, action?: 'palpate') =>
      this.docs.push({ q, a, chapter, action, keys: keys.flatMap(normalize), words: normalize(q) })
    for (const f of FAQ) add(f.q, f.a, f.keys, f.chapter, f.action)
    for (const l of LAYERS) add(`À quoi servent : ${l.name.toLowerCase()} ?`, `${l.role} ${l.fact}`, [l.name, l.short], 1)
    for (const s of SIGNS) add(`Signe d’alerte : ${s.title.toLowerCase()}`, `${s.text} Tout changement doit être montré à un médecin.`, [s.title], 6)
    for (const t of CANCER_TYPES) add(`Qu’est-ce que le ${t.name.toLowerCase()} ?`, `${t.text} ${t.key.text}`, [t.name, t.short], 3)
    for (const c of CARE_STEPS) add(`Parcours de soins : ${c.title.toLowerCase()}`, c.text, [c.title, c.short], 9)
    for (const f of FORMATION_STEPS) add(`Formation du cancer : ${f.title.toLowerCase()}`, f.text, [f.title], 2)
    for (const [re, def] of GLOSSARY) {
      const term = re.source.replace(/\\/g, '').split('|')[0].replace(/[()?:]/g, '')
      add(`Que veut dire « ${term} » ?`, def, [term])
    }
    // idf : les mots rares pèsent plus que les mots partout présents (« sein », « cancer »)
    const df = new Map<string, number>()
    for (const d of this.docs) for (const w of new Set([...d.keys, ...d.words])) df.set(w, (df.get(w) ?? 0) + 1)
    for (const [w, n] of df) this.idf.set(w, Math.log(1 + this.docs.length / n))
  }

  private score(tokens: string[], d: Doc): number {
    let s = 0
    for (const t of tokens) {
      let best = 0
      let bestW = ''
      for (const k of d.keys) {
        const m = match(t, k) * 1.6
        if (m > best) [best, bestW] = [m, k]
      }
      for (const w of d.words) {
        const m = match(t, w)
        if (m > best) [best, bestW] = [m, w]
      }
      if (best) s += best * (this.idf.get(bestW) ?? 1)
    }
    return s / (1 + 0.04 * (d.keys.length + d.words.length))
  }

  /** Extraits vérifiés les plus proches (contexte envoyé à l'IA). */
  context(question: string, n = 4): { q: string; a: string }[] {
    const tokens = normalize(question)
    return this.docs
      .map((d) => ({ d, s: this.score(tokens, d) }))
      .filter((r) => r.s > 0.5)
      .sort((a, b) => b.s - a.s)
      .slice(0, n)
      .map((r) => ({ q: r.d.q, a: r.d.a }))
  }

  ask(question: string): Answer {
    const norm = question.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ')
    const symptom = SYMPTOM.test(norm) && SYMPTOM_WORDS.test(norm)
    if (/^\s*(bonjour|bonsoir|salut|coucou|hello)\b/.test(norm) && norm.split(/\s+/).length <= 3)
      return { text: 'Bonjour ! Posez-moi votre question sur le cancer du sein : signes, dépistage, traitements, centres en Côte d’Ivoire…', related: [], confident: true, symptom: false }
    if (/^\s*(merci|super|top|d accord|ok)\b/.test(norm))
      return { text: 'Avec plaisir. Prenez soin de vous, et n’hésitez pas si vous avez une autre question.', related: [], confident: true, symptom: false }

    const tokens = normalize(question)
    const ranked = this.docs.map((d) => ({ d, s: this.score(tokens, d) })).sort((a, b) => b.s - a.s)
    const best = ranked[0]
    const confident = !!best && best.s >= 1.6
    const related = ranked
      .slice(confident ? 1 : 0, 6)
      .filter((r) => r.s > 0.6)
      .map((r) => r.d.q)
      .filter((q, i, arr) => arr.indexOf(q) === i)
      .slice(0, 3)
    let text = confident ? best.d.a : CHAT_FALLBACK
    if (symptom) text = confident ? `${CHAT_SYMPTOM_NOTE}\n\n${text}` : CHAT_SYMPTOM_NOTE
    return { text, chapter: confident ? best.d.chapter : undefined, action: confident ? best.d.action : undefined, related, confident, symptom }
  }
}

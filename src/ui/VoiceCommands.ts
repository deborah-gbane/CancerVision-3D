/**
 * Commandes vocales (reconnaissance vocale du navigateur, en français)
 * ------------------------------------------------------------------
 * Utile pour les mains occupées ou une mobilité réduite.
 *   « suivant », « précédent », « pause », « reprends », « vue éclatée »,
 *   « referme », « approche », « recule », « montre les canaux », « chapitre trois »,
 *   « visite guidée », « silence », « parle », « aide »
 * Attention : dans Chrome, l'audio est transmis au service de reconnaissance
 * de Google ; la personne en est informée à l'activation.
 */
export type VoiceAction =
  | { kind: 'next' | 'prev' | 'pause' | 'resume' | 'explode' | 'collapse' | 'closer' | 'farther' | 'tour' | 'mute' | 'unmute' | 'help' }
  | { kind: 'show'; layer: string }
  | { kind: 'chapter'; n: number }

const LAYER_WORDS: [RegExp, string][] = [
  [/peau|aréole|mamelon/, 'L1'],
  [/graisse|adipeux/, 'L2'],
  [/ligament|cooper/, 'L3'],
  [/lobe|lobule|glande/, 'L4'],
  [/canau|canal|galacto/, 'L5'],
  [/ganglion|lymph/, 'L6'],
  [/vaisseau|artère|veine|sang/, 'L7'],
  [/muscle|pectoral|côte|paroi/, 'L8'],
]
const NUMBERS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9 }

export function parseCommand(raw: string): VoiceAction | null {
  const t = raw.toLowerCase().normalize('NFC').trim()
  const ch = t.match(/chapitre\s+(\d|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf)/)
  if (ch) return { kind: 'chapter', n: Number(ch[1]) || NUMBERS[ch[1]] }
  if (/montre|affiche|où (est|sont)|c'est quoi/.test(t)) {
    const l = LAYER_WORDS.find(([re]) => re.test(t))
    if (l) return { kind: 'show', layer: l[1] }
  }
  if (/visite/.test(t)) return { kind: 'tour' }
  if (/suivant|après|continue|avance/.test(t)) return { kind: 'next' }
  if (/précédent|retour|recule d'une/.test(t)) return { kind: 'prev' }
  if (/repren|lecture|relance/.test(t)) return { kind: 'resume' }
  if (/pause|stop|arrête/.test(t)) return { kind: 'pause' }
  if (/éclat|ouvre|écarte|sépare/.test(t)) return { kind: 'explode' }
  if (/referme|ferme|rassemble/.test(t)) return { kind: 'collapse' }
  // « dézoome » contient « zoom » : on teste l'éloignement d'abord
  if (/recule|éloigne|dézoom/.test(t)) return { kind: 'farther' }
  if (/approche|rapproche|zoom/.test(t)) return { kind: 'closer' }
  if (/silence|tais|chut/.test(t)) return { kind: 'mute' }
  if (/parle|voix/.test(t)) return { kind: 'unmute' }
  if (/aide|commande/.test(t)) return { kind: 'help' }
  return null
}

type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

export class VoiceCommands {
  listening = false
  onAction: (a: VoiceAction, heard: string) => void = () => {}
  onUnknown: (heard: string) => void = () => {}
  onError: (msg: string) => void = () => {}
  private rec: Recognition | null = null

  get supported() {
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
    return !!(w.SpeechRecognition ?? w.webkitSpeechRecognition)
  }

  start() {
    if (this.listening || !this.supported) return
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
    const Ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition)!
    const rec = new Ctor()
    rec.lang = 'fr-FR'
    rec.continuous = true
    rec.interimResults = false
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (!r.isFinal) continue
        const heard = r[0].transcript
        const a = parseCommand(heard)
        if (a) this.onAction(a, heard)
        else this.onUnknown(heard)
      }
    }
    // la reconnaissance s'arrête d'elle-même après un silence : on relance tant que c'est actif
    rec.onend = () => {
      if (this.listening) {
        try {
          rec.start()
        } catch {
          /* déjà relancée */
        }
      }
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.listening = false
        this.onError('Microphone refusé : les commandes vocales sont désactivées')
      }
    }
    this.rec = rec
    this.listening = true
    rec.start()
  }

  stop() {
    this.listening = false
    this.rec?.stop()
    this.rec = null
  }
}

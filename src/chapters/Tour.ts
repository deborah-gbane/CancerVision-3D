/**
 * Visite guidée : enchaîne les chapitres comme un court documentaire.
 * ------------------------------------------------------------------
 * Le script est une liste d'actions et d'attentes. N'importe quelle
 * interaction (clic, touche, molette, geste de rotation) l'interrompt :
 * la personne reprend la main là où elle en est.
 * Les attentes suivent l'horloge GSAP : la pause (Espace, poing) les suspend.
 */
import gsap from 'gsap'

export interface TourHost {
  section: (i: number) => Promise<void>
  currentSection: () => number
  readySections: () => number[]
  say: (text: string) => void
  explode: (on: boolean) => void
  formationGo: (step: number) => void
  typesGo: (i: number) => void
  stagesPlay: () => void
  chapterStep?: (section: number, i: number) => void
  onState: (running: boolean) => void
}

export class Tour {
  running = false
  private aborted = false
  private wake: (() => void) | null = null
  private readonly h: TourHost

  constructor(host: TourHost) {
    this.h = host
  }

  private wait(seconds: number): Promise<void> {
    return new Promise((resolve) => {
      if (this.aborted) return resolve()
      const call = gsap.delayedCall(seconds, () => {
        this.wake = null
        resolve()
      })
      this.wake = () => {
        call.kill()
        resolve()
      }
    })
  }

  stop() {
    if (!this.running) return
    this.aborted = true
    this.wake?.()
  }

  async start() {
    if (this.running) return
    this.running = true
    this.aborted = false
    this.h.onState(true)
    const h = this.h
    const ready = h.readySections()
    const step = async (fn: () => void, seconds: number) => {
      if (this.aborted) return
      fn()
      await this.wait(seconds)
    }
    try {
      await step(() => h.say('Visite guidée : quatre minutes pour comprendre le cancer du sein.'), 0.5)
      if (h.currentSection() !== 1) await h.section(1)
      await step(() => h.say('Voici le sein et ses couches, de la peau jusqu’au muscle pectoral.'), 6)
      await step(() => h.explode(true), 7)
      await step(() => h.explode(false), 3)

      if (!this.aborted && ready.includes(2)) {
        await h.section(2)
        for (let s = 2; s <= 8 && !this.aborted; s++) await step(() => h.formationGo(s), s === 8 ? 10 : 8)
      }
      if (!this.aborted && ready.includes(3)) {
        await h.section(3)
        await this.wait(6)
        for (let i = 2; i <= 5 && !this.aborted; i++) await step(() => h.typesGo(i), 8)
      }
      if (!this.aborted && ready.includes(4)) {
        await h.section(4)
        await step(() => h.stagesPlay(), 17)
      }
      // chapitres suivants : chacun déclare sa propre séquence
      for (const sec of [6, 7, 9]) {
        if (this.aborted || !ready.includes(sec) || !h.chapterStep) continue
        await h.section(sec)
        for (let i = 1; i <= 4 && !this.aborted; i++) await step(() => h.chapterStep!(sec, i), 6)
      }
      if (!this.aborted) {
        h.say('Fin de la visite. Le dépistage précoce sauve des vies : parlez-en à votre médecin.')
        await this.wait(3)
        await h.section(1)
      }
    } finally {
      this.running = false
      h.onState(false)
    }
  }
}

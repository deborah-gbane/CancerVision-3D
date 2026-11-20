/**
 * Glossaire interactif
 *  - glossify(text) : entoure la 1re occurrence de chaque terme d'un <dfn> focalisable
 *  - une seule infobulle flottante (position fixe) : jamais rognée par un panneau défilant
 * Les textes passés sont du texte brut (contenu éditorial), échappé avant balisage.
 */
import { GLOSSARY } from '../content/glossary'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function glossify(text: string): string {
  let out = esc(text)
  const used = new Set<string>()
  for (const [re, def] of GLOSSARY) {
    if (used.has(def)) continue
    const re2 = new RegExp(`(^|[^\\p{L}>])(${re.source})(?![\\p{L}])`, `gu${re.flags.includes('i') ? 'i' : ''}`)
    // 1re occurrence hors d'une définition déjà posée (attribut ou texte masqué)
    const m = [...out.matchAll(re2)].find((mm) => {
      const before = out.slice(0, mm.index)
      return (before.match(/<dfn/g)?.length ?? 0) === (before.match(/<\/dfn>/g)?.length ?? 0)
    })
    if (!m || m.index === undefined) continue
    used.add(def)
    const start = m.index + m[1].length
    const term = m[2]
    out = `${out.slice(0, start)}<dfn class="gl" tabindex="0" data-def="${esc(def)}">${term}<span class="sr-only"> (${esc(def)})</span></dfn>${out.slice(start + term.length)}`
  }
  return out
}

/** Infobulle partagée, à installer une fois. */
export function installGlossaryTooltip(root: HTMLElement) {
  const tip = document.createElement('div')
  tip.className = 'gl-tip'
  // purement visuelle : la définition est déjà lue par les lecteurs d'écran via le texte masqué du <dfn>
  tip.setAttribute('aria-hidden', 'true')
  root.append(tip)
  const show = (el: HTMLElement) => {
    tip.textContent = el.dataset.def ?? ''
    const r = el.getBoundingClientRect()
    tip.classList.add('on')
    const tw = Math.min(280, innerWidth - 24)
    tip.style.width = `${tw}px`
    const x = Math.min(Math.max(12, r.left + r.width / 2 - tw / 2), innerWidth - tw - 12)
    const above = r.top > 120
    tip.style.left = `${x}px`
    tip.style.top = above ? `${r.top - 8}px` : `${r.bottom + 8}px`
    tip.style.transform = above ? 'translateY(-100%)' : 'none'
  }
  const hide = () => tip.classList.remove('on')
  const find = (e: Event) => (e.target as HTMLElement).closest?.<HTMLElement>('dfn.gl')
  root.addEventListener('mouseover', (e) => {
    const el = find(e)
    if (el) show(el)
  })
  root.addEventListener('mouseout', (e) => {
    if (find(e)) hide()
  })
  root.addEventListener('focusin', (e) => {
    const el = find(e)
    if (el) show(el)
  })
  root.addEventListener('focusout', hide)
}

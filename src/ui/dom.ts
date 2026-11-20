/** Petits utilitaires DOM sans framework. */
export function html<T extends HTMLElement = HTMLElement>(markup: string): T {
  const t = document.createElement('template')
  t.innerHTML = markup.trim()
  return t.content.firstElementChild as T
}

export function $<T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T {
  const el = root.querySelector<T>(sel)
  if (!el) throw new Error(`Élément introuvable : ${sel}`)
  return el
}

export const fmt = (v: number, digits = 1, width = 6) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(digits).padStart(width - 1, '0')

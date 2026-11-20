/** Empreinte courte et stable d'un texte (FNV-1a 32 bits) : nomme les fichiers de voix enregistrée. */
export function textKey(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim()
  let h = 0x811c9dc5
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

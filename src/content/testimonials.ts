/**
 * Témoignages (chapitre 9, dernière étape)
 * ------------------------------------------------------------------
 * À remplir UNIQUEMENT avec de vrais témoignages, recueillis avec le
 * consentement écrit des personnes (prénom modifié si elles le souhaitent).
 * Ne jamais inventer de témoignage. Tant que la liste est vide, la section
 * n'apparaît pas.
 */
export interface Testimonial {
  /** prénom ou pseudonyme choisi par la personne */
  name: string
  /** âge au moment du diagnostic, facultatif */
  age?: number
  quote: string
  /** fichier audio facultatif dans public/audio/temoignages/ */
  audio?: string
  consent: true
}

export const TESTIMONIALS: Testimonial[] = []

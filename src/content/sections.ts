/** Parcours éducatif. `ready` passe à true à mesure que les chapitres sont livrés. */
export interface Section {
  id: string
  index: number
  title: string
  ready: boolean
}

export const SECTIONS: Section[] = [
  { id: 'anatomie', index: 1, title: 'Anatomie du sein normal', ready: true },
  { id: 'formation', index: 2, title: 'Comment le cancer apparaît', ready: true },
  { id: 'types', index: 3, title: 'Types de cancer', ready: true },
  { id: 'stades', index: 4, title: 'Propagation et stades', ready: true },
  { id: 'comparaison', index: 5, title: 'Sain / malade', ready: true },
  { id: 'signes', index: 6, title: "Signes d'alerte", ready: true },
  { id: 'prevention', index: 7, title: 'Prévention et dépistage', ready: true },
  { id: 'quiz', index: 8, title: 'Quiz', ready: true },
  { id: 'soins', index: 9, title: 'Parcours de soins', ready: true },
]

/** Sous-titres de l'intro cinématique (t en secondes depuis le début). */
export const INTRO_NARRATION: { t: number; text: string }[] = [
  { t: 0.2, text: 'Initialisation du scanner…' },
  { t: 1.2, text: 'Acquisition du torse, coupes axiales de 1 mm.' },
  { t: 4.4, text: 'Région d’intérêt : sein gauche et paroi thoracique.' },
  { t: 7.2, text: 'Reconstruction de surface : peau, aréole et mamelon.' },
  { t: 9.6, text: 'Survolez ou touchez une structure pour l’identifier, ou activez la vue éclatée.' },
]

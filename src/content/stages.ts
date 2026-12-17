/**
 * Chapitre 4 : stades du cancer du sein (classification TNM simplifiée, AJCC / UICC).
 * Version pédagogique : le stade réel combine aussi la biologie de la tumeur.
 */
export interface Stage {
  index: number
  roman: string
  tnm: string
  title: string
  text: string
  note?: { label: string; text: string; tone?: 'info' | 'hope' | 'alert' }
}

export const STAGES: Stage[] = [
  {
    index: 0,
    roman: '0',
    tnm: 'Tis · N0 · M0',
    title: 'Carcinome in situ',
    text: 'Les cellules anormales restent dans le canal (ou le lobule). Aucun ganglion n’est atteint, aucune métastase.',
    note: { label: 'Pronostic', text: 'Excellent : à ce stade, la guérison est la règle.', tone: 'hope' },
  },
  {
    index: 1,
    roman: 'I',
    tnm: 'T1 · N0 · M0',
    title: 'Petite tumeur infiltrante',
    text: 'La tumeur mesure 2 cm au plus et les ganglions ne sont pas atteints (ou seulement par quelques cellules isolées).',
    note: { label: 'Dépistage', text: 'C’est le stade que le dépistage permet le plus souvent de détecter.', tone: 'hope' },
  },
  {
    index: 2,
    roman: 'II',
    tnm: 'T0-1 · N1, T2 · N0-1 ou T3 · N0',
    title: 'Tumeur plus grande ou ganglions proches',
    text: 'La tumeur mesure entre 2 et 5 cm, avec ou sans 1 à 3 ganglions de l’aisselle atteints ; ou elle est plus petite mais 1 à 3 ganglions sont atteints ; ou elle dépasse 5 cm sans ganglion atteint.',
  },
  {
    index: 3,
    roman: 'III',
    tnm: 'T3 · N1, T4 ou N2-3 · M0',
    title: 'Cancer localement avancé',
    text: 'La tumeur dépasse 5 cm avec des ganglions atteints, ou au moins 4 ganglions sont touchés (aisselle, au-dessus de la clavicule, le long du sternum), ou la tumeur atteint la peau ou la paroi thoracique.',
  },
  {
    index: 4,
    roman: 'IV',
    tnm: 'tout T · tout N · M1',
    title: 'Cancer métastatique',
    text: 'Des cellules se sont fixées à distance du sein : os, poumons, foie, cerveau, quelle que soit la taille de la tumeur.',
    note: { label: 'Aujourd’hui', text: 'Des traitements existent aussi à ce stade : ils permettent de contrôler la maladie, souvent pendant des années.', tone: 'info' },
  },
]

export const STAGE_DISCLAIMER = 'Le stade guide le choix du traitement, mais chaque situation est unique : seule l’équipe médicale peut l’établir.'

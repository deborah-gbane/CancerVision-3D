/**
 * Contenus des chapitres 5 à 8.
 * Sources : INCa (dépistage organisé, signes d'alerte, facteurs de risque),
 * HAS (examen clinique annuel dès 25 ans), Ligue contre le cancer.
 */

/* ---------- 5. Comparaison ---------- */
export const COMPARE_ROWS: [string, string, string][] = [
  ['Taille', 'Glande normale, pas de masse', 'Masse d’environ 4 cm'],
  ['Forme', 'Lobes réguliers', 'Contours irréguliers, prolongements (spicules)'],
  ['Consistance', 'Souple, mobile', 'Dure, peu mobile, accrochée aux tissus'],
  ['Peau', 'Lisse', 'Peut se creuser ou prendre un aspect de peau d’orange'],
  ['Ganglions', 'Souples, moins de 1 cm', 'Augmentés de volume, durs'],
]

/* ---------- 6. Signes d'alerte ---------- */
export type SignId = 'lump' | 'dimple' | 'nipple' | 'discharge' | 'orange' | 'redness' | 'node' | 'shape' | 'wound'
export interface WarningSign {
  id: SignId
  icon: string
  title: string
  text: string
}
export const SIGNS: WarningSign[] = [
  { id: 'lump', icon: '●', title: 'Une boule ou un épaississement', text: 'Une masse dure, souvent indolore, dans le sein ou près de l’aisselle, qui ne disparaît pas après les règles.' },
  { id: 'dimple', icon: '◡', title: 'Une fossette, une peau qui se creuse', text: 'La tumeur tire sur les ligaments de Cooper et rétracte la peau, surtout visible bras levés.' },
  { id: 'nipple', icon: '◎', title: 'Un mamelon qui se rétracte', text: 'Un mamelon qui rentre vers l’intérieur ou change de direction, alors qu’il ne l’était pas auparavant.' },
  { id: 'discharge', icon: '💧', title: 'Un écoulement du mamelon', text: 'Un écoulement spontané, d’un seul côté, clair ou teinté de sang, en dehors de l’allaitement.' },
  { id: 'orange', icon: '⁘', title: 'Une peau d’orange', text: 'La peau s’épaissit et se creuse de petits pores, comme une écorce d’orange.' },
  { id: 'redness', icon: '♨', title: 'Un sein chaud, gonflé, rouge ou violacé', text: 'Une zone étendue, chaude, qui ne passe pas rapidement doit faire consulter vite (forme inflammatoire possible). Sur une peau noire, elle paraît souvent violacée ou plus foncée que le reste, pas rouge : fiez-vous aussi à la chaleur, au gonflement et à la comparaison avec l’autre sein.' },
  { id: 'node', icon: '⬤', title: 'Un ganglion sous le bras', text: 'Une petite boule dure et persistante dans l’aisselle ou au-dessus de la clavicule.' },
  { id: 'shape', icon: '◐', title: 'Un changement de forme ou de taille', text: 'Un sein qui change de volume ou de contour, une asymétrie nouvelle.' },
  { id: 'wound', icon: '✚', title: 'Une plaie ou des croûtes', text: 'Une plaie du sein qui ne guérit pas, des croûtes ou un eczéma du mamelon, d’un seul côté. C’est parfois la maladie de Paget du mamelon.' },
]
export const SIGNS_NOTE =
  'La plupart de ces signes ont une cause bénigne (kyste, infection, variation hormonale). Mais tout changement doit être montré à un médecin, sans attendre le prochain rendez-vous. Pendant la grossesse et l’allaitement aussi : une boule qui persiste ou un sein rouge et chaud qui ne s’améliore pas vite avec le traitement doit être examiné.'

/* ---------- 7. Prévention et dépistage ---------- */
export type PalpationPattern = 'circular' | 'vertical' | 'radial'
export const PALPATION_PATTERNS: { id: PalpationPattern; label: string }[] = [
  { id: 'circular', label: 'Circulaire' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'radial', label: 'Radial' },
]
export const PALPATION_STEPS = [
  'Devant un miroir, bras le long du corps puis levés : observez la forme, la peau et les mamelons.',
  'Avec la pulpe de trois doigts, palpez tout le sein en petits cercles, en appuyant légèrement puis plus fort.',
  'Suivez toujours le même parcours (cercles, bandes verticales ou rayons) pour ne rien oublier, jusqu’à l’aisselle.',
  'Pressez doucement le mamelon pour vérifier l’absence d’écoulement.',
]
export const PALPATION_NOTE =
  'L’autopalpation n’est pas un examen de dépistage : elle aide à connaître ses seins et à repérer un changement. Elle ne remplace ni l’examen par un professionnel ni la mammographie.'

export const RISK_FACTORS: { icon: string; title: string; text: string; kind: 'protect' | 'risk' | 'fixed' }[] = [
  { icon: '🏃', title: 'Activité physique', text: 'Bouger régulièrement (au moins 30 minutes par jour) diminue le risque.', kind: 'protect' },
  { icon: '🍷', title: 'Alcool', text: 'Le risque augmente dès un verre par jour, quel que soit l’alcool.', kind: 'risk' },
  { icon: '🚭', title: 'Tabac', text: 'Le tabac augmente le risque de nombreux cancers, dont celui du sein.', kind: 'risk' },
  { icon: '⚖️', title: 'Poids', text: 'Le surpoids après la ménopause augmente le risque.', kind: 'risk' },
  { icon: '🤱', title: 'Allaitement', text: 'Allaiter réduit légèrement le risque.', kind: 'protect' },
  { icon: '💊', title: 'Traitement hormonal de la ménopause', text: 'Il augmente un peu le risque : à discuter avec son médecin.', kind: 'risk' },
  { icon: '🎂', title: 'Âge', text: 'Le risque augmente avec l’âge, mais on peut être touchée jeune : en Côte d’Ivoire, l’âge moyen des femmes malades est de 44 ans (PNLCa).', kind: 'fixed' },
  { icon: '🧬', title: 'Antécédents familiaux, génétique', text: 'Une mutation BRCA1/2 ou plusieurs cas dans la famille justifient un suivi adapté.', kind: 'fixed' },
]

export type Country = 'ci' | 'fr'
export type Advice = { tone: 'cyan' | 'gold' | 'red'; text: string }
type ScreeningRow = { from: number; to: number; title: string; text: string; tone: Advice['tone'] }
const CLINICAL: ScreeningRow = { from: 25, to: 80, title: 'Examen clinique', text: 'Dès 25 ans, une palpation des seins par un médecin ou une sage-femme, une fois par an.', tone: 'cyan' }
/* Côte d'Ivoire : âges donnés par le directeur du PNLCa (Afrik.com, oct. 2026) ; le plan national 2022-2025 vise la mammographie chez les femmes de 40 ans et plus. */
export const SCREENING: Record<Country, ScreeningRow[]> = { ci: [
  CLINICAL,
  { from: 40, to: 80, title: 'Mammographie', text: 'À partir de 40 à 45 ans. N’attendez pas une invitation : demandez-la à votre médecin ou à votre centre de santé, qui fixera le rythme avec vous.', tone: 'gold' },
  { from: 25, to: 80, title: 'Risque élevé', text: 'Mutation génétique connue, ou plusieurs cas dans la famille : parlez-en tôt à un médecin, le suivi commence souvent plus jeune.', tone: 'red' },
], fr: [
  CLINICAL,
  { from: 50, to: 74, title: 'Dépistage organisé', text: 'De 50 à 74 ans, mammographie et examen clinique tous les 2 ans, sur invitation, pris en charge à 100 %.', tone: 'gold' },
  { from: 30, to: 80, title: 'Risque élevé', text: 'En cas de prédisposition génétique ou d’antécédents, suivi spécifique (souvent IRM) dès 30 ans, à organiser avec un médecin.', tone: 'red' },
] }
export const SCREENING_NOTE = 'Quel que soit l’âge, un signe inhabituel justifie de consulter sans attendre le prochain dépistage.'

/* ---------- 8. Quiz ---------- */
export type QuizQuestion =
  | { kind: 'pick'; prompt: string; answer: string; explain: string }
  | { kind: 'choice'; prompt: string; choices: string[]; answer: number; explain: string }

export const QUIZ: QuizQuestion[] = [
  { kind: 'pick', prompt: 'Cliquez sur les canaux galactophores.', answer: 'L5', explain: 'Les canaux conduisent le lait des lobules jusqu’au mamelon.' },
  {
    kind: 'choice',
    prompt: 'Où débutent la majorité des cancers du sein ?',
    choices: ['Dans le muscle pectoral', 'Dans les cellules des canaux', 'Dans la peau', 'Dans les côtes'],
    answer: 1,
    explain: 'Environ 7 à 8 cancers du sein sur 10 naissent dans les cellules qui tapissent les canaux.',
  },
  {
    kind: 'choice',
    prompt: 'Que signifie « carcinome in situ » ?',
    choices: ['Le cancer a atteint les ganglions', 'Les cellules n’ont pas franchi la membrane basale', 'Le cancer est inflammatoire', 'La tumeur mesure plus de 5 cm'],
    answer: 1,
    explain: 'In situ = « en place » : les cellules anormales restent dans le canal ou le lobule.',
  },
  { kind: 'pick', prompt: 'Cliquez sur les ganglions lymphatiques de l’aisselle.', answer: 'L6', explain: 'Ce sont les premiers relais du drainage du sein, d’où leur examen lors du bilan.' },
  {
    kind: 'choice',
    prompt: 'Lequel de ces signes doit faire consulter ?',
    choices: ['Une fossette sur la peau', 'Un mamelon qui se rétracte', 'Une peau d’orange', 'Tous ces signes'],
    answer: 3,
    explain: 'Tout changement du sein doit être montré à un médecin, même si la cause est le plus souvent bénigne.',
  },
  {
    kind: 'choice',
    prompt: 'En Côte d’Ivoire, à partir de quel âge la mammographie est-elle conseillée ?',
    choices: ['Dès 18 ans', 'À partir de 40 à 45 ans', 'Après 65 ans seulement', 'Uniquement si l’on a mal'],
    answer: 1,
    explain: 'Le directeur du PNLCa la conseille à partir de 40 à 45 ans, avec une consultation chaque année dès 25 ans. En France, le dépistage organisé va de 50 à 74 ans.',
  },
  {
    kind: 'choice',
    prompt: 'Une boule dans le sein est toujours un cancer.',
    choices: ['Vrai', 'Faux'],
    answer: 1,
    explain: 'Faux : la plupart des boules sont bénignes (kystes, adénofibromes), mais il faut toujours consulter pour le vérifier.',
  },
  {
    kind: 'choice',
    prompt: 'Que veut dire « triple négatif » ?',
    choices: ['Trois tumeurs dans le même sein', 'Ni récepteurs hormonaux, ni excès de HER2', 'Trois ganglions atteints', 'Un dépistage négatif trois fois'],
    answer: 1,
    explain: 'Les cellules n’ont ni récepteurs aux œstrogènes, ni à la progestérone, ni excès de HER2.',
  },
]

/* ---------- 7 bis. Mon dépistage : PNLCa pour la Côte d'Ivoire, HAS / INCa pour la France ---------- */
export interface ScreeningProfile {
  age: number
  family: boolean
  brca: boolean
  chestRadiation: boolean
  personal: boolean
}

export function screeningAdvice(p: ScreeningProfile, country: Country): Advice[] {
  const out: Advice[] = [], ci = country === 'ci'
  const a = p.age
  if (p.brca) {
    out.push({ tone: 'red', text: ci ? 'Mutation génétique connue : il faut un suivi spécialisé, plus tôt et plus fréquent. Demandez à votre médecin de vous orienter vers un CHU ou le CNRAO.' : 'Mutation génétique connue : suivi spécialisé, avec examen clinique tous les 6 mois dès 20 ans, puis IRM et mammographie chaque année dès 30 ans, organisé par une équipe d’oncogénétique.' })
  }
  if (p.personal) out.push({ tone: 'red', text: 'Antécédent personnel de cancer du sein : le suivi est défini par votre équipe de soins, en général une mammographie chaque année.' })
  if (p.chestRadiation) out.push({ tone: 'red', text: 'Radiothérapie du thorax pendant l’enfance ou la jeunesse : surveillance renforcée (IRM et mammographie) à partir de 8 ans après le traitement, à organiser avec votre médecin.' })
  if (p.family && !p.brca) out.push({ tone: 'gold', text: 'Antécédents familiaux : parlez-en à votre médecin. Selon le nombre de cas et leur âge, un suivi plus précoce peut être proposé.' })
  const high = p.brca || p.personal || p.chestRadiation
  if (!high) {
    if (a < 25) out.push({ tone: 'cyan', text: 'Avant 25 ans : pas d’examen de dépistage. Apprenez à connaître vos seins et consultez en cas de changement.' })
    else if (ci) {
      out.push({ tone: 'cyan', text: 'Une consultation chaque année, avec un examen des seins par un médecin ou une sage-femme.' })
      if (a >= 40) out.push({ tone: 'gold', text: a <= 74 ? 'La mammographie est conseillée à partir de 40 à 45 ans : parlez-en à votre médecin, qui fixera le rythme avec vous.' : 'Après 74 ans, l’intérêt d’une mammographie se décide avec votre médecin.' })
      else if (a >= 30) out.push({ tone: 'cyan', text: 'Autopalpation conseillée à partir de 30 ans, en plus de la consultation.' })
    } else if (a < 50) out.push({ tone: 'cyan', text: 'Un examen clinique des seins par un médecin ou une sage-femme, une fois par an.' })
    else if (a <= 74) {
      out.push({ tone: 'gold', text: 'Dépistage organisé : mammographie et examen clinique tous les 2 ans, sur invitation par courrier, pris en charge à 100 % sans avance de frais.' })
      out.push({ tone: 'cyan', text: 'Entre deux mammographies, un examen clinique annuel reste recommandé.' })
    } else out.push({ tone: 'cyan', text: 'Après 74 ans, le dépistage organisé s’arrête : le suivi se décide avec votre médecin.' })
  }
  return out
}
export const SCREENING_FORM_NOTE: Record<Country, string> = {
  ci: 'Âges conseillés par le directeur du PNLCa (octobre 2026). Ces indications générales ne remplacent pas l’avis de votre médecin. Aucune donnée n’est enregistrée ni envoyée.',
  fr: 'Indications générales issues des recommandations françaises (HAS, INCa). Elles ne remplacent pas l’avis de votre médecin. Aucune donnée n’est enregistrée ni envoyée.',
}

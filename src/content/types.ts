/**
 * Chapitre 3 : principaux types de cancer du sein.
 * Fréquences arrondies, d'après l'INCa et la classification OMS des tumeurs du sein.
 */
export type CancerTypeId = 'ccis' | 'cci' | 'cli' | 'inflam' | 'tn'

export interface CancerType {
  id: CancerTypeId
  index: number
  name: string
  short: string
  origin: string
  frequency: string
  text: string
  key: { label: string; text: string; tone?: 'info' | 'hope' | 'alert' }
}

export const CANCER_TYPES: CancerType[] = [
  {
    id: 'ccis',
    index: 1,
    name: 'Carcinome canalaire in situ',
    short: 'Canalaire in situ',
    origin: 'Canaux galactophores',
    frequency: '≈ 15 à 20 % des cancers diagnostiqués',
    text: 'Les cellules anormales remplissent le canal sans franchir la membrane basale. Ce n’est pas encore un cancer infiltrant : il ne peut pas donner de métastases à ce stade.',
    key: { label: 'Bon à savoir', text: 'Il est souvent découvert par le dépistage, grâce à de petites calcifications visibles à la mammographie. Traité, il se guérit dans la très grande majorité des cas.', tone: 'hope' },
  },
  {
    id: 'cci',
    index: 2,
    name: 'Carcinome canalaire infiltrant',
    short: 'Canalaire infiltrant',
    origin: 'Canaux galactophores',
    frequency: '≈ 7 à 8 cancers infiltrants sur 10',
    text: 'C’est la forme la plus fréquente (dite « de type non spécifique »). Les cellules ont traversé la membrane basale et forment une masse compacte dans le tissu voisin, qui attire de nouveaux vaisseaux.',
    key: { label: 'Comment on le repère', text: 'Souvent une boule ferme, aux contours irréguliers, palpable ou visible à la mammographie et à l’échographie.' },
  },
  {
    id: 'cli',
    index: 3,
    name: 'Carcinome lobulaire infiltrant',
    short: 'Lobulaire',
    origin: 'Lobules (glande)',
    frequency: '≈ 10 à 15 % des cancers infiltrants',
    text: 'Il naît dans les lobules. Ses cellules ont perdu une protéine d’adhérence (l’E-cadhérine) : elles ne restent pas groupées et s’infiltrent une à une, « en file indienne », entre les fibres du tissu.',
    key: { label: 'Particularité', text: 'Parce qu’il forme rarement une boule nette, il peut être plus difficile à sentir et à voir en mammographie. L’IRM aide parfois à en préciser l’étendue.' },
  },
  {
    id: 'inflam',
    index: 4,
    name: 'Cancer du sein inflammatoire',
    short: 'Inflammatoire',
    origin: 'Vaisseaux lymphatiques de la peau',
    frequency: 'Rare : ≈ 1 à 5 % des cancers du sein',
    text: 'Des cellules cancéreuses bouchent les petits vaisseaux lymphatiques de la peau. Le sein devient rouge, chaud et gonflé, avec un aspect de « peau d’orange », souvent en quelques semaines, parfois sans boule palpable.',
    key: { label: 'À ne pas confondre', text: 'Ce n’est pas une infection : des signes qui ne s’améliorent pas rapidement sous traitement doivent faire consulter sans attendre.', tone: 'alert' },
  },
  {
    id: 'tn',
    index: 5,
    name: 'Cancer triple négatif',
    short: 'Triple négatif',
    origin: 'Profil biologique des cellules',
    frequency: '≈ 15 % en Europe, plus fréquent en Afrique de l’Ouest',
    text: 'C’est un profil, pas un lieu d’origine. Les cellules n’ont ni récepteurs aux œstrogènes (RE), ni récepteurs à la progestérone (RP), ni excès de la protéine HER2. L’hormonothérapie et les traitements anti-HER2 ne sont donc pas efficaces.',
    key: { label: 'Traitements', text: 'Chimiothérapie, et selon les cas immunothérapie ou thérapies ciblées récentes. Il est plus fréquent chez les femmes jeunes, en Afrique de l’Ouest, et en cas de mutation BRCA1.' },
  },
]

/** Profils moléculaires comparés dans la vue « récepteurs ». */
export type ReceptorProfile = 'luminal' | 'her2' | 'tn'
export const RECEPTOR_PROFILES: { id: ReceptorProfile; label: string; text: string }[] = [
  { id: 'luminal', label: 'Hormonosensible', text: 'RE+ / RP+ / HER2 normal : le plus fréquent (environ 7 cas sur 10 en Europe, moins en Afrique de l’Ouest), sensible à l’hormonothérapie.' },
  { id: 'her2', label: 'HER2+', text: 'Excès de récepteurs HER2 à la surface (environ 15 % des cas) : traité par des anti-HER2.' },
  { id: 'tn', label: 'Triple négatif', text: 'Aucun des trois récepteurs : ni RE, ni RP, ni excès de HER2.' },
]

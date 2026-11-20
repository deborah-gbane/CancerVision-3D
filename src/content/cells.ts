/**
 * Microscope à cellule (chapitres 2 et 3) : fiche de chaque cellule que l'on
 * peut pointer, saisir et faire tourner. Contenu éducatif, à faire relire
 * par un professionnel de santé (voir docs/CONTENU_A_RELIRE.md).
 */
export type CellType =
  | 'normal'
  | 'myo'
  | 'daughter'
  | 'mutated'
  | 'hyper'
  | 'atypical'
  | 'insitu'
  | 'invasive'
  | 'migrant'
  | 'acinar'
  | 'lobular'
  | 'adipocyte'
  | 'vessel'
  | 'receptor'

export interface CellFeature {
  /** couleur de la pastille = couleur de la partie dans le modèle 3D */
  color: string
  label: string
  text: string
}

export interface CellInfo {
  name: string
  /** une ligne : ce que c'est */
  tag: string
  /** l'état de la cellule, pour la pastille de la fiche */
  status: 'sain' | 'alerte' | 'cancer' | 'autre'
  text: string
  features: CellFeature[]
  /** comparaison possible avec une cellule saine */
  compare?: boolean
}

const MEMBRANE = (t: string): CellFeature => ({ color: '#F49AC1', label: 'Membrane', text: t })
const NUCLEUS = (t: string): CellFeature => ({ color: '#7B5BFF', label: 'Noyau', text: t })
const MITO: CellFeature = { color: '#FF9F6B', label: 'Mitochondries', text: 'Les « centrales énergétiques » de la cellule.' }

export const CELLS: Record<CellType, CellInfo> = {
  normal: {
    name: 'Cellule épithéliale du canal',
    tag: 'Cellule saine qui tapisse l’intérieur du canal',
    status: 'sain',
    text: 'Elle borde le canal galactophore, bien alignée avec ses voisines. Elle se divise seulement quand il le faut, et s’élimine quand elle est trop âgée.',
    features: [
      MEMBRANE('Lisse et régulière, solidement accrochée aux cellules voisines.'),
      NUCLEUS('Petit, rond, à la chromatine fine : l’ADN y est protégé.'),
      MITO,
    ],
  },
  myo: {
    name: 'Cellule myoépithéliale',
    tag: 'La couche contractile autour du canal',
    status: 'sain',
    text: 'Allongée, elle entoure le canal comme une gaine. Ses fibres se contractent pour faire avancer le lait pendant l’allaitement. Avec la membrane basale, elle forme une barrière.',
    features: [
      { color: '#3DFFA8', label: 'Fibres contractiles', text: 'Des filaments qui raccourcissent la cellule, comme un muscle.' },
      NUCLEUS('Allongé, dans le sens de la cellule.'),
    ],
  },
  daughter: {
    name: 'Cellule qui se divise',
    tag: 'Division normale et contrôlée',
    status: 'sain',
    text: 'Une cellule copie son ADN puis se partage en deux cellules filles identiques. Dans un tissu sain, ce renouvellement est équilibré : autant de cellules naissent que de cellules disparaissent.',
    features: [
      MEMBRANE('Elle s’étrangle au milieu pour séparer les deux cellules.'),
      NUCLEUS('Deux noyaux : chacun reçoit une copie complète de l’ADN.'),
    ],
  },
  mutated: {
    name: 'Cellule mutée',
    tag: 'L’ADN a subi une erreur',
    status: 'alerte',
    text: 'Elle ressemble encore à une cellule normale, mais une mutation touche un gène qui contrôle la division ou la réparation de l’ADN (par exemple BRCA1 ou BRCA2). Le plus souvent, la cellule répare l’erreur ou s’élimine.',
    features: [
      { color: '#FF2E4D', label: 'Gène muté', text: 'Une petite zone de l’ADN est altérée : le « frein » de la division fonctionne moins bien.' },
      NUCLEUS('Encore normal en apparence.'),
      MEMBRANE('Encore régulière.'),
    ],
    compare: true,
  },
  hyper: {
    name: 'Cellule en surnombre',
    tag: 'Hyperplasie : trop de cellules',
    status: 'alerte',
    text: 'La cellule se divise un peu trop : plusieurs couches de cellules s’empilent dans le canal. Les cellules restent d’aspect presque normal. Ce n’est pas un cancer.',
    features: [
      NUCLEUS('Un peu plus gros, encore régulier.'),
      MEMBRANE('Les cellules se serrent les unes contre les autres.'),
      MITO,
    ],
    compare: true,
  },
  atypical: {
    name: 'Cellule atypique',
    tag: 'Atypie : la forme se dérègle',
    status: 'alerte',
    text: 'La cellule perd sa forme régulière. Ces anomalies se voient au microscope lors d’une biopsie. Ce n’est pas encore un cancer, mais une surveillance est recommandée.',
    features: [
      NUCLEUS('Plus gros, plus sombre, de forme irrégulière.'),
      { color: '#B0124A', label: 'Nucléole', text: 'Plus visible : la cellule fabrique beaucoup de protéines.' },
      MEMBRANE('Contour moins régulier.'),
    ],
    compare: true,
  },
  insitu: {
    name: 'Cellule cancéreuse in situ',
    tag: 'Cancer « sur place », dans le canal',
    status: 'cancer',
    text: 'Elle se divise sans contrôle et remplit le canal, mais elle ne traverse pas la membrane basale. À ce stade, elle ne peut pas donner de métastases. Traité, le carcinome in situ guérit dans la très grande majorité des cas.',
    features: [
      NUCLEUS('Gros et sombre : il prend une grande place dans la cellule.'),
      { color: '#B0124A', label: 'Nucléoles', text: 'Souvent plusieurs, bien visibles.' },
      { color: '#4A2A8A', label: 'Chromatine', text: 'L’ADN forme des amas irréguliers.' },
      MEMBRANE('Irrégulière, déformée.'),
    ],
    compare: true,
  },
  invasive: {
    name: 'Cellule cancéreuse infiltrante',
    tag: 'Elle a franchi la membrane basale',
    status: 'cancer',
    text: 'Elle s’est échappée du canal par une brèche de la membrane basale et envahit le tissu voisin. Elle émet des prolongements pour avancer entre les fibres et les cellules graisseuses.',
    features: [
      { color: '#FF2E4D', label: 'Prolongements', text: 'Des « pieds » (pseudopodes) qui lui permettent de se déplacer.' },
      NUCLEUS('Gros, sombre, irrégulier.'),
      { color: '#B0124A', label: 'Nucléoles', text: 'Multiples et proéminents.' },
    ],
    compare: true,
  },
  migrant: {
    name: 'Cellule qui migre',
    tag: 'Vers les vaisseaux : le risque de métastase',
    status: 'cancer',
    text: 'Certaines cellules infiltrantes se détachent et rejoignent les vaisseaux sanguins ou lymphatiques. Elles peuvent alors s’installer ailleurs dans le corps : c’est une métastase. C’est pour cela que le dépistage précoce compte tant.',
    features: [
      { color: '#FF2E4D', label: 'Prolongements', text: 'Très mobiles : la cellule rampe et se faufile.' },
      MEMBRANE('Elle a perdu ses attaches avec ses voisines.'),
      NUCLEUS('Gros et irrégulier.'),
    ],
    compare: true,
  },
  acinar: {
    name: 'Cellule du lobule',
    tag: 'Elle tapisse les acini, où le lait est produit',
    status: 'sain',
    text: 'Le lobule est formé de petits sacs, les acini. Leurs cellules fabriquent le lait pendant l’allaitement. Au repos, elles forment une couche régulière autour d’une cavité.',
    features: [
      MEMBRANE('Régulière, accrochée aux voisines par une protéine « colle », l’E-cadhérine.'),
      NUCLEUS('Petit et rond.'),
      MITO,
    ],
  },
  lobular: {
    name: 'Cellule cancéreuse lobulaire',
    tag: 'Petite, ronde, et sans « colle »',
    status: 'cancer',
    text: 'Elle a perdu l’E-cadhérine, la protéine qui colle les cellules entre elles. Les cellules se détachent et s’infiltrent une par une, « en file indienne ». Ce cancer forme rarement une boule nette, il est parfois plus difficile à repérer.',
    features: [
      { color: '#FFC857', label: 'E-cadhérine perdue', text: 'Plus d’attaches : la cellule reste isolée.' },
      NUCLEUS('Petit, rond et assez régulier : différent du cancer canalaire.'),
      MEMBRANE('Ronde, lisse.'),
    ],
    compare: true,
  },
  adipocyte: {
    name: 'Adipocyte (cellule graisseuse)',
    tag: 'Le tissu qui donne son volume au sein',
    status: 'autre',
    text: 'Presque toute la cellule est occupée par une grosse goutte de graisse. Le noyau est repoussé et aplati contre la membrane. Avec l’âge, la graisse remplace une partie de la glande.',
    features: [
      { color: '#FFD98A', label: 'Goutte de graisse', text: 'Une réserve d’énergie qui occupe presque toute la cellule.' },
      NUCLEUS('Aplati sur le bord.'),
    ],
  },
  vessel: {
    name: 'Vaisseau sanguin',
    tag: 'Néo-angiogenèse : la tumeur se nourrit',
    status: 'cancer',
    text: 'La tumeur envoie des signaux qui font pousser de nouveaux vaisseaux vers elle. Ils lui apportent oxygène et nutriments, et peuvent servir de chemin aux cellules qui migrent. Certains traitements bloquent ce phénomène.',
    features: [
      { color: '#FF3B4E', label: 'Globules rouges', text: 'Ils transportent l’oxygène.' },
      { color: '#FF9EC4', label: 'Paroi', text: 'Une fine couche de cellules endothéliales.' },
    ],
  },
  receptor: {
    name: 'Cellule tumorale et ses récepteurs',
    tag: 'Ce qui guide le choix du traitement',
    status: 'cancer',
    text: 'Le laboratoire recherche des récepteurs sur les cellules de la tumeur. Les récepteurs hormonaux (RE, RP) indiquent qu’une hormonothérapie peut agir. Beaucoup de HER2 en surface oriente vers une thérapie ciblée anti-HER2. Sans aucun des trois, on parle de cancer « triple négatif ».',
    features: [
      { color: '#FFC857', label: 'HER2', text: 'Récepteurs à la surface de la membrane.' },
      { color: '#00E5FF', label: 'RE / RP', text: 'Récepteurs aux hormones, dans le noyau.' },
      NUCLEUS('Gros, typique d’une cellule cancéreuse.'),
    ],
  },
}

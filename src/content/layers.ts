/**
 * Contenu éducatif des couches du sein (de l'extérieur vers l'intérieur).
 * Les noms d'objets (`object`) sont ceux attendus dans le GLB Blender.
 * Sources générales : Institut National du Cancer (INCa), OMS, Ligue contre le cancer.
 */
export type LayerId = 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'L6' | 'L7' | 'L8'

export interface LayerInfo {
  id: LayerId
  index: number
  object: string
  name: string
  short: string
  color: string
  role: string
  fact: string
}

export const LAYERS: LayerInfo[] = [
  {
    id: 'L1',
    index: 1,
    object: 'L1_Peau',
    name: 'Peau, aréole et mamelon',
    short: 'Peau',
    color: '#E8B49C',
    role: "Enveloppe protectrice du sein. L'aréole contient de petites glandes (tubercules de Montgomery) et le mamelon réunit les orifices des canaux galactophores.",
    fact: "Un changement d'aspect de la peau (rougeur, aspect « peau d'orange ») ou un mamelon qui se rétracte doit amener à consulter.",
  },
  {
    id: 'L2',
    index: 2,
    object: 'L2_Adipeux',
    name: 'Tissu adipeux',
    short: 'Graisse',
    color: '#F3DE9A',
    role: 'La graisse entoure la glande et donne au sein l’essentiel de son volume et de sa forme.',
    fact: 'Avec l’âge, et surtout après la ménopause, la graisse remplace une partie de la glande : le sein devient moins dense et la mammographie plus facile à lire.',
  },
  {
    id: 'L3',
    index: 3,
    object: 'L3_Cooper',
    name: 'Ligaments de Cooper',
    short: 'Ligaments',
    color: '#E9F1FF',
    role: 'Fines cloisons fibreuses qui relient la glande à la peau et au muscle : elles soutiennent le sein.',
    fact: "Une tumeur peut tirer sur ces ligaments et creuser la peau (fossette) : c'est l'un des signes d'alerte.",
  },
  {
    id: 'L4',
    index: 4,
    object: 'L4_Lobes',
    name: 'Lobes et lobules',
    short: 'Lobules',
    color: '#FF7EB0',
    role: 'La glande compte 15 à 20 lobes, chacun formé de lobules en grappes qui produisent le lait.',
    fact: 'Le carcinome lobulaire infiltrant naît dans les lobules. Il représente environ 10 à 15 % des cancers du sein invasifs.',
  },
  {
    id: 'L5',
    index: 5,
    object: 'L5_Canaux',
    name: 'Canaux galactophores',
    short: 'Canaux',
    color: '#D9C8FF',
    role: 'Un réseau ramifié qui conduit le lait des lobules jusqu’au mamelon.',
    fact: 'La majorité des cancers du sein (environ 7 à 8 sur 10) débutent dans les cellules qui tapissent les canaux.',
  },
  {
    id: 'L6',
    index: 6,
    object: 'L6_Lymphe',
    name: 'Ganglions et vaisseaux lymphatiques',
    short: 'Lymphe',
    color: '#3DFFA8',
    role: 'La lymphe du sein est drainée surtout vers les ganglions de l’aisselle (axillaires), et en partie le long du sternum.',
    fact: 'Les ganglions axillaires sont le premier relais où des cellules cancéreuses peuvent se fixer. La biopsie du ganglion sentinelle permet de le vérifier.',
  },
  {
    id: 'L7',
    index: 7,
    object: 'L7_Vaisseaux',
    name: 'Vaisseaux sanguins',
    short: 'Vaisseaux',
    color: '#FF3B4E',
    role: 'Les artères (en rouge) apportent l’oxygène, surtout par les artères thoracique interne et thoracique latérale. Les veines (en bleu) le ramènent.',
    fact: 'Une tumeur fabrique ses propres vaisseaux pour se nourrir : c’est l’angiogenèse, étudiée au chapitre 2.',
  },
  {
    id: 'L8',
    index: 8,
    object: 'L8_Paroi',
    name: 'Muscle pectoral et cage thoracique',
    short: 'Paroi',
    color: '#D9475F',
    role: 'Le sein repose sur le muscle grand pectoral, lui-même posé sur les côtes qui protègent le cœur et les poumons.',
    fact: 'Le sein ne contient pas de muscle : sa tenue dépend de la peau et des ligaments de Cooper.',
  },
]

export const LAYER_BY_ID = Object.fromEntries(LAYERS.map((l) => [l.id, l])) as Record<LayerId, LayerInfo>

export const SOURCES = [
  { name: 'Institut National du Cancer', url: 'https://www.e-cancer.fr' },
  { name: 'Organisation mondiale de la santé', url: 'https://www.who.int/fr/news-room/fact-sheets/detail/breast-cancer' },
  { name: 'Ligue contre le cancer', url: 'https://www.ligue-cancer.net' },
]

export const DISCLAIMER = 'Outil éducatif, ne remplace pas un avis médical.'

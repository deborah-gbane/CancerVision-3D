/**
 * Chapitre 2 : formation du cancer, étape par étape.
 * Textes relus pour rester exacts et rassurants (sources : INCa, OMS, Ligue contre le cancer).
 */
export interface FormationStep {
  index: number
  title: string
  short: string
  text: string
  /** encadré complémentaire (facteurs, message clé) */
  note?: { label: string; text: string; tone?: 'info' | 'hope' }
}

export const FORMATION_STEPS: FormationStep[] = [
  {
    index: 1,
    title: 'Cellule normale',
    short: 'Normale',
    text: 'Dans le canal, les cellules épithéliales forment une seule couche régulière, posée sur la membrane basale. Leur noyau est rond et régulier. Chaque nouvelle cellule en remplace une qui s’élimine : la croissance est contrôlée.',
  },
  {
    index: 2,
    title: 'Mutation de l’ADN',
    short: 'Mutation',
    text: 'Une erreur apparaît dans l’ADN d’une cellule. Certaines touchent des gènes clés : BRCA1 et BRCA2, qui servent à réparer l’ADN, ou HER2, dont l’amplification accélère la division cellulaire.',
    note: {
      label: 'Facteurs de risque',
      text: 'Génétiques (mutations héréditaires : 5 à 10 % des cancers du sein), hormonaux (exposition aux œstrogènes), âge, environnement et mode de vie (alcool, tabac, sédentarité, surpoids).',
    },
  },
  {
    index: 3,
    title: 'Hyperplasie',
    short: 'Hyperplasie',
    text: 'La cellule mutée se divise sans frein. Ses descendantes s’empilent sur plusieurs couches, mais gardent un aspect presque normal. Une hyperplasie simple n’est pas un cancer.',
  },
  {
    index: 4,
    title: 'Atypie',
    short: 'Atypie',
    text: 'Les cellules deviennent irrégulières : formes variées, noyaux plus gros et plus sombres, organisation perdue. On parle d’hyperplasie atypique, une lésion à risque qui est surveillée de près.',
  },
  {
    index: 5,
    title: 'Carcinome in situ',
    short: 'In situ',
    text: 'Les cellules anormales remplissent le canal, mais la membrane basale (en or) reste intacte : elles ne sont pas sorties du canal. Ce stade est souvent repéré à la mammographie.',
    note: { label: 'Bon à savoir', text: 'Pris en charge à ce stade, le carcinome canalaire in situ se guérit dans la très grande majorité des cas.', tone: 'hope' },
  },
  {
    index: 6,
    title: 'Carcinome invasif',
    short: 'Invasif',
    text: 'La membrane basale se rompt. Des cellules quittent le canal et envahissent le tissu adipeux voisin : le cancer devient infiltrant (invasif).',
  },
  {
    index: 7,
    title: 'Angiogenèse',
    short: 'Angiogenèse',
    text: 'Au-delà de 1 à 2 mm, la tumeur manque d’oxygène. Elle libère des signaux (VEGF) qui font pousser de nouveaux vaisseaux vers elle : ils la nourrissent et lui ouvrent une voie vers la circulation.',
  },
  {
    index: 8,
    title: 'Métastase',
    short: 'Métastase',
    text: 'Des cellules passent dans les vaisseaux lymphatiques et atteignent d’abord les ganglions de l’aisselle. Elles peuvent ensuite gagner la circulation sanguine et se fixer à distance : os, poumons, foie, cerveau.',
    note: { label: 'Pourquoi dépister', text: 'Détecté tôt, un cancer du sein se guérit dans 9 cas sur 10. Le dépistage permet de l’arrêter bien avant cette étape.', tone: 'hope' },
  },
]

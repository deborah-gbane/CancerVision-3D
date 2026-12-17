/**
 * Chapitre 9 : parcours de soins. Sources : CNRAO (coût des médicaments, CICG oct. 2025), INCa (parcours de soins,
 * dispositif d'annonce, RCP, PPS), Ligue contre le cancer.
 */
export type CareStepId = 'consult' | 'imaging' | 'biopsy' | 'rcp' | 'surgery' | 'radio' | 'treatments' | 'followup'

export interface CareStep {
  id: CareStepId
  title: string
  short: string
  text: string
  note?: { label: string; text: string; tone?: 'info' | 'hope' }
}

export const CARE_STEPS: CareStep[] = [
  { id: 'consult', title: 'La consultation', short: 'Consultation', text: 'Après un signe inhabituel ou une mammographie de dépistage anormale, le médecin examine les seins et les aisselles, et prescrit les examens nécessaires.' },
  { id: 'imaging', title: 'Le bilan d’imagerie', short: 'Imagerie', text: 'Mammographie, échographie, parfois IRM : ces examens précisent la taille, la forme et la localisation de l’anomalie.' },
  {
    id: 'biopsy',
    title: 'La biopsie',
    short: 'Biopsie',
    text: 'Sous anesthésie locale et guidée par l’imagerie, une aiguille spéciale prélève quelques fragments de tissu. Seule leur analyse au microscope confirme, ou non, un cancer, et en précise le type.',
    note: { label: 'Bon à savoir', text: 'Une grande partie des biopsies concluent à une lésion bénigne.', tone: 'hope' },
  },
  {
    id: 'rcp',
    title: 'L’annonce et la décision',
    short: 'Annonce',
    text: 'Lors d’une consultation dédiée, le diagnostic est expliqué. Les spécialistes (chirurgien, oncologue, radiothérapeute, radiologue, pathologiste) se réunissent en réunion de concertation pluridisciplinaire pour proposer le traitement le mieux adapté, remis sous forme de programme personnalisé de soins.',
  },
  {
    id: 'surgery',
    title: 'La chirurgie',
    short: 'Chirurgie',
    text: 'Le plus souvent, on retire seulement la tumeur avec une marge de tissu sain (tumorectomie) et le sein est conservé. Parfois, une ablation du sein (mastectomie) est nécessaire. Le ganglion sentinelle, premier ganglion de drainage, est repéré et analysé.',
  },
  { id: 'radio', title: 'La radiothérapie', short: 'Radiothérapie', text: 'Après une chirurgie conservatrice, des rayons ciblés détruisent les cellules qui pourraient subsister. Les séances sont courtes et indolores, sur quelques semaines.' },
  {
    id: 'treatments',
    title: 'Les traitements médicaux',
    short: 'Traitements',
    text: 'Selon le profil de la tumeur : hormonothérapie, chimiothérapie, thérapies ciblées (par exemple anti-HER2) ou immunothérapie. Ils agissent dans tout le corps, avant ou après la chirurgie.',
    note: { label: 'Le prix des soins', text: 'En Côte d’Ivoire, plusieurs médicaments contre le cancer sont subventionnés par l’État et remis gratuitement au CNRAO. Ne renoncez pas aux soins par peur du prix : demandez d’abord.', tone: 'hope' },
  },
  {
    id: 'followup',
    title: 'Le suivi et l’après',
    short: 'Suivi',
    text: 'Des consultations et une mammographie régulières assurent la surveillance. Une reconstruction du sein est possible. Les soins de support (psychologue, activité physique adaptée, nutrition, gestion de la fatigue) accompagnent tout le parcours.',
    note: { label: 'Aujourd’hui', text: 'La grande majorité des femmes traitées pour un cancer du sein détecté tôt en guérissent.', tone: 'hope' },
  },
]

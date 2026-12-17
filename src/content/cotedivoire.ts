/**
 * Côte d'Ivoire : où se faire dépister, où se soigner.
 * ------------------------------------------------------------------
 * Informations relevées le 17 décembre 2026 dans les sources citées
 * (plan national PNLCa, gouvernement via CICG, agence officielle AIP, UICC).
 * Pas de blog ni d'annuaire commercial : seulement des sources publiques.
 * AUCUN numéro de téléphone de centre n'est indiqué : aucun n'a pu être
 * confirmé par une source fiable. À mettre à jour avec le PNLCa.
 */
export interface CiSite {
  name: string
  city: string
  region: 'Abidjan' | 'Intérieur'
  kind: 'depistage' | 'traitement' | 'mobile'
  offer: string
  source: string
}

export const CI_SITES: CiSite[] = [
  { name: 'CHU d’Angré', city: 'Abidjan, Cocody', region: 'Abidjan', kind: 'depistage', offer: 'Dépistage, diagnostic et prise en charge', source: 'abidjannet' },
  { name: 'CHU de Cocody', city: 'Abidjan, Cocody', region: 'Abidjan', kind: 'depistage', offer: 'Dépistage, diagnostic et prise en charge', source: 'abidjannet' },
  { name: 'CHU de Treichville', city: 'Abidjan, Treichville', region: 'Abidjan', kind: 'depistage', offer: 'Centre public de sénologie (examens du sein, mammographie)', source: 'aip-insp' },
  { name: 'CHU de Yopougon', city: 'Abidjan, Yopougon', region: 'Abidjan', kind: 'depistage', offer: 'Dépistage, diagnostic et prise en charge', source: 'abidjannet' },
  { name: 'Institut National de Santé Publique (INSP)', city: 'Abidjan, près d’Adjamé', region: 'Abidjan', kind: 'depistage', offer: 'Centre public de sénologie, mammographe installé en décembre 2023', source: 'aip-insp' },
  {
    name: 'Centre National d’Oncologie Médicale et de Radiothérapie Alassane Ouattara (CNRAO)',
    city: 'Abidjan, Cocody — derrière le CHU, entrée par la Faculté de médecine',
    region: 'Abidjan',
    kind: 'traitement',
    offer: 'Radiothérapie, oncologie médicale, soins d’accompagnement et palliatifs',
    source: 'uicc',
  },
  { name: 'CHU de Bouaké', city: 'Bouaké', region: 'Intérieur', kind: 'depistage', offer: 'Centre public de sénologie (examens du sein, mammographie)', source: 'aip-insp' },
  { name: 'CHR de Yamoussoukro', city: 'Yamoussoukro', region: 'Intérieur', kind: 'depistage', offer: 'Mammographe annoncé par le gouvernement dans tous les CHR : appelez avant de vous déplacer', source: 'abidjannet' },
  { name: 'CHR de San Pedro', city: 'San Pedro', region: 'Intérieur', kind: 'depistage', offer: 'Mammographe annoncé par le gouvernement dans tous les CHR : appelez avant de vous déplacer', source: 'abidjannet' },
  { name: 'CHR de Man', city: 'Man', region: 'Intérieur', kind: 'depistage', offer: 'Mammographe annoncé par le gouvernement dans tous les CHR : appelez avant de vous déplacer', source: 'abidjannet' },
  { name: 'CHR d’Aboisso', city: 'Aboisso', region: 'Intérieur', kind: 'depistage', offer: 'Mammographe annoncé par le gouvernement dans tous les CHR : appelez avant de vous déplacer', source: 'abidjannet' },
  { name: 'CHR d’Adzopé', city: 'Adzopé', region: 'Intérieur', kind: 'depistage', offer: 'Mammographe annoncé par le gouvernement dans tous les CHR : appelez avant de vous déplacer', source: 'abidjannet' },
  {
    name: 'Mammographe mobile (PNLCa, COLCC)',
    city: 'Itinérant, zones rurales et éloignées',
    region: 'Intérieur',
    kind: 'mobile',
    offer: 'Camion équipé d’un mammographe et d’un échographe, mis en service en mars 2026. Demandez à votre centre de santé ses dates de passage.',
    source: 'aip-mobile',
  },
]

export const CI_SOURCES: Record<string, { label: string; url: string }> = {
  'aip-insp': { label: 'AIP : un mammographe à l’INSP d’Adjamé, quatrième centre public de sénologie (déc. 2023)', url: 'https://www.aip.ci/14021/cote-divoire-aip-un-appareil-de-mammographie-offert-a-linsp-dadjame-pour-le-depistage-du-cancer-du-sein/' },
  medicaments: { label: 'CICG / Abidjan.net : médicaments anticancéreux subventionnés au CNRAO (oct. 2025)', url: 'https://news.abidjan.net/articles/745010/lutte-contre-le-cancer-le-gouvernement-subventionne-des-medicaments-anticancereux' },
  abidjannet: { label: 'Gouvernement (CICG, Abidjan.net) : équipements des CHU et CHR', url: 'https://news.abidjan.net/articles/749610/lutte-contre-le-cancer-20-000-cas-detectes-par-an-dont-5-000-du-sein' },
  uicc: { label: 'UICC : fiche du CNRAO', url: 'https://www.uicc.org/membership/centre-national-doncologie-medicale-et-de-radiotherapie-alassane-ouattara-cnrao' },
  'aip-mobile': { label: 'AIP : un camion de mammographie mobile inauguré (mars 2026)', url: 'https://www.aip.ci/335490/cote-divoire-aip-lutte-contre-le-cancer-du-sein-un-camion-de-mammographie-mobile-inaugure-pour-lever-les-barrieres-geographiques/' },
  pnlca: { label: 'Plan stratégique national de lutte contre le cancer 2022-2025 (PNLCa)', url: 'https://www.iccp-portal.org/sites/default/files/plans/PSNCancer_2022_2025_vf%20PNLCa.pdf' },
  octobre: { label: 'Afrik.com : Octobre rose 2026 face au diagnostic tardif', url: 'https://www.afrik.com/cote-d-ivoire-octobre-rose-2026-face-au-defi-du-diagnostic-tardif-du-cancer-du-sein' },
  urgences: { label: 'Gouvernement du Canada : conseils aux voyageurs, Côte d’Ivoire (numéros d’urgence)', url: 'https://voyage.gc.ca/assistance/ambassades-consulats/cote-d-ivoire' },
}

export const CI_EMERGENCY = [
  { label: 'SAMU (urgences médicales)', number: '185' },
  { label: 'Sapeurs-pompiers (GSPM)', number: '180' },
  { label: 'Police', number: '110 / 111 / 170' },
]

export const CI_KEY_FACTS = [
  'Le cancer du sein est le premier cancer de la femme en Côte d’Ivoire : environ 5 000 cas par an selon le gouvernement, souvent découverts tard.',
  'On peut être touchée jeune : l’âge moyen des femmes malades est de 44 ans en Côte d’Ivoire (plan national PNLCa 2022-2025).',
  'Le directeur du PNLCa conseille une consultation chaque année et un dépistage à partir de 25 ans, l’autopalpation à partir de 30 ans et la mammographie à partir de 40 à 45 ans.',
  'En octobre (Octobre rose), de nombreux centres et communes organisent des dépistages gratuits. Le gouvernement a annoncé la mammographie à 2 000 FCFA pendant cette période.',
  'Au CNRAO, plusieurs médicaments contre le cancer sont gratuits pour les malades : ne renoncez pas aux soins par peur du prix, demandez d’abord.',
  'Les tarifs et les jours de consultation varient : appelez ou renseignez-vous avant de vous déplacer.',
]

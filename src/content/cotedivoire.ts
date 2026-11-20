/**
 * Côte d'Ivoire : où se faire dépister, où se soigner.
 * ------------------------------------------------------------------
 * Informations vérifiées le 19 novembre 2026 dans les sources citées
 * (presse officielle AIP, UICC, gouvernement, articles spécialisés).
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
  { name: 'CHU d’Angré', city: 'Abidjan, Cocody', region: 'Abidjan', kind: 'depistage', offer: 'Mammographie, tarif social subventionné (exemple rapporté : 2 000 FCFA au lieu de 25 000)', source: 'ncimmoc' },
  { name: 'CHU de Cocody', city: 'Abidjan, Cocody', region: 'Abidjan', kind: 'depistage', offer: 'Mammographie, diagnostic et prise en charge', source: 'abidjannet' },
  { name: 'CHU de Treichville', city: 'Abidjan, Treichville', region: 'Abidjan', kind: 'depistage', offer: 'Mammographie ; campagnes de dépistage gratuit (sein et col de l’utérus) en octobre', source: 'abidjannet' },
  { name: 'CHU de Yopougon', city: 'Abidjan, Yopougon', region: 'Abidjan', kind: 'depistage', offer: 'Mammographie, diagnostic et prise en charge', source: 'abidjannet' },
  { name: 'Institut National de Santé Publique (INSP)', city: 'Abidjan, Plateau', region: 'Abidjan', kind: 'depistage', offer: 'Unité de mammographie (sénologie publique) depuis fin 2023', source: 'ncimmoc' },
  {
    name: 'Centre National d’Oncologie Médicale et de Radiothérapie Alassane Ouattara (CNRAO)',
    city: 'Abidjan, Cocody — derrière le CHU, entrée par la Faculté de médecine',
    region: 'Abidjan',
    kind: 'traitement',
    offer: 'Radiothérapie, oncologie médicale, soins d’accompagnement et palliatifs',
    source: 'uicc',
  },
  { name: 'CHR de Bouaké', city: 'Bouaké', region: 'Intérieur', kind: 'depistage', offer: 'Mammographie', source: 'ncimmoc' },
  { name: 'CHR de Yamoussoukro', city: 'Yamoussoukro', region: 'Intérieur', kind: 'depistage', offer: 'Mammographie', source: 'ncimmoc' },
  { name: 'CHR de San Pedro', city: 'San Pedro', region: 'Intérieur', kind: 'depistage', offer: 'Mammographie', source: 'ncimmoc' },
  { name: 'CHR de Man', city: 'Man', region: 'Intérieur', kind: 'depistage', offer: 'Mammographie', source: 'ncimmoc' },
  { name: 'CHR d’Aboisso', city: 'Aboisso', region: 'Intérieur', kind: 'depistage', offer: 'Mammographie', source: 'ncimmoc' },
  { name: 'CHR d’Adzopé', city: 'Adzopé', region: 'Intérieur', kind: 'depistage', offer: 'Mammographie', source: 'ncimmoc' },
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
  ncimmoc: { label: 'Dépistage du cancer du sein à Abidjan : où aller en 2026 (oct. 2026)', url: 'https://ncimmoc.com/blog/depistage-cancer-du-sein-abidjan-ou-aller' },
  abidjannet: { label: 'Abidjan.net : lutte contre le cancer, 20 000 cas par an', url: 'https://news.abidjan.net/articles/749610/lutte-contre-le-cancer-20-000-cas-detectes-par-an-dont-5-000-du-sein' },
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
  'Le Programme National de Lutte contre le Cancer (PNLCa) conseille une consultation chaque année et un dépistage à partir de 25 ans.',
  'En octobre (Octobre rose), de nombreux centres et communes organisent des dépistages gratuits : renseignez-vous auprès de votre mairie ou de votre centre de santé.',
  'Les tarifs et les jours de consultation varient : appelez ou renseignez-vous avant de vous déplacer.',
]

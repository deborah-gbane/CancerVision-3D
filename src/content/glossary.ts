/**
 * Glossaire : définitions d'une ligne, affichées au survol (ou au focus clavier)
 * des termes techniques dans les panneaux. L'ordre compte : les expressions
 * longues passent avant les mots qu'elles contiennent.
 */
export const GLOSSARY: [RegExp, string][] = [
  [/membrane basale/i, 'Fine couche qui sépare les cellules du canal du tissu voisin. Tant qu’elle est intacte, le cancer est « in situ ».'],
  [/canaux galactophores|canal galactophore/i, 'Conduits qui amènent le lait des lobules jusqu’au mamelon.'],
  [/ligaments de Cooper/i, 'Cloisons fibreuses qui soutiennent le sein en reliant la glande à la peau.'],
  [/cellules épithéliales/i, 'Cellules qui tapissent l’intérieur des canaux et des lobules ; la plupart des cancers du sein en partent.'],
  [/myoépithéliales/i, 'Cellules contractiles autour des canaux, qui aident à expulser le lait.'],
  [/E-cadhérine/i, 'Protéine qui « colle » les cellules entre elles. Son absence est typique du carcinome lobulaire.'],
  [/récepteurs hormonaux|récepteurs aux œstrogènes/i, 'Protéines de la cellule sensibles aux hormones (œstrogènes, progestérone) : leur présence rend l’hormonothérapie possible.'],
  [/hormonothérapie/i, 'Traitement qui bloque l’effet des hormones sur les cellules cancéreuses hormonosensibles.'],
  [/immunothérapie/i, 'Traitement qui aide le système immunitaire à reconnaître et attaquer les cellules cancéreuses.'],
  [/chimiothérapie/i, 'Médicaments qui détruisent les cellules qui se divisent rapidement, dont les cellules cancéreuses.'],
  [/hyperplasie/i, 'Multiplication excessive de cellules qui restent d’aspect presque normal.'],
  [/atypie|atypique/i, 'Anomalie de forme ou de taille des cellules et de leur noyau, visible au microscope.'],
  [/angiogenèse/i, 'Formation de nouveaux vaisseaux sanguins, que la tumeur provoque pour se nourrir.'],
  [/VEGF/, 'Signal chimique (facteur de croissance de l’endothélium vasculaire) qui stimule la pousse des vaisseaux.'],
  [/BRCA1/, 'Gène de réparation de l’ADN. Certaines mutations héréditaires augmentent fortement le risque de cancer du sein et de l’ovaire.'],
  [/HER2/, 'Récepteur de croissance à la surface des cellules ; en excès, il accélère la division. Ciblé par des traitements anti-HER2.'],
  [/métastases?/i, 'Foyer de cellules cancéreuses installé à distance de la tumeur d’origine.'],
  [/ganglions? (?:de l’aisselle|axillaires?)/i, 'Petits filtres du système lymphatique situés sous le bras, premier relais du drainage du sein.'],
  [/lymphatiques?/i, 'Réseau de vaisseaux qui draine la lymphe (liquide des tissus) vers les ganglions.'],
  [/in situ/i, 'Littéralement « en place » : les cellules anormales n’ont pas franchi la membrane basale.'],
  [/infiltrant|invasif/i, 'Qui a franchi la membrane basale et envahit le tissu voisin.'],
  [/carcinome/i, 'Cancer né dans un épithélium (les cellules qui tapissent canaux et lobules).'],
  [/lobules?/i, 'Petites grappes glandulaires qui produisent le lait.'],
  [/acini|acinus/i, 'Minuscules sacs qui forment les lobules.'],
  [/mammographie/i, 'Radiographie des seins, à faible dose, utilisée pour le dépistage.'],
  [/IRM/, 'Imagerie par résonance magnétique : examen sans rayons X, très sensible.'],
  [/TNM/, 'Classification internationale : T = taille de la tumeur, N = ganglions, M = métastases.'],
  [/aréole/i, 'Zone pigmentée autour du mamelon.'],
]

# Spécification des modèles Blender

Ce document décrit les modèles à produire pour remplacer la géométrie procédurale.
L'application charge `public/models/breast.glb` s'il existe. Chaque objet racine dont le nom correspond à une couche remplace la couche procédurale du même nom. Les couches absentes restent procédurales, ce qui permet de livrer les couches une par une.

## Repère et échelle

| Paramètre | Valeur |
|---|---|
| Unité | 1 unité Blender = **100 mm** (régler *Unit Scale* = 0.1, longueur en mètres) |
| Axes (export glTF) | +Y haut, **+Z face antérieure**, +X = côté **gauche** de la patiente |
| Hauteur du torse | Y de −3.0 (bassin) à +3.0 (base du cou) |
| Sein détaillé | sein **gauche** de la patiente : centre de la base ≈ (0.80, 0.72, 0.89), rayon de base 0.64, projection 0.50 |
| Origine des objets | (0, 0, 0) pour tous les objets (ne pas recentrer) : l'éclatement se fait en translation |

Les surfaces de référence sont définies dans `src/anatomy/torsoMath.ts` (profils `SKIN_PROFILE` et `RIB_PROFILE`, constante `BREAST`) : s'en servir pour caler les proportions.

## Objets attendus

| Nom d'objet (racine) | Contenu | Matériau conseillé | Budget triangles |
|---|---|---|---|
| `L1_Peau` | peau du sein, aréole, mamelon (une seule surface, UV propres) | Principled : base color + normal + roughness ; *Subsurface* 0.15 rouge ; *Sheen* 0.5 | 20 k |
| `L2_Adipeux` | lobules graisseux (instances de collection ou maillage fusionné) | jaune pâle `#F3DE9A`, *Alpha* 0.36, *Transmission* 0.3 | 30 k |
| `L3_Cooper` | ligaments suspenseurs, cloisons fines entre peau et glande | blanc `#EEF4FF`, émission légère | 15 k |
| `L4_Lobes` | 15 à 20 lobes en grappes de lobules (acini) | rose `#FF7EB0`, sheen | 40 k |
| `L5_Canaux` | arborescence des canaux galactophores, sinus lactifères, convergence au mamelon | lilas `#D9C8FF`, clearcoat | 25 k |
| `L6_Lymphe` | ganglions axillaires (niveaux I-III), chaîne mammaire interne, collecteurs | vert `#3DFFA8`, émission 0.6 | 15 k |
| `L7_Vaisseaux` | artères (thoracique interne, thoracique latérale) en rouge `#FF3B4E` ; veines en bleu `#3D6BFF` (deux sous-objets `L7_Arteres`, `L7_Veines`) | clearcoat 0.7 | 30 k |
| `L8_Paroi` | grand pectoral (`L8_Pectoral`) + côtes, sternum, clavicules (`L8_Cage`) | muscle : fibres en normal map ; os : blanc translucide | 40 k |

Contexte (fichier séparé `public/models/torso.glb`, phase 2) :

| Nom | Contenu |
|---|---|
| `Torse_Peau_Holo` | peau du torse entier, neutre et non sexualisée, sans bras ; quads réguliers (le shader de scan utilise les normales) |
| `Colonne` | vertèbres C7 → L5 |

## Règles de modélisation

- Représentation **médicale et neutre** : proportions moyennes, pas de pose, pas d'accentuation.
- Normales sortantes, pas de faces dupliquées. Appliquer modificateurs et transformations (*Apply All Transforms*).
- Les couches ne doivent pas s'intersecter : chaque couche est entièrement contenue entre le pectoral (`L8`) et la peau (`L1`).
- Les noms d'objets sont la seule clé utilisée par le code : les respecter exactement (sensibles à la casse).
- Pour les couches L2 et L4, préférer des **instances** (Geometry Nodes, *Realize Instances* désactivé) : l'exporteur glTF les sort en `EXT_mesh_gpu_instancing`, que Three.js charge en `InstancedMesh`.

## Textures

- Résolution : 2048² pour `L1_Peau`, 1024² ailleurs.
- Conversion en **KTX2** (UASTC pour les normal maps, ETC1S pour les couleurs) :

```bash
toktx --t2 --encode uastc --uastc_quality 2 --zcmp 18 normal.ktx2 normal.png
toktx --t2 --encode etc1s --clevel 4 --qlevel 192 basecolor.ktx2 basecolor.png
```

## Export glTF

Fichier → Exporter → glTF 2.0 (.glb) :

- Inclure : *Selected Objects* (les 8 racines), *Custom Properties* activé
- Transformer : *+Y Up* activé
- Géométrie : *Apply Modifiers*, UV, normales, **pas** de tangentes (recalculées par Three.js)
- Compression : **Draco** activé, niveau 6, position 14 bits, normales 10 bits, UV 12 bits
- Animation : désactivée (toutes les animations sont faites dans le code)

Variante en ligne de commande, après export sans compression :

```bash
npx gltf-transform optimize breast.raw.glb public/models/breast.glb --compress draco --texture-compress ktx2
```

## LOD

Pour chaque couche lourde (L2, L4, L5), fournir en option `Lx_..._LOD1` (50 % des triangles) et `Lx_..._LOD2` (15 %). Le code les branchera via `THREE.LOD` (seuils 6 et 12 unités).

## Vérification

1. Copier `breast.glb` dans `public/models/`.
2. `npm run dev`, puis ouvrir la console : le message `[Scene] couches remplacées par le GLB : [...]` liste les couches reconnues.
3. Activer la vue éclatée : chaque couche doit glisser le long de l'axe du sein sans traverser les autres.

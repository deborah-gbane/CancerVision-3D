# CancerVision 3D

Plateforme web éducative et immersive de sensibilisation au cancer du sein.
Une seule scène 3D temps réel fusionne trois modes combinables : **cinématique**, **anatomique** et **vue éclatée**.

> Outil éducatif, ne remplace pas un avis médical.

## Lancer le projet

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # vérification TypeScript + build de production dans dist/
npm test           # sécurité des réponses de santé (lancé aussi avant chaque mise en ligne)
node scripts/test-chapitres.mjs   # parcourt les 9 chapitres dans Chrome (avec `npm run dev -- --port 4198` lancé)
npm run preview    # sert dist/ en local
```

Aucun backend n'est nécessaire. Le site fonctionne entièrement en procédural. Les modèles Blender sont optionnels (voir [docs/BLENDER_SPEC.md](docs/BLENDER_SPEC.md)).

## État d'avancement

| Phase | Contenu | État |
|---|---|---|
| 1 | Architecture, scène scanner, torse holographique, 8 couches du sein, fusion des 3 modes, HUD, intro cinématique | **livré** |
| 2 | Formation du cancer en 8 étapes (zoom organe → cellule, effet microscope, métastases dans le corps-hologramme) | **livré** |
| 3 | Types de cancer (in situ, canalaire, lobulaire, inflammatoire, triple négatif + profils de récepteurs) | **livré** |
| 4 | Propagation et stades 0 → IV (curseur temporel, ganglions, métastases, carte du corps) | **livré** |
| 5 | Comparaison : sein droit sain / sein gauche atteint, côte à côte, tableau comparatif | **livré** |
| 6 | Contrôle gestuel MediaPipe (One Euro, repli souris) | **livré** |
| 6 | Signes d'alerte : boule, fossette, mamelon rétracté, écoulement, peau d'orange, rougeur, ganglion, forme | **livré** |
| 7 | Prévention : autopalpation guidée (main 3D), mammographie simulée, facteurs de risque, calendrier | **livré** |
| 8 | Quiz (QCM + questions « à pointer » dans la 3D) | **livré** |
| + | Voix off, visite guidée, glossaire, calibration des gestes, taille du texte, audit axe-core (0 violation) | **livré** |
| 9 | Parcours de soins : consultation, imagerie, biopsie, annonce, chirurgie, radiothérapie, traitements, suivi | **livré** |
| + | Deux seins, diversité (4 carnations, 3 tailles, 3 âges), échographie simulée, « Mon dépistage », centres en Côte d'Ivoire | **livré** |
| + | Assistant « Une question ? » (local), autopalpation avec la vraie main en temps réel, claquement de doigts, commandes vocales, sons, mode classe, hors ligne | **livré** |

## Arborescence

```
index.html                 polices, balise #app
vite.config.ts
public/
  models/                  hand_landmarker.task (MediaPipe) ; breast.glb (optionnel, Draco + KTX2)
  mediapipe/               runtime WASM de MediaPipe (servi en local, aucun CDN)
  hdri/                    studio.hdr (optionnel ; à défaut RoomEnvironment)
src/
  main.ts                  détection WebGL2 + démarrage
  core/
    App.ts                 orchestrateur : boucle, entrées, machine à états des modes
    Store.ts               état global observable (modes combinables, sélection, coupe…)
    CameraDirector.ts      vols Catmull-Rom, balancement cinématique, OrbitControls
    PostFX.ts              Render → Outline → Bloom → Bokeh (DOF) → Output → SMAA
    Quality.ts             qualité adaptative selon les fps
    Picker.ts              raycast (souris aujourd'hui, index pointé demain)
    Assets.ts              chargement GLB optionnel (Draco, KTX2) chargé à la demande
  scenes/
    ScannerScene.ts        éclairage, environnement, portique scanner, assemblage
    IntroSequence.ts       timeline GSAP de l'intro
    MicroScene.ts          canal galactophore à l'échelle cellulaire (1 u = 10 µm)
    Metastasis.ts          organes cibles + particules de dissémination (étape 8)
    ReceptorScene.ts       cellule agrandie : récepteurs HER2 (membrane), RE / RP (noyau)
    Inflammation.ts        rougeur, peau d'orange, lymphatiques dermiques bouchés (sur la peau L1)
    StageTumor.ts          tumeur et ganglions pilotés par le stade (seuils TNM)
  chapters/
    Formation.ts           chapitre 2 : étapes, transitions macro ↔ micro, étiquettes
    Types.ts               chapitre 3 : 5 types, chacun à l'échelle où il se distingue
    Stages.ts              chapitre 4 : stade continu 0 → IV, recadrage, mesures, carte du corps
  anatomy/
    torsoMath.ts           surfaces de référence (peau, cage, repère du sein)
    Torso.ts               peau holographique, colonne, côtes, sternum, clavicules, pectoral
    Breast.ts              couches L1 → L7 procédurales
    LayerSystem.ts         opacité, éclatement, coupe, ordre de rendu des 8 couches
    geometryUtils.ts       grilles paramétriques, tubes dégressifs, fusion
    textures.ts            textures Canvas (peau/aréole, fibres musculaires)
  shaders/
    hologram.ts            fresnel + lignes de balayage + grille + bande de scan + révélation
    scanRig.ts             nappe laser, plateau gradué polaire
    subsurface.ts          diffusion sous-cutanée simulée (injection dans MeshPhysicalMaterial)
    micro.ts               membrane basale (rupture procédurale), enveloppe fresnel du noyau
  ui/                      HUD, étiquettes 3D, panneaux, barre de contrôle, chargement
  content/                 textes éducatifs (couches, sections, narration) et sources
  chapters/                (suite)
    Chapter.ts             contrat commun des chapitres 5 à 8
    Chapters58.ts          comparaison, signes d'alerte, prévention, quiz
    Tour.ts                visite guidée
  gestures/
    HandTracker.ts         webcam + MediaPipe Hand Landmarker (GPU, repli CPU), chargé à la demande
    poses.ts               reconnaissance des postures (ouverte, poing, pincement, index)
    GestureController.ts   postures → commandes (rotation, zoom, éclatement, pause, pointeur, swipe)
    OneEuroFilter.ts       lissage adaptatif anti-tremblement
  utils/random.ts          aléatoire reproductible
scripts/export-content.ts  export des textes pour relecture médicale
netlify.toml               configuration de mise en ligne
legacy/                    ancien prototype (non compilé)
```

## Commandes

| Action | Souris / tactile | Clavier |
|---|---|---|
| Tourner | glisser | flèches |
| Zoomer | molette / pincer | — |
| Identifier une structure | survol | — |
| Fiche détaillée | clic | — |
| Cinématique / anatomique / éclatée | barre du bas | `C` / `A` / `E` |
| Écartement de la vue éclatée | curseur | `[` / `]` |
| Pause | ⏸ | `Espace` |
| Recentrer | ⌖ | `R` |
| Passer l'intro, fermer une fiche | — | `Échap` |
| Section suivante / précédente | points à droite | `PageDown` / `PageUp` |
| Chapitres 2-3 : étape / type suivant, précédent | frise, onglets, boutons | `→` / `←` |
| Chapitres 2-3 : rejouer l'animation | ↻ | `R` |
| Chapitre 4 : stade suivant / précédent, lecture 0 → IV | curseur, repères 0-IV, ▶ | `→` / `←`, `R` |
| Chapitre 5 : déplacer la séparation | glisser la poignée ⟷ | `→` / `←` |
| Chapitres 6-7 : signe / onglet suivant | cartes, onglets | `→` / `←` |
| Voix off · visite guidée · gestes | 🔊 · Visite guidée · ✋ | `V` · `T` · `G` |
| Gestes : index pointé 1 s sur un bouton, un onglet, une étape | « clic » sur n'importe quel élément du site | — |
| Commandes vocales · ambiance sonore · mode classe | 🎙️ · 🎵 · Mode classe | `L` · `M` · `P` (ou `?classe` dans l'adresse) |

Glisser ou zoomer pendant la cinématique la coupe (contrôle manuel). On peut la relancer avec `C`.

### Contrôle gestuel (webcam)

Bouton ✋ de la barre du bas, ou touche `G`. L'analyse est **entièrement locale** : aucune image ne quitte l'appareil.
Au premier lancement, une calibration de 10 secondes vérifie les postures ; la **sensibilité** se règle dans le panneau des gestes (bouton « Recalibrer » pour recommencer).

| Geste | Action |
|---|---|
| Main ouverte qui bouge | tourner le modèle |
| Pincer (pouce + index) puis monter / descendre | zoomer / dézoomer |
| Deux mains qui s'écartent | vue éclatée, proportionnelle à l'écart (chapitre 1) |
| Poing fermé (≈ 0,4 s) | pause / reprise |
| Index pointé | pointeur 3D ; rester 1,2 s sur une structure ouvre sa fiche |
| Swipe gauche / droite (main ouverte, geste rapide) | étape suivante / précédente (chapitre 2), chapitre sinon |
| 🫰 Claquer des doigts (pouce contre majeur, puis claquer) | étape / chapitre suivant |
| Index pointé près du bord haut / bas d'un panneau | le faire défiler |
| Index pointé puis pincement rapide | cliquer (bouton, onglet, pastille de couleur…) |
| ✌️ maintenu | fermer la fenêtre ouverte |
| Chapitres 2 et 3 : pointer une cellule puis pincer | la saisir dans le **microscope à cellule** ; main ouverte = la faire tourner, pincement = zoomer, ✌️ = la relâcher |
| Autopalpation, mode « À vous » | **vos vrais doigts** palpent : la pulpe de l'index, du majeur et de l'annulaire, là où on les voit à l'écran, devient un point lumineux ; les zones examinées s'allument, une anomalie est cachée |

Conseils : bonne lumière, main à 40-70 cm de la caméra, paume face à l'écran. Si la webcam est refusée ou absente, la souris, le tactile et le clavier restent disponibles. Sur écran tactile, les gestes webcam sont désactivés.

## Accessibilité et confort

- **Voix off** (bouton 🔊 ou `V`, active par défaut) : voix douce et posée, ton de documentaire scientifique. Elle ne lit pas l'interface : elle dit un script dédié (`src/content/narration.ts`). En s'approchant d'une structure (molette, pincement, geste), elle la présente.
- **Visite guidée** (en haut à gauche ou `T`) : enchaîne les chapitres en ~4 minutes ; toute interaction la stoppe.
- **Glossaire** : les termes soulignés en pointillé affichent leur définition au survol ou au clavier (Tab).
- **Taille du texte** (bouton « Aa ») : 100 / 115 / 130 %, mémorisée.
- **Animations réduites** : bouton dédié, respecte aussi le réglage du système.
- Audit automatique axe-core (WCAG 2 A/AA) : 0 violation sur les chapitres 1, 2, 7 et 8.

## Assistant « Une question ? »

**Deux modes, choisis automatiquement :**
- **IA (Claude)** quand le site est en ligne avec la fonction `netlify/functions/assistant.mts` et la variable d'environnement `ANTHROPIC_API_KEY` définie dans Netlify (Site settings → Environment variables). La clé reste sur le serveur. Chaque question est envoyée à Anthropic avec les extraits du site les plus proches ; le modèle (`claude-opus-5-5`, effort faible) répond dans le cadre défini par le prompt système (Côte d'Ivoire, pas de diagnostic, pas d'invention). Un modèle de secours prend le relais si une requête est refusée par un filtre de sécurité. Coût : quelques centimes pour des centaines de questions courtes ; surveiller la console Anthropic.
- **Base locale préparée, pas encore relue par un médecin** sinon (développement, hors ligne, clé absente) : aucune donnée envoyée.
Test local du mode IA : `ANTHROPIC_API_KEY=… npx netlify dev`.


Bouton 💬 en bas à droite. L'assistant fonctionne **entièrement dans le navigateur** : aucune question n'est envoyée à un serveur. Il cherche dans une base de réponses préparées (`src/content/faq.ts` + contenus du site + glossaire) et, s'il n'est pas sûr, le dit au lieu d'inventer. Un symptôme décrit (« j'ai une boule… ») déclenche toujours un message d'orientation vers un médecin et les numéros d'urgence.
Pour enrichir l'assistant : ajouter des entrées dans `src/content/faq.ts` (question, mots-clés, réponse, chapitre).

## Côte d'Ivoire

Chapitre 7, onglet « Où se dépister » : CHU d'Abidjan, INSP, CHR de l'intérieur, mammographe mobile, CNRAO pour les traitements, numéros d'urgence (SAMU 185, pompiers 180). Liste établie le 17/12/2026 à partir de sources publiques citées sur la page ; **aucun numéro de téléphone de centre** n'est donné faute de source fiable. À mettre à jour avec le PNLCa (`src/content/cotedivoire.ts`).

## Voix enregistrée

`npm run voix:script` produit `docs/SCRIPT_VOIX.md` (textes + noms de fichiers) pour un enregistrement en studio ; déposer les fichiers dans `public/audio/narration/` puis `npm run voix:manifest`. Ou générer avec ElevenLabs : `ELEVENLABS_API_KEY=… ELEVENLABS_VOICE_ID=… npm run voix:elevenlabs` (service payant, les textes sont envoyés à ElevenLabs). Sans fichiers, le site utilise la synthèse vocale du navigateur.

## Relecture médicale

`npm run export:contenu` génère [docs/CONTENU_A_RELIRE.md](docs/CONTENU_A_RELIRE.md) : les textes éducatifs du site sous forme de liste à cocher, à faire valider par un professionnel de santé. Les corrections se font dans `src/content/`.

## Mise en ligne

Le site est statique (`dist/` après `npm run build`). La webcam exige HTTPS.

- **Netlify** (configuration fournie dans `netlify.toml`) : relier le dossier à un compte Netlify, ou glisser-déposer `dist/` sur app.netlify.com/drop.
- **Vercel** : importer le projet, préréglage « Vite », dossier de sortie `dist`.
- **GitHub Pages** (en place) : chaque envoi sur la branche `main` compile et publie le site automatiquement (`.github/workflows/deploy.yml`). Les chemins sont relatifs (`base: './'`), le site marche donc dans le sous-dossier `/CancerVision-3D/`. Pas de fonction serveur sur GitHub Pages : l'assistant répond avec sa base locale. Guide pas à pas : [docs/MISE_EN_LIGNE.md](docs/MISE_EN_LIGNE.md).

Taille : ~1 Mo de code (gzip ~280 ko) + 22 Mo pour la détection des mains, chargés seulement si l'on active les gestes.

## Choix techniques

- **Modes combinables.** Chaque interrupteur pilote un sous-système distinct : cinématique pour la caméra, anatomique pour le survol, les fiches et le panneau, éclatée pour la position des couches. Les modes ne s'excluent donc jamais. Les transitions sont déclenchées par les changements de clés du `Store`.
- **Géométrie procédurale cohérente.** Toutes les couches sont interpolées entre deux surfaces analytiques (`breastPoint(u, v, s)`). Elles s'emboîtent donc sans intersection, et chaque couche peut être remplacée par un objet Blender du même nom.
- **Hologramme.** Mélange additif sans écriture de profondeur, donc aucun tri à gérer. Les uniformes de scan sont partagées entre tous les matériaux et mises à jour une seule fois par frame.
- **SSAO.** Volontairement désactivé sur la scène holographique : les matériaux additifs n'écrivent pas de profondeur et l'occlusion produirait des halos. `GTAOPass` sera ajouté pour les scènes opaques (comparaison, prévention).
- **Chapitre 2 réversible.** L'évolution cellulaire est décrite par 9 paramètres continus (mutation, ADN, hyperplasie, atypie, in situ, rupture, invasion, angiogenèse, métastase). Chaque étape est une cible ; GSAP interpole, donc Précédent marche comme Suivant et tout état intermédiaire est valide. Le passage sein → cellule se fait sous l'iris fermé du « microscope » : la chaîne de post-traitement change de scène sans être recréée.
- **Performance.** Les lobules et la graisse sont instanciés (environ 1 200 instances), les tubes fusionnés par couche, avec un raycast au plus par frame. La qualité s'adapte entre 3 paliers (résolution, bloom, profondeur de champ, SMAA).
- **Accessibilité.** Navigation complète au clavier, sous-titres `aria-live`, option « réduire les animations » (respecte aussi `prefers-reduced-motion`) et contrastes AA.

## Sources du contenu

Institut National du Cancer (e-cancer.fr), Organisation mondiale de la santé, Ligue contre le cancer.

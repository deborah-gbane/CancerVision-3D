# Mettre CancerVision 3D en ligne : guide pour débuter

## Les mots à connaître

| Mot | En clair |
|---|---|
| **git** | Un « album photo » du projet, installé sur ton Mac. Chaque photo s'appelle un *commit*. |
| **commit** | Une photo enregistrée du projet, avec un petit message (« ajout du microscope »…). |
| **GitHub** | Un site qui garde une copie de ton album en ligne (ton compte : `deborah-gbane`). |
| **dépôt** (*repository*) | Le dossier du projet sur GitHub : `deborah-gbane/CancerVision-3D`. |
| **push** (« envoyer ») | Copier tes nouvelles photos du Mac vers GitHub. |
| **GitHub Pages** | Le service gratuit de GitHub qui transforme le dépôt en site web public. |
| **GitHub Actions** | Un robot de GitHub. À chaque *push*, il compile le site (`npm run build`) et le publie. Ses instructions sont dans `.github/workflows/deploy.yml`. |

Le site sera à cette adresse : **https://deborah-gbane.github.io/CancerVision-3D/**

---

## Étape 1. Envoyer le projet sur GitHub (une seule fois)

Le projet est déjà un dépôt git, avec un premier commit. Il reste à le publier.

1. Dans VS Code, clique sur l'icône **Contrôle de code source** (les trois ronds reliés, à gauche), ou appuie sur `⌃⇧G`.
2. Clique sur le bouton bleu **Publish Branch** (« Publier la branche »).
3. VS Code demande de se connecter à GitHub : accepte. Ton navigateur s'ouvre, connecte-toi avec ton compte **deborah-gbane**, puis autorise VS Code.
4. VS Code propose deux choix :
   - **Publish to GitHub public repository** : choisis celui-ci. GitHub Pages est gratuit pour les dépôts publics.
   - *private repository* : GitHub Pages serait payant.
5. Garde le nom proposé, **CancerVision-3D**. Attends la fin de l'envoi (environ 30 Mo, une minute environ).

> Si VS Code demande « Would you like Code to periodically run git fetch? », tu peux répondre *Yes*.

## Étape 2. Activer GitHub Pages (une seule fois)

1. Ouvre **https://github.com/deborah-gbane/CancerVision-3D**.
2. En haut, clique sur **Settings** (l'engrenage).
3. Dans le menu de gauche, clique sur **Pages**.
4. Sous **Build and deployment → Source**, choisis **GitHub Actions**.

## Étape 3. Lancer la première publication

Le robot a déjà essayé au moment de l'envoi, mais Pages n'était pas encore activé : sa première tentative a donc échoué (croix rouge). C'est normal.

1. Sur la page du dépôt, clique sur l'onglet **Actions**.
2. À gauche, clique sur **Mise en ligne (GitHub Pages)**.
3. À droite, clique sur **Run workflow**, puis sur le bouton vert **Run workflow**.
4. Attends 2 à 3 minutes : le rond jaune devient une coche verte ✅.
5. Ouvre **https://deborah-gbane.github.io/CancerVision-3D/**. 🎉

L'adresse est en HTTPS : la webcam (contrôle gestuel, autopalpation) fonctionne. Chaque visiteur doit autoriser sa caméra, et aucune image ne quitte son appareil.

---

## Plus tard : mettre à jour le site

À chaque modification du projet :

1. Dans VS Code, ouvre **Contrôle de code source** (`⌃⇧G`). Les fichiers modifiés y sont listés.
2. Écris un message dans la case du haut, par exemple « Correction du texte du chapitre 3 ».
3. Clique sur **Commit** (« Valider »). Si VS Code demande d'inclure tous les fichiers, réponds *Yes / Always*.
4. Clique sur **Sync Changes** (« Synchroniser »). C'est le *push*.
5. Le robot publie le site tout seul en 2 à 3 minutes. Tu peux suivre l'avancement dans l'onglet **Actions**.

Si le site ne change pas tout de suite, recharge la page avec `⌘⇧R`. Le site fonctionne aussi hors ligne, il garde donc parfois l'ancienne version en mémoire une fois de plus.

**Si une croix rouge ❌ apparaît dans Actions** : clique dessus pour voir l'étape en erreur. Le plus souvent, c'est une erreur dans le code. Avant d'envoyer, tu peux vérifier sur ton Mac avec `npm run build` dans le terminal de VS Code.

---

## En option : l'assistant avec l'IA (Claude)

Sur GitHub Pages, l'assistant « Une question ? » répond avec **sa base locale** : des réponses validées, gratuites, sans serveur. Pour qu'il rédige ses réponses avec l'IA Claude, il faut un petit serveur. C'est le rôle de **Netlify**, gratuit pour un petit site.

1. Crée une clé API sur **https://console.anthropic.com**, dans **API Keys**, et ajoute un peu de crédit. Ne la donne à personne et ne la mets jamais dans le code.
2. Crée un compte sur **https://app.netlify.com**, avec « Sign up with GitHub ».
3. **Add new site → Import an existing project → GitHub**, puis choisis `CancerVision-3D`. Les réglages sont déjà dans `netlify.toml` : clique sur **Deploy**.
4. Dans **Site configuration → Environment variables**, ajoute la variable :
   - nom : `ANTHROPIC_API_KEY`
   - valeur : ta clé
5. Dans **Deploys**, clique sur **Trigger deploy**.

Le site Netlify aura sa propre adresse (`…netlify.app`), avec l'assistant IA. Les deux adresses peuvent coexister : chaque *push* met à jour les deux.

---

## Avant de partager largement

- Faire relire les textes médicaux par un professionnel de santé : [CONTENU_A_RELIRE.md](CONTENU_A_RELIRE.md) (306 éléments, cases à cocher).
- Vérifier les centres de dépistage et les informations ivoiriennes avec le PNLCa.

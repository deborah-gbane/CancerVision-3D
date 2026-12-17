/**
 * CancerVision 3D — point d'entrée
 * Vérifie WebGL2, puis démarre l'application.
 */
import './styles/main.css'
import { App } from './core/App'
import { SCREENING, SIGNS, SIGNS_NOTE } from './content/chapters58'
import { CI_EMERGENCY, CI_KEY_FACTS, CI_SITES } from './content/cotedivoire'

const root = document.querySelector<HTMLElement>('#app')!

function webgl2Available(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

if (!webgl2Available()) {
  // sans 3D, l'essentiel reste lisible
  const list = (items: string[]) => `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`
  root.innerHTML = `<main class="fallback text"><h1>CancerVision 3D</h1>
    <p>Votre navigateur ne peut pas afficher la 3D. Voici l’essentiel en texte. Outil éducatif, ne remplace pas un avis médical.</p>
    <h2>Les signes qui doivent faire consulter</h2>${list(SIGNS.map((s) => `<b>${s.title}.</b> ${s.text}`))}<p>${SIGNS_NOTE}</p>
    <h2>Quand se faire dépister</h2>${list(SCREENING.ci.map((s) => `<b>${s.title}.</b> ${s.text}`))}
    <h2>Où aller en Côte d’Ivoire</h2>${list(CI_KEY_FACTS)}${list(CI_SITES.map((s) => `<b>${s.name}</b> (${s.city}). ${s.offer}`))}
    <p>Urgences : ${CI_EMERGENCY.map((e) => `${e.label} ${e.number}`).join(' · ')}</p></main>`
} else {
  // mode hors ligne : uniquement en production (en développement, le cache gênerait le rechargement à chaud)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}))
  }
  const app = new App(root)
  // en développement uniquement : accès pour les tests automatisés
  if (import.meta.env.DEV) (window as unknown as { __app: App }).__app = app
  app.start().catch((err) => {
    console.error(err)
    root.insertAdjacentHTML('beforeend', `<div class="fallback"><h1>Erreur de chargement</h1><p>${String(err?.message ?? err)}</p></div>`)
  })
}

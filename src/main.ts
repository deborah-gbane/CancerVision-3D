/**
 * CancerVision 3D — point d'entrée
 * Vérifie WebGL2, puis démarre l'application.
 */
import './styles/main.css'
import { App } from './core/App'

const root = document.querySelector<HTMLElement>('#app')!

function webgl2Available(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

if (!webgl2Available()) {
  root.innerHTML = `<div class="fallback"><h1>CancerVision 3D</h1>
    <p>Votre navigateur ne prend pas en charge WebGL 2, nécessaire à la visualisation 3D.
    Essayez une version récente de Chrome, Firefox, Safari ou Edge.</p></div>`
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

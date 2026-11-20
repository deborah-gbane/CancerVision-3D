import { defineConfig } from 'vite'

export default defineConfig({
  // chemins relatifs : le site fonctionne à la racine (Netlify) comme dans un sous-dossier (GitHub Pages)
  base: './',
  build: {
    target: 'es2022',
    // three.js seul pèse ~650 kB minifié : seuil relevé pour éviter un faux avertissement
    chunkSizeWarningLimit: 1200,
  },
  server: { port: 5173, open: false },
})

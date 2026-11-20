/*
 * CancerVision 3D — service worker (mode hors ligne)
 * - pages : réseau d'abord (toujours la dernière version), cache en secours hors ligne
 * - fichiers versionnés, modèles, voix, WASM : cache d'abord (ils ne changent jamais à URL égale)
 * Tout ce qui a été chargé une fois reste disponible sans connexion.
 */
const CACHE = 'cv3d-v2'
const CORE = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './icons/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // ressources externes (polices Google) : cache opportuniste
  const sameOrigin = url.origin === self.location.origin
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./index.html', copy))
          return res
        })
        .catch(() => caches.match('./index.html')),
    )
    return
  }
  if (!sameOrigin && !url.hostname.endsWith('gstatic.com') && !url.hostname.endsWith('googleapis.com')) return
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && (res.type === 'basic' || res.type === 'cors')) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        }),
    ),
  )
})

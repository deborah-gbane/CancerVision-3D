import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

/* ------------------------------------------------------------------ */
/* Contenus                                                            */
/* ------------------------------------------------------------------ */

type Structure = { id: string; name: string; text: string; color: number }
type Mod = {
  id: string
  name: string
  sub: string
  title: string
  lead: string
  soon?: boolean
  points?: string[]
  gestures?: [string, string][]
}

const STRUCTURES: Structure[] = [
  {
    id: 'adipose',
    name: 'Tissu adipeux',
    text: 'La graisse qui entoure la glande et donne son volume au sein.',
    color: 0xffb199,
  },
  {
    id: 'gland',
    name: 'Tissu glandulaire',
    text: 'Le tissu qui regroupe les lobules et les canaux.',
    color: 0x8b5cf6,
  },
  {
    id: 'lobules',
    name: 'Lobules',
    text: 'De petites structures qui produisent le lait.',
    color: 0xff6b81,
  },
  {
    id: 'ducts',
    name: 'Canaux galactophores',
    text: 'Des conduits qui acheminent le lait des lobules vers le mamelon.',
    color: 0xc4a1ff,
  },
  {
    id: 'nipple',
    name: 'Mamelon',
    text: 'Le point où les canaux débouchent à la surface.',
    color: 0xff8fa3,
  },
]

const MODULES: Mod[] = [
  {
    id: 'anatomie',
    name: 'Anatomie 3D',
    sub: 'Structures du sein',
    title: 'Anatomie du sein',
    lead: 'Explore la glande, les canaux et les tissus qui les entourent.',
  },
  {
    id: 'cancer',
    name: 'Comprendre le cancer',
    sub: 'Tumeurs et évolution',
    title: 'Quand une cellule change',
    lead: 'Comment une cellule normale devient tumorale, et pourquoi tous les cancers ne se ressemblent pas.',
    soon: true,
    points: [
      'La transformation cellulaire',
      'Lésions non invasives et cancers invasifs',
      'Les principaux sous-types',
      "L'évolution d'une tumeur",
    ],
  },
  {
    id: 'cellules',
    name: 'Exploration cellulaire',
    sub: "De l'organe à la cellule",
    title: 'Du sein à la cellule',
    lead: "Zoome de l'échelle anatomique jusqu'aux cellules normales et cancéreuses.",
    soon: true,
    points: ["Passer à l'échelle microscopique", 'Cellules normales', 'Cellules cancéreuses'],
  },
  {
    id: 'gestes',
    name: 'Contrôle gestuel',
    sub: 'Webcam et mains',
    title: 'Tes mains comme manette',
    lead: 'Pivote, zoome et sélectionne avec la webcam. La souris reste disponible.',
    soon: true,
    gestures: [
      ['Main ouverte', 'Afficher le modèle'],
      ['Poing fermé', 'Réinitialiser la vue'],
      ['Pincer', 'Sélectionner une structure'],
      ['Déplacer la main', 'Faire pivoter'],
      ['Deux mains écartées', 'Zoom avant'],
      ['Deux mains rapprochées', 'Zoom arrière'],
    ],
  },
]

const NOTE =
  'Modèle provisoire et simplifié. Usage éducatif uniquement : ne remplace pas un avis médical.'

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')

/* ------------------------------------------------------------------ */
/* Interface                                                           */
/* ------------------------------------------------------------------ */

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <header class="bar">
    <div class="brand"><span class="brand-dot"></span>CancerVision 3D</div>
    <button class="pill" disabled title="Le contrôle gestuel arrive à la phase 4">Gestes bientôt</button>
  </header>
  <div class="layout">
    <nav class="side" aria-label="Modules">
      <p class="side-title">Modules</p>
      ${MODULES.map(
        (m) => `<button class="mod" data-mod="${m.id}">
          <span class="mod-name">${m.name}</span>
          <span class="mod-sub">${m.sub}</span>
        </button>`,
      ).join('')}
    </nav>
    <section class="stage" aria-label="Visualisation 3D">
      <div class="tag" id="tag"><i></i><span></span></div>
      <div class="stage-foot">
        <span>Glisse pour pivoter, molette pour zoomer</span>
        <button id="reset" type="button">Recentrer</button>
      </div>
    </section>
    <aside class="panel" id="panel" aria-live="polite"></aside>
  </div>
`

const stage = app.querySelector<HTMLElement>('.stage')!
const panel = app.querySelector<HTMLElement>('#panel')!
const tag = app.querySelector<HTMLElement>('#tag')!

let activeModule = 'anatomie'
let selected: string | null = null

/* ------------------------------------------------------------------ */
/* Scène Three.js (modèle provisoire)                                  */
/* ------------------------------------------------------------------ */

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
stage.prepend(renderer.domElement)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50)
const HOME = new THREE.Vector3(0, 0.3, 6.2)
camera.position.copy(HOME)

const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true
controls.enablePan = false
controls.minDistance = 3
controls.maxDistance = 10
controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
controls.autoRotateSpeed = 0.8
controls.addEventListener('start', () => (controls.autoRotate = false))

scene.add(new THREE.HemisphereLight(0xc9b8ff, 0x1a1030, 0.9))
const key = new THREE.DirectionalLight(0xffd6dc, 1.4)
key.position.set(3, 4, 5)
scene.add(key)
const rim = new THREE.DirectionalLight(0x8b5cf6, 1.2)
rim.position.set(-4, 1, -3)
scene.add(rim)

const BASE_OPACITY: Record<string, number> = {
  adipose: 0.10,
  gland: 0.20,
  lobules: 0.95,
  ducts: 0.9,
  nipple: 1,
}
const BIG = ['adipose', 'gland']

const mats: Record<string, THREE.MeshStandardMaterial> = {}
for (const s of STRUCTURES) {
  mats[s.id] = new THREE.MeshStandardMaterial({
    color: s.color,
    emissive: s.color,
    emissiveIntensity: 0.25,
    roughness: 0.45,
    transparent: true,
    opacity: BASE_OPACITY[s.id],
    depthWrite: false,
    side: THREE.DoubleSide,
  })
}

const model = new THREE.Group()
scene.add(model)

function add(geo: THREE.BufferGeometry, id: string) {
  const mesh = new THREE.Mesh(geo, mats[id])
  mesh.userData.sid = id
  mesh.renderOrder = id === 'adipose' ? 0 : id === 'gland' ? 1 : 2
  model.add(mesh)
  return mesh
}

add(new THREE.SphereGeometry(1.5, 64, 48), 'adipose').scale.set(1, 1, 0.85)
const gland = add(new THREE.SphereGeometry(0.85, 48, 32), 'gland')
gland.scale.set(1, 1, 0.7)
gland.position.z = 0.1
add(new THREE.SphereGeometry(0.12, 24, 16), 'nipple').position.set(0, 0, 1.3)

// Canaux et lobules (aléatoire reproductible)
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const start = new THREE.Vector3(0, 0, 1.25)
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2 + rnd() * 0.3
  const r = 0.55 + rnd() * 0.4
  const end = new THREE.Vector3(Math.cos(a) * r * 1.1, Math.sin(a) * r, -0.1 - rnd() * 0.35)
  const mid = new THREE.Vector3(end.x * 0.45, end.y * 0.45, 0.75)
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, end]), 24, 0.018, 6), 'ducts')
  for (let k = 0; k < 4; k++) {
    add(new THREE.SphereGeometry(0.05 + rnd() * 0.03, 12, 10), 'lobules').position.set(
      end.x + (rnd() - 0.5) * 0.2,
      end.y + (rnd() - 0.5) * 0.2,
      end.z + (rnd() - 0.5) * 0.15,
    )
  }
}

;(window as any).__debug3d = { scene, camera, model, renderer }

function paint() {
  for (const s of STRUCTURES) {
    const hit = selected === s.id
    const big = BIG.includes(s.id)
    mats[s.id].opacity =
      selected === null ? BASE_OPACITY[s.id] : hit ? (big ? 0.5 : 1) : big ? 0.06 : 0.22
    mats[s.id].emissiveIntensity = hit ? 0.7 : 0.25
  }
}

function resize() {
  const { clientWidth: w, clientHeight: h } = stage
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe(stage)
resize()

renderer.setAnimationLoop(() => {
  controls.update()
  renderer.render(scene, camera)
})

app.querySelector('#reset')!.addEventListener('click', () => {
  camera.position.copy(HOME)
  controls.target.set(0, 0, 0)
  controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  controls.update()
})

/* ------------------------------------------------------------------ */
/* Sélection (clic sur le modèle ou dans la liste)                     */
/* ------------------------------------------------------------------ */

const ray = new THREE.Raycaster()
const ptr = new THREE.Vector2()
let down = { x: 0, y: 0 }

renderer.domElement.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }))
renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return // c'était un glissement
  if (activeModule !== 'anatomie') return
  const r = renderer.domElement.getBoundingClientRect()
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  ray.setFromCamera(ptr, camera)
  const hits = ray.intersectObjects(model.children, false)
  const pick = hits.find((h) => !BIG.includes(h.object.userData.sid)) ?? hits[0]
  select(pick && pick.object.userData.sid !== selected ? pick.object.userData.sid : null)
})

function select(id: string | null) {
  selected = id
  paint()

  const s = STRUCTURES.find((x) => x.id === id)
  tag.classList.toggle('on', !!s)
  if (s) {
    tag.style.setProperty('--c', hex(s.color))
    tag.querySelector('span')!.textContent = s.name
  }

  panel.querySelectorAll<HTMLButtonElement>('.item').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.sid === id))
  })
  const detail = panel.querySelector<HTMLElement>('.detail')
  if (detail) {
    detail.innerHTML = s
      ? `<strong>${s.name}</strong>${s.text}`
      : `<strong>Choisis une structure</strong>Clique sur le modèle ou sur la liste pour en savoir plus.`
    detail.style.animation = 'none'
    void detail.offsetWidth
    detail.style.animation = ''
  }
}

/* ------------------------------------------------------------------ */
/* Modules et panneau                                                  */
/* ------------------------------------------------------------------ */

function renderPanel() {
  const m = MODULES.find((x) => x.id === activeModule)!
  let body = ''

  if (m.id === 'anatomie') {
    body = `
      <ul class="list">
        ${STRUCTURES.map(
          (s) => `<li><button class="item" type="button" data-sid="${s.id}"
            aria-pressed="false" style="--c:${hex(s.color)}"><i></i>${s.name}</button></li>`,
        ).join('')}
      </ul>
      <div class="detail"></div>`
  } else {
    body = `<span class="chip">Bientôt disponible</span>`
    if (m.points) {
      body += `<ul class="gestures">${m.points.map((p) => `<li><span>${p}</span></li>`).join('')}</ul>`
    }
    if (m.gestures) {
      body += `<ul class="gestures">${m.gestures
        .map(([g, a]) => `<li><span>${g}</span><span>${a}</span></li>`)
        .join('')}</ul>`
    }
  }

  panel.innerHTML = `<h1>${m.title}</h1><p class="lead">${m.lead}</p>${body}<p class="note">${NOTE}</p>`
  select(null)
}

function setModule(id: string) {
  activeModule = id
  app.querySelectorAll<HTMLButtonElement>('.mod').forEach((b) => {
    b.setAttribute('aria-current', String(b.dataset.mod === id))
  })
  renderPanel()
}

app.querySelector('.side')!.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.mod')
  if (btn) setModule(btn.dataset.mod!)
})

panel.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.item')
  if (btn) select(selected === btn.dataset.sid ? null : btn.dataset.sid!)
})

setModule('anatomie')
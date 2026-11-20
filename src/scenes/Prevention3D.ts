/**
 * Chapitre 7 — objets 3D de la prévention
 *  - PalpationHand : pulpes lumineuses qui palpent le sein — celles de la
 *    personne (webcam, souris) ou la démonstration selon un schéma
 *    (circulaire, vertical, radial), avec trace du parcours
 *  - Mammograph    : plaques de compression + cliché radiologique simulé
 *    (rendu orthographique « densité » → image en niveaux de gris)
 */
import * as THREE from 'three'
import type { LayerSystem } from '../anatomy/LayerSystem'
import type { LayerId } from '../content/layers'
import type { PalpationPattern } from '../content/chapters58'
import { BREAST, LEFT_BREAST, breastPoint } from '../anatomy/torsoMath'
import { createRng } from '../utils/random'

const F = LEFT_BREAST

/* ================================================================== */
/* Main de palpation                                                   */
/* ================================================================== */
function patternUV(p: PalpationPattern, t: number): [number, number] {
  const Rm = BREAST.R * 1.12
  if (p === 'circular') {
    const r = Rm * (1 - t) + 0.04 * t
    const a = t * Math.PI * 8
    return [r * Math.cos(a), r * Math.sin(a)]
  }
  if (p === 'vertical') {
    const strips = 7
    const k = Math.min(strips - 1, Math.floor(t * strips))
    const tt = t * strips - k
    const u = -Rm + ((k + 0.5) * 2 * Rm) / strips
    const h = Math.sqrt(Math.max(0, Rm * Rm - u * u))
    const v = k % 2 === 0 ? h - 2 * h * tt : -h + 2 * h * tt
    return [u, v]
  }
  const spokes = 8
  const k = Math.min(spokes - 1, Math.floor(t * spokes))
  const tt = t * spokes - k
  const r = Rm * (1 - Math.abs(2 * tt - 1))
  const a = (k / spokes) * Math.PI * 2 + Math.PI / 2
  return [r * Math.cos(a), r * Math.sin(a)]
}

/** Grille de couverture : quelles zones du sein ont été palpées. */
const GRID = 22
const RM = BREAST.R * 1.12
/** écart entre les pulpes de l'index, du majeur et de l'annulaire (≈ 2 cm) */
const FINGER_GAP = 0.2

type UV = { u: number; v: number }

/**
 * Autopalpation — sans main de synthèse.
 *  - webcam : ce sont les vraies pulpes de la personne (index, majeur,
 *    annulaire), vues à l'écran, qui palpent le sein là où elles se posent ;
 *  - souris / tactile : trois pulpes sous le pointeur ;
 *  - démonstration : trois pulpes lumineuses parcourent le sein selon le schéma.
 * Chaque pulpe est un repère lumineux posé sur la peau, qui « palpote ».
 */
export class PalpationHand {
  readonly group = new THREE.Group()
  pattern: PalpationPattern = 'circular'
  /** false : démonstration automatique ; true : la personne palpe (webcam ou souris) */
  interactive = false
  /** conservé pour compatibilité : la webcam ne montre plus aucune main fictive */
  cameraMode = false
  /** pointeur souris / tactile (u, v du sein), null = relâché */
  private input: UV | null = null
  /** pulpes réelles (webcam), mises à jour à chaque image */
  private live: { tips: UV[]; t: number } | null = null
  private readonly pads: { group: THREE.Group; cur: UV; ok: boolean }[] = []
  private readonly cells: { u: number; v: number; seen: boolean }[] = []
  private readonly discs: THREE.InstancedMesh
  private readonly lump = { u: 0, v: 0, found: false, hidden: true }
  private readonly lumpMarker: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>
  private lumpPulse = 0
  onLumpFound: () => void = () => {}
  onCoverage: (ratio: number) => void = () => {}
  private readonly trail: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>
  private readonly TRAIL_N = 600
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private builtFor: PalpationPattern | null = null

  constructor() {
    this.trail = new THREE.Line(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.TRAIL_N * 3), 3)),
      new THREE.LineBasicMaterial({ color: '#00E5FF', transparent: true, opacity: 0.75, depthTest: false }),
    )
    this.trail.renderOrder = 13
    this.trail.frustumCulled = false

    // pastilles de couverture (une par case de la grille inscrite dans le sein)
    for (let i = 0; i < GRID; i++)
      for (let j = 0; j < GRID; j++) {
        const u = -RM + ((i + 0.5) * 2 * RM) / GRID
        const v = -RM + ((j + 0.5) * 2 * RM) / GRID
        if (u * u + v * v <= RM * RM) this.cells.push({ u, v, seen: false })
      }
    this.discs = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.026, 14),
      new THREE.MeshBasicMaterial({ color: '#00E5FF', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      this.cells.length,
    )
    this.discs.renderOrder = 13
    this.discs.frustumCulled = false
    this.lumpMarker = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.35, 0.5), toneMapped: false, transparent: true }))
    this.lumpMarker.renderOrder = 13

    // trois pulpes : point lumineux + anneau de pression
    const dotGeo = new THREE.CircleGeometry(0.03, 20)
    const ringGeo = new THREE.RingGeometry(0.05, 0.062, 40)
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group()
      const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.1), toneMapped: false, transparent: true, depthTest: false, side: THREE.DoubleSide }))
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#00E5FF', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))
      ring.name = 'ring'
      dot.renderOrder = ring.renderOrder = 14
      g.add(ring, dot)
      g.visible = false
      this.pads.push({ group: g, cur: { u: 0, v: 0 }, ok: false })
      this.group.add(g)
    }
    this.group.add(this.trail, this.discs, this.lumpMarker)
    this.group.visible = false
    this.resetExercise()
  }

  /** Recommence l'exercice : couverture vide, nouvelle anomalie cachée à un endroit aléatoire. */
  resetExercise(withLump = true) {
    for (const c of this.cells) c.seen = false
    const r = BREAST.R * (0.3 + Math.random() * 0.45)
    const a = Math.random() * Math.PI * 2
    Object.assign(this.lump, { u: r * Math.cos(a), v: r * Math.sin(a), found: false, hidden: withLump })
    this.lumpPulse = 0
    this.syncDiscs()
  }

  /** Pulpes réelles (webcam) : positions (u, v) sur le sein des doigts posés dessus ; null = main absente. */
  setTouches(tips: UV[] | null) {
    this.live = tips ? { tips, t: performance.now() } : null
  }

  private get liveActive() {
    return this.interactive && !!this.live && performance.now() - this.live.t < 300
  }

  setInput(uv: UV | null) {
    this.input = uv
  }

  get coverage() {
    return this.cells.filter((c) => c.seen).length / this.cells.length
  }

  private syncDiscs() {
    const p = new THREE.Vector3()
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), F.normal)
    const one = new THREE.Vector3(1, 1, 1)
    const zero = new THREE.Vector3(0, 0, 0)
    this.cells.forEach((c, i) => {
      this.surface(c.u, c.v, 0.01, p)
      this.discs.setMatrixAt(i, this.m.compose(p, q, c.seen ? one : zero))
    })
    this.discs.instanceMatrix.needsUpdate = true
  }

  /** Une pulpe au point (u, v) : marque les cases touchées, détecte l'anomalie. */
  private touch(u: number, v: number) {
    if (Math.hypot(u, v) > RM * 1.05) return // hors du sein
    let changed = false
    for (const c of this.cells) {
      if (!c.seen && Math.hypot(c.u - u, c.v - v) < 0.075) {
        c.seen = true
        changed = true
      }
    }
    if (changed) {
      this.syncDiscs()
      this.onCoverage(this.coverage)
    }
    if (this.lump.hidden && !this.lump.found && Math.hypot(this.lump.u - u, this.lump.v - v) < 0.07) {
      this.lump.found = true
      this.onLumpFound()
    }
  }

  /** transformation de taille du sein (morphologie), fournie par la scène */
  transform: (p: THREE.Vector3) => THREE.Vector3 = (p) => p

  private surface(u: number, v: number, lift: number, out = new THREE.Vector3()) {
    return this.transform(breastPoint(u, v, 1, out)).addScaledVector(F.normal, lift)
  }

  private buildTrail() {
    const arr = this.trail.geometry.attributes.position.array as Float32Array
    const p = new THREE.Vector3()
    for (let i = 0; i < this.TRAIL_N; i++) {
      const [u, v] = patternUV(this.pattern, i / (this.TRAIL_N - 1))
      this.surface(u, v, 0.012, p).toArray(arr, i * 3)
    }
    this.trail.geometry.attributes.position.needsUpdate = true
    this.builtFor = this.pattern
  }

  /** Trois pulpes côte à côte, centrées sur (u, v) (souris et démonstration). */
  private static threeFingers(u: number, v: number): UV[] {
    return [-1, 0, 1].map((k) => ({ u: u + k * FINGER_GAP * 0.5, v: v - Math.abs(k) * 0.03 }))
  }

  /** Place les repères lumineux des pulpes (lissés) ; ils « palpotent » en petits cercles. */
  private placePads(tips: UV[], time: number, press: number) {
    this.q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), F.normal)
    this.pads.forEach((pad, i) => {
      const t = tips[i]
      pad.group.visible = !!t
      if (!t) {
        pad.ok = false
        return
      }
      const k = pad.ok ? 0.45 : 1
      pad.cur.u += (t.u - pad.cur.u) * k
      pad.cur.v += (t.v - pad.cur.v) * k
      pad.ok = true
      const a = time * 9 + i * 2.1
      const u = pad.cur.u + Math.cos(a) * 0.012 * press
      const v = pad.cur.v + Math.sin(a) * 0.012 * press
      this.surface(u, v, 0.016, pad.group.position)
      pad.group.quaternion.copy(this.q)
      const ring = pad.group.getObjectByName('ring')!
      ring.scale.setScalar(1 + 0.25 * press * (0.5 + 0.5 * Math.sin(time * 14 + i)))
    })
  }

  update(visible: boolean, time: number, reducedMotion: boolean) {
    this.group.visible = visible
    if (!visible) return
    this.trail.visible = !this.interactive
    this.discs.visible = this.interactive
    // anomalie : invisible tant qu'elle n'a pas été trouvée sous les doigts
    this.lumpPulse += ((this.interactive && this.lump.found ? 1 : 0) - this.lumpPulse) * 0.1
    this.lumpMarker.visible = this.lumpPulse > 0.01
    this.surface(this.lump.u, this.lump.v, 0.02, this.lumpMarker.position)
    this.lumpMarker.scale.setScalar(this.lumpPulse * (1 + 0.2 * Math.sin(time * 5)))

    let tips: UV[] = []
    if (this.interactive) {
      if (this.liveActive) tips = this.live!.tips // les vraies pulpes, en temps réel
      else if (this.input) tips = PalpationHand.threeFingers(this.input.u, this.input.v)
      for (const t of tips) this.touch(t.u, t.v)
    } else {
      if (this.builtFor !== this.pattern) this.buildTrail()
      const t = ((time * (reducedMotion ? 0.02 : 0.055)) % 1 + 1) % 1
      this.trail.geometry.setDrawRange(0, Math.max(2, Math.floor(t * this.TRAIL_N)))
      const [u0, v0] = patternUV(this.pattern, t)
      tips = PalpationHand.threeFingers(u0, v0)
    }
    this.placePads(tips, time, reducedMotion ? 0 : 1)
  }
}

/* ================================================================== */
/* Mammographe                                                         */
/* ================================================================== */
const DENSITY: Partial<Record<LayerId, number>> = { L1: 0.018, L2: 0.01, L4: 0.06, L5: 0.05, L6: 0.04, L7: 0.02 }

const densityVertex = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  varying float vFacing;
  void main() {
    vec3 transformed = position;
    #ifdef USE_INSTANCING
      vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
      vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    #else
      vec4 wp = modelMatrix * vec4(transformed, 1.0);
      vec3 n = normalize(mat3(modelMatrix) * normal);
    #endif
    vFacing = abs(n.y); // la caméra regarde selon -Y (incidence cranio-caudale)
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`
const densityFragment = /* glsl */ `
  uniform float uDensity;
  varying float vFacing;
  void main() {
    gl_FragColor = vec4(vec3(uDensity * (0.3 + 0.7 * vFacing)), 1.0);
  }
`
function densityMaterial(d: number) {
  return new THREE.ShaderMaterial({
    vertexShader: densityVertex,
    fragmentShader: densityFragment,
    uniforms: { uDensity: { value: d } },
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
}

export class Mammograph {
  readonly group = new THREE.Group()
  private readonly top: THREE.Mesh
  private readonly bottom: THREE.Mesh
  private readonly calcs: THREE.Vector3[] = []

  constructor() {
    const plateGeo = new THREE.BoxGeometry(1.9, 0.035, 1.6)
    const plateMat = new THREE.MeshPhysicalMaterial({ color: '#cfefff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.22, depthWrite: false })
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(plateGeo), new THREE.LineBasicMaterial({ color: '#7DF9FF', transparent: true, opacity: 0.8 }))
    this.top = new THREE.Mesh(plateGeo, plateMat)
    this.top.add(edges)
    this.bottom = new THREE.Mesh(plateGeo, plateMat)
    this.bottom.add(edges.clone())
    this.top.renderOrder = this.bottom.renderOrder = 11
    this.group.add(this.top, this.bottom)
    this.group.visible = false
    // micro-calcifications regroupées (signe radiologique de carcinome in situ)
    const rng = createRng(91)
    const c = F.center.clone().addScaledVector(F.normal, 0.25).addScaledVector(F.tangent, 0.12).addScaledVector(F.bitangent, 0.1)
    for (let i = 0; i < 14; i++) this.calcs.push(c.clone().add(new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(0.05)))
  }

  update(visible: boolean, compress: number, pivot: THREE.Vector3) {
    this.group.visible = visible
    if (!visible) return
    const gap = 1.45 - 0.72 * compress
    const back = F.normal.clone().multiplyScalar(0.25)
    this.top.position.copy(pivot).add(back).setY(pivot.y + gap / 2)
    this.bottom.position.copy(pivot).add(back).setY(pivot.y - gap / 2)
    this.top.rotation.y = this.bottom.rotation.y = Math.atan2(F.normal.x, F.normal.z)
  }

  /**
   * Cliché simulé (incidence cranio-caudale) : chaque structure ajoute sa densité
   * radiologique ; la graisse est transparente aux rayons, la glande et la tumeur
   * sont denses (blanches), les calcifications très denses.
   */
  capture(renderer: THREE.WebGLRenderer, layers: LayerSystem, tumor: THREE.Object3D | null, size = 384): HTMLCanvasElement {
    const xray = new THREE.Scene()
    const add = (src: THREE.Object3D, d: number) => {
      src.updateWorldMatrix(true, true)
      src.traverse((o) => {
        if (!o.visible) return
        const mat = densityMaterial(d)
        let clone: THREE.Mesh | null = null
        if ((o as THREE.InstancedMesh).isInstancedMesh) {
          const im = o as THREE.InstancedMesh
          const c = new THREE.InstancedMesh(im.geometry, mat, im.count)
          c.instanceMatrix = im.instanceMatrix
          clone = c
        } else if ((o as THREE.Mesh).isMesh) clone = new THREE.Mesh((o as THREE.Mesh).geometry, mat)
        if (!clone) return
        clone.matrixAutoUpdate = false
        clone.matrixWorldAutoUpdate = false
        clone.matrix.copy(o.matrixWorld)
        clone.matrixWorld.copy(o.matrixWorld)
        clone.frustumCulled = false
        xray.add(clone)
      })
    }
    // densité radiologique pondérée par la morphologie (sein jeune = glande plus dense)
    for (const [id, d] of Object.entries(DENSITY)) add(layers.byId[id as LayerId].group, d! * (layers.morph[id as LayerId] ?? 1))
    if (tumor) {
      add(tumor, 0.32)
      const g = new THREE.SphereGeometry(0.006, 6, 4)
      for (const p of this.calcs) {
        const m = new THREE.Mesh(g, densityMaterial(1))
        m.position.copy(p)
        m.updateMatrixWorld()
        xray.add(m)
      }
    }

    // caméra orthographique au-dessus du sein, regard vers le bas
    const P = layers.compressPivot.clone().addScaledVector(F.normal, 0.1)
    const half = BREAST.R * 1.35
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 10)
    cam.position.copy(P).add(new THREE.Vector3(0, 4, 0))
    cam.up.set(F.normal.x, 0, F.normal.z) // mamelon vers le haut de l'image
    cam.lookAt(P)

    const rt = new THREE.WebGLRenderTarget(size, size)
    const prevTarget = renderer.getRenderTarget()
    const prevClear = renderer.getClearColor(new THREE.Color())
    const prevAlpha = renderer.getClearAlpha()
    renderer.setRenderTarget(rt)
    renderer.setClearColor(0x000000, 1)
    renderer.clear()
    renderer.render(xray, cam)
    const px = new Uint8Array(size * size * 4)
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, px)
    renderer.setRenderTarget(prevTarget)
    renderer.setClearColor(prevClear, prevAlpha)
    rt.dispose()
    xray.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose?.())

    // développement : densité → niveaux de gris (blanc = dense), grain et vignettage du film
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const g = canvas.getContext('2d')!
    const img = g.createImageData(size, size)
    const rng = createRng(7)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const src = ((size - 1 - y) * size + x) * 4 // readPixels part du bas
        const dens = px[src] / 255
        const dx = x / size - 0.5
        const dy = y / size - 0.5
        const vig = 1 - 0.35 * (dx * dx + dy * dy) * 4
        let v = (1 - Math.exp(-dens * 5.5)) * vig + (rng.next() - 0.5) * 0.05
        v = Math.min(1, Math.max(0, v * 1.15))
        const o = (y * size + x) * 4
        img.data[o] = img.data[o + 1] = img.data[o + 2] = v * 255
        img.data[o + 3] = 255
      }
    }
    g.putImageData(img, 0, 0)
    // annotations de cliché
    g.fillStyle = 'rgba(255,255,255,0.75)'
    g.font = '12px monospace'
    g.fillText('G · CC', 10, 20)
    g.fillText('SIMULATION', size - 92, size - 12)
    return canvas
  }
}

/* ================================================================== */
/* Échographe                                                          */
/* ================================================================== */
/** position de la tumeur pédagogique (identique à StageTumor) dans le repère du sein */
const TUMOR_UV = { u: BREAST.R * 0.45 * Math.cos(0.5), v: BREAST.R * 0.45 * Math.sin(0.5), s: 0.5 }

const hash2 = (x: number, y: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return h - Math.floor(h)
}

export class Ultrasound {
  readonly group = new THREE.Group()
  private readonly probe: THREE.Group
  private readonly sector: THREE.Mesh
  /** position latérale courante de la sonde (u) */
  private u = 0
  transform: (p: THREE.Vector3) => THREE.Vector3 = (p) => p
  private readonly W = 300
  private readonly H = 220
  private readonly SPAN = 0.5 // 5 cm de largeur de champ
  private readonly DEPTH = 0.6 // 6 cm de profondeur
  private frame = 0

  constructor() {
    this.probe = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.16), new THREE.MeshPhysicalMaterial({ color: '#e9eef2', roughness: 0.35, clearcoat: 0.6 }))
    body.position.z = 0.09
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.36, 16), new THREE.MeshPhysicalMaterial({ color: '#c9d2d9', roughness: 0.4 }))
    grip.rotation.x = Math.PI / 2
    grip.position.z = 0.33
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.01), new THREE.MeshBasicMaterial({ color: '#00E5FF' }))
    lens.position.z = 0.005
    this.probe.add(body, grip, lens)
    // plan de coupe acoustique, qui s'enfonce dans le sein
    const plane = new THREE.PlaneGeometry(this.SPAN, this.DEPTH)
    plane.translate(0, -this.DEPTH / 2, 0)
    this.sector = new THREE.Mesh(
      plane,
      new THREE.MeshBasicMaterial({ color: '#00E5FF', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    )
    this.sector.renderOrder = 13
    this.group.add(this.probe, this.sector)
    this.group.visible = false
  }

  update(visible: boolean, time: number, reducedMotion: boolean) {
    this.group.visible = visible
    if (!visible) return
    // balayage lent d'un bord à l'autre du sein, coupe passant par la zone de la tumeur
    this.u = Math.sin(time * (reducedMotion ? 0.08 : 0.25)) * BREAST.R * 0.75
    const p = this.transform(breastPoint(this.u, TUMOR_UV.v, 1))
    const n = F.normal
    // la sonde est posée perpendiculairement à la peau, grand axe selon la tangente
    const basis = new THREE.Matrix4().makeBasis(F.tangent, F.bitangent, n)
    this.probe.quaternion.setFromRotationMatrix(basis)
    this.probe.position.copy(p).addScaledVector(n, 0.005)
    const sb = new THREE.Matrix4().makeBasis(F.tangent, n, F.bitangent.clone().negate())
    this.sector.quaternion.setFromRotationMatrix(sb)
    this.sector.position.copy(p)
  }

  /** Image échographique simulée (mode B) de la coupe sous la sonde. */
  render(canvas: HTMLCanvasElement, anomaly: boolean, density: number) {
    const W = this.W
    const H = this.H
    if (canvas.width !== W) {
      canvas.width = W
      canvas.height = H
    }
    const g = canvas.getContext('2d')!
    const img = g.createImageData(W, H)
    const f = ++this.frame
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    // épaisseur du sein sous chaque colonne
    const thick = new Float32Array(W)
    for (let x = 0; x < W; x++) {
      const u = this.u + (x / W - 0.5) * this.SPAN
      thick[x] = breastPoint(u, TUMOR_UV.v, 1, a).distanceTo(breastPoint(u, TUMOR_UV.v, 0, b))
    }
    const tU = TUMOR_UV.u
    const tDepth = (1 - TUMOR_UV.s) * thick[Math.round(W / 2)]
    for (let y = 0; y < H; y++) {
      const depth = (y / H) * this.DEPTH
      for (let x = 0; x < W; x++) {
        const u = this.u + (x / W - 0.5) * this.SPAN
        const T = thick[x]
        const s = 1 - depth / T
        let v: number
        if (depth < 0.006) v = 0.9 // peau : ligne échogène
        else if (s > 0.55) {
          // graisse sous-cutanée : lobules sombres, cloisons claires (ligaments de Cooper)
          const cu = u / 0.035
          const cd = depth / 0.03
          let d1 = 9
          let d2 = 9
          for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++) {
              const gx = Math.floor(cu) + i
              const gy = Math.floor(cd) + j
              const px = gx + hash2(gx, gy)
              const py = gy + hash2(gy, gx + 7)
              const dd = Math.hypot(cu - px, cd - py)
              if (dd < d1) {
                d2 = d1
                d1 = dd
              } else if (dd < d2) d2 = dd
            }
          v = 0.16 + 0.55 * (1 - THREE.MathUtils.smoothstep(d2 - d1, 0, 0.12))
        } else if (s > 0.18) v = 0.28 + 0.38 * density // glande : échogène, plus claire si dense
        else if (s > 0.04) v = 0.18 // graisse rétro-mammaire
        else {
          const below = depth - T
          if (below < 0.08) v = 0.32 + 0.18 * (0.5 + 0.5 * Math.sin(depth * 420)) // muscle pectoral strié
          else {
            // côtes (arc brillant + ombre acoustique) ou plèvre puis poumon
            const ribPhase = ((u + 1) / 0.24) % 1
            const onRib = Math.abs(ribPhase - 0.5) < 0.17
            const ribTop = 0.1 + 0.012 * Math.cos((ribPhase - 0.5) * 9)
            if (onRib) v = below < ribTop ? 0.25 : below < ribTop + 0.012 ? 1 : 0.03
            else v = Math.abs(below - 0.12) < 0.006 ? 0.95 : 0.06 + 0.06 * (Math.floor(below / 0.06) % 2)
          }
        }
        // tumeur : masse hypoéchogène, irrégulière, plus haute que large, ombre postérieure
        if (anomaly) {
          const dx = (u - tU) / 0.07
          const dy = (depth - tDepth) / 0.085
          const ang = Math.atan2(dy, dx)
          const r = Math.hypot(dx, dy) * (1 + 0.16 * Math.sin(ang * 7) + 0.08 * Math.sin(ang * 13 + 1))
          if (r < 1) v = 0.06
          else if (r < 1.15) v = Math.max(v, 0.55)
          else if (depth > tDepth && Math.abs(u - tU) < 0.06) v *= 0.4
        }
        // chatoiement (speckle), atténuation avec la profondeur
        const sp = hash2(x * 1.3 + f * 0.01, y * 0.7)
        v *= 0.45 + 1.1 * sp * sp
        v *= 1 - 0.35 * (depth / this.DEPTH)
        const o = (y * W + x) * 4
        const c = Math.max(0, Math.min(255, v * 255))
        img.data[o] = img.data[o + 1] = img.data[o + 2] = c
        img.data[o + 3] = 255
      }
    }
    g.putImageData(img, 0, 0)
    // graduations de profondeur (1 cm) et annotations
    g.fillStyle = 'rgba(255,255,255,0.8)'
    g.font = '10px monospace'
    for (let cm = 1; cm <= 5; cm++) {
      const y = ((cm * 0.1) / this.DEPTH) * H
      g.fillRect(W - 8, y, 6, 1)
      g.fillText(`${cm}`, W - 20, y + 3)
    }
    g.fillText('ÉCHO · SEIN G', 6, 12)
    g.fillText('SIMULATION', 6, H - 6)
  }
}

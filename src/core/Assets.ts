/**
 * Chargement des modèles Blender (optionnel)
 * ------------------------------------------------------------------
 * Si public/models/breast.glb existe, ses objets L1_… à L8_… remplacent
 * les couches procédurales du même nom. Sinon, rien ne change : le site
 * fonctionne entièrement en procédural.
 *
 * Décodeurs : Draco (géométrie) et Basis/KTX2 (textures). Depuis three r16x,
 * DRACOLoader et KTX2Loader embarquent leurs décodeurs WASM (Vite les copie
 * dans dist/assets). Les chargeurs ne sont importés QUE si un GLB existe :
 * le bundle principal reste léger.
 */
import type * as THREE from 'three'
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

let loader: GLTFLoader | null = null

async function getLoader(renderer: THREE.WebGLRenderer): Promise<GLTFLoader> {
  if (loader) return loader
  const [{ GLTFLoader }, { DRACOLoader }, { KTX2Loader }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/loaders/DRACOLoader.js'),
    import('three/addons/loaders/KTX2Loader.js'),
  ])
  const ktx2 = new KTX2Loader().detectSupport(renderer)
  loader = new GLTFLoader().setDRACOLoader(new DRACOLoader()).setKTX2Loader(ktx2)
  return loader
}

/**
 * Charge un GLB s'il existe. Le serveur de dev de Vite renvoie index.html
 * (code 200) pour un fichier absent : on vérifie donc l'en-tête binaire « glTF ».
 */
export async function loadOptionalGLB(
  renderer: THREE.WebGLRenderer,
  url: string,
  onProgress?: (ratio: number) => void,
): Promise<GLTF | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const buf = await res.arrayBuffer()
    const magic = new TextDecoder().decode(new Uint8Array(buf, 0, 4))
    if (magic !== 'glTF') return null
    onProgress?.(1)
    return await (await getLoader(renderer)).parseAsync(buf, url.substring(0, url.lastIndexOf('/') + 1))
  } catch (err) {
    console.warn(`[Assets] ${url} ignoré :`, err)
    return null
  }
}

/** Remplace le contenu des groupes de couches par les objets GLB de même préfixe. */
export function applyGLBLayers(gltf: GLTF, groups: Record<string, THREE.Group>): string[] {
  const replaced: string[] = []
  for (const [name, group] of Object.entries(groups)) {
    const src = gltf.scene.getObjectByName(name)
    if (!src) continue
    const anchors = group.children.filter((c) => c.name.endsWith('_ancre'))
    group.clear()
    group.add(src, ...anchors)
    replaced.push(name)
  }
  return replaced
}

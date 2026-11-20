/**
 * Shader « hologramme scanner »
 * ------------------------------------------------------------------
 * Utilisé pour la peau du torse (cyan) et le squelette (blanc).
 *  - Fresnel : les bords (silhouette) brillent, le centre reste transparent.
 *  - Lignes de balayage fines + grille de coordonnées en espace monde (10 mm).
 *  - Bande lumineuse à la hauteur uScanY (ligne de scan qui parcourt le corps).
 *  - Révélation : pendant l'intro, seule la partie au-dessus de uRevealY existe.
 *  - Compatible avec les plans de coupe (clipping) de Three.js.
 *
 * Mélange additif + depthWrite false : le rendu « lumière » typique des
 * reconstructions volumiques, et pas de tri à gérer entre couches holo.
 */
import * as THREE from 'three'

export const hologramVertex = /* glsl */ `
  #include <common>
  #include <clipping_planes_pars_vertex>

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);

    vec4 mvPosition = viewMatrix * worldPos;
    gl_Position = projectionMatrix * mvPosition;
    #include <clipping_planes_vertex>
  }
`

export const hologramFragment = /* glsl */ `
  #include <common>
  #include <clipping_planes_pars_fragment>

  uniform vec3  uColor;
  uniform vec3  uScanColor;
  uniform float uTime;
  uniform float uScanY;      // hauteur monde de la ligne de scan
  uniform float uRevealY;    // tout ce qui est sous cette hauteur est masqué (intro)
  uniform float uOpacity;
  uniform float uFresnelPower;
  uniform float uBase;       // luminosité minimale (faces de face)
  uniform float uGrid;       // intensité de la grille de coordonnées

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  // Ligne fine anti-aliasée, répétée tous les "spacing" mètres-scène
  float gridLine(float coord, float spacing, float width) {
    float c = coord / spacing;
    float d = abs(fract(c - 0.5) - 0.5) / fwidth(c);
    return 1.0 - clamp(d / width, 0.0, 1.0);
  }

  // Bruit de hachage pour un léger scintillement
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  void main() {
    #include <clipping_planes_fragment>

    // --- Révélation progressive (intro) : bord doux et lumineux
    float reveal = smoothstep(uRevealY - 0.02, uRevealY + 0.06, vWorldPos.y);
    if (reveal <= 0.001) discard;
    float revealEdge = 1.0 - smoothstep(0.0, 0.18, vWorldPos.y - uRevealY);

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(vViewDir);
    float fresnel = pow(1.0 - abs(dot(N, V)), uFresnelPower);

    // --- Lignes de balayage horizontales (très fines, défilent lentement)
    float scanlines = 0.5 + 0.5 * sin(vWorldPos.y * 260.0 - uTime * 3.0);
    scanlines = mix(0.75, 1.0, scanlines);

    // --- Grille de coordonnées : tous les 10 mm (0.1 u), renforcée tous les 50 mm
    float g = max(gridLine(vWorldPos.y, 0.1, 1.0) * 0.35, gridLine(vWorldPos.y, 0.5, 1.2));
    g = max(g, gridLine(vWorldPos.x, 0.5, 1.0) * 0.5);

    // --- Bande de scan
    float d = abs(vWorldPos.y - uScanY);
    float band = exp(-d * d * 1400.0) * 0.9 + exp(-d * d * 60.0) * 0.12;

    float flicker = 0.94 + 0.06 * hash(vec2(floor(uTime * 24.0), 0.0));

    float intensity = (uBase + fresnel * 1.25 + g * uGrid) * scanlines * flicker;
    vec3 col = uColor * intensity + uScanColor * (band + revealEdge * 1.2);

    float alpha = clamp(intensity + band + revealEdge, 0.0, 1.0) * uOpacity * reveal;
    // AdditiveBlending = (SRC_ALPHA, ONE) : la couleur est pondérée par alpha au mélange
    gl_FragColor = vec4(col, alpha);
  }
`

/** Uniformes partagées par tous les matériaux holographiques (une seule mise à jour par frame). */
export const sharedScanUniforms = {
  uTime: { value: 0 },
  uScanY: { value: 10 },
  uRevealY: { value: -10 },
  uScanColor: { value: new THREE.Color('#7DF9FF') },
}

export interface HologramOptions {
  color: THREE.ColorRepresentation
  opacity?: number
  fresnelPower?: number
  base?: number
  grid?: number
}

export function createHologramMaterial(opts: HologramOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: hologramVertex,
    fragmentShader: hologramFragment,
    uniforms: {
      ...sharedScanUniforms, // mêmes objets {value} → partagés
      uColor: { value: new THREE.Color(opts.color) },
      uOpacity: { value: opts.opacity ?? 1 },
      uFresnelPower: { value: opts.fresnelPower ?? 2.2 },
      uBase: { value: opts.base ?? 0.04 },
      uGrid: { value: opts.grid ?? 0.25 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    clipping: true,
  })
}

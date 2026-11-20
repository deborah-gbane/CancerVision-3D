/**
 * Shaders du « portique » scanner :
 *  - nappe laser horizontale qui accompagne la ligne de scan
 *  - plateau au sol : grille polaire graduée (anneaux 50 mm, rayons 15°)
 */
import * as THREE from 'three'

/* ------------------------------------------------------------------ */
/* Nappe laser                                                         */
/* ------------------------------------------------------------------ */
const sheetVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const sheetFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 c = vUv - 0.5;
    float r = length(c * vec2(1.0, 1.35));
    // Disque elliptique très diffus, plus dense vers le bord (effet anneau de portique)
    float edge = smoothstep(0.5, 0.46, r);
    float ring = exp(-pow((r - 0.44) * 40.0, 2.0));
    // fines graduations radiales qui tournent lentement
    float ang = atan(c.y, c.x) + uTime * 0.15;
    float ticks = step(0.92, fract(ang * 36.0 / 6.2831853)) * smoothstep(0.40, 0.44, r) * edge;
    float body = edge * 0.06;
    float a = (body + ring * 0.45 + ticks * 0.35) * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`

export function createScanSheetMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: sheetVertex,
    fragmentShader: sheetFragment,
    uniforms: {
      uColor: { value: new THREE.Color('#00E5FF') },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
}

/* ------------------------------------------------------------------ */
/* Plateau polaire                                                     */
/* ------------------------------------------------------------------ */
const floorFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  float aaLine(float v, float w) {
    float d = abs(fract(v - 0.5) - 0.5) / fwidth(v);
    return 1.0 - clamp(d / w, 0.0, 1.0);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 10.0;          // 10 unités = 1 m de diamètre
    float r = length(p);
    float ang = atan(p.y, p.x) / 6.2831853;

    float rings = aaLine(r / 0.5, 1.0) * 0.55 + aaLine(r / 0.1, 0.8) * 0.12;
    float rays = aaLine(ang * 24.0, 1.0) * smoothstep(0.6, 1.2, r) * 0.35;
    float fade = smoothstep(5.0, 1.5, r);
    // impulsion qui part du centre
    float pulse = exp(-pow((r - mod(uTime * 0.9, 6.0)) * 3.0, 2.0)) * 0.35;

    float a = (rings + rays + pulse) * fade * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`

export function createFloorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: sheetVertex,
    fragmentShader: floorFragment,
    uniforms: {
      uColor: { value: new THREE.Color('#00E5FF') },
      uOpacity: { value: 0.55 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

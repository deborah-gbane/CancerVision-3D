/**
 * Shaders de l'échelle cellulaire
 *  - membrane basale : ligne dorée, fresnel, pulsation « sous pression »,
 *    rupture procédurale (trou à bord dentelé + fissures rayonnantes)
 *  - enveloppe fresnel (noyau agrandi à l'étape « mutation de l'ADN »)
 */
import * as THREE from 'three'

const vertex = /* glsl */ `
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const membraneFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uCrack;      // 0 = intacte, 1 = rompue
  uniform float uGlow;       // pulsation (canal sous pression)
  uniform float uOpacity;
  uniform float uRadius;
  uniform vec2 uCrackCenter; // (x, θ) — θ = 0 en haut, π en bas
  varying vec3 vPos;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    float th = atan(-vPos.z, vPos.y);
    vec2 d = vec2(vPos.x - uCrackCenter.x, (th - uCrackCenter.y) * uRadius);
    float dist = length(d);
    float ang = atan(d.y, d.x);
    float jag = dist + 0.35 * sin(ang * 7.0) + 0.18 * sin(ang * 13.0 + 1.3);
    float hole = uCrack * 1.7;
    if (uCrack > 0.01 && jag < hole) discard;

    float edge = uCrack * smoothstep(hole + 0.55, hole, jag);
    float rays = uCrack * step(0.93, fract(ang * 5.0 / 6.2831853 + 0.1)) * smoothstep(hole + 2.4, hole, dist);

    float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.0);
    // fines stries de collagène (texture de la lame basale)
    float weave = 0.85 + 0.15 * sin(vPos.x * 9.0 + th * 14.0);
    float pulse = 1.0 + uGlow * 0.55 * (0.5 + 0.5 * sin(uTime * 2.6));

    vec3 col = uColor * (0.45 + 1.1 * fres) * weave * pulse + vec3(1.0, 0.32, 0.18) * (edge * 2.6 + rays * 1.4);
    float a = clamp(uOpacity * (0.35 + 0.65 * fres) + edge + rays * 0.6, 0.0, 1.0);
    gl_FragColor = vec4(col, a);
  }
`

export function createMembraneMaterial(radius: number, crackCenter: THREE.Vector2): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: membraneFragment,
    uniforms: {
      uColor: { value: new THREE.Color('#FFC857') },
      uTime: { value: 0 },
      uCrack: { value: 0 },
      uGlow: { value: 0 },
      uOpacity: { value: 0.9 },
      uRadius: { value: radius },
      uCrackCenter: { value: crackCenter },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
}

const fresnelFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.4);
    gl_FragColor = vec4(uColor * (0.15 + 1.4 * fres), uOpacity * (0.08 + 0.9 * fres));
  }
`

export function createFresnelMaterial(color: THREE.ColorRepresentation): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fresnelFragment,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
}

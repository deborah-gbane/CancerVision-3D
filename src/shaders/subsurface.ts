/**
 * Diffusion sous-cutanée simulée (SSS « bon marché »)
 * ------------------------------------------------------------------
 * Un vrai SSS demande plusieurs passes. Ici on injecte dans le
 * MeshPhysicalMaterial deux termes peu coûteux :
 *  1. « wrap lighting » : la lumière déborde légèrement derrière le
 *     terminateur, avec une teinte rougeâtre (sang sous la peau).
 *  2. un léger rétro-éclairage aux bords (la peau fine laisse passer la lumière).
 * Le reste (PBR, sheen, clearcoat, tone mapping) reste celui de Three.js.
 */
import * as THREE from 'three'

export function applySubsurface(
  material: THREE.MeshPhysicalMaterial,
  color: THREE.ColorRepresentation = '#ff6a50',
  strength = 0.35,
): void {
  const uniforms = {
    uSSSColor: { value: new THREE.Color(color) },
    uSSSStrength: { value: strength },
  }
  material.userData.sss = uniforms

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uSSSColor;
         uniform float uSSSStrength;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          // N·V : 1 au centre, 0 sur la silhouette
          float nv = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
          float rim = pow(1.0 - nv, 2.5);
          // wrap : lumière diffuse adoucie, teintée
          vec3 wrap = uSSSColor * (0.35 + 0.65 * nv) * 0.25;
          outgoingLight += (wrap + uSSSColor * rim * 0.6) * uSSSStrength * diffuseColor.rgb;
        }
        #include <opaque_fragment>`,
      )
  }
  // clé de cache distincte des autres MeshPhysicalMaterial
  material.customProgramCacheKey = () => 'sss-v1'
}

/**
 * Schéma 2D : coupe sagittale simplifiée du sein (vue de profil).
 * Chaque structure porte data-l="L#" ; la couche active est mise en évidence par CSS.
 */
export const SAGITTAL_SCHEMA = /* svg */ `
<svg class="schema" viewBox="0 0 220 170" role="img" aria-label="Coupe sagittale schématique du sein">
  <g data-l="L8">
    <rect x="8" y="8" width="16" height="154" rx="3" class="s-muscle"/>
    <ellipse cx="10" cy="30" rx="9" ry="7" class="s-bone"/><ellipse cx="10" cy="62" rx="9" ry="7" class="s-bone"/>
    <ellipse cx="10" cy="94" rx="9" ry="7" class="s-bone"/><ellipse cx="10" cy="126" rx="9" ry="7" class="s-bone"/>
  </g>
  <path data-l="L2" class="s-fat" d="M26 20 C 120 20, 186 60, 190 88 C 186 116, 120 156, 26 156 Z"/>
  <g data-l="L3" class="s-lig">
    <path d="M40 40 C 70 30, 100 28, 128 30"/><path d="M44 70 C 90 58, 130 52, 168 60"/>
    <path d="M44 108 C 90 118, 130 124, 168 116"/><path d="M40 136 C 70 146, 100 148, 128 146"/>
  </g>
  <g data-l="L4" class="s-lobe">
    <circle cx="70" cy="46" r="9"/><circle cx="84" cy="40" r="7"/><circle cx="64" cy="128" r="9"/><circle cx="80" cy="134" r="7"/>
    <circle cx="96" cy="72" r="8"/><circle cx="96" cy="104" r="8"/><circle cx="74" cy="88" r="8"/>
  </g>
  <g data-l="L5" class="s-duct">
    <path d="M196 88 L 150 86 C 120 82, 100 60, 78 46"/><path d="M196 88 L 150 90 C 120 96, 100 116, 72 128"/>
    <path d="M196 88 C 150 86, 120 76, 98 72"/><path d="M196 88 C 150 90, 120 100, 98 104"/><path d="M196 88 L 82 88"/>
  </g>
  <g data-l="L7">
    <path class="s-art" d="M28 30 C 70 36, 110 50, 150 70"/><path class="s-vein" d="M28 146 C 80 140, 120 124, 156 104"/>
  </g>
  <g data-l="L6" class="s-node"><ellipse cx="40" cy="12" rx="9" ry="5"/><path class="s-lymph" d="M40 17 C 70 40, 120 60, 150 76"/></g>
  <path data-l="L1" class="s-skin" d="M26 18 C 120 18, 188 58, 192 84 L 200 84 L 200 92 L 192 92 C 188 118, 120 158, 26 158"/>
</svg>`

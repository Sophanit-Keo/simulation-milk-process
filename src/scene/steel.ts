// Stainless steel, where there is a room for it to mirror (phase 37, D53; hall/mirrorRoom.ts): the plant's own 3D view has
// one. Without one it would be black, so a scene that has none (the Factory board's floor) keeps the plainer steel of
// equipmentHost.ts.
import type * as THREE from 'three';

/** The shared materials' finish: polished tanks and pipes, and the brushed frames and legs. */
export const SHINING = {
  steel: { metalness: 0.92, roughness: 0.3 },
  steelDark: { metalness: 0.8, roughness: 0.42 },
} as const;

/**
 * The hero models' paint is one material each, coloured by vertex: what is grey in it is bare steel, and what has a colour
 * is paint. A colour is taken for grey up to this saturation, and for paint from the other on.
 */
const GREY_TO = 0.1;
const PAINT_FROM = 0.2;

/**
 * The conveyor kit is a toy's, in violet: in the hall its frames are of steel, and its belts stay dark. A colour keeps this
 * share of itself.
 */
const KIT_COLOR = 0.12;
export function plainSteel(material: THREE.MeshStandardMaterial): void {
  const { metalness, roughness } = SHINING.steelDark;
  material.customProgramCacheKey = () => 'plain-steel';
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
	float kitLight = dot( diffuseColor.rgb, vec3( 0.3, 0.5, 0.2 ) );
	float kitSteel = smoothstep( 0.06, 0.16, kitLight );
	diffuseColor.rgb = mix( mix( vec3( kitLight ), diffuseColor.rgb, ${KIT_COLOR.toFixed(2)} ), vec3( 0.5 + 0.5 * kitLight ), kitSteel );
	metalnessFactor = ${metalness.toFixed(2)} * kitSteel;
	roughnessFactor = mix( 0.9, ${roughness.toFixed(2)}, kitSteel );`,
    );
  };
}

/** Has a model's painted material shine where it is grey. Call it before the material first renders. */
export function shineWhereGrey(material: THREE.MeshStandardMaterial): void {
  const { metalness, roughness } = SHINING.steel;
  material.customProgramCacheKey = () => 'shines-where-grey';
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
	float steelMost = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) );
	float steelLeast = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) );
	float bareSteel = 1.0 - smoothstep( ${GREY_TO.toFixed(2)}, ${PAINT_FROM.toFixed(2)}, ( steelMost - steelLeast ) / max( steelMost, 1e-3 ) );
	metalnessFactor = mix( metalnessFactor, ${metalness.toFixed(2)}, bareSteel );
	roughnessFactor = mix( roughnessFactor, ${roughness.toFixed(2)}, bareSteel );`,
    );
  };
}

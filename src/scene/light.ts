// The light of the 3D view: one sun that casts shadows, the sky, the room that the steel mirrors, the haze between the
// machines, the background, and how bright all of it comes out on the screen. It follows the theme (phase 11, D21), and it
// comes up as the camera comes down into the hall (phases 33 and 35): over the plant the viewer looks at a model on a
// table, in it they stand among the machines. Since phase 37 (D52, D53) a tour with a guide is by day in both themes.
import * as THREE from 'three';
import type { FloorGrid } from './floorGrid';
import { drawMirrorRoom, ROOM_LIGHT } from './hall/mirrorRoom';
import { PLANT_BOUNDS, PLANT_HEIGHT_M } from './layout';
import { readSceneColor, sceneIsDark } from './theme';

/** The preview's sun: high and from the dock side, so shadows fall short and back toward the milk row. */
const SUN_DIRECTION = new THREE.Vector3(40, 80, 44).normalize();
const SUN_DISTANCE_M = 120;
const SHADOW_MAP_PX = 2048;
/** Soft shadow edge in shadow-map texels. three r186 dropped PCFSoftShadowMap; PCFShadowMap with a radius replaces it. */
const SHADOW_RADIUS = 3;
/**
 * Beside someone in the hall the shadows cover this far round them in place of the whole plant, so a person's shadow has an
 * edge; the sun follows them in steps, as shadows would crawl along with it otherwise.
 */
const NEAR_SHADOW_M = 30;
const NEAR_SHADOW_STEP_M = 6;

interface Look {
  sky: { hex: number; groundHex: number; strength: number };
  sun: { hex: number; strength: number };
  /** How brightly the steel shows the room round it, which gives every surface some of its light too. */
  mirror: number;
  /** What the floor's own colour is multiplied by, and how rough it is: painted concrete from above, a polished hall floor in it. */
  floor: { shade: number; rough: number };
  /** Beyond this far, and up to that far, things fade into the air of the hall. */
  hazeM: readonly [fromM: number, toM: number];
}
/** Further off than anything in the 3D view: no haze. */
const NO_HAZE: Look['hazeM'] = [4000, 9000];

/**
 * The light by theme, over the plant and within the hall. Light: the preview's white daylight. Dark (phase 11, D21): a control
 * room's lower, cooler light, a blue-grey sky over a dark floor and a cooler, weaker sun, so the glowing lamps and the pipes'
 * temperature colours stand out from the steel. In the hall its lamps light the machines' sides, and the floor throws their
 * light back up at the roof, which the overview never shows; its floor is darker than its walls, so that a guide in a white
 * coat stands out from both.
 */
const LOOKS: Readonly<Record<'light' | 'dark', { over: Look; within: Look }>> = {
  light: {
    over: { sky: { hex: 0xffffff, groundHex: 0x9aa7b2, strength: 0.75 }, sun: { hex: 0xffffff, strength: 1.9 }, mirror: 0.5, floor: { shade: 1, rough: 0.95 }, hazeM: NO_HAZE },
    within: { sky: { hex: 0xeaf2ff, groundHex: 0x8d979f, strength: 0.45 }, sun: { hex: 0xfff4e2, strength: 2.2 }, mirror: 0.45, floor: { shade: 0.62, rough: 0.32 }, hazeM: [9, 95] },
  },
  dark: {
    over: { sky: { hex: 0xbcd0e6, groundHex: 0x1b252e, strength: 0.8 }, sun: { hex: 0xdbe7f4, strength: 1.6 }, mirror: 0.2, floor: { shade: 1, rough: 0.95 }, hazeM: NO_HAZE },
    within: { sky: { hex: 0xcfdeee, groundHex: 0x5d6d7c, strength: 1.1 }, sun: { hex: 0xe3ecf6, strength: 1.75 }, mirror: 0.35, floor: { shade: 1, rough: 0.4 }, hazeM: [12, 120] },
  },
};

/**
 * What the screen cannot show, brighter than white, bends in softly from here on instead of being cut off: a white coat in the
 * light keeps its folds. Every colour below it stays as it is, so the plant's colours are the tokens'. The curve is the upper
 * half of Khronos' PBR Neutral tone mapper; its lower half would darken the dark theme.
 */
const SHOULDER_FROM = 0.72;
const PLAIN_CURVE = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
const SOFT_CURVE = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	float peak = max( color.r, max( color.g, color.b ) );
	const float from = ${SHOULDER_FROM.toFixed(2)};
	if ( peak < from ) return color;
	float room = 1.0 - from;
	float bent = 1.0 - room * room / ( peak + room - from );
	color *= bent / peak;
	return mix( color, vec3( bent ), 1.0 - 1.0 / ( 0.15 * ( peak - bent ) + 1.0 ) );
}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(PLAIN_CURVE, SOFT_CURVE);

/**
 * The room's light is drawn weaker than the plant's own, so that sun and sky do most of the lighting; but steel shows nothing
 * but that room, and would be darker than the walls it stands before. In a mirror the room is this much brighter than as a light.
 */
const MIRROR_GAIN = 2.2;
/** Rougher than this, nothing of the room can be made out in a surface: a formula for its light does (ROOM_LIGHT), at no cost. */
const MATTE_FROM = 0.6;
const vec3 = (rgb: readonly number[]): string => `vec3( ${rgb.map((each) => each.toFixed(3)).join(', ')} )`;
const ROOM = /* glsl */ `
	vec3 roomLight( const in float up ) {
		return ${vec3(ROOM_LIGHT.even)} + up * ( ${vec3(ROOM_LIGHT.up)} + up * ${vec3(ROOM_LIGHT.round)} );
	}
`;
const BEFORE_IRRADIANCE = '\n\tvec3 getIBLIrradiance(';
const IRRADIANCE = 'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );\n\t\t\treturn PI * envMapColor.rgb * envMapIntensity;';
const RADIANCE = 'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );\n\t\t\treturn envMapColor.rgb * envMapIntensity;';
THREE.ShaderChunk.envmap_physical_pars_fragment = THREE.ShaderChunk.envmap_physical_pars_fragment
  .replace(BEFORE_IRRADIANCE, `${ROOM}${BEFORE_IRRADIANCE}`)
  .replace(IRRADIANCE, 'return PI * roomLight( worldNormal.y ) * envMapIntensity;')
  .replace(
    RADIANCE,
    `if ( roughness > ${MATTE_FROM.toFixed(1)} ) return ${MIRROR_GAIN.toFixed(1)} * roomLight( reflectVec.y ) * envMapIntensity;
			return ${MIRROR_GAIN.toFixed(1)} * textureCubeUV( envMap, envMapRotation * reflectVec, roughness ).rgb * envMapIntensity;`,
  );

/** The hall's lamps come up as the camera comes down to the guide, and go down again as it leaves. */
const LAMPS_PER_S = 2.2;

export interface PlantLight {
  /** Re-reads the theme, at the lamps' present height. */
  applyTheme(): void;
  /** Whether the camera is in the hall (or over it), at once or as lamps come up. Every frame, or once. */
  dim(within: boolean, dtS: number): void;
  /** Where the shadows are: round this place, or over the whole plant (null). */
  follow(near: { xM: number; zM: number } | null): void;
  dispose(): void;
}

export function createPlantLight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, floor: Pick<FloorGrid, 'setFinish'>): PlantLight {
  renderer.toneMapping = THREE.CustomToneMapping;
  const background = new THREE.Color();
  scene.background = background;
  const haze = new THREE.Fog(0xffffff, ...NO_HAZE);
  scene.fog = haze;
  const mirror = drawMirrorRoom(renderer);
  scene.environment = mirror.texture;

  const sky = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_PX, SHADOW_MAP_PX);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = SHADOW_RADIUS;
  scene.add(sky, sun, sun.target);

  const plantXM = (PLANT_BOUNDS.xMinM + PLANT_BOUNDS.xMaxM) / 2;
  const plantZM = (PLANT_BOUNDS.zMinM + PLANT_BOUNDS.zMaxM) / 2;
  const plantRadiusM = Math.hypot(PLANT_BOUNDS.xMaxM - PLANT_BOUNDS.xMinM, PLANT_BOUNDS.zMaxM - PLANT_BOUNDS.zMinM, PLANT_HEIGHT_M) / 2 + PLANT_HEIGHT_M;
  aimSunAt(sun, plantXM, plantZM, plantRadiusM, plantRadiusM);
  /** Where the shadows are now: null for the whole plant. */
  let sunXM: number | null = null;
  let sunZM = 0;

  /** How far the lamps of the hall are up: 0 over the plant, 1 in it. */
  let up = 0;
  const hue = new THREE.Color();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const shine = (): void => {
    const { over, within } = LOOKS[sceneIsDark() ? 'dark' : 'light'];
    const between = (a: number, b: number): number => THREE.MathUtils.lerp(a, b, up);
    sky.color.setHex(over.sky.hex).lerp(hue.setHex(within.sky.hex), up);
    sky.groundColor.setHex(over.sky.groundHex).lerp(hue.setHex(within.sky.groundHex), up);
    sky.intensity = between(over.sky.strength, within.sky.strength);
    sun.color.setHex(over.sun.hex).lerp(hue.setHex(within.sun.hex), up);
    sun.intensity = between(over.sun.strength, within.sun.strength);
    scene.environmentIntensity = between(over.mirror, within.mirror);
    floor.setFinish(between(over.floor.shade, within.floor.shade), between(over.floor.rough, within.floor.rough));
    // The haze comes from afar: its distance goes by its inverse, or it would only show at the very end.
    const far = (a: number, b: number): number => 1 / between(1 / a, 1 / b);
    haze.near = far(over.hazeM[0], within.hazeM[0]);
    haze.far = far(over.hazeM[1], within.hazeM[1]);
  };

  return {
    applyTheme() {
      background.set(readSceneColor('--scene-bg'));
      haze.color.copy(background);
      shine();
    },
    dim(within, dtS) {
      const to = within ? 1 : 0;
      if (up === to) return;
      const left = (up - to) * Math.exp(-LAMPS_PER_S * dtS);
      up = Math.abs(left) < 0.01 || reducedMotion.matches ? to : to + left;
      shine();
    },
    follow(near) {
      if (!near) {
        if (sunXM === null) return;
        sunXM = null;
        aimSunAt(sun, plantXM, plantZM, plantRadiusM, plantRadiusM);
        return;
      }
      const toXM = Math.round(near.xM / NEAR_SHADOW_STEP_M) * NEAR_SHADOW_STEP_M;
      const toZM = Math.round(near.zM / NEAR_SHADOW_STEP_M) * NEAR_SHADOW_STEP_M;
      if (toXM === sunXM && toZM === sunZM) return;
      sunXM = toXM;
      sunZM = toZM;
      aimSunAt(sun, toXM, toZM, NEAR_SHADOW_M, 2 * NEAR_SHADOW_M);
    },
    dispose() {
      scene.environment = null;
      mirror.dispose();
    },
  };
}

/**
 * Points the one shadow-casting light (plan 07) at a point on the floor and fits its shadow camera round it: `radiusM` to
 * every side, `depthM` along the light. For the whole plant that is a sphere holding every zone up to the tallest
 * machine, plus room for that machine's shadow; in the hall, the surroundings of whoever stands there.
 */
function aimSunAt(sun: THREE.DirectionalLight, xM: number, zM: number, radiusM: number, depthM: number): void {
  sun.target.position.set(xM, 0, zM);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIRECTION, SUN_DISTANCE_M);
  const shadowCamera = sun.shadow.camera;
  shadowCamera.left = -radiusM;
  shadowCamera.right = radiusM;
  shadowCamera.top = radiusM;
  shadowCamera.bottom = -radiusM;
  shadowCamera.near = SUN_DISTANCE_M - depthM;
  shadowCamera.far = SUN_DISTANCE_M + depthM;
  shadowCamera.updateProjectionMatrix();
}

// The soft dark that a machine casts on the floor it stands on (phase 37, D53): under it and close round it little of the
// hall's light gets in. Without it the machines seem to float. It is worked out once for the whole plant, from below: how
// high over the floor the lowest part of a machine is at each place. Blurred, that is a picture the floor's shader looks up
// (floorGrid.ts), so a frame costs no more than one look at a texture.
import * as THREE from 'three';
import { neverMoves } from '../equipment/still';
import { FLOOR_TOP_M, type RectM } from '../layout';

/** The picture's sides, in pixels: about 11 cm of floor each. */
const PICTURE_PX = 1024;
/** A part this high over the floor shades it by a third of what one that stands on it does; higher than the second, not at all. */
const FADE_M = 0.5;
const UP_TO_M = 2.4;
/** The blur close to a machine's foot and the wide one round it: their reach, from the middle to where little is left. */
const CLOSE_M = 0.4;
const WIDE_M = 2;
/** Pairs of looks to each side of the middle. */
const TAPS = 6;

const HEIGHT_VERTEX = /* glsl */ `
varying float vHeightM;
#include <common>
void main() {
	#include <begin_vertex>
	#include <project_vertex>
	vec4 atM = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		atM = instanceMatrix * atM;
	#endif
	vHeightM = ( modelMatrix * atM ).y;
}`;
const HEIGHT_FRAGMENT = /* glsl */ `
varying float vHeightM;
void main() {
	gl_FragColor = vec4( exp( - max( vHeightM - ${FLOOR_TOP_M.toFixed(3)}, 0.0 ) / ${FADE_M.toFixed(2)} ) );
}`;
const BLUR_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;
/** Red is blurred a little, green a lot. */
const BLUR_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D shade;
uniform vec2 along;
void main() {
	vec2 sum = texture2D( shade, vUv ).rg;
	float weights = 1.0;
	for ( int i = 1; i <= ${TAPS}; i ++ ) {
		float off = float( i ) / float( ${TAPS} );
		float weight = exp( - 2.5 * off * off );
		vec2 near = along * off * ${CLOSE_M.toFixed(2)};
		vec2 far = along * off * ${WIDE_M.toFixed(2)};
		sum.r += weight * ( texture2D( shade, vUv + near ).r + texture2D( shade, vUv - near ).r );
		sum.g += weight * ( texture2D( shade, vUv + far ).g + texture2D( shade, vUv - far ).g );
		weights += 2.0 * weight;
	}
	gl_FragColor = vec4( sum / weights, 0.0, 1.0 );
}`;

/** What is no machine: the floor itself, the building, people, and the ring round a stage. */
const NO_MACHINES: ReadonlySet<string> = new Set(['floor', 'zone-slabs', 'zone-outlines', 'building', 'guide', 'inspector', 'stage-ring']);

/** What the picture leaves out: that, and whatever does not stay where it is, or lets the light through. */
function leavesNoShade(object: THREE.Object3D): boolean {
  if (NO_MACHINES.has(object.name)) return true;
  if (!(object instanceof THREE.Mesh)) return object instanceof THREE.Line;
  if (object instanceof THREE.InstancedMesh && !neverMoves(object)) return true;
  return [object.material].flat().some(({ transparent, name }: THREE.Material) => transparent || /^(truck|forklift)/.test(name));
}

export interface GroundShade {
  /** Red: how dark it is close to what stands there; green: how dark in the wider surroundings. */
  readonly texture: THREE.Texture;
  /** The stretch of floor that the picture shows. */
  readonly rect: RectM;
  /** Draws the picture anew, of the machines as they stand now. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void;
  dispose(): void;
}

export function createGroundShade(rect: RectM): GroundShade {
  const options = { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat } as const;
  const [first, second] = [new THREE.WebGLRenderTarget(PICTURE_PX, PICTURE_PX, { ...options, depthBuffer: true }), new THREE.WebGLRenderTarget(PICTURE_PX, PICTURE_PX, options)];
  first.texture.name = 'ground-shade';
  const [wideM, deepM] = [rect.xMaxM - rect.xMinM, rect.zMaxM - rect.zMinM];
  return {
    texture: first.texture,
    rect,
    draw(renderer, scene) {
      // From below, straight up. The picture's left is the plant's west and its lower edge the plant's north.
      const below = new THREE.OrthographicCamera(-wideM / 2, wideM / 2, deepM / 2, -deepM / 2, 0.5, 0.5 + UP_TO_M);
      below.position.set((rect.xMinM + rect.xMaxM) / 2, -0.5, (rect.zMinM + rect.zMaxM) / 2);
      below.up.set(0, 0, 1);
      below.lookAt(below.position.x, 1, below.position.z);
      const height = new THREE.ShaderMaterial({ vertexShader: HEIGHT_VERTEX, fragmentShader: HEIGHT_FRAGMENT, side: THREE.DoubleSide, toneMapped: false });
      const blur = new THREE.ShaderMaterial({ vertexShader: BLUR_VERTEX, fragmentShader: BLUR_FRAGMENT, uniforms: { shade: { value: null }, along: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false });
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur);
      sheet.frustumCulled = false;
      const blurred = new THREE.Scene().add(sheet);

      const hidden: THREE.Object3D[] = [];
      const hide = (object: THREE.Object3D): void => {
        if (!object.visible) return;
        if (leavesNoShade(object)) {
          object.visible = false;
          hidden.push(object);
        } else for (const child of object.children) hide(child);
      };
      hide(scene);
      const { background, environment, fog, overrideMaterial } = scene;
      const { autoUpdate } = renderer.shadowMap;
      const clear = renderer.getClearColor(new THREE.Color());
      const clearAlpha = renderer.getClearAlpha();
      Object.assign(scene, { background: null, environment: null, fog: null, overrideMaterial: height });
      renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0x000000, 0);
      const pass = (target: THREE.WebGLRenderTarget, what: THREE.Scene): void => {
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(what, below);
      };
      pass(first, scene);
      Object.assign(scene, { background, environment, fog, overrideMaterial });
      for (const object of hidden) object.visible = true;
      blur.uniforms.shade.value = first.texture;
      blur.uniforms.along.value.set(1 / wideM, 0);
      pass(second, blurred);
      blur.uniforms.shade.value = second.texture;
      blur.uniforms.along.value.set(0, 1 / deepM);
      pass(first, blurred);

      renderer.setRenderTarget(null);
      renderer.setClearColor(clear, clearAlpha);
      renderer.shadowMap.autoUpdate = autoUpdate;
      height.dispose();
      blur.dispose();
      sheet.geometry.dispose();
    },
    dispose() {
      first.dispose();
      second.dispose();
    },
  };
}

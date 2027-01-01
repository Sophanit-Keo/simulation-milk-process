// The polished floor (phase 37, D53): whoever stands in the hall sees the machines, the lamps and the guide again in it,
// dim and blurred. Before a frame the hall is drawn once more, smaller, by a camera that stands as far under the floor as
// the real one stands over it, and the floor's own shader (floorGrid.ts) takes its reflections from that picture. It costs
// a second pass over the plant, so it is there only in the hall, never over the plant, and not where frames come slowly.
import * as THREE from 'three';

/** How long and high the picture is, as a share of the canvas: it is shown blurred. */
const SIZE = 0.5;
/** Slower frames than these for as long as this, and the floor does without: a phone has better to do. Much slower ones count for more. */
const SLOW_S = 1 / 24;
const SLOW_FOR_S = 1.5;
/** A frame this long says nothing about the machine: the page was hidden, or something loaded. */
const STALL_S = 0.5;

export interface FloorMirror {
  readonly texture: THREE.Texture;
  /** From a point in the world to its place in the picture. */
  readonly matrix: THREE.Matrix4;
  /** Draws the picture for this camera; false where the floor is to do without it. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): boolean;
  /** Every frame in the hall: how long the last one took. */
  time(dtS: number): void;
  dispose(): void;
}

/** `floorYM` is the height of the floor that mirrors, and `unseen` what lies in it: it would only see itself from below. */
export function createFloorMirror(floorYM: number, unseen: readonly THREE.Object3D[]): FloorMirror {
  const target = new THREE.WebGLRenderTarget(2, 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  target.texture.name = 'floor-mirror';
  // Drawn as the screen is, by the very same programs: three.js would compile every material a second time for a picture of
  // another kind, and choose between the two at every one of them twice a frame. The floor's shader undoes the screen's
  // coding (its RGBA8 texture holds it as it is).
  target.texture.colorSpace = THREE.SRGBColorSpace;
  target.texture.internalFormat = 'RGBA8';
  (target as { isXRRenderTarget?: boolean }).isXRRenderTarget = true;

  const under = new THREE.PerspectiveCamera();
  const matrix = new THREE.Matrix4();
  const lookM = new THREE.Vector3();
  const size = new THREE.Vector2();
  let slowS = 0;
  let given = false;
  return {
    texture: target.texture,
    matrix,
    draw(renderer, scene, camera) {
      if (given || camera.position.y <= floorYM) return false;
      renderer.getDrawingBufferSize(size).multiplyScalar(SIZE).ceil();
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      // The mirrored camera, looking up at what the real one looks down on. Its picture is right way round, not a mirror
      // image: the floor finds each point's place in it by the matrix.
      camera.getWorldDirection(lookM).add(camera.position);
      under.position.set(camera.position.x, 2 * floorYM - camera.position.y, camera.position.z);
      under.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      under.up.y *= -1;
      under.lookAt(lookM.x, 2 * floorYM - lookM.y, lookM.z);
      under.updateMatrixWorld();
      under.projectionMatrix.copy(camera.projectionMatrix);
      under.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);

      const shown = unseen.map(({ visible }) => visible);
      for (const each of unseen) each.visible = false;
      const { autoUpdate } = renderer.shadowMap;
      renderer.shadowMap.autoUpdate = false; // last frame's shadows do
      renderer.setRenderTarget(target);
      renderer.render(scene, under);
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = autoUpdate;
      unseen.forEach((each, i) => (each.visible = shown[i]));
      return true;
    },
    time(dtS) {
      if (dtS > STALL_S) return;
      slowS = dtS > SLOW_S ? slowS + dtS * (dtS / SLOW_S) : Math.max(0, slowS - dtS);
      if (slowS > SLOW_FOR_S) given = true;
    },
    dispose() {
      target.dispose();
    },
  };
}

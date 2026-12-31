// The floor that mirrors the hall (phase 37, D53): before a frame the hall is drawn as a camera under the floor sees it, and
// the floor's shader looks each of its points up in that picture. Here with a renderer that only takes notes.
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { createFloorMirror, type FloorMirror } from '../../../src/scene/hall/floorMirror';

const FLOOR_M = 0.04;
let camera: THREE.PerspectiveCamera;
let scene: THREE.Scene;
let slab: THREE.Mesh;
let machine: THREE.Mesh;
let mirror: FloorMirror;
/** What each picture was drawn with. */
let drawn: { from: THREE.Vector3; into: THREE.WebGLRenderTarget | null; slab: boolean; machine: boolean; shadows: boolean; size: [number, number] }[];
let renderer: THREE.WebGLRenderer;

beforeEach(() => {
  camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 400);
  camera.position.set(3, 1.6, 5);
  camera.lookAt(-1, 1.1, -4);
  camera.updateMatrixWorld();
  slab = new THREE.Mesh();
  machine = new THREE.Mesh();
  scene = new THREE.Scene().add(slab, machine);
  mirror = createFloorMirror(FLOOR_M, [slab]);
  drawn = [];
  let into: THREE.WebGLRenderTarget | null = null;
  renderer = {
    shadowMap: { autoUpdate: true },
    getDrawingBufferSize: (size: THREE.Vector2) => size.set(1280, 720),
    setRenderTarget: (target: THREE.WebGLRenderTarget | null) => {
      into = target;
    },
    render: (_: THREE.Scene, from: THREE.Camera) =>
      drawn.push({ from: from.position.clone(), into, slab: slab.visible, machine: machine.visible, shadows: renderer.shadowMap.autoUpdate, size: [into?.width ?? 0, into?.height ?? 0] }),
  } as unknown as THREE.WebGLRenderer;
});

describe('the floor that mirrors the hall', () => {
  it('is drawn from as far under the floor as the camera is over it, without the floor, and with last frame’s shadows', () => {
    expect(mirror.draw(renderer, scene, camera)).toBe(true);
    expect(drawn).toHaveLength(1);
    const [picture] = drawn;
    expect(picture.from.toArray()).toEqual([3, expect.closeTo(2 * FLOOR_M - 1.6, 9), 5]);
    expect(picture).toMatchObject({ slab: false, machine: true, shadows: false, size: [640, 360] });
    expect(picture.into?.texture).toBe(mirror.texture);
    // Afterwards all is as it was.
    expect(slab.visible).toBe(true);
    expect(renderer.shadowMap.autoUpdate).toBe(true);
    slab.visible = false; // what was hidden stays so
    mirror.draw(renderer, scene, camera);
    expect(slab.visible).toBe(false);
  });

  it('shows at each point of the floor what the eye would see in a mirror there', () => {
    mirror.draw(renderer, scene, camera);
    const eye = camera.position;
    for (const [x, y, z] of [[-1, 2, -4], [0.4, 0.5, -1], [-3, 4, -6]]) {
      // The point of the floor where a mirror would show that point of the hall: on the way to its image under the floor.
      const image = new THREE.Vector3(x, 2 * FLOOR_M - y, z);
      const share = (eye.y - FLOOR_M) / (eye.y - image.y);
      const onFloor = eye.clone().lerp(image, share);
      expect(onFloor.y).toBeCloseTo(FLOOR_M, 9);
      const place = new THREE.Vector4(onFloor.x, onFloor.y, onFloor.z, 1).applyMatrix4(mirror.matrix);
      const point = new THREE.Vector4(x, y, z, 1).applyMatrix4(mirror.matrix);
      expect(place.x / place.w).toBeCloseTo(point.x / point.w, 6);
      expect(place.y / place.w).toBeCloseTo(point.y / point.w, 6);
      expect(place.x / place.w).toBeGreaterThan(0);
      expect(place.x / place.w).toBeLessThan(1);
    }
  });

  it('holds all of the floor that is on the screen: the camera under it looks up as the real one looks down', () => {
    mirror.draw(renderer, scene, camera);
    for (const [acrossFrac, highFrac] of [[-0.98, -0.98], [0.98, -0.98], [-0.98, -0.3], [0.98, -0.3], [0, -0.6]]) {
      const way = new THREE.Vector3(acrossFrac, highFrac, 0.5).unproject(camera).sub(camera.position);
      const onFloor = camera.position.clone().addScaledVector(way, (FLOOR_M - camera.position.y) / way.y);
      const place = new THREE.Vector4(onFloor.x, onFloor.y, onFloor.z, 1).applyMatrix4(mirror.matrix);
      expect(Math.abs((2 * place.x) / place.w - 1)).toBeCloseTo(Math.abs(acrossFrac), 6);
      expect(Math.abs((2 * place.y) / place.w - 1)).toBeCloseTo(Math.abs(highFrac), 6);
    }
  });

  it('is not there for a camera under the floor', () => {
    camera.position.y = -1;
    expect(mirror.draw(renderer, scene, camera)).toBe(false);
    expect(drawn).toEqual([]);
  });

  it('gives up for good where frames come slowly, but not for a moment’s stall', () => {
    mirror.time(4); // the page was hidden
    for (let i = 0; i < 20; i++) mirror.time(0.05); // a second of slow frames
    for (let i = 0; i < 80; i++) mirror.time(1 / 60);
    for (let i = 0; i < 20; i++) mirror.time(0.05);
    expect(mirror.draw(renderer, scene, camera)).toBe(true);
    for (let i = 0; i < 40; i++) mirror.time(0.05);
    expect(mirror.draw(renderer, scene, camera)).toBe(false);
    for (let i = 0; i < 1000; i++) mirror.time(1 / 60);
    expect(mirror.draw(renderer, scene, camera)).toBe(false);
  });

  it('gives up within a few frames where they take very long, as without a graphics card', () => {
    for (let i = 0; i < 4; i++) mirror.time(0.1); // the first pictures of the hall take their time anywhere
    expect(mirror.draw(renderer, scene, camera)).toBe(true);
    for (let i = 0; i < 4; i++) mirror.time(0.1);
    expect(mirror.draw(renderer, scene, camera)).toBe(false);
  });
});

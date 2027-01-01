// The building round the plant (phase 33, D39; on the guided tours too since phase 37, D52): what a camera sees of it from in
// it and from above, and that nothing of the plant stands in its walls or reaches through its roof.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createShell, ROOF_M, type Shell } from '../../../src/scene/hall/shell';
import { setDaylight } from '../../../src/scene/theme';
import { stubMatchMedia, stubTheme } from '../browserStubs';
import { buildModelPlant, type TestPlant } from '../walk/plantHelper';

let plant: TestPlant;
let shell: Shell;
let page: Record<string, string>;
beforeAll(async () => {
  page = stubTheme();
  stubMatchMedia();
  plant = await buildModelPlant();
  plant.scene.updateMatrixWorld(true);
  shell = createShell();
  shell.applyTheme();
}, 30_000);
afterAll(() => vi.unstubAllGlobals());

const part = (name: string): THREE.Mesh => shell.object.getObjectByName(name) as THREE.Mesh;

describe('the building', () => {
  it('has its roof, its beams and its lamps over a camera in it, and none of them under one above it', () => {
    const seen = (cameraYM: number): string[] => {
      shell.seenFrom(cameraYM);
      return shell.object.children.filter(({ visible }) => visible).map(({ name }) => name);
    };
    expect(seen(1.7)).toEqual(['building-shell', 'building-roof', 'building-lamps']);
    expect(seen(8.4)).toHaveLength(3); // the highest close-up
    expect(seen(ROOF_M)).toEqual(['building-shell']);
    expect(seen(40)).toEqual(['building-shell']);
    expect(seen(3)).toHaveLength(3);
  });

  it('casts no shadow, stands in nobody’s way for a click, and takes few draw calls', () => {
    const meshes = shell.object.children as THREE.Mesh[];
    expect(meshes.length).toBeLessThanOrEqual(3);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(-1, 0, 0));
    for (const mesh of meshes) {
      expect(mesh.castShadow, mesh.name).toBe(false);
      expect(ray.intersectObject(mesh), mesh.name).toEqual([]);
    }
  });

  it('shows its walls to the hall only: the camera flies in through them', () => {
    const walls = part('building-shell');
    /** How far off the first wall is that shows, from a place 6 m up. */
    const firstM = (zM: number, southward: 1 | -1): number => {
      const hits: THREE.Intersection[] = [];
      THREE.Mesh.prototype.raycast.call(walls, new THREE.Raycaster(new THREE.Vector3(-20, 6, zM), new THREE.Vector3(0, 0, southward)), hits);
      return Math.min(...hits.map(({ distance }) => distance));
    };
    expect(firstM(-40, -1)).toBeLessThan(17); // from within: the north wall
    expect(firstM(-70, 1)).toBeGreaterThan(80); // from outside it: the far one's inside
  });

  it('is higher than every machine', () => {
    let highestM = 0;
    const box = new THREE.Box3();
    for (const { object } of plant.equipment) {
      box.setFromObject(object);
      if (!box.isEmpty()) highestM = Math.max(highestM, box.max.y);
    }
    expect(highestM).toBeGreaterThan(8);
    expect(highestM).toBeLessThan(ROOF_M - 1); // and under the beams
  });

  it('follows the theme, and is light by day in the dark one', () => {
    const brightness = (): number => {
      shell.applyTheme();
      const colors = part('building-shell').geometry.getAttribute('color').array as Float32Array;
      return colors.reduce((sum, each) => sum + each, 0) / colors.length;
    };
    const light = brightness();
    Object.assign(page, { '--scene-bg': '#090e12', '--floor': '#141d25', '--steel': '#8ea0ad', '--steel-dark': '#4c5b66' });
    const dark = brightness();
    setDaylight(true);
    const byDay = brightness();
    setDaylight(false);
    expect(dark).toBeLessThan(light / 2);
    expect(byDay).toBeCloseTo(light, 6);
  });
});

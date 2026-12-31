// The dark that the machines cast on the floor they stand on (phase 37, D53), drawn once from below: only what stands there
// for good is in the picture, the picture lies on the floor as the floor's shader takes it to, and the scene is afterwards
// as it was. Here with a renderer that only takes notes.
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { standsStill } from '../../../src/scene/equipment/still';
import { createGroundShade } from '../../../src/scene/hall/groundShade';

const RECT = { xMinM: -60, xMaxM: 40, zMinM: -50, zMaxM: 38 };
const box = (name: string, material: THREE.Material = new THREE.MeshBasicMaterial()): THREE.Mesh => Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), material), { name });
const many = (name: string): THREE.InstancedMesh => Object.assign(new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2), { name });

let scene: THREE.Scene;
let seen: { names: string[]; camera: THREE.Camera; override: THREE.Material | null; environment: THREE.Texture | null; shadows: boolean }[];
let renderer: THREE.WebGLRenderer;
beforeEach(() => {
  scene = new THREE.Scene();
  seen = [];
  const names = (object: THREE.Object3D): string[] => (object.visible ? [object.name, ...object.children.flatMap(names)].filter(Boolean) : []);
  renderer = {
    shadowMap: { autoUpdate: true },
    getClearColor: (color: THREE.Color) => color.setHex(0x123456),
    getClearAlpha: () => 1,
    setClearColor: () => {},
    setRenderTarget: () => {},
    clear: () => {},
    render: (what: THREE.Scene, camera: THREE.Camera) => {
      camera.updateMatrixWorld();
      seen.push({ names: names(what), camera, override: what.overrideMaterial, environment: what.environment, shadows: renderer.shadowMap.autoUpdate });
    },
  } as unknown as THREE.WebGLRenderer;
});

describe('the machines’ shade on the floor', () => {
  it('is of what stands there for good: no floor, people, trucks, moving goods or glass', () => {
    const still = many('columns');
    standsStill(still);
    const group = Object.assign(new THREE.Group(), { name: 'filler' }).add(box('frame'), box('window', new THREE.MeshBasicMaterial({ transparent: true })), many('cartons'), still);
    const hidden = box('spare');
    hidden.visible = false;
    scene.add(box('floor'), box('building'), box('guide'), box('cab', Object.assign(new THREE.MeshBasicMaterial(), { name: 'truck_paint' })), group, hidden);
    createGroundShade(RECT).draw(renderer, scene);
    expect(seen).toHaveLength(3); // the heights, and a blur each way
    expect(seen[0]?.names).toEqual(['filler', 'frame', 'columns']);
    // And all of it is there again for the next frame.
    expect(scene.children.filter(({ visible }) => !visible).map(({ name }) => name)).toEqual(['spare']);
    expect(group.children.every(({ visible }) => visible)).toBe(true);
  });

  it('lies on the floor as the shader looks it up: x to the right, z up, over the whole stretch', () => {
    createGroundShade(RECT).draw(renderer, scene);
    const place = (xM: number, zM: number): number[] => {
      const { x, y } = new THREE.Vector3(xM, 0.1, zM).project(seen[0]?.camera as THREE.Camera);
      return [(x + 1) / 2, (y + 1) / 2];
    };
    expect(place(RECT.xMinM, RECT.zMinM)).toEqual([expect.closeTo(0, 6), expect.closeTo(0, 6)]);
    expect(place(RECT.xMaxM, RECT.zMinM)).toEqual([expect.closeTo(1, 6), expect.closeTo(0, 6)]);
    expect(place(RECT.xMinM, RECT.zMaxM)).toEqual([expect.closeTo(0, 6), expect.closeTo(1, 6)]);
  });

  it('leaves the scene as it was', () => {
    const [background, environment, fog] = [new THREE.Color(1, 0, 0), new THREE.Texture(), new THREE.Fog(0)];
    Object.assign(scene, { background, environment, fog });
    createGroundShade(RECT).draw(renderer, scene);
    expect(seen[0]).toMatchObject({ environment: null, shadows: false });
    expect(seen[0]?.override).toBeInstanceOf(THREE.ShaderMaterial);
    expect(scene).toMatchObject({ background, environment, fog, overrideMaterial: null });
    expect(renderer.shadowMap.autoUpdate).toBe(true);
  });
});

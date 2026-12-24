// The whole plant in Node for the walk's tests, no WebGL: every machine and the pipes, as grey boxes or with the models the
// browser shows in their place.
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Snapshot } from '../../../src/contracts';
import { EQUIPMENT_FACTORIES, type Equipment, type EquipmentContext, type MaterialName } from '../../../src/scene/equipment';
import { createPipes } from '../../../src/scene/pipes';
import { createSim } from '../../../src/sim';
import { plantConfig } from '../../helpers/plantConfig';

const MATERIALS: readonly MaterialName[] = ['steel', 'steelDark', 'milk', 'glass', 'rubber', 'concrete', 'wood', 'carton', 'rack', 'paint', 'gauge'];

export interface TestPlant {
  scene: THREE.Scene;
  equipment: readonly Equipment[];
  fixtures: readonly THREE.Object3D[];
  snapshot: Snapshot;
}

/** The grey boxes, which stand until the models have loaded. Call after stubTheme() and stubMatchMedia() (browserStubs.ts). */
export function buildTestPlant(): TestPlant {
  return build({ loadModel: () => Promise.reject(new Error('no models')) });
}

/** The plant as the browser shows it: the hero machines, the kit's belts and the vehicles from public/models, without their images. */
export async function buildModelPlant(): Promise<TestPlant> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'blank-textures', loadTexture: () => Promise.resolve(new THREE.Texture()) }));
  const read = async (path: string): Promise<THREE.Object3D> => {
    const file = await readFile(new URL(`../../../public/models/${path}`, import.meta.url));
    return (await loader.parseAsync(new Uint8Array(file).buffer, '')).scene;
  };
  const loads = new Map<string, Promise<THREE.Object3D>>();
  const loadModel = async (path: string): Promise<THREE.Object3D> => {
    const load = loads.get(path) ?? read(path);
    loads.set(path, load);
    return (await load).clone(true);
  };
  const plant = build({ loadModel, heroModels: true });
  await Promise.all(loads.values());
  await new Promise((done) => setTimeout(done)); // a machine takes its model a few promises after the load
  return plant;
}

function build(models: Pick<EquipmentContext, 'loadModel' | 'heroModels'>): TestPlant {
  const scene = new THREE.Scene();
  const steel = new THREE.MeshStandardMaterial();
  const context: EquipmentContext = {
    materials: Object.fromEntries(MATERIALS.map((name) => [name, name === 'steel' ? steel : new THREE.MeshStandardMaterial()])) as unknown as Record<MaterialName, THREE.Material>,
    ...models,
  };
  const equipment = EQUIPMENT_FACTORIES.flatMap((make) => make(context));
  for (const item of equipment) scene.add(item.object);
  createPipes(scene, steel);
  // A few seconds in, so the packs, pallets, cups and vehicles stand where they stand while the plant runs.
  const sim = createSim(plantConfig);
  for (let i = 0; i < 60; i++) sim.step(0.1);
  const snapshot = sim.snapshot();
  for (let i = 0; i < 40; i++) for (const item of equipment) item.update(snapshot, 0.1);
  return { scene, equipment, fixtures: scene.children.filter(({ name }) => name.startsWith('pipe')), snapshot };
}

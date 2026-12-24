// The whole plant in Node for the walk's tests: every machine as its grey box, the pipes and the building, no WebGL.
import * as THREE from 'three';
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

/** Call after stubTheme() and stubMatchMedia() (browserStubs.ts). */
export function buildTestPlant(): TestPlant {
  const scene = new THREE.Scene();
  const steel = new THREE.MeshStandardMaterial();
  const context: EquipmentContext = {
    materials: Object.fromEntries(MATERIALS.map((name) => [name, name === 'steel' ? steel : new THREE.MeshStandardMaterial()])) as unknown as Record<MaterialName, THREE.Material>,
    loadModel: () => Promise.reject(new Error('no models in unit tests')),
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

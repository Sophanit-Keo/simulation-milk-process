// What stands in the inspector's way (phase 33, D40), read from the plant as the browser shows it: the hero machines, the
// kit's belts and the vehicles in place of the grey boxes. walkMode.test.ts walks the grey boxes.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createViewBus, createWalkLink, type ViewBus, type WalkLink } from '../../../src/contracts';
import { FENCE } from '../../../src/scene/equipment/packs/palletizing';
import { neverMoves } from '../../../src/scene/equipment/still';
import { createWalkMode, type WalkMode } from '../../../src/scene/walk/walkMode';
import { createSim } from '../../../src/sim';
import { plantConfig } from '../../helpers/plantConfig';
import { stubMatchMedia, stubTheme } from '../browserStubs';
import { buildModelPlant, type TestPlant } from './plantHelper';

const DT_S = 1 / 30;

let plant: TestPlant;
let bus: ViewBus;
let link: WalkLink;
let mode: WalkMode;

beforeAll(async () => {
  stubTheme();
  stubMatchMedia();
  plant = await buildModelPlant();
  bus = createViewBus();
  link = createWalkLink();
  mode = createWalkMode({ scene: plant.scene, camera: new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 400), equipment: plant.equipment, fixtures: plant.fixtures, bus, link });
  bus.on((event) => mode.handle(event));
  mode.begin();
});
afterAll(() => {
  mode.dispose();
  vi.unstubAllGlobals();
});

describe('with the models in place of the grey boxes', () => {
  it('the inspector walks to every machine in turn, by themselves, and can look at it there', () => {
    const having = (name: (root: string) => string): number => plant.equipment.filter(({ object }) => object.getObjectByName(name(object.name))).length;
    expect(having((root) => `${root}-hero`), 'hero models').toBe(12);
    expect(having(() => 'kit'), 'fixtures with the kit’s belts').toBeGreaterThan(3);
    expect(link.state.machines).toHaveLength(96);
    const arrivals: string[] = [];
    bus.on((event) => {
      if (event.type === 'walkArrived') arrivals.push(event.machine);
    });
    const missed: string[] = [];
    for (const { id } of link.state.machines) {
      arrivals.length = 0;
      bus.emit({ type: 'walkGoal', machine: id, go: true });
      for (let s = 0; s < 60 && arrivals.length === 0 && !link.state.heldUp; s += DT_S) mode.update(DT_S);
      if (arrivals[0] !== id) {
        missed.push(id);
        continue;
      }
      bus.emit({ type: 'inspect', machine: id, sample: null }); // its card opens, and shuts once the machine is out of reach
      for (let s = 0; s < 1; s += DT_S) mode.update(DT_S);
      expect(link.state.machineId).toBe(id);
    }
    expect(missed).toEqual([]);
  });

  it('nobody stands in the palletizing robot’s cell: its fence and the belts through it shut it', () => {
    mode.place(30, 14, 0); // free floor beside the robot, but no way leads there
    mode.update(DT_S);
    const { xM, zM } = link.state;
    expect(Math.hypot(xM - 30, zM - 14)).toBeLessThan(4);
    expect(xM < FENCE.xMinM || xM > FENCE.xMaxM || zM < FENCE.zMinM || zM > FENCE.zMaxM, `${xM}, ${zM}`).toBe(true);
  });

  it('the belts, the racks and the plates are read once, for they stay where they are while the plant runs', () => {
    const still: THREE.InstancedMesh[] = [];
    for (const { object } of plant.equipment) {
      object.traverse((one) => {
        if (one instanceof THREE.InstancedMesh && neverMoves(one)) still.push(one);
      });
    }
    expect([...new Set(still.map(({ name }) => name))].sort()).toEqual([
      'beams',
      'conveyor-bars',
      'conveyor-bars-high',
      'conveyor-corner',
      'conveyor-long-sides-part-end',
      'conveyor-long-sides-part-middle',
      'conveyor-sides',
      'plates',
      'uprights',
    ]);
    const placed = still.map((mesh) => ({ count: mesh.count, at: [...mesh.instanceMatrix.array] }));
    const sim = createSim(plantConfig);
    sim.dispatch({ type: 'setSpeed', speed: 100 });
    for (let i = 0; i < 60; i++) {
      sim.step(0.5);
      for (const item of plant.equipment) item.update(sim.snapshot(), 0.1);
    }
    still.forEach((mesh, i) => expect({ count: mesh.count, at: [...mesh.instanceMatrix.array] }, mesh.name).toEqual(placed[i]));
  });
});

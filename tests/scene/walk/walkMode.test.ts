// The QA walk's 3D side on the whole plant (phase 33, D39 and D40): where the inspector starts, how the viewer leads them,
// what they walk up to, and that the plant is as it was once they have gone. The drawing itself is the browser tests'.
import * as THREE from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createViewBus, createWalkLink, type ViewBus, type ViewEvent, type WalkLink } from '../../../src/contracts';
import { standsStill } from '../../../src/scene/equipment/still';
import { ZONES } from '../../../src/scene/layout';
import { REACH_M } from '../../../src/scene/walk/reach';
import { createWalkMode, type WalkMode } from '../../../src/scene/walk/walkMode';
import { headingOf, RUN_MPS, WALK_MPS, wrapRad } from '../../../src/scene/walk/walker';
import { stubMatchMedia, stubTheme } from '../browserStubs';
import { buildTestPlant, type TestPlant } from './plantHelper';

const DT_S = 1 / 30;
/** None of these can be walked up to: they drive about, or stream along the belts. */
const NOT_FOR_A_VISIT = ['forklift-1', 'forklift-2', 'truck', 'p8-cups', 'yogurt-pallets', 'scm-cans'];

let plant: TestPlant;
let bus: ViewBus;
let link: WalkLink;
let mode: WalkMode;
let camera: THREE.PerspectiveCamera;
let events: ViewEvent[];

beforeAll(() => {
  stubTheme();
  stubMatchMedia();
  plant = buildTestPlant();
});
afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  bus = createViewBus();
  link = createWalkLink();
  camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 400);
  camera.position.set(0, 60, 80);
  events = [];
  mode = createWalkMode({ scene: plant.scene, camera, equipment: plant.equipment, fixtures: plant.fixtures, bus, link });
  // As world.ts does: every view event reaches the walk.
  bus.on((event) => {
    events.push(event);
    mode.handle(event);
  });
  return () => mode.dispose();
});

const { max, hypot, abs } = Math;
const steps = (seconds: number, each?: () => void): void => {
  for (let i = 0; i < Math.round(seconds / DT_S); i++) {
    mode.update(DT_S);
    each?.();
  }
};
const machine = (id: string) => {
  const found = link.state.machines.find((one) => one.id === id);
  if (!found) throw new Error(`no machine ${id}`);
  return found;
};
/** Makes something a part of the plant whose copies stand at places in the hall: a machine's parts go by the machine's own. */
const addToPlant = (part: THREE.Object3D): void => {
  const { object } = plant.equipment[0];
  part.position.copy(object.position).negate();
  object.add(part);
  part.updateWorldMatrix(true, true); // as the next frame's render does
};
/** Steps until `done`, `limitS` at most; how long it took. */
const until = (done: () => boolean, limitS: number): number => {
  let s = 0;
  while (!done() && s < limitS) {
    mode.update(DT_S);
    s += DT_S;
  }
  return s;
};

describe('the start', () => {
  it('is in the aisle by the milk reception, with the plant to look at', () => {
    mode.begin();
    const { state } = link;
    expect(state.on).toBe(true);
    expect([state.xM, state.zM]).toEqual([expect.closeTo(-54, 0), expect.closeTo(-0.2, 0)]);
    expect(state.zone).toBeNull();
    expect(state.halls.map(({ zone }) => zone)).toEqual(ZONES.map(({ id }) => id));
    expect(state.machines.map(({ id }) => id).sort()).toEqual(plant.equipment.map(({ id }) => id).filter((id) => !NOT_FOR_A_VISIT.includes(id)).sort());
    expect(plant.scene.getObjectByName('inspector')).toBeDefined();
  });

  it('is a few steps back from a machine, facing it, when asked for one', () => {
    mode.begin('homogenizer');
    const { state } = link;
    const { xM, zM } = machine('homogenizer');
    const farM = hypot(state.xM - xM, state.zM - zM);
    expect(farM).toBeGreaterThan(1.5);
    expect(farM).toBeLessThan(6);
    expect(abs(wrapRad(state.headingRad - headingOf(xM - state.xM, zM - state.zM)))).toBeLessThan(0.05);
    expect(state.zone).toBe('process');
  });

  it('is where they were left, the next time', () => {
    mode.begin();
    mode.place(-24, -11, 1);
    steps(0.2);
    const at = [link.state.xM, link.state.zM];
    mode.end();
    mode.begin();
    expect([link.state.xM, link.state.zM]).toEqual(at.map((m) => expect.closeTo(m, 1)));
  });

  it('flies the camera down from the orbit view, to a few metres behind them', () => {
    mode.begin();
    mode.update(DT_S);
    expect(camera.position.y).toBeGreaterThan(40);
    steps(2);
    expect(camera.position.y).toBeLessThan(3.5);
    expect(hypot(camera.position.x - link.state.xM, camera.position.z - link.state.zM)).toBeGreaterThan(2);
  });
});

describe('led by the viewer', () => {
  beforeEach(() => {
    mode.begin();
    steps(2);
  });

  it('they walk the way the view looks, and run when told to', () => {
    // The aisle runs east to west: look along it.
    mode.place(-50, -0.2, Math.PI / 2);
    mode.update(DT_S);
    link.input.forwardFrac = 1;
    const fromXM = link.state.xM;
    steps(3);
    expect(link.state.xM - fromXM).toBeGreaterThan(3 * WALK_MPS * 0.9);
    expect(link.state.speedMps).toBeCloseTo(WALK_MPS, 1);
    expect(link.state.walkedM).toBeCloseTo(link.state.xM - fromXM, 1);
    link.input.run = true;
    steps(1);
    expect(link.state.speedMps).toBeCloseTo(RUN_MPS, 1);
    link.input.forwardFrac = 0;
    steps(0.6);
    expect(link.state.speedMps).toBe(0);
  });

  it('a machine stops them, and they are in reach of it', () => {
    const { xM, zM } = machine('homogenizer');
    mode.place(xM, zM + 4, 0);
    link.input.forwardFrac = 1;
    // Pressed on, they slide along its front to a corner and stop there.
    steps(6);
    expect(link.state.zM).toBeGreaterThan(zM);
    expect(link.state.speedMps).toBeLessThan(0.1);
    expect(link.state.machineId).toBe('homogenizer');
  });

  it('back toward the viewer they turn round and come, and the view does not turn after them', () => {
    mode.place(-50, -0.2, Math.PI / 2);
    mode.update(DT_S);
    const { viewRad } = link.state;
    link.input.forwardFrac = -1;
    steps(2.5);
    expect(link.state.xM).toBeLessThan(-53);
    expect(abs(link.state.zM + 0.2)).toBeLessThan(0.6); // the turn itself takes them aside
    expect(link.state.viewRad).toBeCloseTo(viewRad, 5);
  });

  it('a drag turns the view and is taken once', () => {
    const { viewRad } = link.state;
    link.input.lookYawRad = 0.5;
    mode.update(DT_S);
    expect(wrapRad(link.state.viewRad - viewRad)).toBeCloseTo(0.5);
    expect(link.input.lookYawRad).toBe(0);
    mode.update(DT_S);
    expect(wrapRad(link.state.viewRad - viewRad)).toBeCloseTo(0.5);
  });

  it('through their own eyes, a step back does not turn them round', () => {
    mode.place(-50, -0.2, Math.PI / 2);
    bus.emit({ type: 'walkCamera', camera: 'first' });
    steps(0.5);
    expect(link.state.camera).toBe('first');
    expect(camera.position.y).toBeGreaterThan(1.5);
    expect(camera.position.y).toBeLessThan(1.75);
    const fromXM = link.state.xM;
    link.input.forwardFrac = -1;
    steps(1);
    expect(link.state.xM).toBeLessThan(fromXM - 1);
    expect(abs(wrapRad(link.state.headingRad - Math.PI / 2))).toBeLessThan(0.1);
  });
});

describe('by themselves', () => {
  beforeEach(() => mode.begin());

  it('they walk to the goal, and say that they are there', () => {
    bus.emit({ type: 'walkGoal', machine: 'silo-b', go: true });
    mode.update(DT_S);
    expect(link.state).toMatchObject({ auto: true, goalId: 'silo-b', heldUp: false });
    const wayM = link.state.goalM;
    expect(wayM).toBeGreaterThan(5);
    expect(until(() => events.some(({ type }) => type === 'walkArrived'), 30)).toBeLessThan(max(4, wayM / WALK_MPS + 3));
    expect(events.at(-1)).toEqual({ type: 'walkArrived', machine: 'silo-b' });
    expect(link.state).toMatchObject({ auto: false, machineId: 'silo-b' });
  });

  // The heat exchanger's best place is behind it, and the row of machines leaves no gap to it for 20 m.
  it('they look at a machine from the front if the way round it is long, and the light on the floor is where they will stand', () => {
    mode.place(-44.5, -12.8, 0);
    bus.emit({ type: 'walkGoal', machine: 'plate-heat-exchanger', go: true });
    mode.update(DT_S);
    expect(link.state.goalM).toBeLessThan(18);
    const light = plant.scene.getObjectByName('walk-goal');
    until(() => events.some(({ type }) => type === 'walkArrived'), 30);
    expect(link.state).toMatchObject({ machineId: 'plate-heat-exchanger', heldUp: false });
    expect(link.state.zM).toBeGreaterThan(machine('plate-heat-exchanger').zM);
    expect(hypot(link.state.xM - (light?.position.x ?? 0), link.state.zM - (light?.position.z ?? 0))).toBeLessThan(0.3);
    // Standing there, they are there: no other side is worth the walk.
    bus.emit({ type: 'walkGoal', machine: null, go: false });
    bus.emit({ type: 'walkGoal', machine: 'plate-heat-exchanger', go: false });
    steps(1);
    expect(link.state.goalM).toBeLessThan(0.5);
  });

  it('they set off only when told: a goal alone shows the way', () => {
    bus.emit({ type: 'walkGoal', machine: 'separator', go: false });
    steps(1);
    expect(link.state).toMatchObject({ auto: false, goalId: 'separator', speedMps: 0 });
    expect(link.state.goalM).toBeGreaterThan(5);
    bus.emit({ type: 'walkGoal', machine: null, go: false });
    mode.update(DT_S);
    expect(link.state).toMatchObject({ goalId: null, goalM: 0 });
  });

  it('a key takes over from them', () => {
    bus.emit({ type: 'walkGoal', machine: 'separator', go: true });
    steps(0.5);
    link.input.rightFrac = 1;
    mode.update(DT_S);
    expect(link.state.auto).toBe(false);
    link.input.rightFrac = 0;
    steps(1);
    expect(link.state.speedMps).toBe(0);
    expect(events.some(({ type }) => type === 'walkArrived')).toBe(false);
  });

  it('shut in, they stay where they are and say so, and how far it is straight through; let out, they go', () => {
    const { xM, zM } = link.state;
    // Four walls round them, as the grid reads whatever is drawn as copies: twice a second.
    const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 4);
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    sides.forEach(([dx, dz], i) => walls.setMatrixAt(i, new THREE.Matrix4().makeScale(dx ? 0.3 : 2.4, 2, dz ? 0.3 : 2.4).setPosition(xM + dx, 1, zM + dz)));
    addToPlant(walls);
    steps(0.6);
    bus.emit({ type: 'walkGoal', machine: 'silo-b', go: true });
    steps(1);
    expect(link.state).toMatchObject({ auto: false, heldUp: true, goalId: 'silo-b', xM, zM });
    const { xM: siloXM, zM: siloZM } = machine('silo-b');
    expect(abs(link.state.goalM - hypot(siloXM - xM, siloZM - zM)), 'to the silo’s side').toBeLessThan(4);
    walls.removeFromParent();
    steps(0.6);
    bus.emit({ type: 'walkGoal', machine: 'silo-b', go: true });
    steps(1);
    expect(link.state).toMatchObject({ auto: true, heldUp: false });
    expect(hypot(link.state.xM - xM, link.state.zM - zM)).toBeGreaterThan(1);
  });

  // The models load in their own time: a belt from the kit takes its grey box's place whenever it comes.
  it('a belt that loads while they walk stands in the way from then on', () => {
    const kit = new THREE.Group();
    kit.name = 'kit';
    const belt = standsStill(new THREE.InstancedMesh(new THREE.BoxGeometry(2, 1, 2), new THREE.MeshBasicMaterial(), 1));
    belt.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-50, 0.5, -0.2));
    kit.add(belt);
    const offM = (): number => {
      mode.place(-50, -0.2, 0);
      mode.update(DT_S);
      return hypot(link.state.xM + 50, link.state.zM + 0.2);
    };
    expect(offM()).toBeLessThan(0.05);
    addToPlant(kit);
    steps(1.1);
    expect(offM()).toBeGreaterThan(1.2);
    kit.removeFromParent();
    steps(1.1);
    expect(offM()).toBeLessThan(0.05);
  });

  it('at the machine already, they arrive at once', () => {
    mode.place(machine('homogenizer').xM, machine('homogenizer').zM + 2, 0);
    steps(0.2);
    expect(link.state.machineId).toBe('homogenizer');
    bus.emit({ type: 'walkGoal', machine: 'homogenizer', go: true });
    steps(0.1);
    expect(events.at(-1)).toEqual({ type: 'walkArrived', machine: 'homogenizer' });
    expect(link.state.walkedM).toBeLessThan(0.05);
  });

  // The floor is one: nothing the plant is built of shuts a machine off, nor do the pipes over the walkways.
  it('there is a way from the reception to every machine one can visit', () => {
    for (const { id } of link.state.machines) {
      bus.emit({ type: 'walkGoal', machine: id, go: false });
      mode.update(DT_S);
      expect(link.state.goalM, id).toBeGreaterThan(1);
      expect(link.state.goalM, id).toBeLessThan(220);
    }
  });
});

describe('a machine on the card', () => {
  beforeEach(() => {
    mode.begin();
    steps(2);
  });

  it('is the one they face, held up to the light with the sample its check asks for', () => {
    mode.place(machine('homogenizer').xM, machine('homogenizer').zM + 2, 0);
    steps(0.2);
    expect(mode.debugState().sample).toBeNull();
    bus.emit({ type: 'inspect', machine: 'homogenizer', sample: 'bottle' });
    steps(0.5);
    expect(mode.debugState().sample).toBe('bottle');
    bus.emit({ type: 'inspect', machine: null, sample: null });
    steps(1);
    expect(mode.debugState().sample).toBeNull();
  });

  it('does not turn the view after them when they walk back from it', () => {
    mode.place(machine('homogenizer').xM, machine('homogenizer').zM + 2, 0);
    steps(0.2);
    bus.emit({ type: 'inspect', machine: 'homogenizer', sample: null });
    steps(1.5);
    const { viewRad, zM } = link.state;
    link.input.forwardFrac = -1;
    steps(1);
    expect(link.state.viewRad).toBeCloseTo(viewRad, 5);
    expect(link.state.zM - zM).toBeGreaterThan(1);
  });

  it('gets a step back from them when they stand up against it, so the raised hand has room', () => {
    const { xM, zM } = machine('qa-lab');
    mode.place(xM - 4, zM, Math.PI / 2);
    link.input.forwardFrac = 1;
    steps(3);
    link.input.forwardFrac = 0;
    steps(0.4);
    const closeXM = link.state.xM;
    bus.emit({ type: 'inspect', machine: link.state.machineId, sample: 'pack' });
    steps(1.5);
    expect(closeXM - link.state.xM).toBeGreaterThan(0.2);
    expect(closeXM - link.state.xM).toBeLessThan(0.6);
    expect(link.state.speedMps).toBe(0);
    // Still facing it, and in reach.
    expect(Math.cos(link.state.headingRad - Math.PI / 2)).toBeGreaterThan(0.8);
    expect(link.state.machineId).toBe('qa-lab');
  });

  it('stays theirs a little beyond their reach, and is let go of further off', () => {
    const { xM, zM } = machine('homogenizer');
    /** How far off they are when it is no longer theirs, walking straight back from it. */
    const lostAtM = (): number => {
      mode.place(xM, zM + 2.4, 0);
      steps(0.5);
      expect(link.state.machineId).toBe('homogenizer');
      link.input.forwardFrac = -1;
      until(() => link.state.machineId !== 'homogenizer', 5);
      link.input.forwardFrac = 0;
      return link.state.zM - zM;
    };
    const withoutM = lostAtM();
    expect(withoutM).toBeGreaterThan(REACH_M);
    mode.place(xM, zM + 2.4, 0);
    steps(0.2);
    bus.emit({ type: 'inspect', machine: 'homogenizer', sample: null });
    expect(lostAtM() - withoutM).toBeCloseTo(0.5, 1);
  });
});

describe('a click in the view', () => {
  beforeEach(() => {
    mode.begin();
    steps(2);
  });
  const ndcOf = (xM: number, yM: number, zM: number): THREE.Vector2 => {
    camera.updateMatrixWorld();
    const point = new THREE.Vector3(xM, yM, zM).project(camera);
    return new THREE.Vector2(point.x, point.y);
  };

  it('on a machine sends them there, and everyone hears of it', () => {
    const { xM, zM } = machine('homogenizer');
    mode.place(xM, zM + 5, 0);
    steps(1);
    plant.scene.updateMatrixWorld(true);
    mode.click(ndcOf(xM, 0.9, zM));
    expect(events.at(-1)).toEqual({ type: 'walkGoal', machine: 'homogenizer', go: true });
    expect(until(() => events.at(-1)?.type === 'walkArrived', 10)).toBeLessThan(6);
  });

  it('on the floor sends them to that spot', () => {
    mode.place(-50, -0.2, Math.PI / 2);
    steps(1);
    plant.scene.updateMatrixWorld(true);
    mode.click(ndcOf(-46, 0.04, -0.6));
    mode.update(DT_S);
    expect(link.state.auto).toBe(true);
    until(() => !link.state.auto, 8);
    expect([link.state.xM, link.state.zM]).toEqual([expect.closeTo(-46, 0), expect.closeTo(-0.6, 0)]);
    expect(events).toEqual([]);
  });
});

describe('the end', () => {
  it('leaves the plant as it was, and no key held', () => {
    const before = plant.scene.children.length;
    mode.begin();
    link.input.forwardFrac = 1;
    link.input.run = true;
    steps(0.5);
    expect(plant.scene.children.length).toBe(before + 3); // the inspector, the building and the way on the floor
    mode.end();
    expect(plant.scene.children.length).toBe(before);
    expect(link.state).toMatchObject({ on: false, auto: false, machineId: null, goalId: null });
    expect(link.input).toEqual(createWalkLink().input);
    // Nothing moves once they have gone.
    const { xM } = link.state;
    link.input.forwardFrac = 1;
    steps(0.5);
    expect(link.state.xM).toBe(xM);
  });
});

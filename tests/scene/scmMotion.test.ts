import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ScmSnapshot, ScmStoreBatch, Snapshot, Speed } from '../../src/contracts';
import type { Equipment, EquipmentContext, MaterialName } from '../../src/scene/equipment';
import { MAX_CANS_PER_FRAME } from '../../src/scene/equipment/scm/canLine';
import * as path from '../../src/scene/equipment/scm/canPath';
import { createCanTruck, ROAD_TAIL_X_M, type TruckPhase } from '../../src/scene/equipment/scm/canTruck';
import { createCrane, type CraneJob } from '../../src/scene/equipment/scm/crane';
import * as at from '../../src/scene/equipment/scm/layout';
import { placeBatches, RACK_PLACES } from '../../src/scene/equipment/scm/storeMotion';
import { SCM_CANS_ID, scmLine } from '../../src/scene/equipment/scmLine';
import { createSim } from '../../src/sim';
import { plantConfig } from '../helpers/plantConfig';
import { stubTheme } from './browserStubs';

// The condensed milk hall in motion (phase 32): the cans' way through the Elmar and the Angelus, a clean, a stop, a reject,
// the crystallizing tanks, the rack's crane and the truck at the dock.

afterEach(() => vi.unstubAllGlobals());

function makeContext(): EquipmentContext {
  const names: MaterialName[] = ['steel', 'steelDark', 'milk', 'glass', 'rubber', 'concrete', 'wood', 'carton', 'rack', 'paint', 'gauge'];
  return {
    materials: Object.fromEntries(names.map((name) => [name, new THREE.MeshStandardMaterial()])) as unknown as Record<MaterialName, THREE.Material>,
    loadModel: () => Promise.reject(new Error('no models in unit tests')),
  };
}

type State = Readonly<Record<string, number | string | boolean>>;
interface Hall {
  /** One frame: every machine is updated from the snapshot, as the equipment host does. */
  frame(snapshot: Snapshot, dtS?: number): void;
  frames(next: () => Snapshot, seconds: number, dtS?: number): void;
  state(id: string): State;
  num(id: string, key: string): number;
  item(id: string): Equipment;
}
function createHall(): Hall {
  const items = scmLine(makeContext());
  const item = (id: string): Equipment => items.find((candidate) => candidate.id === id) ?? expect.fail(`no ${id}`);
  const state = (id: string): State => (item(id).debugState?.() ?? {}) as State;
  const frame = (snapshot: Snapshot, dtS = 1 / 60): void => {
    for (const each of items) each.update(snapshot, dtS);
  };
  return {
    item,
    state,
    num: (id, key) => Number(state(id)[key]),
    frame,
    frames(next, seconds, dtS = 1 / 60) {
      for (let n = Math.round(seconds / dtS); n > 0; n--) frame(next(), dtS);
    },
  };
}

const opening = (): Snapshot => {
  const sim = createSim(plantConfig);
  sim.step(0.1);
  return sim.snapshot();
};
/** A fresh snapshot object each time, as the frame loop gives, standing at `base` but for a change to the line. */
const held = (base: Snapshot, change: (scm: ScmSnapshot) => void = () => {}, over: Partial<Snapshot> = {}): (() => Snapshot) => {
  const scm = structuredClone(base.scm);
  change(scm);
  const snapshot: Snapshot = { ...base, speed: 1, paused: false, ...over, scm };
  return () => ({ ...snapshot });
};

describe('the way of a can', () => {
  const pose = (): path.CanPose => ({ xM: 0, zM: 0 });

  it('joins each belt, screw and wheel to the next without a step', () => {
    for (const [segment, startU] of Object.entries(path.STARTS)) {
      if (startU === 0) continue;
      const before = path.canPlace(startU - 1e-6, pose());
      const after = path.canPlace(startU + 1e-6, pose());
      expect(Math.hypot(after.xM - before.xM, after.zM - before.zM), `onto the ${segment}`).toBeLessThan(1e-4);
    }
    expect(path.canPlace(0, pose())).toMatchObject({ zM: at.EMPTY_Z_M });
    expect(path.canPlace(path.PATH_CANS, pose()).xM).toBeCloseTo(at.BELT_END_X_M, 9);
  });

  it('keeps every two cans in a row clear of each other, and opens them out to the filler\'s and the seamer\'s pitch', () => {
    const gapAt = (u: number): number => {
      const a = path.canPlace(u, pose());
      const b = path.canPlace(u + 1, pose());
      return Math.hypot(b.xM - a.xM, b.zM - a.zM);
    };
    for (let u = 0; u < path.PATH_CANS - 1; u += 0.05) expect(gapAt(u), `cans ${u.toFixed(2)} and one on`).toBeGreaterThan(2 * at.CAN_M.radiusM);
    // Straight across, two pockets are a little nearer than along the wheel: 158.75 mm round the Elmar, 240 round the Angelus.
    expect(gapAt(path.STARTS.filler + 3)).toBeCloseTo(2 * at.FILLER.radiusM * Math.sin(Math.PI / 14), 6);
    expect(gapAt(path.STARTS.seamer + 1)).toBeCloseTo(2 * at.SEAMER.radiusM * Math.sin(Math.PI / 6), 6);
    // On the transfer chain and after it, a can every six inches.
    expect(gapAt(path.STARTS.transfer + 2)).toBeCloseTo(0.1524, 6);
    expect(gapAt(path.STARTS.outBelt + 5)).toBeCloseTo(0.1524, 6);
  });

  it('takes each can three quarters of the way round both wheels, under one piston and one head', () => {
    expect(path.STARTS.fillerOut - path.STARTS.filler).toBeCloseTo(14 * 0.75, 9);
    expect(path.STARTS.seamerOut - path.STARTS.seamer).toBeCloseTo(6 * 0.75, 9);
    expect(path.wheelDeg('filler', path.STARTS.filler)).toBe(0);
    expect(path.wheelDeg('filler', path.STARTS.fillerOut)).toBeCloseTo(path.WHEEL_DEG, 9);
    // The piston starts at the top, is down before the can leaves, and is up again before the next one comes.
    expect(path.pistonDownFrac(0)).toBe(0);
    expect(path.pistonDownFrac(path.WHEEL_DEG)).toBe(1);
    expect(path.pistonDownFrac(359)).toBe(0);
    // The lid goes on before the seamer, whose first operation ends before its second begins.
    expect(path.LID_U).toBeLessThan(path.STARTS.seamer);
    for (let deg = 0; deg <= 360; deg += 1) expect(Math.min(path.rollFrac(deg, 'first'), path.rollFrac(deg, 'second')), `${deg}°`).toBe(0);
    const { firstFrom, secondTo } = path.SEAM_DEG;
    for (let deg = firstFrom; deg <= secondTo; deg += 1) expect(path.liftFrac(deg), `${deg}°: the can is up against the chuck`).toBe(1);
    expect(path.liftFrac(path.WHEEL_DEG)).toBe(0);
  });
});

describe('the canning line in the 3D view', () => {
  stubTheme();

  it('feeds 3.5 cans a second at 12,600 an hour and three times that at ×10,000, never half a pocket a frame, and none while paused', () => {
    const hall = createHall();
    const base = opening();
    expect(base.scm.canning).toMatchObject({ state: 'running', cansPerH: 12_600 });
    const fedIn = (next: () => Snapshot, seconds: number, dtS = 1 / 60): number => {
      const before = hall.num(SCM_CANS_ID, 'fed');
      hall.frames(next, seconds, dtS);
      return hall.num(SCM_CANS_ID, 'fed') - before;
    };
    hall.frames(held(base), 4); // up to speed
    expect(fedIn(held(base), 2)).toBeCloseTo(7, 1);
    hall.frames(held(base, undefined, { speed: 10_000 as Speed }), 1);
    expect(fedIn(held(base, undefined, { speed: 10_000 as Speed }), 2)).toBeCloseTo(21, 1);
    expect(fedIn(held(base, undefined, { speed: 10_000 as Speed }), 2, 0.1)).toBeCloseTo(20 * MAX_CANS_PER_FRAME, 6);
    expect(MAX_CANS_PER_FRAME).toBeLessThan(0.5);
    expect(fedIn(held(base, undefined, { paused: true }), 1)).toBe(0);
    // Every machine's update hands on the same snapshot; the hall moves once.
    const once = held(base)();
    hall.frame(once);
    const after = hall.num(SCM_CANS_ID, 'fed');
    hall.frame(once);
    expect(hall.num(SCM_CANS_ID, 'fed')).toBe(after);
  });

  it('fills a can under each piston on its way down, and seams with each head', () => {
    const hall = createHall();
    const next = held(opening());
    hall.frames(next, 4);
    expect(hall.state('scm-filler')).toMatchObject({ running: true, dismantled: false });
    const filling = new Set<number>();
    const seaming = new Set<number>();
    for (let n = 0; n < 60; n++) {
      hall.frame(next());
      filling.add(hall.num('scm-filler', 'filling'));
      seaming.add(hall.num('scm-seamer', 'seaming'));
    }
    // 193° of the turn at 14 to the turn is 7.5 cans; the rolls are home over 45 and 45° of it, at 6 to the turn.
    expect([...filling].sort()).toEqual([7, 8]);
    expect(Math.max(...seaming)).toBe(2);
    expect(hall.state('scm-seamer')).toMatchObject({ stackLight: 'ok' });
    const batch = { code: 'SCM-008-1', madeS: 0, expiresS: 0, cans: 1_260 };
    expect(hall.item(SCM_CANS_ID).labelText(held(opening(), (scm) => (scm.canning.currentBatch = batch))())).toBe('SCM-008-1 · 1,260 cans');
  });

  it('empties the line from the Elmar on for a clean, with its barrels out, and fills it again from there', () => {
    const hall = createHall();
    const base = opening();
    hall.frames(held(base), 1);
    expect(hall.state('scm-can-conveyors')).toMatchObject({ full: true });
    const full = hall.num('scm-can-conveyors', 'cans');
    const cleaning = held(base, (scm) => Object.assign(scm.canning, { state: 'cleaning', cansPerH: 0 }));
    hall.frames(cleaning, 3);
    expect(hall.state('scm-filler')).toMatchObject({ running: false, dismantled: true, filling: 0 });
    expect(hall.state('scm-seamer')).toMatchObject({ stackLight: 'warn' });
    expect(hall.item('scm-filler').labelText(cleaning())).toBe('cleaning');
    expect(full - hall.num('scm-can-conveyors', 'cans')).toBeCloseTo(path.PATH_CANS - path.STARTS.fillerIn, -0.5);
    // No tray fills while the first can is still on its way.
    const inTray = hall.num('scm-tray-packer', 'cansInTray');
    const wayS = (path.PATH_CANS - path.STARTS.fillerIn) / 3.5;
    hall.frames(held(base), wayS - 1);
    expect(hall.state('scm-can-conveyors')).toMatchObject({ full: false });
    expect(hall.num('scm-tray-packer', 'cansInTray')).toBe(inTray);
    hall.frames(held(base), 3);
    expect(hall.state('scm-can-conveyors')).toMatchObject({ full: true });
    expect(hall.num('scm-can-conveyors', 'cans')).toBeCloseTo(full, -0.5);
  });

  it('stands where it is while stopped, its stack light red, and amber while it waits for a tank', () => {
    const hall = createHall();
    const base = opening();
    hall.frames(held(base), 3);
    const stopped = held(base, (scm) => Object.assign(scm.canning, { state: 'stopped', stopReason: 'lids', cansPerH: 0 }));
    hall.frames(stopped, 3);
    const fed = hall.num(SCM_CANS_ID, 'fed');
    hall.frames(stopped, 1);
    expect(hall.num(SCM_CANS_ID, 'fed')).toBe(fed);
    expect(hall.state('scm-seamer')).toMatchObject({ running: false, stackLight: 'bad' });
    expect(hall.item('scm-filler').labelText(stopped())).toBe('out of lids');
    const starved = held(base, (scm) => Object.assign(scm.canning, { state: 'starved', cansPerH: 0 }));
    hall.frame(starved());
    expect(hall.state('scm-seamer')).toMatchObject({ stackLight: 'warn' });
    expect(hall.item('scm-filler').labelText(starved())).toBe('waiting for a tank');
  });

  it('shows a light can red as it goes by, and knocks it off the belt, one at a time', () => {
    const hall = createHall();
    const base = opening();
    hall.frames(held(base), 3);
    expect(hall.state('scm-checkweigher')).toMatchObject({ verdict: 'ok', pushes: 0 });
    const cans = hall.num('scm-can-conveyors', 'cans');
    const after = held(base, (scm) => (scm.canning.rejects.underFill += 2));
    let red = 0;
    for (let n = 0; n < 60 * 4; n++) {
      hall.frame(after());
      if (hall.state('scm-checkweigher').verdict === 'bad') red += 1;
    }
    expect(hall.state('scm-checkweigher')).toMatchObject({ verdict: 'ok', pushes: 2, pushing: false });
    expect(red).toBeGreaterThan(30);
    // Two cans fewer on the belt after the pusher, until they would have reached the tray.
    expect(cans - hall.num('scm-can-conveyors', 'cans')).toBeGreaterThanOrEqual(1);
    expect(hall.item('scm-reject-bin').labelText(after())).toBe('2 cans');
  });

  it('lights the seam bench green for a teardown that passes, and red as long as one has failed', () => {
    const hall = createHall();
    const base = opening();
    const { passed } = base.scm.canning.seamer.teardowns;
    hall.frames(held(base), 0.5);
    expect(hall.state('scm-seam-bench')).toEqual({ lamp: 'off' });
    const passes = held(base, (scm) => (scm.canning.seamer.teardowns.passed = passed + 1));
    hall.frames(passes, 1);
    expect(hall.state('scm-seam-bench')).toEqual({ lamp: 'ok' });
    hall.frames(passes, 4);
    expect(hall.state('scm-seam-bench')).toEqual({ lamp: 'off' });
    hall.frames(held(base, (scm) => Object.assign(scm.canning.seamer, { ok: false, teardowns: { passed: passed + 1, failed: 1 } })), 6);
    expect(hall.state('scm-seam-bench')).toEqual({ lamp: 'bad' });
  });
});

describe('the process hall in the 3D view', () => {
  stubTheme();

  it('turns the agitator of every tank that holds condensed milk, and shows how full it is and how far it has crystallized', () => {
    const hall = createHall();
    const base = opening();
    expect(base.scm.tanks.map((tank) => tank.state)).toEqual(['emptying', 'crystallizing', 'filling', 'empty']);
    hall.frames(held(base), 2);
    const before = [1, 2, 3, 4].map((n) => hall.num(`scm-tank-${n}`, 'turns'));
    hall.frames(held(base), 2);
    [1, 2, 3, 4].forEach((n, i) => {
      const state = hall.state(`scm-tank-${n}`);
      expect(state.turning, `tank ${n}`).toBe(n < 4);
      if (n < 4) expect(Number(state.turns)).toBeGreaterThan(before[i] + 0.4);
      else expect(state.turns).toBe(0);
    });
    expect([1, 2, 3, 4].map((n) => hall.state(`scm-tank-${n}`).lamp)).toEqual(['ok', 'warn', 'warn', 'off']);
    expect(hall.num('scm-tank-2', 'crystalFrac')).toBeCloseTo(base.scm.tanks[1].crystallizedPct / 100, 9);
  });

  it('shows the evaporator boiling and the density meter\'s lamp: green forward, red held back, dark standing by', () => {
    const hall = createHall();
    const base = opening();
    hall.frames(held(base), 0.5);
    expect(hall.state('scm-evaporator')).toMatchObject({ boiling: true, effectsC: '70,65,60', lamp: 'ok' });
    expect(hall.state('scm-density-meter')).toMatchObject({ lamp: 'ok' });
    hall.frame(held(base, (scm) => (scm.evaporator.mode = 'recirculating'))());
    expect(hall.state('scm-density-meter')).toMatchObject({ lamp: 'bad' });
    hall.frame(held(base, (scm) => (scm.evaporator.mode = 'cleaning'))());
    expect(hall.state('scm-density-meter')).toMatchObject({ lamp: 'warn' });
    hall.frame(held(base, (scm) => (scm.evaporator.mode = 'standby'))());
    expect(hall.state('scm-density-meter')).toMatchObject({ lamp: 'off' });
  });
});

describe('the can store in the 3D view', () => {
  stubTheme();
  const batch = (code: string, state: ScmStoreBatch['state'], pallets: number): ScmStoreBatch => ({ code, state, pallets, cans: pallets * 2_304, releaseS: null });

  it('gives each batch its share of the 36 places, the oldest nearest the dock', () => {
    expect(RACK_PLACES).toHaveLength(36);
    const zs = RACK_PLACES.map(([, , zM]) => zM);
    expect([...zs].sort((a, b) => b - a)).toEqual(zs);
    for (const [xM, , zM] of RACK_PLACES) {
      const row = at.RACK.rows.find((candidate) => candidate.xM === xM);
      if (!row) expect.fail(`no row at x ${xM}`);
      expect(zM - at.CAN_PALLET_M.widthM / 2).toBeGreaterThan(at.rowFromZM(row.bays));
      expect(zM + at.CAN_PALLET_M.widthM / 2).toBeLessThan(at.RACK.zMaxM);
    }
    // 635 pallets held of 800: 29 of the 36 places, in the batches' order.
    const batches = [batch('a', 'released', 44), batch('b', 'hold', 44), batch('c', 'hold', 39), batch('d', 'open', 10)];
    expect(placeBatches({ batches: Array.from({ length: 5 }, () => batch('x', 'hold', 127)), positions: 800 }, 36)).toHaveLength(29);
    const places = placeBatches({ batches, positions: 800 }, 36);
    expect(places).toEqual([0, 0, 1, 1, 2, 2, 3].slice(0, places.length));
    expect(placeBatches({ batches: [batch('a', 'open', 1)], positions: 800 }, 36)).toEqual([0]);
    expect(placeBatches({ batches: [batch('a', 'open', 0)], positions: 800 }, 36)).toEqual([]);
    expect(placeBatches({ batches: [batch('a', 'hold', 900)], positions: 800 }, 36)).toHaveLength(36);
  });

  it('carries a pallet from the rollers to its place in the rack, and one from the rack to the dock\'s rollers', () => {
    const crane = createCrane();
    const store: CraneJob = { kind: 'store', from: at.INFEED_STATION, to: RACK_PLACES[35], tag: 0 };
    const fetch: CraneJob = { kind: 'fetch', from: RACK_PLACES[0], to: at.OUTFEED_STATION, tag: 0 };
    expect(crane.give(store)).toBe(true);
    expect(crane.give(fetch)).toBe(true);
    expect(crane.give(store), 'two jobs are enough').toBe(false);
    expect([crane.jobs(), crane.jobs('store'), crane.jobs('fetch')]).toEqual([2, 1, 1]);
    const done: { kind: string; atM: number[]; s: number }[] = [];
    let s = 0;
    let carriedFar = 0;
    while (done.length < 2 && s < 120) {
      s += 1 / 60;
      crane.advance(1 / 60, (job) => done.push({ kind: job.kind, atM: [at.RACK.aisleXM + crane.reachM, crane.yM, crane.zM], s }));
      // With its forks out it stands still: it reaches in and out of the rack only in front of a place.
      if (Math.abs(crane.reachM) > 0.01) {
        const zs = [at.STATION_Z_M, RACK_PLACES[35][2], RACK_PLACES[0][2]];
        expect(Math.min(...zs.map((zM) => Math.abs(crane.zM - zM)))).toBeLessThan(1e-9);
      } else if (crane.carrying) carriedFar += 1;
      expect(crane.zM).toBeGreaterThan(at.rowFromZM(4));
      expect(crane.zM).toBeLessThanOrEqual(at.STATION_Z_M);
    }
    expect(done.map((job) => job.kind)).toEqual(['store', 'fetch']);
    done[0].atM.forEach((m, i) => expect(m).toBeCloseTo(RACK_PLACES[35][i], 9));
    done[1].atM.forEach((m, i) => expect(m).toBeCloseTo(at.OUTFEED_STATION[i], 9));
    expect(carriedFar).toBeGreaterThan(60);
    // Two pallets in under a minute, as a crane like it does.
    expect(s).toBeLessThan(60);
  });

  it('backs the truck in as the sim docks it, loads it, and sends it off, never past the leveller', () => {
    const sim = createSim(plantConfig);
    sim.dispatch({ type: 'setSpeed', speed: 100 });
    const truck = createCanTruck();
    const phases: TruckPhase[] = [];
    const seen: { phase: TruckPhase; timeS: number; state: string; pallets: number }[] = [];
    let mostPallets = 0;
    for (let n = 0; n < 60 * 150 && !(phases.includes('leaving') && truck.phase === 'away'); n++) {
      sim.step(1 / 60);
      const { scm, timeS } = sim.snapshot();
      truck.advance(scm.store, { timeS, speed: 100, rate: 2 }, 2 / 60);
      expect(truck.tailXM).toBeGreaterThanOrEqual(at.TRUCK_TAIL_X_M - 1e-9);
      expect(truck.tailXM).toBeLessThanOrEqual(ROAD_TAIL_X_M + 1e-9);
      if (phases[phases.length - 1] !== truck.phase) {
        phases.push(truck.phase);
        seen.push({ phase: truck.phase, timeS, state: scm.store.truck?.state ?? 'none', pallets: truck.pallets });
      }
      if (truck.phase === 'docked') mostPallets = Math.max(mostPallets, truck.pallets);
    }
    expect(phases).toEqual(['away', 'backing', 'docked', 'leaving', 'away']);
    const docked = seen[2];
    // At ×100 a frame is 1.7 s of the sim's time: it docks in the frame that the sim starts to load, or just before it.
    expect(docked.pallets).toBeLessThanOrEqual(1);
    expect(mostPallets).toBeGreaterThanOrEqual(21);
    expect(seen[3].pallets).toBe(22);
  });

  it('draws a whole day at ×10,000 and a truck\'s visit at ×100 with room to spare, and nothing that is not a number', () => {
    const hall = createHall();
    const sim = createSim(plantConfig);
    const movers = hall.item(SCM_CANS_ID).object.children[1] as THREE.InstancedMesh;
    let most = 0;
    const jobs = new Set<string>();
    const run = (speed: Speed, frames: number, dtS: number): void => {
      sim.dispatch({ type: 'setSpeed', speed });
      for (let n = 0; n < frames; n++) {
        sim.step(dtS);
        hall.frame(sim.snapshot(), dtS);
        const { drawn, dropped } = hall.state(SCM_CANS_ID);
        expect(dropped).toBe(0);
        most = Math.max(most, Number(drawn));
        jobs.add(String(hall.state('scm-can-rack').craneJob));
      }
      const matrices = movers.instanceMatrix.array.slice(0, movers.count * 16);
      expect(matrices.every(Number.isFinite)).toBe(true);
    };
    run(100, 60 * 60, 1 / 60);
    run(10_000, 60 * 10, 1 / 60);
    run(10_000, 60, 0.1);
    expect(jobs).toEqual(new Set(['none', 'store', 'fetch']));
    expect(most).toBeGreaterThan(700);
    expect(most).toBeLessThan(1_150);
  }, 60_000);
});

// The texts of the QA walk (phase 33, D41) against the plant itself: whatever the inspector can walk up to has a check or
// a few words, and every reading named there exists.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createViewBus, createWalkLink, type Snapshot, type StageInfo, type WalkMachine } from '../../../src/contracts';
import stagesJson from '../../../src/data/stages.json';
import machinesJson from '../../../src/data/walkMachines.json';
import { createWalkMode } from '../../../src/scene/walk/walkMode';
import { checkAt, CHECKS } from '../../../src/ui/walk/checks';
import { factOf, factsOf, parseWalkMachines, WALK_MACHINES } from '../../../src/ui/walk/machines';
import { stubMatchMedia, stubTheme } from '../../scene/browserStubs';
import { buildTestPlant } from '../../scene/walk/plantHelper';

const STAGE_INFOS = stagesJson as unknown as readonly StageInfo[];

let machines: readonly WalkMachine[];
let snapshot: Snapshot;

beforeAll(() => {
  stubTheme();
  stubMatchMedia();
  const plant = buildTestPlant();
  const link = createWalkLink();
  const mode = createWalkMode({ scene: plant.scene, camera: new THREE.PerspectiveCamera(), equipment: plant.equipment, fixtures: plant.fixtures, bus: createViewBus(), link });
  mode.begin();
  machines = link.state.machines;
  snapshot = plant.snapshot;
  mode.dispose();
});
afterAll(() => vi.unstubAllGlobals());

describe('the machines’ texts', () => {
  it('cover every machine one can walk up to, by a check or by a few words, and no other', () => {
    const missing = machines.filter(({ id }) => !checkAt(id) && !WALK_MACHINES.get(id)?.text).map(({ id }) => id);
    expect(missing).toEqual([]);
    const ids = machines.map(({ id }) => id);
    expect([...WALK_MACHINES.keys()].filter((id) => !ids.includes(id))).toEqual([]);
    expect(CHECKS.filter(({ machine }) => !ids.includes(machine)).map(({ id }) => id)).toEqual([]);
  });

  it('are said once: a machine with a check keeps to the check', () => {
    expect(CHECKS.filter(({ machine }) => WALK_MACHINES.get(machine)?.text).map(({ machine }) => machine)).toEqual([]);
  });

  it('name only readings that exist, each with a value now', () => {
    for (const { id, stage } of machines) {
      const text = WALK_MACHINES.get(id);
      if (!text) continue;
      for (const key of text.show) expect(factOf(key, stage, STAGE_INFOS, snapshot), `${id}: ${key}`).not.toBeNull();
      expect(factsOf(id, stage, STAGE_INFOS, snapshot).map(({ label }) => label).filter((label) => !label.trim()), id).toEqual([]);
      expect(new Set(text.show).size, id).toBe(text.show.length);
      if (text.text) expect(text.show.length, id).toBeLessThanOrEqual(4);
    }
  });

  it('are short enough for the card, whole sentences, and in plain words', () => {
    for (const { id, text } of WALK_MACHINES.values()) {
      if (!text) continue;
      expect(text, id).toMatch(/^[A-Z0-9].*[.?!]$/s);
      expect(text.length, id).toBeLessThan(260);
      expect(text, id).not.toMatch(/[—–]|\s{2}/);
    }
  });

  it('are refused when one is named twice, says nothing, or points to a note there is not', () => {
    const [first] = machinesJson.machines;
    expect(() => parseWalkMachines({ machines: [first, first] })).toThrow('appears twice');
    expect(() => parseWalkMachines({ machines: [{ id: 'x' }] })).toThrow('needs a text or a note');
    expect(() => parseWalkMachines({ machines: [{ id: 'x', text: 'It turns.', note: 'no-such-note' }] })).toThrow('there is no note');
    expect(() => parseWalkMachines({ machines: [{ text: 'It turns.' }] })).toThrow('needs an id');
    expect(() => parseWalkMachines({})).toThrow('needs a "machines" list');
  });
});

describe('a machine’s readings', () => {
  it('come from its own stage’s panel, or from another stage’s by its number', () => {
    const own = factOf('siloTempC', 1, STAGE_INFOS, snapshot);
    expect(own?.label).toBeTruthy();
    expect(own?.value).toMatch(/°C$/);
    expect(factOf('1:siloTempC', 9, STAGE_INFOS, snapshot)).toEqual(own);
    expect(factOf('siloTempC', 9, STAGE_INFOS, snapshot)).toBeNull();
    expect(factOf('99:siloTempC', 1, STAGE_INFOS, snapshot)).toBeNull();
    // A state has its lamp.
    expect(factOf('uhtMode', 4, STAGE_INFOS, snapshot)?.status).toBeTruthy();
  });
});

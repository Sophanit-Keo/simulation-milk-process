// The condensed milk line in the running plant (phase 32, D34): its commands, snapshot and log, and that it leaves the
// other two lines exactly as they were.
import { describe, expect, it } from 'vitest';
import { hToS, SCM_STAGE_IDS, type Command, type Snapshot } from '../../../src/contracts';
import { createSim, type SimOptions } from '../../../src/sim';
import { createMockSim } from '../../../src/sim/mock';
import { createRng } from '../../../src/sim/rng';
import { uhtFingerprint } from '../../fixtures/uhtPart';
import { copyConfig, plantConfig } from '../../helpers/plantConfig';
import { expectWellFormedScm } from '../../helpers/scmShape';

const openS = plantConfig.clock.startTimeS;

/** A sim at ×1,000 (1 s steps), run to toS after the opening with the commands sent at the start. */
function runSim(toS: number, options: SimOptions = {}, commands: Command[] = [], config = plantConfig, look?: (snap: Snapshot) => void): Snapshot {
  const sim = createSim(config, options);
  sim.dispatch({ type: 'setSpeed', speed: 1_000 });
  for (const command of commands) sim.dispatch(command);
  while (sim.snapshot().timeS - openS < toS - 1e-6) {
    sim.step(0.1);
    look?.(sim.snapshot());
  }
  return sim.snapshot();
}

describe('the condensed milk line in the plant\'s snapshot (contracts v13)', () => {
  it('keeps every shape rule through a day and a night at ×1,000', () => {
    let frames = 0;
    runSim(hToS(26), {}, [], plantConfig, (snap) => {
      frames += 1;
      expectWellFormedScm(snap, plantConfig, `at ${((snap.timeS - openS) / 3_600).toFixed(2)} h`);
    });
    expect(frames).toBeGreaterThan(900);
  }, 60_000);

  it('keeps them at ×10,000 too, with 10 s steps, and with the set points at their ends', () => {
    const sim = createSim(plantConfig);
    sim.dispatch({ type: 'setSpeed', speed: 10_000 });
    const looks: Command[] = [
      { type: 'setSetpoint', key: 'scmRateCansPerH', value: 18_000 },
      { type: 'setSetpoint', key: 'scmSolidsPct', value: 72 },
      { type: 'setSetpoint', key: 'scmSeedPct', value: 0.01 },
      { type: 'setSetpoint', key: 'scmSolidsPct', value: 76 },
      { type: 'setSetpoint', key: 'scmRateCansPerH', value: 10_500 },
      { type: 'setSetpoint', key: 'scmSolidsPct', value: 74 },
    ];
    for (const command of looks) {
      sim.dispatch(command);
      for (let frame = 0; frame < 60; frame++) {
        sim.step(0.1);
        const snap = sim.snapshot();
        expectWellFormedScm(snap, plantConfig, `${JSON.stringify(command)} at ${((snap.timeS - openS) / 3_600).toFixed(2)} h`);
      }
    }
  }, 60_000);

  it('the mock sim shows the same line, live', () => {
    const sim = createMockSim(plantConfig);
    expectWellFormedScm(sim.snapshot(), plantConfig, 'mock at the opening');
    sim.dispatch({ type: 'setSpeed', speed: 1_000 });
    for (let frame = 0; frame < 180; frame++) sim.step(0.1);
    const snap = sim.snapshot();
    expectWellFormedScm(snap, plantConfig, 'mock after 5 h');
    expect(snap.scm.canning.cansMade).toBeGreaterThan(60_000);
  });
});

describe('its set points (D35, D36)', () => {
  it('take effect, are logged by name, and are refused outside their ranges', () => {
    const snap = runSim(600, {}, [
      { type: 'setSetpoint', key: 'scmSolidsPct', value: 74.5 },
      { type: 'setSetpoint', key: 'scmSeedPct', value: 0.08 },
      { type: 'setSetpoint', key: 'scmRateCansPerH', value: 15_000 },
      { type: 'setSetpoint', key: 'scmRateCansPerH', value: 20_000 },
    ]);
    expect(snap.stages[18].values.setpointPct).toBe(74.5);
    expect(snap.scm.cooling.seedPct).toBe(0.08);
    expect(snap.scm.canning.cansPerH).toBe(15_000);
    const messages = snap.log.map((entry) => entry.message);
    expect(messages).toContain('Condensed milk total solids set to 74.5 %');
    expect(messages).toContain('Lactose seed dose set to 0.08 %');
    expect(messages).toContain('Canning rate set to 15000 cans/h');
    expect(messages).toContainEqual(expect.stringMatching(/^Canning rate .*20000.*10500–18000/));
  });
});

describe('the other two lines never notice it (D34)', () => {
  /** The rest of the plant's part of a snapshot: the UHT line's fingerprint and the yogurt line's whole block. */
  const others = (snap: Snapshot): unknown => ({ uht: uhtFingerprint({ ...snap, log: [] }), yogurt: snap.yogurt, next: snap.nextEventS });
  const theirLog = (snap: Snapshot) => snap.log.filter((entry) => entry.line !== 'scm');

  it('whatever it draws, makes or breaks, their numbers stay the same to the last digit', () => {
    const plain = runSim(hToS(9));
    const config = copyConfig();
    config.scm.evaporator.milkKgPerH = 13_000;
    config.scm.tanks.count = 3;
    config.scm.supply.refillS = 290;
    const changed = runSim(
      hToS(9),
      { scmRng: createRng(4), scmConditions: { seam: () => ({ heightMm: 3.2, bodyHookMm: 1.9, coverHookMm: 1.7, tightnessPct: 50 }) } },
      [],
      config,
    );
    expect(changed.scm.canning.state).toBe('stopped');
    expect(plain.scm.canning.state).toBe('running');
    expect(others(changed)).toEqual(others(plain));
    // They write the same entries; the three lines share the log's 50, so a line in trouble leaves fewer of the older ones.
    const kept = theirLog(changed);
    expect(kept.length).toBeGreaterThan(10);
    expect(theirLog(plain).slice(0, kept.length)).toEqual(kept);
  }, 60_000);

  it('its entries in the shared log carry its line, and only its stages change', () => {
    const snap = runSim(hToS(9));
    const own = snap.log.filter((entry) => entry.line === 'scm');
    expect(own.length).toBeGreaterThan(2);
    expect(own.every((entry) => /Can store|Canning line|Evaporator|Crystallizing|Angelus/.test(entry.message))).toBe(true);
    expect(snap.log.filter((entry) => /Can store|Canning line|SCM/.test(entry.message)).every((entry) => entry.line === 'scm')).toBe(true);
    for (const id of SCM_STAGE_IDS) expect(snap.stages[id].status, `stage ${id}`).toBe('ok');
  });
});

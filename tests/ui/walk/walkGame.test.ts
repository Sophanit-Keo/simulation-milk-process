// The QA walk as it is played (phase 33, D40 and D41), against a 3D view that only does what world.ts's side promises:
// it says when the inspector is there, walks to a goal when told to, and ends with the overview.
import { beforeEach, describe, expect, it } from 'vitest';
import { createViewBus, createWalkLink, type Command, type StageId, type ViewEvent, type WalkMachine } from '../../../src/contracts';
import { createSim } from '../../../src/sim';
import { checkOf, CHECKS } from '../../../src/ui/walk/checks';
import { createWalkGame } from '../../../src/ui/walk/walkGame';
import { copyConfig } from '../../helpers/plantConfig';

const machine = (id: string, stage: StageId): WalkMachine => ({ id, label: id, stage, xM: 0, zM: 0 });
const MACHINES = [...CHECKS.map((check) => machine(check.machine, check.stage)), machine('separator', 1), machine('scm-seamer', 21)];

function setUp() {
  const bus = createViewBus();
  const link = createWalkLink();
  const { state } = link;
  const events: ViewEvent[] = [];
  const commands: Command[] = [];
  let changes = 0;
  bus.on((event) => {
    events.push(event);
    if (event.type === 'walk' && !event.on) state.on = false;
    if (event.type === 'overview') state.on = false;
    if (event.type === 'walkCamera') state.camera = event.camera;
  });
  const game = createWalkGame({ bus, link, dispatch: (command) => commands.push(command), onChange: () => changes++ });
  const sim = createSim(copyConfig());
  game.update(sim.snapshot());
  /** The 3D view has the inspector ready. */
  const ready = (): void => {
    state.machines = MACHINES;
    state.on = true;
    game.frame(0.016);
  };
  const begin = (stage: StageId | null = null): void => {
    game.start(stage);
    ready();
    events.length = 0;
  };
  /** They have walked up to a machine. */
  const at = (id: string | null): void => {
    state.machineId = id;
    game.frame(0.016);
  };
  return { bus, state, events, commands, game, sim, ready, begin, at, changes: () => changes };
}

let t: ReturnType<typeof setUp>;
beforeEach(() => {
  t = setUp();
});

describe('coming into the plant', () => {
  it('asks the 3D view for the inspector, and has a goal once they are there', () => {
    t.game.start(null);
    expect(t.game.phase).toBe('coming');
    expect(t.events).toEqual([{ type: 'walk', on: true }]);
    t.game.frame(0.016);
    expect(t.game.phase).toBe('coming');
    t.ready();
    expect(t.game.phase).toBe('on');
    expect(t.events.at(-1)).toEqual({ type: 'walkGoal', machine: 'silo-b', go: false });
    expect(t.game.goal?.check?.id).toBe('raw-milk');
  });

  it('comes in by the machine of the stage picked, whose check it aims at', () => {
    t.game.start(4);
    expect(t.events).toEqual([{ type: 'walk', on: true, by: 'holding-tube' }]);
    t.ready();
    expect(t.game.goal?.check?.id).toBe('uht');
  });

  it('is asked for once, however often the button is pressed', () => {
    t.game.start(null);
    t.game.start(null);
    t.ready();
    t.game.start(3);
    expect(t.events.filter((event) => event.type === 'walk')).toHaveLength(1);
  });

  it('says so when the 3D view could not load it, and can be asked again', () => {
    t.game.start(null);
    t.bus.emit({ type: 'walk', on: false });
    expect(t.game.phase).toBe('failed');
    t.game.start(null);
    expect(t.game.phase).toBe('coming');
  });

  it('is off, not failed, when the viewer leaves before the inspector is there', () => {
    t.game.start(null);
    t.game.leave();
    expect(t.game.phase).toBe('off');
    expect(t.events.slice(1)).toEqual([{ type: 'walk', on: false }, { type: 'overview' }]);
  });
});

describe('a check', () => {
  it('opens at the machine in reach, is written down and closed by one key, and the way leads on', () => {
    t.begin();
    t.at('silo-b');
    t.game.act();
    expect(t.game.card).toMatchObject({ machine: { id: 'silo-b' }, check: { id: 'raw-milk' }, recorded: null });
    expect(t.events.at(-1)).toEqual({ type: 'inspect', machine: 'silo-b', sample: 'bottle' });
    expect(t.game.readings()[0]).toMatchObject({ value: '4.0 °C', verdict: 'ok' });

    t.game.act();
    expect(t.game.card?.recorded).toMatchObject({ verdict: 'ok', atS: t.sim.snapshot().timeS });
    expect(t.game.round.counts()).toMatchObject({ ok: 1, done: 1 });
    expect(t.game.goal?.check?.id).toBe('product-fat');
    expect(t.events.at(-1)).toEqual({ type: 'walkGoal', machine: 'mixing-tank', go: false });
    expect(t.game.card).not.toBeNull();

    t.game.act();
    expect(t.game.card).toBeNull();
    expect(t.events.at(-1)).toEqual({ type: 'inspect', machine: null, sample: null });
    expect(t.game.goal?.check?.id).toBe('product-fat');
  });

  it('does nothing where no machine is in reach', () => {
    t.begin();
    t.game.act();
    expect(t.game.card).toBeNull();
    expect(t.events).toEqual([]);
  });

  it('can be made out of its turn, and again: the last finding counts', () => {
    t.begin();
    t.at('racks');
    t.game.act();
    t.game.act();
    expect(t.game.goal?.check?.id).toBe('yogurt-mix'); // on from there
    t.game.act();
    t.game.act();
    expect(t.game.card?.recorded).toBeNull();
    t.game.act();
    expect(t.game.round.counts().done).toBe(1);
  });

  it('closes when they walk away from the machine', () => {
    t.begin();
    t.at('silo-b');
    t.game.act();
    t.at('silo-b');
    expect(t.game.card).not.toBeNull();
    t.at(null);
    expect(t.game.card).toBeNull();
    expect(t.events.at(-1)).toEqual({ type: 'inspect', machine: null, sample: null });
    expect(t.game.goal?.check?.id).toBe('raw-milk'); // not made yet
  });

  it('lets the viewer pass or fail the lab\'s next batch, once', () => {
    t.begin();
    t.at('qa-lab');
    t.game.act();
    const batch = checkOf('lab')?.decides?.(t.sim.snapshot());
    t.game.decide('fail');
    expect(t.commands).toEqual([{ type: 'setQaResult', batchId: batch?.id, result: 'fail' }]);
    t.sim.dispatch(t.commands[0]);
    t.sim.step(0.001);
    t.game.update(t.sim.snapshot());
    expect(t.game.readings().some((reading) => reading.verdict === 'bad')).toBe(true);
    t.game.act();
    expect(t.game.card?.recorded?.found.map((reading) => reading.label)).toEqual(['Blocked for a spoiled pack']);
    // A machine whose check decides nothing sends nothing.
    t.at('silo-b');
    t.game.act();
    t.game.decide('fail');
    expect(t.commands).toHaveLength(1);
  });
});

describe('a machine without a check', () => {
  it('opens a card to read, and one key closes it', () => {
    t.begin();
    t.at('separator');
    t.game.act();
    expect(t.game.card).toMatchObject({ machine: { id: 'separator' }, check: null });
    expect(t.events.at(-1)).toEqual({ type: 'inspect', machine: 'separator', sample: null });
    expect(t.game.readings()).toEqual([]);
    t.game.act();
    expect(t.game.card).toBeNull();
    expect(t.game.round.counts().done).toBe(0);
  });

  it('clicked in the 3D view, is where they go; then the round goes on', () => {
    t.begin();
    t.bus.emit({ type: 'walkGoal', machine: 'separator', go: true });
    expect(t.game.goal).toMatchObject({ machine: { id: 'separator' }, check: null });
    t.state.machineId = 'separator';
    t.bus.emit({ type: 'walkArrived', machine: 'separator' });
    expect(t.game.card?.machine.id).toBe('separator');
    t.game.act();
    expect(t.game.goal?.check?.id).toBe('raw-milk');
  });
});

describe('the way', () => {
  it('leads to the goal: on arrival its card opens', () => {
    t.begin();
    t.game.goThere();
    expect(t.events.at(-1)).toEqual({ type: 'walkGoal', machine: 'silo-b', go: true });
    t.state.machineId = 'silo-b';
    t.bus.emit({ type: 'walkArrived', machine: 'silo-b' });
    expect(t.game.card?.check?.id).toBe('raw-milk');
  });

  it('goes on from an open card without a word to put it away: the 3D view does that as they set off', () => {
    t.begin();
    t.at('silo-b');
    t.game.act();
    t.game.act();
    t.events.length = 0;
    t.game.goThere();
    expect(t.game.card).toBeNull();
    expect(t.events).toEqual([{ type: 'walkGoal', machine: 'mixing-tank', go: true }]);
  });

  it('leads to a stage picked elsewhere, as when a fault starts, but the viewer walks it', () => {
    t.begin();
    t.bus.emit({ type: 'selectStage', stage: 13 });
    expect(t.game.goal?.check?.id).toBe('ferment');
    expect(t.events.at(-1)).toEqual({ type: 'walkGoal', machine: 'ferment-tank-2', go: false });
  });

  it('shows the board once every check is made', () => {
    t.begin();
    for (const check of CHECKS) {
      t.at(check.machine);
      t.game.act();
      t.game.act();
      t.game.act();
    }
    expect(t.game.round.counts().done).toBe(27);
    expect(t.game.goal).toBeNull();
    t.game.goThere();
    expect(t.game.board).toBe(true);
    t.game.newRound();
    expect(t.game.goal?.check?.id).toBe('raw-milk');
    expect(t.game.round.counts().done).toBe(0);
  });
});

describe('the board', () => {
  it('opens and shuts, and holds the other keys meanwhile', () => {
    t.begin();
    t.at('silo-b');
    t.game.toggleBoard();
    t.game.act();
    expect([t.game.board, t.game.card]).toEqual([true, null]);
    t.game.toggleBoard();
    expect(t.game.board).toBe(false);
  });

  it('sends them to the check picked on it', () => {
    t.begin();
    t.game.toggleBoard();
    const seam = checkOf('can-seam');
    if (!seam) throw new Error('no can-seam check');
    t.game.pick(seam);
    expect(t.game.board).toBe(false);
    expect(t.game.goal?.check).toBe(seam);
    expect(t.events.at(-1)).toEqual({ type: 'walkGoal', machine: 'scm-seam-bench', go: true });
  });
});

describe('Escape', () => {
  it('steps back: the board, then the card, then out', () => {
    t.begin();
    t.at('silo-b');
    t.game.act();
    t.game.toggleBoard();
    expect(t.game.back()).toBe(true);
    expect([t.game.board, t.game.card === null]).toEqual([false, false]);
    expect(t.game.back()).toBe(true);
    expect(t.game.card).toBeNull();
    expect(t.game.back()).toBe(false);
    t.game.leave();
    expect(t.game.phase).toBe('off');
  });
});

describe('the camera', () => {
  it('goes behind the inspector and to their eyes in turn', () => {
    t.begin();
    t.game.toggleCamera();
    t.game.toggleCamera();
    expect(t.events).toEqual([
      { type: 'walkCamera', camera: 'first' },
      { type: 'walkCamera', camera: 'follow' },
    ]);
  });
});

describe('leaving', () => {
  it.each<ViewEvent>([{ type: 'overview' }, { type: 'tour', on: true }])('ends the walk on $type, and keeps the round', (event) => {
    t.begin();
    t.at('silo-b');
    t.game.act();
    t.game.act();
    t.bus.emit(event);
    expect([t.game.phase, t.game.card, t.game.goal]).toEqual(['off', null, null]);
    t.begin();
    expect(t.game.round.counts().done).toBe(1);
    expect(t.game.goal?.check?.id).toBe('product-fat');
  });

  it('counts the time and the way of each walk into the round', () => {
    t.begin();
    t.state.walkedM = 12;
    t.game.frame(8);
    t.state.walkedM = 20;
    t.game.frame(6);
    t.game.leave();
    t.game.frame(100);
    t.state.walkedM = 0;
    t.begin();
    t.state.walkedM = 5;
    t.game.frame(4);
    expect(t.game.round.walkedM).toBe(25);
    expect(t.game.round.walkS).toBeCloseTo(18, 0);
  });

  it('answers no key once it is over', () => {
    t.begin();
    t.at('silo-b');
    t.game.leave();
    t.events.length = 0;
    t.game.act();
    t.game.goThere();
    t.game.toggleBoard();
    t.game.toggleCamera();
    t.game.leave();
    expect(t.game.back()).toBe(false);
    expect(t.events).toEqual([]);
  });

  it('hears nothing more once disposed of', () => {
    t.begin();
    t.game.dispose();
    const before = t.changes();
    t.bus.emit({ type: 'overview' });
    expect(t.changes()).toBe(before);
  });
});

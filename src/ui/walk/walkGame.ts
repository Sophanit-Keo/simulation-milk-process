// The QA walk as the viewer plays it (phase 33, D40 and D41): where they are to go next, what the inspector looks at, what
// they write down. It hears and tells the 3D view over the bus and reads where the inspector stands from the link; it
// knows nothing of the page, so the HUD (walkHud.ts) only draws what it finds here and calls it for a key or a button.
import type { Command, Snapshot, StageId, ViewBus, ViewEvent, WalkCamera, WalkLink, WalkMachine } from '../../contracts';
import { checkAt, checksOfStage, CHECKS, type Check, type CheckReading } from './checks';
import { createRound, type Round, type RoundResult } from './round';

/** 'coming' while the 3D view gets the inspector ready; 'failed' if it could not, until the walk is asked for again. */
export type WalkPhase = 'off' | 'coming' | 'on' | 'failed';

export interface WalkGoal {
  machine: WalkMachine;
  /** The check to make there, or null for a machine the viewer picked that has none. */
  check: Check | null;
}

export interface WalkCard {
  machine: WalkMachine;
  check: Check | null;
  /** What was recorded since the card was opened, or null. */
  recorded: RoundResult | null;
}

export interface WalkGameOptions {
  bus: ViewBus;
  link: WalkLink;
  dispatch(command: Command): void;
  /** A card, the board, the goal or the phase has changed. What moves every frame the HUD reads from the link itself. */
  onChange(): void;
  round?: Round | undefined;
}

export interface WalkGame {
  readonly phase: WalkPhase;
  readonly goal: WalkGoal | null;
  readonly card: WalkCard | null;
  /** The map and the round's list are open. */
  readonly board: boolean;
  readonly round: Round;
  /** Asks for the inspector: by the machine of a check of `stage` that is still open, or where they were left. */
  start(stage: StageId | null): void;
  /** Ends the walk and goes back to the whole plant. */
  leave(): void;
  /** Every frame, with the real time since the last one. */
  frame(realS: number): void;
  /** Every HUD update: what the checks read. */
  update(snapshot: Snapshot): void;
  /** E: look at the machine in reach; write the check down; and close the card once that is done. */
  act(): void;
  /** Esc: closes what is open. False if nothing was. */
  back(): boolean;
  /** G: the inspector walks to the goal by themselves. */
  goThere(): void;
  /** Sets off to a check picked on the board. */
  pick(check: Check): void;
  toggleBoard(): void;
  toggleCamera(): void;
  /** The lab's last word on the batch its samples stand for. */
  decide(result: 'pass' | 'fail'): void;
  newRound(): void;
  /** The open card's readings now; none without a check. */
  readings(): CheckReading[];
  dispose(): void;
}

export function createWalkGame({ bus, link, dispatch, onChange, round = createRound() }: WalkGameOptions): WalkGame {
  const { state } = link;
  let phase: WalkPhase = 'off';
  let goal: WalkGoal | null = null;
  let card: WalkCard | null = null;
  let board = false;
  let snapshot: Snapshot | null = null;
  /** The stage the walk was asked for at. */
  let firstCheck: Check | null = null;
  let walkedM = 0;
  /** True while the game itself speaks, so it does not answer itself. */
  let speaking = false;

  const tell = (event: ViewEvent): void => {
    speaking = true;
    bus.emit(event);
    speaking = false;
  };
  const machineOf = (id: string): WalkMachine | null => state.machines.find((machine) => machine.id === id) ?? null;

  const setGoal = (id: string | null, go: boolean): void => {
    const machine = id === null ? null : machineOf(id);
    goal = machine && { machine, check: checkAt(machine.id) ?? null };
    tell({ type: 'walkGoal', machine: machine?.id ?? null, go });
  };
  /** The round's next check becomes the goal; the viewer sets off when they like. */
  const aimAtNext = (): void => setGoal(round.next()?.machine ?? null, false);

  const closeCard = (): void => {
    if (!card) return;
    const { check, machine } = card;
    card = null;
    tell({ type: 'inspect', machine: null, sample: null });
    // Back to the round from a machine that was only looked at, and on from one that is done.
    if (goal?.machine.id === machine.id && (!check || round.result(check.id))) aimAtNext();
    onChange();
  };
  const openCard = (id: string): void => {
    const machine = machineOf(id);
    if (!machine) return;
    if (card?.machine.id !== id) card = { machine, check: checkAt(id) ?? null, recorded: null };
    board = false;
    tell({ type: 'inspect', machine: id, sample: card.check?.sample ?? null });
    onChange();
  };

  const readings = (): CheckReading[] => (snapshot && card?.check ? card.check.read(snapshot) : []);

  const over = (end: 'off' | 'failed'): void => {
    if (phase === 'off' || phase === 'failed') return;
    phase = end;
    goal = null;
    card = null;
    board = false;
    onChange();
  };

  const begun = (): void => {
    phase = 'on';
    walkedM = 0;
    setGoal((firstCheck ?? round.next())?.machine ?? null, false);
    firstCheck = null;
    onChange();
  };

  /** Off they go: a card shuts by itself, for the 3D view has the inspector put it away as they set off. */
  const setOff = (id: string): void => {
    board = false;
    if (card && card.machine.id !== id) card = null;
    setGoal(id, true);
    onChange();
  };

  const stopListening = bus.on((event) => {
    if (event.type === 'walk') {
      if (!event.on) over(phase === 'coming' && !speaking ? 'failed' : 'off');
      return;
    }
    // Whatever shows the whole plant, or takes the camera round it, ends the walk (world.ts ends its side alike).
    if (event.type === 'overview' || (event.type === 'tour' && event.on)) return over('off');
    if (speaking || phase !== 'on') return;
    if (event.type === 'walkGoal') {
      // A machine clicked in the 3D view: they are on their way there.
      const machine = event.machine === null ? null : machineOf(event.machine);
      goal = machine && { machine, check: checkAt(machine.id) ?? null };
      board = false;
      if (card && card.machine.id !== machine?.id) card = null;
      onChange();
    } else if (event.type === 'walkArrived') {
      openCard(event.machine);
    } else if (event.type === 'selectStage') {
      // A stage picked elsewhere, as a scenario does when it starts: the way leads there, and the viewer walks it.
      const check = openCheckOf(event.stage);
      if (check && goal?.check !== check) {
        setGoal(check.machine, false);
        onChange();
      }
    }
  });
  /** The first check of a stage that has not been made, or its first. */
  const openCheckOf = (stage: StageId): Check | null => checksOfStage(stage).find((check) => !round.result(check.id)) ?? checksOfStage(stage)[0] ?? null;

  const game: WalkGame = {
    get phase() {
      return phase;
    },
    get goal() {
      return goal;
    },
    get card() {
      return card;
    },
    get board() {
      return board;
    },
    round,
    start(stage) {
      if (phase === 'coming' || phase === 'on') return;
      phase = 'coming';
      firstCheck = stage === null ? null : openCheckOf(stage);
      tell(firstCheck ? { type: 'walk', on: true, by: firstCheck.machine } : { type: 'walk', on: true });
      onChange();
    },
    leave() {
      if (phase !== 'coming' && phase !== 'on') return;
      tell({ type: 'walk', on: false });
      tell({ type: 'overview' });
    },
    frame(realS) {
      if (phase === 'coming' && state.on) begun();
      if (phase !== 'on') return;
      round.addWalk(realS, Math.max(0, state.walkedM - walkedM));
      walkedM = state.walkedM;
      // They have walked away from what they looked at.
      if (card && state.machineId !== card.machine.id) closeCard();
    },
    update(next) {
      snapshot = next;
    },
    act() {
      if (phase !== 'on' || board) return;
      if (!card) {
        if (state.machineId !== null) openCard(state.machineId);
        return;
      }
      if (!card.check || card.recorded) return closeCard();
      if (!snapshot) return;
      card.recorded = round.record(card.check, readings(), snapshot.timeS);
      aimAtNext();
      onChange();
    },
    back() {
      if (phase !== 'on') return false;
      if (board) {
        board = false;
        onChange();
        return true;
      }
      if (!card) return false;
      closeCard();
      return true;
    },
    goThere() {
      if (phase !== 'on') return;
      if (goal) setOff(goal.machine.id);
      else if (!board) game.toggleBoard(); // the round is done: its report
    },
    pick(check) {
      if (phase === 'on') setOff(check.machine);
    },
    toggleBoard() {
      if (phase !== 'on') return;
      board = !board;
      onChange();
    },
    toggleCamera() {
      if (phase !== 'on') return;
      const camera: WalkCamera = state.camera === 'follow' ? 'first' : 'follow';
      tell({ type: 'walkCamera', camera });
      onChange();
    },
    decide(result) {
      const batch = snapshot && card?.check?.decides?.(snapshot);
      if (!batch) return;
      dispatch({ type: 'setQaResult', batchId: batch.id, result });
      onChange();
    },
    newRound() {
      round.restart();
      if (card) card.recorded = null;
      if (phase === 'on') aimAtNext();
      onChange();
    },
    readings,
    dispose() {
      stopListening();
    },
  };
  return game;
}

/** How many checks a whole round has. */
export const ROUND_LENGTH = CHECKS.length;

// What the inspector's card says of a machine that no check of the round is made at (phase 33, D41): a sentence or two on
// what it does, from src/data/walkMachines.json, with a few of the readings its stage's panel shows. A machine explained
// at length in the panel (machineNotes.json) points to that note, checked or not.
import { STAGE_IDS, type Snapshot, type StageId, type StageInfo, type Status } from '../../contracts';
import { tr } from '../../i18n';
import machinesJson from '../../data/walkMachines.json';
import { MACHINE_NOTES, type MachineNote } from '../machineNotes';
import { formatValue } from '../format';
import { PANEL_STATE_ROWS } from '../panelRows';

export interface MachineFact {
  label: string;
  value: string;
  /** A state's lamp, as in the panel; null for a plain number. */
  status: Status | null;
}

export interface MachineText {
  id: string;
  /** What it does; '' for a machine of the round, whose check says it. */
  text: string;
  /** The readings to show: a value or a state row of its own stage by key, or another stage's as "6:nextCleanS". */
  show: readonly string[];
  /** The note in the panel that explains it, or null. */
  note: MachineNote | null;
}

/** Checks src/data/walkMachines.json: each machine once, with a text and its readings or at least a note that exists. */
export function parseWalkMachines(json: unknown): ReadonlyMap<string, MachineText> {
  const list = (json as { machines?: unknown })?.machines;
  if (!Array.isArray(list)) throw new Error('walkMachines.json needs a "machines" list');
  const machines = new Map<string, MachineText>();
  list.forEach((raw, i) => {
    const { id, text = '', show = [], note } = raw as { id?: string; text?: string; show?: string[]; note?: string };
    const where = `walkMachines.json machine ${i + 1}`;
    if (!id?.trim()) throw new Error(`${where}: needs an id`);
    if (machines.has(id)) throw new Error(`${where}: "${id}" appears twice`);
    const found = note === undefined ? null : MACHINE_NOTES.find((one) => one.id === note);
    if (found === undefined) throw new Error(`${where}: there is no note "${note}"`);
    if (!text.trim() && !found) throw new Error(`${where}: "${id}" needs a text or a note`);
    machines.set(id, { id, text, show, note: found });
  });
  return machines;
}

export const WALK_MACHINES: ReadonlyMap<string, MachineText> = parseWalkMachines(machinesJson);

/** The reading a key names, as the panel writes it, or null for a key no stage has. */
export function factOf(key: string, stage: StageId, stages: readonly StageInfo[], snapshot: Snapshot): MachineFact | null {
  const [, other, name] = /^(?:(\d+):)?(.+)$/.exec(key) ?? [];
  const from = other === undefined ? stage : STAGE_IDS.find((id) => id === Number(other));
  if (from === undefined || name === undefined) return null;
  const info = stages.find((one) => one.id === from)?.values.find((one) => one.key === name);
  if (info) return { label: tr(info.label), value: formatValue(snapshot.stages[from]?.values[name], info), status: null };
  const row = PANEL_STATE_ROWS[from]?.find((one) => one.key === name);
  if (!row) return null;
  const { text, status } = row.read(snapshot);
  return { label: tr(row.label), value: text, status };
}

/** A machine's readings now, in the order its text names them. */
export const factsOf = (id: string, stage: StageId, stages: readonly StageInfo[], snapshot: Snapshot): MachineFact[] =>
  (WALK_MACHINES.get(id)?.show ?? []).map((key) => factOf(key, stage, stages, snapshot)).filter((fact) => fact !== null);

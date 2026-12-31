// The live texts of the screen in Khmer (phase 34, D42): the panel's rows, the process flows, the machine notes' readings,
// the KPIs, the 3D labels and the QA walk's checks, read as the plant runs through its shifts, its cleans and every fault
// scenario. No text may lack its Khmer, and no English may be left in one. The browser test (e2e/khmer.spec.ts) reads the
// rest of the screen.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { dayToS, hToS, SCM_STAGE_IDS, STAGE_IDS, YOGURT_STAGE_IDS, type Snapshot } from '../../src/contracts';
import { parseStages } from '../../src/contracts/stages';
import stagesJson from '../../src/data/stages.json';
import { tr, watchMissing } from '../../src/i18n';
import { createEquipmentHost } from '../../src/scene/equipmentHost';
import { createSim } from '../../src/sim';
import { batchDueText, BATCH_STATUS_TEXT, investigationText } from '../../src/ui/batchList';
import { fillerOeeText, formatKpi, formatScmKpi, formatSimTime, formatValue, formatYogurtKpi, KPI_IDS, KPI_SUB_IDS, kpiSubText, SCM_KPI_IDS, SCM_KPI_SUB_IDS, scmKpiSubText, YOGURT_KPI_IDS, YOGURT_KPI_SUB_IDS, yogurtKpiSubText } from '../../src/ui/format';
import { DERIVED_ROWS } from '../../src/ui/liquidRows';
import { MACHINE_NOTES, noteFacts } from '../../src/ui/machineNotes';
import { PANEL_STATE_ROWS } from '../../src/ui/panelRows';
import { processFlow } from '../../src/ui/processFlow';
import { runTimes } from '../../src/ui/scenarioLog';
import { SCENARIO_MENU } from '../../src/ui/scenarioMenu';
import { CHECKS } from '../../src/ui/walk/checks';
import { factsOf, WALK_MACHINES } from '../../src/ui/walk/machines';
import { copyConfig } from '../helpers/plantConfig';
import { stubTheme } from '../scene/browserStubs';
import { englishIn, inKhmer, showEnglish, showKhmer, touches } from './khmer';

stubTheme();
const stages = parseStages(stagesJson);
const host = createEquipmentHost(new THREE.Scene(), undefined, { heroModels: false });
const missing = new Set<string>();

beforeAll(async () => {
  watchMissing((text) => missing.add(text));
  await showKhmer();
});
afterAll(async () => {
  watchMissing(null);
  host.dispose();
  vi.unstubAllGlobals();
  await showEnglish();
});

/** Every live text of the screen now, each under the part that shows it. */
function readouts(snapshot: Snapshot): [part: string, text: string][] {
  const out: [string, string][] = [];
  const add = (part: string, ...texts: readonly string[]): void => texts.forEach((text) => out.push([part, text]));
  for (const id of STAGE_IDS) {
    const info = stages.find((stage) => stage.id === id);
    const values = snapshot.stages[id].values;
    for (const value of info?.values ?? []) add(`stage ${id}`, tr(value.label), formatValue(values[value.key], value));
    for (const row of PANEL_STATE_ROWS[id] ?? []) add(`stage ${id} ${row.key}`, tr(row.label), row.read(snapshot).text);
    for (const row of DERIVED_ROWS[id] ?? []) add(`stage ${id} ${row.key}`, tr(row.label), row.read(values, snapshot.liquid));
  }
  for (const id of [...YOGURT_STAGE_IDS, ...SCM_STAGE_IDS]) for (const step of processFlow(id, snapshot)?.steps ?? []) add(`flow ${id} ${step.id}`, tr(step.name), step.text);
  for (const note of MACHINE_NOTES) for (const [label, fact] of Object.entries(noteFacts(note.id, snapshot) ?? {})) add(`note ${note.id}`, tr(label), fact.text);
  for (const item of host.equipment) add(`label ${item.id}`, tr(item.label), item.labelText(snapshot));
  for (const check of CHECKS) for (const reading of check.read(snapshot)) add(`check ${check.id}`, tr(check.title), reading.label, reading.value, reading.limit);
  for (const id of WALK_MACHINES.keys()) for (const stage of STAGE_IDS.filter((one) => host.equipment.some((item) => item.id === id && item.stage === one))) for (const fact of factsOf(id, stage, stages, snapshot)) add(`machine ${id}`, fact.label, fact.value);
  for (const id of KPI_IDS) add(`KPI ${id}`, ...formatKpi(id, snapshot.kpis).map(({ text }) => text));
  for (const id of KPI_SUB_IDS) add(`KPI ${id}`, kpiSubText(id, snapshot.kpis));
  add('KPI oee', fillerOeeText(snapshot.packs.fillers));
  for (const id of YOGURT_KPI_IDS) add(`KPI ${id}`, ...formatYogurtKpi(id, snapshot.yogurt.kpis).map(({ text }) => text));
  for (const id of YOGURT_KPI_SUB_IDS) add(`KPI ${id}`, yogurtKpiSubText(id, snapshot.yogurt.kpis));
  for (const id of SCM_KPI_IDS) add(`KPI ${id}`, ...formatScmKpi(id, snapshot.scm).map(({ text }) => text));
  for (const id of SCM_KPI_SUB_IDS) add(`KPI ${id}`, scmKpiSubText(id, snapshot.scm));
  for (const batch of snapshot.packs.batches) add('batches', tr(BATCH_STATUS_TEXT[batch.status]), batchDueText(batch, snapshot.timeS), investigationText(batch));
  add('time', formatSimTime(snapshot.timeS), ...snapshot.scenarios.runs.map(runTimes));
  return out;
}

describe('the live texts in Khmer', () => {
  const sim = createSim(copyConfig());
  sim.dispatch({ type: 'setSpeed', speed: 10_000 });
  const opened = sim.snapshot().timeS;
  /** The first text of each part with English left in it, or with an English word that touches a Khmer one. */
  const english = new Map<string, string>();
  const parts = new Set<string>();
  let seen = 0;

  function look(snapshot: Snapshot): void {
    for (const [part, text] of readouts(snapshot)) {
      seen += 1;
      parts.add(part.split(' ')[0] ?? part);
      if ((englishIn(text).length > 0 || touches(text)) && !english.has(part)) english.set(part, text);
    }
  }

  it('has its Khmer loaded', () => {
    expect(inKhmer()).toBe(true);
    expect(tr('Raw milk silo')).not.toBe('Raw milk silo');
  });

  it('finds Khmer for each of them, through two days with every scenario', () => {
    let hour = -1;
    for (let now = sim.snapshot(); now.timeS - opened < dayToS(2.5); now = sim.snapshot()) {
      const h = Math.floor((now.timeS - opened) / hToS(1));
      if (h > hour) {
        hour = h;
        const scenario = SCENARIO_MENU[Math.floor(h / 4)];
        if (h % 4 === 1 && scenario) sim.dispatch({ type: 'triggerScenario', id: scenario.id, variant: scenario.variant });
        if (h === 30) sim.dispatch({ type: 'setSetpoint', key: 'scmSolidsPct', value: 72 });
      }
      look(now);
      sim.step(0.05);
    }
    expect([...parts].sort()).toEqual(['KPI', 'batches', 'check', 'flow', 'label', 'machine', 'note', 'stage', 'time']);
    expect(seen).toBeGreaterThan(50_000);
    expect([...missing]).toEqual([]);
    expect(Object.fromEntries(english)).toEqual({});
  });

  it('finds it as each fault begins too, a step at a time', () => {
    for (const { id, variant } of SCENARIO_MENU) {
      const slow = createSim(copyConfig());
      slow.dispatch({ type: 'triggerScenario', id, variant });
      slow.dispatch({ type: 'setSpeed', speed: 1_000 });
      for (let i = 0; i < 40; i += 1) {
        look(slow.snapshot());
        slow.step(0.1);
      }
    }
    expect([...missing]).toEqual([]);
    expect(Object.fromEntries(english)).toEqual({});
  });
});

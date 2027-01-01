[Index](../README.md) · Agent plan · [Roadmap](../09-development-roadmap.md)

# Agent development plan

Build the simulation with seven agents. Each one owns one part of the code, and they work in parallel through the six phases and three gates of the [roadmap](../09-development-roadmap.md). A lead agent hands out tasks and merges the work. The developer approves decisions and signs off each gate.

## Phases

| Phase | Weeks | Critical path | Ends with | Detail |
|---|---|---|---|---|
| 1. Setup | 1 | lead, process | Project runs; `plant.json` settled | [Phase 1](phase-1-setup.md) |
| 2. Grey-box plant | 2–3 | scene | **G1** · grey-box plant | [Phase 2](phase-2-grey-box.md) |
| 3. Liquid line (1–6) | 4–6 | sim | Stages 1–6 live; model tests pass | [Phase 3](phase-3-liquid-line.md) |
| 4. Packs to trucks (7–10) | 7–9 | sim | **G2** · scope freeze | [Phase 4](phase-4-packs-to-trucks.md) |
| 5. Detail & scenarios | 10–11 | assets, sim | Hero models, six faults, guided tour | [Phase 5](phase-5-detail-and-scenarios.md) |
| 6. Polish & present | 12 | qa, lead | **G3** · final demo | [Phase 6](phase-6-polish-and-present.md) |
| 9. Factory board | after the term | lead, factory-* agents | The real factory's lines live from Let Report | [Phase 9](phase-9-factory-board.md) |
| 10. Factory floor in 3D | after the term | lead, factory-* agents | The three UHT trains in 3D, moving with the board | [Phase 10](phase-10-factory-floor.md) |
| 11. Control-room look | after the term | lead, ui, scene, factory-ui, factory-scene, lr-ui | One dark, modern look for the simulation and Let Report | [Phase 11](phase-11-control-room.md) |
| 12. Lifelike motion | after the term | lead, assets, scene (two lanes), qa | The palletizer robot, stretch wrapper, forklifts and trucks moving like the real ones | [Phase 12](phase-12-lifelike-motion.md) |
| 13. The CIP station in detail | after the term | process, lead, sim, ui, scene, qa | The CIP station's chemicals and strengths, its returns and change-overs, and what the cleans use | [Phase 13](phase-13-cip-station.md) |
| 14. The forklifts in detail | after the term | lead, assets, scene, qa | The forklifts as a real electric counterbalance truck: operator, tilting mast, steering wheels, datasheet lift speeds, blue spot | [Phase 14](phase-14-forklift-detail.md) |
| 15. Yogurt research, decisions & contracts | yogurt week 1 | process, lead | D25–D26, schema 10, contracts v8, stages 11–16 from a mock | [Phase 15](phase-15-yogurt-research-and-contracts.md) |
| 16. Grey-box yogurt wing | yogurt weeks 2–3 | scene, ui | **Y1** · the Line P8 wing in grey boxes, the rail grouped by line | [Phase 16](phase-16-yogurt-grey-box.md) |
| 17. Mix to buffer (11–14) | yogurt weeks 4–5 | sim | Heat treatment and divert, fermentation pH, set/stirred routing live | [Phase 17](phase-17-yogurt-liquid-line.md) |
| 18. Line P8 cup filling & checks (15) | yogurt weeks 6–7 | sim, scene | Cups filled, sealed, coded, weighed, inspected; hygiene interlocks | [Phase 18](phase-18-p8-cup-filler.md) |
| 19. Cold chain & dispatch (16) | yogurt weeks 8–9 | sim, scene | **Y2** · scope freeze: silo to reefer truck, both routes | [Phase 19](phase-19-yogurt-cold-chain.md) |
| 20. Yogurt heroes, faults & tour | yogurt weeks 10–11 | assets, sim, ui | P8 and tank heroes, five yogurt faults, the yogurt tour | [Phase 20](phase-20-yogurt-detail-and-scenarios.md) |
| 21. Yogurt polish & docs | yogurt week 12 | qa, lead | **Y3** · 60 fps with both lines, docs updated | [Phase 21](phase-21-yogurt-polish.md) |
| 22. Yogurt process flow | after Y3 | process, ui | Each yogurt stage's process flow, step by step, live, in its panel | [Phase 22](phase-22-yogurt-process-flow.md) |
| 23. Yogurt machines in motion | after Y3 | scene | The yogurt machines show what happens inside them | [Phase 23](phase-23-yogurt-machines-in-motion.md) |
| 24. Yogurt palletizer & wrapper | after Y3 | assets, scene | The wing's gantry palletizer and stretch wrapper, in detail and in motion | [Phase 24](phase-24-yogurt-palletizer-wrapper.md) |
| 25. Yogurt process hall in detail | after Y3 | scene | Stages 12–14's machines with their missing parts, and more of them moving | [Phase 25](phase-25-yogurt-process-hall-detail.md) |
| 26. Yogurt hall machines in more detail | after Y3 | scene | Every stage 12–14 machine's fittings: manways, flanges, probes, a control cabinet, the tanks' jackets and CIP header, lamps and displays | [Phase 26](phase-26-yogurt-hall-machines-detail.md) |
| 27. Yogurt homogenizer, rebuilt | after Y3 | scene | The yogurt homogenizer laid out as the UHT line's: pistons in the open gap, gauges on the top cover, a round motor, a crank that spins up and down | [Phase 27](phase-27-yogurt-homogenizer-fix.md) |
| 28. Holding cell and P8 explained | after Y3 | ui, scene | The holding cell and Line P8 explained in their panels with live readings; P8's de-nester, hood fans, magazine levels, seal display, stack light and screen | [Phase 28](phase-28-holding-cell-and-p8-explained.md) |
| 29. Yogurt mix room and dispatch in motion | after Y3 | scene | Stage 11's machines with their fittings and moving parts; stackers carrying the pallets to the rooms; reefers that arrive, open up, back in, load and leave | [Phase 29](phase-29-yogurt-mix-and-dispatch.md) |
| 30. Cup filling room and Bench P8 in detail | after Y3 | scene | Line P8's feed valve, ionizer, dosing, foil and index drive in motion; the check gates' displays; the room's cup and foil supplies, operator, sterile air unit, CIP/SIP skid, QA bench and hygiene line | [Phase 30](phase-30-cup-filling-room.md) |
| 31. The cup filling room's machines explained | after Y3 | process, ui, scene | A note for each machine of the room in stage 15's panel (what it does, how it works, what the 3D view shows) with live readings; name tags on the room's units; the check gates' platform, field, strobe and chute | [Phase 31](phase-31-cup-room-machines-explained.md) |
| 32. The condensed milk line | after Y3 | process, sim, scene, ui, qa | A third line, stages 17–22: sweetened condensed milk from its milk silo through the evaporator and the crystallizing tanks to an Elmar piston filler, an Angelus can seamer and a can store | [Phase 32](phase-32-condensed-milk-line.md) |
| 33. The QA walk | after Y3 | scene, ui, process, qa | A quality inspector whom the viewer walks through the plant, like a game: 27 checks along the three lines against their limits, a card for every machine, two cameras, and a full view | [Phase 33](phase-33-qa-walk.md) |
| 34. The app in Khmer | after Y3 | ui, process, lead, scene, factory-* agents, qa | The whole screen in Khmer as well as English, turned over by one button while the plant runs on; technical words stay in English; a glossary for a Khmer speaker to correct | [Phase 34](phase-34-khmer.md) |
| 35. Dara, the tour guide | after Y3 | scene, assets, ui, process, lead, qa | A boy who leads the three tours: he walks from machine to machine and explains it by voice, in English or in Khmer, with the words on a card; every Khmer text read again | [Phase 35](phase-35-tour-guide.md) |
| 36. Vina and the start screen | after Y3 | ui, scene, assets, process, lead, qa | The app opens with two questions, the language and the tour; Vina, a girl, leads it, or Dara; the tour fills the screen like a film | [Phase 36](phase-36-vina-and-the-start-screen.md) |
| 37. A better voice and view | after Y3 | scene, ui, assets, qa, lead | The guided tours by day, with the building round the plant, steel that shines, close-ups and soft cuts; the weakest lines of both voices recorded again, and all of them louder and clearer | [Phase 37](phase-37-better-voice-and-view.md) |

## The agents

| Agent | Role | Writes (owns) | Has the final say on |
|---|---|---|---|
| `lead` | Orchestrator and integrator: plans each week, writes task cards, merges, runs gates | `src/main.ts`, `src/contracts/`, `package.json`, `vite.config.ts`, CI, `plan/` | Scope, contracts, merge order |
| `process` | Process engineer: turns the stage research into numbers, expected results and on-screen text | `src/data/` (`plant.json`, `stages.json`, captions), `plan/06-simulation-model.md` | Every number and every process behaviour |
| `sim` | Simulation core: clock, event queue, continuous and discrete models, scenarios. Never imports three.js | `src/sim/` | How the model computes |
| `scene` | 3D view: world, equipment classes, pipes, tokens, camera, picking | `src/scene/` | How the plant looks and moves |
| `assets` | 3D assets: CC0 kits, carton/tray/pallet meshes, the four hero models | `public/models/`, `public/textures/`, `assets/` (source files, scripts, licences) | Model budgets and node names |
| `ui` | Screen: top bar, stage rail, info panel, KPI strip, charts, tour, scenario menu | `src/ui/`, `index.html`, `src/styles/` | Layout and controls |
| `qa` | Tests and performance: Vitest, browser smoke tests, fps checks, reviews every merge | `tests/`, `e2e/`, `tests/perf/` | Whether a merge is ready (can block it) |

**The developer** is the product owner. They approve each entry in the decision log, sign G1, G2 and G3, do any hand modelling in Blender the `assets` agent can't script, record the demo video and give the presentation.

## Who does what, phase by phase

Bold marks the agents on the critical path in that phase.

| Agent | 1 Setup | 2 Grey-box | 3 Liquid line | 4 Packs to trucks | 5 Detail & scenarios | 6 Polish & present |
|---|---|---|---|---|---|---|
| `lead` | **Scaffold, CI, contracts v0** | Frame loop, contracts v1, G1 | Contracts v2, weekly demos | Contracts v3 frozen, G2 cut list | Guard the freeze | **Release, report, G3** |
| `process` | **Settle R1–R4 and R7; write `plant.json`** | `stages.json`, layout review | Acceptance runs, "About this model" | Logistics checks, captions 7–10 | Scenario scripts, tour captions | Final number check, demo script |
| `sim` | Clock, event queue, RNG, mock snapshot | Static plant from set points | **Stages 1–6** | **Stages 7–10** | **Six fault scenarios** | Bug fixes only |
| `scene` | World, renderer, camera | **Zones, grey boxes, pipes, fly-to** | Liquid-line animation | Tokens, quarantine, racks, trucks | Hero swap, tour camera | Performance, polish |
| `assets` | Pipeline, kit check | Kit, tokens, hero specs | Hero block-outs | First-pass hero GLBs | **Finish hero models** | Optimise only |
| `ui` | App shell | Bar, rail, panel, KPI strip | Panels 1–6, sliders, charts | Panels 7–10, batch list | Scenario menu, tour, About panel | Polish |
| `qa` | Test harness, clock, queue and formula tests | Smoke tests, perf baseline | Formula, balance and soak tests | Conservation tests, silo-to-truck run | Scenario tests | **60 fps check, regression** |

## How the agents work together

### Contracts

The plan's architecture already keeps the sim free of 3D code and has the view and UI read one snapshot per frame. The contracts in `src/contracts/` make that boundary the only thing agents share:

```ts
// src/contracts/ (sketch of v0; fields are added phase by phase)
export interface Snapshot {
  version: number;                 // CONTRACT_VERSION
  timeS: number;                   // sim seconds since start
  speed: Speed; paused: boolean;
  stages: Record<StageId, { status: 'ok' | 'warn' | 'bad' | 'idle'; values: Record<string, number> }>;
  liquid?: LiquidSnapshot;         // phase 3
  packs?: PacksSnapshot;           // phase 4
  kpis: Kpis;
  log: LogEntry[];
}
export type Command =              // UI → sim, the only way in
  | { type: 'setSpeed'; speed: Speed }
  | { type: 'pause'; paused: boolean }
  | { type: 'nextEvent' }
  | { type: 'setSetpoint'; key: SetpointKey; value: number }
  | { type: 'triggerScenario'; id: ScenarioId }
  | { type: 'setQaResult'; batchId: number; result: 'pass' | 'fail' };
export type ViewEvent =            // UI ↔ scene, never reaches the sim
  | { type: 'selectStage'; stage: StageId }
  | { type: 'selectBatch'; batchId: number }
  | { type: 'tour'; on: boolean };
```

- `PlantConfig` types `plant.json`. `units.ts` holds the unit rule from [R8](../REVIEW.md#r8-units-in-typescript) (shown here with unit suffixes such as `timeS`).
- Versions: v0 in week 1, v1 at G1, v2 at week 6, v3 at G2. After G2, changes may only add fields.
- `sim` keeps a mock snapshot generator and `qa` keeps recorded snapshot fixtures (divert, filler down, quarantine full). That way `scene` and `ui` can build a state's visuals before the model can produce it.

### Ownership rules

1. An agent writes only in the folders it owns. If it needs a change elsewhere, it asks for it in a task for the owner.
2. Contract changes go through `lead`. Adding a field just bumps the version; renaming or removing one is only allowed before G2.
3. Only `process` changes numbers, in `plant.json` and the [default settings](../06-simulation-model.md#default-settings) table together. Each number gives a source or says "sim assumption".
4. `qa` can block a merge. No one edits an expected value in a formula test except `process`, with a source.
5. Nothing under `src/sim/` imports `three`. A lint rule enforces this in CI.

### The task loop

```mermaid
flowchart LR
  dev([Developer]) -->|goals, approvals| lead
  lead -->|task card| owner[Owning agent on its own branch]
  owner -->|PR and hand-off note| qa
  owner -.->|if numbers changed| process
  qa -->|checks pass| lead
  process -->|numbers OK| lead
  lead -->|merge, run, demo| main[("main and Pages preview")]
```

Every task card uses the same template:

```text
Task:        <one line>                 Agent: <id>   Phase: <n>   Week: <n>
Why:         <deliverable or review note it serves>
Inputs:      contracts v<n>; plant.json keys …; fixtures …
May change:  <paths inside the agent's folders>
Done when:   <tests or visible behaviour>; npm run check passes
Depends on:  <other task cards>
```

Every pull request ends with a hand-off note:

```text
Changed:     <what, in one or two lines>
Contract:    fields added or read (version)
See it:      <command, speed, stage to click>
For others:  <follow-up tasks this creates, by agent>
```

### Weekly rhythm

- **Monday:** `lead` writes the week's task cards from the phase page, one lane per agent, and posts any contract change first.
- **Tuesday to Thursday:** agents work in parallel on their own branches. `lead` merges as soon as the checks pass, in dependency order: contracts, then `sim`, then `scene` and `ui`, then tests.
- **Wednesday:** integration run. `lead` runs the merged build at every speed preset and files what breaks.
- **Friday:** demo build to the Pages preview, deliverables ticked in the [roadmap](../09-development-roadmap.md), next week's risks noted. At a gate, the developer walks through the gate checklist.

### Definition of done

- `npm run check` passes: typecheck, lint, Vitest and the asset-script tests.
- No `three` import under `src/sim/`, and units converted only in `units.ts`.
- Any new snapshot fields appear in the hand-off note.
- Any changed numbers have been reviewed by `process`.
- 60 fps still holds on the grey-box scene, then on the full scene from phase 4 on.

## Review notes by phase

Each open point in the [plan review](../REVIEW.md) is assigned to the phase that closes it.

| Note | Closed in | By |
|---|---|---|
| [R1](../REVIEW.md#r1-batch-size) batch size, [R2](../REVIEW.md#r2-missing-defaults) missing defaults, [R3](../REVIEW.md#r3-truck-payload) truck payload | Phase 1 | `process` decides, the developer approves |
| [R4](../REVIEW.md#r4-divert-rule) divert rule, [R7](../REVIEW.md#r7-homogenizer-outlet) homogenizer outlet | Phase 1 (numbers), phase 3 (model) | `process`, then `sim` |
| [R8](../REVIEW.md#r8-units-in-typescript) units, [R11](../REVIEW.md#r11-versions-and-hosting) versions and hosting | Phase 1 | `lead` |
| [R5](../REVIEW.md#r5-plant-type-mix) plant-type mix, [R6](../REVIEW.md#r6-holding-time) holding time | Phase 3 | `process` (About text), `sim` (hold from live flow) |
| [R9](../REVIEW.md#r9-quarantine-scale) quarantine scale | Phase 4 | `scene`, `ui` |
| [R10](../REVIEW.md#r10-rare-qa-failures) rare QA failures | Phase 5 | `sim` (manual trigger, filter link) |

## Running the agents

With Claude Code, each agent can be a subagent defined in `.claude/agents/<id>.md`, whose instructions are its row in the agents table above plus the ownership rules. `lead` is the main session the developer talks to. It starts each subagent with one task card on its own branch (`agent/<id>/<task>`) in its own git worktree, so lanes don't overwrite each other. GitHub milestones (one per phase) and labels (one per agent) hold the task cards, and `plan/DECISIONS.md` logs every decision the developer approves.

---

← [9. Development roadmap](../09-development-roadmap.md) · [Phase 1. Setup](phase-1-setup.md) →

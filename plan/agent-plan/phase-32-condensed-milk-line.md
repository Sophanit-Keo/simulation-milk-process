[Agent plan](README.md) · Phase 32 · [Roadmap](../09-development-roadmap.md#the-condensed-milk-line-phase-32)

# Phase 32 · The sweetened condensed milk line

The developer's request after phase 31: "I want to add Sweet condensed milk line processing, the filing used Anglus Elmar machine". The plant makes UHT milk and yogurt. This phase adds a third line, stages 17–22, from its own milk silo to its own truck ([plan 13](../13-condensed-milk-line.md)).

The decisions are [D34](../DECISIONS.md#d34-the-sweetened-condensed-milk-line)–[D38](../DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications), all Proposed. "Anglus Elmar" is read as two coupled machines: an **Elmar** rotary piston filler and an **Angelus** can seamer ([D36](../DECISIONS.md#d36-the-elmar-filler-and-the-angelus-seamer)).

- **Entry:** phase 31 is merged (PR #35).
- **Exit:** the checklist below.
- **Critical path:** `process` (the numbers), `sim`, `scene`.

## What it adds

| Stage | In the model | In the 3D hall |
|---|---|---|
| 17. Milk standardization & sugar syrup | Two silos and their tankers; milk, cream, sugar and syrup by mass balance | Both silos with level gauges, the separator, a screw conveyor, the syrup tank |
| 18. Forewarming & evaporation | Total solids after each of three effects; the sugar ratio as the check that lets the milk forward; five modes; steam and gas | The forewarmer's tubes, three calandrias with their separators and ducts, the condenser, gangways, the density meter's lamp |
| 19. Flash cooling & lactose seeding | The lactose in the water, and the crystal size the seed gives | The flash cooler and the seed doser |
| 20. Lactose crystallization | Four tanks taking turns: level, temperature, crystallized share, crystal size, time to ready | Four jacketed tanks, each with its agitator, two bars and a lamp |
| 21. Canning: the Elmar filler and the Angelus seamer | Fill weights, checkweigher, can and lid supplies, seam checks and teardowns, the daily clean | Depalletizer, can sterilizer, the filler's 14 pistons, the seamer's six heads, checkweigher, reject bin, labeller, seam bench; 3.5 cans a second at ×1 |
| 22. Trays, pallets & the can store | A batch a shift, 5 days on hold, released oldest first; trucks of 22 pallets | Tray packer, gripper palletizer, rack and stacker crane, release board, a truck at the dock |

**On the screen:**
- a third group in the stage rail;
- a panel for each stage with its live values and its process flow, step by step;
- three sliders: total solids (18), lactose seed (19) and the filler's rate (21);
- nine machine notes: what it does, how it works, what the 3D view shows;
- a histogram of fill weights (21) and the list of batches (22);
- five KPI cards, and a tour of six stops.

## Contracts (`lead`)

Contracts v13 and `plant.json` schema 15. Both only add.

- **Stages, lines, zones:** `ScmStageId` 17–22, `LineId` `'scm'`, zones `scmProcess`, `scmCanning`, `scmStore`, eight line points (`sSilo` to `sFiller`).
- **`Snapshot.scm`** (`src/contracts/scm.ts`): `milk`, `sugar`, `evaporator`, `cooling`, `tanks`, `canning`, `store`, `kpis`, `energy`.
- **Set points:** `scmSolidsPct` 72–76, `scmSeedPct` 0.01–0.10, `scmRateCansPerH` 10,500–18,000.
- **`plant.json`'s `scm` block**, typed and checked in `src/contracts/scmConfig.ts`.
- **Equipment ids:**

| Stage | Ids |
|---|---|
| 17 | `scm-milk-silo`, `scm-separator`, `scm-milk-tank`, `scm-sugar-silo`, `scm-syrup-tank` |
| 18 | `scm-forewarmer`, `scm-evaporator`, `scm-density-meter` |
| 19 | `scm-flash-cooler`, `scm-seed-doser` |
| 20 | `scm-tank-1` to `scm-tank-4` |
| 21 | `scm-depalletizer`, `scm-can-sterilizer`, `scm-can-conveyors`, `scm-filler`, `scm-seamer`, `scm-checkweigher`, `scm-reject-bin`, `scm-labeller`, `scm-seam-bench`, `scm-lid-supply`; the token `scm-cans` |
| 22 | `scm-tray-packer`, `scm-palletizer`, `scm-pallet-conveyor`, `scm-can-rack`, `scm-release-bench`, `scm-dock` |

- **Debug state** (`?debug`, `window.__scene.equipmentState(id)`):

| Ids | Keys |
|---|---|
| Whatever turns or strokes (stages 17–20) | `turning`, `turns` |
| `scm-milk-silo`, `scm-sugar-silo` | `fillFrac` |
| `scm-forewarmer`, `scm-evaporator`, `scm-density-meter` | `heating`; `boiling`, `effectsC`, `lamp`; `lamp` |
| `scm-flash-cooler`, `scm-seed-doser` | `flowing`; `strokeM` |
| `scm-tank-1` to `scm-tank-4` | `fillFrac`, `crystalFrac`, `lamp` |
| `scm-can-conveyors`, `scm-filler` | `cans` drawn, `fed`, `cansPerS`; then `full`; `running`, `filling`, `dismantled` |
| `scm-depalletizer`, `scm-seamer` | `layers`, `onTable`; `running`, `seaming`, `stackLight` |
| `scm-checkweigher`, `scm-seam-bench` | `verdict`, `pushes`, `pushing`; `lamp` |
| `scm-tray-packer`, `scm-palletizer`, `scm-pallet-conveyor` | `cansInTray`; `trays`, `rollingOut`; `rollingOut`, `waiting`, `rollingIn` |
| `scm-can-rack` | `places`, `craneZM`, `craneYM`, `craneReachM`, `craneJob`, `carrying` |
| `scm-dock` | `truck` (its phase), `tailXM`, `openFrac`, `onBoard`, `doorUpFrac` |
| `scm-cans` | the can conveyors' keys, `drawn` and `dropped` instances |

## Who does what

Built by `lead` lane by lane in one session, within the agents' ownership rules.

| Lane | Agent | Tasks | Owns |
|---|---|---|---|
| 1 | `process` | The research; D34–D38; H139–H147; plan 13; `plant.json`'s `scm` block; `stages.json` 17–22, `scmFlow.json`, the nine notes, "About this model" | `src/data/`, `plan/06`, `plan/13` |
| 1 | `lead` | Contracts v13; this card; the overview's camera | `src/contracts/`, `plan/`, `src/main.ts` |
| 2 | `sim` | `src/sim/scm/`: `formulas.ts`, `process.ts` (stages 17–20), `canning.ts` (21), `store.ts` (22), `view.ts`; the line stepped last in `core.ts` | `src/sim/` |
| 3 | `scene` | `src/scene/equipment/scmLine.ts` and `scm/`; `scmPipes.ts`; the three zones and six camera stops | `src/scene/` |
| 4 | `ui` | `src/ui/scm*.ts`; the rail's folding; the KPI cards; the tour | `src/ui/`, `src/styles/`, `index.html` |
| 5 | `qa` | `tests/sim/scm/`, `tests/scene/scm*.test.ts`, `tests/ui/scm*.test.ts`, `tests/config/scm*.test.ts`; `e2e/scm*.spec.ts`; the other lines' tests made ready for a third line; the performance baseline | `tests/`, `e2e/` |

## How it was built

- **The model** runs last in the core's step and draws from a random stream of its own, so the other two lines keep every number. All 19,488 values of the five recorded snapshots are what they were before this phase, but for the contracts' version and the new line's own entries.
- **The hall costs three draw calls.** Every still part stands in one mesh and every moving one in a second, a shared mesh of boxes and rods; the third call is the hall's shadow. The pipes are drawn with the plant's.
- **The names behind the row.** The machines are placed so that none stands before the names of the quarantine and the packaging hall ([floor plan](../13-condensed-milk-line.md#floor-plan)). The overview looks 4 m further south, from at least 114 m instead of 105.
- **The stage rail** opens as many lines as fit without scrolling: one at 1280 × 720, two at 1440 × 900, all three at 1920 × 1080. When it must fold one, it folds the group furthest from the selected stage's. Each row is 2 px shorter than before.
- **The KPI strip** shows the line's five cards while one of its stages is selected; in two rows up to 1,100 px, where five in one would cut their second lines short.
- **No trend charts,** as on the yogurt line: in production the total solids and the sugar ratio hold still, and the ratio's row names its two limits.

## Exit checklist

- [x] `npm run check` and `npm run build` pass.
- [x] Stages 17–22 run live and match H139–H147; over ten days no milk, sugar or can is lost.
- [x] The other two lines keep every number.
- [x] Every stage can be picked from the rail and in 3D, and has its panel, its process flow and its stop on the tour.
- [x] The names of all three rows read clear at 1280 × 720, 1440 × 900 and 1920 × 1080, in both themes.
- [x] The overview stays at 350 draw calls.
- [ ] The developer confirms the machine: an Elmar filler with an Angelus seamer, or names its model.
- [ ] The developer approves D34–D38.
- [ ] The developer watches stages 21 and 22 at ×1.

## Status

Built on 23 December 2026 in one session, after phase 31.

- **Checked:** the typecheck, the lint, the 114 asset tests and the build pass, and all 2,295 unit tests in 95 files (1,942 in 84 before this phase). The overview draws 350 calls, its budget ([baseline](../../tests/perf/baseline.md#phase-32-the-condensed-milk-line)).
- **Browser tests:** 120 of 121 pass on software GL; ten are new. The one that fails is `e2e/shell.spec.ts`, "the canvas follows the screen pixel ratio when only that changes". It fails the same way without this phase, as in phases 16, 21 and 29.
- **Existing tests that changed:**
  - `e2e/helpers.ts` and five browser specs know a third line; no check was dropped.
  - A unit test may take 20 s where it had Vitest's own 5: runs of the whole plant over days take up to 6 s with a third line.
  - The truck's and the forklift's long tests in `tests/scene/warehouseMotion.test.ts` may take 60 s where they had 30. The truck's took 26.5 s before this phase, and phase 31 already saw it time out.
- **What the third line costs a frame:** the model's part, a step and a snapshot at ×1, takes about 18.6 µs where it took 14.3. It was more at first: a snapshot now reads each line's stages without merging them first, which won back over half of what the third line had added to it.
- **Not checked:** the frame rate on a real GPU; how the hall reads to a person at ×1; the crystallizing times against more than two search results ([D35](../DECISIONS.md#d35-the-condensed-milk-lines-process-defaults)).
- **Left out:** fault scenarios ([D34](../DECISIONS.md#d34-the-sweetened-condensed-milk-line)), hero models for the filler and the seamer, and a demo script for the line.

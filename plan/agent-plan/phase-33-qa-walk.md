[Agent plan](README.md) · Phase 33 · [Roadmap](../09-development-roadmap.md#the-qa-walk-phase-33)

# Phase 33 · The QA walk

The developer's request after phase 32: "Nice can u add the 3D QA character and simulator add we can control walking to inspect the products, processing and add the full view mode like playing game". Until now the viewer looked at the plant from above. This phase puts a person into it, its quality inspector, whom the viewer walks from machine to machine.

The decisions are [D39](../DECISIONS.md#d39-the-qa-inspector-and-the-walk-through-the-plant) (the inspector and the walk), [D40](../DECISIONS.md#d40-walking-the-cameras-and-the-full-view) (walking, the cameras, the keys, the full view) and [D41](../DECISIONS.md#d41-the-qa-round-and-its-limits) (the 27 checks and their limits), all Proposed.

- **Entry:** phase 32 is built.
- **Exit:** the checklist below.
- **Critical path:** `scene` (the character, what stops them, the way), `ui` (the checks and the game's screen).

## What it adds

| The request | What it became |
|---|---|
| "the 3D QA character" | An inspector 1.72 m tall in a dairy's hygiene clothing, with a tablet. They walk, run, step back, turn, look at what they inspect, write on the tablet, and hold a milk sample, a pack, a yogurt cup or a can up to the light |
| "we can control walking" | W A S D or the arrow keys, Shift to run, a drag or the mouse to look round, a thumb stick on a touch screen; machines and walls stop them. Or a click on a machine or on the floor, or G, and they find their own way |
| "to inspect the products, processing" | A round of 27 checks along the three lines, at least one at each of the 22 stages: live values against their limits, why each matters, and a verdict to write down. The other 69 machines have a card that says what they do |
| "simulator", "like playing game" | Arrows on the floor and a light beside the next machine; a small map; a prompt at whatever is in reach; a board with the whole round and what was found; two cameras. A fault from the Scenarios menu can be found on foot |
| "the full view mode" | F, or a button: the 3D view over the whole window, and the whole screen where the browser allows it, with or without the walk |

**On the screen:**
- two buttons at the top right of the 3D view, "Walk the plant" and "Full view";
- during the walk: the hall, the next check and how far it is (top left), five tools with their keys (top right), the map (bottom left; on a tablet under the next check, for the stick takes its place; on a phone only the board has it), the machine in reach (bottom middle), and the keys, which show for the first seconds and at H;
- a card for a machine: what to do, the readings with a lamp and the limit beside each, why it matters, and one button;
- the board (M): the plant's map with the 27 checks on it, the list by line, the time and the metres walked.

## Contracts (`lead`)

Contracts stay at version 13: the walk only looks, and the snapshot is as it was. `plant.json` goes to schema 16.

- **`src/contracts/walk.ts`:** `WalkLink`, two plain objects made once. `ui` writes the keys, the drags and the stick into `WalkInput`; `scene` writes where the inspector is into `WalkState`. A frame allocates nothing for it.
- **View events** (`view.ts`), for what happens once in a while: `walk`, `walkCamera`, `walkGoal`, `walkArrived`, `inspect`.
- **`Hud.frame()`** (`modules.ts`): what the screen must do every frame, before the 3D view's update.
- **`plant.json`'s `qa` block**, typed and checked in `src/contracts/qaConfig.ts`: 19 numbers that no model reads. `checkPlantConfig` refuses a limit that the plant's own settings would break.
- **`Equipment`** (`src/scene/equipment/types.ts`): `openFor(points)`, who is on foot near a door; `atEyeLevel(on)`, for what is drawn large for the overview.
- **Debug hook** (`?debug`, `window.__scene`):

| Call | What it gives |
|---|---|
| `walk()` | null while nobody walks, else `WalkState` (`xM`, `zM`, `headingRad`, `viewRad`, `speedMps`, `walkedM`, `camera`, `zone`, `machineId`, `goalId`, `goalM`, `goalBearingRad`, `auto`, `heldUp`), the step's `phase`, the `sample` in the hand, `cameraM`, and the `machines` with their places |
| `placeInspector(xM, zM, headingRad?)` | Puts the inspector down at the nearest free place |

## Who does what

Built by `lead` lane by lane in one session, within the agents' ownership rules.

| Lane | Agent | Tasks | Owns |
|---|---|---|---|
| 1 | `lead` | D39–D41; `walk.ts`, the view events, `Hud.frame()`; this card | `src/contracts/`, `src/main.ts`, `plan/` |
| 1 | `process` | H148–H151; the `qa` block; what each check asks and why; `walkMachines.json`'s 79 notes | `src/data/`, `plan/06` |
| 2 | `scene` | `src/scene/walk/`: the figure and how it moves, the map of what stands where, the way, the cameras, the building, the marks on the floor; the pipe bridges; the doors | `src/scene/` |
| 3 | `ui` | `src/ui/walk/`: the checks, the round, the card, the board, the keys and the stick; `fullView.ts`, `viewTools.ts`; `walk.css`, `full-view.css` | `src/ui/`, `src/styles/` |
| 4 | `qa` | `tests/scene/walk/`, `tests/ui/walk/`, `tests/config/qa*.test.ts`, `e2e/walk.spec.ts`; the performance baseline | `tests/`, `e2e/` |

## How it was built

- **The figure** is one skinned mesh of 7,694 triangles on 25 bones, one material and one draw call, coloured by vertex. No recorded movement and no file to load: `pose.ts` works out each frame from the metres walked, solving legs and arms to where feet and hands must be.
- **What stands in the way** is read from the meshes themselves when the walk begins: every triangle is sampled into a grid of 0.2 m cells with 16 quarter-metre slabs of height. So a pipe bridge is walked under, a kerb stepped on, and a machine that moves in a later phase needs no second table. What moves is read again twice a second. Most of that is drawn as copies of one mesh: packs, pallets, cups, cans. So are the belts, the racks' frames and the heat exchanger's plates, which never move: they say so where they are made (`src/scene/equipment/still.ts`), and are read with the walls.
- **The way** is A\* over the same grid, which prefers half a metre of room, pulled straight afterwards. Each machine offers its best place on every side (`reach.ts`), and one search finds which of them is the least walk. `tests/scene/walk/walkMode.test.ts` finds one from the milk reception to each of the 96 machines among the grey boxes; `plantCells.test.ts` beside it loads the models the browser shows and walks to all 96 in turn.
- **The camera** never stands in a machine or a wall. Beside one it comes closer, or looks from a side with more room.
- **The building** is two draw calls without shadows: walls that face inward, columns, beams, lamps, and the lanes on the floor. It is in the scene only during the walk.
- **The checks** read the same snapshot as the panels, so a card and a panel never disagree. Where the model already holds a limit, the check reads that number.
- **Loading:** the walk's two chunks load with the first walk. A note says so after a quarter of a second, Escape calls it off, and one that fails to load says that too and can be tried again.
- **Two things did not work for someone on foot:** the rapid doors stayed shut for them, and the quarantine's lamps, drawn large for the overview, hung beside them 36 cm across. The doors now open, and the lamps are 12 cm across during the walk.

## Exit checklist

- [x] `npm run check` and `npm run build` pass.
- [x] The inspector can walk from the milk reception to every one of the 96 machines, by hand and by themselves.
- [x] All 27 checks can be made in one round. A plant that runs as it should fails none of them. A fault that spoils milk, yogurt or packs fails the checks it should and no other; a filler that breaks down and trucks that come late spoil nothing, and fail none.
- [x] The whole-plant view stays at 350 draw calls, and downloads nothing of the walk before it is asked for.
- [x] Nothing on the screen covers anything else, in the walk and in the full view, from a phone of 320 × 568 to a screen of 1920 × 1080, and the page never scrolls.
- [x] Everything on the walk's screen has a button, a key and a name; its text reads at 4.5:1 in both themes.
- [x] With "reduce motion" on, the camera cuts instead of flying.
- [ ] The developer walks a round.
- [ ] The developer approves D39–D41.

## Status

Built on 24 December 2026 in one session, after phase 32.

- **Checked:** the typecheck, the lint, the 114 asset tests and the build pass, and all 2,536 unit tests in 110 files (2,295 in 95 before this phase). The overview draws 350 calls, its budget ([baseline](../../tests/perf/baseline.md#phase-33-the-qa-walk)).
- **Browser tests:** 130 of 131 pass on software GL, on the final code; ten are new. The one that fails is `e2e/shell.spec.ts`, "the canvas follows the screen pixel ratio when only that changes". It fails the same way without this phase, as in phase 32.
- **Played:** a script made all 27 checks as the plant opens, from the raw milk to the cans: 24 within their limits, none out, 3 not judged yet, as nothing had been made to judge. Another walked the whole round on foot, with G and E alone: all 27 reached, 778 m. The homogenizer's pressure loss, started on the way, was found on foot as [slide 8c](../../docs/slides.md#8c-the-qa-walk) tells it. The built app was tried too: a first load that fails, and a second that works.
- **Looked at,** in pictures: 1280 × 720 in both themes, 1440 × 900 (dark) and 1920 × 1080 (light), a tablet at 1024 × 768, and phones at 390 × 844 and 360 × 740 upright, 844 × 390 and 667 × 375 sideways.
- **Measured,** for anything covered, cut off or outside the window: the walk at 46 window sizes, with a mouse and with touch, with a scenario's banner and without, by every check's name; the full view and the normal one at 38. The browser tests measure eight sizes of the walk and five of the full view.
- **Found by looking, after the tests had passed:**
  - With the models loaded, three machines without a check (the accumulation table, the shrink tunnel and the palletizer) could not be reached, for the belts counted as something that moves. The unit tests had walked among the grey boxes only; they now load the models as well.
  - From the mixing tank the inspector walked 48 m round a row of machines, to look at the heat exchanger from behind. Now they look at it from the front, 16 m on. A round in the order of the list is about 700 m on foot; it was 800.
  - The clock's bar covered the map's button in windows up to 853 px wide, as a laptop's at 200% zoom often is, and on a phone in the full view it covered the way back. Now what lies under the bar keeps clear of it by its height, and the map hangs under the next check however long that one's name is.
  - The banners of seven of the twelve scenarios pushed their × out of the box at 1280 × 720, for the two new buttons had made them narrower; on a phone all twelve already did. The summary now takes a line of its own where it must.
  - On a phone the full view cut off both ends of the plant: the camera may now go 360 m back (290 m before).
- **Existing tests that changed:**
  - `tests/scene/yogurtLine.test.ts` allows a pipe on a bridge at 2.6 m; it allowed 0.1–2 m.
  - The two schema tests read 16. `tests/config/scmSources.test.ts` stops reading at D39, so that no key named by a later decision counts for the condensed milk line.
  - The mocks of the frame loop and the debug hook know the walk.
- **Not checked:**
  - the frame rate on a real GPU, and on a real phone;
  - the mouse look with a real mouse: the test locks the pointer, but makes the movements up;
  - the browser's own way out of the full screen (Esc held down in Chrome and Edge), which a headless browser does not have;
  - Firefox and Safari;
  - how the walk feels to a person: its speed, its turning, its camera.
- **Left out:** sound, other people in the halls, and a fault that the game hides by itself ([roadmap](../09-development-roadmap.md#the-qa-walk-phase-33)).

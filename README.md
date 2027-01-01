# UHT Milk Plant Simulation

A browser-based 3D simulation of a UHT milk plant in three.js, from standardization to ambient distribution: ten stages running live, six fault scenarios, and a guided tour. Vina, a girl in 3D, or Dara, a boy, leads the tours over the whole screen and explains every stage by voice, in English or in Khmer. Beside it, a yogurt wing (Line P8, stages 11–16) runs from its own silo to reefer trucks, with five faults of its own and a yogurt tour; and a condensed milk hall (stages 17–22) boils milk and sugar down under vacuum and cans it on an Elmar piston filler and an Angelus seamer. You can look at it all from above, or walk through it as its quality inspector, as in a game, in English or in Khmer (ភាសាខ្មែរ). The research, design and schedule are in [plan/](plan/README.md); the build is split into phases and agents in [plan/agent-plan/](plan/agent-plan/README.md).

**Live:** <https://simulation-milk-process.vercel.app>, deployed from `master`; in Khmer: <https://simulation-milk-process.vercel.app/?lang=km>. It needs a browser with WebGL 2; it is checked in Chrome and Edge.

## Use it

- **Two questions first:** the app asks for your language, Khmer or English, and then for your tour: who leads it, Vina or Dara, and which line you want to visit. **Start the tour** fills the screen with it. **Look around alone**, or Esc, goes to the plant. A link that ends in `?plant` opens the plant itself, without the questions ([D50](plan/DECISIONS.md#d50-the-start-screen), [phase 36](plan/agent-plan/phase-36-vina-and-the-start-screen.md)).
- **Pick a stage** in the list on the left, or click a machine in the 3D view: the panel on the right explains it and shows its live values. Drag to orbit, scroll to zoom, Esc for the whole plant.
- **The end of the line** (stages 8 and 10, best at ×1 or ×10): the palletizer robot picks each tray off the belt and stacks it layer by layer, the stretch wrapper winds film round each pallet, one forklift puts released pallets away into the racks and the other loads the docked truck (an electric counterbalance truck with its operator: the mast tilts back with the load, the rear wheels steer, each round its own circle and set before it moves off, a blue spot leads it, and its label says what it does; [D24](plan/DECISIONS.md#d24-the-forklifts-in-detail)), and trucks back up to the dock articulated, open their doors, fill and drive off ([D22](plan/DECISIONS.md#d22-lifelike-motion-at-the-end-of-the-line), [phase 12](plan/agent-plan/phase-12-lifelike-motion.md)).
- **The yogurt line** (stages 11–16, the second group in the stage list): mix, heat treatment at 92 °C, three fermentation tanks, the P8 buffer, Line P8 filling 21,600 cups an hour under its HEPA hood, then trays, pallets, the warm room for set yogurt, the blast chiller, the cold room and the reefer dock. The day runs plain stirred, strawberry stirred and plain set yogurt, a shift each; the stage 11 panel picks the next shift's product ([D25](plan/DECISIONS.md#d25-the-yogurt-line-line-p8)–[D30](plan/DECISIONS.md#d30-the-yogurt-lines-fault-scenarios), [plan 12](plan/12-yogurt-line.md)).
- **Process flow** (in each yogurt stage's panel): the stage's equipment step by step, what happens at each and its live reading, on a track whose dots run with the product: red where it diverts or stops, faded where this shift's product skips it ([phase 22](plan/agent-plan/phase-22-yogurt-process-flow.md)).
- **The yogurt machines in motion** (stages 11–16, best at ×1): the mixer's rotor spins, the homogenizer's pistons stroke, the heat exchanger's packs show their temperatures, each fermentation tank's sight glass shows the mix turning to yogurt, the pumps stroke, P8's coder and gates flash, and the cold room's fans stop when its cooling fails ([phase 23](plan/agent-plan/phase-23-yogurt-machines-in-motion.md)).
- **The yogurt pallet line** (stage 16, best at ×1 or ×10): a gantry palletizer lifts each tray of 24 cups off the infeed and stacks 120 on a pallet, 8 a layer; the full pallet rides to the stretch wrapper, turns 8 times while the film climbs it, and rides on to the staging row, as a fresh pallet slides on from the dispenser ([phase 24](plan/agent-plan/phase-24-yogurt-palletizer-wrapper.md)).
- **The yogurt process hall in detail** (stages 12–14, best at ×1, zoomed in): the deaerator's and the homogenizer's gauges read their vacuum and pressures, the homogenizer's flywheel turns with its pistons, the hot-water set's steam valve opens with the steam, the CCP recorder's pen writes the holding cell's outlet and turns red under 85 °C, and the valve matrix opens each tank's inlet as it fills and its outlet as it empties ([phase 25](plan/agent-plan/phase-25-yogurt-process-hall-detail.md)). Each machine carries its fittings: manways, flanges, probes and nameplates, the homogenizer's control cabinet, whose screen lights while it runs, and each fermentation tank's jacket valve, open to warm water while it ferments and to chilled water once it is ready ([phase 26](plan/agent-plan/phase-26-yogurt-hall-machines-detail.md)). The homogenizer is laid out as the UHT line's, its three pistons stroking in the open gap before its liquid end as its crank spins up with the flow ([phase 27](plan/agent-plan/phase-27-yogurt-homogenizer-fix.md)).
- **Machines explained** (in their stage's panel, under the process flow): the holding cell (stage 12), what it is for and how the line proves the mix was treated, and Line P8 (stage 15), how it fills a cup station by station, each with its live readings. In 3D Line P8's de-nester strokes with its pistons, its hood's fans turn until the cabin loses its pressure, and its stack light, screen, seal display and magazine levels show how it stands ([phase 28](plan/agent-plan/phase-28-holding-cell-and-p8-explained.md)).
- **The yogurt mix room and the dispatch in motion** (stages 11 and 16, best at ×1 or ×10): in the mix room the silo's pump turns and its outlet valve opens while mix is made, the powder station's sight strip falls as its 1,000 kg bag is dosed, and specks of powder circle down the mixer's funnel. At the cold store two stacker trucks with their riders carry each pallet from the end of the wrapper's rollers to the warm room or the blast chiller, and from the chiller to the cold room, through rapid doors that roll up for them. A reefer drives in, opens its rear doors, backs to its door with its tractor turned, fills pallet by pallet under a raised dock door and a red lamp, closes up and drives off ([phase 29](plan/agent-plan/phase-29-yogurt-mix-and-dispatch.md)).
- **The cup filling room in detail** (stage 15, best at ×1, zoomed in): on Line P8 the feed valve opens, the ionizer's jet flashes, the dosing crossheads come down as the nozzles fill, a strip of foil lids rides down under the pick, the sealing platen glows and the carrier's drive steps round, once a cycle. Round it stand a pallet of cup cartons and a cart of foil boxes that empty with each refill, an operator who walks to the magazine that calls, the sterile air unit and its duct, the CIP/SIP skid whose valves open in the clean and the SIP, and a QA bench whose seal tester shows the last test ([phase 30](plan/agent-plan/phase-30-cup-filling-room.md)).
- **Each machine of the cup filling room explained** (stage 15's panel, under Line P8's note): what the de-nester, the piston filler, the lidder and sealing heads, the checkweigher, the metal detector, the vision check, the sterile air unit, the CIP/SIP skid, the QA bench and the supplies each do, how they work and what the 3D view shows of them, with live readings. In 3D the room's units carry name tags, the checkweigher's platform dips under each row and its scale marks the last cup's weight, the metal detector's field sweeps, the camera's strobe flashes and a chute runs to the reject bin ([phase 31](plan/agent-plan/phase-31-cup-room-machines-explained.md)).
- **The condensed milk line** (stages 17–22, the third group in the stage list): milk and sugar syrup, a three-effect evaporator, flash cooling and lactose seeding, four crystallizing tanks, then the canning line, best at ×1: an Elmar filler with 14 pistons and an Angelus seamer with six heads put 12,600 cans of 397 g an hour past a checkweigher and a seam bench. Trays and pallets wait five days in the can store for their yeast and mould plates, then leave by truck. Three sliders show what goes wrong: too little sugar in the water and the evaporator holds the milk back (stage 18), too little seed and the crystals grow large enough to feel (stage 19), too fast a filler and it runs out of milk (stage 21). Nine notes explain the machines ([D34](plan/DECISIONS.md#d34-the-sweetened-condensed-milk-line)–[D38](plan/DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications), [plan 13](plan/13-condensed-milk-line.md), [phase 32](plan/agent-plan/phase-32-condensed-milk-line.md)).
- **Walk the plant** (top right of the 3D view): go in as the plant's quality inspector and walk from hall to hall, as in a game. W A S D or the arrow keys walk, Shift runs, a drag turns the view, and L lets the mouse turn it alone; a touch screen has a stick. Arrows on the floor lead to the next of 27 checks along the three lines, from the raw milk's temperature to the release of the cans. **E** inspects what is in reach: its live readings against their limits, why they matter, and a verdict to write down. **G** lets the inspector find the way by themselves, **M** opens the map and the round, V looks through their eyes, H lists the keys, Esc leaves. Every other machine has a card that says what it does. Start a scenario on the way, and the arrows lead to the check that shows it ([D39](plan/DECISIONS.md#d39-the-qa-inspector-and-the-walk-through-the-plant)–[D41](plan/DECISIONS.md#d41-the-qa-round-and-its-limits), [phase 33](plan/agent-plan/phase-33-qa-walk.md)).
- **Full view** (next to it, or F): the 3D view over the whole window, and the whole screen where the browser allows it.
- **Khmer** (ខ្មែរ, next to Light and Dark, here and on the Factory board): the whole app in Khmer, and back to English, while the plant runs on. Technical words, such as the names of the machines, stay in English inside the Khmer. The browser remembers the choice, and a link that ends in `?lang=km` opens in Khmer. The Khmer was written for this project, and nobody who works with milk in Khmer has checked it yet: the [glossary](plan/khmer-glossary.md) has its words and says how to correct one ([D42](plan/DECISIONS.md#d42-khmer-beside-the-english)–[D44](plan/DECISIONS.md#d44-khmer-letters-on-the-screen), [phase 34](plan/agent-plan/phase-34-khmer.md)).
- **Time:** pause and the speeds ×1 to ×10,000 in the top bar (Space and the keys 1–5); "Next event" jumps to the next thing that happens.
- **Scenarios** (top bar): start any of the UHT line's six faults or the yogurt line's five (a stalled fermentation, the heat treatment under temperature, a seal drift, a HEPA loss, a cold-room excursion), reset them, or read the scenario log, which tells what happened and why.
- **Report in Let Report** (on a fault's banner and in the scenario log): opens [Let Report](https://let-report.vercel.app), the QC/QA trouble-report app, in a new tab, with its new-report form filled in for that fault: category, severity, product and what happened ([D18](plan/DECISIONS.md#d18-reporting-a-fault-in-let-report)). You sign in, sign and send it there; the simulation writes nothing to Let Report itself.
- **A tour with Vina or Dara:** a girl or a boy of about ten comes to each stage, walks from machine to machine and explains it by voice, in English or in Khmer, with the words on a card. Stages 1–10 take 4 to 5 minutes, the yogurt and the condensed milk line about 3 each. **Guided tour** (top right of the 3D view) asks who and where, and starts it on the full screen; **Tour**, at the top of the stage list and on the other two lines' headers, starts at once beside the panels. The arrows ← and → go back and on, P pauses the guide (on the full screen Space does too), and a drag turns the view. Esc goes from the full screen back to the window, and once more ends the tour. The guide shows the plant by day, with the building round it, and the picture goes near to the machines they speak of ([phase 37](plan/agent-plan/phase-37-better-voice-and-view.md)). **Captions only** shows two lines of text at each stage instead. The voices are made by a computer (AI) and are no real person's: [how they were made](assets/guide/README.md), and how to change what the guides say ([D45](plan/DECISIONS.md#d45-dara-the-tour-guide)–[D47](plan/DECISIONS.md#d47-his-words-and-his-voice), [D49](plan/DECISIONS.md#d49-vina-and-two-guides-to-choose-from)–[D51](plan/DECISIONS.md#d51-a-tour-like-a-film), [phase 35](plan/agent-plan/phase-35-tour-guide.md), [phase 36](plan/agent-plan/phase-36-vina-and-the-start-screen.md)).
- **About** (next to the title): what the model is and isn't, and its sources.
- **Factory** (next to About): the factory board, `factory.html`. Sign in with a Let Report account to see the real factory live: UHT 1, 2 and 3, the lines each one feeds, and each line's status, product, lot, CIP and open troubles, as Let Report holds them. A change in Let Report shows within a second ([D19](plan/DECISIONS.md#d19-the-factory-board), [phase 9](plan/agent-plan/phase-9-factory-board.md)). Which UHT feeds a line, its filler, speed and pack size are edited in Let Report.
  - **3D** (on the board, next to Board): the same factory on a floor in 3D: each UHT plant with its aseptic tank and its lines' fillers, packs riding the running lines' belts and milk flowing in their pipes, with the board's lamps and words. Click a machine or its label to fly to it and mark its card, or "Show in 3D" on a card; Esc for the whole floor. `factory.html#3d` opens it ([D20](plan/DECISIONS.md#d20-the-factory-floor-in-3d), [phase 10](plan/agent-plan/phase-10-factory-floor.md)).

The plant opens the same way every time: day 8 at 06:00, ×10, seed 81006. URL options: `?plant` opens the plant without the two questions, `?lang=km` or `?lang=en` opens the page in that language, `?mock` runs the UI on the mock snapshot, `?debug` adds lil-gui and `window.__scene`, `?greybox` shows the grey boxes instead of the hero models.

## Run it

Needs Node 22.13 or later (22.x LTS or 24.x; see `.nvmrc`).

```sh
npm ci
npm run dev        # http://localhost:5173
npm run build      # production build in dist/ (CI sets BASE_PATH=/simulation-milk-process/ for GitHub Pages)
npm run preview    # serves dist/
```

## Test it

```sh
npm run check      # typecheck, lint, unit tests (Vitest) and asset tests: what CI runs first
npm test           # unit tests only: formulas, acceptance runs, the 60-day run, scenarios, both demo scripts
npm run test:assets  # the 3D models and textures against their specs and budgets
npm run e2e        # browser tests (Playwright, Chromium); `npx playwright install chromium` once
```

Performance (needs a build, see [tests/perf/baseline.md](tests/perf/baseline.md)):

```sh
npm run build
node tests/perf/measure.mjs                                    # draw calls, triangles and fps at every stage
node tests/perf/measure.mjs --path 60 --headed --channel chrome  # the 60 fps check: a 60 s camera path at ×1 and ×10,000
```

## Documents

| Document | What |
|---|---|
| [docs/report.md](docs/report.md) | The report, with the technical chapter |
| [docs/demo-script.md](docs/demo-script.md) | The live demo, step by step, with the numbers to expect |
| [docs/video-script.md](docs/video-script.md) | The demo video's shots and narration |
| [docs/slides.md](docs/slides.md) | The presentation, slide by slide |
| [plan/12-yogurt-line.md](plan/12-yogurt-line.md) | The yogurt line (Line P8), planned as stages 11–16 in phases 15–21, from the [P8 SOP](plan/yogurt-sop-p8.md); schedule in the [roadmap](plan/09-development-roadmap.md#the-yogurt-line-phases-1521) |
| [plan/13-condensed-milk-line.md](plan/13-condensed-milk-line.md) | The sweetened condensed milk line, stages 17–22: the real process, the machines, the hall and the sources |
| [plan/DECISIONS.md](plan/DECISIONS.md), [plan/hand-calculations.md](plan/hand-calculations.md) | Every default with its source, and every expected value the tests check |
| [plan/khmer-glossary.md](plan/khmer-glossary.md) | The words of the app in Khmer, the technical words that stay in English, and how to correct one |

## Layout

| Path | What | Owner agent |
|---|---|---|
| `src/contracts/` | Types every part shares: `PlantConfig`, `Snapshot`, `Command`, `ViewEvent`, units | `lead` |
| `src/data/plant.json` | Default settings; decisions in [plan/DECISIONS.md](plan/DECISIONS.md) | `process` |
| `src/sim/` | Simulation core: clock, event queue, models, fault scenarios. No three.js, no DOM | `sim` |
| `src/scene/` | 3D view | `scene` |
| `src/ui/`, `src/styles/`, `index.html` | Screen layout and controls | `ui` |
| `src/i18n/`, `src/i18n/km/` | The app's two languages: the translation, and the Khmer of every text beside its English | `lead`, `process` |
| `public/models/`, `public/audio/`, `assets/` | 3D assets, the tour guides' voices, and their licences | `assets` |
| `factory.html`, `src/factory/` | The factory board: contracts (`types.ts`, `view.ts`), the Let Report client, the model, the floor's layout, the page; no three.js until its 3D view (`src/factory/scene/`) opens | `lead`, `factory-client`, `factory-model`, `factory-scene`, `factory-ui` |
| `tests/`, `e2e/` | Unit and browser tests, and the perf check | `qa` |
| `docs/` | Report, demo and video scripts, slides | `lead`, `process` |

The agents' definitions (phases 9 to 12) are in `.claude/agents/`.

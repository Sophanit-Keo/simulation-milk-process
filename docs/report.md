[README](../README.md) · Report · [Demo script](demo-script.md) · [Video script](video-script.md) · [Slides](slides.md)

# UHT milk plant simulation: report

A browser-based 3D simulation of one UHT milk plant, from the raw-milk silo to the truck, built over twelve weeks in six phases ([roadmap](../plan/09-development-roadmap.md)), and since then a yogurt wing beside it, Line P8, built in phases 15–21 ([chapter 2.6](#26-the-yogurt-line-line-p8)), a sweetened condensed milk line, built in phase 32 ([chapter 2.7](#27-the-sweetened-condensed-milk-line)), and a walk through all three as the plant's quality inspector, built in phase 33 ([chapter 2.8](#28-the-qa-walk)). Since phase 34 all of it can be read in Khmer as well as in English ([chapter 2.9](#29-the-app-in-khmer)), and since phases 35 and 36 a guide, Vina or Dara, leads the tours and explains the plant by voice in both languages ([chapter 2.10](#210-vina-and-dara-the-tour-guides)). This report gathers what was built, how it works, how it was checked and what it leaves out. Its technical chapter is `process`'s ([phase 6](../plan/agent-plan/phase-6-polish-and-present.md)); `lead` assembled the rest.

## 1. Goal and scope

The simulation teaches how the stages of a UHT plant depend on each other: what the aseptic buffer tank absorbs, when the plant must divert, and how a fault travels down the line to the warehouse ([goal and scope](../plan/01-goal-and-scope.md)). It runs in a browser with no install, from one link.

It covers ten stages: standardization, preheating and deaeration, homogenization, UHT treatment, flash cooling, aseptic storage, aseptic packaging, secondary packaging and palletization, quarantine and QA, and warehousing with distribution. It is a teaching model: the numbers come from published sources or are marked as assumptions, and it does not predict the output of any real plant.

## 2. Technical chapter

### 2.1 Architecture

The app is TypeScript built with Vite, with three.js r186 for the 3D view ([tech stack](../plan/07-tech-stack-and-architecture.md)). The code has four layers, and only one-way imports between them:

| Layer | Folder | What it does | Rule |
|---|---|---|---|
| Contracts | `src/contracts/` | The types every layer shares: the plant config, commands, the per-frame snapshot, units | No three.js, no DOM; additive changes only once frozen (v1 to v6) |
| Simulation | `src/sim/` | The clock, the event queue, the liquid line (stages 1–6), fillers, packaging, quality, warehouse (7–10), the fault scenarios | No three.js, no DOM; runs headless in Node, so every rule is unit-tested |
| Scene | `src/scene/` | The 3D plant: equipment, pipes coloured by temperature, moving packs, trays and pallets, labels, camera, picking | Reads the snapshot only |
| UI | `src/ui/` | Top bar, stage rail, info panel with live values and charts, KPI strip, event log, scenario menu and log, the tours and their guide's words and voice, About | Reads the snapshot; writes only commands |

Every frame runs the same six steps ([plan 07](../plan/07-tech-stack-and-architecture.md#every-frame)): commands from the UI go to the sim; the sim advances by the frame's real time × speed in fixed steps (1 s, or 10 s above ×1,000), handling every queued event at its exact time; it builds one plain-object snapshot; the scene and the HUD read it (the HUD 4 times a second); the frame renders. A frame never counts as longer than 0.1 s, so a stalled tab doesn't make the plant jump.

All defaults live in one file, `src/data/plant.json` (schema 8), checked at start-up. Every value has a key and a source or a "sim assumption" note in the [decision log](../plan/DECISIONS.md) (D1–D17). Names carry their unit (`levelL`, `flowLph`, `tempC`), and conversions happen only in `units.ts` ([R8](../plan/REVIEW.md#r8-units-in-typescript)). Randomness comes from seeded streams (mulberry32, seed 81006), so a run repeats exactly.

### 2.2 The process model

**Liquid line (stages 1–6), continuous.** Milk moves as plug flow at the UHT plant's 16,000 L/h. Standardization takes the cream share x = (3.5 − 0.05) ÷ (40 − 0.05) = 0.0864. Preheating takes the milk from 4 °C to 80 °C (deaerated to 76 °C), and the homogenizer runs 200 + 30 bar, warming it about 1 °C per 40 bar to 81.75 °C. Direct steam injection then lifts it to 140 °C for a holding time of V ÷ Q: 17.8 L ÷ 16,000 L/h = 4 s. The sterilizing effect is computed live:

- F0 = (t ÷ 60) × 10^((T − 121.1) ÷ 10), 5.17 min at 140 °C and 4 s;
- B\* = (t ÷ 10.1) × 10^((T − 135) ÷ 10.5), 1.19 at 140 °C and 4 s;
- the divert limit, B\* = 1, is T = 135 + 10.5 log10(10.1 ÷ t): 139.22 °C at 4 s, 136.06 °C at 8 s.

Below the limit the divert valve sends milk to the reject tank for 3 min, then the plant cleans in place for 80 min and re-sterilizes for 30 min at 125 °C or more: 113 min without product ([D2](../plan/DECISIONS.md#d2-missing-defaults)). The clean walks the Dairy Processing Handbook's six steps for heated circuits (pre-rinse, lye at 75 °C, rinse, acid at 70 °C, post-rinse, cooling), and after every 10 h of production a 30 min intermediate clean runs water, lye and water at the set point; the CIP station pumps each fluid at 24,000 L/h, and the pipes of the circuit take its colour ([D16](../plan/DECISIONS.md#d16-phase-7-cleaning-programmes)). The display noise is capped at ±0.3 °C, so noise alone never diverts at 140 °C ([D4](../plan/DECISIONS.md#d4-divert-rule-and-display-noise)). The flash vessel returns the milk to 80 °C and a cooler to 20 °C.

**Steam and energy.** The boiler house raises the injector's steam: m = Q × cp × ΔT ÷ 2,200 kJ/kg, 1,652 kg/h for 16,000 L/h from 81.75 °C to 140 °C. Raising a kilogram at 150 psig from 93 °C feedwater takes 2,391 kJ, burnt at 85.7% on natural gas ([US DOE Steam Tip Sheet #15](https://www1.eere.energy.gov/manufacturing/tech_assistance/pdfs/steam15_benchmark.pdf)): 1,280 kW of gas in production, beside the homogenizer's 125 kW of electricity. While the plant cleans or re-sterilizes, the steam heats the 24,000 L/h circulation from the deaerator outlet instead, 2,723 kg/h in an intermediate clean, and the preheater's 30 s lag sets when it peaks. Regeneration gives the milk 56.6% of its heating. The panel counts the gas and electricity since opening per tonne of raw milk, the EU's dairy indicator ([Decision (EU) 2019/2031](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32019D2031), BAT 21): 92 kWh/t over a day at the defaults, under the 100–600 kWh/t given for a whole market-milk dairy. A divert costs 113 min of steam, 1,373 kg, with no product ([D17](../plan/DECISIONS.md#d17-phase-8-steam-and-energy), H115–H119). The totals integrate the lags exactly, so they agree to 1e-9 whatever the step size.

**The aseptic tank couples the two halves.** It holds 20,000 L and opens half full. The UHT plant makes 16,000 L/h and the two fillers draw 15,000, so the tank gains 1,000 L/h. Above 90% the UHT plant drops to 50% flow, and back to full flow below 60%. Below 150 L the fillers stop, and they restart above 500 L. Each step cuts at the moment a threshold is crossed, so the litres balance exactly: the tests check that milk in equals milk out plus what the tanks hold, every sim hour for 60 days.

**Packs to trucks (stages 7–10), discrete events.** Each filler is a state machine (running, starved, stopped, under repair, re-sterilizing) at 7,500 packs/h, with random breakdowns (exponential, mean 8 h of running) and repairs (2 min + exponential, mean 12 min). The seal check rejects 0.2%. Packs go 12 to a tray and 84 trays to a pallet, labelled with an 18-digit SSCC with its GS1 check digit. A batch is one filler for one 8-hour shift ([D1](../plan/DECISIONS.md#d1-batch-size)): 60,000 packs, about 60 pallets. QA takes a pack every 30 min and 2 after each restart, and incubates them 7 days at 55 °C. A batch with no spoiled sample is released; one spoiled sample (0.02% per pack) blocks it, and it is destroyed a day later. Trucks come every 100 min for 22 pallets ([D3](../plan/DECISIONS.md#d3-truck-payload)), picked earliest best-before first, at 3 dock doors. OEE per filler is availability × performance × quality.

**The opening state.** A plant that started empty would release nothing for a week, so the model opens on day 8 at 06:00 with a week of history: 42 batches on hold and 634 pallets in stock, 2.0 days of cover ([D11](../plan/DECISIONS.md#d11-opening-state)).

**Fault scenarios.** Six faults start from the Scenarios menu, each through the model's own rules ([D15](../plan/DECISIONS.md#d15-phase-5-fault-scenario-defaults), scripts [H104–H110](../plan/hand-calculations.md#phase-5-scenario-scripts)):

| Scenario | What the model does | What follows |
|---|---|---|
| UHT temperature drop | The outlet falls toward 135.5 °C with a 15 s lag | Divert within 3 s; 800 L to reject; 113 min out; the fillers drain the tank and stop |
| Filler breakdown | Filler A down 60 min + 2 min re-sterilizing | The tank rises 8,500 L/h; at 90% the UHT plant throttles to 50% |
| Sterile-air filter failure | A process deviation for 2 h | Batches filled meanwhile are investigated, with a 5% spoil chance per sample |
| Failed incubation | The oldest batch on hold fails at once | Blocked; its pallets are destroyed a day later |
| Homogenizer pressure loss | Stage 1 at 50 bar for 1 h: globules 1.84 µm, creaming risk 84% | A week later the sensory check finds a cream layer and blocks the batches |
| Demand spike or late trucks | 12 extra trucks, one every 5 min; or no truck for 6 h 40 min | Stock and days of cover fall, or four trucks arrive at once and queue |

Each run claims the log entries it caused and adds why, so the scenario log reads as one story per fault. Reset puts every running fault right while what it caused runs its course.

### 2.3 Verification

Every expected value is worked by hand first, then tested. `process` writes the expected number with its formula and source in the [hand calculations](../plan/hand-calculations.md); `qa` turns it into a test; `sim` builds until it passes. A test never recomputes the expected value with the code's own formula.

| Check | What it covers | Where |
|---|---|---|
| Formulas and counts | Cream share, F0, B\*, divert limit, holding time, tank gains, batch and pallet counts, trucks, days of cover (H1–H75); OEE and the SSCC check digit | `tests/sim/formulas.test.ts` and others |
| Acceptance runs | Phase 3: normal run, divert at 139 °C, throttle to 50%, a clean covered by the buffer, mass balance, step size (H76–H96). Phase 4: pallets a day, one batch, quarantine size, OEE, trucks, SSCC, days of cover (H97–H103) | `tests/sim/acceptance*.test.ts` |
| 60-day run | Conservation every sim hour, bounded queues, 1 s and 10 s steps agree | `tests/sim/packsLongRun.test.ts` |
| Scenario scripts | Each fault's timings and KPIs (H104–H110), resets, the same seed giving the same log | `tests/sim/scenarios.test.ts` |
| Cleaning programmes | The CIP's six steps and the AIC's three: their order, times and temperatures, and the circulation speed (H111–H114) | `tests/sim/cleaning.test.ts` |
| Steam and energy | The boiler's figures, the steam, gas and electricity in production, cleaning and re-sterilizing, a divert's cost and a day's energy per tonne (H115–H119), and the totals at four step sizes | `tests/sim/energy.test.ts` |
| Demo script | The live demo's sequence replayed, every number the presenter quotes | `tests/sim/demoScript.test.ts` |
| The yogurt line | Its formulas and runs (H122–H133), the 7-day run's cup conservation, its five faults (H134–H138), the yogurt demo replayed, and the UHT line's fingerprint unchanged | `tests/sim/yogurt/*.test.ts`, `tests/sim/yogurtDemoScript.test.ts` |
| The condensed milk line | Its formulas (H139–H146), its first day event by event (H147), a ten-day run's conservation of milk, sugar and cans, and the other two lines' recorded numbers unchanged | `tests/sim/scm/*.test.ts`, `tests/fixtures/fixtures.test.ts` |
| The QA walk | The 27 checks against the live model: none fails over a day of a plant that runs as it should, each fault that spoils milk, yogurt or packs fails the checks it should and no other; the limits (H150–H151); a way on foot to each of the 96 machines, among the grey boxes and among the loaded models; the inspector's feet, hands and cameras (H148–H149) | `tests/ui/walk/*.test.ts`, `tests/scene/walk/*.test.ts`, `tests/config/qa*.test.ts` |
| The tour guide | The guides' 50 places and 18 close-ups against the 3D machines and a day of traffic: the floor and the way free, guide and machine in the picture; the feet, hands, face and camera of both; every sentence with its recording by each guide in both languages, and the voice when the sound comes late, stops or fails | `tests/scene/guide/*.test.ts`, `tests/ui/guide/*.test.ts` |
| Assets | Every model's size, nodes, budget, licence, and the committed files byte for byte | `assets/scripts/*.test.mjs` |
| Browser | The app in Chromium: stages and camera, controls, KPIs, the liquid line and divert, the cleaning steps, the steam and energy, silo to truck, scenarios, the start screen's two questions, the tours with Vina, with Dara and with captions, in the window and on the full screen, About, the QA walk with keys, mouse and touch, the full view, loading and error states, no console errors | `e2e/*.spec.ts` |

At the defaults the 60-day run gives 349.8 pallets a day (hand calculation: about 350), OEE 91.0% (90.91%), 8.5% of production time throttled (about 9%), 2,421–2,626 pallets in quarantine (the review's range), 14.38 trucks a day, every one loaded on arrival, and stock growing by about 30 pallets a day ([phase 4 acceptance](../plan/hand-calculations.md#phase-4-acceptance-runs)).

The final number check (phase 6) compared what the screen shows with the review's "Checked and correct" table ([REVIEW](../plan/REVIEW.md#checked-and-correct)):

| Claim | On screen at the opening | |
|---|---|---|
| Cream share ≈ 0.086 | Stage 1: cream in product 8.6% | ✓ |
| F0 ≈ 5.2 min at 140 °C for 4 s | F0 5.17 min (the reading moves 4.83–5.55 with the ±0.3 °C noise) | ✓ |
| B\* ≈ 1.19 | B\* 1.19 (1.11–1.27) | ✓ |
| Divert below about 139.2 °C | Stage 4: divert limit 139.22 °C; the temperature drop diverts at 139.1 °C | ✓ |
| One batch = 60,000 packs | 7,500 packs/h per filler; a full-rate batch closes at 60,000 packs less rejects and samples (H98) | ✓ |
| Pallet ≈ 1,000 L | 12 × 84 = 1,008 packs | ✓ |
| ×10,000 passes 7 days in about a minute | The demo's week at ×10,000: 7 days 1.5 h of sim time in about 61 s, while frames keep up | ✓ |
| Homogenizer about 82% efficient | 124.7 kW drawn for 102.2 kW hydraulic (16,000 L/h at 230 bar) | ✓ |
| Tank gains 1,000 L/h | Aseptic tank 50% → 52.5% in the first 30 min | ✓ |
| Temperatures along the line | 4 → 80 → 76 → 81.75 → 140 → 80 → 20 °C | ✓ |

### 2.4 Performance

The budget is 60 fps on a mid-range laptop with one shadow-casting light. At G3 the plant drew 222 draw calls and 244,266 triangles at the overview; with the yogurt wing, its heroes and its cold chain it drew 350 draw calls and about 367,000 triangles, and with the condensed milk line and the QA walk's pipe bridges it draws 350 and about 561,000 (budget about 350 draw calls), 127 to 282 at the stage stops, and at most 262 on the walk ([perf baseline](../tests/perf/baseline.md)). Packs, trays and pallets are instanced meshes, and the 3D view moves a sample of them, not every pack. Static parts are merged into one mesh per material, and the hero models carry their ambient occlusion in their vertex colours. The gate G3 check drives a fixed camera path for 60 s at ×1 and ×10,000 and records the average and the 1% low (`node tests/perf/measure.mjs --path 60 --headed --channel chrome`). It needs the target laptop's GPU: the build machines only have software rendering, at about 4 fps.

### 2.5 3D assets

The machines are the project's own models, built in code (`assets/scripts/make-heroes.mjs`, `make-vehicles.mjs`) so they rebuild to the same bytes and pass the same checks every time: size against the layout, named moving nodes on their joints, polygon budget, and a render in the app's three.js. The four hero models (separator, homogenizer, aseptic filler, palletizer) have 2,048 to 6,252 triangles, baked ambient occlusion and meshopt-compressed geometry, 43 to 97 KB each. The conveyors are Kenney's Factory Kit (CC0). Every asset has a licence row in [LICENSES.md](../assets/LICENSES.md), and no brand appears on any of them.

### 2.6 The yogurt line (Line P8)

Phases 15–21 add a yogurt wing beside the UHT plant: stages 11–16, from its own raw-milk silo to reefer trucks, set and stirred, from the developer's P8 SOP ([plan 12](../plan/12-yogurt-line.md), [D25](../plan/DECISIONS.md#d25-the-yogurt-line-line-p8)–[D30](../plan/DECISIONS.md#d30-the-yogurt-lines-fault-scenarios)). It runs in the same step after the UHT line, queues no events and draws from a stream of its own, so the UHT line's numbers are unchanged: a fingerprint of its part of every snapshot is checked against the one before the wing existed.

- **Mix and heat (11–12):** milk standardized to 3.0% fat and fortified with skim-milk powder to 11% SNF, 6,000 L/h; homogenized at 180 bar, held at 92 °C for 5 min, which denatures most of the β-lactoglobulin for a firm gel (H122–H123). Under 85 °C at the holding cell's outlet, or held under 3 min, the CCP diverts to a reprocess tank and the wing cleans in place.
- **Fermentation (13):** three 10,000 L tanks at 43 °C; the pH falls from 6.6 to 4.55 in 4 h on a logistic curve whose clock runs at the cardinal factor of the temperature (H124–H125).
- **Buffer and P8 (14–15):** stirred yogurt is smoothed, cooled to 18 °C and dosed with fruit; set yogurt goes to the buffer warm. P8 fills 12 cups a cycle, 21,600 cups of 125 g an hour; the checkweigher, the metal detector and the vision check reject what they find; every 2 h a seal test takes 5 cups, and one that fails holds every cup since the last pass. The HEPA cabin, the SIP and the ATP swab are interlocks (H126–H129, D28).
- **Cold chain (16):** 24 cups a tray, 120 trays a pallet, one batch a pallet. Set yogurt sets in a 43 °C warm room to pH 4.60; every pallet is blast-chilled to 4 °C, holds 24 h in the cold room, is released once its seal tests have passed, and leaves on a reefer of 26 (H130–H133, D29). Seven days ship 45 reefers, every cup accounted for.

Its five faults ([D30](../plan/DECISIONS.md#d30-the-yogurt-lines-fault-scenarios), [H134–H138](../plan/hand-calculations.md#phase-20-the-yogurt-lines-fault-scenarios)):

| Scenario | What the model does | What follows |
|---|---|---|
| Slow fermentation (bacteriophage) | A tank's pH stalls at 5.2 | Flagged and held 2 h after it was due, never fed to P8, discarded 8 h after it started; the next tank feeds P8 |
| Heat treatment under temperature | The outlet heads for 82 °C for 10 min | The cool mix leaves the holding cell 336 s later under 85 °C and diverts; the wing cleans for 80 min |
| Seal temperature drift | The seal heads fall to 160 °C in 15 min | The next seal test fails; the cups since the last pass are held and pulled from the pallets |
| HEPA overpressure loss | The cabin reads +5 Pa until its 30 min repair | P8 stops at once; after the repair, an SIP and a swab: 50 min, 18,000 cups not made |
| Cold-room excursion | The cooling fails for 3 h; the air heads for 10 °C | After 2 h over 6 °C the room's pallets are held; QA destroys them, as their cores passed 8 °C |

The wing has its own hero models, Line P8 (15,288 triangles) and the fermentation tank (5,216), and its own guided tour of stages 11–16. The cup, tray and reefer-unit models of the phase-16 specs are left out: the 1,400-odd cups are instanced at 16 triangles, and the wing's reefers are boxes ([hero specs](../assets/hero-specs.md#phase-20-the-yogurt-wings-models-as-built)).

### 2.7 The sweetened condensed milk line

Phase 32 adds a third line in a hall of its own: stages 17–22, from its own milk silo to its own truck ([plan 13](../plan/13-condensed-milk-line.md), [D34](../plan/DECISIONS.md#d34-the-sweetened-condensed-milk-line)–[D38](../plan/DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications)). It shows a third way to keep milk: not sterile and sealed, nor acid and cold, but with sugar. It runs last in the step and draws from a stream of its own, so the other two lines' numbers are unchanged.

- **Milk, sugar and the evaporator (17–18):** 14,000 kg/h of standardized milk is held at 115 °C for 90 s and boiled down in three effects at 70, 65 and 60 °C, the sugar syrup joining in the second: 6,000 kg/h at 74% total solids (H139). What lets it forward is the sugar ratio, 62.5–64.5% sugar in the sugar and water together: under it microbes may grow, over it the sugar may crystallize (H140). Outside it the milk goes round again.
- **Cooling, seed and crystals (19–20):** the milk is cooled to 30 °C at once and seeded with 0.05% of fine lactose. Three quarters of its lactose settles on the seed in four stirred tanks, as crystals of 9.3 µm, too small to feel (H141–H142).
- **Canning (21):** an Elmar filler's 14 pistons and an Angelus seamer's six heads put 12,600 cans of 397 g an hour. Nothing sterilizes the milk after that, so a can from each head is cut open every 4 h and its double seam measured; a seam that overlaps under 55% stops the line and holds its cans (H143–H144).
- **The can store (22):** 24 cans a tray, 96 trays a pallet. A shift's batch waits 5 days for its yeast and mould plates, then leaves on trucks of 22 pallets (H145).

It has no fault scenarios yet, and its machines are simplified shapes sized from the makers' data sheets, not hero models.

### 2.8 The QA walk

Phase 33 lets the viewer into the plant ([D39](../plan/DECISIONS.md#d39-the-qa-inspector-and-the-walk-through-the-plant)–[D41](../plan/DECISIONS.md#d41-the-qa-round-and-its-limits)). They steer a quality inspector in 3D from hall to hall, with keys, mouse or thumb as in a game, and check milk, packs, cups, cans and settings against their limits. It reads the simulation and changes nothing in it, but for one thing the quarantine panel could do already: the inspector may pass or fail the batch that the laboratory reads next.

- **The round:** 27 checks, at least one at each of the 22 stages, in the order the milk takes. Each shows live readings with their limits, says why they matter, and gives a verdict: within limits, out of limits, or not judged yet, when a machine stands or a batch has only begun. Two limits are law (raw milk at 6 °C at most, whole milk with at least 3.5% fat); most of the others are the ones the model itself diverts, holds and throws out by.
- **Walking:** machines and walls stop the inspector, a pipe overhead does not. What stands where is read from the 3D machines themselves, so no second floor plan has to be kept. They can also find their own way, round whatever drives by.
- **The inspector** is modelled in code, as the machines are, in a dairy's hygiene clothing. Their steps are worked out from the metres walked, so the feet do not slide.
- **The full view** gives the plant the whole window or the whole screen, with or without the walk.

The walk's code loads when it is first asked for; until then the page downloads nothing of it.

### 2.9 The app in Khmer

Phase 34 puts Khmer beside the English ([D42](../plan/DECISIONS.md#d42-khmer-beside-the-english)–[D44](../plan/DECISIONS.md#d44-khmer-letters-on-the-screen)). A button turns the whole screen from one language to the other while the plant runs on, on the 3D app and on the Factory board.

- **English is the source.** Each of the 1,745 texts on the screen has its Khmer beside it in a plain file, so that somebody who reads Khmer can correct one without reading code. Tests read every English text out of the code and the data, and fail if one has no Khmer or if the two differ in a number.
- **Technical words stay in English** inside the Khmer sentences, as the developer asked after trying the first version: the machines and their parts, the steps of the process, and the words of the laboratory and the control room, 173 in all. A test holds every text to the one list of them.
- **The model stays in English.** What it writes in its logs is matched against 319 patterns and put into Khmer on the screen, so no simulation run and no recorded number changed.
- **Khmer letters stack:** vowels above, small consonants below. The lines stand further apart than in English, by as much as the letters were measured to need, and the screen shows as much as before.

The Khmer was written from the English and has not been checked by anybody who works with milk in Khmer. The [glossary](../plan/khmer-glossary.md) lists its words, the technical ones that stay in English, and those that need a second look first. In phase 35 every text was read again beside its English, and 102 were improved ([D48](../plan/DECISIONS.md#d48-the-khmer-read-again)).

### 2.10 Vina and Dara, the tour guides

Phase 35 gives the three tours a guide ([D45](../plan/DECISIONS.md#d45-dara-the-tour-guide)–[D47](../plan/DECISIONS.md#d47-his-words-and-his-voice)). Dara, a boy of about ten in a visitor's white coat, walks into each stage, shows its machines and explains them by voice, in English or in Khmer. Like the inspector he only looks: the model knows nothing of him.

- **What he says:** 98 lines in 28 short talks, with the plant's own numbers, for a listener who knows nothing of dairies. Technical words are in English in his Khmer too, so that what he says is what stands on the screen.
- **His voice** is made by a computer, and the card says so. The speech model VoxCPM2 made a voice from a description and speaks every line in it; no real person was recorded. The lines are sound files that were made once, so they sound the same in every browser. Speech recognisers wrote down each line, and those they misheard were recorded again.
- **Where he stands:** 50 places, each beside a machine he shows. The floor there is free, no truck or pallet ever crosses it, and the camera sees him from head to knee with the machine beside him. To a place nearby he walks and the camera goes with him; to one further off the picture cuts.
- **Voice, words, mouth and machine go together,** because all four follow the clock of the recording. Without sound a clock of the same length takes its place, so the tour never stops.
- **Whoever would rather read** turns to the captions of before, two lines at each stage.

His part of the program and his voice load when a tour begins; until then the page downloads nothing of them.

Phase 36 adds a second guide and a way in ([D49](../plan/DECISIONS.md#d49-vina-and-two-guides-to-choose-from)–[D51](../plan/DECISIONS.md#d51-a-tour-like-a-film)).

- **Vina,** a girl, leads the tours unless the viewer picks Dara. She says the same words at the same places, in a voice of her own that was made and checked as his was.
- **The app opens with two questions:** the language, and then the tour, that is who leads it and which line it visits. The plant is built and runs behind them. Whoever wants no tour goes to the plant with one press.
- **The tour fills the screen like a film:** the plant, the guide and the words. One Escape brings back the panels, the clock and the stage list, and the tour goes on beside them.

Phase 37 makes the tours better to look at and to listen to ([D52](../plan/DECISIONS.md#d52-the-tour-by-day-with-the-building-round-it)–[D55](../plan/DECISIONS.md#d55-a-clearer-and-more-natural-voice)).

- **The plant by day:** on a guided tour the building stands round the machines, steel mirrors the lamps and windows of a hall, and the polished floor shows the machines and the guide again. The page keeps its own theme.
- **Close-ups:** on 18 lines the picture goes near to what the guide speaks of, such as the homogenizer's pistons or the seam of a can, and comes back to them. Between two pictures the old one fades out.
- **The voices:** a program that guesses how natural speech sounds to a listener rated every line, and the weakest were recorded again. The sound files are louder and keep the high tones that make a voice clear.

Nobody who speaks Khmer has listened to their lines yet.

## 3. Limitations

The [About panel](../src/data/about.md) lists the accepted simplifications. The main ones: plug flow with no pressure drop or fouling (on the yogurt line too); temperatures that step with a short lag rather than follow heat-transfer equations; one product and pack size; cleaning as timed steps whose fluids are not part of the balance; energy counted for the injector's steam and the homogenizer only; failures at simple random rates; trucks at a fixed interval rather than random orders; scripted faults with one fixed size each. The model also mixes plant types: a direct UHT plant with the homogenizer before it, and the 50% throttle of indirect plants ([R5](../plan/REVIEW.md#r5-plant-type-mix)).

## 4. How to run and test

See the [README](../README.md#run-it). In short: `npm ci`, `npm run dev`, then `npm run check` for typecheck, lint, unit and asset tests, and `npm run e2e` for the browser tests.

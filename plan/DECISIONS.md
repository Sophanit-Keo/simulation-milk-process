[Index](README.md) · Decisions · [Review](REVIEW.md)

# Decision log

This log settles the numbers and rules that the plan left open or that the [review](REVIEW.md) questioned. Each one goes into `src/data/plant.json` and the [default settings](06-simulation-model.md#default-settings) table together. Every decision stays **Proposed** until the developer approves it by changing its Status to **Approved**. Until then the values are in use, but they can still change. `process` proposes numbers and process behaviour, and `lead` proposes contracts and tooling. The arithmetic behind each number is in [Hand calculations](hand-calculations.md).

| ID | Decision | Review note | Status |
|---|---|---|---|
| [D1](#d1-batch-size) | A batch is one filler for one 8-hour shift | [R1](REVIEW.md#r1-batch-size) | Proposed |
| [D2](#d2-missing-defaults) | The eleven missing defaults, mostly from the preview | [R2](REVIEW.md#r2-missing-defaults) | Proposed |
| [D3](#d3-truck-payload) | 22 pallets per truck, one truck every 100 min | [R3](REVIEW.md#r3-truck-payload) | Proposed |
| [D4](#d4-divert-rule-and-display-noise) | Keep 140 °C; display noise at most ±0.3 °C | [R4](REVIEW.md#r4-divert-rule) | Proposed |
| [D5](#d5-homogenizer-outlet) | Homogenizer outlet about 82 °C | [R7](REVIEW.md#r7-homogenizer-outlet) | Proposed |
| [D6](#d6-units) | Unit-suffixed names; conversions only in `units.ts` | [R8](REVIEW.md#r8-units-in-typescript) | Proposed |
| [D7](#d7-versions-and-hosting) | Pinned versions and the Pages base path | [R11](REVIEW.md#r11-versions-and-hosting) | Proposed |
| [D8](#d8-clock) | Clock: start, default speed, step sizes | — | Proposed |
| [D9](#d9-other-open-values) | Shelf life, incubation, deaerator, headspace, catch-up | — | Proposed |
| [D10](#d10-formula-tests-in-phase-1) | Formula tests active from phase 1 | — | Proposed |
| [D11](#d11-opening-state) | Open on day 8 with a week of history | — | Proposed (in use since phase 4) |
| [D12](#d12-conveyor-models) | Kenney Factory Kit for conveyors | — | Proposed |
| [D13](#d13-phase-3-liquid-line-defaults) | Silo and mixing-tank sizes and the 21 liquid-line keys of schema 4 | — | Proposed |
| [D14](#d14-phase-4-packs-to-trucks-defaults) | The 8 packs-to-trucks keys of schema 5 and the rules without a key | — | Proposed |
| [D15](#d15-phase-5-fault-scenario-defaults) | The 10 fault-scenario keys of schema 6, the scenario rules, and the heroes' AO and compression | [R10](REVIEW.md#r10-rare-qa-failures) | Proposed |
| [D16](#d16-phase-7-cleaning-programmes) | The CIP and AIC as programmes of steps: the three keys of schema 7 | — | Proposed |
| [D17](#d17-phase-8-steam-and-energy) | The boiler's steam and gas, and the energy per tonne of raw milk: the two keys of schema 8 | — | Proposed |
| [D18](#d18-reporting-a-fault-in-let-report) | What each fault is reported as in Let Report, through a prefilled link | — | Proposed |
| [D19](#d19-the-factory-board) | The factory board: the real factory's UHT plants and lines, mirrored live from Let Report | — | Proposed |
| [D20](#d20-the-factory-floor-in-3d) | The factory floor in 3D: a bay per UHT with its tank and fillers, drawn from the board's view | — | Proposed |
| [D21](#d21-the-control-room-look) | The control-room look: dark by default, light kept, one palette for the simulation and Let Report | — | Proposed |
| [D22](#d22-lifelike-motion-at-the-end-of-the-line) | Lifelike motion at the end of the line: palletizer robot, stretch wrapper, forklifts, trucks | — | Proposed |
| [D23](#d23-the-cip-stations-chemicals-and-returns) | The CIP station's chemicals, strengths, returns and use: the keys of schema 9 | — | Proposed |
| [D24](#d24-the-forklifts-in-detail) | The forklifts as a 2 t electric counterbalance truck from its datasheet | — | Proposed |
| [D25](#d25-the-yogurt-line-line-p8) | The yogurt line, Line P8: stages 11–16 in a new wing, set and stirred, the UHT line unchanged | — | Proposed |
| [D26](#d26-the-yogurt-lines-defaults) | The yogurt line's defaults: mix, heat treatment, fermentation, P8, cold chain (schema 10) | — | Proposed |
| [D27](#d27-the-yogurt-line-live-stages-1114) | The yogurt line live, stages 11–14: the product day on P8, the routing, the CCP and the wing's CIP (schema 11) | — | Proposed |
| [D28](#d28-line-p8-live-stage-15) | Line P8 live, stage 15: cycles, fill weights, the in-line checks, seal tests and holds, the interlocks and the magazines (schema 12) | — | Proposed |
| [D29](#d29-the-yogurt-cold-chain-live-stage-16) | The yogurt cold chain live, stage 16: trays, one-batch pallets, the warm room, the blast chiller, the cold-room hold and release, reefers (schema 13) | — | Proposed |
| [D30](#d30-the-yogurt-lines-fault-scenarios) | The yogurt line's five fault scenarios: a phage, the heat dip, the seal drift, the HEPA loss, the cold-room excursion (schema 14) | — | Proposed |
| [D31](#d31-the-yogurt-mix-room-and-dispatch-in-motion) | The yogurt mix room and dispatch, in motion: the mixer's parts, the stackers, the reefers | — | Proposed |
| [D32](#d32-the-cup-filling-room-and-line-p8-in-more-detail) | The cup filling room and Line P8, in more detail | — | Proposed |
| [D33](#d33-each-machine-of-the-cup-filling-room-explained) | Each machine of the cup filling room, explained in the panel and named in 3D | — | Proposed |
| [D34](#d34-the-sweetened-condensed-milk-line) | The sweetened condensed milk line: stages 17–22 in a hall of its own, the other two lines unchanged (schema 15) | — | Proposed |
| [D35](#d35-the-condensed-milk-lines-process-defaults) | The condensed milk line's process: recipe, sugar ratio, evaporator, lactose seed, crystallizing tanks | — | Proposed |
| [D36](#d36-the-elmar-filler-and-the-angelus-seamer) | "Anglus Elmar" read as an Elmar rotary piston filler coupled to an Angelus can seamer; the double seam and its checks | — | Proposed |
| [D37](#d37-trays-pallets-and-the-can-store) | Condensed milk's trays and pallets, the 5-day hold and the can store's trucks | — | Proposed |
| [D38](#d38-the-condensed-milk-lines-opening-state-and-simplifications) | How the condensed milk line opens, and what its model leaves out | — | Proposed |
| [D39](#d39-the-qa-inspector-and-the-walk-through-the-plant) | The QA inspector: a person in the plant whom the viewer steers from machine to machine; view only, loaded when asked for | — | Proposed |
| [D40](#d40-walking-the-cameras-and-the-full-view) | How they walk and what stops them, the two cameras, the keys and the thumb stick, the full view | — | Proposed |
| [D41](#d41-the-qa-round-and-its-limits) | The QA round: 27 checks along the three lines, and what each limit rests on (schema 16) | — | Proposed |
| [D42](#d42-khmer-beside-the-english) | The app in Khmer as well as English: what is translated, where the Khmer stands, and what keeps the two together | — | Proposed |
| [D43](#d43-choosing-the-language) | The language button, the language a page opens in, and what stays as it was when it changes | — | Proposed |
| [D44](#d44-khmer-letters-on-the-screen) | The Khmer font, and the room its letters need | — | Proposed |
| [D45](#d45-dara-the-tour-guide) | Dara, a boy who comes to each stage and explains it by voice; the captions stay for whoever would rather read | — | Proposed |
| [D46](#d46-his-places-and-the-camera) | Where he stands, how he and the camera get there, and what the viewer can do with it | — | Proposed |
| [D47](#d47-his-words-and-his-voice) | His words in both languages, a recorded voice made by a computer, and the card with its buttons | — | Proposed |
| [D48](#d48-the-khmer-read-again) | The Khmer read again as whole sentences, with the English beside it | — | Proposed |
| [D49](#d49-vina-and-two-guides-to-choose-from) | Vina, a girl, leads the tours; Dara stays as the second choice | — | Proposed |
| [D50](#d50-the-start-screen) | The app opens with two questions, the language and the tour; whoever wants no tour goes to the plant | — | Proposed |
| [D51](#d51-a-tour-like-a-film) | A tour from the start screen fills the screen: what is put away, what the keys do, how it ends | — | Proposed |
| [D52](#d52-the-tour-by-day-with-the-building-round-it) | A guided tour shows the plant by day in both themes, with the building round it | — | Proposed |
| [D53](#d53-steel-that-shines-and-a-polished-floor) | Steel that mirrors a hall, a polished floor, a soft dark under the machines, and what gives way on a slow computer | — | Proposed |
| [D54](#d54-close-ups-and-soft-cuts) | Close-ups while the guide talks on, soft changes between pictures, better places | — | Proposed |
| [D55](#d55-a-clearer-and-more-natural-voice) | The lines that sounded least natural recorded again, and every sound file louder and clearer | — | Proposed |

## D1. Batch size

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** [R1](REVIEW.md#r1-batch-size)
- **Decision:** a batch is one filler for one 8-hour shift: 7,500 packs/h × 8 h = 60,000 packs, about 60 pallets. QA takes 16 samples per batch (one every 30 min), plus 2 after each stop. Shifts start at 06:00, 14:00 and 22:00, so the two fillers make 6 batches a day. Each pallet carries one batch, so the last pallet of a batch is closed part-full: 59 full pallets and one of 528 packs (44 trays).
- **Why:** sampling is already per filler (1 pack per filler every 30 min), so a per-filler batch puts samples and pallets in the same unit. A fault or a failed sample on one filler then blocks only that filler's shift, about 60 pallets instead of the preview's 100–119. The GS1 pallet label shows one batch number, which is why a pallet never mixes two batches. The chance that a batch fails stays 1 − 0.9998^16 ≈ 0.32% ([R10](REVIEW.md#r10-rare-qa-failures)). With the mean filler downtime from D2 (2.8%), a batch averages about 58,300 packs: 57.8 pallet-loads of 1,008 packs, or about 58.3 pallets counting the part-full last one.
- **What it changes:** `quality.batchS` 28,800, `quality.sampleEveryS` 1,800, `quality.samplesAfterStop` 2, and `quality.firstShiftStartS` 21,600 (day 1, 06:00), the start of the shift grid the model reads instead of a constant. The Batch row in [default settings](06-simulation-model.md#default-settings). Code taken from the preview must not keep its two-filler batch or its 32 samples.
- **Phase 2 note:** per-filler batches double the batches in quarantine: up to 44 at a time (42 on hold and the 2 being filled, [H49](hand-calculations.md#counts-and-rates)), where the preview's two-filler batches made about 22. The preview's grid of one 2.0 × 3.0 m block per batch, 2.55 m apart in 4 rows, fits only 28 blocks inside the quarantine outline (x −10.9 to 7.2), so phase 4 needs a denser one, for example 4 rows of 11 blocks 1.2 m wide at a 1.6 m pitch ([G1 checklist](agent-plan/g1-checklist.md#layout-review), defect 5; [R9](REVIEW.md#r9-quarantine-scale)).

## D2. Missing defaults

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** [R2](REVIEW.md#r2-missing-defaults)
- **Decision:** the eleven settings the plan never set, starting from the preview's values. One value differs from the preview: the fault temperature (see Why).

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Raw-milk fat | 4.0% | `standardization.rawMilkFatPct` | Sim assumption (preview) |
| Filler time between failures | Random (exponential), mean 8 h, counted while the filler runs | `fillers.mtbfMeanS` = 28,800 | Sim assumption (preview) |
| Filler repair time | 2 min fixed + random (exponential), mean 12 min; 14 min on average | `fillers.repairFixedS` = 120, `fillers.repairRandomMeanS` = 720 | Sim assumption (preview) |
| Intermediate clean (AIC) interval | Every 10 h of production, 30 min each | `cleaning.aicEveryProductionS` = 36,000 | Sim assumption (preview); 30 min from the [handbook](https://dairyprocessinghandbook.tetrapak.com/chapter/long-life-milk) |
| Full CIP trigger | Only after a divert: 80 min CIP, then 30 min sterilizing at 125 °C or more; with the 3 min divert, 113 min out ([H36](hand-calculations.md#counts-and-rates)) | `cleaning.cipAfterDivert` = true, `cleaning.cipS` = 4,800, `uht.sterilizeS` = 1,800, `uht.sterilizeTempC` = 125 | Sim assumption (preview) |
| Divert before cleaning | 3 min | `uht.divertBeforeCleaningS` = 180 | Sim assumption (preview) |
| Tank thresholds | Throttle to 50% above 90% (18,000 L); full flow again below 60% (12,000 L); fillers stop below 150 L | `asepticTank.throttleAboveFrac` = 0.9, `asepticTank.resumeBelowFrac` = 0.6, `asepticTank.fillersStopBelowL` = 150 | Sim assumption (preview) |
| Fault temperature | Falls to 135.5 °C (preview: 137.6 °C) | `uht.faultTempC` = 135.5 | Sim assumption; diverts at every flow |
| Demand | Trucks only (D3); a truck that finds too little released stock waits at the dock | `warehouse.palletsPerTruck`, `warehouse.truckEveryS` | Sim assumption (preview) |
| Reject tank | 6,000 L | `uht.rejectTankL` = 6,000 | Sim assumption (preview) |
| Random seed | 81006, mulberry32 | `seed` = 81006 | Sim assumption (preview) |

- **Why:** the preview ran with these values and gave a plausible plant, so they are a tested starting point.
  - **Tank band.** With a single threshold the UHT plant would switch between 50% and 100% every few steps. With the 90%/60% band, the throttled plant (8,000 L/h in, 15,000 L/h out) takes 6,000 L ÷ 7,000 L/h ≈ 51 min to get back to full flow. The fillers restart as soon as the level is back above 150 L. The UHT plant outpaces them by 1,000 L/h, so the level only rises from there.
  - **Fault temperature.** With the hold following the flow ([R6](REVIEW.md#r6-holding-time)), the hold is 8 s while the plant is throttled, and the divert limit falls to 136.06 °C. At the preview's 137.6 °C, B\* would be 1.40 and the plant would not divert. A one-year run of the preview's rules with these values has the plant throttled for about 9% of its production time, so the scenario would fail about one time in eleven. At 135.5 °C, B\* is 0.44 at 4 s and 0.88 at 8 s, so the plant diverts at either flow. 135.5 °C is still above the EU minimum of 135 °C, which shows that temperature alone is not enough without the holding time.
  - **Full CIP only after a divert.** Real plants also run a full CIP at the end of each production run, and AIC only stretches the run between them. Leaving the scheduled CIP out keeps the line producing during a demo. It belongs in [Accepted simplifications](10-risks-and-simplifications.md#accepted-simplifications).
  - **Demand.** The plan's "random daily orders" become trucks: each truck is one order of 22 pallets. Order fill rate is the share of trucks loaded in full when they arrive. Days of cover is released stock ÷ 316.8 pallets a day (D3).
  - **Reject tank.** A 3-min divert at 16,000 L/h sends 800 L, so 6,000 L holds several diverts.
- **What it changes:** the keys in the table. New rows in [default settings](06-simulation-model.md#default-settings).

## D3. Truck payload

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** [R3](REVIEW.md#r3-truck-payload)
- **Decision:** 22 pallets per truck, one truck every 100 min: 14.4 trucks and 316.8 ≈ 317 pallets a day.
- **Why:** a pallet of 1,008 × 1 L packs weighs about 1.1 t (about 1,040 kg of milk plus cartons, film and the pallet). 22 pallets weigh about 24 t, within the roughly 24–25 t payload of a 40 t articulated truck. The 33 pallets that fit the 13.6 m floor would weigh about 36 t. A truck every 100 min keeps the preview's daily rate (33 pallets every 2.5 h is also 316.8 a day). That is below the fillers' maximum of 360 pallets a day (357 pallet-loads of 1,008 packs) and below the roughly 350 a day (347 pallet-loads) they average after breakdowns. Stock therefore grows by about 33 pallets a day ([H43](hand-calculations.md#counts-and-rates)), and the demand-spike scenario draws it down.
- **What it changes:** `warehouse.palletsPerTruck` 22, `warehouse.truckEveryS` 6,000. The Truck row in [default settings](06-simulation-model.md#default-settings). The 33-pallet floor limit is no longer used, so nothing needs adding to Accepted simplifications.

## D4. Divert rule and display noise

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** [R4](REVIEW.md#r4-divert-rule)
- **Decision:** keep the 140 °C set point. Divert when B\* < 1, computed from the live hold ([R6](REVIEW.md#r6-holding-time)). Any noise added to the holding-tube temperature is bounded at ±0.3 °C (no normal-distribution tails). It is part of the measured value, as on a real recorder: the display shows the noisy reading, and the divert check reads it too (and, from phase 3, the set point as well; see the phase 3 note).
- **Why:** 140 °C is the value in the chart, the stage panels, the preview and every text. At 4 s the divert limit is 139.22 °C, a margin of 0.78 °C. With noise capped at ±0.3 °C the lowest reading is 139.7 °C, where B\* is 1.11, so noise alone never diverts. The displayed F0 then ranges from 4.83 to 5.55 min. It dips under the 5 min target whenever the reading is below 139.85 °C, so status colours should follow B\*, not F0.
- **Alternative for the developer:** a 140.5 °C set point gives B\* ≈ 1.32, F0 ≈ 5.81 min and a 1.28 °C margin. With the same noise, F0 ranges from 5.42 to 6.22 min. The chart, stage panels and texts would then change from 140 °C to 140.5 °C.
- **What it changes:** `uht.setpointC` 140, `uht.displayNoiseC` 0.3. Stage 4's first line ([Stage 4](03-stages-1-5-liquid-line.md#4-uht-treatment)) should read "any drop below the divert limit (B\* < 1)"; that file belongs to `lead`.
- **Phase 3 note:** Stage 4 now reads "any drop below the divert limit (B\* < 1 at the holding-tube outlet)", and plans 02, 03, 06 and 10 give the whole sequence the same way: divert for 3 min, then an 80 min CIP and 30 min of sterilizing at 125 °C or more, 113 min out. The live model checks B\* < 1 for both the noisy reading and the set point, and diverts if either is below 1: the reading scatters around the set point, which is the temperature the milk really has. So any set point under the limit (139.22 °C at 4 s) diverts on the first step, whatever the noise. The panel and the KPI still show the noisy reading, so during such a divert B\* can read a little over 1 in a step whose noise lifts it; the stage 4 lamp and the sterility card stay red while the plant diverts, and the log names the set point. A set point just above the limit, such as 139.3 °C, diverts only in a step whose reading falls under it. Noise alone still never diverts at 140 °C, where the lowest reading gives B\* 1.11 ([H63](hand-calculations.md#model-checks), [H88](hand-calculations.md#phase-3-acceptance-runs)). `lead` accepted this rule in phase 3.

## D5. Homogenizer outlet

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** [R7](REVIEW.md#r7-homogenizer-outlet)
- **Decision:** every 40 bar of pressure drop adds 1 °C, so the outlet is 76 °C + (200 + 30) bar ÷ 40 bar/°C = 81.75 °C, shown as about 82 °C. The model computes it from the pressures. A change of set point or the pressure-loss scenario moves it.
- **Why:** [Stage 3](03-stages-1-5-liquid-line.md#3-homogenization) lists the temperature rise among the things to simulate, and the handbook gives 40 bar per °C. The rise also explains why the flash vessel returns the milk to about 80 °C rather than 76 °C. The plan says the second stage "adds about 30 bar", so the total is 230 bar. If 200 bar were the total, the rise would be 5 °C and the outlet 81 °C; either way it is "about 81–82 °C".
- **What it changes:** `homogenizer.stage1Bar` 200, `homogenizer.stage2Bar` 30, `homogenizer.barPerDegreeC` 40 (the outlet is not stored). [Chart values as text](02-uht-line-at-a-glance.md#chart-values-as-text) now shows 76 °C in and about 82 °C out. The chart image (`images/sim-defaults-temperatures.png`) and the wireframe's "outlet 76 °C" (`images/ui-wireframe.png`) still show 76 °C until they are redrawn. The flash vessel stays at about 80 °C, as in the sources. The model takes water removed = steam added rather than deriving it from the 1.75 °C difference.
- **Phase 2 note:** the preview's pipe route from the homogenizer to the steam injector still carries 76–78 °C. The grey-box pipes take their temperatures from the line points (`snapshot.line`) instead, so that run starts at 81.75 °C, as the layout review confirmed in the merged plant ([H69](hand-calculations.md#line-points); [G1 checklist](agent-plan/g1-checklist.md#pipes-all-zones)). The stage 3 panel shows the outlet to the nearest degree, 82 °C.

## D6. Units

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** [R8](REVIEW.md#r8-units-in-typescript)
- **Decision:** every quantity is a plain `number` whose name ends in its unit (`timeS`, `flowLph`, `tempC`, `levelL`, `tankLevelPct`). Unit conversions happen only in `src/contracts/units.ts`.
- **Why:** branded types need a cast on every literal and every value read from `plant.json`. Named units keep the JSON readable, and the hand-calculation tests catch a mix-up of L/h and L/s in the formulas.
- **What it changes:** every key in `plant.json` and every contract field.

## D7. Versions and hosting

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** [R11](REVIEW.md#r11-versions-and-hosting)
- **Decision:** `three` is pinned to `0.186.1` (r186). CI's GitHub Pages build sets the Vite base to `/simulation-milk-process/` through `BASE_PATH`; every other build (Vercel, `vite preview`, local) uses `/`, so the same code deploys to either host. TypeScript is pinned to `6.0.3`.
- **Why:** an exact version keeps the build repeatable, and the preview's r170 code must be tested against it. Pages serves the project from `/<repo-name>/`. typescript-eslint 8.71 supports TypeScript `>=4.8.4 <6.1.0`, so TypeScript stays on 6.0 until a typescript-eslint release supports 6.1.
- **What it changes:** `package.json`, `vite.config.ts` (owned by `lead`).

## D8. Clock

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** none ([How time works](06-simulation-model.md#how-time-works))
- **Decision:** the clock starts on day 1 at 06:00, the start of the first shift, at ×10. It steps 1 s at a time up to ×1,000 and 10 s at a time above that (plan 06 allows 10–60 s). Each frame runs at most 500 steps and accepts at most 0.1 s of real time.
- **Why:** shifts and batches (D1) start at 06:00. At ×10,000 a 0.1 s frame is 1,000 sim seconds, or 100 steps of 10 s; at ×1,000 it is 100 steps of 1 s. Both stay under 500. A 10 s step moves the tank by at most 44 L (16,000 L/h), which is small next to the 150 L stop level and the 90%/60% band. The 0.1 s cap stops a hidden tab from jumping hours ahead. At ×10 a pallet takes about 24 s of real time and a shift 48 min; the preview opens at ×100.
- **What it changes:** `clock.startTimeS` 21,600, `clock.defaultSpeed` 10, `clock.baseStepS` 1, `clock.fastStepS` 10, `clock.fastStepAboveSpeed` 1,000, `clock.maxStepsPerFrame` 500, `clock.maxFrameS` 0.1. See D11 for the opening state.

## D9. Other open values

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** none
- **Decision:** values the plan gave only as a range or an option.

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Shelf life | 182 days (6 months) | `product.shelfLifeDays` | 6–9 months ([GEA](https://www.gea.com/en/stories/shelf-stable-milk-conscientious-convenience/)); the low end |
| Incubation | 7 days at 55 °C | `quality.incubationTempC` = 55, `quality.incubationDays` = 7 | [Regulation 853/2004](https://www.legislation.gov.uk/eur/2004/853/annex/III/section/IX); 15 days at 30 °C is the other legal option |
| Deaerator drop | 4 °C (80 → 76 °C) | `preheating.deaeratorDropC` = 4 | 4–5 °C ([Deaerators](https://dairyprocessinghandbook.tetrapak.com/chapter/deaerators)) |
| Sterile-air headspace | 3.0 bar at most | `asepticTank.maxHeadspaceBar` = 3.0 | [Tetra Alsafe](https://www.machineryworld.com/wp-content/uploads/2020/11/pd10196_tetra_alsafe.pdf) |
| Tray catch-up speed | Up to 30% faster after a stop | `packaging.catchUpFrac` = 0.3 | [Tray Shrink 30](https://www.tetrapak.com/en-cz/solutions/packaging/downstream-equipment/film-wrappers/tetra-pak-tray-shrink-30) |

- **Why:** 7 days at 55 °C cuts the quarantine to less than half of 15 days at 30 °C: about 2,500 pallets on hold (7 days of output) instead of about 5,360 (15 days) ([H49](hand-calculations.md#counts-and-rates), [R9](REVIEW.md#r9-quarantine-scale)), and it matches the preview. 4 °C matches the 76 °C in the chart. The other values take the sources' figure as given.
- **What it changes:** the keys in the table. Shelf life and quarantine in [default settings](06-simulation-model.md#default-settings).

## D10. Formula tests in phase 1

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** none ([Phase 1](agent-plan/phase-1-setup.md))
- **Decision:** the formula functions (`src/sim/formulas.ts`: cream share, holding time, F0, B\*, divert limit, homogenizer outlet) and their hand-calculation tests are written and active in phase 1, instead of skipped until phase 3. Phase 3 adds the model-level tests, such as mass balance over a run, tank level and the divert sequence.
- **Why:** the functions are pure and cheap, and every expected value is already in [Hand calculations](hand-calculations.md). A wrong formula is cheaper to catch in week 1 than in week 6.
- **What it changes:** `src/sim/formulas.ts` (`sim`) and the formula tests (`qa`). The phase-1 page's "marked skipped until phase 3" (`lead`).

## D11. Opening state

- **Status:** Proposed (in use since phase 4: contracts v3 and `plant.json` schema 5 have the keys)
- **Date:** 2026-10-12; implemented 2026-10-26
- **Review note:** none
- **Decision:** open on day 8 at 06:00 with a week of history, as the preview does: 42 batches on hold (6 a day for 7 days; the oldest is released at 14:00 that day) and 634 pallets of released stock (two days of shipments). This needs three `plant.json` keys from `lead`: `clock.startTimeS` = 626,400, `quality.historyDays` = 7 and `warehouse.startStockPallets` = 634.
- **Why:** with a day-1 start and an empty plant, the first batch ends on day 1 at 14:00 and is released on day 8 at 14:00 at the earliest. Until then stock is zero, about 105 trucks find nothing to load, the order fill rate reads 0%, and stages 9 and 10 show nothing. That is about 63 s at ×10,000, 11 min at ×1,000 and almost 18 h at ×10.
- **What it changes:** `clock.startTimeS` and the two new keys once the contract has them. A history of about 2,450 pallets on hold (42 batches of about 58.3) also starts the quarantine view at its full size ([R9](REVIEW.md#r9-quarantine-scale)).
- **Phase 2 note:** contracts v1 did not add the three keys, so the plant still opens on day 1 at 06:00 (D8). That costs nothing yet: the static plant has no batches, stock or trucks, so the stage 9 and 10 panels show only their settings (incubation, samples, pallets per truck) and those KPIs read 0. The keys are needed by phase 4, when stages 9 and 10 go live. The grey-box racks have 384 pallet places (16 bays × 2 pallets × 4 rows × 3 levels), fewer than the 634 opening pallets, and stock grows by about 33 pallets a day after that ([H43](hand-calculations.md#counts-and-rates)). The preview drew one block per 10 pallets, 1,920 pallets in all, which holds the opening stock plus about 39 days of growth; phase 4 needs a scale like it ([G1 checklist](agent-plan/g1-checklist.md#layout-review), defect 4).
- **Phase 4 note:** in use. `lead` added the three keys with contracts v3 (`plant.json` schema 5), and `src/sim/packs/quality.ts` makes the history: each of the 42 shifts on hold, and the older shifts the 634 pallets of stock come from, draws its own breakdowns as the live fillers do, so the opening quarantine holds 2,453 pallets (58.4 a batch) rather than a round number. Batch ids count up from the oldest: the stock is batches 1–11, the batches on hold 12–53 and the two filling at the opening 54 and 55. The oldest batch on hold is released at 14:00 on day 8 ([H50](hand-calculations.md#counts-and-rates)). The shift grid stays on `quality.firstShiftStartS` (day 1, 06:00), so the opening falls on a shift change. Phase 3's acceptance runs keep the day-1 start through `phase3Config()` in the tests ([Phase 3 acceptance runs](hand-calculations.md#phase-3-acceptance-runs)). The racks show stock at 5 pallets a place, so the 384 places hold 1,920 pallets, as the preview did: the opening stock and about 43 days of growth at 30 a day ([D14](#d14-phase-4-packs-to-trucks-defaults)).

## D12. Conveyor models

- **Status:** Proposed
- **Date:** 2026-10-12
- **Review note:** none ([plan 05](05-layout-and-3d-assets.md#3d-asset-list) names the Conveyor Kit)
- **Decision:** build the conveyors, accumulation table and other stage 7–8 kit pieces from the [Kenney Factory Kit 3.0](https://kenney.nl/assets/factory-kit) (CC0). Take only the `cover-*` tunnel from the older Conveyor Kit 2.0 if the tray-shrink tunnel needs it.
- **Why:** kenney.nl no longer lists the Conveyor Kit (its page returns 404); it is still on itch.io. The Factory Kit is its successor: it holds every Conveyor Kit piece except the 12 tunnels, plus corners, T-junctions, slopes, lamps and floor markings. Both kits are CC0, and pieces from both loaded with GLTFLoader at three r186 in the phase-1 check. Details and the pieces to use are in [assets/README.md](../assets/README.md).
- **What it changes:** the Conveyors row of the [3D asset list](05-layout-and-3d-assets.md#3d-asset-list) and [assets/LICENSES.md](../assets/LICENSES.md) once phase 2 commits the pieces.
- **Phase 2 note:** twelve Factory Kit pieces and their `Textures/colormap.png` are in `public/models/kenney/`. The merged plant uses six: `conveyor-long-sides-part-end`, `conveyor-long-sides-part-middle` and `conveyor-corner` for the pack conveyors, `conveyor-bars-high` for the tray rollers, `conveyor-bars` for the pallet rollers, and one `conveyor-sides` stretched to 3.4 × 3.0 m as the accumulation table. The kit is toy scale (1.0 m wide, 0.4 m high), so each piece is scaled to the preview's routes (belt top 0.86 m, pack belts 0.85 m wide), and a grey-box conveyor stands until the pieces load. The kit has no tunnel, so the tray-shrink tunnel is a box; the Conveyor Kit's `cover-*` was not needed. The other six pieces (`conveyor-junction-t`, `conveyor-stripe-sides`, `robot-arm-a`, `scanner-high`, `warning-traffic`, `indicator-special-area`) are unused. [`assets/LICENSES.md`](../assets/LICENSES.md) lists the twelve committed pieces and where each is used.

## D13. Phase 3 liquid-line defaults

- **Status:** Proposed
- **Date:** 2026-10-18; the keys `sim` added completed 2026-10-19
- **Review note:** none ([Phase 3](agent-plan/phase-3-liquid-line.md))
- **Decision:** the stage 1 tank sizes and start levels, which `lead` added to `plant.json` with contracts v2 (schema 3), and the 21 keys `sim` added for the live stage 1–6 model (schema 4). No value needed changing.

Tank sizes and start levels (schema 3):

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Raw-milk silo | 100,000 L | `standardization.siloCapacityL` = 100,000 | Silos hold 30,000–250,000 L ([Tanks](https://dairyprocessinghandbook.tetrapak.com/chapter/tanks)); the value is a sim assumption |
| Silo start level | 60% (60,000 L) | `standardization.siloStartFrac` = 0.6 | Sim assumption |
| Mixing tank | 10,000 L | `standardization.mixTankCapacityL` = 10,000 | The top of the 250–10,000 kg batch-tank range ([Mixers](https://dairyprocessinghandbook.tetrapak.com/chapter/mixers)), litres treated as kilograms |
| Mixing-tank start level | 50% (5,000 L) | `standardization.mixTankStartFrac` = 0.5 | Sim assumption, as for the aseptic tank ([D2](#d2-missing-defaults)); the level control holds it while the UHT plant draws |

The keys `sim` added (schema 4), with the formulas in `src/sim/liquid/stageModels.ts`:

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Specific heat of milk | 3.9 kJ/(kg·K) | `product.cpKjPerKgK` = 3.9 | Sim assumption between whole milk (3.77) and skim milk (3.98–4.02) in [Engineering ToolBox](https://www.engineeringtoolbox.com/specific-heat-capacity-food-d_295.html); litres count as kilograms |
| Mixing tank while the UHT plant stops | Fills to 80% (8,000 L) | `standardization.mixTankIdleFrac` = 0.8 | Sim assumption |
| Mixing-tank level control | First-order, 10 min time constant | `standardization.mixTankLagS` = 600 | Sim assumption |
| Raw-milk tanker | 25,000 L | `standardization.tankerL` = 25,000 | Sim assumption (road milk tankers carry about 25,000–30,000 L) |
| Tanker unloading rate | 30,000 L/h | `standardization.tankerUnloadLph` = 30,000 | Sim assumption; above the 16,222.22 L/h the separator draws at full flow (H3), so the silo never runs dry |
| Tanker call level | Silo below 40% (40,000 L) | `standardization.tankerBelowFrac` = 0.4 | Sim assumption; a tanker arriving at 40,000 L cannot overfill the silo (65,000 L even with no draw) |
| Preheater and deaerator lag | First-order, 30 s time constant | `preheating.lagS` = 30 | Sim assumption |
| Air in raw milk | 6% by volume | `preheating.rawAirPct` = 6 | 5.5–7.0% after milking, 6% on average ([Deaerators](https://dairyprocessinghandbook.tetrapak.com/chapter/deaerators)) |
| Air after the deaerator | 0.5% by volume | `preheating.deaeratedAirPct` = 0.5 | Sim assumption; the handbook gives no figure after vacuum deaeration |
| Homogenizer efficiency | 82% | `homogenizer.efficiencyFrac` = 0.82 | 55.556 kW hydraulic for 68 kW drawn in the handbook example, 81.7% ([Homogenizers](https://dairyprocessinghandbook.tetrapak.com/chapter/homogenizers); [H8](hand-calculations.md#formulas)) |
| Fat globules in raw milk | 3.5 µm | `homogenizer.rawGlobuleUm` = 3.5 | "An average of 3.5 µm" ([Homogenizers](https://dairyprocessinghandbook.tetrapak.com/chapter/homogenizers)) |
| Globules after homogenizing | 0.8 µm at 200 bar | `homogenizer.globuleRefBar` = 200, `homogenizer.globuleRefUm` = 0.8 | "Below 1 µm" ([Homogenizers](https://dairyprocessinghandbook.tetrapak.com/chapter/homogenizers)); 0.8 µm is a sim assumption |
| Globule size against pressure | Size × (200 bar ÷ stage 1 pressure)^0.6, at most 3.5 µm | `homogenizer.globuleExponent` = 0.6 | Sim assumption; the size falls with pressure and levels off at high pressure, but the exponent is not checked against a source |
| Creaming risk | 0% at 1 µm or less, rising linearly to 100% at 2 µm | `homogenizer.creamingOkUm` = 1.0, `homogenizer.creamingFullUm` = 2.0 | Under 1 µm no cream layer forms, and smaller globules cream more slowly ([Homogenizers](https://dairyprocessinghandbook.tetrapak.com/chapter/homogenizers)); 2 µm is a sim assumption |
| Stage 4 amber | B\* below 1.1 | `uht.bStarWarnBelow` = 1.1 | Sim assumption, just under the 1.1101 of the lowest noisy reading at 140 °C ([H21](hand-calculations.md#formulas)) |
| Latent heat of steam | 2,200 kJ/kg | `uht.steamLatentKjPerKg` = 2,200 | Sim assumption between the steam-table values of about 2,145 kJ/kg at 140 °C and 2,308 kJ/kg at 80 °C |
| Filler restart level | Above 500 L | `asepticTank.fillersRestartAboveL` = 500 | Sim assumption |
| Headspace pressure | 2.0 bar when empty, rising with the level to 3.0 bar when full | `asepticTank.headspaceMinBar` = 2.0 | Sim assumption under the 3.0 bar maximum ([D9](#d9-other-open-values)) |
| CIP lye temperature | 75 °C | `cleaning.cipTempC` = 75 | The handbook's programme for circuits with heated surfaces "(UHT, etc.)": alkaline detergent at 0.5–2% for about 30 min at 75 °C, then acid at 70 °C ([Cleaning of dairy equipment](https://dairyprocessinghandbook.tetrapak.com/chapter/cleaning-dairy-equipment)) |

- **Why:**
  - **Silo.** At 16,000 L/h of 3.5% milk the separator draws 16,222.22 L/h of raw milk ([H3](hand-calculations.md#formulas)), about 389,000 L a day, so 60,000 L lasts 3.7 h and a full silo 6.2 h. Dairies take milk in from tankers through the day. With a 25,000 L tanker called at 40%, one arrives about every 92 min at full flow (about 16 a day) and unloads in 50 min. 100,000 L lies well inside the sources' range and gives the 3D silo a visible level change between deliveries.
  - **Mixing tank.** It sits between standardization and the UHT plant. Its inflow follows the UHT plant's draw, so at steady state its level stays where it started. While the UHT plant cleans, the separator fills it toward 80%, which leaves 2,000 L of room.
  - **Stage values at full flow.** With these keys the live model shows 1,317.33 kW of heat recovered (16,000 L/h from 4 to 80 °C), 124.66 kW drawn by the homogenizer (102.22 kW hydraulic at 230 bar ÷ 0.82), globules of 0.8 µm with no creaming risk, 1,652 L/h of steam injected and flashed off (about 10% of the flow, to lift the milk from 81.75 to 140 °C), and a 1,010 kW condenser load. The homogenizer-pressure-loss scenario raises the globules to 1.21 µm at 100 bar (risk 21%) and 1.84 µm at 50 bar (risk 84%).
  - **CIP lye.** The handbook also says to clean alkaline at the temperature the product reached, but at least 70 °C, and UHT lines are often cleaned hotter. The model shows 75 °C, the handbook's programme for heated circuits including UHT, as a timed state; it is a display value, not a cleaning model.
  - **Rules the acceptance runs assume** ([Phase 3 acceptance runs](hand-calculations.md#phase-3-acceptance-runs)): the intermediate-clean count runs during production, throttled or not, and a full CIP restarts it, since the plant is clean afterwards. An aseptic tank that opens above 90% throttles the UHT plant on the first step. Litres sent to the reject tank count in the mass balance as they arrive, whatever later empties the tank.
  - **Rules with no key** (`src/sim/liquidLine.ts`): the full CIP pumps the reject tank out, empty by the CIP's end (reject milk leaves by road); a full reject tank stops the UHT flow; a full aseptic tank takes only what the fillers draw.
- **What it changes:** the four `standardization` keys of schema 3 and the 21 keys of schema 4, all already in `plant.json`, and the matching rows in [default settings](06-simulation-model.md#default-settings).

## D14. Phase 4 packs-to-trucks defaults

- **Status:** Proposed
- **Date:** 2026-10-26
- **Review note:** none ([Phase 4](agent-plan/phase-4-packs-to-trucks.md))
- **Decision:** the keys `sim` added to `plant.json` for the live stage 7–10 model (schema 5, beside D11's three), and the rules the model follows without a key.

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Seal-check rejects | 0.2% of packs | `fillers.rejectFrac` = 0.002 | Sim assumption; gives OEE quality Q = 0.998 ([H52](hand-calculations.md#counts-and-rates)). The preview left quality out of OEE |
| Batch change on the packer | 2 min at each shift change | `packaging.batchChangeS` = 120 | Sim assumption: the packer closes the last pallet of the batch part-full ([D1](#d1-batch-size)), changes its batch code and starts a new pallet; packs queue on the conveyor meanwhile and the catch-up clears them |
| Blocked batch kept in quarantine | 1 day, then destroyed | `quality.blockedHoldS` = 86,400 | Sim assumption: long enough to see the red block in the 3D view at ×1,000 (86 s) |
| Truck loading | 20 min | `warehouse.truckLoadS` = 1,200 | Sim assumption; 22 pallets at under a minute each by forklift |
| Dock doors | 3 | `warehouse.dockDoors` = 3 | The three loading docks of the grey-box warehouse (`DOOR_X_M` in `src/scene/equipment/packs/layout.ts`; [plan 05](05-layout-and-3d-assets.md) names the loading docks); a truck that finds every door taken waits in the yard |

- **Rules with no key:**
  - **Fillers** (`src/sim/packs/filler.ts`): a breakdown is counted only while a filler runs, not while it is starved or set to 0 packs/h. A repair takes the random part (`fillers.repairRandomMeanS`), shown as *broken down*, then the fixed part (`fillers.repairFixedS`), shown as *re-sterilizing*: the filler's aseptic zone is sterilized again before it restarts. Each restart owes 2 more samples ([D1](#d1-batch-size)). A starved filler restarts when the tank is back above 500 L ([D13](#d13-phase-3-liquid-line-defaults)).
  - **OEE** per filler since the plant opened: availability = running time ÷ time open; performance = packs made ÷ (8,000 packs/h × running time); quality = good packs ÷ packs made. The KPI strip shows the mean of the two fillers, and the OEE card each filler's.
  - **Packaging** (`src/sim/packs/packaging.ts`): one tray packer and pallet per filler line. The packer is rated for the filler's 8,000 packs/h maximum and catches up at up to 30% over it (`packaging.catchUpFrac`, [D9](#d9-other-open-values)), 10,400 packs/h, until its queue is clear. A pallet holds packs of one batch only.
  - **Samples** are taken from the filler's good packs on a 30 min grid from the first shift (`quality.firstShiftStartS`), so a batch of 8 h at full rate has 16 (H29), and the packs on its pallets are 60,000 − rejects − samples (H98).
  - **Quality** (`src/sim/packs/quality.ts`): the incubation result is drawn once, when incubation ends, with the chance 1 − (1 − p)^n that one of the batch's n samples spoils ([R10](REVIEW.md#r10-rare-qa-failures)). A QA override from the batch list blocks a batch at once (even one still filling, whose later pallets then go straight into its blocked block), or releases it when its incubation ends without the draw.
  - **Warehouse** (`src/sim/packs/warehouse.ts`): trucks arrive every 100 min from the opening ([D3](#d3-truck-payload)), take the free door with the lowest number, and load only when released stock holds a full 22-pallet load, picked first-expired-first-out; trucks waiting at the doors or in the yard load in arrival order as stock is released. The order fill rate counts the trucks that found a full load on arrival; with no truck yet it reads 100%.
  - **Random numbers:** the packs model draws from its own seeded stream (the plant seed mixed with a constant, `packsSeed` in `src/sim/index.ts`), so the fillers' breakdowns and the QA draws are the same at 1 s and 10 s steps and do not change when the liquid line's noise does.
  - **3D view:** the belts, palletizer and pallet traffic show a sample of the packs, not every pack (plan 06: at ×10,000 the plant makes about 40 packs a real millisecond); a pallet sets off for the quarantine at most every 2 s of real time. The racks show stock at 5 pallets a place (D11 note), and each batch on hold is one block of up to 64 pallets with one lamp ([R9](REVIEW.md#r9-quarantine-scale)).
- **Cut list at G2:** nothing cut for phase 4. The silo-to-truck run works, so the Could items built so far stay in: the stretch wrapper (it turns and wraps each pallet that leaves the palletizer) and the boiler house. The CIP station (Could) was never built: it is not in the preview ([G1 checklist](agent-plan/g1-checklist.md)), and cleaning stays a timed state of the UHT plant; it is left for phase 5 to build or cut. The hero models are in behind `?heroes`, with the grey boxes the default until phase 5.
- **Why:** each value is a sim assumption chosen so the plant shows what the plan describes at the default speeds, and none moves a hand-calculated count: the batch change and catch-up keep every pallet of a batch on its own pallets, the rejects and samples come out of the batch's packs, and the trucks keep D3's 316.8 pallets a day. The [Phase 4 acceptance runs](hand-calculations.md#phase-4-acceptance-runs) (H97–H103) and the 60-day run check the model against them.
- **What it changes:** the five keys above and D11's three, all already in `plant.json`, and the matching rows in [default settings](06-simulation-model.md#default-settings).


## D15. Phase 5 fault-scenario defaults

- **Status:** Proposed
- **Date:** 2026-10-27
- **Review note:** [R10](REVIEW.md#r10-rare-qa-failures) ([Phase 5](agent-plan/phase-5-detail-and-scenarios.md))
- **Decision:** the keys `sim` added to `plant.json` for the six fault scenarios (schema 6, section `scenarios`), the rules they follow without a key, and, for `lead`, how the hero models were finished.

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Steam dip | The outlet falls to the fault temperature with a 15 s time constant | `scenarios.steamFaultLagS` = 15 | Sim assumption: fast enough to divert within 3 s at the 4 s hold ([H104](hand-calculations.md#phase-5-scenario-scripts)), slow enough to see the outlet fall |
| Filler breakdown (menu) | 60 min of repair, then the 2 min re-sterilizing | `scenarios.fillerRepairS` = 3,600 | Sim assumption: long enough that the tank reaches 90% and the plant throttles (H105). The random breakdowns keep D2's mean of 12 min |
| Sterile-air filter | Replaced 2 h after it fails | `scenarios.filterReplaceS` = 7,200 | Sim assumption: about the time to fit and integrity-test a new filter cartridge |
| Spoil chance after a filter failure | 5% per sample | `scenarios.filterFailurePerPack` = 0.05 | Sim assumption, 250 times the 0.02% per pack: a batch of 16 samples then fails 56% of the time, so the scenario shows both outcomes over a few tries ([R10](REVIEW.md#r10-rare-qa-failures)) |
| Homogenizer fault | Stage 1 falls to 50 bar for 1 h | `scenarios.homogenizerFaultBar` = 50, `scenarios.homogenizerRepairS` = 3,600 | Sim assumption: below the 100 bar slider minimum, so the creaming risk (84%) is beyond anything a viewer can set ([D13](#d13-phase-3-liquid-line-defaults)'s globule rule) |
| Sensory check | Fails a batch whose creaming risk is 50% or more | `scenarios.sensoryFailAbovePct` = 50 | Sim assumption: half-way along D13's 1–2 µm creaming scale |
| Demand spike | 12 extra trucks, one every 5 min | `scenarios.spikeTrucks` = 12, `scenarios.spikeEveryS` = 300 | Sim assumption: a day's 14.4 trucks (H41) in an hour, so the yard fills and the stock drops by 264 pallets, 0.8 days of cover |
| Late trucks | No truck for 24,000 s (6 h 40 min), then the 4 due arrive together | `scenarios.lateTruckDelayS` = 24,000 | Sim assumption: four regular intervals (D3), one more truck than the 3 doors take |

- **Rules with no key:**
  - **Triggers** come from the menu as `triggerScenario` (contracts v4); demand spike and late trucks are one scenario, `demandSpikeOrLateTruck`, with a variant. Filler breakdowns and failed incubations also happen at random, from D2's time between failures and the 0.02% per pack; the menu runs them on demand. A scenario that cannot start now says why in the menu and in the event log ("Scenario not started: …"), and starts nothing.
  - **Runs** (`src/sim/scenarios.ts`): each trigger opens a run that claims the plant's own log entries it caused (the divert, the CIP, the fillers' stop, the throttle, the verdicts, each truck) and adds a *why* to each; the run follows its consequences until they are over (back in production and the fillers running again; the last extra truck gone), so its log reads as one story. The 12 newest runs are kept.
  - **Reset** puts every running fault right at once: the steam supply, the filter and the homogenizer are restored, a repair ends (the 2 min re-sterilizing still follows) and the extra trucks still to come are cancelled; held-up trucks arrive now. What the faults caused runs its course: a divert still cleans and re-sterilizes, flagged batches stay under investigation until their verdict.
  - **Batches under investigation** carry the fault as a flag (`sterileAir`, `creaming`, contracts v4) and blink their lamp in quarantine until they are judged at the end of their incubation; batches started while the fault acts are flagged too.
  - **Random numbers:** the scenarios draw from the packs stream (D14), so the same seed and the same triggers at the same sim times give the same scenario log.
- **Hero models (`assets`, for `lead`):** the plan's AO bake and compression, adapted to models made in code. The AO is baked per vertex into the vertex colours (32 rays a vertex over 0.4 m, up to 85% darker, each rigid body shading only itself), not into a 1024² ORM texture, because the models have no UVs or textures; so there is no KTX2 step either. The geometry is meshopt-compressed losslessly with glTF-Transform (new pinned dev dependencies: `@gltf-transform/core`, `@gltf-transform/extensions` 4.5.1, `meshoptimizer` 1.3.0), without quantization, which would put a scale on the moving nodes. The app loads the heroes by default; `?greybox` keeps the grey boxes ([assets/hero-specs.md](../assets/hero-specs.md#phase-5-final-models)).
- **Why:** each value is a sim assumption chosen so a scenario plays out visibly within a few minutes at the default speeds, and none moves a phase 3 or 4 count when no scenario runs: the scenario keys act only while a scenario does. The [Phase 5 scenario scripts](hand-calculations.md#phase-5-scenario-scripts) (H104–H110) check them.
- **What it changes:** the ten keys above in `plant.json` (schema 6), contracts v4's additive fields (the scenario runs, log entries' `scenario` and `why`, batches' `flags` and `creamingRiskPct`), and the matching rows in [default settings](06-simulation-model.md#default-settings).

## D16. Phase 7: cleaning programmes

- **Status:** Proposed
- **Date:** 2026-10-27
- **Review note:** none (the roadmap's stretch item "animated CIP cleaning", taken as phase 7)
- **Decision:** the full CIP and the intermediate clean run as programmes of steps, each with its fluid, time and temperature, so the panel and the 3D view can show what circulates. Three keys in `plant.json` (schema 7):

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| CIP steps | Pre-rinse, warm water, 10 min, 45 °C; lye, 30 min, 75 °C; rinse, warm water, 5 min, 45 °C; acid, 20 min, 70 °C; post-rinse, cold water, 7 min, 20 °C; gradual cooling, cold water, 8 min, 20 °C | `cleaning.cipSteps` | The handbook's programme for circuits with heated surfaces, UHT plants among them ([Cleaning of dairy equipment](https://dairyprocessinghandbook.tetrapak.com/chapter/cleaning-dairy-equipment)): steps, fluids, times and the 75 °C and 70 °C. Sim assumptions: "warm" as 45 °C, "cold" as 20 °C, and the post-rinse's 7 min, the rest of D2's 80 min |
| AIC steps | Water displaces the product, 5 min; lye, 20 min; rinse, water, 5 min; all at the UHT set point | `cleaning.aicSteps` | The handbook gives the AIC's 30 min "without losing aseptic conditions" ([Long-life dairy products](https://dairyprocessinghandbook.tetrapak.com/chapter/long-life-dairy-products)), not its steps: they are a sim assumption, and the set point keeps the plant sterile |
| Circulation | 24,000 L/h in both programmes | `cleaning.circulateLph` | Sim assumption: 1.5 × the product flow, about 2.0 m/s in a 65 mm bore, inside the handbook's 1.5–3.0 m/s for CIP (H114) |

- **Rules with no key:**
  - The programmes fill their modes' times (checked: cipSteps add up to cleaning.cipS, aicSteps to aicS), so the step under way follows from the time spent in the mode, and the CIP still takes 80 min and the plant 113 min out after a divert (H36, H104).
  - A CIP step sets the temperature the preheater (with its 30 s lag) and the holding-tube outlet run at; the lye's is cleaning.cipTempC (checked). An AIC step has no temperature of its own.
  - The cleaning fluids are not part of the milk's balance, and `Snapshot.line` carries no cleaning flow: the snapshot's `liquid.cleaning` (contracts v5) gives the step, fluid, temperature, time left and the circulation, and the 3D view draws them.
  - The CIP station cleans the UHT plant from the balance tank to the tubular cooler's outlet. The aseptic tank, which feeds the fillers during an AIC, and the divert line are not in the circuit.
- **Why:** the handbook gives a programme with times that come within 7 min of D2's 80 min, so the model can show the real sequence of fluids and temperatures without changing any time the scenarios and tests rely on.
- **What it changes:** the three keys above in `plant.json` (schema 7), contracts v5's `liquid.cleaning`, the matching rows in [default settings](06-simulation-model.md#default-settings), and the "Cleaning is a timed machine state" simplification, which now reads that the steps run but the fluids are not part of the balance.

## D17. Phase 8: steam and energy

- **Status:** Proposed
- **Date:** 2026-10-29
- **Review note:** none (the roadmap's stretch item "a steam and energy model", taken as phase 8)
- **Decision:** the boiler house raises the steam the injector uses, burning gas for it, and the plant counts its energy as the EU's dairy benchmark does: heat and electricity per tonne of raw milk. Two keys in `plant.json` (schema 8):

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Boiler heat | 2,391.13 kJ to raise 1 kg of steam | `energy.boilerHeatKjPerKg` | US DOE [Steam Tip Sheet #15](https://www1.eere.energy.gov/manufacturing/tech_assistance/pdfs/steam15_benchmark.pdf), Table 1: 1,028 Btu/lb for saturated steam at 150 psig from 200 °F feedwater, 2,391.13 kJ/kg (H115). Sim assumption: that row of the table, a common steam main and a feed tank kept hot; direct injection returns no condensate, so all the feedwater is make-up |
| Boiler efficiency | 85.7% | `energy.boilerEfficiencyFrac` | The same tip sheet, Table 2: natural gas, "based on boilers equipped with feedwater economizers or air preheaters and 3% oxygen in flue gas" |

- **Rules with no key:**
  - Steam heats whatever passes the injector, from the temperature it arrives at to the holding-tube outlet's, at uht.steamLatentKjPerKg and the milk's specific heat (D13): the milk in production and while diverting, from the homogenizer outlet; a cleaning step's fluid and the re-sterilizing water, circulating at cleaning.circulateLph (D16), from the deaerator outlet, as the homogenizer stands. The fluids count as milk (3.9 kJ/(kg·K), where water's is 4.19). Nothing else uses steam.
  - The preheater keeps its 30 s lag (D13, D16), so the steam peaks while a step's temperature rises and stops while it falls. The totals integrate the lags exactly, so they do not depend on the step size.
  - The electricity is the homogenizer's (D13). The separator, the pumps, the fillers and the packaging line are left out: no source gives their power for this plant.
  - Regeneration is the share of the milk's heating to UHT temperature that the preheater gives it, heat recovered ÷ (heat recovered + steam heat), while milk flows: 56.6% at the defaults (H116). Sources give up to 90% for indirect plants ([GEA, UHT systems](https://www.gea.com/en/products/liquid-processing/uht-systems/)); a direct plant gives some of it up for its flash cooling.
  - The energy per tonne is the gas and the electricity since the plant opened ÷ the raw milk drawn since then, litres counted as kilograms: BAT's indicator, "final energy consumption" (heat and electricity) per tonne of raw materials ([Decision (EU) 2019/2031](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32019D2031), BAT 21). The model's 92 kWh/t over a day (H119) sits under BAT's 100–600 kWh/t for market milk, which counts a whole dairy.
  - The snapshot carries it all in `liquid.energy` (contracts v6): the steam, what it heats, the gas, the electricity, the regeneration, the totals and the energy per tonne. Stage 4 lists the steam and the gas, stage 2 the regeneration.
- **Why:** the model already worked out the steam injected and the heat recovered (D13); a boiler and a benchmark turn them into what a plant pays for, and show what a divert costs: 113 min of steam with no product (H118). The two keys come from one public table each, and no earlier number changes.
- **What it changes:** the two keys above in `plant.json` (schema 8), contracts v6's `liquid.energy`, stage 4's `steamKgPerH` and `gasKw` and stage 2's `regenerationPct`, the matching rows in [default settings](06-simulation-model.md#default-settings), and an accepted simplification on what the energy leaves out.

## D18. Reporting a fault in Let Report

- **Status:** Proposed
- **Date:** 2026-10-29
- **Review note:** none (linking the simulation with [Let Report](https://let-report.vercel.app), the developer's QC/QA trouble-report app)
- **Decision:** a fault scenario's banner and its section of the scenario log link to Let Report's new-report form, filled in with what the fault would be reported as. The link is `https://let-report.vercel.app/#new?cat=…&sev=…&ptype=UHT+milk&…&desc=…` (`src/ui/letReport.ts`). It only opens the form: a person signs in, signs and sends the report in Let Report, which drops any value it doesn't know.

| Scenario | Category | Severity | Hold | Place | Why |
|---|---|---|---|---|---|
| UHT temperature drop | Temperature | High | No | Let Report's first UHT line | The divert keeps the milk under the limit out of the aseptic tank, so no pack is at risk, but the line is out for 113 min |
| Sterile-air filter failure | Equipment | High | Yes | First UHT line | The batches filled meanwhile are held for investigation (D15) |
| Failed incubation | Custom: "Failed incubation: blown pack" | Critical | Yes | Packing | A blown pack is a sterility failure in packed product; the batch is blocked. Let Report has no category for it |
| Homogenizer pressure loss | Equipment | Medium | No | First UHT line | A quality fault (a cream layer), not a safety one |
| Filler breakdown | Equipment | Medium | No | First UHT line | Downtime; the aseptic zone is re-sterilized before the filler runs again |
| Demand spike, late trucks | No link | | | | Logistics, not food safety |

- **Rules with no key:**
  - The description names the scenario, its run and start, says what it is (`src/data/scenarios.json`), then lists its log, oldest first, each entry with its sim time; it stops at 800 characters with an ellipsis. Let Report cuts at the same length.
  - The link carries no lot. A run's batches are in its log, so they are in the description.
  - The fields travel in the address's hash, as Let Report's own links do (`#report=…`); the hash never reaches a server, and Let Report clears it once read.
- **Why:** the simulation shows how a fault travels down the line; Let Report is where staff report one. A prefilled form links the two without the simulation, a public static site, holding a login or writing to Let Report's database.
- **What it changes:** `src/ui/letReport.ts`, the banner and the scenario log (`src/ui/scenarioLog.ts`), and, in Let Report, a `#new?` link that opens its report form.

## D19. The factory board

- **Status:** Proposed
- **Date:** 2026-10-29
- **Review note:** none (the developer's request to show their factory's lines, synced with [Let Report](https://let-report.vercel.app); [phase 9](agent-plan/phase-9-factory-board.md))
- **Decision:** a second page, `factory.html`, shows the developer's factory as Let Report holds it: its UHT plants, the lines each one feeds, and every line's status, product, lot, CIP and open troubles. The page mirrors Let Report and computes nothing of its own beyond the flow each line draws. The teaching plant is unchanged.
- **The layout lives in Let Report** (its migration 0013): each production line names its UHT, filler, filler speed and pack size, and the plan lists the UHT plants with their capacity. People change them in Let Report, and the board follows. Let Report started from this table:

| UHT | Capacity | Lines | Filler | Speed | Basis |
|---|---|---|---|---|---|
| UHT 1 | 4,000 L/h | line 1 | TFA (Tetra Fino Aseptic) | 3,600 packs/h | The developer's layout; the speed from a used Tetra Fino Aseptic line ([Exapro](https://www.exapro.com/tetra-pakr-tetra-fino-aseptic-p260514321)) |
| | | line 6 | TBA/22 | 20,000 packs/h | Tetra Pak's launch claim ([ConfectioneryNews, 2006](https://www.confectionerynews.com/Article/2006/04/06/Coca-Cola-switches-to-high-speed-filling-machines-in-US/)) |
| UHT 2 | 8,000 L/h | line 2 | TBA/19 | 7,500 packs/h | Dealer listings of 200 ml machines ([resale.info](https://resale.info/en/tetra-pak-tba-19-tba-19-200-sl/No-1227552)) |
| | | lines 3, 4 | A3/Speed | 24,000 packs/h | Tetra Pak's portion-pack version ([DairyReporter, 2014](https://www.dairyreporter.com/Article/2014/04/15/Tetra-Pak-Mengniu-dairy-flavoured-milk-A3-Speed/)) |
| UHT 3 | 4,000 L/h | line 7 | A3/Speed | 24,000 packs/h | As lines 3 and 4 |

- **Rules with no key:**
  - The pack size starts at 100 ml for every line, a sim assumption for the developer to correct in Let Report (the products' names give 110 to 220 ml).
  - A line draws packs/h × ml ÷ 1,000 from its UHT while it runs, and nothing otherwise. At 100 ml, with every line running, UHT 1's lines draw 2,360 of its 4,000 L/h, UHT 2's 5,550 of 8,000, and UHT 3's 2,400 of 4,000. A UHT whose lines would draw more than it makes shows a warning; the board does not throttle anything.
  - The lamps keep the simulation's meaning: running green; stopped and maintenance red; changeover amber; CIP and idle grey, a CIP with its time left from Let Report's planned end. A UHT is producing while any of its lines runs, in CIP when all are cleaning, otherwise stopped.
  - Lines of type UHT that name no UHT are listed apart; other lines (SCM, yogurt) are left out.
  - The page needs a Let Report account: its data is readable only when signed in, and the simulation is a public site. The project's address and publishable key are public, as in Let Report's own page; row-level security protects the rows.
  - Changes arrive over Let Report's realtime feed, the one its own app uses, within a second; the page also reloads every 15 s, so a dropped socket loses nothing.
- **Why:** the developer's factory has three UHT plants (4,000, 8,000 and 4,000 L/h) and six lines with four filler types, where the teaching plant has one UHT and two fillers. A board shows the real factory live now, without reworking the model; the three trains in 3D come in later phases.
- **What it changes:** `factory.html` and `src/factory/` (contracts in `types.ts`, the model, the Let Report client, the page), a Factory link in the top bar, `src/data/letReport.json`, and, in Let Report, migration 0013 and the line and plan forms.

## D20. The factory floor in 3D

- **Status:** Proposed
- **Date:** 2026-10-29
- **Review note:** none (the roadmap's phase 10: the three UHT trains in 3D, each with its UHT, aseptic tank and fillers, driven from the board's data; [phase 10](agent-plan/phase-10-factory-floor.md))
- **Decision:** the Factory board's page gets a 3D view of the factory floor, next to its cards: a switch between Board and 3D in its header, kept in the address as `factory.html#3d`. The floor is laid out from the board's view (D19) and moves with it: nothing new is read from Let Report, and nothing is written. three.js loads only when the viewer opens the 3D view, so the board alone still loads none.
- **The floor** (`src/factory/layout.ts`): a bay per UHT, left to right in the order of Let Report's `uht_units`, 5 m apart. In each bay, from the back: the UHT plant as one skid, its aseptic tank, a header along the row of fillers, and one filler per line, left to right in Let Report's order, each on a 7 m outfeed belt. The lines of type UHT that name no UHT stand in a bay of their own, last, with no plant, tank or pipes. A bay with no lines keeps its plant and tank. The floor is built again only when its layout changes (a UHT or line added, removed, renamed, moved, resized or given another filler), not on a change of status.
- **Sizes, all sim assumptions** (Tetra Pak publishes no footprints, and resale listings disagree):

| Thing | Size | Basis |
|---|---|---|
| Filler | One roll-fed aseptic filler, the 3D plant's hero model (2.75 × 3.55 m, 3.6 m tall, facing its belt), scaled by model: TFA 0.85, TBA/19 1, TBA/22 1.1, A3/Speed 1.15, any other 1 | The hero model stands for a brick filler like the TBA/19; the larger, faster machines are drawn larger, the TFA smaller |
| Gap between fillers | 2.5 m | Room to walk and to bring a reel |
| UHT plant | A skid 3.5 m deep and 3 m tall, 6 m long plus 1 m per 2,000 L/h (8 m at 4,000 L/h, 10 m at 8,000 L/h; 6 to 16 m) | Shows the larger plant as larger |
| Aseptic tank | 2.8 m across, 6 m tall, drawn closed | Let Report holds no tank size or level, so none is shown |
| Bay margin | 2.5 m round the machines | |

- **What moves:**
  - A running line's packs ride its belt, one token for every 10 packs at a 0.5 m pitch: 0.33 m/s at 24,000 packs/h, 0.05 m/s at 3,600. Its filler's reel and jaws move, and its drop from the header flows.
  - A stopped line, or one in maintenance, keeps its packs standing on the belt; one in CIP, changeover or idle has an empty belt.
  - The pipes flow as the 3D plant's do, 1 m/s per 10,000 L/h, and at least 0.08 m/s while milk flows: a line's drop at what it draws, the UHT's pipe and header at its draw. They carry the product's colour (the 3D plant's 20 °C), and the lye colour while cleaning, flowing at 0.5 m/s: a line's drop while the line is in CIP, the UHT's pipe and header while the UHT is (all its lines cleaning). Let Report does not say which step of the CIP runs.
  - The lamps on each filler and plant, and their labels, have the board's lamps and texts (D19): the line's status text, and the UHT's state with its draw.
- **Using it:** a click on a machine or its label flies the camera to it and marks its card or row on the board beside the floor; each card and row has a "Show in 3D" button that does the reverse. Esc, or "Whole factory", flies back to the whole floor. Labels are buttons, so the floor can be used from the keyboard.
- **Why:** the board shows the factory's state in words; the floor shows where each line stands and what runs, as the 3D plant does for the teaching line, with the same data. Built on the board, it needs no second sign-in or Let Report change, and the sizes can be corrected when the developer measures the hall.
- **What it changes:** `src/factory/layout.ts` and `src/factory/scene/` (new), the switch, the viewport and the "Show in 3D" buttons in `board.ts`, `main.ts` and `factory.css`, the contracts in `view.ts` and `types.ts`, and `src/scene/equipmentHost.ts`, which now hands out its loading context. The teaching plant is unchanged.

## D21. The control-room look

- **Status:** Proposed
- **Date:** 2026-10-30
- **Review note:** none (the developer asked for a more modern interface on all three screens, in a dark control-room style; [phase 11](agent-plan/phase-11-control-room.md))
- **Decision:** the 3D simulation, the factory board with its floor, and Let Report share one look: a dark control room, like a plant's operations screen. Dark is the default; the light theme is kept, as it was. Each viewer's choice is kept in their browser.
- **The palette** (`src/styles/tokens.css`, and Let Report's `tokens/theme.css` with the same values):

| Role | Dark | Light |
|---|---|---|
| Page, panel, raised | #070b0e, #0c1317, #111a20 | as before |
| Text, muted, line | #e4ecf1, #8a9cab, #1f2c35 | as before |
| Accent (selection, focus, links) | #38bdf8 | as before (#1767b0) |
| Running, warning, stopped | #22d37a, #f5b134, #ff5b4a, each with a glow | as before, no glow |

- **Rules with no key:**
  - Lamps keep 3:1 against every background they sit on and text 4.5:1, in both themes (`tests/ui/lampContrast.test.ts`, `tests/scene/labels.test.ts`).
  - The page sets its theme before its CSS loads, so it never flashes the other one.
  - Motion is small (150–250 ms) and stops under `prefers-reduced-motion`.
  - The look changes nothing a screen shows or does: tests, roles and keyboard paths stay.
- **Why:** an operations screen is read at a glance, often in a dim control room; dark surfaces make the coloured lamps and live numbers stand out. Keeping light serves bright rooms, printing and those who prefer it.
- **What it changes:** the tokens and styles of the three screens, a theme switch on each, and the 3D views' lamps and floors in the dark theme.

## D22. Lifelike motion at the end of the line

- **Status:** Proposed
- **Date:** 2026-11-01
- **Review note:** none (the developer asked for detailed, real-looking motion of the palletizer robot, stretch wrapper, forklifts and trucks in the 3D plant; [phase 12](agent-plan/phase-12-lifelike-motion.md))
- **Decision:** stages 8 and 10 of the teaching plant move as the real machines do: the palletizer picks each tray off the belt with its lift, wrist and clamps and stacks it in layers of 12; the stretch wrapper winds visible film round each pallet, bottom to top and down; one forklift puts released pallets away into the racks at their level and the other loads pallets onto the docked truck; trucks drive in, open their rear doors, reverse articulated to the dock, fill from the front and leave, with the dock's roller door and lamp following. The motion is drawn from the snapshot the scene already reads: no sim or contract change.
- **The motion's numbers, visual assumptions unless sourced:**

| Thing | Value | Basis |
|---|---|---|
| Palletizer pick and place | about 6.2 motion s | Robot palletizers with a single-tray gripper make about 10–20 picks a minute; 1,250 trays/h is 21 a minute, so the arm is a sample, like the belts |
| Pallet pattern | 7 layers of 12 trays | 84 trays per pallet (`traysPerPallet`) |
| Stretch wrapper | 24 rpm, about 21 motion s a pallet (2 base turns, 3 up, 1 top, 2 down, cut) | Real turntable wrappers turn at 10–15 rpm and take about a minute; twice as fast so it fits at ×10 |
| Forklift | 2.2 m/s empty, 1.8 m/s loaded, 0.6 m/s in turns and into a rack or trailer; forks 0.5 m/s | Typical counterbalance trucks lift at 0.4–0.6 m/s and are held to walking pace or a few m/s indoors |
| Truck | arrive 8 s, doors 3 s, reverse 10 s at walking pace, roller door 3 s, leave 11 s | |

- **Rules with no key:** the motion never runs behind the sim: when the sim moves on faster than a move can play (a truck leaves at ×1,000 within a second), the move plays faster or is skipped. At ×1 and ×10 every move plays in full. Paused, everything stands. The motion shows what runs, so it stays on under `prefers-reduced-motion`; only the forklift beacon's flash may stop.
- **Why:** the end of the line is where students see packs become pallets and pallets become shipments; a robot that picks, a film that wraps and a forklift that carries make each step readable without a caption, as the liquid line's moving parts do for stages 1 to 6.
- **What it changes:** `src/scene/equipment/packsLine.ts` and new modules under `src/scene/equipment/packs/`; the truck, forklift and a new stretch-wrapper hero model (`assets/scripts/`, `public/models/`); the packs line's draw-call budget (150 → 185) and own-material budget (5 → 10). The sim, the contracts, the UI and the factory floor are unchanged.

## D23. The CIP station's chemicals and returns

- **Status:** Proposed
- **Date:** 2026-11-04
- **Review note:** none (the developer asked for the CIP station's details: the chemicals it uses and the rest; [phase 13](agent-plan/phase-13-cip-station.md))
- **Decision:** the CIP station names its chemicals and their strength, reads the return's conductivity, sends the return back to its tank or to drain by that reading, and counts the caustic, acid and rinse water it uses. D16's steps, times and temperatures stay as they are. New keys in `plant.json` (schema 9), all under `cleaning`:

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Lye | Sodium hydroxide (NaOH), 1.5% by weight | `chemicals.lye.concentrationPct` | The handbook doses NaOH at 0.5–2.0 wt% for heated surfaces ([Cleaning of dairy equipment](https://dairyprocessinghandbook.tetrapak.com/chapter/cleaning-dairy-equipment)); sim assumption: the upper half, because UHT deposits are harder to remove (caramelised and denatured, the same chapter) |
| Acid | Nitric acid (HNO₃), 0.8% by weight | `chemicals.acid.concentrationPct` | The handbook doses HNO₃ at 0.5–1.5 wt%; sim assumption: within it |
| Rinse water | Softened to 3 °dH | `chemicals.water.hardnessDh` | The handbook: rinse water softened to 2–4 °dH |
| Conductivity of the lye, acid and water | 70.9, 45.0 and 0.3 mS/cm (at 20 °C) | `chemicals.*.conductivityMsPerCm` | CRC Handbook, "Electrical conductivity of aqueous solutions" (20 °C): NaOH 48.6 mS/cm at 1% and 93.1 at 2%, HNO₃ 28.4 at 0.5% and 56.1 at 1%, taken linearly at 1.5% and 0.8% (H120). Water: sim assumption, softened tap water |
| Conductivity of milk | 4.8 mS/cm | `milkConductivityMsPerCm` | Milk varies naturally from 4.0 to 5.5 mS/cm ([Int. J. Food Properties](https://informahealthcare.com/doi/full/10.1081/JFP-200048143)); the middle of that range |
| The circuit's volume | 600 L, from the balance tank to the cooler outlet and back | `circuitL` | Sim assumption: the heat exchangers' channels, the vessels' working volume and the pipes. At 24,000 L/h the circulation turns it over every 90 s |
| Pipe bore | 65 mm | `pipeBoreMm` | D16's bore: 24,000 L/h is 2.0 m/s, inside the handbook's 1.5–3.0 m/s (H114) |
| Change-over | Half the solution's conductivity | `changeOverFrac` | The handbook: a conductivity transmitter on the return switches the change-over valve to drain "at a preset conductivity", which it does not give; sim assumption |
| Recovered rinses | The post-rinse and the gradual cooling | `recoverSteps` | The handbook: the final rinse water is collected and used for the next pre-rinse |

- **Rules with no key:**
  - The return's conductivity moves from what the circuit held to the new fluid's as one well-mixed volume is displaced. That is first-order with τ = `circuitL` ÷ `circulateLph`, 90 s. It starts from milk, which the first step of either programme pushes out (H120).
  - **While a chemical circulates,** its return goes to drain until it reaches the change-over, then back to its tank.
  - **In the water step after a chemical,** the return goes back to that chemical's tank while it is above the change-over. After that it goes to the water tank in a recovered step and to drain in any other.
  - **The chemicals used** are the solution lost at a chemical step's two interfaces: what reaches the drain before the change-over, and what is left in the circuit when the rinse after it changes over. Litres count as kilograms, as for the energy. One CIP uses 6.20 kg of NaOH and 3.16 kg of HNO₃, one AIC 6.19 kg of NaOH (H121).
  - **The rinse water to drain** is the circulation in every water step that is not recovered: 6,000 L a CIP and 4,000 L an AIC.
  - Nothing models soil, the strength falling as it cleans, or the dosing that tops it up. The tanks' own levels are not drawn.
- **Why:** the chemicals, strengths and conductivity control are what a dairy's CIP operator works with; showing them makes the station something to read, not only a lamp. The handbook and the CRC table give every number but the circuit's volume and the change-over point.
- **What it changes:**
  - the keys above in `plant.json` (schema 9) and their rows in [default settings](06-simulation-model.md#default-settings);
  - contracts v7: `CleaningSnapshot.concentrationPct`, `returnConductivityMsPerCm` and `returnTo`, and `LiquidSnapshot.cleaningUse`;
  - the stage 4 panel's rows, the CIP station's label, and "About this model".

## D24. The forklifts in detail

- **Status:** Proposed
- **Date:** 2026-11-04
- **Review note:** none (the developer asked for more real detail on the forklifts; [phase 14](agent-plan/phase-14-forklift-detail.md))
- **Decision:** the two warehouse forklifts are drawn and moved as a 2 t electric counterbalance truck of the kind dairies use indoors (no exhaust), taking the Linde E20's datasheet as the reference ([Linde E20–E35 technical data, VDI 2198](https://www.linde-mh.co.uk/media/Datasheets/EN_ds_e20_e35_1252_en_a_0621_view.pdf)). Phase 12's jobs, routes, travel speeds and clearances stay. Nothing in the sim, the contracts or `plant.json` changes.

| Thing | Value | Basis |
|---|---|---|
| The truck | Electric, 2.0 t at a 500 mm load centre, front-wheel drive, rear steer axle; 3.32 m long with forks, 1.18 m wide, 2.17 m to the guard | The E20 sheet (lines 1.5, 1.6, 3.5, 4.7, 4.19, 4.21); the model keeps its 3.5 × 2.2 × 1.2 m (phase 2) |
| Mast tilt | 5° forward, 8° back. Back 8° while it carries a pallet, level to pick one up or set it down, at 4° a second | The E20 sheet, line 4.1 (5.0/8.0°); when to tilt is how forklifts are driven (load tilted back, forks level to enter); the 4° a second is a sim assumption |
| Lift speed | 0.56 m/s laden, 0.64 m/s empty; lowering 0.57 m/s | The E20 sheet, lines 5.2 and 5.3 (was 0.5 m/s both ways) |
| Steering | Each rear wheel turns on its own, square to the line from the point the truck turns about: straight on a straight run, the inner wheel further in a curve, and splayed 59.5° each way to turn on the spot about the middle of the body; up to 85°. Standing, the driver turns the wheels to the next move's angles before the truck moves off, and while the forks move; on the move they follow at the same rate, 2 rad (115°) a second | A steer axle's wheels each roll round the turning centre, and a truck turns its wheels before it turns on the spot (a combi axle turns it about the middle of its drive axle: the sheet's minimum pivoting distance, 0 mm, line 4.36); 85° and the rate are sim assumptions |
| Blue spot | A blue spot on the floor 3 m ahead in the direction of travel while it drives | A common warehouse safety light that warns walkers of a truck coming; the distance is a sim assumption |
| Forks | 1.0 m long, 0.1 m wide | The sheet's 45 × 100 × 1,000 mm (line 4.22), as the model has them |

- **Rules with no key:**
  - The tilt and the blue spot are drawn from the forklift's own motion, and the steering from its route: each move says the wheels' angles, and the forklift waits for them before it sets off from a stand (5 November 2026: the wheels had followed the motion, so they turned only once a turn had begun). The routes are phase 12's; their timings add the steering. The forklift still turns on the spot about the middle of its body, phase 12's compromise with the 2.7 m aisles, where a combi axle would pivot about the drive axle.
  - The pallet on the forks tilts with the mast.
  - The label says what each forklift is doing and, while the forks are up, their height.
  - The tilt and the steering show what the truck does, so they stay on under `prefers-reduced-motion`.
- **Why:** an operator, a tilting mast and steering wheels are what make a forklift read as a forklift. The datasheet gives the numbers, so they are a real truck's, not guesses.
- **What it changes:**
  - the forklift model (`assets/scripts/make-vehicles.mjs`, `public/models/vehicles/forklift.glb`), with its new nodes `mast`, `steer_left` and `steer_right`;
  - the grey forklift and the forklifts' motion and label (`src/scene/equipment/packs/`, `packsLine.ts`);
  - phase 12's lift speed.

## D25. The yogurt line (Line P8)

- **Status:** Proposed
- **Date:** 2026-11-05
- **Review note:** none (the developer asked for yogurt processing in the 3D simulation, with their [SOP for Line P8](yogurt-sop-p8.md); [plan 12](12-yogurt-line.md), phases 15–21)
- **Decision:**
  - **What it makes:** the teaching plant makes a second product, yogurt in 125 g cups on Line P8, in both of the SOP's kinds: stirred, fermented in bulk tanks, and set, fermented in the cup in a warm room.
  - **Where:** it is a new wing of the same plant, a row north of the milk row (z < −26 m), with its cold store and reefer dock at the east end.
  - **Six new stages:**
    - 11, mix preparation;
    - 12, deaeration, homogenization and heat treatment;
    - 13, inoculation and fermentation;
    - 14, smoothing, cooling and the P8 buffer;
    - 15, P8 cup filling and in-line checks;
    - 16, trays, pallets and the cold chain.
  - **Four new zones:** `yogurtMix`, `yogurtProcess`, `p8` and `coldChain`.
- **Rules:**
  - **Contracts:** `StageId` widens to 1–16. A new `LineId = 'uht' | 'yogurt'` says which line a stage belongs to, and `STAGE_IDS_BY_LINE` lists each line's stages.
  - **Contracts v8 only add:** `Snapshot.yogurt: YogurtSnapshot`, the yogurt `LinePointId`s, new `Command`s (`setYogurtProduct` for the next shift) and setpoint keys (`yogurtHeatC`, `fermentTempC`, `p8RateCupsPerH`). Nothing in the UHT snapshot changes shape or value.
  - **`plant.json` schema 10** adds a `yogurt` block, which `checkPlantConfig` checks. Every UHT key keeps its value.
  - **The UHT line stays as it is:** the wing has its own raw-milk silo (only the tanker bay is shared), so H1–H121, the fixtures and the acceptance and 60-day runs keep their numbers. New expected values start at H122.
  - **Reuse, not copy:**
    - the wing's CIP reuses phase 13's `cleaningChemistry.ts` at the SOP's strengths;
    - the palletizer robot, wrapper, forklifts and truck moves of phases 12 and 14 are reused as new instances;
    - the reefer truck is the articulated truck with a refrigeration unit.
  - **UI:** the stage rail groups the stages under "UHT milk" and "Yogurt P8". The KPI strip gains a yogurt group. The existing 3-minute tour stays, and a second tour covers stages 11–16.
    - *Phase 16, how:* at 1280 × 720 the rail has room for one line's stages, so its groups fold as an accordion there (the selected stage's group open). The KPI strip's yogurt group shows in place of the milk's eight cards while a yogurt stage is selected, because a second row would shrink the 3D view and the one row has no room for more cards ([phase 16 status](agent-plan/phase-16-yogurt-grey-box.md#status)).
  - **The factory board (phases 9–10)** does not change. Showing Let Report's yogurt lines there is a Could item after phase 21 (it changes [D19](#d19-the-factory-board)'s rule that leaves them out).
- **Why:**
  - One plant with two products shows what is shared (milk reception, utilities, CIP, logistics) and what differs: a mild heat treatment rather than sterilization, fermentation, a chilled chain rather than ambient storage, and a clean-room cup filler.
  - A separate silo and only-added contracts keep fourteen phases of tested numbers intact.
- **What it changes:**
  - `src/contracts/` (v8);
  - `src/data/plant.json` (schema 10) and `stages.json` (stages 11–16);
  - new `src/sim/yogurt/`, `src/scene/equipment/yogurt/` and `src/ui` panels;
  - the floor size and the overview camera;
  - the stage rail and the tour.

## D26. The yogurt line's defaults

- **Status:** Proposed
- **Date:** 2026-11-05
- **Review note:** none ([plan 12](12-yogurt-line.md))
- **Decision:** the defaults below go into `plant.json`'s `yogurt` block (schema 10). Phase 15 checks each one against its source and works the expected values into H122–H125. Later phases add their own rows: phase 18 H126–H129, phase 19 H130–H133, phase 20 H134–H138.

| Setting | Default | `plant.json` key (under `yogurt`) | Basis |
|---|---|---|---|
| Yogurt silo | 30,000 L, opening 60% full, at 4 °C | `silo.capacityL`, `silo.startFrac`, `silo.tempC` | Sim assumption: the smallest silo size in plan 03 (30,000–250,000 L); the start level as the milk silo's (D13); SOP 1: ≤ 4 °C |
| Mix line capacity | 6,000 L/h, into a 6,000 L mix tank | `mix.capacityLph`, `mix.tankL` | Sim assumption: about a third of the UHT plant's 16,000 L/h; the tank an hour of mix |
| Mix fat, SNF | 3.0%, 11.0% (from milk's 8.7%) | `mix.fatPct`, `mix.snfPct`, `mix.milkSnfPct` | Handbook: dry matter raised to 14–16% for yogurt; 3.0 + 11.0 + 0.3 (stabilizer) = 14.3%; the milk's SNF a sim assumption |
| Skim-milk powder | 95% SNF, dosed to the SNF target: 26.95 kg per tonne of mix | `mix.powderSnfPct` | Mass balance (H122); SOP 2 |
| Stabilizer | 0.3% | `mix.stabilizerPct` | Sim assumption, a typical pectin/starch dose |
| Homogenization | 180 bar at 68 °C | `homogenizer.bar`, `homogenizer.tempC` | SOP 3: 150–200 bar, 65–70 °C |
| Heat treatment | 92 °C held 300 s | `heat.setpointC`, `heat.holdS` | SOP 4: 85–95 °C for 3–5 min; handbook 90–95 °C, about 5 min |
| Divert limit (CCP) | Below 85 °C, or a hold under 180 s | `heat.divertBelowC`, `heat.minHoldS` | SOP 4's lower limits |
| Whey-protein denaturation target | ≥ 85% β-lactoglobulin; the defaults give 99.2% (H124) | `heat.denatTargetPct` | Kinetics of Dannenberg & Kessler (1988), parameters in H124; the target is a sim assumption |
| β-lactoglobulin in the mix | 4.0 g/L, native, before heating | `heat.betaLgGPerL` | Sim assumption: milk's 3.2 g/L raised with the SNF (11.0 ÷ 8.7), for the kinetics' order 1.5 (H124) |
| Reprocess tank | 2,000 L | `heat.reprocessTankL` | Sim assumption: 20 min of the line's flow, as the UHT reject tank holds about 22 min of its own |
| Inoculation temperature | 43 °C | `ferment.tempC` | SOP 5: 41–43 °C |
| Fermentation tanks | 3 × 10,000 L | `ferment.tanks`, `ferment.tankL` | Sim assumption: one tank feeds P8 for about 3.7 h (H126) |
| pH | from 6.6 to an end of 4.55, in 4 h at 43 °C, toward a floor of 4.2 | `ferment.startPh`, `ferment.endPh`, `ferment.endAtOptS`, `ferment.floorPh` | SOP 6: 4.50–4.65; time: sim assumption within the 2.5–6 h of starter cultures and direct-vat cultures; the curve and its floor (H125) a sim assumption |
| The culture's temperatures | none below 15 °C, fastest at 43 °C, none above 50 °C: 4 h 16 min to pH 4.55 at 40 °C (H125) | `ferment.minC`, `ferment.optC`, `ferment.maxC` | Rosso et al.'s cardinal temperature model (1993); the three temperatures are sim assumptions around the SOP's 41–43 °C |
| Titratable acidity | 0.19% lactic acid at pH 6.6, 0.90% at 4.55, linear in the pH | `ferment.startTaPct`, `ferment.endTaPct` | Sim assumption: milk's 0.15% raised with the SNF; the end within what yogurt usually shows |
| Cooling after fermentation | to 18 °C | `cooling.outletC` | SOP 6B: 15–20 °C |
| P8 buffer | 4,000 L; set mix may wait at most 45 min | `buffer.capacityL`, `buffer.setMaxWaitS` | Sim assumption |
| Fruit dose | 15% of the flow | `fruit.dosePct` | Sim assumption, a typical fruit-yogurt share |
| Cup | 125 g | `p8.cupG` | Developer's line |
| P8 rate | 21,600 cups/h (12 lanes × 30 cycles/min) | `p8.lanes`, `p8.rateCupsPerH` | Sim assumption for a linear cup filler |
| Fill weight | target 127 g, σ 1.0 g; under-fill reject below 120.5 g, over-fill above 135 g | `p8.fill.*` | Under-fill: the EU average-quantity T1 limit at 125 g (125 − 4.5 g); target and over-fill: sim assumption |
| Seal | 200 °C, 1.0 s, 5.0 bar; window 180–220 °C, 0.8–1.2 s, 4–6 bar | `p8.seal.*` | SOP P8 step 5 |
| Seal tests | 5 cups every 2 operating hours | `p8.sealTest.cups`, `p8.sealTest.everyS` | SOP Part 3 |
| HEPA cabin | ≥ +15 Pa, normally +25 Pa | `p8.hepa.minPa`, `p8.hepa.normalPa` | SOP Part 3; the normal value is a sim assumption |
| SIP | ≥ 121 °C for 20 min | `p8.sip.tempC`, `p8.sip.holdS` | SOP Part 3 |
| ATP swab | < 10 RLU | `p8.atpMaxRlu` | SOP Part 3 |
| Wing CIP | NaOH 1.8% at 78 °C, HNO₃ 0.8% at 68 °C | `cip.lyePct`, `cip.lyeTempC`, `cip.acidPct`, `cip.acidTempC` | SOP Part 3: 1.5–2.0% at 75–80 °C, 0.5–1.0% at 65–70 °C; D23's model |
| Tray, pallet | 24 cups a tray; 120 trays a pallet | `coldChain.cupsPerTray`, `coldChain.traysPerPallet` | Sim assumption, settled in phase 19 (H130) |
| Warm room | 43 °C, until pH ≤ 4.60 | `coldChain.warmRoomC`, `coldChain.releasePh` | SOP P8 step 7 |
| Blast chiller | to ≤ 4 °C | `coldChain.chillToC` | SOP P8 step 7; the time per pallet is set in phase 19 |
| Cold room | 2–4 °C (3 °C set point), 24 h minimum hold, 48 h maximum | `coldChain.roomC`, `coldChain.roomMinC`, `coldChain.roomMaxC`, `coldChain.minHoldS`, `coldChain.maxHoldS` | SOP P8 step 7 |
| Shelf life | 28 days | `coldChain.shelfLifeDays` | Sim assumption for chilled yogurt (21–35 days is common) |
| Reefer truck | 26 pallets at 2–4 °C | `coldChain.palletsPerTruck` | Sim assumption, settled with H133 |
| Product day | plain stirred 06–14, strawberry stirred 14–22, plain set 22–06 | `products`, `shiftProducts` | Sim assumption ([plan 12](12-yogurt-line.md#product-plan)) |

- **Checked in phase 15** (`process`, 5 November 2026), against the SOP, the handbook and the arithmetic of H122–H125:
  - **Corrected:** the powder dose is 26.95 kg a tonne, not 26.7: the 0.3% stabilizer takes its share of the tonne (H122). The mix line's basis is a third of the UHT plant's 16,000 L/h: the 24,000 L/h it cited is the CIP circulation.
  - **Renamed, for the units rule ([D6](#d6-units)):** `ferment.hoursAt43` is `ferment.endAtOptS` (14,400 s), and `p8.ratePerH` is `p8.rateCupsPerH`.
  - **Added, each a number the model needs that the table had in words or not at all:** the silo's start level and temperature, the milk's SNF, the mix tank, the β-lactoglobulin concentration, the reprocess tank, the pH curve's floor, the culture's three cardinal temperatures, the two acidities, P8's lanes, the cold room's band, the wing CIP's two temperatures and the product of each shift.
  - **Worked out:** the holding cell is 500 L (H123); the CCP's hold limit needs 10,000 L/h, so at the line's own flows only the temperature diverts. The defaults denature 99.2% of the β-lactoglobulin; the CCP's limits, 85 °C for 180 s, only 81.6% (H124). The 1988 paper's own table was not to hand in phase 15, so its parameters are as Kessler's book (2002) reproduces them: the developer checks them. At the 127 g target a tank feeds P8 for 10,000 L ÷ 2,743.2 L/h = 3.65 h, which H126 settles in phase 18.
  - **Set point ranges** (contracts v8, `SETPOINT_RANGES`): the heat treatment 80–95 °C, reaching under the 85 °C limit so the divert can be shown, as the UHT slider does; the fermentation 37–45 °C; P8 10,800–25,200 cups/h (15–35 cycles a minute). `checkPlantConfig` refuses a default outside its range.

- **What it changes:**
  - the `yogurt` block of `plant.json` (schema 10);
  - a "Yogurt line" part in [default settings](06-simulation-model.md#default-settings);
  - H122 onwards in [Hand calculations](hand-calculations.md).

## D27. The yogurt line live (stages 11–14)

- **Status:** Proposed
- **Date:** 2026-11-06
- **Review note:** none ([phase 17](agent-plan/phase-17-yogurt-liquid-line.md))
- **Decision:** the yogurt line's liquid side runs live, from its silo to the P8 buffer, with P8's draw stubbed at its rate (phase 18 builds the filler) and the cold chain standing (phase 19). It runs in the core's step after the UHT line, draws nothing from the seeded streams and queues no events, so every UHT number stays as it was (D25). Its log entries say they are the yogurt line's (contracts v9, `LogEntry.line`). New keys in `plant.json` (schema 11), under `yogurt`:

| Setting | Default | `plant.json` key | Basis |
|---|---|---|---|
| Silo tanker | 20,000 L, called below 30% (9,000 L), unloading at the shared bay's 30,000 L/h while its UHT lane is free | `silo.tankerL`, `silo.tankerBelowFrac` | Sim assumption: a rigid tanker; at the threshold it fits, and the silo outlasts a UHT tanker's 50 min at the bay with 4,028 L to spare (H125a) |
| Mix tank at opening | 50% | `mix.tankStartFrac` | Sim assumption, as the UHT mixing tank (D13) |
| Heater lag; divert | 30 s; 3 min to the reprocess tank before the wing's CIP | `heat.lagS`, `heat.divertS` | Sim assumptions, as the UHT preheater's lag (D13) and divert (D2) |
| Tank clean | 45 min after a tank is emptied | `ferment.tankCleanS` | Sim assumption |
| Transfer to the buffer | 6,000 L/h through the smoothing valve and the cooler | `cooling.flowLph` | Sim assumption: the line's capacity, above P8's 2,743.2 L/h |
| Buffer levels | Stirred to 90%; set mix held at 40% (1,600 L) by a level control with a 10 min time constant | `buffer.highFrac`, `buffer.setHighFrac`, `buffer.levelLagS` | Sim assumptions; at 40% set mix leaves after 35.0 min, inside its 45 (H125c) |
| Rinse | 15 min before a stirred product | `changeover.rinseS` | Sim assumption |
| The wing's CIP | Lye 84.2 mS/cm, acid 45.0 mS/cm at 20 °C; 12,000 L/h through a 300 L circuit | `cip.lyeConductivityMsPerCm`, `cip.acidConductivityMsPerCm`, `cip.circulateLph`, `cip.circuitL` | CRC Handbook, linear at 1.8% NaOH and 0.8% HNO₃ (H125b); the circuit a sim assumption with D23's 90 s turnover |

- **Rules with no key:**
  - **The product day is P8's.**
    - Each shift's product (D26) is what P8 fills.
    - P8 finishes what the buffer holds of the last product, then the changeover runs: a rinse before a stirred product, and before set yogurt the wing's CIP (80 min) and P8's SIP (20 min, `p8.sip.holdS`).
    - In the last part of a shift before another product, the buffer is filled only for the time left, so it runs empty at the shift's end.
  - **The heat treatment works ahead.** Every stirred product is plain yogurt base until the buffer: fruit is dosed after the cooler. So the heat treatment feeds set mix to the buffer first, while P8 fills set yogurt, and fills the tanks with what is left of its 6,000 L/h whenever one is empty and clean. A ready tank waits, cooled, for P8's next stirred shift. With nothing to feed, it stands.
  - **The holding cell is a plug-flow delay of 500 L (H123).** Each parcel keeps the temperature it entered with.
    - The parcel at its outlet is the CCP's: below `heat.divertBelowC`, or held under `heat.minHoldS`, the line diverts to the reprocess tank for `heat.divertS`, then runs the wing's CIP, then runs again.
    - The CIP ends with the line full of water brought up to the set point, so the mix starts again behind it: the holding cell holds no mix from before the divert, and the CCP judges the new mix as it reaches the outlet. A set point still under the limit diverts again at once.
    - The CIP is D16's steps at the SOP's temperatures, with D23's chemistry through the wing's circuit.
    - The reprocess tank is pumped out to rework by the clean's end.
    - The denaturation shown is the outlet parcel's, for the time it was held (H124).
  - **The steam** heats the mix from the homogenizer's 68 °C to the outlet's; the regeneration does the rest. It is counted apart from the UHT's (`YogurtSnapshot.energy`), on the same boiler figures (D17). The steam for the wing's CIP is not counted.
  - **The tanks** ferment on H125's curve, its clock running at the cardinal factor of the fermentation set point, so a change mid-way acts on what is left. Each tank is filled one at a time and emptied one at a time, the longest ready first.
  - **Set mix** that waits in the buffer past `buffer.setMaxWaitS` goes to rework.
  - **The opening:** the wing opens as the night left it. Two tanks are ready (the older first), the third is half way through its fermentation, the buffer is empty and ready for the shift's product, and the silo and mix tank are at their start levels.
- **Why:** the line then shows what a yogurt plant juggles: fermentation runs hours ahead of the filler, set yogurt must reach the cup within minutes, the CCP sends short-held mix back, and one filler serves three products with a changeover between them. At the defaults P8 never waits outside its changeovers (H125e).
- **What it changes:**
  - the keys above (schema 11) and their rows in [default settings](06-simulation-model.md#yogurt-line);
  - contracts v9: `YogurtSnapshot.heat.modeRemainingS` and `cleaning`, `buffer.product` and `changeover`, `energy`, and `LogEntry.line`;
  - `src/sim/yogurt/` (`mix.ts`, `heat.ts`, `ferment.ts`, `routing.ts`, `yogurtLine.ts`);
  - panels 11–14, their sliders and the next-product picker.

## D28. Line P8 live (stage 15)

- **Status:** Proposed
- **Date:** 2026-11-06
- **Review note:** none ([phase 18](agent-plan/phase-18-p8-cup-filler.md))
- **Decision:** Line P8 fills, seals, codes and checks its cups in 12-cup cycles, taking the yogurt from the buffer, in place of phase 17's stub. It runs in the yogurt line's step and queues no events. Its random draws come from a stream of its own, seeded from `plant.json`'s seed, so the UHT line's draws and numbers stay as they were (D25).

| Setting | Default | `plant.json` key (under `yogurt.p8`) | Basis |
|---|---|---|---|
| Seal leaks | 1 in 10,000 cups inside the window; outside it the chance rises in step with the distance out, as a share of the window's width, until every cup leaks half a window out | `seal.leakInWindowFrac`, `seal.leakAllBeyondFrac` | Sim assumption (H128) |
| HEPA cabin | reads +25 Pa, swinging ±1.5 Pa over an hour | `hepa.swingPa`, `hepa.swingS` | Sim assumption: inside the SOP's ≥ +15 Pa with room to spare |
| SIP | runs at 123 °C, for the 20 min the SOP asks at ≥ 121 °C | `sip.runC` | Sim assumption: 2 °C over the limit |
| ATP swab | a clean surface reads 4 RLU ± 50% | `atpCleanRlu` | Sim assumption: well under the SOP's 10 RLU |
| Metal detector, vision | 1 cup in 200,000; 1 in 20,000 | `metalRejectFrac`, `visionRejectFrac` | Sim rates (H129) |
| Magazines | 7,200 cups (20 min) and 12,000 foils (33 min); an operator is called at 25% and tops up 4 min later | `magazines.cups`, `magazines.foils`, `magazines.refillBelowFrac`, `magazines.refillS` | Sim assumption: at the defaults P8 never runs a magazine dry (H126) |

- **The rules:**
  - **Cycles.** P8 fills a cycle of `p8.lanes` cups every `3,600 × lanes ÷ rate` seconds of running time: every 2 s at 21,600 cups/h. It runs while the buffer holds a cycle's yogurt, no changeover is under way, and no interlock holds it. The cycles are counted in the yogurt line's step, as many as fall in it, not queued as events, so the core's next-event jump keeps its meaning.
  - **Each cycle** draws each cup's fill weight, normal around `fill.targetG` with σ `fill.sigmaG` (litres count as kilograms, as in D27), and takes their sum from the buffer.
    - The checkweigher rejects a cup below `fill.underBelowG` or above `fill.overAboveG`.
    - Of the cups it passes, the metal detector and the vision check each reject one when their draw falls under the cycle's chance: the lanes times the cup's.
    - The coder prints the batch code, the date of manufacture, the expiry and "P8" on every cup.
  - **Seal tests.** Every `sealTest.everyS` of running time, `sealTest.cups` cups of the cycle go to the dye-penetration and vacuum-leak tests; each leaks with the seal's chance.
    - A test passes when none leaks.
    - A test that fails holds every cup made since the last test that passed. The held cups are rejected (`sealHold`), and the log names their batches.
    - The test cups are taken, not rejected.
  - **Interlocks.**
    - P8 starts only after a logged CIP, an SIP held at ≥ `sip.tempC` for `sip.holdS`, and an ATP swab under `atpMaxRlu`. The swab is taken once the SIP has passed.
    - An SIP that falls short runs again; a swab that fails sends P8 back to the wing's CIP.
    - It stops while the HEPA cabin reads under `hepa.minPa`, and starts again once the cabin is back over it.
    - It stops when a magazine runs out, until the refill comes.
    - It waits (`starved`) while the buffer holds less than a cycle.
  - **Batches.** A batch is one product's run in one shift, as D1's UHT batches. Its code is `P8-ddd-s` (the day of the shift's start, the shift's number from 06:00), its date of manufacture is the batch's first cup, and its expiry is that date plus `coldChain.shelfLifeDays`.
  - **The changeover's flush.** What is left in the buffer when a product ends, less than a cycle, is pushed out to rework by the rinse or the CIP.
  - **The opening.** P8 opens as the night left it:
    - the wing's CIP and P8's SIP passed at 23:40 the day before, with a swab of 4 RLU;
    - the magazines full;
    - the first seal test 2 operating hours on;
    - batch P8-008-1 starting with its first cup.
- **Why:** P8 is where the SOP's hygiene limits act, and where the line's losses show: the checkweigher's rejects, the rare metal and vision rejects, and a whole stretch of cups held when a seal test fails. Cycles of 12 keep 24 h at 39,750 draws of a cycle, and the run still repeats exactly from the seed. At the defaults P8 never stops outside its changeovers, so the litres of phase 17 (H125e) still hold. The interlocks and the seal window are there for the tests and phase 20's faults.
- **What it changes:**
  - the keys above (schema 12) and their rows in [default settings](06-simulation-model.md#yogurt-line);
  - contracts v10: `P8Snapshot` gains `cyclesPerMin`, `rejects`, `lastFillG`, `fillHistogram`, `seal`, `hepaPa`, `sip`, `atpRlu`, `nextSealTestS`, `sealTests`, `magazines`, `currentBatch` and `stopReason`;
  - `src/sim/yogurt/p8.ts`, and P8's part of `yogurtLine.ts`;
  - the stage 15 panel, and P8's cups and moving parts in the 3D view.

## D29. The yogurt cold chain live (stage 16)

- **Status:** Proposed
- **Date:** 2026-11-06
- **Review note:** none ([phase 19](agent-plan/phase-19-yogurt-cold-chain.md))
- **Decision:** the cups P8 makes are packed into trays and pallets, and go through the warm room (set yogurt), the blast chiller and the cold room to the reefer trucks. The cold chain runs in the yogurt line's step, after P8. It queues no events and draws nothing at random, so the UHT line stays as it was (D25).

| Setting | Default | `plant.json` key (under `yogurt.coldChain`) | Basis |
|---|---|---|---|
| Warm room | 36 pallet positions | `warmRoomPallets` | Sim assumption: a set shift fills 28.8 pallets in the 3.84 h to pH 4.60 (H131) |
| Blast chiller | 32 positions; air at −2 °C; a pallet's core cools first-order with a 1.2 h time constant | `chillerPallets`, `chillerAirC`, `chillTauS` | Sim assumptions: stirred yogurt chills in 1.44 h, set in 2.42 h; the morning's overlap of the night's set pallets and the first stirred ones peaks at about 30 (H131) |
| Cold room | 360 positions | `coldRoomPallets` | 48 h of production, 334 pallets, and a reefer load's margin (H132) |
| Reefer dock | 3 doors; a reefer called when a load of 26 released pallets waits, or when the oldest released pallet has held 42 h; it backs up 30 min later and loads in 20 min | `dockDoors`, `reeferArriveS`, `reeferLatestS`, `reeferLoadS` | Sim assumptions: the dock doors of plan 12; the load time the UHT warehouse's (D22) |

- **The rules:**
  - **Trays and pallets.** The cups P8 makes are packed 24 to a tray and 120 trays to a pallet. A tray and a pallet carry one batch only (D1). When a batch ends (the changeover starts, or the next batch's cups come), its last tray and pallet close part-full.
  - **Routes.**
    - A set yogurt pallet goes to the warm room at 43 °C. Its pH follows H125's curve at the room's temperature from the moment the pallet closes, and it moves on at pH ≤ 4.60.
    - A stirred pallet goes straight to the chiller, at the cooler's 18 °C, its pH at the end pH of its tank.
    - A pallet waits, first in first out, in staging by the wrapper while the next room is full.
  - **The blast chiller.** A pallet's core falls toward the air, first-order: T = air + (T₀ − air) e^(−t/τ). It moves to the cold room once it is at or under 4 °C and the cold room has a position.
  - **The cold room** is one well-mixed temperature at its set point, 3 °C. A pallet's core settles toward it with the same time constant. Each pallet's hold clock starts as it comes in.
    - It is released at 24 h, once every seal test covering its cups has passed (D28).
    - It must leave before 48 h; one that does not is logged.
  - **A seal test that fails** (D28) pulls the cups it holds from the trays and pallets wherever they are. A pallet left with none goes. So P8's held cups and the cold chain's agree, cup for cup.
  - **Reefers.**
    - A reefer is called to a free dock door when a load of released pallets waits that no other reefer has taken, or when the oldest released pallet has held `reeferLatestS`.
    - It backs up `reeferArriveS` later, takes its pallets oldest first, and loads them one by one over `reeferLoadS`.
    - Then it leaves, and its pallets and cups count as shipped.
  - **Conservation:** every cup filled is rejected or held (D28), taken for a seal test, in a tray, a pallet or a reefer, or shipped.
  - **The opening.** The cold chain opens as the last two days left it: the model runs the 48 h before the opening at P8's rate, on the product day with H125e's changeovers, every seal test passing. The warm room, the chiller and the cold room hold what that leaves, and a reefer may be loading. The shipped totals count from the opening.
- **Why:** the cold chain is where the two routes part and meet again: set yogurt waits hours in the warm room before it is chilled, and every pallet waits a day in the cold room before it may leave. A day's run then shows what the room sizes and the dock must take. Opening with the last two days in place puts reefers on the dock from the first hour, as the UHT warehouse's opening stock does.
- **What it changes:**
  - the keys above (schema 13; `chillerAirC` is the one number in `plant.json` that may be below zero) and their rows in [default settings](06-simulation-model.md#yogurt-line);
  - contracts v11: `ColdChainSnapshot` gains `trays`, `pallets[]`, the rooms' `capacity`, `chiller.airC`, `coldRoom.nextReleaseS`, `reefers[]`, `cupsShipped` and `cupsHeld`;
  - `src/sim/yogurt/coldChain.ts`, and P8's output of the cups it makes and its seal tests' results;
  - the stage 16 panel and a yogurt batch list, and the cold chain in the 3D view.


## D30. The yogurt line's fault scenarios

- **Status:** Proposed
- **Date:** 2026-11-06
- **Review note:** none ([phase 20](agent-plan/phase-20-yogurt-detail-and-scenarios.md))
- **Decision:** five fault scenarios for the yogurt line join the UHT line's six in the Scenarios menu, under their own heading. Each acts through the yogurt line's step (`src/sim/yogurt/yogurtLine.ts`, `p8.ts`, `coldChain.ts`), keeps its run and log in `src/sim/scenarios.ts` as the UHT faults do, and claims the line's reactions by what each entry reports (`LogTag.event`). None queues an event or draws at random, so the UHT line's steps, draws and numbers stay as they were (D25): its fingerprint is unchanged with all five running.

| Scenario | What happens | `plant.json` keys (under `yogurt.faults`) | Default | Basis |
|---|---|---|---|---|
| Slow fermentation (bacteriophage) | The tank filling, else the youngest fermenting above the stall pH, stalls there. It is flagged and held when it is overdue, never fed to P8, and discarded; the next tank feeds P8 | `phage.stallPh`, `flagAfterS`, `discardAfterS` | pH 5.2; 2 h past its expected end; 8 h after its start | The phase plan; sim assumptions (H134) |
| Heat treatment under temperature | The outlet heads for 82 °C for 10 min: the CCP diverts at 85 °C, the wing's CIP cleans the line, and it runs again (D27) | `heat.outletC`, `durationS` | 82 °C; 10 min | Sim assumptions (H135) |
| Seal temperature drift | The heads fall to 160 °C over 15 min and stay there until a seal test fails; then they are set back. The failed test holds the cups since the last pass, and the cold chain pulls them (D28, D29) | `seal.driftToC`, `driftS` | 160 °C; 15 min | At 160 °C every cup leaks (H128, H136) |
| HEPA overpressure loss | The cabin reads +5 Pa until its fan is repaired: P8 stops (D28). After the repair P8 runs an SIP and an ATP swab before it fills again | `hepa.cabinPa`, `repairS` | +5 Pa; 30 min | The SOP's hygiene limits (H137) |
| Cold-room excursion | The cooling fails for 3 h: the air warms toward 10 °C. After 2 h over 6 °C the pallets inside go on QA hold; QA decides 2 h after the air is back under 6 °C | `coldRoom.airC`, `airTauS`, `repairS`, `limitC`, `overS`, `qaDecisionS`, `maxCoreC` | 10 °C, 30 min; 3 h; 6 °C, 2 h; 2 h; 8 °C | The phase plan; 8 °C is the usual legal maximum for chilled dairy; the rest sim assumptions (H138) |

- **Rules with no key:**
  - **A phage cannot be put right:** its run stops acting as it starts and follows the tank to the drain; a reset leaves it.
  - **The HEPA rule is the scenario's:** D28's interlock still restarts P8 as soon as the cabin is back after a short dip. A fan repair opens the cabin to the hall, so after it P8 needs a new SIP and swab. The buffer keeps its product meanwhile, and set mix that waits past its limit goes to rework.
  - **The seal heads stay drifted** until a seal test fails, as nothing else on P8 measures a seal; a reset sets them back at once, and the next test then judges the cups made meanwhile.
  - **QA's verdict on the cold room** is one for all the held pallets: released if no core passed 8 °C, destroyed if one did. The cores follow the air first-order with the chiller's 1.2 h time constant, so they lag it; the model works the air and the cores in closed form for each stretch (H138). Pallets already called to a reefer were released before the hold, and still leave. The air's temperature is the cold room's reading in the panel.
  - **Lamps:** a held tank turns stage 13 red, the seal heads out of their window turn stage 15 amber while P8 runs, and pallets on QA hold turn stage 16 red.
  - **Let Report (as D18):** each links to Let Report's form on the product type "Yogurt": slow fermentation as a custom "Slow fermentation: bacteriophage", high, held; the heat dip as temperature, high; the seal drift as equipment, high, held; the HEPA loss as hygiene, high; the cold-room excursion as temperature, critical, held, in the cold room. Let Report drops a product type or place it doesn't know.
- **Why:** the phase plan's five faults are the yogurt line's CCPs and hygiene limits in the SOP: the heat treatment, the culture, the seal, the clean-air cabin and the cold chain. Each shows how a fault travels down the line, as the UHT faults do.
- **What it changes:** `plant.json` schema 14 (`yogurt.faults`), contracts v12 (the five scenario ids; `FermentTank.held`, `YogurtPallet.qaHold`, `coldRoom.excursion`), `src/sim/` (the five faults and their runs), `src/data/scenarios.json`, `src/ui/letReport.ts`, and the menu, the scenario log and the 3D view's lamps.

## D31. The yogurt mix room and dispatch, in motion

- **Status:** Proposed
- **Date:** 2026-11-10
- **Review note:** none (the developer asked to improve the animation of the yogurt processing line's machines and of the distribution; [phase 29](agent-plan/phase-29-yogurt-mix-and-dispatch.md))
- **Decision:** the two parts of the yogurt wing that phases 23–28 left plain move like the real thing.
  - **Stage 11:** the silo, the powder station, the high-shear mixer, the stabilizer skid and the mix tank get their fittings, and parts that move with the mix flow.
  - **Stage 16, transfers:** two electric stacker trucks, each with its rider, carry the pallets from the wrapper's rollers to the warm room and the blast chiller, and from the chiller to the cold room, through rapid doors that open for them. The layout makes room for them: the warm room's door moves to its east wall, the chiller's west end steps back 1 m, and the store gets a 3 m transfer aisle on its east side.
  - **Stage 16, reefers:** a reefer is an articulated truck with rear doors and a refrigeration unit. It arrives, opens up, backs in, loads and leaves by phase 12's dock moves ([D22](#d22-lifelike-motion-at-the-end-of-the-line)), turned round to the north yard and on a path of that yard's own, under a roller door and a dock lamp.
- **The motion's numbers, visual assumptions unless sourced:**

| Thing | Value | Basis |
|---|---|---|
| Stacker truck | 1.6 m/s empty, 1.2 m/s with a pallet, 0.5 m/s for the last 1.5 m into a pick or a drop; forks 0.15 m/s; it lifts a pallet 0.2 m clear to carry it | Rider pallet stackers travel at about 6 km/h and lift at 0.1–0.2 m/s |
| Stacker's turn | On the spot at 60° a second, about its load wheels under the pallet; its rear, 1.6 m behind, swings 1.65 m round | A stacker's drive wheel turned square pivots it about its load wheels; a working aisle of about 2.5 m for a 1,000 × 1,200 mm pallet |
| Warm room's door | In its east wall at z −41, 2 m wide (was in its north wall); its pallets 4 × 5 with a 1.4 m strip free inside the door | The north door stood 1 m from the palletizer's legs: no truck could turn into it |
| Blast chiller | x 31 to 36.4 (was 30 to 36.4) | A truck backing off the rollers' end with a pallet 1.2 m wide passes the tunnel's corner 0.6 m clear |
| Transfer aisle | The store's zone and the reefer yard reach x 40 (was 37) | The pallet line runs unbroken from the tray packer to the zone's edge: the aisle round its end is the only way from the tunnel's east mouth to the cold room. A stacker needs 3.3 m to turn there |
| Trips queued | 3 a truck; a pallet that moves beyond that changes place unseen | As phase 12's pallet pool: a sample at high speed, every move at ×1 and ×10 (a pallet every 8 min, 150 a day, H130) |
| Rapid doors | Open 1.2 s, when a stacker with a trip through them is within 3 m | Rapid roll doors open at about 1–2 m/s |
| Powder bag | 1,000 kg; at 27 kg a tonne of mix and 6,000 L/h it lasts about 6 h | A standard big bag; H122's powder dose |
| Reefer moves | Phase 12's: doors 3 s, reversing 10 s, roller door 3 s, closing 3 s | D22 |
| Reefer's path | 9 m straight out of the dock, then a quarter turn with the tractor up to 0.9 rad (52°) off the trailer; the lane 20.6 m out from the dock | The north dock's doors stand 4.5 m apart, the UHT dock's 8 m. On the UHT path (3 m straight, 0.6 rad) a reefer would swing 2.2 m into a reefer docked at the next door; on this one it passes 0.9 m clear. Drivers back into tight docks at 45° and more |
| Reefer's road | In from beyond the floor's east edge, out beyond its west one, along the road behind the wing; about 8 s in and 13 s out | The other way round, a reefer would stop past its door beyond the floor's east edge |
| Reefer yard | x −4 to 37, z −86 to −56 (was x 19 to 37, z −76 to −56) | Room for the lane and the cab's swing, as the UHT apron has (D22) |
| Reefer | 16.5 m: a 13.6 m trailer, its deck at 1.3 m, 26 pallets in 13 rows of two | The UHT truck's size (D22); the sim's load of 26 (D29) |

- **Rules with no key:**
  - **The sim leads.** A stacker's trip starts when a pallet changes place in the snapshot; a pallet off the line is carried when its ride on the rollers ends. The sim already counts the pallet in its new room, so the 3D view holds it back: it stands where it was until its stacker lifts it and shows in the new room once it is set down. The panel's numbers are the sim's, and the trailer's load is the sim's count.
  - **The reefer's arrival ends as the sim docks it:** it sets off when the motion time left of the sim's 30 min is what its moves take. It then loads for the sim's 20 min, and closes up 3 motion seconds before the sim sends it away. When the sim outruns the moves they play up to 10× faster, or are skipped (D22's rule).
  - **This replaces D29's reefer rule** ("backs the last metres in its last 10 minutes of arriving").
  - **No draw call:** every part is an instance in the cold chain's box mesh, as phases 23–28's, so the overview stays at its budget of 350.
  - **Left as the layout has it:** the cold room's racks stand across its doorway and its dock doors, so a stacker sets its pallet down in the doorway and the racks fill by the sim's count; pallets move from the dock door into the trailer with no truck drawn inside the room.
  - The motion shows what runs, so it stays on under `prefers-reduced-motion`; only the stackers' beacons then shine steadily.
- **Why:** the mix room is where the recipe is made and the dispatch is where the cold chain ends. Both read better when the powder is seen to be drawn in, a truck is seen to carry each pallet to its room, and a reefer is seen to dock, load and leave.
- **What it changes:** new `src/scene/equipment/yogurt/mixDetail.ts`, `stackers.ts`, `reeferTruck.ts` and `dispatchBoxes.ts`; `yogurtLine.ts` (stage 11's fittings) and `coldChainScene.ts` (the three-box reefers go); `packs/truckMoves.ts` (a path and a road for each yard, the UHT yard's unchanged); `scene/layout.ts` (the reefer yard, the store's east edge) and `yogurt/layout.ts` (the warm room's door, the chiller's west end); `palletLine.ts` (the rider names its pallet). The sim, the contracts and the UI are unchanged.

## D32. The cup filling room and Line P8, in more detail

- **Status:** Proposed
- **Date:** 2026-11-12
- **Review note:** none (the developer asked for more detail on the cup filling room and on the machine, Bench P8, and its animation; [phase 30](agent-plan/phase-30-cup-filling-room.md))
- **Decision:** stage 15 shows what the SOP's Part 2 names and the 3D view left unseen.
  - **The machine:** the feed valve, the cabin's pressure gauge, the ionizer's jet and extraction fan, the dosing crossheads, the foil strip under the pick, the sealing platen's heat, the carrier's index drive and the wash lances of the clean and the SIP.
  - **The gates:** a belt roller and a reject lamp on each, the checkweigher's display, and the rejected cups heaped on the bin.
  - **The room:** a pallet of cup cartons and a cart of foil boxes, an operator, the sterile air unit and its duct, the CIP/SIP skid, a QA bench with the seal tester, and a hygiene line on the floor with its entry.
- **The room's numbers, visual assumptions unless sourced:**

| Thing | Value | Basis |
|---|---|---|
| Cup pallet | 18 cartons in three layers of six; a refill takes a layer | A refill is 5,400 cups (75% of the magazine's 7,200, D28): six cartons of 900 |
| Foil cart | 9 boxes in three stacks; a refill takes a stack | A refill is 9,000 lids (75% of 12,000, D28): three boxes of 3,000 |
| Operator | Walks at 1.2 m/s, 0.5 m off the hood; 7.7 m from the screen to the de-nester | A walking pace; the sim's refill takes 240 s (D28), so the operator is there for most of it |
| Cabin gauge | 0–50 Pa full scale | Twice the cabin's normal 25 Pa (D28) |
| Reject lamp | Red for 90 frames, about 1.5 s | Long enough to see; the gates reject about one cup an hour |
| Reject heap | 2 mm a cup, up to 0.3 m | A failed seal test holds thousands of cups; the heap only says that there are many |
| Sample cups | The test's 5 cups stand on the bench for 10 sim minutes | The sim's 5 cups a test, every 2 h (D28) |
| Hygiene line | x 0.6 to 15.6, z −52.4 to −43.4, its gap at x 4.4 to 5.6 | Round the machine, the gates, the supplies and the utilities, inside the zone's slab |

- **Rules with no key:**
  - **The sim leads.** The scene counts nothing the sim does not: it watches the snapshot's magazine levels, reject counts and seal tests change. A magazine's level rising by more than 10 points between two frames is a refill.
  - **The operator is a sign, not a resource.** The sim's refill takes its 240 s whether or not the operator has arrived; at high speeds the operator may still be walking when it ends.
  - **No walls.** The room stays open, as every room of the plant is, so the stage's camera sees the machine; the hygiene line marks the high-care zone.
  - **No draw call:** every part is an instance in the cold chain's box mesh, so the overview stays at its budget of 350.
- **Why:** stage 15 is the line's last open-product step and its hygiene limit. The cups, the foils, the clean air and the steam all come from somewhere, and a person tends the machine; the room reads as a filling room once they are seen.
- **What it changes:** new `src/scene/equipment/yogurt/cupRoomDetail.ts`, listed in `wingMotion.ts`. The sim, the contracts, `plant.json` and the UI are unchanged.

## D33. Each machine of the cup filling room, explained

- **Status:** Proposed
- **Date:** 2026-11-12
- **Review note:** none (the developer asked for the details of each machine in the filling room, its animation and what it does; [phase 31](agent-plan/phase-31-cup-room-machines-explained.md))
- **Decision:** every machine of stage 15 says what it is for, in the panel and in 3D.
  - **A note each.** Stage 15's panel gains ten notes under Line P8's: the de-nester and cup cleaning, the piston filler, the lidder with the sealing heads and the coder, the checkweigher, the metal detector, the vision check with the reject bin, the sterile air unit with the HEPA hood, the CIP/SIP skid, the QA bench, and the supplies with the operator. Each has three parts, "What it does", "How it works" and "In the 3D view", under its live readings.
  - **Closed until asked for.** Eleven open notes would bury the stage's live values, so a note may say `"open": false`; Line P8's stays open. What a viewer opens or closes holds for the session.
  - **Name tags.** The room's five units that are not machines of their own get a floating label with a live reading, as machines have.
  - **The gates move.** The checkweigher's platform and scale, the metal detector's field, the vision check's strobe and monitor, and a chute to the reject bin.
- **Rules with no key:**
  - **The text's numbers are `plant.json`'s**, held by a test, as phase 28's.
  - **The text describes this model.** Where the real machine does more than the model (the wash solutions of the CIP, the camera's picture), the text says what the machine does and the "In the 3D view" part says only what is drawn.
  - **A tag is not a machine:** it has no mesh, takes no click and costs no draw call. Its id is a token's, so the tests that keep machines apart skip it.
  - **Rates on the gates:** their belts carry three rows of four for each cycle of twelve, so the platform dips and the strobe flashes 1.5 times a second at full rate (visual; the sim counts cups, not rows).
- **Why:** the developer asked what each machine does. The panel is where the simulation explains; the 3D view is where it shows. A viewer reads the note and then sees the part it names move.
- **What it changes:** `src/data/machineNotes.json` (ten notes, one new part), `src/ui/machineNotes.ts` (`open`, the readings), `src/scene/equipment/yogurt/cupRoomDetail.ts` (the gates, the chute), new `cupRoomTags.ts`, `yogurtLine.ts` (the tags). The sim, the contracts and `plant.json` are unchanged.

## D34. The sweetened condensed milk line

- **Status:** Proposed
- **Date:** 2026-12-23
- **Review note:** none (the developer asked for a sweetened condensed milk line, filled on an "Anglus Elmar" machine; [plan 13](13-condensed-milk-line.md), [phase 32](agent-plan/phase-32-condensed-milk-line.md))
- **Decision:**
  - **What it makes:** the plant makes a third product, sweetened condensed milk (SCM) in cans of 397 g: fresh milk and sugar syrup, boiled down under vacuum to 74% total solids, seeded, crystallized, canned and held for its release tests.
  - **The filling machine:** "Anglus Elmar" is read as two coupled machines, an **Elmar** rotary piston filler and an **Angelus** can seamer ([D36](#d36-the-elmar-filler-and-the-angelus-seamer)). The developer confirms the reading, or names the model.
  - **Where:** a third row, south of the quarantine and the packaging hall (z 22 to 37 m), between them and the lane the UHT trucks leave by. Its own dock faces east.
  - **Six new stages:**
    - 17, milk standardization and sugar syrup;
    - 18, forewarming and evaporation;
    - 19, flash cooling and lactose seeding;
    - 20, lactose crystallization;
    - 21, canning, with the Elmar filler and the Angelus seamer;
    - 22, trays, pallets and the can store.
  - **Three new zones:** `scmProcess`, `scmCanning` and `scmStore`.
- **Rules:**
  - **Contracts v13 only add:** `StageId` widens to 1–22 and `LineId` gains `'scm'`; `Snapshot.scm: ScmSnapshot`, the line's `LinePointId`s and three set point keys (`scmSolidsPct`, `scmSeedPct`, `scmRateCansPerH`). Nothing in the UHT line's or the yogurt line's part of the snapshot changes shape or value.
  - **`plant.json` schema 15** adds a `scm` block, which `checkScm` checks. Every other key keeps its value.
  - **The other two lines stay as they are.** The condensed milk line shares nothing with them but the clock:
    - It has its own milk silo **and its own tanker lane**. The shared bay unloads 30,000 L/h: the UHT line needs it about 12 h a day and the yogurt line 2, and this line's 293,289 L (H147) would take 9.8 h more and leave the bay no slack.
    - It runs last in the core's step, queues no events, and draws from a random stream of its own, seeded from `plant.json`'s seed, as P8 does ([D28](#d28-line-p8-live-stage-15)). So H1–H138, the fixtures and the long runs keep their numbers. New expected values start at H139.
  - **One log for the plant.** The log keeps its newest 50 entries and the screen shows 20. This line adds about 16 a day, each marked as its own (`LogEntry.line`).
  - **UI:**
    - The stage rail gains a third group, "Condensed milk". It opens as many lines' stages as fit without scrolling: one at 1280 × 720, two at 1440 × 900, all three at 1920 × 1080. When it must fold one, it folds the group furthest from the selected stage's.
    - The KPI strip shows the line's five cards while one of its stages is selected, as it does for the yogurt line ([D25](#d25-the-yogurt-line-line-p8)).
    - A third tour covers stages 17–22, 20 s at each.
  - **The factory board (phases 9–10)** does not change. Let Report's SCM lines stay out of it, as [D19](#d19-the-factory-board) has it.
  - **No fault scenarios yet.** The line's three sliders already show what goes wrong: too little sugar in the water, sandy crystals, a filler that outruns the evaporator. Scripted faults, a seaming roll that drifts among them, are a later phase.
- **Why:**
  - One plant then shows three ways to keep milk: sterile and sealed (UHT), acid and cold (yogurt), and sugar (condensed milk). Condensed milk is never sterilized in its can.
  - A silo and a random stream of its own, and contracts that only add, keep thirty-one phases of tested numbers intact.
- **What it changes:**
  - `src/contracts/` (v13; new `scm.ts` and `scmConfig.ts`), `src/data/plant.json` (schema 15), `stages.json` (stages 17–22), new `scmFlow.json`, and the notes in `machineNotes.json`;
  - new `src/sim/scm/`, `src/scene/equipment/scm/`, `scmLine.ts` and `scmPipes.ts`, and the panels' `src/ui/scm*.ts`;
  - the overview's camera, which looks 4 m further south and from at least 114 m (105 m before), so that all three rows and the new names show;
  - the stage rail's folding, the KPI strip and the tours.

## D35. The condensed milk line's process defaults

- **Status:** Proposed
- **Date:** 2026-12-23
- **Review note:** none ([plan 13](13-condensed-milk-line.md), stages 17–20)
- **Decision:** the defaults below go into `plant.json`'s `scm` block (schema 15). "Handbook" is Tetra Pak's Dairy Processing Handbook, its chapters [Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk) and [Evaporators](https://dairyprocessinghandbook.tetrapak.com/chapter/evaporators); "INFLIBNET" is the module [Technology of concentrated milk products](https://ebooks.inflibnet.ac.in/ftp04/chapter/technology-of-concentrated-milk-products-evaporated-milk-sweetened-condensed-milk/).

| Setting | Default | `plant.json` key (under `scm`) | Basis |
|---|---|---|---|
| Raw milk silo | 60,000 L, opening 60% full, at 4 °C | `silo.capacityL`, `silo.startFrac`, `silo.tempC` | Sim assumption: about 4 h of milk, within the 30,000–250,000 L of plan 03; the start level and the temperature as the other silos' |
| Tanker | 25,000 L, called below 50%, unloading at 30,000 L/h | `silo.tankerL`, `silo.tankerBelowFrac`, `silo.tankerUnloadLph` | The UHT line's tanker (D13); the threshold a sim assumption: at 50% the tanker always fits |
| Recipe | 8.2% fat, 20.3% solids-not-fat (SNF) and 45.5% sugar, 74% total solids in all | `recipe.fatPct`, `recipe.snfPct`, `recipe.sugarPct`, `evaporator.solidsPct` | Handbook, American standard: 8% fat, 20% SNF, 45% sucrose. A little over it, so that no can falls under Codex's 8% fat and 28% milk solids ([CXS 282-1971](https://www.fao.org/input/download/standards/173/CXS_282s.pdf)) |
| Milk's SNF, and its lactose | 8.7%; 51.5% of the SNF | `recipe.milkSnfPct`, `recipe.lactoseOfSnfFrac` | As the yogurt line's milk (D26); handbook: 10.3% lactose in 20% SNF |
| Syrup | 65% sugar, at 85 °C | `recipe.syrupPct`, `sugar.syrupC` | Sim assumptions: strong, so it brings little water to boil off; hot, since it must be heat-treated to kill the yeasts that live in sugar (INFLIBNET gives no temperature) |
| Density | 1.3 kg/L | `recipe.densityKgPerL` | Canned condensed milk is 1.28–1.30 ([Hunziker, 1920](https://distantreader.org/stacks/trust/uc2/uc2_ark+=13960=t53f4nk9x.txt)); [FSANZ](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities) lists 1.29 |
| Sugar ratio | 62.5–64.5% sugar in the sugar and water together | `recipe.sugarRatioMinPct`, `recipe.sugarRatioMaxPct` | Handbook: under it microbes may grow, over it the sugar may crystallize. The Canadian Food Inspection Agency gives 63.5–64.5% for retail ([formulation controls](https://inspection.canada.ca/en/preventive-controls/dairy-products/dairy-processors/formulation-and-processing-controls)) |
| Sugar silo | 60,000 kg, opening 60% full; a 24,000 kg road tanker called below 40%, blown in within an hour | `sugar.siloKg`, `sugar.startFrac`, `sugar.deliveryKg`, `sugar.deliveryBelowFrac`, `sugar.deliveryKgPerH` | Sim assumption: about 22 h of sugar |
| Forewarming | 65 °C from the evaporator's own vapours, then 115 °C for 90 s, and into the evaporator at 70 °C | `forewarm.preheatC`, `forewarm.tempC`, `forewarm.holdS`, `forewarm.toEvaporatorC` | Handbook: 110–120 °C for 1–2 min, then about 70 °C; INFLIBNET 115–118 °C; the 65 °C a sim assumption |
| Evaporator | 14,000 kg of milk an hour through three effects, the milk at 70, 65 and 60 °C | `evaporator.milkKgPerH`, `evaporator.effectsC` | The rate a sim assumption, a little under the UHT line's 16,000 L/h; handbook: a falling film at 65–70 °C at most, and down to 40 °C in a last effect; the steps between are sim assumptions |
| Where the syrup joins | The second effect | `evaporator.syrupEffect` | Handbook: "at the halfway stage of the process". Sugar added early makes the milk brown and thicken in store (INFLIBNET, [agriculture.institute](https://agriculture.institute/?p=5289)) |
| Steam | 0.13 kg a kilogram of water boiled off | `evaporator.steamPerWaterFrac` | Handbook: three effects with a thermocompressor |
| Outlet's lag; run; clean | 5 min; 20 h; 3 h | `evaporator.lagS`, `evaporator.runS`, `evaporator.cleanS` | Sim assumptions |
| Flash cooling | From the last effect's 60 °C to 30 °C at once | `cooling.seedC` | Handbook: to about 35 °C, seeded at "about 30 – 35 °C" |
| Seed | 0.05% of finely ground lactose, 1.7 µm grains | `cooling.seedPct`, `cooling.seedUm` | Handbook: "about 0.05% of the total mix"; the grain a sim assumption (INFLIBNET: under 10 µm) |
| Smooth to the tongue | Crystals up to 10 µm | `cooling.smoothMaxUm` | Handbook; agriculture.institute |
| Lactose that stays dissolved | 10 g in 100 g of water, once cold | `cooling.finalLactoseGPer100G` | Handbook; the other three quarters crystallize |
| Crystallizing tanks | 4 of 30,000 kg | `tanks.count`, `tanks.capacityKg` | Sim assumption: one fills, one or two crystallize, one feeds the filler; each is 5 h of the evaporator |
| Cooling in the tank | To 18 °C, with a time constant of 1.5 h | `tanks.coldC`, `tanks.coolTauS` | Handbook: 18 °C; the time constant a sim assumption |
| Crystallizing in the tank | A time constant of 3 h; ready at 95% | `tanks.crystalTauS`, `tanks.readyFrac` | Sim assumptions: ready 6.8 h after it is full, 11.8 h after its first milk (H142) |
| Rinse | 30 min once a tank is empty | `tanks.rinseS` | Sim assumption |

- **Rules with no key:**
  - **The end point is the check.** The density meter after the last effect stands for the total solids, and the total solids set the sugar ratio (H140). While the ratio is outside its limits the milk goes round again and none goes forward. So the evaporator has five modes: `production`; `starting`, from fresh milk and syrup up to the limits after a clean (19.8 min); `recirculating`, held back because its set point lies outside the limits; `standby`, with no tank free; and `cleaning`.
  - **The syrup is drawn at the recipe's share of the milk,** so the sugar follows the milk whatever the end point.
  - **The tanks take turns.** One is filled at a time and one is emptied at a time, the longest ready first. The lactose of milk that joins a tank is still dissolved: the tank takes the mean of what it holds, by weight.
  - **Crystals** grow on the seed alone: every grain takes an equal share of the lactose that settles, and no new ones form. That is what vigorous stirring and the right seed do (H141).
  - **Set point ranges** (`SETPOINT_RANGES`), each reaching past what works, as the UHT slider does: total solids 72–76%, the seed 0.01–0.10%, the canning rate 10,500–18,000 cans/h.
- **Checked** (`process`): the crystallizing time against two figures seen only in search results, not read on their pages: 8–12 h for a low-fat condensed milk ([US patent 5,766,666](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5766666)), and 4–24 h in stirred tanks for whey concentrate ([University of Guelph](https://books.lib.uoguelph.ca/dairyscienceandtechnologyebook/chapter/concentrated-and-dried-dairy-products/)). The developer replaces the time constant if they have a tank's own record.
- **Why:** the sugar ratio is what keeps this product, and the crystals are what the customer feels. The model computes both from the recipe and the set points, so the two sliders of stages 18 and 19 have an effect that can be read in the can.
- **What it changes:** the `scm` block's `silo`, `recipe`, `sugar`, `forewarm`, `evaporator`, `cooling` and `tanks`; the "Condensed milk line" part of [default settings](06-simulation-model.md#condensed-milk-line); H139–H142 and H146; `src/sim/scm/process.ts` and `formulas.ts`.

## D36. The Elmar filler and the Angelus seamer

- **Status:** Proposed
- **Date:** 2026-12-23
- **Review note:** none (the developer named the machine; [plan 13](13-condensed-milk-line.md#21-canning-the-elmar-filler-and-the-angelus-seamer))
- **Decision:** the cans are filled on an Elmar rotary piston filler with 14 pistons, modelled on the **RPE-514**, and closed on an Angelus seamer with 6 heads, modelled on the **60L**. Both turn on one drive, a can under each piston and a can under each seaming head a turn.

| Setting | Default | `plant.json` key (under `scm`) | Basis |
|---|---|---|---|
| Filler's cylinders | 14 pistons, 2¾ in (69.85 mm) in bore, up to 6 in (152.4 mm) in stroke | `filler.pistons`, `filler.boreMm`, `filler.maxStrokeMm` | An Elmar RPE-514's data sheet ([Frain](https://www.fraingroup.com/manufacturers/elmar-votator-industries/)): 14 heads on 6¼ in centres, 2¾ × 6 in pistons, 50–300 containers a minute |
| Rate | 12,600 cans/h, 210 a minute | `filler.rateCansPerH` | Sim assumption inside both machines' ranges (the 60L closes 175–500 cans a minute). It draws 5,015 kg/h, a little less than the evaporator makes over a day, cleans included |
| Can | 397 g on the label | `filler.nominalG` | A common retail can ([Nestlé Professional](https://www.nestleprofessional.co.uk/dessert-ingredients/carnation-condensed-milk-397g)): 75 mm across, 83 mm tall |
| Fill weight | Target 398 g, σ 1.28 g | `filler.fill.targetG`, `filler.fill.sigmaG` | An Elmar sheet's accuracy of 0.1 fl oz, 3.84 g of this milk, taken as 3 σ; the 1 g over the label a sim assumption |
| Checkweigher | Throws out cans under 385 g and over 411 g | `filler.fill.underBelowG`, `filler.fill.overAboveG` | Under: the EU's tolerable error for 300–500 g, 3% ([Directive 76/211/EEC](https://eur-lex.europa.eu/eli/dir/1976/211)), 397 − 12; over: sim assumption |
| Light cans | 1 in 2,000: a cylinder that drew air leaves its can 5–20% short | `filler.lightCanFrac` | Sim assumption, so that the checkweigher has work: at σ 1.28 g alone it would throw out none |
| Seamer | 6 heads | `seamer.heads` | [Angelus 60L](https://www.bwpackaging.com/products/can-seaming/angelus-can-seaming-machines/angelus-legacy-series-model-60l): six seaming stations |
| Seam checks | A look at a can from each head every 30 min; one from each cut open every 4 h of running | `seamer.visualEveryS`, `seamer.teardownEveryS` | [21 CFR 113.60](https://www.law.cornell.edu/cfr/text/21/113.60)'s longest intervals. That rule is for heat-processed low-acid cans, which these are not: it is used here as good practice |
| Setting the rolls | 30 min after a teardown that failed | `seamer.repairS` | Sim assumption |
| The double seam | Body plate 0.19 mm, cover 0.21 mm; height 2.95 mm; body hook 2.15 mm, cover hook 2.10 mm; 0.13 mm of free space; tightness 88% | `seamer.seam.bodyPlateMm`, `seamer.seam.coverPlateMm`, `seamer.seam.heightMm`, `seamer.seam.bodyHookMm`, `seamer.seam.coverHookMm`, `seamer.seam.freeSpaceMm`, `seamer.seam.tightnessPct` | The thickness and overlap formulas and the 0.13 mm: BW Packaging, Angelus's maker ([seam measurements](https://www.bwpackaging.com/blog/before-the-line-stops--7-seam-measurements-every-canning-operation-should-monitor)); the dimensions are sim assumptions, since no source gives this can's |
| Scatter from can to can | σ 0.03 mm; tightness 3 points | `seamer.seam.sigmaMm`, `seamer.seam.tightnessSigmaPct` | Sim assumptions |
| A seam passes | Overlap 55% or more, tightness 70% or more | `seamer.seam.minOverlapPct`, `seamer.seam.minTightnessPct` | BW Packaging: "many seam evaluators use 55%"; [Peco](https://www.peco-inspx.com/can-seam-defects/): typically 70% |
| Supplies | 9,600 empty cans (two pallets, 46 min) and 6,000 lids (29 min); an operator is called at 25% and tops up 4 min later | `supply.cans`, `supply.lids`, `supply.refillBelowFrac`, `supply.refillS` | Sim assumption, as P8's magazines (D28): at the defaults neither runs out |
| Daily clean | 05:00 to 06:00 | `canningClean.atS`, `canningClean.durationS` | Sim assumption: the filler is taken apart, washed and sterilized before the morning shift |

- **Rules with no key:**
  - **Turns.** The filler makes a turn every 14 cans of the rate: 4.0 s at 12,600 cans/h, 15 rpm, while the seamer's six heads make 35 rpm (H143). The turns are counted in the line's step, not queued as events.
  - **The stroke doses.** A piston draws the target's volume at the milk's density and pushes it into the can: 79.9 mm of its 152.4 mm. A thinner or thicker milk moves the stroke.
  - **At most one cylinder draws air a turn.** The checkweigher stands after the seamer and weighs every can.
  - **Seams.** A teardown takes one can from each head and measures its thickness, height, hooks, overlap and tightness (H144). Every seam must pass both limits. One that fails:
    - stops the line for `seamer.repairS`;
    - holds every can made since the last teardown that passed: they count as thrown out and leave the trays and pallets.
  - **The first cans after a clean or a set of the rolls** go to a teardown before the line counts on them.
  - **Interlocks:** the daily clean comes first, then a repair, then empty cans and lids, then milk. The line waits (`starved`) while no tank is ready.
  - **Batches** are a shift's cans, as [D1](#d1-batch-size) has it, coded `SCM-ddd-s` with the day and the shift, as P8's.
  - **Steam sterilizes the empty cans and the lids** in the 3D view and the text. That cans must be sterile before filling is the handbook's rule; no source found names the method, so the steam is a sim assumption.
  - **The names.** The machines carry their makers' names as the developer gave them. Their shapes are the project's own simplified models, sized from the data sheets, with no logo.
- **Why:** nothing sterilizes the milk after the can is closed, so the seam and the clean filler are the line's last defence. The piston filler suits a thick, sticky product: it measures by volume whatever the viscosity. Taking both machines' own numbers makes the hall read as the real pair would.
- **What it changes:** the `scm` block's `filler`, `seamer`, `supply` and `canningClean`; H143 and H144; `src/sim/scm/canning.ts`; stage 21's panel, its histogram and its five notes; the canning hall in 3D.

## D37. Trays, pallets and the can store

- **Status:** Proposed
- **Date:** 2026-12-23
- **Review note:** none ([plan 13](13-condensed-milk-line.md#22-trays-pallets--the-can-store))
- **Decision:** the cans are packed on trays and pallets, a batch waits in the store until its yeast and mould plates are read, and trucks take the released pallets, oldest first, from the store's one dock.

| Setting | Default | `plant.json` key (under `scm.store`) | Basis |
|---|---|---|---|
| Tray, pallet | 24 cans; 96 trays, 12 layers of 8: 2,304 cans, 917 kg of milk | `cansPerTray`, `traysPerPallet` | Cases of 12 and 24 (Nestlé Professional); the pallet a sim assumption (H145) |
| The store | 20 °C, 800 pallet places | `tempC`, `positions` | Handbook: "normal storage temperatures (15 – 25 °C)"; the places a sim assumption: 635 on hold, and a day's output to spare |
| Hold | 5 days | `holdDays` | [ISO 6611](https://www.iso.org/standard/40473.html): colonies of yeasts and moulds are counted after 5 days at 25 °C |
| Shelf life | 365 days | `shelfLifeDays` | Sim assumption: the handbook says only "a long shelf life" |
| Truck | 22 pallets; it backs up 30 min after it is called and loads in 20 min | `palletsPerTruck`, `truckArriveS`, `truckLoadS` | [D3](#d3-truck-payload)'s load and [D29](#d29-the-yogurt-cold-chain-live-stage-16)'s times; 22 pallets hold 20.2 t of milk, about 23 t with cans and pallets, within D3's payload |

- **Rules with no key:**
  - A tray and a pallet carry one batch only (D1), so a batch's last ones go part-full.
  - A batch's 5 days run from the end of its shift. Every batch passes its plates: a failed one is a later fault scenario.
  - A truck is called as soon as 22 released pallets wait, one truck at a time.
- **Why:** condensed milk is not sterile, so its safety rests on the sugar and on hygiene. The hold is where that is checked, as the UHT line's quarantine is for sterility, but it takes 5 days, not 7, and no incubation of the packs themselves.
- **What it changes:** the `scm` block's `store`; H145; `src/sim/scm/store.ts`; stage 22's panel and batch list; the can store, its crane and its dock in 3D.

## D38. The condensed milk line's opening state and simplifications

- **Status:** Proposed
- **Date:** 2026-12-23
- **Review note:** none ([D11](#d11-opening-state) for the other lines)
- **Decision:** the line opens at 06:00 on day 8 as the night left it, running:
  - **The evaporator** is in production, 8 h into its 20 h run.
  - **Tank 1** feeds the filler, full 12 h ago, 60% of it left. **Tank 2** has been full for 4 h 45 min, its lactose 90% crystallized. **Tank 3** is three quarters full. **Tank 4** is empty and rinsed (H142).
  - **The canning line** has just been cleaned. Its cans and lids are full, its first seams have passed, and the next teardown is 4 h on.
  - **The store** holds the last 16 batches: 15 on hold, 635 pallets, and SCM-002-3, whose 39 pallets are released as the plant opens. So the first truck is called at once and is at the dock at 06:30.
  - **Both silos** are 60% full. Totals count from the opening.
- **Left out of the model, on purpose:**
  - The seed is counted beside the milk, not in its weight: 3 kg an hour.
  - The milk that fills the evaporator at a start, and what a clean flushes out, are not in the balance. While the milk goes round, the flows on screen read 0, though the effects boil at full steam.
  - The flash cooler's own evaporation, about 3% of the milk, is counted with the evaporator's.
  - The steam that heats the syrup is not counted. By a rough estimate it would add a fifth.
  - The milk is drawn as staying at the silo's 4 °C through standardization, though a separator runs warm.
  - The syrup's flow in litres uses the condensed milk's density, which is close to its own.
  - The lactose settles at a fixed rate, whatever the seed. Only the crystals' size follows it.
  - The can store counts cans, not pallets: a pallet's place in the rack is the 3D view's.
- **Why:** a line that started empty would can nothing for half a day and ship nothing for five. Opened running, every machine moves from the first second, and the first truck leaves within the first hour.
- **What it changes:** `OPENING` in `src/sim/scm/process.ts` and the opening batches in `store.ts`; H142 and H147.

## D39. The QA inspector and the walk through the plant

- **Status:** Proposed
- **Date:** 2026-12-24
- **Review note:** none (the developer asked for "the 3D QA character and simulator add we can control walking to inspect the products, processing and add the full view mode like playing game"; [phase 33](agent-plan/phase-33-qa-walk.md))
- **Decision:**
  - **What it is:** "Walk the plant", at the top right of the 3D view, puts a person into the plant, its quality inspector. The viewer steers them from hall to hall ([D40](#d40-walking-the-cameras-and-the-full-view)), up to the machines of all three lines, and checks the milk, the products and the settings there against their limits ([D41](#d41-the-qa-round-and-its-limits)).
  - **The character** is the project's own model, made in code as the machines are. They wear what a dairy asks of whoever comes near the product: a hair net, a mask, safety glasses, a white coat with "QA" on its back, gloves and safety shoes. The left hand carries a tablet. For a check on a product the right hand holds it up: a sample bottle, a 1 L pack, a yogurt cup or a can, each at its real size.
  - **How they move is worked out, not recorded.** The stride runs on the metres walked, so a foot on the floor stays where it is at any speed (H148). The legs are solved from the hips to the feet, the arms from the shoulders to what the hands hold.
  - **A building** stands round the plant during the walk: walls, columns, roof beams, lamps and marked lanes. The whole-plant view looks down into the halls, which a roof would close; at eye level the halls without walls would end in the page's background.
  - **Pipe bridges.** Six product pipes crossed the walkways between the halls at knee or hip height. They now rise to 2.6 m and cross overhead; the condensed milk's pipe to its filler, which was overhead already, rises on the near side of its walkway. The whole-plant view shows them too.
- **Rules:**
  - **View only.** The walk reads the snapshot and moves nothing in the plant, but for the doors that open for them ([D40](#d40-walking-the-cameras-and-the-full-view)). The one thing it can change is a batch's test result, through the command the quarantine panel already has. So the contracts stay at version 13 and no recorded number changes.
  - **Nothing until it is asked for.** The walk's 3D side and its screen are two chunks that load with the first walk, under 50 KB compressed together. The figure, the building and the marks on the floor are in the scene only while somebody walks: the whole-plant view stays at its 350 draw calls.
  - **The machines are where the 3D view has them.** What stands in the way is read from the meshes, so no second table of footprints has to be kept in step.
  - **It never starts a fault.** Faults come from the Scenarios menu, as before; the walk finds them.
- **Why:**
  - From above the plant is a diagram that moves. Beside an 11 m silo, or a seamer that closes three and a half cans a second, a visitor sees how large and how fast it is.
  - A check with its limit and its reason teaches what a gauge alone does not: which number a dairy's laboratory looks at, and what goes wrong beyond it.
- **What it changes:**
  - new `src/contracts/walk.ts` (what `ui` and `scene` share, frame by frame) and five view events in `view.ts`;
  - new `src/scene/walk/`; `world.ts` lends it the camera, the light and the shadows' reach;
  - new `src/ui/walk/`, `viewTools.ts` and `fullView.ts`;
  - the pipes' routes in `pipes.ts`, `yogurtPipes.ts` and `scmPipes.ts`.

## D40. Walking, the cameras and the full view

- **Status:** Proposed
- **Date:** 2026-12-24
- **Review note:** none ([D39](#d39-the-qa-inspector-and-the-walk-through-the-plant))
- **Decision:**
  - **Walking.** 1.5 m/s, and 3.8 m/s with Shift held. By themselves they run while it is more than 7 m to go and walk the rest.
  - **What stops them.** The floor is a grid of 0.2 m cells, each of which knows what fills it, quarter metre by quarter metre. A person is a circle of 0.28 m radius and takes the room from 0.12 to 1.87 m over the floor: a kerb is stepped on, a pipe bridge is walked under, a machine is walked round. What moves (forklifts, trucks, pallets, the cranes) is read again twice a second.
  - **The way.** They find their own way to a machine or to a point on the floor, half a metre off the machines where there is room. They stop an arm's length off the machine, as near its label as they can get; if that is on its far side, they look at it from this side, unless the way round is less than 6 m longer. Arrows on the floor show the way to the next check, and a light shows where they will stand. If something moves into the way they look for another, and after three tries say so.
  - **Doors.** The yogurt wing's four rapid doors (the warm room's, the chilling tunnel's two and the cold room's) roll up for a person within 3.5 m of them, and stay up until they are gone (H149). They open in real time, also while the clock stands.
  - **Two cameras.** Behind the shoulder, 3.4 m off (1.6 to 7 m with the wheel), or through their eyes. The camera never enters a machine or a wall: with none of its room behind them it looks from a side, and closer than 0.75 m it leaves the figure out.
  - **The full view.** F, or its button, gives the 3D view the whole window, and the whole screen where the browser allows it. The clock and the scenarios stay; the rail, the log and the KPI strip are put away, and a picked stage's panel floats over the plant. In a small window the bar gives up what it can do without, and the buttons go under it; on a phone the tour's caption, the panel and a scenario's banner show one at a time. The walk always runs in the full view, and leaves it as it found it.
- **The keys** during the walk:

| Key | What it does |
|---|---|
| W A S D, ↑ ↓ | Walk as the view looks; by the keys' place, so also on a French keyboard |
| ← →, or a drag | Turn the view |
| Shift, held | Run |
| L | The mouse turns the view without a button held; L or Esc gives it back |
| The wheel | The camera nearer or further off |
| E or Enter | Inspect the machine in reach; write the check down; close its card |
| G | Go to the next check by themselves |
| A click | On a machine: go there and inspect it. On the floor: go there |
| M | The round: the map, the 27 checks and what was found |
| V | Through the inspector's eyes, or from behind |
| F | The browser's full screen, on or off |
| H | This list |
| Esc | Closes what is open; with nothing open, leaves the plant |
| Space, 1–5 | The clock's, as ever |

- **Rules:**
  - **On a touch screen** a stick at the bottom left walks, and runs beyond its rim; a drag turns the view; buttons do the rest.
  - **For a viewer who asks for less motion** the camera cuts instead of flying, the head does not sway, and the arrows on the floor stand still.
  - **Everything on the walk's screen has a button and a name**, and what a card or a check says is spoken to a screen reader.
  - **Text over the 3D view** lies on glass that is 93% surface: its small text keeps 4.5:1 and its lamps 3:1 in both themes, whatever moves behind it.
  - **The plant goes on** meanwhile, at the speed the clock is set to. The inspector moves in real time at every speed.
- **Why:** W A S D, a mouse look and a camera behind the shoulder are what people know from games, so nobody has to learn the walk. One who would rather not steer can press G and E all the way round.
- **What it changes:** `Equipment.openFor` for the doors (`stackers.ts`) and `Equipment.atEyeLevel` for the quarantine's lamps, which are drawn large for the overview. Belts, racks and plates are drawn as copies, as packs and pallets are, but never move: they now say so (`equipment/still.ts`).

## D41. The QA round and its limits

- **Status:** Proposed
- **Date:** 2026-12-24
- **Review note:** none ([D39](#d39-the-qa-inspector-and-the-walk-through-the-plant))
- **Decision:** a round of 27 checks, at least one at each of the 22 stages, in the order the milk takes. At each the inspector reads live values off the plant against their limits and writes the result down.

| # | Stage | Check, and where | What must hold | The limit is |
|---|---|---|---|---|
| 1 | 1 | Raw milk, at silo B | At most 6 °C | law: `rawMilkMaxC` |
| 2 | 1 | Fat in the milk, at the mixing tank | At least 3.5% fat | law: `wholeMilkMinFatPct` |
| 3 | 2 | Preheating, at the plate heat exchanger | 75–85 °C leaving the plates | `preheatTolC` round the set 80 °C |
| 4 | 3 | Fat globules, at the homogenizer | 1 µm on average at most | the model's ([D13](#d13-phase-3-liquid-line-defaults)) |
| 5 | 4 | UHT treatment, at the holding tube | Milk going forward, over the divert limit, B\* 1 or more | the model's ([D4](#d4-divert-rule-and-display-noise)) |
| 6 | 5 | Cooling before the tank, at the tubular cooler | At most 25 °C | `coolerMaxC` |
| 7 | 6 | Sterile air on the tank, at the aseptic tank | 2–3 bar over the milk, the filter intact | the model's ([D9](#d9-other-open-values), [D13](#d13-phase-3-liquid-line-defaults)) |
| 8 | 7 | Pack seals, at filler A | At most 0.5% of each filler's packs thrown out | `packRejectMaxFrac`, from `packsJudgedFrom` packs on |
| 9 | 8 | Pallet label, at the stretch wrapper | The check digit adds up, and the plant knows the batch | GS1's rule |
| 10 | 9 | Batches on hold, in quarantine | 7 days each, none under investigation | the model's ([D9](#d9-other-open-values)) |
| 11 | 9 | Incubated samples, in the QA lab | None spoiled; the inspector passes or fails the next batch | the model's |
| 12 | 10 | First expired, first out, at the racks | No older date behind the next pick | the model's |
| 13 | 11 | Yogurt mix, at the mix tank | Fat 2.9–3.1%, solids-not-fat 10.9–11.1% | `yogurtMixTolPct` round the recipe |
| 14 | 12 | Yogurt heat treatment, at the holding cell | Mix going forward, 85 °C or more, 3 min or longer, 85% of the whey protein unfolded | the model's ([D26](#d26-the-yogurt-lines-defaults)) |
| 15 | 13 | Souring, at tank 2 | 41–43 °C; a stirred tank ends at pH 4.50–4.65, and none stalls on the way | SOP: `fermentMinC`, `fermentMaxC`, `stirredPhMin`, `stirredPhMax` |
| 16 | 14 | Cooling the yogurt, at its cooler | 15–20 °C; set yogurt waits 45 min at most | SOP: `yogurtCoolerMinC`, `yogurtCoolerMaxC`; the model's |
| 17 | 15 | Cup weight, at the checkweigher | The batch's average not under 125 g; the last cup 120.5–135 g, or thrown out | the average rule, from `fillsJudgedFrom` cups on; the model's |
| 18 | 15 | Cup seals, at the QA bench | 180–220 °C, 0.8–1.2 s, 4–6 bar | the model's ([D28](#d28-line-p8-live-stage-15)) |
| 19 | 15 | Clean air round the cups, at the air unit | +15 Pa or more; sterilized; the swab under 10 RLU | the model's |
| 20 | 16 | Cold room | 2–4 °C, no pallet held after a warm spell | the model's ([D29](#d29-the-yogurt-cold-chain-live-stage-16)) |
| 21 | 17 | Sugar syrup, at its tank | At least 80 °C | `syrupMinC` |
| 22 | 18 | Sugar ratio, at the density meter | 62.5–64.5% | the model's ([D35](#d35-the-condensed-milk-lines-process-defaults)) |
| 23 | 19 | Seeding, at the flash cooler | 30–35 °C; crystals of 10 µm at most | handbook: `seedMinC`, `seedMaxC`; the model's |
| 24 | 20 | Lactose crystals, at tank 1 | 10 µm at most; 95% settled in the tank that feeds the cans | the model's |
| 25 | 21 | Can weight, at the checkweigher | The batch's average not under 397 g; the last can 385–411 g, or thrown out | the average rule, from `fillsJudgedFrom` cans on; the model's |
| 26 | 21 | Can seams, at the seam bench | Overlap 55%, tightness 70% or more, the least of the six heads | the model's ([D36](#d36-the-elmar-filler-and-the-angelus-seamer)) |
| 27 | 22 | Release of the cans, at the release bench | 5 days on hold; the store at 15–25 °C | the model's; handbook: `canStoreMinC`, `canStoreMaxC` |

- **The limits no model had** go into `plant.json`'s new `qa` block (schema 16). Keys are under `qa`:

| Limit | Default | `plant.json` key | Basis |
|---|---|---|---|
| Raw milk, at the warmest | 6 °C | `rawMilkMaxC` | [Regulation (EC) 853/2004, Annex III, Section IX](https://www.legislation.gov.uk/eur/2004/853/annex/III/section/IX): on arrival at the plant milk is quickly cooled to not more than 6 °C and kept there until it is processed |
| Whole milk's fat, at the least | 3.5% | `wholeMilkMinFatPct` | [Regulation (EU) 1308/2013, Annex VII, Part IV](https://www.legislation.gov.uk/eur/2013/1308/annex/VII/part/IV/division/III): standardized whole milk has at least 3.50% fat |
| Preheating, off its set point | ± 5 °C | `preheatTolC` | Sim assumption |
| Milk into the aseptic tank, at the warmest | 25 °C | `coolerMaxC` | Sim assumption: no warmer than the warehouse the packs stand in |
| Packs thrown out for a faulty seal | 0.5% | `packRejectMaxFrac` | Sim assumption: the model throws out 0.2% |
| Packs before a filler is judged | 1,000 | `packsJudgedFrom` | Sim assumption: H151 |
| Cups or cans before an average is judged | 100 | `fillsJudgedFrom` | Sim assumption: H151 |
| Yogurt mix, off its recipe | ± 0.1% | `yogurtMixTolPct` | Sim assumption |
| Fermenting | 41–43 °C | `fermentMinC`, `fermentMaxC` | [The P8 SOP](yogurt-sop-p8.md), step 5 |
| Stirred yogurt's end | pH 4.50–4.65 | `stirredPhMin`, `stirredPhMax` | The P8 SOP, step 6 |
| Yogurt leaving its cooler | 15–20 °C | `yogurtCoolerMinC`, `yogurtCoolerMaxC` | The P8 SOP, step 6B |
| Sugar syrup, at the coolest | 80 °C | `syrupMinC` | Sim assumption, under the 85 °C of [D35](#d35-the-condensed-milk-lines-process-defaults): hot enough to kill the yeasts that sugar brings along |
| Condensed milk as it is seeded | 30–35 °C | `seedMinC`, `seedMaxC` | [Dairy Processing Handbook, Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk) |
| The can store's air | 15–25 °C | `canStoreMinC`, `canStoreMaxC` | The same chapter |

- **Rules:**
  - **A reading is judged as it is shown:** 6.04 °C reads 6.0 °C and passes "at most 6 °C", 6.06 reads 6.1 and does not.
  - **A check is out of its limits** if one reading is, **within them** if one could be judged and none is out, and else **not judged yet**. A plant that stands or is being cleaned, or a batch that has only begun, is not a fault. The check can be written down so and made again later.
  - **The weights follow the EU's average rule** ([76/211/EEC](https://eur-lex.europa.eu/eli/dir/1976/211)): one cup or can may be a little light, and the checkweigher throws out what is far too light; the batch's average may not be under the label.
  - **The lab's word counts.** At check 11 the inspector passes or fails the batch that is next to be read: the same command, with the same result, as the buttons in the quarantine panel.
  - **A plant that runs as it should fails none of the 27** over a day, and every one of them can be judged at some time in it. Each fault scenario fails the checks it should and no other; the filler breakdown and the demand spike or late truck spoil no product, and fail none.
  - **Machines without a check** have a card too: what the machine does, in two or three lines, and up to three of its live values. 69 have one, so all 96 that can be walked up to say something.
- **Why:** where the model already diverts, holds or throws out by a limit, the check reads that same number, so the two cannot drift apart. Only what no model decides on needed a number of its own, and the two that are law are taken from the law.
- **What it changes:** `plant.json` schema 16 (`qa`, typed and checked in `src/contracts/qaConfig.ts`), new `src/data/walkMachines.json`, `src/ui/walk/checks.ts` and `round.ts`.

## D42. Khmer beside the English

- **Status:** Proposed
- **Date:** 2026-12-26
- **Review note:** none (the developer asked: "I want the Khmer version too can u?", and after trying it: "It work well but some technical words should not be translated."; [phase 34](agent-plan/phase-34-khmer.md))
- **Decision:** the whole app can be read in Khmer as well as in English, the 3D app and the Factory board alike.
  - **What is in Khmer:** everything on the screen and everything a screen reader says, but for the technical words: the bars, lists and panels, the names in the 3D view, the logs, the scenarios, the tours, the QA walk, About, the notes while something loads and when something fails.
  - **Technical words stay in English** inside the Khmer sentences: the names of the machines and their parts (Homogenizer, Holding tube, Filler), the steps of the process (Fermentation, Evaporation, Divert), and what the laboratory and the control room say (Batch, Quarantine, Set point, Vacuum). The [glossary](khmer-glossary.md#technical-words-that-stay-in-english) lists all 173, each with the Khmer it had before. Everyday words are in Khmer, and so are those that have long been written in Khmer letters: tank ធុង, pump ស្នប់, silo ស៊ីឡូ, pallet ប៉ាឡែត.
  - **What else stays in English:** the project's documents, the code, the `?debug` panel, the errors that only a developer meets, the print on the packs and the "QA" on the inspector's coat. So do the trade's abbreviations (UHT, CIP, pH), names (Elmar, Angelus, Let Report) and the signs of units (L/h, °C, bar).
  - **English is the source.** A text stands in the code or in `src/data` as it always did. Its Khmer stands in `src/i18n/km/`, one file for each part of the screen, as `"English": "Khmer"`: 1,745 texts there, 319 more for what the model writes, and the About text.
  - **The model stays in English.** It puts its numbers and names into a message as it writes it: "Filler A stopped: jam at the folding station". The screen matches the message against the patterns of `sim.json` ("Filler {0} stopped: {1}") and puts what stood in its places into the Khmer. So the snapshot, the recorded runs and every number stay as they were.
  - **The words** are in the [glossary](khmer-glossary.md), those in Khmer and those in English, with how to correct one.
- **Rules:**
  - **One English text has one Khmer.** Where Khmer needs two words, the English is made more exact. That changed two labels: a batch that is "Filling" now is "Being filled", and a crystallizing tank that is "Filling" now is "Filling up". The stage's name, "Filling", stays.
  - **Nothing is left out by accident.** The unit tests read every English text out of the code, the data and the two pages. They fail if one has no Khmer, if a Khmer text belongs to none, or if the two differ in a number or in a place for one.
  - **A technical word is one word everywhere.** The tests read the glossary's list. An English word that is not on it counts as left behind, and where the English names one that is, the Khmer must say it too. So a machine cannot have an English name in the 3D view and a Khmer one in the log.
  - **Numbers look the same in both languages,** 1,234.5 and not ១.២៣៤,៥, so that they can be compared with each other and with a machine's own screen.
  - **A report for Let Report** has its description in the viewer's language, as whoever signs it will read it. Its title, category, product and place are Let Report's own names and stay in English ([D18](#d18-reporting-a-fault-in-let-report)).
  - **Who reads English loads no Khmer,** but for the font of the one word on the button. The Khmer texts are a file of their own, 375 kB (93 kB compressed), which loads when somebody first asks for Khmer.
- **Why:**
  - With the English itself on the left, a reader of Khmer sees both side by side and can correct a line without reading any code. An invented name for each text (`panel.batch.released`) would have to be looked up.
  - An English text that changes loses its Khmer, and the tests say so. A name would still find the old Khmer, and nobody would notice that it now says something else.
  - The first version had a Khmer name for every machine. For most of them no Khmer source had been found, so the names were made up from what a machine does, and a reader had to guess which machine was meant. In English it is the word on the machine's own screen and in its manual.
- **Not settled:**
  - Which words are technical. The developer did not name them, so the list is our reading of the wish. A word moves from one list to the other by the glossary's own steps.
  - The rest of the Khmer. It was written from the English, with a dictionary for the biology. Nobody who works with milk in Khmer has read it.
- **What it changes:** new `src/i18n/` and `plan/khmer-glossary.md`; every text of `src/ui/`, `src/scene/` and `src/factory/` goes through it. The contracts stay at version 13 and `plant.json` at schema 16.

## D43. Choosing the language

- **Status:** Proposed
- **Date:** 2026-12-26
- **Review note:** none ([D42](#d42-khmer-beside-the-english))
- **Decision:**
  - **A button** beside Light and Dark, on both pages. It names the other language in that language, "ខ្មែរ" or "English": whoever reads only one of them must be able to find it.
  - **The language a page opens in** is the first of these that says one: the address (`?lang=km` or `?lang=en`, for a link to share), the viewer's last choice in this browser, the browser's own language if that is Khmer. Else it is English. Where the address says one, the links between the two pages say it too, so that whoever came by a Khmer link stays in Khmer. Since phase 36 the app also asks for the language when it opens ([D50](#d50-the-start-screen)).
  - **The plant runs on** when the language changes. The screen is built anew in the other language round what the viewer had: the stage and the batch picked, the set points, the trends so far, the QA round, a banner that was put away. On the Factory board the sign-in, the connection to Let Report, the machine picked and the view stay. Two things do not: a tour with captions ends (one with Dara goes on, [D47](#d47-his-words-and-his-voice)), and a machine note that was unfolded folds again.
- **Rules:**
  - **No word flashes up in the other language.** The language is known before the first text shows. Until the Khmer texts are there, the page shows a loading note in Khmer and no other words.
  - **If they cannot load,** the page opens in English, and the button can be pressed again.
  - **The page says which language it is in** (`<html lang>`), so that a screen reader speaks it in the right voice and the browser breaks its lines in the right places.
  - **Not during the walk or in the full view:** the title row with the button is put away there. The round goes on in the other language after leaving, changing it and going in again.
- **Why:** in a lesson somebody switches in the middle of a run, to look up what a word means. If the plant began again, the fault they were looking at would be gone.
- **What it changes:** new `src/ui/language.ts` and `pageText.ts`, an inline script in `index.html` and `factory.html`; `createHud` takes over what an earlier one kept (`HudState`).

## D44. Khmer letters on the screen

- **Status:** Proposed
- **Date:** 2026-12-26
- **Review note:** none ([D42](#d42-khmer-beside-the-english))
- **Decision:**
  - **The font** is Noto Sans Khmer in four weights, the clearest of five that were tried at 11 to 13 px on the dark panels. It ships with the app like the others, so no other site is asked for it. Latin words and numbers inside a Khmer text keep the app's own fonts.
  - **Room for the letters.** Khmer stacks its letters: vowels above, one or two small consonants below. Over the app's own Khmer texts they reach up to 1.0 of the font's size above the line and up to 0.6 below it, which is more than the font itself says. So text that can take two lines has them 1.6 apart (about 1.4 in English), and a box that cuts off what runs over takes in 0.5 below the line.
  - **No spaced letters and no capitals.** The small headings of the panels are set in spaced capitals in English. Spacing tears a Khmer letter from its vowel, and Khmer has no capitals; the Latin words among them keep their own.
  - **No hidden characters** between words. Khmer writes no spaces between them, but browsers know the language and break its lines at the right places.
- **Rules:**
  - **As much on the screen as in English:** the rail, the panel and the 3D view are as large at 1280 × 720 and at 1440 × 900, and the top bar takes one row from 1280 px on. For that the bar's words and buttons stand a little closer together in Khmer.
  - **Nothing cut off, nothing over anything else, nothing off the screen,** from a phone to a wide screen, as in English.
- **Why:** the letters were measured, not guessed. The font gives itself 0.89 above the line and 0.22 below; the tallest and the deepest of the nearly 33,000 letters in the app's Khmer texts need 1.0 and 0.6. Set as close as the English, two such letters one above the other would touch, and a box would cut the small consonants off.
- **What it changes:** new `src/styles/khmer.css`; `src/styles/fonts.css`; `@fontsource/noto-sans-khmer` 5.3.0 (SIL OFL 1.1, [licences](../assets/LICENSES.md#fonts-and-libraries-in-the-bundle)).

## D45. Dara, the tour guide

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none (the developer asked: "Nice I want to improve the translations and add a tour guide like boy come and explain as voice in Khmer and English."; [phase 35](agent-plan/phase-35-tour-guide.md))
- **Decision:** a boy leads the tours. He comes to each stage, shows its machines and explains them by voice, in English or in Khmer.
  - **Who he is:** Dara (ដារ៉ា, "star"), about ten years old and 1.38 m tall. He is dressed as a visitor must be in a dairy: a hair net under a cap, a white coat, a visitor's badge, closed shoes. The band of the cap has the red and white checks of a krama, the Cambodian scarf; a loose scarf may not go near the machines.
  - **His manners:** he greets with a sampeah, the palms together and a small bow, at the beginning of a tour and at its end. He looks at the viewer when he speaks, turns to a machine when he names it and shows it with an open hand, not with a finger. His mouth moves with his voice.
  - **He leads all three tours,** from the same "Tour" buttons as before. "Tour with Dara" over the 3D view starts the tour of the line that is open. (Since phase 36 Vina leads them unless the viewer picks him, and "Guided tour" has taken that button's place: [D49](#d49-vina-and-two-guides-to-choose-from), [D50](#d50-the-start-screen).)
  - **The captions stay,** two lines of text at each stage as before he came, for whoever would rather read. "Captions only" on his card turns to them, "Call Dara" on theirs back to him, at the same stage. The browser remembers which.
- **Rules:**
  - **He only looks,** like the QA inspector ([D39](#d39-the-qa-inspector-and-the-walk-through-the-plant)). Nothing of him reaches the model, so the plant and its recorded runs are as they were.
  - **He costs nothing until he is called.** His body, his words and his voice are files of their own, which load with the first tour.
  - **One body, one draw call:** 12,410 triangles in one mesh, moved by its joints. He walks with the inspector's legs at his own size.
- **Why:** a visit to a dairy begins with somebody who comes up to you and says hello. The camera alone showed the stages but not what to look at there, and its two lines of text stood far from the machine that they were about.
- **Not settled:** the name, the clothes and the age. They are our reading of "a boy".
- **What it changes:** new `src/scene/guide/`, `src/ui/guide/`, `src/ui/tours.ts` and `src/contracts/guide.ts`; the inspector's clothes and limbs moved into files that both share. The contracts stay at version 13 and `plant.json` at schema 16.

## D46. His places and the camera

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none ([D45](#d45-dara-the-tour-guide))
- **Decision:**
  - **52 places** (50 since phase 37: [D54](#d54-close-ups-and-soft-cuts)), one for each machine he shows, one to four at a stage. Each has its own view: he stands to one side of the picture, the machine on the other, both seen from his head to his knees. (Since phase 36 Vina has the same places and the same camera: [D49](#d49-vina-and-two-guides-to-choose-from).)
  - **At a new stage** the camera first shows the whole stage from afar, as before. Then it comes down to him, and he walks in.
  - **From machine to machine** he walks when the next place is near, up to 4.6 m, and the camera goes with him. To one further off the picture cuts, as in a film, and he walks the last steps into it. Nobody waits while a boy crosses a hall.
  - **The camera is the viewer's** the moment they turn it. He talks on. "Back to Dara" gives it back, and so does the next stage.
- **Rules:**
  - **He never stands in the way.** The floor at each place is free, and so is his path to it. No forklift, truck, pallet or belt crosses either at any time of a day.
  - **The picture leaves room for the card** at its foot and, in the full view, for the bar and the panel: he stands in the part that they leave free. (A tour from the start screen puts both away: [D51](#d51-a-tour-like-a-film).)
  - **The label of the machine he shows stays in the picture,** and never lies over his face. The other labels near him are put away.
  - **With motion reduced** (the browser's setting) he stands there at once, and the camera cuts and does not drift.
- **Why:** the places were computed from the plant's own shape, and the tests hold them to it, because a plant with 96 machines and moving pallets is too crowded to place 52 views by eye.
- **What it changes:** `src/scene/guide/shots.ts` holds the places, `guideMode.ts` the camera; `src/scene/world.ts` lets him have it.

## D47. His words and his voice

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none ([D45](#d45-dara-the-tour-guide))
- **Decision:**
  - **28 short talks,** a hello, one for each stage and a goodbye on each line: 98 lines of one or two sentences, for a listener who knows nothing of dairies. The numbers in them are the plant's own.
  - **Technical words are in English in his Khmer too** ([D42](#d42-khmer-beside-the-english)), so that what he says is what stands on the screen.
  - **His voice is recorded, not spoken by the browser.** Many browsers have no Khmer voice, and each that has one has another.
  - **It is made by a computer.** The speech model VoxCPM2 made a voice from a description, a cheerful boy of ten, and speaks every line in it, in both languages. It is no real person's voice, and nobody was recorded. The card says "AI voice", and About says how it was made.
  - **The card** lies under the picture like the words of a film: the sentence he says, how far the tour is, and buttons to go back, pause, go on, turn the voice off, change the language, go on without him, and stop. The arrows ← and → and the key P do the first three.
- **Rules:**
  - **Words, voice and mouth go together:** the sentence on the card, his lips and the machine he shows all follow the recording, wherever it is.
  - **The tour never stops for want of sound.** With the voice off, in a browser that lets none through, or when a recording does not come, he goes on in words, in the same time.
  - **In the other language he goes on with the same sentence.** The plant runs on meanwhile.
  - **The clock's keys stay the clock's:** Space pauses the plant, not him. (Not so on the full screen, where no clock is to be seen: [D51](#d51-a-tour-like-a-film).)
  - **A line that changes must be recorded again,** and the tests say which: each recording keeps a short code of the words it was made from ([how](../assets/guide/README.md)).
- **Why:**
  - A child listens to a child. And a voice in the viewer's own language reaches those who do not read quickly.
  - A recording sounds the same everywhere and can be checked before anyone hears it. Every line was heard by speech recognisers, two of them for the Khmer, and recorded again until the words came back.
- **Not settled:** how natural the Khmer sounds. A recogniser understands it; only a Khmer speaker can say whether a boy would speak so.
- **What it changes:** new `src/data/guide.json` (his words), `src/data/guideVoice.json` (when each sentence begins), `public/audio/guide/` (56 sound files) and `assets/guide/` (how they are made).

## D48. The Khmer read again

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none ([D45](#d45-dara-the-tour-guide): "I want to improve the translations")
- **Decision:** every Khmer text was read again beside its English, as a whole sentence and as a reader meets it on the screen. 102 of the 2,064 texts changed, and eight lines of About.
  - **Wrong words put right:** the forks of a forklift were table forks (សម) and are now its lifting arms (ដៃលើក). A refrigerated truck was spelled as a "far" one (ទូរ) and is now one with a cold box (ទូ).
  - **English turned into Khmer:** where a sentence followed the English word by word, it now says it as Khmer does. "Milk from the tankers waits in the silos" had it wait like a person; now it is kept there. A pallet that is "closed" is now a finished one.
  - **One word for one thing:** milk that is "too cool" is ក្ដៅមិនគ្រប់, "not hot enough", everywhere; a silo or a dock of a line's "own" is ដោយឡែក.
- **Rules:** those of [D42](#d42-khmer-beside-the-english) hold as before: the technical words stay in English, and each English text has one Khmer.
- **Why it can be trusted, and how far:** a language model that compares meanings across languages ([LaBSE](https://huggingface.co/sentence-transformers/LaBSE)) was given all 2,185 pairs, Dara's lines among them. The 209 pairs that stood out were read once more. None said something else than its English; three were made more natural.
- **Not settled:** as in D42, nobody who works with milk in Khmer has read it. A sentence can mean the right thing and still sound foreign.
- **What it changes:** `src/i18n/km/`; the [glossary](khmer-glossary.md).

## D49. Vina, and two guides to choose from

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none (the developer asked: "nice now i want to add when the open ask langue,then tour with VINA and VINA is girl after pick up some option when will show the FULL screen tour. is it good?"; [phase 36](agent-plan/phase-36-vina-and-the-start-screen.md))
- **Decision:** a girl, Vina, leads the tours. Dara ([D45](#d45-dara-the-tour-guide)) stays as the second choice.
  - **Who she is:** Vina (វីណា), as old and as tall as Dara. She has two buns behind the ears, a hair net and a soft white cap; the checks of its band are violet where his are red. With the white coat and the visitor's badge she wears a dark blue skirt, stockings and closed shoes.
  - **Her voice** was made the way his was ([D47](#d47-his-words-and-his-voice)): by a computer, from a description, "a warm and lively twelve-year-old girl". It is no real person's, and the card says "AI voice".
  - **What they share:** the words, the 52 places, the way they walk, greet and show a machine, and the card. Each says their own name.
  - **The viewer picks one** on the start screen ([D50](#d50-the-start-screen)). It is Vina until they pick Dara, and the browser remembers whom they picked.
- **Rules:**
  - **What holds for him holds for her** (D45 to D47): she only looks, nothing of her loads before she is called, and her words, voice and mouth go together.
  - **A tour loads one voice,** that of the guide who leads it.
- **Why:** the developer asked for her by name and did not ask for Dara to go. Whoever has met him finds him again, and a class can choose.
- **Not settled:** her clothes and her age, which are our reading of "a girl"; and how natural her Khmer sounds, as in D47.
- **What it changes:** `src/scene/guide/guideLooks.ts` holds what tells the two apart, and the rest of `src/scene/guide/` and `src/ui/guide/` serves both; `public/audio/guide/` has a folder for each; the view event `tour` names the guide. The contracts stay at version 13 and `plant.json` at schema 16.

## D50. The start screen

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none ([D49](#d49-vina-and-two-guides-to-choose-from): "when the open ask langue … after pick up some option")
- **Decision:** the app opens with two questions, one after the other. The plant already runs behind them.
  - **First the language:** Khmer and English side by side, each in its own letters, and Vina, who greets.
  - **Then the tour:** who leads it, and which line it visits: UHT milk, yogurt or condensed milk, each with its stages and its length. One of each is picked already, so one press is enough.
  - **"Start the tour"** opens it in full screen ([D51](#d51-a-tour-like-a-film)). **"Look around alone",** or Escape at either question, goes to the plant as it was before.
  - **When a tour is over** the second question comes back, "Where to next?", with the next line picked.
  - **"Guided tour"** over the 3D view asks the second question at any time, with the line picked whose stage is open. The "Tour" buttons in the stage list start at once, in the window, with the guide picked last.
- **Rules:**
  - **Every visit begins with it.** Only an address skips it: `?plant` opens the plant itself, for a bookmark and for the way back from the Factory board, and so do the developers' `?debug` and `?mock`. `?lang=km` or `?lang=en` answers the first question.
  - **Nobody waits for the plant.** The question is there first and the plant is built behind it. A tour started sooner begins when the plant stands.
  - **Before "Start the tour" three small pictures load,** 45 kB together, and nothing else of the guides.
  - **It can be answered with the keyboard alone and on a small phone,** where the buttons stay in sight while the choices scroll.
  - **An error is never hidden behind it:** if the plant cannot start, the question goes and the error shows.
- **Why:** whoever opened the app for the first time met 22 stages, a clock and gauges, and had to find two small buttons, one for the language and one for the tour. Now they are asked what a guide at the gate would ask: which language do you speak, and what would you like to see?
- **Not settled:** whether somebody who comes every day wants to be asked every time.
- **What it changes:** new `src/ui/start/` and `src/ui/guideChoice.ts`; `src/main.ts` opens with it; the Factory board's link back has `?plant`.

## D51. A tour like a film

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none ([D49](#d49-vina-and-two-guides-to-choose-from): "show the FULL screen tour")
- **Decision:** a tour that begins on the start screen fills the screen: the whole one where the browser gives it, else the whole window.
  - **The plant, the guide and the card with the words** are all that is on it, and one button, "Leave full view". The clock's bar, the stage's panel and the way into the QA walk are put away.
  - **Space pauses the guide,** for no clock is to be seen. ← → and P do what they do in the window. The plant's own keys rest, and the plant runs on.
  - **Escape goes back to the window,** where the tour goes on beside the stage list, the panel and the clock. Escape once more ends the tour and shows the whole plant.
  - **At its end** the screen stays full, and the app asks "Where to next?". Stopped before that, the tour leaves the viewer in the window, at the stage where they stopped.
- **Rules:**
  - **The full screen belongs to the page, not to the tour.** The language can be changed, or the captions can take over from the guide, and the screen stays full.
  - **A tour begun in the window stays there,** with everything round it, as before.
  - **What the browser refuses is done without:** an iPhone gives a page no full screen, and some browsers let no sound through. The tour goes on in the window, in words.
- **Why:** the first minutes are for looking and listening. The numbers are one Escape away, at the very stage that the guide speaks of.
- **What it changes:** the page has one full view, made before the HUD (`src/ui/fullView.ts`); `src/styles/full-view.css` and `guide.css` put the rest away. [D40](#d40-walking-the-cameras-and-the-full-view)'s full view and the QA walk are as they were.

## D52. The tour by day, with the building round it

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none (the developer asked: "so nice but improve voice and view."; [phase 37](agent-plan/phase-37-better-voice-and-view.md))
- **Decision:** while a guide leads, the 3D view shows the plant by day, whatever theme the page has, and the building stands round it.
  - **By day in the dark theme too.** The 3D view takes the light theme's colours as the tour begins and gives them back when it is over, each time in a soft fade. The bars, the panels and the card with the words keep the page's own theme.
  - **Walls, columns, a roof and its lamps** stand round the plant, as on the QA walk ([D39](#d39-the-qa-inspector-and-the-walk-through-the-plant)). They are there only while the camera is in the hall: the wide view of a stage is as open as before.
  - **A little haze:** what is far off in the hall is paler.
- **Rules:**
  - **Only a guided tour does this.** The whole plant from above, the tour in captions and the QA walk keep the page's theme.
  - **The colours are the light theme's own,** so a zone, a pipe or a lamp means the same by day.
- **Why:** the dark theme is for reading lamps and gauges over the plant, like a model on a table. Beside a guide the viewer stands in the plant, and there it was a girl in a dark room with nothing behind her. Visitors are shown round by day.
- **What it changes:** `src/scene/theme.ts` can hold the 3D view to the day; `src/scene/hall/shell.ts` is the walk's building, now for both.

## D53. Steel that shines and a polished floor

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none ([D52](#d52-the-tour-by-day-with-the-building-round-it))
- **Decision:** the light of the 3D view is made anew, in both themes.
  - **Steel mirrors a room:** long lamps under a roof, high windows, and dark bulks at eye level. The app draws this room once, as the 3D view opens. It is a hall like the plant's, not the plant itself.
  - **The floor of the hall is polished:** beside the guide or on the QA walk the viewer sees the machines, the lamps and the person again in it, dim and blurred.
  - **Under every machine lies a soft dark,** so none of them seems to float.
  - **What is brighter than white bends in softly** instead of being cut off. A white coat keeps its folds.
- **Rules:**
  - **The plant's colours stay as they are:** the soft curve begins at 72% of white and leaves everything below it alone.
  - **What costs much gives way.** The floor's mirror draws the hall a second time, so it is there only in the hall. Where the pictures come slower than 24 a second for a second or two, it goes off and stays off.
  - **Matte things take the room's light from a formula,** and only what shines looks the room up.
  - **Nothing loads for it:** no picture and no new library.
- **Why:** the plant is mostly stainless steel, and steel has hardly a colour of its own. It shows what stands round it, and in an empty scene it looked like grey plastic.
- **Not settled:** the frame rate on a real graphics card. It has only been measured in software, where a picture in the hall takes about half as long again as before.
- **What it changes:** new `src/scene/light.ts` (all of the light, out of `world.ts`), `src/scene/steel.ts` and `src/scene/hall/`; `floorGrid.ts` draws the floor's mirror and the dark under the machines.

## D54. Close-ups and soft cuts

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none ([D52](#d52-the-tour-by-day-with-the-building-round-it))
- **Decision:** a guided tour is filmed more like a film.
  - **Close-ups:** on 18 of the 98 lines the picture goes near to the machine that the guide speaks of, or to what comes out of it, while the guide talks on. With the next line it is the guide's again.
  - **Soft changes:** where the picture cuts, the one that goes fades out in less than half a second.
  - **The camera is never quite still.** It comes slowly nearer while the guide talks, and in a close-up it moves slowly past the machine.
  - **The guide stands nearer** to say hello and goodbye.
  - **50 places in place of 52** ([D46](#d46-his-places-and-the-camera)): the palletizer and the can seamer are shown in close-ups from the place before. Five other places are better ones, at 16 the camera is turned a little so that no column stands behind the guide's head, and at the can dock the guide now stands inside.
  - **The name over the machine is larger** where the view is wide.
  - **On a phone held upright** the lens is wider and the guide stands near the middle, so the machine stays in the picture beside them.
- **Rules:**
  - **First the guide, then the machine.** No stage begins with a close-up, and where the guide's hand shows the machine, the close-up waits until the hand has shown it.
  - **Nothing stands or drives between the camera and the machine,** at any time of a day. The tests hold every close-up to that, in every language and in both guides' time.
  - **No column of the building stands behind a guide's head,** where it would seem to grow out of it. The tests hold all 50 places to that, in a wide window, in an upright one and in between.
  - **With motion reduced** (the browser's setting) nothing fades and nothing moves: the picture changes at once.
- **Why:** the guide spoke of a homogenizer's pistons or of the can's seam, and the viewer saw a girl beside a machine as large as she is. A person on a tour would step up to it.
- **What it changes:** new `src/scene/guide/closeUps.ts` and `src/scene/fade.ts`; `"close"` on a line in `src/data/guide.json`; `closeUp` in what the screen tells the 3D view (`src/contracts/guide.ts`). The contracts stay at version 13 and `plant.json` at schema 16.

## D55. A clearer and more natural voice

- **Status:** Proposed
- **Date:** 2026-12-31
- **Review note:** none ([D52](#d52-the-tour-by-day-with-the-building-round-it))
- **Decision:** the voices of Vina and Dara stay the ones they are ([D47](#d47-his-words-and-his-voice), [D49](#d49-vina-and-two-guides-to-choose-from)), and all that they say sounds better.
  - **The weakest lines are recorded again.** Every line was rated by a program that guesses how natural speech sounds to a listener. Lines that sounded flat, broken or in a hurry were spoken again, and the best take of each was picked by that measure and by what the speech recognisers hear.
  - **The sound files keep the high tones** that make a voice clear: 48 kHz in place of 24, and 64 kb/s in place of 48.
  - **Every talk is finished in the same way.** The tones that make consonants clear come a little forward.
  - **They are about 5 dB louder,** near the loudness of a podcast, so that they can be heard on a phone and in a classroom.
- **Rules:**
  - **The words come first.** A take with a word that nobody would understand is never used, however natural it sounds.
  - **The words themselves are as they were,** and so is each guide's own voice: a take that sounds like another child is left out.
  - **The card still says "AI voice".**
  - **One language of one guide stays under 4.5 MB** (4 MB before), and a tour loads one talk at a time, as before.
- **Why:** in their first recordings some lines sounded as if a machine were reading, above all in Khmer, and all of them were quieter than other sound in a browser.
- **Not settled:** how it sounds to people. Programs have heard every line and no person has, and no Khmer speaker either.
- **What it changes:** `assets/guide/check.py` measures how natural a take sounds, `join.py` finishes the sound and `record.py` can work a line out more finely; new files in `public/audio/guide/`, and `src/data/guideVoice.json`. No code of the app changes for it.

---

← [Review](REVIEW.md) · [Hand calculations](hand-calculations.md) →

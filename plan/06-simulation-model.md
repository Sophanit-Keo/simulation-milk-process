[Index](README.md) · Part 6 of 11 · [Review](REVIEW.md)

# Simulation model

Run two coupled models: a fixed-step continuous model for stages 1–6 (litres, °C, bar) and an event-driven discrete model for stages 7–10 (packs, trays, pallets, batches), joined at the aseptic tank.

## How time works

- One sim clock with speed presets from ×1 to ×10,000: ×1 to watch the 4-second holding tube, ×10,000 to pass a 7-day quarantine in about a minute.
- The continuous model steps every simulated second, several steps per frame; above ×1,000 it steps every 10–60 s, since tank levels change slowly.
- The discrete model keeps an event queue sorted by time (filler fault, repair done, pallet full, incubation over, truck arrives) and runs every event due before each new frame.
- The model never touches Three.js. Each frame the 3D view reads a state snapshot and animates a sample of visual cartons, not every pack.

## Core formulas

Cream share to remix for 3.5% milk from 0.05% skim and 40% cream:

$$
x_{\text{cream}} = \frac{f_{\text{target}} - f_{\text{skim}}}{f_{\text{cream}} - f_{\text{skim}}} = \frac{3.5 - 0.05}{40 - 0.05} \approx 0.086
$$

Tank level per step, and holding time from tube volume and flow:

$$
V_{t+\Delta t} = V_t + (Q_{\text{in}} - Q_{\text{out}})\,\Delta t \qquad t_{\text{hold}} = \frac{V_{\text{tube}}}{Q}
$$

Sterilizing effect in the holding tube (t in seconds, T in °C), from the F0 and B\* reference values in the [UHT milk module](https://ebooks.inflibnet.ac.in/ftp04/chapter/uht-milk-and-milk-products/):

$$
F_0 = \frac{t_{\text{hold}}}{60} \cdot 10^{(T - 121.1)/10} \qquad B^{*} = \frac{t_{\text{hold}}}{10.1} \cdot 10^{(T - 135)/10.5}
$$

At 140 °C for 4 s this gives F0 ≈ 5.2 min and B\* ≈ 1.19, inside the targets. Divert when B\* at the holding-tube outlet falls below 1, which for a 4 s hold means below about 139.2 °C. A divert lasts 3 min, then an 80 min CIP and 30 min of sterilizing at 125 °C or more follow, so the UHT plant is out for 113 min ([H36](hand-calculations.md#counts-and-rates)).

> **Decided:** keep the 140 °C set point and cap display noise at ±0.3 °C, so noise alone never crosses the 0.78 °C margin. See [D4](DECISIONS.md#d4-divert-rule-and-display-noise).
>
> **Review note:** the 4 s hold (and with it the 139.2 °C limit) changes whenever the flow does. At 50% flow the hold is 8 s and the limit about 136.1 °C. See [R6](REVIEW.md#r6-holding-time).

Filler efficiency, as defined by [OEE.com](https://www.oee.com/calculating-oee/):

$$
\text{OEE} = \text{Availability} \times \text{Performance} \times \text{Quality}
$$

## Default settings

Temperatures are in the chart under [The UHT line at a glance](02-uht-line-at-a-glance.md), which also [lists them as text](02-uht-line-at-a-glance.md#chart-values-as-text). `src/data/plant.json` holds the same values, and the [decision log](DECISIONS.md) names the key for each one.

| Setting | Default | Basis |
|---|---|---|
| Raw-milk fat | 4.0% | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Raw-milk silo | 100,000 L, starts 60% full | Silos hold 30,000–250,000 L ([Tanks](https://dairyprocessinghandbook.tetrapak.com/chapter/tanks)); size and start level are sim assumptions ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Mixing tank | 10,000 L, starts 50% full | Batch tanks hold 250–10,000 kg ([Mixers](https://dairyprocessinghandbook.tetrapak.com/chapter/mixers)); start level is a sim assumption ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Raw-milk intake | A 25,000 L tanker unloads at 30,000 L/h whenever the silo falls below 40% | Sim assumption ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Mixing-tank level control | Holds its start level with a 10 min time constant; fills toward 80% while the UHT plant stops | Sim assumption ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Specific heat of milk | 3.9 kJ/(kg·K), litres counted as kilograms | Sim assumption between whole and skim milk ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Preheat and deaeration | 30 s lag to the preheat temperature; air 6% by volume in raw milk, 0.5% after the deaerator | 6% average after milking ([Deaerators](https://dairyprocessinghandbook.tetrapak.com/chapter/deaerators)); lag and 0.5% are sim assumptions ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| UHT plant capacity | 16,000 L/h | Direct plants run 2,000–45,000 L/h ([Long-life milk](https://dairyprocessinghandbook.tetrapak.com/chapter/long-life-milk)) |
| Fillers | 2 × 7,500 packs/h, 1 L | Below the 8,000/h maximum of the [A3/Flex](https://www.tetrapak.com/solutions/packaging/filling-machines/tetra-pak-a3flex) |
| Filler time between failures | Random (exponential), mean 8 h of running | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Filler repair time | 2 min + random (exponential), mean 12 min | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Filler breakdowns | Counted only while a filler runs; the random part of a repair shows as broken down, the 2 min fixed part as re-sterilizing | Sim assumption ([D14](DECISIONS.md#d14-phase-4-packs-to-trucks-defaults)) |
| Seal-check rejects | 0.2% of packs | Sim assumption ([D14](DECISIONS.md#d14-phase-4-packs-to-trucks-defaults)) |
| Homogenizer | 200 bar + 30 bar; outlet about 82 °C | 180–250 bar; second stage about 30 bar; 1 °C per 40 bar ([Homogenizers](https://dairyprocessinghandbook.tetrapak.com/chapter/homogenizers), [D5](DECISIONS.md#d5-homogenizer-outlet)) |
| Homogenizer power and globules | 82% efficiency; globules 3.5 µm raw, 0.8 µm at 200 bar, size ∝ (200 bar ÷ pressure)^0.6; creaming risk 0% at 1 µm or less, 100% at 2 µm | 68 kW drawn for 55.6 kW hydraulic; 3.5 µm to below 1 µm ([Homogenizers](https://dairyprocessinghandbook.tetrapak.com/chapter/homogenizers)); 0.8 µm, the exponent and 2 µm are sim assumptions ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Holding time | 4 s at full flow | Practical range 4–6 s ([Long-life milk](https://dairyprocessinghandbook.tetrapak.com/chapter/long-life-milk)) |
| UHT display noise | ±0.3 °C at most | Keeps B\* at 1.11 or more at 140 °C ([D4](DECISIONS.md#d4-divert-rule-and-display-noise)) |
| Stage 4 amber | B\* below 1.1 | Sim assumption, just under the lowest noisy B\* at 140 °C ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Steam latent heat | 2,200 kJ/kg, for steam injected (= water flashed off) and condenser load | Sim assumption between the steam-table values at 140 °C and 80 °C ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| UHT fault temperature | Falls to 135.5 °C | Sim assumption; diverts at 4 s and at 8 s hold ([D2](DECISIONS.md#d2-missing-defaults)) |
| Divert before cleaning | 3 min | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Reject tank | 6,000 L | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Aseptic tank | 20,000 L, starts 50% full | Sizes run 7,000–50,000 L ([Tetra Alsafe](https://www.machineryworld.com/wp-content/uploads/2020/11/pd10196_tetra_alsafe.pdf)) |
| Tank thresholds | UHT plant to 50% above 90% full, back to full flow below 60%; fillers stop below 150 L | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Filler restart | Starved fillers start again above 500 L | Sim assumption ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Sterile-air headspace | 2.0 bar when the tank is empty, rising with the level to 3.0 bar when full | 3.0 bar at most ([D9](DECISIONS.md#d9-other-open-values)); the rest is a sim assumption ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Cleaning | Full CIP 80 min; intermediate clean 30 min | CIP takes 70–90 min, AIC 30 min ([Long-life milk](https://dairyprocessinghandbook.tetrapak.com/chapter/long-life-milk)) |
| CIP lye temperature | 75 °C | Alkaline detergent for about 30 min at 75 °C in circuits with heated surfaces, UHT included ([Cleaning of dairy equipment](https://dairyprocessinghandbook.tetrapak.com/chapter/cleaning-dairy-equipment), [D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)) |
| Intermediate clean interval | Every 10 h of production | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Full CIP trigger | Only after a divert (B\* < 1): 3 min divert, 80 min CIP, then 30 min sterilizing at 125 °C or more; 113 min out | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| CIP programme | Pre-rinse 10 min at 45 °C, lye 30 min at 75 °C, rinse 5 min at 45 °C, acid 20 min at 70 °C, post-rinse 7 min and gradual cooling 8 min at 20 °C; 24,000 L/h | Steps, times and the 75 °C and 70 °C from the handbook's programme for heated surfaces ([Cleaning of dairy equipment](https://dairyprocessinghandbook.tetrapak.com/chapter/cleaning-dairy-equipment)); the rest sim assumptions ([D16](DECISIONS.md#d16-phase-7-cleaning-programmes)) |
| AIC programme | Water 5 min, lye 20 min, water 5 min, at the UHT set point | Sim assumption ([D16](DECISIONS.md#d16-phase-7-cleaning-programmes)) |
| CIP chemicals | Lye 1.5% sodium hydroxide (NaOH), acid 0.8% nitric acid (HNO₃), rinse water softened to 3 °dH | The handbook's NaOH at 0.5–2.0 wt%, HNO₃ at 0.5–1.5 wt% and rinse water at 2–4 °dH ([Cleaning of dairy equipment](https://dairyprocessinghandbook.tetrapak.com/chapter/cleaning-dairy-equipment)); the strengths within them are sim assumptions ([D23](DECISIONS.md#d23-the-cip-stations-chemicals-and-returns)) |
| Conductivity at 20 °C | Lye 70.9 mS/cm, acid 45.0, water 0.3, milk 4.8 | CRC Handbook, "Electrical conductivity of aqueous solutions", taken linearly (H120); milk the middle of its natural 4.0–5.5 mS/cm; the water a sim assumption ([D23](DECISIONS.md#d23-the-cip-stations-chemicals-and-returns)) |
| CIP circuit and returns | 600 L circuit, 65 mm bore; the return back to its tank above half the solution's conductivity, to drain below; post-rinse and cooling recovered to the water tank | Sim assumptions; the handbook switches the return at "a preset conductivity" and reuses the final rinse for the next pre-rinse ([D23](DECISIONS.md#d23-the-cip-stations-chemicals-and-returns)) |
| Boiler | 2,391 kJ raises 1 kg of steam at 150 psig from 93 °C feedwater; 85.7% efficient on natural gas, so 2,790 kJ of gas a kilogram | US DOE [Steam Tip Sheet #15](https://www1.eere.energy.gov/manufacturing/tech_assistance/pdfs/steam15_benchmark.pdf), Tables 1 and 2 ([D17](DECISIONS.md#d17-phase-8-steam-and-energy)) |
| Steam and energy | Steam heats what passes the injector to the holding-tube temperature: milk from the homogenizer outlet, or the cleaning and re-sterilizing circulation from the deaerator outlet; electricity is the homogenizer's; energy per tonne = (gas + electricity) ÷ raw milk drawn | Sim assumption, measured as BAT's indicator for dairies ([Decision (EU) 2019/2031](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32019D2031), BAT 21; [D17](DECISIONS.md#d17-phase-8-steam-and-energy)) |
| Batch | One filler for one 8-hour shift (60,000 packs, about 60 pallets); shifts start at 06:00, 14:00 and 22:00, the first on day 1 at 06:00 | Sim assumption ([D1](DECISIONS.md#d1-batch-size)) |
| QA samples | 1 pack per filler every 30 min, plus 2 after each stop | Sim assumption |
| Quarantine | 7 days at 55 °C (default) or 15 days at 30 °C | [Regulation 853/2004](https://www.legislation.gov.uk/eur/2004/853/annex/III/section/IX), [D9](DECISIONS.md#d9-other-open-values) |
| Microbial failure rate | 0.02% of packs | [UHT milk module](https://ebooks.inflibnet.ac.in/ftp04/chapter/uht-milk-and-milk-products/) |
| Pack, tray, pallet | 1 L; 12 packs; 84 trays | Sim assumptions |
| Batch change | The packer stops 2 min at each shift change, then catches up at up to 30% over its 8,000 packs/h rating | Sim assumption ([D9](DECISIONS.md#d9-other-open-values), [D14](DECISIONS.md#d14-phase-4-packs-to-trucks-defaults)) |
| Blocked batch | Kept in quarantine 1 day, then destroyed | Sim assumption ([D14](DECISIONS.md#d14-phase-4-packs-to-trucks-defaults)) |
| Shelf life | 6 months (182 days) | Six to nine months ([GEA](https://www.gea.com/en/stories/shelf-stable-milk-conscientious-convenience/)) |
| Truck | 22 pallets, one every 100 min (about 317 pallets a day) | About 24 t, within the 24–25 t payload of a 40 t truck ([D3](DECISIONS.md#d3-truck-payload)) |
| Truck loading | 20 min at one of 3 dock doors; with every door taken a truck waits in the yard | Sim assumption ([D14](DECISIONS.md#d14-phase-4-packs-to-trucks-defaults)) |
| Demand | Trucks only; a truck waits at the dock until enough stock is released | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Random seed | 81006 (mulberry32), so every run repeats | Sim assumption ([D2](DECISIONS.md#d2-missing-defaults)) |
| Sim clock | Day 8 at 06:00, ×10; 1 s steps, 10 s steps above ×1,000 | Sim assumption ([D8](DECISIONS.md#d8-clock), [D11](DECISIONS.md#d11-opening-state)) |
| Opening state | A week of history: 42 batches on hold (about 2,450 pallets) and 634 pallets of released stock | Sim assumption ([D11](DECISIONS.md#d11-opening-state)) |
| Steam dip (UHT temperature drop) | The outlet falls to 135.5 °C with a 15 s time constant; diverts 2.84 s after the trigger at full flow | Sim assumption ([D15](DECISIONS.md#d15-phase-5-fault-scenario-defaults)) |
| Filler breakdown from the menu | 60 min of repair, then 2 min re-sterilizing | Sim assumption ([D15](DECISIONS.md#d15-phase-5-fault-scenario-defaults)) |
| Sterile-air filter failure | Replaced after 2 h; batches filled meanwhile judged with a 5% chance per sample of a spoiled one | Sim assumption ([D15](DECISIONS.md#d15-phase-5-fault-scenario-defaults), [R10](REVIEW.md#r10-rare-qa-failures)) |
| Homogenizer pressure loss | Stage 1 at 50 bar for 1 h (creaming risk 84%); the sensory check blocks a batch at 50% risk or more | Sim assumption ([D15](DECISIONS.md#d15-phase-5-fault-scenario-defaults)) |
| Demand spike; late trucks | 12 extra trucks, one every 5 min; or no truck for 6 h 40 min, then the 4 due together | Sim assumption ([D15](DECISIONS.md#d15-phase-5-fault-scenario-defaults)) |

> **Decided:** a batch is one filler for one 8-hour shift ([D1](DECISIONS.md#d1-batch-size)), the eleven missing defaults are set ([D2](DECISIONS.md#d2-missing-defaults)), and a truck carries 22 pallets every 100 min ([D3](DECISIONS.md#d3-truck-payload)). Each stays Proposed until the developer approves it in the [decision log](DECISIONS.md). [Hand calculations](hand-calculations.md) lists the expected values QA tests against.

### Yogurt line

Stages 11–16, Line P8 ([plan 12](12-yogurt-line.md)), from the `yogurt` block of `plant.json` (schema 10). The decisions are [D25](DECISIONS.md#d25-the-yogurt-line-line-p8) and [D26](DECISIONS.md#d26-the-yogurt-lines-defaults), and the expected values H122–H125 are in [Hand calculations](hand-calculations.md#phase-15-the-yogurt-line). The UHT line's settings above keep their values.

| Setting | Default | Basis |
|---|---|---|
| Yogurt silo | 30,000 L, starts 60% full, raw milk at 4 °C, filled from the shared tanker bay | Silos hold 30,000–250,000 L ([Tanks](https://dairyprocessinghandbook.tetrapak.com/chapter/tanks)); SOP 1: ≤ 4 °C; the start level as for the milk's silo ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)); size a sim assumption |
| Mix line | 6,000 L/h, into a 6,000 L mix tank | Sim assumption: about a third of the UHT plant's 16,000 L/h; the tank an hour of mix |
| Mix recipe | 3.0% fat, 11.0% solids-not-fat from the milk's 8.7%, 0.3% stabilizer: 26.95 kg of 95% skim-milk powder a tonne, milk standardized to 3.09% fat (H122) | Handbook: dry matter 14–16% for yogurt ([Fermented milk products](https://dairyprocessinghandbook.tetrapak.com/chapter/fermented-milk-products)); SOP 2; the milk's SNF and the stabilizer are sim assumptions |
| Homogenization | 180 bar at 68 °C | SOP 3: 150–200 bar, 65–70 °C |
| Heat treatment | 92 °C held 300 s in a 500 L holding cell (H123); 99.2% of the β-lactoglobulin denatured, against an 85% target (H124) | SOP 4: 85–95 °C for 3–5 min; handbook 90–95 °C for about 5 min; Dannenberg & Kessler (1988); the target and the 4.0 g/L of β-lactoglobulin are sim assumptions |
| Divert (CCP) | Below 85 °C at the holding-cell outlet, or a hold under 180 s, into a 2,000 L reprocess tank | SOP 4's lower limits; the tank a sim assumption |
| Fermentation | 3 × 10,000 L tanks at 43 °C; pH from 6.6 to 4.55 in 4 h, toward a floor of 4.2; 4 h 16 min at 40 °C (H125); acidity 0.19% to 0.90% lactic acid | SOP 5–6: 41–43 °C, pH 4.50–4.65; the curve, its floor, the culture's 15/43/50 °C cardinal temperatures (Rosso et al., 1993) and the acidities are sim assumptions |
| Cooling and buffer | Stirred yogurt cooled to 18 °C into a 4,000 L P8 buffer; set mix may wait there 45 min; fruit dosed at 15% of the flow | SOP 6B: 15–20 °C; the buffer, the wait and the fruit share are sim assumptions |
| Line P8 | 125 g cups, 12 lanes at 30 cycles a minute (21,600 cups/h); fill 127 g, σ 1.0 g, rejected below 120.5 g or above 135 g | Developer's line; under-fill at the EU average-quantity T1 limit for 125 g (125 − 4.5 g); the rest sim assumptions |
| Sealing and checks | 200 °C, 1.0 s, 5.0 bar inside 180–220 °C, 0.8–1.2 s, 4–6 bar; 5 cups tested every 2 operating hours | SOP P8 step 5 and Part 3 |
| P8 hygiene | HEPA cabin at +25 Pa, stopping below +15 Pa; SIP at ≥ 121 °C for 20 min; ATP swab < 10 RLU; the wing's CIP lye 1.8% NaOH at 78 °C, acid 0.8% HNO₃ at 68 °C | SOP Part 3; the +25 Pa and the strengths within the SOP's ranges are sim assumptions |
| Cold chain | 24 cups a tray, 120 trays a pallet; set yogurt in the 43 °C warm room until pH ≤ 4.60; blast-chilled to ≤ 4 °C; cold room at 3 °C (2–4 °C), held 24–48 h; 28 days' shelf life; reefers of 26 pallets | SOP P8 step 7; the counts, the shelf life and the reefer load are sim assumptions, settled in phase 19 (H130–H133) |
| Product day | Plain stirred 06:00–14:00, strawberry stirred 14:00–22:00, plain set 22:00–06:00, on the shifts of [D1](DECISIONS.md#d1-batch-size), as P8 fills them; the next shift's product can be changed | Sim assumption ([plan 12](12-yogurt-line.md#product-plan), [D27](DECISIONS.md#d27-the-yogurt-line-live-stages-1114)) |
| Yogurt silo tanker | 20,000 L, called below 30%, unloading at the shared bay's 30,000 L/h while its UHT lane is free | Sim assumption ([D27](DECISIONS.md#d27-the-yogurt-line-live-stages-1114), H125a) |
| Heat treatment control | Outlet lags its set point by 30 s; a divert sends 3 min to the reprocess tank before the wing's CIP; the mix tank opens 50% full | Sim assumptions, as the UHT's ([D27](DECISIONS.md#d27-the-yogurt-line-live-stages-1114)) |
| Routing and buffer | Set mix to the buffer first, the rest of 6,000 L/h into the tanks; a tank emptied at 6,000 L/h, cleaned 45 min; the buffer filled to 90% (stirred) or held at 40% (set, 10 min level control) | Sim assumptions ([D27](DECISIONS.md#d27-the-yogurt-line-live-stages-1114), H125c) |
| Changeovers on P8 | A 15 min rinse before a stirred product; the wing's CIP (80 min) and P8's SIP (20 min) before set yogurt | Sim assumptions; the CIP and SIP from SOP Part 3 ([D27](DECISIONS.md#d27-the-yogurt-line-live-stages-1114)) |
| Wing CIP circuit | 12,000 L/h through 300 L; lye 84.2 mS/cm, acid 45.0 mS/cm at 20 °C | CRC Handbook, linear (H125b); the circuit a sim assumption ([D27](DECISIONS.md#d27-the-yogurt-line-live-stages-1114)) |
| P8 seal leaks | 1 cup in 10,000 inside the window; outside it rising with the distance out until every cup leaks half a window out | Sim assumption ([D28](DECISIONS.md#d28-line-p8-live-stage-15), H128) |
| P8 checks | Metal detector 1 cup in 200,000, vision 1 in 20,000 | Sim rates ([D28](DECISIONS.md#d28-line-p8-live-stage-15), H129) |
| P8 hygiene, run | HEPA +25 Pa ± 1.5 Pa over an hour; SIP run at 123 °C; a clean swab 4 RLU ± 50% | Sim assumptions inside SOP Part 3's limits ([D28](DECISIONS.md#d28-line-p8-live-stage-15)) |
| P8 magazines | 7,200 cups and 12,000 foils; topped up 4 min after they fall to 25% | Sim assumption ([D28](DECISIONS.md#d28-line-p8-live-stage-15), H126) |

| Warm room and chiller | 36 and 32 pallet positions; the chiller's air at −2 °C, a pallet's core cooling with a 1.2 h time constant | Sim assumptions ([D29](DECISIONS.md#d29-the-yogurt-cold-chain-live-stage-16), H131) |
| Cold room and dock | 360 positions; 3 dock doors; a reefer called for a load of 26 released pallets (or the oldest at 42 h), backing up in 30 min and loading in 20 | Sim assumptions ([D29](DECISIONS.md#d29-the-yogurt-cold-chain-live-stage-16), H132, H133) |

> Since phase 17 stages 11–14 run live ([D27](DECISIONS.md#d27-the-yogurt-line-live-stages-1114)), since phase 18 Line P8 ([D28](DECISIONS.md#d28-line-p8-live-stage-15)), and since phase 19 the cold chain ([D29](DECISIONS.md#d29-the-yogurt-cold-chain-live-stage-16)): the yogurt line runs from silo to reefer.

### Condensed milk line

Stages 17–22 ([plan 13](13-condensed-milk-line.md)), from the `scm` block of `plant.json` (schema 15). The decisions are [D34](DECISIONS.md#d34-the-sweetened-condensed-milk-line)–[D38](DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications), and the expected values H139–H147 are in [Hand calculations](hand-calculations.md#phase-32-the-condensed-milk-line). The other two lines' settings above keep their values.

| Setting | Default | Basis |
|---|---|---|
| Milk and its silo | 60,000 L at 4 °C, starts 60% full; a 25,000 L tanker called below 50% on a lane of its own, 30,000 L/h; standardized to 3.51% fat (H139) | Silos hold 30,000–250,000 L ([Tanks](https://dairyprocessinghandbook.tetrapak.com/chapter/tanks)); the tanker as the UHT line's ([D13](DECISIONS.md#d13-phase-3-liquid-line-defaults)); size and thresholds sim assumptions ([D35](DECISIONS.md#d35-the-condensed-milk-lines-process-defaults)) |
| Recipe | 8.2% fat, 20.3% solids-not-fat, 45.5% sugar: 74% total solids, 1.3 kg/L | The American standard, 8/20/45 ([Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk)), a little over Codex's 8% fat and 28% milk solids ([CXS 282-1971](https://www.fao.org/input/download/standards/173/CXS_282s.pdf)) |
| Sugar and syrup | A 60,000 kg silo, starts 60% full; 24,000 kg deliveries called below 40%; a 65% syrup at 85 °C | Sim assumptions ([D35](DECISIONS.md#d35-the-condensed-milk-lines-process-defaults)) |
| Forewarming | 115 °C for 90 s, into the evaporator at 70 °C | 110–120 °C for 1–2 min, then about 70 °C ([Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk)) |
| Evaporator | 14,000 kg/h of milk to 6,000 kg/h of condensed milk, in three effects at 70, 65 and 60 °C, the syrup joining the second; 0.13 kg of steam a kilogram of water; cleaned for 3 h after 20 h | 65–70 °C at most, syrup halfway; three effects with a thermocompressor, 0.13 ([Evaporators](https://dairyprocessinghandbook.tetrapak.com/chapter/evaporators)); the rate, the run and the clean are sim assumptions |
| Sugar ratio | 62.5–64.5%: milk goes forward from 73.05% to 74.72% total solids (H140) | [Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk) |
| Flash cooling and seed | To 30 °C at once; 0.05% of lactose ground to 1.7 µm; crystals of 9.3 µm (H141), smooth up to 10 µm | Seeded at 30–35 °C with about 0.05%, largest crystals 10 µm ([Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk)); the seed's size a sim assumption |
| Crystallizing tanks | 4 × 30,000 kg, cooled to 18 °C; ready when 95% has settled, 6.8 h after a tank is full (H142); rinsed for 30 min | 18 °C ([Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk)); the tanks and the times are sim assumptions |
| Elmar filler | 14 pistons, 69.85 mm bore, 79.9 mm of a 152.4 mm stroke; 12,600 cans/h, 15 rpm (H143) | The [RPE-514](https://www.fraingroup.com/manufacturers/elmar-votator-industries/)'s data sheet; the rate a sim assumption within its 50–300 a minute ([D36](DECISIONS.md#d36-the-elmar-filler-and-the-angelus-seamer)) |
| Fill weight | 397 g cans filled to 398 g, σ 1.28 g; thrown out under 385 g and over 411 g; 1 can in 2,000 light | Under: the EU's 3% for 300–500 g ([76/211/EEC](https://eur-lex.europa.eu/eli/dir/1976/211)); σ from an Elmar sheet's 0.1 fl oz; the rest sim assumptions |
| Angelus seamer | 6 heads, 35 rpm; seams looked at every 30 min and cut open every 4 h; overlap 55% or more, tightness 70% or more (H144) | The [60L](https://www.bwpackaging.com/products/can-seaming/angelus-can-seaming-machines/angelus-legacy-series-model-60l); [21 CFR 113.60](https://www.law.cornell.edu/cfr/text/21/113.60); [BW Packaging](https://www.bwpackaging.com/blog/before-the-line-stops--7-seam-measurements-every-canning-operation-should-monitor); the seam's dimensions are sim assumptions |
| Can and lid supply, clean | 9,600 cans and 6,000 lids, topped up 4 min after they fall to 25%; the canning line cleaned from 05:00 to 06:00 | Sim assumptions ([D36](DECISIONS.md#d36-the-elmar-filler-and-the-angelus-seamer)) |
| Trays, pallets, store | 24 cans a tray, 96 trays a pallet (H145); 800 places at 20 °C; a shift's batch held 5 days; 365 days' shelf life | 15–25 °C ([Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk)); yeast and mould plates, 5 days at 25 °C ([ISO 6611](https://www.iso.org/standard/40473.html)); the rest sim assumptions ([D37](DECISIONS.md#d37-trays-pallets-and-the-can-store)) |
| Trucks | 22 pallets, oldest batch first; one at a time, 30 min to back up, 20 min to load | [D3](DECISIONS.md#d3-truck-payload)'s load, [D29](DECISIONS.md#d29-the-yogurt-cold-chain-live-stage-16)'s times |
| Opening state | Running at 06:00: one tank feeding, one crystallizing, one filling, one empty; 15 batches on hold (635 pallets) and one released | Sim assumption ([D38](DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications), H147) |

### The QA walk's limits

The round of the QA walk ([D41](DECISIONS.md#d41-the-qa-round-and-its-limits)) judges what the model makes against the model's own limits. Those that no model needs are in the `qa` block of `plant.json` (schema 16). Nothing in the model reads them.

| Limit | Default | Basis |
|---|---|---|
| Raw milk | At most 6 °C | [Regulation (EC) 853/2004](https://www.legislation.gov.uk/eur/2004/853/annex/III/section/IX) |
| Whole milk's fat | At least 3.5% | [Regulation (EU) 1308/2013](https://www.legislation.gov.uk/eur/2013/1308/annex/VII/part/IV/division/III) |
| Preheating; the UHT cooler | 80 ± 5 °C; at most 25 °C | Sim assumptions |
| Packs thrown out for their seals | At most 0.5% of a filler's, from 1,000 packs on (H151) | Sim assumptions |
| Average weight of a batch | Not under the label, from 100 cups or cans on (H151) | [76/211/EEC](https://eur-lex.europa.eu/eli/dir/1976/211); the 100 a sim assumption |
| Yogurt mix | The recipe ± 0.1% | Sim assumption |
| Fermenting; stirred yogurt's end; the yogurt cooler | 41–43 °C; pH 4.50–4.65; 15–20 °C | [The P8 SOP](yogurt-sop-p8.md), steps 5, 6 and 6B |
| Sugar syrup | At least 80 °C | Sim assumption |
| Seeding; the can store | 30–35 °C; 15–25 °C | [Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk) |

## KPIs on screen

- Liquid line: UHT throughput (L/h), F0 and B\*, litres diverted, aseptic tank level (%).
- Filling and packing: packs per hour and OEE per filler, trays and pallets made.
- QA and warehouse: batches on hold, released and blocked; pallets in stock; days of cover; order fill rate; trucks shipped.
- Condensed milk (phase 32, while one of its stages is selected): condensed milk and sugar (kg/h), the sugar ratio and total solids (%), crystal size (µm), cans per hour and made, pallets on hold, trucks shipped.
- Energy (phase 8, in the stage 4 panel): steam to the injector (kg/h), the boiler's gas (kW) and the energy since the plant opened per tonne of raw milk (kWh/t); regeneration (%) in the stage 2 panel.

## Fault scenarios

| Scenario | Trigger | Plant reaction | What the viewer sees |
|---|---|---|---|
| UHT temperature drop | Steam supply dips, B\* < 1 at the holding-tube outlet | Divert to reject for 3 min, then CIP 80 min and sterilize 30 min at 125 °C or more (113 min out); fillers drain the tank | Valve light turns red, steam at the injector sputters, reject tank fills, tank level falls |
| Filler breakdown | Random, from time between failures, or from the menu | Tank level rises; at high level the UHT plant drops to 50% | Filler lamp red, carton flow stops, level climbs |
| Sterile-air filter failure | Manual trigger | Process deviation; tank contents put on hold | Tank lamp amber, batch marked for investigation, its lamp blinking in quarantine |
| Failed incubation | Sample fails (chance rises after a filter failure), or from the menu | Batch blocked, pallets pulled for destruction | Pallet lamps in quarantine turn red |
| Homogenizer pressure loss | Manual trigger | Creaming-risk score rises; QA sensory check fails days later | Gauge needle drops, delayed QA failure |
| Demand spike or late truck | Manual | Stock runs down, or the dock backs up | Rack fill colours change, trucks queue in the yard |

Every scenario starts from the **Scenarios** menu in the top bar, which also resets them; a banner over the 3D view and the scenario log say what happened and why. The scripts, with their expected values and timings, are [H104–H110](hand-calculations.md#phase-5-scenario-scripts), and their keys [D15](DECISIONS.md#d15-phase-5-fault-scenario-defaults).

> **Review note:** at 0.02% per pack, a random failed incubation shows up only about once every 50 simulated days, so demos will rely on the manual trigger. See [R10](REVIEW.md#r10-rare-qa-failures).

---

← [5. Plant layout & 3D assets](05-layout-and-3d-assets.md) · [7. Tech stack & architecture](07-tech-stack-and-architecture.md) →

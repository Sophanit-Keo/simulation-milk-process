[Index](README.md) · Part 13 · [Review](REVIEW.md)

# The sweetened condensed milk line

Add a third product to the teaching plant: sweetened condensed milk (SCM) in cans of 397 g. Fresh milk and sugar syrup are boiled down under vacuum, seeded so that the lactose settles as crystals too small to feel, filled on an **Elmar** rotary piston filler and closed on an **Angelus** can seamer. The line runs as six new stages, 17–22, on the same clock as the other two, in a hall of its own.

The developer asked for the line with an "Anglus Elmar" filling machine. No single machine of that name was found: Elmar makes rotary piston fillers and Angelus makes can seamers, and a can line couples one of each. So the plan reads it as that pair ([D36](DECISIONS.md#d36-the-elmar-filler-and-the-angelus-seamer)).

The other lines' stages, numbers and tests do not change. The decisions are [D34](DECISIONS.md#d34-the-sweetened-condensed-milk-line) (scope, stages, layout), [D35](DECISIONS.md#d35-the-condensed-milk-lines-process-defaults) (process), [D36](DECISIONS.md#d36-the-elmar-filler-and-the-angelus-seamer) (filler and seamer), [D37](DECISIONS.md#d37-trays-pallets-and-the-can-store) (store) and [D38](DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications) (opening state, what is left out). It was built in one phase, [32](agent-plan/phase-32-condensed-milk-line.md).

## The line at a glance

```mermaid
flowchart LR
  M[Raw milk 4 °C<br/>own silo] --> S17[17 Standardize the milk<br/>dissolve the sugar]
  G[Sugar silo] --> S17
  S17 -- milk 3.51% fat --> S18[18 Forewarm 115 °C × 90 s<br/>evaporate in three effects]
  S17 -- 65% syrup, 85 °C, into effect 2 --> S18
  S18 -- "74% solids, sugar ratio 62.5–64.5%" --> S19[19 Flash cool 60 → 30 °C<br/>seed with fine lactose]
  S18 -- out of its limits --> S18
  S19 --> S20[20 Crystallize in 4 tanks<br/>cool to 18 °C]
  S20 --> S21[21 Elmar piston filler<br/>Angelus can seamer<br/>checkweigher, seam bench]
  C[Empty cans<br/>sterilized] --> S21
  S21 --> S22[22 Trays, pallets,<br/>5 days on hold] --> T[Truck]
```

**What keeps it.** Nothing sterilizes the milk once it is canned. The sugar binds its water so that microbes cannot grow: the "sugar ratio", sugar as a share of sugar and water together, must be at least 62.5%. Over 64.5% the sugar itself may crystallize ([Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk)). So the evaporator's end point is the line's critical limit, and the milk goes round again while it is outside. The forewarming kills what the raw milk brought; the clean filler, the sterile cans and the tight seam keep new yeasts and moulds out.

## Stage research 17–22

### 17. Milk standardization & sugar syrup

- **Real process:**
  - The fat and the solids-not-fat (SNF) of the milk are set so that the finished product meets its standard. The American standard is 8% fat, 20% SNF and 45% sucrose; the British 9%, 22% and 43.5% ([Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk)). Codex asks for at least 8% milk fat and 28% milk solids ([CXS 282-1971](https://www.fao.org/input/download/standards/173/CXS_282s.pdf)).
  - The sugar goes in dry before the heat treatment, or as a syrup in the evaporator. The syrup must itself be heat-treated: sugar carries osmophilic yeasts, which grow where others cannot ([INFLIBNET](https://ebooks.inflibnet.ac.in/ftp04/chapter/technology-of-concentrated-milk-products-evaporated-milk-sweetened-condensed-milk/)).
- **In the plant:** the line has its own 60,000 L milk silo and its own tanker lane, a separator, a small tank of standardized milk, a 60,000 kg sugar silo filled by road tanker, and a syrup tank.
- **3D:** both silos with level gauges; the separator and the pumps, whose fans turn while milk runs; a screw conveyor from the sugar silo to the syrup tank, which has steam-jacket bands.
- **Simulate:**
  - the milk, the cream and the syrup by mass balance (H139);
  - both silos' levels, their tankers and what is left to unload.

### 18. Forewarming & evaporation

- **Real process:**
  - The milk is held at 110–120 °C for 1–2 min, then cooled to about 70 °C. That kills yeasts, micrococci and mould spores, inactivates enzymes such as lipase, and largely sets the product's colour and viscosity.
  - It boils under vacuum in a falling-film evaporator, at 65–70 °C at most. The vapour of one effect heats the next. Three effects with a thermocompressor take 0.13 kg of steam per kilogram of water ([Evaporators](https://dairyprocessinghandbook.tetrapak.com/chapter/evaporators)).
  - The syrup joins about halfway through. Sugar added early makes the milk brown and thicken in store.
  - The end point is judged by the density.
- **3D:** the forewarmer's three rows of tubes in the colours of 65, 115 and 70 °C; three calandrias, each with its separator and vapour duct, the first with its thermocompressor; the condenser and its vacuum pump; gangways and a ladder; sight glasses that go from white to cream; a density meter whose lamp says whether the milk goes forward.
- **Simulate:**
  - the total solids after each effect, and the outlet's as it follows its set point;
  - the sugar ratio and its two limits (H140);
  - the five modes: production, starting, recirculating, standing by, cleaning;
  - steam and gas (H146).

### 19. Flash cooling & lactose seeding

- **Real process:** the milk holds far more lactose than it can keep dissolved once cold. Left alone, the lactose would settle as large crystals that feel like sand. So the milk is cooled at once, to about 30–35 °C, seeded with about 0.05% of finely ground lactose, and stirred hard: many small crystals grow instead of a few large ones. The largest should be 10 µm.
- **3D:** the flash cooler, a small vacuum vessel with a sight glass and temperature strips on its inlet and outlet; the seed doser, whose piston strokes as it doses.
- **Simulate:** the lactose in the water, the share that will settle, and the size the crystals will reach from the seed's dose (H141).

### 20. Lactose crystallization

- **Real process:** the seeded milk is cooled on to 18 °C in tanks with a very robust agitator. About three quarters of the lactose settles.
- **3D:** four jacketed tanks, each with an agitator that turns while it holds milk, a panel with two bars (how full, how far crystallized) and a lamp.
- **Simulate:** each tank's level, temperature, crystallized share, crystal size and time to ready; the rota of filling, crystallizing, feeding the filler and rinsing (H142).

### 21. Canning: the Elmar filler and the Angelus seamer

The cans come on pallets, are set down a layer at a time, sterilized, filled, closed, weighed and labelled.

| Station | What it does | Simulated as |
|---|---|---|
| Depalletizer | A magnet sets down a layer of 200 empty cans | The can supply; a refill event |
| Can sterilizer | A tunnel the open cans ride through | On with the line |
| Elmar rotary piston filler | 14 pistons draw the milk from the bowl and push it into the can under them: a measured volume, however thick the milk | Turns, stroke and fill weight (H143) |
| Angelus seamer | A lid is set on each can; six heads roll cover and body into a double seam, a first roll under the flange, a second to iron it tight | Turns; the seam's height, hooks, overlap and tightness (H144) |
| Checkweigher | Pushes light and heavy cans into the reject bin | Rejects counted against the limits |
| Labeller | Two reels wrap a label round the can | On with the line |
| Seam bench | A can from each head cut open every 4 h, its seam measured | The teardown; a failed one stops the line and holds its cans |

- **The machines' numbers:**
  - **Elmar RPE-514** ([Frain](https://www.fraingroup.com/manufacturers/elmar-votator-industries/)): 14 heads on 6¼ in centres, 2¾ × 6 in pistons, ½ in nozzles, 50–300 containers a minute, a worm screw and a star wheel to feed them. Elmar's sheets state an accuracy of 0.1 fl oz and "no container / no fill".
  - **Angelus 60L** ([BW Packaging](https://www.bwpackaging.com/products/can-seaming/angelus-can-seaming-machines/angelus-legacy-series-model-60l)): six seaming stations, 175–500 cans a minute, cans 50.8–108 mm across and 38.1–196.9 mm tall, a transfer chain with a can every 152.4 mm, "no can / no cover feed", and a drive that turns the filler.
  - **The can** ([Nestlé Professional](https://www.nestleprofessional.co.uk/dessert-ingredients/carnation-condensed-milk-397g)): 397 g, 75 mm across and 83 mm tall.
- **Why the cans are filled full:** moulds need the air of the headspace. A large one lets them grow into "buttons" ([CFIA](https://inspection.canada.ca/en/preventive-controls/dairy-products/dairy-processors/formulation-and-processing-controls), [agriculture.institute](https://agriculture.institute/?p=5289)).
- **3D:** every station above, with its parts moving at the sim's rate: 3.5 cans a second at ×1. The filler's pistons go round with the cans and stroke as far as the sim says; the seamer lifts each can, first roll then second; the seam bench has a saw, a camera and a screen with a bar per head. In the daily clean the filler's barrels are out.

### 22. Trays, pallets & the can store

- **Real process:** cans are packed 12 or 24 to a tray and palletized. Condensed milk is not sterile and is not heated in its can, so a batch is held until its yeast and mould plates are read, 5 days at 25 °C ([ISO 6611](https://www.iso.org/standard/40473.html)). It keeps at 15–25 °C; the warmer the store, the faster it thickens.
- **3D:** a tray packer (6 × 4 cans), a gripper palletizer (8 trays a layer, 12 layers), a rack with its stacker crane, a release bench with an incubator and plates and a lamp per batch, and a dock with a truck that is loaded pallet by pallet.
- **Simulate:** trays, pallets and batches from the cans; each batch's hold and release; the store's places; the truck's call, arrival and loading (H145).

## How it joins the existing plant

| Thing | Shared or new |
|---|---|
| Clock, speeds, "Next event", log | Shared |
| Tanker bay | New: the shared bay has no time left for a third line ([D34](DECISIONS.md#d34-the-sweetened-condensed-milk-line)) |
| Boiler | Its figures are shared ([D17](DECISIONS.md#d17-phase-8-steam-and-energy)); this line's steam and gas are counted and shown on their own |
| Store and dock | New: an ambient store of its own, one door, facing east |
| Shifts and batches | The plant's grid: 06:00, 14:00 and 22:00 ([D1](DECISIONS.md#d1-batch-size)) |
| Stage rail, info panel, KPI strip, tour | Extended: a third group, five cards of its own, a tour of stages 17–22 |
| Fault scenarios | None yet: a later phase |
| Factory board (phases 9–10) | Unchanged |

## Floor plan

The hall is a row south of the quarantine and the packaging hall, running west to east like the milk, between them and the lane the UHT trucks leave by. The rectangles are in `src/scene/layout.ts`, and the machines' places in `src/scene/equipment/scm/layout.ts` (x along the flow, z from north, −, to south):

| Zone (`ZoneId`) | Stages | x (m) | z (m) | Contents |
|---|---|---|---|---|
| `scmProcess`: SCM process hall | 17–20 | −11 to 11.5 | 22 to 37 | Milk silo, separator, sugar silo, syrup tank, forewarmer, evaporator, flash cooler, seed doser, four crystallizing tanks |
| `scmCanning`: Canning hall | 21 | 12.5 to 23 | 22 to 34 | Depalletizer, can sterilizer, Elmar filler, Angelus seamer, checkweigher, labeller, seam bench |
| `scmStore`: Can store | 22 | 24 to 32 | 22 to 37 | Tray packer, palletizer, rack and crane, release bench, dock |

- **The names behind the row.** The overview looks north over the hall at the names of the quarantine and the packaging hall. So whatever stands in front of a name keeps its back edge south of z 22.6 m plus 0.9 m for each metre of its height, and the tall machines stand to the south.
- **The canning hall ends 3 m short** of its neighbours, so that its name stands on a line of its own.
- **The overview** looks 4 m further south than before (its target at z 0) and from at least 114 m, so that all three rows, their names and the legend show at 1280 × 720, 1440 × 900 and 1920 × 1080.

## Risks & simplifications

- **Risk: a third line changes the other two.** It is stepped last, shares no stock and no random stream, and queues no events. The recorded fixtures and a test compare the other two lines number by number.
- **Risk: performance.** The hall must fit the overview's budget of about 350 draw calls, which the plant already filled. So everything that stands still in it is one mesh, everything that moves a second, and its pipes share the yogurt line's: three draw calls, with the hall's shadow ([baseline](../tests/perf/baseline.md)).
- **Risk: the screen.** Twenty-two stages do not fit the rail at 1280 × 720. The rail opens as many lines as fit and folds the rest.
- **Simplified:** the full list is in [D38](DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications). The main ones:
  - the lactose settles at a fixed rate, whatever the seed;
  - viscosity, browning and age thickening are described, not computed;
  - every batch passes its release tests;
  - one product in one can.

## Sources

What each page is used for. "Sim assumption" in the decisions marks every number that none of them gives.

- **Process:**
  - Tetra Pak Dairy Processing Handbook: [Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk) (recipe, sugar ratio, heat treatment, seed, crystals, storage) and [Evaporators](https://dairyprocessinghandbook.tetrapak.com/chapter/evaporators) (effects, steam)
  - INFLIBNET: [Technology of concentrated milk products](https://ebooks.inflibnet.ac.in/ftp04/chapter/technology-of-concentrated-milk-products-evaporated-milk-sweetened-condensed-milk/) (forewarming, syrup, late sugar, seeding)
  - agriculture.institute: [Condensed milk](https://agriculture.institute/?p=5289) (crystal size, headspace, defects in store)
  - Canadian Food Inspection Agency: [Formulation and processing controls](https://inspection.canada.ca/en/preventive-controls/dairy-products/dairy-processors/formulation-and-processing-controls) (the sugar ratio; why the product is not sterile)
  - Codex Alimentarius: [CXS 282-1971](https://www.fao.org/input/download/standards/173/CXS_282s.pdf) (minimum fat and milk solids)
  - Density: [Hunziker, *Condensed Milk and Milk Powder* (1920)](https://distantreader.org/stacks/trust/uc2/uc2_ark+=13960=t53f4nk9x.txt), 1.28–1.30; [FSANZ](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities), 1.29
- **Filling and seaming:**
  - [Elmar rotary piston fillers](https://www.fraingroup.com/manufacturers/elmar-votator-industries/) at Frain, a machinery dealer; condensed milk is listed for this kind of filler in general, not for Elmar's, at [making.com](https://making.com/equipment/rotary-piston-fillers-for-pumpable-products)
  - [Angelus 60L](https://www.bwpackaging.com/products/can-seaming/angelus-can-seaming-machines/angelus-legacy-series-model-60l) and [seam measurements](https://www.bwpackaging.com/blog/before-the-line-stops--7-seam-measurements-every-canning-operation-should-monitor), BW Packaging
  - [21 CFR 113.60](https://www.law.cornell.edu/cfr/text/21/113.60) (how often seams are checked) and [Peco: can seam defects](https://www.peco-inspx.com/can-seam-defects/) (tightness)
  - [Directive 76/211/EEC](https://eur-lex.europa.eu/eli/dir/1976/211) (how far a pack may weigh under its label)
- **Store:** [ISO 6611](https://www.iso.org/standard/40473.html) (yeast and mould counts); [the 397 g can](https://www.nestleprofessional.co.uk/dessert-ingredients/carnation-condensed-milk-397g)
- **Seen only as search results, not read:** the crystallizing times of [US patent 5,766,666](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5766666) and the [University of Guelph](https://books.lib.uoguelph.ca/dairyscienceandtechnologyebook/chapter/concentrated-and-dried-dairy-products/)

---

← [12. The yogurt line](12-yogurt-line.md) · [Decisions](DECISIONS.md) →

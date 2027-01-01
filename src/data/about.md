# About this model

This is a teaching simulation of one UHT milk plant, from the raw-milk silo to the truck, and of two lines beside it: cup yogurt (stages 11–16) and sweetened condensed milk in cans (stages 17–22). The liquid line (stages 1–6) steps in litres, degrees and bar; packs, pallets and trucks (stages 7–10) run as discrete events. It shows how the stages depend on each other: what the buffer tank absorbs, when the plant must divert, how a fault travels down the line. It is not a design tool and does not predict the output of any real plant.

## A mix of plant types

The model is a direct UHT plant: steam heats the milk to about 140 °C, a holding tube keeps it there for about 4 s, and a flash vessel boils off the water the steam added. It borrows from indirect plants twice:

- The homogenizer sits before UHT, as in the course's stage order. Direct plants with flash cooling usually homogenize aseptically after the flash vessel ([Homogenizers](https://dairyprocessinghandbook.tetrapak.com/chapter/homogenizers)).
- The UHT plant drops to 50% flow when the aseptic tank is nearly full. The source for running at 50–100% of capacity describes indirect plants ([Long-life milk](https://dairyprocessinghandbook.tetrapak.com/chapter/long-life-milk)).

Milk is separated at 60 °C in the upstream milk treatment and stored cold before UHT. The flash vessel returns it to the usual 80 °C, not the 81.75 °C it left the homogenizer at.

## When the plant diverts

The model computes the sterilizing effect B* from the temperature at the holding-tube outlet and the live holding time. When B* falls below 1, the plant sends 3 min of product to the reject tank (800 L at full flow), then cleans for 80 min (CIP) and sterilizes for 30 min at 125 °C or more. The UHT plant is out for 113 min, while the fillers drain the aseptic tank.

At 140 °C and a 4 s hold, B* is 1.19 and the divert limit is 139.22 °C. The temperature on screen moves a little, but that noise is capped at ±0.3 °C. The divert check reads both the noisy reading and the set point, so a set point under the limit diverts at once. The lowest reading at 140 °C, 139.7 °C, still gives B* 1.11, so noise alone never diverts. F0 can dip just under 5 min within that band, so the status lamps follow B*, not F0 ([D4](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d4-divert-rule-and-display-noise)).

## Cleaning

A full CIP walks the Dairy Processing Handbook's programme for circuits with heated surfaces: a 10 min pre-rinse with warm water at 45 °C, 30 min of lye at 75 °C, a 5 min rinse, 20 min of acid at 70 °C, a 7 min post-rinse with cold water and 8 min of gradual cooling, 80 min in all ([Cleaning of dairy equipment](https://dairyprocessinghandbook.tetrapak.com/chapter/cleaning-dairy-equipment)). After every 10 h of production the plant also runs a 30 min intermediate clean (AIC) at the set point, so it stays sterile: water pushes the milk out for 5 min, lye circulates for 20 min and water rinses for 5 min, while the fillers draw on the aseptic tank.

The chemicals:

- Lye: sodium hydroxide (NaOH, caustic soda) at 1.5% by weight. It dissolves fat and protein, the organic deposit that builds up on the heated surfaces. The handbook doses it at 0.5–2%; the model takes the upper half, as UHT deposits are hard to shift.
- Acid: nitric acid (HNO₃) at 0.8% by weight. It dissolves milkstone, the calcium and magnesium phosphates the lye leaves behind. The handbook doses it at 0.5–1.5%.
- Rinse water: softened to 3 °dH, inside the handbook's 2–4 °dH, so the rinses leave no scale.

The CIP station behind the flash vessel has a tank each for water, lye and acid. Its pump circulates each fluid at 24,000 L/h, about 2 m/s in the 65 mm pipes, fast enough for turbulent flow (the handbook asks 1.5–3 m/s), and it lights the lamp of the one it pumps. The pipes from the balance tank to the cooler outlet take that fluid's colour: pale blue water, violet lye, magenta acid. The aseptic tank and the divert line are not in the circuit.

A conductivity transmitter on the return reads how strong it is, referred to 20 °C. The lye reads 70.9 mS/cm and the acid 45.0, from the CRC Handbook's table, the softened water 0.3 and milk about 4.8. As each step pushes out what the 600 L circuit held, the reading moves to the new fluid's over a minute or two. The change-over valve sends the return back to its tank while it reads above half the solution's conductivity, and to drain below. That way the lye and acid are recovered and used again, and only their mixed fronts and tails are lost. The post-rinse and cooling water goes to the water tank for the next pre-rinse; the other rinses go to drain.

Each CIP so uses about 6.2 kg of sodium hydroxide and 3.2 kg of nitric acid, and sends 6,000 L of rinse water to drain. Each AIC uses about 6.2 kg of sodium hydroxide and sends 4,000 L. The stage 4 panel names the step and the time left in it, the chemical and its strength, the return's reading and where it goes, and the circulation. It also shows what the cleans have used since the plant opened.

## Steam and energy

The boiler house raises the steam the injector uses. Steam heats whatever passes it: the milk, from the homogenizer outlet at 81.75 °C to 140 °C, 1,652 kg/h at full flow; and, while the plant cleans or re-sterilizes, the circulating water, lye or acid, from the deaerator outlet to the step's temperature. An intermediate clean at the set point takes more steam than production, 2,723 kg/h, because the circulation is faster; a CIP step only makes up the deaerator's 4 °C once the preheater has its temperature. Raising a kilogram of steam at 150 psig from 93 °C feedwater takes 2,391 kJ, and a gas boiler with an economizer burns it at 85.7% efficiency, so production burns 1,280 kW of gas ([US DOE Steam Tip Sheet #15](https://www1.eere.energy.gov/manufacturing/tech_assistance/pdfs/steam15_benchmark.pdf)). The homogenizer draws 125 kW of electricity.

Regeneration gives the milk 56.6% of its heating: the preheater warms it from 4 °C to 80 °C with heat from the hot product and the flash vapour, and the steam does the rest. Indirect plants recover up to 90% ([GEA](https://www.gea.com/en/products/liquid-processing/uht-systems/)); a direct plant gives some of that up for its flash cooling.

The stage 4 panel adds up the energy since the plant opened, gas and electricity, per tonne of raw milk drawn, as the EU's best available techniques for dairies count it ([Decision (EU) 2019/2031](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32019D2031), BAT 21). A day at the defaults comes to about 92 kWh/t, under the 100–600 kWh/t given for market milk, which counts a whole dairy. A divert costs 113 min of steam with no product: one soon after the plant opens more than triples the figure ([D17](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d17-phase-8-steam-and-energy)).

## Holding time follows the flow

The holding tube holds 17.8 L, so the holding time is that volume divided by the flow: 4 s at full flow (16,000 L/h), 8 s at 50%. At 8 s, B* rises to 2.37, F0 to 10.35 min, and the divert limit falls to 136.06 °C. The stage 4 panel shows this.

The temperature-drop fault therefore falls to 135.5 °C, which diverts at either flow. It is above the EU minimum of 135 °C ([Regulation 853/2004](https://www.legislation.gov.uk/eur/2004/853/annex/III/section/IX)), so temperature alone is not enough without the holding time.

## From packs to trucks

Each filler makes 7,500 one-litre packs an hour, below its 8,000 maximum, and the seal check rejects 0.2%. Packs go 12 to a tray and 84 trays to a pallet, 1,008 packs. A batch is one filler for one 8-hour shift: about 60 pallets, the last closed part-full so that no pallet mixes two batches. Each filler sends a pack to the QA lab every 30 min and 2 more after each restart, so a batch has at least 16 samples.

A batch waits in quarantine while its samples incubate for 7 days at 55 °C. If none spoils, it is released to the warehouse; if one does, the batch is blocked, kept for a day, then destroyed. With 0.02% of packs failing, about one batch in 300 is blocked, one every 52 days or so. The batch list in the stage 9 panel can pass or fail a batch by hand.

So the quarantine holds a week of output, about 2,500 pallets. A truck comes every 100 min for 22 pallets, about 317 a day, picked earliest best-before first; it waits at the dock if the stock is short. After breakdowns the plant makes about 350 pallets a day, so the stock grows by about 30 a day. Each filler's OEE is availability × performance × quality, about 91% over a long run.

## The yogurt line (Line P8)

A wing beside the UHT plant makes cup yogurt on Line P8, from its own raw-milk silo, which shares the UHT line's tanker bay. Nothing in it changes the UHT line's numbers ([D25](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d25-the-yogurt-line-line-p8)).

- Mix (stage 11): standardized milk at 3.0% fat, fortified with skim-milk powder to 11% solids-not-fat, 6,000 L/h.
- Heat treatment (stage 12): homogenized at 180 bar, then held at 92 °C for 5 min, which sets most of the whey proteins for a firm gel. Under 85 °C at the holding cell's outlet the mix is diverted to a reprocess tank, and the line is cleaned before it runs again.
- Fermentation (stage 13): at 43 °C the culture takes the pH from 6.6 to 4.55 in about 4 h, in three 10,000 L tanks.
- Smoothing, cooling and the buffer (stage 14): stirred yogurt is smoothed, cooled to 18 °C and, for strawberry, dosed with 15% fruit. Set yogurt goes to the buffer warm, straight after inoculation, and sets in the cup.
- Line P8 (stage 15): 12 cups a cycle, 21,600 cups of 125 g an hour, under a HEPA hood held at +25 Pa. Every cup is weighed, checked for metal and inspected; every 2 h a seal test takes 5 cups. A test that fails holds every cup since the last one that passed.
- Cold chain (stage 16): 24 cups to a tray, 120 trays to a pallet. Set yogurt waits in a 43 °C warm room until its pH is 4.60; every pallet is blast-chilled to 4 °C and holds a day in the 2–4 °C cold room before a reefer takes 26 pallets.

The day runs plain stirred yogurt from 06:00, strawberry from 14:00 and plain set yogurt from 22:00. Between products the buffer is rinsed; before set yogurt the wing cleans P8 and sterilizes it, and an ATP swab must pass before it fills.

## The condensed milk line

A hall of its own makes sweetened condensed milk and fills it into cans of 397 g, from its own raw-milk silo to its own dock. Nothing in it changes the other two lines' numbers ([D34](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d34-the-sweetened-condensed-milk-line)).

- Milk and sugar (stage 17): the milk is standardized to 3.51% fat, so that the finished product has 8.2% fat, 20.3% solids-not-fat and 45.5% sugar. The sugar is dissolved to a 65% syrup at 85 °C.
- Evaporator (stage 18): the milk is held at 115 °C for 90 s, then boils at 70, 65 and 60 °C under vacuum in three effects. The syrup joins it at the second. Every hour 14,000 kg of milk and 4,200 kg of syrup become 6,000 kg of condensed milk at 74% total solids.
- Flash cooler (stage 19): the milk falls from 60 to 30 °C at once and is seeded with 0.05% of finely ground lactose.
- Crystallizers (stage 20): in four 30,000 kg tanks it cools to 18 °C while three quarters of its lactose settle, on the seed, as crystals of about 9.3 µm. Over 10 µm the tongue would feel them.
- Cans (stage 21): an Elmar rotary piston filler with 14 pistons puts 398 g into each of 12,600 cans an hour, and an Angelus seamer with 6 heads closes them. Every can is weighed. Every 4 h of running a can from each head is cut open and its seam measured; a seam that fails stops the line and holds every can since the last teardown that passed.
- Can store (stage 22): 24 cans to a tray, 96 trays to a pallet. Each shift's batch waits 5 days at 20 °C for its yeast and mould plates, then ships oldest first, 22 pallets a truck.

Nothing sterilizes the milk in its can: its sugar keeps it. The sugar must make up 62.5–64.5% of the sugar and the water together. With less, yeasts can grow; with more, the sugar itself crystallizes. The evaporator therefore sends milk on only between 73.1% and 74.7% total solids, and sends it round again outside them.

The line runs day and night. The evaporator is cleaned for 3 h after every 20 h of production, and the canning line from 05:00 to 06:00; the crystallizing tanks between them let one stand while the other runs. The line has no fault scenarios of its own. Its three sliders show what goes wrong: total solids of 72% (stage 18) hold the milk back, a seed of 0.02% (stage 19) gives sandy crystals, and 18,000 cans an hour (stage 21) are more than the evaporator can feed.

## Walking through the plant

Walk the plant, at the top right of the 3D view, puts you into the plant as its quality inspector. W A S D or the arrow keys walk, or a stick on a touch screen, and arrows on the floor lead round 27 checks, at least one at each stage: live readings against their limits, why each matters, and a verdict to write down. H lists the keys.

The inspector only looks, but for one thing the stage 9 panel can do too: they may pass or fail the batch the laboratory reads next. They walk in real time, whatever speed the clock runs at. A plant that runs as it should fails none of the checks. Start a fault that spoils milk, yogurt or packs, and the check beside it shows it.

Two of the limits are law: raw milk is kept at 6 °C or colder until it is processed ([Regulation (EC) No 853/2004](https://www.legislation.gov.uk/eur/2004/853/annex/III/section/IX)), and whole milk has at least 3.5% fat ([Regulation (EU) No 1308/2013](https://www.legislation.gov.uk/eur/2013/1308/annex/VII/part/IV/division/III)). Most others are the ones the model itself diverts, holds and throws out by. The rest come from the P8 line's procedure and the Dairy Processing Handbook, or are sim assumptions ([D41](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d41-the-qa-round-and-its-limits)).

## Why it opens on day 8

A plant that started empty would release nothing for a week: the first batch would leave quarantine on day 8, and every truck until then would find no stock. So the model opens on day 8 at 06:00 with a week of history: 42 batches on hold and 634 pallets in stock, two days of cover ([D11](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d11-opening-state)). The can store opens the same way, with 15 batches on hold and one released ([D38](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications)).

## Fault scenarios

The Scenarios menu in the top bar starts six faults, alone or together, and Reset puts them right. Each one plays out through the plant's own rules, so what it causes downstream is the model's answer, not a recording:

- UHT temperature drop: the steam supply dips and the outlet falls toward 135.5 °C. Within 3 s B* is below 1 and the plant diverts, then cleans and re-sterilizes for 113 min while the fillers drain the aseptic tank.
- Filler breakdown: a jammed sealing jaw stops a filler for an hour. The aseptic tank takes the milk it no longer draws until it is 90% full, and then the UHT plant drops to half flow.
- Sterile-air filter failure: a process deviation at the aseptic tank. The batches filled until the filter is replaced, 2 h later, stay under investigation and are judged with a 5% chance per sample of a spoiled one.
- Failed incubation: the oldest batch on hold fails at once. It is blocked, and destroyed a day later.
- Homogenizer pressure loss: an hour at 50 bar leaves the fat globules too large. The batches filled meanwhile fail the sensory check a week later, when their incubation ends.
- Demand spike or late trucks: twelve extra trucks in an hour run the stock down and queue in the yard; or no truck comes for nearly 7 hours, then four arrive at once.

The yogurt line has five more, under their own heading:

- Slow fermentation: a bacteriophage kills a tank's culture and its pH stalls near 5.2. Two hours after it was due the tank is flagged and held; 8 h after it started it goes to the drain, and the next tank feeds P8.
- Heat treatment under temperature: the steam dips and the holding cell's outlet falls below 85 °C. The mix diverts to the reprocess tank, then the wing cleans the line for 80 min before it runs again.
- Seal temperature drift: P8's seal heads drift from 200 °C to 160 °C, where every seal leaks. The next seal test fails, every cup since the last one that passed is held and pulled from the pallets, and the batch goes to QA.
- HEPA overpressure loss: the cabin's fan fails and P8 stops at once. After the 30 min repair the cabin has been open to the hall, so P8 is sterilized again and swabbed before it restarts, 50 min after the failure.
- Cold-room excursion: the cooling fails for 3 h and the air warms toward 10 °C. After 2 h over 6 °C the pallets inside go on hold; QA destroys them if their cores passed 8 °C, and releases them if not.

A banner over the 3D view follows the newest scenario, and its log lists every step with why it happened. The sizes of the faults are fixed sim assumptions ([D15](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d15-phase-5-fault-scenario-defaults), [D30](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d30-the-yogurt-lines-fault-scenarios)).

## The guided tour

The app opens with two questions: the language and the tour. Pick your guide, Vina, a girl, or Dara, a boy, and the line to visit. Start the tour then shows it in full screen; Look around alone, or Escape, goes to the plant. Guided tour, over the 3D view, asks again. The guide comes to each stage, walks from machine to machine, shows it and explains it by voice, in English or in Khmer, with the words below. The UHT line takes 4 to 5 minutes, each of the others about 3. To go straight to the plant every time, add ?plant to the page's address.

On the guide's card you can go back, pause, go on to the next stage, turn off the voice, and change the language in the middle of a sentence. In full screen Space pauses too, and Escape goes back to the window, where the tour goes on. Turn the view whenever you like: a button on the card gives the guide the camera again. Captions only shows two lines of text at each stage instead, for 18 to 20 s. Stop tour, Escape in the window, or a click on another line ends the tour. Tour, at the top of the stage list and on the headers of the yogurt and condensed milk lines, starts one without asking, with the guide you picked last.

The voices are made by a computer (AI) and are no real person's. [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) recorded the lines ahead of time, for each guide in a voice made from a description ([how](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/assets/guide/README.md)). Speech recognisers have checked the words. No Khmer speaker has listened to all of them yet.

## In English and Khmer

The button beside Light and Dark switches the whole app between English and Khmer. The plant runs on as it was, and the browser remembers the choice. The English is the original, and technical words stay in English in the Khmer too: the names of the machines and their parts, the steps of the process, and the words of the laboratory and the control room. The Khmer was written for this project, and nobody who works with milk in Khmer has checked it yet: the [glossary](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/khmer-glossary.md) lists the words it uses and says how to correct one ([D42](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md#d42-khmer-beside-the-english)).

## Accepted simplifications

- Milk moves as plug flow, with no pressure drop, viscosity effects or fouling.
- Temperatures change in steps with a short lag, not through heat-transfer equations.
- One product and one pack size on the UHT line; on the yogurt line, three products in one cup size; on the condensed milk line, one product in one can.
- Cleaning runs its steps on a timer: the fluids colour the pipes and set the temperatures, but they are not part of the liquid balance. The chemicals keep their strength as they clean: nothing models soil, the strength falling or the dosing that tops it up, and the circuit is one well-mixed volume.
- The energy counts the boiler's gas for the injector's steam and the homogenizer's electricity; the other drives, cooling, compressed air and buildings are left out, and the cleaning fluids heat as milk does.
- Failures follow simple random rates, not real plant data.
- The fault scenarios are scripted, each with one fixed size and duration. On the yogurt line, a held tank or pallet is judged by one rule (an overdue pH, the warmest core), not by a lab.
- On the condensed milk line the lactose settles at a fixed rate, whatever the seed, and every batch passes its release tests. The milk that fills the evaporator at a start and is lost at a clean is not counted, nor is the steam that heats the syrup.
- The machines are simplified models made in code, shaded with baked ambient occlusion, not drawings of real equipment.
- A full CIP runs only after a divert; real plants also clean at the end of each production run.
- Demand is a truck of 22 pallets at a fixed interval, standing in for random daily orders.
- Packs, trays and pallets are counts. The 3D view moves a sample of them, not every pack.
- A truck loads only a full load of released stock, and every pallet holds packs of one batch.

## Where the numbers come from

- [plant.json](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/src/data/plant.json) holds every default.
- The [decision log](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/DECISIONS.md) gives each one a source or marks it as a sim assumption.
- The [hand calculations](https://github.com/Sophanit-Keo/simulation-milk-process/blob/master/plan/hand-calculations.md) list the values the tests expect.
- The stage research cites the [Dairy Processing Handbook](https://dairyprocessinghandbook.tetrapak.com/chapter/long-life-milk), the [UHT milk module](https://ebooks.inflibnet.ac.in/ftp04/chapter/uht-milk-and-milk-products/) for F0 and B*, and the [FDA aseptic guide](https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/inspection-guides/aseptic-processing-and-packaging-food-industry).

## Sources

Process and regulation:

- Tetra Pak Dairy Processing Handbook: [Long-life milk](https://dairyprocessinghandbook.tetrapak.com/chapter/long-life-milk), [Centrifugal separators and milk standardization](https://dairyprocessinghandbook.tetrapak.com/chapter/centrifugal-separators-and-milk-standardization), [Deaerators](https://dairyprocessinghandbook.tetrapak.com/chapter/deaerators), [Homogenizers](https://dairyprocessinghandbook.tetrapak.com/chapter/homogenizers), [Tanks](https://dairyprocessinghandbook.tetrapak.com/chapter/tanks), [Mixers](https://dairyprocessinghandbook.tetrapak.com/chapter/mixers) and [Cleaning of dairy equipment](https://dairyprocessinghandbook.tetrapak.com/chapter/cleaning-dairy-equipment)
- [UHT milk and milk products](https://ebooks.inflibnet.ac.in/ftp04/chapter/uht-milk-and-milk-products/), INFLIBNET e-PG Pathshala: F0, B* and the microbial failure rate
- [Regulation (EC) No 853/2004, Annex III, Section IX](https://www.legislation.gov.uk/eur/2004/853/annex/III/section/IX): the UHT minimum, the incubation checks, and raw milk's 6 °C
- [Regulation (EU) No 1308/2013, Annex VII, Part IV](https://www.legislation.gov.uk/eur/2013/1308/annex/VII/part/IV/division/III): the fat in whole milk
- [FDA: Aseptic Processing and Packaging for the Food Industry](https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/inspection-guides/aseptic-processing-and-packaging-food-industry)
- [Reinheimer and Demkow (1990), Comparison of rapid tests for assessing UHT milk sterility](https://www.cambridge.org/core/journals/journal-of-dairy-research/article/abs/comparison-of-rapid-tests-for-assessing-uht-milk-sterility/4614AE5B275AC91DE2AA432FE6E1E919), Journal of Dairy Research
- [GEA: Shelf-stable milk](https://www.gea.com/en/stories/shelf-stable-milk-conscientious-convenience/): shelf life
- CRC Handbook of Chemistry and Physics, "Electrical conductivity of aqueous solutions" (20 °C): the conductivity of the lye and the acid
- [International Journal of Food Properties](https://informahealthcare.com/doi/full/10.1081/JFP-200048143): milk's natural conductivity, 4.0–5.5 mS/cm

Condensed milk:

- Tetra Pak Dairy Processing Handbook: [Condensed milk](https://dairyprocessinghandbook.tetrapak.com/chapter/condensed-milk) and [Evaporators](https://dairyprocessinghandbook.tetrapak.com/chapter/evaporators): the recipe, the sugar ratio, the seed, the crystals and the steam
- [Technology of concentrated milk products](https://ebooks.inflibnet.ac.in/ftp04/chapter/technology-of-concentrated-milk-products-evaporated-milk-sweetened-condensed-milk/), INFLIBNET e-PG Pathshala: forewarming, late sugar and seeding
- [Canadian Food Inspection Agency: Formulation and processing controls](https://inspection.canada.ca/en/preventive-controls/dairy-products/dairy-processors/formulation-and-processing-controls): the sugar ratio, and why the milk is not sterile
- [Codex CXS 282-1971](https://www.fao.org/input/download/standards/173/CXS_282s.pdf): what sweetened condensed milk must hold
- [Elmar rotary piston fillers](https://www.fraingroup.com/manufacturers/elmar-votator-industries/): the RPE-514's 14 pistons and its rate
- [Angelus 60L](https://www.bwpackaging.com/products/can-seaming/angelus-can-seaming-machines/angelus-legacy-series-model-60l): its six seaming heads and their rate
- [21 CFR 113.60](https://www.law.cornell.edu/cfr/text/21/113.60) and [BW Packaging: Can seam measurements](https://www.bwpackaging.com/blog/before-the-line-stops--7-seam-measurements-every-canning-operation-should-monitor): how often seams are checked, and how they are measured
- [Directive 76/211/EEC](https://eur-lex.europa.eu/eli/dir/1976/211): how far a can may weigh under its label

Steam and energy:

- [US DOE Steam Tip Sheet #15: Benchmark the Fuel Cost of Steam Generation](https://www1.eere.energy.gov/manufacturing/tech_assistance/pdfs/steam15_benchmark.pdf): the heat to raise steam, and a gas boiler's efficiency
- [Commission Implementing Decision (EU) 2019/2031](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32019D2031), BAT 21: the dairy energy benchmark
- [Engineering ToolBox: Saturated steam](https://www.engineeringtoolbox.com/saturated-steam-properties-d_457.html): steam tables
- [GEA: UHT systems](https://www.gea.com/en/products/liquid-processing/uht-systems/): heat recovery in indirect plants

Equipment and logistics:

- [Tetra Pak A3/Flex](https://www.tetrapak.com/solutions/packaging/filling-machines/tetra-pak-a3flex): filler capacity
- [Tetra Alsafe aseptic tank](https://www.machineryworld.com/wp-content/uploads/2020/11/pd10196_tetra_alsafe.pdf): tank sizes
- [ICPE: Aseptic packaging system](https://www.icpe.in/icpefoodnpackaging/pdfs/23_aseptic.pdf)
- [Tetra Pak Tray Shrink 30](https://www.tetrapak.com/en-cz/solutions/packaging/downstream-equipment/film-wrappers/tetra-pak-tray-shrink-30)
- [GS1 UK: Logistics labels and SSCCs](https://gs1uk.org/support-training/help-to-use-and-implement-gs1-standards/logistics-labels-and-ssccs): the pallet label
- [Eurowag: How many euro pallets fit on a truck](https://eurowag.com/blog/how-many-euro-pallets-can-be-loaded-onto-a-truck): the truck load
- [OEE.com: Calculating OEE](https://www.oee.com/calculating-oee/)

Made with [three.js](https://threejs.org/) (MIT), [Chart.js](https://www.chartjs.org/) (MIT) and the Barlow, Barlow Condensed, IBM Plex Mono and Noto Sans Khmer fonts ([SIL OFL 1.1](https://openfontlicense.org)). The guides' voices were made with VoxCPM2 (Apache-2.0). The conveyors are from [Kenney's Factory Kit](https://kenney.nl/assets/factory-kit) (CC0); the machines, vehicles and pack prints are the project's own work, and no brand appears on them.

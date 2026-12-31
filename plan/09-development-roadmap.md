[Index](README.md) · Part 9 of 11 · [Review](REVIEW.md)

# Development roadmap

Build in six phases over 12 weeks: grey-box the whole plant first, make the liquid line work, then the packaging and logistics, and only then spend time on detailed models and polish.

![Gantt chart of the 12-week plan for one developer. Setup in week 1; grey-box plant in weeks 2–3; liquid line (stages 1–6) in weeks 4–6; packs to trucks (stages 7–10) in weeks 7–9; detail and scenarios in weeks 10–11; polish and present in week 12. Review gates: G1 grey-box plant after week 3, G2 scope freeze after week 9, G3 final demo after week 12. The full plant runs end to end by week 9.](images/roadmap-12-weeks.png)

*12-week plan · 6 phases, 3 review gates*

Gate 2 is the safety net: if the run from silo to truck does not work by week 9, cut Could items instead of stretching the schedule.

## Phases and gates as text

*Transcribed from the chart above.*

| Phase | Weeks | Ends with gate |
|---|---|---|
| Setup | 1 | — |
| Grey-box plant | 2–3 | G1 · grey-box plant |
| Liquid line (1–6) | 4–6 | — |
| Packs to trucks (7–10) | 7–9 | G2 · scope freeze |
| Detail & scenarios | 10–11 | — |
| Polish & present | 12 | G3 · final demo |

## Deliverables to tick off

- [x] Week 1: Vite + three.js project runs; `plant.json` holds the default settings
- [ ] Week 3 (gate 1): grey-box plant with all seven zones, pipes and camera fly-to
- [ ] Week 6: stages 1–6 live (levels, temperatures, F0 and B\*, divert); formula tests pass
- [ ] Week 9 (gate 2): stages 7–10 live (packs, pallets, quarantine, warehouse, trucks); scope frozen
- [ ] Week 11: hero models, six fault scenarios, guided tour
- [ ] Week 12 (gate 3): 60 fps check, demo video, report and presentation

If the term runs past 12 weeks, the stretch list is: animated CIP cleaning, a steam and energy model, a switch between direct and indirect UHT, and a mobile layout. The first two are built, as phases 7 and 8 ([status](agent-plan/phase-6-polish-and-present.md#afterwards)); the switch and the mobile layout are not.

After the term, the developer's own factory: phase 9 shows its three UHT plants and six lines on a live board fed by Let Report ([phase 9](agent-plan/phase-9-factory-board.md), [D19](DECISIONS.md#d19-the-factory-board)). Phase 10 puts the three UHT trains on a floor in 3D beside the board, each with its UHT, aseptic tank and fillers, driven from the same data ([phase 10](agent-plan/phase-10-factory-floor.md), [D20](DECISIONS.md#d20-the-factory-floor-in-3d)). Phase 11 gives the simulation and Let Report one modern look, a dark control room with the light theme kept ([phase 11](agent-plan/phase-11-control-room.md), [D21](DECISIONS.md#d21-the-control-room-look)). Phase 12 makes the end of the teaching line move like the real machines: the palletizer robot picks and stacks trays, the stretch wrapper winds film, forklifts put pallets away and load trucks, and trucks back up to the dock and leave ([phase 12](agent-plan/phase-12-lifelike-motion.md), [D22](DECISIONS.md#d22-lifelike-motion-at-the-end-of-the-line)). Phase 13 details the CIP station: its chemicals and their strength, the conductivity on its return and where the return goes, and the caustic, acid and water the cleans use ([phase 13](agent-plan/phase-13-cip-station.md), [D23](DECISIONS.md#d23-the-cip-stations-chemicals-and-returns)). Phase 14 draws and moves the forklifts as a real electric counterbalance truck: an operator, a mast that tilts back with its load, steering rear wheels, the datasheet's lift speeds and the blue safety spot ([phase 14](agent-plan/phase-14-forklift-detail.md), [D24](DECISIONS.md#d24-the-forklifts-in-detail)).

The [agent plan](agent-plan/README.md) breaks each phase down into tasks for seven agents working in parallel, with hand-offs and an exit checklist per phase.

> **Decided in week 1:** the batch definition, the missing defaults and the truck load are in the [decision log](DECISIONS.md), waiting for the developer's approval.

## The yogurt line (phases 15–21)

The plant gains a second product: stirred and set yogurt in 125 g cups on Line P8, in a new wing north of the milk row ([plan 12](12-yogurt-line.md), [SOP](yogurt-sop-p8.md), [D25](DECISIONS.md#d25-the-yogurt-line-line-p8), [D26](DECISIONS.md#d26-the-yogurt-lines-defaults)). It is built the way the first ten stages were:
- research and numbers first;
- then a grey-box wing;
- then the liquid side, the cups and the cold chain;
- details and faults only after the scope freeze.

It takes seven phases over 12 weeks, with three gates.

```mermaid
gantt
  title Yogurt line P8 · 12 weeks · 7 phases, 3 gates
  dateFormat YYYY-MM-DD
  axisFormat W%V
  section Plan
  15 Research, decisions & contracts   :p15, 2026-11-09, 1w
  section Build
  16 Grey-box yogurt wing              :p16, after p15, 2w
  Y1 grey-box wing                     :milestone, y1, after p16, 0d
  17 Mix to buffer (11–14)             :p17, after p16, 2w
  18 P8 cup filling & checks (15)      :p18, after p17, 2w
  19 Cold chain & dispatch (16)        :p19, after p18, 2w
  Y2 scope freeze                      :milestone, y2, after p19, 0d
  section Finish
  20 Hero models, faults & tour        :p20, after p19, 2w
  21 Polish, performance & docs        :p21, after p20, 1w
  Y3 yogurt demo                       :milestone, y3, after p21, 0d
```

| Phase | Weeks | Critical path | Ends with | Detail |
|---|---|---|---|---|
| 15. Research, decisions & contracts | 1 | process, lead | D25–D26 approved, H122–H125, schema 10, contracts v8, mock yogurt snapshot | [Phase 15](agent-plan/phase-15-yogurt-research-and-contracts.md) |
| 16. Grey-box yogurt wing | 2–3 | scene, ui | **Y1** · the wing in grey boxes, the rail grouped by line, panels 11–16 from the mock | [Phase 16](agent-plan/phase-16-yogurt-grey-box.md) |
| 17. Mix to buffer (stages 11–14) | 4–5 | sim | Heat treatment and divert, denaturation, pH curves, set/stirred routing live | [Phase 17](agent-plan/phase-17-yogurt-liquid-line.md) |
| 18. Line P8 cup filling & checks (stage 15) | 6–7 | sim, scene | Cups filled, sealed, coded, weighed and inspected; HEPA, SIP and seal-test interlocks | [Phase 18](agent-plan/phase-18-p8-cup-filler.md) |
| 19. Cold chain & dispatch (stage 16) | 8–9 | sim, scene | **Y2** · scope freeze: milk to cup to reefer truck, both routes | [Phase 19](agent-plan/phase-19-yogurt-cold-chain.md) |
| 20. Hero models, faults & tour | 10–11 | assets, sim, ui | P8 and fermentation-tank heroes, five yogurt faults, the yogurt tour | [Phase 20](agent-plan/phase-20-yogurt-detail-and-scenarios.md) |
| 21. Polish, performance & docs | 12 | qa, lead | **Y3** · 60 fps with both lines; report, demo and slides updated | [Phase 21](agent-plan/phase-21-yogurt-polish.md) |

Gate Y2 is the safety net here too. If the run from silo to reefer truck does not work for both routes by week 9, cut Could items rather than stretch the schedule.

The Could list, in order:
1. fruit dosing (keep plain only);
2. the set route's warm room (keep stirred only);
3. the vision station;
4. the factory board's yogurt lines.

### Yogurt deliverables to tick off

- [ ] Week 1: D25 and D26 approved; `plant.json` schema 10; contracts v8; stages 11–16 in `stages.json`; the mock yogurt snapshot drives the UI. *Built in [phase 15](agent-plan/phase-15-yogurt-research-and-contracts.md#status); waits for the developer's approval of D25 and D26.*
- [ ] Week 3 (gate Y1): the wing's four zones in grey boxes, with pipes, camera stops, the grouped stage rail and panels 11–16. *Built in [phase 16](agent-plan/phase-16-yogurt-grey-box.md#status); waits for the developer's sign-off of Y1.*
- [ ] Week 5: stages 11–14 live (fat and SNF, divert at 85 °C, denaturation, three tanks' pH, cooling, buffer); tests against H122–H125. *Built in [phase 17](agent-plan/phase-17-yogurt-liquid-line.md#status); waits for the developer to watch a stirred and a set batch, and for D25–D27 and Y1.*
- [ ] Week 7: stage 15 live (cups, seal window, checkweigher, metal and vision rejects, seal tests, HEPA, SIP); tests against H126–H129. *Built in [phase 18](agent-plan/phase-18-p8-cup-filler.md#status); waits for the developer to watch P8 at ×1, and for D25–D28 and Y1.*
- [ ] Week 9 (gate Y2): stage 16 live (trays, pallets, warm room, blast chiller, cold-room hold, reefer trucks); a 7-day run conserves cups; scope frozen. *Built in [phase 19](agent-plan/phase-19-yogurt-cold-chain.md#status); waits for the developer to sign Y2 and decide the scope freeze, and for D25–D29 and Y1.*
- [ ] Week 11: P8 and fermentation-tank hero models, five yogurt faults, the yogurt tour, "About this model". *Built in [phase 20](agent-plan/phase-20-yogurt-detail-and-scenarios.md#status), but for the cup, tray and reefer-unit models; waits for the developer to watch each fault and the yogurt tour, and for D25–D30, Y1 and Y2.*
- [ ] Week 12 (gate Y3): the 60 fps check with both lines; the report, demo script and slides updated. *Built in [phase 21](agent-plan/phase-21-yogurt-polish.md#status) but for the 60 fps verdict, which needs the target laptop's GPU; waits for the developer to run the yogurt demo and sign Y3.*

## The condensed milk line (phase 32)

The plant gains a third product: sweetened condensed milk in 397 g cans, in a hall of its own south of the packaging hall ([plan 13](13-condensed-milk-line.md), [D34](DECISIONS.md#d34-the-sweetened-condensed-milk-line)–[D38](DECISIONS.md#d38-the-condensed-milk-lines-opening-state-and-simplifications)). The developer asked for it with an "Anglus Elmar" filling machine, read as an Elmar rotary piston filler coupled to an Angelus can seamer ([D36](DECISIONS.md#d36-the-elmar-filler-and-the-angelus-seamer)). It was built in one phase, in the order the yogurt line was: research and numbers, contracts, the model, the 3D hall, the panels, the tests.

- [ ] Stages 17–22 run live from the milk silo to the can store's trucks, tested against H139–H147; the other two lines keep every number. *Built in [phase 32](agent-plan/phase-32-condensed-milk-line.md#status); waits for the developer to confirm the machine and approve D34–D38.*

What could follow, in order:
1. fault scenarios for the line: a seaming roll that drifts, a seed doser that stops, a batch that fails its plates;
2. the filler and the seamer as hero models;
3. a second can size.

## The QA walk (phase 33)

The viewer can now go into the plant: a quality inspector in 3D, whom they steer past the machines of all three lines, checking milk, packs, cups and cans against their limits, in a full view like a game's ([D39](DECISIONS.md#d39-the-qa-inspector-and-the-walk-through-the-plant)–[D41](DECISIONS.md#d41-the-qa-round-and-its-limits)). The developer asked for it after the condensed milk line. The simulation itself is unchanged: the walk only looks.

- [ ] The inspector walks from hall to hall without passing through a machine; 27 checks, one or more at each of the 22 stages; every fault that spoils milk, yogurt or packs can be found on foot. *Built in [phase 33](agent-plan/phase-33-qa-walk.md#status); waits for the developer to walk a round and approve D39–D41.*

What could follow, in order:
1. a hidden fault: the game starts one, and the inspector has to find it;
2. sound: the machines' hum, louder as one walks up;
3. other people at work in the halls.

## The app in Khmer (phase 34)

The whole screen can now be read in Khmer as well as in English, in the 3D app and on the Factory board ([D42](DECISIONS.md#d42-khmer-beside-the-english)–[D44](DECISIONS.md#d44-khmer-letters-on-the-screen)). The developer asked for it after the QA walk and, having tried it, for the technical words to stay in English. The simulation itself is unchanged.

- [ ] One button turns the app to Khmer and back while the plant runs on; no English is left on the screen but the technical words; no Khmer letter is cut off. *Built in [phase 34](agent-plan/phase-34-khmer.md#status); waits for somebody who works with milk in Khmer to read the [glossary](khmer-glossary.md), and for the developer to approve D42–D44.*

What could follow, in order:
1. the corrections of a Khmer speaker from a dairy;
2. the report, the slides and the demo script in Khmer.

## Dara, the tour guide (phase 35)

A boy now leads the three tours: he comes to each stage, shows its machines and explains them by voice, in English or in Khmer ([D45](DECISIONS.md#d45-dara-the-tour-guide)–[D47](DECISIONS.md#d47-his-words-and-his-voice)). The developer asked for him after the app was in Khmer, and for better translations with him: every Khmer text was read again ([D48](DECISIONS.md#d48-the-khmer-read-again)). The simulation itself is unchanged.

- [ ] A tour runs by itself from his hello to his goodbye on each line, in both languages, with voice, words and hands together; without sound it goes on in words. *Built in [phase 35](agent-plan/phase-35-tour-guide.md#status); waits for the developer to take the tours, for a Khmer speaker to listen to them, and for D45–D48 to be approved.*

What could follow, in order:
1. the corrections of a Khmer speaker, recorded again;
2. Dara at a machine that the viewer picks, outside a tour;
3. Dara in a fault: he explains what goes wrong while it happens.

## Vina and the start screen (phase 36)

The app now asks before it shows: first the language, then the tour, with Vina, a girl, or Dara as its guide. The tour then has the whole screen ([D49](DECISIONS.md#d49-vina-and-two-guides-to-choose-from)–[D51](DECISIONS.md#d51-a-tour-like-a-film)). The developer asked for this after the tours with Dara. The simulation itself is unchanged.

- [ ] Whoever opens the app picks a language, a guide and a line, and sees the tour over the whole screen; at its end the app asks for the next one; whoever wants no tour is at the plant with one press. *Built in [phase 36](agent-plan/phase-36-vina-and-the-start-screen.md#status); waits for the developer to try it, for a Khmer speaker to listen to Vina, and for D49–D51 to be approved.*

What could follow is what phase 35 lists, for both guides.

## A better voice and view (phase 37)

The developer took the tours with Vina and asked for a better voice and a better view. On a guided tour the plant is now seen by day, with the building round it, steel that shines and a polished floor. The picture goes near to the machines while the guide talks, and changes softly ([D52](DECISIONS.md#d52-the-tour-by-day-with-the-building-round-it)–[D54](DECISIONS.md#d54-close-ups-and-soft-cuts)). The lines that sounded least natural are recorded again, and all sound files are louder and clearer ([D55](DECISIONS.md#d55-a-clearer-and-more-natural-voice)). The simulation itself is unchanged.

- [ ] A tour looks like a visit by day and sounds like a person, in both languages and with both guides. *Built in [phase 37](agent-plan/phase-37-better-voice-and-view.md#status); waits for the developer to take the tours again, for a Khmer speaker to listen, for the frame rate on a real graphics card, and for D52–D55 to be approved.*

---

← [8. User interface](08-user-interface.md) · [10. Risks & simplifications](10-risks-and-simplifications.md) →

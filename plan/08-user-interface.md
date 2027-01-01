[Index](README.md) · Part 8 of 11 · [Review](REVIEW.md)

# User interface & interactions

Use one screen: the 3D plant fills the window, a top bar controls time, a left rail jumps between the 10 stages, a right panel explains the selected machine, and a bottom strip shows the KPIs.

![Wireframe of the main screen. Top bar: day and time, Pause, ×1, ×10, ×100, ×1,000, ×10,000, Next event, Scenarios. Left rail: stages 1–10 with status lamps, all green except 9 Quarantine & QA in amber, with 3 Homogenization selected. Centre: the 3D plant view with pipes coloured cold (blue), warm (yellow) and UHT (red) and a floating label "Homogenizer · 200 bar". Right panel: Homogenizer, stage 3 · piston pump, a two-line description, live values (stage 1 200 bar, stage 2 30 bar, outlet 76 °C), a trend chart and a set-point slider at 200 bar. Bottom strip of KPIs: UHT L/h, F0 and B\*, tank level, packs/h, OEE, on hold, stock, trucks.](images/ui-wireframe.png)

*screen wireframe · homogenizer selected, stage 9 on hold*

The stage rail and the info panel stay in sync: clicking a machine in 3D selects its stage, and clicking a stage flies the camera to it.

## Controls

- Top bar: day and time, pause, speed (×1, ×10, ×100, ×1,000, ×10,000), jump to next event, scenario menu.
- Left rail: stages 1–10, each with a status lamp; a click flies the camera there.
- Right panel: what the machine does (from the stage research), live values, a small trend chart, and sliders for set points that make sense (UHT temperature, filler speed).
- Bottom strip: the KPIs listed under [Simulation model](06-simulation-model.md#kpis-on-screen). The eight cards of the wireframe hold the headline values; the rest sit as a smaller line inside the matching card (for example trays and pallets made under packs per hour).
- In the scene: a floating label with one key value per machine; pipes coloured by temperature with a legend; click a pallet to see its SSCC, batch and status.

## Modes

- Start screen (phase 36): the app opens with two questions, the language and the tour (who leads it, and which line). "Start the tour" fills the screen with it, "Look around alone" goes to the plant, and an address with `?plant` skips the questions ([D50](DECISIONS.md#d50-the-start-screen)).
- Free explore: orbit, pan and zoom; double-click a machine to focus on it.
- Guided tour: Vina, a girl in 3D, or Dara, a boy, visits the stages of a line in order and explains each by voice, in English or in Khmer (phases 35 and 36, [D45](DECISIONS.md#d45-dara-the-tour-guide), [D49](DECISIONS.md#d49-vina-and-two-guides-to-choose-from)): stages 1–10 in 4 to 5 minutes, the other two lines in about 3 each. The card at the foot of the picture has the words and the buttons. Beside a guide the plant is by day in both themes, and the picture goes near to a machine while the guide talks ([D52](DECISIONS.md#d52-the-tour-by-day-with-the-building-round-it), [D54](DECISIONS.md#d54-close-ups-and-soft-cuts)). A tour from the start screen has the whole screen, like a film ([D51](DECISIONS.md#d51-a-tour-like-a-film)); one from the stage list runs beside the panels. Whoever would rather read turns to the captions: two lines at each stage, 18 to 20 s, as the tour was before.
- Scenario: pick a fault, watch the plant react, then read a short log of what happened and why.
- QA walk (phase 33): the viewer walks a quality inspector through the halls and checks machines and products against their limits. The keys, the cameras and the marks on the floor are in [D40](DECISIONS.md#d40-walking-the-cameras-and-the-full-view), the 27 checks in [D41](DECISIONS.md#d41-the-qa-round-and-its-limits).
- Full view (phase 33): F, or the button at the top right of the 3D view, gives the plant the whole window, and the whole screen where the browser allows it. The clock and the scenarios stay, the rail, the log and the KPI strip are put away, and a picked stage's panel floats over the plant.

## Languages

The app speaks English and Khmer (phase 34), and asks which when it opens (phase 36). The button beside Light and Dark names the other language and turns the whole screen to it, while the plant runs on ([D43](DECISIONS.md#d43-choosing-the-language)). Technical words, such as the names of the machines, stay in English in both ([D42](DECISIONS.md#d42-khmer-beside-the-english)). Khmer letters are taller than Latin ones, so their lines stand further apart ([D44](DECISIONS.md#d44-khmer-letters-on-the-screen)).

## Colour rules

- Pipes: blue for cold milk, through yellow, to red at UHT temperature.
- Lamps: green for running, amber for on hold or warning, red for stopped or blocked.
- The same three lamp colours apply everywhere, including pallets in quarantine.

---

← [7. Tech stack & architecture](07-tech-stack-and-architecture.md) · [9. Development roadmap](09-development-roadmap.md) →

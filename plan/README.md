# 3D Milk Industry Simulation — Research & Plan

Oct 10, 2026 · Jojo

Build a browser-based 3D simulation in Three.js of a UHT milk plant that runs all 10 stages, from standardization to ambient distribution, with animated equipment and live process data, over a 12-week term.

## Contents

| # | Section | In one line |
|---|---|---|
| 1 | [Goal & scope](01-goal-and-scope.md) | What the viewer sees and does; what is in and out of scope |
| 2 | [The UHT line at a glance](02-uht-line-at-a-glance.md) | The 10 stages as one line with a single hand-off at the aseptic tank; default temperatures |
| 3 | [Stage research 1–5: the liquid line](03-stages-1-5-liquid-line.md) | Standardization, preheating and deaeration, homogenization, UHT, flash cooling |
| 4 | [Stage research 6–10: from sterile tank to truck](04-stages-6-10-tank-to-truck.md) | Aseptic tank, filling, trays and pallets, quarantine and QA, warehouse and trucks |
| 5 | [Plant layout & 3D asset list](05-layout-and-3d-assets.md) | A U-shaped plant in seven zones; four hero models; asset priorities |
| 6 | [Simulation model](06-simulation-model.md) | Continuous and discrete models, formulas, default settings, KPIs, fault scenarios |
| 7 | [Tech stack & architecture](07-tech-stack-and-architecture.md) | three.js, Vite and TypeScript; folder structure, frame loop, performance budget |
| 8 | [User interface & interactions](08-user-interface.md) | One-screen layout, controls, modes, colour rules |
| 9 | [Development roadmap](09-development-roadmap.md) | Six phases over 12 weeks, three review gates, deliverables |
| 10 | [Risks & simplifications](10-risks-and-simplifications.md) | Main risks and how to handle them; accepted simplifications |
| 11 | [Sources](11-sources.md) | Process, regulation, equipment and tool references |
| 12 | [The yogurt line (Line P8)](12-yogurt-line.md) | Stirred and set yogurt in cups as stages 11–16 in a new wing, from the [P8 SOP](yogurt-sop-p8.md); built in phases 15–21 ([roadmap](09-development-roadmap.md#the-yogurt-line-phases-1521)) |
| 13 | [The sweetened condensed milk line](13-condensed-milk-line.md) | Condensed milk in cans as stages 17–22 in a hall of its own, filled by an Elmar piston filler and closed by an Angelus seamer; built in phase 32 ([roadmap](09-development-roadmap.md#the-condensed-milk-line-phase-32)) |

## Review

[REVIEW.md](REVIEW.md) checks the plan against hand calculations and the preview. Every worked number is right. Before week 1, settle what a batch is, add the defaults the plan doesn't set yet (breakdown rates, cleaning interval, tank limits, demand), and fix the truck load: 33 pallets of milk weigh about 36 t. Sections the review touches carry a short "Review note" with a link.

## Decisions

[DECISIONS.md](DECISIONS.md) settles the numbers the plan left open and the review questioned: batch size, missing defaults, truck load, divert margin, units and versions. Each entry stays Proposed until the developer approves it. [hand-calculations.md](hand-calculations.md) lists every expected value the tests check, with the arithmetic. [khmer-glossary.md](khmer-glossary.md) has the words of the app's Khmer version, and how to correct one.

## Agent plan

[Agent plan](agent-plan/README.md) splits the roadmap's six phases into work for seven agents: lead, process engineer, simulation, scene, assets, UI and QA. It lists the files each agent owns, the contracts they share, and how they hand work to each other. Each phase has its own page with tasks per agent and an exit checklist.

## Related files

- 3D preview: [UHT Milk Plant Preview](https://claude.ai/artifact/8iJvem1sGHtitmtJDxUpY6), with a local copy at [uht-plant-preview.html](../uht-plant-preview.html)
- Source: `3D Milk Industry Simulation — Research & Plan.docx` in the folder above, converted to Markdown on Oct 11, 2026. The images in [images/](images/) are taken from it.

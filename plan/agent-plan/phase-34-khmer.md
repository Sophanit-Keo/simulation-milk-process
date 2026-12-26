[Agent plan](README.md) · Phase 34 · [Roadmap](../09-development-roadmap.md#the-app-in-khmer-phase-34)

# Phase 34 · The app in Khmer

The developer's request after phase 33: "I want the Khmer version too can u?". Until now the app spoke English only. This phase puts Khmer beside it: one button turns every word on the screen from one language to the other, while the plant runs on.

The decisions are [D42](../DECISIONS.md#d42-khmer-beside-the-english) (what is translated, and where it stands), [D43](../DECISIONS.md#d43-choosing-the-language) (the button, and the language a page opens in) and [D44](../DECISIONS.md#d44-khmer-letters-on-the-screen) (the font, and room for the letters), all Proposed. The words are in the [glossary](../khmer-glossary.md).

- **Entry:** phase 33 is built.
- **Exit:** the checklist below.
- **Critical path:** `ui` (every text through the translation), `process` (the Khmer).

## What it adds

- **A button** beside Light and Dark, on the 3D app and on the Factory board: "ខ្មែរ" in English, "English" in Khmer. The browser remembers the choice. A link that ends in `?lang=km` opens in Khmer, and a browser that is itself in Khmer does so without being asked.
- **Every text in Khmer:** the 22 stages with their live values, process flows and machine notes, the names in the 3D view, the event log and the scenario log with their reasons, the menu's twelve scenarios, the three tours, the QA walk with its 27 checks and 96 machines, About, the Factory board and its 3D floor, and what a screen reader says.
- **A glossary** of the words, for a Khmer speaker to correct. A correction needs no programming: the Khmer stands beside its English in plain files.

## Contracts (`lead`)

Contracts stay at version 13 and `plant.json` at schema 16. The model writes English as before, so its recorded runs hold.

`src/i18n/` is new. It loads nothing by itself and touches no page, so what runs without a browser can use it (the Factory board's model does). `src/sim` and `src/contracts` may not.

| Call | For | Example |
|---|---|---|
| `` t`…` `` | A text with values in it. In Khmer they may stand in another order | `` t`Stopped: ${why}` ``, looked up as `"Stopped: {0}"` |
| `tr(text)` | A whole text: a constant, a line of `src/data` | `tr(stage.name)` |
| `msg('…')` | Marks a constant for the tests, and gives it back as it is; `tr` translates it where it is shown | `running: msg('Running')` |
| `trSim(text)` | What the model wrote, its numbers already in it | `trSim(entry.message)` |
| `inSentence(text)` | A name inside a sentence: small letters in English, as it is in Khmer | `inSentence(tr(product))` |

**A new text** in a later phase: write it in English through one of these. `npm test -- tests/i18n` then names it as missing; add its Khmer to the file of its part. An English text that is changed is missing in the same way, until its Khmer has been looked at again.

## Who does what

Built by `lead` lane by lane in one session, within the agents' ownership rules.

| Lane | Agent | Tasks | Owns |
|---|---|---|---|
| 1 | `lead` | D42–D44; `src/i18n/`; the switch in `main.ts`; the inline script in both pages; this card | `src/i18n/*.ts`, `src/main.ts`, `plan/` |
| 2 | `ui`, `scene`, `factory-ui`, `factory-scene`, `factory-model` | Every text of theirs through the translation; the button; a HUD and a board that take over from an earlier one | `src/ui/`, `src/scene/`, `src/factory/` |
| 3 | `process` | The Khmer of every text, and the glossary | `src/i18n/km/`, `plan/khmer-glossary.md` |
| 4 | `ui` | The font, and room for the letters at every window size | `src/styles/khmer.css`, `fonts.css` |
| 5 | `qa` | `tests/i18n/`, `e2e/khmer.spec.ts` | `tests/`, `e2e/` |

## How it was built

- **Finding the texts.** The tests read the code as the compiler does and take out every text that goes to the screen, with the lines of `src/data` and the words of the two pages. So a text cannot be forgotten, and a Khmer line that nobody shows any more is found too.
- **What the model writes** is found in the same way, in `src/sim`. The tests then run the plant through every scenario, and turn each message of its logs into Khmer: none may come out with English in it.
- **The Khmer** was written part by part from the English, with one word for one thing, and then read a second time. Each of the main terms was looked up in all the texts, to see that its Khmer beside it is the glossary's. The biology follows the Royal University of Phnom Penh's [biology dictionary](https://khmerologie.wordpress.com/wp-content/uploads/2015/04/bio_dictionary_4e.pdf), and the spelling was checked against a [Khmer word list](https://www.npmjs.com/package/khmer-lint).
- **The letters** were measured, nearly 39,000 of them in the texts, to find how much room a line needs ([D44](../DECISIONS.md#d44-khmer-letters-on-the-screen)).
- **The screen** was measured in both languages side by side: every text of 32 states of the 3D app at six window sizes, for letters cut off, names cut short, lines that wrap where the English does not, and anything off the screen. The walk, the full view and the Factory board were measured in the same way.

## Exit checklist

- [x] `npm run check` and `npm run build` pass.
- [x] Every text on the screen has its Khmer, with the same numbers in it, and no English is left on any part of the screen.
- [x] The button turns the page to Khmer and back while the plant runs, and what the viewer had picked stays.
- [x] No letter is cut off, nothing covers anything else and nothing runs off the screen, from a phone to a wide screen.
- [x] A viewer who stays in English loads none of the Khmer texts, and the whole-plant view stays at 350 draw calls in both.
- [ ] Somebody who works with milk in Khmer reads the [glossary](../khmer-glossary.md) and the screens.
- [ ] The developer approves D42–D44.

## Status

Built on 26 December 2026 in one session, after phase 33.

- **Checked:** the typecheck, the lint, the 114 asset tests and the build pass, and all 2,625 unit tests in 115 files (2,536 in 110 before this phase). The overview draws 350 calls, its budget; what the second language costs is in the [baseline](../../tests/perf/baseline.md#phase-34-the-app-in-khmer).
- **Browser tests:** 142 of 143 pass on software GL. The one that fails is `e2e/shell.spec.ts`, "the canvas follows the screen pixel ratio when only that changes". It fails the same way without this phase, as in phases 32 and 33. The last corrections came after that run, with a 144th test. What they touch was run again on the final code and passes: `khmer`, `factory`, `factoryFloor`, `theme`, `about`, `appStatus` and `smoke`. Thirteen tests are new, all in `khmer.spec.ts`.
- **Do the tests notice?** 29 faults were put in on purpose, one at a time: a text without its Khmer, a number changed, a place lost, a line too close, a button that forgets. The unit tests found all 19 of theirs, and the browser tests all ten.
- **Measured,** in both languages: 32 states of the 3D app at 1440 × 900, 1280 × 720, 1024 × 768, 768 × 1024, 390 × 844 and 844 × 390; the full view at 37 window sizes, and the walk at 46, with a mouse and with touch. Nothing is cut off, covered or outside the window.
- **Found by the browser tests and by reading, after the unit tests had passed:**
  - Back in English, a screen reader still heard the name of the pipe colours in Khmer.
  - The tour's step line, and the message for a browser without 3D, had their lines too close for Khmer.
  - The labels on the Factory board's floor had a Latin colon in Khmer.
  - A scenario's banner that the viewer had put away came back when the language turned.
  - A browser without JavaScript was told so in English only. Both pages now say it in both languages.
  - Whoever came by a Khmer link lost the Khmer on the way to the Factory board. The links between the two pages now carry the language.
- **Made better in both languages on the way:**
  - The scenario menu ran off the screen in windows 1101–1261 px wide, and on phones. It now opens where it has room.
  - While a line was being cleaned, the list of pipe colours grew over the note on how to use the mouse.
  - On a phone the four buttons of the title keep together: beside the plant's name where there is room for all, else in a row under it.
  - The log no longer breaks a batch's code at its hyphens.
  - The arrows of the lists that fold are drawn, not typed: a Khmer font has none.
- **Existing tests that changed:**
  - `tests/ui/scmNotes.test.ts` reads "Filling up", the crystallizing tank's more exact label ([D42](../DECISIONS.md#d42-khmer-beside-the-english)).
  - `tests/scene/frameLoop.test.ts`: its stand-in for the page has a language.
  - `tests/ui/bundle.test.ts` holds the Khmer texts to a file of their own, and `tests/architecture.test.ts` keeps the translation out of the model.
- **Not checked:**
  - the Khmer itself, by a person who speaks it. This matters most: a text can pass every test and still sound wrong;
  - Firefox and Safari, which may break a Khmer line at another place;
  - a screen reader speaking Khmer, and a real phone.
- **Left out:** the report, the slides and the demo script stay in English ([roadmap](../09-development-roadmap.md#the-app-in-khmer-phase-34)).

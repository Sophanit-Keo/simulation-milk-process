[Agent plan](README.md) · Phase 36 · [Roadmap](../09-development-roadmap.md#vina-and-the-start-screen-phase-36)

# Phase 36 · Vina and the start screen

The developer's request after phase 35: "nice now i want to add when the open ask langue,then tour with VINA and VINA is girl after pick up some option when will show the FULL screen tour. is it good?" So there are four parts:

1. **The app asks for the language** when it opens.
2. **A tour with Vina,** a girl.
3. **Some options to pick** before it starts.
4. **The tour over the full screen.**

The decisions are [D49](../DECISIONS.md#d49-vina-and-two-guides-to-choose-from) (who Vina is, and what becomes of Dara), [D50](../DECISIONS.md#d50-the-start-screen) (the two questions) and [D51](../DECISIONS.md#d51-a-tour-like-a-film) (the full screen), all Proposed.

- **Entry:** phase 35 is merged.
- **Exit:** the checklist below.
- **Critical path:** `ui` (the start screen and the full-screen tour), `scene` (Vina), `assets` (her voice and the pictures).

## What it adds

- **A start screen.** It asks for the language, Khmer or English, side by side, and Vina greets beside them. Then it asks for the tour: the guide, Vina or Dara, and the line, UHT milk, yogurt or condensed milk. The plant runs behind it.
- **Vina (វីណា),** a girl of Dara's age and height in a visitor's white coat, with a soft cap, two buns and a dark blue skirt. She leads the tours unless the viewer picks Dara.
- **Her voice,** in English and in Khmer: the same 98 lines, in a voice of her own. It is made by a computer (AI) and is no real person's, and the card says so.
- **The tour over the whole screen,** like a film: the plant, the guide and the words. Space pauses it. Escape goes back to the window, where the tour goes on beside the panels.
- **"Where to next?"** at the end of a tour, with the next line picked.
- **"Guided tour"** over the 3D view, in place of "Tour with Dara": it opens the second question at any time.
- **`?plant`** in the address opens the plant itself, without the questions. The Factory board's link back has it.

## Contracts (`lead`)

Contracts stay at version 13 and `plant.json` at schema 16. The model knows nothing of the guides, so its recorded runs hold.

| Where | What changes |
|---|---|
| `src/contracts/guide.ts` | `GUIDE_IDS`, `vina` and `dara`; the first is the one who comes when nobody has picked |
| `src/contracts/view.ts` | The view event `tour` names the guide (`guide: 'vina'`) where it said `guide: true` |
| `src/main.ts` | The start screen opens first and the plant is built behind it; the page has one full view, whatever screen is built round it |

**To add a third guide:** a name in `GUIDE_IDS`, a look in `guideLooks.ts`, a clip and recordings ([assets/guide/README.md](../../assets/guide/README.md)), and a picture for the start screen. The types and the tests ask for what is missing.

## Who does what

Built by `lead` lane by lane in one session, within the agents' ownership rules.

| Lane | Agent | Tasks | Owns |
|---|---|---|---|
| 1 | `lead` | D49–D51; the contracts; `main.ts`; this card | `src/contracts/`, `src/main.ts`, `plan/` |
| 2 | `ui` | The start screen, the full view of the page, the tour like a film | `src/ui/start/`, `src/ui/fullView.ts`, `src/ui/tours.ts`, `src/ui/guide/`, `src/styles/start.css` |
| 3 | `scene` | Vina's body, and all that serves both guides | `src/scene/guide/` |
| 4 | `assets` | Her voice: found, recorded, checked, joined; the pictures | `assets/guide/`, `public/audio/guide/`, `public/images/guide/` |
| 5 | `process` | The texts in both languages | `src/i18n/km/start.json`, `src/data/about.md`, `plan/khmer-glossary.md` |
| 6 | `qa` | The tests | `e2e/start.spec.ts`, `e2e/guide.spec.ts`, `tests/scene/guide/`, `tests/ui/guide/` |

## How it was built

- **Two guides from one set of parts.** What tells them apart stands in one file, `guideLooks.ts`: the colours, the cap, the skirt or trousers, the hair, the lashes. The skeleton, the walk, the hands, the 52 places and the camera are the same, so whatever the tests hold Dara to, they hold Vina to as well. He himself was compared corner by corner with phase 35's: only the hair under his cap is another, drawn in a little so that it stays under any cap, and the edge of the red on his cheeks has a shade that no eye tells apart.
- **Her voice was chosen from twelve.** The speech model spoke a greeting from three descriptions of a girl, four times each. The best clip of each description then lent its voice to four Khmer lines and two English ones. The one that was chosen says the guide's name the most clearly in Khmer, and has a clean sound.
- **Her lines were recorded and checked as Dara's were.** The first take was good for 64 of the 98 English lines and for 61 of the Khmer ones. The others were spoken again, 412 takes in all. Now all 98 Khmer lines and 96 English ones are within the [limits](../../assets/guide/README.md#to-change-what-they-say). The other two have every word right: one is a little slow, one a little low. Over two Khmer words, the truck's and the strawberry's, she stumbled every time, so they are spelt otherwise for her voice alone (`say.py`).
- **The start screen comes before the plant.** Building the plant holds the page up for a moment, so the question is drawn first and the plant right after it. Whoever is quicker than the plant has the tour as soon as it stands.
- **The press on "Start the tour" does three things at once:** it asks the browser for the full screen, wakes the sound and starts the tour. Browsers allow the first two only in the press itself.
- **The full view moved from the screen's parts to the page.** The other language builds the whole screen anew, and the full screen has to outlive that.

## Exit checklist

- [x] `npm run check` and `npm run build` pass.
- [x] The app asks for the language and the tour, by mouse, by touch and by keyboard, in both languages.
- [x] The tour of the picked line starts with the picked guide over the whole screen, with the voice.
- [x] At its end the app asks for the next one; stopped or left, it goes back to the window.
- [x] Vina's words, voice, mouth and hands go together in both languages.
- [x] Nothing is covered or cut off on the start screen and on the full screen, from a phone to a wide screen, in both languages.
- [x] Before "Start the tour" nothing of the guides loads but their pictures.
- [ ] The developer tries it, and says what Vina should look, sound or be dressed like.
- [ ] A Khmer speaker listens to her 98 lines.
- [ ] The developer approves D49–D51.

## Status

Built on 31 December 2026 in one session, after phase 35. The developer has not tried it yet.

- **Checked:** the typecheck, the lint, the 114 asset tests and the build pass, and all 2,910 unit tests in 121 files (2,876 in 121 before this phase). The overview still draws 350 calls, its budget; what Vina and the start screen cost is in the [baseline](../../tests/perf/baseline.md#phase-36-vina-and-the-start-screen).
- **Browser tests:** 176 of 177 pass on the final code, on software GL; 20 of them are new. The one that fails is `e2e/shell.spec.ts`, "the canvas follows the screen pixel ratio when only that changes". It fails the same way without this phase, as in phases 32 to 35.
- **Whole tours:** each of her three tours ran in each language on the full screen, from her hello until the app asked "Where to next?", with nobody touching it: every sentence in its order and in her own voice, while she stands there, and not one error. They took:

  | Line | In English | In Khmer |
  |---|---|---|
  | UHT milk, stages 1–10 | 4 min 52 s | 5 min 12 s |
  | Yogurt, stages 11–16 | 3 min 4 s | 3 min 9 s |
  | Condensed milk, stages 17–22 | 3 min 5 s | 3 min 7 s |

- **Do the tests notice?** 40 faults were put in on purpose, one at a time: a guide who is not kept, a tour that forgets the full screen, the plant's own keys at work behind the question, Dara's voice for Vina, a leg through her skirt. The browser tests find all 28 of theirs, and the unit tests all 12. Three had slipped through at first, and the tests were made stricter for them. No test had held that she looks like a girl and he like a boy; one does now.
- **Found on the way, and repaired:**
  - With motion reduced, the camera stayed at the last stage when a tour had ended (since phase 35).
  - After Khmer and back to English, the names of the halls in the 3D view stayed in Khmer. No test had seen it; one does now.
  - A button that opens a dialog kept the focus behind it, so that Space pressed it again once the dialog was closed.
  - An error that stopped the app would have been hidden behind the start screen.
  - The test of the UHT divert failed now and then on a busy machine, whatever the app did: it began to note the plant's state one frame late, when the divert had already come. It notes it at once now, and passed ten times in a row.
- **Existing tests that changed:** all browser tests that are about the plant open `/?plant`. `e2e/guide.spec.ts` calls the guide by "Guided tour" and takes both of them; what it shares with the new `e2e/start.spec.ts` is in `e2e/guideHelpers.ts`. The guide's unit tests hold Vina and Dara to the same limits.
- **Not checked:**
  - **her voice, by a person's ear,** as with Dara's: speech recognisers and measuring tools have heard every line, and no person has;
  - the new Khmer texts, by a person who speaks it;
  - Firefox and Safari, a real iPhone or Android phone, and what their full screen and sound do;
  - the frame rate beside her on a real GPU.
- **Left out:** a guide in the QA walk or outside a tour, as in phase 35. The report, the slides and the demo script stay in English.

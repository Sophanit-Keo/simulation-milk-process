[Agent plan](README.md) · Phase 37 · [Roadmap](../09-development-roadmap.md#a-better-voice-and-view-phase-37)

# Phase 37 · A better voice and view

The developer's request after the tours of phase 36: "so nice but improve voice and view." So there are two parts:

1. **The view:** what the picture looks like on a tour with a guide, and where the camera goes.
2. **The voice:** how Vina and Dara sound, in English and in Khmer.

The decisions are [D52](../DECISIONS.md#d52-the-tour-by-day-with-the-building-round-it) (by day, with the building), [D53](../DECISIONS.md#d53-steel-that-shines-and-a-polished-floor) (light, steel and floor), [D54](../DECISIONS.md#d54-close-ups-and-soft-cuts) (the camera) and [D55](../DECISIONS.md#d55-a-clearer-and-more-natural-voice) (the voice), all Proposed.

- **Entry:** phase 36 is built.
- **Exit:** the checklist below.
- **Critical path:** `scene` (light, hall, camera) and `assets` (the recordings).

## What it adds

- **The plant by day** on a guided tour, in the dark theme too, with the building round it: walls, columns, a roof and its lamps.
- **Steel that shines,** a polished floor that shows the machines and the guide again, and a soft dark under every machine.
- **18 close-ups:** while the guide talks on, the picture goes near to the machine they speak of, and comes back.
- **Soft changes** between two pictures, and a camera that comes slowly nearer.
- **A picture for a phone held upright:** the machine stays in it beside the guide.
- **Better recordings:** the weakest lines of both guides spoken again, and all of them clearer and louder.

## Contracts (`lead`)

Contracts stay at version 13 and `plant.json` at schema 16. The model knows nothing of light or cameras, so its recorded runs hold.

| Where | What changes |
|---|---|
| `src/contracts/guide.ts` | `closeUp` in what the screen tells the 3D view: the machine that is shown near to, or none |
| `src/data/guide.json` | `"close"` on a line names the machine of its close-up |
| `src/data/guideVoice.json` | Where each sentence begins in the new recordings, and how the mouth moves |

**To add a close-up:** `"close": "machine-id"` on a line in `guide.json`, and a view for that machine under its stage in `closeUps.ts`. The tests say when the machine is hidden, too small, or passed by a truck, and when the line is too short for it.

## Who does what

Built by `lead` lane by lane in one session, within the agents' ownership rules.

| Lane | Agent | Tasks | Owns |
|---|---|---|---|
| 1 | `lead` | D52–D55; the contracts; this card | `src/contracts/`, `plan/` |
| 2 | `scene` | The light, the steel, the hall, the floor; the close-ups, the soft cuts, the guide's places | `src/scene/` |
| 3 | `ui` | Which line asks for a close-up; the look of the fade | `src/ui/guide/`, `src/styles/app.css` |
| 4 | `assets` | The recordings: measured, spoken again, checked, finished, joined | `assets/guide/`, `public/audio/guide/` |
| 5 | `qa` | The tests | `tests/scene/`, `tests/ui/guide/`, `e2e/guide.spec.ts`, `e2e/start.spec.ts` |

## How it was built

- **Measured first.** Pictures were taken at all 52 places that the guides had then, and every line was rated by a program that guesses how natural speech sounds to a listener ([Distill-MOS](https://github.com/microsoft/Distill-MOS)), 1 to 5. The pictures showed a guide in a dark room, grey machines that looked like plastic, and small things that the guide spoke of but nobody could see. The voice was weakest in Khmer, and quieter than other sound in a browser.
- **The light is made in the app.** Steel shows what stands round it, so the app draws a hall of plain boxes once, with lamps and windows, and the steel mirrors that. No picture is loaded for it. Matte things take the same light from a formula, for a floor or a carton would show no more of the room than that.
- **The floor's mirror is a second, smaller picture** of the hall from under the floor. It is the dearest part, so it goes off by itself on a machine that is too slow for it.
- **The close-ups were chosen by eye** from pictures, in a wide window and on a phone, and then handed to the tests, which let a day of traffic go by in front of each.
- **The voice was tried in other ways first.** Two of them gave the model a longer clip of Vina's in Khmer to speak from, once with its words and once without. On the same seven lines they were rated 3.8 and 3.7, and the way of phase 36 3.9, so that one stayed. What helped was to record a weak line more often and to pick by the new measure. For Vina it also helped to have each sound worked out in 20 steps in place of 10; for Dara it did not.
- **The finish was measured on every line as the app plays it.** A first version also brought quiet and loud syllables nearer to each other, as radio does. That was louder still, but some lines sounded less natural for it, so now a talk is only made louder, and just its highest peaks are held. At 56 kb/s in place of 64 the weakest lines sounded worse.
- **The measure itself had to be steadied.** It moved by up to half a point with the place where a sound was cut, by a hundredth of a second. So every take is now rated at four such places and the mean counts.
- **The building stood in the way of the camera's old places.** At 16 of the 50 stops one of its columns stood right behind the guide's head and seemed to grow out of it. For each a small turn of the camera was computed that clears it and keeps the machine in the picture, and then looked at in pictures, wide and upright.

## Exit checklist

- [x] `npm run check` and `npm run build` pass.
- [x] On a guided tour the plant is by day with the building round it, in both themes, and the page's own theme comes back when the tour is over.
- [x] No close-up is blocked at any time of a day, in a wide window or an upright one.
- [x] With motion reduced nothing fades or moves.
- [x] The overview costs no more draw calls than before.
- [x] Every line of both guides is measured as the app plays it, and none is rated under 3.5 of 5 any more (51 of 392 were).
- [x] No column of the building stands behind a guide's head, at any stop, in a wide window or an upright one.
- [ ] The developer takes the tours again, and says what still looks or sounds wrong.
- [ ] A Khmer speaker listens to the 98 Khmer lines of each guide.
- [ ] Somebody tries it on a phone and on a computer with a graphics card.
- [ ] The developer approves D52–D55.

## Status

Built on 31 December 2026 in one session, after phase 36. The developer was sent two short films of it with sound, and has not taken the tours again yet.

- **Checked:** the typecheck, the lint, the 114 asset tests and the build pass, and all 3,025 unit tests in 128 files (2,910 in 121 before this phase). The overview still draws 350 calls, its budget; what a picture costs now is in the [baseline](../../tests/perf/baseline.md#phase-37-a-better-voice-and-view).
- **Browser tests:** 177 of 178 pass on the final code, on software GL; one of them is new. The one that fails is `e2e/shell.spec.ts`, "the canvas follows the screen pixel ratio when only that changes". It fails the same way without this phase, as in phases 32 to 36.
- **Whole tours:** eight tours ran on the full screen from the guide's hello until the app asked "Where to next?", with nobody touching them: Vina and Dara on all three lines, in English and in Khmer. Every sentence came in its order and in the guide's own voice, and there was not one error. They take as long as before, 3 to 5 minutes. Four of the eight ran on the final code, the others before the last small repairs.
- **The voice:** every line of both guides, taken from the finished sound file, before and after this phase. "Natural" is the program's guess of what a listener would give, from 1 to 5.

  | 98 lines each | Natural, all lines | The weakest line | Lines under 3.5 | Louder by |
  |---|---|---|---|---|
  | Vina, English | 4.26 → 4.38 | 3.17 → 3.99 | 3 → 0 | 5 dB |
  | Vina, Khmer | 3.94 → 4.20 | 2.28 → 3.70 | 16 → 0 | 5 dB |
  | Dara, English | 3.94 → 4.14 | 2.86 → 3.50 | 11 → 0 | 5.5 dB |
  | Dara, Khmer | 3.79 → 4.07 | 2.82 → 3.64 | 21 → 0 | 5.5 dB |

  Of the 392 lines, 184 are rated clearly better, 190 about the same, and 18 a little lower. Those 18 are all at 3.7 or more.
- **Do the tests notice?** 31 faults were put in on purpose, one at a time: a close-up from inside a tank, a mirror that never gives up, a day that stays when the tour is over, a column behind a head, a button without its ground. 28 were noticed at once and 2 more after the tests had been sharpened. One was not: the can seamer shown from its other side. Which side looks better is for the eye.
- **Found on the way, and repaired:**
  - On a phone held upright the machine beside the guide was cut off at many stops (since phase 35).
  - The words on "Leave full view" could hardly be read over a bright plant in the dark theme. The button had lost its ground in phase 33, and nobody saw it while the plant was dark too.
  - At the cup filler the operator's back stood in front of what the guide speaks of.
- **Existing tests that changed:** `tests/scene/guide/` and `tests/ui/guide/talks.test.ts` for the close-ups, the new places and the larger sound files (a language of a guide may take 4.5 MB, 4 before); `tests/scene/controlRoom`, `equipmentHost` and `world` for the new light; in `e2e/`, `guide.spec.ts` for the day and the close-ups, `start.spec.ts` because a guide may say hello while still walking in, and `theme.spec.ts`, whose measure of light moved to `helpers.ts`.
- **Not checked:**
  - **the voices, by a person's ear:** speech recognisers and measuring programs have heard every line, and no person has;
  - the 98 Khmer lines of each guide, by a person who speaks Khmer;
  - Firefox and Safari, and a real iPhone or Android phone;
  - the frame rate on a real graphics card. In software a picture beside the guide takes about half as long again as before.
- **Left out:** new words, sounds of the plant in the background, and the day's light outside a guided tour. The report, the slides and the demo script stay in English.

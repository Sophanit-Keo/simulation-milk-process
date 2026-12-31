[Agent plan](README.md) · Phase 35 · [Roadmap](../09-development-roadmap.md#dara-the-tour-guide-phase-35)

# Phase 35 · Dara, the tour guide

The developer's request after phase 34: "Nice I want to improve the translations and add a tour guide like boy come and explain as voice in Khmer and English." So there are two parts:

1. **A tour guide:** a boy who comes to each stage and explains it by voice, in Khmer or in English.
2. **Better Khmer:** every translated text read again and improved.

The decisions are [D45](../DECISIONS.md#d45-dara-the-tour-guide) (who he is, and what he may do), [D46](../DECISIONS.md#d46-his-places-and-the-camera) (where he stands, and what the camera does), [D47](../DECISIONS.md#d47-his-words-and-his-voice) (his words, his voice and his card) and [D48](../DECISIONS.md#d48-the-khmer-read-again) (the Khmer), all Proposed.

- **Entry:** phase 34 is built.
- **Exit:** the checklist below.
- **Critical path:** `scene` (the boy and his places), `assets` (his voice), `ui` (the tour and his card).

## What it adds

- **Dara (ដារ៉ា),** a boy of about ten in a visitor's white coat and cap, leads all three tours. He walks in, greets with a sampeah, goes from machine to machine, shows each with an open hand and says what it does. Stages 1–10 take 4 to 5 minutes, the yogurt line and the condensed milk line about 3 each.
- **His voice,** in English and in Khmer: 98 lines in 28 short talks, for a listener who knows nothing of dairies. It is made by a computer (AI) and is no real person's, and his card says so.
- **His card** at the foot of the picture has the sentence he is saying, how far the tour is, and buttons: back, pause, next, voice off, the other language, "Captions only", stop. The keys ← → and P do the first three.
- **"Tour with Dara"** over the 3D view starts the tour of the line that is open. The "Tour" buttons in the stage list start his tours too.
- **The captions as before,** for whoever would rather read. The browser remembers the choice.
- **Better Khmer:** 102 of the 2,064 texts and eight lines of About ([D48](../DECISIONS.md#d48-the-khmer-read-again)).

## Contracts (`lead`)

Contracts stay at version 13 and `plant.json` at schema 16. The model knows nothing of him, so its recorded runs hold.

`src/contracts/guide.ts` is new: `GuideLink`, two plain objects that the screen and the 3D view share, made once and read every frame, as the QA walk has them.

| Object | Written by | Holds |
|---|---|---|
| `cue` | `ui` | The stop he is sent to, whether he rests, talks or greets, the machine he shows, how far his mouth is open, and what of the 3D view and of its top corners the cards and buttons cover |
| `state` | `scene` | The stop at which he stands and may speak, and whether the viewer has taken the camera |

The view event `tour` may carry `guide: true`: the tour is his, and the 3D view brings him in.

**To change what he says,** follow [assets/guide/README.md](../../assets/guide/README.md). A line whose words change must be recorded again; the tests name the talk.

## Who does what

Built by `lead` lane by lane in one session, within the agents' ownership rules.

| Lane | Agent | Tasks | Owns |
|---|---|---|---|
| 1 | `lead` | D45–D48; `src/contracts/guide.ts`; `main.ts`; this card | `src/contracts/`, `src/main.ts`, `plan/` |
| 2 | `process` | What he says, in both languages; the Khmer read again | `src/data/guide.json`, `src/i18n/km/`, `plan/khmer-glossary.md` |
| 3 | `assets` | His voice: recorded, checked, joined | `assets/guide/`, `public/audio/guide/`, `src/data/guideVoice.json` |
| 4 | `scene` | His body and movements, his 52 places, the camera beside him | `src/scene/guide/`, `src/scene/walk/` (what he shares with the inspector), `src/scene/world.ts` |
| 5 | `ui` | The tours, his card, the voice with it | `src/ui/guide/`, `src/ui/tours.ts`, `src/styles/guide.css` |
| 6 | `qa` | The tests | `tests/scene/guide/`, `tests/ui/guide/`, `e2e/guide.spec.ts` |

## How it was built

- **The voice came first,** for without it there was no phase, and many browsers have no Khmer voice at all. A free speech model, [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2), speaks both languages and can make a voice from a description. One clip of "a cheerful ten-year-old boy" was picked, and every line is spoken in that voice.
- **The script** was written in English and in Khmer side by side, three or four lines a stage, with the plant's own numbers. Each line also has a spoken form: "140 °C" is said as "one hundred and forty degrees" in one language and as its own words in the other.
- **Each line was recorded and then checked by machines,** for nobody here could listen. Speech recognisers wrote down what they heard, two of them for the Khmer. Other tools measured the pitch, the pace, the noise and whether it is still the same boy. The first take was good for 65 of the 98 English lines and for 57 of the Khmer ones. The others were spoken again, up to 15 times, 431 takes in all. Now all 98 English lines and 97 Khmer ones are within the [limits](../../assets/guide/README.md#what-a-good-take-is). The last one, "One pallet carries 2,304 cans!", has its words right and is a touch noisier than asked (2.55, where the limit is 2.6).
- **His body** is made in code, as the inspector's is. The two share the way their clothes are made and their legs are moved, so those parts moved into files of their own. A test compared the inspector before and after: not one corner of the inspector's 7,694 triangles moved.
- **His 52 places** were found with a map made from the 3D machines themselves: where the floor is free, where nothing ever drives, and from where the camera sees both him and the machine. Which of them look good was then judged from pictures. The tests run the plant and watch that no truck, pallet or can crosses a place or a path of his.
- **The tour follows the sound.** The recording's own clock says which sentence is on the card, which machine he shows and how far his mouth is open. Without a sound a clock of the same length does it.
- **The Khmer** was read again text by text beside its English, as [D48](../DECISIONS.md#d48-the-khmer-read-again) tells.

## Exit checklist

- [x] `npm run check` and `npm run build` pass.
- [x] A tour runs from his hello to his goodbye by itself, on each line, in both languages.
- [x] Voice, words, mouth and machine go together, also after pause, back, next and the other language.
- [x] The tour goes on without sound, without a recording, without 3D and without his part of the program.
- [x] Nothing of him loads before he is called, and the whole-plant view stays at 350 draw calls.
- [x] His card covers nothing and is not cut off, from a phone to a wide screen, in both languages.
- [x] Every Khmer text was read again, and the tests of phase 34 still hold.
- [ ] The developer takes the three tours in both languages and says what he should look, sound or be called like.
- [ ] A Khmer speaker listens to his 98 lines and reads the changed texts.
- [ ] The developer approves D45–D48.

## Status

Built on 31 December 2026 in one session, after phase 34. The developer has not tried it yet.

- **Checked:** the typecheck, the lint, the 114 asset tests and the build pass, and all 2,876 unit tests in 121 files (2,641 in 115 before this phase). The overview draws 350 calls, its budget; what Dara costs is in the [baseline](../../tests/perf/baseline.md#phase-35-dara-the-tour-guide).
- **Browser tests:** in the last whole run 155 of 157 passed on software GL. One of the two failed because the test still asked for the old way in which his voice stops. It was corrected, and his twelve tests, all new, were run again on the final code and pass. The other is `e2e/shell.spec.ts`, "the canvas follows the screen pixel ratio when only that changes". It fails the same way without this phase, as in phases 32 to 34.
- **Whole tours:** each of the three tours ran in each language from his hello to his goodbye, with nobody touching it: every stage and every machine in its order, and not one error. They took:

  | Line | In English | In Khmer |
  |---|---|---|
  | UHT milk, stages 1–10 | 4 min 30 s | 4 min 56 s |
  | Yogurt, stages 11–16 | 2 min 45 s | 2 min 58 s |
  | Condensed milk, stages 17–22 | 2 min 57 s | 3 min 4 s |

- **Do the tests notice?** 69 faults were put in on purpose, one at a time: a place inside a machine, a camera with a machine in its way, a sentence that comes too late, a hand that points the wrong way, a button that forgets, a card that cuts its words. The unit tests find all 51 of theirs, and the browser tests all 18. Five had slipped through at first: the tests were made stricter for four of them, and the fifth was a limit that stood in the code twice.
- **Measured:** his card at seven window sizes in both languages, with each of the 98 lines on it and each stage's name; and all 52 places in four windows, from a phone's to a desk's.
- **Found by looking at every place:** in a window of 1280 × 720 a third of the machine names lay behind the buttons at the top right, and two touched the top edge. The name now keeps clear of the buttons, a scenario's note, his face and the edges, and slides rather than jumps.
- **Found by the tests:**
  - Two of the better Khmer texts were too long for their KPI tiles. A third, the line under the plant's name, now takes two lines on a phone, and they stood too close.
  - Nothing told that a line had been changed but not recorded again. Each recording now keeps a short code of its words.
  - Whoever pressed "Captions only" in the very moment a recording began to load left an error in the browser's console. It showed once in many runs, so that test was repeated until the reason was found.
- **Existing tests that changed:**
  - `e2e/scenarios.spec.ts`, `yogurtTour.spec.ts` and `scmTour.spec.ts` choose the captions first, for they are about the captions.
  - `e2e/walk.spec.ts` measures the full view with his card too, and `e2e/khmer.spec.ts` looks at each tour with him and with captions.
  - `tests/ui/bundle.test.ts` lets him use what the inspector also has, and keeps his own parts out of the main bundle.
  - `tests/scene/world.test.ts` and `debugHook.test.ts` know him; `tests/i18n/khmer.ts` lets "AI" stay in English.
- **Not checked:**
  - **the voice, by a person's ear.** Speech recognisers and measuring tools have heard every line, and no person has. A line can have all its words right and still sound odd, in Khmer above all;
  - the changed Khmer texts, by a person who speaks it;
  - Firefox and Safari, and the sound on a real iPhone or Android phone;
  - the frame rate beside him on a real GPU.
- **Left out:** Dara in the QA walk, or at a machine outside a tour ([roadmap](../09-development-roadmap.md#dara-the-tour-guide-phase-35)). The report, the slides and the demo script stay in English.

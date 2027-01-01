# The tour guides' voices and pictures

How the voices of Vina and Dara were made, how to change what they say ([D47](../../plan/DECISIONS.md#d47-his-words-and-his-voice), [D49](../../plan/DECISIONS.md#d49-vina-and-two-guides-to-choose-from), [D55](../../plan/DECISIONS.md#d55-a-clearer-and-more-natural-voice)), and where their pictures on the start screen come from. The app plays sound files that lie in `public/audio/guide/`; nothing here runs in the app or in the tests.

**Both voices are made by a computer (AI), and neither is a real person's.** The speech model [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) (OpenBMB, Apache-2.0) made one clip for each guide from a description. Every line, English or Khmer, is then spoken in the voice of that clip. The card on the screen says "AI voice".

| Guide | The clip | Its description |
|---|---|---|
| Vina | `vina.flac` | "A warm and lively twelve-year-old girl, sweet and clear voice, friendly tour guide, calm pace" |
| Dara | `dara.flac` | "A cheerful ten-year-old boy, bright and clear young voice, friendly tour guide, speaking slowly" |

They say the same words. Only the two names differ: in the text a guide's own name stands as `{0}`.

| File | What it is |
|---|---|
| `vina.flac`, `dara.flac` | The clips that all lines take their voices from |
| `say.py` | How a line is said: "140 °C" is "one hundred and forty degrees" |
| `record.py` | Records lines, as often as asked: a **take** is one try at a line |
| `check.py` | Listens to the takes, picks the best one of each line, and names the lines that have none good enough |
| `join.py` | Joins the picks into one MP3 for each talk, makes it clearer and louder, and writes `src/data/guideVoice.json`: where each sentence begins, how the mouth moves, and a short code of the words that were said |
| `portraits.mjs` | Makes the pictures on the start screen from the guides' 3D figures |

## To change what they say

1. **Change the English** in `src/data/guide.json`, and beside it the Khmer in `src/i18n/km/guide.json`. The English is the key there, so it changes in both. The [glossary](../../plan/khmer-glossary.md) says which words stay in English.
2. **See how it will be said:** `python assets/guide/say.py` prints every line that is spoken otherwise than it is written. A word that one of the voices stumbles over, take after take, can be spelt otherwise for that voice alone (`SPELT`); the card shows it as it is written.
3. **Record it** with both guides, two takes or more. Only what is new is recorded; a line whose words have changed is new. For one guide alone, add `--guide vina`, here and in the next two steps.

   ```
   python assets/guide/record.py MODEL_DIR TAKES_DIR --lang en km --takes 1 2
   ```

4. **Check it.** The script prints the lines to record again. Record more takes of those and check again: `--guide vina --lang km --takes 3 4 --steps 20 --only stage-4.2`. With 20 steps in place of 10 the model works a sound out more finely, and takes about twice as long.

   ```
   python assets/guide/check.py TAKES_DIR --km ASR_KM --km2 ASR_KM2 --en ASR_EN
   ```

5. **Join it:** `python assets/guide/join.py TAKES_DIR`, then `npm test -- tests/ui/guide tests/i18n tests/scene/guide`. These tests fail while a line on the card has other words than its recording, and name the guide and the talk; and where a line has become too short for its close-up.

`TAKES_DIR` is a folder of your own outside the project. The takes are not kept in git.

## What it needs

Python 3.13, `ffmpeg`, about 8 GB of free memory and no graphics card. On four processor cores a line takes about a quarter of a minute to record. The recorder and the recognisers want different versions of the same library, so each has an environment of its own:

| For | Install | Models, each a folder downloaded from Hugging Face |
|---|---|---|
| `record.py`, `join.py` | `voxcpm` 2.0.3, `torch` 2.9.1, `soundfile` | `openbmb/VoxCPM2` |
| `check.py` | `qwen-asr` 0.0.6, `librosa`, `soundfile`, `resemblyzer` 0.1.4, `speechmos` 0.0.1.1, `distillmos` 0.9.1 | `seanghay/Qwen3-ASR-0.6B-Khmer` (`--km`), `seanghay/whisper-small-khmer-v2` (`--km2`), `Qwen/Qwen3-ASR-0.6B` (`--en`) |

All of them are free to use (Apache-2.0, MIT, BSD or ISC), and none of them ships with the app.

## What a good take is

`check.py` measures each take and holds it to these limits (`GOOD` in the script):

| What | How it is measured | Limit |
|---|---|---|
| The words | A speech recogniser writes down what it hears; the share of letters that differ from what was to be said. In Khmer two recognisers listen, and the better one counts | 12% |
| How natural it sounds | [Distill-MOS](https://github.com/microsoft/Distill-MOS), which guesses how listeners would rate the speech, from 1 to 5. It hears the take as the app will play it, finished by `join.py` | At least 3.6 |
| The sound | DNSMOS, which rates noise and distortion as listeners would, from 1 to 5 | At least 2.6 |
| The same child | How like the guide's own clip the voice is (Resemblyzer), from 0 to 1 | At least 0.72 |
| The pitch | Against the middle of all takes of that guide | At most 1.2 times higher or lower |
| The pace | The same, by the letters a second, where a breath at the start and at each stop counts as six | At most 1.45 times faster or slower |

**A program is no listener.** The recognisers find a word that is swallowed or a line that goes wrong at its end. The measure of how natural a line sounds was made from people's ratings of speech in other languages: it finds a voice that rattles, breaks or drones, but not a Khmer word said with a foreign tune. That needs a person who speaks it.

## The sound files

Each talk is one MP3 with one channel at 48 kHz and 64 kb/s, 8 kB a second. At 56 kb/s the weakest lines sound worse. `join.py` finishes them all in the same way (`FINISH`): it cuts what lies under a child's voice, brings the clear tones between 3 and 6 kHz a little forward, and makes the whole 5 dB louder. That is about −17 LUFS, near the −16 LUFS that podcasts aim at. Only the loudest syllables give way a little. There is no compressor: one that brought the quiet syllables nearer to the loud ones made some lines sound less natural. The mouth follows the voice as it was before all that.

## The pictures on the start screen

`node assets/guide/portraits.mjs` draws the 3D figures of the tours in a browser and writes three pictures with a clear background to `public/images/guide/`: a portrait of each guide, and Vina as she greets with a sampeah. Run it again whenever a guide's look changes (`src/scene/guide/guideLooks.ts` and `guideMesh.ts`), so that the child on the start screen is the one who comes. It needs what the browser tests need, and no model.

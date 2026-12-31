# Dara's voice

How the tour guide's voice was made, and how to change what he says ([D47](../../plan/DECISIONS.md#d47-his-words-and-his-voice)). The app plays sound files that lie in `public/audio/guide/`; nothing here runs in the app or in the tests.

**The voice is made by a computer (AI), and it is no real person's.** The speech model [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) (OpenBMB, Apache-2.0) made the clip `voice.flac` from a description: "A cheerful ten-year-old boy, bright and clear young voice, friendly tour guide, speaking slowly". Every line, English or Khmer, is then spoken in the voice of that clip. The card on the screen says "AI voice".

| File | What it is |
|---|---|
| `voice.flac` | The clip that all lines take their voice from |
| `say.py` | How a line is said: "140 °C" is "one hundred and forty degrees" |
| `record.py` | Records lines, as often as asked: a **take** is one try at a line |
| `check.py` | Listens to the takes, picks the best one of each line, and names the lines that have none good enough |
| `join.py` | Joins the picks into one MP3 for each talk, and writes `src/data/guideVoice.json`: where each sentence begins, how his mouth moves, and a short code of the words that were said |

## To change what he says

1. **Change the English** in `src/data/guide.json`, and beside it the Khmer in `src/i18n/km/guide.json`. The English is the key there, so it changes in both. The [glossary](../../plan/khmer-glossary.md) says which words stay in English.
2. **See how it will be said:** `python assets/guide/say.py` prints every line that is spoken otherwise than it is written.
3. **Record it**, two takes or more. Only what is new is recorded; a line whose words have changed is new.

   ```
   python assets/guide/record.py MODEL_DIR TAKES_DIR --lang en km --takes 1 2
   ```

4. **Check it.** The script prints the lines to record again. Record more takes of those (`--takes 3 4 --only stage-4.2`) and check again.

   ```
   python assets/guide/check.py TAKES_DIR --km ASR_KM --km2 ASR_KM2 --en ASR_EN
   ```

5. **Join it:** `python assets/guide/join.py TAKES_DIR`, then `npm test -- tests/ui/guide tests/i18n`. These tests fail while a line on the card has other words than its recording, and name the talk.

`TAKES_DIR` is a folder of your own outside the project. The takes are not kept in git.

## What it needs

Python 3.13, `ffmpeg`, about 8 GB of free memory and no graphics card. On four processor cores a line takes about a quarter of a minute to record. The recorder and the recognisers want different versions of the same library, so each has an environment of its own:

| For | Install | Models, each a folder downloaded from Hugging Face |
|---|---|---|
| `record.py`, `join.py` | `voxcpm` 2.0.3, `torch` 2.9.1, `soundfile` | `openbmb/VoxCPM2` |
| `check.py` | `qwen-asr` 0.0.6, `librosa`, `soundfile`, `resemblyzer` 0.1.4, `speechmos` 0.0.1.1 | `seanghay/Qwen3-ASR-0.6B-Khmer` (`--km`), `seanghay/whisper-small-khmer-v2` (`--km2`), `Qwen/Qwen3-ASR-0.6B` (`--en`) |

All of them are free to use (Apache-2.0, MIT, BSD or ISC), and none of them ships with the app.

## What a good take is

`check.py` measures each take and holds it to these limits (`GOOD` in the script):

| What | How it is measured | Limit |
|---|---|---|
| The words | A speech recogniser writes down what it hears; the share of letters that differ from what was to be said. In Khmer two recognisers listen, and the better one counts | 12% |
| The sound | DNSMOS, which rates noise and distortion as listeners would, from 1 to 5 | At least 2.6 |
| The same boy | How like `voice.flac` the voice is (Resemblyzer), from 0 to 1 | At least 0.72 |
| The pitch | Against the middle of all takes | At most 1.2 times higher or lower |
| The pace | The same, by the letters a second | At most 1.45 times faster or slower |

**A recogniser is no listener.** It finds a word that is swallowed or a line that goes wrong at its end. It cannot tell whether the Khmer sounds natural. That needs a person who speaks it.

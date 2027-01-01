"""Listens to the takes of a guide's voice and picks the best one of each line.

    python assets/guide/check.py TAKES_DIR --guide vina --km ASR_KM --km2 ASR_KM2 --en ASR_EN

Nobody has to listen through all takes: speech recognisers write down what they hear, and the script compares it with what
was to be said. It also measures each take's pace, its pitch, how natural it sounds (Distill-MOS, 1 to 5), how clean it is
(DNSMOS, 1 to 5) and how like the guide's own clip it is (Resemblyzer, 0 to 1), so that one voice speaks throughout. What it
hears is kept in TAKES_DIR/<guide>/heard-<language>.json; the picks go to TAKES_DIR/<guide>/picks-<language>.json, and the
lines of which no take is good enough are printed, to be recorded again, with more steps for a more natural voice:

    python assets/guide/record.py MODEL_DIR TAKES_DIR --guide vina --lang km --takes 3 4 --steps 20 --only stage-4.2

The recognisers are Qwen3-ASR, for English as it comes and for Khmer as others have trained it further, and a Whisper
trained on Khmer; each is a folder as Hugging Face gives it.
"""
import argparse
import glob
import itertools
import json
import os
import re
import statistics
import sys
import unicodedata
import warnings

warnings.filterwarnings('ignore')
os.environ['TRANSFORMERS_VERBOSITY'] = 'error'
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import say  # noqa: E402
from join import finish, line_of  # noqa: E402

RATE = 16000
ANY = '*'
# So many takes are heard at a time.
BATCH = 12
# A breath takes about as long as so many letters.
BREATH = 6
# How natural a take sounds is measured in steps of 20 ms, and where the first one falls moves the mark of a take by up to
# half a point. So it is taken from these places within a step, and their mean counts.
SHIFTS_MS = (0, 5, 10, 15)
# A take is good enough within these. A child's voice wanders in pitch, and a short line tells little of whose it is.
GOOD = {'misheard': 0.12, 'natural': 3.6, 'clean': 2.6, 'like': 0.72, 'pitch': 1.2, 'pace': 1.45}


def letters(text: str, lang: str) -> list[str]:
    """What counts of a text: its letters, its numbers as words. In the Khmer an English word may come back in either script, so it stands as ANY."""
    if lang == 'en':
        return re.findall(r'[a-z]', re.sub(r'\bu ?h ?t\b', 'uht', say.say_en(text).lower()))
    text = say.say_km(unicodedata.normalize('NFC', text))
    text = re.sub(r'(យូ ?អេច ?ធី|ភី ?អេច|ដារ៉ា|វ[ីិ]ណា)', 'X', text)
    text = re.sub(r"[A-Za-z][A-Za-z'’-]*(?:\s+[A-Za-z][A-Za-z'’-]*)*", ANY, text)
    # The French "palette", which everyone spells in a way of their own.
    text = text.replace('ប៉ាឡែត', ANY)
    # Spellings that sound alike, and the sign that says a word again.
    for a, b in (('ឱ្យ', 'ឲ្យ'), ('ឱយ', 'ឲ្យ'), ('ណ្ដ', 'ណ្ត'), ('ន្ដ', 'ន្ត'), ('ស្ដ', 'ស្ត'), ('ក្ដ', 'ក្ត'), ('ម្ដ', 'ម្ត'), ('ប្ដ', 'ប្ត')):
        text = text.replace(a, b)
    return re.findall(r'[\u1780-\u17d3*]', text)


def length(text: str) -> int:
    """How much there is to say, for the pace: every letter, of both scripts, and a breath at the start and at each stop."""
    stops = len(re.findall(r'[.!?,;:។៖]+(?=\s*[^\s.!?,;:។៖])', text))
    return sum(letter.isalpha() or '\u17b4' <= letter <= '\u17d3' for letter in text) + BREATH * (1 + stops)


def misheard(said: list[str], heard: list[str]) -> float:
    """The share of the letters that were heard otherwise (edit distance); ANY takes whatever stands in its place."""
    heard = [letter for letter in heard if letter != ANY]
    row = list(range(len(heard) + 1))
    for letter in said:
        before = row
        free = letter == ANY
        row = [before[0] + (0 if free else 1)]
        for n, other in enumerate(heard, 1):
            if free:
                row.append(min(before[n], row[n - 1] + 0.05, before[n - 1]))
            else:
                row.append(min(before[n] + 1, row[n - 1] + 1, before[n - 1] + (letter != other)))
    return row[-1] / max(1, sum(letter != ANY for letter in said))


def load(path: str):
    import librosa
    import soundfile

    sound, rate = soundfile.read(path, dtype='float32')
    return librosa.resample(sound if sound.ndim == 1 else sound.mean(1), orig_sr=rate, target_sr=RATE)


def finished(path: str):
    """The take as the app will play it (join.py), for how it sounds matters there."""
    import numpy as np

    return np.frombuffer(finish(line_of(path), '-f', 'f32le', '-ar', str(RATE), '-'), dtype='<f4')


def spoken_s(sound) -> float:
    """How long the voice lasts, without the silence at both ends."""
    import librosa

    _, (start, end) = librosa.effects.trim(sound, top_db=38)
    return (end - start) / RATE


def naturalness():
    """Marks how natural a sound at RATE is, from 1 to 5, as listeners would (Distill-MOS)."""
    import distillmos
    import numpy as np
    import torch

    listener = distillmos.ConvTransformerSQAModel().eval()
    shifts = [ms * RATE // 1000 for ms in SHIFTS_MS]

    def mark(sound) -> float:
        with torch.no_grad():
            return float(listener(torch.from_numpy(np.stack([np.pad(sound, (shift, max(shifts) - shift)) for shift in shifts]))).mean())

    return mark


def measurer(guide: str):
    """Measures a take: its length, its pitch, how natural and how clean it sounds, and how like the guide's clip."""
    import librosa
    import numpy as np
    from resemblyzer import VoiceEncoder, preprocess_wav
    from speechmos import dnsmos

    natural = naturalness()
    voice = VoiceEncoder('cpu', verbose=False)
    own = voice.embed_utterance(preprocess_wav(load(f'{HERE}/{guide}.flac'), source_sr=RATE))

    def measure(path: str) -> dict:
        sound = load(path)
        pitch, voiced, _ = librosa.pyin(sound, fmin=90, fmax=600, sr=RATE, frame_length=1024)
        even = np.clip(sound / max(1e-6, np.abs(sound).max()) * 0.7, -1, 1)
        clean = dnsmos.run(even, sr=RATE)
        return {
            'seconds': round(spoken_s(sound), 2),
            'pitch': round(float(np.median(pitch[voiced & ~np.isnan(pitch)])), 1),
            'natural': round(natural(finished(path)), 2),
            'clean': round(float(clean['ovrl_mos']), 2),
            'like': round(float(np.dot(own, voice.embed_utterance(preprocess_wav(sound, source_sr=RATE)))), 3),
        }

    return measure


def qwen(model: str, lang: str):
    """Writes down what Qwen3-ASR hears in some takes."""
    import torch
    from qwen_asr import Qwen3ASRModel

    asr = Qwen3ASRModel.from_pretrained(model, dtype=torch.bfloat16, device_map='cpu', max_inference_batch_size=8, max_new_tokens=256)
    return lambda paths: [got.text for got in asr.transcribe(audio=paths, language=None if lang == 'km' else 'English')]


def whisper(model: str):
    """Writes down what the Khmer Whisper hears in some takes."""
    import torch
    from transformers import WhisperForConditionalGeneration, WhisperProcessor

    processor = WhisperProcessor.from_pretrained(model)
    asr = WhisperForConditionalGeneration.from_pretrained(model, dtype=torch.float32).eval()
    start = torch.tensor([[processor.tokenizer.convert_tokens_to_ids(word) for word in ('<|startoftranscript|>', '<|km|>', '<|transcribe|>', '<|notimestamps|>')]])

    def hear(path: str) -> str:
        sound = processor(load(path), sampling_rate=RATE, return_tensors='pt').input_features
        with torch.no_grad():
            words = asr.generate(sound, decoder_input_ids=start, max_new_tokens=220, use_cache=True)[0]
        return processor.tokenizer.decode(words, skip_special_tokens=True).strip()

    return lambda paths: [hear(path) for path in paths]


def read(path: str) -> dict:
    if not os.path.exists(path):
        return {}
    with open(path, encoding='utf8') as file:
        return json.load(file)


def write(path: str, what: dict) -> None:
    with open(path, 'w', encoding='utf8') as file:
        json.dump(what, file, ensure_ascii=False, indent=1)


def listen(args: argparse.Namespace, guide: str, lang: str, new: list[str], heard: dict, store: str) -> None:
    """Adds to `heard`, and to its file, what the recognisers and the measures say of some takes; a few at a time, so that a run that is stopped has lost little."""
    import torch

    torch.set_num_threads(args.threads)
    recognisers = [qwen(args.km if lang == 'km' else args.en, lang)]
    if lang == 'km' and args.km2:
        recognisers.append(whisper(args.km2))
    measure = measurer(guide)
    for n in range(0, len(new), BATCH):
        paths = new[n : n + BATCH]
        texts = [hear(paths) for hear in recognisers]
        for m, path in enumerate(paths):
            heard[os.path.basename(path)] = {'heard': [text[m] for text in texts], **measure(path)}
        write(store, heard)
        print(f'{guide} {lang}: heard {n + len(paths)} of {len(new)}', file=sys.stderr, flush=True)


def off(value: float, usual: float) -> float:
    """How many times too much or too little."""
    return max(value / usual, usual / value)


def main() -> None:
    args = argparse.ArgumentParser()
    args.add_argument('takes')
    args.add_argument('--km')
    args.add_argument('--km2')
    args.add_argument('--en')
    args.add_argument('--guide', nargs='+', choices=say.GUIDES, default=say.GUIDES)
    args.add_argument('--lang', nargs='+', choices=say.LANGS, default=say.LANGS)
    args.add_argument('--most', type=int, default=10**6, help='listen to no more than so many new takes; the next run goes on')
    args.add_argument('--threads', type=int, default=4)
    args = args.parse_args()

    from record import take_name

    for guide, lang in itertools.product(args.guide, args.lang):
        lines = say.lines(guide)
        store = f'{args.takes}/{guide}/heard-{lang}.json'
        heard = read(store)
        takes = [sorted(glob.glob(f"{args.takes}/{guide}/{glob.escape(take_name(line, lang, 0)[: -len('0.wav')])}*.wav")) for line in lines]
        new = [path for found in takes for path in found if os.path.basename(path) not in heard]
        if new[: args.most]:
            listen(args, guide, lang, new[: args.most], heard, store)

        said = [letters(line['say'][lang], lang) for line in lines]
        rows = [[(os.path.basename(path), heard[os.path.basename(path)]) for path in found if os.path.basename(path) in heard] for found in takes]
        usual_pitch = statistics.median(row['pitch'] for found in rows for _, row in found)
        long = [length(line['say'][lang]) for line in lines]
        usual_pace = statistics.median(row['seconds'] / long[n] for n, found in enumerate(rows) for _, row in found)
        picks: dict[str, str] = {}
        again = []
        for n, line in enumerate(lines):
            judged = []
            for name, row in rows[n]:
                wrong = min(misheard(said[n], letters(text, lang)) for text in row['heard'])
                pitch, pace = off(row['pitch'], usual_pitch), off(row['seconds'] / long[n], usual_pace)
                bad = {'misheard': wrong > GOOD['misheard'], 'natural': row['natural'] < GOOD['natural'], 'clean': row['clean'] < GOOD['clean'], 'like': row['like'] < GOOD['like'], 'pitch': pitch > GOOD['pitch'], 'pace': pace > GOOD['pace']}
                faults = [what for what, is_bad in bad.items() if is_bad]
                worth = 10 * len(faults) + 6 * wrong + 2 * (pitch - 1) + (pace - 1) + 3 * (4.5 - row['natural']) + (3.5 - row['clean']) + 3 * (1 - row['like'])
                told = f"{wrong:.2f} misheard, {row['pitch']:.0f} Hz, {row['seconds']} s, natural {row['natural']}, clean {row['clean']}, like {row['like']}"
                judged.append((worth, name, faults, told, row['heard'][0]))
            if not judged:
                continue
            _, name, faults, told, text = min(judged)
            picks[f"{line['talk']}.{line['n'] + 1}"] = name
            if faults:
                again.append((f"{line['talk']}.{line['n'] + 1}", ' '.join(faults), told, text))
        write(f'{args.takes}/{guide}/picks-{lang}.json', picks)
        print(f'{guide} {lang}: {len(picks)} of {len(lines)} lines have a take, {len(picks) - len(again)} a good one; {max(0, len(new) - args.most)} takes left to hear; usual pitch {usual_pitch:.0f} Hz')
        if again:
            print(f"to record again: --guide {guide} --lang {lang} --only {' '.join(row[0] for row in again)}")
        for row in again:
            print('  ' + ' | '.join(row))


if __name__ == '__main__':
    main()

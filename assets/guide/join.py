"""Makes the guides' sound files of the app from the picked takes (check.py): one for each guide, language and talk.

    python assets/guide/join.py TAKES_DIR --guide vina

It cuts the silence off each line, brings all lines to one loudness, joins a talk's lines with short pauses, makes the whole
clearer and louder (FINISH), and writes it as an MP3 to public/audio/guide/<guide>/<language>/<talk>.mp3. What the app must
know of each file goes to src/data/guideVoice.json: its length, where its sentences begin, how far the mouth is open twelve
times a second (0 shut to 9 wide open), a hash of the file, so that no browser keeps an old one, and a hash of its words, by
which the tests see that a changed line has not been recorded again. A guide's language is written only once all of its lines
have a take.
"""
import argparse
import hashlib
import itertools
import json
import os
import subprocess
import sys

import numpy as np
import soundfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import say  # noqa: E402
from record import take_name  # noqa: E402

RATE = 48000
MOUTH_HZ = 12
# The loudness of the speech itself, without its pauses, in dB below full scale: all lines come to it before they are finished.
LEVEL_DB = -20.5
# What makes the voice clear on small loudspeakers, in this order: what lies under a child's voice goes; the tones that tell one
# consonant from another come forward, and the breath above them; all of it comes up by 5 dB, and the loudest syllables give way
# slowly, so that no peak goes over the edge. It comes out at about -17 LUFS and sounds as natural as before (check.py's
# measure). A compressor, which brings the quiet syllables nearer to the loud ones, makes some lines sound worse.
FINISH = ','.join([
    'highpass=f=90',
    'equalizer=f=4000:t=o:w=1.8:g=2.5',
    'highshelf=f=9500:g=2',
    'volume=1.8',
    'alimiter=limit=0.8:level=false:attack=10:release=250:latency=1',
])
# Every tone a voice has, at a constant rate, so that a browser finds each sentence at its second.
FORMAT = ['-ar', str(RATE), '-b:a', '64k']
LEAD_S, TAIL_S = 0.12, 0.3
# Between two sentences; and where the next one shows another machine, so that the eye has time to follow.
PAUSE_S, PAUSE_TO_MACHINE_S = 0.42, 0.75
FADE_S = 0.012


def db(sound: np.ndarray) -> float:
    return 20 * np.log10(np.sqrt(np.mean(sound**2)) + 1e-9)


def frames(sound: np.ndarray, hz: float) -> np.ndarray:
    """The loudness in dB, `hz` times a second."""
    step = RATE / hz
    return np.array([db(sound[int(n * step) : int((n + 1) * step)]) for n in range(max(1, int(np.ceil(len(sound) / step))))])


def line_of(path: str) -> np.ndarray:
    """One line: its silence cut off, at the common loudness, and without a click at either end."""
    sound, rate = soundfile.read(path, dtype='float32')
    if rate != RATE:
        raise SystemExit(f'{path} has {rate} Hz, not {RATE}')
    loud = frames(sound, 100)
    said = np.flatnonzero(loud > loud.max() - 38)
    sound = sound[max(0, (said[0] - 3) * RATE // 100) : (said[-1] + 7) * RATE // 100].copy()
    loud = frames(sound, 50)
    speech = loud[loud > loud.max() - 25]
    sound *= 10 ** ((LEVEL_DB - 10 * np.log10(np.mean(10 ** (speech / 10)))) / 20)
    fade = int(FADE_S * RATE)
    sound[:fade] *= np.linspace(0, 1, fade)
    sound[-fade:] *= np.linspace(1, 0, fade)
    return sound


def mouth_of(sound: np.ndarray) -> str:
    """How far the mouth is open, as digits: the voice's loudness between a whisper and a full vowel."""
    loud = np.array([db(sound[max(0, int((n - 0.5) * RATE / MOUTH_HZ)) : int((n + 0.5) * RATE / MOUTH_HZ)]) for n in range(int(len(sound) / RATE * MOUTH_HZ) + 1)])
    opened = np.clip((loud - (LEVEL_DB - 17)) / 20, 0, 1)
    return ''.join(str(round(9 * each)) for each in opened)


def finish(sound: np.ndarray, *out: str) -> bytes:
    """The sound as the app plays it, as ffmpeg writes it for `out`."""
    command = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', FINISH, *out]
    return subprocess.run(command, input=sound.astype('<f4').tobytes(), stdout=subprocess.PIPE, check=True).stdout


def encode(sound: np.ndarray, path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    finish(sound, *FORMAT, '-map_metadata', '-1', '-fflags', '+bitexact', path)


def write(path: str, manifest: dict) -> None:
    """One line for each talk."""

    def block(rows: list[str], indent: str) -> str:
        return '{\n' + ',\n'.join(f'{indent}  {row}' for row in rows) + f'\n{indent}}}'

    guides = [f'"{guide}": ' + block([f'"{lang}": ' + block([f'{json.dumps(talk)}: {json.dumps(what)}' for talk, what in made.items()], '    ') for lang, made in langs.items()], '  ') for guide, langs in manifest.items()]
    with open(path, 'w', encoding='utf8') as file:
        file.write(block(guides, '') + '\n')


def main() -> None:
    args = argparse.ArgumentParser()
    args.add_argument('takes')
    args.add_argument('--guide', nargs='+', choices=say.GUIDES, default=say.GUIDES)
    args.add_argument('--lang', nargs='+', choices=say.LANGS, default=say.LANGS)
    args = args.parse_args()

    manifest_path = f'{say.ROOT}/src/data/guideVoice.json'
    manifest = {guide: {lang: {} for lang in say.LANGS} for guide in say.GUIDES}
    if os.path.exists(manifest_path):
        with open(manifest_path, encoding='utf8') as file:
            manifest.update(json.load(file))
    with open(f'{say.ROOT}/src/data/guide.json', encoding='utf8') as file:
        talks = json.load(file)['talks']
    silence = lambda seconds: np.zeros(int(seconds * RATE), dtype='float32')  # noqa: E731
    for guide, lang in itertools.product(args.guide, args.lang):
        script = say.lines(guide)
        with open(f'{args.takes}/{guide}/picks-{lang}.json', encoding='utf8') as file:
            picks = json.load(file)
        # A take of words that have changed since is none.
        missing = []
        for line in script:
            name = f"{line['talk']}.{line['n'] + 1}"
            if not picks.get(name, '').startswith(os.path.basename(take_name(line, lang, 0))[: -len('0.wav')]):
                missing.append(name)
        if missing:
            print(f'{guide} {lang}: no take of {" ".join(missing)}')
            continue
        made = {}
        for talk, lines in talks.items():
            parts, starts = [silence(LEAD_S)], []
            for n, line in enumerate(lines):
                if n > 0:
                    parts.append(silence(PAUSE_TO_MACHINE_S if 'point' in line else PAUSE_S))
                starts.append(round(sum(map(len, parts)) / RATE, 2))
                parts.append(line_of(f"{args.takes}/{guide}/{lang}/{picks[f'{talk}.{n + 1}']}"))
            sound = np.concatenate([*parts, silence(TAIL_S)])
            path = f'{say.ROOT}/public/audio/guide/{guide}/{lang}/{talk}.mp3'
            encode(sound, path)
            with open(path, 'rb') as file:
                digest = hashlib.sha256(file.read()).hexdigest()[:8]
            words = hashlib.sha256('\n'.join(line[lang] for line in script if line['talk'] == talk).encode()).hexdigest()[:8]
            made[talk] = {'hash': digest, 'words': words, 'lengthS': round(len(sound) / RATE, 2), 'startsS': starts, 'mouth': mouth_of(sound)}
        manifest[guide][lang] = made
        size = sum(os.path.getsize(f'{say.ROOT}/public/audio/guide/{guide}/{lang}/{talk}.mp3') for talk in talks)
        print(f"{guide} {lang}: {len(made)} talks, {sum(each['lengthS'] for each in made.values()) / 60:.1f} min, {size / 1e6:.2f} MB")
    write(manifest_path, manifest)


if __name__ == '__main__':
    main()

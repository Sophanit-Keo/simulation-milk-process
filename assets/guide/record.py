"""Records the guide's voice, line by line, with VoxCPM2 (github.com/OpenBMB/VoxCPM, Apache-2.0).

    python assets/guide/record.py MODEL_DIR OUT_DIR --lang km --takes 1 2

The voice is no real person's: voice.flac was made by the same model from the words "A cheerful ten-year-old boy, bright and
clear young voice, friendly tour guide, speaking slowly", and every line, Khmer or English, is spoken in the voice of that clip.
Each take is a file of its own, named by its line, its take and its words, so a run goes on where the last one stopped and a
line whose words have changed is recorded again. check.py picks the takes, join.py makes the sound files of the app.
"""
import argparse
import hashlib
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import say  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))


def take_name(line: dict, lang: str, take: int) -> str:
    words = hashlib.sha256(line['say'][lang].encode()).hexdigest()[:8]
    return f"{lang}/{line['talk']}.{line['n'] + 1}.{words}.{take}.wav"


def main() -> None:
    args = argparse.ArgumentParser()
    args.add_argument('model')
    args.add_argument('out')
    args.add_argument('--lang', nargs='+', default=['km', 'en'])
    args.add_argument('--takes', nargs='+', type=int, default=[1])
    args.add_argument('--only', nargs='*', help='lines, as talk.number: stage-4.2')
    args.add_argument('--threads', type=int, default=4)
    args = args.parse_args()

    import soundfile
    import torch
    from voxcpm import VoxCPM

    torch.set_num_threads(args.threads)
    model = VoxCPM.from_pretrained(args.model, load_denoiser=False, optimize=False, device='cpu')
    rate = model.tts_model.sample_rate
    for take in args.takes:
        for lang in args.lang:
            os.makedirs(f'{args.out}/{lang}', exist_ok=True)
            for index, line in enumerate(say.lines()):
                if args.only and f"{line['talk']}.{line['n'] + 1}" not in args.only:
                    continue
                path = f'{args.out}/{take_name(line, lang, take)}'
                if os.path.exists(path):
                    continue
                began = time.time()
                torch.manual_seed(1000 * take + index)
                sound = model.generate(text=line['say'][lang], cfg_value=2.0, inference_timesteps=10, reference_wav_path=f'{HERE}/voice.flac')
                soundfile.write(f'{path}.part', sound, rate, format='WAV', subtype='PCM_16')
                os.replace(f'{path}.part', path)
                print(f'{os.path.basename(path)}  {len(sound) / rate:.1f} s in {time.time() - began:.0f} s', flush=True)
    print('done', flush=True)


if __name__ == '__main__':
    main()

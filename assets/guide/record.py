"""Records a guide's voice, line by line, with VoxCPM2 (github.com/OpenBMB/VoxCPM, Apache-2.0).

    python assets/guide/record.py MODEL_DIR TAKES_DIR --guide vina --lang km --takes 1 2

No voice is a real person's: the same model made each guide's clip from words. vina.flac is "A warm and lively
twelve-year-old girl, sweet and clear voice, friendly tour guide, calm pace", dara.flac "A cheerful ten-year-old boy, bright
and clear young voice, friendly tour guide, speaking slowly". Every line, Khmer or English, is spoken in the voice of that clip.
Each take is a file of its own, TAKES_DIR/<guide>/<language>/…, named by its line, its take and its words, so a run goes on
where the last one stopped and a line whose words have changed is recorded again. check.py picks the takes, join.py makes the
sound files of the app.
"""
import argparse
import hashlib
import itertools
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
    args.add_argument('--guide', nargs='+', choices=say.GUIDES, default=say.GUIDES)
    args.add_argument('--lang', nargs='+', choices=say.LANGS, default=say.LANGS)
    args.add_argument('--takes', nargs='+', type=int, default=[1])
    args.add_argument('--only', nargs='*', help='lines, as talk.number: stage-4.2')
    args.add_argument('--steps', type=int, default=10, help='how finely the model works a sound out; more takes longer')
    args.add_argument('--threads', type=int, default=4)
    args = args.parse_args()

    import soundfile
    import torch
    from voxcpm import VoxCPM

    torch.set_num_threads(args.threads)
    model = VoxCPM.from_pretrained(args.model, load_denoiser=False, optimize=False, device='cpu')
    rate = model.tts_model.sample_rate
    for guide, take, lang in itertools.product(args.guide, args.takes, args.lang):
        os.makedirs(f'{args.out}/{guide}/{lang}', exist_ok=True)
        for index, line in enumerate(say.lines(guide)):
            if args.only and f"{line['talk']}.{line['n'] + 1}" not in args.only:
                continue
            path = f'{args.out}/{guide}/{take_name(line, lang, take)}'
            if os.path.exists(path):
                continue
            began = time.time()
            torch.manual_seed(1000 * take + index)
            sound = model.generate(text=line['say'][lang], cfg_value=2.0, inference_timesteps=args.steps, reference_wav_path=f'{HERE}/{guide}.flac')
            soundfile.write(f'{path}.part', sound, rate, format='WAV', subtype='PCM_16')
            os.replace(f'{path}.part', path)
            print(f'{guide} {os.path.basename(path)}  {len(sound) / rate:.1f} s in {time.time() - began:.0f} s', flush=True)
    print('done', flush=True)


if __name__ == '__main__':
    main()

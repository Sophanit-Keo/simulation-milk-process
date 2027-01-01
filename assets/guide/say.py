"""How a guide says a line: the spoken form of a subtitle, with its numbers and signs as words.

    python assets/guide/say.py          prints every line of the script whose spoken form differs from its subtitle

A subtitle says "140 °C", a voice "one hundred and forty degrees". Technical words stay as they are: the voice says them
in English, inside the Khmer too (plan/khmer-glossary.md).
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Who can say the lines (src/contracts/guide.ts). Each speaks in the voice of a clip of their own: vina.flac, dara.flac.
GUIDES = ['vina', 'dara']
LANGS = ['en', 'km']

# Words that a guide's voice stumbles over, take after take, spelt so that it says them right. The card shows them as they are written.
SPELT = {'vina': {'រថយន្តទូត្រជាក់': 'រថ-យន្ត ទូត្រជាក់ ', 'ស្ត្របឺរី': ' strawberry'}, 'dara': {}}

EN = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
KM = 'សូន្យ មួយ ពីរ បី បួន ប្រាំ ប្រាំមួយ ប្រាំពីរ ប្រាំបី ប្រាំបួន'.split()
KM_TENS = ['', 'ដប់', 'ម្ភៃ', 'សាមសិប', 'សែសិប', 'ហាសិប', 'ហុកសិប', 'ចិតសិប', 'ប៉ែតសិប', 'កៅសិប']
KM_UNITS = [(1_000_000, 'លាន'), (100_000, 'សែន'), (10_000, 'ម៉ឺន'), (1_000, 'ពាន់'), (100, 'រយ')]


def en_number(n: int) -> str:
    if n < 20:
        return EN[n]
    if n < 100:
        return EN_TENS[n // 10] + (f'-{EN[n % 10]}' if n % 10 else '')
    if n < 1000:
        return f'{EN[n // 100]} hundred' + (f' and {en_number(n % 100)}' if n % 100 else '')
    rest = n % 1000
    return f'{en_number(n // 1000)} thousand' + (f'{" and" if rest < 100 else ""} {en_number(rest)}' if rest else '')


def km_number(n: int) -> str:
    if n < 10:
        return KM[n]
    if n < 100:
        return KM_TENS[n // 10] + (KM[n % 10] if n % 10 else '')
    size, word = next(unit for unit in KM_UNITS if n >= unit[0])
    return km_number(n // size) + word + (km_number(n % size) if n % size else '')


NUMBER = r'(\d[\d,]*)(?:\.(\d+))?'


def say_en(text: str) -> str:
    """After its point a number is read digit by digit: 4.55 is "four point five five"."""
    text = text.replace('UHT', 'U H T').replace('P8', 'P 8').replace(' °C', ' degrees').replace('%', ' percent')
    text = text.replace('every 100 ', 'every hundred ')

    def words(found: re.Match) -> str:
        part = found.group(2)
        return en_number(int(found.group(1).replace(',', ''))) + (' point ' + ' '.join(EN[int(d)] for d in part) if part else '')

    return re.sub(NUMBER, words, text)


def say_km(text: str) -> str:
    """After its point a number is read as a number: 4.55 is "four point fifty-five". What is counted follows without a pause, an "and" with one."""
    text = text.replace('UHT', 'យូ អេច ធី').replace('pH', 'ភី អេច').replace('P8', 'ភី8').replace(' bar', 'បារ')
    text = text.replace(' °C', 'អង្សាសេ').replace('%', 'ភាគរយ').replace('៖', '។')
    text = re.sub(r'(?<=[\u1780-\u17d3]) (?=[\d.,]+អង្សាសេ)', '', text)
    text = re.sub(r'(?<=\d) (?=[\u1780-\u17d3])(?!ហើយ)', '', text)

    def words(found: re.Match) -> str:
        part = found.group(2)
        return km_number(int(found.group(1).replace(',', ''))) + ('ចុច' + km_number(int(part)) if part else '')

    return re.sub(NUMBER, words, text)


def name(guide: str) -> dict[str, str]:
    """The guide's name in each language, as the screen shows it."""
    with open(f'{ROOT}/src/i18n/km/screen.json', encoding='utf8') as file:
        return {'en': guide.capitalize(), 'km': json.load(file)[guide.capitalize()]}


def lines(guide: str) -> list[dict]:
    """The script as one guide says it, line by line: {talk, n, en, km} with the spoken forms beside them. {0} in a line is the guide's name."""
    with open(f'{ROOT}/src/data/guide.json', encoding='utf8') as file:
        talks = json.load(file)['talks']
    with open(f'{ROOT}/src/i18n/km/guide.json', encoding='utf8') as file:
        khmer = json.load(file)
    own = name(guide)
    out = []
    for talk, said in talks.items():
        for n, line in enumerate(said):
            en, km = line['text'].replace('{0}', own['en']), khmer[line['text']].replace('{0}', own['km'])
            spoken = say_km(km)
            for written, spelt in SPELT[guide].items():
                spoken = spoken.replace(written, spelt)
            out.append({'talk': talk, 'n': n, 'en': en, 'km': km, 'say': {'en': say_en(en), 'km': spoken}})
    return out


if __name__ == '__main__':
    for line in lines(GUIDES[0]):
        for lang in LANGS:
            if line['say'][lang] != line[lang]:
                print(f"{line['talk']}-{line['n'] + 1} {lang} | {line['say'][lang]}")

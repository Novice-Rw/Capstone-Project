#!/usr/bin/env python3
"""Bake the coaching cue catalogue into audio clips.

Reads the cue wording straight out of lib/core/coaching/coaching_cues.dart
so the clips cannot drift from the text the app shows on screen, then writes
web/audio/<lang>/<key>.mp3 for every cue in every language.

Why the Dart file is the source: the catalogue is what the app renders in
its banners and its results breakdown. If the clips came from a separate
list, a wording fix in one place would leave the other saying something
else, which is the exact failure this whole change set is undoing.

Voices
------
en  facebook/mms-tts-eng
rw  facebook/mms-tts-kin   (Meta MMS — the only openly available
                            Kinyarwanda TTS; no browser ships an rw voice)

Both are synthetic. A native-speaking clinician still has to sign off on the
Kinyarwanda wording, and recorded human audio should replace the generated
Kinyarwanda before this is put in front of trainees — see
docs/coaching_voice.md.

Usage
-----
    pip install torch transformers scipy
    python3 tools/prebake_cues.py              # all languages
    python3 tools/prebake_cues.py --lang rw    # one language
    python3 tools/prebake_cues.py --list       # print the catalogue, bake nothing
"""

from __future__ import annotations

import argparse
import pathlib
import re
import subprocess
import sys

REPO = pathlib.Path(__file__).resolve().parent.parent
CATALOGUE = REPO / "lib" / "core" / "coaching" / "coaching_cues.dart"
OUT_ROOT = REPO / "web" / "audio"

MODELS = {
    "en": "facebook/mms-tts-eng",
    "rw": "facebook/mms-tts-kin",
}

# MMS is trained on plain orthography. Typographic punctuation reaches the
# tokenizer as unknown characters and comes out as a pause or a click, so
# normalise it to ASCII rather than letting the model guess.
PUNCT = {
    "’": "'",   # right single quote
    "‘": "'",
    "“": '"',
    "”": '"',
    "—": ",",   # em dash -> a comma's worth of pause
    "–": ",",
    "…": ".",
}


def parse_catalogue() -> dict[str, dict[str, str]]:
    """Pull {key: {'en': ..., 'rw': ...}} out of the Dart const map.

    Deliberately a parser and not a generated JSON sidecar: a sidecar is one
    more artifact to forget to regenerate.
    """
    src = CATALOGUE.read_text()
    entries: dict[str, dict[str, str]] = {}

    # Each cue is a CoachingCue(...) literal. Capture the whole argument
    # list, then pull the named fields out of it.
    for block in re.findall(r"CoachingCue\((.*?)\n  \)", src, re.S):
        key = _field(block, "key")
        if key is None:
            continue
        en, rw = _field(block, "en"), _field(block, "rw")
        if not en or not rw:
            raise SystemExit(f"cue {key!r} is missing en or rw wording")
        entries[key] = {"en": en, "rw": rw}

    if not entries:
        raise SystemExit(f"parsed no cues out of {CATALOGUE}")
    return entries


def _field(block: str, name: str) -> str | None:
    """Read a single-quoted Dart string field, joining adjacent literals.

    Dart concatenates `'a' 'b'` implicitly and the catalogue uses that to
    wrap long cues across lines, so a naive single-literal match would
    silently truncate those.
    """
    m = re.search(rf"\b{name}:\s*((?:'(?:[^'\\]|\\.)*'\s*)+)", block)
    if not m:
        return None
    parts = re.findall(r"'((?:[^'\\]|\\.)*)'", m.group(1))
    text = "".join(parts)
    text = text.replace("\\'", "'").replace("\\n", " ")
    # \uXXXX escapes are how the catalogue writes typographic punctuation.
    text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda g: chr(int(g.group(1), 16)), text)
    return re.sub(r"\s+", " ", text).strip()


def normalise(text: str) -> str:
    for bad, good in PUNCT.items():
        text = text.replace(bad, good)
    return text


def bake(lang: str, cues: dict[str, dict[str, str]]) -> None:
    import scipy.io.wavfile
    import torch
    from transformers import AutoTokenizer, VitsModel

    name = MODELS[lang]
    print(f"[{lang}] loading {name}", flush=True)
    tok = AutoTokenizer.from_pretrained(name)
    model = VitsModel.from_pretrained(name)
    model.eval()

    out_dir = OUT_ROOT / lang
    out_dir.mkdir(parents=True, exist_ok=True)
    rate = model.config.sampling_rate

    for key, texts in cues.items():
        text = normalise(texts[lang])
        inputs = tok(text, return_tensors="pt")
        with torch.no_grad():
            wav = model(**inputs).waveform[0].cpu().numpy()

        tmp = out_dir / f"{key}.wav"
        scipy.io.wavfile.write(tmp, rate=rate, data=wav)

        mp3 = out_dir / f"{key}.mp3"
        # loudnorm: MMS output peaks around -13 dBFS, which is too quiet to
        # cut through a training room — a phone speaker next to a manikin
        # with several people talking. EBU R128 to -16 LUFS is the usual
        # target for speech on the web, and it also evens out the level
        # between clips, which matters more than absolute loudness: a cue
        # that is audibly quieter than the last one reads as less urgent
        # when it may be the more urgent of the two.
        #
        # 64 kbps mono is transparent for speech at this length and keeps the
        # whole catalogue near a megabyte, which matters because
        # VoiceClipPlayer preloads all of it at session start.
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp),
             "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
             "-ac", "1", "-ar", "24000", "-b:a", "64k", str(mp3)],
            check=True,
        )
        tmp.unlink()
        print(f"[{lang}] {key}.mp3  {mp3.stat().st_size // 1024} KB  {text}", flush=True)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", choices=sorted(MODELS), action="append")
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args()

    cues = parse_catalogue()
    if args.list:
        for key, texts in cues.items():
            print(f"{key}\n  en: {texts['en']}\n  rw: {texts['rw']}")
        print(f"\n{len(cues)} cues")
        return 0

    for lang in args.lang or sorted(MODELS):
        bake(lang, cues)
    return 0


if __name__ == "__main__":
    sys.exit(main())

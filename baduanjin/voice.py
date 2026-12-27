"""Render local Mandarin prompts from <folder>/course.json to a timed mono WAV.

Run python -B -X utf8 baduanjin/voice.py <folder> from the repository.
Speech times are in seconds. Optional "say" overrides the caption for SAPI.
The cache, report and WAV belong with local work files, outside the repository.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import wave

import imageio_ffmpeg
import numpy as np
from scipy.signal import resample_poly

RATE = 44100
MAX_TEMPO = 1.18
SPEAK = Path(__file__).resolve().parents[1] / "v2" / "speak.ps1"


def synthesize(cache, lines):
    """Reuse the project's SAPI rate, voice selection and 22.05 kHz file format."""
    cache.mkdir(parents=True, exist_ok=True)
    version = SPEAK.read_bytes()
    files = {text: hashlib.sha256(version + b"\0" + text.encode()).hexdigest() + ".wav"
             for text in lines}
    manifest = [dict(file=name, text=text) for text, name in files.items()]
    (cache / "phrases.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf8")
    shell = shutil.which("pwsh") or "powershell.exe"
    result = subprocess.run([shell, "-NoProfile", "-File", str(SPEAK), str(cache)],
                            stdout=subprocess.PIPE, check=True)
    return files, result.stdout.decode("utf8", errors="replace").strip()


def trim(samples):
    """Remove the long SAPI pauses but keep unvoiced consonants and releases."""
    audible = np.flatnonzero(np.abs(samples) > .002)
    if len(audible) < 100:
        raise ValueError("No audible speech in a prompt. Check its 'say' value.")
    return samples[max(0, audible[0] - round(.035 * RATE)):audible[-1] + round(.065 * RATE)]


def read_prompt(path):
    with wave.open(str(path), "rb") as source:
        if source.getparams()[:3] != (1, 2, RATE // 2):
            raise ValueError(f"Unexpected SAPI output {path.name}: {source.getparams()}")
        samples = np.frombuffer(source.readframes(source.getnframes()), "<i2")
    return trim(resample_poly(samples.astype(np.float32) / 32768, 2, 1))


def fit(samples, slot):
    # Prefer natural pacing. Reserve a short pause and allow for atempo's windowing.
    target = slot - min(round(.16 * RATE), slot // 12)
    if len(samples) <= target:
        return samples.copy(), 1.0
    tempo = min(MAX_TEMPO, len(samples) / target)
    cmd = [imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error",
           "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
           "-af", f"atempo={tempo:.8f}", "-f", "f32le", "pipe:1"]
    # Extra silence keeps the last phoneme clear of the time-stretch boundary.
    padded = np.pad(samples, (0, RATE // 10))
    output = subprocess.run(cmd, input=padded.astype("<f4").tobytes(),
                            stdout=subprocess.PIPE, check=True)
    return trim(np.frombuffer(output.stdout, "<f4")).copy(), tempo


def polish(samples):
    # Match active speech, excluding long pauses. Keep headroom for AAC encoding.
    active = samples[np.abs(samples) > .01]
    rms = np.sqrt(np.mean(active ** 2))
    gain = min(float(np.clip(.09 / rms, .75, 1.45)), .86 / np.max(np.abs(samples)))
    samples *= gain
    fade = np.sin(np.linspace(0, np.pi / 2, round(.01 * RATE))) ** 2
    samples[:len(fade)] *= fade
    samples[-len(fade):] *= fade[::-1]
    return round(float(20 * np.log10(gain)), 2)


def make(folder):
    course = json.loads((folder / "course.json").read_text(encoding="utf-8-sig"))
    total = round(course["duration"] * RATE)
    cues = sorted(course["cues"], key=lambda cue: cue["start"])
    starts = [round(cue["start"] * RATE) for cue in cues] + [total]
    lines, ends = [], []
    if not cues:
        raise ValueError("Expected at least one spoken cue")
    for i, cue in enumerate(cues):
        text = (cue.get("say") or cue["text"]).strip()
        if not text or text.startswith("<"):
            raise ValueError(f"Cue {i+1} needs plain speech text")
        end = round(cue["end"] * RATE)
        if not 0 <= starts[i] < min(starts[i+1], end) <= end <= total:
            raise ValueError(f"Invalid or duplicate cue times at cue {i+1}")
        lines.append(text)
        ends.append(min(starts[i+1], end))

    cache = folder / "voice-cache"
    files, voice = synthesize(cache, lines)
    track = np.zeros(total, dtype="<i2")
    report = dict(voice=voice, rate=RATE, samples=total, duration=total/RATE,
                  unique=len(files), cues=[], warnings=[], errors=[])
    for i, text in enumerate(lines):
        start, stop = starts[i], ends[i]
        prompt = read_prompt(cache / files[text])
        samples, tempo = fit(prompt, stop - start)
        gain = polish(samples)
        finish = start + len(samples)
        gap = (stop - finish) / RATE
        report["cues"].append(dict(
            index=i+1, text=cues[i]["text"], say=text, file=files[text],
            start=start/RATE, end=stop/RATE, actualEnd=finish/RATE,
            nativeDuration=len(prompt)/RATE, duration=len(samples)/RATE,
            tempo=round(tempo, 5), gainDb=gain, gap=gap))
        if gap < 0 or tempo > 1.10 or gap < .08:
            level = "errors" if gap < 0 else "warnings"
            note = f"#{i+1} at {start/RATE:.2f}s ({tempo:.2f}x, gap {gap:+.3f}s) {text}"
            report[level].append(note)
            print(level.upper(), note, file=sys.stderr)
        if finish <= stop:
            track[start:finish] = np.rint(samples * 32768).astype("<i2")

    (folder / "voice-report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf8")
    if report["errors"]:
        raise SystemExit("Shorten overlong cues or extend their time. voice.wav was not written.")
    with wave.open(str(folder / "voice.wav"), "wb") as out:
        out.setparams((1, 2, RATE, 0, "NONE", ""))
        out.writeframes(track.tobytes())
    print(f"{voice} | {len(lines)} cues, {len(files)} unique, {total/RATE:.3f}s, "
          f"{len(report['warnings'])} warnings")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    make(parser.parse_args().folder.resolve())

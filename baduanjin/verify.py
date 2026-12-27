"""Check an exported film against the local course, WAV and SAPI timing report.

Usage: python -B -X utf8 baduanjin/verify.py <work-folder> <movie.mp4>
Exit status is nonzero on failure. Frame indices start at zero, cue numbers at one.
"""
import argparse
import json
from pathlib import Path
import re
import subprocess
import wave

import imageio_ffmpeg
import numpy as np

FPS, RATE = 24, 44100
MIN_CORRELATION = .95


def decode(movie, *args):
    # Keep stream timestamps: resetting them independently could mask an A/V offset.
    result = subprocess.run(
        [imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-nostdin", "-nostats",
         "-xerror", "-err_detect", "explode", "-copyts", "-i", str(movie), *args],
        capture_output=True)
    if result.returncode:
        raise ValueError(f"FFmpeg decode failed (exit {result.returncode})")
    return result


def check_video(movie, course, errors):
    expected = round(course["duration"] * FPS)
    # Test all pixels in every frame. Only the two endpoint checks need showinfo.
    filters = f"blackframe=amount=0:threshold=32,select='eq(n,0)+eq(n,{expected-1})',showinfo"
    result = decode(movie, "-map", "0:v:0", "-vf", filters,
                    "-fps_mode", "passthrough", "-f", "null", "-")
    log = result.stderr.decode("utf8", errors="replace")
    frames = re.findall(r"frame:(\d+) pblack:(\d+) pts:\s*-?\d+ t:(\S+)", log)
    black = [int(i) for i, percent, _ in frames if int(percent) >= 98]
    drift = max((abs(float(t) - n/FPS) for n, (_, _, t) in enumerate(frames)), default=0)
    if len(frames) != expected or not frames:
        errors.append(f"Expected {expected} frames, decoded {len(frames)}")
    rate = re.search(r"config in time_base: \S+, frame_rate: (\d+/\d+)", log)
    fps = rate[1] if rate else None
    if fps != "24/1" or drift > .001:
        errors.append("Unexpected frame rate or frame timestamps")
    if black:
        errors.append(f"{len(black)} black frames")
    endpoints = [dict(size=size, checksum=checksum, luma=int(mean), contrast=float(std))
                 for size, checksum, mean, std in re.findall(
                     r" s:(\d+x\d+) .*?checksum:(\w+) .*?mean:\[(\d+).*?stdev:\[([\d.]+)", log)]
    if len(endpoints) != 2 or any(x["size"] != "1280x720" or x["contrast"] < 1
                                  for x in endpoints):
        errors.append("First or last frame missing, flat, or wrong resolution")
    return dict(frames=len(frames), expectedFrames=expected, fps=fps,
                maxDriftSeconds=round(drift, 7), blackFrames=len(black),
                firstBlackIndices=black[:10], endpoints=endpoints)


def check_audio(movie, course, folder, errors):
    report = json.loads((folder / "voice-report.json").read_bytes())
    cues = sorted(course["cues"], key=lambda cue: cue["start"])
    expected = round(course["duration"] * RATE)
    if (not cues or report["errors"] or report["samples"] != expected
            or report["rate"] != RATE or len(report["cues"]) != len(cues)):
        raise ValueError("Voice report incomplete or stale")
    # Account for container timestamps and AAC priming, with no correlation search.
    result = decode(movie, "-map", "0:a:0", "-af", f"aresample={RATE}:async=1:first_pts=0",
                    "-f", "f32le", "-ac", "1", "pipe:1")
    samples = np.frombuffer(result.stdout, "<f4")
    if abs(len(samples) - expected) > 2048:
        errors.append("Audio duration differs by more than two AAC frames")
    correlations, failed = [], []
    with wave.open(str(folder / "voice.wav"), "rb") as ref:
        if ref.getparams()[:4] != (1, 2, RATE, expected):
            raise ValueError("Unexpected reference WAV format or length")
        for number, (cue, line) in enumerate(zip(cues, report["cues"]), 1):
            start = round(cue["start"] * RATE)
            stop = round(line["actualEnd"] * RATE)
            if (round(line["start"] * RATE) != start or not start < stop <= round(cue["end"] * RATE)
                    or line["text"] != cue["text"] or line["say"] != (cue.get("say") or cue["text"]).strip()):
                raise ValueError(f"Stale voice report at cue {number}")
            ref.setpos(start)
            original = np.frombuffer(ref.readframes(stop-start), "<i2").astype(float) / 32768
            encoded = samples[start:stop]
            score = 0.
            if len(encoded) == len(original) and min(np.std(encoded), np.std(original)) > .002:
                score = float(np.corrcoef(original, encoded)[0, 1])
            if not np.isfinite(score) or score < MIN_CORRELATION:
                failed.append(number)
            correlations.append(round(score, 6) if np.isfinite(score) else 0)
    if failed:
        errors.append(f"{len(failed)} missing or mismatched cues")
    return dict(samples=len(samples), expectedSamples=expected, cues=len(cues),
                minimum=min(correlations), threshold=MIN_CORRELATION,
                failedCues=failed, correlations=correlations)


def verify(folder, movie):
    course = json.loads((folder / "course.json").read_bytes())
    errors = []
    result = dict(movie=movie.name, duration=course["duration"], errors=errors)
    for name, check, args in (("video", check_video, (movie, course)),
                              ("audio", check_audio, (movie, course, folder))):
        try:
            result[name] = check(*args, errors)
        except (ValueError, OSError, KeyError, wave.Error, EOFError) as exc:
            errors.append(f"{name}: {exc}")
    result["ok"] = not errors
    (folder / "verify-report.json").write_text(
        json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    print(json.dumps(result, ensure_ascii=False))
    return result["ok"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("movie", type=Path)
    args = parser.parse_args()
    raise SystemExit(0 if verify(args.folder, args.movie) else 1)

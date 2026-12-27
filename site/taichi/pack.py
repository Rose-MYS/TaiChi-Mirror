"""Make the online practice assets from a vetted offline Tai Chi build."""
import base64
import gzip
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path


def select(obj, keys):
    return {key: obj[key] for key in keys.split()}


def lesson(course):
    data = select(course, "id revision title duration")
    data["steps"] = [select(step, "id start end title cue marks") for step in course["steps"]]
    assert len(data["steps"]) == 24
    return data


def package(source, destination):
    original = json.loads(source.read_bytes())
    course = lesson(original["course"])
    course["performance"] = lesson(original["course"]["performance"])
    course["flow"] = original["course"]["flow"]
    course["sourceNote"] = "三维模拟示范 · 尚未经专业教练审定"
    assert (course["duration"], course["performance"]["duration"]) == (838, 348)
    # Only the synthesized prompts. Never copy the reference track or video data.
    sound = select(original["sound"], "guide cues")
    assert len(sound["cues"]) == 108 and sum(bool(c[3]) for c in sound["cues"]) == 24
    assert len(base64.b64decode(sound["guide"], validate=True)) < 1_500_000
    data = dict(online=True, course=course, sound=sound, mesh={}, icons={}, motion={})
    for name in ("prints", "heading"):
        data[name] = select(original[name], "class flow")

    with zipfile.ZipFile(destination, "w") as archive:
        def store(name, body):
            info = zipfile.ZipInfo("assets/" + name)
            archive.writestr(info, body, compress_type=zipfile.ZIP_DEFLATED)

        def binary(name, text, model=False):
            b = base64.b64decode(text, validate=True)
            raw = gzip.decompress(b)
            if model:
                assert raw[:4] == b"glTF"
                doc = json.loads(raw[20:20+int.from_bytes(raw[12:16], "little")])
                assert not doc.get("images") and not any("uri" in item for item in doc["buffers"])
                assert not re.search(rb"[A-Za-z]:[\\/]|https?://", raw[20:20+int.from_bytes(raw[12:16], "little")])
            path = name + "-" + hashlib.sha256(b).hexdigest()[:12] + ".bin"
            store(path, b)
            return {"url": "assets/" + path}

        for key in ("plain", "bamboo", "red", "sport", "jade", "man"):
            icon = original["icons"][key]
            assert icon.startswith("data:image/webp;base64,")
            data["icons"][key] = icon
            data["mesh"][key] = binary(key, original["mesh"][key], True)
        for key in ("jade", "man", "frog"):
            clips = data["motion"][key] = {}
            for clip in (("class", "flow", "laugh") if key == "frog" else ("class", "flow")):
                src = original["motion"][key][clip]
                clips[clip] = select(src, "tracks duration")
                clips[clip]["body"] = binary(key + "-" + clip, src["body"])
        manifest = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        assert not re.search(r"[A-Za-z]:[\\/]|https?://|sourceHash|sourceStart|teacher", manifest)
        store("manifest.json", manifest.encode())
        print(len(archive.filelist), "files,", len(manifest), "manifest characters")


if __name__ == "__main__":
    package(*map(Path, sys.argv[1:]))

"""Snapshot only the masked screens, recordings and effects used by these cuts."""

import hashlib
import json
from pathlib import Path
import re
import sys
import tarfile

root = Path(__file__).resolve().parent
public = root / "public"
bundle = root / "out/fabric-inputs.tar.xz"
lock = root / "inputs.sha256"


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def pack():
    paths = {"cap/manifest.json", "cap-ask/manifest.json"}
    paths.update(f"sfx/{name}.wav" for name in ["click", "whoosh", "key1", "key2", "key3"])
    for cut in ["film", "tour"]:
        info = json.loads((root / f"out/review/cut-{cut}.json").read_text(encoding="utf8"))
        for image in info["screens"]:
            if not re.fullmatch(r"cap(?:-ask)?/[\w-]+\.jpg", image):
                raise ValueError(image)
            paths.add(image)
        for name, scene in info["vo"].items():
            if scene["placeholder"] or not re.fullmatch(r"[\w-]+", name):
                raise ValueError(f"Missing or invalid recording for {name}")
            paths.update([f"vo2/{name}.mp3", f"vo2/{name}.json"])

    temp = bundle.with_suffix(".tmp")
    with tarfile.open(temp, "w:xz", preset=5) as archive:
        for name in sorted(paths):
            path = public / name
            member = tarfile.TarInfo(name)
            member.size = path.stat().st_size
            with path.open("rb") as src:
                archive.addfile(member, src)
    temp.replace(bundle)
    lock.write_text(f"{digest(bundle)}  {bundle.name}\n", encoding="ascii", newline="\n")
    print(f"Packed {len(paths)} inputs in {bundle}. Keep this archive private.")


def restore():
    if not bundle.is_file() or digest(bundle) != lock.read_text().split()[0]:
        raise SystemExit(f"Expected the private bundle at {bundle} matching {lock.name}")
    # Check for local edits before restoring any missing files.
    missing = {}
    with tarfile.open(bundle, "r:xz") as archive:
        for member in archive:
            path = public / member.name
            if not member.isfile() or not path.resolve().is_relative_to(public.resolve()):
                raise ValueError(member.name)
            data = archive.extractfile(member).read()
            if not path.exists():
                missing[path] = data
            elif digest(path) != hashlib.sha256(data).hexdigest():
                raise SystemExit(f"Local input differs: {path}. Back it up or use a clean checkout.")
    for path, data in missing.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("xb") as f:
            f.write(data)
    print(f"Verified the bundle and restored {len(missing)} missing inputs.")


if __name__ == "__main__":
    if sys.argv[1:] == ["pack"]:
        pack()
    elif sys.argv[1:] == ["restore"]:
        restore()
    else:
        raise SystemExit("Use inputs.py pack or inputs.py restore")

"""Check that every file a config.json (every caliber and variant) or a prototype's model.json names exists.

    python3 tools/check.py          (tools/build_all.py runs it last; exit 1 when a file is missing)

Each product keeps its own files: a variant (the foam deck, the foam drawer) uses the standard parts' files where they
are the same part, so nothing is stored twice.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                                              # noqa: E402

EXT = (".stl", ".svg", ".3mf", ".jpg", ".png")


def strings(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for v in o.values():
            yield from strings(v)
    elif isinstance(o, list):
        for v in o:
            yield from strings(v)


def json_files():
    """(path, its content expanded, the folder its paths are relative to)."""
    for prod in sorted((ROOT / "products").iterdir()):
        if (prod / "config.json").exists():
            yield prod / "config.json", CP.load(prod / "config.json"), prod
        for mj in sorted((prod / "prototype").rglob("model.json")) if (prod / "prototype").exists() else []:
            yield mj, json.loads(mj.read_text()), mj.parent


def missing():
    out = []
    for jf, data, base in json_files():
        for s in strings(data):
            if s.lower().endswith(EXT) and "/" in s and not (base / s).resolve().exists():
                out.append(f"{jf.relative_to(ROOT)}: {s}")
    return sorted(set(out))


def main():
    m = missing()
    print("\n".join(m) if m else "every referenced file exists")
    return 1 if m else 0


if __name__ == "__main__":
    sys.exit(main())

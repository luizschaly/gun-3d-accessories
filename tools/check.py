"""Check that every file a config.json (every caliber and variant) names exists, that the website says what the configs and
the docs say (tools/pages.py), that its pages ask for the scripts and styles as they are now (tools/stamp.py), and that no
two of the viewer's scripts give the same name to something.

    python3 tools/check.py          (tools/build_all.py runs it last; exit 1 when something is wrong)

Each product keeps its own files: a variant (the foam deck, the foam drawer) uses the standard parts' files where they
are the same part, so nothing is stored twice.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                                              # noqa: E402
import pages                                                         # noqa: E402
import stamp                                                         # noqa: E402

EXT = (".stl", ".svg", ".3mf", ".jpg", ".png", ".gz")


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


def missing():
    out = []
    for jf, data, base in json_files():
        for s in strings(data):
            if s.lower().endswith(EXT) and "/" in s and not (base / s).resolve().exists():
                out.append(f"{jf.relative_to(ROOT)}: {s}")
    return sorted(set(out))


def twice():
    """Names that two scripts of viewer.html declare: they share one scope, where the later function silently replaces the
    first (and a const stops the page)."""
    seen, out = {}, []
    for f in re.findall(r'<script src="([\w./-]+?\.js)', (ROOT / "viewer.html").read_text()):
        for n in set(re.findall(r"^(?:async )?(?:function\*?|const|let|var|class) (\w+)", (ROOT / f).read_text(), re.M)):
            if n in seen:
                out.append(f"{n}: in {seen[n]} and in {f}")
            seen[n] = f
    return out if seen else ["viewer.html: none of its scripts found"]


def main():
    m = missing()
    print("\n".join(m) if m else "every referenced file exists")
    behind = pages.stale()
    if behind:
        print("a config, the docs or index.html changed: run python3 tools/pages.py (" + ", ".join(str(p.relative_to(ROOT)) for p in behind) + ")")
    same = twice()
    if same:
        print("two of the viewer's scripts use one name for something:\n  " + "\n  ".join(same))
    old = stamp.stale()
    if old:
        print("viewer/ or site/ changed: run python3 tools/stamp.py, or returning visitors get old scripts with the new page")
    return 1 if m or behind or same or old else 0


if __name__ == "__main__":
    sys.exit(main())

"""Check that every file a config.json (every caliber and variant) names exists (of an STL, which isn't in git, the viewer's
small copy), that the website says what the configs and the docs say (tools/pages.py), that its pages ask for the scripts and styles as they are now (tools/stamp.py), that every product has a category, and that no
two of the viewer's scripts give the same name to something.

    python3 tools/check.py          (tools/build_all.py runs it last; exit 1 when something is wrong)

Each product keeps its own files: a variant (the foam deck, the foam drawer) uses the standard parts' files where they
are the same part, so nothing is stored twice.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                                              # noqa: E402
import pages                                                         # noqa: E402
import stamp                                                         # noqa: E402

EXT = (".stl", ".svg", ".3mf", ".jpg", ".png", ".gz")


def missing():
    out = []
    for prod in sorted(p.parent for p in ROOT.glob("products/*/config.json")):
        small = json.loads((prod / "viewer-meshes/index.json").read_text())
        for f in sorted(CP.files(CP.load(prod / "config.json"), *EXT)):
            if not (f in small and (prod / "viewer-meshes" / (f[:-4] + ".mesh.gz")).exists() if f.endswith(".stl") else (prod / f).resolve().exists()):
                out.append(f"{prod.name}: {f}")
    return out


def shelved():
    """Products without a category that is in the list (products.json)."""
    index = json.loads((ROOT / "products.json").read_text())
    known = {k["id"] for k in index["categories"]}
    return [f'{p["id"]}: {p.get("category", "none")}' for p in index["products"] if p.get("category") not in known]


def twice():
    """Names that two scripts of a page declare: they share one scope, where the later function silently replaces the
    first (and a const stops the page). The home page's cards are drawn by some of the viewer's."""
    out = []
    for page in ("viewer.html", "index.html"):
        seen = {}
        for f in re.findall(r'<script src="([\w./-]+?\.js)', (ROOT / page).read_text()):
            for n in set(re.findall(r"^(?:async )?(?:function\*?|const|let|var|class) (\w+)", (ROOT / f).read_text(), re.M)):
                if n in seen:
                    out.append(f"{page}: {n}: in {seen[n]} and in {f}")
                seen[n] = f
        if not seen:
            out.append(f"{page}: none of its scripts found")
    return out


def main():
    m = missing()
    print("\n".join(m) if m else "every referenced file exists")
    lost = shelved()
    if lost:
        print("products.json: a product needs the id of one of its categories:\n  " + "\n  ".join(lost))
        return 1                                                     # the pages can't be compared without it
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

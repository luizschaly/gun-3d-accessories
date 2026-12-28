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


def declared(js):
    """The names a script declares outside every bracket: each one of "const a = 1, b = 2", and those that {a, b: c} and [a, b] take apart."""
    names, i, depth, among, name, last = set(), 0, 0, False, False, ";"      # among: in a const, let or var, whose next comma brings another; name: what comes next is one; last: the character before, without the spaces
    while i < len(js):
        c, word = js[i], re.compile(r"[\w$]+").match(js, i)
        if js.startswith(("//", "/*"), i):
            i = js.find("\n", i) if js[i + 1] == "/" else js.find("*/", i) + 2
            continue
        if c in "'\"`" or c == "/" and last in "(,=:[!&|?{};+-*%<>~^":
            i, last = text(js, i), '"'
            continue
        if word:
            if not depth and name:
                names.add(word[0])
                name = False
            elif not depth and word[0] in ("const", "let", "var"):
                among = name = True
            elif not depth and word[0] in ("function", "class") and last in ";})":
                name = True
            i, last = word.end(), last if word[0] == "async" else "(" if word[0] == "return" else "a"
            continue
        if name and c in "{[":
            end, name = closing(js, i), False
            names.update(re.findall(r"([\w$]+)\s*(?=[,=}\]])", re.sub(r"[\w$]+\s*:|=[^,}\]]*", "", js[i:end + 1])))
            i = end + 1
            continue
        depth += (c in "([{") - (c in ")]}")
        if c == "(":
            name = False
        elif not depth and c in ",;":
            among = name = among and c == ","
        if not c.isspace():
            last = c
        i += 1
    return names


def closing(code, i):
    """Where the bracket at i closes."""
    depth = 0
    while i < len(code):
        if code[i] in "'\"`":
            i = text(code, i)
            continue
        depth += (code[i] in "([{") - (code[i] in ")]}")
        if not depth:
            return i
        i += 1
    raise ValueError("a bracket isn't closed")


def text(code, i):
    """Past the string, template or regular expression that starts at i."""
    end, i, among = code[i], i + 1, False
    while i < len(code):
        if code[i] == "\\":
            i += 1
        elif end == "`" and code.startswith("${", i):
            i = closing(code, i + 1)
        elif end == "/" and code[i] in "[]":
            among = code[i] == "["
        elif code[i] == end and not among:
            return i + 1
        i += 1
    raise ValueError("a string isn't closed")


def twice():
    """Names that two scripts of a page declare: they share one scope, where the later function silently replaces the
    first (and a const stops the page). The home page's cards are drawn by some of the viewer's."""
    out = []
    for page in ("viewer.html", "index.html"):
        seen = {}
        for f in re.findall(r'<script src="([\w./-]+?\.js)', (ROOT / page).read_text()):
            for n in sorted(declared((ROOT / f).read_text())):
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

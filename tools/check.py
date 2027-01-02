"""Check the table of ammo sizes (tools/ammo.py), that every file a config.json (every caliber and variant) names exists (of an STL, which isn't in git, the viewer's
small copy), that the products' parts are whole (partsData()), that where they rub is on both of them (tools/rubs.py: that needs trimesh and the STL files), that the print files the docs name do too, that the website says what the configs and the docs say (tools/pages.py), that its pages ask for the scripts and styles as they are now (tools/stamp.py), that every product has a category, that what the viewer's Custom size is told is what the generators would tell it now (tools/exports.py), and that no
two of a page's scripts give the same name to something (that needs Node).

    python3 tools/check.py          (tools/build_all.py runs it last; exit 1 when something is wrong)

Each product keeps its own files: a variant (the foam deck, the foam drawer) uses the standard parts' files where they
are the same part, so nothing is stored twice.
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import ammo                                                          # noqa: E402
import configpack as CP                                              # noqa: E402
import exports                                                       # noqa: E402
import pages                                                         # noqa: E402
import rubs                                                          # noqa: E402
import stamp                                                         # noqa: E402

EXT = (".stl", ".svg", ".3mf", ".jpg", ".png", ".gz")


def there(prod, small, f):
    """Whether a file a config names is there (small: the product's viewer-meshes/index.json)."""
    return f in small and (prod / "viewer-meshes" / (f[:-4] + ".mesh.gz")).exists() if f.endswith(".stl") else (prod / f).resolve().exists()


def missing():
    out = []
    for prod in sorted(p.parent for p in ROOT.glob("products/*/config.json")):
        small = json.loads((prod / "viewer-meshes/index.json").read_text())
        for f in sorted(CP.files(CP.load(prod / "config.json"), *EXT)):
            if not there(prod, small, f):
                out.append(f"{prod.name}: {f}")
    return out


def parts():
    """What is wrong with the parts as partsData() reads them (products/README.md, "Parts"): a field that is missing, an id that is there twice, a group that isn't
    known, a print file that isn't there, an assembled piece without the row that prints it. tools/parts_test.js checks the viewer's reader against this one."""
    out = {}                                                         # once each, though every caliber has it
    for prod in sorted(p.parent for p in ROOT.glob("products/*/config.json")):
        cfg, small = CP.load(prod / "config.json"), json.loads((prod / "viewer-meshes/index.json").read_text())
        known = {g["id"] for g in cfg.get("groups", [])}
        for v in cfg["versions"].values():
            wall = (v.get("accessories") or {}).get("items", [])
            for c in v.get("calibers", []):
                for variant, e in CP.variants(c):
                    if not (known or e.get("print_parts") or e.get("tray_parts")):      # a product that names no parts, like the smallest one (products/README.md)
                        continue
                    for front in v.get("fronts") or [None]:
                        ids, at = {}, f"{prod.name}: {c['id']} {variant}{' ' + front if front else ''}"
                        for r in CP.parts_data(cfg, v, c, variant, front):
                            printed = not r["bought"] and r["mat"] != "foam"
                            gone = [k for k in ("id", "name", "groups", "color", *(() if r["bought"] else ("file", "mat")), *(("g", "time") if printed else ())) if not r[k]]
                            wrong = [f"no {k}" for k in gone]
                            if r["id"] in ids:
                                wrong.append("its id is there twice")
                            if r["qty"] < 1:
                                wrong.append(f"there {r['qty']} times")
                            wrong += [f"the group {g} isn't in \"groups\"" for g in r["groups"] or [] if g not in known]
                            if r["file"] and not there(prod, small, r["file"]):
                                wrong.append(f"{r['file']} isn't there")
                            ids[r["id"]] = r
                            out.update({f"{prod.name}: {r['id'] or r['name']}: {w}": at for w in wrong})
                        for x in [*e.get("parts", []), *e.get("supports", {}).get("items", []), *wall]:
                            if variant in x.get("variants", [variant]) and x.get("front", front) == front and ids.get(x.get("id"), {}).get("groups", 0) != x.get("groups"):
                                out[f"{prod.name}: the assembled {x.get('name') or x.get('id')}: no row has its id and groups"] = at
    return [f"{what} ({at})" for what, at in out.items()]


def unprinted():
    """The print files (.3mf) that the docs and the configs' words name and that aren't there. "<caliber>" stands for any. Plans and specs are left out: they tell of what was meant."""
    words = {p: p.read_text() for p in (ROOT / f for f in subprocess.run(["git", "ls-files", "*.md"], cwd=ROOT, capture_output=True, text=True).stdout.split())
             if p.parent.name not in ("plans", "specs")} | {p: json.dumps(CP.load(p)) for p in ROOT.glob("products/*/config.json")}
    names = {(p, n) for p, text in words.items() for n in re.findall(r"[\w<>-]*print-[\w<>-]+\.3mf", text)}
    return sorted(f"{p.relative_to(ROOT)}: {n}" for p, n in names if not any(ROOT.glob("products/*/models/**/*" + re.sub("<.*?>", "*", n))))


def shelved():
    """Products without a category that is in the list (products.json)."""
    index = json.loads((ROOT / "products.json").read_text())
    known = {k["id"] for k in index["categories"]}
    return [f'{p["id"]}: {p.get("category", "none")}' for p in index["products"] if p.get("category") not in known]


def twice():
    """What Node finds wrong with all the scripts of a page as one module: two of them that declare one name. They share one scope, where the later function silently replaces the first (and a const stops the page);
    in a module both are an error that says the name. The home page's cards are drawn by some of the viewer's. None: there is no Node."""
    if not shutil.which("node"):
        return None
    out = []
    for page in ("viewer.html", "index.html", "print.html"):
        files = re.findall(r'<script src="([\w./-]+?\.js)', (ROOT / page).read_text())
        if not files:
            out.append(f"{page}: none of its scripts found")
            continue
        with tempfile.TemporaryDirectory() as folder:
            whole = Path(folder) / "page.mjs"
            whole.write_text(";\n".join((ROOT / f).read_text() for f in files))
            run = subprocess.run(["node", "--check", whole], capture_output=True, text=True)
        if run.returncode:
            at, line = re.search(r"page\.mjs:(\d+)", run.stderr), re.search(r"^\w*Error: .*", run.stderr, re.M)
            left = int(at[1]) if at else 1
            for f in files:                                          # which script that line is in
                n = (ROOT / f).read_text().count("\n") + 1
                if left <= n:
                    break
                left -= n
            out.append(f"{page}: {f}, line {left}: {line[0] if line else run.stderr.strip()}")
    return out


def main():
    table = ammo.problems(json.loads((ROOT / "calibers.json").read_text())["calibers"])
    if table:
        print("calibers.json:\n  " + "\n  ".join(table))
    m = missing()
    print("\n".join(m) if m else "every referenced file exists")
    gone = unprinted()
    if gone:
        print("print files that are named and aren't there:\n  " + "\n  ".join(gone))
    odd = parts()
    if odd:
        print("the products' parts (products/README.md, \"Parts\"):\n  " + "\n  ".join(odd))
    off = rubs.look()
    if off:
        print("where the products rub (products/README.md, \"Rubs\"):\n  " + "\n  ".join(off))
    elif off is None:
        print("left out: whether each zone where parts rub lies on both. It needs trimesh and the built STL files (tools/build_all.py)")
    lost = shelved()
    if lost:
        print("products.json: a product needs the id of one of its categories:\n  " + "\n  ".join(lost))
        return 1                                                     # the pages can't be compared without it
    behind = pages.stale()
    if behind:
        print("a config, the docs or index.html changed: run python3 tools/pages.py (" + ", ".join(str(p.relative_to(ROOT)) for p in behind) + ")")
    late = exports.old()
    if late:
        print("for Custom size (tools/exports.py):\n  " + "\n  ".join(f"{export} is old ({', '.join(changed)}): {do}" for export, changed, do in late))
    same = twice()
    if same:
        print("the scripts of a page don't go together (two may use one name for something):\n  " + "\n  ".join(same))
    elif same is None:
        print("left out: whether two scripts of a page use one name. It needs Node, which isn't installed")
    old = stamp.stale()
    if old:
        print("viewer/, site/ or print/ changed: run python3 tools/stamp.py, or returning visitors get old scripts with the new page")
    return 1 if table or m or gone or odd or off or behind or late or same or old else 0


if __name__ == "__main__":
    sys.exit(main())

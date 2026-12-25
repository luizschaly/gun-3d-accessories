"""Check that the slicer estimates in config.json still belong to the files they were made from.

Every print time and filament mass in a config.json was read off PrusaSlicer for one STL file. tools/estimates.json keeps
a fingerprint (SHA-1) of that file next to each estimate; the files' own are in viewer-meshes/index.json, so this needs no STL. When a generator changes a file, its estimate is out of date:
this script says which, so the part can be sliced again.

    python3 tools/estimates.py              check: list estimates whose file changed or has no fingerprint (exit 1 if any)
    python3 tools/estimates.py --record     after slicing again and updating the estimates: store the files' fingerprints
    python3 tools/estimates.py --record X   the same, only for the estimates whose key contains X ("9mm-luger", "v10 ");
                                            fingerprints of estimates no config.json has any more are dropped

An estimate's key is "<product> <version> <caliber> <part>", with the variant after the caliber for a variant's own
estimates ("cartridge-inserts v10 9mm-luger foam tray"; a variant's part sliced from the same file as the standard one
is the standard estimate). The sorter's parts are one machine's, not a caliber's: "cartridge-sorter v5 cup". The fingerprint follows the file's content, not its path, and the part's material when its
estimate names one.
"""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                             # noqa: E402
STORE = ROOT / "tools" / "estimates.json"


# the files a slider's print_parts entry was sliced from, by the start of its name (the names are the generator's)
SLIDER_FILES = {"fit test, two sleeve": ["coupon_sleeve"], "fit test, drawer": ["coupon_drawer"], "deck-click test": ["deck_click_tray", "deck_click_deck"],
                "stop bumpers": ["bumper"], "sleeve for columns": ["sleeve_column"], "sleeve": ["sleeve"], "sealing front": ["front"],
                "seal test cup": ["seal_test"], "silica cassette lid": ["silica_cassette_lid"], "silica cassette": ["silica_cassette"],
                "hole deck": ["hole_deck"], "drawer": ["insert"], "foam drawer": ["insert"]}


def slider_files(c, part):
    if part.get("mat") == "foam":
        return []                                   # cut from a sheet, not printed
    return [c["files"][k] for k in next(ks for n, ks in SLIDER_FILES.items() if part["name"].lower().startswith(n))]


def caliber_estimates(c):
    """Yield (part, [files relative to the product], estimate) for one caliber entry."""
    first = lambda pe: next(v for k, v in pe.items() if k.startswith("nozzle_"))
    pe, spe = c.get("print_estimate"), (c.get("split") or {}).get("print_estimate")
    if pe:
        yield "tray", [c["files"]["insert"]], pe
        for part, est in first(pe).get("parts", {}).items():
            yield part, [c["files"][part.replace("-", "_")]], est
    if spe:
        for part in first(spe):
            yield f"split {part}", [c["split"]["files"][part]], spe
    for part in c.get("print_parts", []) + c.get("options", []):
        files = slider_files(c, part)
        if files:
            yield part["name"], files, part


def estimates():
    """Yield (key, [files relative to the repository]) for every slicer estimate in every product's config.json."""
    for cfg_path in sorted(ROOT.glob("products/*/config.json")):
        prod = cfg_path.parent
        rel = lambda p: (prod / p).resolve().relative_to(ROOT).as_posix()
        for ver, v in CP.load(cfg_path)["versions"].items():
            machine = [p for p in v["calibers"][0].get("print_parts", []) if p.get("file")]      # each caliber lists the same ones
            for p in machine:
                yield f"{prod.name} {ver} {Path(p['file']).stem}", [rel(p["file"])], p.get("mat")
            for c in [] if machine else v["calibers"]:
                key = f"{prod.name} {ver} {c['id']}"
                std = {}
                for vn, e in CP.variants(c):
                    for part, files, est in caliber_estimates(e):
                        if vn == "insert":
                            std[part] = files
                        elif std.get(part) == files:
                            continue                       # the standard part's file: its estimate
                        yield f"{key}{'' if vn == 'insert' else ' ' + vn} {part}", [rel(p) for p in files], est.get("mat")
            for it in (v.get("accessories") or {}).get("items", []):
                yield f"{prod.name} {ver} accessories {it['id']}", [rel(it["file"])], None


def fingerprint(shas, mat=None):
    """The files' content, and the material when the estimate names one ("mat": a part moved to another material
    needs slicing again too)."""
    h = hashlib.sha1()
    for sha in shas:
        h.update(bytes.fromhex(sha))
    if mat:
        h.update(f"mat:{mat}".encode())
    return h.hexdigest()[:16]


def main(args):
    stored = json.loads(STORE.read_text()) if STORE.exists() else {}
    record = "--record" in args
    only = [a for a in args if a != "--record"]
    current, stale, missing = {}, [], []
    sha = {p.parent.parent.relative_to(ROOT).as_posix() + "/" + f: s for p in ROOT.glob("products/*/viewer-meshes/index.json") for f, s in json.loads(p.read_text()).items()}
    for key, files, mat in estimates():
        absent = [p for p in files if p not in sha]
        if absent:
            print(f"missing file for {key}: {', '.join(absent)}")
            continue
        current[key] = fp = fingerprint([sha[p] for p in files], mat)
        if key not in stored:
            missing.append(key)
        elif stored[key] != fp:
            stale.append((key, files))
    if record:
        chosen = [k for k in current if not only or any(o in k for o in only)]
        new = {k: v for k, v in stored.items() if k in current}      # drop estimates no config has any more
        new.update({k: current[k] for k in chosen})
        STORE.write_text(json.dumps(dict(sorted(new.items())), indent=0) + "\n")
        print(f"recorded {len(chosen)} fingerprints ({len(new)} in {STORE.relative_to(ROOT)})")
        return 0
    for key, files in stale:
        print(f"changed since sliced: {key}  ({', '.join(files)})")
    for key in missing:
        print(f"no fingerprint: {key}")
    if stale or missing:
        print(f"{len(stale)} estimates out of date, {len(missing)} without a fingerprint, of {len(current)}. "
              "Slice those files again, update the estimates, then run tools/estimates.py --record <key>.")
        return 1
    print(f"all {len(current)} slicer estimates match their files")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

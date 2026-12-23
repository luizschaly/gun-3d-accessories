"""Check that the slicer estimates in config.json still belong to the files they were made from.

Every print time and filament mass in a config.json was read off PrusaSlicer for one STL file. tools/estimates.json keeps
a fingerprint (SHA-1) of that file next to each estimate. When a generator changes a file, its estimate is out of date:
this script says which, so the part can be sliced again.

    python3 tools/estimates.py              check: list estimates whose file changed or has no fingerprint (exit 1 if any)
    python3 tools/estimates.py --record     after slicing again and updating the estimates: store the files' fingerprints
    python3 tools/estimates.py --record X   the same, only for the estimates whose key contains X ("9mm-luger", "v10 ");
                                            fingerprints of estimates no config.json has any more are dropped

An estimate's key is "<product> <version> <caliber> <part>", with the variant after the caliber for a variant's own
estimates ("cartridge-inserts v10 9mm-luger foam tray"; a variant's part sliced from the same file as the standard one
is the standard estimate). The fingerprint follows the file's content, not its path, and the part's material when its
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


def slider_files(c, part):
    """The files a slider's print_parts entry was sliced from (the names are the generator's)."""
    f, n = c["files"], part["name"].lower()
    if part.get("mat") == "foam":
        return []                                   # cut from a sheet, not printed
    if n.startswith("fit test"):
        return [f["coupon_sleeve" if "sleeve" in n else "coupon_drawer"]]
    if n.startswith("deck-click test"):
        return [f["deck_click_tray"], f["deck_click_deck"]]
    if n.startswith("stop bumpers"):
        return [f["bumper"]]
    if n == "sleeve for columns":
        return [f["sleeve_column"]]
    if n == "sleeve":
        return [f["sleeve"]]
    if n == "sealing front":
        return [f["front"]]
    if n.startswith("seal test cup"):
        return [f["seal_test"]]
    if n in ("silica cassette", "silica cassette lid"):
        return [f[n.replace(" ", "_")]]
    if n == "hole deck":
        return [f["hole_deck"]]
    if n in ("drawer", "foam drawer"):
        return [f["insert"]]
    raise KeyError(f"no file known for the part {part['name']!r}")


def caliber_estimates(c):
    """Yield (part, [files relative to the product], estimate) for one caliber entry."""
    pe = c.get("print_estimate")
    if pe:
        est = next(pe[k] for k in pe if k.startswith("nozzle_"))
        yield "tray", [c["files"]["insert"]], pe
        for part in est.get("parts", {}):
            yield part, [c["files"][part.replace("-", "_")]], est["parts"][part]
    spe = (c.get("split") or {}).get("print_estimate")
    if spe:
        est = next(spe[k] for k in spe if k.startswith("nozzle_"))
        for part in est:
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
            for c in v["calibers"]:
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


def fingerprint(files, mat=None):
    """The files' content, and the material when the estimate names one ("mat": a part moved to another material
    needs slicing again too)."""
    h = hashlib.sha1()
    for p in files:
        h.update(hashlib.sha1((ROOT / p).read_bytes()).digest())
    if mat:
        h.update(f"mat:{mat}".encode())
    return h.hexdigest()[:16]


def main(args):
    stored = json.loads(STORE.read_text()) if STORE.exists() else {}
    record = "--record" in args
    only = [a for a in args if a != "--record"]
    current, stale, missing = {}, [], []
    for key, files, mat in estimates():
        absent = [p for p in files if not (ROOT / p).exists()]
        if absent:
            print(f"missing file for {key}: {', '.join(absent)}")
            continue
        current[key] = fp = fingerprint(files, mat)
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

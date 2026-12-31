"""Slice every 3MF in a folder with the slicers that are here, and compare what comes out with what should be in it.

    PRINT_OUT=/tmp/plates node tools/print_test.js files          (files, and their expect.json)
    python3 tools/slicer_check.py /tmp/plates [expect.json]       (without the second: the folder's expect.json, if there is one)

It needs no profile of the reader's: it slices with settings that no part has (1 wall, 42 % infill, ...), so what a file sets is seen, and what it doesn't is seen
too. Looked at, in the G-code of each file:
  pieces     as many as there should be, each where the plate has it, as high as it is (by its outer walls, within NEAR mm)
  settings   what is extruded for each piece, by kind (walls, infill, solid layers, brim), against the same meshes in the same places without any settings in the file, sliced with the wanted ones given
             on the command line. So a wrong number of walls, a wrong infill or a brim that isn't there can't pass, whatever the slicer calls it
  change     one filament change where one is wanted: before the first layer that ends 0.1 mm or more above its height; else none
A file in PrusaSlicer's or OrcaSlicer's form (print/threemf.js) is held to its settings in that slicer; in the other, and a plain one in both, only the pieces are looked at, and that is said. OrcaSlicer's change isn't looked at: its files have none. Its command line may
move a plate's pieces all together: that is said, and let pass; its window does it always, which this script doesn't see. Which slicers were run, and which were not, is said at the end. A slicer that isn't here is no fault; no slicer at all is, and so is any difference: exit 1.

expect.json: {"<file>.3mf": {
  "bed": [w, d], "origin": [x, y],      mm; origin: where the printer counts the bed's front left corner. Without them: large enough, and 0, 0
  "nozzle": "0.4",                      or "0.6"
  "change": 0.6,                        the height of the filament change, mm; null: none, or the file doesn't have it (the plain form)
  "pieces": [{"name", "box": [x0, y0, x1, y1], "h",             one for each copy: where it lies, mm from the bed's front left corner, without its brim; how high it is
              "walls", "infill", "top", "bottom", "brim"}]}}    what the file sets for it, infill in %; one that is missing is the slicer's own choice. A plain file's have none of these
Without an expect.json a file is held against its own words: its objects, their places and what it sets. That shows what the slicer keeps, not that it is right.
"""
import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

NIX = lambda name: sorted(map(str, Path("/nix/store").glob(f"*-{name}-*/bin/{name}")))      # noqa: E731  (whatever versions of it are there)
PRUSA = ["/usr/bin/prusa-slicer", *NIX("prusa-slicer"), "prusa-slicer", "PrusaSlicer", "/Applications/PrusaSlicer.app/Contents/MacOS/PrusaSlicer"]
ORCA = [*NIX("orca-slicer"), "orca-slicer", "OrcaSlicer", "/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer"]
NEAR, ALIKE, LAYER, FIRST = 0.6, 0.02, 0.28, 0.2      # mm: a wall's middle is half a line inside the part, and thin tips are rounded; how much less or more may be extruded, as a share; the layers' height, coarse to be quick
ODD = {"walls": 1, "infill": 42, "top": 2, "bottom": 1, "brim": 0}      # no part has these; few walls and layers, so that there is infill to see in the smallest
NAMES = {"walls": "perimeters", "infill": "fill_density", "top": "top_solid_layers", "bottom": "bottom_solid_layers", "brim": "brim_width"}      # PrusaSlicer's
ORCAS = {"walls": "wall_loops", "infill": "sparse_infill_density", "top": "top_shell_layers", "bottom": "bottom_shell_layers", "brim": "brim_width"}
FORMS = {"prusa": ("Metadata/Slic3r_PE_model.config", NAMES, r'<metadata type="object"[^>]*>'), "orca": ("Metadata/model_settings.config", ORCAS, r"<metadata [^>]*>")}      # where each form has its settings


BRIM = {"Skirt/Brim", "Brim"}      # what the two call it; PrusaSlicer has it for no piece in particular


# ---------------------------------------------------------------- the files
def attrs(tag):
    return dict(re.findall(r'([\w:]+)="([^"]*)"', tag))


def plain(s):
    for a, b in (("&lt;", "<"), ("&gt;", ">"), ("&quot;", '"'), ("&amp;", "&")):
        s = s.replace(a, b)
    return s


def opened(path):
    """A 3MF: ({name: text}, its build items [(object id, tag, 12 numbers)], {object id: (lowest corner, highest corner)})."""
    with zipfile.ZipFile(path) as z:
        files = {n: z.read(n).decode() for n in z.namelist()}
    model, boxes = files["3D/3dmodel.model"], {}
    for tag, body in re.findall(r"<object ([^>]*)>(.*?)</object>", model, re.S):
        if made := re.search(r'<component objectid="(\d+)"/>', body):      # a copy, made of one mesh, as print/threemf.js writes it
            boxes[attrs(tag)["id"]] = boxes[made[1]]
            continue
        at = [[float(v) for v in re.findall(rf'<vertex [^>]*\b{k}="([^"]*)"', body)] for k in "xyz"]
        boxes[attrs(tag)["id"]] = [min(v) for v in at], [max(v) for v in at]
    items = [(attrs(t)["objectid"], t, [float(v) for v in attrs(t)["transform"].split()]) for t in re.findall(r"<item [^>]*>", model)]
    return files, items, boxes


def box_of(item, boxes):
    """Where an item lies, from above, and its height."""
    (x0, y0, _), (x1, y1, h) = boxes[item[0]]
    a, b, _, c, d, *_, x, y, _ = item[2]
    xs, ys = zip(*((p * a + q * c + x, p * b + q * d + y) for p in (x0, x1) for q in (y0, y1)))
    return [min(xs), min(ys), max(xs), max(ys)], h


def form_of(files):
    """Whose settings a file has: "prusa", "orca" or "" for a plain one."""
    return next((f for f, (name, *_) in FORMS.items() if name in files), "")


def own_words(files, items, boxes):
    """What a file says of itself, in expect.json's form."""
    said, (name, keys, tags) = {}, FORMS.get(form_of(files), ("", {}, ""))
    for tag, body in re.findall(r"<object ([^>]*)>(.*?)</object>", files.get(name, ""), re.S):
        said[attrs(tag)["id"]] = {m["key"]: plain(m["value"]) for m in map(attrs, re.findall(tags, body.split("<part ")[0]))}
    names = {attrs(t)["id"]: plain(attrs(t).get("name", "")) for t in re.findall(r"<object [^>]*>", files["3D/3dmodel.model"])}
    pieces = []
    for item in items:
        box, h = box_of(item, boxes)
        s = said.get(item[0], {})
        pieces.append({"name": s.get("name", names[item[0]]), "box": box, "h": h, **({"brim": 0} if said else {}), **{k: float(s[n].rstrip("%")) for k, n in keys.items() if n in s}})
    code = re.search(r"<code [^>]*>", files.get("Metadata/Prusa_Slicer_custom_gcode_per_print_z.xml", ""))
    return {"change": round(float(attrs(code[0])["print_z"]) - 0.1, 4) if code else None, "pieces": pieces}


def pieces_only(want):
    """The same without what another slicer's form says of the pieces: this one doesn't read it."""
    return {**want, "change": None, "pieces": [{k: p[k] for k in ("name", "box", "h")} for p in want["pieces"]]}


# ---------------------------------------------------------------- G-code
def told(path):
    """What a G-code prints: ({piece: {kind: mm of filament}}, {piece: [x0, y0, x1, y1, height]}, the heights of the layers, [the height of the layer that a filament change comes before])."""
    out, boxes, layers, changes = defaultdict(lambda: defaultdict(float)), {}, [], []
    x = y = e = 0.0
    kind = piece = None
    relative = waiting = False
    word = re.compile(r"([XYE])(-?[\d.]+)")
    with open(path, errors="replace") as f:
        for line in f:
            if line[0] == ";":
                if line.startswith((";TYPE:", "; FEATURE: ")):
                    kind = line.split(":", 1)[1].strip()
                elif line.startswith((";Z:", "; Z_HEIGHT: ")):
                    layers.append(float(line.split(":")[1]))
                    changes += [layers[-1]] * waiting
                    waiting = False
                elif line.startswith("; printing object"):
                    piece = line[17:].strip()
                elif line.startswith("; stop printing object"):
                    piece = None
            elif line.startswith("G1 "):
                got = dict(word.findall(line.split(";")[0]))
                nx, ny, ne = float(got.get("X", x)), float(got.get("Y", y)), float(got["E"]) if "E" in got else None
                more = 0 if ne is None else ne if relative else ne - e
                if more > 0 and (nx, ny) != (x, y) and kind:
                    out[piece][kind] += more
                    if kind in ("External perimeter", "Outer wall") and piece:
                        b = boxes.setdefault(piece, [math.inf, math.inf, -math.inf, -math.inf, 0])
                        b[:] = min(b[0], x, nx), min(b[1], y, ny), max(b[2], x, nx), max(b[3], y, ny), max(b[4], layers[-1] if layers else 0)
                if ne is not None:
                    e = ne
                x, y = nx, ny
            elif line.startswith("M600"):               # it stands after its layer's height, before anything of it is printed
                changes.append(layers[-1] if layers else 0)
            elif line.startswith("M83"):
                relative = True
            elif line.startswith("M82"):
                relative = False
            elif line.startswith("G92") and "E" in line:
                e = 0.0
    return out, boxes, layers, changes


def ran(cmd, tmp):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, timeout=900, cwd=tmp)      # OrcaSlicer leaves a result.json where it is run
    return r.returncode, (r.stderr + r.stdout).strip().replace("\n", " ")[-200:]


# ---------------------------------------------------------------- PrusaSlicer
def prusa(exe, path, tmp, want, wanted, tag):
    """Slices one 3MF, with the odd settings but for the wanted ones. Returns (G-code, None) or (None, what is wrong)."""
    (ox, oy), (w, d), s = want["origin"], want["bed"], {**ODD, **wanted}
    ini, out, n = tmp / f"{tag}.ini", tmp / f"{tag}.gcode", float(want["nozzle"])
    ini.write_text("\n".join(f"{k} = {v}" for k, v in {
        "bed_shape": f"{ox}x{oy},{ox + w}x{oy},{ox + w}x{oy + d},{ox}x{oy + d}", "max_print_height": 1000, "nozzle_diameter": n, "layer_height": LAYER, "first_layer_height": FIRST, "skirts": 0, "elefant_foot_compensation": 0,
        "gcode_label_objects": "octoprint", "start_gcode": "G28", **{NAMES[k]: f"{s[k]:g}" + "%" * (k == "infill") for k in NAMES}, "fill_pattern": "gyroid" if "infill" in wanted and s["infill"] < 100 else "rectilinear"}.items()) + "\n")
    code, say = ran([exe, "-g", "--dont-arrange", "--load", ini, "-o", out, path], tmp)
    return (out, None) if code == 0 and out.exists() else (None, f"it doesn't slice: {say}")


def bare(path, files, items, keep):
    """The file's meshes and places without its settings, and of its items only those to keep, with their objects: PrusaSlicer refuses a file with one that isn't placed.
    The model's own metadata stays: with PrusaSlicer's version mark it rounds otherwise, and a layer that lies just on a face of a part comes out differently."""
    used = {items[i][0] for i in keep}
    used |= {made for tag, made in re.findall(r'<object id="(\d+)"[^>]*><components><component objectid="(\d+)"', files["3D/3dmodel.model"]) if tag in used}
    model = re.sub(r"<object ([^>]*)>.*?</object>", lambda m: m[0] if attrs(m[1])["id"] in used else "", files["3D/3dmodel.model"], flags=re.S)
    start, end = model.index("<build>") + 7, model.index("</build>")
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for n in ("[Content_Types].xml", "_rels/.rels"):
            z.writestr(n, files[n])
        z.writestr("3D/3dmodel.model", model[:start] + "".join(items[i][1] for i in keep) + model[end:])


def shift_of(pieces, boxes, origin):
    """How far all pieces together lie from where they should: from the middle of all to the middle of all."""
    mid = [[sum(f(b[i + k] for b in some) for k, f in ((0, min), (2, max))) / 2 for i in (0, 1)] for some in ([p["box"] for p in pieces], list(boxes.values()))]
    return [b - a - o for a, b, o in zip(*mid, origin)]


def matched(pieces, boxes, origin, shift=(0, 0)):
    """[(piece, the name of it in the G-code)], and what is wrong with the places."""
    left, pairs, wrong = dict(boxes), [], []
    for p in pieces:
        want = [c + origin[i % 2] + shift[i % 2] for i, c in enumerate(p["box"])] + [p["h"]]
        off = {k: max(*(abs(a - b) for a, b in zip(b[:4], want)), abs(b[4] - want[4]) - LAYER) for k, b in left.items()}
        near = min(off, key=off.get, default=None)
        if near is None or off[near] > NEAR:
            wrong.append(f"{p['name']} isn't at {', '.join(f'{c:.1f}' for c in want[:4])}" + (f"; the nearest is {off[near]:.2f} mm off" if near else ""))
        else:
            left.pop(near)
            pairs.append((p, near))
    return pairs, wrong + [f"{k} is there and should not be" for k in left]


def compared(slicer, exe, want, tmp, opened_, out, pairs):
    """What is wrong with what is extruded for each piece. slicer: prusa or orca, below; out: what the file's own G-code has; pairs: [(piece, the name of it there)]. Each is held against the same mesh in the same place without the file's
    settings, sliced with the wanted ones: once for all pieces that are to have the same."""
    files, items, boxes = opened_
    wrong, groups, spots, brims = [], defaultdict(list), [box_of(i, boxes)[0] for i in items], 0
    brim_of = lambda told_: sum(kinds[k] for kinds in told_.values() for k in BRIM if k in kinds)
    for p, name in pairs:
        i = min(range(len(items)), key=lambda i: sum(abs(a - b - o) for a, b, o in zip(spots[i], p["box"], want["origin"] * 2)))
        groups[tuple((k, p[k]) for k in NAMES if k in p)].append((i, p, name))
    for g, (wanted, rows) in enumerate(groups.items()):
        bare(tmp / f"{g}.3mf", files, items, [i for i, *_ in rows])
        gcode, bad = slicer(exe, tmp / f"{g}.3mf", tmp, want, dict(wanted), f"bare{g}")
        if bad:
            return [bad]
        other, theirs, *_ = told(gcode)
        brims += brim_of(other)
        mine = [p for _, p, _ in rows]
        twins, lost = matched(mine, theirs, want["origin"], shift_of(mine, theirs, want["origin"]))
        if lost:
            return wrong + [f"in the copy to compare with, {w}" for w in lost]
        for (_, p, name), (_, twin) in zip(rows, twins):
            for kind in sorted({*out[name], *other[twin]} - BRIM):
                a, b = out[name][kind], other[twin][kind]
                if abs(a - b) > ALIKE * max(a, b) + 1.5:           # and 1.5 mm of filament, for the few lines of a small part
                    wrong.append(f"{p['name']}, {kind.lower()}: {a:.1f} mm of filament, where {', '.join(f'{k} {v:g}' for k, v in wanted)} gives {b:.1f}")
    if abs(brim_of(out) - brims) > ALIKE * brims + 0.1:
        wrong.append(f"brims of {brim_of(out):.1f} mm of filament, not {brims:.1f}")
    return wrong


def check_prusa(exe, path, want, tmp):
    opened_ = opened(path)
    if form_of(opened_[0]) == "orca":
        want = pieces_only(want)
    gcode, bad = prusa(exe, path, tmp, want, {}, "file")
    if bad:
        return [bad]
    out, at, layers, changes = told(gcode)
    pairs, wrong = matched(want["pieces"], at, want["origin"])
    first = next((z for z in layers if want["change"] and z > want["change"] + 0.1 - 1e-3), None)
    if changes != ([first] if want["change"] else []):
        wrong.append(f"the filament changes before the layers at {changes}, not {[first] if want['change'] else 'at all'}")
    return wrong if wrong or not any(k in p for p in want["pieces"] for k in NAMES) else compared(prusa, exe, want, tmp, opened_, out, pairs)


# ---------------------------------------------------------------- OrcaSlicer
def profile(root, kind, name):
    """One of Orca's own profiles, with all that it inherits."""
    d = json.loads(next(p for p in (root / kind).rglob("*.json") if p.stem == name).read_text())
    return {**(profile(root, kind, d["inherits"]) if d.get("inherits") else {}), **d}


def orca(exe, path, tmp, want, wanted, tag):
    """Slices one 3MF, as prusa() does. The odd shell is 2.5 mm thick and the odd brim 2 mm wide, so that a file that forgets to set either is seen."""
    top = Path(exe).resolve().parent.parent
    share = next((p for p in (top / "share/OrcaSlicer/profiles", top / "Resources/profiles", Path("/usr/share/OrcaSlicer/profiles")) if p.exists()), None)
    if not share:
        return None, "OrcaSlicer's own profiles aren't where they are looked for"
    (ox, oy), (w, d), s, here = want["origin"], want["bed"], {**ODD, "brim": 2, **wanted}, tmp / tag
    here.mkdir()
    area = [f"{ox}x{oy}", f"{ox + w}x{oy}", f"{ox + w}x{oy + d}", f"{ox}x{oy + d}"]
    more = {
        "machine": {"printable_area": area, "printable_height": "1000", "bed_exclude_area": ["0x0"], "nozzle_diameter": [want["nozzle"]]}, "filament": {},
        "process": {"layer_height": str(LAYER), "initial_layer_print_height": str(FIRST), "skirt_loops": "0", "elefant_foot_compensation": "0", "gcode_label_objects": "1", "exclude_object": "1", "enable_prime_tower": "0",
                    **{ORCAS[k]: f"{s[k]:g}" + "%" * (k == "infill") for k in ORCAS}, "brim_type": "outer_only" if s["brim"] else "no_brim", **{f"{k}_shell_thickness": "0" if k in wanted else "2.5" for k in ("top", "bottom")},
                    "sparse_infill_pattern": "gyroid" if "infill" in wanted and s["infill"] < 100 else "rectilinear"}}
    for kind, (brand, name) in {"machine": ("Custom", "MyMarlin 0.4 nozzle"), "process": ("Custom", "0.20mm Standard @MyMarlin"), "filament": ("OrcaFilamentLibrary", "Generic PLA @System")}.items():
        p = {**profile(share / brand, kind, name), **more[kind], "inherits": "", "from": "system"}
        p.pop("compatible_printers", None)
        (here / f"{kind}.json").write_text(json.dumps(p))
    code, say = ran([exe, "--load-settings", f"{here}/machine.json;{here}/process.json", "--load-filaments", f"{here}/filament.json", "--arrange", "0", "--orient", "0", "--slice", "0", "--outputdir", here, path], tmp)
    made = sorted(here.glob("*.gcode"))
    return (None, f"it doesn't slice to one plate: {say}") if code or len(made) != 1 else (made[0], None)


def check_orca(exe, path, want, tmp):
    opened_ = opened(path)
    if form_of(opened_[0]) == "prusa":
        want = pieces_only(want)
    gcode, bad = orca(exe, path, tmp, want, {}, "file")
    if bad:
        return [bad]
    out, at, *_ = told(gcode)
    if not at:
        return ["there is no piece in its G-code"]
    shift = shift_of(want["pieces"], at, want["origin"])
    pairs, wrong = matched(want["pieces"], at, want["origin"], shift)
    if not wrong and any(k in p for p in want["pieces"] for k in NAMES):
        wrong = compared(orca, exe, want, tmp, opened_, out, pairs)
    return wrong + ([f"moved together by {shift[0]:.1f}, {shift[1]:.1f} mm"] if max(map(abs, shift)) > NEAR and not wrong else [])


# ---------------------------------------------------------------- all of them
def found(paths):
    """The programs of these that are here, each once."""
    out = {}
    for p in filter(None, map(shutil.which, paths)):
        out.setdefault(Path(p).resolve(), p)
    return list(out.values())


def version(exe):
    """Its name and version, as its help has them."""
    with tempfile.TemporaryDirectory() as tmp:
        said = subprocess.run([exe, "--help"], capture_output=True, text=True, cwd=tmp).stdout
    return re.sub(r"[- ](\d[\d.]*).*", r" \1", next(line for line in said.splitlines() if "Slicer" in line)).strip()


def main():
    folder = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else sys.exit(__doc__)
    expect = Path(sys.argv[2]) if len(sys.argv) > 2 else folder / "expect.json"
    said = json.loads(expect.read_text()) if expect.exists() or len(sys.argv) > 2 else {}
    files = sorted(folder.glob("*.3mf"))
    slicers = [(version(p), p, check) for paths, check in ((PRUSA, check_prusa), (ORCA, check_orca)) for p in found(paths)]
    lost = [n for n in said if not (folder / n).exists()]
    if not files or not slicers or lost:
        sys.exit("no 3MF files in " + str(folder) if not files else f"not in {folder}: {', '.join(lost)}" if lost else "no slicer is here: nothing was checked")

    def one(job):
        (name, exe, check), path = job
        try:
            got = opened(path)
            words, form = own_words(*got), form_of(got[0])
            want = {"bed": [1000, 1000], "origin": [0, 0], "nozzle": "0.4", **(said.get(path.name) or words)}
            with tempfile.TemporaryDirectory() as tmp:
                wrong = check(exe, path, want, Path(tmp))
            if len(want["pieces"]) != len(words["pieces"]):
                wrong.append(f"{len(words['pieces'])} pieces in the file, not {len(want['pieces'])}")
        except Exception as e:                           # a slicer that hangs, or a file that is none: a fault of that file, and the others are checked all the same
            return name, path, 0, [f"{type(e).__name__}: {e}"], []
        notes = [w for w in wrong if w.startswith("moved together")] + ["its settings too"] * (check is (check_prusa if form == "prusa" else check_orca if form else None))
        return name, path, len(want["pieces"]), [w for w in wrong if w not in notes], notes

    bad = 0
    with ThreadPoolExecutor(4) as pool:
        for name, path, n, wrong, notes in pool.map(one, [(s, f) for f in files for s in slicers]):
            bad += bool(wrong)
            print(f"{'FAIL' if wrong else 'ok  '} {path.name}, {name}: {n} pieces" + "".join(f"\n       {w}" for w in wrong[:8]) + "".join(f"; {w}" for w in notes if not wrong) + ("" if path.name in said else "; held against its own words"), flush=True)
    print("run: " + "; ".join(f"{n} ({p})" for n, p, _ in slicers))
    print("not run: " + "; ".join([*(["PrusaSlicer"] if not found(PRUSA) else []), *(["OrcaSlicer"] if not found(ORCA) else []), "Bambu Studio, which this script can't check"]))
    print(f"{bad} FAILED" if bad else f"{len(files)} files as they should be")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()

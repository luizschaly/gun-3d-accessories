"""Test the slider's kit (products/cartridge-slider/kit.gz): lengthened as custom.json says and put together as a drawer and its frame are, it has to give the generator's own parts of that size.

    python3 tools/kit_test.py [width,depth,height ...]          every size below, or these only: about a minute and a half for all

Each size is held against two things, both made anew by the generator with that size: every piece of the kit by itself (kit.py, pieces()), and the finished parts of a drawer (tools/custom_truth.py). It prints how much they differ, mm3: what
only one of the two has. More than MOST fails. The kit is read here as the viewer has to read it, from custom.json alone, so this is also what to go by there: lengthened(), by_how_much(), put_together().
"""
import gzip
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from manifold3d import Manifold, Mesh, OpType

import custom_truth as CT

SLIDER = CT.ROOT / "products/cartridge-slider"
MOST = 1.0           # mm3
SIZES = ((108, 175, 90), (108, 175, 45), (150, 175, 90), (108, 150, 45), (180, 225, 90), (120, 200, 100),            # today's, low and with two drawers, and the plan's
         (86, 150, 60), (86, 225, 45), (180, 150, 45), (140, 225, 54), (86, 150, 90), (115, 225, 90), (86, 225, 100), (125, 150, 100), (155, 150, 92), (100, 225, 91), (123.5, 163.5, 50.5))       # the corners of the limits, and one between


# ---------------------------------------------------------------- reading it
def read():
    """(custom.json, {name: (its corners in mm, its triangles)})."""
    told, raw = json.loads((SLIDER / "custom.json").read_text()), gzip.decompress((SLIDER / "kit.gz").read_bytes())
    out = {}
    for name, k in told["kit"].items():
        end = k["at"] + 12 * k["corners"]
        corners, less = np.frombuffer(raw[k["at"]:end], "<i4").reshape(-1, 3), np.frombuffer(raw[end:end + 6 * k["triangles"]], "<u2")
        triangles, high = [], 0
        for v in less.tolist():                                      # one over the highest so far, less this
            triangles.append(high - v)
            high += v == 0
        out[name] = (corners * k["step"] + np.array(k["off"]), np.array(triangles).reshape(-1, 3))
    return told, out


def by_how_much(size, sizes):
    """What a part's "move" and "grow" go by, for a frame of this size."""
    (w, d, h), (tw, td, th), go = size, sizes["today"], sizes["travel"]
    dd, each = d - td, go["each"]
    joint = (each + go["deeper"] * dd,) * 2 if dd >= 0 else (each + dd, round(each + go["shallower"] * dd, 2))
    first = round(go["first"] * max(joint[1] / each, 1), 2)
    return {"dw": w - tw, "dd": dd, "dh": h - (th if h >= th else th / 2), "top": h - th, "runner": joint[0] - each, "tray": joint[1] - each, "first": first - go["first"]}


def lengthened(k, corners, by):
    """A part's corners in another size: all that are beyond a plane go on by its share, so what crosses it gets longer. For a shorter part they come back, and what is between goes."""
    share = lambda of: sum(by[name] * times for name, times in of.items())
    out = corners.copy()
    for axis, name in enumerate("xyz"):
        out[:, axis] += share(k["move"].get(name, {})) + sum(np.where(corners[:, axis] > at, share(of), 0.0) for at, of in k["grow"].get(name, []))
    return out


def solid(corners, triangles):
    m = Manifold(Mesh(corners.astype("f4"), triangles.astype("u4")))
    assert m.status().name == "NoError", m.status()
    return m


def put_together(told, kit, size, bay, drawers, front):
    """{file's name: a finished part}, but for what is made anew: the knob front is still without its vents, its card without its letters, and there is no tray and no pull front."""
    by, (w, _, h), today = by_how_much(size, told["sizes"]), size, told["sizes"]["today"]
    piece = {name: solid(lengthened(told["kit"][name], corners, by), triangles) for name, (corners, triangles) in kit.items()}
    right = lambda m: m.mirror((1, 0, 0)).translate((2 * told["sizes"]["at"][0] + w, 0, 0))         # noqa: E731
    both = lambda m: m + right(m)                                                                   # noqa: E731
    low = h < today[2]
    out = {name: piece[name] for name in ("runner", "runner-stop", "runner-spring", "clip", "tie", "pin")}
    frame = piece["frame-low" if low else "frame"] - piece["lines-low" if low else "lines"]
    for level in range(1 if low else 2):
        frame -= piece["grooves"].translate((0, 0, level * h / 2))
    out |= {"frame": frame, "base": piece["base"] - piece["foot-rooms"], "cover-plain": piece["cover-plain"] - piece["tie-rooms"]}
    if drawers > 1:
        out["divider"] = piece["divider"]
    slots, slot = told["kit"][f"silica-cassette-{bay}"]["slots"], []
    (x0, x1), (y0, y1), (z0, z1), band = slots["x"], slots["y"], slots["z"], slots["band"]
    x1, z1 = x1 + by["dw"], z1 + by["dh"]
    n, rows = int((x1 - x0 - slots["wide"]) / slots["step"]), int(np.ceil((z1 - z0 + band) / (slots["long"] + band)))
    long = (z1 - z0 + band) / rows - band
    for i in range(n + 1):
        for r in range(rows):
            slot.append(Manifold.cube((slots["wide"], y1 - y0, long)).translate(((x0 + x1) / 2 + (i - n / 2) * slots["step"] - slots["wide"] / 2, y0, z0 + r * (long + band))))
    out |= {f"silica-cassette-{bay}": piece[f"silica-cassette-{bay}"] - Manifold.batch_boolean(slot, OpType.Add), f"silica-cassette-lid-{bay}": piece[f"silica-cassette-lid-{bay}"]}
    if front == "knob":
        out |= {f"{name}-{bay}": piece[f"{name}-{bay}"] for name in ("knob", "knob-bar", "knob-roof", "knob-cam", "card-knob")}
        out |= {f"bolt-{bay}-left": piece[f"bolt-{bay}-left"], f"bolt-{bay}-right": right(piece[f"bolt-{bay}-left"])}
        out[f"front-knob-{bay}"] = piece[f"front-knob-{bay}"] - both(piece[f"tunnels-{bay}"]) - piece[f"pockets-{bay}"] - piece[f"card-place-{bay}"]
    # of the tray: its front end, and its sides' rails with their rooms
    end = piece[f"tray-front-{bay}"] - (piece["tray-slope"] if bay == "tall" else Manifold())
    return out, {"end": end, "rail": both(piece["rail"]), "room": both(piece["rail-room"]), "corner": both(piece[f"tray-corner-{bay}"])}, piece


# ---------------------------------------------------------------- the generator's own
def pieces(path):
    """This size's pieces and its knob fronts' vents, in a process that has the size."""
    sys.path.insert(0, str(SLIDER / "generator"))
    import module as M
    import front as F
    import kit as K
    save(path, {name: m for name, (m, *_) in K.pieces().items()} | {f"vents-{bay}": F.along_y(F.pattern_cut(bay, "stripes"), -F.FRONT_OUT - 1, F.PATTERN_D - F.FRONT_OUT) for bay in M.HAS})


def save(path, parts):
    out = {}
    for name, m in parts.items():
        mesh = m.to_mesh()
        out |= {f"{name}|corners": np.asarray(mesh.vert_properties)[:, :3], f"{name}|triangles": np.asarray(mesh.tri_verts)}
    np.savez(path, **out)


def saved(path):
    with np.load(path) as file:
        return {name[:-8]: solid(file[name], file[name[:-8] + "|triangles"]) for name in file.files if name.endswith("|corners")}


def differ(a, b):
    return (a - b).volume() + (b - a).volume()


def look(size, told, kit, tmp):
    """(What is wrong, {part: mm3 that it differs}) at a size."""
    w, d, h = size
    name, wrong, off = "x".join(f"{v:g}" for v in size), [], {}
    env = {**os.environ, "SLIDER_SIZE": ",".join(map(str, size))}
    subprocess.run([sys.executable, __file__, "pieces", f"{tmp}/{name}.npz"], env=env, check=True)
    own = saved(f"{tmp}/{name}.npz")
    knob_from = min((box["w"][0] for box in told["limits"]["fronts"]["knob"] if box["h"][0] <= h <= box["h"][1]), default=999)
    bays = (["small"] if "knob-small" in own else []) + (["tall"] if "knob-tall" in own else [])
    for bay in bays:
        front, cid = "knob" if w >= knob_from else "pull", "308-win" if bay == "tall" else "9mm-luger"
        out = Path(tmp) / f"{name}-{bay}"
        run = subprocess.run([sys.executable, CT.__file__, str(out), "drawer", cid, f"width={w}", f"depth={d}", f"height={h}", f"front={front}"], capture_output=True, text=True)
        assert not run.returncode, run.stderr[-800:]
        made, truth = CT.read(out)
        mine, tray, piece = put_together(told, kit, size, bay, made["drawers"], front)
        for part, m in piece.items():
            if part in own:
                off[f"piece {part}"] = differ(m, own[part])
        for part, m in mine.items():
            if part.startswith("card"):                              # its letters are made anew: the blank was looked at above
                continue
            if part.startswith("front-knob"):
                m, part = m - own[f"vents-{bay}"], part + "-stripes"
            off[part] = differ(m, truth[part])
            if len(m.decompose()) != 1:
                wrong.append(f"{part}: {len(m.decompose())} pieces")
        whole = truth["tray-foam"]
        free = tray["corner"] - tray["rail"]                        # where the bolts' legs go past, with the click's fingers in it
        off["the tray's front end"] = (tray["end"] - tray["room"] - whole).volume() + differ(whole ^ free, tray["end"] ^ free)
        off["the tray's rails"] = (tray["rail"] - whole).volume() + ((whole ^ tray["room"]) - tray["rail"]).volume()
        left = [part for part in truth if part not in [*mine, f"front-knob-{bay}-stripes", "tray-foam", "foam-pad", "front-pull-" + bay, "card-pull-foam", "card-knob"]]
        wrong += [f"the kit has no {part}" for part in left]
    missed = sorted(part for part in own if not part.startswith("vents") and f"piece {part}" not in off)
    return wrong + [f"not looked at: {part}" for part in missed] + [f"{part}: {v:.2f} mm3" for part, v in off.items() if v > MOST], off


def main(sizes):
    told, kit = read()
    packed = (SLIDER / "kit.gz").stat().st_size / 1000
    print(f"{len(kit)} pieces, {sum(len(t) for _, t in kit.values())} triangles, {packed:.0f} kB")
    bad = packed >= 400
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(os.cpu_count()) as pool:
        for size, (wrong, off) in zip(sizes, pool.map(lambda size: look(size, told, kit, tmp), sizes)):
            worst = sorted(off.items(), key=lambda v: -v[1])[:4]
            print("FAIL" if wrong else "ok  ", "x".join(f"{v:g}" for v in size), "most:", ", ".join(f"{part} {v:.2f}" for part, v in worst), *wrong, sep="\n       " if wrong else " ")
            bad |= bool(wrong)
    return bad


if __name__ == "__main__":
    if sys.argv[1:2] == ["pieces"]:
        sys.exit(pieces(sys.argv[2]))
    sys.exit(main([tuple(float(v) for v in at.split(",")) for at in sys.argv[1:]] or SIZES))

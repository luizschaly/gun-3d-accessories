"""A product's parts at a size of one's own, as its generator makes them: what tools/custom_test.js holds the parts of the viewer's Custom size against.

    python3 tools/custom_truth.py OUT drawer <caliber> [width=108 depth=175 height=90] [count=50] [foam=1] [front=knob] [silica=1] [moving=0]
    python3 tools/custom_truth.py OUT insert <caliber> [foam=1]                 the ready-made tray, its cassette and columns, and the foam pads: the trays' generator makes no other size
    python3 tools/custom_truth.py OUT pocket <caliber> [count=0] [ring=1]       the pocket can for so many rounds, its holes as its custom.json has them; 0: the ready-made one, its holes the generator's own
    python3 tools/custom_truth.py --looks OUT <caliber> [count=12]      the can's own checks (its generator's checks.py) on the parts in OUT, which the test wrote there as the page makes them: base, base-plain, lid, inlay, ring, test-lock-base, test-lock-lid
    python3 tools/custom_truth.py --check          the tests of this file, of the generators with a size, and of their limits: about 7 minutes

It writes OUT/<part>.bin for each part, named as its print file is: the corners (float32: x, y, z), then the triangles (int32: three corners each), and OUT/parts.json: {"caliber", "size", "count", "bay", "drawers", "holes": [[x, y]],
"rows", "cols", "wall" (between two holes), "parts": {name: {"corners", "triangles", "mm3", "box": [from, to]}}}. A part stands where it does in the slider: in the lowest drawer's coordinates (the generator's module.py), shut, its knob locked.
Without a count it is the most fifties that go in. moving=1: also what only bends as a drawer goes, "rails-0" to "rails-2", a tray's rails with nothing pressed, with the first releases pressed and with the second ones too, and "cam-pressed", the cam with its leaf in, as it is
between the knob's ends; and "moves": how high the knob's axis is, and {turn in degrees from locked: how far the bolts are out}. Of a tray parts.json has "size", "count" and "holes"; it stands on z = 0, its left front corner at 0, 0, the cassette and the columns on it and the pads in it. A can has those too; it stands on z = 0 and is shut, its axis at 0, 0.
"""
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SLIDER, TRAYS, CAN = (ROOT / f"products/{name}/generator" for name in ("cartridge-slider", "cartridge-inserts", "pocket-can"))
ASKS = {"drawer": {"width": 108.0, "depth": 175.0, "height": 90.0, "count": 0, "foam": 1, "front": "knob", "silica": 1, "moving": 0}, "insert": {"foam": 1}, "pocket": {"count": 0, "ring": 1}}


def drawer(cid, width, depth, height, count, foam, front, silica, moving=0):
    """One drawer and its frame, and what a column of such frames needs."""
    os.environ |= {"SLIDER_SIZE": f"{width:g},{depth:g},{height:g}", "SLIDER_COUNT": str(count), "SLIDER_SILICA": str(silica)}          # before module is read: it takes them as it starts
    sys.path.insert(0, str(SLIDER))
    import module as M
    import drawer as D
    import frame as B
    import front as F
    import joints as J
    import rail as R
    cal = M.caliber(cid)
    two = M.BAYS[cal.bay].drawers > 1
    parts = {"frame": B.frame(), **({"divider": B.divider()} if two else {}), "runner": R.runner(), "runner-stop": R.runner_stop(), "runner-spring": R.spring(), **D.parts(cal, front, bool(foam)),
             **({"foam-pad": D.pad(cal)["solid"]} if foam else {}), "clip": J.clip(), "base": B.base(), "cover-plain": B.cover("plain"), "tie": B.tie(), "pin": B.pin()}
    moves = {}
    if moving:
        parts |= {f"rails-{press}": D.both(R.rail("left", press)) for press in (0, 1, 2)} | {"cam-pressed": F.cam(cal.bay, F.LEAF[1] + F.LEAF_PRESSED)}
        moves = {"moves": {"axis": F.AXIS[cal.bay], "slides": {turn: F.slide(turn) for turn in (0, 15, 30, 45, 60, 75, 85, 90)}}}
    near = min(np.hypot(x - u, y - v) for x, y in cal.holes[:1] + cal.holes[len(cal.holes) // 2:][:1] for u, v in cal.holes if (u, v) != (x, y))
    return parts, {"size": [width, depth, height], "count": len(cal.holes), "bay": cal.bay, "drawers": 2 if two else 1, "holes": [[round(v, 4) for v in at] for at in cal.holes], "rows": cal.rows, "cols": cal.cols,
                   "wall": round(float(near) - cal.hole, 3)} | moves


def insert(cid, foam):
    """One layer of trays as it is ready-made."""
    sys.path.insert(0, str(TRAYS))
    import build as B
    import build_foam as BF
    import foam as F
    c = next(c for c in B.load_config()["versions"][B.VERSION]["calibers"] if c["id"] == cid)
    if foam:
        p, regions, block_holes, *_ = BF.foam_tray(c)
    else:
        p = B.parts(c)
    H = p["cal"]["H"]
    up = lambda m: m.translate((0, 0, H))
    parts = {"insert": p["tray"], "centre-cassette": up(p["centre"][0]), "centre-cassette-lid": up(p["centre"][1]), "rail-columns": up(p["rails"])}
    if foam:
        parts |= {f"foam-pad-{end}": B.ext(pad, H - F.RECESS, H - F.RECESS + F.SHEET_PAD) for end, pad in zip(("front", "back"), BF.pads_of(cid, regions, block_holes)[0])}
    return parts, {"size": [B.W, B.L, H], "count": len(p["d"].holes), "holes": [[round(v, 6) for v in at] for at in p["d"].holes]}


def can_modules():
    """The can's generator, its custom.py and its checks.py; the other products have files of those names too, so its own folder is the first each time."""
    def own(name):
        sys.path.insert(0, str(CAN))
        return __import__(name)
    return own("can"), own("custom"), own("checks")


def pocket(cid, count, ring):
    """A shut can, and the two pieces of its lock's test."""
    C, CU, _ = can_modules()
    k = CU.can(cid, count) if count else C.can(cid)
    parts = {"base": C.base(k, bool(ring)), "lid": C.lid(k), "inlay": C.inlay(k), **({"ring": C.ring(k)} if ring else {}), **C.lock_test(k)}
    return parts, {"size": [2 * k.r, 2 * k.r, k.high], "count": len(k.holes), "holes": [list(at) for at in k.holes], "turn": k.turn}


def looks(out, cid, count):
    """What the can's own checks find in the parts of OUT: 0 if all is well."""
    _, CU, K = can_modules()
    _, parts = read(out)
    built = [parts[name] for name in ("base", "base-plain", "lid", "inlay", "ring")] + [{name: m for name, m in parts.items() if name.startswith("test")}]
    b, wrong = K.Built(cid, CU.can(cid, count), built), 0
    for name, check_ in K.CHECKS.items():
        try:
            check_(b)
        except AssertionError as e:
            wrong += 1
            print(f"{cid} {count}, {name}: {e}")
    return wrong


MAKES = {"drawer": drawer, "insert": insert, "pocket": pocket}


def asked(kind, pairs):
    """What the command line asks for, of ASKS."""
    out = dict(ASKS[kind])
    for pair in pairs:
        name, _, value = pair.partition("=")
        if name not in out:
            sys.exit(f"{kind} has no {name}: there is {', '.join(out)}")
        out[name] = type(out[name])(value)
    return out


def write(out, kind, cid, **values):
    parts, more = MAKES[kind](cid, **values)
    out.mkdir(parents=True, exist_ok=True)
    table = {}
    for name, m in parts.items():
        mesh = m.to_mesh()
        corners, triangles = np.asarray(mesh.vert_properties)[:, :3].astype("<f4"), np.asarray(mesh.tri_verts).astype("<i4")
        (out / f"{name}.bin").write_bytes(corners.tobytes() + triangles.tobytes())
        box = m.bounding_box()
        table[name] = {"corners": len(corners), "triangles": len(triangles), "mm3": round(m.volume(), 2), "box": [[round(v, 3) for v in box[:3]], [round(v, 3) for v in box[3:]]]}
    (out / "parts.json").write_text(json.dumps({"caliber": cid} | more | {"parts": table}, indent=1) + "\n")


# ---------------------------------------------------------------- the tests
CASES = (                                            # the rest as ASKS has it. What there is to see of each: how many drawers, and a wall between two holes of so much at least
    ("9mm-luger", {}, 50, 2), ("308-win", {"foam": 0, "front": "pull"}, 50, 1), ("9mm-luger", {"width": 150, "height": 45, "count": 100, "foam": 0, "front": "pull", "silica": 0}, 100, 1),
    ("357-mag", {"width": 130, "depth": 190, "height": 53}, 50, 1), ("22-lr", {"depth": 150, "height": 45, "foam": 0, "silica": 0}, 100, 1), ("308-win", {"width": 180, "depth": 150, "height": 100, "count": 57, "front": "pull"}, 57, 1),
    ("45-acp", {"width": 86, "depth": 225, "height": 60, "front": "pull", "foam": 0}, 50, 1), ("38-tpc", {"width": 115, "depth": 160, "count": 48}, 48, 2), ("38-spl", {"width": 120, "foam": 0, "silica": 0}, 50, 1))
REFUSED = (("308-win", {"height": 60}, "too low"), ("9mm-luger", {"count": 400}, "no layout"), ("45-acp", {"width": 180, "depth": 225, "count": 130}, "no layout"), ("9mm-luger", {"width": -5}, "no frame"))
PAIRS_MM3 = 0.05    # two parts of a shut drawer share less: rounding, where they share a face


def same_as_today():
    """Given today's size and count as if they were any others, the generator lays out the rounds as the ready-made drawers are: best_layout() finds the same."""
    sys.path.insert(0, str(SLIDER))
    import module as M
    return [f"{cid}: {M.caliber(cid, n)[:6]} and not {M.caliber(cid)[:6]}" for cid in M.CALIBERS for n in (len(M.caliber(cid).holes),) if M.caliber(cid, n) != M.caliber(cid)] + [
        f"{cid}: {len(M.caliber(cid).holes)} are ready-made, and the most fifties are {M.best_layout(cid)}" for cid in M.CALIBERS if M.best_layout(cid) != M.best_layout(cid, len(M.caliber(cid).holes))]


def read(out):
    """The files as they are read again, as solids."""
    from manifold3d import Manifold, Mesh
    told, parts = json.loads((out / "parts.json").read_text()), {}
    for name, part in told["parts"].items():
        raw, n = (out / f"{name}.bin").read_bytes(), part["corners"] * 12
        corners, triangles = np.frombuffer(raw[:n], "<f4").reshape(-1, 3), np.frombuffer(raw[n:], "<i4").reshape(-1, 3)
        assert len(triangles) == part["triangles"] and triangles.max() < len(corners), f"{name}: not its corners and triangles"
        parts[name] = Manifold(Mesh(corners, triangles.astype("u4")))
    return told, parts


def looked_at(out, values, count, drawers):
    """What is wrong with the files in OUT: each part is one closed solid, the frame is as large as asked, the drawer holds as many as asked and goes in the frame, and no two parts of it share any room."""
    told, parts = read(out)
    want = ASKS["drawer"] | values
    wrong = [f"{name}: {len(m.decompose())} pieces, {m.status()}" for name, m in parts.items() if len(m.decompose()) != 1 or abs(m.volume() - told["parts"][name]["mm3"]) > 0.5]
    (x0, y0, z0), (x1, y1, _) = told["parts"]["frame"]["box"]
    size = x1 - x0, y1 - y0, parts["frame"].split_by_plane((0, 0, 1), z0 + want["height"] + 0.001)[1].bounding_box()[5] - z0        # its tabs stand out over that
    if np.abs(np.subtract(size, [want[k] for k in ("width", "depth", "height")])).max() > 0.01:
        wrong.append(f"the frame is {size}")
    if (told["count"], len(told["holes"]), told["drawers"]) != (count, count, drawers):
        wrong.append(f"{told['count']} rounds, {len(told['holes'])} holes, {told['drawers']} drawers, and not {count} in {drawers}")
    if told["wall"] < 1.6 or ("silica" in " ".join(parts)) != bool(want["silica"]) or ("divider" in parts) != (drawers == 2):
        wrong.append(f"wall {told['wall']}, parts {', '.join(parts)}")
    own = {name: m for name, m in parts.items() if name not in ("frame", "divider", "clip", "base", "cover-plain", "tie", "pin", "runner", "runner-stop", "runner-spring")}
    own["frame"] = parts["frame"]                    # a drawer hangs in the middle of its play there, as drawn
    names = list(own)
    wrong += [f"{a} and {b} share {v:.2f} mm3" for i, a in enumerate(names) for b in names[i + 1:] if (v := (own[a] ^ own[b]).volume()) > PAIRS_MM3]
    return wrong


NEAR = ((140, 91), (137, 95), (128, 95), (132, 91), (147, 91.5), (152, 90), (122.5, 94.5), (112, 97), (103, 91), (127, 52), (138, 47), (172, 48), (113, 94))       # fronts near a limit, most of them between the sizes that were measured
DEEPS = ((140, 210, 100), (95, 165, 60), (165, 220, 50))                 # and drawers between those whose runners were


def outside(boxes, front, w, h, now):
    """Which of a front's boxes hold w x h and promise more than now, what custom.py's fronts() found there, gives."""
    sys.path.insert(0, str(SLIDER))
    import custom as CU
    from checks_front import TORQUE
    wrong = []
    for box in (b for b in boxes if b["w"][0] <= w <= b["w"][1] and b["h"][0] <= h <= b["h"][1]):
        k = CU.LOADS.index(round(box["load"] * 1000))
        times, turns = (now["times"], 0.0) if front == "pull" else (now["times"][k], now["turns"][k]) if not now["fails"] else (0.0, None)
        if now["fails"] or times < box["times"] or turns is None or turns >= TORQUE:
            wrong.append(f"{front} {w} x {h} is in {box}, and it fails: {now}")
    return wrong


def limits():
    """custom.json is what the slider's custom.py makes of what it measured; and no size that failed, or whose knob turns too hard with a box's load, lies in that box."""
    sys.path.insert(0, str(SLIDER))
    import custom as CU
    data, packed = CU.everything()
    wrong = [] if CU.OUT.read_text() == CU.written(data) and CU.OUT.with_name("kit.gz").read_bytes() == packed else [f"{CU.OUT} is old: run {CU.HERE.relative_to(ROOT)}/custom.py"]
    boxes = json.loads(CU.OUT.read_text())["limits"]
    return wrong + [text for row in json.loads(CU.MEASURED.read_text())["fronts"] for front in ("knob", "pull")
                    for text in outside(boxes["two" if row["two"] else "fronts"][front], front, row["w"], row["h"], row[front])]


def between():
    """The same for NEAR and DEEPS, which the generator's checks look at now."""
    sys.path.insert(0, str(SLIDER))
    import custom as CU
    told = json.loads(CU.OUT.read_text())["limits"]
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        fronts = pool.map(lambda at: CU.process("fronts", (at[0], CU.DEEP[1], at[1]), True, "small" if at[1] <= CU.LOW[-1] else "tall"), NEAR)
        runners = pool.map(lambda size: CU.process("runners", size, True), DEEPS)
        wrong = [text for (w, h), now in zip(NEAR, fronts) for front in ("knob", "pull") for text in outside(told["fronts"][front], front, w, h, now[front])]
        for (w, d, h), now in zip(DEEPS, runners):
            table = told["carries"]["low" if h <= CU.LOW[-1] else "tall"]
            row, k = next(i for i, v in enumerate(table["w"]) if v >= w), next(i for i, v in enumerate(table["d"]) if v >= d)
            may = {name: min(table[name][row][k - 1:k + 1]) for name in ("good", "least", "slow")}
            is_ = {"good": min(now["good"], now["floor"]), "least": min(now["least"], now["floor"]), "slow": told["springs"] * 1000 - now["own"]}
            wrong += [f"a drawer {w} x {d} x {h} may hold {may}, and it stands {is_}"] * any(may[name] > is_[name] for name in may)
    return wrong


def check():
    found = {"today's layouts": same_as_today(), "limits": limits(), "sizes between those measured": between()}
    me = [sys.executable, str(Path(__file__).resolve())]
    with tempfile.TemporaryDirectory() as tmp:
        for k, (cid, values, count, drawers) in enumerate(CASES):
            pairs, out = [f"{name}={value}" for name, value in values.items()], Path(tmp) / str(k)
            run = subprocess.run([*me, str(out), "drawer", cid, *pairs], capture_output=True, text=True)
            found[f"{cid} {' '.join(pairs)}"] = [run.stderr[-600:]] if run.returncode else looked_at(out, values, count, drawers)
        for cid, foam in (("9mm-luger", 1), ("308-win", 0)):        # the viewer's tests look at them closer
            out = Path(tmp) / f"{cid}-{foam}"
            run = subprocess.run([*me, str(out), "insert", cid, f"foam={foam}"], capture_output=True, text=True)
            told, parts = read(out) if not run.returncode else ({}, {})
            found[f"the tray of {cid}, foam={foam}"] = [run.stderr[-600:]] if run.returncode else [f"{name}: {len(m.decompose())} pieces" for name, m in parts.items() if len(m.decompose()) != 1] + ["pads"] * (sum("pad" in name for name in parts) != 2 * foam)
        for count in (0, 30):
            out = Path(tmp) / f"can-{count}"
            run = subprocess.run([*me, str(out), "pocket", "9mm-luger", f"count={count}"], capture_output=True, text=True)
            told, parts = read(out) if not run.returncode else ({}, {})
            found[f"the can, count={count}"] = [run.stderr[-600:]] if run.returncode else [f"{name}: {len(m.decompose())} pieces" for name, m in parts.items() if len(m.decompose()) != 1 + (name == "inlay")] + [f"{told['count']} rounds"] * (told["count"] != (count or 12))
        for cid, values, why in REFUSED:
            pairs = [f"{name}={value}" for name, value in values.items()]
            run = subprocess.run([*me, tmp, "drawer", cid, *pairs], capture_output=True, text=True)
            found[f"{cid} {' '.join(pairs)} is refused"] = [] if run.returncode and why in run.stderr else [f"exit {run.returncode}: {run.stderr[-300:]}"]
    for what, wrong in found.items():
        print("FAIL" if wrong else "ok  ", what, *wrong, sep="\n       " if wrong else " ")
    return any(found.values())


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--check"]:
        sys.exit(check())
    if args[:1] == ["--looks"] and len(args) > 2:
        sys.exit(looks(Path(args[1]), args[2], asked("pocket", args[3:])["count"]))
    if len(args) < 3 or args[1] not in MAKES:
        sys.exit(__doc__)
    write(Path(args[0]), args[1], args[2], **asked(args[1], args[3:]))

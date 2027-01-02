"""What the viewer's Custom size needs to know of the slider, in the product's custom.json: the sizes it can be made in ("limits"), this generator's numbers ("sizes"), by caliber what differs ("calibers"), and the kit its parts
are made from ("kit": kit.py), whose corners and triangles are in kit.gz beside it. "from": a fingerprint of all that went into it (tools/exports.py).

    python3 products/cartridge-slider/generator/custom.py [OUT [CALIBERS]]      writes both from what was measured, in half a minute. OUT: another file, CALIBERS: than calibers.json
    python3 products/cartridge-slider/generator/custom.py measure    measures again first, into measured.json: three hours on 4 cores. After a change to a front, the runners, a check or calibers.json
    python3 products/cartridge-slider/generator/custom.py still      measured.json goes on counting: for a change to those files that changes no part and no check. It is a claim, and nothing here tests it
    python3 products/cartridge-slider/generator/custom.py stacks     whether frames from 45 to 100 high go on today's, under it and beside it, and are held and clipped: ten minutes
All of it goes by the ready-made sliders: with SLIDER_SIZE, SLIDER_COUNT or SLIDER_SILICA set for others it stops (module.py).

Measured is with this generator's own checks, each size in a process of its own (module.py reads the size as it starts):
  the fronts    at every width and height below, in the deepest frame, whose drawer is the heaviest: whether its cord or strip seals, the knob turns, no bolt wedges, its card has room, and how many times over its hooks, the
                tray's front, the bolts and the knob stand what they are put to; with the silica cassette, which is the heavier drawer
  the runners   at every width and depth below, with the cassette and without: how heavy the rounds may be, so that the runners and rails stand a full drawer, pulled all the way out, with a hand on its front; and so that it
                hangs over the bay's floor all the way, also from a thin printer
  the springs   once, for they are the same in every size: how heavy a drawer may be that is pulled open without care
viewer/fit-drawer.js works out a drawer and its frame with all that, by the rules of module.py written again: see there for what a number is for. A number of the design stands in the file that makes it and is only passed on here; DEEPER stands here, for no ready-made frame needs it.
A strength is to be OVER times at least; from LETS on a size is still made, with a warning. What seals, turns and fits keeps the checks' own limits.
"""
import functools
import itertools
import json
import math
import os
import queue
import re
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
MEASURED, OUT = HERE / "measured.json", HERE.parent / "custom.json"
WIDE = (86, 90, 100, 108, 110, 115, 120, 130, 140, 150, 160, 170, 175, 180)
LOW, TALL = (45, 50, 52, 53, 54, 55, 60), tuple(range(90, 101))      # between them no caliber needs a frame, and no knob front seals
CLOSER = (95, 105, 125, 135, 145, 155)         # as wide too, where a front is tall. On a low front every sum only goes one way with its width and its height, so a box is at its worst at a corner of it, and that was measured. On a
SPARE = {"turns": 5.0, "times": 0.1}           # tall one a bolt has two tips, and which of them lies on its ledge jumps from size to size: between two widths 5 mm apart a knob was seen to turn up to 4.5 N mm harder than at both
                                               # of them (128 between 125 and 130, 95 high), and its bolt's riser to stand 0.07 times less. So a tall knob front has so much to spare wherever it was measured
OVER_FLOOR = 0.02    # mm: and so much a drawer, over the bay's floor: twice as near as that is measured
DEEP = (150, 225)
LETS = 2.8
LOADS = (2500, 1800, 1200, 800)      # g of rounds in a drawer: the most that any may hold (module.py, LOAD), and as 150, 100 and 50 or so of the smaller ones weigh. How hard a knob turns goes by it
DEEPER = 5           # mm: where a count wants a frame deeper than today's, it is tried in such steps
GROWN = (20, 20, 5)  # mm: so much wider, deeper or higher a frame is made, to see how large its parts get (outlines)
STACKED = (45, 53, 60, 90, 100)
ACROSS, ALONG = (86, 108, 130, 150, 180), (150, 155, 160, 170, 175, 185, 200, 225)           # where the runners are looked at


# ---------------------------------------------------------------- measuring: in a process with a size
def tried(checks):
    """({name: why it failed}, the least strength sum of them all: (which, times)) of {name: a check}."""
    import checks_shared as S
    S.LETS[0], failed = 0.0, {}
    S.SUMS.clear()
    for name, check in checks.items():
        try:
            check()
        except Exception as e:                       # a shape that can't even be made is no size either
            failed[name] = f"{type(e).__name__}: {e}"[:200]
    which, times = min(S.SUMS, key=lambda v: v[1], default=("none", 99.0))
    return failed, (which, round(times, 2))


def fronts(bay):
    """{"knob", "pull": {"fails": {check: why}, "times", "least": how many times over each stands at least, and which sum that is}}; the knob's two for each of LOADS, and "turns": the N mm it takes then, None if the check has no
    answer; nothing where it fails at once. A heavier drawer hangs back more as the knob draws it in. Without the silica cassette it is lighter with the same rounds, so it needs no sum of its own."""
    import checks_front as C
    import checks_rail as CR
    import module as M
    of = lambda *checks: {f.__name__: lambda f=f: f(bay) for f in checks}
    bars = (C.bar_ends,) if C.divided(bay) else ()
    pull, least = tried(of(C.pull_front, C.fronts_alike, *bars))
    out = {"pull": {"times": least[1], "least": least[0], "fails": pull}}
    knob, alone = tried(of(C.seal_holds, C.card, C.air_tight))
    if knob:                                         # no weight mends that, and the rest takes most of the time
        return out | {"knob": {"times": [], "least": [], "turns": [], "fails": knob}}
    knob, more = tried(of(C.locks, C.pulls_in, C.never_wedges, C.goes_together, C.grid, C.fronts_alike, *bars))
    alone = min(alone, more, key=lambda v: v[1])
    own = max(CR.load(cal, front)[0] - len(cal.holes) * cal.round_g for cal in M.held(True) if cal.bay == bay for front in ("knob", "pull"))
    sums, turns = [], []
    for load in LOADS:
        CR.heaviest = lambda *_, load=load: (own + load, None)
        C.twists.cache_clear()
        failed, one = tried(of(C.knob_strong))
        knob |= failed
        sums.append(min(one, alone, key=lambda v: v[1]))
        try:
            turns.append(round(max(v[0] for opens in (False, True) for v in C.twists(bay, opens)[C.SPONGE_MPA[1]].values()), 1))
        except AssertionError:
            turns.append(None)
    return out | {"knob": {"times": [v for _, v in sums], "least": [name for name, _ in sums], "turns": turns, "fails": knob}}


def times(cal, front, rounds):
    """The runners' least sum with so many g of rounds, standing where this caliber's do."""
    import checks_rail as CR
    import checks_shared as S
    S.LETS[0] = 0.0
    g, y = CR.weights(cal, front)
    n = len(cal.holes)
    own, at, middle = g[:-n].sum(), (g[:-n] * y[:-n]).sum(), y[-n:].mean()
    S.SUMS.clear()
    CR.strong((float(own + rounds), float((at + middle * rounds) / (own + rounds))))
    return min(v for _, v in S.SUMS)


def stands(*loads):
    """How many times over the runners stand each of these loads, g of rounds, the worst caliber's drawer with the heavier front: what tools/custom_test.js holds the page's sum against."""
    import module as M
    return [min(times(cal, front, float(g)) for cal in M.held(True) for front in ("knob", "pull")) for g in loads]


def outlines(bay):
    """{"parts": {name: [w, d, h]}, each part as it lies when it prints, by its file's name without what only tells it from its like; "seals": mm of cord or strip (front.py, seal_long), and of the cord in a divider's ends; "out": how far
    a shut front stands out of the frame; "top": how high the front of its tray is; "lip": the lower edge of a pull front's hood}, of this size. Two small drawers in one frame are as large as one in a low frame."""
    import drawer as D
    import frame as B
    import front as F
    import joints as J
    import module as M
    import rail as R
    cal = min((c for c in M.held() if c.bay == bay), key=lambda c: c.H)             # a tray is as high as its front end, or as its caliber's hole block
    own = {front: D.parts(cal, front) for front in ("knob", "pull")}
    parts = {"frame": B.frame(), **({"divider": B.divider()} if M.LEVELS > 1 and M.OUT[0] <= M.TWO_TO + GROWN[0] else {}), "runner": R.runner(), "runner-stop": R.runner_stop(), "runner-spring": R.spring(), **own["knob"], **own["pull"],
             "clip": J.clip(), "base": B.base(), "cover-plain": B.cover("plain"), "tie": B.tie(), "pin": B.pin()}
    plain = lambda name: re.sub(r"-(small|tall|hexagons|stripes|foam)\b", "", name)
    return {"parts": {plain(name): [round(v, 3) for v in M.printed(name, m).bounding_box()[3:]] for name, m in parts.items()},
            "seals": {which: round(F.seal_long(bay, which), 2) for which in ("knob", "ring", "pull")} | {"bar": round(M.BAR, 2)},
            "out": {front: round(-min(m.bounding_box()[1] for m in of.values()), 2) for front, of in own.items()}, "top": round(F.front_top(bay), 4), "lip": round(F.LIP[bay], 4)}


def runners():
    """{"good", "least": g of rounds that the runners stand OVER and LETS times, the worst caliber's drawer with the heavier front; "floor": with so many the drawer still hangs OVER_FLOOR over what is under it; "own": what the
    heaviest drawer weighs without its rounds; "tray": the least of the trays' own sums, with LOAD in them}."""
    import checks_drawer as CD
    import checks_rail as CR
    import checks_shared as S
    import module as M
    S.LETS[0], bears = 0.0, {}
    for cal, front in itertools.product(M.held(True), CD.FRONTS):
        a, b = (1 / times(cal, front, g) for g in (500.0, M.LOAD))             # what bears is pressed by so much a g, so one over a sum is a straight line
        for name, want in (("good", S.OVER), ("least", LETS)):
            bears[name] = min(bears.get(name, M.LOAD), 500.0 + (1 / want - a) / (b - a) * (M.LOAD - 500.0))
    empty, far = [], []                              # of every drawer: what it weighs without its rounds, by how far back; and where its rounds' middle is
    for cal, front in itertools.product(M.held(True), CD.FRONTS):
        g, y = CR.weights(cal, front)
        n = len(cal.holes)
        empty.append((g[:-n].sum(), (g[:-n] * y[:-n]).sum()))
        far.append(y[-n:].mean())
    own = float(max(g for g, _ in empty))

    def hangs_over(rounds):
        """mm over the bay's floor, where that is least, the drawer as heavy as the heaviest and its weight as far in front as any's. From a thin printer, whose joints have the most play."""
        middle = min((gy + rounds * mid) / (g + rounds) for (g, gy), mid in zip(empty, far))
        CR.heaviest = lambda *_: (own + rounds, float(middle))
        return CR.over_floor(CR.frame(-S.FAT), -S.FAT)["over_mm"]
    some = 500.0
    a, b = hangs_over(some), hangs_over(M.LOAD)       # a runner bends by so much a g, so this is a straight line too
    bears["floor"] = min(M.LOAD, max(0.0, some + (a - OVER_FLOOR) / (a - b) * (M.LOAD - some)))
    tray = tried({cal.id: lambda cal=cal: CD.strong(cal) for cal in M.held(True)})[1] if M.DEPTH in DEEP else (None, None)
    return {name: int(v // 10 * 10) for name, v in bears.items()} | {"own": math.ceil(own)} | ({"tray": round(tray[1], 2)} if tray[0] else {})


def springs():
    """kg: so heavy a drawer may be, rounds and all, that its springs and fingers stand SPEED at a stop (checks_rail.py, cushions and yank)."""
    import checks_rail as CR
    good, bad = 1000, 2000                           # g
    while bad - good > 10:
        g = (good + bad) // 2
        CR.heaviest = lambda *_, g=g: (float(g), None)
        CR.cushions.cache_clear()
        failed, _ = tried({f.__name__: f for f in (CR.cushions, CR.yank)})
        good, bad = (good, g) if failed else (g, bad)
    return good / 1000


def to_file(path, m):
    import numpy as np
    mesh = m.to_mesh()
    np.savez(path, corners=np.asarray(mesh.vert_properties)[:, :3], triangles=np.asarray(mesh.tri_verts))


def from_file(path):
    import numpy as np
    from geometry import Manifold
    from manifold3d import Mesh
    with np.load(path) as file:
        return Manifold(Mesh(file["corners"], file["triangles"]))


def frame_to(path):
    """This size's frame, for another process."""
    import frame as B
    to_file(path, B.frame())


def low_to(folder):
    """What only a frame with one level has of the kit, for another process: each piece as a file, and a list of what else there is to say of them."""
    import kit as K
    found = {name: piece for name, piece in K.pieces().items() if name.endswith("-low")}
    for name, (m, *_) in found.items():
        to_file(f"{folder}/{name}.npz", m)
    return {name: more for name, (_, *more) in found.items()}


def stacks(path, how):
    """A frame of this size and today's (from frame_to()), or two of this size: how one goes on the other, is held and clipped, over each other and side by side with their bottoms level, by checks_joints.py's own checks; as drawn
    and from a printer FAT off. how: "its like", "on today's" or "today's on it"."""
    import checks_frame as CF
    import checks_joints as C
    import module as M
    from checks_shared import FAT, printed_off
    todays, usual = from_file(path), C.pair

    def pair(seam, fat=0.0):
        other = printed_off("frame", todays, fat)
        if how == "its like" or seam not in ("over", "beside"):
            return usual(seam, fat)
        if seam == "beside":
            return C.frame(fat), C.beside(other, fat)
        return (other.translate((0, 0, M.HIGHER)), C.above(C.frame(fat), fat)) if how == "on today's" else (C.frame(fat), C.above(other, fat))
    C.pair, out = functools.cache(pair), {}
    for fat in (0.0, FAT, -FAT):
        out[f"{fat:+.1f}"] = CF.stack("over", fat)[2] | {"beside": C.clip_goes(fat, ("beside",))["beside"]}
    return out


CELLS = {"fronts": fronts, "runners": runners, "stands": stands, "outlines": outlines, "springs": springs, "stack": stacks, "frame": frame_to, "low": low_to}


CORES = queue.SimpleQueue()
for core in range(os.cpu_count()):
    CORES.put(core)


def process(what, size, silica, *more):
    """One of CELLS in a slider of that size, on a core of its own: Manifold's threads, side by side with those of others, take four times as long."""
    env = {**os.environ, "SLIDER_SIZE": ",".join(map(str, size)), "SLIDER_SILICA": str(int(silica)), "OPENBLAS_NUM_THREADS": "1"}      # numpy's threads only wait for each other
    env.pop("SLIDER_COUNT", None)
    core = CORES.get()
    only = (lambda: os.sched_setaffinity(0, {core})) if hasattr(os, "sched_setaffinity") else None                 # Linux has it
    try:
        run = subprocess.run([sys.executable, __file__, what, *more], env=env, capture_output=True, text=True, preexec_fn=only)
    finally:
        CORES.put(core)
    if run.returncode:
        raise RuntimeError(f"{what} {size}: {run.stderr[-2000:]}")
    return json.loads(run.stdout.splitlines()[-1])


def measure():
    import module as M
    t0, done, start = time.time(), itertools.count(1), exports().made_from(exports().MEASURED)
    jobs = [("fronts", (w, DEEP[1], h), True, "small") for w in WIDE for h in LOW] + [("fronts", (w, DEEP[1], h), True, "tall") for w in sorted(WIDE + CLOSER) for h in TALL]
    jobs += [("fronts", (w, DEEP[1], int(M.TODAY[2])), True, "small") for w in WIDE if w <= M.TWO_TO]
    jobs += [("runners", (w, d, h), silica) for w in ACROSS for d in ALONG for h in (LOW[-1], TALL[-1]) for silica in (True, False)] + [("springs", M.TODAY, True)]

    def one(job):
        out = process(*job)
        print(f"{next(done)} of {len(jobs)}, {time.time() - t0:.0f} s: {job}", file=sys.stderr, flush=True)
        return out
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        found = list(pool.map(one, jobs))
    rows, quick = {"fronts": [], "runners": []}, found.pop()
    for (what, (w, d, h), silica, *bay), now in zip(jobs, found):
        if what == "fronts":
            rows[what].append({"w": w, "h": h, "two": bay == ["small"] and h not in LOW} | now)
        elif silica:
            rows[what].append({"w": w, "d": d, "h": h} | now)
        else:                                        # the same size comes with the cassette first
            rows[what][-1] |= {name: (max if name == "own" else min)(v, now[name]) for name, v in rows[what][-1].items() if name in now}
    lines = {what: ",\n".join("  " + json.dumps(row) for row in of) for what, of in rows.items()}
    MEASURED.write_text(f'{{"from": {json.dumps(start)},\n"springs": {quick},\n' + ",\n".join(f'"{what}": [\n{of}\n ]' for what, of in lines.items()) + "}\n")
    print(f"{MEASURED}: {len(jobs)} measured in {(time.time() - t0) / 60:.0f} minutes", file=sys.stderr)
    now = exports().made_from(exports().MEASURED)
    if changed := sorted(name for name in start.keys() | now.keys() if start.get(name) != now.get(name)):         # a part of it may have been measured before that and a part after
        print(f"Changed while it was measured: {', '.join(changed)}. What was measured is kept, but counts as old: measure again", file=sys.stderr)


def still():
    """Says in measured.json that it was measured with everything as it is now."""
    head, rest = MEASURED.read_text().split("\n", 1)
    assert head.startswith('{"from": '), head[:80]
    MEASURED.write_text(f'{{"from": {json.dumps(exports().made_from(exports().MEASURED))},\n{rest}')


def exports():
    """tools/exports.py."""
    sys.path.insert(0, str(HERE.parents[2] / "tools"))
    return __import__("exports")


def stacked():
    """stacks() for frames as wide and as deep as today's."""
    import module as M
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(os.cpu_count()) as pool:
        path = f"{tmp}/today.npz"
        process("frame", M.TODAY, True, path)
        jobs = [(h, how) for h in STACKED for how in ("its like", "on today's", "today's on it")]
        for (h, how), now in zip(jobs, pool.map(lambda job: process("stack", (*M.TODAY[:2], job[0]), True, path, job[1]), jobs)):
            print(f"{h} high, {how}: held, goes {max(max(v['held']['over_mm'].values()) for v in now.values()):.2f} mm at most; its clips go in {[v['clip_goes']['strain_pct'] for v in now.values()]} %, beside "
                  f"{[v['beside']['strain_pct'] for v in now.values()]} %", flush=True)


# ---------------------------------------------------------------- the limits
def boxes(good, rows):
    """Boxes, the largest first, that hold the sizes (w, h) of good, {(w, h): times}, and no other that was measured: [{"w", "h", "times"}]. Each goes from one measured size to another: what is
    between two that are good is taken to be good. A good size with bad ones on both sides is left out: a box is over two widths at least, and over two heights unless it is at the lowest."""
    wide, high = sorted({w for w, _ in rows}), sorted({h for _, h in rows})
    ways = {}                                        # each box that could be: what it holds
    for a, b, c, d in itertools.product(wide, wide, high, high):
        if a < b and (c < d or c == d == high[0]):
            holds = {(w, h) for w in wide for h in high if a <= w <= b and c <= h <= d}
            if holds <= set(good):
                ways[a, b, c, d] = holds
    left, out = set(good), []
    while any(holds & left for holds in ways.values()):
        best = max(ways, key=lambda b: (len(ways[b] & left), (b[1] - b[0] + 1) * (b[3] - b[2] + 1)))
        left -= ways[best]
        out.append({"w": [*best[:2]], "h": [*best[2:]], "times": int(min(good[at] for at in ways[best]) * 100) / 100})
    return out


def covered(rows, spare=None):
    """Boxes of one front for {(w, h): its row}, those first that bear the most and in which every strength is OVER times at least, and of each only what the ones before it don't say: it goes for drawers with "load" kg of rounds
    at most, and "times" is the least strength in it then. With SPARE each size has that much less to give."""
    spare = spare or {"turns": 0.0, "times": 0.0}
    from checks_front import TORQUE
    from checks_shared import OVER
    out = []
    for over, (k, load) in itertools.product((OVER, LETS), enumerate(LOADS)):
        good = {}
        for at, row in rows.items():
            if row["fails"]:
                continue
            times, turns = (row["times"][k], row["turns"][k]) if "turns" in row else (row["times"], 0.0)
            times -= spare["times"]
            if times >= over and turns is not None and turns + spare["turns"] < TORQUE:
                good[at] = times
        for box in boxes(good, rows):
            box["load"] = load / 1000
            if not any(b["load"] >= box["load"] and (b["times"] >= OVER or b["times"] >= box["times"] and box["times"] < OVER) and all(b[k][0] <= box[k][0] and box[k][1] <= b[k][1] for k in "wh") for b in out):
                out.append(box)
    return out


def limits():
    """"fronts": {front: boxes, as covered() gives them, of a frame's width and height}; "two": the same for two low drawers in one frame; "depth" and "load" (kg of rounds in a drawer), the most of all; "carries": how many g of
    rounds a low drawer and a tall one may hold, by width ("w": take the next one up) and depth ("d": take the lesser of the two it is between): so that the runners bear them "good" OVER times, "least" LETS times, and it hangs
    clear of the floor either way; "stands": the same two whatever the floor says: one over that is a straight line. "slow": with more than so many g it is to be pulled open slowly, or its springs are stretched too far when it meets a stop; "springs": that in kg, the drawer and its rounds together."""
    import module as M
    found, out = json.loads(MEASURED.read_text()), {}
    for name, two in (("fronts", False), ("two", True)):
        out[name] = {front: [box for band in (LOW, TALL) for box in covered({(row["w"], row["h"]): row[front] for row in found["fronts"] if row["two"] == two and row["h"] in band}, SPARE if front == "knob" and band == TALL and not two else None)]
                     for front in ("knob", "pull")}   # no box goes from a low frame to a tall one
    carries = {}
    for name, h in (("low", LOW[-1]), ("tall", TALL[-1])):
        rows = {(row["w"], row["d"]): row for row in found["runners"] if row["h"] == h}
        carries[name] = {"w": [*ACROSS], "d": [*ALONG]} | {grade: [[min(rows[w, d][grade], rows[w, d]["floor"]) for d in ALONG] for w in ACROSS] for grade in ("good", "least")}
        carries[name]["stands"] = {grade: [[rows[w, d][grade] for d in ALONG] for w in ACROSS] for grade in ("good", "least")}
        carries[name]["slow"] = [[int((found["springs"] * 1000 - rows[w, d]["own"]) // 10 * 10) for d in ALONG] for w in ACROSS]
    return out | {"depth": [*DEEP], "load": M.LOAD / 1000, "carries": carries, "springs": found["springs"]}


# ---------------------------------------------------------------- the numbers
def numbers():
    """What is the same for every caliber. "parts": by bay, of each part how large it is as it prints, in the lowest frame with that bay, and how much of each mm that a frame is wider, deeper and higher goes to it: [[w, d, h], [of a
    wider one: w, d, h], [deeper], [higher]]; "seals", "out", "top" and "lip" the same way, each one number (outlines). "up": by part, what of it is up as it prints, its axis as it stands in the slider. "made": anew()."""
    import module as M
    from checks_shared import OVER
    lowest = {"small": (*M.TODAY[:2], LOW[0]), "tall": M.TODAY}
    jobs = [(bay, tuple(v + (k == a) * more for a, (v, more) in enumerate(zip(size, GROWN)))) for bay, size in lowest.items() for k in (None, 0, 1, 2)]
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        found = list(pool.map(lambda job: process("outlines", job[1], True, job[0]), jobs))

    def grows(at, *more):
        """at, and what of a mm each of more has over it."""
        if isinstance(at, dict):
            return {name: grows(v, *(m[name] for m in more)) for name, v in at.items()}
        share = lambda was, now, step: [share(a, b, step) for a, b in zip(was, now)] if isinstance(was, list) else round((now - was) / step, 4) + 0.0
        return [at, *(share(at, m, step) for m, step in zip(more, GROWN))]
    low, tall = grows(*found[:4]), grows(*found[4:])
    return {"today": [*M.TODAY], "at": [*M.FRAME_AT], "two": M.TWO_TO, "step": DEEPER, "times": {"good": OVER, "least": LETS}, "five": {"of": M.COLS, "less": M.FIVES}, "travel": M.TRAVEL,
            **{what: {"low": low[what], "tall": tall[what]} for what in low}, "up": {name: M.by_name(M.UP, name, "z") for name in tall["parts"]}, "made": anew()}


def anew():
    """The numbers of what viewer/make-drawer.js makes anew instead of taking it from the kit, for it goes by the holes, the caliber or the size in more ways than a stretched part does: a tray behind its front end, the hole deck, the foam pad
    and its sheet, the vents, the cassette's slots (in the kit), the pull front and all letters. In today's frame, x, y and z as in module.py; what is "low" and "tall" goes by the bay. What each is for stands beside it in the file it is from."""
    import foam as FOAM
    import drawer as D
    import front as F
    import joints as J
    import module as M
    import nose as N
    bays = lambda of: {"low": of["small"], "tall": of["tall"]}
    line = lambda of: dict(zip(("type", "cap", "fat", "high", "more"), of))
    bay = M.BAYS["tall"]
    return {
        "floor": {"bay": -M.GAP, "left": F.WALL, "wide": bay.w, "high": bays({name: b.h for name, b in M.BAYS.items()})},
        "tray": {"wide": M.TRAY_W, "side": D.SIDE, "floor": D.FLOOR, "lap": D.FLOOR_LAP, "edge": D.EDGE, "from": D.JOINS, "back": D.BACK_Y, "end": F.END, "corner": [*M.SIDE_IN], "high": F.SIDE_TOP, "slope": bays(F.SLOPE),
                 "room": [*D.SILICA_Y], "wall": M.BLOCK_Y, "well": {"silica": round(M.BLOCK_Y - M.DECK_OVER, 4), "bare": round(D.SILICA_Y[0], 4), "to": round(D.WELL_Y[1], 6)}},
        "post": {"r": [*FOAM.POST_R], "free": FOAM.POST_CLR, "edge": FOAM.POST_IN, "near": FOAM.POST_NEAR, "sides": FOAM.POST_SIDES, "apart": D.POST_SPACING, "many": {"rows": D.MANY_ROWS, "near": D.MANY_NEAR}},
        "deck": {"under": M.DECK_LOW, "play": D.DECK_CLR, "lead": N.LEAD_IN, "click": {"out": D.DECK_CLICK[0], "wide": D.DECK_CLICK[1], "x": D.CLICK_X, "over": D.CLICK_OVER}},
        "pad": {"thick": FOAM.SHEET_PAD, "recess": round(FOAM.RECESS, 6), "play": FOAM.PAD_CLR, "hole": D.PAD_HOLE, "sheet": D.SHEET | {"edge": FOAM.SVG_EDGE}},
        "vents": {"out": F.FRONT_OUT, "deep": F.PATTERN_D, "x": F.FIELD_X, "hexagon": [*F.HEXAGON], "count": bays({name: [*F.FIELD[name]] for name in F.FIELD}), "shows": bays(F.CARD_SHOWS), "stripe": [*F.STRIPE]},
        "ends": [*F.STRIPE_ENDS],
        "pull": {"head": M.HEAD_T, "edge": F.HEAD_EDGE, "gap": F.HEAD_GAP, "hood": F.HOOD, "in": F.HOOD_IN, "face": [*F.HOOD_EDGE], "lip": [F.LIP_T, F.LIP_H, F.LIP_IN], "strip": [round(F.STRIP_Y - F.STRIP_CLR, 4), round(F.STRIP_Y + F.STRIP[0] + F.STRIP_CLR, 4), F.CHANNEL],
                 "seat": {"y": F.SEAT_Y, "sill": round(F.SILL - M.GAP, 4), "in": F.SEAT_IN, "up": F.UNDER, "lift": F.SEAT_LIFT, "play": F.SEAT_CLR}, "card": F.CARD_T, "bevel": F.CARD_EDGE,
                 "bump": dict(zip(("high", "wide", "x", "lean", "thick", "foot", "play"), (*F.CARD_BUMP, *F.BUMP_LEAN, F.BUMP_CLR)))},
        "says": {"deep": F.LABEL_T, "cap": bays(F.PULL_CAP), "least": F.READ, "margin": bays(F.MARGIN), "gap": F.LABEL_GAP, "hollow": F.TEXTURE_D, "cell": bays(F.CELL), "rib": [*F.RIB],
                 "name": bays({name: line(("pull", *F.LABEL[name][1:])) | {"type": name} for name in F.LABEL}), "rounds": line(("rounds", *F.ROUNDS[1:])),
                 "at": bays({name: says_at(name) for name in F.LABEL})},
        "clips": J.CLIP_AT, "sides": N.SEG}


def says_at(bay):
    """Of a knob front's card: where its two lines begin from the left, the lower edge of each, what they stand on, and how wide the name may be."""
    import front as F
    s = F.seat(bay, "knob")
    z = (s.z0 + s.z1) / 2 - F.LABEL_Z
    return {"x": round(s.x0 + F.LABEL_X, 4), "z": [round(z, 4), round(z - F.ROUNDS_Z, 4)], "y": round(s.y0, 4), "room": round(s.x1 - s.x0 - F.LABEL_X - F.LABEL_RIGHT, 4)}


def sheet(cal):
    """The strip on the pad's sheet: how large it is, and its holes: [x, y, across]."""
    import drawer as D
    import foam as FOAM
    w, h, xs, y = FOAM.strip_layout({"rim": cal.rim}, len(D.PAD_TRIES))
    return {"size": [round(w, 4), round(h, 4)], "holes": [[round(x, 4), round(y, 4), round(of * cal.case_base, 2)] for x, of in zip(xs, D.PAD_TRIES)]}


def caliber(cid):
    """Of a caliber: its hole; how far two of them are apart at least; how high a low frame has to be for it; its hole block's height; where its holes are spread in today's tray, with the silica cassette and without: [the first one's middle,
    across and along, from it to the last one across, and along], the last two as much more as a frame is wider and deeper; and what a drawer of the ready-made size weighs with so many rounds, kg, for those pass all the checks. Then for what is
    made anew: how thick its hole deck is; the tray's floor under its holes; how high on that a nose's seat stands, and its outline, [radius, height]; the foam pad's holes, and the strip on its sheet; and the posts of
    today's tray, [x, y, radius]: where two places are as good, the last bit of a number chose one."""
    import drawer as D
    import nose as N
    from foam import POST_NEAR, pad_posts
    import checks_rail as CR
    import module as M
    try:
        cal = M.caliber(cid)
    except AssertionError:                             # too thick for the ready-made fifty: as many as go in
        cal = M.caliber(cid, M.most_rounds(cid))
    posts = pad_posts(D.well(), cal.holes, cal.rim, D.POST_SPACING, near_f=D.MANY_NEAR if cal.rows > D.MANY_ROWS else POST_NEAR)
    places = {}
    for with_, M.SILICA in (("bare", False), ("silica", True)):
        M.place_of.cache_clear()
        places[with_] = [round(v, 6) for v in M.place_of(cid)]
    kg = max(CR.load(cal, front)[0] for front in ("knob", "pull")) / 1000
    return {"hole": cal.hole, "apart": round(M.apart(cid), 4), "needs": round(M.high_for(cid), 2), "high": cal.H, "place": places, "today": {"count": len(cal.holes), "kg": math.ceil(kg * 100) / 100},
            "deck": cal.deck_t, "floor": cal.floor, "stands": round(cal.stands, 4), "seat": [[round(float(v), 6) for v in at] for at in N.seat_line(M.entry_of(cal), cal.beside)], "pad": D.pad(cal)["dia"], "strip": sheet(cal),
            "posts": [[round(v, 6) for v in at] for at in posts]}


def kit():
    """What custom.json says of the kit, and kit.gz."""
    import kit as K
    import module as M
    with tempfile.TemporaryDirectory() as tmp:
        low = process("low", (*M.TODAY[:2], LOW[0]), True, tmp)
        return K.packed(K.pieces() | {name: (from_file(f"{tmp}/{name}.npz"), *more) for name, more in low.items()}, WIDE[0], DEEP, LOW[0])


def everything():
    """custom.json, and kit.gz."""
    import module as M
    told, packed = kit()
    data = {"limits": limits(), "sizes": numbers(), "calibers": {cid: caliber(cid) for cid in M.CALIBERS}, "kit": told}
    return data | {"from": exports().made_from(f"products/{HERE.parent.name}/custom.json", kit=packed)}, packed


def written(data):
    """custom.json's text: a box, a part, a piece of the kit or a width's row of numbers, on each line."""
    text = json.dumps({name: v for name, v in data.items() if name != "kit"}, indent=1)
    flat = lambda m: " ".join(m[0].split()).replace("[ ", "[").replace(" ]", "]").replace("{ ", "{").replace(" }", "}")
    text = re.sub(r"\[[^\[\]{}]*\]", flat, text)
    short = lambda m: flat(m) if len(flat(m)) < 200 else m[0]
    text = re.sub(r"\{[^{}]*\}", short, re.sub(r"(?<=: )\[\s*\[[^{}]*?\]\s*\](?=,?\n)", short, text))
    pieces = ",\n".join(f"  {json.dumps(name)}: {json.dumps(piece)}" for name, piece in data["kit"].items())
    return text[:-2] + f',\n "kit": {{\n{pieces}}}\n}}\n'


if __name__ == "__main__":
    what, *more = sys.argv[1:] or [""]
    if what in CELLS:
        print(json.dumps(CELLS[what](*more), default=float))
        sys.exit()
    if what.endswith(".json") and more:              # the generators ask for the table by its usual name
        sys.path.insert(0, str(HERE.parents[2] / "tools"))
        import ammo
        table = ammo.load(more[0])
        ammo.load = lambda *_: table
    from module import READY
    if not READY:                                    # module.py reads it as it starts: another size's parts would pass for today's
        sys.exit("Nothing written: this goes by the ready-made sliders, and the environment asks for others. Unset SLIDER_SIZE, SLIDER_COUNT and SLIDER_SILICA")
    if what == "stacks":
        sys.exit(stacked())
    if what == "still":
        sys.exit(still())
    if what == "measure":
        measure()
    elif what and not what.endswith(".json"):
        sys.exit(__doc__)
    elif what:
        OUT = Path(what)
    data, packed = everything()
    OUT.with_name("kit.gz").write_bytes(packed)
    OUT.write_text(written(data))
    print(f"{OUT}: {len(data['kit'])} pieces, {len(packed) / 1000:.0f} kB")
    for export, changed, do in exports().old():
        if export == exports().MEASURED:
            print(f"its limits are from before a change to {', '.join(changed)}: {do}")

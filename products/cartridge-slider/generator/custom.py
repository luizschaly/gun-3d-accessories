"""What the viewer's Custom size needs to know of the slider, in the product's custom.json: the sizes it can be made in ("limits").

    python3 products/cartridge-slider/generator/custom.py            writes custom.json from what was measured, in a second
    python3 products/cartridge-slider/generator/custom.py measure    measures again first, into measured.json: an hour on 4 cores. After a change to a front, the runners, a check or calibers.json
    python3 products/cartridge-slider/generator/custom.py stacks     whether frames from 45 to 100 high go on today's, under it and beside it, and are held and clipped: ten minutes

Measured is with this generator's own checks, each size in a process of its own (module.py reads the size as it starts):
  the fronts    at every width and height below, in the deepest frame, whose drawer is the heaviest: whether its cord or strip seals, the knob turns, no bolt wedges, its card has room, and how many times over its hooks, the
                tray's front, the bolts and the knob stand what they are put to; with the silica cassette and without
  the runners   at every width and depth below: how heavy the rounds may be, so that the runners and rails stand a full drawer, pulled all the way out, with a hand on its front
A strength is to be OVER times at least; from LETS on a size is still made, with a warning. What seals, turns and fits keeps the checks' own limits.
"""
import functools
import itertools
import json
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
LOW, TALL = (45, 50, 52, 53, 54, 55, 60), (90, 92, 95, 100)      # between them no caliber needs a frame, and no knob front seals
DEEP = (150, 225)
LETS = 2.8
LOADS = (2500, 1800, 1200, 800)      # g of rounds in a drawer: the most that any may hold (module.py, LOAD), and as 150, 100 and 50 or so of the smaller ones weigh. How hard a knob turns goes by it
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


def runners():
    """{"good", "least": g of rounds that the runners stand OVER and LETS times, the worst caliber's drawer with the heavier front; "tray": the least of the trays' own sums, with LOAD in them}."""
    import checks_drawer as CD
    import checks_rail as CR
    import checks_shared as S
    import module as M
    S.LETS[0], bears = 0.0, {}

    def times(cal, front, rounds):
        """The runners' least sum with so many g of rounds, standing where this caliber's do."""
        g, y = CR.weights(cal, front)
        n = len(cal.holes)
        own, at, middle = g[:-n].sum(), (g[:-n] * y[:-n]).sum(), y[-n:].mean()
        S.SUMS.clear()
        CR.strong((float(own + rounds), float((at + middle * rounds) / (own + rounds))))
        return min(v for _, v in S.SUMS)
    for cal, front in itertools.product(M.held(True), CD.FRONTS):
        a, b = (1 / times(cal, front, g) for g in (500.0, M.LOAD))             # what bears is pressed by so much a g, so one over a sum is a straight line
        for name, want in (("good", S.OVER), ("least", LETS)):
            bears[name] = min(bears.get(name, M.LOAD), 500.0 + (1 / want - a) / (b - a) * (M.LOAD - 500.0))
    tray = tried({cal.id: lambda cal=cal: CD.strong(cal) for cal in M.held(True)})[1] if M.DEPTH in DEEP else (None, None)
    return {name: int(v // 10 * 10) for name, v in bears.items()} | ({"tray": round(tray[1], 2)} if tray[0] else {})


def frame_to(path):
    """This size's frame, for another process."""
    import numpy as np
    import frame as B
    mesh = B.frame().to_mesh()
    np.savez(path, corners=np.asarray(mesh.vert_properties)[:, :3], triangles=np.asarray(mesh.tri_verts))


def stacks(path, how):
    """A frame of this size and today's (from frame_to()), or two of this size: how one goes on the other, is held and clipped, over each other and side by side with their bottoms level, by checks_joints.py's own checks; as drawn
    and from a printer FAT off. how: "its like", "on today's" or "today's on it"."""
    import numpy as np
    import checks_frame as CF
    import checks_joints as C
    import module as M
    from checks_shared import FAT, printed_off
    from geometry import Manifold
    from manifold3d import Mesh
    with np.load(path) as file:
        todays = Manifold(Mesh(file["corners"], file["triangles"]))
    usual = C.pair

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


CELLS = {"fronts": fronts, "runners": runners, "stack": stacks, "frame": frame_to}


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
    t0, done = time.time(), itertools.count(1)
    jobs = [("fronts", (w, DEEP[1], h), True, "small" if h in LOW else "tall") for w in WIDE for h in LOW + TALL]
    jobs += [("fronts", (w, DEEP[1], int(M.TODAY[2])), True, "small") for w in WIDE if w <= M.TWO_TO]
    jobs += [("runners", (w, d, h), silica) for w in ACROSS for d in ALONG for h in (LOW[-1], TALL[-1]) for silica in (True, False)]

    def one(job):
        out = process(*job)
        print(f"{next(done)} of {len(jobs)}, {time.time() - t0:.0f} s: {job}", file=sys.stderr, flush=True)
        return out
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        found = list(pool.map(one, jobs))
    rows = {"fronts": [], "runners": []}
    for (what, (w, d, h), silica, *bay), now in zip(jobs, found):
        if what == "fronts":
            rows[what].append({"w": w, "h": h, "two": bay == ["small"] and h not in LOW} | now)
        elif silica:
            rows[what].append({"w": w, "d": d, "h": h} | now)
        else:                                        # the same size comes with the cassette first
            rows[what][-1] |= {name: min(v, now[name]) for name, v in rows[what][-1].items() if name in now}
    lines = {what: ",\n".join("  " + json.dumps(row) for row in of) for what, of in rows.items()}
    MEASURED.write_text("{" + ",\n".join(f'"{what}": [\n{of}\n ]' for what, of in lines.items()) + "}\n")
    print(f"{MEASURED}: {len(jobs)} measured in {(time.time() - t0) / 60:.0f} minutes", file=sys.stderr)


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
    """Boxes, the largest first, that hold every size (w, h) of good, {(w, h): times}, and no other that was measured: [{"w", "h", "times"}]. Each goes from one measured size to another: what is
    between two that are good is taken to be good."""
    wide, high = sorted({w for w, _ in rows}), sorted({h for _, h in rows})
    left, out = set(good), []
    while left:
        def holds(box):
            return {(w, h) for w in wide for h in high if box[0] <= w <= box[1] and box[2] <= h <= box[3]}
        ways = [box for box in itertools.product(wide, wide, high, high) if box[0] <= box[1] and box[2] <= box[3] and (box[0], box[2]) in rows and holds(box) <= set(good)]
        best = max(ways, key=lambda b: (len(holds(b) & left), (b[1] - b[0] + 1) * (b[3] - b[2] + 1)))
        left -= holds(best)
        out.append({"w": [*best[:2]], "h": [*best[2:]], "times": int(min(good[at] for at in holds(best)) * 100) / 100})
    return out


def covered(rows):
    """Boxes of one front for {(w, h): its row}, those first that bear the most and in which every strength is OVER times at least, and of each only what the ones before it don't say: it goes for drawers with "load" kg of rounds
    at most, and "times" is the least strength in it then."""
    from checks_front import TORQUE
    from checks_shared import OVER
    out = []
    for over, (k, load) in itertools.product((OVER, LETS), enumerate(LOADS)):
        good = {}
        for at, row in rows.items():
            if row["fails"]:
                continue
            times, turns = (row["times"][k], row["turns"][k]) if "turns" in row else (row["times"], 0.0)
            if times >= over and turns is not None and turns < TORQUE:
                good[at] = times
        for box in boxes(good, rows):
            box["load"] = load / 1000
            if not any(b["load"] >= box["load"] and (b["times"] >= OVER or b["times"] >= box["times"] and box["times"] < OVER) and all(b[k][0] <= box[k][0] and box[k][1] <= b[k][1] for k in "wh") for b in out):
                out.append(box)
    return out


def limits():
    """"fronts": {front: boxes, as covered() gives them, of a frame's width and height}; "two": the same for two low drawers in one frame; "depth" and "load" (kg of rounds in a drawer), the most of all; "carries": how many g of
    rounds the runners bear in a low drawer and in a tall one, by width ("w": take the next one up) and depth ("d": take the lesser of the two it is between): "good" OVER times, "least" LETS times."""
    import module as M
    found, out = json.loads(MEASURED.read_text()), {}
    for name, two in (("fronts", False), ("two", True)):
        out[name] = {front: [box for band in (LOW, TALL) for box in covered({(row["w"], row["h"]): row[front] for row in found["fronts"] if row["two"] == two and row["h"] in band})]
                     for front in ("knob", "pull")}   # no box goes from a low frame to a tall one
    carries = {}
    for name, h in (("low", LOW[-1]), ("tall", TALL[-1])):
        rows = {(row["w"], row["d"]): row for row in found["runners"] if row["h"] == h}
        carries[name] = {"w": [*ACROSS], "d": [*ALONG]} | {grade: [[rows[w, d][grade] for d in ALONG] for w in ACROSS] for grade in ("good", "least")}
    return out | {"depth": [*DEEP], "load": M.LOAD / 1000, "carries": carries}


def written(data):
    """custom.json's text: a box, or a width's row of numbers, on each line."""
    text = json.dumps(data, indent=1)
    flat = lambda m: " ".join(m[0].split()).replace("[ ", "[").replace(" ]", "]").replace("{ ", "{").replace(" }", "}")
    text = re.sub(r"\[[^\[\]{}]*\]", flat, text)
    return re.sub(r"\{[^{}]*\"times\"[^{}]*\}", flat, text) + "\n"


if __name__ == "__main__":
    what, *bay = sys.argv[1:] or [""]
    if what in CELLS:
        print(json.dumps(CELLS[what](*bay), default=float))
        sys.exit()
    if what == "stacks":
        sys.exit(stacked())
    if what not in ("", "measure"):
        sys.exit(__doc__)
    if what:
        measure()
    OUT.write_text(written({"limits": limits()}))
    print(OUT)

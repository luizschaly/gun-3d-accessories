"""Run the test of sorter_sim.py, 32 pours of 14 cases, and record pours of it for the viewer's Simulate page.

    python3 record.py                    # about 15 minutes on 4 cores
    python3 record.py --raw /tmp/raw     # keep the physics runs there, and reuse them next time

Recorded are the first four pours, whatever they were, and of the others every one in which a case didn't reach its own box.
Each becomes pours/<seed>.pour.gz, and what touches in it pours/<seed>.rubs.gz. pours/index.json lists them with their scores, and has the score of all 32 and the
fingerprint of the test, the design and the cases' sizes they came from (generator/build.py warns when any has changed since).

The file, gzipped, in the machine's axes, but z from the table up; mm:
"POUR", uint32 length of a JSON header, the header, then unsigned LEB128 varints, each the zigzag difference from the
value before it in its track. Tracks: the header's "tracks", in 0.1 degrees (turn: the cup's, which the hand can turn back;
door: the chute's), one value a frame; then for every case, from its first frame on: x, y, z (0.1 mm) of its head and its
axis x, y, z (1/500).

Beside each lies pours/<seed>.rubs.gz: what the cases touched, and how hard, from the same run. Gzipped: "RUBS", the header's length, the header, varints. For every
frame what touched since the frame before, the mean of all the test's steps in it; forces too small to matter (LEAST) are left out. Six tracks, one after the other: how many touches
each frame has; then for every touch, those of the first frame first, its key (case x the number of things there are + the thing, "touched" in the header, the other cases after
those), as the difference from the one before it in its frame; x, y, z (1/2 mm) and the force (16 x log2 of N / 0.1 mN), each as the difference from the touch with the
same key, the first with the first and so on, in the frame before, or from 0. The viewer's Friction reads them (viewer/simulate.js).

Before anything is written, both files are read back from memory and held against the run they came from (check()); if one doesn't agree, nothing of that pour is written and the program stops.
"""
import argparse
import gzip
import hashlib
import json
import pickle
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from types import SimpleNamespace

import mujoco
import numpy as np

import sorter_sim as S

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "pours"
SEEDS, EACH, FIRST = range(100, 132), 2, 4                    # the pours of the test, cases of each caliber in one; so many pours are recorded in any case
FPS = 25                                                     # as S.run() calls watch
DESIGN = (HERE / "sorter_sim.py", HERE.parent / "generator" / "sorter.py")


def fingerprint():
    """Of the test, the design and the sizes of the cases."""
    return hashlib.sha256(b"".join(f.read_bytes() for f in DESIGN) + json.dumps([S.CASES, S.SHORTER]).encode()).hexdigest()[:16]


def axis(q):
    w, x, y, z = np.moveaxis(q, -1, 0)
    return np.stack([2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)], -1)


def varints(a):
    a = np.asarray(a, np.int64); u = (a << 1) ^ (a >> 63); out = bytearray()
    for x in u.tolist():
        while x > 127: out.append(x & 127 | 128); x >>= 7
        out.append(x)
    return bytes(out)


def opened(data):
    """The header and the numbers of a file, a pour's or of what touches in it, from its bytes."""
    data = np.frombuffer(gzip.decompress(data), np.uint8); n = int.from_bytes(data[4:8].tobytes(), "little")
    head = json.loads(data[8:8 + n].tobytes()); b = data[8 + n:]; stop = np.flatnonzero(b < 128); u = np.zeros(len(stop), np.int64)
    start = np.r_[0, stop[:-1] + 1]
    for k in range(int((stop - start).max()) + 1):
        on = start + k <= stop; u[on] |= (b[(start + k)[on]].astype(np.int64) & 127) << 7 * k
    return head, (u >> 1) ^ -(u & 1)


def read(data):
    """A pour back from its file, or its bytes: the header, the tracks, and per case its [frames, 6] head and axis in mm."""
    head, v = opened(data if isinstance(data, bytes) else Path(data).read_bytes()); f = head["frames"]; at = len(head["tracks"]) * f; cases = []
    for c in head["cases"]:
        m = f - c["first"]; cases.append(np.cumsum(v[at:at + 6 * m].reshape(6, m), 1).T / [10, 10, 10, 500, 500, 500]); at += 6 * m
    assert at == len(v)
    return head, np.cumsum(v[:len(head["tracks"]) * f].reshape(-1, f), 1), cases


TOUCHED = ["table", *S.D.fixed_pieces(), "cup", "wheel", "door"]      # what a case touches but another case, as it stands in the model: the fixed pieces are the table's body
NEAR, LEAST = 4., 5e-4                                       # mm; N: the lightest case weighs 6 mN
FIXED = np.array([0, *(TOUCHED.index(part) for part, pieces in S.D.fixed_pieces().items() for _ in pieces)])


def touches(m, d):
    """What the cases touch at this moment: [contacts, 6]: where, mm from the table up; how hard, N; which case; and what: its place in TOUCHED, or as many further on as that has, another case's.

    It only looks: a pour whose forces are read is the same pour, to the byte.
    """
    c, n, first = d.contact, m.nbody - 4, m.body("case0").id; geom, at = c.geom.copy(), c.efc_address.copy(); body = m.geom_bodyid[geom] - first
    what = np.where(body < 0, FIXED[np.minimum(geom, len(FIXED) - 1)], np.where(body < n, len(TOUCHED) + body, len(TOUCHED) - 3 + body - n)); case = (body >= 0) & (body < n)
    one = np.where(case[:, 0], 0, 1); k = np.flatnonzero(case.any(1) & (at >= 0)); one = one[k]
    return np.column_stack([c.pos[k] * 10 - [0, 0, S.D.BASE_Z], d.efc_force[at[k]] * 1e-5, body[k, one], what[k, 1 - one]])      # dyn; a contact's first row is what presses the two together


def mean(steps):
    """The touches of so many steps in a row, as one: a force in a single step can be a knock's, a hundred times what the two press with, so it is the mean of them all. What lies within NEAR of each other is one place."""
    a, out = np.concatenate(steps), {}
    for x, y, z, f, case, what in a[np.argsort(-a[:, 3], kind="stable")].tolist():
        here = out.setdefault((int(case), int(what)), [])
        for q in here:
            if (x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2 < NEAR ** 2: q[3] += f; break
        else: here.append([x, y, z, f])
    return [(*k, x, y, z, f / len(steps)) for k, here in sorted(out.items()) for x, y, z, f in here if f / len(steps) >= LEAST]


def pack(rubs, n):
    """A pour's touches as its file."""
    many = len(TOUCHED) + n; tracks = [[len(row) for row in rubs], [], [], [], [], []]; old = {}
    for row in rubs:
        new, last, nth = {}, 0, {}
        for case, what, *at, f in row:
            key = case * many + what; i = nth[key] = nth.get(key, -1) + 1; v = [*(round(2 * x) for x in at), round(16 * np.log2(f / 1e-4))]
            tracks[1].append(key - last); last = key; new[key, i] = v
            for t, x, was in zip(tracks[2:], v, old.get((key, i), (0, 0, 0, 0))): t.append(x - was)
        old = new
    h = json.dumps(dict(fps=FPS, frames=len(rubs), cases=n, touched=TOUCHED, mu=S.PARAMS["mu"]), separators=(",", ":")).encode()
    return gzip.compress(b"RUBS" + len(h).to_bytes(4, "little") + h + b"".join(varints(t) for t in tracks), 9, mtime=0)


def unpack(data):
    """pack() back: the header, and for every frame [touches, 6]: x, y, z, mm; N; the case; and what it touches."""
    head, v = opened(data); many, f = len(head["touched"]) + head["cases"], head["frames"]; each = v[:f]; keys, *at = v[f:].reshape(5, each.sum()); k, old, frames = 0, {}, []
    for n in each:
        now, nth, key, rows = {}, {}, 0, []
        for _ in range(n):
            key += int(keys[k]); i = nth[key] = nth.get(key, -1) + 1; x = now[key, i] = [int(t[k]) + was for t, was in zip(at, old.get((key, i), (0, 0, 0, 0)))]; k += 1
            rows.append([x[0] / 2, x[1] / 2, x[2] / 2, 1e-4 * 2 ** (x[3] / 16), *divmod(key, many)])
        old = now; frames.append(np.array(rows).reshape(-1, 6))
    return head, frames


CLOSE = 1.                                                   # mm: so near its case a touch has to lie as the file has it. The file rounds to half a millimetre each way, .43 mm in all; the rest is what two bodies overlap


def off(at, q, c, length):
    """How far, mm, points [k, 3] lie outside a case at the nearest of the moments q [steps, 7]: a cylinder as wide as its rim and as long as the case."""
    v = at[:, None] - (q[:, :3] * 10 - [0, 0, S.D.BASE_Z]); a = axis(q[:, 3:]); z = (v * a).sum(-1); wide = np.sqrt(np.maximum(0, (v ** 2).sum(-1) - z ** 2)) - S.CASES[c][0] / 2
    return np.hypot(np.maximum(0, wide), np.maximum(0, np.maximum(-z, z - length))).min(1)


def check(seed, pour, touched, r, q, ways):
    """Hold the two files, as bytes, against the run: raise if one of them says what wasn't so. Return how many touches there are, how far, mm, the worst lies off its case, and the hardest, N.

    q: where the cases were at each frame; ways: for every frame where they were in each step since the one before."""
    (head, _, cases), (rub, frames), n = read(pour), unpack(touched), q.shape[1]; wrong = lambda what: ValueError(f"pour {seed}: {what}")      # noqa: E731
    if not head["frames"] == rub["frames"] == len(frames) == len(ways) == len(q): raise wrong(f"{head['frames']} frames, its touches {rub['frames']}, {len(frames)}, the run {len(q)}, {len(ways)}")
    if not len(head["cases"]) == rub["cases"] == n or rub["touched"] != TOUCHED: raise wrong(f"{len(head['cases'])} cases, its touches {rub['cases']}, the run {n}")
    for i, (c, way) in enumerate(zip(head["cases"], cases)):
        far = np.abs(way[:, :3] - (q[c["first"]:, i, :3] * 10 - [0, 0, S.D.BASE_Z])).max()
        if not far < .051: raise wrong(f"case {i} is {far:.2f} mm from where it was")
    many, worst, hard = 0, 0., 0.
    for f, (rows, way) in enumerate(zip(frames, ways)):
        if not np.isfinite(rows).all() or (rows[:, 3] < 0).any(): raise wrong(f"frame {f} has a force or a place that is none")
        case, other = rows[:, 4].astype(int), rows[:, 5].astype(int) - len(TOUCHED)
        if (case >= n).any() or (other >= n).any() or (other == case).any(): raise wrong(f"frame {f}: a touch of a case that isn't there, or of one with itself")
        for of in (case, other):                               # of two cases it lies on both
            for i in set(of[of >= 0].tolist()):
                far = float(off(rows[of == i, :3], way[:, i], r["order"][i], r["lengths"][i]).max()); worst = max(worst, far)
                if not far < CLOSE: raise wrong(f"frame {f}: a touch is {far:.2f} mm off case {i}")
        many += len(rows); hard = max(hard, *rows[:, 3].tolist(), 0.)
    if not many: raise wrong("nothing touches anything")
    return many, worst, hard


def physics(seed, raw=None):
    """One pour: its result, and where everything was 25 times a second: the cases, the cup and the door; and what they touched from one of those moments to the next (mean()), and where the cases were in each step of that."""
    keep = raw and Path(raw) / f"raw{seed}.pkl"
    if keep and keep.exists():
        got = pickle.loads(keep.read_bytes())
        if len(got) != 6: raise SystemExit(f"{keep} was kept before what touches was recorded: delete the kept runs, or give --raw another folder")
        return got
    q, turn, door, at, steps, rubs, here, ways = [], [], [], {}, [], [], [], []

    def where(m, d): n, first = m.nbody - 4, m.jnt_qposadr[m.body("case0").jntadr[0]]; return d.qpos[first:first + 7 * n].reshape(n, 7).copy()

    def step(m, d): here.append(where(m, d)); mujoco.mj_step(m, d); steps.append(touches(m, d))      # a step finds what touches where things are before it, and then moves them
    S.mujoco = SimpleNamespace(**{**vars(mujoco), "mj_step": step})      # the test itself stays as it is, or its fingerprint would no longer be the pours'

    def watch(m, d, i):
        if i is not None: at[i] = d.time; return
        joint = lambda j: float(np.degrees(d.qpos[m.jnt_qposadr[mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_JOINT, j)]]))      # noqa: E731
        q.append(where(m, d)); turn.append(joint("cup")); door.append(joint("door")); rubs.append(mean(steps)); ways.append(np.array(here)); steps.clear(); here.clear()
    got = S.run(seed, each=EACH, watch=watch, keep=True), np.array(q), np.array([turn, door]), at, rubs, ways
    if keep: keep.parent.mkdir(parents=True, exist_ok=True); keep.write_bytes(pickle.dumps(got))
    return got


def left_in(p):
    """Where a case that never reached a box was at the end, in words; p: its middle."""
    up = (np.asarray(p) - S.D.MIDDLE) @ S.D.UP
    return "still in the cup when the test ended" if up > -2 else "stuck in the chute" if p[2] > S.D.SHELL[4] else "stuck in the wheel"


def why(box, p):
    """What became of a case that isn't in its own box."""
    if box is None: return left_in(p)
    if box == S.LOST: return "fell beside the boxes"
    if box == S.AGAIN: return "in the box to pour in once more"
    return f"in the box of the {NAMES[box]} cases"


NAMES = {i: c["name"] for i, c in S.TABLE.items()}


def score(r):
    good = [c for c, box in zip(r["order"], r["boxes"]) if S.right(c, box)]
    return dict(calibers={c: good.count(c) for c in sorted(S.CASES)}, cases=r["cases"], right=r["right"], again=len(r["again"]), wrong=len(r["wrong"]), stuck=len(r["stuck"]), backs=r["backs"], helped=r["helped"])


def record(job):
    """One pour: its score, and what index.json says of its recording, if it is recorded."""
    seed, raw = job
    r, q, tracks, landed, rubs, ways = physics(seed, raw); frames, n = q.shape[:2]
    if seed >= SEEDS[FIRST] and r["right"] == n: return score(r), None
    body = b"".join(varints(np.diff(np.round(t * 10).astype(np.int64), prepend=0)) for t in tracks); cases, misses = [], []
    for i, c in enumerate(r["order"]):
        first = int(np.argmax(q[:, i, 0] < 90)); p, a = q[first:, i, :3] * 10, axis(q[first:, i, 3:])      # parked at x > 100 before
        v = np.concatenate([(p - [0, 0, S.D.BASE_Z]) * 10, a * 500], 1).round().astype(np.int64)
        body += varints(np.diff(v, axis=0, prepend=0).T.ravel())
        box, at = r["boxes"][i], round(landed.get(i, frames / FPS), 2)
        cases.append(dict(id=c, length=round(float(r["lengths"][i]), 2), first=first, **({} if box is None else dict(at=at, bin=box))))
        if not S.right(c, box): misses.append(dict(case=i, at=at, why=why(box, p[-1] + a[-1] * r["lengths"][i] / 2)))
    head = dict(fps=FPS, frames=frames, tracks=["turn", "door"], cases=cases, misses=sorted(misses, key=lambda x: x["at"]))
    h = json.dumps(head, separators=(",", ":")).encode()
    data = gzip.compress(b"POUR" + len(h).to_bytes(4, "little") + h + body, 9, mtime=0)
    touched = pack(rubs, n); many, worst, hard = check(seed, data, touched, r, q, ways)
    OUT.mkdir(exist_ok=True); (OUT / f"{seed}.pour.gz").write_bytes(data); (OUT / f"{seed}.rubs.gz").write_bytes(touched)
    out = dict(seed=seed, file=f"pours/{seed}.pour.gz", **{k: v for k, v in score(r).items() if k != "calibers"}, seconds=round(frames / FPS, 1))
    print(out, f"{len(data) / 1000:.0f} kB, what touches {len(touched) / 1000:.0f} kB: {many} touches, none more than {worst:.2f} mm off its case, up to {hard:.0f} N", [(cases[m["case"]]["id"], m["at"], m["why"]) for m in head["misses"]], flush=True)
    return score(r), out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--raw", help="folder that keeps the physics runs")
    o = ap.parse_args()
    with ProcessPoolExecutor(4) as pool: scores, pours = zip(*pool.map(record, [(s, o.raw) for s in SEEDS]))
    pours = [p for p in pours if p]; total = lambda ss: {k: total([s[k] for s in ss]) if isinstance(v, dict) else sum(s[k] for s in ss) for k, v in ss[0].items()}      # noqa: E731
    test = dict(pours=len(scores), **total(scores))
    for f in OUT.glob("*.gz"):
        if f.name.split(".")[0] not in {str(p["seed"]) for p in pours}: f.unlink()      # an earlier test's
    (OUT / "index.json").write_text(json.dumps(dict(sim=fingerprint(), test=test, pours=pours), indent=1) + "\n")
    print(test)

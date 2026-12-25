"""Run the test of sorter_sim.py, 16 pours of 48 cases, and record pours of it for the viewer's Simulate page.

    python3 record.py                    # about 25 minutes on 4 cores
    python3 record.py --raw /tmp/raw     # keep the physics runs there, and reuse them next time

Recorded are the first four pours, whatever they were, and of the others every one in which a case didn't reach its own box.
Each becomes pours/<seed>.pour.gz. pours/index.json lists them with their scores, and has the score of all 16 and the
fingerprint of the test and the design they came from (generator/build.py warns when either has changed since).

The file, gzipped, in the machine's axes, but z from the table up; mm:
"POUR", uint32 length of a JSON header, the header, then unsigned LEB128 varints, each the zigzag difference from the
value before it in its track. Tracks: the header's "tracks", in 0.1 degrees (turn: the cup's, which the hand can turn back;
door: the chute's), one value a frame; then for every case, from its first frame on: x, y, z (0.1 mm) of its head and its
axis x, y, z (1/500).
"""
import argparse
import gzip
import hashlib
import json
import pickle
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import mujoco
import numpy as np

import sorter_sim as S

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "pours"
SEEDS, EACH, FIRST = range(100, 116), 8, 4                    # the pours of the test, cases of each caliber in one; so many pours are recorded in any case
FPS = 25                                                     # as S.run() calls watch
DESIGN = (HERE / "sorter_sim.py", HERE.parent / "generator" / "sorter.py")


def fingerprint():
    return hashlib.sha256(b"".join(f.read_bytes() for f in DESIGN)).hexdigest()[:16]


def axis(q):
    w, x, y, z = np.moveaxis(q, -1, 0)
    return np.stack([2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)], -1)


def varints(a):
    a = np.asarray(a, np.int64); u = (a << 1) ^ (a >> 63); out = bytearray()
    for x in u.tolist():
        while x > 127: out.append(x & 127 | 128); x >>= 7
        out.append(x)
    return bytes(out)


def read(path):
    """A pour back from its file: the header, the tracks, and per case its [frames, 6] head and axis in mm."""
    data = np.frombuffer(gzip.decompress(Path(path).read_bytes()), np.uint8); n = int.from_bytes(data[4:8].tobytes(), "little")
    head = json.loads(data[8:8 + n].tobytes()); b = data[8 + n:]; stop = np.flatnonzero(b < 128); u = np.zeros(len(stop), np.int64)
    start = np.r_[0, stop[:-1] + 1]
    for k in range(int((stop - start).max()) + 1):
        on = start + k <= stop; u[on] |= (b[(start + k)[on]].astype(np.int64) & 127) << 7 * k
    v = (u >> 1) ^ -(u & 1); f = head["frames"]; at = len(head["tracks"]) * f; cases = []
    for c in head["cases"]:
        m = f - c["first"]; cases.append(np.cumsum(v[at:at + 6 * m].reshape(6, m), 1).T / [10, 10, 10, 500, 500, 500]); at += 6 * m
    assert at == len(v)
    return head, np.cumsum(v[:len(head["tracks"]) * f].reshape(-1, f), 1), cases


def physics(seed, raw=None):
    """One pour: its result, and where everything was 25 times a second: the cases, the cup and the door."""
    keep = raw and Path(raw) / f"raw{seed}.pkl"
    if keep and keep.exists(): return pickle.loads(keep.read_bytes())
    q, turn, door, at = [], [], [], {}

    def watch(m, d, i):
        if i is not None: at[i] = d.time; return
        n, joint = m.nbody - 4, lambda j: float(np.degrees(d.qpos[m.jnt_qposadr[mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_JOINT, j)]]))      # noqa: E731
        first = m.jnt_qposadr[m.body("case0").jntadr[0]]
        q.append(d.qpos[first:first + 7 * n].reshape(n, 7).copy()); turn.append(joint("cup")); door.append(joint("door"))
    got = S.run(seed, each=EACH, watch=watch, keep=True), np.array(q), np.array([turn, door]), at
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
    return f"in the box of the {NAMES['22-lr' if box == S.SIDE else box]} cases"


NAMES = {c["id"]: c["name"] for c in json.loads((HERE.parents[2] / "calibers.json").read_text())["calibers"]}


def score(r):
    good = [c for c, box in zip(r["order"], r["boxes"]) if S.right(c, box)]
    return dict(calibers={c: good.count(c) for c in sorted(S.CASES)}, cases=r["cases"], right=r["right"], again=len(r["again"]), wrong=len(r["wrong"]), stuck=len(r["stuck"]), backs=r["backs"])


def record(job):
    """One pour: its score, and what index.json says of its recording, if it is recorded."""
    seed, raw = job
    r, q, tracks, landed = physics(seed, raw); frames, n = q.shape[:2]
    if seed >= SEEDS[FIRST] and r["right"] == n: return score(r), None
    body = b"".join(varints(np.diff(np.round(t * 10).astype(np.int64), prepend=0)) for t in tracks); cases, misses = [], []
    for i, c in enumerate(r["order"]):
        first = int(np.argmax(q[:, i, 0] < 90)); p, a = q[first:, i, :3] * 10, axis(q[first:, i, 3:])      # parked at x > 100 before
        v = np.concatenate([(p - [0, 0, S.D.BASE_Z]) * 10, a * 500], 1).round().astype(np.int64)
        body += varints(np.diff(v, axis=0, prepend=0).T.ravel())
        box, at = r["boxes"][i], round(landed.get(i, frames / FPS), 2)
        cases.append(dict(id=c, length=round(float(r["lengths"][i]), 2), first=first, **({} if box is None else dict(at=at, bin="22-lr" if box == S.SIDE else box))))
        if not S.right(c, box): misses.append(dict(case=i, at=at, why=why(box, p[-1] + a[-1] * r["lengths"][i] / 2)))
    head = dict(fps=FPS, frames=frames, tracks=["turn", "door"], cases=cases, misses=sorted(misses, key=lambda x: x["at"]))
    h = json.dumps(head, separators=(",", ":")).encode()
    data = gzip.compress(b"POUR" + len(h).to_bytes(4, "little") + h + body, 9, mtime=0)
    OUT.mkdir(exist_ok=True); (OUT / f"{seed}.pour.gz").write_bytes(data)
    out = dict(seed=seed, file=f"pours/{seed}.pour.gz", **{k: v for k, v in score(r).items() if k != "calibers"}, seconds=round(frames / FPS, 1))
    print(out, f"{len(data) / 1000:.0f} kB", [(cases[m["case"]]["id"], m["at"], m["why"]) for m in head["misses"]], flush=True)
    return score(r), out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--raw", help="folder that keeps the physics runs")
    o = ap.parse_args()
    with ProcessPoolExecutor(4) as pool: scores, pours = zip(*pool.map(record, [(s, o.raw) for s in SEEDS]))
    pours = [p for p in pours if p]; total = lambda ss: {k: total([s[k] for s in ss]) if isinstance(v, dict) else sum(s[k] for s in ss) for k, v in ss[0].items()}      # noqa: E731
    test = dict(pours=len(scores), **total(scores))
    for f in OUT.glob("*.pour.gz"):
        if f.name not in {Path(p["file"]).name for p in pours}: f.unlink()      # an earlier test's
    (OUT / "index.json").write_text(json.dumps(dict(sim=fingerprint(), test=test, pours=pours), indent=1) + "\n")
    print(test)

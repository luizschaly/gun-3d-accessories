"""Record pours of sorter_sim.py for the viewer's Simulate page.

    python3 record.py                    # the eight scored pours (700-707), about 6 minutes on 4 cores
    python3 record.py --raw /tmp/raw     # keep the physics runs there, and reuse them next time

Each pour becomes pours/<seed>.pour.gz, and pours/index.json lists them with their scores and the fingerprint of the
sorter_sim.py they came from (generator/build.py warns when it has changed since). Nothing is picked: every pour of the
scored set is there, misses included.

The test follows a case until it leaves the machine. What happens after that is a second, simpler run: from where and how
fast it left, down the chutes and into the trays below (CHUTES, TRAYS), or onto the table.

The file, gzipped, in the viewer's axes (x along the rollers, y back towards the hopper, z up from the table; mm):
"POUR", uint32 length of a JSON header, the header, then unsigned LEB128 varints, each the zigzag difference from the
value before it in its track. Tracks: the header's "tracks" (step, fingers: 0.1 mm; flap: 0.1 degrees), one value a
frame; then for every case, from its first frame on: x, y, z (0.1 mm) of its head and its axis x, y, z (1/500).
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
SEEDS = range(700, 708)
FPS = 25
TABLE = -268                                                 # height of the table in the test's axes

# Below the machine (the test's axes: x, y up, z along the rollers). Trays: inner x and z range, by bin. Chutes: x range,
# then (z, y) where the plate starts and ends.
RIM, WALL = -232, 1.6
TRAYS = [(-80, 20, -26, 34), (-80, 20, 38, 96), (-80, 20, 100, 160), (-80, 20, 164, 226), (-80, 20, 230, 290), (-168, -86, 164, 290)]
CHUTES = [(-16, 16, (-130, -58), (-22, -205)), (-18, 18, (114, -74), (178, -150)), (-20, 20, (190, -120), (244, -180))]
DIVIDERS = [(36, -45, -82), (98, -152, -82), (162, -142, -82), (228, -172, -82), (292, -120, -170)]     # plates between them: z, top, front edge


def below():
    """The chutes and trays as boxes (centre, half sizes, turn about x) by name."""
    out = []
    for k, (x0, x1, (z0, y0), (z1, y1)) in enumerate(CHUTES):
        a = np.arctan2(y0 - y1, z1 - z0); l = np.hypot(z1 - z0, y1 - y0) / 2; c = np.array([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2])
        up = np.array([0, np.cos(a), np.sin(a)]); w = (x1 - x0) / 2
        out.append((f"chute{k}", c - up, (w, 1, l), a))
        h = 16 if k else 38                                  # the first catches cases from higher up
        out += [(f"chute{k}", c + up * (h - 2) + [s * (w + 1), 0, 0], (1, h, l), a) for s in (1, -1)]
    for z, top, x0 in DIVIDERS:
        out.append(("dividers", np.array([(x0 + 22) / 2, (top + TABLE) / 2, z]), ((22 - x0) / 2, (top - TABLE) / 2, WALL / 2), 0))
    for k, (x0, x1, z0, z1) in enumerate(TRAYS):
        cx, cz, hx, hz, h = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, (RIM - TABLE) / 2; t = WALL / 2
        out.append((f"tray{k}", np.array([cx, TABLE + t, cz]), (hx + WALL, t, hz + WALL), 0))
        out += [(f"tray{k}", np.array([cx + s * (hx + t), TABLE + h, cz]), (t, h, hz + WALL), 0) for s in (1, -1)]
        out += [(f"tray{k}", np.array([cx, TABLE + h, cz + s * (hz + t)]), (hx + WALL, h, t), 0) for s in (1, -1)]
    return out


def fall(order, lengths, counted, frames):
    """Where every counted case goes after the machine: [frames, cases, 7] positions, NaN before it is counted."""
    n, dt = len(order), .001; rng = np.random.default_rng(0); v = lambda a: " ".join(f"{x / 10:.5f}" for x in a)
    fixed = "".join(f'<geom type="box" pos="{v(c)}" size="{v(h)}" euler="{np.degrees(a):.4f} 0 0"/>' for _, c, h, a in below())
    cases = "".join(S.case_body(c, l, j, rng, 0, "1 1 1 1") for j, (c, l) in enumerate(zip(order, lengths)))
    m = mujoco.MjModel.from_xml_string(f'''<mujoco><option timestep="{dt}" gravity="0 -981 0" integrator="implicitfast" cone="elliptic"/>
<default><geom friction=".3 .02 .02" condim="6" solref="{4 * dt} 1" contype="2" conaffinity="1"/><default class="case"><geom contype="1" conaffinity="3"/></default></default>
<worldbody><geom type="plane" size="0 0 1" pos="0 {TABLE / 10} 0" euler="-90 0 0"/>{fixed}{cases}</worldbody></mujoco>''')
    d = mujoco.MjData(m); out = np.full((frames, n, 7), np.nan); todo = sorted(counted, key=lambda i: counted[i][0]); f = 0; free = []
    while f < frames:
        while todo and counted[todo[0]][0] <= d.time:
            i = todo.pop(0); _, q, v0 = counted[i]; free.append(i)
            d.qpos[7 * i:7 * i + 7], d.qvel[6 * i:6 * i + 6] = q, v0; m.body_gravcomp[i + 1] = 0
        if d.time >= f / FPS:
            out[f, free] = d.qpos.reshape(n, 7)[free]; f += 1
        mujoco.mj_step(m, d)
    return out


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
    """One pour: its result, the machine and cases of every frame, and each case's state as it was counted."""
    keep = raw and Path(raw) / f"raw{seed}.pkl"
    if keep and keep.exists(): return pickle.loads(keep.read_bytes())
    frames, counted = [], {}

    def watch(d, i):
        if i is None: frames.append((d.time, d.qpos.copy()))
        else: counted[i] = (d.time, d.qpos[S.FREE + 7 * i:][:7].copy(), d.qvel[S.FREE + 6 * i:][:6].copy())
    got = S.run(seed, watch=watch), frames, counted
    if keep: keep.parent.mkdir(parents=True, exist_ok=True); keep.write_bytes(pickle.dumps(got))
    return got


def low(q): return q[1] * 10 < TABLE + 60


def leaving(frames, counted):
    """counted, but a case that was flicked out and only counted far down starts its fall while still above the table."""
    out = dict(counted)
    for i, (t, q, _) in counted.items():
        if low(q):
            j = max(j for j, (tj, qj) in enumerate(frames) if tj < t and not low(qj[S.FREE + 7 * i:])); a, b = (qj[S.FREE + 7 * i:][:7] for _, qj in frames[j - 1:j + 1])
            out[i] = (frames[j][0], b.copy(), np.r_[(b[:3] - a[:3]) * FPS, 0, 0, 0])
    return out


def left_in(x, y, z):
    """Where a case that never came out was, in words."""
    if x > 20: return "stayed in the hopper"
    if y < -40 and z < 140: return "stuck above the height wheel"
    return "stuck on the rollers"


def record(job):
    seed, raw = job
    r, F, counted = physics(seed, raw)
    counted = leaving(F, counted); n, order = r["cases"], r["order"]; last = max(t for t, *_ in counted.values())
    frames = min(int((last + 4) * FPS), len(F) if len(counted) < n else 10 ** 6)
    qpos = np.array([q for _, q in F[:frames]]); qpos = np.concatenate([qpos, np.repeat(qpos[-1:], frames - len(qpos), 0)])
    q = qpos[:, S.FREE:S.FREE + 7 * n].reshape(frames, n, 7).copy(); after = fall(order, r["lengths"], counted, frames)
    gone = ~np.isnan(after[..., 0]); q[gone] = after[gone]
    tracks = np.stack([qpos[:, 3] * 100, qpos[:, 2] * 100, np.degrees(qpos[:, S.FREE + 7 * n + 1]) * 10], 0).round().astype(np.int64)
    body = b"".join(varints(np.diff(t, prepend=0)) for t in tracks); cases, misses = [], []
    for i, c in enumerate(order):
        first = int(np.argmax(q[:, i, 0] < 90)); p, a = q[first:, i, :3] * 10, axis(q[first:, i, 3:])      # parked at x > 100 before
        v = np.concatenate([np.stack([p[:, 2], p[:, 0], p[:, 1] - TABLE], 1) * 10, np.stack([a[:, 2], a[:, 0], a[:, 1]], 1) * 500], 1).round().astype(np.int64)
        body += varints(np.diff(v, axis=0, prepend=0).T.ravel())
        b = r["bins"][i]; at = round(counted[i][0], 2) if i in counted else None
        cases.append(dict(id=c, length=round(float(r["lengths"][i]), 2), first=first, **({} if b is None else dict(at=at, bin=b))))
        if b == S.BIN[c]: continue
        if b is None: why, when = left_in(*(p[-1])), frames / FPS
        elif b == S.FLUNG:                                   # flicked out by the step? then it was in the hopper just before
            j = int(at * FPS); why, when = ("flicked out of the hopper" if q[max(0, j - 20), i, 0] > 2 else "thrown clear of the machine"), at
        else: why, when = f"landed with the {S.BINS[b]} cases", at
        misses.append(dict(case=i, at=round(when, 2), why=why))
    head = dict(fps=FPS, frames=frames, tracks=["step", "fingers", "flap"], cases=cases, misses=sorted(misses, key=lambda x: x["at"]))
    h = json.dumps(head, separators=(",", ":")).encode()
    data = gzip.compress(b"POUR" + len(h).to_bytes(4, "little") + h + body, 9, mtime=0)
    OUT.mkdir(exist_ok=True); (OUT / f"{seed}.pour.gz").write_bytes(data)
    out = dict(seed=seed, file=f"pours/{seed}.pour.gz", cases=n, right=r["right"], wrong=len(r["wrong"]), stuck=len(r["stuck"]), seconds=round(frames / FPS, 1))
    print(out, f"{len(data) / 1000:.0f} kB", [m["why"] for m in misses], flush=True)
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--raw", help="folder that keeps the physics runs")
    o = ap.parse_args()
    with ProcessPoolExecutor(4) as pool: pours = list(pool.map(record, [(s, o.raw) for s in SEEDS]))
    sim = hashlib.sha256((HERE / "sorter_sim.py").read_bytes()).hexdigest()[:16]
    (OUT / "index.json").write_text(json.dumps(dict(sim=sim, pours=pours), indent=1) + "\n")

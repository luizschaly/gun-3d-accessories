"""The cartridge sorter for the viewer: its display models and config.json.

    python3 products/cartridge-sorter/generator/build.py        (tools/build_all.py runs it; needs mujoco)

The models are pictures, not parts to print: they are the shapes the physics test runs on (simulation/sorter_sim.py),
taken from its model, so the viewer shows exactly what was tested. The rollers' rib, a row of balls in the test, is drawn
as the smooth thread they stand for. The chutes, trays and table come from simulation/record.py. The gears, crank and frame are not
designed yet, so they are not drawn.

A route per caliber (models/v1/<caliber>_route.stl) is the way one case went in the recorded pours, from the step to its
tray. The pours themselves (pours/*.pour.gz) are made by simulation/record.py, which takes minutes; this only reads them.

Axes, as in the viewer: x along the rollers, y back towards the hopper, z up from the table.
"""
import hashlib
import json
import sys
from pathlib import Path

import mujoco
import numpy as np
import trimesh

HERE = Path(__file__).resolve().parent.parent
ROOT = HERE.parent.parent
sys.path[:0] = [str(HERE / "simulation"), str(ROOT / "tools")]
import configpack as CP                                              # noqa: E402
import record as R                                                   # noqa: E402
import sorter_sim as S                                               # noqa: E402

OUT = "models/v1"
P = S.PARAMS
VIEW = lambda v: np.asarray(v, float)[..., [2, 0, 1]]               # the test's axes (y up) to the viewer's
FRAME, PALE, DARK = "#7F8985", "#C2C9C5", "#66706C"
WALL_TOP = 78                                                       # drawn lower than in the test, where they catch every case
TILT = np.radians(P["tilt"])
VISIBLE = {"hopper": (0, 1, 2, 4, 6, 8), "walls": (3, 5, 7, 9, 10, 11, 12, 13)}      # the level part's boxes, in build()'s order


def geom(m, d, g):
    """One shape of the test, in mm, the viewer's axes."""
    kind, size = m.geom_type[g], m.geom_size[g] * 10
    if kind == mujoco.mjtGeom.mjGEOM_BOX: t = trimesh.creation.box(2 * size)
    elif kind == mujoco.mjtGeom.mjGEOM_CYLINDER: t = trimesh.creation.cylinder(size[0], 2 * size[1], sections=64)
    elif kind == mujoco.mjtGeom.mjGEOM_MESH:
        k = m.geom_dataid[g]; v, f = m.mesh_vertadr[k], m.mesh_faceadr[k]
        t = trimesh.Trimesh(m.mesh_vert[v:v + m.mesh_vertnum[k]] * 10, m.mesh_face[f:f + m.mesh_facenum[k]], process=False)
    else: return None                                                # the rib's balls
    x = d.geom_xmat[g].reshape(3, 3) @ t.vertices.T + d.geom_xpos[g][:, None] * 10
    return trimesh.Trimesh(VIEW(x.T), t.faces, process=False)


def tube(path, r, seg=8):
    """A round line of radius r along a path."""
    path = np.asarray(path, float); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; n = len(path)
    u = np.cross(t[0], [0, 0, 1] if abs(t[0][2]) < .9 else [1, 0, 0]); rings = []
    for p, d in zip(path, t):                                        # carried along, so it doesn't twist
        u = u - d * (u @ d); u /= np.linalg.norm(u); w = np.cross(d, u); a = 2 * np.pi * np.arange(seg) / seg
        rings.append(p + r * (np.outer(np.cos(a), u) + np.outer(np.sin(a), w)))
    q = lambda i, j: i * seg + j % seg; f = []
    for i in range(n - 1):
        for j in range(seg): f += [(q(i, j), q(i, j + 1), q(i + 1, j + 1)), (q(i, j), q(i + 1, j + 1), q(i + 1, j))]
    for j in range(1, seg - 1): f += [(0, j + 1, j), (q(n - 1, 0), q(n - 1, j), q(n - 1, j + 1))]
    return trimesh.Trimesh(np.concatenate(rings), f, process=False)


def rib(side):
    """The thread on roller 0 or 1, about the roller's own axis."""
    z = np.arange(-P["width"] - 20, P["rib_end"], 1.); a = 2 * np.pi * z / P["rib_pitch"] * (1 if side else -1); r = P["roller_r"] + P["rib"] - 2
    return np.stack([r * np.cos(a), r * np.sin(a), z], 1)


def save(name, shapes, at=(0, 0, 0), up=-R.TABLE):
    """Write the shapes as one STL about the point `at`; returns its path and place for config.json."""
    t = trimesh.util.concatenate(shapes); t = trimesh.Trimesh(t.vertices - at, t.faces, process=False)
    (HERE / OUT).mkdir(parents=True, exist_ok=True); (HERE / OUT / f"{name}.stl").write_bytes(trimesh.exchange.stl.export_stl(t))
    return dict(file=f"{OUT}/{name}.stl", at=[round(float(v), 3) for v in np.add(at, [0, 0, up])])


def machine(colors):
    """config.json's parts. spin: turns about an axis (rpm, or by a track of the recording); slide: moves by a track."""
    m, _, (at,) = S.build(P, ["22-lr"], [15], np.random.default_rng(0), dict.fromkeys(S.CASES, "1 1 1 1")); d = mujoco.MjData(m); mujoco.mj_forward(m, d)
    mine = lambda b, kind=None: [g for g in range(m.ngeom) if m.geom_bodyid[g] == b and (kind is None or m.geom_type[g] == kind)]
    get = lambda gs: [x for x in (geom(m, d, g) for g in gs) if x is not None]
    BOX, MESH = mujoco.mjtGeom.mjGEOM_BOX, mujoco.mjtGeom.mjGEOM_MESH
    level, sloped, w = mine(0, BOX), mine(1, BOX), P["wheels"][0]; assert (len(level), len(sloped)) == (28, 14), "build() changed: name its shapes again"
    fixed = get(mine(0, MESH)); bar_z = at[1] + w["bar"]; is_bar = lambda t: t.bounds[0][2] > bar_z - .01
    parts = []

    def add(name, label, shapes, color, pivot=(0, 0, 0), **more):
        parts.append(dict(save(name, shapes, pivot), name=label, color=color, **more))
    add("hopper", "Hopper", get(level[i] for i in VISIBLE["hopper"]), DARK)
    add("trough", "V trough", get([sloped[i] for i in (0, 1, 12)]), FRAME)
    add("trough-front", "V trough, front side", get([sloped[13]]), FRAME, alpha=.3)
    add("strip", "Strip over the rollers", get([sloped[11]]), PALE)
    add("slot", "Slot", get([sloped[i] for i in (2, 3, 4, 5, 7, 8, 9, 10)]), FRAME)
    add("wheel-house", "Height wheel, floor and wall", [t for t in fixed if not is_bar(t)], FRAME)
    # moving parts: the tilted rollers turn about their own axes
    axis, C = np.array([0, -np.sin(TILT), np.cos(TILT)]), 2 * P["roller_r"] + P["gaps"][0]
    tilt = np.array([[1, 0, 0], [0, np.cos(TILT), -np.sin(TILT)], [0, np.sin(TILT), np.cos(TILT)]])
    for s, (body, x) in enumerate(((2, -C / 2), (3, C / 2))):
        line = tube(VIEW(rib(s) @ tilt.T + [x, 0, 0]), 2, 10)
        add(f"roller{s}", "Roller", get(mine(body)) + [line], PALE, VIEW([x, 0, 0]), spin=[round(float(v), 6) for v in VIEW(axis)], rpm=P["rpm"] * (-1 if s else 1))
    add("step", "Step", get(mine(5)), PALE, slide=[0, 0, 1], track="step")
    add("fingers", "Fingers", get(mine(4)), PALE, slide=[0, -1, 0], track="fingers")
    add("wheel", "Height wheel", get(mine(7)), PALE, VIEW(at), spin=[0, 0, -1], rpm=P["wheel_rpm"])
    add("flap", "Sprung flap", get(mine(8)), DARK, VIEW(d.xpos[8] * 10), spin=[0, -1, 0], track="flap")
    # below: trays in their caliber's colour
    boxes = {}
    for name, c, h, a in R.below():
        t = trimesh.creation.box(2 * np.array(h)); ca, sa = np.cos(a), np.sin(a)
        boxes.setdefault(name, []).append(trimesh.Trimesh(VIEW(t.vertices @ np.array([[1, 0, 0], [0, ca, sa], [0, -sa, ca]]) + c), t.faces, process=False))
    for c, k in S.BIN.items():
        add(f"tray-{c}", f"Tray, {S.BINS[k]}", boxes[f"tray{k}"], "#" + "".join(f"{int(int(colors[c][i:i + 2], 16) * .5 + 18):02X}" for i in (1, 3, 5)))      # darker than the cases in it
    # see-through, nearest last
    add("chutes", "Chutes", sum((boxes[f"chute{k}"] for k in range(len(R.CHUTES))), []), PALE, alpha=.14)
    add("dividers", "Dividers", boxes["dividers"], PALE, alpha=.08)
    add("wheel-tube", "Tube", get(level[14:]), PALE, alpha=.22)
    add("wheel-bar", "Height bar", [t for t in fixed if is_bar(t)], PALE, alpha=.42)
    add("slot-end", "End wall", get([sloped[6]]), PALE, alpha=.25)
    walls = get(level[i] for i in VISIBLE["walls"])
    for t in walls: t.vertices[:, 2] = np.minimum(t.vertices[:, 2], WALL_TOP)
    add("walls", "Clear walls", walls, PALE, alpha=.09)
    return parts


def routes(pours):
    """Per caliber: the quickest way from the step to the right tray that a case took, as a line."""
    best = {}
    for head, _, cases in pours:
        for c, x in zip(head["cases"], cases):
            if c.get("bin") != S.BIN[c["id"]]: continue
            mid = x[:, :3] + x[:, 3:] * c["length"] / 2; i = int(np.flatnonzero(mid[:, 1] > 29)[-1]); j = i + int(np.argmax(mid[i:, 2] < 16))
            if j > i and (c["id"] not in best or j - i < len(best[c["id"]])): best[c["id"]] = mid[max(0, i - 25):j + 1]
    out = {}
    for cid, p in best.items():
        keep = [p[0]]                                                # points 4 mm apart, then smoothed
        for q in p[1:]:
            if np.linalg.norm(q - keep[-1]) > 4: keep.append(q)
        p = np.array(keep)
        for _ in range(2): p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        out[cid] = save(f"{cid}_route", [tube(p, 1.7)], up=0)["file"]
    return out


GAPS = [f"{g} mm" for g in P["gaps"]]
WAY = {"22-lr": (f"the first gap, {GAPS[0]}", "straight down"),
       "38-tpc": (f"the second gap, {GAPS[1]}", "under the height bar, through the hole"),
       "9mm-luger": (f"the second gap, {GAPS[1]}", "too tall for the height bar, pushed off the edge"),
       "357-mag": (f"the third gap, {GAPS[2]}", "straight down"),
       "45-acp": (f"the last gap, {GAPS[3]}", "short enough to fall through the slot"),
       "308-win": (f"the last gap, {GAPS[3]}", "lies across the slot, pushed off by the fingers")}
NOTE = ("A design, tested in a physics simulation only. There is nothing to print so far: these shapes are the ones the test runs on, "
        "and the gears, crank and frame are still to be designed. For fired, empty cases: check the pile for live rounds before pouring.")


def main():
    index = json.loads((HERE / "pours" / "index.json").read_text()); pours = [R.read(HERE / p["file"]) for p in index["pours"]]
    if index["sim"] != hashlib.sha256((HERE / "simulation" / "sorter_sim.py").read_bytes()).hexdigest()[:16]:
        print("warning: sorter_sim.py changed since the pours were recorded: run simulation/record.py")
    known = {c["id"]: c for c in json.loads((ROOT / "calibers.json").read_text())["calibers"]}; way = routes(pours); parts = machine({k: c["color"] for k, c in known.items()}); items = []
    for cid in S.BIN:                                                # in the order of the trays
        rim, body, length, _, neck = S.CASES[cid]; got = [c.get("bin") for h, *_ in pours for c in h["cases"] if c["id"] == cid]
        items.append(dict(id=cid, name=known[cid]["name"], label=known[cid]["label"], color=known[cid]["color"], cartridge=known[cid]["cartridge"],
                          files={"insert": way[cid]}, parts=parts, note=NOTE,
                          specs={"Falls at": WAY[cid][0], "Then": WAY[cid][1], "Rim": f"{rim} mm", "Case length": f"up to {length} mm",
                                 "In the test": f"{got.count(S.BIN[cid])} of {len(got)} reached the right tray"},
                          case=dict(rim=rim, body=body, length=length, **({"neck": neck} if neck else {}))))
    box = lambda x, y, z: [[x[0], y[0], z[0]], [x[1], y[1], z[1]]]
    cfg = {"about": "Written by generator/build.py: don't edit by hand.", "angle": [-1.25, .45],
           "versions": {"v1": {"title": "design", "version": "1 (design)", "calibers": items}},
           "simulation": {"pours": index["pours"],
                          "views": {"All": box((-128, 292), (-170, 60), (0, 330)), "Hopper": box((-110, 5), (-10, 110), (225, 350)), "Rollers": box((0, 250), (-35, 35), (205, 295)),
                                    "Wheel": box((55, 130), (-65, 15), (110, 245)), "Slot": box((185, 262), (-60, 30), (150, 250))}}}
    CP.save(HERE / "config.json", cfg)
    print(f"{len(parts)} parts, {len(way)} routes; config.json {(HERE / 'config.json').stat().st_size / 1000:.0f} kB")


if __name__ == "__main__":
    main()

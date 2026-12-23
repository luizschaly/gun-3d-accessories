"""Physics test of the cartridge sorter: empty cases are poured into the hopper and followed into the bins.

    pip install mujoco numpy
    python3 sorter_sim.py --seeds 100-107          # eight pours of 30 cases, four at a time
    python3 sorter_sim.py --seeds 100 --film out.mp4  # needs ffmpeg and OSMesa or EGL

Axes: x across the machine (hopper at +x), y up, z along the rollers, downhill. Millimetres in PARAMS; MuJoCo gets
cm, grams and seconds. It is a feasibility test, not proof: cases are solid cylinders (they can't nest in each other),
walls are rigid, and brass on plastic is taken as friction 0.3.
"""
import argparse
import json
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import mujoco
import numpy as np

# rim ⌀, body ⌀, length, mass (g, estimated), neck (⌀, start)
CASES = {
    "22-lr": (7.06, 5.74, 15.6, .65, None),
    "9mm-luger": (9.96, 9.8, 19.15, 3.9, None),
    "38-tpc": (9.95, 9.8, 18.3, 3.7, None),
    "357-mag": (11.18, 9.63, 32.77, 5.2, None),
    "45-acp": (12.19, 12.05, 22.81, 5.6, None),
    "308-win": (12.01, 11.8, 51.18, 10.7, (8.72, 39.6)),
}
BIN = {"22-lr": 0, "9mm-luger": 1, "38-tpc": 1, "357-mag": 2, "45-acp": 3, "308-win": 4}
BINS = [".22", "9mm + .38 TPC", ".357", ".45", ".308"]
FLUNG = -9

PARAMS = dict(
    # rollers: radius of the first section, gap and length of each section, slope, speed
    roller_r=12, gaps=[7.7, 10.4, 11.6, 12.8], sections=[85, 55, 60, 56], tilt=10, rpm=90,
    # screw rib under the hopper: height, pitch, where it ends
    rib=1.2, rib_pitch=30, rib_end=5,
    # V trough: slope of its sides, width of the slot over the rollers
    v_angle=45, slot=14.5,
    # step: length, depth, slope of its top, lift, seconds per lift, push (N)
    width=110, step=13, step_slope=20, lift=50, period=2.333, push=25,
    # the step's shaft widens by this angle over this height, so a full row loosens
    flare=11, flare_h=18,
    # hopper: floor slope and length, how much its walls converge
    floor=36, floor_len=110, converge=15,
    # length gate under the last section: slope, height at its top edge, hole along z and along the roll
    gate_slope=20, gate_y=-14.5, hole=[11, 47], hole_len=46,
    # simulation: friction, time step, spread of the case diameters, time limit, seconds between poured cases
    mu=.3, dt=.0003, spread=.03, limit=80, pour=.3, start=4)
X, Y = (1, 0, 0), (0, 1, 0)


def box(c, u, v, h):
    """Box at c with half sizes h; u and v are its first two axes."""
    u, v = np.array(u, float), np.array(v, float)
    u /= np.linalg.norm(u); v -= u * (u @ v); v /= np.linalg.norm(v)
    f = lambda a, s=1, n=5: " ".join(f"{x / s:.{n}f}" for x in a)
    return f'<geom type="box" pos="{f(c, 10, 4)}" size="{f(h, 10, 4)}" xyaxes="{f([*u, *v])}"/>'


def cylinder(d, z0, z1, extra=""):
    return f'<geom type="cylinder" size="{d / 20:.4f} {(z1 - z0) / 20:.4f}" pos="0 0 {(z0 + z1) / 20:.4f}" {extra}/>'


def case_body(name, j, rng, spread, color):
    rim, body, length, mass, neck = CASES[name]
    dd = float(np.clip(rng.normal() * spread, -.08, .08))
    end = neck[1] if neck else length
    look = f'class="case" rgba="{color}"'
    g = cylinder(rim + dd, 0, 1.2, f'mass="{mass * .35}" {look}')
    g += cylinder(body + dd, 1.2, end, f'mass="{mass * (.55 if neck else .65)}" {look}')
    if neck:
        g += cylinder(2 * neck[0] / 2, end, length, f'mass="{mass * .10}" {look}')
    return f'<body pos="{100 + 4 * j} -100 0" gravcomp="1"><freejoint/>{g}</body>'


def build(p, order, rng, colors):
    """The model, and where the hopper floor starts, ends and slopes."""
    R, W, rad = p["roller_r"], p["width"], np.radians
    C = 2 * R + p["gaps"][0]                                 # distance between the roller axes
    ends = np.cumsum(p["sections"]); Z = ends[-1]
    rollers = ["", ""]
    z = -W - 26
    for gap, z1 in zip(p["gaps"], ends):
        for s in (0, 1): rollers[s] += cylinder(C - gap, z, z1)
        z = z1
    for zz in np.arange(-W - 20, p["rib_end"], p["rib_pitch"] / 16):   # one rib left-handed, one right-handed
        for s in (0, 1):
            a = 2 * np.pi * zz / p["rib_pitch"] * (1 if s else -1); r = (R + p["rib"] - 2) / 10
            rollers[s] += f'<geom type="sphere" size=".2" pos="{r * np.cos(a):.4f} {r * np.sin(a):.4f} {zz / 10:.4f}"/>'

    # the frame that slopes with the rollers: V trough and length gate
    lw = p["slot"] / 2; yb = np.sqrt(R ** 2 - (C / 2 - lw) ** 2) + 1; tilt = rad(p["tilt"]); a = rad(p["v_angle"])
    sloped = "".join(box((s * (lw + 1), yb + 1, (Z - W) / 2), X, Y, (1, 1.6, (W + Z) / 2 + 2)) for s in (1, -1))
    zw, far = ends[2], ends[3]
    g = rad(p["gate_slope"]); u, n = np.array([np.cos(g), np.sin(g), 0]), np.array([-np.sin(g), np.cos(g), 0])
    top_x, h0, h1 = 20., *p["hole"]
    at = lambda x: np.array([x, p["gate_y"] - np.tan(g) * (top_x - x), 0.])

    def ramp(xa, xb, za, zb):
        return box((at(xa) + at(xb)) / 2 + np.array([0, 0, (za + zb) / 2]) - n, u, n,
                   ((xb - xa) / 2 / np.cos(g), 1, (zb - za) / 2))
    x0 = -30.; x1 = x0 - p["hole_len"]; mid = (zw + far) / 2; half = (far - zw) / 2
    sloped += ramp(x0, top_x, zw, far) + ramp(x1, x0, zw, zw + h0) + ramp(x1, x0, zw + h1, far) + ramp(x1 - 14, x1, zw, far)
    sloped += box((-45, -51, zw - 1.5), X, Y, (70, 38, 1)) + box((-45, -32, far + 1), X, Y, (70, 50, 1))
    sloped += box((top_x + 1, -30, mid), X, Y, (1, 22, half)) + box((x1 - 1, -75, mid), X, Y, (1, 25, half))
    riser = C / 2 + R + 1; wd = riser - lw                    # x of the wall between the step and the V
    y0 = max(yb + 2, (R + 2.5) / np.cos(a) - np.tan(a) * (C / 2 - lw))
    for s in (1, -1):
        u, n = np.array([s * np.cos(a), np.sin(a), 0]), np.array([-s * np.sin(a), np.cos(a), 0])
        l = wd / np.cos(a) + (0 if s > 0 else 12)
        sloped += box(np.array([s * lw, y0, (Z - W - 10) / 2]) + u * l / 2 - n, u, n, (l / 2 - .3, 1, (Z + W + 10) / 2))

    # the level part: riser, step, hopper
    lip = y0 * np.cos(tilt) + W * np.sin(tilt) + np.tan(a) * wd
    H, t, s_ = p["lift"], p["step"], rad(p["step_slope"])
    level = box((riser - .7, lip - .5 - (H + 16) / 2, -W / 2), X, Y, (.7, (H + 16) / 2, W / 2 + 2))
    a0 = riser + .4; low = lip + 1 - H                       # the step, drawn at its lowest
    step = box((a0 + t / 2, low - 36.5, -W / 2), X, Y, (t / 2, 35, W / 2))
    n = np.array([-np.sin(s_), np.cos(s_), 0]); xa, xb = a0 + .1, a0 + t - 1.3
    step += box(np.array([(xa + xb) / 2, low + np.tan(s_) * (xb - xa) / 2, -W / 2]) - n * 1.5, (np.cos(s_), np.sin(s_), 0),
                n, ((xb - xa) / 2 / np.cos(s_), 1.5, W / 2))
    for f in (.25, .5, .75):                                 # fills the notch under the sloping top: cases hook in it
        step += box((a0 + t * (f + .125), low + np.tan(s_) * t * f - 6.3, -W / 2), X, Y, (t / 8, 6, W / 2))
    hx = a0 + t + .4; hy = low + np.tan(s_) * t; fl, L, q = rad(p["floor"]), p["floor_len"], rad(p["converge"])
    level += box((hx + np.cos(fl) * L / 2 + np.sin(fl) * 4, hy + np.sin(fl) * L / 2 - np.cos(fl) * 4, -W / 2),
                 (np.cos(fl), np.sin(fl), 0), (-np.sin(fl), np.cos(fl), 0), (L / 2, 4, W / 2 + 4 + L * np.tan(q)))
    he = hx + np.cos(fl) * L; hl = (he - hx) / np.cos(q); f = rad(p["flare"]); fh = p["flare_h"] / np.cos(f)
    for s, z0 in ((1, 0), (-1, -W)):
        up, out = np.array([0, np.cos(f), s * np.sin(f)]), np.array([0, -np.sin(f) * s, np.cos(f)]) * s
        o, hw = np.array([(hx + riser - 2) / 2, hy - 6, z0]), (hx - riser + 2) / 2
        level += box(o + up * fh / 2 + out * 1.5, X, up, (hw, fh / 2, 1.5))
        level += box(o + up * fh + np.array([0, 60, s * 1.5]), X, Y, (hw, 60, 1.5)) + box(o + np.array([0, -20, s * 1.5]), X, Y, (hw, 20, 1.5))
        along, out = np.array([np.cos(q), 0, s * np.sin(q)]), np.array([-np.sin(q), 0, s * np.cos(q)])
        level += box(np.array([hx + .3, 40, z0 + s * (p["flare_h"] * np.tan(f) + .2)]) + along * (hl / 2 + 1) + out * 1.5,
                     along, Y, (hl / 2 + 1, 110, 1.5))
    level += box((-5, 40, -W - 6.5), X, Y, (wd + lw + 3, 90, 1.5)) + box((-lw - wd - 7, 60, (Z - W) / 2), X, Y, (1.5, 70, (W + Z) / 2 + 8))
    level += box((riser + 1, lip + 35, Z / 2 + 3), X, Y, (1, 60, Z / 2))
    level += box((he + 1.5, hy + 60, -W / 2), X, Y, (1.5, 90, W / 2 + 3 + L * np.tan(q)))

    cases = "".join(case_body(c, j, rng, p["spread"], colors[c]) for j, c in enumerate(order))
    turning = lambda x, inner: (f'<body pos="{x / 10:.4f} 0 0"><joint type="hinge" axis="0 0 1" armature="1e7"/>'
                                f'<inertial pos="0 0 0" mass="1000" diaginertia="1e5 1e5 1e5"/>{inner}</body>')
    push = p["push"] * 1e5
    return mujoco.MjModel.from_xml_string(f'''<mujoco>
<option timestep="{p['dt']}" gravity="0 -981 0" integrator="implicitfast" iterations="30"/><size memory="900M"/>
<visual><global offwidth="1280" offheight="720"/><quality shadowsize="0"/></visual>
<asset><texture type="skybox" builtin="gradient" rgb1=".17 .19 .22" rgb2=".07 .08 .09" width="64" height="64"/></asset>
<default><geom friction="{p['mu']} .001 .001" solref="{2.2 * p['dt']} 1" solimp=".98 .999 .005" contype="2" conaffinity="1" rgba=".5 .56 .62 .22"/>
<default class="case"><geom contype="1" conaffinity="3"/></default></default>
<worldbody><light pos="-30 60 20" dir=".4 -1 -.2"/><light pos="10 40 60" dir="0 -.4 -1"/>
<camera name="film" pos="-37 35 41" xyaxes=".74 0 .67 .42 .78 -.464" fovy="42"/>
<body quat="{np.cos(tilt / 2):.6f} {np.sin(tilt / 2):.6f} 0 0">{sloped}{turning(-C / 2, rollers[0])}{turning(C / 2, rollers[1])}</body>
<body gravcomp="1"><joint name="step" type="slide" axis="0 1 0" armature="100"/><inertial pos="0 0 0" mass="150" diaginertia="700 700 700"/>{step}</body>
{level}{cases}</worldbody>
<actuator><position joint="step" kp="4e6" kv="6e4" forcerange="-{push:.0f} {push:.0f}"/></actuator></mujoco>'''), (hx, hy, he, fl)


def run(seed, each=5, film=None, **changes):
    """Pour `each` cases of every caliber and return where they went."""
    p = {**PARAMS, **changes}
    known = json.loads((Path(__file__).resolve().parents[3] / "calibers.json").read_text())["calibers"]
    colors = {c["id"]: " ".join(f"{int(c['color'][i:i + 2], 16) / 255:.3f}" for i in (1, 3, 5)) + " 1" for c in known}
    rng = np.random.default_rng(seed)
    order = [c for c in CASES for _ in range(each)]; rng.shuffle(order); n = len(order)
    m, (hx, hy, he, fl) = build(p, order, rng, colors); d = mujoco.MjData(m)
    ends, W = np.cumsum(p["sections"]), p["width"]; w = p["rpm"] * 2 * np.pi / 60
    # a case counts for a bin once it is 10 mm short of the next one: it falls while still moving on
    dividers = ends - np.array([10, 10, 2, 0]); t = np.radians(p["tilt"]); FREE = 3; ROLL = 5
    to_sloped = np.array([[1, 0, 0], [0, np.cos(t), np.sin(t)], [0, -np.sin(t), np.cos(t)]])
    got = [None] * n; poured = steps = 0; every = int(.01 / p["dt"]); last = 0.
    writer = renderer = None; frames = 0
    if film:
        renderer = mujoco.Renderer(m, 720, 1280)
        writer = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1280x720",
                                   "-r", "25", "-i", "-", "-pix_fmt", "yuv420p", "-crf", "25", film], stdin=subprocess.PIPE)
    while None in got and d.time < p["limit"]:
        if poured < n and d.time > poured * p["pour"]:
            i, q, v = poured, FREE + 7 * poured, FREE + 6 * poured; poured += 1
            a = rng.uniform(0, 2 * np.pi); x = rng.uniform(hx + 25, he - 50)
            d.qpos[q:q + 3] = [x / 10, (hy + np.tan(fl) * (x - hx) + 70) / 10, rng.uniform(-W + 35, -35) / 10]
            d.qpos[q + 3:q + 7] = [np.cos(a / 2), 0, np.sin(a / 2), 0]; d.qvel[v:v + 6] = 0; m.body_gravcomp[i + ROLL] = 0
        d.ctrl[0] = p["lift"] / 10 * (1 - np.cos(2 * np.pi * max(0, d.time - p["start"]) / p["period"])) / 2
        d.qvel[0], d.qvel[1] = w, -w
        mujoco.mj_step(m, d); steps += 1
        if steps % every == 0:
            q = d.qpos[FREE:].reshape(n, 7)
            for i in range(poured):
                if got[i] is not None: continue
                axis = to_sloped @ d.xmat[i + ROLL].reshape(3, 3)[:, 2]; length = CASES[order[i]][2]
                head = to_sloped @ (q[i, :3] * 10); c = head + axis * length / 2; top = max(head[1], head[1] + axis[1] * length)
                over = abs(c[0]) < 13; gate = c[2] > ends[2] - 2
                if gate and c[1] > -80 and -110 < c[0] < 25: continue
                if (over and (top < -3 or c[2] > ends[-1] + 20)) or (gate and c[1] < -80) or c[1] < -140 or not -160 < c[0] < 260:
                    if gate and c[1] < -80 and c[2] < ends[3] + 40: got[i] = 3 if c[0] > -31 - p["hole_len"] else 4
                    else: got[i] = int(np.searchsorted(dividers, c[2])) if over else FLUNG
                    last = d.time
                    if not film:                             # out of the way; a film lets it fall
                        q[i, :3] = [100 + 4 * i, -100, 0]; m.body_gravcomp[i + ROLL] = 1; d.qvel[FREE + 6 * i:FREE + 6 + 6 * i] = 0
        if film and d.time > frames / 25:
            renderer.update_scene(d, "film"); writer.stdin.write(renderer.render().tobytes()); frames += 1
    if film: writer.stdin.close(); writer.wait()
    return dict(seed=seed, cases=n, right=sum(g == BIN[c] for g, c in zip(got, order)),
                wrong=[[c, g] for g, c in zip(got, order) if g is not None and g != BIN[c]],
                stuck=[c for g, c in zip(got, order) if g is None], seconds=round(last - p["start"], 1))


def one(job):
    return run(**job)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--seeds", default="100-107", help="a pour (100) or a range (100-107)")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--film", help="write an mp4 of the first pour")
    ap.add_argument("--set", default="{}", help='changed parameters as JSON, e.g. \'{"mu": 0.2}\'')
    o = ap.parse_args(); a, _, b = o.seeds.partition("-"); seeds = range(int(a), int(b or a) + 1)
    if o.film:
        print(run(seeds[0], film=o.film, **json.loads(o.set))); raise SystemExit
    with ProcessPoolExecutor(o.jobs) as pool:
        done = []
        for r in pool.map(one, [dict(seed=s, **json.loads(o.set)) for s in seeds]):
            done.append(r); print(f"pour {r['seed']}: {r['right']}/{r['cases']} right, {r['seconds']} s, "
                                  f"wrong {[(c, BINS[g] if g >= 0 else 'flung out') for c, g in r['wrong']]}, stuck {r['stuck']}", flush=True)
    n = sum(r["cases"] for r in done)
    print(f"{sum(r['right'] for r in done)} of {n} right, {sum(len(r['wrong']) for r in done)} wrong, {sum(len(r['stuck']) for r in done)} stuck")

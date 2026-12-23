"""Physics test of the cartridge sorter: empty cases are poured into the hopper and followed into the bins.

    pip install mujoco numpy
    python3 sorter_sim.py --seeds 100-107          # eight pours of 30 cases, four at a time
    python3 sorter_sim.py --seeds 100 --film out.mp4  # needs ffmpeg and OSMesa or EGL

Axes: x across the machine (hopper at +x), y up, z along the rollers, downhill. Millimetres in PARAMS; MuJoCo gets
cm, grams and seconds. It is a feasibility test, not proof: cases are solid cylinders (they can't nest in each other),
walls are rigid, and brass on plastic is taken as friction 0.3. Friction uses MuJoCo's elliptic cone: the default pyramid
grips more along the axes, and made an earlier version of this machine look better than it was.
"""
import argparse
import json
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import mujoco
import numpy as np

# rim ⌀, body ⌀, longest length, mass (g, estimated), neck (⌀, start)
CASES = {
    "22-lr": (7.06, 5.74, 15.6, .65, None),
    "9mm-luger": (9.96, 9.8, 19.15, 3.9, None),
    "38-tpc": (9.95, 9.8, 18.3, 3.7, None),
    "357-mag": (11.18, 9.63, 32.77, 5.2, None),
    "45-acp": (12.19, 12.05, 22.81, 5.6, None),
    "308-win": (12.01, 11.8, 51.18, 10.7, (8.72, 39.6)),
}
SHORTER = {"9mm-luger": .48, "38-tpc": .45}                  # how much shorter a fired case can be; .3 for the others
BINS = [".22", ".38 TPC", "9mm", ".357", ".45", ".308"]
BIN = {"22-lr": 0, "38-tpc": 1, "9mm-luger": 2, "357-mag": 3, "45-acp": 4, "308-win": 5}
FLUNG = -9
FREE, ROLL = 4, 6                                            # qpos and bodies before the cases: rollers, fingers, step

PARAMS = dict(
    # rollers: radius of the first section, gap and length of each section, slope, speed
    roller_r=12, gaps=[7.7, 10.4, 11.6, 12.8], sections=[85, 55, 60, 52.5], tilt=10, rpm=90,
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
    # height wheel under the second section: where its tube stands, tops of the tube and the chute walls, the rim it
    # takes, the longest case, bar height, pockets and their circle
    wheels=[dict(z=93, top=-76, high=-31, low=-51, catch=5, rim=9.96, longest=19.15, bar=18.5, pockets=10, rc=26, bins=(1, 2))],
    wheel_rpm=7.2, flap_n=1,
    # length gate under the last section: a slot only a long case can lie across. Height of its shelf, where the slot ends,
    # lip that holds the long case, stroke of the fingers that push it off. The strip above the rollers (height over their
    # axes, reach back, length) keeps a tail from lifting, so a long case arrives flat
    shelf=-27, slot_end=32.5, lip=2.5, stroke=20, roof=10, roof_back=26, roof_len=56,
    # simulation: friction, time step, spread of the case diameters, time limit, seconds between poured cases, first lift,
    # pour only these calibers
    mu=.3, dt=.0003, spread=.03, limit=90, pour=.3, start=4, only=None)
X, Y = (1, 0, 0), (0, 1, 0)


def box(c, u, v, h):
    """Box at c with half sizes h; u and v are its first two axes."""
    u, v = np.array(u, float), np.array(v, float)
    u /= np.linalg.norm(u); v -= u * (u @ v); v /= np.linalg.norm(v)
    f = lambda a, s=1, n=5: " ".join(f"{x / s:.{n}f}" for x in a)
    return f'<geom type="box" pos="{f(c, 10, 4)}" size="{f(h, 10, 4)}" xyaxes="{f([*u, *v])}"/>'


def cylinder(d, z0, z1, extra=""):
    return f'<geom type="cylinder" size="{d / 20:.4f} {(z1 - z0) / 20:.4f}" pos="0 0 {(z0 + z1) / 20:.4f}" {extra}/>'


def case_body(name, length, j, rng, spread, color):
    rim, body, _, mass, neck = CASES[name]
    dd = float(np.clip(rng.normal() * spread, -.08, .08))
    end = neck[1] if neck else length
    look = f'class="case" rgba="{color}"'
    g = cylinder(rim + dd - .6, 0, .5, f'mass="{mass * .1}" {look}') + cylinder(rim + dd, .3, 1.2, f'mass="{mass * .25}" {look}')
    g += cylinder(body + dd, 1.2, end, f'mass="{mass * (.55 if neck else .65)}" {look}')
    if neck:
        g += cylinder(neck[0], end, length, f'mass="{mass * .10}" {look}')
    return f'<body pos="{100 + 4 * j} -100 0" gravcomp="1"><freejoint/>{g}</body>'


def wheel(k, w, p):
    """Height wheel k: funnel, tube and flap over a turning star of pockets. Returns its meshes, fixed and moving parts.

    A case stands on the fixed floor in a pocket. A fixed bar, spiralling outwards, pushes a tall case's top out over the
    floor's open edge; a short one passes under it and drops through a hole further round. Angles run from the tube.
    """
    r = w["rim"] / 2; rc = w["rc"]; tube, slot, n = r + .82, r + 1.17, w["pockets"]
    outer, wall, edge, back = rc + r + .5, rc + r + 1.4, rc + r - .5, rc - r - 1.6
    disc, gap = w["bar"] - 2, w["longest"] + .55; rad, pol = np.radians, lambda q, a: (q * np.cos(a), q * np.sin(a))
    flap = disc + 1.5; y0 = w["top"] - flap - 27; floor = y0 - gap; at = np.array([-rc, floor, w["z"]]); meshes, fixed, star = [], "", ""

    def prism(faces, turning=False):                          # faces: (height, convex outline) from the bottom up
        nonlocal fixed, star
        o = np.zeros(3) if turning else at; name = f"w{k}m{len(meshes)}"
        v = " ".join(f"{(x + o[0]) / 10:.5f} {(y + o[1]) / 10:.5f} {(z + o[2]) / 10:.5f}" for y, f in faces for x, z in f)
        meshes.append(f'<mesh name="{name}" vertex="{v}"/>'); g = f'<geom type="mesh" mesh="{name}" class="fine"/>'
        if turning: star += g
        else: fixed += g

    def side(a, s, q, cut=0):                                 # a pocket's wall; both lean 6 degrees, so cases tuck in
        o = s * slot + (q - back) * np.tan(rad(6)) - cut
        return q * np.cos(a) - o * np.sin(a), q * np.sin(a) + o * np.cos(a)
    q = max(back, slot / np.tan(np.pi / n) + .5); far = np.sqrt(outer ** 2 - slot ** 2)
    for i in range(n):
        a, b = 2 * np.pi * i / n, 2 * np.pi * (i + 1) / n
        land = lambda cut: [side(a, 1, q), side(a, 1, far), pol(outer, (a + b) / 2), side(b, -1, far, cut), side(b, -1, q, cut)]
        prism([(.3, land(0)), (disc - 2.5, land(0)), (disc, land(2.5))], True)      # chamfer: lifts a half-dropped case
        for f in ([(0, 0), side(a, 1, back), side(a, -1, back)], [(0, 0), side(a, 1, q), side(b, -1, q)]):
            prism([(.3, f), (disc, f)], True)
    ring = lambda q0, q1, a, b: [pol(q0, a), pol(q1, a), pol(q1, b), pol(q0, b)]
    spiral = lambda d: np.interp(d, [50, 125], [rc - r - 2.5, rc + r + 4])
    for d in range(0, 360, 6):
        a, b, m = rad(d), rad(d + 6), d + 3; is_open, hole = 50 <= m < 180, 215 <= m < 260
        if not hole: f = ring(8, edge if is_open else wall + 2, a, b); prism([(-4, f), (0, f)])
        if not hole and not is_open: f = ring(wall / np.cos(rad(3)), wall + 3, a, b); prism([(0, f), (disc + 1.5, f)])
        if is_open or 180 <= m < 215:
            f = [pol(5, a), pol(spiral(d), a), pol(spiral(d + 6), b), pol(5, b)]; prism([(w["bar"], f), (w["bar"] + 5, f)])

    Z = w["z"]
    for i in range(8):                                        # tube: the two walls on the way out stop above the flap
        a = np.pi / 8 + i * np.pi / 4; o = np.array([np.cos(a), 0, np.sin(a)]); lo = y0 + (flap if i < 4 else 0)
        fixed += box(np.array([0, (lo + w["top"]) / 2, Z]) + o * (tube + 1), (-np.sin(a), 0, np.cos(a)), Y, (tube * .55, (w["top"] - lo) / 2, 1))
    for s in (1, -1):
        fixed += box((s * (tube + .6), y0 + flap / 2, Z + tube / 2 + .5), X, Y, (.6, flap / 2, tube / 2 + .5))
        for along, reach in (X, 2.), ((0, 0, 1), w["catch"] if s > 0 else 0.):
            # chute: upright walls uphill and at the sides stop a case tumbling; the sloped one downhill starts lower,
            # because a .357 passes over the first wheel hanging by its rim
            low = along != X and s > 0; u = np.array(along, float) * s
            v = u * reach + np.array([0, (w["low"] if low else w["high"]) - w["top"], 0]); l = np.linalg.norm(v); o = np.cross(v, np.cross(u, v)) / l ** 2
            fixed += box(np.array([0, w["top"], Z]) + u * tube + v / 2 + o / np.linalg.norm(o), v, np.cross(u, Y), (l / 2, 20, 1))
    stiff = p["flap_n"] * 1e5 * flap / 10 / .5                # preloaded shut against a stop, clear of a standing case
    moving = (f'<body pos="{at[0] / 10} {at[1] / 10} {at[2] / 10}"><joint type="hinge" axis="0 -1 0" armature="1e7"/>'
              f'<inertial pos="0 0 0" mass="500" diaginertia="1e5 1e5 1e5"/>{star}</body>'
              f'<body pos="0 {(y0 + flap) / 10} {(Z + tube) / 10}"><joint type="hinge" axis="-1 0 0" range="1 85" limited="true" '
              f'stiffness="{stiff}" springref="-28.6" damping="{stiff * .004}" armature="2" solreflimit="{2.2 * p["dt"]} 1" solimplimit=".99 .9995 .002"/>'
              f'<geom type="box" class="fine" size=".45 {flap / 20 - .02} .05" pos="0 {-flap / 20} .05" mass=".5" rgba=".9 .5 .2 .8"/></body>')
    return "".join(meshes), fixed, moving, at


def build(p, order, lengths, rng, colors):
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

    # the frame that slopes with the rollers: V trough
    lw = p["slot"] / 2; yb = np.sqrt(R ** 2 - (C / 2 - lw) ** 2) + 1; tilt = rad(p["tilt"]); a = rad(p["v_angle"])
    sloped = "".join(box((s * (lw + 1), yb + 1, (Z - W) / 2), X, Y, (1, 1.6, (W + Z) / 2 + 2)) for s in (1, -1))
    zw, far, sh, e = ends[2], ends[3], p["shelf"], ends[2] + p["slot_end"]
    along = lambda x, y, za, zb, hx, hy: box((x, y, (za + zb) / 2), X, Y, (hx, hy, (zb - za) / 2))
    sloped += along(1, sh - 1, e, far, 8, 1) + along(-8, sh + p["lip"] / 2 - 1, e, far, 1, 1 + p["lip"] / 2)     # shelf, lip
    sloped += along(0, sh - 1, zw - .5, zw + 4, 9, 1) + along(0, (sh - 11) / 2, zw - 2, zw - .5, 9, -(sh + 11) / 2)   # near ledge and wall
    sloped += along(0, -15, far, far + 2, 40, 22)                                                                 # end wall
    sloped += along(-9, sh - 20, zw - 2, far, .8, 20) + along(9.5, sh - 14, zw - 2, far, 1, 14)                    # slot's sides
    sloped += along(9.5, sh + 7, zw + 9, e + 3, 1, 7)
    sloped += box((-9.8 - 20, sh - .5 - 14, (zw + far) / 2), (.82, .574, 0), (-.574, .82, 0), (24, 1, (far - zw) / 2))
    fingers = "".join(along(8.5 + 14, sh + 8, za, zb, 14, 7) for za, zb in ((zw + 1, zw + 7), (e + 4, far - 2)))
    if p["roof"]:
        z0, z1 = zw - p["roof_back"], zw + p["roof_len"]
        sloped += box((0, p["roof"] + 1.5, (z0 + z1) / 2), X, Y, (4, 1.5, (z1 - z0) / 2))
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

    cases = "".join(case_body(c, l, j, rng, p["spread"], colors[c]) for j, (c, l) in enumerate(zip(order, lengths)))
    meshes, fixed, moving, wheels = zip(*(wheel(k, w, p) for k, w in enumerate(p["wheels"])))
    turning = lambda x, inner: (f'<body pos="{x / 10:.4f} 0 0"><joint type="hinge" axis="0 0 1" armature="1e7"/>'
                                f'<inertial pos="0 0 0" mass="1000" diaginertia="1e5 1e5 1e5"/>{inner}</body>')
    push = p["push"] * 1e5
    return mujoco.MjModel.from_xml_string(f'''<mujoco>
<option timestep="{p['dt']}" gravity="0 -981 0" integrator="implicitfast" iterations="30" cone="elliptic"/><size memory="900M"/>
<visual><global offwidth="1280" offheight="720"/><quality shadowsize="0"/></visual>
<asset><texture type="skybox" builtin="gradient" rgb1=".17 .19 .22" rgb2=".07 .08 .09" width="64" height="64"/>{"".join(meshes)}</asset>
<default><geom friction="{p['mu']} .001 .001" solref="{2.2 * p['dt']} 1" solimp=".98 .999 .005" contype="2" conaffinity="1" rgba=".5 .56 .62 .22"/>
<default class="case"><geom contype="1" conaffinity="3"/></default>
<default class="fine"><geom solimp=".99 .9995 .002"/></default></default>
<worldbody><light pos="-30 60 20" dir=".4 -1 -.2"/><light pos="10 40 60" dir="0 -.4 -1"/>
<camera name="wheel" pos="-16 -6 1" xyaxes="-.527 0 .85 .314 .929 .195" fovy="38"/>
<camera name="film" pos="-37 35 41" xyaxes=".74 0 .67 .42 .78 -.464" fovy="42"/>
<body quat="{np.cos(tilt / 2):.6f} {np.sin(tilt / 2):.6f} 0 0">{sloped}{turning(-C / 2, rollers[0])}{turning(C / 2, rollers[1])}
<body gravcomp="1"><joint name="fingers" type="slide" axis="-1 0 0" armature="20"/><inertial pos="0 0 0" mass="30" diaginertia="99 99 99"/>{fingers}</body></body>
<body gravcomp="1"><joint name="step" type="slide" axis="0 1 0" armature="100"/><inertial pos="0 0 0" mass="150" diaginertia="700 700 700"/>{step}</body>
{level}{"".join(fixed)}{cases}{"".join(moving)}</worldbody>
<actuator><position joint="step" kp="4e6" kv="6e4" forcerange="-{push:.0f} {push:.0f}"/>
<position joint="fingers" kp="1e6" kv="1.5e4" forcerange="-5e5 5e5"/></actuator></mujoco>'''), (hx, hy, he, fl), wheels


def run(seed, each=5, film=None, view="film", watch=None, **changes):
    """Pour `each` cases of every caliber and return where they went.

    watch(d, i): called 25 times a second (i None), and for case i as it is counted, before it is taken away.
    """
    p = {**PARAMS, **changes}
    known = json.loads((Path(__file__).resolve().parents[3] / "calibers.json").read_text())["calibers"]
    colors = {c["id"]: " ".join(f"{int(c['color'][i:i + 2], 16) / 255:.3f}" for i in (1, 3, 5)) + " 1" for c in known}
    rng = np.random.default_rng(seed)
    kinds = p["only"] or list(CASES); order = [c for c in kinds for _ in range(each * len(CASES) // len(kinds))]; rng.shuffle(order); n = len(order)
    lengths = [CASES[c][2] - rng.uniform(0, SHORTER.get(c, .3)) for c in order]
    m, (hx, hy, he, fl), wheels = build(p, order, lengths, rng, colors); d = mujoco.MjData(m)
    ends, W = np.cumsum(p["sections"]), p["width"]; w = p["rpm"] * 2 * np.pi / 60
    # a case counts for a bin once it is 10 mm short of the next one: it falls while still moving on
    dividers = ends - np.array([10, 10, 2, 0]); t = np.radians(p["tilt"])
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
        d.ctrl[1] = p["stroke"] / 10 * max(0, -np.cos(4 * np.pi * d.time / p["period"]))
        d.qvel[0], d.qvel[1] = w, -w
        for k in range(len(wheels)): d.qvel[FREE + 6 * n + 2 * k] = p["wheel_rpm"] * 2 * np.pi / 60
        mujoco.mj_step(m, d); steps += 1
        if steps % every == 0:
            q = d.qpos[FREE:FREE + 7 * n].reshape(n, 7)
            for i in range(poured):
                if got[i] is not None: continue
                head, axis = q[i, :3] * 10, d.xmat[i + ROLL].reshape(3, 3)[:, 2]; g = head + axis * lengths[i] / 2
                c = to_sloped @ g; top = c[1] + abs((to_sloped @ axis)[1]) * lengths[i] / 2; b = None
                for w_, at in zip(p["wheels"], wheels):      # out below a height wheel?
                    r, a = np.hypot(g[0] - at[0], g[2] - at[2]), np.degrees(np.arctan2(g[2] - at[2], g[0] - at[0])) % 360
                    if at[1] - 80 < g[1] < at[1] - 20 and r < 85: b = FLUNG if not 30 < a < 285 else w_["bins"][1 if a < 200 else 0]
                if b is None and abs(c[0]) < 13 and top < -3 and c[1] > -45:
                    b = {0: 0, 2: 3}.get(int(np.searchsorted(dividers, c[2])))
                if c[2] > ends[2] - 4 and c[1] < -45: b = 4 if c[0] > -9.5 else 5
                if b is None and (c[1] < -260 or not -160 < c[0] < 260 or c[2] > ends[-1] + 70): b = FLUNG
                if b is not None:
                    got[i] = b
                    last = d.time
                    if watch: watch(d, i)
                    if not film:                             # out of the way; a film lets it fall
                        q[i, :3] = [100 + 4 * i, -100, 0]; m.body_gravcomp[i + ROLL] = 1; d.qvel[FREE + 6 * i:FREE + 6 + 6 * i] = 0
        if (film or watch) and d.time > frames / 25:
            frames += 1
            if watch: watch(d, None)
            if film: renderer.update_scene(d, view); writer.stdin.write(renderer.render().tobytes())
    if film: writer.stdin.close(); writer.wait()
    return dict(seed=seed, cases=n, order=order, lengths=lengths, bins=got, right=sum(g == BIN[c] for g, c in zip(got, order)),
                wrong=[[c, g] for g, c in zip(got, order) if g is not None and g != BIN[c]],
                stuck=[(c, *(d.qpos[FREE + 7 * i:FREE + 7 * i + 3] * 10).round().astype(int).tolist()) for i, (g, c) in enumerate(zip(got, order)) if g is None], seconds=round(last - p["start"], 1))


def one(job):
    return run(**job)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--seeds", default="100-107", help="a pour (100) or a range (100-107)")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--film", help="write an mp4 of the first pour")
    ap.add_argument("--view", default="film", choices=["film", "wheel"], help="what the film shows")
    ap.add_argument("--set", default="{}", help='changed parameters as JSON, e.g. \'{"mu": 0.2}\'')
    o = ap.parse_args(); a, _, b = o.seeds.partition("-"); seeds = range(int(a), int(b or a) + 1)
    if o.film:
        print(run(seeds[0], film=o.film, view=o.view, **json.loads(o.set))); raise SystemExit
    with ProcessPoolExecutor(o.jobs) as pool:
        done = []
        for r in pool.map(one, [dict(seed=s, **json.loads(o.set)) for s in seeds]):
            done.append(r); print(f"pour {r['seed']}: {r['right']}/{r['cases']} right, {r['seconds']} s, "
                                  f"wrong {[(c, BINS[g] if g >= 0 else 'flung out') for c, g in r['wrong']]}, stuck {r['stuck']}", flush=True)
    n = sum(r["cases"] for r in done)
    print(f"{sum(r['right'] for r in done)} of {n} right, {sum(len(r['wrong']) for r in done)} wrong, {sum(len(r['stuck']) for r in done)} stuck")

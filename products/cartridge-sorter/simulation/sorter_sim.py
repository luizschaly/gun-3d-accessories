"""Physics test of the cartridge sorter: empty cases are poured into the cup, it turns, and each case is followed into its box.

    pip install mujoco numpy
    python3 sorter_sim.py --seeds 100-131             # the test: 32 pours of 14 cases, four at a time, about 15 minutes
    python3 sorter_sim.py --seeds 100 --film out.mp4  # needs ffmpeg and OSMesa or EGL

The cases fall on the machine's own parts: generator/sorter.py makes the convex pieces that both this test and the printed
parts are built from. Its axes, in millimetres; MuJoCo gets cm, grams and seconds.

The hand at the crank feels a jam: over 5 N m on the cup or the wheel (22 N on the knob) it turns back half a turn of the crank,
then goes on. When it stops again at once, and a case sticks at the bar over the cup, the hand takes that one out and drops it on the
pile. What wedges further down stays there: the test ends, and counts it. A motor is weaker: --set '{"give": 4}' (0.8 N m on its shaft).

It is a feasibility test, not proof. Cases are solid cylinders, so they can't nest in each other as real ones can; walls are
rigid and smooth; brass on plastic is taken as friction 0.3, and a case that hits something as hardly bouncing. Friction uses MuJoCo's
elliptic cone: the default pyramid grips more along the axes and flatters a design. Contacts are hard and the time step short: with
softer ones a short 9mm slips under the 9mm blade.
"""
import argparse
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import mujoco
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "generator"), str(HERE.parents[2] / "tools")]
import ammo                                                  # noqa: E402
import sorter as D                                           # noqa: E402  the design

# The cases, from calibers.json: rim ⌀, body ⌀, longest length, mass (g, estimated), neck (⌀, start). Not in the table's order: a seed
# shuffles this list, so another order would be another pour
ORDER = "22-lr", "9mm-luger", "38-tpc", "357-mag", "38-spl", "45-acp", "308-win"
TABLE = ammo.load()
assert sorted(ORDER) == sorted(TABLE), "ORDER and calibers.json don't have the same calibers"
CASES = {i: (c["cartridge"]["rim_diameter"], c["cartridge"]["case_base_diameter"], c["case_length"], c["case_g"],
             (c["neck_diameter"], c["shoulder_length"]) if "shoulder_length" in c else None) for i, c in ((i, TABLE[i]) for i in ORDER)}
SHORTER = {i: TABLE[i]["fired_shorter"] for i in ORDER}      # how much shorter a fired case can be
AGAIN, LOST = "again", "lost"                  # boxes: to be poured in once more; none
BOXES = [AGAIN if b == "catch" else b for b in D.BOXES]      # those round the wheel, in the order the cases pass them

PARAMS = dict(
    rpm=15,                                                  # of the cup; the wheel's is D.TURNS as much
    pour=.05, start=0.,                                      # seconds between poured cases; the crank starts then
    give=5., back=1.,                                        # the hand: what it pushes the cup or the wheel with at most, N m (22 N on the
    #                                                          knob), and how long it turns back then: a good turn of the crank
    phase=D.PHASE, only=None,                                # the wheel's lead; pour only these calibers
    # contact: friction, time step, how fast an overlap is pushed out (s), damping (1: no bounce), the spread of the case diameters
    mu=.3, dt=.0007, ref=.0015, damp=1., spread=.03,
    limit=(80, 2.5),                                         # the pour ends after so many seconds, and so many more for every case
    leaf=2000.)                                              # the plastic of the chute's door: its modulus, N/mm2 (PETG; PLA is stiffer)
POUR_Z = D.CUP_H - 20                                        # where the cases are let go, over the deck


def cylinder(d, z0, z1, extra=""):
    return f'<geom type="cylinder" size="{d / 20:.5f} {(z1 - z0) / 20:.5f}" pos="0 0 {(z0 + z1) / 20:.5f}" {extra}/>'


def case_body(name, length, j, rng, spread, color):
    """A case standing at its body's origin, parked out of the way without weight."""
    rim, body, _, mass, neck = CASES[name]
    dd = float(np.clip(rng.normal() * spread, -.08, .08))
    end = neck[1] if neck else length
    look = f'class="case" rgba="{color}"'
    g = cylinder(rim + dd - .6, 0, .5, f'mass="{mass * .1}" {look}') + cylinder(rim + dd, .3, 1.2, f'mass="{mass * .25}" {look}')
    g += cylinder(body + dd, 1.2, end, f'mass="{mass * (.55 if neck else .65)}" {look}')
    if neck:
        g += cylinder(neck[0], end, length, f'mass="{mass * .10}" {look}')
    return f'<body name="case{j}" pos="{100 + 4 * j} -100 0" gravcomp="1"><freejoint/>{g}</body>'


def camera(name, eye, at, fov):
    eye, at = np.array(eye, float), np.array(at, float); z = (eye - at) / np.linalg.norm(eye - at)
    x = np.cross((0, 0, 1), z); x /= np.linalg.norm(x); f = lambda a, s=1: " ".join(f"{v / s:.4f}" for v in a)
    return f'<camera name="{name}" pos="{f(eye, 10)}" xyaxes="{f([*x, *np.cross(z, x)])}" fovy="{fov}"/>'


VIEWS = dict(film=((250, -430, 330), (0, -5, 45), 38), back=((90, 420, 210), (0, 5, 60), 34), side=((430, 60, 130), (10, 0, 60), 34),
             front=((-60, -420, 40), (0, 0, 0), 30), top=((0, -90, 620), (0, -10, 0), 24), wheel=((150, 330, 160), (10, 40, 50), 26))


def source(p, order, lengths, rng, colors):
    """The model, as MuJoCo's XML: the machine, and the cases beside it, without weight."""
    meshes, looks = [], {"cup": ".95 .62 .2 .5", "wheel": ".95 .62 .2 1", "deck": ".5 .6 .7 .35", "chute": ".5 .7 .85 .3", "shell": ".5 .7 .85 .3",
                         "blades": ".9 .35 .3 1", "posts": ".45 .5 .55 1", "boxes": ".4 .45 .5 .4"}

    def shape(points, look):
        meshes.append(f'<mesh name="m{len(meshes)}" vertex="{" ".join(f"{c / 10:.5f}" for q in points for c in q)}"/>')
        return f'<geom type="mesh" mesh="m{len(meshes) - 1}" class="{look.split()[0]}" rgba="{looks[look]}"/>'

    def turning(name, inner, place=""):
        return (f'<body name="{name}" {place}><joint name="{name}" type="hinge" axis="0 0 1" armature="1e7"/>'
                f'<inertial pos="0 0 0" mass="1000" diaginertia="1e5 1e5 1e5"/>{inner}</body>')
    fixed = "".join(shape(q, part) for part, pieces in D.fixed_pieces().items() for q in pieces)
    cup = turning("cup", "".join(shape(q, "cup") for q in D.cup_pieces(8)),
                  f'pos="{" ".join(str(c / 10) for c in D.MIDDLE)}" euler="{D.TILT} 0 0"')
    look = f'class="wheel" rgba="{looks["wheel"]}"'
    wheel = turning("wheel", "".join("".join(shape(q, "wheel") for q in walls) + "".join(cylinder(2 * r, z0, z1, look) for r, z0, z1 in rounds)
                                     for walls, rounds in D.wheel_pieces()))
    # the door, a thin leaf: hinged where it bends, with its spring (N mm -> dyn cm) and the weight of 0.8 mm of plastic. Its snap is
    # damped (critically): undamped it moves 1.4 mm in a time step, and could jump through a case that stands in its way
    stiff = D.door_spring(p["leaf"]) * 1e4
    hinge, on = D.door_hinge(); at = lambda v: " ".join(f"{c:.5f}" for c in v)       # noqa: E731
    door = (f'<body name="door" pos="{at(hinge / 10)}"><joint name="door" type="hinge" axis="{at((on[1], -on[0], 0))}" limited="true" range="0 80" '
            f'stiffness="{stiff:.0f}" damping="{2 * (stiff * 12) ** .5:.0f}" armature="8"/><inertial pos="{at((.1 * on[0], .1 * on[1], -2))}" mass=".8" diaginertia="2 2 1"/>'
            + "".join(shape(q - hinge, "chute") for q in D.chute_pieces()["door"]) + "</body>")
    cases = "".join(case_body(c, l, j, rng, p["spread"], colors[c]) for j, (c, l) in enumerate(zip(order, lengths)))
    bounce = "".join(f'<default class="{c}"><geom solref="{p["ref"]} {z}"/></default>' for c, z in
                     dict(cup=2 - p["damp"], deck=2 - p["damp"], chute=2 - p["damp"], wheel=p["damp"], shell=p["damp"], blades=p["damp"],
                          posts=p["damp"], boxes=1).items())      # the cup pushes and pinches the cases: never bouncing
    return f'''<mujoco>
<option timestep="{p['dt']}" gravity="0 0 -981" integrator="implicitfast" solver="CG" iterations="100" cone="elliptic"/><size memory="900M"/>
<visual><global offwidth="1280" offheight="960"/><quality shadowsize="0"/></visual>
<asset><texture type="skybox" builtin="gradient" rgb1=".17 .19 .22" rgb2=".07 .08 .09" width="64" height="64"/>{"".join(meshes)}</asset>
<default><geom friction="{p['mu']} .001 .001" solref="{p['ref']} 1" solimp=".95 .99 .005" contype="2" conaffinity="1"/>
<default class="case"><geom contype="1" conaffinity="3"/></default>{bounce}</default>
<worldbody><light pos="-30 -60 60" dir=".4 1 -1"/><light pos="10 40 60" dir="0 -.4 -1"/>{"".join(camera(k, *v) for k, v in VIEWS.items())}
<geom type="plane" size="0 0 1" pos="0 0 {D.BASE_Z / 10 - .01}" rgba=".16 .17 .18 1"/>{fixed}{cases}{cup}{wheel}{door}</worldbody></mujoco>'''


def box_of(g):
    """The box a case at rest at g is in, or None while it is still on its way."""
    x, y, z = g; b = (np.degrees(np.arctan2(x, y)) - D.POSTS[0]) % 360 + D.POSTS[0]
    if z < D.BOX_TOP - 4: k = int(np.searchsorted(D.POSTS, b)) - 1; return BOXES[k] if np.hypot(x, y) < D.box_out(k) + 12 else LOST      # its corners are further out
    return LOST if np.hypot(x, y) > 330 else None


def at_bar(m, d, first):
    """The case that touches the bar: that high over the deck there is nothing else that stands still."""
    for k in range(d.ncon):
        a, b = sorted(m.geom_bodyid[d.contact.geom[k]])
        if a == 0 and b >= first and 12.5 < (d.contact.pos[k] * 10 - D.MIDDLE) @ D.UP < 20: return int(b - first)


def right(case, box):
    return box == case


def run(seed, each=2, film=None, view="film", watch=None, keep=True, **changes):
    """Pour `each` cases of every caliber and return where they went.

    watch(m, d, i): called 25 times a second (i None), and for case i as it is counted. keep: the counted cases stay in their boxes
    (without, a pour is a little quicker, and goes another way: which case errs in it is chance, only the score of many counts).
    """
    p = {**PARAMS, **changes}
    colors = {c["id"]: " ".join(f"{int(c['color'][i:i + 2], 16) / 255:.3f}" for i in (1, 3, 5)) + " 1" for c in TABLE.values()}
    rng = np.random.default_rng(seed)
    kinds = p["only"] or list(CASES); order = [c for c in kinds for _ in range(each * len(CASES) // len(kinds))]; rng.shuffle(order); n = len(order)
    lengths = [CASES[c][2] - rng.uniform(0, SHORTER[c]) for c in order]
    m = mujoco.MjModel.from_xml_string(source(p, order, lengths, rng, colors)); d = mujoco.MjData(m); w = p["rpm"] * 2 * np.pi / 60
    q0, v0, b0 = m.jnt_qposadr[m.body("case0").jntadr[0]], m.jnt_dofadr[m.body("case0").jntadr[0]], m.body("case0").id
    cup, wheel = (m.jnt_dofadr[m.joint(j).id] for j in ("cup", "wheel")); d.qpos[m.jnt_qposadr[m.joint("wheel").id]] = -np.radians(p["phase"])
    got, inside, queue, due, helped = [None] * n, [None] * n, list(range(n)), 0., 0; steps = frames = 0; every = max(1, round(.01 / p["dt"])); last = 0.
    torque, feel, way, rest, backs, jam = [], np.zeros(2), 1, 0., 0, -9.
    writer = renderer = None
    if film:
        renderer = mujoco.Renderer(m, 960, 1280)
        writer = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1280x960",
                                   "-r", "25", "-i", "-", "-pix_fmt", "yuv420p", "-crf", "25", film], stdin=subprocess.PIPE)
    while None in got and d.time < p["limit"][0] + p["limit"][1] * n:
        if queue and d.time > due:       # into the low side of the cup, turned any way, where nothing else is
            i = queue[0]; q, v = q0 + 7 * i, v0 + 6 * i
            a = rng.uniform(0, 2 * np.pi); axis = rng.normal(size=3); axis /= np.linalg.norm(axis); parked = d.qpos[q:q + 7].copy()
            d.qpos[q:q + 3] = D.world((rng.uniform(-20, 20), rng.uniform(-30, 0), POUR_Z + 10 * (i % 4))) / 10
            d.qpos[q + 3:q + 7] = [np.cos(a / 2), *(np.sin(a / 2) * axis)]; mujoco.mj_fwdPosition(m, d)
            if d.ncon and (m.geom_bodyid[d.contact.geom[:d.ncon]] == b0 + i).any(): d.qpos[q:q + 7] = parked
            else: d.qvel[v:v + 6] = 0; m.body_gravcomp[b0 + i] = 0; queue.pop(0); due += p["pour"]
        if d.time > rest: way = 1
        turn = w * way if d.time > p["start"] else 0
        d.qvel[cup], d.qvel[wheel] = turn, -turn * D.TURNS
        mujoco.mj_step(m, d); steps += 1
        feel += (d.qfrc_constraint[[cup, wheel]] * 1e-7 - feel) * p["dt"] / .1               # N m, over a tenth of a second
        if abs(feel).max() > p["give"]:
            stuck = at_bar(m, d, b0) if d.time < jam + 2.5 * p["back"] else None
            if stuck is not None: queue.append(stuck); helped += 1; due = max(due, d.time)
            way, rest, backs, jam = -way, d.time + p["back"], backs + 1, d.time; feel[:] = 0
        if steps % every == 0:
            torque.append(abs(feel))
            q = d.qpos[q0:q0 + 7 * n].reshape(n, 7)
            for i in range(n):
                if got[i] is not None or m.body_gravcomp[b0 + i]: continue
                b = box_of(q[i, :3] * 10 + d.xmat[b0 + i].reshape(3, 3)[:, 2] * lengths[i] / 2)
                if b is None: inside[i] = None; continue
                inside[i] = inside[i] or d.time              # counted once it has been in there for half a second
                if d.time - inside[i] < .5: continue
                got[i] = b; last = inside[i]
                if watch: watch(m, d, i)
                if not keep:
                    q[i, :3] = [100 + 4 * i, -100, 0]; m.body_gravcomp[b0 + i] = 1; d.qvel[v0 + 6 * i:v0 + 6 + 6 * i] = 0
        if (film or watch) and d.time > frames / 25:
            frames += 1
            if watch: watch(m, d, None)
            if film: renderer.update_scene(d, view); writer.stdin.write(renderer.render().tobytes())
    if film: writer.stdin.close(); writer.wait()
    left = [(c, *(d.qpos[q0 + 7 * i:q0 + 7 * i + 3] * 10).round().astype(int).tolist()) for i, (g, c) in enumerate(zip(got, order)) if g is None]
    return dict(seed=seed, cases=n, order=order, lengths=lengths, boxes=got, right=sum(right(c, g) for c, g in zip(order, got)),
                again=[c for c, g in zip(order, got) if g == AGAIN], wrong=[[c, g] for c, g in zip(order, got) if g not in (None, AGAIN) and not right(c, g)],
                stuck=left, backs=backs, helped=helped, seconds=round(last, 1), torque=[round(float(f(t)), 3) for t in zip(*torque) for f in (np.mean, np.max)])


def one(job):
    return run(**job)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--seeds", default="100-131", help="a pour (100) or a range (100-107)")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--film", help="write an mp4 of the first pour")
    ap.add_argument("--view", default="film", choices=list(VIEWS), help="what the film shows")
    ap.add_argument("--set", default="{}", help='changed parameters as JSON, e.g. \'{"mu": 0.2}\'')
    o = ap.parse_args(); a, _, b = o.seeds.partition("-"); seeds = range(int(a), int(b or a) + 1)
    if o.film:
        print(run(seeds[0], film=o.film, view=o.view, **json.loads(o.set))); raise SystemExit
    with ProcessPoolExecutor(o.jobs) as pool:
        done = []
        for r in pool.map(one, [dict(seed=s, **json.loads(o.set)) for s in seeds]):
            done.append(r); print(f"pour {r['seed']}: {r['right']}/{r['cases']} right in {r['seconds']} s, once more {r['again']}, wrong {r['wrong']}, "
                                  f"stuck {r['stuck']}, turned back {r['backs']} times, {r['helped']} taken out by hand", flush=True)
    n = sum(r["cases"] for r in done); count = lambda k: sum(len(r[k]) for r in done)        # noqa: E731
    print(f"{sum(r['right'] for r in done)} of {n} right, {count('again')} to be poured in once more, {count('wrong')} wrong, {count('stuck')} stuck; "
          f"the crank was turned back {sum(r['backs'] for r in done)} times, and {sum(r['helped'] for r in done)} cases taken out at the bar by hand")

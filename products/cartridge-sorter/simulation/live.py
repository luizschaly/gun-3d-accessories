"""The machine for the viewer's Playground: ../live.json, which generator/build.py writes. viewer/machine.js runs it, live, with MuJoCo.

It is the test's model (sorter_sim.py) with a longer time step, 2 ms, and softer contacts to go with it, or a phone could not
keep up; so the test's score stays the one to trust. EACH cases of every caliber wait beside the machine, asleep, which costs
nothing: MuJoCo works out only what moves. Lengths are in millimetres, in the machine's axes, but the model's own, which are in cm.
"""
import json

import mujoco
import numpy as np

import sorter_sim as S

EACH, STEP = 9, .002                                         # cases of each caliber; the time step, s
PLAY = dict(dt=STEP, ref=2 * STEP)


def model():
    """The model's XML and its cases, [caliber, length]."""
    rng = np.random.default_rng(1); D = S.D; r2 = lambda v: round(float(v), 2)      # noqa: E731
    order = [c for c in S.CASES for _ in range(EACH)]
    lengths = [r2(S.CASES[c][2] - rng.uniform(0, S.SHORTER.get(c, .3))) for c in order]
    xml = S.source({**S.PARAMS, **PLAY}, order, lengths, rng, dict.fromkeys(S.CASES, "1 1 1 1"))
    xml = xml.replace('cone="elliptic"/>', 'cone="elliptic" sleep_tolerance=".1"><flag sleep="enable"/></option>').replace('gravcomp="1"', 'gravcomp="1" sleep="init"').replace('memory="900M"', 'memory="48M"')
    return xml, [list(c) for c in zip(order, lengths)]


def machine():
    xml, cases = model(); D = S.D; m = mujoco.MjModel.from_xml_string(xml); r2 = lambda v: round(float(v), 2)      # noqa: E731
    joint = lambda n: [int(m.jnt_qposadr[m.joint(n).id]), int(m.jnt_dofadr[m.joint(n).id])]                        # noqa: E731
    at = lambda *p: [r2(v) for v in D.world(p)]                                                                    # noqa: E731
    first = m.body("case0").id; p = S.PARAMS
    return dict(about="Written by generator/build.py: don't edit by hand.", step=STEP, rpm=p["rpm"], wheel=-D.TURNS, phase=r2(D.PHASE), give=p["give"], back=p["back"],
                joints=dict(cup=joint("cup"), wheel=joint("wheel"), door=joint("door")), body=first, table=-D.BASE_Z,
                case=[int(m.jnt_qposadr[m.body_jntadr[first]]), int(m.jnt_dofadr[m.body_jntadr[first]])],
                pour=[at(0, -15, S.POUR_Z), [r2(v) for v in D.world((20, 0, 0)) - D.world((0, 0, 0))], [r2(v) for v in D.world((0, 15, 0)) - D.world((0, 0, 0))]],
                deck=[[r2(v) for v in D.MIDDLE], [round(float(v), 4) for v in D.UP]], posts=[r2(b) for b in D.POSTS], top=D.BOX_TOP - 4, boxes=S.BOXES, out=[r2(D.box_out(k) + 12) for k in range(len(S.BOXES))], cases=cases, xml=xml)


if __name__ == "__main__":
    import sys
    from pathlib import Path
    text = json.dumps(machine(), separators=(",", ":")); Path(sys.argv[1]).write_text(text); print(f"{len(text) / 1000:.0f} kB")

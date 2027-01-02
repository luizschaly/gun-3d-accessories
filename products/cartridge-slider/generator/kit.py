"""The kit: what the viewer's Custom size makes a slider of any size from. custom.py puts it in the product's kit.gz and, in custom.json, what there is to know of each piece; tools/kit_test.py holds it against this generator.

It is the slider's parts from this generator as the ready-made ones are, but before those of their holes are cut that lie at other places in another size: these come as pieces of their own, to cut with. So every piece has places where its
section stays the same for a while, and there it can be made longer or shorter: what is beyond such a plane moves on, or back. What has no such place isn't in the kit and is made anew: a tray behind its front end, its deck and
pad, the knob front's vents, the pull front and its card, and letters.

A plane is (where, {by what: times}). By what, each in mm and nothing in today's frame:
  dw, dd        so much wider and deeper than today's
  dh            so much higher than the frame that it is made from: today's for one of today's height or more, else that cut to one level, 45 high
  top           so much higher than today's, whatever it is made from
  runner, tray, first    so much further a runner goes in its frame, a tray on its runner, and that at the first stop (module.py, travels)
Where a piece gets shorter, what lies behind the plane goes: in every size that the limits allow, its section is the same as far as that. even() makes sure.
"""
import gzip

import numpy as np

import drawer as D
import frame as B
import front as F
import joints as J
import module as M
import rail as R
from module import XC, along_x
from geometry import Manifold, add, poly                         # after module, which says where it is
from strips import by_first_use, in_strips

STEP = 0.0005        # mm: a corner's place is a whole number of these from about the piece's middle. Four times as much, so that 16 bits would do, puts a frame's round edges 3 mm3 off, and packs no smaller
MIDDLE = [(XC - 11.0, {"dw": 1})]                            # what is the same on both sides, all along the middle
SIDES = [(11.3, {"dw": 0.5}), (2 * XC - 22.3, {"dw": 0.5})]  # what stays where it is in the middle too
TO_MIDDLE, TO_BACK, TO_TOP = {"x": {"dw": 0.5}}, {"y": {"dd": 1}}, {"z": {"top": 1}}


def slope():
    """What is over the sides of a tall tray's front end, which come down from its front: to cut from tray_front() made without. Both go up with the upper hooks."""
    y, top, end = F.FRONT_Y + F.FRONT_T, F.front_top("tall"), F.END + 1
    return along_x(poly([(y, top), (end, top - F.SLOPE["tall"] * (end - y)), (end, top + 90), (y, top + 90)]), -1, M.TRAY_W + 1)


def pieces():
    """{name: (the piece, {axis: what it moves by}, {axis: planes})}, of this process's size; move and planes are those of today's frame, or for the two "-low" pieces of the low one. What is a whole part has its file's name. A piece
    stands where it does in the lowest drawer, shut and locked; a left one has to be mirrored about the middle for the right."""
    low, back = "-low" * (M.LEVELS == 1), {"y": {"dd": 1, "runner": -1}}
    half = [(34.0, {"dh": 0.5}), (79.0, {"dh": 0.5})]        # the upper level goes up by half of it
    out = {f"frame{low}": (B.frame(False), {}, {"x": MIDDLE, "y": [(68.0, {"dd": 1})], "z": [(33.8, {"dh": 1})] if low else half}),
           f"lines{low}": (B.lines(), {"z": {"dh": 0.5}}, {"x": MIDDLE, "y": [(68.0, {"dd": 1})]}),
           "grooves": (R.grooves(0), back, {"x": MIDDLE, "y": [(100.0, {"runner": 1})]}),
           "runner": (R.runner(), {}, {"y": [(17.2, {"dd": 1, "tray": -1}), (100.0, {"tray": 1})]}),
           "runner-stop": (R.runner_stop(), TO_BACK, {}),
           "runner-spring": (R.spring(), back, {}),
           "clip": (J.clip(), {}, {}),
           "base": (B.base(False), {}, {"x": MIDDLE, "y": [(50.0, {"dd": 1})]}),
           "foot-rooms": (add(B.foot_rooms()).translate((0, 0, B.Z0 - B.BASE_T)), {}, {"x": MIDDLE}),
           "cover-plain": (B.cover("plain", False), TO_TOP, {"x": MIDDLE, "y": [(50.0, {"dd": 1})]}),
           "tie-rooms": (add(B.tie_rooms()), TO_MIDDLE | TO_BACK | TO_TOP, {}),
           "tie": (B.tie(), TO_MIDDLE | TO_BACK | TO_TOP, {}),
           "pin": (B.pin(), TO_MIDDLE | TO_BACK | TO_TOP, {}),
           "rail": (R.rail("left"), {}, {"y": [(40.0, {"dd": 1, "tray": -1, "first": 1}), (122.0, {"tray": 1, "first": -1})]}),
           "rail-room": (R.rail_room("left"), {}, {"y": [(40.0, {"dd": 1, "tray": -1, "first": 1}), (122.0, {"tray": 1, "first": -1})]})}
    if not low and "small" in M.HAS:
        out |= {"divider": (B.divider(), {}, {"x": MIDDLE, "y": [(70.0, {"dd": 1})]}), "divider-cords": (B.end_cords(), {}, {"x": MIDDLE})}
    for bay in M.HAS:
        tall = bay == "tall"
        def up(at, times=0.5): return {"z": [(at, {"dh": times})]} if tall else {}       # noqa: E704  (what goes up with the upper level)
        out |= {f"tray-front-{bay}": (F.tray_front(bay, sloped=not tall), {}, {"x": SIDES, **up(33.35)}),
                **({"tray-slope": (slope(), {"z": {"dh": 0.5}}, {"x": MIDDLE})} if tall else {}),
                f"tray-corner-{bay}": (F.corner(bay), {}, up(33.35)),
                f"front-knob-{bay}": (F.knob_blank(bay), {}, {"x": SIDES, "z": [(60.0 if tall else 33.17, {"dh": 1})]}),
                f"tunnels-{bay}": (F.tunnels(bay), {}, {"x": [(14.0, {"dw": 0.5})], **up(30.0)}),
                f"pockets-{bay}": (F.pockets(bay), {}, {"x": SIDES, **up(35.0)}),
                f"card-place-{bay}": (F.card_place(bay), {}, {}),
                f"bolt-{bay}-left": (F.bolt(bay), {}, {"x": [(11.0, {"dw": 0.5})], **up(30.0)}),
                f"knob-{bay}": (F.knob_locked(bay), TO_MIDDLE, {}),
                f"knob-bar-{bay}": (F.bar_locked(bay), TO_MIDDLE, {}),
                f"knob-roof-{bay}": (F.roof(bay), TO_MIDDLE, {}),
                f"knob-cam-{bay}": (F.cam(bay), TO_MIDDLE, {}),
                f"cord-{bay}": (F.cord(bay, True), {}, {"x": SIDES, "z": [(60.0 if tall else 33.17, {"dh": 1})]}),      # what is bought and only shown: as they lie squeezed
                f"knob-cord-{bay}": (F.knob_ring(bay, True), TO_MIDDLE, {}),
                f"card-knob-{bay}": (F.card_blank(bay, "knob"), {}, {}),
                f"silica-cassette-{bay}": (D.cassette(bay, slotted=False), {}, {"x": MIDDLE, "z": [(8.0, {"dh": 1})]}),
                f"silica-cassette-lid-{bay}": (D.cassette_lid(bay), {"z": {"dh": 1}}, {"x": MIDDLE})}
    return out


def most_taken(wide, deep, high):
    """{by what: the least it can be}, for the least width, the depths from and to, and the least height that a custom frame may have."""
    runner, tray, first = (min(v) for v in zip(*(M.travels(d - M.TODAY[1]) for d in deep)))
    return {"dw": wide - M.TODAY[0], "dd": deep[0] - M.TODAY[1], "dh": 0.0, "top": high - M.TODAY[2], "runner": runner - M.TRAVEL["each"], "tray": tray - M.TRAVEL["each"], "first": first - M.TRAVEL["first"]}


def even(name, corners, triangles, axis, at, upto):
    """Stops where a piece's section isn't the same from a plane as far as what may be taken out behind it: then a corner lies between, or an edge that crosses the plane leans."""
    along = corners[:, axis]
    assert not ((along > at - 0.01) & (along < upto + 0.01)).any(), f"{name}: a corner between {at} and {upto} along {'xyz'[axis]}"
    a, b, c = (corners[triangles[:, k]] for k in range(3))
    over = (along[triangles].min(1) < at) & (along[triangles].max(1) > at)
    faces = np.cross(b - a, c - a)[over]
    long = np.linalg.norm(faces, axis=1)
    leans = np.abs(faces[:, axis]) / np.maximum(long, 1e-9)
    assert not (leans[long > 1e-3] > 2e-3).any(), f"{name}: not even at {at} along {'xyz'[axis]}"


def packed(found, *least):
    """({name: what custom.json says of it}, kit.gz's bytes) for what pieces() gives; least: as most_taken() has it. Each piece's corners (int32: x, y, z; mm is "off" + "step" times that), then its triangles' (uint16, three to a triangle: as many less than one over
    the highest corner so far, which is smaller to pack, as in tools/viewer_meshes.py), little-endian, from byte "at" of what was packed, a multiple of 4. "move", "grow": {axis: ...} as above."""
    told, raw, least = {}, b"", most_taken(*least)
    for name, (m, move, grow) in found.items():
        mesh = m.to_mesh()
        corners, triangles = np.asarray(mesh.vert_properties)[:, :3].astype(float), np.asarray(mesh.tri_verts).astype(int)
        for axis, planes in grow.items():
            for at, by in planes:
                even(name, corners, triangles, "xyz".index(axis), at, at - min(0.0, sum(times * least[what] for what, times in by.items())))
        corners, triangles = by_first_use(corners, in_strips(triangles))
        off = np.round((corners.min(0) + corners.max(0)) / 2, 1)
        assert len(corners) < 2 ** 16, f"{name}: too many corners for its numbers"
        which = triangles.ravel()
        next_ = np.r_[0, np.maximum.accumulate(which)[:-1] + 1]
        told[name] = {"at": len(raw), "corners": len(corners), "triangles": len(triangles), "off": off.tolist(), "step": STEP, "move": move, "grow": {axis: [[round(at, 3), by] for at, by in planes] for axis, planes in grow.items()}}
        raw += np.round((corners - off) / STEP).astype("<i4").tobytes() + (next_ - which).astype("<u2").tobytes() + b"\0\0" * (len(triangles) % 2)
    for bay in M.HAS:                                                # its slots are as many as go in: over this room, in the middle of "x"; "x" and "z" go on by dw and dh
        told[f"silica-cassette-{bay}"]["slots"] = {k: [round(x, 4) for x in v] if isinstance(v, tuple) else round(v, 4) for k, v in D.cassette_slots(bay).items()}
    return told, gzip.compress(raw, 9, mtime=0)

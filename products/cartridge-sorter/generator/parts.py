"""The cartridge sorter's printed parts: the pieces that touch a case (sorter.py) joined into solids, and what holds and turns them.

parts() makes every part as it stands in the machine, the crank at its start: a slot of the cup at the top of the deck, a pocket of
the wheel PHASE past the landing. Some parts belong to one of the two drives only, the crank or the motor. Each has a print pose that
fits a 256 mm printer and needs no supports. Nearly every screw is the same, M3 x 12 countersunk, and cuts its own thread in the
plastic; the three under the drive, which come out again when a crank makes way for a motor, go into nuts. A joint's cutter goes
into both of the parts it joins.

    python3 parts.py            # builds them all and checks them: sizes, one solid each, nothing overlaps, the gears mesh

Axes as in sorter.py: the machine's; or the cup's own (the functions that say so), which place() turns into the machine's; or the
landing's: the machine's, turned about z until the landing is at bearing 0 (landed() turns them back).
"""
import functools
import math
import sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from manifold3d import CrossSection, Manifold

import sorter as D
from sorter import (BASE_Z, CHUTE_T, DECK_T, DOOR_TOP, FLOOR_T, GLIDE, LAND, MIDDLE, POST_W, POSTS, SHELF, SPINE, STATIONS, STRAIGHT, TILT, at, in_post)

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "products" / "cartridge-inserts" / "generator"), str(ROOT / "tools")]
import ammo                                                          # noqa: E402
from geometry import add, circle, ext, hexagon, poly, rect, size, text2d          # noqa: E402

BED = 256.0                                                          # the printer: a cube of this
HOLE, FREE, HEAD, CONE_H = 2.8, 3.4, 6.4, 1.6                        # M3: the hole it cuts its thread in, one it passes, its head and that one's cone
NUT, NUT_H = 5.8, 2.6                                                # its nut's trap: across flats, height
AXLE, FLAT, PLAY = 8.0, 6.2, 0.2                                     # the wheel's axle: radius, its flat's distance from the middle; play all round
# ---------------------------------------------------------------- the gears. One turn of the drive is one slot of the cup and one pocket of the wheel
MODULE = 2.0                                                         # all but the last pair
RING, DRIVE = 80, 16                                                 # the ring round the cup, and the drive gear beside it
SMALL, LARGE = 10, 20                                                # the bevel gears: the drive gear's lower end, the transfer gear's upper end
STEP, CROWN, FINE, SHIFT = 12, 72, 4 / 3, .25                        # the transfer gear's lower end, and the wheel's top; their module, and how far their teeth are
#                                                                      moved towards the wheel's: so few would be undercut
FACE = (GLIDE, 8.4)                                                  # the ring's teeth: heights over the deck
DRIVE_R, STEP_R = MODULE * (RING + DRIVE) / 2, FINE * (STEP + CROWN) / 2      # the drive gear's distance from the cup's axis, the transfer gear's from the wheel's
_sum = math.radians(TILT); SMALL_CONE = math.atan(math.sin(_sum) / (LARGE / SMALL + math.cos(_sum))); LARGE_CONE = _sum - SMALL_CONE       # their pitch cones
CONE_R = MODULE * SMALL / 2 / math.sin(SMALL_CONE); BEVEL_FACE, BEVEL_GAP = 10.0, 1.6            # the cones' length, and the teeth's
DROP = CONE_R * math.cos(SMALL_CONE) + BEVEL_GAP + DECK_T             # the bevel gears' axes meet this far under the deck's top
COLLAR, WALL = (82.3, 10.6), (82.7, 85.2, 11.0)                      # over the ring's teeth a smooth collar: radius, top; it turns inside the deck's wall: radii, top
RUNNER = (72.0, 75.5)                                                # what the cup turns on
JOURNAL = (13.2, 8.0, 17.0)                                          # the drive gear: its radius at the deck's underside, its upper journal's, and that one's top
SOCKET = (10.0, 12.6)                                                # the hexagon in it: across flats, depth
CROWN_Z, ARM_ = (58.4, 66.4), (53.2, 57.6)                           # the wheel's crown gear, and the arm under the transfer gear: heights
SHAFT, ARM_Z, ARM_R = 6.0, (79.0, 86.0), 45.0                        # the crank: its shaft's radius, its arm's heights, the knob's distance
TOWER_R = 22.5                                                       # the screws under the crank's tower, or the motor's head
PIN_R, PINS = 34.0, 6                                                # pins between the wheel's plates
FOOT = (68.0, 104.0)                                                 # a post's foot
DECK_POSTS = {0: (82.0, 97.0), 3: (80.0, 96.0), 4: (80.0, 98.0)}      # the posts that carry the deck: their heads' radii
DECK_SCREWS = ((0, 88.0, 0.0), (3, 90.0, 0.0), (4, 84.5, 0.0), (4, 93.5, 0.0))     # post, radius, across it
CLIPS = (20.0, 262.0)                                                # clips on the deck's wall hold the cup down: bearings
BOSSES = ((76.5, -17.0), (76.5, 11.0))                               # the chute's screws into the landing's wall: radius, bearing from the landing
DOOR_X, LEAF_FOOT, CLAMP = (D.END_W, D.END_W + 5.6), 4.0, (3.5, 13.0)     # the door: its leaf's inner face, its block's; its thick end; the block: thickness, height
THIN = .9                                                            # the boxes' walls: two lines of a 0.4 mm nozzle
SLOT = 5.0                                                           # the slot in the chute's outer wall: its width
CAP = (11.0, 3.0)                                                    # a wide washer, used four times: radius, thickness
BLADE_HOLE = 76.3                                                    # the blades' screws: radius
MOTOR = (25.5, 60.0, 12.5, 4.0, 3.5)                                 # a 25 mm gear motor: the room across it and along it, without the shaft; the shaft's length, diameter, and over its flat
FACE_SCREWS, NOSE = 8.5, (3.9, 2.8)                                  # in its face: two M3 threads, this far from its axis; the collar round its shaft: radius and height, with play
MOTOR_Z = 20.0                                                       # its face stands this high over the deck
BUTTON, LAMP = 12.2, 5.1                                             # holes in the hood's top: a 12 mm push button's, a 5 mm LED's
BOARD = (18.2, 1.9, 45.0)                                            # the Arduino Nano, on edge in the hood over the motor: its width and its thickness with play, the room along it
SEG = 96


def solid(pieces):
    return add([Manifold.hull_points(np.asarray(p, float)) for p in pieces])


def place(m):
    """From the cup's axes to the machine's."""
    return m.rotate((TILT, 0, 0)).translate(MIDDLE)


def level(m):
    """And back."""
    return m.translate([-v for v in MIDDLE]).rotate((-TILT, 0, 0))


def cyl(r, z0, z1, x=0.0, y=0.0, r1=None, seg=SEG):
    return Manifold.cylinder(z1 - z0, r, r if r1 is None else r1, seg).translate((x, y, z0))


def block(x0, y0, z0, x1, y1, z1):
    return Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def annulus(r0, r1):
    return circle(r1, seg=2 * SEG) - circle(r0, seg=2 * SEG)


def beam(b, r0, r1, z0, z1, t0, t1):
    """A block at bearing b: radii, heights, and across (towards growing bearings)."""
    return Manifold.hull_points(in_post(b, r0, r1, z0, z1, t0, t1))


def across(b, outline, t0, t1):
    """A flat shape drawn over radius and height, standing at bearing b from t0 to t1 across it."""
    m = Manifold.extrude(poly(outline), t1 - t0).rotate((90, 0, 0))                    # radius along x, height along z, thickness along -y
    return m.translate((0, -t0, 0)).rotate((0, 0, 90 - b))


def landed(m):
    """From the landing's axes to the machine's."""
    return turned(m, LAND)


def turned(m, b):
    """Turned about z so that what was at bearing 0 is at b."""
    return m.rotate((0, 0, -b))


def screw(free, length=12.0, sink=0.0):
    """The hole of a countersunk M3 that points down, its head flush with z = 0 or sunk below it: clear as far as `free`, then for the thread."""
    free = max(free, sink + CONE_H)
    return add([cyl(HEAD / 2, -sink, 30, seg=32), cyl(FREE / 2, -sink - CONE_H, -sink + .01, r1=HEAD / 2, seg=32),
                cyl(FREE / 2, -free, -sink, seg=32), cyl(HOLE / 2, -sink - length - .6, -sink, seg=24)])


# ================================================================ the joints: one cutter for both parts
def hole_frame(q, t):
    """The point q from the cup's axis and t down the tube, along the hole (cup's axes)."""
    return at(q, D.HOLE[0]) - t * D.ahead(D.HOLE[0])


def flange():
    """The chute's screws, down through the deck."""
    return [hole_frame(63.5, -26.0), hole_frame(63.5, 14.0), hole_frame(31.5, -6.0), at(62.0, 24.0)]


def deck_to_chute():
    return add([screw(DECK_T, sink=.2).translate((*p, 0)) for p in flange()])


def on_deck(k, r, t=0.0):
    """The point of the deck over a post, in the cup's axes."""
    x, y = at(r, POSTS[k]) + t * D.ahead(POSTS[k]); return x, (y - MIDDLE[1]) / D._C


def deck_to_posts():
    return add([screw(DECK_T, sink=.2).translate((on_deck(k, r, t)[0], on_deck(k, r, t)[1] - DECK_T * D._S / D._C, 0)) for k, r, t in DECK_SCREWS])


@functools.cache
def drive_at():
    """Where the drive's axis stands on the deck (bearing), and where the bevel gears' axes meet: there the transfer gear's is STEP_R from the wheel's."""
    def meet(b):
        return D.world((*at(DRIVE_R, b), 0.0)) - DROP * D.UP
    lo, hi = 100.0, 175.0
    for _ in range(60):
        b = (lo + hi) / 2; r = math.hypot(*meet(b)[:2]); lo, hi = (b, hi) if r > STEP_R else (lo, b)
    return b, meet(b)


def drive_xy():
    return at(DRIVE_R, drive_at()[0])


def drive_screws():
    """Where they stand, in the cup's axes."""
    b = drive_at()[0]; return [drive_xy() + at(TOWER_R, b + a) for a in (-62, 0, 62)]


def drive_to_deck():
    """Up through the deck, into nuts that drop into the tower's foot from above."""
    return add([(screw(30, 40).rotate((180, 0, 0)) + ext(hexagon(NUT), DECK_T + 4.2, 40)).translate((*p, -DECK_T)) for p in drive_screws()])


def clips_to_deck():
    return add([screw(3).translate((*at(89.5, b), WALL[2] + 3.2)) for b in CLIPS])


def bar_to_deck():
    b, _, _, _, top, _ = D.BAR; return screw(2, sink=top - 11.0).translate((*at(33.0, b), top))


def chute_to_landing():
    return add([screw(3).translate((*at(r, LAND + b), STRAIGHT + 3)) for r, b in BOSSES])


def door_to_chute():
    return landed(add([screw(CLAMP[0]).rotate((0, 90, 0)).translate((DOOR_X[1] + CLAMP[0], 74, DOOR_TOP + LEAF_FOOT + h)) for h in (3.6, 9.6)]))


def landing_to_posts():
    side = lambda k, s, z: turned(screw(4.1).rotate((0, 90 * s, 0)).translate((s * (POST_W / 2 + 4.1), SPINE[1] - 4, z)), POSTS[k])        # noqa: E731
    return add([side(k, s, z) for k, s, zs in ((len(POSTS) - 1, 1, (34, 48)), (0, -1, (12, 42))) for z in zs])


def sweeper_to_landing():
    return screw(D.SWEEP[3]).translate((*at(78.0, LAND - 9.5), D.SWEEP[2] + D.SWEEP[3]))


def arm_to_post():
    return add([screw(ARM_[1] - ARM_[0]).translate((*at(r, POSTS[4]), ARM_[1])) for r in (74.5, 81.0)])


def base_to_posts():
    return add([screw(D.ARM_T).rotate((180, 0, 0)).translate((*at(r, b), BASE_Z)) for b in POSTS for r in (FOOT[0] + 5, FOOT[1] - 5)])


def base_to_axle():
    return screw(4).rotate((180, 0, 0)).translate((0, 0, BASE_Z))


# ================================================================ gears
def tooth(z, shift, backlash, module=MODULE):
    """Half a tooth of an involute gear (20 degrees; z may be a fraction): heights over the pitch circle and half its angle there, root to tip."""
    alpha = math.radians(20); pitch = module * z / 2; base = pitch * math.cos(alpha); inv = lambda a: math.tan(a) - a          # noqa: E731
    low, high = pitch + module * (shift - 1.25), pitch + module * (shift + 1)
    half = lambda r: (math.pi / 2 + 2 * shift * math.tan(alpha)) / z + inv(alpha) - inv(math.acos(min(1.0, base / r))) - backlash / 2 / pitch          # noqa: E731
    flank = [(float(r) - pitch, half(r)) for r in np.linspace(max(low, base), high, 7)]
    return ([(low - pitch, flank[0][1])] if low < base else []) + flank


def gear2d(z, half, spread=1.0, module=MODULE):
    """The outline of z such teeth, one of them at bearing 0; spread: a bevel gear's teeth, seen along its axis, are higher and wider."""
    out = []
    for k in range(z):
        for h, a in [(h, -a) for h, a in half] + half[::-1]:
            r, t = module * z / 2 + h * spread, 2 * math.pi * k / z + a * spread; out.append((r * math.sin(t), r * math.cos(t)))
    return poly(out)


def bevel(z, cone, shift):
    """A bevel gear on its axis, the point where the axes meet at z = 0, its small end down, a tooth at bearing 0."""
    s = 1 / math.cos(cone); hi = CONE_R * math.cos(cone); f = 1 - BEVEL_FACE / CONE_R; outline = gear2d(z, tooth(z * s, shift, .3), s)
    return Manifold.extrude(outline.scale((f, f)), hi * (1 - f), 0, 0, (1 / f, 1 / f)).translate((0, 0, hi * f))


# ================================================================ the cup and what turns it (in the cup's axes)
def five(q):
    """The cup's outline, q from the axis to a flat."""
    return poly([at(q / math.cos(math.pi / D.SLOTS), 360 / D.SLOTS * (k + .5)) for k in range(D.SLOTS)])


def cup():
    """No floor: the cases lie on the deck. Round its foot a plate, the ring gear, and the collar that the deck's wall holds in place."""
    q, h, w = D.OUTER + D.CUP_WALL, D.CUP_H, 1.2; round_ = lambda r: circle(r, seg=2 * SEG); inside = five(q - .5)         # noqa: E731
    gear = gear2d(RING, tooth(RING, 0, .25)).rotate(-drive_at()[0] - 180 / RING)      # a gap towards the drive gear
    bead = Manifold.batch_hull([ext(five(q), h - 5, h - 4.9), ext(five(q + w), h - 5 + w, h)]) - ext(five(D.OUTER), h - 6, h + 1)
    rim = round_(75.0) + inside
    return solid(D.cup_pieces()) + ext(gear - inside, FACE[0], 2.8) + ext(gear - rim, *FACE) + ext(round_(COLLAR[0]) - rim, FACE[1] - .01, COLLAR[1]) + bead - ext(five(D.OUTER), 9.5, 60) \
        - mark(*at(COLLAR[0], 0), COLLAR[1])


def mark(x, y, z, r=1.2):
    return cyl(r, z - .8, z + 9, x, y, seg=24)


def deck():
    """What the cases slide on, with the .22s' slit and the hole; round it the wall the cup turns in, and an arm for the drive."""
    x, y = drive_xy(); px, py = on_deck(4, 89.0); round_ = lambda r: circle(r, seg=2 * SEG)          # noqa: E731
    plate = round_(WALL[1]) + CrossSection.batch_hull([circle(29.0, x, y), circle(9.0, px, py), circle(40.0, *at(44.0, drive_at()[0]))])
    pads = [CrossSection.batch_hull([circle(7.0, *on_deck(k, r, t)), circle(12.0, *at(74.0, math.degrees(math.atan2(*on_deck(k, r, t)))))]) for k, r, t in DECK_SCREWS if k != 4]
    ears = [CrossSection.batch_hull([circle(5.0, *at(89.5, b)), circle(9.0, *at(76.0, b))]) for b in CLIPS]
    plate = add2(plate, *pads, *ears) - poly(D.slit_outline()) - poly(D.hole_outline())
    p = D.deck_pieces(); m = ext(plate, -DECK_T, 0) + solid(p["isle"]) + solid(p["knob"]) + Manifold.hull_points(D.ramp_piece())
    m = m + ext(annulus(*RUNNER), -.5, GLIDE - .05) + ext(add2(annulus(*WALL[:2]), *ears) - round_(WALL[0]), -.5, WALL[2])
    m = m - cyl(DRIVE_FREE, .01, 40, x, y) - cyl(JOURNAL[0] + .15, -DECK_T - .01, .01, x, y, r1=JOURNAL[0] + DECK_T + .15) - mark(*at(WALL[1] - .9, 0), WALL[2])
    return m - deck_to_chute() - deck_to_posts() - drive_to_deck() - clips_to_deck() - bar_to_deck()


DRIVE_FREE = 29.5                                                    # the deck's wall is open round the drive


def add2(*shapes):
    out = shapes[0]
    for s in shapes[1:]: out = out + s
    return out


def bar():
    """Over the way down, on the island: what does not lie flat in its slot strikes it."""
    p = D.deck_pieces(); return solid(p["bar"]) - solid(p["isle"]) - solid(p["knob"]) - bar_to_deck()


def clip(i):
    b, z = CLIPS[i], WALL[2] + .2; flat = CrossSection.batch_hull([circle(5.0, *at(89.5, b)), circle(6.0, *at(81.5, b))])
    return ext(flat - circle(77.5, seg=2 * SEG), z, z + 3) - clips_to_deck()


# ================================================================ the drive: its gear, then the crank or the motor (in the cup's axes)
def drive_gear():
    """The gear beside the cup; its foot, a cone, turns in the deck; under it the bevel gear that turns the transfer gear."""
    b, apex = drive_at(); r, up, top = JOURNAL; x, y = drive_xy()
    m = turned(ext(gear2d(DRIVE, tooth(DRIVE, 0, .25)), .2, 8.0), b + 180) + cyl(r, -DECK_T, 0, r1=r + DECK_T) + cyl(r + DECK_T, -.01, .21) + cyl(up, 7.9, top)       # a tooth towards the cup
    to = level(Manifold.cube((.1, .1, .1), True).translate((apex[0], apex[1], apex[2] + 30))).bounding_box(); side = math.degrees(math.atan2((to[0] + to[3]) / 2 - x, (to[1] + to[4]) / 2 - y))
    m = m + turned(bevel(SMALL, SMALL_CONE, .3), side).translate((0, 0, -DROP)) + cyl(8.4, -DECK_T - BEVEL_GAP - .01, -DECK_T + .01)       # and one towards the transfer gear
    return (m - ext(hexagon(SOCKET[0] + .3), top - SOCKET[1], top + 1)).translate((x, y, 0))


def foot(r):
    """What stands on the deck round the drive gear: a shell of this radius inside at its foot, open towards the cup's ring; the screws, the nuts."""
    b = drive_at()[0]; x, y = drive_xy(); m = cyl(24.5, 0, 9.4, x, y) + cyl(24.5, 9.39, 9.4 + 24.5 - r - 6, x, y, r1=r + 6)
    for p in drive_screws(): m = m + cyl(5.0, 0, 9.4, *p, seg=48)
    m = m - cyl(18.9, -1, 9.2, x, y) - cyl(18.9, 9.19, 9.2 + 18.9 - JOURNAL[1] - .2, x, y, r1=JOURNAL[1] + .2)
    return m, cyl(83.3, -1, COLLAR[1] + .4, seg=2 * SEG)


def tower():
    """Holds the drive gear down and carries the crank's shaft."""
    m, ring = foot(6.0); x, y = drive_xy(); top = ARM_Z[0] - 1.2; m = m + cyl(12, 15, top, x, y)
    return m - ring - cyl(JOURNAL[1] + .2, 9, JOURNAL[2] + .4, x, y) - cyl(JOURNAL[1] + .2, JOURNAL[2] + .39, JOURNAL[2] + 2.4, x, y, r1=SHAFT + .25) - cyl(SHAFT + .25, 0, top + 1, x, y) - drive_to_deck()


def crank_shaft():
    """Six sides into the drive gear, round in the tower, six sides for the arm."""
    top = ARM_Z[1] + .05; x, y = drive_xy(); low = JOURNAL[2] - SOCKET[1] + .3
    m = ext(hexagon(SOCKET[0]), low, JOURNAL[2] + .5) + cyl(SHAFT, JOURNAL[2] + .4, ARM_Z[0] - 1.9) + ext(hexagon(10), ARM_Z[0] - 2, top)
    return m.translate((x, y, 0)) - arm_to_shaft()


def arm_to_shaft():
    return screw(CAP[1]).translate((*drive_xy(), ARM_Z[1] + .05 + CAP[1]))


def crank_out():
    """The arm's knob, at the start: away from the cup."""
    return at(ARM_R, drive_at()[0])


def crank_arm():
    z0, z1 = ARM_Z; kx, ky = crank_out(); x, y = drive_xy()
    m = Manifold.batch_hull([cyl(11, z0, z1), cyl(8, z0, z1, kx, ky)]) + cyl(4, z1 - 1, z1 + 26, kx, ky, seg=48) - ext(hexagon(10.3), z0 - 1, z1 + 1)
    return m.translate((x, y, 0)) - knob_to_arm()


def knob_to_arm():
    return screw(CAP[1]).translate((*(drive_xy() + crank_out()), ARM_Z[1] + 26 + CAP[1]))


def knob():
    z = ARM_Z[1] + .2
    m = Manifold.revolve(poly([(0, z), (10, z), (13, z + 3), (14, z + 14), (13.4, z + 25.4), (12.8, z + 28.8), (0, z + 28.8)]), SEG)
    return (m - cyl(4.3, 0, 200, seg=48) - cyl(CAP[0] + .3, z + 25.5, 200)).translate((*(drive_xy() + crank_out()), 0))


def cap(z):
    """The washer: it holds the wheel on its axle, the transfer gear on its pin, the arm on the crank's shaft, the knob on the arm."""
    return cyl(CAP[0], z, z + CAP[1]) - screw(CAP[1]).translate((0, 0, z + CAP[1]))


def at_drive(m):
    """Drawn round z with +y away from the cup, to where the drive stands."""
    return turned(m, drive_at()[0]).translate((*drive_xy(), 0))


HEAD_BOX = (16.0, 16.0, MOTOR_Z + 26.0)                              # the motor's head: half its width and depth, its top
HOOD = MOTOR[1] - 26.0 + BOARD[2] + 21.0                             # and the hood on it, with the electronics over the motor and the button over them: height


def hood_to_head():
    x, y, z = HEAD_BOX; return add([screw(3).rotate((0, 90 * s, 0)).translate((s * (x + 2.6), s * 13.0, z - 7)) for s in (-1, 1)])      # in opposite corners, past the motor


def motor_head():
    """In the tower's place: the motor drops in from above, its shaft down into the drive gear, and two screws from below hold it."""
    m, ring = foot(9.0); a, _, _, d, _ = MOTOR; x, y, z = HEAD_BOX; plate = MOTOR_Z - 2.8
    body = add([block(-x, -y, 16, x, y, z), Manifold.batch_hull([block(-x, -y, 21, x, y, 21.1), cyl(12, 9.4, 9.5)])]) - cyl(a / 2, MOTOR_Z, 99) - cyl(NOSE[0], 0, 99, seg=48)
    for s in (-1, 1): body = body - screw(6).rotate((180, 0, 0)).translate((s * FACE_SCREWS, 0, plate)) - cyl(HEAD / 2 + .2, 0, plate + .01, s * FACE_SCREWS, 0, seg=48)
    m = m + at_drive(body); jx, jy = drive_xy()
    return m - ring - cyl(JOURNAL[1] + .2, 9, JOURNAL[2] + .2, jx, jy) - drive_to_deck() - at_drive(hood_to_head())


def coupling():
    """Six sides into the drive gear, a D for the motor's shaft."""
    _, _, long, d, flat = MOTOR; low = JOURNAL[2] - SOCKET[1] + .3
    bore = circle(d / 2 + .1, seg=32) ^ rect(-9, -9, 9, flat - d / 2 + .1)
    return (ext(hexagon(SOCKET[0]), low, JOURNAL[2] - .2) - ext(bore, MOTOR_Z - long - .6, 99) - cyl(d / 2 + .1, JOURNAL[2] - 1, 99, r1=d / 2 + .9, seg=32)).translate((*drive_xy(), 0))


def hood():
    """Over the motor: two grooved ribs hold the Arduino on edge over it, by no more than its rim: the wires are soldered 1.3 mm from there; the motor driver has the room beside; button and light in the top, the cable leaves at the back."""
    x, y, z = HEAD_BOX; g = 2.4; z0, z1 = z - 14, z + HOOD; w, t, _ = BOARD; low = MOTOR_Z + MOTOR[1] + 2.0; back = 6.5
    m = block(-x - g - .2, -y - g - .2, z0, x + g + .2, y + g + .2, z1) - block(-x - .2, -y - .2, z0 - 1, x + .2, y + .2, z + .2) - block(-x + 1.5, -y + 1.5, z, x - 1.5, y - 1.5, z + 2) - block(-x - .8, -y - .8, z + 4.3, x + .8, y + .8, z1 - 2)
    m = m - Manifold.hull(block(-x + 1.5, -y + 1.5, z + 1.9, x - 1.5, y - 1.5, z + 2) + block(-x - .8, -y - .8, z + 4.3, x + .8, y + .8, z + 4.4))      # it rests on the head, with a ledge that prints without support
    ribs = block(-x - 1, back - 1.6, low, x + 1, back + t + 1.6, z1 - 1) - block(-w / 2 + .7, -99, 0, w / 2 - .7, 99, 200) - block(-w / 2, back, 0, w / 2, back + t, z1 - 2)
    m = m + ribs
    m = m - cyl(BUTTON / 2, z1 - 3, z1 + 1, 0, -4.5, seg=48) - cyl(LAMP / 2, z1 - 3, z1 + 1, 0, 11.5, seg=32) - cyl(2.6, 0, 30, seg=32).rotate((-90, 0, 0)).translate((0, y - 4, low + 4))
    return at_drive(m - hood_to_head())


def transfer_gear():
    """Turned by the drive gear's bevel, turns the wheel (the machine's axes)."""
    _, apex = drive_at(); x, y, z = apex; f = 1 - BEVEL_FACE / CONE_R; lo, hi = (z + CONE_R * math.cos(LARGE_CONE) * k for k in (f, 1)); a = math.degrees(math.atan2(-x, -y))
    toward = math.degrees(math.atan2(D.UP[0], D.UP[1]))          # the drive's axis leans this way from here
    r = MODULE * LARGE / 2 * f - 2.2
    m = turned(ext(gear2d(STEP, tooth(STEP, SHIFT, .25, FINE), module=FINE), CROWN_Z[0], CROWN_Z[1] + .3), a) + cyl(6.6, CROWN_Z[1], lo - r + 6.7) + cyl(6.6, lo - r + 6.6, lo + .01, r1=r)
    m = m + turned(bevel(LARGE, LARGE_CONE, -.3), toward + 180 / LARGE).translate((0, 0, z))
    return (m - cyl(4 + PLAY, 0, 200, seg=48)).translate((x, y, 0)), hi


def gear_arm():
    """From post 5 in over the wheel, with the pin the transfer gear turns on."""
    x, y = drive_at()[1][:2]; z0, z1 = ARM_; top = transfer_gear()[1] + .3; d = D.ahead(POSTS[4])
    plate = CrossSection.batch_hull([circle(6.6, x, y), poly([at(r, POSTS[4]) + s * 5 * d for r, s in ((71, -1), (71, 1), (83.7, 1), (83.7, -1))])])
    return ext(plate, z0, z1) + cyl(6.6, z1 - .1, CROWN_Z[0] - .2, x, y, seg=48) + cyl(4, z1 - .1, top, x, y, seg=48) - arm_to_post() - pin_cap(top)


def pin_cap(top):
    x, y = drive_at()[1][:2]; return screw(CAP[1]).translate((x, y, top + CAP[1]))


# ================================================================ the chute, its door, the landing's wall (in the machine's axes)
def below_deck():
    return place(Manifold.cube((900, 900, 900), True).translate((0, 0, -450 - DECK_T)))


def hollow():
    """The room inside the tube and inside the .22s' shaft."""
    out = []; line = D.tube_way(MIDDLE); way = D.shaft_way()
    for a, b in zip(line, line[1:]): out.append(Manifold.hull_points(np.array([c + x * w + y * h for c, w, h, (l, r, lo, hi) in (a, b) for x in (-l, r) for y in (-lo, hi)])))
    c, w, h, (l, r, lo, hi) = line[-1]; out.append(Manifold.hull_points(np.array([c + x * w + y * h + [0, 0, z] for x in (-l, r) for y in (-lo, hi) for z in (.1, -9)])))
    for a, b in zip(way, way[1:]): out.append(Manifold.hull_points(np.array([*a, *b])))
    out.append(Manifold.hull_points(np.array([p + [0, 0, z] for p in way[0] for z in (0, 9)]))); out.append(Manifold.hull_points(np.array([p + [0, 0, z] for p in way[-1] for z in (.1, -9)])))
    return add(out)


def peephole():
    """A slot down the tube's outer wall, narrower than any case that comes here: to see what hangs in it, and to push it on with a pencil."""
    line = D.tube_way(MIDDLE); a, b = line[0], line[1]; k = .83; start = (a[0] + k * (b[0] - a[0]), *b[1:]); way = [start, *line[1:7]]
    return add([Manifold.hull_points(np.array([c + x * w + y * h for c, w, h, (_, r, _, _) in pair for x in (r - .5, r + CHUTE_T + 1) for y in (-SLOT / 2, SLOT / 2)])) for pair in zip(way, way[1:])])


def chute():
    """The tube and the .22s' shaft: a flange under the deck, two feet, one of them on the landing's wall."""
    p = D.chute_pieces(); g = CHUTE_T; z = STRAIGHT; top = DOOR_TOP + LEAF_FOOT; x0, x1 = DOOR_X; way = D.shaft_way(); y0, y1 = 60 - D.END_Y[0] - g, 60 + D.END_Y[1] + g; w = D.END_W + g
    m = solid(p["floor"] + p["roof"] + p["side"] + p["plate"] + p["door"]) + solid(D.shaft_pieces())
    m = m - landed(block(x0, 0, 0, x0 + 40, 200, top))                                  # below: the door
    # the flange under the deck: round the tube, round the shaft, from one to the other; under each screw a rib to the wall
    down = [hole_frame(q, t) for q, t in ((36.0, -36.0), (62.0, -36.0), (62.0, 30.0), (36.0, 30.0))]; slit = [level_xy(q) for q in way[0]]; zf = (-DECK_T - 3.6, -DECK_T - .1)
    flat = CrossSection.batch_hull([poly(down)] + [circle(5.0, *q, 32) for q in flange()[:3]]) + CrossSection.batch_hull([poly(slit).offset(3.5), circle(5.0, *flange()[3], 32)])
    flat = flat + CrossSection.batch_hull([poly(slit[:2] + [slit[0] + (slit[1] - slit[0]) * .5 + 1e-3 * (slit[2] - slit[1])]).offset(3), circle(6.0, *hole_frame(48.0, -34.0), 32)])
    m = m + place(ext(flat, *zf) + add([cyl(5.0, -DECK_T - 9.5, -DECK_T - .1, *q, seg=32) for q in flange()]))
    # its feet: a plate outside the wheel's rim, with the two screws into the landing's wall
    boss = [cyl(5.5, z, z + 3, *at(r, b), seg=48) for r, b in BOSSES]; feet = [landed_xy(q) for q in way[-1]]
    plate = Manifold.batch_hull([*boss, block(-w, y1 - 2, z, x0, y1, z + 3)]) + Manifold.batch_hull([boss[1], *(cyl(2.5, z, z + 3, *q, seg=24) for q in feet if q[1] > 60)])
    plate = plate + Manifold.batch_hull([cyl(2.5, z, z + 3, *q, seg=24) for q in feet])
    m = m + landed(plate - block(x0, 0, 0, x0 + 26, y1 + .4, 200) + Manifold.batch_hull([boss[0], block(-w, y1 - 1, z, -w + 3, y1, z + 26)]))
    # where the door is screwed on
    ear = lambda y, z0, z1, a=x0 - 10: block(a, 58, z0, x1, y, z1)                     # noqa: E731
    m = m + landed(Manifold.batch_hull([ear(78.5, top, top + CLAMP[1]), ear(68, top - 11, top)]) + Manifold.batch_hull([block(x0 - 3, y0, top, x1, 60, top + CLAMP[1]), block(x0 - 3, y0, top - 4, x0, 60, top)]) - block(x0, 0, 0, x0 + 40, 200, top))
    m = m - landed(block(x1, 0, top - .1, x1 + 30, 200, top + CLAMP[1] + .3))
    m = m - beam(POSTS[0], SPINE[0] - .4, 120, z - 1, z + 8, -POST_W / 2 - .4, POST_W / 2 + .4)          # the first post stands beside it
    return (m ^ below_deck_or(z)) - hollow() - peephole() - door_to_chute() - chute_to_landing() - place(deck_to_chute())


def below_deck_or(z):
    return below_deck().translate(-.1 * D.UP) ^ block(-300, -300, z, 300, 300, 400)


def level_xy(p):
    """A point's place on the deck, in the cup's axes."""
    p = np.asarray(p) - MIDDLE; return np.array([p[0], p[1] * D._C + p[2] * D._S])


def landed_xy(p):
    """A point's place in the landing's axes."""
    r, b = math.hypot(p[0], p[1]), math.degrees(math.atan2(p[0], p[1])) - LAND; return at(r, b)


def door():
    """A springy leaf with a block at its top. Printed on its edge, so that its lines run along the leaf."""
    (x0, x1), t = DOOR_X, D.DOOR_T; z0, z1 = STRAIGHT, DOOR_TOP; out, high = CLAMP; y0, y1 = 60 - D.END_Y[0] - CHUTE_T, 60 + D.END_Y[1] + CHUTE_T; top = z1 + LEAF_FOOT
    side = [(x0, z0), (x0 + t, z0), (x0 + t, z1 - 2), (x0 + 3, z1), (x1 + out, z1), (x1 + out, top + high), (x1, top + high), (x1, top - .2), (x0, top - .2)]
    m = Manifold.extrude(poly(side), y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0)) + block(x1, y1 - 1, top, x1 + out, 78.5, top + high)
    return landed(m) - door_to_chute()


def landing():
    """The wall round the landing, with an ear for the post on either side, two bosses for the chute and one for the sweeper."""
    b0, b1, r0, r1, top = D.SHELL; w = POST_W / 2; round_ = lambda r: cyl(r, -20, 90, seg=2 * SEG)          # noqa: E731
    m = solid(D.shell_pieces())
    for r, b in BOSSES: m = m + Manifold.batch_hull([cyl(5.5, top - 12, top, *at(r, LAND + b), seg=48), beam(LAND + b, r1 - 2, r1 - .5, top - 26, top, -4, 4)])
    for k, s in ((len(POSTS) - 1, 1), (0, -1)): m = m + (beam(POSTS[k], r0, SPINE[1], -FLOOR_T if k == 0 else D.BAND, top, *sorted((s * (w + .1), s * (w + 4.1)))) - round_(r0 + .3))
    m = m + beam(LAND - 6.5, r1 - 1, 83, -FLOOR_T, D.SWEEP[2] - .1, -8, 5)
    m = m - beam(LAND - 25, r0 - 3, r1 + 2, -FLOOR_T - 1, D.BAND, -14.5, 14.5)               # what the sweeper pushes out goes under the band
    m = m - (cyl(r0, top - 1.4, top, r1=r0 + 1.4, seg=2 * SEG) ^ solid([D.slab([(0, 0), at(200, b0 - 9), at(200, LAND), at(200, b1 + 9)], 0, 90)]))          # its edge: no ledge
    return m - landing_to_posts() - chute_to_landing() - sweeper_to_landing()


def sweeper():
    return solid(D.sweeper_pieces()) - sweeper_to_landing()


# ================================================================ the wheel (in its own axes, a pocket at bearing 0) and its axle
def wheel(k):
    walls, rounds = D.wheel_pieces()[k]; z0, z1 = D.BANDS[k][:2]; pins = lambda a, b, r: add([cyl(r, a, b, *at(PIN_R, 360 / PINS * i), seg=32) for i in range(PINS)])      # noqa: E731
    m = solid(walls) + add([cyl(r, a, b, seg=2 * SEG) for r, a, b in rounds])
    if k + 1 < len(D.BANDS): top = D.BANDS[k + 1][0]; m = m + pins(top - .5, top + 2.4, 2.8)
    else:                                                                              # the top plate carries the gear that turns the wheel
        a = math.degrees(math.atan2(*drive_at()[1][:2])) - D.PHASE; gear = gear2d(CROWN, tooth(CROWN, -SHIFT, .25, FINE), module=FINE).rotate(-a - 180 / CROWN)      # a gap towards the transfer gear
        ring = lambda r, z: ext(circle(r, seg=2 * SEG), z, z + .01)                    # noqa: E731
        m = m + Manifold.batch_hull([ring(41.0, z1 - .1), ring(44.2, CROWN_Z[0] - 1)]) + ext(gear, *CROWN_Z) + ext(circle(44.2, seg=2 * SEG), CROWN_Z[0] - 1.1, CROWN_Z[0] + .1)
        m = m - cyl(38.4, z1, CROWN_Z[1] + 1, seg=2 * SEG) + cyl(13, z1 - .1, CROWN_Z[1]) - mark(*at(41.4, POSTS[0] - D.PHASE), CROWN_Z[1])       # its dot points to post 1 when the cup's points to the deck's
    if k: m = m - pins(z0 - 1, z0 + 3, 3.0)
    return m - cyl(AXLE + PLAY, -20, 200)                                              # which pocket stands where: the mark


def round_flat(r, flat):
    return circle(r, seg=SEG) ^ rect(-r - 1, -flat, r + 1, r + 1)


def axle_top():
    return CROWN_Z[1] + .3


def axle():
    return ext(round_flat(AXLE, FLAT), BASE_Z + 4, axle_top()) - base_to_axle() - cap_to_axle()


def cap_to_axle():
    return screw(CAP[1]).translate((0, 0, axle_top() + CAP[1]))


# ================================================================ what stands on the table (in the machine's axes)
def base():
    z, t = BASE_Z, D.ARM_T
    m = cyl(30, z, z + t) + cyl(20, z, -FLOOR_T) + cyl(26, z + t - .1, z + t + 6, r1=20) + add([beam(b, 0, 118, z, z + t, -6, 6) for b in POSTS])
    number = lambda k: Manifold.extrude(text2d(str(k + 1), 8.0), 2).translate((0, 48, z + t - .6))              # noqa: E731  each arm's post
    return m - ext(round_flat(AXLE + PLAY / 2, FLAT + PLAY / 2), z + 4, 10) - base_to_axle() - base_to_posts() - add([turned(number(k), b) for k, b in enumerate(POSTS)])


def post(k):
    """One of the nine: what the cases touch (sorter.py), its foot, a brace under its pad, its head under the deck, the screw holes, its number."""
    b, z, w = POSTS[k], BASE_Z + D.ARM_T, POST_W / 2; r0, r1 = SPINE; flat = lambda outline: across(b, outline, -w, w)          # noqa: E731
    pad = D.PAD_Z - D.PAD_T
    m = solid(D.post_pieces(k)) + flat([(FOOT[0], z), (FOOT[1], z), (FOOT[1], z + 6), (r1, z + 16), (r0, z + 16), (FOOT[0], z + 6)])
    m = m + flat([(r0 - 12, pad + .1), (r0 + 1, pad + .1), (r0 + 1, pad - 13)])
    if k in DECK_POSTS:
        a, c = DECK_POSTS[k]; top = lambda r: D.under_deck(*at(r, b)); far = 14        # noqa: E731
        m = m + flat([(r0, 0), (r1, 0), (r1, top(r1) + far), (r0, top(r0) + far)])
        m = m + flat([(a, top(a) + far), (c, top(c) + far), (c, top(c) - 8), (r1, top(c) - 8 - (c - r1)), (r0, top(a) - 8 - (r0 - a)), (a, top(a) - 8)])
        m = (m ^ below_deck()) - place(deck_to_posts())
    if k == 4: m = m + flat([(r0 + 1, ARM_[0]), (72.0, ARM_[0]), (72.0, ARM_[0] - 7), (r0 + 1, ARM_[0] - 19)]) - arm_to_post()          # the shelf for the transfer gear's arm
    if k and STATIONS[k - 1][3]:
        z1 = D.shelf_z(k - 1); x, y = at(BLADE_HOLE, b); m = m - cyl(HOLE / 2, z1 - (9 if STATIONS[k - 1][3] < 3 else 20), z1 + 1, x, y, seg=24)
        if STATIONS[k - 1][3] > 3: m = m - cyl(HEAD / 2 + .1, z1 - 20, z1 - 4, x, y, seg=32)          # a fine blade's screw comes from below and stays
    s = top_side(k)                                                                    # the number goes on the side that prints on top
    digit = Manifold.extrude(text2d(str(k + 1), 6.0), 2).rotate((90, 0, 0)).rotate((0, 0, 90 + 90 * s)).translate((88, s * (w - .6), BASE_Z + 36))
    return m - landing_to_posts() - base_to_posts() - digit.rotate((0, 0, 90 - b))


def blade(k):
    _, tip, z, t = STATIONS[k]; x, y = at(BLADE_HOLE, tip + D.POST_AT); hole = cyl(FREE / 2 + .1, z - 1, z + t + 1, x, y, seg=32)
    return solid(D.blade_pieces(k)) - (hole if t > 3 else screw(t).translate((x, y, z + t)))


def thumb(k):
    """The thumb wheel under a fine blade: the nut in it climbs the screw .5 mm a turn, .05 mm a notch."""
    x, y = at(BLADE_HOLE, POSTS[k + 1]); z = STATIONS[k][2]; h = D.THUMB - 1
    m = cyl(7.4, z - h, z, seg=60) - add([cyl(1.1, z - h - 1, z + 1, *at(7.8, 36 * i), seg=16) for i in range(10)]) - cyl(.7, z - .6, z + 1, *at(5.2, 0), seg=16)
    return (m - cyl(FREE / 2, -20, 99, seg=32) - ext(hexagon(NUT), z - NUT_H, 99)).translate((x, y, 0))


@functools.cache
def labels():
    return {**{cid: c["label"] for cid, c in ammo.load().items()}, "again": "ONCE MORE", "catch": "MISSED"}


def box(k):
    """The box between two posts, with a grip and its caliber on the outside."""
    b, r, top = D.box_middle(k), D.box_out(k), D.HIGH_BOX[2] if D.BOXES[k] in D.HIGH_BOX[0] else D.BOX_TOP
    r -= D.BOX_WALL - THIN; word = Manifold.extrude(text2d(labels()[D.BOXES[k]], 10.0, max_w=60.0), .7).rotate((90, 0, 0)).rotate((0, 0, 180)).translate((0, r - .1, BASE_Z + 20))      # raised: the wall is too thin to cut into
    return solid(D.box_pieces(k, THIN)) + across(b, [(r - .5, top - 10.6), (r + 8, top - 2.1), (r + 8, top), (r - .5, top)], -17, 17) + turned(word, b)


# ================================================================ the list
@dataclass
class Part:
    key: str
    name: str
    solid: Manifold                                                  # as it stands in the machine
    pose: object = lambda m: m                                       # how it is printed: a function of the solid
    material: str = "PLA"
    moves: str = ""                                                  # with the "cup", the "wheel", the "drive" or the "transfer" gear
    drive: str = ""                                                  # only in the machine with a "crank", or with a "motor"
    more: list = field(default_factory=list)                         # the same print again: where the other copies stand


def top_side(k):
    """A post is printed lying down: which of its sides is on top (1: that of the lower bearings)."""
    return -1


def on_side(k):
    return lambda m: m.rotate((0, 0, POSTS[k] - 90)).rotate((90 * top_side(k), 0, 0))


@functools.cache
def parts():
    out = []; new = lambda *a, **k: out.append(Part(*a, **k)); over = lambda m: level(m).rotate((180, 0, 0)); arm = transfer_gear()[1] + .3      # noqa: E731
    apex = drive_at()[1]; crank, motor = dict(moves="drive", drive="crank"), dict(drive="motor")
    new("cup", "Cup", place(cup()), level, moves="cup")
    new("deck", "Deck", place(deck()), level)
    new("bar", "Bar", place(bar()), over)
    new("clip", "Clip", place(clip(0)), level, more=[place(clip(1))])
    new("chute", "Chute", chute())
    new("door", "Chute's door", door(), lambda m: turned(m, -LAND).rotate((90, 0, 0)), "PETG")
    new("landing", "Landing's wall", landing())
    new("sweeper", "Sweeper", sweeper())
    for k in range(len(D.BANDS)): new(f"wheel-{k + 1}", f"Wheel, plate {k + 1}", turned(wheel(k), D.PHASE), moves="wheel")
    new("axle", "Wheel's axle", axle(), lambda m: m.rotate((90, 0, 0)))
    new("base", "Base", base())
    for k in range(len(POSTS)): new(f"post-{k + 1}", f"Post {k + 1}", post(k), on_side(k))
    blades = [k for k, s in enumerate(STATIONS) if s[3]]; plain, fine = ([k for k in blades if (STATIONS[k][3] > 3) == f] for f in (False, True))
    new("blade", "Blade", blade(plain[0]), more=[blade(k) for k in plain[1:]])
    new("blade-fine", "Fine blade", blade(fine[0]), more=[blade(k) for k in fine[1:]])
    new("thumb-wheel", "Thumb wheel", thumb(fine[0]), more=[thumb(k) for k in fine[1:]])
    for k, b in enumerate(D.BOXES): new(f"box-{b}", f"Box, {labels()[b]}", box(k))
    new("drive-gear", "Drive gear", place(drive_gear()), level, "PETG", "drive")
    new("transfer-gear", "Transfer gear", transfer_gear()[0], material="PETG", moves="transfer")
    new("gear-arm", "Transfer gear's arm", gear_arm())
    new("cap", "Cap", cap(axle_top()), more=[cap(arm).translate((*apex[:2], 0))])
    new("tower", "Crank's tower", place(tower()), level, drive="crank")
    new("crank-shaft", "Crank's shaft", place(crank_shaft()), level, "PETG", **crank)
    new("crank-arm", "Crank's arm", place(crank_arm()), level, **crank)
    new("knob", "Knob", place(knob()), level, **crank)
    ends = [(drive_xy(), ARM_Z[1] + .05), (drive_xy() + crank_out(), ARM_Z[1] + 26)]
    new("crank-cap", "Crank's cap", *(lambda c: (c[0], level))([place(cap(z).translate((*p, 0))) for p, z in ends]), **crank, more=[place(cap(z).translate((*p, 0))) for p, z in ends[1:]])
    new("motor-head", "Motor's head", place(motor_head()), level, **motor)
    new("coupling", "Motor's coupling", place(coupling()), level, "PETG", "drive", "motor")
    new("hood", "Hood with the electronics", place(hood()), over, **motor)
    return out


def printed(p):
    """A part in its print pose, on z = 0."""
    m = p.pose(p.solid); b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ================================================================ the checks
STEEP, BRIDGE = 50.0, 10.0                                           # an underside further than this from upright needs something under it, unless
#                                                                      it is flat and at most this wide: a printer draws its lines across


def overhang(m):
    """mm2 of a part, as printed, that hangs over thin air: undersides more than STEEP from upright, above the bed, that are no bridge."""
    g = m.to_mesh(); q = np.asarray(g.vert_properties)[:, :3][np.asarray(g.tri_verts)]; n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); a = np.linalg.norm(n, axis=1)
    down = (n[:, 2] < -math.sin(math.radians(STEEP)) * a) & (q[:, :, 2].max(1) > .02); flat = down & (n[:, 2] < -.9999 * a)
    gaps = [m.slice(z + .02) - m.slice(z - .02) for z in np.unique(q[flat][:, :, 2].round(2))]
    return float(a[down & ~flat].sum() / 2) + sum(gap.area() for gap in gaps if not gap.offset(-BRIDGE / 2).is_empty())


def turn(m, group, deg):
    """A solid of the "cup", the "wheel", the "drive" or the "transfer" gear, after `deg` degrees of the cup's."""
    if group == "wheel": return m.rotate((0, 0, -deg * D.TURNS))
    if group == "cup": return place(level(m).rotate((0, 0, deg)))
    (x, y), (tx, ty, _) = drive_xy(), drive_at()[1]
    if group == "transfer": return m.translate((-tx, -ty, 0)).rotate((0, 0, deg * RING / DRIVE * SMALL / LARGE)).translate((tx, ty, 0))
    return place(level(m).translate((-x, -y, 0)).rotate((0, 0, -deg * RING / DRIVE)).translate((x, y, 0)))


GEARS = (("cup", "drive", RING), ("transfer", "drive", LARGE * RING * SMALL // (LARGE * SMALL)), ("transfer", "wheel", round(CROWN * D.TURNS)))


def checks():
    """Measures what would spoil a print or stop the machine: {sizes, overhangs, overlaps, clearances, gears}, and a list of what is wrong."""
    wrong, all_ = [], [(p.key + (f" {i + 1}" if i else ""), s, p.moves, p.drive) for p in parts() for i, s in enumerate([p.solid, *p.more])]
    rep = {"parts": {}, "clearance_mm": {}, "gear_play_mm": {}}
    for p in parts():
        m = printed(p); s = size(m, 1); hang = overhang(m); rep["parts"][p.key] = {"size_mm": s, "overhang_mm2": round(hang)}
        if max(s) > BED: wrong.append(f"{p.key}: {s} is more than the printer takes")
        if (n := len(m.decompose())) != 1: wrong.append(f"{p.key}: {n} solids, not one")
        if hang > 200: wrong.append(f"{p.key}: {hang:.0f} mm2 of overhang")
    boxes = [np.array(s.bounding_box()) for _, s, _, _ in all_]
    for i, (a, A, _, d) in enumerate(all_):
        for j in range(i):
            if {d, all_[j][3]} == {"crank", "motor"}: continue                         # never in one machine
            if (boxes[i][:3] < boxes[j][3:]).all() and (boxes[j][:3] < boxes[i][3:]).all() and (v := (A ^ all_[j][1]).volume()) > .5: wrong.append(f"{a} and {all_[j][0]} overlap by {v:.1f} mm3")
    groups = {g: [(s, d) for _, s, h, d in all_ if h == g] for g in ("cup", "wheel", "drive", "transfer")}; still = [(k, s, d) for k, s, g, d in all_ if not g]
    rides = {"cup": {"deck"}, "wheel": {"base", "cap"}, "drive": {"deck", "tower", "motor-head"}, "transfer": {"gear-arm", "cap 2"}}; once = {"cup": 72, "wheel": 60, "drive": 72, "transfer": 144}
    for g, solids in groups.items():                                                   # what turns, against what stands; each rides on one part
        gaps = {}
        for drive in sorted({d for _, d in solids if d}) or [""]:
            whole = add([s for s, d in solids if d in ("", drive)])
            for a in np.linspace(0, once[g], 12, endpoint=False):
                m = turn(whole, g, a)
                for k, s, d in still:
                    if not d or not drive or d == drive: gaps[k] = min(gaps.get(k, 9), m.min_gap(s, 3.0))
        k = min((k for k in gaps if k not in rides[g]), key=gaps.get); rep["clearance_mm"][g] = [k, round(gaps[k], 2)]
        if gaps[k] < .15: wrong.append(f"the {g} runs into {k}")
    for a, b, teeth in GEARS:
        A, B = (add([s for s, _ in groups[g]]) for g in (a, b)); at_ = [(turn(A, a, u), turn(B, b, u)) for u in np.linspace(0, 360 / teeth, 7)]
        play = [x.min_gap(y, 2) for x, y in at_]; rep["gear_play_mm"][f"{a}-{b}"] = [round(min(play), 2), round(max(play), 2)]
        if min(play) < .05 or max(play) > .5: wrong.append(f"the gears between {a} and {b} have {min(play):.2f} to {max(play):.2f} mm of play")
    return rep, wrong


if __name__ == "__main__":
    rep, wrong = checks()
    for p in parts():
        r = rep["parts"][p.key]
        print(f"{p.key:14} {' x '.join(f'{v:.1f}' for v in r['size_mm']):24} {p.solid.volume() / 1000:7.1f} cm3  x{1 + len(p.more)}  overhang {r['overhang_mm2']} mm2")
    print("smallest gaps:", rep["clearance_mm"], "gears' play:", rep["gear_play_mm"])
    print("\n".join(wrong) or "all right")
    sys.exit(bool(wrong))

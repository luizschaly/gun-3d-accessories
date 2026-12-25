"""The cartridge sorter's printed parts: the pieces that touch a case (sorter.py) joined into solids, and what holds and turns them.

parts() makes every part as it stands in the machine, the crank at its start: a slot of the cup at the top of the deck, a pocket of
the wheel PHASE past the landing. Each has a print pose that fits a 256 mm printer and needs no supports. Nearly every screw is the
same, M3 x 12 countersunk, and cuts its own thread in the plastic; a joint's cutter goes into both of the parts it joins.

    python3 parts.py            # builds them all and checks them: sizes, one solid each, nothing overlaps, the gears mesh

Axes as in sorter.py: the machine's, or the cup's own (the functions that say so), which place() turns into the machine's.
"""
import functools
import json
import math
import sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from manifold3d import CrossSection, Manifold

import sorter as D
from sorter import (BASE_Z, CHUTE_END, CHUTE_T, DECK_T, DOOR_TOP, FLOOR_T, GLIDE, HOLE_R, HOLE_X, LIP, MIDDLE, POST_W, POSTS, RAIL, SHELF, SINK,
                    SPINE, STATIONS, TILT, at, in_post)

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "products" / "cartridge-inserts" / "generator"))
from geometry import add, circle, ext, hexagon, poly, rect, size, text2d          # noqa: E402

BED = 256.0                                                          # the printer: a cube of this
HOLE, FREE, HEAD, CONE_H = 2.8, 3.4, 6.4, 1.6                        # M3: the hole it cuts its thread in, one it passes, its head and that one's cone
NUT, NUT_H = 5.8, 2.6                                                # its nut's trap: across flats, height
AXLE, FLAT, PLAY = 8.0, 6.2, 0.2                                     # the wheel's axle: radius, its flat's distance from the middle; play all round
MODULE, CUP_TEETH, CRANK_TEETH, SHIFT, FACE = 2.0, 109, 10, 0.45, (-SINK, 8.4)    # the cup's ring gear and the crank's pinion
CRANK_X = MODULE * (CUP_TEETH + CRANK_TEETH) / 2                     # the crank stands on the deck this far from the cup's axis, at bearing 90
BEVEL, APEX, CONE = 20, 57.134, (35.35, 48.3)                        # two bevel gears, one to one, tie the wheel to the cup: teeth; how far under the
#                                                                      deck the two axes meet; the gears' ends from there, along either axis
DECK_OUT, ARM_OUT, TOWER_R = 112.0, 21.0, 16.8                       # the deck's edge, its arm's round end under the crank, the tower's screws
SHAFT, ARM_Z, ARM_R = 6.0, (79.0, 86.0), 45.0                        # the crank: its shaft's radius, its arm's heights, the knob's distance
PIN_R, PINS = 38.0, 5                                                # pins between the wheel's plates
FOOT = (68.0, 104.0)                                                 # a post's foot
DECK_POSTS = {2: (98.0, 122.0), 3: (78.0, 97.0), 4: (78.0, 97.0), 5: (80.0, 94.0)}      # the posts that carry the deck: their heads' radii
DECK_SCREWS = ((2, 105.0, 2.6), (2, 117.0, 2.6), (3, 91.0, 1.2), (4, 91.0, -0.8), (5, 88.0, -2.5))        # post, radius, across it
FLANGE = ((-34.0, 100.0), (34.0, 100.0), (-33.0, 78.0), (24.0, 73.5))             # the deck's screws into the chute, in the cup's axes
BOSSES = ((76.5, -17.0), (76.5, 11.0))                               # the chute's screws into the landing's wall: radius, bearing
LEAF_FOOT, CLAMP = 4.0, (3.5, 13.0)                                  # the door's thick end under the chute's wall; its block outside: thickness, height
CAP = (11.0, 3.0)                                                    # a wide washer, used four times: radius, thickness
HEAD_TOP = D.BOSS[2] - CAP[1]                                        # the top of the drive's head in the cup: the cap on it lies flush
BLADE_HOLE = 76.3                                                    # the blades' screws: radius
WEB = (28.0, 3.0)                                                    # a web under the leaning chute, so that it stands on the bed: how far in, thickness
LOW = -SINK - GLIDE                                                  # the deck's top beside the rail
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


def turned(m, b):
    """Turned about z so that what was at bearing 0 is at b."""
    return m.rotate((0, 0, -b))


def screw(free, length=12.0, sink=0.0):
    """The hole of a countersunk M3 that points down, its head flush with z = 0 or sunk below it: clear as far as `free`, then for the thread."""
    free = max(free, sink + CONE_H)
    return add([cyl(HEAD / 2, -sink, 30, seg=32), cyl(FREE / 2, -sink - CONE_H, -sink + .01, r1=HEAD / 2, seg=32),
                cyl(FREE / 2, -free, -sink, seg=32), cyl(HOLE / 2, -sink - length - .6, -sink, seg=24)])


# ================================================================ the joints: one cutter for both parts
def deck_to_chute():
    return add([screw(DECK_T, sink=.2).translate((x, y, 0)) for x, y in FLANGE])


def deck_to_posts():
    cut = []
    for k, r, t in DECK_SCREWS:                                                        # the point of the post under the deck, in the cup's axes
        x, y = at(r, POSTS[k]) + t * D.ahead(POSTS[k]); cut.append(screw(DECK_T, sink=.2).translate((x, (y - MIDDLE[1]) / D._C - DECK_T, 0)))
    return add(cut)


def tower_to_deck():
    return add([screw(DECK_T).rotate((180, 0, 0)).translate((CRANK_X + TOWER_R * math.cos(a), TOWER_R * math.sin(a), -DECK_T)) for a in np.radians((-75, 0, 75))])


def chute_to_landing():
    return add([screw(3).translate((*at(r, b), CHUTE_END + 3)) for r, b in BOSSES])


def door_to_chute():
    x = HOLE_X[0] + D.PLATE_T + .1 + CLAMP[0]
    return add([screw(CLAMP[0]).rotate((0, 90, 0)).translate((x, 74, DOOR_TOP + LEAF_FOOT + h)) for h in (3.6, 9.6)])


def landing_to_posts():
    side = lambda k, s, z: turned(screw(4.1).rotate((0, 90 * s, 0)).translate((s * (POST_W / 2 + 4.1), SPINE[1] - 4, z)), POSTS[k])        # noqa: E731
    return add([side(k, s, z) for k, s in ((7, 1), (0, -1)) for z in (12, 42)])


def base_to_posts():
    return add([screw(D.ARM_T).rotate((180, 0, 0)).translate((*at(r, b), BASE_Z)) for b in POSTS for r in (FOOT[0] + 5, FOOT[1] - 5)])


def base_to_axle():
    return screw(4).rotate((180, 0, 0)).translate((0, 0, BASE_Z))


# ================================================================ gears
def tooth(z, shift, backlash):
    """Half a tooth of an involute gear (20 degrees; z may be a fraction): heights over the pitch circle and half its angle there, root to tip."""
    alpha = math.radians(20); pitch = MODULE * z / 2; base = pitch * math.cos(alpha); inv = lambda a: math.tan(a) - a          # noqa: E731
    low, high = pitch + MODULE * (shift - 1.25), pitch + MODULE * (shift + 1)
    half = lambda r: (math.pi / 2 + 2 * shift * math.tan(alpha)) / z + inv(alpha) - inv(math.acos(min(1.0, base / r))) - backlash / 2 / pitch          # noqa: E731
    flank = [(float(r) - pitch, half(r)) for r in np.linspace(max(low, base), high, 7)]
    return ([(low - pitch, flank[0][1])] if low < base else []) + flank


def gear2d(z, half, spread=1.0):
    """The outline of z such teeth, one of them at bearing 0; spread: a bevel gear's teeth, seen along its axis, are higher and wider."""
    out = []
    for k in range(z):
        for h, a in [(h, -a) for h, a in half] + half[::-1]:
            r, t = MODULE * z / 2 + h * spread, 2 * math.pi * k / z + a * spread; out.append((r * math.sin(t), r * math.cos(t)))
    return poly(out)


def bevel(foot=0.0):
    """A bevel gear on its axis, the point where the axes meet at z = 0, a tooth at bearing 0; its teeth run out under its small end over `foot`."""
    s = 1 / math.cos(math.radians(TILT / 2)); flank = tooth(BEVEL * s, 0, .3); outline = gear2d(BEVEL, flank, s); lo, hi = CONE; f = lo / hi
    down = lambda cs, z, h, k: Manifold.extrude(cs, h, 0, 0, (k, k)).mirror((0, 0, 1)).translate((0, 0, z))          # noqa: E731
    m = down(outline, hi, hi - lo, f); tip = (MODULE * BEVEL / 2 + flank[-1][0] * s) * f
    return m + down(outline.scale((f, f)), lo + .01, foot, 1 - foot / tip) if foot else m


# ================================================================ the cup and its drive (in the cup's axes)
def five(r):
    return poly([at(r, 72 * k) for k in range(5)])


def cup():
    ring = lambda q: poly([at(q / math.cos(math.pi / D.SLOTS), 36 * k + 18) for k in range(D.SLOTS)])                   # noqa: E731
    q, h, w = D.OUTER + D.CUP_WALL, D.CUP_H, 1.2
    gear = gear2d(CUP_TEETH, tooth(CUP_TEETH, -SHIFT, .25)).rotate(-90 - 180 / CUP_TEETH)      # a gap where the crank has a tooth
    bead = Manifold.batch_hull([ext(ring(q), h - 5, h - 4.9), ext(ring(q + w), h - 5 + w, h)]) - ext(ring(D.OUTER), h - 6, h + 1)
    m = solid(D.cup_pieces()) + ext(gear - circle(q - .5, seg=SEG), *FACE) + bead
    m = m + ext(m.slice(GLIDE + .1), -SINK, GLIDE + .15) - ext(annulus(RAIL[0] - GLIDE, RAIL[1] + GLIDE), -SINK - 1, GLIDE)      # clear of the rail
    return m - ext(five(9.5 + PLAY), -9, 99) - cyl(CAP[0] + PLAY, HEAD_TOP - .05, 99)


def drive():
    """Under the deck: a bevel gear, the shoulder that turns under it, the journal through it, a five-sided head up through the cup."""
    top = CONE[1] - APEX
    m = turned(bevel(), 180 / BEVEL).translate((0, 0, -APEX)) + cyl(13, top - .5, -DECK_T - .2) + cyl(10, -DECK_T - .3, -SINK - .1) + ext(five(9.5), -SINK - .2, HEAD_TOP)
    dots = add([cyl(.9, -30, CONE[0] - APEX + .8, *at(10.8, 36 * k), seg=16) for k in range(10)])        # by every second gap: see wheel()
    return m - dots - screw(CAP[1]).translate((0, 0, HEAD_TOP + CAP[1]))


# ================================================================ the deck and the crank (in the cup's axes)
def deck():
    """Only the rail the cases slide on and the crank's arm reach up to z = 0; under the cup it is lower, but for the ring the cup turns on."""
    arm = CrossSection.batch_hull([circle(ARM_OUT, CRANK_X, 0), circle(50, 55, 0)]) - circle(107, seg=2 * SEG)
    m = solid(D.deck_pieces()["deck"]) + ext(annulus(107, DECK_OUT) + arm + circle(70.5, seg=2 * SEG), -DECK_T, 0)
    m = m - ext(annulus(RAIL[1], DECK_OUT + .2) + circle(RAIL[0], seg=2 * SEG), LOW, 9)
    m = m + ext(annulus(74, 81), LOW - .5, -SINK) + cyl(4, -1, 8, CRANK_X, seg=48)      # what the cup turns on, and the crank's pin
    return m - cyl(10.25, -9, 9) - deck_to_chute() - deck_to_posts() - tower_to_deck()


def crank_shaft():
    """The pinion, on the deck's pin; the shaft up through the tower; six sides for the arm."""
    pinion = gear2d(CRANK_TEETH, tooth(CRANK_TEETH, SHIFT, .25)).rotate(90)            # a tooth towards the cup
    m = ext(pinion, .5, 8.8) + cyl(9.2, 8.7, 11.9, r1=SHAFT) + cyl(SHAFT, 8, ARM_Z[0] - 1.9) + ext(hexagon(10), ARM_Z[0] - 2, ARM_Z[1] + .05)
    return (m - cyl(4 + PLAY, 0, 8.4, seg=48) - cyl(4 + PLAY, 8.39, 12.4, r1=.2, seg=48)).translate((CRANK_X, 0, 0)) - arm_to_shaft()


def arm_to_shaft():
    return screw(CAP[1]).translate((CRANK_X, 0, ARM_Z[1] + .05 + CAP[1]))


def tower():
    """Stands on the deck round the crank's shaft, open towards the cup's gear."""
    top = ARM_Z[0] - 1.2
    m = cyl(18.2, 0, 14) + cyl(18.2, 14, 20.3, r1=12) + cyl(12, 20.2, top)
    for a in np.radians((-75, 0, 75)): m = m + cyl(4, 0, 12, TOWER_R * math.cos(a), TOWER_R * math.sin(a), seg=32)
    m = m - cyl(13.9, -1, 9.6) - cyl(13.9, 9.59, 9.6 + 7.4, r1=6.5) - cyl(SHAFT + .25, 0, top + 1)
    m = m.translate((CRANK_X, 0, 0)) - cyl(112.2, -1, 9.6, seg=2 * SEG) - cyl(112.2, 9.59, 15.2, r1=106.6, seg=2 * SEG) - cyl(106.6, 15, top + 1, seg=2 * SEG)
    return m - tower_to_deck()


def crank_arm():
    z0, z1 = ARM_Z
    m = Manifold.batch_hull([cyl(11, z0, z1), cyl(8, z0, z1, ARM_R)]) + cyl(4, z1 - 1, z1 + 26, ARM_R, seg=48) - ext(hexagon(10.3), z0 - 1, z1 + 1)
    return m.translate((CRANK_X, 0, 0)) - knob_to_arm()


def knob_to_arm():
    return screw(CAP[1]).translate((CRANK_X + ARM_R, 0, ARM_Z[1] + 26 + CAP[1]))


def knob():
    z = ARM_Z[1] + .2
    m = Manifold.revolve(poly([(0, z), (10, z), (13, z + 3), (14, z + 14), (13.4, z + 25.4), (12.8, z + 28.8), (0, z + 28.8)]), SEG)
    return (m - cyl(4.3, 0, 200, seg=48) - cyl(CAP[0] + .3, z + 25.5, 200)).translate((CRANK_X + ARM_R, 0, 0))


def cap(z):
    """The washer: it holds the wheel on its axle, the cup on its drive, the arm on the crank's shaft, the knob on the arm."""
    return cyl(CAP[0], z, z + CAP[1]) - screw(CAP[1]).translate((0, 0, z + CAP[1]))


# ================================================================ the chute, its door, the landing's wall (in the machine's axes)
def below_deck():
    return place(Manifold.cube((900, 900, 900), True).translate((0, 0, -450 - DECK_T)))


def chute():
    p = D.chute_pieces(); x0 = HOLE_X[0]; g = CHUTE_T; z = CHUTE_END; top = DOOR_TOP + LEAF_FOOT; line = D.chute_line(); mouth = line[-1]
    point = lambda x, s, h: (x, *(s[0] + h * np.array([-s[1][1], s[1][0]])))           # noqa: E731
    channel = solid([[point(x, s, h) for s in (a, b) for x in (x0 - s[2], x0) for h in (-s[3], s[4])] for a, b in zip(line, line[1:])])
    m = solid(p["floor"] + p["roof"] + p["side"] + p["plate"] + p["door"]) - block(x0, 0, 0, x0 + 40, 200, top)          # below: the door
    # the hole's round lip, up through the deck, and a flange under the deck
    r0, r1 = HOLE_R; window = rect(x0 - 1, 60, x0 + LIP - .25, 120)
    lip = solid(D.deck_pieces()["lip"]) ^ (ext(annulus(r0 + .25, r1 - .25) ^ window, -DECK_T - 1, LOW + .1) + ext(annulus(*RAIL) ^ window, LOW, 5)
                                           + block(-60, 0, -60, 60, 130, -DECK_T - .1))
    flange = ext(CrossSection.batch_hull([circle(5.2, x, y, 32) for x, y in FLANGE]), -DECK_T - 4, -DECK_T - .1)
    flange = flange + add([cyl(5.2, -DECK_T - 9, -DECK_T - .1, x, y, seg=32) for x, y in FLANGE])
    m = m + place(lip.translate((0, 0, -.15)) + flange - deck_to_chute())
    # its foot on the landing's wall, a web up its back, one under its lean
    y0, y1 = 60 - mouth[3] - g, 60 + mouth[4] + g; x1 = x0 - mouth[2] - g; boss = [cyl(5.5, z, z + 3, *at(r, b), seg=48) for r, b in BOSSES]
    m = m + (Manifold.batch_hull([*boss, block(x1, y1 - 2, z, x0, y1, z + 3)]) - block(x0, 0, 0, x0 + 60, y1 + .4, 200)) + Manifold.batch_hull([boss[0], block(x1, y1 - 1, z, x1 + 3, y1, z + 26)])
    under = [point(0, s, -s[3] - 1)[1:] for s in line]; under = [q for q in under if q[0] > WEB[0]]
    m = m + block(x1, WEB[0], z, x0, y0 + 1, z + 3) + across(0, [(WEB[0], z), (WEB[0], under[0][1] - 1), *under, (y0 + 1, z)], *(np.array((-.5, .5)) * WEB[1] + x1 + 4))
    # where the door is screwed on
    ear = lambda y, z0, z1: block(x0 - 10, 58, z0, x0 + D.PLATE_T, y, z1)              # noqa: E731
    m = m + (Manifold.batch_hull([ear(78.5, top, top + CLAMP[1]), ear(68, top - 11, top)]) - block(x0, 0, 0, x0 + 40, 200, top))
    m = m - Manifold.hull_points(np.array([(x0 + a, y, top + h) for y in (0, 90) for a, h in ((0, -.1), (D.PLATE_T + .1, -.1), (D.PLATE_T + .1, D.PLATE_T))]))
    return m - channel - door_to_chute() - chute_to_landing()


def door():
    """A springy leaf with a block at its top. Printed on its edge, so that its lines run along the leaf."""
    x0, x1, t = HOLE_X[0], HOLE_X[0] + D.PLATE_T + .1, D.DOOR_T; z0, z1 = CHUTE_END, DOOR_TOP; mouth = D.chute_line()[-1]; out, high = CLAMP
    y0, y1 = 60 - mouth[3] - CHUTE_T, 60 + mouth[4] + CHUTE_T; top = z1 + LEAF_FOOT
    side = [(x0, z0), (x0 + t, z0), (x0 + t, z1 - 2), (x0 + 3, z1), (x1 + out, z1), (x1 + out, top + high), (x1, top + high), (x1, top - .2), (x0, top - .2)]
    m = Manifold.extrude(poly(side), y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0)) + block(x1, y1 - 1, top, x1 + out, 78.5, top + high)
    return m - door_to_chute()


def landing():
    """The wall round the landing, with an ear for the post on either side and two bosses for the chute."""
    b0, b1, r0, r1, top = D.SHELL; w = POST_W / 2; round_ = lambda r: cyl(r, -20, 90, seg=2 * SEG)          # noqa: E731
    m = solid(D.shell_pieces())
    for r, b in BOSSES: m = m + Manifold.batch_hull([cyl(5.5, top - 12, top, *at(r, b), seg=48), beam(b, r1 - 2, r1 - .5, top - 28, top, -4, 4)])
    for k, s in ((7, 1), (0, -1)): m = m + (beam(POSTS[k], r0, SPINE[1], -FLOOR_T, top, *sorted((s * (w + .1), s * (w + 4.1)))) - round_(r0 + .3))
    m = m - (cyl(r0, top - 1.4, top, r1=r0 + 1.4, seg=2 * SEG) ^ solid([D.slab([(0, 0), at(200, b0 - 9), at(200, 0), at(200, b1 + 9)], 0, 90)]))          # its edge: no ledge
    return m - landing_to_posts() - chute_to_landing()


# ================================================================ the wheel (in its own axes, a pocket at bearing 0) and its axle
def wheel(k):
    walls, rounds = D.wheel_pieces()[k]; z0, z1 = D.BANDS[k][:2]; pins = lambda a, b, r: add([cyl(r, a, b, *at(PIN_R, 72 * i), seg=32) for i in range(PINS)])      # noqa: E731
    m = solid(walls) + add([cyl(r, a, b, seg=2 * SEG) for r, a, b in rounds])
    if k + 1 < len(D.BANDS): top = D.BANDS[k + 1][0]; m = m + pins(top - .5, top + 2.4, 2.8)
    else:                                                                              # the top plate drives the wheel
        meet = MIDDLE[2] - APEX * D._C
        m = m + cyl(24, z1 - .1, z1 + 11.4, r1=12.5) + cyl(12.5, z1 - .1, meet + CONE[0] + .5) + turned(bevel(4.0), 8).translate((0, 0, meet))
        m = m - add([cyl(.9, meet + CONE[1] - .8, 200, *at(19, 8 + 36 * i), seg=16) for i in range(10)])        # a dot on every second tooth:
    if k: m = m - pins(z0 - 1, z0 + 3, 3.0)                                            # they go into the marked gaps of the cup's gear, or
    return m - cyl(AXLE + PLAY, -20, 200)                                              # the wheel would be half a pocket off


def round_flat(r, flat):
    return circle(r, seg=SEG) ^ rect(-r - 1, -flat, r + 1, r + 1)


def axle_top():
    return MIDDLE[2] - APEX * D._C + CONE[1] + .3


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
    """One of the eight: what the cases touch (sorter.py), its foot, a brace under its pad, its head under the deck, the screw holes, its number."""
    b, z, w = POSTS[k], BASE_Z + D.ARM_T, POST_W / 2; r0, r1 = SPINE; flat = lambda outline: across(b, outline, -w, w)          # noqa: E731
    pad = D.PAD_Z - D.PAD_T
    m = solid(D.post_pieces(k)) + flat([(FOOT[0], z), (FOOT[1], z), (FOOT[1], z + 6), (r1, z + 16), (r0, z + 16), (FOOT[0], z + 6)])
    m = m + flat([(r0 - 12, pad + .1), (r0 + 1, pad + .1), (r0 + 1, pad - 13)])
    if k in DECK_POSTS:
        a, c = DECK_POSTS[k]; u0, u1 = D.OUTSIDE if k == 2 else SPINE; top = lambda r: D.under_deck(*at(r, b)); far = 14          # noqa: E731
        m = m + flat([(u0, D.SIDE_Z - 12 if k == 2 else 0), (u1, D.SIDE_Z - 12 if k == 2 else 0), (u1, top(u1) + far), (u0, top(u0) + far)])
        m = m + flat([(a, top(a) + far), (c, top(c) + far), (c, top(c) - 8), (u1, top(c) - 8 - (c - u1)), (u0, top(a) - 8 - (u0 - a)), (a, top(a) - 8)])
        m = (m ^ below_deck()) - place(deck_to_posts())
    if k:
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
    known = json.loads((ROOT / "calibers.json").read_text())["calibers"]
    return {**{c["id"]: c["label"] for c in known}, "again": "ONCE MORE", "catch": "MISSED"}


def box(k):
    """The box between two posts, with a grip and its caliber on the outside."""
    b, r, top = D.box_middle(k), D.box_out(k), D.BOX_TOP if k else D.HIGH_BOX[2]
    word = Manifold.extrude(text2d(labels()[D.BOXES[k]], 10.0, max_w=60.0), 2).rotate((90, 0, 0)).rotate((0, 0, 180)).translate((0, r - .6, BASE_Z + 20))
    return solid(D.box_pieces(k)) + across(b, [(r - 1, top - 10.6), (r + 8, top - 1.6), (r + 8, top), (r - 1, top)], -17, 17) - turned(word, b)


def side_box():
    x, z, low = 103.0, D.SIDE_Z, -32.0; top = D.under_deck(x, low, D.SIDE_GAP)
    grip = Manifold.extrude(poly([(x - 1, top - 10.6), (x + 8, top - 1.6), (x + 8, top), (x - 1, top)]), 24).rotate((90, 0, 0))
    word = Manifold.extrude(text2d(labels()["22-lr"], 7.0), 2).rotate((90, 0, 0)).rotate((0, 0, 90)).translate((x - .6, -11, z + 7))
    return solid(D.side_box_pieces()) + grip - word


# ================================================================ the list
@dataclass
class Part:
    key: str
    name: str
    solid: Manifold                                                  # as it stands in the machine
    pose: object = lambda m: m                                       # how it is printed: a function of the solid
    material: str = "PLA"
    moves: str = ""                                                  # with the "cup", the "wheel" or the "crank"
    more: list = field(default_factory=list)                         # the same print again: where the other copies stand


def top_side(k):
    """A post is printed lying down: which of its sides is on top (1: that of the lower bearings)."""
    return 1 if k == 2 else -1


def on_side(k):
    return lambda m: m.rotate((0, 0, POSTS[k] - 90)).rotate((90 * top_side(k), 0, 0))


@functools.cache
def parts():
    out = []; new = lambda *a, **k: out.append(Part(*a, **k))        # noqa: E731
    new("cup", "Cup", place(cup()), level, moves="cup")
    new("cup-drive", "Cup's drive", place(drive()), level, "PETG", "cup")
    new("deck", "Deck", place(deck()), level)
    new("chute", "Chute", chute())
    new("door", "Chute's door", door(), lambda m: m.rotate((90, 0, 0)), "PETG")
    new("landing", "Landing's wall", landing())
    for k in range(len(D.BANDS)): new(f"wheel-{k + 1}", f"Wheel, plate {k + 1}", turned(wheel(k), D.PHASE), moves="wheel")
    new("axle", "Wheel's axle", axle(), lambda m: m.rotate((90, 0, 0)))
    new("base", "Base", base())
    for k in range(len(POSTS)): new(f"post-{k + 1}", f"Post {k + 1}", post(k), on_side(k))
    plain, fine = ([k for k, s in enumerate(STATIONS) if (s[3] > 3) == f] for f in (False, True))
    new("blade", "Blade", blade(plain[0]), more=[blade(k) for k in plain[1:]])
    new("blade-fine", "Fine blade", blade(fine[0]), more=[blade(k) for k in fine[1:]])
    new("thumb-wheel", "Thumb wheel", thumb(fine[0]), more=[thumb(k) for k in fine[1:]])
    for k, b in enumerate(D.BOXES): new(f"box-{b}", f"Box, {labels()[b]}", box(k))
    new("box-side", "Side box, .22 LR", side_box())
    new("tower", "Crank's tower", place(tower()), level)
    new("crank-shaft", "Crank's shaft", place(crank_shaft()), level, "PETG", "crank")
    new("crank-arm", "Crank's arm", place(crank_arm()), level, moves="crank")
    new("knob", "Knob", place(knob()), level, moves="crank")
    new("cap", "Cap", cap(axle_top()), more=[place(m) for m in (cap(HEAD_TOP), cap(ARM_Z[1] + .05).translate((CRANK_X, 0, 0)), cap(ARM_Z[1] + 26).translate((CRANK_X + ARM_R, 0, 0)))])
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
    """A solid of the "cup", the "wheel" or the "crank", after `deg` degrees of the cup's."""
    if group == "wheel": return m.rotate((0, 0, -deg))
    if group == "cup": return place(level(m).rotate((0, 0, deg)))
    return place(level(m).translate((-CRANK_X, 0, 0)).rotate((0, 0, -deg * CUP_TEETH / CRANK_TEETH)).translate((CRANK_X, 0, 0)))


def checks():
    """Measures what would spoil a print or stop the machine: {sizes, overhangs, overlaps, clearances, gears}, and a list of what is wrong."""
    wrong, all_ = [], [(p.key + (f" {i + 1}" if i else ""), s, p.moves) for p in parts() for i, s in enumerate([p.solid, *p.more])]
    rep = {"parts": {}, "overlaps": [], "clearance_mm": {}, "gear_play_mm": {}}
    for p in parts():
        m = printed(p); s = size(m, 1); hang = overhang(m); rep["parts"][p.key] = {"size_mm": s, "overhang_mm2": round(hang)}
        if max(s) > BED: wrong.append(f"{p.key}: {s} is more than the printer takes")
        if len(m.decompose()) != 1: wrong.append(f"{p.key}: not one solid")
        if hang > 150: wrong.append(f"{p.key}: {hang:.0f} mm2 of overhang")
    caps = {f"cap {i}": g for i, g in ((2, "cup"), (3, "crank"), (4, "crank"))}        # the caps turn with what they hold
    all_ = [(k, s, caps.get(k, g)) for k, s, g in all_]; boxes = [np.array(s.bounding_box()) for _, s, _ in all_]
    for i, (a, A, _) in enumerate(all_):
        for j in range(i):
            if (boxes[i][:3] < boxes[j][3:]).all() and (boxes[j][:3] < boxes[i][3:]).all() and (v := (A ^ all_[j][1]).volume()) > .5: wrong.append(f"{a} and {all_[j][0]} overlap by {v:.1f} mm3")
    groups = {g: [s for _, s, h in all_ if h == g] for g in ("cup", "wheel", "crank")}; still = [(k, s) for k, s, g in all_ if not g]
    for g, solids in groups.items():                                                   # what turns, against what stands, over one pocket (the crank: one turn)
        whole = add(solids); full = 360 * CRANK_TEETH / CUP_TEETH if g == "crank" else 36; gaps = {}
        for a in np.linspace(0, full, 12, endpoint=False):
            m = turn(whole, g, a)
            for k, s in still: gaps[k] = min(gaps.get(k, 9), m.min_gap(s, 3.0))
        touch = {"cup": {"deck"}, "wheel": {"base"}, "crank": {"deck"}}[g]              # each rides on this one
        k = min((k for k in gaps if k not in touch), key=gaps.get); rep["clearance_mm"][g] = [k, round(gaps[k], 2)]
        if gaps[k] < .15: wrong.append(f"the {g} runs into {k}")
    for a, b, tooth_ in (("cup", "wheel", 360 / BEVEL), ("cup", "crank", 360 / CUP_TEETH)):
        A, B = add(groups[a]), add(groups[b]); at_ = [(turn(A, a, u), turn(B, b, u)) for u in np.linspace(0, tooth_, 7)]
        play = [x.min_gap(y, 2) for x, y in at_]; rep["gear_play_mm"][f"{a}-{b}"] = [round(min(play), 2), round(max(play), 2)]
        if min(play) < .1 or max(play) > .5: wrong.append(f"the gears between {a} and {b} have {min(play):.2f} to {max(play):.2f} mm of play")
    return rep, wrong


if __name__ == "__main__":
    rep, wrong = checks()
    for p in parts():
        r = rep["parts"][p.key]
        print(f"{p.key:14} {' x '.join(f'{v:.1f}' for v in r['size_mm']):24} {p.solid.volume() / 1000:7.1f} cm3  x{1 + len(p.more)}  overhang {r['overhang_mm2']} mm2")
    print("smallest gaps:", rep["clearance_mm"], "gears' play:", rep["gear_play_mm"])
    print("\n".join(wrong) or "all right")
    sys.exit(bool(wrong))

"""The cartridge sorter, v3: its design, as the shapes a case touches. The physics test (simulation/sorter_sim.py) runs on them and
parts.py makes the printed parts from them.

A hand-cranked machine that sorts fired, empty cases by height, standing up:
  the cup      leans back 45 degrees on a fixed deck and turns. The pile lies in its lower side; each of its ten slots picks up
               one case, lying down, and carries it over the top on a rail. What lies second in a slot rolls out of it on the way
               up: there the slot has no inner wall.
  the slit     in the deck, under the slots' rear end: a .22 is thin enough to drop through it, into its own box.
  the chute    the slot passes a hole with a round lip; the case tips over it, slides down a bend and falls, standing, into
  the wheel    whose ten pockets hold one standing case each. The cup and the wheel turn one to one, by two bevel gears. The chute's
               last part is a springy door, for a case that is still in it when its pocket moves on.
  the blades   the head hitters: fixed, one after another round the wheel, each lower than the one before. They reach into the wheel
               between its plates, and their edge, a spiral, pushes out by its top every case that is too tall to pass under.
  the boxes    under the wheel's rim, one per blade, and one under the landing for a case that misses its pocket.
9mm and .38 TPC differ by 1 mm in height and nothing else: those two blades stand on thumb wheels, .05 mm a mark.

The parts that touch a case are made of convex pieces (points, whose hull is the piece). The test drops its cases on
exactly those; the printed part is their union, plus what no case touches (sockets, gears, feet), less the screw holes.

Axes: the wheel turns about z, its floor is at z = 0 and the user stands at -y. A bearing is an angle seen from above, clockwise
from the back (+y): the cases land at 0 and travel up the bearings, past the blades. The cup and its deck have their own axes:
x the same, y uphill, z out of the deck, 0 at its top face; there the slots travel down the bearings: up the right side, over the
top at 0. Millimetres.
"""
import math

import numpy as np

# ---------------------------------------------------------------- the cup, on its deck
TILT, MIDDLE = 45.0, (0.0, -40.4, 88.0)              # the deck's slope, and the middle of its top face
SLOTS, POCKETS = 10, 10                              # slots of the cup, pockets of the wheel
SLOT_R, SLOT_W, SLOT_L, DEEP = 91.0, 13.0, 55.0, 3.6     # a slot: its middle's distance from the axis, width, length, depth
INNER, OUTER = SLOT_R - SLOT_W / 2, SLOT_R + SLOT_W / 2
STEP, STEP_X, STEP_RUN = 0.2, (18.7, 49.5), 18.0     # the slot has no inner wall between these distances from its rear end, just behind a first 9mm:
#                                                      the cup's floor stands this little over the rail there, and rises over this length, so a second
#                                                      case rolls out. In the test 0 to 0.3 works; at -0.15 and at 0.45 cases jam
RAIL, SINK = (85.4, 98.0), 0.8                       # the track is a rail on the deck, between these radii; beside it the cup reaches this far down
ROOF, LEAD, GLIDE = 5.0, 1.2, 0.4                    # ridge of the paddles between slots; chamfer of their edges; the cup's air over the deck
CUP_H, CUP_WALL = 75.0, 2.0
BOSS = (27.0, 13.5, 12.6)                             # a low cone in the cup's middle, over its drive: radii at its foot and top, its height
DECK_R, DECK_IN, DECK_T = 107.5, 60.0, 5.0            # no case comes further in than this
HOLE_X, HOLE_R = (8.0, -28.0), (83.0, 102.0)         # the hole: where a slot reaches it and ends it, inner and outer radius
LIP, LIP_B = 20.0, 20.0                              # its first edge is round, or the cases would tumble: the radius; the bearing where it begins
SLIT, SLIT_R, SLIT_W = (82.0, 60.0, 49.0), 91.5, 8.8 # the .22s' slit: its first bearing, where it starts to narrow and ends; its middle, its width.
#                                                      It lies under the rear end of the slots, which are straight: their wall there is further out
CROSS, CROSS_R, CROSS_W = (41.0, 29.0), (84.0, 101.5), 8.4      # then slots across the track, for a .22 that lies across, and
RAMP = (3.0, 6.0)                                    # the ramp out of each: depth, degrees.
#                                                      Slit and slots never meet: where they did, a 9mm could drop through standing up
# ---------------------------------------------------------------- the chute: straight out of the slot, a bend, a tube
CHUTE_OUT, CHUTE_BEND, CHUTE_END, CHUTE_T, PLATE_T = 20.0, 75.0, 54.0, 2.5, 3.0
DOOR_TOP, DOOR_T = 95.0, 0.8                         # a springy door in the chute's flat side, down to the wheel: a thin leaf that gives way
#                                                      when a pocket leaves with a case still standing higher than the wheel
WINDOW = (1.0, 6.0, 16, 44, 52)                      # a slit in its back, to push a jammed case UP with a skewer (down, it wedges tighter):
#                                                      from and to across the machine, then where along the way it begins, starts to close, ends
CHUTE_W = ((4, 36), (22.7, 32), (49, 17))            # its width at these distances along its way, from its flat side: first wider than a .357 is
#                                                      long, for a .308 that still leans on the hole's edge. Then it narrows, at 30 degrees: a
#                                                      case that comes down lying flat, which is rare, can wedge there. Steeper, fewer of those
#                                                      do, but ordinary ones start to
CHUTE_LOW = ((4, 12), (8, 8), (41, 8.5), (79, 7.6))  # floor and roof, from the way's middle line. The tube is everywhere wider than a .22 is
CHUTE_HIGH = ((4, 11), (6, 9), (41, 9), (79, 8.6))   # long (15.6) and narrower than a .38 TPC (17.85): nothing can stand crosswise in it
# ---------------------------------------------------------------- the wheel: six plates, with the blades' slots between them
POCKET_R, POCKET_IN, RIM, FLOOR_T = 60.0, 53.5, 67.5, 4.0
HUB = POCKET_IN - 1.0                                # between the plates the pocket's inner wall steps back by this and no more, and each plate's edge
#                                                      is chamfered as much: a deeper gap lets a short case lean in, a ledge catches a falling one
BANDS = ((0.0, 5.3, 7.3, 1.2), (9.0, 16.0, 7.3, 2.0), (24.0, 26.8, 7.9, 1.5),       # the plates' walls: from, to, half the pocket's
         (30.4, 33.3, 8.0, 1.5), (36.9, 46.4, 8.1, 1.5), (50.1, 52.6, 8.4, 0.0))    # width, and the chamfer at the wall's top
PHASE = 10.0                                         # a pocket is this far past the landing as a slot is at the top
SHELL = (-26.0, 24.0, 68.8, 72.3, 54.0)              # a wall round the landing: its bearings, radii and top
# ---------------------------------------------------------------- the stations, in the order the cases pass them
# blade: its tip's bearing, the height of its underside, its thickness
STATIONS = (("308-win", 28.0, 47.2, 2.2), ("again", 71.0, 34.0, 2.2), ("357-mag", 114.0, 27.5, 2.2), ("45-acp", 157.0, 21.0, 2.2),
            ("9mm-luger", 200.0, 18.48, 4.5), ("38-tpc", 243.0, 16.7, 4.5), ("22-lr", 286.0, 6.0, 2.2))
BLADE_ARC, BLADE_IN, BLADE_EDGE = 34.0, HUB + .5, (POCKET_IN + .5, 78.0)      # the edge spirals outwards over the arc, from the pocket's inner wall
POST_AT = 42.0                                       # the blade's post, this far past its tip: also where its box ends
BASE_Z, BOX_TOP = -62.0, -10.0


def at(r, b):
    """The point at radius r, bearing b."""
    b = math.radians(b)
    return np.array([r * math.sin(b), r * math.cos(b)])


def ahead(b):
    """The direction in which the bearings grow, at bearing b."""
    b = math.radians(b)
    return np.array([math.cos(b), -math.sin(b)])


def layers(*rings):
    """A convex piece: outlines (x, y) at heights, as (z, outline), ..."""
    return np.array([(x, y, z) for z, ring in rings for x, y in ring], float)


def slab(outline, z0, z1):
    return layers((z0, outline), (z1, outline))


def ring(r0, r1, b0, b1, z0, z1, step=6.0, bow=False):
    """A ring's sector as pieces; bow: its inside no closer than r0 anywhere (a hollow round something that turns)."""
    n = max(1, math.ceil(abs(b1 - b0) / step - 1e-9)); b = np.linspace(b0, b1, n + 1)
    r = r0 / math.cos(math.radians((b1 - b0) / n / 2)) if bow else r0
    return [slab([at(r, u), at(r1, u), at(r1, v), at(r, v)], z0, z1) for u, v in zip(b, b[1:])]


_S, _C = math.sin(math.radians(TILT)), math.cos(math.radians(TILT))
UP = np.array([0.0, -_S, _C])                        # out of the deck


def world(p):
    """Points in the cup's axes, in the machine's."""
    p = np.asarray(p, float)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return np.stack([x + MIDDLE[0], y * _C - z * _S + MIDDLE[1], y * _S + z * _C + MIDDLE[2]], -1)


# ================================================================ what the cases touch
def cup_pieces(wall=CUP_WALL):
    """The cup, in its own axes, a slot's middle at bearing 0: the slots' inner walls, the roofed paddles between them, the outer wall
    (the test's is thicker outwards: a poured case could end up inside a thin one)."""
    half, tn, out = SLOT_L / 2, math.tan(math.pi / SLOTS), []
    for i in range(SLOTS):
        b, nxt = 36.0 * i, 36.0 * (i + 1)
        p = lambda q, t, b=b: at(q, b) + t * ahead(b)                    # noqa: E731  q from the axis, t along the slot, to its rear end
        side = lambda t, q: [p(abs(t) / tn, t), p(q, t), p(q, math.copysign(INNER * tn, t))]      # noqa: E731
        t0, t1 = half - STEP_X[0], half - STEP_X[1]
        for t in (t0, t1): out.append(layers((GLIDE, side(t, INNER)), (DEEP - LEAD, side(t, INNER)), (DEEP, side(t, INNER - LEAD))))
        edge = [(t, math.sqrt((RAIL[0] - GLIDE) ** 2 - t * t)) for t in np.linspace(t0, t1, 8)]       # as far as the rail
        step = lambda q: [(0, 0), p(abs(t0) / tn, t0), *(p(min(q, e), t) for t, e in edge), p(abs(t1) / tn, t1)]      # noqa: E731
        out.append(layers((-SINK, step(INNER)), (STEP, step(INNER)), (DEEP, step(INNER - STEP_RUN))))
        foot = [p(INNER - 1, half), p(OUTER + 1, half), p(OUTER + 1, -half, nxt), p(INNER - 1, -half, nxt)]
        c = math.cos(math.pi / SLOTS)
        out.append(layers((GLIDE, foot), (DEEP - 2, foot), (DEEP + ROOF, [at(INNER / c - 1, b + 18), at(OUTER / c + 1, b + 18)])))
        q = OUTER + wall
        out.append(slab([p(OUTER, -OUTER * tn), p(OUTER, OUTER * tn), p(q, q * tn), p(q, -q * tn)], GLIDE, CUP_H))
    round_ = lambda r: [at(r, 15 * k) for k in range(24)]                # noqa: E731
    return out + [layers((DEEP - .5, round_(BOSS[0])), (BOSS[2], round_(BOSS[1])))]


def deck_pieces():
    """The deck where the slots pass over it, in the cup's axes, and the hole's round lip (printed with the chute)."""
    z, out, lip = (-DECK_T, 0.0), [], []
    x0, x1 = HOLE_X; r0, r1 = HOLE_R
    y = lambda x, r: math.sqrt(r * r - x * x)                            # noqa: E731
    out += ring(DECK_IN, r0, -30, LIP_B, *z) + ring(r1, DECK_R, -30, LIP_B, *z)                 # round the hole, with its lip
    out.append(slab([(x0 + LIP, y(x0 + LIP, r0) - 2), (x0 + LIP, y(x0 + LIP, r1)), at(r1, LIP_B), at(r0 - 2, LIP_B)], *z))
    out.append(slab([(x1, y(x1, r0)), (x1, y(x1, r1)), at(r1, -30), at(r0, -30)], *z))
    for u, v in zip(np.linspace(0, math.pi / 2, 7), np.linspace(0, math.pi / 2, 7)[1:]):
        round_ = [(x0 + LIP - LIP * math.sin(a), LIP * math.cos(a) - LIP) for a in (u, v)] + [(x0 + LIP, -LIP)]
        lip.append(np.array([(x, y(x, r) + e, h) for x, h in round_ for r, e in ((r0, -2), (r1, 2))]))
    first, narrow, end = SLIT                                            # the slit: its two sides meet at its end, and lift what dips into it
    half = lambda b: float(np.interp(b, [end, narrow], [0, SLIT_W / 2]))                    # noqa: E731
    cuts = sorted({end, narrow, first, *np.arange(end, narrow, 3.0), *np.arange(narrow, first, 6.0)})
    for u, v in zip(cuts, cuts[1:]):
        out.append(slab([at(DECK_IN, u), at(SLIT_R - half(u), u), at(SLIT_R - half(v), v), at(DECK_IN, v)], *z))
        out.append(slab([at(SLIT_R + half(u), u), at(DECK_R, u), at(DECK_R, v), at(SLIT_R + half(v), v)], *z))
    out += ring(DECK_IN, DECK_R, first, 330, *z)
    a, b = CROSS_R; at_b = LIP_B                                         # the slots across
    out += ring(DECK_IN, a, LIP_B, end, *z) + ring(b, DECK_R, LIP_B, end, *z)
    for c in sorted(CROSS):
        w = math.degrees(CROSS_W / 2 / SLOT_R); foot = c - w - RAMP[1]
        out += ring(a, b, at_b, foot, *z); at_b = c + w
        out.append(np.array([(*at(r, k), h) for r in (a, b) for k, low in ((foot, 0), (c - w, RAMP[0])) for h in (-DECK_T, -low)]))
    return {"deck": out + ring(a, b, at_b, end, *z), "lip": lip}


def chute_line():
    """The chute's sections, from the deck's underside to its mouth over the wheel: (middle, direction, width, floor, roof, distance along
    its way); the middle and the direction in the y-z plane."""
    way = lambda q, table: float(np.interp(q, *zip(*table)))             # noqa: E731
    turn = math.radians(90 - TILT)
    start = world((0, SLOT_R, 0))[1:]; out = []
    pivot = turn - math.asin((door_pivot() - start[1] + CHUTE_OUT * _S + CHUTE_BEND * math.cos(math.radians(TILT))) / CHUTE_BEND)
    kinks = [q for q, _ in CHUTE_W + CHUTE_LOW + CHUTE_HIGH if DECK_T < q < 78] + [LIP, *WINDOW[2:]]
    for q in sorted({round(q, 6) for q in [DECK_T, CHUTE_OUT, CHUTE_OUT + CHUTE_BEND * pivot, *kinks, *(CHUTE_OUT + CHUTE_BEND * turn * k / 6 for k in range(1, 7))]}):
        a = max(0.0, q - CHUTE_OUT) / CHUTE_BEND; s = min(q, CHUTE_OUT); t = math.radians(TILT)
        c = start + s * np.array([math.cos(t), -math.sin(t)])
        c = c + CHUTE_BEND * np.array([math.sin(t + a) - math.sin(t), math.cos(t + a) - math.cos(t)])
        out.append((c, np.array([math.cos(t + a), -math.sin(t + a)]), way(q, CHUTE_W), way(q, CHUTE_LOW), way(q, CHUTE_HIGH), q))
    c, d, *rest = out[-1]
    return out + [(np.array([c[0], CHUTE_END]), d, *rest)]


def door_pivot():
    """The door is a thin leaf, clamped at its top; it moves like a stiff one on a hinge a little lower (the pseudo-rigid-body model)."""
    return DOOR_TOP - .15 * (DOOR_TOP - CHUTE_END)


def door_spring(modulus=2000.0):
    """That hinge's spring, in N mm per radian; the modulus is PETG's, in N/mm2."""
    wide = CHUTE_LOW[-1][1] + CHUTE_HIGH[-1][1] + 2 * CHUTE_T
    return 2.25 * modulus * wide * DOOR_T ** 3 / 12 / (DOOR_TOP - CHUTE_END)


def chute_pieces():
    """The chute's walls: {"floor", "roof", "side" (it narrows), "plate" (flat, at the hole's edge), "door" (the plate's springy end)}."""
    g, out = CHUTE_T, {"floor": [], "roof": [], "side": [], "plate": [], "door": []}
    line = chute_line(); x0 = HOLE_X[0]
    point = lambda x, s, h: (x, *(s[0] + h * np.array([-s[1][1], s[1][0]])))        # noqa: E731  h: towards the roof
    for a, b in zip(line, line[1:]):
        ends = [(s, x0 - s[2]) for s in (a, b)]; far = x0 + (LIP if b[5] <= LIP else 0)          # on under the lip: a rim would hook on an edge there
        wall = lambda sign, k, l, r: np.array([point(x, s, sign * (s[k] + e)) for (s, _), xs in zip(ends, zip(l, r)) for x in xs for e in (0, g)])     # noqa: E731
        left, right = [x1 - g for _, x1 in ends], (far, far); out["floor"].append(wall(-1, 3, left, right))
        w0, w1, *ways = WINDOW; slit = [np.interp(s[5], ways, (1, 1, 0)) * (w1 - w0) / 2 for s in (a, b)]; mid = (w0 + w1) / 2
        if a[5] < ways[0] - .01 or not any(slit): out["roof"].append(wall(1, 4, left, right))
        else: out["roof"] += [wall(1, 4, left, [mid - e for e in slit]), wall(1, 4, [mid + e for e in slit], right)]
        for name, low, high in (("side", lambda s: x0 - s[2] - g, lambda s: x0 - s[2]), ("plate" if b[0][1] > door_pivot() - .01 else "door", lambda s: x0, lambda s: x0 + PLATE_T)):
            if name == "plate" and b[5] <= LIP: continue                 # the lip is there
            out[name].append(np.array([point(x, s, h) for s in (a, b) for x in (low(s), high(s)) for h in (-s[3] - g, s[4] + g)]))
    return out


def wheel_pieces():
    """The wheel by plates, in its own axes, a pocket at bearing 0: walls, the round bodies (as (radius, z0, z1)), the floor."""
    pitch = 360 / POCKETS
    def outline(b, half):                                                # the wall between the pocket at b and the next one
        corner = lambda r, c, s: at(math.sqrt(r * r - half * half), c) + s * half * ahead(c)          # noqa: E731
        return [corner(HUB, b, 1), corner(RIM, b, 1), corner(RIM, b + pitch, -1), corner(HUB, b + pitch, -1)]
    plates, round_ = [], lambda r: [at(r, 5 * k) for k in range(72)]     # noqa: E731
    for k, (z0, z1, half, cut) in enumerate(BANDS):
        walls = [layers((z1 - POCKET_IN + HUB, round_(POCKET_IN)), (z1, round_(HUB)))]
        for b in np.arange(POCKETS) * pitch:
            walls.append(slab(outline(b, half), z0, z1 - cut))
            if cut: walls.append(layers((z1 - cut, outline(b, half)), (z1, outline(b, half + cut))))
        rounds = [(POCKET_IN, z0, z1 - POCKET_IN + HUB)] + ([(HUB, z1, BANDS[k + 1][0])] if k + 1 < len(BANDS) else []) + ([(RIM, -FLOOR_T, 0.0)] if not k else [])
        plates.append((walls, rounds))
    return plates


def shell_pieces():
    b0, b1, r0, r1, top = SHELL
    return ring(r0, r1, b0, b1, -FLOOR_T, top, 5.0, bow=True)


POSTS = (27.0, 70.0, 113.0, 156.0, 199.0, 242.0, 285.0, 328.0)          # their bearings: the limits between the boxes
POST_W, SPINE, SHELF = 10.0, (84.0, 92.0), (71.0, 84.0)                 # a post: its width; the upright's radii, the blade's shelf's
PAD, PAD_T, PAD_Z, ARM_T = 59.0, 10.0, -FLOOR_T - 0.4, 6.0              # a post reaches under the wheel, to this radius and height; the base's arms
OUTSIDE = (102.0, 110.0)                                                 # the upright beside the .22s' box steps out to these radii
THUMB = 5.6                                                             # under the 9mm and .38 TPC blades: a thumb wheel, and 1 mm below it to lower them
BOXES = [s[0] for s in STATIONS] + ["catch"]                            # between POSTS[k] and the next one; the last, behind, catches what misses its pocket
BOX_IN, BOX_OUT, BOX_SIDE, BOX_WALL, BOX_FLOOR = 45.0, 118.0, 7.0, 1.6, 1.2
CATCH_OUT = 106.0                                                       # the last one's outer wall
HIGH_BOX = (126.0, 92.0, 25.0)                                          # the .308s' box: its outer wall, further out than a .308 is long from the wheel's rim;
#                                                                         from this radius on its walls rise to this height. When two cases stand on each
#                                                                         other, the upper one flies over a wall like the others'
SIDE_BOX = ((31, 10), (31, 31), (50, 31), (97, 22), (103, 10), (103, -32), (80, -32))      # the .22s' box beside the wheel, from above
SIDE_Z, SIDE_GAP = 60.0, 5.0                                            # its underside; what it leaves under the deck


def in_post(b, r0, r1, z0, z1, t0=-POST_W / 2, t1=POST_W / 2):
    """A block in a post's axes: radii, heights, and across (towards growing bearings)."""
    a = ahead(b)
    return slab([at(r0, b) + t0 * a, at(r1, b) + t0 * a, at(r1, b) + t1 * a, at(r0, b) + t1 * a], z0, z1)


def under_deck(x, y, gap=0.0):
    """The height of the deck's underside over (x, y), less a gap."""
    return MIDDLE[2] + (y - MIDDLE[1]) * _S / _C - (DECK_T + gap) / _C


def shelf_z(k):
    """The height of the blade's shelf on its post."""
    return STATIONS[k][2] - (THUMB if STATIONS[k][3] > 3 else 0.0)


def post_top(k):
    """How high the post at POSTS[k] goes: to the deck, under the .22s' box, to the landing's wall or to its blade."""
    x, y = at(sum(SPINE) / 2, POSTS[k])
    if k in (2, 3, 4, 5): return under_deck(*at(OUTSIDE[0], POSTS[k])) if k == 2 else under_deck(x, y)
    return {0: SHELL[4], 1: SIDE_Z, 7: SHELL[4]}.get(k, shelf_z(k - 1) + 14)


def blade_pieces(k):
    """The blade of station k: the edge that spirals outwards, the bar across the rim, the tongue on the shelf."""
    _, tip, z, t = STATIONS[k]; post, w = tip + POST_AT, POST_W / 2
    edge = lambda a: float(np.interp(a, (0, BLADE_ARC), BLADE_EDGE)); arc = np.linspace(0, BLADE_ARC, 8)        # noqa: E731
    out = [slab([at(BLADE_IN, tip + u), at(edge(u), tip + u), at(edge(v), tip + v), at(BLADE_IN, tip + v)], z, z + t) for u, v in zip(arc, arc[1:])]
    out += ring(BLADE_IN, SHELF[1] - .2, tip + BLADE_ARC, tip + BLADE_ARC + 4, z, z + t)
    return out + [in_post(post, SHELF[0], SHELF[1] - .2, z, z + t, -w - 2, w - .2)]


def post_pieces(k):
    b, top, w = POSTS[k], post_top(k), POST_W / 2
    out = [in_post(b, *SPINE, BASE_Z + ARM_T, SIDE_Z - 6 if k == 2 else top), in_post(b, PAD, SPINE[1], PAD_Z - PAD_T, PAD_Z - 5), in_post(b, PAD, RIM, PAD_Z - 5, PAD_Z)]
    a = ahead(b); line = lambda t, r0=RIM, r1=SPINE[1]: [at(r0, b) - t * a, at(r1, b) - t * a, at(r1, b) + t * a, at(r0, b) + t * a]      # noqa: E731
    out.append(layers((PAD_Z - 5, line(w)), (PAD_Z, line(.5))))                        # outside the rim a roof: nothing comes to rest on it
    if k: out.append(in_post(b, *SHELF, max(-FLOOR_T, shelf_z(k - 1) - 10), shelf_z(k - 1)))
    if k == 1: out += [in_post(b, 62, SPINE[1], top - 5.5, top), in_post(b, 78.5, 82.5, top, top + 4, -w, 0)]       # carries the .22s' box, with a stop
    if k == 2: out += [in_post(b, *OUTSIDE, SIDE_Z - 12, top), in_post(b, SPINE[0], OUTSIDE[1], SIDE_Z - 12, SIDE_Z, -w - 6)]
    return out


def box_out(k):
    return {0: HIGH_BOX[0], 7: CATCH_OUT}.get(k, BOX_OUT)


def box_middle(k):
    return (POSTS[k] + (*POSTS, POSTS[0] + 360)[k + 1]) / 2


def box_outline(k, grow=0.0, lo=BOX_IN):
    """The box between POSTS[k] and the next, from above: its outside, or that much inside it; lo: from this far out on."""
    m = box_middle(k); h = math.radians(m - POSTS[k]); s = BOX_SIDE + grow
    across = lambda d: d * math.tan(h) - s / math.cos(h)                 # noqa: E731  half its width, this far out along its middle
    lo, hi = lo + grow, box_out(k) - grow; a = ahead(m)
    return [at(lo, m) - across(lo) * a, at(hi, m) - across(hi) * a, at(hi, m) + across(hi) * a, at(lo, m) + across(lo) * a]


def cell_pieces(out, inn, z0, floor, top):
    """An open box from its outlines, outside and inside: the floor, and a wall per side up to top(x, y)."""
    n, got = len(out), [slab(out, z0, z0 + floor)]
    for i in range(n):
        j = (i + 1) % n; foot = [out[i], out[j], inn[j], inn[i]]
        got.append(np.array([(*p, z) for p in foot for z in (z0, top(*p))], float))
    return got


def box_pieces(k):
    out = cell_pieces(box_outline(k), box_outline(k, BOX_WALL), BASE_Z, BOX_FLOOR, lambda x, y: BOX_TOP)
    if k: return out
    _, r, top = HIGH_BOX; a, b = box_outline(k, 0, r), box_outline(k, BOX_WALL, r - BOX_WALL)       # the .308s': its outer wall goes on up, and the sides rise to it
    foot = lambda i, j: [(*p[n], BOX_TOP - .5) for p in (a, b) for n in (i, j)]                     # noqa: E731
    high = lambda *n: [(*p[i], top) for p in (a, b) for i in n]          # noqa: E731
    return out + [np.array(foot(1, 2) + high(1, 2)), np.array(foot(0, 1) + high(1)), np.array(foot(3, 2) + high(2))]


def inset(outline, d):
    """A convex outline moved in by d."""
    p = np.array(outline, float); n = len(p); mid = p.mean(0); lines = []
    for i in range(n):
        u = p[(i + 1) % n] - p[i]; u = u / np.linalg.norm(u); v = np.array([-u[1], u[0]]); v = v if v @ (mid - p[i]) > 0 else -v
        lines.append((v, v @ p[i] + d))
    return [np.linalg.solve(np.array([lines[i - 1][0], lines[i][0]]), [lines[i - 1][1], lines[i][1]]) for i in range(n)]


def side_box_pieces():
    return cell_pieces(SIDE_BOX, inset(SIDE_BOX, BOX_WALL), SIDE_Z, BOX_FLOOR, lambda x, y: under_deck(x, y, SIDE_GAP))


def fixed_pieces():
    """Everything the cases can touch that stands still, by part, in the machine's axes (the chute's door swings)."""
    out = {"deck": [world(p) for v in deck_pieces().values() for p in v], "chute": [p for k, v in chute_pieces().items() for p in v if k != "door"], "shell": shell_pieces()}
    out["blades"] = [p for k in range(len(STATIONS)) for p in blade_pieces(k)]
    out["posts"] = [p for k in range(len(POSTS)) for p in post_pieces(k)]
    out["boxes"] = [p for k in range(len(BOXES)) for p in box_pieces(k)]
    out["side box"] = side_box_pieces()
    return out

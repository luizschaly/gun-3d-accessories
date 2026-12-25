"""The cartridge sorter, v7: its design, as the shapes a case touches. The physics test (simulation/sorter_sim.py) runs on them and
parts.py makes the printed parts from them.

A machine, turned by a crank or a motor, that sorts fired, empty cases by height, standing up:
  the cup      165 mm wide, leans back 48.5 degrees on a fixed deck and turns. It has no floor: a wall and five paddles, and between
               those five slots. The pile lies on the deck in its lower side; each slot picks up one case, lying down, and carries
               it over the top. There a slot is open towards the middle but for a finger at its rear end and a nub at its front end:
               a case that lies right rests on the finger, what lies second in the slot rolls out.
  the slit     in the deck, past the top: a .22 is thin enough to drop through it, down its own shaft into its box.
  the bar      over the way down: it strikes what doesn't lie flat in its slot.
  the chute    where a slot points downhill the deck has a hole: the case drops into the tube under it, slides on along its own
               length round one bend and falls, standing, into
  the wheel    whose twelve pockets hold one standing case each. It turns five times while the cup turns twelve, one pocket for each slot, by two pairs of
               gears. The tube's last part is a springy door, for a case that is still in it when its pocket moves on.
  the blades   the head hitters: fixed, one after another round the wheel, each lower than the one before. They reach into the wheel
               between its plates, and their edge, a spiral, pushes out by its top every case that is too tall to pass under.
  the boxes    under the wheel's rim, one per caliber, the .22s' too; one for cases to pour in once more, and one under the landing for
               a case that misses its pocket.
9mm and .38 TPC differ by 1 mm in height and nothing else: those two blades stand on thumb wheels, .05 mm a mark.

The parts that touch a case are made of convex pieces (points, whose hull is the piece). The test drops its cases on
exactly those; the printed part is their union, plus what no case touches (sockets, gears, feet), less the screw holes.

Axes: the wheel turns about z, its floor is at z = 0 and the user stands at -y. A bearing is an angle seen from above, clockwise
from the back (+y); the cases travel up the bearings, past the blades. The cup and its deck have their own axes:
x the same, y uphill, z out of the deck, 0 at its top face; there the slots travel down the bearings: up the right side, over the
top at 0. Millimetres.
"""
import math

from manifold3d import triangulate
import numpy as np

# ---------------------------------------------------------------- the cup, on its deck
TILT = 48.5                                          # the deck's slope
HIGH = 147.0                                         # the middle of its top face stands this far over the wheel's floor
SLOTS, POCKETS = 5, 12                               # slots of the cup, pockets of the wheel
SLOT_R, SLOT_W, SLOT_L, DEEP = 48.5, 13.0, 55.0, 6.8 # a slot: its middle's distance from the axis, width, length, depth
INNER, OUTER, PITCH = SLOT_R - SLOT_W / 2, SLOT_R + SLOT_W / 2, 360 / SLOTS
FINGER, HOLD = 2.0, (17.0, 5.5)                      # inside, a slot is open but for a finger at its rear end and a nub at its front end: this thick, and
#                                                      this long. A first case rests on the finger, a .308 on both; what lies second in a slot rolls out on the way up
ROOF, LEAD, GLIDE = 2.0, 0.5, 0.4                    # ridge of the paddles between slots; chamfer of their edges; the cup's air over the deck
CUP_H, CUP_WALL = 75.0, 1.35                         # its wall: three lines of a 0.4 mm nozzle
DECK_R, DECK_T = 71.0, 5.0
ISLE = (7.0, 34.0, (-28.0, 100.0), 12.0)             # an island in the deck's middle, as high as the fingers: the cases drop off it into the slots. Where
#                                                      the slots go down it holds the cases that slide off their finger. Between these bearings, where they come
#                                                      up, it is open: it slopes up over this length, for second cases to roll out. The change takes this many degrees
KNOB = (8.0, 3.0, 5.0)                               # a low cone on it, so that nothing lies there: radii at its foot and top, height
BAR = (-52.0, 54.0, 9.0, 13.6, 18.0, 15.0)           # a bar over the way down, at this bearing, out to this radius and this wide: what does not lie flat in its slot
#                                                      strikes it and drops back into the slot, or out of it. It stands on the island; from here to there over the deck; its edge is this oblique, degrees
HOLE = (-78.0, 62.0, 15.6)                           # the hole a slot leaves its case through, along the slot when that is at this bearing; its length and width. There
#                                                      the slot points downhill: the case drops flat and slides on along its own length, into
RAMP = (2.2, 0.8)                                    # past the hole's lower end the deck is hollowed out from below over this length, down from this thin a lip: what comes nose up
#                                                      slides down under it. It slopes 62 degrees. A case that stands across the tube locks under a slope of less than twice the angle
#                                                      of friction, 33 degrees at 0.3 (v4: 23 degrees); one that comes nose up braced itself against 45 degrees (v5, v6); a wall, 90, stops the nose
ON = 10.5                                            # the tube goes straight on this far past the hole, then bends
TUBE, BEND, STRAIGHT = 17.0, 55.0, 54.0              # the tube: its height, its bend's radius; it ends at this height over the wheel. The same height all the way: where it
#                                                      narrowed (v6), a 9mm locked across it. In 17 mm no case can turn over
SILL = (14.8, 14.0)                                  # but under the hole it is only this high, and its floor drops over the hole's last so many millimetres: with the open hole over it a short
#                                                      case (19) could stand up at the hole's end and lock there. A .308 needs the drop, to swing into the bend
END_Y, END_W = (7.6, 8.6), 8.5                       # over the wheel: its inner and outer wall from its middle, and the two others
CHUTE_T, PLATE_T = 1.8, 3.0
SLIT = (-10.0, SLOT_R - 2.7, 9.0, 31.0, 9.0, -9.0)   # the .22s' slit in the deck, along the slot when that is at this bearing: its middle's
#                                                      radius, its width, and along the slot where it begins, starts to narrow, and ends. A .22 drops through; the others ride over it
SHAFT = (26.0, 80.0, 17.0)                           # below it the .22s' shaft ends this far past its box's first post, degrees, at this radius; its mouth's width. It ends at the tube's height
DOOR_T = 0.8                                         # the end of the tube's wall on the pockets' way out is a springy door: a thin leaf that gives way
#                                                      when a pocket leaves with a case still standing higher than the wheel
# ---------------------------------------------------------------- the wheel: five plates, with the blades' slots between them
POCKET_R, POCKET_IN, RIM, FLOOR_T = 60.0, 53.5, 67.5, 4.0
HUB = POCKET_IN - 1.0                                # between the plates the pocket's inner wall steps back by this and no more, and each plate's edge
#                                                      is chamfered as much: a deeper gap lets a short case lean in, a ledge catches a falling one
BANDS = ((0.0, 1.8, 7.3, 0.8), (5.0, 16.0, 7.3, 2.7), (24.0, 26.8, 7.9, 2.2), # the plates' walls: from, to, half the pocket's
         (36.9, 46.4, 8.1, 1.5), (50.1, 52.6, 8.4, 0))                          # width, and the chamfer at the wall's top
FRONT = {1: (7.3, 3.4), 2: (8.9, 2.2)}               # the walls' other edge, at the front of the pocket, on these plates: half the width there, and the chamfer. It carries nothing, and a case
#                                                      that comes down leaning, its lower end ahead, stayed on it
STEEP = (1, 1.4, 1, 1, 1)                            # how much higher than wide each plate's chamfers are. On plate 2 at 45 degrees a .45 stays hanging. But they must not let a 9mm lean
#                                                      28 degrees, atan(its width / its length): up to there it stands up again by itself. With 1.9 and 3.5 mm it leaned 30 and hit blades too high for it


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


def _turn(p):
    """Directions in the cup's axes, in the machine's."""
    p = np.asarray(p, float); x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return np.stack([x, y * _C - z * _S, y * _S + z * _C], -1)


def world(p):
    """Points in the cup's axes, in the machine's."""
    return _turn(p) + MIDDLE


def spin(v, a, k):
    """v, turned by a about k."""
    return v * math.cos(a) + np.cross(k, v) * math.sin(a) + k * (k @ v) * (1 - math.cos(a))


def tube_way(middle):
    """The tube's sections, from the deck's underside to its mouth over the wheel: (middle, right, up, (left, right, low, high)): two directions
    across it and how far its sides are from the middle along them. First straight on along the hole, then a bend, then down."""
    b, long, wide = HOLE; u, v, n = (_turn(p) for p in ([*at(1, b), 0], [*-ahead(b), 0], [0, 0, 1])); h, w = TUBE / 2, wide / 2
    q = INNER - FINGER - .3 + w; place = lambda t: middle + _turn([*(at(q, b) - t * ahead(b)), -DECK_T - h])         # noqa: E731
    out = [(place(t), u, n, (w, w, lo, h)) for t, lo in ((-long / 2, SILL[0] - h), (long / 2 - SILL[1], SILL[0] - h), (long / 2, h), (long / 2 + ON, h))]; c = out[-1][0]
    turn = math.acos(-v[2]); e = np.array([0, 0, -1]) + v[2] * v; e /= np.linalg.norm(e); axis = np.cross(v, e)
    end = c + BEND * (math.sin(turn) * v + (1 - math.cos(turn)) * e); w1, h1 = spin(u, turn, axis), spin(n, turn, axis)
    land = math.atan2(end[0], math.sqrt(POCKET_R ** 2 - end[0] ** 2)); out_, on = np.array([math.sin(land), math.cos(land), 0]), np.array([math.cos(land), -math.sin(land), 0])
    twist = min((math.atan2(np.cross(h1, k)[2], h1 @ k) for k in (out_, -out_, on, -on)), key=abs)     # onto the pocket: about the vertical
    hold = lambda k: END_Y[1] if k @ out_ > .9 else END_Y[0] if k @ out_ < -.9 else END_W              # noqa: E731
    w2, h2 = (spin(k, twist, np.array([0, 0, 1.])) for k in (w1, h1)); last = (hold(-w2), hold(w2), hold(-h2), hold(h2)); steps = 6
    for k in range(1, steps + 1):
        a = turn * k / steps; d = math.cos(a) * v + math.sin(a) * e
        out.append((c + BEND * (math.sin(a) * v + (1 - math.cos(a)) * e), *(spin(spin(k1, a, axis), -twist * k / steps, d) for k1 in (u, n)),
                    tuple(p + (q - p) * k / steps for p, q in zip((w, w, h, h), last))))
    return out + [(np.array([*end[:2], STRAIGHT]), w2, h2, last)]


_end = tube_way(np.zeros(3))[-1][0]; LAND = math.degrees(math.asin(_end[0] / POCKET_R)) # the bearing at which the cases land
MIDDLE = np.array([0.0, math.sqrt(POCKET_R ** 2 - _end[0] ** 2) - _end[1], HIGH]) # the middle of the deck's top face: so that they land in the wheel's pockets
DOOR_TOP = HIGH + tube_way(np.zeros(3))[-2][0][2]
TURNS = SLOTS / POCKETS                              # the wheel turns this much of the cup's turn: a pocket for each slot
PHASE = 17.0 + LAND                                  # a pocket is this far past the landing as a slot is at the top
SHELL_IN = 66.6
SHELL = (LAND - 11.0, LAND + 21.0, 68.8, 72.3, 54.0) # a wall round the landing: its bearings, radii and top
BAND = 28.0                                          # before it the wall goes on to the last post from this height on, over what the sweeper pushes out
# ---------------------------------------------------------------- the stations, in the order the cases pass them
# blade: its tip's bearing, the height of its underside, its thickness
STEP_B, FIRST = 37.25, LAND + 25.0
STATIONS = tuple((name, FIRST + STEP_B * k, z, t) for k, (name, z, t) in enumerate((
    ("22-lr", 0.0, 0.0), ("308-win", 47.2, 2.2), ("again", 34.0, 2.2), ("357-mag", 30.9, 2.2), ("38-spl", 27.5, 2.2), ("45-acp", 21.0, 2.2),
    ("9mm-luger", 18.42, 4.5), ("38-tpc", 16.7, 4.5))))      # over the .22s' box there is no blade: they come down their own tube
BLADE_ARC, BLADE_IN, BLADE_EDGE = 29.0, HUB + .5, (POCKET_IN + .5, 78.0) # the edge spirals outwards over the arc, from the pocket's inner wall
SWEEP = (LAND - 37.0, 24.0, 2.4, 2.0)                # the last blade, low: whatever is still in a pocket goes into the box behind. Its tip, arc, underside, thickness
POST_AT = STEP_B - 1                                 # the blade's post, this far past its tip: also where its box ends
BASE_Z, BOX_TOP = -62.0, -10.0


# ================================================================ what the cases touch
def cup_pieces(wall=CUP_WALL):
    """The cup, in its own axes, a slot's middle at bearing 0: the roofed paddles between the slots, a finger and a nub on each, the outer wall
    (the test's is thicker outwards: a poured case could end up inside a thin one). It has no floor: the cases lie on the deck."""
    half, tn, c, out = SLOT_L / 2, math.tan(math.pi / SLOTS), math.cos(math.pi / SLOTS), []
    for i in range(SLOTS):
        b, nxt = PITCH * i, PITCH * (i + 1)
        p = lambda q, t, b=b: at(q, b) + t * ahead(b)                    # noqa: E731  q from the axis, t along the slot, to its rear end
        side = lambda t, q, r: [p(q, t), p(q, math.copysign(INNER * tn, t)), p(r, math.copysign(r * tn, t)), p(r, t)]                    # noqa: E731
        for t in (half - HOLD[0], HOLD[1] - half):
            out.append(layers((GLIDE, side(t, INNER, INNER - FINGER)), (DEEP - LEAD, side(t, INNER, INNER - FINGER)), (DEEP, side(t, INNER - LEAD, INNER - FINGER))))
        foot = [p(INNER - 1, half), p(OUTER + 1, half), p(OUTER + 1, -half, nxt), p(INNER - 1, -half, nxt)]
        out.append(layers((GLIDE, foot), (DEEP - 2, foot), (DEEP + ROOF, [at(INNER / c - 1, b + PITCH / 2), at(OUTER / c + 1, b + PITCH / 2)])))
        q = OUTER + wall
        out.append(slab([p(OUTER, -OUTER * tn), p(OUTER, OUTER * tn), p(q, q * tn), p(q, -q * tn)], GLIDE, CUP_H))
    return out


def slit_outline(g=0.0):
    b, q, w, t0, t1, t2 = SLIT; w /= 2; return [at(q + x, b) + t * ahead(b) for x, t in ((w, t0), (w, t1), (w, t2 + g) if g else (0.0, t2), (-w, t1), (-w, t0))][:5]


def hole_outline():
    """The hole and the hollow past it, from above."""
    B, long, wide = HOLE; near = INNER - FINGER - .3; return [at(q, B) + t * ahead(B) for q, t in ((near, -long / 2 - RAMP[0]), (near + wide, -long / 2 - RAMP[0]), (near + wide, long / 2), (near, long / 2))]


def ramp_piece():
    """The deck over that hollow."""
    a, b, _, _ = hole_outline(); e = ahead(HOLE[0]) * RAMP[0]; return np.array([(*p, z) for p, z in ((a, 0), (b, 0), (a + e, 0), (b + e, 0), (a, -DECK_T), (b, -DECK_T), (a + e, -RAMP[1]), (b + e, -RAMP[1]))])


def convex(outlines):
    """A flat shape, the first outline less the others, as few convex pieces: triangles, put together again wherever that leaves a convex one."""
    loops = [np.array(o, float) for o in outlines]; area = lambda p: sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(p, np.roll(p, -1, 0)))       # noqa: E731
    loops = [o if (area(o) > 0) == (k == 0) else o[::-1] for k, o in enumerate(loops)]; pts = np.concatenate(loops); out = [list(map(int, t)) for t in triangulate(loops)]
    turn = lambda a, b, c: (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[b][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[b][0])       # noqa: E731
    def joined(p, q):
        for i, a in enumerate(p):
            b = p[(i + 1) % len(p)]
            if a in q and b in q and q[(q.index(b) + 1) % len(q)] == a:
                k = q.index(a); r = p[:i + 1] + [q[(k + 1 + n) % len(q)] for n in range(len(q) - 2)] + p[i + 1:]
                return r if all(turn(r[n - 2], r[n - 1], r[n]) > -1e-6 for n in range(len(r))) and len(set(r)) == len(r) else None
    again = True
    while again:
        again = False
        for i, j in ((i, j) for i in range(len(out)) for j in range(i)):
            r = joined(out[i], out[j])
            if r: out[j] = r; del out[i]; again = True; break
    return [[tuple(pts[k]) for k in p] for p in out]


def deck_pieces():
    """The deck, in the cup's axes: a disc with the hole and the .22s' slit in it, and the ridge."""
    out = [slab(o, -DECK_T, 0.0) for o in convex([[at(DECK_R, b) for b in range(0, 360, 10)], slit_outline(), hole_outline()])] + [ramp_piece()]
    high, run, (b0, b1), blend = ISLE; r = INNER - FINGER - .6; way = np.arange(b0 - blend, b0 - blend + 361, 6); isle = []
    slope = lambda b: run * float(np.interp((b - b0 + 180) % 360 - 180 + (360 if (b - b0 + 180) % 360 - 180 < -blend - .01 else 0), (-blend, 0, b1 - b0, b1 - b0 + blend), (0, 1, 1, 0)))       # noqa: E731
    for u, v in zip(way, way[1:]):
        foot, top_ = [at(.1, u), at(r, u), at(r, v), at(.1, v)], [at(.1, u), at(r - slope(u), u), at(r - slope(v), v), at(.1, v)]
        isle.append(layers((-.5, foot), (.05, foot), (high, top_)))
    k0, k1, up_ = KNOB; round_ = lambda r: [at(r, 15 * k) for k in range(24)]        # noqa: E731
    b, far, wide, z0, z1, skew = BAR; near = r - 10; lag = math.tan(math.radians(skew)); q = lambda r, t: at(r, b) + t * ahead(b)       # noqa: E731
    bar = [slab([q(near, wide / 2 - (far - near) * lag), q(far, wide / 2), q(far, -wide / 2), q(near, -wide / 2 - (far - near) * lag / 2)], z0, z1),
           slab([q(near, wide / 2 - (far - near) * lag), q(r, wide / 2 - (far - r) * lag), q(r, -wide / 2 - (far - r) * lag / 2), q(near, -wide / 2 - (far - near) * lag / 2)], high - .5, z1)] if wide else []
    return {"deck": out, "isle": isle, "knob": [layers((high - .5, round_(k0)), (high + up_, round_(k1)))], "bar": bar}


def chute_pieces():
    """The tube's walls: {"floor", "roof", "side" (left), "plate" (right, on from the lip)}, and "door": the springy end of the one on the side to
    which the pockets leave."""
    g, line = CHUTE_T, tube_way(MIDDLE); out = {"floor": [], "roof": [], "side": [], "plate": [], "door": []}; leaves = door_side()
    for k, (a, b) in enumerate(zip(line, line[1:])):
        for name in ("floor", "side", "plate") + ("roof",) * (k > 2):    # along the hole the deck is its roof
            door = name == leaves and k == len(line) - 2
            out["door" if door else name].append(duct_wall(a, b, name, DOOR_T if door else g))
    c, u, n, (l, r, lo, hi) = line[0]; back = np.cross(u, n); back = back if back @ (line[1][0] - c) < 0 else -back
    out["floor"].append(np.array([c + x * u + y * n + z * back for x in (-l - g, r + g) for y in (-lo - g, hi) for z in (0, g)]))             # its upper end
    return out


def shaft_way():
    """The .22s' shaft: its corners at the slit and at its mouth, over the wheel's rim."""
    b0, q, w, t0, _, t2 = SLIT; b, r, wide = SHAFT; c = np.array([*at(r, POSTS[0] + b), 0]); g = 1.0
    top = [np.array(world((*(at(q + x, b0) + t * ahead(b0)), -DECK_T))) for x, t in ((-w / 2 - g, t2 - g), (w / 2 + 7, t2 - g), (w / 2 + 7, t0 + g), (-w / 2 - g, t0 + g))]      # wider uphill: straight down there is little room under the slit
    e = top[2] - top[1]; e = np.array([e[0], e[1], 0]) / math.hypot(*e[:2]); f = np.cross(e, [0, 0, 1]); f = f if f @ (top[1] - top[0]) > 0 else -f
    mouth = [c + wide / 2 * (x * f + y * e) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]                    # turned like the slit
    return [list(top), [p + [0, 0, STRAIGHT] for p in mouth]]


def shaft_pieces(g=2.0):
    """The shaft's walls."""
    out, way = [], shaft_way()
    for a, b in zip(way, way[1:]):
        for i in range(4):
            j = (i + 1) % 4; face = np.array([a[i], a[j], b[i], b[j]]); e = a[j] - a[i] + b[j] - b[i]; n = np.array([-e[1], e[0], 0]) / math.hypot(*e[:2])
            out.append(np.concatenate([face, face + g * (n if n @ (face.mean(0) - np.mean(a + b, 0)) > 0 else -n)]))
    return out


def duct_wall(a, b, name, g):
    """One wall of a tube between two of its sections."""
    got = []
    for c, w, h, (l, r, lo, hi) in (a, b):
        got += [c + x * w + y * h for x in ((-l - g, r + g) if name in ("floor", "roof") else (-l - g, -l) if name == "side" else (r, r + g))
                for y in ((-lo - g, -lo) if name == "floor" else (hi, hi + g) if name == "roof" else (-lo - g, hi + g))]
    return np.array(got)


def door_side():
    """Which of the tube's walls the pockets leave through."""
    _, w, h, _ = tube_way(MIDDLE)[-1]; on = np.array([*ahead(LAND), 0])
    return max((("plate", w), ("side", -w), ("roof", h), ("floor", -h)), key=lambda v: v[1] @ on)[0]


def door_hinge():
    """The door's: a point on its inner face, and the direction it opens to."""
    c, w, h, (l, r, lo, hi) = tube_way(MIDDLE)[-1]; d, v = {"plate": (r, w), "side": (l, -w), "roof": (hi, h), "floor": (lo, -h)}[door_side()]
    return np.array([*(c + d * v)[:2], door_pivot()]), v


def door_pivot():
    """The door is a thin leaf, clamped at its top; it moves like a stiff one on a hinge a little lower (the pseudo-rigid-body model)."""
    return DOOR_TOP - .15 * (DOOR_TOP - STRAIGHT)


def door_spring(modulus=2000.0):
    """That hinge's spring, in N mm per radian; the modulus is PETG's, in N/mm2."""
    wide = sum(END_Y) + 2 * CHUTE_T
    return 2.25 * modulus * wide * DOOR_T ** 3 / 12 / (DOOR_TOP - STRAIGHT)


def wheel_pieces():
    """The wheel by plates, in its own axes, a pocket at bearing 0: walls, the round bodies (as (radius, z0, z1)), the floor."""
    pitch, edge = 360 / POCKETS, SHELL_IN - .4                           # the walls end just inside the landing's wall
    def outline(b, half, front):                                         # the wall between the pocket at b, whose front it is, and the next one
        corner = lambda r, c, h: at(math.sqrt(r * r - h * h), c) + h * ahead(c)          # noqa: E731
        return [corner(HUB, b, front), corner(edge, b, front), corner(edge, b + pitch, -half), corner(HUB, b + pitch, -half)]
    plates, round_ = [], lambda r: [at(r, 5 * k) for k in range(72)]     # noqa: E731
    for k, (z0, z1, half, cut) in enumerate(BANDS):
        walls = [layers((z1 - POCKET_IN + HUB, round_(POCKET_IN)), (z1, round_(HUB)))]
        ahead_, slope = FRONT.get(k, (half, cut))
        for b in np.arange(POCKETS) * pitch:
            foot = outline(b, half, ahead_); walls.append(layers((z0, foot), (z1 - slope * STEEP[k], foot[:2]), (z1 - cut * STEEP[k], foot[2:]), (z1, outline(b, half + cut, ahead_ + slope))))
        rounds = [(POCKET_IN, z0, z1 - POCKET_IN + HUB)] + ([(HUB, z1, BANDS[k + 1][0])] if k + 1 < len(BANDS) else []) + ([(RIM, -FLOOR_T, 0.0)] if not k else [])
        plates.append((walls, rounds))
    return plates


def shell_pieces():
    """The wall round the landing. Towards its end it comes in: a thin case that leans out on it is pushed upright, or it would fall out there."""
    b0, b1, r0, r1, top = SHELL; b = np.linspace(b1 - 15, b1, 6); r = np.interp(b, (b1 - 15, b1 - 3), (r0, SHELL_IN))
    out = ring(r0, r1, b0, b1 - 15, -FLOOR_T, top, 5.0, bow=True) + ring(r0, r1, POSTS[-1] - 360 + 3, b0, BAND, top, 5.0, bow=True)
    for (z0, z1), rs in (((-FLOOR_T, .5), np.maximum(r, r0)), ((.5, top), r)):                    # beside the wheel's floor it keeps clear of it
        out += [slab([at(p, u), at(r1, u), at(r1, v), at(q, v)], z0, z1) for u, v, p, q in zip(b, b[1:], rs, rs[1:])]
    return out


POSTS = tuple(FIRST - 1 + STEP_B * k for k in range(len(STATIONS) + 1)) # their bearings: the limits between the boxes
POST_W, SPINE, SHELF = 10.0, (84.0, 92.0), (71.0, 84.0) # a post: its width; the upright's radii, the blade's shelf's
PAD, PAD_T, PAD_Z, ARM_T = 59.0, 10.0, -FLOOR_T - 0.4, 6.0 # a post reaches under the wheel, to this radius and height; the base's arms
THUMB = 5.6                                          # under the 9mm and .38 TPC blades: a thumb wheel, and 1 mm below it to lower them
BOXES = [s[0] for s in STATIONS] + ["catch"]         # between POSTS[k] and the next one; the last, behind, catches what misses its pocket
BOX_IN, BOX_OUT, BOX_SIDE, BOX_WALL, BOX_FLOOR = 45.0, 118.0, 7.0, 1.6, 0.8 # the walls are thicker in the test: through a thin one a fast case could pass between two time steps
DECK_AT = (0, 3, 4)                                  # these posts carry the deck
CATCH_OUT = 106.0                                    # the last one's outer wall
HIGH_BOX = ({"308-win": 126.0, "9mm-luger": BOX_OUT}, 92.0, 25.0) # these boxes' outer walls, the .308s' further out than a .308 is long from the wheel's rim;
#                                                                         from this radius on their walls rise to this height. When two cases stand on each
#                                                                         other, the upper one flies over a low wall; and a 9mm that its blade pinched shoots out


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
    return under_deck(x, y, 5.0) if k in DECK_AT else {0: SHELL[4], len(STATIONS): SHELL[4]}.get(k, shelf_z(k - 1) + 14)


def blade_pieces(k):
    """The blade of station k: the edge that spirals outwards, the bar across the rim, the tongue on the shelf."""
    _, tip, z, t = STATIONS[k]; post, w = tip + POST_AT, POST_W / 2
    if not t: return []
    edge = lambda a: float(np.interp(a, (0, BLADE_ARC), BLADE_EDGE)); arc = np.linspace(0, BLADE_ARC, 8)        # noqa: E731
    out = [slab([at(BLADE_IN, tip + u), at(edge(u), tip + u), at(edge(v), tip + v), at(BLADE_IN, tip + v)], z, z + t) for u, v in zip(arc, arc[1:])]
    out += ring(BLADE_IN, SHELF[1] - .2, tip + BLADE_ARC, tip + BLADE_ARC + 4, z, z + t)
    return out + [in_post(post, SHELF[0], SHELF[1] - .2, z, z + t, -w - 2, w - .2)]


def sweeper_pieces():
    tip, arc, z, t = SWEEP; b = np.linspace(0, arc, 7); edge = lambda a: float(np.interp(a, (0, arc), BLADE_EDGE))       # noqa: E731
    blade = [slab([at(BLADE_IN, tip + u), at(edge(u), tip + u), at(edge(v), tip + v), at(BLADE_IN, tip + v)], z, z + t) for u, v in zip(b, b[1:])]
    return blade + ring(SHELL[3] + .3, 83.0, tip + arc - 1, tip + arc + 9, z, z + t)       # its tongue, outside the landing's wall


def post_pieces(k):
    b, top, w = POSTS[k], post_top(k), POST_W / 2
    out = [in_post(b, *SPINE, BASE_Z + ARM_T, top), in_post(b, PAD, SPINE[1], PAD_Z - PAD_T, PAD_Z - 5), in_post(b, PAD, RIM, PAD_Z - 5, PAD_Z)]
    a = ahead(b); line = lambda t, r0=RIM, r1=SPINE[1]: [at(r0, b) - t * a, at(r1, b) - t * a, at(r1, b) + t * a, at(r0, b) + t * a]      # noqa: E731
    out.append(layers((PAD_Z - 5, line(w)), (PAD_Z, line(.5))))                        # outside the rim a roof: nothing comes to rest on it
    if k and STATIONS[k - 1][3]: out.append(in_post(b, *SHELF, max(-FLOOR_T, shelf_z(k - 1) - 10), shelf_z(k - 1)))
    return out


def box_out(k):
    return {**HIGH_BOX[0], "catch": CATCH_OUT}.get(BOXES[k], BOX_OUT)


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


def box_pieces(k, wall=BOX_WALL):
    """wall: the printed box's is thinner, from inside."""
    g = BOX_WALL - wall; out = cell_pieces(box_outline(k, g), box_outline(k, BOX_WALL), BASE_Z, BOX_FLOOR, lambda x, y: BOX_TOP)
    if BOXES[k] not in HIGH_BOX[0]: return out
    _, r, top = HIGH_BOX; a, b = box_outline(k, g, r - g), box_outline(k, BOX_WALL, r - BOX_WALL)       # its outer wall goes on up, and the sides rise to it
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


def fixed_pieces():
    """Everything the cases can touch that stands still, by part, in the machine's axes (the chute's door swings)."""
    out = {"deck": [world(p) for v in deck_pieces().values() for p in v], "chute": [p for k, v in chute_pieces().items() for p in v if k != "door"], "shell": shell_pieces()}
    out["blades"] = [p for k in range(len(STATIONS)) for p in blade_pieces(k)] + sweeper_pieces()
    out["chute"] += shaft_pieces()
    out["posts"] = [p for k in range(len(POSTS)) for p in post_pieces(k)]
    out["boxes"] = [p for k in range(len(BOXES)) for p in box_pieces(k)]
    return out

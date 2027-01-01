"""What a drawer runs in: on each side a channel in the frame, a runner in it, and on the tray a rail in the runner. Coordinates:
module.py; everything is drawn on the left of the lowest drawer, shut, and mirrored for the right. It is drawn as it hangs: the runner
lies on the channel's lower lip, the rail on the runner, and all the play is over them. h is up or down from a part's middle, MID,
RUN_MID or CHANNEL_MID.

  the joints    a drawer goes FULL out, half of it (JOINT) from runner to frame and half (ON_RUNNER) from tray to runner, in any order. So a runner can be
                anywhere in runner_range(), and its place says nothing about the drawer's.
  the profile   weight rests on flat faces, so it pushes nothing apart sideways; edges undercut at 45 degrees hold sideways. Under the
                rail those faces are three steps, as deep as they are high: the tray prints flat, and a wider one would hang in the air.
  the runner    the same upside down, so one shape is right on both sides. It lies on the side that looks at the tray as it prints.
  the stops     every pull goes the same way: a finger in the tray's side meets a lug on the runner, the runner's stop a spring in the frame.
                The stop is a small part that clicks in through the runner's web, once that is in its channel, and never lets go by itself;
                tweezers take it out (checks_rail.py, stop_comes_out).
                A finger hangs on a hinge behind what it meets and further in, so a pull turns it further in too. There are two of them.
  first stop    the first finger lets the rail go only AHEAD in front of its runner, and that goes JOINT in the frame: FIRST together, in
                any order. Past it the finger springs out again. On the way home the lug has to bend it aside, and by that it pushes the runner; so
                two arms hold that in its outer place by a light click until the rail is home in it, and the drawer has its first stop again
                as soon as it is less than FIRST out, empty or full (checks_rail.py, arms_again). Should a runner not be in the arms, for somebody
                pushed it in by itself, or let go of the first stop a little before it and didn't pull on, the drawer runs on to FULL, where it always stops; shut once, it is as it was.
  full stop     the second finger, JOINT ahead.
  the springs   a flat zigzag for each runner, in the runner's plastic, lying in a pocket of the frame's wall behind the runner: put in before
                that, which then keeps it there. It takes the knock of both stops, for it is in the way of both. The arms are part of it.
  the releases  a press on a finger from outside, in front of the frame; both are at the same place there, each at its stop. Behind them
                nothing is in the way of the hinge's turn.

The fingers stand on the bed, for they have to be free from below; so the rail is over them, and the runner over their middle.
Every clearance is an assumption: nothing here has been printed yet.
"""
import functools
import math

import numpy as np

from module import AHEAD, BACK, DEEPER, DEPTH, DRAWER_STEP, GAP, JOINTS, MOUTH, along_x, along_y, on_side
from geometry import JoinType, Manifold, add, block, circle, ext, hull, poly, rect             # after module, which says where it is

JOINT, ON_RUNNER = JOINTS    # how far each of the two joints moves: a runner in the frame, a rail on its runner. AHEAD: and how far that is at the first stop
WALL = -5.75        # the frame's side
MID = 20.05         # the middle of the rail: so low that the runner's upper lug stays under a small bay's roof, lifted as far as it goes
# the runner. Its bending decides: this high it adds 1.5 mm to what a drawer hangs down (checks_rail.py, sag)
RUN_X = (-5.63, -0.45)       # near the wall, for it can only move away from there; clear of the tray's side
RUN_Y = (12.7, 171.0 + DEEPER)
RUN_H = 10.0        # half its height
EDGE_X, UNDER = -4.0, 0.9    # so high up to here; then it is undercut, by so much
LIP, STAIR = 2.5, 0.5        # its opening, half of it, where it is narrowest; from there three steps outward to the tray
WEB_X = -3.3        # its web's inner side
HOLLOW = (0.83, 6.3, 16.0, 151.0 + DEEPER)        # its outer face is so much further in here: deep, half as high, along. In its middle that hardly bends it more (sag:
                    # 0.07 mm), and it weighs 1.8 g less; the edges over and under it keep the springs in their pockets
BEVEL = 0.8         # its inner end, toward the wall: a spring that stands a little out of its pocket is pushed back in by it
# the frame's channel, and its play
PLAY_Z = 0.25       # half of what the runner can go up in it: a printer 0.1 mm fat takes 0.2 of it. Each 0.1 costs 0.8 mm of sag
PLAY_EDGE = 0.38    # at its undercut edges, up and down
CHANNEL_X = -2.5    # its lips reach this far in
CHANNEL_H = 12.5    # and it is so high outside, half of it: the lower lip carries the drawer
# the rail
RAIL_Y = (10.8, 170.0 + DEEPER)
RAIL_X = -3.0       # its outer side
RAIL_Z = 0.2        # half of what it can go up in the runner: layers make its faces, so a fat printer takes 0.1
RAIL_EDGE = 0.32    # its play at the undercut, up and down
RUN_MID = MID + RAIL_Z       # the rail lies on the runner, ...
CHANNEL_MID = RUN_MID + PLAY_Z           # ... and that on the channel's lip
SHOULDER = (12.4, 4.3)       # in front of the runner it is closed, up to here and so far out: that pushes the runner home
# the ledge that a front's bolts and its click hold on to (front.py)
LEDGE_X, LEDGE_Y = -3.2, MOUTH + 3.0     # its edge
LEAN = math.tan(math.radians(8.4))       # its face leans, so a pull draws what is behind it further in
# the fingers
HOLD = 1.3          # each stop holds by this much, and a release moves 0.25 more: a printer 0.1 mm fat takes 0.2
PRESS = HOLD + 0.25
BLADE_X, TIP_X = (-0.15, 1.2), 0.65       # a finger, clear of the runner's lugs; thinner at its free end, which moves most
ROOM_X = 2.75       # the room behind it: 0.85 of the tray's side stay
FINGER_TOP = 13.4   # it is so high, under the rail's root
LOW, THICK = 5.5, -2.6       # and up to here thicker, outward to here: under the lugs, clear of the ledge
STOP_Y = (153.4 + DEEPER - ON_RUNNER + AHEAD, 153.4 + DEEPER)  # what meets the lug, with the drawer shut
HINGE = ((STOP_Y[0] + 22, STOP_Y[0] + 12, 0.95, 0.07), (169.0 + DEEPER, 162.0 + DEEPER, 0.87, 0.03))      # root, end, thick in its middle; the first one is bent each time, so it is longer. And how it leans in
                    # toward its root, mm a mm: so that a pull bends both its ends about as hard (checks_rail.py, yank)
FLARE = (0.35, 1.7) # and so much thicker each is at both its ends, over so much: a pull bends it most there, once its finger rests
BUMP = 4.4          # behind a stop its finger slopes, over so much: on the way home it is pushed aside by the lug, and must not push the runner home by that (checks_rail.py, arms_again)
END = tuple(y - 2.5 for y in STOP_Y)     # the free ends
TAIL, TAIL_L = (-1.0, 1.0), 6.0          # low down each goes on in front of its stop, so far, thinner toward its end: its outer side, and how thick it ends
ROOMS = tuple((y - TAIL_L - 0.4, root) for y, (root, *_) in zip(STOP_Y, HINGE))
POST_GAP = 0.5      # between that and the post that holds it. A pull turns a finger until it rests there, or on the lug's side: the longer the tail, the less it turns
POST = 1.0          # so thick is that
FOOT = 0.4          # the first layers spread. So the rooms' edges on the bed are chamfered this far up, ...
BED_IN = 0.3        # ... and the fingers' and the posts' lie this much further in up to there
# the lugs on the runner
LUG_X = (-2.05, RUN_X[1])
LUG_Y = STOP_Y[1] - ON_RUNNER    # its back
LUG_L = 6.0         # so long at its lower end, and longer above
LUG_Z = 6.0         # its lower end, 0.5 over what of the fingers passes under it
# the springs: a plate with slots from both sides in turn, so that beams are left which bend; each side of a drawer has to take half of what the
# heaviest one brings along (checks_rail.py, cushions). A beam is thinnest in its middle, where nothing bends it, and a slot's end wide and round, for there it would tear first
SPRING_X = (WALL - 2.7, WALL - 0.1)      # so thick, 13 layers, 0.1 behind the wall's face: the runner passes over it
SPRING_Y = 31.0 + DEEPER - (JOINT - 92.0)      # its front end in the frame, so far behind it as the runner goes: behind the room of the clip beside, which comes in from the wall's other side
SPRING_H = (4.4, 8.8)       # from its middle to where a slot ends, and to its edge
SLOTS, SLOT = 5, (3.3, 4.0, 1.0, 1.9)         # so many; and so wide: at its round end, in its middle, at its mouth, where two beams meet first, and at the spring's edge
BEAM = 1.9         # a beam between two slots' ends
SPRING_END = (3.2, 3.1)      # what is before the first slot, and behind the last
SPRING_L = sum(SPRING_END) + SLOTS * SLOT[0] + (SLOTS - 1) * BEAM
CORNER = 3.2        # its front corners cut, and the pocket's: that prints as a ceiling, and 12 mm is the longest bridge
POCKET, POCKET_CLR = WALL - 2.85, (0.5, 0.3)   # its pocket's floor: 1.75 mm of the frame's wall behind it; its play along and, on each side, up and down
# and what holds a runner in its outer place, by its stop: two arms behind the spring, part of it. A drawer that is pushed in slides over its runners first, until its first finger is behind the lug again
ARM_L = 16.6        # to where they hold: so long that they bend little (checks_rail.py, click)
ARM = (2.3, 1.0)    # so thick, at the spring and at that end
ARM_IN = 3.1        # their inner sides are so far from the middle: free of the stop's ridge
CATCH, CATCH_R = 0.5, 0.5    # so far in front of the stop's ridge an arm reaches, by a round nose
STEEP, EASY = (math.tan(math.radians(a)) for a in (50, 30))     # the slopes that part them: on the way in, and on the way out
# the runner's own stop: through its web into a groove in the frame's wall, behind the spring
STOP_IN = (JOINT + SPRING_Y + SPRING_L, JOINT + SPRING_Y + SPRING_L + ARM_L - 0.5)     # where in the runner
STOP_X = (WALL - 1.45, WEB_X - 0.05)
STOP_H, STOP_CLR, STOP_NOSE = 2.3, 0.2, 0.6    # half its height; its play in the web; its front corners cut: a way in between the arms
RIDGE = 2.9         # half its height over the ridge near its rear end, outside the web: that clicks it in, and the arms take hold of it
SPLIT = (10.5, 0.85) # it is split from behind, so far and half so wide: so its halves bend
EAR = (1.65, 1.5, 5.3, 1.3)  # by these tweezers take its halves, to press the ridges in: over the web they are only so high, so deep, from so far before its rear end to there
GROOVE = (WALL - 1.7, 3.5)   # its floor: 2.9 mm of the frame's wall behind it; half its height


def runner_range(out: float) -> tuple[float, float]:
    """Where a runner may be with the drawer out so far."""
    return max(0.0, out - ON_RUNNER), min(JOINT, out)


def both(half):
    """An outline (x, z) of a runner from its upper half [(x, h), ...], for it is the same upside down."""
    return poly([(x, RUN_MID + h) for x, h in half] + [(x, RUN_MID - h) for x, h in reversed(half)])


# ---------------------------------------------------------------- the frame's part
def channels(level: int) -> Manifold:
    """Both sides' lips, from the mouth to the bay's back, and the ledges under them: to add to a frame. 0 for the lower drawer, 1 for
    the upper one. A ledge prints as a bridge between the lower lip and the bay's floor; the upper one has a short rib in its place."""
    root, tall = WALL - 0.2, RUN_H + PLAY_Z
    edge = EDGE_X + PLAY_EDGE - PLAY_Z
    lip = [(root, tall), (edge, tall), (edge + UNDER, tall - UNDER), (CHANNEL_X, tall - UNDER), (CHANNEL_X, CHANNEL_H), (root, CHANNEL_H)]
    back, cam = DEPTH - BACK + 0.2, LEDGE_X - HOLD
    # its front corner slopes, so that nothing of a drawer that is pushed home catches on it
    front = [(root, MOUTH), (cam, MOUTH), (LEDGE_X, MOUTH + HOLD)]
    ledge = poly(front + [(LEDGE_X, LEDGE_Y), (root, LEDGE_Y - LEAN * (LEDGE_X - root))])
    foot = poly(front + [(LEDGE_X, LEDGE_Y + 0.2), (root, LEDGE_Y + 0.2 + LEDGE_X - root)])
    left = [along_y(poly([(x, CHANNEL_MID + s * h) for x, h in lip]), MOUTH, back) for s in (-1, 1)]
    left.append(ext(ledge, -GAP - 0.1, CHANNEL_MID - CHANNEL_H + 0.1))
    if level:
        left.append(ext(foot, -GAP - 2, -GAP))
    left = add(left)
    return add([on_side(left, s) for s in ("left", "right")]).translate((0, 0, level * DRAWER_STEP))


def grooves(level: int) -> Manifold:
    """What the springs and the runners' stops need in the frame's walls: to cut from them before channels() are added. A pocket's front end is a
    ceiling as a frame prints, so its corners slope. Behind the spring it is only as high as its arms need, which holds them against a runner on its way in; and behind those as the stop's groove."""
    (floor, half), (long, high), (_, edge) = GROOVE, POCKET_CLR, SPRING_H
    y0, y1, y2, h, arms = SPRING_Y, SPRING_Y + SPRING_L + long, SPRING_Y + SPRING_L + ARM_L + 2, edge + high, ARM_IN + ARM[0] + high + 0.4
    pocket = poly([(y0, CORNER - h), (y0 + CORNER, -h), (y1, -h), (y1, -arms), (y2, -arms), (y2, arms), (y1, arms), (y1, h), (y0 + CORNER, h), (y0, h - CORNER)]).translate((0, CHANNEL_MID))
    left = along_x(pocket, POCKET, WALL + 0.1) + along_y(rect(floor, CHANNEL_MID - half, WALL + 0.1, CHANNEL_MID + half), y2 - 0.1, STOP_IN[1] + 1)
    return add([on_side(left, s) for s in ("left", "right")]).translate((0, 0, level * DRAWER_STEP))


# ---------------------------------------------------------------- the runner, its stop and its spring
def spring() -> Manifold:
    """The left one, in its pocket in the frame, its front end on that's. Upside down it is as good, and that is a right one. Its outline on both faces is a little smaller, and its noses' reach: a first layer
    spreads, and either may be it."""
    (inner, edge), (r, middle, mouth, wide), (first, last) = SPRING_H, np.divide(SLOT, 2), SPRING_END
    outline = poly([(0, CORNER - edge), (CORNER, -edge), (SPRING_L, -edge), (SPRING_L, edge), (CORNER, edge), (0, edge - CORNER)])
    plan, turn = outline, np.radians(np.arange(0, 181, 6))
    for k in range(SLOTS):
        y, up = first + r + k * (SLOT[0] + BEAM), 1 if k % 2 else -1
        sides = [[(middle if beam else r, 0), (mouth, r - inner), (wide, -edge - 0.01)] for beam in (k > 0, k < SLOTS - 1)]     # an end of the spring is no beam
        slot = [(r * math.cos(t), inner - r + r * math.sin(t)) for t in turn] + [(-p, q) for p, q in sides[0]] + sides[1][::-1]
        plan -= poly([(y + p, up * q) for p, q in slot[::up]])
    # an arm, over the middle: thick at the spring, and inside at its end a round nose between two slopes
    y0, y1, (thick, thin), rn = SPRING_L, SPRING_L + ARM_L, ARM, CATCH_R
    tip = y1 + rn / math.sin(math.atan(EASY))
    arm = poly([(y0 - 0.1, ARM_IN - 0.6), (y0, ARM_IN - 0.6), (y0 + 0.5, ARM_IN - 0.25), (y0 + 1.5, ARM_IN), (tip, ARM_IN), (tip, ARM_IN + thin), (y1, ARM_IN + thin), (y0 + 1, ARM_IN + thick), (y0, ARM_IN + thick + 0.6),
                (y0 - 0.1, ARM_IN + thick + 0.6)])
    nose = RIDGE - CATCH + rn
    arm += (circle(rn, y1, nose) + poly([(y1 - rn / math.sin(math.atan(STEEP)), nose), (y1, nose - 0.01), (tip, nose), (tip, ARM_IN + 0.1), (y1 - 1, ARM_IN + 0.1)])).hull()
    plan += arm + arm.mirror((0, 1))
    faces = plan ^ (outline.offset(-BED_IN, JoinType.Miter) + rect(y0 - BED_IN - 0.1, -ARM_IN - thick - BED_IN, tip + 1, ARM_IN + thick + BED_IN)) - rect(y0 + 2, CATCH - BED_IN - RIDGE, tip + 1, RIDGE - CATCH + BED_IN)
    faces -= rect(y0 + 2, -ARM_IN - BED_IN, y1 - 0.5, ARM_IN + BED_IN)
    body = along_x(faces, *SPRING_X) + along_x(plan, SPRING_X[0] + FOOT, SPRING_X[1] - FOOT)
    return body.translate((0, SPRING_Y, CHANNEL_MID))


@functools.cache
def runner(press: int = 0) -> Manifold:
    """The left one of the lowest drawer, shut; turned upside down it is a right one. There is no release on it: whatever is pressed,
    it stays as it is."""
    x0, x1 = RUN_X
    outside = [(x0, RUN_H), (EDGE_X, RUN_H), (EDGE_X + UNDER, RUN_H - UNDER), (x1 - 0.3, RUN_H - UNDER), (x1, RUN_H - UNDER - 0.3)]
    # its opening, from the tray's side: a lead-in, the steps, the undercut, the web
    a, b, c = -0.7, -0.7 - STAIR, -0.7 - 2 * STAIR
    opening = [(x1 + 0.1, LIP + 2 * STAIR + x1 + 0.1 - a), (a, LIP + 2 * STAIR), (a, LIP + STAIR), (b, LIP + STAIR), (b, LIP), (c, LIP),
               (c - UNDER, LIP + UNDER), (WEB_X, LIP + UNDER)]
    y0, y1 = RUN_Y
    body = along_y(both(outside) - both(opening), y0, y1)
    ends = poly([(y0, RUN_MID - RUN_H + 1), (y0 + 1, RUN_MID - RUN_H), (y1 - 1, RUN_MID - RUN_H), (y1, RUN_MID - RUN_H + 1),   # corners cut: a way in
                 (y1, RUN_MID + RUN_H - 1), (y1 - 1, RUN_MID + RUN_H), (y0 + 1, RUN_MID + RUN_H), (y0, RUN_MID + RUN_H - 1)])
    foot = RUN_MID - RUN_H + UNDER                               # where a lug begins, on the runner's lower edge
    front = LUG_Y - LUG_L
    lug = poly([(front - (foot - LUG_Z), foot + 0.1), (front - (foot - LUG_Z), foot), (front, LUG_Z), (LUG_Y, LUG_Z), (LUG_Y, foot + 0.1)])
    lug = along_x(lug, *LUG_X)
    # the stop's hole, wider toward the tray: straight, it would leave a strip on either side that hangs in the air as it prints
    half, wide = STOP_H + STOP_CLR, LIP + UNDER
    hole = along_y(both([(x0 - 1, half), (WEB_X - wide + half, half), (WEB_X, wide), (WEB_X + 0.1, wide)]), STOP_IN[0] - 2 * STOP_CLR, STOP_IN[1])
    deep, high, y2, y3 = HOLLOW
    hollow = ext(poly([(x0 - 1, y2 - 1), (x0 + deep, y2 + deep), (x0 + deep, y3 - deep), (x0 - 1, y3 + 1)]), RUN_MID - high, RUN_MID + high)
    bevel = ext(poly([(x0 - 1, y1 - BEVEL - 1), (x0 - 1, y1 + 1), (x0 + BEVEL + 1, y1 + 1)]), 0, 60)
    return (body ^ along_x(ends, x0 - 1, x1 + 1)) - hole - hollow - bevel + lug + lug.mirror((0, 0, 1)).translate((0, 0, 2 * RUN_MID))


def runner_stop() -> Manifold:
    """In the left runner's web, shut, against the back of its hole, as a pull puts it: a plug, split from behind, that clicks in from the
    tray's side by a ridge on each half; tweezers press those in again (checks_rail.py, stop_comes_out). In the frame's groove the spring's arms hold on to the ridges."""
    (y0, y1), (x0, x1), (long, half) = STOP_IN, STOP_X, SPLIT
    (ear, deep, a, b), x, high = EAR, RUN_X[0], RIDGE - STOP_H
    plug = along_x(poly([(y0, STOP_NOSE - STOP_H), (y0 + STOP_NOSE, -STOP_H), (y1, -STOP_H), (y1, STOP_H), (y0 + STOP_NOSE, STOP_H), (y0, STOP_H - STOP_NOSE)]), x0, x) + block(x, y0, x1, y1, -STOP_H, STOP_H)
    plug -= block(x0 - 1, y1 - long, x1 + 1, y1 + 1, -half, half)
    plug -= add([block(x1 - deep, y1 - a, x1 + 1, y1 - b, *sorted((up * ear, up * 9))) for up in (-1, 1)])
    along = poly([(y1 - 0.2, STOP_H - 0.1), (y1 - 0.2, STOP_H), (y1 - 0.2 - high / STEEP, RIDGE), (y1 - 0.8 - high / STEEP, RIDGE), (y1 - 0.8 - high / STEEP - high / EASY, STOP_H),
                  (y1 - 0.8 - high / STEEP - high / EASY, STOP_H - 0.1)])
    out = poly([(x0, STOP_H - 0.1), (x + 0.15, STOP_H - 0.1), (x + 0.15, STOP_H + STOP_CLR - 0.15), (x + STOP_CLR - high, RIDGE), (x0 + high, RIDGE), (x0, STOP_H)])       # it leaves the hole's edge by a slope
    ridge = along_x(along, x0 - 1, x1) ^ along_y(out, y0, y1)
    return (plug + ridge + ridge.mirror((0, 0, 1))).translate((0, 0, RUN_MID))


def placed(m, side, moved):
    """What is of the left lowest runner, on this side, pulled out by so much."""
    return on_side(m, side).translate((0, -moved, 0))


def runner_at(side: str, moved: float, press: int = 0) -> Manifold:
    return placed(runner(press), side, moved)


def runner_stop_at(side: str, moved: float) -> Manifold:
    return placed(runner_stop(), side, moved)


# ---------------------------------------------------------------- the tray's part
def hinge_faces(which, s):
    """Its two faces, inner and outer, off its middle line, s from its finger: its outer one stays flat at the finger, for the lug passes there."""
    root, end, thick, _ = HINGE[which]
    much, over = FLARE
    near, far = (much * np.clip(1 - v / over, 0, 1) for v in (s, root - end - s))
    return thick / 2 + near + far / 2, -thick / 2 - far / 2


def pressed(which, share):
    """A finger's hinge as it is bent, and what puts the rest of the finger where it is then, which stays straight: share 0 to 1 of
    a press, which moves it PRESS aside at its stop."""
    root, end, thick, slope = HINGE[which]
    long = root - end
    turn = share * PRESS / (end - STOP_Y[which] + long / 2)
    s = np.linspace(-0.5, long + 0.5, 25)                        # it goes on for so much into what it joins
    angle = np.clip(s, 0, long) / long * turn - math.atan(slope)
    x0 = BLADE_X[0] + thick / 2
    steps = np.diff(s, prepend=s[0]) * math.hypot(1, slope)
    middle = np.c_[x0 + slope * (long - s[0]) + np.cumsum(np.sin(angle) * steps), root - s[0] - np.cumsum(np.cos(angle) * steps)]
    normal, (inner, outer) = np.c_[np.cos(angle), np.sin(angle)], hinge_faces(which, s)
    hinge = poly(np.r_[middle + normal * inner[:, None], (middle + normal * outer[:, None])[::-1]])
    x, y = (np.interp(long, s, middle[:, k]) for k in (0, 1))

    def put(m):
        return m.translate((-x0, -end, 0)).rotate((0, 0, math.degrees(turn))).translate((x, y, 0))
    return hinge, put


def on_bed(cs, top):
    """What stands on the bed beside something it must not grow together with."""
    return ext(cs.offset(-BED_IN, JoinType.Miter), 0, FOOT + 0.01) + ext(cs, FOOT, top)


def fingers(press):
    """The two fingers. Each is a blade over its whole height; low down it is thick enough to stand the pull that goes past its middle, and has
    a bump there that goes up to the runner's lug; behind it slopes, for a drawer that is put in."""
    out, (x0, x1), tip = [], BLADE_X, RUN_X[1] - HOLD
    for which, share in enumerate((min(press, 1), max(press - 1, 0))):
        hinge, put = pressed(which, share)
        end, free, stop = HINGE[which][1], END[which], STOP_Y[which]
        taper = (end + free) / 2
        blade = poly([(x0, end), (x1, end), (x1, taper), (TIP_X, free), (x0, free)])
        thick = [(TAIL[0], stop - TAIL_L), (TAIL[0], stop), (tip, stop), (THICK, stop + 3), (THICK, end - 3.5), (x0, end), (x1, end), (x1, taper), (TIP_X, free), (sum(TAIL), stop - TAIL_L)]
        bump = poly([(x0 + 0.1, stop), (tip, stop), (tip, stop + 0.8), (x0 + 0.1, stop + 0.8 + BUMP)])
        solid = on_bed(poly(thick), LOW) + ext(bump, 1, MID - RUN_H + UNDER - 0.4)
        out += [ext(hinge, 0, FINGER_TOP), put(ext(blade, LOW - 0.1, FINGER_TOP) + solid)]
    return add(out)


def rail_room(side: str) -> Manifold:
    """What the fingers need of the tray's side: to cut from it before rail() is added. Its roof slopes 45 degrees, up to the rail's root."""
    top = MID - LIP - 2 * STAIR + RAIL_Z - 0.2                   # just under the rail's lowest step
    profile = poly([(-0.1, -1), (ROOM_X, -1), (ROOM_X, top - ROOM_X), (0, top), (-0.1, top)])
    out = []
    for y0, y1 in ROOMS:
        e = FOOT
        out += [along_y(profile, y0, y1), hull([block(-0.1, y0 - e, ROOM_X + e, y1 + e, -0.01, 0), block(-0.1, y0, ROOM_X, y1, e, e + 0.01)])]
    return on_side(add(out), side)


@functools.cache
def bar() -> Manifold:
    """The left rail without its fingers: what is in the runner, the shoulder in front of it, and a post before each finger."""
    y0, y1 = RAIL_Y
    low, high = MID - LIP - 2 * STAIR + RAIL_Z, MID + LIP - RAIL_Z
    steps = [(0.2, low)]
    for k in range(round(-RAIL_X / STAIR)):
        steps += [(-k * STAIR, low + k * STAIR), (-(k + 1) * STAIR, low + k * STAIR)]
    neck = -0.7 - 2 * STAIR - RAIL_EDGE + RAIL_Z
    top = MID + LIP + UNDER - RAIL_Z
    profile = poly(steps + [(RAIL_X, top), (neck - (top - high), top), (neck, high), (0.2, high)])
    closed, out = SHOULDER
    shoulder = poly([(0.2, low - 3), (0, low - 3), (-out, low - 3 + out), (-out, top), (0.2, top)])
    # a post reaches past its finger's free end, so a pull can't turn that out further than POST_GAP
    x0, x1 = TAIL[0] - POST_GAP - POST, TAIL[0] - POST_GAP
    posts = [on_bed(rect(x0, room - 1, 0.5, room) + rect(x0, room - 1, x1, stop - 0.4), LOW) for (room, _), stop in zip(ROOMS, STOP_Y)]
    return add([along_y(profile, y0, y1), along_y(shoulder, y0, closed), *posts])


@functools.cache
def rail(side: str, press: float = 0) -> Manifold:
    """The rail with its two releases, to add to a tray's side. press: 0 nothing is held, 1 the first one, 2 the second one too; and any
    share of a press between."""
    return on_side(bar() + fingers(press), side)

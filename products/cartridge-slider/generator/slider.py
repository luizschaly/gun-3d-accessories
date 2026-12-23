"""The cartridge slider's geometry: a 50-round box made of a sleeve and a drawer, for any caliber of the cartridge
inserts, built to stand in a wall of boxes. Used by generator/build.py.

The drawer is a light tray (prototype P10): a floor with a round opening and a low ring for each case base, and posts that
carry a thin deck with our hexagonal holes (the cartridge inserts': 1.0 mm over the rim, flats facing the sides) in 10
staggered rows of 5, at the cartridge inserts' pitch; the deck clicks in. box.drawer() is the drawer with a solid hole block,
that light_drawer() hollows; the checks of its outside and springs use it. The sleeve's walls have pockets inside. A
sealing front clicks onto the drawer's plate once and stays there (four hooks): it carries the caliber name and a finger
pull, and seals inside the sleeve's mouth with a self-adhesive closed-cell sponge strip in a channel round its skirt.
Two low rails along the sleeve floor run in grooves under the drawer.

In a wall, a box's sides can't be reached, so everything works from the front (prototypes C3 and C4, in the
repository's history):
  the joint      one low dovetail on all four faces: two rails on the roof, one on the right side per half-height step,
                 channels to match in the floor and the left side, closed at the front. A box slides on from the front
                 onto the box below and the box to its left and stops with the fronts in line. The sleeve is the
                 module's full width, so boxes meet flat on every side.
  the seat lock  a spring tongue in the floor and one in the left wall per half-height step, each with a bump that
                 clicks into a dimple in the roof or the right side of the box below or beside it when the box is on:
                 it holds every box along the wall both ways (the first box too) and presses the joint against its
                 flanks, so a wall doesn't rattle.
  holds shut     a spring arm on the sealing front reaches over the drawer's plate; its bump clicks into a groove
                 across the roof.
  the lock       a spring strip in the front's bottom edge drops its tooth into a hole in a sill under the face as the
                 drawer shuts; lift the strip to open.
  the stop       a square bump on a spring finger in each drawer side stops the drawer, open; a TPU bumper in front of it takes
                 the knock; pinch the fingers to let it go.
  the key        pushed in at the front, in the seam under a box, it presses a tongue in the floor into a pocket below: the
                 box stays put when its drawer is pulled.
  the silica     two arms behind the drawer carry the silica cassette: it comes out with the drawer and lifts off.

Coordinates of the assembled box: x across, y along (the open end at y = 0, the closed end at y = LS), z up. The drawer's
front plate sits in front of y = 0. The sleeve prints standing on its closed end; its STL is stored in that pose and
config.json shows it laid down with "stand": true. The drawer prints flat, as assembled; the front face down.

Why the seal is on a separate front and not the drawer's own plate: the drawer prints flat, so a seal channel round its
plate would cross the plate's bottom edge, on the bed. The front prints face down and its seal runs all the way round.

Materials: the sleeve, the front and the cassette in PETG, the drawer, its deck, the base and the key in PLA, the bumpers in TPU.

Every number below marked "assumption" is an engineering choice, not a measured one: print the fit test first. The fits are
0.05 mm looser than v10's (prototype P11), and what clicks or catches is as much bigger, so it holds as before.
"""
import math
import sys
from pathlib import Path

PROD = Path(__file__).resolve().parent.parent                       # products/cartridge-slider
ROOT = PROD.parent.parent
sys.path.insert(0, str(PROD.parent / "cartridge-inserts" / "generator"))
sys.path.insert(0, str(ROOT / "tools"))
import numpy as np                                                   # noqa: E402
import trimesh                                                       # noqa: E402

import foam as F                                                     # noqa: E402  (the cartridge inserts' foam helpers)
from foam import JoinType, Manifold, ext, union                      # noqa: E402
import configpack as CP                                              # noqa: E402
import geometry as G                                                 # noqa: E402
from geometry import PLA, add, grams, poly, rect, save               # noqa: E402

# ---------------------------------------------------------------- sizes
CI_CFG = CP.load(ROOT / "products" / "cartridge-inserts" / "config.json")
CI_CALS = next(iter(CI_CFG["versions"].values()))["calibers"]   # the current version
# ---------------------------------------------------------------- the module
# Every box is one module: the .308 Win box, which sets it (its 50 rounds in 10 staggered rows of 5 at the cartridge
# inserts' .308 pitch), is the full module. Every caliber's box has the module's width and depth exactly, and its
# height or half of it (the power-of-two steps: 1, 1/2, 1/4 ...; the smallest that holds the round), so any mix of
# boxes stacks and joins side by side: two half-height boxes are one full-height box. Widths: no caliber fits 50 rounds
# in half the width (the hole walls at least WALL_MIN), so every box is full width.
REF_CID = "308-win"
COLS, ROWS = 5, 10                                     # the .308's: 10 rows of 5, every other row offset half a pitch
# per caliber: rows, holes per row, and whether the offset rows have one hole fewer. The default is the .308's
# arrangement; the holes spread evenly over the module's drawer.
LAYOUTS = {"22-lr": (20, 5, False),                    # 100 rounds: the same rows of 5, twice as many rows
           "45-acp": (11, 5, True)}                    # 50 rounds: rows of 5 don't fit the width with walls >= WALL_MIN
WALL_MIN = 1.72                                        # thinnest wall between holes: the 9mm's in the cartridge inserts
HEAD_MIN = 0.5                                         # least room over the round's maximum overall length (assumption)


def hex_wall(px, py, af):
    """The thinnest wall between hexagonal holes (flats facing x) at this pitch: neighbours in a row, in the next row
    (offset half a pitch) and two rows on. Separating-axis gap over the three flat normals."""
    normals = [(1.0, 0.0), (0.5, 3 ** 0.5 / 2), (-0.5, 3 ** 0.5 / 2)]
    return min(max(abs(dx * nx + dy * ny) for nx, ny in normals) - af for dx, dy in ((px, 0), (px / 2, py), (0, 2 * py)))


def set_caliber(cid):
    """Size everything below for one caliber of the cartridge inserts: its hole and block height, in the module."""
    global CID, INS, CAL, PX, PY, AF, AC, BLOCK_W, BLOCK_L, WD, LD, HD, WS, MW, C_DRAWER, NROWS, NCOLS, ALT, DECK, HOOK
    ref = next(c for c in CI_CALS if c["id"] == REF_CID)
    rcal = G.caliber(ref)
    rpx, rpy = ref["layout"]["pitch_x_y"]
    BLOCK_W = (COLS - 0.5) * rpx + rcal["d"]            # the module's hole block across (79.65) ...
    BLOCK_L = (ROWS - 1) * rpy + rcal["d"] * 2 / 3 ** 0.5   # ... and along (143.24)
    WD = BLOCK_W + 2 * SIDE                            # drawer width
    LD = FRONT_GAP + BLOCK_L + REAR                    # drawer body length (inside the sleeve)
    WS = WD + 2 * (CLR + WALL)                         # sleeve outside width, without its thicker left wall
    MW = WS + EDGE                                     # the module's width: the sleeve's, all of it
    CID = cid
    INS = next(c for c in CI_CALS if c["id"] == cid)
    CAL = G.caliber(INS)                                # 9mm: d 10.96, depth 13.36, H 14.96, oal 29.69, floor 1.6
    AF, AC = CAL["d"], CAL["d"] * 2 / 3 ** 0.5         # hex across flats (x), across corners (y)
    NROWS, NCOLS, ALT = LAYOUTS.get(cid, (ROWS, COLS, False))
    PX = (BLOCK_W - AF) / (NCOLS - 1 if ALT else NCOLS - 0.5)   # spread over the block (the .308: its own pitch)
    PY = (BLOCK_L - AC) / (NROWS - 1)
    if cid == REF_CID:
        PX, PY = rpx, rpy                              # the module's own: exactly, not to the last digit of the spread
    assert hex_wall(PX, PY, AF) >= WALL_MIN - 1e-9, (cid, PX, PY, hex_wall(PX, PY, AF))
    HD = CAL["H"]                                      # drawer height = the inserts' hole block height (9mm: 14.96)
    C_DRAWER = INS["color"]
    DECK = DECKS.get(cid, 2.0)
    hs, _ = box_height()                               # the front's hooks: as tall as fits under its skirt
    room = hs - FLOOR_D - WALL - HD - 1.0 - HOOK_CLR - GAP - SKIRT - 0.6
    HOOK = (HOOK_T, min(HOOK_H, round(room - 0.05, 1)))


def box_height():
    """The box's height and k: it is the module's (the .308's, 78.7) over 2^k, the smallest that holds the round."""
    ref = FLOOR_D + round(REF_CAL["floor"] + REF_CAL["oal"] + HEAD - 0.01, 1) + WALL
    need = FLOOR_D + CAL["floor"] + CAL["oal"] + HEAD_MIN + WALL
    k = max(k for k in range(5) if ref / 2 ** k >= need)
    return ref / 2 ** k, k


WALL = 2.0          # sleeve walls, roof, floor and closed end (assumption)
CLR = 0.35          # drawer to sleeve, per side and over the drawer (assumption for a 0.4 mm nozzle)
SIDE = 3.8          # drawer side walls; behind the drawer they carry the silica cassette
FRONT_GAP = 1.6     # drawer: front plate to the first hole
REAR = 2.0          # drawer: last hole to the rear face
PLATE = 4.0         # drawer front plate thickness
REAR_CLR = 0.5      # drawer rear face to the sleeve's closed end
BAY = 0.0           # silica bay: the sleeve this much longer behind the drawer (set by the builder)
HEAD = 1.2          # room between the rounds' tips and the roof: the .308's, which sets the module height (assumption)
CH = 2.0            # sleeve outer edge chamfer (along y)

X0 = WALL + CLR                                        # drawer's left face

FLOOR_D = 2.8       # the floor: thicker than the walls, for the floor channels and the seat tongue
PAD_INSET = 3.6     # foam drawer: the recess this far in from the drawer sides

# the seal (prototype C2-A; assumptions: print the fit test and the seal test first)
POCKET = 14.0       # the mouth: the sleeve this much longer in front of the drawer's plate
LEAD = 0.8          # lead-in chamfer at the mouth
FACE_T = 2.4        # sealing front: face thickness
GAP = 0.45          # ... its skirt to the sleeve's bore, per side
PULL = (11.0, 3.5, 30.0)   # ... finger pull in its face: opening tall, undercut behind the lip above it, widest (assumptions)
PULL_WALL = 1.2     # ... the pull's walls behind the face
PLATE_IN = 0.35     # drawer plate to the bore, per side (the drawer's own clearance)
FOAM = (6.0, 3.0)   # self-adhesive closed-cell sponge strip (EPDM or silicone), wide x thick (a common size)
CHAN_D = 1.8        # its channel's depth: the strip stands FOAM[1] - (GAP + CHAN_D) = 0.75 mm proud of the bore (25 %)
SKIRT = 3.0         # skirt wall
HOOK_T, HOOK_H = 1.5, 10.0   # hooks: arm thickness (x, the way it flexes); height, at most (HOOK, per caliber: under the skirt)
HOOK_IN = 9.0       # two hooks a quarter of the way in from the drawer's sides, two more this far in
BARB = 0.85         # the barb stands this far out of the arm: the arm flexes this much going through the plate
HOOK_RAKE = 10.0    # ... its catching face and the plate behind it lean this many degrees, so that a pull draws the barb in
HOOK_CLR = 0.3      # hook to slot, barb to the plate's back, skirt to the plate's front
SKIRT_END = -PLATE - HOOK_CLR                          # the front's play on the drawer: 2 x HOOK_CLR along the box
TYPE = ("DejaVu Sans:bold", 14.0, 3.5)   # the front's type: font, the caliber and count (at most), the small lines
RULE = (1.2, 2.6)   # the rule under them: thick, its centre over the pull's opening
ART_IN = 6.0        # the type this far in from the face's sides
ART_D = 0.6         # everything on the face engraved this deep: the second colour (filament change at Z 0.6)
SIDE_LINE = (1.2, 0.6)   # the colour line along each long side of the sleeve: wide, deep
# the drawer's stop (prototype P8; assumptions): a square bump on a spring finger in each drawer side wall runs in a
# groove in the sleeve and stops, solid, on the groove's front end; pinching the fingers' free ends, which stand out of
# the mouth with the drawer at the stop, lets it go. Each finger turns about its thin root (along the print's layers).
STOP_OUT, STOP_CLR = 0.7, 0.25     # the bump past the bore; its groove round it
STOP_Y = -5.5       # the groove's front end in the sleeve: 2 mm behind the sponge strip's band in the mouth
STOP_Z = (15.2, 26.0)   # the bump's square face, bottom and top over the sleeve's foot: over the lower side dimple, under
                    # the half-height box's colour line
FIN_T, HINGE_T, HINGE_L = 1.2, 1.0, 7.0   # finger; its root, that bends: thick, long
FIN_Y0 = 106.0      # its free end (drawer): 11 mm of it stand in front of the mouth with the drawer at the stop
FIN_SLOT = (1.0, 2.0)   # the slot behind it, at the root and at the free end
FIN_RIB = 2.3       # over the drawer's body the finger is this thick, so that it turns about its root
FIN_TOP = (28.0, 6.0)   # its top: at least this high over the sleeve's foot, and this far over the drawer's body
# a soft bumper (TPU) in a pocket in each finger, in front of its bump: it meets the groove's end first
BUMPER = (4.0, 0.7)    # along the box; how deep it sits in the finger
CRUSH = 0.35        # it gives about this much of its length before the stop is hard (assumption)
# the tie panel (prototype P8): where the cassette's arms stand PANEL[1] or more over the drawer's body they are joined
PANEL = (1.8, 25.0)    # its thickness; the free height from which there is one
# the base (prototype P8; assumptions): a box on its own tips over with its full drawer open; it slides onto this plate as
# onto a box below, and the plate's two toes reach forward
BASE_T, BASE_BACK, BASE_TOE, BASE_NOTCH = 4.0, 100.0, 45.0, 46.0   # thick; its back; the toes in front of the box; the gap
                    # between them (a thumb reaches the lock strip)
# the key (prototype P9; assumptions): pushed in at the front, in the seam under a box, it presses a tongue in the box's
# floor down into a pocket in the roof below or in the base: the tongue's square end holds the box while its drawer is pulled
KEY_X = 11.0        # the key's centre, right of the box's: between the floor's seat tongue and the right floor channel
KEY_TONGUE = (8.0, 1.2, 22.0)   # the locking tongue in the floor: wide, thick, long; its free end in front, its root behind
KEY_TIP = -9.0        # its free end: 5 mm behind the front of the roof below
KEY_SLIT = 0.6          # round it
KEY_SLOT = 1.8       # the key's slot and the chamber over the tongue: this high over the seam (0.9 mm of floor over it)
KEY_DROP = 1.0          # the key presses the tongue's end this far down, into ...
KEY_POCKET = (0.25, 1.1, 0.4)   # ... the pocket: in front of the tongue's end, deep (0.9 mm of roof under it), beside it
KEY = (8.0, 0.2, 9.0)       # the key: wide, clear all round, its tab in front of the box
KEY_IN = 6.0        # it reaches this far over the tongue
KEY_LEG = (1.0, 0.7, 14.0, 0.45) # its two spring legs: wide, the slot beside each, long, the bump that clicks behind the slot
BASE_FOOT = (10.0, 0.8, 3.0)     # stick-on rubber feet: across, the recess's depth, thick (a common size)
BASE_SCREW = (4.4, 8.6, 45.0)    # screw holes for 4 mm countersunk screws: hole, head; their place along the box
PARK = (0.2, 1.7)   # the key's parking slot in the base's right toe: play per side, deep
TETHER = 3.5        # ... and the hole beside it, for a loop of string to the key
# less plastic (prototype P10; assumptions). 1.35 = three lines of a 0.4 mm nozzle
SKIN = dict(roof=1.35, floor=1.6, left=1.35, right=1.35)   # the sleeve's walls behind a pocket
P_RIB, P_CELL, P_SMALL = 4.0, (13.0, 21.0), 6.5     # between the pockets; a pocket across the wall and along the box (about); one
                    # that doesn't fit is tried as its quarters, down to this size
SIDE_CELL = (9.0, 14.0)    # ... the sides' pockets are smaller: they take the knocks
P_LANE = 24.0       # the floor keeps its thickness this far in from the bore's sides: the drawer slides there
DECKS = {"308-win": 3.0}   # the hole deck's thickness where it isn't 2 mm (its webs are 1.8 mm wide)
DECK_LOW, DECK_CLR = 1.0, 0.3   # the hole deck: its top under the drawer's rim, its play per side
DECK_CLICK = (0.65, 10.0)   # the bumps in the tray's end walls over the deck: out of the wall, wide
RING = (0.9, 2.5)   # the ring round each case base: wall, over the floor
POST_SPACING = 22.0     # the posts under the deck or the pad: at least this far apart, as the inserts' foam deck
CUP_IN = 4.0        # seal test cup: room behind y = 0 for the front's hooks (they reach 1.45 mm), then a WALL back
# floor rails, in grooves under the drawer's side walls
RAIL = (2.6, 1.4, 0.6)   # base, top, height (45 degree flanks)
RAIL_CLR = 0.2      # rail to groove, per flank and over the rail: less than CLR, so the rails steer the drawer
RAIL_RAMP = 3.0     # the rails start at the drawer plate's front with a ramp this long
# the joint (prototype C3; assumptions): one low dovetail, the same on every face
EDGE = 3.4          # the sleeve's left wall this much thicker than the others: the module's width is WS + EDGE
J = (1.3, 4.5, 6.5)     # rail: height, neck (at the face), tip. Low: the floor under its channel is only FLOOR_D - 1.5
J_CLR = 0.25        # rail to channel, all round
J_SEG = 30.0        # the rails in two pieces this long, at the front and the back (less to slide)
J_CAP = (1.0, 2.5)  # end cap on each rail's back end: the same dovetail this much wider per side; its root block this
                    # long. It sits in a dovetail pocket at the back of the channel above or beside it, J_CLR all round
                    # (not a stop: the channel's closed front end stops the box)
# the cap click (assumptions): a spring finger (a plain bar, so it flexes past the pocket's undercut) reaches forward
# from the cap's root block over a gap; a ridge across it
# rides under the pocket's roof while the box slides on and drops into a dimple in it when the box is fully back
CAP_FINGER = (10.0, 0.64)   # the finger: free length; the gap under it (it is J[0] - gap thick)
CAP_BUMP = (0.58, 1.0, 2.0) # the ridge: tall, flat top along the box, its centre this far from the finger's free end
CAP_DEPTH = 0.15    # the dimple: this deep over the pocket's roof, CAP_CLR round the ridge; the finger stays flexed
CAP_CLR = 0.1
# the seat lock (assumptions): a tongue cut free in the floor and in the left wall (one per half-height step), along y,
# its root behind and its free end near the front; a bump with 45 degree flanks on its outer face clicks into a dimple
# in the roof or the right side of the box below or beside it
SEAT_W, SEAT_SLIT = 10.0, 0.6      # tongue: wide; the slits round it
SEAT_L = {"floor": 20.0, "side": 30.0}   # ... long: the side one more, it bends the furthest (across the print's layers)
SEAT_Y = 2.0        # its free end, behind the mouth; the bump's centre SEAT_YB further back
SEAT_YB = 1.7
FLOOR_SEAT = (1.0, 0.9, 0.8)    # floor tongue: thick, the gap behind it, the bump (its flex while sliding on)
SIDE_SEAT = (1.9, 1.25, 1.1)    # side tongue: the same; stiffer, it presses the side joint against its flanks
SIDE_Z = 8.0        # the side tongues' centres over each half-height step's foot (the side rails are at its middle)
SEAT_DEPTH = 0.4    # the dimples: as deep as the bump's top SEAT_DEPTH, SEAT_CLR round it: the tongues stay flexed
SEAT_CLR = 0.15
# holds shut (prototype C3-A; assumptions): a spring arm on the front, its bump in a groove across the roof
ARM = (9.0, 1.2)    # the arm: wide, thick
BUMP_H = 0.65       # its bump: 45 degree flanks, 0.8 top; stands 0.3 into the roof while it slides
ROOF_CLR = 0.35     # the arm's riser to the roof
GROOVE_CLR = 0.2    # the roof groove round the bump
# the lock (prototype C3-B; assumptions)
SILL_CLR = 0.35     # the face's bottom edge over the sill
STRIP = (26.0, 1.4, 1.9)   # the spring strip in the face's bottom edge: long, tall; the slot over it (its lift)
TOOTH = (4.0, 1.1)  # the strip's tooth: wide, into the sill hole
# the silica cassette on the drawer (prototype C3-D; assumptions)
SILICA_T = 8.0      # cassette thickness along the box, 1.2 mm walls
SILICA_CLR = 0.5    # ... to the sleeve's closed end and under the roof
BAY = SILICA_T + SILICA_CLR   # the sleeve this much longer behind the drawer: the cassette's room
CAS_CLR = 0.35      # cassette to the carrier arms
CAS_RIB = (0.6, 3.0, 0.25)  # cassette ribs into the arms' slots: out, wide, clearance
E_PLA = 3500.0      # PLA's stiffness for the spring estimates, MPa (an assumed typical value)
E_PETG = 2100.0     # PETG's: the sleeve and the sealing front (an assumed typical value)
MU = 0.3            # friction, for the force estimates (assumption)
FIT_L = 38.0        # the fit test's sleeve piece: the sleeve's first FIT_L mm (its side tongues whole)
TAN22 = math.tan(math.radians(22.5))
REF_CAL = G.caliber(next(c for c in CI_CALS if c["id"] == REF_CID))
set_caliber("9mm-luger")

C_SLEEVE, C_ROUND = "#7E8A94", "#C9A54C"
C_FRONT, C_STRIP, C_TPU = "#5E6B75", "#1E2328", "#E8542F"


def along_y(cs, y0, y1):
    """A cross-section drawn in (x, z), extruded along y from y0 to y1."""
    return Manifold.extrude(cs, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def along_x(cs, x0, x1):
    """A cross-section drawn in (y, z), extruded along x from x0 to x1."""
    return Manifold.extrude(cs, x1 - x0).transform([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


def mirror_box(m, xc):
    """Mirror a cutter or feature across x = xc (the box's centre line)."""
    return m.mirror((1, 0, 0)).translate((2 * xc, 0, 0))


def both_sides(m):
    """A drawer or sleeve feature on the left, and mirrored on the right."""
    return m + mirror_box(m, WS / 2)


def holes():
    """Hole centres, front row first, in drawer coordinates (= assembled, drawer shut)."""
    pts = []
    for r in range(NROWS):
        y = FRONT_GAP + AC / 2 + r * PY
        x0 = X0 + SIDE + AF / 2 + (PX / 2 if r % 2 else 0.0)
        pts += [(x0 + i * PX, y) for i in range(NCOLS - (1 if ALT and r % 2 else 0))]
    return pts


def front_label():
    """What the sealing front says: the caliber and how many rounds the drawer holds."""
    return f"{INS['label']} {len(holes())} / {INS['name']} ROUNDS"


def layout_text():
    """The arrangement in words: "10 staggered rows of 5", "11 staggered rows of 5 and 4"."""
    return f"{NROWS} staggered rows of {NCOLS}" + (f" and {NCOLS - 1}" if ALT else "")


def hole_cutters(pts, z0):
    d = G.Design(cal=CAL, outline=None, notches=None, holes=pts)
    one = G.hole_cutter(d)                               # hex, 0.6 top chamfer, round opening in the floor
    return add([one.translate((x, y, z0)) for x, y in pts])


# ---------------------------------------------------------------- the box
class Box:
    def __init__(self):
        self.floor = FLOOR_D
        self.hs, self.module_h = box_height()               # height 1 / 2^module_h of the module
        self.hm = self.hs * 2 ** self.module_h / 2                                # a half-height step: the side joints sit in each one
        self.hin = self.hs - self.floor - WALL              # inside height over the floor
        self.head = self.hin - CAL["floor"] - CAL["oal"]    # room over the round's maximum length
        self.bay = BAY
        self.ls = LD + REAR_CLR + self.bay + WALL
        self.alone = False      # without the side joint, for separate columns (the sleeve-column file)
        self.key_d = 0.0        # the key's tongue pressed down this far
        self._pockets = None    # the sleeve's pockets, placed once
        self.flexed = False     # the front's springs flexed (the arm down, the lock strip up): for the slide checks
        self.seat_d = (0.0, 0.0)   # how far the seat tongues (floor, side) are pushed in: as printed, none
        self.cap_d = 0.0        # how far the cap fingers are pushed in toward the face: as printed, none

    def zr(self):
        return self.floor + self.hin                        # the roof's underside

    def outline(self):
        return G.chamfer_rect(MW, self.hs, CH, -EDGE, 0)

    # sleeve ----------------------------------------------------------
    def sleeve(self):
        """The sleeve: the module's full width, the mouth with its lead-in, the floor rails, the sill under the face with
        the lock's hole, the joint, the roof groove for the click, the seat lock's tongues and dimples, the key's tongue and
        pocket, and the pockets in the walls' inner faces."""
        ls, fl = self.ls, self.floor
        body = along_y(self.outline(), 0, ls) - along_y(rect(WALL, fl, WS - WALL, fl + self.hin), -1, ls - WALL)
        body -= self.roof_label()
        body += along_y(self.outline() - self.bore(), -POCKET, 0.5)          # the mouth
        body -= self.lead_in()
        body += self.sill()
        rails, chans, _ = self.joint()
        body = body + self.rails() + rails - chans - self.click_groove()
        body -= self.side_line() + self.stop_relief()
        cuts, tongues, dimples = self.seat()
        body = body - dimples - cuts + tongues
        # the key: over its slot the mouth's lead-in is filled up to the sill's height (it would leave 0.2 mm of floor)
        x, w = self.key_x(), KEY_TONGUE[0] / 2 + KEY_SLIT + 0.5
        fill = ext(rect(x - w, -POCKET - 0.2, x + w, -POCKET + LEAD + 0.1), KEY_SLOT, self.floor - SILL_CLR)
        body = body + fill - self.key_cuts() + self.key_tongue(self.key_d) - self.key_pocket(self.hs)
        if self._pockets is None:
            self._pockets = self.pockets(body)
        return body - self._pockets

    # the pockets in the sleeve's walls ----------------------------------
    def pocket_cells(self):
        """Every pocket, as (face, u0, u1, y0, y1, make): make gives (solid, the wall it needs solid: the skin behind
        it and 1 mm round it)."""
        fl, ls, out = self.floor, self.ls, []
        ztop, xr = fl + self.hin, WS - WALL
        depth = dict(roof=WALL, floor=fl, left=WALL + EDGE, right=WALL)

        def make(face, u0, u1, y0, y1):
            d = depth[face] - SKIN[face]

            def solid(pts, a, b):
                return Manifold.hull_points(np.array([self._at(face, y, q, u, ztop, xr) for u in (a, b) for y, q in pts], float))
            # its front end (up, as the sleeve prints) slopes 45 degrees: no bridge
            return (solid([(y0, -0.01), (y1, -0.01), (y1, d), (min(y0 + d, y1 - 0.5), d)], u0, u1),
                    solid([(y0 - 1, 0.05), (y1 + 1, 0.05), (y1 + 1, d + SKIN[face] - 0.05), (y0 - 1, d + SKIN[face] - 0.05)], u0 - 1, u1 + 1))

        def split(a, b, w):
            n = max(1, round((b - a + P_RIB) / (w + P_RIB)))
            s = (b - a + P_RIB) / n
            return [(a + k * s, a + (k + 1) * s - P_RIB) for k in range(n)]
        us = dict(roof=split(WALL + 4, xr - 4, P_CELL[0]), floor=split(WALL + P_LANE, xr - P_LANE, P_CELL[0]),
                  left=split(fl + 3, ztop - 3, SIDE_CELL[0]), right=split(fl + 3, ztop - 3, SIDE_CELL[0]))
        for f, q in us.items():
            out += [(f, *u, *y) for y in split(3.0, ls - 6.0, (P_CELL if f in ("roof", "floor") else SIDE_CELL)[1]) for u in q]
        return out, make

    def _at(self, face, y, q, u, ztop, xr):
        return {"roof": (u, y, ztop + q), "floor": (u, y, self.floor - q), "left": (WALL - q, y, u), "right": (xr + q, y, u)}[face]

    def pockets(self, S):
        """The pockets that fit; a cell that doesn't is tried again as its halves and quarters."""
        cells, make = self.pocket_cells()
        good, whole = [], 0

        def half(a, b):
            m, h = (a + b) / 2, P_RIB / 2
            return [(a, m - h), (m + h, b)] if m - h - a >= P_SMALL else [(a, b)]

        def put(face, u0, u1, y0, y1):
            p, t = make(face, u0, u1, y0, y1)
            if (t - S).volume() < 0.01:
                good.append(p)
                return True
            return False
        for face, u0, u1, y0, y1 in cells:
            if put(face, u0, u1, y0, y1):
                whole += 1
                continue
            for a, b in half(y0, y1):
                if not put(face, u0, u1, a, b):
                    for u in half(u0, u1):
                        if u != (u0, u1):
                            put(face, *u, a, b)
        self.n_pockets = dict(whole=whole, of=len(cells), all=len(good))
        return add(good)

    def side_line(self):
        """The colour line along each long side, engraved SIDE_LINE deep: in the top run clear of the side joints, between
        the joint's front and back rail pieces (and behind the fit test's piece). The front's rule, carried round."""
        w, d = SIDE_LINE
        y_r = -POCKET + 1.0 + J_CLR
        y_f = self.ls - 1.0 - J_CAP[1] - CAP_FINGER[0]
        y0, y1 = max(y_r + J_SEG, FIT_L) + 6.0, y_f - 1.0 - J_SEG - 6.0
        z0 = max([CH + 1.5] + [zc + J[2] / 2 + J_CLR + 1.5 for zc in self.side_zs(self.hm / 2, J[2] / 2 + J_CLR + 2.0)])
        zm = (z0 + self.hs - CH - 1.5) / 2
        cs = rect(y0, zm - w / 2, y1, zm + w / 2)
        return add([along_x(cs, WS - d, WS + 1), along_x(cs, -EDGE - 1, -EDGE + d)])

    def joint(self, clr=J_CLR):
        """Rails (roof, right side) and channels (floor, left side): one profile in (u across, v out of the face).
        Channels are the rail grown clr all round, closed at the front by a 45 degree end (the sleeve prints standing on
        its closed end), open at the back with a 0.5 mm flare; rails in two J_SEG pieces with 45 degree ends, then an end
        cap (J_CAP): a root block and a spring finger forward of it (CAP_FINGER) with a ridge across it (CAP_BUMP),
        pushed in by self.cap_d. Each channel widens at its back into a pocket that takes the cap (a 45 degree step in
        front of it), with a dimple for the ridge in its roof, so a box sliding on never passes its narrow channel over
        a cap, and the ridge clicks into the dimple when the box is fully back. The side joints sit in the middle
        of each half-height step. Returns (rails with their caps, channels, side joint heights)."""
        hs, ls = self.hs, self.ls
        h, n, t = J
        c = clr
        rail_uv = [(-n / 2, -0.01), (n / 2, -0.01), (t / 2, h), (-t / 2, h)]
        root_uv = [(-n / 2, -0.01), (n / 2, -0.01), (n / 2, 0.01), (-n / 2, 0.01)]
        slit_uv = [(-n / 2 - c, -1.0), (n / 2 + c, -1.0), (n / 2 + c, 0.01), (-n / 2 - c, 0.01)]
        zs = [] if self.alone else self.side_zs(self.hm / 2, t / 2 + c + 2.0)
        y_c = -POCKET + 1.0                                  # the channels' closed ends
        y_r = y_c + c                                        # the rails' fronts: on the channels' ends, fronts in line
        y_end = ls - 1.0
        e, cl = J_CAP                                        # the cap: the rail's dovetail, e wider per side; its root cl long
        lf, g = CAP_FINGER
        hb, bt, bc = CAP_BUMP
        d = self.cap_d
        cap_uv = [(-n / 2 - e, -0.01), (n / 2 + e, -0.01), (t / 2 + e, h), (-t / 2 - e, h)]
        cap_root = [(-n / 2 - e, -0.01), (n / 2 + e, -0.01), (n / 2 + e, 0.01), (-n / 2 - e, 0.01)]
        wf = n / 2 + e - 0.2                                 # the finger: a plain bar, 0.4 clear of the pocket's
        finger_uv = [(-wf, g - d), (wf, g - d), (wf, h - d), (-wf, h - d)]   # narrowest, so it flexes past the undercut
        pslit_uv = [(-n / 2 - e - c, -1.0), (n / 2 + e + c, -1.0), (n / 2 + e + c, 0.01), (-n / 2 - e - c, 0.01)]
        y_f = y_end - cl - lf                                # the finger's free end: the cap's front
        y_b = y_f + bc                                       # the ridge's centre (the dimple's, with the fronts in line)
        wb = wf - 0.3                                        # the ridge's half width across
        y_p = y_f - c                                        # the pocket's front, full width from here back
        step = e                                             # channel to pocket: e wider per side, a 45 degree taper

        def slab(m, w, v0, v1, y0, y1):
            return along_y(poly([m(*p) for p in [(-w, v0), (w, v0), (w, v1), (-w, v1)]]), y0, y1)

        def seg(prof, root, y0, y1):
            return (Manifold.batch_hull([along_y(root, y0, y0 + 0.01), along_y(prof, y0 + h, y0 + h + 0.01)]) + along_y(prof, y0 + h, y1 - h)
                    + Manifold.batch_hull([along_y(prof, y1 - h - 0.01, y1 - h), along_y(root, y1 - 0.01, y1)]))

        def rail(m):
            prof, root = poly([m(*p) for p in rail_uv]), poly([m(*p) for p in root_uv])
            cap, croot = poly([m(*p) for p in cap_uv]), poly([m(*p) for p in cap_root])
            end = along_y(cap, y_end - cl, y_end - h) + Manifold.batch_hull([along_y(cap, y_end - h - 0.01, y_end - h), along_y(croot, y_end - 0.01, y_end)])
            finger = along_y(poly([m(*p) for p in finger_uv]), y_f, y_end - cl + 0.5)
            ridge = Manifold.batch_hull([slab(m, wb, h - d - 0.01, h - d, y_b - bt / 2 - hb, y_b + bt / 2 + hb),
                                         slab(m, wb, h - d + hb - 0.01, h - d + hb, y_b - bt / 2, y_b + bt / 2)])
            return seg(prof, root, y_r, y_r + J_SEG) + seg(prof, root, y_f - 1.0 - J_SEG, y_f - 1.0) + end + finger + ridge

        def dimple(m):                                       # the ridge's top CAP_DEPTH, seated, grown CAP_CLR
            r0, r1 = h + c, h + c + CAP_DEPTH + CAP_CLR
            w0 = bt / 2 + CAP_DEPTH + CAP_CLR * TAN22
            return Manifold.batch_hull([slab(m, wb + CAP_CLR, r0 - 0.3, r0, y_b - w0 - 0.3, y_b + w0 + 0.3),
                                        slab(m, wb + CAP_CLR, r1 - 0.01, r1, y_b - bt / 2 - CAP_CLR * TAN22, y_b + bt / 2 + CAP_CLR * TAN22)])

        def channel(m):
            cav = poly([m(*p) for p in rail_uv]).offset(c, JoinType.Miter) + poly([m(*p) for p in slit_uv])
            slit = poly([m(*p) for p in slit_uv])
            pocket = poly([m(*p) for p in cap_uv]).offset(c, JoinType.Miter) + poly([m(*p) for p in pslit_uv])
            return (Manifold.batch_hull([along_y(slit, y_c, y_c + 0.01), along_y(cav, y_c + h + c, y_c + h + c + 0.01)])
                    + along_y(cav, y_c + h + c, y_p)
                    + Manifold.batch_hull([along_y(cav, y_p - step - 0.01, y_p - step), along_y(pocket, y_p, y_p + 0.01)])
                    + along_y(pocket, y_p, ls + 1)
                    + dimple(m)
                    + Manifold.batch_hull([along_y(pocket, ls - 0.6, ls - 0.59), along_y(pocket.offset(0.5, JoinType.Miter), ls + 0.01, ls + 1)]))
        rails = [rail(lambda u, v, xc=xc: (xc + u, hs + v)) for xc in jx()] + [rail(lambda u, v, zc=zc: (WS + v, zc + u)) for zc in zs]
        chans = [channel(lambda u, v, xc=xc: (xc + u, v)) for xc in jx()] + [channel(lambda u, v, zc=zc: (-EDGE + v, zc + u)) for zc in zs]
        return add(rails), add(chans), zs

    def side_zs(self, z0, half):
        """Heights z0 up each half-height step of this box, where a feature half tall still fits 2 mm under the roof."""
        return [z0 + k * self.hm for k in range(4) if z0 + k * self.hm + half + 2.0 < self.hs]

    # the seat lock -----------------------------------------------------
    def seat_local(self, kind):
        """One seat tongue in a local frame (x across it, y along the box, z into the wall from its outer face, so z < 0 is
        outside): (pocket, tongue with its bump as printed, the dimple it clicks into, cut in the neighbour's face)."""
        t, g, h = FLOOR_SEAT if kind == "floor" else SIDE_SEAT
        W, L, s, y0 = SEAT_W, SEAT_L[kind], SEAT_SLIT, SEAT_Y
        pocket = ext(rect(-W / 2 - s, y0 - s, W / 2 + s, y0 + L), -1.0, t + g)
        tongue = ext(rect(-W / 2, y0, W / 2, y0 + L + 1.0), 0.0, t)          # 1 mm into its root
        bump_cs = seat_bump_cs(h)
        bump = along_x(bump_cs, -W / 2 + 1.0, W / 2 - 1.0)
        prot = bump_cs.translate((0, h - SEAT_DEPTH)) ^ rect(-100, -10, 100, 0)  # the bump's top SEAT_DEPTH, seated
        cav = prot.offset(SEAT_CLR, JoinType.Miter)
        b = cav.bounds()
        dimple = along_x(cav + rect(b[0], 0, b[2], 1.0), -W / 2 + 1.0 - 0.3, W / 2 - 1.0 + 0.3)
        return pocket, tongue + bump, dimple

    def seat_frames(self):
        """[(kind, placement)]: the floor tongue at the module's middle, a side tongue in each half-height step."""
        xm = -EDGE + MW / 2
        out = [("floor", lambda m: m.translate((xm, 0, 0)))]
        for zc in [] if self.alone else self.side_zs(SIDE_Z, SEAT_W / 2 + SEAT_SLIT):
            out.append(("side", lambda m, zc=zc: m.transform([[0, 0, 1, -EDGE], [0, 1, 0, 0], [-1, 0, 0, zc]])))
        return out

    def seat(self):
        """(pockets, tongues pushed in by seat_d, dimples): the tongues in the floor and the left wall; the dimples their
        neighbours' tongues click into, in this box's roof and right side."""
        cuts, tongues, dimples = [], [], []
        for kind, place in self.seat_frames():
            pocket, tongue, dimple = self.seat_local(kind)
            d = self.seat_d[0 if kind == "floor" else 1]
            cuts.append(place(pocket))
            tongues.append(place(tongue.translate((0, 0, d))))
            dimples.append(place(dimple).translate((0, 0, self.hs) if kind == "floor" else (MW, 0, 0)))
        return add(cuts), add(tongues), add(dimples)

    def bore(self):
        return rect(WALL, self.floor, WS - WALL, self.floor + self.hin)

    def lead_in(self):
        return Manifold.batch_hull([along_y(self.bore().offset(LEAD, JoinType.Miter), -POCKET - 1, -POCKET),
                                    along_y(self.bore(), -POCKET + LEAD, -POCKET + LEAD + 0.01)])

    def rail_xs(self):
        return (X0 + SIDE / 2, X0 + WD - SIDE / 2)        # under the drawer's side walls

    def rails(self):
        """Two rails along the floor from the drawer plate's front to the closed end, a ramp at their front."""
        b, t, h = RAIL
        fl, y0, y1 = self.floor, -PLATE, self.ls - WALL + 0.01
        out = []
        for x in self.rail_xs():
            prof = poly([(x - b / 2, fl - 0.01), (x + b / 2, fl - 0.01), (x + t / 2, fl + h), (x - t / 2, fl + h)])
            flat = poly([(x - b / 2, fl - 0.01), (x + b / 2, fl - 0.01), (x + b / 2, fl + 0.001), (x - b / 2, fl + 0.001)])
            out += [Manifold.batch_hull([along_y(flat, y0, y0 + 0.01), along_y(prof, y0 + RAIL_RAMP, y0 + RAIL_RAMP + 0.01)]),
                    along_y(prof, y0 + RAIL_RAMP, y1)]
        return add(out)

    def grooves(self, y1=None):
        """The rails' grooves under the drawer (plate and the cassette's arms included), RAIL_CLR round the rail, with a 45
        degree peaked roof (the drawer prints flat: no bridge)."""
        b, t, h = RAIL
        c, fl = RAIL_CLR, self.floor
        y1 = LD + REAR_CLR + SILICA_T + 5 if y1 is None else y1
        return add([along_y(poly([(x - b / 2 - c, fl - 1), (x + b / 2 + c, fl - 1), (x + b / 2 + c, fl), (x + t / 2 + c, fl + h + c),
                                  (x, fl + h + t / 2 + 2 * c), (x - t / 2 - c, fl + h + c), (x - b / 2 - c, fl)]), -PLATE - 1, y1)
                    for x in self.rail_xs()])

    def roof_label(self):
        """A recessed panel on the roof, the caliber name standing in it."""
        top = self.hs
        pw = min(32.0, WS / 2 - 8.0)
        name = INS["name"].upper()
        b = G.text2d(name, 5.0).bounds()
        if (pw - 5) / (b[2] - b[0]) < 0.7:              # a long name would shrink under 3.5 mm: the short label
            name = INS["label"]
        panel = G.chamfer_rect(pw, 12, 1.5, WS / 2 - pw / 2, 8.0)
        txt = G.text2d(name, 5.0, max_w=pw - 5).translate((WS / 2, 14.0))
        return ext(panel - txt, top - 0.6, top + 1)

    # the click: a spring arm on the front, its bump in a groove across the roof ----------------
    def arm_y(self):
        """Along y: the skirt's end (the arm's slope starts), the slope's top, the bump's centre, the arm's end; and the arm's top."""
        zt = self.zr() - GAP - SKIRT - 0.3                  # the arm's top under the skirt's top wall
        y1 = SKIRT_END
        y2 = y1 + (self.zr() - ROOF_CLR - zt)               # 45 degrees up to the roof
        yb = y2 + 1.2
        return zt, y1, y2, yb, yb + 1.2

    def bump_cs(self):
        _, _, _, yb, _ = self.arm_y()
        z = self.zr() - ROOF_CLR
        return poly([(yb - 1.0, z - 0.01), (yb + 1.0, z - 0.01), (yb + 0.4, z + BUMP_H), (yb - 0.4, z + BUMP_H)])

    def arm(self):
        """The spring arm (assembled): from the front's face along the skirt's top wall, 45 degrees up behind the skirt
        to the roof, with a bump on its end. All along y, so it prints standing on the face (the front prints face down)."""
        zt, y1, y2, yb, ye = self.arm_y()
        T, s = ARM[1], ARM[1] * TAN22
        z3 = self.zr() - ROOF_CLR
        cs = poly([(-POCKET - 0.01, zt), (y1, zt), (y2, z3), (ye, z3), (ye, z3 - T), (y2 + s, z3 - T), (y1 + s, zt - T),
                   (-POCKET - 0.01, zt - T)]) + self.bump_cs()
        return along_x(cs, WS / 2 - ARM[0] / 2, WS / 2 + ARM[0] / 2)

    def click_groove(self):
        return along_x(self.bump_cs().offset(GROOVE_CLR, JoinType.Miter), WS / 2 - ARM[0] / 2 - 0.3, WS / 2 + ARM[0] / 2 + 0.3)

    def arm_notch(self):
        """The slot in the drawer's plate the arm's end goes through, deep enough for the arm flexed."""
        a = self.arm() ^ ext(rect(-200, -PLATE - 0.6, 400, 0.6), -10, 200)
        zn = a.bounding_box()[2] - (ROOF_CLR + BUMP_H - 0.25)      # as far as make_front lowers it, flexed
        assert zn > self.floor + HD + 1.0, zn
        return ext(rect(WS / 2 - ARM[0] / 2 - 0.4, -PLATE - 1, WS / 2 + ARM[0] / 2 + 0.4, 0.01), zn, self.zr() + 1)

    # the lock: a strip in the face's bottom edge, its tooth in a hole in the sill under the face ----------------
    def sill(self):
        """A sill under the front's face (the sleeve's floor carried forward to the face's front), SILL_CLR under it,
        with the lock's hole behind a 1 mm lip."""
        cs = self.outline() ^ rect(0, -1, WS, self.floor - SILL_CLR)
        return along_y(cs, -POCKET - FACE_T, -POCKET + 0.01) - self.sill_hole()

    def strip_x(self):
        return WS / 2 - STRIP[0] / 2, WS / 2 + STRIP[0] / 2     # free end, root

    def tooth_cs(self):
        """The tooth in (y, z): a square front face (it holds), a 45 degree back (the sill's edge lifts it on the way in)."""
        fl = self.floor
        st = fl - SILL_CLR
        zb = st - TOOTH[1]
        return poly([(-15.2, fl + 0.01), (-14.05, fl + 0.01), (-14.05, st), (-14.05 - (st - zb), zb), (-15.2, zb)])

    def tooth(self):
        x0, _ = self.strip_x()
        return along_x(self.tooth_cs(), x0 + 1.5, x0 + 1.5 + TOOTH[0])

    def sill_hole(self):
        x0, _ = self.strip_x()
        zb = self.floor - SILL_CLR - TOOTH[1]
        return ext(rect(x0 + 1.5 - 0.3, -15.4, x0 + 1.5 + TOOTH[0] + 0.3, -13.9), zb - 0.3, self.floor + 1)

    def strip_cuts(self):
        """Frees the strip from the face: a slot over it, one at its free end and a gap behind it (to the skirt). All in
        front of the skirt's bottom wall, so the seal stays closed."""
        x0, x1 = self.strip_x()
        fl = self.floor
        _, sh, sg = STRIP
        top = fl + sh + sg
        assert top < fl + GAP + SKIRT - 0.05, top          # under the inside of the skirt: the face stays closed
        yf, yb = -POCKET - FACE_T - 1, -POCKET
        return add([along_y(rect(x0 - 1.0, fl + sh, x1, top), yf, yb),
                    along_y(rect(x0 - 1.0, fl - 0.01, x0, top), yf, yb),
                    along_y(rect(x0 - 1.0, fl - 0.01, x1, fl + sh + 0.01), -14.3, yb)])

    def latch(self):
        """The strip and its tooth (assembled), with a 1.2 mm thumb chamfer under the strip's free end."""
        x0, x1 = self.strip_x()
        fl, sh = self.floor, STRIP[1]
        yf = -POCKET - FACE_T
        s = along_y(rect(x0, fl, x1 + 0.5, fl + sh), yf, -14.3)
        thumb = along_x(poly([(yf - 1, fl - 1), (yf + 1.2, fl - 1), (yf - 1, fl + 1.2)]), x0 - 1, x0 + 6)
        return s + self.tooth() - thumb

    def latch_zone(self):
        x0, x1 = self.strip_x()
        return along_y(rect(x0, self.floor - 0.01, x1, self.floor + STRIP[1] + 0.01), -POCKET - FACE_T - 1, -14.3)

    def latch_lift(self):
        """How far the strip's free end lifts for the whole tooth to clear the sill (cantilever shape, root at x1)."""
        x0, x1 = self.strip_x()
        L = x1 - x0
        a = x1 - (x0 + 1.5 + TOOTH[0])                    # the tooth's edge nearest the root
        need = TOOTH[1] + 0.1
        return need * (L ** 2 * (3 * L - L)) / (a ** 2 * (3 * L - a))

    # drawer ----------------------------------------------------------
    def drawer(self, stop=True):
        """Drawer, shut, in assembled coordinates (bottom at z = floor): the hole block, a plate that fills the sleeve's
        opening (PLATE_IN all round) with two slots for the sealing front's hooks and one for its arm, the rails' grooves
        underneath, the two arms behind it that carry the silica cassette (tied by a panel where they are tall), and the
        stop's fingers (stop=False: without their bumps, as the drawer passes through the bore pinched)."""
        fin = self.fin() + (self.stop_bump() if stop else Manifold())
        return self.drawer_body() + both_sides(fin) - self.grooves()

    def drawer_body(self):
        """The drawer without the stop's fingers (their place cut out) and the rails' grooves."""
        fl = self.floor
        body = G.prism(G.chamfer_rect(WD, LD + 1, 1.5, X0, -1), fl, fl + HD, top=("chamfer", 1.0), bottom=("chamfer", 0.6))
        plate = along_y(G.chamfer_rect(WD, self.hin - PLATE_IN, 1.0, X0, fl), -PLATE, 0)
        _, slots = self.hooks()
        arms, aslots, _ = self.carrier()
        d = add([body, plate, arms, self.panel()]) - hole_cutters(holes(), fl) - slots - self.arm_notch() - aslots
        return d - both_sides(self.stop_cut())

    def fin_top(self):
        return max(FIN_TOP[0], self.floor + HD + FIN_TOP[1])

    def stop_y(self):
        """Along y (drawer, shut): the finger's free end, the bump's flat top (front, back), the finger's root. The bump's
        square front meets the groove's end when the drawer is open by -open_y()."""
        yb0 = STOP_Y - open_y() + 0.05
        return FIN_Y0, yb0, yb0 + 1.0, LD - 2.5            # the root 0.5 mm in front of the cassette arms: they stay whole

    def stop_bump(self, grow=0.0, back=0.0):
        """The left bump: a square front face, a 45 degree back (the drawer still pushes in) and underside."""
        _, y0, y1, _ = self.stop_y()
        g, (za, zb) = grow, STOP_Z
        xi, xo = X0 + 0.01, X0 - CLR - STOP_OUT - g
        d = xi - xo
        y0, y1 = y0 - g, y1 + g + back
        face = lambda e: rect(y0, za - g - (d - e), y1 + (d - e), zb + g)                    # noqa: E731
        return Manifold.batch_hull([along_x(face(d), xo, xo + 0.01), along_x(face(0), xi - 0.01, xi)])

    def fin(self):
        """The left finger alone, as printed, without its bump; with the bumper's pocket."""
        y0, _, _, root = self.stop_y()
        fl, top, zb = self.floor, self.fin_top(), self.floor + HD
        h0 = root - HINGE_L
        low = ext(poly([(X0, y0), (X0 + FIN_T, y0), (X0 + FIN_T, h0), (X0 + HINGE_T, h0 + 1), (X0 + HINGE_T, root + 0.5), (X0, root + 0.5)]), fl, top)
        rib = ext(rect(X0, y0, X0 + FIN_RIB, h0), zb + 0.6 + FIN_RIB - FIN_T, top)                   # over the body, on a 45 degree foot
        foot = Manifold.batch_hull([ext(rect(X0, y0, X0 + FIN_T, h0), zb + 0.6, zb + 0.61), ext(rect(X0, y0, X0 + FIN_RIB, h0), zb + 0.59 + FIN_RIB - FIN_T, zb + 0.6 + FIN_RIB - FIN_T)])
        grip = add([ext(rect(X0 - 1, y0 + 3 + 3 * k, X0 + 0.4, y0 + 4 + 3 * k), fl + 4, top - 3) for k in range(3)])
        # pinched, the finger moves over the sleeve's floor rail: its bottom is clear of it there (a 13 mm bridge)
        over_rail = ext(rect(X0 - 1, -PLATE - open_y() - 1, X0 + 9, h0 + 4.5), fl - 1, fl + RAIL[2] + RAIL_CLR)
        return low + rib + foot - grip - over_rail - self.bumper(0.05)

    def bumper(self, grow=0.0):
        """The left bumper (TPU), in its pocket in the finger, against the stop bump's square front."""
        yb0, (za, zb) = self.stop_y()[1], STOP_Z
        return ext(rect(X0 - CLR - STOP_OUT + 0.1, yb0 - BUMPER[0] - grow, X0 + BUMPER[1] + grow, yb0), za + 1.2 - grow, zb - 0.3 + grow)

    def stop_cut(self):
        """Behind the left finger and across its free end."""
        y0, _, _, root = self.stop_y()
        h0, z0, z1 = root - HINGE_L, self.floor - 1, self.floor + HD + 0.6
        return ext(poly([(X0 - 1, y0 - 1), (X0 + FIN_T + FIN_SLOT[1], y0 - 1), (X0 + FIN_T + FIN_SLOT[0], h0), (X0 + HINGE_T + FIN_SLOT[0], root),
                         (X0 - 1, root)]), z0, z1)

    def stop_relief(self):
        """The groove inside each long wall the stop's bump runs in, STOP_CLR round it: from a square front end at STOP_Y (the
        stop) to behind the bump's shut place. The finger is relaxed all the way."""
        y1 = self.stop_y()[2]
        T = -open_y()
        b = self.stop_bump(STOP_CLR, back=T).translate((0, -T, 0))                               # from the stop to shut
        b = b ^ ext(rect(-10, STOP_Y, WALL + 0.001, y1 + 5), 0, 100)
        return both_sides(b)

    def bent(self, turn):
        """Both fingers with their bumps, turned by turn degrees about their roots' middle: pinched."""
        yc, xc = self.stop_y()[3] - HINGE_L / 2, X0 + HINGE_T / 2
        f = (self.fin() + self.stop_bump() - self.grooves()) ^ ext(rect(-50, 0, 50, yc), -1, 300)
        return both_sides(f.translate((-xc, -yc, 0)).rotate((0, 0, turn)).translate((xc, yc, 0)))

    def panel(self):
        """The tie panel between the cassette's arms, over the drawer's body: with hexagonal windows for the silica (points
        up: no bridges). Only where the arms stand tall; they would print as two thin posts."""
        fl, top = self.floor, self.floor + self.hin - SILICA_CLR
        z0 = fl + HD
        if top - z0 < PANEL[1]:
            return Manifold()
        y0, z1 = LD - 2.0, top - 1.0
        p = ext(rect(X0 + 1, y0, X0 + WD - 1, y0 + PANEL[0]), z0 - 0.5, z1)
        af, px = 10.0, 12.6                                    # windows: points up (no bridges)
        r = af / 3 ** 0.5
        pz, xm = px * 3 ** 0.5 / 2, WS / 2
        hexa = poly([(r * math.sin(math.radians(60 * k)), r * math.cos(math.radians(60 * k))) for k in range(6)])
        n = int((z1 - z0 - 5 - 2 * r) / pz) + 1
        zs = [(z0 + z1) / 2 + (j - (n - 1) / 2) * pz for j in range(n)]
        win = [hexa.translate((xm + (i + (j % 2) / 2) * px, z)) for j, z in enumerate(zs) for i in range(-4, 5)
               if abs((i + (j % 2) / 2) * px) + af / 2 + 6 < WD / 2]
        return p - add([along_y(w, y0 - 1, y0 + PANEL[0] + 1) for w in win])

    def carrier_fp(self):
        """The cassette's footprint between the arms: x0, x1, y0, y1."""
        y0 = LD + REAR_CLR
        return X0 + SIDE + CAS_CLR, X0 + WD - SIDE - CAS_CLR, y0, y0 + SILICA_T

    def carrier(self):
        """The drawer's side walls carried on behind it as two arms, as tall as the cassette, that hold it, each with a
        slot (open at the top) for the cassette's rib. Returns (arms, slots, the cassette's footprint x0, x1, y0, y1)."""
        fl = self.floor
        y0, y1 = self.carrier_fp()[2:]
        top = fl + self.hin - SILICA_CLR                  # as tall as the cassette: an open drawer stays level without it
        left = G.prism(G.chamfer_rect(SIDE, y1 - LD + 2, 0.6, X0, LD - 2), fl, top, top=("chamfer", 1.0), bottom=("chamfer", 0.6))
        arms = left + mirror_box(left, WS / 2)
        yc, xa = (y0 + y1) / 2, X0 + SIDE
        w = CAS_RIB[1] / 2 + CAS_RIB[2]
        slot = ext(rect(xa - CAS_RIB[0] - CAS_RIB[2], yc - w, xa + 0.01, yc + w), fl + 0.7, top + 1)
        return arms, slot + mirror_box(slot, WS / 2), self.carrier_fp()

    # sealing front ----------------------------------------------------
    def hooks(self):
        """The front's four hooks (assembled) and their slots in the drawer's plate. They sit above the drawer's hole
        block, a quarter of the way in from each side and HOOK_IN in, where there's nothing behind the plate: each is an arm from the
        front's face to 1.45 mm behind the plate, with a barb on its outer side that catches on the plate's back; both
        faces lean HOOK_RAKE, so a pull draws the barb outward, into the plate. It flexes BARB going through its slot,
        which has a 45 degree peaked top (the drawer prints flat: no bridge).
        Returns (hooks, slots)."""
        fl, c, (t, h) = self.floor, HOOK_CLR, HOOK
        z0 = fl + HD + 1.0
        z1 = z0 + h
        assert z1 + c < fl + self.hin - GAP - SKIRT - 0.5, (CID, z1)   # under the skirt's top wall
        out, slots = [], []
        for g, s in ((X0 + WD / 4, -1), (X0 + WD * 3 / 4, 1), (X0 + HOOK_IN, -1), (X0 + WD - HOOK_IN, 1)):
            arm = rect(g - t / 2, -POCKET - 0.5, g + t / 2, c + 0.4 + BARB)
            e, i = g + s * t / 2, g - s * t / 2               # the arm's outer and inner faces
            k = math.tan(math.radians(HOOK_RAKE))
            barb = poly([(e, c), (e + s * BARB, c - k * BARB), (e + s * BARB, c + 0.4), (e, c + 0.4 + BARB)])
            out.append(ext(arm + barb, z0, z1))
            lo, hi = sorted((e + s * c, i - s * (BARB + c)))  # the arm and room to flex BARB inwards; the barb at rest
            top = z1 + c                                      # sits outside it, behind the plate
            slots.append(along_y(poly([(lo, z0 - c), (hi, z0 - c), (hi, top), ((lo + hi) / 2, top + (hi - lo) / 2), (lo, top)]), -PLATE - 1, 0.01))
            w = BARB + 0.3                                    # the barb's seat in the plate's back
            slots.append(ext(poly([(e, 0.01), (e, 0), (e + s * w, -k * w), (e + s * w, 0.01)]), z0 - c, top))
        return add(out), add(slots)

    def layout(self):
        """Where the finger pull and the caliber go on the front: (pull bottom a, its opening's top b, label centre,
        label height). Pull and label are centred on the face as a group, the pull's walls inside the skirt."""
        hs, fl = self.hs, self.floor
        o, u, _ = PULL
        hh = o + u                                         # the pull's height behind the face
        lab = min(8.0, hs - CH - fl - 5.0 - hh - 2.0)      # the label above it, 2 mm clear of the lip
        a = max(fl + 5.0, (fl + hs) / 2 - (hh + 2.0 + lab) / 2)
        top = fl + self.hin - GAP - SKIRT                  # the inside of the skirt
        assert a - PULL_WALL > fl + GAP + SKIRT + 0.2 and a + hh + PULL_WALL < top - 0.2 and lab >= 5.0, (CID, a, lab)
        return a, a + o, a + hh + 2.0 + lab / 2, lab

    def pull(self):
        """The finger pull: an opening through the face with an undercut behind the lip above it, for a fingertip to
        hook behind and pull. Behind the face its walls close at 45 degrees (it prints face down: no bridge), between the
        hooks (clear of them flexed). Returns (cavity, walls)."""
        a, b, _, _ = self.layout()
        o, u, _ = PULL
        t, yf = PULL_WALL, -POCKET - FACE_T                # the front's face
        hw = self.pull_hw()
        hh = o + u
        yb = yf + FACE_T                                   # the face's back
        tri = poly([(yb, a), (yb, a + hh), (yb + hh / 2, a + hh / 2)])
        hole = rect(yf - 1, a, yb + 0.01, b)
        x0, x1 = WS / 2 - hw, WS / 2 + hw
        cav = along_x(tri, x0, x1) + along_x(hole, x0, x1)
        walls = along_x(tri.offset(t, JoinType.Miter) ^ rect(yb - 0.01, -100, 100, 300), x0 - t, x1 + t)
        return cav, walls

    def face(self):
        """The front's face: the sleeve's end from the floor up (as the drawer: it stands on the table with it), 0.6 mm
        chamfer round the front, and Swiss-style type engraved ART_D deep (it prints face down: the type is in its bed
        face, in the second colour): the caliber big on the left and the round count big on the right, a rule under
        them across the face, the full name and ROUNDS small beside the finger pull, or under it on a tall box."""
        hs, fl = self.hs, self.floor
        cs = G.chamfer_rect(WS, hs, CH) ^ rect(-1, fl, WS + 1, hs + 1)
        f = G.prism(cs, 0, FACE_T, top=("chamfer", 0.6)).rotate((90, 0, 0)).translate((0, -POCKET, 0))   # z = FACE_T -> the front
        art = self.face_art()
        yf = -POCKET - FACE_T
        return f - along_y(art, yf - 1, yf + ART_D)

    def face_art(self):
        """The front's type and rule in (x, z), in front of the face."""
        font, big, small = TYPE
        hs, fl = self.hs, self.floor
        a, b, _, _ = self.layout()
        hw = self.pull_hw()
        rz = b + RULE[1]
        cap = min(big, hs - CH - 3.0 - rz - 3.2)
        zc = rz + 2.2 + cap / 2
        x0, x1 = ART_IN, WS - ART_IN
        assert cap >= 8.0, (CID, cap)

        def text(s, h, x, z, align, max_w=None):
            t = G.text2d(s, h, font=font, max_w=max_w)
            bb = t.bounds()
            return t.translate((x - (bb[0] if align == "l" else bb[2]), z))
        cnt = text(str(len(holes())), cap, x1, zc, "r")
        cw = cnt.bounds()[2] - cnt.bounds()[0]
        art = cnt + text(INS["label"], cap, x0, zc, "l", x1 - x0 - cw - 8.0) + rect(x0, rz - RULE[0] / 2, x1, rz + RULE[0] / 2)
        if a - fl - 3.0 > 10.0:                            # a tall box: the small lines under the pull
            zs, mw = a - 4.0, WS / 2 - x0 - 3.0
        else:                                              # beside it
            zs, mw = (a + b) / 2, WS / 2 - hw - 3.0 - x0
        art += text(INS["name"], small, x0, zs, "l", mw) + text("ROUNDS", small, x1, zs, "r", mw)
        keep = rect(WS / 2 - hw - 1.5, a - 1.5, WS / 2 + hw + 1.5, b + 1.5)
        xs0, xs1 = self.strip_x()
        keep += rect(xs0 - 2.5, fl - 1, xs1 + 1.5, fl + STRIP[1] + STRIP[2] + 1.5)
        assert (art ^ keep).is_empty(), CID
        return art

    def pull_hw(self):
        """The finger pull's half width: the hooks' inner faces, flexed, 1 mm and the pull's wall clear."""
        return min(PULL[2] / 2, WD / 4 - HOOK[0] / 2 - BARB - 1.0 - PULL_WALL)

    def make_front(self):
        """The sealing front, assembled: face, a skirt SKIRT thick into the mouth with a CHAN_D deep channel for the
        sponge strip (its far wall 45 degrees: it prints face down), the hooks, the click arm and the lock strip. Flexed: the
        arm down and the strip lifted clear of the sill, for the slide checks. Returns (front, strip uncompressed)."""
        out = self.bore().offset(-GAP, JoinType.Miter)
        y0 = -POCKET + 0.4
        y1 = y0 + FOAM[0] + 0.2
        solid = along_y(out, -POCKET - 0.01, SKIRT_END)
        floor_cs = out.offset(-CHAN_D, JoinType.Miter)
        core = add([along_y(floor_cs, y0 - 1, y1 + 0.01),
                    Manifold.batch_hull([along_y(floor_cs, y1, y1 + 0.01), along_y(out, y1 + CHAN_D, y1 + CHAN_D + 1)])])
        chan = along_y(out.offset(1, JoinType.Miter), y0, y1 + CHAN_D) - core
        skirt = (solid - chan) - along_y(out.offset(-SKIRT, JoinType.Miter), -POCKET, SKIRT_END + 1)
        strip = along_y(floor_cs.offset(FOAM[1], JoinType.Miter) - floor_cs, y0 + 0.1, y0 + 0.1 + FOAM[0])
        cav, walls = self.pull()
        f = self.face() + skirt + walls + self.hooks()[0] - cav
        arm = self.arm().translate((0, 0, -(ROOF_CLR + BUMP_H) + 0.25) if self.flexed else (0, 0, 0))   # the bump 0.05 under the roof
        latch = self.latch().translate((0, 0, TOOTH[1] + SILL_CLR + 0.05) if self.flexed else (0, 0, 0))
        return f + arm - self.strip_cuts() - self.latch_zone() + latch, strip

    def seal_cup(self):
        """The seal test cup: the sleeve's mouth (POCKET + CUP_IN long, with the lead-in) closed by a WALL back."""
        ln, hs = CUP_IN, self.hs
        m = along_y(G.chamfer_rect(WS, hs, CH) - self.bore(), -POCKET, ln) + along_y(G.chamfer_rect(WS, hs, CH), ln, ln + WALL)
        txt = G.text2d("SEAL TEST", 5.0, max_w=40).translate((WS / 2, hs / 2))   # on the back, read from behind
        back = along_y(txt.mirror((1, 0)).translate((WS, 0)), ln + WALL - 0.6, ln + WALL + 1)
        return m - self.lead_in() - back, ln + WALL

    # the key ----------------------------------------------------------
    def key_x(self):
        return WS / 2 + KEY_X

    def key_cuts(self):
        """In the floor: the slot from the front, the chamber over the tongue and the slits round it."""
        x, (w, _, L), yf = self.key_x(), KEY_TONGUE, self.front_edge()
        s = KEY[0] / 2 + KEY[1]
        slot = ext(rect(x - s, yf - 1, x + s, KEY_TIP - KEY_SLIT + 0.01), -1, KEY_SLOT)
        c = w / 2 + KEY_SLIT                                    # 45 degrees from the slot out to the chamber: the key's bumps come out again
        room = ext(poly([(x - s, KEY_TIP - KEY_SLIT), (x + s, KEY_TIP - KEY_SLIT), (x + c, KEY_TIP - KEY_SLIT + c - s), (x + c, KEY_TIP + L), (x - c, KEY_TIP + L),
                         (x - c, KEY_TIP - KEY_SLIT + c - s)]), -1, KEY_SLOT)
        return slot + room

    def bend(self, y, d):
        """The tongue's drop at y with its end dropped d (a cantilever pressed at its end)."""
        s = max(0.0, (y - KEY_TIP) / KEY_TONGUE[2])
        return d * (1 - 1.5 * s + 0.5 * s ** 3)

    def key_tongue(self, d=0.0):
        x, (w, t, L) = self.key_x(), KEY_TONGUE
        ys = [KEY_TIP + L * k / 11 for k in range(12)]
        top = [(y, t - self.bend(y, d)) for y in ys]
        top = [(KEY_TIP, top[0][1] - 0.4), (KEY_TIP + 0.4, t - self.bend(KEY_TIP + 0.4, d))] + top[1:]     # a chamfer the key rides onto
        low = [(y, -self.bend(y, d)) for y in ys]
        return along_x(poly(low + [(KEY_TIP + L + 1, 0), (KEY_TIP + L + 1, t)] + top[::-1]), x - w / 2, x + w / 2)

    def key_pocket(self, z):
        """In the roof below (or the base), whose top is at z."""
        x, w = self.key_x(), KEY_TONGUE[0] / 2 + KEY_POCKET[2]
        y0, y1 = KEY_TIP - KEY_POCKET[0], KEY_TIP + KEY_TONGUE[2]          # its floor rises along the bent tongue, behind a square front
        return along_x(poly([(y0, z + 1), (y0, z - KEY_POCKET[1]), (KEY_TIP, z - KEY_POCKET[1]), (y1, z - 0.1), (y1, z + 1)]), x - w, x + w)

    def key(self):
        """The key, in place: its bottom presses the tongue 1.5 mm behind its end; a thin nose leads it in."""
        x, yf, (w, _, tab) = self.key_x(), self.front_edge(), KEY
        t = KEY_TONGUE[1]
        y0, y1, yp = yf - tab, KEY_TIP + KEY_IN, KEY_TIP + 1.5
        zt, zb = KEY_SLOT - 0.1, t - self.bend(yp, KEY_DROP)
        prof = poly([(y0, zb), (yp, zb), (y1, t + 0.05), (y1, zt), (y0, zt)])
        body = along_x(prof, x - w / 2, x + w / 2)
        lw, ls, ll, lb = KEY_LEG
        yr = y1 - ll
        out = Manifold()
        for s in (-1, 1):
            a = x + s * (w / 2 - lw)
            out += ext(rect(min(a, a - s * ls), yr, max(a, a - s * ls), y1 + 1), -5, 5)
        k = body - out
        yb = KEY_TIP - KEY_SLIT + 0.15                              # the bumps, just behind the slot's end
        for s in (-1, 1):
            e = x + s * w / 2
            k += ext(poly([(e - s * 0.01, yb), (e + s * lb, yb + lb), (e + s * lb, yb + lb + 0.6), (e - s * 0.01, yb + 2 * lb + 1.0)]), zb, zt) ^ body.translate((s * lb, 0, 0))
        hole = ext(F.circle(1.6, x, yf - tab + 3.6), -5, 5)       # a nail, a hook or a loop of string pulls it
        corners = ext(rect(x - w / 2 - 1, y0 - 1, x + w / 2 + 1, y1 + 1) ^ rect(x - w / 2, y0, x + w / 2, y1).offset(-1.5, JoinType.Round).offset(1.5, JoinType.Round), -5, 5)
        bumps = ext(rect(x - w, KEY_TIP - 2, x + w, y1 - 1), -5, 5)
        return k ^ (corners + bumps) - hole

    def feet(self):
        """The rubber feet's centres under the base: near the toes' ends and the back corners."""
        yf, m = self.front_edge(), 8.0
        x0, x1 = -EDGE + 0.5, WS - 0.5
        return [(x, y) for x in (x0 + 12, x1 - 12) for y in (yf - BASE_TOE + m, BASE_BACK - m)]

    # base ---------------------------------------------------------------
    def front_edge(self):
        """The front of the sleeve's foot: what a box on its own tips over."""
        return -POCKET - FACE_T

    def base(self):
        """The base plate, under the box (its top at z = 0): the roof's rails in one piece each, the floor tongue's
        dimple, the key's pocket and its parking slot, two toes in front, recesses for stick-on rubber feet underneath and two
        countersunk screw holes."""
        yf = self.front_edge()
        x0, x1 = -EDGE + 0.5, WS - 0.5
        jl, jr = jx()[0] - J[2] / 2 - 3, jx()[1] + J[2] / 2 + 3
        side = union([rect(a, u, c, v).offset(-2, JoinType.Round).offset(2, JoinType.Round)
                      for a, c in ((x0 + 4, jl), (jr, x1 - 4)) for u, v in ((-6, 36), (54, 82))])      # clear of the feet and screws
        out = rect(x0, yf - BASE_TOE, x1, BASE_BACK).offset(-3, JoinType.Round).offset(3, JoinType.Round)
        xm = (x0 + x1) / 2
        cut = rect(xm - BASE_NOTCH / 2, yf - BASE_TOE - 10, xm + BASE_NOTCH / 2, yf - 1).offset(-4, JoinType.Round).offset(4, JoinType.Round)
        mid = rect(xm - BASE_NOTCH / 2, 12, xm + BASE_NOTCH / 2, BASE_BACK - 14).offset(-4, JoinType.Round).offset(4, JoinType.Round)   # saves plastic
        under = union([rect(xc - J[2] / 2 - 0.5, 5, xc + J[2] / 2 + 0.5, BASE_BACK - 5) for xc in jx()])     # the rails' whole width
        p = ext((out - cut - mid - side) + under, -BASE_T, 0)
        h, n, t = J
        y0, y1 = -POCKET + 1.0 + J_CLR, BASE_BACK - 2
        for xc in jx():
            prof = poly([(xc - n / 2, -0.01), (xc + n / 2, -0.01), (xc + t / 2, h), (xc - t / 2, h)])
            foot = rect(xc - n / 2, -0.01, xc + n / 2, 0.01)
            p += Manifold.batch_hull([along_y(foot, y0, y0 + 0.01), along_y(prof, y0 + h, y0 + h + 0.01)]) + along_y(prof, y0 + h, y1 - h) \
                + Manifold.batch_hull([along_y(prof, y1 - h - 0.01, y1 - h), along_y(foot, y1 - 0.01, y1)])
        dimple = self.seat()[2].translate((0, 0, -self.hs)) ^ ext(rect(-50, -50, 200, 200), -3, 1)
        p -= dimple
        p -= self.key_pocket(0.0)
        for x, y in self.feet():
            p -= ext(F.circle(BASE_FOOT[0] / 2 + 0.3, x, y), -BASE_T - 1, -BASE_T + BASE_FOOT[1])
        d, h, y = BASE_SCREW
        for x in (x0 + 9, x1 - 9):
            p -= ext(F.circle(d / 2, x, y), -9, 9)
            p -= Manifold.batch_hull([ext(F.circle(d / 2, x, y), -0.4 - (h - d) / 2, -0.39 - (h - d) / 2), ext(F.circle(h / 2, x, y), -0.4, 0.5)])
        x, y = self.park_xy()                                  # the key's parking slot, a nail's recess at its tab, the tether hole
        w = KEY[0] / 2 + PARK[0]
        ln = KEY_TIP + KEY_IN - (yf - KEY[2])
        p -= ext(rect(x - w, y - 0.3, x + w, y + ln + 0.3), -PARK[1], 1) + ext(F.circle(6.0, x + w, y + 4.0), -PARK[1], 1)
        return p - ext(F.circle(TETHER / 2, x - w - 5.0, y + 2.0), -9, 9)

    def park_xy(self):
        """The parked key's middle and front end, in the base's right toe."""
        return WS - 0.5 - 13.0, self.front_edge() - BASE_TOE + 9.0

    def parked_key(self):
        x, y0 = self.park_xy()
        k = self.key()
        b = k.bounding_box()
        return k.translate((x - self.key_x(), y0 - b[1], -PARK[1] + 0.05 - b[2]))

    def rounds_z(self):
        return self.floor + CAL["floor"]


def jx():
    """The roof rails and floor channels: a quarter of the module in from each side."""
    return (-EDGE + MW / 4, -EDGE + 3 * MW / 4)


def seat_bump_cs(h):
    """A seat tongue's bump in (y, z), z < 0 outside: 45 degree flanks, 1 mm top, h tall."""
    yb = SEAT_Y + SEAT_YB
    return poly([(yb - 0.5 - h, 0.01), (yb + 0.5 + h, 0.01), (yb + 0.5, -h), (yb - 0.5, -h)])


# ---------------------------------------------------------------- the foam drawer
def case_base():
    """The case base diameter, from calibers.json (the foam pad's holes are 0.90 x this)."""
    return F.B.CALIBERS[CID]["cartridge"]["case_base_diameter"]


def foam_pad(box, D):
    """The foam drawer: a recess over the holes for a 6.35 mm closed-cell foam pad, as in the foam
    cartridge inserts. Returns the drawer with the recess and the pad {cs, solid, dia, web, overlap}."""
    pts = holes()
    zt = box.floor + HD
    rec = rect(X0 + PAD_INSET, 0.8, X0 + WD - PAD_INSET, LD - 1.2)
    D = recess(D, zt - F.RECESS, zt)
    dp = round(0.90 * case_base(), 2)
    pad_cs = rec.offset(-F.PAD_CLR, JoinType.Round) - F.circles(pts, dp)
    pads = dict(cs=pad_cs, solid=ext(pad_cs, zt - F.RECESS, zt - F.RECESS + F.SHEET_PAD), dia=dp, web=F.min_web(pad_cs))
    pads["overlap"] = round((pads["solid"] ^ D).volume(), 3)
    assert pads["overlap"] < 0.5, pads["overlap"]
    return D, pads


def light_drawer(box, D, zp):
    """D (its recess cut) without its hole block under zp, where a pad or the deck lies: the floor with its round openings,
    posts, and the wall behind the stop's fingers. Returns (the tray, the posts, the region hollowed)."""
    fl = box.floor
    cav = rect(X0 + PAD_INSET, 0.8, X0 + WD - PAD_INSET, LD - 1.2)
    light, posts = F.lighten(D, cav, holes(), CAL["rim"], CAL["opening"], fl, fl + CAL["floor"], zp, POST_SPACING,
                             near_f=1.6 if NROWS > ROWS else 1.25)      # the .22 LR's 20 close rows: wider triangles
    strip, thin = foam_wall(box, zp)
    return light + (strip - both_sides(box.stop_cut())) - thin, posts, cav


def recess(D, zp, zt):
    """The drawer with a recess for a pad or the deck, from zp up; zt: the top of its hole block."""
    D = D - ext(rect(X0 + PAD_INSET, 0.8, X0 + WD - PAD_INSET, LD - 1.2), zp, zt + 1)
    y = LD - 1.2                                       # a tie panel stands 0.8 mm over the recess: from there on 45 degrees
    return D - along_x(poly([(y - 0.9, zt + 0.9), (y + 0.01, zt + 0.9), (y + 0.01, zt + 1), (y - 0.9, zt + 1.91)]), X0 + PAD_INSET, X0 + WD - PAD_INSET)


def deck_z():
    """The hole deck's underside over the drawer's bottom."""
    return HD - DECK_LOW - DECK


def hole_deck(box, D):
    """The standard drawer: the light tray with a low ring round each case base and the bumps that hold the deck, and the
    deck: a flat plate with the holes. Returns (tray, deck, posts)."""
    fl, pts = box.floor, holes()
    fz, zd, top = fl + CAL["floor"], fl + deck_z(), fl + HD
    tray, posts, cav = light_drawer(box, recess(D, zd, top), zd)

    def hexes(af):
        r = af / 3 ** 0.5
        h = poly([(r * math.sin(math.radians(60 * k)), r * math.cos(math.radians(60 * k))) for k in range(6)])
        return union([h.translate(p) for p in pts])
    tray += ext((hexes(AF + 2 * RING[0]) - hexes(AF)) ^ cav, fz - 0.01, fz + RING[1])
    c, w = DECK_CLICK
    bump = poly([(-0.01, -c), (c, 0), (-0.01, c)])      # (out of the wall, z): 45 degrees above and below
    zb, bumps = zd + DECK + 0.1 + c / 2, []
    for x in (X0 + 18, X0 + WD - 18):
        bumps += [along_x(bump.translate((0.8, zb)), x - w / 2, x + w / 2),
                  along_x(bump.mirror((1, 0)).translate((LD - 1.2, zb)), x - w / 2, x + w / 2)]
    tray += add(bumps) ^ ext(rect(-50, 0, 200, LD), fl, top)
    deck = ext(cav.offset(-DECK_CLR, JoinType.Miter) - foam_wall(box, zd)[1].project(), zd, zd + DECK)
    return tray, deck - hole_cutters(pts, zd + DECK - HD), posts


def section(m, cut, at, wall=0.9, face=0.6, infill=0.10):
    """The bending stiffness of a printed section of m, as its solid equivalent (mm4), and the distance to its outermost
    edge: walls and flat faces solid, the infill inside with its density squared of the plastic's stiffness (gyroid,
    assumed). cut "y": bending along the box, (x, z); "x": across it, (y, z)."""
    M = {"y": [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]], "x": [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]}[cut]
    cs = m.transform(M).slice(-at if cut == "y" else at)
    core = cs.scale((1, wall / face)).offset(-wall, JoinType.Miter).scale((1, face / wall))
    A = S = I = 0.0
    for c, f in ((cs, 1.0), (core, infill ** 2 - 1)):
        for p in c.to_polygons():
            x, y = np.asarray(p)[:, 0], np.asarray(p)[:, 1]
            u, v = np.roll(x, -1), np.roll(y, -1)
            k = x * v - u * y
            A, S, I = A + f * k.sum() / 2, S + f * ((y + v) * k).sum() / 6, I + f * ((y * y + y * v + v * v) * k).sum() / 12
    if A <= 0:
        return 0.0, 0.0
    b, yc = cs.bounds(), S / A
    return I - A * yc * yc, max(b[3] - yc, yc - b[1])


def deck_checks(box, S, D, deck, posts, cas, round_g, rep):
    """The tray and its deck: clear of the rounds, the sleeve and the cassette; the deck held; the stop's fingers clear. And
    what they and the sleeve carry, on the weakest printed sections (estimates): the full drawer open as a cantilever, the
    roof with 2 kg on it and the floor under the full drawer as strips freely supported on the side walls (they are clamped:
    the worse case), a 2 kg push on the deck between two posts."""
    fl = box.floor
    rounds = F.stand_in_rounds(CAL, holes(), fl + CAL["floor"])
    r = dict(rounds_in_tray_mm3=ov(rounds, D), rounds_in_deck_mm3=ov(rounds, deck), deck_in_tray_mm3=ov(deck, D),
             shut_mm3=ov(box.seated, D + deck), cassette_mm3=ov(cas, D + deck), deck_held_mm3=ov(deck.translate((0, 0, 0.8)), D),
             guided_mm=round(deck_z() + DECK - CAL["floor"], 2), posts=len(posts))
    assert max(v for k, v in r.items() if k.endswith("mm3") and k != "deck_held_mm3") < 0.01 and r["deck_held_mm3"] > 1, r
    assert components(D) == 1 and components(deck) == 1
    was = rep.get("foam_stop")
    foam_stop_checks(box, S, D, deck, rep)
    r["stop"], rep["foam_stop"] = rep["foam_stop"], was
    w = len(holes()) * round_g / 1000 * 9.81 + 1.5                 # N: the rounds and the drawer
    i, e = min(section(D, "y", y) for y in np.arange(4.0, LD - 3, 1.0))
    L, span = -open_y(), WS - 2 * WALL
    st = {"open_drawer": (w * L / LD * L / 2 * e / i, w * L / LD * L ** 3 / (8 * E_PLA * i))}
    for nm, z0, z1, p in (("roof", fl + box.hin - 0.01, box.hs, 20.0), ("floor", 0.0, fl, w)):
        band = S ^ ext(rect(WALL + 1, 0, WS - WALL - 1, box.ls - 3), z0, z1)
        i, e = min(section(band, "x", x, wall=1.35, face=1.35) for x in np.arange(6.0, WS - 6, 1.0))    # it prints standing: both faces
        st[nm] = (p * span / 8 * e / i, 5 * p * span ** 3 / (384 * E_PETG * i))                         # are walls, of three lines
    web, L = max(2, round(12 / PX) + 1) * (PX - AF), 1.3 * POST_SPACING     # the webs under a 12 mm fingertip
    st["deck"] = (20.0 * L / 8 / (web * DECK ** 2 / 6), 20.0 * L ** 3 / (192 * E_PLA * web * DECK ** 3 / 12))
    r["strength_est"] = {k: dict(stress_mpa=round(a, 1), sag_mm=round(b, 2)) for k, (a, b) in st.items()}
    assert max(a for a, _ in st.values()) < 32 and max(b for _, b in st.values()) < 2.5, r      # PLA and PETG break at about 50 MPa
    rep["deck"] = r


def foam_wall(box, zp=None):
    """The foam drawer's wall behind the stop's fingers, where their slot leaves it thin: (a strip that thickens it, under
    the pad, clear of the rounds; what is taken away beside the pad, where there is no room for the strip)."""
    zp = zp or box.floor + HD - F.RECESS
    y0, y1 = FIN_Y0 - 3.0, LD - 1.5
    strip = ext(rect(X0 + PAD_INSET - 0.2, y0, X0 + PAD_INSET + 0.5, y1), box.floor, zp)
    thin = ext(rect(X0 + FIN_T + 0.01, FIN_Y0 - 1.0, X0 + PAD_INSET + 0.01, FIN_Y0 + 14.0), zp, box.floor + HD + 0.5)
    return both_sides(strip), both_sides(thin)


def foam_stop_checks(box, S, D, pad, rep):
    """The foam drawer's stop: held, and pinched (as in stop_checks) its fingers touch neither the drawer, the pad nor the
    rounds; the fingers are the standard drawer's."""
    T = -open_y()
    fingers = both_sides(box.fin() + box.stop_bump()) - box.grooves()
    pinched, rest = box.bent(rep["stop"]["pinch_deg"]), D - fingers - both_sides(box.stop_cut())
    rounds = F.stand_in_rounds(CAL, holes(), box.floor + CAL["floor"])
    r = {"fingers_missing_mm3": round((fingers - D).volume(), 3), "shut_mm3": ov(S, D), "at_stop_mm3": ov(S, D.translate((0, -T, 0))),
         "held_0_5mm_past_mm3": ov(S, D.translate((0, -T - 0.5, 0))), "pinched_hits_drawer_mm3": ov(pinched, rest),
         "pinched_hits_pad_mm3": ov(pinched, pad), "pinched_hits_rounds_mm3": ov(pinched, rounds)}
    assert max(v for k, v in r.items() if not k.startswith("held")) < 0.02 and r["held_0_5mm_past_mm3"] > 3, r
    rep["foam_stop"] = r


def pad_svg(path, pads, tag, title):
    """The pad and a fit strip (holes 0.84 to 0.96 x the case base), 1:1, as a cut sheet."""
    base = case_base()
    w, h, xs, yh = F.strip_layout({"rim": CAL["rim"]}, 5)
    dias = [round(f * base, 2) for f in (0.84, 0.87, 0.90, 0.93, 0.96)]
    strip = G.rrect(w, h, 2.0) - union([F.circle(dd / 2, x, yh) for x, dd in zip(xs, dias)])
    lab = F.labels(xs, h - 3.4, dias)
    pb = pads["cs"].bounds()
    sy = pb[1] - h - 8
    note = F.text2d(f"{tag} pad {pads['dia']:.2f} 6.35 mm closed-cell foam", 3.0).translate(((pb[0] + pb[2]) / 2, sy - 6))
    F.svg(path, [(pads["cs"], "cut"), (strip.translate((pb[0], sy)), "cut"), (lab.translate((pb[0], sy)), "engrave"), (note, "engrave")],
          f"{title}: the drawer's foam pad and a fit strip, 1:1, for 6.35 mm (1/4 in) "
          f"closed-cell polyethylene (XLPE) or EVA foam. Pad holes drawn {pads['dia']:.2f} mm (0.90 x the "
          f"{base} mm case base); the cut widens them by its kerf. Cut and try the fit strip first.")
    return dias


def stand_pose(m, ls):
    """Sleeve print pose: closed end down. (x, y, z) -> (x, z, ls - y); the viewer's "stand" undoes it."""
    return m.rotate((-90, 0, 0)).translate((0, 0, ls))


def components(m):
    return len(m.decompose())


def build():
    """The sleeve, the drawer and the front for the current caliber, with their checks. Returns (box, sleeve as printed,
    drawer, report); box.seated is the sleeve with its seat tongues pushed in as they sit in a wall, box.flush with
    them pushed flush (sliding on), box.front and box.strip the front and its sponge strip."""
    box = Box()
    S, D = box.sleeve(), box.drawer()
    rep = {}
    seat = seat_checks(box, rep)
    cap_d = cap_checks(box, rep)
    box.seat_d, box.cap_d = seat["seated_d_mm"], cap_d
    box.seated = box.sleeve()
    box.seated_d = (box.seat_d, box.cap_d)
    box.seat_d, box.cap_d = (FLOOR_SEAT[2], SIDE_SEAT[2]), CAP_BUMP[0]
    box.flush = box.sleeve()
    box.seat_d, box.cap_d = (0.0, 0.0), 0.0
    joint_play(box, rep["seat"])
    Sw = box.seated                                       # the sleeve as it sits in a wall: the checks below use it
    rails, chans, _ = box.joint(J_CLR + 1.0)               # the side line stays 1 mm clear of the joint and the seat lock
    cuts, tongues, dimples = box.seat()
    rep["side_line_touches_mm3"] = round((box.side_line() ^ add([rails, chans, cuts, tongues, dimples])).volume(), 4)
    assert rep["side_line_touches_mm3"] == 0, rep

    # ---- checks
    for nm, part in (("sleeve", S), ("drawer", D), ("seated sleeve", Sw)):
        assert components(part) == 1, (nm, components(part))
    rep["shut_overlap_mm3"] = round((S ^ D).volume(), 3)
    assert rep["shut_overlap_mm3"] < 0.01, rep
    rz = box.rounds_z()
    rep["rounds_to_roof_mm"] = round(box.floor + box.hin - (rz + CAL["oal"]), 2)
    assert rep["rounds_to_roof_mm"] >= HEAD_MIN, rep
    rep["stacked_overlap_mm3"] = round((Sw ^ Sw.translate((0, 0, box.hs))).volume(), 3)
    rep["side_by_side_overlap_mm3"] = round((Sw ^ Sw.translate((MW, 0, 0))).volume(), 3)
    assert max(rep["stacked_overlap_mm3"], rep["side_by_side_overlap_mm3"]) < 0.01, rep
    sp = stand_pose(S, box.ls)
    b = sp.bounding_box()
    rep["sleeve_print_mm"] = [round(b[3] - b[0], 1), round(b[4] - b[1], 1), round(b[5] - b[2], 1)]
    bd = D.bounding_box()
    rep["drawer_print_mm"] = [round(bd[3] - bd[0], 1), round(bd[4] - bd[1], 1), round(bd[5] - bd[2], 1)]
    assert max(rep["sleeve_print_mm"][:2] + rep["drawer_print_mm"][:2]) <= 180 and rep["sleeve_print_mm"][2] <= 180, rep
    rep["layout"] = dict(rows=NROWS, per_row=NCOLS, alternate=ALT, pitch_mm=[round(PX, 3), round(PY, 3)],
                         thinnest_wall_mm=round(hex_wall(PX, PY, AF), 2), rounds=len(holes()), head_mm=round(box.head, 2))
    assert box.head >= HEAD_MIN - 1e-9, rep["layout"]
    rep["sleeve_g"], rep["drawer_g"] = grams(S, PLA), grams(D, PLA)
    rails = box.rails()                                # the rails steer: the drawer moved sideways less than CLR hits them
    rep["rails_steer_mm3"] = round((rails ^ D.translate((RAIL_CLR + 0.05, 0, 0))).volume(), 2)
    assert rep["rails_steer_mm3"] > 0.5 and (rails ^ D).volume() < 0.01, rep
    Dp = box.drawer(stop=False)                        # the stop's bumps flexed in: as the drawer passes through the bore
    stop_checks(box, S, D, rep)
    box.flexed = True
    seal_checks(box, Sw, D, Dp, rep)                   # the front's springs flexed: it slides in and out
    box.flexed = False
    box.front, box.strip = box.make_front()
    assert components(box.front) == 1
    click_checks(box, Sw, D, box.front, rep)
    latch_checks(box, Sw, rep)
    free = box.hin - SILICA_CLR - HD
    rounds = F.stand_in_rounds(CAL, holes(), rz)
    rep["arms"] = dict(free_mm=round(free, 1), panel=free >= PANEL[1], panel_g=grams(box.panel(), PLA) if free >= PANEL[1] else 0,
                       panel_rounds_overlap_mm3=ov(box.panel(), rounds))
    assert rep["arms"]["panel_rounds_overlap_mm3"] < 0.01, rep["arms"]
    rep["droop_deg_and_front_drop_mm_without_cassette"] = droop(box, Sw, D, open_soft())
    rep["box_mm"] = [round(MW + J[0], 1), round(box.ls + POCKET + FACE_T, 1), round(box.hs + J[0], 1)]
    rep["module"] = module_check(box, box.flush, box.front)
    rep["side_joint_z_mm"] = [round(z, 2) for z in box.joint()[2]]
    return box, S, D, rep


def module_check(box, S, front):
    """The box as built, measured (its seat tongues flush): its whole outline less the rails, which nest into the next
    box's channels: the module it fills. The width and depth are the module's; the height is the module's over a power
    of two."""
    b = (S + front).bounding_box()
    out = dict(width_mm=round(b[3] - b[0] - J[0], 3), depth_mm=round(b[4] - b[1], 3), height_mm=round(b[5] - b[2] - J[0], 3),
               outline_mm=[round(b[3] - b[0], 3), round(b[4] - b[1], 3), round(b[5] - b[2], 3)],
               width_factor="1", height_factor="1" if box.module_h == 0 else f"1/{2 ** box.module_h}")
    out["width_mm_expected"] = round(MW, 3)
    assert abs(out["width_mm"] - out["width_mm_expected"]) < 1e-3 and abs(out["height_mm"] - box.hs) < 1e-3, out
    return out


def ov(a, b):
    return round((a ^ b).volume(), 3)


def sweep(S, m, vec, upto, step=5.0):
    """The most m overlaps S moved along vec (a unit step) from 0 to upto."""
    n = int(upto / step) + 1
    return max(ov(S, m.translate(tuple(v * min(k * step, upto) for v in vec))) for k in range(n + 1))


def spring(w, t, L, d, E=E_PETG):
    """A cantilever w wide, t thick, L long, flexed d at its end: (N/mm, N, root strain %), stiffness E (PETG's, the sleeve's and the front's: assumed)."""
    k = 3 * E * (w * t ** 3 / 12) / L ** 3
    return round(k, 2), round(k * d, 2), round(100 * 1.5 * t * d / L ** 2, 2)


def cap_checks(box, rep):
    """The cap click, on the roof: the box below's rails and caps against the box above's floor channels with their
    pockets and dimples, fronts in line. How far the fingers stay pushed in when the box sits in its place (the ridge on
    the dimple's flanks); pushed in by the ridge's height (sliding on), they touch nothing; seated, moving 0.5 mm along
    the box either way hits the dimple's flanks. The forces are estimates. Returns the seated push (mm)."""
    hb = CAP_BUMP[0]
    lf, g = CAP_FINGER
    h, n, t = J
    keep = ext(rect(-EDGE - 1, box.ls - J_CAP[1] - lf - 3, MW, box.ls + 2), box.hs - 1, box.hs + 3)   # the back end
    _, chans, _ = box.joint()
    upper = (keep - chans.translate((0, 0, box.hs))) - ext(rect(-50, -50, MW + 50, box.ls + 50), -50, box.hs)

    def caps(d):
        box.cap_d = d
        r = box.joint()[0] ^ keep
        box.cap_d = 0.0
        return r
    d = next(k / 100 for k in range(0, int(hb * 100) + 1) if ov(upper, caps(k / 100)) < 0.001)
    ds = round(d + 0.02, 2)
    seated = caps(ds)
    w = 2 * (n / 2 + J_CAP[0] - 0.2)                                 # the finger's width
    k, f_seat, _ = spring(w, h - g, lf, d)
    _, f_slide, strain = spring(w, h - g, lf, hb - J_CLR)
    q = dict(finger_mm=[lf, round(h - g, 2), round(w, 2)], gap_mm=g, ridge_mm=hb, dimple_mm=CAP_DEPTH + CAP_CLR, seated_flex_mm=d,
             flush_overlap_mm3=ov(upper, caps(hb)),
             held_along_mm3={kk: ov(upper, seated.translate((0, v, 0))) for kk, v in (("forward", -0.5), ("back", 0.5))},
             spring_n_per_mm_est=k, push_seated_n_est=f_seat, push_sliding_n_est=f_slide, strain_pct=strain,
             release_n_est=round(f_slide * (1 + MU) / (1 - MU), 1))
    assert hb < g - 0.05 and d > 0 and q["flush_overlap_mm3"] < 0.001 and min(q["held_along_mm3"].values()) > 0.05, q
    rep["cap_click"] = q
    return ds


def seat_checks(box, rep):
    """The seat lock, in the tongue's own frame against a neighbour's face with its dimple: how far the tongue stays
    pushed in when the box sits in its place (it presses the bump into the dimple's flanks); flush, it slides on
    touching nothing; seated, moving 0.5 mm along the box either way hits the dimple's flanks. The side joint's play
    (how far the box beside can move away before the dovetail's flanks meet) and the tongue's push left at it. The
    forces are estimates. Returns {"seated_d_mm": (floor, side)}."""
    r = {}
    seated = []
    for kind, (t, g, h) in (("floor", FLOOR_SEAT), ("side", SIDE_SEAT)):
        _, tongue, dimple = box.seat_local(kind)
        bump = tongue ^ ext(rect(-50, -50, 50, 50), -5, 0)
        face = ext(rect(-SEAT_W, -10, SEAT_W, 40), -3, 0) - dimple          # the neighbour, its face at z = 0
        d = next(k / 100 for k in range(0, int(h * 100) + 1) if ov(face, bump.translate((0, 0, k / 100))) < 0.001)
        ds = round(d + 0.02, 2)                                             # seated: 0.02 clear of the flanks
        q = dict(tongue_mm=[SEAT_W, t, SEAT_L[kind]], gap_mm=g, bump_mm=h, dimple_mm=SEAT_DEPTH + SEAT_CLR, seated_flex_mm=d,
                 flush_overlap_mm3=ov(face, bump.translate((0, 0, h))),
                 held_along_mm3={k: ov(face, bump.translate((0, v, ds))) for k, v in (("forward", -0.5), ("back", 0.5))})
        k, f_seat, _ = spring(SEAT_W, t, SEAT_L[kind], d)
        _, f_flush, strain = spring(SEAT_W, t, SEAT_L[kind], h)
        q.update(spring_n_per_mm_est=k, push_seated_n_est=f_seat, push_sliding_n_est=f_flush, strain_pct=strain,
                 release_n_est=round(f_flush * (1 + MU) / (1 - MU), 1))
        assert h < g - 0.05 and q["flush_overlap_mm3"] < 0.001 and min(q["held_along_mm3"].values()) > 0.05, (kind, q)
        r[kind] = q
        seated.append(ds)
    # a box on a flat shelf presses its floor tongue flush: the force that takes, against the empty box's weight
    r["floor"]["flatten_n_est"] = r["floor"]["push_sliding_n_est"]
    r["side_tongue_z_mm"] = [round(z, 2) for z in box.side_zs(SIDE_Z, SEAT_W / 2 + SEAT_SLIT)]
    rep["seat"] = r
    return {"seated_d_mm": tuple(seated)}


def joint_play(box, r):
    """The side joint's play: how far the box beside (tongues flush) moves away before the dovetail's flanks meet; and
    how much the side tongue is still flexed there, pressing the joint against its flanks."""
    S = box.flush
    play = next(k / 100 for k in range(1, 100) if ov(S, S.translate((MW + k / 100, 0, 0))) > 0.001) - 0.01
    up = next(k / 100 for k in range(1, 100) if ov(S, S.translate((0, 0, box.hs + k / 100))) > 0.001) - 0.01
    q = r["side"]
    q["joint_play_mm"], r["floor"]["joint_play_up_mm"] = round(play, 2), round(up, 2)
    q["flex_left_at_full_play_mm"] = round(q["seated_flex_mm"] - play, 2)
    q["push_at_full_play_n_est"] = round(q["spring_n_per_mm_est"] * q["flex_left_at_full_play_mm"], 2)
    assert q["flex_left_at_full_play_mm"] > 0.05, q


def click_checks(box, S, D, front, rep):
    """The click: shut, the bump sits in its groove touching nothing; pulled 0.5 mm, it presses on the roof; the arm's
    flex, strain and a spring estimate."""
    arm = box.arm()
    r = {"shut_overlap_mm3": ov(S, front), "arm_drawer_overlap_mm3": ov(D, arm), "pulled_0_5_overlap_mm3": ov(S, arm.translate((0, -0.5, 0)))}
    assert r["shut_overlap_mm3"] < 0.01 and r["arm_drawer_overlap_mm3"] < 0.01 and r["pulled_0_5_overlap_mm3"] > 0.05, r
    _, _, _, yb, _ = box.arm_y()
    L = yb + POCKET
    w, t = ARM
    dfl = BUMP_H - ROOF_CLR                                  # how far it flexes while it slides
    k, f, strain = spring(w, t, L, dfl, E_PETG)          # the arm is on the front: PETG
    r.update(flex_mm=round(dfl, 2), arm_mm=[w, t, round(L, 1)], strain_pct=strain, spring_n_per_mm_est=k,
             pull_out_force_n_est=round(f * (1 + MU) / (1 - MU), 1), rubs_mm=round(yb + POCKET, 1))
    rep["click"] = r


def latch_checks(box, S, rep):
    """The lock: shut, the tooth touches nothing; pulled 0.5 mm it holds; lifted, it slides out free; the strip's lift
    fits its slot."""
    lt = box.latch()
    r = {"shut_overlap_mm3": ov(S, lt), "held_pulled_0_5_mm3": ov(S, lt.translate((0, -0.5, 0))),
         "lifted_free_mm3": sweep(S, lt.translate((0, 0, TOOTH[1] + 0.1)), (0, -1, 0), 10, 0.5)}
    lift = box.latch_lift()
    L, sh = STRIP[0], STRIP[1]
    r.update(strip_mm=[L, sh, round(FACE_T - 0.3, 1)], strip_end_lift_mm=round(lift, 2), strip_slot_mm=STRIP[2],
             strip_strain_pct=round(100 * 1.5 * sh * lift / L ** 2, 2), tooth_mm=[TOOTH[0], 1.15, TOOTH[1]],
             lip_mm=[round(-15.4 - (-POCKET - FACE_T), 1), round(TOOTH[1] + 0.3, 1)])
    assert r["shut_overlap_mm3"] < 0.01 and r["held_pulled_0_5_mm3"] > 0.5 and r["lifted_free_mm3"] < 0.01, r
    assert lift < STRIP[2] - 0.05, lift
    rep["lock"] = r


def stop_checks(box, S, D, rep):
    """The drawer's stop: shut and sliding, the bumps touch nothing; open by -open_y() they stand at their grooves' square
    ends, and further they hit them. Pinched (each finger turned about its root until its bump is clear of the bore) they
    come out touching nothing: not the sleeve, its rails, the drawer or the rounds. The groove stays 1 mm clear of the
    seat lock, the joint and the side line. The pinch force is an estimate (PLA: the drawer's)."""
    T = -open_y()
    cuts, _, dimples = box.seat()
    feats = add([box.joint()[1], cuts, dimples, box.side_line(), box.click_groove()])
    grown = add([feats.translate((dx, 0, dz)) for dx in (-1, 0, 1) for dz in (-1, 0, 1)])
    _, yb0, yb1, root = box.stop_y()
    yc = root - HINGE_L / 2
    past = D.translate((0, -T - 0.5, 0)) ^ S
    turn = math.degrees((STOP_OUT + 0.1) / (yc - yb1))      # the bump clear of the bore, all of it
    pinched, rest = box.bent(turn), box.drawer_body() - both_sides(box.stop_cut())
    rounds = F.stand_in_rounds(CAL, holes(), box.floor + CAL["floor"])
    hh = box.fin_top() - box.floor
    th, lp = math.radians(turn), yc - (FIN_Y0 + 5)
    M = E_PLA * hh * HINGE_T ** 3 / 12 * th / HINGE_L
    r = {"shut_mm3": ov(S, D), "at_stop_mm3": ov(S, D.translate((0, -T, 0))), "held_0_5mm_past_mm3": round(past.volume(), 2),
         "slides_mm3": max(ov(S, D.translate((0, -v, 0))) for v in range(0, int(T), 5)),
         "stop_face_mm2": round(past.volume() / 0.45, 1), "relief_to_features_mm3": round((box.stop_relief() ^ grown).volume(), 4),
         "pinch_deg": round(turn, 2), "pinch_travel_mm": round(lp * th, 2), "pinch_n_est": round(M / lp, 1),
         "hinge_strain_pct": round(100 * th * HINGE_T / (2 * HINGE_L), 2),
         "pinched_hits_drawer_mm3": ov(pinched, rest), "pinched_hits_rounds_mm3": ov(pinched, rounds),
         "pinched_out_mm3": max(ov(S, pinched.translate((0, -T - v, 0))) for v in range(0, 40, 2)),
         "grip_out_of_mouth_mm": round(-POCKET - (FIN_Y0 - T), 1)}
    assert max(r["shut_mm3"], r["at_stop_mm3"], r["slides_mm3"], r["pinched_out_mm3"], r["pinched_hits_drawer_mm3"], r["pinched_hits_rounds_mm3"]) < 0.02, r
    assert r["held_0_5mm_past_mm3"] > 3 and r["relief_to_features_mm3"] == 0 and r["hinge_strain_pct"] < 0.6, r
    r["stops_open_mm"] = round(T, 1)
    r["groove_to_foam_mm"] = round(STOP_Y - STOP_CLR - (-POCKET + 0.5 + FOAM[0]), 2)              # the strip's band
    r["finger_cut_in_arms_mm3"] = ov(box.carrier()[0], box.stop_cut())
    assert r["groove_to_foam_mm"] >= 1.0 and r["finger_cut_in_arms_mm3"] == 0, r
    rep["stop"] = r


def centre(m):
    """A solid's centre of mass."""
    a = m.to_mesh()
    return trimesh.Trimesh(np.array(a.vert_properties)[:, :3], np.array(a.tri_verts)).center_mass


def base_checks(box, S, D, drawers, sleeve_g, front_g, round_g):
    """The base under a box: it clears the box, holds it down, the box slides on (flush), the open drawer clears it. And the
    tipping: the full drawer open at the stop against the sleeve's weight, without the base and on it (drawers: the
    drawers' masses, the standard one first; the cassette left out, it only helps)."""
    b, yf = box.base(), box.front_edge()
    ys, pts = centre(S)[1], holes()
    tip = []
    for dg in drawers:
        parts = [(dg, centre(D)[1]), (front_g, centre(box.front)[1]), (len(pts) * round_g, sum(p[1] for p in pts) / len(pts))]
        md = sum(p[0] for p in parts)
        yd = sum(p[0] * p[1] for p in parts) / md + open_y()
        tip.append(((sleeve_g * ys + md * yd) / (sleeve_g + md)))
    bb = b.bounding_box()
    r = {"overlap_mm3": ov(b, box.seated), "held_up_mm3": ov(b.translate((0, 0, -0.5)), box.seated),
         "slides_on_mm3": sweep(b, box.flush, (0, -1, 0), 170), "drawer_open_overlap_mm3": ov(b, (D + box.front).translate((0, open_y(), 0))),
         "size_mm": [round(bb[k + 3] - bb[k], 1) for k in range(3)],
         "alone_weight_in_front_of_edge_mm": [round(yf - y, 1) for y in tip], "on_base_weight_behind_toes_mm": [round(y - (yf - BASE_TOE), 1) for y in tip]}
    assert max(r["overlap_mm3"], r["slides_on_mm3"], r["drawer_open_overlap_mm3"]) < 0.02 and r["held_up_mm3"] > 1, r
    assert min(r["on_base_weight_behind_toes_mm"]) > 10 and max(r["size_mm"]) <= 180 and components(b) == 1, r
    return b, r


def key_checks(box, S, D, rep):
    """The key between this box and what is under it: a box or the base."""
    box.seat_d, box.cap_d, box.key_d = box.seated_d + (KEY_DROP,)
    up = box.sleeve()                                          # as it sits, keyed
    box.key_d, box.seat_d, box.cap_d = 0.0, (0.0, 0.0), 0.0
    k, base, below = box.key(), box.base(), box.seated.translate((0, 0, -box.hs))
    w, t, L = KEY_TONGUE
    hole = S - box.key_tongue()     # the sleeve without the tongue
    legs_in = k ^ ext(rect(box.key_x() - KEY[0] / 2, -100, box.key_x() + KEY[0] / 2, 100), -5, 5)
    lift = rep["seat"]["floor"]["joint_play_up_mm"]             # the joint's play upwards
    a = L - 1.5
    lw, _, ll, lb = KEY_LEG
    lever = (KEY_TIP - KEY_SLIT + 0.15 + lb) - (KEY_TIP + KEY_IN - ll)   # the bump from the leg's root
    flex = lb - KEY[1]
    fl_n = 3 * E_PLA * (1.5 * lw ** 3 / 12) * flex / lever ** 3
    front_g = box.front + D
    r = {"key_in_box_mm3": ov(k, up), "key_on_box_below_mm3": ov(k, below + box.front.translate((0, 0, -box.hs))), "key_on_base_mm3": ov(k, base),
         "tongue_in_pocket_mm3": max(ov(up, below), ov(up, base)),
         "slides_in_mm3": sweep(hole + below, legs_in, (0, -1, 0), 30, 1.0),
         "held_mm3": {nm: ov(up.translate((0, -0.5, 0)), m) - ov(box.seated.translate((0, -0.5, 0)), m) for nm, m in (("on_box", below), ("on_base", base))},
         "held_lifted_mm3": ov(up.translate((0, -0.5, lift)) ^ ext(rect(box.key_x() - 6, -30, box.key_x() + 6, 30), -5, 5), base),
         "drawer_above_mm3": max(ov(k, front_g.translate((0, -v, 0))) for v in range(0, 60, 2)),
         "drawer_below_mm3": max(ov(k, front_g.translate((0, -v, -box.hs))) for v in range(0, 60, 2)),
         "unlocked_slides_on_mm3": sweep(base, box.flush, (0, -1, 0), 170),
         "engaged_mm": KEY_DROP, "engaged_box_lifted_mm": round(KEY_DROP - lift, 2),
         "tongue_strain_pct": round(100 * 1.5 * t * KEY_DROP / L ** 2, 2),
         "tongue_push_n_est": round(3 * E_PETG * (w * t ** 3 / 12) * KEY_DROP / a ** 3, 1),
         "leg_strain_pct": round(100 * 1.5 * lw * flex / lever ** 2, 2), "key_pull_out_n_est": round(2 * fl_n * (1 + MU) / (1 - MU), 1),
         # the tongue is pushed along itself: it buckles (root fixed, end guided by the key and the pocket; Euler), or its end crushes
         "tongue_buckles_n_est": round(2.05 * math.pi ** 2 * E_PETG * (w * t ** 3 / 12) / L ** 2), "end_crushes_n_est": round(w * (KEY_DROP - lift) * 40)}
    # the floor left over the key: a 0.65 mm skin just over the slot and the chamber must be solid (but for the lock's hole)
    skin = ext(rect(box.key_x() - 4, box.front_edge() + 0.1, box.key_x() + 4, KEY_TIP + L), KEY_SLOT + 0.01, KEY_SLOT + 0.65)
    r["floor_skin_missing_mm3"] = round((skin - S).volume(), 3)
    roof = ext(rect(box.key_x() - 4, KEY_TIP, box.key_x() + 4, KEY_TIP + L), box.hs - 1.95, box.hs - KEY_POCKET[1] - 0.05)
    r["roof_skin_missing_mm3"] = round((roof - S).volume(), 3)
    assert max(r["floor_skin_missing_mm3"], r["roof_skin_missing_mm3"]) < 0.01, r
    r["held_mm3"] = {q: round(v, 2) for q, v in r["held_mm3"].items()}
    bad = max(r[q] for q in ("key_in_box_mm3", "key_on_box_below_mm3", "key_on_base_mm3", "tongue_in_pocket_mm3", "slides_in_mm3", "drawer_above_mm3",
                             "drawer_below_mm3", "unlocked_slides_on_mm3"))
    assert bad < 0.02 and min(r["held_mm3"].values()) > 1 and r["held_lifted_mm3"] > 1 and components(k) == 1, r
    assert max(r["tongue_strain_pct"], r["leg_strain_pct"]) < 0.8, r
    rep["key"] = r
    return k


def size(m):
    b = m.bounding_box()
    return [round(b[k + 3] - b[k], 2) for k in range(3)]


def bumper_checks(box, S, drawers, round_g, rep):
    """The bumpers: held in their pockets (drawers: the standard and the foam one), sliding free, first at the groove's end,
    and coming out with the fingers pinched. The knock is an estimate: the full drawer at 0.3 m/s, TPU 85A or 95A."""
    T, b = -open_y(), both_sides(box.bumper())
    soft = T - BUMPER[0]                               # here they touch
    face = (S ^ b.translate((0, -soft - 0.5, 0))).volume() / 2 / 0.45                      # mm2 per bumper that meets the sleeve
    ks = [2 * E * face / BUMPER[0] for E in (12.0, 40.0)]                                  # N/mm, both; the stiffnesses assumed
    e = 0.5 * (len(holes()) * round_g + 150) / 1000 * 0.3 ** 2 * 1000                      # N mm
    yc, xc = box.stop_y()[3] - HINGE_L / 2, X0 + HINGE_T / 2
    out = both_sides(box.bumper().translate((-xc, -yc, 0)).rotate((0, 0, rep["stop"]["pinch_deg"])).translate((xc, yc, 0)))
    r = dict(size_mm=size(box.bumper()), in_drawer_mm3=max(ov(b, d) for d in drawers), shut_mm3=ov(b, S),
             slides_mm3=max(ov(S, b.translate((0, -v, 0))) for v in [*range(0, int(soft), 5), soft - 0.1]),
             stops_mm3=ov(S, b.translate((0, -soft - 0.5, 0))), pinched_out_mm3=max(ov(S, out.translate((0, -soft - v, 0))) for v in range(0, 40, 2)),
             touches_open_mm=round(soft, 1), gives_mm=round(BUMPER[0] * CRUSH, 1), about_hard_at_mm=round(T - BUMPER[0] * (1 - CRUSH), 1),
             grip_out_of_mouth_mm=round(-POCKET - (FIN_Y0 - soft), 1), face_mm2_each=round(face, 1),
             peak_n_est={n: round((2 * e * k) ** 0.5) for n, k in zip(("85A", "95A"), ks)})
    assert max(r[q] for q in ("in_drawer_mm3", "shut_mm3", "slides_mm3", "pinched_out_mm3")) < 0.02 and r["stops_mm3"] > 2, r
    rep["bumper"] = r


def deck_test(box, D, deck, rep):
    """The deck-click test: a strip of the tray along its whole length, with one bump at each end, and the deck's strip."""
    fl, x = box.floor, X0 + 18
    t = D ^ ext(rect(x - 11, -PLATE, x + 11, LD), -1, fl + HD + 0.01)
    d = max((deck ^ ext(rect(x - 10, -9, x + 10, LD), -1, 200)).decompose(), key=lambda m: m.volume())
    r = dict(tray_mm=size(t), overlap_mm3=ov(t, d), held_mm3=ov(d.translate((0, 0, 0.8)), t),
             held_pushed_to_one_end_mm3=min(ov(d.translate((0, s * DECK_CLR, 0.8)), t) for s in (-1, 1)))
    assert components(t) == 1 and r["overlap_mm3"] < 0.01 and r["held_pushed_to_one_end_mm3"] > 0.3, (components(t), r)
    rep["deck_click_test"] = r
    return t, d


def column(box, D, rep):
    """The sleeve without the side joint, for separate columns, and its checks: two stand side by side, touching, and one
    slides out alone; they stack, locked, as the others. Returns it as printed (its tongues relaxed)."""
    c = Box()
    c.alone = True
    S = c.sleeve()
    c.seat_d, c.cap_d = box.seated_d
    Sw = c.sleeve()
    c.seat_d, c.cap_d = (FLOOR_SEAT[2], SIDE_SEAT[2]), CAP_BUMP[0]
    Sf = c.sleeve()
    r = dict(width_mm=size(Sw)[0], beside_mm3=ov(Sw, Sw.translate((MW, 0, 0))),
             slides_out_between_mm3=max(ov(Sw.translate((s * MW, 0, 0)), Sf.translate((0, -v, 0))) for s in (-1, 1) for v in range(0, 180, 10)),
             stacked_mm3=ov(Sw, Sw.translate((0, 0, c.hs))), drawer_mm3=ov(Sw, D),
             stack_held_mm3={k: ov(Sw, Sw.translate((dx, dy, c.hs + dz))) for k, dx, dy, dz in
                             (("side", 0.6, 0, 0), ("forward", 0, -0.5, 0), ("back", 0, 0.5, 0), ("up", 0, 0, 0.6))})
    assert max(r[k] for k in ("beside_mm3", "slides_out_between_mm3", "stacked_mm3", "drawer_mm3")) < 0.02 and min(r["stack_held_mm3"].values()) > 0.05, r
    assert components(S) == 1
    rep["column"] = r
    return S


def key_parking(box, D, rep):
    """The key parked in the base's toe: its two bumps press on the slot's sides; the box and the open drawer clear it."""
    k, base = box.parked_key(), box.base()
    r = dict(bumps_press_mm3=ov(k, base), top_over_base_mm=round(k.bounding_box()[5], 2), box_mm3=ov(k, box.seated),
             drawer_above_mm3=max(ov(k, (box.front + D).translate((0, -v, 0))) for v in range(0, 140, 5)),
             floor_under_mm=round(BASE_T - PARK[1] - BASE_FOOT[1], 2))
    assert 0 < r["bumps_press_mm3"] < 1 and r["drawer_above_mm3"] == 0 and r["box_mm3"] == 0, r
    rep["key_parking"] = r


def droop(box, S, D, oy):
    """How far the drawer, open by oy, tips forward before it touches the roof (rigid parts; the drawer pivots on the
    mouth's floor edge), with its rounds: (degrees, the front's drop in mm)."""
    rounds = F.stand_in_rounds(CAL, holes(), box.floor + CAL["floor"])
    unit = (D + rounds).translate((0, oy, 0))
    yp, zp = -POCKET + LEAD, box.floor
    for k in range(1, 121):
        a = k * 0.1
        m = unit.translate((0, -yp, -zp)).rotate((a, 0, 0)).translate((0, yp, zp))
        if ov(S, m) > 0.5:
            return [round(a - 0.1, 1), round(math.sin(math.radians(a - 0.1)) * (-oy - yp + PLATE + POCKET + FACE_T), 1)]
    return [12.0, None]


def wall_checks(units, boxes):
    """A wall of boxes built box by box: units {caliber: (sleeve as seated, sleeve flush, front)}, boxes [(caliber, x, z)]
    in the order they go on (a box goes on before the boxes to its right and above it). Each slides on from the front
    with its seat tongues flush, and the cap fingers it passes over pushed in, touching none of the boxes already there. With all of them on (tongues seated), each
    one moved 0.5 mm right, left, up, down, back or forward hits another: nothing in the wall moves, the first box too;
    the seat lock lets go of a box pulled forward (the last one on first)."""
    placed, placed_f, out = [], [], []
    for cid, x, z in boxes:
        Sw, Sf, front = units[cid]
        u = (Sw + front).translate((x, 0, z))
        uf = (Sf + front).translate((x, 0, z))
        travel = Sw.bounding_box()[4] + POCKET + 10
        # sliding on: its own seat tongues flush, and the cap fingers of the boxes it passes over pushed in by its pockets
        slide = sweep(add(placed_f), uf, (0, -1, 0), travel) if placed else 0.0
        out.append(dict(box=f"{cid} at x {x:.2f}, z {z:.2f}", slide_on_mm3=slide))
        placed.append(u)
        placed_f.append(uf)
    for i, (u, o) in enumerate(zip(placed, out)):
        others = add(placed[:i] + placed[i + 1:])
        o["held_mm3"] = {k: ov(others, u.translate(v)) for k, v in (("right", (0.5, 0, 0)), ("left", (-0.5, 0, 0)), ("up", (0, 0, 0.5)),
                                                                    ("down", (0, 0, -0.5)), ("back", (0, 0.5, 0)), ("forward", (0, -0.5, 0)))}
    r = {"boxes": out, "overlap_mm3": max(ov(a, b) for i, a in enumerate(placed) for b in placed[i + 1:])}
    r["slide_on_max_mm3"] = max(o["slide_on_mm3"] for o in out)
    r["held_min_mm3"] = min(min(o["held_mm3"].values()) for o in out)
    assert r["overlap_mm3"] < 0.01 and r["slide_on_max_mm3"] < 0.01 and r["held_min_mm3"] > 0.05, r
    return r


def seal_checks(box, S, D, plain, rep):
    """The sealing front and its checks: it clears the sleeve, the drawer and the rounds; the sponge strip closes the whole
    perimeter; the hooks pass their slots flexed and catch when pulled; the skirt stops on the plate when pushed; the
    drawer with its front comes out through the mouth (plain: the drawer without its click bumps, which flex); boxes stack
    with their fronts on. Returns (front, strip)."""
    front, strip = box.front_parts = box.make_front()
    hk, _ = box.hooks()
    fl = box.floor
    assert components(front) == 1, components(front)
    rounds = F.stand_in_rounds(CAL, holes(), fl + CAL["floor"])
    for k, m in (("sleeve", S), ("drawer", D), ("rounds", rounds), ("strip", strip)):
        rep[f"front_{k}_overlap_mm3"] = round((front ^ m).volume(), 3)
        assert rep[f"front_{k}_overlap_mm3"] < 0.01, (k, rep)
    reach = FOAM[1] - GAP - CHAN_D
    ring = box.bore().offset(reach - 0.02, JoinType.Miter) - box.bore().offset(-GAP - SKIRT + 0.02, JoinType.Miter)
    ym = -POCKET + 0.5 + FOAM[0] / 2
    rep["foam_reach_mm"], rep["foam_squeeze_pct"] = round(reach, 2), round(100 * reach / FOAM[1])
    rep["foam_seal_gap_mm3"] = round((along_y(ring, ym - 0.05, ym + 0.05) - front - strip).volume(), 4)
    assert rep["foam_seal_gap_mm3"] < 1e-3, rep
    rep["barb_catch_mm"], rep["hook_flex_mm"] = round(BARB - HOOK_CLR, 2), BARB
    rep["barbs_catch_pulled_mm3"] = round((D ^ hk.translate((0, -2 * HOOK_CLR - 0.1, 0))).volume(), 2)
    rep["skirt_stops_pushed_mm3"] = round((D ^ front.translate((0, HOOK_CLR + 0.1, 0))).volume(), 2)
    assert rep["barbs_catch_pulled_mm3"] > 0.5 and rep["skirt_stops_pushed_mm3"] > 0.5, rep
    flexed = add([h.translate((BARB if h.bounding_box()[0] < WS / 2 else -BARB, 0, 0)) for h in hk.decompose()])
    rep["flexed_hooks_through_slots_mm3"] = round((D ^ flexed).volume(), 3)
    assert rep["flexed_hooks_through_slots_mm3"] < 0.01, rep
    cav, walls = box.pull()
    rep["pull_cuts_hooks_mm3"] = round((cav ^ hk).volume(), 3)
    rep["flexed_hooks_to_pull_mm3"] = round((flexed ^ walls).volume(), 3)
    assert rep["pull_cuts_hooks_mm3"] < 0.01 and rep["flexed_hooks_to_pull_mm3"] < 0.01, rep
    pb = cav.bounding_box()
    rep["pull_mm"] = [round(pb[3] - pb[0], 1), PULL[0], PULL[1]]           # opening wide, tall; undercut
    cup, _ = box.seal_cup()
    rep["front_in_cup_overlap_mm3"] = round((cup ^ front).volume(), 3)     # the front alone, pushed in to its face
    assert rep["front_in_cup_overlap_mm3"] < 0.01, rep
    # a 25 N pull and no friction: how far the barb moves toward letting go (< 0: into the plate). The arm is a cantilever
    # under tension: the load off its middle bends it in, the rake pushes it out (PETG)
    P, L = 12.5, POCKET + HOOK_CLR + 0.4
    kk = math.sqrt(P / (E_PETG * HOOK[1] * HOOK[0] ** 3 / 12))
    inward = (HOOK[0] / 2 + HOOK_CLR + (BARB - HOOK_CLR) / 2) * (1 - 1 / math.cosh(kk * L))
    rep["hook_toward_release_25n_mm"] = round(inward - math.tan(math.radians(HOOK_RAKE)) * (L - math.tanh(kk * L) / kk), 2)
    assert rep["hook_toward_release_25n_mm"] < 0, rep
    rep["hook_arm_strain_pct"] = round(100 * 1.5 * HOOK[0] * BARB / (POCKET + HOOK_CLR + 0.4) ** 2, 2)   # cantilever root
    unit = plain + front
    rep["drawer_out_overlap_mm3"] = max(round((S ^ unit.translate((0, -dy, 0))).volume(), 3) for dy in range(0, int(LD + POCKET) + 6, 5))
    assert rep["drawer_out_overlap_mm3"] < 0.01, rep
    boxf = S + front
    rep["stacked_with_fronts_overlap_mm3"] = round((boxf ^ boxf.translate((0, 0, box.hs))).volume(), 3)
    assert rep["stacked_with_fronts_overlap_mm3"] < 0.01, rep
    assert abs(front.bounding_box()[2] - D.bounding_box()[2]) < 0.01            # the front stands level with the drawer
    rep["rail_flank_clearance_mm"] = RAIL_CLR
    rep["front_g"] = grams(front, PLA)
    rep["strip_length_mm"] = round(2 * sum(box.bore().offset(-GAP - CHAN_D, JoinType.Miter).bounds()[2:]) -
                                   2 * sum(box.bore().offset(-GAP - CHAN_D, JoinType.Miter).bounds()[:2]))
    return front, strip


def front_print(front):
    """The sealing front's print pose: face down. Assembled (x, y, z) -> (x, -z, y + POCKET + FACE_T)."""
    return front.rotate((90, 0, 0)).translate((0, 0, POCKET + FACE_T))


def coupons(box, S, D, rep=None, stop=True):
    """The fit test: a drawer piece (9 mm side bands on a 1.6 mm floor) and a sleeve piece: the sleeve's first FIT_L mm
    with the mouth, the sill, the joint's front rail pieces and closed channel ends, the seat tongues and dimples, and the
    stop groove's front end. Two sleeve pieces join like two boxes. The drawer piece is the drawer's back end with both
    stop fingers: pushed into the sleeve piece from its back, it slides, stops solid where the drawer stops, and comes out
    pinched. Checks into rep: it slides in, stops and is held. stop=False: the drawer's front end instead, without the
    stop, which slides right through (the calibration plate's slide test). Returns (drawer piece, sleeve piece, the sleeve
    piece's back end)."""
    big, fl = 400, box.floor
    ya = FIN_Y0 - 5.0 if stop else 0.5
    dc = D ^ (ext(rect(-big, ya, big, LD), -1, box.fin_top()) if stop else ext(rect(-big, ya, big, 24.0), -1, 200))
    dc -= ext(rect(X0 + 9.0, -big, X0 + WD - 9.0, big), fl + 1.6, 200)
    sc = S ^ ext(rect(-big, -50, big, FIT_L), -50, 300)
    if rep is not None and stop:
        T = -open_y()
        r = {"drawer_piece_mm": round(LD - ya, 1), "at_stop_mm3": ov(sc, dc.translate((0, -T, 0))),
             "held_0_5mm_past_mm3": ov(sc, dc.translate((0, -T - 0.5, 0))),
             "slides_in_mm3": max(ov(sc, dc.translate((0, -T + dy, 0))) for dy in range(1, int(FIT_L + T - ya), 3))}
        assert components(dc) == 1 and r["at_stop_mm3"] < 0.01 and r["held_0_5mm_past_mm3"] > 3 and r["slides_in_mm3"] < 0.01, r
        rep["fit_test_stop"] = r
    return (dc.translate((0, -ya, 0)) if stop else dc), sc, FIT_L


# ---------------------------------------------------------------- animations (config.json "animations", played by the viewer)
def zone(x0, y0, x1, y1, z0, z1):
    b = ext(rect(x0, y0, x1, y1), z0, z1)
    return add([b, mirror_box(b, WS / 2)])


def overlays(box, S, D, folder, stem):
    """Copies of the parts that do the work, drawn over the parts and highlighted while they act: the click arm and its
    roof groove, the lock strip and the sill, the cassette's carrier arms, the joint's rails and channels, the seat
    tongues and their dimples. All in assembled coordinates. Returns the file names written."""
    fl, xc = box.floor, WS / 2
    _, _, _, yb, _ = box.arm_y()
    rails, chans, _ = box.joint()
    _, tongues, dimples = box.seat()
    near = lambda m, g: add([ext(rect(b[0] - g, b[1] - g, b[3] + g, b[4] + g), b[2] - g, b[5] + g) for b in (c.bounding_box() for c in m.decompose())])
    arms, aslots, _ = box.carrier()
    parts = {
        "arm": ("click-arm", box.arm()),
        "groove": ("click-groove", S ^ ext(rect(xc - ARM[0] / 2 - 3, yb - 4, xc + ARM[0] / 2 + 3, yb + 4), box.zr() - 0.01, box.hs + 0.01)),
        "latch": ("lock-strip", box.latch()),
        "sill": ("sill", S ^ ext(rect(xc - 20, -POCKET - FACE_T - 0.1, xc + 20, -POCKET + 1.5), -0.1, fl)),
        "carrier": ("carrier", D ^ (arms - aslots).translate((0, 0, 0))),
        "rails": ("rails", rails),
        "channels": ("channels", S ^ near(chans, 0.6)),
        "tongues": ("seat-tongues", tongues),
        "bumpers": ("stop-bumpers", both_sides(box.bumper())),
        "fingers": ("stop-fingers", both_sides(box.fin() + box.stop_bump()) - box.grooves()),
        "dimples": ("seat-dimples", S ^ near(dimples, 1.5)),
    }
    out = {}
    for k, (name, m) in parts.items():
        out[k] = f"_assembly/{stem}_{name}.stl"
        save(m, folder / out[k], rest=False)
    return out


def A_item(id_, file, name, color, at=(0, 0, 0), group=(), **kw):
    d = {"id": id_, "file": file, "name": name, "color": color, "at": [round(v, 2) for v in at]}
    if group:
        d["group"] = list(group)
    d.update(kw)
    return d


def arrow(id_, vec, at, group=()):
    d = {"id": id_, "arrow": [round(v, 2) for v in vec], "at": [round(v, 2) for v in at], "name": "Arrow", "color": "#E8542F"}
    if group:
        d["group"] = list(group)
    return d


def S_(caption, set_=None, duration=1.2, hold=1.2):
    return {"caption": caption, "set": set_ or {}, "duration": duration, "hold": hold}


def rows_out(dy):
    """Rows of rounds out of the sleeve (in front of its mouth) with the drawer pulled dy along y."""
    return sum(1 for r in range(NROWS) if FRONT_GAP + AC / 2 + r * PY < -dy - POCKET)


def open_y():
    """How far the drawer opens to the hard stop: 30 mm of it left in the sleeve, mouth included."""
    return -(LD - 30.0 + POCKET)


def open_soft():
    """... and where its bumpers touch: the viewer's open drawer."""
    return open_y() + BUMPER[0]

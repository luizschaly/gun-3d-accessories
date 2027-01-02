"""What is in a bay: a drawer, but for its front (front.py) and what it runs in (rail.py). Coordinates: module.py; every part stands where it is in the lowest drawer, shut.

  the tray      a thin closed floor with a low ring for each round's nose (the cartridge inserts' nose.py), and posts that carry the hole deck, or a foam pad. Its front end, with the hooks for either
                front and the click's fingers, is front.py's tray_front(). Its sides are as high as the rails on them, or as the hole deck if that is higher; so is its back,
                for the runners hold an open drawer level. It prints flat, rails and all: nothing of it hangs more than a rail's steps.
  the deck      a thin plate with a round hole for each case. It clicks in under two bumps before it and two behind it.
  the pad       foam in the deck's place, cut from a sheet.
  the cassette  holds the silica, right behind the front: slots toward the rounds, and a lid that clicks on by a tab at each end. The lid is longer than the cassette:
                a fingertip goes under each of its ends, over the tray's sides, and lifts it out.

What a frame and a front see of a drawer is the same for every caliber of a bay. Every clearance is an assumption: nothing here has been printed yet.
"""
import functools
import math

import front as F
import module as M
import rail as R
from module import BAYS, BLOCK_Y, DECK_LOW, DECK_OVER, DEPTH, GAP, SILICA_T, TRAY_W, XC, Room, along_x, along_y, on_side
import nose as N                                                 # after module, which says where these are
from foam import PAD_CLR, POST_NEAR, POST_SIDES, RECESS, SHEET_PAD, circles, pad_posts
from geometry import FILL, SILICA, JoinType, Manifold, add, block, ext, hull, poly, rect, union

# ---------------------------------------------------------------- the tray
SIDE = 3.6          # its sides behind its front end: 0.85 stay behind the releases' rooms (rail.py, ROOM_X)
FLOOR = 1.6
SILICA_Y = (F.FRONT_Y + F.FRONT_T, F.FRONT_Y + F.FRONT_T + SILICA_T)
WELL_Y = (BLOCK_Y - DECK_OVER if M.SILICA else SILICA_Y[0], BLOCK_Y + M.hole_block()[1] + DECK_OVER)       # the rounds' place, which the hole block fills
JOINS = F.CORNER_Y + M.SKIN      # what is drawn here goes on from the front end at this y, behind the bolts' corners
BACK_Y = 172.5 + M.DEEPER    # its back, 0.5 before the bay's: so a knob front lies on the frame's edge first, 0.4 further in than shut
EDGE = 0.6          # its lower edges: the first layers spread
DECK_CLR = 0.3      # the hole deck's play on each side
DECK_CLICK = (0.65, 10.0)        # the bumps over it, on the walls in front of and behind it: out of the wall, wide
CLICK_X = 18.0      # their middle, from either side
CLICK_OVER = 0.1    # the deck's play under them
POST_SPACING = 22.0          # the posts are at least this far apart, as in the inserts' foam deck
MANY_ROWS, MANY_NEAR = 10, 1.6           # with more rows than that they stand closer than they lie side by side, so rounds count as neighbours up to so many times the least way between two, not POST_NEAR
FLOOR_LAP = 0.1     # a floor goes on so far under the walls round it
PAD_HOLE = 0.90     # the foam pad's holes, of a case's base
PAD_TRIES = (0.84, 0.87, 0.90, 0.93, 0.96)       # and those of the strip on its sheet, to try the fit
SHEET = {"apart": 8.0, "corner": 2.0, "dia": 2.4, "dia_down": 3.4, "line": 3.0, "line_down": 6.0}      # that sheet: the strip under the pad, its corners' radius; its diameters, high and so far under its upper edge; the line under it, high and so far down

# ---------------------------------------------------------------- the silica cassette, and the tabs of its lid
CASSETTE_CLR = (0.3, 0.4, 0.5)       # in its room: at each end, in front and behind, over it
CASSETTE_WALL = 1.2                  # its walls, its floor and its lid
TAB_T, TAB_W, TAB_L = 1.0, 6.0, 13.0     # thick, wide, long under the lid
TAB_GAP, TAB_BUMP, TAB_CLR = 0.2, 0.75, 0.15     # to the cassette's end; its bump, out of it; the bump in its catch
RIM = (1.0, 1.5, 0.2)                # the rim under the lid: thick, deep, clear of the walls
VENT, VENT_WALL, VENT_L = 1.0, 1.4, 14.0         # the slots: wide, the wall between them, long at most
EAR = 4.0           # the lid stands out over each end of the cassette so far: as deep as the pad of a fingertip that lifts it there, and still inside the tray's outside
UNDER_ROOF = 0.8    # its room ends so far under the bay's roof, and itself 0.5 lower: a drawer can be lifted 0.9 in its runners
SILICA_ROOM = {bay: Room(F.SIDE_IN[0], SILICA_Y[0], TRAY_W - F.SIDE_IN[0], SILICA_Y[1], FLOOR, b.h - GAP - UNDER_ROOF) for bay, b in BAYS.items()}       # what the cassette has, walls of the tray to all sides but up


def both(left):
    """What is drawn on the left, on both sides."""
    return on_side(left, "left") + on_side(left, "right")


# ---------------------------------------------------------------- the tray
def well():
    """Where the rounds stand (x, y), and the deck or the pad over them. Without the silica cassette it begins at the tray's front, and is narrower in the two corners there, past which the bolts' legs go."""
    cs = rect(SIDE, WELL_Y[0], TRAY_W - SIDE, WELL_Y[1])
    if M.SILICA:
        return cs
    (a, b), y = F.SIDE_IN, JOINS
    corner = poly([(-1, 0), (a, 0), (a, y), (b, y + a - b), (-1, y + a - b)])
    return cs - corner - corner.mirror((1, 0)).translate((TRAY_W, 0))


def side_high(cal):
    """The tray's sides and its back: the rail wants them up to F.SIDE_TOP, the deck or the pad up to the hole block's top."""
    return max(F.SIDE_TOP, cal.H)


def rest_z(cal, foam):
    """The underside of the hole deck, or of the foam pad."""
    return cal.H - RECESS if foam else cal.H - DECK_LOW - cal.deck_t


def shell(cal):
    """The tray's walls behind its front end, from the silica's room back, without its rails. The wall between silica and rounds is only as high as the hole block, for the beads breathe over it."""
    high, y0, e = side_high(cal), JOINS, EDGE
    down = F.FRONT_Y + F.FRONT_T + (F.front_top(cal.bay) - high) / F.SLOPE[cal.bay]                    # there the slope of the front end's sides comes down to it
    level = [(down, high), (y0, F.side_top(cal.bay, y0))] if down > y0 else [(y0, high)]
    profile = poly([(y0, 0), (BACK_Y, 0), (BACK_Y, high - e), (BACK_Y - e, high), *level])
    box = hull([block(e, y0, TRAY_W - e, BACK_Y - e, 0, 1), block(0, y0, TRAY_W, BACK_Y, e, 100)]) ^ along_x(profile, 0, TRAY_W)
    if not M.SILICA:                                                 # the floor goes on a little under the walls of the front end: there it is one with them
        return box - ext(well(), -1, 100) - both(F.corner(cal.bay)) + ext(well().offset(FLOOR_LAP, JoinType.Miter) ^ rect(0, 0, TRAY_W, F.END), 0, cal.floor)
    room = SILICA_ROOM[cal.bay]
    over = block(room.x0, room.y1 - 1, room.x1, BLOCK_Y, cal.H, 100)
    return box - block(*room[:5], 100) - ext(well(), -1, 100) - over - both(F.corner(cal.bay)) + block(room.x0 - FLOOR_LAP, room.y0 - FLOOR_LAP, room.x1 + FLOOR_LAP, room.y1 + FLOOR_LAP, 0, room.z0)


@functools.cache
def body(cal, foam: bool) -> Manifold:
    """The tray without its rails."""
    z, cav = rest_z(cal, foam), well()
    posts = pad_posts(cav, cal.holes, cal.rim, POST_SPACING, near_f=MANY_NEAR if cal.rows > MANY_ROWS else POST_NEAR)
    seat = N.seat(M.entry_of(cal), cal.beside)
    r, low = seat.bounding_box()[3] - N.RIM_T / 2, cal.floor - cal.stands          # a seat that is sunk into the floor stands in a pit, up to the middle of its wall
    floor = ext(cav, 0, cal.floor)
    if low:
        floor -= add([Manifold.cylinder(low + 1, r, r, N.SEG).translate((x, y, cal.stands)) for x, y in cal.holes])
    parts = [F.tray_front(cal.bay), shell(cal), floor, *(seat.translate((x, y, cal.stands)) for x, y in cal.holes)]
    parts += [Manifold.cylinder(z - cal.floor + 0.01, r, r, POST_SIDES).translate((x, y, cal.floor - 0.01)) for x, y, r in posts]
    if not foam:
        parts.append(deck_clicks(cal, z + cal.deck_t))
    return add(parts) - R.rail_room("left") - R.rail_room("right")


@functools.cache
def tray(cal, foam: bool, press: float = 0) -> Manifold:
    """For the hole deck or for a foam pad. press: its releases, as rail.rail() has them."""
    return add([body(cal, foam), R.rail("left", press), R.rail("right", press)])


def deck_clicks(cal, top):
    """The bumps over the hole deck, on the walls in front of it and behind it."""
    (c, w), (y0, y1) = DECK_CLICK, WELL_Y
    cs, z = poly([(-0.01, -c), (c, 0), (-0.01, c)]), top + CLICK_OVER + c / 2
    ends = cs.translate((y0, z)) + cs.mirror((1, 0)).translate((y1, z))
    return add([along_x(ends, x - w / 2, x + w / 2) for x in (CLICK_X, TRAY_W - CLICK_X)]) ^ block(0, 0, 100 + M.WIDER, 200 + M.DEEPER, 0, cal.H)


@functools.cache
def deck(cal) -> Manifold:
    """The hole deck: round holes for the cases in a thin plate."""
    z, top = rest_z(cal, False), cal.H - DECK_LOW
    hole = N.hole_cutter(M.entry_of(cal), cal.deck_t)
    return ext(well().offset(-DECK_CLR, JoinType.Miter), z, top) - add([hole.translate((x, y, top)) for x, y in cal.holes])


@functools.cache
def pad(cal) -> dict:
    """The foam pad, cut from a 6.35 mm sheet: its outline with its holes, their diameter, the pad."""
    z, dia = rest_z(cal, True), round(PAD_HOLE * cal.case_base, 2)
    cs = well().offset(-PAD_CLR, JoinType.Round) - circles(cal.holes, dia)
    return {"cs": cs, "dia": dia, "solid": ext(cs, z, z + SHEET_PAD)}


# ---------------------------------------------------------------- the silica cassette
def cassette_box(bay):
    """Its outside with the lid on, and the room in it for the beads, up to the lid."""
    room, (end, face, over), wall = SILICA_ROOM[bay], CASSETTE_CLR, CASSETTE_WALL
    out = Room(room.x0 + end, room.y0 + face, room.x1 - end, room.y1 - face, room.z0, room.z1 - over)
    aside = TAB_T + TAB_BUMP + TAB_CLR * math.sqrt(2) + M.SKIN   # a tab, its catch, and what is left behind that
    return out, Room(out.x0 + aside, out.y0 + wall, out.x1 - aside, out.y1 - wall, out.z0 + wall, out.z1 - wall)


def tab_bump(x, z, grow=0.0):
    """The left tab's bump (x, z), its tip toward the cassette, 45 degrees up and down; or its catch, wider all round."""
    high = TAB_BUMP + grow * math.sqrt(2)
    return poly([(x - 1, z - high - 1), (x + high, z), (x - 1, z + high + 1)])


def cassette_slots(bay):
    """Its slots, in rows with a band between them, clear of the lid's rim: {the room they are spread over in the middle of x: from, to; along y, along z: from, to; wide, from one to the next, long at most, and the band}."""
    (_, _, _, y1, _, _), room = cassette_box(bay)
    return {"x": (room.x0, room.x1), "y": (room.y1 - 0.01, y1 + 1), "z": (room.z0 + 1, room.z1 - RIM[1] - 1), "wide": VENT, "step": VENT + VENT_WALL, "long": VENT_L, "band": 1.6}


@functools.cache
def cassette(bay: str, slotted: bool = True) -> Manifold:
    """In its room. At its ends it is narrower for the lid's tabs; under them a nail gets hold of one."""
    (x0, y0, x1, y1, z0, z1), room = cassette_box(bay)
    under, foot, e = room.z1, room.z1 - TAB_L, 0.6               # the lid's underside; the tabs' ends
    side = x0 + TAB_T + TAB_GAP
    end = poly([(x0 - 1, foot - 1.5), (side, foot - 1.5), (side, under - e), (side + e, under), (side + e, under + 1), (x0 - 1, under + 1)])
    end += tab_bump(x0 + TAB_T, foot + TAB_BUMP, TAB_CLR) ^ rect(x0, foot - 1.5, side + 5, under)
    solid = hull([block(x0 + e, y0 + e, x1 - e, y1 - e, z0, z0 + 1), block(x0, y0, x1, y1, z0 + e, under)])
    solid = solid - both(along_y(end, y0 - 1, y1 + 1)) - block(*room[:5], z1 + 1)
    if not slotted:                                              # for kit.py
        return solid
    told = cassette_slots(bay)
    (low, high), band, step = told["z"], told["band"], told["step"]
    rows = math.ceil((high - low + band) / (VENT_L + band))
    long, n = (high - low + band) / rows - band, int((room.x1 - room.x0 - VENT) / step)
    slots = union([rect(x, z, x + VENT, z + long) for x in (XC + (i - n / 2) * step - VENT / 2 for i in range(n + 1))
                   for z in (low + r * (long + band) for r in range(rows))])
    return solid - along_y(slots, *told["y"])


@functools.cache
def cassette_lid(bay: str) -> Manifold:
    """On its cassette, an ear over each end. It prints lying on its top: the rim that finds the cassette's walls, and the tabs, stand up."""
    (x0, y0, x1, y1, _, z1), room = cassette_box(bay)
    under, foot, e, (thick, deep, clear) = room.z1, room.z1 - TAB_L, 0.4, RIM
    plate = hull([block(x0 - EAR + e, y0 + e, x1 + EAR - e, y1 - e, under, z1), block(x0 - EAR, y0, x1 + EAR, y1, under, z1 - e)])
    rim = rect(room.x0, room.y0, room.x1, room.y1).offset(-clear, JoinType.Miter)
    tab = rect(x0, foot, x0 + TAB_T, under + 0.01) + (tab_bump(x0 + TAB_T, foot + TAB_BUMP) ^ rect(x0, foot, x0 + 5, under))
    middle = (y0 + y1) / 2
    return plate + ext(rim - rim.offset(-thick, JoinType.Miter), under - deep, under + 0.01) + both(along_y(tab, middle - TAB_W / 2, middle + TAB_W / 2))


@functools.cache
def silica_g(bay: str) -> float:
    """What goes in, g: the room but for 0.2 mm along the walls, filled to FILL of its height."""
    x0, y0, x1, y1, z0, z1 = cassette_box(bay)[1]
    return round((x1 - x0 - 0.4) * (y1 - y0 - 0.4) * ((z1 - z0) * FILL - 0.2) / 1000 * SILICA, 1)


def silica(bay: str) -> dict[str, Manifold]:
    """The cassette and its lid, by their files' names; nothing in a drawer without them."""
    return {f"silica-cassette-{bay}": cassette(bay), f"silica-cassette-lid-{bay}": cassette_lid(bay)} if M.SILICA else {}


# ---------------------------------------------------------------- all of it, and a test piece
def parts(cal, front: str, foam: bool = False) -> dict[str, Manifold]:
    """All that is printed for a drawer with that front, "knob" or "pull", by its file's name (a caliber's own without the caliber): shut, its knob locked. The runners are the frame's."""
    bay, kind = cal.bay, "-foam" if foam else ""
    out = {f"tray{kind}": tray(cal, foam), **({} if foam else {"hole-deck": deck(cal)}), **silica(bay)}
    return out | F.on_tray(bay, front, F.PATTERNS[foam]) | {f"card-{front}{kind if front == 'pull' else ''}": F.card(cal, front, foam)}


def deck_click(cal) -> tuple:
    """A strip of the tray, from the wall in front of the deck to the one behind it, over one pair of its bumps, and a strip of the deck that clicks into it."""
    x = CLICK_X
    strip = tray(cal, False) ^ block(x - 11, WELL_Y[0] - (M.SILICA_WALL if M.SILICA else M.FRONT_T), x + 11, BACK_Y, 0, cal.H)
    return strip, max((deck(cal) ^ block(x - 10, 0, x + 10, DEPTH, 0, 100)).decompose(), key=Manifold.volume)

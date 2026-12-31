"""The checks of what is put into a drawer, its cards and its silica cassette (front.py, drawer.py), and of the test pieces (tests.py). Run them with checks.py."""
import functools
import heapq
import math

import numpy as np

import checks_drawer as CD
import checks_front as CF
import checks_joints as CJ
import checks_rail as CR
import drawer as D
import frame as B
import front as F
import module as M
import rail as R
from module import DRAWER_STEP, FIRST, OUT, TRAY_W, XC, ov, sweep
import geometry as G                                             # after module, which says where it is
from geometry import FILL, SILICA, JoinType, add, block, rect, union
from checks_shared import E_PETG, FAT, MU, OVER, RUB, SLICER, TOUCH, across, last_free, need, printable, printed_g, pulled, run, solids, thick

LINE = 0.8          # mm: a letter's strokes are this wide at least, and on a pull front's card the gaps in it: two lines of a 0.4 mm nozzle ...
THIN = 0.44         # ... and one line: the small line's strokes, and what is between two letters of a knob front's card
CAP, SMALL_CAP = {"small": 5.0, "tall": 4.0}, 3.0            # mm: a caliber's capitals on a knob front's card, and that line's, at least ...
PULL_CAP, TEXTURED = 7.0, 0.2            # ... and on a pull front's; so much of that card's face is texture at least
MARGIN = 2.4        # mm: round the letters to the card's edge, at least
CARD_PLAY = 0.3     # mm: the most a pull front's card may move in its seat, forward and to each side. Up it has to: that is its way out
NAIL = (0.6, 1.0, 8.0)       # mm: a fingernail: thick, so far under a card's edge at least, wide
HELD = 1.0          # mm3: what stops a part overlaps it at least this much ...
PLAY = 0.5          # mm: ... once it has moved so far
SILICA_G = {"small": 7.4, "tall": 16.7}      # g in a drawer, at least
VENT = 1.0          # mm: the widest gap round the beads, which are 2 to 5 mm
OPEN_MM2 = 100.0    # mm2: what the silica breathes through at least, over the wall behind it
FINGER = (12.0, 8.0, 3.0)    # mm: a fingertip: wide, thick at its end, and so far under each end of the cassette's lid at least, over HOOKED mm2
HOOKED = 20.0
BEND, LID_N = 0.6, 10.0      # %: the most a tab of the lid may bend, each time; N: the most two thumbs may need to open it


def side_view(m):
    """Turned so that a slice, or a projection, shows it from its left side: (y, z)."""
    return m.transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])


# ---------------------------------------------------------------- the cards
@functools.cache
def card_parts(cal, front):
    """Its cards for that front, by their files' names without the caliber."""
    return {"card-knob": F.card(cal, "knob")} if front == "knob" else {"card-pull": F.card(cal, "pull"), "card-pull-foam": F.card(cal, "pull", True)}


def nail_under(cal):
    """How a knob front's card is taken out: pushed up by its face, as far as it goes, its lower edge is far enough over its opening's for a nail to get under it; let go, it lies on the nail."""
    front, card, s = F.knob_front(cal.bay, F.PATTERNS[0]), F.card(cal, "knob"), F.seat(cal.bay, "knob")
    thick_, under, wide = NAIL
    lifts, x, low = last_free(0.02, 2.0, lambda d: ov(front, card.translate((0, 0, d))) > RUB), (s.x0 + s.x1) / 2, F.CARD_SHOWS[cal.bay][2]
    nail = block(x - wide / 2, s.y0 - 5, x + wide / 2, s.y0 + under, low + 0.05, low + 0.05 + thick_)
    up = card.translate((0, 0, lifts))
    return need(ov(nail, front + up) <= RUB and ov(nail, card) > HELD, lifts_mm=lifts, nail_mm=NAIL, touches_mm3=ov(nail, front + up), let_down_on_it_mm3=ov(nail, card))


CARD_STEPS = 0.1, 0.05       # mm: how the card's way is searched, along y and up; tilted, its far edge moves as far as along y


def pull_way(cal):
    """How a card comes out of the pull front: ([(back, up, how far its upper edge leans back, degrees)] from its seat until it is out, about its lower back edge, that edge's (y, z), what is left beside it). Searched from the side,
    everything of a card at once against the section through a bump. The front prints on its back and the card lying: neither grows along y. The viewer draws it so (build.py)."""
    bay, head, seat, cards = cal.bay, F.pull_front(cal.bay), F.seat(cal.bay, "pull"), add(card_parts(cal, "pull").values())
    if M.BAYS[bay].drawers > 1:
        head += head.translate((0, 0, -DRAWER_STEP))
    cut = side_view(head).slice(XC - F.CARD_BUMP[1] / 4 - F.CARD_BUMP[2]) + rect(-B.TOE_OUT, -20, 0, M.FRAME_AT[2])
    x0, _, _, x1, back, _ = cards.bounding_box()
    beside = rect(0, seat.z0 + 5, TRAY_W, seat.z0 + 5.01) - across(head, seat.y1 - 1)
    ends = max(c.bounds()[2] - c.bounds()[0] for c in beside.decompose()) - (x1 - x0) - 4 * FAT
    side = side_view(cards).project().translate((-back, -seat.z0))                # its lower edge at the back is what it turns about
    card, still = (union([cs.translate((0, FAT * k)) for k in ks]) for cs, ks in ((side, (0, 1, 2)), (cut, (-1, 0, 1))))
    (dy, dz), high = CARD_STEPS, card.bounds()[3]
    da, tried = math.degrees(dy / high), {}

    def at(k):
        return card.rotate(-k[2] * da).translate((back - 0.01 + k[0] * dy, seat.z0 + FAT + 0.01 + k[1] * dz))

    def free(k):
        if k not in tried:
            tried[k] = (at(k) ^ still).area() < 1e-4
        return tried[k]
    k = start = (0, 0, 0)
    way, ways = {start: None} if free(start) else {}, [(0.0, start)]
    steps = [(y, z, a) for y in (-1, 0, 1) for z in (-1, 0, 1) for a in (-1, 0, 1)]
    while way and ways and len(way) < 60000:
        _, k = heapq.heappop(ways)
        if (out := at(k).bounds()[2]) < -F.HOOD:
            break
        for step in steps:
            n = tuple(a + b for a, b in zip(k, step))
            if n not in way and abs(n[1] * dz) < high and free(n):
                way[n] = k
                heapq.heappush(ways, (at(n).bounds()[2], n))
    else:
        out = math.inf
    need(out < -F.HOOD, both_fat_mm=FAT, comes_out=False)
    trail = []
    while k:
        trail, k = [(k[0] * dy, k[1] * dz, k[2] * da)] + trail, way.get(k)
    return trail, (back, seat.z0), ends


def pull_goes(cal):
    """The cards, label and all, go into their seat and come out by the same way, also when they and the front are FAT: lifted over
    the bumps before them, the lower edge first, clear of the hood, of the front under it and of the base's feet, which are out. No part bends.
    Between its ends there is room for it too."""
    trail, _, ends = pull_way(cal)
    return need(ends >= FAT, both_fat_mm=FAT, lifted_mm=round(max(up for _, up, _ in trail), 2), tilted_degrees=round(max(a for *_, a in trail)), left_beside_it_mm=round(ends, 2))


def pull_stays(cal):
    """In its seat a card has no more than CARD_PLAY forward and to each side, none back; pulled forward it runs into the bumps."""
    head, cards = F.pull_front(cal.bay), card_parts(cal, "pull").values()
    ways = {"forward": (0, -1, 0), "back": (0, 1, 0), "left": (-1, 0, 0), "right": (1, 0, 0), "up": (0, 0, 1)}
    play = {how: max(last_free(0.0, 2.0, lambda d: ov(head, m.translate(tuple(v * d for v in way))) > TOUCH) for m in cards)
            for how, way in ways.items()}
    held = min(ov(head, pulled(m, PLAY)) for m in cards)
    return need(max(play[how] for how in ("forward", "left", "right")) <= CARD_PLAY and play["back"] < 0.02 and play["up"] > F.CARD_BUMP[0]
                and held >= HELD, play_mm=play, pulled_0_5_mm3=held)


def prints_clearly(cs, line=LINE):
    """Whether a flat shape keeps all its strokes and its gaps from a nozzle that prints lines so wide at least: thinner strokes would be gone, or break it; narrower gaps would close, and join two pieces or fill a
    hole. A gap that narrows to a point only gets a rounder end."""
    def pieces(cs):
        return sorted(len(p.to_polygons()) for p in cs.decompose())
    r = line / 2 - 0.005
    gone = (cs - cs.offset(-r, JoinType.Miter).offset(r + 0.02, JoinType.Miter)).decompose()
    return pieces(cs.offset(-r, JoinType.Round)) == pieces(cs) == pieces(cs.offset(r, JoinType.Round)) and all(c.area() < 0.1 for c in gone)


def differs(cs, text, cap):
    """mm2: how far an outline is from that text in the pull front's type, laid on it by its lower left corner."""
    want = G.text2d(text, cap, F.FONT)
    want = want.translate(tuple(a - b for a, b in zip(cs.bounds()[:2], want.bounds()[:2])))
    return round((cs + want).area() - (cs ^ want).area(), 3) + 0.0


def reads(cs, text, how, line):
    """A line of a knob front's card, letter by letter, as it is measured: every one is a piece of its own; it is the type's own, made fatter by no more than was meant; its strokes are so wide at least, THIN is
    between it and the next, and no hole in it is narrower."""
    font, cap, fat, high, _ = how
    pieces, chars = sorted(cs.decompose(), key=lambda c: c.bounds()[0]), text.replace(" ", "")
    need(len(pieces) == len(chars), text=text, pieces=len(pieces))
    out, r = {"strokes_mm": 9.0, "other_than_the_type": 0.0, "holes_mm": 9.0}, 0.02
    for c, char in zip(pieces, chars):
        own = G.text2d(char, cap - 2 * (fat + high), font)
        mid = [sum(c.bounds()[k::2]) / 2 - sum(own.bounds()[k::2]) / 2 for k in (0, 1)]
        own = own.translate(tuple(mid))
        most = own.offset(fat + high + r, JoinType.Miter)
        out["other_than_the_type"] = max(out["other_than_the_type"], (own - c).area() + (c - most).area())
        out["strokes_mm"] = min(out["strokes_mm"], last_free(0.2, 1.5, lambda w: not whole_at(c, w)))
        for hole in holes_of(c):
            out["holes_mm"] = min(out["holes_mm"], last_free(0.0, 3.0, lambda w: hole.offset(-w / 2, JoinType.Round).is_empty()))
    out["apart_mm"] = last_free(0.0, 3.0, lambda w: len(cs.offset(w / 2, JoinType.Round).decompose()) < len(chars))
    return need(out["strokes_mm"] >= line and min(out["apart_mm"], out["holes_mm"]) >= THIN and out["other_than_the_type"] < 0.2, text=text, **{k: round(v, 2) for k, v in out.items()})


def holes_of(c):
    """The holes in one piece."""
    return [h for h in (rect(*c.offset(1, JoinType.Miter).bounds()) - c).decompose() if h.bounds()[0] > c.bounds()[0] and h.bounds()[2] < c.bounds()[2] and h.bounds()[1] > c.bounds()[1] and h.bounds()[3] < c.bounds()[3]]


def whole_at(c, wide):
    """Whether a letter is one piece from a nozzle that prints lines so wide at least, and lacks no more than its corners."""
    thin = c.offset(-wide / 2, JoinType.Round)
    return len(thin.decompose()) == 1 and all(g.area() < 0.1 for g in (c - thin.offset(wide / 2 + 0.02, JoinType.Miter)).decompose())


def letters(name, m):
    """What stands on a card's face, measured on the card as it prints, face up: (it as it prints, its letters' outline, the face's height); as high as the white is, straight up, and nothing over it."""
    flat = M.printed(name, m)
    top = flat.bounding_box()[5]
    low, high = flat.slice(top - F.LABEL_T + 0.02), flat.slice(top - 0.01)
    need((low + high).area() - (low ^ high).area() < 0.01 and flat.slice(top - F.LABEL_T - 0.02).area() > 3 * low.area(), card=name, letters_change_going_up=True)
    return flat, low, top - F.LABEL_T


def label(cal):
    """The knob front's card, as in the picture: the caliber's name on one line, over the middle of the plate, in capitals of CAP at least, the same for all cards of the bay, its strokes LINE; under it, small, how many
    rounds, in strokes of THIN; both from the same left edge, MARGIN from the plate's edges. Whether it can be read the slicer's paths say, too (the task's report)."""
    (name, m), = card_parts(cal, "knob").items()
    _, low, face = letters(name, m)
    x0, z0, x1, z1 = low.bounds()
    seen = M.printed(name, F.card_blank(cal.bay, "knob")).slice(face - 0.5).bounds()                        # the plate, but for its rim, as it prints
    middle, says = (seen[1] + seen[3]) / 2, (cal.label.upper(), f"{len(cal.holes)} rounds")
    split = middle - F.LABEL_Z - 0.5
    small, big = low ^ rect(x0 - 1, z0 - 1, x1 + 1, split), low ^ rect(x0 - 1, split, x1 + 1, z1 + 1)
    tall = [round(max(c.bounds()[3] - c.bounds()[1] for c in cs.decompose()), 2) for cs in (big, small)]
    margins = [round(v, 1) for v in (x0 - seen[0], seen[2] - x1, z0 - seen[1], seen[3] - z1)]
    lines = [reads(cs, text, how, line) for cs, text, how, line in ((big, says[0], F.LABEL[cal.bay], LINE), (small, says[1], F.ROUNDS, THIN))]
    return need(F.LABEL[cal.bay][1] <= tall[0] + 0.02 and tall[0] >= CAP[cal.bay] and tall[1] >= SMALL_CAP and min(margins) >= MARGIN and abs(big.bounds()[0] - small.bounds()[0]) < 0.01
                and big.bounds()[1] < middle < big.bounds()[3], lines=lines, tall_mm=tall, left_right_below_above_mm=margins)


def pull_label(cal):
    """On both of the pull front's cards: the caliber's name in capitals, PULL_CAP tall at least, the only thing over the card's face; TEXTURED of what the front shows of the face is texture, clear of the label, with
    M.SKIN of card behind it; letters and ribs print. The texture reaches from edge to edge of its hollows, the ribs between them with it."""
    out, window = {}, F.LIP[cal.bay] - F.seat(cal.bay, "pull").z0
    for name, m in card_parts(cal, "pull").items():
        flat, low, face = letters(name, m)
        long, high = flat.bounding_box()[3:5]
        x0, z0, x1, z1 = low.bounds()
        hollows = [a for a in (block(1, 1, long - 1, high - 1, 0, face) - flat).decompose()]
        flats = [h.project() for h in hollows]
        texture = union(flats).offset(1.0, JoinType.Round).offset(-1.0, JoinType.Round) ^ rect(0, 0, long, window)
        gap = last_free(0.0, 9.0, lambda d: (low.offset(d, JoinType.Round) ^ union(flats)).area() > TOUCH)
        margins = [round(v, 1) for v in (x0, long - x1, z0, window - z1)]
        behind = min(h.bounding_box()[2] for h in hollows)
        prints = {"label": prints_clearly(low), "ribs": prints_clearly(flat.slice((face + behind) / 2))}
        out[name] = need(differs(low, cal.label.upper(), F.PULL_CAP[cal.bay]) < 0.01 and z1 - z0 >= PULL_CAP and all(prints.values()) and texture.area() >= TEXTURED * long * window and gap >= 2 * LINE
                         and behind >= M.SKIN and min(margins) >= 2, says=cal.label.upper(), tall_mm=round(z1 - z0, 1), prints=prints, left_right_below_above_mm=margins,
                         texture_share=round(texture.area() / (long * window), 2), hollows=len(hollows), deep_mm=round(face - behind, 2), behind_mm=round(behind, 2), label_to_texture_mm=gap)
    return out


def card_checks(cal, front, tell=None) -> dict:
    """A caliber's cards for one of the fronts: raises AssertionError with the check's name and its numbers."""
    checks = {"goes": lambda c: {f"{fat:+.1f}": CF.card_fits(c.bay, fat, F.card(c, "knob")) for fat in (0.0, FAT, -FAT)}, "nail_under": nail_under, "label": label} if front == "knob" else {
        "goes": pull_goes, "stays": pull_stays, "label": pull_label}
    checks |= {"whole": lambda c: solids(card_parts(c, front)), "prints": lambda c: printable(card_parts(c, front))}
    return run({name: functools.partial(check, cal) for name, check in checks.items()}, tell)


# ---------------------------------------------------------------- the silica cassette
@functools.cache
def silica_parts(bay):
    return {f"silica-cassette-{bay}": D.cassette(bay), f"silica-cassette-lid-{bay}": D.cassette_lid(bay)}


@functools.cache
def shut_cassette(bay):
    return add(silica_parts(bay).values())


@functools.cache
def trays(bay):
    """Every tray of the bay's calibers at once, of both kinds."""
    return add([D.tray(cal, foam) for cal in map(M.caliber, M.CALIBERS) if cal.bay == bay for foam in (False, True)])


@functools.cache
def fronts(bay):
    """Each front, with all that is on it, locked."""
    return [add([*F.on_tray(bay, front).values(), F.card_blank(bay, front)]) for front in ("knob", "pull")]


def inside(bay):
    """The room for the beads, with the vents plugged: all of it, for it reaches the outside nowhere else."""
    body, lid = silica_parts(bay).values()
    b = shut_cassette(bay).bounding_box()
    plug = block(b[0] + 3, b[4] - 0.5, b[3] - 3, b[4], b[2], b[5] - 1)
    air = block(b[0] - 1, b[1] - 1, b[3] + 1, b[4] + 1, b[2] - 1, b[5] + 1) - (body + lid + plug)
    return [a for a in air.decompose() if a.bounding_box()[0] > b[0]]


def holds(bay):
    """At least SILICA_G of beads: as silica_g() says, which is a little less than the room in the parts
    would take."""
    rooms = inside(bay)
    need(len(rooms) == 1, closed_rooms=len(rooms))
    said, room_g = D.silica_g(bay), rooms[0].volume() / 1000 * FILL * SILICA
    return need(said >= SILICA_G[bay] and 0.85 * room_g <= said <= room_g, silica_g=said, by_the_room_g=round(room_g, 1),
                room_cm3=round(rooms[0].volume() / 1000, 1))


def fits(bay):
    """It stands in its room behind the front, on a floor of LINE at least, with a little play to all sides, and touches nothing while the drawer is shut."""
    m, room, tray = shut_cassette(bay), D.SILICA_ROOM[bay], trays(bay)
    x0, y0, z0, x1, y1, _ = D.cassette(bay).bounding_box()       # the lid's ears are over the tray's sides
    z1 = m.bounding_box()[5]
    play = [round(v, 2) for v in (x0 - room.x0, room.x1 - x1, y0 - room.y0, room.y1 - y1, room.z1 - z1)]
    hits = max(ov(m, tray), *(ov(m, front) for front in fronts(bay)), max(ov(m.translate(p), CF.frame(bay)) for p in M.places(bay)), ov(*silica_parts(bay).values()))
    under = block(x0 + 5, y0 + 1, x1 - 5, y1 - 1, -1, z0)
    floor = round(ov(tray, under) / ((x1 - x0 - 10) * (y1 - y0 - 2)), 2)
    return need(hits < TOUCH and min(play) >= 0.2 and max(play) <= 1.0 and abs(z0 - room.z0) < 1e-6 and floor >= LINE, hits_mm3=hits, play_mm=play, floor_mm=floor)


def lifts(bay):
    """At the first stop it goes straight up and out, in either place of the frame, past the frame's edge, another frame over it and the fronts that are shut there, of either kind."""
    m, tray = pulled(shut_cassette(bay), FIRST), trays(bay)
    still = CF.frame(bay) + B.frame().translate((0, 0, OUT[2]))
    rubs = 0.0
    for p in M.places(bay):
        shut = add([front.translate(q) for front in fronts(bay) for q in [*(q for q in M.places(bay) if q != p), (0, 0, OUT[2])]])
        rubs = max(rubs, sweep(still + shut + pulled(add([tray, *fronts(bay)]), FIRST).translate(p), m.translate(p), (0, 0, 1), 90, 1.0))
    return need(rubs == 0, rubs_mm3=rubs, in_front_of_the_frame_mm=round(FIRST - shut_cassette(bay).bounding_box()[4], 1))


def grip(bay):
    """How a hand takes it out of a full drawer that stays level: at the first stop a fingertip (FINGER) comes in from outside over the tray's side to each end of the cassette, under the lid's ear, and touches nothing on its
    way: no tray of the bay, front, runner, round or frame; then it goes up, and has the ear on it. The bare end by itself, seen through all of the tray's side, is told: friction on it alone isn't counted on."""
    m, body, (wide, thick_, deep) = shut_cassette(bay), D.cassette(bay), FINGER
    around = [M.caliber(cid) for cid in M.CALIBERS if M.caliber(cid).bay == bay]
    others = add([trays(bay), *fronts(bay), *(CD.rounds(cal) for cal in around)]).translate((0, 0, R.CHANNEL_MID - R.MID))
    others = pulled(others, FIRST) + pulled(add([CR.runner(side) for side in CR.SIDES]), R.JOINT) + CF.frame(bay)
    m, body = (pulled(v.translate((0, 0, R.CHANNEL_MID - R.MID)), FIRST) for v in (m, body))
    x0, y0, z0, x1, y1, z1 = body.bounding_box()                 # the lid lies on z1
    out = {}
    for side, (inner, outer) in {"left": (x0 - 0.05, x0 - 25), "right": (x1 + 0.05, x1 + 25)}.items():
        way = [block(min(inner, outer), y, max(inner, outer), y + wide, z1 - 0.1 - thick_, z1 - 0.1) for y in np.arange(y0 - wide, y1, 0.5)]
        best = max((tip for tip in way if ov(tip, others + m) <= RUB), key=lambda tip: ov(tip.translate((0, 0, 0.5)), m), default=None)
        on = best.translate((0, 0, 0.5)) ^ m if best else None
        hooked, under = (on.volume() / 0.4, on.bounding_box()[3] - on.bounding_box()[0]) if best and on.volume() else (0.0, 0.0)
        beside = block(min(inner, outer), y0 - 1, max(inner, outer), y1 + 1, z0, z1)
        bare = (rect(y0, z0, y1, z1) - side_view(pulled(trays(bay).translate((0, 0, R.CHANNEL_MID - R.MID)), FIRST) ^ beside).project()).area()
        out[side] = {"a_finger_gets_there": bool(best), "on_it_mm2": round(hooked, 1), "under_it_mm": round(under, 1), "bare_end_mm2": round(bare)}
    return need(all(v["on_it_mm2"] >= HOOKED and v["under_it_mm"] >= deep for v in out.values()), **out)


def vents(bay):
    """Its slots are in the wall toward the rounds only, none wider than VENT, so no bead gets out; and enough of them is over the
    tray's wall behind it, whatever the caliber."""
    body = silica_parts(bay)[f"silica-cassette-{bay}"]
    x0, y0, z0, x1, y1, z1 = body.bounding_box()

    def through(y):
        return (rect(x0 + 3, z0, x1 - 3, z1) - across(body, y)).decompose()
    slots, front = through(y1 - 0.7), through(y0 + 0.7)          # behind the bevels
    wide = max(min(c.bounds()[2] - c.bounds()[0], c.bounds()[3] - c.bounds()[1]) for c in slots)
    open_ = {}
    for cal in (c for c in map(M.caliber, M.CALIBERS) if c.bay == bay):
        wall = across(D.tray(cal, False), D.SILICA_Y[1] + M.SILICA_WALL / 2)
        open_[cal.id] = round((union(slots) - wall).area())
    return need(len(front) == 0 and wide <= VENT + 1e-6 and min(open_.values()) >= OPEN_MM2, slots=len(slots), widest_mm=round(wide, 2),
                slots_in_front=len(front), open_over_the_tray_mm2=open_)


def lid_holds(bay):
    """The lid clicks on by a tab at each end, whose bump lies free in its catch. To come off the tabs bend, from a printer FAT
    either way too: hard enough to carry the full cassette, which is lifted by the lid (grip), OVER times, and twice from a thin printer; and no harder than LID_N.
    The rest of the lid touches nothing on its way. Cut open lengthwise, neither has a wall under LINE, behind the catches either."""
    body, lid = silica_parts(bay).values()
    x0, y0, z0, x1, y1, under = body.bounding_box()              # the lid's ears are outside of that, and over it
    reach = D.TAB_T + D.TAB_BUMP + 0.3
    left, right = (lid ^ block(a, y0, b, y1, z0, under) for a, b in ((x0, x0 + reach), (x1 - reach, x1)))
    ups = np.arange(0, D.TAB_L + 2, 0.1)
    rubs = max(ov(body, (lid - left - right).translate((0, 0, up))) for up in ups)
    bends = [last_free(2.0, 0.0, lambda d: max(ov(body, tab.translate((s * d, 0, up))) for up in ups) > TOUCH) for s, tab in ((-1, left), (1, right))]
    prints = [prints_clearly(across(m, (y0 + y1) / 2)) for m in (body, lid)]
    weight = (sum(printed_g(name, m) for name, m in silica_parts(bay).items()) * SLICER + D.silica_g(bay)) * CR.G_N
    out, arm = {}, D.TAB_L - D.TAB_BUMP
    for fat in (-FAT, 0.0, FAT):
        t, wide, by = D.TAB_T + 2 * fat, D.TAB_W + 2 * fat, max(bends) + 2 * fat
        force = 3 * E_PETG * wide * t ** 3 / 12 * by / arm ** 3
        out[f"{fat:+.2f}"] = {"bends_mm": round(by, 2), "strain_pct": round(150 * t * by / arm ** 2, 2),
                              "opens_at_n": round(2 * force * (1 + MU) / (1 - MU), 1)}
    opens = {off: numbers["opens_at_n"] for off, numbers in out.items()}
    return need(rubs <= RUB and all(prints) and abs(bends[0] - bends[1]) < 0.02 and out["+0.00"]["strain_pct"] <= BEND
                and opens["-0.10"] >= 2 * weight and opens["+0.00"] >= OVER * weight and opens["+0.10"] <= LID_N,
                rubs_mm3=rubs, walls_print=prints, full_n=round(weight, 2), printer_off_mm=out)


def silica_checks(bay, tell=None) -> dict:
    """The silica cassette of a bay, in every tray that goes there: raises AssertionError with the check's name and its numbers."""
    checks = {"holds": holds, "fits": fits, "silica_lifts": lifts, "grip": grip, "vents": vents, "lid": lid_holds, "whole": lambda b: solids(silica_parts(b)),
              "walls": lambda b: thick(silica_parts(b)), "prints": lambda b: printable(silica_parts(b))}
    return run({name: functools.partial(check, bay) for name, check in checks.items()}, tell)


# ---------------------------------------------------------------- the test pieces
def test_checks(tell=None) -> dict:
    """The test pieces, one set for every caliber: cut from the real parts, whole, and doing what they are for: raises AssertionError with the check's name and its numbers."""
    return run({"runner": CR.test_is_real, "mouth": CF.test_is_real, "clip": CJ.test_is_real}, tell)

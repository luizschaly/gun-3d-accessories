"""The checks of what is put into a drawer, its card and its silica cassette, and of the test pieces: drawer.py. Run them with
checks.py."""
import functools
import heapq
import math

import numpy as np

import drawer as D
import frame as F
import module as M
from module import OUT, ov, sweep
from geometry import FILL, PETG, SILICA, JoinType, add, block, rect, text2d, union       # after module, which says where it is
from checks_shared import (FAT, HELD, MU, OVER, PLAY, RUB, TOUCH, across, in_bays, last_free, need, printable, pulled, run, solids, thick)

LINE = 0.8          # mm: a letter's strokes and the gaps in it are this wide at least: two lines of a 0.4 mm nozzle
LABEL, TEXTURED = 7.0, 0.2   # mm: a label is this tall at least; so much of the card's face is texture at least
CARD_PLAY = 0.3     # mm: the most a card may move in its seat, forward and to each side. Up it has to: that is its way out
SILICA_G = {"small": 7.4, "tall": 16.7}      # g in a drawer, at least: v11's
VENT = 1.0          # mm: the widest gap round the beads, which are 2 to 5 mm
OPEN_MM2 = 100.0    # mm2: what the silica breathes through at least, over the wall behind it
BARE_MM2 = 100.0    # mm2: a fingertip on each end of the cassette
E_PETG = 2100.0     # MPa: its stiffness (a typical value, assumed)
BEND, LID_N = 0.6, 10.0      # %: the most a tab of the lid may bend, each time; N: the most two thumbs may need to open it
FITTINGS_BRIM = {"silica-cassette-small": 5.0, "silica-cassette-tall": 5.0, "silica-cassette-lid-small": 3.0, "silica-cassette-lid-tall": 3.0,
                 "test-bay": 5.0, "test-click": 5.0, "test-tray": 3.0, "test-stop": 3.0, "test-slot-a": 5.0, "test-slot-b": 5.0}  # mm; a card: none


def side_view(m):
    """Turned so that a slice, or a projection, shows it from its left side: (y, z)."""
    return m.transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])


# ---------------------------------------------------------------- the card
@functools.cache
def card_parts(cal):
    """Both cards, by their files' names without the caliber."""
    return dict(zip(("card", "card-foam"), (D.card(cal, texture) for texture in D.TEXTURES)))


CARD_STEPS = 0.1, 0.05       # mm: how the card's way is searched, along y and up; tilted, its far edge moves as far as along y


def card_goes(cal):
    """The cards, label and all, go into their seat and come out by the same way, also when they and the head are FAT: lifted over
    the bumps before them, the lower edge first, clear of the hood, of the head under it and of the base's toes. No part bends.
    Searched from the side, everything of a card at once against the section through a bump; between its ends there is room for it
    too. The head prints on its back and the card lying: neither grows along y."""
    bay, head, seat, cards = cal.bay, D.head(cal.bay), D.CARD_SEAT[cal.bay], add(card_parts(cal).values())
    if M.BAYS[bay].drawers > 1:
        head += head.translate((0, 0, -M.DRAWER_STEP))
    cut = side_view(head).slice(F.XC - D.CARD_BUMP[1] / 4 - D.CARD_BUMP[2]) + rect(-F.TOE[0], -20, 0, F.Z0)
    x0, _, _, x1, back, _ = cards.bounding_box()
    beside = rect(0, seat.z0 + 5, 2 * F.XC, seat.z0 + 5.01) - across(head, seat.y1 - 1)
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
        if (out := at(k).bounds()[2]) < -D.HOOD:
            break
        for step in steps:
            n = tuple(a + b for a, b in zip(k, step))
            if n not in way and abs(n[1] * dz) < high and free(n):
                way[n] = k
                heapq.heappush(ways, (at(n).bounds()[2], n))
    else:
        out = math.inf
    trail = []
    while k:
        trail, k = trail + [k], way.get(k)
    return need(out < -D.HOOD and ends >= FAT, both_fat_mm=FAT, comes_out=out < -D.HOOD, lifted_mm=round(max(k[1] for k in trail) * dz, 2),
                tilted_degrees=round(max(k[2] for k in trail) * da), left_beside_it_mm=round(ends, 2))


def card_stays(cal):
    """In its seat a card has no more than CARD_PLAY forward and to each side, none back; pulled forward it runs into the bumps."""
    head, cards = D.head(cal.bay), card_parts(cal).values()
    ways = {"forward": (0, -1, 0), "back": (0, 1, 0), "left": (-1, 0, 0), "right": (1, 0, 0), "up": (0, 0, 1)}
    play = {how: max(last_free(0.0, 2.0, lambda d: ov(head, m.translate(tuple(v * d for v in way))) > TOUCH) for m in cards)
            for how, way in ways.items()}
    held = min(ov(head, pulled(m, PLAY)) for m in cards)
    return need(max(play[how] for how in ("forward", "left", "right")) <= CARD_PLAY and play["back"] < 0.02 and play["up"] > D.CARD_BUMP[0]
                and held >= HELD, play_mm=play, pulled_0_5_mm3=held)


def prints_clearly(cs):
    """Whether a flat shape keeps all its strokes and its gaps from a nozzle that prints LINE at least: thinner strokes would be
    gone, or break it; narrower gaps would close, and join two pieces or fill a hole. A gap that narrows to a point only gets
    a rounder end."""
    def pieces(cs):
        return sorted(len(p.to_polygons()) for p in cs.decompose())
    r = LINE / 2 - 0.005
    gone = (cs - cs.offset(-r, JoinType.Miter).offset(r + 0.02, JoinType.Miter)).decompose()
    return pieces(cs.offset(-r, JoinType.Round)) == pieces(cs) == pieces(cs.offset(r, JoinType.Round)) and all(c.area() < 0.1 for c in gone)


def label(cal):
    """On both cards: the label is the caliber's, in capitals, LABEL tall at least, the only thing over the card's face; TEXTURED of
    what the head shows of the face is texture, clear of the label, with M.SKIN of card behind it; letters and ribs print. Measured
    on the cards as they print, face up. The texture reaches from edge to edge of its hollows, the ribs between them with it."""
    out, window = {}, D.LIP[cal.bay] - D.SILL
    for name, m in card_parts(cal).items():
        flat = F.printed(name, m)
        long, _, top = flat.bounding_box()[3:]
        face, low, high = top - D.LABEL_T, flat.slice(top - D.LABEL_T + 0.01), flat.slice(top - 0.01)
        x0, z0, x1, z1 = low.bounds()
        words = text2d(cal.label.upper(), D.LABEL_CAP[cal.bay], D.FONT)
        words = words.translate((x0 - words.bounds()[0], z0 - words.bounds()[1]))
        off = [round((p + q).area() - (p ^ q).area(), 3) + 0.0 for p, q in ((low, words), (high, low))]
        hollows = [a for a in (block(1, 1, long - 1, flat.bounding_box()[4] - 1, 0, face) - flat).decompose()]
        flats = [h.project() for h in hollows]
        texture = union(flats).offset(1.0, JoinType.Round).offset(-1.0, JoinType.Round) ^ rect(0, 0, long, window)
        gap = last_free(0.0, 9.0, lambda d: (low.offset(d, JoinType.Round) ^ union(flats)).area() > TOUCH)
        margins = [round(v, 1) for v in (x0, long - x1, z0, window - z1)]
        behind = min(h.bounding_box()[2] for h in hollows)
        prints = {"label": prints_clearly(low), "ribs": prints_clearly(flat.slice((face + behind) / 2))}
        out[name] = need(max(off) < 0.01 and z1 - z0 >= LABEL and all(prints.values()) and texture.area() >= TEXTURED * long * window
                         and gap >= 2 * LINE and behind >= M.SKIN and min(margins) >= 2,
                         says=cal.label.upper(), wrong_mm2=off, tall_mm=round(z1 - z0, 1), prints=prints,
                         left_right_below_above_mm=margins, texture_share=round(texture.area() / (long * window), 2),
                         hollows=len(hollows), hollow_share=round(union(flats).area() / (long * window), 2),
                         deep_mm=round(face - behind, 2), behind_mm=round(behind, 2), label_to_texture_mm=gap)
    return out


def card_checks(cal, tell=None) -> dict:
    """A caliber's two cards: raises AssertionError with the check's name and its numbers."""
    checks = {"goes": card_goes, "stays": card_stays, "label": label, "whole": lambda c: solids(card_parts(c)),
              "prints": lambda c: printable(card_parts(c), FITTINGS_BRIM)}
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


def inside(bay):
    """The room for the beads, with the vents plugged: all of it, for it reaches the outside nowhere else."""
    body, lid = silica_parts(bay).values()
    b = shut_cassette(bay).bounding_box()
    plug = block(b[0] + 3, b[4] - 0.5, b[3] - 3, b[4], b[2], b[5] - 1)
    air = block(b[0] - 1, b[1] - 1, b[3] + 1, b[4] + 1, b[2] - 1, b[5] + 1) - (body + lid + plug)
    return [a for a in air.decompose() if a.bounding_box()[0] > b[0]]


def holds(bay):
    """At least SILICA_G of beads, at v11's density and fill: as silica_g() says, which is a little less than the room in the parts
    would take."""
    rooms = inside(bay)
    need(len(rooms) == 1, closed_rooms=len(rooms))
    said, room_g = D.silica_g(bay), rooms[0].volume() / 1000 * FILL * SILICA
    return need(said >= SILICA_G[bay] and 0.85 * room_g <= said <= room_g, silica_g=said, by_the_room_g=round(room_g, 1),
                room_cm3=round(rooms[0].volume() / 1000, 1))


def fits(bay):
    """It stands in its room behind the head, with a little play to all sides, and touches nothing while the drawer is shut."""
    m, room, tray = shut_cassette(bay), D.SILICA_ROOM[bay], trays(bay)
    x0, y0, z0, x1, y1, z1 = m.bounding_box()
    play = [round(v, 2) for v in (x0 - room.x0, room.x1 - x1, y0 - room.y0, room.y1 - y1, room.z1 - z1)]
    hits = max(ov(m, tray), ov(m, D.head(bay)), ov(in_bays(m, bay), F.frame(bay)), ov(*silica_parts(bay).values()))
    return need(hits < TOUCH and min(play) >= 0.2 and max(play) <= 1.0 and abs(z0 - room.z0) < 1e-6, hits_mm3=hits, play_mm=play)


def lifts(bay):
    """With the drawer open it goes straight up and out, in either bay, past the frame and the heads that are shut; and a fingertip
    finds each of its ends bare over the tray's sides."""
    m, head, tray = pulled(shut_cassette(bay), F.OPEN), D.head(bay), trays(bay)
    shut = F.frame(bay) + F.frame(bay).translate((0, 0, OUT[2]))
    rubs = 0.0
    for p in M.places(bay):
        heads = add([head.translate(q) for q in M.places(bay) if q != p] + [head.translate((0, 0, OUT[2]))])
        rubs = max(rubs, sweep(shut + heads + pulled(tray + head, F.OPEN).translate(p), m.translate(p), (0, 0, 1), 90, 1.0))
    x0, y0, z0, x1, y1, z1 = shut_cassette(bay).bounding_box()
    bare = [(rect(y0, z0, y1, z1) - side_view(tray).slice(x)).area() for x in (1.0, 2 * F.XC - 1.0)]
    return need(rubs == 0 and min(bare) >= BARE_MM2, rubs_mm3=rubs, bare_ends_mm2=[round(a) for a in bare])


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
    either way too: hard enough to carry the full cassette OVER times, should someone lift it by the lid, and no harder than LID_N.
    The rest of the lid touches nothing on its way. Cut open lengthwise, neither has a wall under LINE, behind the catches either."""
    body, lid = silica_parts(bay).values()
    x0, y0, z0, x1, y1, z1 = shut_cassette(bay).bounding_box()
    under, reach = body.bounding_box()[5], D.TAB_T + D.TAB_BUMP + 0.3
    left, right = (lid ^ block(a, y0, b, y1, z0, under) for a, b in ((x0, x0 + reach), (x1 - reach, x1)))
    ups = np.arange(0, D.TAB_L + 2, 0.1)
    rubs = max(ov(body, (lid - left - right).translate((0, 0, up))) for up in ups)
    bends = [last_free(2.0, 0.0, lambda d: max(ov(body, tab.translate((s * d, 0, up))) for up in ups) > TOUCH) for s, tab in ((-1, left), (1, right))]
    prints = [prints_clearly(across(m, (y0 + y1) / 2)) for m in (body, lid)]
    weight = ((body.volume() + lid.volume()) / 1000 * PETG + D.silica_g(bay)) * 9.81e-3
    out, arm = {}, D.TAB_L - D.TAB_BUMP
    for fat in (-FAT, 0.0, FAT):
        t, wide, by = D.TAB_T + 2 * fat, D.TAB_W + 2 * fat, max(bends) + 2 * fat
        force = 3 * E_PETG * wide * t ** 3 / 12 * by / arm ** 3
        out[f"{fat:+.2f}"] = {"bends_mm": round(by, 2), "strain_pct": round(150 * t * by / arm ** 2, 2),
                              "opens_at_n": round(2 * force * (1 + MU) / (1 - MU), 1)}
    opens = {off: numbers["opens_at_n"] for off, numbers in out.items()}
    return need(rubs <= RUB and all(prints) and abs(bends[0] - bends[1]) < 0.02 and out["+0.00"]["strain_pct"] <= BEND
                and opens["-0.10"] >= weight and opens["+0.00"] >= OVER * weight and opens["+0.10"] <= LID_N,
                rubs_mm3=rubs, walls_print=prints, full_n=round(weight, 2), printer_off_mm=out)


def silica_checks(bay, tell=None) -> dict:
    """The silica cassette of a bay, in every tray that goes there: raises AssertionError with the check's name and its numbers."""
    checks = {"holds": holds, "fits": fits, "lifts": lifts, "vents": vents, "lid": lid_holds, "whole": lambda b: solids(silica_parts(b)),
              "walls": lambda b: thick(silica_parts(b)), "prints": lambda b: printable(silica_parts(b), FITTINGS_BRIM)}
    return run({name: functools.partial(check, bay) for name, check in checks.items()}, tell)


# ---------------------------------------------------------------- the test pieces
@functools.cache
def test_parts():
    """The test pieces, by their files' names."""
    return {f"test-{name}": m for name, m in D.tests().items()}


def cut_from_the_parts():
    """They are pieces of the real parts: each lies in its part with all its volume. How much plastic they take, cm3."""
    frame, tray, out = F.frame("small"), D.tray(M.caliber(D.TEST_CID), True), {}
    for name, m in test_parts().items():
        part = tray if name in ("test-tray", "test-stop") else frame
        need(abs(ov(m, part) - m.volume()) < 0.01, piece=name, mm3=round(m.volume(), 2), in_the_part_mm3=ov(m, part))
        out[name] = round(m.volume() / 1000, 1)
    return out | {"all": round(sum(m.volume() for m in test_parts().values()) / 1000, 1)}


def do_their_work():
    """Together they show what they are for. The bay piece is the whole mouth, so the seal, the slide and any small card can be
    tried with the real head; the tray's front end has its four hooks. The back end is held by both fingers in the bay's piece,
    where the open drawer stops, and in the click's behind its ridges. The middle peg gets tight in the two slots, as in a frame."""
    p, cal = test_parts(), M.caliber(D.TEST_CID)
    bay, click, tray, stop = (p[f"test-{k}"] for k in ("bay", "click", "tray", "stop"))
    b, c, t, s = (m.bounding_box() for m in (bay, click, tray, stop))
    frame, real, head = F.frame("small"), D.tray(cal, True), D.head("small")
    left_out = {"bay": (frame ^ block(-50, 0, 150, b[4], F.Z0, b[5])) - bay, "tray": (real ^ block(-50, -50, 150, t[4], -1, 99)) - tray,
                "stop": (real ^ block(-50, s[1], 150, 200, -1, 99)) - stop, "hooks": add(D.hooks("small")) - tray, "fingers": D.fingers(cal) - stop,
                "ridges": (F.ridges("small") ^ block(-50, 0, 150, 200, F.Z0, M.BAYS["small"].h) ^ frame) - click}
    missing = {k: round(m.volume(), 2) + 0.0 for k, m in left_out.items()}
    shut = max(ov(bay, tray + head), ov(tray, head), ov(click, stop))
    stops = {"open": ov(bay, pulled(stop, F.OPEN)), "past_it": ov(bay, pulled(stop, F.OPEN + F.SOFT + PLAY)), "clicks": ov(click, pulled(stop, 1.0))}
    peg = F.peg(1)
    tight = min(ov(p[f"test-slot-{k}"].translate((0, 0, up)), peg.translate((0, -0.1, 0))) for k, up in (("a", 0), ("b", OUT[2])))
    loose = max(ov(p[f"test-slot-{k}"].translate((0, 0, up)), peg.translate((0, 0.05, 0))) for k, up in (("a", 0), ("b", OUT[2])))
    return need(max(missing.values()) < 0.01 and b[4] >= 45 - 1e-6 and c[1] < F.BUMP_Y - 4 and shut < TOUCH and stops["open"] < TOUCH
                and min(stops["past_it"], stops["clicks"]) >= HELD and tight > RUB and loose <= RUB, missing_mm3=missing,
                bay_mm=round(b[4], 1), tray_mm=round(t[4] - t[1], 1), stop_mm=round(s[4] - s[1], 1), click_mm=round(c[4] - c[1], 1),
                overlap_mm3=stops, peg_tight_mm3=tight, peg_before_mm3=loose)


def test_checks(tell=None) -> dict:
    """The test pieces, one set for every caliber: raises AssertionError with the check's name and its numbers."""
    return run({"cut": cut_from_the_parts, "work": do_their_work, "whole": lambda: solids(test_parts()),
                "prints": lambda: printable(test_parts(), FITTINGS_BRIM)}, tell)

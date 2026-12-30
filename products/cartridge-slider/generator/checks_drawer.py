"""The checks of a caliber's drawer, with its hole deck and with foam, behind either front: drawer.py. Run them with checks.py.

A drawer hangs in its runners as checks_rail.py says: what only moves along y is looked at lifted to the middle of its play, what hangs by its weight as hangs() has it.
"""
import functools

import numpy as np

import checks_front as CF
import checks_rail as CR
import drawer as D
import front as F
import module as M
import rail as R
import tests as TP
from module import DRAWER_STEP, FIRST, FULL, ov
import nose as N                                                  # after module, which says where these are
from geometry import JoinType, Manifold, add, block, ext, rect, union
from checks_shared import ALONG, E_PLA, FAT, RUB, TOUCH, across, bears, last_free, need, printable, pulled, run, section, solids, thick

STEP = 2.0          # mm: from one place of a sliding drawer to the next
HELD = 1.0          # mm3: what stops a part overlaps it at least this much
BEHIND = 14.0       # mm: so far in front of the frame the last row's holes are at least, fully out
CATCH = 0.6         # mm2: a front's pocket behind each hook, at least
DECK_PUSH, DECK_MPA = 20.0, 32.0         # N: a hand on the hole deck; MPa: what it may do to it (assumed)
FINGERTIP = 12.0    # mm: so wide it lies on the deck
DECK_TOP = {"9mm-luger": 14.1, "45-acp": 15.18, "38-tpc": 14.1, "38-spl": 18.32, "357-mag": 18.78, "22-lr": 13.4, "308-win": 35.1}       # mm: the hole deck's top is at least so high
ON_CASE = 2.0       # mm: so much of the deck, or of the pad, holds a round's case at least, over its mouth, or its shoulder: what is under that is thinner
GRIPS = 10.0        # mm: so far a round's head stands over it at least, for two fingers
LEAN, LEAN_BLUNT = 3.0, 5.0              # degrees: so far a round may lean in its hole, the usual one, and one with another nose
FRONTS = ("knob", "pull")
TRAY = M.prints_as("tray").profile


@functools.cache
def drawer_parts(cal):
    """Every part that is printed for this caliber's drawers alone, by its file's name without the caliber: the shared ones are looked at in checks_front.py and checks_fittings.py."""
    return {"tray": D.tray(cal, False), "tray-foam": D.tray(cal, True), "hole-deck": D.deck(cal)}


@functools.cache
def seat_of(cal, foam):
    """One of a tray's seats and the floor under it, its middle at x, y = 0."""
    x, y = cal.holes[len(cal.holes) // 2]
    return (D.tray(cal, foam) ^ block(x - 8, y - 8, x + 8, y + 8, -1, 100)).translate((-x, -y, 0))


@functools.cache
def stands_at(cal, nose):
    """How high over 0 a round's nose stands in its seat."""
    return N.lands(seat_of(cal, False), N.round_shape(M.entry_of(cal), nose), high=12.0)


@functools.cache
def rounds(cal):
    """Stand-ins of the rounds that stand highest: the longest, and where noses are round as blunt as half a ball."""
    nose = "blunt" if "blunt" in N.noses(M.entry_of(cal)) else "usual"
    return N.stand_ins(M.entry_of(cal), cal.holes, stands_at(cal, nose) + 0.002, nose)


@functools.cache
def fittings(cal, front, turn=0):
    """What a front puts on the tray: itself, with the knob turned so, and its cards."""
    return add([*F.on_tray(cal.bay, front, turn=turn).values(), F.card(cal, front), F.card(cal, front, True)])


@functools.cache
def rides(cal, press=0.0):
    """All of a full drawer, either kind, with either front, as it slides: the knob free, its releases pressed so far; its two click fingers aside, which light_click() in checks_front.py looks at."""
    trays = D.tray(cal, False, press) + D.tray(cal, True, press) - F.click_fingers()
    return add([trays, D.deck(cal), D.pad(cal)["solid"], rounds(cal), D.cassette(cal.bay), D.cassette_lid(cal.bay), *(fittings(cal, front, 90) for front in FRONTS)])


def drawer_whole(cal):
    """Every part is one watertight solid."""
    return solids(drawer_parts(cal))


def apart(cal):
    """Shut, no two parts of a drawer overlap, of either kind and with either front. And the rooms for the card and the silica cassette are empty, the cassette's all the way up."""
    room, worst = D.SILICA_ROOM[cal.bay], {}
    kinds = {"deck": {"tray": D.tray(cal, False), "deck": D.deck(cal), "rounds": rounds(cal)}, "foam": {"tray": D.tray(cal, True), "pad": D.pad(cal)["solid"]}}
    for front in FRONTS:
        for kind, own in kinds.items():
            cassette = {"cassette": D.cassette(cal.bay), "its lid": D.cassette_lid(cal.bay)}
            parts = own | cassette | {"front": add(F.on_tray(cal.bay, front).values()), "card": F.card(cal, front, kind == "foam"), "the cassette's room": block(*room[:5], room.z1 + 50)}
            names = list(parts)
            overlap = {f"{a}, {b}": ov(parts[a], parts[b]) for i, a in enumerate(names) for b in names[i + 1:] if not (a in cassette and b == names[-1])}
            worst[f"{kind}, {front}"] = max(overlap.values())
            need(worst[f"{kind}, {front}"] <= 0.01, drawer=kind, front=front, overlap_mm3={k: v for k, v in overlap.items() if v > 0.01})
    return {"most_mm3": worst}


def drawer_slides(cal):
    """Both kinds of drawer, full, with either front, from shut to fully out, in every place of the frame, their runners anywhere they may be: nothing touches the frame, its divider or a runner; nor, in a small
    bay, the other drawer, which is shut, or out as far as it goes, or anything between."""
    high, still, most = R.CHANNEL_MID - R.MID, CF.frame(cal.bay), {"frame": 0.0, "runners": 0.0, "other drawer": 0.0}
    outs, other = [*np.arange(0.0, FULL - 1, STEP), FULL - 1], rides(cal) + fittings(cal, "knob")         # locked, too, where it is shut
    for out in outs:
        for at in CR.places(out):
            most["runners"] = max(most["runners"], ov(add([CR.runner(s) for s in CR.SIDES]).translate((0, -at, 0)), pulled(rides(cal, CR.needs(out - at)), out).translate((0, 0, high))))
        most["frame"] = max([most["frame"]] + [ov(still, pulled(rides(cal), out).translate((0, 0, high + z))) for *_, z in M.places(cal.bay)])
        if M.BAYS[cal.bay].drawers > 1:
            for ahead in (-out, out):                             # the lower one is so much further out than the upper one
                most["other drawer"] = max(most["other drawer"], ov(other, pulled(other, ahead).translate((0, 0, -DRAWER_STEP))))
    return need(max(most.values()) <= RUB, places=len(outs), most_mm3=most)


def last_row(cal):
    """Fully out, every round can be lifted out: the last row's holes in the deck are BEHIND in front of the frame's edge at least."""
    x0, y0, z0, x1, y1, z1 = D.deck(cal).bounding_box()
    holes_ = [c.bounds() for c in (rect(x0, y0, x1, y1) - D.deck(cal).slice((z0 + z1) / 2)).decompose()]
    free = FULL - max(b[3] for b in holes_)
    standing = FULL - rounds(cal).bounding_box()[4]
    return need(free >= BEHIND, holes_in_front_by_mm=round(free, 2), rounds_by_mm=round(standing, 2), at_the_first_stop_rows_free=sum(FIRST - y - cal.ac / 2 >= 0 for y in sorted({y for _, y in cal.holes})),
                rows=cal.rows)


def fronts_alike(cal):
    """The same tray takes both fronts, by the same four hooks: each goes on over them, and draws every one by CATCH at least when it is pulled. How they go on, and what they bear: checks_front.py, on the same front end."""
    own = D.tray(cal, False) ^ block(-20, -20, 120, F.SIDE_IN[0] + F.FRONT_Y, -1, 100)
    like = TP.tray_end(cal.bay) ^ block(-20, -20, 120, F.SIDE_IN[0] + F.FRONT_Y, -1, 100)
    differ, out = round((own - like).volume() + (like - own).volume(), 2) + 0.0, {}
    for name, front in (("knob", F.knob_front(cal.bay, F.PATTERNS[0])), ("pull", F.pull_front(cal.bay))):
        slack = last_free(0.0, 1.0, lambda y: ov(pulled(front, y), own) > 0.001)
        out[name] = [round(ov(pulled(front, slack + 0.1), h) / 0.1, 1) for h in F.hooks(cal.bay)]
        need(ov(front, own) <= RUB and len(out[name]) == 4 and min(out[name]) >= CATCH, front=name, catch_mm2=out[name], on_it_mm3=ov(front, own))
    return need(differ < 0.05, front_ends_differ_mm3=differ, catch_mm2=out)


def room(cal):
    """Over the longest round up to the bay's roof or the divider, as the drawer hangs in the middle of its bay; and what is left when it is lifted as far as its runners let it: for a round nose as blunt as half a ball, too, which stands higher."""
    (x0, y0, _, x1, y1, _), h, over = rounds(cal).bounding_box(), M.BAYS[cal.bay].h, []
    tops = {nose: stands_at(cal, nose) + cal.oal for nose in ("usual", "blunt") if nose in N.noses(M.entry_of(cal))}
    for _, _, z in M.places(cal.bay):
        over.append((CF.frame(cal.bay) ^ block(x0, y0, x1, y1, z + h / 2, z + h + 1)).bounding_box()[2] - z)
    left = {nose: min(over) - top for nose, top in tops.items()}
    lifted = {nose: v - sum(CR.plays()[1::2]) for nose, v in left.items()}
    return need(left["usual"] >= M.ROOM and min(lifted.values()) > 0, over_the_round_mm={k: round(v, 2) for k, v in left.items()}, lifted_mm={k: round(v, 2) for k, v in lifted.items()})


def holes(cal):
    """The hole deck: as many round holes as rounds, as wide as nose.py says, with M.WALL_MIN between them, each over a seat; the tray's floor is closed under all of them. The deck is held under the tray's bumps and carried by its posts."""
    deck, tray, n = D.deck(cal), D.tray(cal, False), 100 if cal.id == "22-lr" else 50
    x0, y0, z0, x1, y1, z1 = deck.bounding_box()
    plate = rect(x0, y0, x1, y1)

    def through(m, z):
        """What goes through at z, but for slits at the edges."""
        sizes = [(c, c.bounds()[2] - c.bounds()[0], c.bounds()[3] - c.bounds()[1]) for c in (plate - m.slice(z)).decompose()]
        return [c for c, wide, long in sizes if min(wide, long) > 1 and max(wide, long) < 2 * cal.hole]

    def meet(cut, wall):
        grown = [c.offset(wall / 2, JoinType.Miter) for c in cut]
        return sum(c.area() for c in grown) - union(grown).area() > 0.001
    cut = through(deck, (z0 + z1) / 2)
    wall, wide = last_free(0.0, 9.0, lambda w: meet(cut, w)), [round(c.bounds()[2] - c.bounds()[0], 2) for c in cut]
    open_ = round((plate - tray.slice(cal.stands - 0.05)).area(), 2) + 0.0
    on_posts = (deck.translate((0, 0, -0.1)) ^ tray ^ ext(plate.offset(-2, JoinType.Miter), 0, 100)).decompose()
    held = ov(deck.translate((0, 0, 0.8)), tray)
    return need(len(cut) == len(cal.holes) == n and wall >= M.WALL_MIN - 0.01 and {*wide} == {cal.hole} and open_ < 0.01 and len(on_posts) >= 10 and held >= HELD, holes=len(cut), wide_mm=sorted({*wide}), least_wall_mm=wall,
                open_floor_mm2=open_, posts=len(on_posts), raised_0_8_mm3=held)


@functools.cache
def stands(cal):
    """Rounds stand nose down in either kind of drawer, whatever their noses: every one on its seat, on a floor that is closed under it; none touches the deck, or anything else; its head no higher than the longest usual one's, but for a blunt round nose, for which room() looks, and over the
    deck far enough to grip it; by itself it leans no further than it may, and it goes in and out straight. The deck, or the pad, is on its case. In a foam drawer the pad is cut to grip it, so there only the tray is looked at."""
    entry, deck, pad = M.entry_of(cal), D.deck(cal), D.pad(cal)["solid"]
    out = {}
    thin = cal.stands + cal.oal - entry.get("shoulder_length", entry["case_length"])                  # where a longest round's case begins, or its body: a shorter one's is lower
    one = {nose: N.round_shape(entry, nose) for nose in N.noses(entry)}
    out["deck_top_mm"], out["pad_top_mm"] = tops = [round(m.bounding_box()[5], 2) for m in (deck, pad)]
    need(tops[0] >= DECK_TOP[cal.id] and min(tops) >= thin + ON_CASE - 0.01, **out, case_from_mm=round(thin, 2))
    for kind, foam in (("deck", False), ("foam", True)):
        tray = D.tray(cal, foam)
        over = Manifold() if foam else deck
        (x, y), seat = cal.holes[len(cal.holes) // 2], seat_of(cal, foam)
        hole = (over ^ block(x - 8, y - 8, x + 8, y + 8, -1, 100)).translate((-x, -y, 0))
        out[kind] = {}
        for nose, m in one.items():
            z = N.lands(seat, m, high=12.0)
            all_ = N.stand_ins(entry, cal.holes, z, nose)
            head = round(z + m.bounding_box()[5], 2)
            rubs, on = ov(tray + over, all_), sum(ov(tray, m.translate((*at, z - 0.1))) > TOUCH for at in cal.holes)
            up = max(ov(seat + hole, m.translate((0, 0, z + k))) for k in np.arange(0.0, z + cal.H + 1, 0.5))
            now = {"on_the_seat_mm": round(z - cal.stands, 2), "head_mm": head, "over_the_deck_mm": round(head - tops[foam], 2), "rubs_mm3": rubs, "on_its_way_mm3": up}
            if not foam:
                now["leans_deg"] = N.leans(seat, hole, m, m.bounding_box()[5] / 2)
            need(rubs <= RUB and up <= RUB and on == len(cal.holes) and z >= cal.stands - 0.01 and (nose == "blunt" or head <= round(cal.stands + cal.oal, 2) + 0.01) and head - tops[foam] >= GRIPS
                 and (foam or now["leans_deg"] is not None and now["leans_deg"] <= (LEAN if nose == "usual" else LEAN_BLUNT)),
                 drawer=kind, nose=nose, stand=on, of=len(cal.holes), **now)
            out[kind][nose] = now
        need(abs(out[kind]["usual"]["on_the_seat_mm"]) <= 0.01, drawer=kind, usual=out[kind]["usual"])       # the longest stands on the floor: the room over it is what room() finds
    return out


def droops(cal):
    """Full and by its own weight, at both stops and half the way to each, wherever its runners are: as it hangs there and leans, it touches neither the frame and its divider nor the drawer below, shut."""
    still, out = CF.frame(cal.bay), {}
    below = add([m.translate((0, 0, -DRAWER_STEP)) for m in (rides(cal), fittings(cal, "knob"))]) if M.BAYS[cal.bay].drawers > 1 else Manifold()
    whole = rides(cal)
    for stop in (FIRST / 2, FIRST, (FIRST + FULL) / 2, FULL):
        hangs = [CR.hangs(stop, at, full=CR.load(cal, "knob")) for at in (CR.places(stop) if stop < FULL else [R.JOINT])]
        met = max(ov(still + below, CR.leaning(whole, now["drawer"], stop)) for now in hangs)
        out[f"{stop:g}"] = need(met <= RUB, out_mm=stop, overlap_mm3=met, front_hangs_mm=round(max(now["drops"] for now in hangs), 2))
    return out


@functools.cache
def stiffness(cal):
    """Every millimetre of a tray from its silica's room back: (y, how stiff it is there, mm4), as it prints, without its fingers and their rooms' walls: the bare sides and the floor. The rails, which stiffen it too, aren't counted."""
    ys = np.arange(D.SILICA_Y[0] + 0.5, R.RAIL_Y[1], 1.0)
    return ys, np.array([min(section(across(D.body(cal, foam), y), TRAY, TRAY.wall, TRAY.face)[1] for foam in (False, True)) for y in ys])


def tray_bends(cal, front, stop, at):
    """mm: how far the tray itself bends down at its front, which hangs() takes as stiff: held where its rails are, at both ends of what of them is in the runners, and loaded all along by what lies on it."""
    c, e = max(R.RUN_Y[0] - at + stop, R.RAIL_Y[0]), min(R.RUN_Y[1] - at + stop, R.RAIL_Y[1])          # from its front edge
    grams, y = CR.weights(cal, front)
    n, s, (ys, stiff) = grams * CR.G_N, np.arange(-CR.FRONT, R.RAIL_Y[1] + 5, 1.0), stiffness(cal)
    on_c = float((n * (e - y)).sum() / (e - c))
    moment = np.array([(n * np.clip(q - y, 0, None)).sum() for q in s]) - on_c * np.clip(s - c, 0, None) - (n.sum() - on_c) * np.clip(s - e, 0, None)
    bent = np.cumsum(np.cumsum(moment / (E_PLA * np.interp(s, ys, stiff))))
    at_c, at_e = np.interp((c, e), s, bent)
    return float(bent[0] - at_c - (at_e - at_c) * (s[0] - c) / (e - c))


def sag(cal):
    """The full drawer by itself, with its own weight and its own sides: how far its front hangs down at each stop, wherever its runners are: all play taken up, the runners bent (checks_rail.py) and the tray, too."""
    out = {}
    for front in FRONTS:
        grams, middle = full = CR.load(cal, front)
        out[front] = now = {"full_g": round(grams), "weight_behind_the_edge_mm": round(middle, 1), "empty_g": round(CR.load(cal, front, full=False)[0])}
        for stop, limit in CR.SAG.items():
            ways = [(CR.hangs(stop, at, full=full)["drops"], tray_bends(cal, front, stop, at)) for at in np.linspace(*R.runner_range(stop), 9)]
            drop, bend = max(ways, key=sum)
            now[f"at_{stop:g}_mm"] = need(drop + abs(bend) <= limit, front=front, stop=stop, limit=limit, hangs_mm=round(drop + abs(bend), 2), of_that_the_tray_mm=round(abs(bend), 2))["hangs_mm"]
        now["told: from a printer 0.1 thin"] = round(CR.hangs(FULL, R.JOINT, 0.0, -FAT, full)["drops"] + abs(bend), 2)
    return out


def strong(cal):
    """The open tray carries its full load and a hand on its front, on its weakest section; the deck a hand. What the rails, the runners and the stops bear: checks_rail.py; the hooks and the tray's front:
    checks_front.py. Estimates, on the weakest printed sections."""
    grams, y = CR.weights(cal, "knob")
    ys = stiffness(cal)[0]
    most = 0.0
    for q in ys[ys > D.WELL_Y[0]]:
        _, i, e, _ = section(across(D.body(cal, False), q), TRAY, TRAY.wall, TRAY.face)
        most = max(most, ((grams * CR.G_N * np.clip(q - y, 0, None)).sum() + CR.HAND * q) * e / i)           # as if it were held only behind there
    webs, span = max(2, round(FINGERTIP / cal.px) + 1) * (cal.px - cal.hole), 1.3 * D.POST_SPACING              # the deck's webs under a fingertip between two posts
    return {"open tray": bears("open tray", most, ALONG), "deck": bears("deck", DECK_PUSH * span / 8 / (webs * cal.deck_t ** 2 / 6), DECK_MPA, 1.0)}


def walls(cal):
    """No wall of a drawer's part is too thin, and no gap in one too narrow."""
    return thick(drawer_parts(cal))


def deck_click(cal):
    """The deck-click test: a strip of the tray, from the wall in front of the deck to the wall behind it, with one of its bumps on each, and a strip of the deck: cut from the real parts, whole. Raised 0.8 mm the
    deck is held by both bumps, and pushed to one end still by that one. Five rounds or more have their whole place in it: the hole with M.SKIN round it, and the seat."""
    tray, deck = D.deck_click(cal)
    left_out = round(tray.volume() - (tray ^ D.tray(cal, False)).volume() + deck.volume() - (deck ^ D.deck(cal)).volume(), 2) + 0.0
    held = min(ov(deck.translate((0, 0, 0.8)), end) for end in tray.split_by_plane((0, 1, 0), sum(D.WELL_Y) / 2))
    aside = min(ov(deck.translate((0, s * D.DECK_CLR, 0.8)), tray) for s in (-1, 1))
    parts, of = {"deck-click-tray": tray, "deck-click-deck": deck}, D.tray(cal, False) ^ block(-20, D.WELL_Y[0], 120, D.WELL_Y[1], 0, 100)
    places = [Manifold.cylinder(100, cal.hole / 2 + M.SKIN, cal.hole / 2 + M.SKIN, 64).translate((x, y, 0)) for x, y in cal.holes]
    whole = sum(ov(tray + deck, p) > ov(of + D.deck(cal), p) - 0.01 for p in places)
    return need(left_out < 0.01 and ov(tray, deck) < 0.01 and min(held, aside) >= 0.3 and whole >= 5, rounds_to_try=whole, not_from_the_parts_mm3=left_out, raised_0_8_mm3=held, at_one_end_mm3=aside) | {"cm3": solids(parts), "prints": printable(parts)}


def drawer_prints(cal):
    """Each part as it prints, flat, with its brim: nothing over air but short bridges."""
    return printable(drawer_parts(cal))


def drawer_checks(cal, tell=None) -> dict:
    """A caliber's drawer, with its hole deck and with foam: raises AssertionError with the check's name and its numbers."""
    checks = {"whole": drawer_whole, "apart": apart, "slides": drawer_slides, "last_row": last_row, "fronts_alike": fronts_alike, "room": room, "holes": holes, "stands": stands, "droops": droops, "sag": sag, "strong": strong,
              "walls": walls, "deck_click": deck_click, "prints": drawer_prints}
    return run({name: functools.partial(check, cal) for name, check in checks.items()}, tell)

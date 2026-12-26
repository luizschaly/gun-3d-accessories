"""The checks of a caliber's drawer, with its hole deck and with foam: drawer.py. Run them with checks.py."""
import functools
import math

import numpy as np
from manifold3d import Manifold

import drawer as D
import frame as F
import module as M
from module import DEPTH, ov, sweep
from foam import stand_in_rounds                                  # after module, which says where these are
from geometry import PETG, JoinType, add, block, ext, poly, rect, to_mesh, union
from checks_frame import skin
from checks_shared import (ACROSS, ALONG, E_PLA, FAT, HEAD, HELD, LAYER, MU, OVER, PLA_BEARING, PLA_SHEAR, PLAY, RUB, TOUCH, TRAY, X0, X1, Z0, Z1,
                           across, bears, in_bays, last_free, need, printable, pulled, run, section, solids, thick)

STEP = 2.0          # mm: from one place of a sliding drawer to the next
SPONGE = (0.5, 1.0)          # mm: the least and the most the seal strip may be squeezed: a sixth and a third of its 3 mm
SNAP, PINCH = 2.0, 0.6       # %: what a hook may bend, once, and the hinge of a stop's finger, each time (v11's limit)
STRIP_MPA, STRIP_MU = (0.014, 0.034), 0.5      # how hard the softest and the firmest sponge strip press when squeezed a quarter
                    # (ASTM D1056, 2C1), and their friction (assumed)
SPEED = 0.3         # m/s: a drawer that is pulled open without care, when it meets its stop
TPU = {"85A": 12.0, "95A": 40.0}         # MPa: the bumpers' stiffness (assumed; it grows as they are pressed, which is left out)
DECK_PUSH, DECK_MPA = 20.0, 32.0         # N: a hand on the hole deck; MPa: v11's limit for it
SAG = 2.5           # mm: how far a full drawer's front may bend down by itself (v11's limit)
SPREAD = 0.2        # mm: a printer's first two layers may be this much fatter still
SLIP = 0.02         # mm: a pull has to draw a hook's barb in by this much at least, for toward_release() is only a sum
PUSH = 80.0         # N: what a row of hooks may ask for as a head is pushed on, once: both palms
ATMOSPHERE = 0.1013          # MPa


@functools.cache
def drawer_parts(cal):
    """Every part that is printed for a drawer, by its file's name (a caliber's own parts without the caliber)."""
    return {"tray": D.tray(cal, False), "tray-foam": D.tray(cal, True), "hole-deck": D.deck(cal), f"head-{cal.bay}": D.head(cal.bay),
            "bumper": D.bumpers()[0]}


@functools.cache
def grams(cal):
    """A full drawer, its parts taken as solid."""
    parts = D.tray(cal, False), D.deck(cal), D.head(cal.bay), D.card(cal, D.TEXTURES[0]), D.cassette(cal.bay), D.cassette_lid(cal.bay)
    return len(cal.holes) * cal.round_g + PETG * 1e-3 * sum(m.volume() for m in parts) + D.silica_g(cal.bay)


@functools.cache
def rounds(cal):
    """Stand-ins of the longest rounds, on the tray's floor."""
    return stand_in_rounds({"rim": cal.rim, "oal": cal.oal}, cal.holes, cal.floor)


def pinched(m):
    """The stop's fingers, or the bumpers in them, their free ends pinched together: each turned D.PINCH about its hinge's middle.
    What is behind the hinge's middle is left out."""
    x, y = D.HINGE_AT
    right, left = (m ^ block(-50, 0, 150, y, -1, 100)).split_by_plane((1, 0, 0), F.XC)
    return add([half.translate((-a, -y, 0)).rotate((0, 0, turn)).translate((a, y, 0))
                for half, a, turn in ((left, x, D.PINCH), (right, 2 * F.XC - x, -D.PINCH))])


def drawer_whole(cal):
    """Every part is one watertight solid, and the strip a closed ring."""
    ring = D.strip(cal.bay, False)
    need(len(ring.decompose()) == 1 and ring.genus() == 1, strip_pieces=len(ring.decompose()), holes_through=ring.genus())
    return solids(drawer_parts(cal))


def apart(cal):
    """Shut, half open and open, no two parts of either kind of drawer overlap, nor a part and the frame (but for the strip, which
    seals() measures). And the rooms for the card and the silica cassette are empty, the cassette's all the way up."""
    bay, p, worst = cal.bay, drawer_parts(cal), {}
    both = {"head": D.head(bay), "bumpers": add(D.bumpers()), "free strip": D.strip(bay, False), "strip": D.strip(bay, True)}
    kinds = {"deck": {"tray": p["tray"], "deck": p["hole-deck"], "rounds": rounds(cal)},
             "foam": {"tray": p["tray-foam"], "pad": D.pad(cal)["solid"]}}
    seat, room = D.CARD_SEAT[bay], D.SILICA_ROOM[bay]
    rooms = {"card's seat": block(*seat), "cassette's room": block(*room[:5], room.z1 + 50)}
    for kind, own in kinds.items():
        parts = own | both | rooms
        pairs = [(m, n) for i, m in enumerate(parts) for n in list(parts)[i + 1:] if (m, n) != ("free strip", "strip")]
        overlap = {f"{m}, {n}": ov(parts[m], parts[n]) for m, n in pairs}
        for by in (0.0, F.OPEN / 2, F.OPEN):
            overlap |= {f"frame, {n} at {by:g}": ov(F.frame(bay), in_bays(pulled(m, by), bay)) for n, m in (own | both).items() if "strip" not in n}
        worst[kind] = max(overlap.values())
        need(worst[kind] <= 0.01, drawer=kind, overlap_mm3={k: v for k, v in overlap.items() if v > 0.01})
    return {"most_mm3": worst}


def drawer_slides(cal):
    """Both kinds of drawer, full, pulled from shut to OPEN, on the bay's floor and lifted to its roof, then with the fingers
    pinched until they are out of the frame: nothing touches it but the click's ridges, which click() measures. The pinched
    fingers touch nothing in the drawer."""
    bay, frame, ridges = cal.bay, F.frame(cal.bay), F.ridges(cal.bay)
    fingers, bumpers = D.fingers(cal), add(D.bumpers())
    trays, deck, full, turned_in = D.tray(cal, False) + D.tray(cal, True), D.deck(cal), rounds(cal), pinched(fingers + bumpers)
    body, rest = trays - fingers, add([deck, D.head(bay), full])
    free, slim = in_bays(add([trays, rest, bumpers]), bay), in_bays(add([body, rest, turned_in]), bay)
    ways = [pulled(free, y).translate((0, 0, up)) for up in (0, D.ROOF_CLR - 0.01) for y in np.arange(0, F.OPEN, STEP)]
    opens = max(ov(frame, m) - ov(ridges, m) for m in ways)
    leaves = max(ov(frame, pulled(slim, y)) for y in np.arange(F.OPEN, DEPTH + STEP, STEP))
    hits = {n: ov(turned_in, m) for n, m in (("tray", body), ("deck", deck), ("pad", D.pad(cal)["solid"]), ("rounds", full))}
    return need(max(opens, leaves, *hits.values()) <= RUB, opens_mm3=round(opens, 3), leaves_pinched_mm3=leaves, pinched_hits_mm3=hits)


def hinge(turn, lever, fat=0.0):
    """What it takes to turn a stop's finger by so many degrees: (N on it, lever mm from its hinge's middle; the strain, %). fat: mm
    that each of the hinge's sides is off."""
    (thick, long, high), angle = D.HINGE, math.radians(turn)
    thick += 2 * fat
    return E_PLA * high * thick ** 3 / 12 * angle / long / lever, 100 * angle * thick / (2 * long)


@functools.cache
def click(cal):
    """Shut, the fingers' bumps lie free behind the ridges in the stop's grooves. To open, they climb them: how far the fingers
    bend for that, and what the pull is, both together. Nothing else of the drawer touches a ridge."""
    bay, ridges, fingers = cal.bay, F.ridges(cal.bay), D.fingers(cal)
    others = add([D.tray(cal, False) - fingers, D.deck(cal), D.head(bay)] + D.bumpers())
    left, way = fingers.split_by_plane((-1, 0, 0), -F.XC)[0], np.arange(0, 5, 0.05)

    def hits(m, ys):
        return max(ov(ridges, in_bays(pulled(m, y), bay)) for y in ys)
    shut, stray = hits(fingers, (-0.3, 0, 0.1)), hits(others, np.arange(0, F.OPEN, STEP))
    bends = last_free(1.0, 0.0, lambda d: hits(left.translate((d, 0, 0)), way) > TOUCH)
    lever = D.HINGE_AT[1] - F.BUMP_Y

    def pulls(fat):
        """N, and the strain; from a printer whose outlines are fat mm off the bumps and the ridges both stand out that much more."""
        aside, strain = hinge(math.degrees((bends + 2 * fat) / lever), lever, fat)
        return 2 * aside * (1 + MU) / (1 - MU), strain      # both of them, up flanks of 45 degrees
    pull, strain = pulls(0)
    return need(max(shut, stray) < TOUCH and 2 <= pull <= 6, shut_mm3=shut, others_mm3=stray, bends_mm=bends, pull_n=round(pull, 1),
                strain_pct=round(strain, 2), pull_n_if_printed_off={f"{fat:+.2f}": round(pulls(fat)[0], 1) for fat in (-FAT, FAT)})


def strip_drag(bay, mpa):
    """N: how hard a seal strip that presses so hard drags on the bay's wall, all round the mouth."""
    w, h, _ = M.BAYS[bay]
    return mpa * STRIP_MU * D.STRIP[0] * 2 * (w + h)


def hardest_pull(cal):
    """N: what opens a shut drawer with the firmest strip: its drag, and over the same first millimetres the bumps climb the
    click's ridges. The suction of a tight bay is left out: suction()."""
    return strip_drag(cal.bay, STRIP_MPA[1]) + click(cal)["pull_n"]


def suction(cal):
    """N: what the bay's thinned air would add to that if the strip let none in, just before it leaves the bay's wall. A real one
    lets some in, more so if it is pulled slowly: this is the most it can be."""
    (w, h, _), way, room = M.BAYS[cal.bay], D.STRIP_Y + D.STRIP[0] - F.LEAD, block(*D.SILICA_ROOM[cal.bay]).volume()
    empty = w * h * (DEPTH - M.BACK - D.HEAD_T) - room / 2 - rounds(cal).volume()                  # a full cassette: half beads, half air
    air = empty - max(D.tray(cal, False).volume() + D.deck(cal).volume(), D.tray(cal, True).volume() + D.pad(cal)["solid"].volume())
    return ATMOSPHERE * w * h * (1 - air / (air + w * h * way))


def on_hinge(force, out, z):
    """MPa in the hinge of a stop's finger, when it is pressed along itself so far outside the bay's side and so high up."""
    thick, _, tall = D.HINGE
    aside, above = D.HINGE_AT[0] + M.CLR + out, abs(z - tall / 2)
    return force / (thick * tall) + force * aside / (tall * thick ** 2 / 6) + force * above / (thick * tall ** 2 / 6)


def knock(cal, way):
    """The heaviest full drawer of the bay meets its stop at SPEED. Its bumpers give way mm before the bumps are on: in the
    firmer TPU they take all of it, and the fingers' hinges, half of it each, stand that OVER times over. In the softer one the
    bumps get the rest, hard."""
    face = ov(F.frame(cal.bay), pulled(add(D.bumpers()), F.OPEN + 0.5)) / 0.5         # mm2, both
    heaviest = max(grams(c) for c in map(M.caliber, M.CALIBERS) if c.bay == cal.bay)
    energy, out = heaviest * SPEED ** 2 / 2, {}                                       # g (m/s)2 is N mm
    for tpu, mpa in TPU.items():
        stiff = mpa * face / D.BUMPER_L
        gives = min(way, math.sqrt(2 * energy / stiff))
        out[tpu] = {"take_nmm": round(stiff * gives ** 2 / 2, 1), "give_mm": round(gives, 2), "peak_n": round(stiff * gives)}
    mpa = on_hinge(out["95A"]["peak_n"] / 2, D.BUMPER_OUT / 2, sum(F.BUMPER_Z) / 2)
    return need(out["95A"]["give_mm"] < way and mpa * OVER <= ALONG, drawer_g=round(heaviest), energy_nmm=round(energy, 1), **out,
                hinge_mpa=round(mpa, 1), hinge_times_over=round(ALONG / mpa, 1))


def turns(cal, fat):
    """A finger of the stop, from a printer whose outlines are fat mm off, its first two layers SPREAD more: (how many degrees it
    can turn before it touches the tray, the deck or the pad, how many it has to until its bumps and its bumper are clear of the
    bay's side). In slices from above, as the tray and the deck print; the left one, for the right one is the same."""
    (x, y), tray, foam = D.HINGE_AT, D.tray(cal, False), D.tray(cal, True)
    fingers, front = D.fingers(cal), rect(-50, 0, F.XC, D.ROOT - D.HINGE[1])                       # up to its hinge
    body, moves = (tray + foam) - fingers + D.deck(cal) + D.pad(cal)["solid"], fingers + add(D.bumpers())
    can, has = 9.0, 0.0
    for z in [LAYER / 2, 1.5 * LAYER, *np.arange(0.5, moves.bounding_box()[5], 1.0)]:
        off = fat + SPREAD * (z < 2 * LAYER)
        still, turned_ = body.slice(z).offset(off, JoinType.Miter), (moves.slice(z) ^ front).offset(off, JoinType.Miter)

        def turn(a):
            return turned_.translate((-x, -y)).rotate(a).translate((x, y))
        can = min(can, last_free(0.0, 9.0, lambda a: (turn(a) ^ still).area() > TOUCH))
        has = max(has, last_free(9.0, 0.0, lambda a: turn(a).bounds()[0] < fat - M.CLR))
    return can, has


def lets_go(cal):
    """Pinched, the fingers can turn as far as they have to, also from a printer FAT off: otherwise nothing gets an open drawer out."""
    out = {f"{fat:+.2f}": dict(zip(("can_turn", "has_to"), turns(cal, fat))) for fat in (-FAT, 0.0, FAT)}
    return need(all(v["can_turn"] >= v["has_to"] for v in out.values()) and D.PINCH <= out["+0.00"]["can_turn"], degrees=out)


def stops(cal):
    """Pulled out, both kinds of tray stop on the front ends of the stop's grooves: the bumpers first, at OPEN, then the bumps on
    both fingers, with enough of the tray still in the bay. To let it out the fingers are pinched, in front of the frame."""
    frame, trays = F.frame(cal.bay), {"deck": D.tray(cal, False), "foam": D.tray(cal, True)}

    def meets(m):
        return last_free(F.OPEN - 3, F.OPEN + 3, lambda y: ov(frame, pulled(m, y)) > TOUCH)
    soft, stop = meets(add(D.bumpers())), {}
    for kind, tray in trays.items():
        hard = meets(tray)
        met = [p.volume() for p in (frame ^ pulled(tray, F.OPEN + 2)).decompose()]
        faces = [round(v / (F.OPEN + 2 - hard), 1) for v in met if v > TOUCH]
        still_in = (tray - D.fingers(cal)).bounding_box()[4] - hard
        stop[kind] = need(len(faces) == 2 and min(faces) >= 5 and 1.2 <= hard - soft <= 1.6 and still_in >= 35 and abs(soft - F.OPEN) < 0.02,
                          bumpers_at_mm=soft, bumps_at_mm=hard, faces_mm2=faces, still_in_mm=round(still_in, 1))
    force, strain = hinge(D.PINCH, D.HINGE_AT[1] - D.FINGER_Y - 5)              # a fingertip, 5 mm from the free end
    in_front = F.OPEN - D.FINGER_Y
    return stop | {"knock": knock(cal, hard - soft)} | need(strain <= PINCH and in_front >= 8, fingers_in_front_mm=round(in_front, 1),
                                                            pinch_n=round(force, 1), pinch_strain_pct=round(strain, 2))


def seals(cal):
    """Shut, the strip lies squeezed between the floor of the head's channel and the bay's wall, SPONGE deep: measured every 0.5 mm
    round the mouth, at both edges of the strip and in its middle, in every bay. So head and strip shut the bay: its air
    reaches the outside nowhere, and M.SKIN at least is between them."""
    bay, size_, frame, head = cal.bay, M.BAYS[cal.bay], F.frame(cal.bay), D.head(cal.bay)
    free, tight, squeezed, gaps = D.strip(bay, False), D.strip(bay, True), [], 0.0
    y0, y1 = free.bounding_box()[1] + 0.05, free.bounding_box()[4] - 0.05
    for (_, _, z), y in ((p, y) for p in M.places(bay) for y in (y0, (y0 + y1) / 2, y1)):
        core = poly(max(across(head, y).to_polygons(), key=lambda p: np.ptp(p[:, 0])))
        room = rect(-M.CLR - 2, -1.8, size_.w - M.CLR + 2, size_.h + 1.8) - across(frame.translate((0, 0, -z)), y) - core
        gaps = max(gaps, (room - across(tight, y)).area())
        a, c, b, d = core.bounds()
        u, v = (a + b) / 2, (c + d) / 2
        probes = [rect(k, zs[0], k + 0.01, zs[1]) for k in np.arange(a + 0.01, b, 0.5) for zs in ((c - 3, v), (v, d + 3))]
        probes += [rect(xs[0], k, xs[1], k + 0.01) for k in np.arange(c + 0.01, d, 0.5) for xs in ((a - 3, u), (u, b + 3))]
        squeezed += [D.STRIP[1] - (room ^ probe).area() / 0.01 for probe in probes]
    out = need(SPONGE[0] <= min(squeezed) and max(squeezed) <= SPONGE[1] and gaps < 0.01, places=len(squeezed),
                squeezed_mm=[round(min(squeezed), 2), round(max(squeezed), 2)], gaps_mm2=round(gaps, 3))
    outer, *inside = sorted((block(X0 - 2, -20, X1 + 2, DEPTH + 2, Z0 - 2, Z1 + 4) - frame - in_bays(head + tight, bay)).decompose(),
                               key=lambda m: -m.volume())
    need(len(inside) == size_.drawers, closed_rooms_cm3=[round(m.volume() / 1000, 1) for m in inside])
    thinnest = min(outer.min_gap(m, 6.0) for m in inside)
    return out | need(thinnest >= M.SKIN - 1e-4, thinnest_mm=round(thinnest, 2)) | {"suction_if_none_leaked_n": round(suction(cal))}


def arm(n=200):
    """The hooks' arms, in n slices from the barb to the root: how far from the barb, and how high. Their undersides slope 45 degrees."""
    s = (np.arange(n) + 0.5) * D.HOOK_L / n
    return s, D.HOOK_H + s


def bent(hook, by):
    """One of the tray's hooks with its barb pushed in by so much, as its arm bends that is held at its root."""
    (s, high), way = arm(), 1 if hook.bounding_box()[0] < F.XC else -1
    lean = np.r_[0, np.cumsum((s / high)[::-1])]                 # from the root out: how steeply it stands, and how far aside
    aside = np.r_[0, np.cumsum((lean[1:] + lean[:-1]) / 2)]
    at, lean, aside = np.linspace(0, D.HOOK_L, len(lean)), by * lean[-1] / aside[-1] * len(s) / D.HOOK_L, by * aside / aside[-1]

    def move(points):
        u = np.clip(D.HOOK_ROOT - points[:, 1], 0, None)
        off = np.interp(u, at, aside) + lean * np.clip(u - D.HOOK_L, 0, None)
        return points + np.c_[way * off, 0 * u, 0 * u]
    return hook.refine_to_length(1.0).warp_batch(move)


def hook_spring(bay, by):
    """What it takes to push a hook's barb aside by so much: (N on it, the strain at its arm's root in %)."""
    (s, high), t = arm(), D.HOOK_T[bay]
    force = by * E_PLA / ((s ** 2 / (high * t ** 3 / 12)).sum() * D.HOOK_L / len(s))
    return float(force), float(100 * force * D.HOOK_L / ((D.HOOK_H + D.HOOK_L) * t ** 2 / 6) / E_PLA)


def hook_pull(cal, hardest):
    """A pull on the hood turns the head about its lower edge, so the highest row of hooks carries it all, and more than the pull
    where the hood is higher: (how high that row is, in its middle, N on it, where its hooks are)."""
    high = max(z for _, z in D.HOOKS[cal.bay]) + D.HOOK_H / 2
    row = [x for x, z in D.HOOKS[cal.bay] if z + D.HOOK_H / 2 == high]
    return high, hardest * max(1.0, (D.LIP[cal.bay] + 2 - D.GAP) / (high - D.GAP)), row


def hook_aside(bay):
    """From an arm's middle to the middle of where its barb is held."""
    return D.HOOK_T[bay] / 2 + D.HOOK_CLR + (D.BARB - D.HOOK_CLR) / 2


def toward_release(bay, pull, lean):
    """How far such a pull on a hook moves its barb toward letting go, mm (v11's sum, without friction): it pulls beside the arm's
    middle, which bends the arm in, and the barb's back leans (mm a mm), which pushes it out. Below 0 it only goes in deeper."""
    k = math.sqrt(pull / (E_PLA * D.HOOK_H * D.HOOK_T[bay] ** 3 / 12))
    return hook_aside(bay) * (1 - 1 / math.cosh(k * D.HOOK_L)) - lean * (D.HOOK_L - math.tanh(k * D.HOOK_L) / k)


def head_goes_on(cal):
    """Pushed onto the tray from the front, the head bends the four hooks aside, with room in their slots to bend as far as their
    barbs are high, and they catch behind the edges of its pockets, each. Those faces lean, enough for the drawer's hardest pull
    to draw the barbs in, and three times that too."""
    head, hooks, tray = D.head(cal.bay), D.hooks(cal.bay), D.tray(cal, False)
    body, ways = tray - add(hooks), [1 if h.bounding_box()[0] < F.XC else -1 for h in hooks]
    most = max(last_free(D.BARB + 0.3, 0.0, lambda d: ov(pulled(head, y), add([bent(h, d) for h in hooks])) > TOUCH) for y in np.arange(0, 9, 0.5))
    in_slots = block(-50, 0, 150, D.HOOK_ROOT, -1, 100)
    rubs = max(ov(add([bent(h, D.BARB) for h in hooks]) ^ in_slots, body), sweep(body, pulled(head, 12), (0, 1, 0), 12, 0.5), ov(head, add(hooks)))
    force, strain = hook_spring(cal.bay, most)[0] * (1 + MU) / (1 - MU), hook_spring(cal.bay, D.BARB)[1]          # up slopes of 45 degrees
    rows = [sum(z == row for _, z in D.HOOKS[cal.bay]) for row in sorted({z for _, z in D.HOOKS[cal.bay]})]
    play = last_free(0.0, 1.0, lambda y: ov(pulled(head, y), add(hooks)) > TOUCH), last_free(0.0, 1.0, lambda y: ov(pulled(head, -y), tray) > TOUCH)
    catch = [round(ov(pulled(head, play[0] + 0.1), h) / 0.1, 1) for h in hooks]
    leans = []
    for h, way in zip(hooks, ways):                         # the barb's back: it looks at the tray, and away from its own tip
        mesh = to_mesh(h)
        n = mesh.face_normals[(mesh.face_normals[:, 1] > 0.8) & (mesh.triangles_center[:, 1] < D.HOOK_ROOT - 5)]
        leans.append(round(float((way * n[:, 0] / n[:, 1]).min()), 3) + 0.0 if len(n) else 0.0)
    _, pull, row = hook_pull(cal, hardest_pull(cal))
    slips = [round(toward_release(cal.bay, times * pull / len(row), min(leans)), 3) for times in (1, OVER)]
    return need(len(hooks) == 4 and most <= D.BARB and rubs <= RUB and strain <= SNAP and min(catch) >= 0.6 and max(slips) <= -SLIP
                and sum(play) <= 0.5 and max(rows) * force <= PUSH, bends_mm=most, strain_at_most_pct=round(strain, 2), rubs_mm3=rubs,
                push_n={"a row": round(max(rows) * force), "all at once": round(4 * force)}, play_mm=play, catch_mm2=catch,
                leans=leans, toward_release_mm=dict(zip(("at the pull", "at three times"), slips)))


def room(cal):
    """Over the longest round, with the drawer on the bay's floor, up to the bay's roof."""
    (x0, y0, _, x1, y1, top), h, over = rounds(cal).bounding_box(), M.BAYS[cal.bay].h, []
    for _, _, z in M.places(cal.bay):
        over.append((F.frame(cal.bay) ^ block(x0, y0, x1, y1, z + h / 2, z + h + 1)).bounding_box()[2] - z - top)
    return need(min(over) >= M.ROOM, over_the_round_mm=[round(v, 2) for v in over])


def holes(cal):
    """The hole deck: as many holes as rounds, with M.WALL_MIN between them, each over an opening in the tray's floor; held under
    the tray's bumps, carried by its posts; and it guides a round 1 mm less deep than the cartridge inserts, as v11's."""
    deck, tray, n = D.deck(cal), D.tray(cal, False), 100 if cal.id == "22-lr" else 50
    x0, y0, z0, x1, y1, z1 = deck.bounding_box()
    plate = rect(x0, y0, x1, y1)

    def through(m, z):
        """What goes through at z, but for slits at the edges."""
        return [c for c in (plate - m.slice(z)).decompose() if cal.opening ** 2 / 2 < c.area() < cal.af * cal.ac]

    def meet(cut, wall):
        grown = [c.offset(wall / 2, JoinType.Miter) for c in cut]
        return sum(c.area() for c in grown) - union(grown).area() > 0.001
    cut, floor = through(deck, (z0 + z1) / 2), through(tray, cal.floor / 2)
    wall, guided = last_free(0.0, 9.0, lambda w: meet(cut, w)), round(z1 - cal.floor, 2)
    on_posts = (deck.translate((0, 0, -0.1)) ^ tray ^ ext(plate.offset(-2, JoinType.Miter), 0, 100)).decompose()
    held, stands = ov(deck.translate((0, 0, 0.8)), tray), ov(rounds(cal).translate((0, 0, -0.1)), tray)
    return need(len(cut) == len(floor) == len(cal.holes) == n and wall >= M.WALL_MIN - 0.01 and len(on_posts) >= 10 and min(held, stands) >= HELD
                and abs(guided - (cal.depth - 1)) < 0.01, holes=len(cut), openings=len(floor), least_wall_mm=wall, posts=len(on_posts),
                guided_mm=guided, raised_0_8_mm3=held, rounds_lowered_0_1_mm3=stands)


def droops(cal):
    """Open and full, the drawer tips forward until the back of its tray meets the roof (rigid, about the edge of the bay's
    floor): how far its front drops, and how far it bends down besides. Nothing else touches anything then, not even the
    drawer below, shut."""
    bay, tray, head, fingers = cal.bay, D.tray(cal, False), D.head(cal.bay), D.fingers(cal)
    frame, pivot, others = F.frame(bay), F.LEAD, add([fingers, D.deck(cal), head, rounds(cal)] + D.bumpers())
    below = head.translate((0, 0, -M.DRAWER_STEP)) if M.BAYS[bay].drawers > 1 else Manifold()

    def tipped(m, degrees):                                      # and pushed back a little, off the stop
        return pulled(m, F.OPEN - PLAY).translate((0, -pivot, 0)).rotate((degrees, 0, 0)).translate((0, pivot, 0))
    degrees = last_free(0.0, 3.0, lambda a: ov(frame, tipped(tray - fingers, a)) > RUB)
    met = (frame ^ tipped(tray, degrees + 0.05)).bounding_box()
    others_mm3 = ov(frame + below, tipped(others, degrees))
    front = F.OPEN + pivot - head.bounding_box()[1]
    return need(met[1] > tray.bounding_box()[4] - F.OPEN - 10 and met[2] > M.BAYS[bay].h - 1 and others_mm3 <= RUB and degrees < 1,
                degrees=degrees, front_drops_mm=round(front * math.sin(math.radians(degrees)), 1), others_mm3=others_mm3)


def strong(cal):
    """The hood's lip, the hooks with the tray's front they root in, and the stop's fingers take hardest_pull() each, OVER times
    over, and the open tray its full load. The deck carries a hand. Estimates, on the weakest printed sections: MPa, and how
    many times over the plastic stands it."""
    bay, head, tray, silica = cal.bay, D.head(cal.bay), D.tray(cal, False), D.SILICA_ROOM[cal.bay]
    hardest = hardest_pull(cal)
    out = {"pull_n": round(hardest, 1)}

    def stands(name, mpa, limit, over=OVER):
        out[name] = bears(name, mpa, limit, over)
    # the hood: pulled at its lip's edge it bends over the card, layer from layer
    lip, hood = D.LIP[bay], []
    for y in np.arange(1 - D.HOOD, D.HOOK_Y, 0.25):
        area, i, e, middle = section(across(head, y) ^ rect(-50, lip, 150, 100), HEAD, HEAD.wall, HEAD.wall)
        hood.append(hardest / area + hardest * abs(middle - lip) * e / i)
    stands("hood", max(hood), ACROSS)
    # the hooks, where their arms are lowest: at the barb
    (high, pull, row), thick = hook_pull(cal, hardest), D.HOOK_T[bay]
    each, catch = pull / len(row), D.BARB - D.HOOK_CLR
    stands("hook", each / (thick * D.HOOK_H) + each * hook_aside(bay) / (D.HOOK_H * thick ** 2 / 6), ALONG)
    stands("barb, sheared", each / (D.HOOK_H * (D.BARB_FLAT + D.BARB)), PLA_SHEAR)
    stands("barb, pressed", each / (D.HOOK_H * catch), PLA_BEARING)
    # the tray's front, with its sides as far as the cassette reaches: standing up from the floor, layer from layer; and as a
    # beam from side to side
    front, beam, (a, b) = tray ^ block(-1, 0, 90, silica.y1, 0, 100), [], (1.8, 2 * F.XC - 1.8)
    up = [(section(front.slice(z), TRAY, TRAY.wall, TRAY.wall), z) for z in np.arange(cal.floor + 0.1, high - D.HOOK_H / 2, 1.0)]
    stands("front, across its layers", max(pull * (high - z) * e / i for (_, i, e, _), z in up), ACROSS)
    plate = (front ^ block(-1, 0, 90, silica.y0, cal.floor, 100)).transform([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])      # (z, y, -x)
    for x in np.arange(6, F.XC, 1.0):
        _, i, e, _ = section(plate.slice(-x), TRAY, TRAY.face, TRAY.wall)
        beam.append((sum(each * (b - h) / (b - a) for h in row) * (x - a) - sum(each * (x - h) for h in row if h < x)) * e / i)
    stands("front, along its layers", max(beam), ALONG)
    # the stop, half on each finger: its bump sheared off and pressed, its hinge pressed and bent
    each, bump = hardest / 2, F.BUMP_Z[1] - F.BUMP_Z[0]
    foot = max(c.area() for c in D.fingers(cal).transform([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]).slice(0.05).decompose())
    stands("stop's bump, sheared", each / foot, PLA_SHEAR)
    stands("stop's bump, pressed", each / (bump * F.BUMP_OUT), PLA_BEARING)
    stands("stop's hinge", on_hinge(each, F.BUMP_OUT / 2, sum(F.BUMP_Z) / 2), ALONG)
    # open: the weight in front of the frame, on the weakest section anywhere
    body, long = tray - D.fingers(cal), tray.bounding_box()[4]
    moment = grams(cal) * 9.81e-3 * F.OPEN / long * F.OPEN / 2
    sections = [section(across(body, y), TRAY, TRAY.wall, TRAY.face) for y in np.arange(silica.y1 + 2, D.HINGE_AT[1] + 5, 1.0)]
    _, i, e, _ = min(sections, key=lambda q: q[1] / q[2])
    stands("open tray", moment * e / i, ALONG)
    sag = moment * F.OPEN ** 2 / (4 * E_PLA * i)
    # the deck: its webs under a fingertip, 12 mm across, between two posts
    webs, span = max(2, round(12 / cal.px) + 1) * (cal.px - cal.af), 1.3 * D.POST_SPACING
    stands("deck", DECK_PUSH * span / 8 / (webs * cal.deck_t ** 2 / 6), DECK_MPA, 1.0)
    return out | need(sag <= SAG, open_tray_sags_mm=round(float(sag), 2))


def walls(cal):
    """No wall of a drawer's part is too thin, and no gap in one too narrow."""
    return thick(drawer_parts(cal))


def deck_click(cal):
    """The deck-click test: a strip of the tray, from the wall in front of the deck to the wall behind it, with one of its bumps on
    each, and a strip of the deck: cut from the real parts, whole. Raised 0.8 mm the deck is held by both bumps, and pushed to one end
    still by that one."""
    tray, deck = D.deck_click(cal)
    left_out = round(tray.volume() - (tray ^ D.tray(cal, False)).volume() + deck.volume() - (deck ^ D.deck(cal)).volume(), 2) + 0.0
    held = min(ov(deck.translate((0, 0, 0.8)), end) for end in tray.split_by_plane((0, 1, 0), sum(D.WELL_Y) / 2))
    aside = min(ov(deck.translate((0, s * D.DECK_CLR, 0.8)), tray) for s in (-1, 1))
    parts = {"deck-click-tray": tray, "deck-click-deck": deck}
    return need(left_out < 0.01 and ov(tray, deck) < 0.01 and min(held, aside) >= 0.3, not_from_the_parts_mm3=left_out, raised_0_8_mm3=held,
                at_one_end_mm3=aside) | {
        "cm3": solids(parts), "prints": printable(parts)}


def drawer_prints(cal):
    """Each part as it prints, with its brim: the head on its back, the bumper on its side, the others flat."""
    return printable(drawer_parts(cal))


def drawer_checks(cal, tell=None) -> dict:
    """A caliber's drawer, with its hole deck and with foam: raises AssertionError with the check's name and its numbers."""
    checks = {"whole": drawer_whole, "apart": apart, "slides": drawer_slides, "click": click, "stops": stops, "lets_go": lets_go, "seals": seals,
              "skin": lambda c: skin((c.bay,)), "head_goes_on": head_goes_on, "room": room, "holes": holes,
              "droops": droops, "strong": strong, "walls": walls, "deck_click": deck_click, "prints": drawer_prints}
    return run({name: functools.partial(check, cal) for name, check in checks.items()}, tell)

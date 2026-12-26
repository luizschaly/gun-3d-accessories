"""What a whole wall has to stand: that no column tips over, by itself or as a drawer is pulled open, nor two side by side, and that
what carries them bears it. Run them with checks.py.

Everything but the toes is taken as rigid, and all of it at rest. Assumed: a round's typical weight (calibers.json), rubber feet
FOOT_T thick, the sponge strip's pressure and friction, and until build.py passes the slicer's grams the weights of the parts, from
their volumes. Left out, for they weigh little: a foam drawer's pad, the seal strip, the bumpers, the link and the covers."""
import functools
import itertools
import math

import numpy as np

import drawer as D
import frame as F
import module as M
from module import DEPTH, OUT
from geometry import JoinType, block, rect, to_mesh           # after module, which says where it is
from checks_drawer import STRIP_MPA, click, strip_drag, suction
from checks_fittings import side_view, silica_parts
from checks_frame import above, beside, link_bears
from checks_shared import ALONG, E_PLA, FRAME, HELD, MU, PLA_BEARING, PLA_SHEAR, PLAY, PULL, TOE, X0, X1, Z0, Z1, across, bears, need, run, section

G = 9.81e-3         # N a gram
COLUMN = 4          # frames over each other, at most
TIP = 1.3           # so many times the softest strip's drag a full column stands, at least
FOOT_T = 3.0        # mm: a stick-on rubber foot (a common size, assumed)
GROUND = Z0 - F.BASE_T - (FOOT_T - F.FOOT[1])
ROOF_N = 2000 * G   # N: 2 kg on a wall
PEG_Y = DEPTH - F.PEG_IN - F.PEG_L / 2     # the middle of a peg
PEG_ARM = PEG_Y - F.TIP_Y          # it holds a column down so far behind the line that it tips over
STANCE = OUT[0] / 2 - F.TOE_X      # a column's toes stand so far to either side of its middle
FEET_MU = 0.5, 0.8  # friction: rubber feet on a table, or whatever they stand on, a poor one and a good one (assumed)
SMALL = 70.0        # mm2: smaller places a slicer fills solid (PrusaSlicer's default)


# ---------------------------------------------------------------- weights
def estimate(name, m):
    """A part's weight as it prints, g: walls and faces solid, and what is small inside them; infill in the rest. Of 25
    parts sliced to compare, the frames came within 1 %, the others from 8 % under to 15 % over, and a card, 3 g, 24 % under."""
    how = M.prints_as(name)
    (top, bottom), empty = how.profile.faces, 1 - how.profile.infill / 100
    m, mm3 = F.printed(name, m), 0.0
    for z in np.arange(0.5, m.bounding_box()[5], 1.0):
        cs = m.slice(z)
        inner = cs.offset(-how.profile.wall, JoinType.Miter) ^ m.slice(z + top) ^ m.slice(z - bottom)
        mm3 += cs.area() - empty * sum(c.area() for c in inner.decompose() if c.area() > SMALL)
    return mm3 / 1000 * how.rho


def weights(grams=None):
    """{file: np.array([g, g times how far its middle is behind the frame's front])} of every part that a column is weighed with. The
    slicer's grams by the files' names, without their folder; without them estimates."""
    parts = {"frame-two": F.frame("small"), "frame-one": F.frame("tall"), "base": F.base(), "toe-left": F.toe("left"), "toe-right": F.toe("right")}
    for bay in M.BAYS:
        parts |= {f"head-{bay}": D.head(bay)} | silica_parts(bay)
    for cal in map(M.caliber, M.CALIBERS):
        parts |= {f"{cal.id}_tray": D.tray(cal, False), f"{cal.id}_tray-foam": D.tray(cal, True), f"{cal.id}_hole-deck": D.deck(cal),
                  f"{cal.id}_card": D.card(cal, D.TEXTURES[0])}
    out = {}
    for name, m in parts.items():
        g = float(grams[name] if grams else estimate(name.split("_")[-1], m))
        out[name] = np.array([g, g * to_mesh(m).center_mass[1]])
    return out


def opened(load, by=F.OPEN):
    """The same, pulled out by so much."""
    return np.array([load[0], load[1] - by * load[0]])


def behind(load, line):
    """How far behind a line across the front its middle is, mm."""
    return float(load[1] / load[0] - line)


def drawer(w, cid, foam, filled="full"):
    """A drawer with its silica and its rounds: all of them, none, or, "front", only those that stand in front of the line a column
    tips over once the drawer is open."""
    cal = M.caliber(cid)
    ys = {"full": [y for _, y in cal.holes], "empty": [], "front": [y for _, y in cal.holes if y - F.OPEN < F.TIP_Y]}[filled]
    names = [f"{cid}_tray-foam"] if foam else [f"{cid}_tray", f"{cid}_hole-deck"]
    silica = D.silica_g(cal.bay)
    return (sum(w[n] for n in names + [f"{cid}_card", f"head-{cal.bay}", *silica_parts(cal.bay)]) + np.array([silica, silica * sum(D.SILICA_Y) / 2])
            + cal.round_g * np.array([len(ys), sum(ys)]))


def drawers_of(bay):
    return [(cid, foam) for cid in M.CALIBERS if M.caliber(cid).bay == bay for foam in (False, True)]


def fillings():
    """Everything a frame can hold: (its bay, its drawers)."""
    return [(bay, ds) for bay, b in M.BAYS.items() for ds in itertools.combinations_with_replacement(drawers_of(bay), b.drawers)]


def frame_with(w, bay, loads):
    return w[{"small": "frame-two", "tall": "frame-one"}[bay]] + sum(loads)


def stand(w):
    """A base with its toes."""
    return w["base"] + w["toe-left"] + w["toe-right"]


def says(*ds):
    return " and ".join(f"{M.caliber(cid).label} {'foam' if foam else 'hole deck'}" for cid, foam in ds)


# ---------------------------------------------------------------- tipping
def toes_give(load):
    """How the toes give way under a column's front: (the play in their channels, how far a mm that its weight stands in front of the
    base's own front feet bends them, from those feet to the toes'), all mm."""
    (i, _), (out, tail, _), foot = toe_section(), F.TOE, min(y for _, y in F.FEET)
    arm = out - F.TOE_FOOT
    span = foot + arm
    return F.TOE_CLR[1] * (arm + tail) / tail, load[0] * G / 2 / span * arm ** 2 * (arm + tail) / (3 * E_PLA * i), foot, span


def middle_z(n):
    """How high the middle of a column of n frames is over the ground."""
    return Z0 + n * OUT[2] / 2 - GROUND


def leaning(load, n):
    """A column of n frames with this load, open: (how far behind the line it tips over its middle is, how far its toes give way). It
    stands on the front feet under the base and leans over them, until the toes have used up their play and bent enough to take
    what is too much; leaning, it moves its weight forward and presses more."""
    loose, soft, foot, span = toes_give(load)
    over = foot - load[1] / load[0]
    sinks = float((loose + soft * over) / (1 - soft * middle_z(n) / span)) if over > 0 else 0.0
    return behind(load, F.TIP_Y) - middle_z(n) * sinks / span, sinks


def moment(load, n):
    """What keeps a column of n frames from tipping, N mm: it leans by then, for all of its weight is on its toes."""
    loose, soft, _, span = toes_give(load)
    return (behind(load, F.TIP_Y) - middle_z(n) * (loose + soft * span) / span) * load[0] * G


def stands(w):
    """With every drawer open at once the weight of a column of one to COLUMN full frames, each with any drawers, stays behind the
    line it tips over, also as it leans on its toes. A frame by itself, without a base, stands with one small drawer open and the
    other full. What only the front rows of every drawer do, which is worse, and a frame by itself otherwise, is only told.

    The worst column has the same drawers in every frame: a column's middle is an average of what each frame's would be with its
    share of the base, so no mix is worse than the worst of those."""
    def worst(filled):
        def column(n, bay, ds):
            return stand(w) + n * frame_with(w, bay, [opened(drawer(w, *d, filled)) for d in ds])
        return min(((*leaning(column(n, *f), n), behind(column(n, *f), F.TIP_Y), n, f[1]) for n in range(1, COLUMN + 1) for f in fillings()),
                   key=lambda v: v[0])
    out = {}
    for name, filled in (("full", "full"), ("only the front rows full", "front")):
        left, sinks, mm, n, ds = worst(filled)
        out[name] = need(left > 0 or filled == "front", behind_mm=round(mm, 1), leaning_mm=round(left, 1),
                         toes_sink_mm=round(sinks, 1), frames=n, each_with=says(*ds))

    def alone(bay, open_, shut=()):
        return behind(frame_with(w, bay, [opened(d) for d in open_] + list(shut)), 0.0)
    small, tall = drawers_of("small"), drawers_of("tall")
    for name, filled in (("alone, one open, the other full", "full"), ("alone, one open, the other empty", "empty")):
        mm, a, b = min(((alone("small", [drawer(w, *a)], [drawer(w, *b, filled)]), a, b) for a in small for b in small), key=lambda v: v[0])
        need(mm > 0 or filled == "empty", behind_mm=round(mm, 1), open=says(a), other=says(b))
        out[name] = {"behind_mm": round(mm, 1), "open": says(a), "other": says(b)}
    for name, bay, ds in (("alone, both open", "small", small), ("alone, a tall one open", "tall", tall)):
        mms = [alone(bay, [drawer(w, *d)] * M.BAYS[bay].drawers) for d in ds]
        out[name] = {"behind_mm": [round(min(mms), 1), round(max(mms), 1)]}
    return out


def hood_z(bay):
    """How high a hand pulls at the top drawer of the lowest frame."""
    return M.places(bay)[-1][2] + D.LIP[bay] + 2


def opens_at(w, cid, foam, filled="full"):
    """N: what a hand has to pull a shut drawer open with, (the softest strip, the firmest): the strip's drag, over the same first
    millimetres the bumps climb the click's ridges, and the drawer's weight slides."""
    cal = M.caliber(cid)
    return [float(strip_drag(cal.bay, mpa) + click(cal)["pull_n"] + MU * G * drawer(w, cid, foam, filled)[0]) for mpa in STRIP_MPA]


def least(loads):
    """What does least against tipping, but for the leaning."""
    return min(loads, key=lambda load: behind(load, F.TIP_Y) * load[0])


def lightest(w, filled="full"):
    """The frame that does least against tipping, of all that can be in a column."""
    return least([frame_with(w, bay, [drawer(w, *d, filled) for d in ds]) for bay, ds in fillings()])


def hand(bay, n):
    """How high over the ground a hand pulls at the top drawer of a column of n frames."""
    return hood_z(bay) - GROUND + (n - 1) * OUT[2]


def held_by(ours, theirs, others, n):
    """N: the most that a row of so many others beside it can hold a column down with. A side peg passes a force along the seam, at
    the back, and nothing else that helps: so each column still stands on its own toes. The next one is lifted by that force, as far
    as its weight and the one after it allow: from seam to seam the force falls by what one column holds. And as all of it hangs on
    the columns' edges, the row leans sideways, at most until the toes on one side of each carry everything.

    Left out: a row that leans sideways moves its own weight that way too, which helps to tip it; and the pegs, which are longer than
    they are wide, also resist that the next column stays level while this one tips, which helps to hold it. The two about cancel."""
    each, leans = moment(theirs, n) / PEG_ARM, STANCE * (ours[0] + others * theirs[0]) * G / OUT[0]
    return float(min(others * each, leans / others + each * (others - 1) / 2)) if others else 0.0


def row_tips(ours, theirs, others, bay, n):
    """N: the pull at a top drawer's hood that tips its column of n frames with this load, at the end of a row with so many others."""
    return float((moment(ours, n) + PEG_ARM * held_by(ours, theirs, others, n)) / hand(bay, n))


def column(w, cid, foam, n, filled="full", one_open=False):
    """The load of a column of n frames with this drawer in the top frame, shut, and in all the other places the lightest that can be
    there. one_open: one of those others is out, whichever makes it tip most easily."""
    def shut(bay, places):
        return places * least([drawer(w, *d, filled) for d in drawers_of(bay)])

    def out(bay):
        return [opened(drawer(w, *d, filled)) for d in drawers_of(bay)]
    bay, light = M.caliber(cid).bay, lightest(w, filled)
    more, top = M.BAYS[bay].drawers - 1, frame_with(w, bay, [drawer(w, cid, foam, filled)])
    if not one_open:
        return stand(w) + top + shut(bay, more) + (n - 1) * light
    loads = [top + o + (n - 1) * light for o in out(bay) if more]
    if n > 1:
        loads += [top + shut(bay, more) + (n - 2) * light + frame_with(w, b, [o, shut(b, size.drawers - 1)]) for b, size in M.BAYS.items() for o in out(b)]
    return stand(w) + least(loads) if loads else None


def tips_at(w, cid, foam, n, others=0, filled="full", one_open=False):
    """The same with this drawer in the top frame of such a column(), in a row of the lightest."""
    load = column(w, cid, foam, n, filled, one_open)
    return math.inf if load is None else row_tips(load, stand(w) + n * lightest(w, filled), others, M.caliber(cid).bay, n)


def pull(w):
    """For each caliber in the top drawer, all shut: the pull at its hood that tips the column, in the worst case: any number of
    frames up to COLUMN, the lightest things that can be in all the others, either kind of drawer. Full, that is TIP times the
    softest strip's drag at least. The rest is only told: what else a hand has to pull against, the same column empty, and a full one
    with one other drawer open."""
    out = {}
    for cid in M.CALIBERS:
        cal = M.caliber(cid)
        (n, frames, foam), (empty, _, _) = (
            min((tips_at(w, cid, foam, k, filled=filled), k, foam) for k in range(1, COLUMN + 1) for foam in (False, True))
            for filled in ("full", "empty"))
        another = min(tips_at(w, cid, foam, k, one_open=True) for k in range(1, COLUMN + 1) for foam in (False, True))
        soft, firm = (strip_drag(cal.bay, mpa) for mpa in STRIP_MPA)
        out[cid] = need(n >= TIP * soft, tips_at_n=round(n, 1), frames=frames, drawer=says((cid, foam)),
                        softest_strip_n=round(soft, 1), times=round(n / soft, 2), firmest_strip_n=round(firm, 1), click_n=click(cal)["pull_n"],
                        its_weight_sliding_n=round(float(MU * G * drawer(w, cid, foam)[0]), 1),
                        opens_at_n=[round(v, 1) for v in opens_at(w, cid, foam)], suction_if_none_leaked_n=round(suction(cal)),
                        empty_tips_at_n=round(empty, 1), empty_opens_at_n=[round(v, 1) for v in opens_at(w, cid, foam, "empty")],
                        another_open_tips_at_n=round(another, 1))
    return out


def together(w):
    """Full columns pegged and linked side by side, a hand at the top drawer of one at the end: two stand TIP times what that drawer
    really opens at with the softest strip, at least, so a wall does not tip before its drawers open. What three do is only told, what
    two empty ones do, a high one beside a single frame, and one column by its height, with the worst drawer, small or tall, in the
    top frame. times: with the softest strip, with the firmest. One column slides on its feet before it tips where that is the smaller number: so a low one does before its drawer opens.
    Left out: the half millimetre that a column rises before its side peg holds it costs a tenth of a newton."""
    def worst(cids, ns, others):
        def row(cid, foam, n):
            tips, opens = tips_at(w, cid, foam, n, others), opens_at(w, cid, foam)
            slides = {} if others else {"slides_at_n": [round(float(mu * G * column(w, cid, foam, n)[0]), 1) for mu in FEET_MU]}
            return tips / opens[0], {"tips_at_n": round(tips, 1), "opens_at_n": [round(v, 1) for v in opens],
                                     "times": [round(tips / v, 2) for v in opens], **slides, "frames": n, "drawer": says((cid, foam))}
        return min((row(cid, foam, n) for cid in cids for n in ns for foam in (False, True)), key=lambda r: r[0])
    out = {}
    for others, name in ((1, "two columns"), (2, "three columns")):
        rows = {cid: worst([cid], range(1, COLUMN + 1), others) for cid in M.CALIBERS}
        for cid, (times, row) in rows.items():
            need(times >= TIP or others > 1, columns=name, top_drawer=cid, **row)
        out[name] = {cid: row for cid, (_, row) in rows.items()}
    out["one column"] = {f"{bay}, {n} high": worst([cid for cid in M.CALIBERS if M.caliber(cid).bay == bay], [n], 0)[1]
                         for bay in M.BAYS for n in range(1, COLUMN + 1)}
    ways, light = [(cid, foam) for cid in M.CALIBERS for foam in (False, True)], stand(w) + lightest(w)

    def beside_one(cid, foam):
        """COLUMN frames beside a single one, which can hold them down with no more than its own weight."""
        ours, bay = column(w, cid, foam, COLUMN), M.caliber(cid).bay
        return float((moment(ours, COLUMN) + PEG_ARM * min(moment(light, 1) / PEG_ARM, STANCE * (ours[0] + light[0]) * G / OUT[0])) / hand(bay, COLUMN))
    empty = [min(tips_at(w, *d, n, 1, "empty") for n in range(1, COLUMN + 1)) for d in ways]
    least_times = min(ways, key=lambda d: beside_one(*d) / opens_at(w, *d)[0])
    out["two columns, empty"] = {"tips_at_n": [round(min(empty), 1), round(max(empty), 1)], "opens_at_n": [round(f(opens_at(w, *d, "empty")[0] for d in ways), 1) for f in (min, max)]}
    out[f"{COLUMN} frames beside one"] = {"tips_at_n": round(beside_one(*least_times), 1), "opens_at_n": round(opens_at(w, *least_times)[0], 1), "drawer": says(least_times)}
    return out


# ---------------------------------------------------------------- strength
def pulls(w):
    """Everything a frame can hold, full and empty: (its bay, its load, what opens its drawer with the softest strip, the firmest)."""
    return [(bay, frame_with(w, bay, [drawer(w, *d, filled) for d in ds]), *map(max, zip(*(opens_at(w, *d, filled) for d in ds))))
            for filled in ("full", "empty") for bay, ds in fillings()]


def lifted(frames, bay, m, pulled):
    """N: how hard the peg under the m topmost frames of a column is pulled, with a hand at the top one: they turn about their front
    edge, and nothing holds them but their weight."""
    return float((pulled * (hood_z(bay) - Z0 + (m - 1) * OUT[2]) - m * frames[1] * G) / PEG_Y)


def peg_loads(w):
    """N: what the peg between the base and a column of COLUMN frames has to hold, in the worst case, while the top drawer is pulled:
    (on its feet, where a column by itself can only be pulled until it tips; with the base screwed down, where nothing ends that)."""
    feet, screwed = 0.0, 0.0
    for bay, frames, _, hardest in pulls(w):
        tips = float(moment(stand(w) + COLUMN * frames, COLUMN) / hand(bay, COLUMN))
        on_feet, held = (lifted(frames, bay, COLUMN, pulled) for pulled in (min(tips, hardest), hardest))
        feet, screwed = max(feet, on_feet), max(screwed, held)
    return feet, screwed


def carries(w):
    """What carries the wall bears it OVER times over. Estimates, on the weakest printed sections: MPa, and how many times over."""
    out, frame, (inner, _, _) = {}, F.frame("small"), M.BAYS["small"]
    hardest = max(firm for _, _, _, firm in pulls(w))

    def stand_it(name, mpa, limit):
        out[name] = bears(name, mpa, limit)
    # the shelf under a full open drawer, the heaviest of all, though only small ones stand there: it pivots on the shelf's edge,
    # and its back pushes up on the roof. That edge is a strip a third as wide as it is long, freely supported at its ends
    load = opened(max((drawer(w, cid, False) for cid in M.CALIBERS), key=lambda d: d[0]))
    edge = load[0] * G * (1 + (F.LEAD - load[1] / load[0]) / (D.BACK_Y - F.OPEN - F.LEAD))
    lies = side_view(frame ^ block(X0, 0, X1, inner / 3, M.BAYS["small"].h - 1, M.DRAWER_STEP + 1)).slice(F.XC)
    _, i, e, _ = section(lies, FRAME, FRAME.wall, FRAME.wall)
    out["on the shelf's edge, N"] = round(float(edge), 1)
    stand_it("shelf", edge * inner / 8 * e / i, ALONG)
    # the roof under 2 kg, freely supported on the frame's sides
    roof = side_view(frame ^ block(X0, 0, X1, DEPTH - M.BACK, Z1 - M.T + 0.01, Z1))
    cuts = [section(roof.slice(x), FRAME, FRAME.wall, FRAME.wall) for x in np.arange(6, F.XC, 1.0)]
    stand_it("roof", max(ROOF_N * inner / 8 * e / i for _, i, e, _ in cuts), ALONG)
    # the bosses under the hardest pull, two of the four: pressed where they meet the sockets' flanks, and sheared off
    def meets(y):
        return min(p.volume() for p in (frame ^ above(F.frame("tall")).translate((0, y, 0))).decompose())
    out["pull, N"] = round(hardest, 1)
    stand_it("boss, pressed", hardest / 2 / ((meets(-0.6) - meets(-0.5)) / 0.1), PLA_BEARING)
    stand_it("boss, sheared", hardest / 2 / (math.pi * F.BOSS[0] ** 2), PLA_SHEAR)
    # the peg: its flanks pressed, and the wall behind the slot bent, freely supported on the frame's sides and only as long as the
    # slot; the closed back, which holds it too, is left out
    behind_it = side_view(frame ^ block(X0, DEPTH - F.SLOT_L, X1, DEPTH - M.BACK, Z1 - M.T + 0.01, Z1)).slice(F.XC)
    _, i, e, _ = section(behind_it, FRAME, FRAME.wall, FRAME.wall)
    on_feet, screwed = peg_loads(w)
    out["beside others"], own, lowest = side_joint(w)
    out["on a peg in the roof, N"] = {"on its feet": round(on_feet, 1), "beside others": round(own, 1), "screwed down": round(screwed, 1),
                                      "beside others, with only the lowest side peg": round(lowest, 1)}
    load = max(PULL, on_feet, own)
    stand_it("peg's flanks, pressed", load / 2 / (F.PEG_L * (F.PEG_FLANK[1] - F.PEG_FLANK[0])), PLA_BEARING)

    def bent(n):
        return n / 2 * (inner / 2 - reach()) * e / i
    stand_it("wall behind a slot", bent(load), ALONG)
    for name, n in (("screwed down", screwed), ("with only the lowest side peg", lowest)):
        out[f"wall behind a slot, {name}"] = {"mpa": round(float(bent(n)), 1), "times_over": round(float(ALONG / bent(n)), 1)}
    return out | {"toe": toe(w)}


def in_the_way(risen):
    """mm3 of plastic in the way once a column has risen so far beside another, wherever the peg between them lies: it can turn in its
    slots, and lets a column slip almost PLAY. As it is alike in both frames, it lies halfway then."""
    at = rect(X1 - 6, F.ZC - 20, X1 + 6, F.ZC + 20)
    frame, peg = F.frame("tall"), across(F.peg_at("right")[0], PEG_Y).translate((-X1, -F.ZC))
    goes, stays = (across(m, PEG_Y) ^ at for m in (frame.translate((0, 0, risen)), beside(frame)))
    turns = [peg.rotate(a).translate((X1, F.ZC + risen / 2)) for a in np.arange(-3, 3.01, 0.1)]
    return F.PEG_L * min((p ^ goes).area() + (p ^ stays).area() for p in turns)


def side_joint(w):
    """A column that the next ones hold down, so many of them that the top drawer opens with the firmest strip before anything tips.
    One peg is taken to bear all of what the pegs of a seam share: the force along the seam that keeps the column from tipping, and
    what pulls the two apart, as the column hangs on the seam and leans sideways, and as it turns if its own feet slide. Then the
    link bears the whole pull. A peg's two halves are alike, so what it passes along the seam acts in the seam itself: half a wall
    and half a slot off the middle of the wall behind the slot, which that bends.

    Also, for carries(), what the pegs in the column's own roofs hold meanwhile: with an equal share for each side peg, for the higher a
    frame is the more it rises; and, only told, if none but the lowest side peg were there."""
    seams, own, lowest = [], [], []
    for bay, frames, _, pulled in pulls(w):
        for n in range(1, COLUMN + 1):
            down = float((pulled * hand(bay, n) - moment(stand(w) + n * frames, n)) / PEG_ARM)
            if down > 0:
                seams.append((down, float(OUT[0] / 2 * (down / ((n - 0.5) * OUT[2]) + pulled / PEG_Y))))
                own += [lifted(frames, bay, m, pulled) - down * m / n for m in range(1, n + 1)]
                lowest += [lifted(frames, bay, m, pulled) for m in range(1, n)]
    behind_it = F.frame("tall").slice(F.ZC) ^ rect(X1 - M.T - 1, DEPTH - F.SLOT_L, X1, DEPTH - M.BACK)
    _, i, e, _ = section(behind_it.rotate(90), FRAME, FRAME.wall, FRAME.wall)

    def bent(down, apart):
        return (apart / 2 * (M.BAYS["tall"].h / 2 - reach()) + down * (F.SLOT_D + M.T) / 2) * e / i
    down, apart = worst = max(seams, key=lambda seam: bent(*seam))
    flank, (_, sheared, pressed) = down + apart / 2, link_bears(max(firm for _, _, _, firm in pulls(w)))
    # what presses on each of the two flanks that hold a column which has slipped that far: so much more is in the way with every mm
    slipped, further = in_the_way(PLAY), in_the_way(PLAY + 0.1)
    meets = (further - slipped) / 0.1 / 2
    out = need(slipped >= HELD, risen_mm=PLAY, in_the_way_mm3=round(slipped, 1), then_bears_on_mm2=round(meets, 1))
    out |= {"holds it down, N": round(down, 1), "pulls them apart, N": round(apart, 1)}
    for name, mpa, limit in (("wall behind a side slot", bent(*worst), ALONG),
                             ("side peg's flank, pressed", flank / meets, PLA_BEARING),
                             ("side slot's lip, sheared", flank / (F.PEG_L * sum(F.PEG_FLANK) / 2), PLA_SHEAR),
                             ("link, sheared", sheared, PLA_SHEAR), ("link, pressed", pressed, PLA_BEARING)):
        out[name] = bears(name, mpa, limit)
    return out, max(own), max(lowest)


def reach():
    """How far from its middle a peg's flanks bear, halfway along it."""
    return F.slot_w(PEG_Y) + sum(F.PEG_FLANK) / 2


@functools.cache
def toe_section():
    """A toe where it comes out of the base, solid, as it prints: (I, its edge from the middle)."""
    _, i, e, _ = section(across(F.toe("left"), 0.5), TOE, TOE.wall, TOE.face)
    return i, e


def inner_toe(ours, theirs, down):
    """N on the toe next to the seam of a column that another holds down so hard: it carries that too, and as the column hangs on the
    seam, more of all of it than the other toe. The pegs keep the two columns' faces together, so both lean sideways alike, but the
    other no further than until its own inner toe comes off."""
    leans = down * OUT[0] / STANCE
    return float(ours[0] * G + down + max(leans / 2, leans - (theirs[0] * G - down))) / 2


def over_tail(n):
    """The base over a toe's tail, with n on the toe's foot. The tail turns in its channel: up at the front, hardest at the very edge, and down at
    the back. The frame's floor lies on the base there and takes what goes straight up; but the channel's flanks slope 45 degrees, so
    as much again pushes them apart, which pulls and bends the thin ceiling between them. Left out: the frame's push moves
    outward, off the thin ceiling, as that bends. So this overstates the stress."""
    long, arm = F.TOE[1], -F.TIP_Y
    hardest = n / long * (4 + 6 * arm / long)                     # N a mm at the front edge: straight, and it holds n so far in front
    (_, _), (_, _), (_, low), (_, high) = F.CHANNEL
    thick = F.BASE_T - high
    lever = F.BASE_T - thick / 2 - (low + high) / 2
    return bears("base over a toe", hardest / 2 * (lever * 6 / thick ** 2 + 1 / thick), ALONG)


def toe(w):
    """A toe under the most that comes on it: a beam that comes out of the base, pressed at the front edge of its foot. By itself that is
    the heaviest column as it is about to tip, all of its weight on its two toes; beside a full one, a column pulled TIP times as hard as
    opens its drawer with the softest strip. What the firmest strip does to it there, or a pull that tips both, is only told."""
    bay, ds = max(fillings(), key=lambda f: frame_with(w, f[0], [drawer(w, *d) for d in f[1]])[0])
    each, (i, e) = (stand(w) + COLUMN * frame_with(w, bay, [drawer(w, *d) for d in ds]))[0] * G / 2, toe_section()

    def beside_another(hard):
        """The most on a toe of all the columns that need the other one."""
        most, light = 0.0, lightest(w)
        for b, frames, *opens in pulls(w):
            for n in range(1, COLUMN + 1):
                ours, theirs = stand(w) + n * frames, stand(w) + n * light
                pulled = min(hard(*opens), row_tips(ours, theirs, 1, b, n))
                down = float(pulled * hand(b, n) - moment(ours, n)) / PEG_ARM
                most = max(most, inner_toe(ours, theirs, down) if down > 0 else 0.0)
        return most
    beside_one, firmest = beside_another(lambda soft, _: TIP * soft), beside_another(lambda _, firm: firm)
    most = max(each, beside_one)
    return {"column": f"{COLUMN} frames with {says(*ds)}", "on each toe, N": round(float(each), 1), "beside another, N": round(beside_one, 1),
            "beside another, firmest strip": {"n": round(firmest, 1), "times_over": round(float(ALONG * i / e / (firmest * -F.TIP_Y)), 1)}
            } | bears("toe", most * -F.TIP_Y * e / i, ALONG) | {"the base over its tail": over_tail(most)}


def wall_checks(grams=None, tell=None) -> dict:
    """Raises AssertionError with the check's name and its numbers. grams: the slicer's, {file's name: g}; see weights()."""
    w = weights(grams)
    return run({f.__name__: functools.partial(f, w) for f in (stands, pull, together, carries)}, tell)

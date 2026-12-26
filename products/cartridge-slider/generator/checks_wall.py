"""What a whole wall has to stand: that no column tips over, by itself or as a drawer is pulled open, and that what carries it
bears it. Run them with checks.py.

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
from geometry import PETG, PLA, JoinType, block, to_mesh               # after module, which says where it is
from checks_drawer import STRIP_MPA, click, hardest_pull, strip_drag, suction
from checks_fittings import side_view, silica_parts
from checks_frame import above
from checks_shared import ALONG, E_PLA, FACES, MU, PLA_BEARING, PLA_SHEAR, PULL, WALLS, X0, X1, Z0, Z1, across, bears, need, run, section

G = 9.81e-3         # N a gram
COLUMN = 4          # frames over each other, at most
TIP = 1.3           # so many times the softest strip's drag a full column stands, at least
FOOT_T = 3.0        # mm: a stick-on rubber foot (a common size, assumed)
GROUND = Z0 - F.BASE_T - (FOOT_T - F.FOOT[1])
ROOF_N = 2000 * G   # N: 2 kg on a wall
PEG_Y = DEPTH - F.PEG_IN - F.PEG_L / 2     # the middle of a peg
FRAME_WALLS = 1.35  # mm: section()'s three walls of a frame
# how the parts print, for their weight: g/cm3, walls, layers on top and under, infill (v11's profiles). By how a file's name begins
PROFILES = {"frame": (PETG, 1.35, 0.8, 0.6, 0.10), "head": (PETG, 1.35, 1.0, 0.8, 0.15), "silica": (PETG, 1.35, 1.0, 0.8, 0.15),
            "toe": (PLA, 0.9, 0.8, 0.6, 1.00), "": (PLA, 0.9, 0.8, 0.6, 0.10)}
SMALL = 70.0        # mm2: smaller places a slicer fills solid (PrusaSlicer's default)


# ---------------------------------------------------------------- weights
def estimate(name, m):
    """A part's weight as it prints, g: walls and faces solid, and what is small inside them; infill in the rest. Of 25
    parts sliced to compare, the frames came within 1 %, the others from 8 % under to 15 % over, and a card, 3 g, 24 % under."""
    rho, wall, top, bottom, infill = next(p for start, p in PROFILES.items() if name.startswith(start))
    m, mm3 = F.printed(name, m), 0.0
    for z in np.arange(0.5, m.bounding_box()[5], 1.0):
        cs = m.slice(z)
        inner = cs.offset(-wall, JoinType.Miter) ^ m.slice(z + top) ^ m.slice(z - bottom)
        mm3 += cs.area() - (1 - infill) * sum(c.area() for c in inner.decompose() if c.area() > SMALL)
    return mm3 / 1000 * rho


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


def pull(w):
    """For each caliber in the top drawer, all shut: the pull at its hood that tips the column, in the worst case: any number of
    frames up to COLUMN, the lightest things that can be in all the others, either kind of drawer. Full, that is TIP times the
    softest strip's drag at least. The rest is only told: what else a hand has to pull against, and the same column empty."""
    def tips_at(bay, d, filled):
        """The least: (N, how many frames, whether it is a foam drawer)."""
        def by(load):                                            # what a load does against tipping, but for the leaning
            return behind(load, F.TIP_Y) * load[0]
        other = min((frame_with(w, b, [drawer(w, *x, filled) for x in ds]) for b, ds in fillings()), key=by)
        rest = min((drawer(w, *x, filled) for x in drawers_of(bay)), key=by) * (M.BAYS[bay].drawers - 1)
        top = frame_with(w, bay, [drawer(w, *d, filled), rest])
        return min((float(moment(stand(w) + top + (n - 1) * other, n) / (hood_z(bay) - GROUND + (n - 1) * OUT[2])), n, d[1])
                   for n in range(1, COLUMN + 1))
    out = {}
    for cid in M.CALIBERS:
        cal = M.caliber(cid)
        (n, frames, foam), (empty, _, _) = (min(tips_at(cal.bay, (cid, foam), filled) for foam in (False, True)) for filled in ("full", "empty"))
        soft, firm = (strip_drag(cal.bay, mpa) for mpa in STRIP_MPA)
        slides = {filled: float(MU * G * drawer(w, cid, foam, filled)[0]) for filled in ("full", "empty")}
        more = click(cal)["pull_n"]
        out[cid] = need(n >= TIP * soft, tips_at_n=round(n, 1), frames=frames, drawer=says((cid, foam)),
                        softest_strip_n=round(soft, 1), times=round(n / soft, 2), firmest_strip_n=round(firm, 1), click_n=more,
                        its_weight_sliding_n=round(slides["full"], 1), opens_at_n=[round(s + more + slides["full"], 1) for s in (soft, firm)],
                        suction_if_none_leaked_n=round(suction(cal)), empty_tips_at_n=round(empty, 1),
                        empty_opens_at_n=[round(s + more + slides["empty"], 1) for s in (soft, firm)])
    return out


# ---------------------------------------------------------------- strength
def peg_loads(w):
    """N: what the peg between the base and a column of COLUMN frames has to hold, in the worst case, while the top drawer is pulled:
    (on its feet, where a column can only be pulled until it tips; with the base screwed down, where nothing ends that). The column
    turns about its front edge."""
    feet, screwed = 0.0, 0.0
    for filled in ("full", "empty"):
        for bay, ds in fillings():
            column = COLUMN * frame_with(w, bay, [drawer(w, *d, filled) for d in ds])
            high, hardest = (COLUMN - 1) * OUT[2] + hood_z(bay) - Z0, hardest_pull(M.caliber(ds[-1][0]))
            tips = moment(stand(w) + column, COLUMN) / (hood_z(bay) + (COLUMN - 1) * OUT[2] - GROUND)
            on_feet, held = ((pulled_n * high - column[1] * G) / PEG_Y for pulled_n in (min(tips, hardest), hardest))
            feet, screwed = max(feet, on_feet), max(screwed, held)
    return float(feet), float(screwed)


def carries(w):
    """What carries the wall bears it OVER times over. Estimates, on the weakest printed sections: MPa, and how many times over."""
    out, frame, (inner, _, _) = {}, F.frame("small"), M.BAYS["small"]
    hardest = max(hardest_pull(cal) for cal in map(M.caliber, M.CALIBERS))

    def stand_it(name, mpa, limit):
        out[name] = bears(name, mpa, limit)
    # the shelf under a full open drawer, the heaviest of all, though only small ones stand there: it pivots on the shelf's edge,
    # and its back pushes up on the roof. That edge is a strip a third as wide as it is long, freely supported at its ends
    load = opened(max((drawer(w, cid, False) for cid in M.CALIBERS), key=lambda d: d[0]))
    edge = load[0] * G * (1 + (F.LEAD - load[1] / load[0]) / (D.BACK_Y - F.OPEN - F.LEAD))
    lies = side_view(frame ^ block(X0, 0, X1, inner / 3, M.BAYS["small"].h - 1, M.DRAWER_STEP + 1)).slice(F.XC)
    _, i, e, _ = section(lies, FRAME_WALLS, FRAME_WALLS, 0.10)
    out["on the shelf's edge, N"] = round(float(edge), 1)
    stand_it("shelf", edge * inner / 8 * e / i, ALONG)
    # the roof under 2 kg, freely supported on the frame's sides
    roof = side_view(frame ^ block(X0, 0, X1, DEPTH - M.BACK, Z1 - M.T + 0.01, Z1))
    cuts = [section(roof.slice(x), FRAME_WALLS, FRAME_WALLS, 0.10) for x in np.arange(6, F.XC, 1.0)]
    stand_it("roof", max(ROOF_N * inner / 8 * e / i for _, i, e, _ in cuts), ALONG)
    # the bosses under the hardest pull, two of the four: pressed where they meet the sockets' flanks, and sheared off
    def meets(y):
        return min(p.volume() for p in (frame ^ above(F.frame("tall")).translate((0, y, 0))).decompose())
    out["pull, N"] = round(hardest, 1)
    stand_it("boss, pressed", hardest / 2 / ((meets(-0.6) - meets(-0.5)) / 0.1), PLA_BEARING)
    stand_it("boss, sheared", hardest / 2 / (math.pi * F.BOSS[0] ** 2), PLA_SHEAR)
    # the peg: its flanks pressed, and the wall behind the slot bent, freely supported on the frame's sides and only as long as the
    # slot; the closed back, which holds it too, is left out
    reach = F.slot_w(PEG_Y) + sum(F.PEG_FLANK) / 2
    behind_it = side_view(frame ^ block(X0, DEPTH - F.SLOT_L, X1, DEPTH - M.BACK, Z1 - M.T + 0.01, Z1)).slice(F.XC)
    _, i, e, _ = section(behind_it, FRAME_WALLS, FRAME_WALLS, 0.10)
    on_feet, screwed = peg_loads(w)
    out["on the lowest peg, N"] = {"on its feet": round(on_feet, 1), "screwed down": round(screwed, 1)}
    load = max(PULL, on_feet)
    stand_it("peg's flanks, pressed", load / 2 / (F.PEG_L * (F.PEG_FLANK[1] - F.PEG_FLANK[0])), PLA_BEARING)

    def bent(n):
        return n / 2 * (inner / 2 - reach) * e / i
    stand_it("wall behind a slot", bent(load), ALONG)
    out["wall behind a slot, screwed down"] = {"mpa": round(float(bent(screwed)), 1), "times_over": round(float(ALONG / bent(screwed)), 1)}
    return out | {"toe": toe(w)}


def toe_section():
    """A toe where it comes out of the base, solid, as it prints: (I, its edge from the middle)."""
    _, i, e, _ = section(across(F.toe("left"), 0.5), WALLS, FACES, 1.0)
    return i, e


def toe(w):
    """The heaviest column as it is about to tip: all of its weight on the front edges of the two toes' feet, each toe a beam that
    comes out of the base."""
    bay, ds = max(fillings(), key=lambda f: frame_with(w, f[0], [drawer(w, *d) for d in f[1]])[0])
    each, (i, e) = (stand(w) + COLUMN * frame_with(w, bay, [drawer(w, *d) for d in ds]))[0] * G / 2, toe_section()
    return {"column": f"{COLUMN} frames with {says(*ds)}", "on each toe, N": round(float(each), 1)} | bears("toe", each * -F.TIP_Y * e / i, ALONG)


def wall_checks(grams=None, tell=None) -> dict:
    """Raises AssertionError with the check's name and its numbers. grams: the slicer's, {file's name: g}; see weights()."""
    w = weights(grams)
    return run({f.__name__: functools.partial(f, w) for f in (stands, pull, carries)}, tell)

"""What a whole wall has to stand, and what a stack that is carried has to: checks.py runs them.

Everything but the feet is taken as stiff, and all of it at rest: nobody swings a stack or lets it drop. Assumed: a round's typical weight (calibers.json), rubber feet of a common size, the sponge strip's pressure and
the plastics' values (checks_shared.py), and, until build.py passes the slicer's grams, the weights of the parts, reckoned from their solids. What only a wall has, its screws and what they hold in, is in no sum here:
tie_100 tells how hard they are pulled. Left out, for they weigh little: foam pads, cords, rubber feet, clips.

A mix is what stands where in a column: in every frame two small drawers or a tall one, of any caliber, with either front and either kind of tray; and each of them full, or only its front
rows, or empty, or, where a drawer isn't out, not there at all. The worst of all mixes is looked for, not guessed.
"""
import functools
import math
from typing import NamedTuple

import numpy as np

import checks_frame as CF
import checks_front as FR
import checks_joints as C
import checks_rail as CR
import drawer as D
import frame as B
import front as F
import joints as J
import module as M
import rail as R
from module import DEPTH, DRAWER_STEP, FIRST, FULL, MOUTH, OUT, T, XC, ov
from geometry import add, block, inside, rect, to_mesh           # after module, which says where it is
from checks_shared import (ACROSS, ALONG, BEARING, E_PETG, E_PLA, FAT, Flat, OVER, Printed, TOUCH, across, bears, last_free, need, planes, printed_g, pulled, run, section, settle, SLICER)

X0, Z0, X1, Z1 = J.X0, J.Z0, J.X1, J.Z1
TOP = Z1 + B.COVER_T
STANDS = Z1 + B.SEAT_T         # where the handle stands on its cover
G_N = CR.G_N
COLUMN, GROUND, FEET_IN = CF.FRAMES, CF.GROUND, CF.FEET_IN
TIE_N, PULL_N = 100.0, 40.0  # N: what the tie has to hold; a firm pull at the top drawer
TIE_Z = Z1 + B.COVER_T - B.TIE_DEEP + B.PRONG[2] + B.PRONG[1] / 2      # how high it holds
TIE_PLAY = 1.5      # mm: so far the top of a tied column can come forward before the tie holds it (checks_frame.py, tie_reaches)
TILT = 10.0         # degrees: a stack in the hand, or a lift that isn't straight
ASLANT = 2.0        # so many times over the handle and its cover bear C.LIFT TILT off straight up, or from a thin printer
LEVEL = 5.0         # degrees: so far a stack may hang aslant
CARRIED_G = 7000.0  # g: the heaviest that hangs on a handle; C.LIFT is about three times that
SOFTEST = 1.2       # so many times over the pull front's click and softest strip hold a full drawer whose front looks straight down
THIN = 1.5          # and so many times aslant from a thin printer
RISES = 1.0         # mm: the most that what hangs on a handle may lift its cover's middle
PIXEL = 0.3         # mm: the handle's, seen from the side
ASIDE = {"to the left": (-1, 0), "to the right": (1, 0), "forward": (0, -1), "back": (0, 1)}    # a lift TILT off straight up: which way
BOX = (2.0, 1.0, 1.0)        # mm, across, along and up: the hooks and the cover's lips are pulled so hard as the mean over that: at a corner's very edge a finer brick would only find more
HAND_WIDE = 80.0    # mm: the four fingers that lift it
BARELY = 5.0        # N: what a lighter pull forward at an open drawer tips stands, but only just: a hand that is taking out a round, or a drawer that meets its stop, may well pull as hard
FAR = 4.0           # so many times as far as for a finger under a foot a column leans back before it falls, at least: nobody measures how far he tips it
HIGHER = 0.7        # mm: so much higher than drawn a tie may sit on its wall
OUTS = ("one-first", "one-full", "all-first", "all-full")
OWN = ("card", "tray", "hole-deck")     # what is a caliber's own: its file's name begins with the caliber


# ---------------------------------------------------------------- weights: [g, g times y, g times z] of each thing, where it stands in the lowest frame, its drawer in the lower place, shut
def at(g, y, z):
    return np.array([g, g * y, g * z])


def moved(load, forward=0.0, up=0.0):
    return load + np.array([0.0, -forward, up]) * load[0]


def weighs(name, m, grams=None, file=None):
    _, y, z = to_mesh(m).center_mass
    return at(float(grams[file or name]) if grams else printed_g(name, m), y, z)


def drawer_loads(cid, grams=None):
    """A caliber's drawers: {(front, foam): (its plastic's load, that of what stays in it when it is empty, its silica's, each round's)}."""
    cal, out = M.caliber(cid), {}
    room, holes = D.SILICA_ROOM[cal.bay], np.array(cal.holes)
    beads = at(D.silica_g(cal.bay), (room.y0 + room.y1) / 2, (room.z0 + room.z1) / 2)
    rounds = np.array([at(cal.round_g, y, cal.stands + cal.oal / 2) for _, y in holes])
    for front in ("knob", "pull"):
        for foam in (False, True):
            loads = {name: weighs(name, m, grams, f"{cid}_{name}" if name.startswith(OWN) else None) for name, m in D.parts(cal, front, foam).items()}
            more = 1.0 if grams else SLICER
            out[front, foam] = (sum(loads.values()) * more, sum(v for k, v in loads.items() if not k.startswith(("hole-deck", "silica", "card"))), beads, rounds)
    return cid, out


@functools.cache
def drawers(items=None):
    """drawer_loads() of every caliber, on every core. items: the slicer's grams, as pairs, for they are kept by them."""
    with CF.side_by_side() as pool:
        return dict(pool.map(drawer_loads, M.CALIBERS, [dict(items) if items else None] * len(M.CALIBERS)))


class Weights(dict):
    """weights(), each of which is its own key: what is reckoned from one is kept by it."""
    __hash__, __eq__ = object.__hash__, object.__eq__


def weights(grams=None) -> Weights:
    """Everything that a column is weighed with. grams: the slicer's, {file's name: g}, a caliber's own as "9mm-luger_tray"."""
    def one(name, m):
        return weighs(name, m, grams)
    foot = {out: add([B.foot(s, out) for s in ("left", "right")]) for out in (True, False)}
    feet = {out: at(2 * one("foot", B.foot("left"))[0], *to_mesh(m).center_mass[1:]) for out, m in foot.items()}
    runners = 2 * (one("runner", R.runner_at("left", 0)) + one("runner-stop", R.runner_stop_at("left", 0)))
    spring = 2 * one("runner-spring", CR.spring("left"))
    return Weights({"frame": one("frame", B.frame()), "divider": one("divider", B.divider()), "base": one("base", B.base()), "feet": feet, "runners": runners, "springs": spring,
            "cover-plain": one("cover-plain", B.cover("plain")), "cover-handle": one("cover-handle", B.cover("handle")) + one("handle", B.handle()) + one("handle-lock", B.handle_lock()),
            "drawers": drawers(tuple(sorted(grams.items())) if grams else None), "sliced": bool(grams)})


class Fill(NamedTuple):
    """A drawer, and how many of its rows are full, counted from its front; none: it is only its tray and its front."""
    cid: str
    front: str
    foam: bool
    rows: int

    def __str__(self):
        cal, front, kind = M.caliber(self.cid), self.front, "foam" if self.foam else "hole deck"
        return f"{cal.label} {front} front, {kind}, " + ("empty" if not self.rows else "full" if self.rows == cal.rows else f"{self.rows} of {cal.rows} rows full")


@functools.cache
def ways(w, bay, fills="full", out=0.0):
    """What can stand in a bay with its drawer out so far, its runners as far forward as they go then: (what each is, their loads, one a row). fills: "full"; "or empty"; or "any", also with only so many of its front rows full."""
    says, loads = [], []
    rides = w["springs"] + moved(w["runners"], 0.0 if not out else R.runner_range(out)[1])
    for cid, kinds in w["drawers"].items():
        cal = M.caliber(cid)
        for (front, foam), (full, empty, beads, rounds) in kinds.items() if cal.bay == bay else ():
            some = {cal.rows: full + beads + rounds.sum(0)} | ({0: empty} if fills != "full" else {})
            if fills == "any":
                some |= {k: full + beads + rounds[rounds[:, 1] <= y].sum(0) for k, y in enumerate(np.unique(rounds[:, 1])[:-1], 1)}
            says += [Fill(cid, front, foam, rows) for rows in some]
            loads += [moved(load, out) + rides for load in some.values()]
    return says, np.array(loads)


# ---------------------------------------------------------------- tipping
@functools.cache
def leans(w):
    """mm forward for each mm of height: how a free column stands once it tips onto the feet that are out: their play, from a printer FAT thin, which leaves the most, and what they bend under the heaviest column."""
    m, how = pulled(B.foot("left", False), B.TOE_OUT), M.prints_as("foot").profile
    tip, end, bends = B.RUBBER_Y - B.TOE_OUT, B.DOVE_L - B.TOE_OUT, 0.0
    for y in np.arange(tip + 0.5, end, 1.0):                         # a beam held at the base's front edge and at its thick part's end: what it bends there moves its tip so much
        i = section(across(m, y), how, how.wall, how.face)[1]
        lever = y - tip if y < 0 else -tip * (1 - y / end)
        bends += column_n(w) / 2 * lever ** 2 / (E_PLA * i)
    return math.tan(math.radians(max(CF.column_leans(fat) for fat in (0.0, -FAT)))) + bends / (B.FEET[2][1] - tip)


def in_words(mix, out="OUT"):
    """What stands in each frame, the lowest first, of worst()'s mix. out: what is said of the drawer it is about."""
    return [f"frame {k}: " + ("; ".join(f"{out if opened else 'shut'}: {fill}" for _, opened, fill in inside_) or "nothing") for k, inside_ in enumerate(mix, 1)]


def hand_z(bay, n, k):
    """How high over the ground a hand pulls at the n-th drawer in the k-th frame from below."""
    return n * DRAWER_STEP + F.LIP[bay] + 2 - GROUND + k * OUT[2]


def worst(w, frames, out, line, lean, what="middle"):
    """The mix that does least against tipping over a line across the front, leaning so much: (its weight in g, how far its middle is behind that line, what is where: for each frame [(its place, whether it is out, a Fill), ...]). what: "middle", whose middle is furthest forward; "moment", that
    takes most to hold back; or "pull", which the lightest pull forward at an open drawer, the highest one, tips: that in N, instead of the weight; with out "one-shut" at a shut one. A middle is a sum over a sum, so what is worst in one place depends on the rest: it is
    looked for with the last middle taken off, until that stays."""
    one, by = out.startswith("one"), {"shut": 0.0, "first": FIRST, "full": FULL}[out.split("-")[1]]
    stand = w["base"] + w["feet"][line == B.TIP_Y] + moved(w["cover-plain"], 0.0, (frames - 1) * OUT[2])
    limit = 0.0

    def keeps(loads):
        """What holds it back: less, the further forward and the higher it is."""
        return loads[..., 1] - (line + limit) * loads[..., 0] - lean * (loads[..., 2] - GROUND * loads[..., 0])

    def frame_(k, bay, opened):
        """The worst of a frame that is the k-th from below, these of its places open: (what holds it back, its load, what is in it)."""
        inside_, load = [], moved(w["frame"] + (w["divider"] if bay == "small" else 0.0), 0.0, k * OUT[2])
        for n in range(M.BAYS[bay].drawers):
            says, loads = ways(w, bay, "any", by if n in opened else 0.0)
            loads = np.c_[loads[:, :2], loads[:, 2] + loads[:, 0] * (k * OUT[2] + n * DRAWER_STEP)]
            at_ = int(keeps(loads).argmin())
            if n in opened or keeps(loads[at_]) < 0:                 # a place whose drawer would only hold it back is empty
                inside_.append((n, n in opened, says[at_]))
                load = load + loads[at_]
        return float(keeps(load)), load, inside_

    def ways_in(k, open_):
        """What can be in that frame, with drawers out as asked, or all shut: [(bay, which are open, the worst of it)]."""
        return [(bay, o, frame_(k, bay, o)) for bay, b in M.BAYS.items() for o in (((),) if not open_ else [(n,) for n in range(b.drawers)] if one else [tuple(range(b.drawers))])]

    def least(open_):
        return [min((f for *_, f in ways_in(k, open_)), key=lambda f: f[0]) for k in range(frames)]

    if what == "pull":
        others, found = least(not one), []
        for there in range(frames):                                  # in this frame a hand pulls, at its highest drawer that is open
            for bay, open_, mine in ways_in(there, True):
                mix = others[:there] + [mine] + others[there + 1:]
                found.append((max(0.0, float(keeps(stand)) + sum(m[0] for m in mix)) * G_N / hand_z(bay, max(open_), there), [m[2] for m in mix]))
        return min(found, key=lambda f: f[0])
    for _ in range(30):
        shut, mix = least(False), least(True)
        if one:
            there = min(range(frames), key=lambda k: mix[k][0] - shut[k][0])
            mix = [mix[k] if k == there else shut[k] for k in range(frames)]
        load = stand + sum(m[1] for m in mix)
        spare = float((load[1] - lean * (load[2] - GROUND * load[0])) / load[0]) - line
        if what == "moment" or abs(spare - limit) < 1e-6:
            return float(load[0]), spare, [m[2] for m in mix]
        limit = spare
    return need(False, tipping="no worst mix found")


@functools.cache
def tipping(w, frames: int, out: str, tied: bool) -> dict:
    """A column of so many frames with "one" drawer out or "all" of them, to their "first" stop or "full"ly, in the worst mix. Free it stands on its feet that are out, and leans on them (leans()): spare_mm is
    how far its middle is behind the line that it tips over, below 0 before it; a_pull_tips_it_n: the lightest pull forward at an open drawer that does it, in the mix that is worst for that. Tied, its feet are in, as they may be
    at a wall, which is worse; it leans on the tie: spare_mm is how much further forward its middle could be before the tie has more than TIE_N to hold, a pull of PULL_N at its top drawer included."""
    if not tied:
        grams, spare, mix = worst(w, frames, out, B.TIP_Y, leans(w))
        pull, easiest = worst(w, frames, out, B.TIP_Y, leans(w), "pull")
        return {"spare_mm": round(spare, 1), "stands": spare > 0, "a_pull_tips_it_n": round(pull, 1), "column_g": round(grams), "mix": in_words(mix), "mix_for_a_pull": in_words(easiest)}
    arm = TIE_Z - GROUND + (frames - 1) * OUT[2]
    grams, spare, mix = worst(w, frames, out, FEET_IN, TIE_PLAY / arm, "moment")
    hand = max(hand_z(bay, b.drawers - 1, frames - 1) for bay, b in M.BAYS.items())
    by_weight = max(0.0, -spare * grams * G_N / arm)
    holds = by_weight + PULL_N * hand / arm
    return {"spare_mm": round((TIE_N - holds) * arm / (grams * G_N), 1), "stands": holds <= TIE_N, "at_the_tie_n": round(by_weight, 1), "and_pulled_n": round(holds, 1), "column_g": round(grams), "mix": in_words(mix)}


@functools.cache
def tips_shut(w, frames, front):
    """(N: the lightest pull forward at a shut drawer that tips a free column, its feet out and all its fronts of that kind; what stands in it): nearly nothing, for whatever is in it holds it back."""
    some = Weights(w | {"drawers": {cid: {kind: v for kind, v in kinds.items() if kind[0] == front} for cid, kinds in w["drawers"].items()}})
    pull, mix = worst(some, frames, "one-shut", B.TIP_Y, leans(w), "pull")
    return round(pull, 1), in_words(mix, "PULLED")


@functools.cache
def opens(front, bay):
    """N: what a shut drawer is opened with, its knob turned: past the click; and a pull front with the firmest strip."""
    return FR.hardest_pull(bay) if front == "pull" else FR.light_click(bay)["+0.0"]["pull_n"]


def opening(w):
    """Free, its feet out and every drawer shut: does the pull that opens the first one tip the column? With a pull front it does, at the worst filling, in a column of any height, even with the softest strip: this has to be so, for the assembly, the README and
    the Playground say it (numbers(), opens_n). Told: the pull that a knob front takes once it is turned, with what drags in its runners, by the lightest and the heaviest drawer: about what tips the lightest column of COLUMN. So a hand holds the
    frame with either. Not in it: a light frame may slide on its rubber feet before it tips, and then the drawer doesn't open; that needs the same hand."""
    soft = {bay: FR.strip_drag(bay, FR.SPONGE_MPA[0]) + opens("knob", bay) for bay in M.BAYS}
    grams = [float((plastic + beads + some)[0]) for kinds in w["drawers"].values() for (front, _), (plastic, _, beads, rounds) in kinds.items() if front == "knob" for some in (0 * beads, rounds.sum(0))]
    out = {"pull_front_opens_at_n": {bay: [round(soft[bay], 1), round(opens("pull", bay), 1)] for bay in M.BAYS}, "knob_front_opens_at_n": [round(max(opens("knob", bay) for bay in M.BAYS) + C.MU * g * G_N, 1) for g in (min(grams), max(grams))]}
    for frames in range(1, COLUMN + 1):
        (pull, mix), (knob, _) = (tips_shut(w, frames, front) for front in ("pull", "knob"))
        out[f"{frames} frames"] = need(pull < min(soft.values()), frames=frames, pull_fronts_tip_at_n=pull, knob_fronts_tip_at_n=knob, mix=mix)
    return out


def verdict(now):
    """Never "stands" for what tips, nor for what a light pull tips."""
    much = f"{abs(now['spare_mm']):.0f} mm"
    return f"TIPS, {much} over" if not now["stands"] else f"{'stands' if now['a_pull_tips_it_n'] >= BARELY else 'barely'}, {much} to spare, a pull of {now['a_pull_tips_it_n']} N tips it"


def tied(w):
    """Every column up to COLUMN high, with all of its drawers fully out at once, feet in: the tie holds it, with no more than TIE_N, a pull of PULL_N at the top drawer included."""
    out = {}
    for frames in range(1, COLUMN + 1):
        now = tipping(w, frames, "all-full", True)
        out[f"{frames} frames"] = need(now["stands"], frames=frames, **now)
    return out


def free(w):
    """Not tied, its feet out. Asked is only what it does by its weight alone: with one drawer at its first stop it doesn't tip, from one frame to COLUMN, nor with one fully out, from two. Told is all, in three words: "TIPS"; "barely",
    when a pull forward at an open drawer that is lighter than BARELY tips it; and "stands"."""
    out, pulls = {}, {}
    for frames in range(1, COLUMN + 1):
        now = {how: tipping(w, frames, how, False) for how in OUTS}
        need(now["one-first"]["stands"] and (frames < 2 or now["one-full"]["stands"]), frames=frames, **now)
        out[f"{frames} frames"] = {how: verdict(v) for how, v in now.items()}
        if frames == 1:
            out["worst mixes"] = {how: v["mix"] for how, v in now.items()}
        pulls[f"{frames} frames"] = {how: v["mix_for_a_pull"] for how, v in now.items() if v["stands"]}
    return out | {"worst mixes for a pull": pulls, "it_leans_deg": round(math.degrees(math.atan(leans(w))), 2)}


# ---------------------------------------------------------------- a column that somebody draws, in the viewer's Playground
def numbers(w):
    """All that the sum for a drawn column needs, as config.json has it. A load is [g, y, z of its middle], in the lowest frame; a drawer's, with its silica, and its runners' in the lower place, shut.
    A free column tips over the line "free", leaning so many mm forward for each metre of height over the ground (config.json has three decimals); a tied one over "tied", and leans on the tie. opens_n: opens()."""
    def load(of):
        return [round(float(of[0]), 1), round(float(of[1] / of[0]), 2), round(float(of[2] / of[0]), 2)]
    loads = {name: load(w[name]) for name in ("frame", "divider", "base", "cover-plain", "cover-handle", "runners", "springs")} | {f"feet-{'out' if out else 'in'}": load(v) for out, v in w["feet"].items()}
    column = {"loads": loads, "runners_go": R.JOINT, "ground": round(GROUND, 2), "hand": {bay: round(hand_z(bay, 0, 0) + GROUND, 2) for bay in M.BAYS}, "free": {"line": B.TIP_Y, "leans_a_metre": round(float(1000 * leans(w)), 2)},
              "tied": {"line": FEET_IN, "gives": TIE_PLAY, "z": round(TIE_Z, 2), "holds_n": TIE_N, "pulled_n": PULL_N}, "barely_n": BARELY, "opens_n": {front: {bay: round(opens(front, bay), 1) for bay in M.BAYS} for front in ("knob", "pull")}}
    drawers_ = {cid: {"loads": {"foam" if foam else "insert": {front: load(plastic + beads) for (front, foam_), (plastic, _, beads, _) in kinds.items() if foam_ == foam} for foam in (False, True)},
                      "rounds_z": round(M.caliber(cid).stands + M.caliber(cid).oal / 2, 2)} for cid, kinds in w["drawers"].items()}
    return column, drawers_


def drawn(column, drawers_, mix, by):
    """The sum for a column under a plain cover, from numbers() alone and what else a caliber has in config.json: mix as worst() tells it, its open drawers out by so much. {"spare_mm", "a_pull_tips_it_n": free,
    its feet out; "opening_spare_n": free, how much more pull at a shut drawer it takes to tip it than to open that drawer, the least of all that are shut, None without one: below 0 it can tip as the drawer opens; "at_the_tie_n", "and_pulled_n": tied, its feet in}. A drawer without rounds has its deck or pad, its card and its silica in it all the same. With every drawer shut no hand pulls at an open one: both pulls are None, and it
    stands if it has any to spare. The Playground does the same sum (viewer/)."""
    loads, top = column["loads"], (len(mix) - 1) * OUT[2]
    parts, hands, shut = [(loads["base"], 0.0, 0.0), (loads["cover-plain"], 0.0, top)], [], []        # each: its load, how far out, how far up
    for k, inside_ in enumerate(mix):
        parts.append((loads["frame"], 0.0, k * OUT[2]))
        bay = next((M.caliber(fill.cid).bay for *_, fill in inside_), "tall")
        parts += [(loads["divider"], 0.0, k * OUT[2])] if bay == "small" else []
        for n, opened, fill in inside_:
            cal, up, out = M.caliber(fill.cid), k * OUT[2] + n * DRAWER_STEP, by if opened else 0.0
            ys = [y for _, y in cal.holes if y in sorted({y for _, y in cal.holes})[:fill.rows]]
            rounds = [len(ys) * cal.round_g, sum(ys) / max(1, len(ys)), drawers_[fill.cid]["rounds_z"]]
            parts += [(drawers_[fill.cid]["loads"]["foam" if fill.foam else "insert"][fill.front], out, up), (rounds, out, up), (loads["runners"], min(out, column["runners_go"]), up), (loads["springs"], 0.0, up)]
            high = column["hand"][bay] + up - column["ground"]
            hands += [high] if opened else []
            shut += [] if opened else [(high, column["opens_n"][fill.front][bay])]

    def behind(feet, line, leans_):
        """The column's weight, g, and how far its middle is behind the line, leaning so much."""
        g, y, z = np.sum([(m, m * (y - out), m * (z + up)) for (m, y, z), out, up in [*parts, (loads[feet], 0.0, 0.0)]], 0)
        return g, (y - leans_ * (z - column["ground"] * g)) / g - line
    g, spare = behind("feet-out", column["free"]["line"], column["free"]["leans_a_metre"] / 1000)
    tie = column["tied"]
    arm = tie["z"] - column["ground"] + top
    heavy, back = behind("feet-in", tie["line"], tie["gives"] / arm)
    holds = max(0.0, -back * heavy * G_N / arm)
    hand = max(hands, default=None)
    return {"spare_mm": spare, "a_pull_tips_it_n": hand and max(0.0, spare * g * G_N / hand), "opening_spare_n": min((spare * g * G_N / high - n for high, n in shut), default=None), "at_the_tie_n": holds, "and_pulled_n": hand and holds + tie["pulled_n"] * hand / arm}


DRAWN = ((1, "one-first"), (1, "all-full"), (2, "one-full"), (4, "all-first"), (4, "all-full"))      # the columns that drawn_too() tries


def drawn_too(w):
    """numbers(), rounded as config.json has them, give tipping()'s own answers to 0.1 mm and 0.1 N: in the worst mixes of all drawers; of those with a pull front and foam alone, which no worst mix has; and
    of drawers without rounds. And the same columns with every drawer shut have as much to spare as with all their open ones 0 mm out, and no pull."""
    most, some = 0.0, {"all": w["drawers"], "pull fronts, foam": {cid: {("pull", True): kinds["pull", True]} for cid, kinds in w["drawers"].items()},
                       "no rounds": {cid: {kind: (plastic, plastic + beads, beads, 0 * rounds) for kind, (plastic, _, beads, rounds) in kinds.items()} for cid, kinds in w["drawers"].items()}}
    for name, of in ((name, Weights(w | {"drawers": drawers_})) for name, drawers_ in some.items()):
        column, drawers_ = numbers(of)
        for frames, how in DRAWN:
            by, free_, held = {"first": FIRST, "full": FULL}[how.split("-")[1]], tipping(of, frames, how, False), tipping(of, frames, how, True)
            asked = {"spare_mm": (free_, "middle"), "a_pull_tips_it_n": (free_, "pull"), "at_the_tie_n": (held, "moment")}
            for what, (says, worst_of) in asked.items():
                line, lean = (FEET_IN, TIE_PLAY / (TIE_Z - GROUND + (frames - 1) * OUT[2])) if worst_of == "moment" else (B.TIP_Y, leans(of))
                mix = [[(n, opened, fill._replace(rows=0) if name == "no rounds" else fill) for n, opened, fill in inside_] for inside_ in worst(of, frames, how, line, lean, worst_of)[-1]]
                now = drawn(column, drawers_, mix, by)[what]
                most = max(most, abs(now - says[what]))
                need(abs(now - says[what]) <= 0.1, drawers=name, frames=frames, out=how, what=what, drawn=now, tipping=says[what])
                shut = drawn(column, drawers_, [[(n, False, fill) for n, _, fill in inside_] for inside_ in mix], by)
                as_shut = drawn(column, drawers_, mix, 0.0)
                need(shut["a_pull_tips_it_n"] is None and shut["and_pulled_n"] is None and all(abs(shut[k] - as_shut[k]) < 1e-6 for k in ("spare_mm", "at_the_tie_n")), drawers=name, frames=frames, shut=shut, out_by_nothing=as_shut)
    return {"columns": len(some) * len(DRAWN), "differ_at_most": round(float(most), 3)}


# ---------------------------------------------------------------- a stack that is carried
def full_frames(w, fills="full"):
    """A full frame of any mix, or as ways() fills it: (what is in each, their loads, one a row)."""
    (a, small), (b, tall) = (ways(w, bay, fills) for bay in ("small", "tall"))
    two = small[:, None] + small[None] + np.array([0, 0, DRAWER_STEP]) * small[None, :, :1]
    return [f"{v}; over it {u}" for v in a for u in a] + [str(v) for v in b], w["frame"] + np.r_[w["divider"] + two.reshape(-1, 3), tall]


@functools.cache
def heaviest_frame(w):
    """(What is in it, g)."""
    says, loads = full_frames(w)
    k = int(loads[:, 0].argmax())
    return says[k], float(loads[k, 0])


def heaviest(w, frames, cover_):
    """g: a stack of so many of the heaviest frames. Where the slicer hasn't weighed them yet, everything that is printed is as heavy as it may come out."""
    more = 1.0 if w["sliced"] else SLICER
    printed = frames * (w["frame"][0] + w["divider"][0]) + w["base"][0] + w["feet"][True][0] + w[cover_][0]
    return frames * (heaviest_frame(w)[1] - w["frame"][0] - w["divider"][0]) + more * printed


@functools.cache
def column_n(w):
    """N: the heaviest column. All of it is on the feet as it tips."""
    return heaviest(w, COLUMN, "cover-plain") * G_N


def standing(w, fills):
    """What is carried, on its base, both feet in: {how many frames: (what is in the one of a number, their loads, one a row)}."""
    says, rows = full_frames(w, fills)
    low, up = w["base"] + w["feet"][False], np.array([0, 0, OUT[2]])
    return {1: (lambda k: says[k], rows + low + w["cover-handle"]),
            2: (lambda k: [says[k // len(rows)], says[k % len(rows)]], (rows[:, None] + rows[None, :] + up * rows[None, :, :1] + low + moved(w["cover-handle"], 0.0, OUT[2])).reshape(-1, 3))}


def level(w):
    """One or two full frames of any mix on the handle, their drawers shut, base and feet under them: they hang LEVEL aslant at most, from front to back. The hand is where it likes in the opening, so this is for one in
    its middle. And they weigh no more than CARRIED_G. Told: also with drawers that are empty."""
    grip, out = STANDS + B.UNDER_IT + B.OPENING[1], {}
    for name, fills in (("full", "full"), ("told: full or empty", "or empty")):
        for frames, (says, loads) in standing(w, fills).items():
            aslant = np.degrees(np.arctan2(loads[:, 1] / loads[:, 0] - B.HANDLE_Y, grip + (frames - 1) * OUT[2] - loads[:, 2] / loads[:, 0]))
            k = int(np.abs(aslant).argmax())
            now = {"aslant_deg": [round(float(aslant.min()), 2), round(float(aslant.max()), 2)], "weighs_g": [round(float(v)) for v in (loads[:, 0].min(), loads[:, 0].max())],
                   "worst": says(k)}
            out[f"{name}, {frames}"] = now if fills != "full" else need(np.abs(aslant).max() <= LEVEL and heaviest(w, frames, "cover-handle") <= CARRIED_G, frames=frames, heaviest_g=round(heaviest(w, frames, "cover-handle")), **now)
    return out


def tips_back(w):
    """Put down again, one or two full frames of any mix are tipped back, their drawers shut, on the back edge of the base's rubber feet, until a finger draws the feet out: by CF.tilt_for_a_finger(), and only at FAR times that do they
    fall backwards. Told: with how much at the handle they begin to tip; how far behind the base's front rubber feet their middle is, which they stand on while the feet are in; and the same for columns with empty drawers."""
    back, tilt, out = B.FEET[0][1] + CF.RUBBER[0], CF.tilt_for_a_finger(), {}
    for name, fills in (("full", "full"), ("told: full or empty", "or empty")):
        for frames, (says, loads) in standing(w, fills).items():
            y, z = (loads[:, 1:] / loads[:, :1]).T
            falls = np.degrees(np.arctan2(back - y, z - GROUND))
            k = int(falls.argmin())
            grip = STANDS + B.UNDER_IT + B.OPENING[1] + (frames - 1) * OUT[2] - GROUND
            pull = loads[:, 0] * G_N * (back - y) / grip
            now = {"tipped_deg": tilt, "falls_at_deg": round(float(falls[k]), 1), "times": round(float(falls[k]) / tilt, 1), "worst": says(k), "begins_with_n": [round(float(v), 1) for v in (pull.min(), pull.max())],
                   "behind_the_front_feet_mm": round(float((y - FEET_IN).min()))}
            out[f"{name}, {frames}"] = now if fills != "full" else need(falls[k] >= FAR * tilt, frames=frames, **now)
    return out


def knob_forgotten(w):
    """A stack that tilts TILT forward with one knob left free: the light click alone holds the heaviest drawer. From a printer FAT thin, whose click is weaker, the runners' friction helps: the least there is of it is enough."""
    out = {}
    for bay in M.BAYS:
        grams = CR.heaviest(bay)[0]
        slides, rubs = grams * G_N * math.sin(math.radians(TILT)), min(C.MUS) * grams * G_N * math.cos(math.radians(TILT))
        clicks = {k: v["pull_n"] for k, v in FR.light_click(bay).items() if k != "in_its_room_mm3"}
        out[bay] = need(clicks["+0.0"] >= slides and clicks["-0.1"] + rubs >= OVER / 2 * slides, bay=bay, drawer_g=round(grams), it_pulls_n=round(slides, 2), click_n=clicks, least_friction_n=round(rubs, 1),
                        times=round(clicks["+0.0"] / slides, 1), thin_times=round((clicks["-0.1"] + rubs) / slides, 1))
    return out


def least_times(numbers):
    """The least "times_over" anywhere in a check's numbers."""
    if not isinstance(numbers, dict):
        return math.inf
    return min([numbers.get("times_over", math.inf)] + [least_times(v) for v in numbers.values()])


def face_down(w):
    """The heaviest drawers with their fronts straight down. A locked knob front holds OVER times that: its bolts, the ledges and the front bear FR.PULL that many times (knob_strong), and so do the hooks between front and
    tray. A pull front is held by its click and its strip alone, with no more to spare than SOFTEST times with the softest strip: enough for a stack that is set down wrong once, not to carry it so."""
    out = {}
    with CF.side_by_side() as pool:
        strong = dict(zip(M.BAYS, pool.map(FR.knob_strong, M.BAYS)))
    for bay in M.BAYS:
        n = CR.heaviest(bay)[0] * G_N
        times = FR.PULL * OVER / n
        hooks = least_times(FR.hooks_strong(bay, n, F.AXIS[bay]))
        out[f"knob front, {bay}"] = need(min(times, hooks) >= OVER and least_times({k: v for k, v in strong[bay].items() if not k.startswith("held up")}) >= OVER, bay=bay, times=times, hooks=hooks) | {
            "weighs_n": round(n, 1), "bolts_bear_at_least_n": round(FR.PULL * OVER), "times": round(times, 1), "hooks_times": hooks}
        n = max(CR.load(c, "pull")[0] for c in map(M.caliber, M.CALIBERS) if c.bay == bay) * G_N
        click = {k: v["pull_n"] for k, v in FR.light_click(bay).items() if k != "in_its_room_mm3"}
        soft, firm = (FR.strip_drag(bay, mpa) for mpa in FR.SPONGE_MPA)
        out[f"pull front, {bay}"] = need((soft + click["+0.0"]) / n >= SOFTEST, bay=bay, weighs_n=round(n, 1), softest_strip_n=round(soft, 1), click_n=click["+0.0"], times=round((soft + click["+0.0"]) / n, 2),
                                         with_the_firmest=round((firm + click["+0.0"]) / n, 2), softest_and_a_thin_click=round((soft + click["-0.1"]) / n, 2))
    return out


# ---------------------------------------------------------------- the handle
def share_of(name, m, wide, step=0.6):
    """How much of a part's thickness is plastic, seen from above as it prints, its z running down to the bed: a function of points. Walls and solid layers whole, the infill as stiff as its density squared."""
    how, (a, b) = M.prints_as(name).profile, (m.bounding_box()[2], m.bounding_box()[5])
    n = round((b - a) / step)
    step = (b - a) / n
    cuts, near = [m.slice(a + (k + 0.5) * step) for k in range(n)], [math.ceil(v / step - 0.01) for v in how.faces]

    def much(points):
        out = np.zeros(len(points))
        for k, cs in enumerate(cuts):
            core = cs.offset(-how.wall)
            for other in cuts[max(0, k - near[0]):k] + cuts[k + 1:k + near[1] + 1]:
                core ^= other
            solid = inside(cs, points)
            hollow = inside(core, points) if near[1] <= k < n - near[0] and not core.is_empty() else np.zeros(len(points), bool)
            out += np.where(solid, np.where(hollow, (how.infill / 100) ** 2, 1.0), 0.0)
        return out * step / wide
    return much


def lip_shares(n, along=0.0):
    """N up on the front hook and on the rear one, of n in the middle of the opening, and so much more along y there: a lever's two ends."""
    front, back = (y - (B.HOOK[0] + B.HOOK_FILLET) / 2 for y in B.HOOK_Y)
    turns = along * (B.UNDER_IT + B.OPENING[1] + (B.LIP_T + B.HOOK_CLR[2])) / (back - front)       # a pull forward puts more on the front one
    return n * (back - B.HANDLE_Y) / (back - front) + turns, n * (B.HANDLE_Y - front) / (back - front) - turns


@functools.cache
def handle_pulled(fat=0.0):
    """The handle lifted with C.LIFT, seen from its side as it lies on the bed, every bit as thick as it prints: straight up, and TILT forward and back.
    {how: (hardest pull in the loop, in its hooks, where), MPa}. Four fingers push up under the bar, the cover's lips down on its hooks; what goes along y the necks hold, or the lock behind the front one."""
    m = CF.handle(fat).transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])                   # (y, z, x)
    wide = B.HANDLE[2]
    flat = Flat(m.project(), PIXEL, share_of("handle", m, wide), STANDS + B.HANDLE[1] / 2)
    cases = {"straight up": 0.0, "forward": 1.0, "back": -1.0}
    nx, nz = flat.full.shape
    loads = np.zeros((nx + 1, 2 * (nz + 1), len(cases)))
    under, lip = STANDS + B.UNDER_IT + B.OPENING[1] + fat, STANDS - B.LIP_T - B.HOOK_CLR[2] + 2 * fat

    def spread(k, way, y0, y1, z0, z1, n, below):
        """n on the plastic's edge between these places: on its lower side, its upper one, or, along y, on its front or its back."""
        i0, i1 = (max(0, round((y - flat.at[0]) / PIXEL)) for y in (y0, y1))
        j0, j1 = (max(0, round((z - flat.at[1]) / PIXEL)) for z in (z0, z1))
        full, spots = flat.full > 0, []
        if way:                                                      # up or down, all along
            for i in range(i0, i1):
                there = np.flatnonzero(full[i, j0:j1]) + j0
                spots += [(i, there[0] if below else there[-1] + 1)] if len(there) else []
        else:
            for j in range(j0, j1):
                there = np.flatnonzero(full[i0:i1, j]) + i0
                spots += [(there[0] if below else there[-1] + 1, j)] if len(there) else []
        need(len(spots) > 3, handle_is_pushed_nowhere=(y0, y1, z0, z1))
        for i, j in spots:
            loads[i, 2 * j + way, k] += n / len(spots) / wide
    for k, tilts in enumerate(cases.values()):
        up, aside = C.LIFT * math.cos(math.radians(TILT * abs(tilts))), C.LIFT * math.sin(math.radians(TILT)) * tilts
        spread(k, 1, B.HANDLE_Y - HAND_WIDE / 2, B.HANDLE_Y + HAND_WIDE / 2, under - 1, under + 6, up, True)
        for y, n in zip(B.HOOK_Y, lip_shares(up, aside)):
            spread(k, 1, y - B.HOOK[0] + 0.4, y - B.HOOK_FILLET, Z1, lip + 0.5, -n, False)
        if tilts:                                                    # the stack pulls the hand's own way back: the hand pushes the bar's middle, the cover holds the necks
            spread(k, 0, B.HANDLE_Y - 1.5, B.HANDLE_Y + 1.5, under + 0.5, under + 3, -aside, True)
            y = B.HOOK_Y[0] + (0 if tilts > 0 else B.HOOK[1])
            for front in B.HOOK_Y if tilts > 0 else B.HOOK_Y[:1]:
                spread(k, 0, front - 1, front + B.HOOK[1] + 2.5, STANDS - B.LIP_T + 1, STANDS - 0.3, aside / (2 if tilts > 0 else 1), tilts > 0)
    u, out = flat.moved(loads), {}
    zs = flat.at[1] + (np.arange(nz) + 0.5) * PIXEL
    for k, how in enumerate(cases):
        pulls = flat.pulls(u[..., k])
        i, j = np.unravel_index(np.nanargmax(pulls), pulls.shape)
        out[how] = float(np.nanmax(pulls[:, zs > STANDS + 1])), float(np.nanmax(pulls[:, zs < STANDS])), (round(float(flat.at[0] + (i + 0.5) * PIXEL), 1), round(float(zs[j] - STANDS), 1))
    return out


def brick_planes(much):
    """Where handle_lifted cuts its bricks, all of them so much longer: across, along and up in the cover, and the same in the handle, lifted until its hooks meet the cover's lips. Fine round the hooks."""
    (lip, neck), beside, left, right, rib = B.HOOK, B.HOOK_CLR[0], XC - B.HOOK_X, XC + B.HANDLE[2] / 2, B.rib()
    lips, up = STANDS - B.LIP_T, STANDS + B.HOOK_CLR[2]
    hook = [(left, 0.8), (left + 3.2, 1.6), (rib[0] - beside, 1.2), (rib[1] + beside, 1.6), (right - 3.4, 0.8), (right, 1)]
    wide = planes(hook, much)
    xs = planes([(X0 + 1, 6), (X0 + J.TAB_X, 6), (XC - 20, 3.5), (left - 1.6, 1.35), (left - beside, 1), *hook[:-1], (right, 1), (right + beside, 1.35), (right + 1.6, 3.5), (XC + 20, 6), (X1 - J.TAB_X, 6), (X1 - 1, 1)], much)
    near = [(-lip - 2.5, 1), (-lip - 0.5, 0.5), (-lip, 0.6), (-0.35, 0.35), (0, 1), (1.35, 2.2), (neck - 1.35, 1.35), (neck, 1.25), (neck + 3.65, 1), (neck + 5.65, 4)]
    ys = planes([(4.0, 5), (27.0, 4), *((y + by, step) for y in B.HOOK_Y for by, step in near), (DEPTH - 20, 5), (DEPTH - 4, 1)], much)
    zs = planes([(Z1, 0.8), (Z1 + 0.8, 1.2), (lips, 0.8), (lips + 0.8, 1.2)] + [(TOP, 1)] * (STANDS > TOP) + [(STANDS, 1)], much)
    high = planes([(Z1 + B.HOOK_LOW + B.HOOK_CLR[2], 1.2), (lips - 1, 0.5), (lips, 1), (STANDS, 2), (up + 1.35, 3.5), (up + B.UNDER_IT, 8), (up + B.UNDER_IT + B.OPENING[1], 4.3), (up + B.HANDLE[1], 1)], much)
    return (xs, ys, zs), (wide, ys[(ys >= 27.0) & (ys <= DEPTH - 20)], high)


def hooks_meet_lips(plate, grip, xs, ys):
    """The bricks' corners at which there is a hook with a lip over it: [(x, y, how high the hook is there, how high the lip's underside)]."""
    out, low = [], grip.trim_by_plane((0, 0, -1), 0.5 - STANDS)
    for y in (y for y in ys if any(f - B.HOOK[0] <= y + 1e-6 and y - 1e-6 <= f - B.HOOK_CLR[1] - B.HOOK_FILLET for f in B.HOOK_Y)):
        for x in xs:
            probe = block(max(x - 0.05, xs[0]), y - 0.05, min(x + 0.05, xs[-1]), y + 0.05, Z1 + 1, STANDS)
            under, over = low ^ probe, plate ^ probe.trim_by_plane((0, 0, 1), STANDS - B.LIP_T - 0.3)
            if under.volume() > 1e-3 and over.volume() > 1e-3:
                out.append((x, y, under.bounding_box()[5], over.bounding_box()[2]))
    return np.array(out).T


@functools.cache
def handle_lifted(fat=0.0, much=1.0):
    """C.LIFT at the handle, straight up and TILT off that to every side, and CARRIED_G: the real cover and the real handle as bricks (Printed) that only push on each other, where a hook meets a lip. The hand pushes under the bar, in the middle of the opening and HAND_WIDE along it; the
    tabs' middles hold the cover's sides down. So the cover bulges, as it does, and the hooks bear the more the nearer to their ends; that is why their tops are lower there (B.CROWN). Gives for each: how far the cover rises in its middle,
    how hard a lip is pressed, and how hard cover and hooks are pulled or pressed inside, along their layers and across them: the mean over BOX, in MPa, and where, from the middle, from the front, and over the frame's roof.
    Left out: that plastic gives for good, or slowly under a load that stays; friction; that the tabs give, and hold the cover's slope; that the necks push the cover aside or along; a hook that lies on its lip askew. The stiffness is a
    typical one, the infill's share of it assumed. With bricks 0.8 times as long what is hardest along the layers stays within a tenth, with bricks 1.3 times as long within an eighth."""
    grid, grid_h = brick_planes(much)
    plate, grip, lips, (lip, neck), right = CF.cover("handle", fat), CF.handle(fat), STANDS - B.LIP_T, B.HOOK, B.HANDLE[2] / 2
    x, y, under, over = hooks_meet_lips(plate, grip, grid_h[0], grid[1])
    apart = over - under
    cover_, handle_ = Printed("cover-handle", plate, grid, E_PETG), Printed("handle", grip.translate((0, 0, lips - under.max())), grid_h, E_PETG)
    # the tabs hold the cover down along their middles; one side also aside, and one end along
    for at_x in (X0 + J.TAB_X, X1 - J.TAB_X):
        i = cover_.near(0, at_x)
        for j in (j for j, v in enumerate(grid[1]) if any(t <= v <= t + J.TAB_L for t in J.TAB_Y)):
            k = next(k for k in range(len(grid[2])) if cover_.there[cover_.way(i, j, k, 2)])
            cover_.held += [(cover_.way(i, j, k, w), 1e8) for w in ((0, 2) if at_x < XC else (2,))]
    cover_.held.append((cover_.way(i, j, k, 1), 1e8))
    handle_.held = [((j, int(way)), 1e-3) for j in range(0, len(grid_h[1]), 6) for way in np.flatnonzero(handle_.there[j])[::29]]     # a hair's hold, or it could swing
    places = [tuple(np.array([part.way(part.near(0, a), part.near(1, b), part.near(2, lips), 2) for a, b in zip(x, y)]).T) for part in (cover_, handle_)]
    cases = {"straight up": (C.LIFT, 0, 0), "what may hang on it": (CARRIED_G * G_N, 0, 0)} | {how: (C.LIFT, *way) for how, way in ASIDE.items()}
    n, loads = len(x), [np.zeros((*part.there.shape, len(x) + len(cases) * k)) for k, part in enumerate((cover_, handle_))]
    for k in (0, 1):
        loads[k][(*places[k], range(n))] = 1.0
    bar, high = handle_.near(2, STANDS + B.HOOK_CLR[2] + B.UNDER_IT + B.OPENING[1]), [k for k, z in enumerate(grid_h[2]) if lips <= z <= STANDS]
    corners = [(i, j) for i in range(len(grid_h[0])) for j in range(len(grid_h[1]))]
    hand = [(i, j, bar) for i, j in corners if abs(grid_h[1][j] - B.HANDLE_Y) <= HAND_WIDE / 2 and abs(grid_h[0][i] - XC) <= right - B.HANDLE_SOFT]
    necks = [(i, j, k) for i, j in corners for k in high if any(f + 0.5 <= grid_h[1][j] <= f + neck - 0.5 for f in B.HOOK_Y)]
    for c, (much_n, *way) in enumerate(cases.values()):
        tilt = math.radians(TILT) if any(way) else 0.0
        for at_, sign in ((hand, 1), ([s for s in necks if way != [0, 1] or grid_h[1][s[1]] < B.HANDLE_Y], -1)):           # back, only the lock behind the front one holds it
            at_ = [s for s in at_ if handle_.there[handle_.way(*s, 2)]]
            for s in at_:
                for w, much_ in enumerate((*(math.sin(tilt) * v for v in way), math.cos(tilt) * (sign > 0))):
                    loads[1][(*handle_.way(*s, w), n + c)] += sign * much_n * much_ / len(at_)
    moves = [cover_.moved(loads[0]), handle_.moved(loads[1])]
    opens, away = moves[0][places[0]] + moves[1][places[1]][:, :n], moves[1][places[1]][:, n:]
    out = {}
    for c, how in enumerate(cases):
        push, _ = settle(opens, apart - apart.min() - away[:, c], range(n))
        gone = [moves[0] @ push, moves[1][..., n + c] - moves[1][..., :n] @ push]
        most = 0.0
        for front in (True, False):                                  # N on each mm of a lip, over BOX's width
            on = (y < B.HANDLE_Y) == front
            at_x = np.unique(x[on])
            mm = np.array([push[on & (x == a)].sum() for a in at_x]) / np.gradient(at_x)
            fine = np.arange(at_x[0], at_x[-1], 0.1)
            most = max(most, float(np.convolve(np.interp(fine, at_x, mm), np.ones(round(BOX[0] / 0.1)) * 0.1 / BOX[0], "valid").max()))
        now = {"rises_mm": round(float(gone[0][:, 2::3].max()), 2), "a_lip_n_a_mm": round(most, 1), "pressed": most / (lip - B.HOOK_CLR[1] - B.HOOK_FILLET)}
        for name, part, u, below in (("cover", cover_, gone[0], STANDS), ("hooks", handle_, gone[1], STANDS + B.HOOK_CLR[2] + 1.4)):
            for layers, (mpa, at_) in zip(("", ", across its layers"), part.hardest(u, BOX, (XC - 34, 27.0, Z1), (XC + 34, DEPTH - 20, below))):
                now[name + layers] = mpa, [round(at_[0] - XC, 1), round(at_[1], 1), round(at_[2] - Z1, 1)]
        out[how] = now
    return out


def handle_bears():
    """C.LIFT at the handle: as drawn OVER times over straight up and ASLANT times TILT off that, from a printer FAT thin ASLANT and THIN times. The loop is seen from its side (handle_pulled), the hooks and the cover as they
    bend together (handle_lifted). What may hang on it lifts the cover's middle by RISES at most. The lock takes all of what goes back along y."""
    out, aside = {}, C.LIFT * math.sin(math.radians(TILT))
    for name, fat, straight, aslant in (("as drawn", 0.0, OVER, ASLANT), ("from a thin printer", -FAT, ASLANT, THIN)):
        now = {}
        for how, (loop, hooks, where) in handle_pulled(fat).items():
            over = straight if how == "straight up" else aslant
            now[f"from its side, {how}"] = {"loop": bears("handle", loop, ALONG, over), "hooks": bears("handle's hooks", hooks, ALONG, over), "worst_at_y_and_over_the_cover": where}
        for how, found in handle_lifted(fat).items():
            over = aslant if how in ASIDE else straight
            now[how] = {k: found[k] for k in ("rises_mm", "a_lip_n_a_mm")} | {"lip, pressed": bears("cover's lip, pressed", found["pressed"], BEARING, over)}
            for part in ("cover", "hooks"):
                for layers, limit in (("", ALONG), (", across its layers", ACROSS)):
                    mpa, at_ = found[part + layers]
                    now[how][part + layers] = bears(f"{part}, {how}", mpa, limit, over) | {"at": at_}
        now["what may hang on it"] = need(now["what may hang on it"]["rises_mm"] <= RISES, **now["what may hang on it"])
        met = CF.handle(fat).translate((0, 0.8, 0)) ^ CF.lock(0.0, fat)
        face = met.rotate((90, 0, 0)).project().area()
        out[name] = now | {"lock": {"mm2": round(face, 1)} | bears("handle's lock", aside / face, BEARING, straight)}
    return out


def carries_200(w):
    """From the hand down, C.LIFT, three times CARRIED_G: the handle, the cover's lips and the cover, its tabs and those of the frame under it, which hold everything below them; and the clips, on what goes along y. The lowest tabs, a
    base's, hold only base and feet as a stack is carried, and yet they don't break under all of it. Aslant to any side no tab comes to more than the half that C.tabs_bear() and CF.covers_bear() try on one."""
    aside, high = C.LIFT * math.sin(math.radians(TILT)), B.SEAT_T + B.UNDER_IT + B.OPENING[1]
    long = J.TAB_Y[1] - J.TAB_Y[0]
    most = {"aside": C.tab_shares()["back"] + aside * high / (X1 - X0 - 2 * J.TAB_X) * C.tab_shares()["back"] / (C.LIFT / 2), "along": C.tab_shares()["back"] + aside * high / long / 2}
    need(max(most.values()) <= C.LIFT / 2 and aside <= C.PUSH, a_tab_n=most, clips_n=aside)
    tabs = C.tabs_bear()
    out = {"handle": handle_bears(), "cover": CF.covers_bear(), "tabs": {k: tabs[k] for k in ("back", "one takes half")}, "a_tab_aslant_n": {k: round(v, 1) for k, v in most.items()}, "along_y_n": round(aside, 1),
           "clips": C.clips_bear()["shared"]}
    return out | {"at_least_times": {k: round(least_times(v), 1) for k, v in out.items() if k in ("handle", "cover", "tabs", "clips")}, "a_base_hangs_n": round(float((w["base"][0] + w["feet"][False][0]) * G_N), 1)}


# ---------------------------------------------------------------- the tie
def tie_100(w):
    """TIE_N forward on the column's top. The cover pushes the pin's legs forward low down, the prongs' holes hold them higher up, also where the tie, and the pin with it, sits HIGHER than drawn. From the prongs it goes into the plate,
    which bends round its screws and leans on the wall with its upper edge. The screws are taken where the bracket makes it hardest for them: at the slots' upper ends. All OVER times over; one leg alone UNEVEN times. The cover's
    back rises as the column turns, but it doesn't lift the tongue (checks_frame.py, pin_first). What the screws and the wall hold is not in it: only what they are asked."""
    how, u = M.prints_as("tie").profile, B.PIN_AT[0]
    m, leg, cover_ = B.tie(), B.pin(), B.cover("plain")
    wall, half = DEPTH + B.TIE_GAP[0], TIE_N / 2
    low, lip = TOP - B.TIE_DEEP + B.PRONG[2], TOP - B.TIE_DEEP + B.PRONG[2] + B.PRONG[1]
    out = {}
    # a leg: as a bolt between two plates
    cs = leg.slice(low) ^ rect(XC, 0, X1, DEPTH)
    pin_how = M.prints_as("pin").profile
    _, i, e, _ = section(cs, pin_how, pin_how.wall, pin_how.face)
    into = low - B.PRONG[2] - max(Z1, leg.bounding_box()[2] + B.PIN_END[1])
    moment = half * (B.PRONG[1] + 2 * B.PRONG[2] + into) / 4
    need(into - HIGHER >= 0.5, leg_in_the_cover_mm=into)
    out["leg, tie higher"] = bears("pin's leg", half * (B.PRONG[1] + 2 * (B.PRONG[2] + HIGHER) + into - HIGHER) / 4 * e / i, ALONG)
    out["leg"] = bears("pin's leg", moment * e / i, ALONG) | {"shorn": bears("pin's leg, shorn", 1.5 * half / cs.area(), 0.6 * ALONG)}
    out["one leg takes all"] = bears("pin's one leg", 2 * moment * e / i, ALONG, C.UNEVEN)
    # its hole in the prong: the web before it, held at both ends; what is left beside it; pressed
    right = m ^ block(XC + u - B.PRONG[0] / 2, 0, XC + u + B.PRONG[0] / 2, wall - B.TIE_T[0], low, lip)
    cs = right.slice((low + lip) / 2)
    hole = sorted((c.bounds() for c in (cs.hull() - cs).decompose() if c.area() > 5), key=lambda b: b[1])
    webs = [b[1] - a[3] for a, b in zip(hole, hole[1:])] + [hole[0][1] - right.bounding_box()[1]]
    wide, web = hole[0][2] - hole[0][0], min(webs)
    out["web"] = {"mm": round(web, 2)} | bears("web before a hole", half * wide / 12 * 6 / (B.PRONG[1] * web ** 2), ALONG) | {"shorn": bears("web, shorn", 1.5 * half / (2 * web * B.PRONG[1]), 0.6 * ALONG)}
    out["pressed"] = bears("prong's hole", half / (B.PIN_LEG[0] * B.PRONG[1]), BEARING)
    net = min(across(right, q).area() for q in np.arange(right.bounding_box()[1] + 2, wall - B.TIE_T[0] - 0.1, 0.2))
    off = (B.PRONG[1] / 2) * 2 / 3                                   # the leg bears lower down in its hole than in the prong's middle: as in a triangle
    out["prong, across its layers"] = {"mm2": round(net, 1)} | bears("prong", half / net + half * off * 6 / (net * B.PRONG[1]), ACROSS)
    # the cover: pressed, and what is behind its hole
    floor = B.COVER_T - B.TIE_DEEP
    out["cover, pressed"] = bears("cover's hole", half / (B.PIN_LEG[0] * floor), BEARING)
    behind = cover_.slice(Z1 + floor / 2) ^ rect(XC + u - 0.05, B.PIN_AT[1], XC + u + 0.05, DEPTH)
    behind = behind.area() / 0.1
    out["cover, behind its hole"] = {"mm": round(behind, 1)} | bears("cover behind the pin", half * B.PIN_HOLE[0] / 8 * 6 / (floor * behind ** 2), ALONG) | {"shorn": bears("cover, shorn", 1.5 * half / (2 * behind * floor), 0.6 * ALONG)}
    # and the four tabs of the frame under it, whose front ends hold the cover back
    stands = last_free(-0.5, 2.0, lambda d: ov(B.frame(), cover_.translate((0, d, 0))) > TOUCH, 3)
    nose = ov(B.frame(), cover_.translate((0, stands + 0.05, 0))) / 0.05
    out["tabs' noses"] = {"mm2": round(nose, 1)} | bears("tabs' noses", TIE_N / (nose / 2), BEARING)               # as if two of them held it
    # the plate
    top, at_z = m.bounding_box()[5], (low + lip) / 2
    plate, screws = m ^ block(X0, wall - B.TIE_T[1], X1, wall, Z1, top), {}
    for name, up in (("in the middle", 0.0), ("at the top", B.SCREW_UP)):
        z_s = TOP + B.SCREW_AT[1] + up
        pulled_ = TIE_N * (top - 1 - at_z) / (top - 1 - z_s)
        worst_ = 0.0
        for z in np.arange(lip + 0.2, top - 1, 0.5):
            cs = plate.slice(z)
            _, i, e, _ = section(cs, how, how.wall, how.face)
            worst_ = max(worst_, (TIE_N * (z - at_z) if z < z_s else (pulled_ - TIE_N) * (top - 1 - z)) * e / i)
        screws[name] = {"each_screw_n": round(pulled_ / 2)} | bears("tie's plate", worst_, ALONG)
    out["plate, its screws in their slots"] = screws
    shaft, head, _ = CF.SCREW
    r, a = head / 2, B.SCREW_SLOT[0] / 2
    under = 2 * (r * r * math.acos(a / r) - a * math.sqrt(r * r - a * a))
    out["under a screw's head"] = {"mm2": round(under, 1)} | bears("under a screw's head", screws["at the top"]["each_screw_n"] / under, BEARING)
    return out


# ---------------------------------------------------------------- the feet, and a frame under two drawers that are out
def over_tail(n):
    """The base over a foot that carries n: the foot turns in its channel, up at the front, hardest at the very edge, where it pushes the channel's two slopes apart. The base there, seen from the front, lies under the frame's
    floor, which is taken as stiff: it can lift off that, but not go through. Seen so, slice by slice of the first 30 mm, where a clip's pocket thins the base. How hard: a straight line along the foot in its channel, n in all, that holds n at the tip."""
    long, arm, h = B.DOVE_L - B.TOE_OUT, -B.TIP_Y, 0.2
    m, how, most = B.base(), M.prints_as("base").profile, (0.0, 0.0)
    (x_low, z_low), (x_high, _) = B.CHANNEL[2:]
    middle, floor = X0 + B.FOOT_X, Z0 - B.BASE_T
    for y in (3.0, 12.0, 24.0):                                      # its front end, a clip's pocket, and where it hardly pushes any more
        hardest = n / long * (4 + 6 * arm / long - y * (6 + 12 * arm / long) / long)                       # N a mm of depth
        cs = across(m, y) ^ rect(X0, floor, XC, Z0)
        solid = C.filled(cs, how, True)
        flat = Flat(cs, h, lambda points: np.where(inside(solid, points), 1.0, (how.infill / 100) ** 2), Z0 - B.BASE_T / 2)
        nx, nz = flat.full.shape
        top = np.flatnonzero(flat.full[:, -1])
        loads = np.zeros((nx + 1, 2 * (nz + 1), len(top) + 1))       # the frame's floor, corner by corner, and last the foot, on each slope: half of it up, and as much aside
        loads[top, 2 * nz + 1, range(len(top))] = -1.0
        down = np.arange(x_high + h, x_low - h / 2, h)
        for side in (-1, 1):
            for x in down:
                i, j = round((middle + side * x - flat.at[0]) / h), round((floor + z_low + x_low - x - flat.at[1]) / h)
                loads[i, 2 * j:2 * j + 2, -1] += np.array([side, 1]) * hardest / 2 / len(down)
        u = flat.moved(loads)
        opens = -u[top, 2 * nz + 1]
        push, _ = settle(opens[:, :-1], opens[:, -1], range(len(top)))
        most = max(most, (float(np.nanmax(flat.pulls(u @ np.r_[push, 1.0]))), y))
    return {"hardest_n_a_mm": round(n / long * (4 + 6 * arm / long), 1), "weakest_at_y": most[1]} | bears("base over a foot", most[0], ALONG)


def feet_bear(w):
    """The heaviest column of COLUMN frames about to tip stands on its two feet, or, where the ground isn't level, on one. A foot is a beam then, held in the base from its front edge to the end of its thick part: every section
    of it, the finger's hollow with it; the channel's edges under its back end; the base over it; and the gate's faces with twice CF.FOOT_HOLDS on them, whose pull goes past an arm on the outer side."""
    how, m, n = M.prints_as("foot").profile, pulled(B.foot("left", False), B.TOE_OUT), column_n(w) / 2
    tip = B.RUBBER_Y - B.TOE_OUT
    last = B.DOVE_L - B.TOE_OUT
    under = n * -tip / (last - 5.0)                                  # its back end pushes down on the channel's edges, 10 mm of them
    worst_ = (0.0, 0.0)
    for y in np.arange(tip + 1, last - 5, 1.0):
        area, i, e, _ = section(across(m, y), how, how.wall, how.face)
        moment = n * (y - tip) if y < 0 else n * -tip * (1 - y / (last - 5))
        worst_ = max(worst_, (moment * e / i, float(y)))
    out = {"column": f"{COLUMN} frames, each with {heaviest_frame(w)[0]}", "column_n": round(2 * n), "on_a_foot_n": round(n, 1), "weakest_at_y": worst_[1], "foot": bears("foot", worst_[0], ALONG),
           "one foot takes all": bears("foot alone", 2 * worst_[0], ALONG, C.UNEVEN)}
    lip = B.LIP_H                                                    # the edge: so high at least where the slope ends, as a short beam from the side wall
    out["channel's edges"] = bears("channel's edges", under / 2 / (10.0 * lip) * 1.5, C.STRIPS) | {"n": round(under, 1)}
    out["base over a foot"] = over_tail(n)
    met = CF.base() ^ pulled(CF.foot(), B.TOE_OUT + 0.5)
    x0, _, _, x1, _, _ = (met ^ block(X0, 0, X0 + B.FOOT_X, 200, -50, 0)).bounding_box()
    lever, off = B.BUMP_Y - B.ARM[0], X0 + B.FOOT_X - B.ARM_X[1] + (B.ARM_X[1] - B.ARM_X[0]) / 2 - (x0 + x1) / 2
    s = np.linspace(0, B.ARM[1], 100)
    outward = float(((B.GATE_LEAN * (lever - s) - off) * (lever - s)).mean())
    face = CR.face(CF.base(), CF.foot(), B.TOE_OUT + 0.3)
    out["gate"] = need(outward > 0, turned_out=round(outward, 1)) | bears("gate", 2 * CF.FOOT_HOLDS / face, BEARING)
    return out


def channels_bear(w):
    """Two of the heaviest small drawers of a frame, both fully out, and the heaviest tall one: each hangs on the lower lips of its two channels, right behind the mouth, and pushes up at its runners' back ends. A lip holds that by
    itself (checks_rail.py, strong, with a hand on the drawer's front too). Here is what both do to a side of the frame, which is held by the floor and by the roof: so nowhere is there more of it
    than one drawer's whole share, even right beside its channel, over the depth that it has spread to there at 45 degrees."""
    out, how, m = {}, M.prints_as("frame").profile, B.frame()
    for bay in M.BAYS:
        a, b, *_ = CR.hangs(FULL, R.JOINT, 0.0, full=CR.heaviest(bay))["loads"]
        lever = (R.EDGE_X + R.RUN_X[0]) / 2 - (X0 + T / 2)
        for name, n, y in (("behind the mouth", a, MOUTH), ("at the runners' back ends", -b, R.RUN_Y[1] - R.JOINT - CR.CONTACT)):
            most = (0.0, 0.0)
            for z in np.arange(Z0 + T + 1, Z1 - T - 1, 1.0):
                near = min(abs(z - R.CHANNEL_MID - k * DRAWER_STEP) for k in range(M.BAYS[bay].drawers))
                part = m.slice(z) ^ rect(X0, max(0.0 if y == MOUTH else y - near, y - near), X0 + T, y + CR.CONTACT + near)
                _, i, e, _ = section(part.rotate(90), how, how.wall, how.wall)
                most = max(most, (n * lever * e / i, float(z)))
            out[f"{bay}, {name}"] = {"each_n": round(n, 1), "weakest_at_z": round(most[1], 1)} | bears("frame's side", most[0], ALONG)
    return out | {"channel's lip, with a hand on the drawer": CR.strong()["channel's lip"]}


def wall_checks(grams=None, tell=None) -> dict:
    """What a wall and a carried stack have to stand: raises AssertionError with the check's name and its numbers. grams: the slicer's, from build.py; see weights()."""
    w = weights(grams)
    checks = (carries_200, level, tips_back, knob_forgotten, face_down, tie_100, tied, free, opening, drawn_too, feet_bear, channels_bear)
    return run({f.__name__: functools.partial(f, w) for f in checks}, tell)

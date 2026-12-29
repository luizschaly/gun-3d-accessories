"""What a whole wall has to stand, and what a stack that is carried has to: checks.py runs them.

Everything but the feet is taken as stiff, and all of it at rest: nobody swings a stack or lets it drop. Assumed: a round's typical weight (calibers.json), rubber feet of a common size, the sponge strip's pressure and
the plastics' values (checks_shared.py), and, until build.py passes the slicer's grams, the weights of the parts, reckoned from their solids. What only a wall has, its screws and what they hold in, is in no sum here:
tie_100 tells how hard they are pulled. Left out, for they weigh little: foam pads, cords, rubber feet, clips.

A mix is what stands where in a column: in every frame two small drawers or a tall one, of any caliber, with either front and either kind of tray; and each of them full, or only its front
rows, or empty, or, where a drawer isn't out, not there at all. The worst of all mixes is looked for, not guessed.
"""
import functools
import math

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
from checks_shared import (ACROSS, ALONG, BEARING, E_PLA, FAT, Flat, OVER, TOUCH, across, bears, last_free, need, printed_g, pulled, run, section, settle, SLICER)

X0, Z0, X1, Z1 = J.X0, J.Z0, J.X1, J.Z1
TOP = Z1 + B.COVER_T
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
PIXEL, STRIP = 0.3, 0.25     # mm: the handle's, seen from the side, and across
HAND_WIDE = 80.0    # mm: the four fingers that lift it
BARELY = 5.0        # N: what a lighter pull forward at an open drawer tips stands, but only just: a hand that is taking out a round, or a drawer that meets its stop, may well pull as hard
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
    rounds = np.array([at(cal.round_g, y, cal.floor + cal.oal / 2) for _, y in holes])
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


@functools.cache
def ways(w, bay, fills="full", out=0.0):
    """What can stand in a bay with its drawer out so far, its runners as far forward as they go then: (what each is, their loads, one a row). fills: "full"; "or empty"; or "any", also with only so many of its front rows full."""
    says, loads = [], []
    rides = w["springs"] + moved(w["runners"], 0.0 if not out else R.runner_range(out)[1])
    for cid, kinds in w["drawers"].items():
        cal = M.caliber(cid)
        for (front, foam), (full, empty, beads, rounds) in kinds.items() if cal.bay == bay else ():
            name, ys = f"{cal.label} {front} front, {'foam' if foam else 'hole deck'}, ", np.unique(rounds[:, 1])
            some = {"full": full + beads + rounds.sum(0)} | ({"empty": empty} if fills != "full" else {})
            if fills == "any":
                some |= {f"{k} of {len(ys)} rows full": full + beads + rounds[rounds[:, 1] <= y].sum(0) for k, y in enumerate(ys[:-1], 1)}
            says += [name + fill for fill in some]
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


def hand_z(bay, n, k):
    """How high over the ground a hand pulls at the n-th drawer in the k-th frame from below."""
    return n * DRAWER_STEP + F.LIP[bay] + 2 - GROUND + k * OUT[2]


def worst(w, frames, out, line, lean, what="middle"):
    """The mix that does least against tipping over a line across the front, leaning so much: (its weight in g, how far its middle is behind that line, what is where). what: "middle", whose middle is furthest forward; "moment", that
    takes most to hold back; or "pull", which the lightest pull forward at an open drawer, the highest one, tips: that in N, instead of the weight. A middle is a sum over a sum, so what is worst in one place depends on the rest: it is
    looked for with the last middle taken off, until that stays."""
    one, by = out.startswith("one"), {"first": FIRST, "full": FULL}[out.split("-")[1]]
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
                inside_.append(("OUT: " if n in opened else "shut: ") + says[at_])
                load = load + loads[at_]
        return float(keeps(load)), load, "; ".join(inside_) or "nothing"

    def ways_in(k, open_):
        """What can be in that frame, with drawers out as asked, or all shut: [(bay, which are open, the worst of it)]."""
        return [(bay, o, frame_(k, bay, o)) for bay, b in M.BAYS.items() for o in (((),) if not open_ else [(n,) for n in range(b.drawers)] if one else [tuple(range(b.drawers))])]

    def least(open_):
        return [min((f for *_, f in ways_in(k, open_)), key=lambda f: f[0]) for k in range(frames)]

    def told(mix):
        return [f"frame {k + 1}: {m[2]}" for k, m in enumerate(mix)]

    if what == "pull":
        others, found = least(not one), []
        for there in range(frames):                                  # in this frame a hand pulls, at its highest drawer that is open
            for bay, open_, mine in ways_in(there, True):
                mix = others[:there] + [mine] + others[there + 1:]
                found.append((max(0.0, float(keeps(stand)) + sum(m[0] for m in mix)) * G_N / hand_z(bay, max(open_), there), told(mix)))
        return min(found, key=lambda f: f[0])
    for _ in range(30):
        shut, mix = least(False), least(True)
        if one:
            there = min(range(frames), key=lambda k: mix[k][0] - shut[k][0])
            mix = [mix[k] if k == there else shut[k] for k in range(frames)]
        load = stand + sum(m[1] for m in mix)
        spare = float((load[1] - lean * (load[2] - GROUND * load[0])) / load[0]) - line
        if what == "moment" or abs(spare - limit) < 1e-6:
            return float(load[0]), spare, told(mix)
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
        return {"spare_mm": round(spare, 1), "stands": spare > 0, "a_pull_tips_it_n": round(pull, 1), "column_g": round(grams), "mix": mix, "mix_for_a_pull": easiest}
    arm = TIE_Z - GROUND + (frames - 1) * OUT[2]
    grams, spare, mix = worst(w, frames, out, FEET_IN, TIE_PLAY / arm, "moment")
    hand = max(hand_z(bay, b.drawers - 1, frames - 1) for bay, b in M.BAYS.items())
    by_weight = max(0.0, -spare * grams * G_N / arm)
    holds = by_weight + PULL_N * hand / arm
    return {"spare_mm": round((TIE_N - holds) * arm / (grams * G_N), 1), "stands": holds <= TIE_N, "at_the_tie_n": round(by_weight, 1), "and_pulled_n": round(holds, 1), "column_g": round(grams), "mix": mix}


def in_words(now):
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
    out = {}
    for frames in range(1, COLUMN + 1):
        now = {how: tipping(w, frames, how, False) for how in OUTS}
        need(now["one-first"]["stands"] and (frames < 2 or now["one-full"]["stands"]), frames=frames, **now)
        out[f"{frames} frames"] = {how: in_words(v) for how, v in now.items()}
        if frames == 1:
            out["worst mixes"] = {how: v["mix"] for how, v in now.items()}
        out["worst mixes for a pull"] = {how: v["mix_for_a_pull"] for how, v in now.items() if v["stands"]}
    return out | {"it_leans_deg": round(math.degrees(math.atan(leans(w))), 2)}


# ---------------------------------------------------------------- a stack that is carried
def full_frames(w, fills="full"):
    """A full frame of any mix, or as ways() fills it: (what is in each, their loads, one a row)."""
    (a, small), (b, tall) = (ways(w, bay, fills) for bay in ("small", "tall"))
    two = small[:, None] + small[None] + np.array([0, 0, DRAWER_STEP]) * small[None, :, :1]
    return [f"{v}; over it {u}" for v in a for u in a] + b, w["frame"] + np.r_[w["divider"] + two.reshape(-1, 3), tall]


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


def level(w):
    """One or two full frames of any mix on the handle, their drawers shut, base and feet under them: they hang LEVEL aslant at most, from front to back. The hand is where it likes in the opening, so this is for one in
    its middle. And they weigh no more than CARRIED_G. Told: also with drawers that are empty."""
    grip, out = TOP + B.UNDER_IT + B.OPENING[1], {}
    for name, fills in (("full", "full"), ("told: full or empty", "or empty")):
        says, rows = full_frames(w, fills)
        for frames in range(1, B.HANDLE_FRAMES + 1):
            up = (frames - 1) * OUT[2]
            stand = w["base"] + w["feet"][False] + moved(w["cover-handle"], 0.0, up)
            loads = rows + stand if frames == 1 else (rows[:, None] + rows[None, :] + np.array([0, 0, OUT[2]]) * rows[None, :, :1] + stand).reshape(-1, 3)
            aslant = np.degrees(np.arctan2(loads[:, 1] / loads[:, 0] - B.HANDLE_Y, grip + up - loads[:, 2] / loads[:, 0]))
            k = int(np.abs(aslant).argmax())
            now = {"aslant_deg": [round(float(aslant.min()), 2), round(float(aslant.max()), 2)], "weighs_g": [round(float(v)) for v in (loads[:, 0].min(), loads[:, 0].max())],
                   "worst": says[k] if frames == 1 else [says[k // len(rows)], says[k % len(rows)]]}
            out[f"{name}, {frames}"] = now if fills != "full" else need(np.abs(aslant).max() <= LEVEL and heaviest(w, frames, "cover-handle") <= CARRIED_G, frames=frames, heaviest_g=round(heaviest(w, frames, "cover-handle")), **now)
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
    flat = Flat(m.project(), PIXEL, share_of("handle", m, wide), TOP + B.HANDLE[1] / 2)
    cases = {"straight up": 0.0, "forward": 1.0, "back": -1.0}
    nx, nz = flat.full.shape
    loads = np.zeros((nx + 1, 2 * (nz + 1), len(cases)))
    under, lip = TOP + B.UNDER_IT + B.OPENING[1] + fat, TOP - B.LIP_T - B.HOOK_CLR[2] + 2 * fat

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
                spread(k, 0, front - 1, front + B.HOOK[1] + 2.5, TOP - B.LIP_T + 1, TOP - 0.3, aside / (2 if tilts > 0 else 1), tilts > 0)
    u, out = flat.moved(loads), {}
    zs = flat.at[1] + (np.arange(nz) + 0.5) * PIXEL
    for k, how in enumerate(cases):
        pulls = flat.pulls(u[..., k])
        i, j = np.unravel_index(np.nanargmax(pulls), pulls.shape)
        out[how] = float(np.nanmax(pulls[:, zs > TOP + 1])), float(np.nanmax(pulls[:, zs < TOP])), (round(float(flat.at[0] + (i + 0.5) * PIXEL), 1), round(float(zs[j] - TOP), 1))
    return out


@functools.cache
def handle_lips(fat=0.0):
    """What of the cover's lips the handle's hooks lie under, once it is lifted: {hook: (how far back they lie under it in each STRIP across, [(x from the middle, mm), ...]; how thick the lip is over that; how far
    the middle of what they push on is from the lip's root)}."""
    plate, m, out = CF.cover("handle", fat), CF.handle(fat), {}
    up = last_free(0.0, 2.0, lambda d: ov(plate, m.translate((0, 0, d))) > TOUCH, 3)
    met = plate ^ m.translate((0, 0, up + 0.05))
    for name, y in zip(("front", "rear"), B.HOOK_Y):
        flat = (met ^ block(X0, y - 8, X1, y + 1, Z1, TOP - 1)).project()
        a, b, c, d = flat.bounds()
        xs = np.arange(a + STRIP / 2, c, STRIP)
        reach = [(flat ^ rect(x - STRIP / 2, b - 1, x + STRIP / 2, d + 1)).area() / STRIP for x in xs]
        x, y = xs[int(np.argmax(reach))], (b + d) / 2
        thick_ = (plate ^ block(x - 0.05, y - 0.05, x + 0.05, y + 0.05, Z1, TOP + 1)).volume() / 0.01
        root = last_free(0.0, 9.0, lambda d: ov(plate, block(x - 0.05, y - d, x + 0.05, y, Z1 + 3, Z1 + 3.1)) > 1e-6)
        out[name] = np.c_[xs - XC, reach], thick_, root
    return out


def leaned(strips, aside):
    """How the hooks' lips share a lift whose line crosses them so far beside the handle's middle, on the side where that is worse: they only push, and one that is moved further pushes harder, but they stay in one plane. So many
    times as hard as if all of them had it alike the hardest strip has it. The line has to go well within the lips, or the handle would turn until its foot stood on the cover, and hang by their ends."""
    x, much = strips.T
    much, most = much / much.max(), 0.0
    for line in (aside, -aside):
        reach = float((x * math.copysign(1, line)).max())
        need(abs(line) <= reach - 1.0, hooks_reach_mm=reach, the_lift_goes_by_at_mm=round(abs(line), 1))
        on = np.ones(len(x), bool)
        while True:                                                  # those that would have to pull let go
            k = much * on
            push = (np.c_[np.ones(len(x)), x] @ np.linalg.solve([[k.sum(), k @ x], [k @ x, k @ x ** 2]], [1.0, line])) * on
            if (push >= 0).all():
                break
            on &= push > 0
        most = max(most, float(push.max()))
    return most * float(much.sum())


def handle_bears():
    """C.LIFT at the handle, straight up and TILT off it any way: OVER times over straight up, ASLANT times aslant, and ASLANT times from a printer FAT thin. Seen from the side the handle is bent (handle_pulled). Pulled
    aside, the lift's line goes by the hooks' middle where it crosses their lips, and those on that side take the more of it, the outermost most (leaned)."""
    out = {}
    up, aside = (C.LIFT * f(math.radians(TILT)) for f in (math.cos, math.sin))
    for name, fat, straight in (("as drawn", 0.0, OVER), ("from a thin printer", -FAT, ASLANT)):
        now, pulls, lips = {}, handle_pulled(fat), handle_lips(fat)
        for how, (loop, hooks, where) in pulls.items():
            over = straight if how == "straight up" else ASLANT
            now[how] = {"loop": bears("handle", loop, ALONG, over), "hooks": bears("handle's hooks", hooks, ALONG, over), "worst_at_y_and_over_the_cover": where}
        off = aside / up * (B.UNDER_IT + B.OPENING[1] + B.LIP_T)
        now["aside"] = {"goes_by_the_middle_at_mm": round(off, 1), "the_lips_reach_mm": [round(float(v), 1) for v in lips["front"][0][[0, -1], 0]]}
        # the cover's lips, bent up from their root by a strip of the hook's, as if the strips beside it, the ends and the rib between didn't help
        for (hook, (strips, thick_, root)), n in zip(lips.items(), lip_shares(C.LIFT)):
            sharper = leaned(strips, off) * up / C.LIFT
            mm = n / (strips[:, 1] / strips[:, 1].max()).sum() / STRIP                        # N on each mm across, straight up
            now["aside"][f"{hook} hook"] = {"times_as_hard": round(sharper, 2)} | bears("handle's hooks, aside", pulls["straight up"][1] * sharper, ALONG, ASLANT)
            for how, harder, over in (("straight up", 1.0, straight), ("aside", sharper, ASLANT)):
                now[how][f"cover's lip, {hook}"] = {"n_a_mm": round(mm * harder, 1), "thick_mm": round(thick_, 2), "bent": bears("cover's lip", mm * harder * root * 6 / thick_ ** 2, ALONG, over),
                                                    "pressed": bears("cover's lip, pressed", mm * harder / strips[:, 1].max(), BEARING, over), "shorn": bears("cover's lip, shorn", 1.5 * mm * harder / thick_, 0.6 * ALONG, over)}
        out[name] = now
    # the lock: all of what goes back along y
    face = (CF.handle().translate((0, 0.8, 0)) ^ CF.lock()).rotate((90, 0, 0)).project().area()
    out["lock"] = {"mm2": round(face, 1)} | bears("handle's lock", aside / face, BEARING)
    return out


def carries_200(w):
    """From the hand down, C.LIFT, three times CARRIED_G: the handle, the cover's lips and the cover, its tabs and those of the frame under it, which hold everything below them; and the clips, on what goes along y. The lowest tabs, a
    base's, hold only base and feet as a stack is carried, and yet they don't break under all of it. Aslant to any side no tab comes to more than the half that C.tabs_bear() and CF.covers_bear() try on one."""
    aside, high = C.LIFT * math.sin(math.radians(TILT)), B.COVER_T + B.UNDER_IT + B.OPENING[1]
    long = J.TAB_Y[1] - J.TAB_Y[0]
    most = {"aside": C.tab_shares()["back"] + aside * high / (X1 - X0 - 2 * J.TAB_X) * C.tab_shares()["back"] / (C.LIFT / 2), "along": C.tab_shares()["back"] + aside * high / long / 2}
    need(max(most.values()) <= C.LIFT / 2 and aside <= C.PUSH, a_tab_n=most, clips_n=aside)
    tabs = C.tabs_bear()
    out = {"handle": handle_bears(), "cover": CF.covers_bear(), "tabs": {k: tabs[k] for k in ("back", "one takes half")}, "a_tab_aslant_n": {k: round(v, 1) for k, v in most.items()}, "along_y_n": round(aside, 1),
           "clips": C.clips_bear()["shared"]}
    return out | {"at_least_times": {k: round(least_times(v), 1) for k, v in out.items() if k in ("handle", "cover", "tabs", "clips")}, "a_base_hangs_n": round(float((w["base"][0] + w["feet"][False][0]) * G_N), 1)}


# ---------------------------------------------------------------- the tie
def tie_100(w):
    """TIE_N forward on the column's top. The cover pushes the pin's legs forward low down, the prongs' holes hold them higher up, also where the tie, and the pin with it, sits HIGHER than drawn. From the prongs it goes into the plate, which
    bends round its screws and leans on the wall with its upper edge. The screws are taken where the bracket makes it hardest for them: at the slots' upper ends. All OVER times over; one leg alone UNEVEN times. The cover's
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
    floor, which is taken as stiff: it can lift off that, but not go through. Seen so, slice by slice of the first 30 mm, where a clip's pocket thins the base, with v12's sum for how hard."""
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
    checks = (carries_200, level, knob_forgotten, face_down, tie_100, tied, free, feet_bear, channels_bear)
    return run({f.__name__: functools.partial(f, w) for f in checks}, tell)

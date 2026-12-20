"""Split trays: a tray cut across the middle so it prints on a 180 x 180 mm bed, the halves joined by slide-lock hooks
(prototype S1-D).

    cd products/cartridge-inserts
    python3 generator/split.py                 # the current trays, every caliber
    python3 generator/split.py 22-lr           # one or more calibers

The tray is cut at y = 125 mm, in the middle of the centre cassette band, where there are no holes. Each half has one
L-shaped hook in its bottom 7 mm; the other half has a tunnel for it, roofed over above 7 mm. Put the halves end to
end 13 mm out of line, push them together, then slide them into line: each hook runs along its tunnel, ends under a
tongue of the other half, and a 0.3 mm bump under the hook clicks into a dip. Locked in every direction.

Where the tray is the same turned 180 degrees about its centre (holes, notches, pins), both halves are one part,
printed twice. Otherwise (.357 Magnum, .308 Win) the front and back halves are two files, with the same joint.

How a half is made: the tray is rebuilt with no core pockets within 9 mm of the joint, and with the caliber name in
the centre pocket twice, small, once on each side of the joint (one reads from each end). In each height band the
front half owns a plan region: everything in front of the joint plus its hook, less the room the other half's hook
needs to slide. Both halves shrink by half of CLR, so every sliding face has CLR between them.

Writes models/v10/<caliber>/<caliber>_insert-half.stl (or _insert-half-front/-back.stl) and the "split" entry of each
caliber in config.json; keeps the slicer estimates already there. build_foam.py uses the same code for the foam deck.
"""
import json
import sys
from pathlib import Path

from manifold3d import CrossSection, JoinType

import build as B
import geometry as G
from geometry import W, PLA, add, circle, cut_from_top, ext, grams, rect, refresh_viewer, save

REPO = Path(__file__).resolve().parent.parent
Y0 = 125.0              # the cut, half way along the 250 mm tray
CLR = 0.15              # clearance between sliding faces, sideways and in height (for a 0.4 mm nozzle; untested)
LOCK_Z = 7.0            # the hooks stay under this height; above it the other half roofs them over
DX = 13.0               # how far the halves start out of line before sliding together
BAND = 8.0              # no core pockets within BAND + 1.2 mm of the joint
DESIGN = "S1-D slide-lock hooks"
ASSEMBLY = (f"Put the two halves end to end, {DX:g} mm out of line, push them together, then slide them into line "
            "until the bump clicks. To separate, slide them back.")
HALF = CrossSection.square((140, 160)).translate((-30, Y0 - 160))     # plan: everything in front of the joint


def rot2(cs):
    return cs.rotate(180).translate((W, 2 * Y0))


def rot3(m):
    return m.rotate((0, 0, 180)).translate((W, 2 * Y0, 0))


# ---------------------------------------------------------------- the joint
def joint():
    """Plan regions the front half owns, per height band: [(z0, z1, region)]."""
    stem, arm = rect(32, Y0 - 1, 36, Y0 + 6), rect(36, Y0 + 3, 48, Y0 + 6)
    bump = circle(0.6, 45.5, Y0 + 3 - 0.3, 32)                       # 0.3 mm under the hook arm: the click
    hook = stem + arm + bump
    sweep = rect(32 - DX, Y0 - 0.5, 36, Y0 + 6) + rect(36 - DX, Y0 + 3, 48, Y0 + 6) + bump   # room the other hook slides in
    low = (HALF - rot2(sweep)) + hook
    return [(-1, LOCK_Z, low), (LOCK_Z, 200, HALF)]


def cut(T, slabs, back=False):
    """One half of tray T: the front half, or (back=True) the back half from the turned regions."""
    mine = (lambda o: rot2(o)) if back else (lambda o: o)
    other = (lambda o: o) if back else (lambda o: rot2(o))
    half = T ^ add([ext(mine(o).offset(-CLR / 2, JoinType.Miter), z0, z1) for z0, z1, o in slabs])
    # height clearance where the other half's region changes from one band to the next
    return half - add([ext(other(o).offset(CLR / 2, JoinType.Miter), z0 - CLR / 2, z1 + CLR / 2) for z0, z1, o in slabs])


# ---------------------------------------------------------------- the tray to cut
def solid_band(d):
    """The core pockets, none near the joint."""
    band2d = rect(-5, Y0 - BAND - 1.2, W + 5, Y0 + BAND + 1.2)
    m, pocket = G.core_pocket(d)
    return m - ext(band2d, -5, 200), pocket - band2d


def two_labels(d):
    """The caliber name small, in the front part of the centre pocket, and again turned in the back part."""
    lab = d.notes["label"]
    b = lab.bounds()
    y_lo = B.bands(d)["centre"][2] - B.POCKET_CLR                  # front edge of the centre pocket
    room = Y0 - y_lo - 3.6                                         # 1.8 mm clear of the pocket edge and of the joint
    s = min(1.0, room / (b[3] - b[1]), (W - 30) / (b[2] - b[0]))
    small = lab.translate((-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)).scale((s, s)).translate((W / 2, (y_lo + Y0) / 2))
    return small + rot2(small)


def split_body(d):
    """The tray to cut: the joint band solid, the caliber name twice, small."""
    d.extra = [d.extra[0], cut_from_top(two_labels(d), d.H - B.POCKET_D, B.TEXT_D)] + d.extra[2:]
    return G.make_tray_body(d, core=solid_band)


def tray_for_split(c, wrap=None):
    """B.parts(c) with the tray to cut. wrap: a further tray builder wrapper (the foam deck's recess)."""
    return B.parts(c, body=wrap(split_body) if wrap else split_body)


def same_turned(p):
    """True when holes, pins and notches are the same turned 180 degrees about the tray's centre."""
    key = lambda pts: sorted((round(x, 2), round(y, 2)) for x, y in pts)
    d = p["d"]
    holes = key(d.holes) == key([(W - x, 2 * Y0 - y) for x, y in d.holes])
    notches = (d.notches ^ rot2(d.notches)).area() > d.notches.area() - 0.5
    return holes and notches


# ---------------------------------------------------------------- build and check
def split_caliber(p, extra_check=None):
    """Cut the tray of parts p (from tray_for_split) in two and check the result. Returns halves and facts."""
    T, cal = p["tray"], p["cal"]
    slabs = joint()
    front = cut(T, slabs)
    same = same_turned(p)
    back = rot3(front) if same else cut(T, slabs, back=True)
    both = front + back
    facts = {"same_half": same}
    for nm, h in (("front", front), ("back", back)):
        n = len(h.decompose())
        assert n == 1, (cal["id"], nm, n)
        b = h.bounding_box()
        assert b[3] - b[0] <= 180 and b[4] - b[1] <= 180, (cal["id"], nm, b)
        facts[nm] = {"size_mm": [round(b[3] - b[0], 1), round(b[4] - b[1], 1), round(b[5] - b[2], 2)], "mass_g": grams(h, PLA)}
    over = (front ^ back).volume()
    assert over < 0.05, (cal["id"], "halves overlap", over)
    clashes, bosses_ok, _ = B.check({**p, "tray": both})
    assert not clashes and bosses_ok, (cal["id"], clashes, bosses_ok)
    pins = add([ext(circle(1.85, x, y), 0.01, 3.99) for x, y in p["tray_pins"] + p["pins_cen"]])
    assert (both ^ pins).volume() < 0.05, (cal["id"], "pin holes")
    # the cassettes stand on the deck as on the full tray: the assembled top matches the full tray's within the gaps
    if extra_check:
        extra_check(both)
    facts["gap_mm3"] = round(((T - both) ^ ext(rect(-5, Y0 - 12, W + 5, Y0 + 12), -1, 200)).volume(), 1)
    return front, back, facts


def write(c, front, back, facts, folder, rel, old=None, stem="insert"):
    """Write the half STL file(s) and return the caliber's "split" entry (keeping old slicer estimates). stem: the
    tray's file name after the caliber ("insert", the foam deck's "insert-foam")."""
    cid = c["id"]
    if facts["same_half"]:
        names = {"half": f"{cid}_{stem}-half.stl"}
        assert save(front, folder / names["half"]) == 0
        for stale in ("front", "back"):
            (folder / f"{cid}_{stem}-half-{stale}.stl").unlink(missing_ok=True)
    else:
        names = {"front": f"{cid}_{stem}-half-front.stl", "back": f"{cid}_{stem}-half-back.stl"}
        assert save(front, folder / names["front"]) == save(back, folder / names["back"]) == 0
        (folder / f"{cid}_{stem}-half.stl").unlink(missing_ok=True)
    f, b = facts["front"], facts["back"]
    entry = {
        "design": DESIGN,
        "same_half": facts["same_half"],
        "files": {k: rel(v) for k, v in names.items()},
        "turn_about": [W / 2, Y0],
        "cut_at_y": Y0,
        "size_mm": f["size_mm"],
        "mass_g": {"half": f["mass_g"]} if facts["same_half"] else {"front": f["mass_g"], "back": b["mass_g"]},
        "clearance": CLR,
        "assembly": ASSEMBLY,
        "joining": [[DX, 22.0, 0.0], [DX, 0.0, 0.0], [0.0, 0.0, 0.0]],   # the second half's moves, apart to joined (viewer animation)
        "note": ("Both halves are the same part: print it twice and turn the second copy round." if facts["same_half"] else
                 "This tray isn't the same turned round, so the front and back halves are two files; the joint is the same."),
    }
    if old and old.get("print_estimate"):
        entry["print_estimate"] = old["print_estimate"]
    return entry


def main(only):
    cfg = B.load_config()
    for c in cfg["versions"][B.VERSION]["calibers"]:
        if only and c["id"] not in only:
            continue
        p = tray_for_split(c)
        front, back, facts = split_caliber(p)
        folder = REPO / "models" / B.VERSION / c["id"]
        c["split"] = write(c, front, back, facts, folder, lambda n: f"models/{B.VERSION}/{c['id']}/{n}", c.get("split"))
        print(c["id"], json.dumps(facts), flush=True)
    B.write_config(cfg)


if __name__ == "__main__":
    main(sys.argv[1:])
    refresh_viewer()

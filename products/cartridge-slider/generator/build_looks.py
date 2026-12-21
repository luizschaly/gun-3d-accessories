"""Prototype C5: five looks for the v7 slider. Writes prototype/c5/<caliber>/<look>/ for 9mm Luger (half height) and
.308 Winchester (full height).

    python3 products/cartridge-slider/generator/build_looks.py

Only the outside changes: the sealing front's face gets new artwork and the sleeve's long sides a texture. The box, the
joint, the seat lock, the cap click, the drawer and every fit are v7's: each look's front is v7's front with cuts in its
face, each sleeve v7's sleeve with cuts in its sides, and the checks below prove the cuts stay clear of every working
feature. The drawer, foam strip and silica cassette in the views are the product's own files.

Two depths on the face: DEEP (0.6 mm) shows the second filament (the filament change at Z 0.6, the front printing face
down), SHALLOW (0.4 mm) stays in the first colour as a tonal texture.
"""
import json
import math
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import slider as C                                                   # noqa: E402
import importlib.util                                                # noqa: E402
_spec = importlib.util.spec_from_file_location("slider_build", HERE / "build.py")   # not the inserts' build.py
B = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(B)
from slider import G, add, along_x, along_y, poly, rect, save  # noqa: E402

PROD = C.PROD
OUT = PROD / "prototype" / "c5"
CALS = ("9mm-luger", "308-win")
DEEP, SHALLOW = 0.6, 0.4
MARGIN = 3.0                 # artwork this far in from the face's edges
SANS, SERIF, MONO = "DejaVu Sans:bold", "DejaVu Serif:bold", "DejaVu Sans Mono:bold"
C_SLEEVE, C_DRAWER = "#7E8A94", "#3E6FB0"


# ---------------------------------------------------------------- the face and its keep-outs
class Face:
    """The front's face in (x, z): its outline, the finger pull and the lock strip, and the room left for artwork."""

    def __init__(self, box):
        self.box = box
        self.ws, self.hs, self.fl = C.WS, box.hs, box.floor
        self.a, self.b, self.zl, self.lab = box.layout()
        self.hw = box.pull_hw() if hasattr(box, "pull_hw") else min(C.PULL[2] / 2, C.WD / 4 - C.HOOK[0] / 2 - C.BARB - 1.0 - C.PULL_WALL)
        self.cs = G.chamfer_rect(C.WS, self.hs, C.CH) ^ rect(-1, self.fl, C.WS + 1, self.hs + 1)
        x0, x1 = box.strip_x()
        self.pull = rect(C.WS / 2 - self.hw, self.a, C.WS / 2 + self.hw, self.b)
        self.strip = rect(x0 - 1.0, self.fl - 1, x1, self.fl + C.STRIP[1] + C.STRIP[2])
        self.room = self.cs.offset(-MARGIN, G.JoinType.Miter) - self.pull.offset(1.5, G.JoinType.Miter) - self.strip.offset(1.5, G.JoinType.Miter)
        self.n = len(C.holes())
        self.wl, self.wr = MARGIN, C.WS / 2 - self.hw - 3.0          # the left wing's x span (the right one mirrors it)

    def mirror(self, cs):
        return cs.mirror((1, 0)).translate((self.ws, 0))

    def cut(self, front, deep, shallow):
        """front minus the artwork: deep and shallow cross-sections, clipped to the room for artwork."""
        yf = -C.POCKET - C.FACE_T
        out = front
        for cs, d in ((shallow, SHALLOW), (deep, DEEP)):
            if cs is not None and not cs.is_empty():
                out = out - along_y(cs ^ self.room, yf - 1, yf + d)
        return out


def text(s, cap, font=MONO, max_w=None, x=0.0, z=0.0, align="c"):
    t = G.text2d(s, cap, font=font, max_w=max_w)
    b = t.bounds()
    dx = {"c": 0.0, "l": -b[0], "r": -b[2]}[align]
    return t.translate((x + dx, z))


def stencil(t, cap, z, gap=0.7):
    """Stencil bridges: a horizontal band through the letters' middle stays uncut."""
    return t - rect(-1, z - gap / 2, 1000, z + gap / 2)


def stripes(region, w, pitch, angle=45.0):
    """Parallel bands w wide every pitch, at angle, clipped to region."""
    b = region.bounds()
    cx, cz, r = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, math.hypot(b[2] - b[0], b[3] - b[1])
    k = int(r / pitch) + 1
    bands = G.union([rect(-r, i * pitch - w / 2, r, i * pitch + w / 2) for i in range(-k, k + 1)])
    return bands.rotate(angle).translate((cx, cz)) ^ region


def hex_field(region, af, wall, rot=0.0):
    """Hexagonal cells af across flats with walls `wall` thick, the whole cells inside region."""
    b = region.bounds()
    p = af + wall
    out = []
    j = 0
    z = b[1]
    while z < b[3] + p:
        x = b[0] + (p / 2 if j % 2 else 0.0)
        while x < b[2] + p:
            h = G.hexagon(af, x, z, rot)
            if (h - region).is_empty():
                out.append((x, z, h))
            x += p
        z += p * math.sqrt(3) / 2
        j += 1
    return out


def ring(r_out, w, x, z):
    return G.circle(r_out, x, z) - G.circle(r_out - w, x, z)


def frame(cs, inset, w):
    return cs.offset(-inset, G.JoinType.Miter) - cs.offset(-inset - w, G.JoinType.Miter)


# ---------------------------------------------------------------- the sleeve's sides
def side_band(box):
    """Where the sleeve's long sides can take a texture: along y between the joint's front and back rail pieces (and
    behind the fit test's piece), up the side in runs clear of each side joint. Returns (y0, y1, [(z0, z1), ...])."""
    y_r = -C.POCKET + 1.0 + C.J_CLR
    y_f = box.ls - 1.0 - C.J_CAP[1] - C.CAP_FINGER[0]
    y0, y1 = max(y_r + C.J_SEG, C.FIT_L) + 6.0, y_f - 1.0 - C.J_SEG - 6.0
    zb = [C.CH + 1.5]
    for zc in box.side_zs(box.hm / 2, C.J[2] / 2 + C.J_CLR + 2.0):
        zb += [zc - C.J[2] / 2 - C.J_CLR - 1.5, zc + C.J[2] / 2 + C.J_CLR + 1.5]
    zb.append(box.hs - C.CH - 1.5)
    return y0, y1, [(zb[i], zb[i + 1]) for i in range(0, len(zb), 2) if zb[i + 1] - zb[i] > 3.0]


def on_sides(cs, d):
    """A (y, z) cross-section cut d deep into both long faces of the sleeve."""
    return add([along_x(cs, C.WS - d, C.WS + 1), along_x(cs, -C.EDGE - 1, -C.EDGE + d)])


def side_region(box, pad=0.0):
    y0, y1, runs = side_band(box)
    return G.union([rect(y0 + pad, z0 + pad, y1 - pad, z1 - pad) for z0, z1 in runs])


# ---------------------------------------------------------------- the five looks
def look_stencil(f):
    """A: ammo crate. A frame round the face, the caliber in stencil letters, crate bracing on the left wing and the
    count stencilled on the right."""
    deep = frame(f.cs, MARGIN, 0.8) - f.strip.offset(1.5, G.JoinType.Miter)
    t = text(C.INS["label"], f.lab, MONO, max_w=f.ws - 20, x=f.ws / 2, z=f.zl)
    deep += stencil(t, f.lab, f.zl)
    xr0, xr1 = f.ws - f.wr, f.ws - f.wl - 2.0
    xm, zm = (xr0 + xr1) / 2, (f.fl + MARGIN + 0.8 + f.zl - f.lab / 2 - 1.5) / 2 + 1.0
    cnt = text(str(f.n), 9.0, MONO, max_w=xr1 - xr0 - 4, x=xm, z=zm + 2.6)
    deep += stencil(cnt, 9.0, zm + 2.6) + text("RDS", 3.2, MONO, x=xm, z=zm - 5.0)
    # the left wing: a braced crate panel, tonal
    p = rect(f.wl + 2.0, f.fl + MARGIN + 2.0, f.wr, f.zl - f.lab / 2 - 1.5)
    pb = p.bounds()
    brace = G.union([poly([(pb[0], pb[1]), (pb[0] + 1.6, pb[1]), (pb[2], pb[3] - 1.6 * (pb[3] - pb[1]) / (pb[2] - pb[0]) * 0 - 0.0), (pb[2] - 1.6, pb[3])]),
                     poly([(pb[0], pb[3]), (pb[0] + 1.6, pb[3]), (pb[2], pb[1]), (pb[2] - 1.6, pb[1])])])
    shallow = frame(p, 0, 1.2) + (brace ^ p)
    side = G.union([frame(rect(y0, z0, y1, z1), 0, 1.2) for y0, y1, runs in [side_band(f.box)] for z0, z1 in runs])
    return deep, shallow, on_sides(side, SHALLOW), "Stencil"


def look_headstamp(f):
    """B: headstamp. A cartridge's head on the left wing (rim, extractor groove, primer, the caliber stamped round it),
    the caliber in serif letters, the count on the right."""
    deep = text(C.INS["label"], f.lab, SERIF, max_w=f.ws - 24, x=f.ws / 2, z=f.zl)
    tb = deep.bounds()
    lo, hi = f.fl + MARGIN, f.hs - C.CH - MARGIN
    if tb[0] - 2.0 < f.wr:                                   # the name reaches over the wings: they go under it
        hi = f.zl - f.lab / 2 - 1.5
    R = min((hi - lo) / 2, (f.wr - f.wl) / 2 - 0.5, 15.0)
    cx, cz = f.wl + 1.0 + R, (lo + hi) / 2
    deep += ring(R, 1.0, cx, cz) + ring(R * 0.34, 0.8, cx, cz)
    shallow = ring(R - 1.9, 0.8, cx, cz) + G.circle(R * 0.34 - 1.6, cx, cz)
    rs = (R * 0.34 + R - 1.9 - 0.8) / 2                      # the stamp's radius, between the primer and the groove
    cap = min(3.0, (R - 1.9 - 0.8 - R * 0.34) * 0.7)
    for s, a in ((C.INS["label"].split()[0], 90.0), (str(f.n), -90.0)):
        deep += text(s, cap, SANS, max_w=1.3 * rs, x=cx, z=cz + rs * math.sin(math.radians(a)))
    xr0, xr1 = f.ws - f.wr, f.ws - f.wl
    xm, big = (xr0 + xr1) / 2, min(11.0, (hi - lo) * 0.45)
    deep += text(str(f.n), big, SERIF, max_w=xr1 - xr0 - 4, x=xm, z=cz + 2.5)
    deep += text("ROUNDS", 2.8, SANS, x=xm, z=cz + 2.5 - big / 2 - 3.0)
    y0, y1, runs = side_band(f.box)
    dots = [G.circle(1.4, y, (z0 + z1) / 2) for z0, z1 in runs for y in (y0 + 3, y0 + 9, y1 - 9, y1 - 3)]
    lines = [rect(y0 + 13, (z0 + z1) / 2 - 0.5, y1 - 13, (z0 + z1) / 2 + 0.5) for z0, z1 in runs]
    return deep, shallow, on_sides(G.union(dots + lines), SHALLOW), "Headstamp"


def look_hexfield(f):
    """C: hex field. The cartridge inserts' hexagons tile the whole face, a clean hexagon-ended plate carries the
    caliber and count, and the outer columns of cells take the second colour."""
    zl, lab = f.zl, f.lab
    t = text(f"{C.INS['label']} · {f.n}", lab - 1.0, MONO, max_w=f.ws - 34)
    tb = t.bounds()
    w, h = (tb[2] - tb[0]) / 2 + 3.0, lab / 2 + 1.8
    e = h * math.tan(math.radians(30))
    plate = poly([(f.ws / 2 - w - e, zl), (f.ws / 2 - w, zl - h), (f.ws / 2 + w, zl - h), (f.ws / 2 + w + e, zl), (f.ws / 2 + w, zl + h), (f.ws / 2 - w, zl + h)])
    deep = frame(plate, 0, 0.9) + t.translate((f.ws / 2, zl))
    keep = plate.offset(1.2, G.JoinType.Miter) + f.pull.offset(2.6, G.JoinType.Miter) + f.strip.offset(2.6, G.JoinType.Miter)
    region = f.cs.offset(-MARGIN, G.JoinType.Miter) - keep
    cells = hex_field(region, 4.4, 1.2)
    xs = sorted({round(x, 2) for x, _, _ in cells})
    outer = set(xs[:2] + xs[-2:])
    deep += G.union([h for x, _, h in cells if round(x, 2) in outer])
    shallow = G.union([h for x, _, h in cells if round(x, 2) not in outer])
    sc = hex_field(side_region(f.box, 0.6), 4.4, 1.2, rot=30.0)
    return deep, shallow, on_sides(G.union([h for _, _, h in sc]), SHALLOW), "Hex field"


def look_band(f):
    """D: band. Swiss-style type: the caliber big and left-aligned, the count big and right-aligned, a rule under them
    across the face, the full name and "rounds" small under the rule."""
    rule_z = f.b + 2.6
    top = f.hs - C.CH - MARGIN
    cap = min(14.0, top - rule_z - 3.2)
    zc = rule_z + 2.2 + cap / 2
    x0, x1 = MARGIN + 3.0, f.ws - MARGIN - 3.0
    cnt = text(str(f.n), cap, SANS, x=x1, z=zc, align="r")
    cw = cnt.bounds()[2] - cnt.bounds()[0]
    name = text(C.INS["label"], cap, SANS, max_w=x1 - x0 - cw - 8.0, x=x0, z=zc, align="l")
    deep = name + cnt + rect(x0, rule_z - 0.6, x1, rule_z + 0.6)
    tall = f.a - f.fl - MARGIN > 10.0                        # room under the pull: the small type goes there
    zs, mw = (f.a - 4.0, f.ws / 2 - x0 - 3.0) if tall else ((f.a + f.b) / 2, f.wr - x0)
    deep += (text(C.INS["name"], 3.5, SANS, max_w=mw, x=x0, z=zs, align="l")
             + text("ROUNDS", 3.5, SANS, max_w=mw, x=x1, z=zs, align="r"))
    shallow = G.CrossSection()
    y0, y1, runs = side_band(f.box)
    z0, z1 = runs[-1]
    side = rect(y0, (z0 + z1) / 2 - 0.6, y1, (z0 + z1) / 2 + 0.6)
    return deep, shallow, on_sides(side, DEEP), "Band"


def look_chevron(f):
    """E: hazard chevrons. Diagonal stripes at both ends of the face, the caliber bold in the clear middle, arrowheads
    pointing in at the finger pull, diagonal grip grooves on the sleeve's sides."""
    end = 17.0
    lz, hz = f.fl + MARGIN, f.hs - C.CH - MARGIN
    left = rect(MARGIN, lz, MARGIN + end, hz)
    right = f.mirror(left)
    deep = stripes(left, 2.6, 5.4, 45.0) + stripes(right, 2.6, 5.4, -45.0)
    xm0, xm1 = MARGIN + end + 2.5, f.ws - MARGIN - end - 2.5
    lo = f.strip.bounds()[3] + 2.0
    if f.a - 1.5 - lo > 12.0:                                # a tall box: the count big under the pull
        deep += text(C.INS["label"], f.lab, MONO, max_w=xm1 - xm0 - 2, x=f.ws / 2, z=f.zl)
        deep += text(f"{f.n} RDS", 6.0, MONO, max_w=xm1 - xm0 - 4, x=f.ws / 2, z=(lo + f.a - 1.5) / 2)
    else:                                                    # the count raised after the caliber
        cnt = text(str(f.n), f.lab * 0.5, SANS)
        cw = cnt.bounds()[2] - cnt.bounds()[0]
        t = text(C.INS["label"], f.lab, MONO, max_w=xm1 - xm0 - 2 * (cw + 1.5) - 2)
        tw = t.bounds()[2] - t.bounds()[0]
        deep += t.translate((f.ws / 2, f.zl)) + cnt.translate((f.ws / 2 + tw / 2 + 1.5 + cw / 2, f.zl + f.lab * 0.25))
    zc, s = (f.a + f.b) / 2, 3.0
    xl = f.ws / 2 - f.hw - 2.2
    arrow_l = poly([(xl - 2 * s, zc + s), (xl - 2 * s + 1.4, zc + s), (xl, zc), (xl - 2 * s + 1.4, zc - s), (xl - 2 * s, zc - s), (xl - 1.4, zc)])
    deep += arrow_l + f.mirror(arrow_l)
    shallow = frame(rect(xm0 - 1.0, lz, xm1 + 1.0, hz), 0, 0.8)
    sr = side_region(f.box, 0.4)
    grip = stripes(sr, 1.4, 4.0, 60.0)
    return deep, shallow, on_sides(grip, SHALLOW), "Chevron"


LOOKS = [("a", "stencil", look_stencil), ("b", "headstamp", look_headstamp), ("c", "hexfield", look_hexfield),
         ("d", "band", look_band), ("e", "chevron", look_chevron)]


# ---------------------------------------------------------------- checks and output
def plain_front(box):
    """v7's sealing front with a blank face: v7's own label left off, the looks engrave their own."""
    def face(self):
        cs = G.chamfer_rect(C.WS, self.hs, C.CH) ^ rect(-1, self.floor, C.WS + 1, self.hs + 1)
        return G.prism(cs, 0, C.FACE_T, top=("chamfer", 0.6)).rotate((90, 0, 0)).translate((0, -C.POCKET, 0))
    orig, C.Box.face = C.Box.face, face
    try:
        front, _ = box.make_front()
    finally:
        C.Box.face = orig
    return front


def keep_clear(box):
    """Every working feature the sleeve's side cuts must not touch, grown 1 mm."""
    rails, chans, _ = box.joint(C.J_CLR + 1.0)
    cuts, tongues, dimples = box.seat()
    return rails + chans + cuts + tongues + dimples


def main():
    reports, made = {}, {}
    for cid in CALS:
        C.set_caliber(cid)
        box, S, D, rep = C.build()
        cb, cl, cp, gel_g = B.cassette(box, D, rep)
        clear = keep_clear(box)
        blank = plain_front(box)
        assert C.components(blank) == 1 and abs((blank ^ box.front).volume() - box.front.volume()) < 50.0
        fl = box.floor
        v7 = PROD / "models" / "v7" / cid
        for code, slug, fn in LOOKS:
            f = Face(box)
            deep, shallow, side, title = fn(f)
            front = f.cut(blank, deep, shallow)
            sleeve = S - side
            assert C.components(front) == 1 and C.components(sleeve) == 1, (cid, slug)
            touch = round((side ^ clear).volume(), 4)
            assert touch == 0, (cid, slug, touch)
            r = {"face_cut_mm3": round(blank.volume() - front.volume(), 1),
                 "side_cut_mm3": round(S.volume() - sleeve.volume(), 1),
                 "side_cut_touches_joint_or_seat_mm3": touch,
                 "front_g": C.grams(front, C.PLA), "sleeve_g": C.grams(sleeve, C.PLA)}
            mdir = OUT / cid / f"{code}-{slug}"
            for p in mdir.rglob("*") if mdir.exists() else []:
                if p.is_file():
                    p.unlink()
            st = f"{cid}_c5-{code}"
            save(C.stand_pose(sleeve, box.ls), mdir / f"{st}_sleeve.stl")
            save(C.front_print(front), mdir / f"{st}_sealing-front.stl")
            save(front, mdir / "_assembly" / f"{st}_sealing-front.stl", rest=False)
            reports[f"{cid}/{code}-{slug}"] = r
            made[(cid, code)] = dict(dir=mdir, st=st, title=title, slug=slug, doc=fn.__doc__, box=box, fl=fl,
                                     sl_y=round(S.bounding_box()[1], 2), d_z=round(D.bounding_box()[2] - fl, 2),
                                     cas_z=round(cb.bounding_box()[2] - fl, 2), lid_z=round(cl.bounding_box()[2] - fl, 2),
                                     v7=v7, hs=box.hs, name=C.INS["name"], label=C.INS["label"], n=len(C.holes()), r=r)
            print(cid, slug, json.dumps(r), flush=True)
    for (cid, code), m in made.items():
        write_model(m, cid, code, made)
    (OUT / "checks.json").write_text(json.dumps(reports, indent=1) + "\n")


def box_items(m, x=0.0, z=0.0, base=None, extras=True):
    """One shut box at (x, z) in a view: sleeve, drawer, front, (strip, cassette and lid)."""
    base = base or m["dir"]
    fl = m["fl"]
    p = lambda q: str(Path(os.path.relpath(q, base)))
    cid = m["dir"].parent.name
    items = [dict(file=p(m["dir"] / f"{m['st']}_sleeve.stl"), name="Sleeve", color=C_SLEEVE, at=[x, m["sl_y"], z - fl], stand=True),
             dict(file=p(m["v7"] / f"{cid}_drawer.stl"), name="Drawer (v7)", color=C_DRAWER, at=[x, 0, z + m["d_z"]]),
             dict(file=p(m["dir"] / "_assembly" / f"{m['st']}_sealing-front.stl"), name="Sealing front", color=C.C_FRONT, at=[x, 0, z - fl])]
    if extras:
        items += [dict(file=p(m["v7"] / "_assembly" / f"{cid}_foam-strip.stl"), name="Foam strip", color=C.C_STRIP, at=[x, 0, z - fl]),
                  dict(file=p(m["v7"] / "_assembly" / f"{cid}_silica-cassette.stl"), name="Silica cassette", color="#E3A33B", at=[x, 0, z + m["cas_z"]]),
                  dict(file=p(m["v7"] / f"{cid}_silica-cassette-lid.stl"), name="Silica cassette lid", color="#C98A2A", at=[x, 0, z + m["lid_z"]], flip=True)]
    for i in items:
        i["at"] = [round(v, 3) for v in i["at"]]
    return items


def write_model(m, cid, code, made):
    half = made[("9mm-luger", code)]
    if cid == "9mm-luger":
        wall = box_items(m, 0, 0, extras=False) + box_items(m, C.MW, 0, extras=False) + box_items(m, 0, m["hs"], extras=False) + box_items(m, C.MW, m["hs"], extras=False)
        wdesc = "A 2 × 2 wall of this look: what a wall shows is the fronts."
    else:
        wall = (box_items(m, 0, 0, extras=False) + box_items(half, C.MW, 0, base=m["dir"], extras=False)
                + box_items(half, C.MW, half["hs"], base=m["dir"], extras=False))
        wdesc = "A .308 box and two 9mm Luger boxes beside it, all in this look: a full-height and two half-height fronts together."
    doc = " ".join(m["doc"].split())
    lead, _, rest = doc.partition(". ")
    r = m["r"]
    model = {
        "code": f"C5-{code.upper()}",
        "name": f"{m['title']}, {m['name']}",
        "status": "concept",
        "summary": rest,
        "specs": {
            "Look": rest,
            "Colours": "Cuts 0.6 mm deep in the face show the second filament (change at Z 0.6, the front prints face down); 0.4 mm cuts stay in the first colour as texture.",
            "Box": "v7's box, unchanged: the sleeve and front are v7's with cuts in the face and the long sides only. "
                   f"The side cuts stay at least 1 mm clear of the joint and the seat lock (checked: {r['side_cut_touches_joint_or_seat_mm3']} mm³).",
            "Weight": f"front {r['front_g']} g, sleeve {r['sleeve_g']} g PLA, solid ({r['face_cut_mm3']} and {r['side_cut_mm3']} mm³ cut away)",
        },
        "caliber": cid,
        "parts": [dict(file=f"{m['st']}_sleeve.stl", name="Sleeve (prints standing on its closed end)", color=C_SLEEVE),
                  dict(file=f"{m['st']}_sealing-front.stl", name="Sealing front (prints face down)", color=C.C_FRONT)],
        "views": {
            "front": {"name": "Front", "description": "The sealing front as it sits on the box.",
                      "items": [box_items(m, extras=False)[2]]},
            "shut": {"name": "Shut", "description": "The box shut: sleeve, v7 drawer, the front, foam strip and silica cassette.",
                     "items": box_items(m)},
            "wall": {"name": "Wall", "description": wdesc, "items": wall},
        },
    }
    (m["dir"] / "model.json").write_text(json.dumps(model, indent=1) + "\n")


if __name__ == "__main__":
    main()

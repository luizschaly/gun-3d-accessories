"""Prototype C3: one stacking joint on all four faces, and five drawers that open from the front only (9mm Luger).

    cd products/cartridge-slider
    python3 generator/build_c3.py

Boxes in a wall touch on every side, so nothing may need a hand at a box's sides. C3 changes two things on the
product's box (cartridge slider v6), and keeps the rest (hole block, floor rails, sealing front with its foam strip,
silica bay, module size):

The joint (all five): a low dovetail, the same profile on every face. Two rails stand on the roof and one on the right
side (two on a full-height box), and matching channels are cut into the floor and the left side; a box slides on from
the front onto the one below and the one to its left, and stops with the fronts in line (the channels are closed at
the front). The sleeve is the module's full width (its left wall takes the 3.5 mm the product's channel block stood
out), so boxes meet flat on all four sides; the product's roof ribs, floor grooves, side rail, channel block and wall
flutes are gone. Side joints sit in the middle of each half-height step of the module, so a full-height box joins two
half-height ones beside it.

The drawers: the product holds its drawer shut with two arms in the drawer's sides whose bumps click into the sleeve
walls. C3 has nothing at the sides; each concept holds and opens the drawer at the front or the middle:
  A  centre click: a spring arm on the sealing front reaches over the drawer's plate; its bump clicks into a groove
     across the roof. The product's finger pull.
  B  snap lock: A, plus a spring strip in the face's bottom edge whose tooth drops into a hole in a sill under the
     face: it latches by itself when you shut the drawer; lift the strip to open.
  C  stay-open: A, plus a full-height rear wall on the drawer with two spring bumps running in roof grooves: the drawer
     stops at full extension, held level; pull harder to take it out.
  D  front service: A, plus two arms behind the drawer that carry the silica cassette: it comes out with the drawer and
     lifts off, so the box stays in the wall.
  E  wide pull: A, with the front's hooks moved to its ends and a finger pull twice as wide.

Every number marked "assumption" is an engineering choice, not a tested one. Writes prototype/c3/ (not part of
tools/build_all.py: an iteration is a snapshot).
"""
import json
import math
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build as SB                                                   # noqa: E402  (the slider product's builder)
import slider as C                                                   # noqa: E402
from slider import F, G, PLA, add, ext, grams, poly, rect, save, along_x, along_y, mirror_box   # noqa: E402
from common import JoinType, Manifold                                # noqa: E402

CID = "9mm-luger"
OUT = C.PROD / "prototype" / "c3"
PROD_REL = "../../../../models/v6/9mm-luger/"            # the product's files, from a model folder
C.set_caliber(CID)
C.BAY = SB.SILICA_T + SB.SILICA_CLR

# ---------------------------------------------------------------- the joint (assumptions; the same on every face)
J = (1.3, 4.5, 6.5)     # rail: height, neck (at the face), tip. Low: the floor under it is only 2.8 mm
J_CLR = 0.2             # rail to channel, all round (as the product's side joint)
J_SEG = 30.0            # the rails in two pieces this long, at the front and the back (less to slide)
Q = C.DOVE_Q            # the sleeve reaches this much further left than the product's: its channel block's width
P = C.WS + Q            # the module's width (95.355): boxes this far apart, sides touching
JX = (-Q + P / 4, -Q + 3 * P / 4)                    # roof rails and floor channels, a quarter of the module in

# ---------------------------------------------------------------- A: the centre click (assumptions)
ARM = (10.0, 1.4)       # the spring arm on the front: wide, thick
BUMP_H = 0.6            # its bump: 45 degree flanks, 0.8 top; stands 0.3 into the roof while it slides
ROOF_CLR = 0.3          # the arm's riser to the roof
GROOVE_CLR = 0.15       # the roof groove round the bump
# ---------------------------------------------------------------- B: the snap lock (assumptions)
SILL_CLR = 0.3          # the face's bottom edge over the sill
STRIP = (26.0, 1.4, 1.9)  # the spring strip in the face's bottom edge: long, tall; the slot over it (its lift)
TOOTH = (4.0, 1.1)      # the strip's tooth: wide, into the sill hole
# ---------------------------------------------------------------- C: stay-open (assumptions)
RW = 1.6                # the drawer's rear wall
SPRING = (24.0, 1.0, 0.9)   # the stop springs: bridge length, beam thickness, slot under it
STOP_H = 0.8            # the stop bump on each spring (a 45 degree ridge); 0.5 into the roof outside its groove
STOP_GD = 0.65          # the roof groove it runs in
# ---------------------------------------------------------------- D: front service (assumptions)
CAS_CLR = 0.3           # cassette to the carrier arms
RIB = (0.6, 3.0, 0.2)   # cassette ribs into the arms' slots: out, wide, clearance
# ---------------------------------------------------------------- E: the wide pull
HOOK_IN = 9.0           # hooks this far in from the drawer's sides
WIDE_PULL = 62.0

C_LATCH, C_CAS_D = "#3E4A54", SB.C_CAS
TAN = math.tan(math.radians(22.5))


def module_h(box):
    return box.hs * 2 ** box.module_h


# ---------------------------------------------------------------- the joint
def joint(hs, ls):
    """Rails (roof, right side) and channels (floor, left side) for a sleeve hs tall and ls long (body from -POCKET).
    One profile: (u across, v out of the face). Channels are the rail grown J_CLR all round, closed at the front by a 45
    degree end (the sleeve prints standing on its closed end), open at the back with a 0.5 mm flare; rails in two
    J_SEG pieces with 45 degree ends. Returns (rails, channels, side joint heights)."""
    h, n, t = J
    c = J_CLR
    rail_uv = [(-n / 2, -0.01), (n / 2, -0.01), (t / 2, h), (-t / 2, h)]
    root_uv = [(-n / 2, -0.01), (n / 2, -0.01), (n / 2, 0.01), (-n / 2, 0.01)]
    slit_uv = [(-n / 2 - c, -1.0), (n / 2 + c, -1.0), (n / 2 + c, 0.01), (-n / 2 - c, 0.01)]
    hm = module_h(BOX) / 2                                 # a half-height step
    zs = [hm / 2 + k * hm for k in range(4) if hm / 2 + k * hm + t / 2 + c + 2.0 < hs]
    y_c = -C.POCKET + 1.0                                  # the channels' closed ends
    y_r = y_c + c                                          # the rails' fronts: on the channels' ends, fronts in line
    y_end = ls - 1.0

    def seg(prof, root, y0, y1):
        return (Manifold.batch_hull([along_y(root, y0, y0 + 0.01), along_y(prof, y0 + h, y0 + h + 0.01)]) + along_y(prof, y0 + h, y1 - h)
                + Manifold.batch_hull([along_y(prof, y1 - h - 0.01, y1 - h), along_y(root, y1 - 0.01, y1)]))

    def rail(m):
        prof, root = poly([m(*p) for p in rail_uv]), poly([m(*p) for p in root_uv])
        return seg(prof, root, y_r, y_r + J_SEG) + seg(prof, root, y_end - J_SEG, y_end)

    def channel(m):
        cav = poly([m(*p) for p in rail_uv]).offset(c, JoinType.Miter) + poly([m(*p) for p in slit_uv])
        slit = poly([m(*p) for p in slit_uv])
        return (Manifold.batch_hull([along_y(slit, y_c, y_c + 0.01), along_y(cav, y_c + h + c, y_c + h + c + 0.01)])
                + along_y(cav, y_c + h + c, ls + 1)
                + Manifold.batch_hull([along_y(cav, ls - 0.6, ls - 0.59), along_y(cav.offset(0.5, JoinType.Miter), ls + 0.01, ls + 1)]))
    rails = [rail(lambda u, v, xc=xc: (xc + u, hs + v)) for xc in JX] + [rail(lambda u, v, zc=zc: (C.WS + v, zc + u)) for zc in zs]
    chans = [channel(lambda u, v, xc=xc: (xc + u, v)) for xc in JX] + [channel(lambda u, v, zc=zc: (-Q + v, zc + u)) for zc in zs]
    return add(rails), add(chans), zs


# ---------------------------------------------------------------- the box
class C3Box(C.Box):
    hook_xs = (C.X0 + C.WD / 4, C.X0 + C.WD * 3 / 4)
    pull_w = C.PULL[2]
    flexed = False      # the front with its springs flexed (arm down, strip up): for the slide checks
    lock = False        # B: the snap lock

    def zr(self):
        return self.floor + self.hin                       # the roof's underside

    def outline(self):
        return G.chamfer_rect(P, self.hs, C.CH, -Q, 0)

    def sleeve(self):
        """The product's sleeve as wide as the module (no flutes, ribs, grooves or side joint), with the C3 joint, the
        roof groove for A's click, and (B) the sill with the lock's hole."""
        hs, ls, fl = self.hs, self.ls, self.floor
        body = along_y(self.outline(), 0, ls) - along_y(rect(C.WALL, fl, C.WS - C.WALL, fl + self.hin), -1, ls - C.WALL)
        body -= self.roof_label()
        body += along_y(self.outline() - self.bore(), -C.POCKET, 0.5)
        body -= self.lead_in()
        if self.lock:
            body += self.sill()
        rails, chans, _ = joint(hs, ls)
        return body + self.rails() + rails - chans - self.click_groove()

    # -- A: the centre click ------------------------------------------------------------------
    def arm_y(self):
        """Along y: the skirt's end (the arm's slope starts), the slope's top, the bump's centre, the arm's end."""
        zt = self.zr() - C.GAP - C.SKIRT - 0.3              # the arm's top under the skirt's top wall
        y1 = C.SKIRT_END
        y2 = y1 + (self.zr() - ROOF_CLR - zt)               # 45 degrees up to the roof
        yb = y2 + 1.0 + 0.2
        return zt, y1, y2, yb, yb + 1.2

    def bump_cs(self):
        _, _, _, yb, _ = self.arm_y()
        z = self.zr() - ROOF_CLR
        return poly([(yb - 1.0, z - 0.01), (yb + 1.0, z - 0.01), (yb + 0.4, z + BUMP_H), (yb - 0.4, z + BUMP_H)])

    def arm(self):
        """The spring arm (assembled): from the front's face along the skirt's top wall, 45 degrees up behind the skirt
        to the roof, with a bump on its end. All along y, so it prints standing on the face (the front prints face
        down)."""
        zt, y1, y2, yb, ye = self.arm_y()
        T, s = ARM[1], ARM[1] * TAN
        z3 = self.zr() - ROOF_CLR
        cs = poly([(-C.POCKET - 0.01, zt), (y1, zt), (y2, z3), (ye, z3), (ye, z3 - T), (y2 + s, z3 - T), (y1 + s, zt - T),
                   (-C.POCKET - 0.01, zt - T)]) + self.bump_cs()
        xc = C.WS / 2
        return along_x(cs, xc - ARM[0] / 2, xc + ARM[0] / 2)

    def click_groove(self):
        xc = C.WS / 2
        return along_x(self.bump_cs().offset(GROOVE_CLR, JoinType.Miter), xc - ARM[0] / 2 - 0.3, xc + ARM[0] / 2 + 0.3)

    def arm_notch(self):
        """The slot in the drawer's plate the arm's end goes through, deep enough for the arm flexed."""
        a = self.arm() ^ ext(rect(-200, -C.PLATE - 0.6, 400, 0.6), -10, 200)
        zn = a.bounding_box()[2] - 0.35 - 0.3
        assert zn > self.floor + C.HD + 1.0, zn
        xc = C.WS / 2
        return ext(rect(xc - ARM[0] / 2 - 0.4, -C.PLATE - 1, xc + ARM[0] / 2 + 0.4, 0.01), zn, self.zr() + 1)

    # -- B: the snap lock --------------------------------------------------------------------
    def sill(self):
        """A sill under the front's face (the sleeve's floor carried forward to the face's front), SILL_CLR under it,
        with the lock's hole behind a 1 mm lip."""
        y0 = -C.POCKET - C.FACE_T
        cs = self.outline() ^ rect(0, -1, C.WS, self.floor - SILL_CLR)
        return along_y(cs, y0, -C.POCKET + 0.01) - self.sill_hole()

    def strip_x(self):
        xc = C.WS / 2
        return xc - STRIP[0] / 2, xc + STRIP[0] / 2         # free end, root

    def tooth_cs(self):
        """The tooth in (y, z): a square front face (it holds), a 45 degree back (the sill's edge lifts it on the way in)."""
        fl = self.floor
        zb = fl - SILL_CLR - TOOTH[1]                         # its bottom, TOOTH[1] under the sill's top
        st = fl - SILL_CLR
        return poly([(-15.2, fl + 0.01), (-14.05, fl + 0.01), (-14.05, st + 0.0), (-14.05 - (st - zb), zb), (-15.2, zb)])

    def tooth(self):
        x0, _ = self.strip_x()
        return along_x(self.tooth_cs(), x0 + 1.5, x0 + 1.5 + TOOTH[0])

    def sill_hole(self):
        x0, _ = self.strip_x()
        fl = self.floor
        zb = fl - SILL_CLR - TOOTH[1]
        return ext(rect(x0 + 1.5 - 0.3, -15.4, x0 + 1.5 + TOOTH[0] + 0.3, -13.9), zb - 0.3, fl + 1)

    def strip_cuts(self):
        """Frees the strip from the face: a slot over it, one at its free end and a gap behind it (to the skirt). All in
        front of the skirt's bottom wall, so the seal stays closed."""
        x0, x1 = self.strip_x()
        fl = self.floor
        _, sh, sg = STRIP
        top = fl + sh + sg
        assert top < fl + C.GAP + C.SKIRT - 0.05, top       # under the inside of the skirt: the face stays closed
        yf, yb = -C.POCKET - C.FACE_T - 1, -C.POCKET
        return add([along_y(rect(x0 - 1.0, fl + sh, x1, top), yf, yb),
                    along_y(rect(x0 - 1.0, fl - 0.01, x0, top), yf, yb),
                    along_y(rect(x0 - 1.0, fl - 0.01, x1, fl + sh + 0.01), -14.3, yb)])

    def latch(self):
        """The strip and its tooth (assembled), with a 1.2 mm thumb chamfer under the strip's free end."""
        x0, x1 = self.strip_x()
        fl, sh = self.floor, STRIP[1]
        yf = -C.POCKET - C.FACE_T
        s = along_y(rect(x0, fl, x1 + 0.5, fl + sh), yf, -14.3)
        thumb = along_x(poly([(yf - 1, fl - 1), (yf + 1.2, fl - 1), (yf - 1, fl + 1.2)]), x0 - 1, x0 + 6)
        return s + self.tooth() - thumb

    def latch_lift(self):
        """How far the strip's free end lifts for the whole tooth to clear the sill (cantilever shape, root at x1)."""
        x0, x1 = self.strip_x()
        L = x1 - x0
        a = x1 - (x0 + 1.5 + TOOTH[0])                    # the tooth's edge nearest the root
        need = TOOTH[1] + 0.1
        return need * (L ** 2 * (3 * L - L)) / (a ** 2 * (3 * L - a))

    # -- E: the hooks anywhere, the pull as wide as they let it -------------------------------
    def hooks(self):
        fl, c, (t, h) = self.floor, C.HOOK_CLR, C.HOOK
        z0 = fl + C.HD + 1.0
        z1 = z0 + h
        assert z1 + c < fl + self.hin - C.GAP - C.SKIRT - 0.5, (C.CID, z1)
        out, slots = [], []
        for g, s in ((self.hook_xs[0], -1), (self.hook_xs[1], 1)):
            arm = rect(g - t / 2, -C.POCKET - 0.5, g + t / 2, c + 0.4 + C.BARB)
            e, i = g + s * t / 2, g - s * t / 2
            barb = poly([(e, c), (e + s * C.BARB, c), (e + s * C.BARB, c + 0.4), (e, c + 0.4 + C.BARB)])
            out.append(ext(arm + barb, z0, z1))
            lo, hi = sorted((e + s * c, i - s * (C.BARB + c)))
            top = z1 + c
            slots.append(along_y(poly([(lo, z0 - c), (hi, z0 - c), (hi, top), ((lo + hi) / 2, top + (hi - lo) / 2), (lo, top)]), -C.PLATE - 1, 0.01))
        return add(out), add(slots)

    def pull(self):
        a, b, _, _ = self.layout()
        o, u, _ = C.PULL
        t, yf = C.PULL_WALL, -C.POCKET - C.FACE_T
        hw = min(self.pull_w / 2, C.WS / 2 - (self.hook_xs[0] + C.HOOK[0] / 2) - C.BARB - 1.0 - t)
        hh = o + u
        yb = yf + C.FACE_T
        tri = poly([(yb, a), (yb, a + hh), (yb + hh / 2, a + hh / 2)])
        hole = rect(yf - 1, a, yb + 0.01, b)
        x0, x1 = C.WS / 2 - hw, C.WS / 2 + hw
        cav = along_x(tri, x0, x1) + along_x(hole, x0, x1)
        walls = along_x(tri.offset(t, JoinType.Miter) ^ rect(yb - 0.01, -100, 100, 300), x0 - t, x1 + t)
        return cav, walls

    def front(self):
        """The product's sealing front with A's arm, and (B) the snap lock's strip. Flexed: the arm 0.35 mm down and the
        strip lifted clear of the sill, for the slide checks."""
        f, strip = super().front()
        arm = self.arm()
        if self.flexed:
            arm = arm.translate((0, 0, -(ROOF_CLR + BUMP_H) + 0.25))   # the bump 0.05 under the roof
        f = f + arm
        if self.lock:
            f = f - self.strip_cuts() - self.latch_zone() + self.latch().translate((0, 0, TOOTH[1] + SILL_CLR + 0.05 if self.flexed else 0))
        return f, strip

    def latch_zone(self):
        x0, x1 = self.strip_x()
        fl, sh = self.floor, STRIP[1]
        return along_y(rect(x0, fl - 0.01, x1, fl + sh + 0.01), -C.POCKET - C.FACE_T - 1, -14.3)

    # -- the drawers ---------------------------------------------------------------------------
    def drawer(self):
        return super().drawer() - self.arm_notch()


def stop_springs(box):
    """C: the drawer's rear wall, full height (0.3 under the roof), with two bridge springs along its top, each with a
    45 degree ridge on it. Returns (wall with springs, the ridges alone, spring cuts)."""
    fl, zr = box.floor, box.zr()
    z3 = zr - 0.3
    wall = along_y(G.chamfer_rect(C.WD, box.hin - 0.3, 1.0, C.X0, fl), C.LD - RW, C.LD)
    L, bt, sg = SPRING
    cuts, ridges = [], []
    for xq in spring_xs():
        cuts.append(ext(rect(xq - L / 2, C.LD - RW - 1, xq + L / 2, C.LD + 1), z3 - bt - sg, z3 - bt))
        ridges.append(along_x(poly([(C.LD - RW, z3 - 0.01), (C.LD, z3 - 0.01), (C.LD - RW / 2, z3 + STOP_H)]), xq - 2.0, xq + 2.0))
    return wall - add(cuts), add(ridges)


def spring_xs():
    return (C.X0 + C.WD / 4, C.X0 + C.WD * 3 / 4)


def stop_grooves(box):
    """C: a groove in the roof over each spring, from the shut position forward to the stop, where a 45 degree ramp ends
    it: the ridge meets the ramp with the drawer open at C.open_y()."""
    zr = box.zr()
    y_bc = C.LD - RW / 2                                   # the ridge's crest, shut
    z3 = zr - 0.3
    y_stop = y_bc + C.open_y()                             # its crest at the stop
    y_s = y_stop + (zr + STOP_GD - (z3 + STOP_H))         # the ramp's foot, where its 45 degrees meet the ridge's flank
    y_e = y_bc + RW / 2 + 0.6
    cs = poly([(y_s - STOP_GD, zr - 0.01), (y_e, zr - 0.01), (y_e, zr + STOP_GD), (y_s, zr + STOP_GD)])
    return add([along_x(cs, xq - 2.4, xq + 2.4) for xq in spring_xs()])


def carrier(box):
    """D: the drawer's side walls carried on behind it as two arms that hold the silica cassette, each with a slot
    (open at the top) for the cassette's rib. Returns (arms, slots, the cassette's footprint)."""
    fl = box.floor
    y0 = C.LD + C.REAR_CLR
    y1 = y0 + SB.SILICA_T
    left = G.prism(G.chamfer_rect(C.SIDE, y1 - C.LD + 2, 0.6, C.X0, C.LD - 2), fl, fl + C.HD, top=("chamfer", 1.0), bottom=("chamfer", 0.6))
    arms = left + mirror_box(left, C.WS / 2)
    yc = (y0 + y1) / 2
    xa = C.X0 + C.SIDE
    w = RIB[1] / 2 + RIB[2]
    slot = ext(rect(xa - RIB[0] - RIB[2], yc - w, xa + 0.01, yc + w), fl + 0.7, fl + C.HD + 1)
    slots = slot + mirror_box(slot, C.WS / 2)
    fp = (xa + CAS_CLR, C.X0 + C.WD - C.SIDE - CAS_CLR, y0, y1)
    return arms, slots, fp


def cassette_d(box, fp):
    """D: the product's cassette, narrower, with a rib down each end (45 degree foot) instead of the click tabs."""
    fl = box.floor
    body, lid, _, gel_g = G.cassette(fp, box.hin - SB.SILICA_CLR)
    body, lid = body.translate((0, 0, fl)), lid.translate((0, 0, fl))
    yc = (fp[2] + fp[3]) / 2
    o, w, _ = RIB
    x = fp[0]
    full = ext(rect(x - o, yc - w / 2, x + 0.01, yc + w / 2), fl + 1.6, fl + C.HD - 0.5)
    foot = Manifold.batch_hull([ext(rect(x - 0.01, yc - w / 2, x + 0.01, yc + w / 2), fl + 1.0, fl + 1.01),
                                ext(rect(x - o, yc - w / 2, x + 0.01, yc + w / 2), fl + 1.6, fl + 1.61)])
    rib = full + foot
    body += rib + mirror_box(rib, C.WS / 2)
    top = fl + box.hin - SB.SILICA_CLR
    keep = G.rrect(SB.LABEL_W, SB.SILICA_T - 2.4, 1.0, C.WS / 2 - SB.LABEL_W / 2, fp[2] + 1.2)
    lid += ext(keep, top - 1.2, top)
    lid -= ext(G.text2d(C.INS["label"], SB.LABEL_H, max_w=SB.LABEL_W - 4).translate((C.WS / 2, yc)), top - SB.LABEL_D, top + 1)
    pads = add([ext(F.circle(SB.PAD_R, xx, yy, 48), fl, fl + SB.PAD_T) for xx in fp[:2] for yy in fp[2:]])
    return body, lid, body + pads, gel_g


# ---------------------------------------------------------------- checks
def ov(a, b):
    return round((a ^ b).volume(), 3)


def sweep(S, m, vec, upto, step=5):
    """The most m overlaps S moved along vec (a unit step) from 0 to upto."""
    n = int(upto / step) + 1
    return max(ov(S, m.translate(tuple(v * min(k * step, upto) for v in vec))) for k in range(n + 1))


def joint_checks(box, S, rep):
    """A wall: the box, one to its right, one on top; and a full-height block (the module's full height) with two of
    these half-height boxes stacked beside it. Each slides on from the front touching nothing, stops with the fronts in
    line, and once on can't come away sideways, up or down, or go further back."""
    hs, ls = box.hs, box.ls
    r = {}
    right, above = S.translate((P, 0, 0)), S.translate((0, 0, hs))
    r["wall_overlap_mm3"] = max(ov(S, right), ov(S, above), ov(right, above.translate((P, 0, 0))), ov(S, above.translate((P, 0, 0))))
    up_to = ls + C.POCKET + 10
    r["slide_on_right_mm3"] = sweep(S, right, (0, -1, 0), up_to)
    r["slide_on_top_mm3"] = sweep(S, above, (0, -1, 0), up_to)
    held = lambda m, moves: {k: ov(S, m.translate(v)) for k, v in moves}
    r["right_held_mm3"] = held(right, (("apart", (0.5, 0, 0)), ("up", (0, 0, 0.5)), ("down", (0, 0, -0.5)), ("back", (0, 0.5, 0))))
    r["top_held_mm3"] = held(above, (("up", (0, 0, 0.5)), ("left", (-0.5, 0, 0)), ("right", (0.5, 0, 0)), ("back", (0, 0.5, 0))))
    r["forward_free_right_mm3"] = ov(S, right.translate((0, -0.5, 0)))
    r["forward_free_top_mm3"] = ov(S, above.translate((0, -0.5, 0)))
    # a full-height block beside two half-height boxes
    H = module_h(box)
    rails, chans, zs = joint(H, ls)
    block = along_y(G.chamfer_rect(P, H, C.CH, -Q, 0), -C.POCKET, ls) + rails - chans
    pair = [S.translate((P, 0, 0)), S.translate((P, 0, hs))]
    r["full_beside_halves_overlap_mm3"] = max(ov(block, m) for m in pair)
    r["full_beside_halves_held_mm3"] = [ov(block, m.translate((0.5, 0, 0))) for m in pair]
    r["full_height_side_joints_z_mm"] = [round(z, 2) for z in zs]
    r["side_joint_z_mm"] = [round(z, 2) for z in joint(hs, ls)[2]]
    r["profile_mm"] = dict(height=J[0], neck=J[1], tip=J[2], clearance=J_CLR, undercut_per_side=round((J[2] - J[1] - 2 * J_CLR) / 2, 2))
    r["roof_rails_x_mm"] = [round(x, 2) for x in JX]
    r["floor_under_channels_mm"] = round(box.floor - J[0] - J_CLR, 2)
    assert r["wall_overlap_mm3"] < 0.01 and max(r["slide_on_right_mm3"], r["slide_on_top_mm3"], r["full_beside_halves_overlap_mm3"]) < 0.01, r
    assert min(r["right_held_mm3"].values()) > 0.5 and min(r["top_held_mm3"].values()) > 0.5, r
    assert min(r["full_beside_halves_held_mm3"]) > 0.5 and max(r["forward_free_right_mm3"], r["forward_free_top_mm3"]) < 0.01, r
    b = S.bounding_box()
    r["module"] = dict(width_mm=round(b[3] - b[0] - J[0], 3), height_mm=round(b[5] - b[2] - J[0], 3), module_width_mm=round(P, 3),
                       outline_mm=[round(b[3] - b[0], 2), round(b[4] - b[1], 2), round(b[5] - b[2], 2)])
    assert abs(r["module"]["width_mm"] - P) < 1e-3 and abs(r["module"]["height_mm"] - hs) < 1e-3, r["module"]
    rep["joint"] = r


def click_checks(box, S, D, front, rep, key="click"):
    """A: shut, the bump sits in its groove touching nothing; pulled 0.5 mm, it presses on the roof (it clicks); the
    arm's flex, strain and a spring estimate."""
    arm = box.arm()
    r = {"shut_overlap_mm3": ov(S, front), "arm_drawer_overlap_mm3": ov(D, arm)}
    r["pulled_0_5_overlap_mm3"] = ov(S, arm.translate((0, -0.5, 0)))
    assert r["shut_overlap_mm3"] < 0.01 and r["arm_drawer_overlap_mm3"] < 0.01 and r["pulled_0_5_overlap_mm3"] > 0.05, r
    zt, y1, y2, yb, ye = box.arm_y()
    L = yb - (-C.POCKET)
    w, t = ARM
    d = BUMP_H - ROOF_CLR                                   # how far it flexes while it slides
    E = 3500.0                                              # PLA, MPa (an assumed typical value)
    k = 3 * E * (w * t ** 3 / 12) / L ** 3
    r.update(flex_mm=round(d, 2), arm_mm=[w, t, round(L, 1)], strain_pct=round(100 * 1.5 * t * d / L ** 2, 2),
             spring_n_per_mm_est=round(k, 1), bump_force_n_est=round(k * d, 1),
             pull_out_force_n_est=round(k * d * (1 + 0.3) / (1 - 0.3), 1), rubs_mm=round(yb + C.POCKET, 1))
    rep[key] = r


def droop(box, S, D, oy):
    """How far the drawer, open by oy, tips forward before it touches the roof (rigid parts; the drawer pivots on the
    mouth's floor edge). With its rounds."""
    rounds = F.stand_in_rounds(C.CAL, C.holes(), box.floor + C.CAL["floor"])
    unit = (D + rounds).translate((0, oy, 0))
    yp, zp = -C.POCKET + C.LEAD, box.floor
    for k in range(1, 121):
        a = k * 0.1
        m = unit.translate((0, -yp, -zp)).rotate((a, 0, 0)).translate((0, yp, zp))
        if ov(S, m) > 0.5:
            return round(a - 0.1, 1), round(math.sin(math.radians(a - 0.1)) * (-oy - yp + C.PLATE + C.POCKET + C.FACE_T), 1)
    return 12.0, None


def out_of_sleeve(S, unit, length):
    return sweep(S, unit, (0, -1, 0), length)


def seal(box, S, D, plain):
    """The product's front checks with the springs flexed, then the shut front, the module, weights and print size.
    Returns (front, strip, report)."""
    box.flexed = True
    r = {}
    C.seal_checks(box, S, D, plain, r)
    box.flexed = False
    front, strip = box.front()
    r["module"] = dict(box_mm=[round(P + J[0], 1), round(box.ls + C.POCKET + C.FACE_T, 1), round(box.hs + J[0], 1)])
    r["sleeve_g"], r["drawer_g"], r["front_g"] = grams(S, PLA), grams(D, PLA), grams(front, PLA)
    sp = C.stand_pose(S, box.ls).bounding_box()
    r["sleeve_print_mm"] = [round(sp[3] - sp[0], 1), round(sp[4] - sp[1], 1), round(sp[5] - sp[2], 1)]
    assert C.components(S) == 1 and C.components(D) == 1 and C.components(front) == 1, C.CID
    return front, strip, r


def latch_checks(B, S, r):
    """B: shut, the tooth touches nothing; pulled 0.5 mm it holds; lifted, it slides out free; the strip's lift fits its slot."""
    lt = B.latch()
    r["latch_shut_overlap_mm3"] = ov(S, lt)
    r["latch_held_pulled_0_5_mm3"] = ov(S, lt.translate((0, -0.5, 0)))
    r["latch_lifted_free_mm3"] = sweep(S, lt.translate((0, 0, TOOTH[1] + 0.1)), (0, -1, 0), 10, 0.5)
    r["latch_rides_in_mm3"] = ov(S, lt.translate((0, 0, TOOTH[1] + 0.05)))      # on the sill's top, going in
    lift = B.latch_lift()
    L, sh = STRIP[0], STRIP[1]
    r["strip_mm"] = [L, sh, round(C.FACE_T - 0.3, 1)]
    r["strip_end_lift_mm"], r["strip_slot_mm"] = round(lift, 2), STRIP[2]
    r["strip_strain_pct"] = round(100 * 1.5 * sh * lift / L ** 2, 2)
    r["tooth_mm"] = [TOOTH[0], 1.15, TOOTH[1]]
    r["lip_mm"] = [round(-15.4 - (-C.POCKET - C.FACE_T), 1), TOOTH[1] + 0.3]
    assert r["latch_shut_overlap_mm3"] < 0.01 and r["latch_held_pulled_0_5_mm3"] > 0.5 and r["latch_lifted_free_mm3"] < 0.01, r
    assert lift < STRIP[2] - 0.05, lift


def cassette_checks(Db, S, D, casd, lidd, casd_print, fp, geld, gel_product, r):
    """D: the cassette clears the sleeve and the drawer, is held by the drawer's arms fore and aft, lifts straight off,
    and comes out of the sleeve with the drawer and its front (springs flexed)."""
    r["cassette_footprint_mm"] = [round(fp[1] - fp[0], 2), SB.SILICA_T]
    r["cassette_sleeve_overlap_mm3"] = ov(S, casd + lidd)
    r["cassette_drawer_overlap_mm3"] = ov(D, casd + lidd)
    r["cassette_held_by_drawer_mm3"] = {k: ov(D, casd.translate(v)) for k, v in (("forward", (0, -0.5, 0)), ("back", (0, 0.5, 0)))}
    r["cassette_lifts_off_mm3"] = sweep(D, casd + lidd, (0, 0, 1), C.HD + 2, 1)
    r["cassette_rise_in_sleeve_mm"] = SB.SILICA_CLR
    r["rib_engaged_mm"] = round(C.HD - 0.5 - 1.6, 1)
    Db.flexed = True
    unit = D + Db.front()[0] + casd + lidd
    Db.flexed = False
    r["drawer_cassette_out_mm3"] = out_of_sleeve(S, unit, C.LD + SB.SILICA_T + C.POCKET + 10)
    r["silica_g"] = geld
    r["silica_g_product"] = gel_product
    r["cassette_g_petg"] = [grams(casd_print, G.PETG), grams(lidd, G.PETG)]
    assert max(r["cassette_sleeve_overlap_mm3"], r["cassette_drawer_overlap_mm3"], r["cassette_lifts_off_mm3"], r["drawer_cassette_out_mm3"]) < 0.01, r
    assert min(r["cassette_held_by_drawer_mm3"].values()) > 0.5, r
    assert C.components(casd) == 1 and C.components(casd_print) == 1, "cassette"


# ---------------------------------------------------------------- build
BOX = C3Box()


def build():
    rep = {}
    A = C3Box()
    S_A = A.sleeve()
    D_A = A.drawer()
    joint_checks(A, S_A, rep)
    # the product's cassette in the bay (A, B, C, E): its click tabs and the sleeve's dimples, as v6
    rep_cas = {}
    S_A, cas, lid, cas_print, gel_g = SB.silica_cassette(A, S_A, D_A, rep_cas)
    rep["cassette"] = rep_cas
    models = {}

    # A
    fA, strip, rep["a"] = seal(A, S_A, D_A, D_A)
    click_checks(A, S_A, D_A, fA, rep["a"])
    rep["a"]["droop_deg_and_front_drop_mm"] = droop(A, S_A, D_A, C.open_y())
    models["a"] = dict(S=S_A, D=D_A, front=fA)

    # B: the snap lock
    B = C3Box()
    B.lock = True
    S_B = B.sleeve()
    S_B, *_ = SB.silica_cassette(B, S_B, D_A, {})
    fB, _, rep["b"] = seal(B, S_B, D_A, D_A)
    click_checks(B, S_B, D_A, fB, rep["b"])
    latch_checks(B, S_B, rep["b"])
    models["b"] = dict(S=S_B, D=D_A, front=fB)

    # C: stay-open
    Cb = C3Box()
    wall, ridges = stop_springs(Cb)
    D_C = D_A + wall + ridges - Cb.grooves()
    plain_C = D_A + wall - Cb.grooves()
    S_C = S_A - stop_grooves(Cb)
    fC, _, rep["c"] = seal(Cb, S_C, D_C, plain_C)
    oy = C.open_y()
    r = rep["c"]
    r["springs_free_to_stop_mm3"] = sweep(S_C, D_C, (0, -1, 0), -oy - 0.6, 5)
    r["stopped_mm3"] = ov(S_C, D_C.translate((0, oy - 0.4, 0)))
    assert r["springs_free_to_stop_mm3"] < 0.01 and r["stopped_mm3"] > 0.05, r
    L, bt, sg = SPRING
    dfl = STOP_H - 0.3
    k = 192 * 3500.0 * (RW * bt ** 3 / 12) / L ** 3
    r.update(spring_mm=[L, bt, RW], flex_mm=round(dfl, 2), slot_mm=sg, spring_n_per_mm_est=round(k, 1),
             normal_force_n_est=round(2 * k * dfl, 1), stop_force_n_est=round(2 * k * dfl * 1.3 / 0.7, 1),
             strain_pct=round(100 * 12 * dfl * bt / L ** 2, 2), stop_at_y_mm=round(oy, 1), rows_out=C.rows_out(oy),
             rubs_after_stop_mm=round(C.LD - RW / 2 + oy + C.POCKET, 1))
    r["droop_deg_and_front_drop_mm"] = droop(Cb, S_C, D_C - ridges, oy)
    models["c"] = dict(S=S_C, D=D_C, front=fC, ridges=ridges)

    # D: front service
    Db = C3Box()
    S_D = Db.sleeve()                                  # no dimples in the bay: the cassette rides on the drawer
    arms, slots, fp = carrier(Db)
    D_D = D_A + arms - slots - groove_ext(Db)
    casd, lidd, casd_print, geld = cassette_d(Db, fp)
    fD, _, rep["d"] = seal(Db, S_D, D_D, D_D)
    cassette_checks(Db, S_D, D_D, casd, lidd, casd_print, fp, geld, gel_g, rep["d"])
    models["d"] = dict(S=S_D, D=D_D, front=fD, cas=casd, lid=lidd, cas_print=casd_print, arms=arms)

    # E: the wide pull
    Eb = C3Box()
    Eb.hook_xs = (C.X0 + HOOK_IN, C.X0 + C.WD - HOOK_IN)
    Eb.pull_w = WIDE_PULL
    D_E = Eb.drawer()
    fE, _, rep["e"] = seal(Eb, S_A, D_E, D_E)
    click_checks(Eb, S_A, D_E, fE, rep["e"])
    rep["e"]["pull_vs_product_mm"] = [rep["e"]["pull_mm"][0], rep["a"]["pull_mm"][0]]
    models["e"] = dict(S=S_A, D=D_E, front=fE)
    return dict(A=A, B=B, Cb=Cb, Db=Db, Eb=Eb, strip=strip, cas=cas, lid=lid, gel_g=gel_g, models=models), rep


def groove_ext(box):
    """The rails' grooves carried on under D's carrier arms (the drawer's own stop at LD + 1)."""
    b, t, h = C.RAIL
    c, fl = C.RAIL_CLR, box.floor
    return add([along_y(poly([(x - b / 2 - c, fl - 1), (x + b / 2 + c, fl - 1), (x + b / 2 + c, fl), (x + t / 2 + c, fl + h + c),
                              (x, fl + h + t / 2 + 2 * c), (x - t / 2 - c, fl + h + c), (x - b / 2 - c, fl)]), C.LD - 3, C.LD + SB.SILICA_T + 5)
                for x in box.rail_xs()])


# ---------------------------------------------------------------- files, views, animations
# PrusaSlicer 2.7.2 estimates of the files (0.4 mm nozzle, 0.2 mm layers, 3 perimeters, 15 % gyroid; PLA, the cassette PETG),
# filled in by hand. The product's v6 9mm sleeve, sliced the same way: 13h43, 131.7 g; its drawer 9h17, 100.7 g. PrusaSlicer
# warns about the fronts' stability (the hooks and the click arm stand up to 18 mm on the face): print them a little slower.
SLICED_PARTS = {"shared": {"sleeve": ("13h15", 136.8), "drawer": ("9h10", 100.5), "front": ("1h17", 14.6)},
                "b": {"sleeve": ("13h16", 137.4), "front": ("1h16", 14.5)},
                "c": {"sleeve": ("13h35", 135.8), "drawer": ("9h31", 103.8)},
                "d": {"sleeve": ("13h12", 136.8), "drawer": ("9h16", 101.6), "cassette": ("1h09", 7.6), "cassette-lid": ("0h08", 1.3)},
                "e": {"drawer": ("9h09", 99.5), "front": ("1h20", 14.9)}}


def sliced(k):
    """The box's three parts for model k: {part: (time, grams)} and a line of text."""
    parts = {p: SLICED_PARTS.get(k, {}).get(p, SLICED_PARTS["shared"][p]) for p in ("sleeve", "drawer", "front")}
    mins = sum(int(t.split("h")[0]) * 60 + int(t.split("h")[1]) for t, _ in parts.values())
    g = round(sum(v for _, v in parts.values()), 1)
    txt = (f"about {mins // 60}h{mins % 60:02d}, {g:g} g PLA: sleeve {parts['sleeve'][0]}, {parts['sleeve'][1]:g} g standing on its closed "
           f"end; drawer {parts['drawer'][0]}, {parts['drawer'][1]:g} g flat; front {parts['front'][0]}, {parts['front'][1]:g} g face down")
    if k == "d":
        c, l = SLICED_PARTS["d"]["cassette"], SLICED_PARTS["d"]["cassette-lid"]
        txt += f"; cassette {c[0]}, {c[1]:g} g and lid {l[0]}, {l[1]:g} g PETG"
    return parts, txt + " (slicer estimates, 0.4 mm nozzle)"


def it(file, name, color, at=(0, 0, 0), role="part", **kw):
    return {"file": file, "name": name, "color": color, "at": [round(v, 2) for v in at], "role": role, **kw}


MODELS = [
    dict(key="a", folder="a-centre-click", code="C3-A", name="Centre click",
         summary="Nothing at the sides: a spring arm on the sealing front reaches over the drawer's plate and its bump clicks into a "
                 "groove across the roof. Pull by the front's finger pull, as the product. The base the other four build on."),
    dict(key="b", folder="b-snap-lock", code="C3-B", name="Snap lock",
         summary="A's click, plus a lock: a spring strip in the face's bottom edge drops its tooth into a hole in a sill under the face "
                 "when the drawer shuts. Lift the strip with a thumbnail to open; the drawer can't slide out when the box is carried."),
    dict(key="c", folder="c-stay-open", code="C3-C", name="Stay-open drawer",
         summary="A's click, plus a full-height rear wall on the drawer with two spring stops in roof grooves: the drawer stops at full "
                 "extension and stays level instead of tipping out of a wall. Pull harder to take it out."),
    dict(key="d", folder="d-front-service", code="C3-D", name="Front service",
         summary="A's click, plus two arms behind the drawer that carry the silica cassette: it comes out with the drawer and lifts off, "
                 "so recharging the silica never needs the box out of the wall."),
    dict(key="e", folder="e-wide-pull", code="C3-E", name="Wide pull",
         summary="A's click with the front's hooks moved to its ends, so the finger pull is twice as wide: four fingers instead of two "
                 "for the drawer, the seal and the click."),
]


def write(out, rep):
    A, models = out["A"], out["models"]
    fl, hs, ls = A.floor, A.hs, A.ls
    rz = A.rounds_z()
    oy = C.open_y()
    for f in OUT.rglob("*.stl") if OUT.exists() else []:     # renders, README and prototype.json stay
        f.unlink()
    sh, st = OUT / "_shared", f"{CID}_c3"
    SR = "../../_shared/"
    save(F.stand_in_rounds(C.CAL, C.holes(), 0.0), sh / f"{CID}_rounds.stl")
    ma = models["a"]
    save(C.stand_pose(ma["S"], ls), sh / f"{st}_sleeve.stl")
    save(ma["D"], sh / f"{st}_drawer.stl")
    save(C.front_print(ma["front"]), sh / f"{st}_front.stl")
    save(ma["front"], sh / "_assembly" / f"{st}_front.stl", rest=False)
    rails, chans, _ = joint(hs, ls)
    save(rails, sh / "_assembly" / f"{st}_rails.stl", rest=False)
    save(ma["S"] ^ add([ext(rect(b[0] - 0.6, b[1], b[3] + 0.6, b[4]), b[2] - 0.6, b[5] + 0.6) for b in (c.bounding_box() for c in chans.decompose())]),
         sh / "_assembly" / f"{st}_channels.stl", rest=False)
    save(A.arm(), sh / "_assembly" / f"{st}_click-arm.stl", rest=False)
    xc = C.WS / 2
    _, _, _, yb, _ = A.arm_y()
    save(ma["S"] ^ ext(rect(xc - ARM[0] / 2 - 3, yb - 4, xc + ARM[0] / 2 + 3, yb + 4), A.zr() - 0.01, hs + 0.01),
         sh / "_assembly" / f"{st}_click-groove.stl", rest=False)
    cas_z = round(out["cas"].bounding_box()[2], 2)
    lid_z = round(out["lid"].bounding_box()[2], 2)
    zc = (fl + hs) / 2
    for m in MODELS:
        k = m["key"]
        mm = models[k]
        folder = OUT / CID / m["folder"]
        sk = f"{CID}_c3{k}"
        files = {"sleeve": SR + f"{st}_sleeve.stl", "drawer": SR + f"{st}_drawer.stl", "front": SR + f"_assembly/{st}_front.stl",
                 "front_print": SR + f"{st}_front.stl"}
        if k in "bcd":
            save(C.stand_pose(mm["S"], ls), folder / f"{sk}_sleeve.stl")
            files["sleeve"] = f"{sk}_sleeve.stl"
        if k in "cde":
            save(mm["D"], folder / f"{sk}_drawer.stl")
            files["drawer"] = f"{sk}_drawer.stl"
        if k in "be":
            save(C.front_print(mm["front"]), folder / f"{sk}_front.stl")
            save(mm["front"], folder / "_assembly" / f"{sk}_front.stl", rest=False)
            files["front"], files["front_print"] = f"_assembly/{sk}_front.stl", f"{sk}_front.stl"
        if k == "b":
            out["B"].flexed = False
            save(mm["front"] - out["B"].latch(), folder / "_assembly" / f"{sk}_front-body.stl", rest=False)
            save(out["B"].latch(), folder / "_assembly" / f"{sk}_latch.stl", rest=False)
            save(mm["S"] ^ ext(rect(xc - 20, -C.POCKET - C.FACE_T - 0.1, xc + 20, -C.POCKET + 1.5), -0.1, fl), folder / "_assembly" / f"{sk}_sill.stl", rest=False)
        if k == "c":
            save(mm["ridges"], folder / "_assembly" / f"{sk}_stops.stl")
            save(mm["S"] ^ add([ext(rect(x - 4, -C.POCKET, x + 4, ls), out["Cb"].zr() - 0.01, hs + 0.01) for x in spring_xs()]),
                 folder / "_assembly" / f"{sk}_stop-grooves.stl", rest=False)
        if k == "e":
            a, _, _, _ = out["Eb"].layout()
            hh = C.PULL[0] + C.PULL[1]
            save(mm["front"] ^ ext(rect(xc - 34, -C.POCKET - C.FACE_T - 0.1, xc + 34, -4), a - 1.6, a + hh + 1.6), folder / "_assembly" / f"{sk}_pull.stl", rest=False)
        if k == "d":
            save(mm["cas_print"], folder / f"{sk}_silica-cassette.stl")
            save(mm["cas"], folder / "_assembly" / f"{sk}_silica-cassette.stl")
            save(mm["lid"], folder / f"{sk}_silica-cassette-lid.stl", flip_it=True)
            save(mm["arms"], folder / "_assembly" / f"{sk}_carrier.stl")
        sl_y = round(mm["S"].bounding_box()[1], 2)
        d_z = round(mm["D"].bounding_box()[2], 2)
        sleeve = lambda x=0, z=0: it(files["sleeve"], "Sleeve", C.C_SLEEVE, (x, sl_y, z), stand=True)
        drawer = lambda dy=0, x=0, z=0: it(files["drawer"], "Drawer", C.C_DRAWER, (x, dy, z + d_z))
        rounds = lambda dy=0: it(SR + f"{CID}_rounds.stl", "Rounds (stand-ins)", C.C_ROUND, (0, dy, rz), "rounds")
        front = lambda dy=0, x=0, z=0: [it(files["front"], "Sealing front", C.C_FRONT, (x, dy, z)),
                                        it(PROD_REL + f"_assembly/{CID}_foam-strip.stl", "Foam strip (bought)", C.C_STRIP, (x, dy, z), "accessory")]
        if k == "d":
            mz = round(mm["cas"].bounding_box()[2], 2)
            lz = round(mm["lid"].bounding_box()[2], 2)
            silica = lambda dy=0, lift=0: [it(f"_assembly/{sk}_silica-cassette.stl", "Silica cassette", C_CAS_D, (0, dy, mz + lift), "accessory"),
                                           it(f"{sk}_silica-cassette-lid.stl", "Silica cassette lid", SB.C_LID, (0, dy, lz + lift), "accessory", flip=True)]
        else:
            silica = lambda dy=0, lift=0: [it(PROD_REL + f"_assembly/{CID}_silica-cassette.stl", "Silica cassette", SB.C_CAS, (0, 0, cas_z), "accessory"),
                                           it(PROD_REL + f"{CID}_silica-cassette-lid.stl", "Silica cassette lid", SB.C_LID, (0, 0, lid_z), "accessory", flip=True)]
        unit = lambda dy=0: [drawer(dy), rounds(dy)] + front(dy)
        wall = []
        for (x, z, dy) in ((0, 0, 0), (P, 0, 0), (0, hs, 0), (P, hs, oy)):
            wall += [sleeve(x, z), drawer(dy, x, z), *front(dy, x, z)]
        views = {
            "shut": {"name": "Shut", "description": "Drawer shut and sealed; rounds and the silica cassette inside.",
                     "items": [sleeve()] + unit() + silica()},
            "open": {"name": "Drawer open", "description": "Pulled out by the front, 30 mm left in the sleeve" + (
                ": the silica cassette comes with it." if k == "d" else "."), "items": [sleeve()] + unit(oy) + silica(oy if k == "d" else 0)},
            "wall": {"name": "Wall of 4", "description": "Four boxes joined top, bottom and sides; the top right drawer open. Nothing is reached at the sides.",
                     "items": wall},
        }
        if k == "d":
            views["service"] = {"name": "Changing the silica", "description": "Drawer all the way out: the cassette lifts off its arms.",
                                "items": [sleeve()] + unit(d_full()) + silica(d_full(), 30)}
        anims = {"open": open_animation(k, A, out, files, sk, sl_y, d_z, silica, rep)}
        if k == "a":
            anims["wall"] = wall_animation(A, files, sl_y, d_z)
        specs = model_specs(k, A, out, rep)
        parts = [{"file": files["sleeve"], "name": "Sleeve (prints standing on its closed end)", "color": C.C_SLEEVE},
                 {"file": files["drawer"], "name": "Drawer (prints flat)", "color": C.C_DRAWER},
                 {"file": files["front_print"], "name": "Sealing front (prints face down)", "color": C.C_FRONT}]
        if k == "d":
            parts += [{"file": f"{sk}_silica-cassette.stl", "name": "Silica cassette, narrower, with ribs (PETG)", "color": C_CAS_D},
                      {"file": f"{sk}_silica-cassette-lid.stl", "name": "Silica cassette lid (PETG)", "color": SB.C_LID}]
        else:
            parts += [{"file": PROD_REL + f"{CID}_silica-cassette.stl", "name": "Silica cassette (the product's, PETG)", "color": SB.C_CAS},
                      {"file": PROD_REL + f"{CID}_silica-cassette-lid.stl", "name": "Silica cassette lid (the product's, PETG)", "color": SB.C_LID}]
        meta = {"code": m["code"], "name": m["name"], "status": "concept", "summary": m["summary"], "specs": specs, "caliber": CID,
                "parts": parts, "views": views, "roles": {"part": "Box", "rounds": "Rounds (stand-ins)", "accessory": "Silica cassette and foam strip"},
                "animations": anims}
        thumb = folder / "renders" / f"{sk}_thumb.jpg"
        if thumb.exists():
            meta["thumbnail"] = f"renders/{thumb.name}"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "model.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False) + "\n")
    (OUT / "checks.json").write_text(json.dumps(rep, indent=1) + "\n")


def model_specs(k, A, out, rep):
    j, r = rep["joint"], rep[k]
    box = r["module"]["box_mm"]
    s = {
        "Holds": f"50 rounds of {C.INS['name']} ({C.layout_text()}) and a silica cassette" + (
            f" ({r['silica_g']:g} g of silica gel, the product's {r['silica_g_product']:g} g)" if k == "d" else f" ({out['gel_g']:g} g of silica gel)"),
        "Box": (f"{box[0]} × {box[1]} × {box[2]} mm with the rails; the module is {P:.2f} wide and {A.hs:g} tall (half of the full "
                f"{module_h(A):g}), as the product: boxes stand {P:.2f} mm apart side by side and {A.hs:g} mm apart in height"),
        "Stacking joint": (f"one low dovetail on all four faces, {J[0]:g} mm tall, {J[1]:g} mm at the neck, {J[2]:g} mm at the tip, {J_CLR:g} mm "
                           f"clearance: two rails on the roof and one on the right side, channels in the floor and the left side. A box "
                           f"slides on from the front onto the box below and the box to its left and stops with the fronts in line"),
    }
    if k in "ae" or k in "bcd":
        c = r["click"] if "click" in r else rep["a"]["click"]
        s["Holds shut"] = (f"a spring arm on the front ({ARM[0]:g} × {ARM[1]:g} mm, {c['arm_mm'][2]:g} mm long); its bump flexes it {c['flex_mm']:g} mm "
                           f"under the roof and clicks into a groove across it; about {c['pull_out_force_n_est']:g} N to pull it out of the "
                           "groove (an estimate: PLA's stiffness and the friction are assumptions), plus the seal's grip")
    if k == "b":
        s["Lock"] = (f"a {STRIP[0]:g} × {STRIP[1]:g} mm spring strip in the face's bottom edge; its {TOOTH[0]:g} mm tooth drops {TOOTH[1]:g} mm into "
                     f"a hole in the sill under the face, behind a {r['lip_mm'][0]:g} mm lip. Shutting the drawer, the sill's edge lifts the tooth "
                     f"(its back is 45°) and it drops in by itself. To open, lift the strip's free end {r['strip_end_lift_mm']:g} mm with a thumbnail "
                     "under its chamfered corner, then pull")
    if k == "c":
        s["Stop"] = (f"a full-height rear wall on the drawer, 0.3 mm under the roof, with two {SPRING[0]:g} mm bridge springs on its top, "
                     f"each with a {STOP_H:g} mm ridge running in a {STOP_GD:g} mm roof groove. The groove ends in a 45° ramp: the drawer stops "
                     f"with {r['rows_out']} of {C.NROWS} rows out and about {r['stop_force_n_est']:g} N holds it there (estimate); it tips "
                     f"{r['droop_deg_and_front_drop_mm'][0]:g}° there, against {rep['a']['droop_deg_and_front_drop_mm'][0]:g}° without the wall")
    if k == "d":
        s["Cassette"] = (f"{r['cassette_footprint_mm'][0]:g} mm wide (the product's: {C.WD:.1f}), between two arms that carry on the drawer's "
                         f"sides; a rib down each of its ends sits in a slot in each arm, open at the top. Inside the sleeve it can't rise "
                         f"out of the slots ({r['cassette_rise_in_sleeve_mm']:g} mm to the roof, {r['rib_engaged_mm']:g} mm of rib in the slot); "
                         "outside, lift it straight off")
    if k == "e":
        s["Pull"] = (f"{r['pull_mm'][0]:g} mm wide (the product's: {rep['a']['pull_mm'][0]:g}), {C.PULL[0]:g} mm tall with a {C.PULL[1]:g} mm "
                     f"undercut; the front's hooks sit {HOOK_IN:g} mm in from the drawer's sides instead of a quarter of the way in")
    s["Print"] = sliced(k)[1]
    s["Weight"] = f"sleeve {r['sleeve_g']:g} g, drawer {r['drawer_g']:g} g, front {r['front_g']:g} g PLA, solid (the slicer's grams are lower)"
    return s


def open_animation(k, A, out, files, sk, sl_y, d_z, silica, rep):
    S_ = C.S_
    fl, hs = A.floor, A.hs
    oy = C.open_y()
    SR = "../../_shared/"
    zc = (fl + hs) / 2
    G_ = {"sleeve": {"alpha": 0.3}}
    items = [C.A_item("sleeve", files["sleeve"], "Sleeve", C.C_SLEEVE, (0, sl_y, 0), stand=True),
             C.A_item("drawer", files["drawer"], "Drawer", C.C_DRAWER, (0, 0, d_z), ["drawer"]),
             C.A_item("rounds", SR + f"{CID}_rounds.stl", "Rounds", C.C_ROUND, (0, 0, A.rounds_z()), ["drawer"]),
             C.A_item("front", files["front"] if k != "b" else f"_assembly/{sk}_front-body.stl", "Sealing front", C.C_FRONT, (0, 0, 0), ["drawer"]),
             C.A_item("strip", PROD_REL + f"_assembly/{CID}_foam-strip.stl", "Foam strip", C.C_STRIP, (0, 0, 0), ["drawer"]),
             C.A_item("arm", SR + f"_assembly/{CID}_c3_click-arm.stl", "Click arm", C.C_FRONT, (0, 0, 0), ["drawer", "click"], overlay=True),
             C.A_item("groove", SR + f"_assembly/{CID}_c3_click-groove.stl", "Roof groove", C.C_SLEEVE, (0, 0, 0), ["click"], overlay=True),
             C.arrow("pull", (0, -30, 0), (C.WS / 2, -C.POCKET - C.FACE_T - 3, zc), ["drawer"]),
             C.arrow("push", (0, 30, 0), (C.WS / 2, -C.POCKET - C.FACE_T - 35, zc), ["drawer"])]
    cas = silica()
    if k == "d":
        items += [C.A_item("cas", cas[0]["file"], "Silica cassette", C_CAS_D, cas[0]["at"], ["drawer", "cassette"]),
                  C.A_item("caslid", cas[1]["file"], "Silica cassette lid", SB.C_LID, cas[1]["at"], ["drawer", "cassette"], flip=True),
                  C.A_item("carrier", f"_assembly/{sk}_carrier.stl", "Carrier arms", C.C_DRAWER, (0, 0, fl), ["drawer", "carry"], overlay=True)]
    else:
        items += [C.A_item("cas", cas[0]["file"], "Silica cassette", SB.C_CAS, cas[0]["at"]),
                  C.A_item("caslid", cas[1]["file"], "Silica cassette lid", SB.C_LID, cas[1]["at"], flip=True)]
    c = rep[k].get("click", rep["a"]["click"])
    shut = S_(f"Shut. Nothing at the sides: a spring arm on the sealing front reaches over the drawer's plate, and its bump sits in a "
              "groove across the roof (sleeve shown see-through).", {**G_, "click": {"hl": 1}}, 0.8, 2.8)
    out_steps = [
        S_(f"Pull by the finger pull: the bump climbs out of its groove, flexing the arm {c['flex_mm']:g} mm. Click.",
           {**G_, "drawer": {"move": [0, -4, 0]}, "pull": {}, "click": {"hl": 1}}, 1.0, 1.6),
        S_(f"It rubs on the roof for {c['rubs_mm']:g} mm until it leaves the mouth; then the drawer runs freely on the floor rails.",
           {**G_, "drawer": {"move": [0, oy + 4, 0]}, "pull": {}}, 2.4, 0.8)]
    in_steps = [
        S_("Push it back by the front…", {**G_, "drawer": {"move": [0, -oy - 4, 0]}, "push": {}}, 2.4, 0.3),
        S_("…until the face meets the sleeve and the bump clicks into the groove: shut and sealed.",
           {**G_, "drawer": {"move": [0, 4, 0]}, "push": {}, "click": {"hl": 1}}, 0.8, 2.0),
        S_("Shut.", {"sleeve": {"alpha": 1}}, 0.6, 1.2)]
    if k == "a":
        steps = [shut] + out_steps + [S_(f"Open: {C.rows_out(oy)} of the {C.NROWS} rows are out. Keep pulling and the drawer comes out "
                                         f"completely; in a wall, an open drawer tips forward until its rounds touch the roof "
                                         f"({rep['a']['droop_deg_and_front_drop_mm'][0]:g}°): hold it, or see C.", {"sleeve": {"alpha": 1}}, 0.6, 3.0)] + in_steps
    elif k == "b":
        r = rep["b"]
        items += [C.A_item("latch", f"_assembly/{sk}_latch.stl", "Lock strip", C_LATCH, (0, 0, 0), ["drawer", "latch"]),
                  C.A_item("sill", f"_assembly/{sk}_sill.stl", "Sill", C.C_SLEEVE, (0, 0, 0), ["lockzone"], overlay=True)]
        lift = TOOTH[1] + 0.2
        steps = [S_("Shut and locked: the strip in the bottom edge of the face has dropped its tooth into a hole in the sill under the face. "
                    "Pulling the front only pulls the tooth against the hole's lip.", {"latch": {"hl": 1}, "lockzone": {"hl": 1}}, 0.8, 3.0),
                 S_(f"To open, lift the strip's free end ({r['strip_end_lift_mm']:g} mm) with a thumbnail under its chamfered corner: the "
                    "tooth comes up out of the hole…", {"latch": {"move": [0, 0, lift], "hl": 1}}, 0.8, 1.8),
                 S_("…and pull by the finger pull: the centre click lets go as in A.", {**G_, "drawer": {"move": [0, -4, 0]}, "pull": {}, "click": {"hl": 1}}, 1.0, 1.0),
                 S_("Let go of the strip; the drawer slides out.", {**G_, "latch": {"move": [0, 0, -lift]}, "drawer": {"move": [0, oy + 4, 0]}, "pull": {}}, 2.4, 1.0),
                 S_("Push it back…", {**G_, "drawer": {"move": [0, -oy - 2.6, 0]}, "push": {}}, 2.2, 0.2),
                 S_("…the sill's edge meets the tooth's 45° back and lifts it…", {**G_, "drawer": {"move": [0, 1.4, 0]}, "latch": {"move": [0, 0, lift], "hl": 1}, "push": {}}, 0.6, 0.6),
                 S_("…and it drops into the hole as the face meets the sleeve: clicked and locked.",
                    {**G_, "drawer": {"move": [0, 1.2, 0]}, "latch": {"move": [0, 0, -lift], "hl": 1}, "click": {"hl": 1}}, 0.6, 2.2),
                 S_("Locked.", {"sleeve": {"alpha": 1}}, 0.6, 1.2)]
    elif k == "c":
        r = rep["c"]
        items += [C.A_item("stops", f"_assembly/{sk}_stops.stl", "Stop springs", C.C_DRAWER, (0, 0, round(models_ridge_z(out), 2)), ["drawer", "stop"], overlay=True),
                  C.A_item("stopgrooves", f"_assembly/{sk}_stop-grooves.stl", "Stop grooves", C.C_SLEEVE, (0, 0, 0), ["stop"], overlay=True)]
        steps = [shut,
                 S_(f"At the back, the drawer has a full-height wall with two spring ridges on top, each in a groove along the roof.",
                    {**G_, "stop": {"hl": 1}}, 0.6, 2.4)] + out_steps[:1] + [
                 S_("The drawer runs out; the ridges run free in their grooves…", {**G_, "drawer": {"move": [0, oy + 4, 0]}, "pull": {}, "stop": {"hl": 1}}, 2.4, 0.4),
                 S_(f"…until they meet the grooves' 45° ends: it stops with {r['rows_out']} of the {C.NROWS} rows out. The rear wall, 0.3 mm under "
                    f"the roof, keeps it level: {r['droop_deg_and_front_drop_mm'][0]:g}° instead of {rep['a']['droop_deg_and_front_drop_mm'][0]:g}°.",
                    {**G_, "stop": {"hl": 1}}, 0.4, 3.0),
                 S_(f"To take it out, pull harder (about {r['stop_force_n_est']:g} N, an estimate): the springs flex {r['flex_mm']:g} mm and the ridges ride "
                    f"the roof for the last {r['rubs_after_stop_mm']:g} mm.", {**G_, "stop": {"hl": 1}}, 0.4, 2.8)] + in_steps
    elif k == "d":
        full = d_full()
        steps = [shut,
                 S_("The silica cassette sits between two arms that carry on behind the drawer, a rib down each of its ends in a slot in each arm.",
                    {**G_, "carry": {"hl": 1}, "cassette": {"hl": 1}}, 0.6, 2.6)] + out_steps[:1] + [
                 S_("The drawer comes out and brings the cassette with it.", {**G_, "drawer": {"move": [0, oy + 4, 0]}, "pull": {}, "cassette": {"hl": 1}}, 2.4, 0.6),
                 S_("To change the silica, keep pulling: the drawer comes all the way out with the cassette on its back.",
                    {**G_, "drawer": {"move": [0, full - oy, 0]}, "pull": {}, "cassette": {"hl": 1}}, 1.4, 0.6),
                 S_("Lift the cassette straight up off the arms, recharge the silica and drop it back in the same way. Inside the sleeve it "
                    "can't lift out, so it never stays behind. The box stays in the wall.", {"sleeve": {"alpha": 1}, "cassette": {"move": [0, 0, 30], "hl": 1}}, 1.2, 2.8),
                 S_("Back on, and back in.", {**G_, "cassette": {"move": [0, 0, -30]}, "drawer": {"move": [0, oy - full, 0]}, "push": {}}, 1.6, 0.6)] + in_steps
    else:
        items.append(C.A_item("pullzone", f"_assembly/{sk}_pull.stl", "Finger pull", C.C_FRONT, (0, 0, 0), ["pullz"], overlay=True))
        r = rep["e"]
        steps = [S_(f"The finger pull is {r['pull_mm'][0]:g} mm wide ({rep['a']['pull_mm'][0]:g} on the product): room for four fingers. The front's two "
                    f"hooks moved to its ends to make room.", {"pullz": {"hl": 1}}, 0.6, 2.6), shut] + out_steps + in_steps
    return {"name": "Opening and shutting", "description": "From the front only.", "items": items, "steps": steps}


def d_full():
    """D: how far the drawer comes out for the cassette to clear the sleeve's mouth (10 mm clear)."""
    return -(C.LD + C.REAR_CLR + SB.SILICA_T + C.POCKET + 10.0)


def models_ridge_z(out):
    return out["models"]["c"]["ridges"].bounding_box()[2]


def wall_animation(A, files, sl_y, d_z):
    """Four boxes: each slides on from the front onto the box below and the box to its left."""
    S_ = C.S_
    hs = A.hs
    SR = "../../_shared/"
    far = 200.0
    items = []
    for n, (x, z) in enumerate(((0, 0), (P, 0), (0, hs), (P, hs))):
        g = [f"b{n}"]
        y0 = 0 if n == 0 else -far
        items += [C.A_item(f"s{n}", files["sleeve"], "Sleeve", C.C_SLEEVE, (x, sl_y + y0, z), g, stand=True),
                  C.A_item(f"d{n}", files["drawer"], "Drawer", C.C_DRAWER, (x, y0, z + d_z), g),
                  C.A_item(f"f{n}", files["front"], "Sealing front", C.C_FRONT, (x, y0, z), g),
                  C.A_item(f"r{n}", SR + f"_assembly/{CID}_c3_rails.stl", "Rails", C.C_SLEEVE, (x, y0, z), g + ["rails"], overlay=True),
                  C.A_item(f"c{n}", SR + f"_assembly/{CID}_c3_channels.stl", "Channels", C.C_SLEEVE, (x, y0, z), g + ["chans"], overlay=True)]
    j = "rails"
    steps = [S_(f"One joint on every face: two {J[0]:g} mm dovetail rails on the roof and one on the right side; channels to match in the "
                "floor and the left side.", {"rails": {"hl": 1}, "chans": {"hl": 1}}, 0.6, 2.8),
             S_("The second box slides on from the front, its left channel over the first box's side rail…",
                {"b1": {"move": [0, far, 0]}, "rails": {"hl": 1}}, 2.4, 0.4),
             S_("…and stops with the fronts in line: the channel is closed at the front.", {"rails": {"hl": 1}}, 0.3, 1.6),
             S_("The third goes on top of the first: its floor channels over the roof rails.", {"b2": {"move": [0, far, 0]}, "rails": {"hl": 1}}, 2.4, 0.6),
             S_("The fourth slides onto two boxes at once: the one below and the one to its left. The same joint everywhere, so any box "
                "fits any place, a full-height box beside two half-height ones too.", {"b3": {"move": [0, far, 0]}, "rails": {"hl": 1}}, 2.4, 1.6),
             S_("A box can't be pulled forward while a box sits on it or to its right: take a wall apart from the top right. The drawers "
                "open from the front only.", {}, 0.4, 3.0)]
    return {"name": "Building a wall", "description": "The joint on all four faces.", "items": items, "steps": steps}


def main():
    out, rep = build()
    write(out, rep)
    print(json.dumps({k: rep[k] for k in ("joint",)}))
    subprocess.run([sys.executable, str(C.ROOT / "tools" / "viewer_meshes.py")], check=True, cwd=C.ROOT)


if __name__ == "__main__":
    main()

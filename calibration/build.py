"""Build the calibration print: one plate that tests every printed fit the products rely on, before a full set.

    python3 calibration/build.py        (from the repository root, or anywhere)

Writes calibration/calibration-plate.stl (every piece, laid out as it prints) and calibration/checks.json.

The pieces take their geometry from the generators, so they follow any change there:

  1 Tray plate (PLA)    the cartridge inserts' tray pin (Ø3.1, as on the end bands) and three centre cassette pockets,
                        0.8 mm deep, with 0.15, 0.25 (the products' value) and 0.35 mm clearance per side, the value
                        engraved in each pocket floor.
  2 Support plug (PETG) a 30 x 12 mm piece of centre cassette footprint (corner radius 2), and three blind sockets in
                        its bed face, Ø3.4, 3.6 (the rail columns' socket) and 3.8, the size engraved on top. The tray's
                        holes under the support pins are Ø3.7, between the last two.
  3, 4 Split joint (PLA) the split trays' slide-lock hooks (S1-D) cut from a short block instead of a whole tray: the
                        same hooks, bump and 0.15 mm clearance.
  5, 6 Drawer slide (PLA, the sleeve piece PETG) the cartridge slider's fit test pieces (.22 LR, a half-module drawer), with the middle taken out so
                        they are 23.6 mm wide: the same 0.35 mm clearance per side and floor rails in their grooves. The
                        sleeve piece prints standing, as the sleeve does.
  7, 8 Side joint (PETG) the slider's dovetail (the same on all four faces): a piece of sleeve wall with one 30 mm side
                        rail, and a channel block with three channels, 0.15, 0.25 (the products' value) and 0.35 mm
                        clearance, the value engraved on its back. Both print standing, as the sleeve does: the channels
                        closed at the bed end (the front), open at the top.

The foam hole strip is not here: it is foam, cut from each foam product's cut sheet.
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "products" / "cartridge-inserts" / "generator"))   # first: its build.py, not the slider's
sys.path.append(str(ROOT / "products" / "cartridge-slider" / "generator"))

import build as B                                                    # noqa: E402  (the cartridge inserts' builder)
import split as SP                                                   # noqa: E402
import geometry as G                                                 # noqa: E402
from geometry import PLA, PETG, add, rrect, rect, circle, ext, patched, prism, grams, to_mesh   # noqa: E402
from manifold3d import JoinType                                      # noqa: E402
import slider as C                                                   # noqa: E402

GAP = 6.0                                     # between pieces on the plate
POCKET_CLRS = (0.15, B.POCKET_CLR, 0.35)      # centre cassette pocket, clearance per side
SOCKET_RS = (1.7, B.SOCKET_R, 1.9)            # sockets over the Ø3.1 pins
PLUG = (30.0, 12.0, 2.0)                      # plug footprint: length, width, corner radius (the cassette's)
PLATE_T = B.POCKET_D + 1.6                    # tray plate: pocket depth over a 1.6 mm floor
TEXT_D, TEXT_H = 0.4, 3.2                     # engraving depth, cap height
SLIDE_CAL, SLIDE_KEEP = "22-lr", 11.8         # drawer slide: caliber, and how much of each side is kept (x)
JOINT_CLRS = (0.15, C.J_CLR, 0.35)             # side joint: channel clearance all round
JOINT_CHAN, JOINT_LIP = 36.0, 2.5             # side joint: channel piece length, wall each side of a channel


def box(x0, y0, x1, y1, z0, z1):
    return ext(rect(x0, y0, x1, y1), z0, z1)


def label(text, x, y, z_top, cap=TEXT_H, max_w=None):
    return ext(G.text2d(text, cap, max_w=max_w).translate((x, y)), z_top - TEXT_D, z_top + 1)


def on_bed(m):
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


# ---------------------------------------------------------------- 1 and 2: pin, sockets, pocket
def tray_plate():
    """Three pockets in a row and the tray's end-band pin after them."""
    pl, pw, pr = PLUG
    pitch = pl + 2 * max(POCKET_CLRS) + 4.0
    width = pw + 2 * max(POCKET_CLRS) + 6.0
    n = len(POCKET_CLRS)
    pin_x = n * pitch + 4.0
    length = pin_x + 6.0
    m = ext(rrect(length, width, 3.0), 0, PLATE_T)
    for i, clr in enumerate(POCKET_CLRS):
        x0, y0 = 3.0 + i * pitch + max(POCKET_CLRS), (width - pw) / 2
        pocket = rrect(pl, pw, pr, x0, y0).offset(clr, JoinType.Round)
        m -= ext(pocket, PLATE_T - B.POCKET_D, PLATE_T + 1)
        m -= label(f"{clr:.2f}", x0 + pl / 2, width / 2, PLATE_T - B.POCKET_D, cap=4.0)
    # the tray's pin, as on its end bands: Ø3.1, from 0.3 mm under the top to 2.2 mm over it, chamfered
    m += prism(circle(1.55, pin_x, width / 2), PLATE_T - 0.3, PLATE_T + 2.2, top=("chamfer", 0.5))
    return m, dict(pockets_clearance_mm=list(POCKET_CLRS), pocket_depth_mm=B.POCKET_D, pin_d_mm=3.1, pin_height_mm=2.2)


def support_plug():
    """A piece of centre cassette footprint with three blind sockets in its bed face, as the rail columns' feet."""
    pl, pw, pr = PLUG
    h = 6.0
    m = ext(rrect(pl, pw, pr), 0, h)
    xs = [pl / 2 + (i - 1) * 9.0 for i in range(len(SOCKET_RS))]
    for x, r in zip(xs, SOCKET_RS):
        m -= ext(circle(r, x, pw / 2), -1, 2.6)                       # 2.6 mm deep, as the rail columns' sockets
        m -= label(f"{2 * r:.1f}", x, pw / 2, h, cap=3.0)
    return m, dict(sockets_d_mm=[round(2 * r, 2) for r in SOCKET_RS], socket_depth_mm=2.6)


# ---------------------------------------------------------------- 3 and 4: split joint
def split_joint():
    """The S1-D joint cut from a short block: the joint is drawn for a tray W wide, turned about (W/2, Y0); a narrower
    W puts both hooks in a 68 mm block."""
    w = 96.0
    y0 = SP.Y0
    block = box(14, y0 - 14, w - 14, y0 + 14, 0, 10.0)                # over LOCK_Z, so the top roofs the hooks over
    with patched((SP, "W", w)):
        slabs = SP.joint()
        front = SP.cut(block, slabs)
        back = SP.cut(block, slabs, back=True)
    for nm, h in (("front", front), ("back", back)):
        assert len(h.decompose()) == 1, nm
    over = (front ^ back).volume()
    assert over < 0.05, over
    # the halves join by sliding: the back half starts DX out of line (along x) and slides into place
    slide = {f"{s:g}": round((front ^ back.translate((s, 0, 0))).volume(), 2) for s in (SP.DX, 10.0, 8.0, 4.0, 1.0, 0.0)}
    assert slide[f"{SP.DX:g}"] < 0.01 and slide["0"] < 0.01 and max(slide.values()) < 12.0, slide   # bumps only
    return front, back, dict(clearance_mm=SP.CLR, slide_dx_mm=SP.DX, overlap_at_x_mm3=slide,
                             note="pushed together 13 mm out of line, then slid into line: the two 0.6 mm bumps ride "
                                  "over the other half's hooks for the last 8 mm and drop in at 0 (the click)")


# ---------------------------------------------------------------- 5 and 6: drawer slide
def narrow(m, ws, k):
    """Keep x < k and x > ws - k, closed up: the sides of a slider part without its middle."""
    left = m ^ box(-50, -500, k, 500, -500, 500)
    right = (m ^ box(ws - k, -500, ws + 50, 500, -500, 500)).translate((-(ws - 2 * k), 0, 0))
    return left + right


def drawer_slide():
    C.set_caliber(SLIDE_CAL)
    bx, S, D, _ = C.build()
    dc, sc, sy1 = C.coupons(bx, S, D, stop=False)
    ws = C.WS
    dn, sn = narrow(dc, ws, SLIDE_KEEP), narrow(sc, ws, SLIDE_KEEP)
    for nm, part in (("drawer", dn), ("sleeve", sn)):
        assert len(part.decompose()) == 1, nm
    # the drawer piece slides right through the sleeve piece, from in front of the mouth to past its back end
    slide = max(round((dn.translate((0, dy, 0)) ^ sn).volume(), 3) for dy in range(-40, 32, 2))
    assert slide < 0.01, slide
    facts = dict(caliber=SLIDE_CAL, width_mm=round(2 * SLIDE_KEEP, 1), clearance_per_side_mm=C.CLR, rail_clearance_mm=C.RAIL_CLR,
                 slide_overlap_mm3=slide)
    return dn, C.stand_pose(sn, sy1), facts


# ---------------------------------------------------------------- 7 and 8: side joint
def side_joint():
    """The slider's dovetail from the generator (the same on every face and caliber): the first side rail on a piece of
    sleeve wall, and one channel block with a channel per clearance, stacked along z."""
    C.set_caliber(SLIDE_CAL)
    bx = C.Box()
    h, n, t = C.J
    y0, ex = -C.POCKET, C.EDGE
    zc = bx.joint()[2][0]                                          # the first side joint's height
    pz = t + 2 * max(JOINT_CLRS) + 2 * JOINT_LIP                    # one channel each
    h0 = zc - pz / 2
    win = lambda x0, x1, y1: box(x0, y0 - 1, x1, y1, zc - pz / 2, zc + pz / 2)   # noqa: E731
    bx.ls = 400.0                                                  # a long box: the channel's cap pocket stays far back
    chans = [bx.joint(c)[1] ^ win(-ex - 2, -ex + h + 1, y0 + JOINT_CHAN + 2) for c in JOINT_CLRS]   # open at the back
    y_r = y0 + 1.0 + C.J_CLR                                       # the rail's front, as on the sleeve
    rail = bx.joint()[0] ^ win(C.WS - 0.5, C.WS + h + 1, y_r + C.J_SEG + 0.5)
    rail_piece = box(C.WS - 4.0, y_r, C.WS, y_r + C.J_SEG, zc - 8.0, zc + 8.0) + rail
    back = -ex + 4.0
    block = box(-ex, y0, back, y0 + JOINT_CHAN, h0, h0 + len(JOINT_CLRS) * pz)
    cuts = [ch.translate((0, 0, k * pz)) for k, ch in enumerate(chans)]
    marks = [C.along_x(G.text2d(f"{c:g}", TEXT_H).translate((y0 + JOINT_CHAN / 2, zc + k * pz)), back - TEXT_D, back + 1)
             for k, c in enumerate(JOINT_CLRS)]
    chan_piece = block - add(cuts) - add(marks)
    for nm, m in (("rail", rail_piece), ("channels", chan_piece)):
        assert len(m.decompose()) == 1, nm
    # the channel block slides on from the front over the rail touching nothing, and once on can't move apart, up, down
    # or further back
    res = {}
    for k, c in enumerate(JOINT_CLRS):
        ch = chan_piece.translate((C.MW, 0, -k * pz))
        slide = max(round((rail_piece ^ ch.translate((0, -dy, 0))).volume(), 3) for dy in range(0, int(JOINT_CHAN) + 2, 2))
        held = {d: round((rail_piece ^ ch.translate(v)).volume(), 2) for d, v in
                (("apart", (1.0, 0, 0)), ("up", (0, 0, 1.0)), ("down", (0, 0, -1.0)), ("further", (0, 1.0, 0)))}
        assert slide < 0.01 and min(held.values()) > 0.05, (c, slide, held)
        res[f"{c:g}"] = dict(slide_overlap_mm3=slide, held_mm3=held)
    facts = dict(clearances_mm=list(JOINT_CLRS), rail_mm=[h, n, t], rail_length_mm=C.J_SEG, checks=res)
    return C.stand_pose(rail_piece, y_r + C.J_SEG), C.stand_pose(chan_piece, y0 + JOINT_CHAN), facts


# ---------------------------------------------------------------- the plate
def main():
    plate_t, f1 = tray_plate()
    plug, f2 = support_plug()
    jf, jb, f3 = split_joint()
    dn, sn, f5 = drawer_slide()
    dr, dc, f7 = side_joint()
    pieces = [("tray plate", plate_t, PLA), ("support plug", plug, PETG), ("joint front", jf, PLA), ("joint back", jb, PLA),
              ("slide drawer", dn, PLA), ("slide sleeve", sn, PETG), ("joint rail", dr, PETG), ("joint channels", dc, PETG)]
    pieces = [(nm, on_bed(m), mat) for nm, m, mat in pieces]
    size = {nm: [round(v, 1) for v in (lambda b: (b[3] - b[0], b[4] - b[1], b[5] - b[2]))(m.bounding_box())] for nm, m, _ in pieces}
    # rows: the long tray plate; the two joint halves; the slide pieces and the plug
    rows = [["tray plate"], ["joint front", "joint back"], ["slide drawer", "slide sleeve", "support plug", "joint rail", "joint channels"]]
    by = {nm: m for nm, m, _ in pieces}
    placed, y = [], 0.0
    for row in rows:
        x = 0.0
        for nm in row:
            placed.append(by[nm].translate((x, y, 0)))
            x += size[nm][0] + GAP
        y += max(size[nm][1] for nm in row) + GAP
    plate = add(placed)
    b = plate.bounding_box()
    bed = [round(b[3] - b[0], 1), round(b[4] - b[1], 1), round(b[5] - b[2], 1)]
    assert bed[0] <= 170 and bed[1] <= 170, bed                         # a 180 mm bed with room for a brim
    mesh = to_mesh(plate)
    assert mesh.is_watertight
    mesh.export(HERE / "calibration-plate.stl")
    checks = {"plate_mm": bed, "pieces": {nm: {"size_mm": size[nm], "mass_g": grams(m, mat), "material": "PETG" if mat == PETG else "PLA"}
                                         for nm, m, mat in pieces},
              "pin_and_pocket": f1, "sockets": f2, "split_joint": f3, "drawer_slide": f5, "side_joint": f7}
    (HERE / "checks.json").write_text(json.dumps(checks, indent=1) + "\n")
    print(json.dumps(checks, indent=1))


if __name__ == "__main__":
    main()

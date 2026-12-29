"""Build the calibration print: one plate that tests the printed fits the trays and sliders rely on, before a full set.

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
  5 to 9 Runner         the cartridge slider's own runner test: short pieces of a frame's channel (PETG, standing as a frame does), of a
                        runner (PETG) and of a tray's rail with its two fingers (PLA), and the real stop and spring (PETG).
  10 to 13 Clip         its clip test: the corners of a frame and of the one above it, that one twice, for it also stands beside
                        the first, turned over (all PETG, standing), and a clip.

The foam hole strip is not here: it is foam, cut from each foam product's cut sheet.
"""
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "products" / "cartridge-inserts" / "generator"))   # first: its build.py, not the slider's
sys.path.insert(1, str(ROOT / "products" / "cartridge-slider" / "generator"))

import build as B                                                    # noqa: E402  (the cartridge inserts' builder)
import split as SP                                                   # noqa: E402
import geometry as G                                                 # noqa: E402
from geometry import PLA, PETG, add, block, rrect, circle, ext, patched, prism, grams, save, size   # noqa: E402
from manifold3d import JoinType                                      # noqa: E402
import module as M                                                   # noqa: E402  (the cartridge slider's, and the three after it)
import joints as J                                                   # noqa: E402
import rail as R                                                     # noqa: E402
import tests as T                                                    # noqa: E402

GAP = 5.0                                     # between pieces on the plate, at least
AT = {"tray plate": (0, 0), "joint front": (0, 25), "joint back": (0, 51), "corner high": (78, 25), "corner low": (78, 64), "corner high 2": (0, 81), "support plug": (48, 81),
      "clip": (48, 101), "runner stop": (71, 101), "spring": (84, 85), "channel": (107, 85), "rail": (125, 25), "runner": (137, 0)}      # their lower left corners there
POCKET_CLRS = (0.15, B.POCKET_CLR, 0.35)      # centre cassette pocket, clearance per side
SOCKET_RS = (1.7, B.SOCKET_R, 1.9)            # sockets over the Ø3.1 pins
PLUG = (30.0, 12.0, 2.0)                      # plug footprint: length, width, corner radius (the cassette's)
PLATE_T = B.POCKET_D + 1.6                    # tray plate: pocket depth over a 1.6 mm floor
TEXT_D, TEXT_H = 0.4, 3.2                     # engraving depth, cap height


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
    blk = block(14, y0 - 14, w - 14, y0 + 14, 0, 10.0)                # over LOCK_Z, so the top roofs the hooks over
    with patched((SP, "W", w)):
        slabs = SP.joint()
        front = SP.cut(blk, slabs)
        back = SP.cut(blk, slabs, back=True)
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


# ---------------------------------------------------------------- 5 to 13: the slider's runner and clip tests
def slider():
    """Its test pieces as they print: [(name, solid, material)]. The slider's own checks (test_is_real) see that they are cut from the real parts and stop, hold and let go as those do; here, that they go together as they are."""
    run, clip = T.runner_test(), T.clip_test()
    rides = run["runner"].translate((0, 0, R.CHANNEL_MID - R.RUN_MID))
    slides = max(M.ov(run["channel"], rides.translate((0, -y, 0))) for y in range(0, 132, 4))
    hooked = M.ov(clip["corner-low"], clip["corner-high"]) + M.ov(clip["corner-low"] + clip["corner-high"], J.clip_at("over", 0))
    assert max(slides, hooked) < 0.05, (slides, hooked)
    pieces = [("channel", "channel", run["channel"]), ("runner", "runner", run["runner"]), ("rail", "rail", run["rail"]), ("runner stop", "runner-stop", R.runner_stop()), ("spring", "runner-spring", R.spring()),
              ("corner low", "corner-low", clip["corner-low"]), *((nm, "corner-high", clip["corner-high"]) for nm in ("corner high", "corner high 2")), ("clip", "clip", J.clip())]
    return [(nm, M.printed(file, m), PLA if M.prints_as(file).material == "PLA" else PETG) for nm, file, m in pieces], dict(
        runner_up_and_down_mm=2 * R.PLAY_Z, tab_in_its_slot_mm=J.SIDE, runner_in_the_channel_mm3=slides, corners_and_clip_mm3=hooked)


# ---------------------------------------------------------------- the plate
def main():
    plate_t, f1 = tray_plate()
    plug, f2 = support_plug()
    jf, jb, f3 = split_joint()
    more, f4 = slider()
    pieces = [("tray plate", plate_t, PLA), ("support plug", plug, PETG), ("joint front", jf, PLA), ("joint back", jb, PLA), *more]
    pieces = [(nm, on_bed(m), mat) for nm, m, mat in pieces]
    dims = {nm: size(m, 1) for nm, m, _ in pieces}
    assert set(AT) == set(dims), set(AT) ^ set(dims)
    placed = [m.translate((*AT[nm], 0)) for nm, m, _ in pieces]
    apart = min(a.min_gap(b, 2 * GAP) for k, a in enumerate(placed) for b in placed[:k])
    assert apart >= GAP, apart
    plate = add(placed)
    bed = size(plate, 1)
    assert bed[0] <= 170 and bed[1] <= 170, bed                         # a 180 mm bed with room for a brim
    save(plate, HERE / "calibration-plate.stl", rest=False)
    checks = {"stl_sha1": hashlib.sha1((HERE / "calibration-plate.stl").read_bytes()).hexdigest(), "plate_mm": bed, "pieces": {nm: {"at_mm": list(AT[nm]), "size_mm": dims[nm], "mass_g": grams(m, mat), "material": "PETG" if mat == PETG else "PLA"}
                                         for nm, m, mat in pieces},
              "pin_and_pocket": f1, "sockets": f2, "split_joint": f3, "slider": f4}
    (HERE / "checks.json").write_text(json.dumps(checks, indent=1) + "\n")
    print(json.dumps(checks, indent=1))


if __name__ == "__main__":
    main()

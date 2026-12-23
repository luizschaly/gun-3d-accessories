"""Cartridge slider: a 50-round box for a wall of boxes, a sleeve and a drawer with our hexagonal holes, for every
caliber; the silica cassette rides on the drawer.

    cd products/cartridge-slider
    python3 generator/build.py

Writes models/v11/<caliber>/ (both drawers), models/v11/accessories/ (the base, the key and the stop bumper), models/v11/module.json and walls.json, and
config.json, then refreshes the viewer's small copies. The geometry is in generator/slider.py: the sleeve (the module's full
width, the same dovetail joint on all four faces, the seat lock's tongues and dimples, the mouth, the sill and the
lock's hole, the floor rails), the drawer (a light tray and the deck with the holes that clicks in on its posts, a plate with slots for the front's hooks and arm, the rails'
grooves, the stop's two pinch fingers, two arms behind it that carry the silica cassette) and the sealing front (four hooks, the click arm, the lock
strip, a sponge strip round its skirt), sized for each caliber from the cartridge inserts' hole and block height in one
modular size: the .308 Win box (50 rounds, 10 staggered rows of 5) is the module; every caliber's box has its width and
depth and its height or half of it (slider.py: REF_CID, LAYOUTS), and holds 50 rounds (the .22 LR 100).

Every caliber also gets the foam drawer (the "foam" variant): under a drop-in 6.35 mm closed-cell foam pad only the
floor with the round openings and the posts, as in the standard one, that carry the pad; the rounds stand on the floor, the foam holds them
upright. The box, its front and its cassette are the same files for both drawers.

Coordinates in config.json are the drawer's: the drawer stands on z = 0, shut; the sleeve sits fl (its floor) lower.
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import slider as C                                                   # noqa: E402
from slider import CP, F, PLA, ext, grams, save                     # noqa: E402
from geometry import refresh_viewer                                  # noqa: E402

PROD = C.PROD
C_PAD = F.C_FOAM
ALL = [c["id"] for c in C.CI_CALS]                                   # 9mm, .45, .38 TPC, .357, .22 LR, .308
VERSION = dict(key="v11", title="A wall of boxes, with its weak points fixed", version="11.0",
               description="A sleeve and a drawer in one modular size: every caliber's box has the .308 box's width and depth and "
                           "its height or half of it, and the same low dovetail joins it to the boxes above, below and beside it, "
                           "sliding on from the front. A seat lock clicks each box into place, so a wall holds together and doesn't "
                           "rattle. The drawer clicks shut and locks itself; a sealing front closes the sleeve's mouth with a foam "
                           "strip; the silica cassette rides behind the drawer and comes out with it. The open drawer stops solid; pinch its "
                           "two side fingers to take it out. A base keeps a box on its own from tipping over, and a small key locks a box to "
                           "its base or to the box below. The sleeve is PETG with thicker sides, the front holds on with four hooks and soft "
                           "bumpers take the knock at the stop. 50 rounds (the .22 LR 100) in "
                           "staggered rows of hexagonal holes, in a thin deck that clicks into a light drawer.")
DESIGN = "C3 + C4 + seat lock + P8 + P9 + P10 + P11"
C_KEY = "#E3A33B"
C_CAS, C_LID = "#E3A33B", "#C98A2A"                    # the cartridge inserts' cassette colours
PAD_R, PAD_T = 5.0, 0.4                                # cassette print pads (mouse ears): radius, thickness; snip them off
LABEL_W, LABEL_H, LABEL_D = 34.0, 4.0, 0.6             # caliber on the cassette lid: band width, cap height, depth
# typical loaded weights, g (assumptions: they set how far the base's toes must reach)
ROUND_G = {"22-lr": 3.4, "9mm-luger": 12.0, "38-tpc": 15.0, "45-acp": 21.0, "357-mag": 16.0, "308-win": 24.0}
HALF, FULL = "9mm-luger", "308-win"                    # the walls' boxes: a half-height and a full-height caliber

# PrusaSlicer 2.7.2 estimates of the files below, per nozzle, caliber and part: time, grams. "0.4": 0.2 mm layers, 0.45 mm
# lines; "0.6": 0.3 mm layers, 0.65 mm lines. "Light", 10 % gyroid, 4 top and 3 bottom layers: in PLA with 2 perimeters the drawer,
# its hole deck, the foam drawer ("drawer-light"), the fit test's drawer piece, the deck-click test (its two strips), the base and the
# key; in PETG with 3 perimeters (0.6: 2) the sleeve (standing), the sleeve without side joints ("sleeve-column") and the fit
# test's sleeve piece. "Full", 3 perimeters (0.6: 2), 15 % and 5 / 4 layers: the seal test cup (PLA, on its back), in PETG the
# sealing front (face down) and the silica cassette and lid, in TPU the stop's two bumpers. Speeds, mm/s (MK3S class): perimeters
# 45, outer and small ones 25, infill 80, top 40, first layer 20, travel 180. No brims. Refreshed by hand after a change (see the
# README; tools/estimates.py tells which).
SLICED = {
    "0.4": {
        "9mm-luger": {"sleeve": ("14h30", 130.8), "sleeve-column": ("14h09", 129.7), "front": ("1h19", 15.5), "seal-cup": ("1h36", 21.1), "coupon-sleeve": ("4h24", 39.1), "coupon-drawer": ("1h19", 12.3), "deck-click": ("1h15", 12.9), "cassette": ("1h05", 7.6), "cassette-lid": ("0h08", 1.3), "drawer": ("5h12", 53.5), "drawer-light": ("4h23", 47.0), "deck": ("1h12", 13.3)},
        "45-acp": {"sleeve": ("14h27", 130.8), "sleeve-column": ("14h09", 129.7), "front": ("1h20", 15.6), "seal-cup": ("1h36", 21.1), "coupon-sleeve": ("4h25", 39.1), "coupon-drawer": ("1h18", 11.7), "deck-click": ("1h11", 11.5), "cassette": ("1h06", 7.6), "cassette-lid": ("0h08", 1.3), "drawer": ("5h21", 52.5), "drawer-light": ("4h26", 45.3), "deck": ("0h55", 9.2)},
        "38-tpc": {"sleeve": ("14h27", 130.8), "sleeve-column": ("14h09", 129.7), "front": ("1h20", 15.6), "seal-cup": ("1h36", 21.1), "coupon-sleeve": ("4h25", 39.1), "coupon-drawer": ("1h19", 12.3), "deck-click": ("1h15", 13.0), "cassette": ("1h05", 7.6), "cassette-lid": ("0h08", 1.3), "drawer": ("5h13", 53.5), "drawer-light": ("4h23", 47.0), "deck": ("1h12", 13.3)},
        "357-mag": {"sleeve": ("19h38", 185.8), "sleeve-column": ("18h40", 174.7), "front": ("1h58", 26.5), "seal-cup": ("2h21", 33.1), "coupon-sleeve": ("5h59", 54.3), "coupon-drawer": ("1h25", 12.7), "deck-click": ("1h20", 13.1), "cassette": ("2h09", 17.3), "cassette-lid": ("0h08", 1.3), "drawer": ("7h31", 74.7), "drawer-light": ("6h42", 68.2), "deck": ("1h03", 11.0)},
        "22-lr": {"sleeve": ("14h33", 130.8), "sleeve-column": ("14h09", 129.7), "front": ("1h20", 15.6), "seal-cup": ("1h36", 21.1), "coupon-sleeve": ("4h25", 39.1), "coupon-drawer": ("1h21", 12.6), "deck-click": ("1h28", 13.7), "cassette": ("1h05", 7.6), "cassette-lid": ("0h08", 1.3), "drawer": ("5h31", 54.3), "drawer-light": ("4h21", 45.6), "deck": ("1h40", 14.4)},
        "308-win": {"sleeve": ("19h38", 185.8), "sleeve-column": ("18h42", 174.7), "front": ("1h58", 26.5), "seal-cup": ("2h21", 33.1), "coupon-sleeve": ("5h58", 54.3), "coupon-drawer": ("1h55", 16.2), "deck-click": ("1h42", 16.2), "cassette": ("2h07", 17.4), "cassette-lid": ("0h08", 1.3), "drawer": ("8h54", 86.4), "drawer-light": ("8h02", 79.9), "deck": ("1h10", 12.7)},
        "accessories": {"stack-base": ("1h41", 23.5), "key": ("0h02", 0.25), "bumpers": ("0h01", 0.15)},
    },
    "0.6": {
        "9mm-luger": {"sleeve": ("7h00", 133.6), "sleeve-column": ("6h44", 130.1), "front": ("0h39", 16.2), "seal-cup": ("0h49", 21.8), "coupon-sleeve": ("2h09", 39.1), "coupon-drawer": ("0h42", 12.1), "deck-click": ("0h40", 13.5), "cassette": ("0h37", 7.5), "cassette-lid": ("0h05", 1.3), "drawer": ("2h52", 58.4), "drawer-light": ("2h30", 51.5), "deck": ("0h47", 16.3)},
        "45-acp": {"sleeve": ("6h59", 133.6), "sleeve-column": ("6h44", 130.1), "front": ("0h39", 16.2), "seal-cup": ("0h49", 21.8), "coupon-sleeve": ("2h09", 39.1), "coupon-drawer": ("0h41", 11.4), "deck-click": ("0h37", 11.4), "cassette": ("0h37", 7.5), "cassette-lid": ("0h05", 1.3), "drawer": ("2h52", 57.3), "drawer-light": ("2h31", 49.7), "deck": ("0h35", 9.8)},
        "38-tpc": {"sleeve": ("6h59", 133.6), "sleeve-column": ("6h43", 130.1), "front": ("0h39", 16.2), "seal-cup": ("0h49", 21.8), "coupon-sleeve": ("2h09", 39.1), "coupon-drawer": ("0h42", 12.1), "deck-click": ("0h40", 13.5), "cassette": ("0h37", 7.5), "cassette-lid": ("0h05", 1.3), "drawer": ("2h53", 58.4), "drawer-light": ("2h30", 51.5), "deck": ("0h47", 16.4)},
        "357-mag": {"sleeve": ("9h21", 186.4), "sleeve-column": ("8h54", 177.4), "front": ("1h00", 28.8), "seal-cup": ("1h13", 34.6), "coupon-sleeve": ("2h52", 53.6), "coupon-drawer": ("0h44", 12.5), "deck-click": ("0h41", 13.5), "cassette": ("1h11", 17.0), "cassette-lid": ("0h05", 1.3), "drawer": ("4h15", 83.8), "drawer-light": ("3h53", 76.5), "deck": ("0h36", 13.1)},
        "22-lr": {"sleeve": ("6h59", 133.6), "sleeve-column": ("6h43", 130.1), "front": ("0h39", 16.2), "seal-cup": ("0h49", 21.8), "coupon-sleeve": ("2h09", 39.1), "coupon-drawer": ("0h45", 12.2), "deck-click": ("0h47", 13.8), "cassette": ("0h37", 7.5), "cassette-lid": ("0h05", 1.3), "drawer": ("3h01", 58.8), "drawer-light": ("2h32", 49.6), "deck": ("1h01", 15.3)},
        "308-win": {"sleeve": ("9h21", 186.5), "sleeve-column": ("8h54", 177.4), "front": ("1h01", 28.8), "seal-cup": ("1h13", 34.6), "coupon-sleeve": ("2h52", 53.6), "coupon-drawer": ("0h59", 15.9), "deck-click": ("0h55", 16.6), "cassette": ("1h10", 17.0), "cassette-lid": ("0h05", 1.3), "drawer": ("5h03", 97.2), "drawer-light": ("4h36", 89.8), "deck": ("0h44", 14.7)},
        "accessories": {"stack-base": ("1h04", 31.4), "key": ("0h01", 0.27), "bumpers": ("0h01", 0.14)},
    },
}
# The nozzle profiles above, for the viewer's planner (the cartridge inserts' print profiles, PLA).
PROFILES = {"0.4": {"nozzle": 0.4, "layer_height": 0.2, "extrusion_width": 0.45, "perimeters": 2, "infill": "10 % gyroid",
                    "note": "top / bottom layers 4 / 3; the PETG sleeve 3 perimeters; the front, cassette, lid and seal test cup 3 perimeters, 15 %, 5 / 4"},
            "0.6": {"nozzle": 0.6, "layer_height": 0.3, "extrusion_width": 0.65, "perimeters": 2, "infill": "10 % gyroid",
                    "note": "about half the print time; the springs and the hex holes are coarser: print the fit test at 0.6 too"}}


def tsum(*ts):
    m = sum(int(t.split("h")[0]) * 60 + int(t.split("h")[1]) for t in ts)
    return f"{m // 60}h{m % 60:02d}"


def sliced(cid, part, nozzle="0.4"):
    t = SLICED[nozzle].get(cid, {}).get(part)
    if t is None:                                      # not sliced yet: slice it and add it above
        print(f"  no slicer estimate for {cid} {part} at {nozzle}", flush=True)
        return ("0h00", 0.0)
    return t


# ---------------------------------------------------------------- the silica cassette
def cassette(box, D, rep):
    """The silica cassette on the drawer's carrier arms: the cartridge inserts' cassette (1.2 mm walls, 1.0 mm vent
    slots, a vented lid with a locating lip), between the arms, SILICA_CLR under the roof, with a rib down each end (45
    degree foot) in a slot in each arm, the caliber engraved in the lid. Checks: it clears the sleeve and the drawer, the
    drawer holds it fore and aft, it lifts straight off, and it comes out of the sleeve with the drawer and its front
    (springs flexed). Returns the body and lid (assembled), the body as printed (with corner pads) and the silica grams."""
    fl = box.floor
    _, _, fp = box.carrier()
    body, lid, _, gel_g = C.G.cassette(fp, box.hin - C.SILICA_CLR)
    body, lid = body.translate((0, 0, fl)), lid.translate((0, 0, fl))
    yc = (fp[2] + fp[3]) / 2
    o, w, _ = C.CAS_RIB
    x = fp[0]
    full = ext(C.rect(x - o, yc - w / 2, x + 0.01, yc + w / 2), fl + 1.6, fl + C.HD - 0.5)
    foot = C.Manifold.batch_hull([ext(C.rect(x - 0.01, yc - w / 2, x + 0.01, yc + w / 2), fl + 1.0, fl + 1.01),
                                  ext(C.rect(x - o, yc - w / 2, x + 0.01, yc + w / 2), fl + 1.6, fl + 1.61)])
    rib = full + foot
    body += rib + C.mirror_box(rib, C.WS / 2)
    top = fl + box.hin - C.SILICA_CLR
    keep = C.G.rrect(LABEL_W, C.SILICA_T - 2.4, 1.0, C.WS / 2 - LABEL_W / 2, fp[2] + 1.2)
    lid += ext(keep, top - 1.2, top)
    lid -= ext(C.G.text2d(C.INS["label"], LABEL_H, max_w=LABEL_W - 4).translate((C.WS / 2, yc)), top - LABEL_D, top + 1)
    pads = C.add([ext(F.circle(PAD_R, xx, yy, 48), fl, fl + PAD_T) for xx in fp[:2] for yy in fp[2:]])
    printed = body + pads
    assert C.components(body) == 1 and C.components(lid) == 1 and C.components(printed) == 1
    S, ov = box.seated, C.ov
    r = {"footprint_mm": [round(fp[1] - fp[0], 2), C.SILICA_T], "sleeve_overlap_mm3": ov(S, body + lid), "drawer_overlap_mm3": ov(D, body + lid),
         "held_by_drawer_mm3": {k: ov(D, body.translate(v)) for k, v in (("forward", (0, -0.5, 0)), ("back", (0, 0.5, 0)))},
         "lifts_off_mm3": C.sweep(D, body + lid, (0, 0, 1), C.HD + 2, 1), "rise_in_sleeve_mm": C.SILICA_CLR,
         "rib_engaged_mm": round(C.HD - 0.5 - 1.6, 1)}
    box.flexed = True
    unit = box.drawer(stop=False) + box.make_front()[0] + body + lid   # the stop's bumps flexed in
    box.flexed = False
    r["out_with_drawer_mm3"] = C.sweep(S, unit, (0, -1, 0), C.LD + C.SILICA_T + C.POCKET + 10)
    r["silica_g"] = gel_g
    r["g_petg"] = [grams(printed, C.G.PETG), grams(lid, C.G.PETG)]
    assert max(r["sleeve_overlap_mm3"], r["drawer_overlap_mm3"], r["lifts_off_mm3"], r["out_with_drawer_mm3"]) < 0.01, r
    assert min(r["held_by_drawer_mm3"].values()) > 0.5, r
    rep["cassette"] = r
    rep["droop_deg_and_front_drop_mm"] = C.droop(box, S, D + body + lid, C.open_soft())
    return body, lid, printed, gel_g


def d_full():
    """How far the drawer comes out for the cassette to clear the sleeve's mouth (10 mm clear)."""
    return -(C.LD + C.REAR_CLR + C.SILICA_T + C.POCKET + 10.0)


# ---------------------------------------------------------------- the animation (config.json "animations", played by the viewer)
FIT = 30.0                                             # the animation starts with the sealing front this far off the drawer
BASE_SLIDE = 120.0                                     # ... and the base this far behind its place
BASE_FILE = f"models/{VERSION['key']}/accessories/stack-base.stl"
KEY_VIEW, KEY_FILE = (f"models/{VERSION['key']}/accessories/{n}.stl" for n in ("_assembly/key", "key"))   # in place; as it prints
BUMPER_FILE = f"models/{VERSION['key']}/accessories/bumper.stl"
KEY_OUT = 30.0                                         # ... and the key this far in front of its place
GHOST, SOLID = {"sleeve": {"alpha": 0.3}}, {"sleeve": {"alpha": 1}}


def other_box(n, rel, foam, pos, x, y, z, ov):
    """Box n of the animation, shut, at x, y, z (drawer frame): sleeve, drawer, hole deck or foam pad, front, its seat tongues and
    channels (overlays)."""
    cid, g, b = C.CID, [f"box{n}", f"box{n}s"], f", box {n}"          # box{n}s: the solid parts, hidden until the wall
    fl = pos["fl"]
    items = [C.A_item(f"sleeve{n}", rel + f"{cid}_sleeve.stl", "Sleeve" + b, C.C_SLEEVE, (x, y + pos["sl_y"], z - fl), g, stand=True, alpha=0),
             C.A_item(f"drawer{n}", rel + f"{cid}_drawer{'-foam' if foam else ''}.stl", "Drawer" + b, C.C_DRAWER, (x, y, z), g, alpha=0)]
    if not foam:
        items.append(C.A_item(f"deck{n}", rel + f"{cid}_hole-deck.stl", "Hole deck" + b, C.C_DRAWER, (x, y, z + C.deck_z()), g, alpha=0))
    if foam:
        items.append(C.A_item(f"pad{n}", rel + f"{cid}_foam-pad.stl", "Foam pad" + b, C_PAD, (x, y, z + C.HD - F.RECESS), g, alpha=0))
    return items + [C.A_item(f"front{n}", rel + f"_assembly/{cid}_sealing-front.stl", "Sealing front" + b, C.C_FRONT, (x, y, z - fl), g, alpha=0),
                    C.A_item(f"tongues{n}", rel + ov["tongues"], "Seat tongues" + b, C.C_SLEEVE, (x, y, z - fl), [f"box{n}", "tongues"], overlay=True),
                    C.A_item(f"chans{n}", rel + ov["channels"], "Channels" + b, C.C_SLEEVE, (x, y, z - fl), [f"box{n}", "joint"], overlay=True)]


def animation(box, ov, rel, pos, rep, foam=False, pads=None, posts=None):
    """The sealing front once; the silica cassette onto the drawer; the hole deck (foam: the pad) and the rounds; in, locked and
    sealed; unlocked and open; the cassette off and back; then two more boxes slide on, on top and beside, and the seat
    lock clicks them in place."""
    S_, cid, fl = C.S_, C.CID, pos["fl"]
    oy, full = C.open_soft(), d_full()
    start = full
    zc = (box.hs - fl) / 2
    lift, lid_up, tooth = 30.0, 25.0, C.TOOTH[1] + 0.2
    dr, sf = ["drawer"], ["drawer", "sealfront"]
    items = [C.A_item("sleeve", rel + f"{cid}_sleeve.stl", "Sleeve", C.C_SLEEVE, (0, pos["sl_y"], -fl), stand=True),
             C.A_item("drawer", rel + f"{cid}_drawer{'-foam' if foam else ''}.stl", "Foam drawer" if foam else "Drawer", C.C_DRAWER, (0, start, 0), dr),
             {"id": "rounds", "rounds": True, "name": "Rounds", "at": [0, round(start, 2), lift + 30], "group": dr, "alpha": 0},
             C.A_item("front", rel + ov["front_body"], "Sealing front", C.C_FRONT, (0, start - FIT, -fl), sf),
             C.A_item("strip", rel + f"_assembly/{cid}_foam-strip.stl", "Sponge strip", C.C_STRIP, (0, start - FIT, -fl), sf),
             C.A_item("latch", rel + ov["latch"], "Lock strip", C.C_FRONT, (0, start - FIT, -fl), sf + ["latch"]),
             C.A_item("arm", rel + ov["arm"], "Click arm", C.C_FRONT, (0, start - FIT, -fl), sf + ["click"], overlay=True),
             C.A_item("groove", rel + ov["groove"], "Roof groove", C.C_SLEEVE, (0, 0, -fl), ["click"], overlay=True),
             C.A_item("sill", rel + ov["sill"], "Sill", C.C_SLEEVE, (0, 0, -fl), ["lockzone"], overlay=True),
             C.A_item("carrier", rel + ov["carrier"], "Carrier arms", C.C_DRAWER, (0, start, -fl), dr + ["carry"], overlay=True),
             C.A_item("cas", rel + f"_assembly/{cid}_silica-cassette.stl", "Silica cassette", C_CAS, (0, start, pos["cas_z"] + lift), dr + ["cassette"]),
             C.A_item("caslid", rel + f"{cid}_silica-cassette-lid.stl", "Silica cassette lid", C_LID, (0, start, pos["lid_z"] + lift + lid_up),
                      dr + ["cassette"], flip=True),
             C.A_item("dimples", rel + ov["dimples"], "Seat dimples", C.C_SLEEVE, (0, 0, -fl), ["dimples"], overlay=True),
             C.A_item("rails", rel + ov["rails"], "Rails", C.C_SLEEVE, (0, 0, -fl), ["joint"], overlay=True),
             C.A_item("fingers", rel + ov["fingers"], "Stop fingers", C.C_DRAWER, (0, start, -fl), dr + ["stopf"], overlay=True),
             C.A_item("bumpers", rel + ov["bumpers"], "Stop bumpers", C.C_TPU, (0, start, -fl), dr + ["stopf"]),
             C.A_item("base", BASE_FILE, "Base", C.C_SLEEVE, (0, BASE_SLIDE, -fl - C.BASE_T), ["base"], alpha=0),
             C.A_item("key", KEY_VIEW, "Key", C_KEY, (0, -KEY_OUT, -fl), ["key"], alpha=0),
             C.arrow("pull", (0, -30, 0), (C.WS / 2, start - C.POCKET - C.FACE_T - 3, zc), dr),
             C.arrow("push", (0, 30, 0), (C.WS / 2, start - C.POCKET - C.FACE_T - 35, zc), dr)]
    if foam:
        items.append(C.A_item("pad", rel + f"{cid}_foam-pad.stl", "Foam pad", C_PAD, (0, start, C.HD - F.RECESS + lift), dr, alpha=0))
    else:
        items.append(C.A_item("deck", rel + f"{cid}_hole-deck.stl", "Hole deck", C.C_DRAWER, (0, start, C.deck_z() + lift), dr, alpha=0))
    far = box.ls + C.POCKET + 40.0
    items += other_box(2, rel, foam, pos, 0, -far, box.hs, ov) + other_box(3, rel, foam, pos, C.MW, -far, 0, ov)
    seat, ck, lk, stop = rep["seat"], rep["click"], rep["lock"], rep["stop"]
    steps = [
        S_(f"First, once: push the sealing front onto the drawer. Its four hooks go through the slots in the drawer's plate, flex "
           f"{C.BARB:g} mm and their barbs catch behind it; the sponge strip goes in the channel round its skirt.",
           {"sealfront": {"move": [0, FIT, 0]}, "front": {"hl": 1}}, 1.6, 2.0),
        S_(f"The silica cassette: fill it with about {rep['silica_g']:g} g of silica gel beads and press the lid on.",
           {"caslid": {"move": [0, 0, -lid_up]}}, 1.2, 1.2),
        S_("Drop it between the two arms behind the drawer: a rib down each of its ends slides into a slot in each arm.",
           {"cassette": {"move": [0, 0, -lift]}, "carry": {"hl": 1}}, 1.4, 1.8)]
    if foam:
        steps += [
            S_(f"Cut the pad from {F.SHEET_PAD} mm closed-cell foam (cut sheet included) and drop it into the drawer's recess.",
               {"pad": {"alpha": 1, "move": [0, 0, -lift], "hl": 1}}, 1.4, 1.4),
            S_(f"The rounds go in through the pad's Ø{pads['dia']:.2f} holes and stand on the floor; the foam holds them upright.",
               {"rounds": {"alpha": 1, "move": [0, 0, -lift - 30]}}, 1.6, 1.8)]
    else:
        steps += [
            S_("Once: press the hole deck into the drawer. It rests on the posts and clicks in under four bumps in the end walls.",
               {"deck": {"alpha": 1, "move": [0, 0, -lift], "hl": 1}}, 1.4, 1.6),
            S_("The rounds stand on the floor: a low ring holds each case base, the deck's hexagonal holes hold them upright.",
               {"rounds": {"alpha": 1, "move": [0, 0, -lift - 30]}}, 1.6, 1.8)]
    steps += [
        S_("Push the drawer in by its front (sleeve shown see-through)…", {**GHOST, "drawer": {"move": [0, -2.6 - start, 0]}, "push": {}}, 2.6, 0.2),
        S_("…the sill under the face lifts the lock's tooth…", {**GHOST, "drawer": {"move": [0, 1.4, 0]}, "latch": {"move": [0, 0, tooth], "hl": 1},
                                                               "lockzone": {"hl": 1}, "push": {}}, 0.6, 0.6),
        S_(f"…and it drops into the sill's hole as the face meets the sleeve; the click arm's bump drops into its groove in the roof. "
           f"Shut, locked, and sealed by the {C.FOAM[0]:g} × {C.FOAM[1]:g} mm sponge strip all round the mouth.",
           {**GHOST, "drawer": {"move": [0, 1.2, 0]}, "latch": {"move": [0, 0, -tooth], "hl": 1}, "click": {"hl": 1}, "lockzone": {"hl": 1}}, 0.6, 2.6),
        S_(f"To open, lift the lock strip's free end ({lk['strip_end_lift_mm']:g} mm) with a thumbnail under its chamfered corner…",
           {**SOLID, "latch": {"move": [0, 0, tooth], "hl": 1}}, 0.8, 1.4),
        S_(f"…and pull by the finger pull: the click lets go (about {ck['pull_out_force_n_est']:g} N, an estimate).",
           {**GHOST, "drawer": {"move": [0, -4, 0]}, "pull": {}, "click": {"hl": 1}}, 1.0, 1.0),
        S_("Let go of the strip; the drawer slides out on the floor rails, the cassette with it.",
           {**GHOST, "latch": {"move": [0, 0, -tooth]}, "drawer": {"move": [0, oy + 4, 0]}, "pull": {}, "cassette": {"hl": 1}}, 2.4, 0.4),
        S_(f"Open: {C.rows_out(oy)} of the {C.NROWS} rows are out. The cassette at the back keeps the drawer level: "
           f"{rep['droop_deg_and_front_drop_mm'][0]:g}° of tip.", SOLID, 0.6, 2.4),
        S_(f"It stops softly: a TPU bumper on a finger in each side of the drawer meets the end of its groove in the sleeve and gives about "
           f"{rep['bumper']['gives_mm']:g} mm; behind it, a square bump stops the drawer solid.", {**GHOST, "stopf": {"hl": 1}}, 0.6, 2.2),
        S_(f"To change the silica, pinch the two fingers where they stand out of the mouth (about {stop['pinch_travel_mm']:g} mm each), pull "
           "the drawer all the way out and lift the cassette off its arms. Nothing is reached at the box's sides.",
           {**SOLID, "stopf": {"hl": 1}, "drawer": {"move": [0, full - oy, 0]}, "cassette": {"move": [0, 0, lift], "hl": 1}, "pull": {}}, 1.8, 2.2),
        S_("Back on, and back in: it locks itself again.", {**GHOST, "cassette": {"move": [0, 0, -lift]}, "drawer": {"move": [0, -full - 1.2, 0]},
                                                          "latch": {"move": [0, 0, tooth]}, "push": {}}, 2.4, 0.2),
        S_("Locked.", {**SOLID, "drawer": {"move": [0, 1.2, 0]}, "latch": {"move": [0, 0, -tooth]}}, 0.5, 0.8),
        S_(f"A box on its own would tip over with its full drawer open, so it stands on a base: it slides on as onto a box below, and "
           f"two toes reach {C.BASE_TOE:g} mm in front of it.", {"base": {"alpha": 1, "move": [0, -BASE_SLIDE, 0], "hl": 1}}, 2.2, 2.4),
        S_("Push the key in at the front, in the seam: it holds a tongue in the box's floor down in a pocket in the base, so pulling the "
           "drawer can't pull the box off. The same key goes between two stacked boxes, and parks in the slot in the base's toe.",
           {"key": {"alpha": 1, "move": [0, KEY_OUT, 0], "hl": 1}}, 1.8, 2.6),
        S_(f"A wall: one {C.J[0]:g} mm dovetail on every face. Two rails on the roof, one on the right side (two on a full-height "
           "box); channels to match in the floor and the left side, closed at the front.", {"joint": {"hl": 1}, "box2s": {"alpha": 1}, "box3s": {"alpha": 1}, "base": {"alpha": 0}, "key": {"alpha": 0}}, 0.6, 2.6),
        S_("Another box slides on from the front, its floor channels over the roof rails…", {"box2": {"move": [0, far - 8, 0]}, "joint": {"hl": 1}}, 2.2, 0.2),
        S_(f"…and the bump on a spring tongue in its floor rides flush over the roof, then clicks into a dimple in it as the fronts "
           f"come into line. Seated: held back and forward (about {seat['floor']['release_n_est']:g} N to pull it off, an estimate).",
           {"box2": {"move": [0, 8, 0]}, "tongues": {"hl": 1}, "dimples": {"hl": 1}}, 0.8, 2.6),
        S_("The same beside it: a box slides on with its left channel over the side rail…", {"box3": {"move": [0, far - 8, 0]}, "joint": {"hl": 1}}, 2.2, 0.2),
        S_(f"…and the tongue in its left wall clicks into a dimple in this box's right side. That tongue stays flexed "
           f"{seat['side']['seated_flex_mm']:g} mm: it presses the joint against its flanks, so the boxes don't rattle "
           f"(about {seat['side']['release_n_est']:g} N to pull a box off, an estimate).",
           {"box3": {"move": [0, 8, 0]}, "tongues": {"hl": 1}, "dimples": {"hl": 1}}, 0.8, 3.0),
        S_("Every box in a wall is held in place, the first one too. Take a wall apart from the top right: pull a box forward "
           "past its seat lock, and it slides off.", {}, 0.4, 3.0)]
    return {"name": ("The foam pad, " if foam else "The hole deck, ") + "the silica cassette, locking, opening, and a wall",
            "items": items, "steps": steps}


# ---------------------------------------------------------------- one caliber
def build_caliber(prod, ver, cid):
    """One caliber: writes <prod>/models/<ver>/<cid>/ and returns its config.json entry, the standard drawer's, with the
    foam drawer's under "variant_fields": {"foam": ...}. The box is the same for both."""
    C.set_caliber(cid)
    CAL, INS = C.CAL, C.INS
    out, rel, st = prod / "models" / ver / cid, f"models/{ver}/{cid}/", cid
    for f in out.rglob("*") if out.exists() else []:
        if f.is_file():
            f.unlink()
    box, S, D, rep = C.build()
    fl = box.floor
    cb, cl, cp, gel_g = cassette(box, D, rep)
    rep["silica_g"] = gel_g
    save(C.stand_pose(S, box.ls), out / f"{st}_sleeve.stl")
    Dt, deck, dposts = C.hole_deck(box, D)               # the standard drawer: the light tray, and the deck with the holes
    C.deck_checks(box, S, Dt, deck, dposts, cb + cl, ROUND_G[cid], rep)
    rep["drawer_g"], rep["deck_g"] = grams(Dt, PLA), grams(deck, PLA)
    dc, sc, sy1 = C.coupons(box, S, Dt, rep)
    save(cp, out / f"{st}_silica-cassette.stl")                                             # as printed: with its pads
    save(cb, out / "_assembly" / f"{st}_silica-cassette.stl")                               # as used, for the viewer
    save(cl, out / f"{st}_silica-cassette-lid.stl", flip_it=True)                          # plate on the bed, lip up
    pos = dict(fl=fl, sl_y=round(S.bounding_box()[1], 2), cas_z=round(cb.bounding_box()[2] - fl, 2), lid_z=round(cl.bounding_box()[2] - fl, 2))
    # the foam drawer: under a drop-in pad only the floor with the round openings and a few posts that carry the pad
    Df, pads = C.foam_pad(box, D)
    light, posts, _ = C.light_drawer(box, Df, fl + C.HD - F.RECESS)
    rep["light_saves_g"] = round(grams(Df, PLA) - grams(light, PLA), 1)
    rep["posts"] = [[round(x, 2), round(y, 2), round(r, 2)] for x, y, r in posts]
    rounds = F.stand_in_rounds(CAL, C.holes(), fl + CAL["floor"])
    rep["rounds_overlap_mm3"] = round((rounds ^ light).volume(), 3)
    assert rep["rounds_overlap_mm3"] < 0.01, rep
    Df = light
    pads["overlap"] = round((pads["solid"] ^ Df).volume(), 3)
    assert pads["overlap"] < 0.5, pads["overlap"]
    assert C.components(Df) == 1
    C.foam_stop_checks(box, S, Df, pads["solid"], rep)
    rep["foam_shut_overlap_mm3"] = round((box.seated ^ Df).volume(), 3)
    rep["foam_cassette_overlap_mm3"] = round((cb ^ Df).volume(), 3)
    assert max(rep["foam_shut_overlap_mm3"], rep["foam_cassette_overlap_mm3"]) < 0.01, rep
    rep["pad_overlap_mm3"], rep["pad_hole"], rep["thinnest_foam_mm"] = pads["overlap"], pads["dia"], pads["web"]
    rep["drawer_foam_g"] = grams(Df, PLA)
    C.key_checks(box, S, Dt + deck, rep)
    C.key_parking(box, Dt + deck, rep)
    C.bumper_checks(box, S, (Dt, Df), ROUND_G[cid], rep)
    tt, td = C.deck_test(box, Dt, deck, rep)
    save(tt, out / f"{st}_deck-click-tray.stl")
    save(td, out / f"{st}_deck-click-deck.stl")
    save(C.stand_pose(C.column(box, Dt + deck, rep), box.ls), out / f"{st}_sleeve-column.stl")
    rep["opening"] = opening(cid, rep, gel_g)
    rep["base"] = C.base_checks(box, S, Dt + deck, [sliced(cid, "drawer")[1] + sliced(cid, "deck")[1], sliced(cid, "drawer-light")[1]], sliced(cid, "sleeve")[1],
                                sliced(cid, "front")[1], ROUND_G[cid])[1]
    save(Df, out / f"{st}_drawer-foam.stl")
    save(pads["solid"], out / f"{st}_foam-pad.stl")
    tag, title = f"{INS['name']} foam slider {ver}", f"Cartridge slider {ver}, foam drawer, {INS['name']}"
    dias = C.pad_svg(out / f"{st}_foam-pad_6.35mm.svg", pads, tag, title)
    save(Dt, out / f"{st}_drawer.stl")
    save(deck, out / f"{st}_hole-deck.stl")
    save(dc, out / f"{st}_coupon-drawer.stl")
    save(C.stand_pose(sc, sy1), out / f"{st}_coupon-sleeve.stl")
    save(C.front_print(box.front), out / f"{st}_sealing-front.stl")                     # face down
    save(box.front, out / "_assembly" / f"{st}_sealing-front.stl", rest=False)             # assembled, for the viewer
    save(box.strip, out / "_assembly" / f"{st}_foam-strip.stl", rest=False)
    cup, cup_l = box.seal_cup()
    save(C.stand_pose(cup, cup_l), out / f"{st}_seal-test-cup.stl")                     # standing on its back
    ov = C.overlays(box, S, D, out, st)
    ov["front_body"] = f"_assembly/{st}_sealing-front-body.stl"
    save(box.front - box.latch(), out / ov["front_body"], rest=False)
    print(ver, cid, json.dumps({k: rep[k] for k in ("stop", "deck", "foam_stop", "base", "key")}), flush=True)

    (out / "checks.json").write_text(json.dumps(rep, indent=1) + "\n")
    std = entry(cid, rel, box, rep, pos, ov, gel_g, False)
    std["variant_fields"] = {"foam": entry(cid, rel, box, rep, pos, ov, gel_g, True, pads, posts, dias)}
    return std


def entry(cid, rel, box, rep, pos, ov, gel_g, foam, pads=None, posts=None, dias=None):
    """The caliber's config.json entry with the standard drawer, or the foam drawer (foam)."""
    CAL, INS, st, fl = C.CAL, C.INS, cid, box.floor
    T = {nz: {k: sliced(cid, k, nz) for k in ("sleeve", "sleeve-column", "front", "seal-cup", "coupon-sleeve", "coupon-drawer", "deck-click",
                                             "cassette", "cassette-lid")} for nz in SLICED}
    for nz in SLICED:
        T[nz]["drawer"] = sliced(cid, "drawer-light" if foam else "drawer", nz)
        T[nz]["deck"] = ("0h00", 0.0) if foam else sliced(cid, "deck", nz)
        T[nz]["fit-sleeves"] = (tsum(T[nz]["coupon-sleeve"][0], T[nz]["coupon-sleeve"][0]), round(2 * T[nz]["coupon-sleeve"][1], 1))
        T[nz]["bumpers"] = sliced("accessories", "bumpers", nz)
    T6, T = T["0.6"], T["0.4"]
    pitch = round(box.hs, 2)
    oy = round(C.open_soft(), 2)
    files = {"insert": rel + f"{st}_drawer{'-foam' if foam else ''}.stl", "sleeve": rel + f"{st}_sleeve.stl",
             "front": rel + f"{st}_sealing-front.stl", "seal_test": rel + f"{st}_seal-test-cup.stl",
             "coupon_sleeve": rel + f"{st}_coupon-sleeve.stl", "coupon_drawer": rel + f"{st}_coupon-drawer.stl"}
    files.update(sleeve_column=rel + f"{st}_sleeve-column.stl", bumper=BUMPER_FILE)
    files.update(silica_cassette=rel + f"{st}_silica-cassette.stl", silica_cassette_lid=rel + f"{st}_silica-cassette-lid.stl")
    if not foam:                                       # the drawer's own files last: configpack keeps the shared keys' order
        files.update(hole_deck=rel + f"{st}_hole-deck.stl", deck_click_tray=rel + f"{st}_deck-click-tray.stl",
                     deck_click_deck=rel + f"{st}_deck-click-deck.stl")
    if foam:
        files.update(foam_pad=rel + f"{st}_foam-pad.stl", cut_sheet=rel + f"{st}_foam-pad_6.35mm.svg")
    rows, n = C.layout_text(), len(C.holes())
    area = round(pads["cs"].area() / 100, 1) if pads else None
    st_, base, key, bu, op = rep["stop"], rep["base"], rep["key"], rep["bumper"], rep["opening"]
    seat, ck, lk, cs = rep["seat"], rep["click"], rep["lock"], rep["cassette"]
    zs = ", ".join(f"{z:g}" for z in rep["side_joint_z_mm"])
    specs = {
        "Holds": (f"{n} rounds of {INS['name']}, case head down through a foam pad onto the drawer floor ({rows})" if foam else
                  f"{n} rounds of {INS['name']}, case head down in hexagonal holes ({rows})"),
        "Box": (f"{rep['box_mm'][0]} × {rep['box_mm'][1]} × {rep['box_mm'][2]} mm with the rails and the front; boxes stack "
                f"{pitch:g} mm apart and stand side by side {C.MW:.2f} mm apart, touching"),
        "Module": (f"width {rep['module']['width_factor']} × depth 1 × height {rep['module']['height_factor']} of the .308 box: "
                   f"{rep['module']['width_mm']:.2f} × {rep['module']['depth_mm']:.2f} × {rep['module']['height_mm']:.2f} mm without the "
                   "rails, which nest into the next box's channels. Any boxes stack and join side by side: a full-height box joins two "
                   "half-height ones beside it"),
        "Joint": (f"one low dovetail on all four faces ({C.J[0]:g} mm tall, {C.J[1]:g} mm at the neck, {C.J[2]:g} mm at the tip, "
                  f"{C.J_CLR:g} mm clearance): two rails on the roof, {len(rep['side_joint_z_mm'])} on the right side ({zs} mm up: the middle "
                  "of each half-height step), channels to match in the floor and the left side, closed at the front. Each rail ends at the "
                  f"back in a cap, the same dovetail {C.J_CAP[0]:g} mm wider per side, that sits in a pocket at the back of the channel "
                  f"over it. A {C.CAP_FINGER[0]:g} mm spring finger on each cap has a {C.CAP_BUMP[0]:g} mm ridge that rides under the "
                  f"pocket's roof and clicks into a dimple in it when the box is fully back, so it doesn't move back and forth "
                  f"(about {rep['cap_click']['release_n_est']:g} N per cap to pull it out, an estimate). A box slides on "
                  "from the front onto the box below and the box to its left and stops with the fronts in line"),
        "Seat lock": (f"a spring tongue in the floor and {len(seat['side_tongue_z_mm'])} in the left wall, each with a bump "
                      f"({C.FLOOR_SEAT[2]:g} and {C.SIDE_SEAT[2]:g} mm) that rides flush while the box slides on and clicks into a "
                      f"{seat['floor']['dimple_mm']:g} mm dimple in the box below or beside it when the fronts line up: every box in a "
                      f"wall is held along it both ways, the first one too. The side tongue stays flexed {seat['side']['seated_flex_mm']:g} mm "
                      f"and presses the joint against its flanks ({seat['side']['joint_play_mm']:g} mm of play taken up), so a wall doesn't "
                      f"rattle. About {seat['side']['release_n_est']:g} N (side) and {seat['floor']['release_n_est']:g} N (floor) to pull "
                      "a box off (estimates)"),
        "Holds shut": (f"a {C.ARM[0]:g} × {C.ARM[1]:g} mm spring arm on the sealing front reaches over the drawer's plate; its bump clicks "
                       f"into a groove across the roof (about {ck['pull_out_force_n_est']:g} N to pull out, an estimate)"),
        "Lock": (f"a {C.STRIP[0]:g} mm spring strip in the front's bottom edge drops its {C.TOOTH[0]:g} mm tooth {C.TOOTH[1]:g} mm into a hole "
                 f"in the sill under the face as the drawer shuts. To open, lift the strip's free end {lk['strip_end_lift_mm']:g} mm with a "
                 "thumbnail, then pull"),
        "Stop": (f"solid: a square bump on a spring finger in each drawer side wall runs in a groove inside the sleeve's wall and meets "
                 f"its square end with the drawer {st_['stops_open_mm']:g} mm out ({st_['stop_face_mm2']:g} mm² of contact), its last rows still "
                 f"carried by the sleeve. A TPU bumper in a pocket in front of each bump touches first, at {bu['touches_open_mm']:g} mm, and gives "
                 f"about {bu['gives_mm']:g} mm (press them in once, before the drawer goes in). To take the drawer out, pinch the two fingers where they stand {bu['grip_out_of_mouth_mm']:g} mm "
                 f"out of the mouth (about {st_['pinch_travel_mm']:g} mm and {st_['pinch_n_est']:g} N each, an estimate) and pull; pushed "
                 "back in, the bumps' 45 degree backs let it in by itself"),
        "Base": (f"for a box on its own, or the bottom box of a stack (models/{VERSION['key']}/accessories/stack-base.stl, one part for every "
                 f"caliber, {base['size_mm'][0]:g} × {base['size_mm'][1]:g} × {base['size_mm'][2]:g} mm): with its full drawer open at the stop a "
                 f"box alone tips over (its weight is then {base['alone_weight_in_front_of_edge_mm'][1 if foam else 0]:g} mm in front of its "
                 f"foot); the box slides onto the base as onto a box below, and two toes reach {C.BASE_TOE:g} mm forward, "
                 f"{base['on_base_weight_behind_toes_mm'][1 if foam else 0]:g} mm past the weight (typical cartridge weights). Recesses for four Ø{C.BASE_FOOT[0]:g} × {C.BASE_FOOT[2]:g} mm "
                 f"stick-on rubber feet hold it with about {op['full']['feet_hold_n']:g} N under a full box ({op['empty']['feet_hold_n']:g} N empty), against {op['full']['opens_at_n']:g} N to "
                 f"open it ({op['empty']['opens_at_n']:g} N empty) and the strip's drag, {op['strip_drag_n'][0]} to {op['strip_drag_n'][1]} N as it starts to move (all estimates): two 4 mm "
                 "countersunk screws hold it down instead. The key parks in a slot in its right toe, with a hole for a loop of string"),
        "Key": (f"a flat {C.KEY[0]:g} mm wide key (models/{VERSION['key']}/accessories/key.stl, one part for every caliber) pushed in at the "
                f"front, in the seam under the box, presses a tongue in the floor {key['engaged_mm']:g} mm down into a pocket in the base or the "
                f"roof below: its square end holds the box while the drawer is pulled. Pull the key by its tab (about "
                f"{key['key_pull_out_n_est']:g} N, an estimate) to take the box off"),
        "Seal": (f"a sealing front clicks onto the drawer's plate (four hooks, {C.HOOK[0]:g} × {C.HOOK[1]:g} mm, {C.BARB:g} mm barbs, raked {C.HOOK_RAKE:g} degrees so a pull draws them in) and fills the sleeve's {C.POCKET:g} mm mouth; "
                 f"a finger pull ({rep['pull_mm'][0]:g} × {C.PULL[0]:g} mm, {C.PULL[1]:g} mm lip) under the engraved caliber and round count; "
                 f"a {C.FOAM[0]:g} × {C.FOAM[1]:g} mm self-adhesive closed-cell sponge strip (EPDM or silicone, about {rep['strip_length_mm']} mm) in a channel "
                 f"round its skirt is squeezed {rep['foam_reach_mm']} mm ({rep['foam_squeeze_pct']} %) against the mouth all round"),
        "Rails": f"two {C.RAIL[2]:g} mm rails along the sleeve floor run in grooves under the drawer ({C.RAIL_CLR:g} mm per flank)",
        "Look": (f"Swiss-style type on the front ({C.front_label()}): the caliber big on the left, the count big on the right, a "
                 f"{C.RULE[0]:g} mm rule under them, the full name and ROUNDS small; all engraved {C.ART_D:g} mm, in the second colour "
                 f"(filament change at Z {C.ART_D:g}, the front prints face down). A {C.SIDE_LINE[0]:g} mm colour line along each "
                 "long side of the sleeve carries the rule round the box")}
    if foam:
        specs["Drawer"] = (f"light foam drawer: under the {F.SHEET_PAD} mm closed-cell foam pad only the {CAL['floor']} mm floor with "
                           f"Ø{CAL['opening']:.2f} openings and {len(posts)} posts (Ø{2 * min(r for _, _, r in posts):.1f}) that carry the pad; "
                           "the rounds stand on the floor and the foam holds them upright")
        specs["Foam pad"] = (f"{area} cm² of {F.SHEET_PAD} mm closed-cell polyethylene (XLPE) or EVA foam, holes Ø{pads['dia']:.2f} (0.90 × the "
                             f"{C.case_base()} mm case base; fit strip {dias[0]}–{dias[-1]}); cut sheet {st}_foam-pad_6.35mm.svg")
    else:
        dk = rep["deck"]
        specs["Drawer"] = (f"a light tray and a {C.DECK:g} mm deck that clicks in on its {dk['posts']} posts: hexagonal holes {CAL['d']:.2f} "
                           f"across flats (the cartridge inserts' hole) hold the rounds {dk['guided_mm']:.2f} mm up, and a {C.RING[1]:g} mm ring on the "
                           f"floor holds each case base, {rows} at {C.PX:.2f} × {C.PY:.2f} mm (walls {rep['layout']['thinnest_wall_mm']} mm and up)")
    specs.update({
        "Silica": (f"a cassette of about {gel_g:g} g of silica gel ({cs['footprint_mm'][0]:g} mm wide) rides on two arms behind the drawer, a rib "
                   "down each end in a slot in each arm: it comes out with the drawer and lifts off, so the box stays in the wall. 1.0 mm "
                   f"vent slots in its long walls and lid; the caliber on the lid. The arms are as tall as the cassette" + (" and tied by a panel with windows" if rep["arms"]["panel"] else "") + ", so an open drawer "
                   f"stays level with it or without it ({rep['droop_deg_and_front_drop_mm'][0]:g}° and "
                   f"{rep['droop_deg_and_front_drop_mm_without_cassette'][0]:g}° of tip). "
                   f"Cassette {T['cassette'][0]}, {T['cassette'][1]} g (standing, on four {PAD_T:g} mm corner pads to snip off) and lid "
                   f"{T['cassette-lid'][0]}, {T['cassette-lid'][1]} g PETG"),
        "Print": (f"about {tsum(T['sleeve'][0], T['drawer'][0], T['deck'][0], T['front'][0])}: sleeve {T['sleeve'][0]}, {T['sleeve'][1]} g PETG standing on "
                  f"its closed end, {'foam drawer' if foam else 'drawer'} {T['drawer'][0]}, {T['drawer'][1]} g PLA flat; "
                  + ("" if foam else f"hole deck {T['deck'][0]}, {T['deck'][1]} g PLA flat; ")
                  + f"sealing front {T['front'][0]}, {T['front'][1]} g PETG face down; two small TPU bumpers. The PLA parts with two perimeters and 10 % infill, the "
                  "sleeve with three and 10 %, the other PETG parts with three and 15 % (the print files set it); "
                  f"with a 0.6 mm nozzle about {tsum(T6['sleeve'][0], T6['drawer'][0], T6['deck'][0], T6['front'][0])}"),
        "Columns": (f"optional: {st}_sleeve-column.stl is the same sleeve without the side joint ({T['sleeve-column'][0]}, {T['sleeve-column'][1]} g PETG): "
                    "columns of it stand side by side, touching, and any column's top box comes off without its neighbours. The drawer, front, base and key are the same"),
        "Use": (("Cut the pad from the cut sheet (try the fit strip first) and drop it into the drawer. " if foam else
                 "Press the hole deck into the drawer once, one end under its bumps first, until it clicks. ") +
                "Press a TPU bumper into the pocket in each side finger. Click the sealing front onto the drawer once. Drop the silica cassette between the arms behind the drawer and push "
                "the drawer in: it locks itself. To open, lift the lock strip under the face and pull by the finger pull: the drawer "
                f"stops with its last {C.LD + C.open_y() + C.POCKET:.0f} mm still in the sleeve; pinch its two side fingers to take it out. Put a "
                "box on its own on the base and push the key in under it. Build a "
                "wall from the bottom left: slide each box on from the front until it clicks; take it apart from the top right."),
        "Fit": (f"{C.CLR} mm per side drawer to sleeve; rounds {rep['rounds_to_roof_mm']} mm under the roof: the longest that fits is "
                f"{CAL['oal'] + rep['rounds_to_roof_mm'] - 0.3:.1f} mm overall ({CAL['oal']:.2f} mm maximum), 0.3 mm left under the roof"),
        "Fit test": (f"print two {st}_coupon-sleeve.stl (PETG, standing, with a brim) and one {st}_coupon-drawer.stl (PLA, a 3 mm brim) first: about "
                     f"{T['fit-sleeves'][0]}, {T['fit-sleeves'][1]} g and {T['coupon-drawer'][0]}, {T['coupon-drawer'][1]} g. The drawer piece tests the slide and the stop (push it into a sleeve piece from the back: it "
                     "stops at the mouth, and comes out with its two fingers pinched); the two sleeve pieces join like two boxes (the joint and the "
                     "seat lock)" + ("" if foam else f". The deck's click: {st}_deck-click-tray.stl and {st}_deck-click-deck.stl, a strip of the drawer and of its deck "
                     f"(PLA, {T['deck-click'][0]}, {T['deck-click'][1]} g)")),
        "Seal test": (f"optional: {st}_seal-test-cup.stl is the sleeve's mouth closed at the back ({T['seal-cup'][0]}, {T['seal-cup'][1]} g, "
                      "standing on its back): push the front with its strip in and feel it seal before printing a set")})
    ex_front, ex_back = -EXPLODE, EXPLODE
    parts = [{"file": files["sleeve"], "name": "Sleeve", "color": C.C_SLEEVE, "at": [0, pos["sl_y"], -round(fl, 2)], "stand": True},
             {"file": rel + f"_assembly/{st}_sealing-front.stl", "name": "Sealing front", "color": C.C_FRONT, "at": [0, 0, -round(fl, 2)],
              "with_drawer": True, "explode": [0, ex_front, 0]},
             {"file": rel + f"_assembly/{st}_foam-strip.stl", "name": "Sponge strip", "color": C.C_STRIP, "at": [0, 0, -round(fl, 2)],
              "with_drawer": True, "explode": [0, round(ex_front / 2 + 4, 2), 0]},
             {"file": rel + ov["bumpers"], "name": "Stop bumpers", "color": C.C_TPU, "at": [0, 0, -round(fl, 2)], "with_drawer": True}]
    if foam:
        parts.append({"file": files["foam_pad"], "name": "Foam pad", "color": C_PAD, "at": [0, 0, round(C.HD - F.RECESS, 2)], "with_drawer": True,
                      "explode": [0, 0, EXPLODE]})
    else:
        parts.append({"file": files["hole_deck"], "name": "Hole deck", "color": INS["color"], "at": [0, 0, round(C.deck_z(), 2)], "with_drawer": True,
                      "explode": [0, 0, EXPLODE]})
    parts += [{"file": rel + f"_assembly/{st}_silica-cassette.stl", "name": "Silica cassette", "color": C_CAS, "at": [0, 0, pos["cas_z"]],
               "with_drawer": True, "explode": [0, ex_back, 0]},
              {"file": files["silica_cassette_lid"], "name": "Silica cassette lid", "color": C_LID, "at": [0, 0, pos["lid_z"]], "flip": True,
               "with_drawer": True, "explode": [0, ex_back, EXPLODE]}]

    def pp(name, k, **kw):                             # a printed part: the 0.4 mm estimate, and the 0.6 mm one beside it
        return {"name": name, "time": T[k][0], "g": T[k][1], **kw, "nozzle_0.6": {"time": T6[k][0], "g": T6[k][1]}}
    print_parts = [pp("Sleeve", "sleeve", mat="petg"), pp("Foam drawer" if foam else "Drawer", "drawer"), *([] if foam else [pp("Hole deck", "deck")]), pp("Sealing front", "front", mat="petg"),
                   pp("Silica cassette", "cassette", mat="petg"), pp("Silica cassette lid", "cassette-lid", mat="petg"),
                   pp("Stop bumpers (2)", "bumpers", mat="tpu")]
    if foam:
        print_parts.append({"name": f"Foam pad (cut, {F.SHEET_PAD} mm sheet)", "mat": "foam", "area_cm2": area, "thickness": F.SHEET_PAD})
    print_parts.append({"name": f"Sponge strip ({C.FOAM[0]:g} × {C.FOAM[1]:g} mm, self-adhesive)", "mat": "foam", "length_mm": rep["strip_length_mm"]})
    print_parts += [pp("Fit test, two sleeve pieces (once)", "fit-sleeves", mat="petg", once=True), pp("Fit test, drawer piece (once)", "coupon-drawer", once=True)]
    if not foam:
        print_parts.append(pp("Deck-click test (once)", "deck-click", once=True))
    print_parts.append(pp("Seal test cup (once, optional)", "seal-cup", once=True))
    a = animation(box, ov, rel, pos, rep, foam, pads, posts)
    note = ("From prototypes C3 (the joint on all four faces, drawers that work from the front) and C4 (the lock and the silica "
            "cassette on the drawer, checked in walls of half- and full-height boxes), with the seat lock and P8's structural fixes (the solid stop, the raked hooks, the "
            "longer side tongues, the tie panel, the base), P9's key, P10's lighter sleeve and drawer, and P11's fixes (a PETG sleeve with thicker sides, four hooks, stop bumpers, a softer click, looser fits), prototyped in 9mm Luger and .308 Win" + (". " if cid in (HALF, FULL) else ": this caliber is the same box sized from the cartridge inserts' hole, pitch and height. "))
    if cid == FULL:
        note += (f"The .308 box is the module: every caliber's box has its width and depth, and its height or half of it. Like the other "
                 f"calibers it holds 50 rounds (10 rows of 5), which makes a tall box: the rounds stand {CAL['oal']} mm high. ")
    elif box.module_h == 0:
        note += (f"A full-height module: the rounds ({CAL['oal']} mm) don't fit half of it, so there are {box.head:.1f} mm over them "
                 f"and the roof doesn't keep them in the drawer's {rep['deck']['guided_mm']:.1f} mm if the box is turned over. ")
    elif box.head < C.HEAD:
        note += (f"Half-height module: {box.head:.2f} mm over a round at its maximum length ({CAL['oal']} mm), less than the "
                 f"{C.HEAD:g} mm of the full-height boxes. ")
    note += ("Nothing has been printed yet: the clearances, the springs (the seat tongues, the click arm, the lock strip, the stop's fingers) and every "
             "force are assumptions or estimates for a 0.4 mm nozzle, so print the fit test first. A hard pull at the solid stop loads the "
             "front's hooks, the next weakest part. The strip's squeeze and "
             "the hooks' barbs are assumptions too, and so are the hole deck's bumps: print the deck-click test, the seal test cup and one front before a set.")
    if foam:
        note += " Light foam drawer: whether the foam alone keeps the rounds upright is untested; cut the fit strip first."
    note += f" The {C.SILICA_T:g} mm silica cassette's size is an assumption, not a tested humidity figure."
    cal = {
        "id": cid, "name": INS["name"], "label": INS["label"], "color": INS["color"], "capacity": n,
        "cartridge": {"rim_diameter": CAL["rim"], "overall_length": CAL["oal"], "case_base_diameter": C.case_base()},
        "height": round(C.HD, 2), "hole_depth": round(CAL["depth"], 2),
        "holes": [[round(x, 2), round(y, 2)] for x, y in C.holes()],
        "layer_pitch": pitch,
        "module": {"width": rep["module"]["width_factor"], "height": rep["module"]["height_factor"], "depth": "1",
                   "mm": [rep["module"]["width_mm"], rep["module"]["depth_mm"], rep["module"]["height_mm"]]},
        "open": [0, oy, 0],
        "row_pitch": round(C.MW, 3), "row_extra": C.J[0],
        "explode": {"drawer": [0, round(-(C.LD + C.POCKET + EXPLODE), 2), 0]},
        "files": files, "parts": parts, "specs": specs, "silica_g": gel_g, "print_parts": print_parts,
        "options": [pp("Sleeve for columns", "sleeve-column", mat="petg")],
        "print_source": ("PrusaSlicer 2.7.2 estimates, MK3S-class speeds: 0.4 mm nozzle, 0.2 mm layers, or 0.6 mm nozzle, 0.3 mm layers. "
                         "PLA parts 2 perimeters, 10 % gyroid; the PETG sleeve 3 perimeters, 10 %; the sealing front, silica cassette and lid (PETG), the "
                         "seal test cup (PLA) and the bumpers (TPU) 3 perimeters, 15 % (all 2 perimeters with the 0.6 mm nozzle); not a timed print"),
        "stack_extra": C.J[0], "animations": [a], "note": note}
    return cal


def opening(cid, rep, gel_g):
    """The pull that opens the drawer of a box on its base's rubber feet (friction 0.8 assumed): its click and its weight
    sliding, against what the feet hold, full and empty. The strip's drag comes on top: over the first millimetres its band is
    pressed on the mouth at the 14 to 34 kPa a soft closed-cell sponge gives at 25 % (ASTM D1056, 2C1), friction 0.5 assumed.
    All estimates, N."""
    g = lambda *ks: sum(sliced(cid, k)[1] for k in ks)                                     # noqa: E731
    inner, out = g("drawer", "deck", "front", "cassette", "cassette-lid") + gel_g, {}
    for k, n in (("full", len(C.holes())), ("empty", 0)):
        d = inner + n * ROUND_G[cid]
        out[k] = dict(opens_at_n=round(rep["click"]["pull_out_force_n_est"] + C.MU * d * 9.81e-3, 1),
                      feet_hold_n=round(0.8 * (d + g("sleeve") + sliced("accessories", "stack-base")[1]) * 9.81e-3, 1))
    out["strip_drag_n"] = [round(0.5 * p * 1e-3 * rep["strip_length_mm"] * C.FOAM[0]) for p in (14, 34)]
    return out


EXPLODE = 30.0                                         # exploded view: the gap between parts pulled apart


def module_validation(prod, ver, cals):
    """Every box against the .308's, from each caliber's checks.json (the boxes as built): the same width and depth, a
    power-of-two share of its height, rounds in fifties. Written to models/<ver>/module.json."""
    chk = {c["id"]: json.loads((prod / c["files"]["insert"]).parent.joinpath("checks.json").read_text()) for c in cals}
    ref = chk[C.REF_CID]["module"]
    rows = []
    for c in cals:
        m, lay = chk[c["id"]]["module"], chk[c["id"]]["layout"]
        k = round(math.log2(ref["height_mm"] / m["height_mm"]), 9)
        row = dict(id=c["id"], name=c["name"], width_mm=m["width_mm"], height_mm=m["height_mm"], depth_mm=m["depth_mm"],
                   outline_mm=m["outline_mm"], width_factor=m["width_mm"] / ref["width_mm"], height_factor=m["height_mm"] / ref["height_mm"],
                   rounds=lay["rounds"], layout=lay)
        row["checks"] = dict(width=abs(row["width_factor"] - 1) < 1e-6, depth=abs(m["depth_mm"] - ref["depth_mm"]) < 1e-6,
                             height_power_of_two=abs(k - round(k)) < 1e-6 and 0 <= round(k) <= 4, rounds_fifties=lay["rounds"] % 50 == 0,
                             walls=lay["thinnest_wall_mm"] >= C.WALL_MIN - 0.005, head=lay["head_mm"] >= C.HEAD_MIN - 0.005)
        assert all(row["checks"].values()), row
        rows.append(row)
    out = dict(reference=C.REF_CID, module_mm=dict(width=ref["width_mm"], depth=ref["depth_mm"], height=ref["height_mm"]), boxes=rows)
    (prod / "models" / ver / "module.json").write_text(json.dumps(out, indent=1) + "\n")


def wall_validation(prod, ver):
    """Walls of real boxes, with their fronts on (slider.wall_checks): a mixed wall of 9mm (half height) and .308 (full
    height) boxes, and a 2 x 2 wall of each. Every caliber's sleeve outside is one of these two (the same joint, seat lock
    and length; only the roof's lettering differs). Written to models/<ver>/walls.json."""
    units, hs = {}, {}
    for cid in (HALF, FULL):
        C.set_caliber(cid)
        box, _, _, _ = C.build()
        units[cid], hs[cid] = (box.seated, box.flush, box.front), box.hs
    P, H = C.MW, hs[HALF]
    walls = {
        "mixed": ("A .308 with two 9mm boxes stacked to its right; on top, two 9mm boxes on the .308 and a .308 on the 9mm pair",
                  [(FULL, 0, 0), (HALF, P, 0), (HALF, P, H), (HALF, 0, 2 * H), (HALF, 0, 3 * H), (FULL, P, 2 * H)]),
        "half_2x2": ("Four 9mm boxes", [(HALF, 0, 0), (HALF, P, 0), (HALF, 0, H), (HALF, P, H)]),
        "full_2x2": ("Four .308 boxes", [(FULL, 0, 0), (FULL, P, 0), (FULL, 0, 2 * H), (FULL, P, 2 * H)])}
    out = {}
    for k, (desc, boxes) in walls.items():
        out[k] = {"description": desc, **C.wall_checks(units, boxes)}
        print(ver, "wall", k, {q: v for q, v in out[k].items() if q != "boxes"}, flush=True)
    (prod / "models" / ver / "walls.json").write_text(json.dumps(out, indent=1) + "\n")
    return out


def acc_est(k):
    t, t6 = sliced("accessories", k), sliced("accessories", k, "0.6")
    return {"time": t[0], "g": t[1], "nozzle_0.6": {"time": t6[0], "g": t6[1]}}


def build_base(prod, ver):
    """The base and the key (slider.Box.base, .key), one part each for every caliber: writes models/<ver>/accessories/ and returns the version's
    "accessories" entry (the playground puts a base under each column and a key under each box). Their places are in a box's drawer frame. Time and mass from SLICED."""
    C.set_caliber(C.REF_CID)
    box = C.Box()
    b = box.base()
    save(b, prod / BASE_FILE)
    k = box.key()
    save(k, prod / KEY_VIEW, rest=False)
    save(k, prod / KEY_FILE, flip_it=True)                             # its flat side down
    save(box.bumper().rotate((0, 90, 0)), prod / BUMPER_FILE)          # lying on its side
    kb = k.bounding_box()
    bb = b.bounding_box()
    return {"items": [{"id": "stack-base", "name": "Base", "file": BASE_FILE, "view": BASE_FILE, "at": [0, 0, round(-box.floor - C.BASE_T, 2)],
                       "color": C.C_SLEEVE, "size_mm": [round(bb[k + 3] - bb[k], 1) for k in range(3)], "solid_g": grams(b, PLA),
                       "note": "under a box on its own, or the bottom box of a stack; prints flat, rails up", **acc_est("stack-base")},
                      {"id": "key", "name": "Key", "file": KEY_FILE, "view": KEY_VIEW, "at": [0, 0, round(-box.floor, 2)], "color": C_KEY,
                       "size_mm": [round(kb[j + 3] - kb[j], 1) for j in range(3)], "solid_g": grams(k, PLA),
                       "note": "one under each box, pushed in at the front, to lock it to its base or the box below; it parks in the base's toe; prints flat", **acc_est("key")}],
            "base_t": C.BASE_T, "toe": C.BASE_TOE, "bumper": BUMPER_FILE,
            "note": f"PLA, the same parts for every caliber: the base is a {C.BASE_T:g} mm plate with the roof's two rails and two toes that reach "
                    f"{C.BASE_TOE:g} mm in front of the box, so it doesn't tip over with its full drawer open. Not printed yet."}


def write_config(prod, spec, top):
    """Build version spec["key"] for every caliber and write config.json; `top` holds the product's own fields (title,
    description, variants, unit)."""
    ver = spec["key"]
    cals = [build_caliber(prod, ver, cid) for cid in ALL]
    module_validation(prod, ver, cals)
    wall_validation(prod, ver)
    acc = build_base(prod, ver)
    C.set_caliber(ALL[0])
    cfg = {"title": top["title"], "description": top["description"], "status": ver, "calibers": {c["id"]: c["name"] for c in cals},
           "variants": top["variants"], "unit": top["unit"], "print": {"profiles": PROFILES},
           "pack": {"group_by": "module.height"},                   # configpack: one template per box height
           "playground": {"default": f"0,0={C.REF_CID};1,0=9mm-luger+22-lr;2,0=357-mag;3,0=45-acp+38-tpc"},   # the viewer's first layout
           "versions": {ver: {"title": spec["title"], "version": spec["version"], "design": DESIGN,
                              "description": spec["description"], "calibers": cals, "accessories": acc}}}
    CP.save(prod / "config.json", cfg)
    refresh_viewer()


def main():
    write_config(PROD, VERSION, {
        "title": "Cartridge slider",
        "description": "A box for 50 rounds in six calibers that builds into a wall: a sleeve and a drawer with our hexagonal holes, "
                       "joined to the boxes around it by one dovetail on every face and clicked in place by a seat lock. The drawer "
                       "locks itself shut, a sealing front with a sponge strip closes the sleeve, and the silica cassette rides out "
                       "with the drawer. The foam drawer variant holds the rounds upright in a drop-in closed-cell foam pad.",
        "variants": {"insert": "Standard drawer", "foam": "Foam drawer"},
        "unit": "Box"})


if __name__ == "__main__":
    main()

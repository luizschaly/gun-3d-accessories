"""What the viewer's Custom size needs to know of the trays, in the product's custom.json: the numbers of this generator, and today's holes.

    python3 products/cartridge-inserts/generator/custom.py [OUT [CALIBERS]]        OUT: another file than custom.json, CALIBERS: than calibers.json

viewer/fit-tray.js lays out a tray with them and viewer/make-tray.js makes its parts, by the rules of this folder written again: see each for what a number is for. After a change here or to calibers.json write it again;
tools/custom_test.js holds their parts against these. A number of the design stands in the file that makes it and is only passed on here. What only other sizes need stands here: BOX, BAND, LIGHT and NARROW.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build as B                                                  # noqa: E402
import build_foam as BF                                            # noqa: E402
import exports                                                     # noqa: E402  (tools/)
import foam as F                                                   # noqa: E402
import geometry as G                                               # noqa: E402
import layout as LAY                                               # noqa: E402

OUT = B.REPO / "custom.json"
BOX = dict(play=0.5, most=400.0, step=0.5, sets=146.0, middle=200.0)      # play: to each side of the box, as W and L have it; most: a box's side; step: the sizes a message names; sets: one set of supports to so much of a tray's width;
#                                                                      middle: without the cassette a pair of columns stands across the middle from this tray depth on
BAND = dict(high=10.0, beside=11.5, name=5.5, margin=2.0, least=4.0)      # without the cassette: the band between the blocks. beside: from the tray's sides, past the notches; name: its letters' cap height; least: lower ones are left out
KEEP = 0.8                       # from a hole to the cassette's pocket, and from that to a notch
LIGHT = dict(widest=82.0, posts=3)       # a light deck only under a pad no wider than that one way, and on so many posts at least: wider, its floor sags, and with fewer the pad has nothing to lie on
NARROW = dict(usual=43.0, tall=51.0)     # the narrowest tray without the cassette: both columns of a pair stand on it, 9 and 7 mm apart. tall: for LAY.TALL


def today(c):
    """Where today's tray has its holes, its end band's edge and the posts under its pads: a tray of this size and count has the same. None: the caliber has no tray."""
    if c is None:
        return None
    cal = G.caliber(c)
    d = LAY.design(cal, c["capacity"], B.WALL_CAP.get(c["id"], B.CAP))
    posts = F.pad_posts(G.union(F.foam_regions(d)), d.holes, cal["rim"], BF.POST_SPACING)
    places = lambda at: [[round(float(v), 12) for v in spot] for spot in at]
    return dict(count=c["capacity"], end=B.bands(d)["end"][3], holes=places(d.holes), posts=places(posts))


def strip(rim, base):
    """The fit strip on the pads' sheet: how large it is, and its holes: [x, y, across]."""
    w, h, xs, y = BF.strip_layout(rim)
    return dict(size=[round(w, 4), round(h, 4)], holes=[[round(x, 4), round(y, 4), d] for x, d in zip(xs, BF.tries(base))])


def caliber(src, trays):
    cid = src["id"]
    cal = G.caliber(src)
    tall = cal["layer_pitch"] > LAY.TALL
    edge = LAY.TOP_EDGE["high" if cal["H"] > LAY.TOP_EDGE["over"] else "low"]
    return dict(hole=cal["d"], height=cal["H"], depth=cal["depth"], floor=cal["floor"], opening=round(cal["opening"], 3), pitch=cal["layer_pitch"], edge=edge, deck=B.DECK.get(cid, B.DECK_T), wall=B.WALL_CAP.get(cid, B.CAP),
                zone=LAY.TALL_ZONE if tall else LAY.ZONE, column=B.col_af(round(cal["layer_pitch"] - cal["H"], 2)), letters=round(min(G.ENDS["high"], G.ENDS["part"] * cal["H"]), 1),
                pad=round(BF.GRIP * src["cartridge"]["case_base_diameter"], 2), strip=strip(cal["rim"], src["cartridge"]["case_base_diameter"]), narrow=NARROW["tall" if tall else "usual"], today=today(trays.get(cid)))


def numbers():
    """What is the same for every caliber. The centre cassette's size is today's: it never changes."""
    x0, y0, x1, y1 = LAY.centre_plate(1e3, 0.0).bounds()     # where there is room for it
    long, wide = round(x1 - x0, 6), round(y1 - y0, 6)
    shape = G.Design(None, None, None, [])            # as every tray has it
    return dict(
        box=BOX, band=BAND, light=LIGHT, today=[G.W, G.L], narrow=2 * (LAY.NOTCH["deep"] + KEEP + B.POCKET_CLR) + long + 2 * B.CENTRE[0], keep=KEEP,
        rows=dict(wall=LAY.WALL, ease=LAY.EASE, spread=LAY.SPREAD, end=LAY.END_B),
        body=dict(corner=LAY.CORNER, flute=LAY.FLUTE, notch=LAY.NOTCH | dict(floor=shape.notch_floor, round=shape.notch_round), edge=shape.bottom_edge[1], lead=shape.hole_chamfer, step=G.STEP, steps=G.STEPS, ends=G.ENDS,
                  knurl=LAY.TEXTURE, core=shape.core, sides=G.SEG, lap=G.LAP),
        name=dict(wide=long, high=min(LAY.PLATE["name"], wide - LAY.PLATE["less"]), widest=long - 2 * LAY.PLATE["margin"], deep=B.TEXT_D, corner=LAY.PLATE["corner"], smooth=LAY.PLATE["smooth"]),
        pocket=dict(long=long + 2 * B.CENTRE[0], wide=wide + 2 * B.CENTRE[1], deep=B.POCKET_D, play=B.POCKET_CLR, under=B.UNDER, smooth=B.SMOOTH),
        cassette=G.CASSETTE | dict(block=B.BL), stand=B.STAND | dict(pin_r=B.PIN_R, tip=B.TIP, **B.END_BAND),
        rail=dict(wide=B.RAIL_T, high=B.RAIL_H, socket_r=B.SOCKET_R, socket_h=B.SOCKET_H, pin_h=B.PIN_H),
        foam=dict(thick=F.SHEET_PAD, recess=round(F.RECESS, 6), rim=F.RIM_WALL, play=F.PAD_CLR, past=F.PAST, before=F.BEFORE, out=F.CORE_OUT, under=F.CORE_UNDER, solid=dict(out=BF.SOLID_OVER, edge=BF.SOLID_IN),
                  post=dict(r=F.POST_R, free=F.POST_CLR, edge=F.POST_IN, near=F.POST_NEAR, apart=BF.POST_SPACING), sheet=BF.SHEET | dict(edge=F.SVG_EDGE)))


def main(out=OUT, calibers=None):
    table = G.ammo.load(*([calibers] if calibers else []))
    if calibers:                                     # the generators ask for it by its usual name
        G.ammo.load = lambda: table
        B.CALIBERS = table
    trays = {c["id"]: c for c in B.load_config()["versions"][B.VERSION]["calibers"]}
    data = dict(sizes=numbers(), calibers={cid: caliber(src, trays) for cid, src in table.items()})
    data["from"] = exports.made_from(f"products/{B.REPO.name}/custom.json")
    line = lambda v: json.dumps(v, ensure_ascii=False, separators=(", ", ": "))
    block = lambda d: "{\n  " + ",\n  ".join(f"{json.dumps(k)}: {line(v)}" for k, v in d.items()) + "}"
    Path(out).write_text("{" + ",\n ".join(f"{json.dumps(k)}: {block(v)}" for k, v in data.items()) + "}\n", encoding="utf-8")
    print(f"{Path(out).name}: {len(data['calibers'])} calibers, {Path(out).stat().st_size / 1024:.1f} kB")


if __name__ == "__main__":
    main(*sys.argv[1:3])

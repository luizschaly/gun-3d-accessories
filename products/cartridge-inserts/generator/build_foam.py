"""The foam deck: the cartridge inserts' "foam" variant (prototype F1-C), for all seven calibers.

    cd products/cartridge-inserts
    python3 generator/build_foam.py              # every caliber (after generator/build.py and split.py)
    python3 generator/build_foam.py 22-lr        # one or more calibers

Each tray is the standard tray with a recess over each hole block; a 6.35 mm (1/4 in) pad of closed-cell foam with
holes smaller than the case drops into each recess. Under the pads only the floor (with its round openings) and a few
posts that carry the pads are left: the rounds stand on the floor and the foam alone holds them upright. The stacking
pins, the centre silica cassette and the rail columns are the standard tray's (the same files), so a layer stacks
exactly as theirs does.

Each tray also comes split in two halves for 180 mm beds (split.py, slide-lock hooks from prototype S1-D):
<caliber>_insert-foam-half.stl printed twice, or front and back halves where the tray isn't the same turned round.

Writes the foam files into models/v10/<caliber>/ (<caliber>_insert-foam*.stl, two pads, the fit strip STL, one SVG cut
sheet) and each caliber's "variant_fields": {"foam": ...} in config.json, then refreshes the viewer's small copies. The
case base diameters (the pad holes) come from ../../calibers.json; the helpers are in foam.py.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import foam as F                                                   # noqa: E402  (also puts this folder first on the path)
from foam import B, JoinType, ext, union                           # noqa: E402
from geometry import PLA, W, grams, make_tray_body, refresh_viewer, rrect, save   # noqa: E402
import split as SPLIT                                              # noqa: E402

PROD = F.CI
VARIANT = "foam"
POST_SPACING = 22.0              # light deck: posts at least this far apart (mm; assumption: the pad spans the rest)
SOLID_OVER, SOLID_IN = 0.05, 0.4  # what is made solid round a pad: so much further than the cores reach, and so far from the deck's edge
PAD_T = F.SHEET_PAD              # foam sheet thickness, 6.35 mm (1/4 in)
GRIP = 0.90                      # pad hole = GRIP x case base diameter (prototype F1-C: 8.96 for 9mm, i.e. 0.90 x 9.93)
STRIP = (0.84, 0.87, 0.90, 0.93, 0.96)
SHEET = {"beside": 6.0, "apart": 8.0, "corner": 2.0, "dia": 2.4, "dia_down": 3.4, "line": 3.0, "line_down": 6.0}      # the sheet to cut by: between the pads; the strip under them, its corners' radius; its diameters, high and so far under its upper edge; the line under it, high and so far down
LEAST_RIM = 7.0          # mm: the strip's holes are as far apart as a rim of that wants, or its diameters would meet
C_FOAM = "#2E3742"


def strip_layout(rim):
    """The fit strip of a caliber with that rim: (wide, high, each hole's x, their y)."""
    return F.strip_layout({"rim": max(rim, LEAST_RIM)}, len(STRIP))


def tries(base):
    """Its holes, for a case of that base."""
    return [round(f * base, 2) for f in STRIP]


def foam_rub(holes, rim, z, base, hole):
    """The rounds in the foam, for config.json's "rubs": nobody knows how hard it grips. z: the pads' underside; base, hole: how wide the case and the pads' holes are."""
    lo, hi = (([f(v) + s * rim for v in zip(*holes)]) for f, s in ((min, -1), (max, 1)))
    return [B.RB.rub("foam", "The rounds in the foam", "rounds", "foam-pad", None, None, [B.RB.on("a", (*lo, z + B.RB.THICK), (*hi, z + PAD_T - B.RB.THICK))], squeezed=round((base - hole) / 2 + 0.05, 2))]


def foam_tray(c):
    """One caliber's tray and its two pads, from the cartridge inserts' entry c: (the parts as B.parts gives them, the tray lightened; the pads'
    regions; the holes in each; the recess; the posts; the full deck's weight in g; what makes
    a deck light)."""
    cid = c["id"]
    p = B.parts(c, body=F.with_recess(make_tray_body))
    cal = p["cal"]
    H, holes = cal["H"], p["d"].holes
    regions = F.foam_regions(p["d"])
    block_holes = [F.inside_pts(r, holes) for r in regions]
    assert sum(map(len, block_holes)) == len(holes) == c["capacity"], (cid, [len(b) for b in block_holes])
    rec = union(regions)
    # the tray's hollow cores reach past the pads (with_recess): that band is made solid up to the pads, so nothing is
    # left roofed over an empty core
    band = (rec.offset(F.CORE_OUT + SOLID_OVER, JoinType.Round) - rec) ^ p["d"].deck_outline().offset(-SOLID_IN, JoinType.Round)

    def lighten(tray):                   # nothing under the pads but the floor and the posts
        return F.lighten(tray, rec, holes, cal["rim"], cal["opening"], 0.0, H - cal["depth"], H - F.RECESS, POST_SPACING, solid=band)
    full_g = grams(p["tray"], PLA)
    p["tray"], posts = lighten(p["tray"])
    return p, regions, block_holes, rec, posts, full_g, lighten


def pads_of(cid, regions, block_holes):
    """The pads' outlines with their holes, and how wide those are."""
    dp = round(GRIP * B.CALIBERS[cid]["cartridge"]["case_base_diameter"], 2)
    return [r.offset(-F.PAD_CLR, JoinType.Round) - F.circles(bh, dp) for r, bh in zip(regions, block_holes)], dp


def build_caliber(c):
    """One caliber from the cartridge inserts' entry c: writes models/<ver>/<id>/ and returns c with the foam variant."""
    cid, ver, old = c["id"], B.VERSION, (c.get("variant_fields") or {}).get(VARIANT, {})
    p, regions, block_holes, rec, posts, full_g, lighten = foam_tray(c)
    cal = p["cal"]
    H, holes = cal["H"], p["d"].holes
    zpad = H - F.RECESS
    assert len(p["tray"].decompose()) == 1, cid
    rounds = F.stand_in_rounds(cal, holes, H - cal["depth"])
    assert (rounds ^ p["tray"]).volume() < 0.01, (cid, "posts in the rounds' way")
    clashes, bosses_ok, _ = B.check(p)
    assert not clashes and bosses_ok, (cid, clashes, bosses_ok)

    cart = B.CALIBERS[cid]["cartridge"]
    base = cart["case_base_diameter"]
    pads, dp = pads_of(cid, regions, block_holes)
    webs = [F.min_web(pp) for pp in pads]

    out = PROD / "models" / ver / cid                    # the standard tray's folder: only the foam files are written
    for f in out.glob(f"{cid}_*"):
        if f.name.startswith((f"{cid}_insert-foam", f"{cid}_foam-pad", f"{cid}_fit-strip")):
            f.unlink()
    rel = lambda n: f"models/{ver}/{cid}/{n}"
    z = save(p["tray"], out / f"{cid}_insert-foam.stl")
    assert z == 0, z
    pad_solids = [ext(pp, zpad, zpad + PAD_T) for pp in pads]
    for pp, nm in zip(pad_solids, ("front", "back")):
        save(pp, out / f"{cid}_foam-pad-{nm}.stl")

    # the pads must stay clear of the tray and of the supports, on this layer and under the next one
    cb, cl, _ = p["centre"]
    others = [p["tray"], p["tray"].translate((0, 0, cal["layer_pitch"]))] + \
             [m.translate((0, 0, H)) for m in (cb, cl, p["rails"], p["rails"].translate((0, p["back"], 0)))]
    overlap = sum((ps ^ o).volume() for ps in pad_solids for o in others)
    assert overlap < 0.5, (cid, overlap)

    # fit strip and the cut sheet: both pads side by side, the fit strip under them
    dias = tries(base)
    w, h, xs, yh = strip_layout(cal["rim"])
    strip_cs = rrect(w, h, SHEET["corner"]) - union([F.circle(dd / 2, x, yh) for x, dd in zip(xs, dias)])
    strip_lab = F.labels(xs, h - SHEET["dia_down"], dias, SHEET["dia"])
    save(ext(strip_cs, 0, PAD_T) - ext(strip_lab, PAD_T - 0.3, PAD_T + 1), out / f"{cid}_fit-strip.stl")
    b0, b1 = pads[0].bounds(), pads[1].bounds()
    back = pads[1].translate((W + SHEET["beside"] - b1[0] + b0[0], b0[1] - b1[1]))
    sy = b0[1] - h - SHEET["apart"]
    label = F.text2d(f"{c['name']} {ver} · pads {dp:.2f} · 6.35 mm closed-cell foam", SHEET["line"]).translate((b0[0] + (2 * W + SHEET["beside"]) / 2, sy - SHEET["line_down"]))
    sheet = [(pads[0], "cut"), (back, "cut"), (strip_cs.translate((b0[0], sy)), "cut"),
             (strip_lab.translate((b0[0], sy)), "engrave"), (label, "engrave")]
    svg_name = f"{cid}_foam-pads_6.35mm.svg"
    F.svg(out / svg_name, sheet,
          f"Cartridge inserts {ver}, foam deck, {c['name']}: the two deck pads and a fit strip, 1:1, for 6.35 mm (1/4 in) "
          f"closed-cell polyethylene (XLPE) or EVA foam. Pad holes drawn {dp:.2f} mm ({GRIP:.2f} x the {base} mm case "
          f"base); the cut widens them by its kerf. Cut and try the fit strip first. The label line is only a note.")

    pad_area = sum(pp.area() for pp in pads) / 100.0
    tray_g = grams(p["tray"], PLA)
    files = {"insert": rel(f"{cid}_insert-foam.stl"), "foam_pad_front": rel(f"{cid}_foam-pad-front.stl"),
             "foam_pad_back": rel(f"{cid}_foam-pad-back.stl"), "fit_strip": rel(f"{cid}_fit-strip.stl"),
             "cut_sheet": rel(svg_name)}
    files.update({k: c["files"][k] for k in ("centre_cassette", "centre_cassette_lid", "rail_columns")})   # the standard tray's

    entry = {k: c[k] for k in ("id", "name", "label", "color", "cartridge", "round_g", "capacity", "layout", "finger_notches", "height",
                                 "hole_shape", "hole_diameter", "hole_depth", "floor_opening", "round_exposed_above_insert",
                                 "layer_pitch", "stacks", "centre_pocket", "deck_over_core", "holes", "stl")}
    entry["hole_label"] = f"Foam pad Ø{dp:.2f}; no hex holes under it"
    entry["pad"] = {"hole_diameter": dp, "rule": f"{GRIP:.2f} × case base diameter", "thickness": PAD_T,
                    "recess_depth": round(F.RECESS, 2), "clearance_per_side": F.PAD_CLR, "count": 2,
                    "area_cm2": round(pad_area, 1), "thinnest_foam": min(webs), "fit_strip": dias,
                    "material": "closed-cell polyethylene (XLPE) or EVA foam sheet, 6.35 mm (1/4 in)"}
    entry["mass_g"] = {"insert": tray_g, "supports_per_layer": c["mass_g"]["supports_per_layer"]}
    entry["files"] = files
    entry["parts"] = [{"id": "foam-pad", "groups": B.groups_of("foam-pad"), "file": files[f"foam_pad_{k}"], "name": f"Foam pad, {k}", "at": [0, 0, round(zpad, 2)], "color": C_FOAM} for k in ("front", "back")]
    # the standard tray's supports, with the foam tray; the pads are cut from a sheet, so their row has no file: their cut sheet is it
    entry["tray_parts"] = [B.tray_part("tray", "Tray", files["insert"], "pla", c["color"]), *c["tray_parts"][1:],
                           B.tray_part("foam-pad", "Foam pad", None, "foam", C_FOAM, 2)]
    entry["supports"] = c["supports"]
    entry["rubs"] = c["rubs"] + foam_rub(holes, cal["rim"], zpad, base, dp)
    rmin = min(r for _, _, r in posts)
    entry["light_deck"] = {"posts": len(posts), "post_diameter_min": round(2 * rmin, 1), "floor": round(H - cal["depth"], 2),
                           "saves_g": round(full_g - tray_g, 1)}
    note = (f"Light deck: under the pads only the {H - cal['depth']:.1f} mm floor with its round openings and {len(posts)} posts "
            f"(Ø{2 * rmin:.1f} and up) that carry the pads are left, {full_g - tray_g:.1f} g less than a full deck. The rounds stand "
            f"on the floor and the foam alone holds them upright: untested. The cartridge inserts' {c['name']} tray with a "
            f"{F.RECESS:.2f} mm recess over each hole block and two drop-in pads of 6.35 mm "
            f"closed-cell foam (cut sheet: {svg_name}). Pad holes Ø{dp:.2f}, {GRIP:.2f} × the {base} mm case base: a "
            f"starting point, not a tested fit; cut the fit strip first ({dias[0]:.2f}–{dias[-1]:.2f}).")
    if base < cal["rim"] - 0.5:
        note += f" Rimmed case: the {cal['rim']} mm rim has to squeeze through the pad hole on the way in."
    if cid == "38-tpc":
        note += " .38 TPC: case size taken from its 9mm Luger parent, like the rim (provisional)."
    note += " " + c["note"]                                # the supports, and the caliber's own note
    entry["note"] = note

    # split version: the same tray cut in two halves joined by slide-lock hooks (the cartridge inserts' split.py)
    solid_pads = [ext(r.offset(-F.PAD_CLR, JoinType.Round), zpad, zpad + PAD_T) for r in regions]

    def pads_fit(both):
        assert sum((sp ^ both).volume() for sp in solid_pads) < 0.5, (cid, "pads in the split tray")
    ps = B.parts(c, body=F.with_recess(SPLIT.split_body))
    ps["tray"] = lighten(ps["tray"])[0]
    front, back, facts = SPLIT.split_caliber(ps, extra_check=pads_fit)
    entry["split"] = SPLIT.write(c, front, back, facts, out, rel, old.get("split"), stem="insert-foam")
    # refreshed by hand with the slicer (see the README); written by tools/print_3mf.py
    entry.update({k: old[k] for k in ("print_estimate", "print_files") if k in old})
    c.setdefault("variant_fields", {})[VARIANT] = entry
    print(cid, {"tray_g": tray_g, "full_deck_g": full_g, "pad_hole": dp, "pad_cm2": round(pad_area, 1), "thinnest_foam": min(webs),
                "holes": len(holes), "posts": len(posts), "saves_g": entry["light_deck"]["saves_g"]}, flush=True)
    return c


def main(only):
    cfg = B.each_caliber(build_caliber, only)
    cfg["variants"] = {"insert": "Standard", VARIANT: "Foam deck"}
    cfg["default_variant"] = VARIANT
    cfg["print"] = {**cfg["print"],
                    "material": "Trays PLA or PETG (PETG for anything that rides in a car); cassettes, lids and rail columns PETG; foam pads cut from foam sheet",
                    "foam": "Pads: 6.35 mm (1/4 in) closed-cell polyethylene (XLPE) or EVA foam, cut by laser, CNC drag knife "
                            "or a craft knife round a 1:1 print of the SVG. Laser: check the sheet's safety data sheet, and "
                            "never laser foam that contains PVC. Pads can also be printed in a foaming TPU from the pad STL files."}
    B.write_config(cfg)


if __name__ == "__main__":
    main(sys.argv[1:])
    refresh_viewer()

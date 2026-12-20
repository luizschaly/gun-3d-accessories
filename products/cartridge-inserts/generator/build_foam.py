"""The foam deck: the cartridge inserts' "foam" variant (prototype F1-C), for all six calibers.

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
import json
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
PAD_T = F.SHEET_PAD              # foam sheet thickness, 6.35 mm (1/4 in)
GRIP = 0.90                      # pad hole = GRIP x case base diameter (prototype F1-C: 8.96 for 9mm, i.e. 0.90 x 9.93)
STRIP = (0.84, 0.87, 0.90, 0.93, 0.96)
C_FOAM = "#2E3742"



def build_caliber(c, ver):
    """One caliber from the cartridge inserts' entry c: writes models/<ver>/<id>/ and returns the config entry."""
    cid = c["id"]
    p0 = B.parts(c)
    cal = p0["cal"]
    H, holes = cal["H"], p0["d"].holes
    regions = F.foam_regions(p0)
    block_holes = [F.inside_pts(r, holes) for r in regions]
    assert sum(map(len, block_holes)) == len(holes) == c["capacity"], (cid, [len(b) for b in block_holes])
    p = B.parts(c, body=F.recess_wrap(union(regions))(make_tray_body))
    zpad = H - F.RECESS
    spacing = POST_SPACING

    rec = union(regions)
    # the tray's hollow cores reach 1 mm past the pads (recess_wrap): that band is made solid up to the pads, so nothing is
    # left roofed over an empty core
    band = (rec.offset(1.0 + 0.05, JoinType.Round) - rec) ^ p["d"].deck_outline().offset(-0.4, JoinType.Round)

    def lighten(tray):                   # nothing under the pads but the floor and the posts
        return F.lighten(tray, rec, holes, cal["rim"], cal["opening"], 0.0, H - cal["depth"], zpad, spacing, solid=band)
    full_g = grams(p["tray"], PLA)
    p["tray"], posts = lighten(p["tray"])
    assert len(p["tray"].decompose()) == 1, cid
    rounds = F.stand_in_rounds(cal, holes, H - cal["depth"])
    assert (rounds ^ p["tray"]).volume() < 0.01, (cid, "posts in the rounds' way")
    clashes, bosses_ok, _ = B.check(p)
    assert not clashes and bosses_ok, (cid, clashes, bosses_ok)

    cart = B.CALIBERS[cid]["cartridge"]
    base = cart["case_base_diameter"]
    dp = round(GRIP * base, 2)
    pads = [r.offset(-F.PAD_CLR, JoinType.Round) - F.circles(bh, dp) for r, bh in zip(regions, block_holes)]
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
    dias = [round(f * base, 2) for f in STRIP]
    w, h, xs, yh = F.strip_layout({"rim": max(cal["rim"], 7.0)}, len(dias))
    strip_cs = rrect(w, h, 2.0) - union([F.circle(dd / 2, x, yh) for x, dd in zip(xs, dias)])
    strip_lab = F.labels(xs, h - 3.4, dias)
    save(ext(strip_cs, 0, PAD_T) - ext(strip_lab, PAD_T - 0.3, PAD_T + 1), out / f"{cid}_fit-strip.stl")
    b0, b1 = pads[0].bounds(), pads[1].bounds()
    back = pads[1].translate((W + 6 - b1[0] + b0[0], b0[1] - b1[1]))
    sy = b0[1] - h - 8
    label = F.text2d(f"{c['name']} {ver} · pads {dp:.2f} · 6.35 mm closed-cell foam", 3.0).translate((b0[0] + (2 * W + 6) / 2, sy - 6))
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
    for k in ("centre_cassette", "centre_cassette_lid", "rail_columns"):
        files[k] = c["files"][k]                         # the standard tray's supports
    pad_items = [{"file": files["foam_pad_front"], "name": "Foam pad, front", "at": [0, 0, round(zpad, 2)], "color": C_FOAM},
                 {"file": files["foam_pad_back"], "name": "Foam pad, back", "at": [0, 0, round(zpad, 2)], "color": C_FOAM}]

    entry = {k: c[k] for k in ("id", "name", "label", "color", "cartridge", "capacity", "layout", "finger_notches", "height",
                                 "hole_shape", "hole_diameter", "hole_depth", "floor_opening", "round_exposed_above_insert",
                                 "layer_pitch", "stacks", "centre_pocket", "deck_over_core", "holes")}
    entry["hole_label"] = f"Foam pad Ø{dp:.2f}; no hex holes under it"
    entry["pad"] = {"hole_diameter": dp, "rule": f"{GRIP:.2f} × case base diameter", "thickness": PAD_T,
                    "recess_depth": round(F.RECESS, 2), "clearance_per_side": F.PAD_CLR, "count": 2,
                    "area_cm2": round(pad_area, 1), "thinnest_foam": min(webs), "fit_strip": dias,
                    "material": "closed-cell polyethylene (XLPE) or EVA foam sheet, 6.35 mm (1/4 in)"}
    entry["mass_g"] = {"insert": tray_g, "supports_per_layer": c["mass_g"]["supports_per_layer"]}
    entry["files"] = files
    entry["parts"] = pad_items
    entry["supports"] = c["supports"]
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
    ps = SPLIT.tray_for_split(c, wrap=F.recess_wrap(union(regions)))
    ps["tray"] = lighten(ps["tray"])[0]
    front, back, facts = SPLIT.split_caliber(ps, extra_check=pads_fit)
    entry["split"] = SPLIT.write(c, front, back, facts, out, rel, stem="insert-foam")
    return entry, {"tray_g": tray_g, "full_deck_g": full_g, "pad_hole": dp, "pad_cm2": round(pad_area, 1),
                   "thinnest_foam": min(webs), "holes": len(holes), "posts": len(posts), "saves_g": entry["light_deck"]["saves_g"]}


def main(only):
    cfg = B.load_config()
    ver = B.VERSION
    cals = cfg["versions"][ver]["calibers"]
    report = {}
    for c in cals:
        cid = c["id"]
        if only and cid not in only:
            continue
        old = (c.get("variant_fields") or {}).get(VARIANT, {})
        base = {k: v for k, v in c.items() if k != "variant_fields"}
        entry, rep = build_caliber(base, ver)
        if "print_estimate" in old:
            entry["print_estimate"] = old["print_estimate"]   # refreshed by hand with the slicer; see the README
        if "print_estimate" in old.get("split", {}):
            entry["split"]["print_estimate"] = old["split"]["print_estimate"]
        if "print_files" in old:
            entry["print_files"] = old["print_files"]          # tools/print_3mf.py writes them
        c.setdefault("variant_fields", {})[VARIANT] = entry
        report[cid] = rep
        print(cid, rep, flush=True)
    cfg["variants"] = {"insert": "Standard", VARIANT: "Foam deck"}
    cfg["default_variant"] = VARIANT
    cfg["print"] = {**cfg["print"],
                    "material": "Trays PLA or PETG (PETG for anything that rides in a car); cassettes, lids and rail columns PETG; foam pads cut from foam sheet",
                    "foam": "Pads: 6.35 mm (1/4 in) closed-cell polyethylene (XLPE) or EVA foam, cut by laser, CNC drag knife "
                            "or a craft knife round a 1:1 print of the SVG. Laser: check the sheet's safety data sheet, and "
                            "never laser foam that contains PVC. Pads can also be printed in a foaming TPU from the pad STL files."}
    B.write_config(cfg)
    return report


if __name__ == "__main__":
    rep = main(sys.argv[1:])
    print(json.dumps(rep, indent=1))
    refresh_viewer()

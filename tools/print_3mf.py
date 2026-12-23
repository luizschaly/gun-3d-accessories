"""Write print-ready 3MF project files for every caliber of every product, and list them in its config.json.

    python3 tools/print_3mf.py          (tools/build_all.py runs it after the generators)

One 3MF per print: the parts of one material laid out on the bed in their print pose, with per-object settings that
PrusaSlicer keeps (the brims, the infill and, for the sliders' PLA parts and sleeves, the perimeters and solid layers) and, for the lids and the sliders' fronts, the filament change for
the two-colour label at Z = 0.6 mm. The files hold no printer, filament or print profile: PrusaSlicer uses the ones
selected when the project is opened (pick PETG for the PETG files, TPU for the bumpers). Each is laid out for a 180 x 180 mm bed when it fits (config.json "bed_mm"),
else for a 250 x 210 mm bed (MK3S / MK4 class), centred on the 250 x 210 bed either way. On another bed, press A
(arrange) after opening. Other slicers import the parts and the layout.

Plates per caliber:
  trays            tray (PLA);  tray halves (PLA);  supports: centre cassette and two rail column parts (PETG);
                   centre cassette lid (PETG, two colours)
  sliders          sleeve (PETG);  drawer (PLA);  the standard drawer's hole deck (PLA);  sealing front (PETG, two colours);  silica
                   cassette (PETG);  its lid (PETG, two colours);  fit test: two sleeve pieces (PETG), drawer piece (PLA);
                   deck-click test (PLA);  seal test cup (PLA);  the sleeve for columns (PETG);  for every caliber the base and
                   key (PLA) and eight stop bumpers (TPU)

Written next to the caliber's STL files as <caliber>_print-<plate>.3mf, byte for byte the same on every run (fixed zip
dates). A variant (the foam deck, the foam drawer) shares the plates whose parts are the same files and gets its own
<caliber>_print-<plate>-<variant>.3mf for the others. config.json gets "print_files": [{name, file, material, bed_mm,
note}] per caliber and variant, which the viewer links to.
"""
import itertools
import sys
import zipfile
from pathlib import Path

import trimesh

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                                              # noqa: E402
BED = (250.0, 210.0)                    # MK3S / MK4 class
SMALL = (180.0, 180.0)                  # the split trays' bed
GAP = 8.0
COLOUR_Z = 0.6                          # lid labels: the letters are the bottom 0.6 mm (plate down) ...
CHANGE_AT = 0.7                         # ... so the filament changes before the first layer above 0.7 mm: before 0.8 mm
                                        # at 0.2 mm layers, before 0.9 mm at 0.3 mm (checked in PrusaSlicer 2.7.2's G-code)
INFILL = {"fill_density": "15%", "fill_pattern": "gyroid"}   # the products' profiles (both nozzles)
LIGHT = {"fill_density": "10%", "fill_pattern": "gyroid", "perimeters": 2, "top_solid_layers": 4, "bottom_solid_layers": 3}
                                        # the sliders' PLA parts (but the seal test cup)
SLEEVE = {**LIGHT, "perimeters": 3}     # ... and their PETG sleeves
PLATE_SETTINGS = {**dict.fromkeys(("drawer", "hole-deck", "fit-test-drawer", "deck-click"), LIGHT),
                  **dict.fromkeys(("sleeve", "sleeve-column", "fit-test-sleeves"), SLEEVE)}   # by plate; the others: INFILL
BUMPERS = 8                             # on one plate: four boxes'
DATE = (2026, 1, 1, 0, 0, 0)


# ---------------------------------------------------------------- plates
def plates(c):
    """[(key, name, material, [(file, name, brim mm)], colour change, note)] for one caliber entry."""
    f, cid = c["files"], c["id"]
    if c.get("print_parts"):                                         # a slider
        drawer = "Foam drawer" if "foam" in f["insert"] else "Drawer"
        deck = [("hole-deck", "Hole deck", "PLA", [(f["hole_deck"], "Hole deck", 0)], False,
                 "flat; it clicks into the drawer. Any colour")] if f.get("hole_deck") else []
        click = [("deck-click", "Deck-click test", "PLA", [(f["deck_click_tray"], "Deck-click test, drawer strip", 3),
                                                           (f["deck_click_deck"], "Deck-click test, deck strip", 0)], False,
                  "print it before a drawer: the deck strip should click in under the drawer strip's two bumps and stay")] if f.get("hole_deck") else []
        stands = "standing on its closed end with a 5 mm brim (it stands 174 mm tall on a narrow base); with a 0.6 mm nozzle set 2 perimeters"
        return [
            ("sleeve", "Sleeve", "PETG", [(f["sleeve"], "Sleeve", 5)], False, stands),
            ("drawer", drawer, "PLA", [(f["insert"], drawer, 3)], False,
             "flat, with a 3 mm brim (the rail grooves underneath take some of its bed contact)"),
            *deck,
            ("front", "Sealing front, two colours", "PETG", [(f["front"], "Sealing front", 0)], True,
             f"face down; filament change at Z {COLOUR_Z} mm: the engraved caliber and round count show in the second colour (one colour: "
             "skip the change)"),
            ("cassette", "Silica cassette", "PETG", [(f["silica_cassette"], "Silica cassette", 0)], False,
             "standing on its four print pads: snip them off"),
            ("lid", "Silica cassette lid, two colours", "PETG", [(f["silica_cassette_lid"], "Silica cassette lid", 3)], True,
             f"plate down; filament change at Z {COLOUR_Z} mm: the caliber shows in the second colour"),
            ("fit-test-sleeves", "Fit test, sleeve pieces", "PETG", [(f["coupon_sleeve"], "Fit test, sleeve piece", 5)] * 2, False,
             "print it first: the two pieces, standing with a 5 mm brim, join like two boxes (the joint and the seat lock)"),
            ("fit-test-drawer", "Fit test, drawer piece", "PLA", [(f["coupon_drawer"], "Fit test, drawer piece", 3)], False,
             "print it first, with a 3 mm brim: it slides into a sleeve piece from behind, stops at the mouth and comes out pinched"),
            *click,
            ("seal-test", "Seal test cup", "PLA", [(f["seal_test"], "Seal test cup", 0)], False,
             "optional, once: standing on its back; push a sealing front with its foam strip in to feel the seal"),
            ("sleeve-column", "Sleeve for columns (instead of the sleeve)", "PETG", [(f["sleeve_column"], "Sleeve for columns", 5)], False,
             "optional: the sleeve without the side joint, so columns stand side by side and come apart one by one; " + stands),
        ]
    sp = c["split"]
    halves = [(sp["files"]["half"], "Tray half", 0)] * 2 if sp.get("same_half") else \
             [(sp["files"]["front"], "Tray front half", 0), (sp["files"]["back"], "Tray back half", 0)]
    cas_brim = 5 if cid == "308-win" else 0
    return [
        ("tray", "Tray", "PLA", [(f["insert"], "Tray", 0)], False,
         "along the bed's 250 mm side, with no skirt and no brim; in PETG turn it 45 degrees on a 235 mm bed, 5 mm brim"),
        ("tray-halves", "Tray halves, for a 180 mm bed", "PLA", halves, False,
         "both halves of one tray" + ("; the second copy turns round to join" if sp.get("same_half") else "")),
        ("supports", "Supports for one layer", "PETG", [(f["centre_cassette"], "Centre cassette", cas_brim),
                                                        (f["rail_columns"], "Rail columns", 3), (f["rail_columns"], "Rail columns", 3)],
         False, "the centre cassette and the rail columns for both ends; brims on the rail columns"
         + (" and the cassette" if cas_brim else "")),
        ("lid", "Centre cassette lid, two colours", "PETG", [(f["centre_cassette_lid"], "Centre cassette lid", 3)], True,
         f"plate down; filament change at Z {COLOUR_Z} mm: the caliber shows in the second colour"),
    ]


# ---------------------------------------------------------------- layout
def footprint(m, brim):
    e = m.extents
    return e[0] + 2 * brim, e[1] + 2 * brim


def layout(sizes, bed):
    """Rows, left to right, centred on the bed; a part turns 90 degrees when that fits better. Returns
    [(x, y, turned)] (centres) or None when they don't fit."""
    w, h = bed
    placed, rows, x, y, row_h, row = [], [], 0.0, 0.0, 0.0, []
    for sx, sy in sizes:
        turn = (sx > w or sy > h) and sy <= w and sx <= h             # turned 90 degrees only when it doesn't fit as it is
        if turn:
            sx, sy = sy, sx
        if row and x + sx > w:
            rows.append((row, row_h))
            y += row_h + GAP
            x, row_h, row = 0.0, 0.0, []
        row.append((x, sx, sy, turn))
        x += sx + GAP
        row_h = max(row_h, sy)
    rows.append((row, row_h))
    total_h = y + row_h
    if total_h > h:
        return None
    oy = (bed[1] - total_h) / 2 + (BED[1] - bed[1]) / 2
    y = 0.0
    for row, rh in rows:
        row_w = row[-1][0] + row[-1][1]
        ox = (bed[0] - row_w) / 2 + (BED[0] - bed[0]) / 2
        for x0, sx, sy, turn in row:
            placed.append((ox + x0 + sx / 2, oy + y + rh / 2, turn))
        y += rh + GAP
    return placed


def columns(sizes, bed):
    """Columns, bottom to top, left to right, centred on the bed (parts not turned). Returns [(x, y, False)] or None."""
    w, h = bed
    cols, col = [], []
    for sx, sy in sizes:
        if col and sum(c[1] for c in col) + GAP * len(col) + sy > h:
            cols.append(col)
            col = []
        if sx > w or sy > h:
            return None
        col.append((sx, sy))
    cols.append(col)
    widths = [max(c[0] for c in col) for col in cols]
    total_w = sum(widths) + GAP * (len(cols) - 1)
    if total_w > w:
        return None
    placed, x = [], (bed[0] - total_w) / 2 + (BED[0] - bed[0]) / 2
    for col, cw in zip(cols, widths):
        col_h = sum(c[1] for c in col) + GAP * (len(col) - 1)
        y = (bed[1] - col_h) / 2 + (BED[1] - bed[1]) / 2
        for sx, sy in col:
            placed.append((x + cw / 2, y + sy / 2, False))
            y += sy + GAP
        x += cw + GAP
    return placed


def arrange(meshes, brims):
    sizes = [footprint(m, b) for m, b in zip(meshes, brims)]
    for b in (SMALL, BED):                                           # a 180 mm bed if they fit, else the big one
        p = layout(sizes, b)
        if p is not None:
            return p, b
    for b in (SMALL, BED):                                           # else rows or columns in another order
        for order in itertools.permutations(range(len(sizes))):
            for fn in (layout, columns):
                p = fn([sizes[i] for i in order], b)
                if p is not None:
                    return [p[order.index(i)] for i in range(len(sizes))], b
    raise ValueError(f"parts don't fit a {BED} bed: {sizes}")


# ---------------------------------------------------------------- 3MF
def mesh_xml(m):
    v = "".join(f'<vertex x="{a:.4f}" y="{b:.4f}" z="{c:.4f}"/>' for a, b, c in m.vertices)
    t = "".join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in m.faces)
    return f"<mesh><vertices>{v}</vertices><triangles>{t}</triangles></mesh>"


def esc(s):
    return s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;").replace(">", "&gt;")


def write_3mf(path, title, objects, colour):
    """objects: [(mesh centred on x, y with z from 0, name, (x, y, turned), {setting: value})]."""
    res, build, cfg = [], [], []
    for i, (m, name, (x, y, turned), settings) in enumerate(objects, 1):
        res.append(f'<object id="{i}" type="model">{mesh_xml(m)}</object>')
        r = "0 1 0 -1 0 0" if turned else "1 0 0 0 1 0"
        build.append(f'<item objectid="{i}" transform="{r} 0 0 1 {x:.4f} {y:.4f} 0" printable="1"/>')
        meta = "".join(f'<metadata type="object" key="{k}" value="{esc(str(v))}"/>' for k, v in [("name", name), *settings.items()])
        cfg.append(f' <object id="{i}" instances_count="1">{meta}<volume firstid="0" lastid="{len(m.faces) - 1}">'
                   f'<metadata type="volume" key="name" value="{esc(name)}"/><metadata type="volume" key="volume_type" value="ModelPart"/>'
                   f'<metadata type="volume" key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/></volume></object>')
    model = ('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" '
             'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">\n'
             f'<metadata name="slic3rpe:Version3mf">1</metadata>\n<metadata name="Title">{esc(title)}</metadata>\n'
             f'<metadata name="Application">gun-3d-accessories tools/print_3mf.py</metadata>\n'
             f'<resources>\n{chr(10).join(res)}\n</resources>\n<build>\n{chr(10).join(build)}\n</build>\n</model>\n')
    files = {
        "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
                               ' <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n'
                               ' <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n</Types>\n',
        "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
                       ' <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n'
                       '</Relationships>\n',
        "3D/3dmodel.model": model,
        "Metadata/Slic3r_PE_model.config": '<?xml version="1.0" encoding="UTF-8"?>\n<config>\n' + "\n".join(cfg) + "\n</config>\n",
    }
    if colour:
        files["Metadata/Prusa_Slicer_custom_gcode_per_print_z.xml"] = (
            '<?xml version="1.0" encoding="utf-8"?>\n<custom_gcodes_per_print_z>\n'
            f'<code print_z="{CHANGE_AT}" type="0" extruder="1" color="#FFFFFF" extra="" gcode="M600"/>\n'
            '<mode value="SingleExtruder"/>\n</custom_gcodes_per_print_z>\n')
    path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path, "w") as z:
        for name, text in files.items():
            info = zipfile.ZipInfo(name, DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, text, compresslevel=9)


def load(path):
    m = trimesh.load(path, force="mesh")
    b = m.bounds
    m.apply_translation([-(b[0][0] + b[1][0]) / 2, -(b[0][1] + b[1][1]) / 2, -b[0][2]])
    return m


def build_caliber(prod, c, cache, variant="insert", shared=None):
    """The plates of one caliber entry (a variant's: those whose parts differ from the standard ones in `shared`, a
    {plate key: (parts, entry)} map; the others are the standard plate's entry). Returns (entries, shared)."""
    out, entries, mine = None, [], {}
    for key, name, mat, parts, colour, note in plates(c):
        if shared and key in shared and shared[key][0] == parts:
            entries.append(shared[key][1])
            continue
        meshes = []
        for file, _, _ in parts:
            p = (prod / file).resolve()
            if p not in cache:
                cache[p] = load(p)
            meshes.append(cache[p])
            out = out or p.parent
        where, used = arrange(meshes, [b for _, _, b in parts])
        objs = []
        for (file, pname, brim), m, at in zip(parts, meshes, where):
            settings = dict(PLATE_SETTINGS.get(key, INFILL))
            if brim:
                settings["brim_width"] = brim
            objs.append((m, pname, at, settings))
        folder = (prod / c["files"]["insert"]).parent                 # the caliber's own folder in this product
        path = folder / f"{c['id']}_print-{key}{'' if variant == 'insert' else '-' + variant}.3mf"
        write_3mf(path, f"{c['name']}: {name} ({mat})", objs, colour)
        entries.append({"name": name, "file": path.relative_to(prod).as_posix(), "material": mat,
                        "bed_mm": [int(used[0]), int(used[1])], "note": note})
        mine[key] = (parts, entries[-1])
    return entries, mine


def build_accessories(prod, acc, cache):
    """Two plates for every caliber: the slider's base and key (PLA) and its stop bumpers (TPU)."""
    parts = [(it["file"], it["name"], 0) for it in acc["items"]]
    meshes = []
    for file, _, _ in parts:
        p = (prod / file).resolve()
        if p not in cache:
            cache[p] = load(p)
        meshes.append(cache[p])
    where, used = arrange(meshes, [0] * len(meshes))
    objs = [(m, name, at, dict(LIGHT)) for (_, name, _), m, at in zip(parts, meshes, where)]
    path = (prod / acc["items"][0]["file"]).parent / "print-accessories.3mf"
    write_3mf(path, "Base and key (PLA)", objs, False)
    bump = load(prod / acc["bumper"])
    bpath = path.with_name("print-bumpers.3mf")
    write_3mf(bpath, "Stop bumpers (TPU)", [(bump, "Stop bumper", (BED[0] / 2 + 12 * (i % 4 - 1.5), BED[1] / 2 + 14 * (i // 4 - 0.5), False),
                                             {**INFILL, "brim_width": 3}) for i in range(BUMPERS)], False)
    return [{"name": "Base and key", "file": path.relative_to(prod).as_posix(), "material": "PLA",
            "bed_mm": [int(used[0]), int(used[1])], "note": "flat, the base's rails up; one base for a box on its own or the bottom box of a stack, one key for each box; the same for every caliber"},
            {"name": f"Stop bumpers, {BUMPERS} (four boxes)", "file": bpath.relative_to(prod).as_posix(), "material": "TPU",
             "bed_mm": [int(SMALL[0]), int(SMALL[1])], "note": "lying on their side, each with a 3 mm brim: trim it off; two per box; the same for every caliber"}]


def main(args):
    for cfg_path in sorted(ROOT.glob("products/*/config.json")):
        prod = cfg_path.parent
        cfg = CP.load(cfg_path)
        cache, n = {}, set()
        for ver in cfg["versions"].values():
            for c in ver["calibers"]:
                if not c.get("print_parts") and not c.get("split"):
                    continue
                shared = None
                for vn, e in CP.variants(c):
                    target = c if vn == "insert" else c["variant_fields"][vn]
                    target["print_files"], mine = build_caliber(prod, e, cache, vn, shared)
                    shared = shared or mine
                    n |= {f["file"] for f in target["print_files"]}
            if ver.get("accessories"):
                ver["accessories"]["print_files"] = build_accessories(prod, ver["accessories"], cache)
                n |= {f["file"] for f in ver["accessories"]["print_files"]}
                for c in ver["calibers"]:                            # listed with every caliber's plates
                    for e in [c, *(c.get("variant_fields") or {}).values()]:
                        if e.get("print_files"):
                            e["print_files"] = [*e["print_files"], *ver["accessories"]["print_files"]]
        CP.save(cfg_path, cfg)
        print(f"{prod.name}: {len(n)} 3MF files")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

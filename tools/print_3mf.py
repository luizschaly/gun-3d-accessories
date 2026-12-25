"""Write print-ready 3MF project files for every caliber of every product, and list them in its config.json.

    python3 tools/print_3mf.py          (tools/build_all.py runs it after the generators)

One 3MF per print: the parts of one material laid out on the bed in their print pose, with per-object settings that
PrusaSlicer keeps (the brims, the infill and, for the sliders' PLA parts and sleeves, the perimeters and solid layers) and, for the lids and the sliders' fronts, the filament change for
the two-colour label at Z = 0.6 mm. The files hold no printer, filament or print profile: PrusaSlicer uses the ones
selected when the project is opened (pick PETG for the PETG files, TPU for the bumpers). Each is laid out for a 180 x 180 mm bed when it fits (config.json "bed_mm"),
else for a 250 x 210 mm bed (MK3S / MK4 class), centred on the 250 x 210 bed either way; the sorter's for a 256 x 256 mm bed. On another
bed, press A (arrange) after opening. Other slicers import the parts and the layout.

Plates per caliber:
  trays            tray (PLA);  tray halves (PLA);  supports: centre cassette and two rail column parts (PETG);
                   centre cassette lid (PETG, two colours)
  sliders          sleeve (PETG);  drawer (PLA);  the standard drawer's hole deck (PLA);  sealing front (PETG, two colours);  silica
                   cassette (PETG);  its lid (PETG, two colours);  fit test: two sleeve pieces (PETG), drawer piece (PLA);
                   deck-click test (PLA);  seal test cup (PLA);  the sleeve for columns (PETG);  for every caliber the base and
                   key (PLA), eight keys (PLA) and eight stop bumpers (TPU), "boxes": how many boxes a plate of those is for
  sorter           the plates its generator lists (config.json "print_files", each with its "parts"), nested by the parts' outlines;
                   each entry gets their places, "layout": [[x, y, degrees], ...] from the bed's middle, which Build it draws. The motor's
                   drive has its own small parts and PETG parts; the other plates are the crank's too

Written next to the caliber's STL files as <caliber>_print-<plate>.3mf, byte for byte the same on every run (fixed zip
dates). To keep them small in git, the triangles are in strips and the vertices numbered as they come up (strips.py),
coordinates have no more than 4 decimals, and libdeflate packs the zip. A variant (the foam deck, the foam drawer) shares
the plates whose parts are the same files and gets its own <caliber>_print-<plate>-<variant>.3mf for the others.
config.json gets "print_files": [{name, file, material, bed_mm, note, and what asks() says to set in the slicer}] per
caliber and variant, which the viewer links to and shows.
"""
import functools
import itertools
import math
import struct
import sys
import zlib
from pathlib import Path

import deflate
import numpy as np
import trimesh
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                                              # noqa: E402
import strips                                                        # noqa: E402
from pool import pmap                                                # noqa: E402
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
FULL = {**INFILL, "perimeters": 3, "top_solid_layers": 5, "bottom_solid_layers": 4}      # the sorter's parts, but its big ones: those are LIGHT
WIDE, CORNER, APART = 256, (18, 28), 5  # the sorter's bed; its front left corner, which some printers of that size can't reach; between its parts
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
def layout(sizes, bed):
    """Rows, left to right, centred on the bed; a part turns 90 degrees when that fits better. Returns
    [(x, y, degrees turned)] (centres) or None when they don't fit."""
    w, h = bed
    rows, x, y, row_h, row = [], 0.0, 0.0, 0.0, []
    for sx, sy in sizes:
        turn = 90 if (sx > w or sy > h) and sy <= w and sx <= h else 0      # turned only when it doesn't fit as it is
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
    placed, y = [], 0.0
    for row, rh in rows:
        row_w = row[-1][0] + row[-1][1]
        ox = (bed[0] - row_w) / 2 + (BED[0] - bed[0]) / 2
        for x0, sx, sy, turn in row:
            placed.append((ox + x0 + sx / 2, oy + y + rh / 2, turn))
        y += rh + GAP
    return placed


def columns(sizes, bed):
    """Columns, bottom to top, left to right, centred on the bed (parts not turned). Returns [(x, y, 0)] or None."""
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
            placed.append((x + cw / 2, y + sy / 2, 0))
            y += sy + GAP
        x += cw + GAP
    return placed


def arrange(parts):
    """Where the parts [(load()'s, brim)] go: [(x, y, turned)], and the bed they fit."""
    sizes = [(ex + 2 * brim, ey + 2 * brim) for (_, (ex, ey), _), brim in parts]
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


# ---------------------------------------------------------------- nesting: parts by their outlines from above, as pictures of 1 mm dots
def covered(a, b):
    """How many dots of picture b lie on dots of picture a, for every place of b's lower left corner in a."""
    s = [m + n for m, n in zip(a.shape, b.shape)]
    return np.fft.irfft2(np.fft.rfft2(a, s) * np.fft.rfft2(b[::-1, ::-1], s), s)[b.shape[0] - 1:a.shape[0], b.shape[1] - 1:a.shape[1]].round()


def grown(m, r):
    """A picture with r mm more around everything in it, and that much larger."""
    y, x = np.mgrid[-r:r + 1, -r:r + 1]
    return covered(np.pad(m, 2 * r), x * x + y * y <= r * r) > 0


def outline(path, turned, brim=0):
    """A part from above, its middle in the picture's."""
    m = trimesh.load(path, force="mesh"); a = math.radians(turned); c, s = math.cos(a), math.sin(a)
    v = (m.vertices - m.bounds.mean(0))[:, :2] @ [[c, s], [-s, c]]; r = math.ceil(np.abs(v).max()) + 1; im = Image.new("1", (2 * r, 2 * r)); draw = ImageDraw.Draw(im)
    for t in (v[m.faces] + r - .5).reshape(-1, 6).tolist():
        draw.polygon(t, fill=1)
    return grown(np.array(im), brim)


def nest(parts):
    """Where parts, [(file, brim)], go on the WIDE bed: [(x, y, degrees)] from its middle. The largest first, and each where the plate
    stays smallest; then the whole of it in the middle of the bed, turned so that CORNER stays free."""
    pics = [{d: outline(f, d, b) for d in (0, 90, 180, 270)} for f, b in parts]; N = 2 * WIDE; taken = np.zeros((N, N), bool); lo = hi = None; at = {}
    for i in sorted(range(len(parts)), key=lambda i: (-int(pics[i][0].sum()), i)):
        best = None
        for d, m in pics[i].items():
            corners = np.argwhere(covered(taken, m) == 0) if at else np.array([[(N - m.shape[0]) // 2] * 2]); on = np.argwhere(m)
            low, high = corners + on.min(0), corners + on.max(0); size = np.maximum(high, hi if at else high) - np.minimum(low, lo if at else low)
            cost = size.max(1) + .01 * size.min(1) + .001 * np.hypot(*(corners + m.shape[0] / 2 - N / 2).T); k = int(np.argmin(cost))
            if best is None or cost[k] < best[0] - 1e-6:
                best = cost[k], d, corners[k], low[k], high[k]
        _, d, c, low, high = best; m = pics[i][d]; g = grown(m, APART); r = APART; taken[c[0] - r:c[0] - r + g.shape[0], c[1] - r:c[1] - r + g.shape[1]] |= g
        lo, hi = (np.minimum(lo, low), np.maximum(hi, high)) if at else (low, high); at[i] = c + m.shape[0] / 2, d
    half = [np.array(load(f)[1][::-1 if at[i][1] % 180 == 0 else 1]) / 2 + b for i, (f, b) in enumerate(parts)]      # exactly, y before x like the pictures
    lo, hi = (fn([at[i][0] + side * half[i] for i in at], 0) for fn, side in ((np.min, -1), (np.max, 1)))
    if (hi - lo).max() > WIDE:
        raise ValueError(f"parts don't fit a {WIDE} mm bed: {parts}")
    for turned in (0, 90, 180, 270):                                 # the whole plate
        a = math.radians(turned); c, s = round(math.cos(a)), round(math.sin(a)); out = []; bed = np.zeros((N, N), bool)
        for i in range(len(parts)):
            (y, x), d = at[i][0] - (lo + hi) / 2, (at[i][1] + turned) % 360; out.append((round(float(c * x - s * y), 2) + 0.0, round(float(s * x + c * y), 2) + 0.0, d))
            m = pics[i][d]; y0, x0 = (int(out[-1][k] + (N - m.shape[0]) / 2) for k in (1, 0)); bed[y0:y0 + m.shape[0], x0:x0 + m.shape[1]] |= m
        if not bed[:(N - WIDE) // 2 + CORNER[1], :(N - WIDE) // 2 + CORNER[0]].any():
            return out
    raise ValueError(f"parts take the corner of the bed: {parts}")


# ---------------------------------------------------------------- 3MF
def number(x):
    """A coordinate to 0.0001 mm, as short as it goes."""
    s = ("%.4f" % x).rstrip("0").rstrip(".")
    return "0" if s == "-0" else s


def mesh_xml(verts, faces, name):
    """A mesh's XML. name: the part's, for the error when two of its vertices come out in one place, which would collapse
    the triangles between them."""
    written = list(zip(*[map(number, np.ravel(verts).tolist())] * 3))
    if len(set(written)) < len(written):
        raise ValueError(f"{name}: two vertices are written in one place; number() needs more decimals")
    return ("<mesh><vertices>" + "".join('<vertex x="%s" y="%s" z="%s"/>' % v for v in written) + "</vertices><triangles>"
            + '<triangle v1="%d" v2="%d" v3="%d"/>' * len(faces) % tuple(np.ravel(faces).tolist()) + "</triangles></mesh>")


@functools.cache
def load(path):
    """The STL file as (its triangles' XML, footprint, triangle count), centred on x, y with z from 0."""
    m = trimesh.load(path, force="mesh")
    b = m.bounds
    m.apply_translation([-(b[0][0] + b[1][0]) / 2, -(b[0][1] + b[1][1]) / 2, -b[0][2]])
    v, t = strips.by_first_use(m.vertices, strips.in_strips(m.faces))
    return mesh_xml(v, t, path.name), m.extents[:2], len(t)


def esc(s):
    return s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;").replace(">", "&gt;")


def zipped(files):
    """A ZIP of {name: text}, dated DATE, each entry deflated by libdeflate at its highest level (smaller than zlib's)."""
    year, month, day, hour, minute, second = DATE
    when = (hour << 11 | minute << 5 | second // 2, (year - 1980) << 9 | month << 5 | day)
    entries, index = bytearray(), bytearray()
    for name, text in files.items():
        raw, name = text.encode(), name.encode("ascii")
        packed = deflate.deflate_compress(raw, 12)
        # version needed, flags, method (deflate), time, date, CRC, sizes, name and extra lengths: in both of an entry's headers
        head = struct.pack("<5H3I2H", 20, 0, 8, *when, zlib.crc32(raw), len(packed), len(raw), len(name), 0)
        index += b"PK\x01\x02" + struct.pack("<H", 20) + head + struct.pack("<3H2I", 0, 0, 0, 0, len(entries)) + name
        entries += b"PK\x03\x04" + head + name + packed
    end = b"PK\x05\x06" + struct.pack("<4H2IH", 0, 0, len(files), len(files), len(index), len(entries), 0)
    return bytes(entries + index + end)


def write_3mf(path, title, objects, colour):
    """objects: [(load()'s part, name, (x, y, degrees), {setting: value})]."""
    res, build, cfg = [], [], []
    for i, ((xml, _, n), name, (x, y, turned), settings) in enumerate(objects, 1):
        res.append(f'<object id="{i}" type="model">{xml}</object>')
        a = math.radians(turned); c, s = round(math.cos(a), 6) + 0.0, round(math.sin(a), 6) + 0.0; r = f"{c:g} {s:g} 0 {0.0 - s:g} {c:g} 0"
        build.append(f'<item objectid="{i}" transform="{r} 0 0 1 {x:.4f} {y:.4f} 0" printable="1"/>')
        meta = "".join(f'<metadata type="object" key="{k}" value="{esc(str(v))}"/>' for k, v in [("name", name), *settings.items()])
        cfg.append(f' <object id="{i}" instances_count="1">{meta}<volume firstid="0" lastid="{n - 1}">'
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
    path.write_bytes(zipped(files))


def asks(parts):
    """What Build it's print panel says to set, for parts [(name, {setting: value}, brim)]: "set" [walls, infill %, solid layers on top, below]
    for most of them, "but" [[name, *set], ...] for the others, "yours" when the file leaves the walls and solid layers to the
    slicer's profile, "brims" [[name, mm], ...], and "on" [[name, how many], ...] when there is more than one part."""
    spec = lambda s: [{**FULL, **s}[k] if k != "fill_density" else int(s[k][:-1]) for k in ("perimeters", "fill_density", "top_solid_layers", "bottom_solid_layers")]      # noqa: E731
    sets = [(name, spec(s)) for name, s, _ in parts]; most = max((s for _, s in sets), key=[s for _, s in sets].count); count = {}
    for name, _, _ in parts: count[name] = count.get(name, 0) + 1
    but, brims = ([[n, *v] for n, v in dict(pairs).items()] for pairs in ([(n, tuple(s)) for n, s in sets if s != most], [(n, (b,)) for n, _, b in parts if b]))
    return {"set": most, **({"but": but} if but else {}), **({} if "perimeters" in parts[0][1] else {"yours": True}), **({"brims": brims} if brims else {}),
            **({"on": [list(x) for x in count.items()]} if len(parts) > 1 else {})}


def plate(prod, path, name, mat, title, parts, colour, note, settings):
    """Write one plate, parts [(file, name, brim)], and return its config.json entry."""
    meshes = [load((prod / file).resolve()) for file, _, _ in parts]
    where, bed = arrange([(m, brim) for m, (_, _, brim) in zip(meshes, parts)])
    write_3mf(path, title, [(m, pname, at, {**settings, "brim_width": brim} if brim else settings)
                            for m, (_, pname, brim), at in zip(meshes, parts, where)], colour)
    return {"name": name, "file": path.relative_to(prod).as_posix(), "material": mat, "bed_mm": [int(v) for v in bed], "note": note,
            **asks([(pname, settings, brim) for _, pname, brim in parts]), **({"change": COLOUR_Z} if colour else {})}


def build_caliber(job):
    """{variant: its plates' entries} for the caliber entry c of a product. A variant shares the standard plates whose
    parts are the same files."""
    prod, c = job
    out, std = {}, {}
    for variant, e in CP.variants(c):
        out[variant] = []
        for key, name, mat, parts, colour, note in plates(e):
            entry = std[key][1] if key in std and std[key][0] == parts else None
            if not entry:
                path = (prod / e["files"]["insert"]).parent / f"{e['id']}_print-{key}{'' if variant == 'insert' else '-' + variant}.3mf"
                entry = plate(prod, path, name, mat, f"{e['name']}: {name} ({mat})", parts, colour, note, PLATE_SETTINGS.get(key, INFILL))
            if variant == "insert":
                std[key] = parts, entry
            out[variant].append(entry)
    return out


def build_accessories(prod, acc):
    """Three plates for every caliber: the slider's base and key (PLA), more keys and its stop bumpers (TPU)."""
    folder = (prod / acc["items"][0]["file"]).parent

    def eight(key, name, mat, file, part, dx, dy, note, settings, boxes):      # in two rows of four
        path = folder / f"print-{key}.3mf"
        write_3mf(path, f"{name.split(',')[0]} ({mat})", [(load(prod / file), part, (BED[0] / 2 + dx * (i % 4 - 1.5), BED[1] / 2 + dy * (i // 4 - 0.5), 0), settings) for i in range(8)], False)
        return {"name": name, "file": path.relative_to(prod).as_posix(), "material": mat, "bed_mm": [int(v) for v in SMALL], "note": note, "boxes": boxes,
                **asks([(part, settings, settings.get("brim_width"))] * 8)}
    base = plate(prod, folder / "print-accessories.3mf", "Base and key", "PLA", "Base and key (PLA)", [(it["file"], it["name"], 0) for it in acc["items"]], False,
                 "flat, the base's rails up; one base for a box on its own or the bottom box of a stack, one key for each box; the same for every caliber", LIGHT)
    return [base,
            eight("keys", "Keys, 8 (eight boxes)", "PLA", acc["items"][1]["file"], "Key", 16, 30,
                  "flat; for the boxes above the first, whose key comes with the base; the same for every caliber", LIGHT, 8),
            eight("bumpers", "Stop bumpers, 8 (four boxes)", "TPU", acc["bumper"], "Stop bumper", 12, 14,
                  "lying on their side, each with a 3 mm brim: trim it off; two per box; the same for every caliber", {**INFILL, "brim_width": 3}, 4)]


def build_nested(job):
    """A plate that lists its parts: its config.json entry, with their places."""
    prod, f, rows = job; rows = [rows[p] for p in f["parts"]]; where = nest([(prod / r["file"], r.get("brim", 0)) for r in rows]); own = [LIGHT if r.get("light") else FULL for r in rows]
    write_3mf(prod / f["file"], f"{f['name']} ({f['material']})", [(load(prod / r["file"]), r["name"], (WIDE / 2 + x, WIDE / 2 + y, d), {
        **s, **({"brim_width": r["brim"]} if r.get("brim") else {})}) for r, s, (x, y, d) in zip(rows, own, where)], False)
    return {**f, "bed_mm": [WIDE, WIDE], "layout": [list(w) for w in where], **asks([(r["name"], s, r.get("brim")) for r, s in zip(rows, own)])}


def main():
    cfgs = [(p, CP.load(p)) for p in sorted(ROOT.glob("products/*/config.json"))]
    if not all((p.parent / f).exists() for p, cfg in cfgs for f in CP.files(cfg, ".stl")):
        sys.exit("some STL files are not here (they are not in git): python3 tools/build_all.py makes them all, and these after them")
    jobs = [(p.parent, c) for p, cfg in cfgs for ver in cfg["versions"].values() for c in ver["calibers"] if c.get("split") or c["files"].get("sleeve")]
    for (_, c), done in zip(jobs, pmap(build_caliber, jobs)):
        for variant, entries in done.items():
            (c if variant == "insert" else c["variant_fields"][variant])["print_files"] = entries
    for p, cfg in cfgs:                                              # the sorter: the same plates for every caliber, some of them for one drive only
        for ver in cfg["versions"].values():
            c = ver["calibers"][0]
            if any("parts" in f for f in c.get("print_files") or []):
                each = {f["file"]: f for _, e in CP.variants(c) for f in e["print_files"]}
                done = dict(zip(each, pmap(build_nested, [(p.parent, f, {r["file"]: r for r in c["print_parts"]}) for f in each.values()])))
                for c in ver["calibers"]:
                    for e in [c, *(c.get("variant_fields") or {}).values()]:
                        if "print_files" in e: e["print_files"] = [done[f["file"]] for f in e["print_files"]]
    for p, cfg in cfgs:
        n = set()
        for ver in cfg["versions"].values():
            acc = ver.get("accessories")
            extra = build_accessories(p.parent, acc) if acc else []
            if acc:
                acc["print_files"] = extra
            for c in ver["calibers"]:                                # listed with every caliber's plates
                for e in [c, *(c.get("variant_fields") or {}).values()]:
                    if e.get("print_files"):
                        e["print_files"] = e["print_files"] + extra
                        n |= {f["file"] for f in e["print_files"]}
        CP.save(p, cfg)
        print(f"{p.parent.name}: {len(n)} 3MF files")


if __name__ == "__main__":
    main()

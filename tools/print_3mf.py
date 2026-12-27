"""Write print-ready 3MF project files for every caliber of every product, and list them in its config.json.

    python3 tools/print_3mf.py          (tools/build_all.py runs it after the generators)

One 3MF per print: the parts of one material laid out on the bed in their print pose, with per-object settings that
PrusaSlicer keeps (the brims, the infill and, for parts with a print profile, the walls and solid layers) and, for a part in two
colours, the filament change. The files hold no printer, filament or print profile: PrusaSlicer uses the ones selected when the
project is opened (pick PETG for the PETG files, TPU for the bumpers). On another bed, press A (arrange) after opening. Other
slicers import the parts and the layout.

Two kinds of plates:
  the trays'       plates() lists them for each caliber: tray (PLA);  tray halves (PLA);  supports: centre cassette and two rail column
                   parts (PETG);  centre cassette lid (PETG, two colours). In rows on a 180 x 180 mm bed when they fit (config.json
                   "bed_mm"), else on a 250 x 210 mm one (MK3S / MK4 class), centred on the 250 x 210 bed either way
  the others'      the generator lists them (config.json "print_files", each with its "parts", the files it holds), nested by the parts'
                   outlines on the product's bed ("print": {"bed": [180, 180]}; without it 256 x 256 mm). A part's row, in
                   "print_parts" or the version's "accessories", says how it prints: "profile" (profiles.py) and "brim". "change": the
                   height of a filament change. Each entry gets its parts' places, "layout": [[x, y, degrees], ...] from the bed's
                   middle, which Build it draws

Written where the config says, or next to the caliber's STL files as <caliber>_print-<plate>.3mf, byte for byte the same on every run
(fixed zip dates). To keep them small in git, the triangles are in strips and the vertices numbered as they come up (strips.py),
coordinates have no more than 4 decimals, and libdeflate packs the zip. A variant (the foam deck) shares the plates whose parts are
the same files and gets its own <caliber>_print-<plate>-<variant>.3mf for the others.
config.json gets "print_files": [{name, file, material, bed_mm, note, short, and what asks() says to set in the slicer}] per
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
from profiles import PROFILES                                        # noqa: E402
BED = (250.0, 210.0)                    # MK3S / MK4 class
SMALL = (180.0, 180.0)                  # the split trays' bed
GAP = 8.0
COLOUR_Z = 0.6                          # a cassette lid's label: the letters are its bottom 0.6 mm (plate down)
FULL = PROFILES["full"].settings        # a part without a profile of its own
INFILL = {k: FULL[k] for k in ("fill_density", "fill_pattern")}      # all that the trays' files set: the walls are the slicer's profile's
WIDE, CORNER, APART = 256, (18, 28), 5  # the bed of a product that names none; its front left corner, which some printers of that size
                                        # can't reach; between a plate's parts, brims included
DATE = (2026, 1, 1, 0, 0, 0)


# ---------------------------------------------------------------- plates
def plates(c):
    """[(key, name, material, [(file, name, brim mm)], colour change, note, short: what of the note Build it's card shows, whole sentences, more: what the rest of the note is about)] for one caliber entry of the trays."""
    f = c["files"]
    sp = c["split"]
    halves = [(sp["files"]["half"], "Tray half", 0)] * 2 if sp.get("same_half") else \
             [(sp["files"]["front"], "Tray front half", 0), (sp["files"]["back"], "Tray back half", 0)]
    cas_brim = 5 if c["id"] == "308-win" else 0
    return [
        ("tray", "Tray", "PLA", [(f["insert"], "Tray", 0)], False,
         "along the bed's 250 mm side, with no skirt and no brim; in PETG turn it 45 degrees on a 235 mm bed, 5 mm brim",
         "It lies along the bed's 250 mm side, with no skirt and no brim.", "in PETG"),
        ("tray-halves", "Tray halves, for a 180 mm bed", "PLA", halves, False,
         "both halves of one tray" + ("; the second copy turns round to join" if sp.get("same_half") else ""), "The file has both halves of one tray.", ""),
        ("supports", "Supports for one layer", "PETG", [(f["centre_cassette"], "Centre cassette", cas_brim),
                                                        (f["rail_columns"], "Rail columns", 3), (f["rail_columns"], "Rail columns", 3)],
         False, "the centre cassette and the rail columns for both ends; brims on the rail columns"
         + (" and the cassette" if cas_brim else ""), "The rail columns print with a brim" + (", the cassette too." if cas_brim else "."), ""),
        ("lid", "Centre cassette lid, two colours", "PETG", [(f["centre_cassette_lid"], "Centre cassette lid", 3)], True,
         f"plate down; filament change at Z {COLOUR_Z} mm: the caliber shows in the second colour",
         f"Change the filament at {COLOUR_Z} mm: the caliber shows in the second colour.", ""),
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
    """A part from above with its brim, its middle in the picture's."""
    m = trimesh.load(path, force="mesh"); a = math.radians(turned); c, s = math.cos(a), math.sin(a)
    v = (m.vertices - m.bounds.mean(0))[:, :2] @ [[c, s], [-s, c]]; r = math.ceil(np.abs(v).max()) + 1; im = Image.new("1", (2 * r, 2 * r)); draw = ImageDraw.Draw(im)
    for t in (v[m.faces] + r - .5).reshape(-1, 6).tolist():
        draw.polygon(t, fill=1)
    return grown(np.array(im), math.ceil(brim))


def close(pics, away):
    """Where parts go, by their pictures for each turn: {part: (its middle, degrees)}, y before x. The largest first, and each where the
    plate stays smallest, and of those places nearest to its middle, or farthest away from it."""
    N = 2 * WIDE; taken = np.zeros((N, N), bool); lo = hi = None; at = {}
    for i in sorted(range(len(pics)), key=lambda i: (-int(pics[i][0].sum()), i)):
        best = None
        for d, m in pics[i].items():
            corners = np.argwhere(covered(taken, m) == 0) if at else np.array([[(N - m.shape[0]) // 2] * 2]); on = np.argwhere(m)
            low, high = corners + on.min(0), corners + on.max(0); size = np.maximum(high, hi if at else high) - np.minimum(low, lo if at else low)
            aside = np.hypot(*(corners + m.shape[0] / 2 - N / 2).T); cost = size.max(1) + .01 * size.min(1) + .001 * (-aside if away else aside); k = int(np.argmin(cost))
            if best is None or cost[k] < best[0] - 1e-6:
                best = cost[k], d, corners[k], low[k], high[k]
        _, d, c, low, high = best; m = pics[i][d]; g = grown(m, APART); r = APART; taken[c[0] - r:c[0] - r + g.shape[0], c[1] - r:c[1] - r + g.shape[1]] |= g
        lo, hi = (np.minimum(lo, low), np.maximum(hi, high)) if at else (low, high); at[i] = c + m.shape[0] / 2, d
    return at


def nest(parts, wide):
    """Where parts, [(file, brim)], go on a square bed so wide: [(x, y, degrees)] from its middle. close() together, in the middle of the bed, on the
    WIDE one turned so that CORNER stays free."""
    pics, N = [{d: outline(f, d, b) for d in (0, 90, 180, 270)} for f, b in parts], 2 * WIDE
    for away in (False, True):                                       # parts at the plate's edge leave the room beside them in one piece
        at = close(pics, away)
        half = [np.array(load(f)[1][::-1 if at[i][1] % 180 == 0 else 1]) / 2 + b for i, (f, b) in enumerate(parts)]      # exactly, y before x like the pictures
        lo, hi = (fn([at[i][0] + side * half[i] for i in at], 0) for fn, side in ((np.min, -1), (np.max, 1)))
        if (hi - lo).max() <= wide + 1:                              # a dot too much is the pictures' rounding: that much closer, then
            reach, middle = np.array([[wide / 2]] * len(half)) - half, (lo + hi) / 2
            assert reach.min() > -1e-3, f"too big for a {wide} mm bed: {parts}"
            at = {i: (np.clip(c, middle - reach[i], middle + reach[i]), d) for i, (c, d) in at.items()}
            break
    else:
        raise ValueError(f"parts don't fit a {wide} mm bed: {parts}")
    for turned in (0, 90, 180, 270):                                 # the whole plate
        a = math.radians(turned); c, s = round(math.cos(a)), round(math.sin(a)); out = []; bed = np.zeros((N, N), bool)
        for i in range(len(parts)):
            (y, x), d = at[i][0] - (lo + hi) / 2, (at[i][1] + turned) % 360; out.append((round(float(c * x - s * y), 2) + 0.0, round(float(s * x + c * y), 2) + 0.0, d))
            m = pics[i][d]; y0, x0 = (int(out[-1][k] + (N - m.shape[0]) / 2) for k in (1, 0)); bed[y0:y0 + m.shape[0], x0:x0 + m.shape[1]] |= m
        if wide != WIDE or not bed[:(N - WIDE) // 2 + CORNER[1], :(N - WIDE) // 2 + CORNER[0]].any():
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


def write_3mf(path, title, objects, change=None):
    """objects: [(load()'s part, name, (x, y, degrees), {setting: value})]. change: how high the filament changes, mm: before the first layer
    that ends 0.1 mm above it, so at 0.6 mm before the layer up to 0.8 at 0.2 mm layers, up to 0.9 at 0.3 mm (checked in PrusaSlicer 2.7.2's G-code)."""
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
    if change:
        files["Metadata/Prusa_Slicer_custom_gcode_per_print_z.xml"] = (
            '<?xml version="1.0" encoding="utf-8"?>\n<custom_gcodes_per_print_z>\n'
            f'<code print_z="{change + 0.1:g}" type="0" extruder="1" color="#FFFFFF" extra="" gcode="M600"/>\n'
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


def plate(prod, path, name, mat, title, parts, colour, note):
    """Write one plate, parts [(file, name, brim)], and return its config.json entry."""
    meshes = [load((prod / file).resolve()) for file, _, _ in parts]
    where, bed = arrange([(m, brim) for m, (_, _, brim) in zip(meshes, parts)])
    write_3mf(path, title, [(m, pname, at, {**INFILL, "brim_width": brim} if brim else INFILL)
                            for m, (_, pname, brim), at in zip(meshes, parts, where)], COLOUR_Z if colour else None)
    return {"name": name, "file": path.relative_to(prod).as_posix(), "material": mat, "bed_mm": [int(v) for v in bed], "note": note,
            **asks([(pname, INFILL, brim) for _, pname, brim in parts]), **({"change": COLOUR_Z} if colour else {})}


def build_caliber(job):
    """{variant: its plates' entries} for the caliber entry c of a product. A variant shares the standard plates whose
    parts are the same files."""
    prod, c = job
    out, std = {}, {}
    for variant, e in CP.variants(c):
        out[variant] = []
        for key, name, mat, parts, colour, note, short, more in plates(e):
            entry = std[key][1] if key in std and std[key][0] == parts else None
            if not entry:
                path = (prod / e["files"]["insert"]).parent / f"{e['id']}_print-{key}{'' if variant == 'insert' else '-' + variant}.3mf"
                entry = {**plate(prod, path, name, mat, f"{e['name']}: {name} ({mat})", parts, colour, note), "short": short, **({"more": more} if more else {})}
            if variant == "insert":
                std[key] = parts, entry
            out[variant].append(entry)
    return out


def build_nested(job):
    """Writes a plate whose parts are listed, one row for each, and returns what its config.json entry gets."""
    prod, f, rows, wide = job; where = nest([(prod / r["file"], r.get("brim", 0)) for r in rows], wide)
    own = [PROFILES[r.get("profile") or ("light" if r.get("light") else "full")].settings for r in rows]
    write_3mf(prod / f["file"], f"{f['name']} ({f['material']})", [(load(prod / r["file"]), r["name"], (wide / 2 + x, wide / 2 + y, d), {
        **s, **({"brim_width": r["brim"]} if r.get("brim") else {})}) for r, s, (x, y, d) in zip(rows, own, where)], f.get("change"))
    return {"bed_mm": [wide, wide], "layout": [list(w) for w in where], **asks([(r["name"], s, r.get("brim")) for r, s in zip(rows, own)])}


def listed(prod, cfg):
    """The plates that a product's generator lists, each once: {file: build_nested()'s job}."""
    jobs, wide = {}, (cfg.get("print") or {}).get("bed", [WIDE])[0]
    for ver in cfg["versions"].values():
        shared = (ver.get("accessories") or {}).get("items", [])
        for e in (e for c in ver["calibers"] for _, e in CP.variants(c)):
            rows = {r["file"]: r for r in reversed([*shared, *e.get("print_parts", [])]) if r.get("file")}      # of two for one file the first: a test's comes last
            for f in sorted(e.get("print_files") or [], key=lambda f: bool(f.get("once"))):      # a file is named for its plate that isn't a test
                if "parts" in f:
                    job = prod, f, [rows[p] for p in f["parts"]], wide
                    assert jobs.setdefault(f["file"], job)[1]["parts"] == f["parts"], (f["file"], "two plates of one name")
    return jobs


def main():
    cfgs = [(p, CP.load(p)) for p in sorted(ROOT.glob("products/*/config.json"))]
    if not all((p.parent / f).exists() for p, cfg in cfgs for f in CP.files(cfg, ".stl")):
        sys.exit("some STL files are not here (they are not in git): python3 tools/build_all.py makes them all, and these after them")
    jobs = [(p.parent, c) for p, cfg in cfgs for ver in cfg["versions"].values() for c in ver["calibers"] if c.get("split")]
    for (_, c), done in zip(jobs, pmap(build_caliber, jobs)):
        for variant, entries in done.items():
            (c if variant == "insert" else c["variant_fields"][variant])["print_files"] = entries
    for p, cfg in cfgs:
        own, n = listed(p.parent, cfg), set()
        done = dict(zip(own, pmap(build_nested, own.values())))
        for e in (e for ver in cfg["versions"].values() for c in ver["calibers"] for e in [c, *(c.get("variant_fields") or {}).values()]):
            if e.get("print_files"):
                e["print_files"] = [{**f, **done.get(f["file"], {})} for f in e["print_files"]]
                n |= {f["file"] for f in e["print_files"]}
        CP.save(p, cfg)
        print(f"{p.parent.name}: {len(n)} 3MF files")


if __name__ == "__main__":
    main()

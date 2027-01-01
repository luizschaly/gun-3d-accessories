"""2D and 3D building blocks: shapes, text, the tray body (holes, texture, lettering, core pockets) and the silica
cassette. Coordinates: x across the tray (0..W), y along it (0..L, front end at y = 0), z up; millimetres.
"""
import functools
import math
import subprocess
import sys
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import trimesh
from manifold3d import CrossSection, JoinType, Manifold, OpType
from matplotlib.font_manager import FontProperties
from matplotlib.path import Path as MPath
from matplotlib.textpath import TextPath, TextToPath

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "tools"))
import ammo                                                          # noqa: E402  (calibers.json)

W, L = 85.0, 250.0          # tray envelope: 90 x 255 box, 2 mm walls, 0.5 mm clearance per side
SEG = 64
FONT = "DejaVu Sans Mono:bold"   # ships with matplotlib, so the lettering is the same on every machine
PLA, PETG = 1.24, 1.27           # g/cm3
SILICA, FILL = 0.70, 0.85        # silica bead bulk density g/cm3; cassettes filled to 85 %

# The sizes of the shapes below that have no other home. custom.py gives them to the viewer, whose Custom size makes the same shapes
STEP, STEPS = 0.1, 3              # a bevelled edge is made of slices this high, and of so many at least
LAP = 0.01                        # solids that are joined reach this far into each other
ENDS = dict(deep=0.6, margin=10.0, high=6.5, part=0.42)      # the letters on a tray's ends: depth, free beside them, cap height: at most, and of the tray's height
CASSETTE = dict(
    wall=1.2, corner=2.0, floor=1.2, plate=1.2, edge=0.4, lid_edge=0.3,      # edge: the bevel under the body, lid_edge: over the lid
    gap=0.2,                                                     # between the lid and each end block
    lip=dict(play=0.25, thick=1.0, deep=2.0),                    # the lid's, inside the walls
    slot=dict(wide=1.0, pitch=2.6, end=4.0, low=3.0, high=2.5, less=6.0, most=14.0, least=8.0),      # in the long walls: end: from the end blocks; low, high: from the underside and the lid to their middle's range; as long as the wall less `less`; none in a wall under `least`
    vents=dict(inside=1.6, wide=1.0, long=6.0, px=2.6, py=8.0),  # in the lid; inside: from its walls
    name=dict(high=6.0, less=8.0, widest=30.0, free=34.0, deep=0.6))      # on the lid; less: so much smaller than the cassette is wide; free: no vents so far across it


# ---------------------------------------------------------------- 2D
def circle(r, x=0.0, y=0.0, seg=SEG):
    return CrossSection.circle(r, seg).translate((x, y))


def hexagon(af, x=0.0, y=0.0, rot=0.0):
    """Hexagon by across-flats. rot 0: two flats parallel to x."""
    return CrossSection.circle(af / math.sqrt(3), 6).rotate(rot).translate((x, y))


def poly(pts):
    p = np.asarray(pts, float)
    x, y = p[:, 0], p[:, 1]
    if np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)) < 0:
        p = p[::-1]
    return CrossSection([p])


def rect(x0, y0, x1, y1):
    return CrossSection.square((x1 - x0, y1 - y0)).translate((x0, y0))


def rrect(w, h, r, x=0.0, y=0.0):
    r = max(min(r, w / 2 - 0.01, h / 2 - 0.01), 0.01)
    return CrossSection.square((w - 2 * r, h - 2 * r)).translate((x + r, y + r)).offset(r, JoinType.Round, quality=48)


def chamfer_rect(w, h, c, x=0.0, y=0.0):
    return poly([(x + c, y), (x + w - c, y), (x + w, y + c), (x + w, y + h - c), (x + w - c, y + h),
                 (x + c, y + h), (x, y + h - c), (x, y + c)])


def union(items):
    items = [i for i in items if i is not None and not i.is_empty()]
    return CrossSection.batch_boolean(items, OpType.Add) if items else CrossSection()


def round_convex(cs, r):
    return cs.offset(-r, JoinType.Round).offset(r, JoinType.Round) if r > 0 else cs


def mirror_x(cs):
    return cs.mirror((1, 0)).translate((W, 0))


def inside(cs, pts):
    """Even-odd point-in-region test for many points."""
    pts = np.asarray(pts, float)
    hit = np.zeros(len(pts), int)
    for p in cs.to_polygons():
        if len(p) >= 3:
            hit += MPath(np.asarray(p)).contains_points(pts)
    return hit % 2 == 1


def sector(ri, ro, a_deg, half_deg, x=0.0, y=0.0, n=16):
    a0, a1 = math.radians(a_deg - half_deg), math.radians(a_deg + half_deg)
    t = np.linspace(a0, a1, n)
    pts = np.r_[np.c_[ro * np.cos(t), ro * np.sin(t)], np.c_[ri * np.cos(t[::-1]), ri * np.sin(t[::-1])]]
    return poly(pts + [x, y])


# ---------------------------------------------------------------- text
_T2P = TextToPath()


def _font(font):
    """The font's properties at size 1, and the extents of its H (the cap height)."""
    family, _, weight = font.partition(":")
    fp = FontProperties(family=family, weight=weight or "normal", size=1.0)
    return fp, TextPath((0, 0), "H", size=1.0, prop=fp).get_extents()


def _glyphs(text, fp, x0=0.0):
    cs = CrossSection()
    for p in TextPath((x0, 0), text, size=1.0, prop=fp).to_polygons():
        if len(p) >= 3:
            c = poly(p)
            cs = (cs - c) + (c - cs)        # even-odd: counters stay open
    return cs


@functools.cache
def text2d(text, cap, font=FONT, max_w=None):
    """Text as a CrossSection centred on the origin, cap height `cap`, shrunk to max_w if wider."""
    fp, ref = _font(font)
    s = cap / ref.height
    cs = union([_glyphs(ch, fp, _T2P.get_text_width_height_descent(text[:i], fp, ismath=False)[0] if i else 0.0)
                for i, ch in enumerate(text) if not ch.isspace()]).translate((0, -ref.y0)).scale((s, s))
    b = cs.bounds()
    cs, w = cs.translate((-(b[0] + b[2]) / 2, -cap / 2)), b[2] - b[0]
    return cs.scale((max_w / w, max_w / w)) if max_w and w > max_w else cs


def text_cutter(text, height, depth, max_w, font=FONT):
    """Text for the tray end faces, extruded along +Z, centred in XY, occupying z in [-depth, 1]."""
    fp, ref = _font(font)
    cs, s = _glyphs(text, fp), height / ref.height
    cs = cs.translate((-cs.bounds()[0], -ref.y0)).scale((s, s))
    b = cs.bounds()
    tw = b[2] - b[0]
    if tw > max_w:
        cs, tw = cs.scale((max_w / tw, max_w / tw)), max_w
    return ext(cs.translate((-tw / 2, -height / 2)), -depth, 1)


# ---------------------------------------------------------------- 3D
def ext(cs, z0, z1):
    return Manifold.extrude(cs, z1 - z0).translate((0, 0, z0))


def block(x0, y0, x1, y1, z0, z1):
    return ext(rect(x0, y0, x1, y1), z0, z1)


hull = Manifold.batch_hull


def prism(cs, z0, z1, top=None, bottom=None, step=STEP):
    """Extrude cs from z0 to z1 with optional ("chamfer", c) / ("fillet", r) edges built from slices `step` high."""
    tb = top[1] if top else 0.0
    bb = bottom[1] if bottom else 0.0
    parts = [Manifold.extrude(cs, z1 - z0 - tb - bb).translate((0, 0, z0 + bb))]
    for spec, e, up in ((top, tb, True), (bottom, bb, False)):
        if not spec or e <= 0:
            continue
        n = max(STEPS, int(math.ceil(e / step)))
        for i in range(n):
            t = (i + 1) / n
            inset = e * t if spec[0] == "chamfer" else e - math.sqrt(max(e * e - (e * t) ** 2, 0.0))
            sl = cs.offset(-inset, JoinType.Round)
            if sl.is_empty():
                continue
            za = (z1 - tb + i * e / n) if up else (z0 + bb - (i + 1) * e / n)
            parts.append(Manifold.extrude(sl, e / n).translate((0, 0, za)))
    return Manifold.batch_boolean(parts, OpType.Add)


def add(ms):
    return Manifold.batch_boolean([m for m in ms if m is not None], OpType.Add)


def cut_from_top(cs, H, depth):
    return Manifold.extrude(cs, depth + 1.0).translate((0, 0, H - depth))


def to_mesh(m):
    mesh = m.to_mesh()
    return trimesh.Trimesh(vertices=mesh.vert_properties[:, :3], faces=mesh.tri_verts)


def grams(m, rho):
    return round(m.volume() / 1000.0 * rho, 1)


def size(m, digits=2):
    b = m.bounding_box()
    return [round(b[k + 3] - b[k], digits) for k in range(3)]


def flip(m):
    """Turn a part 180 degrees about X inside its own bounding box (print pose <-> assembled pose)."""
    b = m.bounding_box()
    return m.rotate((180, 0, 0)).translate((0, b[1] + b[4], b[2] + b[5]))


def save(m, path, flip_it=False, rest=True):
    """Write a part as STL: resting on z = 0 (turned over if flip_it), or where it is (rest=False). Returns the z it was
    moved from."""
    path.parent.mkdir(parents=True, exist_ok=True)
    z = 0.0
    if rest:
        z = m.bounding_box()[2]
        m = m.translate((0, 0, -z))
    if flip_it:
        m = flip(m)
    mesh = to_mesh(m)
    assert mesh.is_watertight, path
    mesh.export(path)
    return round(z, 3)


@contextmanager
def patched(*triples):
    """Set module attributes for the length of a with block: (module, name, value), ..."""
    old = [(o, n, getattr(o, n)) for o, n, _ in triples]
    for o, n, v in triples:
        setattr(o, n, v)
    try:
        yield
    finally:
        for o, n, v in old:
            setattr(o, n, v)


def refresh_viewer():
    """Refresh the viewer's small copies of the models (tools/viewer_meshes.py; skipped while tools/build_all.py runs)."""
    root = Path(__file__).resolve().parents[3]
    subprocess.run([sys.executable, str(root / "tools" / "viewer_meshes.py")], check=True, cwd=root)


# ---------------------------------------------------------------- caliber
def caliber(c, depth_ratio=0.45, depth_max=30.0, floor=1.6, gap=2.0):
    """Tray dimensions from a config.json caliber entry: holes over the rim by the caliber's clearance.over_rim
    (calibers.json), 45 % of the round deep (30 mm at most) on a 1.6 mm floor, 2 mm between the round's tip and the tray above."""
    rim, oal = c["cartridge"]["rim_diameter"], c["cartridge"]["overall_length"]
    d = rim + ammo.load()[c["id"]]["clearance"]["over_rim"]
    depth = round(min(oal * depth_ratio, depth_max), 2)
    return dict(id=c["id"], label=c["label"], name=c["name"], rim=rim, oal=oal, d=round(d, 3), r=d / 2, depth=depth,
                floor=floor, H=round(depth + floor, 2), gap=gap, layer_pitch=round(floor + oal + gap, 2),
                exposed=round(oal - depth, 2), opening=max(rim - 2.0, 3.5))


# ---------------------------------------------------------------- tray design
@dataclass
class Corner:
    """Corner keep-out zone (the hex post sockets of earlier versions): the hole layout and the end cassette stay
    clear of it, so v8 keeps the hole positions of the trays it grew from."""
    x: float
    y: float
    af: float
    rot: float = 30.0
    chamfer: float = 0.6


@dataclass
class Design:
    cal: dict
    outline: CrossSection    # body outline without notches
    notches: CrossSection    # finger-notch regions (cut down to notch_floor)
    holes: list              # cartridge hole centres
    corners: list = field(default_factory=list)
    notch_floor: float = 3.0
    notch_round: float = 0.6
    top_edge: tuple = ("chamfer", 1.0)
    bottom_edge: tuple = ("chamfer", 0.6)
    hole_chamfer: float = 0.6
    hole_rot: float = 30.0   # hex flats facing +-x
    texture: dict = field(default_factory=dict)   # pattern, pitch, depth, cell, border, keep
    smooth: list = field(default_factory=list)    # regions left untextured
    end_label: tuple = None                       # (text, cap)
    extra: list = field(default_factory=list)     # extra Manifold cutters
    deck: float = 2.4                             # material over the core pockets
    zone: CrossSection = None                     # region where the core pockets stop lower ...
    zone_top: float = 0.0                         # ... at this height
    core: dict = field(default_factory=lambda: dict(
        skin=2.0, tube=1.2, notch_wall=2.0, rib_pitch=22.0, rib=1.2, sliver=0.5,      # sliver: a pocket's parts up to twice as narrow are dropped
        windows=dict(half=30, cup=2.0, collar=1.5, under=2.4, angles=(45, 135, 225, 315), out=1.0, past=0.2, near=0.05)))      # under: the deck they stop under, with the collar; out: of the tube, so far a window's wedge goes and the next hole's tube is left; past: so far it cuts out of the tube; near: and no further from a pocket than that
    notes: dict = field(default_factory=dict)

    @property
    def H(self):
        return self.cal["H"]

    def deck_outline(self):
        return round_convex(self.outline - self.notches, self.notch_round)


def hole_R(d):
    return d.cal["d"] / math.sqrt(3)


def hole_shape(d, x, y, grow=0.0):
    return hexagon(d.cal["d"] + 2 * grow, x, y, d.hole_rot)


def hole_poly(d, x, y):
    a = np.radians(d.hole_rot + 60 * np.arange(6))
    return np.c_[x + hole_R(d) * np.cos(a), y + hole_R(d) * np.sin(a)]


def hole_disks(d, grow=0.0):
    return union([hole_shape(d, x, y, grow) for x, y in d.holes])


def corner_hexes(d, grow=0.0):
    return union([hexagon(s.af + 2 * grow, s.x, s.y, s.rot) for s in d.corners])


def _seg_dist(p, a, b):
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t * ab))


def poly_gap(A, B):
    """Smallest distance between two disjoint convex polygons (vertex arrays)."""
    best = 1e9
    for P, Q in ((A, B), (B, A)):
        for p in P:
            for i in range(len(Q)):
                best = min(best, _seg_dist(p, Q[i], Q[(i + 1) % len(Q)]))
    return best


def hole_cutter(d):
    cal, ch = d.cal, d.hole_chamfer
    H, R, k = cal["H"], hole_R(d), 2 / math.sqrt(3)
    c = Manifold.cylinder(cal["depth"] + 1, R, R, 6).translate((0, 0, H - cal["depth"]))
    c += Manifold.cylinder(ch + 0.01, R, R + (ch + 0.01) * k, 6).translate((0, 0, H - ch))
    c = c.rotate((0, 0, d.hole_rot))
    fo = cal["opening"] / 2       # round opening in the floor: the rim rests on the ring around it
    return c + Manifold.cylinder(H + 2, fo, fo, SEG).translate((0, 0, -1))


def texture_cutters(d):
    """Diamond knurl: small pyramids cut into the deck, kept clear of the holes and the smooth regions."""
    t = d.texture
    H, pitch, depth, cell = d.H, t["pitch"], t["depth"], t["cell"]
    region = d.deck_outline().offset(-t["border"], JoinType.Round)
    region -= hole_disks(d, d.hole_chamfer + t["keep"])
    for s in d.smooth:
        region -= s
    r2 = region.offset(-cell)
    b = r2.bounds()
    pts, y, row = [], b[1], 0
    while y <= b[3]:
        pts += [(x, y) for x in np.arange(b[0] + (pitch / 2 if row % 2 else 0.0), b[2] + 1e-9, pitch)]
        y += pitch / 2
        row += 1
    pts = np.array(pts)
    pts = pts[inside(r2, pts)]
    h = depth + 0.05
    cone = Manifold.cylinder(h, 0, cell * h / depth, 4)
    return Manifold.batch_boolean([cone.translate((x, y, H - depth)) for x, y in pts], OpType.Add)


def core_pocket(d):
    """Material saving under the deck: everything except an outer skin, the walls round the notches, a tube round
    every hole and a rib grid, open at the bottom. The pockets stop d.deck under the top, lower in d.zone. Windows
    open the hole tubes towards the pockets between a cup at the floor and a collar under the deck."""
    c = d.core
    pocket = d.outline.offset(-c["skin"], JoinType.Round)
    pocket -= d.notches.offset(c["notch_wall"], JoinType.Round)
    pocket -= hole_disks(d, c["tube"])
    b = d.outline.bounds()
    p, w = c["rib_pitch"], c["rib"]
    ribs = [CrossSection.square((w, b[3] - b[1] + 2)).translate((x - w / 2, b[1] - 1)) for x in np.arange(b[0] + p, b[2], p)]
    ribs += [CrossSection.square((b[2] - b[0] + 2, w)).translate((b[0] - 1, y - w / 2)) for y in np.arange(b[1] + p, b[3], p)]
    pocket -= union(ribs)
    pocket = pocket.offset(-c["sliver"], JoinType.Round).offset(c["sliver"], JoinType.Round)
    top = d.H - d.deck
    m = ext(pocket - d.zone, -1, top) + ext(pocket ^ d.zone, -1, min(top, d.zone_top))
    win, r, t = c["windows"], d.cal["r"], c["tube"]
    reach = pocket.offset(t + win["near"], JoinType.Round)
    cuts = []
    for i, (x, y) in enumerate(d.holes):
        wedge = union([sector(0.0, hole_R(d) + t + win["out"], a, win["half"], x, y) for a in win["angles"]])
        others = union([hole_shape(d, u, v, t + win["out"]) for j, (u, v) in enumerate(d.holes)
                        if j != i and (u - x) ** 2 + (v - y) ** 2 < (4 * r + 4) ** 2])
        cuts.append(((wedge ^ hole_shape(d, x, y, t + win["past"])) - others) ^ reach)
    w2 = union(cuts)
    z0, z1 = d.cal["floor"] + win["cup"], d.H - win["under"] - win["collar"]
    if not w2.is_empty() and z1 > z0 + 1:
        m += ext(w2, z0, z1)
    return m, pocket


def make_tray_body(d, core=core_pocket):
    """The tray without its stacking features: body, holes, texture, end-face lettering, core pockets (core(d): the
    cutter and its plan), extras."""
    H, nf = d.H, d.notch_floor
    body = prism(d.outline, 0, nf + LAP, bottom=d.bottom_edge) + prism(d.deck_outline(), nf, H, top=d.top_edge)
    hc = hole_cutter(d)
    text, cap = d.end_label
    rx, zc = text_cutter(text, cap, ENDS["deep"], max_w=W - 2 * ENDS["margin"]).rotate((90, 0, 0)), (H + nf) / 2
    cut = [hc.translate((x, y, 0)) for x, y in d.holes] + [
        texture_cutters(d), rx.translate((W / 2, 0, zc)), rx.rotate((0, 0, 180)).translate((W / 2, L, zc)), core(d)[0], *d.extra]
    return body - Manifold.batch_boolean(cut, OpType.Add)


# ---------------------------------------------------------------- silica cassette
def _centred_slots(u0, u1, z0, z1, w, l, px):
    """Vertical slots centred along a wall: symmetric, so a part turned 180 degrees is the same part."""
    n = int((u1 - u0 - w) // px) + 1
    if n < 1 or l < 2:
        return CrossSection()
    span, c, zc = (n - 1) * px, (u0 + u1) / 2, (z0 + z1) / 2
    return union([CrossSection.square((w, l)).translate((c - span / 2 + i * px - w / 2, zc - l / 2)) for i in range(n)])


def _wall_cut(cs2d, y, depth=6.0):
    return Manifold.extrude(cs2d, depth).translate((0, 0, -depth / 2)).rotate((90, 0, 0)).translate((0, y, 0))


def _grid_slots(region, sx, sy, px, py):
    """Lid vents: a centred grid of sx x sy slots, kept where the whole slot fits."""
    b = region.bounds()
    cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    nx, ny = int((b[2] - b[0] - sx) // px) + 1, int((b[3] - b[1] - sy) // py) + 1
    out = []
    for i in range(nx):
        for j in range(ny):
            x, y = cx + (i - (nx - 1) / 2) * px, cy + (j - (ny - 1) / 2) * py
            s = CrossSection.square((sx, sy)).translate((x - sx / 2, y - sy / 2))
            if (s - region).area() < 1e-6:
                out.append(s)
    return union(out)


def cassette(fp, hgt, label=None, blocks=0.0):
    """Silica cassette on footprint fp = (x0, x1, y0, y1), hgt tall with its lid, standing on z = 0.

    body: 1.2 mm walls and floor, 1.0 mm vent slots in the long walls, solid end blocks (blocks mm long) that carry
          the tray above.
    lid:  1.2 mm plate between the blocks with a locating lip inside the walls and vent slots; the caliber label
          (CASSETTE["name"]["deep"]) on the centre lid.
    Returns body, lid, silica fill solid, silica grams."""
    x0, x1, y0, y1 = fp
    wall, z_cav, gap, lip, slot, vents, name = (CASSETTE[k] for k in ("wall", "floor", "gap", "lip", "slot", "vents", "name"))
    cs = rrect(x1 - x0, y1 - y0, CASSETTE["corner"], x0, y0)
    cav = cs.offset(-wall, JoinType.Round)
    if blocks:
        cav = cav - CrossSection.square((blocks, y1 - y0 + 2)).translate((x0, y0 - 1)) \
                  - CrossSection.square((blocks, y1 - y0 + 2)).translate((x1 - blocks, y0 - 1))
        cav = cav.offset(-0.01, JoinType.Round).offset(0.01, JoinType.Round)
    zt = hgt - CASSETTE["plate"]
    body = prism(cs, 0, zt, bottom=("chamfer", CASSETTE["edge"])) - ext(cav, z_cav, zt + 1)
    if zt > slot["least"]:
        sl = _centred_slots(x0 + slot["end"] + blocks, x1 - slot["end"] - blocks, slot["low"], zt - slot["high"], slot["wide"], min(zt - slot["less"], slot["most"]), slot["pitch"])
        body -= _wall_cut(sl, y0) + _wall_cut(sl, y1)
    if blocks:
        mid = CrossSection.square((x1 - x0 - 2 * blocks - 2 * gap, y1 - y0 + 2)).translate((x0 + blocks + gap, y0 - 1))
        body += ext(cs - mid.offset(gap, JoinType.Miter), zt - LAP, hgt)
        lid_cs = cs ^ mid
    else:
        lid_cs = cs
    ring = cav.offset(-lip["play"], JoinType.Round) - cav.offset(-lip["play"] - lip["thick"], JoinType.Round)
    lid = prism(lid_cs, zt, hgt, top=("chamfer", CASSETTE["lid_edge"])) + ext(ring, zt - lip["deep"], zt + LAP)
    inner = cav.offset(-vents["inside"], JoinType.Round)
    if label:
        t = text2d(label, min(name["high"], (y1 - y0) - name["less"]), max_w=name["widest"])
        lid -= ext(t.translate(((x0 + x1) / 2, (y0 + y1) / 2)), hgt - name["deep"], hgt + 1)
        keep = rrect(name["free"], y1 - y0, 2, (x0 + x1) / 2 - name["free"] / 2, y0)
        lid -= ext(_grid_slots(inner - keep, vents["wide"], vents["long"], vents["px"], vents["py"]), zt - 3, hgt + 1)
    else:
        lid -= ext(_grid_slots(inner, vents["long"], vents["wide"], vents["py"], vents["px"]), zt - 3, hgt + 1)
    fill_top = min(z_cav + (zt - z_cav) * FILL, zt - 2.3)
    gel = ext(cav.offset(-0.2, JoinType.Round), z_cav + 0.2, fill_top)
    return body, lid, gel, round(gel.volume() / 1000 * SILICA, 1)

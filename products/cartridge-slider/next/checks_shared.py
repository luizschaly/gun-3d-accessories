"""What the checks of the slider's parts share: how good is good enough, how a check is run, what printed plastic stands, and
how a part prints. The checks: checks_rail.py, checks_front.py; checks.py runs them.
"""
import math

import numpy as np
from manifold3d import CrossSection

import module as M
from geometry import JoinType, OpType, Manifold, inside, rect, size, to_mesh           # after module, which says where it is

TOUCH = 0.001       # mm3: less is rounding, where two parts share a face
RUB = 0.02          # mm3: the most a part may touch on its way in
FAT = 0.1           # mm: how far off a printer's outlines may be, either way
BED, BRIDGE = 180.0, 12.0   # mm: the printer, the longest bridge
GAP_OPEN = 0.4      # mm: a gap in a part that has to stay open is this wide at least: a printer FAT off leaves half of it
LAYER = 0.2         # mm: from one slice to the next, in what is looked at layer by layer
OVER = 3.0          # so many times over a part has to stand what it is put to
BEARING = 40.0      # MPa: what printed PLA or PETG stands pressed (an assumption, below PLA's usual 50 in tension)
ALONG, ACROSS = 50.0, 25.0   # MPa: what printed PLA or PETG stands along its layers, and across them (half: an assumption)
E_PLA, E_PETG = 3500.0, 2000.0           # MPa: their stiffness (typical values, assumed)
MU = 0.3            # their friction on each other (assumed)
PATCH = 0.6         # mm: a stress is taken as the mean over a square this wide: a sharp corner's own would grow with ever finer steps


def need(ok, **numbers):
    """The numbers, for the report; or, when they are not good enough, for the error."""
    assert ok, numbers
    return numbers


def run(checks, tell=None):
    """{name: its numbers} of the checks {name: function}, up to the first that fails. Each is told as it finishes: tell(name,
    its numbers)."""
    out = {}
    for name, check in checks.items():
        try:
            out[name] = check()
        except AssertionError as e:
            raise AssertionError(f"{name}: {e}") from None
        if tell:
            tell(name, out[name])
    return out


def across(m, y):
    """A slice across the box at y, in (x, z)."""
    return m.rotate((90, 0, 0)).slice(y).mirror((0, 1))


def pulled(m, by):
    """Pulled out by so much."""
    return m.translate((0, -by, 0))


def printed_off(name, m, fat):
    """A part, by its file's name, from a printer whose outlines are fat mm off: every layer that much wider all round, or narrower.
    (Moved so far to eight sides in the plane of its layers: what one of them reaches, or what all of them share.)"""
    if not fat:
        return m
    layers = [(math.cos(a), math.sin(a)) for a in np.radians(np.arange(0, 360, 45))]
    up = M.prints_up(name)
    moved = [m.translate(tuple(np.insert(np.multiply(abs(fat), v), up, 0.0))) for v in layers]
    return Manifold.batch_boolean([m] + moved, OpType.Add if fat > 0 else OpType.Intersect)


def last_free(free, stuck, touches, digits=2):
    """How far something can go from free toward stuck before touches(how far)."""
    while abs(stuck - free) > 0.1 ** digits / 2:
        mid = (free + stuck) / 2
        free, stuck = (free, mid) if touches(mid) else (mid, stuck)
    return round(free, digits)


def solids(parts):
    """Every part is one watertight solid. Gives its volume, cm3."""
    out = {}
    for name, m in parts.items():
        need(len(m.decompose()) == 1 and to_mesh(m).is_watertight and m.volume() > 0, part=name, pieces=len(m.decompose()), mm3=m.volume())
        cm3 = m.volume() / 1000
        out[name] = round(cm3, 1 if cm3 >= 1 else 3)
    return out


def torn(cs, r):
    """In how many places a slice comes apart once its edges came in by r: into more pieces, or a hole of it opens. So thin is a wall there, if only at one point, between two corners."""
    out = 0
    for piece in cs.decompose():
        core = piece.offset(-r, JoinType.Round, quality=64)
        if parts := core.decompose():
            out += len(parts) - 1 + max(0, len(piece.to_polygons()) - 1 - (len(core.to_polygons()) - len(parts)))
    return out


def thick(parts):
    """No wall of a part is thinner than M.SKIN, and no gap in one narrower than GAP_OPEN: in slices about every millimetre,
    as it prints. A slope that runs out is thin in one slice, but not in the next at the same place: that is no wall. The first
    layers spread, so what stands on the bed may begin narrower. A wall that is thin only at a point leaves nothing to see so: torn() finds it, in
    three slices half a millimetre apart."""
    out = {}
    for name, m in parts.items():
        m = M.printed(name, m)
        top = m.bounding_box()[5]
        zs = np.linspace(0.5, top - 0.5, max(2, round(top)))                 # not in the bevels on top
        cuts = [m.slice(z) for z in zs]

        def lost(there, back, how):
            """What of a slice, or of the gaps in it, is gone once its edges were moved there and back."""
            found = [how(cs.offset(there, JoinType.Miter).offset(back, JoinType.Miter), cs) for cs in cuts]
            return [(round(float(z), 1), *(round(v, 1) for v in c.bounds())) for z, p, q in zip(zs, found, found[1:])
                    for c in (p ^ q).decompose() if c.area() > 0.1]
        r, q = M.SKIN / 2 - 0.005, GAP_OPEN / 2 - 0.005
        thin, tight = lost(-r, r + 0.02, lambda moved, cs: cs - moved), lost(q, -q - 0.02, lambda moved, cs: moved - cs)
        fine = np.linspace(0.5, top - 0.5, max(2, round(2 * top)))
        points = [torn(m.slice(z), M.SKIN / 2 - 0.003) for z in fine]
        at = [round(float(z), 1) for z, a, b, c in zip(fine, points, points[1:], points[2:]) if a and b and c]
        need(not at, part=name, thin_at_a_point_at_z=at)
        need(not thin and not tight, part=name, thin_at_z_x_y=thin[:3], thin=len(thin), tight_at_z_x_y=tight[:3], tight=len(tight))
        out[name] = len(cuts)
    return {"walls_from_mm": M.SKIN, "gaps_from_mm": GAP_OPEN, "slices": out}


# ---------------------------------------------------------------- strength
def pixel_stiffness(e):
    """A square pixel of plastic, 1 mm thick: its stiffness (its corners' two ways, counter-clockwise from the lower left), and what stress a strain is."""
    nu = 0.35
    d = e / (1 - nu ** 2) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
    k = sum(strain(a, b).T @ d @ strain(a, b) / 4 for a in (-3 ** -0.5, 3 ** -0.5) for b in (-3 ** -0.5, 3 ** -0.5))
    return k, d


def strain(a, b):
    """At (a, b) in a pixel one wide, from -1 to 1 each way: its corners' ways to its strain."""
    dx, dz = np.array([-(1 - b), 1 - b, 1 + b, -(1 + b)]) / 2, np.array([-(1 - a), -(1 + a), 1 + a, 1 - a]) / 2
    out = np.zeros((3, 8))
    out[0, ::2], out[1, 1::2], out[2, ::2], out[2, 1::2] = dx, dz, dz, dx
    return out


def squeezed(cs, e, half, h=0.2):
    """A flat spring, 1 mm thick, as pixels h wide, squeezed along its first axis between a flat face and a pusher half so high about its middle; both only push.
    Per millimetre: (N, the strain in %, the most of it, by the stress it makes), then how far it goes until two of its beams meet, and where its corners go then."""
    x0, z0, x1, z1 = cs.bounds()
    nx, nz = int((x1 - x0) / h + 1e-6), int((z1 - z0) / h + 1e-6)
    zs = z0 + np.arange(nz + 1) * h
    full = inside(cs, np.stack(np.meshgrid(x0 + (np.arange(nx) + 0.5) * h, zs[:-1] + h / 2, indexing="ij"), 2).reshape(-1, 2)).reshape(nx, nz)
    (stiff, elastic), n = pixel_stiffness(1.0), 2 * (nz + 1)         # unknowns in a column of corners: along, up
    own, link, hard = np.zeros((nx + 1, n, n)), np.zeros((nx, n, n)), 1e4
    left, right = [0, 1, 6, 7], [2, 3, 4, 5]
    for i in range(nx):
        j = np.flatnonzero(full[i])
        to = np.stack([2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 3], 1)
        for p in range(4):
            for q in range(4):
                np.add.at(own[i], (to[:, p], to[:, q]), stiff[left[p], left[q]])
                np.add.at(own[i + 1], (to[:, p], to[:, q]), stiff[right[p], right[q]])
                np.add.at(link[i], (to[:, p], to[:, q]), stiff[left[p], right[q]])
    ends = [np.flatnonzero(np.diag(own[i])[::2] > 1e-9) for i in (0, nx)]
    may = [set(ends[0].tolist()), {k for k in ends[1].tolist() if abs(zs[k]) <= half + 1e-6}]
    for i in range(nx + 1):
        empty = np.flatnonzero(np.abs(np.diag(own[i])) < 1e-9)
        own[i][empty, empty] = 1.0
    for i, face in zip((0, nx), may):                                # an end's middle doesn't slide up or down
        k = min(face, key=lambda k: abs(zs[k]))
        own[i][2 * k + 1, 2 * k + 1] += hard
    meet = may
    for _ in range(30):                                              # which corners of the two ends are pressed: until that stays as it is
        a, r, back = own.copy(), np.zeros((nx + 1, n)), []
        for i, to in ((0, 0.0), (nx, -1.0)):
            for k in meet[i > 0]:
                a[i][2 * k, 2 * k] += hard
                r[i][2 * k] += hard * to
        for i in range(nx):                                          # column by column, and back
            w = np.linalg.solve(a[i], np.c_[link[i], r[i]])
            back.append(w)
            a[i + 1] -= link[i].T @ w[:, :-1]
            r[i + 1] -= link[i].T @ w[:, -1]
        u = [np.linalg.solve(a[nx], r[nx])]
        for w in reversed(back):
            u.append(w[:, -1] - w[:, :-1] @ u[-1])
        u = np.array(u[::-1])
        into = {k: -u[0][2 * k] for k in may[0]}, {k: 1 + u[nx][2 * k] for k in may[1]}               # so far each corner is in the face: a ten-thousandth is rounding
        now = [{k for k, far in one.items() if far > (0 if k in had else 1e-4)} for one, had in zip(into, meet)]
        if now == meet:
            break
        meet = now
    else:
        need(False, spring="which corners of its ends are pressed doesn't settle")
    force = sum(hard * (1 + u[nx][2 * k]) for k in meet[1])
    i, j = np.nonzero(full)
    s = np.stack([u[i + p, 2 * (j + q) + way] for p, q in ((0, 0), (1, 0), (1, 1), (0, 1)) for way in (0, 1)], 1) / h @ strain(0, 0).T @ elastic.T
    middle, off = (s[:, 0] + s[:, 1]) / 2, np.hypot((s[:, 0] - s[:, 1]) / 2, s[:, 2])
    most, k = np.full(full.shape, np.nan), round(PATCH / h)
    most[i, j] = np.maximum(abs(middle + off), abs(middle - off))
    most = float(np.nanmax(np.lib.stride_tricks.sliding_window_view(most, (k, k)).mean((2, 3))))
    along, shut = (u[:, :-2:2] + u[:, 2::2]) / 2, math.inf
    for row in range(nz):
        has = np.flatnonzero(full[:, row])
        for k in np.flatnonzero(np.diff(has) > 1):
            a, b = has[k] + 1, has[k + 1]
            shut = min(shut, (b - a) * h / max(along[a, row] - along[b, row], 1e-9))
    return force * e, 100 * most, shut, u.reshape(nx + 1, nz + 1, 2)


def section(cs, profile, wall, face):
    """A printed section's area and bending stiffness about its first axis, as their solid equivalent (mm2, mm4), and how far its
    outermost edge is: solid as far in as wall says along the first axis and face along the second (mm: the profile's walls or its solid
    layers, as the part stood when it was printed), the infill inside with its density squared (gyroid, assumed)."""
    infill = profile.infill / 100
    core = cs.scale((1, wall / face)).offset(-wall, JoinType.Miter).scale((1, face / wall))
    a = s = i = 0.0
    for part, f in ((cs, 1.0), (core, infill ** 2 - 1)):
        for p in part.to_polygons():
            (x, y), (u, v) = np.asarray(p).T, np.roll(np.asarray(p), -1, axis=0).T
            k = x * v - u * y
            a, s, i = a + f * k.sum() / 2, s + f * ((y + v) * k).sum() / 6, i + f * ((y * y + y * v + v * v) * k).sum() / 12
    b, middle = cs.bounds(), s / a
    return a, i - a * middle ** 2, max(b[3] - middle, middle - b[1]), middle


def bears(name, mpa, limit, over=OVER):
    """So hard is a part pressed, pulled or bent, and so many times over the plastic stands it: at least that often it has to."""
    mpa = float(mpa)
    out = {"mpa": round(mpa, 1), "times_over": round(limit / mpa, 1)}
    need(mpa * over <= limit, part=name, **out)
    return out


# ---------------------------------------------------------------- printing
def longest_bridge(cs, below):
    """A flat ceiling's longest free way across, along x or y, whichever is better: endless if one end rests on nothing."""
    def way(cs, below):
        x0, y0, x1, y1 = cs.bounds()
        longest = 0.0
        for y in np.arange(y0 + 0.05, y1 - 0.02, 0.5):               # a line on the very end would rest on nothing
            for piece in (cs ^ rect(x0 - 1, y, x1 + 1, y + 0.01)).decompose():
                a, _, b, _ = piece.bounds()
                ends = [(below ^ rect(x - 0.15, y, x + 0.15, y + 0.01)).area() > 0 for x in (a, b)]
                longest = max(longest, b - a if all(ends) else math.inf)
        return longest
    return min(way(cs, below), way(cs.rotate(90), below.rotate(90)))


def sloping_bridge(m, cs, z0, z1):
    """The same of a ceiling that isn't level: in every layer from z0 to z1 what is new of it has to be a bridge by itself."""
    longest, near = 0.0, cs.offset(0.05, JoinType.Miter)
    for low in np.arange(z0 - 0.05, z1, LAYER):
        below = m.slice(low)
        new = [c for c in ((m.slice(low + LAYER) - below) ^ near).decompose() if c.area() > 0.05]
        longest = max([longest] + [longest_bridge(c, below) for c in new])
    return longest


def overhangs(m):
    """What prints over air: every patch of faces that lean out more than 45 degrees (half a degree for rounding) and are wider
    than 0.6 mm; and every piece of a layer that has nothing of the layer below under it, however its edge leans. Gives (how
    high, how long a bridge), endless if it is no bridge."""
    mesh = to_mesh(m)
    down = (mesh.face_normals[:, 2] < -math.sin(math.radians(45.5))) & (mesh.triangles_center[:, 2] > 0.05)
    joined = mesh.face_adjacency[down[mesh.face_adjacency].all(axis=1)]
    patch = np.arange(len(down))
    while True:                                                  # each face takes the lowest number among its neighbours'
        was = patch.copy()
        for a, b in (joined.T, joined.T[::-1]):
            np.minimum.at(patch, a, patch[b])
        if (was == patch).all():
            break
    out = []
    for k in np.unique(patch[down]):
        tris = mesh.triangles[down & (patch == k)]
        cs = CrossSection([t[::-1, :2] for t in tris])              # they face down: turned round they are counter-clockwise
        if cs.offset(-0.3, JoinType.Round).is_empty():
            continue
        z0, z1 = tris[:, :, 2].min(), tris[:, :, 2].max()
        out.append((round(float(z0), 2), round(longest_bridge(cs, m.slice(z0 - 0.05)) if z1 - z0 < 0.01 else sloping_bridge(m, cs, z0, z1), 2)))
    below = m.slice(LAYER / 2)
    for k in range(1, math.ceil(m.bounding_box()[5] / LAYER - 0.5)):      # each layer's middle
        layer = m.slice((k + 0.5) * LAYER)
        out += [(round(k * LAYER, 2), math.inf) for piece in layer.decompose() if (piece ^ below).area() < 1e-6]
        below = layer
    return out


def printable(parts):
    """Each part as it prints: on the bed, small enough with its brim, and nothing over air but short bridges."""
    out = {}
    for name, m in parts.items():
        m = M.printed(name, m)
        (x, y, z), b, hang = size(m), 2 * M.prints_as(name).brim, overhangs(m)
        out[name] = {"size_mm": [x, y, z], "bridges_mm": sorted({w for _, w in hang})}
        need(abs(m.bounding_box()[2]) < 1e-6 and max(x + b, y + b, z) <= BED and all(w <= BRIDGE for _, w in hang),
             part=name, size_mm=[x, y, z], brim_mm=b / 2, over_air=hang)
    return out

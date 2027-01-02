"""What the checks of the slider's parts share: how good is good enough, how a check is run, what printed plastic stands, and
how a part prints. The checks: every other checks_*.py; checks.py runs them and says which has what.
"""
import functools
import math

import numpy as np
from manifold3d import CrossSection

import drawer as D
import module as M
import nose as N                                                  # after module, which says where these are
from geometry import JoinType, OpType, Manifold, block, inside, rect, size, to_mesh

TOUCH = 0.001       # mm3: less is rounding, where two parts share a face
RUB = 0.02          # mm3: the most a part may touch on its way in
FAT = 0.1           # mm: how far off a printer's outlines may be, either way
BED, BRIDGE = 180.0, 12.0   # mm: the printer, the longest bridge
GAP_OPEN = 0.4      # mm: a gap in a part that has to stay open is this wide at least: a printer FAT off leaves half of it
LAYER = 0.2         # mm: from one slice to the next, in what is looked at layer by layer
OVER = 3.0          # so many times over a part has to stand what it is put to
LETS = [OVER]       # ... from which bears() lets it pass. custom.py, which looks for the sizes that can be made, puts less here ...
SUMS = []           # ... and reads here how each such sum came out: (its name, so many times over)
BEARING = 40.0      # MPa: what printed PLA or PETG stands pressed (an assumption, below PLA's usual 50 in tension)
ALONG, ACROSS = 50.0, 25.0   # MPa: what printed PLA or PETG stands along its layers, and across them (half: an assumption)
E_PLA, E_PETG = 3500.0, 2000.0           # MPa: their stiffness (typical values, assumed)
MU = 0.3            # their friction on each other (assumed)
SLICER = 1.1        # what printed_g() gives may be so many times more in truth, for all of a drawer (PrusaSlicer's figures for v13's parts: 0.87 to 1.2 for each)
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


def printed_g(name, m, step=0.6):
    """g: what a part weighs as it prints, by its file's name: its walls, its solid layers and the infill inside. PrusaSlicer's own come to 0.87 to 1.2 times that for a part, and to SLICER times at most for all of a drawer."""
    how, m = M.prints_as(name), M.printed(name, m)
    (over, under), top = how.profile.faces, m.bounding_box()[5]
    n = max(1, round(top / step))
    step, cuts = top / n, [m.slice((k + 0.5) * top / n) for k in range(n)]
    (up, down), mm3 = (max(1, math.ceil(v / step - 0.01)) for v in (over, under)), 0.0
    for k, cs in enumerate(cuts):
        core = cs.offset(-how.profile.wall, JoinType.Miter)
        if k < down or k + up >= n:
            core = CrossSection()
        for near in cuts[k - down if k > down else 0:k] + cuts[k + 1:k + up + 1]:
            core ^= near
        mm3 += (cs.area() - core.area() * (1 - how.profile.infill / 100)) * step
    return mm3 / 1000 * how.rho


def torn(cs, r):
    """In how many places a slice comes apart once its edges came in by r: into more pieces, or a hole of it opens. So thin is a wall there, if only at one point, between two corners. A piece under 0.0001 mm² is none: the offset leaves such needles."""
    out = 0
    for piece in cs.decompose():
        core = piece.offset(-r, JoinType.Round, quality=64)
        if parts := core.decompose():
            out += max(0, sum(p.area() > 1e-4 for p in parts) - 1) + max(0, len(piece.to_polygons()) - 1 - (len(core.to_polygons()) - len(parts)))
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


# ---------------------------------------------------------------- rounds, nose down
@functools.cache
def seat_of(cal, foam):
    """One of a tray's seats and the floor under it, its middle at x, y = 0."""
    x, y = cal.holes[len(cal.holes) // 2]
    return (D.tray(cal, foam) ^ block(x - 8, y - 8, x + 8, y + 8, -1, 100)).translate((-x, -y, 0))


@functools.cache
def stands_at(cal, nose):
    """How high over 0 a round's nose stands in its seat."""
    return N.lands(seat_of(cal, False), N.round_shape(M.entry_of(cal), nose), high=12.0)


@functools.cache
def rounds(cal):
    """Stand-ins of the rounds that stand highest: the longest, and where noses are round as blunt as half a ball."""
    nose = "blunt" if "blunt" in N.noses(M.entry_of(cal)) else "usual"
    return N.stand_ins(M.entry_of(cal), cal.holes, stands_at(cal, nose) + 0.002, nose)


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


class Chained:
    """What bends, as layers of corners, each joined only to the next: own[i] is a layer's stiffness, link[i] what joins it to the one after."""

    def chain(self, own, link):
        for one in own:
            empty = np.flatnonzero(np.abs(np.diag(one)) < 1e-9)
            one[empty, empty] = 1.0
        self.link, self.back = link, [np.linalg.inv(own[0])]
        for i in range(len(link)):
            self.back.append(np.linalg.inv(own[i + 1] - link[i].T @ self.back[i] @ link[i]))

    def moved(self, loads):
        """Where every corner goes under each of the loads: (layers, ways in a layer, loads)."""
        r, u = loads.copy(), np.empty_like(loads)
        for i in range(len(self.link)):
            r[i + 1] -= self.link[i].T @ (self.back[i] @ r[i])
        u[-1] = self.back[-1] @ r[-1]
        for i in reversed(range(len(self.link))):
            u[i] = self.back[i] @ (r[i] - self.link[i] @ u[i + 1])
        return u


def settle(opens, apart, on):
    """How hard things push that only push where they meet: so far apart they are, and so much each push opens each of them. on: what may meet first."""
    on = set(on)
    for go in range(400):                                             # until what presses stays as it is
        i, push = np.array(sorted(on), int), np.zeros(len(apart))
        push[i] = np.linalg.solve(opens[np.ix_(i, i)] + 1e-9 * np.eye(len(i)), -apart[i])
        left = apart + opens @ push
        loose, new = [k for k in i if push[k] < -1e-12], [k for k in np.flatnonzero(left < -1e-6) if k not in on]
        if not loose and not new:
            return push, on
        if go < 20:
            on = on - set(loose) | set(new)
        else:                                                         # one by one
            on = on - {min(loose, key=push.__getitem__)} if loose else on | {min(new, key=left.__getitem__)}
    need(False, pushes="which of them press doesn't settle")


class Flat(Chained):
    """A flat part, 1 mm thick, bent in its own plane: as square pixels h wide of a plastic whose stiffness is 1, those on its edge as soft as they are empty. Its bends are taken as small. It hangs on
    springs as soft as a hair, at its two ends, so high, so whatever pushes on it has to be pushed back elsewhere on it. much: how much of its thickness is plastic at each of these points, where that isn't all."""

    def __init__(self, cs, h, much=None, hangs=0.0):
        x0, z0, x1, z1 = cs.bounds()
        self.cs, self.h, self.at, fine = cs, h, np.array([x0, z0]), 5
        nx, nz = (math.ceil((b - a) / h - 1e-6) for a, b in ((x0, x1), (z0, z1)))
        xs, zs = (a + (np.arange(n * fine) + 0.5) * h / fine for a, n in ((x0, nx), (z0, nz)))
        full = inside(cs, np.stack(np.meshgrid(xs, zs, indexing="ij"), 2).reshape(-1, 2)).reshape(nx, fine, nz, fine).mean((1, 3))
        self.full = np.where(full < 0.15, 0.0, full)
        if much is not None:
            self.full *= much(np.stack(np.meshgrid(x0 + (np.arange(nx) + 0.5) * h, z0 + (np.arange(nz) + 0.5) * h, indexing="ij"), 2).reshape(-1, 2)).reshape(nx, nz)
        (stiff, self.elastic), n = pixel_stiffness(1.0), 2 * (nz + 1)                          # unknowns in a column of corners: along, up
        own, link, left, right = np.zeros((nx + 1, n, n)), np.zeros((nx, n, n)), [0, 1, 6, 7], [2, 3, 4, 5]
        for i in range(nx):
            j = np.flatnonzero(self.full[i])
            to, much = np.stack([2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 3], 1), self.full[i][j]
            for p in range(4):
                for q in range(4):
                    np.add.at(own[i], (to[:, p], to[:, q]), stiff[left[p], left[q]] * much)
                    np.add.at(own[i + 1], (to[:, p], to[:, q]), stiff[right[p], right[q]] * much)
                    np.add.at(link[i], (to[:, p], to[:, q]), stiff[left[p], right[q]] * much)
        middle = 2 * self.row(hangs)
        for i, way in ((0, middle), (0, middle + 1), (nx, middle + 1)):
            own[i][way, way] += 1e-3
        self.chain(own, link)

    def row(self, z):
        return round((z - self.at[1]) / self.h)

    def pulls(self, u):
        """The hardest pull or push there is in each pixel of plastic, MPa under loads in N for each mm of thickness: a mean over PATCH, and where that has no room, or where there is only infill, none."""
        nx, nz = self.full.shape
        v = u.reshape(nx + 1, nz + 1, 2)
        s = np.concatenate([v[:-1, :-1], v[1:, :-1], v[1:, 1:], v[:-1, 1:]], 2) / self.h @ strain(0, 0).T @ self.elastic.T
        most = np.abs(s[..., 0] + s[..., 1]) / 2 + np.hypot((s[..., 0] - s[..., 1]) / 2, s[..., 2])
        k = max(1, round(PATCH / self.h))
        out = np.full((nx, nz), np.nan)
        out[k // 2:nx - k + 1 + k // 2, k // 2:nz - k + 1 + k // 2] = np.lib.stride_tricks.sliding_window_view(np.where(self.full > 0.05, most, np.nan), (k, k)).mean((2, 3))
        return out

    def edge(self, u):
        """What the plastic is stretched along its edge, in %, every quarter of a millimetre of it: (where, how much). The pixels at the edge are stairs, so it is taken from a curve through what is
        1.5 to 4 pixels further in, or up to 2 more where a corner is in the way."""
        nx, nz = self.full.shape
        v, out = u.reshape(nx + 1, nz + 1, 2), []
        stress = np.concatenate([v[:-1, :-1], v[1:, :-1], v[1:, 1:], v[:-1, 1:]], 2) / self.h @ strain(0, 0).T @ self.elastic.T
        for a, b in ((a, b) for p in map(np.asarray, self.cs.to_polygons()) for a, b in zip(p, np.roll(p, -1, 0))):
            n = max(1, round(math.dist(a, b) / 0.25))
            out += [(*(a + (b - a) * q), *(b - a) / (math.dist(a, b) or 1)) for q in (np.arange(n) + 0.5) / n]
        at, along = np.hsplit(np.array(out), 2)
        inward, much = np.c_[-along[:, 1], along[:, 0]], np.full(len(at), np.nan)
        for more in (0, 0.5, 1, 1.5, 2):
            deep = np.array([1.5, 2.25, 3, 4]) + more
            spot = (at[:, None] + inward[:, None] * deep[None, :, None] * self.h - self.at) / self.h - 0.5
            low = np.floor(spot).astype(int)
            whole, s = np.ones(spot.shape[:2], bool), 0.0
            for one in ((0, 0), (0, 1), (1, 0), (1, 1)):             # between the four pixels round it
                share = np.where(one, spot - low, 1 - spot + low).prod(2)
                i, j = np.clip(low[..., 0] + one[0], 0, nx - 1), np.clip(low[..., 1] + one[1], 0, nz - 1)
                whole &= (self.full[i, j] > 0.999) | (share < 1e-6)
                s = s + stress[i, j] * share[..., None]
            x, z = along[:, None, 0], along[:, None, 1]
            pulls = s[..., 0] * x ** 2 + s[..., 1] * z ** 2 + 2 * s[..., 2] * x * z
            new = whole.all(1) & np.isnan(much)
            much[new] = (pulls @ np.linalg.pinv(np.stack([np.ones(4), deep, deep ** 2], 1))[0])[new]
        need(np.isnan(much).mean() < 0.1, spring="too thin for its pixels", missed=float(np.isnan(much).mean()))
        return at[~np.isnan(much)], 100 * np.abs(much[~np.isnan(much)])


def squeezed(flat, half, energy, force, far=0.25):
    """A flat spring squeezed along its first axis, between a flat face and a pusher that is half so high to either side of its middle, `far` at a time: both only push, and so do its beams on each other where they meet. Until it
    has taken up so much, and pushes so hard, of a plastic whose stiffness is 1: [(how far, how hard, what it has taken up, where its corners are then, beams met)]."""
    full, h, n = flat.full > 0, flat.h, 2 * (flat.full.shape[1] + 1)
    back = np.flatnonzero(full[:, flat.row(0.0)])[-1]                # where the pusher meets it, maybe between two arms
    corners = [np.flatnonzero(np.r_[full[i], False] | np.r_[False, full[i]]) for i in (0, back)]
    pairs = [(((0, 2 * k, 1.0),), 0.0, 0.0) for k in corners[0]]     # what meets what: (which corners, and which way that opens it), how far apart, and the pusher's
    pairs += [(((back + 1, 2 * k, -1.0),), 0.0, 1.0) for k in corners[1] if abs(flat.at[1] + k * h) <= half + 1e-6]
    ends = len(pairs)
    for k in range(1, n // 2 - 1, 2):
        much = np.maximum(flat.full[:, k - 1], flat.full[:, k])
        there = np.flatnonzero(much)
        pairs += [(((a + 1, 2 * k, -1.0), (b, 2 * k, 1.0)), (b - a + 1 - much[a] - much[b]) * h, 0.0) for a, b in zip(there, there[1:]) if b > a + 1]
    loads = np.zeros((len(full) + 1, n, len(pairs)))
    for k, (corner, *_) in enumerate(pairs):
        for i, j, way in corner:
            loads[i, j, k] += way
    u = flat.moved(loads)
    opens = np.array([sum(way * u[i, j] for i, j, way in corner) for corner, *_ in pairs])
    apart, pusher = np.array([p[1] for p in pairs]), np.array([p[2] for p in pairs])
    out, meet = [(0.0, 0.0, 0.0, 0 * u[..., 0], 0)], set(range(ends))
    while out[-1][2] < energy or out[-1][1] < force:
        way = out[-1][0] + far
        push, meet = settle(opens, apart - pusher * way, meet)
        hard = float(push @ pusher)
        out.append((way, hard, out[-1][2] + (hard + out[-1][1]) / 2 * far, u @ push, sum(k >= ends for k in meet)))
        need(way < 20, spring="takes too little")
    return out


CORNERS = np.array([[a, b, c] for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)])           # a brick's: along x, y, z


@functools.cache
def brick(size, lean, e):
    """A brick of plastic, leaning so much in x for each mm of y: its stiffness (its corners' three ways, in CORNERS' order), what a pull along y of 1 MPa adds to that, and what moving its corners makes of the stress
    in the middle of its two sides in x. It can also bend in itself, or a thin wall of few bricks would be far too stiff."""
    nu, (dx, dy, dz) = 0.35, size
    d = np.zeros((6, 6))
    d[:3, :3], d[range(3), range(3)], d[range(3, 6), range(3, 6)] = nu, 1 - nu, 0.5 - nu
    d *= e / ((1 + nu) * (1 - 2 * nu))
    way = np.array([[2 / dx, 0, 0], [-2 * lean / dx, 2 / dy, 0], [0, 0, 2 / dz]])

    def strains(p):
        grow = np.stack([CORNERS[:, i] * np.prod([1 + CORNERS[:, j] * p[j] for j in range(3) if j != i], 0) / 8 for i in range(3)], 1)
        out = np.zeros((6, 33))
        for a, (x, y, z) in enumerate(np.r_[grow, np.diag(-2.0 * np.asarray(p))] @ way.T):     # the last three: its own bends
            out[[0, 3, 5], 3 * a], out[[1, 3, 4], 3 * a + 1], out[[2, 4, 5], 3 * a + 2] = (x, y, z), (y, x, z), (z, y, x)
        return out
    k, pull = np.zeros((33, 33)), np.zeros((24, 24))
    for p in CORNERS * 3 ** -0.5:
        b, n = strains(p), CORNERS[:, 1] * (1 + CORNERS[:, 0] * p[0]) * (1 + CORNERS[:, 2] * p[2]) / 4 / dy
        k, pull = k + b.T @ d @ b * np.prod(size) / 8, pull + np.kron(np.outer(n, n), np.diag([1, 0, 1])) * np.prod(size) / 8
    own = np.r_[np.eye(24), -np.linalg.solve(k[24:, 24:], k[24:, :24])]
    return own.T @ k @ own, pull, [d @ strains((side, 0, 0)) @ own for side in (-1, 1)]


class Bricks(Chained):
    """A part held at its far end in y, as bricks between the planes xs, ys and zs, each as stiff as it is full; those in x lean along with it: lean(y) is how far. squeeze: N that press it along y, behind `behind`, so that it bends more."""

    def __init__(self, solid, xs, ys, zs, lean, e, squeeze, behind):
        self.xs, self.ys, self.zs, self.bricks = xs, ys, zs, []
        ways, cell = 3 * len(xs) * len(zs), np.outer(np.diff(xs), np.diff(zs))
        own, link, self.f, off = np.zeros((len(ys), ways, ways)), np.zeros((len(ys) - 1, ways, ways)), np.array([3 * n + w for n in (0, 1, 4, 5) for w in range(3)]), [lean(y) for y in ys]
        for j, (y0, y1) in enumerate(zip(ys, ys[1:])):
            cs, by, slope = across(solid, (y0 + y1) / 2), (off[j] + off[j + 1]) / 2, round(float((off[j + 1] - off[j]) / (y1 - y0)), 6)
            columns = [cs ^ rect(a + by, -1, b + by, 99) for a, b in zip(xs, xs[1:])]
            full = np.array([[(column ^ rect(-99, a, 99, b)).area() for a, b in zip(zs, zs[1:])] for column in columns]) / cell
            full = np.where(full < 0.05, 0, np.minimum(full, 1))
            for a, c in zip(*np.nonzero(full)):
                size = tuple(round(float(v), 6) for v in (xs[a + 1] - xs[a], y1 - y0, zs[c + 1] - zs[c]))
                k, pull, _ = brick(size, slope, e)
                k = full[a, c] * (k - (squeeze / (full * cell).sum() * pull if y0 >= behind - 1e-6 else 0))
                at = np.array([self.way(a + p, c + q, w) for p in (0, 1) for q in (0, 1) for w in range(3)])
                own[j][np.ix_(at, at)] += k[np.ix_(self.f, self.f)]
                own[j + 1][np.ix_(at, at)] += k[np.ix_(self.f + 6, self.f + 6)]
                link[j][np.ix_(at, at)] += k[np.ix_(self.f, self.f + 6)]
                if full[a, c] > 0.6:
                    self.bricks.append((j, a, c, at, size, slope, e))
        self.there = np.abs(own.diagonal(axis1=1, axis2=2)) > 1e-9
        own[-1] += np.eye(ways) * 1e9
        self.chain(own, link)

    def way(self, a, c, w):
        """Of the corner at xs[a] and zs[c] in its layer, the way w: 0 to 2 for x to z."""
        return 3 * (a * len(self.zs) + c) + w

    def stress(self, u):
        """The largest there is on either side in x of each brick, in its middle, so a mean over about PATCH: [(y, x, z, MPa)]."""
        out = []
        for j, a, c, at, size, slope, e in self.bricks:
            v = np.empty(24)
            v[self.f], v[self.f + 6] = u[j][at], u[j + 1][at]
            for side, makes in enumerate(brick(size, slope, e)[2]):
                x, y, z, xy, yz, zx = makes @ v
                out.append(((self.ys[j] + self.ys[j + 1]) / 2, self.xs[a + side], (self.zs[c] + self.zs[c + 1]) / 2, np.abs(np.linalg.eigvalsh([[x, xy, zx], [xy, y, yz], [zx, yz, z]])).max()))
        return np.array(out)


def planes(marks, much=1.0):
    """Places from the first mark to the last: [(a mark, steps no longer than this up to the next), ...], all steps so much longer."""
    out = [np.linspace(a, b, max(1, math.ceil((b - a) / (step * much) - 1e-6)), endpoint=False) for (a, step), (b, _) in zip(marks, marks[1:])]
    return np.round(np.concatenate([*out, [marks[-1][0]]]), 4)


class Printed:
    """A printed part of any shape, by its file's name, as bricks between planes across x, y and z: walls and solid layers whole, the infill as stiff as its density squared, a brick that the part fills only in part
    softer by that. Only corners that have plastic are kept, or it would take many times the room."""

    def __init__(self, name, m, grid, e):
        how, up, self.grid = M.prints_as(name).profile, M.prints_up(name), grid
        self.up = up
        a, b = ((1, 2), (2, 0), (0, 1))[up]
        turned = m.transform([[float(i == k) for i in range(3)] + [0.0] for k in (a, b, up)])
        faces, (low, high) = how.faces if up == 2 else how.faces[::-1], turned.bounding_box()[2::3]            # a handle's bed is where its x is largest
        near = np.r_[np.arange(LAYER, faces[0] + 0.01, LAYER), -np.arange(LAYER, faces[1] + 0.01, LAYER)]
        n, thirds = [len(g) - 1 for g in grid], [g[:-1, None] + np.diff(g)[:, None] * np.array([1, 3, 5]) / 6 for g in grid]
        spots = np.stack(np.meshgrid(thirds[a].ravel(), thirds[b].ravel(), indexing="ij"), 2).reshape(-1, 2)

        @functools.cache
        def cut(h):
            return turned.slice(h) if low < h < high else CrossSection()

        def share(cs):
            return inside(cs, spots).reshape(n[a], 3, n[b], 3) if not cs.is_empty() else np.zeros((n[a], 3, n[b], 3), bool)
        full, fill = np.zeros((2, n[up], n[a], n[b]))
        for k, h in ((k, h) for k, hs in enumerate(thirds[up]) for h in hs):
            cs = cut(round(float(h), 2))
            core = cs.offset(-how.wall, JoinType.Miter)
            for d in near:
                core ^= cut(round(float(h + d), 2))
            there = share(cs)
            full[k] += there.mean((1, 3)) / 3
            fill[k] += (share(core) & there).mean((1, 3)) / 3
        back, infill = np.argsort((up, a, b)), how.infill / 100
        full, fill = full.transpose(back), fill.transpose(back)
        self.at = np.argwhere(full > 0.05)
        i = tuple(self.at.T)
        self.full, self.stiff, self.takes = full[i], full[i] - fill[i] * (1 - infill ** 2), 1 - fill[i] / full[i] * (1 - infill)
        size = np.stack([np.round(np.diff(g)[k], 4) for g, k in zip(grid, i)], 1)
        kinds, self.kind = np.unique(size, axis=0, return_inverse=True)
        self.kind, self.kinds, corner = self.kind.ravel(), [brick(tuple(map(float, k)), 0.0, e) for k in kinds], self.at[:, None] + (CORNERS + 1) // 2
        self.front = np.repeat(CORNERS[:, 1] < 0, 3)
        self.ways = ((corner[..., 0] * (n[2] + 1) + corner[..., 2])[..., None] * 3 + np.arange(3)).reshape(-1, 24)      # a brick's corners' three ways, in their layers
        there = np.zeros((n[1] + 1, 3 * (n[0] + 1) * (n[2] + 1)), bool)
        for layer, side in ((0, self.front), (1, ~self.front)):
            there[self.at[:, 1, None] + layer, self.ways[:, side]] = True
        self.there, self.held = there, []
        self.rows = [np.flatnonzero(self.at[:, 1] == j) for j in range(n[1])]

    def way(self, x, y, z, w):
        """(Its layer, its place in that) of the corner at these planes' numbers, its way w: 0 to 2 for x to z."""
        return y, (x * len(self.grid[2]) + z) * 3 + w

    def near(self, axis, v):
        return int(np.abs(self.grid[axis] - v).argmin())

    def joins(self, j, one, other):
        """What the bricks between the layers j and j + 1 are stiff between their corners of the one side and the other."""
        rows, wide = self.rows[j], self.there.shape[1]
        k = np.zeros((wide, wide))
        for kind in np.unique(self.kind[rows]):
            of = rows[self.kind[rows] == kind]
            np.add.at(k, (self.ways[of][:, one][:, :, None], self.ways[of][:, other][:, None]), self.kinds[kind][0][np.ix_(one, other)] * self.stiff[of, None, None])
        return k

    def moved(self, loads):
        """Where every corner goes under each of the loads: (layers, ways in a layer, loads). held: [(a corner's layer and way, N for each mm)]."""
        front, back, n = self.front, ~self.front, len(self.there)
        inverse, links, r, u = [], [], loads.copy(), np.zeros_like(loads)
        there, column = [np.flatnonzero(t) for t in self.there], 3 * len(self.grid[2])

        def beside(j):
            """A column of corners in the layer j + 1, and what of the layer j is joined to it: the columns before it."""
            return [(slice(*np.searchsorted(there[j], ((i - 1) * column, (i + 2) * column))), slice(*np.searchsorted(there[j + 1], (i * column, (i + 1) * column)))) for i in range(len(self.grid[0]))]
        for j in range(n):
            own = np.zeros((self.there.shape[1],) * 2)
            if j < n - 1:
                own += self.joins(j, front, front)
            if j:
                own += self.joins(j - 1, back, back)
            for (layer, way), much in self.held:
                own[way, way] += much * (layer == j)
            own = own[np.ix_(there[j], there[j])]
            if j:
                pulls = np.empty(links[-1].shape)
                for near, new in beside(j - 1):
                    pulls[:, new] = inverse[-1][:, near] @ links[-1][near, new]
                for near, new in beside(j - 1):
                    own[new] -= links[-1][near, new].T @ pulls[near]
                r[j, there[j]] -= links[-1].T @ (inverse[-1] @ r[j - 1, there[j - 1]])
            inverse.append(np.linalg.inv(own))
            if j < n - 1:
                links.append(self.joins(j, front, back)[np.ix_(there[j], there[j + 1])])
        for j in reversed(range(n)):
            u[j, there[j]] = inverse[j] @ (r[j, there[j]] - (links[j] @ u[j + 1, there[j + 1]] if j < n - 1 else 0))
        return u

    def hardest(self, u, box, low, high):
        """The most that the plastic is pulled or pressed, and pulled across its printed layers, as the mean over a box so wide along x, y and z, between two corners: ((MPa, its middle), the same)."""
        v, pull = np.empty((len(self.at), 24)), np.empty((len(self.at), 3, 3))
        v[:, self.front], v[:, ~self.front] = u[self.at[:, 1, None], self.ways[:, self.front]], u[self.at[:, 1, None] + 1, self.ways[:, ~self.front]]
        for k, (_, _, makes) in enumerate(self.kinds):
            of = self.kind == k
            x, y, z, xy, yz, zx = (makes[0] + makes[1]) / 2 @ v[of].T * self.takes[of]
            pull[of] = np.stack([x, xy, zx, xy, y, yz, zx, yz, z], 1).reshape(-1, 3, 3)
        shape, out, middles, overlaps = [len(g) - 1 for g in self.grid], [], [], []
        for g, wide, a, b in zip(self.grid, box, low, high):
            at = np.unique(np.round(np.r_[g + wide / 2, g - wide / 2, (g[1:] + g[:-1]) / 2], 3))
            at = at[(at - wide / 2 >= a) & (at + wide / 2 <= b)]
            middles.append(at)
            overlaps.append(np.clip(np.minimum(g[1:], at[:, None] + wide / 2) - np.maximum(g[:-1], at[:, None] - wide / 2), 0, None))

        def summed(much):
            whole = np.zeros(shape)
            whole[tuple(self.at.T)] = much * self.full
            for way in overlaps:
                whole = np.tensordot(whole, way, (0, 1))
            return whole
        plastic = summed(np.ones(len(self.at)))
        for much in (np.abs(np.linalg.eigvalsh(pull)).max(1), np.maximum(pull[:, self.up, self.up], 0)):
            mean = np.where(plastic > 0.6 * np.prod(box), summed(much) / np.maximum(plastic, 1e-9), 0)
            i = np.unravel_index(mean.argmax(), mean.shape)
            out.append((float(mean[i]), [float(m[k]) for m, k in zip(middles, i)]))
        return out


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
    if over == OVER:
        SUMS.append((name, limit / mpa))
        over = LETS[0]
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


def sloping_bridge(m, cs, z0, z1, bridge=longest_bridge):
    """The same of a ceiling that isn't level: in every layer from z0 to z1 what is new of it has to be a bridge by itself."""
    longest, near = 0.0, cs.offset(0.05, JoinType.Miter)
    for low in np.arange(z0 - 0.05, z1, LAYER):
        below = m.slice(low)
        new = [c for c in ((m.slice(low + LAYER) - below) ^ near).decompose() if c.area() > 0.05]
        longest = max([longest] + [bridge(c, below) for c in new])
    return longest


def overhangs(m, bridge=longest_bridge):
    """What prints over air: every patch of faces that lean out more than 45 degrees (half a degree for rounding) and are wider
    than 0.6 mm; and every piece of a layer that has nothing of the layer below under it, however its edge leans. Gives (how
    high, how long a bridge), endless if it is no bridge; bridge(ceiling, what is under it) measures one."""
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
        out.append((round(float(z0), 2), round(bridge(cs, m.slice(z0 - 0.05)) if z1 - z0 < 0.01 else sloping_bridge(m, cs, z0, z1, bridge), 2)))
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

"""Where a product's parts rub: what the generators write a config's "rubs" with, and the check that each zone lies on both of its parts (tools/check.py runs it).
products/README.md, "Rubs", explains the fields; viewer/friction.js has the sums and draws them.

    import rubs as RB
    RB.rub("rail", "The tray's rail on its runner", "tray", "runner", MU, "rail", [RB.on("a", lo, hi), RB.on("b", lo, hi, nth=0)])
    python3 tools/rubs.py [product …]          says of every zone how much of it there is, and how far it is from the other part
"""
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NEAR, SLOP, SHARE = 0.3, 0.02, 0.96            # mm a zone may be from the other part's surface; what facets and rounding add; and so much of its area has to be that near: a box takes along a little of an edge or a chamfer beside its face
THICK = 0.1                                    # a flat face's zone is so far over and under it


# ---------------------------------------------------------------- what the generators write
def rub(ident, name, a, b, mu, press, zones, **more):
    """A row of "rubs". mu and press: None if nobody knows."""
    return {"id": ident, "name": name, "a": a, "b": b, "mu": mu, "press": press, **more, "zones": zones}


def on(which, lo, hi, **more):
    """A zone on part "a" or "b": a box, in the part's own coordinates, from its "at"."""
    return {"on": which, "at": [[round(float(v), 3) + 0.0 for v in p] for p in (lo, hi)], **more}


def flat(which, x, y, z, half, **more):
    """A zone on a flat face that looks up or down, half: so far from its middle, one number or (x, y)."""
    a, b = half if isinstance(half, tuple) else (half, half)
    return on(which, (x - a, y - b, z - THICK), (x + a, y + b, z + THICK), **more)


def ring(which, middle, r0, r1, z0, z1, axis=2, **more):
    """A zone between two radii round an axis, 0 to 2 for x to z, that goes through middle (its two coordinates across the axis, in order), from z0 to z1 along it."""
    lo, hi = [c - r1 for c in middle], [c + r1 for c in middle]
    lo.insert(axis, z0)
    hi.insert(axis, z1)
    return on(which, lo, hi, ring=[round(float(max(0, r0)), 3), round(float(r1), 3)], **({"axis": axis} if axis != 2 else {}), **more)


def legend_end(most):
    """A round number of newtons, not much over the most drag there can be: the legend's end, "friction_max_n"."""
    step = 0.1 if most < 1 else 0.5 if most < 5 else 1
    return round(math.ceil(most / step - 1e-9) * step, 1)


# ---------------------------------------------------------------- the check
def posed(v, how):
    """The corners of a part's file as the viewer shows it (viewer/mesh.js, posed()): the same turns in the same order."""
    import numpy as np
    def step(*to):
        nonlocal v
        v = np.column_stack([s * v[:, k] + t for k, s, t in to])
    hi = lambda k: v[:, k].max()                                     # noqa: E731
    lo = lambda k: v[:, k].min()                                     # noqa: E731
    if how.get("flip"):
        step((0, 1, 0), (1, -1, lo(1) + hi(1)), (2, -1, lo(2) + hi(2)))
    if how.get("stand"):
        step((0, 1, 0), (2, -1, hi(2)), (1, 1, 0))
    if how.get("side"):
        step(*(((2, 1, 0), (1, 1, 0), (0, -1, hi(0))) if how["side"] is not True and how["side"] < 0 else ((2, -1, hi(2)), (1, 1, 0), (0, 1, 0))))
    return v


def about(axis, degrees):
    """The matrix of a turn."""
    import numpy as np
    x, y, z = np.asarray(axis, float) / np.linalg.norm(axis)
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


class Placed:
    """A part where it stands: its triangles, from its own "at", and that."""
    def __init__(self, tris, at, slides=0, turns=None, drawer=None, nth=0, spin=None):
        self.low, self.high = tris.min(1), tris.max(1)
        self.tris, self.at, self.slides, self.turns, self.drawer, self.nth, self.spin = tris, at, slides, turns, drawer, nth, spin


def clipped(tris, lo, hi):
    """What of some triangles is in a box: triangles again."""
    import numpy as np
    keep = (tris.min(1) <= hi).all(1) & (tris.max(1) >= lo).all(1)
    out = []
    for poly in tris[keep]:
        for a in range(3):
            for s, edge in ((1, lo[a]), (-1, hi[a])):
                new = []
                for p, q in zip(poly, [*poly[1:], poly[0]] if len(poly) else []):
                    dp, dq = s * (p[a] - edge), s * (q[a] - edge)
                    if dp >= 0:
                        new.append(p)
                    if (dp >= 0) != (dq >= 0):
                        new.append(p + (q - p) * dp / (dp - dq))
                poly = new
        out += [(poly[0], poly[i], poly[i + 1]) for i in range(1, len(poly) - 1)]
    return np.array(out).reshape(-1, 3, 3)


def sampled(tris, many=200):
    """Points all over some triangles, each with its share of their area, mm²."""
    import numpy as np
    area = np.linalg.norm(np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]), axis=1) / 2
    tris, area = tris[area > 1e-9], area[area > 1e-9]
    if not len(tris):
        return np.zeros((0, 3)), np.zeros(0)
    each, points, shares = np.minimum(12, np.ceil(np.sqrt(area / area.sum() * many))).astype(int), [], []
    for t, a, n in zip(tris, area, each):
        uv = [((i + (1 + up) / 3) / n, (j + (1 + up) / 3) / n) for up in (0, 1) for i in range(n - up) for j in range(n - up - i)]      # the middles of n x n small ones
        uv = np.array(uv)
        points.append(t[0] + uv[:, :1] * (t[1] - t[0]) + uv[:, 1:] * (t[2] - t[0]))
        shares.append(np.full(len(uv), a / len(uv)))
    return np.concatenate(points), np.concatenate(shares)


def far(points, tris, low=None, high=None):
    """How far each point is from the nearest of these triangles, mm. low, high: the triangles' own bounds, if they are known."""
    import numpy as np
    best = np.full(len(points), np.inf)
    if not len(points):
        return best
    lo, hi = points.min(0) - 1, points.max(0) + 1                    # further than that is too far anyway
    if low is None:
        low, high = tris.min(1), tris.max(1)
    keep = ((low <= hi) & (high >= lo)).all(1)
    tris, low, high = tris[keep], low[keep], high[keep]
    wide = int(np.argmax(hi - lo))
    if len(tris) > 200 and len(points) > 6 and (hi - lo)[wide] > 8:   # in halves, each with only what is beside it: a pad has many thousand triangles
        left = points[:, wide] <= np.median(points[:, wide])
        if not left.all():
            best[left], best[~left] = far(points[left], tris, low, high), far(points[~left], tris, low, high)
            return best
    for k in range(0, len(tris), 400):
        a, b, c = (tris[k:k + 400, i][None] for i in range(3))
        p = points[:, None]
        n = np.cross(b - a, c - a)
        nn = np.maximum((n * n).sum(-1), 1e-18)
        h = ((p - a) * n).sum(-1)
        q = p - n * (h / nn)[..., None]
        inside = np.ones(h.shape, bool)
        d = np.full(h.shape, np.inf)
        for u, v in ((a, b), (b, c), (c, a)):
            e = v - u
            inside &= (np.cross(np.broadcast_to(e, q.shape), q - u) * n).sum(-1) >= 0
            t = np.clip(((p - u) * e).sum(-1) / np.maximum((e * e).sum(-1), 1e-18), 0, 1)
            d = np.minimum(d, np.linalg.norm(p - u - t[..., None] * e, axis=-1))
        best = np.minimum(best, np.where(inside, np.abs(h) / np.sqrt(nn), d).min(1))
    return best


def round_tris(c):
    """The rounds' cases as cylinders, where the pad holds them: the config has their outline or their size, and no file."""
    import numpy as np
    r, low, z = c["cartridge"].get("case_base_diameter", c["cartridge"]["rim_diameter"]) / 2, c["height"] - c["hole_depth"], c["cartridge"]["overall_length"]
    a = np.linspace(0, 2 * math.pi, 37)
    ring_ = np.column_stack([r * np.cos(a), r * np.sin(a)])
    out = []
    for x, y in c["holes"]:
        for p, q in zip(ring_, ring_[1:]):
            lo, hi = ((*(v + (x, y)), h) for v, h in ((p, low), (q, low + z)))
            out += [(lo, (hi[0], hi[1], lo[2]), hi), (lo, hi, (lo[0], lo[1], hi[2]))]
    return np.array(out)


def pieces(prod, set_, c, variant, front, load):
    """Every piece of one unit of a caliber where it stands: {id: [Placed, …]}."""
    out, spots = {}, c.get("drawers") or [[0, 0, 0]]
    rows = c.get("print_parts") or c.get("tray_parts") or []
    main = next((r["id"] for r in rows if r.get("file") == c["files"].get(variant, c["files"]["insert"])), "tray")

    def put(ident, file, at, how, **more):
        out.setdefault(ident, []).append(Placed(load(prod / file, how), at, nth=more.pop("nth", len(out.get(ident, []))), **more))
    if "simulation" not in set_:                                     # a machine's main file is a route
        for n, at in enumerate(spots):
            put(main, c["files"].get(variant) or c["files"]["insert"], at, {}, slides=1 if c.get("open") else 0, drawer=n, nth=0)
    for p in (c.get("supports") or {}).get("items", []):
        put(p["id"], p["file"], [p["at"][0], p["at"][1], p["at"][2] + c["height"]], p)
    seen = {}
    for p in c.get("parts", []):
        if variant not in p.get("variants", [variant]) or p.get("front", front) != front or not p.get("file"):
            continue
        nth = seen[p["id"]] = seen.get(p["id"], -1) + 1
        for n, s in enumerate(spots if p.get("with_drawer") else [[0, 0, 0]]):
            at = [a + b for a, b in zip(p.get("at", [0, 0, 0]), s)]
            put(p["id"], p["file"], at, p, slides=p.get("slides", 1) if p.get("with_drawer") else 0, turns=p.get("turns"), spin=p.get("spin"), drawer=n if p.get("with_drawer") else None, nth=nth)
    if c.get("holes"):
        for n, at in enumerate(spots):
            out.setdefault("rounds", []).append(Placed(round_tris(c), at, slides=1 if c.get("open") else 0, drawer=n))
    return out


def lies(zone, r, here, there, c):
    """How a zone lies on part here, against all of there: (its area, mm²; the share of it that comes near enough somewhere on their way; how far off the farthest of that is, mm)."""
    import numpy as np
    R = about((1, 0, 0), r.get("tilt", 0))                           # the zones of parts that lean are drawn upright
    lo, hi = (np.array(p, float) for p in zone["at"])
    points, area = sampled(clipped((here.tris @ R), lo, hi))
    if zone.get("ring") and len(points):
        axis = zone.get("axis", 2)
        across = [k for k in range(3) if k != axis]
        d = np.linalg.norm(points[:, across] - ((lo + hi) / 2)[across], axis=1)
        keep = (d >= zone["ring"][0]) & (d <= zone["ring"][1])
        points, area = points[keep], area[keep]
    if not len(points):
        return 0.0, 0.0, math.inf
    world, sign = points @ R.T + here.at, 1 if zone["on"] == "a" else -1
    ways, best = [], np.full(len(points), np.inf)
    play = [np.zeros(3), *([sign * (R @ np.array(r["play"], float))] if r.get("play") else [])]
    up = np.array([0, 0, c.get("layer_pitch", 0) * (1 if zone["on"] == "a" else -1)]) if r.get("next") else np.zeros(3)      # b is in the next one up
    for other in there:
        moves = [np.zeros(3)]
        if c.get("open") and here.slides != other.slides:
            moves = [np.array(c["open"], float) * (here.slides - other.slides) * t for t in np.linspace(0, 1, 5)]
        turn = here.turns or other.turns if (here.turns or {}) != (other.turns or {}) else None
        turned = [None] if not turn else [(about(turn["axis"], turn["free"] * t * (1 if here.turns else -1)), np.array(turn["about"], float)) for t in np.linspace(0, 1, 21)]
        if here.spin != other.spin:                                  # a machine's part, that goes round
            who = here if here.spin else other
            turned = [None] + [(about(who.spin, d), np.array(who.at, float)) for d in range(15, 360, 15)]
        ways += [(other, m + p, t) for m in moves for p in play for t in turned]
    if r.get("any_way"):                                             # and it may stand turned any way: every 30 degrees will do
        ways += [(o, m, (about((0, 0, 1), d), np.zeros(3))) for o, m, _ in ways for d in range(30, 360, 30)]
    limit = max(NEAR, r.get("squeezed", 0)) + SLOP
    for other, m, t in ways:
        todo = best > limit
        if not todo.any():
            break
        p = world[todo] + m
        if t:
            p = (p - t[1]) @ t[0].T + t[1]
        best[todo] = np.minimum(best[todo], far(p - other.at - up, other.tris, other.low, other.high))
    good = best <= limit
    return area.sum(), area[good].sum() / area.sum(), best[np.isfinite(best)].max(initial=0)


def one(job):
    """A caliber of a product, every variant and front of it: ({what is wrong with a zone: where first}, a line about each zone); None without its STL files."""
    import numpy as np
    import trimesh
    import configpack as CP
    (path, ver, i), files, wrong, said, done = job, {}, {}, [], set()
    cfg = CP.load(path)
    v = cfg["versions"][ver]

    def load(file, how):
        key = (file, how.get("flip"), how.get("stand"), how.get("side"))
        if key not in files:
            m = trimesh.load_mesh(file)
            files[key] = posed(np.asarray(m.vertices), how)[np.asarray(m.faces)]
        return files[key]
    for variant, c in CP.variants(v["calibers"][i]):
        for front in v.get("fronts") or [None]:
            at = f"{path.parent.name}: {c['id']} {variant}{' ' + front if front else ''}"
            rubs = [r for r in c.get("rubs", []) if variant in r.get("variants", [variant]) and r.get("front", front) == front]
            try:
                there = pieces(path.parent, cfg, c, variant, front, load) if rubs else {}
            except (OSError, ValueError):
                return None
            for r in rubs:
                for k, z in enumerate(r["zones"]):
                    mine, others = r[z["on"]], [r["b" if z["on"] == "a" else "a"], *([r["or"]] if r.get("or") and z["on"] == "a" else [])]
                    here = next((p for p in there.get(mine, []) if p.nth == z.get("nth", p.nth)), None)
                    partners = [p for o in others for p in there.get(o, [])]
                    key = json.dumps([{**r, "zones": z}, id(here and here.tris), [id(p.tris) for p in partners]])
                    if key in done:                                  # the other front's or variant's is the same
                        continue
                    done.add(key)
                    area, share, off = lies(z, r, here, partners, c) if here and partners else (0, 0, math.inf)
                    said.append(f"{at}: {r['id']} on {mine}, zone {k}: {area:.1f} mm², {100 * share:.1f} % of it near, at most {off:.2f} mm off")
                    if area < 0.2 or share < SHARE:
                        wrong.setdefault(f"{path.parent.name}: {r['id']}, zone {k} on {mine}: " + ("none of the part is in it" if area < 0.2 else f"only {100 * share:.0f} % of it comes within {NEAR} mm of the {' or the '.join(others)}"), at)
    return wrong, said


def look(only=(), tell=None):
    """What is wrong with the zones of every product, as lines; None if it can't be looked at: numpy and trimesh, or the STL files, aren't here (tools/build_all.py makes those)."""
    sys.path.insert(0, str(ROOT / "tools"))
    try:
        import trimesh                                               # noqa: F401
    except ImportError:
        return None
    import configpack as CP
    from pool import pmap
    jobs = []
    for path in sorted(ROOT.glob("products/*/config.json")):
        if not only or path.parent.name in only:
            cfg = CP.load(path)                                      # a machine is one for every caliber
            jobs += [(path, ver, i) for ver, v in cfg["versions"].items() for i in range(1 if "simulation" in cfg else len(v.get("calibers", [])))]
    found, wrong = pmap(one, jobs), {}
    if None in found:
        return None
    for w, said in found:
        for line in said if tell else ():
            tell(line)
        for what, at in w.items():
            wrong.setdefault(what, at)
    return [f"{what} ({at})" for what, at in wrong.items()]


if __name__ == "__main__":
    found = look(sys.argv[1:], print)
    print("not looked at: it needs numpy, trimesh and the built STL files" if found is None else "\n".join(found) or "every zone lies on both of its parts")
    sys.exit(1 if found else 0)

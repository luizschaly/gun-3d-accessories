"""Read and write the products' config.json files: every tool and generator goes through load() and save().

    sys.path.insert(0, str(ROOT / "tools")); import configpack as CP
    cfg = CP.load(path)      # expanded: every caliber whole; its variants whole under "variant_fields": {variant: {...}}
    CP.save(path, cfg)       # packed: values the calibers share are stored once; checked to expand back exactly

The generators build every caliber in full; save() takes out what repeats. The packed form, which viewer/config.js
expands with the same rules:

  version "templates": {name: {field: value}}; a caliber's "template": [names], applied in order, then its own fields.
  A caliber's "variant_fields": {variant: {fields that variant changes, and its own "template" list}}, over the caliber.
  Merging is one level deep: an object merges key by key, in the first object's key order, unless the new object has
  every key of the old one, which then replaces it; null removes a field or a key. In strings "{id}", "{name}",
  "{label}" and "{color}" stand for the caliber's own. "patch": {"/json/pointer": value} changes single values of the
  fields as the templates give them (applied to the caliber's own layers, and to each variant's own before it merges).

Calibers are grouped for templates by the field named in the config's "pack": {"group_by": "bay"} (the
slider: one template for each kind of frame; a dot leads into an object, "a.b"). JSON is written with an indent of 1, short arrays and objects on one line.
"""
import copy
import json
from collections import defaultdict
from pathlib import Path

SUBST = ("id", "name", "label", "color")             # placeholders, longest value replaced first
MISSING = object()


# ---------------------------------------------------------------- what a config names
def files(o, *ends):
    """Every file a config, or a part of one, names: its strings that are a path and end so (".stl")."""
    if isinstance(o, str):
        return {o} if "/" in o and o.lower().endswith(ends) else set()
    return set().union(*(files(v, *ends) for v in (o.values() if isinstance(o, dict) else o if isinstance(o, list) else ())))


def stl_zip(product, version, cid=""):
    """A caliber's "stl": the release its STL files are in, and the ZIP (tools/releases.py)."""
    tag = f"{product}-{version}"
    return f"{tag}/{tag}{cid and '-' + cid}-stl.zip"


# ---------------------------------------------------------------- expanding
def merge(a, b):
    out = dict(a)
    for k, v in b.items():
        old = out.get(k)
        out[k] = {**old, **v} if isinstance(v, dict) and isinstance(old, dict) and not set(old) <= set(v) else v
    return out


def clean(d):
    """Drop null fields, and null keys one level down (merge's removals and the templates' key-order placeholders)."""
    return {k: ({sk: sv for sk, sv in v.items() if sv is not None} if isinstance(v, dict) else v) for k, v in d.items() if v is not None}


def fill(o, vals):
    if isinstance(o, str):
        for k, v in vals.items():
            o = o.replace("{" + k + "}", v)
        return o
    if isinstance(o, dict):
        return {k: fill(v, vals) for k, v in o.items()}
    if isinstance(o, list):
        return [fill(v, vals) for v in o]
    return o


def pointer(path):
    return [p.replace("~1", "/").replace("~0", "~") for p in path.split("/")[1:]]


def apply_patch(r, patch):
    for path, v in (patch or {}).items():
        *head, last = pointer(path)
        o = r
        for p in head:
            o = o[int(p)] if isinstance(o, list) else o[p]
        o[int(last) if isinstance(o, list) else last] = v
    return r


def layered(o, T):
    r = {}
    for t in o.get("template", []):
        r = merge(r, T[t])
    r = merge(r, {k: v for k, v in o.items() if k not in ("template", "patch")})
    return apply_patch(copy.deepcopy(r), o.get("patch"))


def resolve(c, T, variant=None):
    r = layered({k: v for k, v in c.items() if k != "variant_fields"}, T)
    if variant:
        r = merge(r, layered(c["variant_fields"][variant], T))
    r = clean(r)
    return fill(r, {k: r[k] for k in SUBST if isinstance(r.get(k), str)})


def expand(cfg):
    cfg = copy.deepcopy(cfg)
    for v in (cfg.get("versions") or {}).values():
        T = v.pop("templates", {})
        cals = []
        for c in v.get("calibers", []):
            r = resolve(c, T)
            if c.get("variant_fields"):
                r["variant_fields"] = {vn: resolve(c, T, vn) for vn in c["variant_fields"]}
            cals.append(r)
        if "calibers" in v:
            v["calibers"] = cals
    return cfg


def variants(c):
    """[(variant, caliber entry)] for an expanded caliber: its own ("insert"), then each variant's."""
    return [("insert", {k: v for k, v in c.items() if k != "variant_fields"})] + list((c.get("variant_fields") or {}).items())


# ---------------------------------------------------------------- the parts
def parts_data(cfg, version, c, variant=None, front=None):
    """The parts of one unit (a frame with its drawers, a tray with its supports, a machine) of caliber c, with what goes with a wall of them, one dict each, as
    partsData() in viewer/config.js reads them: the two must say the same (tools/parts_test.js). products/README.md, "Parts", explains the fields."""
    variant = variant or cfg.get("default_variant") or "insert"
    front = front or next(iter(version.get("fronts") or {}), None)
    e = (c.get("variant_fields") or {}).get(variant, c)
    wall, sliced = version.get("accessories") or {}, (e.get("print_estimate") or {}).get("nozzle_0.4")      # the trays' figures
    out = []
    for r in [*(e.get("print_parts") or e.get("tray_parts") or []), *wall.get("items", []), *(b for b in wall.get("buy", []) if "id" in b)]:
        if variant not in r.get("variants", [variant]) or r.get("front", front) != front:
            continue
        est = r if "g" in r or not sliced else sliced if r.get("id") == "tray" else sliced.get("parts", {}).get(r.get("id"), r)
        bought, mat = bool(r.get("bought")), r.get("mat") or (None if r.get("bought") else "pla")
        out.append({"id": r.get("id"), "name": r.get("name"), "groups": r.get("groups"), "qty": r.get("qty", r.get("n", 1)) * (len(e["drawers"]) if r.get("per") == "drawer" else 1),
                    "file": None if bought else e["files"].get("cut_sheet") if mat == "foam" else r.get("file"), "mat": mat, "color": r.get("color"),
                    "g": est.get("g", est.get("filament_g")), "time": est.get("time"), "bought": bought, "once": bool(r.get("once"))})
    return out


# ---------------------------------------------------------------- packing
def key(o):
    return json.dumps(o, ensure_ascii=False)


def normalise(o, vals):
    """o with each caliber value in its strings replaced by its placeholder (vals: [(field, value)], longest first)."""
    if isinstance(o, str):
        for k, v in vals:
            o = o.replace(v, "{" + k + "}")
        return o
    if isinstance(o, dict):
        return {k: normalise(v, vals) for k, v in o.items()}
    if isinstance(o, list):
        return [normalise(v, vals) for v in o]
    return o


def diff(base, full):
    """The fields that turn base into full, as merge() applies them."""
    d = {}
    for k, v in full.items():
        old = base.get(k, MISSING)
        if old is not MISSING and key(old) == key(v):
            continue
        if isinstance(v, dict) and isinstance(old, dict):
            sub = {sk: sv for sk, sv in v.items() if sk not in old or key(old[sk]) != key(sv)}
            sub.update({sk: None for sk in old if sk not in v})
            if key(clean({"x": merge({"x": old}, {"x": sub})["x"]})["x"]) == key(v):
                d[k] = sub
                continue
            assert set(old) <= set(v), (k, "a variant can't drop keys and reorder an object at once")
        d[k] = v
    d.update({k: None for k in base if k not in full})
    return d


def deep_diff(ref, x, raw, path=""):
    """[(json pointer, raw value)] that turn ref into x, where they have the same shape."""
    if key(ref) == key(x):
        return []
    if isinstance(ref, dict) and isinstance(x, dict) and list(ref) == list(x):
        return [d for k in ref for d in deep_diff(ref[k], x[k], raw[k], path + "/" + k.replace("~", "~0").replace("/", "~1"))]
    if isinstance(ref, list) and isinstance(x, list) and len(ref) == len(x):
        return [d for i in range(len(ref)) for d in deep_diff(ref[i], x[i], raw[i], f"{path}/{i}")]
    return [(path, raw)]


def path_get(o, path):
    for p in path.split("."):
        o = o.get(p) if isinstance(o, dict) else None
    return o


def factor(entries, groups, prefix):
    """Take the values shared by every entry (or by every entry of a group) into templates. Returns (templates,
    entries with their "template" lists)."""
    n = len(entries)
    vals = [sorted(((k, e[k]) for k in SUBST if isinstance(e.get(k), str) and e[k]), key=lambda kv: -len(kv[1])) for e in entries]
    norm = [normalise(e, v) for e, v in zip(entries, vals)]
    gidx = defaultdict(list)
    for i, g in enumerate(groups):
        gidx[g].append(i)
    use_groups = 1 < len(gidx) < n
    same = lambda xs: len({key(x) for x in xs}) == 1
    common, per_group, out = {}, defaultdict(dict), [dict(e) for e in entries]
    keys = list(dict.fromkeys(k for e in entries for k in e))
    for k in keys:
        if k in SUBST or k == "template":
            continue
        vs = [e.get(k, MISSING) for e in norm]
        if any(v is MISSING for v in vs) or n < 2:
            continue
        if same(vs):
            common[k] = vs[0]
        elif use_groups and all(same([vs[i] for i in ix]) for ix in gidx.values()):
            for g, ix in gidx.items():
                per_group[g][k] = vs[ix[0]]
        elif all(isinstance(v, dict) for v in vs) and all(list(v) == list(vs[0]) for v in vs):
            sub_c, sub_g, kept = {}, defaultdict(dict), [dict() for _ in range(n)]
            for sk in vs[0]:
                svs = [v[sk] for v in vs]
                if same(svs):
                    sub_c[sk] = svs[0]
                    continue
                sub_c[sk] = None                                # holds the key's place; filled by a group or the caliber
                if use_groups and all(same([svs[i] for i in ix]) for ix in gidx.values()):
                    for g, ix in gidx.items():
                        sub_g[g][sk] = svs[ix[0]]
                else:
                    for i in range(n):
                        kept[i][sk] = entries[i][k][sk]
            if all(v is None for v in sub_c.values()) and not sub_g:
                continue
            common[k] = sub_c
            for g, d in sub_g.items():
                per_group[g][k] = d
            for i in range(n):
                if kept[i]:
                    out[i][k] = kept[i]
                else:
                    del out[i][k]
            continue
        else:
            # nearly the same: one value for all (or one per group), and each caliber's few differences as patches
            found = None
            for by_group in (False, True) if use_groups else (False,):
                sets = list(gidx.values()) if by_group else [list(range(n))]
                patches = {i: deep_diff(vs[ix[0]], vs[i], entries[i][k], "/" + k) for ix in sets for i in ix}
                size = sum(len(key(v)) + len(p) for ps in patches.values() for p, v in ps)
                if size < 0.25 * sum(len(key(v)) for v in vs):
                    found = by_group, sets, patches
                    break
            if not found:
                continue
            by_group, sets, patches = found
            for ix in sets:
                if by_group:
                    per_group[groups[ix[0]]][k] = vs[ix[0]]
                else:
                    common[k] = vs[ix[0]]
            for i, ps in patches.items():
                if ps:
                    out[i].setdefault("patch", {}).update(dict(ps))
        for i in range(n):
            del out[i][k]
    T, names = {}, []
    if common:
        T[prefix or "common"] = common
        names.append(prefix or "common")
    gnames = {}
    for g, d in per_group.items():
        if d:
            gnames[g] = (prefix + ", " if prefix else "") + str(g)
            T[gnames[g]] = d
    for i, e in enumerate(out):
        t = names + ([gnames[groups[i]]] if groups[i] in gnames else [])
        if t:
            out[i] = {"template": t, **e}
    return T, out


def pack(cfg):
    cfg = copy.deepcopy(cfg)
    gby = (cfg.get("pack") or {}).get("group_by")
    for v in (cfg.get("versions") or {}).values():
        cals = v.get("calibers")
        if not cals:
            continue
        groups = [(gby.split(".")[-1] + " " + str(path_get(c, gby))) if gby else "" for c in cals]
        bases = [{k: x for k, x in c.items() if k != "variant_fields"} for c in cals]
        T, out = factor(bases, groups, "")
        for vn in dict.fromkeys(vn for c in cals for vn in (c.get("variant_fields") or {})):
            ix = [i for i, c in enumerate(cals) if vn in (c.get("variant_fields") or {})]
            ds = [diff(bases[i], cals[i]["variant_fields"][vn]) for i in ix]
            # the caliber's own fields fill the placeholders: keep them in the diff while factoring, then drop them
            ds = [{**{k: bases[i][k] for k in SUBST if k in bases[i]}, **d} for i, d in zip(ix, ds)]
            vt, vd = factor(ds, [groups[i] for i in ix], vn)
            T.update(vt)
            for i, d in zip(ix, vd):
                out[i].setdefault("variant_fields", {})[vn] = {k: x for k, x in d.items() if k not in SUBST or x != bases[i].get(k)}
        packed = {}
        for k, x in v.items():                         # the templates go just before the calibers
            if k == "calibers":
                if T:
                    packed["templates"] = T
                packed["calibers"] = out
            elif k != "templates":
                packed[k] = x
        v.clear()
        v.update(packed)
    return cfg


def canon(cfg):
    """For comparing: a caliber's own field order doesn't matter (everything below it does)."""
    cfg = copy.deepcopy(cfg)
    for v in (cfg.get("versions") or {}).values():
        for i, c in enumerate(v.get("calibers") or []):
            c = dict(sorted(c.items()))
            if "variant_fields" in c:
                c["variant_fields"] = {vn: dict(sorted(x.items())) for vn, x in c["variant_fields"].items()}
            v["calibers"][i] = c
    return key(cfg)


# ---------------------------------------------------------------- files
def dumps(o, ind=0, width=118):
    s = json.dumps(o, ensure_ascii=False)
    if not isinstance(o, (dict, list)) or not o or len(s) + ind <= width:
        return s
    pad = " " * (ind + 1)
    if isinstance(o, dict):
        body = [f"{pad}{json.dumps(k, ensure_ascii=False)}: {dumps(v, ind + 1, width)}" for k, v in o.items()]
        return "{\n" + ",\n".join(body) + "\n" + " " * ind + "}"
    return "[\n" + ",\n".join(pad + dumps(v, ind + 1, width) for v in o) + "\n" + " " * ind + "]"


def load(path):
    return expand(json.loads(Path(path).read_text()))


def save(path, cfg):
    packed = pack(cfg)
    assert canon(expand(packed)) == canon(cfg), f"{path}: the packed config doesn't expand back to the same"
    Path(path).write_text(dumps(packed) + "\n")

"""calibers.json, checked: how the generators and the sorter read the table of ammo sizes. Sizes are in mm, weights in g.

    ammo.load()              the entries by id, in the file's order; stops with a line for each fault
    ammo.problems(entries)   those lines, "<id>: <field> <what is wrong>"; none when all is well
"""
import json
import re
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

INF = float("inf")
DIAMETER, LENGTH = (2, 30), (5, 150)                                 # no cartridge is outside these; a diameter in inches is
CLEARANCE, WEIGHT = (0, 3), (0, INF)
SIZES = {
    "cartridge.rim_diameter": DIAMETER, "cartridge.overall_length": LENGTH, "cartridge.case_base_diameter": DIAMETER,
    "case_length": LENGTH, "neck_diameter": DIAMETER, "bullet_diameter": DIAMETER,
    "clearance.over_rim": CLEARANCE, "clearance.over_case": CLEARANCE, "fired_shorter": (0, 2),
    "round_g": WEIGHT, "case_g": WEIGHT,
}
SHOULDER = {"shoulder_length": LENGTH, "shoulder_diameter": DIAMETER}    # both, or neither for a straight case
MAY_BE_0 = "fired_shorter"                                           # every other size is over 0
COLOUR = re.compile(r"#[0-9a-fA-F]{6}")


def faults(entry):
    """What is wrong with one entry: (field, what) pairs."""
    size, out = {}, []
    shouldered = any(f in entry for f in SHOULDER)
    for field, (low, high) in (SIZES | SHOULDER if shouldered else SIZES).items():
        value = entry
        for key in field.split("."):
            value = value.get(key) if isinstance(value, dict) else None
        if value is None:
            out.append((field, "is missing"))
        elif isinstance(value, bool) or not isinstance(value, (int, float)) or not -INF < value < INF:
            out.append((field, f"is {value!r}, not a number"))
        elif not low <= value <= high or (value == 0 and field != MAY_BE_0):
            limits = f"from {low} to {high}" if low or field == MAY_BE_0 else "over 0" if high == INF else f"over 0, at most {high}"
            out.append((field, f"is {value}, it has to be {limits}"))
        else:
            size[field] = value

    for field in ("name", "label"):                                  # text, not empty
        value = entry.get(field)
        if value is None:
            out.append((field, "is missing"))
        elif not isinstance(value, str) or not value.strip():
            out.append((field, f"is {value!r}, it has to be text, not empty"))
    colour = entry.get("color")
    if colour is None:
        out.append(("color", "is missing"))
    elif not isinstance(colour, str) or not COLOUR.fullmatch(colour):
        out.append(("color", f"is {colour!r}, it has to be #rrggbb"))

    def order(a, b, wrong, what):                                    # only between two sizes that are each in order
        if a in size and b in size and wrong(size[a], size[b]):
            out.append((a, f"is {size[a]}, {what} {b}, {size[b]}"))

    over, under = (lambda x, y: x > y), (lambda x, y: x < y)
    order("case_length", "cartridge.overall_length", lambda x, y: x >= y, "not under")
    order("bullet_diameter", "neck_diameter", over, "over")
    order("neck_diameter", "cartridge.case_base_diameter", over, "over")
    order("cartridge.case_base_diameter", "cartridge.rim_diameter", over, "over")
    order("shoulder_length", "case_length", lambda x, y: x >= y, "not under")
    order("shoulder_diameter", "neck_diameter", under, "under")
    order("shoulder_diameter", "cartridge.case_base_diameter", over, "over")
    return out


def problems(calibers):
    out, seen = [], set()
    for n, entry in enumerate(calibers, 1):
        if not isinstance(entry, dict):
            out.append(f"entry {n}: is not an object")
            continue
        cid = entry.get("id")
        if not isinstance(cid, str) or not cid:
            cid = f"entry {n}"
            out.append(f"{cid}: id is missing")
        elif cid in seen:
            out.append(f"{cid}: id is there twice")
            continue                                                 # its sizes were looked at the first time
        seen.add(cid)
        out += [f"{cid}: {field} {what}" for field, what in faults(entry)]
    return out


@cache
def load(path=ROOT / "calibers.json"):
    """The same dicts on every call."""
    try:
        table = json.loads(Path(path).read_text())
    except json.JSONDecodeError as e:
        raise SystemExit(f"{path}: not valid JSON, line {e.lineno}: {e.msg}") from None
    calibers = table.get("calibers") if isinstance(table, dict) else None
    if not isinstance(calibers, list) or not calibers:
        raise SystemExit(f'{path}: there is no "calibers" list, or it is empty')
    wrong = problems(calibers)
    if wrong:
        raise SystemExit(f"{path}:\n  " + "\n  ".join(wrong))
    return {c["id"]: c for c in calibers}

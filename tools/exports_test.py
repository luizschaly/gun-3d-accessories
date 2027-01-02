"""Test tools/exports.py: what makes an export old, and what doesn't.

    python3 tools/exports_test.py          a few seconds
"""
import json
import sys
import tempfile
from pathlib import Path

import exports as E

TEXT = '''"""What it is."""
A = 1        # mm
B, C = "# no comment", 2


@cached
def f(x):
    """What it does."""
    return f"{x:#x}" + "a"       # so


def g():
    return 3
'''
NUMBERS = [("a comment", TEXT.replace("# mm", "# millimetres")), ("a docstring", TEXT.replace("What it does.", "Another\n    line.")), ("an empty line", TEXT.replace("def g", "\n\ndef g")), ("a comment of its own", TEXT.replace("def g", "# g\ndef g"))]
CHANGES = [("a number", TEXT.replace("A = 1", "A = 2")), ("a text with #", TEXT.replace("no comment", "a comment")), ("a return", TEXT.replace("return 3", "return 4")), ("a decorator", TEXT.replace("@cached", "@other"))]


def main():
    bad = [f"{what} counts" for what, text in NUMBERS if E.code(text) != E.code(TEXT)] + [f"{what} doesn't count" for what, text in CHANGES if E.code(text) == E.code(TEXT)]
    bad += ["only f: a change of g counts"] * (E.code(CHANGES[2][1], {"f"}) != E.code(TEXT, {"f"})) + [f"only f and C: {what} doesn't count" for what, text in (CHANGES[1], CHANGES[3]) if E.code(text, {"f", "C"}) == E.code(TEXT, {"f", "C"})]
    bad += [f"{export} isn't what its generator makes: {changed}" for export, changed, _ in E.old()]
    made = E.made_from(E.MEASURED)
    bad += [f"measured.json doesn't go by {name}" for name in ("module", "front", "rail", "drawer", "frame", "joints", "checks_shared", "checks_frame", "custom") if f"{E.SLIDER}/generator/{name}.py" not in made]
    bad += [f"measured.json goes by {name}" for name in made if Path(name).name in ("kit.py", "pool.py", "checks_wall.py")]
    # each file it goes by, changed in a copy
    root, table = E.ROOT, json.loads((E.ROOT / E.TABLE).read_text())
    with tempfile.TemporaryDirectory() as tmp:
        E.ROOT = Path(tmp)
        for name in {name for export in E.EXPORTS for name in [*made, *json.loads((root / export).read_text())["from"], export]}:
            (E.ROOT / name).parent.mkdir(parents=True, exist_ok=True)
            (E.ROOT / name).write_bytes((root / name).read_bytes())
        bad += ["a plain copy of everything is old"] * bool(E.old())

        def changed(name, by, *want):
            path = E.ROOT / name
            whole = path.read_bytes()
            path.write_bytes(by(whole))
            found = [export for export, *_ in E.old()]
            path.write_bytes(whole)
            return [f"{name}: old is {found}, not {list(want)}"] * (found != list(want))
        trays, slider, can, measured = (*E.EXPORTS,)
        more = lambda text: lambda whole: whole + text           # noqa: E731
        bad += changed(f"{E.SLIDER}/generator/front.py", more(b"\nLONGER = 1\n"), slider, measured) + changed(f"{E.SLIDER}/generator/front.py", more(b"\n# nothing\n"))
        bad += changed(f"{E.SLIDER}/generator/kit.py", more(b"\nLONGER = 1\n"), slider) + changed(f"{E.SLIDER}/generator/custom.py", more(b"\nLONGER = 1\n"), slider)
        bad += changed(f"{E.SLIDER}/generator/custom.py", lambda whole: whole.replace(b"LETS = 2.8", b"LETS = 2.7"), slider, measured) + changed(f"{E.SLIDER}/kit.gz", more(b"0"), slider)
        bad += changed(f"{E.CAN}/generator/layouts.js", more(b"\n"), can) + changed(f"{E.TRAYS}/generator/geometry.py", more(b"\nLONGER = 1\n"), *E.EXPORTS)

        def first(**values):
            return lambda _: json.dumps({"calibers": [table["calibers"][0] | values, *table["calibers"][1:]]}).encode()
        bad += changed(E.TABLE, first(also=["another"], color="#000000")) + changed(E.TABLE, first(case_length=19.2), trays, slider, can, measured)
    E.ROOT = root
    print("\n".join(bad) if bad else "all as it should be")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main())

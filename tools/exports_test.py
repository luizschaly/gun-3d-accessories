"""Test tools/exports.py: what makes an export old, and what doesn't.

    python3 tools/exports_test.py          half a minute
"""
import contextlib
import io
import json
import os
import subprocess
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


def measuring():
    """custom.py's measure() in the copy, where each size is measured in no time: once while front.py is changed, and once in peace."""
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / E.SLIDER / "generator"))
    import custom as CU
    bad, CU.MEASURED, front = [], E.ROOT / E.MEASURED, E.ROOT / E.SLIDER / "generator/front.py"
    for what, edit in (("front.py changed meanwhile", b"\nLONGER = 1\n"), ("nothing changed", b"")):
        start, whole, said = E.made_from(E.MEASURED), front.read_bytes(), io.StringIO()

        def process(what, *_):
            front.write_bytes(whole + edit)
            return 1.0 if what == "springs" else {"own": 1.0}
        CU.process = process
        with contextlib.redirect_stderr(said):
            CU.measure()
        data, old = json.loads(CU.MEASURED.read_text()), E.MEASURED in [export for export, *_ in E.old()]
        front.write_bytes(whole)
        bad += [f"measured while {what}: {fault}" for fault, so in (("the stamp isn't the one from the start", data["from"] != start), (f"old is {old}", old != bool(edit)), ("nothing was written", data["springs"] != 1.0),
                                                                    ("it doesn't say what changed" if edit else "it says something changed", ("front.py" in said.getvalue()) != bool(edit))) if so]
    return bad


def sized():
    """A size left in the environment: custom.py writes nothing and says why."""
    bad = []
    with tempfile.TemporaryDirectory() as tmp:
        for name, value in (("SLIDER_SIZE", "120,175,90"), ("SLIDER_COUNT", "40"), ("SLIDER_SILICA", "0")):
            run = subprocess.run([sys.executable, E.ROOT / E.SLIDER / "generator/custom.py", f"{tmp}/custom.json"], env={**os.environ, name: value}, capture_output=True, text=True)
            wrote = sorted(p.name for p in Path(tmp).iterdir())
            bad += [f"custom.py with {name}={value}: exit {run.returncode}, wrote {wrote}, says {run.stderr[-200:]!r}"] * (not run.returncode or bool(wrote) or name not in run.stderr)
    return bad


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
        for was, now in ((b'(max if name == "own" else min)', b"min"), (b'for silica in (True, False)]', b'for silica in (True,)]'), (b'"SLIDER_SILICA": str(int(silica))', b'"SLIDER_SILICA": "1"')):        # measure(), twice, and process()
            bad += changed(f"{E.SLIDER}/generator/custom.py", lambda whole: whole.replace(was, now), slider, measured)
        bad += changed(f"{E.CAN}/generator/layouts.js", more(b"\n"), can) + changed(f"{E.TRAYS}/generator/geometry.py", more(b"\nLONGER = 1\n"), *E.EXPORTS)

        def first(**values):
            return lambda _: json.dumps({"calibers": [table["calibers"][0] | values, *table["calibers"][1:]]}).encode()
        bad += changed(E.TABLE, first(also=["another"], color="#000000")) + changed(E.TABLE, first(case_length=19.2), trays, slider, can, measured)
        bad += measuring()
    E.ROOT = root
    bad += sized()
    print("\n".join(bad) if bad else "all as it should be")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main())

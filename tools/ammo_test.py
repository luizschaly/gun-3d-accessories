"""Test of ammo.py: the table as it is, and what it refuses.

    python3 tools/ammo_test.py
"""
import copy
import json
import tempfile
from pathlib import Path

import ammo

T = ammo.load()


def faults(change, cid="9mm-luger"):                                 # the table with one entry changed
    table = copy.deepcopy(list(T.values()))
    change(next(c for c in table if c["id"] == cid))
    return ammo.problems(table)


def test_table():
    assert len(T) == 7 and list(T)[0] == "9mm-luger"
    assert all(c["clearance"] == {"over_rim": 1.0, "over_case": 0.7} for c in T.values())
    assert {i: c["fired_shorter"] for i, c in T.items() if c["fired_shorter"] != 0.3} == {"9mm-luger": 0.48, "38-tpc": 0.45}
    assert {i: c["case_g"] for i, c in T.items()} == {"9mm-luger": 3.9, "45-acp": 5.6, "38-tpc": 3.7, "38-spl": 4.4, "357-mag": 5.2, "22-lr": .65, "308-win": 10.7}
    assert ammo.load() is T and ammo.problems(list(T.values())) == []


def test_refused():
    for change, field in [(lambda c: c.pop("clearance"), "clearance.over_rim"),
                          (lambda c: c["clearance"].pop("over_case"), "clearance.over_case"),
                          (lambda c: c["cartridge"].update(rim_diameter="9.96"), "cartridge.rim_diameter"),
                          (lambda c: c["cartridge"].update(rim_diameter=0.392), "cartridge.rim_diameter"),
                          (lambda c: c.update(case_length=-1), "case_length"),
                          (lambda c: c.update(case_length=float("nan")), "case_length"),
                          (lambda c: c.update(case_length=30.0), "case_length"),
                          (lambda c: c.update(neck_diameter=10.5), "neck_diameter"),
                          (lambda c: c.update(fired_shorter=19.15), "fired_shorter"),
                          (lambda c: c.update(case_g=0), "case_g"),
                          (lambda c: c.update(round_g=True), "round_g"),
                          (lambda c: c.update(bullet_diameter=float("inf")), "bullet_diameter"),
                          (lambda c: c["clearance"].update(over_rim=0), "clearance.over_rim"),
                          (lambda c: c["cartridge"].update(case_base_diameter=10.0), "cartridge.case_base_diameter"),
                          (lambda c: c.update(bullet_diameter=9.7), "bullet_diameter"),
                          (lambda c: c.update(shoulder_diameter=9.8), "shoulder_length")]:
        assert any(line.startswith(f"9mm-luger: {field} ") for line in faults(change)), field


def test_shoulder():
    for change, field in [(lambda c: c.pop("shoulder_diameter"), "shoulder_diameter"),
                          (lambda c: c.pop("shoulder_length"), "shoulder_length"),
                          (lambda c: c.update(shoulder_length=52.0), "shoulder_length"),
                          (lambda c: c.update(shoulder_diameter=12.0), "shoulder_diameter"),
                          (lambda c: c.update(shoulder_diameter=8.0), "shoulder_diameter")]:
        assert any(line.startswith(f"308-win: {field} ") for line in faults(change, "308-win")), field


def test_one_line():
    for value in (None, "9.96", [9.96]):                             # one line, and nothing compared with it
        assert len(faults(lambda c: c["cartridge"].update(rim_diameter=value))) == 1, value
    assert len(faults(lambda c: c.pop("case_length"), "308-win")) == 1
    assert [line.split()[1] for line in faults(lambda c: c.update(clearance=1.0))] == ["clearance.over_rim", "clearance.over_case"]
    assert ammo.problems([*T.values(), T["9mm-luger"]]) == ["9mm-luger: id is there twice"]
    table = copy.deepcopy(list(T.values()))
    del table[1]["id"]
    assert ammo.problems(table) == ["entry 2: id is missing"]
    assert table[0] == T["9mm-luger"] and "id" not in table[1]       # the input is left as it was


def test_load_stops():
    table = copy.deepcopy(list(T.values()))
    del table[0]["clearance"]["over_rim"]
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "calibers.json"
        path.write_text(json.dumps({"calibers": table}))
        try:
            ammo.load(path)
        except SystemExit as e:
            assert "9mm-luger: clearance.over_rim is missing" in str(e)
        else:
            raise AssertionError("a table with a fault was handed out")


if __name__ == "__main__":
    for name, test in list(globals().items()):
        if name.startswith("test_"):
            test()
            print("ok", name)

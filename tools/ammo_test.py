"""Test of ammo.py: the table as it is, what it refuses, that the generators read their clearances from it, and the sorter's test its cases.

    python3 tools/ammo_test.py
"""
import copy
import importlib
import json
import sys
import tempfile
from pathlib import Path

import ammo

sys.path[:0] = [str(ammo.ROOT / "products" / p) for p in ("cartridge-inserts/generator", "cartridge-sorter/simulation")]
import geometry                                                      # noqa: E402
import nose                                                          # noqa: E402
import record                                                        # noqa: E402
import sorter_sim                                                    # noqa: E402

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


def stops(text):                                                     # what load() says of a file with this text
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "calibers.json"
        path.write_text(text)
        try:
            ammo.load(path)
        except SystemExit as e:
            assert str(e).startswith(f"{path}:"), str(e)
            return str(e)
    raise AssertionError(f"handed out: {text[:60]}")


def test_not_json():
    assert "line 2" in stops('{"calibers": [\n  {"id" "9mm-luger"}\n]}')


def test_no_list():
    for text in ('{}', '[]', '{"calibers": {}}', '{"calibers": []}'):
        assert 'no "calibers" list' in stops(text), text


def test_not_an_object():
    assert ammo.problems([T["9mm-luger"], "45-acp", None]) == ["entry 2: is not an object", "entry 3: is not an object"]


def test_generators_read_it():                                       # a tray's and a drawer's hexagon; a drawer's and a can's round hole
    entry = T["9mm-luger"]
    config = {k: entry[k] for k in ("id", "name", "label", "cartridge")}        # as in a config.json: no clearance

    def holes():
        return geometry.caliber(entry)["d"], geometry.caliber(config)["d"], nose.body_hole(entry)

    assert holes() == (10.96, 10.96, 10.63), holes()
    kept = entry["clearance"]
    entry["clearance"] = {"over_rim": 1.4, "over_case": 0.9}
    try:
        assert holes() == (11.36, 11.36, 10.83), holes()
    finally:
        entry["clearance"] = kept


def test_sorter_reads_it():
    assert list(sorter_sim.CASES) == ["22-lr", "9mm-luger", "38-tpc", "357-mag", "38-spl", "45-acp", "308-win"]     # a seed's pour depends on it
    for cid, c in T.items():
        rim, body, length, mass, neck = sorter_sim.CASES[cid]
        for got, field, want in [(rim, "rim_diameter", c["cartridge"]["rim_diameter"]), (length, "case_length", c["case_length"]),
                                 (body, "case_base_diameter", c["cartridge"]["case_base_diameter"]), (mass, "case_g", c["case_g"]),
                                 (neck, "neck", (8.72, 39.6) if cid == "308-win" else None),
                                 (sorter_sim.SHORTER[cid], "fired_shorter", c["fired_shorter"])]:
            assert got == want, f"{cid}: {field} is {got}, the table says {want}"


def test_pours_know_the_sizes():                                     # a changed size asks for new pours
    was, entry = record.fingerprint(), T["22-lr"]
    for field, value in [("case_length", 15.6), ("fired_shorter", 0.4)]:
        kept, entry[field] = entry[field], value
        try:
            importlib.reload(sorter_sim)
            assert record.fingerprint() != was, field
        finally:
            entry[field] = kept
            importlib.reload(sorter_sim)
    assert record.fingerprint() == was


if __name__ == "__main__":
    for name, test in list(globals().items()):
        if name.startswith("test_"):
            test()
            print("ok", name)

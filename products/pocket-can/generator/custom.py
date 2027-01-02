"""What the viewer's Custom size needs to know of the pocket can, in the product's custom.json: the numbers of this generator, and where the holes go for every count.

    python3 products/pocket-can/generator/custom.py [OUT [CALIBERS [quick]]]        OUT: another file than custom.json, CALIBERS: than calibers.json; quick: new layouts from a few tries only, for a test

viewer/fit-can.js works out a can with them and viewer/make-can.js makes its parts, by the rules of can.py written again: see there for what a number is for. After a change here, to can.py or to calibers.json write it again;
tools/custom_test.js holds their parts against these. A number of the design stands in can.py and is only passed on here. What only other counts need stands here: SIZE and NEAR.

layouts: {caliber: {count: {r: the can's radius, holes: [[x, y], ...]}}}, from one round to the most that fit SIZE["most"]; at today's count today's own. A can is never wider than the one for a round more, but today's may be. layouts.js looks for them (it needs Node), for a caliber like 9mm Luger about two minutes on 4 cores. So those that
custom.json has already stay, as long as the caliber's holes and the rules are the same; to have them looked for again, delete the file.
"""
import json
import math
import subprocess
import sys
from pathlib import Path

import can as C
import exports
import nose as N
from geometry import LAP
from pool import pmap

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "custom.json"
SIZE = dict(pocket=C.LARGE, most=110.0, edge=0.5)       # mm across: up to there it is for a pocket, and up to there it is made; edge: from the bar's nose to the edge of the lid's flat top, in the smallest can: the inlay stays as it is
NEAR = dict(wall=0.85, face=0.15, near=2.5)          # from a hole to the room round a tongue: at its corners, more along its flat side, and up to so far past its ends. At the deck's top both are cut back, and a lip thinner than 0.8 would be left


def can(cid, count) -> C.SimpleNamespace:
    """The can for so many rounds, as custom.json has it."""
    own = json.loads(OUT.read_text())["layouts"][cid][str(count)]
    return laid(cid, own)


def laid(cid, own):
    return C.can(cid) if own["holes"] == places(C.can(cid).holes) else C.sized(cid, [tuple(p) for p in own["holes"]], C.holes(cid)[1], round(own["r"] - AROUND, 2))


places = lambda at: [list(p) for p in at]      # noqa: E731
AROUND = C.LUG + C.CLEAR + C.SKIRT                   # from the base's neck to the can's outside


def caliber(cid):
    k = C.can(cid)
    return dict(hole=k.hole, apart=k.apart, beside=C.BESIDE.get(cid, 0.0), head=C.beside_head(k), root=C.tongue_size(k)[1], today=len(k.holes), seat=[[float(v) for v in p] for p in N.seat_line(k.cal)],
                z={name[2:]: round(getattr(k, name), 6) for name in ("z_floor", "z_deck", "z_lug", "z_slope", "z_rim", "z_bump", "z_ceiling", "z_top")} | {"high": k.high})


def numbers():
    """What is the same for every can: can.py's own, by the names they have there."""
    k = C.can(next(iter(C.CALIBERS)))
    names = ("SEG WALL LEAD FOAM FOAM_IN SKIRT BEDDED LIP BAR RECESS UNDER_IT LOW MOUTH ROUND_IT BEVEL ENDS HOOK UNDER_BAR LEDGE RIDGE RIDGE_TOP DEEP PLAY SHORT LUG CLEAR LUG_DOWN LUG_EDGE LAND LID_LAND UP POST_DOWN POST BUMP_AT TONGUE PRESS BUMP BUMP_HIGH END FREE TONGUE_LOW "
             "TONGUE_DOWN ROOM SLACK RING_H RING_FIT SNAP RING_EDGE SNAP_ROOM SNAP_AT SNAP_IN STEP_EDGE STEP_DOWN ROOM_IN SEAM GAP GRIP GRIP_WIDE GRIP_AT GRIP_LINE GRIP_LOW GRIP_LID GRIP_MOST GRIP_LONG LINE CUT LARGE PILL PILL_WIDE PILL_ROOM DOT DOT_DOWN NOSE FINE LABEL FRAME BOLD TAB CAP CAP_PART "
             "SPACE READ BESIDE_EDGE LOCK_TEST").split()
    return dict(size=SIZE | dict(least=2 * round(k.nose + SIZE["edge"] + C.reach(C.BEDDED)[0], 2)), around=round(AROUND, 2), r_inlay=k.r_inlay, r_ridge=k.r_ridge, bar_end=k.nose, sides=N.SEG, lap=LAP) | {name.lower(): getattr(C, name) for name in names}


def asks(cid, sizes):
    """What layouts.js is told of a caliber: two with the same have the same layouts."""
    k, room = C.can(cid), C.ROOM
    end, root = C.tongue_size(k)
    return dict(today=dict(count=len(k.holes), r=k.r, holes=places(k.holes)), hole=k.hole, apart=k.apart, wall=C.WALL, edge=round(C.WALL + C.BESIDE.get(cid, 0.0), 2), pocket=NEAR | {"deep": round(C.TONGUE + C.PRESS + room["behind"], 3), "from": -round(end + room["front"], 3), "to": root},
                least=round(sizes["size"]["least"] / 2 - AROUND, 2), most=round(SIZE["most"] / 2 - AROUND, 2))


def found(asked):
    out = subprocess.run(["node", str(HERE / "layouts.js"), json.dumps(asked)], capture_output=True, text=True)
    assert not out.returncode, out.stderr
    return json.loads(out.stdout)


def layouts(wanted, known, quick=False):
    """{caliber: its layouts} for {caliber: what it asks}; known: [(what was asked, the layouts), ...]."""
    new = {json.dumps(w): w for w in wanted.values() if all(w != w_ for w_, _ in known)}
    for asked, necks in zip(new.values(), pmap(found, [dict(ask="sizes", **w) for w in new.values()])):
        known = [*known, (asked, {str(n): neck for n, neck in enumerate(necks["necks"], 1)})]
    todo = [(at, count) for at, (_, layout) in enumerate(known) for count, own in layout.items() if not isinstance(own, dict)]
    todo.sort(key=lambda t: -int(t[1]))              # the longest first
    for (at, count), got in zip(todo, pmap(found, [dict(ask="holes", quick=quick, count=int(count), neck=known[at][1][count], **known[at][0]) for at, count in todo])):
        known[at][1][count] = dict(r=round(got["neck"] + AROUND, 2), holes=got["holes"])
    for at in sorted({at for at, _ in todo}):
        asked, layout = known[at]
        now = asked["today"]
        if str(now["count"]) in layout:
            layout[str(now["count"])] = dict(r=now["r"], holes=now["holes"])
        again = second(asked, layout, quick)
        for ask, got in zip(again, pmap(found, again)):
            layout[str(ask["count"])] = dict(r=round(got["neck"] + AROUND, 2), holes=got["holes"])
    return {cid: dict(next(layout for w, layout in known if w == asked)) for cid, asked in wanted.items()}


def second(asked, layout, quick):
    """What to ask once every count has a layout: each again, no wider than any can for more rounds, from its own layout, those for one and for two more, and that of the can whose size it gets. One that has its size and no large gap stays."""
    out, r, whose = [], math.inf, None
    for count in sorted(map(int, layout), reverse=True):
        own = layout[str(count)]["r"]
        if count == asked["today"]["count"]:
            own = min(own, r)                                        # today's stays as it is, and smaller cans are no wider than it
        if own < r or whose is None:
            r, whose = own, count
        if count != asked["today"]["count"]:
            out.append(dict(ask="holes", quick=quick, count=count, neck=round(r - AROUND, 2), **{"from": [layout[str(n)]["holes"] for n in dict.fromkeys((count, count + 1, count + 2, whose)) if str(n) in layout]}, **asked))
    return sorted(out, key=lambda ask: -ask["count"])


def wrong_with(cid, count, own, asked) -> str:
    """What is wrong with a layout, or nothing: too few holes, two too near each other, one outside the neck or too near a tongue."""
    at, neck, hair, room = own["holes"], own["r"] - AROUND, 0.006, asked["pocket"]
    near = min((math.dist(p, q) for i, p in enumerate(at) for q in at[:i]), default=99.0) - asked["apart"]
    edge = neck - max(math.hypot(*p) for p in at) - asked["hole"] / 2 - asked["edge"]
    wall = 99.0
    for front in (-90, 30, 150):
        for i in range(101):
            along = room["from"] + (room["to"] - room["from"]) * i / 100
            a, q = math.radians(front) + along / neck, neck - room["deep"]
            wall = min(wall, *(math.dist(p, (q * math.cos(a), q * math.sin(a))) for p in at))
    wall -= asked["hole"] / 2 + room["wall"]
    return "" if len(at) == count and near > -0.0015 and edge > -hair and wall > -hair else f"{cid} {count}: {len(at)} holes, {near:.4f} {edge:.4f} {wall:.4f} to spare"


def main(out=OUT, calibers=None, quick=None):
    if calibers:
        C.CALIBERS.clear()
        C.CALIBERS.update(C.ammo.load(calibers))
    sizes = json.loads(json.dumps(numbers()))
    wanted = {cid: asks(cid, sizes) for cid in C.CALIBERS}
    old = json.loads(OUT.read_text()) if OUT.exists() else {"asked": {}}
    known = [(asked, {count: own for count, own in old["layouts"][cid].items()}) for cid, asked in old["asked"].items()]
    made = layouts(wanted, [pair for i, pair in enumerate(known) if all(pair[0] != w for w, _ in known[:i])], bool(quick))
    bad = [text for cid, own in made.items() for count, layout in own.items() if (text := wrong_with(cid, int(count), layout, wanted[cid]))]
    assert not bad, bad
    line = lambda v: json.dumps(v, ensure_ascii=False, separators=(", ", ": "))      # noqa: E731
    rows = lambda d, text=line: "{\n  " + ",\n  ".join(f"{json.dumps(k)}: {text(v)}" for k, v in d.items()) + "}"      # noqa: E731
    counts = lambda own: "{\n   " + ",\n   ".join(f'"{n}": {json.dumps(own[n], separators=(",", ":"))}' for n in sorted(own, key=int)) + "}"      # noqa: E731
    parts = dict(sizes=rows(sizes), calibers=rows({cid: caliber(cid) for cid in C.CALIBERS}), asked=rows(wanted), layouts=rows(made, counts), **{"from": rows(exports.made_from(f"products/{HERE.parent.name}/custom.json"))})
    Path(out).write_text("{" + ",\n ".join(f"{json.dumps(name)}: {text}" for name, text in parts.items()) + "}\n", encoding="utf-8")
    print(f"{Path(out).name}: {len(wanted)} calibers, {', '.join(f'{cid} up to {max(map(int, own), default=0)}' for cid, own in made.items())}, {Path(out).stat().st_size / 1024:.1f} kB")


if __name__ == "__main__":
    main(*sys.argv[1:4])

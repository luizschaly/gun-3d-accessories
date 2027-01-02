"""What the viewer's Custom size is told by the generators (EXPORTS), and whether each such file is still what its generator makes: it carries a fingerprint of all that it was made from, file by file, under "from".

    python3 tools/exports.py          says which are old, and why (exit 1 if any is). tools/check.py asks the same

By content, never by a file's time, which git doesn't keep. Of a Python file a comment, a docstring or an empty line doesn't count, of calibers.json only what a shape or a sum can go by, and of a product's config only its
calibers' layouts. What a generator is made of is found by following its imports (sources()), so a new file needs no entry here.
The slider's limits take three hours to measure, so measured.json has a fingerprint of its own: the parts, the checks, and of custom.py only what measures. A change that only moves code about sets it off too: whoever is sure that
no part and no check has changed says so with `custom.py still`.
"""
import ast
import hashlib
import io
import json
import sys
import tokenize
from pathlib import Path

import configpack as CP

ROOT = Path(__file__).resolve().parent.parent
TRAYS, CAN, SLIDER = (f"products/{name}" for name in ("cartridge-inserts", "pocket-can", "cartridge-slider"))
TABLE, LAYOUTS = "calibers.json", f"{TRAYS}/config.json"
CARRIERS = {"configpack.py", "pool.py", "rubs.py", "exports.py"}         # these only carry what others make: no shape and no sum goes by them
MEASURED = f"{SLIDER}/generator/measured.json"
MEASURES = {"WIDE", "LOW", "TALL", "CLOSER", "OVER_FLOOR", "DEEP", "LETS", "LOADS", "ACROSS", "ALONG", "tried", "fronts", "times", "runners", "springs", "process", "measure"}       # what of custom.py measured.json goes by
# {what is exported: (the scripts that make it, the other files it is made from, what to do when it is old)}
EXPORTS = {f"{TRAYS}/custom.json": ([f"{TRAYS}/generator/custom.py"], [TABLE, LAYOUTS], f"run python3 {TRAYS}/generator/custom.py"),
           f"{SLIDER}/custom.json": ([f"{SLIDER}/generator/custom.py"], [TABLE, LAYOUTS, MEASURED, f"{SLIDER}/kit.gz"], f"run python3 {SLIDER}/generator/custom.py"),
           f"{CAN}/custom.json": ([f"{CAN}/generator/custom.py"], [TABLE, f"{CAN}/generator/layouts.js"], f"run python3 {CAN}/generator/custom.py"),
           MEASURED: ([f"{SLIDER}/generator/checks_{name}.py" for name in ("front", "rail", "drawer")], [TABLE, LAYOUTS, f"{SLIDER}/generator/custom.py"],
                      f"measure the slider's limits again (three hours): python3 {SLIDER}/generator/custom.py measure; if no part and no check is another now: … custom.py still")}


def sources(scripts):
    """The scripts and every file of ours that they import, as Python finds them: beside the script, among the trays' generator, in tools/."""
    found, todo = [], [ROOT / s for s in scripts]
    while todo:
        path = todo.pop()
        if path in found:
            continue
        found.append(path)
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module] if isinstance(node, ast.ImportFrom) else []
            for name in names:
                near = [folder / f"{name}.py" for folder in (path.parent, ROOT / Path(scripts[0]).parent, ROOT / TRAYS / "generator", ROOT / "tools")]
                todo += [p for p in near if p.exists() and p.name not in CARRIERS][:1]
    return sorted(str(p.relative_to(ROOT)) for p in found)


def code(text, only=None):
    """What a Python file says without its comments, docstrings and empty lines; only: no more than the top level's definitions of these names."""
    lines, tree = text.splitlines(), ast.parse(text)
    for kind, _, (row, at), *_ in tokenize.generate_tokens(io.StringIO(text).readline):
        if kind == tokenize.COMMENT:
            lines[row - 1] = lines[row - 1][:at]
    keep = range(1, len(lines) + 1)
    if only:
        names = lambda node: {node.name} if isinstance(node, (ast.FunctionDef, ast.ClassDef)) else {n.id for n in ast.walk(node) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)} if isinstance(node, (ast.Assign, ast.AnnAssign)) else set()      # noqa: E731
        keep = [row for node in tree.body if names(node) & only for row in range(min([node.lineno, *(d.lineno for d in getattr(node, "decorator_list", []))]), node.end_lineno + 1)]
    told = {row for node in ast.walk(tree) if isinstance(node, (ast.Module, ast.FunctionDef, ast.ClassDef)) and ast.get_docstring(node, clean=False) is not None and not text.splitlines()[node.body[0].lineno - 1][:node.body[0].col_offset].strip()
            for row in range(node.body[0].lineno, node.body[0].end_lineno + 1)}
    return "\n".join(line.rstrip() for row in keep if row not in told and (line := lines[row - 1]).strip())


def says(name, export, data=None):
    """What of a file counts, as bytes."""
    path = ROOT / name
    if name == TABLE:
        return json.dumps([{k: v for k, v in c.items() if k not in ("name", "also", "color") and not k.endswith("_source")} for c in json.loads(path.read_text())["calibers"]], sort_keys=True).encode()
    if name == LAYOUTS:
        return json.dumps([[c["id"], c.get("capacity"), c.get("layout")] for v in CP.load(path)["versions"].values() for c in v["calibers"]], sort_keys=True).encode()
    if name.endswith(".py"):
        return code(path.read_text(encoding="utf-8"), MEASURES if export == MEASURED and name == f"{SLIDER}/generator/custom.py" else None).encode()
    return path.read_bytes() if data is None else data


def made_from(export, **given):
    """{file: its fingerprint} for all that this export is made from now. given: what a file will hold that isn't written yet, by its name without its ending."""
    scripts, files, _ = EXPORTS[export]
    return {name: hashlib.sha256(says(name, export, given.get(Path(name).stem))).hexdigest()[:10] for name in [*sources(scripts), *files]}


def old():
    """[(an export, what of all it is made from is another now, what to do)], of those that are old."""
    out = []
    for export, (*_, do) in EXPORTS.items():
        try:
            was, now = json.loads((ROOT / export).read_text()).get("from", {}), made_from(export)
        except FileNotFoundError as e:
            out.append((export, [f"no {Path(e.filename).name}"], do))
            continue
        changed = sorted(name for name in was.keys() | now.keys() if was.get(name) != now.get(name))
        if changed:
            out.append((export, changed if was else ["it doesn't say what it was made from"], do))
    return out


def main():
    found = old()
    for export, changed, do in found:
        print(f"{export} is old ({', '.join(changed)}): {do}")
    return bool(found)


if __name__ == "__main__":
    sys.exit(main())

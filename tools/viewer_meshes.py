"""Small copies of every STL for the 3D viewer: about 15 times smaller to download than the STL files.

    python3 tools/viewer_meshes.py          # update every product listed in products.json
    python3 tools/viewer_meshes.py --check  # only report what is missing or out of date (exit code 1 if anything is)

For each product folder, <path>.stl becomes viewer-meshes/<path>.mesh.gz, and viewer-meshes/index.json records the
SHA-1 of each source STL, so only changed files are rebuilt and the viewer knows which small copies exist. The STL files
stay the files to print; these are only for viewing. Needs numpy.

Format (before gzip), little-endian:
    "MSH1", uint32 vertex count, uint32 triangle count, float32 x 3 bounding-box min, float32 x 3 bounding-box max,
    then unsigned LEB128 varints: for each vertex x, y, z quantised to 0..65535 inside the box, each as the zigzag
    difference from the previous vertex's value; then for each triangle corner, (highest vertex index so far + 1) - index.
    Vertices are numbered in the order the triangles first use them, so both streams are mostly small numbers.
    Quantisation step: box size / 65535 (0.004 mm on a 250 mm tray).
"""
import gzip
import hashlib
import json
import os
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = "viewer-meshes"
STL_DTYPE = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("attr", "<u2")])


def read_stl(data):
    n = int.from_bytes(data[80:84], "little")
    if len(data) == 84 + 50 * n:
        return np.frombuffer(data, STL_DTYPE, count=n, offset=84)["v"].reshape(-1, 3)
    text = data.decode("ascii", "replace").split()            # ASCII STL
    out = [text[i + 1:i + 4] for i, w in enumerate(text) if w == "vertex"]
    return np.asarray(out, dtype=np.float32)


def varints(a):
    """Unsigned LEB128 for a non-negative integer array, vectorised (values below 2**35)."""
    a = np.asarray(a, dtype=np.uint64)
    groups = [(a >> np.uint64(7 * k)) & np.uint64(127) for k in range(5)]
    length = np.ones(len(a), dtype=np.int64)
    for k in range(1, 5):
        length += a >= np.uint64(1 << (7 * k))
    out = np.zeros((len(a), 5), dtype=np.uint8)
    for k in range(5):
        cont = (length > k + 1).astype(np.uint64) << np.uint64(7)
        out[:, k] = (groups[k] | cont).astype(np.uint8)
    keep = np.arange(5)[None, :] < length[:, None]
    return out[keep].tobytes()


def encode(stl_bytes):
    v = read_stl(stl_bytes)
    verts, inv = np.unique(v, axis=0, return_inverse=True)
    inv = inv.ravel()
    _, first = np.unique(inv, return_index=True)
    perm = np.argsort(first)                                # vertices in order of first use
    new = np.empty(len(verts), dtype=np.int64)
    new[perm] = np.arange(len(verts))
    verts, idx = verts[perm], new[inv]
    lo, hi = verts.min(0), verts.max(0)
    q = np.round((verts - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype(np.int64)
    d = np.diff(np.vstack([np.zeros((1, 3), np.int64), q]), axis=0).ravel()
    zig = (d << 1) ^ (d >> 63)
    hw = np.concatenate([[0], np.maximum.accumulate(idx)[:-1] + 1])
    head = b"MSH1" + np.array([len(verts), len(idx) // 3], "<u4").tobytes() + np.concatenate([lo, hi]).astype("<f4").tobytes()
    return gzip.compress(head + varints(zig) + varints(hw - idx), 9, mtime=0)


def product_dirs():
    index = json.loads((ROOT / "products.json").read_text())
    return [ROOT / p["path"] for p in index["products"]]


def update(pdir, check):
    out_dir = pdir / OUT
    index_path = out_dir / "index.json"
    old = json.loads(index_path.read_text()) if index_path.exists() else {}
    new, todo = {}, []
    for stl in sorted(pdir.rglob("*.stl")):
        rel = stl.relative_to(pdir).as_posix()
        if rel.startswith(OUT + "/"):
            continue
        data = stl.read_bytes()
        sha = hashlib.sha1(data).hexdigest()
        new[rel] = sha
        target = out_dir / (rel[:-4] + ".mesh.gz")
        if old.get(rel) != sha or not target.exists():
            todo.append(rel)
            if not check:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(encode(data))
    gone = [rel for rel in old if rel not in new]
    if not check:
        for rel in gone:
            (out_dir / (rel[:-4] + ".mesh.gz")).unlink(missing_ok=True)
        if new != old:
            out_dir.mkdir(exist_ok=True)
            index_path.write_text(json.dumps(new, indent=0, sort_keys=True) + "\n")
    stl_mb = sum((pdir / r).stat().st_size for r in new) / 1e6
    small_mb = sum((out_dir / (r[:-4] + ".mesh.gz")).stat().st_size for r in new if (out_dir / (r[:-4] + ".mesh.gz")).exists()) / 1e6
    verb = "out of date" if check else "rebuilt"
    print(f"{pdir.relative_to(ROOT)}: {len(new)} STL files, {len(todo)} {verb}, {len(gone)} removed; "
          f"{stl_mb:.1f} MB of STL, {small_mb:.1f} MB for the viewer")
    return not todo and not gone


if __name__ == "__main__":
    if os.environ.get("BUILD_ALL") and "--now" not in sys.argv:
        sys.exit(0)                         # tools/build_all.py runs this once, after every generator
    check = "--check" in sys.argv
    ok = all([update(p, check) for p in product_dirs()])
    sys.exit(0 if ok or not check else 1)

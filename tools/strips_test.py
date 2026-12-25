"""Test of strips.py and of what the print files and the viewer's models make of it. The meshes are made in memory.

    python3 tools/strips_test.py
"""
import gzip
import io
import zipfile
from xml.etree import ElementTree

import manifold3d as mf
import numpy as np
import trimesh

import print_3mf
import strips
import viewer_meshes


def meshes():
    box = trimesh.creation.box((10, 20, 30))
    two = trimesh.util.concatenate([box, box.copy().apply_translation((40, 0, 0))])
    drilled = mf.Manifold.cube((20, 20, 10), True) - mf.Manifold.cylinder(20, 4, 4, 48, True)
    d = drilled.to_mesh()
    drilled = trimesh.Trimesh(d.vert_properties[:, :3], d.tri_verts, process=False)
    fan = np.array([[0, 1, 2], [1, 0, 3], [0, 1, 4], [1, 0, 5]])          # one edge, four triangles
    return {"box": box.faces, "two boxes": two.faces, "cube minus cylinder": drilled.faces, "edge of four": fan}, drilled


def turned(faces):
    """The triangles, each written from its lowest index with its winding kept, in a fixed order."""
    return sorted(min((a, b, c), (b, c, a), (c, a, b)) for a, b, c in np.asarray(faces).tolist())


def test_in_strips():
    for name, faces in meshes()[0].items():
        assert turned(strips.in_strips(faces)) == turned(faces), name
    faces = trimesh.creation.icosphere(subdivisions=4).faces              # 5,120 triangles
    out = strips.in_strips(np.random.default_rng(1).permutation(faces)).tolist()
    assert turned(out) == turned(faces)
    shared = np.mean([len(set(a) & set(b)) >= 2 for a, b in zip(out, out[1:])])
    assert shared >= 0.8, shared


def test_by_first_use():
    mesh = meshes()[1]
    verts = np.vstack([[[99.0, 99.0, 99.0]], mesh.vertices])              # the first one unused
    faces = strips.in_strips(mesh.faces + 1)
    new_verts, new_faces = strips.by_first_use(verts, faces)
    assert np.array_equal(new_verts[new_faces], verts[faces])
    assert len(new_verts) == len(mesh.vertices)
    highest = np.maximum.accumulate(new_faces.ravel())
    assert highest[0] == 0 and np.diff(highest).max() == 1


def test_zipped():
    files = {"a.xml": "x" * 5000, "b/c": "é"}
    data = print_3mf.zipped(files)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert z.testzip() is None
        assert {n: z.read(n).decode() for n in z.namelist()} == files
        assert all(i.date_time == print_3mf.DATE and i.compress_type == zipfile.ZIP_DEFLATED for i in z.infolist())
    assert len(data) < 500
    assert data == print_3mf.zipped(files)


def test_number():
    assert [print_3mf.number(x) for x in (1.25, 3.0, -0.00001)] == ["1.25", "3", "0"]
    assert print_3mf.number(43.190071) != print_3mf.number(43.189999)


def test_mesh_xml():
    verts = np.array([[0, 0, 43.190071], [0, 0, 43.189999], [1, 0, 0], [0, 1, 0]])      # the first two 0.00007 mm apart
    faces = np.array([[0, 2, 3], [1, 3, 2]])
    xml = print_3mf.mesh_xml(verts, faces, "a part")
    written = [v.attrib for v in ElementTree.fromstring(xml).iter("vertex")]
    assert len({(v["x"], v["y"], v["z"]) for v in written}) == len(verts)
    verts[1, 2] = 43.190072                                               # too near to tell apart
    try:
        print_3mf.mesh_xml(verts, faces, "a part")
    except ValueError as e:
        assert "a part" in str(e)
    else:
        raise AssertionError("two vertices written in one place")


def decode(data):
    """An MSH1 file (viewer_meshes.py says how it is made) as (vertices, faces)."""
    raw = gzip.decompress(data)
    assert raw[:4] == b"MSH1"
    nv, nt = np.frombuffer(raw, "<u4", 2, 4)
    lo, hi = np.frombuffer(raw, "<f4", 6, 12).reshape(2, 3)
    values, value, shift = [], 0, 0
    for byte in raw[36:]:
        value |= (byte & 127) << shift
        shift += 7
        if byte < 128:
            values.append(value)
            value = shift = 0
    zig = np.array(values[:3 * nv])
    q = np.cumsum(((zig >> 1) ^ -(zig & 1)).reshape(-1, 3), axis=0)
    faces, top = [], 0
    for back in values[3 * nv:]:
        faces.append(top - back)
        top += back == 0
    assert len(faces) == 3 * nt and top == nv
    return lo + q / 65535 * (hi - lo), np.array(faces).reshape(-1, 3)


def test_encode():
    mesh = meshes()[1]
    verts, faces = decode(viewer_meshes.encode(mesh.export(file_type="stl")))
    apart = np.linalg.norm(verts[:, None] - mesh.vertices[None], axis=2)
    step = np.linalg.norm(mesh.extents) / 65535
    assert len(verts) == len(mesh.vertices) and apart.min(1).max() <= step
    assert turned(apart.argmin(1)[faces]) == turned(mesh.faces)


if __name__ == "__main__":
    for name, test in list(globals().items()):
        if name.startswith("test_"):
            test()
            print("ok", name)

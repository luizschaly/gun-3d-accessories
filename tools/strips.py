"""The order to write a mesh's triangles and vertices in so that the file packs small: each triangle after a neighbour, and
the vertices numbered as they come up. print_3mf.py and viewer_meshes.py write their meshes so; the shape is the same.
"""
import numpy as np


def in_strips(faces):
    """The same triangles (n, 3), each once and with its winding, a triangle following its neighbour where one is left: depth
    first over shared edges, and each neighbour written from the edge it shares."""
    tris = np.asarray(faces).tolist()
    edges = {}                                  # (from, to) -> [(triangle, its corners from that edge on)]
    for i, (a, b, c) in enumerate(tris):
        for corners in ((a, b, c), (b, c, a), (c, a, b)):
            edges.setdefault(corners[:2], []).append((i, corners))
    done, out = bytearray(len(tris)), []
    for start, first in enumerate(tris):
        stack = [(start, first)]
        while stack:
            i, (a, b, c) = stack.pop()
            if done[i]:
                continue
            done[i] = 1
            out.append((a, b, c))
            for p, q in ((c, a), (b, c)):       # the last one pushed, across (b, c), comes next
                for j, corners in edges.get((q, p), ()):
                    if not done[j]:
                        stack.append((j, corners))
                        break
    return np.array(out, dtype=np.int64).reshape(-1, 3)


def by_first_use(verts, faces):
    """(verts, faces) with the vertices numbered in the order the triangles first use them, and the unused ones dropped."""
    used, first, inverse = np.unique(faces, return_index=True, return_inverse=True)
    order = np.argsort(first)
    new = np.empty(len(used), dtype=np.int64)
    new[order] = np.arange(len(used))
    return np.asarray(verts)[used[order]], new[inverse.ravel()].reshape(-1, 3)

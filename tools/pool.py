"""pmap(fn, items): [fn(i) for i in items] on every CPU core, in order. The generators build one caliber per item.

fn is a module's own function (not a closure): it runs in another process, so it hands back plain data (numbers, dicts)
and writes its own files. What a caliber sets in a module (the slider's set_caliber) stays in that process. An assertion
that fails there stops the caller, as in a loop.
"""
import multiprocessing
import os
import sys


def pmap(fn, items):
    items = list(items)
    n = min(len(items), os.cpu_count() or 1)
    if n < 2:
        return [fn(i) for i in items]
    with multiprocessing.get_context("fork" if sys.platform == "linux" else None).Pool(n) as pool:
        return pool.map(fn, items, chunksize=1)

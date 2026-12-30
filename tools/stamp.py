"""Put each script's and style sheet's fingerprint in the pages' links to it (viewer/ui.js?v=<hash>).

    python3 tools/stamp.py          (after changing anything in viewer/, site/ or print/; tools/build_all.py runs it, tools/check.py checks it)

Browsers keep the site's files for a while. Without the fingerprint, someone who was here before an update gets the new
page with their old scripts and styles: a blank screen.
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = [p for p in (ROOT / n for n in ("index.html", "viewer.html", "print.html", "404.html", "_layouts/default.html")) if p.exists()]


def stamped(page):
    """A page as it should be."""
    def link(m):
        return f'{m[1]}?v={hashlib.sha256((ROOT / m[1]).read_bytes()).hexdigest()[:8]}"'
    return re.sub(r'(?<=["/])((?:viewer|site|print)/[\w./-]+\.(?:js|css|wasm))(?:\?v=\w+)?"', link, page.read_text())


def stale():
    return [p for p in PAGES if stamped(p) != p.read_text()]


if __name__ == "__main__":
    old = stale()
    for p in old:
        p.write_text(stamped(p))
    print("links updated in " + ", ".join(str(p.relative_to(ROOT)) for p in old) if old else "every page's links are up to date")

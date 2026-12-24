"""Put each viewer file's fingerprint in viewer.html's links to it (viewer/ui.js?v=<hash>).

    python3 tools/stamp.py          (after changing anything in viewer/; tools/build_all.py runs it, tools/check.py checks it)

Browsers keep the site's files for a while. Without the fingerprint, someone who was here before an update gets the new
page with their old scripts and styles: a blank screen.
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "viewer.html"


def stamped():
    """viewer.html as it should be."""
    def link(m):
        return f'{m[1]}?v={hashlib.sha256((ROOT / m[1]).read_bytes()).hexdigest()[:8]}"'
    return re.sub(r'(?<=")(viewer/[\w.-]+\.(?:js|css|wasm))(?:\?v=\w+)?"', link, PAGE.read_text())


if __name__ == "__main__":
    new = stamped()
    print("viewer.html: links updated" if new != PAGE.read_text() else "viewer.html: links up to date")
    PAGE.write_text(new)

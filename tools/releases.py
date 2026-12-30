"""The STL files are not in git (they are big, and tools/build_all.py makes them again): people get them from the repository's
GitHub releases, one per product version, with a ZIP per caliber.

    python3 tools/releases.py            compares the releases with the models described here (exit 1 when one is behind)
    python3 tools/releases.py --publish  brings them up to date: makes a missing release, replaces the ZIPs that changed
    python3 tools/releases.py --pack F   for the browser: writes the ZIPs that are behind into the folder F, a folder per release, and
                                         a page with the link that makes each release (or opens it, to replace its ZIPs and notes)

A caliber's config names its ZIP: "stl": "<release>/<file>", in the config format of products/README.md. It holds every STL that config and its
version's accessories name, but for the viewer's own (_assembly/, the routes). The calibration plate has a release of its own.
A release's notes end in a hidden list of its files' fingerprints, made from the STLs' own (viewer-meshes/index.json,
calibration/checks.json), so comparing needs no STL. Publishing needs them, built from the commit you are on, and that
commit on GitHub. The site links to these files: publish a new version's before its commit gets to main, a changed one's after.
Needs the gh command, signed in.
"""
import hashlib
import html
import io
import json
import re
import subprocess
import sys
import tempfile
import urllib.parse
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                             # noqa: E402

LIST = json.loads((ROOT / "products.json").read_text())
REPO, SITE = LIST["repository"]["github"], "https://luizschaly.github.io/gun-3d-accessories/"
VIEWERS = re.compile(r"/_assembly/|_route\.stl$")
UNTRIED = "Not printed yet: every fit is an estimate, so start with a small part."


def wanted():
    """{release: {title, about, files: {asset: {name in it: (path, SHA-1)}}}}"""
    out = {}
    for p in LIST["products"]:
        folder = ROOT / p["path"]
        index = json.loads((folder / "viewer-meshes/index.json").read_text())
        for key, ver in CP.load(folder / "config.json")["versions"].items():
            for c in ver["calibers"]:
                if "stl" not in c:
                    continue
                tag, asset = c["stl"].split("/")
                untried = f"\n\n{UNTRIED}" if re.search("untested|printed yet", c.get("note", ""), re.I) else ""
                r = out.setdefault(tag, {"title": f"{p['name']} {key}", "files": {}, "about": f"{p['summary']}{untried}\n\nHere are its parts as STL files, for any slicer. "
                                         f"For PrusaSlicer there are projects ready to print, on the website: [Files]({SITE}print.html#see/{p['id']}/{ver['calibers'][0]['id']}/{CP.load(folder / 'config.json').get('default_variant', 'insert')}/files)."})
                r["files"][asset] = {Path(f).name: (folder / f, index[f]) for f in sorted(CP.files([c, ver.get("accessories")], ".stl")) if not VIEWERS.search(f)}
    plate = "calibration-plate"
    out[plate] = {"title": "Calibration plate", "about": f"One print that checks the fits of the trays and the slider before a set: [how to read it]({SITE}calibration/).",
                  "files": {f"{plate}.stl": {f"{plate}.stl": (ROOT / f"calibration/{plate}.stl", json.loads((ROOT / "calibration/checks.json").read_text())["stl_sha1"])}}}
    return out


def fingerprints(r):
    return {asset: hashlib.sha1(json.dumps({n: sha for n, (_, sha) in files.items()}, sort_keys=True).encode()).hexdigest() for asset, files in r["files"].items()}


def packed(asset, files):
    """An asset's bytes: the ZIP, or the one file itself. Stops when a file isn't the one described."""
    data = {}
    for n, (path, sha) in files.items():
        data[n] = path.read_bytes() if path.exists() else b""
        if hashlib.sha1(data[n]).hexdigest() != sha:
            sys.exit(f"{path.relative_to(ROOT)} is missing, or not the one the viewer has: run python3 tools/build_all.py first")
    if not asset.endswith(".zip"):
        return next(iter(data.values()))
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for n, d in data.items():
            z.writestr(zipfile.ZipInfo(n), d, zipfile.ZIP_DEFLATED, 6)
    return out.getvalue()


def gh(method, path, body=None, *args):
    r = subprocess.run(["gh", "api", "-X", method, path, *(["--input", "-"] if body is not None else []), *args], input=json.dumps(body) if body is not None else None,
                       capture_output=True, text=True, cwd=ROOT)
    if r.returncode:
        sys.exit(f"{method} {path}: {(r.stderr or r.stdout).strip()}")
    return json.loads(r.stdout) if r.stdout.strip() else None


def upload(release, asset, data):
    """Puts a file there under another name first, so its link never leads nowhere for longer than a rename."""
    with tempfile.NamedTemporaryFile() as f:
        f.write(data)
        f.flush()
        new = gh("POST", release["upload_url"].split("{")[0] + f"?name=new-{asset}", None, "--input", f.name, "-H", "Content-Type: application/octet-stream")
    if new.get("digest") not in (None, "sha256:" + hashlib.sha256(data).hexdigest()):
        sys.exit(f"{asset} arrived broken: run this again")
    for old in release["assets"]:
        if old["name"] == asset:
            gh("DELETE", f"repos/{REPO}/releases/assets/{old['id']}")
    gh("PATCH", f"repos/{REPO}/releases/assets/{new['id']}", {"name": asset})


def head():
    """The commit the files are made from: the models must be as it has them, and GitHub must have it."""
    git = lambda *a: subprocess.run(["git", *a], capture_output=True, text=True, cwd=ROOT, check=True).stdout.strip()
    if git("status", "--porcelain", "--", "products", "calibration", "calibers.json"):
        sys.exit("the models have changes that are not committed: commit and push them first")
    sha = git("rev-parse", "HEAD")
    gh("GET", f"repos/{REPO}/commits/{sha}")
    return sha


def notes(r, sha):
    return f"{r['about']}\n\nMade by the generators as of {sha}.\n\n<!-- files {json.dumps(fingerprints(r), sort_keys=True)} -->"


def pack(folder, tag, r, rel, todo, sha):
    """What --publish does, for a person with a browser: the files to drop, and the page to drop them on."""
    (folder / tag).mkdir(parents=True, exist_ok=True)
    for asset in todo:
        (folder / tag / asset).write_bytes(packed(asset, r["files"][asset]))
    page = f"https://github.com/{REPO}/releases/"
    if rel:
        (folder / tag / "notes.md").write_text(notes(r, sha))
        return f"<li><a href='{page}edit/{tag}'>{r['title']}</a>: replace the files with those in <b>{tag}</b>, and the text with its notes.md"
    ask = urllib.parse.urlencode({"tag": tag, "title": r["title"], "target": sha, "body": notes(r, sha)}, quote_via=urllib.parse.quote)
    return f"<li><a href='{page}new?{html.escape(ask, quote=True)}'>{r['title']}</a>: drop the {len(todo)} file{'s' * (len(todo) > 1)} of <b>{tag}</b> on it, then Publish release"


def main(args):
    folder = Path(args[args.index("--pack") + 1]) if "--pack" in args else None
    if folder:
        args = [a for a in args if a not in ("--pack", str(folder))]
        steps = []
    there = {r["tag_name"]: r for r in gh("GET", f"repos/{REPO}/releases?per_page=100")}
    behind, publish, only = 0, "--publish" in args, [a for a in args if a != "--publish"]
    for tag, r in wanted().items():
        if only and tag not in only:
            continue
        rel, now = there.get(tag), fingerprints(r)
        told = re.search(r"<!-- files (.*?) -->", (rel or {}).get("body") or "")
        names, had = {a["name"] for a in rel["assets"]} if rel else set(), json.loads(told[1]) if told else {}
        todo, gone = [a for a in now if had.get(a) != now[a] or a not in names], names - set(now)
        if rel and not rel["draft"] and not todo and not gone:
            print(f"{tag}: up to date, {len(now)} files")
            continue
        behind += 1
        print(f"{tag}: " + ("no release yet" if not rel else ", ".join([*todo, *(f"{g} (not wanted any more)" for g in sorted(gone))]) or "a draft"))
        if folder:
            steps.append(pack(folder, tag, r, rel, todo, head()))
        if not publish:
            continue
        sha = head()
        rel = rel or gh("POST", f"repos/{REPO}/releases", {"tag_name": tag, "name": r["title"], "body": r["about"], "target_commitish": sha, "draft": True})
        for asset in todo:
            data = packed(asset, r["files"][asset])
            upload(rel, asset, data)
            print(f"   {asset}: {len(r['files'][asset])} files, {len(data) / 1e6:.1f} MB", flush=True)
        for a in rel["assets"]:
            if a["name"] in gone:
                gh("DELETE", f"repos/{REPO}/releases/assets/{a['id']}")
        rel = gh("PATCH", f"repos/{REPO}/releases/{rel['id']}", {"name": r["title"], "body": notes(r, sha), "draft": False})
        print(f"   {rel['html_url']}")
    if folder and steps:
        (folder / "publish.html").write_text("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Publish the STL files</title>"
                                             "<body style='font: 17px/1.6 system-ui; max-width: 40em; margin: 2em auto; padding: 0 1em'><h1>Publish the STL files</h1><ol>" + "".join(steps) + "</ol>")
        print(f"written: {folder}/publish.html and the files it asks for")
    return 1 if behind and not publish and not folder else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

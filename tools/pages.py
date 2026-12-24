"""Fill in what the site's pages share, so nothing is written twice or typed by hand.

    python3 tools/pages.py          (after a change to index.html, the docs or a config; tools/build_all.py runs it, tools/check.py checks it)

- index.html: every number on the home page, from the configs: <span data-fact="…">, the table of calibers and the figures
  its storage planner works with (#facts).
- _layouts/default.html (the docs) and 404.html: the navbar and the foot, copied from index.html.
- search.json: the docs' sections, for the search in the navbar (site/site.js), from the Markdown files _data/docs.json lists.
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import configpack as CP                                              # noqa: E402


# ---------------------------------------------------------------- the home page's numbers
def minutes(t):
    h, m = t.split("h")
    return int(h) * 60 + int(m)


def hm(m):
    return f"{m // 60} h {m % 60:02d}"


def foam(c):
    return dict(CP.variants(c))["foam"]


def box(c):
    """A slider box with the foam drawer: what it takes to print (per nozzle), and what it weighs full."""
    c = foam(c)
    parts = [p for p in c["print_parts"] if p.get("mat") != "foam" and "foam" in p.get("variants", ["foam"])]
    out = {"n": c["capacity"], "mm": c["module"]["mm"]}
    for nozzle in ("0.4", "0.6"):
        for key, once in (("", False), ("once", True)):
            rows = [p if nozzle == "0.4" else p.get("nozzle_0.6", p) for p in parts if bool(p.get("once")) == once]
            out[key + nozzle] = [sum(minutes(p["time"]) for p in rows), round(sum(p["g"] for p in rows), 1)]
    out["full"] = round(out["0.4"][1] + c["silica_g"] + c["capacity"] * c["round_g"])
    return out


def tray(c, size):
    """A foam tray with the supports on it."""
    c = foam(c)
    s, count = c["supports"], {}
    for i in s["items"]:
        k = Path(i["file"]).stem.split("_", 1)[1]
        count[k] = count.get(k, 0) + 1
    out = {"n": c["capacity"], "mm": [*size, c["layer_pitch"]], "top": s.get("pin_height", 0)}
    for nozzle in ("0.4", "0.6"):
        e = c["print_estimate"]["nozzle_" + nozzle]
        rows = [(1, e)] + [(n, e["parts"][k]) for k, n in count.items()]
        out[nozzle] = [sum(n * minutes(p["time"]) for n, p in rows), round(sum(n * p["filament_g"] for n, p in rows), 1)]
    out["full"] = round(c["mass_g"]["insert"] + c["mass_g"]["supports_per_layer"] + s["silica_g_per_layer"] + c["capacity"] * c["round_g"])
    return out


def facts():
    slider, inserts, sorter = (CP.load(ROOT / f"products/cartridge-{p}/config.json") for p in ("slider", "inserts", "sorter"))
    boxes, trays = ({c["id"]: c for c in list(p["versions"].values())[0]["calibers"]} for p in (slider, inserts))
    size = inserts["insert"]["envelope"]
    cals = [{k: c[k] for k in ("id", "name", "label", "color", "round_g", "cartridge")} | {"box": box(boxes[c["id"]]), "tray": tray(trays[c["id"]], size[:2])}
            for c in json.loads((ROOT / "calibers.json").read_text())["calibers"]]
    acc = list(slider["versions"].values())[0]["accessories"]
    base, key = (next({n: [minutes(p["time"]), p["g"]] for n, p in (("0.4", i), ("0.6", i["nozzle_0.6"]))} for i in acc["items"] if i["id"] == k) for k in ("stack-base", "key"))
    pours = sorter["simulation"]["pours"]
    return {"calibers": cals, "base": base | {"t": acc["base_t"], "toe": acc["toe"]}, "key": key, "rail": next(iter(boxes.values()))["row_extra"]}, {"pours": len(pours), "poured": sum(p["cases"] for p in pours), "sorted": sum(p["right"] for p in pours)}


def table(numbers):
    by = lambda mm: " × ".join(f"{v:.0f}" for v in mm)
    rows = "\n".join(
        f'<tr data-id="{c["id"]}" style="--own:{c["color"]}"><th scope="row">{html.escape(c["name"])}</th>'
        + "".join(f'<td>{c[k]["n"]}</td><td>{by(c[k]["mm"])}</td><td>{c[k]["full"] / 1000:.2f}</td><td>{hm(c[k]["0.4"][0])}</td><td>{c[k]["0.4"][1]:.0f}</td>' for k in ("box", "tray")) + "</tr>"
        for c in numbers["calibers"])
    head = "<th>Rounds</th><th>Size, mm</th><th>Full, kg</th><th>Print time</th><th>Filament, g</th>"
    return (f'\n<table><caption class="sr">What a drawer box and a tray of each caliber hold, measure, weigh and take to print</caption>\n'
            f'<thead><tr><td></td><th colspan="5" scope="colgroup">Drawer box</th><th colspan="5" scope="colgroup">Tray</th></tr><tr><th>Caliber</th>{head}{head}</tr></thead>\n<tbody>\n{rows}\n</tbody></table>\n'
            f"<p class=\"note\">With foam, and a 0.4 mm nozzle; a box without its base and key. Sizes are what one more of them adds to a wall or a stack. Times and filament are PrusaSlicer’s estimates.</p>")


def home(page):
    numbers, single = facts()
    page = re.sub(r'(<span data-fact="(\w+)">)[^<]*', lambda m: m[1] + str(single[m[2]]), page)
    page = re.sub(r"(<!-- calibers -->).*?(<!-- /calibers -->)", lambda m: m[1] + table(numbers) + m[2], page, flags=re.S)
    return re.sub(r'(<script type="application/json" id="facts">).*?(</script>)', lambda m: m[1] + json.dumps(numbers, ensure_ascii=False, separators=(",", ":")) + m[2], page, flags=re.S)


# ---------------------------------------------------------------- the navbar and the foot, on every page
PARTS = ("navbar", "foot")


def shared(page, source, here=""):
    """The page with the home page's navbar and foot in it, their links made absolute (Jekyll's baseurl); here: the link that is lit."""
    for part in PARTS:
        pattern = rf"<!-- {part} -->.*?<!-- /{part} -->"
        block = re.search(pattern, source, re.S)[0]
        block = block.replace('href="./"', 'href="{{ site.baseurl }}/"').replace(" data-clear", "")
        block = re.sub(r'(href|src)="(?![a-z]+:|\{|#)', r'\1="{{ site.baseurl }}/', block)
        if here:
            block = block.replace(f'/{here}">', f'/{here}" aria-current="true">') if part == "navbar" else block
        page = re.sub(pattern, lambda _: block, page, flags=re.S)
    return page


# ---------------------------------------------------------------- the docs' search
def plain(md):
    """Markdown as the words a reader sees."""
    md = re.sub(r"```.*?```|(`[^`]*`)|<[^>]+>|\{[%:{].*?\}", lambda m: m[1] or " ", md, flags=re.S)      # what stands in code stays as it is
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", md)
    md = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"^\s*(?:[-*>]|\d+\.)\s+|^\s*\|?[\s:|-]+\|?\s*$", "", md, flags=re.M)
    return re.sub(r"\s+", " ", re.sub(r"[*`]|(?<!\w)_|_(?!\w)", "", md).replace("|", " ")).strip()


def anchor(title, seen):
    """The id kramdown gives a heading."""
    a = re.sub(r"[^\w\- \t]", "", plain(title).lower()).replace(" ", "-")
    seen[a] = seen.get(a, -1) + 1
    return a + (f"-{seen[a]}" if seen[a] else "")


def sections(doc):
    """[title, anchor, text] of a doc's parts, the first from its top."""
    text = re.sub(r"\A---\n.*?\n---\n", "", (ROOT / doc["file"]).read_text(), flags=re.S)
    code = lambda m: re.sub(r"^#", " #", m[0], flags=re.M)                      # a comment in a code block is no heading
    text = re.sub(r"```.*?```", code, text, flags=re.S)
    seen, parts = {}, re.split(r"^(#{1,6}) +(.+?) *$", text, flags=re.M)
    out = [[doc["title"], "", parts[0]]]
    for level, title, body in zip(parts[1::3], parts[2::3], parts[3::3]):
        a = anchor(title, seen)
        if len(level) == 1:
            out[0][2] += body
        else:
            out.append([plain(title), a, body])
    return out


def search():
    docs = [d for group in json.loads((ROOT / "_data/docs.json").read_text()) for d in group["pages"]]
    return "[\n" + ",\n".join(json.dumps({"t": t, "p": d["title"] if a else d.get("about", ""), "u": d["url"] + (f"#{a}" if a else ""), "x": plain(x)}, ensure_ascii=False)
                              for d in docs for t, a, x in sections(d)) + "\n]\n"


# ---------------------------------------------------------------- all of it
def pages():
    """{file: its text as it should be}"""
    source = home((ROOT / "index.html").read_text())
    out = {ROOT / "index.html": source}
    for name, here in (("_layouts/default.html", "docs/"), ("404.html", "")):
        out[ROOT / name] = shared((ROOT / name).read_text(), source, here)
    return out | {ROOT / "search.json": search()}


def stale():
    return [p for p, text in pages().items() if not p.exists() or p.read_text() != text]


if __name__ == "__main__":
    old = stale()
    for p, text in pages().items():
        if p in old:
            p.write_text(text)
    print("written: " + ", ".join(str(p.relative_to(ROOT)) for p in old) if old else "the home page's numbers, the navbars and the search are up to date")

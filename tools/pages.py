"""Fill in what the site's pages share, so nothing is written twice or typed by hand.

    python3 tools/pages.py          (after a change to index.html, products.json, the docs or a config; tools/build_all.py runs it, tools/check.py checks it)

- index.html: the products' cards and the navbar's product menu, by category (products.json; a product's words are in _data/docs.json), and
  what site/home.js works with (#facts): each card's figures for every caliber, from the configs, and what the search bar looks through.
- docs/README.md: the tables of calibers.
- _data/docs.json: each product's "print", the address of the Print files button on its doc page.
- _layouts/default.html (the docs), 404.html and print.html (the printing list): the navbar and the foot, copied from index.html.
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


# ---------------------------------------------------------------- the products' figures
def minutes(t):
    h, m = t.split("h")
    return int(h) * 60 + int(m)


def hm(m):
    return f"{m // 60} h {m % 60:02d}"


def whole(g):
    """Grams as people round them, a half up; the sum's own error (202.45000000000002) doesn't count."""
    return int(round(g, 6) + .5)


def grams(g):
    return f"{whole(g)} g"


def foam(c):
    return dict(CP.variants(c))["foam"]


def total(rows):
    """[minutes, grams] of (how many, minutes, grams of one)."""
    return [sum(n * m for n, m, _ in rows), sum(n * g for n, _, g in rows)]


def box(c):
    """A slider's frame full of foam drawers, with knob fronts, which the viewer opens with, without its base and clips, and without the pieces one prints once to try the fit."""
    c = foam(c)
    each = lambda p: p.get("qty", 1) * (len(c["drawers"]) if p.get("per") == "drawer" else 1)      # noqa: E731
    t, g = total([(each(p), minutes(p["time"]), p["g"]) for p in c["print_parts"] if p.get("mat") != "foam" and not p.get("once") and p.get("front", "knob") == "knob"])
    return {"n": c["capacity"], "mm": c["size"], "t": t, "g": g, "full": g + c["silica_g"] + c["capacity"] * c["round_g"]}


def tray(c, size):
    """A foam tray with the supports on it."""
    c = foam(c)
    s, e, count = c["supports"], c["print_estimate"]["nozzle_0.4"], {}
    for i in s["items"]:
        k = Path(i["file"]).stem.split("_", 1)[1]
        count[k] = count.get(k, 0) + 1
    t, g = total([(n, minutes(p["time"]), p["filament_g"]) for n, p in [(1, e)] + [(n, e["parts"][k]) for k, n in count.items()]])
    return {"n": c["capacity"], "mm": [*size, c["layer_pitch"]], "t": t, "g": g, "full": c["mass_g"]["insert"] + c["mass_g"]["supports_per_layer"] + s["silica_g_per_layer"] + c["capacity"] * c["round_g"]}


def can(c):
    """A pocket can with its coloured ring, without the lock's test."""
    t, g = total([(p["qty"], minutes(p["time"]), p["g"]) for p in c["print_parts"] if not p.get("once")])
    return {"n": c["capacity"], "mm": c["size"], "t": t, "g": g, "full": float(g) + c["capacity"] * c["round_g"]}


def crank(c):
    """The sorter with its crank."""
    t, g = total([(p.get("qty", 1), minutes(p["time"]), p["g"]) for p in c["print_parts"] if "insert" in p.get("variants", ["insert"])])
    return {"t": t, "g": g}


def parts(config):
    """The names of all that a product is made of, in both variants: "Post 1" and "Post 2" are one, and so are a caliber's own."""
    version = list(config["versions"].values())[0]
    lists = [version.get("accessories", {}).get("items", [])] + [x for _, c in CP.variants(version["calibers"][0]) for x in (c.get("print_parts", []), c.get("parts", []), c.get("supports", {}).get("items", []))]
    return list(dict.fromkeys(re.sub(r"(,| \(| \d+$).*", "", p["name"]) for x in lists for p in x if not p.get("once")))


class Site:
    """What the pages say about the products, by the name of their pictures ("frames")."""

    def __init__(self):
        read = lambda f: json.loads((ROOT / f).read_text())                                # noqa: E731
        index, self.calibers = read("products.json"), read("calibers.json")["calibers"]
        self.docs = [d for group in read("_data/docs.json") for d in group["pages"]]
        self.goods = {d["frames"]: d | next(p for p in index["products"] if p["id"] == d["open"]) for d in self.docs if "frames" in d}
        self.categories = [(k, goods) for k in index["categories"] if (goods := [g for g in self.goods.values() if g["category"] == k["id"]])]
        self.configs = {k: CP.load(ROOT / g["path"] / "config.json") for k, g in self.goods.items()}
        of = {k: {c["id"]: c for c in list(p["versions"].values())[0]["calibers"]} for k, p in self.configs.items()}
        size = self.configs["inserts"]["insert"]["envelope"][:2]
        self.box, self.tray = {i: box(c) for i, c in of["slider"].items()}, {i: tray(c, size) for i, c in of["inserts"].items()}
        self.can = {i: can(c) for i, c in of["can"].items()}
        made = lambda label, value, x: [[label, value], ["Print time", hm(x["t"])], ["Filament", grams(x["g"])]]      # noqa: E731
        self.cards = {"slider": {i: made("Holds", f"{x['n']} rounds", x) for i, x in self.box.items()}, "inserts": {i: made("A tray holds", f"{x['n']} rounds", x) for i, x in self.tray.items()},
                      "can": {i: made("Holds", f"{x['n']} rounds", x) for i, x in self.can.items()},
                      "sorter": {"all": made("Sorts", f"{len(of['sorter'])} calibers", crank(next(iter(of["sorter"].values()))))}}
        test = self.configs["sorter"]["simulation"]["test"]
        for g in self.goods.values():
            g["text"] = g["text"].format(right=test["right"], cases=test["cases"])
        for k, g in self.goods.items():      # the files on its own page of the printing guide, for its first caliber, usual variant and usual front; site/home.js puts the chosen caliber there
            front = next(iter(list(self.configs[k]["versions"].values())[0].get("fronts") or {}), None)
            g["see"] = "/".join(x for x in ("print.html#see", g["id"], next(iter(of[k])), self.configs[k].get("default_variant", "insert"), front, "files") if x)

    def facts(self):
        """#facts, what site/home.js works with."""
        words = lambda k, g, name: " ".join([g["title"], name, g["text"], g["words"]] + [c[n] for c in list(self.configs[k]["versions"].values())[0]["calibers"] for n in ("name", "label")] + [n for c in self.calibers for n in c.get("also", [])])      # noqa: E731
        return {"calibers": [{k: c[k] for k in ("id", "name", "label", "color", "also", "cartridge") if k in c} for c in self.calibers], "cards": self.cards,
                "find": {g["id"]: {"words": words(g["frames"], g, k["name"]), "parts": parts(self.configs[g["frames"]])} for k, goods in self.categories for g in goods}}

    def tables(self):
        """docs/README.md's: what a frame with its drawers, a tray and a can of each caliber take."""
        by = lambda mm: " × ".join(f"{v:.0f}" for v in mm)                                 # noqa: E731
        row = lambda c, x: f"| **{c['name']}** | {x['n']} | {by(x['mm'])} | {x['full'] / 1000:.2f} | {hm(x['t'])} | {whole(x['g'])} |"      # noqa: E731
        return "\n\n".join(f"### {name}\n\n| Caliber | Rounds | Size, mm | Full, kg | Print time | Filament, g |\n|---|---|---|---|---|---|\n" + "\n".join(row(c, of[c["id"]]) for c in self.calibers)
                           for name, of in (("A frame with its drawers", self.box), ("A tray", self.tray), ("A pocket can", self.can)))


# ---------------------------------------------------------------- the home page
def spaced(text):
    """For HTML; a size stays on one line."""
    return re.sub(r"(?<=\d) (?=×|mm\b)|(?<=×) (?=\d)", "\u00a0", html.escape(text))


def card(g, figures):
    """A product's card. The picture is the "Open in 3D" button once more, larger: one of them is enough for the keyboard and for a screen reader. Without JavaScript the navbar's picture stands in."""
    act = lambda to, words, kind: f'<a class="btn {kind}" href="{to}" aria-label="{words}: {html.escape(g["title"])}">{words}</a>'      # noqa: E731
    return f'''    <article class="card plate" id="{g["id"]}" data-turn>
      <a class="stage" href="viewer.html#{g["show"]}" tabindex="-1" aria-hidden="true"><svg class="bed" viewBox="-100 -50 200 100" preserveAspectRatio="none"><use href="#bed"/></svg><span class="shot" data-frames="{g["frames"]}"><noscript><img src="assets/site/{g["frames"]}.webp" width="428" height="236" alt=""></noscript></span></a>
      <h3>{html.escape(g["title"])}</h3>
      <p>{spaced(g["text"])}</p>
      <p class="has" hidden></p>
      <dl>{"".join(f"<div><dt>{a}</dt><dd>{b}</dd></div>" for a, b in figures)}</dl>
      <div class="acts">{act("viewer.html#" + g["show"], "Open in 3D", "main")}{act(g["see"], "Print files", "bare")}</div>
    </article>'''


def home(page, site):
    first = lambda k: next(iter(site.cards[k].values()))                                   # noqa: E731
    cards = "\n".join(f'  <section id="{k["id"]}" data-n="{min(len(goods), 3)}" aria-labelledby="{k["id"]}-h">\n    <h2 id="{k["id"]}-h">{k["name"]}</h2>\n' + "\n".join(card(g, first(g["frames"])) for g in goods) + "\n  </section>" for k, goods in site.categories)
    menu = "\n".join(f'        <div role="group" aria-label="{k["name"]}"><p aria-hidden="true">{k["name"]}</p>\n' + "\n".join(
        f'          <a href="viewer.html#{g["id"]}" data-words="{html.escape(g["words"])}"><img src="assets/site/{g["frames"]}.webp" width="428" height="236" alt="" loading="lazy"><b>{html.escape(g["title"])}</b><small>{spaced(g["about"])}</small></a>' for g in goods) + "</div>" for k, goods in site.categories)
    for name, block, end in (("cards", cards, "  "), ("goods", menu, "        ")):
        page = re.sub(rf"(<!-- {name} -->).*?(<!-- /{name} -->)", lambda m: f"{m[1]}\n{block}\n{end}{m[2]}", page, flags=re.S)
    return re.sub(r'(<script type="application/json" id="facts">).*?(</script>)', lambda m: m[1] + json.dumps(site.facts(), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + m[2], page, flags=re.S)


# ---------------------------------------------------------------- the doc pages' Print files button
def buttons(text, goods):
    """_data/docs.json with "print" for each product, after its "open": where its doc page's button (_layouts/default.html) leads, the same as its card's."""
    text = re.sub(r',\s*"print": "[^"]*"', "", text)
    for g in goods:
        text = text.replace(f'"open": "{g["id"]}",', f'"open": "{g["id"]}", "print": "{g["see"]}",')
    return text


# ---------------------------------------------------------------- the navbar and the foot, on every page
PARTS = ("navbar", "foot")


def shared(page, source, here="", plain=False):
    """The page with the home page's navbar and foot in it, their links made absolute (Jekyll's baseurl), or plain, as they are, for a page beside it that Jekyll leaves alone; here: the link that is lit."""
    for part in PARTS:
        pattern = rf"<!-- {part} -->.*?<!-- /{part} -->"
        block = re.search(pattern, source, re.S)[0]
        if not plain:
            block = block.replace('href="./"', 'href="{{ site.baseurl }}/"')
            block = re.sub(r'(href|src)="(?![a-z]+:|\{|#)', r'\1="{{ site.baseurl }}/', block)
        if here:
            block = re.sub(rf'(?<=["/]){here}">', f'{here}" aria-current="true">', block) if part == "navbar" else block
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


def sections(doc, text):
    """[title, anchor, text] of a doc's parts, the first from its top."""
    text = re.sub(r"\A---\n.*?\n---\n", "", text, flags=re.S)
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


def search(docs, new):
    """new: {file: its text}, of those that are about to be written."""
    return "[\n" + ",\n".join(json.dumps({"t": t, "p": d["title"] if a else d.get("about", ""), "u": d["url"] + (f"#{a}" if a else ""), "x": plain(x)}, ensure_ascii=False)
                              for d in docs for t, a, x in sections(d, new.get(ROOT / d["file"]) or (ROOT / d["file"]).read_text())) + "\n]\n"


# ---------------------------------------------------------------- all of it
def pages():
    """{file: its text as it should be}"""
    site = Site()
    source, guide = home((ROOT / "index.html").read_text(), site), ROOT / "docs/README.md"
    listed = ROOT / "_data/docs.json"
    out = {ROOT / "index.html": source, listed: buttons(listed.read_text(), site.goods.values()), guide: re.sub(r"(<!-- calibers -->).*?(<!-- /calibers -->)", lambda m: f"{m[1]}\n\n{site.tables()}\n\n{m[2]}", guide.read_text(), flags=re.S)}
    for name, here, plain_ in (("_layouts/default.html", "docs/", False), ("404.html", "", False), ("print.html", "print.html", True)):
        out[ROOT / name] = shared((ROOT / name).read_text(), source, here, plain_)
    return out | {ROOT / "search.json": search(site.docs, out)}


def stale():
    return [p for p, text in pages().items() if not p.exists() or p.read_text() != text]


if __name__ == "__main__":
    old = stale()
    for p, text in pages().items():
        if p in old:
            p.write_text(text)
    print("written: " + ", ".join(str(p.relative_to(ROOT)) for p in old) if old else "the home page's cards, the docs' tables, the navbars and the search are up to date")

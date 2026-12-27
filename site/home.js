"use strict";
// The home page. One caliber is chosen for all of it: each product's card has its figures, its picture and its links, and the page is told
// ("caliber", on document; data-caliber on the root). What is typed in the search bar, and a category, leave the cards that fit; the address keeps both.
(() => {
  const $ = id => document.getElementById(id), all = (q, el = document) => [...el.querySelectorAll(q)], { slide, units } = Site, FACTS = JSON.parse($("facts").textContent), CALS = FACTS.calibers, find = $("find"), root = document.documentElement;
  const press = (b, on) => b.setAttribute("aria-pressed", on), plain = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f.'’]/g, "").replace(/(\d)(?=\p{L})/gu, "$1 ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();      // as words are compared: no capitals, accents or dots, and "9mm" is "9 mm"
  const cards = all(".card").map(el => { const f = FACTS.find[el.id], shot = el.querySelector(".shot"); return { el, shot, figures: FACTS.cards[shot.dataset.frames], words: ` ${plain(f.words)} `, parts: f.parts.map(name => [name, ` ${plain(name)} `]) }; });
  const shelves = [{ id: "", name: "All" }, ...all(".shelves > section").map(el => ({ id: el.id, name: el.querySelector("h2").textContent, el, cards: cards.filter(c => el.contains(c.el)) }))]; shelves[0].cards = cards;

  // ---------------------------------------------------------------- the caliber
  let cal = CALS[0];                                   // the one the page is written for
  function choose(id) {
    const was = cal.id; cal = CALS.find(c => c.id === id); Site.tint(cal.color); root.dataset.caliber = id;
    for (const b of $("cals").children) press(b, b.dataset.id === id); slide($("cals"));
    for (const c of cards) { Shots.show(c.shot, id); all("dd", c.el).forEach((d, i) => { d.textContent = units((c.figures[id] || c.figures.all)[i][1]); }); for (const a of all("a", c.el)) a.href = a.getAttribute("href").replace(was, id); }
    document.dispatchEvent(new CustomEvent("caliber", { detail: id }));
  }
  $("cals").append(...CALS.map(c => calButton(c, c.name, () => choose(c.id))));
  const NAMES = CALS.map(c => [c.id, plain(`${c.name} ${c.label}`).split(" ")]), number = w => /^\d+$/.test(w), NUMBERS = NAMES.flatMap(([, names]) => names.filter(number));
  // What is typed, in groups: a number with the names after it ("9 mm luger", "380 acp"), or a word. id: the one caliber that has all of a group ("308"; not "38", which are two, "380 acp", which is none of them, or "mm" alone)
  function groups(words) {
    const out = [], name = w => NAMES.some(([, names]) => names.includes(w)); for (const w of words) { const g = out[out.length - 1]; if (g && g.name && name(w) && !number(w)) g.words.push(w); else out.push({ words: [w], name: number(w) || name(w) }); }
    for (const g of out) { const of = NAMES.filter(([, names]) => g.words.every(w => names.includes(w))); g.id = of.length === 1 && g.words.join() !== "mm" ? of[0][0] : ""; } return out;
  }

  // ---------------------------------------------------------------- the search bar and the categories
  let shelf = shelves[0], asked = "", said = 0;        // asked: the caliber the words named last
  const typed = () => groups(plain(find.value).split(" ").filter(Boolean)), named = () => typed().map(g => g.id).filter(Boolean).pop() || "", low = s => s.replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase());
  // Does a word start one of these? "Trays" as "tray" does; a number only a caliber's ("30" on the way to "308"), so that ".25" isn't found in a size of 255 mm
  const one = w => w.replace(/(x|ch|sh|ss)es$|(\p{L}[^\Ws])s$/u, "$1$2"), has = (text, w) => number(w) ? text.includes(` ${w} `) || NUMBERS.some(n => n.startsWith(w) && text.includes(` ${n} `)) : text.includes(" " + one(w));
  function fits(c, words) {                            // is every word in its own, or in a part's name? -> the parts to name, when it took them
    const rest = words.filter(w => !has(c.words, w)); if (!rest.length) return [];
    const score = c.parts.map(([name, t]) => [rest.some(w => has(t, w)) ? words.filter(w => has(t, w)).length : 0, name]), best = Math.max(...score.map(s => s[0]));
    return rest.every(w => c.parts.some(([, t]) => has(t, w))) && score.filter(s => s[0] === best).slice(0, 3).map(s => low(s[1]));
  }
  const parts = [...cards.map(c => c.el), ...all(".shelves h2, #none, .note, .foot")];      // what goes elsewhere on the page when cards come and go
  function look(first) {
    if (first) sift(); else Site.flow(parts, sift);
    clearTimeout(said); $("said").textContent = ""; said = setTimeout(() => { if (!first) $("said").textContent = shelf.n ? `${shelf.n} product${shelf.n === 1 ? "" : "s"}` : $("none").children[0].textContent; keep(); }, 600);      // once typing rests; not before one searched
  }
  function sift() {
    const words = typed().filter(g => !g.id).flatMap(g => g.words), q = find.value.trim(), nothing = $("none"), [say, go] = nothing.children;
    for (const c of cards) { c.fits = fits(c, words); const has = c.el.querySelector(".has"); has.hidden = !c.fits.length; has.textContent = c.fits.length ? "Has: " + c.fits.join(", ") : ""; }
    for (const s of shelves) { s.n = s.cards.filter(c => c.fits).length; $("cats").querySelector(`[value="${s.id}"] span`).textContent = s.n; if (s.el) { s.el.hidden = !s.n || shelf.id && s !== shelf; if (s.n) s.el.dataset.n = Math.min(3, s.n); } }
    for (const c of cards) { c.el.hidden = !c.fits; if (c.el.closest("[hidden]")) c.el.classList.add("still"); }      // still: when it is back it doesn't open again
    const where = shelf.id && low(shelf.name), other = shelves.slice(1).filter(s => s.n); find.placeholder = `Search ${where || "products"}`; $("wipe").hidden = !find.value; for (const b of $("cats").children) press(b, b.value === shelf.id); slide($("cats"));
    nothing.hidden = shelf.n > 0; if (shelf.n) return; say.textContent = other.length ? `No “${q}” in ${where}. ${other.map(s => `${s.name} has ${s.n}.`).join(" ")}` : `Nothing for “${q}”. Try a caliber or a part, like “drawer”.`;
    go.textContent = other.length ? `Show ${low(other[0].name)}` : "Clear search"; go.onclick = other.length ? () => { pick(other[0]); $("cats").querySelector("[aria-pressed=true]").focus(); } : clear;
  }
  function keep() { const p = new URLSearchParams(); if (shelf.id) p.set("in", shelf.id); if (find.value.trim()) p.set("q", find.value.trim()); try { history.replaceState(null, "", location.pathname + (p.size ? "?" + p : "") + location.hash); } catch { /* opened from a folder: the address stays */ } }
  const pick = s => { shelf = s; look(); }, clear = () => { find.value = ""; heard(); find.focus(); };
  function heard() { const id = named(); if (id && id !== asked) choose(id); asked = id; look(); }
  $("cats").innerHTML = shelves.map(s => `<button value="${s.id}">${s.name} <span></span></button>`).join("");
  $("cats").onclick = e => { const b = e.target.closest("button"); if (b) pick(shelves.find(s => s.id === b.value)); };
  $("cats").onkeydown = e => { const to = { ArrowRight: "nextElementSibling", ArrowLeft: "previousElementSibling" }[e.key], b = to && e.target[to]; if (b) { b.focus(); e.preventDefault(); } };
  find.oninput = heard; $("wipe").onclick = clear; addEventListener("pagehide", keep);
  find.onkeydown = e => { if (e.key === "Escape" && find.value) { clear(); e.preventDefault(); } else if (e.key === "Enter" && matchMedia("(pointer: coarse)").matches) find.blur(); };      // a phone's keyboard lies over what was found

  // ---------------------------------------------------------------- the start: what the address asks for, and the caliber kept from the page before; of the two, a link that was opened wins over what is kept, not a reload or a way back
  const link = new URLSearchParams(location.search), kept = (CALS.find(c => c.color === Site.keep.get("tint")) || {}).id, opened = (performance.getEntriesByType("navigation")[0] || {}).type === "navigate";
  find.value = (link.get("q") || "").slice(0, find.maxLength); shelf = shelves.find(s => s.id === link.get("in")) || shelf; asked = named();
  choose(opened && asked || kept || asked || cal.id); look(true);
  const glide = () => slide($("cals"), $("cats")); addEventListener("resize", glide); if (document.fonts) document.fonts.ready.then(glide);
  Site.commands("Caliber", () => CALS.map(c => ({ title: c.name, sub: `${FACTS.cards.slider[c.id][0][1]} to a frame, ${FACTS.cards.inserts[c.id][0][1]} to a tray`, color: c.color, on: c === cal, words: c.label, run: () => choose(c.id) })), true);
})();

"use strict";
// The home page. One caliber is chosen for all of it: each product's card has its figures, its picture and its links, and the page is told
// ("caliber", on document; data-caliber on the root). What is typed in the search bar, and a category, leave the cards that fit; the address keeps both.
(() => {
  const $ = id => document.getElementById(id), all = (q, el = document) => [...el.querySelectorAll(q)], { slide, units } = Site, FACTS = JSON.parse($("facts").textContent), CALS = FACTS.calibers, find = $("find"), root = document.documentElement;
  const press = (b, on) => b.setAttribute("aria-pressed", on), plain = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f.'’]/g, "").replace(/(\d)\s*[x×]\s*(?=\d|$)/g, "$1x").replace(/(\d)(?=\p{L})(?!x(\d|$))/gu, "$1 ").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/(?<!\S)(s and w|smith (and )?wesson)(?!\S)/g, "s w").replace(/(?<!\S)(s w|l r|m m|a c p|t p c|s p l)(?!\S)/g, m => m.replaceAll(" ", "")).trim();      // as words are compared: no capitals, accents or dots, "9mm" is "9 mm", a size is one word, "9x19", and so are "s&w", also written out, and "l r"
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
  const NAMES = CALS.map(c => { const full = [c.name, c.label, ...c.also || []]; return { id: c.id, full: full.map(n => [n, plain(n)]), words: plain(full.join(" ")).split(" ") }; }), number = w => /^\d+(x\d*)?$/.test(w), NUMBERS = NAMES.flatMap(n => n.words.filter(number)), isName = w => NAMES.some(n => n.words.includes(w));
  const SMALL = ["in", "on", "or", "of", "to", "for", "and", "a", "the", "with"], one = w => w.replace(/(x|ch|sh|ss)es$|(\p{L}[^\Ws])s$/u, "$1$2");      // one: "trays" is "tray"
  // What is typed, understood here and nowhere else. A caliber is a number of ours with the names after it, or a name alone; the last word may be only begun
  //   calibers: those named, one id each; the last is chosen      unsure: one that isn't chosen yet, for "22 br" may be .22 and brass, or a cartridge that isn't ours
  //   towards: ".38 S&W" and ".22 Long" are cartridges of their own, and on the way to this one of ours      foreign: a cartridge that isn't ours is named ("22 mag", "45 s&w"), so nothing fits
  //   counts: "50 rounds"; of: the calibers they are counted for, none: all; least: no product holds just so many of them, so those that hold more will do      words: what a product has to have, "30…" for a number only begun      numbers: any number but a count
  function read(query) {
    const ask = { calibers: [], unsure: "", towards: "", foreign: false, counts: [], of: [], words: [], numbers: false }, open = !/\s$/.test(query), words = plain(query).split(" ").filter(w => w && !SMALL.includes(w)).map(w => !isName(w) && isName(one(w)) ? one(w) : w);
    for (let i = 0; i < words.length;) {
      const w = words[i++], ours = NUMBERS.includes(w), names = [w], last = () => open && i === words.length - 1;
      if (number(w) && !ours && i < words.length && ("rounds".startsWith(words[i]) || /^rds?$/.test(words[i]))) { ask.counts.push(+w); i++; continue; }
      if (number(w)) ask.numbers = true; else if (w === "sw") { ask.foreign = true; continue; } else if (!isName(w)) { ask.words.push(w); continue; }
      while (i < words.length && isName(words[i]) && !number(words[i])) names.push(words[i++]);
      if (number(w) && !ours) { if (open && i === words.length && names.length === 1) names[0] += "…"; ask.words.push(...names); continue; }      // another cartridge's, or a size's
      const of = NAMES.filter(n => names.every(v => n.words.includes(v))), said = names.join(" "), next = i < words.length && !number(words[i]) ? words[i] : ""; let unsure = false;
      if (ours && next && last() && of.some(n => n.words.some(v => v.startsWith(next)))) i++;      // "22 lo"
      else if (ours && names.length === 1 && next && next.length < 3 && next !== "rd") { if (last()) unsure = true; else { ask.foreign = true; i++; continue; } }
      const full = names.length > 1 ? of.flatMap(n => n.full) : [], way = !full.some(([, n]) => n === said) && full.find(([, n]) => n.startsWith(said + " "));
      if (!of.length || way && i < words.length) { ask.foreign = true; continue; }
      if (ours || of.length === 1 && said !== "mm") ask.of.push(...of.map(n => n.id)); if (way) ask.towards = way[0]; else if (of.length === 1 && said !== "mm" && !unsure) ask.calibers.push(of[0].id); else { ask.words.push(...names); if (unsure && of.length === 1) ask.unsure = of[0].id; }
    }
    return ask;
  }

  // ---------------------------------------------------------------- the search bar and the categories
  let shelf = shelves[0], asked = "", said = 0;        // asked: the caliber the words named last
  const typed = () => { const ask = read(find.value); ask.least = ask.of.length > 0 && cards.every(c => fits(c, ask) === null); return ask; }, named = () => { const ask = typed(); return cards.some(c => fits(c, ask) !== null) && ask.calibers.at(-1) || ""; }, low = s => s.replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase());
  const list = (names, and) => names.length > 1 ? `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}` : names[0];
  // Does a word start one of these? "Trays" as "tray" does; a number is one of them, or of a size's; and "30…", the last thing typed, is on the way to "308". So ".25" isn't found in a size of 255 mm, nor ".30-30" in .308
  const has = (text, w) => /^\d/.test(w) ? new RegExp(`[ x]${w.replace("…", "")}[ x]`).test(text) || w.endsWith("…") && NUMBERS.some(n => n.startsWith(w.slice(0, -1)) && text.includes(` ${n} `)) : text.includes(" " + one(w));
  const counted = ask => CALS.filter(k => !ask.of.length || ask.of.includes(k.id)), rounds = (c, k) => { const [n, what] = (c.figures[k.id] || c.figures.all)[0][1].split(" "); return what === "rounds" ? +n : -1; };      // -1: it holds none, but sorts
  function fits(c, ask) {                              // is every word in its own, or in a part's name, and does it hold so many rounds? -> what to say of that, "" for nothing; null: it doesn't fit
    if (ask.foreign) return null; const { words } = ask, lines = ask.towards ? [`For ${ask.towards}`] : [];
    for (const count of ask.counts) {
      const held = new Map(); for (const k of counted(ask)) { const n = rounds(c, k); if (n === count || ask.least && n >= count) held.set(n, [...held.get(n) || [], k.name]); } if (!held.size) return null;
      const line = `${c.figures[CALS[0].id][0][0]} ${[...held].map(([n, names], i) => `${n}${i ? "" : " rounds"} of ${list(names, "or")}`).join(", or ")}`; if (!lines.includes(line)) lines.push(line);      // of two counts that come to the same, once
    }
    const rest = words.filter(w => !has(c.words, w)); if (!rest.length) return lines.join(". ");
    const score = c.parts.map(([name, t]) => [rest.some(w => has(t, w)) ? words.filter(w => has(t, w)).length : 0, name]), best = Math.max(...score.map(s => s[0]));
    return rest.every(w => c.parts.some(([, t]) => has(t, w))) ? [...lines, "Has: " + score.filter(s => s[0] === best).slice(0, 3).map(s => low(s[1])).join(", ")].join(". ") : null;
  }
  function most(ask) {                                 // more of a caliber than anything holds: how many the most is, of what has the other words; "" where that isn't what failed
    if (!ask.counts.length || !ask.of.length) return ""; const all = cards.filter(c => fits(c, { ...ask, counts: [] }) !== null).flatMap(c => counted(ask).map(k => [rounds(c, k), k.name])), n = Math.max(0, ...all.map(a => a[0])), words = ask.words.filter(w => !isName(w)); if (!n) return "";
    return `${words.length ? `With “${words.join(" ")}”, the most` : "The most one holds"} is ${n} rounds of ${list([...new Set(all.filter(a => a[0] === n).map(a => a[1]))], "or")}.`;
  }
  const parts = [...cards.map(c => c.el), ...all(".shelves h2, #none, .note, .foot")];      // what goes elsewhere on the page when cards come and go
  function look(first) {
    if (first) sift(); else Site.flow(parts, sift);
    clearTimeout(said); $("said").textContent = ""; said = setTimeout(() => { if (!first) $("said").textContent = shelf.n ? `${shelf.n} product${shelf.n === 1 ? "" : "s"}` : $("none").children[0].textContent; keep(); }, 600);      // once typing rests; not before one searched
  }
  function sift() {
    const ask = typed(), q = find.value.trim(), nothing = $("none"), [say, go] = nothing.children;
    for (const c of cards) { const say = fits(c, ask), has = c.el.querySelector(".has"); c.fits = say !== null; has.hidden = !say; has.textContent = say ? units(say) : ""; }
    for (const s of shelves) { s.n = s.cards.filter(c => c.fits).length; $("cats").querySelector(`[value="${s.id}"] span`).textContent = s.n; if (s.el) { s.el.hidden = !s.n || shelf.id && s !== shelf; if (s.n) s.el.dataset.n = Math.min(3, s.n); } }
    for (const c of cards) { c.el.hidden = !c.fits; if (c.el.closest("[hidden]")) c.el.classList.add("still"); }      // still: when it is back it doesn't open again
    const where = shelf.id && low(shelf.name), other = shelves.slice(1).filter(s => s.n); find.placeholder = `Search ${where || "products"}`; $("wipe").hidden = !find.value; for (const b of $("cats").children) press(b, b.value === shelf.id); slide($("cats"));
    nothing.hidden = shelf.n > 0; if (shelf.n) return; say.textContent = other.length ? `No “${q}” in ${where}. ${other.map(s => `${s.name} has ${s.n}.`).join(" ")}` : `Nothing for “${q}”. ${(ask.foreign || ask.numbers) && cards.every(c => fits(c, { ...ask, counts: [] }) === null) ? `The calibers are ${list(CALS.map(c => c.name), "and")}.` : most(ask) || "Try a caliber or a part, like “drawer”."}`;
    go.textContent = other.length ? `Show ${low(other[0].name)}` : "Clear search"; go.onclick = other.length ? () => { pick(other[0]); $("cats").querySelector("[aria-pressed=true]").focus(); } : clear;
  }
  function keep() { const p = new URLSearchParams(); if (shelf.id) p.set("in", shelf.id); if (find.value.trim()) p.set("q", find.value.trim()); try { history.replaceState(null, "", location.pathname + (p.size ? "?" + p : "") + location.hash); } catch { /* opened from a folder: the address stays */ } }
  const pick = s => { shelf = s; look(); }, clear = () => { find.value = ""; heard(); find.focus(); };
  function heard() { const id = named(); if (id && id !== asked) choose(id); if (id || typed().unsure !== asked) asked = id; look(); }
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

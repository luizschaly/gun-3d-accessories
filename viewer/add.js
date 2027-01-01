"use strict";
// Add to printing list, the navbar's main button: it adds what is on show, as many as stand there, to the list that print/list.js keeps; on the Playground the whole wall. It is in one place on every page. What it says of that stands beside it, over the navbar alone,
// and is read out; beside it is the way to the list, whose number site/site.js keeps. The list is of the site's own pieces: with a part changed in the Editor, the button says that the standard one is printed.
// And the way to this product's own page of the guide (print.html#see), here, on the Editor's card and in the product menu.
// A stack of two is two. Of what is the same for every caliber, as a machine, there is one row (Parts.listed())
//   Adding.sync()  what is on show has changed: the button's words and the links follow
//   Adding.see({id, v, front})  the address of a choice's own page of the guide; without one, of what is on show
const Adding = (() => {
  const bar = $("adds"), note = $("added"), LONG = "Add to printing list"; let timer = 0, read = 0, known = { cfg: null };
  const wall = () => mode === "playground", fronts = () => Object.keys(set.fronts || {});
  function shown() {                                   // {id: caliber, v: variant, front}; of the Playground's wall its first drawer, or the one to be placed next
    if (!wall()) return { id: cal.id, v: $("variant").value, front: FRONT.now };
    return PL.boxes[0] ? playKind(PL.boxes[0].drawers[0].d.id) : { id: PL.cal || cal.id, v: PL.variant, front: PL.front };
  }
  const choice = k => ({ product: PRODUCT.id, caliber: k.id, variant: k.v, ...(set.fronts && { front: k.front }) });
  const units = () => mode === "assemble" && productAnim(cal) ? 1 : layersOf(cal), unitSay = n => plural(n, (cfg.unit || "Tray").toLowerCase());      // how many are on show: an assembly of the product's own is always of one
  const see = (k = shown()) => "print.html#" + ["see", ...Object.values(choice(k))].map(encodeURIComponent).join("/");

  // ------------------------------------------------------------------ whether the list prints something else than what is on show
  // Every file that a choice prints, and the shape it is made from
  function filesOf(k) {
    const c = versionSet(k.v, k.front).calibers.find(c => c.id === k.id), all = Object.values({ ...c.files, ...(c.split && c.split.files) }).map(f => normPath(BASE + f));
    return [...all, ...[...Parts.pieces(cfg, BASE, choice(k)), ...Parts.wall(cfg, BASE, 1)].map(p => p.file)];
  }
  function changed() {
    const of = wall() ? [...new Set(PL.boxes.flatMap(b => b.drawers.map(({ d }) => d.id)))].map(playKind) : [shown()], edits = [...EDITS.values()].filter(E => E.product === PRODUCT.id && E.ops.length && of.some(k => isPartOf(E.path, k.id))); if (!edits.length) return false;
    if (known.cfg !== cfg) known = { cfg, all: new Set(set.calibers.flatMap(c => Object.keys(variantNames()).flatMap(v => (fronts().length ? fronts() : [FRONT.now]).flatMap(front => filesOf({ id: c.id, v, front }))))) };
    const mine = new Set(of.flatMap(filesOf)); return edits.some(E => mine.has(E.file) || !known.all.has(E.file));      // one that only another variant or front prints doesn't count
  }

  // ------------------------------------------------------------------ what it says
  function hide() { clearTimeout(timer); note.hidden = true; }
  const later = () => { clearTimeout(timer); timer = setTimeout(() => { if (note.matches(":hover, :focus-within")) later(); else hide(); }, 6000); };
  const beside = () => { const at = bar.getBoundingClientRect().left, free = at - $("modes").getBoundingClientRect().right; return free > 260 ? free : at; };      // px it may take: up to the pages' names where that is enough, else over them
  function say(title, more, whole = `${title}. ${more}`, bad = false, to) {      // to: [address, words] of the way on, where it is not the list
    const way = note.querySelector("a"), [href, words] = to || ["print.html#list", "Open the list"]; way.href = href; way.textContent = words; note.classList.toggle("unkept", !!to);
    $("addedsay").innerHTML = `<b>${esc(title)}</b>${more[0] === "," ? "" : " "}<span>${esc(more)}</span>`; note.classList.toggle("bad", bad); note.style.setProperty("--room", beside() + "px"); note.hidden = false; later();
    clearTimeout(read); $("addsaid").textContent = ""; read = setTimeout(() => { $("addsaid").textContent = whole; }, 40);      // the same words again are read again
  }
  function named(k) {
    const c = versionSet(k.v, k.front).calibers.find(c => c.id === k.id), names = variantNames(), low = t => t[0].toLowerCase() + t.slice(1);
    return [Parts.anyCaliber(cfg, choice(k)) ? PRODUCT.name : c.name, Object.keys(names).length > 1 && low(names[k.v] || k.v), set.fronts && `${low(set.fronts[k.front])} front`].filter(Boolean).join(", ");
  }
  const FULL = ["The list is full", "Take something off it first."];
  // Where this browser doesn't keep the list, it would be gone on the way to it. On a product's own page of the guide, adding and the list are one page
  const unkept = k => say("This browser keeps no list", "", "This browser keeps no list, so this wasn’t saved. Add it in the printing guide, on this product’s own page.", true, [see(k), "Add in the guide"]);

  // ------------------------------------------------------------------ adding
  function add() {
    const k = shown(), much = units(), i = PrintList.add({ ...Parts.listed(cfg, choice(k)), n: much }); if (i < 0) { say(...FULL, undefined, true); return; }
    if (!PrintList.kept()) return unkept(k);
    const n = PrintList.all()[i].n, own = changed() ? " The standard part is printed, without your change." : "";
    say(`${unitSay(much)} added`, n > much ? `, ${n} on your list` : "to your printing list", `${unitSay(much)} added to your printing list: ${named(k)}.${n > much ? ` ${n} of it now.` : ""}${own}`);
  }
  // The wall as the list keeps it: the drawers of a kind together, and what joins it, as the Playground's own print list counts it
  function wallNow() {
    const drawers = new Map(); for (const b of PL.boxes) for (const { d } of b.drawers) { const { id, v, front } = playKind(d.id), at = [id, v, front].join(); drawers.set(at, [id, v, front, (drawers.get(at) || [0, 0, 0, 0])[3] + 1]); }
    return { frames: PL.boxes.length, drawers: [...drawers.keys()].sort().map(at => drawers.get(at)), joints: Object.fromEntries(Object.entries(playCounts().n).sort()) };
  }
  function addWall() {                                 // one wall of a product at a time: another one is the same wall, built on
    if (!PL.boxes.length) { say("No wall yet", "Put a frame on the grid first.", undefined, true); return; }
    const now = wallNow(), all = PrintList.all(), same = r => r.product === PRODUCT.id && r.wall && JSON.stringify(r.wall) === JSON.stringify(now), at = all.some(same) ? -1 : all.findLastIndex(r => r.product === PRODUCT.id && r.wall), old = all[at], row = { product: PRODUCT.id, wall: now, n: Math.max(1, old ? old.n : 1) };
    if (old) PrintList.remove(at); let i = PrintList.add({ ...row, extra: old && old.extra }), lost = false; if (i < 0) { say(...FULL, undefined, true); return; }
    if (old) {                                         // the reader's number stays, and so do the pieces more or fewer of what this wall has too
      const has = new Set(PrintList.row(i, { [PRODUCT.id]: cfg }).map(p => p.key)), kept = Object.fromEntries(Object.entries(old.extra).filter(([k]) => has.has(k))); lost = Object.keys(kept).length < Object.keys(old.extra).length; if (lost) { PrintList.remove(i); i = PrintList.add({ ...row, extra: kept }); }
    }
    if (!PrintList.kept()) return unkept(shown());
    const n = PrintList.all()[i].n, own = changed() ? " The standard parts are printed, without your changes." : "", what = `your wall of ${plural(now.frames, "frame")}`, more = old ? n : 1, title = `${plural(more, "wall")} added`, whole = `${title} to your printing list: ${what}`;
    if (old) say(lost ? `${plural(more, "wall")} replaced` : title, lost ? ", some extras gone" : `in place of your earlier one${more > 1 ? "s" : ""}`, `${whole}, in place of your earlier one${more > 1 ? "s" : ""}.${lost ? " Of your changes to its pieces, those that this wall hasn't are gone." : ""}${own}`); else say(title, n > 1 ? `, ${n} on your list` : "to your printing list", `${whole}.${n > 1 ? ` ${n} of it now.` : ""}${own}`);
  }

  // ------------------------------------------------------------------ in step with the page
  function sync() {
    if (!cfg || !cal || !mode) return; const b = $("toadd"), href = see(), other = changed(), n = wall() ? 1 : units(), words = LONG + (n > 1 ? `: ${unitSay(n)}` : "") + (other ? ". The list prints the standard part, without your change" : ""); $("mhow").hidden = !buildOK(); $("adds").hidden = $("howto").hidden = !buildOK() || mode === "custom";      // the list prints the site's own pieces, not those of Custom size
    for (const id of ["howto", "mhow"]) if ($(id).getAttribute("href") !== href) $(id).href = href;
    $("addown").hidden = !other; if (b.getAttribute("aria-label") !== words) { b.setAttribute("aria-label", words); b.title = other ? "You changed a part in the Editor. The list prints the standard one" : wall() ? "Put this wall on the printing list" : n > 1 ? `Put these ${unitSay(n)} on the printing list` : "Put this one on the printing list"; }
  }
  $("toadd").onclick = () => { if (!cfg || !cal || !mode) return; address(); if (wall()) addWall(); else add(); };
  addEventListener("keydown", e => { if (e.key !== "Escape" || note.hidden) return; if (note.contains(document.activeElement)) $("toadd").focus(); hide(); e.preventDefault(); e.stopImmediatePropagation(); }, true);
  addEventListener("pointerdown", e => { if (!note.hidden && !bar.contains(e.target)) hide(); }, true);
  return { sync, see };
})();

"use strict";
// The home page. Its stage is the viewer itself in a frame (viewer.html?embed, viewer/embed.js): each part of the text in front of it (.act) has its
// own view there, with a control or two that work it. One caliber is chosen for the whole page, and its colour goes along to the others.
(() => {
  const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)], { esc, icon, slide, calm } = Site, small = matchMedia("(max-width: 760px), (max-width: 1000px) and (orientation: portrait)");
  const FACTS = JSON.parse($("facts").textContent), CALS = FACTS.calibers, byId = id => CALS.find(c => c.id === id);
  let cal = CALS.find(c => c.color === Site.keep.get("tint")) || CALS[0];
  const press = (b, on) => b.setAttribute("aria-pressed", on), fillTrack = r => r.style.setProperty("--f", (r.value - r.min) / (r.max - r.min));
  const segs = {}; for (const id of ["kind", "kindof", "nozzle", "papers"]) { const s = $(id); segs[id] = s.querySelector("[aria-pressed=true]").value; s.addEventListener("click", e => { const b = e.target.closest("button"); if (!b || b.value === segs[id]) return; segs[id] = b.value; for (const o of s.children) press(o, o === b); slide(s); s.dispatchEvent(new CustomEvent("pick")); }); }
  const plural = (n, one, more = one + "s") => `${n.toLocaleString("en")} ${n === 1 ? one : more}`, hm = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;

  // ---------------------------------------------------------------- the stage
  const WALL = "#cartridge-slider/playground/0,0=308-win~foam+22-lr~foam+9mm-luger~foam+357-mag~foam;1,0=9mm-luger~foam+45-acp~foam+357-mag~foam+38-tpc~foam+22-lr~foam;2,0=357-mag~foam+38-tpc~foam+22-lr~foam+308-win~foam;3,0=45-acp~foam+38-tpc~foam+308-win~foam+9mm-luger~foam+45-acp~foam/r,v:foam";
  const WALL_SMALL = "#cartridge-slider/playground/0,0=308-win~foam+22-lr~foam+9mm-luger~foam;1,0=45-acp~foam+357-mag~foam+38-tpc~foam;2,0=357-mag~foam+9mm-luger~foam+45-acp~foam/r,v:foam", VIEW = [-1.12, 0.2, 1.02];
  const stage = $("stage"), at = (page, flags) => `#cartridge-slider/${page}${cal.id}/${segs.kind}/1/${flags}`;
  let S = null, act = "", wanted = "", asks = "", on = "", risen = false, timer = 0, physics = false, plan = "#cartridge-slider/playground/0,0=308-win~foam;1,0=9mm-luger~foam+22-lr~foam/nobase,v:foam";
  const text = q => S.text(q).replace(/(\d) (?=(?:h|g|kg|mm|MPa|%)(?!\w))/g, "$1\u00a0").replace(/h (?=\d\d\b)/g, "h\u00a0"), say = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
  // What each part shows: its address in the viewer, what happens once it is there, and what its controls say
  const ACTS = {
    wall: { name: "The wall", hash: () => small.matches ? WALL_SMALL : WALL, ready() {
      S.look(...VIEW, risen ? 900 : 0);
      if (risen) S.drawers(cal.id); else { risen = true; S.rise(); }
    } },
    inside: { name: "Inside", hash: () => at("", `r${cal.box.n},shut`), ready() { const to = +$("apart").value || (this.seen ? 0 : 88); this.seen = true; apart(to); S.look(-0.98, 0.52, 1, 0); if (to) S.apart(to / 100, 1300); } },
    build: { name: "Build it", hash: () => at("build/", this_step), ready() { if (!this_step) S.step(S.steps().first); this.says(); }, says() {
      const b = S.steps(); if (!b.all) return; this_step = `s${b.at + 1}`; say("stepname", b.title); say("stepnum", `${b.at + 1} of ${b.all}`); say("stepsay", b.say); $("stepbar").style.setProperty("--f", (b.at + 1) / b.all);
      $("stepback").disabled = !b.at; $("stepnext").disabled = b.at === b.all - 1; $("stepplay").disabled = false; $("stepplay").innerHTML = icon(b.playing ? "pause" : b.at === b.all - 1 ? "restart" : "play") + (b.playing ? "Stop" : b.at === b.all - 1 ? "From the start" : "Play");
    } },
    stress: { name: "Stress", hash: () => at("stress/", `out127,top${$("ontop").value}`), says() { say("stresssay", text("slead") + (text("sweighs") ? ` ${text("sweighs")}.` : "")); say("rampt", text("rampt")); } },
    drop: { name: "Drop it", hash: () => physics ? at("try/", `r${cal.box.n}${$("onbase").checked ? ",base" : ""}`) : at("", `r${cal.box.n},shut`), ready() { if (!physics) { S.apart(0, 0); return; } $("dropit").disabled = false; $("dropit").textContent = "Drop it"; $("putback").hidden = $("basel").hidden = false; if (this.go) { this.go = false; S.drop(); } this.says(); }, says() { if (physics && text("trysay")) say("dropsay", text("trysay")); } },
    plan: { name: "Plan yours", hash: () => plan, more: true, ready() { S.press(`#pcals [data-id="${cal.id}"]`); S.look(-1.05, 0.42, 1.02, 700); this.says(); }, says() { plan = S.address(); $("planlink").href = "viewer.html" + plan; say("plansay", $("planload").checked && text("#shelfres .lead") || text("#play .lead") || text("#play > .soft")); } },
  };
  let this_step = "";
  function place() { const a = stage.getBoundingClientRect(), r = $("room").getBoundingClientRect(), top = small.matches ? r.top : a.top; if (S && r.width) S.room(r.left - a.left, r.top - top, r.width, r.height); }
  function show(name, again) {                         // this part's view on the stage; again: the same part, with something else chosen
    if (name === act && !again) return; const first = !act; act = stage.dataset.act = name;
    for (const a of $("chapters").children) a.setAttribute("aria-current", a.dataset.act === name); slide($("chapters"));
    clearTimeout(timer); if (S) timer = setTimeout(go, first || again ? 0 : 240);      // not for a part one only scrolls past
  }
  function go() {                                      // asks: the part that asked for the address wanted; on: the part whose view is up. What the stage says in between is about neither
    if (on === "plan") plan = S.address();                // as it was left
    place(); const A = ACTS[act], hash = A.hash(), same = on && hash === wanted; asks = act; wanted = hash; if (same) { up(); return; }
    on = ""; stage.classList.add("busy"); S.go(hash, A.more);
  }
  function up() { const A = ACTS[on = asks]; stage.classList.add("live"); stage.classList.remove("busy"); if (on !== act) return; if (A.ready) A.ready(); if (A.says) A.says(); }
  window.stageTold = (what, more) => {                 // from the frame
    if (what === "search") { Site.palette(); return; } if (!S) return;
    if (what === "ready") { if (more === wanted) { place(); up(); } }
    else if (on !== act) return;
    else if (what === "risen") { if (act === "wall") S.drawers(cal.id); }
    else if (what === "changed") { if (ACTS[act].says) ACTS[act].says(); }
    else if (what === "caliber") choose(more, true);
  };
  function still(later) {                              // no 3D here: a finished picture, and the words; later: it could be had, and a button asks for it
    document.body.classList.add("still"); const i = $("lines"), one = i.closest("picture").querySelector("source"); one.srcset = "assets/site/wall-small.webp"; i.src = "assets/site/wall.webp"; i.alt = i.alt.replace(", drawn in lines", "");
    if (later) { const b = document.createElement("button"); b.className = "btn live3d"; b.innerHTML = icon("eye") + "Load the live model, 2 MB"; b.onclick = () => { b.remove(); document.body.classList.remove("still"); risen = true; raise(true); }; stage.append(b); }
  }
  function raise(asked) {
    if (!act) show(here().dataset.act); const can = !!document.createElement("canvas").getContext("webgl2"), net = navigator.connection || {}; if (!can || location.protocol === "file:") { still(); return; } if (asked !== true && (net.saveData || /2g/.test(net.effectiveType))) { still(true); return; }
    const f = document.createElement("iframe"); f.setAttribute("aria-label", "The model, live"); f.tabIndex = -1; f.src = "viewer.html?embed" + ACTS[act].hash();
    f.onload = () => { const w = f.contentWindow; if (!w.Stage) { still(); return; } S = w.Stage; go(); }; stage.prepend(f);
  }
  if (document.readyState === "complete") setTimeout(raise); else addEventListener("load", () => (window.requestIdleCallback || setTimeout)(raise, { timeout: 600 }));
  $("chapters").innerHTML = Object.entries(ACTS).map(([k, a]) => `<a href="#${k === "wall" ? "show" : k}" data-act="${k}">${a.name}</a>`).join("");
  const middle = () => innerHeight * (small.matches ? .7 : .5), here = () => all(".act").filter(a => a.getBoundingClientRect().top <= middle()).pop() || document.querySelector(".act");      // the part being read
  let seen = null;
  function watch() { if (seen) seen.disconnect(); seen = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) show(e.target.dataset.act); }, { rootMargin: small.matches ? "-70% 0px -29% 0px" : "-50% 0px -49% 0px" }); for (const a of all(".act")) seen.observe(a); }
  watch(); small.addEventListener("change", watch); addEventListener("resize", place);

  // ---------------------------------------------------------------- the controls in front of it
  const apart = v => { $("apart").value = v; $("apartv").textContent = `${Math.round(v)} %`; fillTrack($("apart")); };
  $("apart").oninput = e => { const v = +e.target.value; apart(v); if (S) S.apart(v / 100, 0); }; $("apart").onchange = e => { if (S) S.apart(e.target.value / 100, 420); };
  $("kind").addEventListener("pick", () => { if (S) show(act, true); });
  $("stepback").onclick = () => S.press("bback"); $("stepnext").onclick = () => S.press("bnext"); $("stepplay").onclick = () => S.press("bplay");
  $("ontop").oninput = e => { $("ontopv").textContent = e.target.value; fillTrack(e.target); if (S && act === "stress") S.set("sabove", e.target.value); };
  $("dropit").onclick = () => { if (!S) return; if (physics) { S.drop(); return; } physics = ACTS.drop.go = true; $("dropit").disabled = true; $("dropit").textContent = "Loading the physics"; show("drop", true); };
  $("putback").onclick = () => S.press("trestart"); $("onbase").onchange = () => show("drop", true);
  $("planundo").onclick = () => S.press("pundo"); $("planclear").onclick = () => S.press("pclear"); $("planload").onchange = e => S.set("pload", e.target.checked);

  // ---------------------------------------------------------------- the caliber, for the whole page
  for (const l of all("[data-line]")) l.append(...CALS.map(c => calButton(c, c.name, () => choose(c.id))));
  function choose(id, inside) {                        // inside: it was chosen on the stage, which shows it already
    cal = byId(id); Site.tint(cal.color); for (const l of all("[data-line]")) { for (const b of l.children) press(b, b.dataset.id === id); slide(l); }
    for (const a of all("[data-to]")) a.href = a.dataset.to.replace("{cal}", id); for (const r of all("#table tr[data-id]")) r.setAttribute("aria-selected", r.dataset.id === id);
    reckon(); paper();
    if (inside || !S || !act) return; if (act === "wall") { if (on === "wall") S.drawers(id); } else if (act === "plan") S.press(`#pcals [data-id="${id}"]`); else { this_step = ""; show(act, true); }
  }
  $("table").addEventListener("click", e => { const r = e.target.closest("tr[data-id]"); if (r) choose(r.dataset.id); });

  // ---------------------------------------------------------------- how much storage: boxes or trays for this many rounds, and what they take
  function reckon() {
    const box = segs.kindof === "box", k = cal[box ? "box" : "tray"], R = +$("many").value, n = Math.ceil(R / k.n), last = R - (n - 1) * k.n, [w, d, h] = k.mm, once = k["once" + segs.nozzle], what = box ? ["box", "boxes"] : ["tray", "trays"], { base, key, rail } = FACTS;
    const most = box ? Math.floor(320 / h) : Math.floor(230 / h), rows = Math.max(1, Math.min(most, n, Math.ceil(Math.sqrt(n * w / h * 0.62)))), cols = Math.ceil(n / rows);
    $("manyv").textContent = R; fillTrack($("many")); const pile = $("pile"), px = Math.min(1.3, (pile.clientWidth - 3 * cols) / (cols * w), 196 / (rows * h)); pile.style.setProperty("--px", px + "px"); pile.style.setProperty("--bw", w); pile.style.setProperty("--bh", h);
    while (pile.childElementCount > cols) pile.lastChild.remove(); while (pile.childElementCount < cols) pile.append(document.createElement("div"));
    [...pile.children].forEach((col, i) => { const m = i < cols - 1 ? rows : n - rows * (cols - 1); while (col.childElementCount > m) col.lastChild.remove(); while (col.childElementCount < m) col.append(document.createElement("i")); for (const b of col.children) { b.textContent = w * px > 52 ? cal.label : ""; b.style.removeProperty("--full"); } });
    pile.lastChild.lastChild.style.setProperty("--full", last / k.n);
    $("sum").textContent = `${plural(n, ...what)} for ${plural(R, "round")} of ${cal.name}` + (last < k.n ? `, with room for ${k.n - last} more.` : ".");
    const kg = v => v < 1 ? `${Math.round(v * 1000)} g` : `${v.toFixed(v < 9.95 ? 2 : 1)} kg`, own = k.full - k.n * cal.round_g, all = i => n * k[segs.nozzle][i] + (box ? cols * base[segs.nozzle][i] + n * key[segs.nozzle][i] : 0);      // a base under each stack of boxes, a key to each box
    $("sumfacts").innerHTML = [["Size", box ? `${Math.round(cols * w + rail)} × ${Math.round(d + base.toe)} mm, ${Math.round(rows * h + rail + base.t)} high` : `${plural(cols, "stack")} of ${w} × ${d} mm, ${Math.round(rows * h + k.top)} high`], ["Weight, all full", kg((n * own + R * cal.round_g + (box ? cols * base["0.4"][1] + n * key["0.4"][1] : 0)) / 1000)], ["Print time", hm(all(0))], ["Filament", kg(all(1) / 1000)], box && ["Counted in", `${plural(cols, "base")}, ${plural(n, "key")}`], once && ["Fit test, once", `${hm(once[0])}, ${Math.round(once[1])} g`]].filter(Boolean).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
    const to = `viewer.html#cartridge-${box ? "slider" : "inserts"}/build/${cal.id}/foam/1/`; $("sumfiles").href = to + "files"; $("sumplan").href = to + "plan";
  }
  $("many").oninput = reckon; for (const id of ["kindof", "nozzle"]) $(id).addEventListener("pick", reckon); addEventListener("resize", reckon);

  // ---------------------------------------------------------------- the file a caliber is
  const SAYS = { name: "Engraved on the box and in the tray", label: "On the front, the lid and the end faces", color: "Drawers, lids, and this page", round_g: "What a round weighs: the load in Stress and Try it", rim_diameter: "Every hole is 1 mm over this", overall_length: "How tall a box has to be", case_base_diameter: "The hole in the foam is 0.9 of this" };
  function paper() {
    const v = (k, x) => `<span data-say="${SAYS[k]}" title="${SAYS[k]}">${typeof x === "string" ? `"${esc(x)}"` : x}</span>`, c = cal.cartridge, line = (k, x, end = ",") => `"${k}": ${v(k, x)}${end}`;
    $("json").innerHTML = `{\n  ${line("name", cal.name)}\n  ${line("label", cal.label)}\n  ${line("color", cal.color)}\n  ${line("round_g", cal.round_g)}\n  "cartridge": {\n    ${line("rim_diameter", c.rim_diameter)}\n    ${line("overall_length", c.overall_length)}\n    ${line("case_base_diameter", c.case_base_diameter, "")}\n  }\n}`;
  }
  $("papers").addEventListener("pick", () => { for (const id of ["json", "run"]) $(id).hidden = id !== segs.papers; });
  $("copy").onclick = async () => { const b = $("copy"); try { await navigator.clipboard.writeText($(segs.papers).textContent); b.innerHTML = icon("check"); b.setAttribute("aria-label", "Copied"); setTimeout(() => { b.innerHTML = icon("copy"); b.setAttribute("aria-label", "Copy"); }, 1600); } catch { getSelection().selectAllChildren($(segs.papers)); } };

  // ---------------------------------------------------------------- the search knows this page too
  Site.commands("Caliber", () => CALS.map(c => ({ title: c.name, sub: `${c.box.n} to a box, ${c.tray.n} to a tray`, color: c.color, on: c === cal, words: c.label, run: () => choose(c.id) })), true);
  Site.commands("On this page", () => [["show", "The wall", "wall"], ["inside", "Take one apart", "apart"], ["build", "Build it, step by step", "build"], ["stress", "See what it carries", "stress"], ["drop", "Drop it", "try"], ["plan", "Plan your wall", "wall"], ["calibers", "How much storage do you need?", "box"], ["steps4", "From file to shelf", "next"], ["tested", "What is worked out, and what isn’t", "check"]].map(([id, title, icon]) => ({ title, icon, run: () => Site.goTo(id) })), true);

  for (const r of all("input[type=range]")) fillTrack(r);
  choose(cal.id, true); const glide = () => { for (const s of all(".seg, .lineup")) slide(s); }; glide(); addEventListener("resize", glide); if (document.fonts) document.fonts.ready.then(() => { glide(); reckon(); });
})();

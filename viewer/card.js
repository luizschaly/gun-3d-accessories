"use strict";
// The card: the one panel over the stage. It shows one face at a time: a page's main face (data-main), or another one, behind a button (data-go) and with a way back at its top.
// It knows nothing of what is on the faces: they are viewer.html's (.face[data-face], each with the pages it is for in data-for), and what fills them listens for the event "face" on the document.
//   Card.main(mode)  the page changed: its main face, or no card where it has none
//   Card.go(name, {from, keep, title})  another face. from: the button that opened it: the focus goes to the face's title now, and back to that button later. keep: false: only a look,
//                    while the pointer is on something; the main face alone makes way for it, and the focus stays where it is. title: else the face's data-title. -> whether it is there now
//   Card.back(all)   to the face before; all: to the main one
//   Card.has(name)   whether it is shown or among those gone through to the one shown; Card.leave(name): to what was there before it
//   Card.holds(f)    f lets go of something and says so: Esc asks it before it closes a face
//   Card.fold(on)    put away to its top line, or there again; without on: the other way round
//   Card.turn(list, change)  change() makes other words of what list() finds on the face shown (the next step): they move as another face's do
//   Card.focus()     the keyboard on the title of the face shown
//   Card.on, Card.at, Card.folded  whether this page has the card, the name of the face it shows, whether it is put away
// Controls that several faces show are lent to the one that has the page (data-takes: their id).
// A face with data-view has the View button beside its title.
// How it moves (the times are site.css's): the card has its new face and its new height at once, so nothing on it goes from under the pointer and the model is framed once; then the plate's upper edge
// springs there, the old words fade where they stood (.leaving: inert, out of reach at once), and then the new ones rise a little and fade in, but for warnings and verdicts (data-now, .warn…), which are there at
// once. Only a face, a step and putting it away move; words and figures that change on a face don't.
const Card = (() => {
  const el = $("card"), faces = [...el.querySelectorAll(".face")], homes = new Map();
  const held = []; let mode = "", at = "", trail = [], look = false, folded = false;      // trail: [{name, title, from}], the faces gone through to this one; look: only while the pointer is on something
  const face = name => faces.find(f => f.dataset.face === name && f.dataset.for.split(" ").includes(mode)), first = () => faces.find(f => "main" in f.dataset && f.dataset.for.split(" ").includes(mode))?.dataset.face || "";
  // ---- how it moves
  const plate = $("cplate"), NOW = "[data-now], .warn, .bad, .verdict", still = () => Site.still() || !el.offsetHeight, tall = () => plate.getBoundingClientRect().height, solid = e => +getComputedStyle(e).opacity;
  let high = 0, turned = -1e4, turning = 0;         // the height the plate goes to; when a face or a step came last
  function edge(from) { high = el.offsetHeight; const by = from - high; if (Math.abs(by) < 1) Site.stop(plate); else Site.move(plate, { top: -1 - by + "px" }, "--grow", "--spring", { to: { top: "-1px" } }); }
  new ResizeObserver(() => { const by = el.offsetHeight - high; if (by && high && !still() && performance.now() - turned < Site.timeOf("--grow")) edge(tall() - by); else high = el.offsetHeight; }).observe(el);      // what fills a face came a little later: the edge goes on to there from where it is
  const words = e => e.matches(NOW) ? [] : e.querySelector(NOW) ? [...e.children].flatMap(words) : [e], come = (list, from = 0) => { for (const e of list) Site.move(e, { opacity: from, translate: "0 6px" }, "--in", "--out", { after: from ? "" : "--swap" }); };      // once the old ones are gone, so that no two texts are read through each other
  function rest(f) { Site.stop(f); f.classList.remove("leaving"); f.inert = false; f.style.cssText = ""; for (const s of f.querySelectorAll("[data-takes]")) s.style.height = ""; }
  function away(e, done, r = e.getBoundingClientRect(), from = solid(e)) {       // it fades where it stood, r; the card stands on its bottom edge, so that is counted from there
    const c = el.getBoundingClientRect(); e.classList.add("leaving"); e.inert = true; Object.assign(e.style, { position: "absolute", left: r.left - c.left - 1 + "px", bottom: c.bottom - r.bottom - 1 + "px", width: r.width + "px", height: r.height + "px", margin: 0 });
    Site.move(e, { opacity: from }, "--swap", "", { to: { opacity: 0 }, done });
  }
  function ghost(e) {                                  // a copy of words that become others, without their ids, to fade in their place
    const r = e.getBoundingClientRect(), s = getComputedStyle(e), from = solid(e), g = e.cloneNode(true); if (!r.width || from < .05) return; for (const x of [g, ...g.querySelectorAll("[id], [data-for]")]) for (const k of ["id", "data-for"]) x.removeAttribute(k);
    if (e.id === "ctop") [...g.children].forEach((x, i) => e.children[i].offsetWidth || x.remove()); else for (const k of ["fontSize", "fontWeight", "fontStretch", "lineHeight", "letterSpacing", "color"]) g.style[k] = s[k];
    g.setAttribute("aria-hidden", "true"); el.append(g); away(g, () => g.remove(), r, from);
  }
  const gone = () => { for (const g of el.querySelectorAll(":scope > .leaving[aria-hidden]")) { Site.stop(g); g.remove(); } };
  const again = f => { const s = f?.matches(".leaving") ? solid(f) : 0; if (f) rest(f); return s; };      // a face is wanted again, perhaps in the middle of its leaving: -> how much of it was still seen
  // The card changes. moves: whether that is seen; then leave() has the old words fade and arrive() has the new ones come, and the edge goes from where it is to the new height
  function turnTo(moves, leave, change, arrive) { if (!moves) { change(); return; } const from = tall(); gone(); leave(); turned = performance.now(); change(); arrive(); edge(from); }

  function put(name, title) {
    const was = at, now = face(name), main = name === first(), old = faces.find(f => !f.hidden), other = old && old !== now, lost = old?.contains(document.activeElement), back = again(now); at = name;
    turnTo(other && !folded && !still(), () => { ghost($("ctop")); away(old, () => rest(old)); }, () => {
      for (const f of faces) f.hidden = f !== now;
      if (now && was !== name) now.scrollTop = 0;
      $("ctitle").textContent = main ? "" : title || now?.dataset.title || ""; el.classList.toggle("main", main); el.classList.toggle("view", !!now && "view" in now.dataset); if (lost && now && !look && was !== name) focus();
      document.dispatchEvent(new CustomEvent("face", { detail: { at, was } }));
    }, () => { come([$("ctop")]); if (now) come(words(now), back); }); glide();
  }
  function focus(to) {                                 // back to the button that opened a face (drawn again since, perhaps), or to the title of the one shown
    const b = to && (to.isConnected ? to : to.id && $(to.id)); (b && b.offsetWidth ? b : at === first() ? face(at).querySelector("h2") : $("ctitle"))?.focus({ preventScroll: true });
  }
  function lend() {                                    // each control to the face of this page that takes it; without one, home
    const slots = [...el.querySelectorAll("[data-takes]")];
    for (const id of new Set(slots.map(s => s.dataset.takes))) {
      const it = $(id), slot = slots.find(s => s.dataset.takes === id && s.closest(".face").dataset.for.split(" ").includes(mode)); if (!homes.has(it)) { const mark = document.createComment(""); it.before(mark); homes.set(it, mark); }
      if (slot) { const left = it.closest(".face:not([hidden])"), room = it.offsetHeight; if (left && left !== slot.closest(".face") && !still()) it.closest("[data-takes]").style.height = room + "px"; slot.append(it); } else homes.get(it).after(it);
    }
  }
  const card = {
    get on() { return !!at; }, get at() { return at; }, get folded() { return folded; },
    main(to) {
      if (to === mode) return; mode = to; trail = []; look = false; const name = first();
      lend(); el.hidden = !name; put(name);
    },
    go(name, { from = null, keep = true, title } = {}) {
      if (!face(name) || !keep && (folded || at !== first() && !look)) return false;
      if (folded) card.fold(false);
      if (keep) {
        const n = trail.findIndex(t => t.name === name), under = look ? first() : at;
        if (n >= 0) trail.length = n; else if (under !== name) trail.push({ name: under, title: $("ctitle").textContent, from });
        if (name === first()) trail = [];
      }
      look = !keep; put(name, title); if (keep && from) focus(); return true;
    },
    has: name => at === name || trail.some(t => t.name === name), leave(name) { while (name !== first() && card.has(name)) card.back(); }, holds: f => held.push(f),
    back(all) {
      if (at === first()) return false;
      const inside = el.contains(document.activeElement), to = look ? null : all ? trail[0] : trail.at(-1); if (all || look) trail = []; else trail.pop();
      look = false; put(to ? to.name : first(), to?.title); if (inside) focus(to?.from); return true;
    },
    turn(list, change) {
      const soon = performance.now() - turned < Site.timeOf("--in");      // soon: hurried through, each is there to be read at once
      turnTo(!folded && !still(), () => { if (!soon) list().forEach(ghost); el.classList.add("turning"); clearTimeout(turning); turning = setTimeout(() => el.classList.remove("turning"), Site.timeOf("--in")); }, change, () => { if (soon) list().forEach(Site.stop); else come(list()); });
    },
    focus: () => folded ? $("cfold").focus({ preventScroll: true }) : focus(),
    fold(on = !folded) {
      if (on && el.contains(document.activeElement)) $("cfold").focus({ preventScroll: true });      // what had it is put away
      const f = face(at), back = again(f); turnTo(f && on !== folded && !still(), () => { if (on) away(f, () => rest(f)); }, () => { folded = on; el.classList.toggle("folded", on); }, () => { if (!on) come(words(f), back); });
      const say = on ? "Show the card" : "Hide the card"; $("cfold").title = say + " (P)"; $("cfold").setAttribute("aria-label", say); $("cfold").setAttribute("aria-expanded", !on); relayout(); glide();
    },
  };
  el.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) card.go(b.dataset.go, { from: b }); });
  $("cback").onclick = () => card.back(); $("cfold").onclick = () => card.fold();
  $("ctitle").addEventListener("keydown", e => {       // the keyboard is on the title when a face opens: the keys that scroll do so with the face under it
    const f = face(at), by = { " ": f.clientHeight * (e.shiftKey ? -.85 : .85), PageDown: f.clientHeight * .85, PageUp: -f.clientHeight * .85, ArrowDown: 40, ArrowUp: -40, Home: -1e5, End: 1e5 }[e.key];
    if (by && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); f.scrollBy(0, by); }
  });
  // Esc: one thing at a time. An open menu goes first (ui.js), so this looks before that does
  addEventListener("keydown", e => { if (e.key === "Escape" && at && !e.target.closest?.("dialog") && !$("menu").open && !held.some(f => f())) card.back(true); }, true);
  return card;
})();

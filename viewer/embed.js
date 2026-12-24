"use strict";
// The viewer as the home page's stage (viewer.html?embed, in a frame): the model alone. The page around it (site/home.js) says through Stage what to
// show and where there is room for it, and is told what happened here by its own stageTold(what, more):
// "ready" (that address is on the stage), "risen", "changed" (the words on a panel), "caliber", "search".
if (EMBED.on) {
  let asked = "", late = false, watch = 0, pulling = 0, rising = 0, tiles = false;
  const tell = (what, more) => { try { if (parent.stageTold) parent.stageTold(what, more); } catch (e) { console.warn(e); } };
  const ease = f => 1 - (1 - Math.max(0, Math.min(1, f))) ** 3;
  function over(ms, f, done) { const t0 = performance.now(), id = { raf: 0 }; const step = now => { const t = calmed.matches ? 1 : Math.max(0, Math.min(1, (now - t0) / ms)); f(t); if (t < 1) id.raf = requestAnimationFrame(step); else if (done) done(); }; step(t0); return id; }
  Object.assign(LOOK, { style: "realistic", edges: false, grid: true }); sound = false;
  // The wall: rounds in a drawer that is shut can't be seen, so they aren't drawn; the places for more boxes show only while one plans a wall
  function dress() { for (const it of PL.items) if (it.name === "Rounds") it.alpha = it.box.b.open > 1 ? 1 : 0; if (!tiles && PL.tileItems.length) { PL.tileItems = []; playScene(); } }
  function pull(to, ms = 760) {                        // the wall's drawers: to(box) mm out each, one after the other
    cancelAnimationFrame(pulling.raf); const from = PL.boxes.map(b => b.b.open), goal = PL.boxes.map(to), late = goal.map((g, n) => g > from[n] ? 0.05 * n : 0), all = 1 + Math.max(0, ...late);
    pulling = over(ms * all, t => { PL.boxes.forEach((b, n) => playSlide(b, from[n] + (goal[n] - from[n]) * ease(t * all - late[n]))); dress(); });
  }
  EMBED.click = e => {                                 // on a box of the wall: its drawer out, or in
    if (tiles) { playClick(e); return; } const box = (playTarget(e) || {}).box; if (!box) return; const out = box.b.open < playTravel() / 2;
    pull(b => b === box ? out ? playTravel() : 0 : b.b.open, 520); if (out) tell("caliber", box.c.id);
  };
  const there = () => { const { prod, rest } = splitHash(asked); return !!cfg && prod === PRODUCT && mode === pageOf(rest)[0] && !$("sheet").inert && items.length > 0 && !blank && ($("status").hidden || mode === "stress" && ST.list.length > 0); };
  function open(hash) { const { prod, rest } = splitHash(hash); if (prod !== PRODUCT) useProduct(prod, rest); else { editOff(true); editRead(rest); setMode(...pageOf(rest)); } }
  function wait() { cancelAnimationFrame(watch); const h = asked, look = () => { if (h !== asked) return; if (late && cfg) { late = false; open(h); } if (!late && there()) { if (mode === "playground") { if (tiles) playTool("add"); else { PL.tool = "none"; playHover(null); } dress(); } tell("ready", h); } else watch = requestAnimationFrame(look); }; look(); }
  const el = q => /^[\w-]+$/.test(q) ? $(q) : document.querySelector(q);
  window.Stage = {
    room(x, y, w, h) { EMBED.room = [x, y, w, h]; if (cam.free) relayout(); },
    go(hash, more = false) {                           // an address of the viewer; more: a wall that can grow
      cancelAnimationFrame(rising.raf); cancelAnimationFrame(pulling.raf); if (mode !== "build") LOOK.grow = null; tiles = more; asked = hash;
      if (cfg) open(hash); else late = hash !== location.hash;      // still loading: this one once it can be opened, unless it is what the page starts with
      wait();
    },
    look(theta, phi, near = 1, ms = 900, out) {        // from this side; near: 1 just fits the room, less is closer; out: with room for a shut wall's drawers
      const b = mode === "playground" ? bounds(PL.items) : cam.box; if (!b) return; if (out) b[0][1] -= playTravel(); cam.box = b; cam.space = freeArea(); const fit = fitDist(b, cam.space, theta, phi), turn = 2 * Math.PI, now = cam.theta;
      moveTo({ theta: now + ((theta - now + Math.PI) % turn + turn) % turn - Math.PI, phi, fit, dist: fit * near, target: b[0].map((v, a) => (v + b[1][a]) / 2), free: cam.space }, !ms, ms);
    },
    rise(ms = 2600) {                                  // the wall prints itself, once: from the floor up
      const b = bounds(items), [z0, z1] = b ? [b[0][2], b[1][2] + 1] : [0, 1]; cancelAnimationFrame(rising.raf);
      rising = over(ms, t => { LOOK.grow = t < 1 ? z0 + (z1 - z0) * (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) : null; redraw(); }, () => tell("risen"));
    },
    drawers(id) { pull(b => b.c.id === id ? playTravel() : 0); },
    apart(by, ms = 900) {                              // the box on the stage comes apart so far (0 to 1), and the view takes it all in
      const from = APART.by; APART.by = by; arrange(); const b = bounds(items); APART.by = from; arrange(); if (ms) frameAll(true, b, ms); cancelAnimationFrame(rising.raf);
      rising = over(ms || 1, t => { APART.by = from + (by - from) * ease(t); arrange(); }, () => tell("changed"));
    },
    drop() {                                           // Try it: picked up, a little askew, and let go
      if (!TR.data) return; tryRestart(); const q = TR.data.qpos, a = 0.16; q[2] += 0.09; [q[3], q[4], q[5], q[6]] = [Math.cos(a / 2), Math.sin(a / 2) * .8, Math.sin(a / 2) * .6, 0]; TR.lib.mj_forward(TR.sim, TR.data); tryApply(); tryKick();
    },
    steps() { const S = BD.steps[BD.at] || {}, last = BD.steps.length && BD.steps[BD.steps.length - 1].phase; return { at: BD.at, all: BD.steps.length, first: Math.max(0, BD.steps.findIndex(s => s.phase === last)), title: S.title, say: S.say, playing: BD.playing || BD.run }; },
    step(n) { BD.run = false; buildGo(n); },
    set(q, value) { const e = el(q); if (e.type === "checkbox") { if (e.checked !== value) e.click(); } else { e.value = value; for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); } },
    press(q) { const e = el(q); if (e) e.click(); },
    text(q) { const e = el(q); return e ? e.textContent.trim() : ""; },
    state(q, name) { const e = el(q); return e && (name in e ? e[name] : e.getAttribute(name)); },
    address: () => address(),                          // with the last change in it, which the address bar gets a moment later
  };
  let soon = 0; new MutationObserver(() => { soon ||= setTimeout(() => { soon = 0; tell("changed"); }, 60); }).observe($("sheet"), { childList: true, subtree: true, characterData: true });
  // The keys are the page's: none of the viewer's own act here, and the search is asked for there
  addEventListener("keydown", e => { e.stopImmediatePropagation(); if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" || e.key === "/") { e.preventDefault(); tell("search"); } }, true);
}

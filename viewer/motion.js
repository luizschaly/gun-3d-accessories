"use strict";
// Pause and slow motion, on Try it of every product: TR.speed and LV.speed, 1, .5, .25, or 0 while it is paused. Only time goes slower or stops: a step of the physics is what it always is, so what happens is the same. The view turns, pieces are picked and
// friction is read while it stands. Simulate has speeds of its own.
// The controls are where viewer.html says data-motion="pause" or "speed": on the page's main face, and beside the title of the face "friction", which a phone shows instead of it.
const Motion = (() => {
  const RATES = [[1, "1×", "As fast as it is"], [.5, "½×", "Half as fast"], [.25, "¼×", "A quarter as fast"]], all = kind => document.querySelectorAll(`[data-motion=${kind}]`); let rate = 1;      // the speed it has when it isn't paused
  const page = () => mode === "try" ? TR : mode === "live" ? LV : null;
  for (const s of all("pause")) { s.innerHTML = `<button class="btn icon" title="Pause (Space)" aria-label="Pause" aria-pressed="false">${icon("pause")}</button>`; s.firstChild.onclick = () => toggle(); }
  for (const s of all("speed")) { s.className = "seg"; s.setAttribute("role", "group"); s.setAttribute("aria-label", "Speed"); s.innerHTML = RATES.map(([v, t, say]) => `<button value="${v}" title="${say}">${t}</button>`).join(""); s.onclick = e => { const b = e.target.closest("button"); if (b) go(+b.value); }; }
  function set(speed) { const P = page(); if (!P) return; P.speed = speed; show(); if (P === LV) { liveTell({ speed }); tick(liveFrame); } else tryKick(); }
  function go(v) { rate = v; if (page()?.speed) set(v); else show(); }      // paused it stays so: it goes on at that speed
  function toggle() { const P = page(); if (!P) return; set(P.speed ? 0 : rate); $("bsaid").textContent = P.speed ? "It goes on" : "Paused"; }
  function show() {                                    // the buttons, as it is now
    const P = page(), stopped = !!P && !P.speed; for (const s of all("pause")) { const b = s.firstChild; press(b, stopped); if (b.dataset.is !== String(stopped)) { b.dataset.is = stopped; b.innerHTML = icon(stopped ? "play" : "pause"); } }
    for (const s of all("speed")) for (const b of s.children) press(b, +b.value === rate); glide();
  }
  addEventListener("keydown", e => {                   // as in Simulate
    if (e.key !== " " || e.ctrlKey || e.metaKey || e.altKey || !page() || !cfg || $("app").inert || Site.typing(e) || e.target.closest("input, select, button, summary, a, h2[tabindex]:not(.name), dialog")) return; e.preventDefault(); if (!e.repeat) toggle();
  });
  document.addEventListener("face", () => { $("fmotion").hidden = Card.at !== "friction"; show(); }); show();
  return { set, go, toggle, show, start() { const P = page(); if (P) P.speed = rate; show(); }, get rate() { return rate; } };      // start: a page is opened: whatever was paused there goes on
})();

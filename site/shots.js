"use strict";
// A product's picture (.shot, on the home page and over its design notes): the pointer goes through what it does, a drawer sliding or trays
// coming apart; on a touch screen, scrolling does. The frames are one picture, made by tools/pictures.js.
(() => {
  const FRAMES = { slider: [729 / 321, .78], inserts: [253 / 380, 0], sorter: [317 / 380, .5] }, N = 24, COLS = 6;      // each picture's shape (tools/pictures.js says it), and how far along it rests; how many frames there are, in rows of
  const shots = [...document.querySelectorAll("[data-frames]")].map(s => { const i = document.createElement("i"), [shape, rest] = FRAMES[s.dataset.frames]; i.style.setProperty("--ar", shape); i.style.backgroundSize = `${COLS * 100}% ${N / COLS * 100}%`; s.append(i); return { s, i, rest, at: rest * (N - 1), to: rest * (N - 1) }; });
  const mouse = matchMedia("(hover: hover)"); let turning = 0;
  function turn() { turning = 0; let more = false; for (const f of shots) { if (Math.abs(f.to - f.at) > .05) { f.at += (f.to - f.at) * (Site.calm.matches ? 1 : .22); more = true; } const k = Math.round(f.at); f.i.style.backgroundPosition = `${k % COLS / (COLS - 1) * 100}% ${Math.floor(k / COLS) / (N / COLS - 1) * 100}%`; } if (more) turning = requestAnimationFrame(turn); }
  const turnTo = (f, part) => { f.to = Math.max(0, Math.min(N - 1, part * (N - 1))); turning ||= requestAnimationFrame(turn); };
  for (const f of shots) {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { f.i.style.backgroundImage = `url(${Site.root}assets/site/${f.s.dataset.frames}-frames.webp)`; near.disconnect(); } }, { rootMargin: "700px" }); near.observe(f.s);
    f.s.addEventListener("pointermove", e => { if (e.pointerType === "mouse") { const r = f.s.getBoundingClientRect(); turnTo(f, (e.clientX - r.left) / r.width); } });
    f.s.addEventListener("pointerleave", () => { if (mouse.matches) turnTo(f, f.rest); }); f.s.addEventListener("focus", () => { if (f.s.matches(":focus-visible")) turnTo(f, 1); }); f.s.addEventListener("blur", () => turnTo(f, f.rest));
  }
  if (!mouse.matches && !Site.calm.matches) addEventListener("scroll", () => { for (const f of shots) { const r = f.s.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) turnTo(f, 1.25 - (r.top + r.height / 2) / innerHeight * 1.5); } }, { passive: true });
  turn();
})();

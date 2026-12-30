"use strict";
// A product's picture (.shot data-frames="slider", over its design notes and where products are shown): the pointer goes through what it does, a drawer
// sliding, trays coming apart or a lid coming off; on a touch screen, scrolling does. An element with data-turn around it turns it from its whole width. The frames are one
// picture for each caliber (data-caliber, or else 9mm; the sorter has one for all), made by tools/pictures.js. Shots.show(el, caliber): another caliber's. Shots.at(el): how far
// through it is, 0 to 1. Shots.end(el, f): it goes only so far, f of the way. Shots.sleep(el, on): the live 3D has its place (spin.js), so it neither turns nor asks for pictures, until it is needed again.
const Shots = (() => {
  const FRAMES = { slider: [475 / 280, 14], inserts: [235 / 280, 0], can: [165 / 280, 9], sorter: [225 / 280, 8] }, N = 16, COLS = 4;      // each picture's shape (tools/pictures.js says it), and the frame it rests on; how many frames there are, in rows of
  const shots = [...document.querySelectorAll("[data-frames]")].map(s => { const i = document.createElement("i"), [shape, rest] = FRAMES[s.dataset.frames]; i.style.setProperty("--ar", shape); i.style.backgroundSize = `${COLS * 100}% ${N / COLS * 100}%`; s.append(i); return { s, i, rest, end: 1, at: rest, to: rest, near: false, url: "" }; });
  const mouse = matchMedia("(hover: hover)"); let turning = 0;
  function turn() { turning = 0; let more = false; for (const f of shots) { if (Math.abs(f.to - f.at) > .05) { f.at += (f.to - f.at) * (Site.calm.matches ? 1 : .22); more = true; } const k = Math.round(f.at); f.i.style.backgroundPosition = `${k % COLS / (COLS - 1) * 100}% ${Math.floor(k / COLS) / (N / COLS - 1) * 100}%`; } if (more) turning = requestAnimationFrame(turn); }
  const turnTo = (f, k) => { if (f.asleep) return; f.to = Math.max(0, Math.min(N - 1, k)) * f.end; turning ||= requestAnimationFrame(turn); };
  function load(f) {                                   // the old picture stays until the new one is here; of two asked for in a row, the last one counts
    const { frames, caliber = "9mm-luger" } = f.s.dataset, url = `${Site.root}assets/site/turn/${frames}${frames === "sorter" ? "" : "-" + caliber}.webp`; if (!f.near || f.asleep || f.url === url) return;
    const img = new Image(); img.src = f.url = url; img.decode().then(() => { if (f.url === url) f.i.style.backgroundImage = `url("${url}")`; }, () => { if (f.url === url) f.url = ""; });      // it didn't come: the next time it is asked for again
  }
  for (const f of shots) {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { f.near = true; load(f); near.disconnect(); } }, { rootMargin: "700px" }), host = f.s.closest("[data-turn]") || f.s; near.observe(f.s);
    host.addEventListener("pointermove", e => { if (e.pointerType === "mouse") { const r = host.getBoundingClientRect(); turnTo(f, (e.clientX - r.left) / r.width * (N - 1)); } });
    host.addEventListener("pointerleave", () => { if (mouse.matches) turnTo(f, f.rest); }); host.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) turnTo(f, N - 1); }); host.addEventListener("focusout", () => turnTo(f, f.rest));
  }
  if (!mouse.matches && !Site.calm.matches) addEventListener("scroll", () => { for (const f of shots) { const r = f.s.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) turnTo(f, (1.25 - (r.top + r.height / 2) / innerHeight * 1.5) * (N - 1)); } }, { passive: true });
  turn(); const of = el => shots.find(f => f.s === el);
  return { show(el, caliber) { const f = of(el); if (f) { el.dataset.caliber = caliber; load(f); } }, at: el => of(el).at / (N - 1), end(el, f) { of(el).end = f; },
    sleep(el, on) { const f = of(el), was = f.url; f.asleep = on; if (!on) { f.near = true; load(f); if (was && f.url !== was) f.i.style.backgroundImage = ""; } } };      // no picture is better than one of another caliber
})();

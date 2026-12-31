"use strict";
// Shared by every page: the icons, the navbar's menus, the command palette (Ctrl K, or /, which on the home page goes to its search bar), tooltips that show a button's key, the
// pointer's light on the plates, what moves (Site.flow(), Site.move()), and the chosen caliber's colour, kept from page to page. All of it is in Site.
const Site = (() => {
  const root = new URL("..", document.currentScript.src).href, calm = matchMedia("(prefers-reduced-motion: reduce)"), mac = /Mac|iP(hone|ad)/.test(navigator.platform);
  const esc = s => String(s).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
  const keep = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private window: nothing is kept */ } } };
  const units = s => s.replace(/(\d) (?=(?:mm|g|kg|h|N|MPa|GPa|s|ms|KB|MB)(?![\w-])|%)/g, "$1\u00a0").replace(/(\d\u00a0h) (?=\d\d(?!\d))/g, "$1\u00a0");      // a figure stays on one line with its unit
  const icons = {
    down: "M5 8l5 5 5-5", check: "M4 10.5l4 4 8-9", close: "M5 5l10 10M15 5L5 15", plus: "M10 4v12M4 10h12", minus: "M4 10h12", swap: "M4 7h12l-3-3M16 13H4l3 3", menu: "M3 6.5h14M3 13.5h14", search: "M9 3.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11M13 13l4 4",
    download: "M10 3v9M6 8.5l4 4 4-4M4 16.5h12", link: "M8.5 11.5l3-3M9 6l1.8-1.8a3.2 3.2 0 0 1 5 5L14 11M11 14l-1.8 1.8a3.2 3.2 0 0 1-5-5L6 9", copy: "M7 7V3.5h9.5V13H13M3.5 7H13v9.5H3.5z", github: "M7.5 16.5c-3.2 1-3.2-1.7-4.5-2m9 3.5v-3c0-1 .1-1.3-.4-1.8c2.2-.2 4.4-1 4.4-4.7a3.7 3.7 0 0 0-1-2.5a3.4 3.4 0 0 0-.1-2.5s-.9-.2-2.8 1a9.6 9.6 0 0 0-5 0c-1.9-1.2-2.8-1-2.8-1a3.4 3.4 0 0 0-.1 2.5a3.7 3.7 0 0 0-1 2.5c0 3.6 2.2 4.5 4.3 4.7c-.4.5-.5 1-.4 1.8v3",
    section: "M3 7l7-4 7 4v6l-7 4-7-4zM10 1.5v17", measure: "M3 4v12M17 4v12M3 10h14M6 7.5L3.5 10L6 12.5M14 7.5l2.5 2.5l-2.5 2.5", fit: "M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4",
    back: "M12 5l-5 5 5 5", next: "M8 5l5 5-5 5", play: "M6.5 4v12l9.5-6z", pause: "M7 4.5v11M13 4.5v11", restart: "M4 10a6 6 0 1 0 2-4.5M6 2.5v3.2h3.2", undo: "M7 4L3.5 7.5L7 11M4 7.5h7.5a4.5 4.5 0 0 1 0 9H8", redo: "M13 4l3.5 3.5L13 11M16 7.5H8.5a4.5 4.5 0 0 0 0 9H12",
    folder: "M3 5.5h5l1.5 2H17v8.5H3z", alert: "M10 3L18 16.5H2zM10 8v4M10 14.2v.1", flip: "M10 3v14M7 6L3 14h4zM13 6l4 8h-4z", sliders: "M3 6h8M15 6h2M3 14h2M9 14h8M13 4v4M7 12v4",
    holo: "M4 8.5L10 5.5l6 3-6 3zM10 5.5V2.5M4 8.5V5.5M16 8.5V5.5M4 12.5l6 3 6-3M7 17.5h6",
    apart: "M4 3.5h12M4 16.5h12M5 8h10v4H5zM10 3.5V6M10 14v2.5", eye: "M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10zM10 7.6a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8", hidden: "M3 3l14 14M8 4.8A8 8 0 0 1 10 4.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.4 3M5 6.4A14 14 0 0 0 2 10s3 5.5 8 5.5a8 8 0 0 0 3.6-.9",
    select: "M4 3l12 6.2-5.2 1.6L8.6 16z", pieces: "M10 2.8l6.5 3.6L10 10 3.5 6.4zM3.5 10L10 13.6 16.5 10M3.5 13.4L10 17l6.5-3.6", faint: "M10 3.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M10 3.5v13M12.5 5v10M15 7v6", friction: "M3 8h11M6 12h11M11.5 5.4L14.4 8M8.6 14.6L5.8 12",
    sound: "M3 8v4h3l4 3.5v-11L6 8zM13 7.5a3.6 3.6 0 0 1 0 5M15.3 5.2a6.8 6.8 0 0 1 0 9.6", muted: "M3 8v4h3l4 3.5v-11L6 8zM13.5 8l4 4M17.5 8l-4 4", panel: "M3 4h14v12H3zM12 4v12", trash: "M4 6h12M8 6V4h4v2M5.5 6l.8 10.5h7.4L14.5 6",
    editor: "M3.5 13.5l9.8-9.8a1.7 1.7 0 0 1 2.4 0l.6.6a1.7 1.7 0 0 1 0 2.4l-9.8 9.8H3.5zM11.5 5.5l3 3", try: "M8 9.5V4.3a1.3 1.3 0 0 1 2.6 0V8.5l4.3.8a1.8 1.8 0 0 1 1.5 2l-.6 3.7a2.5 2.5 0 0 1-2.5 2H9.5a3 3 0 0 1-2.3-1.1L3.9 12a1.3 1.3 0 0 1 1.9-1.7L8 12",
    build: "M4 5.5h1.2M4 10h1.2M4 14.5h1.2M8 5.5h8.5M8 10h8.5M8 14.5h5.5", stress: "M3 15.5c4 0 3.5-9 7-9s3 9 7 9M10 2v2.5M8.5 3.5L10 5l1.5-1.5M3 17.5h14", wall: "M3 3.5h6v5.5H3zM11 3.5h6v5.5h-6zM3 11h6v5.5H3zM11 11h6v5.5h-6z", simulate: "M4 3h12l-4.5 6v5l-3 2.5V9z",
    book: "M10 5.5c-2-1.5-4.5-1.5-6.5-1v11c2-.5 4.5-.5 6.5 1c2-1.5 4.5-1.5 6.5-1v-11c-2-.5-4.5-.5-6.5 1zM10 5.5v11", home: "M3.5 9.5L10 3.5l6.5 6V16.5h-4.5v-4H8v4H3.5z", box: "M3 6.5L10 3l7 3.5v7L10 17l-7-3.5zM3 6.5l7 3.5 7-3.5M10 10v7", pull: "M4 4h7v12H4zM11 10h6M14.5 7.5L17 10l-2.5 2.5", hole: "M3.5 3.5h13v13h-13zM10 7a3 3 0 1 0 0 6a3 3 0 1 0 0-6", pocket: "M3.5 3.5h13v13h-13zM7 7h6v6H7z", block: "M3 16h14M6 16V8h8v8M6 8l2-2h8v8l-2 2M14 8l2-2", post: "M3 16.5h14M7.5 16.5V6M12.5 16.5V6M10 4a2.5 1.5 0 1 0 0 3a2.5 1.5 0 1 0 0-3",
  };
  const icon = n => `<svg class="i" viewBox="0 0 20 20" aria-hidden="true"><path d="${icons[n]}"/></svg>`;
  for (const el of document.querySelectorAll("[data-icon]")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));

  // ---------------------------------------------------------------- the caliber's colour, on every page
  const tint = (color, kept = true) => { if (color) { document.documentElement.style.setProperty("--cal", color); if (kept) keep.set("tint", color); } };      // kept: for the next page too

  // ---------------------------------------------------------------- going to a part of the page: it slides there, the last screen of the way; a link from elsewhere opens on its part. A part in a closed fold, or its heading, opens it
  const unfold = el => { let was = false; for (let d = el.closest("details"); d; d = d.parentElement.closest("details")) if (!d.open) was = d.open = true; return was; };      // -> was it closed?
  const near = el => { unfold(el); const d = el.getBoundingClientRect().top; if (Math.abs(d) > innerHeight * 1.4) scrollBy({ top: d - Math.sign(d) * innerHeight, behavior: "instant" }); };
  const partOf = hash => { try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; } }, nearTo = href => { const [page, id] = href.split("#"), el = id && page === location.href.split("#")[0] && partOf("#" + id); if (el) near(el); }, goTo = id => { const el = partOf("#" + id); if (el) near(el); if (el && location.hash === "#" + id) el.scrollIntoView(); else location.hash = id; };      // the address it has already moves nothing
  addEventListener("load", () => requestAnimationFrame(() => document.documentElement.classList.add("slides")));
  document.addEventListener("click", e => { const a = e.target.closest("a[href]"); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) nearTo(a.href); });

  // ---------------------------------------------------------------- what moves. The page opens once, by its styles alone; opened: when that is over
  const top = document.documentElement, looks = getComputedStyle(top), timeOf = name => parseFloat(looks.getPropertyValue(name)) * 1000, still = () => calm.matches || document.hidden || !top.animate;      // still: nobody wants it to move, or sees it
  const opened = Promise.all((document.getAnimations ? document.getAnimations() : []).filter(a => /^(rise|grow|lamp)$/.test(a.animationName)).map(a => a.finished.catch(() => {})));
  const ways = new WeakMap();                          // an element -> the way it is on
  function stop(el) { const a = ways.get(el); if (a) { ways.delete(el); a.cancel(); } }
  // From these looks to its own, with a time and a curve of site.css, by their names; what it was on before ends. after: it waits for that time first. -> the animation, or nothing. done(): it got there
  function move(el, from, time, curve, { to = {}, part = 1, after, done } = {}) {
    stop(el); if (still()) { if (done) done(); return null; }
    const own = Object.fromEntries(Object.keys(from).map(k => [k, to[k] ?? { opacity: 1, scale: "1", translate: "0 0" }[k]])), a = el.animate([from, own], { duration: timeOf(time) * part, delay: after ? timeOf(after) : 0, fill: "backwards", easing: looks.getPropertyValue(curve).trim() || "ease-out" });
    ways.set(el, a); a.onfinish = () => { if (ways.get(el) === a) ways.delete(el); if (done) done(); }; return a;
  }
  // flow(elements, change): change() is done, and those of them that are still there glide from where they were to where they are now, by their transform alone, so what lives in them goes on; new ones
  // fade in; those that are gone fade where they stood, out of reach at once (.leaving, inert). Called again in the middle of it, each goes on from where it is. They have no translate, scale or opacity of their own
  const goals = new Map();                             // an element on its way -> [left, top] of the place it goes to, on the page; null: it leaves
  function settle(el) { stop(el); if (goals.get(el) === null) { el.classList.remove("leaving"); el.inert = false; el.style.cssText = ""; } goals.delete(el); }
  calm.addEventListener("change", () => { for (const el of [...goals.keys()]) settle(el); });
  function flow(els, change) {
    if (still()) { els.forEach(settle); change(); return; }
    const look = el => {                               // where it is seen, how large and how solid; and its place: that without what moves it
      if (!el.getClientRects().length) return null; const r = el.getBoundingClientRect(), s = getComputedStyle(el), w = el.offsetWidth, h = el.offsetHeight, by = s.translate === "none" ? [0, 0] : s.translate.split(" ").map(parseFloat), x = r.left + (r.width - w) / 2, y = r.top + (r.height - h) / 2;
      return { x, y, w, h, solid: +s.opacity, scale: s.scale === "none" ? 1 : parseFloat(s.scale), place: [x - by[0], y - (by[1] || 0)] };
    };
    const was = els.map(look); for (const el of els) if (goals.get(el) === null) settle(el); change();
    const now = els.map(look), on = ({ y, h }) => y < innerHeight && y + h > 0, under = was.filter((a, i) => a && now[i] && a.y >= innerHeight).map(a => a.y), far = under.length ? Math.min(...under) - innerHeight : 0;      // far: what comes from below starts at the window's edge, all of it together: from further off, 4 % too far would be a lot
    els.forEach((el, i) => {
      const a = was[i], b = now[i]; if (!b) {
        settle(el); if (!a || !on(a)) return; el.classList.add("leaving"); el.inert = true; Object.assign(el.style, { position: "fixed", zIndex: -1, left: a.x + "px", top: a.y + "px", width: a.w + "px", height: a.h + "px", margin: 0 });
        goals.set(el, null); move(el, { opacity: a.solid, scale: a.scale }, "--leave", "", { to: { opacity: 0, scale: a.scale }, part: a.solid, done: () => settle(el) }); return;
      }
      const goal = [b.place[0] + scrollX, b.place[1] + scrollY], old = goals.get(el), done = () => goals.delete(el); if (old && Math.hypot(old[0] - goal[0], old[1] - goal[1]) < 1) return;      // already on its way there
      if (!a) { goals.set(el, goal); if (on(b)) move(el, { opacity: 0, scale: .96 }, "--glide", "--spring", { done }); else done(); return; }
      const by = [a.x - b.place[0], a.y - (a.y >= innerHeight ? far : 0) - b.place[1]], from = {}; if (Math.hypot(...by) > .5) from.translate = by.map(v => v + "px").join(" "); if (a.solid < .99) Object.assign(from, { opacity: a.solid, scale: a.scale });
      stop(el); goals.delete(el); if (Object.keys(from).length && (on(a) || on({ y: b.place[1], h: b.h }))) { goals.set(el, goal); move(el, from, "--glide", "--spring", { done }); }
    });
  }

  // ---------------------------------------------------------------- the navbar gets its ground once the page is scrolled
  const atTop = () => top.classList.toggle("top", scrollY < 1); if (top.classList.contains("top")) { for (const t of ["scroll", "pageshow"]) addEventListener(t, atTop, { passive: true }); atTop(); }

  // ---------------------------------------------------------------- the pointer's light on the plate under it
  let lit = null, at = null;
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    if (!at) requestAnimationFrame(() => {
      const [x, y, to] = at, p = to.closest && to.closest(".plate"); at = null;
      if (lit && lit !== p) { lit.style.removeProperty("--mx"); lit.style.removeProperty("--my"); } lit = p;
      if (p) { const r = p.getBoundingClientRect(); p.style.setProperty("--mx", x - r.left + "px"); p.style.setProperty("--my", y - r.top + "px"); }
    });
    at = [e.clientX, e.clientY, e.target];
  }, { passive: true });

  // ---------------------------------------------------------------- the slide of a choice (.seg), and the mark behind the navbar's links
  function slide(...els) {                             // all of them read first, then written: in turns, the browser would lay the page out for each
    const at = els.map(el => { const b = el.querySelector("[aria-pressed=true], [aria-current=true], [aria-current=page]"); return b && b.offsetWidth ? [b.offsetLeft, b.offsetWidth] : null; });
    els.forEach((el, i) => {
      if (!at[i]) { el.style.setProperty("--w", "0px"); el.classList.remove("ready"); return; }
      el.style.setProperty("--x", at[i][0] + "px"); el.style.setProperty("--w", at[i][1] + "px");
      if (!el.classList.contains("ready")) requestAnimationFrame(() => el.classList.add("ready"));      // its first place: no slide
    });
  }
  const nav = document.querySelector(".nav"), links = nav && nav.querySelector(".links");
  if (links) {
    const mark = links.querySelector(".hover"), shut = () => links.querySelectorAll("[aria-expanded=true]").forEach(b => open(b, false));
    const open = (b, on) => { b.setAttribute("aria-expanded", on); b.nextElementSibling.classList.toggle("open", on); };
    links.addEventListener("pointerover", e => {
      const b = e.target.closest(".links > a, .links > div > button"); if (!b || !mark) return;
      const box = b.parentElement === links ? b : b.parentElement; mark.style.setProperty("--x", box.offsetLeft + "px"); mark.style.setProperty("--w", b.offsetWidth + "px");
    });
    for (const box of links.querySelectorAll(":scope > div")) {
      const b = box.querySelector("button"); let wait = 0;
      box.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { clearTimeout(wait); shut(); open(b, true); } });
      box.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") wait = setTimeout(() => open(b, false), 140); });
      box.addEventListener("focusout", e => { if (!box.contains(e.relatedTarget)) open(b, false); });
      b.addEventListener("click", e => open(b, e.detail && matchMedia("(hover: hover)").matches ? true : b.getAttribute("aria-expanded") !== "true"));      // a mouse has it open by hovering
    }
    const menu = nav.querySelector(".menubtn");
    if (menu) menu.addEventListener("click", () => { const on = nav.classList.toggle("open"); menu.setAttribute("aria-expanded", on); menu.innerHTML = icon(on ? "close" : "menu"); document.documentElement.style.overflow = on ? "hidden" : ""; });
    links.addEventListener("click", e => { if (e.target.closest("a") && nav.classList.contains("open")) menu.click(); else if (e.target.closest(".sheet a")) shut(); });
    addEventListener("keydown", e => { if (e.key === "Escape") { shut(); if (nav.classList.contains("open")) menu.click(); } });
  }

  // ---------------------------------------------------------------- tooltips: an element's title, shown near it at once when its neighbour's just was
  // "Cut it open (X)": the key goes in a cap. The title itself steps aside meanwhile, or the browser would show its own as well.
  const KEY = / \(((?:(?:Ctrl|Shift)\+)*(?:[A-Z0-9←→↑↓]|Esc|Space))\)$/, cap = k => `<kbd>${k === "Ctrl" && mac ? "⌘" : k}</kbd>`, caps = keys => keys.split("+").map(cap).join("");
  const tip = { el: null, text: "", wait: 0, last: 0, box: null };
  function tipOff() { clearTimeout(tip.wait); if (tip.el) { if (!tip.el.title) tip.el.title = tip.text; tip.el = null; } if (tip.box && tip.box.classList.contains("on")) { tip.box.classList.remove("on"); tip.last = performance.now(); } }
  function tipOn(el) {
    if (el === tip.el) return; tipOff(); if (!el) return;
    tip.el = el; tip.text = el.title; el.title = "";
    if (!tip.box) { tip.box = document.createElement("div"); tip.box.id = "tipbox"; tip.box.setAttribute("aria-hidden", "true"); document.body.append(tip.box); }
    tip.wait = setTimeout(() => {
      const k = KEY.exec(tip.text), b = tip.box; b.innerHTML = esc(tip.text.replace(KEY, "")) + `<span>${k ? caps(k[1]) : ""}</span>`;
      const r = el.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, side = el.closest("[data-tips=right]") && r.right + w + 20 < innerWidth, y = side ? r.top + (r.height - h) / 2 : r.bottom + h + 16 < innerHeight ? r.bottom + 8 : r.top - h - 8;
      b.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, side ? r.right + 10 : r.left + (r.width - w) / 2)))}px, ${Math.round(Math.max(8, y))}px)`; b.classList.add("on");
    }, performance.now() - tip.last < 350 ? 0 : 420);
  }
  document.addEventListener("pointerover", e => { if (e.pointerType === "mouse" && !e.buttons && !(tip.el && tip.el.contains(e.target))) tipOn(e.target.closest("[title]:not([title=''])")); });
  document.addEventListener("focusin", e => { if (e.target.matches(":focus-visible") && e.target.title) tipOn(e.target); });
  for (const type of ["pointerdown", "focusout", "keydown", "scroll"]) addEventListener(type, tipOff, { capture: true, passive: true });

  // ---------------------------------------------------------------- the command palette
  // Groups of entries, asked for when it opens: {title, sub, icon or color, keys, words (found by them too), href or run()}. A page adds its
  // own with commands(name, () => entries), or commands("", () => [[name, entries], …]); the docs' text comes from search.json, which the published site has (docs built by Jekyll).
  const groups = [], commands = (name, list, first) => groups[first ? "unshift" : "push"]([name, list]);
  const page = (title, sub, href, icon, words = "") => ({ title, sub, href: root + href, icon, words });
  commands("", () => [...document.querySelectorAll(".nav .goods > div")].map(k => { const name = k.getAttribute("aria-label"); return [name, [...k.querySelectorAll("a")].map(a => ({ title: a.querySelector("b").textContent, sub: a.querySelector("small").textContent, href: a.href, icon: "box", words: `${name} product ${a.dataset.words}` }))]; }));      // the products, by category, as the navbar has them; the viewer's come from its own list (viewer/commands.js)
  commands("Viewer", () => [
    page("Try it", "Pick it up, open a drawer, drop it", "viewer.html#cartridge-slider/try", "try", "physics"), page("How it goes together", "What to buy and print, and its steps", "print.html#see/cartridge-slider", "build", "build it assembly steps print files download"), page("Playground", "Plan a wall of frames", "viewer.html#cartridge-slider/playground", "wall", "shelf layout"), page("Stress", "What a wall of full drawers carries, in the Playground", "viewer.html#cartridge-slider/playground//stress", "stress", "strength load shelf board"),
  ]);
  commands("Site", () => [
    page("Home", "", "", "home"), page("Docs", "Where everything is explained", "docs/", "book"), page("How to use the viewer", "Its pages, tools and keys", "docs/viewer.html", "book", "manual help keyboard"), page("Print the calibration plate", "One plate that tests how trays, runners and clips fit", "calibration/", "book", "fit test"),
    page("Cartridge slider, design notes", "", "products/cartridge-slider/", "book"), page("Cartridge inserts, design notes", "", "products/cartridge-inserts/", "book"), page("Pocket can, design notes", "", "products/pocket-can/", "book"), page("Cartridge sorter, design notes", "", "products/cartridge-sorter/", "book"), { title: "Source on GitHub", sub: "Generators, models and this site", href: "https://github.com/luizschaly/gun-3d-accessories", icon: "github", words: "code repository" },
  ]);
  const P = { box: null, list: [], at: 0, texts: null };
  function palette() {
    if (!P.box) {
      P.box = document.createElement("dialog"); P.box.id = "palette"; P.box.className = "plate"; P.box.setAttribute("aria-label", "Search and commands");
      P.box.innerHTML = `<label>${icon("search")}<span class="sr">Search</span><input type="text" role="combobox" aria-expanded="true" aria-controls="found" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="${document.getElementById("app") ? "Search, or type what to do" : "Search the site"}"><kbd>Esc</kbd></label><ul id="found" role="listbox" aria-label="Results"></ul><p><span><kbd>↑</kbd><kbd>↓</kbd>choose</span><span><kbd>Enter</kbd>go</span></p>`;
      document.body.append(P.box); P.input = P.box.querySelector("input"); P.ul = P.box.querySelector("ul");
      P.input.oninput = () => { find(); if (!P.texts) { P.texts = []; fetch(root + "search.json").then(r => r.ok ? r.json() : []).then(t => { P.texts = t; find(); }).catch(() => {}); } };
      P.box.onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { mark((P.at + d + P.list.length) % Math.max(1, P.list.length), true); e.preventDefault(); } else if (e.key === "Enter") { go(P.at, e.ctrlKey || e.metaKey); e.preventDefault(); } e.stopPropagation(); };
      P.box.onclick = e => { const o = e.target.closest("[role=option]"); if (o) go(+o.dataset.n, e.ctrlKey || e.metaKey); else if (e.target === P.box) { const r = P.box.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) P.box.close(); } };
      P.ul.onpointermove = e => { const o = e.target.closest("[role=option]"); if (o && +o.dataset.n !== P.at) mark(+o.dataset.n); };
    }
    if (P.box.open) { P.box.close(); return; }
    tipOff(); P.input.value = ""; P.all = groups.flatMap(([name, list]) => name ? [[name, list()]] : list()); P.box.showModal(); find(); P.input.focus();
  }
  function rank(e, words) {                             // how well an entry fits the words typed; 0: not at all
    const t = e.title.toLowerCase(), rest = `${e.sub || ""} ${e.words || ""}`.toLowerCase(); let sum = 0;
    for (const w of words) { const s = t.startsWith(w) ? 6 : t.includes(" " + w) ? 4 : (" " + rest).includes(" " + w) ? 2 : t.includes(w) ? 1 : 0; if (!s) return 0; sum += s; }
    return sum;
  }
  function find() {
    const q = P.input.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean); let html = "", n = 0; P.list = [];
    const row = (e, title, sub) => `<li role="option" id="found${n}" data-n="${n++}">${e.color ? `<i class="dot" style="--c:${e.color}"></i>` : icon(e.icon || "next")}<span><b>${title}</b><small>${sub}</small></span>${e.keys ? caps(e.keys) : e.on ? icon("check") : ""}</li>`;
    let found = P.all.map(([name, list]) => [name, words.length ? list.map(e => [rank(e, words), e]).filter(r => r[0]).sort((a, b) => b[0] - a[0]) : list.map(e => [0, e])]).filter(g => g[1].length);
    if (words.length) found.sort((a, b) => b[1][0][0] - a[1][0][0]);
    for (const [name, list] of found) { html += `<li role="presentation" class="of">${esc(name)}</li>`; for (const [, e] of list.slice(0, words.length ? 7 : 12)) { P.list.push(e); html += row(e, esc(e.title), esc(e.sub || "")); } }
    if (words.length && q.length > 1 && P.texts && P.texts.length) {      // the docs' sections that have all the words, the ones with them in the title first
      const hits = P.texts.map(d => { const t = (d.t + " " + d.p).toLowerCase(), x = d.x.toLowerCase(); return words.every(w => t.includes(w) || x.includes(w)) ? [words.filter(w => t.includes(w)).length, d] : null; }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 8);
      if (hits.length) html += '<li role="presentation" class="of">In the docs</li>';
      for (const [, d] of hits) { const at = Math.max(0, d.x.toLowerCase().indexOf(words.find(w => d.x.toLowerCase().includes(w)) || "")), i = at > 26 ? Math.min(at, d.x.indexOf(" ", at - 26) + 1 || at) : 0, e = { title: d.t, href: root + d.u, icon: "book" }; P.list.push(e); html += row(e, esc(d.t), esc((i ? "…" : "") + d.x.slice(i, i + 120)).replace(new RegExp("(" + words.map(w => w.replace(/[^\p{L}\p{N}]/gu, "\\$&")).join("|") + ")", "gi"), "<mark>$1</mark>")); }
    }
    P.ul.innerHTML = html || `<li role="presentation" class="none">Nothing here for “${esc(P.input.value.trim())}”. Try a caliber, a tool or a part.</li>`; P.ul.scrollTop = 0; mark(0);
  }
  function mark(n, show) {
    P.at = n; for (const o of P.ul.querySelectorAll("[role=option]")) o.setAttribute("aria-selected", +o.dataset.n === n);
    const o = document.getElementById("found" + n); P.input.setAttribute("aria-activedescendant", o ? o.id : ""); if (o && show) o.scrollIntoView({ block: "nearest" });
  }
  function go(n, apart) {
    const e = P.list[n]; if (!e) return; P.box.close();
    if (e.run) e.run(); else if (apart || /^https:\/\/github/.test(e.href)) open(e.href, "_blank", "noopener"); else { nearTo(new URL(e.href, location).href); location.href = e.href; }
  }
  const typing = e => !!e.target.closest?.("input:not([type=range]):not([type=checkbox]), textarea, select");      // the key is for what has the focus: it takes letters. A switch or a slider doesn't
  addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k" || e.key === "/" && !typing(e) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); const own = e.key === "/" && !(P.box && P.box.open) && document.getElementById("find"); if (own) { own.focus(); own.select(); } else palette(); }      // the home page has a search bar for the products: "/" goes there
  });
  for (const t of ["pageswap", "pagereveal"]) addEventListener(t, e => { const v = e.viewTransition; if (v) for (const k of ["ready", "finished"]) v[k].catch(() => {}); });      // the fade between two pages may be cut short
  addEventListener("hashchange", () => { if (P.box && P.box.open) P.box.close(); });      // Back, with the search open: its entries were for the view that was here
  for (const b of document.querySelectorAll(".search")) { b.addEventListener("click", palette); const s = b.querySelector("span"); if (s) s.innerHTML = caps("Ctrl+K"); }

  // ---------------------------------------------------------------- the printing list's number, in the navbar of every page: how many items are in it (print/list.js, which every page loads after this)
  const counted = () => { if (typeof PrintList !== "object") return; const n = PrintList.count(); for (const c of document.querySelectorAll(".nav .count")) { c.hidden = false; c.textContent = n; c.closest("a").setAttribute("aria-label", `Printing list, ${n} item${n === 1 ? "" : "s"}`); } };
  document.addEventListener("printlist", counted); addEventListener("DOMContentLoaded", counted);

  return { root, mac, units, goTo, partOf, unfold, esc, icon, icons, keep, tint, slide, palette, commands, caps, calm, still, opened, timeOf, move, stop, flow, typing };
})();

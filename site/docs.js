"use strict";
// The docs' pages (_layouts/default.html): the parts of a page, lit as they are read; links to a part and code to copy; tables that scroll
// by themselves; the folds, which open for what is looked for in them; the list of pages on a phone. Without it the text is all there.
(() => {
  const { icon, esc } = Site, $ = id => document.getElementById(id), text = $("text"), list = $("list"), parts = $("parts"), where = $("where"), all = (q, el = document) => [...el.querySelectorAll(q)];
  const said = (b, was) => { b.innerHTML = icon("check"); b.classList.add("done"); setTimeout(() => { b.innerHTML = icon(was); b.classList.remove("done"); }, 1500); }, copy = async (t, b, was) => { try { await navigator.clipboard.writeText(t); said(b, was); } catch { /* not allowed to: the address bar has it, and code can be selected */ } };

  // ---------------------------------------------------------------- the parts of the page
  const heads = all("h2[id], h3[id]", text);
  if (heads.length > 1) parts.innerHTML = `<h2>On this page</h2><div class="rail"><ul>${heads.map(h => `<li${h.tagName === "H3" ? ' class="sub"' : ""}><a href="#${h.id}">${esc(h.textContent)}</a></li>`).join("")}</ul></div>`;
  const links = all("a", parts), rail = parts.querySelector(".rail");
  for (const h of heads) {
    const fold = h.closest("summary"); if (fold) fold.setAttribute("aria-label", h.textContent);      // the control is called what the heading says, without the link in it
    const a = document.createElement("a"); a.className = "hash"; a.href = "#" + h.id; a.title = "Copy a link to this part"; a.setAttribute("aria-label", `Link to ${h.textContent}`); a.innerHTML = icon("link"); h.append(a);
    a.onclick = e => { if (!e.ctrlKey && !e.metaKey) copy(a.href, a, "link"); };
  }
  const inside = h => !h.closest("summary") && h.closest("details:not([open])");      // in a closed fold: its place is not to be asked
  let due = 0;
  function read() {                                     // the rail's light runs from the first part on the screen to the last
    due = 0; if (!rail) return; const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 24, seen = heads.map((h, i) => [i, h]).filter(([, h]) => !inside(h)).map(([i, h]) => [i, h.getBoundingClientRect().top]); let a = -1, b = -1;
    seen.forEach(([i, y], n) => { if (y < innerHeight - 60 && (n + 1 === seen.length ? text.getBoundingClientRect().bottom : seen[n + 1][1]) > top) { if (a < 0) a = i; b = i; } });
    if (a < 0) { rail.style.setProperty("--h", "0px"); where.querySelector("span").textContent = ""; links.forEach(l => l.removeAttribute("aria-current")); return; }
    if (!links[a].hasAttribute("aria-current")) { links.forEach(l => l.removeAttribute("aria-current")); links[a].setAttribute("aria-current", "true"); where.querySelector("span").textContent = links[a].textContent; if (parts.parentElement !== list && parts.scrollHeight > parts.clientHeight) parts.scrollTo({ top: links[a].offsetTop - parts.clientHeight / 2 }); }
    const y = links[a].offsetTop; rail.style.setProperty("--y", y + "px"); rail.style.setProperty("--h", links[b].offsetTop + links[b].offsetHeight - y + "px");
  }
  const later = () => { due ||= requestAnimationFrame(read); }; addEventListener("scroll", later, { passive: true }); addEventListener("resize", later);
  const roomy = matchMedia("(min-width: 1161px)"), here = list.querySelector("[aria-current=page]");      // too narrow for a third column: the parts go under the page's name in the list
  function settle() { if (roomy.matches || !here) text.after(parts); else here.parentElement.append(parts); later(); }
  roomy.addEventListener("change", settle); settle(); if (document.fonts) document.fonts.ready.then(later);

  // ---------------------------------------------------------------- the folds. A link opens the one it leads into (Site.unfold); so do an address and the way back to it, and on paper all are open. Those left open
  // are open again after a reload or on the way back, before the browser goes to where one was; a new visit starts with all closed
  const KEY = "folds " + location.pathname, folds = all("details", text), idOf = d => d.querySelector("summary [id]")?.id, keep = () => { try { sessionStorage.setItem(KEY, folds.filter(d => d.open && !("shut" in d.dataset)).map(idOf).join(" ")); } catch { /* no storage: they are closed again */ } };
  if ((performance.getEntriesByType("navigation")[0] || {}).type !== "navigate") try { const was = (sessionStorage.getItem(KEY) || "").split(" "); for (const d of folds) if (was.includes(idOf(d))) d.open = true; } catch { /* the same */ }
  const reveal = () => { const to = Site.partOf(location.hash); if (to && Site.unfold(to) && !to.closest("summary")) to.scrollIntoView({ behavior: "instant" }); };
  addEventListener("hashchange", reveal); reveal(); keep(); text.addEventListener("toggle", () => { later(); keep(); }, true);
  addEventListener("beforeprint", () => { for (const d of all("details:not([open])", text)) { d.open = true; d.dataset.shut = ""; } }); addEventListener("afterprint", () => { for (const d of all("[data-shut]", text)) { d.open = false; delete d.dataset.shut; } });

  // ---------------------------------------------------------------- the list of pages: a light under the pointer; on a phone it opens from the strip
  const mark = list.querySelector(".hover");
  list.addEventListener("pointerover", e => { const a = e.target.closest("ul a"); if (!a || a.closest(".parts")) { mark.classList.remove("on"); return; } mark.style.setProperty("--y", a.offsetTop + "px"); mark.style.setProperty("--h", a.offsetHeight + "px"); requestAnimationFrame(() => mark.classList.add("on")); });
  const open = on => { where.setAttribute("aria-expanded", on); document.documentElement.style.overflow = on ? "hidden" : ""; if (on && here) here.scrollIntoView({ block: "nearest" }); };
  where.onclick = () => open(where.getAttribute("aria-expanded") !== "true"); list.addEventListener("click", e => { if (e.target.closest("a")) open(false); }); addEventListener("keydown", e => { if (e.key === "Escape" && where.getAttribute("aria-expanded") === "true") { open(false); where.focus(); } });
  matchMedia("(max-width: 860px)").addEventListener("change", () => open(false));

  // ---------------------------------------------------------------- code, tables, and links to the repository's files
  for (const pre of all("pre", text)) {
    const box = document.createElement("div"), b = document.createElement("button"); box.className = "pre plate"; b.className = "btn icon"; b.title = "Copy"; b.setAttribute("aria-label", "Copy this code"); b.innerHTML = icon("copy");
    pre.tabIndex = 0; pre.replaceWith(box); box.append(pre, b); b.onclick = () => copy(pre.textContent.trimEnd(), b, "copy");
  }
  for (const th of all("th", text)) if (!th.textContent.trim()) th.replaceWith(document.createElement("td"));      // the corner of a table
  for (const [i, t] of all("table", text).entries()) { const over = heads.filter(h => h.compareDocumentPosition(t) & 4).pop(), box = document.createElement("div"); const n = t.rows[0].cells.length; box.className = "grid" + (n > 6 ? " some many" : n > 3 ? " some" : ""); box.tabIndex = 0; box.setAttribute("role", "region"); box.setAttribute("aria-label", `Table ${i + 1}${over ? ": " + over.textContent.trim() : ""}`); t.replaceWith(box); box.append(t);
    for (let c = 0; c < n; c++) { const cells = [...t.rows].map(r => r.cells[c]).filter(Boolean); if (cells.slice(1).some(d => d.textContent.trim().length > (c ? 16 : 10))) for (const d of cells) d.classList.add("words"); } }      // a column of figures needs less room than one of words
  for (const a of all("a[href]", text)) if (a.href.startsWith(Site.root) && /\.(py|js|json|sh|cpp|css|yml|txt)$/.test(a.pathname)) a.href = "https://github.com/luizschaly/gun-3d-accessories/blob/main/" + a.href.slice(Site.root.length);

  const words = document.createTreeWalker(text, NodeFilter.SHOW_TEXT); for (let n; (n = words.nextNode());) { const t = Site.units(n.data); if (t !== n.data && !n.parentElement.closest("pre")) n.data = t; }

  Site.commands("On this page", () => heads.map((h, i) => ({ title: links[i].textContent, icon: "book", run: () => Site.goTo(h.id) })), true);
})();

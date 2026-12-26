"use strict";
// The playground's print list: every file the wall takes, how many times, what it takes to print, and all of them as one zip.
// The files and their figures are Build it's (timesOf() and figuresOf(), build.js); here they are added up over the wall.
//
// Which plates a wall takes, and how often: [{c, f, n}]. drawers and frames: [[caliber, how many]], a caliber with its variant's files and a frame by any of its drawers'; joins: {peg, base,
// "cover-top", "cover-side": how many}. A plate that several calibers use is counted once for all of them: two of its bumpers go to a drawer, whichever it is
function wallPlates(drawers, frames, joins = {}) {
  const rows = new Map(), put = (list, takes, need) => { for (const [c, n] of list) for (const f of c.print_files) if (!f.once && !f.instead && takes(f)) { const r = rows.get(f.file) || { c, f, need: 0 }; r.need += need(n); rows.set(f.file, r); } };
  put(frames, f => !extra(f) && f.per !== "drawer", n => n); put(drawers, f => f.per === "drawer", n => n); put([...frames, ...drawers].slice(0, 1), extra, () => 0);
  return [...rows.values()].map(({ c, f, need }) => ({ c, f, n: timesOf(f, { units: need, drawers: need, ...joins }) })).filter(r => r.n);
}
// What the wall takes: {groups: [{name, more, color, rows}], prints, files, sum: {t: minutes, PLA, PETG, TPU: grams}}, the test pieces beside the sums.
// A row is a file: {file, name, mat, n: how many times, t, g: of one, say: in place of those, stl: the part's, when it was changed in the Editor}
function wallPrints() {
  const kinds = new Map(), groups = [], sum = { t: 0, PLA: 0, PETG: 0, TPU: 0 }, joins = {}; if (!PL.boxes.length) return { groups, prints: 0, files: 0, sum };
  for (const { b, c } of PL.boxes) { const k = kinds.get(b.id) || { c, n: 0 }; k.n++; kinds.set(b.id, k); }
  for (const { acc } of PL.items) if (acc) joins[acc.id] = (joins[acc.id] || 0) + 1;
  const all = [...kinds.values()], row = ({ c, f, n }) => { const { g, t } = figuresOf(c, f), stl = f.parts.find(changesTo); return { file: f.file, name: f.name.replace(/, (two colours|\d.*)$/, ""), mat: f.material, n, g: g * (stl && f.parts.length === 1 ? grown(stl) : 1), t, stl }; };
  const plates = wallPlates(all.map(({ c, n }) => [c, n * drawersOf(c).length]), all.map(({ c, n }) => [c, n]), joins), time = rows => rows.reduce((a, r) => a + r.t, 0), own = (f, c) => f.file.includes(`/${c.id}/`);
  const tests = all.map(({ c }) => c.print_files.filter(f => f.once).map(f => row({ c, f, n: 1 }))).sort((a, b) => b.length - a.length || time(a) - time(b))[0];      // of the caliber that takes least: the fits are the same for all
  for (const c of set.calibers) {
    const mine = all.filter(k => k.c.id === c.id), rows = plates.filter(p => own(p.f, c)).map(row); for (const k of mine) if (k.c.files.cut_sheet) rows.push({ file: k.c.files.cut_sheet, name: "Foam pad", n: k.n * drawersOf(k.c).length, say: "its cut sheet, on paper at 100 %" });
    if (rows.length) groups.push({ name: c.name, color: c.color, more: plural(mine.reduce((a, k) => a + k.n, 0), "frame"), rows });
  }
  groups.push({ name: "For all of them", rows: plates.filter(p => !set.calibers.some(c => own(p.f, c))).map(row) });
  const rows = groups.flatMap(g => g.rows); for (const r of rows) if (r.mat) { sum.t += r.n * r.t; sum[r.mat] += r.n * r.g; }
  if (tests.length) groups.unshift({ name: "Test pieces, printed first", rows: tests });
  return { groups, prints: rows.reduce((a, r) => a + (r.mat ? r.n : 0), 0), files: rows.length, sum };
}
const printed = s => s.PLA + s.PETG + s.TPU, takes = r => r.say || `${r.mat}, ${hm(r.t)}, ${r.stl ? "about " : ""}${r.g < 10 ? r.g.toFixed(1) + " g" : grams(r.g)}${r.n > 1 ? " each" : ""}`;
function printList() {
  const el = $("prints"), L = wallPrints(); if (!L.prints) { fill(el, `<p class="soft">No boxes yet. Build a wall, and its files stand here.</p>`); return; }
  const get = r => r.stl ? `<button class="btn icon bare" data-stl="${esc(r.stl)}" title="Download the changed part" aria-label="Download the changed ${esc(r.name)}">${icon("download")}</button>` : `<a class="btn icon bare" href="${esc(assetURL(r.file))}" download="${esc(r.file.split("/").pop())}" title="Download" aria-label="Download ${esc(r.name)}">${icon("download")}</a>`;
  fill(el, `<p class="lead">${plural(L.prints, "print")} from ${plural(L.files, "file")}: ${hm(L.sum.t)} and ${g1(printed(L.sum))} g of filament.</p>
    <div class="acts"><button class="btn main" data-do="zip" title="Every file and this list, in one ZIP">${icon("download")}Download all</button><button class="btn" data-do="copy">Copy the list</button></div>
    ${nozzleMenu("pr-noz")}
    ${L.groups.map(g => `<section><h3>${g.color ? swatch(g.color) : ""}${esc(g.name)}${g.more ? `<span class="soft">${g.more}</span>` : ""}</h3><ul class="prints">${g.rows.map(r => `<li data-file="${esc(r.file.split("/").pop())}" data-n="${r.n}"><b class="num">${r.n} ×</b><span>${esc(r.name)}<small>${esc(takes(r))}${r.stl ? ". You changed it: slice its STL" : ""}</small></span>${get(r)}</li>`).join("")}</ul></section>`).join("")}
    <p class="note">3MF projects for PrusaSlicer, a plate each. The figures are the slicer’s, brims left out; the test pieces come on top of the sum, and one caliber’s will do: the joints are the same for all.${stlZip(PL.boxes[0].c) ? ` For another slicer, <a href="${esc(stlZip(PL.boxes[0].c, "tag"))}">the parts as STL files</a>, a ZIP per caliber.` : ""}</p>`);
  $("pr-noz").onchange = e => { plan.nozzle = e.target.value; playPanel(); };
}
$("prints").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.stl) saveSTL(b.dataset.stl); else if (b.dataset.do === "zip") printZip(b); else if (b.dataset.do === "copy") (navigator.clipboard ? navigator.clipboard.writeText(printText(wallPrints())) : Promise.reject()).then(() => status("List copied", 1600), () => status("Couldn't copy it", 2500));
};
// The list as plain text, each file by the name it has in the zip: the times it is printed at its end, as _x2
const zipName = r => r.file.split("/").pop().replace(/(\.\w+)$/, (r.n > 1 ? "_x" + r.n : "") + "$1"), wallName = () => `${PRODUCT.name}, ${plural(PL.boxes.length, "box", "boxes")}`;
const printText = L => [wallName(), `${plural(L.prints, "print")}, ${hm(L.sum.t)}, ${g1(printed(L.sum))} g of filament with a ${plan.nozzle} mm nozzle (PrusaSlicer's estimates)`,
  ...L.groups.flatMap(g => ["", g.name + (g.more ? ", " + g.more : ""), ...g.rows.map(r => `${r.n} x ${r.name}: ${takes(r)}. ${r.stl ? "Changed: its STL" : zipName(r)}`)])].join("\n") + "\n";
async function printZip(b) {
  const L = wallPrints(), rows = L.groups.flatMap(g => g.rows); b.disabled = true; status("Packing the files…");
  try {
    const list = await Promise.all(rows.map(async r => { if (!r.stl) return [zipName(r), new Uint8Array(await read(r.file))]; const [name, data] = await stlOf(r.stl); return [zipName({ file: name, n: r.n }), data]; }));
    saveFile(`${wallName().toLowerCase().replace(/\W+/g, "-")}.zip`, zipped([...list, ["print-list.txt", new TextEncoder().encode(printText(L))]])); status("");
  } catch (err) { console.warn(err); status("Couldn’t get all the files. Try it again.", 4000); }
  b.disabled = false;
}
// A zip of files as they are, unpacked (a 3MF is one already): [[name, bytes], …] -> Blob
function zipped(list) {
  const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; }), now = new Date(), day = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1;
  const bytes = (...pairs) => { const out = new DataView(new ArrayBuffer(pairs.reduce((a, p) => a + p[0], 0))); let o = 0; for (const [size, v] of pairs) { if (size === 2) out.setUint16(o, v, true); else out.setUint32(o, v, true); o += size; } return new Uint8Array(out.buffer); }, out = [], index = []; let at = 0, long = 0;
  for (const [name, data] of list) {
    let crc = ~0; for (const b of data) crc = table[(crc ^ b) & 255] ^ crc >>> 8;
    const title = new TextEncoder().encode(name), same = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, day], [4, ~crc >>> 0], [4, data.length], [4, data.length], [2, title.length], [2, 0]], head = bytes([4, 0x04034B50], ...same), more = bytes([4, 0x02014B50], [2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]);
    out.push(head, title, data); index.push(more, title); at += head.length + title.length + data.length; long += more.length + title.length;
  }
  return new Blob([...out, ...index, bytes([4, 0x06054B50], [2, 0], [2, 0], [2, list.length], [2, list.length], [4, long], [4, at], [2, 0])], { type: "application/zip" });
}

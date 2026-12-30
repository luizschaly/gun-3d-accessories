"use strict";
// The playground's print list: every file the wall takes, how many times, what it takes to print, and all of them as one zip.
// The files and their figures are Build it's (timesOf() and figuresOf(), build.js); here they are added up over the wall.
//
// Which plates a wall takes, and how often: [{c, f, n, need: for so many frames, drawers or clips}], the test pieces left out. drawers and frames: [[caliber, how many]], a caliber with its variant's files and a frame by any of its drawers'; joins: {base,
// "cover-plain", …: how many}. A plate that several calibers use is counted once for all of them
function wallPlates(drawers, frames, joins = {}) {
  const rows = new Map(), put = (list, takes, need) => { for (const [c, n] of list) for (const f of c.print_files) if (!f.once && takes(f)) { const r = rows.get(f.file) || { c, f, need: 0 }; r.need += need(n); rows.set(f.file, r); } };
  put(frames, f => !extra(f) && f.per !== "drawer", n => n); put(drawers, f => f.per === "drawer", n => n); put([...frames, ...drawers].slice(0, 1), extra, () => 0);
  return [...rows.values()].map(({ c, f, need }) => ({ c, f, need: f.clips ? joins.clip || 0 : need, n: timesOf(f, { units: need, drawers: need, ...joins }) })).filter(r => r.n);
}
// What the wall takes: {groups: [{name, more, color, rows}], prints, files, sum: {t: minutes, PLA, PETG: grams}}.
// A row is a file: {file, name, mat, n: how many times, t, g: of one, uses: how many of the small parts on its plates, why: what some of them are for, say: in place of those, stl: its parts that were changed in the Editor, whole: they are all there is on it}
function wallPrints() {
  const kinds = new Map(), frames = [], groups = [], sum = { t: 0, PLA: 0, PETG: 0 }, { n: joins, spare } = playCounts(); if (!PL.boxes.length) return { groups, prints: 0, files: 0, sum };
  for (const { drawers } of PL.boxes) { frames.push([drawers[0].c, 1]); for (const { d, c } of drawers) { const k = kinds.get(d.id) || { c, v: playKind(d.id).v, n: 0 }; k.n++; kinds.set(d.id, k); } }
  const all = [...kinds.values()], plates = wallPlates(all.map(({ c, n }) => [c, n]), frames, joins), own = (f, c) => f.file.includes(`/${c.id}/`);
  const named = (c, f) => {                            // what tells it from another tray, card or front: a caliber's by the variant and the front, a shared one by the size of its drawer
    const name = f.name.replace(/, (two colours|\d.*)$/, ""), { v } = all.find(k => k.c === c) || {}, small = drawersOf(c).length > 1; if (own(f, c)) return [name, v && v !== "insert" && (variantNames()[v] || v).toLowerCase(), f.front && `${set.fronts[f.front].toLowerCase()} front`].filter(Boolean).join(", ");
    return set.calibers.some(o => drawersOf(o).length > 1 !== small && o.print_files.some(x => !x.once && x.file === f.file)) ? name : f.per ? `${name}, ${small ? "small" : "tall"}` : `${name} for ${small ? "two small drawers" : "a tall drawer"}`;
  };
  const row = ({ c, f, n, need }) => { const { g, t } = figuresOf(c, f), parts = [...new Set(f.parts)], stl = parts.filter(changesTo), many = f.clips; return { file: f.file, name: named(c, f), mat: f.material, n, g: g * (stl.length && f.parts.length === 1 ? grown(stl[0]) : 1), t, uses: many && `${need * f.parts.length / many} of the ${n * f.parts.length} on ${n > 1 ? "them" : "it"}`, why: spare && extra(f)?.id === "cover-plain" && `${spare < n ? `${spare} of them ` : ""}for the column${spare > 1 ? "s" : ""} with a handle: on while you screw the tie, and again after carrying`, stl, whole: stl.length === parts.length }; };
  for (const c of set.calibers) {
    const mine = all.filter(k => k.c.id === c.id), rows = plates.filter(p => own(p.f, c)).map(row), cut = mine.filter(k => k.c.files.cut_sheet), pads = cut.reduce((a, k) => a + k.n, 0); if (pads) rows.push({ file: cut[0].c.files.cut_sheet, name: "Foam pad", n: pads, stl: [], say: "its cut sheet, on paper at 100 %" });
    if (rows.length) groups.push({ name: c.name, color: c.color, more: plural(mine.reduce((a, k) => a + k.n, 0), "drawer"), rows });
  }
  const shared = plates.filter(p => !set.calibers.some(c => own(p.f, c))), wall = p => !!extra(p.f); groups.push({ name: "Frames, and what every drawer has", rows: shared.filter(p => !wall(p)).map(row) }, { name: "For the wall", rows: shared.filter(wall).map(row) });
  const rows = groups.flatMap(g => g.rows); for (const r of rows) if (r.mat) { sum.t += r.n * r.t; sum[r.mat] += r.n * r.g; }
  return { groups: groups.filter(g => g.rows.length), prints: rows.reduce((a, r) => a + (r.mat ? r.n : 0), 0), files: rows.length, sum };
}
const printed = s => s.PLA + s.PETG, takes = r => r.say || `${r.mat}, ${hm(r.t)}, ${r.stl.length ? "about " : ""}${r.g < 10 ? r.g.toFixed(1) + " g" : grams(r.g)}${r.n > 1 ? " each" : ""}${r.uses ? `; ${r.uses}` : ""}${r.why ? `; ${r.why}` : ""}`;
const changedSay = r => !r.stl.length ? "" : r.whole ? "You changed it: slice its STL" : `You changed ${r.stl.map(baseName).join(" and ")}: slice that STL in place of the one in the 3MF`;
function printList() {
  const el = $("prints"), L = wallPrints(); if (!L.prints) { fill(el, `<p class="soft">No frames yet. Build a wall, and its files stand here.</p>`); return; }
  const get = r => r.stl.map(f => `<button class="btn icon bare" data-stl="${esc(f)}" title="Download the changed part" aria-label="Download the changed ${esc(baseName(f))}">${icon("download")}</button>`).join("") + (r.whole ? "" : `<a class="btn icon bare" href="${esc(assetURL(r.file))}" download="${esc(r.file.split("/").pop())}" title="Download" aria-label="Download ${esc(r.name)}">${icon("download")}</a>`), c = PL.boxes[0].drawers[0].c, { id, v, front } = playKind(PL.boxes[0].drawers[0].d.id), tests = `#${PRODUCT.id}/build/${id}/${v}/1/${front !== Object.keys(set.fronts)[0] ? front + "," : ""}s2`;
  fill(el, `<p class="lead">${plural(L.prints, "print")} from ${plural(L.files, "file")}: ${hm(L.sum.t)} and ${g1(printed(L.sum))} g of filament.</p>
    <div class="acts"><button class="btn main" data-do="zip" title="Every file and this list, in one ZIP">${icon("download")}Download all</button><button class="btn" data-do="copy">Copy the list</button></div>
    ${nozzleMenu("pr-noz")}
    <p class="note">The test pieces come first, before any of these: <a href="${esc(tests)}">Build it</a> has them, and what they tell.</p>
    ${L.groups.map(g => `<section><h3>${g.color ? swatch(g.color) : ""}${esc(g.name)}${g.more ? `<span class="soft">${g.more}</span>` : ""}</h3><ul class="prints">${g.rows.map(r => `<li data-file="${esc(r.file.split("/").pop())}" data-n="${r.n}"><b class="num">${r.n} ×</b><span>${esc(r.name)}<small>${esc(takes(r))}${r.stl.length ? ". " + esc(changedSay(r)) : ""}</small></span>${get(r)}</li>`).join("")}</ul></section>`).join("")}
    <p class="note">3MF projects for PrusaSlicer, a plate each. The figures are the slicer’s, brims included.${stlZip(c) ? ` For another slicer, <a href="${esc(stlZip(c, "tag"))}">the parts as STL files</a>, a ZIP per caliber.` : ""}</p>`);
  if ($("pr-noz")) $("pr-noz").onchange = e => { plan.nozzle = e.target.value; playPanel(); };
}
$("prints").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.stl) saveSTL(b.dataset.stl); else if (b.dataset.do === "zip") printZip(b); else if (b.dataset.do === "copy") (navigator.clipboard ? navigator.clipboard.writeText(printText(wallPrints())) : Promise.reject()).then(() => status("List copied", 1600), () => status("Couldn't copy it", 2500));
};
// The list as plain text, each file by the name it has in the zip: the times it is printed at its end, as _x2
const zipName = r => r.file.split("/").pop().replace(/(\.\w+)$/, (r.n > 1 ? "_x" + r.n : "") + "$1"), wallName = () => `${PRODUCT.name}, ${plural(PL.boxes.length, "frame")}`;
const wallBought = () => { const W = wallFacts(), rows = [...W.bought, ...wallBuys(W).map(r => r.join(": "))]; return rows.length ? ["", "To buy", ...rows] : []; };
const printText = L => [wallName(), `${plural(L.prints, "print")}, ${hm(L.sum.t)}, ${g1(printed(L.sum))} g of filament with a ${plan.nozzle} mm nozzle (PrusaSlicer's estimates)`,
  ...L.groups.flatMap(g => ["", g.name + (g.more ? ", " + g.more : ""), ...g.rows.map(r => `${r.n} x ${r.name}: ${takes(r)}. ${[!r.whole && zipName(r), changedSay(r)].filter(Boolean).join(". ")}`)]), ...wallBought(), "", "The test pieces come first: Build it has them."].join("\n") + "\n";
async function printZip(b) {
  const L = wallPrints(), rows = L.groups.flatMap(g => g.rows); b.disabled = true; status("Packing the files…");
  try {
    const list = await Promise.all(rows.flatMap(r => [...r.stl.map(async f => { const [name, data] = await stlOf(f); return [zipName({ file: name, n: r.n }), data]; }), ...(r.whole ? [] : [read(r.file).then(b => [zipName(r), new Uint8Array(b)])])]));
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

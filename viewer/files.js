"use strict";
// Helpers ($, esc) and reading files: from the web server, or from a picked or dropped folder.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const stored = k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };          // settings kept in this browser
const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

// ------------------------------------------------------------------ files
// readRoot(path) -> Promise<ArrayBuffer>, from the web server or from a picked/dropped folder, with paths relative to the
// repository root; read(path) is the same inside the chosen product's folder (BASE).
// JSON (products.json, config.json, the mesh index, model.json) is revalidated on every load, so a new deploy shows at once;
// meshes carry their fingerprint in the URL (?v=, see loadGeometry), so a changed one is never served from the cache.
let readRoot = path => fetch(path, { cache: /\.json$/i.test(path) ? "no-cache" : "default" }).then(r => { if (!r.ok) throw new Error(path + ": " + r.status); return r.arrayBuffer(); });
let BASE = "";
// "a/b/../c" -> "a/c": a product's file may live in another product ("../cartridge-inserts/models/v10/…")
const normPath = p => p.split("/").reduce((o, s) => (s === ".." && o.length && o[o.length - 1] !== ".." ? o.pop() : s && s !== "." && o.push(s), o), []).join("/");
const read = path => readRoot(normPath(BASE + path));
let localFiles = null;                                // [{path, file}] with repo-relative paths, in folder mode

function useFiles(files) {           // files: [{path, file}] with paths relative to anything above the repo
  const idx = files.find(f => f.path === "products.json" || f.path.endsWith("/products.json"));
  if (!idx) return null;
  const root = idx.path.slice(0, -"products.json".length);
  localFiles = files.filter(f => f.path.startsWith(root)).map(f => ({ path: f.path.slice(root.length), file: f.file }));
  const byPath = new Map(localFiles.map(f => [f.path, f]));
  readRoot = p => { const f = byPath.get(p.split("?")[0]); return f ? f.file.arrayBuffer() : Promise.reject(new Error("missing " + p)); };
  return idx;
}
const text = buf => new TextDecoder().decode(buf), parseJSON = buf => JSON.parse(text(buf));
const readText = p => read(p).then(text), readJSON = p => read(p).then(parseJSON);
const blobs = new Map();
function assetURL(path) {                             // URL for an image or a link to a product file
  path = normPath(BASE + path);
  if (!localFiles) return path.split("/").map(encodeURIComponent).join("/");
  if (!blobs.has(path)) { const f = localFiles.find(f => f.path === path); blobs.set(path, f ? URL.createObjectURL(f.file) : "#"); }
  return blobs.get(path);
}

async function boot() {
  try { INDEX = parseJSON(await readRoot("products.json")); }
  catch { $("open").style.display = "grid"; return; }
  $("product").replaceChildren(...INDEX.products.map(p => new Option(p.name, p.id)));
  $("product").title = "Product";
  const { prod, rest } = splitHash(location.hash);
  useProduct(prod, rest);
}

async function openFiles(list) {
  if (!useFiles(list)) { status("No products.json in that folder: pick the repository folder.", 4000); return; }
  $("open").style.display = "none";
  meshes.clear(); meshIndexes.clear();               // the picked files may differ from the server's
  boot();
}

$("pick").onclick = $("pick2").onclick = () => $("folder").click();
$("folder").onchange = e => openFiles([...e.target.files].map(f => ({ path: f.webkitRelativePath || f.name, file: f })));

// Dropping a folder (or files) anywhere on the page.
async function walk(entry, out) {
  if (entry.isFile) out.push(await new Promise(res => entry.file(f => res({ path: entry.fullPath.slice(1), file: f }))));
  else if (entry.isDirectory) {
    const reader = entry.createReader();
    for (let batch; (batch = await new Promise(res => reader.readEntries(res))).length;)
      for (const e of batch) await walk(e, out);
  }
  return out;
}
addEventListener("dragover", e => { e.preventDefault(); $("open").classList.add("over"); });
addEventListener("dragleave", () => $("open").classList.remove("over"));
addEventListener("drop", async e => {
  e.preventDefault(); $("open").classList.remove("over");
  const out = [];
  for (const item of e.dataTransfer.items) { const en = item.webkitGetAsEntry && item.webkitGetAsEntry(); if (en) await walk(en, out); }
  openFiles(out);
});

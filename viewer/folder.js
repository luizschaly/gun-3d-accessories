"use strict";
// Starting the viewer: from the web server, or from a folder that is picked or dropped on the page when the browser keeps the files beside it to itself.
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
const blobs = new Map();
function assetURL(path) {                             // URL for an image or a link to a product file
  path = normPath(BASE + path);
  if (!localFiles) return path.split("/").map(encodeURIComponent).join("/");
  if (!blobs.has(path)) { const f = localFiles.find(f => f.path === path); blobs.set(path, f ? URL.createObjectURL(f.file) : "#"); }
  return blobs.get(path);
}

async function boot() {
  awake(false);
  try { INDEX = parseJSON(await readRoot("products.json")); }
  catch { $("open").hidden = false; return; }
  const { prod, rest } = splitHash(ADDRESS.mine = location.hash);
  useProduct(prod, rest);
}

async function openFiles(list) {
  if (!useFiles(list)) { status("No products.json in that folder: pick the repository folder.", 4000); return; }
  $("open").hidden = true;
  meshes.clear(); meshIndexes.clear();               // the picked files may differ from the server's
  boot();
}

$("pick-folder").onclick = () => $("folder").click();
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

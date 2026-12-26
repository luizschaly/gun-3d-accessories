"use strict";
// Helpers ($, esc) and reading files from the web server. The home page's cards read theirs with it too (site/spin.js).
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const stored = k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };          // settings kept in this browser
const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const PHONE = "(max-width: 860px) and (min-height: 521px), (max-width: 599px)";      // as in viewer.css

// ------------------------------------------------------------------ files
// readRoot(path) -> Promise<ArrayBuffer>, from the web server (or from a picked or dropped folder: folder.js), with paths relative to the
// repository root; read(path) is the same inside the chosen product's folder (BASE).
// JSON (products.json, config.json, the mesh index) is revalidated on every load, so a new deploy shows at once;
// meshes carry their fingerprint in the URL (?v=, see loadGeometry), so a changed one is never served from the cache.
// The first few are asked for by viewer.html, before the scripts are here (EARLY). A hiccup (the line gone for a moment, a busy server) is tried again twice, a little later.
var EARLY = EARLY || new Map();
let readRoot = async path => {
  for (let n = 0; ; n++) {
    let status = 0, why = "no connection";
    try { const asked = EARLY.get(path); EARLY.delete(path); EARLY.over ||= !asked; const r = await (asked || fetch(path, { cache: /\.json$/i.test(path) ? "no-cache" : "default" })); status = r.status; if (r.ok) return await r.arrayBuffer(); why = status; } catch { /* no connection, or it broke off */ }
    if (n === 2 || status >= 400 && status < 500 && status !== 429 || location.protocol === "file:") throw Object.assign(new Error(`${path}: ${why}`), { status });
    await new Promise(r => setTimeout(r, 300 * 3 ** n));
  }
};
let BASE = "";
// "a/b/../c" -> "a/c": a product's file may live in another product ("../cartridge-inserts/models/v10/…")
const normPath = p => p.split("/").reduce((o, s) => (s === ".." && o.length && o[o.length - 1] !== ".." ? o.pop() : s && s !== "." && o.push(s), o), []).join("/");
const read = path => readRoot(normPath(BASE + path));
async function gunzip(buf) {
  const u = new Uint8Array(buf); if (u[0] !== 0x1f || u[1] !== 0x8b) return buf;      // a server may have unpacked it already
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
const text = buf => new TextDecoder().decode(buf), parseJSON = buf => JSON.parse(text(buf));
const readJSON = p => read(p).then(parseJSON);

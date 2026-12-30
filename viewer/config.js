"use strict";
// Expanding a packed config.json, as tools/configpack.py writes it (the same rules; its header explains them):
// version "templates" and each caliber's "template" list, "variant_fields" per variant, "patch" (JSON pointers), and
// "{id}", "{name}", "{label}", "{color}" in strings. expandCal(c, templates, variant) gives one caliber whole.
const CFG_SUBST = ["id", "name", "label", "color"];
const isObj = o => o && typeof o === "object" && !Array.isArray(o);
function cfgMerge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const old = out[k];
    out[k] = isObj(v) && isObj(old) && !Object.keys(old).every(x => x in v) ? { ...old, ...v } : v;
  }
  return out;
}
function cfgClean(d) {
  const out = {};
  for (const [k, v] of Object.entries(d)) {
    if (v === null) continue;
    out[k] = isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null)) : v;
  }
  return out;
}
function cfgFill(o, vals) {
  if (typeof o === "string") { for (const [k, v] of vals) o = o.split("{" + k + "}").join(v); return o; }
  if (Array.isArray(o)) return o.map(x => cfgFill(x, vals));
  if (isObj(o)) return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, cfgFill(v, vals)]));
  return o;
}
function cfgLayered(o, T) {
  let r = {};
  for (const t of o.template || []) r = cfgMerge(r, T[t]);
  const own = { ...o }; delete own.template; delete own.patch;
  r = JSON.parse(JSON.stringify(cfgMerge(r, own)));            // a copy: patches must not change the templates
  for (const [path, v] of Object.entries(o.patch || {})) {
    const keys = path.split("/").slice(1).map(p => p.replace(/~1/g, "/").replace(/~0/g, "~")), last = keys.pop();
    let x = r;
    for (const k of keys) x = x[k];
    x[last] = v;
  }
  return r;
}
function expandCal(c, T = {}, variant = null) {
  const base = { ...c }; delete base.variant_fields;
  let r = cfgLayered(base, T);
  if (variant && c.variant_fields && c.variant_fields[variant]) r = cfgMerge(r, cfgLayered(c.variant_fields[variant], T));
  r = cfgClean(r);
  return cfgFill(r, CFG_SUBST.filter(k => typeof r[k] === "string").map(k => [k, r[k]]));
}
// The parts of one unit (a frame with its drawers, a tray with its supports, a machine) of caliber c, with what goes with a wall of them: [{id, name, groups, qty, file, mat,
// color, g, time, bought, once}], as products/README.md ("Parts") explains them. set: the version; c: one of its calibers as versionSet() or expandCal() gives it for that
// variant, never as the config packs it. parts_data() in tools/configpack.py is its twin, and the two must say the same (tools/parts_test.js)
function partsData(cfg, set, c, variant, front) {
  variant = variant || cfg.default_variant || "insert";
  front = front || Object.keys(set.fronts || {})[0];
  const wall = set.accessories || {}, sliced = (c.print_estimate || {})["nozzle_0.4"];      // the trays' figures
  return [...(c.print_parts || c.tray_parts || []), ...(wall.items || []), ...(wall.buy || []).filter(b => b.id)]
    .filter(r => (!r.variants || r.variants.includes(variant)) && (!r.front || r.front === front)).map(r => {
      const est = "g" in r || !sliced ? r : r.id === "tray" ? sliced : (sliced.parts || {})[r.id] || r, mat = r.mat || (r.bought ? null : "pla");
      return { id: r.id, name: r.name, groups: r.groups, qty: (r.qty ?? r.n ?? 1) * (r.per === "drawer" ? c.drawers.length : 1),
        file: r.bought ? null : (mat === "foam" ? c.files.cut_sheet : r.file) ?? null, mat, color: r.color, g: est.g ?? est.filament_g ?? null, time: est.time ?? null, bought: !!r.bought, once: !!r.once };
    });
}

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
// The variants a caliber has besides its own ("insert"): from variant_fields, or (older configs) extra files keys.
const calVariants = c => Object.keys(c.variant_fields || {});

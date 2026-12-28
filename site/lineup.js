"use strict";
// The caliber line-up, on the home page and in the viewer.
// Every cartridge at one scale, from its rim diameter and overall length; the outline is a sketch per caliber: its short
// name, then the case's length and the bodies' widths (case, bullet) as parts of the overall length and the rim.
const SHAPES = { "9mm-luger": ["9mm", .645, 1, .9], "45-acp": [".45", .70, 1, .96], "38-tpc": [".38 TPC", .66, 1, .9], "38-spl": [".38 SPL", .745, .86, .82, "flat"], "357-mag": [".357", .81, .86, .82, "flat"], "22-lr": [".22 LR", .615, .81, .8, "rimmed"], "308-win": [".308", .72, .98, .66, "neck"] };
function cartridge({ id, cartridge: size }, empty) {      // empty: the fired case alone
  if (!size || !size.overall_length) return '<i class="dot"></i>';
  const [, cl, bw, blw, kind] = SHAPES[id] || ["", .66, 1, .9], rim = size.rim_diameter, oal = size.overall_length;
  const neck = kind === "neck", rimmed = kind === "flat" || kind === "rimmed", c = oal * (1 - cl), w = rim * bw, b = rim * blw, m = rim / 2, L = m - w / 2, R = L + w, l = m - b / 2, r = l + b, base = oal - 1.3;
  const sh = c + oal * .115, top = neck ? sh + oal * .05 : c;       // a bottleneck: the neck, then the shoulder
  const body = neck ? `M${l - .4} ${c}H${r + .4}V${sh}L${R} ${top}V${base - 1}H${L}V${top}L${l - .4} ${sh}Z` : `M${L} ${c}H${R}V${base - (rimmed ? 0 : 1)}H${L}Z`;
  const tip = kind === "flat" ? `M${l} ${c + .3}V${c * .55}Q${l + .2} ${c * .2} ${m - b * .27} 0H${m + b * .27}Q${r - .2} ${c * .2} ${r} ${c * .55}V${c + .3}Z` : `M${l} ${c + .3}V${c * .7}Q${l} ${c * .16} ${m} 0Q${r} ${c * .16} ${r} ${c * .7}V${c + .3}Z`;
  const cut = empty ? c : 0;
  return `<svg viewBox="0 ${cut} ${rim} ${oal - cut}" style="--oal:${oal - cut}"${empty ? ' class="empty"' : ""} aria-hidden="true">${empty ? "" : `<path class="bullet" d="${tip}"/>`}<path class="case" d="${body}"/>${rimmed ? "" : `<rect class="case" x="${m - rim * .42}" y="${base - 1.1}" width="${rim * .84}" height="1.3"/>`}<rect
    class="case" y="${base}" width="${rim}" height="1.3" rx=".3"/><rect class="shine" x="${L + w * .16}" y="${top}" width="${w * .13}" height="${base - 1.2 - top}"/><rect class="shade" x="${L + w * .72}" y="${top}" width="${w * .28}" height="${base - 1 - top}"/></svg>`;
}
// A button for one caliber: its cartridge over its short name
function calButton(c, title, onclick, empty) {
  const b = document.createElement("button"), short = (SHAPES[c.id] || [c.label || c.name])[0];
  b.dataset.id = c.id; b.title = title; b.setAttribute("aria-label", title.includes(short) ? title : `${short}, ${title}`); b.onclick = onclick;
  b.innerHTML = cartridge(c, empty) + `<span data-t="${Site.esc(short)}">${Site.esc(short)}</span>`;      // data-t: site.css keeps the room its bold letters take
  return b;
}

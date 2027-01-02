"use strict";
// Where the holes of a round can go, for any count. custom.py runs it for a caliber whose holes it has no layouts of: node layouts.js '{"ask": "sizes" | "holes", …}', and prints what it finds as JSON. The same question gets the same answer on every machine
//
// sizes: {hole, apart, edge, wall, pocket, least, most}  -> {necks: [the neck's radius for 1, 2, … rounds]}, as long as it is at most `most`; least: the smallest neck
// holes: {count, neck, quick, hole, apart, edge, wall, pocket}  -> {neck, holes: [[x, y], …]}, as evenly spread in a neck of that radius as it finds them, the front at -y; neck: a hundredth larger where the rounding had left too little; quick: from a few starts only, for a test
//        from: [holes, …], layouts for as many rounds or more: then from those, each with as many holes left out as it has too many, in many ways, as they are, if that fits, and pushed apart. One for as many that fits stays as it is if it has no large gap, if the can is the smallest there is, or if the best found has a gap less than a twentieth smaller
// hole: a hole's diameter; apart: two holes' middles; edge: from the neck's outside to a hole, and wall: without what stands beside the hole; pocket: {deep, from, to, near, wall, face}, the room round each of the three tongues: how far in from the neck, and along it from its bump, mm; a hole stays `wall` from it, and `face` more along its flat
// side up to `near` past its ends: what is left at the deck's top, where a hole is wider, would be too thin there
//
// How large: of many starts pressed together until the neck can't get smaller, and of tidy patterns (rings, each in the gaps of the one before, and pieces of a honeycomb), the smallest neck; a tidy pattern also if it is TIDY larger. It isn't the smallest there is: a far longer search saves up to 1.3 mm across
// How even: in that neck holes push each other away until they lie still, from as many starts, and then from the best of those with a hole moved into the largest gap. The one whose largest gap is smallest is taken
const TAU = 2 * Math.PI, TIDY = .5, FRONTS = [0, 1, 2].map(i => (-90 + 120 * i) * Math.PI / 180), COPIES = [[1, 0], [-.5, Math.sqrt(3) / 2], [-.5, -Math.sqrt(3) / 2]];
const wrap = a => a - TAU * Math.round(a / TAU), gcd = (a, b) => b ? gcd(b, a % b) : a, polar = at => at.map(([x, y]) => [Math.hypot(x, y), Math.atan2(y, x)]), turned = (at, a) => { const c = Math.cos(a), s = Math.sin(a); return at.map(([x, y]) => [c * x - s * y, s * x + c * y]); };
const random = seed => { let s = seed; return () => ((s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), ((s ^ s >>> 14) >>> 0) / 4294967296)); };
const apartBy = (at, apart) => { for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) if ((at[i][0] - at[j][0]) ** 2 + (at[i][1] - at[j][1]) ** 2 < (apart - 1e-3) ** 2) return false; return true; };

// ------------------------------------------------------------------ the neck that a layout needs
function wallToPockets(P, { hole, pocket }, neck, turn) {      // P: middles, [radius, angle]; the least wall, less `face` where it has to be thicker
  const q = neck - pocket.deep; let least = Infinity;
  for (const [d, a] of P) for (const front of FRONTS) {
    const off = wrap(a + turn - front), c = Math.min(Math.max(off, pocket.from / neck), pocket.to / neck), u = Math.cos(off - c) * d, v = Math.sin(off - c) * d;
    least = Math.min(least, u > q ? -1 : Math.hypot(u - q, v) - hole / 2 - (Math.abs(c - off) * neck < pocket.near ? pocket.face : 0));
  }
  return least;
}
const HAIR = .005, TURNS = [0, 5.5, ...Array.from({ length: 80 }, (_, i) => (i + 1) * 1.5)].map(d => d * Math.PI / 180);
// The least neck of a tidy layout, and the first turn that gives it; null if it is over the limit
function neckOf(at, can, limit = Infinity) {
  const { hole, edge, pocket } = can, half = hole / 2, far = Math.max(...at.map(p => Math.hypot(...p))), base = far + half + edge, most = pocket.deep + pocket.wall + pocket.face - can.wall; if (base >= limit) return null;
  const P = polar(at).filter(([d]) => d > base - 2 * pocket.deep - half - pocket.wall - .6), good = (neck, turn) => wallToPockets(P, can, neck, turn) >= pocket.wall - HAIR;
  for (let n = base; n < base + most; n += .1) for (const turn of TURNS) if (good(n, turn)) { let neck = n; if (n > base) for (let k = 1; k < 10; k++) if (good(n - k * .01, turn)) neck = n - k * .01; return { neck, turn }; }
  return { neck: base + most, turn: 0 };
}

// ------------------------------------------------------------------ tidy patterns
function rings(count, apart) {
  const lists = [];
  (function more(list, left) {
    if (!left) { lists.push(list); return; }
    const last = list[list.length - 1]; for (let n = last ? last + (last === 1 ? 2 : 3) : 1; n <= left && n <= (last || 0) + (last === 1 ? 7 : 9) && (last || n <= 6); n++) more([...list, n], left - n);
  })([], count);
  return lists.map(list => {
    const at = []; let r = 0, turn = -Math.PI / 2, was = 0;
    for (const n of list) {
      const own = n > 1 ? .5 / Math.sin(Math.PI / n) : 0;
      if (!was) r = own; else { const gap = was > 1 ? Math.PI / (was * n / gcd(was, n)) : 0, s = r * Math.sin(gap); r = Math.max(own, s < 1 ? r * Math.cos(gap) + Math.sqrt(1 - s * s) : own); turn += gap; }
      for (let k = 0; k < n; k++) at.push([r * apart * Math.cos(turn + TAU * k / n), r * apart * Math.sin(turn + TAU * k / n)]); was = n;
    }
    return { at, far: r * apart };
  });
}
function middle(at) {                                  // of the smallest circle round points: steps toward the furthest
  let x = 0, y = 0; for (const p of at) { x += p[0] / at.length; y += p[1] / at.length; } if (Math.hypot(x * at.length, y * at.length) < 1e-9) return [0, 0];
  for (let i = 1; i < 400; i++) { let far = null, d = -1; for (const p of at) { const e = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (e > d) { d = e; far = p; } } x += (far[0] - x) / (i + 1); y += (far[1] - y) / (i + 1); }
  return [x, y];
}
function honeycomb(count, apart) {                     // so many of its cells round a middle, for a few dozen middles
  const cells = [], m = Math.ceil(Math.sqrt(count)) + 2; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const x = i + j / 2, y = j * Math.sqrt(3) / 2; if (x * x + y * y < m * m) cells.push([x, y]); }
  const out = [], seen = new Set();
  for (let u = 0; u <= 12; u++) for (let v = 0; v <= u; v++) {
    const c = [.5 * u / 12, .5 * v / 12 / Math.sqrt(3)], near = cells.map((p, i) => [Math.round(1e6 * Math.hypot(p[0] - c[0], p[1] - c[1])), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, count).map(p => p[1]), key = [...near].sort((a, b) => a - b).join(); if (seen.has(key)) continue; seen.add(key);
    const at = near.map(i => cells[i]), [x, y] = middle(at), put = at.map(p => [(p[0] - x) * apart, (p[1] - y) * apart]); out.push({ at: put, far: Math.max(...put.map(p => Math.hypot(...p))) });
  }
  return out;
}

// ------------------------------------------------------------------ holes that push each other
// Places in motion: pairs(push) goes through what is near each other, hold() keeps all inside the neck and off the pockets; both say how far the worst one is where it mustn't be. three: these are a third of the holes, the others their copies round the middle; centre: one more stays there; all: off a pocket's flat side too, before they are as near as at its ends
function holes(start, can, { three = false, centre = false, reach, all = false }) {
  const { hole, apart, edge, pocket } = can, half = hole / 2, n = start.length, X = Float64Array.from(start, p => p[0]), Y = Float64Array.from(start, p => p[1]), FX = new Float64Array(n), FY = new Float64Array(n), VX = new Float64Array(n), VY = new Float64Array(n); let near = [];
  return {
    X, Y, calm() { VX.fill(0); VY.fill(0); },
    list() { near = []; for (let i = 0; i < n; i++) for (let j = three ? i : i + 1; j < n; j++) for (let g = 0; g < (three ? 3 : 1); g++) { if (i === j && g !== 1) continue; const [c, s] = COPIES[g]; if ((X[i] - c * X[j] + s * Y[j]) ** 2 + (Y[i] - s * X[j] - c * Y[j]) ** 2 < reach ** 2) near.push(i, j, g); } },
    forces(neck, wide, soft) {                         // wide: how far apart they would like to be, and soft: how much they care
      const far = neck - edge - half, q = neck - pocket.deep; let worst = 0; FX.fill(0); FY.fill(0);
      for (let k = 0; k < near.length; k += 3) {
        const i = near[k], j = near[k + 1], [c, s] = COPIES[near[k + 2]], x = X[i] - (c * X[j] - s * Y[j]), y = Y[i] - (s * X[j] + c * Y[j]), d2 = x * x + y * y; if (d2 >= wide * wide) continue;
        const d = Math.sqrt(d2) || 1e-6, o = d < apart ? apart - d : 0, f = o + soft * (wide - d), u = f * x / d, v = f * y / d; if (o > worst) worst = o; FX[i] += u; FY[i] += v; FX[j] -= c * u + s * v; FY[j] -= -s * u + c * v;
      }
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(X[i], Y[i]) || 1e-6, u = X[i] / d, v = Y[i] / d; let o = d - far; if (o > 0) { FX[i] -= 2 * o * u; FY[i] -= 2 * o * v; if (o > worst) worst = o; }
        if (centre && (o = apart - d) > 0) { FX[i] += 2 * o * u; FY[i] += 2 * o * v; if (o > worst) worst = o; }
        if (d > q - half - pocket.wall - (all ? pocket.face : 0)) for (const front of FRONTS) {
          const off = wrap(Math.atan2(Y[i], X[i]) - front); if (Math.abs(off) > .9) continue;
          const c = Math.min(Math.max(off, pocket.from / neck), pocket.to / neck), x = X[i] - q * Math.cos(front + c), y = Y[i] - q * Math.sin(front + c), e = Math.hypot(x, y) || 1e-6;
          o = half + pocket.wall + (Math.abs(off - c) * neck < pocket.near ? pocket.face : 0) - e; if (o > 0) { FX[i] += 1.5 * o * x / e; FY[i] += 1.5 * o * y / e; if (o > worst) worst = o; }
        }
      }
      return worst;
    },
    step(keep, take) { for (let i = 0; i < n; i++) { VX[i] = keep * VX[i] + take * FX[i]; VY[i] = keep * VY[i] + take * FY[i]; X[i] += VX[i]; Y[i] += VY[i]; } },
    all() { const at = centre ? [[0, 0]] : []; for (let i = 0; i < n; i++) for (const [c, s] of three ? COPIES : COPIES.slice(0, 1)) at.push([c * X[i] - s * Y[i], s * X[i] + c * Y[i]]); return at; },
  };
}
// From a start the neck comes in as long as the holes find room: the places then, or null if they never did
function pressed(start, can, from, { three, centre }) {
  const { apart } = can, all = holes(start, can, { three, centre, reach: apart * 1.35 }), { X, Y } = all, many = start.length * (three ? 3 : 1); let neck = from, step = Math.max(.1, from * .008), good = null;
  for (let round = 0; round < 16; round++) {
    all.calm(); all.list(); let worst = 9;
    for (let i = 0, most = good ? 90 : 60 + 4 * many; i < most; i++) { worst = all.forces(neck, apart, 0); if (worst < .004) break; all.step(.82, .33); if (i % 30 === 29) all.list(); }
    if (worst < .02) { good = { neck, X: X.slice(), Y: Y.slice() }; neck -= step; } else { if (!good) return null; X.set(good.X); Y.set(good.Y); step *= .45; neck = good.neck - step; }
    if (step < .01) break;
  }
  X.set(good.X); Y.set(good.Y); const at = all.all(); let least = Infinity; for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) least = Math.min(least, Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]));
  const grow = Math.max(1, apart / least); return at.map(p => p.map(v => v * grow));
}
// So many at random in a circle; of three alike only a third
const thrown = (count, r, rnd, three, centre) => Array.from({ length: three ? Math.floor(count / 3) : count }, () => { const a = rnd() * TAU, d = r * Math.sqrt(centre ? .1 + .9 * rnd() : rnd()); return [d * Math.cos(a), d * Math.sin(a)]; });

// ------------------------------------------------------------------ how large
function size(count, can, starts = 14) {
  const { hole, apart, edge, pocket } = can, half = hole / 2, good = []; let best = null, tried = 0;
  for (const l of [...rings(count, apart), ...honeycomb(count, apart)].sort((a, b) => a.far - b.far)) { if (tried > 12) break; if (!apartBy(l.at, apart)) continue; tried++; good.push(l); const r = neckOf(l.at, can, best ? best.neck - .01 : Infinity); if (r && (!best || r.neck < best.neck - .01)) best = { at: turned(l.at, r.turn), neck: r.neck }; }
  let tight = null; const rnd = random(count * 7919 + 11), list = [];
  if (count > 3) for (let i = 0; i < starts; i++) { const three = count % 3 !== 2 && i % 3 !== 2, centre = three && count % 3 === 1; list.push([{ three, centre }, thrown(count, best.neck - half - can.wall, rnd, three, centre)]); }
  if (count > 3) list.unshift(...good.slice(0, 5).map(l => [{}, l.at.map(p => [p[0] + .1 * rnd(), p[1] + .1 * rnd()])]));
  for (const [how, start] of list) {
    const at = pressed(start, can, (tight ? Math.min(tight.neck, best.neck) : best.neck) - .05, how); if (!at) continue;
    const P = polar(at); let neck = Math.max(...P.map(p => p[0])) + half + edge; while (wallToPockets(P, can, neck, 0) < pocket.wall - HAIR) neck += .01; if (!tight || neck < tight.neck - .01) tight = { at, neck };
  }
  return tight && tight.neck < best.neck - TIDY ? tight : best;
}
const upTo = (neck, least) => Math.max(least, Math.round(neck * 100) / 100);
function sizes(can) {
  const necks = []; for (let n = 1; ; n++) { const neck = upTo(size(n, can).neck, can.least); if (neck > can.most + 1) break; necks.push(neck); }
  for (let n = necks.length - 2; n >= 0; n--) if (necks[n] > can.most) necks[n] = Math.min(necks[n], necks[n + 1]);      // one fewer goes in there too
  while (necks.length && necks[necks.length - 1] > can.most) necks.pop(); return necks;
}

// ------------------------------------------------------------------ how even
// The largest circle that touches no hole, and neither the neck's edge nor a pocket: [its radius, x, y]
function gap(at, { hole, edge, pocket }, neck) {
  const half = hole / 2, far = neck - edge, q = neck - pocket.deep; let best = [0, 0, 0];
  const free = (x, y) => {
    const d = Math.hypot(x, y); let m = far - d; if (m < best[0]) return m; for (const [u, v] of at) { m = Math.min(m, Math.hypot(x - u, y - v) - half); if (m < best[0]) return m; }
    const a = Math.atan2(y, x); for (const front of FRONTS) { const c = front + Math.min(Math.max(wrap(a - front), pocket.from / neck), pocket.to / neck); m = Math.min(m, d * Math.cos(a - c) > q ? 0 : Math.hypot(x - q * Math.cos(c), y - q * Math.sin(c))); } return m;
  }, look = (x, y) => { const m = free(x, y); if (m > best[0]) best = [m, x, y]; };
  for (let x = -far; x <= far; x += half / 5) for (let y = -far; y <= far; y += half / 5) look(x, y);
  for (let s = half / 10; s > .01; s /= 2) for (let k = 0, [, x, y] = best; k < 8; k++) look(x + s * Math.cos(k * TAU / 8), y + s * Math.sin(k * TAU / 8));
  return best;
}
function spread({ count, neck, quick, from: others, ...exact }) {
  const can = { ...exact, apart: exact.apart + .002, hole: exact.hole + .002 }, { apart, hole, edge } = can, half = hole / 2, r = neck - half - can.wall, wide = Math.max(apart, 2.28 * (neck - edge - .1 * half) / Math.sqrt(count)), own = others ? null : size(count, exact), rnd = random(count * 7919 + 5), best = [];      // a little further apart than asked, for the rounding at the end; wide: as far as so many could be if they lay evenly, and some more
  const settle = (start, turns = 900) => {             // they push for a while, then less and less, and then only what is too near is put right
    const all = holes(start, can, { reach: wide * 1.25, all: true }); let worst = 9; for (let i = 0; i < turns; i++) { if (i % 20 === 0) all.list(); const left = turns - i; worst = all.forces(neck, wide, .15 * Math.min(1, Math.max(0, (left - 250) / 100))); if (left <= 250 && worst < 5e-4) break; all.step(.82, .3); }
    const at = all.all(), [room, ...where] = gap(at, can, neck), score = room + (worst < 6e-4 ? 0 : 1e3 + worst); if (!best.some(b => Math.abs(b.score - score) < 1e-3)) { best.push({ at, where, score }); best.sort((a, b) => a.score - b.score); best.length = Math.min(best.length, 12); }
  };
  const taken = others && without(others); if (taken === true) return { neck, holes: others.find(at => at.length === count) };
  if (!others) { settle(own.at); for (const l of [...rings(count, apart), ...honeycomb(count, apart)]) { const r = neckOf(l.at, can, neck + .6); if (r) settle(turned(l.at, r.turn)); } }
  function without(others) {                           // true: the one that is there is even enough
    const all = [], seen = new Set(), look = (at, out) => { const key = [others.indexOf(at), ...[...out].sort((a, b) => a - b)].join(); if (seen.has(key)) return; seen.add(key); const left = at.filter((p, i) => !out.includes(i)); const fits = Math.max(...left.map(p => Math.hypot(...p))) <= neck - edge - exact.hole / 2 + .006 && wallToPockets(polar(left), exact, neck, 0) >= exact.pocket.wall - .006, [score, ...where] = gap(left, can, neck); all.push({ at: left, where, score, of: at, out, fits }); };
    for (const at of others) {
      const many = at.length - count; if (!many) { look(at, []); const now = all[all.length - 1]; if (now.fits && (now.score < .85 * half || neck <= exact.least)) return true; continue; }
      let good = [[]]; for (let k = 1; k <= many; k++) {      // hole by hole, from the few that were best with one fewer out; and some at random
        const from = all.length; for (const out of good) for (let i = 0; i < at.length; i++) if (!out.includes(i)) look(at, [...out, i]); const last = all.splice(from).sort((a, b) => a.score - b.score); good = last.slice(0, quick ? 1 : 4).map(l => l.out); if (k === many) all.push(...last);
      }
      for (let i = 0; many > 1 && i < (quick ? 3 : 60); i++) { const out = new Set(); while (out.size < many) out.add(Math.floor(rnd() * at.length)); look(at, [...out]); }
    }
    all.sort((a, b) => a.score - b.score); best.push(...all.filter(l => l.fits).slice(0, 6)); best.was = all.find(l => l.fits && l.at.length === l.of.length); for (const at of others) for (const l of all.filter(l => l.of === at).slice(0, quick ? 3 : 90)) settle(l.at); return false;
  }
  const fresh = (i, turns) => { const three = count > 3 && count % 3 !== 2 && i % 2 > 0, centre = three && count % 3 === 1, some = thrown(count, r, rnd, three, centre); settle(three ? [...some.flatMap(([x, y]) => COPIES.map(([c, s]) => [c * x - s * y, s * x + c * y])), ...(centre ? [[0, 0]] : [])] : some, turns); }, poor = () => best[0].score > (quick ? 1e3 : .95 * half); if (!others) for (let i = 0; i < (quick ? 3 : 40); i++) fresh(i, 1100);      // poor: a gap nearly as large as a hole, or none that fits
  for (let i = 0; i < (quick ? 3 : 120) || i < (best[0].score > 1e3 ? 300 : 2400) && poor(); i++) {      // the most crowded hole, or any, into the largest gap; or all of them shaken. Where that doesn't help, new starts in between, which push for longer
    if (i >= (quick ? 3 : 120) && i % 2) { fresh(i >> 1, 2500); continue; }
    const from = best[Math.floor(rnd() ** 1.5 * best.length)], at = from.at.map(p => [...p]), crowd = ([x, y]) => at.reduce((sum, [u, v]) => sum + Math.max(0, 1.2 * apart - Math.hypot(x - u, y - v)), 0), k = i % 3 ? Math.floor(rnd() * count) : at.map((p, j) => [crowd(p), j]).sort((a, b) => b[0] - a[0])[Math.floor(rnd() * 3) % count][1];
    if (i % 4 < 3) at[k] = from.where.map(v => v + rnd() - .5); for (const p of at) for (const a of [0, 1]) p[a] += (i % 4 < 3 ? .05 : .3) * apart * (rnd() - .5); settle(at);
  }
  const now = others && best.was; if (now && best[0].score > .95 * now.score) best[0] = now;
  const lie = best[0].score < 1e3; if (!lie && !own) throw new Error(`no room for ${count} in a neck of ${neck}`); return { neck: lie ? neck : Math.max(neck, Math.ceil(own.neck * 100 - 1e-6) / 100), holes: (lie ? best[0].at : own.at).map(p => p.map(v => Math.round(v * 1e3) / 1e3 + 0)) };      // where none settled, as they were pressed: full honeycombs
}

const { ask, ...told } = JSON.parse(process.argv[2]); console.log(JSON.stringify(ask === "sizes" ? { necks: sizes(told) } : spread(told)));

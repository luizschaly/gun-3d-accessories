"use strict";
// The live 3D in the products' cards. Each stands on a print bed that turns by itself, slower while its good side is to the visitor, and does its job once a turn: the drawer's knob turns and it slides out to its first stop, the trays come
// apart, the can's lid turns and comes off, the sorter sorts. Pointed at, it shows that side and stays; dragged, it is turned by hand; another caliber is printed.
// The viewer draws it: files.js to stack.js of viewer/, listed in the page's #space and loaded when the page is there. Its one canvas (#view) is never shown; each card gets its picture on a canvas of
// its own, over the bed. Parts, sizes and what slides are the config's. Without a graphics card, and whenever something doesn't come, the pictures (shots.js) stay or are back.
const Spin = (() => {
  // ---------------------------------------------------------------- how it moves: seconds, unless it says something else
  const T = {
    turn: 16, back: 2.5, face: 50 * Math.PI / 180,     // once round; how much faster its back goes by than its front; how far from there its job is on show
    job: 1.2, apart: .2, seam: 1.4,                    // the drawer's way, its knob's turn before it included, and the trays'; how far those come apart (1: as in the viewer); from the end of a pour to the next one
    least: .4,                                         // a drawer already part of the way: at least so much of that time
    strip: .2, print: 1.4, rise: 1.4, drop: .35, high: 30,      // the old one is gone, the new one printed (rise: 1 would be evenly, more is slower at first), its rounds come down, from so many mm
    side: .7, wait: 3, start: .23, level: .67, glow: .2,      // pointed at: round to the best side; let go: until it turns on; then its pace and its height come back, each by two thirds in so long; and how long the page takes to colour the bed
    low: .1, top: 1.2,                                 // by hand it turns as in the viewer (HAND in viewer/space.js); how low and how high one can look here
    idle: 29,                                          // ms between two pictures of a card nobody touches: 30 a second
  };
  // A product in its pictures (tools/pictures.js): the side it is seen from, its best one, and how it is f of the way through them. far: how far apart the trays get there, end: how far through them the card has room for (as far apart as here). apart: its own T.apart. pour: the number of the sorter's
  const POSES = {
    slider: { from: [-2.22, .22], at: f => ({ open: soft(f) }) },
    inserts: { from: [-.65, .32], at: f => ({ open: .4 * soft(f) / T.apart }), far: .4, end: .5 },
    can: { from: [-1.95, .3], at: f => ({ open: soft(f) }), far: .45, apart: .45 },
    sorter: { from: [-2.18, .34], at: f => ({ theta: -2.5 + .6 * f, t: 2 + 1.5 * f }), pour: 2 },
  };
  const FINE = [1024, 1.5], ROOM = { side: 8, top: 8, foot: 3, up: 73 };      // the light's map, in pixels across, and how much finer than a plain screen it is drawn; what stays free around it on the stage, and how high the bed's middle is on it if there is room, px
  const TURN = 2 * Math.PI, soft = f => f < .5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2, near = a => ((a + Math.PI) % TURN + TURN) % TURN - Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const root = document.documentElement, glass = document.getElementById("view"), { calm, keep } = Site;
  let moving = keep.get("spin") ? keep.get("spin") === "on" : !calm.matches, few = false, raf = 0, fine = false, button = null, opened = false;      // opened: the page's opening is over; before that no picture is changed for the live one. few: a slow device, where only the card in hand moves. fine: they came to rest, so one picture of each in full detail (pace())
  const lively = () => moving || !calm.matches;

  const cards = [...document.querySelectorAll(".card .stage")].map(stage => {
    const shot = stage.querySelector(".shot"), name = shot.dataset.frames, pose = POSES[name], [id, , variant, layers] = stage.hash.slice(1).split("/"), c = {
      name, live: false, caliber: "", theta: pose.from[0], phi: pose.from[1], best: pose.from[0], open: 0, grow: null, held: false, box: null, drawn: 0,      // what the tests look at
      id, variant, layers: +layers || 1, el: stage.closest(".card"), stage, shot, pose, face: pose.from[0], maps: { fine: FINE[0] }, size: null,
      t: 0, pace: 0, wait: 0, coast: null, drag: null, go: null, slide: null, job: null, over: false, freed: false, seen: false, stale: false, busy: false, last: 0, glow: 0, asked: 0,
    };
    if (pose.end) Shots.end(shot, pose.end); hands(c); return c;
  });

  // ---------------------------------------------------------------- what stands on the bed
  let list = null; const config = c => c.cfg ||= (async () => { list ||= readRoot("products.json").then(parseJSON); c.path = (await list).products.find(p => p.id === c.id).path; BASE = c.path; return readJSON("config.json"); })();
  // What lies in a frame's walls isn't drawn: it stands still, and all of it is beside the drawers' trays (the runners' springs). Nobody can see it there, but at this size it would shine through the wall in single pixels
  function hideInWalls(items) { const trays = around(items.filter(it => it.kind === "tray" && it.slides).map(it => boxOf(it))); if (trays) for (const it of items) { const [lo, hi] = boxOf(it); if (!it.slides && (hi[0] < trays[0][0] || lo[0] > trays[1][0])) it.alpha = 0; } }
  async function make(c, id) {                         // BASE is where the viewer's scripts read from: it is set each time before they are asked
    let cfg; try { cfg = await config(c); } catch (e) { list = c.cfg = null; throw e; }
    const variant = c.variant || cfg.default_variant || "insert", raw = Object.values(cfg.versions)[0], cals = c.cals ||= raw.calibers.map(k => withFront(expandCal(k, raw.templates, variant), Object.keys(raw.fronts || {})[0])), cal = cals.find(k => k.id === id) || cals[0]; BASE = c.path;
    if (cfg.simulation) {
      const parts = partsOf(cals[0], variant), pour = cfg.simulation.pours.find(p => p.n === c.pose.pour) || cfg.simulation.pours[0], [run, ...models] = await Promise.all([read(pour.file).then(gunzip).then(parsePour), ...parts.map(p => mesh(p.file, p))]), shapes = caseShapes(cals);
      const machine = machineItems(parts, models), cases = run.cases.map(k => caseItem(shapes.get(k.id), k.length)); return fit(c, { id: "", run, machine, cases, items: [...machine, ...cases], still: machine });
    }
    const items = await productItems(cal, cal.files[variant] ? variant : "insert", c.layers); BASE = c.path; hideInWalls(items); const rounds = roundsIn(cal, c.layers, roomFor(cal)); for (const it of [...items, ...rounds]) it.pulled = it.slides && onTop(cal, c.layers, it);      // pulled: with the upper drawer, the one that opens
    const high = (k, by) => (k.layer_pitch || 0) * c.layers + (twists(k) ? Math.max(...k.parts.map(part => apartAt(k, { part, layer: 0, ex: part.explode || NOWHERE }, by).aside[2])) : 0);      // a lid that comes off goes higher over a higher can
    return fit(c, { id, cal, way: cal.open && cal.open.map(v => v * stopsOf(cal)[0] / travel(cal)), items: [...items, ...rounds], still: items, rounds, wider: (Math.max(...cals.map(k => k.size ? k.size[0] : 0)) - (cal.size ? cal.size[0] : 0)) / 2, more: by => Math.max(...cals.map(k => high(k, by))) - high(cal, by) });
  }
  // Its middle, its box when shut, how far its product's widest caliber reaches from there while it turns (shut, and opened; wider: than this one), and how high the tallest gets (more: than this one), here and in the pictures
  function fit(c, S) {
    const [lo, hi] = around(S.still.map(it => boxOf(it))), mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]], w = S.way || NOWHERE, tall = by => S.run ? hi[2] - lo[2] : Math.max(...S.items.map(it => it.m.max[2] + it.off[2] + (S.way ? 0 : apartAt(S.cal, it, by).aside[2]))) - lo[2] + S.more(by);
    const wider = S.wider || 0, reach = o => wider + Math.sqrt(S.still.reduce((far, it) => { const { m: { geo: { P }, pose: [[a, s, x], [b, r, y]] }, off } = it, k = o * (it.pulled ? .5 : -.5), dx = x + off[0] + w[0] * k - mid[0], dy = y + off[1] + w[1] * k - mid[1]; for (let i = 0; i < P.length; i += 3) { const u = s * P[i + a] + dx, v = r * P[i + b] + dy; far = Math.max(far, u * u + v * v); } return far; }, 0));
    const shut = reach(0); S.mid = mid; S.box = [sub(lo, mid), sub(hi, mid)]; S.wide = hi.map((v, a) => v - lo[a] + Math.abs(w[a]) + 2 * wider);
    S.size = { shut, open: S.way ? reach(1) : shut, high: tall(c.pose.apart || T.apart), there: tall(c.pose.far || 0) }; return S;
  }

  // ---------------------------------------------------------------- the camera: the pictures' own, and near enough for the whole turn of the tallest caliber to fill the stage
  function look(c, W, H) {                             // k: how wide the whole turn is drawn, css: that and the bed as home.css has them for the pictures, as parts of k; up: how high the bed's middle is
    const { shut, open, high, there } = c.size, bed = 1.1 * shut, rim = .06 * bed, target = [0, 0, there / 2], [theta] = c.pose.from, D = c.dist, b = backward(theta, c.phi), r = [-Math.sin(theta), Math.cos(theta), 0], u = cross(b, r);
    const ring = (R, z) => { let x = 0, hi = -1e9, lo = 1e9; for (let i = 0; i < 72; i++) { const p = sub([R * Math.cos(i * TURN / 72), R * Math.sin(i * TURN / 72), z], target), k = D / (D - dot(p, b)), y = dot(p, u) * k; x = Math.max(x, Math.abs(dot(p, r) * k)); hi = Math.max(hi, y); lo = Math.min(lo, y); } return [x, hi, lo]; };
    const on = ring(bed, 0), all = [on, ring(bed, -rim), ring(open, 0), ring(open, high)], wide = 2 * Math.max(...all.map(q => q[0])), mid = (on[1] + on[2]) / 2, over = Math.max(...all.map(q => q[1])) - mid, under = mid - Math.min(...all.map(q => q[2]));
    const s = Math.min((W - 2 * ROOM.side) / wide, (H - ROOM.top - ROOM.foot) / (over + under)), up = Math.max(ROOM.foot + under * s, Math.min(ROOM.up, H - ROOM.top - over * s)), y = H - up + mid * s, h = 2 * LENS * D * s;
    Object.assign(cam, { theta, phi: c.phi, dist: D, fit: D, target, free: [W / 2 - h / 2, y - h / 2, h, h] }); return { bed, rim, up, k: wide * s, css: { over: over / wide, under: under / wide, bed: 2 * on[0] / wide, flat: (on[1] - on[2]) / 2 / on[0], rim: (on[2] - all[1][2]) / (on[1] - on[2]) } };
  }
  function place(c) {                                  // every part where it is now. Opening, the frame goes back by half of what the drawer comes out, so it stays in the middle
    const S = c.scene, stop = S.way && stopsOf(S.cal)[0], mm = stop && wayTo(stop, c.open), o = S.way ? outAt(mm) / stop : c.open, w = S.way || NOWHERE, a = c.pose.from[0] - c.theta, [x, y] = S.mid.map((v, i) => -v - w[i] * o / 2), R = [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1], body = { R, t: [R[0] * x + R[3] * y, R[1] * x + R[4] * y, -S.mid[2]] }, fall = c.job && c.job.k === "drop" ? c.job.t / T.drop : 1;
    for (const it of S.items) if (it.base) putOut(it, S.cal, it.pulled ? mm : 0, { ...(S.way ? {} : apartAt(S.cal, it, (c.pose.apart || T.apart) * o)), on: body }); else it.body = body;
    for (const it of S.rounds || []) { const top = it.layer === c.layers - 1; it.alpha = c.job && c.job.k === "print" || S.way && (o < .004 || !it.pulled) ? 0 : S.way || twists(S.cal) ? 1 : Math.min(1, fall * (top ? 3 : 1)); if (top) it.off[2] += T.high * (1 - fall) ** 2; }      // those of the lower trays have no room to come down, and in a shut drawer nobody sees them. A can's stand under its lid
    if (S.run) pour(S, c.t);
  }
  function pour(S, t) {                                // after its end the cases are gone, and the machine goes on to where the next one starts
    const { run } = S, end = (run.frames - 1) / run.fps, past = clamp((t - end) / T.seam, 0, 1); pourAt(run, Math.min(t, end), S.machine, S.cases); if (!past) return;
    for (const { m, part: { spin, track, times = 1 } } of S.machine) if (spin) { const v = run.tracks[track], a = v[v.length - 1] * times; m.rot = turned(spin, a + ((v[0] * times - a) % 360 + 360) % 360 * soft(past)); }
    for (const it of S.cases) it.alpha = Math.max(0, 1 - 2 * past);
  }

  // ---------------------------------------------------------------- a picture of it
  let greys = null; const css = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
  function draw(c) {
    const W = c.stage.clientWidth || c.W, H = c.stage.clientHeight || c.H; if (!W || !H) return false; c.W = W; c.H = H;      // out of sight it keeps the size it had
    const dpr = Math.min(devicePixelRatio || 1, 2), px = Math.max(dpr, FINE[1]) * LOOK.scale, [w, h, cw, ch] = [W * px, H * px, W * dpr, H * dpr].map(Math.round), { bed, rim } = look(c, W, H), M = matrices(W, H), high = c.size.high, R = Math.max(c.size.open, bed);
    if (glass.width < w || glass.height < h) { glass.width = Math.max(glass.width, w); glass.height = Math.max(glass.height, h); } if (c.paper.width !== cw || c.paper.height !== ch) { c.paper.width = cw; c.paper.height = ch; }
    place(c); LOOK.grow = c.grow; LOOK.bed = bed; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    paint(c.scene.items.filter(it => (it.alpha ?? 1) > .01), M, { px, size: [w, h], maps: c.maps, room: [[-R, -R, -.05], [R, R, high + T.high]] });
    const g = c.g; g.clearRect(0, 0, cw, ch); plate(g, c, bed, rim, dpr, ([x, y, z]) => { const m = M.vp, k = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]); return [((m[0] * x + m[4] * y + m[8] * z + m[12]) * k + 1) * cw / 2, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * k) * ch / 2]; });
    g.imageSmoothingQuality = "high"; g.drawImage(glass, 0, glass.height - h, w, h, 0, 0, cw, ch); c.stale = false; c.drawn++; return true;
  }
  function plate(g, c, R, rim, dpr, at) {              // the bed, as the page draws it (#bed), but through this camera, and its marks turn along
    greys ||= [css(root, "--well"), css(root, "--raised-hi"), css(root, "--raised")];
    const ring = (r, z) => { g.beginPath(); for (let a = 0; a < 72; a++) g.lineTo(...at([r * Math.cos(a * TURN / 72), r * Math.sin(a * TURN / 72), z])); g.closePath(); }, a0 = c.pose.from[0] - c.theta;
    g.lineWidth = dpr; g.strokeStyle = getComputedStyle(c.stage).color; g.fillStyle = greys[0]; ring(R, -rim); g.fill(); g.globalAlpha = .6; g.stroke(); g.globalAlpha = 1;
    const [x0, y0] = at([R * Math.sin(c.pose.from[0]), -R * Math.cos(c.pose.from[0]), 0]), [x1, y1] = at([-R * Math.sin(c.pose.from[0]), R * Math.cos(c.pose.from[0]), 0]), lit = g.createLinearGradient(x0, y0 - (x1 - x0) / 4, x1, y1 + (x1 - x0) / 4); lit.addColorStop(0, greys[1]); lit.addColorStop(1, greys[2]); ring(R, 0); g.fillStyle = lit; g.fill(); g.stroke();
    g.beginPath(); const mark = (a, w, r0, r1) => { [[r0, -w], [r1, -w], [r1, w], [r0, w]].forEach(([r, d], i) => { const p = at([R * r * Math.cos(a + d), R * r * Math.sin(a + d), 0]); if (i) g.lineTo(...p); else g.moveTo(...p); }); g.closePath(); };
    for (let i = 0; i < 72; i++) mark(a0 + i * TURN / 72, i % 6 ? .0045 : .0055, i % 6 ? .94 : .9, .98); g.globalAlpha = .6; g.fillStyle = g.strokeStyle; g.fill(); g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- a moment later: dt seconds. busy: it isn't at rest, so ask again
  function step(c, dt) {
    const was = [c.theta, c.phi, c.open, c.grow, c.t, c.job && c.job.t].join(), S = c.scene, auto = moving && !few; c.held = moving && c.over && !c.freed; c.busy = false;
    if (c.job) {
      const J = c.job; J.t += dt; c.busy = true;
      if (J.k === "strip") { c.grow = J.from * (1 - Math.min(1, J.t / T.strip)) + .01; if (J.t >= T.strip) { stand(c, J.next); c.open = 0; c.slide = null; c.job = { k: "print", t: 0 }; c.grow = .01; } }
      else if (J.k === "print") { const f = Math.min(1, J.t / T.print); c.grow = f < 1 ? S.box[1][2] * f ** T.rise + .01 : null; if (f === 1) c.job = S.way || !S.rounds || twists(S.cal) ? null : { k: "drop", t: 0 }; }
      else if (J.t >= T.drop) c.job = null;
    }
    if (c.drag) c.busy = true;
    else if (c.held) {                                 // the short way round to its best side
      c.coast = null; c.wait = 0; const G = c.go ||= { t: 0, a: c.theta, by: near(c.best - c.theta), p: c.phi }, f = soft(Math.min(1, (G.t += dt) / T.side)); c.theta = G.a + G.by * f; c.phi = G.p + (c.pose.from[1] - G.p) * f; if (G.t < T.side) c.busy = true;
    } else if (c.coast) {
      const v = c.coast; turnBy(c, v[0] * dt, v[1] * dt); c.coast = v.map(x => x * Math.exp(-dt / HAND.coast)); c.busy = true; if (Math.hypot(...c.coast) < HAND.end) { c.coast = null; c.wait = T.wait; }
    } else if (c.wait > 0) { c.wait -= dt; c.busy = auto; }
    else if (auto) {
      c.pace += (1 - c.pace) * Math.min(1, dt / T.start); c.theta += dt * c.pace * speed(c); c.phi += (c.pose.from[1] - c.phi) * Math.min(1, dt / T.level); c.busy = true;
    }
    if (!c.held || c.drag) c.go = null; if (c.drag || c.coast || c.wait > 0 || c.held) c.pace = 0;
    if (S.run) { if (auto || c.held) { c.t += dt; if (c.t > (S.run.frames - 1) / S.run.fps + T.seam) c.t = 0; c.busy = true; } }
    else if (lively() && !(c.job && c.job.k !== "drop")) {      // its job, while its good side is to the visitor. What stands still doesn't start it
      const to = c.held || Math.cos(c.theta - c.face) > Math.cos(T.face) ? 1 : 0; if ((auto || c.held || c.drag || c.coast) && (c.slide ? c.slide.to : c.open) !== to) c.slide = { from: c.open, to, t: 0, way: T.job * Math.max(T.least, Math.min(1, Math.abs(to - c.open))) };
      if (c.slide) { const s = c.slide, f = Math.min(1, (s.t += dt) / s.way); c.open = s.from + (s.to - s.from) * soft(f); if (f === 1) c.slide = null; else c.busy = true; }
    }
    if (c.glow > 0) { c.glow -= dt; c.busy = c.stale = true; }
    if (was !== [c.theta, c.phi, c.open, c.grow, c.t, c.job && c.job.t].join()) c.stale = true;
  }
  // A drawer's front goes by slowly, its back quickly; the others turn evenly. A turn takes the same time
  const speed = c => { const k = c.scene.way ? T.back : 1, a = (k + 1) / 2, b = (k - 1) / 2; return TURN / T.turn / Math.sqrt(a * a - b * b) * (a - b * Math.cos(c.theta - c.face)); }, turnBy = (c, a, b) => { c.theta += a; c.phi = clamp(c.phi + b, T.low, T.top); };
  function stand(c, S) {                               // the bed gets another product, or its first
    c.before = c.scene; c.scene = S; tidy(); c.caliber = S.id; c.box = S.box; if (S.way) c.face = Math.atan2(S.way[1], S.way[0]);
    if (!c.size || ["shut", "open", "high"].some(k => S.size[k] > c.size[k] + 1)) { c.size = S.size; const w = S.wide.map(v => v / 2); c.dist = fitDist([[-w[0], -w[1], 0], [w[0], w[1], S.size.there]], [0, 0, 900, 700], ...c.pose.from); }      // seen from as far as in its pictures, whichever caliber was the first
  }

  // ---------------------------------------------------------------- the clock: one for all. A card out of sight isn't drawn, nor one at rest, nor anything in a hidden tab
  const wake = c => { if (c) c.stale = true; if (!raf && !document.hidden) { PACE.last = 0; raf = requestAnimationFrame(tick); } }, ready = c => c.live && c.seen;
  function tick(now) {
    raf = 0; if (document.hidden || gl.isContextLost()) return; if (!programs()) { setTimeout(wake, 30); return; }
    const full = fine; fine = false; if (!full) pace(); if (PACE.level === 2 && PACE.slow > 6 && !few) { few = true; says(); }
    if (opened) for (const c of cards) if (c.scene && !c.live && !c.failed) arrive(c);
    const on = cards.filter(ready), hand = c => c.drag || c.coast || c.held || c.job, due = on.filter(c => !c.el.inert && (c.busy || c.stale) && (hand(c) || now - c.last >= T.idle)).sort((a, b) => !!hand(b) - !!hand(a) || a.last - b.last); let idle = full ? on.length : 2;      // the others' pictures are spread over the frames. One that is leaving (inert, site.js) fades as it stands
    for (const c of due) { if (!hand(c) && !idle--) break; const dt = c.last ? Math.min(.1, (now - c.last) / 1000) : 0; c.last = now; step(c, dt); if (c.stale) draw(c); }
    if (on.some(c => c.busy || c.stale)) raf ||= requestAnimationFrame(tick); else rest();
  }
  const rest = () => { for (const c of cards) c.last = 0; }, all = () => { rest(); for (const c of cards) if (c.live) { c.stale = c.busy = true; } wake(); };      // after a rest it goes on from where it was
  function arrive(c) {                                 // it takes over from the picture, as that shows it
    Object.assign(c, { open: 0, theta: c.best, phi: c.pose.from[1], pace: 0, go: null, slide: null, job: null, grow: null }, c.pose.at(Shots.at(c.shot))); if (!draw(c)) return;
    c.live = c.busy = true; c.last = 0; c.stage.classList.add("live"); Shots.sleep(c.shot, true); button.hidden = false;
  }
  function leave(c) {                                  // the picture is back. A caliber that was about to be printed is there when the 3D is
    if (c.job && c.job.next) stand(c, c.job.next); c.job = c.grow = null; if (c.live) { c.live = false; c.stage.classList.remove("live"); Shots.sleep(c.shot, false); } button.hidden = !cards.some(c => c.live); }

  // ---------------------------------------------------------------- calibers: the last one asked for counts
  let coming = 0;
  async function tidy() {                              // a caliber's models take megabytes: those on no bed, now, next or just before, are let go of. Not while others are read: they may be about to use one
    const all = await Promise.allSettled([...meshes].map(async ([path, m]) => [path, await m])); if (coming) return;
    const kept = new Set(cards.flatMap(c => [c.scene, c.before, c.job && c.job.next]).flatMap(S => S ? S.items.map(it => it.m.geo) : [])), idle = m => !kept.has(m.geo);
    for (const { value } of all) if (value && idle(value[1])) { release(value[1]); meshes.delete(value[0]); }
    for (const [key, ms] of roundCache) if (ms.every(idle)) { ms.forEach(release); roundCache.delete(key); }
  }
  async function load(c) {
    const n = ++c.asked, id = root.dataset.caliber; let S; c.wanted = true; coming++;
    try { S = await make(c, id); } catch (e) { if (n === c.asked) { c.failed = true; leave(c); } console.warn("the picture stays:", e); return; } finally { if (!--coming) setTimeout(tidy); } if (n !== c.asked) return;
    c.failed = false; if (!c.live) { stand(c, S); wake(); return; }
    if (lively() && !few && c.seen && !document.hidden) { c.job = { k: "strip", t: 0, from: c.grow ?? around(c.scene.items.filter(casts).map(it => boxOf(it)))[1][2], next: S }; c.busy = true; wake(c); }
    else { stand(c, S); c.job = c.grow = null; c.stale = true; if (!gl.isContextLost() && programs()) draw(c); }      // nobody sees it, or wants it to move: it is there at once
  }
  const change = () => { for (const c of cards) if (c.wanted && !(c.scene && c.scene.run)) load(c); };

  // ---------------------------------------------------------------- by hand. A touch down the card scrolls the page, one across it turns the product (touch-action); a click opens the product
  function hands(c) {
    const { el, stage } = c, over = () => { const on = !!(c.mouse || c.focus); if (on === c.over) return; c.over = on; if (!on) c.freed = false; if (!c.live) return; c.glow = calm.matches ? .001 : T.glow; c.busy = true; wake(c); };
    el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { c.mouse = true; over(); } }); el.addEventListener("pointerleave", () => { c.mouse = false; over(); });
    el.addEventListener("focusin", e => { c.focus = e.target.matches(":focus-visible"); over(); }); el.addEventListener("focusout", () => { c.focus = false; over(); });
    stage.addEventListener("pointerdown", e => { c.moved = false; if (c.live && !e.button && e.isPrimary) c.drag = null, c.grip = { id: e.pointerId, x: e.clientX, y: e.clientY, t: 0, v: [0, 0] }; });
    stage.addEventListener("pointermove", e => {
      const G = c.grip; if (!G || e.pointerId !== G.id) return; if (!e.buttons) { up(); return; } const dx = e.clientX - G.x, dy = e.clientY - G.y, now = performance.now() / 1000;
      if (!c.drag) { if (Math.hypot(dx, dy) < 6 || e.pointerType !== "mouse" && Math.abs(dx) < Math.abs(dy)) return; c.drag = G; c.moved = c.freed = true; c.coast = null; c.wait = 0; stage.setPointerCapture(G.id); if (!keep.get("dragged")) { keep.set("dragged", "yes"); for (const h of document.querySelectorAll(".drag")) h.remove(); } }
      const by = [-dx * HAND.turn, dy * HAND.turn], dt = Math.max(.001, now - (G.t || now - .016)), k = Math.min(1, dt / HAND.throw); G.v = by.map((v, i) => G.v[i] * (1 - k) + v / dt * k); G.t = now; G.x = e.clientX; G.y = e.clientY; turnBy(c, ...by); wake(c);
    });
    const up = () => { const G = c.drag; c.drag = c.grip = null; if (!G) return; if (lively() && performance.now() / 1000 - G.t < HAND.throw) c.coast = G.v; else c.wait = T.wait; c.busy = true; wake(); };
    stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up); stage.addEventListener("dragstart", e => { if (c.live) e.preventDefault(); }); stage.addEventListener("click", e => { if (c.moved) e.preventDefault(); c.moved = false; });
  }
  const says = () => { const on = moving && !few; button.innerHTML = Site.icon(on ? "pause" : "play") + (on ? "Stop turning" : "Start turning"); };
  // Started, a device that was too slow gets another try. "on" is only kept where less motion is asked for: elsewhere they turn anyway, and a later wish for less has to count
  const turning = () => { moving = few || !moving; few = false; PACE.slow = 0; keep.set("spin", !moving ? "off" : calm.matches ? "on" : null); for (const c of cards) c.wait = 0; says(); all(); };
  function dress() {                                   // what the page gets for it
    button = Object.assign(document.createElement("button"), { id: "turning", className: "btn bare", hidden: true }); says(); document.querySelector(".shelves").prepend(button); button.onclick = turning;
    for (const c of cards) { c.paper = document.createElement("canvas"); c.g = c.paper.getContext("2d"); c.stage.append(c.paper); if (!keep.get("dragged")) c.stage.insertAdjacentHTML("beforeend", '<span class="drag plate" aria-hidden="true">Drag to turn</span>'); }
  }

  // ---------------------------------------------------------------- the start, once the page is there
  const script = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.async = false; s.onload = ok; s.onerror = no; document.body.append(s); });
  async function begin() {
    if ((navigator.connection || {}).saveData || !cards.length) return; let there = null; try { there = glass.getContext("webgl2", { antialias: true, failIfMajorPerformanceCaveat: true }); } catch { /* no WebGL */ } if (!there) return;
    await Promise.all([...document.getElementById("space").content.children].map(s => script(s.getAttribute("src")))); Object.assign(LOOK, { style: "realistic", edges: null, grid: false, floor: 0 }); dress();
    Object.assign(HOST, { redraw: all, rested() { if (!raf) { fine = true; all(); } }, lost(on) { for (const c of cards) if (on) leave(c); } });
    const see = new IntersectionObserver(es => { for (const e of es) { const c = cards.find(c => c.stage === e.target); c.seen = e.isIntersecting; if (c.seen) { c.last = 0; c.busy = true; wake(c); } } }), come = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { come.unobserve(e.target); load(cards.find(c => c.stage === e.target)); } }, { rootMargin: "400px" });
    const sizes = new ResizeObserver(es => { for (const e of es) if (e.contentRect.width) wake(cards.find(c => c.stage === e.target)); }); for (const c of cards) { see.observe(c.stage); come.observe(c.stage); sizes.observe(c.stage); }
    Site.opened.then(() => { opened = true; wake(); }); document.addEventListener("caliber", change); document.addEventListener("visibilitychange", all); addEventListener("pageshow", all); calm.addEventListener("change", () => { if (!keep.get("spin")) { moving = !calm.matches; says(); } all(); });
    (function sharp() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", () => { all(); sharp(); }, { once: true }); })();      // the window went to another screen
  }
  const soon = () => (window.requestIdleCallback || setTimeout)(() => begin().catch(e => console.warn("the pictures stay:", e))); if (document.readyState === "complete") soon(); else addEventListener("load", soon);
  return { cards, look, get still() { return !raf; } };      // look: for tools/pictures.js. still: nobody has asked for a frame
})();

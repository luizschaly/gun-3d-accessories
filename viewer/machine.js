"use strict";
// The sorter at work, live: MuJoCo in a worker, for the Playground of a machine (live.js, which starts it and draws it).
// It reads the product's live.json (products/cartridge-sorter/simulation/live.py says what is in it): the machine as the physics test has it, and nine
// cases of each caliber, asleep beside it. tools/live_test.js runs this same function in node.
//
// Messages in: {js, wasm, live} first, then any of {drop: caliber}, {empty: true}, {crank: 1 | 0 | -1} (it turns by itself, stands, or turns
// back), {hand: degrees} (the cup's, where the hand on the crank is; it follows), {take: case} (picked out, and dropped on the pile again),
// {run: false} (nobody looks: time stands still), {speed: 1 | .5 | .25 | 0} (slower, or paused), {friction: true | false} (what touches goes along with each picture).
// Out: {ready: true, touched: [what there is to touch], mu: their coefficient with a case}, then a picture whenever something moved: {pose: Float32Array, six numbers a case (its head, mm from the table, and its
// axis), state: Uint8Array (0 beside the machine, 1 in it, 2 in a box), cup, wheel, door (degrees), landed: [[case, box] …] since the last one,
// lost: [the calibers there was no room for], stiff: which way the hand can't turn, backs, stuck: the case that holds it up time after time, or -1, pace: how much of real time it keeps up with, time: its own, s, awake: how many things move,
// and only while friction is asked for rubs: Float32Array, six numbers for each touch: x, y, z, mm from the table; N: how hard the two press together, the mean of all steps since the picture before, for in a single one a knock is a hundred times what they press with; the case; what it touches, its place in touched, or as many further on as that has, another case's}.
function machine(say = m => postMessage(m), now = () => performance.now(), later = f => setTimeout(f, 6)) {
  const MOST = 24, SLICE = 13, PICTURE = 15, RAD = Math.PI / 180;      // cases in the machine at a time; ms of work in one go; ms between pictures
  let mj, m, d, L, N, state, inside, box, order = 0, waiting = [], landed = [], lost = [], crank = 1, hand = null, stiff = 0, feel = [0, 0], way = 1, rest = 0, backs = 0, jam = -9, again = 0, stuck = -1, on = true, last = 0, drawn = 0, owed = 0, steps = 0, still = false, pace = 1, going = false, calm = [], moved = 0, speed = 1, rubbing = false, touched = [], fixed = [], known = [], lately = [], since = 0;
  const q = i => L.case[0] + 7 * i, v = i => L.case[1] + 6 * i;
  const axis = (P, i) => { const [w, x, y, z] = P.subarray(q(i) + 3, q(i) + 7); return [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]; };

  // ---------------------------------------------------------------- a case in, a case out
  function near(a, u, la, b, w, lb) {                  // how close two cases come: their axes, from a along u and from b along w, cm
    const r = a.map((x, k) => x - b[k]), dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], c = dot(u, w), e = dot(u, r), f = dot(w, r), hold = (x, top) => Math.max(0, Math.min(top, x));
    let s = hold((c * f - e) / Math.max(1e-6, 1 - c * c), la); const t = hold(c * s + f, lb); s = hold(c * t - e, la);
    return Math.hypot(...r.map((x, k) => x + u[k] * s - w[k] * t));
  }
  function put(i) {                                    // over the pile, turned any way, where nothing else is
    const P = d.qpos, [o, a, b] = L.pour, any = () => 2 * Math.random() - 1, l = L.cases[i][1] / 10;
    for (let go = 0; go < 12; go++) {
      const x = .6 * any(), y = .6 * any(), at = o.map((c, k) => (c + x * a[k] + y * b[k] + (k === 2 ? 25 * (go >> 2) : 0)) / 10), turn = [any(), any(), any(), any()], n = Math.hypot(...turn);
      P.set([...at, ...turn.map(c => c / n)], q(i)); const u = axis(P, i); let clear = true;
      for (let j = 0; j < N && clear; j++) if (j !== i && state[j] === 1) clear = near(at, u, l, [...P.subarray(q(j), q(j) + 3)], axis(P, j), L.cases[j][1] / 10) > 1.3;
      if (clear) { moved = d.time; return true; }
    }
    return false;
  }
  function park(i) { const V = d.qvel; d.qpos.set([100 + 4 * i, -100, 0, 1, 0, 0, 0], q(i)); V.fill(0, v(i), v(i) + 6); V[v(i) + 2] = 1e-9; m.body_gravcomp[L.body + i] = 1; state[i] = 0; inside[i] = 0; box[i] = ""; lately = lately.map(list => list.filter(r => r[4] !== i && r[5] !== touched.length + i)); }
  function drop(id) {                                  // true: done, or there is none to be had
    const all = L.cases.map((c, i) => i).filter(i => L.cases[i][0] === id); let i = all.find(i => !state[i]);
    if (i === undefined) {                             // all of them are out: the one longest in a box comes back, and what lay on it falls
      i = all.filter(i => state[i] === 2).sort((a, b) => landed[a] - landed[b])[0];
      if (i === undefined) { lost.push(id); return true; }
      const from = box[i]; for (let j = 0; j < N; j++) if (j !== i && state[j] === 2 && box[j] === from) d.qvel[v(j) + 2] = -1;
      park(i);
    }
    if (state.filter(s => s === 1).length >= MOST) { lost.push(id); return true; }
    if (!put(i)) { park(i); return false; }
    d.qvel.fill(0, v(i), v(i) + 6); d.qvel[v(i) + 2] = -1; m.body_gravcomp[L.body + i] = 0; state[i] = 1; return true;
  }
  function take(i) {                                   // out of the machine, and onto the pile again as soon as there is room
    if (state[i] !== 1) return false; stuck = -1; const go = () => { if (!put(i)) return false; d.qvel.fill(0, v(i), v(i) + 6); d.qvel[v(i) + 2] = -1; m.body_gravcomp[L.body + i] = 0; state[i] = 1; inside[i] = 0; return true; };
    if (!go()) { const id = L.cases[i][0]; park(i); waiting.unshift(id); } return true;
  }
  function holds() {                                   // what it jams on: a case that touches the bar over the cup (that high over the deck nothing else stands still), or the one pressed hardest
    let bar = -1, most = -1, deep = 0; const [o, up] = L.deck, all = d.contact;
    for (let k = 0; k < d.ncon; k++) {
      const c = all.get(k), [a, b] = [m.geom_bodyid[c.geom[0]], m.geom_bodyid[c.geom[1]]].sort((x, y) => x - y), high = up.reduce((s, x, n) => s + x * (c.pos[n] * 10 - o[n]), 0);
      if (b >= L.body && state[b - L.body] === 1) { if (a === 0 && high > 12.5 && high < 20) bar = b - L.body; if (c.dist < deep) { deep = c.dist; most = b - L.body; } } c.delete();
    }
    all.delete(); return { bar, most };
  }
  // What the cases touch, for Friction. It only reads: nothing goes another way for it. MuJoCo forgets the contacts of what sleeps: such a case keeps those it fell asleep with (known), or, when friction is asked for only
  // later, what a machine that is all awake would have at this moment, worked out once in data of its own
  function names() {                                   // of the machine's parts, as the model has them (../products/cartridge-sorter/simulation/sorter_sim.py): the fixed pieces by their class, and the bodies that turn
    const all = L.xml.slice(L.xml.indexOf("<worldbody>")), at = {}; for (const [g] of all.slice(0, all.indexOf("<body")).matchAll(/<geom [^>]*>/g)) { const c = /class="(\w+)"/.exec(g)?.[1] || "table"; if (!(c in at)) { at[c] = touched.length; touched.push(c); } fixed.push(at[c]); }
    for (const j of ["cup", "wheel", "door"]) { at[m.dof_bodyid[L.joints[j][1]]] = touched.length; touched.push(j); } return at;
  }
  let turns = {};
  function touches(D) {                                // [[x, y, z, N, case, what], …]
    const all = D.contact, F = D.efc_force, out = [], T = touched.length;
    for (let k = 0; k < D.ncon; k++) {
      const c = all.get(k), at = c.efc_address; if (at >= 0) { const [g, h] = c.geom, [a, b] = [m.geom_bodyid[g] - L.body, m.geom_bodyid[h] - L.body], is = x => x >= 0 && x < N, one = is(a) ? a : b, [o, q] = is(a) ? [b, h] : [a, g];
        if (is(one)) { const p = c.pos; out.push([p[0] * 10, p[1] * 10, p[2] * 10 + L.table, F[at] * 1e-5, one, is(o) ? T + o : o + L.body === 0 ? fixed[q] : turns[o + L.body]]); } } c.delete();      // dyn; of a contact's numbers the first is what presses the two together
    }
    all.delete(); return out;
  }
  const dozes = i => d.tree_asleep[m.body_treeid[L.body + i]] >= 0;
  function mean(list) {                                // so many steps' touches as one's: what lies within 4 mm is one place (record.py does the same)
    const out = []; for (const r of list.flat().sort((a, b) => b[3] - a[3])) { const at = out.find(o => o[4] === r[4] && o[5] === r[5] && (o[0] - r[0]) ** 2 + (o[1] - r[1]) ** 2 + (o[2] - r[2]) ** 2 < 16); if (at) at[3] += r[3]; else out.push([...r]); }
    for (const r of out) r[3] /= list.length; return out;
  }
  // lately: what touched in each step of the last tenth of a second, also while nobody asks: it costs little, and asked for in the middle of a knock, one step would say ten times what that gives. since: so many steps ago the last picture had them; none: all of lately
  function rubs() {
    const by = Array.from({ length: N }, () => []); for (const r of mean(lately.length ? lately.slice(-since || 0) : [touches(d)])) by[r[4]].push(r); since = 0; for (let i = 0; i < N; i++) if (!state[i]) known[i] = []; else if (!dozes(i)) known[i] = by[i];
    return Float32Array.from(known.flat(2));
  }
  function wakeful() {                                 // the touches of those that sleep already
    known = Array.from({ length: N }, () => []); if (![...state].some((s, i) => s && dozes(i))) return;
    const SLEEP = mj.mjtEnableBit.mjENBL_SLEEP.value, was = m.opt.enableflags, e = new mj.MjData(m); m.opt.enableflags = was & ~SLEEP; e.qpos.set(d.qpos); mj.mj_forward(m, e); for (const r of touches(e)) known[r[4]].push(r); m.opt.enableflags = was; e.delete();
  }
  function boxOf(i) {                                  // the box it lies in; as the test's box_of()
    const P = d.qpos, u = axis(P, i), half = L.cases[i][1] / 2, [x, y, z] = u.map((c, k) => P[q(i) + k] * 10 + c * half), r = Math.hypot(x, y);
    if (z > L.top) return r > 330 ? "lost" : "";
    const from = L.posts[0], b = (((Math.atan2(x, y) / RAD - from) % 360) + 360) % 360 + from;
    const k = L.posts.filter(p => p <= b).length - 1; return r < L.out[k] ? L.boxes[k] : "lost";
  }

  // ---------------------------------------------------------------- time
  function step() {
    const V = d.qvel, { cup, wheel } = L.joints, t = d.time, auto = L.rpm * 360 / 60 * RAD; let w = 0;
    if (hand !== null) { const off = hand * RAD - d.qpos[cup[0]]; w = Math.max(-4 * auto, Math.min(4 * auto, off / .05)); if (stiff && Math.sign(w) === stiff) w = 0; else if (Math.abs(off) > 1e-3) stiff = 0; }
    else if (crank) { if (t > rest) way = 1; w = auto * way * crank; }
    if (w || V[cup[1]]) { V[cup[1]] = w; V[wheel[1]] = w * L.wheel; }
    mj.mj_step(m, d); steps++; since++; lately.push(touches(d)); if (lately.length > .1 / L.step + .5) lately.shift();
    const F = d.qfrc_constraint; [cup, wheel].forEach((j, k) => { feel[k] += (F[j[1]] * 1e-7 - feel[k]) * L.step / .1; });      // N m, over a tenth of a second
    if (t > jam + 2.5 * L.back) { again = 0; if (t > jam + 5 * L.back) stuck = -1; }
    if (Math.max(Math.abs(feel[0]), Math.abs(feel[1])) > L.give) { again++;      // it jams: a hand feels it, and by itself it turns back a little and goes on
      if (hand !== null) { stiff = Math.sign(w) || stiff; hand = d.qpos[cup[0]] / RAD; } else {
        if (again > 1) { const { bar, most } = holds(); if (bar >= 0) take(bar); else if (again > 3) stuck = most; }      // the one at the bar goes back onto the pile, as in the test
        way = -way; rest = t + L.back;
      }
      jam = t;
      backs++; feel = [0, 0];
    }
    if (steps % 10) return;
    for (let i = 0; i < N; i++) if (state[i] === 2) {   // in its box it would roll about for a long time, ever so slowly
      const u = V.subarray(v(i), v(i) + 6), fast = Math.max(...u.map(Math.abs)); if (fast > 1e-6 && fast < .4) for (let k = 0; k < 6; k++) u[k] *= .8;
    } else if (state[i] === 1) {                        // counted once it has been in there for half a second
      const b = boxOf(i); if (!b) { inside[i] = 0; if (w && !V[v(i) + 2]) V[v(i) + 2] = -1e-6; continue; }      // still on its way: it mustn't doze off while the machine turns
      inside[i] ||= t; if (t - inside[i] < .5) continue;
      state[i] = 2; box[i] = b; landed[i] = ++order; news.push([i, b]);
    }
    if (waiting.length && !(steps % 20) && drop(waiting[0])) waiting.shift();
  }
  let news = [];
  function picture() {
    const P = d.qpos, pose = new Float32Array(6 * N), { cup, wheel, door } = L.joints;
    for (let i = 0; i < N; i++) if (state[i]) { const u = axis(P, i); for (let k = 0; k < 3; k++) { pose[6 * i + k] = P[q(i) + k] * 10 + (k === 2 ? L.table : 0); pose[6 * i + 3 + k] = u[k]; } }
    if (pose.some((x, k) => !(Math.abs(x - calm[k]) < (k % 6 < 3 ? .1 : .01)))) { calm = pose.slice(); moved = d.time; }
    say({ pose, state: state.slice(), cup: P[cup[0]] / RAD, wheel: P[wheel[0]] / RAD, door: P[door[0]] / RAD, landed: news, lost, stiff, backs, stuck, pace, time: d.time, awake: d.ntree_awake, ...(rubbing && { rubs: rubs() }) }); news = []; lost = [];
  }
  function turn() {                                    // as much of the time that has passed as fits; on a slow device the machine runs slower
    going = false; if (!on || !speed) return;
    const t0 = now(), gone = Math.min(100, t0 - last) * speed; last = t0; owed = Math.min(60, owed + gone); let n = 0; const want = owed;
    while (owed >= L.step * 1000 && now() - t0 < SLICE) { step(); owed -= L.step * 1000; n++; }
    if (gone) pace += ((n * L.step * 1000 >= gone - 2 ? 1 : n * L.step * 1000 / gone) - pace) * .03;
    if (owed > 40) owed = 40;
    still = !crank && hand === null && !waiting.length && (d.ntree_awake === 0 || d.time > moved + 2);      // a case that stands in its box can tremble for ever, too little to see
    if (t0 - drawn >= PICTURE && (n || !want)) { drawn = t0; picture(); }
    if (still) { picture(); return; }                  // nothing moves any more: it waits to be asked
    going = true; later(turn);
  }
  const wake = () => { if (!going && on && speed && m) { going = true; last = now(); owed = 0; moved = d.time; later(turn); } };

  return async function hear(ask) {
    if (ask.live) {
      const url = ask.js instanceof ArrayBuffer ? URL.createObjectURL(new Blob([ask.js], { type: "text/javascript" })) : ask.js;
      mj = await (await import(url)).default({ wasmBinary: ask.wasm, locateFile: f => f });
      L = ask.live; N = L.cases.length; m = mj.MjModel.from_xml_string(L.xml); d = new mj.MjData(m);
      state = new Uint8Array(N); inside = new Float64Array(N); box = Array(N).fill(""); d.qpos[L.joints.wheel[0]] = -L.phase * RAD; mj.mj_forward(m, d);
      turns = names(); say({ ready: true, touched, mu: m.geom_friction[3 * m.body_geomadr[L.body]] }); picture();
    }
    if (ask.run !== undefined) on = ask.run;
    if (ask.speed !== undefined) { speed = ask.speed; if (!speed && m) picture(); }      // paused, one sees where it stopped, not where the last picture had it
    if (ask.friction !== undefined && m && rubbing !== ask.friction) { rubbing = ask.friction; since = 0; if (rubbing) wakeful(); picture(); }
    if (ask.crank !== undefined) { crank = ask.crank; hand = null; way = 1; rest = 0; stiff = 0; }
    if (ask.hand !== undefined) hand = ask.hand;
    if (ask.take !== undefined) take(ask.take);
    if (ask.drop) for (const id of [ask.drop].flat()) if (waiting.length < MOST) waiting.push(id); else lost.push(id);
    if (ask.empty) { waiting = []; for (let i = 0; i < N; i++) if (state[i]) park(i); picture(); }
    if (m && !speed && (ask.drop || ask.take !== undefined)) { while (waiting.length && drop(waiting[0])) waiting.shift(); picture(); }      // paused, what is dropped hangs there
    if (m) wake();
  };
}

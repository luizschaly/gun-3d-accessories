"use strict";
// The Playground of a machine (config.json "simulation": {"live": its live.json}): cases dropped into it and the crank turned, worked out
// live by machine.js in a worker. The crank turns by itself or by hand, dragged round; the motor's switch has forward, off and back.
// Address: #<product>/live[/<variant>[/<view>]]; "playground" works too.
const LV = { W: null, L: null, ready: null, token: 0, product: "", variant: "", machine: [], cases: [], now: null, view: "All", way: "auto", crank: 0, grab: null, dropped: 0, at: new Map(), wrong: [], own: {}, told: "", full: 0 };
const liveOK = () => !!(simOK() && cfg.simulation.live), LIVE_MOST = 24;
const liveTell = msg => { if (LV.W) LV.W.postMessage(msg); };
const motored = () => LV.variant === "motor";

// ------------------------------------------------------------------ the worker, one for the product
function liveStart() {
  if (!LV.ready) {
    LV.ready = (async () => {
      const [L, js, wasm] = await Promise.all([readJSON(cfg.simulation.live), readRoot("viewer/mujoco/mujoco.js?v=4.2.0"), readRoot("viewer/mujoco/mujoco.wasm.gz?v=4.2.0").then(gunzip)]);
      const url = URL.createObjectURL(new Blob([`onmessage = (hear => e => hear(e.data))((${machine})());`], { type: "text/javascript" })), W = new Worker(url);
      await new Promise((ok, no) => { W.onerror = e => no(new Error(e.message || "the simulation didn't start")); W.onmessage = ({ data }) => { if (data.ready) ok(); else if (LV.W === W) liveHear(data); }; LV.W = W; W.postMessage({ js, wasm, live: L }, [wasm.buffer || wasm]); });
      URL.revokeObjectURL(url); LV.L = L;
    })();
    LV.ready.catch(() => liveEnd());
  }
  return LV.ready;
}
function liveEnd() { if (LV.W) LV.W.terminate(); Object.assign(LV, { W: null, L: null, ready: null, now: null, machine: [], cases: [], view: "All", way: "auto", crank: 0, grab: null }); liveZero(); }
function liveZero() { Object.assign(LV, { dropped: 0, wrong: [], own: {}, told: "" }); LV.at.clear(); }
function liveHear(data) {                              // a picture from the worker
  const kept = LV.now; LV.now = data;
  for (const [i, box] of data.landed) {
    const id = LV.L.cases[i][0]; LV.at.set(i, box); if (box === id) LV.own[id] = (LV.own[id] || 0) + 1; else LV.wrong.push({ id, box, i });
  }
  if (data.lost.length) { LV.dropped -= data.lost.length; status(LV.now.state.filter(s => s === 1).length >= LIVE_MOST ? `${LIVE_MOST} at a time is all it takes` : "No more of that one: let some come out first", 1800); }
  if (data.stuck >= 0) { if (!kept || kept.stuck < 0) status(`Stuck on the bright case: ${TOUCH ? "tap" : "click"} it to take it out`, 6e5); } else if (kept && kept.stuck >= 0) status("");
  else if (kept && data.stiff && !kept.stiff) status("It’s stiff: turn it back a little", 1800);
  if (mode === "live") tick(liveFrame);
}

// ------------------------------------------------------------------ the scene
const cranked = p => p.track === "turn" && Math.abs(p.times ?? 1) > 1;      // the crank and what turns with it
function liveApply() {
  const d = LV.now; if (!d) return;
  for (const it of LV.machine) { const p = it.part; if (p.spin) it.m.rot = turned(p.spin, d[p.track === "door" ? "door" : "cup"] * (p.times ?? 1)); it.glow = LV.grab && cranked(p) ? .25 : 0; }
  LV.cases.forEach((it, i) => {
    it.alpha = d.state[i] ? 1 : 0; it.glow = i === d.stuck ? 1 : 0; if (!d.state[i]) return;
    const p = [...d.pose.subarray(6 * i, 6 * i + 6)]; caseAt(it, p.slice(0, 3), p.slice(3));
  });
}
function liveFrame() { if (mode !== "live") return; if (fadeParts(LV.machine, LV.view)) tick(liveFrame); liveApply(); liveCount(); draw(); }
async function liveEnter(hash) {
  const [, variant, look] = decodeURIComponent((hash || "").replace(/^#/, "")).split("/"), token = ++LV.token;
  if (variant && [...$("variant").options].some(o => o.value === variant) && $("variant").value !== variant) { $("variant").value = variant; set = versionSet(); sync(); }
  const new_ = LV.product !== PRODUCT.id || !LV.W, other = LV.variant !== $("variant").value; if (LV.product !== PRODUCT.id) liveEnd();
  LV.product = PRODUCT.id; LV.variant = $("variant").value; LV.view = Object.keys(simViews()).find(v => v.toLowerCase() === look) || (new_ ? "All" : LV.view);
  if (new_ || other) LV.way = motored() ? "on" : calmed.matches ? "hand" : "auto";
  $("lcals").replaceChildren(...set.calibers.map(c => liveButton(c)));
  livePanel(); liveHash(); status(new_ ? "Starting the machine…" : "");
  const parts = machineParts(); let meshes; try { [, meshes] = await Promise.all([liveStart(), Promise.all(parts.map(p => mesh(p.file, p)))]); }
  catch (err) { if (token === LV.token && mode === "live") loadFailed(err, () => liveEnter(hash)); return; }
  if (token !== LV.token || mode !== "live") return;
  status("");
  LV.machine = machineItems(parts, meshes); LV.cases = LV.L.cases.map(([id, length]) => ({ ...caseItem(id, length), alpha: 0 }));
  items = [...LV.cases, ...LV.machine];
  liveTell({ run: !document.hidden }); liveWay(LV.way); livePanel(); liveApply(); liveLook(LV.view, false); tick(liveFrame);
}
function liveLeave() { LV.token++; LV.grab = null; liveStop(); liveTell({ run: false }); }
document.addEventListener("visibilitychange", () => { if (mode === "live") liveTell({ run: !document.hidden }); });
const liveHash = () => { const at = ["live"], look = LV.view.toLowerCase(); if (LV.variant !== "insert" || look !== "all") at.push(LV.variant); if (look !== "all") at.push(look); setAddress(withProduct(at.join("/"))); };
function liveLook(view, keep = true) {
  LV.view = simViews()[view] ? view : "All"; const { box, look } = simViews()[LV.view];
  frameAll(keep, box, 700, look); for (const b of document.querySelectorAll("#live [data-look]")) press(b, b.dataset.look === LV.view);
  liveHash(); glide(); tick(liveFrame);
}

// ------------------------------------------------------------------ what one does: drop, turn, empty
function liveDrop(ids) { if (!LV.now) return; ids = [ids].flat(); LV.dropped += ids.length; liveTell({ drop: ids }); liveCount(); }
let pouring = 0; const liveStop = () => { clearInterval(pouring); pouring = 0; };
function liveButton(c) {                               // a tap drops one, a hold a stream of them
  const b = calButton(c, `Drop a ${c.name} case in`, () => { if (b.poured) b.poured = false; else liveDrop(c.id); }, true); b.style.setProperty("--own", c.color); b.insertAdjacentHTML("beforeend", '<b class="num"></b>');
  b.onpointerdown = e => { if (e.button) return; b.poured = false; liveStop(); pouring = setTimeout(() => { pouring = setInterval(() => { b.poured = true; liveDrop(c.id); }, 190); }, 330); };
  b.onpointerup = b.onpointerleave = b.onpointercancel = liveStop; b.oncontextmenu = e => e.preventDefault(); return b;
}
const DRIVE = { crank: [["auto", "Turns by itself"], ["hand", "By hand"]], motor: [["on", "Forward"], ["off", "Off"], ["back", "Back"]] };
function liveWay(way) {
  LV.way = way; for (const b of $("lway").children) press(b, b.value === way);
  if (way === "hand") { LV.crank = LV.now ? LV.now.cup : 0; liveTell({ crank: 0 }); if (LV.now) status(TOUCH ? "Drag the crank round" : "Drag the crank round, or hold the → key", 2600); } else liveTell({ crank: { auto: 1, on: 1, off: 0, back: -1 }[way] });
  canvas.style.cursor = ""; glide();
}
$("lway").onclick = e => { const b = e.target.closest("button"); if (b) liveWay(b.value); };
$("lmix").onclick = () => { const ids = LV.L ? LV.L.cases.map(c => c[0]) : []; if (ids.length) liveDrop([...new Set(ids)].flatMap(id => [id, id]).sort(() => Math.random() - .5)); };
$("lempty").onclick = () => { liveZero(); liveTell({ empty: true }); livePanel(); };

// A click on a case still in the machine: a hand takes it out and drops it on the pile again. When one is stuck, any click near it will do
function liveClick(e) {
  if (!LV.now) return false; const free = i => LV.now.state[i] === 1; let i = LV.now.stuck >= 0 ? caseUnder(e, LV.cases.map((it, k) => k === LV.now.stuck ? it : { alpha: 0 })) : -1;
  if (i < 0) i = caseUnder(e, LV.cases.map((it, k) => free(k) ? it : { alpha: 0 })); if (i < 0) return false;
  liveTell({ take: i }); return true;
}

// The crank under the pointer: where it is on its circle, from the circle's picture on the screen
function crankAt(e) {
  const { at, u, v, r } = LV.L.crank, c = canvas.getBoundingClientRect(), p = [e.clientX - c.left, e.clientY - c.top], o = toScreen(at), a = toScreen(add(at, u.map(k => k * r))), b = toScreen(add(at, v.map(k => k * r))); if (!o || !a || !b) return null;
  const [ax, ay, bx, by, x, y] = [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], p[0] - o[0], p[1] - o[1]], det = ax * by - ay * bx, big = Math.max(Math.hypot(ax, ay), Math.hypot(bx, by));
  const s = Math.abs(det) > .12 * big * big ? [(x * by - y * bx) / det, (ax * y - ay * x) / det] : [(x * ax + y * ay) / (ax * ax + ay * ay || 1), .6];      // seen from its edge: along it only
  return { angle: Math.atan2(s[1], s[0]), near: Math.hypot(...s) * big < big + (e.pointerType === "mouse" ? 26 : 40) };
}
function liveGrab(e) {                                 // a hand on the crank
  if (LV.way !== "hand" || !LV.now) return false;
  const at = crankAt(e); if (!at || !at.near) return false;
  LV.grab = { id: e.pointerId, angle: at.angle }; LV.crank = LV.now.cup; canvas.style.cursor = "grabbing"; tick(liveFrame); return true;
}
function liveDrag(e) {
  const at = crankAt(e), g = LV.grab; if (!at) return; let by = (at.angle - g.angle) * 180 / Math.PI; by -= 360 * Math.round(by / 360); g.angle = at.angle; liveTurn(by);
}
function liveTurn(by) {                                // the crank, degrees; the hand can't get far ahead of what the machine does
  const most = 40; LV.crank = Math.max(LV.now.cup - most, Math.min(LV.now.cup + most, LV.crank + by / LV.L.crank.times)); liveTell({ hand: LV.crank });
}
const liveLet = () => { LV.grab = null; canvas.style.cursor = ""; tick(liveFrame); };
const liveHover = e => { if (LV.way === "hand" && LV.now) { const at = crankAt(e); canvas.style.cursor = at && at.near ? "grab" : ""; } };
let turning = 0;
addEventListener("keydown", e => {
  if (mode !== "live" || LV.way !== "hand" || !LV.now || !/^Arrow(Left|Right)$/.test(e.key) || e.target.closest("input, select")) return;
  e.preventDefault(); const way = e.key === "ArrowRight" ? 1 : -1; if (turning) return; let last = performance.now();
  const go = () => { const t = performance.now(); liveTurn(way * Math.sign(LV.L.crank.times) * (t - last) * .15); last = t; }; go(); turning = setInterval(go, 30);
});
for (const t of ["keyup", "blur"]) addEventListener(t, () => { clearInterval(turning); turning = 0; });

// ------------------------------------------------------------------ the counts and the panel
const WHERE = { again: "in the box to drop in once more", catch: "missed its pocket: in the box behind", lost: "fell beside the boxes" };
function liveCount() {
  const inside = LV.now ? LV.now.state.filter(s => s === 1).length : 0, right = Object.values(LV.own).reduce((a, b) => a + b, 0), told = [LV.dropped, inside, right, LV.wrong.length, LV.now && LV.now.pace < .8].join();
  if (told === LV.told) return; LV.told = told;
  $("lcount").textContent = `${inside} of ${LIVE_MOST} in it`;
  [...$("lcals").children].forEach((b, k) => { b.lastElementChild.textContent = LV.own[set.calibers[k].id] || 0; });
  if ($("lfigs")) {
    const again = LV.wrong.filter(w => w.box === "again").length;
    $("lfigs").innerHTML = facts([["Dropped in", String(LV.dropped)], ["In their own box", String(right)], ["To drop in once more", String(again)], ["In a wrong place", String(LV.wrong.length - again)], ["Still in it", String(Math.max(0, LV.dropped - right - LV.wrong.length))]], false);
    $("lwrong").innerHTML = LV.wrong.length ? LV.wrong.slice(-8).reverse().map(w => `<button class="miss" data-case="${w.i}"><b>${esc(simCal(w.id).name)}</b><small>${esc(WHERE[w.box] || `in the box of the ${simCal(w.box).name} cases`)}</small></button>`).join("") : `<p class="note">${LV.dropped ? "Nothing so far." : "Nothing yet: it is empty."}</p>`;
    $("lslow").hidden = !(LV.now && LV.now.pace < .8);
  }
  grab(motored() ? "Motor" : "Crank", $("lcount").textContent);
}
function livePanel() {
  $("lname").textContent = motored() ? "Motor" : "Crank"; const ways = DRIVE[motored() ? "motor" : "crank"];
  if ($("lway").dataset.of !== LV.variant) { $("lway").dataset.of = LV.variant; $("lway").innerHTML = ways.map(([v, t]) => `<button value="${v}">${t}</button>`).join(""); } for (const b of $("lway").children) press(b, b.value === LV.way);
  const all = cfg.simulation.test;
  fill($("live"), `<p class="soft">${TOUCH ? "Tap" : "Click"} a case below to drop one in, hold it for a stream. One in the machine that you ${TOUCH ? "tap" : "click"} goes back onto the pile.</p><div id="lfigs"></div>
    <div class="seg" role="group" aria-label="Look at">${Object.keys(simViews()).map(v => `<button data-look="${v}" aria-pressed="${v === LV.view}">${v}</button>`).join("")}</div>
    <div><h3>What went wrong</h3><div id="lwrong"></div></div>
    <p class="note" id="lslow" hidden>This device can’t keep up, so the machine runs slower than it would.</p>
    <p class="note">Worked out live on your device, with a longer time step than the recorded test. Its score stays the one to trust: ${all.right} of ${all.cases} right.</p>`);
  LV.told = ""; liveCount();
}
$("live").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.look) liveLook(b.dataset.look, false);
  else if (b.dataset.case) { const it = LV.cases[b.dataset.case]; if (it && it.mid && it.alpha) { moveTo({ target: simNear(it.mid), dist: 130 / LENS }, false, 700); if (sheetOn()) sheetTo(0); tick(liveFrame); } }
};

"use strict";
// The website's pictures of the products (assets/site/), and the link preview (assets/preview.jpg), taken from the viewer itself.
//
//     python3 -m http.server 8000 &  node tools/pictures.js [http://localhost:8000/] [name …]      (needs Playwright and its Chromium)
//
// Run it when the look of the models changes. It isn't part of build_all.py: pictures differ a little from one graphics card to the next.
// - slider, inserts, sorter: what each product does, in 16 pictures, a caliber at a time (turn/<product>-<caliber>.webp, turn/sorter.webp); site/shots.js turns
//   through them. A product's calibers are seen from one place and cut to the same edges, so a frame stands in the same place in all of them, and a taller stack of trays is a taller picture.
//   And the product's tile in the navbar's menu (<product>.webp). It then prints where such a picture has to stand in the product's card: a rule for site/home.css.
// - empty: a frame with nothing in its open drawer, for the 404 page.
// - preview: a wall of frames with its words, for chat apps and social sites.
// - wall: four frames with a drawer open, for the slider's design notes.
// - plate: the calibration plate with its pieces' names, for its page (the plate has to be built: calibration/build.py).
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const [site = "http://localhost:8000/", ...only] = process.argv.slice(2), root = path.join(__dirname, ".."), CALIBERS = JSON.parse(fs.readFileSync(path.join(root, "calibers.json"))).calibers.map(c => c.id);
const WALL = "#cartridge-slider/playground/0,0=308-win~foam+22-lr~foam&9mm-luger~foam+357-mag~foam;1,0=9mm-luger~foam&38-tpc~foam+357-mag~foam+9mm-luger~foam&22-lr~foam;2,0=357-mag~foam+38-tpc~foam&22-lr~foam+308-win~foam;3,0=45-acp~foam&38-tpc~foam+308-win~foam+38-spl~foam/r,v:foam", VIEW = [-1.12, .2];      // the link preview's wall, and the side it is seen from
// A product's address for a caliber, the side it is seen from, and the navbar's tile: seen from, and how it stands there (what T.slider() and its like are given)
const TURNS = {
  slider: { at: c => `#cartridge-slider/${c}/foam/1/r999,shut`, from: [-.92, .22], tile: [[-.92, .22], .8] },
  inserts: { at: c => `#cartridge-inserts/${c}/foam/2/r999`, from: [-.65, .32], tile: [[-1, .34], .12, .72] },
  sorter: { at: () => "#cartridge-sorter/simulate/2/3", from: [-2.2, .34], tile: [[-2.2, .34], .45, 19.5] },
};
const N = 16, COLS = 4, HIGH = 280, FINE = .6;           // how many pictures, in rows of, how high at most, and WebP's quality: with these, all of turn/ stays under 1.2 MB
const inPage = {                                         // what runs in the viewer's page, as T
  async till(there, what) { for (const t0 = performance.now(); !there(); await new Promise(r => setTimeout(r, 30))) if (performance.now() - t0 > 60000) throw new Error("the viewer never showed " + what); },
  async open(hash) {                                     // an address of the viewer, until all of it is drawn
    await T.till(() => cfg, "a product"); const { prod, rest } = splitHash(hash);
    if (prod !== PRODUCT) useProduct(prod, rest); else { editOff(true); editRead(rest); setMode(...pageOf(rest)); }
    await T.till(() => cfg && mode === pageOf(rest)[0] && items.length && !blank && $("status").hidden, hash); await new Promise(r => setTimeout(r, 300));
    if (mode === "playground") { PL.tileItems = []; playScene(); } else if (mode === "simulate") { simPlay(false); stopClock(); }      // no places for more frames; and the pour stands still
  },
  look([theta, phi], box, near = 1) { cam.box = box; cam.space = T.room; const fit = fitDist(box, T.room, theta, phi); moveTo({ theta, phi, fit, dist: fit * near, target: box[0].map((v, a) => (v + box[1][a]) / 2), free: T.room }, true); },      // near: 1 just fits the room, less is closer
  drawers(id) { for (const b of PL.boxes) for (const { c, n } of b.drawers) playSlide(b, n, c.id === id ? playTravel() : 0); for (const it of PL.items) if (it.name === "Rounds") it.alpha = it.d.open > 1 ? 1 : 0; },      // of a wall: this caliber's are out. Rounds in a shut one can't be seen, so they aren't drawn
  // Nothing of the page takes room from the model; and the look: realistic, without lines, and with no floor unless asked for
  clean(floor) { freeArea = () => T.room; Object.assign(LOOK, { style: "realistic", edges: false, grid: true }); if (!floor) { const f = gl.drawArrays.bind(gl); gl.drawArrays = (kind, ...a) => { if (kind !== gl.TRIANGLE_STRIP) f(kind, ...a); }; } },
  shot() { move = null; Object.assign(LOOK, { scale: 1, taps: 16 }); draw(true); const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height; c.getContext("2d").drawImage(canvas, 0, 0); return c; },
  edges(c) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let [x0, y0, x1, y1] = [c.width, c.height, 0, 0]; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[4 * (y * c.width + x) + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } return [x0, y0, x1, y1]; },
  // What each product does, f from 0 to 1; and the room that takes, for the camera
  soft: f => f < .5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2,
  slider(f) { DRAWERS.out = [wayTo(stopsOf(cal)[0], T.soft(f)), 0, 0]; arrange(); },
  inserts(f, far = .4) { APART.by = far * T.soft(f); arrange(); },
  sorter(f, t = 2 + 1.5 * f) { cam.theta = -2.5 + .6 * f; SIM.t = t; simApply(); },      // early in the pour, with the cases still in the cup; from one picture to the next the crank turns 45°, or it would seem to jump
  reach(name, far) { if (name === "sorter") return simViews().All.box; T[name](1, far); return bounds(items); },
  // A sheet of pictures for each address, all of them from one place and cut to what any of them reaches; a little air around it, or a page that draws them smaller mixes one's edge into the next
  async turns(name, list, from, high, n, cols, fine) {
    const boxes = [], all = []; for (const h of list) { await T.open(h); boxes.push(T.reach(name)); }
    for (const h of list) { await T.open(h); T.look(from, around(boxes)); for (let k = 0; k < n; k++) { T[name](k / (n - 1)); all.push(T.shot()); } }
    const box = all.map(T.edges).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]).map((v, i) => v + (i < 2 ? -2 : 2)), [w0, h0] = [box[2] - box[0], box[3] - box[1]], h = Math.min(h0, high), w = Math.round(w0 * h / h0);
    return { w, h, seen: { box, dist: cam.dist, target: cam.target, room: T.room }, sheets: list.map((_, i) => { const s = document.createElement("canvas"); s.width = w * cols; s.height = h * n / cols; const g = s.getContext("2d"); g.imageSmoothingQuality = "high";
      all.slice(i * n, i * n + n).forEach((c, k) => g.drawImage(c, box[0], box[1], w0, h0, k % cols * w, Math.floor(k / cols) * h, w, h));
      const d = g.getImageData(0, 0, s.width, s.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.round(Math.round(d.data[i] / 25.5) * 25.5); g.putImageData(d, 0, 0);      // see-through in tenths: half the file
      return s.toDataURL("image/webp", fine); }) };
  },
  // The navbar's tile: standing at its lower edge, from as far away as it takes to see the product all apart
  async tile(name, hash, from, f, ...more) { await T.open(hash); T.look(from, T.reach(name, 1)); T[name](f, ...more); const pad = 10, c = T.shot(), [x0, y0, x1, y1] = T.edges(c), s = document.createElement("canvas"); s.width = 428; s.height = 236; const k = Math.min((428 - 2 * pad) / (x1 - x0), (236 - pad) / (y1 - y0)), w = (x1 - x0) * k, h = (y1 - y0) * k, g = s.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, x0, y0, x1 - x0, y1 - y0, (428 - w) / 2, 236 - h - pad / 2, w, h); return s.toDataURL("image/webp", .84); },
};
(async () => {
  const browser = await chromium.launch(), shapes = {}, places = {}; let turn = 0;
  const save = (name, url) => { const b = Buffer.from(url.split(",")[1], "base64"), file = path.join(root, "assets/site", name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, b); console.log(name, Math.round(b.length / 1024) + " KB"); return b.length; };
  async function stage(w, h, dpr = 1, floor = false) {   // the viewer without its panels, on black, and T in it; nothing it is told is kept
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(); page.on("pageerror", e => { console.error(e); process.exitCode = 1; });
    await page.addInitScript(() => { Storage.prototype.setItem = () => {}; }); await page.goto(new URL("viewer.html", site).href);
    await page.addStyleTag({ content: "#app > :not(canvas), #app::before { display: none !important; } #app { background: #000 !important; }" });
    await page.evaluate(src => { window.T = {}; for (const [k, f] of Object.entries(src)) T[k] = (0, eval)(`(${f.replace(/^(async )?(?=\w+\()\w+/, "$1function")})`); }, Object.fromEntries(Object.entries(inPage).map(([k, f]) => [k, f.toString()])));
    await page.evaluate(([w, h, floor]) => { T.room = [0, 0, w, h]; T.clean(floor); }, [w, h, floor]); return page;
  }
  // The live 3D of the cards (site/spin.js) takes over from these pictures, so they stand as it has the product: its rule in site/home.css, whole. It holds for every width of a card, and for a product of any shape
  async function cards() {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" })).newPage(); await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, how) { return get.call(this, kind, how && { ...how, failIfMajorPerformanceCaveat: false }); }; });      // drawn in software too
    await page.goto(site); await page.waitForFunction(() => typeof Spin === "object" && Spin.cards.every(c => c.live), null, { timeout: 60000 });
    console.log("Their place in the cards. In site/home.css put:", ...await page.evaluate(places => Spin.cards.filter(c => places[c.name]).map(c => {
      const { box: [x0, y0, x1, y1], dist, target, room } = places[c.name], S = c.scene, W = c.stage.clientWidth, H = c.stage.clientHeight, { k, up, css } = Spin.look(c, W, H), m = matrices(W, H).vp, s = dist / room[3] * cam.free[3] / cam.dist, high = (y1 - y0) * s;      // s: a pixel of the picture on the card
      const [x, y, z] = target.map((v, i) => v - S.mid[i] - (S.way ? S.way[i] * outAt(wayTo(stopsOf(S.cal)[0], c.open)) / stopsOf(S.cal)[0] / 2 : 0)), w = m[3] * x + m[7] * y + m[11] * z + m[15], sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * W / 2, sy = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * H / 2;      // where the picture's middle is there
      const all = { ...css, high: high / k, foot: (sy + (y1 - room[3] / 2) * s - H + up) / high, aside: (sx + ((x0 + x1) / 2 - room[2] / 2) * s - W / 2) / k }; return `\n#${c.id} .stage { ${Object.entries(all).map(([n, v]) => `--${n}: ${v.toFixed(3).replace("0.", ".")}; `).join("")}}`;
    }), places)); await page.close();
  }
  const jobs = {
    async preview() { const page = await stage(1200, 630, 1, true); await page.evaluate(async ([wall, view]) => { await T.open(wall); T.room = [560, 0, 620, 584]; T.look(view, bounds(PL.items), .93); T.drawers("45-acp"); T.shot(); }, [WALL, VIEW]);
      await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", '<div style="position:fixed;z-index:99;inset:0;background:linear-gradient(90deg,#000 30%,#0000 46%)"><h1 style="position:absolute;left:60px;top:176px;width:470px;margin:0;font:640 62px/1 Archivo;font-stretch:125%;letter-spacing:-.045em;color:#F3F6F4">Cartridge storage you print yourself</h1><p style="position:absolute;left:62px;top:396px;margin:0;font:460 24px/1.3 Archivo;color:#A2AAA6">Drawers and trays for seven calibers</p></div>'));
      await page.waitForTimeout(700); await page.screenshot({ path: path.join(root, "assets/preview.jpg"), quality: 88 }); console.log("preview.jpg"); await page.close(); },
    async empty() { const page = await stage(560, 280, 2); save("empty.webp", await page.evaluate(async () => { await T.open("#cartridge-slider/9mm-luger/insert/1/r0,shut"); DRAWERS.out = [stopsOf(cal)[0], 0, 0]; arrange(); T.look([-.92, .24], bounds(items), .8); const c = T.shot(), [x0, y0, x1, y1] = T.edges(c), s = document.createElement("canvas"); s.width = c.width; s.height = c.height; s.getContext("2d").drawImage(c, (c.width - x0 - x1) / 2, (c.height - y0 - y1) / 2); return s.toDataURL("image/webp", .84); })); await page.close(); },
    async wall() { const page = await stage(1200, 700, 1, true); await page.evaluate(async wall => { await T.open(wall); T.look([-.95, .27], bounds(PL.items), .77); T.shot(); }, "#cartridge-slider/playground/0,0=308-win+45-acp&9mm-luger*;1,0=22-lr&38-tpc~foam+357-mag~foam/r"); await page.waitForTimeout(500);
      const url = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height; const g = c.getContext("2d"); g.fillStyle = "#050606"; g.fillRect(0, 0, c.width, c.height); g.drawImage(T.shot(), 0, 0); return c.toDataURL("image/webp", .84); }); save("wall.webp", url); await page.close(); },
    // The plate is one mesh: its triangles are sorted by the piece they stand in (calibration/checks.json), so that what is printed in PETG has a colour of its own
    async plate() { const page = await stage(1000, 760, 1, true), { pieces } = JSON.parse(fs.readFileSync(path.join(root, "calibration/checks.json")));
      const NAMES = { "tray plate": ["Tray plate", 1], "support plug": ["Support plug", 1], "joint front": ["Split joint", 2], "slide tray": ["Drawer slide", 2], "peg 1": ["Pegs", 3], puller: ["Puller", 1], "slot a": ["Peg slot", 1], "slot b": ["Peg slot", 1] };      // a name, and how many pieces in a row it is for
      await page.evaluate(async ([pieces, names]) => {
        await T.open("#cartridge-slider/9mm-luger/foam/1/shut"); BASE = ""; const { geo: { P, I } } = await mesh("calibration/calibration-plate.stl"), all = Object.entries(pieces), loose = new Map(all.map(([n]) => [n, []]));
        for (let i = 0; i < I.length; i += 3) { const [x, y] = [0, 1].map(a => (P[3 * I[i] + a] + P[3 * I[i + 1] + a] + P[3 * I[i + 2] + a]) / 3); loose.get(all.find(([, { at_mm: [u, v], size_mm: [w, d] }]) => x > u - .5 && x < u + w + .5 && y > v - .5 && y < v + d + .5)[0]).push(...[0, 1, 2].flatMap(k => [0, 1, 2].map(a => P[3 * I[i + k] + a]))); }
        items = await Promise.all(all.map(async ([name, { material }]) => { const m = finish(new Float32Array(loose.get(name))); await refine(m); return { m, off: [0, 0, 0], col: hex(material === "PETG" ? "#D08A2E" : "#8C9299"), name }; }));
        T.look([-1.75, 1.15], bounds(items), 1); T.shot(); const v = matrices(innerWidth, innerHeight).vp, on = ([x, y, z]) => { const w = v[3] * x + v[7] * y + v[11] * z + v[15]; return [((v[0] * x + v[4] * y + v[8] * z + v[12]) / w + 1) * innerWidth / 2, (1 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w) * innerHeight / 2]; };
        for (const [first, [name, n]] of Object.entries(names)) { const at = all.findIndex(([k]) => k === first), row = all.slice(at, at + n).map(([, p]) => p), x = (row[0].at_mm[0] + row[n - 1].at_mm[0] + row[n - 1].size_mm[0]) / 2, y = row[0].at_mm[1] + row[0].size_mm[1] / 2, [u, w] = on([x, y, Math.max(...row.map(p => p.size_mm[2]))]);
          document.body.insertAdjacentHTML("beforeend", `<b style="position:fixed;z-index:99;left:${u}px;top:${w - 8}px;translate:-50% -100%;padding:3px 9px;border-radius:8px;background:#000B;color:#F3F6F4;font:560 19px/1.25 Archivo;white-space:nowrap">${name}</b>`); }
      }, [pieces, NAMES]); await page.waitForTimeout(500); await page.screenshot({ path: path.join(root, "calibration/calibration.jpg"), quality: 86 }); console.log("calibration.jpg"); await page.close(); },
  };
  for (const [name, { at, from, tile }] of Object.entries(TURNS)) jobs[name] = async () => {
    const page = await stage(900, 700), files = name === "sorter" ? [name] : CALIBERS.map(c => `${name}-${c}`), list = name === "sorter" ? [at()] : CALIBERS.map(at);
    const { w, h, seen, sheets } = await page.evaluate(a => T.turns(...a), [name, list, from, HIGH, N, COLS, FINE]); shapes[name] = [w, h]; places[name] = seen; sheets.forEach((url, i) => { turn += save(`turn/${files[i]}.webp`, url); });
    save(`${name}.webp`, await page.evaluate(a => T.tile(...a), [name, at("9mm-luger"), ...tile])); await page.close();
  };
  await Promise.all((only.length ? [...new Set(only)] : Object.keys(jobs)).map(n => jobs[n]()));
  if (turn) console.log("turn/:", Math.round(turn / 1024) + " KB. Shapes for FRAMES in site/shots.js:", JSON.stringify(shapes));
  if (turn) await cards();
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });

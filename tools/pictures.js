"use strict";
// The pictures of the home page and the navbar (assets/site/*.webp), and the link preview (assets/preview.jpg), taken from the viewer itself.
//
//     python3 -m http.server 8000 &  node tools/pictures.js [http://localhost:8000/] [name …]      (needs Playwright and its Chromium)
//
// Run it when the look of the models changes. It isn't part of build_all.py: pictures differ a little from one graphics card to the next.
// - wall-lines*, wall*: the wall behind the headline, as lines (shown until the live one prints itself into them) and finished (where there is no 3D).
//   Seen exactly as site/home.js looks at it: WALL, WALL_SMALL and VIEW are read from there.
// - *-frames: what each product does, 24 pictures in rows of 6, all cut to the same edges; shots.js turns through them.
// - empty: a box with nothing in its drawer, for the 404 page.
// - slider, inserts, sorter: the tiles of the navbar's menu.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const [site = "http://localhost:8000/", ...only] = process.argv.slice(2), root = path.join(__dirname, ".."), home = fs.readFileSync(path.join(root, "site/home.js"), "utf8");
const PRODUCTS = ["slider", "inserts", "sorter"], word = n => new RegExp(`${n} = "([^"]+)"`).exec(home)[1], VIEW = JSON.parse(/VIEW = (\[[^\]]+\])/.exec(home)[1]);
const inPage = {                                         // what runs in the viewer's page, as T
  async open(hash) { await new Promise(ok => { window.stageTold = w => { if (w === "ready") ok(); }; Stage.go(hash); }); await new Promise(r => setTimeout(r, 300)); },
  async drawers(id) { Stage.drawers(id); while (PL.boxes.some(b => Math.abs(b.b.open - (b.c.id === id ? playTravel() : 0)) > .01)) await new Promise(r => setTimeout(r, 50)); },      // out, however long that takes here
  clean() { Object.assign(LOOK, { scale: 1, taps: 16 }); if (!gl.plain) { gl.plain = true; const f = gl.drawArrays.bind(gl); gl.drawArrays = (kind, ...a) => { if (!gl.bare || kind !== gl.TRIANGLE_STRIP) f(kind, ...a); }; } },      // bare: no floor
  shot() { move = null; Object.assign(LOOK, { scale: 1, taps: 16 }); draw(true); const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height; c.getContext("2d").drawImage(canvas, 0, 0); return c; },
  edges(c) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let [x0, y0, x1, y1] = [c.width, c.height, 0, 0]; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[4 * (y * c.width + x) + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } return [x0, y0, x1, y1]; },
  // The wall as lines: where a picture with its edges drawn is darker than one without
  lines() { LOOK.edges = false; const a = T.shot(); LOOK.edges = true; const b = T.shot(), [p, q] = [a, b].map(c => c.getContext("2d").getImageData(0, 0, c.width, c.height)); LOOK.edges = false;
    for (let i = 0; i < p.data.length; i += 4) { const l = d => d[i] + d[i + 1] + d[i + 2], u = l(p.data), v = l(q.data), k = u > 24 ? Math.max(0, (u - v) / u) : 0; q.data[i] = 176; q.data[i + 1] = 190; q.data[i + 2] = 185; q.data[i + 3] = Math.min(255, 36 * Math.round(Math.max(0, k - .05) * 330 / 36)); }      // few steps: a small file
    b.getContext("2d").putImageData(q, 0, 0); return b.toDataURL("image/webp", .7); },
  // Frames, each drawn by pose(0 … 1): cut to what any of them reaches, and laid out in rows
  frames(pose, n, cols, high) { const all = Array.from({ length: n }, (_, k) => { pose(k / (n - 1)); return T.shot(); }), box = all.map(T.edges).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
    const [w0, h0] = [box[2] - box[0], box[3] - box[1]], h = Math.min(h0, high), w = Math.round(w0 * h / h0), s = document.createElement("canvas"); s.width = w * cols; s.height = h * n / cols; const g = s.getContext("2d"); g.imageSmoothingQuality = "high";
    all.forEach((c, k) => g.drawImage(c, box[0], box[1], w0, h0, k % cols * w, Math.floor(k / cols) * h, w, h));
    const d = g.getImageData(0, 0, s.width, s.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.round(Math.round(d.data[i] / 25.5) * 25.5); g.putImageData(d, 0, 0);      // see-through in tenths: half the file
    return [s.toDataURL("image/webp", .66), w, h]; },
  tile(pad = 0) { const c = T.shot(), [x0, y0, x1, y1] = T.edges(c), s = document.createElement("canvas"); s.width = 428; s.height = 236; const k = Math.min((428 - 2 * pad) / (x1 - x0), (236 - pad) / (y1 - y0)), w = (x1 - x0) * k, h = (y1 - y0) * k, g = s.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, x0, y0, x1 - x0, y1 - y0, (428 - w) / 2, 236 - h - pad / 2, w, h); return s.toDataURL("image/webp", .84); },
};
(async () => {
  const browser = await chromium.launch(), sizes = {};
  const save = (name, url) => { const b = Buffer.from(url.split(",")[1], "base64"); fs.writeFileSync(path.join(root, "assets", name), b); console.log(name, Math.round(b.length / 1024) + " KB"); };
  async function stage(w, h, dpr = 1) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(); page.on("pageerror", e => { console.error(e); process.exitCode = 1; });
    await page.goto(new URL("viewer.html?embed", site).href); await page.waitForFunction("window.Stage"); await page.evaluate(src => { window.T = {}; for (const [k, f] of Object.entries(src)) T[k] = (0, eval)(`(${f.replace(/^(async )?\w+/, "$1function")})`); }, Object.fromEntries(Object.entries(inPage).map(([k, f]) => [k, f.toString()])));
    await page.evaluate(([w, h]) => { T.clean(); Stage.room(0, 0, w, h); }, [w, h]); return page;
  }
  const jobs = {
    async wall() {
      for (const [name, wall, w, h] of [["wall", "WALL", 1100, 990], ["wall-small", "WALL_SMALL", 760, 760]]) {
        const page = await stage(w / 2, h / 2, 2); await page.evaluate(h => T.open(h), word(wall)); await page.evaluate(([v, small]) => Stage.look(...v, 0, small), [VIEW, w < 1000]);
        save(`site/${name.replace("wall", "wall-lines")}.webp`, await page.evaluate(() => { gl.bare = true; return T.lines(); }));
        save(`site/${name}.webp`, await page.evaluate(async () => { await T.drawers("45-acp"); return T.shot().toDataURL("image/webp", .8); })); await page.close();
      }
    },
    async preview() { const page = await stage(1200, 630, 1); await page.evaluate(h => T.open(h), word("WALL")); await page.evaluate(async v => { document.documentElement.style.background = "#000"; Stage.room(560, 0, 620, 584); Stage.look(v[0], v[1], .93, 0); await T.drawers("45-acp"); T.shot(); }, VIEW);
      await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", '<div style="position:fixed;z-index:99;inset:0;background:linear-gradient(90deg,#000 30%,#0000 46%)"><h1 style="position:absolute;left:60px;top:176px;width:470px;margin:0;font:640 62px/1 Archivo;font-stretch:125%;letter-spacing:-.045em;color:#F3F6F4">Cartridge storage you print yourself</h1><p style="position:absolute;left:62px;top:396px;margin:0;font:460 24px/1.3 Archivo;color:#A2AAA6">Drawer boxes and trays for seven calibers</p></div>'));
      await page.waitForTimeout(700); await page.screenshot({ path: path.join(root, "assets/preview.jpg"), quality: 88 }); console.log("preview.jpg"); await page.close(); },
    async empty() { const page = await stage(560, 280, 2); await page.evaluate(() => { gl.bare = true; return T.open("#cartridge-slider/9mm-luger/insert/1/r0,shut"); });
      save("site/empty.webp", await page.evaluate(() => { const full = travel(cal); DRAWERS.out = [full * .86, 0, 0]; arrange(); cam.box = bounds(items); Stage.look(-.78, .42, 1, 0); return T.shot().toDataURL("image/webp", .84); })); await page.close(); },
    async frames() {
      const page = await stage(900, 700);
      const run = async (name, hash, ready, pose, tile) => { await page.evaluate(h => { gl.bare = true; return T.open(h); }, hash); const [url, w, h] = await page.evaluate(`(async () => { ${ready}; return T.frames(f => { ${pose} }, 24, 6, 380); })()`); save(`site/${name}-frames.webp`, url); sizes[name] = [w, h]; save(`site/${name}.webp`, await page.evaluate(`(() => { ((f) => { ${pose} })(${tile}); return T.tile(10); })()`)); };
      const soft = "const e = f < .5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2;";
      if (!only.length || only.includes("slider")) await run("slider", "#cartridge-slider/9mm-luger/foam/1/r50,shut", "const full = travel(cal); outTo = e => { DRAWERS.out = [full * e, 0, 0]; arrange(); }; outTo(1); cam.box = bounds(items); outTo(0); Stage.look(-.78, .3, 1, 0)", soft + "outTo(e);", .8);
      if (!only.length || only.includes("inserts")) await run("inserts", "#cartridge-inserts/9mm-luger/foam/2/r100", "APART.by = 1; arrange(); cam.box = bounds(items); Stage.look(-1.0, .34, 1, 0)", soft + "APART.by = e * .72; arrange();", .12);
      if (!only.length || only.includes("sorter")) await run("sorter", "#cartridge-sorter/simulate/2/3", "simPlay(false); stopClock(); cam.box = cfg.simulation.views.All.box; Stage.look(-2.2, .34, 1, 0)", "cam.theta = -2.5 + .6 * f; SIM.t = 6 + 30 * f; simApply();", .45);
      await page.close();
    },
  };
  const want = only.length ? [...new Set(only.map(n => PRODUCTS.includes(n) ? "frames" : n))] : Object.keys(jobs);
  await Promise.all(want.map(n => jobs[n]()));
  if (Object.keys(sizes).length) console.log("sizes for FRAMES in site/shots.js:", JSON.stringify(sizes));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });

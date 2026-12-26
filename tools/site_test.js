"use strict";
// node tools/site_test.js [part …]: the website, worked by hand in a browser; two and a half minutes for all of it without a graphics card. It serves the files itself.
// - pages: every product, design and page of the viewer draws its model; every caliber; the sorter's five views; the three styles; old links
// - build: every step of Build it shows its words and its picture, also after hurrying through them faster than they load
// - stress: the playground's switch and its shelf, green to red, more boxes on top are more stress, a pulled drawer is all that is worked out again
// - prints: the playground's print list: how many of each file, its hours, the files themselves, all of them as a zip (python3 looks into it)
// - hands: a hole in a part in the Editor, a box dropped in Try it, a number of rounds in the Plan, a case followed in Simulate
// - phone: every page at a phone's size, and the sheet
// - windows: at every width, a phone held sideways included, no plate lies over another, and no text behind a phone's notch
// - home: the front page's chapters, its search, a product's picture for another caliber, and the files the docs' list names
// Needs Playwright and its Chromium; without a graphics card it draws in software, which is enough.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), root = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const server = http.createServer((ask, res) => {
  const p = decodeURIComponent(new URL(ask.url, "http://x").pathname), file = path.join(root, p.endsWith("/") ? p + "index.html" : p);
  fs.readFile(file, (err, data) => { res.writeHead(err ? 404 : 200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" }); res.end(data); });
});
let site = "", fails = 0;
const ok = (part, what, good, more = "") => { if (!good) fails++; if (!good || more !== null) console.log(`${good ? "ok  " : "FAIL"} ${part}: ${what}${more ? ", " + more : ""}`); };

// ------------------------------------------------------------------ a page of the viewer, and what counts as being there
const READY = { current: "true", try: "TR.data", build: "BD.on && BD.on.S === BD.steps[BD.at] && !BD.playing && BD.want === null", playground: "PL.items.length && (!SH.on || SH.res && !SH.busy && !SH.again)", simulate: "SIM.run", live: "LV.now && LV.machine.length" };
const there = (page, more = "true") => `typeof mode !== "undefined" && mode === "${page}" && items.length && $("status").hidden && (${READY[page]}) && (${more})`;
async function visit(browser, part, size, file = "viewer.html", held) {      // held: files that come a second late
  const page = await (await browser.newContext({ viewport: { width: 640, height: 440 }, ...size })).newPage(), bad = e => ok(part, "no error on the page", false, e);
  page.on("pageerror", e => bad(e.message)); page.on("console", m => { if (m.type() === "error") bad(m.text()); }); page.on("response", r => { if (r.status() > 399) bad(r.status() + " " + r.url()); });
  await page.addInitScript(() => {
    window.land = () => { if (move) { Object.assign(cam, move.to); move = null; } };      // the camera at once where it is going
    window.atStep = i => new Promise(done => { const t0 = performance.now(), t = setInterval(() => { const here = BD.at === i && BD.on && BD.on.S === BD.steps[i] && !BD.playing; if (here || performance.now() - t0 > 20000) { clearInterval(t); land(); done(here); } else if (BD.at === i && BD.playing && BD.on.S === BD.steps[i]) BD.t = BD.on.len; }, 10); });      // that step of Build it, at its end
    window.cover = () => {                               // how much of the picture is model, in %: only its pixels are opaque
    const beds = items.filter(i => i.tile), was = beds.map(i => i.alpha); let n = 0;
    for (const b of beds) b.alpha = 0; draw(true); const [w, h] = [canvas.width, canvas.height], px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); beds.forEach((b, i) => b.alpha = was[i]);
    for (let i = 3; i < px.length; i += 4) if (px[i] === 255) n++; return 100 * n / (w * h); }; });
  if (held) await page.route(held, async r => { await new Promise(later => setTimeout(later, 1000)); await r.continue(); });
  await page.goto(site + file);
  return Object.assign(page, {
    wait: (f, ms = 60000) => page.waitForFunction(f, null, { timeout: ms, polling: 40 }),
    async open(hash, name, more) { await page.evaluate(h => { location.hash = h; }, hash); await page.wait(there(name, more)); await page.evaluate("land()"); },
    set: (id, v) => page.evaluate(([id, v]) => { const e = $(id); if (e.type === "checkbox") e.checked = v; else e.value = v; for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); }, [id, v]),
    wide: () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("#top, #modes, #rail, #dock, #side, #sheet")].every(e => { const r = e.getBoundingClientRect(); return !r.width || r.left > -2 && r.right < innerWidth + 2; })),
  });
}
const CALIBERS = JSON.parse(fs.readFileSync(path.join(root, "calibers.json"))).calibers.map(c => c.id), PAGES = { "cartridge-slider": ["current", "try", "playground", "build"], "cartridge-inserts": ["current", "try", "build"] };
const RELEASES = "https://github.com/" + JSON.parse(fs.readFileSync(path.join(root, "products.json"))).repository.github + "/releases";
const link = (product, page, caliber, variant, more = "") => `#${product}/${page === "current" ? "" : page + "/"}${page === "playground" ? "" : `${caliber}/${variant}/1${more}`}`;

const PARTS = {
  async pages(browser) {
    const box = await visit(browser, "pages"), press = id => box.evaluate(id => { document.querySelector(id).click(); }, id); await box.open(link("cartridge-inserts", "try", "9mm-luger", "foam"), "try");
    await press("#m-current"); await box.wait(there("current")); await press('#cals [data-id="357-mag"]'); await press("#m-try"); await box.wait(there("try", 'cal.id === "357-mag"')); await press('#cals [data-id="38-tpc"]'); await press("#m-current"); await box.wait(there("current", 'cal.id === "38-tpc"')); ok("pages", "the chosen caliber goes along from page to page", true); await box.close();
    const early = await visit(browser, "pages", {}, "viewer.html#cartridge-inserts", /config\.json/); const calm = await early.evaluate(h => { const calm = !!cfg || !$("status").hidden && [...document.querySelectorAll("[data-for]")].every(e => !e.offsetWidth); location.hash = h; setAddress("#cartridge-inserts"); return calm; }, link("cartridge-slider", "try", "45-acp", "foam"));      // the page is about to write its own
    await early.wait(there("try", 'PRODUCT.id === "cartridge-slider" && cal.id === "45-acp"')); ok("pages", "a link opened while another product still loads", true); ok("pages", "no controls before there is something to control", calm); await early.close();
    for (const at of ["#cartridge-inserts", "?embed#cartridge-slider/playground/0,0=308-win"]) {      // clicked, zoomed and hovered while the models are on their way: visit() reports what goes wrong
      const eager = await visit(browser, "pages", {}, "viewer.html" + at, /viewer-meshes|config\.json/); let n = 0;
      while (!await eager.evaluate("items.length")) { await eager.mouse.move(300 + n % 40, 220); await (n++ % 2 ? eager.mouse.dblclick(320, 220) : eager.mouse.click(320, 220)); await eager.mouse.wheel(0, 9); }
      ok("pages", `clicked before the model is there, ${at[0] === "?" ? "home page" : "viewer"}`, n > 3, n + " times"); await eager.close();
    }
    const page = await visit(browser, "pages"); let n = 0;
    for (const [product, pages] of Object.entries(PAGES)) for (const variant of ["insert", "foam"]) for (const name of pages) if (name !== "build") {      // Build it has a part of its own
      const caliber = CALIBERS[n++ % CALIBERS.length], more = `PRODUCT.id === "${product}"` + (name === "playground" ? "" : ` && cal.id === "${caliber}" && $("variant").value === "${variant}"`);
      await page.open(link(product, name, caliber, variant), name, more); const c = await page.evaluate("cover()"); ok("pages", `${product}, ${variant}, ${name}, ${caliber}`, c > 2, `the model covers ${c.toFixed(0)} %`);
    }
    await page.open("#cartridge-sorter/v1/38-tpc", "current", 'PRODUCT.id === "cartridge-sorter" && cal.id === "38-tpc"'); ok("pages", "cartridge-sorter, seen from its own side, with the way a case takes through it", await page.evaluate("cover() > 2 && cam.theta === cfg.angle[0] && cam.phi === cfg.angle[1] && items.some(i => i.through)"));
    await page.open("#cartridge-sorter/simulate/3/40", "simulate"); for (const view of await page.evaluate("Object.keys(simViews())")) {      // each looks through what stands in its way
      await page.evaluate(v => { simLook(v, false); land(); }, view); await page.wait("SIM.machine.every(i => Math.abs(i.alpha - ((simViews()[SIM.view].faint || []).includes(i.name) ? .07 : 1)) < .011)");
      const c = await page.evaluate("cover()"); ok("pages", "cartridge-sorter, simulate, " + view, c > 2, `the model covers ${c.toFixed(0)} %`);
    }
    for (const [hash, name, more] of [["#foam-cartridge-slider/playground", "playground", 'PRODUCT.id === "cartridge-slider" && $("pvariant").value === "foam"'], ["#v8/45-acp/insert/1", "current", 'PRODUCT.id === "cartridge-inserts" && cal.id === "45-acp"'],
      ["#cartridge-slider/stress", "playground", 'SH.res && PL.boxes.length > 3'], ["#cartridge-slider/stress/9mm-luger/foam/1/top4,limit", "playground", 'SH.res && ST.limit && PL.boxes.length === 5 && PL.boxes.every(b => b.b.id === "9mm-luger~foam")'], ["#cartridge-slider/stress/308-win/insert/3/top10", "playground", 'SH.res && PL.boxes.length === 4'],
      ["#cartridge-inserts/stress/308-win/insert/2/top0,kg2,table", "current", 'PRODUCT.id === "cartridge-inserts" && cal.id === "308-win" && $("variant").value === "insert" && $("layers").value === "2"']]) { await page.open(hash, name, more); ok("pages", "the old link " + hash, true); }
    for (const style of ["realistic", "parts", "standard"]) { await page.set("look", style); ok("pages", "drawn as " + style, await page.evaluate("cover()") > 2, null); }
    await page.close();
  },
  async build(browser) {
    const early = await visit(browser, "build", {}, "viewer.html#cartridge-slider/build/9mm-luger/foam/1/files", /viewer-meshes/); await early.wait('typeof mode !== "undefined" && mode === "build"');      // its models come late
    const [tabs, files] = await early.evaluate(() => [[...$("tabs").children].filter(b => b.offsetWidth).map(b => b.textContent).join(", "), !BD.steps.length && $("files").offsetWidth && $("files").childElementCount]); ok("build", "its own pages, and the files, before the models are there", tabs === "Steps, Files, Plan" && files > 0, tabs);
    const [zip, stl] = await early.evaluate(() => [[...document.querySelectorAll("#files a")].pop().href, cal.stl]); ok("build", "the caliber's STL files are a link to the release", zip === `${RELEASES}/download/${stl}`, zip.split("/").pop()); await early.close();
    const page = await visit(browser, "build");
    for (const [product, variant] of [...Object.keys(PAGES).flatMap(p => [[p, "insert"], [p, "foam"]]), ["cartridge-sorter", "insert"]]) {
      const name = `${product}, ${variant}`; await page.open(link(product, "build", "9mm-luger", variant), "build", `PRODUCT.id === "${product}" && $("variant").value === "${variant}"`);
      const seen = await page.evaluate(async () => {
        const out = []; for (let i = 0; i < BD.steps.length; i++) { buildGo(i, false); const here = await atStep(i); out.push([here && $("bname").textContent && $("bsay").textContent && $("bnum").textContent === `${i + 1} of ${BD.steps.length}` && !!$("steps").querySelector('[aria-current="step"]'), cover()]); }
        return out;
      }), n = seen.length, empty = seen.flatMap(([words, c], i) => words && c > .3 ? [] : [i + 1]);
      ok("build", `${name}: all ${n} steps have their words and a picture`, !empty.length, empty.length ? "not " + empty.join(", ") : "");
      let seed = 7; const rand = k => (seed = seed * 16807 % 2147483647) % k, moves = Array.from({ length: 5 }, () => [rand(n), Array.from({ length: 8 }, () => [rand(6), rand(n), rand(90)])]);
      const then = await page.evaluate(async moves => {      // hurried: eight moves, some in the middle of a step that plays; then where it stops is what shows
        const out = [], press = [() => $("bnext").click(), () => $("bnext").click(), () => $("bback").click(), () => $("bplay").click()];
        for (const [end, list] of moves) { for (const [how, i, ms] of list) { if (press[how]) press[how](); else buildGo(i, i % 2 > 0); await new Promise(later => setTimeout(later, ms)); } $("bdots").children[end].click(); out.push([end, await atStep(end) ? cover() : 0]); }
        return out;
      }, moves), wrong = then.filter(([at, c]) => c < seen[at][1] * .7 || c > seen[at][1] * 1.4).map(([at, c]) => `step ${at + 1} covers ${c.toFixed(1)} % instead of ${seen[at][1].toFixed(1)}`);
      ok("build", `${name}: and look the same after hurrying through them`, !wrong.length, wrong.join("; "));
    }
    await page.close();
  },
  async stress(browser) {
    const page = await visit(browser, "stress"), most = () => page.evaluate("SH.worst.share"), wall = (boxes, more = "") => `#cartridge-slider/playground/${boxes}/stress${more}`;
    await page.open("#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger+22-lr~foam", "playground", "PL.boxes.length === 3"); ok("stress", "off until asked for", !await page.evaluate("SH.on || items.some(i => i.felt)"));
    await page.click("#pload"); await page.wait(there("playground", "SH.on")); ok("stress", "its switch colours the wall", await page.evaluate("items.some(i => i.felt)"), await page.evaluate('$("shelfres").querySelector(".lead").textContent'));
    const ends = await page.evaluate(() => { const c = getComputedStyle($("ramp")).backgroundImage.match(/rgb\([^)]+\)/g).map(s => s.match(/\d+/g).map(Number)); return [c[0], c[c.length - 1]]; });
    ok("stress", "from green to red", ends[0][1] > 1.4 * ends[0][0] && ends[1][0] > 3 * ends[1][1], ends.map(c => `rgb ${c.join(" ")}`).join(" to "));
    const [marked, box] = await page.evaluate('[$("msvg").querySelector(".ring + text").textContent, SH.worst.box.c.name]'); ok("stress", "the mark names its box", marked.includes(" MPa,") && marked.endsWith(box), marked);
    await page.set("pstand", "shelf"); await page.wait(there("playground", "SH.res && SH.res.B")); ok("stress", "and a shelf", true, await page.evaluate('$("shelfres").querySelector(".lead").textContent'));
    await page.click("#pload"); await page.wait(there("playground", "!SH.on && !items.some(i => i.felt)")); ok("stress", "switched off again", true);
    const sleeve = () => page.evaluate('SH.res.felt.get(PL.boxes[0]).find(f => f.part === "sleeve").share');
    await page.open(wall("0,0=9mm-luger+9mm-luger"), "playground", "SH.res && PL.boxes.length === 2"); const two = await sleeve(); await page.open(wall("0,0=" + Array(8).fill("9mm-luger").join("+")), "playground", "SH.res && PL.boxes.length === 8"); const eight = await sleeve();
    ok("stress", "a box under seven full ones carries more than under one", eight > 3 * two, `${(100 * eight).toFixed(1)} % of what breaks it instead of ${(100 * two).toFixed(1)}`);
    await page.open(wall("0,0=308-win~foam+308-win;1,0=9mm-luger+45-acp~foam+357-mag;2,0=38-tpc+22-lr~foam", ",limit"), "playground", "SH.res && PL.boxes.length === 7"); const shut = await most();
    const made = await page.evaluate(async () => { const real = Worker.prototype.postMessage; let n = 0; Worker.prototype.postMessage = function (m, give) { if (m.prepare) n++; return real.call(this, m, give); }; for (const mm of [60, 90, 120]) { playSlide(PL.boxes[0], mm); shelfSoon(); while (SH.busy || SH.again) await new Promise(later => setTimeout(later, 20)); } Worker.prototype.postMessage = real; return n; });
    ok("stress", "a pulled drawer is all that is worked out again", made <= 2 && await most() > shut, `${made} parts made ready again, ${(100 * await most()).toFixed(1)} % instead of ${(100 * shut).toFixed(1)}`);
    await page.close(); const eager = await visit(browser, "stress", {}, "viewer.html#cartridge-slider/playground/0,0=45-acp~foam"); await eager.wait(there("playground"));
    await eager.evaluate(`(async () => { const nap = ms => new Promise(r => setTimeout(r, ms)), real = sums; await new Promise(there => { sums = async () => { const w = await real(); there(); await nap(500); return w; }; $("pload").click(); });
      for (let i = 0; i < 3; i++) { $("m-current").click(); await nap(30); $("m-play").click(); await nap(120); } sums = real; })()`);      // left and opened again while the solver is on its way
    await eager.wait(there("playground", "SH.res && items.some(i => i.felt)")); ok("stress", "left and opened again while it is worked out", true); await eager.close();
  },
  async prints(browser) {
    const page = await visit(browser, "prints", { acceptDownloads: true }), wall = "#cartridge-slider/playground/0,0=308-win+308-win~foam+9mm-luger;1,0=9mm-luger~foam+22-lr", rows = () => page.evaluate(() => Object.fromEntries([...$("prints").querySelectorAll("li")].map(e => [e.dataset.file, +e.dataset.n])));
    await page.open(wall, "playground", "PL.boxes.length === 5"); await page.evaluate('$("getfiles").click()'); await page.wait('mode === "playground" && $("prints").offsetWidth && !$("play").offsetWidth'); ok("prints", "Files opens the wall's list", /\/list/.test(page.url().split("#")[1]), page.url().split("/").pop());
    const both = ["sleeve", "front", "cassette", "lid"], want = { "print-accessories.3mf": 2, "print-keys.3mf": 1, "print-bumpers.3mf": 2 }; for (const id of ["308-win", "9mm-luger", "22-lr"]) { for (const f of both) want[`${id}_print-${f}.3mf`] = id === "22-lr" ? 1 : 2; want[`${id}_print-drawer.3mf`] = want[`${id}_print-hole-deck.3mf`] = 1; if (id !== "22-lr") want[`${id}_print-drawer-foam.3mf`] = want[`${id}_foam-pad_6.35mm.svg`] = 1; }
    const got = await rows(), tests = Object.keys(got).filter(f => /fit-test|deck-click/.test(f)); for (const f of tests) delete got[f];
    const wrong = [...new Set([...Object.keys(want), ...Object.keys(got)])].filter(f => want[f] !== got[f]).map(f => `${f} ${got[f]} instead of ${want[f]}`); ok("prints", "so many of each file for five boxes in two columns", !wrong.length, wrong.join(", ") || Object.keys(got).length + " files");
    ok("prints", "the test pieces once, of one caliber", tests.length === 3 && new Set(tests.map(f => f.split("_")[0])).size === 1, tests.join(", "));
    const [t, sum, lead] = await page.evaluate(() => {      // what each box takes, and what the accessories' plates have to spare: 5 keys, 6 bumpers
      const mins = r => minutes(atNozzle(r).time), row = (c, name) => c.print_parts.find(r => r.name.startsWith(name)), [base, key] = set.accessories.items;
      return [PL.boxes.reduce((a, { c }) => a + c.print_parts.filter(r => !r.once && r.mat !== "foam").reduce((a, r) => a + mins(r), 0), 0) + 2 * mins(base) + 10 * mins(key) + 3 * mins(row(cal, "Stop bumpers")), wallPrints().sum.t, $("prints").querySelector(".lead").textContent.replace(/\s/g, " ")];
    }); ok("prints", "its hours are the boxes' and their accessories'", t === sum && lead.includes(await page.evaluate(`hm(${t})`)), `${t} min and ${sum}: ${lead}`);
    const lost = await page.evaluate(async () => (await Promise.all([...$("prints").querySelectorAll("li a")].map(async a => (await fetch(a.href, { method: "HEAD" })).ok ? "" : a.href))).filter(Boolean).join(", ")); ok("prints", "the STL files' release", await page.evaluate("$('prints').querySelector('.note a').href") === `${RELEASES}/tag/cartridge-slider-v11`); ok("prints", "every file is there", !lost, lost);
    const [file] = await Promise.all([page.waitForEvent("download"), page.click('#prints [data-do="zip"]')]), at = await file.path(), py = (...how) => execFileSync("python3", ["-I", "-m", "zipfile", ...how, at]).toString(); const inside = py("-l").trim().split("\n").slice(1);
    ok("prints", "all of them as one zip", /Done testing/.test(py("-t")) && inside.length === Object.keys(want).length + 4 && inside.some(l => /^308-win_print-sleeve_x2\.3mf/.test(l)) && inside.some(l => /^print-list\.txt/.test(l)), `${file.suggestedFilename()}, ${inside.length} files`);
    await page.open("#cartridge-slider/playground/0,0=9mm-luger/list,edit~9mm-luger_sleeve~oY_34_40.35_29.237_2.6_20", "playground", "PL.boxes.length === 1 && !ED.busy"); ok("prints", "a changed part as its STL, not its 3MF", await page.evaluate('!!$("prints").querySelector("[data-stl$=\'9mm-luger_sleeve.stl\']") && !$("prints").querySelector("a[href*=print-sleeve]")'));
    await page.click('#tabs [data-tab="play"]'); await page.wait('$("play").offsetWidth && !$("prints").offsetWidth'); await page.wait("!/list/.test(location.hash)"); ok("prints", "and back to the wall", true); await page.close();
  },
  async hands(browser) {
    const page = await visit(browser, "hands"), sleeve = () => page.evaluate('items.find(i => i.name === "Sleeve").m.count');
    await page.open("#cartridge-slider/9mm-luger/insert/1", "current", 'items.some(i => i.name === "Sleeve")'); const plain = await sleeve();
    await page.evaluate(() => { location.hash = "#cartridge-slider/v11/9mm-luger/insert/1/edit~9mm-luger_sleeve~oY_34_40.35_29.237_2.6_20"; }); await page.wait(there("current", `!ED.busy && items.find(i => i.name === "Sleeve")?.m.count > ${plain}`)); ok("hands", "a link with a hole in the sleeve cuts it", true, `${await sleeve() - plain} corners more`);
    const high = 'TR.data.qpos[2]'; await page.open("#cartridge-slider/try/9mm-luger/foam/1/r50", "try", "TR.bodies.length"); await page.waitForTimeout(500); const down = await page.evaluate(high);
    await page.evaluate('$("tdrop").click()'); const up = await page.evaluate(high); await page.wait(`Math.abs(${high} - ${down}) < .004`); ok("hands", "a box lifted 10 cm falls and lands", up > down + .08, `from ${(1000 * (up - down)).toFixed(0)} mm`);
    await page.open("#cartridge-slider/build/9mm-luger/foam/1/plan", "build", '!$("planner").hidden && $("p-rounds")'); await page.set("p-rounds", 130); await page.wait('boxesPlanned(cal) === 3 && /3/.test($("planner").textContent)'); ok("hands", "130 rounds take 3 boxes in the Plan", true);
    await page.open("#cartridge-sorter/build/9mm-luger/insert/1/plan", "build", 'PRODUCT.id === "cartridge-sorter" && !$("planner").hidden && $("p-noz")'); const plates = await page.evaluate(() => { const S = BD.steps.filter(s => s.phase === "print"), sum = k => S.reduce((a, s) => a + s[k], 0), all = planParts(cal, 1); return !$("p-rounds") && S.length === cal.print_files.length && S.flatMap(s => s.parts).length === all.reduce((a, r) => a + r.qty, 0) && Math.abs(sum("g") - all.reduce((a, r) => a + r.qty * r.g, 0)) < 1 && [S.length, Math.round(sum("t") / 60), Math.round(sum("g"))]; });
    ok("hands", "the sorter's plates print every part of its Plan", plates, plates ? `${plates[0]} plates, ${plates[1]} h, ${plates[2]} g` : "");
    const says = () => page.evaluate('document.querySelector(".print")?.innerText || ""'); for (const [at, want] of [["cartridge-inserts/build/9mm-luger/foam/1/s2", ["PLA", "Download the 3MF", "walls", "gyroid"]], ["cartridge-sorter/build/9mm-luger/motor/1/s3", ["PETG", "brim", "On the plate", "4 parts"]]]) {
      await page.open("#" + at, "build", `document.querySelector(".print") && location.hash.startsWith("#${at.split("/")[0]}")`); const text = await says(), miss = want.filter(w => !text.includes(w)); ok("hands", "the print panel, " + at.split("/")[0], !miss.length, miss.join(", ")); }
    await page.open("#cartridge-sorter/live/motor", "live", 'LV.variant === "motor"'); ok("hands", "the sorter's Playground, with a motor", await page.evaluate('LV.machine.some(i => /Motor/.test(i.name)) && !LV.machine.some(i => i.name === "Knob") && $("lway").children.length === 2'));
    await page.click("#lmix"); await page.wait('LV.now.state.filter(s => s === 1).length > 10'); await page.click("#lempty"); await page.wait('LV.now.state.every(s => !s)'); ok("hands", "a handful dropped in, and emptied", true);
    await page.click('#lway [value="off"]'); await page.set("variant", "insert"); await page.wait('LV.variant === "insert" && $("lway").children.length === 2'); await page.click('#lway [value="hand"]'); const turned = await page.evaluate("LV.now.cup"); await page.keyboard.down("ArrowRight"); await page.waitForTimeout(700); await page.keyboard.up("ArrowRight"); await page.wait(`Math.abs(LV.now.cup - ${turned}) > 3`); ok("hands", "the crank by hand", true);
    await page.click("#m-sim"); const knob = 'items.some(i => i.name === "Knob")'; await page.wait(`mode === "simulate" && SIM.run && ${knob}`); await page.set("variant", "motor"); await page.wait(`!${knob} && items.length > 20`); ok("hands", "Simulate takes the motor when it is picked", true);
    const seen = 'SIM.cases.findIndex(c => c.alpha > .5 && c.mid)'; await page.open("#cartridge-sorter/simulate/1", "simulate", "SIM.cases.length"); await page.evaluate("simPlay(true)"); await page.wait(`${seen} >= 0`); await page.evaluate(`simFollow(${seen})`); await page.waitForTimeout(900);
    for (const [hash, name] of [["#cartridge-sorter/live", "live"], ["#cartridge-sorter/simulate/1", "simulate"]]) {
      await page.open(hash, name); await page.click("#holotool"); const at = name === "live" ? "LV" : "SIM", still = "i => i.part.spin && i.name !== 'Cup'"; await page.wait(`${at}.machine.every(i => i.holo ? !(${still})(i) && i.alpha > .7 : (${still})(i) && i.alpha > .98)`);
      const c = await page.evaluate("cover()"); await page.keyboard.press("t"); await page.wait(`!LOOK.holo && ${at}.machine.every(i => !i.holo && i.col === i.own && (i.alpha === 1 || ${at}.view !== "All"))`); ok("hands", "the hologram, " + name, c > 1, `it covers ${c.toFixed(0)} %`); }
    await page.evaluate("simPlay(true)"); await page.wait(`${seen} >= 0`); await page.evaluate(`simFollow(${seen})`); await page.waitForTimeout(900);
    await page.setViewportSize({ width: 900, height: 560 }); await page.evaluate('$("sidebtn").click()'); await page.waitForTimeout(900); ok("hands", "the camera follows a case while a panel shuts", await page.evaluate("SIM.follow >= 0 && [].concat(cam.target).every(Number.isFinite)")); await page.close();
  },
  async phone(browser) {
    const page = await visit(browser, "phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    for (const name of PAGES["cartridge-slider"]) { await page.open(link("cartridge-slider", name, "9mm-luger", "foam"), name, 'PRODUCT.id === "cartridge-slider"'); ok("phone", name, await page.evaluate("cover()") > 2 && await page.wide(), "nothing wider than the screen"); }
    for (const [hash, name] of [["#cartridge-sorter/v5", "current"], ["#cartridge-sorter/simulate/1/20/blades", "simulate"], ["#cartridge-sorter/live", "live"], ["#cartridge-sorter/build/9mm-luger/insert/1/s8", "build"]]) { await page.open(hash, name, 'PRODUCT.id === "cartridge-sorter"'); ok("phone", "the sorter, " + name, await page.evaluate("cover()") > 2 && await page.wide(), "nothing wider than the screen"); }
    await page.tap("#grab"); await page.wait('$("sheet").classList.contains("open") && $("sheet").getBoundingClientRect().top < innerHeight * .5'); ok("phone", "a tap brings the sheet up", true); await page.close();
  },
  async windows(browser) {
    const page = await visit(browser, "windows", { viewport: { width: 1440, height: 800 }, reducedMotion: "reduce" });
    const crossed = () => page.evaluate(async () => {      // which lie over each other, once the page has settled; one inside another is as it should be
      for (let n = 0; n < 5; n++) await new Promise(requestAnimationFrame);
      const seen = ["cube", "dock", "hint", "legend", "rail", "scale", "sheet", "side", "top"].map($).filter(e => e.offsetWidth && getComputedStyle(e).visibility !== "hidden").map(e => [e, e.getBoundingClientRect()]);
      return seen.flatMap(([a, p], i) => seen.slice(i + 1).filter(([b, q]) => !a.contains(b) && !b.contains(a) && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1).map(([b]) => a.id + " and " + b.id)).join(", ");
    });
    const sizes = [[1920, 900], [1536, 800], [1440, 800], [1366, 768], [1291, 800], [1180, 800], [1080, 800], [900, 800], [844, 390], [740, 360], [667, 375], [390, 844], [320, 568]];
    for (const [name, hash, more] of [["playground", "#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger/on:chip18", "SH.res"], ["try", link("cartridge-slider", "try", "9mm-luger", "insert")]]) {
      await page.setViewportSize({ width: 1440, height: 800 }); await page.open(hash, name, more); const wrong = [];
      for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); const c = await crossed(); if (c) wrong.push(`${width} by ${height}: ${c}`); }
      ok("windows", `${name}: nothing over anything else in ${sizes.length} sizes`, !wrong.length, wrong.join("; "));
    }
    await page.close();
    const phone = await visit(browser, "windows", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, "index.html"), beside = { left: 47, leftMax: 47, right: 47, rightMax: 47, top: 0, topMax: 0, bottom: 21, bottomMax: 21 };
    await (await phone.context().newCDPSession(phone)).send("Emulation.setSafeAreaInsetsOverride", { insets: beside });
    const hidden = () => phone.evaluate(() => {
      const out = new Set(), words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
      for (let t; (t = words.nextNode());) {
        const e = t.parentElement; if (!t.data.trim() || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; range.selectNodeContents(t);
        for (const r of range.getClientRects()) {
          let [a, b] = [Math.max(0, r.left), Math.min(innerWidth, r.right)]; for (let p = e; p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") { const c = p.getBoundingClientRect(); a = Math.max(a, c.left); b = Math.min(b, c.right); }      // what a box cuts off isn't there
          if (b - a > 1 && r.bottom > 0 && (a < 46.5 || b > innerWidth - 46.5)) out.add(t.data.trim().slice(0, 30));
        }
      }
      return [...out].join(", ");
    });
    let lost = await hidden(); ok("windows", "the home page keeps clear of a notch", !lost, lost);
    await phone.goto(site + "viewer.html#cartridge-slider/playground/0,0=308-win;1,0=9mm-luger/on:chip18"); await phone.wait(there("playground", "SH.res")); lost = await hidden(); ok("windows", "the viewer keeps clear of a notch", !lost, lost); await phone.close();
  },
  async home(browser) {
    const page = await visit(browser, "home", { viewport: { width: 1000, height: 620 } }, "index.html"); await page.waitForSelector(".stage.live", { timeout: 60000 });
    for (const [act, mode] of [["wall", "playground"], ["inside", "current"], ["build", "build"], ["drop", "current"], ["plan", "playground"]]) {
      await page.evaluate(a => { const e = document.querySelector(`section[data-act=${a}]`), r = e.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) / 2, behavior: "instant" }); }, act); await page.wait(`document.getElementById("stage").dataset.act === "${act}" && document.querySelector(".stage.live:not(.busy)") && document.querySelector("iframe").contentWindow.eval('mode === "${mode}" && items.length > 0')`);
      ok("home", "the chapter " + act, true);
    }
    await page.click("#planload"); await page.wait('!document.getElementById("planheat").hidden && /wall holds/.test(document.getElementById("plansay").textContent)'); ok("home", "its Stress switch colours the wall", true, await page.textContent("#plansay"));
    await page.keyboard.press("Control+k"); await page.keyboard.type("stress"); await page.waitForTimeout(500); ok("home", "the search finds Stress, in the playground", await page.evaluate(() => document.getElementById("palette").open && /Stress[^]*in the Playground/.test(document.getElementById("found").textContent)));
    await page.evaluate(() => Shots.show(document.querySelector("[data-frames=slider]"), "308-win")); await page.evaluate(() => document.querySelector("[data-frames=slider]").scrollIntoView({ block: "center", behavior: "instant" }));
    await page.wait('/slider-308-win/.test(document.querySelector("[data-frames=slider] i").style.backgroundImage)'); const none = ["slider", "inserts"].flatMap(p => CALIBERS.map(c => `${p}-${c}`)).concat("sorter").filter(n => !fs.existsSync(path.join(root, `assets/site/turn/${n}.webp`))); ok("home", "a product's picture for every caliber", !none.length, none.join(", "));
    const gone = JSON.parse(fs.readFileSync(path.join(root, "_data/docs.json"))).flatMap(g => g.pages).filter(p => !fs.existsSync(path.join(root, p.file))); ok("home", "every page in the docs' list exists", !gone.length, gone.map(p => p.file).join(", ")); await page.close();
  },
};

(async () => {
  await new Promise(done => server.listen(0, "127.0.0.1", done)); site = `http://127.0.0.1:${server.address().port}/`;
  const want = process.argv.slice(2), browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const todo = Object.entries(PARTS).filter(([n]) => !want.length || want.includes(n)), worker = async () => { for (let t; (t = todo.shift());) await t[1](browser).catch(e => ok(t[0], "got to the end", false, e.message.split("\n")[0])); };
  await Promise.all([worker(), worker(), worker()]);     // three at a time: more would only wait for each other
  await browser.close(); server.close(); console.log(fails ? fails + " FAILED" : "the website works"); process.exit(fails ? 1 : 0);
})();

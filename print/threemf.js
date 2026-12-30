"use strict";
// Reads the site's 3MF files and writes new ones, a file for each plate, with every piece as often as the plate has it. In a page, a worker or Node: it needs print/printers.js for a printer whose 0, 0 isn't its bed's front left corner, and nothing else.
//
// A mesh: {name, vertices: x, y, z after one another (Float64Array, mm), triangles: three corners' numbers after one another (Uint32Array)}: as the file has the object, not where it places it: the site's pieces have their middle at x = y = 0 and their foot at z = 0
// Plates: Pack.plates()'s. meshes: {archive: [mesh]}, as read() gives an archive's; a piece's is meshes[piece.mesh.archive][piece.mesh.index]. settings: {slicer, nozzle, printer}: of the list's settings only these say anything here
//
// Two forms. PrusaSlicer's is tools/print_3mf.py's: walls, infill, solid layers and brim for each object, and the filament change. The plain one is a 3MF that any slicer opens: meshes, places, names and the colour, no settings: what to set has to be said in words.
// Neither names a printer, a filament or a print profile: the slicer uses those that are selected in it
const ThreeMF = (() => {
  // Which slicers were seen to keep the settings, the brims and the filament change (tools/slicer_check.py). Only these get them; the others get the plain form.
  // prusa: PrusaSlicer 2.7.2 and 2.9.8, in their G-code. orca: no. OrcaSlicer 2.5.3's window keeps each object's settings of a file in its own form, but such a file without a printer in it loses its plates and the filament change, and one with a printer puts that in place of the reader's own;
  // its command line keeps them all, which says nothing of the window. bambu: no. Bambu Studio could not be had, and OrcaSlicer's proof isn't its
  const PROVEN = { prusa: true, bambu: false, orca: false };
  const WALLS_06 = 2;                                  // with a 0.6 mm nozzle no part has more walls than this (tools/profiles.py)
  const NEXT = "#FFFFFF";                              // the second filament's colour in PrusaSlicer's preview, as in the site's own files; what it is, nobody asks
  const fail = say => { throw new Error(say); };

  // ------------------------------------------------------------------ ZIP
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });
  const crcOf = data => { let c = ~0; for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
  const through = async (data, stream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());
  const enc = new TextEncoder(), dec = new TextDecoder(), HEAD = 30, ROW = 46, END = 22, DATE = 2026 - 1980 << 9 | 1 << 5 | 1;      // the entries' headers, and one date for all, as in the site's own files: the same plates give the same file
  // entries: [{name, data, packed: data deflated, or none to store it as it is}]
  function archive(entries) {
    const list = entries.map(e => ({ ...e, title: enc.encode(e.name), body: e.packed || e.data })), out = new Uint8Array(list.reduce((a, e) => a + HEAD + ROW + 2 * e.title.length + e.body.length, END)), view = new DataView(out.buffer); let at = 0;
    const put = (...pairs) => { for (const [size, v] of pairs) { if (size === 2) view.setUint16(at, v, true); else view.setUint32(at, v, true); at += size; } }, lay = bytes => { out.set(bytes, at); at += bytes.length; };
    for (const e of list) { e.at = at; e.same = [[2, 20], [2, 0x800], [2, e.packed ? 8 : 0], [2, 0], [2, DATE], [4, crcOf(e.data)], [4, e.body.length], [4, e.data.length], [2, e.title.length], [2, 0]]; put([4, 0x04034B50], ...e.same); lay(e.title); lay(e.body); }
    const index = at; for (const e of list) { put([4, 0x02014B50], [2, 20], ...e.same, [2, 0], [2, 0], [2, 0], [4, 0], [4, e.at]); lay(e.title); }
    put([4, 0x06054B50], [2, 0], [2, 0], [2, list.length], [2, list.length], [4, at - index], [4, index], [2, 0]); return out;
  }
  // A ZIP of files as they are, not packed: a 3MF is one that is already. files: [{name, data: Uint8Array}]. size: how long it is going to be, in bytes, without making it
  const zip = files => archive(files.map(({ name, data }) => ({ name, data }))), size = files => files.reduce((a, { name, data }) => a + HEAD + ROW + 2 * enc.encode(name).length + data.length, END);
  const deflated = async files => archive(await Promise.all(Object.entries(files).map(async ([name, text]) => { const data = enc.encode(text); return { name, data, packed: await through(data, new CompressionStream("deflate-raw")) }; })));

  // {name: () => its bytes, unpacked}, by the list at the archive's end, as everything reads one
  function entriesOf(data) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength), broken = "this is no whole 3MF file: it may have been cut off on its way"; let end = data.length - END; while (end >= 0 && view.getUint32(end, true) !== 0x06054B50) end--; if (end < 0) fail(broken);
    const out = {}, index = view.getUint32(end + 16, true); let at = index; if (index + view.getUint32(end + 12, true) !== end) fail(broken);
    for (let n = view.getUint16(end + 10, true); n > 0; n--) {
      if (at + ROW > end || view.getUint32(at, true) !== 0x02014B50) fail(broken);
      const [how, crc, packed, long, name, more, note, from] = [[10, 2], [16, 4], [20, 4], [24, 4], [28, 2], [30, 2], [32, 2], [42, 4]].map(([o, s]) => s === 2 ? view.getUint16(at + o, true) : view.getUint32(at + o, true)), title = dec.decode(data.subarray(at + ROW, at + ROW + name)); at += ROW + name + more + note;
      if (from + HEAD > index || view.getUint32(from, true) !== 0x04034B50) fail(broken);
      const start = from + HEAD + view.getUint16(from + 26, true) + view.getUint16(from + 28, true); if (start + packed > index) fail(broken);
      out[title] = async () => {
        const body = data.subarray(start, start + packed); if (how !== 0 && how !== 8) fail(`${title} is packed in a way that can't be read here`);
        const raw = how ? await through(body, new DecompressionStream("deflate-raw")).catch(() => fail(broken)) : body; if (raw.length !== long || crcOf(raw) !== crc) fail(broken); return raw;
      };
    }
    return out;
  }

  // ------------------------------------------------------------------ reading
  const plain = s => s.replace(/&(lt|gt|quot|apos|amp);/g, (_, k) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[k]), attr = (tag, k) => { const m = new RegExp(`\\s${k}="([^"]*)"`).exec(tag); return m ? plain(m[1]) : ""; };
  // The numbers of every tag of one kind. A tag written in another way than the site's own files have it isn't passed over: it is an error
  function numbers(xml, tag, keys, Kind) {
    const all = xml.split(`<${tag} `).length - 1, out = new Kind(3 * all), next = new RegExp(`<${tag} ${keys.map(k => `${k}="([^"]*)"`).join(" ")}`, "g"); let i = 0;
    for (let m; m = next.exec(xml);) { out[i++] = +m[1]; out[i++] = +m[2]; out[i++] = +m[3]; } if (i !== 3 * all) fail(`this 3MF file writes its ${tag} in a way that can't be read here`); return out;
  }
  const STAYS = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], moved = (a, b) => STAYS.map((_, i) => { const r = i - i % 3, c = i % 3; return a[r] * b[c] + a[r + 1] * b[3 + c] + a[r + 2] * b[6 + c] + (r === 9 ? b[9 + c] : 0); });      // two transforms, one after the other: 12 numbers each, as a 3MF has them
  const placesOf = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}\\s[^>]*>`, "g"))].map(([t]) => ({ id: attr(t, "objectid"), at: (attr(t, "transform") || STAYS.join(" ")).split(" ").map(Number) }));
  // A 3MF's bytes -> its meshes, in the order the file has them, each with at: where it places it, [12 numbers, …], through objects made of others too. What isn't whole, or holds what the site's files don't, is an error in words
  async function read(buffer) {
    const files = entriesOf(buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)), text = async name => files[name] ? dec.decode(await files[name]()) : "";
    const xml = await text("3D/3dmodel.model"), config = await text("Metadata/Slic3r_PE_model.config"); if (!xml) fail("there is no model in this file"); if (attr((/<model\s[^>]*>/.exec(xml) || [""])[0], "unit") !== "millimeter") fail("this 3MF file isn't in millimetres");
    const names = Object.fromEntries(config.split("<object ").slice(1).map(o => [attr(" " + o, "id"), attr((/<metadata type="object" key="name"[^>]*>/.exec(o) || [""])[0], "value")]));
    const objects = [], made = {}; for (const o of xml.slice(0, xml.indexOf("</resources>")).split("<object ").slice(1)) {
      const head = " " + o.slice(0, o.indexOf(">")), id = attr(head, "id"), name = names[id] || attr(head, "name"), vertices = numbers(o, "vertex", ["x", "y", "z"], Float64Array), triangles = numbers(o, "triangle", ["v1", "v2", "v3"], Uint32Array); if (o.includes("<component ")) { made[id] = placesOf(o, "component"); continue; }
      if (!triangles.length) fail(`an object of this 3MF file has no mesh of its own${name && ": " + name}`); for (const v of vertices) if (!Number.isFinite(v)) fail(`a corner of ${name || "a mesh"} is no number`); for (const v of triangles) if (v >= vertices.length / 3) fail(`a triangle of ${name || "a mesh"} has a corner that isn't there`);
      objects.push({ id, name, vertices, triangles, at: [] });
    }
    if (!objects.length) fail("there is no part in this 3MF file");
    const place = ({ id, at }, deep = 0) => { const o = objects.find(o => o.id === id); if (o) o.at.push(at); else if (!made[id] || deep > 9) fail("this 3MF file places a part that isn't in it"); else for (const c of made[id]) place({ id: c.id, at: moved(c.at, at) }, deep + 1); };
    for (const i of placesOf(xml.slice(xml.indexOf("<build")), "item")) place(i); return objects.map(({ id, ...o }) => o);
  }

  // ------------------------------------------------------------------ writing
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"), number = v => String(Math.round(v * 1e4) / 1e4);      // a coordinate to 0.0001 mm, as short as it goes, as in the site's own files
  function meshXML({ vertices: v, triangles: f }) {
    const out = ["<mesh><vertices>"]; for (let i = 0; i < v.length; i += 3) out.push(`<vertex x="${number(v[i])}" y="${number(v[i + 1])}" z="${number(v[i + 2])}"/>`);
    out.push("</vertices><triangles>"); for (let i = 0; i < f.length; i += 3) out.push(`<triangle v1="${f[i]}" v2="${f[i + 1]}" v3="${f[i + 2]}"/>`); out.push("</triangles></mesh>"); return out.join("");
  }
  const TURN = { 0: "1 0 0 0 1 0", 90: "0 1 0 -1 0 0", 180: "-1 0 0 0 -1 0", 270: "0 -1 0 1 0 0" };
  // A colour by a word, for a file's name
  function colourName(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), hi = Math.max(r, g, b), lo = Math.min(r, g, b), span = hi - lo; if (!(hi >= 0)) return "colour";
    if (span < 28 || hi < 48) return hi < 48 ? "black" : hi < 104 ? "dark-grey" : hi < 176 ? "grey" : hi < 228 ? "light-grey" : "white";
    const hue = 60 * (hi === r ? ((g - b) / span + 6) % 6 : hi === g ? (b - r) / span + 2 : (r - g) / span + 4);
    return hue < 48 && hue >= 14 && hi < 170 ? "brown" : hue < 14 || hue >= 335 ? "red" : hue < 40 ? "orange" : hue < 68 ? "yellow" : hue < 165 ? "green" : hue < 255 ? "blue" : hue < 300 ? "purple" : "pink";
  }
  // What PrusaSlicer is told of a piece, under its own names; walls and solid layers only where the piece's own print file sets them. Gyroid can't fill a part whole
  function settingsOf({ profile: p, yours, brim }, nozzle) {
    return { ...(p && { fill_density: p.infill + "%", fill_pattern: p.infill < 100 ? "gyroid" : "rectilinear" }), ...(p && !yours && { perimeters: nozzle === "0.6" ? Math.min(WALLS_06, p.walls) : p.walls, top_solid_layers: p.top, bottom_solid_layers: p.bottom }), ...(brim && { brim_width: brim }) };
  }
  // The plate's objects: one for each distinct piece, with its places: [{piece, name, on: [{x, y, turn}]}]. Two pieces of one name, as two calibers' cards, are told apart by the folder they come from
  function objectsOf(plate) {
    const all = new Map(); for (const q of plate.pieces) { if (!all.has(q.piece.key)) all.set(q.piece.key, { piece: q.piece, on: [] }); all.get(q.piece.key).on.push(q); }
    const list = [...all.values()], folder = p => (p.file || "").split("/").slice(-2, -1)[0]; return list.map(o => ({ ...o, name: list.some(q => q !== o && q.piece.name === o.piece.name) && folder(o.piece) ? `${o.piece.name}, ${folder(o.piece)}` : o.piece.name }));
  }
  const TYPES = '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n</Types>\n';
  const RELS = '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n';
  // One plate's files, {name: text}. xmlOf: a piece's mesh; [ox, oy]: where the printer counts the bed's front left corner; own: with PrusaSlicer's settings
  function plateFiles(plate, title, xmlOf, [ox, oy], own, nozzle) {
    const objects = objectsOf(plate).map((o, i) => ({ ...o, id: i + (own ? 1 : 2) }));      // the plain form's 1 is its material
    // In the plain form each copy is an object of its own, made of the one mesh: OrcaSlicer gives only the first a name otherwise, and whoever sets the walls by hand has to know which is which
    let next = objects.length + 2; const copies = own ? [] : objects.flatMap(o => o.on.map(() => ({ ...o, copy: next++ }))), ids = own ? objects.flatMap(o => o.on.map(() => o.id)) : copies.map(c => c.copy);
    const place = v => v.toFixed(4), items = objects.flatMap(o => o.on).map(({ x, y, turn }, i) => `<item objectid="${ids[i]}" transform="${TURN[turn]} 0 0 1 ${place(x + ox)} ${place(y + oy)} 0"${own ? ' printable="1"' : ""}/>`);
    const model = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"${own ? ' xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06"' : ""}>\n${own ? '<metadata name="slic3rpe:Version3mf">1</metadata>\n' : ""}<metadata name="Title">${esc(title)}</metadata>\n<metadata name="Application">gun-3d-accessories print/threemf.js</metadata>\n`
      + `<resources>\n${own ? "" : `<basematerials id="1"><base name="${esc(plate.material)}" displaycolor="${esc(plate.color).toUpperCase()}FF"/></basematerials>\n`}${[...objects.map(o => `<object id="${o.id}" type="model"${own ? "" : ' pid="1" pindex="0"'}>${xmlOf(o.piece)}</object>`), ...copies.map(c => `<object id="${c.copy}" type="model" name="${esc(c.name)}"><components><component objectid="${c.id}"/></components></object>`)].join("\n")}\n</resources>\n<build>\n${items.join("\n")}\n</build>\n</model>\n`;
    const files = { "[Content_Types].xml": TYPES, "_rels/.rels": RELS, "3D/3dmodel.model": model }; if (!own) return files;
    const last = p => xmlOf(p).split("<triangle ").length - 2, tell = (type, key, value) => `<metadata type="${type}" key="${key}" value="${esc(value)}"/>`;
    files["Metadata/Slic3r_PE_model.config"] = `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${objects.map(({ id, name, piece, on }) => ` <object id="${id}" instances_count="${on.length}">${Object.entries({ name, ...settingsOf(piece, nozzle) }).map(([k, v]) => tell("object", k, v)).join("")}<volume firstid="0" lastid="${last(piece)}">${tell("volume", "name", name)}${tell("volume", "volume_type", "ModelPart")}${tell("volume", "matrix", "1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1")}</volume></object>`).join("\n")}\n</config>\n`;
    // How high the filament changes: before the first layer that ends 0.1 mm above it (print_3mf.py says why)
    if (plate.change) files["Metadata/Prusa_Slicer_custom_gcode_per_print_z.xml"] = `<?xml version="1.0" encoding="utf-8"?>\n<custom_gcodes_per_print_z>\n<code print_z="${number(plate.change + .1)}" type="0" extruder="1" color="${NEXT}" extra="" gcode="M600"/>\n<mode value="SingleExtruder"/>\n</custom_gcodes_per_print_z>\n`;
    return files;
  }
  const printerOf = id => id ? (typeof Printers === "undefined" ? require("./printers.js") : Printers).LIST.find(p => p.id === id) : null;
  // [{name: "plate-01_petg_black.3mf", data}]: one for each plate, in their order. A piece that is there six times is one mesh, placed six times. An error, in words, for a piece without a mesh
  async function write(plates, meshes, { slicer, nozzle, printer } = {}) {
    const own = PROVEN[slicer] === true, origin = (printerOf(printer) || {}).origin || [0, 0], done = new Map(), out = [], digits = Math.max(2, String(plates.length).length);
    const xmlOf = p => { const m = p.mesh && (meshes[p.mesh.archive] || [])[p.mesh.index]; if (!m) fail(`the shape of ${p.name} isn't there`); if (!done.has(m)) done.set(m, meshXML(m)); return done.get(m); };
    for (const [i, plate] of plates.entries()) {
      const colour = colourName(plate.color), no = String(i + 1).padStart(digits, "0"), safe = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-");
      out.push({ name: `plate-${no}_${safe(plate.material)}_${colour}.3mf`, data: await deflated(plateFiles(plate, `Plate ${i + 1}, ${plate.material}, ${colour.replace("-", " ")}`, xmlOf, origin, own, nozzle)) });
    }
    return out;
  }

  return { PROVEN, read, write, zip, size };
})();
if (typeof module !== "undefined") module.exports = ThreeMF;

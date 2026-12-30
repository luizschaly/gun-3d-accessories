"use strict";
// The worker behind print/plates.js: it reads the 3MF files, outlines their pieces, and packs. Beside it are print/pack.js, whose own answers it takes over, print/printers.js and print/threemf.js.
// The one script here without a name of its own: it runs in the worker only, which has no other use for it, so there is nothing to export.
// {id, do: "outline", data: a 3MF file, want: [[outline's name, the mesh's place in the file, brim]]} -> {id, outlines: {name: Outline}}
// {id, do: "pack", pieces, names: {pieceKey: outline's name}, outlines: {name: Outline}, those it may not have, bed, settings} -> {id, plates, unfit}, Pack.plates()'s
// {id, do: "files", plates, data: {archive: its bytes}, settings: ThreeMF.write()'s, name, texts: [{name, text}]} -> {id, name, data, count}: the plates' files and the texts in one ZIP, or the one file there is, under its own name
// An outline comes with path, to draw it: the piece without its brim, and brim, with it, where it has one
// or {id, error} with words. It keeps the outlines, for they come with the order's every change; print/plates.js keeps them too, for it ends a worker whose job nobody waits for
self.onmessage = (() => {
  const kept = {};
  const JOBS = {
    async outline({ data, want }) {
      const meshes = await ThreeMF.read(data), outlines = {};
      for (const [name, index, brim] of want) { const m = meshes[index]; if (!m) throw new Error("a shape isn't in its file"); const o = outlines[name] = kept[name] = Pack.outline(m.vertices, m.triangles, brim); o.path = Pack.path(brim ? Pack.outline(m.vertices, m.triangles) : o); if (brim) o.brim = Pack.path(o); }
      return { outlines };
    },
    pack({ pieces, names, outlines, bed, settings }) { Object.assign(kept, outlines); return Pack.plates(pieces, Object.fromEntries(Object.entries(names).map(([key, name]) => [key, kept[name]])), bed, settings); },
    async files({ plates, data, settings, name, texts = [] }) {
      const files = await ThreeMF.files(plates, data, settings); if (files.length === 1) return { ...files[0], count: 1 };
      const all = [...files, ...texts.map(t => ({ name: t.name, data: new TextEncoder().encode(t.text) }))]; return { name, data: ThreeMF.zip(all), count: all.length };
    },
  };
  return async ({ data }) => { try { const out = await JOBS[data.do](data); self.postMessage({ id: data.id, ...out }, out.data ? [out.data.buffer] : []); } catch (e) { self.postMessage({ id: data.id, error: String(e && e.message || e) }); } };
})();

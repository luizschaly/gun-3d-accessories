"use strict";
// The printers to choose from. A size is the maker's published build volume; nobody has printed this site's parts on any of them, and none is the owner's.
// Where a line has "(search)", the size was read on 2026-12-30 in what a web search quotes of the maker's own page named there; the pages themselves could not be opened from where this was written. "(known)": from the maker's published specification, not looked up again.
// bed: mm, off: what the maker says can't be reached, or its profile blocks, [x0, y0, x1, y1] from the front left corner. slicer: what the maker recommends; "other" where that is the maker's own program, though most of those come from OrcaSlicer or Bambu Studio.
// origin: where the printer counts the bed's front left corner, mm; without it that corner is 0, 0.
// "(Orca: ...)": from the profile of that name that OrcaSlicer 2.5.3 comes with. Every printer here has one there; the beds, heights and blocked areas were held against them, and against PrusaSlicer 2.9.8's for Prusa's own, on 2026-12-30. Where the two differ the line says so, and the more cautious one is taken
const Printers = (() => {
  // Bambu Lab, wiki.bambulab.com/en/knowledge-sharing/print-volume-limitations (search): on the X1, P1 and A1 series the front left 18 x 28 mm can't be used, for the filament cutter's stop is there, and Bambu Studio ends at 250 mm of the 256 in height, unless both are switched off by hand.
  // The P2S's pages say nothing of a corner; it is kept free there too, as tools/print_3mf.py does on every 256 mm bed
  const CORNER = [[0, 0, 18, 28]], p = (id, name, w, d, h, slicer, off = [], origin) => ({ id, name, bed: { w, d, h, off }, slicer, ...(origin && { origin }) });
  const LIST = [
    p("bambu-a1-mini", "Bambu Lab A1 mini", 180, 180, 180, "bambu"),                    // bambulab.com/en/a1-mini/tech-specs (search)
    p("bambu-a1", "Bambu Lab A1", 256, 256, 250, "bambu", CORNER),                      // bambulab.com/en/a1/tech-specs (search): 256 high, see above. (Orca: Bambu Lab A1 0.4 nozzle) has 256 too, and no corner
    p("bambu-p1", "Bambu Lab P1S or P1P", 256, 256, 250, "bambu", CORNER),              // wiki.bambulab.com/en/p1/manual/faq (search): 256 high, see above
    p("bambu-p2s", "Bambu Lab P2S", 256, 256, 256, "bambu", CORNER),                    // wiki.bambulab.com/en/p2s/manual/p2s-faq (search). (Orca: Bambu Lab P2S 0.4 nozzle) has no corner either; with its wrapping detection on, which it isn't at first, x 153 to 216 from y 235 on is blocked. The H2S and H2D have such a place at the back too
    p("bambu-x1c", "Bambu Lab X1 Carbon", 256, 256, 250, "bambu", CORNER),              // public-cdn.bambulab.com/store/bambulab-X1-carbon-tech-specs.pdf (search): 256 high, see above
    p("bambu-h2s", "Bambu Lab H2S", 340, 320, 340, "bambu"),                            // bambulab.com/en-us/h2s/tech-specs (search)
    p("bambu-h2d", "Bambu Lab H2D", 325, 320, 320, "bambu"),                            // bambulab.com/en-us/h2d/tech-specs (search): with one nozzle, of a plate 350 wide: the left one, from the plate's left edge on (OrcaSlicer's profile); 320 high there, 325 in the maker's shop
    p("prusa-mini", "Prusa MINI+", 180, 180, 180, "prusa"),                             // prusa3d.com/product/original-prusa-mini-semi-assembled-3d-printer-9 (search)
    p("prusa-mk3s", "Prusa MK3S+", 250, 210, 210, "prusa"),                             // prusa3d.com/product/original-prusa-i3-mk3s-10th-anniversary-edition-3d-printer (search)
    p("prusa-mk4s", "Prusa MK4S or MK4", 250, 210, 220, "prusa"),                       // help.prusa3d.com/article/faq-frequently-asked-questions_1932 (search)
    p("prusa-core-one", "Prusa CORE One", 250, 220, 270, "prusa"),                      // the same page (search)
    p("prusa-core-one-l", "Prusa CORE One L", 300, 300, 330, "prusa"),                  // the same page (search). (Orca: Prusa CORE One L 0.4 nozzle) is 331 high
    p("prusa-xl", "Prusa XL", 360, 360, 360, "prusa"),                                  // the same page (search)
    p("creality-ender-3-v3", "Creality Ender-3 V3", 220, 220, 250, "other"),            // creality.com/support/creality-ender-3-v3 (search)
    p("creality-ender-3-v3-se", "Creality Ender-3 V3 SE", 220, 220, 250, "other"),      // creality.com/support/creality-ender-3-v3-se (search)
    p("creality-ender-3-v3-ke", "Creality Ender-3 V3 KE", 220, 220, 240, "other"),      // creality.com/support/creality-ender-3-v3-ke (search). (Orca: Creality Ender-3 V3 KE 0.4 nozzle) is 245 high
    p("creality-k1", "Creality K1, K1C or K1 SE", 220, 220, 250, "other"),              // creality.com/pages/compare-k1-flagship-series (search)
    p("creality-k1-max", "Creality K1 Max", 300, 300, 300, "other"),                    // creality.com/products/creality-k1-max-3d-printer (search)
    p("creality-k2-pro", "Creality K2 Pro", 300, 300, 300, "other"),                    // creality.com/support/k2-series (search)
    p("creality-k2-plus", "Creality K2 Plus", 350, 350, 350, "other"),                  // store.creality.com/blogs/all/creality-k2-plus-cfs-faqs (search)
    p("elegoo-neptune-4", "Elegoo Neptune 4 or 4 Pro", 225, 225, 265, "other"),         // elegoo.com/products/elegoo-neptune-4-pro-fdm-3d-printer (search). (Orca: Elegoo Neptune 4 0.4 nozzle, and 4 Pro) is 230 x 230
    p("elegoo-neptune-4-plus", "Elegoo Neptune 4 Plus", 320, 320, 385, "other"),        // us.elegoo.com/products/neptune-4-plus-all-in-one-premium-bundle (search). (Orca: Elegoo Neptune 4 Plus 0.4 nozzle) is 325 x 325
    p("elegoo-centauri-carbon", "Elegoo Centauri Carbon", 256, 256, 256, "other", [[246, 0, 256, 20]]),      // elegoo.com/products/centauri-carbon (search); the front right corner is blocked in (Orca: Elegoo Centauri Carbon 0.4 nozzle)
    p("anycubic-kobra-3", "Anycubic Kobra 3", 250, 250, 260, "other", [], [2, 2]),       // anycubic.com/en/kobra-3-combo (search). (Orca: Anycubic Kobra 3 0.4 nozzle) is 255 x 255 with 2 mm blocked all around: these 250 lie inside that
    p("anycubic-kobra-s1", "Anycubic Kobra S1", 250, 250, 250, "other"),                // wiki.anycubic.com, "Print volume limits" (search)
    p("flashforge-5m", "Flashforge Adventurer 5M or 5M Pro", 220, 220, 220, "orca", [], [-110, -110]),    // flashforge.com/products/adventurer-5m-pro-3d-printer (search); the 5M (known). Its manual names OrcaSlicer beside the maker's own
    p("flashforge-ad5x", "Flashforge AD5X", 220, 220, 220, "orca"),                     // ca.flashforge.com/products/ad5x-3d-printer (search)
    p("qidi-q1-pro", "QIDI Q1 Pro", 245, 245, 240, "other", [[25, 240, 115, 245], [208, 240, 245, 245]]),      // us.qidi3d.com/blogs/news/qidi-3d-printer-comparison (search); two strips at the back are blocked in (Orca: Qidi Q1 Pro 0.4 nozzle)
    p("qidi-plus4", "QIDI Plus4", 305, 305, 280, "other", [[0, 302, 35, 305], [293, 0, 305, 20]]),      // the same page (search); a strip at the back left and the front right corner are blocked in (Orca: Qidi X-Plus 4 0.4 nozzle)
    p("sovol-sv08", "Sovol SV08", 350, 350, 345, "orca"),                               // sovol3d.com/products/sovol-sv08-3d-printer (search)
  ];

  // Another printer's bed, of three numbers in mm: 1 to 1000 each, else null; text is no number. Pack counts in whole mm, so width and depth are rounded down here, where the reader sees it
  const free = (w, d, h) => [w, d, h].every(x => typeof x === "number" && x >= 1 && x <= 1000) ? { w: Math.floor(w), d: Math.floor(d), h, off: [] } : null;

  return { LIST, free };
})();
if (typeof module !== "undefined") module.exports = Printers;

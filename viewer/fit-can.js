"use strict";
// The sums of Custom size for our pocket can: as many rounds as were typed, with the numbers of its generator (custom.json of the pocket can, written by its generator/custom.py: its sizes, by caliber what differs, and by count where the holes are). It adds itself to Fit.kinds (fit.js).
// Input: {count, ring}. The can's height is its caliber's; only how far it is across goes by the count. Plan, beside what every plan has, its holes from the front left corner of what it stands on, as of every plan:
//   across, high: of the shut can, with the rim of the lid's inlay; label: what is to stand on the lid, or its first word where that would be too small to read; ring: with the coloured ring, or plain
//   grip: {half, high}: half the width of one of its three grips, and the height of its upper end
//   r: the radii round the can's axis, which is at across / 2 from both sides. neck: the base's; lug: to where its lugs stand out; skirt: the lid's inside over the neck, inside: and over the lock; foam: the place for a disc of foam in the lid, 0 where there is none; out: the can's wall
//   lock: degrees: bump: half a click's foot, lug: how long a lug of the lid is, turn: how far the lid turns, counterclockwise from above, from shut to open
// Nothing of it has been printed, neither in today's size nor in any other
(Fit => {
  const { round } = Fit.sums, deg = x => x * 180 / Math.PI;

  // The can's radii and the lock's angles, as can.py works them out
  function measures(own, r, holes, sizes) {
    const { lug, clear, skirt, wall, press, bump, slack, post, bump_at, foam_in } = sizes, { rim, top } = own.z, high = rim + Math.min(sizes.grip_lid * (top - rim), sizes.grip_most), neck = round(r - sizes.around), beside = own.hole / 2 + wall + own.beside, far = holes.map(p => Math.hypot(...p)), edge = Math.max(...far), last = Math.max(edge, neck - beside - .01);      // last: how far out the outer rounds stand, or could: the neck is rounded
    const over = round(neck + lug), around = round(over + clear), foot = deg((press + clear + bump) / neck), long = bump_at - foot - deg(slack / neck);
    return { r: { neck, lug: over, skirt: around, inside: round(Math.min(around, last + own.head)), foam: Math.max(0, round(Math.min(...far.filter(x => x > edge - own.apart / 2)) - foam_in, 1)), out: round(around + skirt) }, lock: { bump: foot, lug: long, turn: 120 - post - long }, grip: { half: Math.min(sizes.grip_wide * r / 2, (high - sizes.grip_low - sizes.grip_long) / 2), high } };
  }
  // Each part as it lies when it prints
  function beds({ r: { out, neck }, across, ring, grip }, { z, root }, sizes) {
    const { recess, under_it, ridge, r_inlay, round_it, ends, bar, seam, pill_wide, ring_edge, grip_low, lock_test, tongue_low } = sizes, half = r_inlay - round_it, long = Math.sqrt(half ** 2 - (bar / 2 + round_it) ** 2) - ends;
    const pill = Math.max(...[[out, ring_edge], [out - ring_edge, 0]].map(([r, less]) => r * Math.cos(Math.PI / 6 - (pill_wide / 2 - less) / out))), inner = out - seam, back = (...zs) => Math.max(out - sizes.grip, ...zs.map(z => Math.cos(Math.sqrt(grip.half ** 2 - Math.max(0, grip_low + grip.half - z, z - grip.high + grip.half) ** 2) / out) * out)), bed = (part, w, d, h) => ({ part, w: round(w), d: round(d), h: round(h) });      // pill: how far out the ring's two at the back reach; back: the wall beside the grip that is cut into it there, at the further out of these heights, its ends are round, or its floor
    const low = Math.max(z.rim - tongue_low - (sizes.press + sizes.clear + sizes.bump + sizes.end) - root - lock_test.under, z.floor + lock_test.floor);      // where the lock's test cuts the base off
    return [bed("base", across, across, z.deck), bed("lid", across, across, z.top - z.rim), bed("inlay", 2 * half, 2 * long, recess - under_it + ridge), ...(ring ? [bed("ring", 2 * Math.max(inner, pill), out + inner, sizes.pill)] : []), bed("lock-test-base", across, out + back(low, z.rim), z.deck - low), bed("lock-test-lid", across, out + back(z.rim, z.deck + lock_test.over), z.deck + lock_test.over - z.rim)];
  }

  function can({ count, ring = true }, cal, { sizes, calibers, layouts }) {
    const own = calibers[cal.id], all = layouts[cal.id], most = Math.max(0, ...Object.keys(all).map(Number)), { size } = sizes; if (!most) return { error: `${cal.name} fits no can up to ${size.most} mm across.` };
    if (count > most) return { error: `${most} is the most ${cal.name} for a can up to ${size.most} mm across.` };
    const { r, holes } = all[count], across = round(2 * r), { high } = own.z, plan = { kind: "pocket", from: "today", cal, count, most, drawers: 1, size: [across, across, high], across, high, label: cal.label || cal.name, ring, ...measures(own, r, holes, sizes), holes: holes.map(p => p.map(v => v + r)) };
    return { ...plan, beds: beds(plan, own, sizes), says: across > size.pocket ? ["For a bag rather than a pocket."] : [], notes: [], warns: [] };
  }
  Fit.kinds.pocket = can;
})(typeof module === "undefined" ? Fit : require("./fit.js"));

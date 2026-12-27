"use strict";
// Looking at the model: the display's choices, the view cube and the keys. space.js has the camera, shade.js the drawing.
$("look").value = LOOK.style = ["standard", "realistic", "parts"].includes(stored("look")) ? stored("look") : "standard";
$("grid").checked = LOOK.grid = stored("grid") !== "0";
$("edges").checked = LOOK.edges = stored("edges") ? stored("edges") === "1" : LOOK.style !== "realistic";
$("look").onchange = () => { store("look", LOOK.style = $("look").value); $("edges").checked = LOOK.style !== "realistic"; $("edges").onchange(); };      // Realistic comes without lines
$("edges").onchange = () => { store("edges", (LOOK.edges = $("edges").checked) ? "1" : "0"); redraw(); };
$("grid").onchange = () => { LOOK.grid = $("grid").checked; store("grid", LOOK.grid ? "1" : "0"); redraw(); };
const holo = on => { LOOK.holo = on; press($("holotool"), on); viewLit(); store("holo", on ? "1" : "0"); if (mode === "simulate") simKick(); else if (mode === "live") tick(liveFrame); };      // the sorter's (simulate.js)
$("holotool").onclick = () => holo(!LOOK.holo);
if (stored("holo") === "1") { LOOK.holo = true; press($("holotool"), true); }
$("ghost").onchange = () => { LOOK.ghost = $("ghost").checked; redraw(); };

// ------------------------------------------------------------------ the view cube
// Its faces are placed in the model's own directions: [right, down, normal] of each, and the angles that look at it.
const SIDES = {
  Front: [[1, 0, 0], [0, 0, -1], [0, -1, 0], -Math.PI / 2, 0], Back: [[-1, 0, 0], [0, 0, -1], [0, 1, 0], Math.PI / 2, 0],
  Right: [[0, 1, 0], [0, 0, -1], [1, 0, 0], 0, 0], Left: [[0, -1, 0], [0, 0, -1], [-1, 0, 0], Math.PI, 0],
  Top: [[1, 0, 0], [0, -1, 0], [0, 0, 1], -Math.PI / 2, Math.PI / 2], Bottom: [[1, 0, 0], [0, 1, 0], [0, 0, -1], -Math.PI / 2, -Math.PI / 2],
};
const SIDE_KEYS = { 1: "Front", 2: "Top", 3: "Right", 5: "Back", 6: "Left", 7: "Bottom" };
$("cube").innerHTML = `<div>${Object.entries(SIDES).map(([name, [r, d, n]]) => `<button data-side="${name}" aria-label="${name}" title="${name} (${Object.keys(SIDE_KEYS).find(k => SIDE_KEYS[k] === name)})"
  style="transform: matrix3d(${[...r, 0, ...d, 0, ...n, 0].join()},0,0,0,1) translateZ(var(--half))">${name}</button>`).join("")}</div>`;
$("cube").onclick = e => { const b = e.target.closest("[data-side]"); if (b) lookFrom(b.dataset.side); };
function lookFrom(name) {
  const [, , , theta, phi] = SIDES[name], now = move ? move.to.theta ?? cam.theta : cam.theta, turn = 2 * Math.PI;
  arrive();
  const to = { theta: now + ((theta - now + Math.PI) % turn + turn) % turn - Math.PI, phi }, b = cam.box;
  if (b) { to.target = b[0].map((v, a) => (v + b[1][a]) / 2); to.fit = to.dist = fitDist(b, cam.free, to.theta, phi); }      // all of it in view from there
  moveTo(to);
}
function cubeTurn() {                                  // as the camera sees it
  const { r, u, f } = matrices();
  $("cube").firstChild.style.transform = `matrix3d(${[0, 1, 2].map(a => [r[a], -u[a], -f[a], 0].map(v => v.toFixed(5)).join()).join()},0,0,0,1)`;
  const mm = LOOK.step, says = mm < 1000 ? `${mm} mm squares` : `${mm / 1000} m squares`; if ($("scale").textContent !== says) $("scale").textContent = says;
  $("scale").hidden = !LOOK.grid || f[2] > -0.02;
}

$("cfirst").onclick = () => $("reset").click(); $("cmeasure").onclick = () => $("measure").click();      // on the card's face View

// ------------------------------------------------------------------ keys
$("keys").querySelector("dl").innerHTML = [["O", "Drawer out or in"], ["Tab", "To the wall (Playground), then"], ["← →", "along it, from column to column"], ["↑ ↓", "from drawer to drawer"], ["B", "to its other row"], ["Enter", "add, swap or remove there"], ["C", "Change the picked part"], ["E", "Take it apart"], ["X", "Cut it open"], ["M", "Measure"], ["T", "The sorter as a hologram"], ["H, I, Z", "Hide the picked part, show only it, go closer"], ["Shift H", "Show every part"], ["1 to 7", "Look from a side"], ["0, F", "First view, fit"], ["G", "Floor grid"], ["V", "How it is drawn"], ["P", "The card, or the side panel"], ["/", "Search and commands"], ["R", "Restart (Try it)"], ["Space", "Play or pause"], ["← →", "Step by step (Build it)"], ["Esc", "Let go, close"]]
  .map(([k, what]) => `<dt>${k.split(/, | to | (?=\S)/).map(c => `<kbd>${c}</kbd>`).join("")}</dt><dd>${what}</dd>`).join("");
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea") || !$("open").hidden || $("app").inert || !cfg) return;
  const k = e.key.toLowerCase(), click = id => { const b = $(id); if (Card.on ? !b.hidden && !b.closest(".off") : b.offsetWidth) b.click(); };
  if (SIDE_KEYS[k]) lookFrom(SIDE_KEYS[k]);
  else if (k === "0") frameAll(false);
  else if (k === "f") frameAll(true);
  else if (k === "m") click("measure");
  else if (k === "x") click("sectool");
  else if (k === "e" && mode === "current" && !$("apartl").hidden) tool("apart");
  else if (k === "t") click("holotool");
  else if (k === "o") drawerKey();
  else if (mode === "current" && partKey(k, e.shiftKey)) ;
  else if (k === "g") $("grid").click();
  else if (k === "v") click("opttool");
  else if (k === "p") { if (Card.on) Card.fold(); else click("sidebtn"); }
  else return;
  e.preventDefault();
});

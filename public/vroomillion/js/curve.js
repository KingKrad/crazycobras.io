// The "how you stack up" panel on the results screen: a smooth curve of everyone's score in the same
// race, a marker for you, and "BETTER THAN X% OF PLAYERS". Pure drawing; the maths is in score.js.
// Built with createElement/createElementNS only (the page's CSP forbids inline style attributes).
import { SCORE_MAX, standing, curveShape } from "./score.js";

const SVG = "http://www.w3.org/2000/svg";
const W = 400, H = 130, PAD = 8, TOP = 16, BASE = 112; // the drawing's own units; the SVG scales to its box
const xOf = (score) => PAD + (score / SCORE_MAX) * (W - PAD * 2);

function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === "text") node.textContent = v; else if (v != null && v !== false) node.setAttribute(k, v); }
  for (const kid of kids.flat()) if (kid != null) node.append(kid);
  return node;
}
function svg(tag, attrs = {}, ...kids) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, String(v));
  for (const kid of kids.flat()) if (kid != null) node.append(kid);
  return node;
}
const n1 = (n) => n.toFixed(1);
const plural = (n, word) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "S"}`;

// The words: the headline and the small print under it, from where you stand.
export function curveWords(st, { includesMe = false, thisRun = null } = {}) {
  const lines = [];
  let verdict;
  if (st.state === "none") verdict = "FIRST ONE HOME!";
  else if (st.state === "few") verdict = `AHEAD OF ${st.below} OF ${plural(st.others, "PLAYER")}`;
  else verdict = `BETTER THAN ${st.better}% OF PLAYERS`;
  if (st.state === "none") lines.push("NOBODY ELSE HAS RUN THIS RACE YET. COME BACK LATER TO SEE WHERE YOU LAND.");
  else {
    if (st.state === "curve" && st.above === 0 && st.tied === 0) lines.push("THE TOP SCORE SO FAR!");
    lines.push(`COMPARED WITH ${plural(st.others, "OTHER PLAYER")}` + (st.tied ? ` · TIED WITH ${st.tied}` : ""));
    if (st.state === "few") lines.push("THE CURVE APPEARS ONCE 10 PLAYERS HAVE RUN IT.");
  }
  if (includesMe && thisRun != null) lines.push(`YOUR FIRST RUN COUNTS. THIS RUN SCORED ${thisRun.toLocaleString("en-US")}.`);
  return { verdict, lines };
}

// A panel with words only: no field to draw (not a shared race, offline, or nobody else yet).
export function curveNote(title, verdict, ...lines) {
  return el("div", { class: "board-box curve-box" },
    el("div", { class: "board-title", text: title }),
    verdict ? el("div", { class: "curve-verdict", text: verdict }) : null,
    ...lines.map((t) => el("p", { class: "note", text: t })));
}

// counts: the field { score: players }; mine: your counted score; includesMe: you're in the field (take
// you out); thisRun: this run's score when it isn't the one that counts (a repeat).
export function curvePanel({ title, counts, mine, includesMe = false, thisRun = null }) {
  const st = standing(counts, mine, { includesMe });
  const words = curveWords(st, { includesMe, thisRun: thisRun != null && thisRun !== mine ? thisRun : null });
  if (st.state === "none") return curveNote(title, words.verdict, `YOUR SCORE: ${mine.toLocaleString("en-US")}`, ...words.lines);

  const plot = svg("svg", { class: "curve-svg", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${words.verdict}. Your score ${mine}.` });
  const mx = xOf(mine);
  if (st.state === "curve") {
    const { xs, ys, peak } = curveShape(counts);
    const yOf = (v) => BASE - (peak ? (v / peak) * (BASE - TOP) : 0);
    const pts = xs.map((x, i) => [xOf(x), yOf(ys[i])]);
    const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${n1(x)} ${n1(y)}`).join(" ");
    // the part of the curve up to your marker (the players you're ahead of), cut exactly at the marker
    const i = Math.max(0, xs.findIndex((x) => xOf(x) >= mx) - 1);
    const next = Math.min(pts.length - 1, i + 1);
    const span = pts[next][0] - pts[i][0] || 1;
    const my = pts[i][1] + ((mx - pts[i][0]) / span) * (pts[next][1] - pts[i][1]);
    const left = pts.slice(0, i + 1).map(([x, y], k) => `${k ? "L" : "M"}${n1(x)} ${n1(y)}`).join(" ") + ` L${n1(mx)} ${n1(my)}`;
    plot.append(
      svg("path", { class: "curve-all", d: `${line} L${n1(pts[pts.length - 1][0])} ${BASE} L${n1(pts[0][0])} ${BASE} Z` }),
      svg("path", { class: "curve-behind", d: `${left} L${n1(mx)} ${BASE} L${n1(pts[0][0])} ${BASE} Z` }),
      svg("path", { class: "curve-line", d: line }),
      svg("line", { class: "curve-mark", x1: n1(mx), x2: n1(mx), y1: TOP - 6, y2: BASE }),
      svg("circle", { class: "curve-dot", cx: n1(mx), cy: n1(my), r: 5 }),
    );
  } else {
    // a handful of players: one dot each, stacked when scores match, instead of a curve through almost nothing
    const dots = [];
    for (const [s, n] of Object.entries(counts)) {
      const count = Math.max(0, n - (includesMe && +s === mine ? 1 : 0));
      for (let k = 0; k < count; k++) dots.push(svg("circle", { class: "curve-peer", cx: n1(xOf(+s)), cy: BASE - 8 - k * 10, r: 4 }));
    }
    plot.append(...dots,
      svg("line", { class: "curve-mark", x1: n1(mx), x2: n1(mx), y1: TOP - 6, y2: BASE }),
      svg("circle", { class: "curve-dot", cx: n1(mx), cy: BASE - 8, r: 5 }));
  }
  plot.append(svg("line", { class: "curve-axis-line", x1: PAD, x2: W - PAD, y1: BASE, y2: BASE }));

  // "YOU 861" above the marker: left-aligned near the left edge, right-aligned near the right, so it never spills out
  const side = mine < SCORE_MAX * 0.14 ? " at-l" : mine > SCORE_MAX * 0.86 ? " at-r" : "";
  const label = el("div", { class: "curve-you" + side, text: `YOU · ${mine.toLocaleString("en-US")}` });
  label.style.left = ((mx / W) * 100).toFixed(2) + "%";
  return el("div", { class: "board-box curve-box" },
    el("div", { class: "board-title", text: title }),
    el("div", { class: "curve-verdict", text: words.verdict }),
    el("div", { class: "curve-plot" }, label, plot),
    el("div", { class: "curve-axis", "aria-hidden": "true" }, ...[0, 250, 500, 750, 1000].map((t) => {
      const tick = el("span", { class: t === 0 ? "at-l" : t === SCORE_MAX ? "at-r" : "", text: t.toLocaleString("en-US") });
      tick.style.left = ((xOf(t) / W) * 100).toFixed(2) + "%"; // exactly where that score sits on the curve
      return tick;
    })),
    el("p", { class: "note curve-small", text: "SCORE OUT OF 1,000" }),
    ...words.lines.map((t) => el("p", { class: "note", text: t })));
}

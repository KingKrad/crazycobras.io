// TACH DIVE's first-person cabins: the parts every mode's driver's-seat view is built from (a car's dash and
// pillars, the shift lights, the gauge cluster, the wheel, a mirror, glass effects). Each mode composes its own
// view from them, so a bus, a sleigh and a rocket don't share one look.
//
// Everything draws in the caller's own coordinates: W x H is the view (the road scene's pixel canvas, or the
// stage in CSS pixels). Nothing here touches the DOM except the offscreen layers `layer()` makes, and nothing
// is random: motion comes from the time `t` you pass in, so a view looks the same at 60 and 120 fps.
//
// Cost: the still parts (dash, pillars, trim) are drawn once into a cached layer and blitted; only what moves
// (needle, digits, lights, wheel) is drawn each frame, and the extras that cost fill-rate (glass drops, glow)
// are skipped when `lite` is set.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- colour ----------
export function hexRgb(c) {
  if (c.startsWith("rgb")) return c.match(/[\d.]+/g).slice(0, 3).map(Number); // "rgb(1,2,3)" or "rgba(1,2,3,.5)", as mixHex makes
  if (/^#[0-9a-f]{3}$/i.test(c)) c = "#" + [...c.slice(1)].map((x) => x + x).join("");
  if (!/^#[0-9a-f]{6}$/i.test(c)) return [58, 42, 90]; // not a colour we know: a neutral purple, never NaN
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (c, a = 1) => { const [r, g, b] = hexRgb(c); return `rgba(${r},${g},${b},${a})`; };
export function mixHex(a, b, t) {
  const p = hexRgb(a), q = hexRgb(b);
  return `rgb(${Math.round(p[0] + (q[0] - p[0]) * t)},${Math.round(p[1] + (q[1] - p[1]) * t)},${Math.round(p[2] + (q[2] - p[2]) * t)})`;
}
export const shadeHex = (c, k) => mixHex("#000000", c, clamp(k, 0, 1)); // k of the colour, the rest black
export const lightHex = (c, k) => mixHex(c, "#ffffff", clamp(k, 0, 1)); // k of the way to white

// a colour from hue (0..360), saturation and lightness (0..1), as "#rrggbb"
export function hslHex(h, sat = 1, lig = 0.6) {
  h = ((h % 360) + 360) % 360;
  const k = (n) => (n + h / 30) % 12, a = sat * Math.min(lig, 1 - lig), f = (n) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}

// Each kind of car has its own cabin: a low sporty dash with fat pillars and a small wheel, a tall one with
// slim pillars and a big flat wheel, and the everyday one in between. shift moves the dash (and the gauges on it)
// as a fraction of the height. The car's accent colour trims it.
export function cabinStyle(car) {
  const b = car?.body || "sedan";
  if (["hyper", "super", "formula", "roadster", "muscle", "coupe", "tt", "ev"].includes(b)) return { id: "sport", shift: 0.008, pillar: 1.3, wheel: 0.9 };
  if (["suv", "van", "pickup", "wagon"].includes(b)) return { id: "tall", shift: -0.03, pillar: 0.7, wheel: 1.12 };
  return { id: "std", shift: 0, pillar: 1, wheel: 1 };
}

export function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}
export function radial(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(0.5, r));
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}
export function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

// ---------- cached layers ----------
// A still part of a view, drawn once into an offscreen canvas (W x H in the view's units, `scale` device pixels
// per unit) and reused until the size or `ver` (anything the art depends on) changes.
const layers = new Map();
export function layer(key, ver, W, H, scale, draw) {
  const pw = Math.max(1, Math.round(W * scale)), ph = Math.max(1, Math.round(H * scale));
  let e = layers.get(key);
  if (!e || e.ver !== ver || e.cv.width !== pw || e.cv.height !== ph) {
    const cv = e ? e.cv : document.createElement("canvas");
    cv.width = pw; cv.height = ph;
    const g = cv.getContext("2d");
    g.setTransform(pw / W, 0, 0, ph / H, 0, 0);
    draw(g, W, H);
    layers.delete(key); // re-insert last, so the oldest is the first to go
    layers.set(key, (e = { cv, ver }));
    while (layers.size > 24) layers.delete(layers.keys().next().value);
  }
  return e.cv;
}
export const dropLayers = () => layers.clear();
// the device pixels per unit of whatever the context is already drawing in
export const scaleOf = (g) => { const m = g.getTransform(); return Math.max(1, Math.hypot(m.a, m.b)); };

// ---------- the dash and pillars (still) ----------
export const dashTop = (H, bus = false) => H * (bus ? 0.76 : 0.8);
function dashCurve(g, W, H, top, dy = 0, bleed = 0) {
  const y0 = top + H * 0.03 + dy;
  g.moveTo(-bleed, y0); g.lineTo(0, y0);
  g.quadraticCurveTo(W / 2, top - H * 0.06 + dy, W, y0); g.lineTo(W + bleed, y0);
}

// The inside of a car (or a bus): roof header, shaded pillars with a seal line, the dash with its lip, stitching
// and vents, the instrument hood, and the glass's reflection of the dash. night (0..1) darkens it. bleed and
// over carry the art a little past the sides and the bottom, so a view that sways never shows a gap.
export function carCabin(g, W, H, { tint = "#3a2a5a", bus = false, night = 0, gloss = 0.16, bleed = 0, over = 0, shift = 0, pillar = 1, accent = null } = {}) {
  const top = dashTop(H, bus) + shift * H, dim = 1 - clamp(night, 0, 1) * 0.42;
  const body = shadeHex(tint, 0.9 * dim), deep = shadeHex(tint, 0.32 * dim), lip = accent ? mixHex(lightHex(shadeHex(tint, 1), 0.14), accent, 0.4) : lightHex(shadeHex(tint, 1), 0.14);
  const u = Math.max(1, Math.min(W, H) / 300);
  // roof header
  g.fillStyle = lin(g, 0, 0, 0, H * 0.075, [[0, "#04030a"], [0.7, "#0d0a19"], [1, "#1b1530"]]);
  g.fillRect(-bleed, 0, W + bleed * 2, H * 0.075);
  g.fillStyle = "rgba(255,255,255,0.07)"; g.fillRect(-bleed, H * 0.075, W + bleed * 2, Math.max(1, u));
  // pillars
  for (const sd of [-1, 1]) {
    const x = (f) => (sd < 0 ? W * f : W * (1 - f));
    g.beginPath();
    if (bus) { g.rect(sd < 0 ? 0 : W * 0.95, 0, W * 0.05, H); }
    else { g.moveTo(x(0), 0); g.lineTo(x(0.09 * pillar), 0); g.lineTo(x(0.018 * pillar), H * 0.58); g.lineTo(x(0), H * 0.6); g.closePath(); }
    g.fillStyle = lin(g, x(0), 0, x(bus ? 0.05 : 0.09 * pillar), 0, [[0, "#04030a"], [1, "#18122c"]]);
    g.fill();
    g.fillStyle = "#04030a"; g.fillRect(sd < 0 ? -bleed : W, 0, bleed, bus ? H : H * 0.6);
    // the rubber seal along the glass, and a thin catch-light
    g.strokeStyle = "#1f1838"; g.lineWidth = Math.max(2, u * 3);
    g.beginPath(); if (bus) { g.moveTo(x(0.05), 0); g.lineTo(x(0.05), H); } else { g.moveTo(x(0.088 * pillar), 0); g.lineTo(x(0.02 * pillar), H * 0.58); } g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.13)"; g.lineWidth = Math.max(1, u);
    g.beginPath(); if (bus) { g.moveTo(x(0.046), 0); g.lineTo(x(0.046), H); } else { g.moveTo(x(0.083 * pillar), 0); g.lineTo(x(0.016 * pillar), H * 0.58); } g.stroke();
  }
  // the dash's reflection on the glass (a soft band rising off its lip)
  g.beginPath(); dashCurve(g, W, H, top, 0, bleed); g.lineTo(W + bleed, top - H * 0.07); g.lineTo(-bleed, top - H * 0.07); g.closePath();
  g.fillStyle = lin(g, 0, top - H * 0.06, 0, top, [[0, "rgba(255,255,255,0)"], [1, `rgba(255,255,255,${gloss * 0.45})`]]);
  g.fill();
  // the dash body, lit from above
  g.beginPath(); dashCurve(g, W, H, top, 0, bleed); g.lineTo(W + bleed, H + over + 2); g.lineTo(-bleed, H + over + 2); g.closePath();
  g.fillStyle = lin(g, 0, top - H * 0.05, 0, H, [[0, body], [0.35, shadeHex(tint, 0.6 * dim)], [1, deep]]);
  g.fill();
  // a sheen across the top of the dash (the sky on the plastic)
  g.save(); g.clip();
  g.fillStyle = lin(g, 0, top - H * 0.03, 0, top + H * 0.06, [[0, `rgba(255,255,255,${gloss})`], [1, "rgba(255,255,255,0)"]]);
  g.fillRect(-bleed, top - H * 0.06, W + bleed * 2, H * 0.14);
  // the footwell shadow
  g.fillStyle = lin(g, 0, H * 0.9, 0, H + over, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.45)"]]);
  g.fillRect(-bleed, H * 0.9, W + bleed * 2, H * 0.1 + over);
  g.restore();
  // the lip, a darker seam and the stitching
  g.strokeStyle = lip; g.lineWidth = Math.max(1.5, u * 2);
  g.beginPath(); dashCurve(g, W, H, top, 0, bleed); g.stroke();
  g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = Math.max(1, u * 1.5);
  g.beginPath(); dashCurve(g, W, H, top, H * 0.014, bleed); g.stroke();
  g.strokeStyle = accent ? rgba(accent, 0.6) : "rgba(255,255,255,0.22)"; g.lineWidth = Math.max(1, u); g.setLineDash([u * 4, u * 3]);
  g.beginPath(); dashCurve(g, W, H, top, H * 0.026, bleed); g.stroke(); g.setLineDash([]);
  // side vents
  for (const fx of [0.13, 0.87]) {
    const vw = W * 0.09, vh = H * 0.05, vx = W * fx - vw / 2, vy = top + H * 0.075;
    roundRect(g, vx, vy, vw, vh, u * 2); g.fillStyle = "#05040b"; g.fill();
    g.strokeStyle = "#2a2342"; g.lineWidth = Math.max(1, u * 1.2);
    for (let k = 1; k <= 3; k++) { g.beginPath(); g.moveTo(vx + u * 2, vy + (vh * k) / 4); g.lineTo(vx + vw - u * 2, vy + (vh * k) / 4); g.stroke(); }
    roundRect(g, vx, vy, vw, vh, u * 2); g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = Math.max(1, u); g.stroke();
  }
  // the instrument hood over the cluster
  const hw = W * 0.4, hx = W / 2 - hw / 2, hy = top - H * 0.012, hh = H * 0.15;
  roundRect(g, hx, hy, hw, hh, H * 0.03);
  g.fillStyle = lin(g, 0, hy, 0, hy + hh, [[0, "#14102a"], [0.18, "#07050f"], [1, "#030208"]]); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.16)"; g.lineWidth = Math.max(1, u * 1.2); g.stroke();
}

// ---------- the moving parts ----------
// five shift lights, one per rarity band, lit up to the answer's (the top one flashes on a VROOMILLION)
export function shiftLights(g, cx, y, size, { fx = 1, t = 0, calm = false, cols, lite = false } = {}) {
  const r = Math.max(2, size), gap = r * 3.1, x0 = cx - gap * 2;
  g.fillStyle = "#05040b"; roundRect(g, x0 - r * 2, y - r * 1.9, gap * 4 + r * 4, r * 3.8, r); g.fill();
  for (let b = 1; b <= 5; b++) {
    const on = b <= fx && (fx < 5 || calm || b < 5 || Math.floor(t * 10) % 2 === 0), x = x0 + (b - 1) * gap;
    if (on && !lite) glow(g, x, y, r * 3, cols[b], 0.5);
    g.fillStyle = on ? cols[b] : "#2a2440";
    g.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
    if (on) { g.fillStyle = "rgba(255,255,255,0.55)"; g.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.max(1, Math.round(r * 0.5))); }
  }
}

// a seven-segment digit string, right edge at x: lit segments in col, unlit ones faint
const SEG = { 0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg", 5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g" };
export function lcd(g, text, xRight, y, h, col, { ghost = 0.1, digits = 3 } = {}) {
  const w = h * 0.52, gap = h * 0.22, th = Math.max(1, h * 0.15);
  const s = String(text).padStart(digits, " ").slice(-digits);
  for (let i = 0; i < s.length; i++) {
    const x = xRight - (s.length - i) * (w + gap) + gap, lit = SEG[s[i]] || "";
    const seg = {
      a: [x + th, y, w - th * 2, th], b: [x + w - th, y + th, th, h / 2 - th * 1.5], c: [x + w - th, y + h / 2 + th * 0.5, th, h / 2 - th * 1.5],
      d: [x + th, y + h - th, w - th * 2, th], e: [x, y + h / 2 + th * 0.5, th, h / 2 - th * 1.5], f: [x, y + th, th, h / 2 - th * 1.5], g: [x + th, y + h / 2 - th / 2, w - th * 2, th],
    };
    for (const k of "abcdefg") {
      const [sx, sy, sw, sh] = seg[k];
      g.fillStyle = lit.includes(k) ? col : rgba(col, ghost);
      g.fillRect(Math.round(sx), Math.round(sy), Math.max(1, Math.round(sw)), Math.max(1, Math.round(sh)));
    }
  }
}
// an infinity sign for an UNLIMITED car's speed, in the same box
export function lcdInfinity(g, xRight, y, h, col) {
  const r = h * 0.26, cx = xRight - h * 0.9, cy = y + h / 2;
  g.strokeStyle = col; g.lineWidth = Math.max(1.5, h * 0.15);
  g.beginPath(); g.arc(cx - r, cy, r, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(cx + r, cy, r, 0, Math.PI * 2); g.stroke();
}

// a tiny 3x5 label, for "KM/H" and the like (only the letters the cabins use)
const TINY = {
  K: ["101", "101", "110", "101", "101"], M: ["101", "111", "111", "101", "101"], H: ["101", "101", "111", "101", "101"], "/": ["001", "001", "010", "100", "100"],
  R: ["110", "101", "110", "101", "101"], P: ["111", "101", "111", "100", "100"], "x": ["000", "101", "010", "101", "000"], "1": ["010", "110", "010", "010", "111"], "0": ["111", "101", "101", "101", "111"],
  A: ["010", "101", "111", "101", "101"], L: ["100", "100", "100", "100", "111"], T: ["111", "010", "010", "010", "010"], D: ["110", "101", "101", "101", "110"], E: ["111", "100", "110", "100", "111"],
  " ": ["000", "000", "000", "000", "000"],
};
export function tiny(g, text, x, y, s, col) {
  g.fillStyle = col;
  [...text].forEach((ch, i) => {
    const gl = TINY[ch]; if (!gl) return;
    gl.forEach((row, ry) => { for (let rx = 0; rx < 3; rx++) if (row[rx] === "1") g.fillRect(Math.round(x + (i * 4 + rx) * s), Math.round(y + ry * s), Math.ceil(s), Math.ceil(s)); });
  });
}

// The gauge cluster behind the wheel: the dash tach (a ring of five rarity bands, the needle held at the answer,
// a hair of tremble), a digital KM/H beside it and a tiny lit plaque for the band on the other side.
// kmh: a number, or Infinity for an UNLIMITED car; null hides the readout. Returns nothing.
export function cluster(g, cx, cy, r, { fx = 0, v = 0.1, kmh = null, cols, bands = [0.08, 0.184], t = 0, night = 0, lite = false } = {}) {
  const A0 = (135 * Math.PI) / 180, SW = (255 * Math.PI) / 180, lw = Math.max(1.5, r * 0.11);
  // glow behind the dial, brighter at night
  if (!lite) glow(g, cx, cy, r * 2.2, cols[Math.max(1, fx)] || "#ffffff", 0.1 + night * 0.16);
  g.fillStyle = "#020106"; g.beginPath(); g.arc(cx, cy, r * 1.08, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#0b0816"; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = Math.max(1, r * 0.04); g.beginPath(); g.arc(cx, cy, r * 1.06, 0, Math.PI * 2); g.stroke();
  // ticks
  g.strokeStyle = "#3a3358"; g.lineWidth = Math.max(1, r * 0.04);
  for (let k = 0; k <= 10; k++) { const a = A0 + (k / 10) * SW; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9); g.lineTo(cx + Math.cos(a) * r * (k % 5 ? 0.96 : 1.0), cy + Math.sin(a) * r * (k % 5 ? 0.96 : 1.0)); g.stroke(); }
  // the five bands
  for (let b = 1; b <= 5; b++) {
    g.strokeStyle = b <= fx ? cols[b] : "#2a2440"; g.lineWidth = lw;
    g.beginPath(); g.arc(cx, cy, r * 0.74, A0 + (bands[0] + (b - 1) * bands[1]) * SW, A0 + (bands[0] + b * bands[1]) * SW - 0.05); g.stroke();
  }
  // the needle: a long shadowed line and a bright core, and the hub
  const a = A0 + v * SW;
  g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = Math.max(2, r * 0.1);
  g.beginPath(); g.moveTo(cx + 1, cy + 1); g.lineTo(cx + Math.cos(a) * r * 0.82 + 1, cy + Math.sin(a) * r * 0.82 + 1); g.stroke();
  g.strokeStyle = "#ff3b5c"; g.lineWidth = Math.max(1.5, r * 0.07);
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); g.stroke();
  g.fillStyle = "#c9c4d6"; g.beginPath(); g.arc(cx, cy, r * 0.1, 0, Math.PI * 2); g.fill();
  // the glass over the dial
  g.fillStyle = "rgba(255,255,255,0.07)"; g.beginPath(); g.ellipse(cx - r * 0.2, cy - r * 0.48, r * 0.62, r * 0.28, -0.25, 0, Math.PI * 2); g.fill();
  if (kmh == null) return;
  // KM/H on the right: the digits in the band's colour over faint unlit segments, the unit under them
  const dh = r * 0.6, bw = r * 2.3, bh = dh + r * 0.62, bx = cx + r * 1.3, by = cy - r * 0.62, col = fx ? cols[fx] : "#c4c1d4", ps = Math.max(1, r * 0.042);
  roundRect(g, bx, by, bw, bh, r * 0.12); g.fillStyle = "#020106"; g.fill();
  g.strokeStyle = "rgba(255,255,255,0.14)"; g.lineWidth = Math.max(1, r * 0.04); g.stroke();
  if (kmh === Infinity) lcdInfinity(g, bx + bw - r * 0.14, by + r * 0.14, dh, col);
  else lcd(g, Math.round(kmh), bx + bw - r * 0.14, by + r * 0.14, dh, col, { digits: kmh >= 1000 ? 4 : 3, ghost: 0.06 }); // the fastest cars pass 1,000
  tiny(g, "KM/H", bx + bw - r * 0.14 - 15 * ps, by + r * 0.14 + dh + r * 0.1, ps, "rgba(196,193,212,0.8)");
  // a plaque on the left: one lit bar per band reached, like the shift lights but small
  const pw = bw * 0.62, px = cx - r * 1.3 - pw;
  roundRect(g, px, by, pw, bh, r * 0.12); g.fillStyle = "#020106"; g.fill();
  g.strokeStyle = "rgba(255,255,255,0.14)"; g.lineWidth = Math.max(1, r * 0.04); g.stroke();
  for (let b = 1; b <= 5; b++) { const on = b <= fx; g.fillStyle = on ? cols[b] : "#241e3a"; const bh2 = bh * (0.34 + b * 0.1); g.fillRect(Math.round(px + pw * (0.12 + (b - 1) * 0.17)), Math.round(by + bh - r * 0.14 - bh2 + r * 0.12), Math.max(2, Math.round(pw * 0.12)), Math.round(bh2 - r * 0.12)); }
}

// The steering wheel's top arc, turning with the steer, with a marker on top in the rarity colour, grip bumps
// and stitching. (No hands on it: that was decided.) cy is the wheel's centre, below the bottom of the view.
export function wheel(g, W, H, { steer = 0, col = "#c4c1d4", cx = W / 2, cy = H * 1.1, wr = W * 0.3, wh = H * 0.2, rim = Math.max(5, W * 0.035), lite = false } = {}) {
  g.save(); g.translate(cx, cy); g.rotate(steer);
  g.lineCap = "butt";
  g.strokeStyle = "#0c0a16"; g.lineWidth = rim; g.beginPath(); g.ellipse(0, 0, wr, wh, 0, Math.PI, Math.PI * 2); g.stroke();
  g.strokeStyle = "#1d1830"; g.lineWidth = rim * 0.62; g.beginPath(); g.ellipse(0, -rim * 0.12, wr, wh, 0, Math.PI * 1.04, Math.PI * 1.96); g.stroke();
  // the catch-light and the outer edge
  g.strokeStyle = "rgba(255,255,255,0.28)"; g.lineWidth = Math.max(1, rim * 0.1); g.beginPath(); g.ellipse(0, -rim * 0.36, wr, wh, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  if (!lite) { g.strokeStyle = "rgba(255,255,255,0.2)"; g.lineWidth = Math.max(1, rim * 0.06); g.setLineDash([rim * 0.22, rim * 0.2]); g.beginPath(); g.ellipse(0, rim * 0.2, wr, wh, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.setLineDash([]); }
  // the 12 o'clock marker
  g.strokeStyle = col; g.lineWidth = rim * 0.62; g.beginPath(); g.ellipse(0, -rim * 0.12, wr, wh, 0, Math.PI * 1.5 - 0.06, Math.PI * 1.5 + 0.06); g.stroke();
  // grips at 10 and 2
  g.strokeStyle = "#2a2342"; g.lineWidth = rim * 0.9;
  for (const a of [Math.PI * 1.2, Math.PI * 1.8]) { g.beginPath(); g.ellipse(0, 0, wr, wh, 0, a - 0.07, a + 0.07); g.stroke(); }
  g.restore();
}

// A rear-view mirror hanging from the roof: horizon-coloured glass over the road behind you (lane lines running
// to a point), and in the rarity's colour the glow of your own boost. sky: a css colour for the horizon.
export function mirror(g, cx, y, w, h, { sky = "#5b6aa8", glow: glowCol = null, glowA = 0.55, t = 0, lite = false, bracketFrom = 0 } = {}) {
  const u = Math.max(1, w / 140);
  g.strokeStyle = "#0a0814"; g.lineWidth = Math.max(2, u * 3);
  g.beginPath(); g.moveTo(cx, bracketFrom); g.lineTo(cx, y); g.stroke();
  roundRect(g, cx - w / 2 - u * 2, y - u * 2, w + u * 4, h + u * 4, h * 0.3); g.fillStyle = "#0a0814"; g.fill();
  g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = Math.max(1, u); g.stroke();
  g.save(); roundRect(g, cx - w / 2, y, w, h, h * 0.26); g.clip();
  g.fillStyle = lin(g, 0, y, 0, y + h, [[0, "#1a2140"], [0.55, sky], [0.56, "#16141f"], [1, "#0a0912"]]); g.fillRect(cx - w / 2, y, w, h);
  // the road behind
  g.strokeStyle = "rgba(244,244,244,0.55)"; g.lineWidth = Math.max(1, u);
  for (const f of [-0.5, 0.5]) { g.beginPath(); g.moveTo(cx + f * w * 0.2, y + h * 0.56); g.lineTo(cx + f * w * 0.9, y + h); g.stroke(); }
  g.strokeStyle = "rgba(255,210,58,0.6)"; g.setLineDash([u * 3, u * 3]); g.lineDashOffset = -(t * 40) % (u * 6);
  g.beginPath(); g.moveTo(cx, y + h * 0.56); g.lineTo(cx, y + h); g.stroke(); g.setLineDash([]);
  if (glowCol && !lite) glow(g, cx, y + h * 0.85, w * 0.45, glowCol, glowA);
  g.fillStyle = "rgba(255,255,255,0.2)"; g.beginPath(); g.moveTo(cx - w * 0.45, y); g.lineTo(cx - w * 0.2, y); g.lineTo(cx - w * 0.38, y + h); g.lineTo(cx - w * 0.5, y + h); g.fill();
  g.restore();
}

// ---------- glass ----------
// Raindrops on the windscreen: a few dozen beads that creep down and fade, in fixed places (no random).
export function rainOnGlass(g, W, H, t, amt, { n = 26, maxY = 0.78 } = {}) {
  const u = Math.max(1, Math.min(W, H) / 300), count = Math.round(n * clamp(amt, 0, 1));
  for (let i = 0; i < count; i++) {
    const life = ((hash(i + 40) + t * (0.03 + hash(i + 7) * 0.05)) % 1), x = hash(i) * W, y = (0.1 + life * (maxY - 0.1)) * H;
    const s = u * (1.5 + hash(i + 3) * 2.2);
    g.fillStyle = "rgba(205,225,255,0.16)"; g.beginPath(); g.ellipse(x, y, s * 0.7, s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(Math.round(x - s * 0.3), Math.round(y - s * 0.6), Math.max(1, Math.round(s * 0.3)), Math.max(1, Math.round(s * 0.4)));
    g.fillStyle = "rgba(205,225,255,0.08)"; g.fillRect(Math.round(x - u * 0.4), Math.round(y - s * 5), Math.max(1, Math.round(u * 0.8)), Math.round(s * 5));
  }
}
// a soft band of light that drifts across the glass now and then
export function sheen(g, W, H, t, a = 0.06) {
  const k = (t * 0.12) % 1.6 - 0.3; // off the glass most of the time
  if (k < -0.2 || k > 1.2) return;
  const x = W * k, bw = W * 0.14;
  g.fillStyle = lin(g, x - bw, 0, x + bw, 0, [[0, "rgba(255,255,255,0)"], [0.5, `rgba(255,255,255,${a})`], [1, "rgba(255,255,255,0)"]]);
  g.beginPath(); g.moveTo(x - bw * 0.2, 0); g.lineTo(x + bw * 1.2, 0); g.lineTo(x + bw * 0.5, H * 0.78); g.lineTo(x - bw * 0.9, H * 0.78); g.closePath(); g.fill();
}
// Light bloom: an additive glow of radius r (a radial gradient, so keep r modest: its cost grows with the area).
export function glow(g, x, y, r, col, a = 0.5) {
  g.save(); g.globalCompositeOperation = "lighter";
  g.fillStyle = radial(g, x, y, r, [[0, rgba(col, a)], [1, rgba(col, 0)]]);
  g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}

// draw a cached layer (made at `scale` device pixels per unit) at x, y in the view's own units
export const blitLayer = (g, cv, x, y, scale) => g.drawImage(cv, x, y, cv.width / scale, cv.height / scale);

// ---------- weak-device monitor ----------
// The first-person views feed this each frame's time (ms); about a second of frames over ~26 ms (or a few really
// slow ones) calls the device weak for the rest of the session, and the views drop the costly extras (glows, glass
// drops, extra layers). Gaps over 250 ms (a tab in the background) don't count. The road scene also has its own
// lite/trim flags from watching the whole race; the views honour both.
const perf = { ema: 16.7, slow: 0, weak: false };
export function sampleFrame(dtMs) {
  if (!(dtMs > 0) || dtMs > 250) return;
  perf.ema = perf.ema * 0.85 + dtMs * 0.15;
  perf.slow = perf.ema > 26 ? perf.slow + (dtMs > 60 ? 3 : 1) : Math.max(0, perf.slow - 2);
  if (perf.slow > 20) perf.weak = true;
}
export const povSlow = () => perf.weak;
export const resetPerf = () => { perf.ema = 16.7; perf.slow = 0; perf.weak = false; };

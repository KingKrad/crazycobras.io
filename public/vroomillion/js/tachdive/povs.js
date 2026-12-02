// TACH DIVE's themed first-person views: what a mode's driver sees during the boost, drawn over the mode's own
// scene (dive.js). Each is its own picture in its own style: a tour bus on a night highway, the car on the
// stadium's running track, Santa's seat on the sleigh, and for WORLD TOUR whatever the trip takes (a car, a
// ferry, a plane, a rocket). They share parts from cabin.js (dash, gauges, wheel, mirror, glass) and nothing
// else, so no two feel alike.
//
//   pov(g, W, H, t, fx, o)   g in CSS pixels, W x H the stage, t seconds into the boost, fx the rarity (1..5)
//   o: { lite, safeTop, card, kmh, car, horizon }  lite: a weak device (skip the glows and extras); safeTop: where the
//      race header ends (keep props below it); card: the question card is up over the top (no mirror then);
//      kmh: the HUD's speed (a number or a function of it); car: the player's car (shapes a car cabin).
//
// Everything is a function of t, so it looks the same at 60 and 120 fps. Motion is mild: the cabin only shifts
// by cabinMotion's capped sway/bob/shake, nothing rolls, and nothing sits in the HUD's corners.

import { needleTarget, BAND_LO, BAND_W, cabinMotion } from "./timing.js";
import {
  clamp, hash, rgba, lightHex, lin, roundRect, layer, scaleOf, blitLayer, carCabin, cabinStyle, shiftLights, cluster,
  wheel, mirror, lcd, sheen, glow, tiny,
} from "./cabin.js";

export const TC = ["#b9b2d6", "#c9c4d6", "#5dff8f", "#4fd1ff", "#ff4fd8", "#ffd23a"];
const U = (W, H) => Math.min(W, H) / 300;
const kmhOf = (o) => (typeof o?.kmh === "function" ? o.kmh() : o?.kmh ?? null);
const sky = (g, W, h, top, bot) => { g.fillStyle = lin(g, 0, 0, 0, h, [[0, top], [1, bot]]); g.fillRect(0, 0, W, h); };

// a road (or a track) running to the horizon, its stripes (and cross lines) scrolling at speed. p is a depth
// 0..1 along it: its screen y is hz + (H - hz) * p * p, its half-width wide * W * p * p.
function lane(g, W, H, hz, t, sp, { ground, road, edge, stripe, lanes = 1, wide = 0.75, cross = null, shine = 0 }) {
  g.fillStyle = ground; g.fillRect(0, hz, W, H - hz);
  g.fillStyle = shine ? lin(g, 0, hz, 0, H, [[0, road], [1, lightHex(road, shine)]]) : road;
  g.beginPath(); g.moveTo(W / 2 - 2, hz); g.lineTo(W / 2 + 2, hz); g.lineTo(W * (0.5 + wide), H); g.lineTo(W * (0.5 - wide), H); g.fill();
  for (let i = 0; i < 26; i++) {
    const z0 = ((i + t * sp) % 26) / 26, z1 = z0 + 0.5 / 26;
    const y0 = hz + (H - hz) * z0 * z0, y1 = hz + (H - hz) * z1 * z1;
    const w0 = W * wide * z0 * z0, w1 = W * wide * z1 * z1;
    for (let l = 1; l <= lanes * 2 - 1; l++) {
      const f = (l / (lanes * 2)) * 2 - 1;
      g.fillStyle = stripe; g.beginPath();
      g.moveTo(W / 2 + f * w0 - w0 * 0.012, y0); g.lineTo(W / 2 + f * w0 + w0 * 0.012, y0); g.lineTo(W / 2 + f * w1 + w1 * 0.012, y1); g.lineTo(W / 2 + f * w1 - w1 * 0.012, y1); g.fill();
    }
    if (edge && i % 2 === 0) for (const sd of [-1, 1]) { g.fillStyle = edge; g.fillRect(W / 2 + sd * w0 - (sd > 0 ? w0 * 0.05 : 0), y0, w0 * 0.05, Math.max(1, y1 - y0)); }
    if (cross && i % 4 === 0) { g.fillStyle = cross; g.fillRect(W / 2 - w0, y0, w0 * 2, Math.max(1, (y1 - y0) * 0.3)); }
  }
}
// speed lines rushing past, in the rarity colour (fewer on a weak device)
function streaks(g, W, H, cx, cy, t, fx, lite) {
  g.strokeStyle = TC[fx]; g.lineWidth = 1.5; g.globalAlpha *= 0.6;
  const n = Math.round((10 + fx * 8) * (lite ? 0.5 : 1));
  for (let i = 0; i < n; i++) {
    const a = hash(i) * Math.PI * 2, k = (hash(i + 7) + t * (0.8 + fx * 0.5)) % 1, r0 = 30 + k * Math.max(W, H) * 0.7;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.7); g.lineTo(cx + Math.cos(a) * (r0 + 20 + fx * 12), cy + Math.sin(a) * (r0 + 20 + fx * 12) * 0.7); g.stroke();
  }
  g.globalAlpha /= 0.6;
}
// a thing hung on a string (a pendulum): origin x, y, the string's length, its angle, and how to draw the end
function hang(g, x, y, len, ang, end, { col = "#241e3a", w = 1.5 } = {}) {
  const ex = x + Math.sin(ang) * len, ey = y + Math.cos(ang) * len;
  g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
  g.save(); g.translate(ex, ey); g.rotate(-ang); end(g); g.restore();
}
// the cabin's still art, drawn once into a cached layer (padded at the sides and bottom so a swaying view never shows a gap)
function cab(g, key, ver, W, H, draw) {
  const sc = scaleOf(g), padX = Math.ceil(W * 0.03), padY = Math.ceil(H * 0.02);
  const cv = layer(key, `${ver}|${sc}`, W + padX * 2, H + padY, sc, (lg) => { lg.translate(padX, 0); draw(lg, W, H, padX, padY); });
  blitLayer(g, cv, -padX, 0, sc);
}
// the launch punch that settles, then a steady mild bob
const motion = (t, fx, W, H, u, curve = 0) => cabinMotion({ t, curve, kick: Math.max(0, 1 - t * 1.8) * (fx >= 3 ? 1 : 0.6), speed: 1, W, H, u });
const swingAng = (t, amp, f, ph = 0) => Math.sin(t * f + ph) * amp * (0.6 + 0.4 * Math.min(1, t));

// A car's cabin over whatever the windscreen shows: dash, mirror, shift lights, gauge cluster and wheel, and a
// per-mode prop hung from the mirror. opts: { id, tint, mirror (its size, default 1), hang(g, ctx) }.
function carView(g, W, H, t, fx, o, opts) {
  const u = U(W, H), weak = !!o?.lite, m = motion(t, fx, W, H, u);
  g.save();
  if (!weak) sheen(g, W, H, t, 0.05);
  g.translate(Math.round(m.x), Math.round(m.y));
  const st = cabinStyle(o?.car), accent = o?.car?.accent || null; // the player's own car shapes the cabin: low and sporty, tall, or everyday
  cab(g, "car-" + opts.id, `${opts.tint}|${st.id}|${accent}`, W, H, (lg, w, h, padX, padY) => carCabin(lg, w, h, { tint: opts.tint, bleed: padX, over: padY, shift: st.shift, pillar: st.pillar, accent }));
  const ms = opts.mirror ?? 1, mw = W * 0.2 * ms, mh = H * 0.07 * ms, my = Math.max(H * 0.045, (o?.safeTop || 0) + 4);
  if (!o?.card) { // (with the question card up over the top, there's no room for a mirror)
    mirror(g, W / 2, my, mw, mh, { sky: o?.horizon || "#5b6aa8", glow: fx >= 2 ? TC[fx] : null, t, lite: weak, bracketFrom: -6 });
    opts.hang?.(g, { W, H, u, t, fx, x: W / 2 + mw * 0.36, y: my + mh + 2, weak });
  }
  const mn = Math.min(W, H);
  shiftLights(g, W / 2, H * (0.802 + st.shift), Math.max(3, mn * 0.012), { fx, t, cols: TC, lite: weak });
  cluster(g, W / 2, H * (0.888 + st.shift), mn * 0.06, { fx, v: needleTarget(fx), kmh: kmhOf(o), cols: TC, bands: [BAND_LO, BAND_W], t, lite: weak });
  wheel(g, W, H, { steer: Math.sin(t * 2.3) * 0.02, col: TC[fx], wr: W * 0.3 * st.wheel, wh: H * 0.2 * (st.wheel > 1 ? 0.95 : 1), rim: Math.max(6, W * 0.035), lite: weak });
  g.restore();
}

// ---------- the skins' views ----------
const POV = {};

// ===== ON TOUR: the tour bus's big windscreen on the night highway, a city glowing ahead =====
POV.music = (g, W, H, t, fx, o) => {
  const u = U(W, H), weak = !!o?.lite, hz = H * 0.46, sp = 1.5 + fx * 0.9, glowCol = fx > 1 ? TC[fx] : "#3a2a6a";
  sky(g, W, hz, "#0a0620", fx > 1 ? TC[fx] : "#3a2a6a");
  for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * Math.sin(t * 2 + i * 1.7) ** 2})`; g.fillRect(hash(i) * W, hash(i + 3) * hz * 0.7, 1.5, 1.5); }
  // searchlights over the city, sweeping (the bigger the rarity, the more of them)
  if (!weak && fx >= 3) for (let b = 0; b < fx - 1; b++) {
    const bx = W * (0.3 + 0.4 * (b / 3)), a = Math.sin(t * 0.9 + b * 1.9) * 0.5;
    g.fillStyle = lin(g, bx, hz, bx + Math.sin(a) * W * 0.3, 0, [[0, rgba(glowCol, 0.22)], [1, rgba(glowCol, 0)]]);
    g.beginPath(); g.moveTo(bx - 4 * u, hz); g.lineTo(bx + 4 * u, hz); g.lineTo(bx + Math.sin(a) * W * 0.3 + 28 * u, 0); g.lineTo(bx + Math.sin(a) * W * 0.3 - 28 * u, 0); g.fill();
  }
  // the city skyline, lit windows twinkling
  for (let i = 0; i < 22; i++) {
    const bw = W * (0.03 + hash(i + 11) * 0.04), bh = hz * (0.05 + hash(i + 5) * 0.22), bx = W * 0.2 + (i / 22) * W * 0.6;
    g.fillStyle = "#120a26"; g.fillRect(bx, hz - bh, bw, bh);
    g.fillStyle = "#ffd27a"; for (let k = 0; k < 4; k++) if (hash(i * 9 + k + Math.floor(t * 2)) > 0.55) g.fillRect(bx + bw * 0.3, hz - bh + (k + 1) * bh * 0.2, 2, 2);
  }
  if (!weak) glow(g, W / 2, hz, W * 0.26, glowCol, 0.28);
  lane(g, W, H, hz, t, sp, { ground: "#0c0a18", road: "#23203a", edge: "#f4f0ff", stripe: "#ffd23a", lanes: 2, wide: 0.9, shine: 0.1 });
  // lamp posts and billboards streaming past on both sides
  for (let i = 0; i < 9; i++) {
    const p = ((i / 9) + t * sp / 26) % 1, z = p * p, y = hz + (H - hz) * z;
    for (const sd of [-1, 1]) {
      const x = W / 2 + sd * W * (0.9 * z * 1.18 + 0.01), h = (0.03 + z * 0.3) * H;
      if ((i + (sd > 0 ? 1 : 0)) % 3 === 0 && z > 0.02) { // a billboard: a lit panel on two legs
        const bw = (0.02 + z * 0.22) * W, bh = bw * 0.55;
        g.fillStyle = "#07050f"; g.fillRect(x - bw * 0.04 - (sd < 0 ? 0 : 0), y - h, Math.max(1, bw * 0.06), h);
        g.fillStyle = rgba(TC[2 + ((i + (sd > 0 ? 1 : 0)) % 3)], 0.9); g.fillRect(x - bw / 2, y - h - bh, bw, bh);
        g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(x - bw / 2, y - h - bh, bw, Math.max(1, bh * 0.1));
      } else {
        g.fillStyle = "#07050f"; g.fillRect(x - Math.max(1, z * 2), y - h, Math.max(1, z * 4), h);
        g.fillStyle = "#ffe6a8"; g.fillRect(x - Math.max(1, z * 6) * (sd < 0 ? 0 : 1), y - h - Math.max(1, z * 3), Math.max(2, z * 12), Math.max(1, z * 4));
        if (!weak && z > 0.15) glow(g, x, y - h, z * 36, "#ffd27a", 0.4);
      }
    }
  }
  // tail lights of the traffic ahead
  for (let i = 0; i < 3; i++) { const p = 0.18 + hash(i) * 0.2, z = p * p, y = hz + (H - hz) * z, x = W / 2 + (hash(i + 2) - 0.5) * W * 0.35 * z, s = 1 + z * 8; g.fillStyle = "#ff3b3b"; g.fillRect(x - s * 1.6, y, s, s * 0.6); g.fillRect(x + s * 0.6, y, s, s * 0.6); }
  // the headlights' pool on the road
  if (!weak) { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = lin(g, 0, H, 0, hz, [[0, "rgba(255,244,200,0.16)"], [1, "rgba(255,244,200,0)"]]); g.beginPath(); g.moveTo(W * 0.3, H); g.lineTo(W * 0.7, H); g.lineTo(W * 0.53, hz); g.lineTo(W * 0.47, hz); g.fill(); g.restore(); }
  streaks(g, W, H, W / 2, hz, t, fx, weak);
  g.fillStyle = "rgba(160,200,255,0.05)"; g.fillRect(0, 0, W, H); // the glass
  busCab(g, W, H, t, fx, o);
};
function busCab(g, W, H, t, fx, o) {
  const u = U(W, H), weak = !!o?.lite, m = motion(t, fx, W, H, u), top = H * 0.76;
  g.save();
  if (!weak) sheen(g, W, H, t, 0.05);
  g.translate(Math.round(m.x), Math.round(m.y));
  cab(g, "bus", "#1f1a2e", W, H, (lg, w, h, padX, padY) => carCabin(lg, w, h, { tint: "#1f1a2e", bus: true, bleed: padX, over: padY }));
  // parked wipers
  g.strokeStyle = "#0a0814"; g.lineWidth = Math.max(2, u * 2.4); g.lineCap = "round";
  for (const [x0, x1] of [[0.2, 0.44], [0.5, 0.74]]) { g.beginPath(); g.moveTo(W * x0, top + H * 0.032); g.lineTo(W * x1, top - H * 0.004); g.stroke(); }
  g.lineCap = "butt";
  // the wide mirror, and a backstage pass swinging from it
  const my = Math.max(H * 0.045, (o?.safeTop || 0) + 4), mw = W * 0.28, mh = H * 0.065;
  if (!o?.card) { // (with the question card up over the top, there's no room for the mirror and what hangs from it)
    mirror(g, W / 2, my, mw, mh, { sky: "#2a2250", glow: fx >= 2 ? TC[fx] : null, t, lite: weak, bracketFrom: -6 });
    hang(g, W / 2 + mw * 0.4, my + mh + 2, H * 0.1, swingAng(t, 0.09, 2.6), (gg) => {
      const pw = W * 0.05, ph = pw * 1.4;
      gg.fillStyle = "#e8e4f4"; roundRect(gg, -pw / 2, 0, pw, ph, 3); gg.fill();
      gg.fillStyle = "#1b1840"; gg.fillRect(-pw / 2, ph * 0.12, pw, ph * 0.26);
      gg.fillStyle = TC[Math.max(2, fx)]; gg.fillRect(-pw * 0.36, ph * 0.5, pw * 0.72, ph * 0.12); gg.fillRect(-pw * 0.36, ph * 0.7, pw * 0.5, ph * 0.1);
      gg.fillStyle = "#0b0816"; gg.fillRect(-pw * 0.07, -ph * 0.04, pw * 0.14, ph * 0.08);
    }, { col: "#d8d2ec", w: 1.2 });
  }
  // the setlist taped to the glass, lower left
  g.save(); g.translate(W * 0.08, H * 0.5); g.rotate(-0.07);
  const sw = W * 0.095, sh = sw * 1.35;
  g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(2, 3, sw, sh);
  g.fillStyle = "#f4efe0"; g.fillRect(0, 0, sw, sh);
  g.fillStyle = "#3a3050"; for (let k = 0; k < 6; k++) g.fillRect(sw * 0.12, sh * (0.12 + k * 0.13), sw * (0.5 + hash(k + 4) * 0.3), Math.max(1, sh * 0.03));
  g.fillStyle = TC[Math.max(2, fx)]; g.fillRect(sw * 0.12, sh * (0.12 + Math.min(fx, 5) * 0.13) - 1, sw * 0.76, Math.max(2, sh * 0.06)); // the song you're on
  g.fillStyle = "rgba(255,240,170,0.7)"; g.fillRect(sw * 0.3, -4, sw * 0.4, 8);
  g.restore();
  // the EQ panel on the dash: bars bounce, lit up to your rarity
  const px = W * 0.58, py = top + H * 0.03, pw2 = W * 0.17, ph2 = H * 0.07;
  roundRect(g, px, py, pw2, ph2, 4); g.fillStyle = "#04030a"; g.fill(); g.strokeStyle = "rgba(255,255,255,0.14)"; g.lineWidth = 1; g.stroke();
  for (let b = 1; b <= 5; b++) {
    const on = b <= fx, lvl = on ? 0.5 + 0.45 * Math.abs(Math.sin(t * (3 + b * 1.3) + b)) : 0.12 + 0.1 * Math.abs(Math.sin(t * 2 + b)), n = Math.round(lvl * 7);
    for (let s = 0; s < 7; s++) { g.fillStyle = s < n ? (on ? TC[b] : "#4a4070") : "#17122a"; g.fillRect(px + pw2 * (0.1 + (b - 1) * 0.17), py + ph2 * (0.86 - s * 0.115) - ph2 * 0.07, pw2 * 0.13, ph2 * 0.08); }
  }
  // the shift lights, the cluster, the big flat bus wheel, the gear stick
  const mn = Math.min(W, H);
  shiftLights(g, W / 2, top - H * 0.002, Math.max(3, mn * 0.012), { fx, t, cols: TC, lite: weak });
  cluster(g, W * 0.32, H * 0.86, mn * 0.055, { fx, v: needleTarget(fx), kmh: kmhOf(o), cols: TC, bands: [BAND_LO, BAND_W], t, lite: weak });
  g.strokeStyle = "#0a0814"; g.lineWidth = Math.max(3, u * 3.5); g.beginPath(); g.moveTo(W * 0.82, H * 1.02); g.lineTo(W * 0.805, H * 0.88); g.stroke();
  g.fillStyle = "#15111f"; g.beginPath(); g.arc(W * 0.805, H * 0.875, Math.max(5, u * 6), 0, Math.PI * 2); g.fill(); g.fillStyle = "rgba(255,255,255,0.3)"; g.fillRect(W * 0.8, H * 0.865, Math.max(2, u * 2.5), Math.max(2, u * 2));
  wheel(g, W, H, { steer: Math.sin(t * 2.3) * 0.05, col: TC[fx], cx: W * 0.32, cy: H * 1.07, wr: W * 0.34, wh: H * 0.11, rim: Math.max(6, W * 0.03), lite: weak });
  g.restore();
}

// ===== STADIUM RUN: from the car on the red running track, lanes and the packed stands streaming past =====
POV.sport = (g, W, H, t, fx, o) => {
  const u = U(W, H), weak = !!o?.lite, hz = H * 0.4, sp = 2 + fx;
  sky(g, W, hz, "#06081a", "#1b2450");
  // the far stands: concrete tiers, then the crowd (waving at the top rarities), with the scoreboard in the middle
  g.fillStyle = "#1a1d33"; g.fillRect(0, hz - H * 0.13, W, H * 0.13);
  g.fillStyle = "#222644"; g.fillRect(0, hz - H * 0.13, W, H * 0.012); g.fillRect(0, hz - H * 0.07, W, H * 0.008);
  for (let i = 0; i < (weak ? 100 : 170); i++) {
    const wave = fx >= 3 ? Math.sin(t * 5 + i * 0.35) * H * 0.006 : 0;
    g.fillStyle = ["#ff4fd8", "#ffd23a", "#4fd1ff", "#ffffff", "#5dff8f"][i % 5];
    const x = (hash(i) * W + t * 40 * (1 + fx)) % W; g.fillRect(x, hz - H * 0.12 + hash(i + 2) * H * 0.11 + wave, 2, 2);
  }
  // the scoreboard: the lap clock running
  const bw = W * 0.18, bh = H * 0.07, bx = W * 0.6, by = hz - H * 0.2;
  g.fillStyle = "#08091a"; g.fillRect(bx, by, bw, bh); g.strokeStyle = "#3a3f66"; g.lineWidth = Math.max(1, u); g.strokeRect(bx, by, bw, bh);
  lcd(g, String(Math.floor((t * 100 * (1 + fx * 0.4)) % 1000)).padStart(3, "0"), bx + bw - bw * 0.07, by + bh * 0.2, bh * 0.6, TC[Math.max(2, fx)], { ghost: 0.06 });
  g.fillStyle = "#101226"; g.fillRect(bx + bw / 2 - bw * 0.03, by + bh, bw * 0.06, H * 0.09 - bh * 0.1);
  // floodlights with their flares
  for (const fxp of [0.15, 0.85]) {
    const lx = W * fxp, ly = hz - H * 0.22;
    g.fillStyle = "#0a0b1a"; g.fillRect(lx - 1.5, ly, 3, hz - ly);
    g.fillStyle = "#fffbe0"; g.fillRect(lx - 11, ly - 5, 22, 8);
    g.fillStyle = "rgba(255,251,224,0.08)"; g.beginPath(); g.moveTo(lx - 10, ly + 3); g.lineTo(lx - 80, hz); g.lineTo(lx + 80, hz); g.lineTo(lx + 10, ly + 3); g.fill();
    if (!weak) { glow(g, lx, ly - 1, 36 * u, "#fff6c8", 0.5); g.strokeStyle = "rgba(255,246,200,0.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(lx - 46 * u, ly - 1); g.lineTo(lx + 46 * u, ly - 1); g.stroke(); }
  }
  lane(g, W, H, hz, t, sp, { ground: "#1f7a3a", road: "#c4402c", edge: null, stripe: "#ffffff", lanes: 3, wide: 1.1, cross: "rgba(255,255,255,0.5)", shine: 0.06 });
  // the finish tape rises at the top rarity
  if (fx >= 5) {
    const p = clamp(((t - 0.3) * 0.28), 0, 0.8), z = p * p, y = hz + (H - hz) * z, hw = W * 1.1 * z;
    g.fillStyle = "#ffffff"; g.fillRect(W / 2 - hw, y - Math.max(2, 14 * z * u), hw * 2, Math.max(2, 14 * z * u));
    for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? "#111" : "#fff"; g.fillRect(W / 2 - hw + (k * hw * 2) / 16, y - Math.max(2, 14 * z * u), (hw * 2) / 16, Math.max(2, 14 * z * u) * 0.5); }
  }
  // the crowd rushing by at the sides
  for (let i = 0; i < (weak ? 18 : 30); i++) { const k = (hash(i) + t * (0.6 + fx * 0.3)) % 1, y = hz + (H - hz) * k * k; g.fillStyle = TC[1 + (i % 5)]; for (const sd of [-1, 1]) g.fillRect(W / 2 + sd * (W * 0.55 + k * W * 0.5), y, 3 + k * 10, 3 + k * 10); }
  streaks(g, W, H, W / 2, hz, t, fx, weak);
  // the car's cabin, a stopwatch on a lanyard swinging from the mirror
  carView(g, W, H, t, fx, o, { id: "sport", tint: "#4a2a26", hang: (gg, c) => {
    hang(gg, c.x, c.y, H * 0.085, swingAng(t, 0.1, 2.9, 1), (g3) => {
      const r = Math.max(8, W * 0.022);
      g3.fillStyle = "#8a8f9c"; g3.fillRect(-r * 0.25, 0, r * 0.5, r * 0.4);
      g3.fillStyle = "#d8dce6"; g3.beginPath(); g3.arc(0, r * 1.3, r, 0, Math.PI * 2); g3.fill();
      g3.fillStyle = "#f7f8fb"; g3.beginPath(); g3.arc(0, r * 1.3, r * 0.82, 0, Math.PI * 2); g3.fill();
      g3.strokeStyle = "#e0202c"; g3.lineWidth = Math.max(1, r * 0.12); g3.beginPath(); g3.moveTo(0, r * 1.3); g3.lineTo(Math.cos(t * 9 - 1.57) * r * 0.7, r * 1.3 + Math.sin(t * 9 - 1.57) * r * 0.7); g3.stroke();
    }, { col: "#d8dce6", w: 1.2 });
  } });
};


// ===== CHRISTMAS: from Santa's seat: the reindeer ahead, Rudolph's nose glowing, rooftops and snow below =====
POV.xmas = (g, W, H, t, fx, o) => {
  const u = U(W, H), weak = !!o?.lite, m = motion(t, fx, W, H, u);
  sky(g, W, H, "#050a22", "#1c2c5a");
  // stars twinkling, a big moon with a halo
  for (let i = 0; i < (weak ? 30 : 60); i++) { g.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * Math.sin(t * 2.2 + i * 2.3) ** 2})`; g.fillRect(hash(i + 50) * W, hash(i + 51) * H * 0.5, 1.6, 1.6); }
  if (!weak) glow(g, W * 0.78, H * 0.16, W * 0.16, "#fff6d0", 0.25);
  g.fillStyle = "#fff6d0"; g.beginPath(); g.arc(W * 0.78, H * 0.16, W * 0.07, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(200,190,150,0.35)"; for (const [dx, dy, r] of [[-0.02, -0.01, 0.014], [0.018, 0.02, 0.01], [-0.005, 0.03, 0.007]]) { g.beginPath(); g.arc(W * (0.78 + dx), H * (0.16 + dy), W * r, 0, Math.PI * 2); g.fill(); }
  // the northern lights, two ribbons in the rarity colour
  for (const [y0, amp, ph, a] of [[0.2, 0.04, 0, 0.25], [0.28, 0.03, 2, 0.14]]) {
    g.fillStyle = TC[Math.max(2, fx)]; g.globalAlpha *= a; g.beginPath(); g.moveTo(0, H * y0);
    for (let x = 0; x <= W; x += 10) g.lineTo(x, H * (y0 - 0.02) + Math.sin(x * 0.02 + t * 1.5 + ph) * H * amp);
    for (let x = W; x >= 0; x -= 10) g.lineTo(x, H * (y0 + 0.08) + Math.sin(x * 0.025 + t + ph) * H * amp * 0.8);
    g.fill(); g.globalAlpha /= a;
  }
  // far hills of snow, then the rooftops far below scrolling towards you: chimneys, smoke, warm windows
  g.fillStyle = "#16224a"; g.beginPath(); g.moveTo(0, H * 0.66); for (let x = 0; x <= W; x += 20) g.lineTo(x, H * (0.6 + Math.sin(x * 0.012 + 1) * 0.025)); g.lineTo(W, H * 0.66); g.fill();
  for (let i = 0; i < (weak ? 12 : 18); i++) {
    const k = (hash(i) + t * (0.15 + fx * 0.06)) % 1, y = H * 0.55 + k * k * H * 0.4, s = 6 + k * 50, x = W * hash(i + 4);
    g.fillStyle = "#2a1a2a"; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y - s * 0.6); g.lineTo(x + s, y); g.fill();
    g.fillStyle = "#f4f6ff"; g.fillRect(x - s, y - 2, s * 2, 2);
    g.fillStyle = "#3a2430"; g.fillRect(x + s * 0.4, y - s * 0.75, s * 0.18, s * 0.45); g.fillStyle = "#f4f6ff"; g.fillRect(x + s * 0.38, y - s * 0.78, s * 0.22, s * 0.06);
    g.fillStyle = "#ffd27a"; g.fillRect(x - s * 0.3, y + 1, s * 0.25, s * 0.2);
    if (!weak && k > 0.4) { glow(g, x - s * 0.18, y + s * 0.1 + 1, s * 0.55, "#ffb84a", 0.3); g.fillStyle = "rgba(220,225,245,0.25)"; g.beginPath(); g.arc(x + s * 0.5 + Math.sin(t * 2 + i) * s * 0.08, y - s * 0.95, s * 0.14, 0, Math.PI * 2); g.fill(); }
  }
  // the reindeer team, bobbing, Rudolph in front; his nose lights the ones behind him
  const bob = (k) => Math.sin(t * 9 + k) * H * 0.008;
  const rx = W / 2, ry = H * 0.33 + bob(9);
  if (!weak) glow(g, rx, ry + H * 0.06, W * 0.2, "#ff3030", 0.14 + 0.05 * Math.sin(t * 6));
  for (let k = 3; k >= 0; k--) for (const sd of [-1, 1]) {
    const depth = 1 - k * 0.2, x = W / 2 + sd * W * 0.1 * depth, y = H * (0.62 - k * 0.07) + bob(k + sd), s = W * 0.085 * depth, lg = Math.sin(t * 9 + k + sd) * s * 0.12;
    g.fillStyle = "#4a2c18"; g.fillRect(x - s * 0.5, y - s * 0.4, s, s * 0.6); // body
    g.fillStyle = "#6a4024"; g.fillRect(x - s * 0.5, y - s * 0.4, s, s * 0.14); g.fillRect(x - s * 0.15, y - s * 0.9, s * 0.3, s * 0.5); // back light, neck
    g.fillStyle = "#3a2010"; g.fillRect(x - s * 0.44 + lg, y + s * 0.2, s * 0.14, s * 0.3); g.fillRect(x + s * 0.3 - lg, y + s * 0.2, s * 0.14, s * 0.3); // legs
    g.strokeStyle = "#c8a070"; g.lineWidth = Math.max(1.5, s * 0.04); g.beginPath(); g.moveTo(x - s * 0.1, y - s * 0.9); g.lineTo(x - s * 0.35, y - s * 1.25); g.lineTo(x - s * 0.5, y - s * 1.2); g.moveTo(x - s * 0.3, y - s * 1.12); g.lineTo(x - s * 0.18, y - s * 1.3);
    g.moveTo(x + s * 0.1, y - s * 0.9); g.lineTo(x + s * 0.35, y - s * 1.25); g.lineTo(x + s * 0.5, y - s * 1.2); g.moveTo(x + s * 0.3, y - s * 1.12); g.lineTo(x + s * 0.18, y - s * 1.3); g.stroke();
    if (k === 0 && !weak) { g.fillStyle = "rgba(255,70,60,0.18)"; g.fillRect(x - s * 0.5, y - s * 0.4, s, s * 0.6); }
    if (!weak) { g.fillStyle = "rgba(255,255,255,0.18)"; g.beginPath(); g.arc(x + sd * s * 0.1 + Math.sin(t * 3 + k) * s * 0.1, y - s * 0.55 - ((t * 0.8 + k * 0.3) % 1) * s * 0.4, s * 0.1, 0, Math.PI * 2); g.fill(); } // breath
  }
  g.fillStyle = "rgba(255,40,40,0.3)"; g.beginPath(); g.arc(rx, ry, W * 0.05 + Math.sin(t * 6) * 3, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ff2a2a"; g.beginPath(); g.arc(rx, ry, W * 0.012, 0, Math.PI * 2); g.fill(); g.fillStyle = "#ffb0a0"; g.beginPath(); g.arc(rx - W * 0.004, ry - W * 0.004, W * 0.004, 0, Math.PI * 2); g.fill();
  // snow streaming at you, in three depths: fine and far, then bigger and nearer
  for (const [n, spd, size, a] of [[weak ? 20 : 40, 0.35, 1, 0.8], [weak ? 12 : 24, 0.6, 2.2, 0.8], [weak ? 0 : 10, 0.95, 5, 0.16]]) {
    g.fillStyle = `rgba(255,255,255,${a})`;
    for (let i = 0; i < n; i++) { const k = (hash(i + size * 9) + t * (spd + fx * 0.15)) % 1, an = hash(i + size * 7) * Math.PI * 2, r = k * k * W * 0.8, s = size * (0.5 + k * 2.2); if (size > 4) { g.beginPath(); g.arc(W / 2 + Math.cos(an) * r, H * 0.4 + Math.sin(an) * r * 0.6, s, 0, Math.PI * 2); g.fill(); } else g.fillRect(W / 2 + Math.cos(an) * r, H * 0.4 + Math.sin(an) * r * 0.6, s, s); }
  }
  // the sleigh's front (still moving a touch with you): a lacquered red rail with gold trim and scrolls
  g.save(); g.translate(Math.round(m.x), Math.round(m.y));
  const top = H * 0.8;
  g.fillStyle = lin(g, 0, top - H * 0.03, 0, H, [[0, "#d0202e"], [0.4, "#a0101c"], [1, "#5a0a12"]]);
  g.beginPath(); g.moveTo(-8, top + H * 0.06); g.quadraticCurveTo(W / 2, top - H * 0.07, W + 8, top + H * 0.06); g.lineTo(W + 8, H + 8); g.lineTo(-8, H + 8); g.fill();
  g.strokeStyle = "#ffd23a"; g.lineWidth = Math.max(3, u * 4); g.beginPath(); g.moveTo(-8, top + H * 0.06); g.quadraticCurveTo(W / 2, top - H * 0.07, W + 8, top + H * 0.06); g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.35)"; g.lineWidth = Math.max(1, u * 1.2); g.beginPath(); g.moveTo(-8, top + H * 0.052); g.quadraticCurveTo(W / 2, top - H * 0.078, W + 8, top + H * 0.052); g.stroke();
  g.strokeStyle = "#ffd23a"; g.lineWidth = Math.max(2, u * 2.4); // a gold scroll at each end of the rail
  for (const sd of [-1, 1]) { const x0 = sd < 0 ? W * 0.04 : W * 0.96; g.beginPath(); g.moveTo(x0, top + H * 0.05); g.bezierCurveTo(x0 + sd * W * 0.05, top + H * 0.02, x0 + sd * W * 0.09, top + H * 0.09, x0 + sd * W * 0.05, top + H * 0.11); g.bezierCurveTo(x0 + sd * W * 0.03, top + H * 0.13, x0 + sd * W * 0.07, top + H * 0.15, x0 + sd * W * 0.1, top + H * 0.13); g.stroke(); }
  g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(-8, H * 0.93, W + 16, H * 0.07 + 8);
  // jingle bells along the rail
  for (let i = 0; i < 7; i++) {
    const f = 0.16 + i * 0.113, bx = W * f, by = top + H * 0.045 - Math.sin(f * Math.PI) * H * 0.04;
    hang(g, bx, by, H * 0.035, swingAng(t, 0.2, 5 + (i % 3), i), (gg) => { gg.fillStyle = "#ffd23a"; gg.beginPath(); gg.arc(0, H * 0.008, Math.max(3, W * 0.011), 0, Math.PI * 2); gg.fill(); gg.fillStyle = "rgba(255,255,255,0.6)"; gg.fillRect(-W * 0.004, H * 0.002, Math.max(1, W * 0.004), Math.max(1, H * 0.006)); gg.fillStyle = "#8a6a10"; gg.fillRect(-W * 0.006, H * 0.016, W * 0.012, Math.max(1, H * 0.003)); }, { col: "#ffd23a", w: 1 });
  }
  // the lantern on a hook, swinging, lighting the rail
  const lxp = W * 0.17, lyp = top - H * 0.005;
  if (!weak) glow(g, lxp, lyp + H * 0.06, W * 0.14, "#ffb84a", 0.32);
  hang(g, lxp, lyp - H * 0.02, H * 0.05, swingAng(t, 0.06, 2.1), (gg) => {
    const lw = W * 0.026, lh = lw * 1.8;
    gg.fillStyle = "#2a1408"; gg.fillRect(-lw / 2, 0, lw, lh * 0.12); gg.fillRect(-lw / 2, lh * 0.88, lw, lh * 0.12);
    gg.fillStyle = "#ffcf5a"; gg.fillRect(-lw * 0.4, lh * 0.12, lw * 0.8, lh * 0.76); gg.fillStyle = "#fff6c8"; gg.fillRect(-lw * 0.2, lh * 0.3, lw * 0.4, lh * 0.4);
  }, { col: "#2a1408", w: 1.5 });
  // Santa's mittens on the reins: red with white cuffs, the reins running up to the team
  g.strokeStyle = "#8a1a1a"; g.lineWidth = Math.max(2, u * 2.4);
  for (const sd of [-1, 1]) {
    const mx = W / 2 + sd * W * 0.11, my2 = H * 0.87 + Math.sin(t * 9 + sd) * H * 0.004;
    g.beginPath(); g.moveTo(mx, my2); g.quadraticCurveTo(W / 2 + sd * W * 0.12, H * 0.7, W / 2 + sd * W * 0.05, H * 0.45); g.stroke();
    g.fillStyle = "#fff6f0"; g.beginPath(); g.ellipse(mx, my2 + H * 0.05, W * 0.042, H * 0.02, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#d6182a"; g.beginPath(); g.ellipse(mx, my2 + H * 0.004, W * 0.034, H * 0.035, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e84a56"; g.beginPath(); g.ellipse(mx - sd * W * 0.01, my2 - H * 0.006, W * 0.012, H * 0.016, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#b0101e"; g.beginPath(); g.ellipse(mx + sd * W * 0.032, my2 + H * 0.012, W * 0.011, H * 0.015, sd * 0.6, 0, Math.PI * 2); g.fill(); // the thumb
  }
  g.restore();
  // a sack of presents at each corner (kept small, away from the HUD)
  for (const sd of [-1, 1]) {
    const sx = sd < 0 ? W * 0.03 : W * 0.97, sy = H * 0.98;
    g.fillStyle = "#5a3a1e"; g.beginPath(); g.ellipse(sx, sy, W * 0.075, H * 0.07, 0, Math.PI, Math.PI * 2); g.fill();
    g.fillStyle = "#7a5230"; g.fillRect(sx - W * 0.075, sy - H * 0.005, W * 0.15, H * 0.03);
    g.fillStyle = "#2fa84f"; g.fillRect(sx - W * 0.03 * sd, sy - H * 0.085, W * 0.035, H * 0.04); g.fillStyle = "#ffd23a"; g.fillRect(sx - W * 0.012 * sd, sy - H * 0.085, W * 0.01, H * 0.04);
  }
  // fur trim along the top edge of Santa's hat (the header sits over it)
  g.fillStyle = lin(g, 0, 0, 0, H * 0.05, [[0, "#f4f6ff"], [0.7, "#e6e9f6"], [1, "rgba(230,233,246,0)"]]); g.fillRect(0, 0, W, H * 0.05);
  if (!weak) { g.fillStyle = "rgba(255,255,255,0.7)"; for (let i = 0; i < 28; i++) { g.beginPath(); g.arc((i + 0.5) * (W / 28), H * 0.046 + Math.sin(i * 2.7) * H * 0.004, W * 0.017, 0, Math.PI); g.fill(); } }
};

// ===== WORLD TOUR: whatever the trip takes: a car on the road, a ferry at sea, a plane above the clouds, a rocket =====
POV.geo = (g, W, H, t, fx, o) => {
  const u = U(W, H), weak = !!o?.lite;
  if (fx <= 2) {
    const hz = H * 0.44;
    sky(g, W, hz, "#3a7ad8", "#bfe4ff");
    if (!weak) glow(g, W * 0.72, hz * 0.55, W * 0.2, "#fff6d0", 0.35);
    for (let i = 0; i < 5; i++) { const x = (((hash(i + 20) * W * 1.4 - t * 14 * (1 + hash(i) * 0.6)) % (W * 1.4)) + W * 1.4) % (W * 1.4) - W * 0.2, y = H * (0.07 + hash(i + 21) * 0.2); g.fillStyle = "rgba(255,255,255,0.85)"; g.beginPath(); g.ellipse(x, y, W * 0.09, H * 0.022, 0, 0, Math.PI * 2); g.ellipse(x + W * 0.05, y - H * 0.008, W * 0.06, H * 0.02, 0, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 6; i++) { const x = ((hash(i) * W - t * 20) % W + W) % W; g.fillStyle = "#3a8a4a"; g.beginPath(); g.ellipse(x, hz, W * 0.15, H * 0.05, 0, Math.PI, 0); g.fill(); }
    lane(g, W, H, hz, t, 2 + fx, { ground: "#4ea84e", road: "#4a4458", edge: "#ffffff", stripe: "#ffd23a", lanes: 1, wide: 0.7, shine: 0.08 });
    // telephone poles and the odd tree streaming past
    for (let i = 0; i < 8; i++) {
      const p = ((i / 8) + t * (2 + fx) / 26) % 1, z = p * p, y = hz + (H - hz) * z;
      for (const sd of [-1, 1]) {
        const x = W / 2 + sd * W * (0.7 * z * 1.25 + 0.01), h = (0.03 + z * 0.34) * H;
        if ((i + (sd > 0 ? 1 : 0)) % 2) { g.fillStyle = "#4a3320"; g.fillRect(x - Math.max(1, z * 3), y - h, Math.max(1, z * 6), h); g.fillStyle = "#2a8a3a"; g.beginPath(); g.arc(x, y - h, Math.max(2, z * 28), 0, Math.PI * 2); g.fill(); g.fillStyle = "#3aa84a"; g.beginPath(); g.arc(x - z * 6, y - h - z * 6, Math.max(1, z * 16), 0, Math.PI * 2); g.fill(); }
        else { g.fillStyle = "#2a1e14"; g.fillRect(x - Math.max(1, z * 2), y - h * 1.1, Math.max(1, z * 4), h * 1.1); g.fillRect(x - Math.max(2, z * 14), y - h * 1.1, Math.max(4, z * 28), Math.max(1, z * 3)); }
      }
    }
    streaks(g, W, H, W / 2, hz, t, fx, weak);
    carView(g, W, H, t, fx, { ...o, horizon: "#9ccbf0" }, { id: "geo", tint: "#2a4a7a", hang: (gg, c) => {
      hang(gg, c.x, c.y, H * 0.085, swingAng(t, 0.1, 2.5), (g3) => { // a little globe on a string
        const r = Math.max(7, W * 0.02);
        g3.fillStyle = "#1a5ad0"; g3.beginPath(); g3.arc(0, r * 1.2, r, 0, Math.PI * 2); g3.fill();
        g3.fillStyle = "#3aa84a"; g3.beginPath(); g3.ellipse(-r * 0.2, r * 1.1, r * 0.4, r * 0.55, 0.4, 0, Math.PI * 2); g3.fill();
        g3.strokeStyle = "rgba(255,255,255,0.5)"; g3.lineWidth = 1; g3.beginPath(); g3.ellipse(0, r * 1.2, r, r * 0.35, 0, 0, Math.PI * 2); g3.stroke();
        g3.fillStyle = "rgba(255,255,255,0.4)"; g3.beginPath(); g3.arc(-r * 0.4, r * 0.8, r * 0.22, 0, Math.PI * 2); g3.fill();
      }, { col: "#d8d2ec", w: 1.2 });
    } });
  } else if (fx === 3) {
    // a ferry's bow: the sea, a far island with a lighthouse, gulls, a railing and a flag
    const hz = H * 0.42, m = motion(t, fx, W, H, u);
    sky(g, W, hz, "#2a6ad0", "#cfeaff");
    if (!weak) glow(g, W * 0.3, hz * 0.6, W * 0.22, "#fff6d0", 0.3);
    g.fillStyle = lin(g, 0, hz, 0, H, [[0, "#2a7ab8"], [0.4, "#1a5a9a"], [1, "#0e3a6a"]]); g.fillRect(0, hz, W, H - hz);
    g.fillStyle = "#3a7a5a"; g.beginPath(); g.ellipse(W * 0.72, hz, W * 0.12, H * 0.03, 0, Math.PI, 0); g.fill(); g.fillStyle = "#f4f4f4"; g.fillRect(W * 0.72, hz - H * 0.075, W * 0.008, H * 0.05); g.fillStyle = "#d8303a"; g.fillRect(W * 0.72, hz - H * 0.062, W * 0.008, H * 0.012);
    for (let i = 0; i < 3; i++) { const gx = ((hash(i) * W - t * 30 * (1 + i * 0.3)) % W + W) % W, gy = H * (0.18 + hash(i + 3) * 0.15) + Math.sin(t * 3 + i) * 4; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(gx - 7, gy - 2 + Math.sin(t * 7 + i) * 2); g.lineTo(gx, gy); g.lineTo(gx + 7, gy - 2 + Math.sin(t * 7 + i) * 2); g.stroke(); }
    for (let i = 0; i < 44; i++) { const k = (hash(i) + t * 0.5) % 1, y = hz + (H - hz) * k * k; g.fillStyle = `rgba(255,255,255,${0.35 + 0.35 * k})`; g.fillRect(hash(i + 2) * W, y, 4 + k * 30, 1 + k * 2); }
    if (!weak) for (let i = 0; i < 14; i++) { const k = (hash(i + 60) + t * 0.35) % 1, y = hz + (H - hz) * 0.12 * (1 + k * 3); g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(hash(i + 61) * W, y, 3 + k * 4, 1.5); } // sun glints
    g.save(); g.translate(Math.round(m.x), Math.round(m.y));
    const bow = Math.sin(t * 2) * 4;
    g.fillStyle = "#f4f4f4"; g.beginPath(); g.moveTo(W / 2, H * 0.62 + bow); g.lineTo(W * 0.95, H + 8); g.lineTo(W * 0.05, H + 8); g.fill();
    g.fillStyle = lin(g, 0, H * 0.66, 0, H, [[0, "#d83a3a"], [1, "#8a1a22"]]); g.beginPath(); g.moveTo(W / 2, H * 0.66 + bow); g.lineTo(W * 0.9, H + 8); g.lineTo(W * 0.1, H + 8); g.fill();
    g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 1; for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(W / 2, H * 0.66 + bow); g.lineTo(W * (0.1 + k * 0.1), H + 8); g.stroke(); } // the deck planks
    // the railing along both sides of the bow, a flagpole at the tip
    g.strokeStyle = "#e8eaf0"; g.lineWidth = Math.max(2, u * 2.4);
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + sd * W * 0.012, H * 0.6 + bow); g.lineTo(W / 2 + sd * W * 0.43, H * 0.9); g.stroke(); for (let k = 0; k < 6; k++) { const f = 0.06 + k * 0.17; const px = W / 2 + sd * W * (0.012 + f * 0.42), py = H * (0.6 + f * 0.3) + bow * (1 - f); g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + H * (0.035 + f * 0.09)); g.stroke(); } }
    g.fillStyle = "#e8eaf0"; g.fillRect(W / 2 - 1.5, H * 0.5 + bow, 3, H * 0.12);
    g.fillStyle = TC[fx]; g.beginPath(); g.moveTo(W / 2 + 2, H * 0.5 + bow); g.quadraticCurveTo(W / 2 + W * 0.05, H * 0.5 + bow + Math.sin(t * 8) * 4, W / 2 + W * 0.09, H * 0.525 + bow + Math.sin(t * 8 + 1) * 3); g.lineTo(W / 2 + 2, H * 0.55 + bow); g.fill();
    g.fillStyle = "#ff8a2a"; g.beginPath(); g.arc(W * 0.14, H * 0.9, Math.max(8, W * 0.035), 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(W * 0.14, H * 0.9, Math.max(8, W * 0.035), k * Math.PI / 2, k * Math.PI / 2 + 0.7); g.arc(W * 0.14, H * 0.9, Math.max(3, W * 0.015), k * Math.PI / 2 + 0.7, k * Math.PI / 2, true); g.fill(); } // a life ring
    g.restore();
    g.fillStyle = "#ffffff";
    for (let i = 0; i < (weak ? 12 : 24); i++) { const k = (hash(i) + t * 1.4) % 1; for (const sd of [-1, 1]) g.fillRect(W / 2 + sd * (W * 0.1 + k * W * 0.5), H * 0.68 - k * H * 0.12 + k * k * H * 0.25, 3, 3); }
  } else if (fx === 4) {
    // a plane window above the clouds: the shade half down, the wing out there, a seat back below
    const m = motion(t, fx, W, H, u), cx = W / 2, cy = H * 0.48, rx = W * 0.36, ry = H * 0.3;
    sky(g, W, H, "#1a4ab0", "#a8d8ff");
    if (!weak) glow(g, W * 0.7, H * 0.25, W * 0.3, "#ffffff", 0.4);
    for (let layerI = 0; layerI < 2; layerI++) for (let i = 0; i < 9; i++) { const sp = layerI ? 160 : 90; const x = ((hash(i + layerI * 9) * W * 1.5 - t * (sp + i * 6)) % (W * 1.5) + W * 1.5) % (W * 1.5) - W * 0.25; g.fillStyle = layerI ? "#ffffff" : "#dfeeff"; g.beginPath(); g.ellipse(x, H * (0.62 + layerI * 0.12 + hash(i + 1) * 0.22), W * (0.15 + layerI * 0.08), H * (0.035 + layerI * 0.015), 0, 0, Math.PI * 2); g.fill(); }
    // the wing, with flaps, rivets and a blinking nav light
    g.fillStyle = lin(g, 0, H * 0.5, 0, H * 0.66, [[0, "#eef1f6"], [1, "#aab0bc"]]); g.beginPath(); g.moveTo(W * 0.1, H * 0.58); g.lineTo(W * 0.95, H * 0.5); g.lineTo(W * 0.95, H * 0.54); g.lineTo(W * 0.1, H * 0.66); g.fill();
    g.strokeStyle = "rgba(60,70,90,0.45)"; g.lineWidth = 1; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(W * (0.1 + k * 0.17), H * (0.58 - k * 0.016)); g.lineTo(W * (0.1 + k * 0.17), H * (0.66 - k * 0.025)); g.stroke(); }
    const blink = Math.floor(t * 2.2) % 2 === 0;
    g.fillStyle = blink ? "#ff4f4f" : "#7a2a2a"; g.fillRect(W * 0.9, H * 0.47, W * 0.04, H * 0.03); if (blink && !weak) glow(g, W * 0.92, H * 0.485, W * 0.06, "#ff4f4f", 0.5);
    g.save(); g.translate(Math.round(m.x * 0.5), Math.round(m.y * 0.5));
    // the window: a frame around the oval, a recessed bevel, the shade and rivets
    g.fillStyle = lin(g, 0, 0, 0, H, [[0, "#f0ecf4"], [1, "#cfc8d8"]]); g.beginPath(); g.rect(0, 0, W, H); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2, true); g.fill("evenodd");
    g.strokeStyle = "#a8a2b8"; g.lineWidth = Math.max(8, u * 8); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = Math.max(2, u * 2); g.beginPath(); g.ellipse(cx, cy, rx + u * 6, ry + u * 6, 0, Math.PI * 1.05, Math.PI * 1.7); g.stroke();
    g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = lin(g, 0, cy - ry, 0, cy - ry * 0.55, [[0, "#d9d4e2"], [1, "#c4bed2"]]); g.fillRect(cx - rx, cy - ry, rx * 2, ry * 0.45); // the shade
    g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(cx - rx, cy - ry * 0.55, rx * 2, Math.max(2, u * 2)); g.fillStyle = "#b0a9c0"; g.fillRect(cx - rx * 0.06, cy - ry * 0.62, rx * 0.12, ry * 0.12);
    if (!weak) { g.fillStyle = "rgba(255,255,255,0.12)"; g.beginPath(); g.ellipse(cx - rx * 0.4, cy - ry * 0.1, rx * 0.5, ry * 0.18, -0.5, 0, Math.PI * 2); g.fill(); } // glare on the pane
    g.restore();
    g.fillStyle = "#c4bed2"; for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * (rx + u * 18), cy + Math.sin(a) * (ry + u * 18), Math.max(2, u * 2), 0, Math.PI * 2); g.fill(); }
    // the seat back and armrest below
    g.fillStyle = lin(g, 0, H * 0.85, 0, H, [[0, "#3a4a6a"], [1, "#1e2a44"]]); roundRect(g, -W * 0.02, H * 0.86, W * 0.3, H * 0.2, 16); g.fill(); g.fillStyle = "#f4f4fa"; roundRect(g, W * 0.02, H * 0.855, W * 0.2, H * 0.05, 8); g.fill();
    g.fillStyle = "#b6b0c4"; g.fillRect(W * 0.62, H * 0.93, W * 0.4, H * 0.07);
    g.restore();
  } else {
    // a rocket's porthole: stars streaking, the Earth's curve dropping away, the console glowing around it
    const m = motion(t, fx, W, H, u), shake = weak ? 0 : Math.sin(t * 53) * 0.5 * u, cx = W / 2, cy = H * 0.48, pr = Math.min(W, H) * 0.42;
    g.fillStyle = "#020208"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.4 + 0.5 * hash(i + 9)})`; g.fillRect(hash(i + 90) * W, hash(i + 91) * H, 1.5, 1.5); }
    streaks(g, W, H, cx, H * 0.45, t, 5, weak);
    const e0 = H * (0.66 + t * 0.045), R = W * 0.9, ey = e0 + R; // the Earth's limb, dropping away as you climb
    if (!weak) glow(g, cx, e0, W * 0.4, "#5aa8ff", 0.22);
    g.fillStyle = lin(g, 0, e0, 0, e0 + H * 0.4, [[0, "#5aa8ff"], [0.12, "#2a6ae0"], [1, "#0e2a78"]]); g.beginPath(); g.arc(cx, ey, R, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3aa84a"; g.beginPath(); g.ellipse(W * 0.38, e0 + H * 0.1, W * 0.2, H * 0.03, -0.08, 0, Math.PI * 2); g.ellipse(W * 0.64, e0 + H * 0.17, W * 0.12, H * 0.022, 0.1, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,0.55)"; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(W * (0.2 + hash(i) * 0.6), e0 + H * (0.05 + hash(i + 3) * 0.2), W * 0.06, H * 0.008, 0, 0, Math.PI * 2); g.fill(); } // cloud bands
    g.strokeStyle = "rgba(150,215,255,0.85)"; g.lineWidth = Math.max(2, u * 2.4); g.beginPath(); g.arc(cx, ey, R, Math.PI * 1.35, Math.PI * 1.65); g.stroke();
    g.save(); g.translate(Math.round(m.x * 0.4 + shake), Math.round(m.y * 0.4 + shake));
    // the hull around the porthole, riveted, with a console of blinking lights underneath
    g.fillStyle = lin(g, 0, 0, 0, H, [[0, "#7a8094"], [1, "#4a4f60"]]); g.beginPath(); g.rect(-8, -8, W + 16, H + 16); g.arc(cx, cy, pr, 0, Math.PI * 2, true); g.fill("evenodd");
    g.strokeStyle = "#2f3444"; g.lineWidth = Math.max(8, u * 10); g.beginPath(); g.arc(cx, cy, pr, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.25)"; g.lineWidth = Math.max(2, u * 2); g.beginPath(); g.arc(cx, cy, pr + u * 6, Math.PI * 1.1, Math.PI * 1.8); g.stroke();
    g.fillStyle = "#9aa0b4"; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * pr * 1.1, cy + Math.sin(a) * pr * 1.1, Math.max(3, u * 3.4), 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 1; for (const x of [0.06, 0.94]) { g.beginPath(); g.moveTo(W * x, 0); g.lineTo(W * x, H); g.stroke(); } // panel seams
    const py = H * 0.82;
    roundRect(g, W * 0.08, py, W * 0.84, H * 0.15, 8); g.fillStyle = "#14161f"; g.fill(); g.strokeStyle = "rgba(255,255,255,0.15)"; g.lineWidth = 1; g.stroke();
    for (let k = 0; k < 10; k++) { const on = Math.sin(t * (2 + k * 0.7) + k) > -0.3; g.fillStyle = on ? ["#5dff8f", "#ffd23a", "#4fd1ff", "#ff4f6a"][k % 4] : "#2a2e3a"; g.fillRect(W * (0.11 + k * 0.025), py + H * 0.025, W * 0.014, W * 0.014); }
    g.fillStyle = "#020106"; roundRect(g, W * 0.52, py + H * 0.02, W * 0.36, H * 0.11, 5); g.fill();
    lcd(g, String(Math.min(999, Math.floor(60 + t * 190))).padStart(3, "0"), W * 0.8, py + H * 0.032, H * 0.085, TC[fx], { ghost: 0.07 });
    tiny(g, "KM", W * 0.815, py + H * 0.095, Math.max(1.5, u * 1.3), "rgba(196,193,212,0.8)");
    g.restore();
    if (!weak) { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = lin(g, 0, H, 0, H * 0.86, [[0, `rgba(255,140,40,${0.2 + 0.06 * Math.sin(t * 40)})`], [1, "rgba(255,140,40,0)"]]); g.fillRect(0, H * 0.86, W, H * 0.14); g.restore(); } // the engines' glow
  }
};

export { POV, carView, hang, cab, motion, swingAng, lane, streaks, sky, kmhOf, U };

// ===== BOX OFFICE: your car at the drive-in. Drawn over the lot on the full-resolution layer (drivein.js zooms the
// lot towards the big screen and fades your own car out). The screen's glow washes the glass in the rarity colour,
// a popcorn bucket sits on the dash and the drive-in speaker hangs on the window, its cable looping to the dash.
export function driveInCab(g, W, H, t, fx, { lite = false, safeTop = 0, card = false, kmh = null, glowA = 1, car = null } = {}) {
  const u = U(W, H), weak = !!lite, top = H * 0.8;
  carView(g, W, H, t, fx, { lite: weak, safeTop, card, kmh, car, horizon: "#3a2a6a" }, { id: "drivein", tint: "#40305f", mirror: 0.6, hang: (gg, c) => {
    // a little film-reel charm from the mirror
    hang(gg, c.x, c.y, H * 0.07, swingAng(t, 0.09, 2.7), (g3) => {
      const r = Math.max(6, W * 0.017);
      g3.fillStyle = "#1a1424"; g3.beginPath(); g3.arc(0, r * 1.2, r, 0, Math.PI * 2); g3.fill();
      g3.fillStyle = "#d8b878"; for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + t; g3.beginPath(); g3.arc(Math.cos(a) * r * 0.55, r * 1.2 + Math.sin(a) * r * 0.55, r * 0.2, 0, Math.PI * 2); g3.fill(); }
    }, { col: "#d8d2ec", w: 1.2 });
  } });
  // the screen's glow on the glass above the dash, in the rarity colour
  if (!weak && glowA > 0) {
    g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = lin(g, 0, top - H * 0.16, 0, top, [[0, rgba(TC[fx], 0)], [1, rgba(TC[fx], 0.13 * glowA * (0.8 + 0.2 * Math.sin(t * 5)))]]); g.fillRect(0, top - H * 0.16, W, H * 0.16); g.restore();
  }
  // popcorn on the dash, left
  const bx = W * 0.2, bw = W * 0.08, bh = H * 0.085, by = top - H * 0.012;
  g.save(); g.translate(Math.round(Math.sin(t * 6) * 0.4), 0);
  g.fillStyle = "rgba(0,0,0,0.3)"; g.beginPath(); g.ellipse(bx, by + 1, bw * 0.6, H * 0.012, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#fff4cf"; for (let k = 0; k < 11; k++) { const px = bx + (hash(k + 70) - 0.5) * bw * 1.05, py = by - bh - hash(k + 71) * bh * 0.2; g.beginPath(); g.arc(px, py, Math.max(2.5, bw * 0.12), 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#ffd88a"; for (let k = 0; k < 5; k++) g.fillRect(bx + (hash(k + 80) - 0.5) * bw, by - bh * 1.1 - hash(k + 81) * bh * 0.12, Math.max(2, bw * 0.08), Math.max(2, bw * 0.08));
  g.beginPath(); g.moveTo(bx - bw * 0.55, by - bh); g.lineTo(bx + bw * 0.55, by - bh); g.lineTo(bx + bw * 0.4, by); g.lineTo(bx - bw * 0.4, by); g.closePath(); g.clip();
  g.fillStyle = "#f4f4f4"; g.fillRect(bx - bw, by - bh, bw * 2, bh);
  g.fillStyle = "#d8303a"; for (let k = -3; k <= 3; k++) g.fillRect(bx + k * bw * 0.28 - bw * 0.07, by - bh, bw * 0.14, bh);
  g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(bx + bw * 0.2, by - bh, bw, bh);
  g.restore();
  // the drive-in speaker hung on the window, its cable coiling to the dash
  const sx = W * 0.84, sy = top - H * 0.11, sw = W * 0.06, sh = H * 0.085;
  g.strokeStyle = "#0a0814"; g.lineWidth = Math.max(2, u * 2.2); g.beginPath(); g.moveTo(sx + sw * 0.5, sy + sh); g.bezierCurveTo(sx + sw * 0.8, sy + sh + H * 0.07, sx - sw * 0.9, sy + sh + H * 0.01, sx - sw * 0.2, top + H * 0.03); g.stroke();
  g.fillStyle = "#15111f"; g.fillRect(sx + sw * 0.4, sy - H * 0.02, sw * 0.2, H * 0.02); // the hook over the glass
  roundRect(g, sx, sy, sw, sh, 6); g.fillStyle = lin(g, sx, 0, sx + sw, 0, [[0, "#5a5470"], [1, "#2a2538"]]); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 1; g.stroke();
  g.strokeStyle = "#15111f"; g.lineWidth = Math.max(1, u * 1.1); for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(sx + sw * 0.18, sy + sh * (0.2 + k * 0.14)); g.lineTo(sx + sw * 0.82, sy + sh * (0.2 + k * 0.14)); g.stroke(); }
  g.fillStyle = TC[fx]; g.fillRect(sx + sw * 0.4, sy + sh * 0.88, sw * 0.2, Math.max(2, sh * 0.05)); // a tiny light that sings along
}

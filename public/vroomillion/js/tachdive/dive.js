// TACH DIVE: the answer reveal. The camera dives into the gauge, the needle climbs and clicks into each
// rarity band (TURBO and VROOMILLION fake you out at FAST LANE first), the band's name stamps huge, and a
// flash in its colour bursts you out into the boost. One canvas over the stage; main.js says when.
// Timing lives in timing.js (tested); the look of each mode's gauge in skins.js.
import { diveTimeline, needleAt, bandLabels, BAND_LO, BAND_W, povView } from "./timing.js";
import { skinFor } from "./skins.js";
import { sampleFrame, povSlow } from "./cabin.js";

export const TIER_HEX = ["#b9b2d6", "#c9c4d6", "#5dff8f", "#4fd1ff", "#ff4fd8", "#ffd23a"];
const TITLE = "Bungee, 'Space Grotesk', system-ui, sans-serif";
const BODY = "700 1px 'Space Grotesk', system-ui, sans-serif";
const A0 = (135 * Math.PI) / 180, SWEEP = (255 * Math.PI) / 180; // v 0 bottom left, 1.0 near bottom right
const ang = (v) => A0 + v * SWEEP;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeOut = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const reduce = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * k)).join(",")})`; };
const font = (px, fam = TITLE) => `${Math.round(px)}px ${fam}`;
const body = (px) => BODY.replace("1px", Math.round(px) + "px");

// outlined text, so it reads on any background
function inked(g, text, x, y, fill, outline = "#0b0618", w = 3) {
  g.lineJoin = "round"; g.lineWidth = w; g.strokeStyle = outline; g.strokeText(text, x, y);
  g.fillStyle = fill; g.fillText(text, x, y);
}
// text along the dial's arc, centred on angle a (clockwise, upright on the top half)
function arcText(g, text, cx, cy, r, a, px, fill, maxArc = Infinity) {
  g.font = body(px);
  let widths = [...text].map((ch) => g.measureText(ch).width + px * 0.06);
  let total = widths.reduce((s, w) => s + w, 0);
  // shrink to fit its band
  if (total > maxArc * r) { const k = (maxArc * r) / total; px *= k; g.font = body(px); widths = widths.map((w) => w * k); total *= k; }
  const flip = Math.sin(a) > 0.35; // the lower part of the dial: read it the right way up
  let at = a + (flip ? 1 : -1) * (total / r) / 2;
  g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle";
  [...text].forEach((ch, i) => {
    const step = widths[i] / r;
    at += (flip ? -1 : 1) * step / 2;
    g.save(); g.translate(cx + Math.cos(at) * r, cy + Math.sin(at) * r); g.rotate(at + (flip ? -Math.PI / 2 : Math.PI / 2));
    g.fillText(ch, 0, 0); g.restore();
    at += (flip ? -1 : 1) * step / 2;
  });
}

// The gauge: rim, face, the five bands (lit[b] 0..1), labels, ticks, the needle at v, the gear and plate.
// It's two halves so a small, mostly still gauge (the checking tach) can cache the face and redraw only the needle:
// drawFace = everything up to the plate, drawNeedle = the needle, hub, cracks and the glint on the glass.
// Optional: s.gearPop (scale of the gear number, 1 = none), s.plateA (the plate's opacity, 1 = solid).
export function drawGauge(g, cx, cy, R, s) {
  drawFace(g, cx, cy, R, s);
  drawNeedle(g, cx, cy, R, s);
}

export function drawFace(g, cx, cy, R, s) {
  const sk = s.skin, labels = s.labels;
  g.save();
  // rim and face
  g.fillStyle = sk.rim; g.beginPath(); g.arc(cx, cy, R * 1.1, 0, Math.PI * 2); g.fill();
  g.fillStyle = sk.rim2; g.beginPath(); g.arc(cx, cy, R * 1.04, 0, Math.PI * 2); g.fill();
  g.fillStyle = sk.face; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  sk.decor?.(g, cx, cy, R, s.t);
  // the STALLED stub, then the bands
  const bw = R * 0.13, br = R * 0.86;
  g.lineCap = "butt";
  g.lineWidth = bw; g.strokeStyle = "#2a2440"; g.beginPath(); g.arc(cx, cy, br, ang(0), ang(BAND_LO) - 0.02); g.stroke();
  for (let b = 1; b <= 5; b++) {
    const lo = ang(BAND_LO + (b - 1) * BAND_W) + 0.012, hi = ang(BAND_LO + b * BAND_W) - 0.012;
    let col = TIER_HEX[b];
    if (s.rainbow > 0) col = `hsl(${(s.t * 360 + b * 60) % 360} 100% 62%)`;
    const lit = clamp(s.lit[b] || 0, 0, 1);
    g.strokeStyle = s.rainbow > 0 ? col : mix(sk.face, col, 0.28 + 0.72 * lit);
    g.lineWidth = bw * (1 + 0.25 * lit * (b === s.band ? 1 : 0));
    if (lit > 0 && !s.lite) { g.shadowColor = col; g.shadowBlur = R * 0.12 * lit; }
    g.beginPath(); g.arc(cx, cy, br, lo, hi); g.stroke();
    g.shadowBlur = 0;
  }
  // the redline past VROOMILLION
  g.strokeStyle = "#ff2a3c"; g.lineWidth = bw * 0.45; g.beginPath(); g.arc(cx, cy, br + bw * 0.6, ang(BAND_LO + 4 * BAND_W), ang(1.05)); g.stroke();
  // ticks
  g.strokeStyle = sk.tick; g.lineWidth = Math.max(1, R * 0.012);
  for (let k = 0; k <= 21; k++) {
    const a = ang(k * 0.05), r0 = R * (k % 2 ? 0.74 : 0.7);
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * R * 0.77, cy + Math.sin(a) * R * 0.77); g.stroke();
  }
  // band names round the inside of the arc
  const lpx = clamp(R * 0.085, 9, 20);
  for (let b = 1; b <= 5; b++) {
    const lit = clamp(s.lit[b] || 0, 0, 1);
    arcText(g, labels[b], cx, cy, R * 0.6, ang(BAND_LO + (b - 0.5) * BAND_W), lpx * (1 + 0.15 * (b === s.band ? 1 : 0)), mix("#6d6690", TIER_HEX[b], 0.35 + 0.65 * lit), BAND_W * SWEEP * 0.92);
  }
  // the gear, the scale's name, the plate with the answer in the gap at the bottom
  g.textAlign = "center"; g.textBaseline = "middle";
  const gp = s.gearPop || 1, gy = cy + R * 0.33;
  g.save(); g.translate(cx, gy); g.scale(gp, gp); g.translate(-cx, -gy);
  g.font = font(R * 0.2); inked(g, String(s.gear), cx, gy, s.band ? TIER_HEX[s.band] : sk.ink, "#0b0618", R * 0.03);
  g.restore();
  g.font = body(R * 0.06); g.fillStyle = sk.tick; g.fillText(sk.name, cx, cy + R * 0.48);
  if (s.plate) {
    g.save(); g.globalAlpha *= s.plateA ?? 1;
    g.font = font(clamp(R * 0.085, 9, 20));
    const w = Math.min(R * 1.5, g.measureText(s.plate).width + R * 0.2), h = R * 0.17, py = cy + R * 0.8;
    g.fillStyle = "#f4f0ff"; g.fillRect(cx - w / 2, py - h / 2, w, h);
    g.strokeStyle = "#0b0618"; g.lineWidth = Math.max(2, R * 0.02); g.strokeRect(cx - w / 2, py - h / 2, w, h);
    g.fillStyle = "#0b0618"; g.fillText(s.plate, cx, py + 1, w - R * 0.08);
    g.restore();
  }
  g.restore();
}

export function drawNeedle(g, cx, cy, R, s) {
  const sk = s.skin;
  g.save();
  // the needle
  const a = ang(s.v);
  g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = R * 0.05; g.lineCap = "round";
  g.beginPath(); g.moveTo(cx + 3, cy + 3); g.lineTo(cx + Math.cos(a) * R * 0.82 + 3, cy + Math.sin(a) * R * 0.82 + 3); g.stroke();
  g.strokeStyle = sk.needle; g.lineWidth = R * 0.04;
  g.beginPath(); g.moveTo(cx - Math.cos(a) * R * 0.12, cy - Math.sin(a) * R * 0.12); g.lineTo(cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82); g.stroke();
  g.fillStyle = "#1b1532"; g.beginPath(); g.arc(cx, cy, R * 0.08, 0, Math.PI * 2); g.fill();
  g.fillStyle = sk.needle; g.beginPath(); g.arc(cx, cy, R * 0.045, 0, Math.PI * 2); g.fill();
  // VROOMILLION: the glass cracks from where the needle slammed in
  if (s.cracks) {
    g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = Math.max(1, R * 0.01); g.lineCap = "round";
    for (const c of s.cracks) { g.beginPath(); c.forEach(([x, y], i) => (i ? g.lineTo(cx + x * R, cy + y * R) : g.moveTo(cx + x * R, cy + y * R))); g.stroke(); }
  }
  // a glint across the glass
  g.fillStyle = "rgba(255,255,255,0.06)"; g.beginPath(); g.ellipse(cx - R * 0.3, cy - R * 0.45, R * 0.55, R * 0.16, -0.45, 0, Math.PI * 2); g.fill();
  g.restore();
}

function makeCracks(v) {
  const a = ang(v), out = [];
  const x0 = Math.cos(a) * 0.84, y0 = Math.sin(a) * 0.84;
  for (let k = 0; k < 6; k++) {
    let x = x0, y = y0, d = a + Math.PI + (k - 2.5) * 0.45;
    const pts = [[x, y]];
    for (let j = 0; j < 4; j++) { d += (Math.random() - 0.5) * 0.7; const l = 0.1 + Math.random() * 0.14; x += Math.cos(d) * l; y += Math.sin(d) * l; pts.push([x, y]); }
    out.push(pts);
  }
  return out;
}

// The race overlay's footprint on the stage, in CSS pixels: { top: where the header ends, card: is the question
// card up (2P and online keep it up during the boost) }. First-person views keep their props out of both.
export function hudTop(stageEl) {
  const sb = stageEl.getBoundingClientRect(), hb = document.querySelector("#s-race .race-top")?.getBoundingClientRect();
  const q = document.getElementById("q-card"), qs = q && getComputedStyle(q);
  const card = !!q && q.getBoundingClientRect().height > 0 && qs.visibility !== "hidden" && +qs.opacity > 0.1 && qs.display !== "none";
  return { top: hb?.height && sb.height ? Math.max(0, hb.bottom - sb.top) : 0, card };
}

// stageEl: the race stage. scene: () => the race scene now (calm, lite). lite: () => is this a slow device?
export function makeDive(stageEl, { scene = () => null, lite = () => false } = {}) {
  const cv = document.createElement("canvas");
  cv.className = "td-layer";
  cv.setAttribute("aria-hidden", "true");
  stageEl.appendChild(cv);
  const g = cv.getContext("2d");
  let run = null; // the play in progress
  let povRun = null; // a themed mode's first-person view during the boost
  let lastNow = 0, safeAt = 0, safeTop = 0, cardUp = false; // frame timing for the slow-device check; what the race overlay covers (see overlay)
  let raf = 0;

  function fit() {
    const w = stageEl.clientWidth, h = stageEl.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { W: w, H: h };
  }
  // What the race's own overlay covers at the top of the stage (CSS px): where the header ends, and whether the
  // question card is up too (2P and online keep it up during the boost), so a view keeps its props clear of both.
  function overlay() { return hudTop(stageEl); }
  function clear() { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }

  function frame(now) {
    raf = 0;
    const R0 = run, P = povRun;
    if (!R0 && !P) { clear(); cv.classList.remove("on"); return; }
    const { W, H } = fit();
    clear();
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    // the themed first-person view, under the white-out. It eases in and out (never a pop), watches its own frame
    // time to drop the costly extras on a slow device, and keeps its props below the race header.
    if (P) {
      const e = now - P.t0;
      if (lastNow) sampleFrame(now - lastNow);
      if (!P.alive() || e >= P.dur) povRun = null;
      else {
        if (now - safeAt > 400) { safeAt = now; ({ top: safeTop, card: cardUp } = overlay()); }
        g.save(); g.globalAlpha = povView(e, P.dur);
        P.sk.pov(g, W, H, e / 1000, P.fx, { lite: povSlow() || lite(), safeTop, card: cardUp, kmh: P.kmh, car: P.car });
        g.restore();
      }
    }
    lastNow = P ? now : 0;
    if (R0) {
      const dt = Math.min(0.05, (now - R0.last) / 1000);
      R0.last = now; R0.dt = dt;
      if (!R0.o.alive()) { finish(); return; }
      if (!R0.done) R0.t += dt;
      else R0.flash += dt;
      const { o, tl, fx } = R0;
      const t = Math.min(R0.t, tl.end);
      // the beats, each once (a skip jumps over the clicks, never the stamp or the launch)
      for (const c of tl.clicks) if (!c.fired && t >= c.at) { c.fired = true; if (!R0.skipped) { o.onClick?.(c.band); R0.kick = 0.09; } }
      if (!R0.stamped && t >= tl.stampAt) { R0.stamped = true; R0.stampT = R0.t; o.onStamp?.(); R0.kick = fx >= 4 ? 0.2 : 0.12; if (fx === 5 && !R0.calm) { R0.cracks = makeCracks(needleAt(tl, fx, tl.end)); R0.kick = 0.25; } }
      if (!R0.done && R0.t >= tl.end) { R0.done = true; R0.flash = 0; o.onLaunch?.(); R0.resolve(); }
      draw(R0, t, W, H);
      if (R0.done && R0.flash > 0.24) endRun();
    }
    raf = requestAnimationFrame(frame);
  }
  const kickLoop = () => { cv.classList.add("on"); if (!raf) raf = requestAnimationFrame(frame); };

  // One frame of the dive. Everything that moves eases or springs (band lights, the gear number, the needle's
  // last bit of ring, the stamp, the shake) and runs on elapsed time, so it looks the same at 60 and 120 fps.
  function draw(R0, t, W, H) {
    if (!R0.done) return drawDial(R0, t, W, H, 1);
    // the white-out: a flash in the band's colour that drops away fast, then the boost takes over
    const k = clamp(R0.flash / 0.24, 0, 1);
    if (R0.calm) drawDial(R0, R0.tl.end, W, H, 1 - k); // reduced motion: the dial fades out instead of cutting
    g.fillStyle = mix(TIER_HEX[R0.fx], "#ffffff", 0.55); g.globalAlpha = (1 - k) ** 2 * (R0.calm ? 0.35 : 0.9); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  }

  function drawDial(R0, t, W, H, fade) {
    const { o, tl, fx, calm } = R0, dt = R0.dt, col = TIER_HEX[fx];
    const A = (calm ? clamp(R0.t / 0.15, 0, 1) : 1) * fade;
    // dive in: from the checking tach (or the middle) to a big dial. It starts exactly the tach's size so nothing pops.
    const d = calm ? 1 : easeOut(tl.dive ? R0.t / tl.dive : 1);
    const R1 = Math.min(W * 0.42, H * 0.3), cx1 = W / 2, cy1 = H * 0.46;
    const f = o.from;
    const cx0 = f ? f.x + f.width / 2 : cx1, cy0 = f ? f.y + f.height / 2 : cy1, Rs = f ? Math.max(12, Math.min(f.width, f.height) * 0.42) : R1 * 0.3;
    let cx = cx0 + (cx1 - cx0) * d, cy = cy0 + (cy1 - cy0) * d;
    const R = Rs + (R1 - Rs) * d;
    // a shake: an energy that decays, a fixed wobble (no random jitter), so it never looks different per frame rate
    if (R0.kick > 0.002) {
      if (!calm) { const a = Math.min(0.06, R0.kick * 0.4) * R; cx += Math.sin(R0.t * 83) * a; cy += Math.sin(R0.t * 61 + 1.3) * a * 0.8; }
      R0.kick *= Math.exp(-dt * 14);
    }
    g.globalAlpha = A;
    g.fillStyle = `rgba(6,3,14,${0.62 * d})`; g.fillRect(0, 0, W, H);
    // light spilling from the lit band behind the dial
    let v = needleAt(tl, fx, t, { calm });
    const band = Math.min(fx, Math.max(0, Math.floor((v - BAND_LO) / BAND_W) + 1));
    if (band && !R0.lite) {
      const gr = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2);
      gr.addColorStop(0, mix("#000000", TIER_HEX[band], 0.5).replace("rgb", "rgba").replace(")", ",0.55)")); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    // a band's light eases up (and down) instead of switching
    const want = [0, 0, 0, 0, 0, 0];
    for (let b = 1; b <= 5; b++) if (v >= BAND_LO + (b - 1) * BAND_W) want[b] = b === band ? 1 : 0.55;
    if (R0.stamped) for (let b = 1; b < fx; b++) want[b] = 0.4;
    const ease = Math.min(1, dt * 16);
    for (let b = 1; b <= 5; b++) R0.lit[b] += (want[b] - R0.lit[b]) * ease;
    // the gear number pops each time it changes
    const gear = band ? String(band) : "N";
    if (gear !== R0.gear) { R0.gear = gear; R0.gearAt = R0.t; }
    const gearPop = calm ? 1 : 1 + 0.45 * Math.exp(-(R0.t - R0.gearAt) / 0.07);
    // follow-through: once it arrives the needle rings a little (a slam into the redline bounces back)
    if (!calm) {
      const settle = tl.surge ? tl.surge.at + tl.surge.dur : tl.climbEnd;
      if (t > settle) { const q = t - settle; v += (fx >= 5 ? -0.035 : 0.02) * Math.exp(-9 * q) * Math.sin(24 * q); }
    }
    drawGauge(g, cx, cy, R, { skin: R0.skin, labels: R0.labels, lit: R0.lit, band, v: clamp(v, 0, 1.05), gear, gearPop, plate: o.plate, plateA: calm ? 1 : d, t: R0.t, rainbow: R0.stamped && fx === 5 ? 1 : 0, cracks: R0.cracks, lite: R0.lite });
    // the fake-out: FAST LANE starts to stamp... then it's swept away
    const faking = tl.fake && t >= tl.fake.at && t < tl.surge.at;
    if (faking && !calm) {
      const k = (t - tl.fake.at) / tl.fake.dur;
      g.globalAlpha = A * 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.4));
      stamp(cx, cy, R, 3, "", "", "", 0.85);
    }
    if (R0.stamped) {
      const q = R0.t - R0.stampT;
      // the stamp slams in with a spring (a little under, a little over, settled), a ring shoots out of it
      const sc = calm ? 1 : 1 + 0.7 * Math.exp(-14 * q) * Math.cos(20 * q);
      g.globalAlpha = A * (calm ? clamp(q / 0.14, 0, 1) : clamp(q / 0.05, 0, 1));
      stamp(cx, cy, R, fx, o.title, o.rarity, countUp(o.metres, calm ? 1 : easeOut(q / 0.4)), sc, o.half, o.metres);
      if (!calm && q < 0.45) {
        const rk = q / 0.45;
        g.globalAlpha = A * 0.8 * (1 - rk); g.strokeStyle = col; g.lineWidth = Math.max(2, R * 0.06 * (1 - rk));
        g.beginPath(); g.arc(cx, cy - R * 0.06, R * (0.9 + 1.3 * easeOut(rk)), 0, Math.PI * 2); g.stroke();
      }
      if (!R0.sparked) { R0.sparked = true; if (!calm && !R0.lite) R0.parts = sparks(5 + fx * 5, col); }
      if (R0.parts?.length) {
        for (const p of R0.parts) {
          p.life += dt; p.vy += 2.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          const k = p.life / p.max;
          if (k >= 1) continue;
          const sz = Math.max(2, p.s * R * (1 - k * 0.5));
          g.globalAlpha = A * (1 - k); g.fillStyle = p.c; g.fillRect(cx + p.x * R - sz / 2, cy + p.y * R - sz / 2, sz, sz);
        }
        R0.parts = R0.parts.filter((p) => p.life < p.max);
      }
    }
    g.globalAlpha = 1;
  }

  // sparks off the stamp, in dial radii (so they scale with it): out fast, then gravity pulls them down
  function sparks(n, hex) {
    return Array.from({ length: n }, () => {
      const a = Math.random() * Math.PI * 2, sp = 0.7 + Math.random() * 1.5;
      return { x: 0, y: -0.06, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 0.5, life: 0, max: 0.6 + Math.random() * 0.5, s: 0.02 + Math.random() * 0.03, c: Math.random() < 0.3 ? "#ffffff" : hex };
    });
  }
  // "+720 M" counting up from 0 (k 0..1): the digits change, the text keeps its place (stamp() lays it out from the full width)
  function countUp(str, k) {
    const m = /^(\+?)([\d,]+)(.*)$/.exec(str || "");
    if (!m || k >= 1) return str;
    return m[1] + Math.round(parseInt(m[2].replace(/,/g, ""), 10) * k).toLocaleString("en-US") + m[3];
  }

  // the band's name, huge, across the middle of the dial
  function stamp(cx, cy, R, fx, title, rarity, metres, sc = 1, half = false, metresFull = metres) {
    const col = TIER_HEX[fx];
    const text = title || ["", "TRAFFIC JAM", "CRUISING", "FAST LANE", "TURBO", "ONE IN A VROOMILLION"][fx];
    g.save(); g.translate(cx, cy - R * 0.06); g.scale(sc, sc);
    g.textAlign = "center"; g.textBaseline = "middle";
    // fit the width of the dial
    let px = R * 0.3;
    g.font = font(px);
    const maxW = R * 2.1;
    const w = g.measureText(text).width;
    if (w > maxW) { px *= maxW / w; g.font = font(px); }
    const bandH = px * (rarity ? 2.6 : 1.5);
    g.fillStyle = "rgba(11,6,24,0.82)"; g.fillRect(-R * 1.12, -px * 0.85, R * 2.24, bandH);
    g.fillStyle = col; g.fillRect(-R * 1.12, -px * 0.85, R * 2.24, Math.max(2, px * 0.08)); g.fillRect(-R * 1.12, -px * 0.85 + bandH - Math.max(2, px * 0.08), R * 2.24, Math.max(2, px * 0.08));
    inked(g, text, 0, 0, col, "#0b0618", Math.max(3, px * 0.16));
    if (rarity) {
      g.font = body(Math.max(10, px * 0.42));
      g.fillStyle = "#ffffff";
      const line = rarity + (metres ? "  ·  " + metres : ""), full = rarity + (metresFull ? "  ·  " + metresFull : "");
      if (line === full) g.fillText(line, 0, px * 0.95);
      else { g.textAlign = "left"; g.fillText(line, -g.measureText(full).width / 2, px * 0.95); g.textAlign = "center"; } // counting up: pinned to where the full line sits
    }
    if (half) { g.font = body(Math.max(9, px * 0.32)); g.fillStyle = "#ffb3b3"; g.fillText("SAID SECOND · HALF", 0, px * 1.5); }
    g.restore();
  }

  // the dial's over (the first-person view may carry on)
  function endRun() {
    const R0 = run;
    run = null;
    removeEventListener("pointerdown", onTap, true);
    if (R0 && !R0.done) { R0.done = true; R0.resolve(); }
  }
  // everything off, now
  function finish() {
    endRun();
    povRun = null;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clear();
    cv.classList.remove("on");
  }

  function onTap(e) {
    if (!run || performance.now() < run.armed) return;
    if (e.target.closest?.("button, a, input")) return;
    skip();
  }

  // A tap: to the stamp, then to the end of the dial.
  function skip() {
    const R0 = run;
    if (!R0 || R0.done) return;
    R0.skipped = true;
    if (R0.t < R0.tl.stampAt) R0.t = R0.tl.stampAt;
    else R0.t = R0.tl.end;
  }

  // opts: { fx, tier, crazy, answer, title, rarity, metres, half, skin, from, alive, onClick, onStamp, onLaunch }
  function play(opts) {
    finish();
    const sc = scene();
    const calm = !!sc?.calm || reduce();
    const fx = clamp(opts.fx || 1, 1, 5);
    const tl = diveTimeline(fx, { calm });
    return new Promise((resolve) => {
      run = {
        o: { alive: () => true, ...opts, plate: String(opts.answer || "").toUpperCase().slice(0, 22) },
        tl: { ...tl, clicks: tl.clicks.map((c) => ({ ...c })) },
        fx, calm, lite: !!sc?.lite, skin: skinFor(opts.skin), labels: bandLabels(!!opts.crazy),
        t: 0, last: performance.now(), dt: 0, done: false, stamped: false, flash: 0, kick: 0, resolve,
        lit: [0, 0, 0, 0, 0, 0], gear: "N", gearAt: -9, parts: null, sparked: false,
        armed: performance.now() + 250,
      };
      addEventListener("pointerdown", onTap, true);
      kickLoop();
    });
  }

  // A themed mode's first-person view for the boost (durMs), drawn by its skin, fading back out at the end.
  function pov(skinId, durMs, fx, alive = () => true, extra = {}) {
    const sk = skinFor(skinId);
    if (!sk.pov) return;
    povRun = { sk, t0: performance.now(), dur: durMs, fx: clamp(fx || 1, 1, 5), alive, kmh: extra.kmh, car: extra.car };
    kickLoop();
  }
  // a tap skipped the boost: fade the view out now
  function povSkip() { if (povRun) povRun.dur = Math.min(povRun.dur, performance.now() - povRun.t0 + 600); }

  return { play, skip, pov, povSkip, stop: finish, get playing() { return !!run && !run.done; } };
}

// The other player's answers, on a little tach on their HUD card: the needle swings to their band
// (with the same fake-out, quicker), or drops to zero on a stall. hostEl: an empty element to draw in.
export function miniTach(hostEl, { skin = "road" } = {}) {
  const cv = document.createElement("canvas");
  hostEl.appendChild(cv);
  const g = cv.getContext("2d");
  let anim = null, raf = 0, v = 0.06;
  const drawNow = (fx) => {
    const w = hostEl.clientWidth || 30, h = hostEl.clientHeight || 30, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const lit = [0, 0, 0, 0, 0, 0];
    if (fx) for (let b = 1; b <= fx; b++) lit[b] = b === fx ? 1 : 0.5;
    drawGauge(g, w / 2, h / 2, Math.min(w, h) * 0.42, { skin: skinFor(skin), labels: ["", "", "", "", "", ""], lit, band: fx, v, gear: "", plate: "", t: 0, lite: true });
  };
  const step = (now) => {
    raf = 0;
    if (!anim) return;
    const t = ((now - anim.t0) / 1000) / 0.6; // 0.6x the dial's time
    v = anim.fx ? needleAt(anim.tl, anim.fx, Math.min(t, anim.tl.end), { calm: anim.calm }) : Math.max(0, 0.3 - t);
    drawNow(anim.fx);
    if (t < anim.tl.end) raf = requestAnimationFrame(step);
    else anim = null;
  };
  drawNow(0);
  return {
    set(fx) {
      fx = clamp(Math.round(fx) || 0, 0, 5);
      const calm = reduce();
      anim = { fx, t0: performance.now(), calm, tl: diveTimeline(Math.max(1, fx), { calm: true }) };
      if (!fx) anim.tl = { end: 0.4 };
      if (!raf) raf = requestAnimationFrame(step);
    },
    reset() { anim = null; v = 0.06; drawNow(0); },
  };
}

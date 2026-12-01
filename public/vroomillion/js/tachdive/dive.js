// TACH DIVE: the answer reveal. The camera dives into the gauge, the needle climbs and clicks into each
// rarity band (TURBO and VROOMILLION fake you out at FAST LANE first), the band's name stamps huge, and a
// flash in its colour bursts you out into the boost. One canvas over the stage; main.js says when.
// Timing lives in timing.js (tested); the look of each mode's gauge in skins.js.
import { diveTimeline, needleAt, bandLabels, BAND_LO, BAND_W, povAt } from "./timing.js";
import { skinFor } from "./skins.js";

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
export function drawGauge(g, cx, cy, R, s) {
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
  g.font = font(R * 0.2); inked(g, String(s.gear), cx, cy + R * 0.33, s.band ? TIER_HEX[s.band] : sk.ink, "#0b0618", R * 0.03);
  g.font = body(R * 0.06); g.fillStyle = sk.tick; g.fillText(sk.name, cx, cy + R * 0.48);
  if (s.plate) {
    g.font = font(clamp(R * 0.085, 9, 20));
    const w = Math.min(R * 1.5, g.measureText(s.plate).width + R * 0.2), h = R * 0.17, py = cy + R * 0.8;
    g.fillStyle = "#f4f0ff"; g.fillRect(cx - w / 2, py - h / 2, w, h);
    g.strokeStyle = "#0b0618"; g.lineWidth = Math.max(2, R * 0.02); g.strokeRect(cx - w / 2, py - h / 2, w, h);
    g.fillStyle = "#0b0618"; g.fillText(s.plate, cx, py + 1, w - R * 0.08);
  }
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

// stageEl: the race stage. sfx: audio.sfx. scene: () => the race scene now (calm, lite).
export function makeDive(stageEl, { scene = () => null } = {}) {
  const cv = document.createElement("canvas");
  cv.className = "td-layer";
  cv.setAttribute("aria-hidden", "true");
  stageEl.appendChild(cv);
  const g = cv.getContext("2d");
  let run = null; // the play in progress
  let povRun = null; // a themed mode's first-person view during the boost
  let raf = 0;

  function fit() {
    const w = stageEl.clientWidth, h = stageEl.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { W: w, H: h };
  }
  function clear() { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }

  function frame(now) {
    raf = 0;
    const R0 = run, P = povRun;
    if (!R0 && !P) { clear(); cv.classList.remove("on"); return; }
    const { W, H } = fit();
    clear();
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    // the themed first-person view, under the white-out
    if (P) {
      const e = now - P.t0;
      if (!P.alive() || e >= P.dur) povRun = null;
      else { g.save(); g.globalAlpha = povAt(e, P.dur); P.sk.pov(g, W, H, e / 1000, P.fx); g.restore(); }
    }
    if (R0) {
      const dt = Math.min(0.05, (now - R0.last) / 1000);
      R0.last = now;
      if (!R0.o.alive()) { finish(); return; }
      if (!R0.done) R0.t += dt;
      else R0.flash += dt;
      const { o, tl, fx } = R0;
      const t = Math.min(R0.t, tl.end);
      // the beats, each once (a skip jumps over the clicks, never the stamp or the launch)
      for (const c of tl.clicks) if (!c.fired && t >= c.at) { c.fired = true; if (!R0.skipped) { o.onClick?.(c.band); R0.kick = 0.09; } }
      if (!R0.stamped && t >= tl.stampAt) { R0.stamped = true; R0.stampT = R0.t; o.onStamp?.(); if (fx === 5 && !R0.calm) { R0.cracks = makeCracks(needleAt(tl, fx, tl.end)); R0.kick = 0.25; } }
      if (!R0.done && R0.t >= tl.end) { R0.done = true; R0.flash = 0; o.onLaunch?.(); R0.resolve(); }
      draw(R0, t, W, H);
      if (R0.done && R0.flash > 0.24) endRun();
    }
    raf = requestAnimationFrame(frame);
  }
  const kickLoop = () => { cv.classList.add("on"); if (!raf) raf = requestAnimationFrame(frame); };

  function draw(R0, t, W, H) {
    const { o, tl, fx, calm } = R0;
    const col = TIER_HEX[fx];
    if (!R0.done) {
      // dive in: from the checking tach (or the middle) to a big dial
      const d = calm ? 1 : easeOut(tl.dive ? R0.t / tl.dive : 1);
      const R1 = Math.min(W * 0.42, H * 0.3), cx1 = W / 2, cy1 = H * 0.46;
      const f = o.from;
      const cx0 = f ? f.x + f.width / 2 : cx1, cy0 = f ? f.y + f.height / 2 : cy1, Rs = f ? Math.max(12, f.height * 0.55) : R1 * 0.3;
      let cx = cx0 + (cx1 - cx0) * d, cy = cy0 + (cy1 - cy0) * d;
      const R = Rs + (R1 - Rs) * d;
      if (R0.kick > 0 && !calm) { R0.kick -= 1 / 60; cx += (Math.random() - 0.5) * R * 0.05; cy += (Math.random() - 0.5) * R * 0.05; }
      g.globalAlpha = calm ? clamp(R0.t / 0.15, 0, 1) : 1;
      g.fillStyle = `rgba(6,3,14,${0.62 * d})`; g.fillRect(0, 0, W, H);
      // light spilling from the lit band behind the dial
      const v = needleAt(tl, fx, t, { calm });
      const band = Math.min(fx, Math.max(0, Math.floor((v - BAND_LO) / BAND_W) + 1));
      if (band && !R0.lite) {
        const gr = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2);
        gr.addColorStop(0, mix("#000000", TIER_HEX[band], 0.5).replace("rgb", "rgba").replace(")", ",0.55)")); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }
      const lit = [0, 0, 0, 0, 0, 0];
      for (let b = 1; b <= 5; b++) if (v >= BAND_LO + (b - 1) * BAND_W) lit[b] = b === band ? 1 : 0.55;
      if (R0.stamped) for (let b = 1; b < fx; b++) lit[b] = 0.4;
      const faking = tl.fake && t >= tl.fake.at && t < tl.surge.at;
      const gear = band ? String(band) : "N";
      drawGauge(g, cx, cy, R, { skin: R0.skin, labels: R0.labels, lit, band, v, gear, plate: o.plate, t: R0.t, rainbow: R0.stamped && fx === 5 ? 1 : 0, cracks: R0.cracks, lite: R0.lite });
      // the fake-out: FAST LANE starts to stamp... then it's swept away
      if (faking && !calm) {
        const k = (t - tl.fake.at) / tl.fake.dur;
        g.globalAlpha = 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.4));
        stamp(cx, cy, R, 3, "", "", "", 0.85);
        g.globalAlpha = 1;
      }
      if (R0.stamped) {
        const k = clamp((R0.t - R0.stampT) / 0.14, 0, 1);
        const sc = calm ? 1 : 1.7 - 0.7 * easeOut(k);
        g.globalAlpha = calm ? k : 1;
        stamp(cx, cy, R, fx, o.title, o.rarity, o.metres, sc, o.half);
        g.globalAlpha = 1;
      }
      g.globalAlpha = 1;
    } else {
      // the white-out: a flash in the band's colour, fading as the boost takes over
      const k = clamp(R0.flash / 0.24, 0, 1);
      g.fillStyle = mix(col, "#ffffff", 0.55); g.globalAlpha = (1 - k) * (calm ? 0.35 : 0.9); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    }
  }

  // the band's name, huge, across the middle of the dial
  function stamp(cx, cy, R, fx, title, rarity, metres, sc = 1, half = false) {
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
      g.fillText(rarity + (metres ? "  ·  " + metres : ""), 0, px * 0.95);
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
        t: 0, last: performance.now(), done: false, stamped: false, flash: 0, kick: 0, resolve,
        armed: performance.now() + 250,
      };
      addEventListener("pointerdown", onTap, true);
      kickLoop();
    });
  }

  // A themed mode's first-person view for the boost (durMs), drawn by its skin, fading back out at the end.
  function pov(skinId, durMs, fx, alive = () => true) {
    const sk = skinFor(skinId);
    if (!sk.pov) return;
    povRun = { sk, t0: performance.now(), dur: durMs, fx: clamp(fx || 1, 1, 5), alive };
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

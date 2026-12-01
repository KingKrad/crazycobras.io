// TACH DIVE's gauges, one per mode. Every gauge has the same five bands, names and needle (dive.js draws
// those); a skin only dresses the face: its colours, and decor(g, cx, cy, R, t) drawn under the bands.
// pov(g, W, H, t, fx, amt): a themed mode's first-person view during the boost (added per mode).

const ring = (g, cx, cy, r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); };

export const SKINS = {
  // the road: a rev counter
  road: {
    name: "RPM x1000",
    rim: "#2a2440", rim2: "#4a4070", face: "#0e0a1c", tick: "#8f87b8", needle: "#ff3b5c", ink: "#e9e4ff",
    decor(g, cx, cy, R) {
      // a brushed ring and screws round the bezel
      ring(g, cx, cy, R * 0.96, R * 0.02, "#1b1532");
      g.fillStyle = "#4a4070";
      for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2; g.fillRect(cx + Math.cos(a) * R * 1.03 - 2, cy + Math.sin(a) * R * 1.03 - 2, 4, 4); }
    },
  },
};
// WORLD TOUR: a trip meter, with a compass rose in the hub and an odometer strip
SKINS.geo = {
  name: "KM x1000", rim: "#1d4a5c", rim2: "#3f8ea6", face: "#081a24", tick: "#7fc6d8", needle: "#ffb02e", ink: "#e6fbff",
  decor(g, cx, cy, R) {
    g.fillStyle = "rgba(127,198,216,0.18)";
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 - Math.PI / 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.42, cy + Math.sin(a) * R * 0.42); g.lineTo(cx + Math.cos(a + 0.5) * R * 0.1, cy + Math.sin(a + 0.5) * R * 0.1); g.lineTo(cx + Math.cos(a - 0.5) * R * 0.1, cy + Math.sin(a - 0.5) * R * 0.1); g.fill(); }
    g.fillStyle = "#020a0f"; g.fillRect(cx - R * 0.3, cy - R * 0.22, R * 0.6, R * 0.12);
    g.fillStyle = "#7fc6d8"; for (let k = 0; k < 6; k++) g.fillRect(cx - R * 0.28 + k * R * 0.1, cy - R * 0.2, R * 0.07, R * 0.08);
  },
};
// BOX OFFICE: a projector reel, spokes in the hub and film running round the rim
SKINS.film = {
  animated: true, // its reel turns, so the checking tach redraws the whole face each frame
  name: "REEL", rim: "#3a2a12", rim2: "#8a6a2a", face: "#140d05", tick: "#d8b878", needle: "#ff3b5c", ink: "#fff1d0",
  decor(g, cx, cy, R, t = 0) {
    g.fillStyle = "#0a0602";
    for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2 + t * 0.4; g.fillRect(cx + Math.cos(a) * R * 1.07 - R * 0.025, cy + Math.sin(a) * R * 1.07 - R * 0.025, R * 0.05, R * 0.05); }
    g.fillStyle = "rgba(216,184,120,0.14)";
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + t * 0.4; g.beginPath(); g.arc(cx + Math.cos(a) * R * 0.3, cy + Math.sin(a) * R * 0.3, R * 0.12, 0, Math.PI * 2); g.fill(); }
  },
};
// ON TOUR: a VU meter off the mixing desk, cream face and black ink
SKINS.music = {
  name: "VU", rim: "#2b2b2b", rim2: "#5a5a5a", face: "#efe4c4", tick: "#3a3020", needle: "#111111", ink: "#2a2010",
  decor(g, cx, cy, R) {
    g.fillStyle = "rgba(255,200,80,0.22)"; g.beginPath(); g.arc(cx, cy - R * 0.2, R * 0.9, 0, Math.PI * 2); g.fill(); // the backlight
    g.fillStyle = "#3a3020"; g.font = `${Math.round(R * 0.14)}px Bungee, sans-serif`; g.textAlign = "center"; g.fillText("dB", cx, cy - R * 0.2);
  },
};
// STADIUM RUN: a stopwatch, crown button on top, white face
SKINS.sport = {
  name: "LAP", rim: "#8a8f9c", rim2: "#d8dce6", face: "#f7f8fb", tick: "#3a3f52", needle: "#e0202c", ink: "#1a1d2a",
  decor(g, cx, cy, R) {
    g.fillStyle = "#8a8f9c"; g.fillRect(cx - R * 0.12, cy - R * 1.32, R * 0.24, R * 0.2); g.fillRect(cx - R * 0.2, cy - R * 1.38, R * 0.4, R * 0.08);
    g.fillRect(cx + R * 0.75, cy - R * 0.95, R * 0.14, R * 0.14);
  },
};
// CHRISTMAS: Santa's Christmas spirit meter, gold rim, holly in the hub, a candy-stripe redline
SKINS.xmas = {
  name: "HO HO HO", rim: "#7a1020", rim2: "#ffd23a", face: "#0c2a18", tick: "#f4e7c0", needle: "#ffffff", ink: "#fff7e0",
  decor(g, cx, cy, R) {
    for (const [dx, dy, a] of [[-0.12, -0.2, -0.6], [0.12, -0.2, 0.6]]) { g.fillStyle = "#2fa84f"; g.beginPath(); g.ellipse(cx + dx * R, cy + dy * R, R * 0.13, R * 0.06, a, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#e0202c"; for (const dx of [-0.04, 0.04]) { g.beginPath(); g.arc(cx + dx * R, cy - R * 0.14, R * 0.04, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "rgba(255,255,255,0.7)"; for (let k = 0; k < 14; k++) g.fillRect(cx + Math.cos(k * 2.4) * R * (0.3 + (k % 3) * 0.2), cy + Math.sin(k * 2.4) * R * (0.3 + (k % 3) * 0.2), 2, 2); // snow
  },
};

// ---------- the themed first-person views (pov), drawn over the mode's scene during the boost ----------
// g in CSS pixels, W x H the stage, t seconds into the boost, fx the rarity (1..5): rarer = faster.
const TC = ["#b9b2d6", "#c9c4d6", "#5dff8f", "#4fd1ff", "#ff4fd8", "#ffd23a"];
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sky = (g, W, h, top, bot) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, W, h); };
// a road (or a track) running to the horizon, its stripes scrolling at speed
function lane(g, W, H, hz, t, sp, { ground, road, edge, stripe, lanes = 1, wide = 0.75 }) {
  g.fillStyle = ground; g.fillRect(0, hz, W, H - hz);
  g.fillStyle = road; g.beginPath(); g.moveTo(W / 2 - 2, hz); g.lineTo(W / 2 + 2, hz); g.lineTo(W * (0.5 + wide), H); g.lineTo(W * (0.5 - wide), H); g.fill();
  for (let i = 0; i < 26; i++) {
    const z0 = ((i + t * sp) % 26) / 26, z1 = z0 + 0.5 / 26;
    const y0 = hz + (H - hz) * z0 * z0, y1 = hz + (H - hz) * z1 * z1;
    const w0 = W * wide * z0 * z0, w1 = W * wide * z1 * z1;
    for (let l = 1; l <= lanes * 2 - 1; l++) {
      const f = l / (lanes * 2) * 2 - 1;
      g.fillStyle = stripe; g.beginPath();
      g.moveTo(W / 2 + f * w0 - w0 * 0.012, y0); g.lineTo(W / 2 + f * w0 + w0 * 0.012, y0); g.lineTo(W / 2 + f * w1 + w1 * 0.012, y1); g.lineTo(W / 2 + f * w1 - w1 * 0.012, y1); g.fill();
    }
    if (edge && i % 2 === 0) for (const sd of [-1, 1]) { g.fillStyle = edge; g.fillRect(W / 2 + sd * w0 - (sd > 0 ? w0 * 0.05 : 0), y0, w0 * 0.05, Math.max(1, y1 - y0)); }
  }
}
// speed lines rushing past, in the rarity colour
function streaks(g, W, H, cx, cy, t, fx) {
  g.strokeStyle = TC[fx]; g.lineWidth = 1.5; g.globalAlpha *= 0.6;
  for (let i = 0; i < 10 + fx * 8; i++) {
    const a = hash(i) * Math.PI * 2, k = (hash(i + 7) + t * (0.8 + fx * 0.5)) % 1, r0 = 30 + k * Math.max(W, H) * 0.7;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.7); g.lineTo(cx + Math.cos(a) * (r0 + 20 + fx * 12), cy + Math.sin(a) * (r0 + 20 + fx * 12) * 0.7); g.stroke();
  }
  g.globalAlpha /= 0.6;
}
// the inside of a car: pillars, dash, the shift lights lit up to the rarity, the wheel and hands
export function cockpitFrame(g, W, H, { fx = 1, t = 0, tint = "#3a2a5a", bus = false } = {}) {
  g.fillStyle = "#0b0816";
  if (bus) { g.fillRect(0, 0, W, H * 0.08); g.fillRect(0, 0, W * 0.05, H); g.fillRect(W * 0.95, 0, W * 0.05, H); }
  else {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.08, 0); g.lineTo(W * 0.015, H * 0.58); g.lineTo(0, H * 0.6); g.fill();
    g.beginPath(); g.moveTo(W, 0); g.lineTo(W * 0.92, 0); g.lineTo(W * 0.985, H * 0.58); g.lineTo(W, H * 0.6); g.fill();
  }
  const top = H * (bus ? 0.76 : 0.8);
  g.fillStyle = tint; g.beginPath(); g.moveTo(0, top + H * 0.03); g.quadraticCurveTo(W / 2, top - H * 0.06, W, top + H * 0.03); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  const lr = Math.max(3, W * 0.016), gap = lr * 3.2, x0 = W / 2 - gap * 2, ly = top - H * 0.005;
  g.fillStyle = "#05040b"; g.fillRect(x0 - lr * 2, ly - lr * 2, gap * 4 + lr * 4, lr * 4);
  for (let b = 1; b <= 5; b++) { g.fillStyle = b <= fx && (fx < 5 || b < 5 || Math.floor(t * 10) % 2 === 0) ? TC[b] : "#2a2440"; g.fillRect(x0 + (b - 1) * gap - lr, ly - lr, lr * 2, lr * 2); }
  g.save(); g.translate(bus ? W * 0.32 : W / 2, H * 1.04); g.rotate(Math.sin(t * 2.3) * 0.03 * (bus ? 2 : 1));
  const wr = W * (bus ? 0.34 : 0.28), wh = H * (bus ? 0.12 : 0.2);
  g.strokeStyle = "#15121f"; g.lineWidth = Math.max(6, W * 0.035); g.beginPath(); g.ellipse(0, 0, wr, wh, 0, Math.PI, Math.PI * 2); g.stroke();
  g.strokeStyle = "#2f2945"; g.lineWidth = 2; g.beginPath(); g.ellipse(0, -3, wr, wh, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  for (const sd of [-1, 1]) { const hw = W * 0.075, hh = W * 0.065, hx = sd * wr * 0.86, hy = -wh * 0.5; g.fillStyle = "#b98a66"; g.fillRect(hx - hw / 2, hy - hh / 2, hw, hh); g.fillStyle = "#e7b88f"; g.fillRect(hx - hw / 2, hy - hh / 2, hw, hh * 0.72); }
  g.restore();
}

// ON TOUR: the tour bus's big windscreen on the night highway, a city glowing ahead
SKINS.music.pov = (g, W, H, t, fx) => {
  const hz = H * 0.46;
  sky(g, W, hz, "#0a0620", TC[fx] === TC[1] ? "#3a2a6a" : TC[fx]);
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,0.7)"; g.fillRect(hash(i) * W, hash(i + 3) * hz * 0.7, 1.5, 1.5); }
  // the city skyline, lit windows twinkling
  for (let i = 0; i < 22; i++) {
    const bw = W * (0.03 + hash(i + 11) * 0.04), bh = hz * (0.05 + hash(i + 5) * 0.22), bx = W * 0.2 + (i / 22) * W * 0.6;
    g.fillStyle = "#120a26"; g.fillRect(bx, hz - bh, bw, bh);
    g.fillStyle = "#ffd27a"; for (let k = 0; k < 4; k++) if (hash(i * 9 + k + Math.floor(t * 2)) > 0.55) g.fillRect(bx + bw * 0.3, hz - bh + (k + 1) * bh * 0.2, 2, 2);
  }
  lane(g, W, H, hz, t, 1.5 + fx * 0.9, { ground: "#0c0a18", road: "#23203a", edge: "#f4f0ff", stripe: "#ffd23a", lanes: 2, wide: 0.9 });
  streaks(g, W, H, W / 2, hz, t, fx);
  g.fillStyle = "rgba(160,200,255,0.05)"; g.fillRect(0, 0, W, H); // the glass
  cockpitFrame(g, W, H, { fx, t, tint: "#1f1a2e", bus: true });
};
// STADIUM RUN: from the car on the red running track, lanes and the packed stands streaming past
SKINS.sport.pov = (g, W, H, t, fx) => {
  const hz = H * 0.4;
  sky(g, W, hz, "#06081a", "#1b2450");
  // the far stands and floodlights
  g.fillStyle = "#1a1d33"; g.fillRect(0, hz - H * 0.12, W, H * 0.12);
  for (let i = 0; i < 160; i++) { g.fillStyle = ["#ff4fd8", "#ffd23a", "#4fd1ff", "#ffffff", "#5dff8f"][i % 5]; const x = (hash(i) * W + t * 40 * (1 + fx)) % W; g.fillRect(x, hz - H * 0.11 + hash(i + 2) * H * 0.1, 2, 2); }
  for (const fxp of [0.15, 0.85]) { g.fillStyle = "#fffbe0"; g.fillRect(W * fxp - 10, hz - H * 0.22, 20, 8); g.fillStyle = "rgba(255,251,224,0.08)"; g.beginPath(); g.moveTo(W * fxp - 10, hz - H * 0.21); g.lineTo(W * fxp - 80, hz); g.lineTo(W * fxp + 80, hz); g.lineTo(W * fxp + 10, hz - H * 0.21); g.fill(); }
  lane(g, W, H, hz, t, 2 + fx, { ground: "#1f7a3a", road: "#c4402c", edge: null, stripe: "#ffffff", lanes: 3, wide: 1.1 });
  // the crowd rushing by at the sides
  for (let i = 0; i < 30; i++) { const k = (hash(i) + t * (0.6 + fx * 0.3)) % 1, y = hz + (H - hz) * k * k; g.fillStyle = TC[1 + (i % 5)]; for (const sd of [-1, 1]) g.fillRect(W / 2 + sd * (W * 0.55 + k * W * 0.5), y, 3 + k * 10, 3 + k * 10); }
  streaks(g, W, H, W / 2, hz, t, fx);
  cockpitFrame(g, W, H, { fx, t, tint: "#2a1a1a" });
};
// CHRISTMAS: from Santa's seat: the reindeer ahead, Rudolph's nose glowing, rooftops and snow below
SKINS.xmas.pov = (g, W, H, t, fx) => {
  sky(g, W, H, "#050a22", "#1c2c5a");
  g.fillStyle = "#fff6d0"; g.beginPath(); g.arc(W * 0.78, H * 0.16, W * 0.07, 0, Math.PI * 2); g.fill();
  // the northern lights, in the rarity colour
  g.fillStyle = TC[Math.max(2, fx)]; g.globalAlpha *= 0.25; g.beginPath(); g.moveTo(0, H * 0.2);
  for (let x = 0; x <= W; x += 10) g.lineTo(x, H * 0.18 + Math.sin(x * 0.02 + t * 1.5) * H * 0.04);
  for (let x = W; x >= 0; x -= 10) g.lineTo(x, H * 0.28 + Math.sin(x * 0.025 + t) * H * 0.03);
  g.fill(); g.globalAlpha /= 0.25;
  // rooftops far below, scrolling towards you
  for (let i = 0; i < 18; i++) {
    const k = (hash(i) + t * (0.15 + fx * 0.06)) % 1, y = H * 0.55 + k * k * H * 0.4, s = 6 + k * 50, x = W * hash(i + 4);
    g.fillStyle = "#2a1a2a"; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y - s * 0.6); g.lineTo(x + s, y); g.fill();
    g.fillStyle = "#f4f6ff"; g.fillRect(x - s, y - 2, s * 2, 2); g.fillStyle = "#ffd27a"; g.fillRect(x - s * 0.3, y + 1, s * 0.25, s * 0.2);
  }
  // the reindeer team, bobbing, Rudolph in front
  const bob = (k) => Math.sin(t * 9 + k) * H * 0.008;
  for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) {
    const depth = 1 - k * 0.2, x = W / 2 + sd * W * 0.1 * depth, y = H * (0.62 - k * 0.07) + bob(k + sd), s = W * 0.085 * depth;
    g.fillStyle = "#6a4024"; g.fillRect(x - s * 0.5, y - s * 0.4, s, s * 0.6); g.fillRect(x - s * 0.15, y - s * 0.9, s * 0.3, s * 0.5);
    g.strokeStyle = "#c8a070"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - s * 0.1, y - s * 0.9); g.lineTo(x - s * 0.35, y - s * 1.25); g.moveTo(x + s * 0.1, y - s * 0.9); g.lineTo(x + s * 0.35, y - s * 1.25); g.stroke();
  }
  const rx = W / 2, ry = H * 0.33 + bob(9);
  g.fillStyle = "rgba(255,40,40,0.35)"; g.beginPath(); g.arc(rx, ry, W * 0.05 + Math.sin(t * 6) * 3, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ff2a2a"; g.beginPath(); g.arc(rx, ry, W * 0.012, 0, Math.PI * 2); g.fill();
  // the reins and the front of the sleigh
  g.strokeStyle = "#8a1a1a"; g.lineWidth = 3; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + sd * W * 0.1, H * 0.9); g.quadraticCurveTo(W / 2 + sd * W * 0.12, H * 0.7, W / 2 + sd * W * 0.05, H * 0.45); g.stroke(); }
  g.fillStyle = "#b0101e"; g.beginPath(); g.moveTo(0, H * 0.86); g.quadraticCurveTo(W / 2, H * 0.78, W, H * 0.86); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  g.fillStyle = "#ffd23a"; g.beginPath(); g.moveTo(0, H * 0.86); g.quadraticCurveTo(W / 2, H * 0.78, W, H * 0.86); g.lineTo(W, H * 0.875); g.quadraticCurveTo(W / 2, H * 0.795, 0, H * 0.875); g.fill();
  for (const sd of [-1, 1]) { g.fillStyle = "#f4f0ff"; g.fillRect(W / 2 + sd * W * 0.12 - W * 0.04, H * 0.9, W * 0.08, W * 0.06); } // Santa's gloves
  // snow streaming at you
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 50; i++) { const k = (hash(i) + t * (0.5 + fx * 0.2)) % 1, a = hash(i + 1) * Math.PI * 2, r = k * k * W * 0.8; g.fillRect(W / 2 + Math.cos(a) * r, H * 0.4 + Math.sin(a) * r * 0.6, 1 + k * 3, 1 + k * 3); }
};
// WORLD TOUR: whatever the trip takes: a car on the road, a ferry at sea, a plane above the clouds, a rocket
SKINS.geo.pov = (g, W, H, t, fx) => {
  if (fx <= 2) {
    const hz = H * 0.44;
    sky(g, W, hz, "#3a7ad8", "#bfe4ff");
    for (let i = 0; i < 6; i++) { const x = ((hash(i) * W - t * 20) % W + W) % W; g.fillStyle = "#3a8a4a"; g.beginPath(); g.ellipse(x, hz, W * 0.15, H * 0.05, 0, Math.PI, 0); g.fill(); }
    lane(g, W, H, hz, t, 2 + fx, { ground: "#4ea84e", road: "#4a4458", edge: "#ffffff", stripe: "#ffd23a", lanes: 1, wide: 0.7 });
    cockpitFrame(g, W, H, { fx, t, tint: "#2a3a5a" });
  } else if (fx === 3) {
    const hz = H * 0.42;
    sky(g, W, hz, "#2a6ad0", "#cfeaff");
    g.fillStyle = "#1a5a9a"; g.fillRect(0, hz, W, H - hz);
    for (let i = 0; i < 40; i++) { const k = (hash(i) + t * 0.5) % 1, y = hz + (H - hz) * k * k; g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(hash(i + 2) * W, y, 4 + k * 30, 1 + k * 2); }
    // the bow, cutting through, spray off both sides
    g.fillStyle = "#f4f4f4"; g.beginPath(); g.moveTo(W / 2, H * 0.62 + Math.sin(t * 2) * 4); g.lineTo(W * 0.95, H); g.lineTo(W * 0.05, H); g.fill();
    g.fillStyle = "#c83030"; g.beginPath(); g.moveTo(W / 2, H * 0.66 + Math.sin(t * 2) * 4); g.lineTo(W * 0.9, H); g.lineTo(W * 0.1, H); g.fill();
    g.fillStyle = "#ffffff"; for (let i = 0; i < 24; i++) { const k = (hash(i) + t * 1.4) % 1; for (const sd of [-1, 1]) g.fillRect(W / 2 + sd * (W * 0.1 + k * W * 0.5), H * 0.68 - k * H * 0.12 + k * k * H * 0.25, 3, 3); }
  } else if (fx === 4) {
    // a plane window above the clouds, the wing out there
    sky(g, W, H, "#1a4ab0", "#a8d8ff");
    for (let i = 0; i < 14; i++) { const x = ((hash(i) * W * 1.5 - t * (90 + i * 6)) % (W * 1.5) + W * 1.5) % (W * 1.5) - W * 0.25; g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x, H * (0.6 + hash(i + 1) * 0.3), W * 0.2, H * 0.04, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#d8dde6"; g.beginPath(); g.moveTo(W * 0.1, H * 0.58); g.lineTo(W * 0.95, H * 0.5); g.lineTo(W * 0.95, H * 0.54); g.lineTo(W * 0.1, H * 0.64); g.fill();
    g.fillStyle = TC[4]; g.fillRect(W * 0.9, H * 0.47, W * 0.04, H * 0.03);
    g.fillStyle = "#e8e4f0"; g.beginPath(); g.rect(0, 0, W, H); g.ellipse(W / 2, H * 0.48, W * 0.36, H * 0.3, 0, 0, Math.PI * 2, true); g.fill("evenodd");
    g.strokeStyle = "#b8b4c4"; g.lineWidth = 8; g.beginPath(); g.ellipse(W / 2, H * 0.48, W * 0.36, H * 0.3, 0, 0, Math.PI * 2); g.stroke();
  } else {
    // a rocket's porthole: stars streaking, the Earth's curve dropping away
    g.fillStyle = "#020208"; g.fillRect(0, 0, W, H);
    streaks(g, W, H, W / 2, H * 0.45, t, 5);
    g.fillStyle = "#1a5ad0"; g.beginPath(); g.arc(W / 2, H * (0.97 + t * 0.05), W * 0.9, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3aa84a"; g.beginPath(); g.ellipse(W * 0.4, H * (0.84 + t * 0.05), W * 0.2, H * 0.03, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(120,200,255,0.6)"; g.lineWidth = 4; g.beginPath(); g.arc(W / 2, H * (0.97 + t * 0.05), W * 0.9, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.fillStyle = "#6a6f80"; g.beginPath(); g.rect(0, 0, W, H); g.arc(W / 2, H * 0.48, Math.min(W, H) * 0.42, 0, Math.PI * 2, true); g.fill("evenodd");
    g.strokeStyle = "#3a3f50"; g.lineWidth = 10; g.beginPath(); g.arc(W / 2, H * 0.48, Math.min(W, H) * 0.42, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#9aa0b4"; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.arc(W / 2 + Math.cos(a) * Math.min(W, H) * 0.46, H * 0.48 + Math.sin(a) * Math.min(W, H) * 0.46, 4, 0, Math.PI * 2); g.fill(); }
  }
};

export const skinFor = (id) => SKINS[id] || SKINS.road;

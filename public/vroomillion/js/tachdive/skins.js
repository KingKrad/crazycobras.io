// TACH DIVE's gauges, one per mode. Every gauge has the same five bands, names and needle (dive.js draws
// those); a skin only dresses the face: its colours, and decor(g, cx, cy, R, t) drawn under the bands.
// pov(g, W, H, t, fx, o): a themed mode's first-person view during the boost (povs.js).
import { POV } from "./povs.js";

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

// WORD PLAY: a letter tile, cream and wood-brown, with a bonus-square pink needle
SKINS.words = {
  name: "WORDS", rim: "#8a6a3a", rim2: "#f3d9a0", face: "#2a0f3f", tick: "#f3d9a0", needle: "#ff4fd8", ink: "#fff3d6",
  decor(g, cx, cy, R) {
    g.fillStyle = "rgba(243,217,160,0.16)";
    for (let k = 0; k < 3; k++) g.fillRect(cx - R * 0.36 + k * R * 0.26, cy - R * 0.24, R * 0.2, R * 0.2); // a row of blank tiles in the hub
  },
};

for (const id of Object.keys(POV)) SKINS[id].pov = POV[id]; // the themed first-person views

export const skinFor = (id) => SKINS[id] || SKINS.road;

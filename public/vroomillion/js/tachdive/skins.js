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
// the themed modes dress up in Task 5; until then they borrow the road's
for (const id of ["geo", "film", "music", "sport", "xmas"]) SKINS[id] ||= SKINS.road;
export const skinFor = (id) => SKINS[id] || SKINS.road;

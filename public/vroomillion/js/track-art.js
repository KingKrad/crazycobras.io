// The art for each track section (see trackscape.js): skylines, landmarks, roadside objects, sprites and
// ground bits, registered into trackscape.js's tables. Sections without an entry here draw like the base
// zone they resemble (`like`).
import { art, outline, paint, hash, mod, SKYLINES, LANDMARKS, ROADSIDE, OVERHEAD, SPRITE_MAKERS, BIT_MAKERS, SECTION_GROUND, SECTION_MOUNTAINS } from "./trackscape.js";
import { CLOUDINESS, BIRDS, BLIMP, BALLOON } from "./scenery.js";

// ---------- helpers ----------
// fill a rectangle in canvas pixels, at least 1 pixel
const F = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
// things repeated along the skyline with parallax par, every `gap` art pixels: fn(i, x) (x in canvas px)
function strip(s, par, gap, fn) {
  const { W, u } = s;
  const cs = (-s.bgX * par) / u;
  for (let i = Math.floor(cs / gap) - 1; i < Math.floor(cs / gap) + W / u / gap + 2; i++) fn(i, Math.round((i * gap - cs) * u));
}
// a landmark's x on the skyline (it comes round now and then), or null when it's off screen;
// R(x, y, w, h, c) draws in art pixels from there, y measured up from the horizon
function mark(s, g, par = 0.09, wide = 80) {
  const { W, u } = s;
  const span = W * 2.2;
  const x0 = mod(W * 0.72 + s.bgX * par, span) - W * 0.3;
  if (x0 < -wide * u || x0 > W + wide * u) return null;
  const hz = s.horizon;
  return (x, y, w, h, c) => F(g, x0 + x * u, hz - y * u, w * u, h * u, c);
}
// a circle of art pixels around (cx, cy) (y up), radius r, as dots or filled
function ring(R, cx, cy, r, c, n = 24, size = 1) {
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; R(cx + Math.cos(a) * r - size / 2, cy + Math.sin(a) * r + size / 2, size, size, c); }
}
const lamp = { lamp: true }, lampR = { lamp: true, flip: true };
// a continuous railing along both edges of the road (drawn over the road, under the cars): a top rail at
// height h (in road half-widths), a mid rail, and a post every `every` segments
function railing(g, pts, { at = 1.12, h = 0.16, colour = "#e8ecf4", post = "#9aa0ac", every = 2 } = {}) {
  let last = null;
  for (let n = pts.length - 1; n >= 3; n--) {
    const p = pts[n];
    if (!p || p.hidden || p.sw < 0.5) { last = null; continue; }
    const cur = { y: p.sy, sw: p.sw, l: p.sx - p.sw * at, r: p.sx + p.sw * at };
    const th = Math.max(1, p.sw * 0.018);
    if (last) for (const side of ["l", "r"]) {
      for (const k of [1, 0.5]) {
        g.strokeStyle = k === 1 ? colour : post;
        g.lineWidth = th;
        g.beginPath(); g.moveTo(last[side], last.y - last.sw * h * k); g.lineTo(cur[side], cur.y - cur.sw * h * k); g.stroke();
      }
    }
    if (p.i % every === 0) for (const side of ["l", "r"]) F(g, cur[side] - th / 2, cur.y - cur.sw * h, th, cur.sw * h, post);
    last = cur;
  }
}
const BULBS = ["#ff4f5e", "#ffd23a", "#4fd1ff", "#5dff8f", "#ff4fd8"];

// ===================================================================================================
// THE SCRAPYARD: junk alley (base "scrap") -> CRUSHER YARD -> RUST RIDGE
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  // a stack of crushed cars, in four colourings
  S.carStacks = [0, 1, 2, 3].map((k) => outline(paint(18, 16, (g, R) => {
    const cols = ["#8a3a3a", "#3a5a8a", "#6a6a3a", "#5a3a6a", "#3a7a5a", "#9a6a2a", "#4a4a5a"];
    for (let r = 0; r < 4; r++) {
      const c = cols[(k * 3 + r * 2) % cols.length], x = (r % 2) * 1;
      R(x, 12 - r * 4, 17, 4, c);
      R(x + 1, 13 - r * 4, 15, 1, "#00000033");
      R(x + 2 + ((r + k) % 3) * 4, 13 - r * 4, 3, 2, "#9fb4c8"); // a squashed window
      R(x, 12 - r * 4, 17, 1, "#ffffff22");
    }
  })));
  // a crane with a big magnet holding a car
  S.magnetCrane = outline(paint(30, 44, (g, R) => {
    R(4, 4, 3, 40, "#c9a227"); for (let y = 6; y < 44; y += 4) R(4, y, 3, 1, "#8a6a10");
    R(0, 2, 30, 3, "#c9a227"); R(0, 0, 6, 2, "#8a6a10");
    R(24, 5, 1, 12, "#2a2a30");
    R(20, 17, 9, 3, "#3a3a44"); R(21, 20, 7, 1, "#ff3b3b");
    R(19, 22, 11, 5, "#8a3a3a"); R(21, 21, 7, 2, "#9fb4c8");
  }));
  // a forklift
  S.forklift = outline(paint(16, 13, (g, R) => {
    R(2, 4, 9, 6, "#ffb02e"); R(3, 1, 6, 4, "#2a2a30"); R(4, 2, 4, 2, "#9fe3ff");
    R(11, 0, 1, 12, "#5a5a64"); R(12, 10, 4, 1, "#5a5a64");
    R(2, 10, 3, 3, "#1a1a1a"); R(8, 10, 3, 3, "#1a1a1a");
  }));
  // a burning oil drum (its fire flickers between two frames)
  S.fireBarrel = [0, 1].map((f) => outline(paint(8, 14, (g, R) => {
    R(1, 6, 6, 8, "#6a3a22"); R(1, 8, 6, 1, "#3a2010"); R(1, 11, 6, 1, "#3a2010");
    const fl = f ? [[2, 0, 2, 6, "#ff6a2e"], [4, 1, 2, 5, "#ffb02e"], [3, 3, 2, 3, "#fff3a0"]] : [[3, 0, 2, 6, "#ff6a2e"], [2, 2, 2, 4, "#ffb02e"], [4, 3, 2, 3, "#fff3a0"]];
    for (const [x, y, w, h, c] of fl) R(x, y, w, h, c);
  })));
  // a rusty KEEP OUT sign
  S.keepOut = outline(paint(16, 14, (g, R) => {
    R(3, 6, 1, 8, "#5a3a22"); R(12, 6, 1, 8, "#5a3a22");
    R(0, 0, 16, 7, "#c9b38a"); R(1, 1, 14, 5, "#a8402a");
    for (let x = 2; x < 14; x += 2) R(x, 3, 1, 1, "#f4e8d8");
    R(2, 6, 3, 1, "#7a3a22"); R(10, 0, 4, 1, "#7a3a22");
  }));
});
BIT_MAKERS.push((B) => {
  B.bolt = art([".g.", "gGg", ".g."], { g: "#9a9aa4", G: "#5a5a64" });
  B.oil = art([".KKK.", "KKkKK", ".KKK."], { K: "#1a1a22", k: "#3a3a5a" });
  B.rust = art(["R.r", ".Rr", "rR."], { R: "#a8402a", r: "#7a3a22" });
  B.ember = art(["..O", ".o.", "O.."], { O: "#ff6a2e", o: "#ffd23a" });
});
SECTION_GROUND.crusher = ["bolt", "oil", "barrel", "pebble"];
SECTION_GROUND.rustridge = ["rust", "ember", "pebble", "rust"];
SECTION_MOUNTAINS.crusher = [{ par: 0.05, h: 0.16, f: 0.012, jag: 0.3, tone: "#6a5040", mix: 0.5 }];
SECTION_MOUNTAINS.rustridge = [{ par: 0.04, h: 0.3, f: 0.011, jag: 0.8, tone: "#6a2a1a", mix: 0.45 }, { par: 0.1, h: 0.18, f: 0.024, jag: 1, tone: "#4a1a10", mix: 0.6 }];
CLOUDINESS.crusher = 0.3;
CLOUDINESS.rustridge = 0.2;
BIRDS.push("crusher");

SKYLINES.crusher = (s, g, lit, ridge) => {
  const { u, time: t } = s, hz = s.horizon;
  if (!lit) ridge(0.12, "#5a4a3c", 14, 0.02, 4, 0.06);
  // walls of crushed-car cubes
  strip(s, 0.32, 12, (i, x) => {
    if (hash(i + 9) < 0.25) return;
    const rows = 2 + Math.floor(hash(i * 1.7) * 4);
    for (let r = 0; r < rows; r++) {
      if (lit) continue;
      const c = ["#7a3a3a", "#3a4a7a", "#5a5a34", "#4a3a5a", "#3a6a4a", "#8a5a22"][Math.floor(hash(i * 3 + r) * 6)];
      F(g, x + (r % 2) * u, hz - (r + 1) * 4 * u, 11 * u, 4 * u, c);
      F(g, x + (r % 2) * u, hz - (r + 1) * 4 * u, 11 * u, u, "#ffffff22");
    }
  });
  // two tall cranes, their magnets swinging
  for (const [k, par] of [[0, 0.2], [1, 0.26]]) {
    const cx = Math.round(mod(s.W * (0.3 + k * 0.45) - s.bgX * par, s.W + 120 * u) - 60 * u);
    const top = 58 + k * 10;
    if (!lit) {
      F(g, cx, hz - top * u, 3 * u, top * u, "#c9a227");
      F(g, cx - 30 * u, hz - top * u, 46 * u, 3 * u, "#c9a227");
      F(g, cx - 2 * u, hz - (top + 6) * u, 7 * u, 6 * u, "#8a6a10");
    }
    const sw = Math.sin(t * 0.8 + k * 2) * 4;
    const mx = cx - 22 * u + sw * u;
    if (!lit) {
      g.fillStyle = "#2a2a30";
      for (let y = 0; y < 18; y++) g.fillRect(Math.round(cx - 22 * u + (sw * y / 18) * u), Math.round(hz - (top - 3 - y) * u), Math.max(1, u), Math.max(1, u));
      F(g, mx - 5 * u, hz - (top - 21) * u, 10 * u, 3 * u, "#3a3a44");
      F(g, mx - 6 * u, hz - (top - 24) * u, 12 * u, 4 * u, k ? "#3a5a8a" : "#8a3a3a");
    }
    F(g, cx + 0.5 * u, hz - (top + 4) * u, u, u, Math.floor(t * 2 + k) % 2 ? "#ff3b3b" : "#3b0b0b"); // warning light
  }
};
LANDMARKS.crusher = (s, g, lit) => {
  const R = mark(s, g);
  if (!R) return;
  // the big crusher: a press that comes down on a car, with sparks
  const press = Math.max(0, Math.sin(s.time * 1.3)) * 10;
  if (lit) { R(-2, 40, 4, 2, "#ff6a2e"); return; }
  R(-22, 44, 44, 6, "#5a4a3a"); R(-22, 44, 4, 44, "#5a4a3a"); R(18, 44, 4, 44, "#5a4a3a");
  R(-18, 38 - press, 36, 6, "#d9a03a"); for (let x = -16; x < 16; x += 6) R(x, 36 - press, 3, 2, "#2a2a2a");
  R(-16, 14, 32, 14 - press * 0.6, "#8a3a3a"); R(-14, 12, 28, 2, "#9fb4c8");
  R(-24, 2, 48, 2, "#3a3028");
  if (press > 8) for (let k = 0; k < 6; k++) R(-18 + hash(k + Math.floor(s.time * 10)) * 36, 16 + hash(k * 3) * 6, 1, 1, "#ffd23a");
};
ROADSIDE.crusher = (c, T) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (i % 3 === 0) push(p, T.carStacks[Math.floor(hash(i * 1.3) * 4)], side * (1.45 + far * 0.7));
  if (i % 3 === 1 && roll < 0.5) push(p, T.carStacks[Math.floor(hash(i * 2.3) * 4)], -side * (1.6 + far * 0.6));
  if (i % 29 === 0) push(p, T.magnetCrane, (hash(i) < 0.5 ? -1 : 1) * 2.1);
  if (i % 17 === 5) push(p, T.forklift, side * 1.3);
  if (roll > 0.9) push(p, spr.tyres, -side * (1.3 + far));
};
SKYLINES.rustridge = (s, g, lit, ridge) => {
  const { u, time: t } = s, hz = s.horizon;
  if (!lit) {
    ridge(0.15, "#5a2414", 22, 0.018, 8, 0.05);
    ridge(0.35, "#7a3018", 10, 0.04, 4, 0.09);
  }
  // rusted wrecks and a leaning water tower on the ridge, smoke from fires behind it
  strip(s, 0.35, 40, (i, x) => {
    const y = hz - Math.round(12 * u);
    if (hash(i + 3) < 0.5) {
      if (!lit) { F(g, x, y - 4 * u, 14 * u, 4 * u, "#3a1a10"); F(g, x + 3 * u, y - 7 * u, 7 * u, 3 * u, "#3a1a10"); }
    } else if (hash(i + 5) < 0.4) {
      if (!lit) { F(g, x, y - 26 * u, 14 * u, 9 * u, "#3a1a10"); for (const lx of [1, 6, 11]) F(g, x + lx * u, y - 17 * u, u, 17 * u, "#3a1a10"); }
    }
    if (hash(i * 7) < 0.45) {
      // a fire on the ridge, and its smoke
      F(g, x + 20 * u, y - 3 * u, 3 * u, 3 * u, Math.floor(t * 8 + i) % 2 ? "#ff6a2e" : "#ffb02e");
      if (!lit) for (let k = 0; k < 5; k++) {
        const tt = mod(t * 0.2 + k / 5 + hash(i), 1), r = (2 + tt * 8) * u;
        g.globalAlpha *= 1 - tt * 0.8;
        F(g, x + 21 * u - r + Math.sin(k + t) * 3 * u, y - 4 * u - tt * 40 * u - r, r * 2, r * 2, "#3a2a28");
        g.globalAlpha /= 1 - tt * 0.8;
      }
    }
  });
};
LANDMARKS.rustridge = (s, g, lit) => {
  const R = mark(s, g, 0.08, 60);
  if (!R) return;
  // a giant robot made of junk, its eyes glowing
  const eye = Math.floor(s.time * 1.5) % 4 ? "#ff3b1a" : "#ffd23a";
  if (lit) { R(-6, 66, 3, 2, eye); R(3, 66, 3, 2, eye); return; }
  const c = "#2a1410";
  R(-10, 72, 20, 12, c); R(-3, 76, 6, 4, c); // head
  R(-14, 58, 28, 24, c); // body
  R(-22, 56, 8, 26, c); R(14, 56, 8, 26, c); // arms
  R(-12, 34, 9, 34, c); R(3, 34, 9, 34, c); // legs
  R(-6, 66, 3, 2, eye); R(3, 66, 3, 2, eye);
  R(-8, 50, 16, 2, "#6a2a1a"); R(-4, 46, 8, 2, "#6a2a1a");
};
ROADSIDE.rustridge = (c, T) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (i % 7 === 0) push(p, T.fireBarrel[Math.floor(i / 7) % 2], side * (1.3 + far * 0.4), { lamp: true, flip: side > 0 });
  if (roll < 0.22) push(p, spr.wreck, -side * (1.4 + far * 1.4));
  else if (roll < 0.32) push(p, spr.rock, side * (1.5 + far * 1.4));
  if (i % 41 === 0) push(p, T.keepOut, -side * 1.35);
};

// ===================================================================================================
// SLEEPY TOWN: MAIN STREET -> picket fences (base "town") -> COUNTY FAIR
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  // shopfronts: a face, an awning in stripes, a sign, a door and windows; with lit windows for evening
  const shops = [
    ["#d9b28a", "#d9363e", "#f4f4f4", "BAKERY"], ["#8ab4c8", "#2f6fd0", "#f4f4f4", "DINER"], ["#c8a0c8", "#7a3a9a", "#ffd23a", "BOOKS"],
    ["#e8dcc6", "#3a8a4a", "#f4f4f4", "GROCER"], ["#c87a5a", "#ffd23a", "#3a2a22", "BARBER"], ["#9a9ab8", "#d9363e", "#ffd23a", "CINEMA"],
  ];
  S.shops = shops.map(([face, awn, stripe], k) => {
    const draw = (lit) => paint(24, 30, (g, R) => {
      if (!lit) {
        R(0, 4, 24, 26, face); R(0, 4, 24, 2, "#ffffff40"); R(0, 0, 24, 5, k % 2 ? face : "#7a5a4a");
        R(2, 7, 20, 4, "#2a2433"); for (let x = 3; x < 21; x += 3) R(x, 8, 2, 2, stripe); // the sign
        for (let x = 0; x < 24; x += 4) { R(x, 15, 2, 4, awn); R(x + 2, 15, 2, 4, stripe); } // awning
        R(0, 19, 24, 1, "#00000040");
        R(9, 21, 6, 9, "#4a3028"); R(13, 25, 1, 1, "#ffd23a"); // door
      }
      R(2, 21, 6, 6, lit ? "#ffd98a" : "#7ab4d8"); R(16, 21, 6, 6, lit ? "#ffd98a" : "#7ab4d8"); // windows
      if (!lit && k === 4) for (let y = 21; y < 29; y += 2) R(22, y, 2, 1, y % 4 ? "#d9363e" : "#f4f4f4"); // barber's pole
      if (k === 5) for (let x = 2; x < 22; x += 2) R(x, 12, 1, 1, lit ? "#fff3a0" : "#ffd23a"); // the cinema's bulbs
    });
    return { img: outline(draw(false)), lit: (() => { const l = draw(true); const o = document.createElement("canvas"); o.width = l.width + 2; o.height = l.height + 2; o.getContext("2d").drawImage(l, 1, 1); return o; })() };
  });
  // the one traffic light (it's always green)
  S.trafficLight = outline(paint(7, 26, (g, R) => {
    R(3, 9, 1, 17, "#3a3a44"); R(1, 0, 5, 11, "#2a2a30");
    R(2, 1, 3, 3, "#3a1010"); R(2, 4, 3, 3, "#3a3010"); R(2, 7, 3, 3, "#5dff8f");
  }));
  S.bench = outline(paint(12, 6, (g, R) => { R(0, 0, 12, 2, "#8a5a3a"); R(0, 3, 12, 1, "#8a5a3a"); R(1, 4, 1, 2, "#3a3a44"); R(10, 4, 1, 2, "#3a3a44"); }));
  S.mailbox = outline(paint(6, 10, (g, R) => { R(0, 0, 6, 5, "#2f5fb0"); R(0, 0, 6, 1, "#5a8ad8"); R(1, 2, 4, 1, "#1a2a5a"); R(2, 5, 2, 5, "#3a3a44"); }));
  // the fair: striped stalls (lit at night), a carousel, hay bales and a pole of bunting
  S.stalls = [["#d9363e", "#f4f4f4"], ["#2f6fd0", "#ffd23a"], ["#3a8a4a", "#f4f4f4"], ["#7a3a9a", "#ffd23a"]].map(([a, b], k) => {
    const draw = (lit) => paint(20, 18, (g, R) => {
      if (!lit) {
        for (let x = 0; x < 20; x += 4) { R(x, 0, 2, 5, a); R(x + 2, 0, 2, 5, b); }
        R(0, 5, 20, 1, "#00000050"); R(1, 6, 18, 8, "#6a4a32"); R(0, 14, 20, 4, a); R(3, 8, 14, 5, "#2a1a14");
        for (let x = 4; x < 16; x += 3) R(x, 11, 2, 2, BULBS[(x + k) % 5]); // prizes on the shelf
      }
      for (let x = 1; x < 20; x += 3) R(x, 5, 1, 1, lit ? "#fff3a0" : "#ffd23a"); // bulbs under the roof
    });
    const l = draw(true), o = document.createElement("canvas"); o.width = l.width + 2; o.height = l.height + 2; o.getContext("2d").drawImage(l, 1, 1);
    return { img: outline(draw(false)), lit: o };
  });
  S.carousel = outline(paint(26, 24, (g, R) => {
    R(12, 0, 2, 3, "#ffd23a");
    for (let x = 0; x < 26; x += 4) { R(x, 3, 2, 5, "#d9363e"); R(x + 2, 3, 2, 5, "#f4f4f4"); }
    R(0, 8, 26, 1, "#ffd23a"); for (let x = 2; x < 26; x += 6) R(x, 9, 1, 11, "#ffd23a");
    R(1, 13, 5, 4, "#f4f4f4"); R(8, 15, 5, 4, "#ffd23a"); R(15, 13, 5, 4, "#4fd1ff"); R(20, 15, 5, 4, "#ff4fd8");
    R(0, 20, 26, 4, "#7a3a9a"); R(0, 20, 26, 1, "#ffd23a");
  }));
  S.hay = outline(paint(10, 6, (g, R) => { R(0, 0, 10, 6, "#e0c060"); R(0, 2, 10, 1, "#b89a40"); R(3, 0, 1, 6, "#c8a848"); R(7, 0, 1, 6, "#c8a848"); }));
  S.bunting = outline(paint(4, 30, (g, R) => { R(1, 0, 1, 30, "#f4f4f4"); for (let y = 2; y < 12; y += 3) R(2, y, 2, 2, BULBS[y % 5]); }));
});
BIT_MAKERS.push((B) => {
  B.ticket = art(["YYYY", "Y.YY"], { Y: "#ffd23a" });
  B.popcorn = art([".W.", "WWW", "RWR", "RWR"], { W: "#fff6d0", R: "#d9363e" });
  B.manhole = art([".KKK.", "KkKkK", ".KKK."], { K: "#3a3a44", k: "#5a5a64" });
});
SECTION_GROUND.mainstreet = ["hydrant", "manhole", "planter"];
SECTION_GROUND.fair = ["tuft", "ticket", "popcorn", "flowers"];
SECTION_MOUNTAINS.mainstreet = [{ par: 0.04, h: 0.16, f: 0.008, jag: 0, tone: "#4a8a5a", mix: 0.4 }];
SECTION_MOUNTAINS.fair = [{ par: 0.04, h: 0.14, f: 0.009, jag: 0, tone: "#3a5a4a", mix: 0.45 }];
CLOUDINESS.mainstreet = 0.8;
CLOUDINESS.fair = 0.4;
BIRDS.push("mainstreet", "fair");
BALLOON.push("fair");

SKYLINES.mainstreet = (s, g, lit, ridge) => {
  const { u } = s, hz = s.horizon;
  if (!lit) ridge(0.18, "#4f8a45", 9, 0.015, 3, 0.04);
  // the rest of town: two-storey fronts with pitched roofs, chimneys and trees between
  strip(s, 0.42, 13, (i, x) => {
    const h = Math.round((10 + hash(i * 1.3) * 9) * u), w = Math.round(11 * u);
    if (hash(i + 21) < 0.2) {
      if (!lit) { F(g, x + 4 * u, hz - 6 * u, 2 * u, 6 * u, "#5a3a22"); F(g, x, hz - 14 * u, 10 * u, 9 * u, "#3f7a35"); }
      return;
    }
    if (!lit) {
      F(g, x, hz - h, w, h + 2, ["#e8dcc6", "#d6c7a8", "#c8a0a0", "#a8c0d0", "#e0d0a0"][Math.floor(hash(i) * 5)]);
      F(g, x - u, hz - h - 3 * u, w + 2 * u, 3 * u, ["#9a3a2a", "#5a4a6a", "#3a5a4a"][Math.floor(hash(i * 2) * 3)]);
      if (hash(i * 4) > 0.5) F(g, x + 7 * u, hz - h - 6 * u, 2 * u, 4 * u, "#7a4a3a");
    }
    for (const wy of [4, 9]) if (wy < h / u - 2) for (const wx of [2, 7]) if (lit ? hash(i * 9 + wy + wx) > 0.5 : true) F(g, x + wx * u, hz - h + wy * u, 2 * u, 2 * u, lit ? "#ffd98a" : "#5a7a9a");
  });
};
LANDMARKS.mainstreet = (s, g, lit) => {
  const R = mark(s, g);
  if (!R) return;
  // the town hall's clock tower (its hands go round)
  if (lit) { R(-4, 52, 8, 8, "#fff3c0"); return; }
  R(-16, 22, 32, 22, "#e8dcc6"); R(-18, 24, 36, 3, "#9a3a2a"); for (let x = -12; x < 14; x += 6) R(x, 16, 3, 10, "#a8c0d0");
  R(-6, 60, 12, 38, "#e8dcc6"); R(-8, 64, 16, 4, "#9a3a2a"); R(-3, 74, 6, 10, "#9a3a2a"); R(-1, 78, 2, 4, "#ffd23a");
  R(-4, 52, 8, 8, "#f4f4f4");
  const a = s.time * 0.5, b = s.time * 0.04;
  for (let k = 1; k < 4; k++) R(Math.cos(a) * k - 0.5, 48 + Math.sin(a) * k, 1, 1, "#2a2433");
  for (let k = 1; k < 3; k++) R(Math.cos(b) * k - 0.5, 48 + Math.sin(b) * k, 1, 1, "#d9363e");
};
ROADSIDE.mainstreet = (c, T) => {
  const { i, p, push, side, far } = c;
  // a row of shops down both sides, close to the road
  if (i % 3 === 0) { const b = T.shops[Math.floor(hash(i * 1.9) * 6)]; push(p, b.img, -(1.75 + far * 0.15), { lit: b.lit }); }
  if (i % 3 === 1) { const b = T.shops[Math.floor(hash(i * 2.7) * 6)]; push(p, b.img, 1.75 + hash(i * 3.3) * 0.15, { lit: b.lit }); }
  if (i % 6 === 2) { push(p, c.spr.lamp, -1.2, lamp); push(p, c.spr.lamp, 1.2, lampR); }
  if (i % 47 === 11) push(p, T.trafficLight, 1.22);
  if (i % 11 === 4) push(p, T.bench, side * 1.32);
  if (i % 19 === 8) push(p, T.mailbox, -side * 1.25);
};
SKYLINES.fair = (s, g, lit, ridge) => {
  const { u, time: t } = s, hz = s.horizon;
  if (!lit) ridge(0.16, "#3a6a3a", 7, 0.02, 3, 0.05);
  // big-top tents in stripes, with flags
  strip(s, 0.3, 30, (i, x) => {
    if (hash(i + 2) < 0.35) return;
    const w = (16 + hash(i) * 8) * u, h = (10 + hash(i * 3) * 6) * u, c = hash(i * 5) < 0.5 ? "#d9363e" : "#2f6fd0";
    if (!lit) {
      for (let k = 0; k < h; k += u) {
        const ww = w * (k / h) * 0.9 + w * 0.1;
        F(g, x + (w - ww) / 2, hz - h + k, ww, u, Math.floor(k / (2 * u)) % 2 ? c : "#f4f4f4");
      }
      F(g, x + w / 2, hz - h - 5 * u, u, 5 * u, "#3a3a44");
      F(g, x + w / 2 + u, hz - h - 5 * u, 3 * u, 2 * u, "#ffd23a");
    }
    // a string of bulbs from tent to tent
    for (let k = 0; k < 8; k++) F(g, x + w + k * 2 * u, hz - (8 - Math.abs(k - 3.5) * 0.6) * u, u, u, BULBS[(k + i + Math.floor(t * 3)) % 5]);
  });
  // the drop tower: a cab falls, then climbs back
  const dx = Math.round(mod(s.W * 0.2 - s.bgX * 0.22, s.W + 60 * u) - 30 * u);
  const ph = mod(t * 0.25, 1), cab = ph < 0.8 ? 4 + (ph / 0.8) * 42 : 46 - ((ph - 0.8) / 0.2) * 42;
  if (!lit) { F(g, dx, hz - 52 * u, 3 * u, 52 * u, "#c9ced6"); F(g, dx - 3 * u, hz - (cab + 4) * u, 9 * u, 4 * u, "#d9363e"); }
  F(g, dx + u, hz - 53 * u, u, u, "#ff3b3b");
};
LANDMARKS.fair = (s, g, lit) => {
  const R = mark(s, g, 0.09, 60);
  if (!R) return;
  // the big ferris wheel, turning, with its cars lit up
  const a0 = s.time * 0.25;
  if (!lit) {
    R(-14, 36, 2, 36, "#c9ced6"); R(12, 36, 2, 36, "#c9ced6"); R(-16, 2, 32, 2, "#8a8a94");
    for (let k = 0; k < 8; k++) { const a = a0 + (k / 8) * Math.PI * 2; for (let r = 4; r < 30; r += 3) R(Math.cos(a) * r, 40 + Math.sin(a) * r, 1, 1, "#c9ced6"); }
    ring(R, 0, 40, 30, "#e8ecf4", 48);
  }
  for (let k = 0; k < 12; k++) {
    const a = a0 + (k / 12) * Math.PI * 2;
    R(Math.cos(a) * 30 - 2, 40 + Math.sin(a) * 30 - 1, 4, 4, BULBS[k % 5]);
  }
  R(-2, 42, 4, 4, "#ffd23a");
};
ROADSIDE.fair = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (i % 4 === 0) { const b = T.stalls[Math.floor(hash(i * 1.7) * 4)]; push(p, b.img, side * (1.6 + far * 0.4), { lit: b.lit }); }
  if (i % 31 === 7) push(p, T.carousel, -side * 2);
  if (i % 9 === 3) { push(p, T.bunting, -1.22, { neon: true }); push(p, T.bunting, 1.22, { neon: true, flip: true }); }
  if (roll > 0.85) push(p, T.hay, -side * (1.35 + far * 0.8));
};

// ===================================================================================================
// BEACH BOARDWALK: the boardwalk (base "beach") -> lighthouse point (base "coast") -> THE PIER
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  S.booths = [["#ff4fd8", "#4fd1ff", "HOOPS"], ["#ffd23a", "#d9363e", "DUCKS"], ["#5dff8f", "#7a3a9a", "CANDY"]].map(([a, b], k) => {
    const draw = (lit) => paint(18, 20, (g, R) => {
      if (!lit) {
        R(0, 2, 18, 4, a); for (let x = 0; x < 18; x += 3) R(x, 6, 2, 2, b);
        R(1, 8, 16, 9, "#6a4a32"); R(3, 9, 12, 6, "#2a1a24"); R(0, 17, 18, 3, b);
        if (k === 2) { R(6, 10, 3, 3, "#ffb3d8"); R(10, 10, 3, 3, "#9fe3ff"); }
        else for (let x = 4; x < 14; x += 3) R(x, 12, 2, 2, BULBS[(x + k) % 5]);
      }
      for (let x = 0; x < 18; x += 2) R(x, 1, 1, 1, lit ? "#fff3a0" : "#ffd23a");
    });
    const l = draw(true), o = document.createElement("canvas"); o.width = l.width + 2; o.height = l.height + 2; o.getContext("2d").drawImage(l, 1, 1);
    return { img: outline(draw(false)), lit: o };
  });
  S.rail = outline(paint(16, 6, (g, R) => { R(0, 0, 16, 1, "#e8dcc6"); R(0, 3, 16, 1, "#e8dcc6"); for (let x = 0; x < 16; x += 5) R(x, 0, 1, 6, "#c9b38a"); }));
  S.bulbLamp = outline(paint(5, 22, (g, R) => { R(2, 4, 1, 18, "#e8dcc6"); R(0, 0, 5, 4, "#ffd23a"); R(1, 1, 3, 2, "#fff6c0"); }));
  S.gull = outline(paint(8, 5, (g, R) => { R(0, 1, 3, 1, "#f4f4f4"); R(5, 1, 3, 1, "#f4f4f4"); R(3, 2, 2, 2, "#f4f4f4"); R(4, 3, 1, 1, "#ffb02e"); R(2, 4, 4, 1, "#c9ced6"); }));
});
BIT_MAKERS.push((B) => { B.plank = art(["WWWWWW", "w..w.."], { W: "#c9a878", w: "#8a6a4a" }); B.rope = art([".rr.", "r..r", ".rr."], { r: "#e8d8a8" }); });
SECTION_GROUND.pier = ["plank", "rope", "shell"];
SECTION_MOUNTAINS.pier = [{ par: 0.03, h: 0.08, f: 0.005, jag: 0, tone: "#4a3a6a", mix: 0.4, islands: true }];
CLOUDINESS.pier = 0.5;
BIRDS.push("pier");

SKYLINES.pier = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (!lit) {
    // the sea, with the sunset on it
    F(g, 0, hz - 6 * u, W, 6 * u + 2, "#5a3a7a");
    for (let k = 0; k < 14; k++) F(g, mod(k * 47 * u - s.bgX * 0.2 + t * 6 * u, W), hz - (1 + (k % 5)) * u, (6 + (k % 3) * 4) * u, u, "#ffb35c");
  }
  // a wooden roller coaster all along the horizon, with a train riding it
  const track = (wx) => 10 + Math.abs(Math.sin(wx * 0.05)) * 18 + Math.sin(wx * 0.013) * 6;
  const off = -s.bgX * 0.3 / u;
  for (let x = 0; x < W; x += u) {
    const wx = x / u - off, h = track(wx);
    if (!lit) {
      F(g, x, hz - (h + 6) * u, u, 2 * u, "#e8dcc6");
      if (Math.round(wx) % 6 === 0) F(g, x, hz - (h + 4) * u, u, (h + 4) * u, "#a8876a");
      if (Math.round(wx) % 12 === 3) for (let y = 4; y < h; y += 6) F(g, x, hz - (h - y) * u, 6 * u, u, "#a8876a");
    } else if (Math.round(wx) % 8 === 0) F(g, x, hz - (h + 7) * u, u, u, BULBS[Math.round(wx / 8) % 5]);
  }
  const head = mod(t * 60, W / u + 40) - 20;
  for (let k = 0; k < 4; k++) { const x = head - k * 5, h = track(x - off); F(g, x * u, hz - (h + 10) * u, 4 * u, 3 * u, ["#d9363e", "#ffd23a", "#2f6fd0", "#5dff8f"][k]); }
};
LANDMARKS.pier = (s, g, lit) => {
  const R = mark(s, g, 0.09, 50);
  if (!R) return;
  // the coaster's big loop
  if (!lit) { R(-26, 4, 52, 3, "#a8876a"); R(-24, 42, 2, 38, "#a8876a"); R(22, 42, 2, 38, "#a8876a"); }
  ring(R, 0, 30, 20, lit ? "#ff4fd8" : "#e8dcc6", 56, lit ? 1 : 2);
  if (lit) return;
  const a = s.time * 1.8;
  R(Math.cos(a) * 20 - 2, 30 + Math.sin(a) * 20, 4, 3, "#d9363e");
};
OVERHEAD.pier = (s, g, pts) => railing(g, pts, { colour: "#f4ecd8", post: "#a8876a", every: 3 });
ROADSIDE.pier = (c, T) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (i % 5 === 1) { const b = T.booths[Math.floor(hash(i * 1.7) * 3)]; push(p, b.img, side * (1.55 + far * 0.3), { lit: b.lit }); }
  if (i % 6 === 3) { push(p, T.bulbLamp, -1.3, lamp); push(p, T.bulbLamp, 1.3, lampR); }
  if (roll > 0.93) push(p, T.gull, side * (1.25 + far));
  if (i % 37 === 0) push(p, spr.umbrella, -side * 2.2);
};

// ===================================================================================================
// BIG CITY: downtown (base "city") -> THE BRIDGE -> neon square (base "neon")
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  S.barrier = outline(paint(16, 5, (g, R) => { R(0, 0, 16, 2, "#c9ced6"); R(0, 0, 16, 1, "#f4f4f4"); for (let x = 1; x < 16; x += 5) R(x, 2, 2, 3, "#7a808c"); }));
  S.boat = outline(paint(18, 8, (g, R) => { R(2, 4, 14, 3, "#f4f4f4"); R(0, 6, 18, 2, "#2a3a5a"); R(5, 1, 7, 3, "#e8ecf4"); R(6, 2, 2, 1, "#7ab4d8"); R(9, 2, 2, 1, "#7ab4d8"); }));
});
SECTION_GROUND.bridge = [];
CLOUDINESS.bridge = 0.4;
BLIMP.push("bridge");

SKYLINES.bridge = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  // the river reaching to the far bank, lights rippling on it
  if (!lit) F(g, 0, hz - 6 * u, W, 6 * u + 2, "#1a2a4a");
  // the far bank's skyline, every window a light at dusk
  strip(s, 0.18, 9, (i, x) => {
    if (hash(i + 44) < 0.15) return;
    const h = Math.round((8 + hash(i * 1.9) * (hash(i * 0.3) > 0.8 ? 50 : 26)) * u), w = Math.round(7 * u), y0 = hz - 6 * u - h;
    if (!lit) { F(g, x, y0, w, h, ["#1e2448", "#242a52", "#1a1f40"][Math.floor(hash(i) * 3)]); if (h > 40 * u) F(g, x + 3 * u, y0 - 6 * u, u, 6 * u, "#1e2448"); }
    for (let wy = 2 * u; wy < h - u; wy += 3 * u) for (let wx = u; wx < w - u; wx += 2 * u) if (hash(i * 31 + wy * 3 + wx) > (lit ? 0.5 : 0.75)) F(g, x + wx, y0 + wy, u, u, hash(i + wy) > 0.3 ? "#ffd98a" : "#9fe3ff");
    // its reflection in the river
    if (lit && hash(i * 5) > 0.4) for (let k = 0; k < 3; k++) F(g, x + (1 + k * 2) * u + Math.sin(t * 2 + i + k) * u, hz - (4 - k) * u, u, u, "#ffd98a");
  });
};
LANDMARKS.bridge = () => {}; // the bridge itself is the show (OVERHEAD)
ROADSIDE.bridge = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (i % 4 === 0) { push(p, c.spr.lamp, -1.22, lamp); push(p, c.spr.lamp, 1.22, lampR); }
  if (roll > 0.96) push(p, T.boat, side * (2.4 + far * 2));
};
// the suspension bridge: towers every 64 segments, the main cables sagging between them, hangers down to
// the deck, and lights along the cables
OVERHEAD.bridge = (s, g, pts) => {
  railing(g, pts, { colour: "#c9ced6", post: "#7a808c", every: 2, h: 0.12 });
  const PERIOD = 40;
  let last = null;
  for (let n = pts.length - 1; n >= 3; n--) {
    const p = pts[n];
    if (!p || p.hidden || p.sw < 1) { last = null; continue; }
    const ph = mod(p.i, PERIOD) / PERIOD; // 0 at a tower
    const lift = p.sw * (0.5 + 1.3 * (2 * ph - 1) * (2 * ph - 1));
    const cur = { l: p.sx - p.sw * 1.22, r: p.sx + p.sw * 1.22, y: p.sy - lift, sy: p.sy, sw: p.sw };
    if (mod(p.i, PERIOD) === 0) {
      // a tower: two legs and a crossbeam, above the cables
      const legW = Math.max(1, p.sw * 0.08), top = p.sy - p.sw * 2;
      F(g, cur.l - legW / 2, top, legW, p.sy - top, "#b8343c");
      F(g, cur.r - legW / 2, top, legW, p.sy - top, "#b8343c");
      F(g, cur.l, top + p.sw * 0.25, cur.r - cur.l, Math.max(1, p.sw * 0.07), "#9a2a32");
      F(g, cur.l, top + p.sw * 0.9, cur.r - cur.l, Math.max(1, p.sw * 0.05), "#9a2a32");
      F(g, cur.l - legW / 2, top - legW, legW, legW, "#ff3b3b");
      F(g, cur.r - legW / 2, top - legW, legW, legW, "#ff3b3b");
    }
    if (last) {
      const th = Math.max(1, p.sw * 0.025);
      for (const side of ["l", "r"]) {
        g.strokeStyle = "#c9343c";
        g.lineWidth = th;
        g.beginPath(); g.moveTo(last[side], last.y); g.lineTo(cur[side], cur.y); g.stroke();
      }
      if (p.i % 3 === 0) for (const side of ["l", "r"]) F(g, cur[side], cur.y, Math.max(1, th * 0.6), cur.sy - cur.y, "#8a2a30");
      if (p.i % 6 === 0 && s.tod?.lamps > 0.3) for (const side of ["l", "r"]) F(g, cur[side] - th, cur.y - th, th * 2, th * 2, "#fff3a0");
    }
    last = cur;
  }
};

// over the road, between two consecutive road points a (near) and b (far): a quad from x offsets (in
// road half-widths) and heights (in half-widths above the road), filled with colour
function band(g, a, b, x1, x2, y1, y2, colour) {
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(a.sx + a.sw * x1, a.sy - a.sw * y1);
  g.lineTo(a.sx + a.sw * x2, a.sy - a.sw * y2);
  g.lineTo(b.sx + b.sw * x2, b.sy - b.sw * y2);
  g.lineTo(b.sx + b.sw * x1, b.sy - b.sw * y1);
  g.closePath();
  g.fill();
}
// the road points from far to near in pairs (near a, far b), skipping hidden ones
function pairs(pts, fn) {
  for (let n = pts.length - 1; n >= 3; n--) {
    const b = pts[n], a = pts[n - 1];
    if (!a || !b || a.hidden || b.hidden || b.sw < 0.3) continue;
    fn(a, b, n);
  }
}

// ===================================================================================================
// MONACO HARBOUR: the harbour (base "monaco") -> THE TUNNEL -> CASINO SQUARE
// ===================================================================================================
SECTION_GROUND.tunnel = [];
CLOUDINESS.tunnel = 0;
SKYLINES.tunnel = () => {}; // inside the tunnel there's no skyline
LANDMARKS.tunnel = () => {};
ROADSIDE.tunnel = () => {};
// the tunnel: walls and a ceiling closing over the road, orange lights streaming overhead, and the exit
// glowing at the far end
OVERHEAD.tunnel = (s, g, pts) => {
  const far = pts.filter((p) => p && !p.hidden && p.sw >= 0.3).pop();
  if (!far) return;
  // everything above the far end of the tunnel is its ceiling and walls
  const top = far.sy - far.sw * 1.6;
  g.fillStyle = "#1a1714";
  g.fillRect(0, 0, s.W, Math.max(0, Math.round(top)));
  g.fillRect(0, 0, Math.round(far.sx - far.sw * 1.25), Math.round(far.sy));
  g.fillRect(Math.round(far.sx + far.sw * 1.25), 0, s.W, Math.round(far.sy));
  // the way out: a glow at the end of the tunnel
  g.fillStyle = "#ffe8b0";
  g.fillRect(Math.round(far.sx - far.sw * 1.25), Math.round(top), Math.max(2, Math.round(far.sw * 2.5)), Math.max(2, Math.round(far.sw * 1.6)));
  pairs(pts, (a, b) => {
    const dark = Math.floor(b.i / 2) % 2, W0 = 1.25, H0 = 1.6;
    band(g, a, b, -W0, -W0, 0, H0, dark ? "#4a423a" : "#544a40"); // left wall
    band(g, a, b, W0, W0, 0, H0, dark ? "#4a423a" : "#544a40"); // right wall
    band(g, a, b, -W0, W0, H0, H0, dark ? "#2e2924" : "#36302a"); // ceiling
    // a stripe of tiles along each wall, and the lights
    for (const x of [-W0, W0]) band(g, a, b, x, x, 0.3, 0.45, dark ? "#d9b25a" : "#c9a24a");
    if (b.i % 4 === 0) {
      band(g, a, b, -0.15, 0.15, H0, H0, "#ffb040");
      for (const x of [-W0, W0]) band(g, a, b, x, x, 1.05, 1.15, "#ffd88a");
    }
  });
};

SPRITE_MAKERS.push((S) => {
  // the casino's arcades: cream stone, arched windows lit gold at night
  S.casinoFronts = [0, 1, 2].map((k) => {
    const draw = (lit) => paint(26, 34, (g, R) => {
      if (!lit) {
        R(0, 4, 26, 30, ["#ece0c8", "#e8d4b0", "#f2e8d4"][k]); R(0, 2, 26, 3, "#d8ccb0"); R(0, 0, 26, 2, "#7aa0a0");
        for (let x = 1; x < 26; x += 6) R(x, 4, 2, 30, "#d8ccb0"); // pillars
        R(0, 33, 26, 1, "#a89878");
      }
      for (let x = 4; x < 24; x += 6) for (const y of [8, 20]) {
        if (!lit) { R(x, y + 1, 3, 7, "#3a4a5a"); R(x + 1, y, 1, 1, "#3a4a5a"); }
        else if ((x + y + k) % 3) R(x + 1, y + 3, 1, 3, "#e8a850"); // some windows lit, softly
      }
    });
    const l = draw(true), o = document.createElement("canvas"); o.width = l.width + 2; o.height = l.height + 2; o.getContext("2d").drawImage(l, 1, 1);
    return { img: outline(draw(false)), lit: o };
  });
  S.fountain = outline(paint(20, 18, (g, R) => {
    R(0, 13, 20, 5, "#d8ccb0"); R(1, 12, 18, 2, "#7ab4d8"); R(8, 6, 4, 7, "#d8ccb0"); R(6, 5, 8, 2, "#d8ccb0");
    R(9, 0, 2, 5, "#bfe6ff"); R(5, 2, 1, 5, "#bfe6ff"); R(14, 2, 1, 5, "#bfe6ff"); R(4, 7, 1, 5, "#9fd8ff"); R(15, 7, 1, 5, "#9fd8ff");
  }));
  S.flowerbed = outline(paint(16, 5, (g, R) => { R(0, 2, 16, 3, "#2e7a34"); for (let x = 1; x < 16; x += 2) R(x, 1 + (x % 3 ? 0 : 1), 1, 1, ["#ff4f5e", "#ffd23a", "#ff4fd8"][x % 3]); }));
});
SECTION_GROUND.casino = ["planter", "flowers"];
CLOUDINESS.casino = 0.2;
SECTION_MOUNTAINS.casino = [{ par: 0.04, h: 0.3, f: 0.009, jag: 0.4, tone: "#1a1a30", mix: 0.6 }];
SKYLINES.casino = (s, g, lit, ridge) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (!lit) ridge(0.15, "#1c2034", 26, 0.012, 6, 0.03);
  // the town climbing the hill at night: every window lit
  strip(s, 0.3, 8, (i, x) => {
    const h = Math.round((8 + hash(i * 2.1) * 18) * u), y0 = hz - Math.round((4 + hash(i * 0.7) * 10) * u) - h;
    if (!lit) F(g, x, y0, 6 * u, h + 14 * u, hash(i) > 0.5 ? "#2a2a40" : "#33304a");
    for (let wy = 2 * u; wy < h; wy += 3 * u) if (hash(i * 13 + wy) > (lit ? 0.35 : 0.6)) F(g, x + 2 * u, y0 + wy, u, u, "#ffe9a8");
  });
  // fireworks over the harbour now and then
  for (let k = 0; k < 2; k++) {
    const ph = mod(t * 0.35 + k * 0.5, 1);
    if (ph > 0.55) continue;
    const fx = mod(k * 0.43 * W + Math.floor(t * 0.35 + k * 0.5) * 97 * u, W), fy = hz - (40 + k * 12) * u, r = ph * 30 * u;
    const c = BULBS[(Math.floor(t * 0.35 + k * 0.5) + k) % 5];
    g.globalAlpha *= 1 - ph / 0.55;
    for (let a = 0; a < 12; a++) F(g, fx + Math.cos(a * 0.52) * r, fy + Math.sin(a * 0.52) * r, u, u, c);
    g.globalAlpha /= 1 - ph / 0.55 || 1;
  }
};
LANDMARKS.casino = (s, g, lit) => {
  const R = mark(s, g, 0.1, 50);
  if (!R) return;
  // the casino: two towers, a green dome, lit up
  if (lit) { for (let x = -18; x < 20; x += 6) R(x, 22, 2, 6, "#ffd98a"); R(-1, 46, 2, 2, "#fff3a0"); return; }
  R(-26, 30, 52, 30, "#ece0c8"); R(-28, 32, 56, 3, "#d8ccb0");
  R(-26, 44, 8, 14, "#e8d4b0"); R(18, 44, 8, 14, "#e8d4b0"); R(-24, 48, 4, 4, "#7aa0a0"); R(20, 48, 4, 4, "#7aa0a0");
  R(-10, 42, 20, 12, "#7aa0a0"); R(-6, 46, 12, 4, "#8ab8b0"); R(-1, 50, 2, 4, "#d9b25a");
  for (let x = -18; x < 20; x += 6) R(x, 22, 2, 6, "#3a4a5a");
};
ROADSIDE.casino = (c, T) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (i % 4 === 0) { const b = T.casinoFronts[Math.floor(hash(i * 1.9) * 3)]; push(p, b.img, -(1.85 + far * 0.3), { lit: b.lit }); }
  if (i % 4 === 2) { const b = T.casinoFronts[Math.floor(hash(i * 2.9) * 3)]; push(p, b.img, 1.85 + hash(i * 6.1) * 0.3, { lit: b.lit }); }
  if (i % 6 === 1) { push(p, spr.goldLamp, -1.22, lamp); push(p, spr.goldLamp, 1.22, lampR); }
  if (i % 23 === 9) push(p, T.fountain, side * 1.55);
  if (roll < 0.25) push(p, spr.palm, side * (1.38 + far * 0.2));
  if (i % 5 === 3) push(p, T.flowerbed, -side * 1.3);
};

// ===================================================================================================
// DESERT CANYON: mesa road (base "desert") -> SLOT CANYON -> GHOST TOWN
// ===================================================================================================
SECTION_GROUND.slot = ["pebble", "shrub", "skull"];
CLOUDINESS.slot = 0.1;
SKYLINES.slot = (s, g, lit, ridge) => { if (!lit) { ridge(0.1, "#b0603a", 30, 0.02, 10, 0.05); ridge(0.25, "#c0703a", 18, 0.04, 6, 0.08); } };
LANDMARKS.slot = () => {};
ROADSIDE.slot = (c) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (roll < 0.12) push(p, spr.rock, side * (1.25 + far * 0.1));
  else if (roll > 0.94) push(p, spr.cactus, side * 1.3);
};
// the slot canyon: tall striped walls of red rock either side, light falling in from the top
OVERHEAD.slot = (s, g, pts) => {
  const STRATA = ["#b0502e", "#c8683a", "#9a4428", "#d8804a", "#a84a2c", "#e0985a"];
  pairs(pts, (a, b) => {
    const wob = (i) => 0.08 * Math.sin(i * 0.37) + 0.05 * Math.sin(i * 1.3);
    for (const side of [-1, 1]) {
      const x1 = side * (1.22 + wob(b.i) * 0.5), x2 = side * 7;
      // the wall in layers, each a band of the rock's colour, shaded where it faces away
      const hs = [0, 0.7, 1.5, 2.4, 3.3, 4.4, 6];
      for (let k = 0; k < hs.length - 1; k++) {
        const c = STRATA[(k + (side > 0 ? 2 : 0)) % STRATA.length];
        band(g, a, b, x1, x2, hs[k], hs[k + 1], Math.floor(b.i / 3) % 2 ? c : shade(c, side > 0 ? 0.84 : 0.92));
      }
      band(g, a, b, x1, x1 + side * 0.04, 0, 6, "#5a2414"); // the wall's edge by the road
    }
  });
};
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k)); return `rgb(${c.join(",")})`; };

SPRITE_MAKERS.push((S) => {
  // wooden false-fronts: saloon, general store, sheriff, bank
  S.westFronts = [["#8a5a3a", "SALOON"], ["#7a6a4a", "STORE"], ["#6a4a3a", "SHERIFF"], ["#9a7a5a", "BANK"]].map(([wood], k) => {
    const draw = (lit) => paint(24, 30, (g, R) => {
      if (!lit) {
        R(0, 0, 24, 30, wood); for (let x = 0; x < 24; x += 3) R(x, 0, 1, 30, shade(wood, 0.8));
        R(2, 3, 20, 5, "#e8d8b8"); for (let x = 4; x < 20; x += 3) R(x, 5, 2, 1, "#3a2414"); // the painted sign
        R(0, 16, 24, 2, "#5a3a22"); R(0, 18, 24, 1, "#3a2414"); for (const x of [1, 11, 22]) R(x, 18, 1, 12, "#5a3a22"); // porch
        if (k === 0) { R(9, 21, 6, 9, "#3a2414"); R(9, 22, 6, 4, "#5a3a22"); } else R(9, 20, 5, 10, "#3a2414"); // swing doors / door
        if (k === 2) R(18, 9, 3, 3, "#ffd23a"); // the sheriff's star
      }
      R(3, 10, 4, 4, lit ? "#ffb85a" : "#2a2a30"); R(17, 10, 4, 4, lit ? "#ffb85a" : "#2a2a30"); R(3, 21, 4, 4, lit ? "#ffb85a" : "#2a2a30");
    });
    const l = draw(true), o = document.createElement("canvas"); o.width = l.width + 2; o.height = l.height + 2; o.getContext("2d").drawImage(l, 1, 1);
    return { img: outline(draw(false)), lit: o };
  });
  S.tumbleweeds = [0, 1].map((f) => outline(paint(9, 9, (g, R) => {
    const c = "#a8875a";
    for (let k = 0; k < 14; k++) { const a = k * 0.9 + f * 0.4, r = 2 + (k % 3); R(4 + Math.round(Math.cos(a) * r), 4 + Math.round(Math.sin(a) * r), 1, 1, k % 2 ? c : "#8a6a3a"); }
  })));
  S.wanted = outline(paint(10, 16, (g, R) => { R(4, 8, 2, 8, "#5a3a22"); R(0, 0, 10, 9, "#e8d8b8"); R(2, 1, 6, 1, "#3a2414"); R(3, 3, 4, 4, "#8a6a4a"); R(2, 8, 6, 1, "#3a2414"); }));
  S.wagonWheel = outline(paint(10, 10, (g, R) => { for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; R(5 + Math.round(Math.cos(a) * 4), 5 + Math.round(Math.sin(a) * 4), 1, 1, "#6a4a2a"); } R(4, 1, 1, 8, "#6a4a2a"); R(1, 4, 8, 1, "#6a4a2a"); R(4, 4, 2, 2, "#3a2414"); }));
});
SECTION_GROUND.ghost = ["shrub", "skull", "shrub", "pebble"];
CLOUDINESS.ghost = 0.15;
SECTION_MOUNTAINS.ghost = [{ par: 0.04, h: 0.18, f: 0.005, jag: 0, tone: "#6a3a3a", mix: 0.45 }];
SKYLINES.ghost = (s, g, lit, ridge) => {
  const { u, time: t } = s, hz = s.horizon;
  if (!lit) ridge(0.2, "#8a5a40", 6, 0.03, 2, 0.08);
  // flat-topped mesas and an old windmill turning slowly
  strip(s, 0.15, 60, (i, x) => {
    if (hash(i + 8) < 0.4 || lit) return;
    const w = (20 + hash(i) * 20) * u, h = (14 + hash(i * 3) * 14) * u;
    F(g, x, hz - h, w, h + 2, "#7a3a30"); F(g, x - 3 * u, hz - h * 0.4, w + 6 * u, h * 0.4 + 2, "#6a3428");
  });
  const wx = Math.round(mod(s.W * 0.25 - s.bgX * 0.25, s.W + 60 * u) - 30 * u);
  if (!lit) {
    for (const lx of [-3, 3]) F(g, wx + lx * u, hz - 26 * u, u, 26 * u, "#3a2414");
    F(g, wx - 3 * u, hz - 12 * u, 7 * u, u, "#3a2414");
    for (let k = 0; k < 8; k++) { const a = t * 0.6 + (k / 8) * Math.PI * 2; for (let r = 1; r < 9; r++) F(g, wx + Math.cos(a) * r * u, hz - (27 + Math.sin(a) * r) * u, u, u, "#4a3020"); }
  }
};
LANDMARKS.ghost = (s, g, lit) => {
  const R = mark(s, g, 0.09, 40);
  if (!R) return;
  // the old mine's headframe, a lantern on top
  if (lit) { R(-1, 46, 2, 2, "#ffb85a"); return; }
  R(-12, 44, 2, 44, "#4a3020"); R(10, 44, 2, 44, "#4a3020"); R(-12, 44, 24, 2, "#4a3020"); R(-8, 30, 16, 2, "#4a3020");
  for (let y = 4; y < 44; y += 8) { R(-11 + y / 6, y, 22 - y / 3, 1, "#5a3a24"); }
  R(-4, 50, 8, 6, "#5a3a24"); R(-1, 46, 2, 2, "#ffb85a");
  R(-18, 8, 10, 8, "#5a3a24"); R(-16, 4, 4, 4, "#3a2414"); // the shed
};
ROADSIDE.ghost = (c, T) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (i % 4 === 0) { const b = T.westFronts[Math.floor(hash(i * 1.9) * 4)]; push(p, b.img, -(1.7 + far * 0.4), { lit: b.lit }); }
  if (i % 4 === 2 && roll < 0.7) { const b = T.westFronts[Math.floor(hash(i * 2.9) * 4)]; push(p, b.img, 1.7 + hash(i * 6.1) * 0.4, { lit: b.lit }); }
  if (i % 13 === 5) push(p, T.tumbleweeds[Math.floor(c.p.i / 2) % 2], (hash(i) < 0.5 ? -1 : 1) * (0.6 + hash(i * 2) * 0.4)); // across the road
  if (i % 29 === 3) push(p, T.wanted, side * 1.3);
  if (i % 17 === 8) push(p, T.wagonWheel, -side * 1.3);
  if (roll > 0.9) push(p, spr.cactus, side * (1.5 + far));
};

// ===================================================================================================
// MOUNTAIN SUMMIT: pine forest (base "alpine") -> the hairpins (base "summit") -> THE OBSERVATORY
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  S.telescope = outline(paint(12, 14, (g, R) => { R(5, 8, 2, 6, "#5a5a64"); R(2, 12, 8, 2, "#3a3a44"); for (let k = 0; k < 9; k++) R(2 + k, 7 - Math.floor(k / 2), 2, 2, "#c9ced6"); R(10, 2, 2, 2, "#9fe3ff"); }));
  S.miniDome = outline(paint(16, 12, (g, R) => { R(1, 6, 14, 6, "#e8ecf4"); for (let k = 0; k < 6; k++) R(2 + k, 6 - k, 12 - 2 * k, 1, "#f4f6fa"); R(7, 0, 2, 7, "#2a2a3a"); R(6, 9, 4, 3, "#9aa0ac"); }));
  S.snowSign = outline(paint(14, 14, (g, R) => { R(6, 6, 2, 8, "#5a5a64"); R(0, 0, 14, 7, "#2f6fd0"); R(0, 0, 14, 1, "#f4f8ff"); R(2, 3, 10, 1, "#f4f8ff"); }));
});
SECTION_GROUND.observatory = ["drift", "drift", "pebble"];
CLOUDINESS.observatory = 0.2;
SECTION_MOUNTAINS.observatory = [{ par: 0.05, h: 0.46, f: 0.012, jag: 1, snow: true, tone: "#0a1430", mix: 0.5 }, { par: 0.12, h: 0.22, f: 0.024, jag: 0.8, snow: true, tone: "#081028", mix: 0.6 }];
SKYLINES.observatory = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  // the Milky Way, and a shooting star now and then
  if (!lit) {
    for (let k = 0; k < 120; k++) {
      const x = mod(k * 13.7 * u - s.bgX * 0.02, W), y = hz * (0.15 + 0.5 * (x / W)) + (hash(k) - 0.5) * 30 * u;
      F(g, x, y, u, u, hash(k * 3) > 0.5 ? "#c8d8ff" : "#8a9ad8");
    }
    const ph = mod(t * 0.2, 1);
    if (ph < 0.15) { const sx = W * (0.2 + hash(Math.floor(t * 0.2)) * 0.6), sy = hz * 0.2; for (let k = 0; k < 10; k++) F(g, sx + (ph * 400 - k * 3) * u, sy + (ph * 120 - k) * u, u, u, `rgba(255,255,255,${1 - k / 10})`); }
  }
};
LANDMARKS.observatory = (s, g, lit) => {
  const R = mark(s, g, 0.07, 60);
  if (!R) return;
  // three white domes on the peak, the big one open with its telescope, a beam of light up into the sky
  if (lit) { R(-2, 74, 4, 2, "#9fe3ff"); return; }
  for (const [cx, r] of [[-26, 8], [24, 10]]) { R(cx - r, 34, r * 2, 6, "#d8dde6"); for (let k = 0; k < r; k++) R(cx - r + k, 34 + k * 0.8, (r - k) * 2, 1, "#e8ecf4"); }
  R(-16, 44, 32, 12, "#d8dde6");
  for (let k = 0; k < 16; k++) R(-16 + k, 44 + k * 0.9, (16 - k) * 2, 1, "#f4f6fa");
  R(-3, 60, 6, 16, "#1a1a2a"); R(-1, 66, 4, 10, "#5a5a64");
  g.globalAlpha *= 0.25;
  for (let k = 0; k < 30; k++) R(-1 + k * 0.6, 62 + k * 2, 2 + k * 0.3, 2, "#9fe3ff");
  g.globalAlpha /= 0.25;
};
ROADSIDE.observatory = (c, T) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (roll < 0.35) push(p, spr.pine, side * (1.35 + far * 1.9));
  if (i % 14 === 3) push(p, T.telescope, -side * (1.4 + far * 0.4));
  if (i % 33 === 9) push(p, T.miniDome, side * 2);
  if (i % 41 === 20) push(p, T.snowSign, -side * 1.3);
  if (roll > 0.88) push(p, spr.boulder, -side * (1.3 + far));
};

// ===================================================================================================
// THE VOLCANO: BURNT FOREST -> lava fields (base "volcano") -> CRATER RIM
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  S.deadTrees = [0, 1, 2].map((k) => outline(paint(14, 28, (g, R) => {
    const c = "#1e1814";
    R(6, 6, 2, 22, c);
    for (const [y, dx, len] of [[8, -1, 5], [13, 1, 5], [18, -1, 4], [5, 1, 3]].slice(0, 3 + (k % 2))) for (let q = 0; q < len; q++) R(7 + dx * (q + 1), y - Math.floor(q / 2), 1, 1, c);
    if (k === 2) { R(5, 24, 4, 4, c); R(6, 20, 1, 2, "#ff6a2e"); }
    R(7, 26, 1, 1, "#ff6a2e");
  })));
  S.stump = outline(paint(8, 6, (g, R) => { R(1, 1, 6, 5, "#2a2018"); R(1, 0, 6, 1, "#3a2a20"); R(3, 2, 2, 1, "#ff6a2e"); }));
  S.lavaSign = outline(paint(14, 16, (g, R) => { R(6, 8, 2, 8, "#3a3a44"); for (let k = 0; k < 7; k++) R(7 - k, k, 1 + k * 2, 1, "#ffd23a"); R(0, 7, 14, 2, "#ffd23a"); R(6, 2, 2, 3, "#2a2a2a"); R(6, 6, 2, 1, "#2a2a2a"); }));
  // glowing lava rocks and a bubbling pool (lit: their glow at night)
  S.lavaRock = (() => {
    const draw = (lit) => paint(12, 8, (g, R) => { if (!lit) { R(1, 2, 10, 6, "#2a1a16"); R(3, 0, 6, 3, "#3a221c"); } R(3, 4, 2, 2, "#ff6a2e"); R(7, 3, 2, 3, "#ffb02e"); R(5, 6, 3, 1, "#ff3b1a"); });
    const l = draw(true), o = document.createElement("canvas"); o.width = l.width + 2; o.height = l.height + 2; o.getContext("2d").drawImage(l, 1, 1);
    return { img: outline(draw(false)), lit: o };
  })();
  S.spikes = outline(paint(12, 14, (g, R) => { for (const [x, h] of [[1, 9], [4, 14], [8, 11]]) for (let y = 0; y < h; y++) R(x + Math.floor(y / 5), 14 - h + y, Math.max(1, Math.floor(y / 4)), 1, "#140e1e"); R(5, 4, 1, 3, "#5a4a8a"); }));
});
BIT_MAKERS.push((B) => { B.ash = art([".gg.", "gGgg"], { g: "#6a6464", G: "#4a4444" }); B.lavaCrack = art(["O..o.O", ".OoOO.", "..O..."], { O: "#ff3b1a", o: "#ffd23a" }); });
SECTION_GROUND.burnt = ["ash", "ember", "ash", "pebble"];
SECTION_GROUND.crater = ["lavaCrack", "vent", "crack"];
CLOUDINESS.burnt = 0;
CLOUDINESS.crater = 0;
SECTION_MOUNTAINS.burnt = [{ par: 0.05, h: 0.22, f: 0.014, jag: 0.6, tone: "#3a2420", mix: 0.5 }];
SECTION_MOUNTAINS.crater = [{ par: 0.05, h: 0.34, f: 0.02, jag: 1, tone: "#1a0806", mix: 0.75 }];
SKYLINES.burnt = (s, g, lit, ridge) => {
  const { u, time: t } = s, hz = s.horizon;
  // the volcano far away, smoking
  const vx = Math.round(mod(s.W * 0.6 - s.bgX * 0.06, s.W + 200 * u) - 100 * u), vh = 46 * u, vw = vh * 1.5;
  if (!lit) {
    g.fillStyle = "#4a2a22";
    g.beginPath(); g.moveTo(vx - vw, hz + 2); g.lineTo(vx - vw * 0.16, hz - vh); g.lineTo(vx + vw * 0.16, hz - vh); g.lineTo(vx + vw, hz + 2); g.fill();
    for (let k = 0; k < 10; k++) {
      const tt = mod(t * 0.08 + k / 10, 1), r = (5 + tt * 26) * u;
      g.globalAlpha *= 0.55 * (1 - tt);
      F(g, vx - r + Math.sin(k * 3 + t * 0.3) * 10 * u + tt * 30 * u, hz - vh - tt * 70 * u - r, r * 2, r * 1.4, "#5a4a46");
      g.globalAlpha /= 0.55 * (1 - tt) || 1;
    }
  }
  F(g, vx - vw * 0.14, hz - vh, vw * 0.28, 2 * u, "#ff6a2e");
  // a dead forest along the horizon, embers glowing in it
  strip(s, 0.35, 5, (i, x) => {
    if (!lit) { const h = (6 + hash(i) * 12) * u; F(g, x, hz - h, u, h, "#1e1814"); if (hash(i * 3) > 0.5) F(g, x - 2 * u, hz - h * 0.7, 2 * u, u, "#1e1814"); }
    if (hash(i * 7.1) > 0.9) F(g, x, hz - 2 * u, u, u, Math.floor(t * 4 + i) % 3 ? "#ff6a2e" : "#ffd23a");
  });
  if (!lit) ridge(0.5, "#2a2220", 3, 0.08, 1, 0.2);
};
LANDMARKS.burnt = () => {};
ROADSIDE.burnt = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (roll < 0.45) push(p, T.deadTrees[Math.floor(hash(i * 1.3) * 3)], side * (1.35 + far * 1.8));
  if (hash(i * 9.1) < 0.2) push(p, T.deadTrees[Math.floor(hash(i * 4.4) * 3)], -side * (1.5 + hash(i * 2.2) * 1.6));
  else if (roll > 0.85) push(p, T.stump, -side * (1.3 + far));
  if (i % 53 === 7) push(p, T.lavaSign, side * 1.3);
};
SKYLINES.crater = (s, g, lit, ridge) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (!lit) ridge(0.2, "#120604", 24, 0.03, 8, 0.07);
  // lava fountains along the rim, throwing up glowing rocks
  for (let k = 0; k < 4; k++) {
    const fx = mod(k * 0.27 * W - s.bgX * 0.2, W + 40 * u) - 20 * u, base = hz - (20 + hash(k) * 10) * u;
    F(g, fx - 3 * u, base, 6 * u, 3 * u, "#ff6a2e");
    for (let q = 0; q < 10; q++) {
      const ph = mod(t * 0.6 + q / 10 + k * 0.3, 1), vx = (hash(q * 3 + k) - 0.5) * 30, vy = 40 + hash(q + k * 7) * 30;
      F(g, fx + vx * ph * u, base - (vy * ph - 50 * ph * ph) * u, Math.max(1, 1.5 * u), Math.max(1, 1.5 * u), q % 3 ? "#ffb02e" : "#fff3a0");
    }
  }
};
LANDMARKS.crater = (s, g, lit) => {
  const R = mark(s, g, 0.06, 90);
  if (!R) return;
  // the crater erupting: a column of fire and ash
  const pulse = 0.7 + 0.3 * Math.sin(s.time * 3);
  for (let k = 0; k < 14; k++) {
    const w = 6 + k * 2.5, y = 30 + k * 6;
    R(-w / 2 + Math.sin(s.time * 2 + k) * 2, y, w, 6, k < 4 ? (k % 2 ? "#ffd23a" : "#ff6a2e") : lit ? "#00000000" : k < 7 ? "#8a2a14" : "#3a2a28");
  }
  if (!lit) R(-30, 30, 60, 4, "#2a0a06");
  R(-8 * pulse, 32, 16 * pulse, 3, "#fff3a0");
};
ROADSIDE.crater = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (roll < 0.3) push(p, T.lavaRock.img, side * (1.35 + far * 1.5), { lit: T.lavaRock.lit });
  else if (roll < 0.45) push(p, T.spikes, side * (1.4 + far * 1.6));
  if (i % 6 === 0) push(p, T.lavaRock.img, -side * 1.32, { lit: T.lavaRock.lit, lamp: true });
};
// rivers of lava down both sides of the road, pulsing
OVERHEAD.crater = (s, g, pts) => {
  const t = s.time;
  pairs(pts, (a, b) => {
    const glow = 0.5 + 0.5 * Math.sin(b.i * 0.4 - t * 3);
    const c = glow > 0.6 ? "#ffb02e" : glow > 0.3 ? "#ff6a2e" : "#d9301a";
    band(g, a, b, -1.42, -1.2, 0, 0, c);
    band(g, a, b, 1.2, 1.42, 0, 0, c);
  });
};

// a sprite plus its lit version (the glow at night) from one draw(g, R, lit) function
function withLit(w, h, draw) {
  const l = paint(w, h, (g, R) => draw(g, R, true)), o = document.createElement("canvas");
  o.width = l.width + 2; o.height = l.height + 2; o.getContext("2d").drawImage(l, 1, 1);
  return { img: outline(paint(w, h, (g, R) => draw(g, R, false))), lit: o };
}
// a big planet: a disc of art pixels with bands and a shadow side, at (cx, cy) canvas px, radius r px
function planet(g, cx, cy, r, cols, shadow = 0.35, u = 1) {
  for (let y = -r; y <= r; y += u) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
    F(g, cx - half, cy + y, half * 2, u, cols[Math.floor(((y + r) / (2 * r)) * cols.length * 0.999)]);
    F(g, cx + half * (1 - shadow * 2), cy + y, half * shadow * 2, u, "#00000060");
  }
}

// ===================================================================================================
// THE MOON: crater plains (base "moon") -> MOONBASE -> EARTHRISE
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  S.domes = [0, 1].map((k) => withLit(22, 14, (g, R, lit) => {
    if (!lit) { for (let y = 0; y < 11; y++) { const w = Math.round(Math.sqrt(121 - (10 - y) * (10 - y)) * 2); R(11 - w / 2, y, w, 1, y < 3 ? "#e8ecf4" : "#c9ced6"); } R(0, 11, 22, 3, "#8a8a94"); R(8, 8, 6, 6, "#3a3a44"); }
    for (const x of [4, 15]) R(x, 6 + k, 3, 2, lit ? "#9fe3ff" : "#4a6a8a");
    R(10, 9, 2, 2, lit ? "#ffd98a" : "#5a5a64");
  }));
  S.solar = outline(paint(20, 12, (g, R) => { R(9, 6, 2, 6, "#8a8a94"); for (let x = 0; x < 20; x += 5) R(x, 0, 4, 6, "#2a3a8a"); for (let x = 0; x < 20; x += 5) R(x, 2, 4, 1, "#5a7ad8"); }));
  S.antenna = outline(paint(10, 26, (g, R) => { R(4, 6, 2, 20, "#c9ced6"); R(0, 0, 10, 3, "#e8ecf4"); R(1, 3, 8, 2, "#c9ced6"); R(4, 1, 2, 1, "#ff3b3b"); }));
  S.rover = outline(paint(16, 10, (g, R) => { R(2, 3, 12, 4, "#e8ecf4"); R(4, 0, 4, 3, "#c9ced6"); R(10, 1, 1, 2, "#8a8a94"); R(1, 7, 3, 3, "#3a3a44"); R(7, 7, 3, 3, "#3a3a44"); R(12, 7, 3, 3, "#3a3a44"); R(11, 0, 3, 1, "#ffd23a"); }));
  S.astronaut = outline(paint(8, 13, (g, R) => { R(2, 0, 4, 4, "#f4f4f4"); R(3, 1, 2, 2, "#ffb02e"); R(1, 4, 6, 5, "#f4f4f4"); R(0, 3, 1, 3, "#f4f4f4"); R(7, 2, 1, 3, "#f4f4f4"); R(2, 9, 1, 4, "#e8ecf4"); R(5, 9, 1, 4, "#e8ecf4"); R(3, 5, 2, 2, "#4fd1ff"); }));
  S.lander = outline(paint(18, 16, (g, R) => { R(5, 2, 8, 6, "#d9b25a"); R(6, 0, 6, 2, "#c9ced6"); R(7, 3, 2, 2, "#2a2a3a"); R(3, 8, 12, 3, "#c9a227"); for (const x of [2, 15]) { R(x, 10, 1, 5, "#8a8a94"); R(x - 1, 15, 3, 1, "#8a8a94"); } R(9, 11, 1, 5, "#8a8a94"); }));
});
SECTION_GROUND.moonbase = ["pebble", "bolt"];
SECTION_GROUND.earthrise = ["pebble"];
CLOUDINESS.moonbase = 0; CLOUDINESS.earthrise = 0;
SKYLINES.moonbase = (s, g, lit, ridge) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (!lit) ridge(0.2, "#5a5a64", 9, 0.02, 4, 0.06);
  // the base along the horizon: domes, tubes between them, and towers with blinking lights
  strip(s, 0.3, 26, (i, x) => {
    if (hash(i + 4) < 0.3) return;
    const r = (5 + hash(i) * 6) * u;
    if (!lit) {
      for (let y = 0; y < r; y += u) { const w = Math.sqrt(r * r - (r - y) * (r - y)) * 2; F(g, x + r - w / 2, hz - r + y, w, u, y < u * 2 ? "#e8ecf4" : "#b8bcc6"); }
      F(g, x + 2 * r, hz - 3 * u, 26 * u - 2 * r, 2 * u, "#8a8a94");
      if (hash(i * 3) > 0.6) F(g, x + r, hz - (r + 16 * u), u, 16 * u, "#c9ced6");
    }
    F(g, x + r - u, hz - r * 0.5, 2 * u, u, "#9fe3ff");
    if (hash(i * 3) > 0.6) F(g, x + r, hz - (r + 17 * u), u, u, Math.floor(t * 2 + i) % 2 ? "#ff3b3b" : "#3b0b0b");
  });
  // Earth, small and blue, high up
  if (!lit) planet(g, mod(W * 0.8 - s.bgX * 0.04, W), hz * 0.3, Math.round(10 * u), ["#f4f4f4", "#2f6fd0", "#3fae5a", "#2f6fd0", "#f4f4f4"], 0.3, u);
};
LANDMARKS.moonbase = (s, g, lit) => {
  const R = mark(s, g, 0.08, 40);
  if (!R) return;
  // a rocket on its launch tower, steam curling round its base
  if (lit) { R(-1, 70, 2, 2, "#ff3b3b"); return; }
  R(-14, 70, 3, 70, "#8a8a94"); for (let y = 6; y < 70; y += 8) R(-14, y, 8, 1, "#8a8a94");
  R(-4, 60, 8, 50, "#f4f4f4"); R(-4, 66, 8, 6, "#f4f4f4"); R(-2, 72, 4, 6, "#d9363e"); R(-1, 76, 2, 2, "#d9363e");
  R(-7, 16, 3, 10, "#d9363e"); R(4, 16, 3, 10, "#d9363e"); R(-3, 40, 6, 2, "#2f6fd0"); R(-2, 50, 4, 4, "#4fd1ff");
  for (let k = 0; k < 6; k++) { const ph = mod(s.time * 0.4 + k / 6, 1); R(-10 + k * 4 - ph * 6, 6 + ph * 8, 6, 4, "#e8ecf4"); }
};
ROADSIDE.moonbase = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (i % 5 === 0) { const d = T.domes[Math.floor(hash(i) * 2)]; push(p, d.img, side * (1.7 + far * 0.7), { lit: d.lit }); }
  if (i % 4 === 2) push(p, T.solar, -side * (1.5 + far * 0.6));
  if (i % 9 === 4) push(p, T.antenna, side * 1.3, { lamp: true, flip: side > 0 });
  if (i % 23 === 11) push(p, T.rover, -side * 1.3);
  if (i % 37 === 17) push(p, T.astronaut, side * 1.26);
};
SKYLINES.earthrise = (s, g, lit, ridge) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (lit) return;
  // Earth rising, huge, over the ridge: oceans, green land and swirling clouds
  const r = Math.round(Math.min(W, hz) * 0.42), cx = Math.round(mod(W * 0.5 - s.bgX * 0.03, W + 2 * r) - r);
  const rise = Math.min(1, 0.55 + 0.05 * Math.sin(t * 0.05));
  const cy = hz - Math.round(r * rise);
  for (let y = -r; y <= r; y += u) {
    if (cy + y > hz) break;
    const half = Math.floor(Math.sqrt(r * r - y * y));
    F(g, cx - half, cy + y, half * 2, u, "#2a62c0");
    for (let k = 0; k < 3; k++) { const lx = hash(Math.floor((y + r) / (4 * u)) * 3 + k); if (lx > 0.45) F(g, cx - half + half * 2 * hash(k * 7 + Math.floor(y / (6 * u))), cy + y, half * 0.5 * lx, u, "#3fae5a"); }
    if (hash(Math.floor((y + t * 2 * u) / (3 * u))) > 0.7) F(g, cx - half * 0.8, cy + y, half * 1.2, u, "#f4f6ff");
    F(g, cx - half, cy + y, Math.max(u, half * 0.12), u, "#9fd8ff"); // the atmosphere's edge
  }
  ridge(0.25, "#6a6a74", 12, 0.02, 5, 0.06);
  ridge(0.5, "#585862", 4, 0.06, 2, 0.13);
};
LANDMARKS.earthrise = () => {};
ROADSIDE.earthrise = (c, T) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (roll < 0.25) push(p, spr.boulder, side * (1.35 + far * 2));
  if (i % 47 === 13) push(p, T.lander, side * 1.8);
  if (i % 29 === 0) push(p, spr.flag, -side * 1.5);
};

// ===================================================================================================
// NEON SKYWAY: ABOVE THE CLOUDS -> HOLO CITY -> THE STORM
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  S.puffs = [0, 1, 2].map((k) => paint(30, 14, (g, R) => {
    const c = ["#fbe8f2", "#f4d8ea", "#ffe8d8"][k];
    for (const [x, y, r] of [[8, 9, 6], [16, 6, 8], [24, 9, 5], [12, 11, 5]]) for (let yy = -r; yy <= r; yy++) { const w = Math.floor(Math.sqrt(r * r - yy * yy)); R(x - w, y + yy, w * 2, 1, yy > r * 0.4 ? "#e0b8d8" : c); }
  }));
  S.holoBoards = [["#4fd1ff", "#ff4fd8"], ["#5dff8f", "#4fd1ff"], ["#ff4fd8", "#ffd23a"]].map(([a, b], k) => outline(paint(22, 24, (g, R) => {
    R(10, 12, 2, 12, "#2a2a40");
    R(0, 0, 22, 13, "#0a0418"); R(0, 0, 22, 1, a); R(0, 12, 22, 1, a); R(0, 0, 1, 13, a); R(21, 0, 1, 13, a);
    if (k === 0) for (let x = 3; x < 19; x += 4) R(x, 4, 2, 5, b);
    if (k === 1) { R(6, 4, 10, 5, b); R(9, 3, 4, 1, b); }
    if (k === 2) for (let q = 0; q < 6; q++) R(4 + q * 2, 9 - q, 2, 1 + q, b);
  }), "#000000"));
  S.lightPylon = outline(paint(4, 30, (g, R) => { R(1, 4, 2, 26, "#2a2a40"); R(0, 0, 4, 4, "#4fd1ff"); for (let y = 8; y < 28; y += 5) R(1, y, 2, 1, "#ff4fd8"); }));
  S.rod = outline(paint(5, 30, (g, R) => { R(2, 3, 1, 27, "#8a8a94"); R(1, 0, 3, 3, "#ffd23a"); R(0, 26, 5, 4, "#3a3a44"); }));
  S.stormSign = outline(paint(14, 14, (g, R) => { R(6, 7, 2, 7, "#3a3a44"); R(0, 0, 14, 8, "#ffd23a"); R(5, 1, 3, 3, "#2a2a2a"); R(6, 4, 3, 3, "#2a2a2a"); }));
});
SECTION_GROUND.skyclouds = []; SECTION_GROUND.skyholo = []; SECTION_GROUND.skystorm = [];
CLOUDINESS.skyclouds = 0.9; CLOUDINESS.skyholo = 0.3; CLOUDINESS.skystorm = 1;
BALLOON.push("skyclouds"); BLIMP.push("skyclouds", "skyholo");
const cloudSea = (s, g, top, bottom, cols, par = 0.15) => {
  // a sea of puffy cloud tops filling the horizon
  const { u, W } = s, hz = s.horizon;
  for (let x = 0; x < W; x += 2 * u) {
    const wx = (x - s.bgX * par) / u;
    const h = (top + Math.abs(Math.sin(wx * 0.07)) * 5 + Math.abs(Math.sin(wx * 0.023 + 1)) * 6) * u;
    F(g, x, hz - h, 2 * u, h - bottom * u + 2, cols[0]);
    F(g, x, hz - h, 2 * u, 2 * u, cols[1]);
  }
};
SKYLINES.skyclouds = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (lit) return;
  // tall cloud towers in the distance, lit pink and gold by the sunset, over a sea of cloud
  strip(s, 0.08, 70, (i, x) => {
    if (hash(i + 2) < 0.45) return;
    const h = (24 + hash(i) * 30) * u, w = (16 + hash(i * 2) * 14) * u;
    for (let y = 0; y < h; y += u) { const ww = w * (0.6 + 0.4 * Math.sin((y / h) * Math.PI)); F(g, x + (w - ww) / 2, hz - y, ww, u, y > h * 0.7 ? "#ffd0a0" : "#f0a8c8"); }
  });
  cloudSea(s, g, 8, 0, ["#f4c8e0", "#fff0f6"]);
};
LANDMARKS.skyclouds = (s, g, lit) => {
  const R = mark(s, g, 0.1, 50);
  if (!R) return;
  // an airship drifting, a light under it
  if (lit) { R(-1, 38, 2, 2, "#fff3a0"); return; }
  for (let y = 0; y < 12; y++) { const w = Math.round(Math.sqrt(36 - (y - 6) * (y - 6)) * 6); R(-w / 2, 52 - y, w, 1, y < 4 ? "#f4f4f4" : "#d8d4e8"); }
  R(-6, 40, 12, 3, "#5a5a74"); R(18, 52, 4, 8, "#d8d4e8"); R(-20, 50, 40, 1, "#ff4fd8");
};
ROADSIDE.skyclouds = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (roll < 0.45) push(p, T.puffs[Math.floor(hash(i) * 3)], side * (1.5 + far * 2.2));
  if (i % 6 === 0) { push(p, c.spr.lamp, -1.2, lamp); push(p, c.spr.lamp, 1.2, lampR); }
  if (i % 27 === 4) push(p, T.holoBoards[Math.floor(hash(i * 3) * 3)], side * 1.7, { neon: true });
};
OVERHEAD.skyclouds = (s, g, pts) => railing(g, pts, { colour: "#ff9ad8", post: "#4a3a6a", every: 3, h: 0.12 });
SKYLINES.skyholo = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  // towers rising out of the night clouds, outlined in neon, windows lit
  strip(s, 0.25, 14, (i, x) => {
    if (hash(i + 30) < 0.25) return;
    const h = (20 + hash(i * 1.3) * 46) * u, w = (8 + hash(i) * 4) * u, c = ["#4fd1ff", "#ff4fd8", "#5dff8f", "#c070ff"][Math.floor(hash(i * 5) * 4)];
    if (!lit) { F(g, x, hz - h, w, h, "#0e0a24"); F(g, x + w / 2 - u / 2, hz - h - 8 * u, u, 8 * u, "#0e0a24"); }
    F(g, x, hz - h, u, h, c); F(g, x, hz - h, w, u, c);
    for (let y = 4 * u; y < h; y += 4 * u) if (hash(i * 9 + y) > 0.5) F(g, x + 3 * u, hz - h + y, 2 * u, u, "#fff3c0");
    F(g, x + w / 2 - u / 2, hz - h - 9 * u, u, u, Math.floor(t * 3 + i) % 2 ? c : "#ffffff");
  });
  if (!lit) cloudSea(s, g, 6, 0, ["#241a50", "#3a2a70"], 0.2);
  // flying cars streaking across in lanes of light
  for (let k = 0; k < 8; k++) {
    const y = hz - (18 + (k % 4) * 9) * u, dir = k % 2 ? 1 : -1, x = mod(dir * t * (60 + k * 13) * u + k * 157 * u, W + 40 * u) - 20 * u;
    F(g, x, y, 5 * u, 2 * u, k % 3 ? "#ff3b5c" : "#ffffff"); F(g, x - dir * 6 * u, y + u * 0.5, 6 * u, u, "#ff3b5c55");
  }
};
LANDMARKS.skyholo = (s, g, lit) => {
  const R = mark(s, g, 0.07, 50);
  if (!R) return;
  // a giant flickering hologram of a car, turning
  if (Math.floor(s.time * 7) % 11 === 0) return;
  const a = s.time * 0.8, sq = Math.cos(a);
  const c = "#4fd1ff";
  g.globalAlpha *= 0.75;
  R(-20 * sq, 40, 40 * Math.abs(sq) + 1, 1, c); R(-20 * sq, 50, 40 * Math.abs(sq) + 1, 1, c);
  R(-12 * sq, 58, 24 * Math.abs(sq) + 1, 1, c); R(-20 * sq, 50, 1, 10, c); R(20 * sq, 50, 1, 10, c); R(-12 * sq, 58, 1, 8, c); R(12 * sq, 58, 1, 8, c);
  ring(R, -12 * sq, 38, 4, c, 12); ring(R, 12 * sq, 38, 4, c, 12);
  for (let y = 30; y < 66; y += 3) R(-24, y, 48, 1, "#4fd1ff22");
  g.globalAlpha /= 0.75;
};
ROADSIDE.skyholo = (c, T) => {
  const { i, p, push, side } = c;
  if (i % 5 === 0) push(p, T.holoBoards[Math.floor(hash(i) * 3)], side * 1.65, { neon: true });
  if (i % 3 === 1) { push(p, T.lightPylon, -1.25, { neon: true }); push(p, T.lightPylon, 1.25, { neon: true, flip: true }); }
};
OVERHEAD.skyholo = (s, g, pts) => railing(g, pts, { colour: "#4fd1ff", post: "#ff4fd8", every: 2, h: 0.1 });
SKYLINES.skystorm = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (lit) return;
  // the aurora rippling over the storm
  for (let k = 0; k < 3; k++) for (let x = 0; x < W; x += 2 * u) {
    const y = hz * (0.25 + k * 0.08) + Math.sin(x / (40 * u) + t * 0.6 + k) * 10 * u;
    g.globalAlpha *= 0.3;
    F(g, x, y, 2 * u, (14 - k * 3) * u, k === 1 ? "#c070ff" : "#2aff9a");
    g.globalAlpha /= 0.3;
  }
  // dark storm clouds, and lightning now and then
  cloudSea(s, g, 10, 0, ["#2a2a40", "#3a3a5a"], 0.12);
  const ph = mod(t * 0.45, 1);
  if (ph < 0.06) {
    const bx = W * hash(Math.floor(t * 0.45));
    let x = bx, y = hz * 0.15;
    for (let k = 0; k < 14; k++) { const nx = x + (hash(k + Math.floor(t * 0.45) * 9) - 0.5) * 14 * u; F(g, Math.min(x, nx), y, Math.abs(nx - x) + u, 6 * u, "#f4f8ff"); x = nx; y += 6 * u; if (y > hz) break; }
    g.globalAlpha *= 0.25; F(g, 0, 0, W, hz, "#d8e0ff"); g.globalAlpha /= 0.25;
  }
};
LANDMARKS.skystorm = (s, g, lit) => {
  const R = mark(s, g, 0.08, 40);
  if (!R) return;
  // a tower that catches the lightning
  if (lit) { R(-1, 76, 2, 2, "#4fd1ff"); return; }
  for (let y = 0; y < 76; y += 4) R(-6 + y / 13, y, 12 - y / 6.5, 2, "#3a3a54");
  R(-1, 80, 2, 8, "#8a8a94"); R(-1, 76, 2, 2, "#4fd1ff");
  if (mod(s.time * 0.45, 1) < 0.06) for (let k = 0; k < 6; k++) R(-1 + Math.sin(k * 7) * 3, 80 + k * 4, 2, 4, "#f4f8ff");
};
ROADSIDE.skystorm = (c, T) => {
  const { i, p, push, side } = c;
  if (i % 4 === 0) { push(p, T.rod, -1.25, { lamp: true }); push(p, T.rod, 1.25, { lamp: true, flip: true }); }
  if (i % 19 === 7) push(p, T.stormSign, side * 1.35);
  if (i % 11 === 5) push(p, T.puffs[0], side * (1.8 + hash(i) * 2));
};
OVERHEAD.skystorm = (s, g, pts) => railing(g, pts, { colour: "#ffd23a", post: "#3a3a54", every: 2, h: 0.12 });

// ===================================================================================================
// COMET HIGHWAY: DEEP SPACE -> ASTEROID BELT -> COMET TAIL
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  S.beacons = ["#4fd1ff", "#ffb02e", "#7df9ff"].map((c) => outline(paint(6, 22, (g, R) => { R(2, 6, 2, 16, "#2a2a44"); R(1, 0, 4, 6, c); R(2, 1, 2, 2, "#ffffff"); R(0, 20, 6, 2, "#3a3a5a"); }), "#05050f"));
  S.crystals = [0, 1].map((k) => outline(paint(12, 16, (g, R) => {
    const c = k ? "#c070ff" : "#7df9ff";
    for (const [x, h] of [[2, 10], [5, 16], [8, 12]]) for (let y = 0; y < h; y++) R(x, 16 - h + y, Math.max(1, Math.min(3, Math.floor(y / 3) + 1)), 1, y < 3 ? "#ffffff" : c);
  }), "#05050f"));
  S.asteroids = [0, 1, 2].map((k) => outline(paint(14 + k * 4, 10 + k * 3, (g, R) => {
    const w = 14 + k * 4, h = 10 + k * 3;
    for (let y = 0; y < h; y++) { const ww = Math.round(w * Math.sqrt(1 - Math.pow((y - h / 2) / (h / 2), 2)) * (0.85 + hash(y + k) * 0.15)); R((w - ww) / 2, y, ww, 1, y < h * 0.35 ? "#8a7a6a" : "#5a4e44"); }
    R(w * 0.3, h * 0.4, 3, 2, "#3a3028"); R(w * 0.6, h * 0.6, 2, 2, "#3a3028");
  }), "#05050f"));
  S.station = outline(paint(20, 12, (g, R) => { R(0, 4, 20, 4, "#c9ced6"); R(8, 0, 4, 12, "#e8ecf4"); R(2, 5, 3, 2, "#ffd98a"); R(15, 5, 3, 2, "#ffd98a"); R(9, 4, 2, 4, "#4fd1ff"); }), "#05050f");
});
for (const id of ["space", "asteroids", "comet"]) { SECTION_GROUND[id] = []; CLOUDINESS[id] = 0; }
const nebula = (s, g, cols, par = 0.03) => {
  // soft clouds of coloured gas (radial glows, faint)
  const { u, W } = s, hz = s.horizon;
  for (let k = 0; k < 7; k++) {
    const x = mod(k * 0.19 * W - s.bgX * par, W + 160 * u) - 80 * u, y = hz * (0.2 + hash(k) * 0.5), r = (30 + hash(k * 3) * 40) * u;
    const c = cols[k % cols.length], n = parseInt(c.slice(1), 16), rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${rgb},0.22)`);
    grad.addColorStop(0.5, `rgba(${rgb},0.08)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r * 0.6, r * 2, r * 1.2);
  }
};
SKYLINES.space = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (lit) return;
  nebula(s, g, ["#c070ff", "#4fd1ff", "#ff4fd8"]);
  // a ringed planet and two moons
  const px = mod(W * 0.7 - s.bgX * 0.04, W + 160 * u) - 80 * u, py = hz * 0.5, pr = 30 * u;
  for (let x = -pr * 2; x < pr * 2; x += u) F(g, px + x, py + x * 0.18 + pr * 0.1, u, u * 2, "#e8c890");
  planet(g, px, py, pr, ["#d8a060", "#c08048", "#e0b070", "#a86a3a", "#d09858"], 0.35, u);
  for (let x = -pr * 2; x < 0; x += u) F(g, px + x, py + x * 0.18 + pr * 0.1, u, u * 2, "#f0d8a0");
  planet(g, mod(W * 0.2 - s.bgX * 0.05, W), hz * 0.25, 7 * u, ["#9aa0ac", "#c9ced6", "#8a8a94"], 0.4, u);
  planet(g, mod(W * 0.4 - s.bgX * 0.06, W), hz * 0.7, 4 * u, ["#4fd1ff", "#2f6fd0"], 0.4, u);
};
LANDMARKS.space = (s, g, lit) => {
  const R = mark(s, g, 0.06, 50);
  if (!R) return;
  // a space station: a turning ring round a hub
  const a0 = s.time * 0.4;
  for (let k = 0; k < 20; k++) { const a = a0 + (k / 20) * Math.PI * 2; R(Math.cos(a) * 22 - 2, 50 + Math.sin(a) * 6 - 1, 4, 2, lit ? (k % 4 ? "#00000000" : "#ffd98a") : k % 2 ? "#c9ced6" : "#9aa0ac"); }
  if (lit) return;
  R(-3, 58, 6, 16, "#e8ecf4"); R(-14, 52, 28, 2, "#8a8a94"); R(-1, 62, 2, 2, "#4fd1ff");
};
ROADSIDE.space = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (i % 4 === 0) { push(p, T.beacons[0], -1.25, { neon: true }); push(p, T.beacons[0], 1.25, { neon: true, flip: true }); }
  if (roll < 0.12) push(p, T.crystals[Math.floor(hash(i) * 2)], side * (1.6 + far * 2), { neon: true });
  if (i % 43 === 21) push(p, T.station, side * 2.6);
};
OVERHEAD.space = (s, g, pts) => railing(g, pts, { colour: "#4fd1ff", post: "#c070ff", every: 4, h: 0.04, at: 1.16 });
SKYLINES.asteroids = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (lit) return;
  nebula(s, g, ["#ffb02e", "#8a3a2a", "#c070ff"]);
  // rocks tumbling past at different depths
  for (let k = 0; k < 26; k++) {
    const par = 0.05 + (k % 5) * 0.06, r = (2 + hash(k) * (k % 5) * 3) * u;
    const x = mod(k * 61 * u - s.bgX * par + t * (k % 3) * 4 * u, W + 40 * u) - 20 * u, y = hz * (0.15 + hash(k * 3) * 0.8);
    const c = k % 4 ? "#5a4e44" : "#7a6a5a";
    F(g, x - r, y - r * 0.45, r * 2, r * 0.9, c); // a rounded lump: a wide middle, a narrower top and bottom
    F(g, x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4, c);
    F(g, x - r * 0.5, y - r * 0.7, r * 0.6, r * 0.3, "#8a7a6a");
  }
};
LANDMARKS.asteroids = (s, g, lit) => {
  const R = mark(s, g, 0.07, 50);
  if (!R) return;
  // a big asteroid with a mining base, lights on its towers
  if (lit) { R(-10, 60, 2, 2, "#ffb02e"); R(8, 58, 2, 2, "#ffb02e"); return; }
  for (let y = 0; y < 30; y++) { const w = Math.round(Math.sqrt(225 - (y - 15) * (y - 15)) * 3); R(-w / 2, 26 + y, w, 1, y > 20 ? "#7a6a5a" : "#5a4e44"); }
  R(-10, 60, 2, 8, "#c9ced6"); R(8, 58, 2, 6, "#c9ced6"); R(-6, 56, 12, 4, "#9aa0ac"); R(-4, 57, 2, 2, "#ffd98a");
};
ROADSIDE.asteroids = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (i % 4 === 0) { push(p, T.beacons[1], -1.25, { neon: true }); push(p, T.beacons[1], 1.25, { neon: true, flip: true }); }
  if (roll < 0.4) push(p, T.asteroids[Math.floor(hash(i * 1.7) * 3)], side * (1.45 + far * 2.4));
};
OVERHEAD.asteroids = (s, g, pts) => railing(g, pts, { colour: "#ffb02e", post: "#5a4e44", every: 4, h: 0.04, at: 1.16 });
SKYLINES.comet = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  if (lit) return;
  nebula(s, g, ["#4fd1ff", "#2f6fd0", "#7df9ff"]);
  // the comet: a bright head and a long glowing tail across the sky, sparkling
  const hx = mod(W * 0.25 - s.bgX * 0.02, W + 100 * u) - 50 * u, hy = hz * 0.3;
  for (let k = 0; k < 90; k++) {
    const d = k * 3 * u, w = (1 + k * 0.14) * u;
    g.globalAlpha *= Math.max(0.05, 0.9 - k / 100);
    F(g, hx + d, hy + d * 0.28 - w / 2, 3 * u, w, k < 20 ? "#e8fbff" : k < 50 ? "#7df9ff" : "#4fa0ff");
    g.globalAlpha /= Math.max(0.05, 0.9 - k / 100);
    if (hash(k + Math.floor(t * 6)) > 0.93) F(g, hx + d + (hash(k) - 0.5) * 10 * u, hy + d * 0.28 + (hash(k * 2) - 0.5) * k * 0.3 * u, u, u, "#ffffff");
  }
  F(g, hx - 3 * u, hy - 3 * u, 6 * u, 6 * u, "#ffffff");
  // an icy planet low on the horizon
  planet(g, mod(W * 0.8 - s.bgX * 0.04, W + 80 * u) - 40 * u, hz - 4 * u, 22 * u, ["#e8fbff", "#9fd8ff", "#7ab4d8", "#9fd8ff"], 0.4, u);
};
LANDMARKS.comet = () => {};
ROADSIDE.comet = (c, T) => {
  const { i, p, push, side, far, roll } = c;
  if (i % 3 === 0) { push(p, T.beacons[2], -1.25, { neon: true }); push(p, T.beacons[2], 1.25, { neon: true, flip: true }); }
  if (roll < 0.3) push(p, T.crystals[0], side * (1.5 + far * 2.2), { neon: true });
};
OVERHEAD.comet = (s, g, pts) => railing(g, pts, { colour: "#7df9ff", post: "#2f6fd0", every: 3, h: 0.04, at: 1.16 });

// ===================================================================================================
// VROOMILLION CITY: golden streets (base "gold") -> FOUNTAIN ROW -> VROOMILLION TOWER
// ===================================================================================================
SPRITE_MAKERS.push((S) => {
  S.goldFountains = [0, 1].map((f) => outline(paint(22, 22, (g, R) => {
    R(0, 17, 22, 5, "#d4a017"); R(1, 16, 20, 2, "#7ab4d8"); R(9, 8, 4, 9, "#ffd23a"); R(6, 7, 10, 2, "#ffd23a");
    const jet = f ? 0 : 1;
    R(10, jet, 2, 7, "#dff6ff"); R(4 + jet, 3, 1, 6, "#bfe6ff"); R(17 - jet, 3, 1, 6, "#bfe6ff"); R(3, 9, 1, 7, "#9fd8ff"); R(18, 9, 1, 7, "#9fd8ff");
  })));
  S.statue = outline(paint(16, 26, (g, R) => { R(2, 18, 12, 8, "#e8dcb0"); R(1, 17, 14, 2, "#d8ccA0"); R(2, 10, 12, 5, "#ffd23a"); R(4, 7, 7, 4, "#ffd23a"); R(3, 15, 3, 3, "#b8860b"); R(10, 15, 3, 3, "#b8860b"); R(6, 8, 3, 2, "#fff3a0"); }));
  S.stanchion = outline(paint(16, 9, (g, R) => { for (const x of [0, 14]) { R(x, 1, 2, 8, "#ffd23a"); R(x, 0, 2, 1, "#fff3a0"); } for (let x = 2; x < 14; x++) R(x, 3 + Math.round(Math.sin((x - 2) / 12 * Math.PI) * 2), 1, 1, "#d9363e"); }));
  S.spotlight = outline(paint(10, 10, (g, R) => { R(2, 6, 6, 4, "#3a3a44"); R(3, 1, 4, 5, "#5a5a64"); R(4, 0, 2, 2, "#fff3c0"); }));
});
SECTION_GROUND.fountains = ["coins", "planter"];
SECTION_GROUND.tower = ["coins", "coins", "planter"];
CLOUDINESS.fountains = 0.3; CLOUDINESS.tower = 0.1;
BLIMP.push("fountains", "tower");
const goldTowers = (s, g, lit, par, bw, hMax, colour, seed, glow = "#fff8d0") => strip(s, par, bw, (i, x) => {
  const { u } = s, hz = s.horizon;
  if (hash(i + seed) < 0.15) return;
  const h = Math.round((14 + hash(i * 1.7 + seed) * hMax) * u), w = Math.round((bw - 3) * u);
  if (!lit) { F(g, x, hz - h, w, h + 2, colour); F(g, x + w / 2, hz - h - 8 * u, u, 8 * u, colour); F(g, x, hz - h, u, h, "#ffffff40"); }
  for (let wy = 3 * u; wy < h - 2 * u; wy += 3 * u) for (let wx = 2 * u; wx < w - u; wx += 3 * u) if (hash(i * 31 + wy * 7 + wx) > 0.55) F(g, x + wx, hz - h + wy, u, u, lit ? "#fff3a0" : glow);
});
SKYLINES.fountains = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  goldTowers(s, g, lit, 0.18, 14, 36, "#a8780a", 11);
  // fountain jets rising behind the road, catching the light
  for (let k = 0; k < 5; k++) {
    const x = mod(k * 0.21 * W - s.bgX * 0.4, W + 20 * u) - 10 * u, h = (12 + 6 * Math.sin(t * 2 + k)) * u;
    if (!lit) { F(g, x - u, hz - h, 2 * u, h, "#bfe6ff"); for (let q = 0; q < 4; q++) F(g, x + (q - 1.5) * 3 * u, hz - h + q * 2 * u, u, u, "#dff6ff"); }
  }
  goldTowers(s, g, lit, 0.45, 18, 22, "#d4a017", 53);
};
LANDMARKS.fountains = (s, g, lit) => {
  const R = mark(s, g, 0.09, 40);
  if (!R) return;
  // a golden statue of a race car on a tall pedestal
  if (lit) { R(-2, 64, 4, 2, "#fff3a0"); return; }
  R(-8, 50, 16, 50, "#e8dcb0"); R(-10, 52, 20, 3, "#d8cca0"); R(-10, 2, 20, 3, "#d8cca0");
  R(-14, 62, 28, 8, "#ffd23a"); R(-8, 68, 14, 5, "#ffd23a"); R(-12, 56, 6, 6, "#b8860b"); R(6, 56, 6, 6, "#b8860b"); R(-4, 66, 6, 3, "#fff3a0");
};
ROADSIDE.fountains = (c, T) => {
  const { i, p, push, side, far, roll, spr } = c;
  if (i % 5 === 0) push(p, T.goldFountains[Math.floor(i / 5) % 2], side * (1.55 + far * 0.3));
  if (i % 3 === 1) { const b = Math.floor(hash(i * 1.9) * 6); push(p, spr.goldTowers[b].img, -side * (1.9 + far * 0.6), { lit: spr.goldTowers[b].lit }); }
  if (i % 6 === 3) { push(p, spr.goldLamp, -1.2, lamp); push(p, spr.goldLamp, 1.2, lampR); }
  if (i % 19 === 9) push(p, T.statue, side * 1.4);
  if (roll > 0.85) push(p, spr.palm, side * (1.35 + far * 0.3));
};
SKYLINES.tower = (s, g, lit) => {
  const { u, time: t, W } = s, hz = s.horizon;
  // searchlights sweeping the sky
  if (!lit) for (let k = 0; k < 4; k++) {
    const bx = (0.15 + k * 0.24) * W, a = Math.sin(t * 0.5 + k * 1.7) * 0.5;
    g.globalAlpha *= 0.12;
    for (let y = 0; y < hz; y += 2 * u) F(g, bx + Math.tan(a) * (hz - y) - (hz - y) * 0.04, y, (hz - y) * 0.08 + 2 * u, 2 * u, "#fff3c0");
    g.globalAlpha /= 0.12;
  }
  goldTowers(s, g, lit, 0.2, 13, 42, "#b8860b", 3);
  // fireworks, all the time
  for (let k = 0; k < 4; k++) {
    const ph = mod(t * 0.5 + k * 0.25, 1);
    if (ph > 0.6) continue;
    const n = Math.floor(t * 0.5 + k * 0.25);
    const fx = mod(hash(n * 3 + k) * W, W), fy = hz * (0.2 + hash(n + k * 7) * 0.3), r = ph * 34 * u;
    g.globalAlpha *= 1 - ph / 0.6;
    for (let q = 0; q < 16; q++) F(g, fx + Math.cos(q * 0.39) * r, fy + Math.sin(q * 0.39) * r + ph * ph * 20 * u, 1.5 * u, 1.5 * u, BULBS[(n + k) % 5]);
    g.globalAlpha /= 1 - ph / 0.6 || 1;
  }
  goldTowers(s, g, lit, 0.5, 17, 26, "#d4a017", 41);
};
LANDMARKS.tower = (s, g, lit) => {
  const R = mark(s, g, 0.06, 40);
  if (!R) return;
  // VROOMILLION TOWER: a giant gold needle, a glowing V at the top, a light at the tip
  const blink = Math.floor(s.time * 2) % 2 ? "#ffffff" : "#ffd23a";
  if (lit) { R(-4, 104, 3, 10, "#ff4fd8"); R(1, 104, 3, 10, "#ff4fd8"); R(-1, 128, 2, 2, blink); return; }
  R(-12, 40, 24, 40, "#b8860b"); R(-9, 76, 18, 36, "#d4a017"); R(-6, 104, 12, 28, "#ffd23a"); R(-1, 128, 2, 24, "#fff3a0");
  for (let y = 6; y < 100; y += 6) R(-8 + y / 20, y, 16 - y / 10, 1, "#fff3a0");
  R(-4, 104, 3, 10, "#ff4fd8"); R(1, 104, 3, 10, "#ff4fd8"); R(-1, 128, 2, 2, blink);
};
ROADSIDE.tower = (c, T) => {
  const { i, p, push, side, far, spr } = c;
  if (i % 2 === 0) { push(p, T.stanchion, -1.2); push(p, T.stanchion, 1.2, { flip: true }); }
  if (i % 3 === 1) { const b = Math.floor(hash(i * 1.9) * 6); push(p, spr.goldTowers[b].img, side * (1.95 + far * 0.6), { lit: spr.goldTowers[b].lit }); }
  if (i % 7 === 3) push(p, T.spotlight, -side * 1.45, { lamp: true, flip: side < 0 });
  if (i % 4 === 2) push(p, spr.goldLamp, side * 1.3, { lamp: true, flip: side > 0 });
};

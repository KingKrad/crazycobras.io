// WORD PLAY's race: side-on, on a giant word-game board. Your car drives along a Scrabble-style road (bonus
// squares and all) past a skyline of bookshelves, under a sky full of drifting letters. Every answer is
// SPELLED OUT in letter tiles hanging over the road: the tiles drop in just ahead of you, and as your car
// goes under them they bounce up and light gold, one by one, until the whole word glows. The rarer the answer,
// the further you go and the more the tiles shine (rarity colours; ONE IN A VROOMILLION is solid gold and
// fireworks). The answer card is a tile too, and the end of the race lays all your words out on the board.
// Built on the side-scrolling scene (sidescroll.js), so it costs about what ON TOUR and CHRISTMAS cost: the
// letters are small sprites drawn once and stamped, the sky is drawn once per screen size, and the rest is
// a few dozen rectangles a frame.
import { SideScene, TIER_COL, clamp, hash, ease, FONT } from "./sidescroll.js";
import { carSprite } from "./cars.js";

// ---- a 5x7 pixel font: A-Z, 0-9 and a question mark ("#" is a lit pixel, rows split by "/") ----
const GLYPH = {
  A: ".###./#...#/#...#/#####/#...#/#...#/#...#", B: "####./#...#/#...#/####./#...#/#...#/####.", C: ".####/#..../#..../#..../#..../#..../.####",
  D: "####./#...#/#...#/#...#/#...#/#...#/####.", E: "#####/#..../#..../####./#..../#..../#####", F: "#####/#..../#..../####./#..../#..../#....",
  G: ".####/#..../#..../#..##/#...#/#...#/.####", H: "#...#/#...#/#...#/#####/#...#/#...#/#...#", I: "#####/..#../..#../..#../..#../..#../#####",
  J: "..###/...#./...#./...#./...#./#..#./.##..", K: "#...#/#..#./#.#../##.../#.#../#..#./#...#", L: "#..../#..../#..../#..../#..../#..../#####",
  M: "#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#", N: "#...#/##..#/#.#.#/#..##/#...#/#...#/#...#", O: ".###./#...#/#...#/#...#/#...#/#...#/.###.",
  P: "####./#...#/#...#/####./#..../#..../#....", Q: ".###./#...#/#...#/#...#/#.#.#/#..#./.##.#", R: "####./#...#/#...#/####./#.#../#..#./#...#",
  S: ".####/#..../#..../.###./....#/....#/####.", T: "#####/..#../..#../..#../..#../..#../..#..", U: "#...#/#...#/#...#/#...#/#...#/#...#/.###.",
  V: "#...#/#...#/#...#/#...#/#...#/.#.#./..#..", W: "#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#", X: "#...#/#...#/.#.#./..#../.#.#./#...#/#...#",
  Y: "#...#/#...#/.#.#./..#../..#../..#../..#..", Z: "#####/....#/...#./..#../.#.../#..../#####",
  0: ".###./#...#/#..##/#.#.#/##..#/#...#/.###.", 1: "..#../.##../..#../..#../..#../..#../.###.", 2: ".###./#...#/....#/...#./..#../.#.../#####",
  3: "#####/...#./..#../...#./....#/#...#/.###.", 4: "...#./..##./.#.#./#..#./#####/...#./...#.", 5: "#####/#..../####./....#/....#/#...#/.###.",
  6: "..##./.#.../#..../####./#...#/#...#/.###.", 7: "#####/....#/...#./..#../.#.../.#.../.#...", 8: ".###./#...#/#...#/.###./#...#/#...#/.###.",
  9: ".###./#...#/#...#/.####/....#/...#./.##..", "?": ".###./#...#/....#/...#./..#../...../..#..",
};
// what a letter is worth in Scrabble (digits count 2): the points a word scores when it lights up
const VALUE = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10 };
export const letterValue = (ch) => VALUE[ch] ?? 2;

// ---- the tiles: one small canvas per letter and look, drawn once and stamped (scaled by whole pixels) ----
const TILE = 20; // native pixels
const LOOKS = {
  // a word's tiles by rarity: cream, with the rarity colour round the edge from CRUISING up; ONE IN A VROOMILLION is gold
  0: ["#f3d9a0", "#8a6a3a"], 1: ["#f3d9a0", "#8a6a3a"], 2: ["#f3d9a0", TIER_COL[2]], 3: ["#f3d9a0", TIER_COL[3]], 4: ["#f3d9a0", TIER_COL[4]], 5: ["#ffe27a", TIER_COL[5]],
  lit: ["#fff8c8", "#ffd23f"], dud: ["#9a94aa", "#4a4560"],
  // toy alphabet blocks along the roadside
  b0: ["#ff9ac8", "#b0306a"], b1: ["#7fd0ff", "#2a78b8"], b2: ["#9af0a0", "#2f9a46"], b3: ["#ffc27a", "#b8701f"],
};
const sprites = new Map();
function tileSprite(look, ch) {
  const key = look + ":" + ch;
  let cv = sprites.get(key);
  if (cv) return cv;
  cv = document.createElement("canvas");
  cv.width = cv.height = TILE;
  const g = cv.getContext("2d");
  const [face, edge] = LOOKS[look];
  g.fillStyle = "#0b0618"; g.fillRect(0, 0, TILE, TILE);
  g.fillStyle = edge; g.fillRect(1, 1, TILE - 2, TILE - 2);
  g.fillStyle = face; g.fillRect(2, 2, TILE - 4, TILE - 4);
  g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(2, 2, TILE - 4, 1); g.fillRect(2, 2, 1, TILE - 4); // the lit top and left
  g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(2, TILE - 3, TILE - 4, 1); g.fillRect(TILE - 3, 2, 1, TILE - 4); // the shaded bottom and right
  const rows = (GLYPH[ch] || GLYPH["?"]).split("/");
  g.fillStyle = "#2a1206";
  for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (rows[y][x] === "#") g.fillRect(5 + x * 2, 3 + y * 2, 2, 2); // doubled pixels: 10 x 14 inside the 16 x 16 face
  sprites.set(key, cv);
  return cv;
}

// an answer as the tiles to spell it: letters and digits (accents dropped), a half-tile gap for a space; at most
// MAX_TILES of them (the answer card shows the whole answer)
const MAX_TILES = 9;
export function spell(text) {
  const clean = String(text || "").toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const tiles = [];
  let slot = 0, gap = false;
  for (const ch of clean) {
    if (ch === " ") { gap = tiles.length > 0; continue; }
    if (!GLYPH[ch] || ch === "?") continue;
    if (tiles.length >= MAX_TILES) break;
    if (gap) { slot += 0.5; gap = false; }
    tiles.push({ ch, slot: slot + 0.5, hit: null, shown: null });
    slot += 1;
  }
  if (!tiles.length) tiles.push({ ch: "?", slot: 0.5, hit: null, shown: null }), slot = 1;
  return { tiles, slots: slot, points: tiles.reduce((n, t) => n + letterValue(t.ch), 0) };
}

const BOOK = ["#4a1d6e", "#3d1a63", "#55206f", "#2f2a6a", "#6a2a6a", "#3a2470"];
const BOARD = { plain: "#e6cf9c", line: "#a98a52", DL: "#9fd3f0", TL: "#3f8fd2", DW: "#f2a0b4", TW: "#d8403a" };
const FLOAT = Array.from({ length: 16 }, (_, k) => ({ x: hash(k * 3.3), y: hash(k * 7.1), ch: "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(hash(k * 5.7) * 26)], p: 0.1 + hash(k * 1.7) * 0.2, v: 4 + hash(k * 2.3) * 8, big: hash(k * 9.1) < 0.35 }));
const BUNTING = ["#ff4fd8", "#ffd23a", "#4fd1ff"];

export class WordScene extends SideScene {
  constructor(canvas) {
    super(canvas);
    this.cardBg = "#1a0a30";
    this.duds = [];
    this.onLetter = null; // called as each tile lights (main.js ticks)
  }
  resize(w, h, carBottom) { super.resize(w, h, carBottom); this.skyKey = null; }
  // whole-pixel scale for the tiles, and how far apart they sit, in world units
  k() { return Math.max(1, Math.floor(this.u)); }
  pitch() { return ((TILE + 2) * this.k()) / this.u; }
  tagUp() { return 34 * this.u; }
  vehicleLift(r) {
    const u = this.u;
    return r.lane * 8 * u + (r.leg && !this.calm ? Math.abs(Math.sin(this.time * 22)) * 0.8 * u : 0);
  }

  // ---- the words ----
  planLeg(c) {
    const r = this.racers[c.i];
    if (!r) return;
    if (!c.tier) { r.pending = null; return; }
    const word = String(c.answer || "").toUpperCase().trim().slice(0, 40) || "WORD";
    r.pending = { city: { name: word }, tier: c.tier, label: word };
  }
  // a trip is at least long enough for the word's first tiles to land ahead of the car, and clear the last word's
  stepFor(tier, r) {
    const base = [0, 190, 270, 390, 560, 840][tier] || 190;
    const here = (spell(r?.pending?.label).slots * this.pitch()) / 2;
    const last = this.stops.length ? this.stops[this.stops.length - 1] : null;
    const there = last?.spelled ? (last.spelled.slots * this.pitch()) / 2 : 0;
    return Math.max(base, here + there + 36);
  }
  launch(i, tier, secs) {
    const r = this.racers[i];
    if (r && tier && !r.pending) this.planLeg({ i, tier, answer: "WORD" }); // a car with no card of its own (the same-screen ghost) still spells something
    super.launch(i, tier, secs);
    const st = this.stops[this.stops.length - 1];
    if (r && tier && st && st.i === i && !st.spelled) st.spelled = spell(st.label);
  }
  onStall(r) { this.duds.push({ wx: r.wx + 46, t: this.time }); }
  onArrive(r, L, st) {
    if (!st?.spelled) return;
    // whatever the car didn't go under lights up in a ripple, left to right
    let n = 0;
    for (const t of st.spelled.tiles) if (t.hit == null) t.hit = this.time + 0.06 * ++n;
    if (L.tier >= 3 && !this.calm) {
      const [x, y] = this.vehicleAt(r);
      const top = y - 70 * this.u;
      for (let q = 0; q < (L.tier === 5 ? 3 : 1); q++) this.firework(x + (q - 1) * 70 * this.u * (L.tier === 5 ? 1 : 0) + (Math.random() - 0.5) * 50 * this.u, top - Math.random() * 30 * this.u, TIER_COL[L.tier]); // ONE IN A VROOMILLION: three bursts
    }
  }
  // where a tile is, in world units
  tileWx(st, t) { return st.wx + (t.slot - st.spelled.slots / 2) * this.pitch(); }
  tick(dt) {
    const now = this.time, first = Math.max(0, this.stops.length - 6);
    for (let n = first; n < this.stops.length; n++) {
      const st = this.stops[n];
      if (st.i < 0) continue;
      if (!st.spelled) st.spelled = spell(st.label);
      const r = this.racers[st.i];
      for (const t of st.spelled.tiles) {
        const wx = this.tileWx(st, t);
        if (t.shown == null && (t.hit != null || this.sx(wx) < this.W * 1.02)) t.shown = now; // the tile drops in as it comes into view
        if (t.hit == null && r && r.wx >= wx - 3) { // the car goes under it
          t.hit = now;
          this.onLetter?.();
          if (!this.calm) { const x = this.sx(wx), y = this.rowBottom() - TILE * this.k(); for (let q = 0; q < 4; q++) this.particles.push({ x, y, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 50, life: 0.5, c: q % 2 ? "#ffd23f" : "#ffffff", s: 2, g: 90, screen: true }); }
        }
      }
    }
    if (this.duds.length) this.duds = this.duds.filter((d) => now - d.t < 1.4);
  }
  rowBottom() { return this.groundY() - 74 * this.u; } // the tiles hang well above the car and its tag

  // ---- drawing ----
  drawSky(g) {
    const { W, H } = this, gy = this.groundY();
    if (this.skyKey !== W + "x" + H) {
      const c = this.sky || (this.sky = document.createElement("canvas"));
      c.width = W; c.height = H;
      const x = c.getContext("2d");
      const sg = x.createLinearGradient(0, 0, 0, gy);
      sg.addColorStop(0, "#12062e"); sg.addColorStop(0.45, "#4a1a72"); sg.addColorStop(0.8, "#c23c8a"); sg.addColorStop(1, "#ffb27a");
      x.fillStyle = sg; x.fillRect(0, 0, W, H);
      x.fillStyle = "rgba(255,255,255,0.05)"; // ruled lines, like a page
      for (let y = 8 * this.u; y < gy; y += 14 * this.u) x.fillRect(0, Math.round(y), W, Math.max(1, Math.round(this.u * 0.6)));
      this.skyKey = W + "x" + H;
    }
    g.drawImage(this.sky, 0, 0);
  }
  drawWorld(g) {
    const { W, H, u } = this, gy = this.groundY(), k = this.k(), t = this.calm ? 0 : this.time, ts = TILE * k;
    this.drawSky(g);
    // letters drifting in the sky
    g.globalAlpha = 0.2;
    for (let n = 0; n < FLOAT.length; n++) {
      const f = FLOAT[n], span = W + 80 * u;
      const x = (((f.x * span - this.cam * u * f.p - t * f.v * u) % span) + span) % span - 40 * u;
      const y = f.y * gy * 0.62 + Math.sin(t * 0.8 + n) * 4 * u;
      const s = f.big ? ts * 1.5 : ts * 0.9;
      g.drawImage(tileSprite(0, f.ch), Math.round(x), Math.round(y), Math.round(s), Math.round(s));
    }
    g.globalAlpha = 1;
    // far off: a skyline of bookshelves, spines in dusk colours with a title band on each
    const bw = Math.max(3, Math.round(8 * u)), far = this.cam * u * 0.25, i0 = Math.floor(far / bw), off = -(far - i0 * bw);
    for (let n = 0; n * bw - bw < W + bw; n++) {
      const i = i0 + n, h = (14 + hash(i * 1.7) * 38) * u, x = Math.round(off + n * bw - bw);
      g.fillStyle = BOOK[i % BOOK.length]; g.fillRect(x, Math.round(gy - 14 * u - h), bw, Math.ceil(h));
      g.fillStyle = "rgba(255,226,160,0.22)"; g.fillRect(x + 1, Math.round(gy - 14 * u - h * 0.72), bw - 2, Math.max(1, Math.round(u * 1.4)));
      g.fillRect(x + 1, Math.round(gy - 14 * u - h * 0.3), bw - 2, Math.max(1, Math.round(u)));
    }
    // nearer: alphabet blocks piled by the road, and bunting between poles
    const gap = 130, c0 = Math.floor((this.cam - this.anchorX / (u * 0.5)) / gap) - 1; // (these sit at parallax 0.5)
    for (let n = c0; ; n++) {
      const wx = n * gap, x = this.sx(wx, 0.5);
      if (x > W + 40 * u) break;
      if (x < -60 * u) continue;
      const h = 1 + Math.floor(hash(n * 3.1) * 3);
      for (let q = 0; q < h; q++) {
        const ch = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(hash(n * 7.7 + q) * 26)], look = "b" + ((n * 3 + q) & 3);
        g.drawImage(tileSprite(look, ch), Math.round(x - ts / 2 + (q % 2 ? 3 * u : -2 * u)), Math.round(gy - 6 * u - (q + 1) * ts * 0.92), ts, ts);
      }
      g.fillStyle = "#3a2150"; g.fillRect(Math.round(x + 46 * u), Math.round(gy - 66 * u), Math.max(2, Math.round(2 * u)), Math.round(60 * u)); // a pole with its bunting to the next one
      if (n % 2 === 0) for (let f = 0; f < 7; f++) {
        const fx = x + 46 * u + (f + 0.5) * (gap * u * 0.5) / 7, fy = gy - 64 * u + Math.sin((f / 7) * Math.PI) * 9 * u + (this.calm ? 0 : Math.sin(t * 3 + f + n) * 0.8 * u);
        g.fillStyle = BUNTING[(f + n) % 3]; g.fillRect(Math.round(fx), Math.round(fy), Math.round(5 * u), Math.round(6 * u));
      }
    }
    // the road is a Scrabble board: bonus squares scroll by under the car
    const cw = Math.round(18 * k), scroll = this.cam * u, c1 = Math.floor(scroll / cw), shift = -(scroll - c1 * cw);
    g.fillStyle = BOARD.plain; g.fillRect(0, gy, W, H - gy);
    const rows = Math.ceil((H - gy) / cw);
    for (let n = 0; n * cw + shift < W + cw; n++) {
      const x = Math.round(shift + n * cw);
      for (let r = 0; r < rows; r++) {
        const v = hash((c1 + n) * 13.7 + r * 5.3);
        if (v > 0.26) continue;
        g.fillStyle = v < 0.03 ? BOARD.TW : v < 0.1 ? BOARD.DW : v < 0.17 ? BOARD.TL : BOARD.DL;
        g.fillRect(x + 1, gy + r * cw + 1, cw - 1, cw - 1);
      }
    }
    g.fillStyle = BOARD.line;
    for (let n = 0; n * cw + shift < W + cw; n++) g.fillRect(Math.round(shift + n * cw), gy, Math.max(1, Math.round(k * 0.6)), H - gy);
    for (let r = 0; r <= rows; r++) g.fillRect(0, gy + r * cw, W, Math.max(1, Math.round(k * 0.6)));
    g.fillStyle = "#3a1d12"; g.fillRect(0, gy - Math.round(u), W, Math.max(2, Math.round(2 * u))); // the board's edge
    g.fillStyle = "rgba(20,4,40,0.22)"; g.fillRect(0, Math.round(gy + (H - gy) * 0.55), W, H);
    // the words: tiles hanging over the road
    const base = this.rowBottom(), first = Math.max(0, this.stops.length - 6);
    for (let n = first; n < this.stops.length; n++) {
      const st = this.stops[n];
      if (st.i < 0 || !st.spelled) continue;
      for (let q = 0; q < st.spelled.tiles.length; q++) {
        const tile = st.spelled.tiles[q], x = this.sx(this.tileWx(st, tile));
        if (tile.shown == null || x < -ts || x > W + ts) continue;
        const drop = clamp((this.time - tile.shown) / 0.3, 0, 1), lit = tile.hit != null && this.time >= tile.hit;
        const since = lit ? this.time - tile.hit : 9;
        const hop = since < 0.32 && !this.calm ? Math.sin((since / 0.32) * Math.PI) * 9 * u : 0;
        const bob = this.calm || !lit ? 0 : Math.sin(this.time * 2.4 + q * 0.7) * 1.2 * u;
        const y = base - ts - hop - bob - (1 - ease(drop)) * 60 * u;
        g.globalAlpha = drop;
        g.drawImage(tileSprite(lit ? "lit" : Math.min(5, st.tier), tile.ch), Math.round(x - ts / 2), Math.round(y), ts, ts);
        // a lit tile of a rare answer keeps a gleam
        if (lit && st.tier >= 4 && !this.calm && Math.sin(this.time * 5 + q * 1.3) > 0.8) { g.fillStyle = "#ffffff"; g.fillRect(Math.round(x + ts * 0.18), Math.round(y + ts * 0.18), Math.max(2, k * 2), Math.max(2, k * 2)); }
      }
      g.globalAlpha = 1;
    }
    // a blank tile for an answer that didn't count: it drops, wobbles and fades
    for (const d of this.duds) {
      const a = (this.time - d.t) / 1.4, x = this.sx(d.wx), y = base - ts - (1 - ease(Math.min(1, a * 4))) * 50 * u + a * 14 * u;
      g.globalAlpha = 1 - a * a;
      g.drawImage(tileSprite("dud", "?"), Math.round(x - ts / 2 + (this.calm ? 0 : Math.sin(a * 30) * 2 * u)), Math.round(y), ts, ts);
      g.globalAlpha = 1;
    }
    // the cars (the far lane first): your own car, with a shadow on the board
    for (const r of [...this.racers].sort((a, b) => b.lane - a.lane)) {
      const [x, y] = this.vehicleAt(r);
      const img = carSprite(r.car, this.calm || !r.leg ? 0 : Math.floor(this.time * 10) % 2);
      const sw = Math.round(58 * u), sh = Math.round(sw * img.height / img.width);
      g.fillStyle = "rgba(20,4,40,0.35)"; g.fillRect(Math.round(x - sw * 0.5), Math.round(y - u), Math.round(sw * 0.95), Math.max(2, Math.round(3 * u)));
      g.save();
      if (r.stalled > 0 && !this.calm) g.translate((Math.random() - 0.5) * 2 * u, 0);
      g.drawImage(img, Math.round(x - sw * 0.55), Math.round(y - sh), sw, sh);
      g.restore();
      if (r.leg && !this.calm && Math.random() < 0.5) this.particles.push({ x: x - sw * 0.5, y: y - 3 * u, vx: -40 - Math.random() * 30, vy: -8 - Math.random() * 8, life: 0.45, c: Math.random() < 0.5 ? "#fff3c4" : "#ff9ac8", s: 2, screen: true }); // exhaust: little puffs of confetti
    }
  }
  // each word's points pop up over its tiles once the last one lights
  drawStopsHi(hg, px) {
    const first = Math.max(0, this.stops.length - 4);
    for (let n = first; n < this.stops.length; n++) {
      const st = this.stops[n];
      if (!st.arrived || !st.spelled) continue;
      const age = this.time - st.arrived;
      if (age > 1.8) continue;
      hg.globalAlpha = clamp(1.8 - age, 0, 1);
      hg.font = `${px(14)}px ${FONT}`;
      const x = this.sx(st.wx), y = this.rowBottom() - TILE * this.k() - 14 * this.u - age * 16 * this.u;
      hg.fillStyle = "#000"; hg.fillText(`+${st.spelled.points} PTS`, x + px(1.5), y + px(1.5));
      hg.fillStyle = TIER_COL[Math.max(2, st.tier)]; hg.fillText(`+${st.spelled.points} PTS`, x, y);
      hg.globalAlpha = 1;
    }
  }
  // the answer card is a tile: a cream spine down the left with a corner of bonus-square colours
  drawCardMark(hg, w, h, col, px) {
    hg.fillStyle = "#f3d9a0"; hg.fillRect(-w / 2 + px(2), -h / 2 + px(2), px(5), h - px(4));
    for (let i = 0; i < 4; i++) { hg.fillStyle = [BOARD.TW, BOARD.DL, BOARD.DW, BOARD.TL][i]; hg.fillRect(w / 2 - px(8) - i * px(6), h / 2 - px(8), px(5), px(5)); }
  }

  // ---- the finale: every word from the race laid out on the board, tile by tile ----
  words() { return (this.racers[0]?.pins || []).filter((p) => p.label).slice(-7); }
  spelled(label) { const c = this.spellCache || (this.spellCache = new Map()); if (!c.has(label)) c.set(label, spell(label)); return c.get(label); }
  drawFinale() {
    const { g, W, H, u } = this, t = this.fin.t, k = this.k(), ts = TILE * k, words = this.words();
    g.save(); g.imageSmoothingEnabled = false;
    this.drawSky(g);
    // the board, tilted into view: faint bonus squares across the whole screen
    const cw = Math.round(18 * k), shift = this.calm ? 0 : -((t * 14 * u) % cw);
    for (let x = 0; x * cw + shift < W + cw; x++) for (let y = 0; y * cw < H; y++) {
      const v = hash(x * 13.7 + y * 5.3);
      g.fillStyle = v < 0.04 ? "rgba(216,64,58,0.4)" : v < 0.12 ? "rgba(242,160,180,0.3)" : v < 0.2 ? "rgba(63,143,210,0.3)" : "rgba(230,207,156,0.1)";
      g.fillRect(Math.round(x * cw + shift) + 1, y * cw + 1, cw - 1, cw - 1);
    }
    const top = H * 0.24, rowH = Math.min(ts * 1.25, (H * 0.6) / Math.max(1, words.length));
    words.forEach((p, row) => {
      const w = this.spelled(p.label), pitch = (TILE + 2) * k, x0 = (W - w.slots * pitch) / 2;
      const y = top + row * rowH;
      for (let q = 0; q < w.tiles.length; q++) {
        const a = clamp((t - (0.5 + row * 0.5 + q * 0.05)) / 0.2, 0, 1);
        if (a <= 0) continue;
        const s = ts * (0.5 + 0.5 * ease(a));
        g.globalAlpha = a;
        g.drawImage(tileSprite(p.tier >= 2 ? Math.min(5, p.tier) : 0, w.tiles[q].ch), Math.round(x0 + (w.tiles[q].slot - 0.5) * pitch + (ts - s) / 2), Math.round(y + (ts - s) / 2), Math.round(s), Math.round(s));
      }
      g.globalAlpha = 1;
    });
    if (t < 0.35 && !this.calm) { g.globalAlpha = 1 - t / 0.35; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    g.restore();
  }
  drawFinaleHi(hg, px) {
    const { W, H } = this, t = this.fin.t, words = this.words();
    const pts = words.reduce((n, p) => n + this.spelled(p.label).points, 0);
    hg.globalAlpha = Math.min(1, t / 0.4);
    hg.font = `${px(26)}px ${FONT}`;
    hg.fillStyle = "#000"; hg.fillText("WORD UP!", W / 2 + px(2), H * 0.13 + px(2), W - px(16));
    hg.fillStyle = "#ffe6fb"; hg.fillText("WORD UP!", W / 2, H * 0.13, W - px(16));
    hg.font = `${px(10)}px ${FONT}`; hg.fillStyle = "#ffd23a";
    hg.fillText(words.length ? `${words.length} WORD${words.length === 1 ? "" : "S"} · ${pts} POINTS` : "NO WORDS THIS TIME", W / 2, H * 0.13 + px(26), W - px(16));
    hg.globalAlpha = 1;
  }
}

// TRACK SCENERY: every race happens on its track the whole way, in three sections that change as the
// leader moves along it (a gantry names each one), each with its own sky, weather, skyline, landmark,
// roadside and ground. chase.js registers SECTION_ZONES as zones and calls the hooks below; a hook that
// has nothing for a zone returns false and chase.js draws the zone it looks like (`like`).
// No DOM at load: sprites are made the first time they're needed.

// the three sections of each track (zone ids: chase.js ZONES, or SECTION_ZONES below), in race order
export const TRACK_SECTIONS = {
  scrapyard: ["scrap", "crusher", "rustridge"],
  town: ["mainstreet", "town", "fair"],
  beach: ["beach", "coast", "pier"],
  city: ["city", "bridge", "neon"],
  monaco: ["monaco", "tunnel", "casino"],
  canyon: ["desert", "slot", "ghost"],
  summit: ["alpine", "summit", "observatory"],
  volcano: ["burnt", "volcano", "crater"],
  moon: ["moon", "moonbase", "earthrise"],
  skyway: ["skyclouds", "skyholo", "skystorm"],
  comet: ["space", "asteroids", "comet"],
  vroomcity: ["gold", "fountains", "tower"],
};
// what the gantry at the start of each section says
export const SECTION_LABELS = {
  scrapyard: ["JUNK ALLEY", "CRUSHER YARD", "RUST RIDGE"],
  town: ["MAIN STREET", "PICKET FENCES", "COUNTY FAIR"],
  beach: ["THE BOARDWALK", "LIGHTHOUSE POINT", "THE PIER"],
  city: ["DOWNTOWN", "THE BRIDGE", "NEON SQUARE"],
  monaco: ["THE HARBOUR", "THE TUNNEL", "CASINO SQUARE"],
  canyon: ["MESA ROAD", "SLOT CANYON", "GHOST TOWN"],
  summit: ["PINE FOREST", "THE HAIRPINS", "THE OBSERVATORY"],
  volcano: ["BURNT FOREST", "LAVA FIELDS", "CRATER RIM"],
  moon: ["CRATER PLAINS", "MOONBASE", "EARTHRISE"],
  skyway: ["ABOVE THE CLOUDS", "HOLO CITY", "THE STORM"],
  comet: ["DEEP SPACE", "ASTEROID BELT", "COMET TAIL"],
  vroomcity: ["GOLDEN STREETS", "FOUNTAIN ROW", "VROOMILLION TOWER"],
};
// the section a track's passport picture shows
export const POSTER = {
  scrapyard: "crusher", town: "fair", beach: "pier", city: "bridge", monaco: "casino", canyon: "slot",
  summit: "observatory", volcano: "crater", moon: "earthrise", skyway: "skyholo", comet: "comet", vroomcity: "tower",
};
// which section the leader is in: thirds of the track (frac: the leader's share of the track length)
export const sectionAt = (frac) => Math.max(0, Math.min(2, Math.floor((frac || 0) * 3)));

// sky: four gradient stops top to horizon, a tint laid over the world, stars, sun height, street lamps
const Z = (id, name, like, verge, road, rumble, line, weather, sky, extra = {}) => ({ id, name, like, verge, road, rumble, line, weather, sky, ...extra });
const S = (sky, tint, tintA, stars, sun, lamps, more = {}) => ({ sky, tint: [tint, tintA], stars, sun, lamps, ...more });
const SPACE = { noMoon: true };
export const SECTION_ZONES = [
  Z("crusher", "CRUSHER YARD", "scrap", ["#5e5248", "#574b42"], ["#36322e", "#3c3833"], ["#ffd23a", "#2a2a2a"], "#ffd23a", ["clear"],
    S(["#3a4a6a", "#8a7a7a", "#d09a6a", "#f0c890"], "#c08040", 0.1, 0, 0.4, 0.2)),
  Z("rustridge", "RUST RIDGE", "scrap", ["#7a3a22", "#70341e"], ["#33282a", "#3a2e2f"], ["#e0582c", "#3a2420"], "#ffb02e", ["clear", "fog"],
    S(["#1a1030", "#4a1e3a", "#a8402a", "#f08a3a"], "#ff5a2a", 0.12, 0.3, 0.05, 0.7)),
  Z("mainstreet", "MAIN STREET", "town", ["#8a8a92", "#80808a"], ["#3a3a46", "#40404c"], ["#f4f4f4", "#3a7bd5"], "#f4f4f4", ["clear"],
    S(["#3a7ad8", "#5a9aea", "#9acaf4", "#dcefff"], "#ffffff", 0, 0, 0.6, 0)),
  Z("fair", "COUNTY FAIR", "town", ["#4a8a3a", "#428234"], ["#3a3a46", "#40404c"], ["#ff4f5e", "#ffd23a"], "#ffd23a", ["clear"],
    S(["#2a2a6a", "#7a3a8a", "#ff7a5a", "#ffc27a"], "#ff8a3a", 0.08, 0.15, 0.1, 0.8)),
  Z("pier", "THE PIER", "beach", ["#a88a62", "#9e8058"], ["#3a3a48", "#41414f"], ["#ff4fd8", "#4fd1ff"], "#ffd23a", ["clear"],
    S(["#2b1652", "#7a2b6e", "#ff6a4d", "#ffb35c"], "#ff6a2e", 0.08, 0.1, 0.12, 0.8)),
  Z("bridge", "THE BRIDGE", "city", ["#2a4a6a", "#24425e"], ["#3a3a46", "#41414e"], ["#d9363e", "#f4f4f4"], "#f4f4f4", ["clear", "fog", "rain"],
    S(["#141a48", "#2a3a7a", "#6a7ab8", "#e0a0a0"], "#3a4a8a", 0.12, 0.3, 0.02, 0.9)),
  Z("tunnel", "THE TUNNEL", "monaco", ["#3a3530", "#35302b"], ["#2c2c34", "#31313a"], ["#ffd23a", "#2a2a2a"], "#ffd23a", ["clear"],
    S(["#14141a", "#1a1a22", "#22222c", "#2a2a34"], "#ffb040", 0.18, 0, -0.4, 1, { noMoon: true }), { noTraffic: true }),
  Z("casino", "CASINO SQUARE", "monaco", ["#d9d2c0", "#cfc7b3"], ["#2f2f3a", "#363642"], ["#d9b25a", "#2a2a3a"], "#fff3c0", ["clear"],
    S(["#0a0a28", "#1a1648", "#3a2a60", "#6a3a6a"], "#2a2a6a", 0.2, 0.7, -0.3, 1)),
  Z("slot", "SLOT CANYON", "desert", ["#b0502e", "#a64a2a"], ["#3d3434", "#443a3a"], ["#f4f4f4", "#e0582c"], "#ffd23a", ["clear", "sand"],
    S(["#3a6ad0", "#6a9ae0", "#d0a080", "#f0c090"], "#ff8a4a", 0.1, 0, 0.7, 0), { noTraffic: true }),
  Z("ghost", "GHOST TOWN", "desert", ["#c9a070", "#bf9668"], ["#4a3e36", "#52463d"], ["#e8d8b8", "#8a5a3a"], "#e8d8b8", ["sand", "clear"],
    S(["#2a2040", "#6a3a4a", "#c0704a", "#e8b070"], "#c07040", 0.14, 0.2, 0.08, 0.5)),
  Z("observatory", "THE OBSERVATORY", "summit", ["#e8eef8", "#dce4f2"], ["#363846", "#3c3e4d"], ["#f4f4f4", "#3a7bd5"], "#ffd23a", ["snow", "clear"],
    S(["#02040f", "#06102a", "#102050", "#243a70"], "#3a5aaa", 0.16, 1, -0.4, 0.6)),
  Z("burnt", "BURNT FOREST", "volcano", ["#4a4440", "#433e3a"], ["#2a2626", "#302b2b"], ["#ff6a2e", "#3a3030"], "#ffb02e", ["ash", "fog"],
    S(["#2a1a1a", "#5a2a1a", "#a0502a", "#d08a4a"], "#ff6a2a", 0.14, 0, 0.2, 0.4)),
  Z("crater", "CRATER RIM", "volcano", ["#1e1414", "#241818"], ["#1a1616", "#201b1b"], ["#ff3b1a", "#ffd23a"], "#ff6a2e", ["ash"],
    S(["#0a0202", "#300806", "#8a1a0a", "#ff5a1a"], "#ff2a0a", 0.2, 0.1, -0.3, 0.9), { noTraffic: true }),
  Z("moonbase", "MOONBASE", "moon", ["#9a9aa4", "#90909a"], ["#3d3d45", "#44444d"], ["#f4f4f4", "#3a7bd5"], "#4fd1ff", ["clear"],
    S(["#000000", "#03030a", "#07071a", "#0c0c22"], "#2a2a50", 0.1, 1, -0.5, 0.9, SPACE), { noTraffic: true }),
  Z("earthrise", "EARTHRISE", "moon", ["#7a7a84", "#70707a"], ["#3d3d45", "#44444d"], ["#f4f4f4", "#8a8a94"], "#ffffff", ["clear"],
    S(["#000000", "#02030c", "#061024", "#0c1c3a"], "#2a4a8a", 0.12, 1, -0.5, 0.6, SPACE), { noTraffic: true }),
  Z("skyclouds", "ABOVE THE CLOUDS", "neon", ["#f4e8f0", "#ecdcea"], ["#2a2a3c", "#303046"], ["#ff4fd8", "#f4f4f4"], "#4fd1ff", ["clear"],
    S(["#3a1a6a", "#8a3a9a", "#ff7ab8", "#ffd0a0"], "#ff8ad0", 0.08, 0.2, 0.15, 0.6)),
  Z("skyholo", "HOLO CITY", "neon", ["#1a1440", "#16113a"], ["#1e1e30", "#24243a"], ["#4fd1ff", "#ff4fd8"], "#5dff8f", ["clear", "rain"],
    S(["#05030f", "#120a30", "#2a1060", "#4a1a7a"], "#6a2aff", 0.18, 0.8, -0.4, 1)),
  Z("skystorm", "THE STORM", "neon", ["#3a3a5a", "#34344f"], ["#22222e", "#282834"], ["#ffd23a", "#22222e"], "#ffd23a", ["rain"],
    S(["#0a0f1a", "#1a2a3a", "#2a4a5a", "#4a7a6a"], "#2aff9a", 0.1, 0.5, -0.4, 1)),
  Z("space", "DEEP SPACE", "moon", ["#0a0a1e", "#0e0e26"], ["#1a1a3a", "#20204a"], ["#4fd1ff", "#c070ff"], "#ffffff", ["clear"],
    S(["#000004", "#04021a", "#0a0630", "#140a40"], "#4a2aaa", 0.12, 1, -0.5, 0.8, SPACE), { noTraffic: true }),
  Z("asteroids", "ASTEROID BELT", "moon", ["#14101e", "#181424"], ["#24203a", "#2a2644"], ["#ffb02e", "#3a3050"], "#ffd23a", ["clear"],
    S(["#020206", "#0a0614", "#140a20", "#1e1030"], "#8a5a2a", 0.1, 1, -0.5, 0.8, SPACE), { noTraffic: true }),
  Z("comet", "COMET TAIL", "moon", ["#06102a", "#081430"], ["#1a2448", "#202a52"], ["#7df9ff", "#ffffff"], "#7df9ff", ["clear"],
    S(["#000208", "#02061a", "#06123a", "#0a2050"], "#4ad0ff", 0.12, 1, -0.5, 0.8, SPACE), { noTraffic: true }),
  Z("fountains", "FOUNTAIN ROW", "gold", ["#e8dcb0", "#dccf9e"], ["#2a1f05", "#33260a"], ["#ffd23a", "#fff3a0"], "#fff3a0", ["clear"],
    S(["#2a0b5e", "#6a1f98", "#d04fb8", "#ffb05a"], "#ffb000", 0.06, 0.4, -0.1, 1)),
  Z("tower", "VROOMILLION TOWER", "gold", ["#8a1a2a", "#7e1626"], ["#2a1f05", "#33260a"], ["#ffd23a", "#fff3a0"], "#fff3a0", ["clear"],
    S(["#0a0420", "#2a0b5e", "#8a1fa8", "#ffd23a"], "#ffb000", 0.08, 0.7, -0.3, 1)),
];
export const SECTION_BY_ID = Object.fromEntries(SECTION_ZONES.map((z) => [z.id, z]));
// skies for the base zones a track uses that don't have one of their own (chase.js DEST_SKY has the rest)
export const BASE_SKIES = {
  coast: S(["#1f6fc8", "#3d94e6", "#86c8f4", "#d8f2ff"], "#ffffff", 0, 0, 0.7, 0),
  desert: S(["#2a64c0", "#5a90d8", "#e0b080", "#f8d8a0"], "#ff9a4a", 0.06, 0, 0.75, 0),
  alpine: S(["#2458b0", "#4a84d8", "#a8ccf0", "#eef6ff"], "#ffffff", 0, 0, 0.6, 0),
  neon: S(["#0b0628", "#1d0f48", "#3d1660", "#62205f"], "#3a1a6a", 0.2, 0.6, -0.3, 1),
};
// zones with no traffic to overtake (no room, or no roads like that in space)
export const NO_TRAFFIC = new Set(SECTION_ZONES.filter((z) => z.noTraffic).map((z) => z.id));
// the base zone a section draws like where it has nothing of its own
export const lookOf = (id) => SECTION_BY_ID[id]?.like || id;

// ---------- drawing hooks (filled in by section) ----------
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mod = (a, n) => ((a % n) + n) % n;

// The far skyline behind the road. s: the ChaseScene; lit: only the lights (the night pass).
// ridge(par, colour, h1, f1, h2, f2): chase.js's rolling hills helper. Returns false if it has nothing.
export function sectionSkyline(s, g, id, lit, ridge) {
  const fn = SKYLINES[id];
  if (!fn) return false;
  fn(s, g, lit, ridge);
  return true;
}
// The big thing on the skyline now and then. Returns false if it has nothing.
export function sectionLandmark(s, g, id, lit) {
  const fn = LANDMARKS[id];
  if (!fn) return false;
  fn(s, g, lit);
  return true;
}
// What stands beside the road at segment i. c: { i, p, push(p, img, off, extra), side, far, roll, spr }.
export function sectionRoadside(id, c) {
  const fn = ROADSIDE[id];
  if (!fn) return false;
  fn(c, sprites());
  return true;
}
// Over the road (tunnel ceilings, bridge cables, canyon walls): drawn after the road and before cars.
export function sectionOverhead(s, g, pts, id) {
  OVERHEAD[id]?.(s, g, pts);
}

const SKYLINES = {};
const LANDMARKS = {};
const ROADSIDE = {};
const OVERHEAD = {};
// ground bits by the road (scenery.js bits() names, or SECTION_BITS below)
export const SECTION_GROUND = {};
// mountain ranges behind the skyline (scenery.js MOUNTAINS format)
export const SECTION_MOUNTAINS = {};
// how cloudy each section's sky is (0 to 1)
export const SECTION_CLOUDS = {};

// ---------- sprites ----------
// a small pixel canvas from rows of characters
function art(rows, pal) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(...rows.map((r) => r.length));
  cv.height = rows.length;
  const g = cv.getContext("2d");
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  return cv;
}
// a dark outline around a sprite, so it reads against any background
function outline(src, colour = "#14101e") {
  const cv = document.createElement("canvas");
  cv.width = src.width + 2;
  cv.height = src.height + 2;
  const g = cv.getContext("2d");
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(src, dx, dy);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = colour;
  g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = "source-over";
  g.drawImage(src, 1, 1);
  return cv;
}
// a sprite drawn with code: draw(g) on a w x h canvas
function paint(w, h, draw) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d"), (x, y, ww, hh, c) => { cv.getContext("2d").fillStyle = c; cv.getContext("2d").fillRect(x, y, ww, hh); });
  return cv;
}
let SPRITES = null;
function sprites() {
  if (SPRITES) return SPRITES;
  SPRITES = {};
  for (const make of SPRITE_MAKERS) make(SPRITES);
  return SPRITES;
}
const SPRITE_MAKERS = [];
// extra ground bits, merged into scenery.js bits() by chase.js
let BITS = null;
export function sectionBits() {
  if (BITS) return BITS;
  BITS = {};
  for (const make of BIT_MAKERS) make(BITS);
  return BITS;
}
const BIT_MAKERS = [];

export { art, outline, paint, hash, mod, SKYLINES, LANDMARKS, ROADSIDE, OVERHEAD, SPRITE_MAKERS, BIT_MAKERS };

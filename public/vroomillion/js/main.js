import { CARS, CLASSES, GIFT_CARS, EVENT_CARS, carById, carSprite, rearSprite, painted, paintsFor, rarityOf, rarityClass, RARITIES, COLLECTION, PREMIUM, premiumFor, fairCar } from "./cars.js";
import {
  TIERS, ROUNDS, ANSWER_SECONDS, buildIndex, judge, rankedLists, onlineTier, metresFor, applyFenderBender, effectTier, EQUAL_CAR, CRAZY_METRES, tossWinner, roundMetres,
  payout, soloPayout, exampleAnswer, article, withArticle, racesToAfford,
  dayKey, canRace, deckLocked, deckNeedsClaim, LOCKED_DECKS, TRIAL_DECKS, dailyDone, dailyLeft, nextDaily, markDaily, DAILY_RACES, FREE_PLAY, normalize,
  isJackpot, CRAZY_TOP,
  DESTINATIONS, destinationFor, blockedBy, carReach, classRank, EXCLUSIVE_CAR, tunedCar, levelFor, xpForLevel, MAX_LEVEL, PAINT_LEVELS, migrateUpgrades, mergeProgress, cleanCounts,
  levelLooks, raceTrackFor, cityOpen, recordTrack, updateRecords, firstSaid, CLASS_ORDER, MAX_PROMPTS, RACE_SECONDS, TRACK_LENGTH, DAILY_LENGTH, TRACKS, trackById, tracksFor, racePower, scaleTrack, legCap, raceResult, compareResults, resultText, clockText, medalFor,
} from "./logic.js";

// ---- the race to the finish line: how results and medals read ----
const MEDAL_ICON = { gold: "🥇", silver: "🥈", bronze: "🥉" };
const MEDAL_NAME = { gold: "GOLD", silver: "SILVER", bronze: "BRONZE" };
const TILT = [-4, 3, -2, 5, -3, 2, -5, 4, -1]; // how the passport's stickers sit on the page
// today's daily result, for the title screen: "6 PROMPTS · 1:42" or "DNF · 1.8 KM"
function dailyText(r) { return r.finished ? `${r.prompts} PROMPT${r.prompts > 1 ? "S" : ""} · ${clockText(r.ms)}` : `DNF · ${(r.metres / 1000).toFixed(1)} KM`; }
// a daily result, short, for a leaderboard row: "6 · 1:42", "DNF · 1.8 KM" (a score from before the
// finish line: its distance)
function boardResult(r) { return r.prompts == null ? `${(r.metres || 0).toLocaleString("en-US")} M` : r.finished ? `${r.prompts} · ${clockText(r.ms)}` : `DNF · ${(r.metres / 1000).toFixed(1)} KM`; }
import * as audio from "./audio.js";
import { Scene } from "./scene.js";
import { ChaseScene, setFestive } from "./chase.js";
import { shareCard, saveShareCard, drawShareCard } from "./share.js";
import { prefetchDeep, deepAnswers } from "./deep.js";
import { CHANGELOG } from "./changelog.js";
import { raceScore, SCORE_MAX, standing } from "./score.js";
import { curvePanel, curveNote } from "./curve.js";
import { applySeason, syncSeason, toggleXmasLook, xmasLookLabel, xmasLookOn, xmasSeason } from "./theme.js";
import { Places, PLACE_OF, withoutRacers } from "./places.js";
import { createDrive } from "./drive.js";
import { withCatalogRarity } from "./rarity-apply.js";
import { displayPrompt } from "./catalog/wording.js";
import { WorldScene, loadMap } from "./world.js";
import { DriveInScene } from "./drivein.js";
import { TourScene } from "./tour.js";
import { SleighScene } from "./sleigh.js";
import { flyover, presentCanvas } from "./presents.js";
import { makeRig } from "./revshift.js";
import { makeDive, miniTach, hudTop } from "./tachdive/dive.js";
import { povView } from "./tachdive/timing.js";
import { carForAnswer, addCard, cleanCards, cardRarity } from "./cardrop/cards.js";
import { playCardReveal } from "./cardrop/reveal.js";
import { collectionView } from "./cardrop/collection.js";
// CAR DROPS: a right answer reveals a collectible car card instead of TACH DIVE's rev-counter dive.
// false brings the TACH DIVE reveal back (its code is untouched below).
const CAR_REVEAL = true;
import { povSlow } from "./tachdive/cabin.js";
import { DAILY, XMAS, MILESTONES as QUEST_MILESTONES, questState, raceEvents, addEvents, progressOf, claimable } from "./quests.js";
import { StadiumScene } from "./stadium.js";
import { WordScene } from "./wordscene.js";
// The prompt catalog (racepick.js and js/catalog, about 760 KB) is only needed to pick a race, so it
// loads in the background like the answer lists below instead of holding up the title screen.
let pickRace, dailyRace, famKey, familyOf, answerSlug, poolFamilies;
const racepickLoaded = import("./racepick.js").catch(() => import("./racepick.js")).then((m) => ({ pickRace, dailyRace, famKey, familyOf, answerSlug, poolFamilies } = m));

// The built-in answer lists (the game's original prompts, now part of the catalog) are about 2 MB, so they load in the background while the title screen is up
// instead of holding up the first screen. Races wait for them (usually long since done).
let QUESTIONS = [];
let questionsReady = false;
const buildHere = () => import("./data.js").then(({ QUESTIONS: hand }) => hand);
const buildInWorker = () => new Promise((resolve, reject) => {
  const w = new Worker(new URL("./questions-worker.js", import.meta.url), { type: "module" });
  w.onmessage = (e) => { resolve(e.data); w.terminate(); };
  w.onerror = (e) => { e.preventDefault?.(); w.terminate(); reject(new Error("worker failed")); };
});
const questionsLoaded = Promise.all([(typeof Worker === "function" ? buildInWorker().catch(buildHere) : buildHere()), racepickLoaded]).then(([all]) => {
  QUESTIONS = all;
  questionsReady = true;
  if (current === "leagues") renderLeagues();
  if (current === "versus") renderVersus();
  return QUESTIONS;
});

const $ = (id) => document.getElementById(id);
// per-frame readouts: only touch the page when the text actually changes (each change costs a layout)
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const money = (n) => (n >= 1e9 ? "$" + (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, "") + "B" : "$" + Math.round(n).toLocaleString("en-US"));

// Build DOM without innerHTML.
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
}

// ---------- save data ----------
const SAVE_KEY = "vroomillion.v1";
const fresh = () => ({
  cash: 0, owned: ["rustbucket"], car: "rustbucket", deck: "classic", muted: false,
  races: 0, wins: 0, vrooms: 0, deep: 0, best: 0, lastRunDay: null, seen: [],
  passport: {}, // the CLASSIC PASSPORT (from before the finish line): destination id -> best distance there
  tracks: {}, // the passport's track pages: track id -> { prompts, ms, medal }, the best finish there
});
// Progress is saved on this device whether or not there's an account. Three copies keep it safe:
// the main save, a backup copy on the device (a damaged save never overwrites a good one), and a copy
// on the server under an anonymous device ID, which brings it back if the browser loses its storage
// (iPhone Safari clears a site's data after 7 days without a visit).
const BACKUP_KEY = SAVE_KEY + ".backup";
const readSave = (key) => {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "null");
    return raw && typeof raw === "object" && Array.isArray(raw.owned) ? raw : null;
  } catch { return null; }
};
const tidy = (s) => {
  if (s.upgrades) { Object.assign(s, migrateUpgrades(s)); delete s.upgrades; } // ENGINE / NITRO upgrades became car levels
  if (!s.carXp || typeof s.carXp !== "object") s.carXp = {};
  if (!s.paint || typeof s.paint !== "object") s.paint = {};
  if (!s.passport || typeof s.passport !== "object") s.passport = {};
  if (!s.tracks || typeof s.tracks !== "object" || Array.isArray(s.tracks)) s.tracks = {};
  if (!s.records || typeof s.records !== "object" || Array.isArray(s.records)) s.records = {};
  s.cards = cleanCards(s.cards); // CAR DROPS: car id -> how many times it was revealed
  for (const [id, p] of Object.entries(s.tracks)) if (!p || !Number.isInteger(p.prompts) || !Number.isFinite(p.ms)) delete s.tracks[id];
  cleanCounts(s); // "$NaN" from a damaged save
  if (!s.owned.includes(s.car)) s.car = s.owned[0] || "rustbucket";
  // a damaged or edited save can hold junk numbers: fall back to the fresh values
  const base = fresh();
  for (const k of ["cash", "races", "wins", "vrooms", "deep", "best"]) {
    if (typeof s[k] !== "number" || !Number.isFinite(s[k]) || s[k] < 0) s[k] = base[k];
  }
  // Unlimited comes from the logged-in account on the server, never from this save.
  delete s.unlimited;
  delete s.receipt;
  return s;
};
const stored = readSave(SAVE_KEY) || readSave(BACKUP_KEY);
let save = tidy({ ...fresh(), ...(stored || {}) });
// A reload or crash in the middle of today's daily race gives it back (same prompts, from round 1)
// instead of using up the day. Quitting or finishing clears save.dailyRun, so those still count.
if (save.dailyRun) {
  const { day, n } = save.dailyRun;
  if (day === new Date().toISOString().slice(0, 10) && save.daily?.day === day && save.daily.done && save.daily.done[n] === 0) {
    const { [n]: _undone, ...rest } = save.daily.done;
    save.daily = { day, done: rest };
  }
  delete save.dailyRun;
}
// One home: vroomillion.com. A copy of the game on another address (vroomillion.vercel.app...) sends the
// player there and brings their progress along in the link, because saves live per address. The real
// site only takes it into a browser with no progress of its own, so a link can never overwrite a save.
const HOME = "vroomillion.com";
(() => {
  const host = location.hostname;
  if (host.endsWith(".vercel.app") || host.endsWith(".workers.dev")) {
    const { acctSeen, ...keep } = save; // the account's own history comes back when they log in
    const bytes = new TextEncoder().encode(JSON.stringify(keep));
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    location.replace(`https://${HOME}/vroomillion/${location.search}#move=${encodeURIComponent(btoa(bin))}`);
    return;
  }
  if (!location.hash.startsWith("#move=")) return;
  try {
    const bin = atob(decodeURIComponent(location.hash.slice(6)));
    const incoming = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    const freshHere = !stored || (!save.races && !save.cash && save.owned.length <= 1);
    if (freshHere && incoming && Array.isArray(incoming.owned)) {
      save = tidy({ ...fresh(), ...incoming });
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); localStorage.setItem(BACKUP_KEY, JSON.stringify(save)); } catch { /* private mode */ }
    }
  } catch { /* a broken link: just play */ }
  history.replaceState(null, "", location.pathname + location.search);
})();
let backupTimer = 0;
const persist = () => {
  save.savedAt = Date.now();
  const text = JSON.stringify(save);
  try { localStorage.setItem(SAVE_KEY, text); localStorage.setItem(BACKUP_KEY, text); } catch { /* storage full or private mode */ }
  // the server copy, half a minute after the last change (leaving or hiding the page sends it at once).
  // Each copy is a database write, so a burst of changes is sent once.
  clearTimeout(backupTimer);
  backupTimer = setTimeout(sendBackup, 30000);
};
let lastBackup = "";
function sendBackup() {
  clearTimeout(backupTimer);
  backupTimer = 0;
  // nothing changed since the last copy (only the save time): skip it
  const { savedAt, ...content } = save;
  const text = JSON.stringify(content);
  if (text !== lastBackup) {
    try {
      fetch("/api/vroomillion/device-save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ save }), keepalive: true })
        .then((r) => { if (r.ok) lastBackup = text; }).catch(() => {});
    } catch { /* offline or no server */ }
  }
  // logged in: the account's copy too (only once this device has merged with it, so nothing is overwritten)
  if (account?.email && progressFor === account.email) {
    const { seen, acctSeen, seenMergedFor, progressOwner, ...progress } = save;
    try {
      fetch("/api/vroomillion/progress", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ save: progress }), keepalive: true }).catch(() => {});
    } catch { /* offline: the next save sends it */ }
  }
}
// Account progress: on log-in (and each visit while logged in) the account's copy and this device's save
// are merged, so progress follows the player to every device and nothing earned on either is lost.
let progressFor = null;
async function syncProgress() {
  const email = account?.email;
  if (!email) { progressFor = null; return; }
  try {
    const { res, body } = await api("progress");
    if (!res.ok || account?.email !== email) return;
    const before = JSON.stringify(save);
    // this device's progress belongs to another account: start from this account's own
    const mine = !save.progressOwner || save.progressOwner === email
      ? save : { ...fresh(), seen: save.seen, muted: save.muted, deck: save.deck };
    save = tidy(mergeProgress(mine, body.save));
    save.progressOwner = email;
    progressFor = email;
    persist();
    if (backupTimer) sendBackup(); // send the merged copy now, not in four seconds
    applyGifts(); // the merged save only keeps gifted cars this account really has
    if (JSON.stringify(save) !== before && current !== "race") { audio.setMuted(save.muted); renderCash(); show(current); }
  } catch { /* offline: tried again next visit */ }
}
// leaving the page: send a pending backup straight away
addEventListener("pagehide", () => { if (backupTimer) sendBackup(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && backupTimer) sendBackup(); });
// ask the browser not to clear the game's storage (Chrome and Firefox honour this)
navigator.storage?.persist?.().catch(() => {});
// nothing saved on this device: get this device's progress back from the server, if it has a copy
const restoring = stored ? Promise.resolve(false) : fetch("/api/vroomillion/device-save", { cache: "no-store" })
  .then((r) => (r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : null))
  .then((body) => {
    if (!body?.save || !Array.isArray(body.save.owned) || readSave(SAVE_KEY)) return false;
    save = tidy({ ...fresh(), ...body.save });
    try { const t = JSON.stringify(save); localStorage.setItem(SAVE_KEY, t); localStorage.setItem(BACKUP_KEY, t); } catch { /* ignore */ }
    return true;
  })
  .catch(() => false);
if (stored) persist(); // keeps the server copy and the backup up to date from the first visit

// ---------- scene loop ----------
// Menus show a side-on banner; races use the behind-the-car road. Both draw on one canvas.
const sideScene = new Scene($("scene"));
applySeason(); // the CHRISTMAS LOOK (theme.js): on through the season unless the player switched it off
setFestive(xmasLookOn()); // snow on the road while the look is on
const chaseScene = new ChaseScene($("scene"));
let scene = chaseScene;
const places = new Places($("scene"), chaseScene); // each menu screen is a place on the road
// WORLD TOUR races on a map of the world instead of the road
const worldScene = new WorldScene($("scene"));
places.world = worldScene;
// BOX OFFICE races at the drive-in
const driveInScene = new DriveInScene($("scene"));
places.drivein = driveInScene;
const tourScene = new TourScene($("scene"));
places.tour = tourScene;
const stadiumScene = new StadiumScene($("scene"));
places.stadium = stadiumScene;
const sleighScene = new SleighScene($("scene"));
const wordScene = new WordScene($("scene")); // WORD PLAY's own race: letter tiles over a word-game board (not one of the $5 THEMED modes)
wordScene.onLetter = () => audio.sfx.tick?.(); // a quiet blip as each tile lights
driveInScene.weak = () => !!(chaseScene.lite || chaseScene.trim) || povSlow(); // a slow phone: the first-person views drop their extras
places.sleigh = sleighScene;
// THEMED MODES: each has its own home screen (a "place"), its own race scene and a $5 one-time unlock.
// ids: the prefix of its home screen's elements (index.html), e.g. wt-go, wt-status.
const THEMED = {
  geo: { name: "WORLD TOUR", price: 500, screen: "worldtour", ids: "wt", scene: () => worldScene, go: "▶ HIT THE ROAD",
    info: "280+ PLACES PROMPTS · REAL WORLD MAP", card: "Name places · drive the real world map" },
  film: { name: "BOX OFFICE", price: 500, screen: "boxoffice", ids: "bo", scene: () => driveInScene, go: "▶ ROLL THE TRAILER",
    info: "300+ MOVIES & TV PROMPTS · DRIVE-IN THEATRE", card: "Movies & TV · your answer plays at the drive-in" },
  music: { name: "ON TOUR", price: 500, screen: "ontour", ids: "ot", scene: () => tourScene, track: "tour", go: "▶ START THE TOUR",
    info: "380+ MUSIC PROMPTS · A TOUR BUS ON THE NIGHT HIGHWAY", card: "Music · every answer is a gig round the world" },
  sport: { name: "STADIUM RUN", price: 500, screen: "stadium", ids: "sr", scene: () => stadiumScene, go: "▶ ON YOUR MARKS",
    info: "150+ SPORTS PROMPTS · LAPS OF THE STADIUM", card: "Sports · every answer is a lap of the stadium" },
  // a limited-time event: open to UNLIMITED players (and admins) until it ends, not sold on its own.
  // Finish SLEIGH_RACES races in it and Santa's sleigh is yours.
  xmas: { name: "CHRISTMAS", screen: "christmas", ids: "xm", scene: () => sleighScene, track: "xmas", go: "▶ TAKE OFF", event: true,
    ends: Date.parse("2027-01-02T10:00:00Z"), // the end of New Year's Day, even in Hawaii
    info: "45+ CHRISTMAS PROMPTS · SANTA'S ROUND THE WORLD", card: "Christmas trivia · fly Santa's sleigh round the world", tag: "LIMITED TIME" },
};
const POV_GLIDE_MS = 300; // after a tap skips the boost, how long the first-person view takes to glide back out
const smoothstep = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const SLEIGH_RACES = 5;
const SLEIGH = EVENT_CARS.find((c) => c.id === "sleigh26");
// an event mode is open until it ends; the others always are
const modeOpen = (id) => !THEMED[id]?.ends || Date.now() < THEMED[id].ends;
const shownModes = () => Object.keys(THEMED).filter(modeOpen).sort((a, b) => (THEMED[b].event ? 1 : 0) - (THEMED[a].event ? 1 : 0)); // an event first
const THEMED_IDS = Object.keys(THEMED);
// the scene a themed race uses (the results screen keeps it too)
const themedScene = () => (race && (current === "race" || current === "results") ? (THEMED[race.themed] ? THEMED[race.themed].scene() : race.words ? wordScene : null) : null);
// the garage: drag (or swipe) across the showroom at the top to spin your car on the turntable
{
  let lastX = 0, lastT = 0, id = null;
  const inShowroom = (e) => current === "garage" && e.clientY < (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--place-top")) || 200)
    && !e.target.closest("button, a, input, select, textarea, .screen, .topbar");
  window.addEventListener("pointerdown", (e) => {
    if (!inShowroom(e)) return;
    id = e.pointerId; lastX = e.clientX; lastT = performance.now();
    places.dragging = true; places.spinV = 0;
  });
  window.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    const now = performance.now();
    places.dragBy(e.clientX - lastX, (now - lastT) / 1000);
    lastX = e.clientX; lastT = now;
  });
  const end = (e) => { if (e.pointerId === id) { id = null; places.dragging = false; } };
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}
let last = performance.now();
let lastPlace = 0, placeDt = 0;
let frameErr = false;
function frame(now) {
  // one bad frame (a canvas call that throws) must never stop the loop: log it once and keep drawing
  requestAnimationFrame(frame);
  try { drawFrame(now); } catch (e) { if (!frameErr) { frameErr = true; console.error(e); } }
}
function drawFrame(now) {
  // the first frame's timestamp can be a hair before `last`; never step time backwards
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  const place = PLACE_OF[current];
  if (place) {
    // the menu places sit mostly behind panels and move slowly, so they're drawn at 30 fps (60 while
    // you spin the garage car) to save battery and keep scrolling smooth
    placeDt += dt;
    if (places.dragging || now - lastPlace >= 30) {
      lastPlace = now;
      chaseScene.paced = true;
      chaseScene.clearHi();
      places.update(Math.min(0.1, placeDt));
      places.carOff = drive.carHidden; // the drive-in transition parks its own car first (js/drive.js)
      places.draw(place, tuned(carById(save.car)));
      placeDt = 0;
    }
  } else {
    chaseScene.paced = false;
    scene.update(dt);
    if (drive.carHidden && current === "title") withoutRacers(chaseScene, () => scene.draw()); else scene.draw();
  }
}
requestAnimationFrame(frame);

// The drive-in transition (js/drive.js): opening a section drives your car to that section's place and parks it,
// then the section's interface arrives. show() calls drive.prepare() first and drive.start() last.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const drive = createDrive({
  stage: document.querySelector(".stage"), canvas: $("scene"), hi: $("scene-hi"),
  placeKey: (name) => (name === "title" ? "title" : PLACE_OF[name] || null), // the race and its results have no place to drive to
  // the place a screen is in, drawn right now (the snapshot the old place leaves behind), optionally without the player's car
  drawNow(name, noCar) {
    if (name === "title") {
      chaseScene.paced = false;
      if (noCar) withoutRacers(chaseScene, () => chaseScene.draw()); else chaseScene.draw();
      return;
    }
    chaseScene.paced = true;
    chaseScene.clearHi();
    places.carOff = !!noCar;
    try { places.draw(PLACE_OF[name], tuned(carById(save.car))); } finally { places.carOff = false; }
  },
  // where the car sits in a screen's place, in canvas pixels (the title and grid cars are seen from behind: a generic spot on the line)
  spot: (name) => (name === "title" ? { x: chaseScene.W / 2, y: chaseScene.carBottom, w: Math.max(70, Math.min(150, chaseScene.W * 0.24)) } : places.carRect),
  car: () => tuned(carById(save.car)), // the player's own car: equipped, levelled up, in their paint
  sprite: (car, frame) => carSprite(car, frame),
  rear: (car, frame) => rearSprite(car, frame),
  model: (car) => places.model(car), // the garage turntable's 3D car
  // how a screen's place shows the car, so the drive-in car can turn into exactly that (places.js target)
  target(name) {
    const car = tuned(carById(save.car));
    if (name !== "title" && PLACE_OF[name] !== "grid") return places.target(PLACE_OF[name], car);
    // the starting line (the title and the grid): the car seen from behind. Measure it with one draw that
    // includes it, then draw the frame again without it; both happen before the screen paints, so neither shows
    const draw = (noCar) => {
      if (name === "title") { if (noCar) withoutRacers(chaseScene, () => chaseScene.draw()); else chaseScene.draw(); return; }
      chaseScene.clearHi(); places.carOff = noCar;
      try { places.draw("grid", car); } finally { places.carOff = false; }
    };
    draw(false);
    const b = chaseScene.racers[0]?.box;
    draw(true);
    return b ? { kind: "rear", l: b.x, t: Math.round(b.y - b.h), w: Math.round(b.w), h: Math.round(b.h), frame: 0 } : null;
  },
  refresh: () => { lastPlace = 0; },
  lite: () => !!(chaseScene.lite || chaseScene.trim),
  reduced: () => reducedMotion.matches,
  sfx: (name) => { try { audio.sfx[name]?.(); } catch { /* sound is optional */ } },
});

// The road fills the whole window everywhere: on the title screen your car waits on the line, behind
// the other menus it runs on dimmed, and in a race it's the race.
// Pixel-perfect: the canvas is sized so each of its pixels is a whole number of the screen's real
// pixels (no uneven, soft scaling), at about 640 pixels across (less on a phone that's struggling).
function crispCanvas(cssW, cssH) {
  const dpr = window.devicePixelRatio || 1;
  const target = chaseScene.lite ? 480 : 640;
  const k = Math.max(1, Math.round((cssW * dpr) / target));
  const w = Math.ceil((cssW * dpr) / k), hgt = Math.ceil((cssH * dpr) / k);
  const cv = $("scene");
  cv.style.width = (w * k) / dpr + "px";
  cv.style.height = (hgt * k) / dpr + "px";
  // the full-resolution layer on top, for text drawn into the scene (the answer cards)
  const hi = $("scene-hi");
  if (hi) {
    if (hi.width !== w * k || hi.height !== hgt * k) { hi.width = w * k; hi.height = hgt * k; }
    hi.style.width = cv.style.width;
    hi.style.height = cv.style.height;
    chaseScene.setHi(hi, k);
    for (const t of THEMED_IDS) THEMED[t].scene().setHi(hi, k);
    wordScene.setHi(hi, k);
  }
  return { w, h: hgt, css: k / dpr }; // css: screen (CSS) pixels per canvas pixel
}
function fitScene() {
  scene = themedScene() || chaseScene;
  if (current !== "race") {
    if (window.innerWidth !== menuW) { menuW = window.innerWidth; menuH = largeViewportHeight(); }
    menuH = Math.max(menuH, window.innerHeight);
    const { w, h: ch, css } = crispCanvas(window.innerWidth, menuH);
    // the place's centrepiece fills the top of the screen; menu panels start below it
    document.documentElement.style.setProperty("--place-top", Math.round(Math.max(130, Math.min(250, ch * 0.26)) * css) + "px");
    places.inset = Math.round((document.querySelector(".topbar")?.offsetHeight || 60) / css);
    chaseScene.cssPx = css;
    for (const t of THEMED_IDS) THEMED[t].scene().cssPx = css;
    wordScene.cssPx = css;
    // the title screen keeps the sky clear behind the neon sign and tagline
    chaseScene.clearTop = 0;
    if (current === "title") requestAnimationFrame(() => {
      const tag = document.querySelector("#title-art .title-info:not(:empty)") || document.querySelector("#title-art .tagline");
      if (current === "title" && tag) chaseScene.clearTop = Math.round((tag.getBoundingClientRect().bottom + 22) / css);
      // your car parks just above the buttons, wherever they end up on this screen
      const stack = document.querySelector("#s-title .title-bottom");
      if (current === "title" && stack) {
        const top = stack.getBoundingClientRect().top / css;
        const want = Math.round(Math.max(ch * 0.42, Math.min(ch * (window.innerWidth < 600 ? 0.6 : 0.66), top - 4)));
        if (Math.abs(want - chaseScene.carBottom) > 2) chaseScene.resize(w, ch, want);
      }
    });
    // the car sits further up the road, with room under it for the start button
    scene.resize(w, ch, Math.round(ch * (window.innerWidth < 600 ? 0.6 : 0.66)));
    return;
  }
  const vv = window.visualViewport;
  const vw = window.innerWidth;
  const vh = vv ? vv.height : window.innerHeight;
  // Phone keyboards: the visible area shrinks, and iPhone Safari also scrolls the page up. The race is
  // pinned to the visible area (--vvtop / --vvh) so it never slides away, and while the keyboard is up
  // the road shrinks to a strip at the top so the prompt, timer and answer box all fit.
  if (vw !== fullW) { fullW = vw; fullH = 0; } // turned the phone: measure again
  fullH = Math.max(fullH, window.innerHeight, vh);
  const kb = document.activeElement === $("answer") && vh < fullH * 0.78;
  const root = document.documentElement.style;
  root.setProperty("--vvh", vh + "px");
  root.setProperty("--vvtop", (vv ? vv.offsetTop : 0) + "px");
  document.body.classList.toggle("kb", kb);
  const { w: iw, h: ih, css: k } = crispCanvas(vw, vh);
  chaseScene.clearTop = 0;
  chaseScene.cssPx = k; // so in-scene text can be sized for the screen
  for (const t of THEMED_IDS) THEMED[t].scene().cssPx = k;
  wordScene.cssPx = k;
  // room for the answer bar (one compact row on the keyboard), and the car a little further up the road
  const dock = Math.ceil((kb ? 74 : vw < 600 ? 150 : 128) / k);
  scene.resize(iw, ih, ih - dock - Math.round(kb ? 6 : ih * 0.05), !!chaseScene.glideNext); // nearest car sits above the answer bar
  chaseScene.glideNext = false;
  requestAnimationFrame(fitCard);
}
let menuW = 0, menuH = 0;
function largeViewportHeight() {
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none";
  document.body.append(probe);
  const h = probe.offsetHeight || window.innerHeight;
  probe.remove();
  return h;
}
let fitQueued = false;
function queueFit() {
  if (fitQueued) return;
  fitQueued = true;
  requestAnimationFrame(() => { fitQueued = false; fitScene(); lastPlace = 0; });
}
let fullH = 0, fullW = 0; // the tallest the visible area has been at this width (no keyboard)
window.addEventListener("orientationchange", () => setTimeout(fitScene, 300));

// Keep the question card above the road so it never hides the cars.

// "Name a country that borders France" -> lead "NAME A", subject "COUNTRY THAT BORDERS FRANCE";
// a 'starting with "M"' twist becomes its own chip.
function showQuestion(q) {
  const shown = displayPrompt(q.q); // (the catalog's wording stays the key for everything else; this is only what the player reads)
  const m = shown.match(/^(Name (?:an?|something|someone|any)\b)\s*(.*)$/i);
  let subject = m ? m[2] : shown;
  const twist = subject.match(/^(.*) starting with "([A-Z])"$/);
  if (twist) subject = twist[1];
  // "a" or "an" by the sound of what follows (some older prompts say "a Adam Sandler movie")
  const lead = m && /^name an?$/i.test(m[1]) ? "Name " + article(subject) : m?.[1];
  $("q-lead").textContent = lead ? lead.toUpperCase() : "";
  const qEl = $("question");
  qEl.textContent = subject.toUpperCase();
  $("q-twist").textContent = twist ? `STARTS WITH ${twist[2]}` : "";
  $("q-twist").classList.toggle("hidden", !twist);
  requestAnimationFrame(fitCard);
}

// shrink the question until it fits on two lines (three on narrow screens)
function fitQuestion() {
  const qEl = $("question");
  qEl.style.fontSize = "";
  const maxLines = window.innerWidth < 520 ? 3 : 2;
  let size = parseFloat(getComputedStyle(qEl).fontSize);
  for (let i = 0; i < 12 && size > 11; i++) {
    const lines = Math.round(qEl.scrollHeight / (size * 1.35));
    if (lines <= maxLines) break;
    size -= 1.5;
    qEl.style.fontSize = size + "px";
  }
}

function fitCard() {
  if (current !== "race") return;
  const card = $("q-card");
  const k = window.innerWidth / scene.W;
  const top = card.parentElement.getBoundingClientRect().top;
  // keyboard up: everything between the road strip and the answer box; otherwise above the nearest car
  const limit = document.body.classList.contains("kb")
    ? $("answer-zone").getBoundingClientRect().top - 6
    : scene.coverTop() * k; // roof + name tag of the nearest car
  const room = Math.max(60, Math.floor(limit - top - 6));
  card.style.maxHeight = room + "px";
  // the question never scrolls: tighten the card, then shrink the text, until it fits above the cars
  if (card.classList.contains("revealing")) return;
  card.classList.remove("tight");
  fitQuestion();
  if (card.scrollHeight <= room) return;
  card.classList.add("tight");
  const qEl = $("question");
  let size = parseFloat(getComputedStyle(qEl).fontSize);
  for (let i = 0; i < 12 && card.scrollHeight > room && size > 12; i++) {
    size -= 1;
    qEl.style.fontSize = size + "px";
  }
  // still too tall at the smallest readable size: let it overlap the car rather than cut it off
  if (card.scrollHeight > room) card.style.maxHeight = "none";
}
window.addEventListener("resize", queueFit);
let wasLite = false;
setInterval(() => { if (chaseScene.lite !== wasLite) { wasLite = chaseScene.lite; fitScene(); } }, 2000);
window.visualViewport?.addEventListener("resize", queueFit);
window.visualViewport?.addEventListener("scroll", () => {
  if (current !== "race") return;
  unscroll();
  document.documentElement.style.setProperty("--vvtop", window.visualViewport.offsetTop + "px");
});
// the keyboard opens and closes with the answer box
// any page scroll during a race (the keyboard opening) snaps straight back
function unscroll() { if (current === "race" && (window.scrollY || document.documentElement.scrollTop)) window.scrollTo(0, 0); }
window.addEventListener("scroll", unscroll, { passive: true });
$("answer").addEventListener("focus", () => { unscroll(); fitScene(); requestAnimationFrame(() => { unscroll(); fitScene(); }); setTimeout(fitScene, 120); setTimeout(fitScene, 350); setTimeout(fitScene, 700); });
$("answer").addEventListener("blur", () => setTimeout(fitScene, 350));

// Where the real clock is in the scene's day (0 sunrise, 0.22-0.5 day, 0.72 sunset, 0.9-1.25 night, 1.45 dawn)
function clockPhase(d = new Date()) {
  const hr = d.getHours() + d.getMinutes() / 60;
  const K = [[0, 1.1], [4.5, 1.25], [5.9, 1.44], [6, 0], [9, 0.22], [15, 0.5], [18.6, 0.72], [20.6, 0.9], [22.5, 1.05], [24, 1.1]];
  for (let i = 0; i < K.length - 1; i++) {
    const [h0, p0] = K[i], [h1, p1] = K[i + 1];
    if (hr >= h0 && hr <= h1) return h1 === h0 ? p1 : p0 + (p1 - p0) * ((hr - h0) / (h1 - h0));
  }
  return 0.5;
}
// The title screen: your car on the start line, engine idling, the sky as it is outside right now.
let attractCar = null;
function attract() {
  chaseScene.todBase = clockPhase();
  chaseScene.parked = true;
  chaseScene.speed = 0;
  if (attractCar !== save.car || !chaseScene.racers.length) {
    attractCar = save.car;
    chaseScene.setRacers([{ car: tuned(carById(save.car)), label: "P1", color: "#4fd1ff", lane: 1 }]);
  }
}
// the engine ticks over now and then while it waits (a little exhaust puff)
setInterval(() => { if (current === "title" && chaseScene.parked && !document.hidden) chaseScene.rev(0.35); }, 3200);

// ---------- chrome ----------
let shownCash = save.cash;
function renderCash(animate) {
  const el = $("cash");
  if (!animate) {
    shownCash = save.cash;
    el.textContent = money(shownCash);
    return;
  }
  const from = shownCash;
  const to = save.cash;
  const start = performance.now();
  el.classList.add("pop");
  const step = (now) => {
    const k = Math.min(1, (now - start) / 900);
    shownCash = from + (to - from) * k;
    el.textContent = money(shownCash);
    if (k < 1) requestAnimationFrame(step);
    else el.classList.remove("pop");
  };
  requestAnimationFrame(step);
}

function renderSound() {
  // one speaker icon everywhere (crossed out when muted)
  for (const id of ["btn-sound", "btn-sound-race", "ico-sound"]) {
    const b = $(id);
    b.classList.toggle("muted", !!save.muted);
    b.setAttribute("aria-pressed", String(!save.muted));
    b.setAttribute("aria-label", save.muted ? "Sound off. Turn it on" : "Sound on. Turn it off");
  }
}

// ---------- daily free run + unlimited ----------
// Daily races change at midnight UTC, the same moment for everyone (so they can share a leaderboard).
const dday = () => new Date().toISOString().slice(0, 10);
const msToUtcMidnight = () => { const n = new Date(); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime(); };
function timeLeft() {
  const m = Math.ceil(msToUtcMidnight() / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}H ${m % 60}M` : `${m}M`;
}

function renderDaily() {
  const box = $("daily");
  box.textContent = "";
  const today = dday();
  drawDailyHero(today);
  if (FREE_PLAY) {
    box.append(h("div", { class: "daily-line good", text: "★ FREE PLAY — RACE AS MUCH AS YOU LIKE" }));
  } else if (unlimitedNow() && account.trialEndsAt) {
    box.append(h("div", { class: "daily-line good", text: `★ FREE UNLIMITED · ${trialLeft()} LEFT` }),
      h("button", { class: "btn small unlock-cta", type: "button", text: "KEEP UNLIMITED FOREVER — $5", onclick: () => { audio.sfx.click(); openPaywall("trial"); } }));
  } else if (unlimitedNow()) {
    box.append(h("div", { class: "daily-line good", text: `★ UNLIMITED — ${account.email.toUpperCase()}` }));
  }
  // once the daily is done, the result card above the big button links to the leaderboard
}

// The first and biggest button on the title screen: today's daily race, or (once it's played) how you
// did and the leaderboard. New players also get three steps telling them exactly what to do.
function drawDailyHero(today) {
  // a limited-time event: a banner on the home screen and a line in the menu while it's on
  $("btn-xmas").classList.toggle("hidden", !modeOpen("xmas"));
  const btn = $("btn-daily");
  const n = nextDaily(save, today);
  const done = dailyDone(save, today);
  const st = streakNow();
  const free = unlimitedNow() || FREE_PLAY;
  // today's race and the streak, bottom left under the big button (STREAK 0 is a start)
  const dayLabel = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
  $("daily-meta").textContent = `DAILY · ${dayLabel} · STREAK ${st}`;
  // the info line under the sign: the whole game in one line
  $("daily-status").textContent = `${(DAILY_LENGTH / 1000).toFixed(1)} km · 3:00 clock · rarer answers go further`;
  btn.classList.toggle("done", !n && free);
  const result = $("daily-result");
  result.textContent = "";
  result.classList.toggle("hidden", !!n);
  if (n) {
    btn.textContent = "▶ HIT THE GAS ◀";
    btn.onclick = () => launchFromLine({ mode: "solo", daily: n });
  } else {
    // done: today's result takes the big spot, and racing on is the smaller button below it
    const m = Object.values(done).find((v) => typeof v === "number" && v > 0);
    const res = save.dailyResult?.day === dday() ? save.dailyResult : null; // today's result in the race to the finish line
    result.append(
      h("span", { class: "dr-kicker", text: "🏁 PARKED FOR TODAY" }),
      h("span", { class: "dr-m", text: res ? dailyText(res) : m ? `${m.toLocaleString("en-US")} M` : "FINISHED" }),
      h("span", { class: "dr-next", text: `BACK ON THE ROAD IN ${timeLeft()}` }),
      h("span", { class: "dr-link", text: "SEE TODAY'S LEADERBOARD ›" }));
    result.onclick = () => { audio.sfx.click(); show("board"); };
    // Unlimited players race again from here; everyone else can keep racing with Unlimited (the
    // leaderboard is a link just below)
    btn.textContent = free ? "▶ RACE AGAIN" : "▶ KEEP RACING — $5";
    btn.classList.toggle("unlock-cta", !free);
    btn.onclick = free ? () => launchFromLine({ mode: "solo", crazy: !!save.crazy }) : () => { audio.sfx.click(); openPaywall("used"); };
  }
  // the teaser link is for new drivers; anyone can still watch it from HOW TO PLAY
  $("btn-teaser").classList.toggle("hidden", save.races > 0);
  $("btn-how").classList.toggle("hidden", !(save.races > 0));
  // QUICK RACE (the mode and rules last used) is for Unlimited players; for everyone else it would only repeat the big button
  $("btn-1p").classList.toggle("hidden", !free);
  $("btn-unl").classList.toggle("hidden", free);
}

// The start button: the menu fades away, the car revs and pulls off the line, and the race begins on
// the same road (no screen change).
let lineLaunch = false;
function launchFromLine(setup) {
  audio.sfx.click();
  if (current !== "title" || chaseScene.calm) { startRace(setup); return; }
  lineLaunch = true;
  document.body.classList.add("launching");
  chaseScene.parked = false;
  chaseScene.rev(0.9);
  chaseScene.speed = 0.35;
  audio.sfx.go();
  setTimeout(() => { document.body.classList.remove("launching"); startRace(setup); }, 240); // the menu fade (style.css body.launching) takes 220ms
}

// ---------- accounts ----------
let account = null; // { email, unlimited } from the server, or null when logged out / offline
const unlimitedNow = () => account?.unlimited === true && !(account.trialEndsAt && Date.now() > account.trialEndsAt);
// time left in the free first day, like "23H 10M"
const trialLeft = () => {
  const ms = Math.max(0, (account?.trialEndsAt || 0) - Date.now());
  const hh = Math.floor(ms / 3600000), mm = Math.floor((ms % 3600000) / 60000);
  return hh ? `${hh}H ${mm}M` : `${mm}M`;
};
const me = () => ({ ...save, unlimited: unlimitedNow() });

// Talk to the account API. Throws "offline" when there's no server (e.g. the artifact preview).
// A request that never reaches the server (a dropped connection, or a phone pausing the page while you
// switch apps) is tried once more, then reported in plain words instead of the browser's "Load failed".
const NET_ERROR = "Couldn't reach the server. Check your connection and try again.";
async function api(path, options = {}) {
  const go = () => fetch("/api/vroomillion/" + path, {
    cache: "no-store",
    ...options,
    headers: options.body ? { "content-type": "application/json" } : {},
  });
  let res;
  try { res = await go(); } catch {
    await new Promise((r) => setTimeout(r, 800));
    try { res = await go(); } catch { const e = new Error(NET_ERROR); e.network = true; throw e; }
  }
  // a hiccup between the site and the server (502/503): once more, unless it's a purchase or a sign-up
  if ((res.status === 502 || res.status === 503) && !/^(signup|checkout|car-checkout|mode-checkout|delete-account|reset-password|recovery-code)\b/.test(path)) {
    await new Promise((r) => setTimeout(r, 600));
    try { res = await go(); } catch { const e = new Error(NET_ERROR); e.network = true; throw e; }
  }
  if (!(res.headers.get("content-type") || "").includes("json")) throw new Error("offline");
  return { res, body: await res.json().catch(() => ({})) };
}

async function refreshAccount() {
  try {
    const { res, body } = await api("me");
    account = res.ok ? body : null;
    // an admin reset this player's Unlimited races: drop this device's copy of the count and history first,
    // or the next sync would send them straight back
    if (account?.unlResetAt > (save.unlResetAt || 0)) {
      save.unlResetAt = account.unlResetAt;
      save.unlRaces = 0; save.acctSeen = null; save.seenMergedFor = account.email;
      save.raceLog = {}; save.raceBest = {}; save.raceLogFilled = true;
      accountSeen = null; accountRaces = null;
      persist();
    }
    syncSeen();
    applyGifts();
    // logged out: gift-only cars wait on the account (they come back on logging in)
    if (res.status === 401 && save.owned.some((id) => ACCOUNT_CARS.includes(id))) {
      save.owned = save.owned.filter((id) => !ACCOUNT_CARS.includes(id));
      if (!save.owned.includes(save.car)) save.car = save.owned[0] || "rustbucket";
      persist();
      if (current === "garage") renderGarage();
    }
    // an admin gave this player today's free races back
    if (account?.freeResetAt > (save.freeResetAt || 0)) {
      if (new Date(account.freeResetAt).toISOString().slice(0, 10) === dday()) save.daily = { day: dday(), done: {} };
      save.freeResetAt = account.freeResetAt;
      persist();
    }
  } catch {
    account = null;
    accountSeen = null;
  }
  if (current === "title") renderDaily();
  if (current === "paywall") renderPaywall();
  if (current === "account") renderAccount();
  if (current === "online" && !online) renderOnline();
  if (current === "friends") renderFriends();
  pingFriends();
}

// Shows a recovery code once, with a copy button. onDone runs after "I'VE SAVED IT".
function recoveryPanel(code, onDone, intro) {
  const msg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const codeEl = h("div", { class: "recovery-code", text: code });
  const copy = h("button", { class: "btn", type: "button", text: "COPY CODE", onclick: async () => {
    try { await navigator.clipboard.writeText(code); msg.textContent = "Copied."; } catch {
      const range = document.createRange(); range.selectNodeContents(codeEl);
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      msg.textContent = "Selected: copy it with your keyboard or long-press.";
    }
  } });
  return h("div", { class: "auth-form recovery" },
    h("div", { class: "step-label", text: "SAVE YOUR RECOVERY CODE" }),
    h("p", { class: "note", text: intro || "If you ever forget your password, this code is the only way back into your account. It's shown once — screenshot it or keep it somewhere safe." }),
    codeEl, copy, msg,
    h("button", { class: "btn big", type: "button", text: "I'VE SAVED IT ▶", onclick: () => { audio.sfx.click(); onDone(); } }));
}

const authLabel = (text, input) => h("label", {}, h("span", { text }), input.type === "password" ? withShow(input) : input);
// a SHOW / HIDE button beside a password box
function withShow(input) {
  const btn = h("button", { class: "pw-show", type: "button", text: "SHOW", "aria-label": "Show password", "aria-pressed": "false" });
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.textContent = show ? "HIDE" : "SHOW";
    btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    btn.setAttribute("aria-pressed", String(show));
    input.focus({ preventScroll: true });
  });
  // never leave it showing once the form is sent
  // (the form is built around the box afterwards, so hook it up on the next tick)
  setTimeout(() => input.form?.addEventListener("submit", () => { input.type = "password"; btn.textContent = "SHOW"; btn.setAttribute("aria-pressed", "false"); }));
  return h("div", { class: "pw-wrap" }, input, btn);
}
const emailInput = () => h("input", { type: "email", name: "email", autocomplete: "email", required: true, maxlength: "254", placeholder: "you@example.com", "aria-label": "Email" });
const passwordInput = (kind, placeholder) => h("input", { type: "password", name: "password", required: true, minlength: "8", maxlength: "128", autocomplete: kind, placeholder, "aria-label": "Password" });

// Sends a form to the account API and handles the shared busy / error states.
function wireForm(form, submit, msg, busyText, send, onOk) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    audio.sfx.click();
    msg.className = "pay-msg";
    msg.textContent = busyText;
    submit.disabled = true;
    try {
      const { res, body } = await send();
      if (res.ok) { audio.sfx.lock(); onOk(body); return; }
      msg.textContent = body.error || "Something went wrong. Try again.";
    } catch {
      msg.textContent = "Accounts only work on the VROOMILLION website, not in this preview.";
    }
    msg.className = "pay-msg bad";
    submit.disabled = false;
  });
}

// Cloudflare Turnstile on the sign-up form, when the server has it switched on (/api/vroomillion/config).
let botCheckKey;
async function turnstileKey() {
  if (botCheckKey === undefined) {
    try { botCheckKey = (await api("config")).body.turnstileSiteKey || null; } catch { botCheckKey = null; }
  }
  return botCheckKey;
}
let turnstileLoad;
function loadTurnstile() {
  turnstileLoad ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve(window.turnstile);
    s.onerror = () => { turnstileLoad = null; reject(new Error("bot check didn't load")); };
    document.head.append(s);
  });
  return turnstileLoad;
}
// Returns { el, take() }: el stays empty and take() gives "" when the check is off. A token works
// once, so take() also resets the widget for the next try.
function botCheck() {
  const el = h("div", { class: "bot-check" });
  let token = "";
  let ts = null;
  let id = null;
  turnstileKey().then(async (key) => {
    if (!key) return;
    ts = await loadTurnstile();
    id = ts.render(el, { sitekey: key, theme: "dark", callback: (t) => { token = t; }, "expired-callback": () => { token = ""; } });
  }).catch(() => { el.textContent = "The robot check couldn't load. Reload the page to try again."; });
  const take = () => {
    const t = token;
    token = "";
    if (ts && id != null) ts.reset(id);
    return t;
  };
  return { el, take };
}

// Create-account / log-in / forgot-password form. mode is "signup", "login" or "reset".
// "Continue with Google / Apple": a plain link to the server, which sends the player to Google or Apple
// and back to the game logged in. after: the screen to come back to.
function signInButtons(signup) {
  const list = [["google", "CONTINUE WITH GOOGLE"], ["apple", "CONTINUE WITH APPLE"]].filter(([p]) => signInWith[p]);
  if (!list.length) return null;
  return h("div", { class: "sso" },
    ...list.map(([p, label]) => h("a", { class: `btn sso-${p}`, href: `/api/vroomillion/oauth-${p}`, text: label,
      onclick: () => { audio.sfx.click(); try { sessionStorage.setItem("vroom.after", current); } catch {} } })),
    signup ? h("p", { class: "note", text: "Accounts are for players 13 and over. By continuing you agree to the Terms." }) : null,
    h("div", { class: "sso-or", text: "OR WITH EMAIL" }));
}
function authForm(mode, onDone) {
  let form;
  const swap = (next) => form.replaceWith(authForm(next, onDone));
  const msg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const email = emailInput();
  if (mode === "reset") {
    const code = h("input", { type: "text", name: "code", required: true, maxlength: "40", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", placeholder: "XXXXX-XXXXX-XXXXX-XXXXX", "aria-label": "Recovery code" });
    const password = passwordInput("new-password", "10+ characters");
    const submit = h("button", { class: "btn big", type: "submit", text: "SET NEW PASSWORD" });
    form = h("form", { class: "auth-form", novalidate: true },
      h("div", { class: "step-label", text: "FORGOT YOUR PASSWORD?" }),
      h("p", { class: "note", text: "Use the recovery code you saved when you made your account." }),
      authLabel("EMAIL", email), authLabel("RECOVERY CODE", code), authLabel("NEW PASSWORD", password),
      submit, msg,
      h("p", { class: "note" }, "Lost the code too? If you bought Unlimited, see ", h("a", { href: "terms.html#contact", text: "Getting help" }), "."),
      h("button", { class: "link", type: "button", text: "Back to log in", onclick: () => swap("login") }));
    wireForm(form, submit, msg, "Resetting…",
      () => api("reset-password", { method: "POST", body: JSON.stringify({ email: email.value, code: code.value, password: password.value }) }),
      (body) => {
        account = { email: body.email, unlimited: body.unlimited, trialEndsAt: body.trialEndsAt || null }; syncSeen();
        form.replaceWith(recoveryPanel(body.recoveryCode, onDone, "Password changed and other devices signed out. Your old recovery code no longer works — here's your new one."));
      });
    return form;
  }
  const signup = mode === "signup";
  const password = passwordInput(signup ? "new-password" : "current-password", signup ? "10+ characters" : "password");
  const submit = h("button", { class: "btn big", type: "submit", text: signup ? "CREATE ACCOUNT" : "LOG IN" });
  const bots = signup ? botCheck() : null;
  form = h("form", { class: "auth-form", novalidate: true },
    signInButtons(signup),
    authLabel("EMAIL", email), authLabel("PASSWORD", password),
    bots && bots.el, submit, msg,
    signup ? h("p", { class: "note" }, "Accounts are for players 13 and over. Your email is used only for your account. ",
      h("a", { href: "terms.html", text: "Terms" }), " · ", h("a", { href: "privacy.html", text: "Privacy" })) : null,
    signup ? null : h("button", { class: "link", type: "button", text: "Forgot password?", onclick: () => swap("reset") }),
    h("button", { class: "link", type: "button", text: signup ? "Already have an account? Log in" : "New here? Create an account",
      onclick: () => swap(signup ? "login" : "signup") }));
  wireForm(form, submit, msg, signup ? "Creating your account…" : "Logging in…",
    () => api(mode, { method: "POST", body: JSON.stringify({ email: email.value, password: password.value, ...(bots ? { turnstile: bots.take() } : {}) }) }),
    (body) => {
      account = { email: body.email, unlimited: body.unlimited, trialEndsAt: body.trialEndsAt || null }; syncSeen();
      password.value = "";
      if (body.trialEndsAt && body.recoveryCode) { overlay("24 HOURS OF UNLIMITED, FREE!", "small"); audio.sfx.win(); setTimeout(() => overlay(""), 2600); }
      if (body.recoveryCode) form.replaceWith(recoveryPanel(body.recoveryCode, onDone));
      else onDone();
    });
  return form;
}

// Make a new recovery code (the old one stops working). Needs the password.
function newCodeForm() {
  const password = passwordInput("current-password", "your password");
  const msg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const submit = h("button", { class: "btn", type: "submit", text: "MAKE A NEW CODE" });
  const form = h("form", { class: "auth-form hidden", novalidate: true },
    h("p", { class: "note", text: "Lost your recovery code? Make a new one. The old code stops working." }),
    authLabel("PASSWORD", password), submit, msg);
  wireForm(form, submit, msg, "Making a new code…",
    () => api("recovery-code", { method: "POST", body: JSON.stringify({ password: password.value }) }),
    (body) => form.replaceWith(recoveryPanel(body.recoveryCode, () => renderAccount(), "Here's your new recovery code. The old one no longer works.")));
  const open = h("button", { class: "link", type: "button", text: "New recovery code…", onclick: () => { open.remove(); form.classList.remove("hidden"); password.focus(); } });
  return h("div", { class: "danger-zone" }, open, form);
}

async function logOut() {
  audio.sfx.click();
  try { await api("logout", { method: "POST" }); } catch { /* offline: nothing to end */ }
  account = null;
  accountSeen = null;
  progressFor = null;
  friendsData = null;
  friendCounts = { requests: 0, invites: 0 };
  showFriendDot();
  show("title");
}

// After a free player's race, once there's no free race left today: what to do next, right under the
// distance, so it isn't buried under the answers. (A themed mode's race sells that mode instead.)
const keepRacingShown = () => !FREE_PLAY && !unlimitedNow() && !!race && !race.themed && !race.words && !race.online && !nextDaily(save, dday())
  && !canRace(me(), dayKey(), { mode: race.solo ? "solo" : "versus", deck: save.deck });
// The buying funnel, counted anonymously for the admin screen (a day's count per step, nothing about who;
// fails quietly without a server): the offer card shown, the paywall opened, checkout started
const countOffer = (event) => { api("offer-event", { method: "POST", body: JSON.stringify({ event }) }).catch(() => {}); };
// What a free player gets for the $5, in plain words (the same list the paywall shows)
const UNLIMITED_PERKS = ["Race as much as you like, every day", "Every race type: CLASSIC, GEARHEAD, HARD MODE, WORD PLAY and 2 players"];
// The cheapest car this player can't afford yet, and how many races like the one they just ran it would take:
// their own cash, that race's prize and the car's price, so the offer says what the $5 is for
function keepRacingGoal(prize) {
  const want = COLLECTION.filter((c) => c.price > 0 && !c.exclusive && !save.owned.includes(c.id) && dealPrice(c) > save.cash).sort((a, b) => dealPrice(a) - dealPrice(b))[0];
  const races = want && racesToAfford(dealPrice(want), save.cash, prize);
  if (!races) return null;
  const price = dealPrice(want);
  return h("div", { class: "kr-goal" },
    h("div", { class: "kr-line", text: `That race paid ${money(prize)}. You're ${money(price - save.cash)} short of the ${want.name} (${money(price)}): ${races === 1 ? "one more race" : `about ${races} more races`} like that.` }),
    h("div", { class: "kr-line kr-sub", text: `Free players get one race a day, so ${races === 1 ? "that's tomorrow" : `that's about ${races} days`}. With Unlimited you can race ${races === 1 ? "it" : "them"} now.` }));
}
// ---------- "What's in Unlimited": a preview inside the after-race card, in the player's own numbers ----------
// Three rows, all from this player's own save: the tracks they haven't raced yet (by name), the car level they are
// heading for (an exhaust trail at level 5, gold trim at level 10), and racing a friend. The card is the same one
// for every kind of finished race a free player has (the daily race, the one WORD PLAY race, a themed or event
// trial race, an online race as the invited friend); it is just quieter after most of them.
//
// WHEN IT IS MOST PROMINENT (open, gold glow, a line saying why): right after
//   - a STRONG FINISH: the race was finished and it earned a medal (6 prompts or fewer, the game's own bar), or it
//     held a VROOMILLION answer (tier 5), or two or more TURBO-or-better answers (tier 4+); or
//   - a NEAR MISS: it wasn't finished but got within 20% of the line (80% of the track or more); or
//   - a HIGH RANK: a daily race that beats 75% or more of today's players (known once the curve loads).
// Any other race gets the same rows folded into one line (WHAT'S IN UNLIMITED · $5 ONCE), one tap to open.
const previewRacer = () => (race.online ? race.racers[race.online.seat] : race.racers[0]);
function previewMood(me) {
  const r = me.result, rare = me.tiers.filter((t) => t >= 4).length;
  if (r.finished && (medalFor(r) || me.tiers.includes(5) || rare >= 2)) return { hot: true, flag: me.tiers.includes(5) ? "A VROOMILLION ANSWER! YOU'RE ON A ROLL" : medalFor(r) ? "STRONG FINISH. YOU'RE ON A ROLL" : "TURBO ANSWERS! YOU'RE ON A ROLL" };
  if (!r.finished && race.track?.length && me.dist >= 0.8 * race.track.length) return { hot: true, flag: `SO CLOSE: ${Math.max(1, Math.round(race.track.length - me.dist)).toLocaleString("en-US")} M SHORT OF THE LINE` };
  return { hot: false };
}
function unlimitedRows(me) {
  const rows = [];
  // TRACKS: the ones this player hasn't raced yet (a track is stamped in the passport once it is finished), starting
  // with the ones their best car already reaches
  const all = TRACKS.filter((t) => !t.exclusive), todo = all.filter((t) => !save.tracks?.[t.id]);
  if (todo.length) {
    const best = CARS.filter((c) => save.owned.includes(c.id)).sort((x, y) => classRank(y.cls) - classRank(x.cls) || y.power - x.power)[0];
    const reach = tracksFor(best).filter((t) => todo.includes(t));
    const names = (reach.length ? reach : todo).slice(0, 2).map((t) => t.name);
    const more = todo.length - names.length;
    rows.push(["🏁", `${todo.length} OF ${all.length} TRACKS STILL TO RACE: ${names.join(", ")}${more > 0 ? ` +${more} MORE${todo.some((t) => t.id === "moon") ? ", UP TO THE MOON" : ""}` : ""}`]);
  }
  // CARS: the next level that adds something to look at, and about how many races like this one it is away
  const own = save.owned.includes(me.car.id) ? me.car : carById(save.car);
  const level = carLevel(own.id), target = level < 5 ? 5 : level < MAX_LEVEL ? MAX_LEVEL : 0;
  if (target) {
    const toGo = xpForLevel(target) - (save.carXp?.[own.id] || 0), races = me.dist > 0 ? Math.ceil(toGo / me.dist) : 0;
    rows.push(["🔧", `YOUR ${own.name.toUpperCase()} IS LEVEL ${level}. LEVEL ${target} ADDS ${target === 5 ? "AN EXHAUST TRAIL" : "GOLD TRIM"}${races > 0 ? `, ABOUT ${races} RACE${races > 1 ? "S" : ""} LIKE THAT ONE` : ""}${target === 5 ? ". LEVEL 10 ADDS GOLD TRIM" : ""}`]);
  } else rows.push(["🔧", `YOUR ${own.name.toUpperCase()} IS MAXED OUT, GOLD TRIM AND ALL. LEVEL UP THE REST OF YOUR GARAGE`]);
  // FRIENDS
  rows.push(["🤝", "RACE A FRIEND ONLINE, OR 2 PLAYERS ON ONE SCREEN. YOUR FRIEND JOINS FREE"]);
  return rows;
}
function unlimitedPreview(me, mood) {
  const rows = unlimitedRows(me);
  return h("details", { class: "kr-peek" + (mood.hot ? " hot" : ""), open: mood.hot },
    h("summary", {}, h("b", { text: "WHAT'S IN UNLIMITED" }), h("span", { class: "kr-once", text: "$5 ONCE" }), h("em", { text: "TRACKS · CARS · FRIENDS" })),
    mood.flag ? h("div", { class: "kr-flag", text: mood.flag }) : null,
    h("ul", { class: "kr-rows" }, ...rows.map(([icon, text]) => h("li", {}, h("i", { "aria-hidden": "true", text: icon }), h("span", { text })))),
    h("button", { class: "link kr-compare", type: "button", text: "FREE vs UNLIMITED, SIDE BY SIDE", onclick: (e) => { audio.sfx.click(); openCompare(e.currentTarget, "used"); } }));
}
// a daily race that beat most of today's players: the preview opens up once the curve says so
function liftPreview(better) {
  const peek = $("result-body")?.querySelector(".kr-peek");
  if (!peek || peek.classList.contains("hot")) return;
  peek.classList.add("hot"); peek.open = true;
  peek.querySelector("summary").after(h("div", { class: "kr-flag", text: `BETTER THAN ${better}% OF TODAY'S PLAYERS. YOU'RE ON A ROLL` }));
}
// After a free player's one WORD PLAY race: why there's no second one, and how to get more
function wordsUsedCard() {
  if (FREE_PLAY || unlimitedNow() || !race?.words) return null;
  countOffer("offer-shown");
  const me = previewRacer(), mood = previewMood(me);
  return h("div", { class: "keep-racing words-used" + (mood.hot ? " hot" : "") },
    h("div", { class: "kr-kicker", text: "THAT WAS YOUR FREE WORD PLAY RACE" }),
    h("div", { class: "kr-line", text: "Free players get one WORD PLAY race. Unlimited lets you race WORD PLAY as much as you like, on every device." }),
    unlimitedPreview(me, mood),
    h("button", { class: "btn big unlock-cta", type: "button", text: "UNLOCK WORD PLAY — $5", onclick: () => { audio.sfx.click(); openPaywall("words"); } }),
    h("div", { class: "note", text: "$5 ONCE · NO SUBSCRIPTION · YOURS ON EVERY DEVICE" }),
    h("div", { class: "note", text: "THE FREE DAILY RACE (CLASSIC) COMES BACK EVERY DAY" }));
}
function keepRacingCard(prize = 0) {
  if (FREE_PLAY || unlimitedNow() || !race || race.words) return null;
  const me = previewRacer(), mood = previewMood(me);
  // any other finished race by a free player (a themed or event trial race, an online race as the invited friend):
  // the same preview, quietly, with no buy button of its own (the mode's own button is on this screen)
  if (!keepRacingShown()) return h("div", { class: "keep-racing compact" + (mood.hot ? " hot" : "") }, unlimitedPreview(me, mood));
  countOffer("offer-shown");
  return h("div", { class: "keep-racing" + (mood.hot ? " hot" : "") },
    h("div", { class: "kr-kicker", text: "THAT WAS TODAY'S FREE RACE" }),
    keepRacingGoal(prize) || h("div", { class: "kr-line", text: "Want another? Go Unlimited and race as much as you like, every day." }),
    unlimitedPreview(me, mood),
    h("button", { class: "btn big unlock-cta", type: "button", text: "KEEP RACING — $5", onclick: () => { audio.sfx.click(); openPaywall("used"); } }),
    h("div", { class: "note", text: "$5 ONCE · NO SUBSCRIPTION · YOURS ON EVERY DEVICE" }),
    h("div", { class: "note", text: `OR COME BACK IN ${timeLeft()} FOR TOMORROW'S FREE RACE` }));
}

// ---------- FREE vs UNLIMITED, side by side ----------
// Every row is read from the same constants and checks the game itself uses (DAILY_RACES, LOCKED_DECKS, TRIAL_DECKS,
// THEMED, the CHRISTMAS event window), so it can't drift from what really happens. Cells are [kind, text]:
// "yes" is included, "no" is not, "some" is limited. The themed worlds are NOT part of Unlimited (they are $5 each,
// for free and Unlimited players alike), so they get a row of their own that says so.
function compareRows() {
  const themed = Object.values(THEMED).filter((m) => !m.event), prices = [...new Set(themed.map((m) => m.price))];
  const each = prices.length === 1 ? `$${prices[0] / 100} EACH` : "$5 EACH";
  const rows = [
    ["THE FREE DAILY RACE", ["yes", `${DAILY_RACES} A DAY`], ["yes", "EVERY DAY"]],
    ["MORE RACES, ANY TRACK, REDO ANY RACE", ["no", "NO"], ["yes", "AS MANY AS YOU LIKE"]],
    [LOCKED_DECKS.map(modeName).join(" + "), ["no", "NO FREE RACE"], ["yes", "YES"]],
    [TRIAL_DECKS.map(modeName).join(" + "), ["some", "1 FREE RACE"], ["yes", "AS MANY AS YOU LIKE"]],
    ["2 PLAYERS, OR HOST A FRIEND RACE", ["no", "NO (JOINING ONE IS FREE)"], ["yes", "YES"]],
    modeOpen("xmas") ? [`${THEMED.xmas.name} (LIMITED TIME)`, ["some", "1 FREE RACE A DAY"], ["yes", "ALL YOU LIKE"]] : null,
  ].filter(Boolean);
  return { rows, themed: { names: themed.map((m) => m.name).join(", "), line: `1 FREE RACE EACH, THEN ${each}. SOLD SEPARATELY, NOT PART OF UNLIMITED.` } };
}
function compareTable() {
  const { rows, themed } = compareRows(), say = { yes: "Included: ", no: "Not included: ", some: "Limited: " }, mark = { yes: "✓", no: "✕", some: "~" };
  const cell = ([k, t]) => h("td", { class: "cmp-" + k }, h("span", { class: "sr", text: say[k] }), h("i", { "aria-hidden": "true", text: mark[k] }), h("span", { text: t }));
  return h("div", { class: "cmp-wrap" }, h("table", { class: "cmp" },
    h("caption", { class: "sr", text: "Free compared with Unlimited" }),
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, h("span", { class: "sr", text: "What" })), h("th", { scope: "col", text: "FREE" }), h("th", { scope: "col", class: "cmp-unl" }, "UNLIMITED ", h("em", { text: "$5 ONCE" })))),
    h("tbody", {}, ...rows.map(([what, free, unl]) => h("tr", {}, h("th", { scope: "row", text: what }), cell(free), cell(unl))),
      h("tr", { class: "cmp-sep" }, h("th", { scope: "row", text: themed.names }), h("td", { colspan: "2", class: "cmp-some" }, h("span", { class: "sr", text: "Separate from Unlimited: " }), h("i", { "aria-hidden": "true", text: "~" }), h("span", { text: themed.line }))))));
}
// the comparison in a popup (from MODES, or the preview after a race); its button goes on to the paywall, which counts paywall-open
function openCompare(opener, reason = "used") {
  const go = h("button", { class: "btn big unlock-cta", type: "button", text: "GO UNLIMITED — $5", onclick: () => { dlg.close(); audio.sfx.click(); openPaywall(reason); } });
  const dlg = openDialog({ label: "Free compared with Unlimited", className: "mode-pop cmp-pop", opener, content: [
    h("div", { class: "gift-kicker", text: "★ FREE vs UNLIMITED ★" }),
    h("div", { class: "gift-name", text: "WHAT YOU GET" }),
    compareTable(),
    h("p", { class: "note", text: "$5 ONCE · NO SUBSCRIPTION · ON EVERY DEVICE" }),
    unlimitedNow() || FREE_PLAY ? null : go,
    h("button", { class: "link", type: "button", "data-first": "", text: unlimitedNow() || FREE_PLAY ? "CLOSE" : "NOT NOW", onclick: () => dlg.close() })] });
  return dlg;
}
// open (not yet real) place for player quotes: stays empty, and invisible, until there are real ones from real players
const TESTIMONIALS = []; // [{ text, who }]. OPEN CHOICE: add only quotes players have agreed to share

let paywallReason = "used"; // "used" (no free races left), "mode" (2P, online), "deck" (GEARHEAD / HARD MODE: no free race at all), "words" (WORD PLAY: its one free race), "trial" or "event"
function openPaywall(reason) { paywallReason = reason; countOffer("paywall-open"); show("paywall"); }
function renderPaywall() {
  // lead with what you get, then the price. Nothing here is a wall: every line says what Unlimited opens up.
  $("pay-lead").textContent = paywallReason === "trial" ? "Keep everything you're trying right now, for good. One payment of $5." : paywallReason === "mode"
    ? "Race a friend (2 players on one screen, or online, where they join free), plus GEARHEAD and HARD MODE. $5, once." : paywallReason === "deck"
    ? "GEARHEAD and HARD MODE, as many races as you like, and 2 players. $5, once." : paywallReason === "words"
    ? (!account ? "WORD PLAY comes with 1 free race. Make a free account first, so that race is yours on every device." : modeTrialLeft("words") ? "Your free WORD PLAY race is ready."
      : "WORD PLAY as much as you like, on every device, plus every other race type. $5, once.") : paywallReason === "event"
    ? "The CHRISTMAS mode and a shot at Santa's sleigh, plus every race type. $5, once. CHRISTMAS closes after New Year's Day."
    : dailyLeft(save, dday()) > 0
      ? "Race as much as you like, on top of the free daily race. $5, once."
      : `Keep the engine running: as many races as you like, every race type, 2 players. $5, once. (Your next free daily race is in ${timeLeft()}.)`;
  const perks = $("pay-perks");
  if (perks) {
    perks.textContent = "";
    perks.append(...[...UNLIMITED_PERKS,
      modeOpen("xmas") ? "The CHRISTMAS mode, and a shot at Santa's sleigh" : null, modeOpen("xmas") ? "Santa visits with presents twice as often" : null,
      "Pay once, keep it forever, on every device"].filter(Boolean).map((t) => h("li", { text: t })));
  }
  $("pay-msg").textContent = "";
  const cmp = $("pay-compare");
  if (cmp) {
    cmp.textContent = "";
    cmp.append(h("summary", { text: "FREE vs UNLIMITED, SIDE BY SIDE" }), compareTable());
    cmp.open = false;
  }
  const quotes = $("pay-quotes");
  if (quotes) { quotes.textContent = ""; quotes.hidden = !TESTIMONIALS.length; quotes.append(...TESTIMONIALS.map((t) => h("figure", { class: "pay-quote" }, h("blockquote", { text: t.text }), h("figcaption", { text: t.who })))); }
  const step = $("pay-step");
  step.textContent = "";
  if (!account) {
    step.append(...[trialOffer ? h("div", { class: "daily-line good", text: "LAUNCH OFFER: MAKE A FREE ACCOUNT AND GET 24 HOURS OF UNLIMITED, FREE." }) : null,
      h("div", { class: "step-label", text: "STEP 1 OF 2 · MAKE A FREE ACCOUNT (10 SECONDS)" }),
      h("p", { class: "note", text: "So Unlimited is yours on every phone and computer. Then you pay." }), authForm("signup", renderPaywall)].filter((k) => k != null && k !== false));
  } else if (account.unlimited && !account.trialEndsAt) {
    step.append(h("div", { class: "daily-line good", text: `★ ${account.email.toUpperCase()} HAS UNLIMITED` }),
      h("button", { class: "btn big", type: "button", text: "RACE ▶", onclick: () => { audio.sfx.click(); show("leagues"); } }));
  } else {
    step.append(...[
      account.trialEndsAt && unlimitedNow() ? h("div", { class: "daily-line good", text: `★ YOUR FREE UNLIMITED ENDS IN ${trialLeft()}. KEEP IT FOREVER:` }) : null,
      // a free account that hasn't had its WORD PLAY race yet (just made one here, say): the race, one tap away
      paywallReason === "words" && !unlimitedNow() && modeTrialLeft("words") ? h("button", { class: "btn big", type: "button", text: "▶ START MY FREE WORD PLAY RACE", onclick: () => { audio.sfx.click(); save.deck = "words"; persist(); startRace({ mode: "solo", deck: "words" }); } }) : null,
      h("div", { class: "step-label", text: "STEP 2 OF 2 · PAY" }),
      h("div", { class: "signed-in", text: `LOGGED IN AS ${account.email.toUpperCase()}` }),
      h("label", { class: "agree" },
        h("input", { type: "checkbox", id: "agree-no-refunds", onchange: (e) => { $("btn-buy").disabled = !e.target.checked; } }),
        h("span", {}, "I understand Unlimited starts right away and is non-refundable. I agree to the ", h("a", { href: "terms.html", text: "Terms" }), ".")),
      h("button", { class: "btn big", id: "btn-buy", type: "button", disabled: true, text: "UNLOCK UNLIMITED — $5", onclick: () => { audio.sfx.click(); buyUnlimited(); } }),
      h("button", { class: "link", type: "button", text: "Not you? Log out", onclick: logOut })].filter((k) => k != null && k !== false));
  }
}

let signInError = null; // why a Google or Apple sign-in didn't work, shown once on the log-in screen
let accountTab = null; // "signup" or "login" on the logged-out account screen
function renderAccount() {
  const box = $("account-box");
  box.textContent = "";
  if (!account) {
    if (signInError) box.append(h("p", { class: "pay-msg bad", role: "alert", text: signInError }));
    // two big tabs, so it's obvious where to sign up and where to log in. New players start on sign up.
    let had = false;
    try { had = localStorage.getItem("vroom.hadAccount") === "1"; } catch { /* private mode */ }
    if (!accountTab) accountTab = had ? "login" : "signup";
    const done = () => { try { localStorage.setItem("vroom.hadAccount", "1"); } catch {} accountTab = null; show("title"); };
    const tab = (id, label) => h("button", { class: "acct-tab" + (accountTab === id ? " on" : ""), type: "button", role: "tab", "aria-selected": String(accountTab === id), text: label,
      onclick: () => { audio.sfx.click(); accountTab = id; renderAccount(); } });
    box.append(
      h("div", { class: "acct-tabs", role: "tablist" }, tab("signup", "I'M NEW: SIGN UP"), tab("login", "I HAVE AN ACCOUNT")),
      h("p", { class: "note acct-why", text: accountTab === "signup"
        ? `Free. Saves your cars, cash and streak, and lets you play on any phone or computer.${trialOffer ? " New accounts get 24 hours of Unlimited free!" : ""}`
        : "Log in to get your cars, progress and Unlimited on this device." }),
      authForm(accountTab, done));
    return;
  }
  signInError = null;
  box.append(...[
    h("div", { class: "signed-in", text: account.email.toUpperCase() }),
    h("div", { class: "daily-line" + (unlimitedNow() ? " good" : ""), text: unlimitedNow() ? (account.admin ? "★ ADMIN · UNLIMITED" : account.trialEndsAt ? `★ FREE UNLIMITED · ${trialLeft()} LEFT` : "★ UNLIMITED") : "FREE PLAYER — 1 DAILY RACE A DAY" }),
    nicknameForm(),
    account.admin ? h("button", { class: "btn big", type: "button", text: "ADMIN", onclick: () => { audio.sfx.click(); show("admin"); } }) : null,
    (unlimitedNow() && !account.trialEndsAt) || FREE_PLAY ? null : h("button", { class: "btn big unlock-cta", type: "button", text: account.trialEndsAt && unlimitedNow() ? "KEEP UNLIMITED FOREVER — $5" : "GO UNLIMITED — $5", onclick: () => { audio.sfx.click(); openPaywall("used"); } }),
    h("button", { class: "btn", type: "button", text: "LOG OUT", onclick: logOut }),
    account.hasPassword === false ? h("p", { class: "note", text: "You sign in with Google or Apple." }) : newCodeForm(),
    deleteAccountForm(),
  ].filter(Boolean));
}

// ---------- admin (accounts in the ADMIN_EMAILS secret) ----------
async function adminCall(body) {
  const { res, body: out } = await api("admin", { method: "POST", body: JSON.stringify(body) });
  if (!res.ok) throw new Error(out.error || "Something went wrong.");
  return out;
}

// ---------- ONLINE 1V1: race a friend, each on your own device ----------
// The host (logged in, Unlimited) makes a room and shares its code or link; the friend joins with a name.
// Both games load the same seven prompts, count down together from the server's start time, and after
// each round swap results through /api/vroomillion/online (polling every few seconds while waiting).
let online = null; // { code, token, seat, host: bool, deck, poll }
const onlineCall = async (body) => {
  const { res, body: out } = await api("online", { method: "POST", body: JSON.stringify(body) });
  if (!res.ok) { const e = new Error(out.error || "Something went wrong."); e.status = res.status; throw e; }
  return out;
};
// Invites always point at the real site, whichever address the host is playing on (vercel.app etc.);
// only a local test copy links to itself.
const SITE_ORIGIN = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin : "https://vroomillion.com";
const inviteLink = (code) => `${SITE_ORIGIN}/vroomillion/?race=${code}`;
const stopPoll = () => { if (online?.poll) { clearTimeout(online.poll); online.poll = 0; } };
// a race link (vroomillion.com/vroomillion/?race=CODE) opens straight onto the join screen
const linkCode = (new URLSearchParams(location.search).get("race") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

function renderOnline() {
  const box = $("online-box");
  box.textContent = "";
  if (online?.code) return onlineLobby(box);
  stopPoll();
  const nameIn = (v) => h("input", { type: "text", maxlength: "16", value: v, placeholder: "your name", "aria-label": "Your name", autocomplete: "nickname" });
  const myName = account?.nickname && !/^RACER /.test(account.nickname) ? account.nickname : (save.onlineName || "");
  // join
  const code = h("input", { type: "text", maxlength: "6", value: linkCode, placeholder: "CODE", "aria-label": "Race code", autocomplete: "off", autocapitalize: "characters", class: "code-in" });
  const jName = nameIn(myName);
  const jMsg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const join = h("form", { class: "online-card" }, h("div", { class: "step-label", text: "JOIN A FRIEND'S RACE" }),
    h("p", { class: "note", text: "Got a code or link from a friend? Free, no account needed." }), code, jName,
    h("button", { class: "btn big", type: "submit", text: "JOIN RACE" }), jMsg);
  join.addEventListener("submit", async (e) => {
    e.preventDefault(); audio.sfx.click(); jMsg.textContent = "Joining…";
    save.onlineName = jName.value.trim().slice(0, 16); persist();
    const car = tuned(carById(save.car));
    try {
      const out = await onlineCall({ action: "join", code: code.value.trim().toUpperCase(), name: jName.value || "RACER", car: car.id, power: fairCar(car).power, seen: seenList() });
      online = { code: code.value.trim().toUpperCase(), token: out.token, seat: 1, host: false };
      renderOnline();
    } catch (err) { jMsg.textContent = err.message === "offline" ? "Online races work on the VROOMILLION website." : err.message; }
  });
  // create
  const cMsg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const create = h("div", { class: "online-card" }, h("div", { class: "step-label", text: "CREATE A RACE" }));
  if (!account) {
    create.append(h("p", { class: "note", text: "Log in with Unlimited to create a race. Your friend joins free." }),
      h("button", { class: "btn", type: "button", text: "LOG IN", onclick: () => { audio.sfx.click(); show("account"); } }));
  } else if (!unlimitedNow()) {
    create.append(h("p", { class: "note", text: "Creating online races is part of Unlimited. Your friends join free." }),
      h("button", { class: "btn big unlock-cta", type: "button", text: "GO UNLIMITED — $5", onclick: () => { audio.sfx.click(); openPaywall("mode"); } }));
  } else {
    const cName = nameIn(myName); // no name: "HOST" (a host called "YOU" made the friend's screen read "YOU WINS!")
    const modes = h("div", { class: "modes" });
    let deck = ["classic", "car", "hard"].includes(save.onlineDeck) ? save.onlineDeck : "classic";
    const drawModes = () => { modes.textContent = ""; for (const [id, label] of [["classic", "CLASSIC"], ["car", "GEARHEAD"], ["hard", "HARD MODE"]]) modes.append(h("button", { class: `mode mode-${id}`, type: "button", "aria-pressed": String(deck === id), onclick: () => { deck = id; drawModes(); } }, h("span", { class: "mode-name", text: label }))); };
    drawModes();
    const go = h("button", { class: "btn big", type: "button", text: "CREATE RACE", onclick: async () => {
      audio.sfx.click(); cMsg.textContent = "Making your race…";
      save.onlineName = cName.value.trim().slice(0, 16); save.onlineDeck = deck; persist();
      await questionsLoaded;
      const prompts = []; // picked at START, once the friend's history is in
      const car = tuned(carById(save.car));
      try {
        const out = await onlineCall({ action: "create", deck, name: cName.value.trim() || "HOST", car: car.id, power: fairCar(car).power, prompts, crazy: !!save.crazy, equalCars: !!save.equalCars });
        online = { code: out.code, token: out.token, seat: 0, host: true };
          renderOnline();
      } catch (err) { cMsg.textContent = err.message === "offline" ? "Online races work on the VROOMILLION website." : err.message; }
    } });
    create.append(h("p", { class: "note", text: "Pick the prompts, then send your friend the code or link." }), cName, modes, ruleToggles(true), go, cMsg);
  }
  box.append(...(linkCode ? [join, create] : [create, join]),
    h("p", { class: "note", text: `You race in your ${carById(save.car).name}. Same prompts and track; you each race at your own pace and see each other's car. Fewest prompts wins.` }));
  if (linkCode) jName.focus();
}

function onlineLobby(box) {
  const me = online;
  const status = h("p", { class: "note", role: "status", "aria-live": "polite", text: "Connecting…" });
  const players = h("div", { class: "online-players" });
  const actions = h("div", { class: "admin-actions row" });
  const leave = h("button", { class: "link", type: "button", text: "Leave this race", onclick: () => {
    stopPoll(); online = null;
    if (me.invited) api("friends", { method: "POST", body: JSON.stringify({ action: "uninvite", room: me.code }) }).catch(() => {}); // the friend's invite goes too
    renderOnline();
  } });
  if (me.host) {
    const link = inviteLink(me.code);
    const msg = h("span", { class: "note" });
    box.append(h("div", { class: "online-card" },
      h("div", { class: "step-label", text: me.invited ? `INVITE SENT TO ${me.invited} · OR SEND THIS TO ANYONE` : "SEND THIS TO YOUR FRIEND" }),
      h("div", { class: "race-code", text: me.code }),
      h("div", { class: "note invite-link", text: link }),
      h("div", { class: "admin-actions row" },
        h("button", { class: "btn small", type: "button", text: "COPY LINK", onclick: async () => { try { await navigator.clipboard.writeText(link); msg.textContent = "Copied!"; } catch { msg.textContent = "Select the link above to copy it."; } } }),
        navigator.share ? h("button", { class: "btn small", type: "button", text: "SHARE", onclick: () => navigator.share({ text: `Race me in VROOMILLION! Code ${me.code}`, url: link }).catch(() => {}) }) : null,
        msg)));
  } else {
    box.append(h("div", { class: "online-card" }, h("div", { class: "step-label", text: `RACE ${me.code}` })));
  }
  box.append(players, status, actions, leave);
  let started = false;
  const tick = async () => {
    if (current !== "online" || online !== me || started) return;
    let st;
    try { st = await onlineCall({ action: "state", code: me.code, token: me.token }); } catch (err) {
      // the room is gone or not ours: stop. Anything else (a dropped connection, a busy server): keep trying.
      if (err.status === 404 || err.status === 403) { status.textContent = err.message; online = null; return; }
      status.textContent = "Connection lost. Reconnecting…";
      me.poll = setTimeout(tick, 2500);
      return;
    }
    me.deck = st.deck;
    players.textContent = "";
    st.players.forEach((p, i) => players.append(h("div", { class: "online-player p" + (i + 1) },
      h("span", { class: "hud-name", text: (p.joined ? p.name : "WAITING…") + (i === me.seat ? " (YOU)" : "") }),
      h("span", { class: "note", text: p.joined ? carById(p.car).name : "" }))));
    actions.textContent = "";
    if (st.status === "racing" && st.startAt) { started = true; return onlineBegin(st); }
    if (!st.players[1].joined) status.textContent = `Waiting for your friend to join · ${modeName(st.deck)}`;
    else if (me.host) {
      status.textContent = `${st.players[1].name} is here! Start when you're both ready.`;
      actions.append(h("button", { class: "btn big", type: "button", text: "START RACE", onclick: async (e) => {
        e.target.disabled = true; audio.sfx.click();
        try {
          await questionsLoaded;
          const prompts = !st.prompts.length ? v2OnlinePrompts(st.deck, st.guestSeen || []) : undefined;
          const s2 = await onlineCall({ action: "start", code: me.code, token: me.token, prompts }); started = true; onlineBegin(s2);
        } catch (err) { status.textContent = err.message; e.target.disabled = false; }
      } }));
    } else status.textContent = `Waiting for ${st.players[0].name} to start · ${modeName(st.deck)}`;
    me.poll = setTimeout(tick, 3000); // the waiting room: every 3 s (each check is a request to the server)
  };
  tick();
}

// Both games count down to the server's start time, then race the same prompts.
async function onlineBegin(st) {
  stopPoll();
  const o = online;
  online = null; // the race has the room now; the online screen starts fresh next time
  await questionsLoaded;
  await Promise.race([loadAnswers(st.prompts), new Promise((r) => setTimeout(r, 6000))]);
  const byText = { get: (t) => getQ(t) };
  // a prompt this copy of the game doesn't have (an older version): race it on the live check alone
  const questions = st.prompts.map((t) => byText.get(t) || { q: t, a: [[], [], [], [], []], cat: "everyday" });
  const offset = st.now - Date.now(); // server clock minus ours
  const wait = st.startAt - offset - Date.now() - 2100; // the 3-2-1 takes about 2.1 s
  const go = () => startRace({
    mode: "versus", online: { code: o.code, token: o.token, seat: o.seat, deck: st.deck, players: st.players }, crazy: !!st.crazy, equal: !!st.equalCars,
    questions, names: st.players.map((p, i) => (i === o.seat ? "YOU" : (p.name || "FRIEND").toUpperCase())), cars: st.players.map((p) => p.car || "rustbucket"),
  });
  overlay(wait > 600 ? "GET READY!" : "", "small");
  setTimeout(go, Math.max(0, wait));
}

// ---------- rematch ----------
// After an online race both results screens show REMATCH. The host's makes a new room (fresh prompts,
// same mode) linked to the old one; the friend's asks for one and joins the new room as soon as it
// exists. Either way both land in the new room's lobby, where the host taps START as usual.
let rematch = null; // { code, token, seat, deck, name, friend, prompts, asked, ask, next, poll }
function drawRematch() {
  const b = $("btn-redo"), r = rematch;
  if (!r) return;
  b.disabled = false;
  if (r.seat === 0) b.textContent = r.ask ? `REMATCH — ${r.friend} WANTS ONE!` : "REMATCH";
  else if (r.next) b.textContent = `JOIN ${r.friend}'S REMATCH`;
  else if (r.asked) { b.textContent = `WAITING FOR ${r.friend}…`; b.disabled = true; }
  else b.textContent = "ASK FOR A REMATCH";
}
function rematchPoll(r) {
  if (rematch !== r || current !== "results") return;
  onlineCall({ action: "state", code: r.code, token: r.token }).then((st) => {
    if (rematch !== r) return;
    r.ask = st.rematchAsk; r.next = st.next;
    if (r.seat === 1 && r.asked && r.next) return rematchJoin(r);
    drawRematch();
  }).catch(() => {}).finally(() => { if (rematch === r && current === "results") r.poll = setTimeout(() => rematchPoll(r), 4000); });
}
async function rematchJoin(r) {
  const car = tuned(carById(save.car));
  try {
    const out = await onlineCall({ action: "join", code: r.next, name: r.name, car: car.id, power: fairCar(car).power, seen: seenList() });
    rematch = null; clearTimeout(r.poll);
    online = { code: r.next, token: out.token, seat: 1, host: false };
    show("online");
  } catch (err) { overlay(err.message, "small"); r.asked = false; r.next = null; drawRematch(); }
}
async function rematchGo() {
  const r = rematch;
  if (!r) return;
  audio.sfx.click();
  if (r.seat === 1) {
    if (r.next) return rematchJoin(r);
    r.asked = true; drawRematch();
    onlineCall({ action: "rematch", code: r.code, token: r.token }).then((out) => { if (out.next && rematch === r) { r.next = out.next; rematchJoin(r); } }).catch(() => {});
    return;
  }
  $("btn-redo").disabled = true; $("btn-redo").textContent = "MAKING REMATCH…";
  await questionsLoaded;
  const prompts = []; // the host picks fresh ones at START
  const car = tuned(carById(save.car));
  try {
    const out = await onlineCall({ action: "create", deck: r.deck, name: r.name, car: car.id, power: fairCar(car).power, prompts, from: r.code, fromToken: r.token, crazy: !!r.crazy, equalCars: !!r.equal });
    rematch = null; clearTimeout(r.poll);
    online = { code: out.code, token: out.token, seat: 0, host: true };
    show("online");
  } catch (err) { overlay(err.message, "small"); drawRematch(); }
}

// my result for a round, sent once (retried if the network blips). Resolves with whether my friend had
// already given the same answer to that prompt (a FENDER BENDER: I get half).
async function onlineSend(round, res, ms = 0) {
  const o = race.online;
  const body = { action: "answer", code: o.code, token: o.token, round, tier: res.tier, answer: res.display || "", key: res.tier > 0 ? res.key || normalize(res.display || "") : "", ms: Math.round(Math.min(ms, RACE_SECONDS * 1000)) };
  for (let tries = 0; tries < 4; tries++) {
    try { return !!(await onlineCall(body)).half; } catch { await sleep(900); }
  }
  return false;
}

// ONLINE, at your own pace: my friend's answers arrive as they make them (polled), and their car runs up
// my road each time, their HUD card keeping count. Their race is done once they cross the line or run out
// of clock or prompts; one that goes quiet for longer than their clock could last is out of time.
const OPP_BOOST_MS = [2300, 2400, 2600, 2900, 3400, 4200];
function startOpponentFeed(token) {
  const o = race.online, oi = 1 - o.seat, r = race.racers[oi];
  const feed = { lastNews: Date.now(), anim: null, stop: false };
  const alive = () => token === raceToken && !feed.stop;
  const settle = () => {
    if (r.done) return;
    if (r.dist >= race.track.length || r.ms >= RACE_SECONDS * 1000 || r.prompts >= race.questions.length) {
      r.done = true;
      r.result = raceResult({ dist: r.dist, length: race.track.length, prompts: r.prompts, ms: Math.min(r.ms, RACE_SECONDS * 1000) });
      setText(r.elLeft, toGo(r));
      if (r.result.finished && !race.racers[o.seat].done) { overlay(`${r.name.toUpperCase()} FINISHED IN ${r.result.prompts}!`, "small"); setTimeout(() => { if (alive()) overlay(""); }, 1600); }
    }
  };
  const apply = (hit) => {
    const round = hit.round, q = race.questions[round];
    const key = normalize(hit.answer || "");
    const top = race.crazy && hit.tier === 1 && q ? !!buildIndex(q).get(key)?.top : false;
    const res = { tier: hit.tier, display: hit.answer || "", key, top, half: !!hit.half, bump: !!hit.half };
    const gain = roundMetres(res, r.power, race.crazy, race.leg);
    r.tiers.push(res.tier);
    r.log.push({ q: q?.q || "", answer: res.display || "—", tier: res.tier, top, gain, bump: res.bump });
    r.prompts++;
    r.ms = Math.max(r.ms, Number(hit.ms) || 0);
    const fx = effectTier(res.tier, race.crazy, top), dur = OPP_BOOST_MS[fx];
    feed.anim = { t0: performance.now(), dur, from: r.dist, gain, peak: (gain / 1500) * 3 };
    r.dist += gain; // where it's going (the animation catches the car up)
    scene.launch(oi, fx, dur / 1000);
    r.mini?.set(fx); // their rarity on their card's mini tach (your own reveal carries on)
    r.elTier.className = "badge t" + (race.crazy && res.top ? 5 : res.tier);
    r.elTier.textContent = race.crazy && res.top ? "JACKPOT" : TIERS[res.tier].short;
    settle();
  };
  // the car catching up with the answers it's been given
  const step = (now) => {
    if (!alive()) return;
    const A = feed.anim;
    if (A) {
      const k = Math.min(1, (now - A.t0) / A.dur), q1 = 1 - k, e = 1 - (2.5 * q1 ** 3 - 1.5 * q1 ** 4);
      const d = A.from + A.gain * e;
      scene.racers[oi].dist = d;
      scene.racers[oi].boost = A.peak * q1 * q1 * (1 + 4 * k);
      setText(r.elDist, Math.round(d).toLocaleString("en-US") + " M");
      if (!r.done) setText(r.elLeft, `${Math.max(0, Math.round(race.track.length - d)).toLocaleString("en-US")} M TO GO`);
      r.elBar.style.width = Math.min(100, (d / race.track.length) * 100).toFixed(1) + "%";
      if (k >= 1) { feed.anim = null; scene.racers[oi].boost = 0; }
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  const poll = async () => {
    if (!alive() || r.done) return;
    try {
      const st = await onlineCall({ action: "state", code: o.code, token: o.token });
      for (const hit of st.results.filter((x) => x.seat === oi).sort((a, b) => a.round - b.round)) {
        if (hit.round === r.prompts && !r.done) { apply(hit); feed.lastNews = Date.now(); }
      }
    } catch { /* keep trying */ }
    // quiet for longer than their clock could last (and a good margin for their reveals): out of time
    if (!r.done && Date.now() - feed.lastNews > Math.max(0, RACE_SECONDS * 1000 - r.ms) + 60000) { r.ms = RACE_SECONDS * 1000; settle(); }
    // every 2.5 s: each check is a request to the server, and the free plan allows only so many a day
    if (!r.done) setTimeout(poll, 2500);
  };
  poll();
  feed.done = () => r.done;
  return feed;
}


// ---------- anonymous round stats, answer reports, announcement ----------
// After each race: which prompts were played, how often people stall, which accepted answers were given.
// No player ID goes with it, and a stalled (unaccepted) answer's text is never sent.
function sendRoundStats() {
  const rounds = race.racers.flatMap((r) => r.log.map((l) => ({ prompt: l.q, tier: l.tier, ...(l.tier > 0 ? { answer: l.answer.toLowerCase().slice(0, 40) } : {}) })));
  if (rounds.length) api("round-stats", { method: "POST", body: JSON.stringify({ rounds: rounds.slice(0, 7) }) }).catch(() => {});
  if (rounds.length > 7) api("round-stats", { method: "POST", body: JSON.stringify({ rounds: rounds.slice(7, 14) }) }).catch(() => {});
}

// Results screen: tap an answer row to see what would have been in every rarity for that prompt, from
// COMMON up to ONE IN A VROOMILLION, with the tier you landed in marked.
const PEEK_SHOWN = 24; // answers listed per rarity before "SHOW ALL"
function peekList(list) {
  const box = h("div", { class: "peek-list" });
  if (!list.length) { box.textContent = "—"; return box; }
  const text = h("span", { text: list.slice(0, PEEK_SHOWN).join(", ").toUpperCase() });
  box.append(text);
  if (list.length > PEEK_SHOWN) {
    const more = h("button", { class: "link peek-more", type: "button", text: ` +${list.length - PEEK_SHOWN} MORE ▾` });
    more.addEventListener("click", (e) => {
      e.stopPropagation();
      audio.sfx.click();
      text.textContent = list.join(", ").toUpperCase();
      box.classList.add("all");
      more.remove();
    });
    box.append(more);
  }
  return box;
}
function rarityPeek(row, q, mine) {
  const lists = rankedLists(q?.a);
  if (!lists.some((l) => l?.length)) return row;
  const btn = h("button", { class: "link peek-link", type: "button", "aria-expanded": "false", text: "SEE EVERY RARITY ▾" });
  let panel = null;
  const toggle = () => {
    audio.sfx.click();
    if (panel) { panel.remove(); panel = null; btn.textContent = "SEE EVERY RARITY ▾"; btn.setAttribute("aria-expanded", "false"); return; }
    panel = h("div", { class: "peek" }, ...[5, 4, 3, 2, 1].map((t) => {
      const list = (lists[t - 1] || []).map((x) => x.split("|")[0]);
      return h("div", { class: "peek-tier c" + t + (mine?.tier === t ? " mine" : "") },
        h("div", { class: "peek-head" }, tierBadge(t, "span", true), mine?.tier === t ? h("span", { class: "peek-you", text: "← YOU" }) : null),
        peekList(list));
    }));
    row.append(panel);
    btn.textContent = "HIDE ▴";
    btn.setAttribute("aria-expanded", "true");
  };
  btn.addEventListener("click", toggle);
  row.classList.add("peekable");
  row.append(btn);
  row.addEventListener("click", (e) => { if (e.target === row || e.target.closest(".log-q, .log-text")) toggle(); });
  return row;
}

// "REPORT" beside each answer on the results screen: tell us a tier or answer is wrong.
function reportLink(prompt, entry) {
  const btn = h("button", { class: "link report-link", type: "button", text: "REPORT", "aria-label": `Report the answer ${entry.answer} for ${prompt}` });
  btn.addEventListener("click", () => {
    audio.sfx.click();
    const row = btn.closest(".log-row");
    if (row.querySelector(".report-form")) return;
    const reasons = [["too-common", "SHOULD BE RARER"], ["too-rare", "SHOULD BE MORE COMMON"], ...(entry.tier === 0 ? [["should-count", "SHOULD HAVE COUNTED"]] : [["should-not-count", "SHOULDN'T COUNT"]]), ["other", "SOMETHING ELSE"]]
      .filter(([r]) => entry.tier > 0 || !["too-common", "too-rare"].includes(r));
    const pick = h("select", { "aria-label": "What's wrong" }, ...reasons.map(([v, t]) => h("option", { value: v, text: t })));
    const note = h("input", { type: "text", maxlength: "200", placeholder: "optional: tell us more", "aria-label": "More detail" });
    const msg = h("span", { class: "note" });
    const form = h("form", { class: "report-form" }, h("span", { class: "note", text: `"${entry.answer}" →` }), pick, note, h("button", { class: "btn small", type: "submit", text: "SEND" }), msg);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      msg.textContent = "Sending…";
      try {
        const { res, body } = await api("report", { method: "POST", body: JSON.stringify({ prompt, answer: entry.answer, tier: entry.tier, reason: pick.value, note: note.value }) });
        if (!res.ok) throw new Error(body.error || "Couldn't send that.");
        form.replaceWith(h("p", { class: "note good", text: "Thanks — we'll take a look." }));
      } catch (err) { msg.textContent = err.message === "offline" ? "Reports work on the VROOMILLION website." : err.message; }
    });
    row.append(form);
    pick.focus();
  });
  return btn;
}

// The announcement set on the admin screen, shown at the top of the title screen.
let announcementText = null;
let trialOffer = false; // the launch offer: 24 hours of Unlimited for new accounts (from the server)
let signInWith = {}; // { google: bool, apple: bool }: which "Continue with..." buttons the server has set up
api("config").then(({ body }) => {
  announcementText = body.announcement || null;
  renderMeNews();
  signInWith = body.signIn || {};
  trialOffer = body.trialOffer === true;
  // the real number of players in the last 24 hours, on the home screen's event card
  const playing = Number.isInteger(body.playing) && body.playing > 0 ? body.playing : 0;
  $("ev-playing").textContent = playing ? `${playing.toLocaleString("en-US")} playing` : "";
  $("ev-playing").classList.toggle("hidden", !playing);
  if (current === "paywall") renderPaywall();
  if (!account && (signInWith.google || signInWith.apple)) { if (current === "account") renderAccount(); if (current === "paywall") renderPaywall(); }
}).catch(() => {});

// ---------- the admin screen: Overview, Players, Daily, Prompts, Reports, Settings ----------
const ADMIN_TABS = [["overview", "OVERVIEW"], ["players", "PLAYERS"], ["daily", "DAILY"], ["prompts", "PROMPTS"], ["missed", "MISSED"], ["reports", "REPORTS"], ["settings", "SETTINGS"]];
let adminTab = "overview";
const fmtDay = (d) => d.slice(5).replace("-", "/");
const fmtDate = (t) => (t ? new Date(t).toISOString().slice(0, 10) : "—");
const fmtM = (m) => Math.round(m).toLocaleString("en-US") + " M";
const tile = (label, value, sub) => h("div", { class: "admin-tile" }, h("div", { class: "admin-n", text: String(value) }), h("div", { class: "note", text: label }), sub ? h("div", { class: "admin-sub", text: sub }) : null);

// A one-series bar chart of daily values (oldest left). Hover or tap a bar for its exact value.
function barChart(title, rows, fmt = (n) => String(n)) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  const total = rows.reduce((t, r) => t + r.n, 0);
  const bars = h("div", { class: "chart-bars", role: "img", "aria-label": `${title}: ${rows.map((r) => `${r.day} ${fmt(r.n)}`).join(", ")}` },
    ...rows.map((r) => {
      const bar = h("div", { class: "chart-bar", title: `${r.day}: ${fmt(r.n)}`, tabindex: "0" });
      bar.style.height = Math.max(r.n ? 4 : 1, Math.round((r.n / max) * 100)) + "%";
      return h("div", { class: "chart-col" }, bar);
    }));
  const readout = h("div", { class: "chart-readout", text: `TOTAL ${fmt(total)} · PEAK ${fmt(max === 1 && !rows.some((r) => r.n) ? 0 : max)}` });
  bars.addEventListener("pointerover", (e) => { if (e.target.classList.contains("chart-bar")) readout.textContent = e.target.title.toUpperCase(); });
  bars.addEventListener("focusin", (e) => { if (e.target.classList.contains("chart-bar")) readout.textContent = e.target.title.toUpperCase(); });
  bars.addEventListener("pointerleave", () => { readout.textContent = `TOTAL ${fmt(total)} · PEAK ${fmt(max)}`; });
  return h("div", { class: "chart" },
    h("div", { class: "step-label", text: title }), bars,
    h("div", { class: "chart-axis" }, h("span", { text: fmtDay(rows[0].day) }), h("span", { text: fmtDay(rows.at(-1).day) })),
    readout);
}

function renderAdmin() {
  const box = $("admin-box");
  box.textContent = "";
  if (!account?.admin) { box.append(h("p", { class: "note", text: "Log in with an admin account." })); return; }
  const body = h("div", { class: "admin-body" });
  const tabs = h("div", { class: "admin-tabs", role: "tablist" }, ...ADMIN_TABS.map(([id, label]) =>
    h("button", { class: "admin-tab" + (adminTab === id ? " on" : ""), type: "button", role: "tab", "aria-selected": String(adminTab === id), text: label,
      onclick: () => { audio.sfx.click(); adminTab = id; renderAdmin(); } })));
  box.append(tabs, body);
  const fail = (e) => { body.textContent = ""; body.append(h("p", { class: "pay-msg bad", text: e.message === "offline" ? "The admin screen needs the live site." : e.message })); };
  body.append(h("p", { class: "note", text: "Loading…" }));
  ({ overview: adminOverview, players: adminPlayers, daily: adminDaily, prompts: adminPrompts, missed: adminMissed, reports: adminReports, settings: adminSettings })[adminTab](body).catch(fail);
}

async function adminOverview(body) {
  const o = await adminCall({ action: "overview" });
  body.textContent = "";
  const money = (n) => "$" + n.toLocaleString("en-US");
  body.append(
    h("div", { class: "step-label", text: "MONEY" }),
    h("div", { class: "admin-tiles" }, tile("TODAY", money(o.money.today)), tile("LAST 7 DAYS", money(o.money.week)), tile("ALL TIME", money(o.money.allTime), `${o.money.sales} SALE${o.money.sales === 1 ? "" : "S"} × $${o.money.price}`), tile("UNLIMITED", o.unlimited, "INCL. GIFTED")),
    barChart("REVENUE PER DAY (14 DAYS)", o.money.perDay, money),
    h("div", { class: "step-label", text: "PLAYERS" }),
    h("div", { class: "admin-tiles" }, tile("ACCOUNTS", o.users), tile("NEW (24H)", o.newToday), tile("ACTIVE TODAY", o.activity.devicesToday, `${o.activity.accountsToday} WITH ACCOUNTS`), tile("ACTIVE 7 DAYS", o.activity.devicesWeek, `${o.activity.accountsWeek} WITH ACCOUNTS`)),
    h("p", { class: "note", text: `Active = devices that played (with or without an account). ${o.activity.devicesAll.toLocaleString("en-US")} devices have played in all.` }),
    barChart("NEW ACCOUNTS PER DAY (14 DAYS)", o.signups),
    barChart("RACES STARTED PER DAY (14 DAYS)", [...o.races].reverse().map((r) => ({ day: r.day, n: r.total }))),
    h("table", { class: "admin-races" },
      h("tr", {}, ...["DAY", "1P", "GEAR", "HARD", "2P", "ALL"].map((t) => h("th", { text: t }))),
      ...o.races.slice(0, 7).map((r) => h("tr", {}, ...[fmtDay(r.day), r["solo-classic"], r["solo-car"], r["solo-hard"], r.versus, r.total].map((v) => h("td", { text: String(v) }))))),
    // the buying funnel, step by step: the offer after the free race, the paywall, checkout, and sales
    h("div", { class: "step-label", text: "BUYING FUNNEL (LAST 7 DAYS)" }),
    h("table", { class: "admin-races" },
      h("tr", {}, ...["DAY", "OFFER SEEN", "PAYWALL OPEN", "CHECKOUT", "SALES"].map((t) => h("th", { text: t }))),
      ...o.offers.slice(0, 7).map((f) => h("tr", {}, ...[fmtDay(f.day), f["offer-shown"], f["paywall-open"], f["checkout-start"],
        Math.round(((o.money.perDay.find((m) => m.day === f.day) || {}).n || 0) / o.money.price)].map((v) => h("td", { text: String(v) }))))),
    h("p", { class: "note", text: "Counts only, nothing about who. A paywall open is any time the paywall screen was shown (the offer after the free race, the home button, a locked mode)." }));
}

// The player list, built for lots of players: one compact line each, filter chips with counts,
// sortable columns, a page size, live search, CSV export, and the player's card in a pop-up.
const PLAYER_FILTERS = [["all", "ALL"], ["active", "ACTIVE 24H"], ["week", "ACTIVE 7D"], ["new", "NEW 24H"], ["trial", "FREE DAY"], ["paid", "PAID"], ["unlimited", "UNLIMITED"], ["premium", "PREMIUM CAR"], ["gifted", "GIFTED CAR"], ["sso", "GOOGLE/APPLE"], ["dormant", "AWAY 14D+"], ["admin", "ADMIN"]];
const PLAYER_COLS = [["email", "PLAYER", "email"], ["status", "STATUS", "paid"], ["races", "RACES", "races"], ["streak", "STREAK", "streak"], ["joined", "JOINED", "new"], ["seen", "SEEN", "seen"]];
const adminList = { q: "", filter: "all", sort: "new", limit: 50, offset: 0 };
const ago = (t) => {
  if (!t) return "—";
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "now" : m < 60 ? m + "m" : m < 1440 ? Math.round(m / 60) + "h" : m < 60 * 24 * 60 ? Math.round(m / 1440) + "d" : fmtDate(t);
};
async function adminPlayers(body, patch) {
  Object.assign(adminList, patch || {});
  const st = adminList;
  const list = await adminCall({ action: "players", q: st.q, filter: st.filter, sort: st.sort, limit: st.limit, offset: st.offset });
  const reload = (ch) => adminPlayers(body, ch).catch((err) => body.append(h("p", { class: "pay-msg bad", text: err.message })));
  const keepFocus = document.activeElement?.id === "admin-q";
  body.textContent = "";
  const search = h("input", { id: "admin-q", type: "search", value: st.q, placeholder: "search email or nickname", "aria-label": "Search players", autocomplete: "off" });
  let timer = 0;
  search.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => reload({ q: search.value.trim(), offset: 0 }), 350); });
  const form = h("form", { class: "admin-search" }, search,
    h("select", { "aria-label": "Players per page", onchange: (e) => reload({ limit: Number(e.target.value), offset: 0 }) },
      ...[25, 50, 100, 200].map((n) => h("option", { value: String(n), text: `${n} / PAGE`, ...(n === st.limit ? { selected: "" } : {}) }))),
    h("button", { class: "btn small", type: "button", text: "CSV", title: "Download this list (all pages) as a spreadsheet", onclick: () => downloadPlayersCsv() }));
  form.addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(timer); reload({ q: search.value.trim(), offset: 0 }); });
  const chips = h("div", { class: "admin-chips" }, ...PLAYER_FILTERS.map(([id, label]) =>
    h("button", { class: "admin-chip" + (st.filter === id ? " on" : ""), type: "button", "aria-pressed": String(st.filter === id),
      onclick: () => reload({ filter: id, offset: 0 }) }, label + " ", h("b", { text: (list.counts?.[id] ?? 0).toLocaleString("en-US") }))));
  const statusTag = (p) => ({ admin: "ADMIN", paid: "PAID", unlimited: "UNLIMITED", trial: "FREE DAY", free: "FREE" })[p.status] || "FREE";
  const head = h("tr", {}, ...PLAYER_COLS.map(([key, label, sort]) => {
    const on = st.sort === sort || (key === "joined" && st.sort === "old");
    const next = key === "joined" && st.sort === "new" ? "old" : sort;
    return h("th", { class: "c-" + key, "aria-sort": on ? (st.sort === "old" || st.sort === "email" ? "ascending" : "descending") : "none" },
      h("button", { type: "button", class: "admin-sort" + (on ? " on" : ""), onclick: () => reload({ sort: next, offset: 0 }) },
        label + (on ? (st.sort === "old" || st.sort === "email" ? " ▲" : " ▼") : "")));
  }));
  const rows = list.players.map((p) => {
    const tr = h("tr", { class: "admin-tr st-" + p.status, tabindex: "0", onclick: () => showPlayer(p),
      onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showPlayer(p); } } },
      h("td", { class: "c-email" }, h("div", { class: "admin-row-main", text: p.email }),
        h("div", { class: "admin-row-sub", text: [p.nickname, p.signIn !== "password" ? p.signIn.toUpperCase() : null, p.gifts.length ? `GIFT CAR ×${p.gifts.length}` : null, p.cars.length ? `PREMIUM ×${p.cars.length}` : null].filter(Boolean).join(" · ") })),
      h("td", { class: "c-status" }, h("span", { class: "admin-tag st-" + p.status, text: statusTag(p) })),
      h("td", { class: "c-races", text: p.races.toLocaleString("en-US") }),
      h("td", { class: "c-streak", text: p.streak ? String(p.streak) : "—" }),
      h("td", { class: "c-joined", text: ago(p.createdAt), title: new Date(p.createdAt).toISOString() }),
      h("td", { class: "c-seen", text: ago(p.lastSeen), title: p.lastSeen ? new Date(p.lastSeen).toISOString() : "never" }));
    return tr;
  });
  const pages = Math.max(1, Math.ceil(list.total / st.limit)), page = Math.floor(st.offset / st.limit) + 1;
  const jump = h("input", { type: "number", min: "1", max: String(pages), value: String(page), "aria-label": "Page", class: "admin-page-in" });
  jump.addEventListener("change", () => reload({ offset: (Math.max(1, Math.min(pages, Number(jump.value) || 1)) - 1) * st.limit }));
  const pager = () => h("div", { class: "admin-pager" },
    h("button", { class: "btn small", type: "button", text: "◀", "aria-label": "Previous page", disabled: page <= 1 ? "" : null, onclick: () => reload({ offset: Math.max(0, st.offset - st.limit) }) }),
    h("span", { class: "note" }, `${list.total ? st.offset + 1 : 0}–${st.offset + list.players.length} OF ${list.total.toLocaleString("en-US")} · PAGE `, jump, ` / ${pages}`),
    h("button", { class: "btn small", type: "button", text: "▶", "aria-label": "Next page", disabled: page >= pages ? "" : null, onclick: () => reload({ offset: st.offset + st.limit }) }));
  body.append(form, chips,
    rows.length ? h("div", { class: "admin-table-wrap" }, h("table", { class: "admin-table" }, h("thead", {}, head), h("tbody", {}, ...rows))) : h("p", { class: "note", text: "No players found." }),
    pager());
  if (keepFocus) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }

  async function downloadPlayersCsv() {
    try {
      const res = await fetch("/api/vroomillion/admin", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "players-csv", q: st.q, filter: st.filter, sort: st.sort }) });
      if (!res.ok) throw new Error("Couldn't make the file.");
      const url = URL.createObjectURL(await res.blob());
      const a = h("a", { href: url, download: `vroomillion-players-${st.filter}-${new Date().toISOString().slice(0, 10)}.csv` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { alert(e.message); }
  }

  function showPlayer(p, note = "") {
    document.querySelector(".admin-modal")?.remove();
    const detail = h("div", { class: "admin-player" });
    const close = () => { modal.remove(); document.removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    const modal = h("div", { class: "admin-modal", role: "dialog", "aria-modal": "true", "aria-label": "Player " + p.email,
      onclick: (e) => { if (e.target === modal) close(); } }, detail);
    document.addEventListener("keydown", esc);
    document.body.append(modal);
    const msg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite", text: note });
    const act = async (req, done, after) => {
      msg.textContent = "Working…";
      try { const out = await adminCall(req); if (after) after(out, done); else msg.textContent = done; } catch (e) { msg.textContent = e.message; }
    };
    const confirmBox = h("input", { type: "email", placeholder: "type their email to confirm", "aria-label": "Type the email to confirm deleting", autocomplete: "off" });
    const refresh = (np, done) => { showPlayer({ ...p, ...np }, done); reload(); };
    const carNames = (ids) => ids.map((id) => carById(id)?.name || id).join(", ");
    detail.append(...[
      h("div", { class: "admin-modal-head" },
        h("div", { class: "signed-in", text: p.email.toUpperCase() }),
        h("button", { class: "btn small", type: "button", text: "✕", "aria-label": "Close", onclick: close })),
      h("div", { class: "admin-facts" },
        ...[["STATUS", statusTag(p) + (p.paid ? ` · ${fmtDate(p.paidAt)}` : "") + (p.trialEndsAt ? ` · ENDS IN ${Math.max(0, Math.round((p.trialEndsAt - Date.now()) / 3600000))}H` : "")],
          ["NAME", p.nickname || "(default)"], ["SIGN-IN", p.signIn.toUpperCase()],
          ["RACES", p.races.toLocaleString("en-US")], ["STREAK", String(p.streak)],
          ["JOINED", `${fmtDate(p.createdAt)} (${ago(p.createdAt)} ago)`], ["LAST SEEN", p.lastSeen ? `${fmtDate(p.lastSeen)} (${ago(p.lastSeen)} ago)` : "never"],
          ["GIFT CARS", p.gifts.length ? carNames(p.gifts) : "none"], ["PREMIUM CARS", p.cars.length ? carNames(p.cars) : "none"]]
          .map(([k, v]) => h("div", {}, h("span", { class: "note", text: k }), h("span", { text: v })))),
      h("div", { class: "admin-actions row" },
        h("button", { class: "btn small", type: "button", text: p.unlimited ? "REMOVE UNLIMITED" : "GIVE UNLIMITED", onclick: () => act({ action: "set-unlimited", email: p.email, unlimited: !p.unlimited }, p.unlimited ? "Unlimited removed." : "Unlimited given.", refresh) }),
        h("button", { class: "btn small", type: "button", text: "GIVE TODAY'S DAILY RACES BACK", onclick: () => act({ action: "reset-free", email: p.email }, "Done. Their daily races come back next time they open the game while logged in.") }),
        h("button", { class: "btn small", type: "button", text: "RESET UNLIMITED RACES", onclick: () => act({ action: "reset-races", email: p.email }, "Done. Their next Unlimited race is RACE #1, with fresh prompts, next time they open the game while logged in.", refresh) }),
        p.nickname ? h("button", { class: "btn small", type: "button", text: "RESET NICKNAME", onclick: () => act({ action: "reset-nickname", email: p.email }, "Nickname reset to the default.", refresh) }) : null),
      h("div", { class: "step-label", text: "GIFT CARS" }),
      h("div", { class: "admin-actions row" },
        ...GIFT_CARS.map((id) => {
          const has = (p.gifts || []).includes(id);
          return h("button", { class: "btn small" + (has ? " on" : ""), type: "button", text: `${has ? "TAKE BACK" : "GIFT"} ${carById(id).name}`,
            onclick: () => act({ action: "gift-car", email: p.email, car: id, give: !has }, has ? "Taken back." : "Gifted! It appears in their garage next time they open the game logged in.", refresh) });
        })),
      // gift cars are capped to the best class X car on medal tracks unless the player is uncapped
      h("div", { class: "admin-actions row" },
        h("button", { class: "btn small" + (p.uncapped ? " on" : ""), type: "button", text: p.uncapped ? "GIFT CARS: UNCAPPED ON TRACKS (CAP THEM)" : "GIFT CARS: CAPPED ON TRACKS (UNCAP THEM)",
          onclick: () => act({ action: "set-uncapped", email: p.email, uncapped: !p.uncapped }, p.uncapped ? "Capped: their gift cars race at the best class X car's power on tracks." : "Uncapped: their gift cars race at full power on tracks (next time they open the game logged in).", refresh) })),
      h("div", { class: "step-label", text: "GAME MODES" }),
      h("div", { class: "admin-actions row" },
        ...THEMED_IDS.filter((id) => !THEMED[id].event).map((id) => [id, THEMED[id].name]).map(([id, name]) => {
          const has = (p.modes || []).includes(id);
          return h("button", { class: "btn small" + (has ? " on" : ""), type: "button", text: `${has ? "TAKE BACK" : "GIFT"} ${name}`,
            onclick: () => act({ action: "gift-mode", email: p.email, mode: id, give: !has }, has ? "Taken back." : "Gifted! It unlocks next time they open the game logged in.", refresh) });
        })),
      p.admin ? null : h("details", { class: "danger-zone" }, h("summary", { text: "Delete this account…" }),
        h("p", { class: "note", text: "Deletes the account, its sessions and its leaderboard scores. This can't be undone." }),
        confirmBox,
        h("button", { class: "btn small danger", type: "button", text: "DELETE ACCOUNT", onclick: () => act({ action: "delete-player", email: p.email, confirm: confirmBox.value }, "Account deleted.", () => { close(); reload(); }) })),
      msg].filter((k) => k != null && k !== false));
    detail.querySelector("button")?.focus();
  }
}

async function adminDaily(body, d) {
  const out = await adminCall({ action: "daily", ...(d ? { day: d } : {}) });
  body.textContent = "";
  const prev = new Date(Date.parse(out.day + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
  const next = new Date(Date.parse(out.day + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  body.append(h("div", { class: "admin-pager" },
    h("button", { class: "btn small", type: "button", text: "◀ DAY", onclick: () => adminDaily(body, prev) }),
    h("span", { class: "step-label", text: `DAILY RACES · ${out.day} (UTC)` }),
    out.day < today ? h("button", { class: "btn small", type: "button", text: "DAY ▶", onclick: () => adminDaily(body, next) }) : null));
  for (const r of out.races) {
    const msg = h("p", { class: "pay-msg", role: "status" });
    body.append(h("div", { class: "board-box" },
      h("div", { class: "board-title", text: `DAILY RACE ${r.race}` }),
      h("div", { class: "admin-tiles" }, tile("PLAYERS", r.players), tile("AVERAGE", fmtM(r.avg)), tile("TOP", fmtM(r.top))),
      r.scores.length ? h("ol", { class: "board" }, ...r.scores.map((s, i) => h("li", {},
        h("span", { class: "board-rank", text: String(i + 1) }),
        h("span", { class: "board-name", text: `${s.nickname} · ${s.email}` }),
        h("span", { class: "board-m", text: boardResult(s) }),
        h("button", { class: "link", type: "button", text: "remove", "aria-label": `Remove ${s.nickname}'s score`,
          onclick: async () => { msg.textContent = "Removing…"; try { await adminCall({ action: "remove-score", email: s.email, race: r.race, day: out.day }); adminDaily(body, out.day); } catch (e) { msg.textContent = e.message; } } })))) : h("p", { class: "note", text: "No scores." }),
      msg));
  }
  const days = [...new Set(out.history.map((x) => x.day))].sort();
  if (days.length) {
    const rows = [];
    for (let i = 13; i >= 0; i--) { const dd = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10); rows.push({ day: dd, n: out.history.filter((x) => x.day === dd).reduce((t, x) => t + x.n, 0) }); }
    body.append(barChart("DAILY RACE SCORES SENT PER DAY (14 DAYS)", rows));
  }
  body.append(h("div", { class: "step-label", text: "LIVE STREAKS (ACCOUNTS)" }),
    out.streaks.length ? h("table", { class: "admin-races" }, h("tr", {}, h("th", { text: "DAYS IN A ROW" }), h("th", { text: "PLAYERS" })),
      ...out.streaks.map((s) => h("tr", {}, h("td", { text: String(s.streak) }), h("td", { text: String(s.n) })))) : h("p", { class: "note", text: "No live streaks yet." }));
}

async function adminPrompts(body) {
  const out = await adminCall({ action: "prompts" });
  body.textContent = "";
  const t = out.totals;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "—");
  const detail = h("div", { class: "admin-player" });
  const open = async (prompt) => {
    detail.textContent = "Loading…";
    const p = await adminCall({ action: "prompt", prompt });
    detail.textContent = "";
    const s = p.stats || { plays: 0, stalls: 0, t1: 0, t2: 0, t3: 0, t4: 0, t5: 0 };
    detail.append(h("div", { class: "signed-in", text: prompt.toUpperCase() }),
      h("div", { class: "note", text: `PLAYED ${s.plays} · STALLED ${pct(s.stalls, s.plays)} · TRAFFIC JAM ${s.t1} · CRUISING ${s.t2} · FAST LANE ${s.t3} · TURBO ${s.t4} · VROOMILLION ${s.t5}` }),
      p.answers.length ? h("table", { class: "admin-races" }, h("tr", {}, h("th", { text: "ANSWER" }), h("th", { text: "TIER" }), h("th", { text: "TIMES" })),
        ...p.answers.map((a) => h("tr", {}, h("td", { text: a.answer }), h("td", { text: TIERS[a.tier].short }), h("td", { text: String(a.n) })))) : h("p", { class: "note", text: "No answers counted yet." }));
    detail.scrollIntoView({ block: "nearest" });
  };
  const table = (rows, extra) => rows.length ? h("div", { class: "admin-list" }, ...rows.map((r) => h("button", { class: "admin-row", type: "button", onclick: () => open(r.prompt).catch((e) => { detail.textContent = e.message; }) },
    h("span", { class: "admin-row-main", text: r.prompt }), h("span", { class: "admin-row-tags", text: extra(r) })))) : h("p", { class: "note", text: "Nothing yet — stats start with the next races played." });
  body.append(
    h("div", { class: "admin-tiles" }, tile("PROMPTS PLAYED", t.prompts), tile("ROUNDS", t.plays), tile("STALLED", pct(t.stalls, t.plays)), tile("VROOMILLIONS", t.vrooms)),
    detail,
    h("div", { class: "step-label", text: "MOST PLAYED" }), table(out.played, (r) => `${r.plays} PLAYS · ${pct(r.stalls, r.plays)} STALL`),
    h("div", { class: "step-label", text: "HARDEST (MOST STALLS, 5+ PLAYS)" }), table(out.stalled, (r) => `${pct(r.stalls, r.plays)} STALL · ${r.plays} PLAYS`),
    h("p", { class: "note", text: "Tap a prompt for its most common answers. Counted anonymously; only accepted answers are stored." }));
}

// approve an answer for a prompt at a tier: it counts from the next check on (the admin's own pick of tier)
const approveButtons = (prompt, answer, done, msg) => h("span", { class: "admin-approve" },
  h("span", { class: "note", text: "COUNTS AS " }),
  ...[1, 2, 3, 4].map((t) => h("button", { class: "btn small", type: "button", text: TIERS[t].short, title: `Approve as ${TIERS[t].name}`,
    onclick: async () => { msg.textContent = "…"; try { await adminCall({ action: "approve-answer", prompt, answer, tier: t }); done(); } catch (e) { msg.textContent = e.message; } } })));
async function adminMissed(body, status = "open") {
  const out = await adminCall({ action: "missed", status });
  body.textContent = "";
  body.append(h("div", { class: "admin-tabs small" }, ...["open", "approved", "dismissed"].map((st) =>
    h("button", { class: "admin-tab" + (st === status ? " on" : ""), type: "button", text: `${st.toUpperCase()} (${out.counts[st] || 0})`, onclick: () => adminMissed(body, st) }))),
    h("p", { class: "note", text: "Answers players tried that weren't on the lists (red lights), most tried first; open ones were tried at least twice. Approving one makes it count from the next check on, at the tier you pick. Counted without any player ID." }));
  if (!out.missed.length) { body.append(h("p", { class: "note", text: "Nothing here yet." })); return; }
  for (const m of out.missed) {
    const msg = h("span", { class: "note" });
    const redo = () => adminMissed(body, status);
    const act = (action) => async () => { msg.textContent = "…"; try { await adminCall({ action, prompt: m.prompt, answer: m.answer }); redo(); } catch (e) { msg.textContent = e.message; } };
    body.append(h("div", { class: "board-box report" },
      h("div", { class: "board-title", text: m.prompt.toUpperCase() }),
      h("div", { text: `"${m.answer}" · tried ${m.n} time${m.n === 1 ? "" : "s"} · last ${fmtDate(m.last_at)}` }),
      h("div", { class: "admin-actions row" },
        status !== "approved" ? approveButtons(m.prompt, m.answer, redo, msg) : h("button", { class: "btn small", type: "button", text: "UNDO APPROVAL", onclick: act("unapprove") }),
        status === "open" ? h("button", { class: "btn small", type: "button", text: "DISMISS", onclick: act("dismiss-missed") }) : null, msg)));
  }
}

const REASON_TEXT = { "too-common": "should be rarer", "too-rare": "should be more common", "should-count": "should count", "should-not-count": "shouldn't count", other: "other" };
async function adminReports(body, status = "open") {
  const out = await adminCall({ action: "reports", status });
  body.textContent = "";
  body.append(h("div", { class: "admin-tabs small" }, ...["open", "fixed", "dismissed"].map((st) =>
    h("button", { class: "admin-tab" + (st === status ? " on" : ""), type: "button", text: `${st.toUpperCase()} (${out.counts[st] || 0})`, onclick: () => adminReports(body, st) }))));
  if (!out.reports.length) { body.append(h("p", { class: "note", text: status === "open" ? "No open reports. Players send these from the results screen." : "None." })); return; }
  for (const r of out.reports) {
    const msg = h("span", { class: "note" });
    const set = (st) => async () => { msg.textContent = "…"; try { await adminCall({ action: "resolve-report", id: r.id, status: st }); adminReports(body, status); } catch (e) { msg.textContent = e.message; } };
    body.append(h("div", { class: "board-box report" },
      h("div", { class: "board-title", text: r.prompt.toUpperCase() }),
      h("div", { text: `"${r.answer || "—"}" scored ${TIERS[r.tier]?.name || "?"} — player says it ${REASON_TEXT[r.reason] || r.reason}` }),
      r.note ? h("div", { class: "note", text: `"${r.note}"` }) : null,
      h("div", { class: "note", text: fmtDate(r.at) }),
      h("div", { class: "admin-actions row" },
        r.reason === "should-count" && status === "open" && r.answer ? approveButtons(r.prompt, r.answer, () => adminReports(body, status), msg) : null,
        status !== "fixed" ? h("button", { class: "btn small", type: "button", text: "MARK FIXED", onclick: set("fixed") }) : null,
        status !== "dismissed" ? h("button", { class: "btn small", type: "button", text: "DISMISS", onclick: set("dismissed") }) : null,
        status !== "open" ? h("button", { class: "btn small", type: "button", text: "REOPEN", onclick: set("open") }) : null, msg)));
  }
}

async function adminSettings(body) {
  const out = await adminCall({ action: "get-settings" });
  body.textContent = "";
  const input = h("input", { type: "text", maxlength: "140", value: out.announcement, placeholder: "e.g. New prompts this weekend!", "aria-label": "Announcement" });
  const msg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const save = async (text) => {
    msg.textContent = "Saving…";
    try { const r = await adminCall({ action: "set-announcement", text }); input.value = r.announcement; msg.textContent = r.announcement ? "Live on everyone's title screen." : "Announcement removed."; announcementText = r.announcement || null; } catch (e) { msg.textContent = e.message; }
  };
  body.append(h("div", { class: "step-label", text: "TITLE-SCREEN ANNOUNCEMENT" }),
    h("p", { class: "note", text: "Shows at the top of everyone's title screen. Up to 140 characters. Leave empty to remove it." }),
    input,
    h("div", { class: "admin-actions row" },
      h("button", { class: "btn small", type: "button", text: "SAVE", onclick: () => save(input.value) }),
      h("button", { class: "btn small", type: "button", text: "REMOVE", onclick: () => save("") })),
    msg);
}

// Delete the account after re-entering the password.
function deleteAccountForm() {
  const noPw = account?.hasPassword === false; // a Google or Apple account confirms by typing DELETE
  const password = noPw
    ? h("input", { type: "text", autocomplete: "off", maxlength: "10", placeholder: "DELETE", "aria-label": "Type DELETE to confirm deleting your account" })
    : h("input", { type: "password", autocomplete: "current-password", maxlength: "128", placeholder: "your password", "aria-label": "Password to confirm deleting your account" });
  const msg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const go = h("button", { class: "btn danger", type: "submit", text: "DELETE MY ACCOUNT" });
  const form = h("form", { class: "auth-form hidden", novalidate: true },
    h("p", { class: "note", text: account?.unlimited ? "This removes your email and password and you lose Unlimited. It can't be undone." : "This removes your email and password. It can't be undone." }),
    h("label", {}, h("span", { text: noPw ? "TYPE DELETE" : "PASSWORD" }), password), go, msg);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    go.disabled = true;
    msg.className = "pay-msg";
    msg.textContent = "Deleting…";
    try {
      const { res, body } = await api("delete-account", { method: "POST", body: JSON.stringify(noPw ? { confirm: password.value } : { password: password.value }) });
      if (res.ok) { account = null; audio.sfx.deny(); show("title"); return; }
      msg.textContent = body.error || "Couldn't delete the account. Try again.";
    } catch {
      msg.textContent = "Couldn't reach the server. Try again.";
    }
    msg.className = "pay-msg bad";
    go.disabled = false;
  });
  const open = h("button", { class: "link", type: "button", text: "Delete account…", onclick: () => { open.remove(); form.classList.remove("hidden"); password.focus(); } });
  return h("div", { class: "danger-zone" }, open, form);
}

async function buyUnlimited() {
  countOffer("checkout-start");
  const btn = $("btn-buy");
  const msg = $("pay-msg");
  btn.disabled = true;
  msg.className = "pay-msg";
  msg.textContent = "Opening secure checkout…";
  try {
    const { res, body } = await api("checkout", { method: "POST", body: JSON.stringify({ acceptNoRefunds: $("agree-no-refunds")?.checked === true }) });
    if (res.ok && typeof body.url === "string" && body.url.startsWith("https://checkout.stripe.com/")) {
      window.location.assign(body.url);
      return;
    }
    if (res.status === 401) { account = null; renderPaywall(); }
    if (res.status === 409) { await refreshAccount(); return; }
    msg.textContent = body.error || "Couldn't start checkout. Try again later.";
  } catch {
    msg.textContent = "Payments only work on the VROOMILLION website, not in this preview.";
  }
  msg.className = "pay-msg bad";
  btn.disabled = false;
}

// WHAT'S NEW: the latest update (and the admin's announcement) on the ME screen, every update on its own
// screen. Something you haven't seen puts a dot on the ME tab until you open it.
const LOG_SEEN_KEY = "vroomillion.log-seen";
const ME_SEEN_KEY = "vroomillion.me-seen";
const newsKey = () => (CHANGELOG[0]?.id || "") + "|" + (announcementText || "");
// the home menu button gets a dot when anything behind it does
function menuDot() {
  const any = !!document.querySelector("#tabbar .tab.dot, #tabbar .tab.has-dot");
  $("btn-menu")?.classList.toggle("has-dot", any);
  document.querySelector('#home-menu [data-go="board"]')?.classList.toggle("has-dot", !!document.querySelector('#tabbar .tab[data-tab="board"].dot'));
}
function renderMeNews(opened = false) {
  const box = $("me-news");
  box.textContent = "";
  if (announcementText) box.append(h("div", { class: "announcement", role: "note", text: announcementText }));
  renderWhatsNew();
  if (opened) try { localStorage.setItem(ME_SEEN_KEY, newsKey()); } catch {}
  let seen = null;
  try { seen = localStorage.getItem(ME_SEEN_KEY); } catch {}
  document.querySelector('.tab[data-tab="account"]')?.classList.toggle("has-dot", seen !== newsKey());
  $("menu-me")?.classList.toggle("has-dot", seen !== newsKey());
  menuDot();
}
function logItems(entry) { return h("ul", { class: "log-items" }, ...entry.items.map((t) => h("li", { text: t }))); }
function renderWhatsNew() {
  const box = $("whats-new");
  const latest = CHANGELOG[0];
  box.textContent = "";
  if (!latest) return;
  let seen = null;
  try { seen = localStorage.getItem(LOG_SEEN_KEY); } catch {}
  // one short line on the ME screen; it opens the full list
  box.append(h("button", { class: "news-line", type: "button", "data-go": "updates" },
    seen !== latest.id ? h("span", { class: "soon-tag", text: "NEW" }) : h("span", { class: "news-k", text: "UPDATE" }),
    " ", latest.title.toUpperCase(), " ›"));
}
renderMeNews();
function renderUpdates() {
  const list = $("updates-list");
  list.textContent = "";
  for (const e of CHANGELOG) list.append(h("div", { class: "log-entry" }, h("p", { class: "log-head" }, h("span", { class: "log-date", text: e.date })), h("p", { class: "log-title", text: e.title }), logItems(e)));
  try { if (CHANGELOG[0]) localStorage.setItem(LOG_SEEN_KEY, CHANGELOG[0].id); } catch {}
}

// ---------- auto-update ----------
// Each deploy writes its version to version.json (tools/stamp.mjs). When a newer one is out, the page
// reloads itself to pick it up: right away on menu screens, or as soon as the player is back on one
// (never mid-race, in an online room, or while filling in a form). Progress is saved first.
const BUILD = "dev";
const SAFE_TO_RELOAD = new Set(["title", "how", "garage", "passport", "board", "updates", "leagues", "worldtour", "modes"]);
let updateReady = null;
function reloadForUpdate() {
  if (!updateReady || !SAFE_TO_RELOAD.has(current) || online) return;
  // once per version per tab, in case the CDN is still serving the old page for a moment
  try { if (sessionStorage.getItem("vroomillion.reloaded") === updateReady) return; sessionStorage.setItem("vroomillion.reloaded", updateReady); } catch {}
  try { if (backupTimer) sendBackup(); } catch {}
  overlay("NEW UPDATE!", "ok");
  setTimeout(() => location.reload(), 600);
}
async function checkForUpdate() {
  if (BUILD === "dev" || updateReady) return reloadForUpdate();
  if (document.hidden) return; // a background tab checks when it's shown again
  try {
    const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    const v = r.ok ? (await r.json()).v : null;
    if (v && v !== BUILD) { updateReady = v; reloadForUpdate(); }
  } catch {}
}
setInterval(checkForUpdate, 60 * 1000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkForUpdate(); });

let current = "title";
function show(name) {
  const prev = current;
  drive.prepare(prev, name); // the old place, with the car lifted out, is frozen before anything changes
  current = name;
  for (const s of document.querySelectorAll(".screen")) s.classList.toggle("active", s.id === "s-" + name);
  $("title-art").classList.toggle("hidden", name !== "title");
  document.body.dataset.screen = name;
  if (name !== "race" && name !== "results") document.body.dataset.theme = "";
  document.body.dataset.place = PLACE_OF[name] || "";
  if (PLACE_OF[name] === "grid" && !chaseScene.parked) { chaseScene.parked = true; chaseScene.speed = 0; chaseScene.todBase = clockPhase(); attractCar = null; attract(); }
  if (name !== "race") {
    $("pops").textContent = "";
    document.querySelector(".stage").classList.remove("launch", ...[0, 1, 2, 3, 4, 5].map((t) => "launch-t" + t));
  }
  fitScene();
  if (name === "title") {
    lineLaunch = false;
    raceToken++;
    audio.engineStop();
    attract();
    renderDaily();
  }
  if (updateReady) setTimeout(reloadForUpdate, 300);
  if (name === "updates") renderUpdates();
  if (name === "leagues") renderLeagues();
  if (name === "paywall") renderPaywall();
  if (name === "account") renderAccount();
  if (name === "admin") renderAdmin();
  if (name === "versus") renderVersus();
  if (name === "garage") renderGarage();
  if (name === "passport") renderPassport();
  if (name !== "passport") closeStamp();
  if (name === "board") renderBoardScreen();
  if (name === "online") renderOnline();
  if (name === "friends") renderFriends();
  for (const t of THEMED_IDS) if (name === THEMED[t].screen) renderModeLobby(t);
  if (name === "modes") renderModes();
  if (name === "archive") renderArchive();
  if (name === "quests") renderQuests();
  { const lob = THEMED_IDS.find((t) => THEMED[t].screen === name && THEMED[t].track);
    if (lob) { audio.unlock(); audio.music.play(THEMED[lob].track); audio.music.level(1); }
    else if (name !== "race" && name !== "results") audio.music.stop(); }
  questDot();
  if (name === "account") { renderMe(); renderMeNews(true); }
  // the tab bar lights up the section you're in
  const TAB_OF = { title: "title", modes: "modes", leagues: "modes", versus: "modes", online: "modes", worldtour: "modes", boxoffice: "modes", ontour: "modes", stadium: "modes", christmas: "modes", archive: "modes",
    garage: "garage", board: "board", quests: "board", passport: "board", friends: "board", account: "account", how: "account", updates: "account", admin: "account", paywall: "account" };
  for (const b of document.querySelectorAll("#tabbar .tab")) b.classList.toggle("on", b.dataset.tab === TAB_OF[name]);
  for (const b of document.querySelectorAll(".subnav [data-go]")) { if (b.dataset.go === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
  if (name === "title" || name === "leagues") versusDeck = null; // the plain 2P screen next time
  window.scrollTo({ top: 0 });
  drive.start(prev, name); // the car drives to the new place and parks, then the new screen arrives
}

function overlay(text, cls = "") {
  const o = $("overlay");
  o.textContent = "";
  if (!text) return;
  o.append(h("div", { class: "overlay-text " + cls, text }));
}

// Cars kept on the account (admin gifts, bought premium cars) go into the garage; one taken back leaves it.
const ACCOUNT_CARS = [...GIFT_CARS, ...PREMIUM.map((c) => c.id)];
function applyGifts() {
  // logged out (or offline) the save is left as it is; otherwise the account decides
  if (!account || !Array.isArray(account.gifts)) return;
  const gifts = [...account.gifts.filter((id) => GIFT_CARS.includes(id)), ...(account.cars || []).filter((id) => ACCOUNT_CARS.includes(id))];
  const fresh = gifts.filter((id) => !save.owned.includes(id));
  const gone = save.owned.filter((id) => ACCOUNT_CARS.includes(id) && !gifts.includes(id));
  if (!fresh.length && !gone.length) return;
  save.owned = [...save.owned.filter((id) => !gone.includes(id)), ...fresh];
  if (!save.owned.includes(save.car)) save.car = save.owned[0] || "rustbucket";
  save.gifts = gifts;
  persist();
  renderCash();
  // a premium car just bought: the new-car reveal
  const bought = fresh.find((id) => !GIFT_CARS.includes(id));
  if (bought && current !== "race") revealCar(carById(bought), [], "★ PREMIUM CAR ★");
  const giftId = fresh.find((id) => GIFT_CARS.includes(id));
  if (giftId && current !== "race") {
    const car = carById(giftId);
    const close = () => pop.remove();
    const pop = h("div", { class: "gift-pop", role: "dialog", "aria-modal": "true", "aria-label": "A gift for you" },
      h("div", { class: "gift-box" },
        h("div", { class: "gift-kicker", text: "★ A GIFT FOR YOU ★" }),
        spriteCanvas(car, 6),
        h("div", { class: "gift-name", text: car.name }),
        h("p", { class: "note", text: "It's in your garage. The best car in the game." }),
        h("button", { class: "btn big", type: "button", text: "DRIVE IT", onclick: () => { save.car = car.id; persist(); audio.sfx.lock(); close(); show("garage"); } }),
        h("button", { class: "link", type: "button", text: "Later", onclick: () => { audio.sfx.click(); close(); } })));
    pop.addEventListener("click", (e) => { if (e.target === pop) close(); });
    document.body.append(pop);
    audio.sfx.win();
  }
  if (current === "garage") renderGarage();
}

// ---------- car widgets ----------
function spriteCanvas(car0, scale = 4) {
  const car = save.owned.includes(car0.id) ? painted(car0, save.paint?.[car0.id] || 0) : car0; // your cars in your paint
  const src = carSprite(car);
  const cv = h("canvas", { class: "sprite", width: src.width, height: src.height, "aria-hidden": "true" });
  cv.getContext("2d").drawImage(src, 0, 0);
  cv.style.width = (src.width * scale) / (src.res || 1) + "px";
  return cv;
}

// a car as you race it: with its level's power and looks, in the paint you picked
const tuned = (car) => painted(tunedCar(car, save.carXp), save.paint?.[car.id] || 0);
const carLevel = (id) => levelFor(save.carXp?.[id]);
function statLine(car0) {
  const car = tuned(car0);
  const pct = car.unlimited ? 999 : Math.round(((car.power - 1) / 5) * 100);
  // a car beyond the scale (an admin gift) maxes the bar out and makes it glow
  const bar = h("span", { class: "bar" + (pct > 100 ? " over" : "") }, h("span", { class: "bar-fill" }));
  bar.firstChild.style.width = Math.min(100, Math.max(4, pct)) + "%";
  return h("div", { class: "statline" },
    h("span", { text: "PWR" }), bar, h("span", { class: "num" + (car.unlimited ? " inf" : ""), text: car.unlimited ? "×∞" : "×" + car.power.toFixed(2), title: car.unlimited ? "Unlimited power (the daily race and online races count it as ×" + fairCar(car).power.toFixed(2) + ")" : "" }),
    car.level >= MAX_LEVEL ? h("span", { class: "lv-tag maxed", text: "MAXED" }) : car.level >= 5 ? h("span", { class: "lv-tag", text: "TRAIL" }) : null,
    h("span", { class: "reach", text: `RACES CLASS ${car.cls} TRACKS AND BELOW` }));
}

// ◀ car ▶ selector over the cars you own.
function carPicker(mount, getId, setId) {
  const draw = () => {
    const owned = CARS.filter((c) => save.owned.includes(c.id));
    const car = carById(getId());
    const move = (d) => {
      const i = owned.findIndex((c) => c.id === car.id);
      setId(owned[(i + d + owned.length) % owned.length].id);
      audio.sfx.move();
      draw();
    };
    mount.textContent = "";
    mount.append(
      h("button", { class: "arrow", type: "button", "aria-label": "Previous car", onclick: () => move(-1), disabled: owned.length < 2 }, "◀"),
      h("div", { class: "picker-car" }, spriteCanvas(car, 5), h("div", { class: "car-name", text: car.name }), statLine(car)),
      h("button", { class: "arrow", type: "button", "aria-label": "Next car", onclick: () => move(1), disabled: owned.length < 2 }, "▶"),
    );
  };
  draw();
}

// The solo track choice: the tracks your car can race (its class and every class below), and the ones
// above it, locked. On a lower track your power is capped to that class's best car.
function trackPicker(mount) {
  const car = tuned(carById(save.car));
  const open = cityOpen(save.tracks);
  const current = raceTrackFor({ cars: [car], chosen: save.track, cityOpen: open });
  mount.textContent = "";
  for (const t of TRACKS) {
    const fits = classRank(t.cls) <= classRank(car.cls);
    const locked = !fits || (t.exclusive && !open);
    const page = save.tracks?.[t.id];
    const len = fits && !car.unlimited ? scaleTrack({ ...t, length: TRACK_LENGTH[t.cls] }, [racePower(car, t)]).length : TRACK_LENGTH[t.cls]; // as it will race in this car
    const why = !fits ? `NEEDS A CLASS ${t.cls} CAR` : locked ? "GOLD ON BOTH CLASS S TRACKS" : `${(len / 1000).toFixed(1)} KM` + (page?.medal ? ` · ${MEDAL_ICON[page.medal]}` : page ? " · ✓" : "");
    mount.append(h("button", {
      class: "track-btn" + (t.id === current.id ? " on" : "") + (locked ? " locked" : ""), type: "button", disabled: locked, "aria-pressed": String(t.id === current.id),
      onclick: () => { audio.sfx.click(); save.track = t.id; persist(); trackPicker(mount); },
    }, h("span", { class: "track-cls", text: t.cls }), h("span", { class: "track-name", text: locked && t.exclusive ? "??? (EXCLUSIVE)" : t.name }), h("span", { class: "track-why", text: why })));
  }
}

// ---------- menus ----------
const MODES = [
  { id: "classic", name: "CLASSIC", info: "SPORTS, SCREEN, MUSIC, PLACES" },
  { id: "car", name: "GEARHEAD", info: "CARS & HOW THEY WORK" },
  { id: "hard", name: "HARD MODE", info: "NICHE & EXPERT" },
  { id: "words", name: "WORD PLAY", info: "RHYMES, LETTERS & WORDS" },
];
const modeName = (id) => THEMED[id]?.name || MODES.find((m) => m.id === id)?.name || "CLASSIC";

function modeSwitch(mount, onChange, lockTags = true) {
  mount.textContent = "";
  mount.append(...MODES.map((m) => {
    // modes free players don't get: GEARHEAD and HARD MODE not at all, WORD PLAY after its one free race
    const locked = lockTags && !FREE_PLAY && !unlimitedNow() && (deckLocked(me(), m.id) || (m.id === "words" && !modeTrialLeft("words")));
    const trial = lockTags && !FREE_PLAY && !unlimitedNow() && m.id === "words" && !locked;
    return h("button", {
      class: "mode mode-" + m.id + (locked ? " locked" : ""), type: "button", "aria-pressed": String(save.deck === m.id),
      onclick: () => {
        if (lockTags && deckLocked(me(), m.id)) { audio.sfx.click(); openPaywall("deck"); return; } // no free race in these: never selected
        save.deck = m.id; persist(); audio.sfx.move(); modeSwitch(mount, onChange, lockTags); onChange?.();
      },
    }, h("span", { class: "mode-name", text: m.name }), h("span", { class: "mode-info", text: m.info }),
      locked ? h("span", { class: "mode-lock", text: "🔒 UNLIMITED ONLY" }) : trial ? h("span", { class: "mode-lock", text: "1 FREE RACE" }) : null);
  }));
}
// Prompts already raced. Logged in: the account's list (the same on every device, cached in
// save.acctSeen for a fast start). Not logged in: this device's own list (save.seen).
// The first time an account logs in on a device, what was played here without one is added to it.
// the new prompt system: a picked family -> the question the race engine plays (its answers, if any)
let qIndex = null;
const qByText = () => (qIndex && qIndex.size === QUESTIONS.length ? qIndex : (qIndex = new Map(QUESTIONS.map((q) => [q.q, q]))));
const famKeyOf = (prompt) => { const f = familyOf(prompt); return f ? famKey(f) : prompt; };
// WORLD TOUR: an answer's coordinates. The prompt's own answer file has them for most answers; a
// world gazetteer (geo/places.json: countries, capitals and big cities) covers the rest.
let GAZ = null;
const loadGazetteer = () => GAZ || (GAZ = fetch("geo/places.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((d) => (GAZ.data = d, d)));
function placeOf(q, res) {
  const keys = [res.key, normalize(res.display || "")].filter(Boolean);
  for (const k of keys) if (q?.at?.[k]) return q.at[k];
  const g = GAZ?.data;
  for (const k of keys) if (g?.[k]) return g[k];
  return null;
}
// prompts added with the new catalog keep their answers in answers/<slug>.json, loaded for the race
const extraQ = new Map();
const getQ = (p) => qByText().get(p) || extraQ.get(p);
// (a family built from Wikidata, or hand-written with an answers file, has answers even before it's loaded:
// leaving those out once shrank Unlimited to a few hundred prompts, which then came round again and again)
const hasQ = (p) => qByText().has(p) || extraQ.has(p) || !!(familyOf(p)?.src || familyOf(p)?.top);
function loadAnswers(prompts) {
  return Promise.all(prompts.filter((p) => !getQ(p)).map((p) =>
    fetch("answers/" + answerSlug(p) + ".json").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.a) extraQ.set(p, withCatalogRarity({ cat: "everyday", ...d, q: p })); }).catch(() => {})));
}
function v2Questions(picks) {
  // a prompt whose answers didn't load: the live check alone judges it
  return picks.map(({ family, prompt, tricky }) => ({ ...(getQ(prompt) || { q: prompt, a: [[], [], [], [], []], cat: "everyday", missing: true }), fam: famKey(family), ...(tricky ? { tricky: true } : {}) }));
}
// after a round: a rare answer the player could have given (none if the list didn't load)
function rareLine(q, index) {
  const ex = exampleAnswer(q, 4, Math.random, index);
  return ex ? `A RARE ONE HERE: ${ex.toUpperCase()}` : q.missing ? "COULDN'T LOAD THIS PROMPT'S ANSWERS" : "";
}
// pick the race's prompts, load any answer files, then start it
async function startRaceV2(setup) {
  await questionsLoaded;
  const daily = setup.daily && !setup.redo ? setup.daily : 0;
  const picks = daily ? dailyRace(dday()) : pickRace(setup.deck || save.deck, seenList(), MAX_PROMPTS, Math.random, { has: hasQ });
  overlay("LOADING…", "small");
  await Promise.race([loadAnswers(picks.map((x) => x.prompt)), new Promise((r) => setTimeout(r, 6000))]);
  overlay("");
  // a free player's WORD PLAY race: the server hands out the one free race now (and only once); the claim travels
  // with the setup so startRace lets exactly this race through
  let claimed = false;
  if (wordsDeck(setup) && deckNeedsClaim(me(), "words")) {
    if (!(await claimWordsRace())) return;
    claimed = true;
  }
  startRace({ ...setup, v2questions: v2Questions(picks), ...(claimed ? { wordsClaimed: true } : {}) });
}
// online races: twelve prompts fresh for both players (each one's history of families)
const v2OnlinePrompts = (deck, otherSeen = [], avoid = []) =>
  pickRace(deck, [...seenList(), ...otherSeen, ...avoid.map(famKeyOf)], MAX_PROMPTS, Math.random, { has: hasQ }).map((x) => x.prompt);

let accountSeen = null; // the account's list once synced, null when logged out
const deviceSeen = () => (Array.isArray(save.seen) ? save.seen : []);
const seenList = () => (account && accountSeen ? accountSeen : deviceSeen());
let seenQueue = Promise.resolve();
function sendSeen(change) {
  const email = account?.email;
  seenQueue = seenQueue.then(async () => {
    try {
      const { res, body } = await api("seen", { method: "POST", body: JSON.stringify(change) });
      if (!res.ok || account?.email !== email || !Array.isArray(body.seen)) return false;
      accountSeen = body.seen;
      if (Number.isInteger(body.races)) accountRaces = Math.max(body.races, accountRaces || 0);
      save.acctSeen = { email, list: body.seen };
      persist();
      return true;
    } catch { return false; } // offline: the next sync sends everything again
  });
  return seenQueue;
}
async function syncSeen() {
  syncProgress();
  if (!account?.email) { accountSeen = null; accountRaces = null; return; }
  const email = account.email;
  const cached = save.acctSeen?.email === email ? save.acctSeen.list : [];
  accountSeen = [...cached];
  const firstHere = save.seenMergedFor !== email;
  // anything raced while offline, plus (once per device) what was played here without an account
  const add = [...new Set([...cached, ...(firstHere ? deviceSeen() : [])])];
  if ((await sendSeen({ add, ...(firstHere && save.unlRaces ? { racesAtLeast: save.unlRaces } : {}) })) && firstHere) { save.seenMergedFor = email; persist(); }
  if (current === "leagues") renderLeagues();
  if (current === "versus") renderVersus();
}
// A prompt played again (once every prompt has been seen, the oldest come back) moves to the end of the
// history, so the next race brings back the next-oldest, not the same ones every time.
function markSeen(prompt) {
  if (account && accountSeen) {
    const again = accountSeen.includes(prompt);
    accountSeen = [...accountSeen.filter((p) => p !== prompt), prompt];
    save.acctSeen = { email: account.email, list: accountSeen };
    persist();
    sendSeen(again ? { touch: [prompt] } : { add: [prompt] });
  } else {
    save.seen = [...deviceSeen().filter((p) => p !== prompt), prompt];
    persist();
  }
}
// The count of fresh prompts left is hidden (they never run out: once every one is seen, the oldest come
// back), so this only holds the start button until the prompts have loaded.
function renderPromptsLeft(el, startBtn, ready) {
  el.className = "prompts-left";
  el.textContent = questionsReady ? "" : "LOADING PROMPTS…";
  startBtn.disabled = !questionsReady;
  if (questionsReady) ready();
}

// ---------- streaks and the daily leaderboard ----------
const STREAK_BONUS = 1000; // $ per day of the streak, up to STREAK_CAP days
const STREAK_CAP = 7;
// the streak right now: alive if the last daily race was today or yesterday (UTC)
function streakNow() {
  const t = dday(), y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const local = save.streak && [t, y].includes(save.streak.day) ? save.streak.count : 0;
  return Math.max(local, account?.streak || 0);
}

// One leaderboard (top 10 for a daily race), drawn into el.
async function drawBoard(el, n) {
  el.textContent = "";
  el.append(h("div", { class: "board-title", text: "DAILY RACE · TOP 10" }));
  let body;
  try { ({ body } = await api("daily-board?race=" + n)); } catch { el.append(h("p", { class: "note", text: "Leaderboards work on the VROOMILLION website." })); return; }
  if (!body.top?.length) { el.append(h("p", { class: "note", text: "Nobody on it yet today. Be the first!" })); return; }
  const list = h("ol", { class: "board" });
  body.top.forEach((r, i) => list.append(h("li", { class: body.me && body.me.rank === i + 1 && body.me.name === r.name ? "me" : "" },
    h("span", { class: "board-rank", text: String(i + 1) }), h("span", { class: "board-name", text: r.name }),
    h("span", { class: "board-m", text: boardResult(r) }))));
  el.append(list);
  el.append(h("p", { class: "note", text: body.me
    ? `YOU: #${body.me.rank} OF ${body.players} · ${boardResult(body.me)}`
    : `${body.players} PLAYER${body.players === 1 ? "" : "S"} TODAY` + (account ? "" : " · LOG IN TO GET ON THE BOARD") }));
}

// After a daily race: send the score once (logged in). The board and the curve both wait on this; it
// gives back the server's answer (the counted result, the day) or null (a guest, or offline).
function submitDaily(n, racer) {
  racer.posted ||= (async () => {
    if (!account) return null;
    try {
      const { res, body } = await api("daily", { method: "POST", body: JSON.stringify({ race: n, prompts: racer.result.prompts, ms: racer.result.ms, finished: racer.result.finished, metres: racer.result.dist, tiers: racer.tiers.slice(0, racer.result.prompts) }) });
      if (res.ok && Number.isInteger(body.streak)) { account.streak = body.streak; account.streakDay = body.day; }
      return res.ok ? body : null;
    } catch { return null; /* offline: just show the board */ }
  })();
  return racer.posted;
}

// After a daily race: send the score (logged in), then show the board.
function dailyBoardSlot(n, racer) {
  const el = h("div", { class: "board-box" }, h("p", { class: "note", text: "Loading the leaderboard…" }));
  submitDaily(n, racer).then(() => drawBoard(el, n));
  return el;
}

// "HOW YOU STACK UP", above the answers on every results screen. The field is everyone who ran the same
// race: only the daily race has one (everyone gets the same prompts, at x1). Anything else draws its
// prompts fresh for each player, so there's nobody to compare with and the panel says so.
function curveSlot(racer) {
  const TITLE = "HOW YOU STACK UP";
  if (!race.solo) return curveNote(TITLE, null, "A 1V1 HAS ONE RIVAL, NOT A CURVE. THE DAILY RACE HAS EVERYONE.");
  if (!race.daily) return curveNote(TITLE, null, "NO ONE ELSE RAN THESE PROMPTS. THE DAILY RACE IS THE SAME FOR EVERYONE: FINISH IT TO SEE WHERE YOU STAND.");
  const n = race.daily;
  const el = curveNote(`${TITLE} · DAILY RACE ${n}`, null, "Loading the curve…");
  (async () => {
    const posted = await submitDaily(n, racer);
    const run = raceScore(racer.result);
    let body;
    try {
      const got = await api(`daily-curve?race=${n}` + (posted?.day ? `&day=${posted.day}` : ""));
      if (!got.res.ok) throw new Error("bad");
      body = got.body;
    } catch { el.replaceWith(curveNote(`${TITLE} · DAILY RACE ${n}`, null, "THE CURVE WORKS ON THE VROOMILLION WEBSITE.")); return; }
    // logged in: the result the server counted (your first run today) is the one that sits on the curve
    const counted = Number.isFinite(body.me?.score) ? body.me.score : null;
    const mine = counted ?? run;
    if (mine == null || !body.counts) { el.replaceWith(curveNote(`${TITLE} · DAILY RACE ${n}`, null, "NO CURVE FOR THIS RACE.")); return; }
    el.replaceWith(curvePanel({ title: `${TITLE} · DAILY RACE ${n}`, counts: body.counts, mine, includesMe: counted != null, thisRun: run }));
    const st = standing(body.counts, mine, { includesMe: counted != null });
    if (st.state === "curve" && st.better >= 75) liftPreview(st.better); // a high rank: the Unlimited preview opens up
  })();
  return el;
}

// A racer's score out of 1,000, next to (never instead of) the distance
const scoreLine = (r) => { const sc = raceScore(r.result); return sc == null ? null : h("div", { class: "score-line", text: `SCORE ${sc.toLocaleString("en-US")} / ${SCORE_MAX.toLocaleString("en-US")}` }); };

function renderBoardScreen() {
  const root = $("board-lists");
  root.textContent = "";
  for (let n = 1; n <= DAILY_RACES; n++) { const el = h("div", { class: "board-box" }); root.append(el); drawBoard(el, n); }
  const nick = $("board-nick");
  nick.textContent = "";
  if (!account) { nick.append(h("p", { class: "note", text: "Log in and finish a daily race to get on the leaderboard." })); return; }
  nick.append(nicknameForm());
}

// The name on the leaderboard (never your email).
function nicknameForm() {
  const input = h("input", { type: "text", maxlength: "16", minlength: "3", value: account.nickname || "", "aria-label": "Leaderboard name", autocomplete: "off" });
  const msg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const form = h("form", { class: "nick-form" },
    h("label", { class: "note", text: "YOUR LEADERBOARD NAME" }), input,
    h("button", { class: "btn small", type: "submit", text: "SAVE NAME" }), msg);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    audio.sfx.click();
    try {
      const { res, body } = await api("nickname", { method: "POST", body: JSON.stringify({ nickname: input.value }) });
      msg.textContent = res.ok ? "Saved." : body.error || "Couldn't save that.";
      if (res.ok) account.nickname = body.nickname;
    } catch { msg.textContent = "Names work on the VROOMILLION website."; }
  });
  return form;
}

// ---------- FRIENDS (src/friends.js): add each other by friend code, see each other's daily race ----------
// A friend link (vroomillion.com/vroomillion/?friend=CODE) opens this screen with the code filled in. The code
// is kept for this tab until it's used, so it survives signing up or logging in on the way.
const FRIEND_CODE_RE = /^[A-HJKMNP-Z2-9]{8}$/;
let friendLink = "";
{
  const q = new URLSearchParams(location.search);
  const raw = (q.get("friend") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (q.has("friend")) { q.delete("friend"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
  try { friendLink = FRIEND_CODE_RE.test(raw) ? raw : sessionStorage.getItem("vroom.friend") || ""; if (FRIEND_CODE_RE.test(raw)) sessionStorage.setItem("vroom.friend", raw); } catch { friendLink = FRIEND_CODE_RE.test(raw) ? raw : ""; }
}
const useFriendLink = () => { friendLink = ""; try { sessionStorage.removeItem("vroom.friend"); } catch {} };
const showCode = (c) => (c ? c.slice(0, 4) + "-" + c.slice(4) : "");
let friendsData = null, friendsFor = null; // the list, and whose it is (a log-out or another account drops it)
let friendsMsg = { text: "", bad: false };
async function friendsCall(body) {
  const { res, body: out } = await api("friends", { method: "POST", body: JSON.stringify(body) });
  if (!res.ok) throw new Error(out.error || "Something went wrong. Try again.");
  return out;
}
async function friendsAction(body) {
  friendsMsg = { text: "Working…", bad: false };
  drawFriends();
  const asked = account?.email;
  try {
    const d = await friendsCall(body);
    if (account?.email !== asked) return;
    friendsData = d;
    friendsMsg = { text: d.message || "", bad: false };
  } catch (e) { friendsMsg = { text: e.network ? "Friends work on the VROOMILLION website." : e.message, bad: true }; }
  drawFriends();
}
// RACE a friend: make an ONLINE 1V1 race (Unlimited, like any online race) and send them an invite; it shows
// on their FRIENDS screen until they join, and the lobby waits for them as usual.
const onlineMyName = () => (account?.nickname && !/^RACER /.test(account.nickname) ? account.nickname : (save.onlineName || ""));
async function raceFriend(f) {
  audio.sfx.click();
  if (!unlimitedNow()) { openPaywall("mode"); return; }
  friendsMsg = { text: `Making a race for you and ${f.name}…`, bad: false };
  drawFriends();
  try {
    await questionsLoaded;
    const deck = ["classic", "car", "hard"].includes(save.onlineDeck) ? save.onlineDeck : "classic";
    const car = tuned(carById(save.car));
    const out = await onlineCall({ action: "create", deck, name: onlineMyName() || "HOST", car: car.id, power: fairCar(car).power, prompts: [], crazy: !!save.crazy, equalCars: !!save.equalCars });
    const room = { code: out.code, token: out.token, seat: 0, host: true, invited: f.name };
    await friendsCall({ action: "invite", code: f.code, room: out.code, token: out.token });
    online = room;
    show("online");
  } catch (e) { friendsMsg = { text: e.network ? "Online races work on the VROOMILLION website." : e.message, bad: true }; drawFriends(); }
}
async function joinFriendRace(inv) {
  audio.sfx.click();
  friendsMsg = { text: "Joining…", bad: false };
  drawFriends();
  try {
    const car = tuned(carById(save.car));
    const out = await onlineCall({ action: "join", code: inv.room, name: onlineMyName() || "RACER", car: car.id, power: fairCar(car).power, seen: seenList() });
    online = { code: inv.room, token: out.token, seat: 1, host: false };
    friendsCall({ action: "dismiss", code: inv.code }).catch(() => {});
    show("online");
  } catch (e) {
    friendsMsg = { text: e.network ? "Online races work on the VROOMILLION website." : e.message, bad: true };
    friendsCall({ action: "list" }).then((d) => { friendsData = d; drawFriends(); }).catch(() => drawFriends());
  }
}
// what's waiting (friend requests, race invites): a dot on the PROGRESS tab and the FRIENDS buttons, checked now
// and then while the game is open, and a quick note when a friend asks you to race
let friendCounts = { requests: 0, invites: 0 };
let friendsWaiting = false, questsWaiting = false;
// QUESTS and FRIENDS both live under the PROGRESS tab: a quest to claim or a friend waiting puts the dot on it
const progressDot = () => { document.querySelector('#tabbar .tab[data-tab="board"]')?.classList.toggle("dot", friendsWaiting || questsWaiting); menuDot(); };
function showFriendDot() {
  const n = friendCounts.requests + friendCounts.invites;
  friendsWaiting = n > 0;
  progressDot();
  for (const b of [$("me-friends"), ...document.querySelectorAll('.subnav [data-go="friends"]')]) if (b) b.textContent = n ? `FRIENDS (${n})` : "FRIENDS";
}
async function pingFriends() {
  if (!account?.email || document.hidden || ["race", "results"].includes(current)) return;
  try {
    const { res, body } = await api("friends", { method: "POST", body: JSON.stringify({ action: "counts" }) });
    if (!res.ok) return;
    const more = body.invites > friendCounts.invites;
    friendCounts = { requests: Number(body.requests) || 0, invites: Number(body.invites) || 0 };
    showFriendDot();
    if (more && current !== "online") { overlay("A FRIEND WANTS TO RACE! SEE FRIENDS", "small"); setTimeout(() => overlay(""), 2600); }
    if (more && current === "friends") renderFriends();
  } catch { /* offline */ }
}
setInterval(pingFriends, 60000); // once a minute: every ping is a request to the server

function renderFriends() {
  const box = $("friends-box");
  if (!account) {
    box.textContent = "";
    if (!accountTab) accountTab = "signup";
    box.append(h("p", { class: "note", text: friendLink ? `Make a free account (or log in) to add your friend. Their code ${showCode(friendLink)} is saved for you.` : "Friends are on your account. Make a free one, or log in." }),
      h("div", { class: "acct-tabs", role: "tablist" },
        ...[["signup", "I'M NEW: SIGN UP"], ["login", "I HAVE AN ACCOUNT"]].map(([id, label]) => h("button", { class: "acct-tab" + (accountTab === id ? " on" : ""), type: "button", role: "tab", "aria-selected": String(accountTab === id), text: label,
          onclick: () => { audio.sfx.click(); accountTab = id; renderFriends(); } }))),
      authForm(accountTab, () => { try { localStorage.setItem("vroom.hadAccount", "1"); } catch {} accountTab = null; renderFriends(); }));
    return;
  }
  friendsMsg = { text: "", bad: false };
  if (friendsFor !== account.email) { friendsData = null; friendsFor = account.email; }
  if (!friendsData) { box.textContent = ""; box.append(h("p", { class: "note", text: "Loading…" })); }
  else drawFriends();
  const asked = account.email;
  friendsCall({ action: "list" }).then((d) => { if (account?.email !== asked) return; friendsData = d; friendCounts = { requests: d.incoming.length, invites: d.invites.length }; showFriendDot(); drawFriends(); })
    .catch((e) => { friendsMsg = { text: e.network ? "Friends work on the VROOMILLION website." : e.message, bad: true }; drawFriends(); });
}
function drawFriends() {
  const box = $("friends-box");
  if (current !== "friends" || !account) return;
  box.textContent = "";
  const msg = h("p", { class: "pay-msg" + (friendsMsg.bad ? " bad" : ""), role: "status", "aria-live": "polite", text: friendsMsg.text });
  const d = friendsData;
  if (!d) { box.append(msg); return; }
  const act = (action, f) => () => { audio.sfx.click(); friendsAction({ action, code: f.code }); };
  const sure = (text, action, f) => () => { audio.sfx.click(); if (confirm(text)) friendsAction({ action, code: f.code }); };
  // your code, to send to friends
  const shareText = `Add me as a friend in VROOMILLION! My code is ${showCode(d.code)}`;
  const mine = h("div", { class: "online-card" },
    h("div", { class: "step-label", text: "YOUR FRIEND CODE" }),
    h("div", { class: "friend-code", text: showCode(d.code) }),
    h("p", { class: "note", text: "Send it (or the link) to friends. Only people you give it to can find you: never by email or name." }),
    h("div", { class: "row friend-btns" },
      h("button", { class: "btn small", type: "button", text: "COPY LINK", onclick: async () => { audio.sfx.click(); try { await navigator.clipboard.writeText(d.link); friendsMsg = { text: "Link copied!", bad: false }; } catch { friendsMsg = { text: d.link, bad: false }; } drawFriends(); } }),
      navigator.share ? h("button", { class: "btn small", type: "button", text: "SHARE", onclick: () => { audio.sfx.click(); navigator.share({ text: shareText, url: d.link }).catch(() => {}); } }) : null,
      h("button", { class: "btn small", type: "button", text: "NEW CODE", onclick: () => { audio.sfx.click(); if (confirm("Make a new friend code? Your old code and link stop working. Friends you already have stay.")) friendsAction({ action: "new-code" }); } })));
  // add a friend
  const input = h("input", { type: "text", maxlength: "9", value: showCode(friendLink), placeholder: "ABCD-2345", "aria-label": "Friend code", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", class: "code-in" });
  const add = h("form", { class: "online-card" }, h("div", { class: "step-label", text: "ADD A FRIEND" }), input,
    h("button", { class: "btn big", type: "submit", text: "SEND FRIEND REQUEST" }));
  add.addEventListener("submit", (e) => {
    e.preventDefault();
    audio.sfx.click();
    const code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!FRIEND_CODE_RE.test(code)) { friendsMsg = { text: "A friend code is 8 letters and numbers, like ABCD-2345.", bad: true }; drawFriends(); return; }
    useFriendLink();
    friendsAction({ action: "add", code });
  });
  const section = (label, items) => (items.length ? [h("div", { class: "step-label friends-label", text: label }), h("ul", { class: "friends-list" }, ...items)] : []);
  const row = (f, sub, ...btns) => h("li", { class: "friend-row" },
    h("div", { class: "friend-main" }, h("div", { class: "friend-name", text: f.name }), sub ? h("div", { class: "friend-sub", text: sub }) : null),
    h("div", { class: "friend-acts" }, ...btns));
  const btn = (text, onclick, cls = "") => h("button", { class: "btn small " + cls, type: "button", text, onclick });
  const today = (r) => (r ? boardResult(r) + (r.score != null ? ` · SCORE ${r.score}` : "") : "NOT RACED YET");
  // today's daily race, you and your friends, best score first
  const field = [{ ...d.me, you: true }, ...d.friends].filter((f) => f.daily[0]);
  field.sort((a, b) => (b.daily[0].score ?? -1) - (a.daily[0].score ?? -1));
  const board = d.friends.length ? h("div", { class: "board-box" },
    h("div", { class: "board-title", text: "TODAY'S DAILY RACE · YOU & FRIENDS" }),
    field.length ? h("ol", { class: "board" }, ...field.map((f, i) => h("li", { class: f.you ? "me" : "" },
      h("span", { class: "board-rank", text: String(i + 1) }), h("span", { class: "board-name", text: f.you ? `${f.name} (YOU)` : f.name }),
      h("span", { class: "board-m", text: boardResult(f.daily[0]) }))))
      : h("p", { class: "note", text: "Nobody's raced today's daily race yet. Be first!" })) : null;
  box.append(...[
    msg,
    ...section(`RACE INVITES (${d.invites.length})`, d.invites.map((f) => row(f, "WANTS TO RACE YOU ONLINE · FREE TO JOIN",
      btn("JOIN RACE", () => joinFriendRace(f), "good"), btn("NO THANKS", act("dismiss", f))))),
    ...section(`INCOMING REQUESTS (${d.incoming.length})`, d.incoming.map((f) => row(f, "WANTS TO BE FRIENDS",
      btn("ACCEPT", act("accept", f), "good"), btn("DECLINE", act("decline", f)), btn("BLOCK", sure(`Block ${f.name}? They won't be able to send you friend requests.`, "block", f))))),
    board,
    ...section(`FRIENDS (${d.friends.length})`, d.friends.map((f) => row(f, `STREAK ${f.streak} · TODAY: ${today(f.daily[0])}`,
      btn("RACE", () => raceFriend(f), "good"), btn("REMOVE", sure(`Remove ${f.name} from your friends?`, "remove", f)), btn("BLOCK", sure(`Block ${f.name}? They stop being your friend and can't send you requests.`, "block", f))))),
    d.friends.length || d.incoming.length ? null : h("p", { class: "note", text: "No friends yet. Send your code to someone, or add theirs below." }),
    add,
    mine,
    ...section(`SENT REQUESTS (${d.outgoing.length})`, d.outgoing.map((f) => row(f, "WAITING FOR THEM", btn("CANCEL", act("cancel", f))))),
    ...section(`BLOCKED (${d.blocked.length})`, d.blocked.map((f) => row(f, null, btn("UNBLOCK", act("unblock", f))))),
  ].filter(Boolean));
}

// Unlimited races are numbered: RACE #1, RACE #2... (on the account when logged in, else this device)
let accountRaces = null;
const racesRun = () => (account && accountRaces != null ? accountRaces : save.unlRaces || 0);

// ---------- the RACE ARCHIVE: every 1-player CLASSIC race, to race again ----------
// It opens once a player has raced every CLASSIC prompt (admins: always). Races are kept in save.raceLog
// (race number -> its seven prompt families) and their best distance in save.raceBest.
let archiveJustUnlocked = false;
const classicKeys = () => { const out = new Map(); for (const f of poolFamilies("classic")) if (f.prompts.some(hasQ) && !out.has(famKey(f))) out.set(famKey(f), f); return out; };
function classicLeft() { const seen = new Set(seenList()); let n = 0; for (const k of classicKeys().keys()) if (!seen.has(k)) n++; return n; }
const archiveOpen = () => !!save.archiveUnlocked || !!account?.admin;
// races from before the archive existed: rebuilt once from the history, seven CLASSIC prompts at a time, in order
function archiveRaces() {
  if (!save.raceLogFilled && (!account || accountSeen)) {
    const log = { ...(save.raceLog || {}) };
    const keys = classicKeys(), logged = new Set(Object.values(log).flat());
    const hist = seenList().filter((k) => keys.has(k) && !logged.has(k));
    for (let n = 1, i = 0; n <= racesRun() && i < hist.length; n++) if (!log[n]) { log[n] = hist.slice(i, i + 7); i += 7; }
    save.raceLog = log; save.raceLogFilled = true; persist();
  }
  return Object.entries(save.raceLog || {}).map(([n, keys]) => ({ n: Number(n), keys })).filter((r) => r.keys?.length).sort((a, b) => a.n - b.n);
}
function renderArchive() {
  const grid = $("archive-grid"), note = $("archive-note");
  grid.textContent = "";
  if (!questionsReady) { note.textContent = "LOADING…"; questionsLoaded.then(() => current === "archive" && renderArchive()); return; }
  if (!archiveOpen()) {
    const left = Math.ceil(classicLeft() / 7);
    note.textContent = `Race every CLASSIC prompt to open the archive: a grid of every race you've driven, to race again. About ${left.toLocaleString("en-US")} race${left === 1 ? "" : "s"} to go.`;
    return;
  }
  const races = archiveRaces();
  note.textContent = races.length ? `Every CLASSIC race you've driven: ${races.length.toLocaleString("en-US")} of them. Tap one to race it again.` : "Your races will show up here.";
  for (const r of races) {
    const best = save.raceBest?.[r.n];
    grid.append(h("button", { class: "arch-race" + (best ? " done" : ""), type: "button", onclick: () => { audio.sfx.click(); replayRace(r.n); } },
      h("b", { text: "#" + r.n.toLocaleString("en-US") }), h("span", { text: best ? best.toLocaleString("en-US") + " M" : "RACE IT" })));
  }
}
async function replayRace(n) {
  const keys = save.raceLog?.[n];
  if (!keys?.length) return;
  await questionsLoaded;
  const fams = classicKeys();
  const picks = keys.map((k) => fams.get(k)).filter(Boolean).map((f) => ({ family: f, prompt: f.prompts.find(hasQ) || f.prompts[0] }));
  if (!picks.length) return;
  overlay("LOADING…", "small");
  await Promise.race([loadAnswers(picks.map((x) => x.prompt)), new Promise((r) => setTimeout(r, 6000))]);
  overlay("");
  startRace({ mode: "solo", deck: "classic", replay: n, v2questions: v2Questions(picks) });
}

function renderLeagues() {
  // the daily race: the same prompts for everyone today, free for every player
  const daily = $("daily-solo");
  daily.textContent = "";
  const done = dailyDone(save, dday());
  for (let n = 1; n <= DAILY_RACES; n++) {
    const played = n in done;
    daily.append(h("button", {
      class: "btn daily-race" + (played ? " done" : ""), type: "button", disabled: played,
      text: played ? "TODAY'S DAILY RACE" + (save.dailyResult?.day === dday() ? ` ✓ ${dailyText(save.dailyResult)}` : done[n] ? ` ✓ ${done[n].toLocaleString("en-US")} M` : " ✓ PLAYED") : "PLAY TODAY'S DAILY RACE",
      onclick: () => { audio.sfx.click(); startRace({ mode: "solo", daily: n }); },
    }));
  }
  const st = streakNow();
  $("daily-note").textContent = (dailyLeft(save, dday())
    ? "Same prompts for everyone today, every car equal. Free, once a day."
    : `Done. A new daily race in ${timeLeft()}.`) + (st ? ` Streak: ${st} day${st === 1 ? "" : "s"}.` : "");
  modeSwitch($("mode-solo"), renderLeagues);
  // the themed modes: each has its own home screen
  const themed = $("themed-modes");
  if (themed) {
    themed.textContent = "";
    themed.append(...shownModes().map((id) => h("button", { class: "themed-mode tm-" + id, type: "button", onclick: () => { audio.sfx.click(); show(THEMED[id].screen); } },
      h("span", { class: "tm-name", text: THEMED[id].name }),
      h("span", { class: "tm-info", text: THEMED[id].card }),
      h("span", { class: "tm-tag", text: THEMED[id].event ? THEMED[id].tag : ownsMode(id) ? "YOURS" : modeTrialLeft(id) ? "1 FREE RACE" : "$5" }))));
  }
  const rules1p = $("rules-solo");
  rules1p.textContent = "";
  rules1p.append(ruleToggles(false));
  carPicker($("picker-solo"), () => save.car, (id) => { save.car = id; persist(); trackPicker($("track-solo")); });
  trackPicker($("track-solo"));
  { const pages = Object.values(save.tracks || {}); $("best-solo").textContent = pages.length ? `Passport: ${pages.length} of ${TRACKS.length} tracks, ${pages.filter((p) => p.medal === "gold").length} gold.` : ""; }
  const ok = canRace(me(), dayKey(), { mode: "solo", deck: save.deck });
  renderPromptsLeft($("left-solo"), $("btn-start-1p"), () => {
    const d = save.deck, tryWords = d === "words" && !unlimitedNow() && !FREE_PLAY && modeTrialLeft("words");
    $("btn-start-1p").textContent = ok ? `START RACE #${(racesRun() + 1).toLocaleString("en-US")}` : tryWords ? "▶ START MY FREE WORD PLAY RACE" : deckLocked(me(), d) ? `🔒 ${modeName(d)}: UNLIMITED — $5` : "UNLIMITED RACES — $5";
    const left = Math.ceil(classicLeft() / 7);
    $("btn-archive").textContent = archiveOpen() ? "🏁 RACE ARCHIVE · REPLAY ANY RACE" : `🔒 RACE ARCHIVE · ${left.toLocaleString("en-US")} RACE${left === 1 ? "" : "S"} TO GO`;
  });
}

const versus = { p1: save.car, p2: save.car };
// Race rules the player can switch: CRAZY MODE (unlimited races and 1v1, never the daily race) and,
// for 1v1, whether the cars matter. Kept on the save, so they stick between races.
function ruleToggles(versusRules) {
  const box = h("div", { class: "rules" });
  const draw = () => {
    box.textContent = "";
    const toggle = (key, label, on, off) => h("button", { class: "rule-btn" + (save[key] ? " on" : ""), type: "button", "aria-pressed": String(!!save[key]),
      onclick: () => { audio.sfx.click(); save[key] = !save[key]; persist(); draw(); } },
      h("span", { class: "rule-name", text: `${label}: ${save[key] ? "ON" : "OFF"}` }), h("span", { class: "rule-note", text: save[key] ? on : off }));
    box.append(toggle("crazy", "CRAZY MODE", `Flipped! Only the ${CRAZY_TOP} most obvious answers hit the jackpot`, "Rarer answers score more"));
    if (versusRules) box.append(toggle("equalCars", "EQUAL CARS", "Cars don't matter: both x1", "Your car's power counts"));
  };
  draw();
  return box;
}

let versusDeck = null; // a themed mode's id: 2 players in it (opened from its home screen)
function renderVersus() {
  const themed = !!THEMED[versusDeck];
  $("vs-themed").classList.toggle("hidden", !themed);
  $("vs-themed").textContent = themed ? `${THEMED[versusDeck].name} · 2 PLAYERS` : "";
  $("mode-2p").classList.toggle("hidden", themed);
  $("left-2p").classList.toggle("hidden", themed);
  if (themed) { $("btn-start-2p").textContent = "START " + THEMED[versusDeck].name; $("btn-start-2p").disabled = !ownsMode(versusDeck); }
  else {
    modeSwitch($("mode-2p"), renderVersus, false); // 2P is Unlimited as a whole, so no lock on each mode
    renderPromptsLeft($("left-2p"), $("btn-start-2p"), () => {
      $("btn-start-2p").textContent = canRace(me(), dayKey(), { mode: "versus", deck: save.deck }) ? "START RACE" : "2P IS UNLIMITED — $5";
    });
  }
  const rules2p = $("rules-2p");
  rules2p.textContent = "";
  rules2p.append(ruleToggles(true));
  versus.p1 = save.car;
  versus.p2 = save.car;
  carPicker($("picker-p1"), () => versus.p1, (id) => { versus.p1 = id; });
  carPicker($("picker-p2"), () => versus.p2, (id) => { versus.p2 = id; });
}

// ---------- the garage: collection, daily deals, levels and paint ----------
// GARAGE %: how much of the collection (every car you can earn by playing) you own. Milestones pay cash
// and give a title shown on the title screen.
const MILESTONES = [
  { pct: 10, cash: 2000, title: "CAR NUT" },
  { pct: 25, cash: 15000, title: "COLLECTOR" },
  { pct: 50, cash: 120000, title: "CURATOR" },
  { pct: 75, cash: 800000, title: "MOGUL" },
  { pct: 100, cash: 3000000, title: "THE COMPLETIST" },
];
const collected = () => COLLECTION.filter((c) => save.owned.includes(c.id)).length;
const collectPct = () => Math.floor((collected() / COLLECTION.length) * 100);
const collectorTitle = () => [...MILESTONES].reverse().find((m) => (save.collect || []).includes(m.pct))?.title || null;
// pays out any milestone just reached; returns the ones it paid
function checkCollection() {
  const pct = (collected() / COLLECTION.length) * 100;
  const got = MILESTONES.filter((m) => pct >= m.pct && !(save.collect || []).includes(m.pct));
  if (!got.length) return [];
  save.collect = [...(save.collect || []), ...got.map((m) => m.pct)];
  save.cash += got.reduce((a, m) => a + m.cash, 0);
  persist();
  renderCash(true);
  return got;
}

// RARITY badge, in the answer-tier colours
const rarityBadge = (car) => h("span", { class: "rar r" + rarityClass(car), text: rarityOf(car) });

// TODAY'S DEALS: three cars you don't own yet, near what you can afford, 20-40% off. Picked once a day
// (so they don't shuffle as your cash changes) and kept in the save.
const DEAL_OFF = [20, 30, 40];
function todaysDeals() {
  const day = dday();
  if (save.deals?.day === day) return save.deals;
  const pool = COLLECTION.filter((c) => c.price > 0 && !c.exclusive && !save.owned.includes(c.id)).sort((a, b) => a.price - b.price);
  let from = pool.findIndex((c) => c.price >= save.cash * 0.6);
  if (from < 0) from = Math.max(0, pool.length - 9);
  const window = pool.slice(from, from + 9);
  let seed = 0;
  for (const ch of day) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const picks = [];
  while (picks.length < 3 && window.length) picks.push(window.splice((seed = (seed * 1103515245 + 12345) >>> 0) % window.length, 1)[0]);
  save.deals = { day, list: picks.map((c, i) => ({ id: c.id, off: DEAL_OFF[i] })) };
  persist();
  return save.deals;
}
const dealPrice = (car) => {
  const d = save.deals?.day === dday() ? save.deals.list.find((x) => x.id === car.id) : null;
  return d ? Math.round((car.price * (100 - d.off)) / 100 / 10) * 10 : car.price;
};
const dollars = (cents) => "$" + (cents / 100).toFixed(2);

function renderGarage() {
  const root = $("garage-list");
  root.textContent = "";
  // the collection meter
  const pct = collectPct();
  const next = MILESTONES.find((m) => !(save.collect || []).includes(m.pct));
  const meter = h("div", { class: "collect" },
    h("div", { class: "collect-top" },
      h("span", { class: "collect-n", text: `GARAGE ${collected()} / ${COLLECTION.length}` }),
      h("span", { class: "collect-pct", text: pct + "%" })),
    h("div", { class: "collect-bar" }, h("span", { class: "collect-fill" })),
    h("div", { class: "note", text: (collectorTitle() ? `★ ${collectorTitle()} · ` : "") + (next ? `NEXT: ${next.pct}% → ${money(next.cash)} + "${next.title}"` : "EVERY CAR COLLECTED. LEGEND.") }));
  meter.querySelector(".collect-fill").style.width = pct + "%";
  root.append(meter);
  // CAR DROPS: the cards won from right answers
  const drops = Object.keys(save.cards || {}).length;
  root.append(h("button", { class: "btn cd-open", type: "button", text: `★ CAR COLLECTION · ${drops} FOUND`, onclick: (e) => { audio.sfx.click(); openCarCollection(e.currentTarget); } }));

  // today's deals: the premium car of the day, then three cash deals
  const deals = todaysDeals();
  const prem = premiumFor(dday());
  const dealCard = (car, tag, priceEl, action) => h("div", { class: "deal" + (car.premium ? " premium" : "") },
    h("div", { class: "deal-tag", text: tag }), spriteCanvas(car, 3), h("div", { class: "car-name", text: car.name }),
    h("div", { class: "deal-meta" }, rarityBadge(car), h("span", { class: "cls", text: "CLASS " + car.cls })), priceEl, action);
  const premOwned = save.owned.includes(prem.id);
  const premAction = premOwned ? h("div", { class: "tag equipped", text: "OWNED" }) : h("div", { class: "deal-buy" },
    h("button", { class: "btn small buy", type: "button", text: "BUY · " + dollars(prem.premium), onclick: () => buyPremium(prem) }));
  root.append(h("h3", { class: "class-title deals-title", text: `TODAY'S DEALS · NEW IN ${timeLeft()}` }),
    h("div", { class: "deal-grid" },
      dealCard(prem, "★ PREMIUM · TODAY ONLY", h("div", { class: "deal-price", text: dollars(prem.premium) }), premAction),
      ...deals.list.map((d) => {
        const car = carById(d.id);
        const owned = save.owned.includes(car.id);
        const price = dealPrice(car);
        return dealCard(car, `${d.off}% OFF`, h("div", { class: "deal-price" }, h("s", { text: money(car.price) }), " " + money(price)),
          owned ? h("div", { class: "tag equipped", text: "SOLD · YOURS" })
            : h("button", { class: "btn small buy" + (save.cash >= price ? "" : " poor"), type: "button", text: money(price), "aria-label": `Buy ${car.name} for ${money(price)}`, onclick: () => buy(car, price) }));
      })),
    h("p", { class: "note", text: "Premium cars look and sound unique but are no faster than other cars in their class, and they don't count towards GARAGE %." }));

  for (const [cls, title] of Object.entries(CLASSES)) {
    root.append(h("h3", { class: "class-title cls-" + cls, text: title }));
    const grid = h("div", { class: "car-grid" });
    for (const car of CARS.filter((c) => c.cls === cls).sort((a, b) => (a.premium ? 1 : 0) - (b.premium ? 1 : 0) || (a.price || 9e9) - (b.price || 9e9))) {
      const owned = save.owned.includes(car.id);
      if (car.giftOnly && !owned) continue; // only shows once an admin has gifted it
      if (car.event && !owned && !modeOpen(car.event)) continue; // an event's car: gone once the event ends
      const equipped = save.car === car.id;
      const price = dealPrice(car);
      const afford = save.cash >= price;
      const action = equipped
        ? h("div", { class: "tag equipped", text: "EQUIPPED" })
        : owned
          ? h("button", { class: "btn small", type: "button", text: "DRIVE", onclick: () => { save.car = car.id; persist(); audio.sfx.lock(); renderGarage(); } })
          : car.premium
            ? h("div", { class: "tag locked", text: "PREMIUM · SOMETIMES IN TODAY'S DEALS" })
            : car.event
              ? h("button", { class: "tag locked", type: "button", text: car.drop ? "LIMITED · ONLY IN SANTA'S PRESENTS" : `LIMITED · FINISH ${SLEIGH_RACES} CHRISTMAS RACES`, onclick: () => { audio.sfx.click(); show(THEMED[car.event].screen); } })
            : car.exclusive
              ? h("div", { class: "tag locked", text: "LOCKED · REACH VROOMILLION CITY" })
              : h("button", {
                class: "btn small buy" + (afford ? "" : " poor"), type: "button", text: money(price) + (price < car.price ? " DEAL" : ""),
                "aria-label": `Buy ${car.name} for ${money(price)}`,
                onclick: () => buy(car, price),
              });
      grid.append(h("div", { class: "car-card" + (owned ? " owned" : "") + (equipped ? " is-equipped" : "") + (car.giftOnly ? " gift" : "") + (car.premium ? " premium" : "") + (car.event ? " event" : "") + " rar-" + rarityClass(car) },
        car.giftOnly ? h("div", { class: "tag gift-tag", text: "★ ADMIN GIFT · ONE OF A KIND" }) : rarityBadge(car),
        spriteCanvas(car, 4), h("div", { class: "car-name", text: car.name }), statLine(car), action,
        owned ? levelRow(car) : null));
    }
    root.append(grid);
  }
}

// an owned car's level, XP bar and paint swatches
function levelRow(car) {
  const xp = save.carXp?.[car.id] || 0;
  const level = levelFor(xp);
  const lo = xpForLevel(level), hi = xpForLevel(level + 1);
  const bar = h("div", { class: "lv-bar" }, h("span", { class: "lv-fill" }));
  bar.firstChild.style.width = (level >= MAX_LEVEL ? 100 : Math.round(((xp - lo) / (hi - lo)) * 100)) + "%";
  const nextPerk = level >= MAX_LEVEL ? "MAX LEVEL" : `NEXT: +2.5% PWR${level + 1 === 5 ? " · EXHAUST TRAIL" : level + 1 === 10 ? " · GOLD TRIM" : ""}${PAINT_LEVELS.includes(level + 1) ? " · NEW PAINT" : ""}`;
  const paints = paintsFor(car);
  const sw = paints.map((col, i) => {
    const unlocked = level >= PAINT_LEVELS[i];
    const b = h("button", { class: "swatch" + ((save.paint?.[car.id] || 0) === i ? " on" : "") + (unlocked ? "" : " locked"), type: "button",
      "aria-label": unlocked ? `Paint ${i ? i + 1 : "factory"}` : `Paint unlocks at level ${PAINT_LEVELS[i]}`, title: unlocked ? "" : `LV ${PAINT_LEVELS[i]}`,
      onclick: () => {
        if (!unlocked) { audio.sfx.deny(); return; }
        save.paint = { ...(save.paint || {}), [car.id]: i };
        persist(); audio.sfx.lock();
        if (save.car === car.id) scene.setRacers([{ car: tuned(car), label: "P1", color: "#4fd1ff", lane: 1 }]);
        renderGarage();
      } }, unlocked ? null : h("span", { text: String(PAINT_LEVELS[i]) }));
    b.style.setProperty("--sw", col);
    return b;
  });
  return h("div", { class: "lv" },
    h("div", { class: "lv-top" }, h("span", { class: "lv-n", text: "LV " + level }), h("span", { class: "lv-xp", text: level >= MAX_LEVEL ? "MAX" : `${(xp - lo).toLocaleString("en-US")} / ${(hi - lo).toLocaleString("en-US")} XP` })),
    bar, h("div", { class: "lv-next", text: nextPerk }), h("div", { class: "swatches" }, ...sw));
}

// THE NEXT CAR: the cheapest car you don't own yet (at today's deal price), with how close you are.
// On the title screen and after every race, so there's always one to chase.
function nextCarCard() {
  const want = COLLECTION.filter((c) => c.price > 0 && !c.exclusive && !save.owned.includes(c.id)).sort((a, b) => dealPrice(a) - dealPrice(b))[0];
  if (!want) return null;
  const price = dealPrice(want);
  const ready = save.cash >= price;
  const first = save.owned.length <= 1;
  const bar = h("div", { class: "next-car-bar" }, h("span", { class: "next-car-fill" }));
  bar.firstChild.style.width = Math.min(100, Math.round((save.cash / price) * 100)) + "%";
  return h("button", { class: "next-car" + (ready ? " ready" : ""), type: "button", onclick: () => { audio.sfx.click(); show("garage"); } },
    spriteCanvas(want, 2),
    h("div", { class: "next-car-body" },
      h("div", { class: "next-car-k", text: ready ? "YOU CAN BUY IT NOW! TAP FOR THE GARAGE" : (first ? "YOUR FIRST REAL CAR" : "NEXT CAR") + ` · ${money(save.cash)} / ${money(price)}` + (price < want.price ? " DEAL" : "") }),
      h("div", { class: "next-car-n", text: want.name }),
      bar,
      h("div", { class: "next-car-k", text: `GARAGE ${collectPct()}%` + (collectorTitle() ? ` · ★ ${collectorTitle()}` : "") })));
}

// "LEVEL UP!" on the results screen
function levelUpCard({ id, to }) {
  const car = carById(id);
  const perks = ["+" + ((to - 1) * 2.5).toFixed(1) + "% PWR"];
  if (to >= 5) perks.push("EXHAUST TRAIL");
  if (to >= 10) perks.push("GOLD TRIM · MAXED");
  const paint = PAINT_LEVELS.filter((l) => l > 1 && l <= to).length;
  if (paint) perks.push(`${paint} NEW PAINT${paint > 1 ? "S" : ""}`);
  return h("div", { class: "levelup" }, spriteCanvas(car, 3),
    h("div", {}, h("div", { class: "levelup-t", text: `LEVEL UP! ${car.name} → LV ${to}` }), h("div", { class: "note", text: perks.join(" · ") })));
}

function buy(car, price = car.price) {
  if (save.cash < price) {
    audio.sfx.deny();
    overlay(`NEED ${money(price - save.cash)} MORE`, "small");
    setTimeout(() => current === "garage" && overlay(""), 1200);
    return;
  }
  save.cash -= price;
  save.owned.push(car.id);
  save.car = car.id;
  persist();
  renderCash(true);
  scene.setRacers([{ car: tuned(car), label: "P1", color: "#4fd1ff" }]);
  renderGarage();
  revealCar(car, checkCollection());
}

// CAR DROPS: the collection screen (owned cards, locked silhouettes, counts per rarity, progress)
function openCarCollection(opener) {
  openDialog({ label: "Car collection", className: "cars-pop", opener, content: [
    h("div", { class: "gift-kicker", text: "★ CAR COLLECTION ★" }),
    collectionView(save.cards),
    h("button", { class: "btn big", type: "button", text: "CLOSE", "data-first": "", onclick: () => { audio.sfx.click(); openDialogs.at(-1)?.close(); } })] });
}

// A NEW CAR: the garage door rolls up on it, a drumroll, then a sound by its rarity.
function revealCar(car, milestones = [], kicker = "NEW CAR!") {
  const rar = rarityOf(car);
  const tier = RARITIES[rar];
  const close = () => { pop.remove(); if (current === "garage") renderGarage(); };
  const pop = h("div", { class: `car-reveal r${rarityClass(car)}`, role: "dialog", "aria-modal": "true", "aria-label": `New car: ${car.name}` },
    h("div", { class: "cr-box" },
      h("div", { class: "cr-kicker", text: kicker }),
      h("div", { class: "cr-stage" }, h("div", { class: "cr-light" }), spriteCanvas(car, 7), h("div", { class: "cr-door" })),
      h("div", { class: "cr-name", text: car.name }),
      h("div", { class: "deal-meta" }, rarityBadge(car), h("span", { class: "cls", text: "CLASS " + car.cls })),
      statLine(car),
      ...milestones.map((m) => h("div", { class: "cr-milestone", text: `GARAGE ${m.pct}%! +${money(m.cash)} · YOU'RE NOW A "${m.title}"` })),
      h("button", { class: "btn big", type: "button", text: "LET'S DRIVE", onclick: () => { audio.sfx.click(); close(); } })));
  document.body.append(pop);
  audio.sfx.drumroll(0.9, Math.max(3, tier));
  setTimeout(() => {
    audio.sfx.tier(tier);
    pop.classList.add("open");
    if (tier >= 4 || milestones.length) scene.confetti();
  }, 950);
}

// ---------- the GAME MODES screen: the themed modes, and the ones on the way ----------
const COMING = [
  { id: "film", name: "BOX OFFICE", line: "Movies & TV · your answer plays at the drive-in", view: "v-film" },
  { id: "music", name: "ON TOUR", line: "Music · a tour bus from gig to gig", view: "v-music" },
  { id: "sport", name: "STADIUM RUN", line: "Sports · laps of the big stadium", view: "v-sport" },
];
// QUESTION MODES: GEARHEAD and HARD MODE are Unlimited-only prompt sets with no free race at all (LOCKED_DECKS, logic.js);
// WORD PLAY gives a free player one race. They sit together, ahead of the themed worlds. A free player sees GEARHEAD and
// HARD MODE locked (dimmed, a lock, an unlock button); an Unlimited player starts one with a single tap.
const DECK_CARDS = [
  { id: "car", name: "GEARHEAD", line: "All cars: models, engines, brands and how they work.", view: "v-car" },
  { id: "hard", name: "HARD MODE", line: "Niche and expert prompts that only real fans know.", view: "v-hard" },
];
function startDeckRace(id) {
  if (deckLocked(me(), id)) { openPaywall("deck"); return; } // (startRace checks it again: this only skips a step)
  save.deck = id; persist();
  startRace({ mode: "solo", deck: id, crazy: !!save.crazy });
}
function deckCard(d) {
  const open = !deckLocked(me(), d.id);
  return h("button", { class: "mode-card mc-" + d.id + (open ? "" : " locked"), type: "button",
    "aria-label": open ? `${d.name}. ${d.line} Tap to race.` : `${d.name}, locked. ${d.line} Needs Unlimited: there is no free race. Tap to unlock.`,
    onclick: () => { audio.sfx.click(); startDeckRace(d.id); } },
    h("div", { class: "mc-view " + d.view, "aria-hidden": "true" }, open ? null : h("span", { class: "mc-lock", text: "🔒" })),
    h("div", { class: "mc-body" },
      h("span", { class: "mc-name", text: d.name }),
      h("span", { class: "mc-line", text: d.line }),
      h("span", { class: "mc-tag", text: open ? "PLAY ▶" : "🔒 UNLOCK · $5" })));
}
function wordPlayCard() {
  const free = unlimitedNow() || FREE_PLAY, trial = !free && modeTrialLeft("words");
  return h("button", { class: "mode-card mc-words" + (free || trial ? "" : " locked"), type: "button", onclick: () => { audio.sfx.click(); startRace({ mode: "solo", deck: "words" }); } },
    h("div", { class: "mc-view v-words", "aria-hidden": "true" }, ...["R", "H", "Y", "M", "E"].map((c) => h("span", { text: c }))),
    h("div", { class: "mc-body" },
      h("span", { class: "mc-name", text: "WORD PLAY" }),
      h("span", { class: "mc-line", text: free ? "Rhymes, letters & words · \"a word that starts with sun\"" : trial ? "Rhymes, letters & words · 1 FREE race, then Unlimited" : "Your free race is used · Unlimited unlocks WORD PLAY" }),
      h("span", { class: "mc-tag", text: free ? "PLAY ▶" : trial ? "1 FREE RACE ▶" : "🔒 UNLOCK · $5" })));
}
function themedCard(id) {
  const m = THEMED[id];
  return h("button", { class: "mode-card mc-" + id, type: "button", onclick: () => { audio.sfx.click(); show(m.screen); } },
    h("div", { class: "mc-view", "aria-hidden": "true" }),
    h("div", { class: "mc-body" },
      h("span", { class: "mc-name", text: m.name }),
      h("span", { class: "mc-line", text: m.card }),
      h("span", { class: "mc-tag", text: m.event ? (ownsMode(id) ? "LIMITED TIME ▶" : eventFreeLeft(id) ? "FREE TODAY ▶" : "UNLIMITED ▶") : ownsMode(id) ? "YOURS ▶" : modeTrialLeft(id) ? "1 FREE RACE ▶" : "$5 ▶" })));
}
function renderModes() {
  const box = $("mode-cards");
  box.textContent = "";
  const shown = shownModes();
  // the question modes come first, so GEARHEAD and HARD MODE (and their lock or PLAY button) are on screen without scrolling
  $("btn-compare").classList.toggle("hidden", unlimitedNow() || FREE_PLAY); // Unlimited players have it all
  $("btn-archive-modes").textContent = archiveOpen() ? "🏁 RACE ARCHIVE" : "🔒 RACE ARCHIVE";
  box.append(h("h3", { class: "sub-title mc-heading", text: "QUESTION MODES" }),
    h("div", { class: "mc-pair" }, ...DECK_CARDS.map(deckCard)),
    wordPlayCard());
  box.append(h("h3", { class: "sub-title mc-heading", text: "THEMED WORLDS" }), ...shown.filter((id) => THEMED[id].event).map(themedCard), // (a limited-time event leads the worlds)
    ...shown.filter((id) => !THEMED[id].event).map(themedCard));
  for (const c of COMING.filter((c) => !THEMED[c.id])) {
    box.append(h("div", { class: "mode-card soon", "aria-label": c.name + ", coming soon" },
      h("div", { class: "mc-view " + c.view, "aria-hidden": "true" }),
      h("div", { class: "mc-body" },
        h("span", { class: "mc-name", text: c.name }),
        h("span", { class: "mc-line", text: c.line }),
        h("span", { class: "mc-tag", text: "COMING SOON" }))));
  }
}
$("btn-compare").addEventListener("click", (e) => { audio.sfx.click(); openCompare(e.currentTarget, "mode"); });
// ME: your account, plus how to play, updates, sound and (admins) the admin panel
function renderMe() {
  $("me-sound").textContent = save.muted ? "SOUND: OFF" : "SOUND: ON";
  $("me-xmas").textContent = xmasLookLabel();
  $("me-xmas").classList.toggle("hidden", !xmasSeason()); // only while it's Christmas
  $("me-admin").classList.toggle("hidden", !account?.admin);
}

// ---------- themed game modes ($5 each, one-time, on the account; admins get them all) ----------
const ownsMode = (id) => !!account && (THEMED[id]?.event ? modeOpen(id) && (!!account.admin || unlimitedNow()) : !!account.admin || (account.modes || []).includes(id));
// the free trial race: used if this save says so, or the server does (the account, or this browser's cookie),
// so clearing the browser's storage doesn't hand out another one
let serverTrials = new Set();
const modeTrialLeft = (id) => !THEMED[id]?.event ? !save.trials?.[id] && !serverTrials.has(id) && !(account?.trials || []).includes(id) : eventFreeLeft(id);
// an event mode (CHRISTMAS) for everyone else: one free race a day while it's on, and it counts toward its car
const eventFreeLeft = (id) => !!THEMED[id]?.event && modeOpen(id) && !ownsMode(id) && save.eventFree?.[id] !== dday();
// WORD PLAY: free players get exactly ONE race. It's remembered on the server (the account's trials list, plus a cookie),
// so refreshing, reopening the app, clearing the browser's storage or switching devices can't bring it back; the
// race itself is claimed from the server right before it starts (claimWordsRace, src/trial.js).
const wordsDeck = (setup) => !setup.online && !setup.daily && (setup.deck || save.deck) === "words";
// the steps before a free WORD PLAY race: a free account (the free race belongs to it) and a free race not used yet
function wordsGate() {
  if (!account || !modeTrialLeft("words")) { openPaywall("words"); return false; }
  return true;
}
async function claimWordsRace() {
  overlay("CHECKING YOUR FREE RACE…", "small");
  const stop = (msg) => { overlay(msg, "small bad"); setTimeout(() => overlay(""), 2600); return false; };
  try {
    const { res, body } = await api("trial", { method: "POST", body: JSON.stringify({ mode: "words" }) });
    overlay("");
    if (Array.isArray(body.used)) { serverTrials = new Set(body.used); if (account) account.trials = body.used; }
    if (res.ok && body.granted) {
      if (body.unlimited) refreshAccount(); // the server says Unlimited: this device catches up
      else { save.trials = { ...(save.trials || {}), words: Date.now() }; persist(); }
      return true;
    }
    if (res.status === 401) { account = null; openPaywall("words"); return false; } // the login ran out
    openPaywall("words"); // used up (409)
    return false;
  } catch { return stop("COULDN'T CHECK YOUR FREE RACE. CHECK YOUR CONNECTION AND TRY AGAIN."); }
}
const loadTrials = () => api("trial").then(({ body }) => { if (Array.isArray(body.used)) serverTrials = new Set(body.used); }).catch(() => {});
loadTrials();
function renderModeLobby(id) {
  const m = THEMED[id], $m = (k) => $(m.ids + "-" + k);
  if (m.event) return renderEventLobby(id);
  const owned = ownsMode(id), trial = modeTrialLeft(id);
  const go = $m("go");
  $m("status").textContent = owned ? (account?.admin && !(account.modes || []).includes(id) ? "ADMIN · YOURS FREE" : "YOURS FOREVER · RACE AS MUCH AS YOU LIKE")
    : trial ? "1 FREE RACE · THEN $5 ONE-TIME, YOURS FOREVER" : "YOUR FREE RACE IS USED · $5 ONE-TIME UNLOCKS IT FOREVER";
  $m("info").textContent = m.info;
  $m("2p").classList.toggle("hidden", !owned);
  go.textContent = owned ? m.go : trial ? "▶ FREE TEST DRIVE" : `UNLOCK ${m.name} · $5`;
  go.classList.toggle("unlock-cta", !owned && !trial);
  go.disabled = false;
}
// an event mode's home: who it's for, when it ends, and how far you are to its car
function renderEventLobby(id) {
  const m = THEMED[id], $m = (k) => $(m.ids + "-" + k);
  const open = modeOpen(id), owned = ownsMode(id), go = $m("go");
  const done = Math.min(SLEIGH_RACES, save.xmasRaces || 0), have = save.owned.includes(SLEIGH.id);
  const ends = new Date(m.ends - 86400000).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
  $m("status").textContent = !open ? "CHRISTMAS IS OVER · SEE YOU NEXT YEAR"
    : owned ? (have ? "THE SLEIGH IS YOURS · RACE AS MUCH AS YOU LIKE" : `${done} OF ${SLEIGH_RACES} RACES FOR SANTA'S SLEIGH`) + ` · OPEN UNTIL ${ends}`
    : eventFreeLeft(id) ? `1 FREE RACE A DAY · ${done} OF ${SLEIGH_RACES} FOR THE SLEIGH · UNTIL ${ends}`
    : `TODAY'S FREE RACE IS DONE · BACK TOMORROW, OR RACE ALL YOU LIKE WITH UNLIMITED`;
  $m("info").textContent = m.info;
  $m("2p").classList.toggle("hidden", !owned);
  go.textContent = !open ? "CLOSED" : owned ? m.go : eventFreeLeft(id) ? "▶ TODAY'S FREE RACE" : "GET UNLIMITED";
  go.classList.toggle("unlock-cta", open && !owned && !eventFreeLeft(id));
  go.disabled = !open;
  const prize = $m("prize");
  if (prize) {
    prize.textContent = "";
    const cv = spriteCanvas(SLEIGH, 3);
    prize.append(cv, h("div", { class: "xm-prize-text" },
      h("div", { class: "xm-prize-name", text: SLEIGH.name }),
      h("div", { class: "xm-prize-line", text: have ? "IN YOUR GARAGE" : `FINISH ${SLEIGH_RACES} CHRISTMAS RACES · GONE AFTER ${ends}` }),
      h("div", { class: "xm-dots" }, ...Array.from({ length: SLEIGH_RACES }, (_, i) => h("span", { class: "xm-dot" + (have || i < done ? " on" : "") })))));
  }
}
for (const id of THEMED_IDS) {
  const m = THEMED[id], $m = (k) => $(m.ids + "-" + k);
  $m("go").addEventListener("click", () => {
    audio.sfx.click();
    if (m.event) { if (!modeOpen(id)) return; if (ownsMode(id) || eventFreeLeft(id)) startRace({ mode: "solo", deck: id }); else openPaywall("event"); return; }
    if (ownsMode(id) || modeTrialLeft(id)) { startRace({ mode: "solo", deck: id }); return; }
    openModeCheckout(id, $m("go")); // the lobby button is only an action: the price, the no-refunds box and the pay button are in the popup
  });
  $m("2p").addEventListener("click", () => { audio.sfx.click(); versusDeck = id; show("versus"); });
}
// A modal dialog (the premium car popup's look): focus moves in, Tab stays inside, Escape and a tap on the
// backdrop close it, the page behind is inert, and focus goes back to the button that opened it.
let openDialogs = [];
function openDialog({ label, className = "", content, opener = document.activeElement, onClose }) {
  openDialogs.slice().forEach((d) => d.close()); // one at a time
  const box = h("div", { class: "gift-box" }, ...content.filter(Boolean));
  const pop = h("div", { class: "gift-pop " + className, role: "dialog", "aria-modal": "true", "aria-label": label }, box);
  const focusable = () => [...pop.querySelectorAll("a[href], button:not([disabled]), input:not([disabled])")];
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); dlg.close(); return; }
    if (e.key !== "Tab") return;
    const f = focusable();
    if (!f.length) return;
    if (!pop.contains(document.activeElement) || (e.shiftKey && document.activeElement === f[0]) || (!e.shiftKey && document.activeElement === f.at(-1))) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus(); }
  };
  const dlg = {
    pop, box,
    close() {
      if (!pop.isConnected) return;
      document.removeEventListener("keydown", onKey, true);
      pop.remove();
      openDialogs = openDialogs.filter((d) => d !== dlg);
      if (!openDialogs.length) $("app").inert = false;
      onClose?.();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    },
  };
  pop.addEventListener("click", (e) => { if (e.target === pop) dlg.close(); });
  document.addEventListener("keydown", onKey, true);
  openDialogs.push(dlg);
  $("app").inert = true;
  document.body.append(pop);
  (pop.querySelector("[data-first]") || focusable()[0])?.focus({ preventScroll: true });
  return dlg;
}

// PREMIUM: today's car for real money (Stripe, like Unlimited). Needs an account so the car is kept.
// buying a premium car: a big popup where you agree to the no-refunds policy first
function buyPremium(car) {
  if (!account) { audio.sfx.deny(); overlay("LOG IN TO BUY", "small"); setTimeout(() => overlay(""), 1400); show("account"); return; }
  audio.sfx.click();
  const label = "I UNDERSTAND · BUY " + dollars(car.premium);
  const btn = h("button", { class: "btn big", type: "button", text: label, "data-first": "", onclick: () => checkoutPremium(car, btn, label) });
  const dlg = openDialog({ label: "No refunds: confirm your purchase", className: "refund-pop", content: [
    h("div", { class: "gift-kicker", text: "★ PREMIUM CAR ★" }),
    spriteCanvas(car, 5),
    h("div", { class: "gift-name", text: car.name + " · " + dollars(car.premium) }),
    h("div", { class: "refund-title", text: "NO REFUNDS" }),
    h("p", { class: "refund-text" }, "This car is yours the moment you pay, so the purchase is final and can't be refunded. See the ", h("a", { href: "terms.html", target: "_blank", rel: "noopener", text: "Terms" }), "."),
    btn,
    h("button", { class: "link", type: "button", text: "Cancel", onclick: () => { audio.sfx.click(); dlg.close(); } })] });
}

// Buying a themed mode ($5, once): the lobby button only opens this popup, in the premium car popup's look. It holds
// the price, what you get, the no-refunds box, a link to the Terms and the pay button. acceptNoRefunds goes to the
// server only from here, and only with the box ticked (the server refuses a purchase without it all the same).
function openModeCheckout(id, opener) {
  if (!account) { audio.sfx.deny(); overlay("LOG IN TO BUY", "small"); setTimeout(() => overlay(""), 1400); show("account"); return; }
  const m = THEMED[id];
  audio.sfx.click();
  const price = m.price % 100 ? dollars(m.price) : "$" + m.price / 100; // "$5"
  const label = `PAY ${price} · ${m.name}`;
  const msg = h("p", { class: "pay-msg", role: "status", "aria-live": "polite" });
  const agree = h("input", { type: "checkbox", id: "mode-agree", "data-first": "", onchange: () => { pay.disabled = !agree.checked; msg.textContent = ""; } });
  const pay = h("button", { class: "btn big", type: "button", disabled: true, text: label, onclick: () => checkoutMode(id, agree.checked, pay, label, msg) });
  const dlg = openDialog({ label: `Buy ${m.name}`, className: "refund-pop mode-pop", opener, content: [
    h("div", { class: "gift-kicker", text: "★ GAME MODE ★" }),
    h("div", { class: "gift-name", text: m.name }),
    h("div", { class: "mp-price" }, price, h("span", { text: " ONE-TIME" })),
    h("ul", { class: "mp-gets", "aria-label": "What you get" },
      h("li", { text: m.card }),
      h("li", { text: `Race ${m.name} as much as you like` }),
      h("li", { text: `2 PLAYERS in ${m.name} too` }),
      h("li", { text: "Yours forever, on every device you log in on" })),
    h("p", { class: "note mp-sep", text: `This is only for ${m.name}. Unlimited is a separate $5.` }),
    h("label", { class: "agree" }, agree,
      h("span", {}, "I understand this is non-refundable and starts right away. I agree to the ", h("a", { href: "terms.html", target: "_blank", rel: "noopener", text: "Terms" }), ".")),
    pay, msg,
    h("button", { class: "link", type: "button", text: "Cancel", onclick: () => { audio.sfx.click(); dlg.close(); } })] });
}
async function checkoutMode(id, agreed, btn, label, msg) {
  if (!agreed) { audio.sfx.deny(); msg.textContent = "Tick the box to confirm first."; msg.className = "pay-msg bad"; return; }
  btn.disabled = true;
  btn.textContent = "OPENING CHECKOUT…";
  msg.className = "pay-msg"; msg.textContent = "";
  try {
    const { res, body } = await api("mode-checkout", { method: "POST", body: JSON.stringify({ mode: id, acceptNoRefunds: true }) });
    if (res.ok && typeof body.url === "string" && body.url.startsWith("https://checkout.stripe.com/")) { location.href = body.url; return; }
    msg.className = "pay-msg bad"; msg.textContent = body.error || "Couldn't open checkout.";
  } catch (e) { msg.className = "pay-msg bad"; msg.textContent = e.message; }
  btn.disabled = false;
  btn.textContent = label;
}

async function checkoutPremium(car, btn, label) {
  btn.disabled = true;
  btn.textContent = "OPENING CHECKOUT…";
  try {
    const { res, body } = await api("car-checkout", { method: "POST", body: JSON.stringify({ car: car.id, acceptNoRefunds: true }) });
    if (res.ok && typeof body.url === "string" && body.url.startsWith("https://checkout.stripe.com/")) { location.href = body.url; return; }
    overlay((body.error || "Couldn't open checkout.").toUpperCase(), "small");
  } catch (e) { overlay(e.message.toUpperCase(), "small"); }
  setTimeout(() => overlay(""), 2400);
  btn.disabled = false;
  btn.textContent = label;
}

// ---------- the teaser: the hook in about 15 seconds, with the game's own tiers, badges and cars ----------
// Beat 1: a rarer answer goes further. Beat 2: one 3:00 clock for the whole race. Beat 3: your car multiplies it.
// No network, no new art: it plays on tierBadge() and spriteCanvas(). Skippable at any time. With reduced motion it
// doesn't play by itself: the same three beats, one tap each.
const TEASER_MS = [0, 5000, 10000, 14800]; // when each beat starts, and the end
function openTeaser(opener) {
  const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const beater = carById("rustbucket");
  const best = COLLECTION.filter((c) => !c.exclusive).reduce((a, c) => (c.power > a.power ? c : a), beater); // the best car you can buy
  const LINE = DAILY_LENGTH;
  const fmt = (n) => n.toLocaleString("en-US");
  const x = (m) => Math.min(100, (m / LINE) * 100).toFixed(1) + "%";
  const mkCar = (car, cls = "") => h("div", { class: "tz-car " + cls }, spriteCanvas(car, 2));
  const carA = mkCar(beater);
  const typed = h("span", { class: "tz-typed" });
  const gain = h("span", { class: "tz-gain" });
  const clock = h("span", { class: "tz-clock-n", text: clockText(RACE_SECONDS * 1000) });
  const caption = h("p", { class: "tz-caption", role: "status", "aria-live": "polite" });
  const bar = h("div", { class: "tz-bar", "aria-hidden": "true" }, h("span"));
  const stage = h("div", { class: "tz-stage", "data-beat": "0", "aria-hidden": "true" },
    h("div", { class: "tz-beat b1" },
      h("div", { class: "tz-q", text: "NAME A DOG BREED" }),
      h("div", { class: "tz-ans" }, typed, " ", gain),
      h("div", { class: "tz-road" }, h("div", { class: "tz-lane" }, carA), h("div", { class: "tz-line", text: `${(LINE / 1000).toFixed(1)} KM` }))),
    h("div", { class: "tz-beat b2" }, h("div", { class: "tz-clock" }, clock), h("div", { class: "tz-sub", text: "ONE CLOCK FOR THE WHOLE RACE" }), h("div", { class: "tz-sub dim", text: "STUCK? SKIP TO THE NEXT PROMPT" })),
    h("div", { class: "tz-beat b3" },
      h("div", { class: "tz-q", text: "SAME ANSWER, BIGGER CAR" }),
      h("div", { class: "tz-duel" },
        h("div", { class: "tz-lane" }, mkCar(beater, "still"), h("span", { class: "tz-x", text: "×1 · +" + fmt(TIERS[5].metres) + " M" })),
        h("div", { class: "tz-lane hot" }, mkCar(best, "still"), h("span", { class: "tz-x", text: `×${best.power.toFixed(1)} · +${fmt(Math.round(TIERS[5].metres * best.power))} M` }))),
      h("div", { class: "tz-sub dim", text: "THE DAILY RACE KEEPS IT FAIR: EVERY CAR ×1" })));
  const timers = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const move = (m) => { carA.style.left = x(m); };
  const words = {
    1: "1. The rarer your answer, the further your car goes.",
    2: "2. One 3:00 race clock for the whole race.",
    3: `3. Your car multiplies the distance: ×1 for a beater, up to ×${best.power.toFixed(0)} for the best.`,
    4: `Reach the ${(LINE / 1000).toFixed(1)} km line in as few prompts as you can.`,
  };
  const beat = (n) => { stage.dataset.beat = String(Math.min(n, 3)); caption.textContent = words[n]; };
  const type = (text, then) => { typed.textContent = ""; gain.textContent = ""; gain.className = "tz-gain"; let i = 0; const t = setInterval(() => { typed.textContent = text.slice(0, ++i); if (i >= text.length) { clearInterval(t); then?.(); } }, 55); timers.push(t); };
  const answer = (text, tier, m) => type(text, () => { gain.textContent = `+${fmt(TIERS[tier].metres)} M · ${TIERS[tier].name}`; gain.className = "tz-gain t" + tier; move(m); audio.sfx[tier >= 4 ? "win" : "click"]?.(); });
  let dlg, playing = false;
  const clearTimers = () => { for (const t of timers.splice(0)) { clearTimeout(t); clearInterval(t); } };
  const finish = () => { playing = false; stage.dataset.beat = "3"; caption.textContent = words[4]; bar.classList.remove("run"); actions.classList.add("done"); replay.disabled = false; gotIt.focus({ preventScroll: true }); };
  const play = () => {
    clearTimers(); playing = true; move(0); actions.classList.remove("done");
    bar.classList.remove("run"); void bar.offsetWidth; bar.classList.add("run");
    beat(1); at(500, () => answer("LABRADOR", 1, TIERS[1].metres)); at(2400, () => answer("LAGOTTO ROMAGNOLO", 5, TIERS[1].metres + TIERS[5].metres));
    at(TEASER_MS[1], () => { beat(2); clock.textContent = "3:00"; const t0 = Date.now(); const t = setInterval(() => { const left = Math.max(0, RACE_SECONDS * 1000 - ((Date.now() - t0) / 4600) * RACE_SECONDS * 1000); clock.textContent = clockText(left); if (!left) clearInterval(t); }, 100); timers.push(t); });
    at(TEASER_MS[2], () => beat(3));
    at(TEASER_MS[3], finish);
  };
  // reduced motion: no timers, no moving parts; NEXT steps through the three beats
  let step = 0;
  const next = () => { step++; if (step > 3) { dlg.close(); return; } beat(step); if (step === 1) { typed.textContent = "LAGOTTO ROMAGNOLO"; gain.textContent = `+${fmt(TIERS[5].metres)} M · ${TIERS[5].name}`; gain.className = "tz-gain t5"; move(TIERS[1].metres + TIERS[5].metres); } nextBtn.textContent = step === 3 ? "GOT IT" : "NEXT ▶"; };
  const skip = h("button", { class: "btn small tz-skip", type: "button", text: "SKIP ✕", "data-first": "", onclick: () => { audio.sfx.click(); dlg.close(); } });
  const replay = h("button", { class: "btn small", type: "button", text: "↻ REPLAY", onclick: () => { audio.sfx.click(); play(); } });
  const gotIt = h("button", { class: "btn big", type: "button", text: "▶ GOT IT", onclick: () => { audio.sfx.click(); dlg.close(); } });
  const nextBtn = h("button", { class: "btn big", type: "button", text: "NEXT ▶", onclick: () => { audio.sfx.click(); next(); } });
  const actions = h("div", { class: "tz-actions" + (reduce ? " manual" : "") }, reduce ? nextBtn : [replay, gotIt]);
  dlg = openDialog({ label: "How VROOMILLION works", className: "teaser", opener, onClose: () => { clearTimers(); playing = false; }, content: [
    h("div", { class: "gift-kicker", text: "★ HOW IT WORKS · AN EXAMPLE RACE ★" }),
    stage, caption, reduce ? null : bar, actions, skip] });
  if (reduce) next(); else play();
}
for (const b of document.querySelectorAll(".js-teaser")) b.addEventListener("click", (e) => { audio.sfx.click(); openTeaser(e.currentTarget); });

function renderLegend() {
  const root = $("tier-legend");
  for (const t of [...TIERS].reverse()) {
    root.append(h("div", { class: "tier-row" },
      tierBadge(t.id, "span"),
      h("span", { class: "tier-m", text: t.metres + " M" }),
      h("span", { class: "tier-blurb", text: t.blurb })));
  }
}

// ---------- the race ----------
let raceToken = 0;
let race = null;
let lastSetup = null;

// how far to the finish line: "2,800 M TO GO", then "FINISHED IN 6 · 1:42" or "DNF · ..."
const toGo = (r) => (r.result ? resultText(r.result) : `${Math.max(0, Math.round(race.track.length - r.dist)).toLocaleString("en-US")} M TO GO`);
function hudCard(r, i) {
  r.elDist = h("span", { class: "dist", text: "0 M" });
  r.elTier = h("span", { class: "badge t0 ghost", text: "READY" });
  r.elSpeed = h("span", { class: "speedo", text: "READY" });
  return h("div", { class: "hud-card p" + (i + 1) },
    h("div", { class: "hud-name", text: r.name }),
    h("div", { class: "hud-car", text: r.car.name }),
    h("div", { class: "dist-row" }, r.elDist, r.elSpeed),
    h("div", { class: "hud-line" }, r.elBar = h("span", { class: "hud-line-fill" })),
    r.elLeft = h("div", { class: "hud-best", text: toGo(r) }),
    h("div", { class: "hud-foot" }, r.elTier, r.elMini = race && !race.solo ? h("span", { class: "mini-tach", "aria-hidden": "true" }) : null));
}

// A gear shift on a launch: the shift sound, and a backfire on Fast Lane and up (some cars on every shift)
function shiftFx(i, tier) {
  const r = race.racers[i];
  (r.car.reggae ? audio.reggae : audio.sfx).shift();
  if (r.car.v12) { scene.backfire(i); audio.v12.pop(tier); } // NICO'S CRAZY CAR crackles on every shift
  else if (r.car.reggae) { scene.backfire(i); audio.reggae.pop(tier); } // ZIG'S WHIP: an echoing rimshot on every shift
  else if (r.car.megaFire) { scene.backfire(i); audio.audi.pop(tier); } // AUDI 5000: a fireball on every shift
  else if (tier >= 3) { scene.backfire(i); (r.car.electric ? audio.ev : audio.sfx).backfire(); }
}
// "+720 M" bursting up from a car, sized by how rare the answer was.
function popGain(i, metres, tier, crazy = false) {
  const at = scene.anchor(i);
  const el = h("div", { class: `gain-pop gp${tier}` },
    h("span", { class: "gain-m", text: tier ? `+${metres.toLocaleString("en-US")} M` : "STALLED" }),
    tier >= 3 ? h("span", { class: "gain-tag", text: crazy ? (tier === 5 ? "JACKPOT!" : tier === 4 ? "NICE!" : "OK!") : tier === 5 ? "VROOMILLION!" : tier === 4 ? "TURBO! ULTRA RARE" : "RARE!" }) : null);
  el.style.left = (at.x * 100).toFixed(1) + "%";
  el.style.top = (at.y * 100).toFixed(1) + "%";
  $("pops").append(el);
  setTimeout(() => el.remove(), 1800);
}


// setup.redo replays setup.questions exactly; otherwise the race gets prompts never seen before.
function startRace(setup) {
  // WORD PLAY: a free player gets one race, and only through the server's claim (startRaceV2 makes it and marks the setup)
  if (wordsDeck(setup) && deckNeedsClaim(me(), "words") && !setup.wordsClaimed) {
    if (setup.mode !== "solo") openPaywall("mode"); // 2 players is Unlimited, even in WORD PLAY
    else if (wordsGate()) startRaceV2(setup);
    return;
  }
  // WORLD TOUR: yours (bought, or an admin), or its one free race; otherwise its home screen sells it
  if (THEMED[setup.deck] && !setup.online) {
    if ((!setup.redo || THEMED[setup.deck].event) && !ownsMode(setup.deck) && !modeTrialLeft(setup.deck)) { show(THEMED[setup.deck].screen); return; }
    if (!setup.v2questions && !(setup.redo && setup.questions?.length)) return startRaceV2(setup);
  }
  if (!setup.online && !setup.v2questions && !(setup.redo && setup.questions?.length)) {
    const today = dday();
    const daily = setup.daily && !setup.redo ? setup.daily : 0;
    if (canRace(me(), today, daily ? { daily } : { mode: setup.mode === "solo" ? "solo" : "versus", deck: setup.deck || save.deck })) return startRaceV2(setup);
  }
  if (!questionsReady) { questionsLoaded.then(() => startRace(setup)); return; }
  const today = dday();
  const daily = setup.daily && !setup.redo ? setup.daily : 0;
  const kind = daily ? { daily } : { mode: setup.mode === "solo" ? "solo" : "versus", deck: save.deck };
  // (GEARHEAD and HARD MODE: the deck that's really being raced is checked, whatever the saved setting says)
  kind.deck = daily ? undefined : setup.deck || save.deck;
  if (!setup.online && !THEMED[setup.deck] && !setup.wordsClaimed && !canRace(me(), today, kind)) {
    if (daily) { show("leagues"); return; } // already played today: the screen says so
    openPaywall(setup.mode === "solo" && kind.deck === "classic" ? "used" : LOCKED_DECKS.includes(kind.deck) ? "deck" : kind.deck === "words" ? "words" : "mode");
    return;
  }
  const questions = setup.online
    ? setup.questions
    : setup.redo && setup.questions?.length && !daily
      ? setup.questions
      : setup.v2questions || [];
  if (!questions.length) {
    // nothing new left in this mode: back to the setup screen, which explains
    show(setup.mode === "solo" ? "leagues" : "versus");
    return;
  }
  prefetchDeep(questions.map((q) => q.base || q.q)); // the long-tail answer lists, in the background
  lastSetup = { ...setup, redo: false, questions };
  delete lastSetup.wordsClaimed; // the claim was for this race only: PLAY AGAIN and REDO go through the gate again
  // a daily race counts as played once it starts; an Unlimited race gets the next number
  let label, unlNo = 0;
  if (setup.online) {
    label = "ONLINE 1V1";
  } else if (daily) {
    save.daily = markDaily(save, today, daily);
    save.dailyRun = { day: today, n: daily }; // cleared on finish or quit; still set after a reload mid-race
    label = "DAILY RACE";
  } else if (setup.replay) {
    label = `RACE #${setup.replay} · REPLAY`; // from the RACE ARCHIVE: not a new race
  } else if (setup.mode === "versus") {
    label = "2 PLAYERS"; // a same-screen race isn't one of your numbered Unlimited races
  } else {
    const n = racesRun() + 1;
    save.unlRaces = Math.max(save.unlRaces || 0, n);
    if (account) { if (accountRaces != null) accountRaces = n; sendSeen({ race: true }); }
    label = setup.redo ? `RACE #${n} · REDO` : `RACE #${n}`;
    // the RACE ARCHIVE keeps every 1-player CLASSIC race's prompts, to race again later
    if (setup.mode === "solo" && (setup.deck || save.deck || "classic") === "classic" && !setup.redo) {
      save.raceLog = { ...(save.raceLog || {}), [n]: questions.map((q) => q.fam || famKeyOf(q.q)) };
      unlNo = n;
    }
  }
  persist();
  // count the race for the admin stats (no personal data); fails quietly without a server
  api("race-start", { method: "POST", body: JSON.stringify({ kind: daily ? "solo-classic" : kind.mode === "versus" ? "versus" : "solo-" + (kind.deck || "classic") }) }).catch(() => {});
  const token = ++raceToken;
  const solo = setup.mode === "solo";
  // an UNLIMITED car (AMELIA'S TESSY) counts at its fair power in the daily race and online races
  const mk = (name, car0) => { const car = daily || setup.online ? fairCar(car0) : car0; return { name, car, power: car.power, dist: 0, tiers: [], log: [] }; };
  const racers = solo
    ? [mk("YOU", tuned(carById(save.car)))]
    : [mk(setup.names[0], tuned(carById(setup.cars[0]))), mk(setup.names[1], tuned(carById(setup.cars[1])))];
  if (setup.online) racers.forEach((r, i) => {
    if (i === setup.online.seat) return;
    const p = setup.online.players[i];
    if (p.power) r.power = p.power;
  });
  const crazy = !!setup.crazy && !daily; // CRAZY MODE never applies to the daily race
  const deck = setup.online ? setup.online.deck : setup.deck || save.deck;
  const themed = !daily && THEMED[deck] ? deck : null; // a themed mode races in its own scene
  const geo = themed === "geo"; // WORLD TOUR: the world map, and places on it
  const words = !daily && !themed && !setup.online && deck === "words"; // WORD PLAY: its own scene, and no passport track (it isn't a road race)
  // Where the finish line is, and how much power each car races with there (logic.js raceTrackFor)
  let track = raceTrackFor({ daily: !!daily, themed: !!themed || words, equal: !solo && !!setup.equal, cars: racers.map((r) => r.car), chosen: solo ? save.track : null, day: dday(), cityOpen: cityOpen(save.tracks) });
  racers.forEach((r) => {
    r.power = track.equal ? EQUAL_CAR.power : themed || words ? r.power : racePower({ ...r.car, power: r.power }, track, { uncapped: !setup.online && !!account?.uncapped });
    Object.assign(r, { prompts: 0, ms: 0, done: false, result: null });
  });
  // The finish line stretches with the strongest car racing (logic.js scaleTrack), and one answer can carry a car
  // only part of the way (legCap), so a maxed car still needs a real race. Not in the daily race or EQUAL CARS
  // (everyone at x1), and not for an UNLIMITED car, whose whole point is that nothing stops it.
  const unlimitedCar = !daily && !setup.online && racers.some((r) => r.car.unlimited);
  if (!unlimitedCar) track = scaleTrack(track, racers.map((r) => r.power));
  const leg = unlimitedCar ? Infinity : legCap(track);
  // on one screen, players take turns (the first player alternates race to race); the second races the
  // first's ghost
  const turns = !solo && !setup.online ? (versusFirst = 1 - versusFirst, [versusFirst, 1 - versusFirst]) : null;
  race = { token, solo, setup, leg, racers, round: 0, questions, daily, label, online: setup.online || null, crazy, geo, themed, words, unlNo, replay: setup.replay || 0, track, turns };

  scene = themed ? THEMED[themed].scene() : words ? wordScene : chaseScene; // races use the behind-the-car view (themed modes and WORD PLAY: their own)
  if (THEMED[themed]?.track) { audio.music.play(THEMED[themed].track); audio.music.level(0); } else audio.music.stop();
  document.body.dataset.theme = themed || (words ? "words" : ""); // the race and its results dress up as the mode (style.css)
  if (geo) { loadMap(); loadGazetteer(); }
  const fromLine = (chaseScene.parked || lineLaunch) && solo && !themed && !words; // launched off the title screen's start line: same road, same sky
  lineLaunch = false;
  chaseScene.parked = false;
  if (!fromLine) chaseScene.todBase = clockPhase();
  // car level 5 and up trails flames, level 10 has gold trim
  const looks = (car) => { const l = levelLooks(car.level || 1); return { levelTrail: l.trail, goldTrim: l.gold }; };
  race.sceneCars = solo
    ? [{ car: racers[0].car, label: "P1", color: "#4fd1ff", lane: 1, ...looks(racers[0].car) }]
    : [{ car: racers[0].car, label: "P1", color: "#4fd1ff", ...looks(racers[0].car) }, { car: racers[1].car, label: "P2", color: "#ff4fd8", ...looks(racers[1].car) }];
  scene.setRacers(race.sceneCars, fromLine);
  // a track race drives through the track's own three sections (trackscape.js), to its finish gantry
  if (scene === chaseScene) chaseScene.setTrack(track.id, track.length);
  attractCar = null; // the title screen sets its car up again next time
  scene.speed = fromLine ? Math.max(scene.speed, 0.25) : 0.08;
  chaseScene.glideNext = fromLine; // the camera glides from the title view to the race view
  const hud = $("hud");
  hud.textContent = "";
  for (const id of ["hud", "reveal", "result-body"]) $(id).classList.toggle("solo", solo);
  racers.forEach((r, i) => hud.append(hudCard(r, i)));
  racers.forEach((r) => { r.mini = r.elMini ? miniTach(r.elMini, { skin: themed || (words ? "words" : "road") }) : null; }); // TACH DIVE: the other player's rarity
  $("pips").textContent = "";
  for (let i = 0; i < questions.length; i++) $("pips").append(h("i", { class: "pip" }));
  $("reveal").textContent = "";
  $("hint").textContent = "";
  $("question").textContent = "GET READY…";
  $("q-lead").textContent = "";
  $("q-twist").classList.add("hidden");
  $("round-label").textContent = `ROUND 1 OF ${questions.length}`;
  $("q-kicker").textContent = "GET READY";
  $("mode-label").textContent = daily ? label : `${label} · ${modeName(deck)}` + (crazy ? " · CRAZY" : "") + (!solo && setup.equal ? " · EQUAL CARS" : "");
  $("mode-label").className = "mode-tag mode-" + (daily ? "daily" : deck);
  // WORLD TOUR's one free race is used the moment it starts (CHRISTMAS: today's free race)
  if (themed && !ownsMode(themed) && THEMED[themed].event) { save.eventFree = { ...(save.eventFree || {}), [themed]: dday() }; persist(); }
  else if (themed && !ownsMode(themed)) {
    save.trials = { ...(save.trials || {}), [themed]: Date.now() }; persist();
    serverTrials.add(themed);
    api("trial", { method: "POST", body: JSON.stringify({ mode: themed }) }).catch(() => {}); // remembered on the server too
  }
  $("answer-zone").classList.add("hidden");
  $("btn-next").classList.add("hidden");
  $("q-card").classList.add("hidden"); // keep the 3-2-1 countdown visible
  show("race");
  // an electric car on this screen (yours, in 1P) whines instead of growling
  const myCar = racers[setup.online?.seat ?? 0]?.car;
  audio.engineStart(myCar?.electric ? "electric" : myCar?.v12 ? "v12" : myCar?.reggae ? "reggae" : false);
  audio.engineSet(0.1);
  if (racers.some((r) => r.car?.megaFire)) audio.loadAudiExhaust(); // AUDI 5000's recorded revs
  runRace(token);
}

let versusFirst = 1; // who went first in the last same-screen race (so the next starts with the other)
// On one screen: a player's turn starts. The first: the other player looks away. The second: the first
// player's result, then back to the start line with the first player's ghost beside them.
async function startTurn(t, a, token) {
  const alive = () => token === raceToken;
  const r = race.racers[a], other = race.racers[1 - a];
  $("q-card").classList.add("hidden");
  $("answer-zone").classList.add("hidden");
  if (t === 0) {
    overlay(`${r.name.toUpperCase()} GOES FIRST · ${other.name.toUpperCase()}, NO PEEKING!`, "small");
    await sleep(1800);
    if (alive()) overlay("");
    return;
  }
  const done = other.result ? (other.result.finished ? `FINISHED IN ${other.result.prompts} · ${clockText(other.result.ms)}` : resultText(other.result)) : "";
  await sleep(1300); // after the FINISH LINE! banner has gone
  if (!alive()) return;
  overlay(`${other.name.toUpperCase()} ${done} · PASS IT TO ${r.name.toUpperCase()}!`, "small");
  await waitNext(`${r.name.toUpperCase()}: GO ▶`, token, 0);
  if (!alive()) return;
  overlay("");
  // back to the start line: the same prompts, and the first player's ghost alongside
  scene.setRacers(race.sceneCars.map((c, i) => (i === 1 - a ? { ...c, ghost: true, label: "GHOST" } : c)), false);
  if (scene === chaseScene) chaseScene.setTrack(race.track.id, race.track.length);
  other.dist = 0;
  other.elDist.textContent = "0 M";
  other.elBar.style.width = "0%";
  other.elLeft.textContent = "GHOST · " + (other.result ? resultText(other.result) : "");
  [...$("pips").children].forEach((p) => p.classList.remove("on", "done"));
  scene.speed = 0.3;
}

async function runRace(token) {
  const alive = () => token === raceToken;
  if (race.online) {
    // online 1v1 keeps the 3-2-1, so both players start on the same beat
    for (const n of ["3", "2", "1"]) {
      overlay(n, "count");
      audio.sfx.beep();
      await sleep(700);
      if (!alive()) return;
    }
    overlay("GO!", "count go");
    $("q-card").classList.remove("hidden");
    audio.sfx.go();
    scene.speed = 0.3;
    audio.engineSet(0.3);
    await sleep(600);
    if (!alive()) return;
    overlay("");
  } else {
    // no countdown: the car is already rolling, it eases up to cruising speed and round 1 slides in
    const from = scene.speed, t0 = performance.now();
    await new Promise((done) => {
      const step = (now) => {
        if (!alive()) return done();
        const k = Math.min(1, (now - t0) / 900), e = 1 - (1 - k) ** 3;
        scene.speed = from + (0.3 - from) * e;
        audio.engineSet(0.1 + 0.2 * e);
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    if (!alive()) return;
    $("q-card").classList.remove("hidden");
  }

  const rounds = race.questions.length;
  // who answers: solo, you; online, you (your friend's car runs on the feed); on one screen, one player
  // at a time, the other's run alongside as a ghost
  const feed = race.online ? startOpponentFeed(token) : null;
  const order = race.turns || (race.online ? [race.online.seat] : [0]);
  for (let t = 0; t < order.length; t++) {
    const a = order[t]; // the player answering now
    const ghost = race.turns && t > 0 ? race.racers[order[0]] : null;
    const gi = ghost ? order[0] : -1;
    if (race.turns) { await startTurn(t, a, token); if (!alive()) return; }
  for (let round = 0; round < rounds; round++) {
    // this player's race is over once they've crossed the line or run out of clock or prompts
    if (race.racers[a].done) break;
    race.round = round;
    // answers that were still loading when the race started may be here by now
    if (race.questions[round].missing && getQ(race.questions[round].q)) {
      const was = race.questions[round];
      race.questions[round] = { ...getQ(was.q), fam: was.fam, ...(was.tricky ? { tricky: true } : {}) };
    }
    const q = race.questions[round];
    const index = buildIndex(q);
    index.prompt = q.base || q.q; // the live check knows prompts by their base wording
    if (q.variant === "start") index.letter = (q.q.match(/"([A-Z])"$/) || [])[1]?.toLowerCase();
    // the long tail, fetched when the race started; read on each guess, so it counts as soon as it arrives
    Object.defineProperty(index, "deep", { get: () => deepAnswers(index.prompt), configurable: true });
    $("round-label").textContent = `PROMPT ${round + 1} · UP TO ${rounds}`;
    // the new prompt system shows no topic label (it would give the answer space away)
    // BOX OFFICE: the prompt is a cinema marquee
    const film = race.themed === "film";
    $("q-card").classList.toggle("marquee", film);
    $("q-kicker").textContent = (film ? `NOW SHOWING · REEL ${round + 1}` : `PROMPT ${round + 1}`) + (q.tricky ? " · TRICKY ONE!" : "");
    $("q-hint").textContent = film ? "RARER = BIGGER PREMIERE" : "RARER = FURTHER";
    // a prompt counts as seen once it's shown, so quitting early doesn't use up the rest
    if (!race.replay) markSeen(q.fam || famKeyOf(q.q)); // the whole family, in every race type (a replay is a rerun)
    $("q-hint").classList.remove("hidden");
    $("q-card").classList.remove("revealing", "hidden");
    requestAnimationFrame(fitCard);
    [...$("pips").children].forEach((p, i) => p.classList.toggle("on", i === round));
    $("reveal").textContent = "";
    // its answer list didn't load (offline, or a slow connection): say so instead of stalling every answer quietly
    $("hint").textContent = q.missing ? "COULDN'T LOAD THIS PROMPT'S ANSWERS (CHECK YOUR CONNECTION)" : "";
    const qEl = $("question");
    showQuestion(q);
    qEl.classList.remove("slam");
    void qEl.offsetWidth;
    qEl.classList.add("slam");

    // collect the answer (a racer whose clock has run out just stalls: OUT OF TIME); on one screen, the
    // ghost's answer to this prompt comes from the first player's run
    const results = [];
    let res = await askAnswer(race.racers[a], a, token, index);
    if (!alive()) return;
    if (race.online) res = (await onlineSend(round, res, race.racers[a].ms)) && res.tier > 0 ? { ...res, bump: true, half: true } : res;
    if (!alive()) return;
    const g = ghost && ghost.log[round] ? { ...ghost.log[round], display: ghost.log[round].answer, key: ghost.log[round].key, ghost: true } : null;
    if (g) { res = firstSaid(res, g); results[gi] = g; }
    results[a] = res;
    const inRound = results.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
    const final = results;
    const bumped = !!res.bump;

    // TACH DIVE: every right answer dives into the tach, in every mode
    const show = !!(final[a] && final[a].tier > 0);
    // a stall (out of time, a skip): no card and no dive, the engine just coughs
    const stallOnly = !!(final[a] && !final[a].tier);
    // reveal: everything else fades, the answer slams into the middle and the car smashes through it
    if (!show) {
      $("answer-zone").classList.add("hidden");
      $("q-hint").classList.add("hidden");
      $("q-card").classList.add("hidden");
      document.body.classList.add("smashing");
    }
    const smashCards = [a].map((i) => {
      const res = final[i], r = race.racers[i];
      const m = roundMetres(res, r.power, race.crazy, race.leg);
      return {
        i, // the car that smashes through it
        who: race.solo ? "" : r.name.toUpperCase(),
        answer: (res.display || "NO ANSWER").toUpperCase(),
        tierName: (race.crazy && isJackpot(res) ? "JACKPOT! · TOP " + CRAZY_TOP + " ANSWER" : TIERS[res.tier].name + (res.tier ? " · " + TIERS[res.tier].rarity : "")) + (res.half ? " · SAID SECOND, HALF" : ""),
        gain: res.tier ? `+${m.toLocaleString("en-US")} M` : "0 M",
        tier: res.tier,
        fx: effectTier(res.tier, race.crazy, res.top), // how big the show is (the payout, in CRAZY MODE)
        color: i ? "#ff4fd8" : "#4fd1ff",
        // WORLD TOUR: where the place you named is (from its answer file, or the world gazetteer)
        at: race.geo && res.tier ? placeOf(race.questions[round], res) : null,
      };
    });
    // The boost starts the moment each car breaks through its card, from the speed it hit it at,
    // so the car never slows down between the crash and the run up the road.
    const from = race.racers.map((r) => r.dist);
    const gain = race.racers.map((r, i) => (final[i] ? (final[i].ghost ? final[i].gain : roundMetres(final[i], r.power, race.crazy, race.leg)) : 0));
    const topTier = Math.max(...inRound.map((i) => final[i].tier));
    {
      const r = race.racers[a];
      r.tiers.push(final[a].tier);
      r.log.push({ q: q.q, answer: final[a].display || "—", key: final[a].tier > 0 ? final[a].key || normalize(final[a].display || "") : "", tier: final[a].tier, top: !!final[a].top, gain: gain[a], bump: !!final[a].bump });
    }
    // the tier badge waits for the card's reveal (rare ones build up first)
    for (const i of inRound) { race.racers[i].elTier.className = "badge"; race.racers[i].elTier.textContent = "…"; }
    const showBadge = (i) => {
      if (!final[i]) return;
      const jackpot = race.crazy && isJackpot(final[i]);
      race.racers[i].elTier.className = "badge t" + (jackpot ? 5 : final[i].tier);
      race.racers[i].elTier.textContent = jackpot ? "JACKPOT" : TIERS[final[i].tier].short;
    };
    const stage = document.querySelector(".stage");
    const BOOST_MS = [2300, 2400, 2600, 2900, 3400, 4200]; // rarer answers get a longer run
    const runs = race.racers.map(() => null);
    let lastKmh = 0; // the HUD's speed, for the first-person views' readouts
    // the round's biggest moment (the rarest answer, or the biggest payout in CRAZY MODE) gets the show once
    const topFx = effectTier(final[a].tier, race.crazy, final[a].top);
    const startRun = (i) => {
      if (runs[i] || !alive() || !final[i]) return;
      const r = race.racers[i];
      const tier = effectTier(final[i].tier, race.crazy, final[i].top); // the size of the effects: the payout, not the rarity, in CRAZY MODE
      const dur = BOOST_MS[tier];
      runs[i] = { t0: performance.now(), dur, b0: scene.racers[i].boost || 0, peak: (gain[i] / 1500) * 3, gears: 2 + tier, gear: 0, tier, show: false, dived: show && i === a };
      const first = tier; // TACH DIVE has already shown the rarity: launch at full power
      scene.launch(i, first, dur / 1000);
      if (i !== a) { r.mini?.set(tier); return; } // the ghost just drives (its rarity on its card's mini tach)
      musicBuild(first);
      if (!show) popGain(i, gain[i], tier, race.crazy);
      const sfx = r.car.electric ? audio.ev : r.car.reggae ? audio.reggae : audio.sfx; // an electric car fires lasers and plasma instead; ZIG'S WHIP is all reggae
      sfx.launch(first);
      if (first >= 2) sfx.whoosh(first);
      if (tier === 0) sfx.sputter();
      if (r.car.rocket) audio.rocket.roar(tier); // the Hondeezy's booster
      if (r.car.v12) audio.v12.scream(tier); // NICO'S CRAZY CAR
      if (r.car.megaFire) audio.audi.launch(tier); // AUDI 5000's recorded revs
      if (!stage.classList.contains("launch")) stage.classList.add("launch", "launch-t" + topTier);
      // TACH DIVE: where the race header ends, so the in-car mirror sits under it
      if (runs[i].dived && "pov" in scene) {
        const hud = hudTop(stage), sbh = stage.getBoundingClientRect().height;
        scene.povTop = sbh ? (hud.top / sbh) * scene.H : 0;
        scene.povCard = hud.card;
      }
    };
    scene.onEvent = (type, card) => {
      // a rare one: drumroll while the card builds up, then its own sound on the reveal
      if (type === "slam") { if (card.build) audio.sfx.drumroll(card.build, card.fx); else { audio.sfx.tier(card.fx); showBadge(card.i); } }
      else if (type === "reveal") { audio.sfx.tier(card.fx); showBadge(card.i); }
      else if (type === "impact") {
        audio.sfx.smash(card.tier); if (card.tier === 5) scene.confetti(); startRun(card.i);
        if (ghost) startRun(gi); // the ghost goes when you do
        if (card.tier > 0 && race.racers[card.i]?.car?.reggae) audio.reggae.jingle(card.tier); // ZIG'S WHIP's own tune on every right answer
      }
      // STALLED: bounce off the card, then cough black smoke
      else if (type === "bonk") { audio.sfx.bonk(); setTimeout(() => startRun(card.i), 450); if (ghost) startRun(gi); }
    };
    let smashed = false;
    // a tap during the boost skips to its end (once: the distance always lands on the gain)
    let skippedRun = false;
    const skipRun = () => {
      if (skippedRun || !runs[a]) return;
      skippedRun = true;
      diveShow?.povSkip();
      const now = performance.now();
      // the distance jumps to its end, but the first-person view glides back out from where it is (no snap)
      if (runs[a] && "pov" in scene && scene.pov > 0.02) runs[a].povOut = { t0: now, from: scene.pov };
      for (const R of runs) if (R) R.t0 = Math.min(R.t0, now - R.dur);
    };
    const onRunTap = (e) => { if (runs[a] && !e.target.closest?.("button, a, input")) skipRun(); };
    addEventListener("pointerdown", onRunTap, true);
    const endPov = () => { if ("pov" in scene) scene.pov = 0; };
    const run = new Promise((done) => {
      let last = performance.now();
      const step = (now) => {
        if (!alive()) { endPov(); return done(); }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        let top = 0;
        let finished = smashed;
        for (const i of inRound) {
          const r = race.racers[i], R = runs[i];
          if (!R) { finished = false; continue; }
          const k = Math.min(1, (now - R.t0) / R.dur);
          if (k < 1) finished = false;
          const q1 = 1 - k;
          // speed rises to a peak just after the crash, then eases off; distance is its integral
          const v = q1 * q1 * (1 + 4 * k);
          const e = 1 - (2.5 * q1 ** 3 - 1.5 * q1 ** 4);
          const b = Math.max(R.peak * v, R.b0 * q1 ** 3);
          r.dist = from[i] + gain[i] * e;
          scene.racers[i].dist = r.dist;
          scene.racers[i].boost = b;
          top = Math.max(top, b);
          setText(r.elDist, Math.round(r.dist).toLocaleString("en-US") + " M");
          if (i === a) setText(r.elLeft, toGo(r));
          r.elBar.style.width = Math.min(100, (r.dist / race.track.length) * 100).toFixed(1) + "%";
          if (i !== a) continue;
          // TACH DIVE: the boost from the driver's seat, gliding back out at the end
          const kmh = r.car.unlimited && !race.daily && !race.online ? Infinity : Math.round(40 + Math.min(4.5, b) * 85 * Math.min(r.power, 12));
          if (i === a) lastKmh = kmh;
          if (R.dived && "pov" in scene) { scene.pov = scene.calm ? 0 : R.povOut ? R.povOut.from * (1 - smoothstep((now - R.povOut.t0) / POV_GLIDE_MS)) : povView(now - R.t0, R.dur); scene.povFx = R.tier; scene.povRacer = a; scene.povKmh = kmh; } // the same number the HUD card shows
          setText(r.elSpeed, (kmh === Infinity ? "∞" : kmh) + " KM/H");
          // climb through the gears; Fast Lane and up backfire on each shift (the full reveal shifts on its own beat)
          const gr = Math.min(R.gears - 1, Math.floor(e * R.gears));
          if (gr > R.gear && b > 0.3 && !R.show) {
            R.gear = gr;
            shiftFx(i, R.tier);
          }
          if (k < 1) audio.engineSet(Math.max(scene.speed * 0.6, (R.tier > 0 ? 0.35 + 0.65 * ((e * R.gears) % 1) : 0.2) * Math.min(1, b + 0.3)));
        }
        if (runs.some(Boolean)) {
          // ease the road speed towards the boost (never a jump), and pull the camera back with it
          const target = 0.25 + Math.min(0.75, top * 0.9);
          scene.speed += (target - scene.speed) * Math.min(1, dt * 5);
          scene.kick = Math.max(scene.kick, Math.min(1.3, top * 0.45));
          scene.stretch = Math.max(scene.stretch, Math.min(2, top * 0.7));
        }
        if (finished && runs[a]?.povOut && now - runs[a].povOut.t0 < POV_GLIDE_MS) finished = false; // let the view glide out
        if (finished) done();
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    if (show) {
      // TACH DIVE: into the tach, the needle climbs to the rarity, its name stamps, and off you go
      scene.prepare?.(smashCards); // where the run will take you (WORLD TOUR's place, ON TOUR's city...)
      diveShow ||= makeDive(stage, { scene: () => scene, lite: () => !!(chaseScene.lite || chaseScene.trim) });
      const res = final[a], fx = topFx;
      const tachEl = document.querySelector("#answer-zone .rs-tach");
      const from = tachEl?.getBoundingClientRect(), sb = stage.getBoundingClientRect();
      rigShow?.hide();
      $("answer-zone").classList.add("hidden");
      const stamp = () => { showBadge(a); audio.sfx.tier(fx); if (fx >= 3) scene.rare(fx); if (fx === 5) { scene.confetti(); audio.sfx.win(); } };
      const launch = () => {
        startRun(a); if (ghost) startRun(gi);
        // a themed mode with no camera of its own: its first-person view goes over the scene
        if (race.themed && !("pov" in scene) && !scene.calm) diveShow.pov(race.themed, BOOST_MS[fx], fx, alive, { kmh: () => lastKmh, car: race.racers[a].car });
      };
      if (CAR_REVEAL) {
        // CAR DROPS: the card's rarity is the answer's (cardRarity), its car comes from the prompt's topic and the
        // answer (cardrop/cards.js). It's saved before the show, so quitting mid-reveal still keeps it.
        const car = carForAnswer({ tier: res.tier, key: res.key || normalize(res.display || ""), topic: q.cat });
        const count = (save.cards?.[car.id] || 0) + 1;
        save.cards = addCard(save.cards, car.id);
        persist();
        const rank = ["COMMON", "RARE", "EPIC", "LEGENDARY"].indexOf(cardRarity(res.tier));
        if (rank >= 2) audio.sfx.drumroll(rank === 3 ? 1.6 : 1.1, fx); // the build-up before an EPIC or LEGENDARY
        await playCardReveal({
          car, count, isNew: count === 1, answer: res.display, metres: `+${gain[a].toLocaleString("en-US")} M`,
          calm: !!scene.calm, alive,
          onHint: () => shiftFx(a, Math.min(5, rank + 2)),
          onFull: stamp,
        });
        if (alive()) launch();
      } else await diveShow.play({
        fx, tier: res.tier, crazy: race.crazy, answer: res.display, half: !!res.half, skin: race.themed || (race.words ? "words" : "road"),
        title: race.crazy && isJackpot(res) ? "JACKPOT!" : TIERS[res.tier].name,
        rarity: race.crazy ? (isJackpot(res) ? "TOP " + CRAZY_TOP + " ANSWER" : "CRAZY MODE") : TIERS[res.tier].rarity,
        metres: `+${gain[a].toLocaleString("en-US")} M`,
        from: from?.width ? { x: from.left - sb.left, y: from.top - sb.top, width: from.width, height: from.height } : null,
        alive,
        onClick: (band) => { shiftFx(a, band); if (band >= 2) (race.racers[a].car.electric ? audio.ev : audio.sfx).whoosh?.(band); },
        onStamp: stamp,
        onLaunch: launch,
      });
      rigShow?.hide();
      $("answer-zone").classList.remove("rs-busy");
      $("answer-zone").classList.add("hidden");
      $("q-hint").classList.add("hidden");
    } else if (stallOnly) {
      scene.prepare?.(smashCards);
      rigShow?.hide();
      $("answer-zone").classList.add("hidden");
      showBadge(a);
      audio.sfx.bonk();
      await new Promise((r) => setTimeout(r, 450));
      startRun(a); if (ghost) startRun(gi);
    }
    inRound.forEach(showBadge);
    document.body.classList.remove("smashing");
    if (!alive()) return;
    smashed = true;
    // a car that never got its card hit still goes (a ghost that stalled sits still)
    for (const i of inRound) if (!runs[i]) startRun(i);
    if (bumped) {
      audio.sfx.bump();
      overlay("FENDER BENDER!", "small bad");
      scene.shake = scene.calm ? 0 : 0.4;
      setTimeout(() => { if (alive()) overlay(""); }, 900);
    }
    await run;
    removeEventListener("pointerdown", onRunTap, true);
    endPov();
    scene.onEvent = null;
    stage.classList.remove("launch", "launch-t" + topTier);
    if (!alive()) return;
    // a prompt used (a SKIP counts); over the line, or out of clock or prompts, and that racer is done
    {
      const r = race.racers[a];
      r.prompts++;
      if (r.dist >= race.track.length || r.ms >= RACE_SECONDS * 1000 || r.prompts >= rounds) {
        r.done = true;
        r.result = raceResult({ dist: r.dist, length: race.track.length, prompts: r.prompts, ms: Math.min(r.ms, RACE_SECONDS * 1000) });
        setText(r.elLeft, toGo(r));
        if (r.result.finished) { audio.sfx.win(); overlay("FINISH LINE!", "count go"); setTimeout(() => { if (alive()) overlay(""); }, 1200); }
      }
    }
    for (const i of inRound) { race.racers[i].elSpeed.textContent = "CRUISING"; scene.racers[i].boost = 0; }
    if (!race.solo) {
      const lead = race.racers[0].dist === race.racers[1].dist ? -1 : race.racers[0].dist > race.racers[1].dist ? 0 : 1;
      [...$("hud").children].forEach((c, i) => c.classList.toggle("leading", i === lead));
    }
    [...$("pips").children][round].classList.add("done");

    // the answers stay up, small, while you decide to go on
    $("q-card").classList.add("revealing");
    $("reveal").textContent = "";
    $("reveal").append(...inRound.map((i) => { const c = revealCard(race.racers[i], final[i], i); c.classList.add("shown"); return c; }));
    $("q-card").classList.remove("hidden");
    requestAnimationFrame(fitCard);

    const best = final[a].tier;
    const rival = race.racers[1 - a];
    $("hint").textContent = (bumped ? `FENDER BENDER — ${rival.name.toUpperCase()} SAID IT FIRST, SO IT'S HALF. ` : "") + (race.crazy && q.a?.[0]?.length >= CRAZY_TOP
      ? `JACKPOT ANSWERS: ${q.a[0].slice(0, CRAZY_TOP).map((x) => x.split("|")[0].toUpperCase()).join(" & ")}`
      : best >= 5
        ? "THAT'S AS NICHE AS IT GETS."
        : rareLine(q, index));

    // what the crowd said (once a prompt has been played enough), under the answers
    showCrowd(q.q, final[a]?.tier > 0 ? final[a].display : "", token);
    // on to the next prompt by itself after a few seconds (tap NEXT to go now, or the card to stay)
    await waitNext(race.racers[a].done ? "FINISH ▶" : "NEXT ▶", token, AUTO_NEXT_MS);
    if (!alive()) return;
  }
  }
  // online: wait for my friend to finish (their car keeps going on my road)
  if (feed && !feed.done()) {
    $("q-card").classList.add("hidden");
    const opp = race.racers[1 - race.online.seat];
    overlay(`WAITING FOR ${opp.name.toUpperCase()} TO FINISH…`, "small");
    while (!feed.done()) { await sleep(400); if (!alive()) return; }
    overlay("");
  }
  feed && (feed.stop = true);
  await arrive(token);
  await playFinale(token);
  finish(token);
}

// The finale: a few seconds of show at the end of every race, before the results. Each themed mode's
// scene plays its own (WORLD TOUR's globe, the drive-in's end credits, ON TOUR's encore, STADIUM RUN's
// victory lap); the road gets a finish line. A tap skips it.
const FINALE_MS = 5500;
async function playFinale(token) {
  if (token !== raceToken || !race) return;
  $("q-card").classList.add("hidden");
  const data = {
    racers: race.racers.map((r, i) => ({ name: r.name, dist: r.dist, log: r.log, color: scene.racers?.[i]?.color })),
    label: race.label,
  };
  const fx = $("finale");
  const road = !scene.finale;
  if (road) { // the road: a chequered banner, the flag, flashes and the distance
    const lead = race.racers.reduce((a, b) => (b.dist > a.dist ? b : a));
    $("finale-dist").textContent = Math.round(lead.dist).toLocaleString("en-US") + " M";
    $("finale-who").textContent = race.solo ? "" : `${lead.name} WINS`;
  } else scene.finale(data);
  fx.classList.toggle("road", road);
  fx.classList.remove("hidden");
  document.body.classList.add("finale-on"); // the race's scoreboard steps aside
  void fx.offsetWidth;
  fx.classList.add("on");
  audio.sfx.win?.();
  await new Promise((resolve) => {
    let done = false;
    const end = () => { if (done) return; done = true; removeEventListener("pointerdown", end, true); removeEventListener("keydown", end, true); clearTimeout(t); resolve(); };
    const t = setTimeout(end, FINALE_MS);
    setTimeout(() => { addEventListener("pointerdown", end, true); addEventListener("keydown", end, true); }, 300); // a tap still landing from NEXT doesn't skip it
  });
  fx.classList.remove("on");
  fx.classList.add("hidden");
  document.body.classList.remove("finale-on");
}

// After the last round the road turns into wherever this race's distance has taken you.
async function arrive(token) {
  const alive = () => token === raceToken;
  // everyone still on the road when the race ended (1v1: the other one crossed first) gets their result now
  for (const r of race.racers) if (!r.result) r.result = raceResult({ dist: r.dist, length: race.track.length, prompts: r.prompts, ms: r.ms });
  // online: your own result; same screen: the winner's
  const lead = race.online ? race.racers[race.online.seat] : [...race.racers].sort((a, b) => compareResults(a.result, b.result))[0];
  const t = race.track;
  race.arrival = { track: t, result: lead.result, car: lead.car };
  $("q-card").classList.add("hidden");
  document.body.classList.add("smashing");
  if (t.id) scene.arrive(t.id);
  scene.speed = lead.result.finished ? 0.55 : 0.2;
  audio.engineSet(lead.result.finished ? 0.5 : 0.2);
  await sleep(1900);
  if (!alive()) return;
  const card = h("div", { class: "arrive-card" + (t.exclusive && lead.result.finished ? " exclusive" : "") },
    h("div", { class: "arrive-kicker", text: lead.result.finished ? (t.name ? `FINISH LINE · ${t.name}` : "FINISH LINE") : "DID NOT FINISH" }),
    h("div", { class: "arrive-name", text: lead.result.finished ? `${lead.result.prompts} PROMPT${lead.result.prompts > 1 ? "S" : ""} · ${clockText(lead.result.ms)}` : resultText(lead.result).replace(/^DNF · /, "") }),
    t.blurb ? h("div", { class: "arrive-blurb", text: t.blurb }) : null);
  $("overlay").textContent = "";
  $("overlay").append(card);
  if (lead.result.finished) { scene.confetti(); audio.sfx.win(); } else audio.sfx.lose();
  await sleep(2600);
  $("overlay").textContent = "";
  document.body.classList.remove("smashing");
}

// A tier badge: the name, with its rarity word (COMMON ... LEGENDARY) underneath, in the rarity colour.
function tierBadge(tier, tag = "div", short = false) {
  const t = TIERS[tier];
  return h(tag, { class: "badge t" + tier }, short ? t.short : t.name, tier ? h("span", { class: "rarity", text: t.rarity }) : null);
}

function revealCard(r, res, i) {
  const t = TIERS[res.tier];
  return h("div", { class: `reveal-card p${i + 1} tier${res.tier}` },
    h("div", { class: "reveal-who", text: r.name }),
    h("div", { class: "reveal-answer", text: (res.display || "(no answer)").toUpperCase() }),
    race.crazy && isJackpot(res) ? h("span", { class: "badge t5", text: "JACKPOT!" }) : tierBadge(res.tier),
    h("div", { class: "reveal-gain", text: `+${roundMetres(res, r.power, race.crazy, race.leg).toLocaleString("en-US")} M` + (res.half ? " · SAID SECOND, HALF" : "") }),
    rarityRoad(r, res));
}

// Under each answer after a round: a little road with a marker for every tier. Your car drives up it
// and stops as far as your answer's rarity takes it (in CRAZY MODE, as far as its payout does),
// lighting each marker it passes.
// opts.whenSeen: wait until it's scrolled into view (the results list), and drive quietly
function rarityRoad(r, res, opts = {}) {
  const crazy = race.crazy;
  const marks = crazy
    ? [[5, "", 4], [4, "TURBO", 3], [3, "FAST", 2], [2, "CRUISE", 1], [1, "COMMON", 0], [1, "JACKPOT", -1]].map(([t, label, k]) => ({ m: k < 0 ? 1000 : CRAZY_METRES[t], label, col: effectTier(t, true, k < 0) }))
    : [1, 2, 3, 4, 5].map((t) => ({ m: TIERS[t].metres, label: TIERS[t].short, col: t }));
  const at = res.tier ? metresFor(res.tier, 1, false, crazy, res.top) / 1000 : 0;
  const fx = effectTier(res.tier, crazy, res.top);
  const fill = h("div", { class: "rr-fill" });
  const car = spriteCanvas(r.car, 2);
  car.classList.add("rr-car");
  const ticks = marks.map((mk, k) => {
    const el = h("div", { class: "rr-tick c" + mk.col + (k === marks.length - 1 ? " end" : "") }, h("span", { class: "rr-label", text: mk.label }));
    el.style.setProperty("--x", (mk.m / 10).toFixed(1) + "%");
    return el;
  });
  const road = h("div", { class: `rr fx${fx}` + (res.tier ? "" : " stalled"), "aria-hidden": "true" },
    h("div", { class: "rr-track" }, fill, ...ticks, car));
  road.style.setProperty("--pos", "0%");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = calm ? 0 : 500 + at * 1300;
  road.style.setProperty("--dur", dur + "ms");
  const drive = () => {
    road.style.setProperty("--pos", (at * 100).toFixed(1) + "%");
    marks.forEach((mk, k) => {
      if (mk.m / 1000 > at + 1e-6) return;
      // the car eases out, so work out roughly when it passes each marker
      const when = dur * (1 - Math.sqrt(Math.max(0, 1 - mk.m / 1000 / at)));
      setTimeout(() => { ticks[k].classList.add("hit"); if (!calm && !opts.whenSeen) audio.sfx.tick(); }, when);
    });
    setTimeout(() => road.classList.add("arrived"), dur);
  };
  if (opts.whenSeen && "IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      setTimeout(drive, 150);
    }, { threshold: 0.6 });
    seen.observe(road);
  } else setTimeout(drive, 380); // once the card is on screen
  return road;
}

// Live check for answers that aren't on the list (src/check.js). Remembered per prompt, so a repeated
// guess doesn't ask again. Offline (or in the preview) it just finds nothing.
const onlineSeen = new Map();
const onlinePending = new Map(); // lookups still in flight, shared by the typing prefetch and the GO press
function checkOnline(index, value) {
  const k = index.prompt + "|" + normalize(value);
  if (onlineSeen.has(k)) return Promise.resolve(onlineSeen.get(k));
  if (onlinePending.has(k)) return onlinePending.get(k);
  const p = lookupOnline(index, value, k).finally(() => onlinePending.delete(k));
  onlinePending.set(k, p);
  return p;
}
// The answer as typed so far, already answered? (no network, no waiting)
const onlineKnown = (index, value) => onlineSeen.has(index.prompt + "|" + normalize(value));
async function lookupOnline(index, value, k) {
  let hit = null;
  let settled = false; // a real yes/no from the server; a failed lookup is not remembered, so a retry can pass
  try {
    const res = await fetch("/api/vroomillion/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: index.prompt, answer: value }),
      signal: AbortSignal.timeout(8000), // Wikidata (the server gives up after about 5.5 s)
    });
    if (res.ok) {
      settled = true;
      const j = await res.json();
      if (j.found && typeof j.label === "string") hit = j;
    }
  } catch { /* offline: nothing found */ }
  // "starting with" twists: the real answer must still start with the letter
  if (hit && index.letter && normalize(hit.label)[0] !== index.letter) hit = null;
  if (settled) onlineSeen.set(k, hit);
  return hit;
}
const CHECK_WAIT_MS = 8000; // the longest GO waits on the live Wikidata check (the clock is paused meanwhile)
let rigShow = null; // REV & SHIFT (js/revshift.js), made once
let diveShow = null; // TACH DIVE (js/tachdive/dive.js): the answer reveal, made once
// An answer the game turned away, for the admin screen's MISSED list (counted without any player ID)
function reportMissed(prompt, value) {
  if (!prompt || value.trim().length < 3) return;
  fetch("/api/vroomillion/missed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, answer: value.trim().slice(0, 60) }), keepalive: true }).catch(() => {});
}
// Found online = not on our lists: scored by onlineTier (logic.js), never a One in a Vroomillion.

// Shows the input for one human and resolves with what they typed.
// Only a right answer, a SKIP or the race clock running out ends the turn. The race clock (r.ms used of
// RACE_SECONDS) only runs while this is open, and stops while an answer is being checked.
function askAnswer(r, i, token, index) {
  return new Promise((resolve) => {
    const zone = $("answer-zone");
    const input = $("answer");
    const fill = $("timer-fill");
    const hidden = false; // one player answers at a time now (on one screen, in turns)
    const ring = $("ring-fg");
    const secs = $("secs");
    const skipBtn = $("btn-skip");
    const raceMs = RACE_SECONDS * 1000, startMs = r.ms;
    skipBtn.classList.remove("hidden");
    skipBtn.disabled = false;
    $("q-hint").classList.remove("hidden");
    zone.classList.remove("hidden");
    zone.dataset.player = String(i + 1);
    input.value = "";
    const feedback = $("feedback");
    feedback.textContent = "";
    feedback.className = "feedback";
    input.type = hidden ? "password" : "text";
    input.autocomplete = hidden ? "new-password" : "off";
    $("turn").textContent = race.solo || race.online
      ? (!save.races && race.round < 2 ? "TYPE ANY ANSWER THAT FITS, THEN TAP GO! RARER ANSWERS GO FURTHER." : "")
      : `${r.name.toUpperCase()}'S TURN`;
    input.focus({ preventScroll: true });

    const t0 = performance.now();
    let lastTick = 99;
    let finished = false;
    // the clock stops while REV & SHIFT shows a check (at most CHECK_WAIT_MS each time), so a slow
    // server never costs the player time
    let pausedMs = 0, pauseFrom = 0;
    const pause = () => { if (!pauseFrom) pauseFrom = performance.now(); $("ring-fg").parentNode.parentNode.classList.add("paused"); };
    const resume = () => {
      if (pauseFrom) pausedMs += Math.min(performance.now() - pauseFrom, CHECK_WAIT_MS);
      pauseFrom = 0;
      $("ring-fg").parentNode.parentNode.classList.remove("paused");
    };
    const elapsed = (now) => now - t0 - pausedMs - (pauseFrom ? Math.min(now - pauseFrom, CHECK_WAIT_MS) : 0);
    rigShow ||= makeRig(zone, { tiers: TIERS, sfx: audio.sfx, scene: () => scene, skin: () => race?.themed || (race?.words ? "words" : "road") });
    const rig = rigShow;
    rig.hide();
    let showing = false; // REV & SHIFT is playing: GO waits for it
    const full = true; // TACH DIVE: every right answer dives (the round's reveal plays it after the needle lifts)
    // a right answer: the show (a quick sweep for one on our list), then it counts
    const win = (res, text, fast) => {
      showing = true;
      pause();
      say("", "");
      // the answer's in: the prompt steps away so the show has the screen (on one screen, once the last
      // player still racing has answered)
      if (!race.racers.some((x, k) => k > i && !x.done)) { $("q-card").classList.add("hidden"); $("q-hint").classList.add("hidden"); }
      skipBtn.classList.add("hidden"); // it's in: nothing to skip
      if (fast) rig.stage(text, hidden, true);
      rig.green().then(() => {
        showing = false;
        resume();
        if (finished || token !== raceToken) return rig.hide();
        zone.classList.add("rs-busy");
        input.blur();
        lockIn({ ...res, show: full }, true);
      });
    };
    const end = (keepRig = false) => {
      if (finished) return;
      finished = true;
      resume();
      if (fixing) { clearTimeout(fixing.timer); fixing = null; input.classList.remove("autofixed"); }
      r.ms = Math.min(raceMs, startMs + elapsed(performance.now()));
      skipBtn.classList.add("hidden");
      skipBtn.removeEventListener("click", onSkip);
      if (!keepRig) rig.hide();
      cancelAnimationFrame(raf);
      input.removeEventListener("keydown", onKey);
      input.removeEventListener("input", onInput);
      $("btn-go").removeEventListener("click", onGo);
    };
    const stalled = { tier: 0, display: "OUT OF TIME", key: "", timeout: true };
    const say = (text, cls) => {
      feedback.textContent = text;
      feedback.className = "feedback " + cls;
      void feedback.offsetWidth;
      feedback.classList.add("pop");
    };
    const lockIn = (res, keepRig = false) => {
      end(keepRig);
      audio.sfx.lock();
      input.value = "";
      resolve(res);
    };
    // AUTOCORRECT: an answer that counts as something other than what was typed (a typo fixed, another
    // name, a category word dropped) is never sent unseen. The answer it counts as goes in the box with
    // AUTOCORRECTED, the clock stops, and a moment later it goes in by itself (Enter or GO sends it at
    // once). Typing in that moment cancels it: their own words come back, and that wording isn't
    // autocorrected again, so they can send it as they meant it. A fixed typo scores like the real answer.
    const AUTOFIX_MS = 1000;
    let fixing = null; // { res, typed, timer }: an autocorrected answer on its way in
    const declined = new Set(); // what they typed when they cancelled an autocorrect
    let checking = false; // an online check is running for the last GO; further presses wait for it
    const flat = (t) => normalize(t).replace(/ /g, "").replace(/s$/, "");
    const changed = (typed, res) => res.tier > 0 && (res.corrected || flat(typed) !== flat(res.display));
    const offer = (fix, typed) => {
      if (declined.has(normalize(typed))) return reject(typed, true);
      pause();
      fixing = { res: fix, typed, timer: setTimeout(sendFix, AUTOFIX_MS) };
      input.value = fix.display;
      input.classList.add("autofixed");
      audio.sfx.click();
      // 2P on one screen: the other player is watching, so never show the word itself
      say(hidden ? "AUTOCORRECTED · TYPE TO KEEP YOURS" : `AUTOCORRECTED TO "${fix.display.toUpperCase().slice(0, 28)}" · TYPE TO KEEP YOURS`, "fix");
      input.focus({ preventScroll: true });
    };
    function sendFix() {
      const f = fixing;
      if (!f) return;
      clearTimeout(f.timer);
      fixing = null;
      input.classList.remove("autofixed");
      resume();
      if (finished || token !== raceToken) return;
      win(f.res, f.res.display, true);
    }
    // they typed while it was on its way in: keep their own words (the key they pressed goes on them)
    function cancelFix() {
      const f = fixing;
      clearTimeout(f.timer);
      fixing = null;
      declined.add(normalize(f.typed));
      input.classList.remove("autofixed");
      input.value = f.typed;
      resume();
      say("KEPT YOUR ANSWER · PRESS GO TO SEND IT", "fix");
    }
    const submit = (timedOut = false) => {
      if (finished) return;
      if (token !== raceToken) { end(); return resolve(stalled); }
      if (showing && !timedOut) return;
      if (fixing) { if (timedOut) { const f = fixing; clearTimeout(f.timer); fixing = null; return lockIn(f.res); } return sendFix(); }
      const value = input.value;
      let res = judge(index, value);
      // they said no to this autocorrect: their own wording goes to the online check instead
      if (changed(value, res) && res.corrected && declined.has(normalize(value))) res = { tier: 0, display: value.trim().slice(0, 40), key: normalize(value) };
      if (changed(value, res) && !timedOut && !declined.has(normalize(value))) return offer(res, value);
      if (res.tier > 0) return timedOut ? lockIn(res) : win(res, value, true);
      if (timedOut) {
        end();
        input.value = "";
        return resolve(stalled);
      }
      // Not on our list: ask the online check (usually already started while they typed) and give one
      // verdict. REV & SHIFT stages meanwhile with the clock paused, for up to 8 s, so there's never a
      // wrong-then-right flip. A late "yes" is still remembered for the next time someone tries it.
      if (index.prompt && value.trim().length >= 3) {
        const same = (a) => normalize(a).replace(/ /g, "");
        const asFound = (hit) => ({ tier: onlineTier(hit), display: hit.label, key: normalize(hit.label), online: true });
        // staged: the rig is already showing (a real check); otherwise it was known at once
        const verdict = (hit, staged) => {
          if (hit && same(hit.label) === same(value)) return staged ? win(asFound(hit), value, false) : win(asFound(hit), value, true);
          if (staged && hit) rig.hide(); // a near miss: offer the fix (a plain miss keeps the rig up for the red light)
          if (hit) return offer({ ...asFound(hit), corrected: true }, value);
          reportMissed(index.prompt, value);
          if (!staged) return reject(value, true);
          // a red light and a stall, then the answer stays in the box to fix
          showing = true;
          rig.reject(i).then(() => { showing = false; resume(); if (!finished && token === raceToken) reject(value, true); });
        };
        if (onlineKnown(index, value)) return verdict(onlineSeen.get(index.prompt + "|" + normalize(value)), false);
        if (checking) return;
        checking = true;
        pause();
        rig.stage(value, hidden);
        const slow = setTimeout(() => { if (checking && !finished) say("CHECKING THE RULEBOOK…", "checking"); }, 3500);
        Promise.race([checkOnline(index, value), new Promise((r) => setTimeout(() => r(null), CHECK_WAIT_MS))]).then((hit) => {
          checking = false;
          clearTimeout(slow);
          if (finished || token !== raceToken) return;
          if (feedback.classList.contains("checking")) say("", "");
          if (!hit) return verdict(null, true);
          resume();
          verdict(hit, true);
        });
        return;
      }
      reject(value);
    };
    // Wrong: keep the clock running and let them try again.
    const reject = (value, keepInput = false) => {
      audio.sfx.deny();
      input.classList.remove("shake");
      void input.offsetWidth;
      input.classList.add("shake");
      if (!value.trim()) say("TYPE SOMETHING!", "bad");
      else say(hidden ? "NOT ON THE LIST — TRY AGAIN!" : `"${value.trim().toUpperCase().slice(0, 24)}" ISN'T ON THE LIST — TRY AGAIN!`, "bad");
      if (!keepInput) input.value = "";
      input.focus({ preventScroll: true });
      if (keepInput && normalize(input.value) === normalize(value)) input.select(); // quick to fix a typo
    };
    const onKey = (e) => {
      if (e.key === "Enter") { e.preventDefault(); submit(); return; }
      if (fixing && !e.ctrlKey && !e.metaKey && (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete")) cancelFix();
    };
    const onGo = () => submit();
    // Look answers up while they type: a short pause after typing an answer that isn't on our list
    // starts the Wikidata check, so by the time they press GO the result is usually already here.
    let prefetch = 0;
    // The fix for a typo shows the moment it's typed ("DID YOU MEAN ..."), without sending anything.
    const hint = (value, fix) => {
      if (input.value !== value || finished) return;
      const text = fix && (hidden ? "CLOSE! IT'LL BE AUTOCORRECTED" : `AUTOCORRECTS TO "${fix.toUpperCase().slice(0, 28)}"`);
      if (text) { if (feedback.textContent !== text) say(text, "fix hint"); }
      else if (feedback.classList.contains("hint")) { feedback.textContent = ""; feedback.className = "feedback"; }
    };
    const liveHints = !!race.daily || save.deck === "classic";
    const onInput = () => {
      audio.sfx.key();
      clearTimeout(prefetch);
      const value = input.value;
      if (fixing && input.value !== fixing.res.display) cancelFix(); // a phone keyboard, which sends no keydown
      const res = value.trim().length >= 4 ? judge(index, value) : { tier: 0 };
      // typing hints only in regular (CLASSIC) races; GEARHEAD and HARD MODE show the fix after Enter
      if (liveHints) hint(value, res.tier > 0 && res.corrected && !res.partial ? res.display : null);
      if (!index.prompt || value.trim().length < 3 || res.tier > 0) return; // on our list: nothing to look up
      prefetch = setTimeout(() => {
        if (finished || token !== raceToken || input.value !== value) return;
        checkOnline(index, value).then((hit) => {
          const same = (a) => normalize(a).replace(/ /g, "");
          if (liveHints && hit && same(hit.label) !== same(value)) hint(value, hit.label);
        });
      }, 600); // a pause in the typing, not every letter: each look-up is a request to the server
    };
    // SKIP: give up on this prompt (0 m, and it counts as a prompt used)
    function onSkip() {
      if (finished || showing || checking) return;
      audio.sfx.click();
      end();
      input.value = "";
      resolve({ tier: 0, display: "SKIPPED", key: "", skip: true });
    }
    let raf = 0;
    const tick = (now) => {
      if (token !== raceToken) { end(); return resolve(stalled); }
      const left = (raceMs - startMs - elapsed(now)) / 1000;
      const frac = Math.max(0, left / RACE_SECONDS);
      fill.style.transform = `scaleX(${frac})`;
      fill.classList.toggle("low", left < 20);
      ring.style.strokeDashoffset = String(100 - frac * 100);
      ring.classList.toggle("low", left < 20);
      setText(secs, clockText(Math.max(0, left) * 1000));
      const whole = Math.ceil(left);
      if (whole < lastTick && whole <= 10 && whole > 0) audio.sfx.tick();
      lastTick = whole;
      if (left <= 0) return submit(true);
      raf = requestAnimationFrame(tick);
    };
    input.addEventListener("keydown", onKey);
    input.addEventListener("input", onInput);
    $("btn-go").addEventListener("click", onGo);
    skipBtn.addEventListener("click", onSkip);
    raf = requestAnimationFrame(tick);
  });
}

const AUTO_NEXT_MS = 3000;
// THE CROWD: a prompt's most given answers, as a share of everyone who played it, and how many gave yours
async function showCrowd(prompt, answer, token) {
  const box = h("div", { class: "crowd" });
  $("q-card").querySelector(".crowd")?.remove();
  try {
    const qs = new URLSearchParams({ prompt, ...(answer ? { answer: answer.toLowerCase().slice(0, 40) } : {}) });
    const res = await fetch("/api/vroomillion/crowd?" + qs, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return;
    const d = await res.json();
    if (token !== raceToken || !Array.isArray(d.top) || !d.top.length) return;
    const you = answer && normalize(answer);
    box.append(h("div", { class: "crowd-head", text: "THE CROWD SAID" }),
      h("ol", { class: "crowd-list" }, ...d.top.map((t) => h("li", { class: normalize(t.answer) === you ? "you" : "" },
        h("span", { class: "crowd-a", text: t.answer.toUpperCase() }), h("span", { class: "crowd-p", text: t.pct + "%" })))),
      answer ? h("div", { class: "crowd-you", text: d.mine ? `${d.mine}% SAID "${answer.toUpperCase().slice(0, 22)}"` : `NOBODY ELSE HAS SAID "${answer.toUpperCase().slice(0, 22)}" YET` }) : null);
    $("q-card").append(box);
    requestAnimationFrame(fitCard);
  } catch { /* offline: no crowd */ }
}

// auto: go on by itself after this many ms (a countdown on the button); a tap on the card stays put
function waitNext(label, token, auto = 0) {
  return new Promise((resolve) => {
    const btn = $("btn-next");
    let left = auto ? Math.ceil(auto / 1000) : 0;
    const draw = () => { btn.textContent = left > 0 ? `${label} ${left}` : label; };
    draw();
    btn.classList.remove("hidden");
    btn.focus({ preventScroll: true });
    let autoTimer = auto ? setInterval(() => { left--; if (left <= 0) go(); else draw(); }, 1000) : 0;
    const stay = () => { clearInterval(autoTimer); autoTimer = 0; left = 0; draw(); };
    $("q-card").addEventListener("pointerdown", stay, { once: true });
    const go = () => {
      clearInterval(autoTimer);
      $("q-card").removeEventListener("pointerdown", stay);
      $("q-card").querySelector(".crowd")?.remove();
      btn.removeEventListener("click", go);
      btn.classList.add("hidden");
      audio.sfx.click();
      resolve();
    };
    btn.addEventListener("click", go);
    const poll = setInterval(() => {
      if (token !== raceToken) { clearInterval(poll); clearInterval(autoTimer); $("q-card").querySelector(".crowd")?.remove(); btn.removeEventListener("click", go); btn.classList.add("hidden"); resolve(); }
      else if (btn.classList.contains("hidden")) clearInterval(poll);
    }, 200);
    btn.addEventListener("click", () => clearInterval(poll), { once: true });
  });
}

// The results screen's track card: the result, the page it stamped, the medal, and what's next.
function trackResult({ track, result, page, newStamp, newMedal, cityNow, carUnlocked }) {
  const next = !result.finished ? "FINISH IT TO STAMP ITS PASSPORT PAGE"
    : page?.medal === "gold" ? "GOLD! THE BEST THERE IS ON THIS TRACK"
    : `${MEDAL_NAME[page?.medal === "silver" ? "gold" : page?.medal === "bronze" ? "silver" : "bronze"]} IN ${page?.medal === "silver" ? 4 : page?.medal === "bronze" ? 5 : 6} PROMPTS OR FEWER`;
  return h("div", { class: "dest-result" + (track.exclusive ? " exclusive" : "") },
    h("div", { class: "note", text: track.name }),
    h("div", { class: "dest-name", text: resultText(result) }),
    h("div", { class: "note", text: [newStamp ? "NEW PASSPORT PAGE!" : "", newMedal ? `${MEDAL_NAME[newMedal]} MEDAL!` : "", cityNow ? "VROOMILLION CITY IS OPEN!" : "",
      carUnlocked ? "GOLD CAR UNLOCKED: THE VROOMILLIONAIRE" : "", next].filter(Boolean).join(" · ") }),
    h("div", { class: "dest-actions" },
      page && (newStamp || newMedal) ? shareButtons(track, page) : null,
      h("button", { class: "btn small", type: "button", text: "OPEN PASSPORT", onclick: () => { audio.sfx.click(); show("passport"); } })));
}

// SHARE (the phone's share sheet: TikTok, Instagram, Messages...) and SAVE IMAGE for a passport stamp.
function shareButtons(dest, best, small = false) {
  const stamps = () => (typeof best === "object" ? [Object.keys(save.tracks || {}).length, TRACKS.length] : [Object.keys(save.passport).length, DESTINATIONS.length]);
  const cls = "btn small share" + (small ? " tiny" : "");
  const busy = async (btn, job, done) => {
    audio.sfx.click();
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "MAKING…";
    try { const r = await job(); btn.textContent = r === "saved" || done ? "SAVED!" : label; } catch { btn.textContent = "TRY AGAIN"; }
    btn.disabled = false;
    setTimeout(() => { btn.textContent = label; }, 2000);
  };
  const share = h("button", { class: cls, type: "button", text: small ? "SHARE" : "SHARE STAMP",
    onclick: () => busy(share, () => shareCard(dest, best, stamps())) });
  const saveBtn = h("button", { class: cls, type: "button", text: small ? "SAVE" : "SAVE IMAGE",
    onclick: () => busy(saveBtn, () => saveShareCard(dest, best, stamps()), true) });
  return h("span", { class: "share-row" }, share, saveBtn);
}

// The passport: a little book. The cover opens, pages flip (buttons, swipe, arrow keys, or tap a
// side of the book), and every place you've reached is a sticker. Tap a sticker to see its picture big,
// with SHARE and SAVE. Wide screens show two pages at a time, phones one.
let ppTurn = null; // the open passport's page turner, for the arrow keys
function renderPassport() {
  const root = $("passport-grid");
  root.textContent = "";
  root.className = "pp-wrap";
  const got = Object.keys(save.tracks || {}).length;
  const old = Object.keys(save.passport || {}).length;
  $("passport-count").textContent = `${got} OF ${TRACKS.length} TRACKS`;
  // Always the open two-page spread. On a phone it's drawn at a fixed size and scaled down to fit;
  // tapping a page zooms in on it.
  const narrow = window.innerWidth < 720;
  const page = (cls, ...kids) => h("div", { class: "pp-page " + cls }, ...kids);
  // each page can be made again (fresh, with working stickers) for the zoomed view
  const makers = [() => ppIdPage(got, page)];
  // a page per car class, with its two tracks
  for (const cls of CLASS_ORDER) {
    const list = TRACKS.filter((t) => t.cls === cls);
    makers.push(() => page("pp-visas", h("div", { class: "pp-head", text: `CLASS ${cls} · FROM ${(TRACK_LENGTH[cls] / 1000).toFixed(1)} KM` }),
      h("div", { class: "pp-stamps" }, ...list.map((t) => ppSticker(t, TRACKS.indexOf(t), got)))));
  }
  makers.push(() => ppRecordsPage(page));
  // the old passport's stamps (by distance), kept as a souvenir
  if (old) for (let k = 0; k < DESTINATIONS.length; k += 2) {
    makers.push(() => page("pp-visas classic", h("div", { class: "pp-head", text: "CLASSIC PASSPORT" }),
      h("div", { class: "pp-stamps" }, ...DESTINATIONS.slice(k, k + 2).map((d, j) => ppClassic(d, k + j)))));
  }
  const pages = makers.map((make, i) => { const el = make(); el.dataset.page = String(i); return el; });
  const cover = h("div", { class: "pp-cover" },
    h("div", { class: "pp-crest" }, h("span", { class: "pp-wheel" })),
    h("div", { class: "pp-cover-title", text: "VROOMILLION" }),
    h("div", { class: "pp-cover-sub", text: "PASSPORT" }),
    h("div", { class: "pp-cover-count", text: `${got} / ${TRACKS.length} TRACKS` }),
    h("div", { class: "pp-cover-tap", text: "TAP TO OPEN" }));
  const endpaper = () => page("pp-end", h("div", { class: "pp-seal", text: "VROOM" }), h("div", { class: "pp-note", text: "BETTER CARS OPEN NEW TRACKS" }));
  const faces = [cover, ...pages];
  const leaves = [];
  for (let i = 0; i < faces.length; i += 2) leaves.push([faces[i], faces[i + 1] || endpaper()]);
  const els = leaves.map(([front, back]) => h("div", { class: "pp-leaf" }, h("div", { class: "pp-face front" }, front), h("div", { class: "pp-face back" }, back)));
  const book = h("div", { class: "pp-book" + (narrow ? " scaled" : "") }, ...els);
  const scaler = h("div", { class: "pp-scaler" }, book);
  const fit = h("div", { class: "pp-fit" }, scaler);
  ppFit = () => {
    if (!narrow) { fit.classList.remove("on"); return; }
    const pw = 320; // the page size it's drawn at
    const w = pw * 2, hgt = Math.round(pw * 1.42);
    const k = Math.max(0.4, Math.min(1, (window.innerWidth - 24) / w, (window.innerHeight - 260) / hgt));
    fit.classList.add("on");
    fit.style.setProperty("--ppk", String(k));
    fit.style.setProperty("--ppw", Math.round(w * k) + "px");
    fit.style.setProperty("--pph", Math.round(hgt * k) + "px");
  };
  ppFit();
  const prev = h("button", { class: "btn small", type: "button", text: "PREV" });
  const next = h("button", { class: "btn small", type: "button", text: "NEXT" });
  const label = h("span", { class: "pp-label" });
  let flipped = 0;
  const draw = () => {
    els.forEach((el, i) => { el.classList.toggle("flipped", i < flipped); if (!el.classList.contains("turning")) el.style.zIndex = String(i < flipped ? i + 1 : leaves.length - i); });
    book.classList.toggle("closed", flipped === 0);
    book.classList.toggle("ended", flipped === leaves.length);
    prev.disabled = flipped === 0;
    next.disabled = flipped === leaves.length;
    label.textContent = flipped === 0 ? "CLOSED" : flipped === leaves.length ? "THE END" : `PAGES ${flipped * 2 - 1}–${flipped * 2}`;
  };
  const turn = (dir) => {
    const n = Math.max(0, Math.min(leaves.length, flipped + dir));
    if (n === flipped) return;
    const el = els[dir > 0 ? flipped : n]; // the leaf that's moving goes over the others while it turns
    el.classList.add("turning");
    el.style.zIndex = "60";
    setTimeout(() => { el.classList.remove("turning"); draw(); }, 760);
    flipped = n;
    audio.sfx.click();
    draw();
  };
  ppTurn = turn;
  prev.addEventListener("click", () => turn(-1));
  next.addEventListener("click", () => turn(1));
  // tap the right side to go on, the left to go back; swipe works too
  let downX = null;
  book.addEventListener("pointerdown", (e) => { downX = e.clientX; });
  book.addEventListener("pointerup", (e) => {
    if (downX == null) return;
    const dx = e.clientX - downX;
    downX = null;
    if (e.target.closest(".pp-sticker")) return;
    if (Math.abs(dx) > 40) return turn(dx < 0 ? 1 : -1);
    if (flipped === 0) return turn(1);
    // on a phone the pages are small: a tap zooms in on the page instead of turning it
    const pg = narrow && e.target.closest(".pp-page[data-page]");
    if (pg) return openPage(makers[Number(pg.dataset.page)]);
    const box = book.getBoundingClientRect();
    turn(e.clientX - box.left > box.width * 0.5 ? 1 : -1);
  });
  root.append(fit, h("div", { class: "pp-nav" }, prev, label, next));
  if (narrow) root.append(h("p", { class: "note pp-tip", text: "TAP A PAGE TO ZOOM IN · SWIPE TO TURN" }));
  draw();
}

let ppFit = () => {};
addEventListener("resize", () => { if (current === "passport") { if ((window.innerWidth < 720) !== !!document.querySelector(".pp-book.scaled")) renderPassport(); else ppFit(); } });
// one page, big enough to read, over the book
function openPage(make) {
  closeStamp();
  audio.sfx.click();
  const close = h("button", { class: "btn", type: "button", text: "CLOSE", onclick: () => { audio.sfx.click(); closeStamp(); } });
  const v = h("div", { class: "pp-viewer", id: "pp-viewer", role: "dialog", "aria-modal": "true", "aria-label": "Passport page" },
    h("div", { class: "pp-viewer-box" }, h("div", { class: "pp-zoom" }, make()), close));
  v.addEventListener("click", (e) => { if (e.target === v) closeStamp(); });
  document.body.append(v);
  close.focus({ preventScroll: true });
}

// the inside cover: who you are and how far you've gone
function ppIdPage(got, page) {
  const name = (account?.nickname && !/^RACER /.test(account.nickname) ? account.nickname : save.onlineName || "DRIVER").toUpperCase();
  const car = carById(save.car);
  const field = (k, v) => h("div", { class: "pp-field" }, h("span", { class: "pp-k", text: k }), h("span", { class: "pp-v", text: v }));
  const mrz = `P<VRM<${name.replace(/[^A-Z0-9]/g, "<")}<<<<<<<<<<<<<<<<<<<<<<<<`.slice(0, 30);
  return page("pp-id",
    h("div", { class: "pp-head", text: "PASSPORT · PASSEPORT · PASAPORTE" }),
    h("div", { class: "pp-id-top" }, h("div", { class: "pp-photo" }, h("span", { class: "pp-wheel dark" })),
      h("div", {}, field("NAME", name), field("CAR", car.name.toUpperCase()), field("CLASS", car.cls))),
    field("RACES", String(save.races || 0)),
    field("TRACKS", `${got} OF ${TRACKS.length}`),
    field("MEDALS", ["gold", "silver", "bronze"].map((m) => `${MEDAL_ICON[m]} ${Object.values(save.tracks || {}).filter((p) => p.medal === m).length}`).join("  ")),
    field("VROOMILLIONS", String(save.vrooms || 0)),
    h("div", { class: "pp-mrz", text: mrz }),
    h("div", { class: "pp-mrz", text: `${String(save.races || 0).padStart(6, "0")}<${String(got)}VRM<<<<<<<<<<<<<<<<<<<<`.slice(0, 30) }));
}

// the RECORDS page: your bests, and how many races you've finished
function ppRecordsPage(page) {
  const r = save.records || {};
  const field = (k, v, sub) => h("div", { class: "pp-field rec" }, h("span", { class: "pp-k", text: k }), h("span", { class: "pp-v", text: v }), sub ? h("span", { class: "pp-sub", text: sub }) : null);
  const trackName = (id) => TRACKS.find((t) => t.id === id)?.name || "";
  const fin = (x) => `${x.prompts} PROMPT${x.prompts > 1 ? "S" : ""} · ${clockText(x.ms)}`;
  const medals = (m) => Object.values(save.tracks || {}).filter((p) => p.medal === m).length;
  return page("pp-visas pp-records",
    h("div", { class: "pp-head", text: "RECORDS" }),
    field("BEST FINISH", r.best ? fin(r.best) : "—", r.best ? trackName(r.best.track) : "FEWEST PROMPTS ON ANY TRACK"),
    field("FASTEST FINISH", r.fastest ? clockText(r.fastest.ms) : "—", r.fastest ? `${trackName(r.fastest.track)} · ${r.fastest.prompts} PROMPTS` : "THE QUICKEST CLOCK"),
    field("BEST DAILY RACE", r.daily ? fin(r.daily) : "—", r.daily ? new Date(r.daily.day + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase() : "EVERY CAR EQUAL"),
    field("RAREST ANSWER", r.rarest ? r.rarest.answer.toUpperCase().slice(0, 26) : "—", r.rarest ? `${TIERS[r.rarest.tier].rarity} · ${r.rarest.q.toUpperCase().slice(0, 34)}` : ""),
    field("RACES FINISHED", String(r.finishes || 0), r.dnfs ? `${r.dnfs} DID NOT FINISH` : ""),
    field("MEDALS", `${MEDAL_ICON.gold} ${medals("gold")}  ${MEDAL_ICON.silver} ${medals("silver")}  ${MEDAL_ICON.bronze} ${medals("bronze")}`, `${Object.keys(save.tracks || {}).length} OF ${TRACKS.length} TRACKS STAMPED`));
}

// a finished track is a sticker you can tap (with its medal and best result); one you haven't finished
// is an empty slot that says what it needs
function ppArt(id) {
  const cv = h("canvas", { class: "pp-art", width: 192, height: 108, "aria-hidden": "true" });
  try { const sc = new ChaseScene(cv); sc.resize(192, 108, 100); sc.preview(id); } catch { /* preview is decoration only */ }
  return cv;
}
function ppSticker(t, idx, got) {
  const page = save.tracks?.[t.id];
  const cv = ppArt(t.id);
  if (!page) {
    const locked = t.exclusive && !cityOpen(save.tracks);
    return h("div", { class: "pp-slot" + (t.exclusive ? " exclusive" : "") }, cv,
      h("div", { class: "pp-slot-name", text: locked ? "??? EXCLUSIVE ???" : t.name }),
      h("div", { class: "pp-slot-need", text: locked ? "GOLD ON BOTH CLASS S TRACKS OPENS IT" : `FINISH IT · CLASS ${t.cls}+ CAR` }));
  }
  const best = `${page.prompts} PROMPT${page.prompts > 1 ? "S" : ""} · ${clockText(page.ms)}`;
  const el = h("button", { class: "pp-sticker" + (t.exclusive || page.medal === "gold" ? " gold" : ""), type: "button", "aria-label": `${t.name}. ${page.medal ? MEDAL_NAME[page.medal] + " medal. " : ""}Best ${best}. Open the picture` },
    cv, h("div", { class: "pp-sticker-name", text: t.name }),
    h("div", { class: "pp-best", text: best }),
    h("div", { class: "pp-ink", text: page.medal ? MEDAL_NAME[page.medal] : "FINISHED" }));
  el.style.setProperty("--tilt", TILT[idx % 9] + "deg");
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    audio.sfx.click();
    el.classList.add("lift");
    setTimeout(() => { el.classList.remove("lift"); openStamp(t, page, [got, TRACKS.length]); }, 320);
  });
  return el;
}
// an old passport stamp (from before the finish line): the place and the furthest you drove there
function ppClassic(d, idx) {
  const best = save.passport?.[d.id];
  const cv = ppArt(d.id);
  if (!best) return h("div", { class: "pp-slot classic" }, cv, h("div", { class: "pp-slot-name", text: d.exclusive ? "???" : d.name }), h("div", { class: "pp-slot-need", text: "NOT VISITED" }));
  const el = h("button", { class: "pp-sticker classic" + (d.exclusive ? " gold" : ""), type: "button", "aria-label": `${d.name}. Furthest ${best.toLocaleString("en-US")} metres. Open the picture` },
    cv, h("div", { class: "pp-sticker-name", text: d.name }),
    h("div", { class: "pp-best", text: `${best.toLocaleString("en-US")} M` }),
    h("div", { class: "pp-ink", text: "CLASSIC" }));
  el.style.setProperty("--tilt", TILT[idx % 9] + "deg");
  el.addEventListener("click", (e) => { e.stopPropagation(); audio.sfx.click(); openStamp(d, best, [Object.keys(save.passport).length, DESTINATIONS.length]); });
  return el;
}

// the picture for a place, shown big on the page, with SHARE and SAVE
async function openStamp(d, best, stamps) {
  closeStamp();
  const shot = h("div", { class: "pp-shot", text: "DEVELOPING…" });
  const close = h("button", { class: "btn", type: "button", text: "CLOSE", onclick: () => { audio.sfx.click(); closeStamp(); } });
  const box = h("div", { class: "pp-viewer-box" }, shot, h("div", { class: "pp-viewer-name", text: d.name }), h("p", { class: "note", text: d.blurb }), shareButtons(d, best), close);
  const v = h("div", { class: "pp-viewer", id: "pp-viewer", role: "dialog", "aria-modal": "true", "aria-label": d.name }, box);
  v.addEventListener("click", (e) => { if (e.target === v) closeStamp(); });
  document.body.append(v);
  close.focus({ preventScroll: true });
  try {
    const cv = await drawShareCard(d, best, stamps);
    cv.className = "pp-card";
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label", `${d.name} passport stamp`);
    shot.textContent = "";
    shot.append(cv);
  } catch { shot.textContent = "COULDN'T DRAW THE PICTURE"; }
}
function closeStamp() { $("pp-viewer")?.remove(); }
document.addEventListener("keydown", (e) => {
  if (current !== "passport") return;
  if (e.key === "Escape" && $("pp-viewer")) { closeStamp(); return; }
  if ($("pp-viewer") || !ppTurn) return;
  if (e.key === "ArrowRight") ppTurn(1);
  else if (e.key === "ArrowLeft") ppTurn(-1);
});

function finish(token) {
  if (token !== raceToken) return;
  const [a, b] = race.racers;
  // fewest prompts wins, the clock breaks a tie; a dead heat only if both are exactly level
  const cmp = race.solo ? 0 : compareResults(a.result, b.result);
  const winner = race.solo ? 0 : cmp === 0 ? -1 : cmp < 0 ? 0 : 1;
  audio.engineStop();
  scene.speed = 0.3;

  let pay;
  let title;
  let newBest = false;
  let trackCard = null; // the results screen's track card (solo track races)
  if (race.solo) {
    pay = soloPayout(a.dist, a.car, a.tiers);
    newBest = false; // a track's best result is on its passport page
    // a solo track race (not the daily, a themed mode or CRAZY MODE) stamps the track's passport page
    if (!race.daily && !race.themed && !race.words && !race.crazy && race.track.id && a.result.finished) {
      const before = save.tracks?.[race.track.id], wasOpen = cityOpen(save.tracks);
      save.tracks = recordTrack(save.tracks || {}, race.track.id, a.result);
      const page = save.tracks[race.track.id];
      const rank = { gold: 3, silver: 2, bronze: 1 };
      const newMedal = page.medal && (rank[page.medal] || 0) > (rank[before?.medal] || 0) ? page.medal : null;
      // VROOMILLION CITY: finish it and the gold car is yours
      const carUnlocked = race.track.exclusive && !save.owned.includes(EXCLUSIVE_CAR);
      if (carUnlocked) { save.owned.push(EXCLUSIVE_CAR); checkCollection(); }
      trackCard = { track: race.track, result: a.result, page, newStamp: !before, newMedal, cityNow: !wasOpen && cityOpen(save.tracks), carUnlocked };
      if (newMedal === "gold" || !before) newBest = true;
    } else if (race.track.id && !race.daily && !race.themed && !race.words && !race.crazy) trackCard = { track: race.track, result: a.result, page: save.tracks?.[race.track.id] || null };
    const archN = race.replay || race.unlNo;
    if (archN) save.raceBest = { ...(save.raceBest || {}), [archN]: Math.max(save.raceBest?.[archN] || 0, Math.round(a.dist)) };
    if (race.unlNo && !save.archiveUnlocked && classicLeft() === 0) { save.archiveUnlocked = true; archiveJustUnlocked = true; }
    title = a.result.finished ? (race.daily ? "DAILY RACE: FINISHED!" : trackCard?.newMedal ? `${MEDAL_NAME[trackCard.newMedal]} MEDAL!` : "FINISHED!") : a.dist <= 0 ? "NO POINTS · TRY AGAIN" : "DID NOT FINISH";
    delete save.dailyRun;
    if (race.daily && dailyDone(save, dday())[race.daily] != null) {
      save.daily = markDaily(save, dday(), race.daily, a.dist);
      save.dailyResult = { day: dday(), prompts: a.result.prompts, ms: a.result.ms, finished: a.result.finished, metres: a.result.dist };
    }
    save.vrooms += a.tiers.filter((t) => t === 5).length;
    save.deep += a.tiers.filter((t) => t === 4).length;
  } else {
    const w = winner === -1 ? a : race.racers[winner];
    pay = race.online ? payout(1500, winner === race.online.seat, race.racers[race.online.seat].tiers) : payout(1500, winner !== -1, w.tiers);
    title = winner === -1 ? "DEAD HEAT" : race.online && winner === race.online.seat ? "YOU WIN!" : `${w.name} WINS!`;
    for (const r of race.racers) {
      save.vrooms += r.tiers.filter((t) => t === 5).length;
      save.deep += r.tiers.filter((t) => t === 4).length;
    }
  }
  // daily race: keep the streak going (days in a row) for a bonus, once a day
  let streakBonus = 0;
  if (race.daily) {
    const t = dday(), y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const st = save.streak || { count: 0, day: null };
    if (st.day !== t) {
      save.streak = { count: Math.max(st.day === y ? st.count + 1 : 1, account?.streakDay === y ? (account.streak || 0) + 1 : 0), day: t };
      streakBonus = STREAK_BONUS * Math.min(STREAK_CAP, save.streak.count);
    }
  }
  sendRoundStats();
  // car XP: every car driven from this garage earns its distance (online, only yours)
  const levelUps = [];
  race.racers.forEach((r, i) => {
    if (race.online && i !== race.online.seat) return;
    const id = r.car.id;
    if (!save.owned.includes(id)) return;
    const before = carLevel(id);
    save.carXp[id] = (save.carXp[id] || 0) + Math.round(r.dist);
    const after = carLevel(id);
    if (after > before && !levelUps.some((l) => l.id === id)) levelUps.push({ id, from: before, to: after });
  });
  save.races++;
  save.cash += pay.total + streakBonus;
  // CHRISTMAS: every race finished counts towards Santa's sleigh (while the event is on)
  let sleighNow = false;
  if (race.themed === "xmas" && modeOpen("xmas") && !save.owned.includes(SLEIGH.id)) {
    save.xmasRaces = (save.xmasRaces || 0) + 1;
    if (save.xmasRaces >= SLEIGH_RACES) { save.owned.push(SLEIGH.id); save.car = SLEIGH.id; sleighNow = true; } // yours, and in it
  }
  // QUESTS: what this race did (your own racer: online your seat, on one screen player 1)
  {
    const mine = race.online ? race.online.seat : 0, me = race.racers[mine];
    const ev = raceEvents({ daily: !!race.daily, themed: !!race.themed, xmas: race.themed === "xmas", won: !race.solo && winner === mine, tiers: me.tiers, result: me.result });
    if (sleighNow) ev.sleigh = 1;
    questJustDone = questEvents(ev, false);
    // the passport's RECORDS page: your own races (solo, or your side of an online race; not a shared screen).
    // Best and fastest finishes come from solo track races; the daily race has its own record.
    if (race.solo || race.online) save.records = updateRecords(save.records, {
      result: me.result, track: race.solo && !race.daily && !race.themed ? race.track.id : null, daily: race.daily ? dday() : null,
      crazy: race.crazy, log: me.log.map((row) => ({ q: withArticle(displayPrompt(row.q)), answer: row.answer, tier: row.tier })),
    });
  }
  persist();

  // solo: crossing the line is a good race (a DNF only cheers for a new page or a Vroomillion)
  const happy = race.solo ? a.result.finished || newBest || a.tiers.includes(5) : winner !== -1;
  if (happy) { audio.sfx.win(); scene.confetti(); } else audio.sfx.lose();
  setTimeout(() => { audio.sfx.cash(); renderCash(true); }, 900);

  $("result-title").textContent = title;
  $("result-title").className = "result-title " + (happy ? "good" : "bad");
  const body = $("result-body");
  body.textContent = "";
  body.append(...[
    h("div", { class: "final" },
      ...race.racers.map((r, i) => h("div", { class: `final-card p${i + 1}` + (i === winner ? " winner" : "") },
        spriteCanvas(r.car, 4),
        h("div", { class: "hud-name", text: r.name }),
        h("div", { class: "dist", text: r.result.finished ? `${r.result.prompts} PROMPT${r.result.prompts > 1 ? "S" : ""}` : race.solo || r.ms >= RACE_SECONDS * 1000 ? "DNF" : `${Math.round(race.track.length - r.dist).toLocaleString("en-US")} M SHORT` }),
        h("div", { class: "note", text: r.result.finished ? `FINISHED IN ${clockText(r.result.ms)}` + (race.track.name ? ` · ${race.track.name}` : "") : `${resultText(r.result).replace(/^DNF · /, "")}` }),
        scoreLine(r)))),
    keepRacingCard(pay.total + streakBonus),
    wordsUsedCard(),
    trackCard ? trackResult(trackCard) : null,
    race.themed === "xmas" && !sleighNow && !save.owned.includes(SLEIGH.id) && modeOpen("xmas") ? h("div", { class: "payout xm-progress" },
      h("div", { text: "SANTA'S SLEIGH" }),
      h("div", { class: "xm-dots" }, ...Array.from({ length: SLEIGH_RACES }, (_, i) => h("span", { class: "xm-dot" + (i < save.xmasRaces ? " on" : "") }))),
      h("div", { class: "note", text: `${save.xmasRaces} OF ${SLEIGH_RACES} CHRISTMAS RACES · ${SLEIGH_RACES - save.xmasRaces} MORE AND IT'S YOURS` })) : null,
    ...levelUps.map(levelUpCard),
    race.daily ? dailyBoardSlot(race.daily, a) : null,
    nextCarCard(),
    h("div", { class: "payout" },
      h("div", { text: race.solo || race.online ? "PRIZE MONEY" : "PRIZE (SHARED GARAGE)" }),
      h("div", { class: "payout-total", text: "+" + money(pay.total + streakBonus) }),
      streakBonus ? h("div", { class: "note good", text: `${save.streak.count}-DAY STREAK BONUS +${money(streakBonus)}` }) : null,
      h("div", { class: "note", text: race.solo
        ? `${money(pay.base)} FOR ${Math.round(a.dist).toLocaleString("en-US")} M IN THE ${a.car.name.toUpperCase()} · ${money(pay.bonus)} NICHE BONUS`
        : `${money(pay.base)} RACE · ${money(pay.bonus)} NICHE BONUS` })),
    FREE_PLAY || unlimitedNow() || keepRacingShown() || race.words ? null : h("div", { class: "daily-next" },
      h("div", { text: dailyLeft(save, dday()) > 0 ? "TODAY'S DAILY RACE IS STILL WAITING" : `NEW DAILY RACE IN ${timeLeft()}` }),
      h("button", { class: "btn big unlock-cta", type: "button", text: "GO UNLIMITED — $5", onclick: () => { audio.sfx.click(); openPaywall("used"); } })),
    curveSlot(a),
    h("div", { class: "log" },
      // a row per prompt either player answered (in a 1v1 one may have needed more prompts than the other)
      ...race.questions.slice(0, Math.max(...race.racers.map((r) => r.log.length))).map((qq, i) => rarityPeek(h("div", { class: "log-row" },
        h("div", { class: "log-q", text: `${i + 1}. ${withArticle(displayPrompt(qq.q)).toUpperCase()}` }),
        ...race.racers.map((r, pi) => !r.log[i] ? h("div", { class: `log-a p${pi + 1}` }, h("span", { class: "log-text", text: "—" })) : h("div", { class: `log-a p${pi + 1}` },
          h("span", { class: "log-text", text: r.log[i].answer.toUpperCase() }),
          race.crazy && isJackpot(r.log[i]) ? h("span", { class: "badge t5", text: "JACKPOT" }) : tierBadge(r.log[i].tier, "span", true),
          reportLink(qq.q, r.log[i]),
          rarityRoad(r, r.log[i], { whenSeen: true })))), qq, a.log[i]))),
  ].filter(Boolean));
  const paid = canRace(me(), dayKey(), { mode: race.solo ? "solo" : "versus", deck: save.deck });
  const dailyNext = race.daily && !paid ? nextDaily(save, dday()) : 0;
  $("btn-again").textContent = dailyNext ? `DAILY RACE ${dailyNext}` : !paid ? "KEEP RACING — $5" : !race.solo ? "PLAY AGAIN" : `RACE #${(racesRun() + 1).toLocaleString("en-US")}`;
  $("btn-again").disabled = false;
  $("btn-redo").textContent = paid ? "REDO THIS RACE" : "REDO — $5";
  if (race.themed && THEMED[race.themed].event) {
    const own = ownsMode(race.themed), open = modeOpen(race.themed);
    $("btn-again").textContent = own ? "▶ NEXT CHRISTMAS RACE" : !open ? "CHRISTMAS IS OVER" : "MORE CHRISTMAS RACES — UNLIMITED";
    $("btn-again").disabled = !own && !open;
    $("btn-redo").textContent = "REDO THIS RACE";
  } else if (race.themed) { // a themed mode: its own $5 unlock, not UNLIMITED
    const own = ownsMode(race.themed), nm = THEMED[race.themed].name;
    $("btn-again").textContent = own ? "▶ NEXT " + nm : `UNLOCK ${nm} — $5`;
    $("btn-redo").textContent = own ? "REDO THIS RACE" : "REDO — UNLOCK FIRST";
  }
  $("btn-results-board").classList.toggle("hidden", !race.daily);
  // online: "again" goes back to the online screen; "redo" becomes REMATCH with the same friend
  if (race.online) {
    $("btn-again").textContent = "NEW ONLINE RACE"; $("btn-again").disabled = false;
    const o = race.online;
    rematch = { code: o.code, token: o.token, seat: o.seat, deck: o.deck, name: o.players[o.seat]?.name || "RACER",
      friend: (o.players[1 - o.seat]?.name || "FRIEND").toUpperCase(), prompts: race.questions.map((q) => q.q), asked: false, ask: false, next: null, crazy: race.crazy, equal: !!race.setup.equal };
    drawRematch();
  } else { rematch = null; $("btn-redo").disabled = false; }
  show("results");
  if (questJustDone.length) { const done = questJustDone; setTimeout(() => { if (current !== "race") questToast(done); }, sleighNow ? 7000 : 2400); }
  if (sleighNow) setTimeout(() => revealCar(SLEIGH, [], "★ CHRISTMAS '26 · YOU EARNED IT ★"), 900);
  if (archiveJustUnlocked) { // every CLASSIC prompt raced: the RACE ARCHIVE opens
    archiveJustUnlocked = false;
    setTimeout(() => { overlay("EVERY RACE DONE! RACE ARCHIVE UNLOCKED", "ok"); audio.sfx.win(); scene.confetti?.(); setTimeout(() => overlay(""), 3200); }, 900);
  }
  if (rematch) rematchPoll(rematch);
}

// ---------- wiring ----------
// One BACK per screen, at the top (long screens had it only at the very bottom). The tab bar's own
// screens (MODES, GARAGE, PROGRESS and its four pages, ME) need none: the tab bar is right there.
const TAB_ROOTS = new Set(["s-modes", "s-garage", "s-quests", "s-board", "s-passport", "s-friends", "s-account"]);
// PROGRESS is one place with four pages: the leaderboard, quests, the passport and friends
for (const [id, page] of [["s-board", "board"], ["s-quests", "quests"], ["s-passport", "passport"], ["s-friends", "friends"]]) {
  $(id).prepend(h("div", { class: "subnav", role: "group", "aria-label": "Progress pages" }, ...[["board", "RANKS"], ["quests", "QUESTS"], ["passport", "PASSPORT"], ["friends", "FRIENDS"]]
    .map(([go, label]) => h("button", { class: "subnav-btn", type: "button", "data-go": go, text: label, ...(go === page ? { "aria-current": "page" } : {}) }))));
}
for (const sec of document.querySelectorAll(".screen")) {
  if (["s-title", "s-race", "s-results"].includes(sec.id)) continue;
  const backs = [...sec.querySelectorAll("button[data-go]")].filter((b) => /^\s*BACK\s*$/.test(b.textContent));
  if (!backs.length) continue;
  backs.forEach((b) => b.classList.add("bottom-back"));
  if (!TAB_ROOTS.has(sec.id)) sec.prepend(h("button", { class: "btn small top-back", type: "button", "data-go": backs[backs.length - 1].dataset.go, text: "◀ BACK" }));
}
// Browsers only allow sound after the first tap or key press.
const firstTouch = () => audio.unlock();
document.addEventListener("pointerdown", firstTouch);
document.addEventListener("keydown", firstTouch);

document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (go) { audio.sfx.click(); overlay(""); show(go.dataset.go); }
});
$("btn-home").addEventListener("click", () => { overlay(""); show("title"); });
$("ico-sound").addEventListener("click", () => $("btn-sound").click());
// UNLIMITED on the home screen (for players without it): the Free vs Unlimited page
$("btn-unl").addEventListener("click", () => { audio.sfx.click(); openPaywall("home"); });
// the menu, top left on the home screen
{
  const btn = $("btn-menu"), menu = $("home-menu");
  const setMenu = (open) => { menu.classList.toggle("hidden", !open); btn.setAttribute("aria-expanded", String(open)); };
  btn.addEventListener("click", (e) => { e.stopPropagation(); audio.sfx.click(); setMenu(menu.classList.contains("hidden")); });
  document.addEventListener("click", (e) => { if (!menu.classList.contains("hidden") && (!menu.contains(e.target) || e.target.closest("button"))) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.classList.contains("hidden")) { setMenu(false); btn.focus(); } });
}
// QUICK RACE: straight into the next race, in the mode and rules last used (settings are one link away)
$("btn-1p").addEventListener("click", () => {
  // no free race of this kind left, but today's daily race is still waiting: that's the free race, so play it
  const n = nextDaily(save, dday());
  if (!canRace(me(), dayKey(), { mode: "solo", deck: save.deck }) && n) return launchFromLine({ mode: "solo", daily: n });
  launchFromLine({ mode: "solo", crazy: !!save.crazy });
});
for (const b of document.querySelectorAll('#btn-2p, [data-act="2p"]')) b.addEventListener("click", () => { audio.sfx.click(); versusDeck = null; show("versus"); });
for (const b of document.querySelectorAll('#btn-online, [data-act="online"]')) b.addEventListener("click", () => { audio.sfx.click(); show("online"); });
$("btn-results-garage").addEventListener("click", () => { audio.sfx.click(); show("garage"); });
// the daily race counts as played once it starts, so quitting it takes a second tap
let quitArmed = 0;
const dailyRunning = () => current === "race" && !!race?.daily;
$("btn-quit").addEventListener("click", () => {
  const btn = $("btn-quit");
  if (dailyRunning() && !quitArmed) {
    audio.sfx.click();
    btn.textContent = "SURE?";
    const fb = $("feedback");
    fb.textContent = "QUIT NOW AND TODAY'S FREE RACE IS USED UP. TAP SURE? TO QUIT.";
    fb.className = "feedback bad";
    quitArmed = setTimeout(() => { quitArmed = 0; btn.textContent = "QUIT"; }, 4000);
    return;
  }
  clearTimeout(quitArmed); quitArmed = 0; btn.textContent = "QUIT";
  audio.sfx.deny(); overlay(""); if (save.dailyRun) { delete save.dailyRun; persist(); } show("title");
});
$("btn-again").addEventListener("click", () => {
  audio.sfx.click();
  if (rematch) { clearTimeout(rematch.poll); rematch = null; online = null; return show("online"); }
  if (!lastSetup) return;
  const next = lastSetup.daily && !unlimitedNow() && !FREE_PLAY ? nextDaily(save, dday()) : 0;
  // a new race picks new prompts: drop the last race's picks (and its RACE ARCHIVE replay number)
  startRace(next ? { mode: "solo", daily: next } : { ...lastSetup, daily: 0, redo: false, replay: 0, v2questions: null });
});
$("btn-redo").addEventListener("click", () => {
  if (rematch) return rematchGo();
  audio.sfx.click(); if (lastSetup) startRace({ ...lastSetup, redo: true });
});
$("btn-start-1p").addEventListener("click", () => { audio.sfx.click(); startRace({ mode: "solo", crazy: !!save.crazy }); });
$("btn-start-2p").addEventListener("click", () => {
  audio.sfx.click();
  const clean = (id, fallback) => ($(id).value.trim().toUpperCase().slice(0, 10) || fallback);
  startRace({ mode: "versus", names: [clean("name-p1", "P1"), clean("name-p2", "P2")], cars: [versus.p1, versus.p2], crazy: !!save.crazy, equal: !!save.equalCars, ...(versusDeck ? { deck: versusDeck } : {}) });
});
function toggleSound() {
  save.muted = !save.muted;
  persist();
  audio.setMuted(save.muted);
  if (!save.muted) { audio.unlock(); audio.sfx.click(); }
  renderSound();
}
$("btn-sound").addEventListener("click", toggleSound);
$("me-sound").addEventListener("click", () => { toggleSound(); renderMe(); });
$("me-xmas").addEventListener("click", () => { audio.sfx.click(); toggleXmasLook(); renderMe(); });
// the CHRISTMAS LOOK switched: a fresh road (snowy or not) and the title car parked on it again
window.addEventListener("seasonchange", () => {
  setFestive(xmasLookOn());
  chaseScene.resetWorld();
  if (current === "title") attract();
});
for (const b of document.querySelectorAll("#tabbar .tab")) b.addEventListener("click", () => { audio.sfx.click(); overlay(""); show(b.dataset.tab); });
$("btn-sound-race").addEventListener("click", toggleSound);
// refresh the "next free run" countdown on the title screen
setInterval(() => {
  if (account?.trialEndsAt && Date.now() > account.trialEndsAt && !account.trialChecked) { account.trialChecked = true; refreshAccount(); }
  syncSeason(); // a page left open past the end of the season goes back to the normal look by itself
  if (current === "title") renderDaily();
}, 30000);

audio.setMuted(save.muted);
renderSound();
renderCash(false);
renderLegend();
// back from Google or Apple sign-in: to the screen the player left from, or the log-in screen with the problem
const signInReturn = location.hash.match(/^#(signed-in|signin-error=(.*))$/);
if (signInReturn) history.replaceState(null, "", location.pathname + location.search);
let after = null;
try { after = sessionStorage.getItem("vroom.after"); sessionStorage.removeItem("vroom.after"); } catch {}
if (signInReturn?.[2] !== undefined) {
  try { signInError = decodeURIComponent(signInReturn[2]).slice(0, 120); } catch { signInError = "Sign-in didn't work. Try again."; }
  show("account");
} else show(signInReturn && ["paywall", "account", "online", "friends"].includes(after) ? after : linkCode ? "online" : friendLink ? "friends" : "title"); // a race link opens the join screen, a friend link the friends screen
// back from buying a premium car: confirm it with the server, then the account brings it to the garage
const carSession = new URLSearchParams(location.search).get("car_session");
const modeSession = new URLSearchParams(location.search).get("mode_session");
if (modeSession) {
  // back from buying a game mode: confirm it, then open the mode
  history.replaceState(null, "", location.pathname);
  api("mode-verify?session_id=" + encodeURIComponent(modeSession)).then(async ({ body }) => {
    await refreshAccount();
    if (body.paid && THEMED[body.mode]) { overlay(THEMED[body.mode].name + " UNLOCKED!", "ok"); audio.sfx.win(); scene.confetti(); setTimeout(() => overlay(""), 2200); show(THEMED[body.mode].screen); }
    else { overlay((body.error || "Payment not confirmed yet. It'll appear once it goes through.").toUpperCase(), "small"); setTimeout(() => overlay(""), 3000); }
  }).catch(() => refreshAccount());
} else if (carSession) {
  history.replaceState(null, "", location.pathname);
  api("car-verify?session_id=" + encodeURIComponent(carSession)).then(({ body }) => {
    if (!body.paid) { overlay((body.error || "Payment not confirmed yet. It'll appear once it goes through.").toUpperCase(), "small"); setTimeout(() => overlay(""), 3000); }
    refreshAccount();
  }).catch(() => refreshAccount());
} else refreshAccount();
// progress brought back from the server copy: redraw with it
restoring.then((ok) => { if (ok && current !== "race") { renderCash(); show(current); } });


// ---------- QUESTS (js/quests.js): daily, Christmas and milestone goals, on the QUESTS tab ----------
let questJustDone = [];
var questsReady = true; // (var: show() can run before this line, and then skips the quest dot)
function questOpts() { return { unlimited: unlimitedNow() || !!account?.admin, xmas: modeOpen("xmas") }; }
function quests() { return questState(save, dday(), questOpts()); }
function shownMilestones(q) { return QUEST_MILESTONES.filter((m) => !m.xmas || modeOpen("xmas") || q.claimed.includes(m.id)); }
function liveQuests(q) {
  return [...q.daily.map((id) => DAILY.find((d) => d.id === id)).filter(Boolean), ...(modeOpen("xmas") ? XMAS : []), ...shownMilestones(q)];
}
// events in: ev -> count. Returns the quests that just got done.
function questEvents(ev, save_ = true) {
  const q = quests();
  const done = addEvents(q, ev, { xmasOn: modeOpen("xmas") });
  if (save_) persist();
  questDot();
  return done;
}
// "QUEST DONE" on top of whatever is on screen (its own layer: the race stage sits behind the menus).
// Tapping it opens the QUESTS tab (except mid-race, where leaving would throw the race away).
let questToastTimer = 0;
function questToast(done) {
  if (!done?.length) return;
  const t = $("quest-toast");
  const go = () => {
    clearTimeout(questToastTimer);
    t.classList.remove("in", "out"); t.classList.add("hidden");
    if (current === "race") return;
    audio.sfx.click(); overlay(""); show("quests");
  };
  t.replaceChildren(h("button", { class: "qt-btn", type: "button", onclick: go },
    h("span", { class: "qt-kicker", text: done.length > 1 ? `${done.length} QUESTS DONE!` : "QUEST DONE!" }),
    h("span", { class: "qt-text", text: done[0].text.toUpperCase() + (done.length > 1 ? ` +${done.length - 1} MORE` : "") }),
    h("span", { class: "qt-hint", text: "TAP TO CLAIM ON THE QUESTS TAB" })));
  t.classList.remove("hidden", "out"); void t.offsetWidth; t.classList.add("in");
  clearTimeout(questToastTimer);
  questToastTimer = setTimeout(() => { t.classList.remove("in"); t.classList.add("out"); questToastTimer = setTimeout(() => t.classList.add("hidden"), 300); }, 4200);
}
function questDot() {
  if (!questsReady) return;
  const q = quests();
  const ready = liveQuests(q).some((x) => claimable(q, x, save) && !(x.unl && !questOpts().unlimited));
  questsWaiting = ready;
  progressDot();
}
function claimQuest(quest) {
  const q = quests();
  if (!claimable(q, quest, save)) return;
  q.claimed.push(quest.id);
  if (quest.cash) { save.cash += quest.cash; renderCash(true); audio.sfx.cash(); overlay("+" + money(quest.cash), "ok"); setTimeout(() => overlay(""), 1400); }
  if (quest.badge) save.badges = [...new Set([...(save.badges || []), quest.badge])];
  persist();
  if (quest.presents) givePresents(quest.presents, "★ QUEST REWARD ★");
  renderQuests();
  questDot();
}
const rewardText = (x) => [x.cash ? money(x.cash) : null, x.presents ? `${x.presents} PRESENT${x.presents > 1 ? "S" : ""}` : null, x.badge ? `"${x.badge}" BADGE` : null].filter(Boolean).join(" + ");
function questCard(q, x) {
  const p = progressOf(q, x, save), done = q.claimed.includes(x.id), ready = !done && p >= x.n;
  const locked = x.unl && !questOpts().unlimited;
  const fill = h("span", { class: "q-fill" });
  fill.style.width = Math.round((p / x.n) * 100) + "%";
  const el = h("div", { class: "quest" + (done ? " done" : ready ? " ready" : "") + (locked ? " locked" : "") },
    h("div", { class: "q-text", text: x.text }),
    h("div", { class: "q-bar" }, fill),
    h("div", { class: "q-foot" },
      h("span", { class: "q-n", text: `${p.toLocaleString("en-US")} / ${x.n.toLocaleString("en-US")}` }),
      h("span", { class: "q-reward", text: rewardText(x) }),
      done ? h("span", { class: "q-claimed", text: "✓ CLAIMED" })
        : locked ? h("button", { class: "btn small q-claim", type: "button", text: "UNLIMITED", onclick: () => { audio.sfx.click(); openPaywall("event"); } })
          : ready ? h("button", { class: "btn small buy q-claim", type: "button", text: "CLAIM", onclick: () => claimQuest(x) }) : null));
  return el;
}
function renderQuests() {
  const box = $("quests-list");
  if (!box) return;
  const q = quests();
  box.textContent = "";
  box.append(h("h3", { class: "class-title q-head", text: `DAILY QUESTS · NEW IN ${timeLeft()}` }), ...q.daily.map((id) => DAILY.find((d) => d.id === id)).filter(Boolean).map((x) => questCard(q, x)));
  if (modeOpen("xmas")) {
    const ends = new Date(THEMED.xmas.ends - 86400000).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
    box.append(h("h3", { class: "class-title q-head xm", text: `★ CHRISTMAS QUESTS · UNTIL ${ends}` }),
      h("p", { class: "note", text: "Presents can hold cash or, rarely, a Christmas car you can only get from Santa. Santa also flies over now and then: tap his present before it melts." }),
      ...XMAS.map((x) => questCard(q, x)));
  }
  const badges = save.badges || [];
  box.append(h("h3", { class: "class-title q-head", text: "MILESTONES" }),
    badges.length ? h("div", { class: "q-badges" }, ...badges.map((b) => h("span", { class: "q-badge", text: "★ " + b }))) : h("p", { class: "note", text: "Big one-time goals. Each one earns a badge." }),
    ...shownMilestones(q).map((x) => questCard(q, x)));
}

// ---------- SANTA'S PRESENTS (the Christmas event): Santa flies over, anywhere in the game ----------
// About every 3 minutes of play (twice as often with Unlimited), up to 10 a day (20 with Unlimited).
// A present holds cash, mostly small, sometimes $10,000, very rarely $50,000, or (about 1 in 25) one of
// the Christmas cars only presents give, while there's one you haven't got.
const SANTA_KEY = SAVE_KEY + ".santa";
let santaClock = (() => { try { return JSON.parse(localStorage.getItem(SANTA_KEY) || "{}") || {}; } catch { return {}; } })();
const DROP_CARS = EVENT_CARS.filter((c) => c.drop);
function santaToday() {
  const d = dday();
  if (!save.santa || typeof save.santa !== "object") save.santa = { opened: 0 };
  if (save.santa.day !== d) { save.santa.day = d; save.santa.n = 0; }
  return save.santa;
}
const santaCap = () => (unlimitedNow() ? 20 : 10);
let presentBusy = false;
const santaBlocked = () => current === "race" || current === "paywall" || presentBusy || document.body.classList.contains("finale-on") || document.body.classList.contains("launching")
  || !!document.querySelector(".car-reveal, .gift-pop, .present-pop, .santa-present, .santa-sky, #pp-viewer");
setInterval(() => {
  if (!modeOpen("xmas") || document.hidden || santaBlocked()) return;
  const st = santaToday();
  if (st.n >= santaCap()) return;
  if (!santaClock.next) santaClock.next = st.opened || st.n ? 150 + Math.random() * 90 : 45; // the very first one comes soon
  santaClock.acc = (santaClock.acc || 0) + (unlimitedNow() ? 2 : 1);
  if (santaClock.acc >= santaClock.next) {
    santaClock = { acc: 0, next: 150 + Math.random() * 90 };
    st.n++;
    persist();
    santaFly();
  }
  try { localStorage.setItem(SANTA_KEY, JSON.stringify(santaClock)); } catch { /* private mode */ }
}, 1000);
function santaFly() {
  const bells = () => [1568, 2093, 1760, 2349].forEach((f, i) => setTimeout(() => audio.sfx.tick?.(), i * 110));
  bells();
  const tabs = getComputedStyle(document.querySelector(".tabbar")).display !== "none";
  flyover(spriteCanvas(SLEIGH, 2), {
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    bottom: tabs ? (document.querySelector(".tabbar").offsetHeight || 64) + 24 : 30,
    onDrop: () => { if (current !== "race") audio.sfx.whoosh?.(2); },
    away: () => current === "race",
    onCatch: () => { audio.sfx.click(); givePresents(1, "★ A PRESENT FROM SANTA ★"); },
  });
}
let testPrize = null; // (local testing only: the next present's contents)
function presentPrize() {
  if (testPrize) { const p = testPrize; testPrize = null; return p; }
  const left = DROP_CARS.filter((c) => !save.owned.includes(c.id));
  if (left.length && Math.random() < 1 / 25) return { car: left[Math.floor(Math.random() * left.length)] };
  const r = Math.random();
  if (r < 0.02) return { cash: 50000, jackpot: true };
  if (r < 0.17) return { cash: 10000 };
  return { cash: 500 + Math.floor(Math.random() * 26) * 100 };
}
const presentQueue = [];
function givePresents(n, kicker) { for (let k = 0; k < n; k++) presentQueue.push(kicker); nextPresent(); }
function nextPresent() {
  if (presentBusy || !presentQueue.length) return;
  presentBusy = true;
  const kicker = presentQueue.shift();
  const gift = h("div", { class: "pr-gift" }, presentCanvas(["#c8202a", "#1f8a4c", "#2a5bd6", "#7a2fb5"][Math.floor(Math.random() * 4)], "#ffd23a", 7));
  const prize = h("div", { class: "pr-prize" });
  const done = () => { pop.remove(); presentBusy = false; setTimeout(nextPresent, 250); };
  const btn = h("button", { class: "btn big", type: "button", text: "OPEN IT", onclick: () => open() });
  const pop = h("div", { class: "present-pop", role: "dialog", "aria-modal": "true", "aria-label": "A present" },
    h("div", { class: "pr-box" }, h("div", { class: "pr-kicker", text: kicker }), gift, prize, btn,
      presentQueue.length ? h("div", { class: "note", text: `+${presentQueue.length} MORE TO OPEN` }) : null));
  let opened = false;
  function open() {
    if (opened) return done();
    opened = true;
    const p = presentPrize();
    santaToday().opened = (save.santa.opened || 0) + 1;
    questToast(questEvents({ present: 1 }, false));
    gift.classList.add("shake");
    btn.disabled = true;
    audio.sfx.drumroll?.(0.6, p.car ? 5 : p.jackpot ? 5 : 3);
    if (p.car) save.owned.push(p.car.id);
    else save.cash += p.cash;
    persist();
    setTimeout(() => {
      gift.classList.remove("shake"); gift.classList.add("open");
      if (p.car) { pop.remove(); revealCar(p.car, [], "★ FROM SANTA'S SACK ★"); const wait = setInterval(() => { if (!document.querySelector(".car-reveal")) { clearInterval(wait); presentBusy = false; nextPresent(); } }, 400); return; }
      prize.append(...[h("div", { class: "pr-cash" + (p.jackpot ? " jackpot" : ""), text: "+" + money(p.cash) }), p.jackpot ? h("div", { class: "pr-jackpot", text: "JACKPOT!" }) : p.cash >= 10000 ? h("div", { class: "pr-jackpot small", text: "BIG ONE!" }) : null].filter(Boolean));
      renderCash(true); audio.sfx.cash(); if (p.cash >= 10000) { audio.sfx.win(); scene.confetti?.(); }
      btn.disabled = false; btn.textContent = presentQueue.length ? "NEXT PRESENT" : "NICE!";
    }, 650);
  }
  pop.addEventListener("click", (e) => { if (e.target === pop && opened && !btn.disabled) done(); });
  document.body.append(pop);
  audio.sfx.ding?.();
  btn.focus();
}
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__vroomTest = { santaFly, givePresents, quests, nextPrize: (p) => { testPrize = p.car ? { car: carById(p.car) } : p; } };
questDot();

// a themed mode's music builds as the answers come: rarer answers add more of the band; a stall knocks it back
function musicBuild(tier) {
  if (!audio.music.playing) return;
  const l = audio.music.lvl;
  audio.music.level(tier >= 5 ? 4 : tier ? l + [0, 0.5, 0.75, 1, 1.5][tier] : l - 0.75);
}

// Pure game rules: answer judging, rarity tiers and payouts. No DOM in here.
import { mergeCards } from "./cardrop/cards.js";

export const TIERS = [
  { id: 0, name: "STALLED", short: "STALL", rarity: "NOT ON THE LIST", metres: 0, blurb: "Not on the list. The engine coughs." },
  { id: 1, name: "TRAFFIC JAM", short: "TRAFFIC", rarity: "COMMON", metres: 120, blurb: "Everybody says that one." },
  { id: 2, name: "CRUISING", short: "CRUISING", rarity: "UNCOMMON", metres: 280, blurb: "Solid, but you've got company." },
  { id: 3, name: "FAST LANE", short: "FAST LANE", rarity: "RARE", metres: 480, blurb: "Not many think of that." },
  { id: 4, name: "TURBO", short: "TURBO", rarity: "ULTRA RARE", metres: 720, blurb: "Now that's niche." },
  { id: 5, name: "ONE IN A VROOMILLION", short: "VROOMILLION", rarity: "LEGENDARY", metres: 1000, blurb: "Almost nobody alive says that." },
];

// Where a race ends up: its total distance decides, and the car decides how far it CAN go.
// Each destination needs a car of at least its class (cls): a beater can't reach the Moon however
// well you answer. Car power multiplies distance (x1 for the Rustbucket up to x5+ for class X), so the
// better your car, the further the same answers take you.
export const CLASS_ORDER = ["D", "C", "B", "A", "S", "X"];
export const classRank = (cls) => Math.max(0, CLASS_ORDER.indexOf(cls));
export const DESTINATIONS = [
  { id: "scrapyard", name: "THE SCRAPYARD", min: 0, cls: "D", blurb: "Rust, tyres and a dog that won't stop barking." },
  { id: "town", name: "SLEEPY TOWN", min: 1500, cls: "D", blurb: "One traffic light, and it's always green." },
  { id: "beach", name: "BEACH BOARDWALK", min: 3000, cls: "D", blurb: "Sun, sand and ice cream on the dashboard." },
  { id: "city", name: "BIG CITY", min: 5000, cls: "C", blurb: "Bright lights, tall towers, nowhere to park." },
  { id: "monaco", name: "MONACO HARBOUR", min: 8000, cls: "B", blurb: "Yachts, a casino and a very expensive coffee." },
  { id: "summit", name: "MOUNTAIN SUMMIT", min: 12000, cls: "A", blurb: "Top of the world. Mind the hairpins." },
  { id: "volcano", name: "THE VOLCANO", min: 17000, cls: "A", blurb: "Hot tarmac. Very, very hot tarmac." },
  { id: "moon", name: "THE MOON", min: 24000, cls: "S", blurb: "One small drive for a car, one giant lap for car-kind." },
  { id: "vroomcity", name: "VROOMILLION CITY", min: 32000, cls: "X", exclusive: true, blurb: "Streets of gold. Hardly anyone ever gets here." },
];
const canReach = (d, car) => !car || classRank(car.cls) >= classRank(d.cls);
// the furthest destination this distance reaches in this car
export const destinationFor = (metres, car = null) =>
  DESTINATIONS.reduce((best, d) => (metres >= d.min && canReach(d, car) ? d : best), DESTINATIONS[0]);
// the first destination the distance was enough for but the car wasn't (or null)
export const blockedBy = (metres, car) => DESTINATIONS.find((d) => metres >= d.min && !canReach(d, car)) || null;
// the furthest place a car can ever go
export const carReach = (car) => [...DESTINATIONS].reverse().find((d) => canReach(d, car));
export const EXCLUSIVE_CAR = "vroomillionaire";

// ---- the race to the finish line ----
// Every race has a finish line. A track's length is set so an average car of its class needs about
// TRACK_PROMPTS answers of about AVG_ANSWER_M (before power) to get there. Your result is how many prompts
// you needed (a SKIP counts as one), with the race clock breaking ties. Run out of clock or prompts first
// and it's DID NOT FINISH.
export const TRACK_PROMPTS = 6;
export const AVG_ANSWER_M = 400;
export const RACE_SECONDS = 180;
export const MAX_PROMPTS = 12;
export const TRACK_LENGTH = { D: 2800, C: 4100, B: 5800, A: 7700, S: 9700, X: 12100 };
export const DAILY_LENGTH = TRACK_PROMPTS * AVG_ANSWER_M; // the daily race (and EQUAL CARS): everyone at x1
// Two tracks a class. zone: the scenery in chase.js.
export const TRACKS = [
  { id: "scrapyard", name: "THE SCRAPYARD", cls: "D", zone: "scrap", blurb: "Rust, tyres and a dog that won't stop barking." },
  { id: "town", name: "SLEEPY TOWN", cls: "D", zone: "town", blurb: "One traffic light, and it's always green." },
  { id: "beach", name: "BEACH BOARDWALK", cls: "C", zone: "beach", blurb: "Sun, sand and ice cream on the dashboard." },
  { id: "city", name: "BIG CITY", cls: "C", zone: "city", blurb: "Bright lights, tall towers, nowhere to park." },
  { id: "monaco", name: "MONACO HARBOUR", cls: "B", zone: "monaco", blurb: "Yachts, a casino and a very expensive coffee." },
  { id: "canyon", name: "DESERT CANYON", cls: "B", zone: "desert", blurb: "Red rock, tumbleweed and not a petrol station for miles." },
  { id: "summit", name: "MOUNTAIN SUMMIT", cls: "A", zone: "summit", blurb: "Top of the world. Mind the hairpins." },
  { id: "volcano", name: "THE VOLCANO", cls: "A", zone: "volcano", blurb: "Hot tarmac. Very, very hot tarmac." },
  { id: "moon", name: "THE MOON", cls: "S", zone: "moon", blurb: "One small drive for a car, one giant lap for car-kind." },
  { id: "skyway", name: "NEON SKYWAY", cls: "S", zone: "neon", blurb: "A motorway in the clouds, lit up like an arcade." },
  { id: "comet", name: "COMET HIGHWAY", cls: "X", zone: "moon", blurb: "A road across the stars. Don't look down." },
  { id: "vroomcity", name: "VROOMILLION CITY", cls: "X", zone: "gold", exclusive: true, blurb: "Streets of gold. Hardly anyone ever gets here." },
];
export const trackById = (id) => TRACKS.find((t) => t.id === id) || null;
// the tracks a car can race: its own class and every class below
export const tracksFor = (car) => TRACKS.filter((t) => classRank(t.cls) <= classRank(car?.cls || "D"));
// The most power a car races with on a track: the best car of that class, fully levelled (class X: THE
// VROOMILLIONAIRE at level 10). Keeps lower tracks fair, and caps the gift cars unless an admin uncaps them.
const CLASS_TOP = { D: 1.3, C: 1.95, B: 2.7, A: 3.5, S: 4.4, X: 6.0 };
export const powerCap = (cls) => CLASS_TOP[cls] * 1.225;
export function racePower(car, track, { uncapped = false } = {}) {
  if (!track) return car.power;
  if (car.giftOnly && uncapped) return car.power;
  if (car.cls === track.cls && !car.giftOnly) return car.power;
  return Math.min(car.power, powerCap(track.cls));
}
// The track a race is on, with its finish line (length) and whether everyone races at x1 (equal).
// daily: a new track look each day, everyone at x1. equal: a 1v1 with EQUAL CARS. themed: the mode's own
// scene, as long as the car's class track. Otherwise the chosen track if the car can race it (VROOMILLION
// CITY only once cityOpen), else the first track of the best car's class.
const OPEN_TRACKS = TRACKS.filter((t) => !t.exclusive);
const dayIndex = (day) => Math.floor(Date.parse(day + "T00:00:00Z") / 86400000);
export function raceTrackFor({ daily = false, themed = false, equal = false, cars = [], chosen = null, day = "2026-01-01", cityOpen = false } = {}) {
  const best = cars.reduce((a, c) => (classRank(c?.cls || "D") > classRank(a) ? c.cls : a), "D");
  const home = OPEN_TRACKS.find((t) => t.cls === best);
  if (daily) {
    const n = OPEN_TRACKS.length;
    return { ...OPEN_TRACKS[((dayIndex(day) % n) + n) % n], length: DAILY_LENGTH, equal: true };
  }
  if (equal) return { ...home, length: DAILY_LENGTH, equal: true };
  if (themed) return { id: null, name: "", cls: best, zone: null, length: TRACK_LENGTH[best], equal: false };
  const pick = trackById(chosen);
  const ok = pick && cars.length === 1 && classRank(pick.cls) <= classRank(best) && (!pick.exclusive || cityOpen);
  const t = ok ? pick : home;
  return { ...t, length: TRACK_LENGTH[t.cls], equal: false };
}
// VROOMILLION CITY opens once both class S tracks have GOLD (tracks: save.tracks, a page per track)
export const cityOpen = (tracks) => TRACKS.filter((t) => t.cls === "S").every((t) => tracks?.[t.id]?.medal === "gold");
// ---- scaling the race to the car ----
// TRACK_LENGTH is worked out for the AVERAGE car of a class (its mid power, TRACK_LENGTH / DAILY_LENGTH) and an
// average answer, so it comes to about TRACK_PROMPTS prompts. A fully levelled best-in-class car is up to x1.46
// that, and a skilled player's answers are worth well over AVG_ANSWER_M, so the line used to come in 2 or 3
// prompts. Two small rules keep a strong car honest (neither touches the daily race, EQUAL CARS or a car
// at or below its class's mid power):
//   1. the finish line stretches with the power the car races at: length x (power / class mid power) ^ SCALE_EXP
//      (SCALE_EXP < 1, so a stronger car still needs fewer prompts than a weaker one; the line only absorbs part of it)
//   2. one answer can carry a car at most MAX_LEG of the track, so no race ends in fewer than 1 / MAX_LEG prompts
export const SCALE_EXP = 0.6;
export const MAX_LEG = 0.4;
export const classMidPower = (cls) => TRACK_LENGTH[cls] / DAILY_LENGTH;
export const lengthFactor = (cls, power) => Math.max(1, Math.pow(power / classMidPower(cls), SCALE_EXP));
// The track with its length scaled to the strongest car racing it (powers: what each racer races with, from
// racePower). A race at x1 (equal) and an UNLIMITED car keep their line.
export function scaleTrack(track, powers) {
  if (!track || track.equal || !track.length) return track;
  const best = Math.max(0, ...powers.filter((p) => Number.isFinite(p)));
  const f = lengthFactor(track.cls, best);
  return f > 1 ? { ...track, length: Math.round((track.length * f) / 50) * 50, scale: Math.round(f * 100) / 100 } : track;
}
// the most one answer can add on this track
export const legCap = (track) => (!track || track.equal ? Infinity : Math.round(track.length * MAX_LEG));
export const raceResult = ({ dist, length, prompts, ms }) => ({ finished: dist >= length, prompts, ms: Math.round(ms), dist: Math.round(dist), length });
// best first: finishers by prompts then clock, then DNFs by how far they got
export function compareResults(a, b) {
  if (a.finished !== b.finished) return a.finished ? -1 : 1;
  if (a.finished) return a.prompts - b.prompts || a.ms - b.ms;
  return b.dist - a.dist || a.ms - b.ms;
}
export const MEDALS = [["gold", 4], ["silver", 5], ["bronze", 6]];
export const medalFor = (r) => (r?.finished ? (MEDALS.find(([, n]) => r.prompts <= n) || [null])[0] : null);
// A track's passport page: stamped on its first finish, keeping the best result and its medal
// (tracks: save.tracks, { [trackId]: { prompts, ms, medal } })
export function recordTrack(tracks, id, result) {
  if (!result?.finished) return tracks;
  const old = tracks?.[id];
  const better = !old || compareResults({ ...result }, { finished: true, prompts: old.prompts, ms: old.ms }) < 0;
  return better ? { ...(tracks || {}), [id]: { prompts: result.prompts, ms: result.ms, medal: medalFor(result) } } : tracks;
}
// The passport's RECORDS page (save.records): your best finish (fewest prompts, then clock) and fastest
// finish on any track, your best daily race, your rarest answer ever, and races finished and not.
// race: { result, track (a track id) | daily (its day), crazy, log: [{ q, answer, tier }] }. A CRAZY MODE
// race counts as finished or not but sets no records.
const finishOf = (r) => ({ finished: true, prompts: r.prompts, ms: r.ms });
export function updateRecords(records, { result, track = null, daily = null, crazy = false, log = [] }) {
  const out = { finishes: 0, dnfs: 0, ...(records || {}) };
  if (result.finished) out.finishes++; else out.dnfs++;
  if (crazy) return out;
  if (result.finished && daily) {
    if (!out.daily || compareResults(finishOf(result), finishOf(out.daily)) < 0) out.daily = { prompts: result.prompts, ms: result.ms, day: daily };
  } else if (result.finished && track) {
    const rec = { prompts: result.prompts, ms: result.ms, track };
    if (!out.best || compareResults(finishOf(result), finishOf(out.best)) < 0) out.best = rec;
    if (!out.fastest || result.ms < out.fastest.ms) out.fastest = rec;
  }
  for (const row of log) if (row.tier > 0 && row.answer && (!out.rarest || row.tier > out.rarest.tier)) out.rarest = { q: row.q, answer: row.answer, tier: row.tier };
  return out;
}
function mergeRecords(a = {}, b = {}) {
  const pick = (x, y, better) => (!x ? y : !y ? x : better(x, y) ? x : y);
  const fewer = (x, y) => compareResults(finishOf(x), finishOf(y)) <= 0;
  const out = { finishes: Math.max(a.finishes || 0, b.finishes || 0), dnfs: Math.max(a.dnfs || 0, b.dnfs || 0) };
  for (const [k, better] of [["best", fewer], ["daily", fewer], ["fastest", (x, y) => x.ms <= y.ms], ["rarest", (x, y) => x.tier >= y.tier]]) {
    const v = pick(a[k], b[k], better);
    if (v) out[k] = v;
  }
  return out;
}
const betterPage = (a, b) => (!a ? b : !b ? a : compareResults({ finished: true, ...a }, { finished: true, ...b }) <= 0 ? a : b);
export const clockText = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const km = (m) => (Math.max(0, m) / 1000).toFixed(1);
export const resultText = (r) => (r.finished ? `FINISHED IN ${r.prompts} · ${clockText(r.ms)}` : `DNF · ${km(r.dist)} OF ${km(r.length)} KM`);

// ---- car levels ----
// The car you drive earns XP from the distance you race in it. Levels 1 to 10: each level adds 2.5%
// power, level 5 adds an exhaust trail, level 10 gold trim, and levels 3, 6 and 9 unlock a new paint colour.
// Levels never change a car's class, so a better class is still needed to reach new places.
export const MAX_LEVEL = 10;
export const PAINT_LEVELS = [1, 3, 6, 9]; // paint 0 is the factory colour
// total XP needed to reach a level: 1,500 for level 2, about 50,000 for level 10
export const xpForLevel = (level) => (level <= 1 ? 0 : Math.round(1500 * Math.pow(level - 1, 1.6) / 100) * 100);
export function levelFor(xp) {
  let level = 1;
  while (level < MAX_LEVEL && (Number(xp) || 0) >= xpForLevel(level + 1)) level++;
  return level;
}
// the car as it races: power with its level
export function tunedCar(car, carXp) {
  const level = levelFor(carXp?.[car.id]);
  const { nitro, ...rest } = car;
  return { ...rest, level, power: Math.round(car.power * (1 + 0.025 * (level - 1)) * 100) / 100 };
}
// what a car's level shows on the road: an exhaust trail from level 5, gold trim at level 10
export const levelLooks = (level) => ({ trail: level >= 5, gold: level >= MAX_LEVEL });
// the old ENGINE / NITRO upgrades become levels (each upgrade bought is worth two levels)
export function migrateUpgrades(save) {
  if (!save.upgrades || typeof save.upgrades !== "object") return save;
  const carXp = { ...(save.carXp || {}) };
  for (const [id, ups] of Object.entries(save.upgrades)) {
    const level = Math.min(MAX_LEVEL, 1 + 2 * (Number(ups?.engine) || 0) + 2 * (Number(ups?.nitro) || 0));
    carXp[id] = Math.max(carXp[id] || 0, xpForLevel(level));
  }
  const { upgrades, ...rest } = save;
  return { ...rest, carXp };
}

export const ROUNDS = 7;
export const ANSWER_SECONDS = 25;

// ---- daily free run ----
// Local calendar day, e.g. "2026-11-17".
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function msUntilTomorrow(now = new Date()) {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return next - now;
}

// FREE PLAY: while true, everyone races as often as they like and the $5 prompts are hidden.
export const FREE_PLAY = false;

// THE DAILY RACE: one free race a day, the same prompts for everyone. Everything else (more races,
// 2P VERSUS, online, GEARHEAD, HARD MODE, redoing a race) needs Unlimited.
// save.daily = { day, done: { 1: metres } } on this device.
// Prompts come from the catalog (js/catalog, js/racepick.js): families that never repeat, seven topics a
// race, and one free daily race a day from its own pool.
export const DAILY_RACES = 1;
export const dailyDone = (save, today) => (save.daily?.day === today && save.daily.done && typeof save.daily.done === "object" ? save.daily.done : {});
export const dailyLeft = (save, today) => Math.max(0, DAILY_RACES - Object.keys(dailyDone(save, today)).length);
export const nextDaily = (save, today) => [1, 2].filter((n) => n <= DAILY_RACES).find((n) => !(n in dailyDone(save, today))) || 0;
// DECKS (the question modes): GEARHEAD ("car") and HARD MODE ("hard") are Unlimited-only, and a free player never
// gets even one race in them (no free trial, unlike WORD PLAY and the themed modes). WORD PLAY ("words") gives
// a free player exactly ONE race, claimed on the server before it starts (src/trial.js); everything after that
// is Unlimited. Kept here, not in the screens, so no button, saved setting or replay can skip it.
export const LOCKED_DECKS = ["car", "hard"];
export const TRIAL_DECKS = ["words"];
export const deckLocked = (save, deck, freePlay = FREE_PLAY) => !freePlay && !save.unlimited && LOCKED_DECKS.includes(deck);
// a deck race that has to be claimed: WORD PLAY for a player without Unlimited
export const deckNeedsClaim = (save, deck, freePlay = FREE_PLAY) => !freePlay && !save.unlimited && TRIAL_DECKS.includes(deck);

// kind: { daily: 1 } for the daily race, otherwise { mode, deck } for an Unlimited one
export const canRace = (save, today, kind = {}, freePlay = FREE_PLAY) =>
  !deckLocked(save, kind.deck, freePlay) && !deckNeedsClaim(save, kind.deck, freePlay)
  && (freePlay || !!save.unlimited || (!!kind.daily && kind.daily <= DAILY_RACES && !(kind.daily in dailyDone(save, today))));
export const markDaily = (save, today, n, metres = 0) => ({ day: today, done: { ...dailyDone(save, today), [n]: Math.round(metres) } });

// The post-race offer, in the player's own numbers: how many more races like the one they just finished it takes
// to afford a car they want (the prize that race paid, against what the car costs and the cash they have).
// null when there is nothing to say: already affordable, no prize, or so far off that a count would only discourage.
export function racesToAfford(price, cash, prize, max = 60) {
  if (!(price > cash) || !(prize > 0)) return null;
  const n = Math.ceil((price - cash) / prize);
  return n <= max ? n : null;
}

// "a" or "an" by the sound of what follows, for showing a prompt (the catalog's own wording is kept as
// it is, as an answer file's name comes from it): "an NFL team", "a US state", "a one-hit wonder".
const SAID_AS_A_WORD = new Set(["NASCAR", "UNESCO", "LEGO", "SZA", "NATO", "NASA", "FIFA", "UEFA", "OPEC", "SWAT", "SCUBA", "NERF"]);
export function article(subject) {
  const s = String(subject).trim();
  if (/^'?(8|11(?!\d)|18(?!\d)|18\d\d(?!\d))/.test(s)) return "an"; // "an '80s band", "an 8-bit game", "an 1800s painter"
  if (/^['\d]/.test(s)) return "a";
  // letters said one by one ("NFL", "F1", "X-Men", "R&B"): what the first letter's name sounds like
  const caps = s.match(/^([A-Z][A-Z0-9&]*)(?![a-z])/);
  if (caps && (caps[1].length > 1 || /^[A-Z][-\d]/.test(s)) && !SAID_AS_A_WORD.has(caps[1])) return /^[AEFHILMNORSX]/.test(s) ? "an" : "a";
  if (/^(hour|honest|honou?r|heir)/i.test(s)) return "an";
  if (/^(uni(?!n)|use|usu|ura|uri|uro|ure|uru|ute|uti|ubiq|uga|ukr|uku|unesco|uefa|eu|ewe|one\b|one-|once|ouija)/i.test(s)) return "a";
  return /^[aeiou]/i.test(s) ? "an" : "a";
}
// a whole prompt with its article put right ("Name a Adam Sandler movie" -> "Name an Adam Sandler movie")
export const withArticle = (prompt) => String(prompt).replace(/^(name) (an?) (?=\S)/i, (m, name, a, off, all) => {
  const want = article(all.slice(m.length));
  return `${name} ${a[0] === "A" ? want.toUpperCase() : want} `;
});

export function normalize(s) {
  return String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’`.]/g, "")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "")
    .replace(/\s+/g, " ");
}

// ONE IN A VROOMILLION: every prompt has exactly one, the rarest answer it accepts. The lists run most
// obvious first, so that is the last answer of the rarest list that has any. Any other answer a list had
// down as a Vroomillion is a TURBO (tier 4) instead, and a prompt with no Vroomillion list yet promotes its
// own rarest answer. Worked out here, once per answer list, so every place that reads a prompt's lists
// (judging, the results peek, the rare-answer hint) agrees and the answer files stay as they were built.
const rankedCache = new WeakMap();
export function rankedLists(lists) {
  if (!Array.isArray(lists)) return [[], [], [], [], []];
  const hit = rankedCache.get(lists);
  if (hit) return hit;
  const out = [0, 1, 2, 3, 4].map((i) => [...(lists[i] || [])]);
  let top = 4;
  while (top >= 0 && !out[top].length) top--;
  // (a prompt whose answers are all TRAFFIC has nothing rare to promote)
  if (top >= 1) {
    const one = out[top].pop();
    if (top === 4) out[3].push(...out[4]);
    out[4] = [one];
  }
  rankedCache.set(lists, out);
  return out;
}

// What an answer the live check found (not on any list) scores: its place by how widely covered it is, on the
// prompt's own scale, or the tier the admin approved it at. Never ONE IN A VROOMILLION: that is only the
// prompt's one listed answer, so an answer found online is at most TURBO.
export function onlineTier(hit) {
  if (Number.isInteger(hit.tier) && hit.tier >= 1 && hit.tier <= 4) return hit.tier; // approved on the admin screen
  const [t2, t3] = Array.isArray(hit.tiers) ? hit.tiers : [70, 25];
  return hit.n >= t2 ? 2 : hit.n >= t3 ? 3 : 4;
}
const NOT_TOP = (hit) => (hit.tier > 4 ? { ...hit, tier: 4 } : hit); // the long tail never reaches tier 5

// Map of normalized answer -> { tier (1..5), display }. If an answer appears twice,
// the more common tier wins, so a typo in the data can never over-reward.
// An answer's other names ("melon|cantaloupe|honeydew") show as the one you meant, unless it's just a
// plural, a spacing or an add-on of the first name ("grapes", "passionfruit", "kiwifruit") or a short
// abbreviation ("nyc"): then the first name shows.
const flatName = (s) => normalize(s).replace(/ /g, "");
function shownAs(form, first) {
  const a = flatName(form), b = flatName(first);
  return a === b || a.startsWith(b) || b.startsWith(a) || a.length <= 3 ? first : form;
}
export function buildIndex(question) {
  const index = new Map();
  index.strict = !!question.variant; // generated prompts must match the starting letter exactly
  index.starts = startLetters(question.base || question.q);
  // words of the prompt itself, so category words like "sauce" are only dropped where they fit
  const said = normalize((question.base || question.q).replace(/\(.*?\)/g, " ")).split(" ");
  index.cats = new Set(said.flatMap((w) => [w, w.replace(/s$/, ""), w + "s", w === "flavour" ? "flavor" : w === "flavor" ? "flavour" : w, w === "colour" ? "color" : w]));
  if (index.cats.has("dessert")) ["cake", "pie", "cookie", "biscuit"].forEach((w) => index.cats.add(w));
  if (index.cats.has("drink") || index.cats.has("cocktail")) ["drink", "cocktail"].forEach((w) => index.cats.add(w));
  rankedLists(question.a).forEach((list, i) => {
    list.forEach((entry, pos) => {
      const forms = entry.split("|");
      // the lists run most obvious first: the first two are CRAZY MODE's jackpot answers
      const top = i === 0 && pos < CRAZY_TOP;
      const line = `${i}:${pos}`; // which answer it is (its other names share it)
      for (const form of forms) {
        const key = normalize(form);
        const display = shownAs(form, forms[0]);
        if (key && !index.has(key)) index.set(key, top ? { tier: 1, display, top: true, line, first: forms[0] } : { tier: i + 1, display, line, first: forms[0] });
      }
    });
  });
  return index;
}

// Typo distance: insert, delete, substitute, or swap two neighbouring letters each cost 1.
// subCost 2 means a wrong letter isn't forgiven, only missing / extra / swapped ones.
export function editDistance(a, b, max, subCost = 1) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : subCost));
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

// How many typos to forgive for an answer of this length.
export const typoAllowance = (len) => (len >= 10 ? 2 : len >= 5 ? 1 : 0);

// Typo distance for autocorrect, where the slips people actually make cost less: a doubled or undoubled
// letter ("brocolli", "kiwii") or one vowel for another ("cantelope") is half a typo; a swap of two
// neighbours one typo. Wrong letters cost subCost (2 for short words: only missing / extra letters).
const VOWEL = /[aeiouy]/;
// letters next to each other on a keyboard: hitting the one beside the one you meant is a slip
const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const KEY_AT = {};
KEY_ROWS.forEach((row, r) => [...row].forEach((c, x) => { KEY_AT[c] = [r, x + r * 0.5]; }));
export const nearKeys = (a, b) => { const p = KEY_AT[a], q = KEY_AT[b]; return !!p && !!q && a !== b && Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1; };
export function typoDistance(a, b, max, subCost = 1, vowelCost = 0.5) {
  if (Math.abs(a.length - b.length) > max * 2) return max + 1;
  const n = a.length, m = b.length;
  let prev2 = null, prev = new Array(m + 1);
  prev[0] = 0;
  for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + (j > 1 && b[j - 1] === b[j - 2] ? 0.5 : 1);
  for (let i = 1; i <= n; i++) {
    const cur = new Array(m + 1);
    cur[0] = prev[0] + (i > 1 && a[i - 1] === a[i - 2] ? 0.5 : 1);
    let best = cur[0];
    for (let j = 1; j <= m; j++) {
      const ca = a[i - 1], cb = b[j - 1];
      const del = prev[j] + (i > 1 && ca === a[i - 2] ? 0.5 : 1);  // a letter of a's that doubles the one before
      const ins = cur[j - 1] + (j > 1 && cb === b[j - 2] ? 0.5 : 1);
      const sub = prev[j - 1] + (ca === cb ? 0 : (ca === "i" && cb === "y") || (ca === "y" && cb === "i") ? Math.min(1, vowelCost) // "egipt"
        : VOWEL.test(ca) && VOWEL.test(cb) ? Math.min(vowelCost, subCost)
        : subCost === 1 && nearKeys(ca, cb) ? 0.5 : subCost); // the key next door: a slip, not a real typo
      let v = Math.min(del, ins, sub);
      if (prev2 && i > 1 && j > 1 && ca === b[j - 2] && a[i - 2] === cb) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[m];
}
// a with one letter doubled is b: "kiwii" / "kiwi"
const doubledOnce = (a, b) => a.length === b.length + 1 && [...a].some((c, i) => i > 0 && c === a[i - 1] && a.slice(0, i) + a.slice(i + 1) === b);
// how a word sounds, roughly: so "sacksophone" meets saxophone and "chiuaua" meets chihuahua
export const soundsLike = (s) => s.replace(/ph/g, "f").replace(/ck/g, "k").replace(/x/g, "ks").replace(/q(u)?/g, "kw").replace(/([aeiou])h/g, "$1").replace(/c([aou])/g, "k$1").replace(/z/g, "s");

// Words that just name the category, so "nile river" means "nile".
// The first group can always be dropped; the rest only when the prompt itself uses the word
// ("mayochup sauce" for a condiment, "chocolate flavour" for ice cream), so "apple pie" isn't a fruit.
const FILLER_ANY = new Set(["river", "tree", "cheese", "pasta", "dog", "bird", "fish", "game", "language", "city", "circuit", "raceway", "speedway", "superspeedway", "racetrack", "track", "engine", "racing", "team", "car", "breed", "spice", "herb", "colour", "color", "fruit", "plant", "flag"]);
export const FILLER = new Set([...FILLER_ANY,
  "sauce", "condiment", "dressing", "dip", "flavour", "flavor", "soup", "stew", "cake", "cookie", "cookies", "biscuit", "biscuits", "bread", "pie", "dish", "drink", "cocktail", "beer", "wine", "tea", "coffee", "candy", "sweet", "sweets", "chocolate", "bar",
  "song", "single", "film", "movie", "show", "series", "sitcom", "cartoon", "character", "club", "fc", "band", "toy", "hat", "shoe", "shoes", "boot", "boots", "dance", "cat", "horse", "cattle", "sheep", "chicken", "flower", "mushroom", "snake", "shark", "spider", "butterfly", "whale", "monkey", "owl", "parrot", "frog",
  "island", "islands", "lake", "mountain", "volcano", "desert", "airport", "bridge", "building", "tower", "skyscraper", "state", "province", "country", "town", "religion", "star", "planet", "moon",
  "truck", "motorcycle", "motorbike", "bike", "company", "brand", "website", "app", "font", "typeface", "magazine", "newspaper", "novel", "book", "opera", "painting", "sport", "genre", "music", "instrument", "ship", "boat", "aircraft", "plane", "console", "phone", "smartphone"]);
// two-word category endings: "chocolate ice cream", "yellowstone national park"
const FILLER2 = new Set(["ice cream", "national park", "video game", "tv show", "tv series", "board game", "card game", "football club", "soccer club", "soft drink", "fast food"]);

function lookup(index, key, addPlural = true) {
  const variants = [key];
  if (key.endsWith("ies") && key.length > 4) variants.push(key.slice(0, -3) + "y"); // strawberries -> strawberry
  if (key.endsWith("ves") && key.length > 4) variants.push(key.slice(0, -3) + "f", key.slice(0, -3) + "fe"); // wolves, knives
  if (key.endsWith("es") && key.length > 4) variants.push(key.slice(0, -2));
  if (key.endsWith("s") && key.length > 3) variants.push(key.slice(0, -1));
  if (addPlural) variants.push(key + "s");
  if (addPlural && /[^aeiou]y$/.test(key)) variants.push(key.slice(0, -1) + "ies"); // a list that has "cherries"
  for (const v of variants) {
    const hit = index.get(v);
    if (hit) return hit;
  }
  return null;
}

// A corrected typo scores exactly like the answer it was fixed to, ONE IN A VROOMILLION included.
const capped = (res) => res;

// "blueberry pancakes" is never much rarer than "pancakes": an answer that ends with a more common answer
// from the same prompt scores at most one tier above it (the long-tail lists sometimes rank the
// longer name as obscure).
// Words that can go in front of a real answer and leave it the same answer ("dark green", "front
// bumper", "baby shark"). Any word used in the prompt's own answers also counts ("ford" from "ford
// focus" makes "ford mustang" fine). Anything else makes a different thing: "dung beetle" isn't the
// VW Beetle, and isn't Blue Beetle.
const MODIFIERS = new Set(["a", "an", "the", "my", "super", "mega", "big", "small", "little", "large", "huge", "giant", "tiny", "mini", "baby", "young", "old", "new", "wild", "fresh", "hot", "cold", "dark", "light", "bright", "pale", "deep", "front", "back", "rear", "left", "right", "top", "bottom", "upper", "lower", "inner", "outer", "side", "classic", "vintage", "original", "real", "plain", "regular", "fake", "toy", "plastic", "wooden", "metal", "electric", "red", "blue", "green", "yellow", "orange", "purple", "pink", "black", "white", "brown", "grey", "gray", "golden", "gold", "silver"]);
// (only words that come before another word in an answer: "ford" from "ford focus" yes, but not "stag"
// from "triumph stag", so "stag beetle" isn't a car)
function plainPrefix(index, words) {
  if (!index.vocab) {
    index.vocab = new Set();
    for (const key of index.keys()) { const ws = key.split(" "); for (const w of ws.slice(0, -1)) index.vocab.add(w); }
  }
  return words.every((w) => MODIFIERS.has(w) || index.vocab.has(w) || index.vocab.has(w.replace(/s$/, "")));
}
// A category word dropped from the end ("nile river", "salmon fish") must belong to the prompt: one of
// its own words, or a word its answers end with ("clown fish", "puffer fish" let "salmon fish" through).
// Otherwise the two words make something else: "dragon fruit" isn't a dragon, "squid game" isn't a
// squid, "jelly fish" isn't a dessert.
function fillerFits(index, w) {
  if (index.cats?.has(w)) return true;
  if (!index.ends) {
    index.ends = new Map();
    for (const key of index.keys()) { const ws = key.split(" "); if (ws.length > 1) index.ends.set(ws.at(-1), (index.ends.get(ws.at(-1)) || 0) + 1); }
  }
  return (index.ends.get(w) || 0) >= 2;
}
// "starts with B, C or M" prompts: the answer as typed must start with one of them, extra words included
function startLetters(q) {
  const m = /start(?:s|ing)? with (?:the letters? |an? )?"?([A-Z](?:"?,? "?[A-Z])*(?:"?,? or "?[A-Z])?)"?(?![a-z])/.exec(q || "");
  return m ? new Set(m[1].match(/[A-Z]/g).map((c) => c.toLowerCase())) : null;
}

function modifierCap(index, key, res) {
  const ws = key.split(" ");
  for (let i = 1; i < ws.length; i++) {
    const tail = lookup(index, ws.slice(i).join(" "));
    if (tail && tail.tier + 1 < res.tier) return { ...res, tier: tail.tier + 1 };
  }
  return res;
}

// Returns { tier, display, key, corrected }. tier 0 means the answer isn't on the list.
// corrected is true when a typo was snapped to the nearest real answer.
export function judge(index, raw) {
  const key = normalize(raw);
  if (!key) return { tier: 0, display: "", key: "" };
  const exact = lookup(index, key);
  if (exact) return modifierCap(index, key, { ...exact, key: normalize(exact.display) });

  // "pine apple" -> "pineapple"
  const joined = key.includes(" ") && lookup(index, key.replace(/ /g, ""));
  if (joined) return capped({ ...joined, key: normalize(joined.display), corrected: true });

  // "nile river", "monza circuit", "v8 engine": drop a trailing category word.
  const words = index.strict ? [key] : key.split(" ");
  const last = words[words.length - 1];
  const fits = (w) => (FILLER_ANY.has(w) && fillerFits(index, w)) || (FILLER.has(w) && (!index.cats || index.cats.has(w)));
  const letterOk = !index.starts || index.starts.has(key[0]); // "red beetle" doesn't start with B
  const two = words.slice(-2).join(" ");
  const trimmed = words.length > 2 && FILLER2.has(two) && (!index.cats || two.split(" ").every((w) => index.cats.has(w))) ? words.slice(0, -2)
    : words.length > 1 && fits(last) ? words.slice(0, -1) : words;
  if (trimmed !== words && letterOk) {
    const hit = lookup(index, trimmed.join(" "));
    if (hit) return { ...hit, key: normalize(hit.display) };
  }

  // "front bumper", "ford mustang", "dark green": extra words in front of a real answer.
  // Longest matching ending wins; the player's own words are shown.
  for (const ws of trimmed === words ? [words] : [words, trimmed]) {
    for (let i = 1; i < ws.length; i++) {
      const tail = ws.slice(i).join(" ");
      if (tail.length < 2) continue;
      if (!letterOk || !plainPrefix(index, ws.slice(0, i))) continue; // "dung beetle" isn't a kind of VW Beetle
      const hit = lookup(index, tail, false);
      // (not the answer itself, so never ONE IN A VROOMILLION: "red araza" is a TURBO at most)
      if (hit) return NOT_TOP({ ...hit, key: normalize(hit.display), display: String(raw).trim().replace(/\s+/g, " ").slice(0, 40) });
    }
  }
  // The long tail (deep.js): every matching thing on Wikidata. Exact names only, never autocorrected to,
  // so a typo still snaps to a well-known answer rather than an obscure one.
  if (index.deep) {
    for (const k of [key, trimmed.join(" "), key.endsWith("s") ? key.slice(0, -1) : null]) {
      const hit = k && index.deep.get(k);
      if (hit && !(index.letter && normalize(hit.display)[0] !== index.letter)) return modifierCap(index, k, NOT_TOP({ ...hit, key: normalize(hit.display), deep: true }));
    }
  }
  // Autocorrect: snap to the closest real answer. On a tie, pick the more common one.
  // People rarely fumble the first letter, so it must match; short words can't have a wrong letter.
  // Slips cost less than real typos (typoDistance), longer answers forgive more, and an answer that
  // sounds the same counts ("sacksophone"). A typo only snaps to a rare answer if it's nearly exact, so a
  // real word ("bacon", "bulls") isn't taken for an obscure one ("beacon", "bells").
  const len = key.length;
  const max = len >= 14 ? 2.5 : len >= 10 ? 2 : len >= 8 ? 1.5 : len >= 5 ? 1 : 0;
  const subCost = len < 5 ? 2 : 1, vowelCost = len >= 7 ? 0.5 : 1; // short words: a vowel slip is a full typo // short words: a vowel slip is a full typo ("ball" isn't "bell")
  if (max) {
    let best = null, rival = null; // rival: a different answer just as close and as common (too close to call)
    const keyS = soundsLike(key), keyJ = key.replace(/ /g, "");
    const take = (d, hit) => {
      if (!best || d < best.d || (d === best.d && hit.tier < best.hit.tier)) { best = { d, hit }; rival = null; }
      else if (d === best.d && hit.tier === best.hit.tier && hit.line !== best.hit.line) rival = hit;
    };
    for (const [cand, hit] of index) {
      if (cand.length < 4) continue;
      const candS = soundsLike(cand);
      if (cand[0] !== key[0] && candS[0] !== keyS[0]) {
        // people rarely fumble the first letter: only onto the key next door, on a longer word, the rest exact
        if (len >= 6 && nearKeys(key[0], cand[0]) && key.slice(1) === cand.slice(1)) take(0.5, hit);
        continue;
      }
      // short words: only a missing letter, never an extra one, unless it just doubles a letter ("kiwii")
      if (len < 6 && cand.length < len && !doubledOnce(key, cand)) continue;
      const dj = typoDistance(keyJ, cand.replace(/ /g, ""), 1, subCost, vowelCost); // spaces in the wrong place: "pine aple"
      const d = Math.min(typoDistance(key, cand, max, subCost, vowelCost), typoDistance(keyS, candS, max, subCost, vowelCost), dj <= 1 ? dj : Infinity);
      const room = len < 8 && hit.tier >= 4 ? 0.5 : len < 7 && hit.tier >= 3 ? 0.5 : max; // short typos only reach rare answers when nearly exact
      if (d <= room) take(d, hit);
    }
    if (best && !rival) return capped({ ...best.hit, key: normalize(best.hit.display), corrected: true });
  }
  // Part of a longer answer: "eleanor" -> Eleanor Rigby, "mustang" -> Ford Mustang, "rigby" too.
  // Shown as a fix to confirm, and scores exactly like the full answer.
  const part = index.strict ? null : partialMatch(index, key); // "starting with" twists stay strict
  if (part) return { ...part, key: normalize(part.display), corrected: true, partial: true };
  // Last try: a typo of something in the long tail ("the old giutarist"). Longer answers only, and the
  // closest, most covered match wins, so a short typo can't land on an obscure item.
  const deepFix = index.deep && key.length >= 6 ? deepTypo(index, key) : null;
  if (deepFix) return capped({ ...deepFix, key: normalize(deepFix.display), corrected: true, deep: true });
  return { tier: 0, display: String(raw).trim().slice(0, 40), key };
}

function deepTypo(index, key) {
  const max = Math.min(2, typoAllowance(key.length));
  let best = null;
  for (const [cand, hit] of index.deep) {
    if (cand[0] !== key[0] || Math.abs(cand.length - key.length) > max || cand.length < 6) continue;
    if (index.letter && normalize(hit.display)[0] !== index.letter) continue;
    const d = editDistance(key, cand, max, 1);
    if (d <= max && (!best || d < best.d || (d === best.d && hit.tier < best.hit.tier))) best = { d, hit };
  }
  return best && NOT_TOP(best.hit);
}

// Words too common to point at one answer on their own.
const STOP = new Set(["the", "and", "of", "a", "an", "in", "on", "at", "for", "with", "from", "to", "my", "your", "our", "his", "her", "its", "you", "me", "is", "it", "be", "are", "was", "this", "that", "de", "la", "le", "el", "von", "van", "der", "da", "di", "du", "mr", "mrs", "ms", "dr", "st", "saint", "new", "old", "big", "little", "great", "grand", "small", "red", "blue", "green", "black", "white", "yellow", "pink", "golden", "silver", "dark", "light", "common", "royal", "king", "queen", "prince", "princess", "lord", "lady", "sir", "man", "woman", "boy", "girl", "baby", "day", "night", "time", "world", "love", "song", "theme", "part", "show", "film", "movie", "game", "series", "edition", "version", "style", "type", "kind", "classic", "original", "super", "mega", "ultra", "pro", "plus", "max", "one", "two", "three", "four", "five", "first", "second", "last"]);
const MAX_PARTIAL = 12; // a word that fits more answers than this is too vague to guess from

function wordIndex(index) {
  if (index.words) return index.words;
  const words = new Map();
  for (const [key, hit] of index) {
    // only an answer's main name counts, so "bread" can't pick up "monkey bread", an alias of bouye
    if (key !== normalize(hit.first ?? hit.display)) continue;
    const ws = key.split(" ");
    if (ws.length < 2) continue;
    for (const w of new Set(ws)) {
      if (w.length < 4 || STOP.has(w)) continue;
      let list = words.get(w);
      if (!list) words.set(w, (list = []));
      if (!list.includes(hit)) list.push(hit);
    }
  }
  index.words = words;
  return words;
}

function bestOf(hits) {
  if (!hits.length || hits.length > MAX_PARTIAL) return null;
  return hits.reduce((b, h) => (h.tier < b.tier || (h.tier === b.tier && h.display.length < b.display.length) ? h : b));
}

function partialMatch(index, key) {
  const ws = key.split(" ");
  if (ws.length === 1) {
    if (key.length < 4 || STOP.has(key)) return null;
    const words = wordIndex(index);
    const exact = words.get(key) || (key.endsWith("s") ? words.get(key.slice(0, -1)) : null);
    if (exact) return bestOf(exact);
    // a typo in the word: "elanor" -> eleanor. Only one letter off, and only for longer words:
    // a typo of a partial answer is a double guess, so "bread" must not become "broad-leaved ..."
    if (key.length < 6) return null;
    const max = 1;
    let best = null;
    for (const [w, hits] of words) {
      if (w[0] !== key[0] || Math.abs(w.length - key.length) > max) continue;
      const d = editDistance(key, w, max, 1);
      if (d <= max && (!best || d < best.d)) best = { d, hits };
    }
    return best ? bestOf(best.hits) : null;
  }
  // several words: they must appear together, in order, inside a longer answer ("eleanor rig" too)
  if (ws.every((w) => STOP.has(w) || w.length < 3)) return null;
  const hits = [];
  for (const [cand, hit] of index) {
    if (cand !== normalize(hit.first ?? hit.display)) continue;
    const c = " " + cand + " ";
    if (c.length > key.length + 2 && (c.includes(" " + key + " ") || c.startsWith(" " + key)) && !hits.includes(hit)) hits.push(hit);
  }
  return bestOf(hits);
}

// CRAZY MODE turns the ladder upside down: the more obvious, the further you go. Only a prompt's two
// most obvious answers (the top of its list) hit the JACKPOT; the rest of the common answers come next.
// Indexed by tier, with the jackpot first: [jackpot, COMMON, UNCOMMON, RARE, ULTRA RARE, LEGENDARY].
export const CRAZY_TOP = 2;
export const CRAZY_METRES = [1000, 720, 480, 280, 120, 60];
export const isJackpot = (res) => !!res && res.tier === 1 && !!res.top;
export function metresFor(tier, power, crazy = false, top = false) {
  const base = !tier ? 0 : crazy ? CRAZY_METRES[tier === 1 && top ? 0 : tier] : TIERS[tier].metres;
  return Math.round(base * power);
}
// how big the effects are for a scored answer: the rarity normally, the payout in CRAZY MODE
// (only a jackpot gets the full show)
export const effectTier = (tier, crazy = false, top = false) => (!crazy || !tier ? tier : tier === 1 && top ? 5 : Math.max(1, 5 - tier));
// "cars don't matter" in a 1v1: everyone drives like a x1 car
export const EQUAL_CAR = { power: 1 };

// Two racers giving the same answer rub doors: a FENDER BENDER. A coin toss decides who keeps the
// points; the loser of the toss gets half. winner: 0 or 1 (see tossWinner).
export function applyFenderBender(a, b, winner = 0) {
  if (a.tier > 0 && b.tier > 0 && a.key === b.key) {
    return [a, b].map((r, i) => ({ ...r, bump: true, toss: i === winner ? "won" : "lost", half: i !== winner }));
  }
  return [a, b];
}
// FENDER BENDER, said first wins: a right answer the rival had already given to the same prompt scores
// half (on one screen player 1 has always answered first; online the server decides who was first).
export const firstSaid = (res, rival) => (res?.tier > 0 && rival?.tier > 0 && res.key && res.key === rival.key ? { ...res, bump: true, half: true } : res);
// The coin. Online both games must land the same way, so it's worked out from text both sides know
// (the room code and the round); on one screen it's just random.
export function tossWinner(seedText = null) {
  if (seedText == null) return Math.random() < 0.5 ? 0 : 1;
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) { h ^= seedText.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 2;
}
// distance for a round, with the fender-bender halving for the loser of the toss
export const roundMetres = (res, power, crazy = false, cap = Infinity) => Math.min(cap, Math.round(metresFor(res.tier, power, crazy, res.top) * (res.half ? 0.5 : 1)));

// 2P: the winner's prize. tiers = the tier this racer hit each round.
export function payout(prize, won, tiers) {
  const base = won ? prize : Math.round(prize * 0.2);
  let bonus = 0;
  for (const t of tiers) {
    if (t === 4) bonus += Math.round(prize * 0.08);
    if (t === 5) bonus += Math.round(prize * 0.2);
  }
  return { base, bonus, total: base + bonus };
}

// 1P: cash for a solo run. Higher-class cars go further AND earn more per metre, so each upgrade
// pays for the next; Deep Cuts and Vroomillions add a percentage on top.
export function soloPayout(distance, car, tiers) {
  const rate = 2 + classRank(car.cls); // $ per metre: D 2, C 3, B 4, A 5, S 6, X 7
  const base = Math.round(distance * rate);
  const mult = tiers.reduce((m, t) => m + (t === 4 ? 0.1 : t === 5 ? 0.25 : 0), 0);
  const bonus = Math.round(base * mult);
  return { base, bonus, total: base + bonus, rate };
}

// A rare-but-not-top answer to show after a round (never the Vroomillion answer).
// With the prompt's index, only one that really scores its tier (modifierCap can score it lower).
export function exampleAnswer(question, tier = 4, rng = Math.random, index = null) {
  for (let t = tier; t >= 1; t--) {
    const list = rankedLists(question.a)[t - 1] || [];
    const start = list.length ? Math.floor(rng() * list.length) : 0;
    for (let k = 0; k < Math.min(list.length, 12); k++) {
      const pick = list[(start + k) % list.length].split("|")[0];
      if (!index || judge(index, pick).tier === t) return pick;
    }
  }
  return "";
}

// A damaged save (a number stored as text, NaN, a negative count) would show "$NaN" everywhere and
// turn cash into text on the next race: such counts go back to 0. Fixes the save in place.
const COUNTS = ["cash", "races", "wins", "vrooms", "deep", "best", "unlRaces"];
export function cleanCounts(s) {
  for (const k of COUNTS) {
    if (!(k in s)) continue;
    const n = typeof s[k] === "number" ? s[k] : NaN;
    s[k] = Number.isFinite(n) && n > 0 ? n : 0;
  }
  if (!Array.isArray(s.owned)) s.owned = [];
  s.owned = s.owned.filter((id) => typeof id === "string");
  if (!s.owned.length) s.owned = ["rustbucket"];
  return s;
}

// Account progress meets a device's save (logging in, or opening the game on another device).
// The save with more races played is the base (it's the one that's been played on most recently);
// nothing earned on either side is lost: cars, upgrades, stamps, bests and rare-answer counts combine.
// Prompt history and settings stay the device's own.
const isFreshSave = (s) => !s || (!(s.races > 0) && !(s.cash > 0) && (s.owned || []).length <= 1 && !Object.keys(s.passport || {}).length && !Object.keys(s.tracks || {}).length);
export function mergeProgress(local, remote) {
  if (!remote || !Array.isArray(remote.owned)) return local;
  if (isFreshSave(remote)) return local;
  const keepLocal = { seen: local.seen, acctSeen: local.acctSeen, seenMergedFor: local.seenMergedFor, muted: local.muted, deck: local.deck };
  if (isFreshSave(local)) return { ...local, ...remote, ...keepLocal };
  const remoteFirst = (remote.races || 0) > (local.races || 0) || ((remote.races || 0) === (local.races || 0) && (remote.savedAt || 0) > (local.savedAt || 0));
  const [base, other] = remoteFirst ? [remote, local] : [local, remote];
  const out = { ...other, ...base, ...keepLocal };
  out.owned = [...new Set([...(base.owned || []), ...(other.owned || [])])];
  out.passport = { ...(other.passport || {}) };
  for (const [k, v] of Object.entries(base.passport || {})) out.passport[k] = Math.max(out.passport[k] || 0, v || 0);
  for (const k of ["best", "vrooms", "deep", "wins", "races", "unlRaces"]) out[k] = Math.max(base[k] || 0, other[k] || 0);
  out.records = mergeRecords(base.records, other.records);
  out.tracks = { ...(other.tracks || {}) };
  for (const [id, page] of Object.entries(base.tracks || {})) out.tracks[id] = betterPage(page, out.tracks[id]);
  out.carXp = { ...(other.carXp || {}) };
  for (const [car, xp] of Object.entries(base.carXp || {})) out.carXp[car] = Math.max(out.carXp[car] || 0, Number(xp) || 0);
  out.collect = [...new Set([...(base.collect || []), ...(other.collect || [])])];
  out.cards = mergeCards(base.cards, other.cards); // CAR DROPS: the higher count of each car card
  // the RACE ARCHIVE: every logged race from either device, the best distance on each, and the unlock
  out.raceLog = { ...(other.raceLog || {}), ...(base.raceLog || {}) };
  out.raceBest = { ...(other.raceBest || {}) };
  for (const [n, m] of Object.entries(base.raceBest || {})) out.raceBest[n] = Math.max(out.raceBest[n] || 0, Number(m) || 0);
  out.archiveUnlocked = !!(base.archiveUnlocked || other.archiveUnlocked);
  // today's daily race: done on either device counts
  if (base.daily && other.daily && base.daily.day === other.daily.day) out.daily = { ...base.daily, done: { ...(other.daily.done || {}), ...(base.daily.done || {}) } };
  return out;
}

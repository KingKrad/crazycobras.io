// Picking a race from the prompt catalog (js/catalog). The rules, strongest first:
//   1. never a family you've already had (any mode, any race type), until every family is used up;
//      then the ones you had longest ago come back first
//   2. seven different topics, and never two families from the same group
//   3. at most one "one artist / one show" style prompt
//   4. no word games (rhymes, "starts with", "means"...) in CLASSIC: they have their own mode, WORD PLAY,
//      which mixes the kinds instead (a rhyme, a "starts with", a "means"...)
// The history is a list of family ids ("F:<id>"), oldest first.
import { FAMILIES, TOPICS } from "./catalog/index.js";
import { DAILY_START, DAILY_ORDER } from "./catalog/daily-order.js";
import { DAILY_EXTRA } from "./catalog/daily-extra.js";
import { RETIRED, RETIRED_PROMPTS, WORD_RETIRED } from "./catalog/retired.js";
import { RULED } from "./catalog/ruled.js";

export const FAM_PREFIX = "F:";
// the answers for prompts added with the new catalog live one file per prompt: answers/<slug>.json
export const answerSlug = (q) => q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const famKey = (f) => FAM_PREFIX + (f.key || f.id);
const byPrompt = new Map(FAMILIES.flatMap((f) => f.prompts.map((p) => [p, f])));
export const familyOf = (prompt) => byPrompt.get(prompt) || null;

// which families a mode draws from, and how the topics are counted there
const POOL = { classic: "main", car: "car", hard: "hard", daily: "daily", geo: "geo", film: "film", music: "music", sport: "sport", xmas: "xmas", words: "words" };
const topicOf = (f, pool) => (pool === "words" ? wordKind(f) : pool === "car" ? f.carTopic || f.topic : f[pool + "Topic"] || f.topic); // each mode its own topics
// word games: rhymes, letters, prefixes, synonyms. One a race is fun; three is a spelling test.
const WORD_GAME = /\b(rhymes? with|starts? with|begins? with|ends? (in|with)|contains?|spelled|sounds like a letter|letters?|a word that means|word that)\b/i;
const wordCache = new Map();
export const isWordGame = (f) => {
  if (!wordCache.has(f.id)) wordCache.set(f.id, f.prompts.some((p) => WORD_GAME.test(p)));
  return wordCache.get(f.id);
};
// WORD PLAY's "topics": the kind of word game, so a race mixes them
export const wordKind = (f) => {
  const p = f.prompts[0];
  if (/rhymes? with/i.test(p)) return "rhyme";
  if (/\bmeans?\b/i.test(p)) return "means";
  if (/\bcontains?\b/i.test(p)) return "contains";
  if (!/\bword\b/i.test(p)) return "letter"; // "an animal that starts with B"
  if (/(starts?|begins?) with/i.test(p)) return "starts";
  if (/ends? (in|with)/i.test(p)) return "ends";
  return "other";
};
// WORD PLAY draws from every word game except those already set for a daily race (catalog/daily-order.js),
// so it never spoils a day that's coming up
const DAILY_PLACED = new Set(DAILY_ORDER.flatMap((r) => r.split(",")));
const wordPlay = (f) => isWordGame(f) && (f.pools.includes("main") || f.pools.includes("daily")) && !DAILY_PLACED.has(f.id);
// Every mode skips retired families: none of their wordings has a Wikidata rule, so nothing but a short
// written list could check an answer (tools/retire.mjs). WORD PLAY judges its word games against a dictionary
// instead, and skips only those with nothing but a short written list (WORD_RETIRED). A daily race is
// stricter: it only plays a family whose every wording has a Wikidata rule (catalog/ruled.js).
export const dailyOk = (f) => RULED.has(f.id);
export const poolFamilies = (mode, fams = FAMILIES) => {
  const pool = POOL[mode] || "main";
  if (pool === "words") return fams.filter((f) => wordPlay(f) && !WORD_RETIRED.has(f.id));
  return fams.filter((f) => f.pools.includes(pool) && !RETIRED.has(f.id) && (pool !== "daily" || dailyOk(f)) && !(pool === "main" && isWordGame(f)));
};

// seen: the history list; returns families in play order, each with the prompt text to ask
export function pickRace(mode, seen, n = 7, rng = Math.random, opts = {}) {
  const pool = POOL[mode] || "main";
  // WORLD TOUR, BOX OFFICE and ON TOUR: an easy track and a hard one. Mostly well-known prompts (level 1), plus one tricky
  // one somewhere in the second half.
  if ((pool === "geo" || pool === "film" || pool === "music" || pool === "sport" || pool === "xmas") && !opts.oneTrack && n > 1) {
    const all = poolFamilies(mode, opts.families);
    const lv = (f) => f[pool + "Level"] || f.level; // a mode can play an older prompt at its own level
    // (once every level-1 family has been had, fresh harder ones fill the easy track before any repeat)
    const easy = pickRace(mode, seen, n - 1, rng, { ...opts, oneTrack: true, families: all, prefer: (f) => lv(f) === 1 });
    const taken = new Set(easy.map((x) => x.family.group));
    // the tricky one: a topic the race hasn't had yet, if there is one
    const topics = new Set(easy.map((x) => topicOf(x.family, pool)));
    const harder = all.filter((f) => lv(f) > 1 && !taken.has(f.group));
    const fresh = harder.filter((f) => !topics.has(topicOf(f, pool)));
    // a repeat only once nothing fresh is left: then a new topic or a new group gives way first
    const hist = [...(seen || []), ...easy.map((x) => famKey(x.family))];
    const had = new Set(hist);
    const usable = (f) => !had.has(famKey(f)) && (!opts.has || f.prompts.some(opts.has));
    const anyHarder = all.filter((f) => lv(f) > 1 && !easy.some((x) => x.family === f));
    const from = [fresh, harder, anyHarder].find((l) => l.some(usable)) || (fresh.length ? fresh : harder);
    const hard = pickRace(mode, hist, 1, rng, { ...opts, oneTrack: true, families: from });
    const out = [...easy];
    if (hard.length) out.splice(Math.max(Math.floor(n / 2), out.length - Math.floor(rng() * 3)), 0, { ...hard[0], tricky: true });
    return out.slice(0, n);
  }
  // only families with answers on this copy of the game (opts.has: prompt -> bool)
  const fams = poolFamilies(mode, opts.families).filter((f) => !opts.has || f.prompts.some(opts.has));
  const order = new Map(); // family key -> position in the history (higher = more recent)
  (seen || []).forEach((k, i) => order.set(k, i));
  const fresh = fams.filter((f) => !order.has(famKey(f)));
  // used up: the oldest-seen come back first
  const stale = fams.filter((f) => order.has(famKey(f))).sort((a, b) => order.get(famKey(a)) - order.get(famKey(b)));
  const shuffled = shuffle(fresh, rng);
  const picked = [];
  const ok = (f, strict) => {
    const t = topicOf(f, pool);
    if (picked.some((p) => p.group === f.group || famKey(p) === famKey(f))) return false;
    if (f.single && picked.some((p) => p.single)) return false;
    if (pool !== "words" && isWordGame(f) && picked.some(isWordGame)) return false;
    if (strict && picked.some((p) => topicOf(p, pool) === t)) return false;
    return true;
  };
  // each round: a topic not used yet, every topic equally likely, then a family in it. Fresh families
  // always win: a repeat only comes in once nothing fresh fits (and then the oldest first).
  // strict: also a new topic; loose: only "never a repeat" (when a small pool can't meet the rest);
  // ordered: take the list in order (the stale list, oldest first) instead of a random topic
  const fill = (list, strict, ordered = false, loose = false) => {
    while (picked.length < n) {
      const open = new Map();
      for (const f of list) {
        if (picked.includes(f) || (!loose && !ok(f, strict))) continue;
        const t = strict ? topicOf(f, pool) : "any" + open.size;
        if (!open.has(t)) open.set(t, f);
        if (ordered || !strict) break;
      }
      if (!open.size) return;
      const topics = [...open.keys()];
      picked.push(open.get(topics[Math.floor(rng() * topics.length)]));
    }
  };
  // opts.prefer: fresh families that pass it go first (a themed mode's easy prompts), then the other fresh ones
  const first = opts.prefer ? shuffled.filter(opts.prefer) : shuffled;
  const rest = opts.prefer ? shuffled.filter((f) => !opts.prefer(f)) : [];
  fill(first, true); fill(first, false); fill(first, false, false, true);
  fill(rest, true); fill(rest, false); fill(rest, false, false, true);
  fill(stale, true, true); fill(stale, false, true); fill(stale, false, true, true);
  return picked.map((f) => ({ family: f, prompt: choosePrompt(f, rng, opts.has) }));
}

// a family's wording for this race: any of its prompts that the game has answers for, never a retired
// wording (one Wikidata can't check: catalog/retired.js RETIRED_PROMPTS)
export function choosePrompt(f, rng = Math.random, has = null) {
  const live = f.prompts.filter((p) => !RETIRED_PROMPTS.has(p));
  const ok = live.length ? live : f.prompts;
  const list = has ? ok.filter((p) => has(p)) : ok;
  const from = list.length ? list : ok;
  return from[Math.floor(rng() * from.length)];
}

function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// THE DAILY RACE: one a day, the same for everyone, from its own pool (never used in Unlimited).
// The pool is laid out once into races of seven (same rules as above, fixed order), and day N plays
// race N, looping once every race has been played (about once a year at full size).
export function dailyLayout(fams = FAMILIES, n = 7) {
  let pool = poolFamilies("daily", fams);
  if (pool.length < n) pool = poolFamilies("classic", fams); // until the daily pool is written (testing only)
  const sorted = [...pool].sort((a, b) => (a.id < b.id ? -1 : 1));
  const rng = seeded("vroomillion-daily-v2");
  const left = shuffle(sorted, rng);
  // Big groups (and the one-per-race "single" prompts) go first, so they are spread over every race
  // instead of piling up in the last ones.
  const groupLeft = {}, topicLeft = {};
  let singlesLeft = 0;
  for (const f of left) { groupLeft[f.group] = (groupLeft[f.group] || 0) + 1; topicLeft[f.topic] = (topicLeft[f.topic] || 0) + 1; if (f.single) singlesLeft++; }
  const races = [];
  while (left.length >= n) {
    const racesLeft = Math.floor(left.length / n);
    const weight = (f) => groupLeft[f.group] / racesLeft + (f.single ? singlesLeft / racesLeft : 0) + topicLeft[f.topic] / racesLeft;
    const order = left.map((f, i) => ({ f, i, w: weight(f) })).sort((a, b) => b.w - a.w || a.i - b.i);
    const race = [];
    // Topics: each topic gets its fair share of the seven slots (a topic with lots of prompts left may
    // take two or three), then the caps loosen one step at a time. Groups and singles stay strict until
    // the very last pass.
    const share = (t) => Math.max(1, Math.ceil(topicLeft[t] / racesLeft));
    for (const extra of [0, 1, 2, 3, 4, 5, 6, null]) {
      for (const o of order) {
        if (race.length >= n) break;
        const f = o.f;
        if (race.includes(f)) continue;
        // never both twins in one race, never two word games
        const twin = race.some((p) => famKey(p) === famKey(f)) || (isWordGame(f) && race.some(isWordGame));
        const clash = twin || (extra !== null && (race.some((p) => p.group === f.group || (f.single && p.single)) || race.filter((p) => p.topic === f.topic).length >= share(f.topic) + extra));
        if (!clash) race.push(f);
      }
    }
    // what's left can't make a good race (mostly word games): it waits until more prompts are added
    if (race.length < n || new Set(race.map((f) => f.group)).size < n) break;
    for (const f of race) { left.splice(left.indexOf(f), 1); groupLeft[f.group]--; topicLeft[f.topic]--; if (f.single) singlesLeft--; }
    races.push(race);
  }
  return races;
}
let layout = null;
const byId = new Map(FAMILIES.map((f) => [f.id, f]));
export function dailyRace(day, fams = FAMILIES) {
  // the fixed order (catalog/daily-order.js), counted from its start day
  if (fams === FAMILIES && DAILY_ORDER.length) {
    const n = DAILY_ORDER.length;
    const idx = (((dayNumber(day) - dayNumber(DAILY_START)) % n) + n) % n;
    const race = DAILY_ORDER[idx].split(",").map((id) => byId.get(id)).filter((f) => f && dailyOk(f));
    // a family removed since: fill its place with one from the same pool that fits the race
    if (race.length < 7) {
      const rng = seeded("vroomillion-daily-fill-" + idx);
      for (const f of shuffle(poolFamilies("daily"), rng)) { // (only families with a Wikidata rule on every wording)
        if (race.length >= 7) break;
        if (!race.some((p) => p === f || p.group === f.group || famKey(p) === famKey(f) || (p.single && f.single) || (isWordGame(p) && isWordGame(f)))) race.push(f);
      }
    }
    const rng = seeded("vroomillion-daily-words-" + idx);
    const saved = race.map((f) => ({ family: f, prompt: choosePrompt(f, rng) }));
    return [...saved, ...dailyExtras(idx, race)];
  }
  if (!layout || fams !== FAMILIES) layout = dailyLayout(fams);
  const races = layout;
  if (!races.length) return [];
  const idx = ((dayNumber(day) % races.length) + races.length) % races.length;
  const rng = seeded("vroomillion-daily-words-" + idx);
  return races[idx].map((f) => ({ family: f, prompt: choosePrompt(f, rng) }));
}
// A race to the finish line can use up to 12 prompts: after a day's saved seven come five extras
// (catalog/daily-extra.js, written by tools/daily-order.mjs, a line per day that never changes). A day
// whose extras line is missing or short is filled the same way for everyone. Own random streams, so the
// saved seven's wording never changes.
export const DAILY_EXTRAS = 5;
export const extraFits = (f, race) => !race.some((p) => p === f || p.group === f.group || famKey(p) === famKey(f) || (p.single && f.single)) && !isWordGame(f);
function dailyExtras(idx, race) {
  const all = [...race];
  const extras = (DAILY_EXTRA[idx] || "").split(",").map((id) => byId.get(id)).filter((f) => f && dailyOk(f) && extraFits(f, all) && all.push(f));
  if (extras.length < DAILY_EXTRAS) {
    const rng = seeded("vroomillion-daily-extra-fill-" + idx);
    for (const f of shuffle(poolFamilies("classic"), rng)) {
      if (extras.length >= DAILY_EXTRAS) break;
      if (!DAILY_PLACED.has(f.id) && dailyOk(f) && extraFits(f, all)) { extras.push(f); all.push(f); }
    }
  }
  const rng = seeded("vroomillion-daily-extra-words-" + idx);
  return extras.slice(0, DAILY_EXTRAS).map((f) => ({ family: f, prompt: choosePrompt(f, rng) }));
}
// "2026-11-21" -> days since 1 Jan 2026
export const dayNumber = (day) => Math.round((Date.parse(day + "T00:00:00Z") - Date.parse("2026-01-01T00:00:00Z")) / 86400000);

export function seeded(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

export { TOPICS };

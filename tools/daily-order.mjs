// Fixes the order of the daily races in js/catalog/daily-order.js, so adding prompts never reshuffles a
// day that's already been played. Run after adding daily prompts: new daily families are laid out into
// new races at the end; races already in the file stay as they are. Families removed from the catalog are
// filled in by the game on the day (see dailyRace).
// Only families whose answers can really be checked go in: every wording needs a Wikidata rule
// (src/answer-classes.js, src/catalog-classes.js; `dailyOk`, generated into catalog/ruled.js by
// tools/retire.mjs). A family that only has a hand-written list would stall every rarer right answer, as
// there's no AI judge. No word games (rhymes, "a word that starts with"...) either: they have their own
// mode, WORD PLAY, and Wikidata has nothing to check them against.
//   node tools/daily-order.mjs
//   node tools/daily-order.mjs --swap-word-games 2026-12-01   (also swaps the word games out of the races
//   from that day on, each for a trivia family that fits its race; only for days nobody has played yet)
//   node tools/daily-order.mjs --swap-unruled     (swaps every family without a full set of Wikidata rules
//   out of the saved seven and the extras of every day, played or not, each for a rule-backed family that
//   fits; this is the one time existing lines change: a prompt Wikidata can't check mustn't come round again)
import fs from "node:fs";
import { QUESTIONS } from "../public/vroomillion/js/data.js";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { dailyLayout, poolFamilies, answerSlug, isWordGame, famKey, dayNumber, seeded, extraFits, dailyOk, DAILY_EXTRAS } from "../public/vroomillion/js/racepick.js";

const ANSWERS = new URL("../public/vroomillion/answers/", import.meta.url);
export const dailyCheckable = (f) => dailyOk(f); // every wording has a Wikidata rule

// Each family in races[from...] that `bad` flags (a word game; a family without a full set of Wikidata
// rules) gives way to an unplaced trivia family that fits the race: a group, a twin and (if it can) a topic
// the race doesn't have yet, at most one single, and a big answer list first.
// placed: every family already in the order (the new ones are added to it).
const ANSWER_COUNT = new Map();
const answerCount = (f) => {
  if (!ANSWER_COUNT.has(f.id)) ANSWER_COUNT.set(f.id, Math.max(0, ...f.prompts.map((p) => {
    const file = new URL(answerSlug(p) + ".json", ANSWERS);
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).a.flat().length : 0;
  })));
  return ANSWER_COUNT.get(f.id);
};
// answers built into the game (js/data*.js) count too, for the daily extras
const BUILT_IN = new Map(QUESTIONS.map((q) => [q.q, q.a.flat().length]));
const allAnswers = (f) => Math.max(answerCount(f), ...f.prompts.map((p) => BUILT_IN.get(p) || 0));
// Families that share a list (twins, racepick famKey) never both appear anywhere in the cycle: with
// --dedupe-twins CYCLE_KEYS holds the keys already used, and a swap never picks one of them.
let CYCLE_KEYS = null;
const keyFree = (f) => !(CYCLE_KEYS && CYCLE_KEYS.has(famKey(f)));
export function swapOut(races, from, placed, bad = isWordGame, label = "word games") {
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  const rng = seeded("vroomillion-daily-swap-" + label.replace(/\W+/g, "-"));
  // spare daily families first; then, as only a few are left that aren't one-artist prompts, families from
  // CLASSIC and the themed modes (well-known ones only); every one needs a Wikidata rule on every wording,
  // and a big answer list is preferred below (the rule checks the rest live)
  const ok = (f) => !placed.has(f.id) && !isWordGame(f) && dailyOk(f) && keyFree(f);
  const tiers = [
    poolFamilies("daily").filter((f) => ok(f)),
    poolFamilies("classic").filter((f) => ok(f)),
    ["geo", "film", "music", "sport"].flatMap((m) => poolFamilies(m)).filter((f) => ok(f) && f.level === 1), // well known only
  ];
  let swapped = 0;
  const out = races.map((line, i) => {
    if (i < from) return line;
    const race = line.split(",").map((id) => byId.get(id) || { id });
    for (let k = 0; k < race.length; k++) {
      if (!race[k].prompts || !bad(race[k])) continue;
      const rest = race.filter((_, j) => j !== k && race[j].prompts);
      let pool = [];
      for (const spare of tiers) {
        const fits = spare.filter((f) => !placed.has(f.id) && keyFree(f) && !rest.some((p) => p.group === f.group || famKey(p) === famKey(f)) && !(f.single && rest.some((p) => p.single)));
        const newTopic = fits.filter((f) => !rest.some((p) => p.topic === f.topic));
        const from = newTopic.length ? newTopic : fits;
        const big = from.filter((f) => answerCount(f) >= 40);
        pool = big.length ? big : from;
        if (pool.length) break;
      }
      if (!pool.length) { console.log(`no trivia family fits race ${i + 1}: ${race[k].id} stays`); continue; }
      const pick = pool[Math.floor(rng() * pool.length)];
      placed.add(pick.id);
      CYCLE_KEYS?.add(famKey(pick));
      race[k] = pick;
      swapped++;
    }
    return race.map((f) => f.id).join(",");
  });
  console.log(`${label} swapped out of the daily races: ${swapped}`);
  return out;
}
export const swapWordGames = (races, from, placed) => swapOut(races, from, placed, isWordGame, "word games");

// Five extra prompts for each daily race (a race to the finish line can need up to 12): lines already
// written stay as they are; a line is added for each new race. Spare checkable daily families first, then
// classic and well-known themed families with big answer lists; each family is used once, never one of
// any day's saved seven, never a word game, never a group or twin the race already has, and always a
// family with a Wikidata rule on every wording.
const extraTiers = () => [
  poolFamilies("daily").filter((f) => dailyCheckable(f)),
  poolFamilies("classic").filter((f) => allAnswers(f) >= 40),
  ["geo", "film", "music", "sport", "car"].flatMap((m) => poolFamilies(m)).filter((f) => allAnswers(f) >= 40 && f.level === 1),
  ["classic", "geo", "film", "music", "sport", "car"].flatMap((m) => poolFamilies(m)).filter((f) => allAnswers(f) >= 40 && f.level <= 2),
  ["classic", "geo", "film", "music", "sport", "car"].flatMap((m) => poolFamilies(m)).filter((f) => f.level <= 2), // (any wording has a rule, so the rest is checked live)
].map((t) => t.filter((f) => !isWordGame(f) && dailyOk(f)).sort((a, b) => (a.id < b.id ? -1 : 1)));
function pickExtra(tiers, used, current, rng) {
  for (const tier of tiers) {
    const fits = tier.filter((f) => !used.has(f.id) && keyFree(f) && extraFits(f, current));
    const newTopic = fits.filter((f) => !current.some((p) => p.topic === f.topic));
    const pool = newTopic.length ? newTopic : fits;
    if (pool.length) return pool[Math.floor(rng() * pool.length)];
  }
  return null;
}
export function layExtras(races, extras, placed) {
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  const used = new Set([...placed, ...extras.flatMap((l) => l.split(","))]);
  const rng = seeded("vroomillion-daily-extra");
  const tiers = extraTiers();
  const out = [...extras];
  for (let i = extras.length; i < races.length; i++) {
    const race = races[i].split(",").map((id) => byId.get(id)).filter(Boolean);
    const line = [];
    while (line.length < DAILY_EXTRAS) {
      const pick = pickExtra(tiers, used, [...race, ...line], rng);
      if (!pick) break; // the game fills what's missing on the day (racepick.js dailyExtras)
      used.add(pick.id);
      CYCLE_KEYS?.add(famKey(pick));
      line.push(pick);
    }
    out.push(line.map((f) => f.id).join(","));
  }
  return out;
}
// --swap-unruled: each extra that has no Wikidata rule on every wording gives way to one that does
export function swapExtras(races, extras, placed, bad = (f) => !dailyOk(f)) {
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  const used = new Set([...placed, ...extras.flatMap((l) => l.split(","))]);
  const rng = seeded("vroomillion-daily-extra-swap");
  const tiers = extraTiers();
  let swapped = 0;
  const out = extras.map((line, i) => {
    const race = (races[i] || "").split(",").map((id) => byId.get(id)).filter(Boolean);
    const keep = line.split(",").filter(Boolean).map((id) => byId.get(id)).filter((f) => f && !bad(f) && extraFits(f, [...race]));
    const kept = [];
    for (const f of keep) if (extraFits(f, [...race, ...kept])) kept.push(f);
    const missing = line.split(",").filter(Boolean).length - kept.length;
    for (let k = 0; k < missing; k++) {
      const pick = pickExtra(tiers, used, [...race, ...kept], rng);
      if (!pick) { console.log(`no extra fits day ${i + 1}`); break; }
      used.add(pick.id); CYCLE_KEYS?.add(famKey(pick)); kept.push(pick); swapped++;
    }
    return kept.map((f) => f.id).join(",");
  });
  console.log(`extras swapped for rule-backed ones: ${swapped}`);
  return out;
}

async function main() {
  const file = new URL("../public/vroomillion/js/catalog/daily-order.js", import.meta.url);
  let start = "2026-11-21", races = [];
  if (fs.existsSync(file)) ({ DAILY_START: start, DAILY_ORDER: races } = await import(file.href + "?" + Date.now()));
  const placed = new Set(races.flatMap((r) => r.split(",")));
  // families already used as a day's extras never become a later day's saved seven
  const extraFile0 = new URL("../public/vroomillion/js/catalog/daily-extra.js", import.meta.url);
  if (fs.existsSync(extraFile0)) for (const l of (await import(extraFile0.href + "?" + Date.now())).DAILY_EXTRA) for (const id of l.split(",")) placed.add(id);
  const swapFrom = process.argv.includes("--swap-word-games") ? process.argv[process.argv.indexOf("--swap-word-games") + 1] : null;
  if (swapFrom) races = swapWordGames(races, dayNumber(swapFrom) - dayNumber(start), placed);
  if (process.argv.includes("--swap-unruled")) races = swapOut(races, 0, placed, (f) => !dailyOk(f), "families without a Wikidata rule");
  const byId0 = new Map(FAMILIES.map((f) => [f.id, f]));
  let extras0 = [];
  if (fs.existsSync(extraFile0)) ({ DAILY_EXTRA: extras0 } = await import(extraFile0.href + "?" + Date.now()));
  // twins (families on the same list) anywhere in the cycle, saved seven and extras alike: the first stays, later ones give way
  const keyOf = (id) => (byId0.has(id) ? famKey(byId0.get(id)) : id);
  const firstSeen = new Map(), dupIds = new Set();
  for (let i = 0; i < Math.max(races.length, extras0.length); i++) for (const id of [...(races[i] || "").split(","), ...(extras0[i] || "").split(",")].filter(Boolean)) {
    const k = keyOf(id);
    if (firstSeen.has(k) && firstSeen.get(k) !== id) dupIds.add(id); else firstSeen.set(k, id);
  }
  CYCLE_KEYS = new Set([...firstSeen.keys()]);
  if (process.argv.includes("--dedupe-twins")) races = swapOut(races, 0, placed, (f) => dupIds.has(f.id), "twin families repeated in the cycle");
  const fresh = poolFamilies("daily").filter((f) => !placed.has(f.id) && !isWordGame(f) && dailyCheckable(f) && keyFree(f));
  const added = dailyLayout(fresh.length >= 7 ? fresh : []).map((r) => r.map((f) => f.id).join(","));
  const all = [...races, ...added];
  fs.writeFileSync(file, `// The daily races in order, one line a day from DAILY_START, then round again. Written by
// tools/daily-order.mjs: lines are only ever added at the end, so a day never changes after it's played.
export const DAILY_START = "${start}";
export const DAILY_ORDER = [
${all.map((r) => `  "${r}",`).join("\n")}
];
`);
  console.log(`daily order: ${races.length} races kept, ${added.length} added, ${fresh.length - added.length * 7} families waiting for the next run`);
  const extraFile = new URL("../public/vroomillion/js/catalog/daily-extra.js", import.meta.url);
  let extras = [];
  if (fs.existsSync(extraFile)) ({ DAILY_EXTRA: extras } = await import(extraFile.href + "?" + Date.now()));
  let swapped = extras;
  if (process.argv.includes("--swap-unruled")) swapped = swapExtras(all, swapped, new Set(all.flatMap((r) => r.split(","))));
  if (process.argv.includes("--dedupe-twins")) swapped = swapExtras(all, swapped, new Set(all.flatMap((r) => r.split(","))), (f) => dupIds.has(f.id));
  const allExtras = layExtras(all, swapped, new Set(all.flatMap((r) => r.split(","))));
  fs.writeFileSync(extraFile, `// Five extra prompts for each daily race, after its saved seven (catalog/daily-order.js), one line a day in
// the same order. Written by tools/daily-order.mjs: lines are only ever added at the end, so a day never
// changes after it's played.
export const DAILY_EXTRA = [
${allExtras.map((r) => `  "${r}",`).join("\n")}
];
`);
  console.log(`daily extras: ${extras.length} lines kept, ${allExtras.length - extras.length} added`);
}
if (import.meta.url === "file://" + process.argv[1]) await main();

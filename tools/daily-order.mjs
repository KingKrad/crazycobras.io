// Fixes the order of the daily races in js/catalog/daily-order.js, so adding prompts never reshuffles a
// day that's already been played. Run after adding daily prompts: new daily families are laid out into
// new races at the end; races already in the file stay as they are. Families removed from the catalog are
// filled in by the game on the day (see dailyRace).
// Only families whose answers can really be checked go in: a Wikidata rule or long tail, dictionary
// answers, a complete list, or at least 40 hand-written answers. A family with only its dozen obvious
// answers would stall every rarer right answer, so it waits until it has more.
// No word games (rhymes, "a word that starts with"...): they have their own mode, WORD PLAY.
//   node tools/daily-order.mjs
//   node tools/daily-order.mjs --swap-word-games 2026-12-01   (also swaps the word games out of the races
//   from that day on, each for a trivia family that fits its race; only for days nobody has played yet)
import fs from "node:fs";
import { QUESTIONS } from "../public/vroomillion/js/data.js";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { RETIRED } from "../public/vroomillion/js/catalog/retired.js";
import { dailyLayout, poolFamilies, answerSlug, isWordGame, famKey, dayNumber, seeded, extraFits, DAILY_EXTRAS } from "../public/vroomillion/js/racepick.js";

const ANSWERS = new URL("../public/vroomillion/answers/", import.meta.url);
export function dailyCheckable(f) {
  if (!RETIRED.has(f.id)) return true;
  return f.prompts.some((p) => {
    const file = new URL(answerSlug(p) + ".json", ANSWERS);
    return fs.existsSync(file) && JSON.parse(fs.readFileSync(file, "utf8")).a.flat().length >= 40;
  });
}

// Each word game in races[from...] gives way to an unplaced trivia family that fits the race: a group,
// a twin and (if it can) a topic the race doesn't have yet, at most one single, and a big answer list first.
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
export function swapWordGames(races, from, placed) {
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  const rng = seeded("vroomillion-daily-swap-words");
  // spare daily families first; then, as only a few are left that aren't one-artist prompts, families from
  // CLASSIC and the themed modes with at least 40 answers (big enough to check every answer)
  const ok = (f) => !placed.has(f.id) && !isWordGame(f);
  const tiers = [
    poolFamilies("daily").filter((f) => ok(f) && dailyCheckable(f)),
    poolFamilies("classic").filter((f) => ok(f) && answerCount(f) >= 40),
    ["geo", "film", "music", "sport"].flatMap((m) => poolFamilies(m)).filter((f) => ok(f) && answerCount(f) >= 40 && f.level === 1), // well known only
  ];
  let swapped = 0;
  const out = races.map((line, i) => {
    if (i < from) return line;
    const race = line.split(",").map((id) => byId.get(id) || { id });
    for (let k = 0; k < race.length; k++) {
      if (!race[k].prompts || !isWordGame(race[k])) continue;
      const rest = race.filter((_, j) => j !== k && race[j].prompts);
      let pool = [];
      for (const spare of tiers) {
        const fits = spare.filter((f) => !placed.has(f.id) && !rest.some((p) => p.group === f.group || famKey(p) === famKey(f)) && !(f.single && rest.some((p) => p.single)));
        const newTopic = fits.filter((f) => !rest.some((p) => p.topic === f.topic));
        const from = newTopic.length ? newTopic : fits;
        const big = from.filter((f) => answerCount(f) >= 40);
        pool = big.length ? big : from;
        if (pool.length) break;
      }
      if (!pool.length) { console.log(`no trivia family fits race ${i + 1}: ${race[k].id} stays`); continue; }
      const pick = pool[Math.floor(rng() * pool.length)];
      placed.add(pick.id);
      race[k] = pick;
      swapped++;
    }
    return race.map((f) => f.id).join(",");
  });
  console.log(`word games swapped out of the daily races: ${swapped}`);
  return out;
}

// Five extra prompts for each daily race (a race to the finish line can need up to 12): lines already
// written stay as they are; a line is added for each new race. Spare checkable daily families first, then
// classic and well-known themed families with big answer lists; each family is used once, never one of
// any day's saved seven, never a word game, never a group or twin the race already has.
export function layExtras(races, extras, placed) {
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  const used = new Set([...placed, ...extras.flatMap((l) => l.split(","))]);
  const rng = seeded("vroomillion-daily-extra");
  const tiers = [
    poolFamilies("daily").filter((f) => dailyCheckable(f)),
    poolFamilies("classic").filter((f) => allAnswers(f) >= 40),
    ["geo", "film", "music", "sport", "car"].flatMap((m) => poolFamilies(m)).filter((f) => allAnswers(f) >= 40 && f.level === 1),
    ["classic", "geo", "film", "music", "sport", "car"].flatMap((m) => poolFamilies(m)).filter((f) => allAnswers(f) >= 40 && f.level <= 2),
  ].map((t) => t.filter((f) => !isWordGame(f)).sort((a, b) => (a.id < b.id ? -1 : 1)));
  const out = [...extras];
  for (let i = extras.length; i < races.length; i++) {
    const race = races[i].split(",").map((id) => byId.get(id)).filter(Boolean);
    const line = [];
    while (line.length < DAILY_EXTRAS) {
      let pick = null;
      for (const tier of tiers) {
        const fits = tier.filter((f) => !used.has(f.id) && extraFits(f, [...race, ...line]));
        const newTopic = fits.filter((f) => ![...race, ...line].some((p) => p.topic === f.topic));
        const pool = newTopic.length ? newTopic : fits;
        if (pool.length) { pick = pool[Math.floor(rng() * pool.length)]; break; }
      }
      if (!pick) break; // the game fills what's missing on the day (racepick.js dailyExtras)
      used.add(pick.id);
      line.push(pick);
    }
    out.push(line.map((f) => f.id).join(","));
  }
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
  const fresh = poolFamilies("daily").filter((f) => !placed.has(f.id) && !isWordGame(f) && dailyCheckable(f));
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
  const allExtras = layExtras(all, extras, new Set(all.flatMap((r) => r.split(","))));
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

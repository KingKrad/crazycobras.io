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
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { RETIRED } from "../public/vroomillion/js/catalog/retired.js";
import { dailyLayout, poolFamilies, answerSlug, isWordGame, famKey, dayNumber, seeded } from "../public/vroomillion/js/racepick.js";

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

async function main() {
  const file = new URL("../public/vroomillion/js/catalog/daily-order.js", import.meta.url);
  let start = "2026-11-21", races = [];
  if (fs.existsSync(file)) ({ DAILY_START: start, DAILY_ORDER: races } = await import(file.href + "?" + Date.now()));
  const placed = new Set(races.flatMap((r) => r.split(",")));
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
}
if (import.meta.url === "file://" + process.argv[1]) await main();

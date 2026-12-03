import { test } from "node:test";
import assert from "node:assert/strict";
import { QUESTIONS } from "../public/vroomillion/js/data.js";
import { carById } from "../public/vroomillion/js/cars.js";
import {
  DESTINATIONS, destinationFor, TRACKS, TRACK_LENGTH, DAILY_LENGTH, racePower, tracksFor, raceResult, compareResults, medalFor, resultText,
  TIERS, ROUNDS, classRank, blockedBy, carReach, tunedCar, normalize, buildIndex, judge, metresFor, applyFenderBender, rankedLists, onlineTier, racesToAfford,
  scaleTrack, legCap, lengthFactor, classMidPower, roundMetres, MAX_LEG, MAX_PROMPTS, xpForLevel, raceTrackFor,
  payout, soloPayout, dayKey, msUntilTomorrow, canRace, markDaily, dailyLeft, nextDaily, DAILY_RACES, deckLocked, deckNeedsClaim, LOCKED_DECKS,
} from "../public/vroomillion/js/logic.js";

const fruit = buildIndex(QUESTIONS.find((q) => q.q === "Name a fruit"));

test("every question has five non-empty tiers and enough questions for a race", () => {
  assert.ok(QUESTIONS.length >= ROUNDS * 2);
  for (const q of QUESTIONS) {
    assert.equal(q.a.length, 5, q.q);
    for (const list of q.a) assert.ok(list.length > 0, q.q);
  }
});

test("normalize strips case, accents, punctuation and leading articles", () => {
  assert.equal(normalize("  The Tempest "), "tempest");
  assert.equal(normalize("Lamborghini Huracán"), "lamborghini huracan");
  assert.equal(normalize("T-Rex"), "t rex");
  assert.equal(normalize("Buddha's Hand"), "buddhas hand");
  assert.equal(normalize("C++"), "c++");
});

test("judge ranks obvious answers low and niche answers high", () => {
  assert.equal(judge(fruit, "Apple").tier, 1);
  assert.equal(judge(fruit, "kiwi").tier, 2);
  assert.ok(judge(fruit, "durian").tier >= 2, "famous for a 'rare' fruit, so tools/rescale-rarity.mjs may move it down");
  assert.equal(judge(fruit, "Araza").tier, 5, "the prompt's one Vroomillion answer: its rarest");
  assert.equal(judge(fruit, "arazza").tier, 5, "a fixed typo of the Vroomillion answer is still a Vroomillion");
  assert.equal(judge(fruit, "Jabuticaba").tier, 4, "the other old Vroomillion answers are TURBO now");
  assert.equal(judge(fruit, "jabuticba").corrected, true);
  assert.equal(judge(fruit, "spanner").tier, 0);
  assert.equal(judge(fruit, "").tier, 0);
});

test("CRAZY MODE flips the ladder: obvious answers score most, a stall is still nothing", async () => {
  const { metresFor, effectTier, CRAZY_METRES } = await import("../public/vroomillion/js/logic.js");
  // CRAZY MODE: only the jackpot (a top-2 answer) scores 1000; other common answers 720, down to 60
  assert.equal(metresFor(1, 1, true, true), 1000);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((t) => metresFor(t, 1, true)), [0, 720, 480, 280, 120, 60]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((t) => metresFor(t, 1)), [0, 120, 280, 480, 720, 1000]);
  assert.equal(metresFor(5, 1, false, true), 1000, "top only matters in CRAZY MODE");
  assert.equal(metresFor(1, 2, true, true), Math.round(CRAZY_METRES[0] * 2));
  assert.deepEqual([0, 1, 2, 5].map((t) => effectTier(t, true)), [0, 4, 3, 1]);
  assert.equal(effectTier(1, true, true), 5);
  // the first two answers on a prompt's list are the jackpot ones, with all their spellings
  const { buildIndex, judge, isJackpot } = await import("../public/vroomillion/js/logic.js");
  const idx = buildIndex({ q: "Name a dog breed", a: [["labrador|lab", "poodle", "beagle"], ["pug"], [], [], []] });
  assert.deepEqual(["lab", "poodle", "beagle", "pug", "labradr"].map((x) => isJackpot(judge(idx, x))), [true, true, false, false, true]);
});

test("long-tail typo fix: none under 5 letters, one for 5-9, two for 10+", async () => {
  const { typoAllowance } = await import("../public/vroomillion/js/logic.js");
  assert.deepEqual([3, 4, 5, 9, 10, 20].map(typoAllowance), [0, 0, 1, 1, 2, 2]);
});

test("judge accepts aliases, plurals and small typos", () => {
  assert.equal(judge(fruit, "dragonfruit").display, "dragon fruit");
  assert.equal(judge(fruit, "bananas").tier, 1);
  assert.equal(judge(fruit, "pomegranite").display, "pomegranate");
  assert.equal(judge(fruit, "fgi").tier, 0, "three-letter words get no typo forgiveness");
});

test("autocorrect snaps close misspellings to the real answer", () => {
  const cases = { banan: "banana", durain: "durian", jabuticba: "jabuticaba", rasberry: "raspberry", passionfrut: "passion fruit", "pine apple": "pineapple", strawbery: "strawberry" };
  for (const [typed, want] of Object.entries(cases)) {
    const r = judge(fruit, typed);
    assert.equal(r.display, want, typed);
    assert.equal(r.corrected, true, typed);
  }
  assert.equal(judge(fruit, "apple").corrected, undefined, "exact answers are not marked corrected");
  for (const junk of ["spanner", "zzzz", "keyboard", "car", "bread", "honey"]) assert.equal(judge(fruit, junk).tier, 0, junk);
  const music = buildIndex(QUESTIONS.find((q) => q.q === "Name a musical instrument"));
  assert.equal(judge(music, "hello").tier, 0, "a different first letter is not a typo");
  assert.equal(judge(music, "flate").display, "flute", "5+ letters forgive a wrong letter");
  assert.equal(judge(music, "harb").tier, 0, "4-letter words don't forgive a wrong letter");
  assert.equal(judge(fruit, "peech").display, "peach");
  assert.equal(judge(music, "violn").display, "violin");
});

test("a doubled letter on a short answer is offered as a fix, the way the comment says (\"kiwii\")", () => {
  const idx = buildIndex({ q: "Name a fruit", a: [["kiwi", "pear", "plum"], [], [], [], []] });
  assert.equal(judge(idx, "kiwii").display, "kiwi");
  assert.equal(judge(idx, "kiwii").corrected, true);
  assert.equal(judge(idx, "pearr").display, "pear");
  assert.equal(judge(idx, "kiwiz").tier, 0, "any other extra letter on a short word is still no");
});

test("a duplicated answer keeps its most common tier", () => {
  const idx = buildIndex({ q: "x", a: [["alpha"], [], [], [], ["alpha", "omega"]] });
  assert.equal(judge(idx, "alpha").tier, 1);
  assert.equal(judge(idx, "omega").tier, 5);
});

test("distance scales with tier and car power (no nitro)", () => {
  assert.equal(metresFor(0, 1.5), 0);
  assert.equal(metresFor(5, 1), 1000);
  assert.equal(metresFor(3, 2), 960);
  assert.equal(metresFor(5, 1.2), 1200);
  for (let t = 1; t < TIERS.length; t++) assert.ok(TIERS[t].metres > TIERS[t - 1].metres);
});

test("a niche answer in a starter car still beats an obvious one in the best car", () => {
  assert.ok(metresFor(3, 1.0) > metresFor(2, 1.55));
});

test("matching answers cause a fender bender: a coin toss, and the loser gets half", async () => {
  const { tossWinner, roundMetres } = await import("../public/vroomillion/js/logic.js");
  const a = judge(fruit, "durian");
  const [x, y] = applyFenderBender(a, { ...a }, 1);
  assert.equal(x.tier, a.tier, "the rarity stays");
  assert.equal(y.tier, a.tier);
  assert.ok(x.bump && y.bump);
  assert.equal(x.toss, "lost");
  assert.equal(y.toss, "won");
  assert.equal(roundMetres(x, 1), Math.round(metresFor(a.tier, 1) / 2), "the loser of the toss gets half");
  assert.equal(roundMetres(y, 1), metresFor(a.tier, 1));
  const [p, q] = applyFenderBender(judge(fruit, "apple"), judge(fruit, "pear"));
  assert.equal(p.bump, undefined);
  assert.equal(q.tier, 1);
  const [m, n] = applyFenderBender(judge(fruit, "zzz"), judge(fruit, "zzz"));
  assert.equal(m.tier, 0);
  assert.equal(n.bump, undefined);
  // online: both games work the toss out the same way from the room code and round
  assert.equal(tossWinner("ABC123:3"), tossWinner("ABC123:3"));
  const wins = new Set(Array.from({ length: 20 }, (_, i) => tossWinner("ROOM:" + i)));
  assert.deepEqual([...wins].sort(), [0, 1], "both sides can win");
});

test("one daily race for everyone, Unlimited for everything else, everything during free play", () => {
  const today = dayKey(new Date(2026, 10, 17, 9, 30));
  assert.equal(today, "2026-11-17");
  assert.equal(dayKey(new Date(2026, 0, 5)), "2026-01-05");
  const solo = { mode: "solo", deck: "classic" };
  assert.equal(DAILY_RACES, 1);
  assert.ok(canRace({}, today, { daily: 1 }, false), "the daily race is free");
  assert.ok(!canRace({}, today, { daily: 2 }, false), "only one");
  assert.ok(!canRace({}, today, solo, false), "a regular race needs Unlimited");
  const one = { daily: markDaily({}, today, 1, 4321) };
  assert.deepEqual(one.daily, { day: today, done: { 1: 4321 } });
  assert.ok(!canRace(one, today, { daily: 1 }, false), "once a day");
  assert.equal(dailyLeft(one, today), 0);
  assert.equal(nextDaily(one, today), 0);
  assert.ok(canRace(one, "2026-11-18", { daily: 1 }, false), "new day, new daily race");
  assert.ok(!canRace({}, today, { mode: "versus", deck: "classic" }, false), "VERSUS needs Unlimited");
  assert.ok(!canRace({}, today, { mode: "solo", deck: "hard" }, false), "HARD MODE needs Unlimited");
  assert.ok(canRace({ unlimited: true }, today, { mode: "versus", deck: "hard" }, false), "unlimited");
  assert.ok(canRace({}, today, solo, true), "free play");
  assert.equal(msUntilTomorrow(new Date(2026, 10, 17, 23, 0, 0)), 60 * 60 * 1000);
});

test("GEARHEAD and HARD MODE are locked for free players in every form; paid players and free play get them", () => {
  const today = "2026-12-03", free = {}, paid = { unlimited: true };
  assert.deepEqual(LOCKED_DECKS, ["car", "hard"]);
  for (const deck of LOCKED_DECKS) {
    assert.ok(deckLocked(free, deck, false), deck + " is locked");
    for (const mode of ["solo", "versus"]) assert.ok(!canRace(free, today, { mode, deck }, false), `${mode} ${deck} can't start`);
    // not even as "the daily race": a daily kind that names a locked deck is refused too
    assert.ok(!canRace(free, today, { daily: 1, deck }, false), "daily + " + deck);
    assert.ok(!deckLocked(paid, deck, false) && canRace(paid, today, { mode: "solo", deck }, false), deck + " opens with Unlimited");
    assert.ok(!deckLocked(free, deck, true) && canRace(free, today, { mode: "solo", deck }, true), deck + " opens in free play");
  }
  // CLASSIC isn't a locked deck, and the daily race is still free
  assert.ok(!deckLocked(free, "classic", false) && canRace(free, today, { daily: 1 }, false));
});

test("WORD PLAY needs a claim from a free player (its one free race), and is plain Unlimited for a paid one", () => {
  const today = "2026-12-03";
  assert.ok(deckNeedsClaim({}, "words", false), "free: goes through the claim");
  assert.ok(!canRace({}, today, { mode: "solo", deck: "words" }, false), "no plain start without the claim");
  assert.ok(!deckNeedsClaim({ unlimited: true }, "words", false) && canRace({ unlimited: true }, today, { mode: "solo", deck: "words" }, false));
  assert.ok(!deckNeedsClaim({}, "classic", false) && !deckNeedsClaim({}, "car", false), "only WORD PLAY has the one free race");
});

test("solo prize money grows with the car class and niche answers", () => {
  const starter = carById("rustbucket");
  const hyper = carById("chiron");
  assert.deepEqual(soloPayout(3000, starter, [1, 2, 3]), { base: 6000, bonus: 0, total: 6000, rate: 2 });
  assert.equal(soloPayout(3000, starter, [4, 5]).bonus, Math.round(6000 * 0.35));
  assert.equal(soloPayout(1000, hyper, [3]).rate, 6, "class S earns $6 a metre");
  assert.equal(soloPayout(0, hyper, [0, 0]).total, 0);
});

test("payout rewards winning and niche answers", () => {
  assert.deepEqual(payout(1000, true, [1, 2, 3]), { base: 1000, bonus: 0, total: 1000 });
  assert.deepEqual(payout(1000, false, [4, 5]), { base: 200, bonus: 280, total: 480 });
});

const q = (text) => buildIndex(QUESTIONS.find((x) => x.q === text));

test("extra words in front of a real answer still count", () => {
  const parts = q("Name a part of a car");
  assert.equal(judge(parts, "air intake").tier, 2);
  const r = judge(parts, "front bumper");
  assert.equal(r.tier, 2);
  assert.equal(r.display, "front bumper", "shows what the player typed");
  assert.equal(r.key, "bumper", "but matches on the real answer for fender benders");
  assert.ok(judge(q("Name a car model"), "Ford Mustang").tier > 0);
  assert.ok(judge(q("Name a colour"), "dark green").tier > 0);
  assert.equal(judge(fruit, "apple pie").tier, 0, "the last word has to be the answer");
  assert.equal(judge(fruit, "purple passion fruit").key, "passion fruit", "answers ending in a category word still work");
  // every answer in the bank still works with an extra word in front
  for (const x of QUESTIONS) {
    const idx = buildIndex(x);
    for (const e of x.a.flat()) {
      const d = e.split("|")[0];
      if (normalize(d).length < 2) continue; // single letters ("C", "R") only count on their own
      assert.ok(judge(idx, "super " + d).tier > 0, `${x.q}: "super ${d}"`);
    }
  }
});

test("a word in front that makes a different thing doesn't count as the answer", () => {
  // "dung beetle" isn't the VW Beetle or Blue Beetle
  assert.equal(judge(q("Name a car model"), "dung beetle").tier, 0);
  assert.equal(judge(q("Name a superhero"), "dung beetle").tier, 0);
  // but it's a real insect, rarer than plain "beetle"
  const insect = q("Name an insect");
  assert.ok(judge(insect, "dung beetle").tier > judge(insect, "beetle").tier);
  // plain describing words still leave the answer as it is
  assert.ok(judge(q("Name a car model"), "red beetle").tier > 0);
  // a word from the end of another answer isn't a describing word: "triumph stag" doesn't make "stag beetle" a car
  assert.equal(judge(q("Name a car model"), "stag beetle").tier, 0);
});

test("a category word at the end only drops off when it belongs to the prompt", () => {
  assert.equal(judge(q("Name a mythical being"), "dragon fruit").tier, 0, "dragon fruit isn't a dragon");
  assert.equal(judge(q("Name an animal that lives in the ocean"), "squid game").tier, 0, "squid game isn't a squid");
  assert.equal(judge(q("Name a dessert"), "jelly fish").tier, 0, "a jellyfish isn't jelly");
  assert.equal(judge(q("Name a farm animal"), "cat fish").tier, 0, "a catfish isn't a cat");
  assert.ok(judge(q("Name an animal that lives in the ocean"), "salmon fish").tier > 0);
  assert.ok(judge(q("Name a pizza topping"), "mozzarella cheese").tier > 0);
  assert.ok(judge(q("Name a famous race track"), "monza circuit").tier > 0);
});

test("on a starts-with prompt, the answer as typed has to start with the letter", () => {
  const bear = buildIndex({ q: "Name an animal that starts with B", a: [["bear", "bee"], [], [], [], []] });
  assert.equal(judge(bear, "red bear").tier, 0);
  assert.ok(judge(bear, "brown bear").tier > 0);
  const bcm = buildIndex({ q: "Name a bug or insect that starts with B, C or M", a: [["beetle", "cricket", "moth"], [], [], [], []] });
  assert.equal(judge(bcm, "dung beetle").tier, 0);
  assert.ok(judge(bcm, "black beetle").tier > 0);
});

test("a trailing category word is ignored", () => {
  assert.equal(judge(q("Name a river"), "Nile River").display, "nile");
  assert.equal(judge(q("Name a famous race track"), "Monza Circuit").display, "monza");
  assert.equal(judge(q("Name an engine type or layout"), "V8 engine").display, "v8");
  assert.equal(judge(q("Name a tree"), "oak tree").display, "oak");
});

test("no answer appears in two tiers of the same question", () => {
  for (const x of QUESTIONS) {
    const seen = new Map();
    x.a.forEach((list, t) => list.forEach((e) => e.split("|").forEach((f) => {
      const k = normalize(f);
      if (!k) return;
      assert.ok(!seen.has(k) || seen.get(k) === t, `${x.q}: "${f}" in tiers ${seen.get(k) + 1} and ${t + 1}`);
      seen.set(k, t);
    })));
  }
});

test("part of a longer answer is fixed to the full answer and scores the same", () => {
  const beatles = buildIndex(QUESTIONS.find((x) => x.q === "Name a Beatles song"));
  for (const typed of ["Eleanor ", "eleanor", "rigby", "elanor"]) {
    const r = judge(beatles, typed);
    assert.equal(r.display, "eleanor rigby", typed);
    assert.ok(r.corrected && r.partial, "shown as a fix to confirm");
    assert.equal(r.tier, judge(beatles, "eleanor rigby").tier, "same tier as typing it in full");
  }
  assert.equal(judge(beatles, "banana").tier, 0, "a word that isn't in any answer doesn't count");
  assert.equal(judge(beatles, "love").tier, 0, "too vague a word doesn't count");
  const fruit = buildIndex(QUESTIONS.find((x) => x.q === "Name a fruit"));
  assert.equal(judge(fruit, "dragon").display, "dragon fruit");
});

test("CLASSIC PASSPORT places get further away and need better cars; the last one is exclusive", () => {
  for (let i = 1; i < DESTINATIONS.length; i++) {
    assert.ok(DESTINATIONS[i].min > DESTINATIONS[i - 1].min);
    assert.ok(classRank(DESTINATIONS[i].cls) >= classRank(DESTINATIONS[i - 1].cls), "never an easier car further on");
  }
  const beater = carById("rustbucket"), hyper = carById("chiron"), legend = carById("golden");
  assert.equal(destinationFor(0, beater).id, "scrapyard");
  assert.equal(destinationFor(30000, beater).id, "beach", "a beater can't get past the beach, however far it goes");
  assert.equal(blockedBy(30000, beater).id, "city");
  assert.equal(destinationFor(30000, hyper).id, "moon");
  assert.equal(destinationFor(40000, legend).id, "vroomcity");
  assert.equal(carReach(beater).id, "beach");
  const top = DESTINATIONS.at(-1);
  assert.ok(top.exclusive);
  // the same great answers go much further in a better car
  const great = metresFor(4, 1) * 7;
  assert.ok(metresFor(4, hyper.power) * 7 > 4 * great);
  // starter car: about 3 races of average answers buys the first class C car
  const avg = soloPayout(metresFor(2, 1) * 4 + metresFor(3, 1) * 3, beater, [2, 2, 2, 2, 3, 3, 3]).total;
  assert.ok(avg * 4 > carById("wrangler").price);
});

test("category words are dropped only where they fit the prompt", () => {
  const idx = (n) => buildIndex(QUESTIONS.find((x) => x.q === n));
  assert.equal(judge(idx("Name a sauce or condiment"), "ketchup sauce").display, "ketchup");
  assert.equal(judge(idx("Name an ice cream flavour"), "chocolate ice cream").tier, judge(idx("Name an ice cream flavour"), "chocolate").tier);
  assert.equal(judge(idx("Name an ice cream flavour"), "mint flavour").display, "mint");
  assert.equal(judge(idx("Name a fruit"), "banana fruit").display, "banana");
  assert.equal(judge(idx("Name a fruit"), "apple pie").tier, 0, "pie isn't a fruit word");
  assert.ok(judge(idx("Name a dessert"), "apple pie").tier > 0);
});

test("long-tail (deep) answers count instantly, and long typos snap to them only as a last resort", () => {
  const index = buildIndex(QUESTIONS.find((x) => x.q === "Name a sauce or condiment"));
  index.deep = new Map([["mayochup", { tier: 4, display: "mayochup" }], ["zakarpattia honey", { tier: 4, display: "zakarpattia honey" }]]);
  assert.equal(judge(index, "Mayochup").tier, 4);
  assert.equal(judge(index, "mayochups").tier, 4, "a plural still counts");
  assert.equal(judge(index, "ketchup").tier, 1, "the hand-written tier wins");
  const fixed = judge(index, "mayochop");
  assert.equal(fixed.display, "mayochup", "a typo of a long-tail answer is fixed");
  assert.ok(fixed.corrected && fixed.tier === 4);
  assert.equal(judge(index, "ketchap").display.toLowerCase(), "ketchup", "the well-known list is tried first");
  assert.equal(judge(index, "mayoc").tier, 0, "short typos never reach the long tail");
  index.letter = "k";
  assert.equal(judge(index, "mayochup").tier, 0, "starting-with twists still need the letter");
});

test("car levels add power (no nitro) but never change the class; old upgrades become levels", async () => {
  const { levelFor, xpForLevel, migrateUpgrades, MAX_LEVEL } = await import("../public/vroomillion/js/logic.js");
  const car = carById("rustbucket");
  assert.equal(levelFor(0), 1);
  assert.equal(levelFor(xpForLevel(5)), 5);
  assert.equal(levelFor(1e9), MAX_LEVEL, "levels are capped");
  const t = tunedCar(car, { rustbucket: xpForLevel(10) });
  assert.equal(t.level, 10);
  assert.equal(t.power, Math.round(car.power * 1.225 * 100) / 100);
  assert.equal(t.nitro, undefined);
  assert.equal(t.cls, "D");
  assert.equal(destinationFor(30000, t).id, "beach", "still can't leave the beach");
  assert.equal(tunedCar(car, {}).power, car.power);
  const m = migrateUpgrades({ cash: 5, upgrades: { rustbucket: { engine: 3, nitro: 2 } } });
  assert.equal(m.upgrades, undefined);
  assert.equal(levelFor(m.carXp.rustbucket), 10);
});

test("an answer with a word in front of a common answer is never much rarer than it", () => {
  const breakfast = buildIndex(QUESTIONS.find((x) => x.q === "Name a breakfast food"));
  assert.equal(judge(breakfast, "pancakes").tier, 1);
  assert.ok(judge(breakfast, "blueberry pancakes").tier <= 2, "blueberry pancakes at most one above pancakes");
  const pancake = buildIndex(QUESTIONS.find((x) => x.q === "Name a type of pancake"));
  assert.equal(judge(pancake, "blueberry pancakes").tier, 1);
  pancake.deep = new Map([["chocolate chip banana pancake", { tier: 4, display: "chocolate chip banana pancake" }]]);
  assert.ok(judge(pancake, "chocolate chip banana pancake").tier <= 2, "the long tail too");
});

test("the rare-answer hint only suggests answers that really score their tier", async () => {
  const { exampleAnswer } = await import("../public/vroomillion/js/logic.js");
  const q = { q: "Name a tree", a: [["oak", "pine"], [], [], ["huon pine", "wollemi", "kauri"], ["bristlecone"]] };
  const idx = buildIndex(q);
  assert.equal(judge(idx, "huon pine").tier, 2, "capped by modifierCap");
  // never the prompt's one Vroomillion answer, never one that scores lower than its tier
  for (let i = 0; i < 30; i++) assert.ok(["wollemi", "kauri"].includes(exampleAnswer(q, 4, Math.random, idx)));
  assert.equal(exampleAnswer({ q: "x", a: [[], [], [], [], []] }, 4), "", "nothing to show when the answers didn't load");
});

test("a prompt is shown with the right a / an", async () => {
  const { article, withArticle } = await import("../public/vroomillion/js/logic.js");
  const cases = { "NFL team": "an", "F1 driver": "an", "R&B singer": "an", "X-Men movie": "an", "HBO show": "an", "US state": "a", "U2 song": "a",
    "UNESCO World Heritage Site": "a", "NASCAR driver": "a", "LEGO set": "a", "SZA song": "a", "university": "a", "unit of time": "a", "one-hit wonder": "a",
    "One Direction song": "a", "Euphoria character": "a", "'80s band": "an", "'90s band": "a", "8-bit game": "an", "Adam Sandler movie": "an", "ugly animal": "an",
    "hour of the day": "an", "Usher song": "an", "Italian dish": "an", "Hogwarts house": "a", "2000s pop star": "a" };
  for (const [subject, want] of Object.entries(cases)) assert.equal(article(subject), want, subject);
  assert.equal(withArticle("Name a Adam Sandler movie"), "Name an Adam Sandler movie");
  assert.equal(withArticle("Name an One Direction song"), "Name a One Direction song");
  assert.equal(withArticle("Name a fruit"), "Name a fruit");
  assert.equal(withArticle("Name another fruit"), "Name another fruit");
});

test("a damaged save's counts go back to numbers (no \"$NaN\")", async () => {
  const { cleanCounts } = await import("../public/vroomillion/js/logic.js");
  const s = cleanCounts({ cash: "abc", best: NaN, races: null, wins: -3, vrooms: 2, deep: Infinity, owned: [] });
  assert.deepEqual([s.cash, s.best, s.races, s.wins, s.vrooms, s.deep], [0, 0, 0, 0, 2, 0]);
  assert.deepEqual(s.owned, ["rustbucket"], "never an empty garage");
  assert.equal(cleanCounts({ cash: 1234, owned: ["rustbucket", 5, "zippy"] }).cash, 1234);
  assert.deepEqual(cleanCounts({ owned: ["rustbucket", 5, "zippy"] }).owned, ["rustbucket", "zippy"]);
});

test("hand-picked top answers fix Wikidata-built prompts", () => {
  const tier = (q, a) => judge(buildIndex(QUESTIONS.find((x) => x.q === q)), a).tier;
  assert.equal(tier("Name a baseball player", "babe ruth"), 1);
  assert.ok(tier("Name a baseball player", "george h. w. bush") >= 3, "famous, but not as a baseball player");
  assert.equal(tier("Name a butterfly", "monarch"), 1);
  assert.equal(tier("Name an airport", "jfk"), 1);
  assert.equal(tier("Name a type of pancake", "blueberry"), 1);
  assert.equal(tier("Name a US state capital", "montpelier"), 5, "the rarest of its Vroomillion answers is the one");
  assert.equal(tier("Name a US state capital", "pierre"), 4, "the rest of them are TURBO");
  for (const q of QUESTIONS) assert.ok(q.a.every((l) => l.length), q.q + " has an empty tier");
});

// ---------- prompt families, groups, topics ----------
import { pickRace, dailyRace, dailyLayout, famKey, familyOf, poolFamilies, isWordGame } from "../public/vroomillion/js/racepick.js";
import { FAMILIES, TOPICS } from "../public/vroomillion/js/catalog/index.js";
import { QUESTIONS as ALL_Q } from "../public/vroomillion/js/data.js";

test("catalog: every family has a known topic, level and pool, and no prompt is in two families", () => {
  const seen = new Map();
  const ids = new Set();
  for (const f of FAMILIES) {
    assert.ok(!ids.has(f.id), "duplicate family id " + f.id); ids.add(f.id);
    assert.ok([1, 2, 3].includes(f.level), f.id + " level");
    assert.ok(f.pools.every((p) => ["main", "daily", "car", "hard", "geo", "film", "music", "sport", "xmas"].includes(p)), f.id + " pools");
    if (!f.pools.every((p) => p === "car")) assert.ok(TOPICS.includes(f.topic), f.id + " topic " + f.topic);
    for (const p of f.prompts) { assert.ok(!seen.has(p), `${p} is in ${seen.get(p)} and ${f.id}`); seen.set(p, f.id); }
    if (f.pools.includes("daily")) assert.ok(!f.pools.some((p) => p === "main" || p === "hard"), f.id + ": daily families are only for the daily race");
  }
});

test("catalog: a twin points at a real family in the same pools (so 'never similar' holds across Unlimited and daily)", () => {
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  for (const f of FAMILIES.filter((x) => x.key !== x.id)) {
    const main = byId.get(f.key);
    assert.ok(main, `${f.id} is a twin of unknown ${f.key}`);
    assert.deepEqual([...f.pools].sort(), [...main.pools].sort(), `${f.id} and ${f.key} must share pools`);
  }
});

test("catalog: every prompt the game already had is in a family", () => {
  const missing = ALL_Q.filter((q) => !familyOf(q.q)).map((q) => q.q);
  assert.deepEqual(missing, []);
});

test("races: no family twice, no group twice, at most one single, seven topics when the pool allows", () => {
  for (const mode of ["classic", "car", "hard"]) {
    let seen = [];
    const total = poolFamilies(mode).length;
    for (let r = 0; r < 200 && seen.length + 7 <= total; r++) {
      const race = pickRace(mode, seen, 7, Math.random);
      assert.equal(race.length, 7);
      const keys = race.map((x) => famKey(x.family));
      assert.ok(keys.every((k) => !seen.includes(k)), `${mode} race ${r + 1} repeats a family while fresh ones are left`);
      if (mode === "classic") {
        const groups = race.map((x) => x.family.group);
        assert.equal(new Set(groups).size, 7, `${mode}: two from one group: ${groups}`);
        assert.ok(race.filter((x) => x.family.single).length <= 1);
      }
      seen = [...seen, ...keys];
      if (r > 3) break; // a few full races are enough per run; the counts are checked below
    }
  }
  // with plenty left, CLASSIC races cover seven different topics
  const race = pickRace("classic", [], 7, Math.random);
  assert.equal(new Set(race.map((x) => x.family.topic)).size, 7);
});

test("themed modes: no repeat while fresh prompts are left, even after the easy ones run out", () => {
  let x = 7;
  const rng = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const mode of ["geo", "film", "music", "sport", "xmas"]) {
    const keys = new Set(poolFamilies(mode).map(famKey));
    let seen = [];
    for (let r = 0; keys.size - new Set(seen).size >= 7; r++) {
      const race = pickRace(mode, seen, 7, rng);
      assert.equal(race.length, 7);
      const had = new Set(seen);
      const rep = race.filter((p) => had.has(famKey(p.family))).map((p) => p.family.id);
      assert.deepEqual(rep, [], `${mode} race ${r + 1} repeats with ${keys.size - had.size} fresh left`);
      for (const p of race) seen = [...seen.filter((k) => k !== famKey(p.family)), famKey(p.family)];
    }
  }
});

test("races: once everything is used, the oldest-seen families come back first", () => {
  const fams = parseTiny();
  const seen = fams.map((f) => famKey(f)); // all seen, first ones oldest
  const race = pickRace("classic", seen, 2, () => 0.99, { families: fams });
  assert.deepEqual(race.map((x) => x.family.id).sort(), ["a/a", "b/b"]);
});
function parseTiny() {
  return ["a", "b", "c", "d"].map((x, i) => ({ id: `${x}/${x}`, group: x, topic: TOPICS[i], level: 1, pools: ["main"], single: false, prompts: ["Name " + x] }));
}

test("daily race: the same seven for everyone on a day, different the next day, seven groups", () => {
  const a = dailyRace("2026-12-01").map((x) => x.prompt);
  assert.deepEqual(dailyRace("2026-12-01").map((x) => x.prompt), a);
  assert.notDeepEqual(dailyRace("2026-12-02").map((x) => x.prompt), a);
  // once the daily pool is full size (a year of races), every daily race has seven different groups
  if (poolFamilies("daily").length >= 7 * 300) for (const race of dailyLayout()) assert.equal(new Set(race.map((f) => f.group)).size, 7);
});

test("daily order: fixed, every daily family at most once, seven groups a race, new families laid out", async () => {
  const { DAILY_START, DAILY_ORDER } = await import("../public/vroomillion/js/catalog/daily-order.js");
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  const seen = new Set();
  for (const line of DAILY_ORDER) {
    const ids = line.split(",");
    assert.equal(ids.length, 7, line);
    for (const id of ids) { assert.ok(!seen.has(id), "twice: " + id); seen.add(id); }
    const fams = ids.map((id) => byId.get(id)).filter(Boolean);
    assert.equal(new Set(fams.map((f) => f.group)).size, fams.length, line);
    if (DAILY_ORDER.indexOf(line) >= 2) assert.ok(fams.filter(isWordGame).length <= 1, "two word games: " + line);
  }
  // nearly every listed family still exists, and nearly every daily family is listed (run tools/daily-order.mjs)
  assert.ok([...seen].filter((id) => !byId.has(id)).length < 20);
  // (word games and one-artist prompts beyond one a race wait for more prompts; a family with only its dozen obvious answers stays
  // out of new daily races: tools/daily-order.mjs dailyCheckable)
  const { dailyCheckable } = await import("../tools/daily-order.mjs");
  assert.ok(poolFamilies("daily").filter((f) => !seen.has(f.id) && !isWordGame(f) && !f.single && dailyCheckable(f)).length < 50, "run node tools/daily-order.mjs");
  // the start day gets the first line
  assert.deepEqual(dailyRace(DAILY_START).slice(0, 7).map((x) => x.family.id), DAILY_ORDER[0].split(","));
});

test("catalog: every family has answers (built into the game, or an answers/<prompt>.json file)", async () => {
  const fs = await import("node:fs");
  const { answerSlug } = await import("../public/vroomillion/js/racepick.js");
  const have = new Set(ALL_Q.map((q) => q.q));
  const missing = FAMILIES.filter((f) => !f.prompts.some((p) => have.has(p) || fs.existsSync(new URL(`../public/vroomillion/answers/${answerSlug(p)}.json`, import.meta.url))));
  assert.deepEqual(missing.map((f) => f.id), []);
});

test("answer files: five tiers, the obvious answers in TRAFFIC, no 'not this' notes left in", async () => {
  const fs = await import("node:fs");
  const dir = new URL("../public/vroomillion/answers/", import.meta.url);
  for (const f of fs.readdirSync(dir)) {
    const d = JSON.parse(fs.readFileSync(new URL(f, dir), "utf8"));
    assert.equal(d.a.length, 5, f);
    assert.ok(d.a[0].length >= 5, f + ": TRAFFIC");
    // hand-written notes only: lists built from Wikidata (live) have real titles such as "Check Yes or No"
    const hand = d.live ? [d.a[0]] : d.a;
    for (const t of hand) for (const e of t) assert.ok(!/ no$/.test(e) || /^(oh|uh|dr\.?) no$/.test(e), `${f}: ${e}`);
  }
});

test("account progress merges with a device's save without losing anything earned", async () => {
  const { mergeProgress } = await import("../public/vroomillion/js/logic.js");
  const fresh = { cash: 0, owned: ["rustbucket"], races: 0, passport: {}, seen: ["x"], muted: true };
  const acct = { cash: 800, owned: ["rustbucket", "van"], races: 10, best: 3000, passport: { town: 2000 }, carXp: { van: 2000 }, savedAt: 1 };
  // a new device takes the account's progress, keeps its own history and settings
  const m = mergeProgress(fresh, acct);
  assert.equal(m.cash, 800); assert.deepEqual(m.owned, ["rustbucket", "van"]); assert.deepEqual(m.seen, ["x"]); assert.equal(m.muted, true);
  // no account copy yet, or an empty one: the device keeps its own
  assert.equal(mergeProgress(acct, null), acct);
  assert.equal(mergeProgress(acct, fresh).cash, 800);
  // both played: the more-played save leads, cars, stamps, bests and car XP combine
  const dev = { cash: 50, owned: ["rustbucket", "truck"], races: 3, best: 4000, passport: { town: 500, beach: 700 }, carXp: { van: 9000 }, savedAt: 9 };
  const both = mergeProgress(dev, acct);
  assert.equal(both.cash, 800);
  assert.equal(both.races, 10);
  assert.deepEqual(both.owned.sort(), ["rustbucket", "truck", "van"]);
  assert.deepEqual(both.passport, { town: 2000, beach: 700 });
  assert.equal(both.best, 4000);
  assert.equal(both.carXp.van, 9000);
});

test("DEAN'S MAZZY: gift-only, and the best car in the game by a big margin", async () => {
  const { CARS, GIFT_CARS, carById } = await import("../public/vroomillion/js/cars.js");
  const mazzy = carById("mazzy");
  assert.equal(mazzy.name, "DEAN'S MAZZY");
  assert.deepEqual(GIFT_CARS, ["mazzy", "tessy", "hondeezy", "nico", "zig", "audi5k"]);
  assert.equal(carById("zig").name, "ZIG'S WHIP");
  assert.equal(carById("nico").name, "NICO'S CRAZY CAR");
  assert.equal(carById("hondeezy").name, "A-DOG'S HONDEEZY");
  assert.equal(carById("tessy").name, "AMELIA'S TESSY");
  // AMELIA'S TESSY has UNLIMITED power: x1,000 in solo and 2-player, but the gift-car top power where
  // scores are compared (the daily race, online races)
  const { fairCar } = await import("../public/vroomillion/js/cars.js");
  const tessy = carById("tessy");
  assert.ok(tessy.unlimited && tessy.power >= 1000);
  assert.equal(fairCar(tessy).power, mazzy.power, "in the daily race it ties with the other top gift car");
  assert.equal(fairCar(mazzy), mazzy, "other cars race as they are");
  assert.equal(mazzy.price, 0);
  assert.equal(mazzy.cls, "X");
  const next = Math.max(...CARS.filter((c) => !c.giftOnly).map((c) => c.power));
  assert.ok(mazzy.power >= next * 1.4, `${mazzy.power} vs ${next}`);
  assert.equal(mazzy.nitro, undefined, "no nitro charges any more");
});

test("the car collection: about 80 to earn, rarities, premium cars no faster than their class", async () => {
  const { CARS, COLLECTION, PREMIUM, rarityOf, paintsFor } = await import("../public/vroomillion/js/cars.js");
  assert.ok(COLLECTION.length >= 75, String(COLLECTION.length));
  assert.equal(new Set(CARS.map((c) => c.id)).size, CARS.length, "unique ids");
  for (const c of CARS) assert.ok(["COMMON", "RARE", "EPIC", "LEGENDARY", "ONE OF A KIND", "CHRISTMAS '26"].includes(rarityOf(c)), c.id);
  for (const p of PREMIUM) {
    const top = Math.max(...CARS.filter((c) => c.cls === p.cls && !c.premium && !c.giftOnly && !c.exclusive).map((c) => c.power));
    assert.ok(p.power < top, `${p.id} must not be the best of class ${p.cls}`);
    assert.ok(p.premium <= 500);
  }
  for (const c of CARS) assert.equal(new Set(paintsFor(c)).size, 4, c.id + " has 4 different paints");
});

test("quests: three daily quests a day, only ones the player can do, progress and claims", async () => {
  const { DAILY, dealDaily, questState, raceEvents, addEvents, progressOf, claimable, MILESTONES } = await import("../public/vroomillion/js/quests.js");
  const a = dealDaily("2026-12-01", { unlimited: false, xmas: false });
  assert.equal(a.length, 3);
  assert.deepEqual(a, dealDaily("2026-12-01", { unlimited: false, xmas: false }), "the same three all day");
  for (const id of a) { const q = DAILY.find((d) => d.id === id); assert.ok(!q.unl && !q.xmas, id + " needs something a free player hasn't got"); }
  const save = { races: 12, owned: ["rustbucket"] };
  const q = questState(save, "2026-12-01", { unlimited: true, xmas: true });
  const ev = raceEvents({ daily: true, themed: "xmas", xmas: true, won: false, tiers: [1, 3, 4, 0, 2, 5, 1], result: { finished: false, prompts: 7 } });
  assert.equal(ev.right, 6); assert.equal(ev.tier4, 2); assert.equal(ev.clean, 0); assert.equal(ev.six, 0); assert.equal(ev.xmcity, 6);
  addEvents(q, ev, { xmasOn: true });
  assert.equal(q.prog["x-races"], 1);
  addEvents(q, { xmcity: 50 }, { xmasOn: true });
  assert.equal(q.prog["x-cities"], 25, "progress stops at the goal");
  const m10 = MILESTONES.find((m) => m.id === "m-10");
  assert.equal(progressOf(q, m10, save), 10); assert.ok(claimable(q, m10, save));
  q.claimed.push("m-10"); assert.ok(!claimable(q, m10, save));
  // a new day: new daily quests, yesterday's progress on them gone, Christmas and milestones kept
  q.prog[q.daily[0]] = 1;
  const old = q.daily[0];
  questState(save, "2026-12-02", { unlimited: true, xmas: true });
  assert.ok(!save.quests.prog[old] || save.quests.daily.includes(old));
  assert.equal(save.quests.prog["x-cities"], 25); assert.ok(save.quests.claimed.includes("m-10"));
});

test("the Christmas cars: event cars outside the garage collection, four from presents", async () => {
  const { EVENT_CARS, COLLECTION, rarityOf } = await import("../public/vroomillion/js/cars.js");
  assert.equal(EVENT_CARS.filter((c) => c.drop).length, 4);
  assert.ok(EVENT_CARS.some((c) => c.id === "sleigh26" && !c.drop));
  for (const c of EVENT_CARS) { assert.ok(!COLLECTION.includes(c), c.id); assert.ok(c.power > 1, c.id + " power"); assert.equal(rarityOf(c), "CHRISTMAS '26", c.id); }
});

test("CLASSIC has no word games; WORD PLAY mixes them and never takes a daily race's prompt", async () => {
  const { DAILY_ORDER } = await import("../public/vroomillion/js/catalog/daily-order.js");
  const { wordKind } = await import("../public/vroomillion/js/racepick.js");
  assert.equal(poolFamilies("classic").filter(isWordGame).length, 0);
  const words = poolFamilies("words");
  assert.ok(words.length >= 200, "word play has " + words.length);
  assert.ok(words.every(isWordGame));
  const placed = new Set(DAILY_ORDER.flatMap((r) => r.split(",")));
  assert.ok(words.every((f) => !placed.has(f.id)), "a daily race's prompt in WORD PLAY");
  const seen = [];
  for (let i = 0; i < 20; i++) {
    const race = pickRace("words", seen);
    assert.equal(race.length, 7);
    assert.ok(new Set(race.map((x) => wordKind(x.family))).size >= 4, "a race of one kind");
    seen.push(...race.map((x) => famKey(x.family)));
    assert.equal(pickRace("classic", seen).filter((x) => isWordGame(x.family)).length, 0);
  }
  assert.equal(new Set(seen).size, seen.length, "a repeat before the pool ran out");
});

test("no word games in the daily races from Dec 1, 2026 (they're in WORD PLAY)", async () => {
  const { DAILY_ORDER, DAILY_START } = await import("../public/vroomillion/js/catalog/daily-order.js");
  const { dayNumber } = await import("../public/vroomillion/js/racepick.js");
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  const from = dayNumber("2026-12-01") - dayNumber(DAILY_START);
  DAILY_ORDER.slice(from).forEach((line, i) => {
    const words = line.split(",").filter((id) => byId.has(id) && isWordGame(byId.get(id)));
    assert.deepEqual(words, [], `race ${from + i + 1}`);
  });
});

test("tracks: two per class, lengths sized for about six prompts", () => {
  assert.equal(TRACKS.length, 12);
  for (const c of ["D", "C", "B", "A", "S", "X"]) assert.equal(TRACKS.filter((t) => t.cls === c).length, 2);
  assert.deepEqual(TRACK_LENGTH, { D: 2800, C: 4100, B: 5800, A: 7700, S: 9700, X: 12100 });
  assert.equal(DAILY_LENGTH, 2400);
  assert.ok(TRACKS.find((t) => t.id === "vroomcity").exclusive);
  assert.equal(new Set(TRACKS.map((t) => t.id)).size, 12);
});

test("power is capped on lower tracks and for gift cars unless uncapped", () => {
  const d = TRACKS.find((t) => t.cls === "D"), x = TRACKS.find((t) => t.cls === "X" && !t.exclusive);
  assert.equal(racePower({ power: 4.0, cls: "S" }, d), 1.3 * 1.225);
  assert.equal(racePower({ power: 1.2, cls: "D" }, d), 1.2);
  assert.equal(racePower({ power: 5.4, cls: "X" }, x), 5.4);
  assert.equal(racePower({ power: 1000, cls: "X", giftOnly: true }, x), 6.0 * 1.225);
  assert.equal(racePower({ power: 1000, cls: "X", giftOnly: true }, x, { uncapped: true }), 1000);
  assert.deepEqual(tracksFor({ cls: "C" }).map((t) => t.cls), ["D", "D", "C", "C"]);
});

test("results: prompts first, clock breaks ties, DNFs last by distance", () => {
  const a = raceResult({ dist: 2500, length: 2400, prompts: 6, ms: 102000 });
  const b = raceResult({ dist: 2900, length: 2400, prompts: 6, ms: 130000 });
  const c = raceResult({ dist: 2000, length: 2400, prompts: 12, ms: 150000 });
  const d = raceResult({ dist: 2300, length: 2400, prompts: 9, ms: 180000 });
  assert.equal(a.finished, true);
  assert.equal(c.finished, false);
  assert.deepEqual([c, b, d, a].sort(compareResults), [a, b, d, c]);
  assert.equal(resultText(a), "FINISHED IN 6 · 1:42");
  assert.equal(resultText(c), "DNF · 2.0 OF 2.4 KM");
});

test("medals: gold in 4 or fewer, silver 5, bronze 6, none after that or for a DNF", () => {
  const r = (p, fin = true) => raceResult({ dist: fin ? 3000 : 100, length: 2800, prompts: p, ms: 60000 });
  assert.deepEqual([1, 4, 5, 6, 7].map((p) => medalFor(r(p))), ["gold", "gold", "silver", "bronze", null]);
  assert.equal(medalFor(r(3, false)), null);
});

test("car levels 5 and 10 add looks instead of nitro", async () => {
  const { levelLooks } = await import("../public/vroomillion/js/logic.js");
  assert.deepEqual(levelLooks(4), { trail: false, gold: false });
  assert.deepEqual(levelLooks(5), { trail: true, gold: false });
  assert.deepEqual(levelLooks(10), { trail: true, gold: true });
});

test("nitro is gone from the game (only old-save migration mentions it)", async () => {
  const fs = await import("node:fs");
  const dir = new URL("../public/vroomillion/js/", import.meta.url);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".js") && !f.startsWith("data") && f !== "changelog.js").map((f) => ["js/" + f, fs.readFileSync(new URL(f, dir), "utf8")]);
  files.push(["index.html", fs.readFileSync(new URL("../public/vroomillion/index.html", import.meta.url), "utf8")]);
  files.push(["style.css", fs.readFileSync(new URL("../public/vroomillion/style.css", import.meta.url), "utf8")]);
  for (const [name, text] of files) {
    const lines = text.split("\n").filter((l) => /nitro|N2O/i.test(l) && !/migrat|old save|old ENGINE|ups\?\.nitro|const \{ nitro/i.test(l));
    assert.deepEqual(lines, [], name);
  }
});

test("daily race: the saved seven first, then five extras, twelve in all, the same for everyone", async () => {
  const { DAILY_START, DAILY_ORDER } = await import("../public/vroomillion/js/catalog/daily-order.js");
  const { DAILY_EXTRA } = await import("../public/vroomillion/js/catalog/daily-extra.js");
  const { dailyRace: race, famKey: fk } = await import("../public/vroomillion/js/racepick.js");
  assert.equal(DAILY_EXTRA.length, DAILY_ORDER.length, "an extras line for every daily race");
  const placed = new Set(DAILY_ORDER.flatMap((l) => l.split(",")));
  const used = new Set();
  for (const line of DAILY_EXTRA) for (const id of line.split(",")) {
    assert.ok(!placed.has(id), "an extra is never one of the saved seven of any day: " + id);
    assert.ok(!used.has(id), "an extra is used once: " + id);
    used.add(id);
  }
  for (const day of [DAILY_START, "2026-12-01", "2027-02-14"]) {
    const r = race(day);
    assert.equal(r.length, 12, day);
    assert.equal(new Set(r.map((x) => x.family.id)).size, 12, "no family twice " + day);
    assert.equal(new Set(r.map((x) => fk(x.family))).size, 12, "no twins " + day);
    assert.deepEqual(race(day).map((x) => x.prompt), r.map((x) => x.prompt), "the same for everyone");
  }
  assert.deepEqual(race(DAILY_START).slice(0, 7).map((x) => x.family.id), DAILY_ORDER[0].split(","));
});

test("which track a race is on: daily rotates at x1, solo your pick if your car can race it, 1v1 the best car's class", async () => {
  const { raceTrackFor, TRACKS: T, DAILY_LENGTH: DL } = await import("../public/vroomillion/js/logic.js");
  const d = { cls: "D" }, s = { cls: "S" }, x = { cls: "X" };
  const daily1 = raceTrackFor({ daily: true, cars: [s], day: "2026-12-01" });
  assert.equal(daily1.length, DL);
  assert.equal(daily1.equal, true);
  assert.ok(!daily1.exclusive);
  assert.notEqual(raceTrackFor({ daily: true, cars: [s], day: "2026-12-02" }).id, daily1.id, "a new track look each day");
  assert.equal(raceTrackFor({ cars: [s], chosen: "town" }).id, "town", "a lower track is fine");
  assert.equal(raceTrackFor({ cars: [d], chosen: "moon" }).id, "scrapyard", "a class D car can't race the Moon: its own class instead");
  assert.equal(raceTrackFor({ cars: [s], chosen: null }).id, "moon");
  assert.equal(raceTrackFor({ cars: [s], chosen: null }).length, 9700);
  assert.equal(raceTrackFor({ cars: [x], chosen: "vroomcity" }).id, "comet", "VROOMILLION CITY is locked");
  assert.equal(raceTrackFor({ cars: [x], chosen: "vroomcity", cityOpen: true }).id, "vroomcity");
  assert.equal(raceTrackFor({ cars: [d, s] }).cls, "S");
  const eq = raceTrackFor({ equal: true, cars: [d, s] });
  assert.equal(eq.length, DL);
  assert.equal(eq.equal, true);
  const th = raceTrackFor({ themed: true, cars: [s] });
  assert.equal(th.length, 9700);
  assert.equal(th.id, null);
  assert.ok(T.length === 12);
});

test("VROOMILLION CITY opens with GOLD on both class S tracks", async () => {
  const { cityOpen } = await import("../public/vroomillion/js/logic.js");
  assert.equal(cityOpen({}), false);
  assert.equal(cityOpen({ moon: { medal: "gold" }, skyway: { medal: "silver" } }), false);
  assert.equal(cityOpen({ moon: { medal: "gold" }, skyway: { medal: "gold" } }), true);
});

test("track pages keep the better result and its medal", async () => {
  const { recordTrack } = await import("../public/vroomillion/js/logic.js");
  const r = (prompts, ms, finished = true) => raceResult({ dist: finished ? 3000 : 1000, length: 2800, prompts, ms });
  let t = recordTrack({}, "town", r(6, 90000));
  assert.deepEqual(t.town, { prompts: 6, ms: 90000, medal: "bronze" });
  t = recordTrack(t, "town", r(7, 20000));
  assert.deepEqual(t.town, { prompts: 6, ms: 90000, medal: "bronze" }, "a worse result doesn't replace it");
  t = recordTrack(t, "town", r(4, 120000));
  assert.deepEqual(t.town, { prompts: 4, ms: 120000, medal: "gold" });
  assert.equal(recordTrack(t, "beach", r(12, 1000, false)).beach, undefined, "a DNF doesn't stamp a page");
  assert.equal(recordTrack({}, "town", r(9, 1000)).town.medal, null, "finished, no medal: still stamped");
});

test("account progress merges track pages, keeping the better result on each", async () => {
  const { mergeProgress } = await import("../public/vroomillion/js/logic.js");
  const a = { owned: ["rustbucket"], races: 10, tracks: { town: { prompts: 5, ms: 1000, medal: "silver" }, beach: { prompts: 6, ms: 1, medal: "bronze" } } };
  const b = { owned: ["rustbucket"], races: 3, tracks: { town: { prompts: 4, ms: 9000, medal: "gold" }, moon: { prompts: 8, ms: 5, medal: null } } };
  for (const m of [mergeProgress(a, b), mergeProgress(b, a)]) {
    assert.deepEqual(m.tracks, { town: { prompts: 4, ms: 9000, medal: "gold" }, beach: { prompts: 6, ms: 1, medal: "bronze" }, moon: { prompts: 8, ms: 5, medal: null } });
  }
});

test("quests for the finish line: six prompts or fewer, no stalls or skips, stamping track pages", async () => {
  const { DAILY, raceEvents, MILESTONES } = await import("../public/vroomillion/js/quests.js");
  const fin = (prompts) => ({ finished: true, prompts });
  assert.equal(raceEvents({ tiers: [3, 3, 3, 3, 3, 3], result: fin(6) }).six, 1);
  assert.equal(raceEvents({ tiers: [3, 3, 3, 3, 3, 3, 1], result: fin(7) }).six, 0);
  assert.equal(raceEvents({ tiers: [3, 0, 3], result: { finished: false, prompts: 12 } }).six, 0);
  assert.equal(raceEvents({ tiers: [3, 0, 3, 3], result: fin(4) }).clean, 0, "a skip (0 m) isn't clean");
  assert.match(DAILY.find((d) => d.id === "d-far").text, /6 prompts or fewer/i);
  const stamps = MILESTONES.find((m) => m.id === "m-stamps");
  assert.match(stamps.text, /track pages/i);
  assert.equal(stamps.stat({ tracks: { town: {}, beach: {} }, passport: { a: 1, b: 1, c: 1 } }), 2);
});

test("HOW TO PLAY explains the finish line (no more seven prompts or nitro)", async () => {
  const fs = await import("node:fs");
  const html = fs.readFileSync(new URL("../public/vroomillion/index.html", import.meta.url), "utf8");
  const how = html.slice(html.indexOf('id="s-how"'), html.indexOf("</section>", html.indexOf('id="s-how"')));
  assert.match(how, /finish line/i);
  assert.match(how, /SKIP/);
  assert.doesNotMatch(how, /7 prompts|seven prompts/i);
  assert.doesNotMatch(html, /Seven prompts a race|Same 7 prompts/);
});

test("every track has three scenery sections, each a real zone, and the race moves through them in thirds", async () => {
  const { TRACK_SECTIONS, SECTION_ZONES, sectionAt, POSTER } = await import("../public/vroomillion/js/trackscape.js");
  const known = new Set(["city", "coast", "desert", "alpine", "neon", "scrap", "town", "beach", "monaco", "summit", "volcano", "moon", "gold", ...SECTION_ZONES.map((z) => z.id)]);
  for (const t of TRACKS) {
    const secs = TRACK_SECTIONS[t.id];
    assert.equal(secs?.length, 3, t.id);
    for (const z of secs) assert.ok(known.has(z), `${t.id}: ${z}`);
    assert.ok(secs.includes(POSTER[t.id]), "the passport picture is one of its sections: " + t.id);
  }
  for (const z of SECTION_ZONES) {
    assert.ok(z.name && z.verge?.length === 2 && z.road?.length === 2 && z.rumble?.length === 2 && z.line && z.weather?.length, z.id);
    assert.equal(z.sky?.sky?.length, 4, "a sky for " + z.id);
  }
  assert.deepEqual([0, 0.2, 0.34, 0.66, 0.67, 0.99, 1.5].map(sectionAt), [0, 0, 1, 1, 2, 2, 2]);
});

test("autocorrect, more powerful: neighbouring-key slips cost less, and a fumbled first letter on a longer word", () => {
  assert.equal(judge(fruit, "mulbwrrt").display, "mulberry", "two slips onto neighbouring keys");
  assert.equal(judge(fruit, "mulbwrrt").corrected, true);
  assert.equal(judge(fruit, "vanana").display, "banana", "v is next to b, and the rest is exact");
  assert.equal(judge(fruit, "nectsrine").display, "nectarine");
  for (const junk of ["spanner", "zzzz", "keyboard", "car", "bread", "honey", "manila"]) assert.equal(judge(fruit, junk).tier, 0, junk);
});

test("autocorrect, more accurate: the name you meant, and no guessing between two equally close answers", () => {
  assert.equal(judge(fruit, "cantaloupw").display, "cantaloupe", "not 'melon', the first name on its line");
  assert.equal(judge(fruit, "clementine").display, "clementine");
  assert.equal(judge(fruit, "pitaya").display, "pitaya");
  assert.equal(judge(fruit, "grapes").display, "grape", "a plural shows the plain answer");
  assert.equal(judge(fruit, "passionfruit").display, "passion fruit", "so does a spacing variant");
  assert.equal(judge(fruit, "cantaloupe").tier, judge(fruit, "melon").tier, "it scores the same as the line's answer");
  const tie = buildIndex({ q: "Name a spread", a: [["batter", "butter"], ["x1"], ["x2"], ["x3"], ["x4"]] });
  assert.equal(judge(tie, "bitter").tier, 0, "batter or butter? too close to call, so neither");
  assert.equal(judge(tie, "buttr").display, "butter");
});

test("records: best and fastest finishes, the best daily, the rarest answer, finishes and DNFs", async () => {
  const { updateRecords, mergeProgress } = await import("../public/vroomillion/js/logic.js");
  const fin = (prompts, ms) => raceResult({ dist: 3000, length: 2800, prompts, ms });
  let r = updateRecords({}, { result: fin(6, 90000), track: "town", log: [{ q: "Name a fruit", answer: "Durian", tier: 4 }] });
  assert.deepEqual(r.best, { prompts: 6, ms: 90000, track: "town" });
  assert.deepEqual(r.fastest, { prompts: 6, ms: 90000, track: "town" });
  assert.deepEqual(r.rarest, { q: "Name a fruit", answer: "Durian", tier: 4 });
  assert.equal(r.finishes, 1);
  r = updateRecords(r, { result: fin(7, 40000), track: "beach", log: [{ q: "Name a colour", answer: "Vermilion", tier: 5 }] });
  assert.equal(r.best.track, "town", "fewer prompts is the best finish");
  assert.equal(r.fastest.track, "beach", "the quickest clock is the fastest");
  assert.equal(r.rarest.answer, "Vermilion");
  r = updateRecords(r, { result: raceResult({ dist: 900, length: 2800, prompts: 12, ms: 170000 }), track: "town", log: [] });
  assert.equal(r.dnfs, 1);
  assert.equal(r.finishes, 2);
  r = updateRecords(r, { result: raceResult({ dist: 2500, length: 2400, prompts: 4, ms: 70000 }), daily: "2026-12-05", log: [] });
  assert.deepEqual(r.daily, { prompts: 4, ms: 70000, day: "2026-12-05" });
  assert.equal(r.best.track, "town", "the daily race has its own record");
  r = updateRecords(r, { result: fin(3, 1000), track: "town", crazy: true, log: [{ q: "x", answer: "y", tier: 5 }] });
  assert.equal(r.best.prompts, 6, "CRAZY MODE sets no records");
  assert.equal(r.finishes, 4, "but it's a race finished");
  // two devices: the better of each record, and the counts kept
  const a = { owned: ["rustbucket"], races: 9, records: r };
  const b = { owned: ["rustbucket"], races: 2, records: { best: { prompts: 5, ms: 99000, track: "moon" }, finishes: 7, dnfs: 0, rarest: { q: "q", answer: "z", tier: 3 } } };
  for (const m of [mergeProgress(a, b), mergeProgress(b, a)]) {
    assert.equal(m.records.best.track, "moon");
    assert.equal(m.records.fastest.track, "beach");
    assert.equal(m.records.rarest.answer, "Vermilion");
    assert.equal(m.records.finishes, 7);
  }
});

test("FENDER BENDER on one screen: the same answer as the rival's to that prompt, said second, gets half", async () => {
  const { firstSaid, roundMetres: rm } = await import("../public/vroomillion/js/logic.js");
  const durian = judge(fruit, "durian"), apple = judge(fruit, "apple");
  const second = firstSaid(durian, durian);
  assert.equal(second.half, true);
  assert.equal(second.bump, true);
  assert.equal(rm(second, 1), Math.round(rm(durian, 1) / 2));
  assert.equal(firstSaid(durian, apple).half, undefined, "a different answer");
  assert.equal(firstSaid(durian, null).half, undefined, "no rival answer");
  assert.equal(firstSaid(durian, { tier: 0, key: "durian" }).half, undefined, "the rival stalled");
});

// ---- ONE IN A VROOMILLION: exactly one per prompt, its rarest accepted answer ----
const vroomOf = (q) => rankedLists(q.a)[4];
const entries = (lists) => lists.flatMap((l, t) => l.map((e) => [t, e]));

test("every prompt has exactly one ONE IN A VROOMILLION answer, and it is the rarest one it accepts", async () => {
  const fs = await import("node:fs");
  const dir = new URL("../public/vroomillion/answers/", import.meta.url);
  const all = [...QUESTIONS, ...fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(new URL(f, dir), "utf8")))];
  assert.ok(all.length > 4000);
  for (const q of all) {
    const lists = rankedLists(q.a);
    assert.equal(lists.length, 5, q.q);
    // (a prompt whose list is only its obvious answers has nothing rare to name: the rest is checked live)
    const onlyObvious = q.a.slice(1).every((l) => !l.length);
    assert.equal(lists[4].length, onlyObvious ? 0 : 1, `${q.q}: ${lists[4].length} Vroomillion answers`);
    if (onlyObvious) continue;
    // nothing is lost or invented: every answer is still accepted, in the same order of rarity or one tier down
    assert.deepEqual(new Set(entries(lists).map(([, e]) => e)), new Set(entries(q.a).map(([, e]) => e)), q.q);
    // it is the last entry of the rarest list that has anything (the lists run most obvious first)
    const rarest = q.a.map((l) => l.at(-1)).filter(Boolean).at(-1);
    assert.equal(lists[4][0], rarest, q.q);
    // nobody moved up more than the one answer, nobody moved down more than one tier
    for (const [t, e] of entries(lists)) {
      const was = entries(q.a).filter(([, x]) => x === e).map(([w]) => w); // (an answer can be written in two tiers)
      if (!was.includes(t)) assert.ok(e === lists[4][0] || (was.includes(4) && t === 3), `${q.q}: ${e} went ${was.map((w) => w + 1)} -> ${t + 1}`);
    }
  }
});

test("the rest of a prompt's old Vroomillion answers score TURBO, and only the one answer scores 5", () => {
  const q = QUESTIONS.find((x) => x.q === "Name a fruit");
  const idx = buildIndex(q);
  assert.deepEqual(vroomOf(q), ["araza"]);
  assert.equal(judge(idx, "araza").tier, 5);
  for (const old of ["jabuticaba", "cupuacu", "keppel fruit", "safou", "grumichama"]) assert.equal(judge(idx, old).tier, 4, old);
  assert.equal(judge(idx, "arazaa").tier, 5, "a fixed typo of that one answer is still that answer");
  assert.equal(judge(idx, "jabuticba").tier, 4);
});

test("a prompt with no Vroomillion list yet gets its rarest accepted answer as the one", () => {
  const q = { q: "x", a: [["a1", "a2"], ["b1", "b2"], ["c1", "c2"], ["d1", "d2", "d3"], []] };
  const lists = rankedLists(q.a);
  assert.deepEqual(lists, [["a1", "a2"], ["b1", "b2"], ["c1", "c2"], ["d1", "d2"], ["d3"]]);
  assert.deepEqual(q.a[3], ["d1", "d2", "d3"], "the data itself is left alone");
  assert.equal(rankedLists(q.a), lists, "worked out once per list");
  const idx = buildIndex(q);
  assert.equal(judge(idx, "d3").tier, 5);
  assert.equal(judge(idx, "d2").tier, 4);
  // already one: nothing moves; an empty prompt and a single list stay as they are
  assert.deepEqual(rankedLists([["a"], ["b"], ["c"], ["d"], ["e"]]), [["a"], ["b"], ["c"], ["d"], ["e"]]);
  assert.deepEqual(rankedLists([[], [], [], [], []]), [[], [], [], [], []]);
  assert.deepEqual(rankedLists([["a", "b"], [], [], [], []]), [["a", "b"], [], [], [], []], "never promote an obvious answer");
});

test("Wikidata matches and answers outside the lists never earn ONE IN A VROOMILLION", () => {
  const q = QUESTIONS.find((x) => x.q === "Name a fruit");
  const idx = buildIndex(q);
  // the long tail (deep/) and the live check score at most TURBO, whatever tier they claim
  idx.deep = new Map([["zorbaberry", { tier: 5, display: "zorbaberry" }], ["quincefruit", { tier: 4, display: "quincefruit" }]]);
  assert.equal(judge(idx, "zorbaberry").tier, 4);
  assert.equal(judge(idx, "zorbaberri").tier, 4, "a typo of a long-tail answer too");
  // an answer made by putting words in front of the one answer is not that answer
  assert.equal(judge(idx, "araza").tier, 5);
  assert.equal(judge(idx, "red araza").tier, 4);
  assert.equal(judge(idx, "wild araza").tier, 4);
  // a category word on the end, a plural, a typo and a fix to confirm are the same answer
  assert.equal(judge(idx, "araza fruit").tier, 5);
  // nothing outside the lists can reach 5 on any prompt
  for (const x of QUESTIONS.slice(0, 400)) {
    const i = buildIndex(x);
    i.deep = new Map([["qwxz nonsense", { tier: 5, display: "qwxz nonsense" }]]);
    const one = rankedLists(x.a)[4][0].split("|").map(normalize);
    for (const tried of ["qwxz nonsense", "super " + one[0], "dark " + one[0], "qwxz nonsensee"]) {
      const r = judge(i, tried);
      if (r.tier === 5) assert.ok(one.includes(normalize(tried)) || r.corrected, `${x.q}: "${tried}" scored 5`);
    }
  }
});

test("the live-check tier is never above TURBO", () => {
  // by how widely covered it is: CRUISING, FAST LANE or TURBO, whatever the count
  assert.equal(onlineTier({ n: 1e9, tiers: [70, 25] }), 2);
  assert.equal(onlineTier({ n: 30, tiers: [70, 25] }), 3);
  assert.equal(onlineTier({ n: 0, tiers: [70, 25] }), 4);
  assert.equal(onlineTier({ n: 1e9, tiers: [0, 0] }), 2);
  // an answer the admin approved keeps its tier, but a 5 (or nonsense) falls back to the coverage rule
  assert.equal(onlineTier({ tier: 3, n: 1 }), 3);
  for (const tier of [5, 6, 0, -1, 2.5, "5", null]) assert.ok(onlineTier({ tier, n: 1 }) <= 4, String(tier));
});

test("the post-race offer counts the races to a car from the player's own cash and that race's prize", () => {
  assert.equal(racesToAfford(3200, 1000, 1150), 2, "2,200 short at 1,150 a race");
  assert.equal(racesToAfford(3200, 2100, 1150), 1);
  assert.equal(racesToAfford(3200, 3200, 1150), null, "already affordable: nothing to sell");
  assert.equal(racesToAfford(3200, 5000, 1150), null);
  assert.equal(racesToAfford(3200, 1000, 0), null, "no prize, no count");
  assert.equal(racesToAfford(3200, 1000, NaN), null);
  assert.equal(racesToAfford(500000, 0, 1000), null, "500 races away is not a useful number");
  assert.equal(racesToAfford(61000, 0, 1000), null);
  assert.equal(racesToAfford(60000, 0, 1000), 60);
});

test("scaling: a car at or below its class's mid power keeps the line; a stronger one gets a longer, but still shorter-per-prompt, race", () => {
  const t = (cls) => ({ ...TRACKS.find((x) => x.cls === cls && !x.exclusive), length: TRACK_LENGTH[cls] });
  const mid = (cls) => classMidPower(cls);
  for (const cls of ["D", "C", "B", "A", "S", "X"]) {
    assert.equal(scaleTrack(t(cls), [mid(cls) * 0.8]).length, TRACK_LENGTH[cls], cls + " weaker than average: unchanged");
    assert.equal(scaleTrack(t(cls), [mid(cls)]).length, TRACK_LENGTH[cls], cls + " average: unchanged");
  }
  assert.equal(lengthFactor("A", classMidPower("A") * 1.4) > 1, true);
  // never cancelled out: at 400 m an answer a stronger car still needs fewer prompts than a weaker one
  for (const cls of ["B", "X"]) {
    const prompts = (pw) => scaleTrack(t(cls), [pw]).length / (400 * pw);
    assert.ok(prompts(mid(cls) * 1.45) < prompts(mid(cls) * 1.2) && prompts(mid(cls) * 1.2) < prompts(mid(cls)), cls);
  }
  // the daily race and EQUAL CARS stay exactly as they were
  const daily = raceTrackFor({ daily: true, cars: [carById("rustbucket")], day: "2026-12-01" });
  assert.equal(scaleTrack(daily, [99]).length, DAILY_LENGTH);
  assert.equal(legCap(daily), Infinity);
  assert.equal(scaleTrack(raceTrackFor({ equal: true, cars: [carById("rustbucket")] }), [99]).length, DAILY_LENGTH);
});

test("scaling: one answer is capped, so even a maxed car never finishes in fewer than 3 prompts", () => {
  const car = carById("vroomillionaire");
  const power = tunedCar(car, { [car.id]: xpForLevel(10) }).power; // 6.0 x 1.225
  const track = scaleTrack({ ...TRACKS.find((x) => x.id === "comet"), length: TRACK_LENGTH.X }, [power]);
  assert.ok(track.length > TRACK_LENGTH.X, "the line moved back");
  const cap = legCap(track);
  const best = roundMetres({ tier: 5 }, power, false, cap); // a ONE IN A VROOMILLION answer
  assert.equal(best, cap);
  assert.ok(best < metresFor(5, power));
  assert.ok(2 * best < track.length, "two perfect answers are not enough");
  assert.ok(Math.ceil(1 / MAX_LEG) >= 3);
  // an ordinary answer on a modest car is untouched by the cap
  assert.equal(roundMetres({ tier: 3 }, 1.2, false, legCap({ length: 2800 })), metresFor(3, 1.2));
});

test("scaling: expected prompts by car and answer quality (never 1 or 2 for a maxed car)", () => {
  // deterministic: every answer is worth the same tier; prompts = how many it takes to reach the line
  const prompts = (car, level, tier) => {
    const power = tunedCar(car, { [car.id]: xpForLevel(level) }).power;
    const track = scaleTrack({ cls: car.cls, length: TRACK_LENGTH[car.cls] }, [power]);
    const cap = legCap(track);
    let d = 0, n = 0;
    while (d < track.length && n < MAX_PROMPTS) { d += roundMetres({ tier }, power, false, cap); n++; }
    return n;
  };
  const starter = carById("rustbucket"), maxed = carById("vroomillionaire");
  assert.equal(prompts(starter, 1, 3), 6, "starter, RARE answers: 2800 m at 480 m a prompt (x1)");
  for (const tier of [3, 4, 5]) assert.ok(prompts(maxed, 10, tier) >= 3, "maxed car, tier " + tier);
  assert.ok(prompts(maxed, 10, 3) >= prompts(maxed, 10, 4), "rarer answers still finish sooner");
  assert.ok(prompts(maxed, 10, 3) <= prompts(starter, 1, 3), "a better car never needs more prompts");
});

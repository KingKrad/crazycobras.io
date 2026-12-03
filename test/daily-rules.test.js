// Every prompt a daily race can play must be backed by a Wikidata rule: src/check.js accepts an off-list
// answer only when Wikidata files it under the prompt's rule (there is no AI judge), so a daily prompt
// without one would reject every right answer that isn't on its short list.
// (tools/daily-rules.mjs prints the audit; tools/daily-order.mjs --swap-unruled fixes the order.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { DAILY_START, DAILY_ORDER } from "../public/vroomillion/js/catalog/daily-order.js";
import { DAILY_EXTRA } from "../public/vroomillion/js/catalog/daily-extra.js";
import { RULED } from "../public/vroomillion/js/catalog/ruled.js";
import { dailyRace, poolFamilies, isWordGame, dayNumber, famKey } from "../public/vroomillion/js/racepick.js";
import { CLASSES } from "../src/answer-classes.js";
import { CATALOG_CLASSES } from "../src/catalog-classes.js";
import { checkQuery } from "../src/check.js";
import { DAILY_SOURCES } from "../tools/daily-sources.mjs";

const hasRule = (p) => !!(CLASSES[p] || CATALOG_CLASSES[p]);
const byId = new Map(FAMILIES.map((f) => [f.id, f]));

test("catalog/ruled.js lists exactly the families whose every wording has a Wikidata rule (run tools/retire.mjs)", () => {
  const want = FAMILIES.filter((f) => f.prompts.every(hasRule)).map((f) => f.id).sort();
  assert.deepEqual([...RULED].sort(), want);
});

test("every saved prompt of every daily race, and every extra, is a real family with a Wikidata rule on every wording", () => {
  const bad = [];
  for (const [i, line] of [...DAILY_ORDER.entries()]) for (const id of [...line.split(","), ...(DAILY_EXTRA[i] || "").split(",")].filter(Boolean)) {
    const f = byId.get(id);
    if (!f) { bad.push(`day ${i + 1}: ${id} is not in the catalog`); continue; }
    for (const p of f.prompts) if (!hasRule(p)) bad.push(`day ${i + 1}: ${id} "${p}" has no Wikidata rule`);
  }
  assert.deepEqual(bad, []);
});

test("every daily race as the game builds it (saved seven, extras and any fill-ins), on every day of the cycle, has a rule for every prompt", () => {
  const bad = [];
  for (let d = 0; d < DAILY_ORDER.length + 3; d++) {
    const day = new Date(Date.parse(DAILY_START + "T00:00:00Z") + d * 86400000).toISOString().slice(0, 10);
    const race = dailyRace(day);
    assert.equal(race.length, 12, day);
    for (const { family, prompt } of race) {
      if (!hasRule(prompt)) bad.push(`${day}: "${prompt}"`);
      assert.ok(!isWordGame(family) || d < dayNumber("2026-12-01") - dayNumber(DAILY_START), `${day}: a word game (${family.id})`);
    }
  }
  assert.deepEqual(bad, []);
});

test("the daily pool only holds families with a rule on every wording (so new races and fill-ins can't bring one back)", () => {
  assert.deepEqual(poolFamilies("daily").filter((f) => !f.prompts.every(hasRule)).map((f) => f.id), []);
});

test("the daily rules are well formed: a pattern on ?i, balanced braces, two tier thresholds, a title pattern that compiles", () => {
  for (const [prompt, src] of Object.entries(DAILY_SOURCES)) {
    const rule = CLASSES[prompt];
    assert.ok(rule, `${prompt} is in the generated rules (run node tools/build-answers.mjs --classes)`);
    assert.match(rule.where, /\?i/, prompt);
    assert.equal((rule.where.match(/{/g) || []).length, (rule.where.match(/}/g) || []).length, `${prompt}: braces`);
    assert.equal(rule.tiers.length, 2, prompt);
    assert.ok(rule.tiers[0] > rule.tiers[1] && rule.tiers[1] > 0, `${prompt}: tiers ${rule.tiers}`);
    if (src.titleRx) assert.doesNotThrow(() => new RegExp(src.titleRx, "i"), prompt);
    assert.match(checkQuery(rule.where, "test", !!rule.exact), /^SELECT/, prompt);
  }
});

test("no repeats in the daily cycle: no family, twin or wording twice across all saved sevens and extras, and none twice in a race", async () => {
  const { DAILY_START, DAILY_ORDER } = await import("../public/vroomillion/js/catalog/daily-order.js");
  const { DAILY_EXTRA } = await import("../public/vroomillion/js/catalog/daily-extra.js");
  const byId = new Map(FAMILIES.map((f) => [f.id, f]));
  const id = new Set(), key = new Set(), text = new Set();
  const twice = [];
  for (const line of [...DAILY_ORDER, ...DAILY_EXTRA]) for (const fid of line.split(",").filter(Boolean)) {
    const f = byId.get(fid);
    assert.ok(f, "family exists: " + fid);
    if (id.has(fid)) twice.push("family " + fid);
    if (key.has(famKey(f))) twice.push("twin " + fid);
    id.add(fid); key.add(famKey(f));
    for (const p of f.prompts) { if (text.has(p.toLowerCase())) twice.push("wording " + p); text.add(p.toLowerCase()); }
  }
  assert.deepEqual(twice, []);
  for (let d = 0; d < DAILY_ORDER.length; d++) {
    const race = dailyRace(new Date(Date.parse(DAILY_START + "T12:00:00Z") + d * 864e5).toISOString().slice(0, 10));
    assert.equal(new Set(race.map((x) => x.prompt.toLowerCase())).size, race.length, "day " + d);
    assert.equal(new Set(race.map((x) => famKey(x.family))).size, race.length, "day " + d);
  }
});

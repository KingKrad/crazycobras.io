import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { classify, median, POLICY, titleTries } from "../tools/rarity-lib.mjs";
import { withCatalogRarity } from "../public/vroomillion/js/rarity-apply.js";
import { RARITY_CATALOG } from "../public/vroomillion/js/data-rarity-catalog.js";
import { answerSlug } from "../public/vroomillion/js/racepick.js";
import { normalize, rankedLists } from "../public/vroomillion/js/logic.js";

const mk = (tier, ...views) => views.map((v, i) => ({ tier, key: `t${tier}-${i}`, views: v }));
const base = () => [...mk(1, 1000, 900, 800, 700), ...mk(2, 400, 350, 300), ...mk(3, 100, 90, 80), ...mk(4, 30, 20, 10)];

test("a tier needs three measurable answers to have a median; zero views do not count", () => {
  assert.equal(median([5, 7]), null);
  assert.equal(median([0, 0, 5, 7, 9]), 7);
});
test("a famous answer filed as rare moves up: as looked up as a typical COMMON answer -> UNCOMMON", () => {
  const items = [...base(), { tier: 5, key: "famous5", views: 950 }, { tier: 4, key: "famous4", views: 980 }, { tier: 3, key: "famous3", views: 2100 }];
  const { changes, reason } = classify(items);
  assert.equal(changes.famous5, 2);
  assert.equal(changes.famous4, 2);
  assert.equal(changes.famous3, 2);
  assert.equal(reason.famous5, "famous");
});
test("as looked up as a typical UNCOMMON answer -> RARE (never past that)", () => {
  const { changes } = classify([...base(), { tier: 4, key: "x", views: 380 }, { tier: 5, key: "y", views: 360 }]);
  assert.equal(changes.x, 3);
  assert.equal(changes.y, 3);
});
test("a niche answer stays rare: the long tail is rare on purpose", () => {
  const { changes } = classify([...base(), { tier: 5, key: "kiribati", views: 150 }, { tier: 4, key: "tail", views: 40 }]);
  assert.equal(changes.kiribati, undefined);
  assert.equal(changes.tail, undefined);
});
test("an obscure COMMON answer moves to RARE, but only with a measured number", () => {
  const items = [...base(), { tier: 1, key: "obscure1", views: 4 }, { tier: 1, key: "unknown1", views: 0 }, { tier: 2, key: "obscure2", views: 3 }, { tier: 2, key: "fine2", views: 40 }];
  const { changes, reason } = classify(items);
  assert.equal(changes.obscure1, 3);
  assert.equal(reason.obscure1, "obscure");
  assert.equal(changes.obscure2, 3);
  assert.equal(changes.unknown1, undefined, "no page is 'unknown', not 'obscure'");
  assert.equal(changes.fine2, undefined);
});
test("CRAZY MODE's two jackpot answers are never made rarer", () => {
  const { changes } = classify([...base(), { tier: 1, key: "jackpot", views: 2, protect: true }]);
  assert.equal(changes.jackpot, undefined);
});
test("no medians, no moves: a prompt with too little to compare is left alone", () => {
  const { changes } = classify([{ tier: 1, key: "a", views: 5 }, { tier: 5, key: "b", views: 9000 }]);
  assert.deepEqual(changes, {});
});
test("every threshold is on the record in POLICY", () => {
  assert.ok(POLICY.up.length && POLICY.down.length && POLICY.minSample === 3);
  assert.ok(POLICY.down.every((r) => r.to <= 3), "nothing is made rarer than RARE");
  assert.ok(POLICY.up.every((r) => r.to < r.from));
});
test("title spellings tried for a name", () => {
  assert.deepEqual(titleTries("la scala|scala"), ["La scala", "La Scala", "Scala"]);
});

const q = () => ({ q: "Name a thing", a: [["alpha", "beta", "gamma|gam"], ["delta", "epsilon"], ["zeta"], ["eta", "theta"], ["iota"]] });
test("applying a fix moves the entry, keeps the others, never edits the original", () => {
  const orig = q();
  const out = withCatalogRarity(orig, { "Name a thing": { theta: 2, beta: 3 } });
  assert.deepEqual(out.a[1], ["delta", "epsilon", "theta"]);
  assert.deepEqual([...out.a[2]].sort(), ["beta", "zeta"]);
  assert.deepEqual(out.a[0], ["alpha", "gamma|gam"]);
  assert.deepEqual(orig, q());
});
test("an answer is matched by its first name, and answers it has no fix for stay", () => {
  const out = withCatalogRarity(q(), { "Name a thing": { gam: 2, nothing: 2 } });
  assert.deepEqual(out.a, q().a);
});
test("a move that would empty the tier it leaves is skipped; the others still apply", () => {
  const out = withCatalogRarity(q(), { "Name a thing": { zeta: 2, theta: 2 } });
  assert.deepEqual(out.a[2], ["zeta"]);
  assert.deepEqual(out.a[1], ["delta", "epsilon", "theta"]);
});
test("a spelling lives in one tier only (the most common)", () => {
  const out = withCatalogRarity({ q: "P", a: [["a"], ["b|a2"], ["c"], ["d"], ["e|a2", "f"]] }, { P: { e: 2 } });
  assert.equal(out.a.flat().join("|").split("|").filter((f) => f === "a2").length, 1);
  assert.deepEqual(out.a[1], ["b|a2", "e"]);
});
test("a prompt with no fix is returned as it is", () => {
  const x = q();
  assert.equal(withCatalogRarity(x, {}), x);
});
test("moved answers still judge to the new tier, and the prompt keeps exactly one LEGENDARY", () => {
  const out = withCatalogRarity(q(), { "Name a thing": { theta: 2 } });
  const ranked = rankedLists(out.a);
  assert.equal(ranked[4].length, 1);
  assert.ok(ranked[1].includes("theta"));
});

test("the generated table: real prompts, real answers, tiers 1-3 for rarer moves and 2-3 for the rest", () => {
  let n = 0;
  for (const [prompt, fix] of Object.entries(RARITY_CATALOG)) {
    const file = new URL(`../public/vroomillion/answers/${answerSlug(prompt)}.json`, import.meta.url);
    assert.ok(fs.existsSync(file), `no answers file for ${prompt}`);
    const d = JSON.parse(fs.readFileSync(file, "utf8"));
    const have = new Map(d.a.flatMap((l, t) => l.map((e) => [normalize(e.split("|")[0]), t + 1])));
    for (const [k, to] of Object.entries(fix)) {
      assert.ok(have.has(k), `${prompt}: ${k} is not an answer`);
      assert.ok(to >= 2 && to <= 3, `${prompt}: ${k} -> ${to}`);
      assert.notEqual(have.get(k), to);
      n++;
    }
    // applying it never empties a tier
    const out = withCatalogRarity({ q: prompt, a: d.a });
    assert.ok(out.a.every((l, t) => !d.a[t].length || l.length), prompt);
  }
  assert.ok(n >= 0);
});

import { skipsCheck, dropSharedViews } from "../tools/rarity-lib.mjs";
test("prompts about works and small places are left out of the page-view check, others are not", () => {
  for (const p of ["Name a Post Malone song", "Name a movie with a sequel", "Name a TV game show", "Name a band or group from Japan", "Name a city in Alabama", "Name a neighbourhood or district of Istanbul"]) assert.ok(skipsCheck(p), p);
  for (const p of ["Name a German dish", "Name a dog breed from Germany", "Name a Best Actress Oscar winner", "Name a country bigger than 1 million km²", "Name a moon of Uranus or Neptune"]) assert.ok(!skipsCheck(p), p);
});
test("answers that share one view count exactly (redirects to one page) have no usable views", () => {
  const items = [{ key: "a", views: 33566 }, { key: "b", views: 33566 }, { key: "c", views: 33566 }, { key: "d", views: 900 }, { key: "e", views: 900 }];
  dropSharedViews(items);
  assert.deepEqual(items.map((x) => x.views), [0, 0, 0, 900, 900]);
});

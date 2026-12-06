import { test } from "node:test";
import assert from "node:assert/strict";
import { lintPrompt } from "../tools/prompt-lint.mjs";
import { WORDING, displayPrompt } from "../public/vroomillion/js/catalog/wording.js";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";

test("display wording: every rewrite is of a real catalog prompt, is shorter or equal, and passes the wording check", () => {
  const all = new Set(FAMILIES.flatMap((f) => f.prompts));
  for (const [from, to] of Object.entries(WORDING)) {
    assert.ok(all.has(from), `not a catalog prompt: ${from}`);
    assert.ok(to.length <= from.length, `${to} is longer`);
    assert.deepEqual(lintPrompt(to).filter((c) => c !== "subjective-word"), [], to);
    assert.equal(displayPrompt(from), to);
  }
  assert.equal(displayPrompt("Name a fruit"), "Name a fruit");
});

test("wording lint catches what it says it does", () => {
  assert.deepEqual(lintPrompt("Name a famous dog"), ["subjective-word"]);
  assert.ok(lintPrompt("Name a penguin (any species)").includes("vague-any"));
  assert.ok(lintPrompt("Which animal barks?").includes("not-name-a"));
  assert.ok(lintPrompt("Name a  fruit").includes("spacing"));
});

test("the question card, the result log and the share card show the display wording; keys stay the catalog's", async () => {
  const fs = await import("node:fs");
  const main = fs.readFileSync(new URL("../public/vroomillion/js/main.js", import.meta.url), "utf8");
  assert.match(main, /const shown = displayPrompt\(q\.q\)/);
  assert.match(main, /withArticle\(displayPrompt\(row\.q\)\)/);
  assert.match(main, /withArticle\(displayPrompt\(qq\.q\)\)/);
  // (lookups still use the catalog's own text: the crowd stats, the answers file and the live check)
  assert.match(main, /showCrowd\(q\.q,/);
  assert.match(main, /index\.prompt = q\.base \|\| q\.q;/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { inventory, idsOf, ruleKind } from "../tools/prompt-inventory.mjs";

const rows = inventory();
const daily = rows.filter((r) => r.scope !== "other");

test("every prompt a daily race can play has a Wikidata rule, and the rule names its property and class IDs", () => {
  assert.ok(daily.length > 1000);
  // (a closed set of named things is matched by label, so it has no class ID: the seven wonders)
  const byLabel = new Set(["Name a world wonder"]);
  for (const r of daily) {
    assert.ok(r.where, `${r.prompt}: no rule`);
    if (!byLabel.has(r.prompt) && !ruleKind(r.where).includes("weak")) assert.ok(r.ids.length, `${r.prompt}: rule has no property or class ID`);
  }
});

test("a generic kind (human, fictional character) is never unioned in unless real people are excluded", () => {
  // tools/build-answers.mjs used to UNION the page-list filter "is a human" into the live rule: any real person was then a
  // valid "Simpsons character", and every human a "racing driver". Fictional characters still pass (they are filed as
  // "fictional human"), real humans (P31 = Q5) do not.
  const any = /VALUES \?ok \{[^}]*wd:(Q5|Q95074)\b[^}]*\}/;
  const safe = /VALUES \?ok \{[^}]*wd:(Q5|Q95074)\b[^}]*\} FILTER NOT EXISTS \{ \?i wdt:P31 wd:Q5 \}/;
  let n = 0;
  for (const r of rows) {
    if (!any.test(r.where || "")) continue;
    n++;
    assert.match(r.where, safe, r.prompt);
  }
  assert.ok(n >= 3 && n <= 6, "characters keep the crutch: " + n);
  const driver = rows.find((r) => r.prompt === "Name a famous racing driver (any series)");
  assert.ok(!/wd:Q5/.test(driver.where), "a racing driver is a human with that occupation, not any human or character");
  assert.match(driver.where, /wdt:P106\/wdt:P279\* wd:Q378622/);
});

test("description-text rules are the exception, and the daily ones left are on the record", () => {
  const weak = daily.filter((r) => ruleKind(r.where).includes("weak")).map((r) => r.prompt).sort();
  // (open issues in docs/prompt-audit.md: a structural rule for the tech company found 1 of 6 obvious companies; the boy-band class alone missed 3 of 6 groups, so the description match stays as its fallback; the insect taxon rule could not be verified in time)
  assert.deepEqual(weak, ["Name a Christmas song", "Name a boy band or girl group", "Name a tech company", "Name an insect"]);
});

test("ids and kinds read a rule's own text", () => {
  assert.deepEqual(idsOf("?i wdt:P106 wd:Q11303721."), ["P106", "Q11303721"]);
  assert.equal(ruleKind("?i wdt:P106 wd:Q11303721."), "other pattern");
  assert.equal(ruleKind("?i wdt:P31/wdt:P279* wd:Q4."), "instance of / subclass of");
});

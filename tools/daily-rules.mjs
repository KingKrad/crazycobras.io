// Audit: is every prompt that can come up in a daily race backed by a Wikidata rule?
// "Daily prompt" = every wording of every family that is in the fixed daily order (catalog/daily-order.js),
// in a day's five extras (catalog/daily-extra.js), or in the daily pool (what a missing family is filled from).
// A prompt "has a rule" when src/check.js would look an off-list answer up on Wikidata for it:
// CLASSES[prompt] (src/answer-classes.js) or CATALOG_CLASSES[prompt] (src/catalog-classes.js).
//   node tools/daily-rules.mjs            summary + every uncovered prompt
//   node tools/daily-rules.mjs --all      also list the covered ones
//   node tools/daily-rules.mjs --json     machine-readable inventory
import fs from "node:fs";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { RETIRED } from "../public/vroomillion/js/catalog/retired.js";
import { DAILY_ORDER } from "../public/vroomillion/js/catalog/daily-order.js";
import { DAILY_EXTRA } from "../public/vroomillion/js/catalog/daily-extra.js";
import { answerSlug, isWordGame } from "../public/vroomillion/js/racepick.js";
import { CLASSES } from "../src/answer-classes.js";
import { CATALOG_CLASSES } from "../src/catalog-classes.js";

export function ruleOf(prompt) { return CLASSES[prompt] || CATALOG_CLASSES[prompt] || null; }

export function inventory() {
  const placed = new Set(DAILY_ORDER.flatMap((r) => r.split(",")));
  const extra = new Set(DAILY_EXTRA.flatMap((r) => r.split(",")));
  const pool = new Set(FAMILIES.filter((f) => f.pools.includes("daily")).map((f) => f.id)); // (the game now only plays the ones with a full set of rules: catalog/ruled.js)
  const out = [];
  for (const f of FAMILIES) {
    const where = [placed.has(f.id) && "order", extra.has(f.id) && "extra", pool.has(f.id) && "pool"].filter(Boolean);
    if (!where.length) continue;
    for (const p of f.prompts) {
      const file = new URL(`../public/vroomillion/answers/${answerSlug(p)}.json`, import.meta.url);
      const d = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
      out.push({ family: f.id, prompt: p, retired: RETIRED.has(f.id), where, wordGame: isWordGame(f), rule: !!ruleOf(p),
        answers: d ? d.a.flat().length : null, hand: !!d?.hand, dict: !!d?.dict });
    }
  }
  return out;
}

if (import.meta.url === "file://" + process.argv[1]) {
  const inv = inventory();
  if (process.argv.includes("--json")) { console.log(JSON.stringify(inv, null, 1)); process.exit(0); }
  const fams = new Map();
  for (const r of inv) { const e = fams.get(r.family) || { ...r, prompts: [] }; e.prompts.push(r); fams.set(r.family, e); }
  const famRows = [...fams.values()];
  const cov = (rows) => `${rows.filter((r) => r.rule).length}/${rows.length}`;
  const part = (name, f) => console.log(`${name.padEnd(34)} families ${cov(famRows.filter((e) => f(e)).map((e) => ({ rule: e.prompts.every((p) => p.rule) })))}   wordings ${cov(inv.filter(f))}`);
  part("all daily-reachable", () => true);
  part("  active (not retired)", (e) => !e.retired);
  part("  retired (daily still uses them)", (e) => e.retired);
  part("  in the fixed order", (e) => e.where.includes("order"));
  part("  in the extras", (e) => e.where.includes("extra"));
  part("  only in the daily pool", (e) => !e.where.includes("order") && !e.where.includes("extra"));
  console.log(`  word games among them: ${famRows.filter((e) => e.wordGame).length} families`);
  for (const r of inv) if (!r.rule || process.argv.includes("--all")) console.log(`${r.rule ? "ok  " : "NONE"} ${r.retired ? "R" : " "} ${r.wordGame ? "W" : " "} ${r.family} | ${r.prompt} | ${r.where.join("+")} | ${r.answers ?? "-"} answers${r.hand ? " hand" : ""}${r.dict ? " dict" : ""}`);
}

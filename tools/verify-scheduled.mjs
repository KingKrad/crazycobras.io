// Runs tools/verify-rules.mjs's live Wikidata check over every prompt a daily race can play (the 79-day order, its extras,
// and the daily pool), in chunks, and writes docs/wikidata-verification.json as it goes (a rerun resumes from the cache).
//   node tools/verify-scheduled.mjs                  everything
//   node tools/verify-scheduled.mjs --scope scheduled
//   node tools/verify-scheduled.mjs --limit 40       the first 40 (to try it)
// For each prompt: how many of its obvious answers match the rule (positives), and which plainly wrong answers
// the rule wrongly accepts (negatives: tools/rule-negatives.mjs plus two borrowed from unrelated prompts).
import fs from "node:fs";
import { inventory } from "./prompt-inventory.mjs";
import { verify } from "./verify-rules.mjs";

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const scope = arg("--scope");
const limit = Number(arg("--limit") || 0);
const OUT = new URL("../docs/wikidata-verification.json", import.meta.url);

let prompts = inventory().filter((r) => r.where && (scope ? r.scope === scope : r.scope !== "other")).map((r) => r.prompt);
if (limit) prompts = prompts.slice(0, limit);
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const todo = prompts.filter((p) => !done[p]);
console.log(`${prompts.length} prompts, ${todo.length} to check`);
const CHUNK = 40;
for (let i = 0; i < todo.length; i += CHUNK) {
  const res = await verify(todo.slice(i, i + CHUNK));
  for (const [p, r] of Object.entries(res)) done[p] = { ok: r.ok, pos: `${r.posHit ?? 0}/${r.posN ?? 0}`, miss: r.posMiss || [], wrong: r.negHit || [], none: r.none || [], failed: r.failed || 0, error: r.error || null };
  fs.writeFileSync(OUT, JSON.stringify(done, null, 1));
  const bad = Object.values(res).filter((r) => !r.ok).length;
  console.log(`${Math.min(i + CHUNK, todo.length)}/${todo.length} checked, ${bad} of this chunk flagged`);
}
const all = prompts.map((p) => done[p]).filter(Boolean);
console.log(`done: ${all.filter((r) => r.ok).length} pass, ${all.filter((r) => r.ok === false).length} flagged, ${all.filter((r) => r.ok === null).length} undecided`);

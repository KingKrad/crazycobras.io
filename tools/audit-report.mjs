// Writes docs/vroomillion-audit-report.md, the short report of the prompt audit, from:
//   docs/vroomillion-prompt-audit.json   every wording in scope (tools/audit-prompts.mjs)
//   docs/vroomillion-rule-tests.json     the rule tests (node tools/rule-tests.mjs --generated --json ...)
//   docs/vroomillion-vroomillions.json   the ONE IN A VROOMILLION check (tools/vroomillion-check.mjs)
//   node tools/audit-report.mjs
import fs from "node:fs";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { isWordGame } from "../public/vroomillion/js/racepick.js";
import { AUDIT_SOURCES, notConnectableReason } from "./audit-sources.mjs";
import { FLOOR } from "./audit-prompts.mjs";

const doc = (f) => JSON.parse(fs.readFileSync(new URL("../docs/" + f, import.meta.url), "utf8"));
const rows = doc("vroomillion-prompt-audit.json");
const tests = fs.existsSync(new URL("../docs/vroomillion-rule-tests.json", import.meta.url)) ? doc("vroomillion-rule-tests.json") : {};
const vroom = fs.existsSync(new URL("../docs/vroomillion-vroomillions.json", import.meta.url)) ? doc("vroomillion-vroomillions.json") : [];
const fam = new Map(FAMILIES.map((f) => [f.id, f]));
const esc = (s) => String(s ?? "").replace(/\|/g, "\\|");
const live = rows.filter((r) => !r.retired);
const out = [];
const P = (s = "") => out.push(s);

P("# VROOMILLION prompt audit: report");
P();
P(`Every prompt family and wording that was in play (and every CHRISTMAS prompt) was checked against live Wikidata. Full table: [vroomillion-prompt-audit.md](vroomillion-prompt-audit.md).`);
P();
P(`- Wordings audited: **${rows.length}** in ${new Set(rows.map((r) => r.family)).size} families.`);
P(`- In play now: **${live.length}** wordings, every one with a Wikidata rule (${new Set(live.map((r) => r.family)).size} families).`);
P(`- Retired: **${rows.filter((r) => r.retired).length}** wordings (${rows.filter((r) => r.retired && isWordGame(fam.get(r.family))).length} of them word games, which WORD PLAY keeps).`);
P(`- Rules written in this audit: **${Object.keys(tests).filter((p) => tests[p].pass).length}** passing their tests and switched on; ${Object.keys(tests).filter((p) => !tests[p].pass).length} tried and dropped.`);
P(`- Floor: a rule should match at least **${FLOOR}** Wikidata items, and a list hold at least min(${FLOOR}, items) answers.`);
P();

P("## Retired prompts and why");
P();
P("A family is retired when none of its wordings can connect to Wikidata; a single wording is retired when its family stays in play through others (`catalog/retired.js`: RETIRED, RETIRED_PROMPTS). Their files are kept.");
P();
const retired = rows.filter((r) => r.retired);
const words = retired.filter((r) => isWordGame(fam.get(r.family)));
P("| family | wording | pools | why |");
P("|---|---|---|---|");
for (const r of retired.filter((r) => !isWordGame(fam.get(r.family)))) {
  const t = tests[r.prompt];
  const why = notConnectableReason(r.prompt, r.family)
    || (t && !t.pass ? `rule tried and dropped: accepted ${t.posOk}/${t.posN} right answers, ${t.negBad} of ${t.negN} wrong ones` : "no rule found");
  P(`| ${r.family} | ${esc(r.prompt)} | ${r.pools} | ${esc(why)} |`);
}
P();
P(`Word games (${words.length} wordings: "a word with \\"qu\\" in it", "rhymes with"…) can't connect to Wikidata: there is no class of "words containing qu". Every Wikidata-checked mode already left them out; they are retired from all of them, and only WORD PLAY, which judges them against a dictionary, still deals them (minus those with only a short hand-written list, as before).`);
P();

P("## Rules added or changed, with test results");
P();
P("Each rule was run through the live check's own query (src/check.js `checkQuery`, entity search then the rule, then its exclude / titleRx filters). Pass = at least 5 right answers accepted and every wrong one rejected.");
P();
P("| wording | result | right answers accepted | wrong answers rejected | rule (`where`) |");
P("|---|---|---|---|---|");
for (const [p, t] of Object.entries(tests).sort()) {
  const misses = (t.pos || []).filter((x) => !x.found).map((x) => x.a);
  const leaks = (t.neg || []).filter((x) => x.found).map((x) => x.a);
  const rule = AUDIT_SOURCES[p];
  P(`| ${esc(p)} | ${t.pass ? "PASS" : "FAIL (dropped)"} | ${t.posOk}/${t.posN}${misses.length ? " (missed: " + esc(misses.join(", ")) + ")" : ""} | ${t.negN - t.negBad}/${t.negN}${leaks.length ? " (let in: " + esc(leaks.join(", ")) + ")" : ""}: ${esc((t.neg || []).map((x) => x.a).join(", "))} | \`${esc((rule?.where || "").slice(0, 140))}${(rule?.where || "").length > 140 ? "…" : ""}\`${rule?.exact ? " exact" : ""}${rule?.titleRx ? " titleRx" : ""}${rule?.exclude ? " exclude" : ""} |`);
}
P();

P("## Prompts below the floor");
P();
P(`A rule matching fewer than ${FLOOR} items can't accept "a great many" answers. Proposal: under 20 items it's a closed set (retire it from Unlimited, or keep it only as a WORLD TOUR / themed trivia prompt); 20 to ${FLOOR - 1}, broaden the rule. A list under its floor with a big enough rule just needs its list rebuilt from the rule (\`node tools/build-catalog.mjs --only <family>\`); the live check already accepts the rest.`);
P();
P("| family | wording | items | answers | floor | proposal |");
P("|---|---|---:|---:|---:|---|");
for (const r of live.filter((r) => (r.items != null && r.items < FLOOR) || (r.floor != null && r.answers < r.floor)).sort((a, b) => (a.items ?? 0) - (b.items ?? 0))) {
  const prop = r.items < 20 ? "closed set: retire from Unlimited (or keep as trivia)" : r.items < FLOOR ? "broaden the rule" : "rebuild the list from the rule";
  P(`| ${r.family} | ${esc(r.prompt)} | ${r.items} | ${r.answers} | ${r.floor} | ${prop} |`);
}
const unknown = live.filter((r) => r.items == null);
P();
P(`${unknown.length} rules couldn't be counted (the count timed out: rules that scan descriptions or very large class trees, which match far more than ${FLOOR} items).`);
P();

P("## ONE IN A VROOMILLION");
P();
P("How the slot is assigned (js/logic.js `rankedLists`): the lists run from most obvious (TRAFFIC) to rarest; the prompt's one Vroomillion is the last answer of its rarest non-empty list. Every other answer written as a Vroomillion plays as TURBO, the long tail (deep/) and answers found online are capped at TURBO, and CRAZY MODE's jackpot is the first two TRAFFIC answers, so it never meets the Vroomillion. A list of TRAFFIC answers only has none.");
P();
const tally = {};
for (const v of vroom) { const k = v.fixed ? "fixed: given a new obscure Vroomillion" : v.problem ? v.problem.replace(/ \(.*/, "") : v.error ? "lookup failed (Wikidata busy)" : "ok: one, real, obscure"; tally[k] = (tally[k] || 0) + 1; }
P("| result | prompts |");
P("|---|---:|");
for (const [k, n] of Object.entries(tally).sort((a, b) => b[1] - a[1])) P(`| ${k} | ${n} |`);
P();
const open = vroom.filter((v) => v.problem && !v.fixed);
if (open.length) {
  P("Still open (not fixed automatically):");
  P();
  P("| wording | Vroomillion | problem |");
  P("|---|---|---|");
  for (const v of open) P(`| ${esc(v.prompt)} | ${esc(v.vroomillion ?? "none")} | ${esc(v.problem)} |`);
  P();
}
const fixed = vroom.filter((v) => v.fixed);
if (fixed.length) {
  P("<details><summary>New Vroomillions</summary>");
  P();
  P("| wording | old | new (Wikipedias) |");
  P("|---|---|---|");
  for (const v of fixed) P(`| ${esc(v.prompt)} | ${esc(v.vroomillion ?? "none")} | ${esc(v.fixed.answer)} (${v.fixed.n}) |`);
  P();
  P("</details>");
}
fs.writeFileSync(new URL("../docs/vroomillion-audit-report.md", import.meta.url), out.join("\n") + "\n");
console.log("wrote docs/vroomillion-audit-report.md");

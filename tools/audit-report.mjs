// Writes docs/vroomillion-audit-report.md, the short report of the prompt audit, from:
//   docs/vroomillion-prompt-audit.json   every wording in scope (tools/audit-prompts.mjs)
//   docs/vroomillion-rule-tests.json     the rule tests (node tools/rule-tests.mjs --generated --json ...)
//   docs/vroomillion-vroomillions.json   the ONE IN A VROOMILLION check (tools/vroomillion-check.mjs)
//   node tools/audit-report.mjs
import fs from "node:fs";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { isWordGame } from "../public/vroomillion/js/racepick.js";
import { AUDIT_SOURCES, DROPPED, notConnectableReason } from "./audit-sources.mjs";
import { FLOOR, CAP } from "./audit-prompts.mjs";

const doc = (f) => JSON.parse(fs.readFileSync(new URL("../docs/" + f, import.meta.url), "utf8"));
const rows = doc("vroomillion-prompt-audit.json");
const tests = fs.existsSync(new URL("../docs/vroomillion-rule-tests.json", import.meta.url)) ? doc("vroomillion-rule-tests.json") : {};
const filled = fs.existsSync(new URL("../docs/vroomillion-filled.json", import.meta.url)) ? doc("vroomillion-filled.json") : [];
const items = (r) => (r.items == null ? "–" : r.items >= CAP ? CAP + "+" : (r.lower ? "≥" : "") + r.items);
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
P(`- Rules written or repaired in this audit: **${Object.keys(tests).filter((p) => tests[p].pass).length}**, every one passing its live test; ${Object.keys(DROPPED).length} more were tried and dropped (their prompts are retired, or keep an older rule).`);
P(`- Floor: a rule should match at least **${FLOOR}** Wikidata items, and a list hold at least min(${FLOOR}, items) answers.`);
P();

P("## Decisions and edge cases");
P();
P("- **What retires a prompt.** A family is retired when none of its wordings has a Wikidata rule; a wording without one is retired inside a family that keeps others (the game deals a family's ruled wordings only). Before, a family stayed in play with a long enough written list.");
P("- **WORD PLAY.** Word games can't connect to Wikidata, so they're retired from every Wikidata-checked mode. WORD PLAY judges them against a dictionary and keeps dealing them, as before (`WORD_RETIRED`).");
P("- **CHRISTMAS** now skips retired families like every other mode: 18 families stay in play, down from 48. Races still deal 7 prompts.");
P("- **Daily races.** Every day of the 79-day cycle deals exactly the same race as before (checked day by day), so no played day changed. No family in the saved order or extras was retired, so no line needed a swap.");
P("- **Rules that win.** A rule written in this audit replaces an older rule for the same prompt in `src/answer-classes.js` (the older rules for fast food, university, robot… had failed their tests: fast food let in Toyota, Walmart, IKEA).");
P("- **Speed.** The live check gives Wikidata about 3 seconds. A rule that's right but slower (Mediterranean cities, famous elves, famous queens) was dropped: for players it would time out.");
P("- **Toyota models** accept \"Lexus RX\" and \"Lexus LS\": Wikidata matches them to the Toyota Harrier and Celsior, the same cars under Toyota's name in Japan.");
P("- **Frank Sinatra songs**: his best-known recordings are covers, filed under their writers, so no rule by performer finds them. The prompt keeps its older narrow rule and its 184-answer list.");
P("- **ONE IN A VROOMILLION** in the code matches \"exactly one per prompt\" (see below), except a list of TRAFFIC answers only, which had none: those 247 lists were each given one.");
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
  const prop = r.lower && r.items < FLOOR ? "name rule: the count is a lower bound (top 500 search hits); check by hand before changing" : r.items < 20 ? "closed set: retire from Unlimited (or keep as trivia)" : r.items < FLOOR ? "broaden the rule" : "rebuild the list from the rule";
  P(`| ${r.family} | ${esc(r.prompt)} | ${items(r)} | ${r.answers} | ${r.floor} | ${prop} |`);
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
P("Now, for every prompt in play with a rule:");
P();
P("| result | prompts |");
P("|---|---:|");
for (const [k, n] of Object.entries(tally).sort((a, b) => b[1] - a[1])) P(`| ${k} | ${n} |`);
P();
P(`Every prompt in play with a rule now has exactly one Vroomillion. ${filled.length} lists had none (TRAFFIC answers only); each was given one: a real item the prompt's rule accepts, not already on the list, in few Wikipedias (3-8, or up to 20 under the rule's FAST LANE line for "a famous person named…", whose rule starts at 8), and found by the live check's own lookup. Nothing else on those lists changed. Picks are automatic: worth a look (list below).`);
P();
P("Not changed, for review:");
P();
P("- **not found under the rule**: the Vroomillion is a real right answer, but the live lookup's search ranks another item with that name first (\"Gigi\" for a Best Picture winner). The written list accepts it first, so players are fine; only the online check can't confirm it.");
P("- **well known**: a person picked it, but more Wikipedias cover it than the rule's FAST LANE line. Left alone: a film like The Hustler can be rare for players however many Wikipedias have it.");
P();
const open = vroom.filter((v) => v.problem && !v.fixed);
if (open.length) {
  P("<details><summary>Vroomillions for review</summary>");
  P();
  P("| wording | Vroomillion | problem |");
  P("|---|---|---|");
  for (const v of open) P(`| ${esc(v.prompt)} | ${esc(v.vroomillion ?? "none")} | ${esc(v.problem)} |`);
  P();
  P("</details>");
  P();
}
if (filled.length) {
  P("<details><summary>New Vroomillions</summary>");
  P();
  P("| wording | new Vroomillion |");
  P("|---|---|");
  for (const v of filled.sort((a, b) => (a.prompt < b.prompt ? -1 : 1))) P(`| ${esc(v.prompt)} | ${esc(v.new.join(", "))} |`);
  P();
  P("</details>");
}
fs.writeFileSync(new URL("../docs/vroomillion-audit-report.md", import.meta.url), out.join("\n") + "\n");
console.log("wrote docs/vroomillion-audit-report.md");

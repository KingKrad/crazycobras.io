// Audit of every prompt in the catalog: where its valid answers come from (Wikidata rule and the property and class
// IDs it uses, or a hand-written / dictionary list, or nothing), how rarity is assigned, and wording problems.
//
//   node tools/prompt-inventory.mjs                 summary
//   node tools/prompt-inventory.mjs --json out.json every prompt as JSON
//   node tools/prompt-inventory.mjs --md out.md     the full table as markdown
//
// "scheduled" = the prompt's family is in the fixed 79-day daily order or its extras (catalog/daily-order.js, daily-extra.js);
// "daily pool" = a family the daily race can fill a gap from (a "daily" pool family with a full set of rules, catalog/ruled.js);
// "other" = everything else (CLASSIC / UNLIMITED, GEARHEAD, the themed modes).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { RETIRED } from "../public/vroomillion/js/catalog/retired.js";
import { RULED } from "../public/vroomillion/js/catalog/ruled.js";
import { DAILY_ORDER } from "../public/vroomillion/js/catalog/daily-order.js";
import { DAILY_EXTRA } from "../public/vroomillion/js/catalog/daily-extra.js";
import { answerSlug, isWordGame } from "../public/vroomillion/js/racepick.js";
import { QUESTIONS } from "../public/vroomillion/js/data.js";
import { CLASSES } from "../src/answer-classes.js";
import { CATALOG_CLASSES } from "../src/catalog-classes.js";
import { lintPrompt } from "./prompt-lint.mjs";
import { WORDING } from "../public/vroomillion/js/catalog/wording.js";

const ANSWERS = new URL("../public/vroomillion/answers/", import.meta.url);
const legacy = new Map(QUESTIONS.map((q) => [q.q, q]));
export const idsOf = (where) => [...new Set(String(where || "").match(/\b[PQ]\d+\b/g) || [])];

// how the rule asks Wikidata, in words: which properties and classes it uses
export function ruleKind(where) {
  if (!where) return "none";
  if (/schema:description/.test(where)) return "description text match (weak)";
  if (/wdt:P31\b/.test(where) && /wdt:P279/.test(where)) return "instance of / subclass of";
  if (/wdt:P279\+?/.test(where)) return "subclass of";
  if (/wdt:P31\b/.test(where)) return "instance of";
  return "other pattern";
}

export function inventory() {
  const order = new Set(DAILY_ORDER.flatMap((r) => r.split(",")));
  const extra = new Set(DAILY_EXTRA.flatMap((r) => r.split(",")));
  const rows = [];
  for (const f of FAMILIES) {
    const scope = order.has(f.id) || extra.has(f.id) ? "scheduled" : f.pools.includes("daily") && RULED.has(f.id) ? "daily pool" : "other";
    for (const prompt of f.prompts) {
      const rule = CLASSES[prompt] || CATALOG_CLASSES[prompt] || null;
      const file = new URL(answerSlug(prompt) + ".json", ANSWERS);
      const d = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
      const lists = d ? d.a : legacy.get(prompt)?.a || null;
      const counts = lists ? lists.map((l) => l.length) : null;
      const source = !lists ? "no list" : d?.dict ? "dictionary list" : d?.hand ? "hand-written list" : d ? "Wikidata list" : "legacy hand list (data.js)";
      rows.push({
        family: f.id, prompt, scope, pools: f.pools.join(" "), level: f.level, retired: RETIRED.has(f.id), wordGame: isWordGame(f),
        ruleFrom: CLASSES[prompt] ? "answer-classes" : CATALOG_CLASSES[prompt] ? "catalog-classes" : null,
        where: rule?.where || null, ids: idsOf(rule?.where), kind: ruleKind(rule?.where), exclude: rule?.exclude || null, titleRx: rule?.titleRx || null, exact: !!rule?.exact,
        tiers: rule?.tiers || null, fileTiers: d?.tiers || null, source, counts, total: counts ? counts.reduce((a, b) => a + b, 0) : 0,
        lint: lintPrompt(prompt),
      });
    }
  }
  return rows;
}

// what a prompt without a Wikidata source says about why
export function whyNoRule(r) {
  if (r.where) return "";
  if (r.wordGame) return "word game: the answer is judged by spelling, not by what it is";
  if (/\b(something|a thing|an? (color|colour|word))\b/i.test(r.prompt) && !/(movie|song|band)/i.test(r.prompt)) return "subjective or open: no Wikidata class";
  return "no rule yet: hand list only";
}

// labels for every property and class ID the rules use, from Wikidata (wbgetentities, 50 a call): written to docs/wikidata-ids.json
export async function fetchLabels(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const url = "https://www.wikidata.org/w/api.php?action=wbgetentities&props=labels&languages=en&format=json&ids=" + batch.join("|");
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await fetch(url, { headers: { "User-Agent": "vroomillion-prompt-audit/1.0" }, signal: AbortSignal.timeout(30000) });
        if (!res.ok) throw new Error(String(res.status));
        const j = await res.json();
        for (const id of batch) out[id] = j.entities?.[id]?.labels?.en?.value || null;
        break;
      } catch { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); }
    }
  }
  return out;
}


// ---- the per-prompt table (docs/prompt-audit.md, docs/prompt-audit.csv) ----
const readJson = (rel) => { const f = new URL(rel, import.meta.url); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}; };

// the rules as they were at a git ref: [answer-classes CLASSES, catalog-classes CATALOG_CLASSES]
async function oldRules(ref) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const load = async (rel, name) => {
    let text;
    try { text = execFileSync("git", ["show", `${ref}:${rel}`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }); } catch { return {}; }
    const f = path.join(os.tmpdir(), `vroomillion-old-${name}-${process.pid}.mjs`);
    fs.writeFileSync(f, text);
    try { return (await import(pathToFileURL(f).href))[name] || {}; } finally { fs.rmSync(f, { force: true }); }
  };
  return { ...(await load("src/catalog-classes.js", "CATALOG_CLASSES")), ...(await load("src/answer-classes.js", "CLASSES")) };
}

// how the tiers of a prompt are decided, in words (tools/build-catalog.mjs tiersFor, tools/rarity-catalog.mjs)
export function rarityMethod(r) {
  if (r.source === "no list") return "none: no answer list";
  if (r.source === "dictionary list") return "word game: tiers by word length and rarity of letters";
  const base = r.source === "Wikidata list" || r.source === "hand-written list"
    ? "COMMON = hand-picked obvious answers; UNCOMMON = top 12% of the rest by Wikipedia language count, RARE = next 25%, ULTRA RARE = the tail; 3 sampled from the sparsest are LEGENDARY candidates"
    : "tiers as hand-written in data.js (older prompt), rescaled up by page views";
  return base + "; then the page-view check moves answers both ways (tools/rarity-lib.mjs POLICY)";
}

// what the prompt's source is, with its IDs spelled out: "instance of / subclass of: Q5 (human), P106 (occupation)"
function sourceText(r, labels) {
  if (!r.where) return r.source === "no list" ? "none" : `${r.source} only: ${whyNoRule(r)}`;
  const ids = r.ids.map((id) => (labels[id]?.label ? `${id} ${labels[id].label}` : id));
  return `${r.kind}${ids.length ? ": " + ids.join(", ") : ""}`;
}

export async function table(base = "HEAD") {
  const rows = inventory();
  const labels = readJson("../docs/wikidata-ids.json");
  const ver = readJson("../docs/wikidata-verification.json");
  const rar = readJson("../docs/rarity-report.json").report || {};
  const old = await oldRules(base);
  return rows.map((r) => {
    const changed = [];
    const was = old[r.prompt]?.where;
    if (r.where && was !== undefined && was !== r.where) changed.push("Wikidata rule replaced");
    if (r.where && was === undefined && base) changed.push(old[r.prompt] === undefined && r.scope !== "other" ? "" : "");
    if (WORDING[r.prompt]) changed.push(`shown as "${WORDING[r.prompt]}"`);
    const moves = rar[r.prompt]?.moves || [];
    if (moves.length) changed.push(`${moves.length} answer${moves.length > 1 ? "s" : ""} re-tiered`);
    const issues = [];
    const v = ver[r.prompt];
    if (r.kind.includes("weak")) issues.push("rule is a description-text match");
    if (v?.ok === false) issues.push(`live check: ${v.pos} obvious answers accepted${v.miss?.length ? ", missed " + v.miss.slice(0, 4).join("/") : ""}${v.wrong?.length ? ", WRONGLY accepts " + v.wrong.join("/") : ""}`);
    if (!r.where && r.scope !== "other") issues.push("no Wikidata rule");
    if (r.total && r.total < 15) issues.push(`short list (${r.total})`);
    for (const l of r.lint) if (l === "subjective-word") issues.push('"famous" is wider than what is accepted'); else if (l === "vague-any") issues.push("bracket restates 'any'"); else issues.push("wording: " + l);
    return { ...r, sourceText: sourceText(r, labels), rarity: rarityMethod(r), changed: changed.filter(Boolean).join("; ") || "-", issues: issues.join("; ") || "-", verified: v ? (v.ok === true ? "pass" : v.ok === false ? "flagged" : "no obvious answers") : "not run" };
  });
}

const cell = (x) => String(x ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
export function toMarkdown(rows) {
  const head = "| Prompt | Scope | Wikidata source (properties and classes) | Answers | Rarity method | What changed | Live check | Open issues |\n|---|---|---|---|---|---|---|---|\n";
  return head + rows.map((r) => `| ${cell(r.prompt)} | ${r.scope} | ${cell(r.sourceText)} | ${r.total} | ${cell(r.source === "Wikidata list" ? "sitelink rank + page views" : r.source === "hand-written list" ? "hand-picked COMMON + sitelink rank + page views" : r.source)} | ${cell(r.changed)} | ${r.verified} | ${cell(r.issues)} |`).join("\n") + "\n";
}
export function toCsv(rows) {
  const q = (x) => '"' + String(x ?? "").replace(/"/g, '""') + '"';
  const cols = ["family", "prompt", "scope", "source", "ruleKind", "wikidataIds", "answers", "rarityMethod", "changed", "liveCheck", "openIssues"];
  return cols.join(",") + "\n" + rows.map((r) => [r.family, r.prompt, r.scope, r.source, r.kind, r.ids.join(" "), r.total, r.rarity, r.changed, r.verified, r.issues].map(q).join(",")).join("\n") + "\n";
}

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(new URL("file:///" + process.argv[1].replace(/\\/g, "/")))) {
  const rows = inventory();
  const by = (f) => rows.filter(f);
  const line = (name, rs) => console.log(name.padEnd(30), String(rs.length).padStart(5), "| rule", String(rs.filter((r) => r.where).length).padStart(5), "| wikidata list", String(rs.filter((r) => r.source === "Wikidata list").length).padStart(5), "| hand", String(rs.filter((r) => /hand/.test(r.source)).length).padStart(5), "| dict", String(rs.filter((r) => r.source === "dictionary list").length).padStart(4), "| weak", String(rs.filter((r) => r.kind.includes("weak")).length).padStart(3));
  for (const s of ["scheduled", "daily pool", "other"]) line(s, by((r) => r.scope === s));
  line("all", rows);
  if (arg("--json")) fs.writeFileSync(arg("--json"), JSON.stringify(rows));
  if (arg("--md") || arg("--csv")) {
    const full = await table(arg("--base") || "HEAD");
    if (arg("--md")) fs.writeFileSync(arg("--md"), toMarkdown(full.filter((r) => r.scope !== "other")));
    if (arg("--csv")) fs.writeFileSync(arg("--csv"), toCsv(full));
  }
  if (args.includes("--labels")) {
    const uses = {};
    for (const r of rows) for (const id of r.ids) uses[id] = (uses[id] || 0) + 1;
    const labels = await fetchLabels(Object.keys(uses));
    fs.writeFileSync(new URL("../docs/wikidata-ids.json", import.meta.url), JSON.stringify(Object.fromEntries(Object.keys(uses).sort((a, b) => uses[b] - uses[a]).map((id) => [id, { label: labels[id], prompts: uses[id] }])), null, 1));
    console.log(Object.keys(uses).length, "IDs labelled,", Object.values(labels).filter((x) => !x).length, "without a label");
  }
}

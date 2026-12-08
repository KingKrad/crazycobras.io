// Audits every prompt in play against Wikidata: for each family and wording, its Wikidata rule (the `where`
// pattern src/check.js uses), how many distinct items that pattern matches on live Wikidata, how many
// answers its list holds, its answer floor, and its ONE IN A VROOMILLION (the one answer rankedLists gives
// tier 5). Writes docs/vroomillion-prompt-audit.md (the table) and .json (the same rows, for tools).
//   node tools/audit-prompts.mjs            count what isn't cached yet, then write the table
//   node tools/audit-prompts.mjs --no-count write the table from the cache only
// Scope: every family that was in play before the audit (the old retire.mjs test: any wording with a rule, a
// Wikidata long tail or more than a short hand-written list), plus CHRISTMAS, which used to keep every family.
// "retired" marks the ones the audit took out of play (catalog/retired.js), whole families or single wordings.
// Item counts are cached in tools/.audit-cache.json (git-ignored), keyed by the pattern.
//
// THE FLOOR. A prompt "accepts a great many answers" when its rule matches at least FLOOR (50) items on
// Wikidata. Its answer floor is min(FLOOR, items): the list should hold at least that many answers (the live
// check accepts the rest of the rule's items, at most TURBO). A rule under FLOOR items is flagged.
import fs from "node:fs";
import { execFile } from "node:child_process";
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { RETIRED, RETIRED_PROMPTS } from "../public/vroomillion/js/catalog/retired.js";
import { CLASSES } from "../src/answer-classes.js";
import { CATALOG_CLASSES } from "../src/catalog-classes.js";
import { QUESTIONS } from "../public/vroomillion/js/data.js";
import { answerSlug } from "../public/vroomillion/js/racepick.js";
import { rankedLists, buildIndex, normalize, CRAZY_TOP } from "../public/vroomillion/js/logic.js";

export const FLOOR = 50;
const args = process.argv.slice(2);
const CACHE = new URL(".audit-cache.json", import.meta.url);
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};
const save = () => fs.writeFileSync(CACHE, JSON.stringify(cache));
const ANS = new URL("../public/vroomillion/answers/", import.meta.url);
const BUILT = new Map(QUESTIONS.map((q) => [q.q, q]));

export function listsFor(p) {
  if (BUILT.has(p)) return { a: BUILT.get(p).a, from: "built-in" };
  const file = new URL(answerSlug(p) + ".json", ANS);
  if (!fs.existsSync(file)) return { a: [[], [], [], [], []], from: "none" };
  return { a: JSON.parse(fs.readFileSync(file, "utf8")).a, from: "answers/" + answerSlug(p) + ".json" };
}

// The count query: the rule's pattern, plus the titleRx word test on the English name (XPath regex has no
// lookarounds or \b, so those are dropped: a count can run a little high, never low).
export function countQuery(rule) {
  const title = rule.titleRx ? `?i rdfs:label ?tl. FILTER(lang(?tl) = "en" && REGEX(?tl, ${JSON.stringify(rule.titleRx.replace(/\(\?<!\\w\)|\(\?!\\w\)|\\b/g, ""))}, "i"))` : "";
  return `SELECT (COUNT(DISTINCT ?i) AS ?n) WHERE { ${rule.where} ${title} }`;
}
// Counting a huge class exactly can take minutes; the floor only needs to know a rule reaches FLOOR. So a new
// count stops at CAP distinct items (shown as "1000+"). (Counts cached before the cap are exact.)
export const CAP = 1000;
const capped = (q) => q.replace(/^SELECT \(COUNT\(DISTINCT \?i\) AS \?n\) WHERE \{ ([\s\S]*) \}$/, `SELECT (COUNT(*) AS ?n) WHERE { SELECT DISTINCT ?i WHERE { $1 } LIMIT ${CAP} }`);
function count(query) {
  return new Promise((resolve) => {
    execFile("curl", ["-s", "-m", "45", "-X", "POST", "-H", "Accept: application/sparql-results+json",
      "-H", "User-Agent: vroomillion-prompt-audit/1.0 (trivia game data)", "--data-urlencode", "query@-",
      "-w", "\n%{http_code}", "https://query.wikidata.org/sparql"], { maxBuffer: 1 << 20 }, (err, out) => {
      const cut = out ? out.lastIndexOf("\n") : -1;
      const code = cut >= 0 ? out.slice(cut + 1).trim() : "000";
      if (!err && code === "200") { try { return resolve(Number(JSON.parse(out.slice(0, cut)).results.bindings[0].n.value)); } catch { /* */ } }
      resolve({ error: code });
    }).stdin.end(query);
  });
}

// ONE IN A VROOMILLION as the game deals it: rankedLists' tier-5 entry, and whether the index really
// scores it 5 (an alias also written in a more common tier would shadow it) and keeps it out of the jackpot.
export function vroomillion(a) {
  const ranked = rankedLists(a);
  const fives = ranked[4];
  const index = buildIndex({ q: "x", a });
  const scored = [...new Set([...index.values()].filter((h) => h.tier === 5).map((h) => h.line))];
  const jackpot = [...index.values()].filter((h) => h.top).map((h) => h.first);
  const v = fives[0] || null;
  return {
    answer: v ? v.split("|")[0] : null, entry: v,
    count: scored.length, // answers that really score tier 5 (must be exactly 1)
    inJackpot: !!v && jackpot.some((j) => normalize(j) === normalize(v.split("|")[0])),
    written5: (a[4] || []).length, // how many the file lists as Vroomillions (the rest play as TURBO)
  };
}

const DEEP = JSON.parse(fs.readFileSync(new URL("../public/vroomillion/deep/index.json", import.meta.url), "utf8"));
const wasCheckable = (p) => {
  if (CLASSES[p] || CATALOG_CLASSES[p] || DEEP[p]) return true;
  const file = new URL(answerSlug(p) + ".json", ANS);
  if (!fs.existsSync(file)) return true;
  const d = JSON.parse(fs.readFileSync(file, "utf8"));
  return !d.hand || !!(d.dict || d.live || d.expanded || d.at);
};
export function rows() {
  const out = [];
  for (const f of FAMILIES) {
    if (!f.pools.includes("xmas") && !f.prompts.some(wasCheckable)) continue;
    for (const p of f.prompts) {
      const rule = CLASSES[p] || CATALOG_CLASSES[p] || null;
      const { a, from } = listsFor(p);
      const key = rule ? countQuery(rule) : null;
      const items = key && typeof cache[key] === "number" ? cache[key] : null;
      const answers = a.flat().length;
      out.push({
        family: f.id, prompt: p, slug: answerSlug(p), pools: f.pools.join(" "), level: f.level,
        retired: RETIRED.has(f.id) || RETIRED_PROMPTS.has(p), hasRule: !!rule, where: rule?.where || null,
        exclude: rule?.exclude || null, exact: !!rule?.exact, titleRx: rule?.titleRx || null,
        items, lower: !!(key && cache["lower:" + key]), countFailed: key && cache[key]?.error ? cache[key].error : null, answers, list: from,
        floor: items == null ? null : Math.min(FLOOR, items), vroom: vroomillion(a),
      });
    }
  }
  return out;
}

// A rule that matches names ("a famous person named Paul": every person whose name has the word) can't be
// counted over all of Wikidata in time. It's counted the way the live check finds answers instead: Wikidata's
// search gives the top 500 items with the word in their English name, and SPARQL keeps those the rule accepts.
// That's a lower bound (shown "≥N"), which is all the floor needs.
// the search is narrowed to the rule's kind of item, or the top 500 hits for "night" would be anything but songs
export const kindFilter = (where) => /wd:Q5\b/.test(where) ? "P31=Q5" : /wd:Q(7366|134556)\b/.test(where) ? "P31=Q7366|P31=Q134556|P31=Q105543609"
  : /wd:Q11424\b/.test(where) ? "P31=Q11424|P31=Q24869|P31=Q202866" : "";
export const nameWords = (rx) => { const m = /^\(\?<!\\w\)\(([^()]+)\)(?:\(\?:[^()]*\)\?)?\(\?!\\w\)$/.exec(rx || ""); return m ? m[1].split("|").map((w) => w.replace(/\\(.)/g, "$1")).filter((w) => /^[\w' .-]+$/.test(w)) : null; };
export async function search(word, kind) {
  for (let t = 0; t < 4; t++) { // (the search API refuses bursts: wait and try again)
    const hits = await searchOnce(word, kind);
    if (hits) return hits;
    await new Promise((r) => setTimeout(r, 5000 * (t + 1)));
  }
  return null;
}
function searchOnce(word, kind) {
  const q = new URLSearchParams({ action: "query", list: "search", srsearch: `inlabel:${word}@en${kind ? " haswbstatement:" + kind : ""}`, srlimit: "500", srnamespace: "0", srprop: "", format: "json" });
  return new Promise((resolve) => execFile("curl", ["-s", "-m", "30", "-H", "User-Agent: vroomillion-prompt-audit/1.0 (trivia game data)", "https://www.wikidata.org/w/api.php?" + q],
    { maxBuffer: 8 << 20 }, (err, out) => { try { resolve(JSON.parse(out).query.search.map((x) => x.title)); } catch { resolve(null); } }));
}
async function searchCount(rule, key) {
  const ids = new Set();
  for (const w of nameWords(rule.titleRx).slice(0, 6)) {
    const hits = await search(w, kindFilter(rule.where));
    if (!hits) return { error: "search" }; // (a failed search isn't "no items": the count is retried)
    for (const id of hits) ids.add(id);
    await new Promise((r) => setTimeout(r, 300)); // gently: Wikidata's search API throttles bursts
  }
  if (!ids.size) return 0;
  return count(key.replace(/^SELECT \(COUNT\(DISTINCT \?i\) AS \?n\) WHERE \{ /, `SELECT (COUNT(DISTINCT ?i) AS ?n) WHERE { VALUES ?i { ${[...ids].map((x) => "wd:" + x).join(" ")} } `));
}
async function countAll() {
  const ruleOf = new Map();
  for (const r of rows().filter((r) => r.hasRule)) { const rule = CLASSES[r.prompt] || CATALOG_CLASSES[r.prompt]; ruleOf.set(countQuery(rule), rule); }
  const keys = [...ruleOf.keys()].filter((k) => typeof cache[k] !== "number" && !(cache[k]?.error && !args.includes("--retry")));
  console.log("patterns to count:", keys.length);
  let done = 0;
  const work = [...keys];
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (work.length) {
      const k = work.shift();
      const rule = ruleOf.get(k);
      if (nameWords(rule.titleRx)) { cache[k] = await searchCount(rule, k); if (typeof cache[k] === "number") cache["lower:" + k] = true; }
      else cache[k] = await count(capped(k));
      if (++done % 25 === 0) { save(); console.log(done, "/", keys.length); }
    }
  }));
  save();
}

const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
function writeTable(all) {
  fs.writeFileSync(new URL("../docs/vroomillion-prompt-audit.json", import.meta.url), JSON.stringify(all, null, 0));
  const live = all.filter((r) => !r.retired);
  const head = `# VROOMILLION prompt audit

Generated by \`node tools/audit-prompts.mjs\` on ${new Date().toISOString().slice(0, 10)} against live Wikidata.

- **Items**: distinct Wikidata items the rule's \`where\` pattern matches, counted up to ${CAP} (\"${CAP}+\"; COUNT(DISTINCT ?i); a titleRx rule is
  counted with its word test on the English name). "timeout" = the count didn't finish in 70 s (a rule that scans
  descriptions; such a rule is very broad).
- **Answers**: entries on the prompt's own answer list (all tiers; aliases count once).
- **Floor**: min(${FLOOR}, items). The list should hold at least this many answers; the rule should match at least
  ${FLOOR} items to accept "a great many" answers. ⚠ marks a prompt below either.
- **Vroomillion**: the one answer rankedLists (js/logic.js) scores ONE IN A VROOMILLION.

${live.length} wordings in play (${new Set(live.map((r) => r.family)).size} families); ${live.filter((r) => r.hasRule).length} with a rule.

| family | wording | slug | rule | items | answers | floor | Vroomillion | where |
|---|---|---|---|---:|---:|---:|---|---|
`;
  const body = all.map((r) => {
    const low = r.hasRule && ((r.items != null && r.items < FLOOR) || (r.floor != null && r.answers < r.floor));
    return `| ${esc(r.family)} | ${esc(r.prompt)}${r.retired ? " *(retired)*" : ""} | ${r.slug} | ${r.hasRule ? "yes" : "no"} | ${r.items != null ? (r.items >= CAP ? CAP + "+" : (r.lower ? "≥" : "") + r.items) : r.countFailed ? "timeout" : r.hasRule ? "?" : "–"} | ${r.answers} | ${r.floor ?? "–"}${low ? " ⚠" : ""} | ${esc(r.vroom.answer ?? "none")}${r.vroom.count !== 1 ? ` ⚠${r.vroom.count}` : ""} | \`${esc((r.where || "").slice(0, 160))}${(r.where || "").length > 160 ? "…" : ""}\` |`;
  }).join("\n");
  fs.writeFileSync(new URL("../docs/vroomillion-prompt-audit.md", import.meta.url), head + body + "\n");
  console.log("table:", all.length, "rows");
}

if (import.meta.url === "file://" + process.argv[1]) {
  if (!args.includes("--no-count")) await countAll();
  writeTable(rows());
}

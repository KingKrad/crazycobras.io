// Builds public/vroomillion/js/data-extra.js: extra accepted answers for each prompt, pulled
// from Wikidata. Rarity comes from how many language editions of Wikipedia cover the item
// (sitelinks). Hand-written tiers always win; extra answers only ever land in tiers 2-4, so
// One in a Vroomillion stays hand-picked.
//
//   node tools/build-answers.mjs            fetch everything and write the file
//   node tools/build-answers.mjs --probe    print counts and samples, write nothing
//   node tools/build-answers.mjs --only "Name a job;Name a bird"   rebuild just these prompts
import fs from "node:fs";
import { execFile } from "node:child_process";
import { SOURCES } from "./answer-sources.mjs";
import { DEEP_SOURCES } from "./deep-sources.mjs";
import { AUDIT_SOURCES } from "./audit-sources.mjs";
import { normalize } from "../public/vroomillion/js/logic.js";

const MAIN = new URL("../public/vroomillion/js/data-extra.js", import.meta.url);
// --out FILE writes just the prompts built in this run (for parallel builds); --merge A B ... folds them in
const outArg = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : null;
const OUT = outArg ? new URL("file://" + fs.realpathSync(".") + "/" + outArg) : MAIN;
const args = process.argv.slice(2);
const probe = args.includes("--probe");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(";").map((x) => x.trim()) : null; // "A;B;C"
import { NO_LIVE_RULE } from "./no-live-rule.mjs";
import { MAX, sleep, sparql, BLOCK, latin, clean, tierFor, rawPage, fetchPages, branches, notKinds, fetchPrompt } from "./wd-lib.mjs";
// The live answer check (src/check.js) uses the same rules: for each prompt, the SPARQL pattern an
// item must match, its rarity thresholds and exclusions. Written to src/answer-classes.js.
export const GENERIC_KINDS = new Set(["Q5", "Q95074", "Q215627", "Q729"]); // human, character, person, animal
async function classesFile() {
  const out = {};
  const addRule = (prompt, src) => {
    if (!src || NO_LIVE_RULE[prompt]) return; // (a rule Wikidata can't back: tools/no-live-rule.mjs)
    const parts = [];
    if (src.where) parts.push(...branches(src.where).map((b) => `{ ${b} }`));
    // A generic kind ("a human", "a fictional character") listed in `require` is what the page lists were filtered by.
    // Unioned into the live rule as it stood, it let ANY REAL PERSON pass as a "Simpsons character" or a "racing driver".
    // Fictional characters are still let through (most are filed as "fictional human" or "television character", which the
    // show-specific properties miss), but never an item that is itself a human being.
    // (a prompt with no `where` of its own is defined by its `require`, whatever it names: that is unchanged)
    const generic = src.where && !src.noGenericLive ? (src.require || []).filter((q) => GENERIC_KINDS.has(q)) : [];
    const specific = (src.require || []).filter((q) => !(src.where && GENERIC_KINDS.has(q)));
    if (specific.length) parts.push(`{ ?i (wdt:P31|wdt:P279)/wdt:P279* ?ok. VALUES ?ok { ${specific.map((q) => "wd:" + q).join(" ")} } }`);
    if (generic.length) parts.push(`{ ?i (wdt:P31|wdt:P279)/wdt:P279* ?ok. VALUES ?ok { ${generic.map((q) => "wd:" + q).join(" ")} } FILTER NOT EXISTS { ?i wdt:P31 wd:Q5 } }`);
    if (!parts.length) return;
    out[prompt] = { where: parts.join(" UNION "), tiers: src.tiers || [70, 25], exclude: src.exclude || null, taxa: !!src.taxa, ...(src.exact ? { exact: true } : {}), ...(src.titleRx ? { titleRx: src.titleRx } : {}) };
  };
  for (const [prompt, src] of [...Object.entries(SOURCES), ...Object.entries(DEEP_SOURCES)]) addRule(prompt, src);
  try {
    const { PROMPTS } = await import("./prompt-sources.mjs");
    const genFile = new URL("../public/vroomillion/js/data-gen.js", import.meta.url);
    const GEN = fs.existsSync(genFile) ? (await import(genFile.href + "?" + Date.now())).GEN : {};
    for (const [prompt, src] of Object.entries(PROMPTS)) {
      if (!GEN[prompt] || NO_LIVE_RULE[prompt]) continue; // only prompts that made it into the game
      // a prompt built from list pages only is checked against its required kinds of thing
      const where = src.where ? branches(src.where).map((b) => `{ ${b} }`).join(" UNION ")
        : src.require ? `{ ?i wdt:P31/wdt:P279* ?ok. VALUES ?ok { ${src.require.map((q) => "wd:" + q).join(" ")} } }` : null;
      if (!where) continue;
      out[prompt] = { where, tiers: GEN[prompt].tiers, exclude: src.exclude || null, taxa: !!src.taxa };
    }
  } catch (e) { console.log("generated prompts not included:", e.message); }
  // the rules written in the prompt audit were each tested against the live check (tools/rule-tests.mjs):
  // where an older rule exists for the same prompt, the tested one replaces it
  for (const [prompt, src] of Object.entries(AUDIT_SOURCES)) addRule(prompt, src);
  const file = new URL("../src/answer-classes.js", import.meta.url);
  fs.writeFileSync(file, `// GENERATED by tools/build-answers.mjs from tools/answer-sources.mjs. Do not edit by hand.
// For the live answer check: the Wikidata pattern (binding ?i) an answer must match for each prompt.
export const BLOCK = ${JSON.stringify(BLOCK.source)};
export const CLASSES = ${JSON.stringify(out, null, 1)};
`);
  console.log("wrote", file.pathname, Object.keys(out).length, "prompts");
}
if (args.includes("--classes")) { await classesFile(); process.exit(0); }

// --deep: the long tail. Every item of each prompt's kind on Wikidata, most covered first (up to
// 15,000), one file per prompt in public/vroomillion/deep/. The game loads the few files a race needs
// in the background, so obscure answers count instantly instead of waiting on the live check.
// --deep-index rebuilds deep/index.json from the files there.
const DEEP_DIR = new URL("../public/vroomillion/deep/", import.meta.url);
const deepSlug = (q) => q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function deepIndex() {
  const files = fs.readdirSync(DEEP_DIR).filter((f) => f.endsWith(".json") && f !== "index.json");
  const index = {};
  for (const f of files) { const d = JSON.parse(fs.readFileSync(new URL(f, DEEP_DIR), "utf8")); index[d.q] = { file: f, n: d.a.length }; }
  fs.writeFileSync(new URL("index.json", DEEP_DIR), JSON.stringify(index));
  console.log("deep index:", Object.keys(index).length, "prompts");
}
if (args.includes("--deep-index")) { deepIndex(); process.exit(0); }
// --deep-mul: add to existing deep files the items whose only name is a "mul" label (missed before the
// label fix above). One cheap query per prompt branch instead of rebuilding every list.
if (args.includes("--deep-mul")) {
  const { PROMPTS } = await import("./prompt-sources.mjs");
  const genFile = new URL("../public/vroomillion/js/data-gen.js", import.meta.url);
  const GEN = (await import(genFile.href)).GEN;
  const todo = [];
  for (const [q, src] of Object.entries(PROMPTS)) if (GEN[q] && src.where) todo.push([q, src]);
  for (const [q, src] of Object.entries(SOURCES)) if (src?.where && !/schema:description/.test(src.where)) todo.push([q, src]);
  const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(";")) : null;
  for (const [q, src] of todo) {
    if (only && !only.has(q)) continue;
    const file = new URL(deepSlug(q) + ".json", DEEP_DIR);
    if (!fs.existsSync(file)) continue;
    const d = JSON.parse(fs.readFileSync(file, "utf8"));
    if (d.mul) continue; // already patched
    const have = new Set(d.a.flatMap(([e]) => e.split("|").map(normalize)));
    let added = 0;
    for (const branch of branches(src.where)) {
      let rows;
      try {
        rows = await sparql(`SELECT ?i ?n ?l WHERE { ${branch} ?i wikibase:sitelinks ?n. ?i rdfs:label ?l. FILTER(lang(?l) = "mul") FILTER NOT EXISTS { ?i rdfs:label ?e. FILTER(lang(?e) = "en") }${notKinds(src) ? ` FILTER NOT EXISTS { ${notKinds(src)} }` : ""} }`);
      } catch (e) { console.log("   (part skipped: " + e.message + ")  " + q); continue; }
      for (const r of rows) {
        const label = clean(r.l.value, src);
        if (!label || have.has(normalize(label))) continue;
        const forms = [label];
        if (src.surnames) { const last = label.split(" ").pop(); if (last.length >= 4 && last !== label) forms.push(last); }
        d.a.push([forms.join("|"), Number(r.n.value)]);
        have.add(normalize(label));
        added++;
      }
      await sleep(400);
    }
    d.a.sort((x, y) => y[1] - x[1]);
    d.mul = true;
    fs.writeFileSync(file, JSON.stringify(d));
    console.log(q + ": +" + added + " (now " + d.a.length + ")");
  }
  deepIndex();
  process.exit(0);
}

// --deep-catalog: the same long tail for the prompt catalog's Wikidata prompts (their answers files carry
// the rule, "live"): every matching item however obscure, up to 40,000, so they count instantly without the
// live check. Only written when it adds to what the answers file already has. --only "q1;q2" for some.
if (args.includes("--deep-catalog")) {
  fs.mkdirSync(DEEP_DIR, { recursive: true });
  const ANS = new URL("../public/vroomillion/answers/", import.meta.url);
  const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(";")) : null;
  const part = args.includes("--part") ? args[args.indexOf("--part") + 1].split("/").map(Number) : null;
  const files = fs.readdirSync(ANS).filter((f) => f.endsWith(".json")).sort().filter((f, i) => !part || i % part[1] === part[0] - 1);
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(new URL(f, ANS), "utf8"));
    if (!d.live || (only && !only.has(d.q))) continue;
    const file = new URL(deepSlug(d.q) + ".json", DEEP_DIR);
    if (fs.existsSync(file) && !args.includes("--force")) continue;
    const have = d.a.flat().length;
    let items;
    try { items = await fetchPrompt(d.q, { where: d.live.where, exclude: d.live.exclude || undefined, taxa: d.live.taxa, min: 0, max: 40000 }); } catch (e) { console.log("!! failed:", d.q, e.message); continue; }
    if (items.partial) { console.log("!! partial, not written:", d.q); continue; }
    const a = items.filter((x) => x.forms.length).map((x) => [x.forms.join("|"), x.n]);
    if (a.length <= have) { console.log(`-- nothing new: ${d.q} (${a.length} vs ${have})`); continue; }
    fs.writeFileSync(file, JSON.stringify({ q: d.q, tiers: d.live.tiers || [70, 25], a }));
    console.log(`${d.q}: ${a.length} deep answers (list has ${have})`);
    await sleep(600);
  }
  if (!part) deepIndex();
  process.exit(0);
}

if (args.includes("--deep")) {
  fs.mkdirSync(DEEP_DIR, { recursive: true });
  const { PROMPTS } = await import("./prompt-sources.mjs");
  const genFile = new URL("../public/vroomillion/js/data-gen.js", import.meta.url);
  const GEN = (await import(genFile.href)).GEN;
  const todo = [];
  for (const [q, src] of Object.entries(PROMPTS)) if (GEN[q] && src.where) todo.push([q, src, GEN[q].tiers]);
  for (const [q, src] of Object.entries(SOURCES)) if (src?.where && !/schema:description/.test(src.where)) todo.push([q, src, src.tiers || [70, 25]]);
  for (const [q, src] of Object.entries(DEEP_SOURCES)) todo.push([q, src, src.tiers || [70, 25]]);
  const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(";")) : null;
  for (const [q, src, tiers] of todo) {
    if (only && !only.has(q)) continue;
    const file = new URL(deepSlug(q) + ".json", DEEP_DIR);
    if (fs.existsSync(file) && !args.includes("--force")) continue;
    let items;
    // deepMin: for huge kinds of thing (mountains, paintings) only items with a few sitelinks, or the query times out
    try { items = await fetchPrompt(q, { ...src, min: src.deepMin ?? 0, max: 15000 }); } catch (e) { console.log("!! failed:", q, e.message); continue; }
    // word-in-title prompts ("a movie with a number in the title"): keep only titles with the word
    const title = src.titleRx ? new RegExp(src.titleRx, "i") : null;
    const a = items.filter((x) => x.forms.length && (!title || title.test(x.forms[0]))).map((x) => [x.forms.join("|"), x.n]);
    if (a.length < 10) { console.log("-- skipped", q, a.length); continue; }
    fs.writeFileSync(file, JSON.stringify({ q, tiers, a }));
    console.log(q + ": " + a.length + " deep answers");
    await sleep(600);
  }
  deepIndex();
  process.exit(0);
}

// --prompts: whole new questions from tools/prompt-sources.mjs. Tiers by rank within the prompt:
// the most widely covered few are TRAFFIC, then CRUISING, FAST LANE, DEEP CUT, and three of the
// rarest real items (at least two language editions) are ONE IN A VROOMILLION.
if (args.includes("--prompts")) {
  const { PROMPTS } = await import("./prompt-sources.mjs");
  const out = {};
  for (const [q, src] of Object.entries(PROMPTS)) {
    if (only && !only.includes(q)) continue;
    let items;
    try { items = [...(src.where ? await fetchPrompt(q, src) : []), ...(src.pages ? await fetchPages(src) : [])].sort((x, y) => y.n - x.n); } catch (e) { console.log("!! failed:", q, e.message); continue; }
    const seen = new Set();
    const list = [];
    for (const it of items) {
      const forms = it.forms.filter((f) => { const k = normalize(f); if (!k || seen.has(k)) return false; seen.add(k); return true; });
      if (forms.length) list.push({ n: it.n, entry: forms.join("|") });
    }
    if (list.length < 8) { console.log(`-- skipped ${q}: only ${list.length} answers`); continue; }
    const N = list.length;
    // small closed sets (8-60 answers, e.g. a director's films) split evenly; big ones keep TRAFFIC to the famous few
    const small = N < 60;
    const t1 = small ? Math.round(N * 0.2) : Math.max(6, Math.min(14, Math.round(N * 0.03)));
    const t2 = small ? Math.round(N * 0.42) : t1 + Math.max(6, Math.round(N * 0.1));
    const t3 = small ? Math.round(N * 0.66) : t2 + Math.max(8, Math.round(N * 0.22));
    const tail = list.slice(t3);
    const rare = tail.filter((x) => x.n >= 2).slice(-Math.max(3, Math.round(tail.length * 0.3)));
    const pick = new Set((rare.length >= 3 ? rare : tail).filter((_, k, arr) => k % Math.max(1, Math.floor(arr.length / 3)) === 0).slice(0, N < 20 ? 1 : 3).map((x) => x.entry));
    const a = [list.slice(0, t1), list.slice(t1, t2), list.slice(t2, t3), tail.filter((x) => !pick.has(x.entry)), tail.filter((x) => pick.has(x.entry))].map((l) => l.map((x) => x.entry));
    // thresholds for the live check: an item covered as widely as the CRUISING / FAST LANE boundary
    const thresholds = [list[t1]?.n ?? 70, list[t2]?.n ?? 25];
    out[q] = { q, a, ...(src.deck ? { deck: src.deck } : {}), gen: true, tiers: thresholds };
    console.log(`${q}: ${N} answers (t1 ${a[0].length}, t2 ${a[1].length}, t3 ${a[2].length}, t4 ${a[3].length}, t5 ${a[4].length})`);
    await sleep(800);
  }
  const file = outArg ? OUT : new URL("../public/vroomillion/js/data-gen.js", import.meta.url);
  let all = out;
  if (!outArg && fs.existsSync(file) && only) all = { ...(await import(file.href + "?" + Date.now())).GEN, ...out };
  writeGen(all, file);
  process.exit(0);
}
if (args.includes("--merge-gen")) {
  const file = new URL("../public/vroomillion/js/data-gen.js", import.meta.url);
  const all = fs.existsSync(file) ? (await import(file.href + "?" + Date.now())).GEN : {};
  for (const f of args.slice(args.indexOf("--merge-gen") + 1)) Object.assign(all, (await import("file://" + fs.realpathSync(f) + "?" + Date.now())).GEN);
  writeGen(all, file);
  process.exit(0);
}
function writeGen(all, file) {
  const body = Object.values(all).map((q) => "  " + JSON.stringify(q) + ",").join("\n");
  fs.writeFileSync(file, `// GENERATED by tools/build-answers.mjs --prompts from tools/prompt-sources.mjs (Wikidata). Do not edit by hand.
// Whole questions: five tiers by how widely covered each answer is. tiers = live-check thresholds.
export const GEN = {
${Object.entries(all).map(([k, q]) => "  " + JSON.stringify(k) + ": " + JSON.stringify(q) + ",").join("\n")}
};
`);
  console.log("wrote", file.pathname, Object.keys(all).length, "prompts");
  void body;
}

if (args.includes("--merge")) {
  const { EXTRA } = await import(MAIN.href + "?" + Date.now());
  for (const f of args.slice(args.indexOf("--merge") + 1)) {
    const part = (await import("file://" + fs.realpathSync(f) + "?" + Date.now())).EXTRA;
    Object.assign(EXTRA, part);
    console.log("merged", f, Object.keys(part).length, "prompts");
  }
  writeOut(EXTRA, MAIN);
  process.exit(0);
}

if (args.includes("--refilter")) {
  const { EXTRA } = await import(OUT.href + "?" + Date.now());
  let dropped = 0;
  for (const [prompt, tiers] of Object.entries(EXTRA)) {
    const src = SOURCES[prompt] || {};
    // if an answer's main name is filtered out, its aliases go too ("dalai lama" takes "grand lama" with it)
    EXTRA[prompt] = tiers.map((list) => list.map((e) => {
      const forms = e.split("|");
      if (clean(forms[0], src) === null) { dropped += forms.length; return ""; }
      return forms.filter((f) => { const ok = clean(f, src) !== null; if (!ok) dropped++; return ok; }).join("|");
    }).filter(Boolean));
  }
  writeOut(EXTRA);
  console.log("refiltered, dropped", dropped, "forms");
  process.exit(0);
}

function writeOut(extra, file = OUT) {
  const body = Object.entries(extra).map(([k, t]) => `  ${JSON.stringify(k)}: [\n${t.map((l) => `    ${JSON.stringify(l)},`).join("\n")}\n  ],`).join("\n");
  fs.writeFileSync(file, `// GENERATED by tools/build-answers.mjs from Wikidata and Wikipedia list pages. Do not edit by hand:\n// change tools/answer-sources.mjs and rebuild. Extra accepted answers per prompt, as [CRUISING, FAST LANE, DEEP CUT].\n// Hand-written tiers in data.js win.\nexport const EXTRA = {\n${body}\n};\n`);
}

const { HAND_QUESTIONS } = await import("../public/vroomillion/js/data.js");
const known = new Map(HAND_QUESTIONS.map((q) => [q.q, new Set(q.a.flat().flatMap((e) => e.split("|")).map(normalize))]));
let existing = {};
if (!outArg && fs.existsSync(OUT) && only) existing = (await import(OUT.href + "?" + Date.now())).EXTRA;
const extra = { ...existing };

for (const [prompt, src] of Object.entries(SOURCES)) {
  if (src?.checkOnly) continue; // live check rules only, no answer list
  if (!src || (only && !only.includes(prompt))) continue;
  if (!known.has(prompt)) { console.log("?? no such prompt:", prompt); continue; }
  let items;
  try { items = [...(src.where ? await fetchPrompt(prompt, src) : []), ...(src.pages ? await fetchPages(src) : [])]; } catch (e) { console.log("!! failed:", prompt, e.message); continue; }
  const have = known.get(prompt);
  const tiers = [[], [], []];
  let added = 0;
  for (const it of items) {
    const forms = it.forms.filter((f) => !have.has(normalize(f)));
    if (forms.length < it.forms.length) { forms.forEach((f) => have.add(normalize(f))); continue; } // already a hand-written answer (any form): keep its hand tier
    if (!forms.length) continue;
    forms.forEach((f) => have.add(normalize(f)));
    tiers[tierFor(it.n, src) - 2].push(forms.join("|"));
    added++;
  }
  extra[prompt] = tiers;
  console.log(`${prompt}: ${items.length} from Wikidata, ${added} new  (t2 ${tiers[0].length}, t3 ${tiers[1].length}, t4 ${tiers[2].length})`);
  if (probe) console.log("   top:", tiers[0].slice(0, 8).join(", ") || tiers[1].slice(0, 8).join(", "), "\n   low:", tiers[2].slice(-6).join(", "));
  await sleep(1200);
}

if (!probe) {
  writeOut(extra);
  console.log("wrote", OUT.pathname);
}

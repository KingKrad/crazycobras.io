// Checks Wikidata rules against live Wikidata.
//   positives  the prompt's obvious answers (tier 1): most should match the rule
//   negatives  things that are plainly wrong for the prompt (tools/rule-negatives.mjs, plus a couple of
//              obvious answers borrowed from unrelated prompts): none should match
// Two ways to ask (same rule, same exclude / titleRx filters as src/check.js):
//   default   one query per prompt: each answer's name is looked up on Wikidata (as written, Capitalised,
//             Title Cased) and the rule is tested on the items found (the most widely covered few)
//   --e2e     every answer goes through src/check.js handleCheck, entity search and all, as a player's
//             answer would (slow: a few seconds an answer, so it is for samples)
//   node tools/verify-rules.mjs --only "Name a pet;Name a tool"      (prompts)
//   node tools/verify-rules.mjs --file prompts.json --json out.json
// Results are cached in .verify-cache.json (git-ignored) so a rerun only asks what changed.
import fs from "node:fs";
import { execFile } from "node:child_process";
import { handleCheck } from "../src/check.js";
import { CLASSES } from "../src/answer-classes.js";
import { CATALOG_CLASSES } from "../src/catalog-classes.js";
import { QUESTIONS } from "../public/vroomillion/js/data.js";
import { answerSlug } from "../public/vroomillion/js/racepick.js";
import { NEGATIVES } from "./rule-negatives.mjs";

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const CONC = Number(arg("--conc") || 4);
const CACHE = new URL("../.verify-cache.json", import.meta.url);
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};
const save = () => fs.writeFileSync(CACHE, JSON.stringify(cache));

// WDQS through curl (the sandbox proxy needs it), generous timeouts: this is a build-time check
function curlFetch(url, init) {
  return new Promise((resolve) => {
    const p = execFile("curl", ["-s", "-m", "50", "-X", "POST", "-H", "Accept: application/sparql-results+json", "-H", "Content-Type: application/x-www-form-urlencoded",
      "-H", "User-Agent: vroomillion-rule-check/1.0", "--data-binary", "@-", "-w", "\n%{http_code}", url], { maxBuffer: 32 << 20 }, (err, out) => {
      const cut = out ? out.lastIndexOf("\n") : -1;
      const code = Number(cut >= 0 ? out.slice(cut + 1) : 0) || 599;
      resolve(new Response(code === 200 ? out.slice(0, cut) : "", { status: code }));
    });
    p.stdin.end(init.body);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(prompt, answer, retryMiss = false) {
  const key = prompt + "\u0001" + answer + "\u0001" + JSON.stringify(CLASSES[prompt] || CATALOG_CLASSES[prompt] || null);
  if (cache[key] !== undefined) return cache[key];
  let found = null;
  for (let attempt = 0; attempt < (retryMiss ? 5 : 4) && (found === null || (retryMiss && found === false && attempt < 2)); attempt++) {
    const res = await handleCheck(new Request("https://x/check", { method: "POST", body: JSON.stringify({ prompt, answer }) }), {}, curlFetch);
    const j = await res.json();
    if (res.status === 200) { found = j.found ? (j.label || true) : false; if (found === false && retryMiss && attempt < 1) { await sleep(2500); } }
    else await sleep(3000 * (attempt + 1));
  }
  if (found !== null) { cache[key] = found; save(); }
  return found;
}

// (entity search is sometimes "too busy" and then finds nothing: a miss is asked again before it counts)
// ---- fast mode: names -> items -> rule, in one query
const variants = (a) => {
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  const t = a.split(" ").map(cap).join(" ");
  return [...new Set([a, cap(a), t, t.replace(/ (Of|The|And|De|La|Le|Von|Van|In|On|At) /g, (m) => m.toLowerCase())])];
};
const lit = (x) => JSON.stringify(x) + "@en";
async function fast(prompt, answers) {
  const cls = CLASSES[prompt] || CATALOG_CLASSES[prompt];
  const key = "H\u0001" + prompt + "\u0001" + answers.join("|") + "\u0001" + JSON.stringify(cls);
  if (cache[key]) return cache[key];
  const names = [...new Set(answers.flatMap(variants))];
  // the same shape as the live check (FILTER EXISTS): BIND(EXISTS {..}) mishandles a nested FILTER NOT EXISTS
  // (names match labels and aliases, like the search the live check uses; ?il is the item's own label)
  const q = (filter) => `SELECT ?l ?i ?il ?n WHERE {
    VALUES ?l { ${names.map(lit).join(" ")} }
    ?i rdfs:label|skos:altLabel ?l. ?i wikibase:sitelinks ?n. FILTER(?n >= 2)
    ?i rdfs:label ?il. FILTER(lang(?il) = "en")${filter ? `\n    FILTER EXISTS { ${cls.where} }` : ""}
  }`;
  const run = async (query) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await curlFetch("https://query.wikidata.org/sparql", { body: "query=" + encodeURIComponent(query) });
      if (res.status === 200) { try { return (await res.json()).results.bindings; } catch { /* a cut-off answer: ask again */ } }
      await sleep(4000 * (attempt + 1));
    }
    return null;
  };
  const all = await run(q(false));
  const hit = all && (await run(q(true)));
  const rows = hit && (() => { const yes = new Set(hit.map((r) => r.i.value)); return all.map((r) => ({ ...r, ok: { value: String(yes.has(r.i.value)) } })); })();
  if (!rows) return null;
  const ex = cls.exclude ? new RegExp(cls.exclude, "i") : null;
  const title = cls.titleRx ? new RegExp(cls.titleRx, "i") : null;
  const out = {};
  for (const a of answers) {
    const forms = new Set(variants(a).map((v) => v.toLowerCase()));
    const items = rows.filter((r) => forms.has(r.l.value.toLowerCase())).sort((x, y) => Number(y.n.value) - Number(x.n.value));
    const top = items.filter((r, k, arr) => arr.findIndex((z) => z.i.value === r.i.value) === k);
    const good = (r) => r.ok.value === "true" && !(ex && ex.test(r.il.value)) && !(title && !title.test(r.il.value));
    // a player means the best-known thing of that name: any of the three most widely covered will do
    out[a] = { found: top.slice(0, 3).some(good), items: top.length };
  }
  cache[key] = out; save();
  return out;
}

export function obvious(prompt) {
  const f = new URL(`../public/vroomillion/answers/${answerSlug(prompt)}.json`, import.meta.url);
  let tier = null;
  if (fs.existsSync(f)) tier = JSON.parse(fs.readFileSync(f, "utf8")).a?.[0];
  if (!tier?.length) tier = QUESTIONS.find((q) => q.q === prompt)?.a?.[0];
  return (tier || []).map((e) => e.split("|")[0]);
}
const BORROW = ["toyota", "pizza", "elephant", "paris", "taylor swift", "football", "violin", "microsoft", "mount everest", "the godfather"];

export async function verify(prompts, { conc = CONC, e2e = false } = {}) {
  const out = {};
  const jobs = [];
  for (const p of prompts) {
    if (!(CLASSES[p] || CATALOG_CLASSES[p])) { out[p] = { error: "no rule" }; continue; }
    const pos = obvious(p).slice(0, e2e ? 6 : 12);
    const own = new Set(obvious(p).map((x) => x.toLowerCase()));
    const neg = [...(NEGATIVES[p] || []), ...BORROW.filter((b) => !own.has(b)).slice(0, 2)];
    out[p] = { pos: {}, neg: {}, none: [] };
    jobs.push([p, pos, neg]);
  }
  let next = 0;
  await Promise.all(Array.from({ length: conc }, async () => {
    while (next < jobs.length) {
      const [p, pos, neg] = jobs[next++];
      if (e2e) {
        for (const a of pos) out[p].pos[a] = await ask(p, a, true);
        for (const a of neg) out[p].neg[a] = await ask(p, a, false);
      } else {
        const r = pos.length || neg.length ? await fast(p, [...pos, ...neg]) : {};
        if (!r) { out[p].failed = pos.length + neg.length; continue; }
        // an obvious answer that isn't on Wikidata under that name at all can't be judged either way
        for (const a of pos) { if (r[a].items) out[p].pos[a] = r[a].found; else out[p].none.push(a); }
        for (const a of neg) { if (r[a].items) out[p].neg[a] = r[a].found; }
      }
    }
  }));
  for (const [p, r] of Object.entries(out)) {
    if (r.error) continue;
    const pos = Object.entries(r.pos), neg = Object.entries(r.neg);
    r.posHit = pos.filter(([, v]) => v).length; r.posN = pos.length;
    r.posMiss = pos.filter(([, v]) => !v).map(([k]) => k);
    r.negHit = neg.filter(([, v]) => v).map(([k]) => k);
    r.failed = (r.failed || 0) + [...pos, ...neg].filter(([, v]) => v === null).length;
    r.ok = r.posN === 0 ? null : r.posHit / r.posN >= 0.5 && !r.negHit.length && !r.failed;
  }
  return out;
}

if (import.meta.url === "file://" + process.argv[1]) {
  let prompts = [];
  if (arg("--only")) prompts = arg("--only").split(";").map((s) => s.trim()).filter(Boolean);
  else if (arg("--file")) prompts = JSON.parse(fs.readFileSync(arg("--file"), "utf8"));
  const res = await verify(prompts, { e2e: args.includes("--e2e") });
  let bad = 0;
  for (const [p, r] of Object.entries(res)) {
    if (r.error) { console.log(`!! ${p}: ${r.error}`); bad++; continue; }
    const flag = r.ok ? "ok " : "BAD";
    if (!r.ok) bad++;
    console.log(`${flag} ${r.posHit}/${r.posN} ${p}${r.posMiss.length ? "  misses: " + r.posMiss.join(", ") : ""}${r.negHit.length ? "  WRONG ACCEPTED: " + r.negHit.join(", ") : ""}${r.none?.length ? "  (not on Wikidata by that name: " + r.none.join(", ") + ")" : ""}${r.failed ? "  (lookup failed x" + r.failed + ")" : ""}`);
  }
  console.log(`${prompts.length - bad}/${prompts.length} rules pass`);
  if (arg("--json")) fs.writeFileSync(arg("--json"), JSON.stringify(res, null, 1));
}

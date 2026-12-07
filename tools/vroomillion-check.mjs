// ONE IN A VROOMILLION, checked against live Wikidata for every prompt in play with a rule.
// The game gives tier 5 to exactly one answer a prompt: the last answer of its rarest non-empty list
// (rankedLists in js/logic.js; other answers written as Vroomillions play as TURBO, online answers never
// reach it). So for each prompt this checks that the answer it deals as the Vroomillion:
//   - exists: a list of TRAFFIC answers only has none (nothing rare to promote)
//   - really scores 5 (no alias of it is written in a more common tier) and isn't a CRAZY MODE jackpot answer
//   - is real and right: Wikidata files it under the prompt's rule (the same query src/check.js runs)
//   - is obscure: covered by fewer Wikipedias than the rule's FAST LANE line (tiers[1]), the coverage at which
//     the live check itself would only give it TURBO
//   node tools/vroomillion-check.mjs            report (docs/vroomillion-vroomillions.json)
//   node tools/vroomillion-check.mjs --fix      also give each prompt with none a Vroomillion: a real item of the
//        rule's that isn't on the list, in 3-8 Wikipedias. Only answer files (answers/<slug>.json) are changed.
// Results are cached in tools/.vroom-cache.json (git-ignored).
import fs from "node:fs";
import { execFile } from "node:child_process";
import { rows, listsFor, nameWords, search, kindFilter } from "./audit-prompts.mjs";
import { checkQuery, BLOCK_RE } from "../src/check.js";
import { CLASSES } from "../src/answer-classes.js";
import { CATALOG_CLASSES } from "../src/catalog-classes.js";
import { normalize } from "../public/vroomillion/js/logic.js";
import { answerSlug } from "../public/vroomillion/js/racepick.js";

const args = process.argv.slice(2);
const FIX = args.includes("--fix");
const CACHE = new URL(".vroom-cache.json", import.meta.url);
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};
const save = () => fs.writeFileSync(CACHE, JSON.stringify(cache));
const ANS = new URL("../public/vroomillion/answers/", import.meta.url);

function ask(query, secs = 40) {
  if (cache[query] !== undefined) return Promise.resolve(cache[query]);
  return new Promise((resolve) => {
    let tries = 0;
    const go = () => execFile("curl", ["-s", "-m", String(secs), "-X", "POST", "-H", "Accept: application/sparql-results+json",
      "-H", "User-Agent: vroomillion-prompt-audit/1.0 (trivia game data)", "--data-urlencode", "query@-", "-w", "\n%{http_code}",
      "https://query.wikidata.org/sparql"], { maxBuffer: 16 << 20 }, (err, out) => {
      const cut = out ? out.lastIndexOf("\n") : -1;
      const code = cut >= 0 ? out.slice(cut + 1).trim() : "000";
      if (!err && code === "200") { try { const r = JSON.parse(out.slice(0, cut)).results.bindings; cache[query] = r; return resolve(r); } catch { /* */ } }
      if (code === "429" && ++tries < 4) return setTimeout(go, 10000 * tries);
      if (++tries >= 2) return resolve({ error: code });
      setTimeout(go, 3000);
    }).stdin.end(query);
    go();
  });
}
const labelOk = (rule, label) => {
  const ex = rule.exclude ? new RegExp(rule.exclude, "i") : null;
  const title = rule.titleRx ? new RegExp(rule.titleRx, "i") : null;
  return !!label && label.length <= 60 && !BLOCK_RE.test(label) && !(ex && ex.test(label)) && !(title && !title.test(label));
};
// the same lookup as src/check.js (every spelling of the entry is tried, as a player might type any of them)
async function lookup(rule, entry) {
  for (const form of entry.split("|").slice(0, 3)) {
    const r = await ask(checkQuery(rule.where, form, !!rule.exact));
    if (r.error) return { error: r.error };
    const row = r[0];
    if (!row) continue;
    const label = String(row.l.value).replace(/\s*\([^)]*\)\s*/g, " ").trim().toLowerCase();
    if (labelOk(rule, label)) return { found: true, label, n: Number(row.n.value) };
  }
  return { found: false };
}
// a real, obscure item of the rule's that isn't on the list yet: in 3-8 Wikipedias, a plain English name
// (in 3-8 Wikipedias; failing that, up to 20 but always under the rule's FAST LANE line: "a famous person
// named Paul" only accepts people in 8 or more, so a rare one there can have a few more)
async function candidate(rule, lists) {
  return (await candidateIn(rule, lists, 3, 8)) || (await candidateIn(rule, lists, 9, Math.min(20, (rule.tiers?.[1] ?? 25) - 1)));
}
async function candidateIn(rule, lists, lo, hi) {
  if (hi < lo) return null;
  const have = new Set(lists.flat().flatMap((e) => e.split("|").map(normalize)));
  // (a rule over names, "a famous person named Paul", can't be scanned in time: Wikidata's search gives the
  // items with the name first, as for the counts in tools/audit-prompts.mjs)
  let only = "";
  if (nameWords(rule.titleRx)) {
    const ids = new Set();
    for (const w of nameWords(rule.titleRx).slice(0, 6)) {
      for (const id of (await search(w, kindFilter(rule.where))) || []) ids.add(id);
      await new Promise((r) => setTimeout(r, 300));
    }
    if (!ids.size) return null;
    only = `VALUES ?i { ${[...ids].map((x) => "wd:" + x).join(" ")} } `;
  }
  const q = `SELECT ?i ?l ?n WHERE { ${only}${rule.where} ?i wikibase:sitelinks ?n. FILTER(?n >= ${lo} && ?n <= ${hi}) ?i rdfs:label ?l. FILTER(lang(?l) = "en") } LIMIT 3000`;
  const r = await ask(q, 65);
  if (r.error || !r.length) return null;
  const ok = r.map((x) => ({ l: x.l.value, n: Number(x.n.value) }))
    .filter((x) => /^[\p{L}][\p{L} '\-.&]{1,28}$/u.test(x.l) && !/\d/.test(x.l) && !have.has(normalize(x.l)) && labelOk(rule, x.l.toLowerCase()));
  if (!ok.length) return null;
  ok.sort((a, b) => a.n - b.n || a.l.length - b.l.length || (a.l < b.l ? -1 : 1));
  // the least covered of the plain names, checked again the way a player's answer would be (search ranking)
  for (const x of ok.slice(0, 6)) {
    const hit = await lookup(rule, x.l);
    if (hit.found && hit.n <= hi) return { answer: x.l.toLowerCase(), n: hit.n };
  }
  return null;
}

async function main() {
  const todo = rows().filter((r) => !r.retired && r.hasRule);
  const out = [];
  let done = 0;
  const work = [...todo];
  await Promise.all([0, 1, 2].map(async () => {
    while (work.length) {
      const r = work.shift();
      const rule = CLASSES[r.prompt] || CATALOG_CLASSES[r.prompt];
      const line = rule.tiers?.[1] ?? 25;
      const v = r.vroom;
      const res = { prompt: r.prompt, family: r.family, list: r.list, answers: r.answers, vroomillion: v.answer, scores5: v.count === 1, jackpot: v.inJackpot, fastLane: line };
      if (v.answer) Object.assign(res, await lookup(rule, v.entry));
      res.problem = !v.answer ? "none" : v.count !== 1 ? "shadowed" : v.inJackpot ? "jackpot" : res.error ? null : !res.found ? "not found under the rule" : res.n >= line ? `well known (${res.n} Wikipedias, FAST LANE line ${line})` : null;
      // fix: no Vroomillion, or a well-known one, in an answer file
      // (only where there's none: a Vroomillion a person picked that Wikipedia covers widely is left alone and listed
      // for review, as a film like The Hustler can be rare for players however many Wikipedias have it)
      if (FIX && res.problem === "none" && r.list.startsWith("answers/")) {
        const file = new URL(answerSlug(r.prompt) + ".json", ANS);
        const d = JSON.parse(fs.readFileSync(file, "utf8"));
        const pick = await candidate(rule, d.a);
        if (pick) {
          while (d.a.length < 5) d.a.push([]);
          d.a[4] = [pick.answer];
          fs.writeFileSync(file, JSON.stringify(d));
          res.fixed = pick;
        } else res.fixed = null;
      }
      out.push(res);
      if (++done % 50 === 0) { save(); console.log(done, "/", todo.length); }
    }
  }));
  save();
  out.sort((a, b) => (a.prompt < b.prompt ? -1 : 1));
  fs.writeFileSync(new URL("../docs/vroomillion-vroomillions.json", import.meta.url), JSON.stringify(out, null, 0));
  const tally = {};
  for (const x of out) { const k = x.problem ? x.problem.replace(/ \(.*/, "") : x.error ? "lookup failed" : "ok"; tally[k] = (tally[k] || 0) + 1; }
  console.log(tally, FIX ? `fixed ${out.filter((x) => x.fixed).length}, no candidate for ${out.filter((x) => x.fixed === null).length}` : "");
}
await main();

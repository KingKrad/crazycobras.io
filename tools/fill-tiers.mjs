// Fills the middle rarities of thin answer lists from the prompt's own Wikidata rule. A list that only had
// TRAFFIC answers and its one ONE IN A VROOMILLION showed exactly that after a race, though the rule
// accepts hundreds or thousands of answers. For each answer file in play whose CRUISING + FAST LANE +
// TURBO lists hold fewer than MIN answers, this takes the rule's items (the same pattern the live check
// uses), and files each under the rarity the live check would give it (tierFor: Wikipedia coverage against
// the rule's tiers). TRAFFIC and the Vroomillion are never touched; nothing already on the list is added.
//   node tools/fill-tiers.mjs                  every thin list in play
//   node tools/fill-tiers.mjs --only "Name a movie with \"love\" in the title"
import fs from "node:fs";
import { execFile } from "node:child_process";
import { rows, nameWords, search, kindFilter } from "./audit-prompts.mjs";
import { BLOCK_RE } from "../src/check.js";
import { CLASSES } from "../src/answer-classes.js";
import { CATALOG_CLASSES } from "../src/catalog-classes.js";
import { normalize } from "../public/vroomillion/js/logic.js";
import { tierFor } from "./wd-lib.mjs";

const args = process.argv.slice(2);
const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(";").map((s) => s.trim())) : null;
const MIN = 20; // a list with fewer middle answers than this is thin
const CAP = { 2: 60, 3: 80, 4: 120 }; // most added to CRUISING, FAST LANE, TURBO (the live check accepts the rest)

function sparql(query) {
  return new Promise((resolve) => {
    let tries = 0;
    const go = () => execFile("curl", ["-s", "-m", "60", "-X", "POST", "-H", "Accept: application/sparql-results+json",
      "-H", "User-Agent: vroomillion-answer-builder/1.0 (trivia game data)", "--data-urlencode", "query@-", "-w", "\n%{http_code}",
      "https://query.wikidata.org/sparql"], { maxBuffer: 32 << 20 }, (err, out) => {
      const cut = out ? out.lastIndexOf("\n") : -1;
      const code = cut >= 0 ? out.slice(cut + 1).trim() : "000";
      if (!err && code === "200") { try { return resolve(JSON.parse(out.slice(0, cut)).results.bindings); } catch { /* */ } }
      if (++tries < 3) return setTimeout(go, code === "429" ? 15000 * tries : 3000);
      resolve(null);
    }).stdin.end(query);
    go();
  });
}
const labelOk = (rule, label) => {
  const ex = rule.exclude ? new RegExp(rule.exclude, "i") : null;
  const title = rule.titleRx ? new RegExp(rule.titleRx, "i") : null;
  return label.length >= 2 && label.length <= 40 && /\p{L}/u.test(label) && !/[:;()\[\]{}]/.test(label)
    // a trailing " no" reads as a leftover "not this" note in hand lists (test/vroomillion.test.js)
    && !/ no$/i.test(label) && !BLOCK_RE.test(label) && !(ex && ex.test(label)) && !(title && !title.test(label));
};

async function itemsOf(rule) {
  let only = "";
  if (nameWords(rule.titleRx)) { // (a rule over names can't be scanned in time: search for the names first)
    const ids = new Set();
    for (const w of nameWords(rule.titleRx).slice(0, 6)) for (const id of (await search(w, kindFilter(rule.where))) || []) ids.add(id);
    if (!ids.size) return null;
    only = `VALUES ?i { ${[...ids].map((x) => "wd:" + x).join(" ")} } `;
  }
  // (with search hits, no subquery: wrapped, Wikidata would walk the whole class tree before using them)
  const pattern = only ? `${only}${rule.where}` : `{ SELECT DISTINCT ?i WHERE { ${rule.where} } LIMIT 6000 }`;
  return sparql(`SELECT ?i ?l ?n WHERE { ${pattern} ?i wikibase:sitelinks ?n. FILTER(?n >= 2) ?i rdfs:label ?l. FILTER(lang(?l) = "en") }`);
}

async function main() {
  const todo = [];
  const seen = new Set();
  for (const r of rows()) {
    if (r.retired || !r.hasRule || !r.list.startsWith("answers/") || seen.has(r.list)) continue;
    if (only && !only.has(r.prompt)) continue;
    seen.add(r.list);
    const file = new URL("../public/vroomillion/" + r.list, import.meta.url);
    const d = JSON.parse(fs.readFileSync(file, "utf8"));
    const mid = [1, 2, 3].reduce((s, k) => s + (d.a[k] || []).length, 0);
    if (mid < MIN) todo.push({ prompt: r.prompt, file, d });
  }
  console.log("thin lists:", todo.length);
  let done = 0, filled = 0, added = 0;
  const failed = [];
  const work = [...todo];
  await Promise.all([0, 1, 2].map(async () => {
    while (work.length) {
      const { prompt, file, d } = work.shift();
      const rule = CLASSES[prompt] || CATALOG_CLASSES[prompt];
      const items = await itemsOf(rule);
      if (!items) failed.push(prompt);
      else {
        while (d.a.length < 5) d.a.push([]);
        const have = new Set(d.a.flat().flatMap((e) => e.split("|").map(normalize)));
        const pick = { 2: [], 3: [], 4: [] };
        const byItem = new Map();
        for (const x of items) byItem.set(x.i.value, { l: x.l.value.toLowerCase(), n: Number(x.n.value) });
        for (const { l, n } of [...byItem.values()].sort((a, b) => b.n - a.n)) {
          const key = normalize(l);
          if (!key || have.has(key) || !labelOk(rule, l)) continue;
          const t = tierFor(n, rule);
          if (pick[t].length >= CAP[t]) continue;
          have.add(key);
          pick[t].push(l);
        }
        const n = pick[2].length + pick[3].length + pick[4].length;
        if (n) {
          for (const t of [2, 3, 4]) d.a[t - 1] = [...(d.a[t - 1] || []), ...pick[t]];
          fs.writeFileSync(file, JSON.stringify(d));
          filled++; added += n;
        } else failed.push(prompt);
      }
      if (++done % 20 === 0) console.log(done, "/", todo.length);
    }
  }));
  console.log(`filled ${filled} lists, ${added} answers added; nothing found for ${failed.length}`);
  if (failed.length) console.log(failed.join("\n"));
}
await main();

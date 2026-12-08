// Give every rarity of every answer list in play at least one answer, so the results screen's
// SEE EVERY RARITY panel never shows an empty row.
//
// A prompt whose Wikidata items are all very famous (or all obscure) can leave CRUISING, FAST LANE or TURBO
// empty. An empty middle rarity borrows from its nearest neighbour: from a rarer one, its best-known answers
// (each list is ordered best-known first); from a commoner one, its least-known. TRAFFIC lends only past
// its first 7 answers (the first two are the CRAZY jackpot), and ONE IN A VROOMILLION is never touched.
//
//   node tools/balance-tiers.mjs          rebalance and write the files
//   node tools/balance-tiers.mjs --dry    only report
import fs from "node:fs";
import { rows } from "./audit-prompts.mjs";
import { rankedLists } from "../public/vroomillion/js/logic.js";

const dry = process.argv.includes("--dry");
const KEEP_TRAFFIC = 7;

// a: the five lists. Returns true if anything moved.
export function balance(a) {
  while (a.length < 5) a.push([]);
  let moved = false;
  // first lay the lists out as the game plays them (logic.js rankedLists): the last answer of the rarest list
  // is the ONE IN A VROOMILLION, any other answers in a[4] are TURBO. That answer is left where it is.
  const ranked = rankedLists(a);
  if (![1, 2, 3].some((t) => !ranked[t].length)) return false; // every rarity already has answers: leave the file
  ranked.forEach((l, i) => { a[i] = [...l]; });
  moved = true;
  for (let guard = 0; guard < 10; guard++) {
    const empty = [1, 2, 3].find((t) => !a[t].length);
    if (empty === undefined) break;
    let done = false;
    // try neighbours outward: nearer first, rarer before commoner at the same distance
    for (let d = 1; d <= 3 && !done; d++) {
      for (const from of [empty + d, empty - d]) {
        if (from < 0 || from > 3) continue; // a[4] (the Vroomillion) never lends
        const spare = from === 0 ? a[0].length - KEEP_TRAFFIC : a[from].length - 1;
        if (spare < 1) continue;
        const take = Math.max(1, Math.min(spare, Math.floor(a[from].length / 3)));
        const out = from > empty ? a[from].splice(0, take) : a[from].splice(a[from].length - take, take);
        a[empty] = from > empty ? [...a[empty], ...out] : [...out, ...a[empty]];
        moved = done = true;
        break;
      }
    }
    if (!done) break;
  }
  return moved;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const seen = new Set();
  let changed = 0;
  const still = [];
  for (const r of rows()) {
    if (r.retired || !r.list.startsWith("answers/") || seen.has(r.list)) continue;
    seen.add(r.list);
    const file = new URL("../public/vroomillion/" + r.list, import.meta.url);
    const d = JSON.parse(fs.readFileSync(file, "utf8"));
    if (balance(d.a)) {
      changed++;
      if (!dry) fs.writeFileSync(file, JSON.stringify(d));
    }
    if (rankedLists(d.a).slice(1, 4).some((l) => !l.length)) still.push(`${r.prompt}  ${d.a.map((l) => l.length)}`);
  }
  console.log(`${dry ? "would rebalance" : "rebalanced"} ${changed} lists; still missing a rarity: ${still.length}`);
  if (still.length) console.log(still.join("\n"));
}

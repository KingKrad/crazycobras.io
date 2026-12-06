// Applies the catalog rarity check (tools/rarity-catalog.mjs -> data-rarity-catalog.js) to a prompt's answer lists as
// they load from answers/<slug>.json. Both directions: a famous answer filed as rare moves to a more common tier, and an
// obscure answer filed as common moves to RARE. The list on disk is never edited: re-running the check or deleting a
// line here undoes it.
import { normalize } from "./logic.js";
import { RARITY_CATALOG } from "./data-rarity-catalog.js";

// q: { q: prompt, a: [five lists of "name|other name" entries], ... } -> the same with the fixes applied
export function withCatalogRarity(q, table = RARITY_CATALOG) {
  const fix = table[q.q];
  if (!fix || !Array.isArray(q.a)) return q;
  const left = q.a.map((l) => l.length); // answers still in each tier: a move never empties the tier it leaves
  const out = q.a.map(() => []);
  q.a.forEach((list, t) => list.forEach((entry) => {
    const to = fix[normalize(entry.split("|")[0])];
    const dest = Number.isInteger(to) && to >= 1 && to <= 5 && to - 1 !== t && left[t] > 1 ? to - 1 : t;
    if (dest !== t) left[t]--;
    out[dest].push(entry);
  }));
  // a spelling lives in one tier only: the most common one it was put in
  const seen = new Set();
  const a = out.map((list) => list.map((entry) => {
    const forms = entry.split("|").filter((f) => { const k = normalize(f); return k && !seen.has(k); });
    forms.forEach((f) => seen.add(normalize(f)));
    return forms.join("|");
  }).filter(Boolean));
  return { ...q, a };
}

// Rarity check against how well known an answer really is. The signal is English Wikipedia page views over the
// last 60 days (the MediaWiki "pageviews" API), looked up for the answer's name; Wikidata sitelink counts already
// order the answers when a list is built (tools/build-catalog.mjs tiersFor: CRUISING = the 12% most linked,
// FAST LANE = the next 25%, the rest DEEP CUT). Page views are a second, independent signal that catches the
// answers that were filed on the wrong side of those lines.
//
// Tiers here are 1-based like the game: 1 COMMON, 2 UNCOMMON, 3 RARE, 4 ULTRA RARE, 5 LEGENDARY.
// Per prompt the reference scale is the median views of its own answers per tier (a tier with fewer than three
// measurable answers has no median; an answer with no page, or only a disambiguation page, has 0 views and is
// never moved: nothing is known about it).
import { normalize } from "../public/vroomillion/js/logic.js";

// POLICY: every number the rarity check uses. m1..m4 are the prompt's own median views for tiers 1..4.
export const POLICY = {
  // more common: famous answers filed as rare. (The same rule as tools/rescale-rarity.mjs.)
  up: [
    { from: 3, ifViewsAtLeast: { m: 1, times: 2 }, to: 2 },    // FAST LANE with twice the views of the typical COMMON answer -> UNCOMMON
    { from: 4, ifViewsAtLeast: { m: 1, times: 1 }, to: 2 },    // ULTRA RARE as looked up as the typical COMMON answer -> UNCOMMON
    { from: 4, ifViewsAtLeast: { m: 2, times: 1 }, to: 3 },    // ...or as the typical UNCOMMON -> RARE
    { from: 5, ifViewsAtLeast: { m: 1, times: 1 }, to: 2 },    // LEGENDARY as looked up as the typical COMMON answer -> UNCOMMON
    { from: 5, ifViewsAtLeast: { m: 2, times: 1 }, to: 3 },
  ],
  // rarer: obscure answers filed as common. A COMMON answer (hand-picked) with a tenth of the views of the
  // prompt's typical RARE answer is not what "everybody says", so it moves to RARE; an UNCOMMON one with a
  // twentieth of them moves to RARE too. Nothing ever moves past RARE: page views cannot tell obscure from
  // niche-but-real, and the long tail of a list is rare on purpose.
  down: [
    { from: 1, ifViewsBelow: { m: 3, times: 0.1 }, to: 3 },
    { from: 2, ifViewsBelow: { m: 3, times: 0.05 }, to: 3 },
  ],
  minSample: 3,        // answers with views needed for a tier to have a median
  minViews: 1,         // an answer with fewer views than this is "unknown", not obscure
};

export const median = (xs) => { const s = xs.filter((x) => x > 0).sort((a, b) => a - b); return s.length >= POLICY.minSample ? s[Math.floor(s.length / 2)] : null; };

// items: [{ tier (1-5), key, views }] -> { changes: { key: newTier }, medians: [m1..m4] }
export function classify(items, policy = POLICY) {
  const m = [1, 2, 3, 4].map((t) => median(items.filter((x) => x.tier === t).map((x) => x.views)));
  const changes = {};
  const reason = {};
  for (const it of items) {
    if (!(it.views >= policy.minViews)) continue;
    // (CRAZY MODE's jackpot answers are the first two COMMON ones: they are hand-picked and stay where they are)
    const ref = (c) => m[c.m - 1];
    for (const r of policy.up) {
      if (r.from !== it.tier || !r.ifViewsAtLeast) continue;
      const base = ref(r.ifViewsAtLeast);
      if (base && it.views >= r.ifViewsAtLeast.times * base) { changes[it.key] = r.to; reason[it.key] = "famous"; break; }
    }
    if (changes[it.key]) continue;
    for (const r of policy.down) {
      if (r.from !== it.tier || !r.ifViewsBelow || it.protect) continue;
      const base = ref(r.ifViewsBelow);
      if (base && it.views < r.ifViewsBelow.times * base) { changes[it.key] = r.to; reason[it.key] = "obscure"; break; }
    }
  }
  return { changes, reason, medians: m };
}


// Prompts about creative works and the people who make them are left out of the check, in both directions. A work's bare
// title is usually another page on English Wikipedia ("Goldfinger" is the novel and the character, "Elvis" the 2022 film,
// "Journey" a general article, "Friends" the sitcom), so its views say nothing about the answer. Measured in the first
// full run: Goldfinger (a Sean Connery Bond film) was moved COMMON -> RARE and Elvis (a 1979 Kurt Russell film) UP to
// UNCOMMON on the strength of other pages' views. Places, people, animals, foods and things keep the check.
export const WORKS_PROMPT = /\b(movies?|films?|songs?|albums?|shows?|series|sitcoms?|cartoons?|anime|books?|novels?|games?|musicals?|operas?|bands?|groups?|singers?|artists?|rappers?|episodes?|characters?|tv|television|video)\b/i;
// ...and so are prompts about small places: "Napoleon" and "Boston" in Indiana, "Kansas" in Alabama, "Columbia" and
// "Cherokee" are towns whose bare names are famous pages about something else.
export const PLACES_PROMPT = /\b(cit(y|ies)|towns?|villages?|neighbou?rhoods?|districts?|counties|county|boroughs?)\b/i;
export const skipsCheck = (prompt) => WORKS_PROMPT.test(prompt) || PLACES_PROMPT.test(prompt);

// Answers that are redirects to the same page share one number ("Koffing", "Grimer" and "Golbat" all go to the list of
// Pokémon): that number belongs to the page, not to the answer, so a view count that three or more answers of a prompt
// share exactly counts as unknown (0).
export function dropSharedViews(items) {
  const count = new Map();
  for (const it of items) if (it.views > 0) count.set(it.views, (count.get(it.views) || 0) + 1);
  for (const it of items) if (count.get(it.views) >= 3) it.views = 0;
  return items;
}

// ---- page views (network) ----
const UA = "vroomillion-rarity-audit/1.0 (trivia game rarity check)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const titleCase = (s) => s.replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
export const firstUp = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// every spelling of an answer worth trying as a Wikipedia title
export const titleTries = (entry) => [...new Set(entry.split("|").slice(0, 2).flatMap((f) => [firstUp(f), titleCase(f)]))];

// views for up to 50 titles: Map(asked title -> views), following redirects; disambiguation pages count 0
export async function views(titles) {
  const out = new Map();
  let cont = {};
  for (let page = 0; page < 6; page++) {
    const params = new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", prop: "pageviews|pageprops", pvipdays: "60", ppprop: "disambiguation", titles: titles.join("|"), ...cont });
    let j = null;
    for (let attempt = 0; attempt < 4 && !j; attempt++) {
      try {
        const res = await fetch("https://en.wikipedia.org/w/api.php?" + params, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
        if (res.ok) j = await res.json(); else await sleep(2000 * (attempt + 1));
      } catch { await sleep(2000 * (attempt + 1)); }
    }
    if (!j) break;
    const back = new Map(); // final title -> asked titles
    for (const t of titles) back.set(t, [t]);
    for (const n of j.query?.normalized || []) { const v = back.get(n.from) || [n.from]; back.delete(n.from); back.set(n.to, v); }
    for (const r of j.query?.redirects || []) { const v = back.get(r.from) || [r.from]; back.delete(r.from); back.set(r.to, [...(back.get(r.to) || []), ...v]); }
    for (const p of j.query?.pages || []) {
      if (p.missing || p.invalid) continue;
      const sum = p.pageprops && "disambiguation" in p.pageprops ? 0 : Object.values(p.pageviews || {}).reduce((a, b) => a + (b || 0), 0);
      for (const asked of back.get(p.title) || []) out.set(asked, Math.max(out.get(asked) || 0, sum));
    }
    if (!j.continue) break;
    cont = j.continue;
    await sleep(100);
  }
  return out;
}

export { normalize };

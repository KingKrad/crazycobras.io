# VROOMILLION: faster menus, Wikidata-backed daily prompts, rarity check, Krillion-style wording

Branch `feat/vroomillion-prompts-wikidata-motion`, four commits (animations, wording, Wikidata, rarities). Every claim about the
code is from files read in this session; **inferred** marks anything that is not.

`daily-prompts-map.md`, the map the brief points to, does not exist in the repo or on disk. I used `CLAUDE.md`,
`docs/daily-rules-report.md` and the code itself instead.

## Tests

`node --test`: **236 pass, 0 fail** (202 before this branch). New: `test/menu-motion.test.js` (9), `test/rarity.test.js` (18,
including the generated table), `test/wikidata-audit.test.js`, `test/prompt-wording.test.js`. Not run: a browser test
of the whole game after the final commit (the animation timings below were measured in a real browser on the animation commit).

## 1. Menu animations: before and after

Root cause (read in `drive.js` and `style.css`): the new screen stayed hidden until the car trip finished, and two arrival
animations (CSS and WAAPI) stacked their delays. Full inventory with every duration, easing and trigger: `docs/menu-motion.md`.

| Transition | Before | After |
|---|---|---|
| Tap a tab -> screen first visible | 2118-2426 ms (9 taps) | **225-262 ms** (108 ms for one) |
| Screen fully opaque | same frame it appeared (it popped in) | 225-408 ms |
| Trip over, layer removed | 2118-2426 ms | 746-992 ms |
| Drive-in step timings (unturn / leave / gap / brake / settle / turn) | 0.26 / 0.40 / 0.28 / 0.62 / 0.30 / 0.44 s | 0.12 / 0.14 / 0.05 / 0.26 / 0.16 / 0.22 s |
| Redirect when tapping mid-trip | 0.22 / 0.32 / 0.16 / 0.54 / 0.28 / 0.38 s | 0.10 / 0.12 / 0.03 / 0.22 / 0.14 / 0.20 s |
| Interface arrival | 0.46-0.48 s each, delay 0.14 + 0.045 per element, overshoot, 22 px, scale 0.94 | 0.20 s, delay at most 0.08 s, ease-out, 10 px |
| Screen panel (`panel-up`) | 0.28 s overshoot, 40 px | 0.20 s ease-out, 14 px |
| HIT THE GAS: menu fade then race | 0.45 s fade, race after 520 ms | 0.22 s fade, race after 240 ms |
| Popups (`fade-in`) | 0.2 s | 0.18 s ease-out |
| Passport viewer box | 0.35 s overshoot | 0.20 s ease-out |
| Quest toast in / out | 0.35 s / 0.30 s | 0.22 s / 0.18 s |
| Button press | 0.06-0.15 s | unchanged (already quick) |
| `prefers-reduced-motion` | drive-in respected it; panels, popups, toasts, launch fade did not | all of them fade only (0.12 s) |

Only `transform` and `opacity` move. A tap during a trip is still redirected and ends with no leftover classes (tested).
Left alone on purpose: the passport page turn, the car reveal, in-race effects (they are the feature, not a menu changing).

## 2. Wikidata: every prompt

`tools/prompt-inventory.mjs` inventories all **4,751** catalog prompts; the **1,200** a daily race can play (79-day order, extras and
the daily pool) are in `docs/prompt-audit.md` with their rule's property and class IDs spelled out (labels in
`docs/wikidata-ids.json`); every prompt, including the other modes, is in `docs/prompt-audit.csv`.

- All **1,200** daily prompts have a Wikidata rule (test-enforced). Rule shapes: instance of / subclass of 719, instance of 354,
  other patterns 107, subclass of 16, description text 4.
- Answer lists: 665 come from Wikidata lists, 535 are hand-written lists whose live check still goes to Wikidata. Of all 4,751:
  1,729 have a rule; **3,022 have none** (2,842 hand-list prompts of the other modes, 436 dictionary word games): word games are
  judged by spelling, open or subjective prompts have no class. They are flagged with their reason in the CSV, not wired.
- **Live verification** (`tools/verify-scheduled.mjs`, using the repo's `verify-rules`): **768 of the 1,200 checked**:
  615 pass, 147 flagged, 6 have no obvious answers to test; **432 were not run** (Wikidata rate limits). Flagged means fewer
  than half of the obvious answers matched or a plainly wrong one was accepted; many flags are the checker's limit (it takes the
  three best-covered items of a name, so "Homer", "Apple", "Mars" look wrong) and I did not triage them one by one.

Rule defects found and fixed (commit "Wikidata"):

1. `build-answers.mjs` unioned "is a human" / "is a fictional character" into live rules: **any real person was a valid
   Simpsons / South Park / Family Guy character, any human a racing driver.** Real humans are now excluded; racing driver is
   the occupation (P106) with subclasses (obvious answers accepted 0/5 -> 4/5 with the old crutch removed).
2. golfer (P106 Q11303721), famous athlete (P106/P279* Q2066131), star (Q523): description-regex rules replaced (checked 4/5, 7/8, 5/6).
   Boy band / girl group (Q216337, Q641066) keeps the description match as fallback (class alone 3/6).
3. "Name a famous album" required a prize: Abbey Road, Rumours rejected. Now any album: **6/11 -> 10/11**; family rebuilt 63 -> 391 answers.

Tried and **not** shipped (found too little): a structural tech-company rule (1 of 6 obvious companies) and opera (0 of 6).
Not verified in time, so kept as they were: insect (taxon chain to Q1390) and chemical compound (Q11173).

Open issues (all in the table's last column): description-text rules left: Christmas song, tech company, boy band fallback,
insect (+ Marvel character, Muppet, compound in other modes); "Name a pizza topping / breakfast food / cocktail" accept any
food (the `FOOD` rule is any item under food; "pizza" is accepted); Family Guy characters 2/5 accepted (Peter Griffin, Lois Griffin,
Quagmire missed: their show link is not modelled the way the rule expects); several flagged prompts (poet, composer, '90s movie, farm
animal, airport, national park) need a rule rewrite I did not do. "Toyota" accepted as a city is correct (Toyota is a city in Japan).

## 3. Rarity

How it works now, the signal, every threshold and the result: `docs/rarity.md`. In short: tiers come from Wikipedia language
count; the new check compares English Wikipedia page views (60 days) with the prompt's own tier medians, moving famous answers
up and obscure COMMON/UNCOMMON ones to RARE (never past it). **Result: 340 prompts, 15,135 answers looked up, 39 moves** (28 more
common, 11 rarer). A first run moved 256 and was cut down after reading the moves (works, small places, redirects, short titles
are excluded: their bare titles are other pages). **About one in five of the remaining 39 is still doubtful** (inferred from my
reading, not independently labelled). Prompts about movies, songs, shows, bands and small places (541 + the place prompts) get no
page-view check at all, so "famous never rare / obscure never common" is **measured for 340 of the 1,200 daily prompts, not all of them**.

## 4. Prompts like Krillion

`docs/prompt-style.md`. Krillion was **not opened**: the evidence is third-party pages (one day's seven prompts, a how-it-works
text), so the traits are second-hand. VROOMILLION's wording already matches the measurable ones (every prompt opens "Name a...";
median 34 characters, 90th percentile 55, against 28-56 for Krillion's seven). Changed: a display-only wording layer
(`catalog/wording.js`; keys, answer files, stats and the daily order untouched) shortening the 8 prompts with "(any ...)" brackets.
**Not done:** replacing "famous" (196 prompts) with a visible bound, and adding new Krillion-style category prompts (the
daily order is append-only; I did not add families blind).

## What was not done or not verified

- 432 of 1,200 daily prompts not live-verified; the 147 flags are untriaged.
- The branch is committed locally; **pushing and opening the PR need your GitHub sign-in** (`gh` is not logged in and `git push`
  waits on credentials).
- The 3,022 prompts without a rule are flagged, not wired.
- No browser test of the whole game after the rarity and wording commits (unit tests only).

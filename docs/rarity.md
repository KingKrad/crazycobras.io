# How rarity works, and how it is checked

Everything here was read from the files named. Numbers from the last run are in `docs/rarity-report.json`.

## How a tier is assigned today

Tiers are 1 to 5 in the game (COMMON, UNCOMMON, RARE, ULTRA RARE, LEGENDARY). An answer's tier is where it sits in the
prompt's answer file, `public/vroomillion/answers/<slug>.json` (`a` = five lists).

| Source of the list | How the five lists are filled | File |
|---|---|---|
| Catalog prompt with a Wikidata rule | list 1 = the hand-picked obvious answers; the other items are ranked by **how many Wikipedia languages cover them** (Wikidata sitelinks): the top 12% of the rest are list 2, the next 25% list 3, the tail list 4, three sampled from the sparsest part list 5 | `tools/build-catalog.mjs` `tiersFor` |
| Catalog prompt, hand-written list | tiers as written in `catalog/hand*.js` | `tools/build-catalog.mjs` |
| Older prompt (`data.js`, 569 of them) | hand tiers, then rescaled **up only** (a famous answer filed as rare moves to a more common tier) using page views | `tools/rescale-rarity.mjs` |
| Live check (answer not in the file) | looked up on Wikidata when played: sitelinks at or above the rule's first threshold are UNCOMMON, above the second RARE, anything else ULTRA RARE | `src/check.js`, client `onlineTier` |

Before this change nothing re-checked the catalog prompts (the ones the daily races play) against how well known an answer
really is, and nothing could make an obscure hand-picked "common" answer rarer.

## The measurable signal

English Wikipedia **page views over the last 60 days** for the answer's name (MediaWiki `prop=pageviews`, redirects
followed, disambiguation pages count as 0). It is independent of the sitelink count that built the tiers, so it catches
answers on the wrong side of those lines. For each prompt the scale is the prompt's *own* median views per tier, so a
prompt about obscure things is judged against obscure things.

A tier has a median only if three of its answers have page views. An answer with no page, or only a disambiguation page,
has 0 views and is never moved: "no data" is not "obscure".

## Thresholds (`POLICY` in `tools/rarity-lib.mjs`, tested in `test/rarity.test.js`)

Famous answers filed as rare move to a more common tier:

| Filed as | Moves if its views are at least | To |
|---|---|---|
| RARE | 2 x the prompt's median COMMON views | UNCOMMON |
| ULTRA RARE | 1 x median COMMON views | UNCOMMON |
| ULTRA RARE | 1 x median UNCOMMON views | RARE |
| LEGENDARY | 1 x median COMMON views | UNCOMMON |
| LEGENDARY | 1 x median UNCOMMON views | RARE |

Obscure answers filed as common move to RARE (never past it):

| Filed as | Moves if its views are below | To |
|---|---|---|
| COMMON | 0.10 x the prompt's median RARE views | RARE |
| UNCOMMON | 0.05 x the prompt's median RARE views | RARE |

Rules of the check: nothing is made rarer than RARE (page views cannot tell obscure from niche, and the long tail is rare on
purpose); the two jackpot answers CRAZY MODE draws from the top of COMMON are never moved; a move never empties the tier
it leaves.

## What is left out of the check, and why

A first full run over all 917 prompts moved 256 answers (170 up, 86 down). Reading the moves showed the signal is wrong
whenever an answer's bare title is another page, so these are excluded (`tools/rarity-lib.mjs`):

- **Prompts about works and the people who make them** (movie, song, album, show, band, singer, character ...): 541 prompts.
  Goldfinger (a Sean Connery Bond film) was being moved COMMON -> RARE and Elvis (a 1979 Kurt Russell film) up to UNCOMMON on the
  views of the novel and of the 2022 film.
- **Prompts about small places** (city, town, neighbourhood, district, county ...): "Napoleon" and "Boston" in Indiana,
  "Kansas" in Alabama.
- **View counts shared exactly by three or more answers of a prompt**: they are redirects to one page (Koffing, Grimer and
  Golbat all land on the list of Pokemon, 33,566 views each), so the number belongs to the page.
- **Titles of three letters or fewer** ("Om" is not the river).

What remains: **340 prompts, 15,135 answers looked up, 39 moves (28 made more common, 11 made rarer)**, listed answer by
answer in `docs/rarity-report.json`. Reading all 39, roughly 8 are still doubtful (a bare title that is also something else:
"Cicero", "Hand", "Pomeranian"; "Taiwan" is in a list of countries over 1 million km2 where it does not belong, which is a list
defect that the views happened to surface). That is a measured error rate of about one in five for the moves this check makes;
it is why every move is a line in a generated table that can be deleted, and why nothing is made rarer than RARE.

## How it is applied

`tools/rarity-catalog.mjs` writes `public/vroomillion/js/data-rarity-catalog.js` (prompt -> answer -> new tier). The answer
files on disk are **not edited**: `rarity-apply.js` applies the table when the answers load (`main.js loadAnswers`), so
deleting a line, or the file, undoes it. Re-running the tool needs no state but a git-ignored page-view cache.

## Limits (inferred, not measured)

- 60 days of page views are noisy for things in the news; the 10% and 5% floors are deliberately low for that reason.
- The check reads English Wikipedia only, so an answer famous mostly outside English-language media can look obscure.
  It is only ever moved to RARE, not past it, for that reason.
- Page views were looked up for up to 12 / 15 / 15 / 15 / 5 answers per tier of each prompt, not every answer in long lists.

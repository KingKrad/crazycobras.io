# Prompt style: Krillion compared with VROOMILLION

## What was and was not available

Krillion (krillion.io) was **not opened directly**: the session could search the web but the evidence below comes from
third-party pages that describe the game and republish its daily sheets. Everything in "What Krillion does" is therefore
**secondhand**, and anything marked *(assumed)* is an inference, not an observation.

Sources (all read in this session):

- The Word Finder, "Krillion Answers Today: All 7 Prompts by Tier" (thewordfinder.com/misc-solvers/krillion-answers/),
  the dive for 30 Nov 2026: seven prompts with how many accepted answers each tier held, plus a "How Krillion Works" section.
- Beebom's Krillion page, an Aiidelist game guide ("Krillion Game Guide 2026: How to Play, Find Rare Answers..."), and a
  Straight Dope thread. They agree on the format and disagree on how rarity is worked out (see below).

No Krillion prompt is copied anywhere in the repo. The one day of prompts that was read is used only to measure style.

## What Krillion does (secondhand)

| Trait | What the sources say |
|---|---|
| Format | 7 prompts a day, the same for everyone; prompt shown 3 s, then 25 s to type one answer |
| Wording | "Name a ..." / "Name something ...", one short sentence, no brackets, no "famous". The seven read on 30 Nov were 28 to 56 characters long |
| Categories | everyday life rather than trivia: places, body, household, pets, health, music, weather. One prompt of the seven had a spelling twist (a word ending), the rest were plain categories |
| Bounds | the category carries the limit, and a prompt often says its bound outright ("... people get for cosmetic reasons", "... meant for pets") |
| Size of the answer set | large and open: the sheet counted from about 30 accepted answers (a country twist) to over 5,000 in a single tier for others |
| Tiers | six tiers scored 10, 15, 30, 60, 85, 100 (sources differ on the exact count and names: Plankton, Schooler, Rare, Deep Cut, One in a Krillion) |
| Shape of the tiers | the most common tier holds a handful of answers (2 to 9 on that day); the rare end holds the most. The "One in a Krillion" is one designated answer worth 100 |
| How rarity is decided | one guide says: from how often the word or name appears in what people read and write, with a language model and a manual pass for the rest; **not** from how many players typed it. (A fan-made Minecraft variant says the opposite, so this is the least certain row.) |

## How VROOMILLION compared before this change (read from the repo)

Measured by `tools/prompt-inventory.mjs` over the 1,200 prompts a daily race can play (the 79-day order, its extras and the
daily pool; the rest of the 4,751 catalog prompts are in `docs/prompt-audit.csv`):

- Wording: 100% start "Name a/an/the/any/something/someone ..."; length median **34**, 90th percentile **55**, longest **78**
  characters. This already sits inside Krillion's observed 28 to 56 range, so a mass rewrite for length would change nothing.
- Subjective wording: **196** prompts say "famous" (190 of them in the "famous person named X" families). Eight carry a
  bracket that only restates "any" ("(any series)", "(any species)", "(any era)" ...).
- Answer sets: every scheduled prompt has a Wikidata rule, so the live check accepts any matching item, not only a short
  famous list. Items are tiered by how many Wikipedia languages cover them (`tools/build-catalog.mjs tiersFor`), the
  same idea as Krillion's "how widely is it written about", and the same direction (common = well covered).
- Scoring: five tiers (COMMON to LEGENDARY) instead of six; one LEGENDARY per prompt, like "One in a Krillion". Not changed:
  the scoring curve is VROOMILLION's own.

## What was changed, and what was left

1. **Display wording layer** (`public/vroomillion/js/catalog/wording.js`). The catalog's wording is the key for answer
   files, Wikidata rules, stats, saved data and the daily order, so it is never edited. A prompt that reads badly gets a
   display wording; the eight "(any ...)" prompts were shortened to Krillion-style single sentences.
2. **"famous" kept, and why.** The live rule accepts every matching item and pays more for obscure ones, so "famous" is
   not an exact description of what is accepted. But for the "famous person named X" prompts it is the only thing that
   stops "Name a person named Michael" from meaning every Michael who ever lived, and the rarity tiers already reward
   going deeper. Replacing it needs a measurable bound per prompt (a sitelink floor shown to the player), which is a design
   change to the scoring screen rather than a wording fix, so it is listed under open issues and not done here.
3. **Not done: new Krillion-style category prompts.** Adding families changes the daily pool, and the daily order is
   append-only by rule (CLAUDE.md). Candidate additions are listed in the audit notes instead of being added blind.

## Assumptions to check when krillion.io is reachable

- The 28 to 56 character range comes from one day (seven prompts); the real spread is probably wider *(assumed)*.
- The tier shape (a tiny common tier, a huge rare tier) is from the same single day *(assumed to be typical)*.
- Whether Krillion words an explicit bound on most prompts is inferred from three of the seven.

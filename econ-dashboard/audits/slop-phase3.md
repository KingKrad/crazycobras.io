# Slop Report: Economy learning dashboard (phase 3, artifact 594a9ff3-1a6a-4d59-b9a9-afb36857df22, version 1797531649-b0c3)

**Overall: 93/100** · All eleven routes are built and nothing is Critical or High. What is left is a sameness in the lesson structure (which the plan requires) and a few keyboard and touch-target gaps.
**AI-likelihood:** Mixed: the lessons are seven topics of the same shape (four headings, three questions, one connecting line), which is the strongest machine-made tell; against that, the copy is plain, has no marketing phrases, no em dashes and no exclamation marks, and every number sits next to its source and formula.

Method: the served files were taken from the same local copy that was published (hashes matched in phase 2; the changed files were published from disk). Equivalent of the standard regex sweep (secrets, injection sinks, AI copy, placeholders, storage, trackers), every hit opened; then a read of `app.js`, `lessons.js`, `charts.js` and `style.css`. Rendered screenshots of all routes at 400 and 1240 px were viewed. The database was probed through `db_write`, `db_get`, `db_list` (also at `asLevel: admin`).

| Category | Score | Critical | High | Medium | Low |
|---|---|---|---|---|---|
| Security | 100 | 0 | 0 | 0 | 0 |
| Legal & Compliance | 97 | 0 | 0 | 0 | 1 |
| AI-Slop / Authenticity | 87 | 0 | 0 | 1 | 2 |
| Craft & Quality | 80 | 0 | 0 | 2 | 2 |

Weighted: 100×.35 + 97×.25 + 87×.25 + 80×.15 = 93.0. No Critical finding, so no cap.

**N/A (mentioned once):** privacy policy, cookie banner, terms of service, analytics consent. The page is private to one person. The only data stored is that person's own stage and answers, in an owner-only database area; no tracker, no other viewer.

## Fix these first
1. **Q1**: switching stage moves keyboard focus off the stage buttons.
2. **Q2**: stage buttons are 40px tall; the rest of the page uses 44px.
3. **A1**: seven topics share one skeleton (plan-mandated; not fixable here).

## Why it looks AI-made (and what doesn't)
What reads machine-made: `lessons.js` has seven topics, each with the same four H3 headings, a 20 to 60 word paragraph under each, exactly three quiz questions and one `connects` sentence. "Why it bites" and "Why the Fed cares" are the stock "Why it matters" slot. The look is Geist, hairline borders and one accent (shadcn-adjacent).

What reads hand-made: no gradient, glow, emoji, em dash or exclamation mark anywhere in the strings; no "unlock", "seamless", "robust" or similar phrases (`grep` finds only "cutting rates"); questions that name the exact threshold (`Above (over 2.2%)`); a scorecard that shows the Fed's own misses; sources and formulas shown on every series.

## Findings

### Security
None. No `innerHTML`, `eval`, storage or cookies (`grep` is empty). All data, note and database values are set with `textContent`. The note's topic id is used in a link only if it is one of the seven known ids (`app.js` `renderNote`). Database rules are owner-only for `progress` and `answers`; the probe document was written, read, deleted and the collection listed empty at owner and admin level.

### Legal & Compliance

#### L1 · Low · Google Fonts loaded from Google's servers
- **Where:** `index.html:7-9`. Same as phase 2; kept because the plan fixes Geist from Google Fonts.

### AI-Slop / Authenticity

#### A1 · Medium · Seven same-shaped lessons
- **Where:** `lessons.js`, every topic's `headings`, `guided`, `questions`.
- **Why it matters:** one template repeated seven times is the main tell that a machine wrote the content.
- **Fix:** vary the shape per topic (for example recession gets a short timeline instead of four paragraphs). Not changed: the plan fixes four headings, three questions and a `connects` line per topic (PLAN.md §3, phase-3 step 3.1).

#### A2 · Low · Stock heading "Why it bites"
- **Where:** `lessons.js`, inflation heading 2. Plan-mandated heading text.

#### A3 · Low · Starter-kit look
- **Where:** `style.css`. Unchanged from phase 2.

### Craft & Quality

#### Q1 · Medium · Keyboard focus is lost when the stage changes
- **Where:** `app.js` `setStage` calls `render()`, which focuses the route heading.
- **Why it matters:** a keyboard user who presses `Hints` lands on the page heading and has to tab back to the control.
- **Fix:** after the re-render, focus the pressed button of the same stage control.

#### Q2 · Medium · Stage buttons are 40px tall
- **Where:** `style.css:56` `.seg button { min-height: 40px; }`. Tabs, range buttons, radio rows and `.btn` are all 44px.
- **Fix:** `min-height: 44px`.

#### Q3 · Low · A status message sits inside a heading
- **Where:** `app.js` `renderAnalyst`: the `role="status"` span is a child of the `h3`, so the heading's name changes to "Your read Saved".
- **Fix:** put the status span after the heading.

#### Q4 · Low · No `meta name="description"`, `og:image` or favicon; en dashes in numeric ranges
- **Where:** `index.html`; `lessons.js:42,135` (`0–1.5%`). The ranges are the plan's exact question text.

## What's actually good
- Every written value (data, note, database) reaches the page through `textContent`.
- Nothing writes to the database on load; writes are one per document at a time, only on change, capped at 20 KB, and drafts survive a republish through `claude.hot`.
- The page still works with no database (banner, answers kept in memory), which the smoke test exercises.
- Hints stage locks each answer and shows the live latest value next to the explanation.

---
*Automated + manual review of source only. Not legal advice; not a substitute for a penetration test.*

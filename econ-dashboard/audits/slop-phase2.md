# Slop Report: Economy learning dashboard (phase 2 skeleton, artifact 594a9ff3-1a6a-4d59-b9a9-afb36857df22)

**Overall: 89/100** · A clean, deliberate skeleton with no security or legal problems. What costs points is that it still ships stub text and nine "Coming next." routes, and two small accessibility gaps.
**AI-likelihood:** Mixed: the soft tells are Geist plus hairline borders plus one orange accent (a shadcn-adjacent look) and a seven-tab row; the page has no gradient, glow, emoji, em dash, stock sections or marketing copy, which is what makes it read as hand-made.

Method: the 8 served files were compared by sha256 with `list_files` (all identical to `econ-dashboard/site/`), copied to the scratchpad and swept with an equivalent of the standard regex scanner (secrets, injection sinks, AI copy, placeholders, trackers, craft). Every hit was opened; the only apparent hits were false positives (`…`, `▲`, `→` matched by the emoji pattern). Then read end to end: `index.html`, `style.css`, `charts.js`, `app.js`, `lessons.js`. `data.json` and `summary.json` are data only. No live checks against FRED.

| Category | Score | Critical | High | Medium | Low |
|---|---|---|---|---|---|
| Security | 100 | 0 | 0 | 0 | 0 |
| Legal & Compliance | 97 | 0 | 0 | 0 | 1 |
| AI-Slop / Authenticity | 67 | 0 | 2 | 0 | 1 |
| Craft & Quality | 87 | 0 | 0 | 1 | 2 |

Weighted: 100×.35 + 97×.25 + 67×.25 + 87×.15 = 89.0. No Critical finding, so no cap.

**N/A (mentioned once):** privacy policy, cookie banner, terms of service, analytics consent. The page is private to one person, has no form, tracker or account, and collects nothing (the database arrives in phase 3 and stores only the owner's own entries).

## Fix these first
1. **A1**: `lessons.js` ships the literal text `Placeholder.` under four headings.
2. **A2**: nine of eleven routes show only `Coming next.`
3. **Q1**: the readout's `▲ vs 3 months ago` has no direction for screen readers.

## Why it looks AI-made (and what doesn't)
What reads hand-made: one deliberate palette (aluminium ground, black ink, one burnt-orange pointer), no gradient text, no glow blobs, no emoji, no em dash anywhere in the strings, no hero or "trusted by" strip, numbers with their source and arithmetic on the page ("How it is worked out: (this month ÷ same month a year earlier − 1) × 100"), and a connected-chain overview instead of a grid of identical cards.

What reads machine-made: the typeface and chrome (`Geist`, 1px `--line` borders, 6px radius, one accent) are the Vercel/shadcn starter look; and while `Placeholder.` text is in place, the page has the empty-template feel (four identical H3 plus one-word paragraph).

## Findings

### Security
None. No `innerHTML`, `eval` or other sinks (`grep` is empty); every string is set with `textContent`. `fetch` only reads the page's own `data.json` and `note.json`. No keys, tokens, cookies, storage or third-party scripts. The only external request is the Google Fonts stylesheet (see L1).

### Legal & Compliance

#### L1 · Low · Google Fonts loaded from Google's servers
- **Where:** `index.html:7-9`
- **Why it matters:** sends the viewer's IP to Google; a German court found this a GDPR problem in 2022. The page is private, so the practical risk is nil.
- **Fix:** self-host Geist as a file in the artifact if the page is ever shared widely. The plan fixes Geist from Google Fonts (PLAN.md §3), so this is not changed.

### AI-Slop / Authenticity

#### A1 · High · Placeholder copy ships
- **Where:** `lessons.js:19` `guided: { whatIs: 'Placeholder.', why: 'Placeholder.', read: 'Placeholder.', forecasts: 'Placeholder.' }`, rendered on `#inflation` under four real headings.
- **Why it matters:** a visitor sees four headings with one word under each.
- **Fix:** write the real paragraphs from the facts the plan lists for inflation (plan step 3.1 has them). Phase 3 writes the other six topics.

#### A2 · High · Nine routes show `Coming next.`
- **Where:** `app.js:99-101`: `h('p', null, 'Coming next.', view)` for start, growth, jobs, fed, recession, consumers, markets, scorecard, notebook.
- **Why it matters:** the tab row advertises eleven sections and nine are empty.
- **Fix:** build them (plan phase 3, steps 3.2 and 3.3). Cannot be fixed inside phase 2 without doing phase 3.

#### A3 · Low · Starter-kit look
- **Where:** `style.css` (Geist, 1px borders, 6px radius).
- **Fix:** optional. If it ever needs a more personal look, change the heading typeface only.

### Craft & Quality

#### Q1 · Medium · Direction arrows are not announced
- **Where:** `charts.js:76-83`: the readout is one text string, `▲ vs 3 months ago`. Screen readers say "black up-pointing triangle".
- **Fix:** wrap the arrow in an `aria-hidden` span and add an `.sr` sentence (`up from 3.1`), as the overview nodes already do.

#### Q2 · Low · No `meta name="description"`, `og:image` or favicon
- **Where:** `index.html:3-9`. The required `claude:search` tag is present.
- **Fix:** optional for a private page.

#### Q3 · Low · Focus ring removed on the route heading
- **Where:** `style.css:49` `main h2:focus { outline: none; }`. The heading is focused by script on each route change and is not interactive, so this is the usual pattern; all real controls keep `:focus-visible` rings.
- **Fix:** none needed.

## What's actually good
- Every string reaches the DOM through `textContent`; the page cannot be injected through `data.json`, `note.json` or later the database.
- Sources, FRED links and the formula are on each series, and the footer carries the original-source notices.
- Chart has a keyboard path (Arrow keys, Escape), a text table of the last 12 readings, 44px targets and no red/green better/worse colouring.
- Recession bands, 10-year default range, and honest `Since 2000` / `All data` labelling.

---
*Automated + manual review of source only. Not legal advice; not a substitute for a penetration test.*

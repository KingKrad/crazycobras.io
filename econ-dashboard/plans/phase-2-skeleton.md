# Phase 2: Walking skeleton, published (ends in: artifact live with overview + inflation topic, smoke test passes, slop audit #1 fixed)

Context, tokens and guardrails: `econ-dashboard/PLAN.md` §3–4. Requires Phase 1.

**Step 2.1: Read the artifact page rules**
- Do: call `mcp__claude-artifacts__guide` with `intent: "other"`, then with `topic: "pages"`. From the pages answer, copy the `claude.hot` rules for state; you will use `window.claude?.hot?.snapshot` / `ready` in step 2.5 (not the long input-restoring script, because fields are drawn by script).
- Verify: you have the pages text in context; it states that `fetch` to other hosts is blocked and own files load by relative path.

**Step 2.2: Write `site/index.html`**
- Do: a complete document, in this order:
  - `<!DOCTYPE html>`, `<html lang="en">`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<title>Economy learning dashboard</title>`, then exactly:
    `<meta name="claude:search" content="A personal learning dashboard for the US economy. It shows the latest data on growth, jobs, inflation, interest rates, recession signals, consumers and markets, with lessons that fade from guided explanations to hints to an analyst checklist. It also scores past Federal Reserve forecasts against what happened. Think of an economics course built around a live indicator board.">`
  - Google Fonts link: `https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&display=swap` (with the two `preconnect` links), then `<link rel="stylesheet" href="style.css">`.
  - Body: `<header id="top">` with `<h1>The US economy, this week</h1>` and `<p id="asof">Loading the latest data…</p>`; `<nav id="tabs" class="scroll">` (filled by script); `<main id="view"></main>`; `<footer>` with the footer text from PLAN.md §3; then `<script src="charts.js"></script><script src="lessons.js"></script><script src="app.js"></script>` last in body.
- Verify: `grep -c '<script src=' econ-dashboard/site/index.html` → `3`.

**Step 2.3: Write `site/style.css`**
- Do: start with the guide's base lines (`:root{color-scheme:light dark; ...light-dark()...}`, `[data-theme=light]`/`[data-theme=dark]` overrides, `*{box-sizing:border-box;min-width:0}`, `body{margin:0;overflow-x:clip}`, `.scroll{overflow-x:auto}`, the `.stack` table rules) using the tokens table from PLAN.md §3 through `light-dark()`. Then style: header band (`--bg`, title per tokens), `#tabs` (one row of links, 44px tall targets, active link has a 3px `--accent` underline, `position:sticky;top:0` only `@media (min-width:900px)`), `.panel` (`--panel`, 1px `--line` border, radius 6px, padding 16px), `.seg` segmented control (3 buttons, radius 999px, selected = `--ink` background with `--bg` text), `.chart` (position:relative), `.tip` tooltip (absolute, `--panel`, 1px `--line`, 13px, pointer-events:none), `:focus-visible{outline:2px solid var(--accent);outline-offset:2px}`, inputs/textarea 16px font. `@media (prefers-reduced-motion: reduce){*{transition:none!important}}`.
- Verify: `grep -c 'light-dark(' econ-dashboard/site/style.css` → ≥ 8.

**Step 2.4: Write `site/charts.js`**
- Do: one global function `window.drawChart(el, spec)`. Behaviour:
  - `spec = {series:[{id, label, color:'var(--accent)'|'var(--s2)'|'var(--s3)', type:'line'|'bar'|'dots', dash:false}], range:'2y'|'10y'|'all', ref:{y:2, label:'Fed target 2%'}|null}`. Data comes from `window.DATA.series[id].points` and `window.DATA.recessions`.
  - Builds inside `el`: a legend row (swatch + label + latest value for each series, `textContent` only), a range row with 3 buttons `2Y` `10Y` `Since 2000` (current one `aria-pressed="true"`; clicking redraws with that range), an `<svg>` and a `.tip` div.
  - Size: width = `el.clientWidth`; height 240px (180px when width < 500). Margins top 12, right 12, bottom 28, left 44.
  - x: time scale over the range window ending at the latest date across the spec's non-projection series (`2y` = 730 days, `10y` = 3652 days, `all` = from 2000-01-01). Projection points (`dots`) after the window end extend the x domain to include them. Points of `freq:'a'` series are plotted at `<year>-11-15`, because they describe Q4 or year end, not January.
  - y: min/max of visible values and `ref.y`, padded 8%; bars always include 0. 5 ticks at a step from {0.1,0.2,0.25,0.5,1,2,2.5,5,10,20,25,50,100,…}. Gridlines 1px `--line`. Tick labels 13px `--muted`.
  - x ticks: one per year (2y), every 2 years (10y), every 5 years (all), label = year.
  - Recession bands: `rect` per recession overlapping the window, fill `var(--rec)`.
  - Marks: `line` = 2px path, `dash` → `stroke-dasharray:5 4`; `bar` = rects width `max(1, plotWidth/n − 1)`, fill series colour; `dots` = circles r 4 plus a 1px dashed connecting line.
  - `ref`: 1px dashed `--ink` line with its label at the right end, above the line.
  - Tooltip: transparent overlay rect; on `pointermove` find the nearest date of the first series, draw a 1px vertical rule, fill `.tip` with the date (`Nov 2026` for m/q/a, `Dec 15, 2026` for d/w) and each series' value at that date (`valueAt`) with units; keep the tip inside `el`. `pointerleave` hides it. `el.tabIndex = 0`; ArrowLeft/ArrowRight move the tooltip one point; Escape hides it.
  - Redraw on resize: `const ro = new ResizeObserver(() => draw()); ro.observe(el);`.
  - `el.setAttribute('role','img')` and `aria-label` = `"<first label>, latest <value> <units> (<date>)"`.
- Verify: `node --check econ-dashboard/site/charts.js` → no output.

**Step 2.5: Write `site/app.js` (skeleton scope) and a stub `site/lessons.js`**
- Do (`lessons.js`): `window.TOPICS = [...]` with just the `inflation` topic object (full schema is in phase 3, step 3.1; for now fill only `id`, `name`, `charts`, and `guided` with one-sentence placeholders that phase 3 replaces). `window.PRIMER = []`.
- Do (`app.js`), wrapped in one `{ ... }` block:
  - Boot: `Promise.all([fetch('data.json',{cache:'no-store'}), fetch('note.json',{cache:'no-store'})])`; `note.json` may 404 → treat as `null`. While waiting, `#asof` shows `Loading the latest data…`; on failure it shows `Couldn't load the data file. Reload the page to try again.` On success set `window.DATA` and `#asof` = `Data as of <Mon D, YYYY of fetchedAt> · FRED, Federal Reserve Bank of St. Louis`.
  - Helpers on `window`: `L(id)` latest value; `D(id)` latest date; `A(id, days)` value at (latest date − days) via `valueAt`; `fmt(v, units)` (1 decimal for %, 0 for thousands/claims/index ≥ 100, 2 for spreads), `arrow(now, before, eps=0.1)` → `▲`/`▼`/`▬`.
  - Router: render the route in `location.hash` (default `overview`) on load and on `hashchange`; tabs row lists Overview, Start here, the 7 topic names, Scorecard, Notebook; unknown hash → overview. In this phase routes other than `overview` and `inflation` show `<p>Coming next.</p>`.
  - Overview (the page's picture; it fills ~40–50% of the first screen): heading `How the pieces connect`, then a horizontal chain of 5 nodes joined by arrows, wrapping to a vertical column under 700px. Nodes, in order: `Fed policy rate` (DFF), `Mortgage rate` (MORTGAGE30US), `Retail sales` (RSAFS), `Unemployment` (UNRATE), `Core inflation` (PCEPILFE). Each node: name, value large (`fmt`), arrow vs 91 days earlier with text `vs 3 months ago`, and links to its topic route. Captions on the 4 arrows: `Higher policy rates push loan rates up` · `Pricier loans cool spending` · `Less spending means less hiring` · `A cooler job market eases price pressure`. Under the chain, a full-width return arrow captioned `…and the Fed watches jobs and inflation to set the next rate.`
  - Inflation route: topic title, the chart from `TOPICS` (CPIAUCSL accent line, CPILFESL s2 line, PCEPILFE s3 line, ref 2 `Fed target 2%`), the guided text, and a "Do it yourself" box listing each series: title, `id`, link `https://fred.stlouisfed.org/series/<id>` (plain `<a href>`), and its `formula`.
  - State keep: `window.claude?.hot?.snapshot(() => ({hash: location.hash}))`, boot through `window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {})`.
- Verify: `node --check econ-dashboard/site/app.js && node --check econ-dashboard/site/lessons.js` → no output.

**Step 2.6: Write and run the smoke test**
- Where: `econ-dashboard/test/smoke.cjs`
- Do: `const {chromium} = require('playwright')`. Start `python3 -m http.server 8765 --directory econ-dashboard/site` as a child process (kill it at the end). For widths 400 and 1240 (height 900, deviceScaleFactor 1): open `http://localhost:8765/#overview`, collect `console` errors and `pageerror`s, wait for `#asof` to contain `Data as of`, assert 5 `.node` elements, take a screenshot to `econ-dashboard/audits/screens/overview-<w>.png`; then go to `#inflation`, assert at least one `svg path` inside `.chart`, screenshot `inflation-<w>.png`; assert `document.documentElement.scrollWidth <= window.innerWidth`. Exit 1 on any failed assertion or any console error. Print `smoke ok` at the end. (Routes list is read from `process.argv[2]`, default `overview,inflation`, so phase 3 can pass all routes.)
- Verify: `node econ-dashboard/test/smoke.cjs` → `smoke ok`. Then open the 4 screenshots with the Read tool and confirm: chain visible with 5 values, chart drawn with three lines and grey recession bands, no text overlap at 400px.

**Step 2.7: Publish the artifact (first time)**
- Requires: 2.6
- Do: create `econ-dashboard/site/note.json` containing `null` (phase 4 writes the real one). Call `mcp__claude-artifacts__publish_files` with no slug, `title: "Economy learning dashboard"`, `icon: "chart"`, and `files` = the 8 site files, each `{as:"<name>", path:"/home/user/crazycobras.io/econ-dashboard/site/<name>"}`: index.html, style.css, charts.js, lessons.js, app.js, data.json, summary.json, note.json.
- Then write `econ-dashboard/artifact.json`: `{"slug":"<slug>","url":"<url>"}` (2-space indent).
- Verify: `mcp__claude-artifacts__list_files` with the slug lists all 8 paths.

**Step 2.8: Republish pattern (used from here on)**
- Do, whenever the plan says "republish": `mcp__claude-artifacts__get_artifact` (slug) → take `version` and `read`; `mcp__claude-artifacts__publish_files` with `slug`, `base_version: <version>`, `mode: "patch"`, the changed files only, and `shared_live: <read>` only if `read` is not `owner`. On a conflict error, get_artifact again and retry once.
- Verify: the publish result returns a `version` string different from `base_version`, and `list_files` still lists 8 paths.

**Step 2.9: Slop audit #1**
- Do: run the ai-slop-detector skill as described in PLAN.md §6 with report `audits/slop-phase2.md`; apply the fix policy; republish (2.8); run the recheck (`audits/slop-phase2-recheck.md`); re-run `node econ-dashboard/test/smoke.cjs`.
- Verify: `audits/slop-phase2-recheck.md` exists; it lists no Critical/High finding that is not in `audits/OPEN.md`; smoke prints `smoke ok`.

**Checkpoint 2:** artifact live; `git add econ-dashboard && git commit -m "econ-dashboard: walking skeleton page published as artifact"`; push.

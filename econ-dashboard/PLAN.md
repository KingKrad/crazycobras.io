# PLAN: Economy learning dashboard

**Executor:** Sonnet, in Claude Code (cloud session on repo `kingkrad/crazycobras.io`, branch `main`)
**Field:** Web app + data analysis + education content
**Size:** 5 phases, 35 steps. Phase details live in `econ-dashboard/plans/phase-N-*.md`; load only the phase you are on.

## Kickoff prompt (paste this to the executor)
> Read `econ-dashboard/PLAN.md` fully, then execute `econ-dashboard/plans/phase-1-data.md` through `phase-5-final.md` in order, one step at a time. Run every Verify check before moving on. Run the ai-slop-detector skill exactly where the plan says. If anything differs from what the plan says, or a verify check fails twice, stop and write a Stop Report (format in PLAN.md §9). Do not do anything outside this plan.

## 1. Goal and context
Build a private Claude artifact that teaches one beginner how the US economy works using live data, then gradually removes its own help, so the learner ends up doing the analysis alone. It shows current data for 7 topics (growth, jobs, inflation, the Fed and rates, recession signals, consumers and housing, markets), official forecasts (Fed projections, CBO, Atlanta Fed GDPNow, Cleveland Fed, market-implied inflation), and a scorecard of past Fed forecasts against what actually happened. Each topic has three stages the learner moves through: **Guided** (everything explained), **Hints** (answer questions first, explanation after), **Analyst** (blank checklist, learner writes their own read). A weekly scheduled Claude task refreshes the data and writes a short note whose explanations fade as the learner's stage rises. Progress and written answers are saved in the artifact's database.

The learner asked for: US economy, beginner level, official forecasts only (no user-prediction log, no home-made models such as a Taylor rule), three-stage fading, weekly refresh plus note, progress saved to their account, code kept in an `econ-dashboard/` folder in this repo. They also asked that the **ai-slop-detector skill be run throughout**: it runs at the end of phases 2, 3 and 5.

## 2. Assumptions (verified vs. assumed)
- Verified: FRED CSV downloads need no API key: `https://fred.stlouisfed.org/graph/fredgraph.csv?id=<ID>` returns `observation_date,<ID>` rows; missing values are empty cells (`1962-02-12,`). (how: curl, 2026-12-17)
- Verified: every series ID in `phase-1-data.md` returns data; latest dates at planning time: UNRATE 2026-11, CPI 2026-11, GDP 2026-Q3, GDPNOW 2026-Q4, DFF 2026-12-15.
- Verified: ALFRED returns past vintages of the Fed's projections: `https://alfred.stlouisfed.org/graph/alfredgraph.csv?id=FEDTARMD&vintage_date=2018-12-31` → header `observation_date,FEDTARMD_20181231`, row `2019-01-01,2.9`. Vintages go back to at least 2015-12-31.
- Verified: Node 22.23.5. Node's built-in `fetch` returns 503 through the proxy unless run with `NODE_USE_ENV_PROXY=1` (then 200 in ~0.5 s). Every Node command that fetches must be prefixed with `NODE_USE_ENV_PROXY=1`.
- Verified: `require('playwright')` works from a `.cjs` file anywhere (global `NODE_PATH`); ESM `import` of playwright does not use `NODE_PATH`, so the smoke test is a `.cjs` file.
- Verified: artifact pages cannot fetch other hosts (CSP). They can `fetch()` their own files by relative path. So all data is in `data.json` beside `index.html`, and refreshing means republishing that file.
- Verified: the artifact `db` capability stores data outside the page; `data/users/<id>/` paths are hidden even from the owner, so progress is stored under `progress/` and `answers/` with owner-only rules so the weekly Claude task (acting as the owner) can read it.
- Verified: reference values for tests: recessions since 2000 from USREC = `[["2001-04-01","2001-11-01"],["2008-01-01","2009-06-01"],["2020-03-01","2020-04-01"]]`; Dec-2018 Fed projections for 2019: fed funds 2.9, unemployment 3.5, PCE inflation 1.9, GDP 2.3; target range on 2019-12-31: 1.50–1.75 (midpoint 1.625).
- Verified facts used in lesson text: Sahm rule real-time reading hit 0.53–0.57 in Jul–Sep 2024 with no recession following; RECPROUSM156N above 20% has occurred only during a recession or within the year before one (1969, 1979, early 2001); T10Y3M was inverted on and off from 2022-10-18 to 2025-10-16; VIX average since 1990 is 19.4.
- Assumed: S&P 500 (S&P Dow Jones Indices), VIX (Cboe), the high-yield spread (ICE Data Indices) and consumer sentiment (University of Michigan) are copyrighted series that FRED allows for personal, non-commercial use. The artifact stays private (guardrail in §4).
- Risk accepted: `fredgraph.csv` is a website download, not the documented FRED API. If it starts failing, the fix is the FRED API with a key saved as an environment secret (`request_credential`), never scraping pages.
- Verified: some series have short FRED histories: BAMLH0A0HYM2 starts 2023-12-18, SP500 starts 2016-12-19. Charts clamp their window to the data (phase 2, step 2.4).
- Assumed: weekly refresh runs Mondays 11:23 UTC (06:23 US Eastern). Overrule by changing the cron in step 4.6.
- Assumed: artifact title "Economy learning dashboard". Overrule in step 2.7.
- Assumed: data starts 2000-01-01; daily series are thinned to one reading per week to keep `data.json` under 1.5 MB.

## 3. Decisions already made
- **Artifact:** plain multi-file artifact published with `mcp__claude-artifacts__publish_files` (not the Data/Dashboard type: we need custom lesson UI, a database for progress, and full control of charts). Files served: `index.html`, `style.css`, `charts.js`, `lessons.js`, `app.js`, `data.json`, `summary.json`, `note.json`.
- **No libraries.** Charts are hand-written SVG in `site/charts.js` (needed for recession shading, projection dots, keyboard tooltips). Font: Geist from Google Fonts. Node tools use built-ins only.
- **Folder layout (all new, all under `econ-dashboard/`):**
  ```
  econ-dashboard/
    PLAN.md, plans/, REFRESH.md, .gitignore, artifact.json (gitignored: holds the private artifact's slug)
    tools/series.mjs  tools/lib.mjs  tools/fetch.mjs  tools/changes.mjs  tools/check-note.mjs
    test/data.test.mjs  test/note.test.mjs  test/smoke.cjs
    site/index.html site/style.css site/charts.js site/lessons.js site/app.js
    site/data.json site/summary.json site/note.json
    audits/   (slop reports; audits/screens/ is gitignored)
  ```
- **Weekly refresh does not touch git.** The scheduled session fetches, writes the note, republishes 3 files to the artifact, and stops. The previous week's values come from the artifact's own `summary.json`. Code changes only happen in sessions like this one.
- **Hash routes:** `#overview` (default), `#start`, `#growth`, `#jobs`, `#inflation`, `#fed`, `#recession`, `#consumers`, `#markets`, `#scorecard`, `#notebook`.
- **Database layout** (rules: `[{path:"progress",read:"owner",write:"owner"},{path:"answers",read:"owner",write:"owner"}]`):
  - `progress/state` → `{topics:{<topicId>:{stage:1|2|3, streak:int, lastWeek:"YYYY-MM-DD"|null}}, updatedAt:ISO}`
  - `answers/w-<weekOf>` → `{kind:"weekly", topic, weekOf, prompt, text, at}`
  - `answers/a-<topicId>-<weekOf>` → `{kind:"analyst", topic, weekOf, q1..q6 (strings), at}`
  - `answers/h-<topicId>-<weekOf>` → `{kind:"hints", topic, weekOf, picks:[int], correct:[bool], at}`
- **Design tokens** ("Precision instrument" look: aluminium ground, black ink, one burnt-orange pointer accent; light `--accent` is 4.87:1 on `--bg`, so it is safe as text):

  | Token | Light | Dark |
  |---|---|---|
  | `--bg` | `#e9eaec` | `#141517` |
  | `--panel` | `#f6f6f7` | `#1d1f22` |
  | `--ink` | `#111214` | `#ecedef` |
  | `--muted` | `#565b63` | `#9aa0a8` |
  | `--line` | `#c9cbcf` | `#34373c` |
  | `--accent` | `#b83700` | `#ff6a26` |
| `--field-border` (inputs, textareas, radio rings) | `#565b63` | `#9aa0a8` |
  | `--s2` (2nd series) | `#1f5fd1` | `#6f9bff` |
  | `--s3` (3rd series) | `#6b7280` | `#a3a9b3` |
  | `--rec` (recession band) | `rgba(17,18,20,.14)` | `rgba(236,237,239,.14)` |

  Type: Geist 500 for headings (title 44px desktop / 32px under 600px, line-height 1.05), Geist 400 body 16px/1.55, labels 13px. Radius 6px on panels, 999px on segmented controls. Content max-width 1240px, gutters 16px (24px above 900px). Up/down shown with ▲ ▼ ▬ in `--ink`; `--accent` marks only the single most important number per card and the active tab. No green/red colouring for better/worse (a rising number is not always better).
- **Copy voice:** second person, plain words, short sentences, no jargon without a one-line definition, no exclamation marks, no emoji, no em dashes in any string shown to the learner, no "investment advice". At most one "not X" contrast per topic. Footer text exactly: `Data: FRED®, Federal Reserve Bank of St. Louis, and the original sources named on each chart. For learning only, not investment advice.` After it, a `<details>` with summary `Data notices` containing: `S&P 500 data © S&P Dow Jones Indices LLC. VIX data © Cboe. High-yield spread data © ICE Data Indices, LLC. Consumer sentiment © University of Michigan. These series are shown for personal, non-commercial learning only.`
- **Commits:** one per checkpoint, pushed to `main` with `git push -u origin main` (retry up to 4 times on network error, waiting 2, 4, 8, 16 s). This repo's branch rule is "develop on main", so no pull request.

## 4. Guardrails (Do not)
- Do not create, edit or delete anything outside `econ-dashboard/`. In particular do not touch `public/`, `src/`, `tools/`, `test/` (repo root), `CLAUDE.md`, `package.json`, `package-lock.json`, `wrangler*.jsonc`.
- `CLAUDE.md` describes the VROOMILLION game. None of it applies here: no changelog entry, no catalog or Wikidata tools.
- Do not add npm dependencies or a `package.json` in `econ-dashboard/`.
- Do not add a user-prediction log, Taylor rule, or any home-made forecast model. Only show published data and official forecasts.
- Do not request or store any API key. FRED CSV endpoints need none.
- Do not commit `econ-dashboard/artifact.json`. If it is missing (new session), find the slug with `mcp__claude-artifacts__list_artifacts` query `Economy learning dashboard` and recreate the file.
- Do not share or make the artifact public; it stays private (this server cannot change sharing anyway).
- Do not use `innerHTML` with any value from `data.json`, `note.json` or the database; use `textContent`. A template may use `innerHTML` only if it is a string literal with no `${...}` and no `+` concatenation; anything interpolated is built with `createElement` and `textContent`. This applies to `charts.js` too (tooltip, legend, labels, aria-label).
- Do not write starter rows into the database from the page on load.
- Do not run `npm test` (it runs the game's whole suite). Run only `node --test econ-dashboard/test/`.
- Do not fix ai-slop findings beyond the fix policy in §6.

## 5. Setup (run once)
```bash
cd /home/user/crazycobras.io && git status --short && git branch --show-current
```
Expect: branch `main`; status may list only `econ-dashboard/` files.
```bash
node -v && NODE_USE_ENV_PROXY=1 node -e 'fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=UNRATE").then(r=>console.log(r.status))'
```
Expect: `v22.x` and `200` (an `EnvHttpProxyAgent is experimental` warning is normal). If not `200`, Stop Report.
```bash
mkdir -p econ-dashboard/.cache && git rev-parse HEAD > econ-dashboard/.cache/base-commit && cat econ-dashboard/.cache/base-commit
```
Expect: a 40-character commit id (used by the scope check in step 5.2).

## 6. Phases (each in its own file)
1. `plans/phase-1-data.md` — data pipeline and tests (ends in: `site/data.json` built from live FRED, tests pass).
2. `plans/phase-2-skeleton.md` — walking-skeleton page published as an artifact (ends in: overview + inflation topic live, smoke test passes, slop audit #1 fixed).
3. `plans/phase-3-learning.md` — all topics, three stages, primer, scorecard, notebook, database (ends in: full page live with saving, slop audit #2 fixed).
4. `plans/phase-4-refresh.md` — weekly note pipeline and scheduled task (ends in: first note published, weekly task created and test-fired).
5. `plans/phase-5-final.md` — final verification and slop audit #3.

**ai-slop-detector runs (phases 2, 3, 5).** Invoke the Skill tool with skill `ai-slop-detector:ai-slop-detector` and args: `Audit the Claude Artifact with slug <slug from econ-dashboard/artifact.json>. It is multi-file: call list_files and read_file for every file. Write the report to /home/user/crazycobras.io/econ-dashboard/audits/slop-phase<N>.md.` The skill only diagnoses. Then apply this **fix policy**:
- Fix every Critical and High finding in every category.
- Fix Medium findings in "AI-Slop / Authenticity" and "Craft & Quality".
- Mark as not applicable (do not fix): findings asking for a privacy policy, cookie banner, terms of service, or analytics consent. The artifact is private to one person and collects nothing from anyone else.
- A finding that would break a guardrail or a decision in §3 is not fixed; list it.
- After fixing, republish (step pattern in phase 2) and run the skill once more with `-recheck` added to the report name. Do not run a third round. Append anything still open to `econ-dashboard/audits/OPEN.md` as `- [phase N] <severity> <title>: <why not fixed>`.

## 7. Final verification
See `plans/phase-5-final.md`; the checklist there is the final gate.

## 8. Definition of done
The artifact URL opens to the overview with live data, all 11 routes render, stages save to the database, the scorecard shows at least 9 years, the first weekly note is live, the weekly task exists and its test run republished the artifact, `node --test econ-dashboard/test/` passes, and the last slop report has no Critical or High findings that are not listed in `OPEN.md`. When all boxes in phase 5 are checked, stop. Do not polish further.

## 9. Stop Report format (use only on deviation)
```
STOP at step <id>
Expected: <what the plan said>
Actual: <what happened, with exact error/output>
Already done: <steps completed + any files changed>
Needs from planner: <the specific decision or fix>
```

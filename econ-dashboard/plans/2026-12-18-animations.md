# Dashboard animations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the owner-approved motion (page fade-up, sliding stage pill, overview reveal, chart draw-in and range stretch, tooltip glide, hint/scorecard/Saved touches) to the Economy learning dashboard and update the artifact.

**Architecture:** A new `site/motion.js` holds the only motion helpers (built on the browser's Web Animations API and `requestAnimationFrame`), exported to `window.Motion` and to Node for unit tests. `app.js` and `charts.js` call it; `style.css` holds hover/tooltip transitions and the reduce-motion rule. A new Playwright test `test/motion.cjs` checks behaviour in a real browser; the existing smoke test runs with motion off.

**Tech Stack:** Plain browser JavaScript (no libraries), CSS, Node 22 `node:test`, Playwright (pre-installed), Python `http.server` for local serving.

**Spec:** `econ-dashboard/specs/2026-12-18-animations-design.md`

## Global Constraints
- Create or edit nothing outside `econ-dashboard/`. No libraries, no `package.json`.
- Build DOM with `textContent` / `createElement`; never `innerHTML`.
- Motion levels: `'full'` normally; `'fade'` when `prefers-reduced-motion: reduce` (opacity only, ≤160 ms, no movement/drawing/growing/stretching/lifting); `'off'` when the URL has `?motion=off` (everything instant; used by tests).
- Timings: standard 320 ms `cubic-bezier(.2,.7,.2,1)`; fade-out 160 ms; rise 8px; chain stagger 120 ms; note items 90 ms; line draw 800 ms ease-in-out; bars 600 ms with total stagger ≤300 ms; range stretch 450 ms ease-in-out; tooltip fade 120 ms, position ease 90 ms; card lift 160 ms, 2px; "Saved" fade-in 200 ms, dims after 2 s. Builder may vary each by ±20%.
- Never leave an element hidden if an animation is cancelled: no inline `opacity:0`; use keyframes with `fill: 'backwards'` (delay) and no `forwards`.
- The last frame of every animation equals today's static picture.
- "Visit" = one page load; remember shown things in a module-level `Set`, never in the database or `claude.hot`.
- Test commands: `node --test econ-dashboard/test/*.test.mjs` (must stay `fail 0`), `node econ-dashboard/test/smoke.cjs overview,start,growth,jobs,inflation,fed,recession,consumers,markets,scorecard,notebook` (`smoke ok`), `node econ-dashboard/test/motion.cjs` (`motion ok`).
- Commits on branch `claude/awesome-goodall-vc3n0b`, each ending with the session's attribution lines.

## Review Focus
1. Resizing the window (phone rotation) mid line-draw or mid range-stretch: the chart must end exactly as a static draw at the new width. → Task 3 test `resize mid-stretch ends static`.
2. Pressing 2Y then 10Y within 100 ms: ends on the 10Y picture, no stuck in-between frame. → Task 3 test `double range click ends on last`.
3. Clicking a tab while the overview reveal is playing: the new page shows at once and nothing stays invisible. → Task 2 test `tab during reveal`.
4. A re-render of the same route (the database finishing loading) must not fade or replay anything. → Task 2 test `same-route render is still`.
5. "Reduce motion" on: no running animation changes anything but opacity. → Task 4 test `reduced motion is fades only` (covers all routes).

---

### Task 1: Motion helpers, reduce-motion rule, test harness

**Files:**
- Create: `econ-dashboard/site/motion.js`
- Create: `econ-dashboard/test/motion.test.mjs`
- Create: `econ-dashboard/test/motion.cjs` (browser test runner; starts with one check)
- Modify: `econ-dashboard/site/index.html` (add `<script src="motion.js"></script>` before `charts.js`)
- Modify: `econ-dashboard/site/style.css` (replace the line-123 reduce-motion rule)
- Modify: `econ-dashboard/test/smoke.cjs` (load `${base}?motion=off#${route}`)

**Interfaces:**
- Produces (`window.Motion`, also `module.exports` when `module` exists):
  - `level(): 'full' | 'fade' | 'off'` — reads `location.search` and `matchMedia('(prefers-reduced-motion: reduce)')` on each call.
  - `ease.out(t)`, `ease.inOut(t)`: number→number, 0→0, 1→1. `ease.outCss = 'cubic-bezier(.2,.7,.2,1)'`.
  - `lerp(a, b, t): number`.
  - `once(key: string): boolean` — true the first call per page load for that key.
  - `enter(el, {delay=0, rise=8, duration=320} = {}): Animation | null` — full: opacity 0→1 + translateY(rise px)→0; fade: opacity only, duration ≤160; off/no `el.animate`: null.
  - `stagger(els, {start=0, step=120, rise=8, duration=320} = {}): Animation[]` — calls `enter` with `delay = start + i*step`.
  - `tween(duration, onFrame(p: number), easing = ease.inOut): {cancel(): void, done: Promise<void>}` — calls `onFrame` with eased progress each frame and `onFrame(1)` last; at level other than `'full'`, calls `onFrame(1)` synchronously.
  - `settle(): Promise<void>` — resolves when no `document.getAnimations()` are running and no tween is active (used by tests and by charts after a stretch).

- [ ] **Step 1: Write the failing unit tests** in `test/motion.test.mjs` (load with `createRequire(import.meta.url)('../site/motion.js')`):
  - `ease ends`: `ease.out(0)===0`, `ease.out(1)===1`, `ease.inOut(0.5)` within 1e-9 of `0.5`.
  - `lerp`: `lerp(2, 10, 0.25) === 4`.
  - `once`: `once('a')===true`, `once('a')===false`, `once('b')===true`.
  - `tween off is instant`: with `globalThis.location = {search:'?motion=off'}`, `tween(450, f)` calls `f` exactly once with `1` before returning.
- [ ] **Step 2: Run** `node --test econ-dashboard/test/motion.test.mjs` → Expected: FAIL (`Cannot find module`).
- [ ] **Step 3: Implement `site/motion.js`** as an IIFE guarded for Node (no `window`/`matchMedia` → `level()` returns `'off'` unless `location.search` says otherwise). `tween` uses `requestAnimationFrame` and `performance.now()`.
- [ ] **Step 4: Run** the unit tests → Expected: PASS 4/4; then `node --test econ-dashboard/test/*.test.mjs` → `fail 0`.
- [ ] **Step 5: Replace the reduce-motion CSS** with: under `@media (prefers-reduced-motion: reduce)`, `scroll-behavior: auto`, and `transform: none !important; transition-property: opacity !important; transition-duration: 160ms !important` for `*`.
- [ ] **Step 6: Create `test/motion.cjs`** on the smoke test's pattern (own port 8766, `chromium`, viewport 1240×900, `deviceScaleFactor: 1`, prints `motion ok` or `FAIL:` lines and exits 1). First check `motion.js loaded`: `await page.evaluate(() => typeof window.Motion.level)` equals `'function'` and `Motion.level()` is `'full'`; with `?motion=off` it is `'off'`; in a context made with `reducedMotion: 'reduce'` it is `'fade'`. Wrap later checks as named async functions so a run prints which failed.
- [ ] **Step 7: Add the script tag** in `index.html`, run `node econ-dashboard/test/motion.cjs` → `motion ok`.
- [ ] **Step 8: Switch smoke.cjs to `?motion=off`**, run the full smoke command → `smoke ok`.
- [ ] **Step 9: Commit** `econ-dashboard: motion helpers and test harness`.

### Task 2: Page fade-up, sliding stage pill, overview reveal, card lift

**Files:**
- Modify: `econ-dashboard/site/app.js` (`render`, `setStage`, `renderTopic`, `renderOverview`, `renderNote`, notebook stage rows)
- Modify: `econ-dashboard/site/style.css` (`.seg` pill, `.card` hover/focus)
- Test: `econ-dashboard/test/motion.cjs`

**Interfaces:**
- Consumes: `Motion.enter`, `Motion.stagger`, `Motion.once`, `Motion.level`.
- Produces: `.seg` contains `<span class="pill" aria-hidden="true">` positioned under the pressed button; `#view` children after the stage switch are wrapped in `<div class="stage-body">` in `renderTopic`.

- [ ] **Step 1: Write failing checks in motion.cjs:**
  - `tab fades up`: from `#overview` (after it settles), click the Jobs tab; within 50 ms `document.getAnimations()` includes one whose target is inside `#view` with a `transform` keyframe.
  - `same-route render is still`: on `#jobs` after `Motion.settle()`, `window.dispatchEvent(new HashChangeEvent('hashchange'))`; then `document.getAnimations().length === 0`.
  - `stage switch moves the pill only`: on `#inflation` settled, click the `Hints` button; an animation targets `.seg .pill`; no running animation targets anything inside `.chart`; `document.activeElement.textContent === 'Hints'`.
  - `overview reveal once`: fresh load of `#overview`: within 50 ms ≥ 9 animations target `.chain` children, with delays increasing by ~120 ms; go to `#jobs` and back to `#overview`: no animation targets `.chain` children.
  - `tab during reveal`: fresh load of `#overview`, after 100 ms click the Jobs tab; within 100 ms `#view h2` text is `Jobs`; after `Motion.settle()` every element under `#view` has computed `opacity === '1'`.
  - `cards lift`: hover `.card-jobs`; after 250 ms its computed `transform` is not `none`.
- [ ] **Step 2: Run** `node econ-dashboard/test/motion.cjs` → Expected: the six new checks FAIL.
- [ ] **Step 3: Implement in app.js:** keep `lastRoute`; in `render()` call `Motion.enter(view)` only when the route differs from `lastRoute` (first render counts as different); on `#overview` with `Motion.once('overview')` use `Motion.stagger` over chain children (step 120) then note items + the question block (`start` after the chain, step 90) instead of the view fade. `renderTopic` puts everything after the charts' forecasts into `.stage-body`; `setStage` records the old pill's `offsetLeft`/`offsetWidth`, re-renders without the view fade, calls `Motion.enter(stageBody)`, and animates the new `.pill` from the old left/width with the standard timing (full level only). Same pill on the notebook's seven `.seg` rows.
- [ ] **Step 4: Implement in style.css:** `.seg { position: relative }`, `.pill` absolute, `background: var(--ink)`, radius 999px, behind the buttons (`z-index: 0`, buttons `position: relative; z-index: 1`); pressed button keeps `color: var(--bg)` and gets `background: transparent` when a pill exists. `.card { transition: transform 160ms, border-color 160ms }`, `.card:hover, .card:focus-visible { transform: translateY(-2px); border-color: var(--muted) }`.
- [ ] **Step 5: Run** motion.cjs → `motion ok`; full smoke → `smoke ok`; unit tests → `fail 0`.
- [ ] **Step 6: Commit** `econ-dashboard: page and stage transitions, overview reveal`.

### Task 3: Chart draw-in, range stretch, tooltip glide

**Files:**
- Modify: `econ-dashboard/site/charts.js` (`drawChart`, `draw`, `showTip`, `hideTip`)
- Modify: `econ-dashboard/site/app.js` (`topicCharts` passes `enter`)
- Modify: `econ-dashboard/site/style.css` (`.tip`)
- Test: `econ-dashboard/test/motion.cjs`

**Interfaces:**
- Consumes: `Motion.once`, `Motion.tween`, `Motion.lerp`, `Motion.level`.
- Produces: `drawChart(el, spec)` reads optional `spec.enter: boolean`; `topicCharts` sets it to `Motion.once('chart:' + c.id)`. `draw(dom?)` takes optional `{xmin, xmax, lo, hi}`; without it computes today's domain. The plot is clipped by a `<clipPath>` rect sized to the plot area; the clip id is unique per chart.

- [ ] **Step 1: Write failing checks in motion.cjs:**
  - `lines draw in once`: fresh `#inflation`: within 50 ms an animation targets the chart's clip rect (width 0 → plot width) or each line path, duration 800±160; go to `#jobs` and back: no animation targets anything in `.chart`.
  - `waits until on screen`: at 400×900 on `#jobs`, the second chart's draw-in has not started (its clip rect width is `0`) until it is scrolled into view; after `scrollIntoView` and `Motion.settle()` its width equals the plot width.
  - `range stretch ends static`: on `#inflation` settled, click `2Y`, `await Motion.settle()`, read every `.chart svg path` `d`; open `?motion=off#inflation`, click `2Y`, read the same — arrays equal. Repeat for `Since 2000`/`All data`.
  - `double range click ends on last`: click `2Y` then `10Y` 50 ms apart; after settle, paths equal the motion-off `10Y` paths and `aria-pressed` is true only on `10Y`.
  - `resize mid-stretch ends static`: click `2Y`, after 150 ms set viewport to 400 wide; after settle, paths equal motion-off `2Y` at 400 wide.
  - `tooltip fades`: hover the plot; `.tip` computed `transition` includes `opacity`, and its opacity reaches `1`; leaving drops it to `0`.
- [ ] **Step 2: Run** motion.cjs → Expected: the six new checks FAIL.
- [ ] **Step 3: Implement the clip and `draw(dom?)`:** all marks inside a `<g clip-path>`; with `dom` given use it (points filtered to the union of old and new windows), otherwise today's computation. The ResizeObserver redraw cancels any running tween and draws the static picture.
- [ ] **Step 4: Implement draw-in:** when `spec.enter` and level `'full'`, start hidden (clip rect width 0, bars `transform: scaleY(0)` from the zero line) and run on first intersection (`IntersectionObserver`, threshold 0.3): clip width 0→plot width over 800 ms ease-in-out; bars scaleY 0→1 over 600 ms, delay `i/n*300`; dots and the reference line fade in (`Motion.enter` with `rise: 0`). At `'fade'`, the whole svg fades in; at `'off'`, nothing.
- [ ] **Step 5: Implement range stretch:** on a range click, cancel any running tween, take the current domain (from the last frame drawn) and the target domain, `Motion.tween(450, p => draw(lerped dom))`, then `draw()` with no argument. Hide the tooltip at start.
- [ ] **Step 6: Implement tooltip glide in style.css:** `.tip` always `display: block`, `opacity: 0; visibility: hidden; transition: opacity 120ms, visibility 120ms, left 90ms ease-out, top 90ms ease-out`; `.tip.on { opacity: 1; visibility: visible }`. On first show after hidden, set position with the transition suppressed so it doesn't glide in from the corner.
- [ ] **Step 7: Run** motion.cjs → `motion ok`; smoke → `smoke ok`; unit tests → `fail 0`.
- [ ] **Step 8: Commit** `econ-dashboard: chart draw-in, range stretch, tooltip glide`.

### Task 4: Hints, explanation, scorecard, Saved, Start here; reduced-motion sweep

**Files:**
- Modify: `econ-dashboard/site/app.js` (`renderHints` `answer`/`finish`/`reveal`, `renderScorecard` `bar`, Analyst and weekly status, `renderStart` `go`)
- Modify: `econ-dashboard/site/style.css` (`.status`, hint tint)
- Test: `econ-dashboard/test/motion.cjs`

**Interfaces:**
- Consumes: `Motion.enter`, `Motion.level`, `Motion.settle`.
- Produces: `.status.dim` class (muted colour, `transition: color 400ms`).

- [ ] **Step 1: Write failing checks in motion.cjs:**
  - `hint feedback`: on `#inflation` Hints (fresh context), pick an option: an animation targets the fieldset's `[role=status]`, and one targets the picked `label` (background keyframes); restoring answers on reload starts no animation.
  - `explanation unfolds`: answer all three; an animation targets `.guided-after` with `height` or `clip-path` keyframes, ending at its natural height.
  - `scorecard bars grow`: fresh `#scorecard`: animations target `.track .bar` with `transform` keyframes from `scaleX(0)`; after settle each bar's computed `transform` is `none`.
  - `saved dims`: on `#jobs` Analyst, type into `#an-jobs-q1`; when the status text is `Saved` (local fallback text `Kept until you close the page.` also counts), within 2.5 s it gains class `dim`.
  - `reduced motion is fades only`: in a `reducedMotion: 'reduce'` context, visit every route and do one tab switch, stage switch, range click and hint answer; every animation seen via `document.getAnimations()` has keyframes whose only properties are `opacity` (plus `offset`, `easing`, `composite`), duration ≤ 160.
- [ ] **Step 2: Run** motion.cjs → Expected: the five new checks FAIL.
- [ ] **Step 3: Implement hints:** in `answer` with `fresh`, `Motion.enter(fb)` and animate the picked label's background from a tint (`color-mix(in srgb, var(--ok) 25%, transparent)` or `--bad`) to transparent over 1000 ms; add `--ok: light-dark(#1d7a3a, #5fd07f)` and `--bad: light-dark(#b3261e, #ff8a80)` tokens. `finish` (fresh) unfolds `.guided-after` from height 0 to its measured height over 320 ms, then clears the inline height; `reveal` on restore does not animate.
- [ ] **Step 4: Implement scorecard bars:** each bar grows outward from the zero line (the spec's "from the left" for positive values; negative bars grow leftward from zero): `transform-origin` at the zero line side; `scaleX(0)→scaleX(1)` 600 ms, delay by row index × 30 ms capped at 300.
- [ ] **Step 5: Implement Saved:** when status becomes `Saved` or `Kept until you close the page.`, `Motion.enter(statusEl, {rise: 0, duration: 200})`, remove `dim`, set a 2 s timer to add `dim` (clear the timer on the next status change).
- [ ] **Step 6: Start here:** keep `scrollBy({behavior: 'smooth'})` (browser-controlled speed is the closest match; noted in spec as allowed); at level `'off'` use `behavior: 'auto'`.
- [ ] **Step 7: Run** motion.cjs → `motion ok`; smoke → `smoke ok`; unit tests → `fail 0`.
- [ ] **Step 8: Commit** `econ-dashboard: hint, scorecard and saved touches`.

### Task 5: Update the artifact and check it

**Files:**
- None new. Publishes `site/index.html`, `site/motion.js`, `site/app.js`, `site/charts.js`, `site/style.css`.

- [ ] **Step 1:** `get_artifact` slug `594a9ff3-1a6a-4d59-b9a9-afb36857df22` for the live version; `list_files` and confirm served `app.js`/`charts.js`/`style.css`/`index.html` sha256 match those files at the commit before Task 1 (record it as BASE with `git rev-parse HEAD` when Task 1 starts) (nobody else changed them; if the weekly refresh changed data files, leave those alone).
- [ ] **Step 2:** `publish_files` (patch mode, `base_version` = live) with the five files. Expected: new version; `list_files` shows 9 files including `motion.js`; served sha256 equal local.
- [ ] **Step 3:** screenshots at 400 and 1240 (`motion.cjs` writes `audits/screens/motion-*.png` mid-reveal and settled); read them: settled shots match the pre-change smoke screenshots' layout.
- [ ] **Step 4:** run all three test commands → `fail 0`, `smoke ok`, `motion ok`.
- [ ] **Step 5:** Commit (if screenshots or notes changed tracked files) and push the branch; PR #8 picks it up.

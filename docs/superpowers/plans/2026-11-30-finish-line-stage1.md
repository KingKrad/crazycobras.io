# Race to the Finish Line, Stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every VROOMILLION race becomes a race to a finish line (prompts needed, a 3:00 race clock, SKIP,
up to 12 prompts, DNF), with 12 class tracks, power caps, a track passport with medals, and no nitro.

**Architecture:** The rules are pure functions in `logic.js` (tracks, lengths, caps, results, medals,
ranking), tested with `node --test`. `main.js` drives the race loop with them; `racepick.js` supplies up to
12 prompts (daily: the fixed 7 + 5 extras). The worker (`src/daily.js`, `src/admin.js`) stores the new
daily result and a per-player uncapped flag.

**Tech Stack:** Plain ES modules in the browser, Cloudflare Worker + D1 on the server, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-30-finish-line-design.md` (stage 1 of its "Release stages").

## Global Constraints

- Answer distances unchanged: `TIERS[].metres` 0/120/280/480/720/1000; `CRAZY_METRES` unchanged.
- `TRACK_PROMPTS = 6`, `AVG_ANSWER_M = 400`, `RACE_SECONDS = 180`, `MAX_PROMPTS = 12`, `DAILY_SAVED = 7`.
- Track lengths (m): D 2800, C 4100, B 5800, A 7700, S 9700, X 12100; daily and EQUAL CARS 2400 at ×1.
- Medals by prompts needed: GOLD ≤ 4, SILVER ≤ 5, BRONZE ≤ 6.
- Power cap on a track = its class's top `POWER_RANGE` × 1.225; class X cap = 6.0 × 1.225 (THE
  VROOMILLIONAIRE at level 10). Gift cars are capped on tracks unless the player is admin-marked uncapped.
- A skip counts as a prompt used. The race clock runs only while a prompt is open for answering.
- `catalog/daily-order.js` lines never change; extras go in a new append-only `catalog/daily-extra.js`.
- Player-facing copy is UPPER CASE in the game's voice; no developer wording on screen.
- One changelog entry at the top of `js/changelog.js` (id `2026-11-30a`).

## Review Focus

- The last prompt (12th) answered past the line → FINISHED IN 12, not DNF.
- Clock hits 0:00 while the online answer check is running → the check's wait doesn't count (as today), and
  a verdict arriving after 0:00 is ignored; the race ends DNF.
- Reloading mid daily race → resumes as today (daily counts as played), no double score.
- Old saves with `nitro` fields, `passport` stamps and old daily `done` metres → load without errors; old
  stamps appear on CLASSIC PASSPORT.
- An uncapped gift car (TESSY ×1000) finishes on the first right answer → FINISHED IN 1, medal GOLD.

---

### Task 1: Race rules in logic.js

**Files:**
- Modify: `public/vroomillion/js/logic.js` (destinations block, car levels, `NITRO_BOOST`, `metresFor`,
  `EQUAL_CAR`, `roundMetres`, `soloPayout`)
- Test: `test/vroomillion.test.js`

**Interfaces:**
- Produces:
  - `TRACKS: {id, name, cls, zone, exclusive?, blurb}[]` (12, two per class, order D→X as in the spec)
  - `TRACK_LENGTH: {D:2800, C:4100, B:5800, A:7700, S:9700, X:12100}`, `DAILY_LENGTH = 2400`
  - `trackById(id) -> track|null`, `tracksFor(car) -> track[]` (class ≤ car's)
  - `powerCap(cls) -> number`, `racePower(car, track, {uncapped=false}) -> number`
    (min(car.power, cap) unless uncapped and the car is gift-only; a car of the track's own class keeps
    its power)
  - `RACE_SECONDS`, `MAX_PROMPTS`, `TRACK_PROMPTS`
  - `raceResult({dist, length, prompts, ms}) -> {finished, prompts, ms, dist, length}`
  - `compareResults(a, b) -> number` (finishers first by prompts then ms; DNFs after by dist desc)
  - `medalFor(result) -> "gold"|"silver"|"bronze"|null`
  - `resultText(result) -> "FINISHED IN 6 · 1:42" | "DNF · 1.9 OF 2.4 KM"`
  - `metresFor(tier, power, crazy=false, top=false)` and `roundMetres(res, power, crazy=false)` (no nitro
    argument)
  - `EQUAL_CAR = {power: 1}`; `tunedCar` returns no `nitro`
- `DESTINATIONS`, `destinationFor`, `blockedBy`, `carReach` stay exported for the CLASSIC PASSPORT page.

- [ ] **Step 1: Write failing tests**

```js
test("tracks: two per class, lengths sized for about six prompts", () => {
  assert.equal(TRACKS.length, 12);
  for (const c of ["D", "C", "B", "A", "S", "X"]) assert.equal(TRACKS.filter((t) => t.cls === c).length, 2);
  assert.deepEqual(TRACK_LENGTH, { D: 2800, C: 4100, B: 5800, A: 7700, S: 9700, X: 12100 });
  assert.equal(DAILY_LENGTH, 2400);
  assert.ok(TRACKS.find((t) => t.id === "vroomcity").exclusive);
});
test("power is capped on lower tracks and for gift cars unless uncapped", () => {
  const d = TRACKS.find((t) => t.cls === "D"), x = TRACKS.find((t) => t.cls === "X" && !t.exclusive);
  assert.equal(racePower({ power: 4.0, cls: "S" }, d), 1.3 * 1.225);
  assert.equal(racePower({ power: 1.2, cls: "D" }, d), 1.2);
  assert.equal(racePower({ power: 1000, cls: "X", giftOnly: true }, x), 6.0 * 1.225);
  assert.equal(racePower({ power: 1000, cls: "X", giftOnly: true }, x, { uncapped: true }), 1000);
  assert.deepEqual(tracksFor({ cls: "C" }).map((t) => t.cls), ["D", "D", "C", "C"]);
});
test("results: prompts first, clock breaks ties, DNFs last by distance", () => {
  const a = raceResult({ dist: 2500, length: 2400, prompts: 6, ms: 102000 });
  const b = raceResult({ dist: 2900, length: 2400, prompts: 6, ms: 130000 });
  const c = raceResult({ dist: 2000, length: 2400, prompts: 12, ms: 150000 });
  const d = raceResult({ dist: 2300, length: 2400, prompts: 9, ms: 180000 });
  assert.equal(a.finished, true); assert.equal(c.finished, false);
  assert.deepEqual([c, b, d, a].sort(compareResults), [a, b, d, c]);
  assert.equal(resultText(a), "FINISHED IN 6 · 1:42");
  assert.equal(resultText(c), "DNF · 2.0 OF 2.4 KM");
});
test("medals: gold in 4 or fewer, silver 5, bronze 6, none after that or for a DNF", () => {
  const r = (p, fin = true) => raceResult({ dist: fin ? 3000 : 100, length: 2800, prompts: p, ms: 60000 });
  assert.deepEqual([1, 4, 5, 6, 7].map((p) => medalFor(r(p))), ["gold", "gold", "silver", "bronze", null]);
  assert.equal(medalFor(r(3, false)), null);
});
```

Replace the old "distance scales with tier, car power and nitro" test with one asserting
`metresFor(3, 2) === 960` and `metresFor(5, 1) === 1000`, and update the car-levels test so levels add
power only (no `nitro` on `tunedCar`'s result).

- [ ] **Step 2: Run them and see them fail** — `npm test` → the new tests FAIL (TRACKS not exported).
- [ ] **Step 3: Implement the interfaces above in `logic.js`**; delete `NITRO_BOOST`; `soloPayout` keeps
  its signature (distance includes the last answer's overshoot past the line).
- [ ] **Step 4: Run** `npm test` → all PASS (fix call sites in other tests that passed a nitro argument).
- [ ] **Step 5: Commit** — `git commit -m "VROOMILLION: finish-line race rules, tracks, power caps, medals"`

### Task 2: Nitro removed everywhere; level 5 and 10 looks

**Files:**
- Modify: `public/vroomillion/js/cars.js` (the `nitro` column and comments), `main.js` (button, HUD, garage
  card, online payloads, EQUAL CARS text, How to Play copy via `index.html`), `chase.js`, `scene.js`,
  `sidescroll.js`, `stadium.js`, `drivein.js`, `world.js`, `audio.js` (nitro sounds), `index.html`
  (`#btn-nitro`), `style.css` (`.n2o`, `.armed`), `src/online.js` (drop `nitro` from payloads)
- Test: `test/vroomillion.test.js`, `test/vroomillion-api.test.js`

**Interfaces:**
- Consumes: Task 1's `metresFor`/`roundMetres` without nitro.
- Produces: `levelLooks(level) -> {trail: boolean, gold: boolean}` in `logic.js` (trail ≥ 5, gold = 10);
  `scene.setRacers` entries accept `trail` and `gold`.

- [ ] **Step 1: Write failing test** — `levelLooks(4)` → `{trail:false, gold:false}`, `levelLooks(5)` →
  `{trail:true, gold:false}`, `levelLooks(10)` → `{trail:true, gold:true}`; and a source check that no file
  under `public/vroomillion/js` or `index.html` contains `/nitro|N2O/i` except migration code in `logic.js`
  (`migrateUpgrades`) and `main.js`'s save loader.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Remove nitro; add `levelLooks`**; the garage card shows `TRAIL` at level 5 and a `MAXED`
  badge at level 10; `chase.js` draws a short coloured exhaust trail behind a `trail` car and gold trim on
  a `gold` car. Old saves: drop `nitro`-related fields on load.
- [ ] **Step 4: Run** `npm test` → PASS; open the game (Task 7's check) once to see the garage.
- [ ] **Step 5: Commit** — `"VROOMILLION: nitro removed; level 5 exhaust trail, level 10 gold trim"`

### Task 3: Up to 12 prompts a race; daily extras

**Files:**
- Modify: `public/vroomillion/js/racepick.js` (`dailyRace`), `tools/daily-order.mjs`, `main.js:1913-1921`
- Create: `public/vroomillion/js/catalog/daily-extra.js`
- Test: `test/vroomillion.test.js`

**Interfaces:**
- Produces: `dailyRace(day) -> {family, prompt}[]` of length `MAX_PROMPTS`: the 7 saved prompts first,
  then 5 from `DAILY_EXTRA[idx]` (filled deterministically with `seeded("vroomillion-daily-extra-" + idx)`
  when missing or short), none repeating the day's families, groups or twins. Non-daily races call
  `pickRace(deck, seen, MAX_PROMPTS, ...)`.
- `daily-extra.js`: `export const DAILY_EXTRA = ["fam,fam,fam,fam,fam", ...]`, one line per
  `DAILY_ORDER` line, written by `node tools/daily-order.mjs` (append-only, like the order).

- [ ] **Step 1: Failing tests** — "daily race: the saved seven first, then five extras, twelve in all,
  the same for everyone"; assert first 7 families equal `DAILY_ORDER[idx]`, length 12, no family twice,
  same result on two calls. Update "daily race: the same seven..." test to check the first seven.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**; run `node tools/daily-order.mjs` to write `daily-extra.js`; confirm
  `git diff public/vroomillion/js/catalog/daily-order.js` is empty.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** — `"VROOMILLION: twelve prompts a race; five extra prompts for each daily"`

### Task 4: The race loop: finish line, race clock, SKIP, DNF

**Files:**
- Modify: `public/vroomillion/js/main.js` (`startRace` ~2690-2750, `runRace` ~2757-3000, `askAnswer`
  ~3261-3500, `arrive`/`finish`/results ~3060-3200, HUD `hudCard`), `index.html` (race screen: SKIP
  button where `#btn-nitro` was; clock in place of the ring), `style.css`, `chase.js` (`arrive` draws the
  finish gantry at the track's length)

**Interfaces:**
- Consumes: Task 1 (`racePower`, `trackById`, `TRACK_LENGTH`, `DAILY_LENGTH`, `raceResult`,
  `resultText`, `RACE_SECONDS`, `MAX_PROMPTS`), Task 3 (12 prompts).
- Produces: `race.track` (`{id, length}`), each racer `{power, dist, prompts, ms, result}`;
  `askAnswer` resolves `{tier:0, display:"SKIPPED", key:"", skip:true}` on SKIP and
  `{tier:0, display:"OUT OF TIME", key:"", timeout:true}` when the race clock runs out.

Behaviour (spec "The race"): the clock counts down from 3:00 per racer and runs only inside `askAnswer`
(paused during the online check exactly as the ring is today); the loop ends a racer's race when
`dist >= length` (finished) or the clock or 12 prompts run out (DNF). Solo ends at once; 2P/online
continue round by round until both racers are done (a finished racer's turn is skipped); the coin-toss
FENDER BENDER stays. The HUD shows a progress bar to the line and `M LEFT`. Results show `resultText` per
racer; 2P/online winner by `compareResults`. Cash: `soloPayout(dist, car, tiers)`. Themed modes use
`TRACK_LENGTH[car.cls]` and the car's own power, daily `DAILY_LENGTH` at power 1, EQUAL CARS 2400 at 1.

- [ ] **Step 1: Implement the loop and askAnswer changes** (no unit test: this is DOM code; the rules it
  uses are tested in Task 1).
- [ ] **Step 2: Drive it in the browser** with Playwright (`npm`-free: a small script in the scratchpad
  serving `public/` and playing a solo race by typing answers from the prompt's answer list): check a
  solo race finishes with `FINISHED IN n · m:ss`, SKIP moves to the next prompt and counts, letting the
  clock run out shows `DNF · x OF y KM`, and a 2P race shows both results.
- [ ] **Step 3: Run** `npm test` → PASS.
- [ ] **Step 4: Commit** — `"VROOMILLION: races go to a finish line, with a race clock, SKIP and DNF"`

### Task 5: Daily leaderboard on the new result

**Files:**
- Modify: `src/daily.js`, `src/admin.js` (daily view), `main.js` (sending and showing the board)
- Test: `test/vroomillion-api.test.js`

**Interfaces:**
- `POST /api/vroomillion/daily { race: 1, prompts, ms, finished, metres, tiers: [1..12 tiers] }`;
  table `daily_scores` gets `prompts INTEGER, ms INTEGER, finished INTEGER` (added with `ALTER TABLE`, as
  the file does for `users`). Valid: `tiers.length === prompts`, `1 ≤ prompts ≤ 12`, `0 ≤ ms ≤ 180000`,
  `metres ≤ Σ tier metres` (×1 power, daily), `finished === (metres >= 2400)`. Old-style bodies (no
  `prompts`) → 400.
- Board order: `finished DESC, prompts ASC, ms ASC, metres DESC`; `top: [{name, prompts, ms, finished,
  metres}]`, `me` the same plus `rank`.

- [ ] **Step 1: Failing tests** — update "daily scores make a leaderboard..." to post new bodies and assert
  order (a 5-prompt finisher above a 6-prompt one, a faster 6 above a slower 6, a DNF last); update
  "daily scores refuse impossible..." (12+ tiers, ms > 180000, metres beyond tiers, finished flag wrong,
  old body) → 400; update the admin test's score post.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** server and client (board rows show `resultText`).
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** — `"VROOMILLION: the daily leaderboard ranks prompts needed, then the clock"`

### Task 6: Track choice, power caps and the admin uncapped toggle

**Files:**
- Modify: `src/accounts.js` (column `uncapped INTEGER`, returned on the account as `uncapped`),
  `src/admin.js` (`set-uncapped { email, uncapped }`, shown in `playerView`), `main.js` (admin PLAYERS
  toggle next to gift cars; solo RACE SETTINGS track picker; `save.track`), `index.html`
- Test: `test/vroomillion-api.test.js`

**Interfaces:**
- Consumes: Task 1 `tracksFor`, `racePower(car, track, {uncapped: account?.uncapped})`.
- Produces: `save.track` (a track id; default the car's own class's first track); solo races set
  `race.track = trackById(save.track)` if `tracksFor(car)` includes it, else the car's class's first.
  VROOMILLION CITY shows locked until both class S tracks have GOLD (Task 7's `save.tracks`).

- [ ] **Step 1: Failing test** — admin `set-uncapped` sets the flag, `lookup` shows `uncapped: true`, the
  player's account call returns `uncapped: true`; a non-admin gets 403.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** — `"VROOMILLION: pick a track; power capped on lower tracks; admin can uncap a player"`

### Task 7: Track passport, medals, CLASSIC PASSPORT, gold car, quests, copy, changelog

**Files:**
- Modify: `main.js` (`renderPassport` ~3589-3760, `destResult` ~3551, the arrive/stamp code ~3083-3110,
  `shareButtons`), `share.js` (card shows track, medal, result), `quests.js`, `logic.js`
  (`mergeProgress`, `isFreshSave`), `index.html` (How to Play, passport note, `daily-status` copy),
  `changelog.js`
- Test: `test/vroomillion.test.js`

**Interfaces:**
- Produces: `save.tracks: {[trackId]: {prompts, ms, medal}}` (best by `compareResults`); `save.passport`
  keeps the old stamps and is shown read-only as CLASSIC PASSPORT. `recordTrack(tracks, id, result) ->
  tracks` in `logic.js` (keeps the better result; medal from `medalFor`). Only solo, non-CRAZY,
  non-themed track races record. GOLD on both class S tracks unlocks VROOMILLION CITY; finishing it awards
  `EXCLUSIVE_CAR` if not owned. `mergeProgress` merges `tracks` keeping the better result per track.
- Quests: `d-far` → "Finish a race in 6 prompts or fewer" (`ev: "six"`); `d-clean` needs no stalls and
  no skips; `m-stamps` → "Stamp 10 track pages" (`stat: (s) => Object.keys(s.tracks || {}).length`).

- [ ] **Step 1: Failing tests** — `recordTrack` keeps the better result and its medal; `mergeProgress`
  merges `tracks` both ways; `m-stamps` counts `tracks`; How to Play has no "7 prompts" and mentions the
  finish line (read `index.html` as text).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (passport book: a page per track with stamp, medal,
  best result, locked pages for classes above your best car; a CLASSIC PASSPORT page at the back).
  Changelog at the top: id `2026-11-30a`, date `Nov 30, 2026`, title `RACE TO THE FINISH`, items: a
  finish line on every race (fewest prompts wins, the clock breaks ties); 3:00 race clock and SKIP; 12
  tracks with medals in a new passport; nitro is gone, car levels 5 and 10 add looks.
- [ ] **Step 4: Run** `npm test` → PASS; browser check: passport shows pages and CLASSIC PASSPORT, a
  finished solo race stamps the track and shows its medal.
- [ ] **Step 5: Commit** — `"VROOMILLION: race to the finish (track passport, medals, quests, how to play)"`

# Phase 5: Final verification (ends in: every box below checked, final slop audit done)

Requires Phase 4. Steps 5.1–5.2 make no changes (the test-fired weekly run may be publishing meanwhile).

**Step 5.1: Tests**
- Do: `node --test econ-dashboard/test/` and `node econ-dashboard/test/smoke.cjs overview,start,growth,jobs,inflation,fed,recession,consumers,markets,scorecard,notebook`
- Verify: `fail 0` and `smoke ok`.

**Step 5.2: Scope check**
- Do: `git status --short && git diff --stat $(cat econ-dashboard/.cache/base-commit) HEAD -- . ':!econ-dashboard'`
- Verify: no changes outside `econ-dashboard/` in any of this plan's commits (second command prints nothing).

**Step 5.3: Check the test-fired weekly run**
- Requires: 4.7
- Do: `get_artifact` (slug). If the version still equals V0, check the fired session with `mcp__claude-code-remote__list_sessions` (`mine: true`) and `list_events` (`kinds: ["result"]`, limit 100) on the newest session titled from the trigger.
- Verify: version ≠ V0 and `read_file` `summary.json` shows a `fetchedAt` later than the one from step 4.4. If the run failed, copy its last result message into a Stop Report (most likely cause: the scheduled session lacks the claude-artifacts tools); do not delete the scheduled task.

**Step 5.4: Final slop audit #3**
- Do: run the skill per PLAN.md §6, report `audits/slop-phase5.md`; fix per policy; republish (step 2.8); recheck to `audits/slop-phase5-recheck.md`; rerun 5.1.
- Verify: recheck has no Critical/High finding missing from `OPEN.md`; `fail 0`, `smoke ok`.

**Step 5.5: Save check in the real artifact (needs the user)**
- Do: this session cannot sign in to claude.ai, so ask the user, in one message, to: open the artifact URL from `artifact.json`; on Inflation switch to Hints and answer all questions; on Jobs switch to Analyst and type one sentence in the first box; reload the page; and click one FRED link in a "Do it yourself" box. Wait for their reply. Then `db_get` `progress/state` and `answers/a-jobs-<weekOf>` and `answers/h-inflation-<weekOf>`.
- Verify: the user reports both entries survived the reload and the link opened; the three `db_get` calls return those documents. If anything failed, write a Stop Report with what the user saw.

**Step 5.6: Final commit and hand-over**
- Do: `git add econ-dashboard && git commit -m "econ-dashboard: final audit fixes"` (skip if nothing changed); push. Then reply to the user in 3–5 sentences: the artifact URL from `artifact.json`; that data refreshes every Monday 11:23 UTC with a new note and a push notification; how to start (open `Start here`, then any topic at Guided, move to Hints when the charts make sense, Analyst once the page suggests it); and the contents of `audits/OPEN.md` if it is not empty.
- Verify: `git status --short` prints nothing and `git log origin/main --oneline -1` equals `git log --oneline -1`.

## Final verification checklist
- [ ] `node --test econ-dashboard/test/` → `fail 0`
- [ ] Smoke test over all 11 routes → `smoke ok`, at 400px and 1240px, no horizontal overflow, no console errors
- [ ] Artifact `list_files` shows the 8 site files; `read_declaration` shows the db rules for `progress` and `answers`
- [ ] `note.json` in the artifact passes `check-note.mjs`
- [ ] Scorecard shows ≥ 9 years for each of the 4 Fed variables and 12 GDPNow quarters
- [ ] Step 5.5 passed: a stage, a hints attempt and an Analyst answer saved from the real page and survived a reload
- [ ] Weekly task exists (`trig_` id in `artifact.json`) and its test run republished the artifact (5.3)
- [ ] `audits/slop-phase5-recheck.md` exists with no Critical/High finding absent from `OPEN.md`
- [ ] No file outside `econ-dashboard/` changed

## Definition of done
All boxes above are checked and the hand-over message is sent. Stop there; do not polish further.

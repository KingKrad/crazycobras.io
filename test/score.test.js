import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SCORE_MAX, raceScore, scoreOfResult, fieldCounts, standing, curveShape, FIELD_MIN,
} from "../public/vroomillion/js/score.js";
import { compareResults, MAX_PROMPTS, RACE_SECONDS, DAILY_LENGTH } from "../public/vroomillion/js/logic.js";

const L = 2400;
const fin = (prompts, ms, dist = L) => ({ finished: true, prompts, ms, dist, length: L });
const dnf = (dist, prompts = 12, ms = 170000) => ({ finished: false, prompts, ms, dist, length: L });

// ---------- the score ----------
test("score: the worked example from the code comment (6 prompts in 1:42, a DNF at 1.9 of 2.4 km)", () => {
  assert.equal(raceScore(fin(6, 102000)), 861); // 500 + 200 + 25*6 + 25*(1 - 102/180) = 860.8
  assert.equal(raceScore(dnf(1900)), 396); // 500 * 1900/2400 = 395.8
});

test("score: a fixed 0-1000 scale, whatever the track or car", () => {
  assert.equal(SCORE_MAX, 1000);
  assert.equal(raceScore(dnf(0)), 0);
  assert.equal(raceScore({ finished: true, prompts: 1, ms: 0, dist: 5000, length: 2400 }), 1000, "the best race there is");
  assert.equal(raceScore(fin(12, RACE_SECONDS * 1000)), 700, "the slowest finish still beats every DNF");
  // the same share of the track scores the same on a 12 km track as on a 2.4 km one
  assert.equal(raceScore({ finished: false, prompts: 12, ms: 1, dist: 6050, length: 12100 }), 250);
  assert.equal(raceScore({ finished: false, prompts: 12, ms: 1, dist: 1200, length: 2400 }), 250);
});

test("score: metres past the line add nothing, and out-of-range data is clamped, not trusted", () => {
  assert.equal(raceScore(fin(6, 102000, 2400)), raceScore(fin(6, 102000, 9000)));
  assert.equal(raceScore(fin(6, 999999)), raceScore(fin(6, 180000)), "the clock is 3:00 at most");
  assert.equal(raceScore(fin(99, 1000)), raceScore(fin(MAX_PROMPTS, 1000)), "twelve prompts at most");
  assert.equal(raceScore(dnf(-50)), 0);
});

test("score: missing or old results give no score, never NaN", () => {
  assert.equal(raceScore(null), null);
  assert.equal(raceScore({}), null);
  assert.equal(raceScore({ finished: true, prompts: 6, ms: 1000, dist: 2400 }), null, "no track length");
  assert.equal(raceScore({ finished: true, prompts: null, ms: null, dist: 2400, length: 2400 }), null, "a pre-finish-line result");
  assert.equal(raceScore({ finished: true, prompts: 6, ms: NaN, dist: 2400, length: 2400 }), null);
  assert.equal(raceScore({ finished: false, prompts: 6, ms: 5, dist: 100, length: 0 }), null);
});

test("score: ranks exactly like the race does (finishers by prompts then clock, then DNFs by distance)", () => {
  const field = [fin(3, 150000), fin(5, 20000), fin(5, 90000), fin(6, 1000), fin(12, 179000), dnf(2300), dnf(1700), dnf(100), dnf(0)];
  for (const a of field) for (const b of field) {
    const byRace = Math.sign(compareResults({ ...a, dist: a.dist }, { ...b, dist: b.dist }));
    const byScore = Math.sign(raceScore(b) - raceScore(a)); // higher score = better = earlier
    if (byRace !== 0 && byScore !== 0) assert.equal(byScore, byRace, JSON.stringify([a, b]));
  }
  // fewer prompts always beats a faster clock
  assert.ok(raceScore(fin(5, 179999)) >= raceScore(fin(6, 0)));
  assert.ok(raceScore(fin(5, 100000)) > raceScore(fin(6, 100000)));
});

test("score: the daily race result shape (metres, not dist) scores the same as a race result", () => {
  const row = { finished: true, prompts: 6, ms: 102000, metres: 2440 };
  assert.equal(scoreOfResult(row, DAILY_LENGTH), 861);
  assert.equal(scoreOfResult({ prompts: null, ms: null, finished: false, metres: 11879 }, DAILY_LENGTH), null, "scores from before the finish line");
  assert.equal(scoreOfResult(null, DAILY_LENGTH), null);
});

// ---------- the field and the percentile ----------
test("fieldCounts: scores into { score: n }, ignoring anything that isn't a score", () => {
  assert.deepEqual(fieldCounts([861, 861, 700, null, undefined, "x", -3, 1001, 12.5]), { 861: 2, 700: 1 });
  assert.deepEqual(fieldCounts([]), {});
});

test("standing: better than X% of the others, ties count half", () => {
  const counts = { 400: 2, 700: 3, 861: 2, 950: 3 }; // 10 players
  let s = standing(counts, 861);
  assert.deepEqual([s.others, s.below, s.tied, s.above], [10, 5, 2, 3]);
  assert.equal(s.better, 60, "(5 below + half of the 2 tied) / 10");
  s = standing(counts, 1000);
  assert.deepEqual([s.better, s.above], [100, 0]);
  s = standing(counts, 0);
  assert.equal(s.better, 0);
  assert.equal(s.tied, 0);
});

test("standing: your own entry is taken out when it's in the field (a logged-in player's counted score)", () => {
  const counts = { 700: 3, 861: 1 }; // 861 is me
  const s = standing(counts, 861, { includesMe: true });
  assert.deepEqual([s.others, s.below, s.tied, s.above, s.better], [3, 3, 0, 0, 100]);
  // a guest's run isn't in the field, so nothing is taken out
  assert.equal(standing({ 700: 3 }, 861).others, 3);
});

test("standing: nobody else yet is its own state, never 0% or 100%", () => {
  assert.equal(standing({}, 800).state, "none");
  assert.equal(standing({}, 800).better, null);
  assert.equal(standing({ 800: 1 }, 800, { includesMe: true }).state, "none", "only you in the field");
  const few = standing({ 600: 1, 700: 1 }, 800);
  assert.equal(few.state, "few");
  assert.equal(few.better, 100, "still reported, for the dots view");
  const many = standing(Object.fromEntries(Array.from({ length: FIELD_MIN }, (_, i) => [600 + i * 10, 1])), 800);
  assert.equal(many.state, "curve");
  assert.equal(standing({ 600: FIELD_MIN - 1 }, 800).state, "few");
});

test("standing: a field where everyone tied with you is 50%, not a win", () => {
  const s = standing({ 861: 20 }, 861);
  assert.equal(s.better, 50);
  assert.equal(s.tied, 20);
});

test("standing: 100% means everyone and 0% no one, whatever the rounding says", () => {
  assert.equal(standing({ 700: 299, 900: 1 }, 800).better, 99, "299 of 300 beaten is 99.67%: not 100");
  assert.equal(standing({ 700: 1, 100: 299 }, 800).better, 100, "beating everyone is 100");
  assert.equal(standing({ 900: 299, 700: 1 }, 800).better, 1, "beating one of 300 is 0.33%: not 0");
  assert.equal(standing({ 900: 5 }, 800).better, 0);
});

test("standing: a bad counts object is no field at all", () => {
  for (const bad of [null, undefined, "x", [], { a: 1 }, { 5: -1 }, { 5: 1.5 }]) assert.equal(standing(bad, 500).state, "none");
});

// ---------- the curve ----------
test("curveShape: a smooth density over 0-1000 that peaks where the players are and never goes NaN", () => {
  const counts = { 820: 4, 850: 9, 861: 12, 880: 7, 930: 3, 300: 2 };
  const { xs, ys, peak } = curveShape(counts, { points: 101 });
  assert.equal(xs.length, 101);
  assert.equal(xs[0], 0);
  assert.equal(xs[100], 1000);
  assert.ok(ys.every((y) => Number.isFinite(y) && y >= 0));
  assert.equal(Math.max(...ys), peak);
  const top = xs[ys.indexOf(peak)];
  assert.ok(top >= 840 && top <= 880, "peak near the crowd, got " + top);
  assert.ok(ys[xs.indexOf(300)] > 0, "the little DNF group still shows");
  assert.ok(ys[xs.indexOf(300)] < peak / 3);
  // smooth: no jump between neighbouring points bigger than the peak's third
  for (let i = 1; i < ys.length; i++) assert.ok(Math.abs(ys[i] - ys[i - 1]) < peak / 3);
});

test("curveShape: everyone on one score is a bump, not a spike or a divide by zero", () => {
  const { ys, peak } = curveShape({ 861: 50 });
  assert.ok(Number.isFinite(peak) && peak > 0);
  assert.ok(ys.every(Number.isFinite));
});

test("curveShape: a spread so wide it wants a wide bump is capped, so two humps stay two humps", () => {
  const { xs, ys } = curveShape({ 300: 40, 880: 40 });
  const at = (x) => ys[xs.indexOf(x)];
  assert.ok(at(300) > at(600) * 2 && at(880) > at(600) * 2, "a dip between the DNFs and the finishers");
});

// The race SCORE and "how you stack up": pure rules, no DOM. Shared by the game and by the Worker
// (src/daily.js), so both always agree on a score.
import { MAX_PROMPTS, RACE_SECONDS } from "./logic.js";

// ---- the score: one number out of 1,000, the same scale on every track ----
// It sits next to the metres you drove (which still set prize money and car XP) and never replaces them.
//   DISTANCE  up to 500   500 x the share of the track you drove (metres past the line add nothing)
//   FINISH    +200        you crossed the finish line
//   PROMPTS   up to 275   25 for each prompt you didn't need: 12 prompts = 0 ... 1 prompt = 275 (finishers)
//   CLOCK     up to 25    25 x the share of the 3:00 race clock you had left (finishers)
// Every input is already on a race result (dist, length, prompts, ms, finished). A prompt is worth 25,
// the most the clock can ever add, so the score ranks races exactly as the game does: finishers by prompts,
// then the clock, then DNFs by how far they got.
//   Example (2,400 m track): 6 prompts in 1:42 -> 500 + 200 + 150 + 10.8 = 861
//                            DNF at 1,900 m    -> 500 x 1,900 / 2,400   = 396
// Round to a whole number at the end only. A result with a missing piece (an old one) has no score: null.
export const SCORE_MAX = 1000;
const DISTANCE_POINTS = 500;
const FINISH_POINTS = 200;
const PER_PROMPT = 25;
const CLOCK_POINTS = 25;
export function raceScore(r) {
  if (!r || ![r.dist, r.length, r.prompts, r.ms].every(Number.isFinite) || r.length <= 0) return null;
  const reach = Math.min(Math.max(r.dist, 0) / r.length, 1);
  let score = DISTANCE_POINTS * reach;
  if (r.finished) {
    const prompts = Math.min(Math.max(r.prompts, 1), MAX_PROMPTS);
    const clockLeft = 1 - Math.min(Math.max(r.ms, 0), RACE_SECONDS * 1000) / (RACE_SECONDS * 1000);
    score += FINISH_POINTS + PER_PROMPT * (MAX_PROMPTS - prompts) + CLOCK_POINTS * clockLeft;
  }
  return Math.round(score);
}
// A daily result as the server stores it ({ prompts, ms, finished, metres }), on a track `length` metres long
export const scoreOfResult = (r, length) => (r ? raceScore({ finished: !!r.finished, prompts: r.prompts, ms: r.ms, dist: r.metres, length }) : null);

// ---- the field: everyone who ran the same race ----
// "The same race" is a race with the same prompts that everyone ran the same way: today's daily race, 1 or
// 2 (the server keeps one result per player per race). Other races draw prompts nobody else has.
// A field is { score: players }, e.g. { 861: 12, 700: 3 }.
export const FIELD_MIN = 10; // other players needed before a curve says anything; fewer are shown as dots
export const fieldCounts = (scores) => {
  const out = {};
  for (const s of scores || []) if (Number.isInteger(s) && s >= 0 && s <= SCORE_MAX) out[s] = (out[s] || 0) + 1;
  return out;
};
const cleanField = (counts) => {
  const out = {};
  if (!counts || typeof counts !== "object" || Array.isArray(counts)) return out;
  for (const [k, n] of Object.entries(counts)) if (/^\d{1,4}$/.test(k) && +k <= SCORE_MAX && Number.isInteger(n) && n > 0) out[+k] = n;
  return out;
};

// Where `mine` stands among the other players.
//   better  "Better than X% of players": players you beat, plus half of those you tied, as a percent of
//           the others (so a field that all scored what you did is 50%, not a win). Never rounded up to 100%
//           while anyone beat you, or down to 0% while you beat anyone. null with nobody to compare.
//   state   "none": no one else yet · "few": under FIELD_MIN others, so dots, not a curve · "curve"
// includesMe: your own result is already in the field (you're logged in and it was counted): take it out.
export function standing(counts, mine, { includesMe = false } = {}) {
  const field = cleanField(counts);
  if (includesMe && field[mine] > 0) field[mine]--;
  let others = 0, below = 0, tied = 0;
  for (const [s, n] of Object.entries(field)) { others += n; if (+s < mine) below += n; else if (+s === mine) tied += n; }
  const above = others - below - tied;
  const state = others === 0 ? "none" : others < FIELD_MIN ? "few" : "curve";
  let better = others ? Math.round(((below + tied / 2) / others) * 100) : null;
  if (better != null) { if (above > 0) better = Math.min(better, 99); if (below > 0) better = Math.max(better, 1); } // 100% means everyone, 0% no one
  return { others, below, tied, above, better, state };
}

// A smooth curve through the field: a Gaussian bump on every score, added up (a kernel density estimate),
// over the fixed 0-1,000 scale. The bump width follows the spread of the players (Silverman's rule) but
// stays between 18 (a prompt is 25 points, so single steps blend) and 40 (so a DNF group and a finisher
// group stay two humps). ys are players per score point; peak is the tallest.
const BUMP_MIN = 18, BUMP_MAX = 40;
export function curveShape(counts, { points = 101 } = {}) {
  const field = cleanField(counts);
  const entries = Object.entries(field).map(([s, n]) => [+s, n]);
  const n = entries.reduce((t, [, c]) => t + c, 0);
  const mean = n ? entries.reduce((t, [s, c]) => t + s * c, 0) / n : 0;
  const sd = n ? Math.sqrt(entries.reduce((t, [s, c]) => t + c * (s - mean) ** 2, 0) / n) : 0;
  const bump = Math.min(BUMP_MAX, Math.max(BUMP_MIN, n ? 1.06 * sd * Math.pow(n, -0.2) : BUMP_MIN));
  const xs = Array.from({ length: points }, (_, i) => (i * SCORE_MAX) / (points - 1));
  const norm = 1 / (n * bump * Math.sqrt(2 * Math.PI));
  const ys = xs.map((x) => (n ? norm * entries.reduce((t, [s, c]) => t + c * Math.exp(-0.5 * ((x - s) / bump) ** 2), 0) : 0));
  return { xs, ys, peak: Math.max(0, ...ys), bump };
}

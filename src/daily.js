// Daily races: scores, the leaderboard and streaks. Everyone gets the same two daily races each UTC day.
//   POST /api/vroomillion/daily { race: 1 | 2, prompts, ms, finished, metres, tiers: [a tier per prompt] }
//     -> { rank, streak, prompts, ms, finished, metres }: a logged-in player's result in the race to the
//     finish line; the first one sent for each race counts
//   GET  /api/vroomillion/daily-board?race=1 -> { day, race, top: [{ name, prompts, ms, finished, metres, score }],
//     me: { rank, ... } | null }. Finishers first by prompts then clock, then DNFs by distance.
//   GET  /api/vroomillion/daily-curve?race=1[&day=YYYY-MM-DD] -> { day, race, players, counts: { score: players },
//     me: { score, ... } | null }: everyone's SCORE (public/vroomillion/js/score.js) in that race, for the
//     "better than X% of players" curve after a race. Scores only: no names, no ids.
//   POST /api/vroomillion/nickname { nickname } -> { nickname }   the name shown on the leaderboard
import { json, currentUser, ensureSchema, readForm, siteOrigin, clientIp, underLimit } from "./accounts.js";
import { scoreOfResult } from "../public/vroomillion/js/score.js";

export const utcDay = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
const prevDay = (day) => utcDay(Date.parse(day + "T00:00:00Z") - 86400000);
// The daily race: everyone at x1 to a line 2,400 m away, a 3:00 clock, up to 12 prompts
export const DAILY_LENGTH = 2400;
export const RACE_MS = 180000;
export const MAX_PROMPTS = 12;
const TIER_M = [0, 120, 280, 480, 720, 1000];
// one number to rank by, lowest best: finishers by prompts then clock, then DNFs by distance
export const rankKey = ({ finished, prompts, ms, metres }) => (finished ? prompts * 1e6 + ms : 1e8 - metres);
// a score sent before the finish line has no rank_key: it ranks after every new result, furthest first
const KEY = (t = "") => `COALESCE(${t}rank_key, 200000000 - ${t}metres)`;
const keyOf = (r) => r.rank_key ?? 2e8 - r.metres;
const ORDER = `${KEY("d.")} ASC, d.at ASC`;
const BOARD = 10;

// Leaderboard names never show an email: a chosen nickname, or "RACER" plus a few letters of the account id.
export const defaultName = (id) => "RACER " + String(id).replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase();
const NICK_RE = /^[A-Za-z0-9 _.-]{3,16}$/;
const BAD_WORDS = /(fuck|shit|cunt|nigg|fag|bitch|whore|slut|rape|nazi|hitler|porn|dick|cock|pussy|admin|moderator|vroomillion)/i;
export const cleanNickname = (raw) => {
  const n = String(raw ?? "").trim().replace(/\s+/g, " ");
  return NICK_RE.test(n) && !BAD_WORDS.test(n.replace(/[^a-z]/gi, "")) ? n : null;
};

export async function ensureDailySchema(db) {
  await ensureSchema(db);
  await db.prepare(`CREATE TABLE IF NOT EXISTS daily_scores (
    day TEXT NOT NULL, race INTEGER NOT NULL, user_id TEXT NOT NULL, metres INTEGER NOT NULL, at INTEGER NOT NULL,
    PRIMARY KEY (day, race, user_id))`).run();
  for (const col of ["nickname TEXT", "streak INTEGER", "streak_day TEXT"]) {
    try { await db.prepare(`ALTER TABLE users ADD COLUMN ${col}`).run(); } catch { /* already there */ }
  }
  // the race to the finish line's result (scores sent before it have none and rank last)
  // (score: the race SCORE out of 1,000, kept so the curve can count players in SQL; old rows get it on first read)
  for (const col of ["prompts INTEGER", "ms INTEGER", "finished INTEGER", "rank_key INTEGER", "score INTEGER"]) {
    try { await db.prepare(`ALTER TABLE daily_scores ADD COLUMN ${col}`).run(); } catch { /* already there */ }
  }
}

export async function handleDailyScore(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!env.DB) return json({ error: "Accounts aren't set up yet." }, 503);
  if (!siteOrigin(request, env).ok) return json({ error: "Bad request." }, 403);
  if (!(await underLimit(env, "daily-ip", clientIp(request, env), 20, 60))) return json({ error: "Slow down." }, 429);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Not logged in." }, 401);
  const body = await readForm(request, 500);
  const race = body.race === 1 || body.race === 2 ? body.race : 0;
  const metres = Number.isInteger(body.metres) ? body.metres : -1;
  const prompts = Number.isInteger(body.prompts) ? body.prompts : -1;
  const ms = Number.isInteger(body.ms) ? body.ms : -1;
  const finished = body.finished === true;
  const tiers = Array.isArray(body.tiers) ? body.tiers : [];
  const tiersOk = tiers.length === prompts && tiers.every((t) => Number.isInteger(t) && t >= 0 && t <= 5);
  // a result has to fit its answers: everyone races at x1, so no further than the answers' distances,
  // and past the line is a finish
  const most = tiersOk ? tiers.reduce((m, t) => m + TIER_M[t], 0) : 0;
  const ok = race && tiersOk && prompts >= 1 && prompts <= MAX_PROMPTS && ms >= 0 && ms <= RACE_MS && metres >= 0 && metres <= most && finished === metres >= DAILY_LENGTH;
  if (!ok) return json({ error: "Bad request." }, 400);
  await ensureDailySchema(env.DB);
  const day = utcDay();
  const key = rankKey({ finished, prompts, ms, metres });
  await env.DB.prepare("INSERT OR IGNORE INTO daily_scores (day, race, user_id, metres, at, prompts, ms, finished, rank_key, score) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(day, race, user.id, metres, Date.now(), prompts, ms, finished ? 1 : 0, key, scoreOfResult({ prompts, ms, finished, metres }, DAILY_LENGTH)).run();
  // streak: days in a row with a daily race
  const fresh = await env.DB.prepare("SELECT streak, streak_day FROM users WHERE id = ?").bind(user.id).first();
  let streak = Number(fresh?.streak) || 0;
  if (fresh?.streak_day !== day) {
    streak = fresh?.streak_day === prevDay(day) ? streak + 1 : 1;
    await env.DB.prepare("UPDATE users SET streak = ?, streak_day = ? WHERE id = ?").bind(streak, day, user.id).run();
  }
  const mine = await env.DB.prepare("SELECT * FROM daily_scores WHERE day = ? AND race = ? AND user_id = ?").bind(day, race, user.id).first();
  return json({ rank: await rankOf(env.DB, day, race, mine), ...resultOf(mine), streak, day });
}

// score: from the stored result itself, so a row saved before scores existed still has one (null for a score
// from before the finish line, which has no prompts or clock)
const resultOf = (r) => {
  const res = { prompts: r.prompts ?? null, ms: r.ms ?? null, finished: !!r.finished, metres: r.metres };
  return { ...res, score: scoreOfResult(res, DAILY_LENGTH) };
};
async function rankOf(db, day, race, mine) {
  const key = keyOf(mine);
  const better = await db.prepare(`SELECT COUNT(*) AS n FROM daily_scores WHERE day = ? AND race = ? AND (${KEY()} < ? OR (${KEY()} = ? AND at < ?))`)
    .bind(day, race, key, key, mine.at).first();
  return better.n + 1;
}

// The shared part of the leaderboard and the curve (everyone's results) is the same for every player, and
// reading it means reading every row of the day's race. So it's kept for a short while in this data
// centre's cache (caches.default), and each player's own row is added on top. A result newer than the
// kept copy is counted in by hand, so your own score is in the field the moment it's sent.
export const SHARED_TTL_S = 30;
async function shared(name, compute) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request(`https://daily-shared.invalid/${name}`);
  if (cache) {
    const hit = await cache.match(key).catch(() => null);
    if (hit) { try { return await hit.json(); } catch { /* rebuild it */ } }
  }
  const value = { ...(await compute()), at: Date.now() };
  if (cache) {
    const res = new Response(JSON.stringify(value), { headers: { "content-type": "application/json", "Cache-Control": `public, max-age=${SHARED_TTL_S}` } });
    await cache.put(key, res).catch(() => {});
  }
  return value;
}

export async function handleDailyBoard(request, env) {
  if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
  if (!env.DB) return json({ day: utcDay(), race: 1, top: [], me: null });
  if (!(await underLimit(env, "board-ip", clientIp(request, env), 60, 60))) return json({ error: "Slow down." }, 429);
  const url = new URL(request.url);
  const race = url.searchParams.get("race") === "2" ? 2 : 1;
  await ensureDailySchema(env.DB);
  const day = utcDay();
  const field = await shared(`board/${day}/${race}`, async () => {
    const rows = (await env.DB.prepare(`SELECT d.*, u.nickname FROM daily_scores d JOIN users u ON u.id = d.user_id
      WHERE d.day = ? AND d.race = ? ORDER BY ${ORDER} LIMIT ?`).bind(day, race, BOARD).all()).results || [];
    const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM daily_scores WHERE day = ? AND race = ?").bind(day, race).first();
    return { top: rows.map((r) => ({ name: r.nickname || defaultName(r.user_id), ...resultOf(r) })), players: total.n };
  });
  let me = null;
  let players = field.players;
  const user = await currentUser(request, env);
  if (user) {
    const mine = await env.DB.prepare("SELECT * FROM daily_scores WHERE day = ? AND race = ? AND user_id = ?").bind(day, race, user.id).first();
    if (mine) {
      me = { rank: await rankOf(env.DB, day, race, mine), ...resultOf(mine), name: user.nickname || defaultName(user.id) };
      if (mine.at > field.at) players += 1; // sent after the kept copy was made
    }
  }
  const out = json({ day, race, top: field.top, me, players });
  out.headers.set("Cache-Control", "no-store");
  return out;
}

// The field for the curve: how many players got each score in one race (today's unless `day` says
// otherwise), and the logged-in player's own counted result. A score from before the finish line has no
// SCORE and isn't counted; a row saved before the score column existed gets its score filled in here.
export async function handleDailyCurve(request, env) {
  if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
  if (!env.DB) return json({ day: utcDay(), race: 1, players: 0, counts: {}, me: null });
  if (!(await underLimit(env, "curve-ip", clientIp(request, env), 60, 60))) return json({ error: "Slow down." }, 429);
  const url = new URL(request.url);
  const race = url.searchParams.get("race") === "2" ? 2 : 1;
  const asked = url.searchParams.get("day") || "";
  const today = utcDay();
  // a race finished just before midnight UTC still belongs to the day it was run: that day or today, nothing else
  const day = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= today && asked >= prevDay(today) ? asked : today;
  await ensureDailySchema(env.DB);
  const field = await shared(`curve/${day}/${race}`, async () => {
    const stale = (await env.DB.prepare("SELECT user_id, prompts, ms, finished, metres FROM daily_scores WHERE day = ? AND race = ? AND score IS NULL AND prompts IS NOT NULL")
      .bind(day, race).all()).results || [];
    if (stale.length) {
      await env.DB.batch(stale.map((r) => env.DB.prepare("UPDATE daily_scores SET score = ? WHERE day = ? AND race = ? AND user_id = ?")
        .bind(scoreOfResult(resultOf(r), DAILY_LENGTH), day, race, r.user_id)));
    }
    const rows = (await env.DB.prepare("SELECT score, COUNT(*) AS n FROM daily_scores WHERE day = ? AND race = ? AND score IS NOT NULL GROUP BY score")
      .bind(day, race).all()).results || [];
    const counts = {};
    for (const r of rows) counts[r.score] = r.n;
    return { counts, players: rows.reduce((t, r) => t + r.n, 0) };
  });
  const counts = { ...field.counts };
  let players = field.players;
  let me = null;
  const user = await currentUser(request, env);
  if (user) {
    const mine = await env.DB.prepare("SELECT * FROM daily_scores WHERE day = ? AND race = ? AND user_id = ?").bind(day, race, user.id).first();
    if (mine && mine.prompts != null) {
      me = resultOf(mine);
      // sent after the kept copy was made: count it in, so the curve has your own result straight away
      if (mine.at > field.at && me.score != null) { counts[me.score] = (counts[me.score] || 0) + 1; players += 1; }
    }
  }
  const out = json({ day, race, players, counts, me });
  out.headers.set("Cache-Control", "no-store"); // your own result has to be in it the moment it's counted
  return out;
}

export async function handleNickname(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!env.DB) return json({ error: "Accounts aren't set up yet." }, 503);
  if (!siteOrigin(request, env).ok) return json({ error: "Bad request." }, 403);
  if (!(await underLimit(env, "nick-ip", clientIp(request, env), 10, 60))) return json({ error: "Slow down." }, 429);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Not logged in." }, 401);
  const body = await readForm(request, 300);
  const nickname = cleanNickname(body.nickname);
  if (!nickname) return json({ error: "3–16 letters, numbers, spaces, dots, dashes or underscores, and nothing rude." }, 400);
  await ensureDailySchema(env.DB);
  const taken = await env.DB.prepare("SELECT 1 FROM users WHERE LOWER(nickname) = LOWER(?) AND id != ?").bind(nickname, user.id).first();
  if (taken) return json({ error: "Someone already has that name." }, 409);
  await env.DB.prepare("UPDATE users SET nickname = ? WHERE id = ?").bind(nickname, user.id).run();
  return json({ nickname });
}

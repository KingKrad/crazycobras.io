// FRIENDS: add other players by their friend code (or a link with it), then see each other's names,
// streaks and today's daily races.
//   POST /api/vroomillion/friends { action, code? }   (logged in)
//     list                 -> { code, link, friends: [...], incoming: [...], outgoing: [...], blocked: [...] }
//     add { code }         -> a request to that player (or, if they'd already asked you, you're friends)
//     accept | decline { code }   an incoming request
//     cancel { code }      your own request
//     remove { code }      an existing friend (both sides)
//     block | unblock { code }    a blocked player can't send you requests, and stops being your friend
//     new-code             a fresh friend code; the old one (and links with it) stop working
//     invite { code, room, token }   ask a friend to join an ONLINE 1V1 race you host (token: your host token)
//     dismiss { code }     turn down a friend's race invite
//     uninvite { room }    the host left that race: its invites go
//     counts               -> { requests, invites }: what's waiting, for the dot on the ME tab
// A race invite lasts as long as its room is waiting for a second player (rooms end after two hours).
// Privacy: a player is never found by email or by name, only by the code they chose to share. Friends see
// each other's leaderboard name, streak and today's daily results: never an email or an account id. A
// blocked player isn't told: their requests look sent, but go nowhere.
import { json, currentUser, ensureSchema, readForm, siteOrigin, clientIp, underLimit } from "./accounts.js";
import { ensureDailySchema, defaultName, utcDay, DAILY_LENGTH } from "./daily.js";
import { scoreOfResult } from "../public/vroomillion/js/score.js";
import { ensureOnlineSchema, seatOf, ROOM_TTL } from "./online.js";

export const MAX_FRIENDS = 100;
export const MAX_OUTGOING = 25; // requests waiting on other players
export const MAX_INCOMING = 50; // requests waiting on you; past this, more look sent but go nowhere
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0, 1
const CODE_LEN = 8; // ~40 bits: with the rate limits below, guessing someone's code isn't practical

export const newFriendCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LEN))].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
// what a player typed or pasted: "abcd-efgh", a whole link, spaces...
export const cleanFriendCode = (raw) => {
  const s = String(raw ?? "").slice(0, 200);
  const fromLink = s.match(/[?&]friend=([A-Za-z0-9-]+)/);
  const code = (fromLink ? fromLink[1] : s).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length === CODE_LEN && [...code].every((c) => CODE_CHARS.includes(c)) ? code : null;
};

const friendsReady = new WeakSet(); // per database (checked once per worker)
export async function ensureFriendsSchema(db) {
  await ensureDailySchema(db);
  if (friendsReady.has(db)) return;
  // one row per direction: a request is (from, to, 'pending'); friends have a 'friends' row each way;
  // a block is (blocker, blocked, 'blocked')
  await db.prepare(`CREATE TABLE IF NOT EXISTS friend_links (
    user_id TEXT NOT NULL, other_id TEXT NOT NULL, status TEXT NOT NULL, at INTEGER NOT NULL,
    PRIMARY KEY (user_id, other_id))`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS friend_links_other ON friend_links (other_id, status)").run();
  // race invites: one at a time from each friend to each friend (a new one replaces the old)
  await db.prepare(`CREATE TABLE IF NOT EXISTS friend_invites (
    from_id TEXT NOT NULL, to_id TEXT NOT NULL, room TEXT NOT NULL, at INTEGER NOT NULL,
    PRIMARY KEY (from_id, to_id))`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS friend_invites_to ON friend_invites (to_id)").run();
  try { await db.prepare("ALTER TABLE users ADD COLUMN friend_code TEXT").run(); } catch { /* already there */ }
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS users_friend_code ON users (friend_code)").run();
  friendsReady.add(db);
}

// everything about a player's friendships, for deleting an account
export const deleteFriendLinks = (db, userId) => [
  db.prepare("DELETE FROM friend_links WHERE user_id = ? OR other_id = ?").bind(userId, userId),
  db.prepare("DELETE FROM friend_invites WHERE from_id = ? OR to_id = ?").bind(userId, userId),
];

// the player's code, made the first time it's needed (a clash with someone else's just tries again)
async function codeOf(db, user) {
  if (user.friend_code) return user.friend_code;
  for (let i = 0; i < 5; i++) {
    const code = newFriendCode();
    try {
      await db.prepare("UPDATE users SET friend_code = ? WHERE id = ? AND friend_code IS NULL").bind(code, user.id).run();
    } catch { continue; } // taken
    const row = await db.prepare("SELECT friend_code FROM users WHERE id = ?").bind(user.id).first();
    if (row?.friend_code) return (user.friend_code = row.friend_code);
  }
  throw new Error("no friend code");
}

const SITE = "https://vroomillion.com";
const linkFor = (code) => `${SITE}/vroomillion/?friend=${code}`;
const streakOf = (u, today) => ([today, utcDay(Date.parse(today + "T00:00:00Z") - 86400000)].includes(u.streak_day) ? Number(u.streak) || 0 : 0);

async function listFor(db, user) {
  const today = utcDay();
  const rows = (await db.prepare(`SELECT l.status, l.at, l.user_id, l.other_id, u.id, u.nickname, u.friend_code, u.streak, u.streak_day
    FROM friend_links l JOIN users u ON u.id = CASE WHEN l.user_id = ? THEN l.other_id ELSE l.user_id END
    WHERE (l.user_id = ? AND l.status IN ('friends', 'pending', 'blocked')) OR (l.other_id = ? AND l.status = 'pending')
    ORDER BY l.at DESC`).bind(user.id, user.id, user.id).all()).results || [];
  const friendIds = rows.filter((r) => r.status === "friends" && r.user_id === user.id).map((r) => r.id);
  // today's daily results for every friend (and the player, to compare), in one query
  const ids = [user.id, ...friendIds];
  const daily = new Map();
  if (friendIds.length) {
    const scores = (await db.prepare(`SELECT user_id, race, prompts, ms, finished, metres FROM daily_scores WHERE day = ? AND user_id IN (${ids.map(() => "?").join(",")})`)
      .bind(today, ...ids).all()).results || [];
    for (const s of scores) {
      const res = { prompts: s.prompts ?? null, ms: s.ms ?? null, finished: !!s.finished, metres: s.metres };
      daily.set(s.user_id + ":" + s.race, { ...res, score: scoreOfResult(res, DAILY_LENGTH) });
    }
  }
  // race invites from friends whose race is still waiting for a second player
  const invites = (await db.prepare(`SELECT i.room, i.at, u.id, u.nickname, u.friend_code FROM friend_invites i
    JOIN users u ON u.id = i.from_id
    JOIN friend_links l ON l.user_id = i.to_id AND l.other_id = i.from_id AND l.status = 'friends'
    JOIN online_rooms r ON r.code = i.room AND r.status = 'waiting' AND r.guest_hash IS NULL AND r.created > ?
    WHERE i.to_id = ? ORDER BY i.at DESC`).bind(Date.now() - ROOM_TTL, user.id).all()).results || [];
  // a friend's code comes back so the game can name them in remove/block; it's the code they share anyway
  const person = (r) => ({ code: r.friend_code, name: r.nickname || defaultName(r.id) });
  const withDaily = (id) => ({ daily: [daily.get(id + ":1") || null, daily.get(id + ":2") || null] });
  return {
    friends: rows.filter((r) => r.status === "friends" && r.user_id === user.id)
      .map((r) => ({ ...person(r), streak: streakOf(r, today), since: r.at, ...withDaily(r.id) })),
    incoming: rows.filter((r) => r.status === "pending" && r.other_id === user.id).map((r) => ({ ...person(r), at: r.at })),
    outgoing: rows.filter((r) => r.status === "pending" && r.user_id === user.id).map((r) => ({ ...person(r), at: r.at })),
    blocked: rows.filter((r) => r.status === "blocked" && r.user_id === user.id).map((r) => ({ ...person(r) })),
    invites: invites.map((r) => ({ ...person(r), room: r.room, at: r.at })),
    me: { name: user.nickname || defaultName(user.id), streak: streakOf(user, today), ...withDaily(user.id) },
  };
}

export async function handleFriends(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!env.DB) return json({ error: "Accounts aren't set up yet." }, 503);
  if (!siteOrigin(request, env).ok) return json({ error: "Bad request." }, 403);
  if (!(await underLimit(env, "friends-ip", clientIp(request, env), 60, 60))) return json({ error: "Slow down." }, 429);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Log in to add friends." }, 401);
  const body = await readForm(request, 1000);
  const action = String(body.action || "");
  await ensureSchema(env.DB);
  await ensureFriendsSchema(env.DB);
  await ensureOnlineSchema(env.DB);
  const db = env.DB;
  const now = Date.now();
  const reply = async (extra = {}) => {
    const code = await codeOf(db, user);
    return json({ code, link: linkFor(code), ...(await listFor(db, user)), ...extra });
  };
  if (action === "list") return reply();
  if (action === "uninvite") {
    // the host left their race: take back every invite to it
    const roomCode = String(body.room || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    await db.prepare("DELETE FROM friend_invites WHERE from_id = ? AND room = ?").bind(user.id, roomCode).run();
    return json({ ok: true });
  }
  if (action === "counts") {
    const n = async (q) => (await db.prepare(q).bind(user.id).first()).n;
    const invites = (await db.prepare(`SELECT COUNT(*) AS n FROM friend_invites i
      JOIN friend_links l ON l.user_id = i.to_id AND l.other_id = i.from_id AND l.status = 'friends'
      JOIN online_rooms r ON r.code = i.room AND r.status = 'waiting' AND r.guest_hash IS NULL AND r.created > ?
      WHERE i.to_id = ?`).bind(now - ROOM_TTL, user.id).first()).n;
    return json({ requests: await n("SELECT COUNT(*) AS n FROM friend_links WHERE other_id = ? AND status = 'pending'"), invites });
  }

  if (action === "new-code") {
    if (!(await underLimit(env, "friend-code", user.id, 5, 3600))) return json({ error: "You've made a lot of new codes. Try again later." }, 429);
    user.friend_code = null;
    await db.prepare("UPDATE users SET friend_code = NULL WHERE id = ?").bind(user.id).run();
    return reply({ message: "New code ready. Your old code and link don't work any more." });
  }

  if (!["add", "accept", "decline", "cancel", "remove", "block", "unblock", "invite", "dismiss"].includes(action)) return json({ error: "Unknown action." }, 400);
  const code = cleanFriendCode(body.code);
  if (!code) return json({ error: action === "add" ? "A friend code is 8 letters and numbers, like ABCD-2345." : "Bad request." }, 400);
  // looking codes up is what someone guessing codes would do, so it's counted per account and per IP
  if (action === "add" && (!(await underLimit(env, "friend-add", user.id, 30, 3600)) || !(await underLimit(env, "friend-add-ip", clientIp(request, env), 60, 3600)))) {
    return json({ error: "That's a lot of friend requests. Try again later." }, 429);
  }
  const other = await db.prepare("SELECT id, nickname FROM users WHERE friend_code = ?").bind(code).first();
  if (!other) return json({ error: action === "add" ? "No racer has that code. Check it and try again." : "That racer isn't here any more." }, 404);
  if (other.id === user.id) return json({ error: "That's your own code. Send it to a friend instead!" }, 400);
  const link = (a, b) => db.prepare("SELECT status FROM friend_links WHERE user_id = ? AND other_id = ?").bind(a, b).first();
  const mine = await link(user.id, other.id);
  const theirs = await link(other.id, user.id);
  const count = async (q, ...args) => (await db.prepare(q).bind(...args).first()).n;
  const friendsOf = (id) => count("SELECT COUNT(*) AS n FROM friend_links WHERE user_id = ? AND status = 'friends'", id);
  const makeFriends = () => db.batch([
    db.prepare("INSERT INTO friend_links (user_id, other_id, status, at) VALUES (?, ?, 'friends', ?) ON CONFLICT (user_id, other_id) DO UPDATE SET status = 'friends', at = excluded.at").bind(user.id, other.id, now),
    db.prepare("INSERT INTO friend_links (user_id, other_id, status, at) VALUES (?, ?, 'friends', ?) ON CONFLICT (user_id, other_id) DO UPDATE SET status = 'friends', at = excluded.at").bind(other.id, user.id, now),
  ]);
  const unlink = () => db.batch([
    db.prepare("DELETE FROM friend_links WHERE user_id = ? AND other_id = ? AND status IN ('friends', 'pending')").bind(user.id, other.id),
    db.prepare("DELETE FROM friend_links WHERE user_id = ? AND other_id = ? AND status IN ('friends', 'pending')").bind(other.id, user.id),
    db.prepare("DELETE FROM friend_invites WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)").bind(user.id, other.id, other.id, user.id),
  ]);
  const name = other.nickname || defaultName(other.id);

  if (action === "add") {
    if (mine?.status === "friends") return reply({ message: `You're already friends with ${name}.` });
    if (mine?.status === "blocked") return json({ error: `You blocked ${name}. Unblock them first.` }, 409);
    if (mine?.status === "pending") return reply({ message: `Request already sent to ${name}.` });
    const sent = `Friend request sent to ${name}.`;
    if (theirs?.status === "blocked") return reply({ message: sent }); // they blocked this player: it goes nowhere
    if ((await friendsOf(user.id)) >= MAX_FRIENDS) return json({ error: `You have ${MAX_FRIENDS} friends, the most there can be. Remove one first.` }, 409);
    if (theirs?.status === "pending") {
      // they'd already asked: that's a yes from both
      if ((await friendsOf(other.id)) >= MAX_FRIENDS) return json({ error: `${name} has as many friends as there can be.` }, 409);
      await makeFriends();
      return reply({ message: `You and ${name} are now friends!` });
    }
    if ((await count("SELECT COUNT(*) AS n FROM friend_links WHERE user_id = ? AND status = 'pending'", user.id)) >= MAX_OUTGOING) {
      return json({ error: "You have a lot of requests waiting. Cancel some, or wait for them to answer." }, 409);
    }
    if ((await count("SELECT COUNT(*) AS n FROM friend_links WHERE other_id = ? AND status = 'pending'", other.id)) >= MAX_INCOMING) return reply({ message: sent });
    await db.prepare("INSERT INTO friend_links (user_id, other_id, status, at) VALUES (?, ?, 'pending', ?)").bind(user.id, other.id, now).run();
    return reply({ message: sent });
  }
  if (action === "invite") {
    if (mine?.status !== "friends" || theirs?.status !== "friends") return json({ error: `You can only invite friends to race.` }, 403);
    if (!(await underLimit(env, "friend-invite", user.id, 30, 3600))) return json({ error: "That's a lot of invites. Try again later." }, 429);
    // only the host of a race that's still waiting can invite someone to it
    const roomCode = String(body.room || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    const room = roomCode ? await db.prepare("SELECT * FROM online_rooms WHERE code = ? AND created > ?").bind(roomCode, now - ROOM_TTL).first() : null;
    if (!room || (await seatOf(room, body.token)) !== 0) return json({ error: "That race has ended. Make a new one." }, 404);
    if (room.status !== "waiting" || room.guest_hash) return json({ error: "Someone already joined that race." }, 409);
    await db.prepare("INSERT INTO friend_invites (from_id, to_id, room, at) VALUES (?, ?, ?, ?) ON CONFLICT (from_id, to_id) DO UPDATE SET room = excluded.room, at = excluded.at")
      .bind(user.id, other.id, roomCode, now).run();
    return json({ ok: true, message: `Invite sent to ${name}. The race starts when they join.` });
  }
  if (action === "dismiss") {
    await db.prepare("DELETE FROM friend_invites WHERE from_id = ? AND to_id = ?").bind(other.id, user.id).run();
    return reply();
  }
  if (action === "accept") {
    if (theirs?.status !== "pending") return json({ error: "That request isn't there any more." }, 404);
    if ((await friendsOf(user.id)) >= MAX_FRIENDS) return json({ error: `You have ${MAX_FRIENDS} friends, the most there can be. Remove one first.` }, 409);
    if ((await friendsOf(other.id)) >= MAX_FRIENDS) return json({ error: `${name} has as many friends as there can be.` }, 409);
    await makeFriends();
    return reply({ message: `You and ${name} are now friends!` });
  }
  if (action === "decline") {
    // they aren't told; they can ask again later (block stops that)
    await db.prepare("DELETE FROM friend_links WHERE user_id = ? AND other_id = ? AND status = 'pending'").bind(other.id, user.id).run();
    return reply();
  }
  if (action === "cancel") {
    await db.prepare("DELETE FROM friend_links WHERE user_id = ? AND other_id = ? AND status = 'pending'").bind(user.id, other.id).run();
    return reply();
  }
  if (action === "remove") {
    await unlink();
    return reply({ message: `${name} isn't your friend any more.` });
  }
  if (action === "block") {
    await unlink();
    await db.prepare("INSERT INTO friend_links (user_id, other_id, status, at) VALUES (?, ?, 'blocked', ?) ON CONFLICT (user_id, other_id) DO UPDATE SET status = 'blocked', at = excluded.at").bind(user.id, other.id, now).run();
    return reply({ message: `Blocked ${name}. They can't send you friend requests.` });
  }
  // unblock
  await db.prepare("DELETE FROM friend_links WHERE user_id = ? AND other_id = ? AND status = 'blocked'").bind(user.id, other.id).run();
  return reply({ message: `Unblocked ${name}.` });
}

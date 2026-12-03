// The free trial race in each themed mode, remembered on the server so clearing the browser's storage
// doesn't give another one: on the account when logged in, and in a long-lived cookie either way.
//   GET  /api/vroomillion/trial          -> { used: [mode ids] }
//   POST /api/vroomillion/trial { mode } -> { used }   (a free race in that mode has started)
//
// WORD PLAY ("words") is different: it's part of Unlimited, and a free player gets exactly ONE race in it.
// The POST is a CLAIM the game makes before that race starts, and the server decides:
//   Unlimited (paid, admin, launch-day trial)  -> { granted: true, unlimited: true }, nothing is used up
//   logged out                                 -> 401 { login: true }: the free race belongs to an account
//   free race already used (account or cookie)  -> 409 { granted: false }
//   otherwise                                  -> the race is marked used and { granted: true }
// The write is compare-and-swap on the account's list, so two devices claiming at the same moment
// can't both win.
import { json, currentUser, ensureSchema, readForm, siteOrigin, clientIp, underLimit, TRIAL_IDS, hasUnlimited } from "./accounts.js";

const COOKIE = "vroom_trials";
const YEAR = 400 * 24 * 3600;
const CLAIMED = new Set(["words"]); // modes where the POST is a claim the server can refuse
const fromCookie = (request) => {
  const m = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-z,]{0,80})(?:;|$)`));
  return m ? m[1].split(",").filter((x) => TRIAL_IDS.includes(x)) : [];
};
const fromAccount = (u) => { try { const l = JSON.parse(u?.trials || "[]"); return Array.isArray(l) ? l.filter((x) => TRIAL_IDS.includes(x)) : []; } catch { return []; } };
const cookieFor = (list) => `${COOKIE}=${list.join(",")}; Path=/api/vroomillion/trial; HttpOnly; Secure; SameSite=Lax; Max-Age=${YEAR}`;

export async function handleTrial(request, env) {
  if (!env.DB) return json({ used: [] });
  if (request.method === "POST" && !siteOrigin(request, env).ok) return json({ error: "Bad request." }, 403);
  if (!(await underLimit(env, "trial-ip", clientIp(request, env), 30, 60))) return json({ error: "Slow down." }, 429);
  await ensureSchema(env.DB);
  try { await env.DB.prepare("ALTER TABLE users ADD COLUMN trials TEXT").run(); } catch { /* already there */ }
  let user = await currentUser(request, env);
  const cookie = fromCookie(request);
  let used = [...new Set([...cookie, ...fromAccount(user)])];
  if (request.method === "GET") return json({ used }, 200, { "set-cookie": cookieFor(used) });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const body = await readForm(request);
  if (!TRIAL_IDS.includes(body.mode)) return json({ error: "Bad request." }, 400);

  if (CLAIMED.has(body.mode)) {
    if (!user) return json({ granted: false, login: true, used, error: "Log in or make a free account to use your free race." }, 401, { "set-cookie": cookieFor(used) });
    if (hasUnlimited(user, env)) return json({ granted: true, unlimited: true, used });
    for (let attempt = 0; attempt < 3; attempt++) {
      used = [...new Set([...cookie, ...fromAccount(user)])];
      if (used.includes(body.mode)) return json({ granted: false, used, error: "The free race is already used." }, 409, { "set-cookie": cookieFor(used) });
      const next = [...used, body.mode];
      const res = await env.DB.prepare("UPDATE users SET trials = ? WHERE id = ? AND IFNULL(trials, '') = ?").bind(JSON.stringify(next), user.id, user.trials ?? "").run();
      if ((res?.meta?.changes ?? 0) > 0) return json({ granted: true, used: next }, 200, { "set-cookie": cookieFor(next) });
      // somebody else changed the list first (another device): read it again and decide on that
      user = (await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first()) || user;
    }
    return json({ granted: false, used, error: "Couldn't check your free race. Try again." }, 409);
  }

  used = [...new Set([...used, body.mode])];
  if (user) await env.DB.prepare("UPDATE users SET trials = ? WHERE id = ?").bind(JSON.stringify(used), user.id).run();
  return json({ used }, 200, { "set-cookie": cookieFor(used) });
}

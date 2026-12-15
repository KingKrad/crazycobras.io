import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { resetSchemaFlagForTests, hashPassword } from "../src/accounts.js";

// A tiny stand-in for Cloudflare D1, backed by a real in-memory SQLite database.
function fakeD1() {
  const sql = new DatabaseSync(":memory:");
  const stmt = (q, args = []) => ({
    bind: (...a) => stmt(q, a),
    first: async () => sql.prepare(q).get(...args) ?? null,
    run: async () => { const r = sql.prepare(q).run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
    all: async () => ({ results: sql.prepare(q).all(...args) }),
    exec: () => sql.prepare(q).run(...args),
  });
  return { prepare: (q) => stmt(q), batch: async (list) => list.map((s) => s.exec()), sql };
}

const realFetch = globalThis.fetch;
let stripeReply;
let stripeCalls;
test.before(() => {
  globalThis.fetch = async (url, init = {}) => {
    stripeCalls.push({ url: String(url), init });
    const reply = typeof stripeReply === "function" ? stripeReply(String(url), init) : stripeReply;
    return Response.json(reply.body, { status: reply.status ?? 200 });
  };
});
test.after(() => { globalThis.fetch = realFetch; });

let db;
test.beforeEach(() => {
  db = fakeD1();
  resetSchemaFlagForTests();
  stripeReply = { body: {} };
  stripeCalls = [];
});

const ok = { limit: async () => ({ success: true }) };
const env = (o = {}) => ({ STRIPE_SECRET_KEY: "sk_test_x", DB: db, PAY_LIMITER: ok, AUTH_LIMITER: ok, PBKDF2_ITERATIONS: "10000", TRIAL_OFFER_ENDS: "2099-01-01T00:00:00Z", ...o }); // (the launch offer stays on in tests)
const BASE = "https://game.test/api/vroomillion/";
const post = (path, body, headers = {}) => new Request(BASE + path, {
  method: "POST", body: body == null ? undefined : JSON.stringify(body),
  headers: { origin: "https://game.test", "content-type": "application/json", ...headers },
});
const get = (path, headers = {}) => new Request(BASE + path, { headers });
const cookieOf = (res) => (res.headers.get("set-cookie") || "").split(";")[0];
const ID = "cs_test_a1B2c3D4e5F6g7H8";
const paidSession = (userId) => ({ id: ID, payment_status: "paid", amount_total: 500, metadata: { product: "vroomillion_unlimited", user_id: userId } });

async function signup(email = "racer@example.com", password = "hunter2hunter2") {
  const res = await worker.fetch(post("signup", { email, password }), env());
  return { res, cookie: cookieOf(res), body: await res.clone().json() };
}
const userId = (email = "racer@example.com") => db.sql.prepare("SELECT id FROM users WHERE email = ?").get(email).id;

// ---------- accounts ----------

test("sign up creates an account, a session cookie and a hashed password", async () => {
  const { res, cookie, body } = await signup("  Racer@Example.com ");
  assert.equal(res.status, 201);
  assert.equal(body.email, "racer@example.com");
  assert.equal(body.unlimited, true, "the free first day");
  assert.ok(body.trialEndsAt > Date.now() + 23 * 3600000);
  assert.match(body.recoveryCode, /^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/);
  assert.ok(!JSON.stringify(db.sql.prepare("SELECT * FROM users").get()).includes(body.recoveryCode), "only a hash of the code is stored");
  const setCookie = res.headers.get("set-cookie");
  for (const flag of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/api/vroomillion"]) assert.ok(setCookie.includes(flag), flag);
  const row = db.sql.prepare("SELECT * FROM users").get();
  assert.notEqual(row.pw_hash, "hunter2hunter2");
  assert.equal(row.pw_iter, 10000);
  assert.ok(!JSON.stringify(db.sql.prepare("SELECT * FROM sessions").all()).includes(cookie.split("=")[1]), "only a hash of the token is stored");

  const me = await worker.fetch(get("me", { cookie }), env());
  { const j = await me.json(); assert.deepEqual({ email: j.email, unlimited: j.unlimited, freeResetAt: j.freeResetAt, streak: j.streak }, { email: "racer@example.com", unlimited: true, freeResetAt: 0, streak: 0 }); assert.match(j.nickname, /^RACER [A-Z0-9]{4}$/); }
});

test("sign up rejects bad emails, short passwords and duplicate accounts", async () => {
  const bad = async (body) => (await worker.fetch(post("signup", body), env())).status;
  assert.equal(await bad({ email: "nope", password: "longenough" }), 400);
  assert.equal(await bad({ email: "a@b.co", password: "short" }), 400);
  assert.equal(await bad({ email: "a@b.co", password: "x".repeat(129) }), 400);
  assert.equal(await bad({}), 400);
  await signup();
  assert.equal(await bad({ email: "RACER@example.com", password: "anotherpass" }), 409);
});

test("log in works with the right password and gives one answer for any wrong one", async () => {
  await signup();
  const good = await worker.fetch(post("login", { email: "racer@example.com", password: "hunter2hunter2" }), env());
  assert.equal(good.status, 200);
  assert.ok(cookieOf(good).startsWith("vr_session="));
  const wrongPw = await worker.fetch(post("login", { email: "racer@example.com", password: "wrongwrong" }), env());
  const noUser = await worker.fetch(post("login", { email: "ghost@example.com", password: "wrongwrong" }), env());
  assert.equal(wrongPw.status, 401);
  assert.equal(noUser.status, 401);
  assert.deepEqual(await wrongPw.json(), await noUser.json());
});

test("log out ends the session", async () => {
  const { cookie } = await signup();
  const out = await worker.fetch(post("logout", null, { cookie }), env());
  assert.ok(out.headers.get("set-cookie").includes("Max-Age=0"));
  assert.equal((await worker.fetch(get("me", { cookie }), env())).status, 401);
});

test("forged, expired or missing sessions are not logged in", async () => {
  const { cookie } = await signup();
  assert.equal((await worker.fetch(get("me"), env())).status, 401);
  assert.equal((await worker.fetch(get("me", { cookie: "vr_session=forged" }), env())).status, 401);
  db.sql.prepare("UPDATE sessions SET expires_at = 1").run();
  assert.equal((await worker.fetch(get("me", { cookie }), env())).status, 401);
});

test("account endpoints refuse other sites, rate-limited callers and a missing database", async () => {
  const body = { email: "racer@example.com", password: "hunter2hunter2" };
  assert.equal((await worker.fetch(post("signup", body, { origin: "https://evil.test" }), env())).status, 403);
  assert.equal((await worker.fetch(post("login", body), env({ AUTH_LIMITER: { limit: async () => ({ success: false }) } }))).status, 429);
  assert.equal((await worker.fetch(post("signup", body), env({ DB: undefined }))).status, 503);
  assert.equal((await worker.fetch(get("signup"), env())).status, 405);
});

test("older password hashes are upgraded on log in", async () => {
  await signup();
  db.sql.prepare("UPDATE users SET pw_iter = 10000").run();
  const before = db.sql.prepare("SELECT pw_hash FROM users").get().pw_hash;
  const res = await worker.fetch(post("login", { email: "racer@example.com", password: "hunter2hunter2" }), env({ PBKDF2_ITERATIONS: "20000" }));
  assert.equal(res.status, 200);
  const row = db.sql.prepare("SELECT pw_hash, pw_iter FROM users").get();
  assert.equal(row.pw_iter, 20000);
  assert.notEqual(row.pw_hash, before);
  assert.equal((await worker.fetch(post("login", { email: "racer@example.com", password: "hunter2hunter2" }), env({ PBKDF2_ITERATIONS: "20000" }))).status, 200);
});

test("hashing is deterministic for the same salt and different for another", async () => {
  const s1 = new Uint8Array(16);
  const s2 = new Uint8Array(16).fill(1);
  assert.equal(await hashPassword("pw", s1, 10000), await hashPassword("pw", s1, 10000));
  assert.notEqual(await hashPassword("pw", s1, 10000), await hashPassword("pw", s2, 10000));
});

// ---------- buying Unlimited ----------

test("checkout needs an account", async () => {
  const res = await worker.fetch(post("checkout", { acceptNoRefunds: true }), env());
  assert.equal(res.status, 401);
  assert.equal(stripeCalls.length, 0);
});

test("checkout without a Stripe key fails closed", async () => {
  const { cookie } = await signup();
  assert.equal((await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie }), env({ STRIPE_SECRET_KEY: undefined }))).status, 503);
});

test("checkout creates a $5 session tied to the account", async () => {
  const { cookie } = await signup();
  stripeReply = { body: { id: ID, url: "https://checkout.stripe.com/c/pay/" + ID } };
  const res = await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie }), env());
  assert.equal(res.status, 200);
  assert.equal((await res.json()).url, "https://checkout.stripe.com/c/pay/" + ID);
  const call = stripeCalls[0];
  assert.equal(call.url, "https://api.stripe.com/v1/checkout/sessions");
  assert.equal(call.init.headers.authorization, "Bearer sk_test_x");
  const form = new URLSearchParams(call.init.body);
  assert.equal(form.get("line_items[0][price_data][unit_amount]"), "500");
  assert.equal(form.get("line_items[0][price_data][currency]"), "usd");
  assert.equal(form.get("customer_email"), "racer@example.com");
  assert.equal(form.get("metadata[user_id]"), userId());
  assert.equal(form.get("client_reference_id"), userId());
  assert.equal(form.get("success_url"), "https://game.test/vroomillion/unlocked.html?session_id={CHECKOUT_SESSION_ID}");
  assert.equal(db.sql.prepare("SELECT pending_session FROM users").get().pending_session, ID);
});

test("checkout refuses other sites, rate limits, non-Stripe URLs and accounts that already paid", async () => {
  const { cookie } = await signup();
  assert.equal((await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie, origin: "https://evil.test" }), env())).status, 403);
  assert.equal((await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie }), env({ PAY_LIMITER: { limit: async () => ({ success: false }) } }))).status, 429);
  stripeReply = { body: { url: "https://evil.test/pay" } };
  assert.equal((await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie }), env())).status, 502);
  db.sql.prepare("UPDATE users SET unlimited = 1").run();
  assert.equal((await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie }), env())).status, 409);
});

test("a paid checkout upgrades the account that bought it", async () => {
  const { cookie } = await signup();
  stripeReply = { body: paidSession(userId()) };
  const res = await worker.fetch(get("verify?session_id=" + ID), env());
  assert.deepEqual(await res.json(), { paid: true }, "the receipt link doesn't reveal the email");
  assert.equal(stripeCalls.at(-1).url, "https://api.stripe.com/v1/checkout/sessions/" + ID);
  const me = await worker.fetch(get("me", { cookie }), env());
  { const j = await me.json(); assert.deepEqual({ email: j.email, unlimited: j.unlimited, freeResetAt: j.freeResetAt, streak: j.streak }, { email: "racer@example.com", unlimited: true, freeResetAt: 0, streak: 0 }); assert.match(j.nickname, /^RACER [A-Z0-9]{4}$/); }
});

test("unpaid, wrong-price or other-product sessions don't upgrade anyone", async () => {
  await signup();
  const paid = paidSession(userId());
  for (const body of [{ ...paid, payment_status: "unpaid" }, { ...paid, amount_total: 100 }, { ...paid, metadata: { ...paid.metadata, product: "x" } }]) {
    stripeReply = { body };
    assert.deepEqual(await (await worker.fetch(get("verify?session_id=" + ID), env())).json(), { paid: false });
  }
  assert.equal(db.sql.prepare("SELECT unlimited FROM users").get().unlimited, 0);
});

test("verify rejects malformed receipts without calling Stripe, and reports unknown ones", async () => {
  for (const bad of ["", "abc", "cs_test_../../charges", "pi_123456789012345"]) {
    assert.equal((await worker.fetch(get("verify?session_id=" + encodeURIComponent(bad)), env())).status, 400, bad);
  }
  assert.equal(stripeCalls.length, 0);
  stripeReply = { status: 404, body: { error: { message: "No such checkout.session" } } };
  assert.equal((await worker.fetch(get("verify?session_id=" + ID), env())).status, 404);
});

test("closing the tab after paying still unlocks on the next visit", async () => {
  const { cookie } = await signup();
  db.sql.prepare("UPDATE users SET pending_session = ?").run(ID);
  stripeReply = { body: paidSession(userId()) };
  const me = await worker.fetch(get("me", { cookie }), env());
  { const j = await me.json(); assert.deepEqual({ email: j.email, unlimited: j.unlimited, freeResetAt: j.freeResetAt, streak: j.streak }, { email: "racer@example.com", unlimited: true, freeResetAt: 0, streak: 0 }); assert.match(j.nickname, /^RACER [A-Z0-9]{4}$/); }
  const row = db.sql.prepare("SELECT unlimited, pending_session, paid_session FROM users").get();
  assert.deepEqual({ ...row }, { unlimited: 1, pending_session: null, paid_session: ID });
});

test("an abandoned checkout stops being checked once Stripe expires it", async () => {
  const { cookie } = await signup();
  db.sql.prepare("UPDATE users SET pending_session = ?").run(ID);
  stripeReply = { body: { id: ID, status: "expired", payment_status: "unpaid", metadata: { product: "vroomillion_unlimited", user_id: userId() } } };
  await worker.fetch(get("me", { cookie }), env());
  assert.equal(db.sql.prepare("SELECT pending_session FROM users").get().pending_session, null);
  const calls = stripeCalls.length;
  await worker.fetch(get("me", { cookie }), env());
  assert.equal(stripeCalls.length, calls, "no more Stripe calls");
});

test("deleting an account needs the password and removes everything", async () => {
  const { cookie } = await signup();
  assert.equal((await worker.fetch(post("delete-account", { password: "hunter2hunter2" }), env())).status, 401, "needs a session");
  assert.equal((await worker.fetch(post("delete-account", { password: "wrongwrong" }, { cookie }), env())).status, 401);
  const res = await worker.fetch(post("delete-account", { password: "hunter2hunter2" }, { cookie }), env());
  assert.equal(res.status, 200);
  assert.equal(db.sql.prepare("SELECT COUNT(*) AS n FROM users").get().n, 0);
  assert.equal(db.sql.prepare("SELECT COUNT(*) AS n FROM sessions").get().n, 0);
  assert.equal((await worker.fetch(get("me", { cookie }), env())).status, 401);
});

// ---------- password recovery ----------

test("a recovery code resets the password, signs out other devices and is replaced", async () => {
  const { cookie: oldCookie, body } = await signup();
  const code = body.recoveryCode.toLowerCase().replace(/-/g, " "); // typed sloppily
  const res = await worker.fetch(post("reset-password", { email: "racer@example.com", code, password: "brandnewpass" }), env());
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.equal(out.email, "racer@example.com");
  assert.notEqual(out.recoveryCode, body.recoveryCode, "a fresh code is issued");
  assert.equal((await worker.fetch(get("me", { cookie: oldCookie }), env())).status, 401, "old sessions are ended");
  assert.equal((await worker.fetch(post("login", { email: "racer@example.com", password: "hunter2hunter2" }), env())).status, 401);
  assert.equal((await worker.fetch(post("login", { email: "racer@example.com", password: "brandnewpass" }), env())).status, 200);
  const reuse = await worker.fetch(post("reset-password", { email: "racer@example.com", code: body.recoveryCode, password: "anotherpass1" }), env());
  assert.equal(reuse.status, 401, "the old code no longer works");
});

test("wrong codes, unknown emails and weak new passwords are refused", async () => {
  await signup();
  const tryReset = async (b) => (await worker.fetch(post("reset-password", b), env())).status;
  assert.equal(await tryReset({ email: "racer@example.com", code: "AAAAA-AAAAA-AAAAA-AAAAA", password: "brandnewpass" }), 401);
  assert.equal(await tryReset({ email: "ghost@example.com", code: "AAAAA-AAAAA-AAAAA-AAAAA", password: "brandnewpass" }), 401);
  assert.equal(await tryReset({ email: "racer@example.com", code: "", password: "brandnewpass" }), 401);
  assert.equal(await tryReset({ email: "racer@example.com", code: "AAAAA", password: "short" }), 400);
  assert.equal((await worker.fetch(post("reset-password", { email: "racer@example.com", code: "x", password: "brandnewpass" }), env({ AUTH_LIMITER: { limit: async () => ({ success: false }) } }))).status, 429);
});

test("a logged-in player can make a new recovery code with their password", async () => {
  const { cookie, body } = await signup();
  assert.equal((await worker.fetch(post("recovery-code", { password: "hunter2hunter2" }), env())).status, 401, "needs a session");
  assert.equal((await worker.fetch(post("recovery-code", { password: "wrongwrong" }, { cookie }), env())).status, 401);
  const res = await worker.fetch(post("recovery-code", { password: "hunter2hunter2" }, { cookie }), env());
  const { recoveryCode } = await res.json();
  assert.notEqual(recoveryCode, body.recoveryCode);
  assert.equal((await worker.fetch(post("reset-password", { email: "racer@example.com", code: body.recoveryCode, password: "brandnewpass" }), env())).status, 401);
  assert.equal((await worker.fetch(post("reset-password", { email: "racer@example.com", code: recoveryCode, password: "brandnewpass" }), env())).status, 200);
});

// ---------- not spamming Stripe ----------

test("/me checks a pending payment with Stripe at most once a minute", async () => {
  const { cookie } = await signup();
  db.sql.prepare("UPDATE users SET pending_session = ?").run(ID);
  stripeReply = { body: { id: ID, status: "open", payment_status: "unpaid", metadata: { product: "vroomillion_unlimited", user_id: userId() } } };
  for (let i = 0; i < 5; i++) await worker.fetch(get("me", { cookie }), env());
  assert.equal(stripeCalls.length, 1);
  db.sql.prepare("UPDATE users SET pending_checked_at = ?").run(Date.now() - 61000);
  await worker.fetch(get("me", { cookie }), env());
  assert.equal(stripeCalls.length, 2);
});

test("/verify is rate limited", async () => {
  const res = await worker.fetch(get("verify?session_id=" + ID), env({ PAY_LIMITER: { limit: async () => ({ success: false }) } }));
  assert.equal(res.status, 429);
  assert.equal(stripeCalls.length, 0);
});

test("a database from before recovery codes gets the new columns", async () => {
  db.sql.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, pw_hash TEXT NOT NULL, pw_salt TEXT NOT NULL,
    pw_iter INTEGER NOT NULL, unlimited INTEGER NOT NULL DEFAULT 0, pending_session TEXT, paid_session TEXT, created_at INTEGER NOT NULL)`);
  const { res, body } = await signup();
  assert.equal(res.status, 201);
  assert.ok(body.recoveryCode);
  const cols = db.sql.prepare("PRAGMA table_info(users)").all().map((c) => c.name);
  assert.ok(cols.includes("recovery_hash") && cols.includes("pending_checked_at"));
});

test("checkout requires ticking the no-refunds box and records when it was ticked", async () => {
  const { cookie } = await signup();
  for (const body of [null, {}, { acceptNoRefunds: "yes" }, { acceptNoRefunds: false }]) {
    const res = await worker.fetch(post("checkout", body, { cookie }), env());
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal(stripeCalls.length, 0);
  stripeReply = { body: { id: ID, url: "https://checkout.stripe.com/c/pay/" + ID } };
  const before = Date.now();
  assert.equal((await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie }), env())).status, 200);
  const at = Date.parse(new URLSearchParams(stripeCalls[0].init.body).get("metadata[no_refund_accepted_at]"));
  assert.ok(at >= before - 1000 && at <= Date.now() + 1000);
});

// ---------- live answer check ----------
import { handleCheck, checkQuery, cleanAnswer } from "../src/check.js";

const wd = (rows) => async (_url, init) => {
  wd.last = decodeURIComponent(String(init.body).slice(6));
  return new Response(JSON.stringify({ results: { bindings: rows.map(([l, n]) => ({ l: { value: l }, n: { value: String(n) } })) } }), { status: 200 });
};
const ask = (body, fetchImpl) => handleCheck(new Request("https://x/api/vroomillion/check", { method: "POST", body: JSON.stringify(body) }), {}, fetchImpl);

test("live check accepts a real thing of the right kind (mayochup is a condiment)", async () => {
  const res = await ask({ prompt: "Name a sauce or condiment", answer: "Mayochup" }, wd([["mayochup", 0]]));
  const j = await res.json();
  assert.equal(j.found, true);
  assert.equal(j.label, "mayochup");
  assert.equal(j.n, 0);
  assert.ok(Array.isArray(j.tiers));
  assert.ok(wd.last.includes('mwapi:search "Mayochup"'), "searches Wikidata for the answer");
  assert.ok(wd.last.includes("FILTER EXISTS"), "and checks it's the right kind of thing");
});

test("live check says no when nothing of that kind is found, and for unknown prompts or junk", async () => {
  assert.equal((await (await ask({ prompt: "Name a sauce or condiment", answer: "banana" }, wd([]))).json()).found, false);
  let called = false;
  const spy = async () => { called = true; return new Response("{}"); };
  assert.equal((await (await ask({ prompt: "Name a made-up thing", answer: "mayochup" }, spy)).json()).found, false);
  assert.equal((await (await ask({ prompt: "Name a sauce or condiment", answer: "ab" }, spy)).json()).found, false);
  assert.equal(called, false, "no lookup for unknown prompts or too-short answers");
  assert.equal((await (await ask({ prompt: "Name a toy", answer: "dildo" }, spy)).json()).found, false, "blocked words never count");
});

test("live check escapes the answer safely inside the query", () => {
  const q = checkQuery("?i wdt:P31 wd:Q1.", cleanAnswer('mayo" } ; DROP <x> # \\'));
  assert.ok(!q.includes('mayo" }'), "a quote can't end the search string");
  assert.equal(cleanAnswer("  Mayo<script>chup  "), "Mayo script chup");
});

test("a failed lookup doesn't count as a no forever", async () => {
  const res = await ask({ prompt: "Name a sauce or condiment", answer: "mayochup" }, async () => new Response("down", { status: 503 }));
  assert.equal(res.status, 502);
});

test("live check retries once when Wikidata times out, and exact checks search wider", async () => {
  let calls = 0;
  const flaky = async (url, init) => {
    calls++;
    if (calls === 1) throw new Error("timeout");
    return wd([["stag beetle", 40]])(url, init);
  };
  const j = await (await ask({ prompt: "Name an insect", answer: "stag beetle" }, flaky)).json();
  assert.equal(calls, 2);
  assert.equal(j.found, true);
  assert.ok(checkQuery("?i wdt:P31 wd:Q1.", "firefly", true).includes('mwapi:limit "20"'));
  assert.ok(checkQuery("?i wdt:P31 wd:Q1.", "firefly").includes('mwapi:limit "7"'));
});

// ---------- admin ----------
const adminEnv = () => env({ ADMIN_EMAILS: "Boss@Example.com, other@example.com", ADMINS_PROVEN_BEFORE: "2100-01-01T00:00:00Z" });

test("admins: a listed address only counts for an account made before the cutoff, or one proven by Google/Apple", async () => {
  const { isAdmin } = await import("../src/accounts.js");
  const e = { ADMIN_EMAILS: "boss@example.com", ADMINS_PROVEN_BEFORE: "2026-11-26T18:00:00Z" };
  const before = Date.parse("2026-11-20T00:00:00Z"), after = Date.parse("2026-12-01T00:00:00Z");
  assert.equal(isAdmin({ email: "boss@example.com", created_at: before }, e), true);
  assert.equal(isAdmin({ email: "boss@example.com", created_at: after }, e), false); // someone signed up with it later
  assert.equal(isAdmin({ email: "boss@example.com", created_at: after, google_sub: "g-1" }, e), true); // proven by Google
  assert.equal(isAdmin({ email: "someone@example.com", created_at: before }, e), false);
});

test("admins always have Unlimited, and only they can use the admin API", async () => {
  const boss = await signup("boss@example.com");
  const player = await signup("racer@example.com");
  const me = await (await worker.fetch(get("me", { cookie: boss.cookie }), adminEnv())).json();
  assert.equal(me.unlimited, true);
  assert.equal(me.admin, true);
  const asPlayer = await worker.fetch(post("admin", { action: "stats" }, { cookie: player.cookie }), adminEnv());
  assert.equal(asPlayer.status, 404, "players can't see the admin API");
  const loggedOut = await worker.fetch(post("admin", { action: "stats" }), adminEnv());
  assert.equal(loggedOut.status, 404);
  const fromElsewhere = await worker.fetch(post("admin", { action: "stats" }, { cookie: boss.cookie, origin: "https://evil.example" }), adminEnv());
  assert.equal(fromElsewhere.status, 403);
  const checkout = await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie: boss.cookie }), adminEnv());
  assert.equal(checkout.status, 409, "admins don't need to buy");
});

test("admins grant and remove Unlimited, give free races back, and see stats", async () => {
  const boss = await signup("boss@example.com");
  await signup("racer@example.com");
  const call = async (body) => worker.fetch(post("admin", body, { cookie: boss.cookie }), adminEnv());
  assert.equal((await (await call({ action: "lookup", email: "racer@example.com" })).json()).unlimited, false);
  assert.equal((await (await call({ action: "set-unlimited", email: "racer@example.com", unlimited: true })).json()).unlimited, true);
  assert.equal(db.sql.prepare("SELECT unlimited FROM users WHERE email = 'racer@example.com'").get().unlimited, 1);
  assert.equal((await (await call({ action: "set-unlimited", email: "racer@example.com", unlimited: false })).json()).unlimited, false);
  const reset = await (await call({ action: "reset-free", email: "racer@example.com" })).json();
  assert.ok(reset.freeResetAt > 0);
  db.sql.prepare("UPDATE users SET unl_races = 12, seen_prompts = '[\"F:a\"]' WHERE email = 'racer@example.com'").run();
  const restart = await (await call({ action: "reset-races", email: "racer@example.com" })).json();
  assert.equal(restart.races, 0, "Unlimited races start over at RACE #1");
  const row = db.sql.prepare("SELECT unl_races, seen_prompts, unl_reset_at FROM users WHERE email = 'racer@example.com'").get();
  assert.equal(row.seen_prompts, "[]");
  assert.ok(row.unl_reset_at > 0);
  assert.equal((await call({ action: "lookup", email: "nobody@example.com" })).status, 404);

  for (const kind of ["solo-classic", "solo-classic", "versus"]) await worker.fetch(post("race-start", { kind }), adminEnv());
  assert.equal((await worker.fetch(post("race-start", { kind: "bogus" }), adminEnv())).status, 400);
  const stats = await (await call({ action: "stats" })).json();
  assert.equal(stats.users, 2);
  assert.equal(stats.races[0]["solo-classic"], 2);
  assert.equal(stats.races[0].versus, 1);
  assert.equal(stats.races[0].total, 3);
  assert.equal(stats.races.length, 14);
});

// ---------- the buying funnel: anonymous counts of the offer, the paywall and checkout ----------

test("offer events are counted per day with nothing about who, and the admin overview shows them", async () => {
  const boss = await signup("boss@example.com");
  const count = async (event, headers = {}) => worker.fetch(post("offer-event", { event }, headers), adminEnv());
  for (const e of ["offer-shown", "offer-shown", "offer-shown", "paywall-open", "paywall-open", "checkout-start"]) assert.equal((await count(e)).status, 200, e);
  // only the three known events, only from the site, only POST
  assert.equal((await count("bogus")).status, 400);
  assert.equal((await count("race-start")).status, 400);
  assert.equal((await count("offer-shown", { origin: "https://evil.example" })).status, 403);
  assert.equal((await worker.fetch(get("offer-event"), adminEnv())).status, 405);
  // nothing identifying is stored: just a day, an event and a count
  const cols = db.sql.prepare("PRAGMA table_info(offer_counts)").all().map((c) => c.name);
  assert.deepEqual(cols.sort(), ["day", "event", "n"]);
  const stats = await (await worker.fetch(post("admin", { action: "overview" }, { cookie: boss.cookie }), adminEnv())).json();
  assert.equal(stats.offers.length, 14);
  assert.equal(stats.offers[0]["offer-shown"], 3);
  assert.equal(stats.offers[0]["paywall-open"], 2);
  assert.equal(stats.offers[0]["checkout-start"], 1);
  assert.equal(stats.offers[1]["offer-shown"], 0, "yesterday had none");
  assert.equal(stats.offers[0].day, stats.races[0].day, "newest first, like the race counts");
});

test("offer events are rate limited per player like race starts", async () => {
  const fire = () => worker.fetch(post("offer-event", { event: "paywall-open" }, { "cf-connecting-ip": "203.0.113.9" }), adminEnv());
  assert.equal((await fire()).status, 200);
  let last;
  for (let i = 0; i < 70; i++) last = await fire();
  assert.equal(last.status, 429, "past 60 a minute from one address");
  const other = await worker.fetch(post("offer-event", { event: "paywall-open" }, { "cf-connecting-ip": "203.0.113.10" }), adminEnv());
  assert.equal(other.status, 200, "another address is unaffected");
});

// ---------- seen prompts ----------

test("seen prompts are kept on the account and follow it to other devices", async () => {
  const { cookie } = await signup();
  const seen = async (body, c = cookie) => { const r = await worker.fetch(post("seen", body, { cookie: c }), env()); return { status: r.status, body: await r.json() }; };
  assert.deepEqual((await seen({})).body.seen, [], "nothing seen yet");
  assert.deepEqual((await seen({ add: ["Name a fruit", "Name a dog breed"] })).body.seen, ["Name a fruit", "Name a dog breed"]);
  assert.deepEqual((await seen({ add: ["Name a fruit", "Name a pet"] })).body.seen, ["Name a fruit", "Name a dog breed", "Name a pet"], "no duplicates");
  // another device: log in again and read the same list
  const login = await worker.fetch(post("login", { email: "racer@example.com", password: "hunter2hunter2" }), env());
  assert.deepEqual((await seen({}, cookieOf(login))).body.seen, ["Name a fruit", "Name a dog breed", "Name a pet"]);
  assert.deepEqual((await seen({ remove: ["Name a dog breed"] })).body.seen, ["Name a fruit", "Name a pet"], "start over removes");
  // junk is ignored, not stored
  assert.deepEqual((await seen({ add: [42, "", "x".repeat(500), { a: 1 }] })).body.seen, ["Name a fruit", "Name a pet"]);
});

test("seen prompts need an account and a request from the site", async () => {
  const { cookie } = await signup();
  assert.equal((await worker.fetch(post("seen", { add: ["Name a fruit"] }), env())).status, 401, "no account: the device keeps its own list");
  assert.equal((await worker.fetch(post("seen", { add: ["Name a fruit"] }, { cookie, origin: "https://evil.test" }), env())).status, 403);
  assert.equal((await worker.fetch(get("seen", { cookie }), env())).status, 405);
  const other = await signup("other@example.com");
  await worker.fetch(post("seen", { add: ["Name a fruit"] }, { cookie }), env());
  const r = await worker.fetch(post("seen", {}, { cookie: other.cookie }), env());
  assert.deepEqual((await r.json()).seen, [], "each account has its own list");
});

test("Unlimited race numbers are counted on the account", async () => {
  const { cookie } = await signup();
  const call = async (body) => (await (await worker.fetch(post("seen", body, { cookie }), env())).json()).races;
  assert.equal(await call({}), 0);
  assert.equal(await call({ race: true }), 1);
  assert.equal(await call({ race: true, add: ["Name a fruit"] }), 2);
  assert.equal(await call({ racesAtLeast: 10 }), 10, "a device that already ran 10 races carries its count up");
  assert.equal(await call({ racesAtLeast: 3 }), 10, "never goes down");
  assert.equal(await call({ race: "yes" }), 10, "junk is ignored");
});

// ---------- daily races ----------

test("daily scores make a leaderboard of nicknames (never emails), one score per race, and a streak", async () => {
  const a = await signup("a@example.com"), b = await signup("b@example.com"), c = await signup("c@example.com"), d = await signup("d@example.com");
  const send = (ck, body) => worker.fetch(post("daily", body, { cookie: ck }), env());
  // a race to the finish line (2,400 m at x1): fewest prompts first, then the clock, then DNFs by distance
  const six = { race: 1, prompts: 6, ms: 100000, finished: true, metres: 2440, tiers: [3, 3, 3, 3, 3, 2] };
  let r = await send(a.cookie, six);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json().then((j) => [j.rank, j.streak]), [1, 1]);
  assert.equal((await (await send(a.cookie, { ...six, prompts: 3, tiers: [5, 5, 5], metres: 3000 })).json()).prompts, 6, "the first score counts");
  r = await send(b.cookie, { race: 1, prompts: 5, ms: 150000, finished: true, metres: 2480, tiers: [4, 4, 3, 3, 1] });
  assert.equal((await r.json()).rank, 1, "five prompts beats six, however long it took");
  await send(c.cookie, { ...six, ms: 90000 });
  await send(d.cookie, { race: 1, prompts: 12, ms: 170000, finished: false, metres: 1700, tiers: [3, 3, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0] });
  assert.equal((await worker.fetch(post("nickname", { nickname: "Speedy Gonzo" }, { cookie: b.cookie }), env())).status, 200);
  assert.equal((await worker.fetch(post("nickname", { nickname: "speedy gonzo" }, { cookie: a.cookie }), env())).status, 409, "names are unique");
  assert.equal((await worker.fetch(post("nickname", { nickname: "x" }, { cookie: a.cookie }), env())).status, 400);
  assert.equal((await worker.fetch(post("nickname", { nickname: "big shit" }, { cookie: a.cookie }), env())).status, 400, "nothing rude");
  const board = await (await worker.fetch(get("daily-board?race=1", { cookie: a.cookie }), env())).json();
  assert.equal(board.players, 4);
  assert.deepEqual(board.top.map((t) => [t.prompts, t.ms, t.finished]), [[5, 150000, true], [6, 90000, true], [6, 100000, true], [12, 170000, false]]);
  assert.equal(board.top[0].name, "Speedy Gonzo");
  assert.equal(board.top[3].metres, 1700);
  assert.match(board.top[1].name, /^RACER /);
  assert.ok(!JSON.stringify(board).includes("@"), "no emails on the board");
  assert.deepEqual([board.me.rank, board.me.prompts, board.me.ms], [3, 6, 100000]);
  assert.equal((await (await worker.fetch(get("daily-board?race=2"), env())).json()).top.length, 0);
});

test("scores sent before the finish line rank after every new result, furthest first", async () => {
  const a = await signup("a@example.com"), b = await signup("b@example.com"), c = await signup("c@example.com");
  const send = (ck, body) => worker.fetch(post("daily", body, { cookie: ck }), env());
  await send(c.cookie, { race: 1, prompts: 12, ms: 170000, finished: false, metres: 1700, tiers: [3, 3, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0] });
  // two old-style scores from earlier the same day (distance only), the shorter one sent first
  const day = new Date().toISOString().slice(0, 10);
  db.sql.prepare("INSERT INTO daily_scores (day, race, user_id, metres, at) VALUES (?, 1, ?, 11879, 1)").run(day, userId("a@example.com"));
  db.sql.prepare("INSERT INTO daily_scores (day, race, user_id, metres, at) VALUES (?, 1, ?, 15120, 2)").run(day, userId("b@example.com"));
  const board = await (await worker.fetch(get("daily-board?race=1", { cookie: a.cookie }), env())).json();
  assert.deepEqual(board.top.map((t) => t.metres), [1700, 15120, 11879]);
  assert.equal(board.me.rank, 3);
});

test("the curve's field: every counted score in one race, no names, your own result marked, old scores left out", async () => {
  const a = await signup("a@example.com"), b = await signup("b@example.com"), c = await signup("c@example.com"), d = await signup("d@example.com");
  const send = (ck, body) => worker.fetch(post("daily", body, { cookie: ck }), env());
  const curve = async (q = "race=1", headers = {}) => (await worker.fetch(get("daily-curve?" + q, headers), env())).json();
  const six = { race: 1, prompts: 6, ms: 102000, finished: true, metres: 2440, tiers: [3, 3, 3, 3, 3, 2] };
  // nobody yet
  assert.deepEqual(await curve(), { day: new Date().toISOString().slice(0, 10), race: 1, players: 0, counts: {}, me: null });
  const first = await (await send(a.cookie, six)).json();
  assert.equal(first.score, 861, "the score comes back with the rank");
  await send(b.cookie, six); // the same result: a tie
  await send(c.cookie, { race: 1, prompts: 12, ms: 170000, finished: false, metres: 1700, tiers: [3, 3, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0] });
  await send(d.cookie, { ...six, race: 2 }); // another race: its own field
  let field = await curve("race=1", { cookie: a.cookie });
  assert.deepEqual(field.counts, { 861: 2, 354: 1 });
  assert.equal(field.players, 3);
  assert.deepEqual([field.me.score, field.me.prompts, field.me.finished], [861, 6, true], "your own counted result");
  assert.ok(!JSON.stringify(field).match(/@|RACER|nickname|user/i), "scores only: no names, no ids");
  assert.deepEqual((await curve("race=2")).counts, { 861: 1 });
  assert.equal((await curve("race=1")).me, null, "a guest has no result of their own");

  // a player who repeats the race: the first result counts, once, and that's the one marked
  const again = await (await send(a.cookie, { ...six, prompts: 3, tiers: [5, 5, 5], metres: 3000 })).json();
  assert.equal(again.score, 861);
  field = await curve("race=1", { cookie: a.cookie });
  assert.equal(field.players, 3);
  assert.equal(field.me.score, 861);

  // scores from before the finish line have no SCORE and aren't counted; a row saved before the score column
  // existed gets its score when the field is next read
  const day = new Date().toISOString().slice(0, 10);
  const e = await signup("e@example.com"), f = await signup("f@example.com");
  db.sql.prepare("INSERT INTO daily_scores (day, race, user_id, metres, at) VALUES (?, 1, ?, 11879, 1)").run(day, userId("e@example.com"));
  db.sql.prepare("INSERT INTO daily_scores (day, race, user_id, metres, at, prompts, ms, finished, rank_key) VALUES (?, 1, ?, 2400, 2, 5, 60000, 1, 5060000)").run(day, userId("f@example.com"));
  field = await curve("race=1", { cookie: e.cookie });
  assert.equal(field.players, 4, "the old distance-only score isn't counted");
  assert.equal(field.counts[875 + 17], 1, "5 prompts in 1:00: 500 + 200 + 175 + 16.7 = 892");
  assert.equal(field.me, null, "and has no result of its own to mark");
  assert.equal(db.sql.prepare("SELECT score FROM daily_scores WHERE user_id = ?").get(userId("f@example.com")).score, 892, "filled in once");

  // the leaderboard carries each score too (null for the old kind)
  const board = await (await worker.fetch(get("daily-board?race=1", { cookie: a.cookie }), env())).json();
  assert.ok(board.top.some((t) => t.score === 861) && board.top.some((t) => t.score === null));
  void f;
});

test("the curve's field: another day is another race, and bad questions get the plain answer", async () => {
  const a = await signup("a@example.com");
  await worker.fetch(post("daily", { race: 1, prompts: 6, ms: 102000, finished: true, metres: 2440, tiers: [3, 3, 3, 3, 3, 2] }, { cookie: a.cookie }), env());
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const curve = async (q) => (await worker.fetch(get("daily-curve?" + q), env())).json();
  assert.equal((await curve("race=1&day=" + yesterday)).players, 0, "yesterday's field is its own");
  assert.equal((await curve("race=1&day=" + yesterday)).day, yesterday);
  assert.equal((await curve("race=1&day=1999-01-01")).day, today, "a day too far back means today");
  assert.equal((await curve("race=1&day=2999-01-01")).day, today, "and so does one in the future");
  assert.equal((await curve("race=1&day=nope")).day, today);
  assert.equal((await curve("race=9")).players, 1, "an unknown race is race 1, like the leaderboard");
  assert.equal((await worker.fetch(post("daily-curve", {}), env())).status, 405);
  assert.deepEqual((await (await worker.fetch(get("daily-curve?race=1"), { ...env(), DB: undefined })).json()).counts, {}, "no database: an empty field");
});

test("the board and the curve keep everyone's field for a while, and your own new result is still in it", async () => {
  // a stand-in for the data centre's cache (caches.default): what was put is what comes back
  const kept = new Map();
  globalThis.caches = { default: {
    match: async (req) => (kept.has(req.url) ? new Response(kept.get(req.url)) : undefined),
    put: async (req, res) => { kept.set(req.url, await res.text()); },
  } };
  try {
    const a = await signup("a@example.com"), b = await signup("b@example.com");
    const six = { race: 1, prompts: 6, ms: 102000, finished: true, metres: 2440, tiers: [3, 3, 3, 3, 3, 2] };
    const curve = async (ck) => (await worker.fetch(get("daily-curve?race=1", ck ? { cookie: ck } : {}), env())).json();
    const board = async (ck) => (await worker.fetch(get("daily-board?race=1", ck ? { cookie: ck } : {}), env())).json();
    await worker.fetch(post("daily", six, { cookie: a.cookie }), env());
    assert.equal((await curve()).players, 1);
    assert.equal((await board()).players, 1);
    await new Promise((r) => setTimeout(r, 5)); // b's result comes after the kept copies
    await worker.fetch(post("daily", { ...six, ms: 90000 }, { cookie: b.cookie }), env());
    assert.equal((await curve()).players, 1, "a guest sees the kept field");
    const mine = await curve(b.cookie);
    assert.equal(mine.players, 2, "your own new result is counted in");
    assert.equal(mine.counts[mine.me.score] >= 1, true);
    const top = await board(b.cookie);
    assert.equal(top.players, 2);
    assert.equal(top.me.rank, 1, "your rank is worked out fresh");
    assert.equal((await curve(a.cookie)).players, 1, "an older result is already in the kept field");
  } finally { delete globalThis.caches; }
});

test("daily scores refuse impossible results, the old kind of score, guests and other sites", async () => {
  const { cookie } = await signup();
  const send = (body, h = {}) => worker.fetch(post("daily", body, { cookie, ...h }), env());
  const ok = { race: 1, prompts: 6, ms: 100000, finished: true, metres: 2440, tiers: [3, 3, 3, 3, 3, 2] };
  assert.equal((await send({ race: 1, metres: 100, tiers: [1, 1, 1, 1, 1, 1, 1] })).status, 400, "the old distance-only score");
  assert.equal((await send({ ...ok, metres: 5000 })).status, 400, "further than those answers go at x1");
  assert.equal((await send({ ...ok, prompts: 5 })).status, 400, "a tier for every prompt");
  assert.equal((await send({ ...ok, prompts: 13, tiers: Array(13).fill(1), metres: 1560, finished: false })).status, 400, "twelve prompts at most");
  assert.equal((await send({ ...ok, ms: 180001 })).status, 400, "the clock is 3:00");
  assert.equal((await send({ ...ok, finished: false })).status, 400, "past 2,400 m is a finish");
  assert.equal((await send({ ...ok, race: 3 })).status, 400);
  assert.equal((await worker.fetch(post("daily", ok), env())).status, 401);
  assert.equal((await send(ok, { origin: "https://evil.test" })).status, 403);
  assert.equal((await send(ok)).status, 200);
});

// ---------- device save backup ----------

test("device progress is backed up under an anonymous cookie and comes back", async () => {
  const save = { cash: 12345, owned: ["rustbucket", "wrangler"], car: "wrangler", passport: { beach: 3100 } };
  let r = await worker.fetch(get("device-save"), env());
  assert.deepEqual(await r.json(), { save: null }, "nothing saved yet");
  r = await worker.fetch(post("device-save", { save }), env());
  assert.equal(r.status, 200);
  const cookie = cookieOf(r);
  assert.match(cookie, /^vroom_device=[a-f0-9]{32}$/);
  assert.match(r.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax; Max-Age=34560000/);
  r = await worker.fetch(get("device-save", { cookie }), env());
  assert.deepEqual((await r.json()).save, save, "the same device gets its progress back");
  r = await worker.fetch(post("device-save", { save: { ...save, cash: 99 } }, { cookie }), env());
  assert.equal(cookieOf(r), cookie, "same device, same ID");
  assert.equal((await (await worker.fetch(get("device-save", { cookie }), env())).json()).save.cash, 99);
  assert.deepEqual(await (await worker.fetch(get("device-save", { cookie: "vroom_device=" + "0".repeat(32) }), env())).json(), { save: null }, "another device's ID finds nothing");
});

test("device saves refuse junk, huge saves and other sites", async () => {
  assert.equal((await worker.fetch(post("device-save", { save: { cash: 5 } }), env())).status, 400, "not a save");
  assert.equal((await worker.fetch(post("device-save", { save: [1, 2] }), env())).status, 400);
  assert.equal((await worker.fetch(post("device-save", { save: { owned: ["x"], pad: "x".repeat(130000) } }), env())).status, 400, "too big is dropped");
  assert.equal((await worker.fetch(post("device-save", { save: { owned: ["x"] } }, { origin: "https://evil.test" }), env())).status, 403);
});

test("account progress: only for logged-in players, stored without the prompt history", async () => {
  assert.equal((await worker.fetch(get("progress"), env())).status, 401);
  const { cookie } = await signup("saver@example.com");
  assert.equal((await (await worker.fetch(get("progress", { cookie }), env())).json()).save, null);
  const save = { cash: 500, owned: ["rustbucket", "minivan"], races: 4, passport: { town: 900 }, seen: ["a"], acctSeen: { list: ["b"] } };
  assert.equal((await worker.fetch(post("progress", { save }, { cookie }), env())).status, 200);
  const back = (await (await worker.fetch(get("progress", { cookie }), env())).json()).save;
  assert.deepEqual(back, { cash: 500, owned: ["rustbucket", "minivan"], races: 4, passport: { town: 900 } });
  assert.equal((await worker.fetch(post("progress", { save: { cash: 1 } }, { cookie }), env())).status, 400);
  assert.equal((await worker.fetch(post("progress", { save }, { cookie, origin: "https://evil.test" }), env())).status, 403);
});

// ---------- the bigger admin screen ----------

test("round stats count plays, stalls, tiers and accepted answers, never free text", async () => {
  const send = (rounds) => worker.fetch(post("round-stats", { rounds }), env());
  assert.equal((await send([{ prompt: "Name a fruit", answer: "Apple", tier: 1 }, { prompt: "Name a fruit", answer: "my phone number 555", tier: 0 }, { prompt: "Name a fruit", answer: "Durian", tier: 3 }])).status, 200);
  const s = db.sql.prepare("SELECT * FROM prompt_stats WHERE prompt = 'Name a fruit'").get();
  assert.deepEqual([s.plays, s.stalls, s.t1, s.t3], [3, 1, 1, 1]);
  const answers = db.sql.prepare("SELECT answer FROM answer_stats ORDER BY answer").all().map((r) => r.answer);
  assert.deepEqual(answers, ["apple", "durian"], "a stalled (unaccepted) answer is never stored");
  assert.equal((await send([])).status, 400);
  assert.equal((await worker.fetch(post("round-stats", { rounds: [{ prompt: "x", tier: 1 }] }, { origin: "https://evil.test" }), env())).status, 403);
});

test("players can report an answer, and admins work through the reports", async () => {
  assert.equal((await worker.fetch(post("report", { prompt: "Name a fruit", answer: "durian", tier: 4, reason: "too-rare", note: "everyone knows durian" }), env())).status, 200);
  assert.equal((await worker.fetch(post("report", { prompt: "Name a fruit", answer: "x", tier: 1, reason: "made-up" }), env())).status, 400);
  const boss = await signup("boss@example.com");
  const call = async (body) => (await worker.fetch(post("admin", body, { cookie: boss.cookie }), adminEnv())).json();
  const open = await call({ action: "reports" });
  assert.equal(open.reports.length, 1);
  assert.equal(open.reports[0].note, "everyone knows durian");
  await call({ action: "resolve-report", id: open.reports[0].id, status: "fixed" });
  assert.equal((await call({ action: "reports" })).reports.length, 0);
  assert.equal((await call({ action: "reports", status: "fixed" })).reports.length, 1);
});

test("admin overview, player list, daily moderation, announcement and deleting a player", async () => {
  const boss = await signup("boss@example.com");
  const racer = await signup("racer@example.com");
  const call = async (body) => (await worker.fetch(post("admin", body, { cookie: boss.cookie }), adminEnv())).json();
  db.sql.prepare("UPDATE users SET paid_session = 'cs_x', paid_at = ?, unlimited = 1 WHERE email = 'racer@example.com'").run(Date.now());
  const o = await call({ action: "overview" });
  assert.equal(o.money.allTime, 5);
  assert.equal(o.money.today, 5);
  assert.equal(o.signups.length, 14);
  assert.equal(o.signups.at(-1).n, 2, "two sign-ups today");
  const list = await call({ action: "players" });
  assert.equal(list.total, 2);
  assert.equal((await call({ action: "players", q: "racer" })).players[0].email, "racer@example.com");
  // filters (with counts for every chip), sorts, page size and the CSV export
  assert.equal(list.counts.all, 2);
  assert.equal(list.counts.paid, 1);
  assert.equal(list.counts.admin, 1);
  const paidOnly = await call({ action: "players", filter: "paid" });
  assert.deepEqual(paidOnly.players.map((p) => p.email), ["racer@example.com"]);
  assert.equal(paidOnly.players[0].status, "paid");
  assert.equal((await call({ action: "players", filter: "admin" })).players[0].status, "admin");
  assert.deepEqual((await call({ action: "players", sort: "email" })).players.map((p) => p.email), ["boss@example.com", "racer@example.com"]);
  assert.equal((await call({ action: "players", limit: 25, offset: 1 })).players.length, 1);
  assert.equal((await call({ action: "players", filter: "nope", sort: "drop table" })).total, 2, "unknown filters and sorts fall back");
  assert.ok(!("progress" in list.players[0]), "the list doesn't carry the big columns");
  db.sql.prepare("UPDATE users SET nickname = '=HYPERLINK(1)' WHERE email = 'racer@example.com'").run();
  const csvRes = await worker.fetch(post("admin", { action: "players-csv", filter: "paid" }, { cookie: boss.cookie }), adminEnv());
  assert.match(csvRes.headers.get("content-type"), /text\/csv/);
  const csv = (await csvRes.text()).trim().split("\n");
  assert.equal(csv.length, 2, "header + the one paid player");
  assert.match(csv[1], /^racer@example\.com,"'=HYPERLINK\(1\)",paid,/, "formulas are defused");
  db.sql.prepare("UPDATE users SET nickname = NULL WHERE email = 'racer@example.com'").run();
  // leaderboard moderation
  await worker.fetch(post("daily", { race: 1, prompts: 5, ms: 60000, finished: true, metres: 2400, tiers: [3, 3, 3, 3, 3] }, { cookie: racer.cookie }), env());
  await worker.fetch(post("nickname", { nickname: "Sneaky Pete" }, { cookie: racer.cookie }), env());
  let daily = await call({ action: "daily" });
  assert.equal(daily.races[0].players, 1);
  assert.equal(daily.races[0].scores[0].nickname, "Sneaky Pete");
  assert.deepEqual([daily.races[0].scores[0].prompts, daily.races[0].scores[0].ms, daily.races[0].scores[0].finished], [5, 60000, true]);
  await call({ action: "reset-nickname", email: "racer@example.com" });
  await call({ action: "remove-score", email: "racer@example.com", race: 1, day: daily.day });
  daily = await call({ action: "daily" });
  assert.equal(daily.races[0].players, 0);
  assert.equal(db.sql.prepare("SELECT nickname FROM users WHERE email = 'racer@example.com'").get().nickname, null);
  // announcement shows in /config for everyone
  await call({ action: "set-announcement", text: "New prompts this weekend!" });
  assert.equal((await (await worker.fetch(get("config"), env())).json()).announcement, "New prompts this weekend!");
  await call({ action: "set-announcement", text: "" });
  assert.equal((await (await worker.fetch(get("config"), env())).json()).announcement, null);
  // deleting needs the email typed again, and never an admin
  assert.ok((await call({ action: "delete-player", email: "racer@example.com", confirm: "nope@example.com" })).error);
  assert.ok((await call({ action: "delete-player", email: "boss@example.com", confirm: "boss@example.com" })).error);
  assert.equal((await call({ action: "delete-player", email: "racer@example.com", confirm: "racer@example.com" })).deleted, "racer@example.com");
  assert.equal(db.sql.prepare("SELECT COUNT(*) AS n FROM users WHERE email = 'racer@example.com'").get().n, 0);
  // and none of it for a normal player
  assert.equal((await worker.fetch(post("admin", { action: "overview" }, { cookie: (await signup("x@example.com")).cookie }), adminEnv())).status, 404);
});

// ---------- online 1v1 ----------

test("online FENDER BENDER: whoever says an answer first keeps it, the other gets half", async () => {
  const prompts = Array.from({ length: 12 }, (_, i) => "Name " + "abcdefghijkl"[i]);
  const on = async (body) => (await worker.fetch(post("online", body), env())).json();
  const host = await signup("first@example.com");
  db.sql.prepare("UPDATE users SET unlimited = 1, created_at = 0 WHERE email = 'first@example.com'").run();
  const room = await (await worker.fetch(post("online", { action: "create", deck: "classic", name: "A", prompts }, { cookie: host.cookie }), env())).json();
  const g = await on({ action: "join", code: room.code, name: "B" });
  await on({ action: "start", code: room.code, token: room.token });
  // round 0: the guest says durian first, then the host says it too
  assert.equal((await on({ action: "answer", code: room.code, token: g.token, round: 0, tier: 4, answer: "Durian", key: "durian", ms: 5000 })).half, false);
  assert.equal((await on({ action: "answer", code: room.code, token: room.token, round: 0, tier: 4, answer: "durian", key: "durian", ms: 9000 })).half, true, "second to say it");
  // round 1: different answers
  assert.equal((await on({ action: "answer", code: room.code, token: room.token, round: 1, tier: 2, answer: "kiwi", key: "kiwi", ms: 15000 })).half, false);
  assert.equal((await on({ action: "answer", code: room.code, token: g.token, round: 1, tier: 3, answer: "lychee", key: "lychee", ms: 11000 })).half, false);
  // a stall never bumps
  await on({ action: "answer", code: room.code, token: room.token, round: 2, tier: 0, answer: "SKIPPED", key: "", ms: 16000 });
  assert.equal((await on({ action: "answer", code: room.code, token: g.token, round: 2, tier: 0, answer: "SKIPPED", key: "", ms: 12000 })).half, false);
  const st = await on({ action: "state", code: room.code, token: g.token });
  assert.deepEqual(st.results.map((x) => [x.seat, x.round, x.half]), [[1, 0, false], [0, 0, true], [0, 1, false], [1, 1, false], [0, 2, false], [1, 2, false]]);
});

test("online 1v1: an Unlimited host makes a room, a friend joins without an account, they swap results", async () => {
  const prompts = ["Name a fruit", "Name a dog breed", "Name a country", "Name a colour", "Name a sport", "Name a car brand", "Name a bird",
    "Name a vegetable", "Name a cheese", "Name a planet", "Name a tree", "Name a fish"];
  const on = (body, h = {}) => worker.fetch(post("online", body, h), env());
  const host = await signup("host@example.com");
  db.sql.prepare("UPDATE users SET created_at = 0 WHERE email = 'host@example.com'").run(); // past the free first day
  // needs Unlimited to create
  let r = await on({ action: "create", deck: "classic", name: "Hosty", prompts }, { cookie: host.cookie });
  assert.equal(r.status, 402);
  db.sql.prepare("UPDATE users SET unlimited = 1 WHERE email = 'host@example.com'").run();
  assert.equal((await on({ action: "create", deck: "classic", name: "Hosty", prompts: prompts.slice(0, 7) }, { cookie: host.cookie })).status, 400, "seven prompts is the old race");
  assert.equal((await on({ action: "create", prompts })).status, 401, "no account, no room");
  r = await on({ action: "create", deck: "car", name: "Hosty", car: "chiron", power: 4.1, prompts }, { cookie: host.cookie });
  const room = await r.json();
  assert.match(room.code, /^[A-HJ-NP-Z2-9]{6}$/);
  // the friend: no cookie at all
  const g = await (await on({ action: "join", code: room.code.toLowerCase(), name: "Pal", car: "rustbucket", power: 1 })).json();
  assert.equal(g.seat, 1);
  assert.equal((await on({ action: "join", code: room.code, name: "Third" })).status, 409, "two players only");
  let st = await (await on({ action: "state", code: room.code, token: g.token })).json();
  assert.deepEqual(st.prompts, prompts);
  assert.equal(st.deck, "car");
  assert.deepEqual(st.players.map((p) => p.name), ["Hosty", "Pal"]);
  assert.equal((await on({ action: "start", code: room.code, token: g.token })).status, 403, "only the host starts");
  st = await (await on({ action: "start", code: room.code, token: room.token })).json();
  assert.equal(st.status, "racing");
  assert.ok(st.startAt > st.now);
  await on({ action: "answer", code: room.code, token: room.token, round: 0, tier: 4, answer: "durian", ms: 12345 });
  await on({ action: "answer", code: room.code, token: g.token, round: 0, tier: 1, answer: "apple" });
  await on({ action: "answer", code: room.code, token: g.token, round: 0, tier: 5, answer: "changed my mind" });
  st = await (await on({ action: "state", code: room.code, token: g.token })).json();
  assert.deepEqual(st.results.map((x) => [x.seat, x.tier, x.answer, x.nitro]), [[0, 4, "durian", undefined], [1, 1, "apple", undefined]], "first answer per round counts");
  assert.deepEqual(st.results.map((x) => x.ms), [12345, 0], "each racer's race clock so far (for the tiebreak)");
  assert.equal((await on({ action: "state", code: room.code, token: "0".repeat(32) })).status, 403);
  assert.equal((await on({ action: "state", code: "ZZZZZZ", token: g.token })).status, 404);
  // rematch: the friend asks, the host makes the new room, the friend's game finds it in the old one
  assert.equal((await (await on({ action: "rematch", code: room.code, token: g.token })).json()).next, null);
  st = await (await on({ action: "state", code: room.code, token: room.token })).json();
  assert.equal(st.rematchAsk, true);
  assert.equal((await on({ action: "create", prompts, from: room.code, fromToken: g.token }, { cookie: host.cookie })).status, 404, "only the host makes the rematch");
  const again = await (await on({ action: "create", deck: "car", name: "Hosty", prompts, from: room.code, fromToken: room.token }, { cookie: host.cookie })).json();
  assert.notEqual(again.code, room.code);
  assert.equal((await on({ action: "create", prompts, from: room.code, fromToken: room.token }, { cookie: host.cookie })).status, 409, "one rematch per race");
  st = await (await on({ action: "state", code: room.code, token: g.token })).json();
  assert.equal(st.next, again.code);
  assert.equal((await on({ action: "join", code: st.next, name: "Pal" })).status, 200);
});

test("online 1v1 rules: CRAZY MODE and EQUAL CARS are set by the host and seen by both", async () => {
  const on = (body, h = {}) => worker.fetch(post("online", body, h), env());
  const host = await signup("host3@example.com");
  db.sql.prepare("UPDATE users SET unlimited = 1 WHERE email = 'host3@example.com'").run();
  const plain = await (await on({ action: "create", deck: "classic", name: "H", prompts: [] }, { cookie: host.cookie })).json();
  let st = await (await on({ action: "state", code: plain.code, token: plain.token })).json();
  assert.equal(st.crazy, false);
  assert.equal(st.equalCars, false);
  const room = await (await on({ action: "create", deck: "classic", name: "H", prompts: [], crazy: true, equalCars: true }, { cookie: host.cookie })).json();
  const g = await (await on({ action: "join", code: room.code, name: "G" })).json();
  st = await (await on({ action: "state", code: room.code, token: g.token })).json();
  assert.equal(st.crazy, true);
  assert.equal(st.equalCars, true);
});

test("online 1v1, new prompt system: no prompts at create, the friend's history goes to the host, prompts come with start", async () => {
  const on = (body, h = {}) => worker.fetch(post("online", body, h), env());
  const host = await signup("host2@example.com");
  db.sql.prepare("UPDATE users SET unlimited = 1 WHERE email = 'host2@example.com'").run();
  const room = await (await on({ action: "create", deck: "classic", name: "H", prompts: [] }, { cookie: host.cookie })).json();
  const g = await (await on({ action: "join", code: room.code, name: "G", seen: ["F:fruit/fruit", "F:dog/dog"] })).json();
  let st = await (await on({ action: "state", code: room.code, token: room.token })).json();
  assert.deepEqual(st.guestSeen, ["F:fruit/fruit", "F:dog/dog"]);
  assert.equal((await (await on({ action: "state", code: room.code, token: g.token })).json()).guestSeen, undefined, "only the host sees it");
  assert.equal((await on({ action: "start", code: room.code, token: room.token })).status, 400, "start needs the prompts");
  const prompts = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"].map((x) => "Name " + x);
  st = await (await on({ action: "start", code: room.code, token: room.token, prompts })).json();
  assert.deepEqual(st.prompts, prompts);
  assert.equal(st.status, "racing");
});

// ---------- Continue with Google / Apple ----------
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const idToken = (claims) => `${b64u({ alg: "RS256" })}.${b64u(claims)}.sig`;
const GOOGLE = { GOOGLE_CLIENT_ID: "gid.apps", GOOGLE_CLIENT_SECRET: "gsecret", SITE_URL: "https://game.test" };
async function startSignIn(p, e) {
  const res = await worker.fetch(get("oauth-" + p), e);
  assert.equal(res.status, 302);
  const loc = new URL(res.headers.get("location"));
  const [, state, nonce] = res.headers.get("set-cookie").match(/vroom_oauth=([a-f0-9]+)\.([a-f0-9]+)/);
  assert.equal(loc.searchParams.get("state"), state);
  assert.equal(loc.searchParams.get("nonce"), nonce);
  return { loc, state, nonce, cookie: `vroom_oauth=${state}.${nonce}` };
}

test("sign in with Google: makes a password-less account, logs in, and links an existing email", async () => {
  assert.deepEqual((await (await worker.fetch(get("config"), env())).json()).signIn, { google: false, apple: false });
  assert.equal((await (await worker.fetch(get("config"), env(GOOGLE))).json()).signIn.google, true);
  const s = await startSignIn("google", env(GOOGLE));
  assert.equal(s.loc.origin, "https://accounts.google.com");
  assert.equal(s.loc.searchParams.get("redirect_uri"), "https://game.test/api/vroomillion/oauth-google-cb");
  const claims = { iss: "https://accounts.google.com", aud: "gid.apps", sub: "g-123", email: "New@Example.com", email_verified: true, nonce: s.nonce, exp: Date.now() / 1000 + 600 };
  stripeReply = (url, init) => {
    assert.equal(url, "https://oauth2.googleapis.com/token");
    assert.match(String(init.body), /client_secret=gsecret/);
    return { body: { id_token: idToken(claims) } };
  };
  const cb = await worker.fetch(get(`oauth-google-cb?code=abc&state=${s.state}`, { cookie: s.cookie }), env(GOOGLE));
  assert.equal(cb.status, 303);
  assert.equal(cb.headers.get("location"), "https://game.test/vroomillion/#signed-in");
  const session = cb.headers.getSetCookie().find((c) => c.startsWith("vr_session="))?.split(";")[0];
  assert.ok(session, "logged in");
  const me = await (await worker.fetch(get("me", { cookie: session }), env(GOOGLE))).json();
  assert.equal(me.email, "new@example.com");
  assert.equal(me.hasPassword, false);
  // no password to log in with, no recovery code; delete needs DELETE typed
  assert.equal((await worker.fetch(post("login", { email: "new@example.com", password: "whateverwhatever" }), env(GOOGLE))).status, 401);
  assert.equal((await worker.fetch(post("delete-account", { confirm: "nope" }, { cookie: session }), env(GOOGLE))).status, 401);

  // an existing password account with the same verified email is the same player
  const squatter = await signup("racer@example.com");
  const s2 = await startSignIn("google", env(GOOGLE));
  stripeReply = { body: { id_token: idToken({ ...claims, sub: "g-456", email: "racer@example.com", nonce: s2.nonce }) } };
  const cb2 = await worker.fetch(get(`oauth-google-cb?code=abc&state=${s2.state}`, { cookie: s2.cookie }), env(GOOGLE));
  assert.equal(cb2.headers.get("location"), "https://game.test/vroomillion/#signed-in");
  assert.equal(db.sql.prepare("SELECT google_sub FROM users WHERE email = 'racer@example.com'").get().google_sub, "g-456");
  // whoever made that password account may not own the email: the verified owner takes it over, so the old
  // password stops working and the devices signed in with it are signed out
  const row = db.sql.prepare("SELECT id, pw_hash, recovery_hash FROM users WHERE email = 'racer@example.com'").get();
  assert.equal(row.pw_hash, "");
  assert.equal(row.recovery_hash, null);
  assert.equal((await worker.fetch(post("login", { email: "racer@example.com", password: "hunter2hunter2" }), env(GOOGLE))).status, 401);
  assert.equal((await worker.fetch(get("me", { cookie: squatter.cookie }), env(GOOGLE))).status, 401);
  assert.equal(db.sql.prepare("SELECT COUNT(*) n FROM users").get().n, 2);
  assert.equal((await worker.fetch(post("delete-account", { confirm: "delete" }, { cookie: session }), env(GOOGLE))).status, 200);
});

test("Google sign-in refuses a wrong state, a token for another app, an unverified email or a replayed nonce", async () => {
  const s = await startSignIn("google", env(GOOGLE));
  const good = { iss: "https://accounts.google.com", aud: "gid.apps", sub: "g-1", email: "a@example.com", email_verified: true, nonce: s.nonce, exp: Date.now() / 1000 + 600 };
  const tryWith = async (claims, state = s.state, cookie = s.cookie) => {
    stripeReply = { body: { id_token: idToken(claims) } };
    const r = await worker.fetch(get(`oauth-google-cb?code=abc&state=${state}`, { cookie }), env(GOOGLE));
    return r.headers.get("location");
  };
  assert.match(await tryWith(good, "0000"), /signin-error/);
  assert.match(await tryWith(good, s.state, ""), /signin-error/);
  assert.match(await tryWith({ ...good, aud: "someone-else" }), /signin-error/);
  assert.match(await tryWith({ ...good, nonce: "abcd" }), /signin-error/);
  assert.match(await tryWith({ ...good, email_verified: false }), /verified/);
  assert.match(await tryWith({ ...good, exp: 1 }), /signin-error/);
  assert.equal(db.sql.prepare("SELECT name FROM sqlite_master WHERE name = 'users'").get() && db.sql.prepare("SELECT COUNT(*) n FROM users").get().n || 0, 0);
  // switched off without its settings
  assert.match((await worker.fetch(get("oauth-google"), env())).headers.get("location"), /signin-error/);
});

test("sign in with Apple: signed client secret, form_post callback", async () => {
  const { privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey("pkcs8", privateKey)).toString("base64")}\n-----END PRIVATE KEY-----`;
  const APPLE = { APPLE_CLIENT_ID: "com.vroom.web", APPLE_TEAM_ID: "TEAM123", APPLE_KEY_ID: "KEY123", APPLE_PRIVATE_KEY: pem, SITE_URL: "https://game.test" };
  const s = await startSignIn("apple", env(APPLE));
  assert.equal(s.loc.searchParams.get("response_mode"), "form_post");
  let secret;
  stripeReply = (url, init) => {
    secret = new URLSearchParams(String(init.body)).get("client_secret");
    return { body: { id_token: idToken({ iss: "https://appleid.apple.com", aud: "com.vroom.web", sub: "a-1", email: "x@privaterelay.appleid.com", email_verified: "true", nonce: s.nonce, exp: Date.now() / 1000 + 600 }) } };
  };
  const cb = await worker.fetch(new Request(BASE + "oauth-apple-cb", {
    method: "POST", body: `code=abc&state=${s.state}`,
    headers: { origin: "https://appleid.apple.com", "content-type": "application/x-www-form-urlencoded", cookie: s.cookie },
  }), env(APPLE));
  assert.equal(cb.headers.get("location"), "https://game.test/vroomillion/#signed-in");
  const [head, body] = secret.split(".").slice(0, 2).map((p) => JSON.parse(Buffer.from(p, "base64url").toString()));
  assert.deepEqual([head.alg, head.kid, body.iss, body.sub, body.aud], ["ES256", "KEY123", "TEAM123", "com.vroom.web", "https://appleid.apple.com"]);
  assert.equal(db.sql.prepare("SELECT apple_sub FROM users").get().apple_sub, "a-1");
});

test("admins can gift DEAN'S MAZZY, and take it back; nobody else can", async () => {
  const boss = await signup("boss@example.com");
  const { cookie } = await signup("dean@example.com");
  const call = async (body, c = boss.cookie, e = adminEnv()) => worker.fetch(post("admin", body, { cookie: c }), e);
  assert.equal((await call({ action: "gift-car", email: "dean@example.com", car: "mazzy", give: true }, cookie)).status, 404, "not for players");
  assert.equal((await call({ action: "gift-car", email: "dean@example.com", car: "golden", give: true })).status, 400, "only gift-only cars");
  const out = await (await call({ action: "gift-car", email: "dean@example.com", car: "mazzy", give: true })).json();
  assert.deepEqual(out.gifts, ["mazzy"]);
  assert.deepEqual((await (await worker.fetch(get("me", { cookie }), adminEnv())).json()).gifts, ["mazzy"]);
  await call({ action: "gift-car", email: "dean@example.com", car: "mazzy", give: false });
  assert.deepEqual((await (await worker.fetch(get("me", { cookie }), adminEnv())).json()).gifts, []);
});

test("admins choose who races gift cars uncapped on tracks; nobody else can", async () => {
  const boss = await signup("boss@example.com");
  const { cookie } = await signup("amelia@example.com");
  const call = async (body, c = boss.cookie, e = adminEnv()) => worker.fetch(post("admin", body, { cookie: c }), e);
  const me = async () => (await worker.fetch(get("me", { cookie }), adminEnv())).json();
  assert.equal((await me()).uncapped, false, "capped by default");
  assert.equal((await call({ action: "set-uncapped", email: "amelia@example.com", uncapped: true }, cookie)).status, 404, "not for players");
  assert.equal((await call({ action: "set-uncapped", email: "amelia@example.com", uncapped: "yes" })).status, 400);
  const out = await (await call({ action: "set-uncapped", email: "amelia@example.com", uncapped: true })).json();
  assert.equal(out.uncapped, true);
  assert.equal((await (await call({ action: "lookup", email: "amelia@example.com" })).json()).uncapped, true);
  assert.equal((await me()).uncapped, true);
  await call({ action: "set-uncapped", email: "amelia@example.com", uncapped: false });
  assert.equal((await me()).uncapped, false);
});

// ---------- premium cars ----------
test("premium cars: only today's car, right price, kept on the account once Stripe says it's paid", async () => {
  const { premiumOn, PREMIUM_CARS } = await import("../src/premium.js");
  const today = premiumOn();
  const other = PREMIUM_CARS.find((c) => c.id !== today.id && c.id !== premiumOn(Date.now() - 86400000).id);
  assert.equal((await worker.fetch(post("car-checkout", { car: today.id, acceptNoRefunds: true }), env())).status, 401, "needs an account");
  const { cookie } = await signup("buyer@example.com");
  assert.equal((await worker.fetch(post("car-checkout", { car: other.id, acceptNoRefunds: true }, { cookie }), env())).status, 400, "not in the dealership today");
  assert.equal((await worker.fetch(post("car-checkout", { car: today.id }, { cookie }), env())).status, 400, "must accept no refunds");
  stripeReply = { body: { id: "cs_test_car1234567890", url: "https://checkout.stripe.com/c/pay/x" } };
  const r = await worker.fetch(post("car-checkout", { car: today.id, acceptNoRefunds: true }, { cookie }), env());
  assert.equal(r.status, 200);
  const sent = new URLSearchParams(String(stripeCalls.at(-1).init.body));
  assert.equal(sent.get("line_items[0][price_data][unit_amount]"), String(today.cents));
  assert.ok(today.cents <= 500, "never more than $5");
  assert.equal(sent.get("metadata[car_id]"), today.id);
  const uid = userId("buyer@example.com");
  // a forged or underpaid session gives nothing
  stripeReply = { body: { payment_status: "paid", amount_total: 1, metadata: { product: "vroomillion_car", car_id: today.id, user_id: uid } } };
  assert.equal((await (await worker.fetch(get("car-verify?session_id=cs_test_car1234567890"), env())).json()).paid, false);
  stripeReply = { body: { payment_status: "paid", amount_total: today.cents, metadata: { product: "vroomillion_car", car_id: today.id, user_id: uid } } };
  const v = await (await worker.fetch(get("car-verify?session_id=cs_test_car1234567890"), env())).json();
  assert.deepEqual(v, { paid: true, car: today.id });
  assert.deepEqual((await (await worker.fetch(get("me", { cookie }), env())).json()).cars, [today.id]);
  assert.equal((await worker.fetch(post("car-checkout", { car: today.id, acceptNoRefunds: true }, { cookie }), env())).status, 409, "already owned");
});

// ---------- themed game modes ----------
test("game modes: $5 one-time, kept on the account once Stripe says it's paid; admins have them all", async () => {
  assert.equal((await worker.fetch(post("mode-checkout", { mode: "geo", acceptNoRefunds: true }), env())).status, 401, "needs an account");
  const { cookie } = await signup("traveller@example.com");
  assert.equal((await worker.fetch(post("mode-checkout", { mode: "nope", acceptNoRefunds: true }, { cookie }), env())).status, 400, "unknown mode");
  assert.equal((await worker.fetch(post("mode-checkout", { mode: "geo" }, { cookie }), env())).status, 400, "must accept no refunds");
  stripeReply = { body: { id: "cs_test_mode1234567890", url: "https://checkout.stripe.com/c/pay/m" } };
  const r = await worker.fetch(post("mode-checkout", { mode: "geo", acceptNoRefunds: true }, { cookie }), env());
  assert.equal(r.status, 200);
  const sent = new URLSearchParams(String(stripeCalls.at(-1).init.body));
  assert.equal(sent.get("line_items[0][price_data][unit_amount]"), "500");
  assert.equal(sent.get("metadata[mode_id]"), "geo");
  const uid = userId("traveller@example.com");
  // a forged or underpaid session gives nothing
  stripeReply = { body: { payment_status: "paid", amount_total: 100, metadata: { product: "vroomillion_mode", mode_id: "geo", user_id: uid } } };
  assert.equal((await (await worker.fetch(get("mode-verify?session_id=cs_test_mode1234567890"), env())).json()).paid, false);
  stripeReply = { body: { payment_status: "paid", amount_total: 500, metadata: { product: "vroomillion_car", mode_id: "geo", user_id: uid } } };
  assert.equal((await (await worker.fetch(get("mode-verify?session_id=cs_test_mode1234567890"), env())).json()).paid, false, "a car receipt isn't a mode");
  stripeReply = { body: { payment_status: "paid", amount_total: 500, metadata: { product: "vroomillion_mode", mode_id: "geo", user_id: uid } } };
  assert.deepEqual(await (await worker.fetch(get("mode-verify?session_id=cs_test_mode1234567890"), env())).json(), { paid: true, mode: "geo" });
  assert.deepEqual((await (await worker.fetch(get("me", { cookie }), env())).json()).modes, ["geo"]);
  assert.equal((await worker.fetch(post("mode-checkout", { mode: "geo", acceptNoRefunds: true }, { cookie }), env())).status, 409, "already owned");
  const boss = await signup("other@example.com");
  assert.equal((await worker.fetch(post("mode-checkout", { mode: "geo", acceptNoRefunds: true }, { cookie: boss.cookie }), adminEnv())).status, 409, "admins don't pay");
});

test("premium cars: the server's list, prices and daily rotation match the game's", async () => {
  const { PREMIUM_CARS, premiumOn } = await import("../src/premium.js");
  const { PREMIUM, premiumFor } = await import("../public/vroomillion/js/cars.js");
  assert.deepEqual(PREMIUM_CARS.map((c) => [c.id, c.name, c.cents]), PREMIUM.map((c) => [c.id, c.name, c.premium]));
  for (const day of ["2026-11-22", "2026-11-23", "2027-03-01"]) assert.equal(premiumOn(Date.parse(day + "T12:00:00Z")).id, premiumFor(day).id, day);
});

test("new accounts get Unlimited free for their first 24 hours, checked on the server", async () => {
  const { cookie } = await signup("fresh@example.com");
  let me = await (await worker.fetch(get("me", { cookie }), env())).json();
  assert.equal(me.unlimited, true);
  assert.ok(me.trialEndsAt > Date.now());
  // they can still buy Unlimited to keep it
  stripeReply = { body: { id: "cs_test_trial1234567890", url: "https://checkout.stripe.com/c/pay/x" } };
  assert.equal((await worker.fetch(post("checkout", { acceptNoRefunds: true }, { cookie }), env())).status, 200);
  // a day and a bit later it's over
  db.sql.prepare("UPDATE users SET created_at = ? WHERE email = 'fresh@example.com'").run(Date.now() - 25 * 3600000);
  me = await (await worker.fetch(get("me", { cookie }), env())).json();
  assert.equal(me.unlimited, false);
  assert.equal(me.trialEndsAt, null);
  // a paid account never shows a trial
  db.sql.prepare("UPDATE users SET unlimited = 1, created_at = ? WHERE email = 'fresh@example.com'").run(Date.now());
  me = await (await worker.fetch(get("me", { cookie }), env())).json();
  assert.equal(me.unlimited, true);
  assert.equal(me.trialEndsAt, null);
});

test("the free first day is a launch offer: accounts made after it ends don't get it", async () => {
  const later = env({ TRIAL_OFFER_ENDS: "2020-01-01T00:00:00Z" });
  const res = await worker.fetch(post("signup", { email: "late@example.com", password: "hunter2hunter2" }), later);
  const body = await res.json();
  assert.equal(body.unlimited, false);
  assert.equal(body.trialEndsAt, null);
  const cookie = cookieOf(res);
  assert.equal((await (await worker.fetch(get("me", { cookie }), later)).json()).unlimited, false);
  assert.equal((await (await worker.fetch(get("config"), later)).json()).trialOffer, false);
  assert.equal((await (await worker.fetch(get("config"), env())).json()).trialOffer, true);
});

// ---------- refunds and chargebacks take back what was bought ----------
test("refund sweep: a full refund takes Unlimited back, a partial one doesn't, a chargeback takes a mode back, once", async () => {
  const { sweepRefunds } = await import("../src/refunds.js");
  await signup("refund@example.com");
  const id = userId("refund@example.com");
  db.sql.prepare("UPDATE users SET unlimited = 1, paid_session = 'cs_live_paid0001', modes = '[\"geo\",\"film\"]' WHERE id = ?").run(id);
  const sessions = {
    pi_full: { id: "cs_live_paid0001", amount_total: 500, metadata: { product: "vroomillion_unlimited", user_id: id } },
    pi_part: { id: "cs_live_other001", amount_total: 500, metadata: { product: "vroomillion_unlimited", user_id: id } },
    pi_mode: { id: "cs_live_mode0001", amount_total: 500, metadata: { product: "vroomillion_mode", mode_id: "geo", user_id: id } },
  };
  let refunded = { pi_full: 500, pi_part: 200 };
  stripeReply = (url) => {
    if (url.includes("/v1/refunds")) return { body: { data: [{ payment_intent: "pi_full", status: "succeeded" }, { payment_intent: "pi_part", status: "succeeded" }], has_more: false } };
    if (url.includes("/v1/disputes")) return { body: { data: [{ payment_intent: "pi_mode" }], has_more: false } };
    const pi = (url.match(/(pi_[a-z]+)/) || [])[1];
    if (url.includes("checkout/sessions")) return { body: { data: [sessions[pi]] } };
    if (url.includes("payment_intents")) return { body: { latest_charge: { amount_refunded: refunded[pi] || 0 } } };
    return { body: {} };
  };
  const e = env({ STRIPE_SECRET_KEY: "sk_test_x" });
  const first = await sweepRefunds(e);
  const u = db.sql.prepare("SELECT unlimited, modes FROM users WHERE id = ?").get(id);
  assert.equal(u.unlimited, 0); // the full refund
  assert.deepEqual(JSON.parse(u.modes), ["film"]); // the chargeback took WORLD TOUR back, BOX OFFICE stays
  assert.equal(first.revoked, 2); // the partial refund didn't count
  // the same refunds again: nothing more happens
  db.sql.prepare("UPDATE users SET unlimited = 1 WHERE id = ?").run(id);
  assert.equal((await sweepRefunds(e)).revoked, 0);
  assert.equal(db.sql.prepare("SELECT unlimited FROM users WHERE id = ?").get(id).unlimited, 1);
});

test("free trial races are remembered on the server: on the account and in a cookie, so clearing storage doesn't bring one back", async () => {
  const { cookie } = await signup("trial@example.com");
  const used = await worker.fetch(post("trial", { mode: "geo" }, { cookie }), env());
  assert.deepEqual((await used.json()).used, ["geo"]);
  const jar = used.headers.get("set-cookie").match(/vroom_trials=[a-z,]*/)[0];
  // the account knows, on any browser
  assert.deepEqual((await (await worker.fetch(get("me", { cookie }), env())).json()).trials, ["geo"]);
  // a logged-out browser with the cookie knows too
  assert.deepEqual((await (await worker.fetch(get("trial", { cookie: jar }), env())).json()).used, ["geo"]);
  assert.equal((await worker.fetch(post("trial", { mode: "nope" }, { cookie }), env())).status, 400);
});

test("WORD PLAY: a free account gets exactly one race, claimed on the server; Unlimited and the launch-day trial never use it up", async () => {
  const { cookie } = await signup("words@example.com");
  const id = userId("words@example.com");
  db.sql.prepare("UPDATE users SET created_at = 0 WHERE id = ?").run(id); // past the launch-day Unlimited: a plain free player
  const claim = (c) => worker.fetch(post("trial", { mode: "words" }, c ? { cookie: c } : {}), env());
  // logged out: the free race belongs to an account, so there's nothing to claim
  assert.equal((await claim()).status, 401);
  // the first claim is granted and recorded on the account...
  const first = await claim(cookie);
  assert.equal(first.status, 200);
  assert.deepEqual((await first.json()).used, ["words"]);
  assert.deepEqual(JSON.parse(db.sql.prepare("SELECT trials FROM users WHERE id = ?").get(id).trials), ["words"]);
  // ...and the second is refused, on this device, another device (no cookie), or after clearing everything but the login
  const jar = first.headers.get("set-cookie").match(/vroom_trials=[a-z,]*/)[0];
  for (const c of [cookie, cookie + "; " + jar]) {
    const again = await claim(c);
    assert.equal(again.status, 409);
    assert.equal((await again.json()).granted, false);
  }
  assert.deepEqual((await (await worker.fetch(get("me", { cookie }), env())).json()).trials, ["words"]);
  // a second account in a browser that kept the cookie can't use it either
  const other = await signup("words2@example.com");
  db.sql.prepare("UPDATE users SET created_at = 0 WHERE email = 'words2@example.com'").run();
  assert.equal((await claim(other.cookie + "; " + jar)).status, 409);
  // two devices claiming at the same moment: only one wins
  const racer = await signup("words3@example.com");
  db.sql.prepare("UPDATE users SET created_at = 0 WHERE email = 'words3@example.com'").run();
  const both = await Promise.all([claim(racer.cookie), claim(racer.cookie)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  // Unlimited (paid) is never used up
  const payer = await signup("words4@example.com");
  db.sql.prepare("UPDATE users SET unlimited = 1, created_at = 0 WHERE email = 'words4@example.com'").run();
  for (let k = 0; k < 2; k++) assert.equal((await (await claim(payer.cookie)).json()).granted, true);
  assert.equal(db.sql.prepare("SELECT trials FROM users WHERE email = 'words4@example.com'").get().trials, null);
  // so is the launch-day Unlimited of a brand-new account
  const fresh = await signup("words5@example.com");
  assert.equal((await (await claim(fresh.cookie)).json()).unlimited, true);
});


// ---------- MISSED answers: logged without a player ID, approved on the admin screen ----------
test("a turned-away answer is counted, and once approved it counts for that prompt at the chosen tier", async () => {
  const q = "Name a sound in the city";
  for (let k = 0; k < 2; k++) assert.equal((await worker.fetch(post("missed", { prompt: q, answer: "Jackhammer!" }), env())).status, 200);
  await worker.fetch(post("missed", { prompt: q, answer: "shit" }), env()); // rude: never stored
  await worker.fetch(post("missed", { prompt: q, answer: "zz" }), env()); // too short
  const rows = db.sql.prepare("SELECT prompt, answer, n FROM missed").all();
  assert.deepEqual(rows.map((r) => [r.answer, r.n]), [["jackhammer", 2]]);
  const before = await (await worker.fetch(post("check", { prompt: q, answer: "jackhammer" }), env())).json();
  assert.equal(before.found, false);

  await signup("boss@example.com");
  const boss = await worker.fetch(post("login", { email: "boss@example.com", password: "hunter2hunter2" }), adminEnv());
  const cookie = cookieOf(boss);
  const list = await (await worker.fetch(post("admin", { action: "missed" }, { cookie }), adminEnv())).json();
  assert.deepEqual(list.missed.map((m) => [m.answer, m.n]), [["jackhammer", 2]]);
  assert.equal((await worker.fetch(post("admin", { action: "approve-answer", prompt: q, answer: "jackhammer", tier: 3 }, { cookie }), adminEnv())).status, 200);
  const after = await (await worker.fetch(post("check", { prompt: q, answer: "Jackhammer" }), env())).json();
  assert.deepEqual([after.found, after.label, after.tier], [true, "jackhammer", 3]);
  assert.equal(db.sql.prepare("SELECT status FROM missed").get().status, "approved");
  await worker.fetch(post("admin", { action: "unapprove", prompt: q, answer: "jackhammer" }, { cookie }), adminEnv());
  assert.equal((await (await worker.fetch(post("check", { prompt: q, answer: "jackhammer" }), env())).json()).found, false);
});

test("THE CROWD: a prompt's top answers as a share of its plays, once it's been played enough", async () => {
  const q = "Name a fruit";
  const send = (answer, tier) => worker.fetch(post("round-stats", { rounds: [{ prompt: q, answer, tier }] }), env());
  for (let k = 0; k < 19; k++) await send(k < 10 ? "apple" : k < 15 ? "banana" : "durian", k < 15 ? 1 : 3);
  const early = await (await worker.fetch(get("crowd?prompt=" + encodeURIComponent(q) + "&answer=durian"), env())).json();
  assert.deepEqual(early.top, []); // 19 plays: not yet
  await send("", 0); // a stall counts as a play
  const d = await (await worker.fetch(get("crowd?prompt=" + encodeURIComponent(q) + "&answer=Durian"), env())).json();
  assert.equal(d.plays, 20);
  assert.deepEqual(d.top.map((t) => [t.answer, t.pct]), [["apple", 50], ["banana", 25], ["durian", 20]]);
  assert.equal(d.mine, 20);
  const none = await (await worker.fetch(get("crowd?prompt=" + encodeURIComponent(q) + "&answer=jabuticaba"), env())).json();
  assert.equal(none.mine, 0);
});

// ---------- friends ----------

test("friends: add by code, accept, see each other, remove", async () => {
  const a = await signup("ann@example.com"), b = await signup("bob@example.com");
  const call = async (who, body) => { const res = await worker.fetch(post("friends", body, { cookie: who.cookie }), env()); return { status: res.status, body: await res.json() }; };
  assert.equal((await worker.fetch(post("friends", { action: "list" }), env())).status, 401, "logged in only");
  assert.equal((await worker.fetch(post("friends", { action: "list" }, { cookie: a.cookie, origin: "https://evil.test" }), env())).status, 403, "other sites can't call it");
  const la = (await call(a, { action: "list" })).body, lb = (await call(b, { action: "list" })).body;
  assert.match(la.code, /^[A-HJKMNP-Z2-9]{8}$/);
  assert.equal(la.link, "https://vroomillion.com/vroomillion/?friend=" + la.code);
  assert.equal((await call(a, { action: "list" })).body.code, la.code, "the code stays the same");
  assert.equal((await call(a, { action: "add", code: la.code })).status, 400, "not yourself");
  assert.equal((await call(a, { action: "add", code: "ZZZZZZZZ" })).status, 404);
  assert.equal((await call(a, { action: "add", code: "nope" })).status, 400);

  const sent = await call(a, { action: "add", code: lb.code.slice(0, 4).toLowerCase() + "-" + lb.code.slice(4) });
  assert.equal(sent.status, 200, "dashes and lower case are fine");
  assert.equal(sent.body.outgoing.length, 1);
  const inbox = (await call(b, { action: "list" })).body;
  assert.equal(inbox.incoming.length, 1);
  assert.equal(inbox.incoming[0].code, la.code);
  assert.ok(!JSON.stringify(inbox).includes("ann@example.com"), "never an email");
  assert.ok(!JSON.stringify(inbox).includes(userId("ann@example.com")), "never an account id");

  const yes = await call(b, { action: "accept", code: la.code });
  assert.equal(yes.body.friends.length, 1);
  assert.deepEqual(yes.body.friends[0].daily, [null, null]);
  assert.equal((await call(a, { action: "list" })).body.friends[0].code, lb.code);

  // a friend's daily race shows up for the other
  db.sql.prepare("INSERT INTO daily_scores (day, race, user_id, metres, at, prompts, ms, finished, rank_key) VALUES (?, 1, ?, 2400, 1, 9, 120000, 1, 1)")
    .run(new Date().toISOString().slice(0, 10), userId("bob@example.com"));
  const seen = (await call(a, { action: "list" })).body.friends[0].daily[0];
  assert.equal(seen.finished, true);
  assert.equal(seen.prompts, 9);
  assert.ok(seen.score > 0);
  await call(b, { action: "remove", code: la.code });
  assert.equal((await call(a, { action: "list" })).body.friends.length, 0, "removed on both sides");
});

test("friends: asking someone who asked you makes you friends; a link works as the code", async () => {
  const a = await signup("ann@example.com"), b = await signup("bob@example.com");
  const call = async (who, body) => (await (await worker.fetch(post("friends", body, { cookie: who.cookie }), env())).json());
  const ca = (await call(a, { action: "list" })).code, cb = (await call(b, { action: "list" })).code;
  await call(a, { action: "add", code: cb });
  const both = await call(b, { action: "add", code: "https://vroomillion.com/vroomillion/?friend=" + ca });
  assert.equal(both.friends.length, 1);
  assert.equal(both.incoming.length, 0);
});

test("friends: blocking stops requests without telling, and a new code retires the old one", async () => {
  const a = await signup("ann@example.com"), b = await signup("bob@example.com");
  const call = async (who, body) => { const res = await worker.fetch(post("friends", body, { cookie: who.cookie }), env()); return { status: res.status, body: await res.json() }; };
  const ca = (await call(a, { action: "list" })).body.code, cb = (await call(b, { action: "list" })).body.code;
  await call(b, { action: "add", code: ca });
  const blocked = await call(a, { action: "block", code: cb });
  assert.equal(blocked.body.incoming.length, 0);
  assert.equal(blocked.body.blocked.length, 1);
  const again = await call(b, { action: "add", code: ca });
  assert.equal(again.status, 200, "looks sent");
  assert.equal((await call(a, { action: "list" })).body.incoming.length, 0, "but goes nowhere");
  assert.equal((await call(a, { action: "add", code: cb })).status, 409, "unblock first");
  await call(a, { action: "unblock", code: cb });
  assert.equal((await call(a, { action: "list" })).body.blocked.length, 0);

  const fresh = (await call(a, { action: "new-code" })).body.code;
  assert.notEqual(fresh, ca);
  assert.equal((await call(b, { action: "add", code: ca })).status, 404, "the old code is gone");
  assert.equal((await call(b, { action: "add", code: fresh })).status, 200);
});

test("friends: deleting an account takes its friendships with it", async () => {
  const a = await signup("ann@example.com"), b = await signup("bob@example.com");
  const call = async (who, body) => (await (await worker.fetch(post("friends", body, { cookie: who.cookie }), env())).json());
  const cb = (await call(b, { action: "list" })).code;
  await call(a, { action: "add", code: cb });
  await call(b, { action: "accept", code: (await call(a, { action: "list" })).code });
  assert.equal((await worker.fetch(post("delete-account", { password: "hunter2hunter2" }, { cookie: a.cookie }), env())).status, 200);
  assert.equal(db.sql.prepare("SELECT COUNT(*) AS n FROM friend_links").get().n, 0);
  assert.equal((await call(b, { action: "list" })).friends.length, 0);
});

test("friends: race invites go only to friends, only for your own waiting race", async () => {
  const a = await signup("ann@example.com"), b = await signup("bob@example.com"), c = await signup("cat@example.com");
  const call = async (who, body) => { const res = await worker.fetch(post("friends", body, { cookie: who.cookie }), env()); return { status: res.status, body: await res.json() }; };
  const online = async (who, body) => (await worker.fetch(post("online", body, who ? { cookie: who.cookie } : {}), env())).json();
  const ca = (await call(a, { action: "list" })).body.code, cb = (await call(b, { action: "list" })).body.code, cc = (await call(c, { action: "list" })).body.code;
  const room = await online(a, { action: "create", deck: "classic", name: "ANN", car: "rustbucket", power: 1, prompts: [] });
  assert.equal((await call(a, { action: "invite", code: cb, room: room.code, token: room.token })).status, 403, "not friends yet");
  await call(a, { action: "add", code: cb });
  await call(b, { action: "accept", code: ca });
  assert.equal((await call(a, { action: "invite", code: cb, room: room.code, token: "0".repeat(32) })).status, 404, "needs the host's token");
  const cRoom = await online(c, { action: "create", deck: "classic", name: "CAT", car: "rustbucket", power: 1, prompts: [] });
  assert.equal((await call(a, { action: "invite", code: cb, room: cRoom.code, token: room.token })).status, 404, "not someone else's race");
  assert.equal((await call(a, { action: "invite", code: cb, room: room.code, token: room.token })).status, 200);

  assert.deepEqual((await call(b, { action: "counts" })).body, { requests: 0, invites: 1 });
  const inv = (await call(b, { action: "list" })).body.invites;
  assert.equal(inv.length, 1);
  assert.equal(inv[0].room, room.code);
  assert.equal(inv[0].code, ca);
  assert.ok(!JSON.stringify(inv).includes(room.token), "never the host's token");
  assert.equal((await call(c, { action: "list" })).body.invites.length, 0, "only to that friend");

  // once someone joins, the invite is gone
  await online(null, { action: "join", code: room.code, name: "BOB", car: "rustbucket", power: 1 });
  assert.equal((await call(b, { action: "list" })).body.invites.length, 0);

  // dismissing, and removing a friend, clear invites
  const room2 = await online(a, { action: "create", deck: "classic", name: "ANN", car: "rustbucket", power: 1, prompts: [] });
  await call(a, { action: "invite", code: cb, room: room2.code, token: room2.token });
  assert.equal((await call(b, { action: "dismiss", code: ca })).body.invites.length, 0);
  await call(a, { action: "invite", code: cb, room: room2.code, token: room2.token });
  await call(a, { action: "uninvite", room: room2.code });
  assert.equal((await call(b, { action: "list" })).body.invites.length, 0, "the host left");
  await call(a, { action: "invite", code: cb, room: room2.code, token: room2.token });
  await call(b, { action: "remove", code: ca });
  assert.equal(db.sql.prepare("SELECT COUNT(*) AS n FROM friend_invites").get().n, 0);
});

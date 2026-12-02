import { handleCheckout, handleVerify, handleMe } from "./vroomillion.js";
import { handleCheck } from "./check.js";
import { handleAdmin, handleRaceStart, handleOfferEvent } from "./admin.js";
import { handleSeen } from "./seen.js";
import { handleDailyScore, handleDailyBoard, handleDailyCurve, handleNickname } from "./daily.js";
import { handleDeviceSave } from "./device.js";
import { handleProgress } from "./progress.js";
import { handleCarCheckout, handleCarVerify } from "./premium.js";
import { handleModeCheckout, handleModeVerify } from "./modes.js";
import { handleOAuthStart, handleOAuthCallback } from "./oauth.js";
import { handleRoundStats, handleReport, handleMissed, handleCrowd } from "./stats.js";
import { handleOnline } from "./online.js";
import { sweepRefunds } from "./refunds.js";
import { handleTrial } from "./trial.js";
import { handleFriends } from "./friends.js";
import { handleSignup, handleLogin, handleLogout, handleDeleteAccount, handleResetPassword, handleNewRecoveryCode, handleConfig, json } from "./accounts.js";

// API routes for VROOMILLION. Everything else is a static file from public/.
const ROUTES = {
  "/api/vroomillion/check": handleCheck,
  "/api/vroomillion/config": handleConfig,
  "/api/vroomillion/race-start": handleRaceStart,
  "/api/vroomillion/offer-event": handleOfferEvent,
  "/api/vroomillion/admin": handleAdmin,
  "/api/vroomillion/checkout": handleCheckout,
  "/api/vroomillion/verify": handleVerify,
  "/api/vroomillion/me": handleMe,
  "/api/vroomillion/seen": handleSeen,
  "/api/vroomillion/daily": handleDailyScore,
  "/api/vroomillion/daily-board": handleDailyBoard,
  "/api/vroomillion/daily-curve": handleDailyCurve,
  "/api/vroomillion/nickname": handleNickname,
  "/api/vroomillion/device-save": handleDeviceSave,
  "/api/vroomillion/progress": handleProgress,
  "/api/vroomillion/car-checkout": handleCarCheckout,
  "/api/vroomillion/car-verify": handleCarVerify,
  "/api/vroomillion/mode-checkout": handleModeCheckout,
  "/api/vroomillion/mode-verify": handleModeVerify,
  "/api/vroomillion/oauth-google": (r, e) => handleOAuthStart(r, e, "google"),
  "/api/vroomillion/oauth-google-cb": (r, e) => handleOAuthCallback(r, e, "google"),
  "/api/vroomillion/oauth-apple": (r, e) => handleOAuthStart(r, e, "apple"),
  "/api/vroomillion/oauth-apple-cb": (r, e) => handleOAuthCallback(r, e, "apple"),
  "/api/vroomillion/round-stats": handleRoundStats,
  "/api/vroomillion/report": handleReport,
  "/api/vroomillion/missed": handleMissed,
  "/api/vroomillion/crowd": handleCrowd,
  "/api/vroomillion/online": handleOnline,
  "/api/vroomillion/trial": handleTrial,
  "/api/vroomillion/friends": handleFriends,
  "/api/vroomillion/signup": handleSignup,
  "/api/vroomillion/login": handleLogin,
  "/api/vroomillion/logout": handleLogout,
  "/api/vroomillion/delete-account": handleDeleteAccount,
  "/api/vroomillion/reset-password": handleResetPassword,
  "/api/vroomillion/recovery-code": handleNewRecoveryCode,
};

export default {
  async fetch(request, env) {
    try {
      const { pathname } = new URL(request.url);
      if (!pathname.startsWith("/api/")) {
        return env.ASSETS ? env.ASSETS.fetch(request) : json({ error: "Not found" }, 404);
      }
      const handler = ROUTES[pathname];
      return handler ? await handler(request, env) : json({ error: "Not found" }, 404);
    } catch (e) {
      console.error("unhandled:", String(e?.message ?? e));
      return json({ error: "Something went wrong." }, 500);
    }
  },
  // every 30 minutes (wrangler cron): refunds and chargebacks take back what was bought (src/refunds.js)
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sweepRefunds(env).catch((e) => console.error("refund sweep:", String(e?.message ?? e))));
  },
};

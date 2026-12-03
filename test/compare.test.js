// The FREE vs UNLIMITED table is built from the game's own gating constants, not typed in twice; the funnel events
// still fire at the same three steps and are ones the server accepts.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DAILY_RACES, LOCKED_DECKS, TRIAL_DECKS, FREE_PLAY } from "../public/vroomillion/js/logic.js";

const main = fs.readFileSync(new URL("../public/vroomillion/js/main.js", import.meta.url), "utf8");
const OFFER_EVENTS = JSON.parse(fs.readFileSync(new URL("../src/admin.js", import.meta.url), "utf8").match(/const OFFER_EVENTS = (\[.*?\]);/)[1]); // (not exported: read from the source)
const body = (name) => main.slice(main.indexOf(`function ${name}(`), main.indexOf(`function ${name}(`) + 3000);

test("the comparison reads the gating constants", () => {
  const rows = body("compareRows");
  for (const c of ["DAILY_RACES", "LOCKED_DECKS", "TRIAL_DECKS", "THEMED"]) assert.ok(rows.includes(c), `compareRows uses ${c}`);
  // what the rows claim is what the constants say
  assert.equal(DAILY_RACES, 1);
  assert.deepEqual(LOCKED_DECKS, ["car", "hard"]); // GEARHEAD + HARD MODE: no free race
  assert.deepEqual(TRIAL_DECKS, ["words"]);        // WORD PLAY: one free race
  assert.equal(FREE_PLAY, false);
});

test("funnel events fire at the same steps, with names the server accepts", () => {
  const events = new Set([...main.matchAll(/countOffer\("([a-z-]+)"\)/g)].map((m) => m[1]));
  assert.deepEqual([...events].sort(), ["checkout-start", "offer-shown", "paywall-open"]);
  for (const e of events) assert.ok(OFFER_EVENTS.includes(e), e);
  // the comparison popup and the MODES link count nothing of their own: its button goes on to the paywall, which does
  assert.ok(!/function openCompare[\s\S]{0,1200}countOffer/.test(main.slice(main.indexOf("function openCompare"), main.indexOf("function openCompare") + 1200)));
});

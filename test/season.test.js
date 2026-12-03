// The CHRISTMAS LOOK: js/theme.js (the game) and js/season-boot.js (before the first paint) must always agree, a
// player's "off" lasts only for its own season, and when the season ends the evergreen look comes back by itself.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const classes = new Set(), dataset = {}, meta = { v: "", setAttribute(_, v) { this.v = v; } };
globalThis.document = { documentElement: { dataset }, body: { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) } }, querySelector: () => meta };
let fired = 0;
globalThis.window = { dispatchEvent: () => { fired++; } };
globalThis.CustomEvent = class { constructor(type) { this.type = type; } };
const theme = await import("../public/vroomillion/js/theme.js");
const bootSrc = fs.readFileSync(new URL("../public/vroomillion/js/season-boot.js", import.meta.url), "utf8");

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h);
const reset = (prefs = {}) => { mem.clear(); for (const [k, v] of Object.entries(prefs)) mem.set(k, v); classes.clear(); for (const k of Object.keys(dataset)) delete dataset[k]; fired = 0; };
// season-boot.js, run on its own with the given clock and storage
function boot(now) {
  const ds = {};
  const RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { super(...(a.length ? a : [now.getTime()])); } static now() { return now.getTime(); } }
  vm.runInNewContext(bootSrc, { Date: FakeDate, localStorage: globalThis.localStorage, document: { documentElement: { dataset: ds } } });
  return ds.season === "xmas";
}

const DAYS = [at(2026, 12, 3), at(2026, 12, 25), at(2027, 1, 1), at(2027, 1, 3), at(2027, 3, 10), at(2027, 11, 20), at(2027, 12, 5), at(2028, 1, 1), at(2028, 1, 15)];
const PREFS = [{}, { "vroom.season": "off" }, { "vroom.season": "off", "vroom.season-yr": "2026" }, { "vroom.season": "off", "vroom.season-yr": "2027" }, { "vroom.season": "on" }, { "vroom.season": "on", "vroom.season-yr": "2026" }];

test("season-boot.js and theme.js agree on every date and every stored choice", () => {
  for (const now of DAYS) for (const prefs of PREFS) {
    reset(prefs);
    assert.equal(boot(now), theme.xmasLookOn(now), `${now.toDateString()} ${JSON.stringify(prefs)}`);
  }
});

test("the look is on through the season and gone once it ends, whatever an old save holds", () => {
  reset();
  assert.equal(theme.xmasLookOn(at(2026, 12, 25)), true);
  assert.equal(theme.xmasLookOn(at(2027, 1, 3)), false, "after the event ends");
  reset({ "vroom.season": "on" }); // an older build's "on" must not keep Christmas up all year
  assert.equal(theme.xmasLookOn(at(2027, 3, 10)), false);
  assert.equal(boot(at(2027, 3, 10)), false);
  assert.equal(theme.xmasLookOn(at(2027, 12, 5)), true, "and next December it is back by itself");
});

test("switching the look off lasts for this season only", () => {
  reset({ "vroom.season": "off", "vroom.season-yr": "2026" });
  assert.equal(theme.xmasLookOn(at(2026, 12, 20)), false);
  assert.equal(theme.xmasLookOn(at(2027, 1, 1)), false, "January 1st is still the same season");
  assert.equal(theme.xmasLookOn(at(2027, 12, 5)), true, "next December starts fresh");
  assert.equal(theme.seasonYear(at(2027, 1, 1)), 2026);
});

test("toggling and the end of the season fully restore the evergreen look", () => {
  mock.timers.enable({ apis: ["Date"], now: at(2026, 12, 10).getTime() });
  try {
    reset();
    theme.applySeason();
    assert.equal(dataset.season, "xmas"); assert.ok(classes.has("xmas")); assert.equal(meta.v, "#06160d");
    theme.toggleXmasLook(); // switch off
    assert.equal(dataset.season, undefined); assert.ok(!classes.has("xmas")); assert.equal(meta.v, "#12082e");
    assert.equal(theme.xmasLookLabel(), "CHRISTMAS LOOK: OFF"); assert.equal(boot(new Date()), false);
    theme.toggleXmasLook(); // and on again
    assert.equal(dataset.season, "xmas"); assert.ok(classes.has("xmas"));
    // the page stays open past the end of the season: the look follows the clock
    fired = 0;
    mock.timers.setTime(at(2027, 1, 3).getTime());
    assert.equal(theme.syncSeason(), true);
    assert.equal(dataset.season, undefined); assert.ok(!classes.has("xmas")); assert.equal(meta.v, "#12082e"); assert.equal(fired, 1);
    assert.equal(theme.syncSeason(), false, "nothing more to do");
    // an older "off" with no stamp is stamped, so it ends with its own season
    reset({ "vroom.season": "off" });
    mock.timers.setTime(at(2026, 12, 11).getTime());
    theme.applySeason();
    assert.equal(mem.get("vroom.season-yr"), "2026");
  } finally { mock.timers.reset(); }
});

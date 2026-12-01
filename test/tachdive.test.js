import { test } from "node:test";
import assert from "node:assert/strict";
import { BAND_LO, BAND_W, bandLabels, needleTarget, diveTimeline, needleAt, bandOf, povAt, povCamera } from "../public/vroomillion/js/tachdive/timing.js";

const near = (a, b, e = 0.02) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`);

test("dial totals match the spec", () => {
  [1.0, 1.2, 1.45, 2.25, 2.4].forEach((want, i) => near(diveTimeline(i + 1).end, want * 1.6, 0.03)); // the spec's totals at PACE 1.6
});
test("only TURBO and VROOMILLION fake out, at FAST LANE", () => {
  for (const fx of [1, 2, 3]) assert.equal(diveTimeline(fx).fake, null);
  for (const fx of [4, 5]) {
    const tl = diveTimeline(fx);
    near(tl.fake.dur, 0.5 * 1.6); near(tl.surge.dur, (fx === 4 ? 0.25 : 0.35) * 1.6);
    near(needleAt(tl, fx, tl.fake.at + 0.25), BAND_LO + 3 * BAND_W, 0.03);
    assert.equal(bandOf(needleAt(tl, fx, tl.fake.at + 0.25)), 3);
  }
});
test("the needle ends in the answer's band, VROOMILLION past the redline", () => {
  for (let fx = 1; fx <= 5; fx++) { const tl = diveTimeline(fx); assert.equal(bandOf(needleAt(tl, fx, tl.end)), fx); }
  assert.ok(needleAt(diveTimeline(5), 5, 2.4 * 1.6) > 1);
});
test("one click per band climbed, in order", () => {
  const tl = diveTimeline(5);
  assert.deepEqual(tl.clicks.map((c) => c.band), [1, 2, 3, 4, 5]);
  for (let k = 1; k < tl.clicks.length; k++) assert.ok(tl.clicks[k].at > tl.clicks[k - 1].at);
});
test("reduced motion: no dive or wobble, the stamp still holds", () => {
  const tl = diveTimeline(4, { calm: true });
  assert.equal(tl.dive, 0);
  assert.ok(tl.end - tl.stampAt >= 0.5);
  const a = needleAt(tl, 4, tl.fake.at + 0.1, { calm: true }), b = needleAt(tl, 4, tl.fake.at + 0.3, { calm: true });
  assert.equal(a, b);
});
test("CRAZY MODE's top band is JACKPOT", () => {
  assert.equal(bandLabels(true)[5], "JACKPOT");
  assert.equal(bandLabels(false)[5], "VROOMILLION");
});
test("first person holds, then glides back over the last 0.6 s", () => {
  assert.equal(povAt(0, 2400), 1); assert.equal(povAt(1800, 2400), 1);
  near(povAt(2100, 2400), 0.5, 0.05); assert.equal(povAt(2400, 2400), 0); assert.equal(povAt(9999, 2400), 0);
});
test("the in-car camera sits low and forward at the car", () => {
  const c = povCamera(1, { camH: 1000, playerZ: 600, laneX: 450 });
  near(c.camH, 320, 1); near(c.dz, 600, 1); near(c.x, 450, 1);
  assert.deepEqual(povCamera(0, { camH: 1000, playerZ: 600, laneX: 450 }), { camH: 1000, dz: 0, x: 0 });
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleFrame, povSlow, resetPerf, hexRgb, shadeHex, mixHex, lightHex, hslHex, cabinStyle } from "../public/vroomillion/js/tachdive/cabin.js";
import { BAND_LO, BAND_W, bandLabels, needleTarget, diveTimeline, needleAt, bandOf, povAt, povCamera, povView, cabinMotion, CABIN_CAP } from "../public/vroomillion/js/tachdive/timing.js";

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

test("the first-person view eases in over the white-out and out at the end, never popping", () => {
  assert.equal(povView(0, 2400), 0);
  assert.ok(povView(60, 2400) > 0 && povView(60, 2400) < 0.2);
  assert.equal(povView(400, 2400), 1);
  near(povView(2100, 2400), povAt(2100, 2400), 0.001);
  assert.equal(povView(2400, 2400), 0);
  // a continuous ramp: no step bigger than a few percent per 16 ms frame
  let prev = povView(0, 2400);
  for (let ms = 16; ms <= 2400; ms += 16) { const v = povView(ms, 2400); assert.ok(Math.abs(v - prev) < 0.12, `${ms}: ${prev} -> ${v}`); prev = v; }
});
test("cabin motion stays mild whatever it is fed", () => {
  const W = 640, H = 480, u = 2;
  for (const curve of [-1e3, -4.2, 0, 4.2, 1e3]) for (const kick of [0, 0.5, 1, 50]) for (const speed of [0, 1, 9]) for (let t = 0; t < 6; t += 0.07) {
    const m = cabinMotion({ t, curve, kick, speed, W, H, u });
    assert.ok(Math.abs(m.x) <= (CABIN_CAP.sway * W) + CABIN_CAP.shake * u + 1e-9, `x ${m.x}`);
    assert.ok(Math.abs(m.y) <= CABIN_CAP.lift * H + CABIN_CAP.shake * u * 0.6 + 1e-9, `y ${m.y}`);
  }
  // no kick, no shake: a plain straight road is perfectly still
  const still = cabinMotion({ t: 3.3, curve: 0, kick: 0, speed: 0 });
  assert.deepEqual(still, { x: 0, y: 0 });
});

test("the first-person views call a device weak only after a sustained run of slow frames", () => {
  resetPerf();
  for (let i = 0; i < 200; i++) sampleFrame(16.7); // a steady 60 fps
  sampleFrame(180); sampleFrame(900); sampleFrame(40); // a hiccup, a backgrounded tab, a slow frame
  assert.equal(povSlow(), false);
  for (let i = 0; i < 200; i++) sampleFrame(i % 2 ? 16.7 : 34); // a juddery 40 fps average: not weak
  assert.equal(povSlow(), false);
  for (let i = 0; i < 40; i++) sampleFrame(45); // ~22 fps, held
  assert.equal(povSlow(), true);
  resetPerf();
  for (let i = 0; i < 10; i++) sampleFrame(120); // 8 fps: weak at once
  assert.equal(povSlow(), true);
  resetPerf();
});

test("cabin colour helpers never produce NaN, whatever a car's colour is", () => {
  assert.deepEqual(hexRgb("#abc"), [170, 187, 204]);
  assert.deepEqual(hexRgb("rgb(1,2,3)"), [1, 2, 3]);
  assert.deepEqual(hexRgb("rainbow"), [58, 42, 90]);
  assert.equal(shadeHex("#d8203f", 0.5), "rgb(108,16,32)");
  assert.equal(mixHex("#000000", "rgb(10,20,30)", 0.5), "rgb(5,10,15)");
  assert.equal(lightHex("rgb(10,20,30)", 0.5), "rgb(133,138,143)");
  assert.doesNotMatch(shadeHex("nonsense", 0.3) + lightHex(undefined ?? "#fff", 2), /NaN/);
});

test("each kind of car gets its own cabin, and every car gets one", () => {
  assert.equal(cabinStyle({ body: "hyper" }).id, "sport");
  assert.equal(cabinStyle({ body: "van" }).id, "tall");
  assert.equal(cabinStyle({ body: "sedan" }).id, "std");
  assert.equal(cabinStyle(undefined).id, "std");
  assert.ok(cabinStyle({ body: "sport" }).pillar > 0 && cabinStyle({ body: "suv" }).pillar < 1 && cabinStyle({ body: "tt" }).pillar > 1);
  assert.equal(hslHex(0, 1, 0.5), "#ff0000");
  assert.equal(hslHex(120, 1, 0.5), "#00ff00");
  assert.equal(hslHex(-240, 1, 0.5), "#00ff00");
});

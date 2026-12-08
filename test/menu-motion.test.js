// Menu motion budget (docs/menu-motion.md): short, ease-out, no stacked delays, reduced motion respected.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { TIMING, UI } from "../public/vroomillion/js/drive.js";

const css = fs.readFileSync(new URL("../public/vroomillion/style.css", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const main = fs.readFileSync(new URL("../public/vroomillion/js/main.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const secs = (s) => (s.endsWith("ms") ? parseFloat(s) / 1000 : parseFloat(s));
// the declaration "animation: name 0.2s ease..." for a name, in a rule that mentions `anchor`
const animOf = (anchor, name) => {
  const line = css.split("\n").find((l) => l.includes(anchor) && l.includes(`animation: ${name} `));
  assert.ok(line, `no "${anchor}" rule with animation: ${name}`);
  return secs(line.match(new RegExp(`animation: ${name} ([\\d.]+m?s)`))[1]);
};

test("drive-in: the interface starts within 250ms of the tap (counting the unturn) and every arrival is at most 250ms", () => {
  for (const p of [TIMING.fresh, TIMING.redirect]) assert.ok(p.unturn + p.uiAt <= 0.25, `${p.unturn} + ${p.uiAt}`);
  for (const g of [UI.title, UI.panels, UI.buttons]) assert.ok(g.dur <= 0.25 && g.dur >= 0.1, String(g.dur));
});
test("drive-in: stacked delays are capped", () => {
  assert.ok(UI.maxDelay <= 0.1);
  const worst = Math.max(UI.maxDelay) + Math.max(UI.title.dur, UI.panels.dur, UI.buttons.dur);
  assert.ok(worst <= 0.3, `an element is on screen by ${worst}s after the interface starts`);
});
test("drive-in: ease-out, no overshoot", () => {
  const [, y1, , y2] = UI.ease.match(/cubic-bezier\(([\d.-]+),\s*([\d.-]+),\s*([\d.-]+),\s*([\d.-]+)\)/).slice(1).map(Number);
  assert.ok(y1 <= 1 && y2 <= 1, UI.ease);
});
test("drive-in: the whole trip is under a second", () => {
  const p = TIMING.fresh;
  assert.ok(p.unturn + p.leave + p.gap + p.brake + p.settle + p.turn + p.hold <= 1.0);
});
test("screen panels, popups and toasts are 250ms or less", () => {
  assert.ok(secs(css.match(/animation: panel-up ([\d.]+m?s)/)[1]) <= 0.25);
  assert.ok(animOf(".pp-viewer-box", "menu-pop") <= 0.25);
  assert.ok(animOf(".quest-toast.in", "qt-in") <= 0.25);
  assert.ok(animOf(".quest-toast.out", "qt-out") <= 0.25);
  assert.ok(animOf(".pp-viewer {", "fade-in") <= 0.25);
});
test("the launch fade is short and the race starts right after it", () => {
  const fade = css.split("\n").find((l) => l.includes("body.launching .title-art")).match(/transition: opacity ([\d.]+s)/)[1];
  const wait = Number(main.match(/classList\.remove\("launching"\); startRace\(setup\); \}, (\d+)\)/)[1]) / 1000;
  assert.ok(secs(fade) <= 0.25);
  assert.ok(wait >= secs(fade) && wait <= 0.3, `${wait}`);
});
test("menu arrival keyframes only move transform and opacity", () => {
  for (const name of ["panel-up", "menu-pop", "qt-in", "qt-out", "screen-in", "fade-in"]) {
    const m = css.match(new RegExp(`@keyframes ${name} \\{([^\\n]*)\\}\\s*(\\n|$)`));
    assert.ok(m, name);
    const props = [...m[1].matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]);
    assert.ok(props.every((p) => p === "transform" || p === "opacity"), `${name}: ${props}`);
  }
});
test("the interface is not left hidden until the end of the trip, and CSS stands down for the scripted arrival", () => {
  assert.ok(css.includes("body.tx-drive:not(.tx-ui) main .screen.active"));
  assert.ok(css.includes('body.tx-ui:not([data-screen="race"]) .screen.active { animation: none; }'));
});
test("prefers-reduced-motion: menus and popups only fade", () => {
  const i = css.lastIndexOf("@media (prefers-reduced-motion: reduce) {\n  body:not(.tx-ui)");
  assert.ok(i > 0);
  const block = css.slice(i, css.indexOf("\n}\n", i));
  for (const s of [".screen.active", ".pp-viewer-box", ".quest-toast.in", ".home-menu", "body.launching"]) assert.ok(block.includes(s), s);
  const rest = block.replace("transform: translateX(-50%)", "").replace(/transform: none/g, "");
  assert.ok(!/translate|scale/.test(rest), rest.match(/.{0,40}(translate|scale).{0,20}/)?.[0]);
});

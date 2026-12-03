// The price the mode checkout popup shows (THEMED in js/main.js) is the price the server charges (GAME_MODES in
// src/modes.js), and the lobby has no inline no-refunds checkbox any more: the popup holds it.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { GAME_MODES } from "../src/modes.js";

const main = fs.readFileSync(new URL("../public/vroomillion/js/main.js", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../public/vroomillion/index.html", import.meta.url), "utf8");

test("each sold mode shows in the popup the price the server charges", () => {
  for (const m of GAME_MODES) {
    const line = main.match(new RegExp(`^  ${m.id}: \\{ name: "${m.name}", price: (\\d+),`, "m"));
    assert.ok(line, `THEMED.${m.id} has a price`);
    assert.equal(Number(line[1]), m.cents, m.id);
  }
});

test("the mode lobbies carry no checkbox: the checkout popup does", () => {
  for (const id of ["worldtour", "boxoffice", "ontour", "stadium"]) {
    const section = html.match(new RegExp(`<section class="screen mode-lobby" id="s-${id}">[\\s\\S]*?</section>`))[0];
    assert.ok(!/<input|<label/.test(section), `${id} lobby has no input or label`);
  }
  assert.match(main, /acceptNoRefunds: true/);
  assert.match(main, /if \(!agreed\)/, "the popup refuses to send without the ticked box");
});

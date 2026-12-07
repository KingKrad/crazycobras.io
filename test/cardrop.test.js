import { test } from "node:test";
import assert from "node:assert/strict";
import { CARD_CARS, CARD_RARITIES, TOPICS, cardRarity, carForAnswer, addCard, cleanCards, mergeCards, collectionStats, revealTimeline } from "../public/vroomillion/js/cardrop/cards.js";
import { mergeProgress } from "../public/vroomillion/js/logic.js";

test("answer tiers map onto the four card rarities", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(cardRarity), ["COMMON", "COMMON", "RARE", "EPIC", "LEGENDARY"]);
});
test("car ids are unique and every topic has a car of every rarity", () => {
  assert.equal(new Set(CARD_CARS.map((c) => c.id)).size, CARD_CARS.length);
  for (const t of TOPICS) for (const r of CARD_RARITIES) assert.ok(CARD_CARS.some((c) => c.topic === t && c.rarity === r.id), `${t} ${r.id}`);
});
test("the same answer always gives the same car, of the answer's rarity", () => {
  for (let tier = 1; tier <= 5; tier++) {
    const a = carForAnswer({ tier, key: "labrador", topic: "animals" });
    assert.equal(a, carForAnswer({ tier, key: "labrador", topic: "animals" }));
    assert.equal(a.rarity, cardRarity(tier));
    assert.equal(a.topic, "animals");
  }
  assert.equal(carForAnswer({ tier: 0, key: "x", topic: "food" }), null);
  assert.equal(carForAnswer({ tier: 3, key: "x", topic: "nonsense" }).topic, "everyday");
});
test("duplicates are a count; saves merge by the higher count; junk is dropped", () => {
  const id = CARD_CARS[0].id;
  assert.deepEqual(addCard(addCard({}, id), id), { [id]: 2 });
  assert.deepEqual(cleanCards({ [id]: 2, nope: 3, [CARD_CARS[1].id]: -1 }), { [id]: 2 });
  assert.deepEqual(mergeCards({ [id]: 2 }, { [id]: 5, [CARD_CARS[1].id]: 1 }), { [id]: 5, [CARD_CARS[1].id]: 1 });
  const local = { owned: ["rustbucket"], races: 3, cards: { [id]: 1 } }, remote = { owned: ["rustbucket"], races: 9, cards: { [CARD_CARS[1].id]: 2 } };
  assert.deepEqual(mergeProgress(local, remote).cards, { [id]: 1, [CARD_CARS[1].id]: 2 });
});
test("collection stats count owned cars per rarity, not copies", () => {
  const st = collectionStats({ [CARD_CARS[0].id]: 7 });
  assert.equal(st.owned, 1);
  assert.equal(st.drops, 7);
  assert.equal(st.by.reduce((s, r) => s + r.total, 0), CARD_CARS.length);
});
test("rarer reveals last longer, all under TACH DIVE's own length; reduced motion is short for all", () => {
  const ends = CARD_RARITIES.map((r) => revealTimeline(r.id).end);
  for (let k = 1; k < ends.length; k++) assert.ok(ends[k] > ends[k - 1]);
  assert.ok(ends.at(-1) <= 3840);
  for (const r of CARD_RARITIES) { const t = revealTimeline(r.id); assert.ok(t.hint < t.full && t.full < t.end); assert.ok(revealTimeline(r.id, { calm: true }).end <= 1000); }
});

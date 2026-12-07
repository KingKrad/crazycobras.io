// CAR DROPS: the collection screen's contents. Owned cars show in colour with how many you have (a
// duplicate is a count, never another card); missing ones are dark silhouettes. Counts per rarity and
// overall progress on top. Cars are listed rarest first, then by topic.

import { CARD_CARS, CARD_RARITIES, TOPICS, collectionStats, cleanCards } from "./cards.js";
import { cardCanvas } from "./reveal.js";

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TOPIC_NAMES = { everyday: "EVERYDAY", music: "MUSIC", sports: "SPORTS", animals: "ANIMALS", screen: "FILM, TV & GAMES", geo: "PLACES", food: "FOOD", history: "HISTORY & SCIENCE" };

export function collectionView(cardsIn) {
  const cards = cleanCards(cardsIn);
  const st = collectionStats(cards);
  const root = el("div", "cd-book");
  const bar = el("div", "collect-bar");
  const fill = el("span", "collect-fill");
  fill.style.width = st.pct + "%";
  bar.append(fill);
  const top = el("div", "collect-top");
  top.append(el("span", "collect-n", `CARS ${st.owned} / ${st.total}`), el("span", "collect-pct", st.pct + "%"));
  const tally = el("div", "cd-tally");
  for (const r of st.by) {
    const t = el("span", "cd-tally-r r" + CARD_RARITIES.find((x) => x.id === r.id).rank, `${r.id} ${r.owned}/${r.total}`);
    tally.append(t);
  }
  root.append(top, bar, tally, el("p", "note", `Every right answer reveals a car: the rarer the answer, the rarer the car. ${st.drops} revealed so far.`));
  const grid = el("div", "cd-grid");
  grid.setAttribute("role", "list");
  const order = [...CARD_CARS].sort((a, b) => rank(b) - rank(a) || TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic));
  for (const car of order) {
    const n = cards[car.id] || 0;
    const r = CARD_RARITIES.find((x) => x.id === car.rarity);
    const tile = el("div", `cd-tile r${r.rank}${n ? " owned" : " locked"}`);
    const cv = cardCanvas(car, 3);
    if (!n) cv.classList.add("cd-sil");
    tile.append(el("div", "cd-tile-rar", r.id), cv,
      el("div", "cd-tile-name", n ? car.name : "???"),
      el("div", "cd-tile-sub", n ? (n > 1 ? `×${n}` : "×1") : TOPIC_NAMES[car.topic] + " ANSWER"));
    tile.setAttribute("role", "listitem");
    tile.setAttribute("aria-label", n ? `${car.name}, ${r.id}, you have ${n}` : `Locked ${r.id} car from a ${TOPIC_NAMES[car.topic].toLowerCase()} answer`);
    grid.append(tile);
  }
  root.append(grid);
  return root;
}
const rank = (car) => CARD_RARITIES.find((x) => x.id === car.rarity).rank;

// CAR DROPS: every right answer reveals a collectible car card. This file is the one place to edit:
// the four card rarities, the cars, and which answers give which car. No DOM in here (tests load it).
//
// RARITY comes from the answer's tier, which the game already works out when it judges an answer
// (logic.js judge / onlineTier). That tier is how few people give the answer: each prompt's list is ranked
// from the most-said answers to the long tail (survey order, re-tiered by Wikipedia page views in
// data-rarity.js), and an answer found online is tiered by how many Wikipedia languages cover it. So a card
// is rare exactly when the answer was rare, and nothing new has to be collected.
//   tier 1 TRAFFIC JAM + tier 2 CRUISING -> COMMON
//   tier 3 FAST LANE                     -> RARE
//   tier 4 TURBO                         -> EPIC
//   tier 5 ONE IN A VROOMILLION          -> LEGENDARY

// colour: the card's frame (the game's own tier colours, style.css --t1 --t3 --t4 --t5) and text; glow: the light burst; ms: how long the reveal lasts (hint: when the
// rarity colour shows, full: when the car turns over). Higher tiers build up longer and burst bigger (burst).
export const CARD_RARITIES = [
  { id: "COMMON", rank: 1, color: "#c4c1d4", glow: "#ffffff", burst: 0.9, hint: 380, full: 650, ms: 1350 },
  { id: "RARE", rank: 2, color: "#4f9dff", glow: "#9fe6ff", burst: 1.2, hint: 560, full: 1050, ms: 1950 },
  { id: "EPIC", rank: 3, color: "#c070ff", glow: "#ff4fd8", burst: 1.55, hint: 720, full: 1450, ms: 2650 },
  { id: "LEGENDARY", rank: 4, color: "#ffd23f", glow: "#fff1a8", burst: 2.0, hint: 850, full: 1900, ms: 3400 },
];
export const rarityById = (id) => CARD_RARITIES.find((r) => r.id === id) || CARD_RARITIES[0];
export const cardRarity = (tier) => (tier >= 5 ? "LEGENDARY" : tier === 4 ? "EPIC" : tier === 3 ? "RARE" : "COMMON");

// The reveal's beats (ms): the hidden card, then the rarity hint at `hint`, the car at `full`, done at `end`.
// Reduced motion: one short, plain version for every tier (a fade to the hint colour, then the card).
export function revealTimeline(rarityId, { calm = false } = {}) {
  if (calm) return { hint: 120, full: 300, end: 1000 };
  const r = rarityById(rarityId);
  return { hint: r.hint, full: r.full, end: r.ms };
}

// The cars. Original names and the game's own pixel bodies (cars.js BODIES: micro hatch sedan coupe muscle
// roadster suv super hyper van wagon pickup ev formula), in their own paint.
// topic: the prompt topic (data-cats.js classify: everyday music sports animals screen geo food history) whose
// answers give this car. Every topic has at least one car of every rarity; when a topic has several cars of a
// rarity, each answer always lands on the same one (a hash of the answer). To add a car, add a line: keep the
// id unique and never reuse or rename an id, because players' collections are saved by id.
const K = (id, name, rarity, topic, body, color, accent) => ({ id, name, rarity, topic, body, color, accent });
export const CARD_CARS = [
  // EVERYDAY: things around the house, jobs, colours, words
  K("kettle", "KETTLE KOMBI", "COMMON", "everyday", "van", "#e9e2cf", "#2f7f6a"),
  K("sofa", "SOFA SEDAN", "COMMON", "everyday", "sedan", "#8a6b52", "#e7d3b3"),
  K("toaster", "TOASTER TURBO", "RARE", "everyday", "hatch", "#c9ced6", "#ff7a00"),
  K("lamp", "LAVA LAMP LOWRIDER", "EPIC", "everyday", "muscle", "#7a2fb5", "#ff5a1f"),
  K("keyring", "THE MASTER KEY", "LEGENDARY", "everyday", "hyper", "#1b1b1f", "#ffd23a"),
  // MUSIC
  K("cassette", "CASSETTE COUPE", "COMMON", "music", "coupe", "#3a3a44", "#ff4fd8"),
  K("drum", "DRUM KIT DELIVERY", "COMMON", "music", "pickup", "#d42d2d", "#f4f4f4"),
  K("vinyl", "VINYL VAN", "RARE", "music", "van", "#141418", "#3bd0ff"),
  K("encore", "ENCORE GT", "EPIC", "music", "super", "#ff4fd8", "#141418"),
  K("platinum", "PLATINUM RECORD", "LEGENDARY", "music", "hyper", "#e8f0ff", "#ffd23a"),
  // SPORTS
  K("kickoff", "KICK-OFF HATCH", "COMMON", "sports", "hatch", "#1f8a4c", "#f4f4f4"),
  K("bench", "SUBS BENCH BUS", "COMMON", "sports", "van", "#1f4fc4", "#f2c230"),
  K("pitlane", "PIT LANE PROWLER", "RARE", "sports", "coupe", "#f2c230", "#1b1b1f"),
  K("podium", "PODIUM SPYDER", "EPIC", "sports", "roadster", "#c8323c", "#f4f4f4"),
  K("trophy", "THE GOLDEN TROPHY", "LEGENDARY", "sports", "formula", "#ffcc33", "#fff6c2"),
  // ANIMALS
  K("tortoise", "TORTOISE TOURER", "COMMON", "animals", "wagon", "#5d7a3a", "#d9c08a"),
  K("puppy", "PUPPY PICKUP", "COMMON", "animals", "pickup", "#c58a4a", "#f4f4f4"),
  K("gecko", "GECKO GRIPPER", "RARE", "animals", "micro", "#b6e61a", "#2f5d50"),
  K("manta", "MANTA RAY", "EPIC", "animals", "super", "#1f3f7a", "#9fd8ff"),
  K("phoenix", "PHOENIX", "LEGENDARY", "animals", "hyper", "#ff5a1f", "#ffd23a"),
  // SCREEN: films, TV, games
  K("popcorn", "POPCORN POD", "COMMON", "screen", "micro", "#f4f4f4", "#d42d2d"),
  K("remote", "REMOTE CONTROL RACER", "COMMON", "screen", "hatch", "#1b1b1f", "#d42d2d"),
  K("arcade", "ARCADE ATTACK", "RARE", "screen", "ev", "#2a1b4a", "#3bd0ff"),
  K("bluescreen", "GREEN SCREEN GHOST", "EPIC", "screen", "coupe", "#3bff8f", "#141418"),
  K("premiere", "OPENING NIGHT", "LEGENDARY", "screen", "hyper", "#c8202a", "#ffd23a"),
  // GEO: places
  K("postcard", "POSTCARD PICKUP", "COMMON", "geo", "pickup", "#3f7fd6", "#f4f4f4"),
  K("compass", "COMPASS CRUISER", "COMMON", "geo", "suv", "#8a5a2b", "#f2c230"),
  K("atlas", "ATLAS OVERLANDER", "RARE", "geo", "suv", "#2f5d50", "#e8a33a"),
  K("summit", "SUMMIT STORMER", "EPIC", "geo", "super", "#f4f4f4", "#3f7fd6"),
  K("meridian", "THE PRIME MERIDIAN", "LEGENDARY", "geo", "hyper", "#0f2a4a", "#ffd23a"),
  // FOOD
  K("noodle", "NOODLE NOMAD", "COMMON", "food", "micro", "#f2c230", "#d42d2d"),
  K("bagel", "BAGEL BUGGY", "COMMON", "food", "hatch", "#c8894a", "#f4f4f4"),
  K("wasabi", "WASABI WAGON", "RARE", "food", "wagon", "#7fbf3a", "#f4f4f4"),
  K("saffron", "SAFFRON SPYDER", "EPIC", "food", "roadster", "#ff7a00", "#ffd23a"),
  K("truffle", "BLACK TRUFFLE", "LEGENDARY", "food", "super", "#1b1612", "#ffd23a"),
  // HISTORY & SCIENCE
  K("abacus", "ABACUS ESTATE", "COMMON", "history", "wagon", "#7a5a3a", "#e7d3b3"),
  K("scroll", "SCROLL SALOON", "COMMON", "history", "sedan", "#d9c08a", "#7a2fb5"),
  K("telescope", "TELESCOPE TOURER", "RARE", "history", "coupe", "#1c3faa", "#c9ced6"),
  K("pharaoh", "PHARAOH'S CHARIOT", "EPIC", "history", "muscle", "#2a5bd6", "#ffd23a"),
  K("comet", "HALLEY'S HYPERCAR", "LEGENDARY", "history", "hyper", "#22226a", "#ffffff"),
].map((c) => ({ ...c, id: "drop-" + c.id })); // the prefix keeps them apart from the garage's cars (cars.js)

export const TOPICS = ["everyday", "music", "sports", "animals", "screen", "geo", "food", "history"];
export const cardById = (id) => CARD_CARS.find((c) => c.id === id) || null;

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
// The car a right answer gives: its rarity from the tier, its car from the prompt's topic and the answer.
// The same answer to the same kind of prompt always gives the same car.
export function carForAnswer({ tier, key, topic }) {
  if (!(tier > 0)) return null;
  const rarity = cardRarity(tier);
  const t = TOPICS.includes(topic) ? topic : "everyday";
  const group = CARD_CARS.filter((c) => c.rarity === rarity && c.topic === t);
  return group[hash(String(key || "")) % group.length];
}

// The collection: { carId: how many times it was revealed }. Duplicates add to the count.
export function addCard(cards, id) {
  const out = { ...(cards || {}) };
  out[id] = (out[id] || 0) + 1;
  return out;
}
// A damaged save: keep only known cars with whole positive counts.
export function cleanCards(cards) {
  const out = {};
  if (!cards || typeof cards !== "object" || Array.isArray(cards)) return out;
  for (const [id, n] of Object.entries(cards)) if (cardById(id) && Number.isInteger(n) && n > 0) out[id] = n;
  return out;
}
// Two saves meet (logging in on another device): the higher count of each car.
export function mergeCards(a, b) {
  const out = cleanCards(a);
  for (const [id, n] of Object.entries(cleanCards(b))) out[id] = Math.max(out[id] || 0, n);
  return out;
}
// counts for the collection screen: owned / total per rarity, and overall
export function collectionStats(cards) {
  const c = cleanCards(cards);
  const by = CARD_RARITIES.map((r) => {
    const all = CARD_CARS.filter((x) => x.rarity === r.id);
    return { id: r.id, owned: all.filter((x) => c[x.id]).length, total: all.length };
  });
  const owned = by.reduce((s, r) => s + r.owned, 0);
  return { by, owned, total: CARD_CARS.length, pct: Math.floor((owned / CARD_CARS.length) * 100), drops: Object.values(c).reduce((s, n) => s + n, 0) };
}

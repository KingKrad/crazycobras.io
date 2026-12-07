// Wikidata rules for the daily races. Every prompt a daily race can play must have one, because
// src/check.js accepts an off-list answer only when Wikidata files it under the prompt's rule (there is no
// AI judge). Merged into SOURCES (tools/answer-sources.mjs); `node tools/build-answers.mjs --classes`
// writes them to src/answer-classes.js. These are live-check rules only (checkOnly): the answer lists the
// prompts already have are left exactly as they are.
//   node tools/daily-rules.mjs             which daily prompts still have no rule
//   node tools/verify-rules.mjs --only "Name a pet;..."   tries a rule against live Wikidata
// A rule is a SPARQL pattern on ?i (the item the answer names). exact: the answer must be the item's own
// name; titleRx: the item's name must also contain the right word; tiers: [CRUISING, FAST LANE] sitelinks.
//
// What isn't here, on purpose: prompts Wikidata can't judge ("something red", "a word that starts with Y",
// "something you find in a bathroom"). Those can't be checked, so the daily races don't play them
// (tools/daily-order.mjs --swap-unruled, catalog/ruled.js).
import { FAMILIES } from "../public/vroomillion/js/catalog/index.js";
import { CATALOG_CLASSES } from "../src/catalog-classes.js";
import { AUDIT_SOURCES } from "./audit-sources.mjs"; // rules written in the prompt audit (tested in tools/rule-tests.mjs)
const kind = (...qs) => qs.map((q) => `{ ?i wdt:P31/wdt:P279* wd:${q}. } UNION { ?i wdt:P279+ wd:${q}. }`).join(" UNION ");
const inst = (...qs) => qs.map((q) => `{ ?i wdt:P31 wd:${q}. }`).join(" UNION ");
const COUNTRY = "?i wdt:P31/wdt:P279* wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. }"; // (not a former country)
const countries = (...qs) => `?i wdt:P31/wdt:P279* wd:Q6256. VALUES ?i { ${qs.map((q) => "wd:" + q).join(" ")} }`;
// an item of a kind with one of these exact English names (for a fixed, well-known set Wikidata has no single class for)
const named = (kindQ, minSl, ...names) => `?i wdt:P31/wdt:P279* wd:${kindQ}. ?i wikibase:sitelinks ?sl. FILTER(?sl >= ${minSl}) ?i rdfs:label ?nm. FILTER(lang(?nm) = "en" && STR(?nm) IN (${names.map((n) => JSON.stringify(n)).join(", ")}))`;
const FILM = "wdt:P31/wdt:P279* wd:Q11424";
// (many well-known songs, such as Crazy in Love, are filed only as "musical work/composition": those count when they have a performer)
const SONG = "{ ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. ?i wdt:P175 ?perf. }";

const R = {
  // ---- food and animals
  "Name a type of potato dish": { where: kind("Q10514020") },
  "Name something you put on toast": { where: kind("Q1472481") },
  "Name a fruit juice": { where: kind("Q20932605") },
  "Name a baby animal": { where: kind("Q12038335", "Q1516282") },
  // (Wikidata has no usable "pet" class: dog, cat, rabbit and hamster aren't filed under it, so the pets are listed)
  "Name a pet": { where: `VALUES ?i { ${["Q144", "Q146", "Q9394", "Q149017", "Q123141", "Q79803", "Q726", "Q2102", "Q31431", "Q8329", "Q121221", "Q244770", "Q649817", "Q223044", "Q46360", "Q152", "Q2751034", "Q6573", "Q204175", "Q178973", "Q192524", "Q253941", "Q787", "Q6120"].map((q) => "wd:" + q).join(" ")} }` },
  // ---- geography
  // (Wikidata doesn't link the countries to Central America consistently, so the seven are listed; Mexico is North America)
  "Name a country in Central America": { where: countries("Q774", "Q783", "Q792", "Q811", "Q800", "Q804", "Q242") },
  "Name a country in the Middle East": { where: countries("Q851", "Q794", "Q801", "Q796", "Q79", "Q810", "Q822", "Q858", "Q43", "Q878", "Q846", "Q817", "Q398", "Q842", "Q805", "Q219060", "Q229") },
  "Name a landlocked country": { where: `{ ${COUNTRY} ?i wdt:P31/wdt:P279* wd:Q123480. }` },
  "Name an island country": { where: `{ ${COUNTRY} ?i wdt:P31/wdt:P279* wd:Q112099. }` },
  "Name a Caribbean island or country": { where: "{ ?i wdt:P361 wd:Q664609. } UNION { ?i wdt:P706 wd:Q664609. } UNION { ?i wdt:P30 wd:Q664609. }" },
  "Name a country with a king, queen or emperor": { where: `${COUNTRY} ?i wdt:P122 ?g. ?g wdt:P279* wd:Q7269.` },
  "Name a country that uses the euro": { where: "?i wdt:P31/wdt:P279* wd:Q6256; wdt:P38 wd:Q4916." },
  "Name a country where French is an official language": { where: "?i wdt:P31/wdt:P279* wd:Q6256; wdt:P37 wd:Q150." },
  "Name a country where Spanish is an official language": { where: "?i wdt:P31/wdt:P279* wd:Q6256; wdt:P37 wd:Q1321." },
  "Name a country on the Mediterranean Sea": { where: "?i wdt:P31/wdt:P279* wd:Q6256; wdt:P206 wd:Q4918." },
  // (the host countries, 1930-2030: Wikidata files each World Cup under its host inconsistently)
  "Name a country that has hosted the FIFA World Cup": { where: `VALUES ?i { ${["Q77","Q38","Q142","Q155","Q39","Q34","Q298","Q21","Q96","Q183","Q414","Q29","Q30","Q884","Q17","Q258","Q159","Q846","Q16","Q1028","Q45","Q851"].map((q) => "wd:" + q).join(" ")} }` },
  "Name a capital city in Europe": { where: "?c wdt:P36 ?i. ?c wdt:P30 wd:Q46.", tiers: [100, 50] },
  "Name a capital city in Asia": { where: "?c wdt:P36 ?i. ?c wdt:P30 wd:Q48.", tiers: [100, 50] },
  "Name a capital city in Africa": { where: "?c wdt:P36 ?i. ?c wdt:P30 wd:Q15.", tiers: [100, 50] },
  "Name a capital city in South America": { where: "?c wdt:P36 ?i. ?c wdt:P30 wd:Q18.", tiers: [100, 50] },
  "Name a US state": { where: "?i wdt:P31 wd:Q35657.", tiers: [150, 100] },
  "Name a US state that borders Canada": { where: named("Q35657", 5, "Alaska", "Washington", "Idaho", "Montana", "North Dakota", "Minnesota", "Michigan", "Ohio", "Pennsylvania", "New York", "Vermont", "New Hampshire", "Maine"), tiers: [150, 100] },
  "Name a US state on the Mississippi River": { where: named("Q35657", 5, "Minnesota", "Wisconsin", "Iowa", "Illinois", "Missouri", "Kentucky", "Tennessee", "Arkansas", "Mississippi", "Louisiana"), tiers: [150, 100] },
  "Name a city on the Danube": { where: "?i wdt:P206 wd:Q1653.", tiers: [100, 50] },
  "Name a city on the Nile": { where: "?i wdt:P206 wd:Q3392.", tiers: [100, 50] },
  "Name a world wonder": { where: `?i wikibase:sitelinks ?sl. FILTER(?sl >= 40) ?i rdfs:label ?nm. FILTER(lang(?nm) = "en" && STR(?nm) IN ("Great Wall of China", "Great Pyramid of Giza", "Giza pyramid complex", "Taj Mahal", "Colosseum", "Machu Picchu", "Chichen Itza", "Petra", "Christ the Redeemer", "Hanging Gardens of Babylon", "Lighthouse of Alexandria", "Colossus of Rhodes", "Temple of Artemis", "Mausoleum at Halicarnassus", "Statue of Zeus at Olympia"))`, tiers: [100, 50] },
  "Name a city that has hosted the Olympics": { where: named("Q515", 30, "Athens", "Paris", "London", "Stockholm", "Antwerp", "Amsterdam", "Los Angeles", "Berlin", "Helsinki", "Melbourne", "Rome", "Tokyo", "Mexico City", "Munich", "Montreal", "Moscow", "Seoul", "Barcelona", "Atlanta", "Sydney", "Beijing", "Rio de Janeiro", "St. Louis", "Chamonix", "Lake Placid", "Sapporo", "Innsbruck", "Grenoble", "Sarajevo", "Calgary", "Albertville", "Lillehammer", "Nagano", "Salt Lake City", "Turin", "Vancouver", "Sochi", "Pyeongchang", "Oslo", "Cortina d'Ampezzo", "Sankt Moritz", "Garmisch-Partenkirchen", "Milan", "Brisbane"), tiers: [150, 70] },
  // ---- people and characters
  // ---- sport
  "Name a sport played with a ball": { where: kind("Q877517") },
  "Name a water sport": { where: kind("Q61065") },
  "Name a winter sport": { where: kind("Q204686") },
  "Name a piece of sports equipment": { where: kind("Q768186") },
  "Name a room in a house": { where: kind("Q180516") },
  "Name a hobby": { where: kind("Q47728") },
  "Name a shape": { where: kind("Q815741") },
  // ---- cars and racing
  "Name a Formula 1 team (past or present)": { where: kind("Q10497835"), tiers: [60, 25] },
  // ---- places
  "Name a New York City neighborhood": { where: "?i wdt:P31/wdt:P279* wd:Q123705. ?i wdt:P131+ wd:Q60.", tiers: [60, 25] },
  "Name a place in Scotland": { where: "?i wdt:P131+ wd:Q22.", tiers: [80, 30] },
  "Name a famous place in Paris": { where: famousPlace("Q90"), tiers: [100, 50] },
  "Name a famous place in New York City": { where: famousPlace("Q60"), tiers: [100, 50] },
  // ---- animals, science, nature
  "Name something in the solar system": { where: "{ ?i wdt:P361 wd:Q544. } UNION { ?i wdt:P31/wdt:P279* wd:Q634. } UNION { ?i wdt:P31/wdt:P279* wd:Q2537. } UNION { ?i wdt:P31/wdt:P279* wd:Q44559. } UNION { ?i wdt:P31/wdt:P279* wd:Q3559. } UNION { ?i wdt:P31/wdt:P279* wd:Q3863. } UNION { ?i wdt:P31 wd:Q523. }" },
  "Name a kind of milk": { where: kind("Q8495", "Q1626970") },
  "Name a sports drink": { where: kind("Q949948") },
  // ---- people
  "Name a famous company founder": { where: "?c wdt:P112 ?i. ?i wdt:P31 wd:Q5. ?i wikibase:sitelinks ?sl. FILTER(?sl >= 15)", tiers: [120, 60] },
  "Name a member of the British royal family": { where: "?i wdt:P31 wd:Q5; wdt:P53 wd:Q81589.", tiers: [100, 50] },
  "Name a famous military leader": { where: "?i wdt:P31 wd:Q5; wdt:P106 ?o. ?o wdt:P279* wd:Q189290. ?i wikibase:sitelinks ?sl. FILTER(?sl >= 25)", tiers: [120, 60] },
  "Name a news anchor or journalist": { where: "?i wdt:P31 wd:Q5; wdt:P106 wd:Q1930187. ?i wikibase:sitelinks ?sl. FILTER(?sl >= 12)", tiers: [80, 40] },
  "Name a civil rights leader": { where: "?i wdt:P31 wd:Q5; wdt:P106 wd:Q1021386.", tiers: [100, 50] },
  // ---- music
  "Name a rock band from the '70s": { where: "?i wdt:P31/wdt:P279* wd:Q215380; wdt:P136/wdt:P279* wd:Q11399; wdt:P571 ?s. FILTER(YEAR(?s) <= 1979) FILTER NOT EXISTS { ?i wdt:P576 ?e. FILTER(YEAR(?e) < 1970) }", tiers: [100, 50] },
  "Name an R&B singer": { where: "?i wdt:P31 wd:Q5; wdt:P106 wd:Q177220; wdt:P136/wdt:P279* wd:Q45981.", tiers: [100, 50] },
  "Name a '90s band or artist": { where: "{ ?i wdt:P31 wd:Q5; wdt:P106 ?o; wdt:P2031 ?s. VALUES ?o { wd:Q177220 wd:Q639669 } FILTER(YEAR(?s) >= 1990 && YEAR(?s) <= 1999) } UNION { ?i wdt:P31/wdt:P279* wd:Q215380; wdt:P571 ?s. FILTER(YEAR(?s) >= 1990 && YEAR(?s) <= 1999) }", tiers: [100, 50] },
  "Name a Latin music star": { where: "?i wdt:P31 wd:Q5; wdt:P106 wd:Q177220; wdt:P136/wdt:P279* wd:Q18345375.", tiers: [80, 40] },
  "Name a country song": { where: `${SONG} ?i wdt:P136/wdt:P279* wd:Q83440.`, tiers: [40, 15] },
  // ---- TV, film, games
  "Name a crime or cop show": { where: "?i wdt:P31/wdt:P279* wd:Q5398426; wdt:P136 ?g. ?g wdt:P279* ?k. VALUES ?k { wd:Q2321734 wd:Q959790 }", tiers: [40, 20] },
  "Name a superhero TV show": { where: "?i wdt:P31/wdt:P279* wd:Q5398426; wdt:P136 ?g. ?g wdt:P279* wd:Q7643432.", tiers: [40, 20] },
  "Name a movie with a sequel": { where: `?i ${"wdt:P31/wdt:P279* wd:Q11424"}. { ?i wdt:P156 ?s. } UNION { ?s wdt:P155 ?i. }`, tiers: [50, 25] },
  "Name a movie based on a book": { where: "?i wdt:P31/wdt:P279* wd:Q11424; wdt:P144 ?w. ?w wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q571 wd:Q7725634 }", tiers: [50, 25] },
  "Name a mobile game": { where: "?i wdt:P31/wdt:P279* wd:Q7889. { ?i wdt:P400 ?p. VALUES ?p { wd:Q94 wd:Q48493 } } UNION { ?i wdt:P136 wd:Q1121542. }", tiers: [30, 12] },
  "Name a playground game": { where: kind("Q1509934") },
  "Name a luxury fashion brand": { where: kind("Q1941779"), tiers: [60, 25] },
  "Name a school supply": { where: kind("Q875696") },
};
// ---- generated rules
function famousPlace(city) {
  return `?i wdt:P131+ wd:${city}. ?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q570116 wd:Q33506 wd:Q4989906 wd:Q41176 wd:Q811979 wd:Q16560 } ?i wikibase:sitelinks ?sl. FILTER(?sl >= 12)`;
}
// "Name a famous person or character named Clark or Clint": a real person or fictional character with plenty
// of Wikipedia coverage whose name starts with one of the first names. (Wikidata has no list of "famous
// people named X", so the name is checked on the label: titleRx.)
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
for (const f of FAMILIES) for (const p of f.prompts) {
  let m;
  if (CATALOG_CLASSES[p]) continue; // (already has a rule)
  if ((m = /^Name a famous person( or character)? named (.+)$/.exec(p))) {
    const names = m[2].split(/,\s*|\s+or\s+/).filter(Boolean);
    R[p] = { where: `?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q5 wd:Q95074 } ?i wikibase:sitelinks ?sl. FILTER(?sl >= 8)`, titleRx: `(?<!\\w)(${names.map(esc).join("|")})(?!\\w)`, tiers: [100, 50] };
  } else if ((m = /^Name a (song|movie) with (.+) in the title$/.exec(p))) {
    const words = [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    if (words.length) R[p] = { where: m[1] === "song" ? SONG : `?i ${FILM}.`, titleRx: `(?<!\\w)(${words.map(esc).join("|")})(?:s|es|ed|ing)?(?!\\w)`, tiers: m[1] === "song" ? [40, 15] : [60, 30] };
  }
}
R["Name a Bryan Cranston or Aaron Paul movie or show"] = { where: `?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q11424 wd:Q5398426 } ?i wdt:P161 ?p. ?p wdt:P106 wd:Q33999. ?p rdfs:label ?pn. FILTER(lang(?pn) = "en" && STR(?pn) IN ("Bryan Cranston", "Aaron Paul"))`, tiers: [60, 30] };
for (const [q, src] of Object.entries(AUDIT_SOURCES)) R[q] ??= src;
export const DAILY_SOURCES = Object.fromEntries(Object.entries(R).filter(([q]) => !CATALOG_CLASSES[q]).map(([q, s]) => [q, { checkOnly: true, ...s }]));

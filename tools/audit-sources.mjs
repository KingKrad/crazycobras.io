// Wikidata rules written in the prompt audit (tools/audit-prompts.mjs) for prompts in play that had none, or
// whose rule was switched off (tools/no-live-rule.mjs). Live-check rules only (checkOnly): the answer lists
// stay as they are. Merged into the daily rules (tools/daily-sources.mjs) and from there into
// src/answer-classes.js by `node tools/build-answers.mjs --classes`.
// Every rule here has a test case in tools/rule-tests.mjs (5+ right answers it must accept, 5+ plausible
// wrong ones it must reject): `node tools/rule-tests.mjs`.
// A rule is a SPARQL pattern on ?i (the item the answer names). exact: the answer must be the item's own
// name or alias (for a common word whose first search hits are something else); titleRx: the item's name must
// also contain the right word; exclude: names never accepted; tiers: [CRUISING, FAST LANE] sitelinks.
const kind = (...qs) => qs.map((q) => `{ ?i wdt:P31/wdt:P279* wd:${q}. } UNION { ?i wdt:P279+ wd:${q}. }`).join(" UNION ");
const inst = (...qs) => `?i wdt:P31/wdt:P279* ?k. VALUES ?k { ${qs.map((q) => "wd:" + q).join(" ")} }`;
const COUNTRY = "?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. }";
// (a few sea borders carry no qualifier at all, Russia–Sweden, Germany–UK: those rules exclude them by name)
// a land neighbour: a "shares border with" statement that isn't a sea border (the qualifiers or the border
// item it points to is only a maritime boundary: China and Japan, Russia and Japan, France and the UK; a border
// item filed as both land and maritime boundary, like France–Spain, is a land border)
const landBorder = (c) => `${COUNTRY} wd:${c} p:P47 ?bst. ?bst ps:P47 ?i. FILTER NOT EXISTS { ?bst (pq:P31|pq:P5102) wd:Q3089219. } FILTER NOT EXISTS { ?bst pq:P805 ?bi. ?bi wdt:P31 wd:Q3089219. FILTER NOT EXISTS { ?bi wdt:P31 wd:Q15104814. } }`;
const FILM = "?i wdt:P31/wdt:P279* wd:Q11424.";
const SONG = "{ ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. ?i wdt:P175 ?perf. }";
const CHARACTER = "?i wdt:P31/wdt:P279* wd:Q95074.";
// a car model (or model series) made by one of these companies
const CAR_MODEL = "{ ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. }";
// a model sold under the maker's brand (P1716), or one Wikidata names after it ("Chevrolet Corvette": GM makes
// Chevrolets). Not a Lexus for Toyota, nor a Mini for BMW: those are other brands.
const modelOf = (maker, name) => `${CAR_MODEL} { ?i wdt:P1716 wd:${maker}. } UNION { ?i wdt:P176 ?mk; rdfs:label ?ml. FILTER(lang(?ml) = "en" && STRSTARTS(LCASE(STR(?ml)), "${name} ")) FILTER NOT EXISTS { ?i wdt:P1716 ?brand. FILTER(?brand != wd:${maker}) } }`;
const MAKER = "?i wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 }"; // automobile manufacturer, car brand
// (the country first: walking the class tree first runs past the live check's 3 seconds)
const makerIn = (country) => `?i wdt:P17|wdt:P495 wd:${country}. ${MAKER}`;
// an item of a kind with one of these exact English names (a fixed, well-known set with no class of its own)
const named = (kindQ, ...names) => `?i wdt:P31/wdt:P279* wd:${kindQ}. ?i rdfs:label ?nm. FILTER(lang(?nm) = "en" && STR(?nm) IN (${names.map((n) => JSON.stringify(n)).join(", ")}))`;
const DISNEY = "wd:Q191224 wd:Q1047410 wd:Q127552 wd:Q7414 wd:Q54860"; // Walt Disney Pictures / Animation Studios, Pixar, the Company, Walt Disney Records
const ANIMALS = "lions?|tigers?|bears?|wol(f|ves)|dogs?|cats?|birds?|eagles?|hawks?|falcons?|sharks?|fish(es)?|snakes?|spiders?|bats?|horses?|bulls?|cows?|pigs?|ducks?|chickens?|hens?|lambs?|sheep|goats?|monkeys?|apes?|gorillas?|kong|elephants?|mice|mouse|rats?|rabbits?|bunny|bunnies|fox(es)?|deer|frogs?|whales?|dolphins?|swans?|crows?|ravens?|owls?|bees?|ants?|butterfl(y|ies)|moths?|beetles?|scorpions?|panthers?|leopards?|jaguars?|cheetahs?|cougars?|pumas?|lynx|hippos?|rhinos?|zebras?|giraffes?|camels?|llamas?|pandas?|koalas?|kangaroos?|penguins?|parrots?|pelicans?|flamingos?|turtles?|tortoises?|lizards?|crocodiles?|alligators?|gators?|dinosaurs?|octopus|squid|crabs?|lobsters?|shrimps?|seals?|otters?|beavers?|badgers?|squirrels?|hamsters?|mules?|donkeys?|ponies|pony|stallions?|mustangs?|colts?|broncos?|vipers?|cobras?|pythons?|rattlesnakes?|hornets?|wasps?|mosquitos?|flies|fly|worms?|snails?|jays?|robins?|sparrows?|doves?|pigeons?|vultures?|condors?|buffalo(es)?|bison|moose|elks?|stags?|reindeer|caribou|yaks?|oxen|ox|weasels?|ferrets?|hedgehogs?|mammoths?|piranhas?|barracudas?|stingrays?|eels?|salmon|trout|marlins?|kittens?|puppy|puppies|cubs?|calf|ducklings?|batman|catwoman|spider-man";

// a song (or single, or composition) the artist performs, by the artist's item: the older rules found the artist
// by English Wikipedia title, and "Queen", "Nirvana", "Oasis" are disambiguation pages there (0 songs matched)
const artistSong = (q) => `?i wdt:P175 wd:${q}. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }`;
const R = {
  // ---- food
  "Name a fast food chain": { where: `{ ${inst("Q18509232")} } UNION { ?i wdt:P452 wd:Q81799. }`, tiers: [60, 25] },
  "Name a nut or seed": { where: `{ ?i wdt:P279+ ?nk. VALUES ?nk { wd:Q11009 wd:Q40763 } } UNION { ?i wdt:P31 ?nk2. VALUES ?nk2 { wd:Q11009 wd:Q40763 } }`, exclude: "^(seed|nut|fruit|grain|cereal|rice|wheat|maize|corn|oat|barley)$", tiers: [40, 15] },
  // ---- animals
  "Name an animal at the zoo": { where: "?i wdt:P171+ wd:Q25241. hint:Prior hint:gearing \"forward\". ?i wdt:P105 ?rank. VALUES ?rank { wd:Q7432 wd:Q34740 wd:Q35409 }", taxa: true, tiers: [90, 40] },
  "Name a bird of prey": { where: "?i (wdt:P171|wdt:P279)+ ?o. VALUES ?o { wd:Q21736 wd:Q25370 wd:Q25222 }", taxa: true, tiers: [60, 25] },
  // ---- places
  "Name a country that borders China": { where: landBorder("Q148") },
  "Name a country that borders Russia": { where: landBorder("Q159"), exclude: "^sweden$" },
  "Name a country that borders Brazil": { where: landBorder("Q155") },
  "Name a country that borders France": { where: landBorder("Q142"), exclude: "^(solomon islands)$" },
  "Name a country that borders Germany": { where: landBorder("Q183"), exclude: "^(sweden|united kingdom|uk|great britain|britain)$" },
  "Name a university": { where: inst("Q3918"), tiers: [80, 35] },
  "Name a famous ship": { where: inst("Q11446", "Q852190", "Q16708006"), tiers: [40, 15] },
  "Name a country where people drive on the left": { where: `${COUNTRY} ?i wdt:P1622 ?side. VALUES ?side { wd:Q11920728 }` },
  "Name a country where Spanish is spoken": { where: `${COUNTRY} ?i wdt:P37 wd:Q1321.` },
  "Name a country where French is spoken": { where: `${COUNTRY} ?i wdt:P37 wd:Q150.` },
  "Name a country with no coastline": { where: "?i wdt:P31 wd:Q123480. FILTER NOT EXISTS { ?i wdt:P576 ?gone. }" },
  "Name a country in the European Union": { where: `${COUNTRY} ?i p:P463 ?eu. ?eu ps:P463 wd:Q458. FILTER NOT EXISTS { ?eu pq:P582 ?left. }` },
  "Name a city on the Mediterranean Sea": { where: "?i wdt:P206/(wdt:P361|wdt:P206)* wd:Q4918; wdt:P1082 ?pop. FILTER(?pop >= 5000) FILTER NOT EXISTS { ?i wdt:P31 wd:Q6256. }", exclude: "(\\b(county|district|region|municipality|province|governorate|department|island|islands|archipelago)$)|^(province|region|department|district|metropolitan city|governorate)\\s+of\\s|^rome$", tiers: [80, 35] },
  // (a live population comparison is too slow for the 3-second check and Wikidata's populations mix city proper and
  // metro area, so the set was worked out once from live Wikidata, December 2026, keeping the clear cases)
  "Name a capital that isn't its country's biggest city": { where: "VALUES ?i { wd:Q61 wd:Q70 wd:Q987 wd:Q1140136 wd:Q167551 wd:Q1519 wd:Q1362 wd:Q239 wd:Q1491 wd:Q1520 wd:Q1848 wd:Q1858 wd:Q956 wd:Q1844 wd:Q3043 wd:Q23800 wd:Q3114 wd:Q2907 wd:Q2900 wd:Q1930 wd:Q5465 wd:Q3551 wd:Q3926 wd:Q2844 wd:Q3726 wd:Q3640 wd:Q23661 wd:Q3768 wd:Q37400 wd:Q3787 wd:Q3799 wd:Q37701 wd:Q39178 wd:Q3904 wd:Q515229 wd:Q41963 wd:Q3866 }" },
  "Name a US state capital that isn't the state's biggest city": { where: "VALUES ?i { wd:Q24861 wd:Q28515 wd:Q28180 wd:Q28218 wd:Q16559 wd:Q42735 wd:Q28848 wd:Q38555 wd:Q18013 wd:Q28237 wd:Q40881 wd:Q28603 wd:Q28260 wd:Q41057 wd:Q43788 wd:Q41087 wd:Q38453 wd:Q25330 wd:Q25280 wd:Q28271 wd:Q43421 wd:Q38733 wd:Q40747 wd:Q37066 wd:Q37043 wd:Q43919 wd:Q33486 wd:Q29364 wd:Q28249 }" },
  "Name a Nordic country": { where: `${COUNTRY} ?i wdt:P361 wd:Q52062.` },
  // (Wikidata has the colours of most national flags: red and white, and nothing else)
  "Name a country with a red and white flag": { where: `${COUNTRY} ?i wdt:P163 ?flag. ?flag wdt:P462 wd:Q3142, wd:Q23444. FILTER NOT EXISTS { ?flag wdt:P462 ?other. FILTER(?other NOT IN (wd:Q3142, wd:Q23444)) }` },
  // ---- people and screen
  "Name a famous queen": { where: "?i wdt:P31 wd:Q5; wdt:P21 wd:Q6581072. { ?i wdt:P97 ?t. } UNION { ?i wdt:P39 ?t. } ?t (wdt:P31|wdt:P279)* ?q. VALUES ?q { wd:Q16511993 wd:Q19643 wd:Q719039 wd:Q116 wd:Q15697206 wd:Q37110 }", tiers: [70, 30] },
  "Name a famous detective": { where: `{ ${inst("Q3656924")} } UNION { ?i wdt:P106/wdt:P279* ?o. VALUES ?o { wd:Q842782 wd:Q1058617 } }`, tiers: [40, 15] },
  "Name a Disney song": { where: `{ ${SONG} } ?i (wdt:P361|wdt:P1441|wdt:P144|wdt:P1433|wdt:P264)/((wdt:P361|wdt:P144|wdt:P4969)?) ?w. ?w (wdt:P272|wdt:P264|wdt:P750|wdt:P31) ?s. VALUES ?s { ${DISNEY} }`, tiers: [20, 8] },
  "Name a movie with an animal in the title": { where: FILM, titleRx: `(?<!\\w)(${ANIMALS})(?!\\w)`, tiers: [60, 30] },
  "Name a kids' TV show": { where: `{ ?i wdt:P136/wdt:P279* wd:Q1273568. } UNION { ?i wdt:P31/wdt:P279* wd:Q1273568. } UNION { ?i wdt:P31/wdt:P279* wd:Q5398426; wdt:P449 ?net. VALUES ?net { wd:Q154958 wd:Q708290 wd:Q178837 wd:Q936111 wd:Q3245159 } }`, tiers: [40, 15] },
  // (first appearance in a Disney work, not any appearance: Bugs Bunny is in Who Framed Roger Rabbit)
  "Name a Disney character": { where: `${CHARACTER} { ?i wdt:P31 ?dk. VALUES ?dk { wd:Q112078124 wd:Q112161269 } } UNION { ?i wdt:P4584 ?w. ?w wdt:P272 ?s. VALUES ?s { ${DISNEY} } } UNION { ?i wdt:P1441 ?w2. ?w2 wdt:P272 ?s2. VALUES ?s2 { ${DISNEY} } FILTER NOT EXISTS { ?i wdt:P4584 ?first. } }`, tiers: [30, 12] },
  // the 13 Disney princesses, as fixed items (a name filter over every character was over the 3-second limit,
  // and let in any other Belle or Jasmine)
  "Name a Disney princess": { where: "VALUES ?i { wd:Q2739228 wd:Q2559332 wd:Q519034 wd:Q892442 wd:Q2502489 wd:Q951483 wd:Q2625989 wd:Q246838 wd:Q958289 wd:Q4902053 wd:Q6819227 wd:Q21233695 wd:Q115152605 }", exact: true, tiers: [30, 12] },
  "Name an NBA team": { where: "?i wdt:P118 wd:Q155223; wdt:P31/wdt:P279* wd:Q13393265.", tiers: [70, 50] },
  "Name a football (soccer) position": { where: "wd:Q201330 wdt:P31 ?pk. ?i wdt:P31 ?pk.", tiers: [40, 15] },
  "Name a school subject": { where: "{ ?i wdt:P31/wdt:P279* wd:Q362165. } UNION { ?i wdt:P31 wd:Q11862829. }", exact: true, tiers: [100, 40] },
  "Name a type of jewellery": { where: "?i wdt:P279+ ?jk. VALUES ?jk { wd:Q161439 wd:Q2142903 }", exact: true, tiers: [30, 10] },
  "Name a perfume": { where: `{ ${inst("Q131746")} } UNION { ?i wdt:P1056/wdt:P279* wd:Q131746. }`, tiers: [20, 8] },
  "Name a zodiac sign": { where: "?i wdt:P31 wd:Q1795024.", exact: true },
  "Name a Frank Ocean, Khalid or Daniel Caesar song": { where: `{ ${SONG} } ?i wdt:P175 ?by. ?by wdt:P31 wd:Q5; rdfs:label ?byn. FILTER(lang(?byn) = "en" && STR(?byn) IN ("Frank Ocean", "Khalid", "Daniel Caesar"))`, tiers: [15, 6] },
  "Name a famous robot": { where: `{ ${inst("Q18327510", "Q11012")} } UNION { ?i wdt:P31/wdt:P279* ?rc. ?rc rdfs:label ?rl. FILTER(lang(?rl) = "en" && REGEX(?rl, "\\b(robot|android|droid|cyborg|autobot|decepticon)s?$", "i")) }`, tiers: [25, 10] },
  "Name a train": { where: `{ ${kind("Q870")} } UNION { ${inst("Q15141321", "Q93301", "Q89813111")} }`, tiers: [25, 10] },
  // ---- GEARHEAD
  "Name a German car brand": { where: makerIn("Q183"), tiers: [40, 15] },
  "Name a British car brand": { where: makerIn("Q145"), tiers: [40, 15] },
  "Name an Italian car brand": { where: makerIn("Q38"), tiers: [40, 15] },
  "Name a Japanese car brand": { where: makerIn("Q17"), tiers: [40, 15] },
  "Name an American car brand": { where: makerIn("Q30"), tiers: [40, 15] },
  "Name a car company founder": { where: "?c wdt:P112 ?i. ?c wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 } ?i wdt:P31 wd:Q5.", tiers: [40, 15] },
  "Name a car designer or engineer": { where: "?i wdt:P31 wd:Q5. { ?i wdt:P106/wdt:P279* ?o. VALUES ?o { wd:Q11295636 wd:Q48351861 } } UNION { ?i wdt:P800 ?w. ?w wdt:P31/wdt:P279* ?ck. VALUES ?ck { wd:Q3231690 wd:Q59773381 } } UNION { ?c wdt:P112 ?i. ?c wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 } } UNION { ?i wdt:P106/wdt:P279* ?eo. VALUES ?eo { wd:Q81096 wd:Q5322166 } ?i wdt:P108/wdt:P31/wdt:P279* wd:Q786820. }", tiers: [30, 12] },
  "Name a Ford model": { where: modelOf("Q44294", "ford"), tiers: [25, 10] },
  "Name a Chevrolet model": { where: modelOf("Q29570", "chevrolet"), tiers: [25, 10] },
  "Name a Toyota model": { where: modelOf("Q53268", "toyota"), tiers: [25, 10] },
  "Name a Honda model": { where: modelOf("Q9584", "honda"), tiers: [25, 10] },
  "Name a BMW model": { where: modelOf("Q26678", "bmw"), tiers: [25, 10] },
  "Name a muscle car": { where: `${CAR_MODEL} ?i (wdt:P279|wdt:P31)/wdt:P279* ?mc. VALUES ?mc { wd:Q1072763 wd:Q1463541 }`, tiers: [20, 8] },
  "Name a minivan or people carrier": { where: `${CAR_MODEL} ?i wdt:P279+ ?mv. VALUES ?mv { wd:Q223189 wd:Q1762136 }`, tiers: [20, 8] },
  "Name an electric car brand or model": { where: `{ ${CAR_MODEL} ?i wdt:P279+ ?ev. VALUES ?ev { wd:Q193692 wd:Q1076882 } } UNION { ${MAKER} ?i wdt:P1056/wdt:P279* wd:Q193692. }`, tiers: [20, 8] },
  "Name a hybrid car": { where: `{ ?i wdt:P279+ ?hv. VALUES ?hv { wd:Q11083590 wd:Q1483388 } } UNION { ?i wdt:P31 ?hv2. VALUES ?hv2 { wd:Q11083590 wd:Q1483388 } }`, tiers: [20, 8] },
  "Name a JDM car": { where: `${CAR_MODEL} ?i wdt:P176 ?mk. ?mk wdt:P17 wd:Q17.`, tiers: [30, 12] },
  "Name a car with an animal name": { where: CAR_MODEL, titleRx: `(?<!\\w)(${ANIMALS}|stingray|impala|barracuda|beetle|rabbit|pinto|charger|marlin|thunderbird|firebird|raptor|bronco|ram|gazelle|cobra|viper|mustang)(?!\\w)`, tiers: [25, 10] },
  "Name a Formula 1 world champion": { where: "?s wdt:P3450 wd:Q1968; wdt:P1346 ?i. ?i wdt:P31 wd:Q5.", tiers: [80, 50] },
  "Name a motorsport series or famous race": { where: "?i wdt:P641/wdt:P279* wd:Q5367. ?i wdt:P31/wdt:P279* ?ev. VALUES ?ev { wd:Q13406554 wd:Q623109 wd:Q18608583 wd:Q24050099 }", tiers: [25, 10] },
  "Name a famous movie or TV car": { where: kind("Q15707563"), tiers: [15, 6] },
  "Name a car TV show or channel": { where: "?i wdt:P31/wdt:P279* ?tv. VALUES ?tv { wd:Q5398426 wd:Q15416 wd:Q1616075 } { ?i wdt:P921/wdt:P279* wd:Q1420. } UNION { ?i wdt:P136 ?g. ?g rdfs:label \"automotive television show\"@en. }", tiers: [15, 6] },
  "Name a type of fuel": { where: `{ ${kind("Q42501")} } UNION { ?i wdt:P366/wdt:P279* wd:Q42501. }`, exact: true, tiers: [40, 15] },
  "Name a part of an engine": { where: "?i wdt:P361+ ?en. VALUES ?en { wd:Q12757 wd:Q630010 wd:Q44167 }", exact: true, tiers: [30, 10] },
  // ---- CHRISTMAS
  "Name a Christmas carol": { where: `{ ${inst("Q503354")} } UNION { ?i wdt:P136 wd:Q503354. }`, tiers: [20, 8] },
  "Name a song about Santa": { where: SONG, titleRx: "(?<!\\w)(santa|claus|kringle|nicholas|st\\.? nick|saint nick)(?!\\w)", tiers: [15, 6] },
  "Name a Christmas pop song": { where: `{ ${SONG} } ?i wdt:P136 ?xg. VALUES ?xg { wd:Q1443316 wd:Q503354 } ?i wdt:P175 ?by.`, tiers: [20, 8] },
  "Name a Christmas movie from the '80s or '90s": { where: `${FILM} ?i wdt:P136 wd:Q28026639; wdt:P577 ?d. FILTER(YEAR(?d) >= 1980 && YEAR(?d) <= 1999) FILTER NOT EXISTS { ?i wdt:P577 ?d0. FILTER(YEAR(?d0) < 1980) }`, tiers: [40, 15] },
  "Name a Christmas movie from 2000 or later": { where: `${FILM} ?i wdt:P136 wd:Q28026639; wdt:P577 ?d. FILTER(YEAR(?d) >= 2000) FILTER NOT EXISTS { ?i wdt:P577 ?d0. FILTER(YEAR(?d0) < 2000) }`, tiers: [40, 15] },
  // (first appearance in a Christmas film: Shrek and James Bond turn up in Christmas specials too)
  "Name a Christmas movie character": { where: `${CHARACTER} ?i wdt:P4584|wdt:P1441 ?f. ?f wdt:P136 wd:Q28026639. FILTER NOT EXISTS { ?i wdt:P4584 ?first. FILTER NOT EXISTS { ?first wdt:P136 wd:Q28026639. } }`, tiers: [20, 8] },
  "Name a character in A Christmas Carol": { where: `${CHARACTER} ?i wdt:P1441 wd:Q62879.` },
  "Name a character in The Nightmare Before Christmas": { where: `${CHARACTER} ?i wdt:P1441 wd:Q322328.` },
  "Name a character in Home Alone": { where: `${CHARACTER} ?i wdt:P1441 ?f. ?f wdt:P179 wd:Q3627883.` },
  "Name a Christmas cartoon or TV special": { where: "?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q1261214 wd:Q506240 wd:Q202866 wd:Q21191270 } { ?i wdt:P136 ?g. VALUES ?g { wd:Q28026639 } } UNION { ?i wdt:P921 wd:Q19809. }", tiers: [20, 8] },
  "Name a singer with a famous Christmas album": { where: "?alb wdt:P31/wdt:P279* wd:Q482994; wdt:P136 wd:Q1443316; wdt:P175 ?i.", tiers: [60, 25] },
  "Name a Christmas food from another country": { where: "?i (wdt:P31|wdt:P279)/wdt:P279* ?xf. VALUES ?xf { wd:Q5876127 wd:Q3712615 }", tiers: [20, 8] },
  "Name a Christmas food or treat": { where: "?i (wdt:P31|wdt:P279)/wdt:P279* ?xf. VALUES ?xf { wd:Q5876127 wd:Q3712615 }", tiers: [20, 8] },
  "Name a Christmas cookie or sweet": { where: "?i (wdt:P31|wdt:P279)/wdt:P279* wd:Q3712615.", tiers: [20, 8] },
  "Name a city with a famous Christmas market or tree": { where: "?m wdt:P31/wdt:P279* wd:Q57607; wdt:P131/wdt:P131? ?i. ?i wdt:P31/wdt:P279* wd:Q515.", tiers: [60, 30] },
  "Name a Christmas decoration": { where: "{ ?i wdt:P279+ wd:Q641364. } UNION { ?i wdt:P31 wd:Q641364. }", exact: true, tiers: [20, 8] },
  "Name something you hang on a Christmas tree": { where: "{ ?i wdt:P279+ wd:Q641364. } UNION { ?i wdt:P31 wd:Q641364. }", exact: true, tiers: [20, 8] },
  "Name a Christmas creature or monster": { where: `?i wdt:P31/wdt:P279* ?ck. VALUES ?ck { wd:Q2239243 wd:Q95074 wd:Q4271324 wd:Q15410431 } ?i schema:description ?d. FILTER(lang(?d) = "en" && REGEX(?d, "christmas|yule|advent|saint nicholas|krampus", "i"))`, exact: true, tiers: [20, 8] },
  "Name a Christmas tradition": { where: inst("Q717040"), tiers: [20, 8] },
  "Name a Christmas tradition from another country": { where: inst("Q717040"), tiers: [20, 8] },
  // (every fiction files its elves under a class of its own: Middle-earth elf, house-elf...)
  "Name a famous elf": { where: `${CHARACTER} ?i wdt:P31/wdt:P279* ?ek. ?ek rdfs:label ?ekl. FILTER(lang(?ekl) = "en" && REGEX(?ekl, "(^|[ -])(elf|elves)$", "i"))`, tiers: [25, 10] },
  "Name a kind of Christmas tree": { where: "?i wdt:P171+ ?g. VALUES ?g { wd:Q25350 wd:Q26782 wd:Q12024 wd:Q158771 } ?i wdt:P105 wd:Q7432.", taxa: true, tiers: [25, 10] },
  "Name a country where Christmas is in summer": { where: `${COUNTRY} ?i p:P625/psv:P625/wikibase:geoLatitude ?lat. FILTER(?lat < -5)` },
  "Name a song from a Christmas movie": { where: `{ ${SONG} } ?i (wdt:P1441|wdt:P361|wdt:P1433)/((wdt:P361|wdt:P4969)?) ?f. ?f wdt:P136 wd:Q28026639.`, tiers: [15, 6] },
  "Name a poem or story about Santa": { where: "?i wdt:P31/wdt:P279* ?lw. VALUES ?lw { wd:Q7725634 wd:Q571 wd:Q5185279 wd:Q49084 } ?i (wdt:P921|wdt:P674) wd:Q315796.", tiers: [15, 6] },
  // ---- repaired: older rules that matched almost nothing (tools/audit-prompts.mjs counts)
  "Name a Queen song": { where: artistSong("Q15862"), tiers: [30, 12] },
  "Name a Dua Lipa song": { where: artistSong("Q21914464"), tiers: [30, 12] },
  "Name a Green Day song": { where: artistSong("Q47871"), tiers: [30, 12] },
  "Name a Harry Styles song": { where: artistSong("Q3626966"), tiers: [30, 12] },
  "Name a Metallica song": { where: artistSong("Q15920"), tiers: [30, 12] },
  "Name a Nirvana song": { where: artistSong("Q11649"), tiers: [30, 12] },
  "Name a Sabrina Carpenter song": { where: artistSong("Q7396400"), tiers: [30, 12] },
  "Name a Whitney Houston song": { where: artistSong("Q34389"), tiers: [30, 12] },
  "Name an Oasis song": { where: artistSong("Q382890"), tiers: [30, 12] },
  "Name a Frank Sinatra song": { where: artistSong("Q40912"), tiers: [30, 12] },
  "Name a Led Zeppelin song": { where: artistSong("Q2331"), tiers: [30, 12] },
  "Name a Radiohead song": { where: artistSong("Q44190"), tiers: [30, 12] },
  "Name a song by The Who": { where: artistSong("Q93346"), tiers: [30, 12] },
  // (Shakespeare's plays are filed as "dramatic work", which the older rule left out: it didn't accept Hamlet)
  "Name a Shakespeare play": { where: "?i wdt:P50 wd:Q692; wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q25379 wd:Q116476516 }", tiers: [40, 20] },
  "Name an Office (US) character": { where: `${CHARACTER} { ?i wdt:P1441 wd:Q23831. } UNION { ?i wdt:P1080 wd:Q23831. }`, tiers: [20, 8] },
  "Name a Lord of the Rings character": { where: `${CHARACTER} ?i wdt:P1441 ?w. ?w (wdt:P361|wdt:P179|wdt:P144)* wd:Q15228.`, tiers: [40, 15] },
};
// Rules tried in the audit that failed their live test (tools/rule-tests.mjs: 5+ right answers accepted, every
// wrong one rejected, a median lookup under the live check's 3 seconds). They stay written out above as a record
// but aren't used: their prompts have no rule and are retired. The result is the reason.
export const DROPPED = {
  "Name a Frank Sinatra song": "repair tried and dropped: accepts 4 of 7 (his best-known recordings are covers, filed under their writers, not under Sinatra); the older rule and the 184-answer list stay",
  "Name a famous queen": "rule tried and dropped: right answers match, but the lookup takes 3.2–3.5 s (over the live check's 3 s); the older rule accepted 3 of 7",
  "Name a city on the Mediterranean Sea": "rule tried and dropped: right answers match, but the lookup takes 3.2–4.3 s (over the live check's 3 s)",
  "Name a Frank Ocean, Khalid or Daniel Caesar song": "rule tried and dropped: accepts 2 of 9 well-known songs (most aren't on Wikidata as items)",
  "Name an animal at the zoo": "rule tried and dropped: the walk through the animal family tree times out (0 of 7 found in 15 s)",
  "Name a Ford model": "rule tried and dropped: accepts 3 of 7 (F-150, Model T, Explorer, GT40 are filed as truck or race-car series, not car models)",
  "Name a hybrid car": "rule tried and dropped: accepts 1 of 7 (hybrids aren't marked by power source)",
  "Name a BMW model": "rule tried and dropped: accepts 3 of 7 (3, 5 and 7 Series and Z4 aren't filed under BMW's brand)",
  "Name a Christmas movie character": "rule tried and dropped: accepts 2 of 7 and lets James Bond in",
  "Name a Christmas food or treat": "rule tried and dropped: accepts 4 of 7 (mince pie, gingerbread, lebkuchen aren't marked as Christmas food)",
  "Name a car TV show or channel": "rule tried and dropped: accepts 3 of 7 (car shows have no genre of their own)",
  "Name a character in The Nightmare Before Christmas": "rule tried and dropped: accepts 3 of 7 (Jack Skellington, Sally, Zero aren't linked to the film)",
  "Name a character in Home Alone": "rule tried and dropped: accepts 4 of 7 (most of the family isn't on Wikidata)",
  "Name a Christmas food from another country": "rule tried and dropped: accepts 4 of 7",
  "Name a Christmas cookie or sweet": "rule tried and dropped: accepts 2 of 7",
  "Name a city with a famous Christmas market or tree": "rule tried and dropped: accepts 4 of 7 (Vienna, Cologne, Prague's markets aren't linked to their cities)",
  "Name a Christmas creature or monster": "rule tried and dropped: accepts 1 of 7 (Krampus, Yule Cat, Gryla have no shared class)",
  "Name a Christmas decoration": "rule tried and dropped: accepts 4 of 7 (wreath, Advent wreath, nativity scene aren't filed as decorations)",
  "Name a poem or story about Santa": "rule tried and dropped: accepts 2 of 7",
  "Name a famous elf": "rule tried and dropped: the class-name match takes 3.8 s (over the live check's 3 s)",
  "Name a song from a Christmas movie": "rule tried and dropped: accepts 0 of 7 (songs aren't linked to the films they're in)",
};
export const TRIED_SOURCES = Object.fromEntries(Object.entries(R).map(([q, s]) => [q, { checkOnly: true, ...s }]));
export const AUDIT_SOURCES = Object.fromEntries(Object.entries(TRIED_SOURCES).filter(([q]) => !DROPPED[q]));

// Prompts in play that can't connect to Wikidata, and why (tools/retire.mjs retires them: no rule). Word games
// ("rhymes with", "a word with qu"...) aren't listed: they're judged by a dictionary in WORD PLAY, never Wikidata.
const OPEN = "open-ended \"something…\" set: no class or property captures the answers";
const SUBJ = "subjective: whether an answer fits is opinion, not a fact Wikidata records";
const NOPROP = "no class or property found that describes the answers";
export const NOT_CONNECTABLE = {
  "Name a snack": OPEN + " (the old rule accepted pizza and missed chips, pretzels, candy)",
  "Name a crisp or chip flavour": "flavours are combinations of words, not Wikidata items",
  "Name an animal you'd see on safari": NOPROP + " (no property says where an animal can be seen on safari)",
  "Name an animal with stripes": NOPROP + " (coat pattern isn't recorded for animals)",
  "Name a famous movie villain": NOPROP + " (villains aren't marked: Darth Vader is filed only as a Star Wars character)",
  "Name a basketball term": NOPROP,
  "Name something you find in a bathroom": OPEN, "Name something you find in a fridge": OPEN, "Name something you find in a garage": OPEN,
  "Name something you find in a school": OPEN, "Name something with wheels": OPEN, "Name something that flies": OPEN,
  "Name something that's red": SUBJ, "Name something at a birthday party": OPEN, "Name something at a playground": OPEN,
  "Name a household chore": OPEN, "Name something you pack for a holiday": OPEN, "Name something you take camping": OPEN,
  "Name something you take to the beach": OPEN,
  "Name a luxury car brand": SUBJ, "Name a classic car": SUBJ,
  "Name a car brand with an animal on its logo": NOPROP + " (what a logo shows isn't recorded)",
  "Name a drivetrain or drive layout": NOPROP, "Name a type of transmission": NOPROP, "Name a car fluid": NOPROP,
  "Name a part of a car's exhaust": NOPROP, "Name a part of a car's body": NOPROP, "Name a part of a car's brakes": NOPROP,
  "Name a part of a car's suspension": NOPROP, "Name an electrical part of a car": NOPROP, "Name a sensor in a car": NOPROP,
  "Name a car feature or option": OPEN, "Name a car safety feature": OPEN, "Name a type of tire": NOPROP,
  "Name a car maintenance job": OPEN, "Name something you check before a road trip": OPEN,
  "Name a reason a car won't start": OPEN, "Name a sound a broken car makes": OPEN, "Name a dashboard warning light": NOPROP,
  "Name a performance car mod": OPEN, "Name a racing term": NOPROP,
  "Name a holiday character": NOPROP,
  "Name something people do on Christmas morning": OPEN, "Name something in Santa's workshop": OPEN,
  "Name something you'd find in a Christmas stocking": OPEN, "Name one of Santa's reindeer": NOPROP,
  "Name something you need to build a snowman": OPEN, "Name something associated with Santa Claus": SUBJ,
  "Name something a kid says on Christmas morning": OPEN,
  "Name something left out for Santa": OPEN, "Name something Santa wears": OPEN,
  "Name another name for Santa Claus": "the answers are other names of one figure, not separate items",
  "Name something you'd see at the North Pole": OPEN, "Name a place said to be Santa's home": NOPROP,
  "Name a country where Christmas is in January": NOPROP + " (which calendar a country's churches keep isn't recorded)",
  "Name a way to say Merry Christmas in another language": "the answers are phrases, not Wikidata items",
  "Name a country that's home to reindeer": NOPROP + " (a species' countries aren't listed as a property)",
  "Name something from the Nativity story": OPEN,
  "Name a gift from The Twelve Days of Christmas": "the answers are song lyrics, not Wikidata items",
  "Name a country on the equator": NOPROP + " (a country's coordinates are one point, so the equator test can't be made)",
};
// the daily-pool "something…" prompts (wild/, adjd/, verbd/, assocd/, placed/): open-ended or subjective by design
export const notConnectableReason = (prompt, family) => NOT_CONNECTABLE[prompt] || DROPPED[prompt]
  || (/^Name a word\b/i.test(prompt) ? "word game: there is no Wikidata class of words with a given spelling" : null)
  || (/^(adjd|assocd)\//.test(family) ? SUBJ : /^(wild|verbd|placed)\//.test(family) ? OPEN : null);

# VROOMILLION prompt audit: report

Every prompt family and wording that was in play (and every CHRISTMAS prompt) was checked against live Wikidata. Full table: [vroomillion-prompt-audit.md](vroomillion-prompt-audit.md).

- Wordings audited: **2349** in 2169 families.
- In play now: **1795** wordings, every one with a Wikidata rule (1637 families).
- Retired: **554** wordings (425 of them word games, which WORD PLAY keeps).
- Rules written or repaired in this audit: **81**, every one passing its live test; 21 more were tried and dropped (their prompts are retired, or keep an older rule).
- Floor: a rule should match at least **50** Wikidata items, and a list hold at least min(50, items) answers.

## Decisions and edge cases

- **What retires a prompt.** A family is retired when none of its wordings has a Wikidata rule; a wording without one is retired inside a family that keeps others (the game deals a family's ruled wordings only). Before, a family stayed in play with a long enough written list.
- **WORD PLAY.** Word games can't connect to Wikidata, so they're retired from every Wikidata-checked mode. WORD PLAY judges them against a dictionary and keeps dealing them, as before (`WORD_RETIRED`).
- **CHRISTMAS** now skips retired families like every other mode: 18 families stay in play, down from 48. Races still deal 7 prompts.
- **Daily races.** Every day of the 79-day cycle deals exactly the same race as before (checked day by day), so no played day changed. No family in the saved order or extras was retired, so no line needed a swap.
- **Rules that win.** A rule written in this audit replaces an older rule for the same prompt in `src/answer-classes.js` (the older rules for fast food, university, robot… had failed their tests: fast food let in Toyota, Walmart, IKEA).
- **Speed.** The live check gives Wikidata about 3 seconds. A rule that's right but slower (Mediterranean cities, famous elves, famous queens) was dropped: for players it would time out.
- **Toyota models** accept "Lexus RX" and "Lexus LS": Wikidata matches them to the Toyota Harrier and Celsior, the same cars under Toyota's name in Japan.
- **Frank Sinatra songs**: his best-known recordings are covers, filed under their writers, so no rule by performer finds them. The prompt keeps its older narrow rule and its 184-answer list.
- **ONE IN A VROOMILLION** in the code matches "exactly one per prompt" (see below), except a list of TRAFFIC answers only, which had none: those 247 lists were each given one.

## Retired prompts and why

A family is retired when none of its wordings can connect to Wikidata; a single wording is retired when its family stays in play through others (`catalog/retired.js`: RETIRED, RETIRED_PROMPTS). Their files are kept.

| family | wording | pools | why |
|---|---|---|---|
| snack/snack | Name a snack | main | open-ended "something…" set: no class or property captures the answers (the old rule accepted pizza and missed chips, pretzels, candy) |
| snack/snack | Name a crisp or chip flavour | main | flavours are combinations of words, not Wikidata items |
| mammal/mammal | Name an animal you'd see on safari | main | no class or property found that describes the answers (no property says where an animal can be seen on safari) |
| mammal/mammal | Name an animal at the zoo | main | rule tried and dropped: the walk through the animal family tree times out (0 of 7 found in 15 s) |
| mammal/mammal | Name an animal with stripes | main | no class or property found that describes the answers (coat pattern isn't recorded for animals) |
| leader/uk | Name a famous queen | main | rule tried and dropped: right answers match, but the lookup takes 3.2–3.5 s (over the live check's 3 s); the older rule accepted 3 of 7 |
| movie/villain | Name a famous movie villain | main | no class or property found that describes the answers (villains aren't marked: Darth Vader is filed only as a Star Wars character) |
| sportterm/basketball | Name a basketball term | main sport | no class or property found that describes the answers |
| object/bathroom | Name something you find in a bathroom | main | open-ended "something…" set: no class or property captures the answers |
| object/fridge | Name something you find in a fridge | main | open-ended "something…" set: no class or property captures the answers |
| object/garage | Name something you find in a garage | main | open-ended "something…" set: no class or property captures the answers |
| object/school | Name something you find in a school | main | open-ended "something…" set: no class or property captures the answers |
| vehicle/vehicle | Name something with wheels | main | open-ended "something…" set: no class or property captures the answers |
| vehicle/aircraft | Name something that flies | main | open-ended "something…" set: no class or property captures the answers |
| wild/red | Name something that's red | main | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| wild/party | Name something at a birthday party | main | open-ended "something…" set: no class or property captures the answers |
| wild/playground | Name something at a playground | main | open-ended "something…" set: no class or property captures the answers |
| wild/chore | Name a household chore | main | open-ended "something…" set: no class or property captures the answers |
| wild/pack | Name something you pack for a holiday | main | open-ended "something…" set: no class or property captures the answers |
| wild/pack | Name something you take camping | main | open-ended "something…" set: no class or property captures the answers |
| wild/pack | Name something you take to the beach | main | open-ended "something…" set: no class or property captures the answers |
| maker/luxury | Name a luxury car brand | car | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| maker/animal | Name a car brand with an animal on its logo | car | no class or property found that describes the answers (what a logo shows isn't recorded) |
| model/ford | Name a Ford model | car | rule tried and dropped: accepts 3 of 7 (F-150, Model T, Explorer, GT40 are filed as truck or race-car series, not car models) |
| model/ford | Name a BMW model | car | rule tried and dropped: accepts 3 of 7 (3, 5 and 7 Series and Z4 aren't filed under BMW's brand) |
| model/electric | Name a hybrid car | car | rule tried and dropped: accepts 1 of 7 (hybrids aren't marked by power source) |
| model/classic | Name a classic car | car | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| engine/layout | Name a drivetrain or drive layout | car | no class or property found that describes the answers |
| engine/transmission | Name a type of transmission | car | no class or property found that describes the answers |
| engine/fuel | Name a car fluid | car | no class or property found that describes the answers |
| engine/exhaust | Name a part of a car's exhaust | car | no class or property found that describes the answers |
| parts/body | Name a part of a car's body | car | no class or property found that describes the answers |
| parts/brakes | Name a part of a car's brakes | car | no class or property found that describes the answers |
| parts/brakes | Name a part of a car's suspension | car | no class or property found that describes the answers |
| parts/electrical | Name an electrical part of a car | car | no class or property found that describes the answers |
| parts/electrical | Name a sensor in a car | car | no class or property found that describes the answers |
| parts/inside | Name a car feature or option | car | open-ended "something…" set: no class or property captures the answers |
| parts/safety | Name a car safety feature | car | open-ended "something…" set: no class or property captures the answers |
| parts/tire | Name a type of tire | car | no class or property found that describes the answers |
| care/maintenance | Name a car maintenance job | car | open-ended "something…" set: no class or property captures the answers |
| care/maintenance | Name something you check before a road trip | car | open-ended "something…" set: no class or property captures the answers |
| care/wontstart | Name a reason a car won't start | car | open-ended "something…" set: no class or property captures the answers |
| care/wontstart | Name a sound a broken car makes | car | open-ended "something…" set: no class or property captures the answers |
| care/warning | Name a dashboard warning light | car | no class or property found that describes the answers |
| care/mods | Name a performance car mod | car | open-ended "something…" set: no class or property captures the answers |
| racing/term | Name a racing term | car | no class or property found that describes the answers |
| culture/show | Name a car TV show or channel | car | rule tried and dropped: accepts 3 of 7 (car shows have no genre of their own) |
| object/christmas | Name a Christmas decoration | daily xmas | rule tried and dropped: accepts 4 of 7 (wreath, Advent wreath, nativity scene aren't filed as decorations) |
| wild/blow | Name something you blow | daily | open-ended "something…" set: no class or property captures the answers |
| wild/kids | Name something kids collect | daily | open-ended "something…" set: no class or property captures the answers |
| wild/sounds | Name a sound in the city | daily | open-ended "something…" set: no class or property captures the answers |
| wild/fair | Name something at a county fair | daily | open-ended "something…" set: no class or property captures the answers |
| people/santa | Name a holiday character | daily xmas | no class or property found that describes the answers |
| movie/christmas2 | Name a Christmas movie character | daily xmas | rule tried and dropped: accepts 2 of 7 and lets James Bond in |
| wild/mom | Name something a mom always says | daily | open-ended "something…" set: no class or property captures the answers |
| wild/smile | Name something that makes people smile | daily | open-ended "something…" set: no class or property captures the answers |
| foodsit/christmas | Name a Christmas food or treat | main xmas | rule tried and dropped: accepts 4 of 7 (mince pie, gingerbread, lebkuchen aren't marked as Christmas food) |
| whenbored/christmas | Name something people do on Christmas morning | main xmas | open-ended "something…" set: no class or property captures the answers |
| findin/santa | Name something in Santa's workshop | main xmas | open-ended "something…" set: no class or property captures the answers |
| findin/stocking | Name something you'd find in a Christmas stocking | main xmas | open-ended "something…" set: no class or property captures the answers |
| set/reindeer | Name one of Santa's reindeer | main xmas | no class or property found that describes the answers |
| verbd/point | Name something people point at | daily | open-ended "something…" set: no class or property captures the answers |
| verbd/sing | Name something people sing | daily | open-ended "something…" set: no class or property captures the answers |
| verbd/whistle | Name something people whistle, hum or yell | daily | open-ended "something…" set: no class or property captures the answers |
| adjd/bumpy | Name something bumpy | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| adjd/rare | Name something that's rare | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| adjd/boring | Name something boring | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| adjd/magical | Name something magical | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| assocd/russia | Name something associated with Russia | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| assocd/spain | Name something associated with Spain | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| assocd/scotland | Name something associated with Scotland | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| assocd/safari | Name something associated with a safari | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| assocd/coffee | Name something associated with coffee | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| assocd/rome | Name something associated with ancient Rome | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| placed/prom | Name something associated with prom | daily | open-ended "something…" set: no class or property captures the answers |
| placed/vet | Name something at a vet's office | daily | open-ended "something…" set: no class or property captures the answers |
| placed/skatepark | Name something at a skate park or water park | daily | open-ended "something…" set: no class or property captures the answers |
| placed/bookstore | Name something at a bookstore or music store | daily | open-ended "something…" set: no class or property captures the answers |
| need/snowman | Name something you need to build a snowman | daily xmas | open-ended "something…" set: no class or property captures the answers |
| assocd/florida | Name something associated with Florida | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| assocperson/santa | Name something associated with Santa Claus | daily xmas | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| placed/emergency | Name something in an emergency kit | daily | open-ended "something…" set: no class or property captures the answers |
| placed/renfair | Name something at a renaissance fair or comic con | daily | open-ended "something…" set: no class or property captures the answers |
| placed/musicclass | Name something in a music class | daily | open-ended "something…" set: no class or property captures the answers |
| verbd/dry | Name something you dry | daily | open-ended "something…" set: no class or property captures the answers |
| verbd/dye | Name something people dye or color | daily | open-ended "something…" set: no class or property captures the answers |
| verbd/rescue | Name something people rescue or adopt | daily | open-ended "something…" set: no class or property captures the answers |
| verbd/close | Name something you close or lock | daily | open-ended "something…" set: no class or property captures the answers |
| adjd/itchy | Name something itchy | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| adjd/sweaty | Name something sweaty or dirty | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| adjd/broken | Name something that's often broken | daily | subjective: whether an answer fits is opinion, not a fact Wikidata records |
| sayd3/christmas | Name something a kid says on Christmas morning | daily xmas | open-ended "something…" set: no class or property captures the answers |
| contains/qu | Name a word with "qu" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/x | Name a word with an "x" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/z | Name a word with a "z" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/oo | Name a word with "oo" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| songe/frankocean | Name a Frank Ocean, Khalid or Daniel Caesar song | daily music | rule tried and dropped: accepts 2 of 9 well-known songs (most aren't on Wikidata as items) |
| contains/ice | Name a word with "ice" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/one | Name a word with "one" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/pet | Name a word with "pet" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/and | Name a word with "and" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/own | Name a word with "own" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/ill | Name a word with "ill" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/row | Name a word with "row" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/eat | Name a word with "eat" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/use | Name a word with "use" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/ten | Name a word with "ten" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| contains/hat | Name a word with "hat" in it | daily | word game: there is no Wikidata class of words with a given spelling |
| gtriv/countryontheequator | Name a country on the equator | geo | no class or property found that describes the answers (a country's coordinates are one point, so the equator test can't be made) |
| gtriv/cityonthemediterraneanse | Name a city on the Mediterranean Sea | geo | rule tried and dropped: right answers match, but the lookup takes 3.2–4.3 s (over the live check's 3 s) |
| xmasmovies/characterinthenightmarebeforechristmas | Name a character in The Nightmare Before Christmas | xmas | rule tried and dropped: accepts 3 of 7 (Jack Skellington, Sally, Zero aren't linked to the film) |
| xmasmovies/characterinhomealone | Name a character in Home Alone | xmas | rule tried and dropped: accepts 4 of 7 (most of the family isn't on Wikidata) |
| xmassongs/songfromachristmasmovie | Name a song from a Christmas movie | xmas | rule tried and dropped: accepts 0 of 7 (songs aren't linked to the films they're in) |
| xmassanta/namesomethingleftoutforsanta | Name something left out for Santa | xmas | open-ended "something…" set: no class or property captures the answers |
| xmassanta/namesomethingsantawears | Name something Santa wears | xmas | open-ended "something…" set: no class or property captures the answers |
| xmassanta/nameanothernameforsantaclaus | Name another name for Santa Claus | xmas | the answers are other names of one figure, not separate items |
| xmassanta/famouself | Name a famous elf | xmas | rule tried and dropped: the class-name match takes 3.8 s (over the live check's 3 s) |
| xmassanta/namesomethingyoudseeatthenorthpole | Name something you'd see at the North Pole | xmas | open-ended "something…" set: no class or property captures the answers |
| xmassanta/placesaidtobesantashome | Name a place said to be Santa's home | xmas | no class or property found that describes the answers |
| xmassanta/christmascreatureormonster | Name a Christmas creature or monster | xmas | rule tried and dropped: accepts 1 of 7 (Krampus, Yule Cat, Gryla have no shared class) |
| xmassanta/poemorstoryaboutsanta | Name a poem or story about Santa | xmas | rule tried and dropped: accepts 2 of 7 |
| xmasworld/christmasfoodfromanothercountry | Name a Christmas food from another country | xmas | rule tried and dropped: accepts 4 of 7 |
| xmasworld/countrywherechristmasisinjanuary | Name a country where Christmas is in January | xmas | no class or property found that describes the answers (which calendar a country's churches keep isn't recorded) |
| xmasworld/waytosaymerrychristmasinanotherlanguage | Name a way to say Merry Christmas in another language | xmas | the answers are phrases, not Wikidata items |
| xmasworld/citywithafamouschristmasmarketortree | Name a city with a famous Christmas market or tree | xmas | rule tried and dropped: accepts 4 of 7 (Vienna, Cologne, Prague's markets aren't linked to their cities) |
| xmasworld/countrythatshometoreindeer | Name a country that's home to reindeer | xmas | no class or property found that describes the answers (a species' countries aren't listed as a property) |
| xmasworld/namesomethingfromthenativitystory | Name something from the Nativity story | xmas | open-ended "something…" set: no class or property captures the answers |
| xmasworld/giftfromthetwelvedaysofchristmas | Name a gift from The Twelve Days of Christmas | xmas | the answers are song lyrics, not Wikidata items |
| xmasfestive/christmascookieorsweet | Name a Christmas cookie or sweet | xmas | rule tried and dropped: accepts 2 of 7 |

Word games (425 wordings: "a word with \"qu\" in it", "rhymes with"…) can't connect to Wikidata: there is no class of "words containing qu". Every Wikidata-checked mode already left them out; they are retired from all of them, and only WORD PLAY, which judges them against a dictionary, still deals them (minus those with only a short hand-written list, as before).

## Rules added or changed, with test results

Each rule was run through the live check's own query (src/check.js `checkQuery`, entity search then the rule, then its exclude / titleRx filters). Pass = at least 5 right answers accepted and every wrong one rejected.

| wording | result | right answers accepted | wrong answers rejected | rule (`where`) |
|---|---|---|---|---|
| Name a British car brand | PASS | 6/7 (missed: Lotus) | 6/6: BMW, Ferrari, Toyota, Ford, Volvo, Peugeot | `?i wdt:P17\|wdt:P495 wd:Q145. ?i wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 }` |
| Name a Chevrolet model | PASS | 7/7 | 6/6: Ford Mustang, Toyota Corolla, Dodge Charger, Honda Accord, Ford F-150, BMW X5 | `{ ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. } { ?i wdt:P1716 wd:Q29570. } UNION { ?i wdt:P176 ?mk; rdfs…` |
| Name a Christmas carol | PASS | 6/7 (missed: Silent Night) | 6/6: Bohemian Rhapsody, Thriller, Hey Jude, Imagine, Yesterday, Let It Go | `{ ?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q503354 } } UNION { ?i wdt:P136 wd:Q503354. }` |
| Name a Christmas cartoon or TV special | PASS | 6/7 (missed: Santa Claus Is Comin' to Town) | 6/6: Home Alone, Elf, The Simpsons, Frozen, Toy Story, SpongeBob SquarePants | `?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q1261214 wd:Q506240 wd:Q202866 wd:Q21191270 } { ?i wdt:P136 ?g. VALUES ?g { wd:Q28026639 } } UNION {…` |
| Name a Christmas movie from 2000 or later | PASS | 5/7 (missed: Elf, Klaus) | 6/6: Home Alone, A Christmas Story, It's a Wonderful Life, Scrooged, Titanic, Avatar | `?i wdt:P31/wdt:P279* wd:Q11424. ?i wdt:P136 wd:Q28026639; wdt:P577 ?d. FILTER(YEAR(?d) >= 2000) FILTER NOT EXISTS { ?i wdt:P577 ?d0. FILTER(…` |
| Name a Christmas movie from the '80s or '90s | PASS | 7/7 | 6/6: Elf, The Polar Express, Love Actually, It's a Wonderful Life, Holiday Inn, Titanic | `?i wdt:P31/wdt:P279* wd:Q11424. ?i wdt:P136 wd:Q28026639; wdt:P577 ?d. FILTER(YEAR(?d) >= 1980 && YEAR(?d) <= 1999) FILTER NOT EXISTS { ?i w…` |
| Name a Christmas pop song | PASS | 5/7 (missed: Last Christmas, Mistletoe) | 6/6: Bohemian Rhapsody, Thriller, Shape of You, Hey Jude, Imagine, Let It Go | `{ { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. ?i wdt:P175 ?perf. } } ?i …` |
| Name a Christmas tradition from another country | PASS | 6/8 (missed: Krampusnacht, Saint Lucy's Day) | 6/6: Halloween, Thanksgiving, Diwali, Ramadan, pizza, Oktoberfest | `?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q717040 }` |
| Name a Christmas tradition | PASS | 8/8 | 6/6: Halloween, Easter egg, pizza, football, Thanksgiving, fireworks | `?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q717040 }` |
| Name a Disney character | PASS | 7/7 | 6/6: Bugs Bunny, Shrek, SpongeBob SquarePants, Homer Simpson, Superman, Pikachu | `?i wdt:P31/wdt:P279* wd:Q95074. { ?i wdt:P31 ?dk. VALUES ?dk { wd:Q112078124 wd:Q112161269 } } UNION { ?i wdt:P4584 ?w. ?w wdt:P272 ?s. VALU…` |
| Name a Disney princess | PASS | 6/7 (missed: Belle) | 6/6: Elsa, Fiona, Princess Peach, Princess Leia, Anastasia, Zelda | `VALUES ?i { wd:Q2739228 wd:Q2559332 wd:Q519034 wd:Q892442 wd:Q2502489 wd:Q951483 wd:Q2625989 wd:Q246838 wd:Q958289 wd:Q4902053 wd:Q6819227 w…` exact |
| Name a Disney song | PASS | 6/10 (missed: A Whole New World, Be Our Guest, Colors of the Wind, Part of Your World) | 6/6: Bohemian Rhapsody, Thriller, Hey Jude, Imagine, Yesterday, Hotel California | `{ { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. ?i wdt:P175 ?perf. } } ?i …` |
| Name a Dua Lipa song | PASS | 7/7 | 6/6: Bad Guy, Shake It Off, Rolling in the Deep, Firework, Toxic, Flowers | `?i wdt:P175 wd:Q21914464. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Formula 1 world champion | PASS | 6/7 (missed: Niki Lauda) | 6/6: Stirling Moss, Charles Leclerc, Valentino Rossi, Dale Earnhardt, Rubens Barrichello, Mark Webber | `?s wdt:P3450 wd:Q1968; wdt:P1346 ?i. ?i wdt:P31 wd:Q5.` |
| Name a German car brand | PASS | 7/7 | 6/6: Toyota, Ferrari, Ford, Volvo, Renault, Fiat | `?i wdt:P17\|wdt:P495 wd:Q183. ?i wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 }` |
| Name a Green Day song | PASS | 6/7 (missed: Holiday) | 6/6: Mr. Brightside, All the Small Things, Smells Like Teen Spirit, Seven Nation Army, Wonderwall, Creep | `?i wdt:P175 wd:Q47871. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Harry Styles song | PASS | 6/7 (missed: Golden) | 6/6: What Makes You Beautiful, Shape of You, Blinding Lights, Levitating, Bad Guy, Stay | `?i wdt:P175 wd:Q3626966. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Honda model | PASS | 6/7 (missed: Honda S2000) | 6/6: Toyota Camry, Nissan Altima, Ford Focus, Nissan Sentra, Mazda 3, Subaru Outback | `{ ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. } { ?i wdt:P1716 wd:Q9584. } UNION { ?i wdt:P176 ?mk; rdfs:…` |
| Name a JDM car | PASS | 5/7 (missed: Mazda RX-7, Mitsubishi Lancer Evolution) | 6/6: Ford Mustang, BMW M3, Hyundai i30, Volkswagen Golf, Ferrari F40, Chevrolet Corvette | `{ ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. } ?i wdt:P176 ?mk. ?mk wdt:P17 wd:Q17.` |
| Name a Japanese car brand | PASS | 7/7 | 6/6: Hyundai, Kia, Ford, BMW, Ferrari, Tesla | `?i wdt:P17\|wdt:P495 wd:Q17. ?i wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 }` |
| Name a Led Zeppelin song | PASS | 7/7 | 6/6: Paranoid, Hotel California, Free Bird, Smoke on the Water, Comfortably Numb, Bohemian Rhapsody | `?i wdt:P175 wd:Q2331. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Lord of the Rings character | PASS | 7/7 | 6/6: Harry Potter, Dumbledore, Luke Skywalker, Jon Snow, Aslan, Tyrion Lannister | `?i wdt:P31/wdt:P279* wd:Q95074. ?i wdt:P1441 ?w. ?w (wdt:P361\|wdt:P179\|wdt:P144)* wd:Q15228.` |
| Name a Metallica song | PASS | 6/7 (missed: One) | 6/6: Paranoid, Back in Black, Highway to Hell, Smoke on the Water, Iron Man, Crazy Train | `?i wdt:P175 wd:Q15920. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Nirvana song | PASS | 6/7 (missed: Rape Me) | 6/6: Black Hole Sun, Creep, Jeremy, Even Flow, Plush, Basket Case | `?i wdt:P175 wd:Q11649. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Nordic country | PASS | 5/5 | 6/6: Germany, Estonia, Netherlands, Russia, Scotland, Poland | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } ?i wdt:P361 wd:Q52062.` |
| Name a Queen song | PASS | 7/7 | 6/6: Hey Jude, Stairway to Heaven, Imagine, Thriller, Hotel California, Smells Like Teen Spirit | `?i wdt:P175 wd:Q15862. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Radiohead song | PASS | 7/7 | 6/6: Wonderwall, Yellow, Song 2, Bitter Sweet Symphony, Teardrop, Smells Like Teen Spirit | `?i wdt:P175 wd:Q44190. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Sabrina Carpenter song | PASS | 6/7 (missed: Nonsense) | 6/6: Drivers License, Good 4 U, Anti-Hero, Flowers, Vampire, Houdini | `?i wdt:P175 wd:Q7396400. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a Shakespeare play | PASS | 7/7 | 6/6: Doctor Faustus, The Importance of Being Earnest, Death of a Salesman, Pygmalion, Paradise Lost, Venus and Adonis | `?i wdt:P50 wd:Q692; wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q25379 wd:Q116476516 }` |
| Name a Toyota model | PASS | 7/7 | 6/6: Honda Civic, Nissan Skyline, Ford Focus, Mazda MX-5, Nissan Altima, Subaru Impreza | `{ ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. } { ?i wdt:P1716 wd:Q53268. } UNION { ?i wdt:P176 ?mk; rdfs…` |
| Name a US state capital that isn't the state's biggest city | PASS | 6/7 (missed: Austin) | 6/6: Boston, Denver, Phoenix, Los Angeles, Atlanta, Honolulu | `VALUES ?i { wd:Q24861 wd:Q28515 wd:Q28180 wd:Q28218 wd:Q16559 wd:Q42735 wd:Q28848 wd:Q38555 wd:Q18013 wd:Q28237 wd:Q40881 wd:Q28603 wd:Q2826…` |
| Name a Whitney Houston song | PASS | 7/7 | 6/6: My Heart Will Go On, Hero, Respect, Vision of Love, Like a Virgin, Halo | `?i wdt:P175 wd:Q34389. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a bird of prey | PASS | 7/7 | 6/6: robin, penguin, parrot, swan, chicken, pigeon | `?i (wdt:P171\|wdt:P279)+ ?o. VALUES ?o { wd:Q21736 wd:Q25370 wd:Q25222 }` |
| Name a capital that isn't its country's biggest city | PASS | 6/7 (missed: Bern) | 6/6: Paris, London, Tokyo, Madrid, Moscow, Sydney | `VALUES ?i { wd:Q61 wd:Q70 wd:Q987 wd:Q1140136 wd:Q167551 wd:Q1519 wd:Q1362 wd:Q239 wd:Q1491 wd:Q1520 wd:Q1848 wd:Q1858 wd:Q956 wd:Q1844 wd:Q…` |
| Name a car company founder | PASS | 7/7 | 6/6: Bill Gates, Steve Jobs, Lewis Hamilton, Albert Einstein, Walt Disney, Mark Zuckerberg | `?c wdt:P112 ?i. ?c wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 } ?i wdt:P31 wd:Q5.` |
| Name a car designer or engineer | PASS | 6/7 (missed: Adrian Newey) | 6/6: Lewis Hamilton, Bill Gates, Leonardo da Vinci, Steve Jobs, Michael Schumacher, Albert Einstein | `?i wdt:P31 wd:Q5. { ?i wdt:P106/wdt:P279* ?o. VALUES ?o { wd:Q11295636 wd:Q48351861 } } UNION { ?i wdt:P800 ?w. ?w wdt:P31/wdt:P279* ?ck. VA…` |
| Name a car with an animal name | PASS | 6/7 (missed: Volkswagen Rabbit) | 6/6: Toyota Corolla, Honda Civic, Ford Focus, BMW 3 Series, Ferrari F40, Tesla Model S | `{ ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. }` titleRx |
| Name a character in A Christmas Carol | PASS | 6/7 (missed: Fezziwig) | 6/6: Oliver Twist, the Grinch, Santa Claus, Kevin McCallister, Sherlock Holmes, Harry Potter | `?i wdt:P31/wdt:P279* wd:Q95074. ?i wdt:P1441 wd:Q62879.` |
| Name a country in the European Union | PASS | 5/7 (missed: Italy, Spain) | 6/6: Switzerland, Norway, United Kingdom, Turkey, Iceland, Serbia | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } ?i p:P463 ?eu. ?eu ps:P463 wd:Q458. FILTER NOT EXISTS { ?eu pq:P582 ?left. }` |
| Name a country that borders Brazil | PASS | 7/7 | 6/6: Chile, Ecuador, Mexico, Portugal, Cuba, Spain | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } wd:Q155 p:P47 ?bst. ?bst ps:P47 ?i. FILTER NOT EXISTS { ?bst (pq:P31\|pq:P5102)…` |
| Name a country that borders China | PASS | 7/7 | 6/6: Japan, Thailand, Australia, South Korea, Indonesia, Brazil | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } wd:Q148 p:P47 ?bst. ?bst ps:P47 ?i. FILTER NOT EXISTS { ?bst (pq:P31\|pq:P5102)…` |
| Name a country that borders France | PASS | 7/7 | 6/6: Portugal, Austria, Ireland, England, Poland, Denmark | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } wd:Q142 p:P47 ?bst. ?bst ps:P47 ?i. FILTER NOT EXISTS { ?bst (pq:P31\|pq:P5102)…` exclude |
| Name a country that borders Germany | PASS | 6/7 (missed: Poland) | 6/6: Italy, Spain, Hungary, Sweden, Slovakia, Norway | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } wd:Q183 p:P47 ?bst. ?bst ps:P47 ?i. FILTER NOT EXISTS { ?bst (pq:P31\|pq:P5102)…` exclude |
| Name a country that borders Russia | PASS | 7/7 | 6/6: Germany, Japan, Sweden, Canada, Turkey, Romania | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } wd:Q159 p:P47 ?bst. ?bst ps:P47 ?i. FILTER NOT EXISTS { ?bst (pq:P31\|pq:P5102)…` exclude |
| Name a country where Christmas is in summer | PASS | 7/7 | 6/6: Canada, Russia, Norway, Germany, United States, Japan | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } ?i p:P625/psv:P625/wikibase:geoLatitude ?lat. FILTER(?lat < -5)` |
| Name a country where French is spoken | PASS | 7/7 | 6/6: Spain, Germany, Brazil, Mexico, Italy, Netherlands | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } ?i wdt:P37 wd:Q150.` |
| Name a country where Spanish is spoken | PASS | 7/7 | 6/6: Brazil, Portugal, France, Italy, Philippines, Haiti | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } ?i wdt:P37 wd:Q1321.` |
| Name a country where people drive on the left | PASS | 6/7 (missed: Japan) | 6/6: France, United States, Germany, China, Brazil, Canada | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } ?i wdt:P1622 ?side. VALUES ?side { wd:Q11920728 }` |
| Name a country with a red and white flag | PASS | 7/7 | 6/6: France, Italy, United States, Germany, Brazil, Sweden | `?i wdt:P31 wd:Q6256. FILTER NOT EXISTS { ?i wdt:P576 ?gone. } ?i wdt:P163 ?flag. ?flag wdt:P462 wd:Q3142, wd:Q23444. FILTER NOT EXISTS { ?fl…` |
| Name a country with no coastline | PASS | 6/7 (missed: Paraguay) | 6/6: Italy, Peru, Chile, Germany, France, Japan | `?i wdt:P31 wd:Q123480. FILTER NOT EXISTS { ?i wdt:P576 ?gone. }` |
| Name a famous detective | PASS | 6/7 (missed: Inspector Clouseau) | 6/6: James Bond, Harry Potter, Batman, Superman, Darth Vader, Frodo Baggins | `{ ?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q3656924 } } UNION { ?i wdt:P106/wdt:P279* ?o. VALUES ?o { wd:Q842782 wd:Q1058617 } }` |
| Name a famous movie or TV car | PASS | 5/7 (missed: KITT, Bumblebee) | 6/6: Ford Mustang, Toyota Corolla, Batman, Titanic, R2-D2, Millennium Falcon | `{ ?i wdt:P31/wdt:P279* wd:Q15707563. } UNION { ?i wdt:P279+ wd:Q15707563. }` |
| Name a famous robot | PASS | 6/8 (missed: ASIMO, Data) | 6/6: Darth Vader, Superman, Iron Man, Pinocchio, Frankenstein, Spock | `{ ?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q18327510 wd:Q11012 } } UNION { ?i wdt:P31/wdt:P279* ?rc. ?rc rdfs:label ?rl. FILTER(lang(?rl) = "…` |
| Name a famous ship | PASS | 7/7 | 6/6: Boeing 747, Apollo 11, Concorde, Ford Mustang, London, Moby Dick | `?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q11446 wd:Q852190 wd:Q16708006 }` |
| Name a fast food chain | PASS | 8/8 | 7/7: Toyota, Walmart, Coca-Cola, pizza, IKEA, Big Mac, Nike | `{ ?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q18509232 } } UNION { ?i wdt:P452 wd:Q81799. }` |
| Name a football (soccer) position | PASS | 7/7 | 6/6: quarterback, pitcher, point guard, referee, linebacker, shortstop | `wd:Q201330 wdt:P31 ?pk. ?i wdt:P31 ?pk.` |
| Name a kids' TV show | PASS | 6/7 (missed: Dora the Explorer) | 6/6: Breaking Bad, The Sopranos, Game of Thrones, Friends, The Office, Toy Story | `{ ?i wdt:P136/wdt:P279* wd:Q1273568. } UNION { ?i wdt:P31/wdt:P279* wd:Q1273568. } UNION { ?i wdt:P31/wdt:P279* wd:Q5398426; wdt:P449 ?net. …` |
| Name a kind of Christmas tree | PASS | 7/7 | 6/6: oak, maple, palm, birch, willow, apple tree | `?i wdt:P171+ ?g. VALUES ?g { wd:Q25350 wd:Q26782 wd:Q12024 wd:Q158771 } ?i wdt:P105 wd:Q7432.` |
| Name a minivan or people carrier | PASS | 5/7 (missed: Chrysler Pacifica, Kia Carnival) | 6/6: Ford Mustang, Porsche 911, Toyota Corolla, Jeep Wrangler, Ford F-150, Mazda MX-5 | `{ ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. } ?i wdt:P279+ ?mv. VALUES ?mv { wd:Q223189 wd:Q1762136 }` |
| Name a motorsport series or famous race | PASS | 7/7 | 6/6: Tour de France, Wimbledon, Super Bowl, Boston Marathon, Olympic Games, Kentucky Derby | `?i wdt:P641/wdt:P279* wd:Q5367. ?i wdt:P31/wdt:P279* ?ev. VALUES ?ev { wd:Q13406554 wd:Q623109 wd:Q18608583 wd:Q24050099 }` |
| Name a movie with an animal in the title | PASS | 7/7 | 6/6: Titanic, Avatar, Inception, Frozen, The Godfather, Casablanca | `?i wdt:P31/wdt:P279* wd:Q11424.` titleRx |
| Name a muscle car | PASS | 5/7 (missed: Dodge Charger, Chevrolet Chevelle) | 6/6: Toyota Prius, Honda Civic, Ferrari F40, Volkswagen Beetle, Mini Cooper, Tesla Model 3 | `{ ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. } ?i (wdt:P279\|wdt:P31)/wdt:P279* ?mc. VALUES ?mc { wd:Q107…` |
| Name a nut or seed | PASS | 7/7 | 6/6: pizza, apple, carrot, bread, rice, banana | `{ ?i wdt:P279+ ?nk. VALUES ?nk { wd:Q11009 wd:Q40763 } } UNION { ?i wdt:P31 ?nk2. VALUES ?nk2 { wd:Q11009 wd:Q40763 } }` exclude |
| Name a part of an engine | PASS | 6/7 (missed: timing belt) | 6/6: steering wheel, windshield, tire, seat belt, bumper, headlamp | `?i wdt:P361+ ?en. VALUES ?en { wd:Q12757 wd:Q630010 wd:Q44167 }` exact |
| Name a perfume | PASS | 5/7 (missed: Angel, Poison) | 6/6: Coca-Cola, Nike, lipstick, shampoo, Toyota, soap | `{ ?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q131746 } } UNION { ?i wdt:P1056/wdt:P279* wd:Q131746. }` |
| Name a school subject | PASS | 6/7 (missed: physical education) | 6/6: pizza, football, London, teacher, desk, car | `{ ?i wdt:P31/wdt:P279* wd:Q362165. } UNION { ?i wdt:P31 wd:Q11862829. }` exact |
| Name a singer with a famous Christmas album | PASS | 7/7 | 6/6: Eminem, Kurt Cobain, Ozzy Osbourne, Jimi Hendrix, Albert Einstein, Tupac Shakur | `?alb wdt:P31/wdt:P279* wd:Q482994; wdt:P136 wd:Q1443316; wdt:P175 ?i.` |
| Name a song about Santa | PASS | 5/7 (missed: Up on the Housetop, Rudolph the Red-Nosed Reindeer) | 6/6: Silent Night, Jingle Bell Rock, Bohemian Rhapsody, Let It Snow, Thriller, Imagine | `{ ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. ?i wdt:P175 ?perf. }` titleRx |
| Name a song by The Who | PASS | 6/7 (missed: Substitute) | 6/6: Satisfaction, Paint It Black, Sunshine of Your Love, Purple Haze, Layla, Hey Jude | `?i wdt:P175 wd:Q93346. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name a train | PASS | 5/7 (missed: Shinkansen, Hogwarts Express) | 6/6: Boeing 747, Titanic, Ford Model T, Concorde, London Underground station, Grand Central Terminal | `{ { ?i wdt:P31/wdt:P279* wd:Q870. } UNION { ?i wdt:P279+ wd:Q870. } } UNION { ?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q15141321 wd:Q93301 wd…` |
| Name a type of fuel | PASS | 6/7 (missed: ethanol) | 6/6: water, oxygen, engine oil, brake fluid, sand, milk | `{ { ?i wdt:P31/wdt:P279* wd:Q42501. } UNION { ?i wdt:P279+ wd:Q42501. } } UNION { ?i wdt:P366/wdt:P279* wd:Q42501. }` exact |
| Name a type of jewellery | PASS | 7/7 | 6/6: hat, shoe, scarf, glove, sock, belt | `?i wdt:P279+ ?jk. VALUES ?jk { wd:Q161439 wd:Q2142903 }` exact |
| Name a university | PASS | 7/7 | 6/6: Eton College, Google, London, Hogwarts, Phillips Exeter Academy, Microsoft | `?i wdt:P31/wdt:P279* ?k. VALUES ?k { wd:Q3918 }` |
| Name a zodiac sign | PASS | 6/7 (missed: Leo) | 6/6: Orion, Ursa Major, Mars, Dragon, Venus, Cassiopeia | `?i wdt:P31 wd:Q1795024.` exact |
| Name an American car brand | PASS | 6/7 (missed: Tesla) | 6/6: Toyota, BMW, Ferrari, Volvo, Honda, Kia | `?i wdt:P17\|wdt:P495 wd:Q30. ?i wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 }` |
| Name an Italian car brand | PASS | 7/7 | 6/6: BMW, Toyota, Ford, Bugatti, Renault, Seat | `?i wdt:P17\|wdt:P495 wd:Q38. ?i wdt:P31/wdt:P279* ?mk. VALUES ?mk { wd:Q786820 wd:Q10429667 }` |
| Name an NBA team | PASS | 7/7 | 6/6: New York Yankees, Dallas Cowboys, Manchester United, Harlem Globetrotters, Chicago Cubs, Toronto Maple Leafs | `?i wdt:P118 wd:Q155223; wdt:P31/wdt:P279* wd:Q13393265.` |
| Name an Oasis song | PASS | 7/7 | 6/6: Bitter Sweet Symphony, Song 2, Parklife, Creep, Yellow, Common People | `?i wdt:P175 wd:Q382890. { ?i wdt:P31/wdt:P279* wd:Q7366. } UNION { ?i wdt:P31/wdt:P279* wd:Q134556. } UNION { ?i wdt:P31 wd:Q105543609. }` |
| Name an Office (US) character | PASS | 5/7 (missed: Michael Scott, Andy Bernard) | 6/6: David Brent, Leslie Knope, Ron Swanson, Chandler Bing, Sheldon Cooper, Ted Mosby | `?i wdt:P31/wdt:P279* wd:Q95074. { ?i wdt:P1441 wd:Q23831. } UNION { ?i wdt:P1080 wd:Q23831. }` |
| Name an electric car brand or model | PASS | 5/7 (missed: Rivian, Polestar) | 6/6: Ford Mustang, Toyota Corolla, Ferrari F40, Jeep Wrangler, Volvo 240, Dodge Viper | `{ { ?i wdt:P31/wdt:P279* wd:Q3231690. } UNION { ?i wdt:P31/wdt:P279* wd:Q59773381. } ?i wdt:P279+ ?ev. VALUES ?ev { wd:Q193692 wd:Q1076882 }…` |
| Name something you hang on a Christmas tree | PASS | 5/7 (missed: garland, candy cane) | 6/6: pizza, car, hammer, chair, shoe, laptop | `{ ?i wdt:P279+ wd:Q641364. } UNION { ?i wdt:P31 wd:Q641364. }` exact |

## Prompts below the floor

A rule matching fewer than 50 items can't accept "a great many" answers. Proposal: under 20 items it's a closed set (retire it from Unlimited, or keep it only as a WORLD TOUR / themed trivia prompt); 20 to 49, broaden the rule. A list under its floor with a big enough rule just needs its list rebuilt from the rule (`node tools/build-catalog.mjs --only <family>`); the live check already accepts the rest.

| family | wording | items | answers | floor | proposal |
|---|---|---:|---:|---:|---|
| moviewordd/mr | Name a movie with "Mr." or "Mrs." in the title | ≥0 | 13 | 0 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| song/sinatra | Name a Frank Sinatra song | 3 | 184 | 3 | closed set: retire from Unlimited (or keep as trivia) |
| song/abba | Name an ABBA song | 5 | 91 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| song/billie | Name a Billie Eilish song | 5 | 46 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| song/linkin | Name a Linkin Park song | 5 | 58 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| song/pinkfloyd | Name a Pink Floyd song | 5 | 143 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| song/spice | Name a Spice Girls song | 5 | 69 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| song/travis | Name a Travis Scott song | 5 | 116 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| song/dolly | Name a Dolly Parton song | 5 | 116 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| song/rhcp | Name a Red Hot Chili Peppers song | 5 | 61 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| gtriv/nordiccountry | Name a Nordic country | 5 | 7 | 5 | closed set: retire from Unlimited (or keep as trivia) |
| song/brunomars | Name a Bruno Mars song | 6 | 38 | 6 | closed set: retire from Unlimited (or keep as trivia) |
| song/coldplay | Name a Coldplay song | 6 | 140 | 6 | closed set: retire from Unlimited (or keep as trivia) |
| song/acdc | Name an AC/DC song | 6 | 44 | 6 | closed set: retire from Unlimited (or keep as trivia) |
| song/adele | Name an Adele song | 6 | 27 | 6 | closed set: retire from Unlimited (or keep as trivia) |
| song/beegees | Name a Bee Gees song | 6 | 149 | 6 | closed set: retire from Unlimited (or keep as trivia) |
| song/dylan | Name a Bob Dylan song | 6 | 182 | 6 | closed set: retire from Unlimited (or keep as trivia) |
| country/country | Name a country in Central America | 7 | 8 | 7 | closed set: retire from Unlimited (or keep as trivia) |
| song/bts | Name a BTS song | 7 | 152 | 7 | closed set: retire from Unlimited (or keep as trivia) |
| song/shakira | Name a Shakira song | 7 | 101 | 7 | closed set: retire from Unlimited (or keep as trivia) |
| song/weeknd | Name a song by The Weeknd | 7 | 146 | 7 | closed set: retire from Unlimited (or keep as trivia) |
| song/olivia | Name an Olivia Rodrigo song | 7 | 38 | 7 | closed set: retire from Unlimited (or keep as trivia) |
| song/stevie | Name a Stevie Wonder song | 7 | 146 | 7 | closed set: retire from Unlimited (or keep as trivia) |
| song/stones | Name a Rolling Stones song | 8 | 151 | 8 | closed set: retire from Unlimited (or keep as trivia) |
| song/kendrick | Name a Kendrick Lamar song | 8 | 47 | 8 | closed set: retire from Unlimited (or keep as trivia) |
| song/elton | Name an Elton John song | 8 | 106 | 8 | closed set: retire from Unlimited (or keep as trivia) |
| song/1d | Name an One Direction song | 8 | 26 | 8 | closed set: retire from Unlimited (or keep as trivia) |
| song/bowie | Name a David Bowie song | 8 | 162 | 8 | closed set: retire from Unlimited (or keep as trivia) |
| song/fleetwood | Name a Fleetwood Mac song | 8 | 126 | 8 | closed set: retire from Unlimited (or keep as trivia) |
| fmovie/toystory | Name a Toy Story movie | 8 | 7 | 8 | closed set: retire from Unlimited (or keep as trivia) |
| xmasmovies/characterinachristmascarol | Name a character in A Christmas Carol | 8 | 29 | 8 | closed set: retire from Unlimited (or keep as trivia) |
| song/edsheeran | Name an Ed Sheeran song | 9 | 66 | 9 | closed set: retire from Unlimited (or keep as trivia) |
| song/bonjovi | Name a Bon Jovi song | 9 | 50 | 9 | closed set: retire from Unlimited (or keep as trivia) |
| song/bieber | Name a Justin Bieber song | 9 | 149 | 9 | closed set: retire from Unlimited (or keep as trivia) |
| gborder/india | Name a country that borders India | 9 | 9 | 9 | closed set: retire from Unlimited (or keep as trivia) |
| glang/portuguese | Name a country where Portuguese is an official language | 9 | 9 | 9 | closed set: retire from Unlimited (or keep as trivia) |
| fmovie/rocky | Name a Rocky movie | 9 | 9 | 9 | closed set: retire from Unlimited (or keep as trivia) |
| fchar/rugrats | Name a Rugrats character | 9 | 8 | 9 | closed set: retire from Unlimited (or keep as trivia) |
| country/borders | Name a country that borders Brazil | 10 | 10 | 10 | closed set: retire from Unlimited (or keep as trivia) |
| state/state | Name a US state on the Mississippi River | 10 | 10 | 10 | closed set: retire from Unlimited (or keep as trivia) |
| song/ariana | Name an Ariana Grande song | 10 | 79 | 10 | closed set: retire from Unlimited (or keep as trivia) |
| song/springsteen | Name a Bruce Springsteen song | 10 | 118 | 10 | closed set: retire from Unlimited (or keep as trivia) |
| named6/spike | Name a famous person or character named Spike or Sparky | ≥10 | 34 | 10 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| named6/morty | Name a famous person or character named Morty, Mort or Morticia | ≥10 | 13 | 10 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| fmovie/despicableme | Name a Despicable Me movie | 10 | 9 | 10 | closed set: retire from Unlimited (or keep as trivia) |
| fchar/squidgame | Name a Squid Game character | 10 | 10 | 10 | closed set: retire from Unlimited (or keep as trivia) |
| fchar/pokemon | Name a Pokémon character | 10 | 9 | 10 | closed set: retire from Unlimited (or keep as trivia) |
| fchar/thelastofus | Name a character from The Last of Us | 10 | 9 | 10 | closed set: retire from Unlimited (or keep as trivia) |
| song/kylie | Name a Kylie Minogue song | 11 | 96 | 11 | closed set: retire from Unlimited (or keep as trivia) |
| gcity/ireland | Name a city in Ireland | 11 | 10 | 11 | closed set: retire from Unlimited (or keep as trivia) |
| gcityus/vermont | Name a city in Vermont | 11 | 11 | 11 | closed set: retire from Unlimited (or keep as trivia) |
| gpark/egypt | Name a national park in Egypt | 11 | 8 | 11 | closed set: retire from Unlimited (or keep as trivia) |
| fchar/rickandmorty | Name a Rick and Morty character | 11 | 9 | 11 | closed set: retire from Unlimited (or keep as trivia) |
| fchar/cobrakai | Name a Cobra Kai character | 11 | 9 | 11 | closed set: retire from Unlimited (or keep as trivia) |
| country/country | Name a country in South America | 12 | 14 | 12 | closed set: retire from Unlimited (or keep as trivia) |
| country/borders | Name a country that borders France | 12 | 11 | 12 | closed set: retire from Unlimited (or keep as trivia) |
| character/startrek | Name a Star Trek character | 12 | 117 | 12 | closed set: retire from Unlimited (or keep as trivia) |
| cuisine/irish | Name an Irish dish | 12 | 18 | 12 | closed set: retire from Unlimited (or keep as trivia) |
| ffran/jurassicpark | Name a Jurassic Park character | 12 | 12 | 12 | closed set: retire from Unlimited (or keep as trivia) |
| ffran/theincredibles | Name a character from The Incredibles | 12 | 9 | 12 | closed set: retire from Unlimited (or keep as trivia) |
| country/borders | Name a country that borders Germany | 13 | 9 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| state/state | Name a US state that borders Canada | 13 | 13 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| character/disney | Name a Disney princess | 13 | 24 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| space/star | Name a zodiac sign | 13 | 13 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| gregion/canada | Name a state, province or region of Canada | 13 | 13 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| gpark/france | Name a national park in France | 13 | 12 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| ghood/monaco | Name a neighbourhood or district of Monaco | 13 | 11 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| fmovie/thematrix | Name a Matrix movie | 13 | 11 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| fchar/scrubs | Name a Scrubs character | 13 | 12 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| ffran/thechroniclesofnarnia | Name a character from The Chronicles of Narnia | 13 | 11 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| ffran/disneyprincess | Name a Disney Princess character | 13 | 13 | 13 | closed set: retire from Unlimited (or keep as trivia) |
| country/borders | Name a country that borders China | 14 | 14 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| city/canada | Name a Canadian province or territory | 14 | 14 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| song/kanye | Name a Kanye West song | 14 | 191 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| song/katy | Name a Katy Perry song | 14 | 58 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| song/gaga | Name a Lady Gaga song | 14 | 71 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| character/shrek | Name a Shrek character | 14 | 60 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| chem/konesymbol | Name a chemical element whose symbol is one letter (like O for oxygen) | 14 | 14 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| gcountry/oceania | Name a country in Oceania | 14 | 14 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| fstar/chadwickboseman | Name a Chadwick Boseman movie | 14 | 10 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| fmovie/xmen | Name a X-Men movie | 14 | 9 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| fmovie/shrek | Name a Shrek movie | 14 | 12 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| fchar/themandalorian | Name a character from The Mandalorian | 14 | 12 | 14 | closed set: retire from Unlimited (or keep as trivia) |
| country/borders | Name a country that borders Russia | 15 | 14 | 15 | closed set: retire from Unlimited (or keep as trivia) |
| character/pixar | Name a Toy Story character | 15 | 72 | 15 | closed set: retire from Unlimited (or keep as trivia) |
| songe/spindoctors | Name a Spin Doctors, Gin Blossoms or Semisonic song | 15 | 16 | 15 | closed set: retire from Unlimited (or keep as trivia) |
| country/kover100m | Name a country with more than 100 million people | 15 | 16 | 15 | closed set: retire from Unlimited (or keep as trivia) |
| country/kletterz | Name a country with the letter Z in its name | 15 | 15 | 15 | closed set: retire from Unlimited (or keep as trivia) |
| gtower/london | Name a skyscraper or tower in London | 15 | 13 | 15 | closed set: retire from Unlimited (or keep as trivia) |
| song/mj | Name a Michael Jackson song | 16 | 105 | 16 | closed set: retire from Unlimited (or keep as trivia) |
| song/rihanna | Name a Rihanna song | 16 | 77 | 16 | closed set: retire from Unlimited (or keep as trivia) |
| gregion/australia | Name a state, province or region of Australia | 16 | 16 | 16 | closed set: retire from Unlimited (or keep as trivia) |
| gpark/germany | Name a national park in Germany | 16 | 14 | 16 | closed set: retire from Unlimited (or keep as trivia) |
| gtriv/countrywitharedandwhitef | Name a country with a red and white flag | 16 | 19 | 16 | closed set: retire from Unlimited (or keep as trivia) |
| fdir/georgelucas | Name a George Lucas film | 16 | 8 | 16 | closed set: retire from Unlimited (or keep as trivia) |
| ffran/piratesofthecaribbean | Name a Pirates of the Caribbean character | 16 | 16 | 16 | closed set: retire from Unlimited (or keep as trivia) |
| country/country | Name a country in the Middle East | 17 | 17 | 17 | closed set: retire from Unlimited (or keep as trivia) |
| song/prince | Name a Prince song | 17 | 132 | 17 | closed set: retire from Unlimited (or keep as trivia) |
| song/u2 | Name an U2 song | 17 | 109 | 17 | closed set: retire from Unlimited (or keep as trivia) |
| director/nolan | Name a Christopher Nolan film | 17 | 17 | 17 | closed set: retire from Unlimited (or keep as trivia) |
| director/kubrick | Name a Stanley Kubrick film | 17 | 16 | 17 | closed set: retire from Unlimited (or keep as trivia) |
| character/stranger | Name a Stranger Things character | 17 | 76 | 17 | closed set: retire from Unlimited (or keep as trivia) |
| gpark/spain | Name a national park in Spain | 17 | 15 | 17 | closed set: retire from Unlimited (or keep as trivia) |
| song/britney | Name a Britney Spears song | 18 | 58 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| director/tarantino | Name a Quentin Tarantino film | 18 | 26 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| team/europe | Name a Bundesliga club | 18 | 17 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| gmuseum/vaticancity | Name a museum in Vatican City | 18 | 12 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| fstar/lupitanyongo | Name a Lupita Nyong'o movie | 18 | 11 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| fstar/daisyridley | Name a Daisy Ridley movie | 18 | 14 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| ffran/indianajones | Name an Indiana Jones character | 18 | 12 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| ffran/thematrix | Name a character from The Matrix | 18 | 12 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| fstudio/illumination | Name an Illumination movie | 18 | 16 | 18 | closed set: retire from Unlimited (or keep as trivia) |
| emperor/roman | Name an empire | 19 | 60 | 19 | closed set: retire from Unlimited (or keep as trivia) |
| team/soccer | Name a Premier League club | 19 | 19 | 19 | closed set: retire from Unlimited (or keep as trivia) |
| gcityus/nevada | Name a city in Nevada | 19 | 18 | 19 | closed set: retire from Unlimited (or keep as trivia) |
| gpark/unitedkingdom | Name a national park in the United Kingdom | 19 | 14 | 19 | closed set: retire from Unlimited (or keep as trivia) |
| song/mariah | Name a Mariah Carey song | 20 | 104 | 20 | broaden the rule |
| song/beyonce | Name a Beyoncé song | 20 | 105 | 20 | broaden the rule |
| director/cameron | Name a James Cameron film | 20 | 29 | 20 | broaden the rule |
| cuisine/argentine | Name an Argentine dish | 20 | 23 | 20 | broaden the rule |
| chem/kfirst20 | Name one of the first 20 chemical elements (hydrogen to calcium) | 20 | 20 | 20 | broaden the rule |
| gregion/italy | Name a state, province or region of Italy | 20 | 20 | 20 | broaden the rule |
| gregion/spain | Name a state, province or region of Spain | 20 | 20 | 20 | broaden the rule |
| ghood/stockholm | Name a neighbourhood or district of Stockholm | 20 | 15 | 20 | broaden the rule |
| fchar/thepowerpuffgirls | Name a character from The Powerpuff Girls | 20 | 13 | 20 | broaden the rule |
| song/madonna | Name a Madonna song | 21 | 118 | 21 | broaden the rule |
| ghood/singapore | Name a neighbourhood or district of Singapore | 21 | 20 | 21 | broaden the rule |
| gtriv/countrywherespanishisspo | Name a country where Spanish is spoken | 21 | 21 | 21 | broaden the rule |
| fstar/florencepugh | Name a Florence Pugh movie | 21 | 16 | 21 | broaden the rule |
| fstar/heathledger | Name a Heath Ledger movie | 21 | 21 | 21 | broaden the rule |
| country/rule | Name a country that has hosted the FIFA World Cup | 22 | 23 | 22 | broaden the rule |
| song/eminem | Name an Eminem song | 22 | 112 | 22 | broaden the rule |
| director/wes | Name a Wes Anderson film | 22 | 18 | 22 | broaden the rule |
| team/europe | Name a La Liga club | 22 | 21 | 22 | broaden the rule |
| gcity/newzealand | Name a city in New Zealand | 22 | 22 | 22 | broaden the rule |
| gunesco/australia | Name a UNESCO World Heritage Site in Australia | 22 | 19 | 22 | broaden the rule |
| fdir/peterjackson | Name a Peter Jackson film | 22 | 11 | 22 | broaden the rule |
| ffran/marvelcinematicuniverse | Name a Marvel Cinematic Universe character | 22 | 17 | 22 | broaden the rule |
| country/rule | Name a country on the Mediterranean Sea | 23 | 22 | 23 | broaden the rule |
| song/harry | Name a Harry Styles song | 23 | 117 | 23 | broaden the rule |
| song/swiftalbum | Name a Taylor Swift album | 23 | 16 | 23 | broaden the rule |
| songe/shaboozey | Name a Shaboozey, Benson Boone or Teddy Swims song | 23 | 24 | 23 | broaden the rule |
| songe/villagepeople | Name a Village People, KC and the Sunshine Band or Weather Girls song | 23 | 21 | 23 | broaden the rule |
| gunesco/greece | Name a UNESCO World Heritage Site in Greece | 23 | 17 | 23 | broaden the rule |
| fstar/emmawatson | Name an Emma Watson movie | 23 | 19 | 23 | broaden the rule |
| fstar/zendaya | Name a Zendaya movie | 23 | 13 | 23 | broaden the rule |
| ffran/cars | Name a Cars character | 23 | 23 | 23 | broaden the rule |
| pet/pet | Name a pet | 24 | 44 | 24 | broaden the rule |
| leader/other | Name a Canadian prime minister | 24 | 24 | 24 | broaden the rule |
| song/drake | Name a Drake song | 24 | 168 | 24 | broaden the rule |
| gcapital/northamerica | Name a capital city in North America | 24 | 24 | 24 | broaden the rule |
| gunesco/canada | Name a UNESCO World Heritage Site in Canada | 24 | 19 | 24 | broaden the rule |
| fstar/timotheechalamet | Name a Timothée Chalamet movie | 24 | 22 | 24 | broaden the rule |
| fstar/elizabetholsen | Name an Elizabeth Olsen movie | 24 | 18 | 24 | broaden the rule |
| drink/sports | Name a sports drink | 25 | 59 | 25 | broaden the rule |
| glang/arabic | Name a country where Arabic is an official language | 25 | 25 | 25 | broaden the rule |
| fstar/galgadot | Name a Gal Gadot movie | 25 | 23 | 25 | broaden the rule |
| ffran/madagascar | Name a Madagascar character | 25 | 15 | 25 | broaden the rule |
| faward/abestanimatedfeaturewinn | Name a Best Animated Feature winner | 25 | 23 | 25 | broaden the rule |
| country/country | Name a country in North America | 26 | 26 | 26 | broaden the rule |
| model/sports | Name a muscle car | 26 | 38 | 26 | broaden the rule |
| songd/hall | Name a Hall & Oates or Huey Lewis song | 26 | 28 | 26 | broaden the rule |
| songe/loggins | Name a Kenny Loggins or Christopher Cross song | 26 | 26 | 26 | broaden the rule |
| currency/keuro | Name a currency that was replaced by the euro | 26 | 26 | 26 | broaden the rule |
| gregion/france | Name a state, province or region of France | 26 | 26 | 26 | broaden the rule |
| fchar/sherlock | Name a Sherlock character | 26 | 9 | 26 | broaden the rule |
| fchar/themuppetshow | Name a character from The Muppet Show | 26 | 22 | 26 | broaden the rule |
| country/rule | Name a country where Spanish is an official language | 27 | 21 | 27 | broaden the rule |
| song/elvis | Name an Elvis Presley song | 27 | 228 | 27 | broaden the rule |
| team/europe | Name a Serie A club | 27 | 27 | 27 | broaden the rule |
| songe/conangray | Name a Conan Gray, Lauv or Alec Benjamin song | 27 | 30 | 27 | broaden the rule |
| songe/billyocean | Name a Billy Ocean or Rick James song | 27 | 26 | 27 | broaden the rule |
| gtriv/countryintheeuropeanunio | Name a country in the European Union | 27 | 27 | 27 | broaden the rule |
| fstar/michaelbjordan | Name a Michael B. Jordan movie | 27 | 24 | 27 | broaden the rule |
| gtriv/countrywherefrenchisspok | Name a country where French is spoken | 28 | 30 | 28 | broaden the rule |
| fstar/tomholland | Name a Tom Holland movie | 28 | 17 | 28 | broaden the rule |
| fstar/pedropascal | Name a Pedro Pascal movie | 28 | 24 | 28 | broaden the rule |
| cuisine/australian | Name an Australian food | 29 | 31 | 29 | broaden the rule |
| cat/kusa | Name a cat breed from the USA | 29 | 27 | 29 | broaden the rule |
| gcity/southafrica | Name a city in South Africa | 29 | 25 | 29 | broaden the rule |
| gunesco/unitedstates | Name a UNESCO World Heritage Site in the United States | 29 | 22 | 29 | broaden the rule |
| gpark/italy | Name a national park in Italy | 29 | 22 | 29 | broaden the rule |
| gtriv/usstatecapitalthatisntth | Name a US state capital that isn't the state's biggest city | 29 | 26 | 29 | broaden the rule |
| fstar/jenniferlawrence | Name a Jennifer Lawrence movie | 29 | 23 | 29 | broaden the rule |
| fstar/margotrobbie | Name a Margot Robbie movie | 29 | 26 | 29 | broaden the rule |
| fstar/genewilder | Name a Gene Wilder movie | 29 | 23 | 29 | broaden the rule |
| fchar/powerrangers | Name a Power Rangers character | 29 | 26 | 29 | broaden the rule |
| named6/ike | Name a famous person or character named Ike or Iggy | ≥30 | 38 | 30 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| gcityus/rhodeisland | Name a city in Rhode Island | 30 | 30 | 30 | broaden the rule |
| fstar/henrycavill | Name a Henry Cavill movie | 30 | 26 | 30 | broaden the rule |
| country/rule | Name a country that uses the euro | 31 | 27 | 31 | broaden the rule |
| leader/other | Name an Australian prime minister | 31 | 31 | 31 | broaden the rule |
| director/burton | Name a Tim Burton film | 31 | 27 | 31 | broaden the rule |
| sport/sport | Name an Olympic sport | 31 | 218 | 31 | broaden the rule |
| country/kover1mkm2 | Name a country bigger than 1 million km² (about 386,000 square miles) | 31 | 32 | 31 | broaden the rule |
| sausage/kgermany | Name a sausage from Germany | 31 | 28 | 31 | broaden the rule |
| fstar/tomhiddleston | Name a Tom Hiddleston movie | 31 | 23 | 31 | broaden the rule |
| fchar/moneyheist | Name a Money Heist character | 31 | 11 | 31 | broaden the rule |
| capital/khigh1000m | Name a capital city more than 1,000 m above sea level (about 3,300 feet) | 32 | 32 | 32 | broaden the rule |
| language/kceltic | Name a Celtic language (ancient ones count too) | 32 | 27 | 32 | broaden the rule |
| gcity/portugal | Name a city in Portugal | 32 | 33 | 32 | broaden the rule |
| gregion/mexico | Name a state, province or region of Mexico | 32 | 32 | 32 | broaden the rule |
| gunesco/japan | Name a UNESCO World Heritage Site in Japan | 32 | 20 | 32 | broaden the rule |
| fstar/jasonmomoa | Name a Jason Momoa movie | 32 | 25 | 32 | broaden the rule |
| fchar/thefairlyoddparents | Name a character from The Fairly OddParents | 32 | 17 | 32 | broaden the rule |
| character/friends | Name a Friends character | 33 | 92 | 33 | broaden the rule |
| dog/kgermany | Name a dog breed from Germany | 33 | 35 | 33 | broaden the rule |
| gcity/kenya | Name a city in Kenya | 33 | 32 | 33 | broaden the rule |
| fstar/ryangosling | Name a Ryan Gosling movie | 33 | 31 | 33 | broaden the rule |
| fstar/danielradcliffe | Name a Daniel Radcliffe movie | 33 | 26 | 33 | broaden the rule |
| country/rule | Name a country where French is an official language | 34 | 29 | 34 | broaden the rule |
| game/nintendo | Name a Mario game | 34 | 24 | 34 | broaden the rule |
| sportterm/basketball | Name a football (soccer) position | 34 | 33 | 34 | broaden the rule |
| gcity/austria | Name a city in Austria | 34 | 34 | 34 | broaden the rule |
| fstar/audreyhepburn | Name an Audrey Hepburn movie | 34 | 34 | 34 | broaden the rule |
| fstar/adamdriver | Name an Adam Driver movie | 34 | 29 | 34 | broaden the rule |
| fchar/theboys | Name a character from The Boys | 34 | 12 | 34 | broaden the rule |
| fchar/that70sshow | Name a That '70s Show character | 34 | 26 | 34 | broaden the rule |
| xmasworld/countrywherechristmasisinsummer | Name a country where Christmas is in summer | 34 | 43 | 34 | broaden the rule |
| leader/other | Name a French president | 35 | 30 | 35 | broaden the rule |
| team/mlb | Name an MLB team | 35 | 34 | 35 | broaden the rule |
| team/mls | Name an MLS team | 35 | 33 | 35 | broaden the rule |
| songe/carlton | Name a Vanessa Carlton, Michelle Branch or Natalie Imbruglia song | 35 | 35 | 35 | broaden the rule |
| songe/lauryn | Name a Lauryn Hill, Fugees or Erykah Badu song | 35 | 36 | 35 | broaden the rule |
| fstar/jaredleto | Name a Jared Leto movie | 35 | 32 | 35 | broaden the rule |
| fchar/phineasandferb | Name a Phineas and Ferb character | 35 | 20 | 35 | broaden the rule |
| ffran/findingnemo | Name a Finding Nemo character | 35 | 9 | 35 | broaden the rule |
| actor/willsmith | Name a Will Smith movie | 36 | 38 | 36 | broaden the rule |
| racing/f1driver | Name a Formula 1 world champion | 36 | 35 | 36 | broaden the rule |
| songe/hammer | Name an MC Hammer, Vanilla Ice or Coolio song | 36 | 26 | 36 | broaden the rule |
| athlete/knbamvp | Name an NBA regular-season Most Valuable Player (MVP) | 36 | 36 | 36 | broaden the rule |
| racing/kf1champ | Name a Formula One World Drivers' Champion | 36 | 36 | 36 | broaden the rule |
| fstar/marilynmonroe | Name a Marilyn Monroe movie | 36 | 35 | 36 | broaden the rule |
| fstar/jeremyrenner | Name a Jeremy Renner movie | 36 | 29 | 36 | broaden the rule |
| fstar/karengillan | Name a Karen Gillan movie | 36 | 28 | 36 | broaden the rule |
| character/office | Name an Office (US) character | 37 | 104 | 37 | broaden the rule |
| named6/ellie | Name a famous person or character named Ellie or Elle | ≥37 | 13 | 37 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| city/kus500k | Name a US city with more than 500,000 people | 37 | 37 | 37 | broaden the rule |
| capital/ksmall | Name a country's capital city with fewer than 100,000 people | 37 | 37 | 37 | broaden the rule |
| gcityus/wisconsin | Name a city in Wisconsin | 37 | 37 | 37 | broaden the rule |
| ghood/buenosaires | Name a neighbourhood or district of Buenos Aires | 37 | 16 | 37 | broaden the rule |
| gtriv/capitalthatisntitscountr | Name a capital that isn't its country's biggest city | 37 | 23 | 37 | broaden the rule |
| fchar/theoffice | Name a character from The Office | 37 | 28 | 37 | broaden the rule |
| fchar/houseofthedragon | Name a House of the Dragon character | 37 | 21 | 37 | broaden the rule |
| team/nba | Name an NBA team | 38 | 60 | 38 | broaden the rule |
| named/jennifer | Name a famous person named Jennifer | ≥38 | 13 | 38 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| actore/boseman | Name a Chadwick Boseman or Michael B. Jordan movie | 38 | 33 | 38 | broaden the rule |
| city/ksamerica1m | Name a city in South America with more than 1 million people | 38 | 35 | 38 | broaden the rule |
| country/kunder1m | Name a country with fewer than 1 million people | 38 | 38 | 38 | broaden the rule |
| chem/kover80 | Name a chemical element with an atomic number over 80 (heavier than mercury) | 38 | 38 | 38 | broaden the rule |
| fstar/chrishemsworth | Name a Chris Hemsworth movie | 38 | 27 | 38 | broaden the rule |
| fchar/glee | Name a Glee character | 38 | 37 | 38 | broaden the rule |
| director/ridley | Name a Ridley Scott film | 39 | 32 | 39 | broaden the rule |
| songe/mgmt | Name an MGMT, Portugal. The Man or Vampire Weekend song | 39 | 39 | 39 | broaden the rule |
| songe/koolgang | Name a Kool & the Gang or Commodores song | 39 | 36 | 39 | broaden the rule |
| songe/tomjones | Name a Tom Jones or Engelbert Humperdinck song | 39 | 37 | 39 | broaden the rule |
| mammal/kcanid | Name a wild member of the dog family (wolves, foxes, jackals and more) | 39 | 40 | 39 | broaden the rule |
| gpark/peoplesrepublicofchina | Name a national park in China | 39 | 21 | 39 | broaden the rule |
| fstar/chrispratt | Name a Chris Pratt movie | 39 | 33 | 39 | broaden the rule |
| book/classics | Name a Shakespeare play | 40 | 38 | 40 | broaden the rule |
| song/sza | Name a SZA song | 40 | 38 | 40 | broaden the rule |
| songe/hanson | Name a Hanson, Aaron Carter or Jesse McCartney song | 40 | 42 | 40 | broaden the rule |
| tea/kchina | Name a tea from China | 40 | 30 | 40 | broaden the rule |
| gcity/sweden | Name a city in Sweden | 40 | 40 | 40 | broaden the rule |
| gpark/japan | Name a national park in Japan | 40 | 34 | 40 | broaden the rule |
| gtriv/countrywithnocoastline | Name a country with no coastline | 40 | 45 | 40 | broaden the rule |
| country/country | Name a landlocked country | 41 | 45 | 41 | broaden the rule |
| actor/leo | Name a Leonardo DiCaprio movie | 41 | 41 | 41 | broaden the rule |
| cuisine/canadian | Name a Canadian food | 41 | 41 | 41 | broaden the rule |
| song/eagles | Name an Eagles song | 41 | 37 | 41 | broaden the rule |
| gcity/norway | Name a city in Norway | 41 | 41 | 41 | broaden the rule |
| gsight/sydney | Name a landmark or sight in Sydney | 41 | 12 | 41 | broaden the rule |
| ghood/athens | Name a neighbourhood or district of Athens | 41 | 28 | 41 | broaden the rule |
| fstar/vindiesel | Name a Vin Diesel movie | 41 | 33 | 41 | broaden the rule |
| song/dualipa | Name a Dua Lipa song | 42 | 39 | 42 | broaden the rule |
| wild/skate | Name a skateboarding trick | 42 | 23 | 42 | broaden the rule |
| gcity/colombia | Name a city in Colombia | 42 | 40 | 42 | broaden the rule |
| gcity/iceland | Name a city in Iceland | 42 | 42 | 42 | broaden the rule |
| gunesco/unitedkingdom | Name a UNESCO World Heritage Site in the United Kingdom | 42 | 35 | 42 | broaden the rule |
| gmuseum/chicago | Name a museum in Chicago | 42 | 18 | 42 | broaden the rule |
| fdir/clinteastwood | Name a Clint Eastwood film | 42 | 40 | 42 | broaden the rule |
| named/peter | Name a famous person named Peter | ≥43 | 13 | 43 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| songe/amy | Name an Amy Winehouse, Norah Jones or Duffy song | 43 | 41 | 43 | broaden the rule |
| country/khigh4000m | Name a country whose highest point is over 4,000 m (about 13,100 feet) | 43 | 44 | 43 | broaden the rule |
| ghood/bogota | Name a neighbourhood or district of Bogotá | 43 | 17 | 43 | broaden the rule |
| team/nhl | Name an NHL team | 44 | 40 | 44 | broaden the rule |
| songe/smashmouth | Name a Sugar Ray, Smash Mouth or Barenaked Ladies song | 44 | 44 | 44 | broaden the rule |
| fish/ksalmonid | Name a fish in the salmon family (salmon, trout and char) | 44 | 42 | 44 | broaden the rule |
| president/us | Name a US president | 45 | 45 | 45 | broaden the rule |
| song/postmalone | Name a Post Malone song | 45 | 43 | 45 | broaden the rule |
| named/michael | Name a famous person named Michael | ≥45 | 13 | 45 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| actor/margot | Name a Margot Robbie or Zendaya movie | 45 | 36 | 45 | broaden the rule |
| songe/ezra | Name a George Ezra, James Arthur or Rag'n'Bone Man song | 45 | 45 | 45 | broaden the rule |
| songe/jimmyeat | Name a Jimmy Eat World, Yellowcard or All Time Low song | 45 | 46 | 45 | broaden the rule |
| songe/steelydan | Name a Steely Dan or Doobie Brothers song | 45 | 42 | 45 | broaden the rule |
| fstar/joaquinphoenix | Name a Joaquin Phoenix movie | 45 | 42 | 45 | broaden the rule |
| fstar/chrispine | Name a Chris Pine movie | 45 | 39 | 45 | broaden the rule |
| fchar/thesopranos | Name a character from The Sopranos | 45 | 45 | 45 | broaden the rule |
| city/africa | Name a city on the Nile | 46 | 33 | 46 | broaden the rule |
| song/taylor | Name a Taylor Swift song | 46 | 209 | 46 | broaden the rule |
| songe/buble | Name a Michael Buble, Josh Groban or Harry Connick Jr. song | 46 | 49 | 46 | broaden the rule |
| mammal/kdeer | Name a deer (any species in the deer family) | 46 | 46 | 46 | broaden the rule |
| gunesco/russia | Name a UNESCO World Heritage Site in Russia | 46 | 30 | 46 | broaden the rule |
| fstar/reesewitherspoon | Name a Reese Witherspoon movie | 46 | 42 | 46 | broaden the rule |
| fstar/violadavis | Name a Viola Davis movie | 46 | 43 | 46 | broaden the rule |
| fstar/davebautista | Name a Dave Bautista movie | 46 | 32 | 46 | broaden the rule |
| leader/uk | Name a king or queen of England | 47 | 67 | 47 | broaden the rule |
| director/spielberg | Name a Steven Spielberg film | 47 | 52 | 47 | broaden the rule |
| song/imagine | Name an Imagine Dragons song | 47 | 42 | 47 | broaden the rule |
| songe/glassanimals | Name a Glass Animals, Tame Impala or alt-J song | 47 | 45 | 47 | broaden the rule |
| people/ktime | Name a person picked as Time magazine's Person of the Year | 47 | 48 | 47 | broaden the rule |
| fstar/judygarland | Name a Judy Garland movie | 47 | 44 | 47 | broaden the rule |
| fstar/jenniferaniston | Name a Jennifer Aniston movie | 47 | 43 | 47 | broaden the rule |
| fchar/bettercallsaul | Name a Better Call Saul character | 47 | 33 | 47 | broaden the rule |
| character/breakingbad | Name a Breaking Bad character | 48 | 37 | 48 | broaden the rule |
| actor/timothee | Name a Timothée Chalamet or Tom Holland movie | 48 | 39 | 48 | broaden the rule |
| game/kspiel | Name a board game that won Germany's Spiel des Jahres award | 48 | 46 | 48 | broaden the rule |
| athlete/kballondor | Name a footballer who has won the Ballon d'Or | 48 | 48 | 48 | broaden the rule |
| fstar/stevecarell | Name a Steve Carell movie | 48 | 42 | 48 | broaden the rule |
| fstar/annehathaway | Name an Anne Hathaway movie | 48 | 44 | 48 | broaden the rule |
| songe/sheeran2 | Name a Niall Horan, Louis Tomlinson or Zayn song | 49 | 50 | 49 | broaden the rule |
| named6/woody | Name a famous person or character named Woody or Wally | ≥49 | 43 | 49 | name rule: the count is a lower bound (top 500 search hits); check by hand before changing |
| mammal/kmustelid | Name a member of the weasel family (like otters and badgers) | 49 | 46 | 49 | broaden the rule |
| gunesco/mexico | Name a UNESCO World Heritage Site in Mexico | 49 | 32 | 49 | broaden the rule |
| fstar/oscarisaac | Name an Oscar Isaac movie | 49 | 41 | 49 | broaden the rule |
| place/texas | Name a city in Texas | 50 | 49 | 50 | rebuild the list from the rule |
| actore/wilder | Name a Gene Wilder or Mel Brooks movie | 50 | 41 | 50 | rebuild the list from the rule |
| fstar/chrisevans | Name a Chris Evans movie | 50 | 39 | 50 | rebuild the list from the rule |
| fstar/hughjackman | Name a Hugh Jackman movie | 50 | 42 | 50 | rebuild the list from the rule |
| song/maroon5 | Name a Maroon 5 song | 51 | 48 | 50 | rebuild the list from the rule |
| named/elizabeth | Name a famous person named Elizabeth | ≥51 | 13 | 50 | rebuild the list from the rule |
| songe/envogue | Name an En Vogue, SWV or Salt-N-Pepa song | 51 | 48 | 50 | rebuild the list from the rule |
| dessert/kfrance | Name a dessert from France | 51 | 43 | 50 | rebuild the list from the rule |
| gcity/saudiarabia | Name a city in Saudi Arabia | 51 | 44 | 50 | rebuild the list from the rule |
| gmuseum/bogota | Name a museum in Bogotá | 51 | 17 | 50 | rebuild the list from the rule |
| fstar/katewinslet | Name a Kate Winslet movie | 51 | 43 | 50 | rebuild the list from the rule |
| fstar/marlonbrando | Name a Marlon Brando movie | 51 | 46 | 50 | rebuild the list from the rule |
| fstar/halleberry | Name a Halle Berry movie | 51 | 44 | 50 | rebuild the list from the rule |
| xmasfestive/namesomethingyouhangonachristmastree | Name something you hang on a Christmas tree | 51 | 35 | 50 | rebuild the list from the rule |
| fstar/sandrabullock | Name a Sandra Bullock movie | 52 | 48 | 50 | rebuild the list from the rule |
| fstar/margotkidder | Name a Margot Kidder movie | 52 | 45 | 50 | rebuild the list from the rule |
| actor/rock | Name a Dwayne Johnson movie | 53 | 43 | 50 | rebuild the list from the rule |
| song/doja | Name a Doja Cat song | 53 | 45 | 50 | rebuild the list from the rule |
| named6/chester | Name a famous person or character named Chester or Chet | ≥53 | 13 | 50 | rebuild the list from the rule |
| gpark/canada | Name a national park in Canada | 53 | 47 | 50 | rebuild the list from the rule |
| fstar/camerondiaz | Name a Cameron Diaz movie | 53 | 49 | 50 | rebuild the list from the rule |
| noodle/noodle | Name a dumpling | 54 | 44 | 50 | rebuild the list from the rule |
| country/country | Name an island country | 54 | 48 | 50 | rebuild the list from the rule |
| director/scorsese | Name a Martin Scorsese film | 54 | 47 | 50 | rebuild the list from the rule |
| book/classics | Name a Jane Austen book | 54 | 14 | 50 | rebuild the list from the rule |
| fstar/christianbale | Name a Christian Bale movie | 54 | 49 | 50 | rebuild the list from the rule |
| country/rule | Name a country with a king, queen or emperor | 55 | 43 | 50 | rebuild the list from the rule |
| actore/emma | Name an Emma Stone or Emma Watson movie | 55 | 49 | 50 | rebuild the list from the rule |
| named6/hector | Name a famous person or character named Hector or Homer | ≥55 | 13 | 50 | rebuild the list from the rule |
| actore/liamh | Name a Liam Hemsworth or Josh Hutcherson movie | 55 | 49 | 50 | rebuild the list from the rule |
| fstar/zoesaldana | Name a Zoe Saldaña movie | 55 | 48 | 50 | rebuild the list from the rule |
| fstudio/marvelstudios | Name a Marvel Studios movie | 55 | 29 | 50 | rebuild the list from the rule |
| capital/capital | Name a capital city in South America | 56 | 13 | 50 | rebuild the list from the rule |
| cuisine/caribbean | Name a Caribbean dish | 56 | 49 | 50 | rebuild the list from the rule |
| movie/kbillion | Name a film that took over $1 billion at the box office | 56 | 37 | 50 | rebuild the list from the rule |
| fstar/michellepfeiffer | Name a Michelle Pfeiffer movie | 56 | 48 | 50 | rebuild the list from the rule |
| fmovie/marvelcinematicuniverse | Name a Marvel Cinematic Universe movie | 56 | 28 | 50 | rebuild the list from the rule |
| movie/bond | Name a James Bond film | 57 | 44 | 50 | rebuild the list from the rule |
| fstudio/studioghibli | Name a Studio Ghibli movie | 57 | 49 | 50 | rebuild the list from the rule |
| song/oasis | Name an Oasis song | 58 | 43 | 50 | rebuild the list from the rule |
| drink/water | Name a brand of bottled water | 58 | 44 | 50 | rebuild the list from the rule |
| cuisine/peruvian | Name a Peruvian dish | 58 | 43 | 50 | rebuild the list from the rule |
| language/kslavic | Name a Slavic language (old ones count too) | 58 | 44 | 50 | rebuild the list from the rule |
| ghood/rome | Name a neighbourhood or district of Rome | 58 | 44 | 50 | rebuild the list from the rule |
| gtriv/countrywherepeopledriveo | Name a country where people drive on the left | 58 | 36 | 50 | rebuild the list from the rule |
| fstar/natalieportman | Name a Natalie Portman movie | 58 | 49 | 50 | rebuild the list from the rule |
| named6/dolly | Name a famous person or character named Dolly, Daisy or Dottie | ≥59 | 13 | 50 | rebuild the list from the rule |
| song/sabrina | Name a Sabrina Carpenter song | 60 | 30 | 50 | rebuild the list from the rule |
| named6/becky | Name a famous person or character named Becky or Bonnie | ≥61 | 13 | 50 | rebuild the list from the rule |
| named6/buddy | Name a famous person or character named Buddy or Bubba | ≥61 | 47 | 50 | rebuild the list from the rule |
| fchar/gravityfalls | Name a Gravity Falls character | 61 | 9 | 50 | rebuild the list from the rule |
| named6/wanda | Name a famous person or character named Wanda, Winnie or Winona | ≥62 | 35 | 50 | rebuild the list from the rule |
| named6/heidi | Name a famous person or character named Heidi or Hazel | ≥64 | 13 | 50 | rebuild the list from the rule |
| fstar/markhamill | Name a Mark Hamill movie | 64 | 38 | 50 | rebuild the list from the rule |
| bread/kgerman | Name a bread or bake from Germany, Austria or Switzerland | 65 | 37 | 50 | rebuild the list from the rule |
| named6/wade | Name a famous person or character named Wade or Wyatt | ≥66 | 13 | 50 | rebuild the list from the rule |
| fnet/amc | Name an AMC show | 66 | 44 | 50 | rebuild the list from the rule |
| cuisine/greek | Name a Greek dish | 68 | 47 | 50 | rebuild the list from the rule |
| named6/kirk | Name a famous person or character named Kirk or Kermit | ≥68 | 13 | 50 | rebuild the list from the rule |
| named6/luna | Name a famous person or character named Lana or Luna | ≥68 | 35 | 50 | rebuild the list from the rule |
| ghood/kyiv | Name a neighbourhood or district of Kyiv | 68 | 41 | 50 | rebuild the list from the rule |
| character/cartoon | Name a Looney Tunes character | 69 | 39 | 50 | rebuild the list from the rule |
| book/kpulitzer | Name a novel that won the Pulitzer Prize for Fiction | 71 | 43 | 50 | rebuild the list from the rule |
| named/james | Name a famous person named James | ≥73 | 13 | 50 | rebuild the list from the rule |
| named6/frankie | Name a famous person or character named Frankie or Fiona | ≥78 | 13 | 50 | rebuild the list from the rule |
| named6/lance | Name a famous person or character named Lance or Lenny | ≥79 | 36 | 50 | rebuild the list from the rule |
| ghood/saintpetersburg | Name a neighbourhood or district of Saint Petersburg | 79 | 33 | 50 | rebuild the list from the rule |
| bird/kpenguin | Name a penguin (any species) | 81 | 19 | 50 | rebuild the list from the rule |
| country/country | Name a Caribbean island or country | 83 | 38 | 50 | rebuild the list from the rule |
| named/john | Name a famous person named John | ≥84 | 13 | 50 | rebuild the list from the rule |
| named2/jackie | Name a famous person named Jackie or Jack-ie | ≥84 | 13 | 50 | rebuild the list from the rule |
| named6/barney | Name a famous person or character named Bart or Barney | ≥86 | 13 | 50 | rebuild the list from the rule |
| song/nirvana | Name a Nirvana song | 87 | 37 | 50 | rebuild the list from the rule |
| named5/lindsay | Name a famous person named Lindsay, Sienna or Sierra | ≥87 | 13 | 50 | rebuild the list from the rule |
| named6/rex | Name a famous person or character named Rex or Reggie | ≥87 | 48 | 50 | rebuild the list from the rule |
| named6/pablo | Name a famous person or character named Pablo or Paco | ≥87 | 13 | 50 | rebuild the list from the rule |
| gmuseum/beijing | Name a museum in Beijing | 88 | 9 | 50 | rebuild the list from the rule |
| song/radiohead | Name a Radiohead song | 89 | 48 | 50 | rebuild the list from the rule |
| herb/kblend | Name a spice blend or seasoning mix | 89 | 45 | 50 | rebuild the list from the rule |
| named/rachel | Name a famous person named Rachel or Rebecca | ≥90 | 13 | 50 | rebuild the list from the rule |
| legume/legume | Name a bean or legume | 91 | 46 | 50 | rebuild the list from the rule |
| named/kevin | Name a famous person named Kevin | ≥91 | 13 | 50 | rebuild the list from the rule |
| named6/elsa | Name a famous person or character named Elsa or Eliza | ≥91 | 13 | 50 | rebuild the list from the rule |
| named/ryan | Name a famous person named Ryan | ≥92 | 13 | 50 | rebuild the list from the rule |
| gsight/vaticancity | Name a landmark or sight in Vatican City | 92 | 39 | 50 | rebuild the list from the rule |
| named/mark | Name a famous person named Mark or Marc | ≥93 | 13 | 50 | rebuild the list from the rule |
| named4/tracy | Name a famous person named Tracy, Tara or Tori | ≥93 | 12 | 50 | rebuild the list from the rule |
| named3/maria | Name a famous person or character named Maria or Mia | ≥94 | 11 | 50 | rebuild the list from the rule |
| named/paul | Name a famous person named Paul | ≥96 | 13 | 50 | rebuild the list from the rule |
| named6/dexter | Name a famous person or character named Dexter or Duncan | ≥96 | 40 | 50 | rebuild the list from the rule |
| song/greenday | Name a Green Day song | 97 | 47 | 50 | rebuild the list from the rule |
| named4/erin | Name a famous person named Erin, Erica or Faith | ≥99 | 13 | 50 | rebuild the list from the rule |
| named3/wayne | Name a famous person or character named Wayne or Dwayne | ≥102 | 13 | 50 | rebuild the list from the rule |
| named6/bernie | Name a famous person or character named Bernie or Bert | ≥102 | 12 | 50 | rebuild the list from the rule |
| named6/pam | Name a famous person or character named Pam, Patty or Peggy | ≥104 | 42 | 50 | rebuild the list from the rule |
| brand/kfashion | Name a fashion house from Italy or France | 104 | 42 | 50 | rebuild the list from the rule |
| named2/michelle | Name a famous person named Michelle or Melissa | ≥105 | 13 | 50 | rebuild the list from the rule |
| named3/karen | Name a famous person named Karen, Kristen or Kirsten | ≥106 | 13 | 50 | rebuild the list from the rule |
| named/chris | Name a famous person named Chris | ≥108 | 13 | 50 | rebuild the list from the rule |
| named2/laura | Name a famous person named Laura or Lauren | ≥109 | 12 | 50 | rebuild the list from the rule |
| named6/dustin | Name a famous person or character named Dustin, Darren or Devin | ≥109 | 42 | 50 | rebuild the list from the rule |
| named5/calvin | Name a famous person named Calvin or Colin | ≥111 | 13 | 50 | rebuild the list from the rule |
| named6/rudy | Name a famous person or character named Rudy or Rudolph | ≥111 | 13 | 50 | rebuild the list from the rule |
| named6/ernie | Name a famous person or character named Ernie, Elmo or Elmer | ≥111 | 13 | 50 | rebuild the list from the rule |
| softdrink/softdrink | Name a fruit juice | 112 | 26 | 50 | rebuild the list from the rule |
| game/nintendo | Name a Legend of Zelda game | 113 | 37 | 50 | rebuild the list from the rule |
| named4/stan | Name a famous person or character named Stan or Sid | ≥113 | 13 | 50 | rebuild the list from the rule |
| named3/jane | Name a famous person or character named Jane or Janet | ≥114 | 13 | 50 | rebuild the list from the rule |
| named6/ivy | Name a famous person or character named Ivy, Iris or Gloria | ≥115 | 12 | 50 | rebuild the list from the rule |
| named6/shirley | Name a famous person or character named Shirley or Sharon | ≥116 | 13 | 50 | rebuild the list from the rule |
| named3/zoe | Name a famous person named Zoe, Chloe or Stella | ≥118 | 12 | 50 | rebuild the list from the rule |
| named4/paige | Name a famous person named Penny, Paige or Paris | ≥119 | 13 | 50 | rebuild the list from the rule |
| named2/amanda | Name a famous person named Amanda or Natalie | ≥122 | 12 | 50 | rebuild the list from the rule |
| songwordd/american | Name a song with "American" or "USA" in the title | ≥123 | 13 | 50 | rebuild the list from the rule |
| named6/monica | Name a famous person or character named Monica, Mona or Molly | ≥128 | 10 | 50 | rebuild the list from the rule |
| named2/rose | Name a famous person or character named Rose or Ruby | ≥129 | 13 | 50 | rebuild the list from the rule |
| named6/nelson | Name a famous person or character named Nelson or Ned | ≥130 | 41 | 50 | rebuild the list from the rule |
| named3/betty | Name a famous person or character named Betty or Barbara | ≥132 | 13 | 50 | rebuild the list from the rule |
| named/olivia | Name a famous person named Olivia or Sophia | ≥133 | 13 | 50 | rebuild the list from the rule |
| gsight/singapore | Name a landmark or sight in Singapore | 134 | 17 | 50 | rebuild the list from the rule |
| named/lisa | Name a famous person named Lisa or Linda | ≥135 | 13 | 50 | rebuild the list from the rule |
| named2/drew | Name a famous person named Drew or Dylan | ≥137 | 13 | 50 | rebuild the list from the rule |
| named6/carol | Name a famous person or character named Carol or Caroline | ≥140 | 13 | 50 | rebuild the list from the rule |
| named4/abby | Name a famous person named Abby, Allison or Ashley | ≥141 | 12 | 50 | rebuild the list from the rule |
| named6/theo | Name a famous person or character named Theo or Theodore | ≥141 | 13 | 50 | rebuild the list from the rule |
| named6/clark | Name a famous person or character named Clark or Clint | ≥142 | 13 | 50 | rebuild the list from the rule |
| named4/courtney | Name a famous person named Courtney, Christina or Crystal | ≥143 | 13 | 50 | rebuild the list from the rule |
| named/tom | Name a famous person named Tom | ≥144 | 13 | 50 | rebuild the list from the rule |
| named/taylor | Name a famous person named Taylor | ≥145 | 13 | 50 | rebuild the list from the rule |
| named4/brooke | Name a famous person named Brooke, Bella or Bianca | ≥145 | 13 | 50 | rebuild the list from the rule |
| named6/wilbur | Name a famous person or character named Wilbur or Wilson | ≥145 | 13 | 50 | rebuild the list from the rule |
| named4/dana | Name a famous person named Dana, Donna or Debbie | ≥147 | 13 | 50 | rebuild the list from the rule |
| named4/gina | Name a famous person named Gina, Gwen or Grace | ≥148 | 13 | 50 | rebuild the list from the rule |
| named6/val | Name a famous person named Val, Vera or Vivian | ≥150 | 44 | 50 | rebuild the list from the rule |
| named/kate | Name a famous person named Kate or Katie | ≥152 | 13 | 50 | rebuild the list from the rule |
| named6/cliff | Name a famous person or character named Cliff, Clyde or Clifford | ≥152 | 13 | 50 | rebuild the list from the rule |
| peopledaily/named3 | Name a famous person named Adam or Brian | ≥155 | 13 | 50 | rebuild the list from the rule |
| named2/jamie | Name a famous person named Jamie or Jenny | ≥158 | 12 | 50 | rebuild the list from the rule |
| named6/dorothy | Name a famous person or character named Dorothy or Doris | ≥158 | 13 | 50 | rebuild the list from the rule |
| fchar/attackontitan | Name an Attack on Titan character | 164 | 16 | 50 | rebuild the list from the rule |
| named6/jimmy | Name a famous person or character named Jimmy or Jimi | ≥165 | 13 | 50 | rebuild the list from the rule |
| named3/alice | Name a famous person or character named Alice or Angela | ≥166 | 12 | 50 | rebuild the list from the rule |
| named4/hank | Name a famous person or character named Hank or Hugh | ≥167 | 13 | 50 | rebuild the list from the rule |
| songwordd/ghost | Name a song with "ghost" or "spirit" in the title | ≥168 | 13 | 50 | rebuild the list from the rule |
| named6/archie | Name a famous person or character named Archie or Arthur | ≥170 | 13 | 50 | rebuild the list from the rule |
| songwordd/lights | Name a song with "lights" in the title | ≥172 | 39 | 50 | rebuild the list from the rule |
| named6/glen | Name a famous person or character named Glen, Gus or Gil | ≥173 | 13 | 50 | rebuild the list from the rule |
| named/matt | Name a famous person named Matt or Matthew | ≥175 | 12 | 50 | rebuild the list from the rule |
| named3/tina | Name a famous person named Tina, Vanessa or Wendy | ≥177 | 13 | 50 | rebuild the list from the rule |
| named/nick | Name a famous person named Nick or Nicole | ≥178 | 13 | 50 | rebuild the list from the rule |
| named6/cole | Name a famous person named Cole, Connor or Colin | ≥178 | 12 | 50 | rebuild the list from the rule |
| named5/eli | Name a famous person named Eli, Elliot or Ellen | ≥181 | 13 | 50 | rebuild the list from the rule |
| named3/julia | Name a famous person named Julia, Julie or Juliet | ≥182 | 13 | 50 | rebuild the list from the rule |
| named4/neil | Name a famous person named Neil or Norman | ≥183 | 13 | 50 | rebuild the list from the rule |
| named6/toby | Name a famous person or character named Toby or Tommy | ≥183 | 13 | 50 | rebuild the list from the rule |
| named6/marge | Name a famous person or character named Marge, Maggie or Margaret | ≥184 | 13 | 50 | rebuild the list from the rule |
| peopledaily/named4 | Name a famous person named Anna, Hannah or Grace | ≥185 | 13 | 50 | rebuild the list from the rule |
| model/suv | Name a minivan or people carrier | 186 | 38 | 50 | rebuild the list from the rule |
| named6/dom | Name a famous person or character named Dom, Dominic or Dominique | ≥187 | 13 | 50 | rebuild the list from the rule |
| named/alex | Name a famous person named Alex or Alexander | ≥189 | 13 | 50 | rebuild the list from the rule |
| gsight/athens | Name a landmark or sight in Athens | 190 | 41 | 50 | rebuild the list from the rule |
| named6/abe | Name a famous person or character named Abe or Abraham | ≥191 | 13 | 50 | rebuild the list from the rule |
| named4/naomi | Name a famous person named Naomi, Nora or Nina | ≥192 | 13 | 50 | rebuild the list from the rule |
| named5/quinn | Name a famous person named Quincy, Quinn or Isabella | ≥198 | 12 | 50 | rebuild the list from the rule |
| named3/ella | Name a famous person or character named Ella, Eva or Emma | ≥199 | 12 | 50 | rebuild the list from the rule |
| named3/tyler | Name a famous person named Tyler, Travis or Zach | ≥202 | 13 | 50 | rebuild the list from the rule |
| named/steve | Name a famous person named Steve or Steven | ≥203 | 13 | 50 | rebuild the list from the rule |
| named5/marshall | Name a famous person named Marshall, Marvin or Martha | ≥206 | 13 | 50 | rebuild the list from the rule |
| musicdaily/word4 | Name a song with "car" or "drive" in the title | ≥208 | 13 | 50 | rebuild the list from the rule |
| named/tony | Name a famous person named Tony or Anthony | ≥210 | 13 | 50 | rebuild the list from the rule |
| named4/vince | Name a famous person named Vince, Walter or Walt | ≥213 | 13 | 50 | rebuild the list from the rule |
| screendaily/word3 | Name a movie with "fast" or "speed" in the title | ≥217 | 13 | 50 | rebuild the list from the rule |
| songwordd/friend | Name a song with "friend" in the title | ≥218 | 10 | 50 | rebuild the list from the rule |
| named4/brad | Name a famous person named Brad, Brett or Brian | ≥218 | 13 | 50 | rebuild the list from the rule |
| named5/joan | Name a famous person named Joan, Joy or Judy | ≥218 | 13 | 50 | rebuild the list from the rule |
| named6/ivan | Name a famous person or character named Ivan or Igor | ≥218 | 12 | 50 | rebuild the list from the rule |
| named6/rocky | Name a famous person or character named Rocky, Rod or Roy | ≥220 | 13 | 50 | rebuild the list from the rule |
| tv/medical | Name a doctor or hospital show | 221 | 35 | 50 | rebuild the list from the rule |
| named4/fred | Name a famous person or character named Fred or Felix | ≥231 | 13 | 50 | rebuild the list from the rule |
| named6/gene | Name a famous person or character named Gene or Jean | ≥232 | 13 | 50 | rebuild the list from the rule |
| named6/alan | Name a famous person named Alan or Alfred | ≥237 | 13 | 50 | rebuild the list from the rule |
| named5/lewis | Name a famous person named Lewis, Lionel or Lily | ≥241 | 12 | 50 | rebuild the list from the rule |
| named3/aaron | Name a famous person named Aaron, Austin or Blake | ≥244 | 13 | 50 | rebuild the list from the rule |
| named2/jordan | Name a famous person named Jordan or Morgan | ≥249 | 13 | 50 | rebuild the list from the rule |
| named5/arnold | Name a famous person named Arnold or Albert | ≥252 | 13 | 50 | rebuild the list from the rule |
| named6/otto | Name a famous person or character named Otto or Oswald | ≥253 | 13 | 50 | rebuild the list from the rule |
| named/max | Name a famous person or character named Max or Jake | ≥268 | 13 | 50 | rebuild the list from the rule |
| songwordd/devil | Name a song with "devil" or "hell" in the title | ≥273 | 34 | 50 | rebuild the list from the rule |
| songwordd/remember | Name a song with "remember" or "memory" in the title | ≥285 | 12 | 50 | rebuild the list from the rule |
| songwordd/sorry | Name a song with "sorry", "please" or "thank you" in the title | ≥288 | 13 | 50 | rebuild the list from the rule |
| peopledaily/named2 | Name a famous person named Justin, Jason or Josh | ≥291 | 13 | 50 | rebuild the list from the rule |
| named/charlie | Name a famous person named Charlie or Charles | ≥293 | 13 | 50 | rebuild the list from the rule |
| peopledaily/named5 | Name a famous person named Eddie, Freddie or Frank | ≥317 | 13 | 50 | rebuild the list from the rule |
| book/childrens | Name a nursery rhyme | 348 | 45 | 50 | rebuild the list from the rule |
| named5/gordon | Name a famous person named Gordon, Graham or Howard | ≥350 | 13 | 50 | rebuild the list from the rule |
| named3/ron | Name a famous person or character named Ron, Roger or Scott | ≥357 | 13 | 50 | rebuild the list from the rule |
| songword/party | Name a song with "party" or "celebrate" in the title | ≥358 | 13 | 50 | rebuild the list from the rule |
| xmassongs/christmascarol | Name a Christmas carol | 359 | 44 | 50 | rebuild the list from the rule |
| named2/larry | Name a famous person named Larry, Jerry or Gary | ≥364 | 13 | 50 | rebuild the list from the rule |
| songwordd/mama | Name a song with "mama", "papa" or "daddy" in the title | ≥371 | 11 | 50 | rebuild the list from the rule |
| songwordd/mountain | Name a song with "mountain", "wind" or "storm" in the title | ≥376 | 12 | 50 | rebuild the list from the rule |
| mammal/mammal | Name a wild cat | 384 | 40 | 50 | rebuild the list from the rule |
| songwordd/king | Name a song with "king", "queen" or "prince" in the title | ≥396 | 12 | 50 | rebuild the list from the rule |
| songword/dream | Name a song with "dream" in the title | ≥407 | 13 | 50 | rebuild the list from the rule |
| named6/dwight | Name a famous person or character named Dwight or Duke | ≥407 | 13 | 50 | rebuild the list from the rule |
| city/europe | Name a city on the Danube | 410 | 37 | 50 | rebuild the list from the rule |
| songword/dance | Name a song with "dance" in the title | ≥412 | 13 | 50 | rebuild the list from the rule |
| named2/carl | Name a famous person named Carl, Ray or Tim | ≥421 | 13 | 50 | rebuild the list from the rule |
| peopledaily/named6 | Name a famous person named Bruce, Billy or Bill | ≥439 | 13 | 50 | rebuild the list from the rule |
| vegetable/vegetable | Name a type of potato dish | 440 | 38 | 50 | rebuild the list from the rule |
| songword/water | Name a song with "water", "ocean" or "river" in the title | ≥452 | 12 | 50 | rebuild the list from the rule |
| musicdaily/word1 | Name a song with "Christmas" or "snow" in the title | ≥461 | 13 | 50 | rebuild the list from the rule |
| moviewordd/ghost | Name a movie with "ghost" in the title | ≥467 | 13 | 50 | rebuild the list from the rule |
| songword/night | Name a song with "night" in the title | ≥469 | 13 | 50 | rebuild the list from the rule |
| songwordd/man | Name a song with "man" in the title | ≥476 | 12 | 50 | rebuild the list from the rule |
| songword/love | Name a song with "love" in the title | ≥479 | 13 | 50 | rebuild the list from the rule |
| songword/baby | Name a song with "baby" in the title | ≥484 | 13 | 50 | rebuild the list from the rule |
| songword/world | Name a song with "world" in the title | ≥485 | 11 | 50 | rebuild the list from the rule |
| space/galaxy | Name a comet | 488 | 11 | 50 | rebuild the list from the rule |
| songword/goodbye | Name a song with "hello" or "goodbye" in the title | ≥491 | 13 | 50 | rebuild the list from the rule |
| songword/sweet | Name a song with "sweet" or "sugar" in the title | ≥495 | 13 | 50 | rebuild the list from the rule |
| maker/founder | Name a car company founder | 499 | 43 | 50 | rebuild the list from the rule |
| maker/kmoto | Name a motorcycle maker from Italy or Japan | 501 | 35 | 50 | rebuild the list from the rule |
| musicdaily/word3 | Name a song with "cry" or "tears" in the title | ≥526 | 12 | 50 | rebuild the list from the rule |
| songword/beautiful | Name a song with "beautiful" or "pretty" in the title | ≥531 | 13 | 50 | rebuild the list from the rule |
| object/jewellery | Name a type of jewellery | 536 | 38 | 50 | rebuild the list from the rule |
| farm/farm | Name a baby animal | 538 | 35 | 50 | rebuild the list from the rule |
| moviewordd/school | Name a movie with "school" or "class" in the title | ≥538 | 11 | 50 | rebuild the list from the rule |
| songwordd/happy | Name a song with "happy" or "smile" in the title | ≥542 | 13 | 50 | rebuild the list from the rule |
| songword/crazy | Name a song with "crazy" or "wild" in the title | ≥565 | 13 | 50 | rebuild the list from the rule |
| songword/fly | Name a song with "fly" or "high" in the title | ≥568 | 13 | 50 | rebuild the list from the rule |
| songwordd/feel | Name a song with "feel" or "feeling" in the title | ≥570 | 12 | 50 | rebuild the list from the rule |
| songwordd/run | Name a song with "run" or "fall" in the title | ≥574 | 13 | 50 | rebuild the list from the rule |
| songword/star | Name a song with "star" or "sky" in the title | ≥581 | 13 | 50 | rebuild the list from the rule |
| songword/forever | Name a song with "forever" or "always" in the title | ≥581 | 13 | 50 | rebuild the list from the rule |
| songword/rock | Name a song with "rock" or "roll" in the title | ≥587 | 13 | 50 | rebuild the list from the rule |
| songwordd/lonely | Name a song with "lonely" or "alone" in the title | ≥606 | 11 | 50 | rebuild the list from the rule |
| songwordd/eyes | Name a song with "eyes" or "hands" in the title | ≥628 | 13 | 50 | rebuild the list from the rule |
| screendaily/word1 | Name a movie with "Christmas" or "Santa" in the title | ≥633 | 11 | 50 | rebuild the list from the rule |
| songword/fire | Name a song with "fire" or "hot" in the title | ≥650 | 13 | 50 | rebuild the list from the rule |
| screendaily/word2 | Name a movie with "war" or "fight" in the title | ≥656 | 13 | 50 | rebuild the list from the rule |
| breakfast/breakfast | Name something you put on toast | 659 | 34 | 50 | rebuild the list from the rule |
| movieword/story | Name a movie with "story" or "monster" in the title | ≥667 | 11 | 50 | rebuild the list from the rule |
| gislc/egypt | Name an island that belongs to Egypt | 669 | 38 | 50 | rebuild the list from the rule |
| character/superhero | Name a superpower | 677 | 42 | 50 | rebuild the list from the rule |
| movieword/game | Name a movie with "game" or "play" in the title | ≥683 | 11 | 50 | rebuild the list from the rule |
| moviewordd/summer | Name a movie with "summer" or "winter" in the title | ≥718 | 13 | 50 | rebuild the list from the rule |
| music/kpop | Name a K-pop group | 739 | 46 | 50 | rebuild the list from the rule |
| moviewordd/last | Name a movie with "last" or "final" in the title | ≥751 | 13 | 50 | rebuild the list from the rule |
| xmasmovies/christmascartoonortvspecial | Name a Christmas cartoon or TV special | 761 | 40 | 50 | rebuild the list from the rule |
| movieword/star | Name a movie with "star" or "space" in the title | ≥771 | 11 | 50 | rebuild the list from the rule |
| songwordd/want | Name a song with "want" or "need" in the title | ≥828 | 42 | 50 | rebuild the list from the rule |
| songwordd/stop | Name a song with "stop" or "go" in the title | ≥848 | 44 | 50 | rebuild the list from the rule |
| songwordd/good | Name a song with "good" or "bad" in the title | ≥886 | 13 | 50 | rebuild the list from the rule |
| songword/life | Name a song with "life" or "live" in the title | ≥889 | 13 | 50 | rebuild the list from the rule |
| movieword/dead | Name a movie with "dead" or "death" in the title | ≥891 | 11 | 50 | rebuild the list from the rule |
| movieword/girlboy | Name a movie with "girl" or "boy" in the title | ≥905 | 11 | 50 | rebuild the list from the rule |
| movieword/little | Name a movie with "little" or "big" in the title | ≥906 | 13 | 50 | rebuild the list from the rule |
| movieword/dark | Name a movie with "dark" or "black" in the title | ≥908 | 13 | 50 | rebuild the list from the rule |
| songword/girl | Name a song with "girl" or "boy" in the title | ≥911 | 13 | 50 | rebuild the list from the rule |
| movieword/secret | Name a movie with "secret" or "lost" in the title | ≥919 | 13 | 50 | rebuild the list from the rule |
| screendaily/word4 | Name a movie with "girl" or "lady" in the title | ≥923 | 11 | 50 | rebuild the list from the rule |
| movieword/house | Name a movie with "house" or "home" in the title | ≥938 | 13 | 50 | rebuild the list from the rule |
| tv/gameshow | Name a TV game show | 965 | 18 | 50 | rebuild the list from the rule |
| explorer/explorer | Name a famous pirate | 992 | 41 | 50 | rebuild the list from the rule |
| landmark/landmark | Name a famous statue | 1000+ | 22 | 50 | rebuild the list from the rule |
| vehicle/vehicle | Name a type of vehicle | 1000+ | 46 | 50 | rebuild the list from the rule |
| wild/robot | Name a famous robot | 1000+ | 49 | 50 | rebuild the list from the rule |
| engine/fuel | Name a type of fuel | 1000+ | 28 | 50 | rebuild the list from the rule |
| songword/time | Name a song with "time" or "day" in the title | 1000+ | 13 | 50 | rebuild the list from the rule |
| movieword/man | Name a movie with "man" in the title | 1000+ | 12 | 50 | rebuild the list from the rule |
| movieword/love | Name a movie with "love" in the title | 1000+ | 13 | 50 | rebuild the list from the rule |
| movieword/night | Name a movie with "night" or "day" in the title | 1000+ | 13 | 50 | rebuild the list from the rule |
| gunesco/brazil | Name a UNESCO World Heritage Site in Brazil | 1000+ | 37 | 50 | rebuild the list from the rule |
| model/model | Name a car with an animal name | 1000+ | 45 | 50 | rebuild the list from the rule |
| model/sports | Name a JDM car | 1000+ | 39 | 50 | rebuild the list from the rule |
| wild/font | Name a typeface or font | 1000+ | 42 | 50 | rebuild the list from the rule |
| movie/christmas | Name a Christmas movie | 1000+ | 45 | 50 | rebuild the list from the rule |
| songword/heart | Name a song with "heart" in the title | 1000+ | 13 | 50 | rebuild the list from the rule |
| object/furniture | Name a piece of furniture | 1000+ | 45 | 50 | rebuild the list from the rule |
| colour/colour | Name a shape | 1000+ | 39 | 50 | rebuild the list from the rule |
| book/childrens | Name a fairy tale | 1000+ | 42 | 50 | rebuild the list from the rule |
| object/school | Name a school subject | 1000+ | 43 | 50 | rebuild the list from the rule |
| beach/beach | Name a famous beach | 1000+ | 49 | 50 | rebuild the list from the rule |
| object/furniture | Name a room in a house | 1000+ | 33 | 50 | rebuild the list from the rule |
| object/garage | Name a tool | 1000+ | 46 | 50 | rebuild the list from the rule |

162 rules couldn't be counted (the count timed out: rules that scan descriptions or very large class trees, which match far more than 50 items).

## ONE IN A VROOMILLION

How the slot is assigned (js/logic.js `rankedLists`): the lists run from most obvious (TRAFFIC) to rarest; the prompt's one Vroomillion is the last answer of its rarest non-empty list. Every other answer written as a Vroomillion plays as TURBO, the long tail (deep/) and answers found online are capped at TURBO, and CRAZY MODE's jackpot is the first two TRAFFIC answers, so it never meets the Vroomillion. A list of TRAFFIC answers only has none.

Now, for every prompt in play with a rule:

| result | prompts |
|---|---:|
| ok: one, real, obscure | 1344 |
| not found under the rule | 325 |
| well known | 124 |
| lookup failed (Wikidata busy) | 2 |

Every prompt in play with a rule now has exactly one Vroomillion. 247 lists had none (TRAFFIC answers only); each was given one: a real item the prompt's rule accepts, not already on the list, in few Wikipedias (3-8, or up to 20 under the rule's FAST LANE line for "a famous person named…", whose rule starts at 8), and found by the live check's own lookup. Nothing else on those lists changed. Picks are automatic: worth a look (list below).

Not changed, for review:

- **not found under the rule**: the Vroomillion is a real right answer, but the live lookup's search ranks another item with that name first ("Gigi" for a Best Picture winner). The written list accepts it first, so players are fine; only the online check can't confirm it.
- **well known**: a person picked it, but more Wikipedias cover it than the rule's FAST LANE line. Left alone: a film like The Hustler can be rare for players however many Wikipedias have it.

<details><summary>Vroomillions for review</summary>

| wording | Vroomillion | problem |
|---|---|---|
| Name a Adam Sandler movie | time out | not found under the rule |
| Name a BTS song | intro: never mind | not found under the rule |
| Name a Bee Gees song | wedding day | not found under the rule |
| Name a Best Animated Feature winner | guillermo del toro's pinocchio | not found under the rule |
| Name a Best Picture Oscar winner | gigi | not found under the rule |
| Name a Better Call Saul character | juan bolsa | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Beyoncé song | haunted | not found under the rule |
| Name a Bill Murray movie | diamond | not found under the rule |
| Name a Bill Murray or John Candy movie | nothing lasts forever | not found under the rule |
| Name a Billie Eilish song | l'amour de ma vie | not found under the rule |
| Name a Billy Joel song | all my life | not found under the rule |
| Name a Billy Ocean or Rick James song | in the ghetto | not found under the rule |
| Name a Bob Dylan song | my own version of you | not found under the rule |
| Name a Bon Jovi song | when we were beautiful | not found under the rule |
| Name a Brad Pitt movie | contact | not found under the rule |
| Name a British car brand | ginetta | well known (17 Wikipedias, FAST LANE line 15) |
| Name a British sitcom | doctor in the house | not found under the rule |
| Name a Britney Spears song | clumsy | not found under the rule |
| Name a Brooks & Dunn, Alan Jackson or George Strait song | i'd like to have that one back | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Bruce Springsteen song | mary queen of arkansas | not found under the rule |
| Name a Bruno Mars song | bubble butt | not found under the rule |
| Name a CBS show | hagen | not found under the rule |
| Name a CCR, Tom Petty or Lynyrd Skynyrd song | wildflowers | not found under the rule |
| Name a Caribbean island or country | isla de la juventud | not found under the rule |
| Name a Chadwick Boseman or Michael B. Jordan movie | pastor brown | not found under the rule |
| Name a Cher or Celine Dion song | vole | not found under the rule |
| Name a Chevrolet model | corvette grand sport | not found under the rule |
| Name a Childish Gambino, Chance the Rapper or Kid Cudi song | baptized in fire | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Chris Hemsworth or Paul Rudd movie | subversion | not found under the rule |
| Name a Chris Stapleton, Jason Aldean or Kacey Musgraves song | drowns the whiskey | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Christmas movie | the night before | well known (27 Wikipedias, FAST LANE line 15) |
| Name a Christmas movie from 2000 or later | a christmas in conway | not found under the rule |
| Name a Christmas movie from the '80s or '90s | santa claus conquers the martians | not found under the rule |
| Name a Christmas pop song | please come home for christmas | not found under the rule |
| Name a Christmas song | apple tree wassail | not found under the rule |
| Name a Christmas tradition | first footing | not found under the rule |
| Name a Christmas tradition from another country | molten tin | not found under the rule |
| Name a Christopher Nolan film | tarantella | not found under the rule |
| Name a Clint Eastwood movie | milius | not found under the rule |
| Name a Clint Eastwood or Al Pacino movie | salomé | not found under the rule |
| Name a Coldplay song | alien choir | not found under the rule |
| Name a Counting Crows, Third Eye Blind or Hootie & the Blowfish song | i want you | not found under the rule |
| Name a Cyndi Lauper, Bananarama or Go-Go's song | only your love | not found under the rule |
| Name a DMX, LL Cool J or Run-DMC song | i'm that type of guy | well known (2 Wikipedias, FAST LANE line 2) |
| Name a David Bowie song | tryin' to get to heaven | not found under the rule |
| Name a Dean Martin, Louis Armstrong or Nat King Cole song | people will say we're in love | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Disney Princess character | esmeralda | not found under the rule |
| Name a Disney animated movie | make mine music | not found under the rule |
| Name a Disney character | j. audubon woodlore | not found under the rule |
| Name a Disney princess | melody | not found under the rule |
| Name a Disney song | god help the outcasts | not found under the rule |
| Name a Dolly Parton song | single women | not found under the rule |
| Name a Drake song | jumbotron shit poppin | not found under the rule |
| Name a Dua Lipa song | pretty please | not found under the rule |
| Name a Family Guy character | mister ludwig | not found under the rule |
| Name a Ferrari model | sp38 | not found under the rule |
| Name a Fifth Harmony, Little Mix or Pussycat Dolls song | grown | not found under the rule |
| Name a Finding Nemo character | crush | not found under the rule |
| Name a Fleetwood Mac song | blue letter | not found under the rule |
| Name a Florence Pugh movie | father of the bride part 3 | well known (4 Wikipedias, FAST LANE line 4) |
| Name a Foreigner, Styx or REO Speedwagon song | you need love | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Fox show | take me out | not found under the rule |
| Name a Frank Sinatra song | reaching for the moon | not found under the rule |
| Name a Garth Brooks or Shania Twain song | the river | not found under the rule |
| Name a Gary Oldman movie | sin | not found under the rule |
| Name a Gene Wilder or Mel Brooks movie | rhinoceros | not found under the rule |
| Name a George Ezra, James Arthur or Rag'n'Bone Man song | can i be him | well known (2 Wikipedias, FAST LANE line 2) |
| Name a George Lucas film | freiheit | not found under the rule |
| Name a German car brand | wanderer | not found under the rule |
| Name a Hall & Oates or Huey Lewis song | soldering | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Halle Berry movie | the wedding | not found under the rule |
| Name a Hanson, Aaron Carter or Jesse McCartney song | fool's gold | not found under the rule |
| Name a Harrison Ford movie | milius | not found under the rule |
| Name a Harry Styles song | why don't we go there | not found under the rule |
| Name a Henry Cavill movie | laguna | not found under the rule |
| Name a Honda model | t360 | well known (12 Wikipedias, FAST LANE line 10) |
| Name a House of the Dragon character | tyland lannister | well known (1 Wikipedias, FAST LANE line 1) |
| Name a JDM car | nissan pao | well known (16 Wikipedias, FAST LANE line 12) |
| Name a James Brown, Ray Charles or Otis Redding song | i'm a greedy man | well known (2 Wikipedias, FAST LANE line 2) |
| Name a James Cameron film | rambo: first blood part ii | not found under the rule |
| Name a James Taylor, Carole King or Cat Stevens song | trouble | not found under the rule |
| Name a Jamie Lee Curtis or Lindsay Lohan movie | love letters | not found under the rule |
| Name a Japanese car brand | dome | not found under the rule |
| Name a Jimmy Eat World, Yellowcard or All Time Low song | damned if i do ya | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Jonas Brothers or Hilary Duff song | wilderness | not found under the rule |
| Name a Justin Bieber song | 4 me | not found under the rule |
| Name a K-pop group | fin.k.l | well known (18 Wikipedias, FAST LANE line 15) |
| Name a Kanye West song | so appalled | not found under the rule |
| Name a Kate Winslet movie | buttons | not found under the rule |
| Name a Katy Perry song | only love | not found under the rule |
| Name a Keith Urban, Brad Paisley or Dierks Bentley song | am i the only one | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Kendrick Lamar song | range brothers | not found under the rule |
| Name a Kenny Chesney, Zac Brown Band or Blake Shelton song | savior's shadow | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Kenny Loggins or Christopher Cross song | conviction of the heart | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Kevin Hart movie | exit strategy | not found under the rule |
| Name a Kings of Leon, The Fray or Snow Patrol song | syndicate | not found under the rule |
| Name a Kygo, Zedd or Alesso song | id | not found under the rule |
| Name a Kylie Minogue song | beautiful | not found under the rule |
| Name a Lady Gaga song | why did you do that? | not found under the rule |
| Name a Lamborghini model | faena | not found under the rule |
| Name a Latin music star | desi arnaz | not found under the rule |
| Name a Lauryn Hill, Fugees or Erykah Badu song | turn me away | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Legend of Zelda game | the legend of zelda: game & watch | not found under the rule |
| Name a Liam Neeson or Jason Statham movie | lamb | not found under the rule |
| Name a Lifehouse, Daughtry or 3 Doors Down song | over you | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Lil Nas X or Megan Thee Stallion song | freak | not found under the rule |
| Name a Linkin Park song | lies greed misery | not found under the rule |
| Name a Looney Tunes character | count bloodcount | not found under the rule |
| Name a Lord of the Rings character | eru ilúvatar | not found under the rule |
| Name a Luke Bryan, Thomas Rhett or Kane Brown song | what's your country song | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Lupita Nyong'o movie | east river | not found under the rule |
| Name a Madonna song | i don't give a | not found under the rule |
| Name a Margot Kidder movie | louisiana | not found under the rule |
| Name a Margot Robbie or Zendaya movie | dreamland | not found under the rule |
| Name a Mariah Carey song | betcha gon' know | not found under the rule |
| Name a Marvel Cinematic Universe character | kahhori | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Marvel character | jiang li | not found under the rule |
| Name a Marvel movie | nick fury agent of shield | not found under the rule |
| Name a Marvin Gaye, Diana Ross or Smokey Robinson song | one love in my lifetime | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Mary J. Blige, Boyz II Men or Bobby Brown song | let it snow | not found under the rule |
| Name a Matthew Broderick or Macaulay Culkin movie | the music man | not found under the rule |
| Name a Meghan Trainor, Jason Derulo or Charlie Puth song | acapulco | not found under the rule |
| Name a Michael Jackson song | farewell my summer love | not found under the rule |
| Name a Miranda Lambert, Martina McBride or LeAnn Rimes song | everybody's someone | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Muppet | the storyteller's dog | not found under the rule |
| Name a Neil Diamond, Barry Manilow or Lionel Richie song | nevertheless | not found under the rule |
| Name a Netflix show | the hawk | not found under the rule |
| Name a Nicolas Cage or Mark Wahlberg movie | traveller | not found under the rule |
| Name a Nintendo character | clawgrip | not found under the rule |
| Name a Nordic country | faroe islands | not found under the rule |
| Name a Pearl Jam, Soundgarden or Alice in Chains song | deep | not found under the rule |
| Name a Pedro Pascal movie | tropico | not found under the rule |
| Name a Peter Jackson film | crossing the line | not found under the rule |
| Name a Phineas and Ferb character | carl karl | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Pink Floyd song | scream thy last scream | not found under the rule |
| Name a Pirates of the Caribbean character | henry turner | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Pitbull, Flo Rida or Black Eyed Peas song | fuego | not found under the rule |
| Name a Pokémon character | georgia | not found under the rule |
| Name a Porsche model | c88 | not found under the rule |
| Name a Power Rangers character | blue ranger | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Prince song | stare | not found under the rule |
| Name a Quentin Tarantino film | crimson tide | not found under the rule |
| Name a Rascal Flatts, Lady A or The Chicks song | everybody knows | not found under the rule |
| Name a Reba, Faith Hill or Tim McGraw song | for a little while | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Red Hot Chili Peppers song | eddie | not found under the rule |
| Name a Rihanna song | cold case love | not found under the rule |
| Name a Robin Williams movie | live on broadway | not found under the rule |
| Name a Rocky movie | creed iii | well known (31 Wikipedias, FAST LANE line 25) |
| Name a SZA song | drive | not found under the rule |
| Name a Sabrina Carpenter song | so this is love | not found under the rule |
| Name a Sam Cooke, Bill Withers or Al Green song | love is a beautiful thing | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Scarlett Johansson movie | fall | not found under the rule |
| Name a Scarlett Johansson or Jennifer Lawrence movie | fall | not found under the rule |
| Name a Selena Gomez or Demi Lovato song | vulnerable | not found under the rule |
| Name a Shaboozey, Benson Boone or Teddy Swims song | change your mind | not found under the rule |
| Name a Shakespeare play | cardenio | not found under the rule |
| Name a Shakira song | todos juntos | not found under the rule |
| Name a Shawn Mendes or Camila Cabello song | something's gotta give | not found under the rule |
| Name a Sia, Sam Smith or Lewis Capaldi song | rush | not found under the rule |
| Name a Sigourney Weaver movie | rakka | not found under the rule |
| Name a Simpsons character | shary bobbins | not found under the rule |
| Name a Smashing Pumpkins, Offspring or Sublime song | quasar | not found under the rule |
| Name a South Park character | harbuckle | not found under the rule |
| Name a Spice Girls song | never give up on the good times (stent radio mix) | not found under the rule |
| Name a Star Wars character | lumpy | not found under the rule |
| Name a Steven Spielberg film | the unknown soldier | not found under the rule |
| Name a Stevie Wonder song | keep our love alive | not found under the rule |
| Name a Sugar Ray, Smash Mouth or Barenaked Ladies song | the history of everything | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Sylvester Stallone movie | milius | not found under the rule |
| Name a TV sitcom | spy | not found under the rule |
| Name a Taylor Swift song | honey | not found under the rule |
| Name a That '70s Show character | edna hyde | well known (1 Wikipedias, FAST LANE line 1) |
| Name a Tom Jones or Engelbert Humperdinck song | winter world of love | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Toto, Chicago or Boston song | you are on my mind | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Toyota model | origin | not found under the rule |
| Name a Travis Scott song | type shit | not found under the rule |
| Name a Tupac, Biggie or Nas song | the message | not found under the rule |
| Name a US founding father | george wythe | not found under the rule |
| Name a US state | delaware | well known (222 Wikipedias, FAST LANE line 100) |
| Name a US state capital that isn't the state's biggest city | hartford | well known (142 Wikipedias, FAST LANE line 25) |
| Name a US state on the Mississippi River | kentucky | well known (223 Wikipedias, FAST LANE line 100) |
| Name a US state that borders Canada | pennsylvania | well known (235 Wikipedias, FAST LANE line 100) |
| Name a Weezer song | records | not found under the rule |
| Name a Wes Anderson film | poison | not found under the rule |
| Name a Whoopi Goldberg movie | pitch | not found under the rule |
| Name a Will Ferrell or Ben Stiller movie | a matter of time | not found under the rule |
| Name a Will Smith movie | hampstead | not found under the rule |
| Name a Willie Nelson or Kenny Rogers song | anyone who isn't me tonight | well known (1 Wikipedias, FAST LANE line 1) |
| Name a X-Men movie | the new mutants | well known (45 Wikipedias, FAST LANE line 25) |
| Name a ZZ Top, Bob Seger or John Mellencamp song | check it out | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Zach Bryan, Jelly Roll or Lainey Wilson song | somewhere over laredo | well known (2 Wikipedias, FAST LANE line 2) |
| Name a Zoe Saldaña movie | premium | not found under the rule |
| Name a baby animal | puggle | not found under the rule |
| Name a board game that won Germany's Spiel des Jahres award | pictures | not found under the rule |
| Name a body part | pisiform | well known (38 Wikipedias, FAST LANE line 30) |
| Name a boy band or girl group | the mystics | not found under the rule |
| Name a breakfast cereal | urkel-os | not found under the rule |
| Name a breakfast food | mohinga | well known (25 Wikipedias, FAST LANE line 25) |
| Name a capital city in Africa | el aaiún | well known (111 Wikipedias, FAST LANE line 50) |
| Name a capital city in Asia | naypyitaw | well known (158 Wikipedias, FAST LANE line 50) |
| Name a capital city in Europe | mariehamn | not found under the rule |
| Name a capital city in South America | cayenne | well known (125 Wikipedias, FAST LANE line 50) |
| Name a capital that isn't its country's biggest city | yaounde | not found under the rule |
| Name a car body style | cabriolimousine | not found under the rule |
| Name a car brand | aspark | not found under the rule |
| Name a car company founder | gustave trouvé | not found under the rule |
| Name a car designer or engineer | ercole spada | well known (14 Wikipedias, FAST LANE line 12) |
| Name a car model | v16t | not found under the rule |
| Name a car with an animal name | ford ka | not found under the rule |
| Name a cartoon character | hashimoto-san | not found under the rule |
| Name a character from The Fairly OddParents | sanjay | not found under the rule |
| Name a character from The Matrix | tank | not found under the rule |
| Name a character from The Muppet Show | lips | not found under the rule |
| Name a character from The Office | gabe lewis | well known (3 Wikipedias, FAST LANE line 3) |
| Name a character from The Walking Dead | sophia peletier | well known (3 Wikipedias, FAST LANE line 3) |
| Name a character in A Christmas Carol | the schoolmaster | not found under the rule |
| Name a chemical compound | phylloquinone | well known (30 Wikipedias, FAST LANE line 25) |
| Name a chemical element | protactinium | well known (137 Wikipedias, FAST LANE line 25) |
| Name a chemical element whose symbol is one letter (like O for oxygen) | yttrium | well known (147 Wikipedias, FAST LANE line 25) |
| Name a chocolate bar or sweet | aztec bar | not found under the rule |
| Name a city in Germany | zell | not found under the rule |
| Name a city in Mexico | villa jesús maría | not found under the rule |
| Name a city in Portugal | torres novas | well known (2 Wikipedias, FAST LANE line 2) |
| Name a city in the USA | intercourse | not found under the rule |
| Name a city in the United Kingdom | middletown | not found under the rule |
| Name a city on the Danube | orsova | not found under the rule |
| Name a city on the Nile | nimule | not found under the rule |
| Name a city that has hosted the Olympics | milan | well known (226 Wikipedias, FAST LANE line 70) |
| Name a civil rights leader | jimmie lee jackson | not found under the rule |
| Name a clothing brand | anderson and sheppard | not found under the rule |
| Name a cocktail | ward eight | not found under the rule |
| Name a colour | watchet | not found under the rule |
| Name a constellation | globus aerostaticus | not found under the rule |
| Name a country in Africa | sao tome and principe | well known (274 Wikipedias, FAST LANE line 25) |
| Name a country in Asia | turkmenistan | well known (299 Wikipedias, FAST LANE line 25) |
| Name a country in Central America | belize | well known (282 Wikipedias, FAST LANE line 25) |
| Name a country in Oceania | federated states of micronesia | well known (225 Wikipedias, FAST LANE line 25) |
| Name a country in South America | falkland islands | not found under the rule |
| Name a country in the European Union | malta | well known (327 Wikipedias, FAST LANE line 25) |
| Name a country in the Middle East | cyprus | well known (327 Wikipedias, FAST LANE line 25) |
| Name a country on the Mediterranean Sea | palestine | well known (226 Wikipedias, FAST LANE line 25) |
| Name a country singer | bobbie gentry | well known (27 Wikipedias, FAST LANE line 15) |
| Name a country that borders Brazil | france | well known (428 Wikipedias, FAST LANE line 25) |
| Name a country that borders China | tajikistan | well known (308 Wikipedias, FAST LANE line 25) |
| Name a country that borders France | netherlands | well known (107 Wikipedias, FAST LANE line 25) |
| Name a country that borders Germany | luxembourg | well known (335 Wikipedias, FAST LANE line 25) |
| Name a country that borders India | bhutan | well known (306 Wikipedias, FAST LANE line 25) |
| Name a country that borders Russia | north korea | well known (314 Wikipedias, FAST LANE line 25) |
| Name a country that has hosted the FIFA World Cup | paraguay | not found under the rule |
| Name a country that uses the euro | kosovo | well known (285 Wikipedias, FAST LANE line 25) |
| Name a country where Christmas is in summer | pitcairn islands | not found under the rule |
| Name a country where French is an official language | equatorial guinea | well known (285 Wikipedias, FAST LANE line 25) |
| Name a country where French is spoken | central african republic | well known (302 Wikipedias, FAST LANE line 25) |
| Name a country where Portuguese is an official language | são tomé and príncipe | well known (274 Wikipedias, FAST LANE line 25) |
| Name a country where Spanish is an official language | equatorial guinea | well known (285 Wikipedias, FAST LANE line 25) |
| Name a country where Spanish is spoken | equatorial guinea | well known (285 Wikipedias, FAST LANE line 25) |
| Name a country where people drive on the left | suriname | well known (288 Wikipedias, FAST LANE line 25) |
| Name a country with a king, queen or emperor | saint vincent and the grenadines | well known (238 Wikipedias, FAST LANE line 25) |
| Name a country with a red and white flag | lebanon | not found under the rule |
| Name a country with more than 100 million people | philippines | well known (335 Wikipedias, FAST LANE line 25) |
| Name a country with no coastline | kosovo | well known (285 Wikipedias, FAST LANE line 25) |
| Name a country with the letter Z in its name | kyrgyzstan | well known (321 Wikipedias, FAST LANE line 25) |
| Name a crime or cop show | the untouchables | not found under the rule |
| Name a currency | syli | not found under the rule |
| Name a dessert | flija | not found under the rule |
| Name a dinosaur | brachytrachelopan | well known (25 Wikipedias, FAST LANE line 25) |
| Name a fabric | shahtoosh | not found under the rule |
| Name a fairy tale | the singing bone | well known (15 Wikipedias, FAST LANE line 15) |
| Name a famous athlete | aitana bonmatí | well known (56 Wikipedias, FAST LANE line 25) |
| Name a famous author | wisława szymborska | well known (123 Wikipedias, FAST LANE line 35) |
| Name a famous company founder | aaron montgomery ward | not found under the rule |
| Name a famous composer | alkan | not found under the rule |
| Name a famous detective | kinnear | not found under the rule |
| Name a famous dog | owney | not found under the rule |
| Name a famous explorer | ahmad ibn fadlan | well known (55 Wikipedias, FAST LANE line 25) |
| Name a famous landmark | derinkuyu | not found under the rule |
| Name a famous military leader | skanderbeg | well known (84 Wikipedias, FAST LANE line 60) |
| Name a famous movie or TV car | convert-a-car | not found under the rule |
| Name a famous person named Grant, Gavin or Garrett | gavin ewart | not found under the rule |
| Name a famous person named Mason, Miles or Milo | milo the cat | not found under the rule |
| Name a famous person named Val, Vera or Vivian | vivian liberto | not found under the rule |
| Name a famous person or character named Buddy or Bubba | buddy lucas | not found under the rule |
| Name a famous person or character named Dexter or Duncan | duncan ross | not found under the rule |
| Name a famous person or character named Dustin, Darren or Devin | devin goda | not found under the rule |
| Name a famous person or character named Ike or Iggy | ike lyric | not found under the rule |
| Name a famous person or character named Lana or Luna | luna blue | not found under the rule |
| Name a famous person or character named Rex or Reggie | reggie smith | not found under the rule |
| Name a famous person or character named Russell or Rusty | russell tyrone jones | not found under the rule |
| Name a famous person or character named Spike or Sparky | sparky woods | not found under the rule |
| Name a famous person or character named Wanda, Winnie or Winona | wanda koolmatrie | not found under the rule |
| Name a famous person or character named Woody or Wally | woody english | not found under the rule |
| Name a famous pirate | hayreddin barbarossa | well known (78 Wikipedias, FAST LANE line 12) |
| Name a famous place in New York City | the whispering gallery | not found under the rule |
| Name a famous place in Paris | la petite ceinture | not found under the rule |
| Name a famous race track | opel-rennbahn | not found under the rule |
| Name a famous road or driving route | guoliang tunnel | not found under the rule |
| Name a famous robot | box | not found under the rule |
| Name a fast food chain | henry's hamburgers | not found under the rule |
| Name a figure from Greek mythology | telchines | not found under the rule |
| Name a flower | kadupul | not found under the rule |
| Name a football (soccer) club | fc santa coloma | well known (46 Wikipedias, FAST LANE line 40) |
| Name a football (soccer) position | half-winger | not found under the rule |
| Name a fruit | araza | not found under the rule |
| Name a gemstone | serendibite | not found under the rule |
| Name a hat | gat | not found under the rule |
| Name a herb or spice | radhuni | not found under the rule |
| Name a hobby | whittling | not found under the rule |
| Name a holiday or celebration | jonkonnu | not found under the rule |
| Name a job | professional mourner | not found under the rule |
| Name a kids' TV show | dot and the kangaroo | not found under the rule |
| Name a kind of Christmas tree | feather tree | not found under the rule |
| Name a kind of milk | doogh | not found under the rule |
| Name a lake in Europe | orel | not found under the rule |
| Name a landlocked country | eswatini | well known (287 Wikipedias, FAST LANE line 25) |
| Name a landmark or sight in Shanghai | shanghai south railway station | well known (17 Wikipedias, FAST LANE line 8) |
| Name a landmark or sight in Singapore | hilton singapore orchard | well known (4 Wikipedias, FAST LANE line 4) |
| Name a luxury fashion brand | vivienne westwood | not found under the rule |
| Name a martial art or combat sport | vajra-mushti | not found under the rule |
| Name a member of the British royal family | lady rose gilman | not found under the rule |
| Name a minivan or people carrier | renault avantime | well known (21 Wikipedias, FAST LANE line 8) |
| Name a mobile game | bounce | not found under the rule |
| Name a moon of Jupiter or Saturn | peggy | not found under the rule |
| Name a motorbike brand | ascot pullin | not found under the rule |
| Name a movie based on a book | ordinary people | well known (49 Wikipedias, FAST LANE line 25) |
| Name a movie with "American" in the title | american ninja warrior | not found under the rule |
| Name a movie with "life" or "time" in the title | the life of emile zola | well known (49 Wikipedias, FAST LANE line 30) |
| Name a movie with a sequel | bad santa | well known (40 Wikipedias, FAST LANE line 25) |
| Name a movie with an animal in the title | zebra | not found under the rule |
| Name a muscle car | ford falcon xb | not found under the rule |
| Name a museum in Bogotá | museo de arte miguel urrutia | well known (3 Wikipedias, FAST LANE line 3) |
| Name a musical instrument | octobass | well known (28 Wikipedias, FAST LANE line 25) |
| Name a national park in China | dalian yinshitan forest national park | well known (2 Wikipedias, FAST LANE line 2) |
| Name a neighbourhood or district of Bogotá | carvajal | not found under the rule |
| Name a neighbourhood or district of Buenos Aires | palermo soho | well known (2 Wikipedias, FAST LANE line 2) |
| Name a neighbourhood or district of Istanbul | saray | not found under the rule |
| Name a novel first published in the 1800s | shirley | not found under the rule |
| Name a nursery rhyme | lavender's blue | not found under the rule |
| Name a nut or seed | sapucaia nut | not found under the rule |
| Name a part of an engine | rotor housing | not found under the rule |
| Name a perfume | elixir | not found under the rule |
| Name a pet | skunk | not found under the rule |
| Name a pickup truck | crosley pickup | not found under the rule |
| Name a piece of sports equipment | hurley | not found under the rule |
| Name a pizza topping | friarielli | not found under the rule |
| Name a planet, moon or dwarf planet | dia | not found under the rule |
| Name a playground game | stoolball | not found under the rule |
| Name a programming framework or library | solid | not found under the rule |
| Name a programming language | jovial | not found under the rule |
| Name a reality TV show | hidden camera | not found under the rule |
| Name a river in Spain | robo | not found under the rule |
| Name a rock band from the '70s | the saints | not found under the rule |
| Name a roller coaster | twister | not found under the rule |
| Name a sauce or condiment | ocopa | not found under the rule |
| Name a sausage or salami from Spain, Italy or Portugal | xolís | not found under the rule |
| Name a school subject | metalwork | not found under the rule |
| Name a school supply | a satchel | not found under the rule |
| Name a science fiction film released in the 1980s | runaway | not found under the rule |
| Name a shape | reuleaux triangle | well known (36 Wikipedias, FAST LANE line 15) |
| Name a singer with a famous Christmas album | jimmy smith | not found under the rule |
| Name a skyscraper or tower in Tokyo | harmony square | well known (2 Wikipedias, FAST LANE line 2) |
| Name a social media app or website | makeoutclub | not found under the rule |
| Name a soft drink | solo | not found under the rule |
| Name a song about Santa | santa claus is watching you | not found under the rule |
| Name a song by The Weeknd | society | not found under the rule |
| Name a song by The Who | she rocked my world | not found under the rule |
| Name a song with "devil" or "hell" in the title | the devil is a woman | not found under the rule |
| Name a song with "lights" in the title | the lights of lafayette | not found under the rule |
| Name a song with a colour in the title | indigo | not found under the rule |
| Name a sport | toe wrestling | not found under the rule |
| Name a sports drink | gatorade bolt24 | not found under the rule |
| Name a star in the night sky | chara | not found under the rule |
| Name a state, province or region of Australia | australian antarctic territory | well known (70 Wikipedias, FAST LANE line 70) |
| Name a state, province or region of Canada | northwest territories | well known (139 Wikipedias, FAST LANE line 25) |
| Name a store or retailer | radioshack | well known (21 Wikipedias, FAST LANE line 12) |
| Name a superhero | the red bee | not found under the rule |
| Name a superhero TV show | mighty morphin alien rangers | not found under the rule |
| Name a superhero movie | legends of the superheroes | not found under the rule |
| Name a superpower | omnilingualism | not found under the rule |
| Name a tech company | sparkfun | not found under the rule |
| Name a tool | drawknife | well known (27 Wikipedias, FAST LANE line 15) |
| Name a tool you'd find in a garage | thread chaser | not found under the rule |
| Name a toy | 2-xl | not found under the rule |
| Name a train | jnr ed77 class | not found under the rule |
| Name a type of bread | pogaca | well known (30 Wikipedias, FAST LANE line 25) |
| Name a type of fuel | nuclear | not found under the rule |
| Name a type of jewellery | aigrette | well known (20 Wikipedias, FAST LANE line 10) |
| Name a type of potato dish | stamppot | not found under the rule |
| Name a type of salad | yam | not found under the rule |
| Name a type of vehicle | velomobile | well known (31 Wikipedias, FAST LANE line 15) |
| Name a type of weather | elephanta | not found under the rule |
| Name a unit of length (any system, old or new) | orgyia | not found under the rule |
| Name a university | university of turin | well known (51 Wikipedias, FAST LANE line 35) |
| Name a vegetable | hopniss | not found under the rule |
| Name a water sport | monofin swimming | not found under the rule |
| Name a world wonder | channel tunnel | not found under the rule |
| Name a young adult novel | fallen | not found under the rule |
| Name an ABBA song | one man, one woman | not found under the rule |
| Name an AC/DC song | i'm a rebel | not found under the rule |
| Name an Al Pacino movie | salomé | not found under the rule |
| Name an Alicia Keys or John Legend song | tonight | not found under the rule |
| Name an American car brand | duesenberg | well known (22 Wikipedias, FAST LANE line 15) |
| Name an Anthony Hopkins movie | hamlet | not found under the rule |
| Name an Apple TV+ show | the hunt | not found under the rule |
| Name an Aretha Franklin or Tina Turner song | since you've been gone | not found under the rule |
| Name an Argentine dish | cremona | not found under the rule |
| Name an Ariana Grande song | supernatural | not found under the rule |
| Name an Attack on Titan character | grisha yeager | well known (1 Wikipedias, FAST LANE line 1) |
| Name an Elton John song | madness | not found under the rule |
| Name an Elvis Presley song | only believe | not found under the rule |
| Name an Eminem song | road rage | not found under the rule |
| Name an En Vogue, SWV or Salt-N-Pepa song | can we | well known (1 Wikipedias, FAST LANE line 1) |
| Name an Evanescence, System of a Down or Disturbed song | attack | not found under the rule |
| Name an Everly Brothers, Buddy Holly or Roy Orbison song | blue blue day | well known (2 Wikipedias, FAST LANE line 2) |
| Name an Ian McKellen movie | king lear | not found under the rule |
| Name an Illumination movie | not alone | well known (16 Wikipedias, FAST LANE line 16) |
| Name an Italian car brand | cisitalia | well known (21 Wikipedias, FAST LANE line 15) |
| Name an MGMT, Portugal. The Man or Vampire Weekend song | this life | not found under the rule |
| Name an MLB team | oakland athletics | not found under the rule |
| Name an MTV show | the state | not found under the rule |
| Name an NBA team | toronto huskies | not found under the rule |
| Name an NBC show | the voice kids | not found under the rule |
| Name an NFL player (past or present) | tex schramm | not found under the rule |
| Name an NFL team | new york brickley giants | not found under the rule |
| Name an NHL player (past or present) | pavel bure (the russian rocket) | not found under the rule |
| Name an Office (US) character | gareth keenan | not found under the rule |
| Name an Olivia Newton-John or John Denver song | some days are diamonds | well known (2 Wikipedias, FAST LANE line 2) |
| Name an Olivia Rodrigo song | the rose song | not found under the rule |
| Name an Olympic sport | wakeboarding | not found under the rule |
| Name an One Direction song | no control | not found under the rule |
| Name an Owen Wilson movie | paint | not found under the rule |
| Name an R&B singer | the isley brothers | not found under the rule |
| Name an U2 song | when i look at the world | not found under the rule |
| Name an Usher or Chris Brown song | champion | not found under the rule |
| Name an animated movie | the incredible mr. limpet | not found under the rule |
| Name an electric car | lohner-porsche | not found under the rule |
| Name an electric car brand or model | detroit electric | not found under the rule |
| Name an engine type or layout | broad arrow | not found under the rule |
| Name an ice cream flavour | squid ink | not found under the rule |
| Name an insect | orchid mantis | well known (32 Wikipedias, FAST LANE line 25) |
| Name an invented language (from books and films too, like Klingon) | kosmos | not found under the rule |
| Name an island country | saint vincent and the grenadines | well known (238 Wikipedias, FAST LANE line 25) |
| Name an item of clothing | cravat | well known (120 Wikipedias, FAST LANE line 15) |
| Name an opera | the beggar's opera | well known (27 Wikipedias, FAST LANE line 25) |
| Name one of the first 20 chemical elements (hydrogen to calcium) | argon | well known (169 Wikipedias, FAST LANE line 25) |
| Name something in the solar system | vulcan | not found under the rule |
| Name something you find in a kitchen | trussing needle | not found under the rule |
| Name something you hang on a Christmas tree | a tree skirt | not found under the rule |
| Name something you put on toast | bovril | not found under the rule |
| Name something you'd find inside a car | breathalyser interlock | not found under the rule |

</details>

<details><summary>New Vroomillions</summary>

| wording | new Vroomillion |
|---|---|
| Name a famous person named Aaron, Austin or Blake | amy austin |
| Name a famous person named Abby, Allison or Ashley | abby may |
| Name a famous person named Adam or Brian | adam hall |
| Name a famous person named Alan or Alfred | alan dukes |
| Name a famous person named Alex or Alexander | alexander zippelius |
| Name a famous person named Amanda or Natalie | amanda evora |
| Name a famous person named Andy or Andrew | andy gray |
| Name a famous person named Anna, Hannah or Grace | hannah monyer |
| Name a famous person named Arnold or Albert | albert rémy |
| Name a famous person named Ben | ben edlund |
| Name a famous person named Brad, Brett or Brian | brad camp |
| Name a famous person named Brooke, Bella or Bianca | bella igla |
| Name a famous person named Bruce, Billy or Bill | bill cash |
| Name a famous person named Calvin or Colin | calvin hill |
| Name a famous person named Carl, Ray or Tim | tim orr |
| Name a famous person named Carlos, Pablo or Pedro | pablo parés |
| Name a famous person named Charlie or Charles | charlie angus |
| Name a famous person named Chris | chris hunt |
| Name a famous person named Cole, Connor or Colin | colin towns |
| Name a famous person named Courtney, Christina or Crystal | christina gao |
| Name a famous person named Dana, Donna or Debbie | dana rožlapa |
| Name a famous person named Daniel or Danny | danny kah |
| Name a famous person named David | david d. keck |
| Name a famous person named Drew or Dylan | dylan kuo |
| Name a famous person named Eddie, Freddie or Frank | eddie dew |
| Name a famous person named Eli, Elliot or Ellen | eli fara |
| Name a famous person named Elizabeth | mary elizabeth adams brown |
| Name a famous person named Emily, Emma or Amy | amy austin |
| Name a famous person named Eric, Derek or Ian | derek reid |
| Name a famous person named Erin, Erica or Faith | dawn faith |
| Name a famous person named George | george abram miller |
| Name a famous person named Gina, Gwen or Grace | gina kim |
| Name a famous person named Gordon, Graham or Howard | gordon braun |
| Name a famous person named Harry, Henry or Jim | jim cash |
| Name a famous person named Heather, Holly or Hailey | holly hale |
| Name a famous person named Jack | jack jersey |
| Name a famous person named Jackie or Jack-ie | jackie jones |
| Name a famous person named James | james dillon |
| Name a famous person named Jamie or Jenny | jamie peck |
| Name a famous person named Jeff, Jared or Jesse | jared cohen |
| Name a famous person named Jennifer | jennifer bartlett |
| Name a famous person named Jessica | jessica hsuan |
| Name a famous person named Joan, Joy or Judy | joy reid |
| Name a famous person named Joe or Joseph | joe russo |
| Name a famous person named John | john gormley |
| Name a famous person named Jordan or Morgan | tony jordan |
| Name a famous person named Julia, Julie or Juliet | julia dean |
| Name a famous person named Justin, Jason or Josh | josh clark |
| Name a famous person named Karen, Kristen or Kirsten | kirsten ren |
| Name a famous person named Kate or Katie | kate hoey |
| Name a famous person named Keith, Kurt or Logan | keith brown |
| Name a famous person named Kendall, Kendrick or Kelsey | kendall grove |
| Name a famous person named Kenny or Ricky | ricky bell |
| Name a famous person named Kevin | kevin tent |
| Name a famous person named Kim or Kelly | kelly murphy |
| Name a famous person named Larry, Jerry or Gary | gary d. |
| Name a famous person named Laura or Lauren | lauren maltby |
| Name a famous person named Leo or Leonard | leo ku |
| Name a famous person named Lewis, Lionel or Lily | lionel wigram |
| Name a famous person named Lindsay, Sienna or Sierra | sienna hearn |
| Name a famous person named Lisa or Linda | lisa unger |
| Name a famous person named Luke or Lucas | lucas gaday |
| Name a famous person named Mark or Marc | marc mézard |
| Name a famous person named Marshall, Marvin or Martha | marvin hier |
| Name a famous person named Martin or Patrick | martin růžek |
| Name a famous person named Mary | mary creagh |
| Name a famous person named Matt or Matthew | matt day |
| Name a famous person named Megan, Ashley or Brittany | ashley eden |
| Name a famous person named Michael | michael pepper |
| Name a famous person named Michelle or Melissa | melissa errico |
| Name a famous person named Molly, Nancy or Sally | molly bee |
| Name a famous person named Naomi, Nora or Nina | nora ney |
| Name a famous person named Neil or Norman | neil coyle |
| Name a famous person named Nick or Nicole | nick hurd |
| Name a famous person named Olivia or Sophia | olivia blake |
| Name a famous person named Paul | paul sydow |
| Name a famous person named Penny, Paige or Paris | tim penny |
| Name a famous person named Peter | peter carmeliet |
| Name a famous person named Phil, Ted or Greg | greg berg |
| Name a famous person named Quincy, Quinn or Isabella | kate quinn |
| Name a famous person named Rachel or Rebecca | rachel baes |
| Name a famous person named Rita, Rosa or Rosie | rosie marcel |
| Name a famous person named Robert or Bob | bob ney |
| Name a famous person named Ryan | carla ryan |
| Name a famous person named Sam or Samantha | sam liu |
| Name a famous person named Sarah | sarah düster |
| Name a famous person named Sean, Shawn or Sandra | sean mccann |
| Name a famous person named Simon or Seth | seth smith |
| Name a famous person named Steve or Steven | steve coll |
| Name a famous person named Taylor | ray taylor |
| Name a famous person named Terry, Teresa or Tess | tess gaerthé |
| Name a famous person named Tina, Vanessa or Wendy | tina chow |
| Name a famous person named Todd, Troy or Trevor | todd sand |
| Name a famous person named Tom | tom izzo |
| Name a famous person named Tony or Anthony | tony dize |
| Name a famous person named Tracy, Tara or Tori | tara teng |
| Name a famous person named Tyler, Travis or Zach | tyler farr |
| Name a famous person named Victoria or Diana | diana dei |
| Name a famous person named Vince, Walter or Walt | vince nagy |
| Name a famous person named Wesley, Xavier or Zane | xavier deluc |
| Name a famous person named William or Will | will denton |
| Name a famous person named Zoe, Chloe or Stella | zoe ducós |
| Name a famous person or character named Abe or Abraham | abraham bäck |
| Name a famous person or character named Alice or Angela | alice baber |
| Name a famous person or character named Archie or Arthur | archie gray |
| Name a famous person or character named Bart or Barney | bart bowen |
| Name a famous person or character named Becky or Bonnie | becky hobbs |
| Name a famous person or character named Bernie or Bert | bernie kosar |
| Name a famous person or character named Betty or Barbara | betty blue |
| Name a famous person or character named Bobby or Robbie | robbie gee |
| Name a famous person or character named Carol or Caroline | rené carol |
| Name a famous person or character named Charlotte or Chloe | chloe maayan |
| Name a famous person or character named Chester or Chet | ilan chet |
| Name a famous person or character named Claire or Carrie | carrie keranen |
| Name a famous person or character named Clark or Clint | clint essers |
| Name a famous person or character named Cliff, Clyde or Clifford | cliff shaw |
| Name a famous person or character named Cody, Corey or Cory | cory carr |
| Name a famous person or character named Dean or Dennis | billy dean |
| Name a famous person or character named Dolly, Daisy or Dottie | dolly sohi |
| Name a famous person or character named Dom, Dominic or Dominique | dom kennedy |
| Name a famous person or character named Dorothy or Doris | doris hare |
| Name a famous person or character named Dwight or Duke | dwight hardy |
| Name a famous person or character named Edgar or Edward | edgar selwyn |
| Name a famous person or character named Ella, Eva or Emma | emma hardy |
| Name a famous person or character named Ellie or Elle | ellie beer |
| Name a famous person or character named Elsa or Eliza | elsa pinilla |
| Name a famous person or character named Ernie, Elmo or Elmer | ernie c |
| Name a famous person or character named Frankie or Fiona | frankie j |
| Name a famous person or character named Fred or Felix | fred katz |
| Name a famous person or character named Gene or Jean | gene page |
| Name a famous person or character named Glen, Gus or Gil | gil kalai |
| Name a famous person or character named Hank or Hugh | hugh ramsay |
| Name a famous person or character named Harvey or Hugo | hugo kaun |
| Name a famous person or character named Hector or Homer | hector sarno |
| Name a famous person or character named Heidi or Hazel | hazel chu |
| Name a famous person or character named Ivan or Igor | ivan tors |
| Name a famous person or character named Ivy, Iris or Gloria | iris origo |
| Name a famous person or character named Jane or Janet | jane keckley |
| Name a famous person or character named Jay or Jasper | jasper tsang |
| Name a famous person or character named Jimmy or Jimi | jimmy baio |
| Name a famous person or character named Kirk or Kermit | joe kirk |
| Name a famous person or character named Kyle or Kai | craig kyle |
| Name a famous person or character named Lou or Louis | liza lou |
| Name a famous person or character named Lucy or Lily | lily kong |
| Name a famous person or character named Marge, Maggie or Margaret | maggie rose |
| Name a famous person or character named Maria or Mia | maria larsson |
| Name a famous person or character named Max or Jake | jake odum |
| Name a famous person or character named Moe or Mo | mo ali |
| Name a famous person or character named Monica, Mona or Molly | molly bee |
| Name a famous person or character named Morty, Mort or Morticia | mort cooper |
| Name a famous person or character named Noah, Nathan or Oliver | noah cates |
| Name a famous person or character named Oscar or Owen | lisa owen |
| Name a famous person or character named Otto or Oswald | teo otto |
| Name a famous person or character named Pablo or Paco | pablo parés |
| Name a famous person or character named Percy, Perry or Penny | tim penny |
| Name a famous person or character named Ralph or Randy | ralph dunn |
| Name a famous person or character named Rocky, Rod or Roy | rocky lekaj |
| Name a famous person or character named Ron, Roger or Scott | ron yerxa |
| Name a famous person or character named Rose or Ruby | ruby elzy |
| Name a famous person or character named Rudy or Rudolph | rudy lewis |
| Name a famous person or character named Shirley or Sharon | sharon baird |
| Name a famous person or character named Spencer or Stanley | anne stanley |
| Name a famous person or character named Stan or Sid | stan lai |
| Name a famous person or character named Theo or Theodore | theodore lorch |
| Name a famous person or character named Toby or Tommy | tommy vig |
| Name a famous person or character named Wade or Wyatt | bob wyatt |
| Name a famous person or character named Wayne or Dwayne | wayne hays |
| Name a famous person or character named Wilbur or Wilson | jim wilson |
| Name a movie with "Christmas" or "Santa" in the title | looking for santa |
| Name a movie with "Mr." or "Mrs." in the title | dr. devil and mr. hare |
| Name a movie with "dark" or "black" in the title | twilight of the dark master |
| Name a movie with "dead" or "death" in the title | living with the dead |
| Name a movie with "fast" or "speed" in the title | fast buck duck |
| Name a movie with "game" or "play" in the title | bead game |
| Name a movie with "ghost" in the title | the friendly ghost |
| Name a movie with "girl" or "boy" in the title | book girl |
| Name a movie with "girl" or "lady" in the title | book girl |
| Name a movie with "heart" or "soul" in the title | big-hearted bosko |
| Name a movie with "house" or "home" in the title | house cleaning blues |
| Name a movie with "island" or "beach" in the title | the beach nut |
| Name a movie with "kid" or "kids" in the title | kid's story |
| Name a movie with "king" or "queen" in the title | king fang |
| Name a movie with "last" or "final" in the title | the last blossom |
| Name a movie with "little" or "big" in the title | big wars |
| Name a movie with "love" in the title | i love a parade |
| Name a movie with "man" in the title | stick man |
| Name a movie with "mission" or "impossible" in the title | miss impossible |
| Name a movie with "night" or "day" in the title | pangea day |
| Name a movie with "school" or "class" in the title | psychic school wars |
| Name a movie with "secret" or "lost" in the title | secret recipe |
| Name a movie with "star" or "space" in the title | the making of star wars |
| Name a movie with "story" or "monster" in the title | kid's story |
| Name a movie with "summer" or "winter" in the title | the winter fairy tale |
| Name a movie with "war" or "fight" in the title | big wars |
| Name a movie with "world" or "planet" in the title | a savage crazy world |
| Name a song with "American" or "USA" in the title | american saturday night |
| Name a song with "Christmas" or "snow" in the title | christmas in killarney |
| Name a song with "angel" or "heaven" in the title | show me heaven |
| Name a song with "baby" in the title | good to my baby |
| Name a song with "beautiful" or "pretty" in the title | all the pretty little horses |
| Name a song with "car" or "drive" in the title | keep the car running |
| Name a song with "crazy" or "wild" in the title | let's get crazy |
| Name a song with "cry" or "tears" in the title | why am i crying |
| Name a song with "dance" in the title | the last dance |
| Name a song with "dream" in the title | chinese dreams |
| Name a song with "eyes" or "hands" in the title | your eyes |
| Name a song with "feel" or "feeling" in the title | can you feel it |
| Name a song with "fire" or "hot" in the title | fire |
| Name a song with "fly" or "high" in the title | groovin' high |
| Name a song with "forever" or "always" in the title | rock forever |
| Name a song with "free" or "alive" in the title | i'm free |
| Name a song with "friend" in the title | gift of a friend |
| Name a song with "ghost" or "spirit" in the title | the spirit of radio |
| Name a song with "girl" or "boy" in the title | hot girl |
| Name a song with "good" or "bad" in the title | good to my baby |
| Name a song with "happy" or "smile" in the title | happy holiday |
| Name a song with "heart" in the title | my chinese heart |
| Name a song with "hello" or "goodbye" in the title | so much for goodbye |
| Name a song with "home" or "road" in the title | long walk home |
| Name a song with "king", "queen" or "prince" in the title | kill the king |
| Name a song with "kiss" or "kisses" in the title | true love's kiss |
| Name a song with "life" or "live" in the title | he lives |
| Name a song with "lonely" or "alone" in the title | when i'm alone |
| Name a song with "love" in the title | only love |
| Name a song with "magic" or "diamond" in the title | that old black magic |
| Name a song with "mama", "papa" or "daddy" in the title | o mein papa |
| Name a song with "man" in the title | far east man |
| Name a song with "money" or "rich" in the title | money honey |
| Name a song with "mountain", "wind" or "storm" in the title | rocky mountain way |
| Name a song with "night" in the title | stay the night |
| Name a song with "party" or "celebrate" in the title | punky reggae party |
| Name a song with "phone", "call" or "radio" in the title | calling you |
| Name a song with "rain" or "storm" in the title | the sun and the rain |
| Name a song with "remember" or "memory" in the title | i'll remember april |
| Name a song with "rock" or "roll" in the title | trenchtown rock |
| Name a song with "run" or "fall" in the title | i just fall in love again |
| Name a song with "sorry", "please" or "thank you" in the title | please let me wonder |
| Name a song with "star" or "sky" in the title | sky's the limit |
| Name a song with "sun" or "moon" in the title | in the sun |
| Name a song with "sweet" or "sugar" in the title | sail away sweet sister |
| Name a song with "time" or "day" in the title | the second time |
| Name a song with "train" or "ride" in the title | honky tonk train blues |
| Name a song with "water", "ocean" or "river" in the title | glass of water |
| Name a song with "wish", "hope" or "pray" in the title | i wish u heaven |
| Name a song with "woman" or "lady" in the title | lady fantasy |
| Name a song with "world" in the title | you're my world |
| Name a song with "young" or "new" in the title | new age |

</details>

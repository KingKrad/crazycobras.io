# Daily race prompts: Wikidata rule coverage

Every prompt a VROOMILLION daily race can play now has a Wikidata rule. `src/check.js` has no AI judge: an answer that
is not on a prompt's list only counts if Wikidata files it under the prompt's rule, so a prompt without a rule can only
ever accept its list. This change gives every daily prompt a rule, and keeps prompts Wikidata cannot judge out of the daily races.

## Coverage, before and after

"Rule" means `CLASSES[prompt] || CATALOG_CLASSES[prompt]` has an entry (`node tools/daily-rules.mjs` prints this).

| | before (origin/main) | after |
|---|---|---|
| Fixed daily order (79 days x 7 families): families with a rule on every wording | 325 / 553 (330 wordings uncovered) | **553 / 553** |
| Daily extras (79 x 5): families | 325 / 395 | **395 / 395** |
| Active (not retired) families, with a rule on every wording | 794 / 1324 | 1098 / 1538 |
| Families a daily race can draw | any, ruled or not (801 of 3110 had rules) | **only fully-ruled families** (`catalog/ruled.js`) |

The "active" row's denominator grew because 7 retired families that do have rules came back. Part of the gain is not new rules at all:
271 prompts already had a rule in `tools/answer-sources.mjs` that was missing from the committed `src/answer-classes.js`, so regenerating fixed those.
Unruled families still exist in the pool but are never drawn: `dailyOk` in `racepick.js` (a generated set, `catalog/ruled.js`, written by `tools/retire.mjs`) gates the saved seven,
the extras and the fill-ins. `test/daily-rules.test.js` plays the whole 79-day cycle (and three days past it) and fails if any prompt without a rule appears.

## What changed

- **`tools/daily-sources.mjs` (new)**: about 330 new rules, as `checkOnly` sources merged into `tools/answer-sources.mjs`
  (so the answer lists stay exactly as they were; only `src/answer-classes.js` is regenerated, never hand-edited). About 70 are hand-written
  (geography, sport, music, TV, places, people). The rest are generated for the three prompt shapes that repeat:
  "a famous person named X or Y", "a song with W in the title" and "a movie with W in the title" (a type check plus `titleRx`).
- **`tools/no-live-rule.mjs` (new)**: rules that were tried live and are not trustworthy (see "Weak or removed rules"). Both generators skip them.
- **`tools/verify-rules.mjs` (new)**: checks rules against live Wikidata. `--e2e` runs the real `handleCheck` query for a prompt's obvious (tier 1) answers and for plainly wrong ones
  (`tools/rule-negatives.mjs`, plus two borrowed from unrelated prompts). The default fast mode screens many prompts at two queries each but cannot copy the live search's fuzzy matching, so it only flags.
- **`tools/daily-rules.mjs` (new)**: the inventory of every daily prompt, with or without a rule.
- **`tools/daily-order.mjs --swap-unruled`**: replaces any family without a full set of rules in the saved seven and the extras with a rule-backed one.
- `tools/build-answers.mjs`, `tools/build-catalog.mjs`: skip prompts in `NO_LIVE_RULE`. `tools/retire.mjs`: also writes `catalog/ruled.js`. `tools/deep-sources.mjs`: a better US founding father rule.
- `CLAUDE.md` and `README.md`: "every daily prompt needs a Wikidata rule".
- `src/check.js` is untouched.

## How the rules were checked

Each new rule was run through the live check (`verify-rules --e2e`) against up to 6 of its prompt's tier-1 answers and against wrong answers.
A rule passes with at least half of the obvious answers matched and no wrong answer accepted. In the final pass over the **281** rules new to the scheduled races,
**268 pass**. Of the 13 that did not: one was a wrong test answer (Canada did host the 2026 World Cup), one was removed (famous queen), and 11 are kept and reported as weak below.
Rules were not loosened to pass. Where a rule missed, the fix was to correct the class (songs filed only as "musical work" now count when they have a performer),
to list the members explicitly (Central America, pets, FIFA hosts, US founding fathers, Olympic host cities, world wonders), or to remove the rule.

Wrong answers were also tried (`tools/rule-negatives.mjs`, three plainly wrong answers each, e.g. France as a landlocked country, Texas as a state bordering Canada, Walmart as a luxury brand) against **37** of the hand-written rules: all 37 reject every one of them.

**Principle for conflicts: precision over recall.** A list answer is always accepted first (the list is checked before Wikidata), so a rule that is too narrow only means fewer extra answers
are accepted, while a rule that is too wide lets wrong answers in. When the two pull apart, the rule stays strict.

A fast-mode screen of a random 100 of the 772 older scheduled rules (those already in `answer-sources.mjs`, `prompt-sources.mjs` and the catalog) flagged 17. A live check
confirmed 8 as bad, and they are now in `NO_LIVE_RULE`. The other ~670 older rules were not re-verified live, because Wikidata's query service rate-limited the run.

## Prompts reworded, retired or swapped out of the daily races, and why

No prompt text was reworded: a reworded prompt is a different prompt, with different answer lists, tiers and played history.
Instead each family Wikidata cannot judge was **taken out of the daily races** and replaced by a rule-backed family.
**233 families** left the fixed order and extras. They are still in the game's other modes; only the daily races skip them.

1. **Word games (14)**: "a word that starts with Y", "a word that rhymes with child", "a word with oo in it". Letters and rhymes are wordplay, not a class of thing.
2. **Subjective or open-ended (103)**: "something soft", "something with four legs", "something associated with Spain", "something you find in a garage". No Wikidata class holds them, so a rule would accept nearly anything or nearly nothing.
3. **Kinds of thing without an accurate Wikidata class (116)**: for example Disney characters, kids' TV shows, cartoon cats, sports terms. Either no class fits, or the class is too wide or too thin.

Everything was done by swapping, so no prompt is retired from the game as a whole. The full lists are in the appendix.

## Rule conflicts and what was decided

| Conflict | Decision |
|---|---|
| CLAUDE.md says `daily-order.js` never changes existing lines, but the task says no exceptions | All 79 lines are rule-checked, **including days 0-11 that have already been played**: the loop returns to them every 79 days, so an unruled prompt would be played again. 72 of 79 order lines changed. The task requirement wins. |
| Many obvious songs are not filed as songs on Wikidata (Crazy in Love is only "musical work/composition") | The song rule also counts a musical work that has a performer (`P175`). Compositions without a performer stay out. |
| A song or movie "with *heart* in the title": lists include "Heartbreaker", "Dancing Queen" for *dance* | `titleRx` takes the word plus a plain ending (-s, -es, -ed, -ing) with a lookaround boundary (so "Mr." works). Compounds and other stems are not accepted. |
| "Famous person named Martin": lists contain surnames (Steve Martin) and fictional characters | The name may be anywhere in the label, for a human or fictional character with at least 8 Wikipedia editions. Spelling variants (Lindsey for Lindsay) are not accepted. |
| Central America: the list includes Mexico, Wikidata does not | The rule lists the seven countries. Mexico stays accepted through the answer list only. |
| `BIND(EXISTS{... FILTER NOT EXISTS ...})` says false for everything, while `FILTER EXISTS` (what `check.js` uses) is right | The verifier's fast mode now uses `FILTER EXISTS` like the live check. No rule was changed because of this. |
| FIFA World Cup hosts: Canada showed as "wrongly accepted" | Canada co-hosted 2026, so it stays accepted; the test answer was wrong. |
| `retire.mjs` used to count a family as checkable if it had a dictionary or long-tail list | The daily races now need a rule on every wording; a dictionary or long tail does not count (it only helps Unlimited races). |
| A replacement family needed at least 40 answers | Preferred, no longer required: every replacement must have a rule, and a short list is not a reason to keep an unruled family. |

## Weak or removed rules

**Removed (`tools/no-live-rule.mjs`)**: famous robot, famous detective, snack, type of jewellery, nut or seed, fast food chain, bird of prey, train, university, famous ship,
perfume, Frank Ocean/Khalid/Daniel Caesar song, famous queen. Robot, detective, snack and jewellery have rules in `tools/deep-sources.mjs` that fail live;
"nut or seed" accepts pizza and "fast food chain" accepts Toyota (classes too wide). Each family now accepts only its list and is out of the daily races until a better rule is written.

**Kept but weak (2 of 6 obvious answers match, nothing wrong accepted)**: songs with "car or drive" and with "ghost or spirit" in the title; famous people named Zoe/Chloe/Stella, Lindsay/Sienna/Sierra,
Bernie/Bert, Val/Vera/Vivian, Pam/Patty/Peggy, Carol/Caroline, Hector/Homer, Spike/Sparky, Wilbur/Wilson. The misses are mostly spelling variants (Lindsey, Vivien) and fan characters
("Spike from Buffy"), which stay accepted through the lists.

**Borderline (3 of 6 match)**: sports drink, civil rights leader, playground game, school supply, famous dog, and a few song/movie-with-a-word prompts (dance, party, star, remember, wish, hope).

**Unaudited**: about 670 older scheduled rules were not re-verified live.

## Tests

`npm test`: 190 pass (185 existing plus 5 new in `test/daily-rules.test.js`).

## Appendix: families swapped out of the daily races

### Word games (14)

- `letter/wordy`: Name a word that starts with Y
- `rhymed4/child`: Name a word that rhymes with "child"
- `rhymed/skunk`: Name a word that rhymes with "skunk"
- `letter/colourcm`: Name a color that starts with C or M
- `rhymed4/clutch`: Name a word that rhymes with "clutch"
- `rhymed/bag`: Name a word that rhymes with "bag"
- `letter/wordg`: Name a word that starts with G
- `letter/wordj`: Name a word that starts with J
- `letter/wordv`: Name a word that starts with V
- `letter/wordk`: Name a word that starts with K
- `letter/wordw`: Name a word that starts with W
- `letter/wordu`: Name a word that starts with U
- `letter/wordo`: Name a word that starts with O
- `letter/wordq`: Name a word that starts with Q

### Subjective or open-ended (103)

- `placed/casino`: Name something you'd see at a casino
- `placed/ranch`: Name something on a ranch or in a barn
- `wild/saynight`: Name something people do before bed
- `adjd/greasy`: Name something greasy or oily
- `assocd/police`: Name something associated with the police
- `wild/legs`: Name something with four legs
- `adjd/bumpy`: Name something bumpy
- `placed/bookstore`: Name something at a bookstore or music store
- `wild/tiny`: Name something tiny
- `verbd/point`: Name something people point at
- `assocd/spain`: Name something associated with Spain
- `wild/sounds`: Name a sound in the city
- `adjd/rare`: Name something that's rare
- `placed/renfair`: Name something at a renaissance fair or comic con
- `wild/soft`: Name something soft
- `verbd/rescue`: Name something people rescue or adopt
- `assocd/russia`: Name something associated with Russia
- `wild/kids`: Name something kids collect
- `verbd/dye`: Name something people dye or color
- `placed/musicclass`: Name something in a music class
- `wild/fair`: Name something at a county fair
- `adjd/magical`: Name something magical
- `assocd/florida`: Name something associated with Florida
- `wild/sharp`: Name something sharp
- `verbd/close`: Name something you close or lock
- `placed/prom`: Name something associated with prom
- `wild/wings`: Name something with wings
- `food/spicy`: Name something spicy
- `wild/purple`: Name something purple
- `object/baby`: Name something a baby needs
- `place/park`: Name something you'd find in a park
- `food/thanksgiving`: Name a Thanksgiving food
- `wild/morning`: Name something people do in the morning
- `wild/pink`: Name something pink
- `wild/green`: Name something green
- `food/lunchbox`: Name something in a lunch box
- `wild/holes`: Name something with holes
- `wild/wedding`: Name something at a wedding
- `wild/hot`: Name something hot
- `object/instrument`: Name something with a screen
- `adjd/broken`: Name something that's often broken
- `place/vegas`: Name a Las Vegas casino or hotel
- `wild/loud`: Name something loud
- `adjd/sweaty`: Name something sweaty or dirty
- `object/christmas`: Name a Christmas decoration
- `wild/fast`: Name something fast
- `object/purse`: Name something in a purse
- `object/costume`: Name a Halloween costume
- `wild/white`: Name something white
- `object/garden`: Name something in a garden
- `food/topping`: Name a burger topping
- `wild/shiny`: Name something shiny
- `wild/heavy`: Name something heavy
- `assocd/rome`: Name something associated with ancient Rome
- `wild/scared`: Name something people are afraid of
- `verbd/sing`: Name something people sing
- `place/region`: Name a region of the US
- `wild/round`: Name something round
- `wild/mom`: Name something a mom always says
- `object/sewing`: Name something in a sewing kit
- `wild/smile`: Name something that makes people smile
- `place/airport`: Name something you'd see at an airport
- `food/movie`: Name a snack you'd eat at the movies
- `wild/blow`: Name something you blow
- `wild/cold`: Name something cold
- `object/wallet`: Name something you keep in your wallet
- `place/london`: Name a famous place in London
- `wild/rich`: Name something rich people buy
- `wild/excuse`: Name an excuse for not doing homework
- `object/toolbox`: Name something you'd find in a toolbox
- `wild/sticky`: Name something sticky
- `wild/blue`: Name something blue
- `assocd/scotland`: Name something associated with Scotland
- `place/beachcity`: Name a vacation destination
- `wild/smelly`: Name something smelly
- `placed/emergency`: Name something in an emergency kit
- `food/frozen`: Name a frozen food
- `object/keys`: Name something that has keys
- `wild/black`: Name something black
- `verbd/dry`: Name something you dry
- `wild/orange`: Name something orange
- `adjd/boring`: Name something boring
- `verbd/whistle`: Name something people whistle, hum or yell
- `adjd/itchy`: Name something itchy
- `food/kids`: Name a food kids hate
- `object/bedroom`: Name something in a bedroom
- `object/glovebox`: Name something you'd find in a glove box
- `assocd/safari`: Name something associated with a safari
- `place/disney`: Name a Disney park ride or attraction
- `object/battery`: Name something that uses batteries
- `food/sweet`: Name something sweet
- `placed/skatepark`: Name something at a skate park or water park
- `placed/vet`: Name something at a vet's office
- `assocd/coffee`: Name something associated with coffee
- `object/winter`: Name something you wear in winter
- `place/hospital`: Name something you'd find in a hospital
- `object/school`: Name something you find in a school / Name a school subject
- `wild/red`: Name something that's red
- `object/fridge`: Name something you find in a fridge
- `wild/pack`: Name something you pack for a holiday / Name something you take camping / Name something you take to the beach
- `object/garage`: Name something you find in a garage / Name a tool
- `object/bathroom`: Name something you find in a bathroom
- `wild/robot`: Name a famous robot

### Other (116)

- `movie/christmas2`: Name a Christmas movie character
- `tv/reality2`: Name a cooking show
- `tv/cartooncat`: Name a cartoon cat
- `songe/frankocean`: Name a Frank Ocean, Khalid or Daniel Caesar song
- `music/lovesong`: Name a love song
- `tv/talent`: Name a talent or singing show
- `animal/forest`: Name an animal that lives in the forest
- `contains/oo`: Name a word with "oo" in it
- `contains/row`: Name a word with "row" in it
- `brand/chips`: Name a brand of chips or crisps
- `sport/skill`: Name a gymnastics event or move
- `contains/ill`: Name a word with "ill" in it
- `animal/bear`: Name a bird of prey
- `animal/desert`: Name a desert animal
- `people/women`: Name a famous woman in history
- `contains/hat`: Name a word with "hat" in it
- `contains/ice`: Name a word with "ice" in it
- `brand/watch`: Name a watch brand
- `animal/nocturnal`: Name an animal that comes out at night
- `drink/kids`: Name a drink kids love
- `contains/ten`: Name a word with "ten" in it
- `brand/cleaning`: Name a cleaning product brand
- `sportterm/football`: Name an American football term
- `science/math`: Name a math term
- `tv/teen`: Name a teen TV show
- `contains/one`: Name a word with "one" in it
- `animal/pond`: Name something that lives in a pond
- `brand/gas`: Name a gas station brand
- `brand/shoes`: Name a shoe brand
- `contains/use`: Name a word with "use" in it
- `music/showtune`: Name a song from a musical
- `brand/candy`: Name a gum or mint brand
- `contains/x`: Name a word with an "x" in it
- `sport/trophy`: Name a sports trophy or championship
- `contains/and`: Name a word with "and" in it
- `science/invention`: Name an invention that changed the world
- `tv/cartoon90s`: Name a '90s cartoon
- `contains/pet`: Name a word with "pet" in it
- `science/lab`: Name something in a science lab
- `music/onehit`: Name a one-hit wonder
- `drink/party`: Name a drink you'd find at a party
- `animal/screen`: Name a famous animal from a movie or TV show
- `athlete/goat`: Name a sports GOAT
- `contains/eat`: Name a word with "eat" in it
- `animal/jungle`: Name an animal that lives in the jungle
- `science/study`: Name something scientists study
- `tv/cartoondog`: Name a cartoon dog
- `contains/qu`: Name a word with "qu" in it
- `movie/sports`: Name a sports movie
- `sportterm/baseball`: Name a baseball term
- `contains/own`: Name a word with "own" in it
- `contains/z`: Name a word with a "z" in it
- `music/stadium`: Name a song played at sports games
- `game/hero`: Name a video game hero
- `animal/australian`: Name an Australian animal
- `brand/logo`: Name a brand with a famous logo
- `music/eighties`: Name an '80s pop star
- `animal/sound`: Name an animal sound
- `brand/slogan`: Name a famous ad slogan
- `science/energy`: Name a source of energy
- `sport/extreme`: Name an extreme sport
- `brand/fastcasual`: Name a coffee shop chain
- `science/shape3d`: Name a 3D shape
- `sportterm/tennis`: Name a tennis term
- `people/firstname`: Name a person known by one name
- `animal/endangered`: Name an endangered animal
- `drink/coffeebrand`: Name a coffee brand
- `brand/car-rental`: Name a car rental company
- `sportterm/golf`: Name a golf term
- `brand/makeup`: Name a makeup or skincare brand
- `animal/arctic`: Name an Arctic or Antarctic animal
- `sport/wrestlemove`: Name a wrestling move
- `science/smell`: Name something you can smell
- `animal/african`: Name an African animal
- `brand/perfume`: Name a perfume
- `vehicle/vehicle`: Name a type of vehicle / Name something with wheels
- `history/ship`: Name a famous ship
- `snack/snack`: Name a snack / Name a crisp or chip flavour
- `vehicle/train`: Name a train
- `sportterm/basketball`: Name a basketball term / Name a football (soccer) position
- `actor/denzel`: Name a Denzel Washington or Samuel L. Jackson movie
- `mammal/mammal`: Name a mammal / Name a wild cat / Name an animal you'd see on safari / Name an animal at the zoo / Name an animal with stripes
- `fastfood/fastfood`: Name a fast food chain
- `songe/miranda`: Name a Miranda Lambert, Martina McBride or LeAnn Rimes song
- `detective/detective`: Name a famous detective
- `songe/tomjones`: Name a Tom Jones or Engelbert Humperdinck song
- `vehicle/aircraft`: Name an aircraft / Name a helicopter / Name something that flies
- `movie/villain`: Name a famous movie villain
- `actore/genekelly`: Name a Gene Kelly or Fred Astaire movie
- `space/star`: Name a star in the night sky / Name a constellation / Name a zodiac sign
- `leader/uk`: Name a British prime minister / Name a king or queen of England / Name a famous queen
- `nut/nut`: Name a nut or seed
- `songd/kelly`: Name a Kelly Clarkson or Carrie Underwood song
- `song/journey`: Name a Journey or Bon Jovi song
- `tv/kids`: Name a kids' TV show / Name an animated TV series
- `university/university`: Name a university
- `character/disney`: Name a Disney character / Name a Disney princess
- `song/disney`: Name a Disney song
- `movie/animal`: Name a movie with an animal in the title
- `parts/inside`: Name something you'd find inside a car / Name a car feature or option
- `racing/f1driver`: Name a Formula 1 driver / Name a Formula 1 world champion
- `model/sports`: Name a sports car / Name a supercar / Name a muscle car / Name a JDM car
- `parts/body`: Name a part of a car's body
- `model/model`: Name a car model / Name a car with an animal name
- `culture/movie`: Name a famous movie or TV car
- `care/maintenance`: Name a car maintenance job / Name something you check before a road trip
- `model/electric`: Name an electric car / Name an electric car brand or model / Name a hybrid car
- `model/suv`: Name an SUV / Name a pickup truck / Name a minivan or people carrier
- `songd/janet`: Name a Janet Jackson or Jackson 5 song
- `model/classic`: Name a classic car
- `culture/show`: Name a car TV show or channel
- `engine/part`: Name a part of an engine
- `racing/term`: Name a racing term
- `care/mods`: Name a performance car mod
- `songe/villagepeople`: Name a Village People, KC and the Sunshine Band or Weather Girls song
- `racing/series`: Name a motorsport series or famous race

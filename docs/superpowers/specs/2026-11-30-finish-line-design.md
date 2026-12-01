# VROOMILLION: race to the finish line (design)

Date: 2026-11-30. Status: agreed in conversation; written up for building.

## Why

The scoring (rarer answer = more points) and the fixed 7-prompt race feel too much like Krillion. The
answering stays (type an answer to a prompt, rarer is better), but a race becomes a real race: get to a
finish line in as few prompts as you can, against a clock. Nitro goes. The passport, nine places stamped
by total distance, is filled in a few races and then has nothing left; it becomes a book of tracks with
medals.

Goals: a format a Krillion player wouldn't mistake for Krillion; cars and the collection still matter;
the daily race stays fair; the passport has something to chase for a long time.
Non-goals: new prompts, a new answer checker, changing the rarity ladder.
Anti-goals: cars deciding results more than answers; a format that needs a paragraph to explain;
changing a daily race that's already been played.

## Approaches considered

- **A. Race to a finish line (picked).** Fixed-length track; result = prompts needed, clock breaks ties.
  Easy to say, keeps the daily race and 1v1 fair, doesn't look like Krillion's results.
- B. Gears and momentum: answers change speed, distance builds up. Most different, hardest to explain.
- C. Fuel tank: rare answers refill fuel, the race lasts until it runs dry. Uneven daily leaderboard.

## The race (all modes)

- **Track:** every race has a finish line. A track's length is set so an average car of its class needs
  about **6 prompts** (`TRACK_PROMPTS = 6`, at an average answer of about 400 m before power).
- **Distances per answer are unchanged:** STALLED 0, COMMON 120, UNCOMMON 280, RARE 480, ULTRA RARE 720,
  LEGENDARY 1,000 m, times the car's power. CRAZY MODE keeps its own upside-down ladder.
- **Result:** prompts needed, with the race clock breaking ties: `FINISHED IN 6 · 1:42`.
- **Race clock:** one clock for the whole race, **3:00**. There is no per-prompt timer any more. The clock
  runs only while a prompt is open for answering; it stops for the answer reveals, for the online answer
  check (as today, up to its wait), and between prompts. A wrong guess costs nothing extra: you keep
  guessing and the clock keeps running.
- **SKIP:** a button to give up on a prompt: 0 m, and the next prompt comes. **A skip counts as a prompt
  used.**
- **Prompt cap:** a race has up to **12 prompts**.
- **DNF:** if the clock or the prompts run out before the line, the race ends DID NOT FINISH, showing how
  far you got: `DNF · 1.9 OF 2.4 KM`. DNFs rank below every finisher, ordered by distance.
- **Nitro is removed** everywhere: the button, charges, the 1.5× boost, its sounds/effects, the HUD's N2O,
  the garage's nitro stat, online payloads, EQUAL CARS' "2 nitro", How to Play.
- **Every mode** uses the format: Daily, Solo (Classic, Word Play, Gearhead, Hard, Crazy), World Tour,
  Box Office, On Tour, Stadium Run, Christmas, 2P and online 1v1. Themed modes keep their scenes and end at
  a finish line. It ships as soon as it's ready, Christmas included.

## Cars and tracks

- Car power still multiplies distance (D ×1.0–1.3, C ×1.45–1.95, B ×2.1–2.7, A ×2.9–3.5, S ×3.7–4.4,
  X ×4.7–5.4; +2.5% a level, +22.5% at level 10).
- **12 tracks, 2 per class.** Track length by class, from the middle of its power range × 6 × 400 m,
  rounded (constants, to tune in testing): D 2.8 km, C 4.1 km, B 5.8 km, A 7.7 km, S 9.7 km, X 12.1 km.
- Tracks (today's 9 places + 3 new; names of the new ones are the builder's call):

  | Class | Track 1 | Track 2 |
  |---|---|---|
  | D | THE SCRAPYARD | SLEEPY TOWN |
  | C | BEACH BOARDWALK | BIG CITY |
  | B | MONACO HARBOUR | *new:* DESERT CANYON |
  | A | MOUNTAIN SUMMIT | THE VOLCANO |
  | S | THE MOON | *new:* NEON SKYWAY |
  | X | VROOMILLION CITY (exclusive) | *new:* COMET HIGHWAY |

- **Access:** you can race any track at or below your car's class. On a lower track your power is capped
  to that class's best car at level 10 (top of its range × 1.225). Class X's cap is THE VROOMILLIONAIRE at
  level 10.
- **Gift cars** (×9, and AMELIA'S TESSY ×1,000): on medal tracks they are **capped by default** to the
  class X cap. **An admin chooses per player** whether that player is uncapped (ADMIN → PLAYERS, a toggle
  next to the gift cars). Uncapped players race their gift cars at full power on tracks. Everyone keeps
  full power in themed modes and just-for-fun races (as the TESSY's ×1,000 works today).
- **Daily race:** one shared track at **equal power (×1)**, 6 × 400 = 2.4 km; the track's look changes
  each day. Online 1v1 keeps EQUAL CARS (×1, 2.4 km).
- **Themed modes:** your car's class track length and power, in the mode's own scene; no passport medals.
- **Car levels 5 and 10** give looks instead of nitro: level 5 an exhaust trail, level 10 gold trim and a
  MAXED badge.
- Cash is still earned for distance driven.

## Daily race details

- The 7 saved prompts for each day (`catalog/daily-order.js`) stay exactly as they are and come first.
- **5 extra prompts a day** (prompts 8–12) live in a separate append-only list written by
  `tools/daily-order.mjs` (e.g. `catalog/daily-extra.js`), with the same "never change a played day" rule;
  a day missing from it gets extras filled in deterministically by the game, as missing families are now.
- Leaderboard: finishers ranked by prompts needed, then clock; DNFs after, by distance. The server stores
  prompts, clock (ms), finished, metres and tiers, and checks them against each other (up to 12 tiers,
  metres within what the tiers allow at ×1, clock within 3:00). Scores sent the old way are rejected.

## Passport (track book)

- One page per track. Your first finish stamps it. Medals for prompts needed: **BRONZE ≤ 6, SILVER ≤ 5,
  GOLD ≤ 4**. Each page shows its medal and best result (prompts and time). Medals come only from solo
  track races (not the daily race, themed modes, 2P/online or CRAZY MODE).
- **Records page:** fewest prompts, fastest finish, rarest answers, races finished.
- **Old stamps:** the track book starts empty; the old 9-place stamps (and best distances) are kept on a
  **CLASSIC PASSPORT** keepsake page.
- **Gold car:** GOLD on both class S tracks opens VROOMILLION CITY; finishing there wins THE
  VROOMILLIONAIRE (players who already own it keep it).
- Share cards show the track, medal and result instead of the distance.

## Track backgrounds

Every track has a detailed background of its own, interesting to look at for a whole race: its own sky
and time of day, a far skyline or landmark silhouette, a middle layer, its own roadside objects, weather,
and a signature landmark at the finish line. The three new tracks get all of this from scratch; the nine
existing places, which today are mostly a colour scheme and a sky at the end of a race, are drawn up to
the same level, and the whole race happens there instead of passing through the generic zones.

## 1v1

- Both players get the same prompts in the same order, on the same track, at their own pace.
- **Online:** live; each sees the other's car on the road; first across the line wins.
- **Same screen:** players take turns; player 2 races against a ghost of player 1's run.
- **FENDER BENDER:** if your rival already gave that answer to that prompt, you get half (saying it first
  is what counts; the coin toss goes).

## Quests

- "Go 3,000 M in one race" becomes "Finish a race in 6 prompts or fewer".
- "Finish a race without a single stall" also needs no skips.
- "Collect 10 passport stamps" becomes "Stamp 10 track pages" (it could never be finished: only 9 stamps).
- The Christmas quests stay as they are.

## Release stages

1. **The new race:** the format in every mode, the 12 tracks with track choice, power caps and the admin
   uncapped toggle, nitro removed and level looks, the daily race (equal power, extras, new leaderboard),
   quests, the track passport with medals, CLASSIC PASSPORT and the gold-car unlock, How to Play, a
   changelog entry. The new tracks reuse today's scenery pieces for now. 1v1 stays round-by-round for now
   (both race to the line; the coin-toss FENDER BENDER stays).
2. **Track backgrounds and records:** every track's detailed background; the Records page.
3. **Live 1v1:** online at your own pace with live progress; same-screen turns with a ghost; the new
   FENDER BENDER rule.

## Left to the builder

Names of the three new tracks; exact track-length constants after testing; where SKIP sits on phones;
how the track picker looks (it lives with the solo race settings); how the clock is drawn (it replaces the
per-prompt ring); the extra-prompt picking rule for the daily; how old saves migrate (stamps to CLASSIC
PASSPORT, `nitro` fields dropped); what the results screen shows for a DNF.

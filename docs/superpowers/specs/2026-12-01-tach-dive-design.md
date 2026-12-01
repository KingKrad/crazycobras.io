# TACH DIVE: the new answer animation (design)

Date: 2026-12-01 · Status: draft, waiting for approval

## Why

Players can't tell at a glance how rare their answer was. Today a right answer plays one of three different
shows: REV & SHIFT's long solo reveal (letterbox, gear callouts, the tier ladder, a road sign on chains), the
answer card the car smashes through (daily, 1v1, online, ghost, CRAZY), or a themed mode's own card. Each of
them spreads the rarity over several small signals.

TACH DIVE replaces all of them with one animation, built around one big, readable dial. **Success = a player
glancing at the screen for half a second knows their rarity.** It also has to feel like you're in the car.

## Goals

- One flow for checking and revealing an answer, in every race type and every mode.
- The rarity is unmistakable: a coloured band with its name on the dial, then the name stamped huge.
- Suspense on rare answers (a fake-out), but no longer from GO to the next prompt than today.
- A first-person moment: you burst out of the dial into the driver's seat for the boost.

## Non-goals

- No change to scoring, rarities, metres, the race clock rules or the results screen.
- No change to the answer check itself (lists, live Wikidata check, autocorrect).
- No new cars or per-car interiors (one cockpit, tinted with the car's colour; see the builder's calls).

## Anti-goals (a failure even if it works)

- The rarity is still hard to read (small text, colour alone, or shown too briefly).
- It feels slower than today, or blocks typing the next answer.
- It drops frames on phones (the game already falls back to "lite" on slow devices; the dive has to respect that).

## Approaches considered

- **A. One shared dive layer for every mode.** One module draws the dial, the white-out and a stand-in
  first-person view over any scene. Simple and consistent, but in road races the first-person view isn't the
  real road: the zone, sky, traffic and tunnels you were just driving through would vanish for the boost.
- **B. A real in-car camera in road races, with the shared layer for themed modes. Chosen.** The road
  renderer (`chase.js`) gets a true driver's-eye camera, with a dashboard on top. The themed scenes (map,
  drive-in, side-scrollers, stadium) can't be first person, so they get drawn first-person views from the
  shared layer. Picked because road races are the core of the game, and landing in the real world you were
  just in is what sells "I'm in the car." The cost: more changes to `chase.js`, and two first-person paths.
- (Rejected early) **Dashboard overlay only**: a cockpit frame drawn over the normal views. It looks wrong on
  the side-on and top-down modes.

## What the player sees

### 1. CHECKING (replaces the starting-light tree and licence plate)

- In the answer zone, where REV & SHIFT's rig sits now: a **tach** with the answer on a plate under it.
- The needle idles low and blips with the engine revs (the existing rev sound), looping for as long as the
  check takes. The race clock stays paused, as now (up to `CHECK_WAIT_MS`).
- An answer on our own lists gets a quick single blip instead of a loop, as now.

### 2a. WRONG (rejected): no dive

- The needle twitches, then falls to zero. The dial flashes red twice and a puff of black smoke comes off it.
- `scene.stall()` and the stall sound, as now. The answer stays in the box, selected, to fix.

### 2b. RIGHT: THE DIVE (replaces the full reveal, the answer card and the rare word slam)

1. **Dive in (0.25 s).** The dial grows from its spot in the answer zone to fill the stage, and the scene
   behind darkens. The answer plate rides along at the bottom of the dial, so you still see what you said.
2. **The dial face.** A STALLED stub at zero, then five coloured bands, each labelled in pixel text with its
   short name: TRAFFIC, CRUISING, FAST LANE, TURBO, VROOMILLION. VROOMILLION is the redline. The gear number
   sits in the middle, as today.
3. **The climb.** The needle climbs and clicks into each band in turn. Each click lights the band up, ticks
   the gear number up and plays the shift sound (with a backfire on FAST LANE and up, as today).
4. **The fake-out (TURBO and VROOMILLION only).** The needle stops at the top of FAST LANE and wobbles for
   about 0.5 s, as if it's settled there. Then it surges into TURBO, or slams into the redline for VROOMILLION,
   where the dial glass cracks and the bands flash rainbow.
5. **The stamp.** The band's name stamps huge across the dial in its colour, with the rarity word (RARE,
   ULTRA RARE...) and the metres (+720 M) under it. The HUD badge updates and the tier sound plays.
   Confetti on VROOMILLION, as today.
6. **White-out.** A flash in the band's colour, and you burst out of the dial into the first-person view.

### 3. THE BOOST, IN FIRST PERSON

- **Road races:** the camera is at the driver's eyes on the real road, with no car of your own drawn. A
  dashboard frame goes on top: the A-pillars, the wheel and hands, a small dash tach holding the tier, and a
  digital speed readout. The run you see today plays in full: speed, the world relighting in the rarity colour
  (`rare()`), sparks, speed lines, the VROOMILLION rainbow tunnel. For the last ~0.6 s the camera glides back
  up and out to the normal chase view, ready for the next prompt.
- **Themed modes:** the shared layer draws that mode's first-person view over its scene for the boost. Under
  it the mode's own scene plays its normal run (the trip on the map, the lap of the track...), so when the
  view fades back you're where the run took you. The views:

| Mode | Gauge (same bands and names) | First-person view |
|---|---|---|
| Road races (solo, daily, 1v1, online, ghost, CRAZY) | Rev counter | The real road from the driver's seat |
| WORLD TOUR | Trip meter (odometer-style face) | Changes with rarity: a car windscreen for TRAFFIC/CRUISING, a ferry bow on the waves for FAST LANE, a plane window above the clouds for TURBO, a rocket window with the Earth for VROOMILLION |
| BOX OFFICE | Projector reel counter | From your car at the drive-in, the big screen through the windscreen with the trailer on it |
| ON TOUR | VU meter (the needle meter on a mixing desk) | The tour bus windscreen on the night highway, city lights ahead |
| STADIUM RUN | Stopwatch | The car's eye on the red running track, lanes and stands rushing past |
| CHRISTMAS | Christmas spirit meter | From Santa's seat: reindeer ahead, Rudolph's nose glowing, rooftops and snow below |

### Opponents: a mini tach

- On 1v1 (same screen), online and ghost races, each player's HUD card gets a small tach next to its badge.
  When the other player's answer lands, their needle swings to their band (with the same fake-out on rare
  ones, but small). It never interrupts you.
- On one screen, whoever's turn it is gets the full dive for their own answer.

### Skipping

- Tapping during the dial jumps to the stamp. Tapping again (or during the first-person view) jumps to the
  end of the boost and back to the normal view. The metres and distance always land correctly.

### Reduced motion (`calm`)

- No dive, zoom, shake or camera move. The dial fades in where it is, the needle moves without wobble, the
  stamp fades in, and the boost plays in the normal view. The colours and the stamp stay, since they carry the
  rarity.

## Timing (target: no longer from GO to the next prompt than today)

The dial part takes the slot the answer card takes today. The boost run keeps today's lengths
(`BOOST_MS` 2.3 s to 4.2 s), now partly in first person.

| Rarity | Dive + climb | Fake-out | Stamp hold | Dial total | First-person boost |
|---|---|---|---|---|---|
| TRAFFIC | 0.25 + 0.3 s | none | 0.45 s | ~1.0 s | 2.4 s (back out over the last 0.6 s) |
| CRUISING | 0.25 + 0.5 s | none | 0.45 s | ~1.2 s | 2.6 s |
| FAST LANE | 0.25 + 0.7 s | none | 0.5 s | ~1.45 s | 2.9 s |
| TURBO | 0.25 + 0.7 s | 0.5 s + 0.25 s surge | 0.55 s | ~2.25 s | 3.4 s |
| VROOMILLION | 0.25 + 0.7 s | 0.5 s + 0.35 s slam | 0.6 s | ~2.4 s | 4.2 s |

STALLED (tier 0, e.g. the clock ran out) gets no dive: a needle drop and the stall, as with a wrong answer.

## How it's built (decided)

- **New module `js/tachdive.js`**, the shared layer: the checking tach (replacing the rig's tree and plate),
  the dive dial, the fake-out, the stamp, the white-out, the themed first-person views and the mini HUD tach.
  It draws on its own pixel-scaled canvas over the stage, in the game's 16-bit pixel style (with
  `pixelText`), and is themed by a per-mode skin (gauge face + first-person view).
- **`chase.js` gets a driver's-eye camera:** a `pov` value from 0 (chase cam) to 1 (driver's eyes) that
  blends the camera's height, position (forward to the player car, across to its lane) and horizon. The
  player's own car is not drawn when `pov` is near 1, and a dashboard is drawn on top, tinted with the car's
  colour. Everything else (zones, weather, traffic, `rare()`, tunnel, glow) draws as it does now.
- **`main.js`**: `askAnswer` and the round reveal drive the dive instead of `makeRig`/`makeReveal`,
  `scene.smash()` and `rareMoment()`'s word slam. The dive gives the same beats the card gives today, so the
  existing logic hangs off them: `stamp` (show the badge, tier sound, confetti) and `launch` (start the boost
  run, `startRun`). `scene.rare(tier)` still relights the world.
- The REV & SHIFT full reveal (`makeReveal`), the answer card (`smash` in chase.js and each themed scene)
  and the rare word slam stop being used for the player's answer. They are removed once nothing calls them.
- **Changelog**: a new entry at the top of `js/changelog.js` (this is a major player-facing update).

## Builder's calls (marked so you can check them)

- **One cockpit for every car**, tinted with the car's body colour, rather than a different interior per car.
  Special cars keep their quirks where they show from inside (for example the AUDI 5000's fireballs still
  light up the mirrors).
- **CRAZY MODE**: the bands follow the payout (as the effects do now), and the top band reads JACKPOT.
- **Online "said second, half"**: the stamp adds a line, "SAID SECOND · HALF", as the card does now.
- **Lite mode** (slow phones): the dashboard is drawn flat, with no speed lines and no glass crack.
- **The checking tach** shows the answer on its plate exactly as the licence plate does now (same autocorrect
  display).

## Left to the builder

- The exact pixel art of each gauge face and first-person view.
- Sound choices beyond reusing the existing shift, backfire, tier and stall sounds.
- Exact easing curves, within the timings above.

## Build order (so each stage can be played)

1. The dive dial and stamp in solo road races, landing in the normal view (no first person yet).
2. The driver's-eye camera and dashboard in road races.
3. The checking tach and the wrong-answer drop, then every road race type (daily, 1v1, online, ghost, CRAZY)
   and the mini HUD tach.
4. The themed gauges and first-person views, one mode at a time: ON TOUR, CHRISTMAS, STADIUM RUN,
   BOX OFFICE, WORLD TOUR.
5. Remove the old shows, then the changelog entry.

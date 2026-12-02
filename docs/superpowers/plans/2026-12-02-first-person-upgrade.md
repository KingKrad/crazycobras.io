# First-person view upgrade (all modes): map and plan

Date: 2026-12-02

## What "first person" is in this game

VROOMILLION is a 2D-canvas pixel game (no 3D engine, no three.js). Its only first-person view is the **boost
in TACH DIVE**: after a right answer the dial plays, then you "burst out of the dial" into the driver's seat for
2.3–4.2 s, and the camera glides back out to the normal view. It is not a mode you pick; it is shown in every
mode, and skipped under reduced motion (`calm`). So "camera", "FOV", "lighting" below mean the 2D pseudo-3D
road projection (`chase.js`) and the vector scenes in `tachdive/skins.js`. No new library is needed.

## Map: every mode and how it reaches first person

`main.js` (`runRound`) sets `scene.pov` (0..1, `povAt`) for scenes that have a `pov` field, else calls
`diveShow.pov(skinId, ms, fx)` (dive.js), which draws `SKINS[id].pov` on its own canvas over the scene.

| Mode | Scene | First-person path | Notes |
|---|---|---|---|
| Road races: QUICK RACE, track races, DAILY, 2 PLAYERS (+ ghost), ONLINE 1V1 (+ ghost), CRAZY, CLASSIC / GEARHEAD / HARD | `chase.js` | real driver's-eye camera (`povCamera`) + `drawDash` on the scene canvas | one implementation for all of them; `povRacer` picks whose seat |
| BOX OFFICE | `drivein.js` | scene zoom (`povXf`) + `cockpitFrame` on the hi layer | your own car is still drawn, dash nearly invisible |
| WORLD TOUR | `world.js` (no pov field) | `SKINS.geo.pov`: car (fx 1–2), ferry (3), plane (4), rocket (5) | all flat shapes |
| ON TOUR | `tour.js` | `SKINS.music.pov` (bus windscreen) | flat |
| STADIUM RUN | `stadium.js` | `SKINS.sport.pov` (running track) | flat |
| CHRISTMAS | `sleigh.js` | `SKINS.xmas.pov` (Santa's seat) | flat |

Not first person: title, lobbies, menus, results (no boost there).

## Baseline: what looks flat or sparse

- **Road:** the dash is one brown/green fill with a hairline lip; the mirror is a flat green box with a dark
  triangle; a 1-colour wheel arc; a tiny tach half hidden under the wheel; no speed readout (the design spec
  promised one); no night or weather response; dash shake is per-frame random jitter; the view cuts in at full
  strength on the first frame.
- **BOX OFFICE:** not really first person: the lot is only zoomed, your car is still in the middle, and the
  dark purple dash vanishes into the dark purple vignette.
- **Themed skins:** every one reuses the same `cockpitFrame` (black pillars, a dark slab, 5 squares, a wheel
  arc) over flat gradients; no foreground props, no depth layers, no lighting.

## Plan

1. `timing.js` (pure, unit-tested): `povView` (ease in over the white-out, ease out as today) and `cabinMotion`
   (smooth, hard-capped sway, bob, squat and shake in place of random jitter).
2. New `tachdive/cabin.js`: shared drawing helpers (cached offscreen layers, gradients, 7-segment readout,
   glass sheen, rain drops, glow) so each mode composes its own cabin from the same parts.
3. **Road** (`chase.js drawDash`): shaded dash + binnacle with tach, digital KM/H and tier, shift lights that
   glow, real mirror (horizon colour, road behind, boost glow), stitched trim and vents, wheel with a tier
   marker, glass reflection band, night/day response from `tod`, rain on the glass, smooth cabin motion.
4. **BOX OFFICE** (`drivein.js`): own car fades out in first person; windscreen cab with a hung speaker post,
   mirror, popcorn bucket on the dash, screen glow on the glass in the rarity colour.
5. **Themed skins** (`skins.js`): each keeps its style and gets foreground props and depth layers:
   ON TOUR bus (wipers, hanging backstage pass, EQ bars on the dash, lamp posts and billboards), STADIUM RUN
   (lane numbers, stopwatch on a lanyard, floodlight flares, finish tape at the top rarity), CHRISTMAS (sleigh
   rail, mittens on reins, swinging bells and lantern, Santa's hat fur, snow in three depths, nose glow on the
   reindeer), WORLD TOUR (car dash with compass; ferry rail and wake; plane window frame, shade, wing lights;
   rocket console lights and altimeter).
6. `dive.js`/`main.js`: pass `lite` (the road scene's flags plus dive's own frame-time monitor), the HUD-safe top
   edge, and the ease-in; `scene.povKmh` for the readout.
7. Weak devices: heavy extras (glass drops, glows, flares, extra layers) are skipped when `lite`/`trim` or when
   the view's own frame time is over budget; static art is drawn once into a cached layer.
8. Comfort: sway ≤ 1.2% of width, bob/squat ≤ 1% of height, shake ≤ 1.2 art px and only while kicked; nothing
   rolls the camera; no effect covers the HUD (header, card, buttons stay clear: pieces are kept off the top).

## Verify

`npm test`, `npm run check`; unit tests for the new pure helpers; headless Chromium: start each mode, answer,
capture the boost at desktop and phone sizes, in lite and calm; resize and switch views mid-boost (tap to skip);
check console errors, the camera through objects, z-fighting, HUD overlap and snapping.

## As built (what changed from the plan)

- New `tachdive/povs.js` holds the themed views and the BOX OFFICE cab; `skins.js` now only dresses the gauges and
  attaches `POV[id]` as each skin's `pov`. The old shared `cockpitFrame` is gone (it was the "one look" problem).
- `cabin.js` also has a weak-device monitor (`sampleFrame` / `povSlow`) the themed views and BOX OFFICE feed; the
  road scene keeps its own `lite`/`trim` flags, and every view honours both.
- When the question card is up over the top (2P, online) the mirror and what hangs from it are left out, so it never
  peeks out from behind the card (`hudTop` in dive.js reports the header's bottom edge and whether the card is up).
- A tap that skips the boost now glides the first-person view back out over 0.3 s on the road and at the drive-in
  (before, it snapped); the themed views already faded.
- Follow-up pass: per-car cabins (sporty / tall / everyday, trimmed in the car accent), special-car mirror effects (AUDI 5000, V12, Hondeezy, electric, reggae, rainbow/neon/sparkle), the cabins taking the player's car in the themed views too, and a changelog entry.
- Still not done: no camera roll, no hands on the wheel (decided earlier).

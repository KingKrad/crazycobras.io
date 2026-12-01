# Race to the Finish Line, Stage 2: Track Backgrounds and Records

**Spec:** `docs/superpowers/specs/2026-11-30-finish-line-design.md` (Release stage 2). The per-track
sections below were agreed in conversation on Nov 30.

**Goal:** every race happens on its track the whole way: three sections that change as the leader moves
along it (a gantry names each one), each section with its own sky, weather, skyline, landmark, roadside
objects and ground details, ending under a FINISH gantry. Plus a RECORDS page in the passport.

**Architecture:** a new module `js/trackscape.js` holds the section zones (palettes, skies, skylines,
landmarks, roadside placement, sprites, ground bits, mountains, clouds). `chase.js` registers them as
zones and, when `setTrack(id, length)` is called for a track race, lays the track's sections along the
race (by the leader's share of the track length) instead of cycling the five generic zones. Themed modes
and the title screen are unchanged.

## Sections (agreed)

| Track | 1 | 2 | 3 |
|---|---|---|---|
| scrapyard | scrap (junk alley) | crusher (cranes, magnets, sparks) | rustridge (rust hills, burning barrels) |
| town | mainstreet (shops, one traffic light) | town (picket fences, water tower) | fair (ferris wheel, stalls) |
| beach | beach (boardwalk, surf) | coast (lighthouse point) | pier (funfair, roller coaster) |
| city | city (downtown) | bridge (suspension bridge, river) | neon (neon square) |
| monaco | monaco (harbour, yachts) | tunnel | casino (casino square) |
| canyon | desert (mesas) | slot (slot-canyon walls) | ghost (ghost town) |
| summit | alpine (pine forest) | summit (snowy hairpins) | observatory |
| volcano | burnt (burnt forest) | volcano (lava fields) | crater (erupting rim) |
| moon | moon (craters) | moonbase (domes) | earthrise |
| skyway | skyclouds (above the clouds at sunset) | skyholo (hologram city at night) | skystorm (storm and aurora) |
| comet | space (planets) | asteroids | comet (a comet across the sky) |
| vroomcity | gold (gold streets) | fountains | tower (gold tower, fireworks) |

## Tasks

1. **Engine:** `trackscape.js` skeleton; `ChaseScene.setTrack(id, length)`; sections by the leader's
   share of the track; section skies and weather; a FINISH gantry on arrival; `preview(id)` shows a
   track's poster section and takes section ids; `main.js` calls `setTrack` for track races. Test: a
   pure `sectionAt(fraction)` and `TRACK_SECTIONS` cover all 12 tracks with 3 known zones each.
2. **Scrapyard, Sleepy Town, Beach Boardwalk, Big City** sections (crusher, rustridge, mainstreet, fair,
   pier, bridge).
3. **Monaco, Desert Canyon, Mountain Summit, The Volcano** (tunnel, casino, slot, ghost, observatory,
   burnt, crater).
4. **The Moon, Neon Skyway, Comet Highway, Vroomillion City** (moonbase, earthrise, skyclouds, skyholo,
   skystorm, space, asteroids, comet, fountains, tower).
5. **Records page** in the passport: fewest prompts, fastest finish, rarest answers, races finished
   (`save.records`, kept by `finish()`; merged across devices).
6. Changelog entry; review; go live.

Each art batch is checked with a contact sheet of every section (`preview`) and an in-race screenshot.

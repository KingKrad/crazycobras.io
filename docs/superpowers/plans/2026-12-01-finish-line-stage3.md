# Race to the Finish Line, Stage 3: Live 1v1

**Spec:** `docs/superpowers/specs/2026-11-30-finish-line-design.md` (1v1 section, release stage 3).

**Goal:** online 1v1 at each player's own pace with the rival's car moving live; same-screen 2P in turns
against a ghost; FENDER BENDER goes to whoever said it first.

## Rulings (from the spec and conversation)

- The result rule stays: fewest prompts wins, the race clock breaks a tie (`compareResults`). "First
  across the line" is what you see happen on the road; the ranking is the same rule as everywhere else.
- Online: both players get the same prompts in the same order, each answering at their own pace. The
  rival's car launches on your road the moment their answer reaches the server (polled). If you finish
  first you watch them until they finish, run out of clock or prompts, or go quiet for longer than their
  clock could last.
- FENDER BENDER: if your rival already gave the same answer (same normalized key) to the same prompt, you
  get half. Online the server decides by arrival order; on one screen player 1 always answers first, so
  the first turn alternates on each PLAY AGAIN.
- Same screen: player 1 races the whole race (player 2's car waits at the start), a handover screen, then
  player 2 races the same prompts with player 1's ghost moving prompt by prompt beside them.

## Tasks

1. **Server** (`src/online.js`): `online_results.key`; `answer { ..., key }` -> `{ ok, half }` (half when
   the other seat answered that round with the same key first); `state.results[]` carry `half`.
   Tests in `test/vroomillion-api.test.js`.
2. **Rule** (`logic.js`): `firstSaid(res, rival)` -> res with `bump/half` when the rival's result for the
   same prompt has the same key (and came first). Replaces the coin toss (`applyFenderBender`/`tossWinner`).
3. **Online live race** (`main.js`): my own loop of prompts; a background poller and an opponent driver
   that eases the rival's car along the road and updates their HUD; waiting for them at the end.
4. **Same-screen turns + ghost** (`main.js`): two turns, a handover screen, the ghost from player 1's log;
   scenes accept a card's racer index (`card.i`) so one card can launch either car.
5. How to Play, changelog, browser checks (two-browser online race against a local Worker; a 2P race),
   review, go live (Worker first, then the game).

# Menu motion

Every transition a player sees when they move around the menus (tab taps, opening a section, popups, toasts, the
launch into a race), with what it did before and what it does now. Timings were measured in a real browser
(60 Hz+, page in front) by tapping each tab and sampling the active screen every frame: "visible" is the first frame the
screen is `visibility: visible` with opacity above 0.02, "opaque" the first frame it is at full opacity, "trip over"
the frame `body.tx-drive` is removed.

## The bug behind the "slow menus"

`body.tx-drive main .screen.active { visibility: hidden }` was set for the whole drive-in trip and only removed
when the trip ended. The interface's staggered arrival (drive.js `startUi`, 0.46s per element with delays) ran **while
the screen was hidden**, so it was never seen: the screen popped in all at once about 2.2s after the tap. The
screen's own CSS arrival (`panel-up`, 0.28s with overshoot) was also stacked on top of the script's.

## Before and after (tab tap to new screen)

| Measure | Before | After |
|---|---|---|
| Screen first visible | 2118-2426 ms | 225-262 ms (account: 108 ms) |
| Screen fully opaque | the same frame as visible (it popped in) | 225-408 ms |
| Trip over (car parked, layer removed) | 2118-2426 ms | 746-992 ms |
| Tap during a trip | redirected (kept) | redirected (kept); ends in a clean state (no leftover classes) |

Before, 9 taps: 2426, 2381, 2264, 2118, 2381, 2380, 2381, 2380, 2381 ms. After, 9 taps: 262, 237, 233, 108, 225, 236, 225,
232, 225 ms (visible) and 408, 383, 379, 254, 225, 382, 225, 378, 225 ms (opaque).

## Inventory

| # | Transition | Trigger | Before | After |
|---|---|---|---|---|
| 1 | Drive-in between sections (`drive.js` TIMING.fresh) | tap a tab or open a section | unturn 0.26, leave 0.40, gap 0.28, brake 0.62, settle 0.30, turn 0.44, hold 0.07 s; camera pan 0.06-1.14 s; interface at 87% of the braking | unturn 0.12, leave 0.14, gap 0.05, brake 0.26, settle 0.16, turn 0.22 s; pan 0-0.36 s; interface from `uiAt` 0.10 s |
| 2 | Drive-in redirect (TIMING.redirect) | tap another section mid-trip | 0.22 / 0.32 / 0.16 / 0.54 / 0.28 / 0.38 s | 0.10 / 0.12 / 0.03 / 0.22 / 0.14 / 0.20 s, `uiAt` 0.06 s |
| 3 | Interface arrival (UI) | the screen's own panels | 0.46-0.48 s each, delay 0.14 + 0.045 per element (uncapped), overshoot `cubic-bezier(.18,1.35,.4,1)`, 22px rise, scale 0.94 | 0.20 s each, delay at most 0.08 s, `cubic-bezier(.2,.8,.2,1)` (ease-out, no overshoot), 10px rise, scale 0.98 |
| 4 | Move within one place (`fastBy`) | a section in the same place | 0.6 x the above | 0.75 x the new values (0.15 s) |
| 5 | Screen panel (`panel-up`) | any screen except title and race | 0.28 s, overshoot ease, 40px rise (stacked with row 3) | 0.20 s, ease-out, 14px rise; stands down while drive.js runs the arrival (`body.tx-ui`) |
| 6 | `screen-in` | any other non-race screen | 0.18 s ease-out (unchanged; the 0.25 s `steps(5)` rule above it is overridden for every screen but race, which sets `animation: none`) | unchanged |
| 7 | Launch into a race (`body.launching`) | HIT THE GAS | menu fade 0.45 s, race starts after 520 ms | fade 0.22 s ease-out, race starts after 240 ms |
| 8 | Popups (`fade-in`: viewer, gift, car reveal) | open | 0.2 s default ease | 0.18 s ease-out |
| 9 | Passport viewer box (`pp-pop`) | open a stamp | 0.35 s, overshoot | `menu-pop` 0.20 s, ease-out |
| 10 | Quest toast in / out | quest done | 0.35 s overshoot / 0.30 s ease-in | 0.22 s ease-out / 0.18 s ease-in |
| 11 | Button press (`.btn`, tiles) | press | 0.06-0.15 s transform (already quick) | unchanged |
| 12 | Reduced motion | `prefers-reduced-motion` | drive-in and several effects already respected it; panels, popups, toasts and the launch fade did not | panels, popups and toasts fade only (0.12 s), launch fade is a plain cross-fade, buttons and tabs do not animate |

Left as they are on purpose, because they are the feature and not a menu changing: the passport page turn
(0.7-0.75 s, a book), the car reveal door and drive (0.45 / 0.7 s, a reward), in-race effects (race-in 0.55-0.6 s, card-in 0.45 s,
stamps and shakes), the ambient mode-card pans (60-70 s loops) and the Christmas snow.

Everything that moves in the changed transitions is `transform` or `opacity` (drive.js already used only those; the new
CSS does too). Nothing animates a layout property.

## Measuring again

Serve `public/` (for example `python -m http.server 8765 --directory public`), open `/vroomillion/` in a visible browser
window, wait two seconds (the drive does not run while the page is loading), then run in the console:

```js
const run = (sel) => new Promise((resolve) => {
  const t0 = performance.now(), log = { tap: sel, firstVisible: null, opaque: null, driveEnd: null };
  let stable = 0, last = "";
  (function tick(now) {
    const t = now - t0, sc = document.querySelector(".screen.active"), cs = sc && getComputedStyle(sc);
    const drive = document.body.classList.contains("tx-drive");
    if (!drive && log.driveEnd == null && t > 20) log.driveEnd = Math.round(t);
    const vis = cs && cs.visibility === "visible", op = cs ? parseFloat(cs.opacity) : 0;
    if (vis && log.firstVisible == null && op > 0.02) log.firstVisible = Math.round(t);
    if (vis && op >= 0.99 && log.opaque == null) log.opaque = Math.round(t);
    const key = [drive, vis, op.toFixed(2)].join(); stable = key === last ? stable + 1 : 0; last = key;
    if ((t > 150 && stable > 25 && !drive) || t > 6000) return resolve(log);
    requestAnimationFrame(tick);
  })(t0);
  document.querySelector(sel).click();
});
await run('#tabbar .tab[data-tab="garage"]');
```

A page in a hidden or minimised window runs slowly and gives numbers that are too large.

# Animations for the Economy learning dashboard: design

Date: 2026-12-18. Status: waiting for approval.

## Intent
The dashboard works, but everything snaps: tabs, stages, charts, answers and the tooltip all change in a single frame. The owner wants motion that makes the page feel finished and helps the eye follow what changed. They want it **smooth and noticeable** (you clearly see it), not bouncy and not slow enough to wait on. They are new to animation, so every choice below came from questions they answered.

## Goals (all chosen by the owner)
| Where | What happens |
|---|---|
| Every tab change and stage change | New content fades in while rising a few pixels. |
| Guided / Hints / Analyst switch | The dark highlight slides from the old stage to the new one. |
| Overview, first visit only | The five chain boxes and arrows fade up one after another, top to bottom; then the weekly note's items fade up one by one. Later visits to Overview just use the normal tab fade. |
| Overview topic cards | On hover or keyboard focus: lift 2px, border darkens. |
| Charts, first time a topic is opened in a visit | Lines draw left to right in about 0.8 s; bars grow up from the zero line. Projection dots and the reference line fade in. A chart lower down waits until it is on screen. |
| Chart range buttons (2Y, 10Y, Since 2000 / All data) | The line and axis stretch smoothly into the new time range. |
| Chart tooltip | Fades in and glides after the pointer, not jumping. |
| Hints | "Right." / "Not quite. …" fades in; the picked option gets a brief green or red tint. When every question is answered, "The explanation" unfolds downward. |
| Scorecard | Forecast vs actual bars grow out from the left. |
| Start here | Next / Previous glide at the same speed as the rest. |
| Analyst "Saved" | Fades in, then dims to grey after two seconds. |
| Phones | Same as computers. |
| "Reduce motion" turned on | Fades only. No sliding, rising, drawing, growing, stretching or lifting. |

## Non-goals
- No bounce, overshoot or springs. No counting-up numbers (they would briefly show wrong values).
- No new motion on the Notebook, the footer, banners or the Data notices.
- No change to content, data, layout or saving.

## Anti-goals (a failure even if it technically works)
- Anything you have to wait for before you can read or click. Every animation can be interrupted: clicking during a reveal works at once.
- A chart that redraws from scratch on unrelated changes. Answering a hint or switching stages must not replay the line drawing.
- Numbers or lines shown in the wrong place at the end of an animation. The final frame is always the same picture the page draws today.
- Motion that ignores the "reduce motion" setting.
- Lost keyboard focus, or screen readers announcing content twice.

## Constraints
- Everything stays inside `econ-dashboard/` (rule from the original plan). No libraries and no new files from elsewhere; no `package.json`.
- The page keeps building elements with `textContent`, never `innerHTML`.
- The existing 26 tests and the smoke test (11 routes, 400px and 1240px, no overflow, no console errors) keep passing. The smoke test must not get slower by waiting on animations; it may turn motion off.
- Copy rules from the original plan still apply to any new visible text (there should be none).
- The artifact is updated the same way as before (republish the changed site files); it stays private.

## Approaches considered
1. **Browser's own tools, hand-written (picked).** Style rules for fades, lifts and the sliding pill; the browser's built-in animation call for staggered reveals; new code inside the existing chart drawing for line tracing and range stretching. No new files, works in every current browser, keeps the no-libraries rule. Cost: the range stretch is custom code that redraws the chart for each frame of the slide.
2. Add a small animation library file. Less code for reveals, but breaks the no-libraries rule and does not help with the chart stretch, the hardest part.
3. The browser's newer page-transition feature for tab changes plus option 1 elsewhere. Missing in some browsers and can clash with the sticky tab bar.

The owner picked option 1.

## Timing (owner chose "smooth and noticeable")
- Standard move: 320 ms, ease-out (`cubic-bezier(.2,.7,.2,1)`). Fades out are faster (160 ms).
- Rise distance on fade-up: 8px.
- Chain stagger: 120 ms between items (5 boxes + 4 arrows + the closing note, about 1.4 s in all); weekly note items follow at 90 ms apart.
- Line draw: 800 ms ease-in-out; bars grow over 600 ms with a small left-to-right delay totalling no more than 300 ms.
- Range stretch: 450 ms ease-in-out.
- Tooltip: fade 120 ms; position follows the pointer with a 90 ms ease.
- Card lift: 160 ms.
- "Saved": fade in 200 ms, dim to the muted colour after 2 s.
- With "reduce motion": fades keep at most 160 ms; all movement and drawing are off (final state shown at once).

## How it fits the current code (for the builder)
- `render()` in `app.js` empties `#view` and rebuilds the route. It also runs after the database finishes loading, and on stage changes. The fade-up should play only when the route actually changed, or on a stage change, and never on the database-load re-render. On a stage change, fade only what is below the stage switch; the charts above it stay put and must not redraw-in.
- The stage switch is rebuilt on every render, so the sliding highlight needs the old highlight's position remembered before the re-render and animated from there afterwards (measure, re-render, then animate from old to new).
- `drawChart()` in `charts.js` clears the SVG and draws everything inside `draw()`, which also runs on resize. Line drawing applies only to the first draw of a chart for that topic in the visit (remember shown topics in memory, not in the database or `claude.hot`). A resize redraw never animates.
- The range stretch means animating the time window (and the vertical scale) from the old values to the new ones and drawing each frame with the in-between values, clipped to the plot area. Ticks and labels may snap to their final values at the end; lines and bars must glide.
- The tooltip already shows and hides with a class; it needs a fade and eased positioning.
- Hint feedback and the explanation are added without a full re-render, so they can animate in place.
- Scorecard bars are plain HTML elements, so they can grow by animating their width from 0.
- "Start here" already uses smooth scrolling; tune its speed so it matches (or keep the browser's own smooth scroll if speed cannot be set, as the closest match).
- The existing reduce-motion rule in `style.css` turns all transitions off; replace it with the "fades only" rule above.

## Calls I made (not asked of the owner)
- "Visit" means one page load. Shown topics and the Overview reveal are remembered in memory only, so a reload plays them again.
- The weekly question box and its Save button fade up together, as the last note item.
- The hint answer tint lasts about one second, then fades back to the current look.
- The line drawing waits until the chart is on screen.
- Fading only the part below the stage switch on a stage change, so the charts don't flicker.

## Left to the builder
- Exact easing curves and stagger values within ±20% of the numbers above.
- How the code is split (helpers in `app.js` or `charts.js`).
- Whether the smoke test turns motion off with a flag, through the reduce-motion setting, or waits a fixed short time.
- Green and red tint colours for hint answers: pick from colours that pass contrast in light and dark mode, and keep the existing text colour.

## Done means
Everything in the Goals table works on the real artifact page at 400px and 1240px wide, in light and dark mode; turning on "reduce motion" leaves fades only; all tests and the smoke test pass; the artifact is updated.

import { drawVoxel } from "./voxel.js";

// DRIVE-IN TRANSITION: opening a menu section drives your car to that section's place and parks it there,
// then the section's interface arrives around it. Every section already has a place drawn on the one
// full-screen canvas (js/places.js), and every screen change goes through show() in main.js, so this is a
// layer on top of both: nothing about navigation, handlers or saved state changes.
//
// THE BEATS (seconds from the tap; every number is in TIMING below)
//   1 LEAVE    the old place, with the car lifted out of it, is frozen into a "ghost". The car squats and
//              pulls away from its spot, out of frame to the right; the camera starts to pan with it.
//   2 DRIVE    the world rushes past (the ghost slides out, the new place slides in), speed lines streak.
//   3 BRAKE    the car comes in from the left, nose dips, brake lights, tyre smoke, and rolls to the spot.
//   4 SETTLE   a spring bounce on the suspension; light flash + glow pad as it locks in.
//   5 TURN     the car turns into the pose the place shows it in, in 3D (the garage turntable, the rear view
//              at the pit stop and on the starting grid), or shrinks into a mode's own vehicle and dissolves
//              into it, so the place's own car takes over without a jump. A trip FROM such a place starts
//              with the same turn played backwards.
//   6 UI       title, then panels, then buttons arrive (ease-out fade and a 10px rise, no overshoot), starting
//              at TIMING.uiAt: while the car is still driving, not after it stops.
//
// Cheap on purpose: the car, speed lines, smoke, glow and the camera pan are DOM elements moved only with
// transform and opacity (no layout, no filters, no blur); the particle pools and the ghost canvases are
// made once and reused, so a transition allocates nothing per frame. The canvas keeps drawing the new place
// at its usual 30 fps behind all this.
//
// Skip: any tap on the backdrop, or any key. Redirect: tapping another section mid-way freezes what is on
// screen into the ghost and sends the same car on from where it is (no snap, nothing queued).
// prefers-reduced-motion: no car; the old place fades out and the new interface fades in.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---- TUNING: all the timing, easing and amounts live here ----
// seconds. The first column is a fresh trip; the second is a redirect (a new section tapped mid-trip: shorter).
// unturn: the turn out of the old place's pose (only where it isn't already a side view); turn: into the new one's.
// The pan counts from the end of the unturn.
export const TIMING = {
  // uiAt: seconds into the plan (counted after any unturn) when the interface starts to arrive. It does not wait for the car to stop:
  // the panels fade in over the world while it slides past, so a tab tap shows something in about 100-220 ms and the whole
  // trip is over in about 0.6 s (it was about 2.2 s, and the interface only appeared at the very end).
  fresh:    { unturn: 0.12, leave: 0.14, gap: 0.05, brake: 0.26, settle: 0.16, turn: 0.22, hold: 0.0, panStart: 0.0, panEnd: 0.36, uiAt: 0.10 },
  redirect: { unturn: 0.10, leave: 0.12, gap: 0.03, brake: 0.22, settle: 0.14, turn: 0.20, hold: 0.0, panStart: 0.0, panEnd: 0.30, uiAt: 0.06 },
};
export const CAR = {
  leavePower: 2.6,      // how hard the car pulls out: x = start + (way out) * (t/leave)^power (bigger = later, sharper kick)
  brakePower: 2.2,      // the stop: x = spot - (way in) * (1 - t/brake)^power (bigger = later, harder braking)
  nose: 2.8,            // degrees the nose dips under braking
  squat: 3.0,           // degrees the nose lifts as it pulls away
  bounceHz: 3.4,        // suspension bounce: cycles per second
  bounceDamp: 6.2,      // ...and how fast it dies out (bigger = stiffer)
  bounceRise: 0.035,    // the body lifts this fraction of the car's width on the rebound
  stretch: 0.07,        // the car stretches this much (along its length) at full speed
  dissolveAt: 0.45,     // shrinking into a mode's own vehicle: that vehicle shows from this far in, and ours fades out
};
export const UI = {
  // the interface, in the order it arrives. delay = seconds after the interface starts; step = extra delay per element.
  // Short, ease-out, opacity + transform only, and the stagger is capped (maxDelay) so a long screen never trails behind.
  title:   { delay: 0.00, step: 0.02, dur: 0.20 },
  panels:  { delay: 0.02, step: 0.025, dur: 0.20 },
  buttons: { delay: 0.04, step: 0.02, dur: 0.20 },
  maxDelay: 0.08,                            // no element waits longer than this to start
  rise: 10,                                  // px each element starts below its place
  from: 0.98,                                // ...and the scale it starts at
  ease: "cubic-bezier(0.2, 0.8, 0.2, 1)",    // ease-out, no overshoot: it settles instead of wobbling
  fastBy: 0.75,                              // moving within the same place (no drive): the same arrival, this much faster
  atBrake: 0.87,                             // fallback: the interface starts arriving this far through the braking if uiAt has not
};
export const FX = {
  lines: 9, puffs: 10, linesLite: 5, puffsLite: 4, // pool sizes (fewer on a slow phone)
  smokeLife: 0.55, smokeRate: 38,                    // seconds, and puffs per second while braking
  flash: 0.95,                                       // peak flash opacity when the car locks into its spot
  vignette: 0.5,                                     // peak darkening at the screen edges at full speed
};
const GRACE_MS = 1500; // no drive while the page is loading

const TAP_KEEP = "button, a, input, select, textarea, label, [role='button'], [data-go], [data-tab]";
const TITLE_SEL = "h2, .ml-head, .ml-kicker, #title-art";
const BUTTON_SEL = ".btn, .menu, .ml-bottom, .title-bottom, .corner-btn, .corner-icons, .me-more, .home-tiles, button";
const SKIP_UI = ".hidden, .finale"; // parts that are hidden or have their own motion

// host (from main.js):
//  stage, canvas, hi            the stage element and the scene's two canvases (#scene, #scene-hi)
//  placeKey(screen)             "garage", "grid", "title"...: the place a screen is in (null: no drive, e.g. the race)
//  drawNow(screen, noCar)       draw that screen's place right now, with the player's car left out if noCar
//  spot(screen)                 { x, y, w } in canvas px: where the car sits (or parks) in that screen's place
//  car()                        the player's car, as it races (equipped car, its level and paint)
//  sprite(car, frame)           the car's side-view canvas (cars.js carSprite); rear(car, frame) the rear view
//  target(screen)               how that screen's place shows the car (places.js target): side, voxel, rear or vehicle
//  model(car)                   the car's 3D voxel model (the garage turntable's)
//  refresh()                    redraw the place on the next frame (the real car just came back)
//  lite(), reduced(), sfx(name)
// main.js leaves the real car out of the place while drive.carHidden is true.
export function createDrive(host) {
  const doc = document, body = doc.body;
  const { stage, canvas: cv, hi } = host;
  const mk = (tag, cls, parent) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (parent) parent.append(e); return e; };

  // ---- the layer, built once ----
  const root = mk("div", "tx"); root.setAttribute("aria-hidden", "true");
  const ghost = mk("canvas", "tx-ghost", root), ghostHi = mk("canvas", "tx-ghost", root);
  const gg = ghost.getContext("2d"), gh = ghostHi.getContext("2d");
  const vig = mk("div", "tx-vig", root);
  const lines = [...Array(FX.lines)].map(() => mk("i", "tx-line", root));
  const pad = mk("div", "tx-pad", root), flash = mk("div", "tx-flash", root);
  const puffs = [...Array(FX.puffs)].map(() => mk("b", "tx-puff", root));
  const turnCv = mk("canvas", "tx-ghost tx-turn", root), tg = turnCv.getContext("2d"); // the car in 3D while it turns
  const carEl = mk("div", "tx-car", root), carCv = mk("canvas", "", carEl), carG = carCv.getContext("2d"), brake = mk("i", "tx-brake", carEl);
  (hi || cv).after(root);

  const st = {
    on: false, redirects: 0, t: 0, last: 0, raf: 0, plan: TIMING.fresh, t0: 0, // t0: when the current plan began
    // the car (CSS px; the stage is a fixed full-screen box, so canvas px * k = CSS px)
    k: 1, W: 0, H: 0, phase: "leave", pt: 0, x: 0, y: 0, v: 0, px: 0, vis: false, sc: 1, rot: 0,
    cw: 0, chh: 0, // the car's CSS size
    xs: 0, vs: 0, xExit: 0, xIn: 0, xT: 0, yT: 0, scT: 1, kick: 0,
    spot: null, handed: true, frameT: 0, frame: 0, car: null, carAt: "gone", dest: "", pending: null,
    // the camera: pan progress 0 (old place) to 1 (new place), plus the offsets it is drawn at
    pan: 0, panVel: 0, panOut: false, gOff: 0, sOff: 0,
    uiAt: -1, uiEnd: 0, uiOn: false, anims: [], puffN: 0, puffAcc: 0,
    reduced: false,
    // the turn: e runs 0 (side view, in the spot) to 1 (the place's own pose); dir +1 into a place, -1 out of one
    tgt: null, e: 0, dir: 1, side: null, sideCv: null, model: null, yawK: 0, arrived: false, turnVis: false,
  };
  const pool = {
    puff: puffs.map(() => ({ a: 9, x: 0, y: 0, vx: 0, vy: 0, s: 1 })),
    line: lines.map(() => ({ x: 0, y: 0, l: 1, sp: 1 })),
  };

  // ---- snapshots: the old place, car lifted out, frozen into the ghost layer ----
  function sizeLayers() {
    const w = cv.width, h = cv.height;
    if (ghost.width !== w || ghost.height !== h) { ghost.width = w; ghost.height = h; }
    ghost.style.width = cv.style.width; ghost.style.height = cv.style.height;
    if (hi && hi.width) {
      const hw = Math.max(1, hi.width >> 1), hh = Math.max(1, hi.height >> 1); // half resolution: it only has to look right while it moves
      if (ghostHi.width !== hw || ghostHi.height !== hh) { ghostHi.width = hw; ghostHi.height = hh; }
      ghostHi.style.width = hi.style.width; ghostHi.style.height = hi.style.height;
    }
  }
  // freeze what is on screen into the ghost (at its pan offsets, so a trip in progress carries on from here)
  function freeze(fromScreen, carless) {
    if (carless) host.drawNow(fromScreen, true);
    sizeLayers();
    const kx = cv.width / (st.W || cv.clientWidth || 1);
    if (st.on) { // composite: the ghost where it is + the scene where it is
      gg.globalCompositeOperation = "copy";
      if (st.gOff) gg.drawImage(ghost, Math.round(st.gOff * kx), 0); else gg.drawImage(ghost, 0, 0);
      gg.globalCompositeOperation = "source-over";
      gg.drawImage(cv, Math.round(st.sOff * kx), 0);
      if (hi && hi.width) {
        gh.globalCompositeOperation = "copy";
        gh.drawImage(ghostHi, Math.round(st.gOff * kx * (ghostHi.width / cv.width)), 0);
        gh.globalCompositeOperation = "source-over";
        gh.drawImage(hi, Math.round(st.sOff * kx * (ghostHi.width / cv.width)), 0, ghostHi.width, ghostHi.height);
      }
    } else {
      gg.globalCompositeOperation = "source-over";
      gg.clearRect(0, 0, ghost.width, ghost.height);
      gg.drawImage(cv, 0, 0);
      gh.clearRect(0, 0, ghostHi.width, ghostHi.height);
      if (hi && hi.width) gh.drawImage(hi, 0, 0, ghostHi.width, ghostHi.height);
    }
  }

  // ---- the car ----
  function drawCar(frame) {
    const src = host.sprite(st.car, frame);
    if (carCv.width !== src.width || carCv.height !== src.height) { carCv.width = src.width; carCv.height = src.height; }
    carG.clearRect(0, 0, carCv.width, carCv.height);
    carG.drawImage(src, 0, 0);
    st.frame = frame;
  }
  // the spot in CSS px, snapped to the canvas's pixel grid so the real car lands exactly under ours
  // (in canvas px: l, t, w, h, where the side view is drawn; the rest in CSS px)
  function cssSpot(screen, tgt) {
    const s = sideSpot(tgt, screen), k = st.k;
    const src = host.sprite(st.car, 0), res = src.res || 1;
    const kk = s.w / (src.width / res);
    const w = Math.round((src.width / res) * kk), h = Math.round((src.height / res) * kk);
    const l = Math.round(s.x) + Math.round(-w / 2), t = Math.round(s.y) - h;
    return { cx: l * k + (w * k) / 2, gy: Math.round(s.y) * k, w: w * k, h: h * k, l, t, cw: w, ch: h };
  }
  // where the side view parks so that turning it gives the place's own pose (canvas px: centre x, tyres y, length w)
  function sideSpot(tgt, screen) {
    const m = st.model;
    if (tgt && m && tgt.kind === "voxel") return { x: tgt.x, y: tgt.y, w: m.L * tgt.size };
    if (tgt && m && tgt.kind === "rear") return { x: tgt.l + tgt.w / 2, y: tgt.t + tgt.h, w: (m.L * tgt.w) / m.D };
    if (tgt && tgt.kind === "side") return tgt;
    return host.spot(screen) || { x: cv.width / 2, y: cv.height * 0.7, w: 100 };
  }
  const turns = (tgt) => !!tgt && (tgt.kind === "voxel" || tgt.kind === "rear" || tgt.kind === "vehicle");
  function placeCar(x, gy, rot, sc, stretch, yOff) {
    st.x = x; st.y = gy;
    carEl.style.transform = `translate3d(${(x - st.cw / 2).toFixed(2)}px,${(gy - st.chh + yOff).toFixed(2)}px,0) rotate(${rot.toFixed(3)}deg) scale(${(sc * (1 + stretch)).toFixed(4)},${sc.toFixed(4)})`;
  }
  function showCar(on) { if (st.vis !== on) { st.vis = on; carEl.style.visibility = on ? "visible" : "hidden"; } }

  // ---- the beats ----
  function planBeats(p) {
    st.plan = p; st.t0 = st.t; st.pt = 0;
    st.uiOn = false; st.arrived = false;
  }
  function startLeave(fromRest) {
    st.phase = "leave"; st.pt = 0;
    st.xs = st.x; st.vs = fromRest ? 0 : Math.max(0, st.v);
    st.xExit = st.W + st.cw * 1.4;
  }
  function startGap() { st.phase = "gap"; st.pt = 0; showCar(false); st.v = 0; }
  function startBrake() {
    st.tgt = host.target(st.dest);
    const sp = st.spot = st.side = cssSpot(st.dest, st.tgt);
    st.cw = sp.w; st.chh = sp.h; st.xT = sp.cx; st.yT = sp.gy; st.xIn = -sp.w * 1.35;
    carEl.style.width = sp.w + "px"; carEl.style.height = sp.h + "px";
    flash.style.width = sp.w * 2.8 + "px"; flash.style.height = sp.h * 3.2 + "px";
    pad.style.width = sp.w * 1.5 + "px"; pad.style.height = Math.max(8, sp.w * 0.2) + "px";
    pad.style.transform = `translate3d(${(sp.cx - sp.w * 0.75).toFixed(1)}px,${(sp.gy - Math.max(8, sp.w * 0.2) * 0.6).toFixed(1)}px,0)`;
    st.phase = "brake"; st.pt = 0; st.sc = 1; st.px = st.xIn;
    placeCar(st.xIn, st.yT, 0, 1, 0, 0);
    showCar(true);
  }
  function startSettle() {
    st.phase = "settle"; st.pt = 0; st.v = 0;
    host.sfx("lock");
  }
  // the real car (the place draws it) takes over in the spot ours is parked in
  function handOff() {
    setHanded(true);
    showCar(false);
    flashOff();
  }
  function setHanded(on) { if (st.handed !== on) { st.handed = on; host.refresh(); } }

  // ---- the turn: between the side view in the spot (e = 0) and the place's own pose (e = 1) ----
  function startPose(dir) {
    st.phase = "pose"; st.pt = 0; st.dir = dir;
    if (st.tgt.kind === "voxel") { const y = st.tgt.yaw(); st.yawK = Math.round(y / (2 * Math.PI)) * 2 * Math.PI; } // turn the short way round
    if (st.tgt.kind === "vehicle") { showCar(true); carEl.style.opacity = "1"; }
    else { showCar(false); showTurn(true); }
    renderPose();
  }
  function showTurn(on) {
    if (on && (turnCv.width !== cv.width || turnCv.height !== cv.height)) { turnCv.width = cv.width; turnCv.height = cv.height; }
    if (on) { turnCv.style.width = cv.style.width; turnCv.style.height = cv.style.height; }
    if (st.turnVis !== on) { st.turnVis = on; turnCv.style.visibility = on ? "visible" : "hidden"; }
    if (!on) tg.clearRect(0, 0, turnCv.width, turnCv.height);
  }
  const yawOf = (tgt) => (tgt.kind === "voxel" ? tgt.yaw() - st.yawK : -Math.PI / 2); // rear: nose pointing away from you
  function renderPose() {
    const e = st.e, tgt = st.tgt, sd = st.side;
    if (tgt.kind === "vehicle") {
      // shrink into the mode's own vehicle (it may be moving: follow it) and dissolve
      const live = (st.dir > 0 && host.target(st.dest)) || tgt, k = st.k, q = easeInOutCubic(e);
      const vx = live.x * k, vy = live.y * k, sc = Math.max(0.05, (live.w * k) / sd.w);
      placeCar(lerp(sd.cx, vx, q), lerp(sd.gy, vy, q), 0, lerp(1, sc, q), 0, 0);
      carEl.style.opacity = (1 - smooth((e - CAR.dissolveAt) / (1 - CAR.dissolveAt))).toFixed(3);
      return;
    }
    const m = st.model, q = easeInOutCubic(clamp((e - 0.04) / 0.92, 0, 1));
    const x0 = sd.l + sd.cw / 2, y0 = sd.t + sd.ch, s0 = sd.cw / m.L;
    let x1, y1, s1, p1;
    if (tgt.kind === "voxel") { x1 = tgt.x; y1 = tgt.y; s1 = tgt.size; p1 = tgt.pitch; }
    else { x1 = tgt.l + tgt.w / 2; y1 = tgt.t + tgt.h; s1 = tgt.w / m.D; p1 = 0; }
    tg.clearRect(0, 0, turnCv.width, turnCv.height);
    tg.imageSmoothingEnabled = false;
    const big = q > 0.999 && tgt.kind === "voxel"; // at the end: exactly what the turntable draws
    drawVoxel(tg, m, Math.round(lerp(x0, x1, q)), Math.round(lerp(y0, y1, q)), lerp(s0, s1, q), lerp(0, yawOf(tgt), q), big ? p1 : lerp(0, p1, q));
    // the flat sprites fade over the 3D car at the two ends, so neither end is a jump
    const aSide = 1 - smooth(e / 0.2);
    if (aSide > 0.001) { tg.globalAlpha = aSide; tg.drawImage(host.sprite(st.car, st.frame), sd.l, sd.t, sd.cw, sd.ch); }
    if (tgt.kind === "rear") {
      const aRear = smooth((e - 0.72) / 0.26);
      if (aRear > 0.001) { tg.globalAlpha = aRear; tg.drawImage(host.rear(st.car, tgt.frame || 0), tgt.l, tgt.t, tgt.w, tgt.h); }
    }
    tg.globalAlpha = 1;
  }
  function poseDone() {
    if (st.dir > 0) {
      if (st.tgt.kind === "vehicle") { showCar(false); carEl.style.opacity = "1"; setHanded(true); st.phase = "parked"; return; }
      setHanded(true); st.phase = "hold"; st.pt = 0; // the place's own car is drawn under ours for a frame or two, then ours goes
      return;
    }
    // turned back into the side view: ours drives off
    showTurn(false);
    carEl.style.opacity = "1";
    drawCar(st.frame); showCar(true); placeCar(st.side.cx, st.side.gy, 0, 1, 0, 0);
    st.x = st.side.cx; st.y = st.side.gy;
    startLeave(true);
  }

  // ---- effects ----
  function seedLines() {
    const n = host.lite() ? FX.linesLite : FX.lines;
    for (let i = 0; i < lines.length; i++) {
      const L = pool.line[i];
      L.y = st.H * (0.12 + 0.78 * ((i * 0.618 + 0.13) % 1)); // spread down the screen, golden-ratio spaced
      L.x = Math.random() * st.W; L.l = 0.5 + Math.random() * 1.1; L.sp = 0.8 + Math.random() * 0.9;
      lines[i].style.display = i < n ? "" : "none";
    }
  }
  function emitPuff(x, y, power) {
    const q = pool.puff[st.puffN++ % (host.lite() ? FX.puffsLite : FX.puffs)];
    q.a = 0; q.x = x; q.y = y; q.vx = -40 - Math.random() * 90 * power; q.vy = -18 - Math.random() * 42; q.s = 0.7 + Math.random() * 0.8;
  }
  function stepFx(dt, speed, braking) {
    // speed lines
    const sp01 = clamp(speed, 0, 1.2);
    for (let i = 0; i < lines.length; i++) {
      const L = pool.line[i], el = lines[i];
      if (el.style.display === "none") continue;
      L.x -= (900 + 2400 * sp01) * L.sp * dt;
      if (L.x < -300) { L.x = st.W + Math.random() * 200; L.y = st.H * (0.1 + Math.random() * 0.82); L.l = 0.5 + Math.random() * 1.1; }
      el.style.opacity = (clamp(sp01 * 1.4 - 0.08, 0, 0.8) * (0.4 + 0.6 * L.sp / 1.7)).toFixed(3);
      el.style.transform = `translate3d(${L.x.toFixed(1)}px,${L.y.toFixed(1)}px,0) scaleX(${(L.l * (0.5 + sp01)).toFixed(2)})`;
    }
    vig.style.opacity = (FX.vignette * clamp(sp01, 0, 1)).toFixed(3);
    // tyre smoke: puffs from the rear wheel while braking, a little dust at the kick-off
    const rate = braking ? FX.smokeRate * (host.lite() ? 0.45 : 1) * clamp(speed + 0.15, 0, 1) : 0;
    st.puffAcc += rate * dt;
    while (st.puffAcc >= 1) { st.puffAcc -= 1; emitPuff(st.x - st.cw * 0.36, st.y - st.chh * 0.08, clamp(speed, 0.2, 1)); }
    for (let i = 0; i < puffs.length; i++) {
      const q = pool.puff[i], el = puffs[i];
      if (q.a >= FX.smokeLife) { if (q.a < 9) { q.a = 9; el.style.opacity = "0"; } continue; }
      q.a += dt;
      const u = q.a / FX.smokeLife;
      q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 2.2 * dt;
      el.style.opacity = ((1 - u) * 0.55).toFixed(3);
      el.style.transform = `translate3d(${(q.x - 14).toFixed(1)}px,${(q.y - 14).toFixed(1)}px,0) scale(${((0.5 + u * 2.4) * q.s).toFixed(3)})`;
    }
  }
  function flashOff() { flash.style.opacity = "0"; pad.style.opacity = "0"; brake.style.opacity = "0"; }

  // ---- the arrival of the interface ----
  function groupOf(el) { return el.matches(TITLE_SEL) ? 0 : el.matches(BUTTON_SEL) ? 2 : 1; }
  function startUi(fast, fadeOnly) {
    st.uiOn = true;
    body.classList.add("tx-ui"); // the screen shows (it was hidden while the car drove) and its own CSS arrival stands down: this one replaces it
    const sc = doc.querySelector(".screen.active");
    if (!sc) return;
    const shown = (e) => !e.matches(SKIP_UI) && (e.offsetParent !== null || getComputedStyle(e).position === "fixed");
    // the screen's own box arrives with its panels (not the title screen: its corner buttons are position: fixed, and a transformed parent would move them)
    const els = [...(sc.id === "s-title" ? [] : [sc]), ...[...sc.children].filter(shown)];
    const art = doc.getElementById("title-art");
    if (art && !art.classList.contains("hidden")) els.push(art);
    const k = fast ? UI.fastBy : 1;
    const seen = [0, 0, 0];
    let end = 0;
    for (const el of els) {
      const g = el === sc ? 1 : groupOf(el), cfg = [UI.title, UI.panels, UI.buttons][g];
      // a panel's own box arrives with the panels; buttons start after the last panel
      const idx = seen[g]++;
      const lag = g === 2 ? UI.buttons.delay + Math.max(0, seen[1] - 1) * UI.panels.step * 0.5 : cfg.delay;
      const delay = (el === sc ? 0 : Math.min(UI.maxDelay, lag + idx * cfg.step)) * k, dur = cfg.dur * k;
      const keys = fadeOnly
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: `translate3d(0,${UI.rise}px,0) scale(${UI.from})` }, { opacity: 1, transform: "none" }];
      const a = el.animate(keys, { duration: dur * 1000, delay: delay * 1000, easing: fadeOnly ? "ease-out" : UI.ease, fill: "both" });
      a.onfinish = () => { try { a.cancel(); } catch { /* gone with its element */ } };
      st.anims.push(a);
      end = Math.max(end, delay + dur);
    }
    st.uiEnd = st.t + end;
  }
  function cancelUi() { for (const a of st.anims) { try { a.cancel(); } catch { /* already gone */ } } st.anims.length = 0; }

  // ---- the loop ----
  function frame(now) {
    if (!st.on) return;
    st.raf = requestAnimationFrame(frame);
    const dt = clamp((now - st.last) / 1000, 0, 0.05); st.last = now;
    st.t += dt; st.pt += dt;
    const p = st.plan, rt = st.t - st.t0;

    // the camera
    const ps = clamp((rt - p.panStart) / (p.panEnd - p.panStart), 0, 1);
    const pan = st.panOut ? easeOutCubic(ps) : easeInOutCubic(ps);
    st.panVel = (pan - st.pan) / Math.max(dt, 1e-3); // screens per second
    st.pan = pan;
    st.gOff = -pan * st.W; st.sOff = (1 - pan) * st.W;
    const gt = `translate3d(${st.gOff.toFixed(2)}px,0,0)`, sT = `translate3d(${st.sOff.toFixed(2)}px,0,0)`;
    ghost.style.transform = gt; ghostHi.style.transform = gt; cv.style.transform = sT; if (hi) hi.style.transform = sT;

    // the car
    const prevX = st.x;
    let speed = 0, braking = false;
    switch (st.phase) {
      case "leave": {
        const s = clamp(st.pt / p.leave, 0, 1);
        const x = st.xs + st.vs * st.pt + Math.max(0, st.xExit - st.xs - st.vs * p.leave) * Math.pow(s, CAR.leavePower);
        const squat = -CAR.squat * Math.sin(Math.min(1, s * 1.6) * Math.PI * 0.5) * (1 - smooth((s - 0.55) / 0.45));
        placeCar(x, st.y, squat, st.sc, CAR.stretch * smooth(s * 1.4), 0);
        speed = clamp(Math.abs(x - prevX) / Math.max(dt, 1e-3) / 2400, 0, 1.2);
        brake.style.opacity = "0";
        if (s < 0.5 && !host.lite()) { st.puffAcc += 26 * dt; while (st.puffAcc >= 1) { st.puffAcc -= 1; emitPuff(x - st.cw * 0.4, st.y - st.chh * 0.08, 0.5); } }
        if (s >= 1) startGap();
        break;
      }
      case "gap": {
        speed = 1;
        if (st.pt >= p.gap) startBrake();
        break;
      }
      case "brake": {
        const s = clamp(st.pt / p.brake, 0, 1), left = 1 - s;
        const x = st.xT - (st.xT - st.xIn) * Math.pow(left, CAR.brakePower);
        speed = clamp(Math.abs(x - prevX) / Math.max(dt, 1e-3) / 2400, 0, 1.2);
        const nose = CAR.nose * smooth(Math.min(1, s * 2.6));
        st.rot = nose;
        placeCar(x, st.yT, nose, 1, CAR.stretch * clamp(speed, 0, 1) * left, 0);
        brake.style.opacity = (0.9 * smooth(s * 4)).toFixed(3);
        braking = s < 0.92;
        if (s >= UI.atBrake) st.arrived = true;
        if (s >= 1) startSettle();
        break;
      }
      case "settle": {
        const tau = st.pt, e = Math.exp(-CAR.bounceDamp * tau), w = 2 * Math.PI * CAR.bounceHz;
        const rot = CAR.nose * e * Math.cos(w * tau);                    // the nose rocks back up and settles
        const lift = -st.cw * CAR.bounceRise * e * Math.sin(w * tau);        // the body bobs on its springs
        placeCar(st.xT, st.yT, rot, 1, 0, lift);
        brake.style.opacity = (0.9 * Math.max(0, 1 - tau / 0.25)).toFixed(3);
        // the light flash and the glow pad under the car as it locks in
        const f = tau < 0.06 ? tau / 0.06 : Math.exp(-(tau - 0.06) * 7);
        flash.style.opacity = (FX.flash * f).toFixed(3);
        flash.style.transform = `translate3d(${(st.xT - st.cw * 1.4).toFixed(1)}px,${(st.yT - st.chh * 1.6).toFixed(1)}px,0) scale(${(0.6 + tau * 2.6).toFixed(3)})`;
        pad.style.opacity = (0.85 * Math.max(0, 1 - tau / 0.6)).toFixed(3);
        if (tau >= p.settle) {
          flashOff(); pad.style.opacity = "0";
          if (turns(st.tgt) && st.model) { st.e = 0; startPose(1); } else { handOff(); st.phase = "parked"; }
        }
        break;
      }
    }
    if (st.phase === "pose") {
      const T = st.dir > 0 ? p.turn : p.unturn;
      st.e = clamp(st.e + (st.dir * dt) / T, 0, 1);
      if (st.tgt.kind === "vehicle" && st.dir > 0) setHanded(st.e >= CAR.dissolveAt);
      renderPose();
      if ((st.dir > 0 && st.e >= 1) || (st.dir < 0 && st.e <= 0)) poseDone();
    } else if (st.phase === "hold") {
      renderPose();
      if (st.pt >= p.hold) { showTurn(false); st.phase = "parked"; }
    }
    st.v = (st.x - prevX) / Math.max(dt, 1e-3);
    if (st.vis && st.phase !== "settle") { st.frameT += dt; if (st.frameT > 0.09) { st.frameT = 0; drawCar(st.frame ^ 1); } } // the wheels turn
    stepFx(dt, Math.max(speed, clamp(Math.abs(st.panVel) / 1.7, 0, 1) * 0.9), braking);

    // the interface arrives early in the trip (TIMING uiAt), over the moving world
    if (!st.uiOn && (st.arrived || rt >= p.uiAt)) startUi(false, false);
    if (st.phase === "parked" && st.uiOn && st.t >= st.uiEnd + 0.02) finish();
  }

  // ---- begin / redirect / finish ----
  function measure() {
    const r = cv.getBoundingClientRect();
    st.W = r.width || cv.clientWidth; st.H = r.height || cv.clientHeight;
    st.k = st.W / (cv.width || 1);
  }

  // called at the top of show(), before anything about the screen changes
  function prepare(from, to) {
    st.pending = null;
    if (from === to || performance.now() < GRACE_MS || doc.hidden) return;
    const kf = host.placeKey(from), kt = host.placeKey(to);
    if (!kf || !kt) { if (st.on) finish(); return; } // the race and its results: no drive
    if (!cv.clientWidth) return;
    if (st.on && st.reduced) finish();
    const posing = st.on && (st.phase === "pose" || st.phase === "hold");
    st.pending = { from, to, same: kf === kt, reduced: host.reduced(), redirect: st.on, carAt: posing ? "posing" : st.vis ? "moving" : st.phase === "parked" ? "parked" : "gone" };
    if (st.pending.same) return; // the same place (or the one we are already driving to): only the interface moves
    measure();
    // the car is parked in the old place: how it is shown there, so the trip can start by turning out of that pose
    if (!st.pending.reduced && (!st.on || st.pending.carAt === "parked")) {
      st.car = host.car(); st.model = host.model(st.car);
      st.pending.fromTgt = host.target(from);
    }
    // the old place, with the car lifted out, goes into the ghost (mid-trip: whatever is on screen right now)
    freeze(from, !st.pending.reduced);
  }

  // called at the end of show(), once the new screen is in place
  function start(from, to) {
    const pnd = st.pending; st.pending = null;
    if (!pnd || pnd.to !== to) return;
    const fade = pnd.reduced;
    if (pnd.same) {
      if (st.on) { // already on the way there: the interface for the new section waits for the car like the old one did
        if (st.uiOn) { cancelUi(); startUi(true, false); }
        return;
      }
      cancelUi(); st.t = 0; st.dest = to;
      startUi(true, fade);
      st.on = true; st.reduced = fade; st.phase = "parked"; st.handed = true;
      st.last = performance.now(); st.raf = requestAnimationFrame(uiOnlyFrame);
      return;
    }
    if (fade) { // reduced motion: the old place fades out, the new interface fades in
      cancelUi(); st.t = 0; st.dest = to; st.on = true; st.reduced = true; st.phase = "parked"; st.handed = true;
      root.classList.add("on");
      for (const g of [ghost, ghostHi]) st.anims.push(g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-out", fill: "forwards" }));
      startUi(true, true);
      st.last = performance.now(); st.raf = requestAnimationFrame(uiOnlyFrame);
      return;
    }
    // a drive
    const redirect = pnd.redirect;
    cancelUi();
    st.dest = to; st.car = host.car(); st.model = host.model(st.car);
    root.classList.add("on");
    body.classList.add("tx-run", "tx-drive");
    measure();
    // the camera: the frozen ghost sits at 0 again, the new place waits off to the right.
    // Mid-pan, the new pan starts fast (no ease-in) so the world doesn't stall.
    const wasPanning = redirect && st.pan > 0.04 && st.pan < 0.96;
    st.pan = 0; st.gOff = 0; st.sOff = st.W; st.panOut = wasPanning;
    st.t = 0; st.puffN = 0; st.puffAcc = 0; st.frameT = 0; st.handed = false; st.reduced = false; st.uiOn = false;
    st.last = performance.now();
    ghost.style.opacity = ghostHi.style.opacity = "1";
    ghost.style.transform = ghostHi.style.transform = "translate3d(0,0,0)";
    cv.style.transform = `translate3d(${st.W}px,0,0)`; if (hi) hi.style.transform = cv.style.transform;
    planBeats(redirect ? TIMING.redirect : TIMING.fresh);
    if (!redirect || pnd.carAt === "parked") { // from rest, in the spot the car was in (the old place, carless in the ghost)
      const tgt = pnd.fromTgt || null;
      const sp = st.side = cssSpot(from, tgt);
      st.cw = sp.w; st.chh = sp.h; st.x = sp.cx; st.y = sp.gy; st.sc = 1; st.v = 0;
      carEl.style.width = sp.w + "px"; carEl.style.height = sp.h + "px";
      carEl.style.opacity = "1";
      drawCar(0); placeCar(st.x, st.y, 0, 1, 0, 0);
      if (turns(tgt) && st.model) { // first turn out of the pose the old place showed it in; the camera waits
        st.tgt = tgt; st.e = 1; startPose(-1); st.t0 += st.plan.unturn;
      } else { showCar(true); startLeave(true); }
    } else if (pnd.carAt === "posing") { // mid-turn: it turns back the way it came, then drives off
      st.phase = "pose"; st.dir = -1; st.pt = 0; st.t0 += st.plan.unturn * st.e;
    } else if (pnd.carAt === "moving") { // on its way (or settling): it keeps its speed and goes round again
      drawCar(st.frame); showCar(true);
      startLeave(false);
    } else startGap(); // out of frame: it just comes back in for the new place
    seedLines();
    flashOff();
    st.on = true;
    st.raf = requestAnimationFrame(frame);
    host.sfx("whoosh");
  }

  // an in-place move (or reduced motion): the interface animations run to the end, then we stand down
  function uiOnlyFrame(now) {
    if (!st.on) return;
    const dt = clamp((now - st.last) / 1000, 0, 0.05); st.last = now; st.t += dt;
    if (st.t >= st.uiEnd + 0.02) { finish(); return; }
    st.raf = requestAnimationFrame(uiOnlyFrame);
  }

  function finish() {
    if (!st.on) return;
    cancelAnimationFrame(st.raf); st.raf = 0;
    const wasHidden = !st.handed;
    st.on = false; st.reduced = false; st.handed = true;
    cancelUi();
    root.classList.remove("on");
    body.classList.remove("tx-run", "tx-drive", "tx-ui");
    cv.style.transform = ""; if (hi) hi.style.transform = ""; ghost.style.transform = ghostHi.style.transform = "";
    ghost.style.opacity = ghostHi.style.opacity = "";
    showCar(false); flashOff(); showTurn(false); carEl.style.opacity = "1"; st.tgt = null;
    for (const q of pool.puff) q.a = 9;
    for (const el of puffs) el.style.opacity = "0";
    st.phase = "parked"; st.pan = 0; st.gOff = 0; st.sOff = 0; st.pending = null;
    if (wasHidden) host.refresh(); // the real car comes back
  }

  // ---- skip: a tap on the backdrop, or a key ----
  function onTap(e) {
    if (!st.on) return;
    if (e.target.closest && e.target.closest(TAP_KEEP)) return; // a control does its own thing (a section button redirects)
    finish();
  }
  function onKey(e) {
    if (!st.on || e.metaKey || e.ctrlKey || e.altKey || e.key === "Shift" || e.key === "Tab") return;
    if ((e.key === "Enter" || e.key === " ") && e.target.closest && e.target.closest(TAP_KEEP)) return;
    finish();
  }
  window.addEventListener("pointerdown", onTap, { capture: true, passive: true });
  window.addEventListener("keydown", onKey, { capture: true, passive: true });
  window.addEventListener("resize", () => { if (st.on) finish(); });
  doc.addEventListener("visibilitychange", () => { if (doc.hidden && st.on) finish(); });

  return { prepare, start, skip: finish, get active() { return st.on; }, get carHidden() { return st.on && !st.handed; } };
}

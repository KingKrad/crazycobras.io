// REV & SHIFT: what happens between GO and the verdict, and (solo road races) the whole rarity reveal.
//   checking = staging: your answer flies onto a licence plate, the pre-stage lights come on, then the
//              starting tree's amber lights chase while the engine revs. It loops for as long as the
//              check takes (at least two sweeps; one for an answer on our own list).
//   accepted = a green light. Solo road races then play ONE continuous reveal (makeReveal): a flash and
//              letterbox bars, the car launches and shifts up once per rarity tier (a gear callout, a
//              camera kick, the tier ladder lighting up and the distance ticking up; the sky changes from
//              3rd gear), ending on a road sign that drops in on chains. Tap to skip. Other races get the
//              short version: the tach shifts up in the rig and the race's own reveal takes over.
//   rejected = four red flashes, the needle drops, the engine stalls in a puff of smoke; the answer stays.
// Only the show lives here: main.js (askAnswer and the round reveal) decides when, and pauses the clock.

import { drawGauge } from "./tachdive/dive.js";
import { bandLabels } from "./tachdive/timing.js";
import { skinFor } from "./tachdive/skins.js";

const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TIER_HEX = ["#b9b2d6", "#b9b2d6", "#5dff8f", "#4fd1ff", "#ff4fd8", "#ffd23a"];
const pulse = (node, cls) => { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };

// TACH DIVE's checking tach (the rig): your answer on a plate beside the same gauge the reveal dives into.
// While it's checked the needle idles and blips with the engine revs; a right answer's green() hands over
// to the dive (js/tachdive/dive.js); a wrong one drops the needle, flashes red and stalls in smoke.
// tiers: TIERS from logic.js; sfx: audio.sfx; scene: () => the race scene now (rev, stall, calm);
// skin: () => the gauge's skin id (the mode)
export function makeRig(zone, { sfx = {}, scene = () => null, racer = 0, skin = () => "road" }) {
  const rig = el("div", "rs-rig");
  rig.setAttribute("aria-hidden", "true");
  const tach = el("div", "rs-tach");
  const cv = tach.appendChild(el("canvas"));
  const g = cv.getContext("2d");
  const plate = el("div", "rs-plate");
  const plateText = plate.appendChild(el("b", null, "—"));
  rig.append(tach, plate);
  zone.appendChild(rig);

  const st = { v: 0, to: 0.06, red: 0, puffs: [], raf: 0, last: 0, on: false };
  function draw(now) {
    st.raf = 0;
    if (!st.on) return;
    const dt = Math.min(0.05, (now - (st.last || now)) / 1000);
    st.last = now;
    st.v += (st.to - st.v) * Math.min(1, dt * 14);
    st.red = Math.max(0, st.red - dt * 3);
    const w = tach.clientWidth || 80, h = tach.clientHeight || 80, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.42;
    drawGauge(g, w / 2, h / 2, R, { skin: skinFor(skin()), labels: bandLabels(false), lit: [0, 0, 0, 0, 0, 0], band: 0, v: st.v, gear: st.gear || "N", plate: "", t: now / 1000, lite: true });
    if (st.red > 0) { g.fillStyle = `rgba(255,40,70,${0.55 * Math.min(1, st.red)})`; g.beginPath(); g.arc(w / 2, h / 2, R * 1.1, 0, Math.PI * 2); g.fill(); }
    // black smoke off a stall
    for (const p of st.puffs) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const k = p.t / p.life;
      if (k >= 1) continue;
      g.fillStyle = `rgba(43,38,51,${0.8 * (1 - k)})`; g.beginPath(); g.arc(p.x, p.y, p.r * (1 + k * 2), 0, Math.PI * 2); g.fill();
    }
    st.puffs = st.puffs.filter((p) => p.t < p.life);
    st.raf = requestAnimationFrame(draw);
  }
  const startDraw = () => { st.on = true; if (!st.raf) { st.last = 0; st.raf = requestAnimationFrame(draw); } };

  let run = 0;        // the current show (a newer one cancels an older one's loop)
  let blips = 0;      // engine blips shown so far
  let minBlips = 2;   // a real check shows at least two; an answer on our own list one
  let blipDone = null; // resolves when the loop has shown its blips and been told to stop

  // the answer lifts off the input and lands on the plate
  function fly(text) {
    const input = zone.querySelector("input");
    if (!input || reduce()) return;
    const ir = input.getBoundingClientRect(), pr = plate.getBoundingClientRect();
    if (!ir.width || !pr.width) return;
    const f = el("div", "rs-flyer", text);
    f.style.left = ir.left + 14 + "px";
    f.style.top = ir.top + ir.height / 2 - 10 + "px";
    document.body.append(f);
    input.classList.add("rs-lifted");
    requestAnimationFrame(() => {
      const dx = pr.left + pr.width / 2 - (ir.left + 14) - f.offsetWidth / 2;
      const dy = pr.top + 16 - (ir.top + ir.height / 2 - 10);
      f.style.transform = `translate(${dx}px, ${dy}px) scale(0.9)`;
      f.style.opacity = "0";
    });
    setTimeout(() => { f.remove(); input.classList.remove("rs-lifted"); }, 320);
  }

  function stage(text, hiddenText = false, quick = false) {
    const me = ++run;
    blips = 0; minBlips = quick ? 1 : 2;
    let stopWanted = false, release;
    blipDone = { stop: () => { stopWanted = true; }, done: new Promise((r) => { release = r; }) };
    const shown = hiddenText ? "• • • •" : String(text).toUpperCase().slice(0, 22);
    plateText.textContent = shown;
    plate.className = "rs-plate";
    st.gear = "N"; st.to = 0.06; st.v = 0; st.red = 0; st.puffs = [];
    rig.classList.add("show");
    startDraw();
    if (!hiddenText) fly(shown);
    void plate.offsetWidth; plate.classList.add("land");
    sfx.lock?.();
    (async () => {
      const fast = reduce();
      await wait(fast ? 0 : quick ? 120 : 220);
      while (me === run) {
        // the engine blips against the limiter, the needle kicking up with it
        st.to = 0.2 + Math.random() * 0.1; scene()?.rev?.(0.5); if (blips % 2 === 0) sfx.rev?.(); sfx.tick?.();
        await wait(fast ? 40 : 170);
        st.to = 0.07;
        await wait(fast ? 0 : quick ? 200 : 380);
        blips++;
        if (stopWanted && blips >= minBlips) break;
        if (fast && stopWanted) break;
      }
      release();
    })();
  }

  // wait until the check has shown its blips, then stop it
  async function settle() {
    if (!blipDone) return;
    const s = blipDone;
    blipDone = null;
    s.stop();
    await s.done;
  }

  // a right answer: the needle lifts and the dive takes it from here
  async function green() {
    await settle();
    run++;
    sfx.go?.();
    pulse(plate, "good");
    st.to = 0.1;
  }

  // a wrong answer: the needle twitches and falls, two red flashes, a stall in a puff of black smoke
  async function reject(who = racer) {
    await settle();
    run++;
    const fast = reduce();
    sfx.deny?.();
    st.to = 0.32; await wait(fast ? 0 : 110);
    st.to = 0;
    for (let k = 0; k < 2; k++) { st.red = 1; await wait(fast ? 0 : 210); }
    st.gear = "×";
    pulse(plate, "bad");
    sfx.sputter?.();
    scene()?.stall?.(who);
    const w = tach.clientWidth || 80, h = tach.clientHeight || 80;
    if (!fast) for (let k = 0; k < 9; k++) st.puffs.push({ x: w / 2 + (Math.random() - 0.5) * w * 0.3, y: h * 0.45, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 25, r: 4 + Math.random() * 3, t: 0, life: 0.9 + Math.random() * 0.4 });
    await wait(fast ? 150 : 480);
    hide();
  }

  function hide() {
    run++;
    if (blipDone) { blipDone.stop(); blipDone = null; }
    rig.classList.remove("show");
    setTimeout(() => { if (!rig.classList.contains("show")) { st.on = false; st.v = 0; } }, 250);
  }

  const tachRect = () => tach.getBoundingClientRect();
  return { stage, settle, green, reject, hide, tachRect, el: rig };
}

// ---------- the full reveal: over the road, from the green light to the tier's road sign ----------
// stageEl: .stage (the road's canvases live there); scene: () => the race scene now
export function makeReveal(stageEl, { tiers, sfx = {}, scene = () => null }) {
  const layer = el("div", "rs-show");
  layer.setAttribute("aria-hidden", "true");
  const amb = layer.appendChild(el("canvas", "rs-amb"));
  const ag = amb.getContext("2d");
  const streaks = layer.appendChild(el("div", "rs-streaks"));
  const vignette = layer.appendChild(el("div", "rs-vignette"));
  const callout = layer.appendChild(el("div", "rs-callout"));
  const calloutGear = callout.appendChild(el("small"));
  const calloutTier = callout.appendChild(el("b"));
  const sparks = layer.appendChild(el("div", "rs-sparks"));
  const rays = layer.appendChild(el("div", "rs-rays"));
  const signWrap = layer.appendChild(el("div", "rs-signwrap"));
  const sign = signWrap.appendChild(el("div", "rs-sign"));
  const hang = sign.appendChild(el("div", "rs-hang"));
  hang.append(el("i"), el("i"));
  const board = sign.appendChild(el("div", "rs-board"));
  board.append(el("div", "rs-bulbs"));
  const kicker = board.appendChild(el("small"));
  const arrows = board.appendChild(el("div", "rs-arrows"));
  arrows.append(el("span", null, "⇧"), el("span", null, "⇧"), el("span", null, "⇧"));
  const signTier = board.appendChild(el("b"));
  const blurb = board.appendChild(el("em"));
  const sub = board.appendChild(el("span", "rs-sub"));
  const bars = layer.appendChild(el("div", "rs-bars"));
  const flash = layer.appendChild(el("div", "rs-flash"));
  const skipHint = layer.appendChild(el("div", "rs-skip", "TAP TO SKIP ▸▸"));
  void bars; void vignette;
  stageEl.appendChild(layer);

  // ---- the background effects: one transparent canvas over the road, pixel-scaled like it ----
  const STARS = Array.from({ length: 34 }, (_, i) => ({ x: ((i * 73 + 11) % 195) / 195, y: ((i * 47) % 92) / 92, ph: i * 1.7, sp: 0.8 + (i % 5) * 0.35, big: i % 9 === 0 }));
  const fx = { s: 0, a3: 0, a4: 0, a5: 0, t: 0, comets: [], next: 0, sky: 0, on: false, raf: 0, last: 0 };
  // the aurora ribbon: one soft column, stretched per pixel column (cheap)
  const ribbon = (() => {
    const c = document.createElement("canvas"); c.width = 1; c.height = 32;
    const g = c.getContext("2d");
    for (let j = 0; j < 32; j++) { g.fillStyle = `rgba(255,255,255,${Math.sin((j / 32) * Math.PI)})`; g.fillRect(0, j, 1, 1); }
    return c;
  })();
  const tinted = [[63, 224, 138], [255, 210, 63], [63, 224, 160]].map(([r, g, b]) => {
    const c = document.createElement("canvas"); c.width = 1; c.height = 32;
    const x = c.getContext("2d");
    x.drawImage(ribbon, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, 1, 32);
    return c;
  });
  function drawAmb(dt) {
    const sc = scene();
    const src = sc?.canvas;
    if (src && (amb.width !== src.width || amb.height !== src.height)) { amb.width = src.width; amb.height = src.height; }
    const W = amb.width, H = amb.height;
    const hz = Math.max(20, sc?.horizon || H * 0.4);
    const u = W / 195; // the prototype's road was 195 px wide
    fx.t += dt;
    ag.clearRect(0, 0, W, H);
    fx.s += ((fx.on ? 1 : 0) - fx.s) * Math.min(1, dt * 2.5);
    for (const k of [3, 4, 5]) fx["a" + k] += ((fx.on && fx.sky === k ? 1 : 0) - fx["a" + k]) * Math.min(1, dt * 2.2);
    // twinkling stars, fading out towards the horizon
    if (fx.s > 0.02) {
      for (const st of STARS) {
        const x = Math.round(st.x * W), y = Math.round(st.y * hz * 0.66);
        const tw = 0.5 + 0.5 * Math.sin(fx.t * st.sp + st.ph);
        const fade = Math.max(0, 1 - y / (hz * 0.73));
        ag.fillStyle = `rgba(255,255,255,${(0.15 + 0.6 * tw) * fade * fx.s})`;
        ag.fillRect(x, y, 1, 1);
        if (st.big && tw > 0.8) { ag.fillStyle = `rgba(255,255,255,${0.35 * fade * fx.s})`; ag.fillRect(x - 1, y, 3, 1); ag.fillRect(x, y - 1, 1, 3); }
      }
    }
    // FAST LANE: a shooting star now and then
    if (fx.a3 > 0.02) {
      fx.next -= dt;
      if (fx.next <= 0 && fx.sky === 3) { fx.comets.push({ x: W * (0.2 + Math.random() * 0.75), y: hz * (0.05 + Math.random() * 0.35), life: 0 }); fx.next = 0.55 + Math.random() * 0.5; }
      for (const c of fx.comets) {
        c.life += dt; const p = c.life / 0.7;
        const x = c.x - p * 70 * u, y = c.y + p * 26 * u;
        for (let i = 0; i < 14; i++) { ag.fillStyle = `rgba(159,208,255,${(1 - i / 14) * (1 - p) * 0.9 * fx.a3})`; ag.fillRect(Math.round(x + i * 2.6 * u), Math.round(y - i * 0.95 * u), Math.max(1, Math.round(u)), Math.max(1, Math.round(u))); }
      }
      fx.comets = fx.comets.filter((c) => c.life < 0.7);
    } else fx.comets.length = 0;
    // TURBO: two searchlights sweeping from behind the horizon, and a pulsing neon horizon line
    if (fx.a4 > 0.02) {
      for (const [ox, col, ph] of [[W * 0.22, "255,79,216", 0], [W * 0.78, "79,209,255", 2.1]]) {
        const ang = -Math.PI / 2 + Math.sin(fx.t * 0.9 + ph) * 0.55, len = hz * 1.3, spread = 0.07;
        ag.beginPath(); ag.moveTo(ox, hz);
        ag.lineTo(ox + Math.cos(ang - spread) * len, hz + Math.sin(ang - spread) * len);
        ag.lineTo(ox + Math.cos(ang + spread) * len, hz + Math.sin(ang + spread) * len);
        ag.closePath();
        const gr = ag.createLinearGradient(ox, hz, ox + Math.cos(ang) * len, hz + Math.sin(ang) * len);
        gr.addColorStop(0, `rgba(${col},${0.35 * fx.a4})`); gr.addColorStop(1, `rgba(${col},0)`);
        ag.fillStyle = gr; ag.fill();
      }
      ag.fillStyle = `rgba(255,106,216,${(0.35 + 0.25 * Math.sin(fx.t * 3)) * fx.a4})`; ag.fillRect(0, hz - 1, W, 2);
    }
    // VROOMILLION: three slow aurora ribbons, green and gold, just above the horizon
    if (fx.a5 > 0.02) {
      ag.globalAlpha = 0.3 * fx.a5;
      for (let k = 0; k < 3; k++) {
        for (let x = 0; x < W; x += 2) {
          const y = hz * (0.44 + k * 0.1) + Math.sin((x / u) * 0.045 + fx.t * 0.7 + k * 1.3) * 9 * u + Math.sin((x / u) * 0.012 - fx.t * 0.4 + k) * 7 * u;
          const hgt = (22 + Math.sin((x / u) * 0.08 + fx.t + k) * 6) * u;
          ag.drawImage(tinted[k], 0, 0, 1, 32, x, Math.round(y), 2, Math.round(hgt));
        }
      }
      ag.globalAlpha = 1;
    }
    const busy = fx.on || fx.s > 0.02 || fx.a3 > 0.02 || fx.a4 > 0.02 || fx.a5 > 0.02;
    return busy;
  }
  function loop(now) {
    const dt = Math.min(0.05, (now - (fx.last || now)) / 1000);
    fx.last = now;
    if (drawAmb(dt)) fx.raf = requestAnimationFrame(loop);
    else { fx.raf = 0; fx.last = 0; ag.clearRect(0, 0, amb.width, amb.height); }
  }
  const startAmb = () => { if (!fx.raf) { fx.last = 0; fx.raf = requestAnimationFrame(loop); } };

  // ---- skipping: a tap jumps to the sign; another tap (once it's up) ends it ----
  let skipping = false, wake = null, armed = 0;
  const nap = (ms) => (skipping ? Promise.resolve() : new Promise((r) => {
    const t = setTimeout(done, reduce() ? Math.min(ms, 160) : ms);
    function done() { clearTimeout(t); if (wake === done) wake = null; r(); }
    wake = done;
  }));
  const onTap = (e) => {
    if (performance.now() < armed) return;
    if (e.target.closest?.("button, input, a")) return;
    skipping = true;
    wake?.();
  };

  function spark(hex, n) {
    sparks.style.setProperty("--c", hex);
    for (let i = 0; i < n; i++) {
      const e = el("i"), a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 110;
      e.style.setProperty("--x", Math.cos(a) * r + "px"); e.style.setProperty("--y", Math.sin(a) * r * 0.7 + "px");
      e.style.animationDelay = Math.random() * 120 + "ms";
      sparks.append(e); setTimeout(() => e.remove(), 1400);
    }
  }
  function showSign(tier, answer, metres) {
    const T = tiers[tier];
    kicker.textContent = tier === 5 ? `★ ${T.rarity} ★` : T.rarity;
    signTier.textContent = "";
    const word = tier === 5 ? T.short : T.name;
    [...word].forEach((ch, i) => { const sp = el("span", null, ch === " " ? " " : ch); sp.style.setProperty("--i", i); signTier.append(sp); });
    blurb.textContent = T.blurb;
    sub.textContent = "";
    sub.append(el("span", null, `“${String(answer).toUpperCase().slice(0, 18)}”`), el("i", null, `+${Math.round(metres).toLocaleString("en-US")} M`));
    // hang it just under the prompt card (its chains go up behind the card). Nothing of it shows above the
    // card's bottom edge, even while it drops in (it would peek through the gaps between the bars up top),
    // and it shrinks to fit the road between the card and the rig.
    const { top, bottom } = freeRoad();
    signWrap.style.top = top != null ? Math.round(top + 10 - 74) + "px" : "";
    signWrap.style.clipPath = top != null ? "inset(64px -60px -100vh -60px)" : "";
    rays.style.top = top != null ? Math.round(top + 90) + "px" : "";
    board.style.zoom = "";
    sign.className = "rs-sign t" + tier;
    if (top != null && bottom != null) {
      const room = bottom - top - 10 - 12; // below the 10px of chain that shows, and clear of the rig
      if (board.offsetHeight > room && room > 60) board.style.zoom = (room / board.offsetHeight).toFixed(3);
    }
    void sign.offsetWidth; sign.classList.add("show");
    rays.classList.toggle("on", tier === 5);
  }

  // the tier ladder, centred on the screen just under the race header (its bottom is set from the rig,
  // which it belongs to); the gear callout and the sign line up under it
  function placeLadder() {
    const ladderEl = rigEl?.querySelector(".rs-ladder");
    if (!ladderEl) return;
    ladderEl.classList.add("compact", "centred");
    const rb = rigEl.getBoundingClientRect(), sb = stageEl.getBoundingClientRect();
    const head = document.querySelector("#s-race .race-top")?.getBoundingClientRect();
    const topY = Math.max(sb.top, head && head.height ? head.bottom : sb.top) + 10;
    ladderEl.style.bottom = Math.round(rb.bottom - topY - ladderEl.offsetHeight) + "px";
  }
  const ladderBottom = () => {
    const l = rigEl?.querySelector(".rs-ladder.centred.show");
    return l ? l.getBoundingClientRect().bottom - stageEl.getBoundingClientRect().top : null;
  };
  // the road you can see between the prompt card (top) and the rig (bottom), in px from the stage's top
  let rigEl = null;
  function freeRoad() {
    const box = stageEl.getBoundingClientRect();
    const card = document.querySelector("#q-card:not(.hidden)")?.getBoundingClientRect();
    const rig = rigEl?.getBoundingClientRect();
    return { top: card && card.height ? card.bottom - box.top : null, bottom: rig && rig.height ? rig.top - box.top : null };
  }
  // the gear callout: just under the prompt card, in the road left of the tier ladder (never behind either)
  function placeCallout() {
    const { top: cardTop } = freeRoad();
    const lb = ladderBottom();
    const top = lb != null ? lb : cardTop;
    const ladder = lb != null ? null : rigEl?.querySelector(".rs-ladder.show"); // a centred ladder is above, not beside
    callout.style.top = top != null ? Math.round(top + 8) + "px" : "";
    // centred, unless that would run into the ladder (phones): then centred in the road left of it
    callout.style.right = "";
    calloutTier.style.fontSize = "";
    if (ladder) {
      const sb = stageEl.getBoundingClientRect(), lb = ladder.getBoundingClientRect();
      if (sb.left + sb.width / 2 + calloutTier.offsetWidth / 2 + 12 > lb.left) callout.style.right = Math.round(sb.right - lb.left + 6) + "px";
    }
    // a long tier name (VROOMILLION) on a narrow phone: smaller, so it never runs off the edge
    calloutTier.style.fontSize = "";
    const room = callout.clientWidth * 0.86, wide = calloutTier.offsetWidth;
    if (wide > room && room > 0) calloutTier.style.fontSize = Math.floor(parseFloat(getComputedStyle(calloutTier).fontSize) * room / wide) + "px";
  }

  const ORD = ["", "1ST GEAR", "2ND GEAR", "3RD GEAR", "4TH GEAR", "5TH GEAR"];
  let active = false, guard = 0;

  // tier: 1–5; metres: what the answer is worth; rig: the REV & SHIFT rig (already green);
  // launch(): start the car's real run; onGear(g): the car's own shift (sound, backfire); alive(): still this race
  async function play({ tier, answer, metres, rig, launch, onGear, alive = () => true }) {
    active = true; skipping = false;
    rigEl = rig?.el || null;
    const sc = scene();
    const calm = reduce();
    const kick = () => { if (!calm) pulse(stageEl, "rs-kick"); };
    armed = performance.now() + 250;
    addEventListener("pointerdown", onTap, true);
    // quitting mid-reveal ends it at once
    guard = setInterval(() => { if (!alive()) { skipping = true; wake?.(); } }, 200);
    layer.classList.add("on");
    fx.on = true; fx.sky = 0; startAmb();
    // the green light: a white flash, a punch-in and the letterbox bars
    pulse(flash, "go");
    stageEl.classList.add("rs-cine");
    if (!calm) stageEl.classList.add("rs-punch");
    await nap(650);
    stageEl.classList.remove("rs-punch");
    if (!alive()) return end();
    rig?.showLadder(true);
    rig?.setOdo(0);
    // the ladder: one row of numbers, centred at the top of the road where the prompt was
    placeLadder();
    launch?.();
    if (!calm) pulse(stageEl, "rs-rumble");
    streaks.style.opacity = calm ? "0" : "0.4";
    await nap(350);
    // one shift per tier: rarer answers get more gears
    let odo = 0;
    const tick = (to) => {
      const from = odo, t0 = performance.now(), ms = skipping ? 0 : 450;
      odo = to;
      const step = (now) => {
        const k = ms ? Math.min(1, (now - t0) / ms) : 1;
        rig?.setOdo(from + (to - from) * (1 - (1 - k) ** 3));
        if (k < 1 && active) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    for (let g = 1; g <= tier && alive(); g++) {
      const hex = TIER_HEX[g];
      rig?.shiftTo(g, g === tier);
      tick(metres * tiers[g].metres / tiers[tier].metres);
      if (g >= 3) { fx.sky = g; sc?.rare?.(g); }
      if (!skipping) {
        callout.style.setProperty("--c", hex);
        calloutGear.textContent = ORD[g];
        calloutTier.textContent = tiers[g].short;
        placeCallout();
        pulse(callout, "run");
        kick();
      }
      if (onGear) onGear(g); else sfx.shift?.();
      await nap(110);
      streaks.style.opacity = calm ? "0" : String(Math.min(1, 0.4 + g * 0.15));
      await nap(g === tier ? 820 : 680);
    }
    if (!alive()) return end();
    // the stamp: the sign drops in on its chains
    skipping = false;
    armed = performance.now() + 300;
    rig?.setOdo(metres);
    rig?.finalTier(tier);
    rig?.hideLadder();
    callout.classList.remove("run");
    streaks.style.opacity = "0";
    if (!calm) stageEl.classList.add("rs-freeze");
    showSign(tier, answer, metres);
    pulse(flash, "go");
    skipHint.classList.add("on");
    setTimeout(() => { if (!active) return; kick(); spark(TIER_HEX[tier], tier * 6); sfx.tier?.(tier); }, calm ? 0 : 420);
    if (tier === 5) {
      sc?.confetti?.();
      sfx.win?.();
      for (let i = 0; i < 4 && !skipping; i++) { spark(TIER_HEX[5], 16); await nap(360); }
    } else sfx.ding?.();
    if (alive()) await nap(tier >= 4 ? 3400 : 2800);
    end();
  }
  function end() {
    active = false;
    clearInterval(guard);
    removeEventListener("pointerdown", onTap, true);
    wake = null;
    sign.className = "rs-sign";
    rays.classList.remove("on");
    callout.classList.remove("run");
    streaks.style.opacity = "0";
    skipHint.classList.remove("on");
    layer.classList.remove("on");
    stageEl.classList.remove("rs-cine", "rs-punch", "rs-freeze");
    fx.on = false; fx.sky = 0;
  }

  return { play, end, get active() { return active; } };
}

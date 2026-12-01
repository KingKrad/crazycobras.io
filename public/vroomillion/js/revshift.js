// TACH DIVE's checking tach (makeRig): what happens between GO and the verdict. Your answer lifts off the
// input, arcs over and stamps onto a plate beside the tach, and the needle blips with the engine revs for as
// long as the check takes (at least two blips; one for an answer on our own list). Right = the needle lifts
// and the dive takes over (js/tachdive/dive.js, played by main.js's round reveal); wrong = the needle drops,
// two red flashes and a stall in black smoke, and the answer stays to fix. Only the show lives here: main.js
// (askAnswer) decides when, and pauses the clock.
// Motion: the needle is a spring, the face is drawn once (only the needle redraws), the DOM parts move with
// transform and opacity only, and with prefers-reduced-motion the needle is critically damped (no overshoot),
// nothing flies, shakes or puffs, and the rig just fades.
import { drawFace, drawNeedle } from "./tachdive/dive.js";
import { bandLabels } from "./tachdive/timing.js";
import { skinFor } from "./tachdive/skins.js";

const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const pulse = (node, cls) => { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const LABELS = bandLabels(false);
const NO_LIGHTS = [0, 0, 0, 0, 0, 0];

// TACH DIVE's checking tach (the rig): your answer on a plate beside the same gauge the reveal dives into.
// While it's checked the needle idles and blips with the engine revs; a right answer's green() hands over
// to the dive (js/tachdive/dive.js); a wrong one drops the needle, flashes red and stalls in smoke.
// sfx: audio.sfx; scene: () => the race scene now (rev, stall, calm);
// skin: () => the gauge's skin id (the mode)
export function makeRig(zone, { sfx = {}, scene = () => null, racer = 0, skin = () => "road" }) {
  const rig = el("div", "rs-rig");
  rig.setAttribute("aria-hidden", "true");
  const tach = el("div", "rs-tach");
  const cv = tach.appendChild(el("canvas"));
  const g = cv.getContext("2d");
  const plate = el("div", "rs-plate");
  const plateText = plate.appendChild(el("b", null, "—"));
  plate.append(el("div", "rs-gloss"), el("div", "rs-veil"));
  rig.append(tach, plate);
  zone.appendChild(rig);

  // the needle: v/vel on a spring towards `to`; red/ok are flash envelopes (a hit eases up fast, then fades)
  const st = { v: 0, vel: 0, to: 0.06, red: 0, redHit: 0, ok: 0, okHit: 0, puffs: [], raf: 0, last: 0, t: 0, on: false, calm: false, gear: "N" };
  // the gauge's face never changes while it's checked, so it's drawn once into this and only the needle is redrawn
  const face = document.createElement("canvas");
  const fg = face.getContext("2d");
  let faceKey = "";

  function spring(dt) {
    const k = 380, c = 2 * Math.sqrt(k) * (st.calm ? 1 : 0.55); // underdamped: a quick rise and a little overshoot
    for (let left = dt; left > 0; ) {
      const h = Math.min(left, 1 / 120);
      st.vel += (k * (st.to - st.v) - c * st.vel) * h;
      st.v += st.vel * h;
      left -= h;
    }
  }
  function draw(now) {
    st.raf = 0;
    if (!st.on) return;
    const dt = Math.min(0.05, (now - (st.last || now)) / 1000);
    st.last = now; st.t += dt;
    spring(dt);
    st.red += (st.redHit - st.red) * Math.min(1, dt * 25); st.redHit = Math.max(0, st.redHit - dt * 3.2);
    st.ok += (st.okHit - st.ok) * Math.min(1, dt * 25); st.okHit = Math.max(0, st.okHit - dt * 3.2);
    const w = tach.clientWidth || 80, h = tach.clientHeight || 80, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.42, sk = skinFor(skin());
    // idling: a faint engine tremble on the needle
    const tremble = !st.calm && st.to < 0.1 ? 0.004 * Math.sin(st.t * 31) : 0;
    const s = { skin: sk, labels: LABELS, lit: NO_LIGHTS, band: 0, v: clamp(st.v + tremble, 0, 1.05), gear: st.gear, plate: "", t: st.t, lite: true };
    if (sk.animated) drawFace(g, w / 2, h / 2, R, s); // a face that moves on its own (the film reel) can't be cached
    else {
      const key = `${cv.width}x${cv.height}|${skin()}|${st.gear}`;
      if (key !== faceKey) {
        faceKey = key; face.width = cv.width; face.height = cv.height;
        fg.setTransform(dpr, 0, 0, dpr, 0, 0); drawFace(fg, w / 2, h / 2, R, s);
      }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(face, 0, 0); g.restore();
    }
    drawNeedle(g, w / 2, h / 2, R, s);
    // a right answer: a green ring flares out; a wrong one: the dial flashes red
    if (st.ok > 0.01) { g.strokeStyle = `rgba(93,255,143,${0.9 * Math.min(1, st.ok)})`; g.lineWidth = R * 0.09 * st.ok; g.beginPath(); g.arc(w / 2, h / 2, R * (1.12 + 0.2 * (1 - st.ok)), 0, Math.PI * 2); g.stroke(); }
    if (st.red > 0.01) { g.fillStyle = `rgba(255,40,70,${0.55 * Math.min(1, st.red)})`; g.beginPath(); g.arc(w / 2, h / 2, R * 1.1, 0, Math.PI * 2); g.fill(); }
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

  // a short shake of the whole rig (a wrong answer); `translate` composes with the rig's own transform
  function shake() {
    if (reduce() || !rig.animate) return;
    const k = (x, offset) => ({ translate: `${x}px 0`, offset, easing: "ease-out" });
    rig.animate([k(0, 0), k(-6, 0.2), k(5, 0.42), k(-3, 0.64), k(1.5, 0.84), k(0, 1)], { duration: 320 });
  }

  // The answer lifts off the input, arcs over and lands on the plate, where it stamps. Returns true if it's flying
  // (then the plate text waits for it). It aims for where the rig will REST, so it lands true even while the rig slides in.
  function fly(me) {
    const input = zone.querySelector("input");
    if (!input || reduce() || !input.animate || !input.value.trim()) return false;
    const ir = input.getBoundingClientRect(), tr = plateText.getBoundingClientRect();
    if (!ir.width || !tr.width) return false;
    const ty = new DOMMatrix(getComputedStyle(rig).transform).m42 || 0;
    const cs = getComputedStyle(input);
    const f = el("div", "rs-flyer", input.value.slice(0, 22));
    Object.assign(f.style, { left: ir.left + 14 + "px", top: ir.top + ir.height / 2 + "px", fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, color: cs.color });
    document.body.append(f);
    input.classList.remove("rs-unlift");
    input.classList.add("rs-lifted");
    const dx = tr.left + tr.width / 2 - (ir.left + 14) - f.offsetWidth / 2;
    const dy = tr.top - ty + tr.height / 2 - (ir.top + ir.height / 2);
    // two eased legs (up and over, then down onto the plate) and a separate fade that only starts in the last
    // quarter; the plate stamps while the copy is still fading, so the same letters take over in the same place
    const DUR = 300;
    const pos = (k, lift) => `${dx * k}px ${dy * k - lift}px`;
    const move = f.animate([
      { translate: pos(0, 0), scale: "1", easing: "cubic-bezier(0.3, 0, 0.5, 1)" },
      { translate: pos(0.5, 20), scale: "1.08", offset: 0.5, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
      { translate: pos(1, 0), scale: "0.9" },
    ], { duration: DUR });
    f.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: DUR, easing: "linear" });
    let stamped = false, cleaned = false;
    const stampNow = () => {
      if (stamped) return;
      stamped = true;
      if (me !== run) return;
      plate.classList.remove("blank");
      pulse(plate, "stamp");
      sfx.lock?.();
    };
    const clean = () => {
      if (cleaned) return;
      cleaned = true;
      stampNow();
      f.remove();
      input.classList.remove("rs-lifted");
      input.classList.add("rs-unlift"); // the typed text fades back in rather than popping
      setTimeout(() => input.classList.remove("rs-unlift"), 450);
    };
    setTimeout(stampNow, DUR * 0.72);
    move.finished.then(clean, clean);
    setTimeout(clean, DUR + 150);
    return true;
  }

  function stage(text, hiddenText = false, quick = false) {
    const me = ++run;
    blips = 0; minBlips = quick ? 1 : 2;
    let stopWanted = false, release;
    blipDone = { stop: () => { stopWanted = true; }, done: new Promise((r) => { release = r; }) };
    const shown = hiddenText ? "• • • •" : String(text).toUpperCase().slice(0, 22);
    plateText.textContent = shown;
    plate.className = "rs-plate blank";
    st.calm = reduce();
    st.gear = "N"; st.to = 0.06; st.v = 0; st.vel = 0; st.red = st.redHit = st.ok = st.okHit = 0; st.puffs = [];
    rig.classList.add("show");
    startDraw();
    if (!(!hiddenText && fly(me))) { // nothing to fly (hidden text, reduced motion): it's just there
      plate.classList.remove("blank");
      if (!st.calm) pulse(plate, "stamp");
      sfx.lock?.();
    }
    (async () => {
      const fast = st.calm;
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

  // a right answer: a green ring flares, the plate gleams, the needle kicks up and settles, and the dive takes it from here
  async function green() {
    await settle();
    run++;
    sfx.go?.();
    pulse(plate, "good");
    st.okHit = 1;
    st.to = 0.34;
    setTimeout(() => { if (st.to === 0.34) st.to = 0.12; }, st.calm ? 0 : 140);
  }

  // a wrong answer: the needle twitches and falls, two red flashes (the rig shakes on the first), a stall in a puff of black smoke
  async function reject(who = racer) {
    await settle();
    run++;
    const fast = reduce();
    sfx.deny?.();
    st.to = 0.32; await wait(fast ? 0 : 110);
    st.to = 0;
    for (let k = 0; k < 2; k++) { st.redHit = 1; if (k === 0) shake(); await wait(fast ? 0 : 210); }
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
    setTimeout(() => { if (!rig.classList.contains("show")) { st.on = false; st.v = 0; st.vel = 0; } }, 250);
  }

  const tachRect = () => tach.getBoundingClientRect();
  return { stage, settle, green, reject, hide, tachRect, el: rig };
}

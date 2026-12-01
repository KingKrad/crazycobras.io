// TACH DIVE's checking tach (makeRig): what happens between GO and the verdict. Your answer flies onto a
// plate beside the tach, and the needle blips with the engine revs for as long as the check takes (at least
// two blips; one for an answer on our own list). Right = the needle lifts and the dive takes over
// (js/tachdive/dive.js, played by main.js's round reveal); wrong = the needle drops, two red flashes and a
// stall in black smoke, and the answer stays to fix. Only the show lives here: main.js (askAnswer) decides
// when, and pauses the clock.
import { drawGauge } from "./tachdive/dive.js";
import { bandLabels } from "./tachdive/timing.js";
import { skinFor } from "./tachdive/skins.js";

const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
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

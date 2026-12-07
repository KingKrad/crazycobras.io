// CAR DROPS: the reveal after a right answer. Three beats on the race stage:
//   1. HIDDEN: a face-down card slides up with the car's silhouette, and shakes
//   2. HINT: light bursts from behind it in the rarity colour (EPIC and LEGENDARY climb through the lower
//      colours first, so you don't know how far it goes until it stops)
//   3. FULL: the card turns over: the car, its name, its rarity, NEW or how many you have
// Rarer cards build up longer and burst bigger (cards.js CARD_RARITIES). A tap or any key jumps to the
// full card and ends it a moment later; a second tap ends it at once. Reduced motion: no movement, a short
// fade through the same beats. Only transforms and opacity animate (smooth on phones).

import { carSprite } from "../cars.js";
import { rarityById, revealTimeline, CARD_RARITIES } from "./cards.js";

const reduce = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// a copy of the car's pixel sprite, scale px per pixel
export function cardCanvas(car, scale = 5) {
  const src = carSprite(car);
  const cv = el("canvas", "cd-sprite");
  cv.width = src.width; cv.height = src.height;
  cv.getContext("2d").drawImage(src, 0, 0);
  cv.style.width = (src.width * scale) / (src.res || 1) + "px";
  cv.setAttribute("aria-hidden", "true");
  return cv;
}

// the card face (also used by the collection screen)
export function cardFace(car, { count = 0, isNew = false, scale = 5 } = {}) {
  const r = rarityById(car.rarity);
  const face = el("div", "cd-front r" + r.rank);
  face.append(el("div", "cd-rar", r.id), cardCanvas(car, scale), el("div", "cd-name", car.name),
    el("div", "cd-count" + (isNew ? " new" : ""), isNew ? "★ NEW CAR ★" : count > 1 ? `DUPLICATE · YOU HAVE ×${count}` : ""));
  return face;
}

// opts: { car, isNew, count, answer, metres, calm, alive, onHint, onFull }. Resolves when it's over.
export function playCardReveal(opts) {
  const car = opts.car;
  const r = rarityById(car.rarity);
  const calm = !!opts.calm || reduce();
  const tl = revealTimeline(r.id, { calm });
  const alive = opts.alive || (() => true);

  const root = el("div", `cd-reveal r${r.rank}${calm ? " calm" : ""}`);
  root.dataset.beat = "hidden";
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");
  root.style.setProperty("--cd-col", r.color);
  root.style.setProperty("--cd-glow", r.glow);
  root.style.setProperty("--cd-burst", String(r.burst));
  root.style.setProperty("--cd-hint-ms", Math.max(120, tl.full - tl.hint) + "ms");
  const burst = el("div", "cd-burst");
  const rays = el("div", "cd-rays");
  const sparks = el("div", "cd-sparks");
  if (!calm) for (let k = 0; k < 4 + r.rank * 3; k++) {
    const s = el("i");
    s.style.setProperty("--a", Math.round((360 / (4 + r.rank * 3)) * k + (k % 3) * 9) + "deg");
    s.style.setProperty("--d", (60 + ((k * 37) % 50)) * r.burst + "px");
    sparks.append(s);
  }
  const back = el("div", "cd-back");
  const sil = cardCanvas(car, 5);
  sil.classList.add("cd-sil");
  back.append(sil, el("span", "cd-q", "?"));
  const front = cardFace(car, { count: opts.count, isNew: opts.isNew });
  front.append(el("div", "cd-ans", `"${String(opts.answer || "").toUpperCase().slice(0, 28)}"${opts.metres ? " · " + opts.metres : ""}`));
  const card = el("div", "cd-card");
  const inner = el("div", "cd-inner");
  inner.append(back, front);
  card.append(inner);
  const hint = el("div", "cd-skip", "TAP TO SKIP");
  root.append(burst, rays, sparks, card, hint);
  document.body.append(root); // over the whole screen: the race stage is a short strip on a phone

  return new Promise((resolve) => {
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    let beat = 0, over = false;
    const toHint = () => {
      if (beat >= 1) return;
      beat = 1;
      root.dataset.beat = "hint";
      opts.onHint?.();
      // the glow climbs the colours up to this card's (each lower one a short flash on the way)
      const steps = calm ? [r] : CARD_RARITIES.filter((x) => x.rank <= r.rank);
      const gap = (tl.full - tl.hint) / steps.length;
      steps.forEach((s, k) => at(k * gap, () => { if (beat === 1) { root.style.setProperty("--cd-now", s.color); root.dataset.climb = String(s.rank); } }));
    };
    const toFull = () => {
      if (beat >= 2) return;
      toHint();
      beat = 2;
      root.style.setProperty("--cd-now", r.color);
      root.dataset.climb = String(r.rank);
      root.dataset.beat = "full";
      root.setAttribute("aria-label", `${r.id} car: ${car.name}${opts.isNew ? ", new" : ""}`);
      opts.onFull?.();
    };
    const end = () => {
      if (over) return;
      over = true;
      timers.forEach(clearTimeout);
      removeEventListener("pointerdown", onTap, true);
      removeEventListener("keydown", onKey, true);
      root.classList.add("out");
      setTimeout(() => root.remove(), calm ? 120 : 260); // flies off while the boost starts
      resolve();
    };
    const armed = performance.now() + 180; // the tap or key that sent the answer doesn't skip it
    const skip = () => {
      if (over || performance.now() < armed) return;
      if (beat < 2) { toFull(); timers.forEach(clearTimeout); timers.length = 0; at(calm ? 250 : 450, end); }
      else end();
    };
    function onTap(e) { if (!e.target.closest?.("button, a, input")) skip(); }
    function onKey(e) { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== "Tab") skip(); }
    addEventListener("pointerdown", onTap, true);
    addEventListener("keydown", onKey, true);
    // start from the next frame so the slide-up transition runs
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!over) root.classList.add("in"); }));
    at(tl.hint, () => (alive() ? toHint() : end()));
    at(tl.full, () => (alive() ? toFull() : end()));
    at(tl.end, end);
  });
}

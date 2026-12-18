// Motion helpers shared by app.js and charts.js. Levels:
//   'full' normal, 'fade' when the device asks for reduced motion (opacity only, short),
//   'off' with ?motion=off in the URL (everything instant; used by tests).
(function () {
  const seen = new Set();
  let active = 0; // running tweens

  const ease = {
    out: (t) => 1 - Math.pow(1 - t, 3),
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outCss: 'cubic-bezier(.2,.7,.2,1)',
    inOutCss: 'cubic-bezier(.65,0,.35,1)',
  };

  function level() {
    const search = (typeof location !== 'undefined' && location.search) || '';
    if (/[?&]motion=off\b/.test(search)) return 'off';
    if (typeof window === 'undefined' || !window.matchMedia) return 'off';
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'fade' : 'full';
  }

  const lerp = (a, b, t) => a + (b - a) * t;

  function once(key) {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }

  function enter(el, { delay = 0, rise = 8, duration = 320 } = {}) {
    const lv = level();
    if (lv === 'off' || !el || !el.animate) return null;
    if (lv === 'fade') {
      return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.min(duration, 160), delay, easing: 'ease-out', fill: 'backwards' });
    }
    const from = rise ? { opacity: 0, transform: `translateY(${rise}px)` } : { opacity: 0 };
    const to = rise ? { opacity: 1, transform: 'none' } : { opacity: 1 };
    return el.animate([from, to], { duration, delay, easing: ease.outCss, fill: 'backwards' });
  }

  function stagger(els, { start = 0, step = 120, rise = 8, duration = 320 } = {}) {
    return [...els].map((el, i) => enter(el, { delay: start + i * step, rise, duration })).filter(Boolean);
  }

  function tween(duration, onFrame, easing = ease.inOut) {
    if (level() !== 'full' || typeof requestAnimationFrame === 'undefined') {
      onFrame(1);
      return { cancel() {}, done: Promise.resolve() };
    }
    let stopped = false, resolve;
    const done = new Promise((r) => { resolve = r; });
    const end = () => { if (!stopped) { stopped = true; active--; resolve(); } };
    active++;
    const t0 = performance.now();
    const frame = (now) => {
      if (stopped) return;
      const p = Math.min(1, (now - t0) / duration);
      onFrame(p >= 1 ? 1 : easing(p));
      if (p >= 1) end(); else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return { cancel: end, done };
  }

  function settle() {
    return new Promise((res) => {
      const check = () => {
        const busy = (document.getAnimations ? document.getAnimations() : [])
          .some((a) => a.playState === 'running' || a.playState === 'pending');
        if (!busy && active === 0) res(); else setTimeout(check, 50);
      };
      check();
    });
  }

  const Motion = { level, ease, lerp, once, enter, stagger, tween, settle };
  if (typeof module !== 'undefined' && module.exports) module.exports = Motion;
  if (typeof window !== 'undefined') window.Motion = Motion;
})();

// Browser checks for the dashboard's animations. Usage: node econ-dashboard/test/motion.cjs [name-filter]
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const PORT = 8766;
const base = `http://localhost:${PORT}/`;
const filter = process.argv[2] || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

async function open(browser, hash, { width = 1240, height = 900, query = '', reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}${query}#${hash}`);
  await page.waitForFunction(() => /Data as of/.test(document.getElementById('asof').textContent), null, { timeout: 15000 });
  page.errors = errors;
  return { ctx, page };
}
const settle = (page) => page.evaluate(() => window.Motion.settle());
// a tab click changes the hash; the page re-renders a moment later
const heading = (page, text) => page.waitForFunction((t) => { const e = document.querySelector('#view h2'); return e && e.textContent === t; }, text, { timeout: 5000 });

// path data of the first Inflation chart after pressing its range buttons (by index) in order
async function rangePaths(browser, { clicks, query = '', width = 1240, resizeTo = 0, probe = null }) {
  const { ctx, page } = await open(browser, 'inflation', { query, width });
  await settle(page);
  const btns = page.locator('.chart').first().locator('.ranges button');
  const firstD = () => page.evaluate(() => document.querySelector('.chart svg path').getAttribute('d'));
  const start = await firstD();
  for (let i = 0; i < clicks.length; i++) {
    if (i) await sleep(50);
    await btns.nth(clicks[i]).click();
  }
  if (probe) { await sleep(150); probe.start = start; probe.mid = await firstD(); }
  if (resizeTo) { await sleep(150); await page.setViewportSize({ width: resizeTo, height: 900 }); await sleep(100); }
  await settle(page);
  await sleep(50);
  const out = await page.evaluate(() => {
    const c = document.querySelector('.chart');
    return { d: [...c.querySelectorAll('svg path')].map((p) => p.getAttribute('d')), pressed: [...c.querySelectorAll('.ranges button')].map((x) => x.getAttribute('aria-pressed')) };
  });
  await ctx.close();
  return [out.d, out.pressed];
}

const checks = {
  async 'motion.js loaded'(b) {
    let { ctx, page } = await open(b, 'overview');
    expect((await page.evaluate(() => typeof window.Motion.level)) === 'function', 'Motion.level missing');
    expect((await page.evaluate(() => window.Motion.level())) === 'full', 'level not full');
    await ctx.close();
    ({ ctx, page } = await open(b, 'overview', { query: '?motion=off' }));
    expect((await page.evaluate(() => window.Motion.level())) === 'off', 'level not off with ?motion=off');
    await ctx.close();
    ({ ctx, page } = await open(b, 'overview', { reduced: true }));
    expect((await page.evaluate(() => window.Motion.level())) === 'fade', 'level not fade with reduced motion');
    await ctx.close();
  },
  async 'tab fades up'(b) {
    const { ctx, page } = await open(b, 'overview');
    await settle(page);
    await page.click('#tabs a[data-route=jobs]');
    await heading(page, 'Jobs');
    const ok = await page.evaluate(() => {
      const view = document.getElementById('view');
      return document.getAnimations().some((a) => a.effect && a.effect.target && view.contains(a.effect.target) && a.effect.getKeyframes().some((k) => 'transform' in k));
    });
    expect(ok, 'no fade-up animation inside #view after a tab change');
    await ctx.close();
  },
  async 'same-route render is still'(b) {
    const { ctx, page } = await open(b, 'jobs');
    await settle(page);
    await page.evaluate(() => window.dispatchEvent(new HashChangeEvent('hashchange')));
    const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' || a.playState === 'pending').length);
    expect(n === 0, `${n} animations started by a same-route render`);
    await ctx.close();
  },
  async 'stage switch moves the pill only'(b) {
    const { ctx, page } = await open(b, 'inflation');
    await settle(page);
    await page.click('.seg button:has-text("Hints")');
    const r = await page.evaluate(() => {
      const anims = document.getAnimations().filter((a) => a.effect && a.effect.target);
      return {
        pill: anims.some((a) => a.effect.target.matches('.seg .pill')),
        text: anims.some((a) => !(a instanceof CSSTransition) && a.effect.target.matches('.seg button[aria-pressed=true]') && a.effect.getKeyframes().some((k) => 'color' in k)),
        chart: anims.some((a) => a.effect.target.closest('.chart')),
        focus: document.activeElement && document.activeElement.textContent,
      };
    });
    expect(r.pill, 'the stage pill did not animate');
    expect(r.text, 'the new stage button text does not change colour with the pill');
    expect(!r.chart, 'a chart animated on a stage switch');
    expect(r.focus === 'Hints', `focus is on "${r.focus}", not Hints`);
    await ctx.close();
  },
  async 'overview reveal once'(b) {
    const { ctx, page } = await open(b, 'overview');
    const delays = await page.evaluate(() => document.getAnimations()
      .filter((a) => a.effect && a.effect.target && a.effect.target.parentElement && a.effect.target.parentElement.matches('.chain'))
      .map((a) => a.effect.getTiming().delay).sort((x, y) => x - y));
    expect(delays.length >= 9, `only ${delays.length} chain items animated`);
    for (let i = 1; i < delays.length; i++) expect(Math.abs(delays[i] - delays[i - 1] - 120) <= 24, `chain stagger step ${delays[i] - delays[i - 1]} ms`);
    await page.click('#tabs a[data-route=jobs]');
    await settle(page);
    await page.click('#tabs a[data-route=overview]');
    await heading(page, 'How the pieces connect');
    const again = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest('.chain')).length);
    expect(again === 0, 'the chain reveal played a second time');
    await ctx.close();
  },
  async 'tab during reveal'(b) {
    const { ctx, page } = await open(b, 'overview');
    await sleep(100);
    await page.click('#tabs a[data-route=jobs]');
    await sleep(100);
    const h2 = await page.evaluate(() => document.querySelector('#view h2').textContent);
    expect(h2 === 'Jobs', `heading is "${h2}" 100 ms after clicking Jobs`);
    await settle(page);
    const hidden = await page.evaluate(() => [...document.querySelectorAll('#view *')]
      .filter((e) => !e.closest('.tip, .sr') && getComputedStyle(e).opacity !== '1').map((e) => e.className || e.tagName));
    expect(!hidden.length, `left see-through: ${hidden.slice(0, 5).join(', ')}`);
    await ctx.close();
  },
  async 'cards lift'(b) {
    const { ctx, page } = await open(b, 'overview');
    await settle(page);
    await page.hover('.card-jobs');
    await sleep(250);
    const t = await page.evaluate(() => getComputedStyle(document.querySelector('.card-jobs')).transform);
    expect(t !== 'none', 'card did not lift on hover');
    await ctx.close();
  },
  async 'lines draw in once'(b) {
    const { ctx, page } = await open(b, 'inflation');
    const dur = await page.waitForFunction(() => {
      const a = document.getAnimations().find((x) => x.effect && x.effect.target && x.effect.target.closest('.chart clipPath'));
      return a ? a.effect.getTiming().duration : false;
    }, null, { timeout: 2000 }).then((h) => h.jsonValue()).catch(() => 0);
    expect(dur >= 640 && dur <= 960, `chart reveal duration ${dur} ms`);
    await settle(page);
    await page.click('#tabs a[data-route=jobs]');
    await heading(page, 'Jobs');
    await settle(page);
    await page.click('#tabs a[data-route=inflation]');
    await heading(page, 'Inflation');
    await sleep(300);
    const n = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest('.chart')).length);
    expect(n === 0, `${n} chart animations on a second visit`);
    await ctx.close();
  },
  async 'line labels wait for the line'(b) {
    const { ctx, page } = await open(b, 'inflation');
    const inReveal = await page.evaluate(() => {
      const labels = [...document.querySelector('.chart svg').querySelectorAll('text')].filter((t) => /CPI|PCE/.test(t.textContent));
      return labels.length > 0 && labels.every((t) => t.closest('g[clip-path*="r)"]'));
    });
    expect(inReveal, 'line labels are not revealed with their lines');
    await ctx.close();
  },
  async 'waits until on screen'(b) {
    const { ctx, page } = await open(b, 'jobs', { width: 400, height: 600 });
    await sleep(1200);
    const scale = () => page.evaluate(() => getComputedStyle(document.querySelectorAll('.chart')[3].querySelector('clipPath[id$=r] rect')).transform);
    const before = await scale();
    expect(before !== 'none', 'the last chart revealed before it was on screen');
    await page.evaluate(() => document.querySelectorAll('.chart')[3].scrollIntoView());
    await sleep(100);
    await settle(page);
    const after = await scale();
    expect(after === 'none', `the last chart is not fully revealed after scrolling (${after})`);
    await ctx.close();
  },
  async 'range stretch ends static'(b) {
    for (const nth of [0, 2]) {
      const probe = {};
      const got = await rangePaths(b, { clicks: [nth], probe });
      expect(probe.mid !== probe.start && probe.mid !== got[0][0], `range button ${nth}: no in-between frame 150 ms into the stretch`);
      const want = await rangePaths(b, { clicks: [nth], query: '?motion=off' });
      expect(got.length && JSON.stringify(got) === JSON.stringify(want), `range button ${nth}: stretched chart differs from a static draw`);
    }
  },
  async 'double range click ends on last'(b) {
    const got = await rangePaths(b, { clicks: [0, 1] });
    const want = await rangePaths(b, { clicks: [1], query: '?motion=off' });
    expect(JSON.stringify(got) === JSON.stringify(want), 'two quick clicks did not end on the second range');
  },
  async 'resize mid-stretch ends static'(b) {
    const got = await rangePaths(b, { clicks: [0], resizeTo: 400 });
    const want = await rangePaths(b, { clicks: [0], query: '?motion=off', width: 400 });
    expect(JSON.stringify(got) === JSON.stringify(want), 'resizing during a stretch did not end on the static picture');
  },
  async 'tooltip fades'(b) {
    const { ctx, page } = await open(b, 'inflation');
    await settle(page);
    const box = await page.locator('.chart').first().locator('svg rect[fill=transparent]').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(250);
    const on = await page.evaluate(() => { const t = document.querySelector('.chart .tip'); const cs = getComputedStyle(t); return { tr: cs.transitionProperty, op: cs.opacity }; });
    expect(/opacity/.test(on.tr), `tooltip has no opacity transition (${on.tr})`);
    expect(on.op === '1', `tooltip opacity ${on.op} while hovering`);
    await page.mouse.move(2, 2);
    await sleep(250);
    const off = await page.evaluate(() => getComputedStyle(document.querySelector('.chart .tip')).opacity);
    expect(off === '0', `tooltip opacity ${off} after leaving`);
    await ctx.close();
  },
  async 'hint feedback'(b) {
    const { ctx, page } = await open(b, 'inflation');
    await settle(page);
    await page.click('.seg button:has-text("Hints")');
    await settle(page);
    await page.locator('fieldset').nth(0).locator('input[type=radio]').first().check();
    const r = await page.evaluate(() => {
      const anims = document.getAnimations().filter((a) => a.effect && a.effect.target);
      return {
        fb: anims.some((a) => a.effect.target.matches('fieldset [role=status]')),
        tint: anims.some((a) => a.effect.target.matches('fieldset label') && a.effect.getKeyframes().some((k) => 'backgroundColor' in k)),
      };
    });
    expect(r.fb, 'the answer feedback did not fade in');
    expect(r.tint, 'the picked answer got no tint');
    for (let i = 1; i < 3; i++) await page.locator('fieldset').nth(i).locator('input[type=radio]').first().check();
    await settle(page);
    await page.click('#tabs a[data-route=jobs]');
    await heading(page, 'Jobs');
    await settle(page);
    await page.click('#tabs a[data-route=inflation]');
    await heading(page, 'Inflation');
    const n = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest('fieldset, .guided-after')).length);
    expect(n === 0, `${n} animations when answers are shown again`);
    await ctx.close();
  },
  async 'explanation unfolds'(b) {
    const { ctx, page } = await open(b, 'inflation');
    await settle(page);
    await page.click('.seg button:has-text("Hints")');
    await settle(page);
    for (let i = 0; i < 3; i++) await page.locator('fieldset').nth(i).locator('input[type=radio]').first().check();
    const ok = await page.evaluate(() => document.getAnimations().some((a) => a.effect && a.effect.target && a.effect.target.matches('.guided-after') && a.effect.getKeyframes().some((k) => 'height' in k || 'clipPath' in k)));
    expect(ok, 'the explanation did not unfold');
    await settle(page);
    const inline = await page.evaluate(() => document.querySelector('.guided-after').style.height);
    expect(inline === '', `explanation left with a fixed height (${inline})`);
    await ctx.close();
  },
  async 'scorecard bars grow'(b) {
    const { ctx, page } = await open(b, 'scorecard');
    const n = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.matches('.track .bar') && /scaleX\(0\)/.test(String(a.effect.getKeyframes()[0].transform))).length);
    expect(n > 0, 'no scorecard bar grew');
    await settle(page);
    const left = await page.evaluate(() => [...document.querySelectorAll('.track .bar')].filter((e) => getComputedStyle(e).transform !== 'none').length);
    expect(left === 0, `${left} bars still transformed after settling`);
    await ctx.close();
  },
  async 'saved dims'(b) {
    const { ctx, page } = await open(b, 'jobs');
    await settle(page);
    await page.click('.seg button:has-text("Analyst")');
    await settle(page);
    await page.fill('#an-jobs-q1', 'Unemployment is close to normal.');
    await page.waitForFunction(() => /Saved|Kept until/.test(document.querySelector('.stage-body p.status').textContent), null, { timeout: 5000 });
    const dim = await page.waitForFunction(() => document.querySelector('.stage-body p.status').classList.contains('dim'), null, { timeout: 2600 }).then(() => true).catch(() => false);
    expect(dim, 'the save status did not dim within 2.5 s');
    await ctx.close();
  },
  async 'reduced motion: no chart blink on scroll'(b) {
    const { ctx, page } = await open(b, 'jobs', { width: 400, height: 600, reduced: true });
    await sleep(600);
    await page.evaluate(() => document.querySelectorAll('.chart')[3].scrollIntoView());
    await sleep(100);
    const n = await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest('.chart')).length);
    expect(n === 0, `${n} chart animations after scrolling with reduced motion`);
    await ctx.close();
  },
  async 'reduced motion is fades only'(b) {
    const ctx = await b.newContext({ viewport: { width: 1240, height: 900 }, reducedMotion: 'reduce' });
    await ctx.addInitScript(() => {
      window.__anims = [];
      const orig = Element.prototype.animate;
      Element.prototype.animate = function (kf, opts) {
        const props = new Set();
        for (const k of Array.isArray(kf) ? kf : [kf]) for (const p of Object.keys(k)) props.add(p);
        window.__anims.push({ props: [...props], duration: typeof opts === 'number' ? opts : (opts && opts.duration) || 0, cls: this.className && this.className.baseVal !== undefined ? this.className.baseVal : this.className });
        return orig.call(this, kf, opts);
      };
    });
    const page = await ctx.newPage();
    await page.goto(`${base}#overview`);
    await page.waitForFunction(() => /Data as of/.test(document.getElementById('asof').textContent), null, { timeout: 15000 });
    for (const r of ['start', 'growth', 'jobs', 'fed', 'recession', 'consumers', 'markets', 'scorecard', 'notebook', 'inflation']) {
      await page.click(`#tabs a[data-route=${r}]`);
      await page.waitForFunction((id) => document.querySelector(`#tabs a[data-route=${id}]`).getAttribute('aria-current') === 'page', r);
      await sleep(150);
    }
    await page.locator('.chart').first().locator('.ranges button').first().click();
    await page.click('.seg button:has-text("Hints")');
    await page.locator('fieldset').nth(0).locator('input[type=radio]').first().check();
    await sleep(300);
    const bad = await page.evaluate(() => window.__anims.filter((a) => a.props.some((p) => !['opacity', 'offset', 'easing', 'composite'].includes(p)) || a.duration > 160));
    expect(!bad.length, `not fades only: ${JSON.stringify(bad.slice(0, 3))}`);
    await ctx.close();
  },
  async 'screens'(b) {
    const shots = path.join(root, 'audits', 'screens');
    require('node:fs').mkdirSync(shots, { recursive: true });
    for (const w of [400, 1240]) {
      let { ctx, page } = await open(b, 'overview', { width: w });
      await sleep(500);
      await page.screenshot({ path: path.join(shots, `motion-overview-mid-${w}.png`) });
      await settle(page);
      await page.screenshot({ path: path.join(shots, `motion-overview-settled-${w}.png`) });
      await page.click('#tabs a[data-route=inflation]');
      await heading(page, 'Inflation');
      await sleep(400);
      await page.screenshot({ path: path.join(shots, `motion-inflation-draw-${w}.png`) });
      await settle(page);
      await page.locator('.chart').first().locator('.ranges button').nth(2).click();
      await sleep(200);
      await page.screenshot({ path: path.join(shots, `motion-inflation-stretch-${w}.png`) });
      await settle(page);
      await page.click('.seg button:has-text("Analyst")');
      await sleep(120);
      await page.screenshot({ path: path.join(shots, `motion-stage-slide-${w}.png`), clip: await page.locator('.seg').boundingBox() });
      await ctx.close();
    }
  },
};

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', path.join(root, 'site')], { stdio: 'ignore' });
  let browser;
  try {
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(base)).ok) break; } catch (e) { /* not up yet */ }
      await sleep(100);
    }
    browser = await chromium.launch();
    for (const [name, fn] of Object.entries(checks)) {
      if (filter && !name.includes(filter)) continue;
      try { await fn(browser); } catch (e) { failures.push(name); console.error(`FAIL: ${name}: ${e.message.split('\n')[0]}`); }
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  if (failures.length) process.exit(1);
  console.log('motion ok');
})();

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

async function open(browser, hash, { width = 1240, query = '', reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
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
        chart: anims.some((a) => a.effect.target.closest('.chart')),
        focus: document.activeElement && document.activeElement.textContent,
      };
    });
    expect(r.pill, 'the stage pill did not animate');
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

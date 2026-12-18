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

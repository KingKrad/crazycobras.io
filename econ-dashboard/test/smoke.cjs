// Browser smoke test. Usage: node econ-dashboard/test/smoke.cjs [route,route,...]
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const routes = (process.argv[2] || 'overview,inflation').split(',');
const PORT = 8765;
const base = `http://localhost:${PORT}/`;
const shots = path.join(root, 'audits', 'screens');
fs.mkdirSync(shots, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const fail = (m) => { failures.push(m); console.error('FAIL: ' + m); };

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', path.join(root, 'site')], { stdio: 'ignore' });
  let browser;
  try {
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(base)).ok) break; } catch (e) { /* not up yet */ }
      await sleep(100);
    }
    browser = await chromium.launch();
    for (const w of [400, 1240]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const u = m.location().url || '';
        if (u && (!u.startsWith(base) || u.endsWith('/favicon.ico'))) return; // third-party hosts (fonts) may be blocked in this sandbox
        errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

      for (const route of routes) {
        await page.goto(`${base}?motion=off#${route}`);
        await page.reload();
        await page.waitForFunction(() => /Data as of/.test(document.getElementById('asof').textContent), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        const tag = `${route}@${w}`;
        const n = (sel) => page.locator(sel).count();
        if (route === 'overview' && (await n('.node')) !== 5) fail(`${tag}: expected 5 .node`);
        if (['growth', 'jobs', 'inflation', 'fed', 'recession', 'consumers', 'markets'].includes(route) && (await n('.chart svg path, .chart svg rect')) < 1) fail(`${tag}: no chart marks`);
        if (route === 'inflation' && (await n('.chart svg path')) < 1) fail(`${tag}: no svg path`);
        if (route === 'scorecard' && (await page.locator('.sc-section').first().locator('.sc-row').count()) < 9) fail(`${tag}: fewer than 9 rows in the first scorecard section`);
        if (route === 'overview' && (await n('.card')) !== 7) fail(`${tag}: expected 7 topic cards`);
        if (route === 'notebook' && (await n('.seg')) !== 7) fail(`${tag}: expected 7 .seg controls, got ${await n('.seg')}`);
        if (route === 'start' && (await n('.primer-card')) !== 5) fail(`${tag}: expected 5 primer cards`);
        const over = await page.evaluate(() => {
          const out = [];
          for (const e of document.querySelectorAll('.panel, .chart, table, .node, .primer')) {
            if (e.closest('.primer') && e !== e.closest('.primer')) continue; // cards in the sideways scroller may sit off-screen
            const r = e.getBoundingClientRect();
            if (r.right > window.innerWidth + 1) out.push(e.className || e.tagName);
          }
          return out;
        });
        if (over.length) fail(`${tag}: horizontal overflow in ${over.join(', ')}`);
        await page.screenshot({ path: path.join(shots, `${route}-${w}.png`), fullPage: true });
      }

      if (w === 400 && routes.includes('inflation')) {
        // stages: Hints, Analyst, then the notebook keeps what was written (database is absent locally)
        await page.goto(`${base}?motion=off#inflation`);
        await page.reload();
        await page.waitForFunction(() => /Data as of/.test(document.getElementById('asof').textContent), null, { timeout: 15000 });
        await page.waitForSelector('.banner', { timeout: 15000 }); // no database locally
        await page.click('.seg button:has-text("Hints")');
        const fs = page.locator('fieldset');
        if ((await fs.count()) !== 3) fail(`hints: expected 3 questions, got ${await fs.count()}`);
        for (let i = 0; i < 3; i++) await fs.nth(i).locator('input[type=radio]').first().check();
        if ((await page.locator('text=Latest:').count()) !== 3) fail('hints: expected 3 Latest lines');
        if ((await page.locator('.guided-after h3').first().textContent()) !== 'The explanation') fail('hints: explanation not revealed');
        await page.click('.seg button:has-text("Analyst")');
        await page.fill('#an-inflation-q1', 'Core PCE is above the 2% target.');
        await page.waitForSelector('text=Kept until you close the page.', { timeout: 5000 }).catch(() => fail('analyst: no save status'));
        await page.evaluate(() => { location.hash = '#notebook'; });
        await page.waitForSelector('article.panel', { timeout: 5000 }).catch(() => fail('notebook: no saved answers'));
        if ((await page.locator('article.panel').count()) < 2) fail('notebook: expected hints and analyst entries');
        await page.screenshot({ path: path.join(shots, 'notebook-interaction-400.png'), fullPage: true });
      }
      if (errors.length) fail(`${w}px console errors: ${errors.join(' | ')}`);
      await ctx.close();
    }
  } catch (e) {
    fail('exception: ' + (e && e.stack || e));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  if (failures.length) process.exit(1);
  console.log('smoke ok');
})();

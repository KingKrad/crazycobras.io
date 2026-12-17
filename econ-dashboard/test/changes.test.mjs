import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const tool = new URL('../tools/changes.mjs', import.meta.url).pathname;
const summaryPath = new URL('../site/summary.json', import.meta.url).pathname;
const run = (prev) => {
  const r = spawnSync(process.execPath, [tool, prev, summaryPath], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};

test('first run (prev = none): prevWeekOf is null and recent series are listed as moved', () => {
  const c = run('none');
  assert.equal(c.prevWeekOf, null);
  assert.ok(c.moved.length > 0);
  assert.equal(c.moved[0].change, null);
  assert.ok(c.allowedNumbers.length > 100);
  assert.ok(c.allowedNumbers.includes(2026));
});

test('with a previous summary, a series whose latest date changed is moved, with the change rounded to 2 decimals', () => {
  const now = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const prev = JSON.parse(JSON.stringify(now));
  prev.weekOf = '2000-01-03';
  prev.last.UNRATE = { date: '2000-01-01', value: now.last.UNRATE.value + 0.1 };
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chg-')), 'prev.json');
  fs.writeFileSync(p, JSON.stringify(prev));
  const c = run(p);
  assert.equal(c.prevWeekOf, '2000-01-03');
  const un = c.moved.find((m) => m.id === 'UNRATE');
  assert.equal(un.change, -0.1);
  assert.equal(un.topic, 'jobs');
  // only 1 topic moved, so the other recent series are added as "held steady" (change 0)
  assert.ok(c.moved.filter((m) => m.id !== 'UNRATE').every((m) => m.change === 0));
  assert.ok(c.allowedByTopic.jobs.includes(0.1));
  assert.equal(c.sepChanged, false);
});

test('a changed projection value sets sepChanged', () => {
  const now = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const prev = JSON.parse(JSON.stringify(now));
  prev.last.FEDTARMD = { ...prev.last.FEDTARMD, value: prev.last.FEDTARMD.value + 0.5 };
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chg-')), 'prev.json');
  fs.writeFileSync(p, JSON.stringify(prev));
  assert.equal(run(p).sepChanged, true);
});

test('moved is sorted by topic order, then id', () => {
  const c = run('none');
  const order = ['growth', 'jobs', 'inflation', 'fed', 'recession', 'consumers', 'markets'];
  const keys = c.moved.map((m) => [order.indexOf(m.topic), m.id]);
  const sorted = keys.slice().sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  assert.deepEqual(keys, sorted);
});

test('a quiet week (nothing new since the previous summary) still lists the latest readings from at least 3 topics, with change 0', () => {
  const now = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chg-')), 'prev.json');
  fs.writeFileSync(p, JSON.stringify(now));
  const c = run(p);
  assert.ok(new Set(c.moved.map((m) => m.topic)).size >= 3);
  assert.ok(c.moved.every((m) => m.change === 0 && m.prev.date === m.now.date));
  assert.equal(c.prevWeekOf, now.weekOf);
});

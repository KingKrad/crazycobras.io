import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SERIES } from '../tools/series.mjs';

const read = (f) => JSON.parse(fs.readFileSync(new URL('../site/' + f, import.meta.url), 'utf8'));
const data = read('data.json');
const summary = read('summary.json');
const stored = SERIES.filter((s) => s.store !== false);
const days = (a, b) => (new Date(a) - new Date(b)) / 864e5;

test('every stored series exists with ascending finite points', () => {
  for (const s of stored) {
    const d = data.series[s.id];
    assert.ok(d, `${s.id} missing`);
    assert.ok(d.points.length >= 1, `${s.id} has no points`);
    for (let i = 0; i < d.points.length; i++) {
      assert.ok(Number.isFinite(d.points[i][1]), `${s.id} non-finite at ${i}`);
      if (i) assert.ok(d.points[i][0] > d.points[i - 1][0], `${s.id} not ascending at ${i}`);
    }
  }
});

test('non-projection, non-future series start in 2000 and are fresh', () => {
  for (const s of stored.filter((x) => !x.projection && !x.future)) {
    const d = data.series[s.id];
    assert.ok(d.points[0][0] >= '2000-01-01', `${s.id} starts ${d.points[0][0]}`);
    assert.ok(days(data.fetchedAt, d.last.date) <= 400, `${s.id} stale: ${d.last.date}`);
  }
});

test('last equals the final point of every series', () => {
  for (const s of stored) {
    const d = data.series[s.id], p = d.points[d.points.length - 1];
    assert.deepEqual([d.last.date, d.last.value], p, s.id);
  }
});

test('recessions since 2000 match USREC', () => {
  assert.deepEqual(data.recessions.slice(0, 3), [['2001-04-01', '2001-11-01'], ['2008-01-01', '2009-06-01'], ['2020-03-01', '2020-04-01']]);
});

test('scorecard 2019 rows and depth', () => {
  const row = (k) => data.scorecard[k].find((r) => r.year === 2019);
  assert.equal(row('fedfunds').forecast, 2.9);
  assert.equal(row('fedfunds').actual, 1.625);
  assert.equal(row('unemployment').forecast, 3.5);
  assert.ok(row('unemployment').actual >= 3.4 && row('unemployment').actual <= 3.8);
  assert.equal(row('pce').forecast, 1.9);
  assert.equal(row('gdp').forecast, 2.3);
  for (const k of ['fedfunds', 'unemployment', 'pce', 'gdp']) {
    assert.ok(data.scorecard[k].filter((r) => r.forecast !== null).length >= 9, k);
  }
});

test('gdpnowScore has 12 numeric rows', () => {
  assert.equal(data.gdpnowScore.length, 12);
  for (const r of data.gdpnowScore) {
    assert.ok(Number.isFinite(r.nowcast) && Number.isFinite(r.actual));
  }
});

test('PAYEMS shows the April 2020 job loss', () => {
  const p = data.series.PAYEMS.points.find((x) => x[0] === '2020-04-01');
  assert.ok(p && p[1] < -10000);
});

test('rawTail is kept only for yoy series', () => {
  assert.equal(data.series.CPIAUCSL.rawTail.length, 13);
  assert.equal(data.series.A191RL1Q225SBEA.rawTail, null);
});

test('summary.last matches data.series ids and values', () => {
  assert.deepEqual(Object.keys(summary.last).sort(), Object.keys(data.series).sort());
  for (const id of Object.keys(data.series)) assert.deepEqual(summary.last[id], data.series[id].last, id);
});

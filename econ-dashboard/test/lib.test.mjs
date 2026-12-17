import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../tools/lib.mjs';

test('parseCsv skips header and empty or "." cells, returns numbers ascending', () => {
  const csv = 'observation_date,X\n2020-01-01,1.5\n2020-02-01,\n2020-03-01,.\n2020-04-01,2\n';
  assert.deepEqual(L.parseCsv(csv), [['2020-01-01', 1.5], ['2020-04-01', 2]]);
});
test('parseCsv throws on non-csv bodies', () => {
  assert.throws(() => L.parseCsv('<html>nope</html>'), /not csv: /);
});
test('yoy matches the same month and day a year earlier and drops unmatched', () => {
  assert.deepEqual(L.yoy([['2024-01-01', 100], ['2025-01-01', 103]]), [['2025-01-01', 3]]);
});
test('diff gives month-to-month change rounded to 1 decimal', () => {
  assert.deepEqual(L.diff([['a', 10], ['b', 12.34]]), [['b', 2.3]]);
});
test('weekly keeps the last point of each Monday-start week', () => {
  assert.deepEqual(L.weekly([['2026-12-14', 1], ['2026-12-18', 2], ['2026-12-21', 3]]), [['2026-12-18', 2], ['2026-12-21', 3]]);
});
test('round, valueAt, mondayOf', () => {
  assert.equal(L.round(1.2349, 2), 1.23);
  const pts = [['2020-01-01', 1], ['2020-03-01', 3]];
  assert.equal(L.valueAt(pts, '2020-02-15'), 1);
  assert.equal(L.valueAt(pts, '2019-01-01'), null);
  assert.equal(L.mondayOf('2026-12-17'), '2026-12-14');
});

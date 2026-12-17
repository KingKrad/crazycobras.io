import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const checker = new URL('../tools/check-note.mjs', import.meta.url).pathname;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'note-test-'));
const changes = {
  weekOf: '2026-12-21', prevWeekOf: '2026-12-14',
  allowedNumbers: [4, 4.1, 0.1, 2026],
  allowedByTopic: { jobs: [4, 4.1, 0.1, 2026] },
};
const changesPath = path.join(tmp, 'changes.json');
fs.writeFileSync(changesPath, JSON.stringify(changes));

const base = () => ({
  weekOf: '2026-12-21', generatedAt: '2026-12-21T11:40:00Z',
  headline: 'Unemployment edged down this week',
  items: [
    { topic: 'jobs', mode: 'explain', text: 'Unemployment fell 0.1 to 4 in the last 3 months. Retail sales were not part of this report.' },
    { topic: 'jobs', mode: 'ask', text: 'Unemployment is 4. What does that say about hiring?' },
    { topic: 'jobs', mode: 'explain', text: 'The earlier reading was 4.1.' },
  ],
  question: { id: 'w-2026-12-21', topic: 'jobs', text: 'What does an unemployment rate of 4 tell you about hiring?' },
  feedback: null,
});
function run(note) {
  const f = path.join(tmp, 'note-' + Math.random().toString(36).slice(2) + '.json');
  fs.writeFileSync(f, JSON.stringify(note));
  return spawnSync(process.execPath, [checker, f, changesPath], { encoding: 'utf8' });
}

test('a valid note prints "note ok" and exits 0, and "retail" does not trip the "sell"-style whole-word bans', () => {
  const r = run(base());
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /note ok/);
});

test('stray number, em dash and exclamation mark are all reported and exit 1', () => {
  const n = base();
  n.items[0].text = 'Unemployment hit 7.3 — a big move!';
  const r = run(n);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /7\.3/);
  assert.match(r.stdout, /—/);
  assert.match(r.stdout, /!/);
});

test('banned words match whole words only, case-insensitively', () => {
  const n = base();
  n.items[0].text = 'You should BUY stocks.';
  const r = run(n);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /buy/i);
});

test('schema problems are reported: wrong weekOf, too few items, bad topic and mode', () => {
  const n = base();
  n.weekOf = '2026-12-28';
  n.question.id = 'w-2026-12-28';
  n.items = [{ topic: 'sports', mode: 'tell', text: 'Hi' }];
  const r = run(n);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /weekOf/);
  assert.match(r.stdout, /items/);
  assert.match(r.stdout, /topic/);
  assert.match(r.stdout, /mode/);
});

test('an item number must be near a value of that item\'s own topic', () => {
  const c = { ...changes, allowedNumbers: [4, 4.1, 0.1, 2026, 3.2], allowedByTopic: { jobs: [4, 4.1, 0.1, 2026], inflation: [3.2] } };
  const cp = path.join(tmp, 'changes2.json');
  fs.writeFileSync(cp, JSON.stringify(c));
  const n = base();
  n.items[0].text = 'Unemployment is 3.2.';
  const f = path.join(tmp, 'note-topic.json');
  fs.writeFileSync(f, JSON.stringify(n));
  const r = spawnSync(process.execPath, [checker, f, cp], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /3\.2/);
});

test('dates, thousands commas, counting phrases and "2% target" are not treated as stray numbers', () => {
  const n = base();
  n.items[0].text = 'On 2026-12-14 unemployment was 4.1, and over 3 months it fell 0.1 toward the 2% target, with 2,026 claims.';
  const r = run(n);
  assert.equal(r.status, 0, r.stdout);
});

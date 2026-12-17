// Usage: node econ-dashboard/tools/changes.mjs <prev-summary.json | none> econ-dashboard/site/summary.json > econ-dashboard/.cache/changes.json
import fs from 'node:fs';
import { TOPICS } from './series.mjs';
import { round } from './lib.mjs';

const [prevArg, nowArg] = process.argv.slice(2);
if (!prevArg || !nowArg) { console.error('usage: changes.mjs <prev-summary.json|none> <summary.json>'); process.exit(2); }
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const now = readJson(nowArg);
const prev = prevArg === 'none' ? null : readJson(prevArg);
const data = readJson(new URL('../site/data.json', import.meta.url));
const meta = data.series;
const DAY = 864e5;

const moved = [];
for (const [id, n] of Object.entries(now.last)) {
  const m = meta[id];
  if (!m) continue;
  const p = prev ? prev.last[id] || null : null;
  let isMoved;
  if (!prev) {
    // first run: only recent readings; forecasts and CBO dates in the future are not "news"
    isMoved = !m.projection && !m.future && (Date.parse(now.fetchedAt) - Date.parse(n.date + 'T00:00:00Z')) / DAY <= 35;
  } else isMoved = !p || p.date !== n.date;
  if (!isMoved) continue;
  moved.push({
    id, title: m.title, topic: m.topic, units: m.units,
    prev: p ? { date: p.date, value: p.value } : null,
    now: { date: n.date, value: n.value },
    change: p ? round(n.value - p.value, 2) : null,
  });
}
// A quiet week (or a run soon after the last one) can leave fewer than 3 topics with news, but the note needs 3 to 5 items.
// Then add the latest readings of the other recent series, with change 0, so the note can say they held steady.
if (new Set(moved.map((m) => m.topic)).size < 3) {
  const have = new Set(moved.map((m) => m.id));
  for (const [id, n] of Object.entries(now.last)) {
    const m = meta[id];
    if (!m || have.has(id) || m.projection || m.future) continue;
    if ((Date.parse(now.fetchedAt) - Date.parse(n.date + 'T00:00:00Z')) / DAY > 35) continue;
    const p = prev ? prev.last[id] : null;
    moved.push({
      id, title: m.title, topic: m.topic, units: m.units,
      prev: p ? { date: p.date, value: p.value } : null,
      now: { date: n.date, value: n.value },
      change: p ? round(n.value - p.value, 2) : null,
    });
  }
}
moved.sort((a, b) => TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

// The previous summary only has each series' latest reading, so a revised projection is seen when its latest point changes.
const sepChanged = !!prev && Object.entries(now.last).some(([id, n]) => {
  if (!meta[id]?.projection) return false;
  const p = prev.last[id];
  return !p || p.date !== n.date || p.value !== n.value;
});

function numbersFor(entries, units) {
  const out = new Set();
  const add = (v) => {
    if (v == null || !Number.isFinite(v)) return;
    for (const x of [v, Math.abs(v)]) for (const d of [0, 1, 2]) out.add(round(x, d));
  };
  for (const { values, u } of entries) {
    for (const v of values) {
      add(v);
      if (/thousands/.test(u)) out.add(round(Math.abs(v) * 1000, 0));
      if (Math.abs(v) >= 1000) { add(v / 1000); } // "181k" or "7.7 million"
    }
  }
  return out;
}
const years = Array.from({ length: 36 }, (_, i) => 2000 + i);

function build(filterTopic) {
  const entries = [];
  for (const [id, n] of Object.entries(now.last)) {
    const m = meta[id];
    if (!m || (filterTopic && m.topic !== filterTopic)) continue;
    const vals = [n.value];
    if (m.projection) vals.push(...m.points.map((p) => p[1]));
    entries.push({ values: vals, u: m.units });
  }
  for (const mv of moved) {
    if (filterTopic && mv.topic !== filterTopic) continue;
    entries.push({ values: [mv.now.value, mv.prev?.value, mv.change].filter((x) => x != null), u: mv.units });
  }
  const set = numbersFor(entries);
  for (const y of years) set.add(y);
  return [...set].sort((a, b) => a - b);
}

const out = {
  weekOf: now.weekOf,
  prevWeekOf: prev ? prev.weekOf : null,
  moved,
  sepChanged,
  allowedNumbers: build(null),
  allowedByTopic: Object.fromEntries(TOPICS.map((t) => [t, build(t)])),
};
process.stdout.write(JSON.stringify(out, null, 1) + '\n');

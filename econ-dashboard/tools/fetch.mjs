// Fetches FRED + ALFRED CSVs and writes site/data.json and site/summary.json.
// Run from the repo root: NODE_USE_ENV_PROXY=1 node econ-dashboard/tools/fetch.mjs
import fs from 'node:fs';
import { SERIES, SEP, START, FETCH_FROM } from './series.mjs';
import { parseCsv, yoy, diff, weekly, round, valueAt, mondayOf } from './lib.mjs';

if (process.env.HTTPS_PROXY && process.env.NODE_USE_ENV_PROXY !== '1') {
  console.log('run with NODE_USE_ENV_PROXY=1');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  const waits = [2000, 5000];
  let err;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return parseCsv(await r.text());
    } catch (e) {
      err = e;
      if (i < 2) await sleep(waits[i]);
    }
  }
  throw new Error(`${url}: ${err.message}`);
}

// pool of 4 concurrent requests
async function pool(jobs, n = 4) {
  const out = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < jobs.length) {
      const i = next++;
      out[i] = await jobs[i]();
    }
  }));
  return out;
}

const now = new Date();
const today = now.toISOString().slice(0, 10);
const thisYear = now.getUTCFullYear();
const fred = (id, projection) =>
  `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}` + (projection ? '' : `&cosd=${FETCH_FROM}`);

const vintageYears = [];
for (let y = 2016; y <= thisYear; y++) vintageYears.push(y);
const sepKeys = Object.keys(SEP);

const jobs = [
  ...SERIES.map((s) => () => get(fred(s.id, s.projection))),
  ...sepKeys.flatMap((k) => vintageYears.map((y) => () =>
    get(`https://alfred.stlouisfed.org/graph/alfredgraph.csv?id=${SEP[k]}&vintage_date=${y - 1}-12-31`))),
];

let results;
try {
  results = await pool(jobs);
} catch (e) {
  console.error('fetch failed: ' + e.message);
  process.exit(1);
}
const raw = Object.fromEntries(SERIES.map((s, i) => [s.id, results[i]]));
let vi = SERIES.length;
const vintages = {};
for (const k of sepKeys) for (const y of vintageYears) vintages[`${k}:${y}`] = results[vi++];

const formulaOf = (s) => {
  if (s.transform === 'yoy') {
    const p = s.freq === 'q' ? 'quarter' : 'month';
    return `(this ${p} ÷ same ${p} a year earlier − 1) × 100`;
  }
  if (s.transform === 'diff') return "this month's total jobs − last month's total jobs";
  if (s.freq === 'd') return 'value as published; daily readings thinned to the last one each week';
  return 'value as published';
};

const series = {};
for (const s of SERIES) {
  if (s.store === false) continue;
  const pts0 = raw[s.id];
  let pts = s.transform === 'yoy' ? yoy(pts0) : s.transform === 'diff' ? diff(pts0) : pts0;
  if (s.freq === 'd') pts = weekly(pts);
  if (!s.projection) pts = pts.filter((p) => p[0] >= START);
  const rawTail = s.transform === 'yoy' ? pts0.slice(s.freq === 'q' ? -5 : -13) : null;
  const last = pts[pts.length - 1];
  series[s.id] = {
    id: s.id, title: s.title, topic: s.topic, units: s.units, freq: s.freq, transform: s.transform,
    source: s.source, fredUrl: `https://fred.stlouisfed.org/series/${s.id}`,
    formula: formulaOf(s), projection: !!s.projection, future: !!s.future,
    last: { date: last[0], value: last[1] }, points: pts, rawTail,
  };
}

// ---- scorecard (uses RAW data, before transforms and thinning)
const at = (id, d) => { const p = raw[id].find((x) => x[0] === d); return p ? p[1] : null; };
const mean3 = (id, y) => {
  const v = ['10', '11', '12'].map((m) => at(id, `${y}-${m}-01`));
  return v.some((x) => x === null) ? null : (v[0] + v[1] + v[2]) / 3;
};
const actualOf = {
  fedfunds(y) {
    const u = at('DFEDTARU', `${y}-12-31`), l = at('DFEDTARL', `${y}-12-31`);
    return u === null || l === null ? null : round((u + l) / 2, 3);
  },
  unemployment(y) { const m = mean3('UNRATE', y); return m === null ? null : round(m, 2); },
  pce(y) {
    const a = mean3('PCEPI', y), b = mean3('PCEPI', y - 1);
    return a === null || b === null ? null : round((a / b - 1) * 100, 2);
  },
  gdp(y) {
    const a = at('GDPC1', `${y}-10-01`), b = at('GDPC1', `${y - 1}-10-01`);
    return a === null || b === null ? null : round((a / b - 1) * 100, 2);
  },
};
const scorecard = {};
for (const k of sepKeys) {
  scorecard[k] = vintageYears.map((y) => ({
    year: y,
    madeIn: `Dec ${y - 1}`,
    forecast: valueAt(vintages[`${k}:${y}`].filter((p) => p[0] === `${y}-01-01`), `${y}-01-01`),
    actual: actualOf[k](y),
  }));
}

// ---- GDPNow score
const quarterLabel = (d) => `${d.slice(0, 4)}-Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1}`;
const actualQ = new Map(raw.A191RL1Q225SBEA);
const gdpnowScore = raw.GDPNOW.filter((p) => actualQ.has(p[0]))
  .map((p) => ({ quarter: quarterLabel(p[0]), nowcast: round(p[1], 2), actual: actualQ.get(p[0]) }))
  .slice(-12);

// ---- recessions
const recessions = [];
let startM = null, prevM = null;
for (const [d, v] of raw.USREC.filter((p) => p[0] >= START)) {
  if (v === 1 && startM === null) startM = d;
  if (v !== 1 && startM !== null) { recessions.push([startM, prevM]); startM = null; }
  prevM = d;
}
if (startM !== null) recessions.push([startM, prevM]);
const usrecLast = raw.USREC[raw.USREC.length - 1][0];

const fetchedAt = now.toISOString();
const weekOf = mondayOf(today);
const data = { fetchedAt, weekOf, usrecLast, recessions, series, scorecard, gdpnowScore };
const summary = { fetchedAt, weekOf, last: Object.fromEntries(Object.entries(series).map(([id, s]) => [id, s.last])) };

const dir = new URL('../site/', import.meta.url);
function writeAtomic(name, text) {
  const f = new URL(name, dir), tmp = new URL(name + '.tmp', dir);
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, f);
  return Buffer.byteLength(text);
}
const bytes = writeAtomic('data.json', JSON.stringify(data));
writeAtomic('summary.json', JSON.stringify(summary, null, 2) + '\n');
console.log(`ok ${Object.keys(series).length} series, ${bytes} bytes, fetched ${fetchedAt}`);

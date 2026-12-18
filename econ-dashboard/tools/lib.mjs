// Pure helpers (no network).
export function round(x, n) { return Math.round(x * 10 ** n) / 10 ** n; }

export function parseCsv(text) {
  const lines = text.split(/\r?\n/);
  if (!lines[0].startsWith('observation_date,')) throw new Error('not csv: ' + text.slice(0, 60));
  const out = [];
  for (const line of lines.slice(1)) {
    if (!line) continue;
    const i = line.indexOf(',');
    const d = line.slice(0, i), cell = line.slice(i + 1).trim();
    if (cell === '' || cell === '.') continue;
    const v = Number(cell);
    if (Number.isFinite(v)) out.push([d, v]);
  }
  return out;
}

export function yoy(points) {
  const m = new Map(points);
  const out = [];
  for (const [d, v] of points) {
    const prev = m.get(`${+d.slice(0, 4) - 1}${d.slice(4)}`);
    if (prev !== undefined && prev !== 0) out.push([d, round((v / prev - 1) * 100, 2)]);
  }
  return out;
}

export function diff(points) {
  const out = [];
  for (let i = 1; i < points.length; i++) out.push([points[i][0], round(points[i][1] - points[i - 1][1], 1)]);
  return out;
}

export function mondayOf(date) {
  const t = new Date(date + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

export function weekly(points) {
  const m = new Map();
  for (const [d, v] of points) m.set(mondayOf(d), [d, v]); // later points in the same week overwrite earlier ones
  return [...m.values()];
}

export function valueAt(points, date) {
  let r = null;
  for (const p of points) { if (p[0] <= date) r = p[1]; else break; }
  return r;
}

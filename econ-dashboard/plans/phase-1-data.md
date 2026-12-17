# Phase 1: Data pipeline (ends in: `site/data.json` + `site/summary.json` built from live FRED, `node --test econ-dashboard/test/` passes)

Context, guardrails and Stop Report format: `econ-dashboard/PLAN.md`. All paths below are relative to `/home/user/crazycobras.io`.

**Step 1.1: Create folders and ignore file**
- Do: `mkdir -p econ-dashboard/{tools,test,site,audits}`; write `econ-dashboard/.gitignore` containing three lines: `.cache/`, `audits/screens/` and `artifact.json`.
- Verify: `ls econ-dashboard` → `PLAN.md audits plans site test tools` (plus `.gitignore` with `ls -a`).

**Step 1.2: Write the series list**
- Where: `econ-dashboard/tools/series.mjs`
- Do: write exactly this (it is the single source of truth for what is fetched):
```js
export const START = '2000-01-01';
export const FETCH_FROM = '1998-01-01'; // two extra years so year-over-year works from 2000
export const TOPICS = ['growth','jobs','inflation','fed','recession','consumers','markets'];
const BEA='U.S. Bureau of Economic Analysis', BLS='U.S. Bureau of Labor Statistics', FRB='Federal Reserve Board',
  FOMC='Federal Open Market Committee (Summary of Economic Projections)';
// freq: d daily, w weekly, m monthly, q quarterly, a annual. transform: level | yoy | diff.
// store:false = fetched for calculations only. projection:true = forecast series, never trimmed, no FETCH_FROM.
export const SERIES = [
  {id:'A191RL1Q225SBEA',topic:'growth',title:'Real GDP growth',units:'% annualized',freq:'q',transform:'level',source:BEA},
  {id:'GDPNOW',topic:'growth',title:'GDPNow estimate',units:'% annualized',freq:'q',transform:'level',source:'Federal Reserve Bank of Atlanta'},
  {id:'INDPRO',topic:'growth',title:'Industrial production',units:'% vs a year ago',freq:'m',transform:'yoy',source:FRB},
  {id:'GDPC1',topic:'growth',title:'Real GDP',units:'billions of chained 2017 dollars',freq:'q',transform:'level',source:BEA,store:false},
  {id:'GDPC1MD',topic:'growth',title:'Fed projection: GDP growth',units:'% Q4 over Q4',freq:'a',transform:'level',source:FOMC,projection:true},
  {id:'UNRATE',topic:'jobs',title:'Unemployment rate',units:'%',freq:'m',transform:'level',source:BLS},
  {id:'PAYEMS',topic:'jobs',title:'Jobs added per month',units:'thousands of jobs',freq:'m',transform:'diff',source:BLS},
  {id:'ICSA',topic:'jobs',title:'Initial jobless claims',units:'claims per week',freq:'w',transform:'level',source:'U.S. Employment and Training Administration'},
  {id:'JTSJOL',topic:'jobs',title:'Job openings',units:'thousands',freq:'m',transform:'level',source:BLS},
  {id:'NROU',topic:'jobs',title:'CBO natural rate of unemployment',units:'%',freq:'q',transform:'level',source:'U.S. Congressional Budget Office',future:true},
  {id:'UNRATEMD',topic:'jobs',title:'Fed projection: unemployment',units:'% Q4 average',freq:'a',transform:'level',source:FOMC,projection:true},
  {id:'CPIAUCSL',topic:'inflation',title:'CPI inflation',units:'% vs a year ago',freq:'m',transform:'yoy',source:BLS},
  {id:'CPILFESL',topic:'inflation',title:'Core CPI inflation',units:'% vs a year ago',freq:'m',transform:'yoy',source:BLS},
  {id:'PCEPI',topic:'inflation',title:'PCE inflation',units:'% vs a year ago',freq:'m',transform:'yoy',source:BEA},
  {id:'PCEPILFE',topic:'inflation',title:'Core PCE inflation',units:'% vs a year ago',freq:'m',transform:'yoy',source:BEA},
  {id:'EXPINF1YR',topic:'inflation',title:'Expected inflation, next 12 months',units:'%',freq:'m',transform:'level',source:'Federal Reserve Bank of Cleveland'},
  {id:'T10YIE',topic:'inflation',title:'10-year breakeven inflation',units:'%',freq:'d',transform:'level',source:'Federal Reserve Bank of St. Louis'},
  {id:'PCECTPIMD',topic:'inflation',title:'Fed projection: PCE inflation',units:'% Q4 over Q4',freq:'a',transform:'level',source:FOMC,projection:true},
  {id:'DFF',topic:'fed',title:'Federal funds rate',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'DFEDTARU',topic:'fed',title:'Fed target range, top',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'DFEDTARL',topic:'fed',title:'Fed target range, bottom',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'FEDTARMD',topic:'fed',title:'Fed projection: policy rate',units:'% at year end',freq:'a',transform:'level',source:FOMC,projection:true},
  {id:'DGS2',topic:'fed',title:'2-year Treasury yield',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'DGS10',topic:'fed',title:'10-year Treasury yield',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'MORTGAGE30US',topic:'fed',title:'30-year mortgage rate',units:'%',freq:'w',transform:'level',source:'Freddie Mac'},
  {id:'T10Y3M',topic:'recession',title:'Yield curve: 10-year minus 3-month',units:'percentage points',freq:'d',transform:'level',source:'Federal Reserve Bank of St. Louis'},
  {id:'T10Y2Y',topic:'recession',title:'Yield curve: 10-year minus 2-year',units:'percentage points',freq:'d',transform:'level',source:'Federal Reserve Bank of St. Louis'},
  {id:'SAHMREALTIME',topic:'recession',title:'Sahm rule indicator',units:'percentage points',freq:'m',transform:'level',source:'Claudia Sahm, via FRED'},
  {id:'RECPROUSM156N',topic:'recession',title:'Recession probability (model)',units:'%',freq:'m',transform:'level',source:'Marcelle Chauvet and Jeremy Piger'},
  {id:'USREC',topic:'recession',title:'NBER recession months',units:'1 = recession',freq:'m',transform:'level',source:'NBER, via FRED',store:false},
  {id:'CES0500000003',topic:'consumers',title:'Average hourly earnings growth',units:'% vs a year ago',freq:'m',transform:'yoy',source:BLS},
  {id:'RSAFS',topic:'consumers',title:'Retail sales growth',units:'% vs a year ago',freq:'m',transform:'yoy',source:'U.S. Census Bureau'},
  {id:'UMCSENT',topic:'consumers',title:'Consumer sentiment',units:'index, 1966 Q1 = 100',freq:'m',transform:'level',source:'University of Michigan'},
  {id:'HOUST',topic:'consumers',title:'Housing starts',units:'thousands of homes, annual rate',freq:'m',transform:'level',source:'U.S. Census Bureau'},
  {id:'SP500',topic:'markets',title:'S&P 500',units:'index',freq:'d',transform:'level',source:'S&P Dow Jones Indices'},
  {id:'VIXCLS',topic:'markets',title:'VIX volatility index',units:'index',freq:'d',transform:'level',source:'Cboe'},
  {id:'BAMLH0A0HYM2',topic:'markets',title:'High-yield bond spread',units:'percentage points',freq:'d',transform:'level',source:'ICE Data Indices'},
];
export const SEP = {fedfunds:'FEDTARMD', unemployment:'UNRATEMD', pce:'PCECTPIMD', gdp:'GDPC1MD'};
```
- Verify: `node -e 'import("./econ-dashboard/tools/series.mjs").then(m=>console.log(m.SERIES.length, m.TOPICS.length))'` → `37 7`.

**Step 1.3: Write the helpers**
- Where: `econ-dashboard/tools/lib.mjs`
- Do: export these pure functions (no network):
  - `parseCsv(text)` → `[[date, number], ...]` ascending. Skip the header line, skip rows whose value cell is empty or `.`, `Number()` the value. Throw `Error('not csv: ' + text.slice(0,60))` if the header does not start with `observation_date,`.
  - `yoy(points)` → for each `[d,v]`, find the point dated exactly one year earlier (same month and day: `${+d.slice(0,4)-1}${d.slice(4)}`); output `[d, round((v/prev-1)*100, 2)]`; drop points with no match.
  - `diff(points)` → `[d_i, round(v_i - v_{i-1}, 1)]` for i ≥ 1.
  - `weekly(points)` → keep the last point of each Monday-starting week:
```js
export function weekly(points){
  const m = new Map();
  for (const [d,v] of points){
    const t = new Date(d+'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay()+6)%7));
    m.set(t.toISOString().slice(0,10), [d,v]); // later points in the same week overwrite earlier ones
  }
  return [...m.values()];
}
```
  - `round(x, n)` → `Math.round(x*10**n)/10**n`.
  - `valueAt(points, date)` → value of the last point with `p[0] <= date`, or `null`.
  - `mondayOf(date)` → `YYYY-MM-DD` of the Monday of that UTC week (same arithmetic as `weekly`).
- Verify: `node -e 'import("./econ-dashboard/tools/lib.mjs").then(L=>{console.log(JSON.stringify(L.yoy([["2024-01-01",100],["2025-01-01",103]])), JSON.stringify(L.weekly([["2026-12-14",1],["2026-12-18",2],["2026-12-21",3]])), L.mondayOf("2026-12-17"))})'` → `[["2025-01-01",3]] [["2026-12-18",2],["2026-12-21",3]] 2026-12-14`.

**Step 1.4: Write the fetcher**
- Requires: 1.2, 1.3
- Where: `econ-dashboard/tools/fetch.mjs` (run from repo root as `NODE_USE_ENV_PROXY=1 node econ-dashboard/tools/fetch.mjs`)
- Do:
  1. If `process.env.HTTPS_PROXY` is set and `process.env.NODE_USE_ENV_PROXY !== '1'`, print `run with NODE_USE_ENV_PROXY=1` and `process.exit(1)`.
  2. `get(url)`: `fetch(url, {signal: AbortSignal.timeout(60000)})`, up to 3 tries with 2 s then 5 s waits; throw after the third failure; then `parseCsv` the body.
  3. Run all requests through a pool of 4 concurrent requests.
  4. Series URL: `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}` plus `&cosd=${FETCH_FROM}` unless `projection`.
  5. For each series: raw points → transform (`yoy`/`diff`/none) → if `freq==='d'` apply `weekly` → trim to `date >= START` unless `projection` → store. `future:true` series keep dates after today (no end trim; no series is end-trimmed).
  6. ALFRED vintages: for each key in `SEP` and each year `Y` from 2016 to the current UTC year: `https://alfred.stlouisfed.org/graph/alfredgraph.csv?id=${SEP[key]}&vintage_date=${Y-1}-12-31`; forecast = value at `${Y}-01-01`, else `null`. (`parseCsv` works: the header is `observation_date,FEDTARMD_20181231`.)
  7. **Scorecard actuals use RAW data before any transform or thinning** (weekly thinning would move 31 Dec into January):
     - fedfunds: raw DFEDTARU and DFEDTARL; actual = `(U+L)/2` from the points dated exactly `${Y}-12-31`, else `null`; round 3.
     - unemployment: mean of raw UNRATE for `${Y}-10-01`, `-11-01`, `-12-01`; `null` if any is missing; round 2.
     - pce: `(mean PCEPI Oct–Dec Y / mean PCEPI Oct–Dec Y-1 − 1) × 100`; `null` if any of the 6 is missing; round 2.
     - gdp: `(GDPC1 at ${Y}-10-01 / GDPC1 at ${Y-1}-10-01 − 1) × 100`; `null` if missing; round 2.
  8. GDPNow score: for every raw GDPNOW point whose date also exists in raw A191RL1Q225SBEA, `{quarter: "2026-Q3" style label from the date, nowcast: round(v,2), actual}`; keep the last 12.
  9. Recessions: from raw USREC points dated ≥ START, list `[firstMonth, lastMonth]` of each run of 1s. Also record `usrecLast` = date of the last USREC point.
  10. `rawTail`: for `yoy` series, the last 13 raw points (monthly) or last 5 (quarterly), before transform.
  11. `formula` text per series: yoy monthly `"(this month ÷ same month a year earlier − 1) × 100"`, yoy quarterly the same with "quarter", diff `"this month's total jobs − last month's total jobs"`, level with freq d `"value as published; daily readings thinned to the last one each week"`, other level `"value as published"`.
  12. Write `econ-dashboard/site/data.json` (compact, no indentation) and `econ-dashboard/site/summary.json` (2-space indent), each to a `.tmp` file first and then `fs.renameSync`, so a failed run never leaves half a file. If any request failed after 3 tries, write nothing and exit 1 with the failing URL.
  13. Print one line: `ok <n> series, <bytes> bytes, fetched <ISO>`.
- Output schema (load-bearing; the page and tests read exactly this):
```json
{
  "fetchedAt": "2026-12-17T12:00:00.000Z",
  "weekOf": "2026-12-14",
  "usrecLast": "2026-11-01",
  "recessions": [["2001-04-01","2001-11-01"]],
  "series": {
    "UNRATE": {"id":"UNRATE","title":"Unemployment rate","topic":"jobs","units":"%","freq":"m","transform":"level",
      "source":"U.S. Bureau of Labor Statistics","fredUrl":"https://fred.stlouisfed.org/series/UNRATE",
      "formula":"value as published","projection":false,
      "last":{"date":"2026-11-01","value":4.0},"points":[["2000-01-01",4.0]],"rawTail":null}
  },
  "scorecard": {"fedfunds":[{"year":2019,"madeIn":"Dec 2018","forecast":2.9,"actual":1.625}],
                "unemployment":[], "pce":[], "gdp":[]},
  "gdpnowScore": [{"quarter":"2026-Q2","nowcast":2.41,"actual":3.8}]
}
```
  `summary.json`: `{"fetchedAt", "weekOf", "last": {"<id>": {"date","value"}}}` for every stored series. `weekOf` = `mondayOf(today UTC)`.
- Verify: `NODE_USE_ENV_PROXY=1 node econ-dashboard/tools/fetch.mjs` → `ok 35 series, <bytes> bytes, ...` with bytes < 1500000 (35 = 37 minus the two `store:false`).

**Step 1.5: Write the data tests**
- Requires: 1.4
- Where: `econ-dashboard/test/data.test.mjs` (`node:test` + `node:assert/strict`, reads `../site/data.json` and `../site/summary.json` via `new URL(..., import.meta.url)`; no network)
- Do: one `test()` per bullet:
  - Every `SERIES` entry without `store:false` is in `data.series`, has ≥ 1 point, points strictly ascending by date, every value a finite number.
  - Every non-projection, non-`future` series has first date ≥ `2000-01-01` and `last.date` within 400 days of `fetchedAt`.
  - `last` equals the final element of `points` for every series.
  - `recessions.slice(0,3)` deep-equals `[["2001-04-01","2001-11-01"],["2008-01-01","2009-06-01"],["2020-03-01","2020-04-01"]]`.
  - Scorecard 2019 rows: fedfunds forecast `2.9`, actual `1.625`; unemployment forecast `3.5`, actual between 3.4 and 3.8; pce forecast `1.9`; gdp forecast `2.3`. Each of the 4 lists has ≥ 9 rows with a non-null forecast.
  - `gdpnowScore.length === 12`, every row has numeric `nowcast` and `actual`.
  - PAYEMS value at `2020-04-01` < −10000 (the COVID job loss, in thousands).
  - CPIAUCSL `rawTail.length === 13`; A191RL1Q225SBEA `rawTail === null`.
  - `summary.last` has exactly the same ids as `data.series`, with equal `last` values.
- Verify: `node --test econ-dashboard/test/` → all tests pass, `fail 0`.

**Step 1.6: Spot-check against FRED by hand**
- Do: `node -e` one-liner that prints `data.series.CPIAUCSL.last`, the first and last `rawTail` entries, and `(last/first−1)*100`.
- Verify: the computed value equals `CPIAUCSL.last.value` to 2 decimals.

**Checkpoint 1:** tests pass; `site/data.json` < 1.5 MB. Commit only `econ-dashboard/` (including PLAN.md and plans/):
```bash
git add econ-dashboard && git commit -m "econ-dashboard: FRED data pipeline and tests"
```
then `git push -u origin main`.

// Database API used here (from describe_capabilities, contract 0.2.111):
//   const db = await claude.use("db")           // null when this view cannot run it
//   db.doc("progress/state").get()  -> snapshot { exists (boolean), data() (frozen) }
//   db.doc(path).set(obj)           -> writes the whole document
//   db.collection("answers").get()  -> snapshot { docs: [snapshot, ...] }
// Rules (declared): progress and answers are owner-only. Answer documents are keyed here by their own
// fields (kind, topic, weekOf), so nothing depends on a snapshot id property.
{
  const TOPIC_NAMES = {
    growth: 'Growth', jobs: 'Jobs', inflation: 'Inflation', fed: 'The Fed and rates',
    recession: 'Recession signals', consumers: 'Consumers and housing', markets: 'Markets',
  };
  const ROUTES = [
    { id: 'overview', name: 'Overview' },
    { id: 'start', name: 'Start here' },
    ...Object.entries(TOPIC_NAMES).map(([id, name]) => ({ id, name })),
    { id: 'scorecard', name: 'Scorecard' },
    { id: 'notebook', name: 'Notebook' },
  ];
  const STAGES = ['Guided', 'Hints', 'Analyst'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAY = 864e5;
  const MAX_DOC = 20000;

  function h(tag, attrs, text, parent) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const $ = (id) => document.getElementById(id);
  const monYear = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const monDayYear = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}`;
  const dateByFreq = (d, f) => (f === 'd' || f === 'w' ? monDayYear(d) : monYear(d));
  const sign = (n, dec = 1) => `${n > 0.00001 ? '+' : n < -0.00001 ? '−' : ''}${Math.abs(n).toFixed(dec)}`;
  const mondayMinus7 = (d) => new Date(Date.parse(d + 'T00:00:00Z') - 7 * DAY).toISOString().slice(0, 10);

  // ---- data helpers (window.fmt and window.valueAt come from charts.js)
  const ser = (id) => window.DATA.series[id];
  const Yr = () => +window.DATA.fetchedAt.slice(0, 4);
  window.L = (id) => ser(id).last.value;
  window.D = (id) => ser(id).last.date;
  window.A = (id, days) => window.valueAt(ser(id).points, new Date(Date.parse(window.D(id) + 'T00:00:00Z') - days * DAY).toISOString().slice(0, 10));
  window.P = (id, year) => {
    const p = ser(id).points.find((x) => x[0] === `${year}-01-01`);
    return p ? p[1] : null;
  };
  window.arrow = (now, before, eps = 0.1) => (now - before > eps ? '▲' : now - before < -eps ? '▼' : '▬');
  const unitTail = (u) => (u.startsWith('%') ? u.slice(1) : ' ' + u);
  const fmtU = (v, u) => window.fmt(v, u) + unitTail(u);
  const text = (v) => (typeof v === 'function' ? v() : v);

  // ---- learner state (in memory; saved to the database when it is available)
  let db = null;
  let dbMode = 'loading'; // loading | ready | none
  let progress = { topics: {}, updatedAt: null };
  let answers = {}; // key -> data
  const drafts = {}; // fieldId -> unsaved text
  const dirty = new Set(); // paths written before the database answered
  const queue = new Map(); // path -> promise chain (one write at a time per document)
  const lastSaved = new Map(); // path -> JSON of the last value written
  let note = null;

  const ansKey = (d) => (d.kind === 'weekly' ? `w-${d.weekOf}` : d.kind === 'analyst' ? `a-${d.topic}-${d.weekOf}` : d.kind === 'hints' ? `h-${d.topic}-${d.weekOf}` : null);
  const topicState = (id) => progress.topics[id] || { stage: 1, streak: 0, lastWeek: null };

  function persist(path, data) {
    const json = JSON.stringify(data);
    if (json.length > MAX_DOC) return Promise.resolve('toolong');
    if (lastSaved.get(path) === json) return Promise.resolve('saved');
    if (dbMode !== 'ready') { if (dbMode === 'loading') dirty.add(path); return Promise.resolve('memory'); }
    const prev = queue.get(path) || Promise.resolve();
    const p = prev.then(() => db.doc(path).set(data)).then(() => { lastSaved.set(path, json); return 'saved'; });
    queue.set(path, p.catch(() => {}));
    return p.catch(() => 'error');
  }
  function saveAnswer(key, data) {
    answers[key] = data;
    return persist('answers/' + key, data);
  }
  function saveProgress() {
    progress.updatedAt = new Date().toISOString();
    return persist('progress/state', progress);
  }
  function markStatus(el, saved) {
    clearTimeout(el._dim);
    el.classList.remove('dim');
    el.classList.toggle('lit', saved);
    if (!saved) return;
    window.Motion.enter(el, { rise: 0, duration: 200 });
    el._dim = setTimeout(() => { el.classList.remove('lit'); el.classList.add('dim'); }, 2000);
  }
  const segFor = (id) => [...document.querySelectorAll('.seg')].find((g) => g.getAttribute('aria-label') === `${TOPIC_NAMES[id]} stage`);
  const spot = (b) => b && { left: b.offsetLeft, top: b.offsetTop, width: b.offsetWidth, height: b.offsetHeight };
  function setStage(id, stage) {
    const cur = topicState(id);
    if (cur.stage === stage) return;
    const from = spot(segFor(id)?.querySelector('[aria-pressed=true]'));
    progress.topics[id] = { ...cur, stage };
    saveProgress();
    render();
    // keep keyboard focus on the stage control the person just used
    const group = segFor(id);
    group?.querySelector('[aria-pressed=true]')?.focus();
    if (group) slidePill(group, from);
    const body = document.querySelector('#view .stage-body');
    if (body) window.Motion.enter(body);
  }
  // the dark highlight glides from the old stage button to the new one, then hands back to the button's own style
  function slidePill(seg, from) {
    const M = window.Motion;
    const btn = seg.querySelector('[aria-pressed=true]');
    if (!from || !btn || M.level() !== 'full') return;
    const to = spot(btn);
    const pill = h('span', { class: 'pill', 'aria-hidden': 'true' }, null, seg);
    Object.assign(pill.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
    seg.classList.add('sliding');
    const a = pill.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`, width: `${from.width}px` },
      { transform: 'none', width: `${to.width}px` },
    ], { duration: 320, easing: M.ease.outCss });
    // text colours follow the pill: the new choice lightens as it arrives, the old one darkens as it leaves
    const plain = [...seg.querySelectorAll('button')].find((b) => b !== btn);
    const ink = getComputedStyle(plain || seg).color, light = getComputedStyle(btn).color;
    const old = [...seg.querySelectorAll('button')].find((b) => b.offsetLeft === from.left && b.offsetTop === from.top);
    btn.animate([{ color: ink }, { color: light }], { duration: 320, easing: M.ease.outCss });
    if (old && old !== btn) old.animate([{ color: light }, { color: ink }], { duration: 320, easing: M.ease.outCss });
    const done = () => { pill.remove(); seg.classList.remove('sliding'); };
    a.onfinish = done;
    a.oncancel = done;
  }

  async function connectDb() {
    let timer;
    const timeout = new Promise((res) => { timer = setTimeout(() => res('timeout'), 10000); });
    let got = null;
    try {
      got = await Promise.race([Promise.resolve(window.claude?.use?.("db")), timeout]);
    } catch (e) { got = null; }
    clearTimeout(timer);
    if (!got || got === 'timeout') {
      dbMode = 'none';
      banner("Progress isn't saving in this view. Your answers last until you close the page.");
      return;
    }
    try {
      const snap = await got.doc('progress/state').get();
      const col = await got.collection('answers').get();
      db = got;
      if (snap.exists) {
        const d = snap.data();
        const loaded = { topics: { ...(d.topics || {}) }, updatedAt: d.updatedAt || null };
        progress = { topics: { ...loaded.topics, ...progress.topics }, updatedAt: loaded.updatedAt };
        lastSaved.set('progress/state', JSON.stringify(loaded));
      }
      for (const doc of col.docs) {
        const d = doc.data();
        const k = ansKey(d);
        if (k) { if (!answers[k]) answers[k] = { ...d }; lastSaved.set('answers/' + k, JSON.stringify(d)); }
      }
      dbMode = 'ready';
      const pending = [...dirty];
      dirty.clear();
      for (const path of pending) {
        persist(path, path === 'progress/state' ? progress : answers[path.slice('answers/'.length)]);
      }
      render();
    } catch (e) {
      dbMode = 'none';
      banner("Progress isn't saving in this view. Your answers last until you close the page.");
    }
  }

  // ---- boot
  async function start(saved) {
    Object.assign(drafts, (saved && saved.drafts) || {});
    const asof = $('asof');
    asof.textContent = 'Loading the latest data…';
    const view = $('view');
    try {
      const [dataRes, noteRes] = await Promise.all([
        fetch('data.json', { cache: 'no-store' }),
        fetch('note.json', { cache: 'no-store' }).catch(() => null),
      ]);
      if (!dataRes.ok) throw new Error('data.json ' + dataRes.status);
      window.DATA = await dataRes.json();
      note = noteRes && noteRes.ok ? await noteRes.json().catch(() => null) : null;
    } catch (e) {
      const msg = "Couldn't load the data file. Reload the page to try again.";
      asof.textContent = msg;
      view.textContent = '';
      const p = h('div', { class: 'panel' }, null, view);
      h('p', null, msg, p);
      h('button', { type: 'button', class: 'btn' }, 'Reload', p).addEventListener('click', () => location.reload());
      return;
    }
    const fetched = window.DATA.fetchedAt;
    asof.textContent = `Data as of ${monDayYear(fetched.slice(0, 10))} · FRED, Federal Reserve Bank of St. Louis`;
    const age = Math.floor((Date.now() - Date.parse(fetched)) / DAY);
    if (age > 9) banner(`This data is ${age} days old. The weekly refresh may have failed.`);
    buildTabs();
    window.addEventListener('hashchange', render);
    render();
    connectDb();
  }

  function banner(msg) {
    const b = h('div', { class: 'banner', role: 'status' }, msg);
    $('top').after(b);
    return b;
  }

  // ---- router
  const currentId = () => {
    const id = location.hash.slice(1);
    return ROUTES.some((r) => r.id === id) ? id : 'overview';
  };
  function buildTabs() {
    const nav = $('tabs');
    nav.textContent = '';
    const row = h('div', { class: 'tabs-row' }, null, nav);
    for (const r of ROUTES) h('a', { href: '#' + r.id, 'data-route': r.id }, r.name, row);
  }
  let lastRoute = null;
  function render() {
    const id = currentId();
    const changed = id !== lastRoute;
    lastRoute = id;
    const route = ROUTES.find((r) => r.id === id);
    const view = $('view');
    view.textContent = '';
    for (const a of document.querySelectorAll('#tabs a')) {
      if (a.dataset.route === id) {
        a.setAttribute('aria-current', 'page');
        a.scrollIntoView({ inline: 'center', block: 'nearest' });
      } else a.removeAttribute('aria-current');
    }
    document.title = `${route.name} · Economy learning dashboard`;
    const topic = (window.TOPICS || []).find((t) => t.id === id);
    let heading;
    if (id === 'overview') heading = renderOverview(view);
    else if (id === 'start') heading = renderStart(view);
    else if (id === 'scorecard') heading = renderScorecard(view);
    else if (id === 'notebook') heading = renderNotebook(view);
    else heading = renderTopic(view, topic);
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    if (!changed) return;
    if (id === 'overview' && window.Motion.once('overview')) revealOverview(view);
    else window.Motion.enter(view);
    if (id === 'scorecard') growBars(view);
  }

  function growBars(view) {
    const M = window.Motion;
    if (M.level() !== 'full') return;
    for (const sec of view.querySelectorAll('.sc-section')) {
      sec.querySelectorAll('.sc-row').forEach((row, i) => {
        for (const b of row.querySelectorAll('.track .bar')) {
          b.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 600, delay: Math.min(300, i * 30), easing: M.ease.outCss, fill: 'backwards' });
        }
      });
    }
  }

  // first Overview visit: the chain boxes and arrows, then the weekly note, then the rest
  function revealOverview(view) {
    const M = window.Motion;
    const chain = view.querySelector('.chain');
    const story = [...chain.children, view.querySelector('.ret')].filter(Boolean);
    M.enter(view.querySelector('h2'));
    M.stagger(story, { step: 120 });
    let t = story.length * 120;
    const note = view.querySelector('.note');
    if (note) {
      M.enter(note, { delay: t, rise: 0 });
      const items = [...note.querySelectorAll(':scope > h2, li, :scope > p:not(.qtext)')];
      M.stagger(items, { start: t, step: 90 });
      t += items.length * 90;
      for (const e of note.querySelectorAll('.qtext, textarea, [role=status], .btn')) M.enter(e, { delay: t });
      t += 90;
    }
    let after = false;
    for (const e of view.children) {
      if (after) M.enter(e, { delay: t });
      if (e === note) after = true;
    }
  }

  // ---- overview
  const CHAIN = [
    { id: 'DFF', name: 'Fed policy rate', route: 'fed' },
    { id: 'MORTGAGE30US', name: 'Mortgage rate', route: 'fed' },
    { id: 'RSAFS', name: 'Retail sales', route: 'consumers' },
    { id: 'UNRATE', name: 'Unemployment', route: 'jobs' },
    { id: 'PCEPILFE', name: 'Core inflation', route: 'inflation' },
  ];
  const CAPTIONS = [
    'Higher policy rates push loan rates up',
    'Pricier loans cool spending',
    'Less spending means less hiring',
    'A cooler job market eases price pressure',
  ];
  const CARDS = [
    { topic: 'growth', label: 'Real GDP growth', val: () => window.fmt(window.L('A191RL1Q225SBEA'), '% annualized') },
    { topic: 'jobs', label: 'Unemployment rate', val: () => window.fmt(window.L('UNRATE'), '%') },
    { topic: 'inflation', label: 'Core PCE inflation', val: () => window.fmt(window.L('PCEPILFE'), '%') },
    { topic: 'fed', label: 'Fed funds rate', val: () => window.fmt(window.L('DFF'), '%') },
    { topic: 'recession', label: 'Yield curve, 10-year minus 3-month', val: () => `${sign(window.L('T10Y3M'), 2)} points` },
    { topic: 'consumers', label: 'Wage growth minus price growth', val: () => {
      const gap = window.L('CES0500000003') - window.valueAt(ser('CPIAUCSL').points, window.D('CES0500000003'));
      return `${sign(gap, 1)} points`;
    } },
    { topic: 'markets', label: 'VIX volatility index', val: () => window.fmt(window.L('VIXCLS'), 'index') },
  ];

  function renderOverview(view) {
    const h2 = h('h2', null, 'How the pieces connect', view);
    const chain = h('div', { class: 'chain' }, null, view);
    CHAIN.forEach((n, i) => {
      const s = ser(n.id);
      const a = h('a', { class: 'node', href: '#' + n.route }, null, chain);
      h('span', { class: 'name' }, n.name, a);
      h('span', { class: 'big accent' }, window.fmt(s.last.value, s.units), a);
      h('span', { class: 'muted' }, `as of ${monYear(s.last.date)}`, a);
      const before = window.A(n.id, 91);
      const row = h('span', { class: 'muted' }, null, a);
      if (before != null) {
        h('span', { 'aria-hidden': 'true' }, window.arrow(s.last.value, before), row);
        row.append(' vs 3 months ago');
        const dir = s.last.value - before > 0.1 ? 'up' : s.last.value - before < -0.1 ? 'down' : 'unchanged';
        h('span', { class: 'sr' }, dir === 'unchanged' ? `, about the same as ${window.fmt(before, s.units)}` : `, ${dir} from ${window.fmt(before, s.units)}`, row);
      }
      if (i < CHAIN.length - 1) {
        const l = h('div', { class: 'link' }, null, chain);
        h('span', { class: 'ar', 'aria-hidden': 'true' }, '→', l);
        h('span', null, CAPTIONS[i], l);
      }
    });
    h('div', { class: 'ret' }, '…and the Fed watches jobs and inflation to set the next rate.', view);

    renderNote(view);

    h('h2', { class: 'sub' }, 'The seven topics', view);
    const grid = h('div', { class: 'cards' }, null, view);
    for (const c of CARDS) {
      const a = h('a', { class: `card card-${c.topic}`, href: '#' + c.topic }, null, grid);
      h('span', { class: 'name' }, TOPIC_NAMES[c.topic], a);
      h('span', { class: 'big' }, c.val(), a);
      h('span', { class: 'muted' }, c.label, a);
      h('span', { class: 'badge' }, STAGES[topicState(c.topic).stage - 1], a);
    }
    return h2;
  }

  function renderNote(view) {
    const box = h('section', { class: 'panel note' }, null, view);
    if (!note) {
      h('p', null, 'The first weekly note arrives after the next refresh.', box);
      return;
    }
    h('h2', { class: 'sub' }, note.headline, box);
    const ul = h('ul', { class: 'plain' }, null, box);
    for (const it of note.items) {
      const li = h('li', null, null, ul);
      const t = TOPIC_NAMES[it.topic];
      if (t) { h('a', { href: '#' + it.topic }, t, li); li.append(': '); }
      li.append(it.text);
      if (it.mode === 'ask') { li.append(' '); h('span', { class: 'muted' }, 'Your turn', li); }
    }
    const q = note.question;
    h('p', { class: 'qtext' }, q.text, box);
    const key = `w-${note.weekOf}`;
    const saved = answers[key];
    const ta = h('textarea', { id: 'weekly-answer', maxlength: '4000', 'aria-label': 'Your answer to this week’s question' }, null, box);
    ta.value = drafts['weekly-answer'] ?? (saved ? saved.text : '');
    const status = h('span', { class: 'muted', role: 'status' }, '', box);
    ta.addEventListener('input', () => { drafts['weekly-answer'] = ta.value; });
    const btn = h('button', { type: 'button', class: 'btn' }, 'Save my answer', box);
    btn.addEventListener('click', async () => {
      const data = { kind: 'weekly', topic: q.topic, weekOf: note.weekOf, prompt: q.text, text: ta.value, at: new Date().toISOString() };
      status.textContent = 'Saving…';
      const r = await saveAnswer(key, data);
      if (r === 'saved') { delete drafts['weekly-answer']; status.textContent = ' Saved'; }
      else if (r === 'memory') { delete drafts['weekly-answer']; status.textContent = ' Kept until you close the page.'; }
      else if (r === 'toolong') status.textContent = ' Too long to save.';
      else status.textContent = ' Not saved. Try again.';
      markStatus(status, r === 'saved' || r === 'memory');
    });
    if (note.feedback && note.feedback.text) {
      const fb = h('div', { class: 'feedback' }, null, box);
      h('h3', null, 'On your last answer', fb);
      h('p', null, note.feedback.text, fb);
    }
  }

  // ---- start here
  function renderStart(view) {
    const h2 = h('h2', null, 'Start here', view);
    h('p', { class: 'lede' }, 'Five ideas that make every chart easier to read.', view);
    const wrap = h('div', { class: 'primer-wrap' }, null, view);
    const row = h('div', { class: 'primer', tabindex: '0', role: 'region', 'aria-label': 'Five ideas, scroll sideways' }, null, wrap);
    window.PRIMER.forEach((c, i) => {
      const card = h('article', { class: 'panel primer-card' }, null, row);
      h('p', { class: 'muted' }, `${i + 1} of ${window.PRIMER.length}`, card);
      h('h3', null, c.title, card);
      h('p', null, text(c.body), card);
    });
    const step = () => (row.querySelector('.primer-card')?.getBoundingClientRect().width || 300) + 12;
    const go = (dir) => row.scrollBy({ left: dir * step(), behavior: window.Motion.level() === 'full' ? 'smooth' : 'auto' });
    const nav = h('div', { class: 'primer-nav' }, null, wrap);
    h('button', { type: 'button', class: 'btn plain' }, 'Previous', nav).addEventListener('click', () => go(-1));
    h('button', { type: 'button', class: 'btn plain' }, 'Next', nav).addEventListener('click', () => go(1));
    row.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });
    h('p', null, 'Then pick a topic. Start every topic at Guided; switch to Hints once the charts make sense.', view);
    return h2;
  }

  // ---- topic
  function renderTopic(view, topic) {
    const h2 = h('h2', null, topic.name, view);
    h('p', { class: 'lede' }, topic.lede, view);
    const st = topicState(topic.id).stage;
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': `${topic.name} stage` }, null, view);
    STAGES.forEach((label, i) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(st === i + 1) }, label, seg);
      b.addEventListener('click', () => setStage(topic.id, i + 1));
    });
    topicCharts(view, topic);
    topicForecasts(view, topic);
    const body = h('div', { class: 'stage-body' }, null, view);
    if (st === 1) {
      topicGuided(body, topic);
      h('p', { class: 'connects' }, topic.connects, body);
      renderDoIt(body, topic);
    } else if (st === 2) renderHints(body, topic);
    else renderAnalyst(body, topic);
    return h2;
  }

  function topicCharts(view, topic) {
    for (const c of topic.charts) {
      const box = h('div', null, null, view);
      view.appendChild(box);
      window.drawChart(box, { ...c, enter: window.Motion.once('chart:' + c.id) });
    }
  }

  function topicForecasts(view, topic) {
    h('h3', null, topic.forecastsTitle || 'Official projections and market expectations', view);
    const rows = topic.forecasts().filter((r) => r.text != null || r.value != null);
    if (rows.length) {
      const t = h('table', { class: 'forecasts' }, null, view);
      for (const r of rows) {
        const tr = h('tr', null, null, h('tbody', null, null, t));
        h('th', { scope: 'row' }, r.label, tr);
        h('td', null, r.text != null ? r.text : fmtU(r.value, r.units), tr);
      }
    }
    if (topic.forecastsNote) h('p', null, topic.forecastsNote, view);
    if (topic.disclaimer) h('p', { class: 'muted' }, topic.disclaimer, view);
  }

  function topicGuided(view, topic) {
    const keys = ['whatIs', 'why', 'read', 'forecasts'];
    topic.headings.forEach((head, i) => {
      h('h3', null, head, view);
      h('p', null, text(topic.guided[keys[i]]), view);
    });
  }

  function renderDoIt(view, topic) {
    const box = h('section', { class: 'panel doit' }, null, view);
    h('h3', null, 'Do it yourself', box);
    h('p', null, 'Every number here comes from FRED. Open a series, find the same date and check the arithmetic.', box);
    const ul = h('ul', null, null, box);
    const seen = new Set();
    for (const c of topic.charts) for (const sp of c.series) {
      if (seen.has(sp.id)) continue;
      seen.add(sp.id);
      const m = ser(sp.id);
      const li = h('li', null, null, ul);
      h('strong', null, m.title, li);
      const meta = h('div', { class: 'muted' }, null, li);
      meta.append(`Source: ${m.source} · FRED series `);
      h('a', { href: m.fredUrl }, m.id, meta);
      h('div', { class: 'muted' }, `How it is worked out: ${m.formula}`, li);
    }
  }

  // ---- stage 2: hints
  function latestLine(q) {
    const m = ser(q.latest);
    if (m.projection) {
      const y = Yr() + 1;
      return `Latest: ${fmtU(window.P(q.latest, y), m.units)} (projection for ${y})`;
    }
    return `Latest: ${fmtU(m.last.value, m.units)} (${dateByFreq(m.last.date, m.freq)})`;
  }

  // a fresh answer: feedback fades in; the picked option briefly shows green or red (not with reduced motion)
  function flash(fb, lab, right) {
    const M = window.Motion;
    M.enter(fb);
    if (M.level() !== 'full') return;
    lab.classList.add(right ? 'tint-ok' : 'tint-bad');
    const from = getComputedStyle(lab).backgroundColor;
    lab.classList.remove('tint-ok', 'tint-bad');
    lab.animate([{ backgroundColor: from }, { backgroundColor: 'transparent' }], { duration: 1000, easing: 'ease-out' });
  }

  function renderHints(view, topic) {
    const weekOf = window.DATA.weekOf;
    const key = `h-${topic.id}-${weekOf}`;
    const qs = topic.questions.filter((q) => !(q.skip && q.skip()));
    const saved = answers[key];
    const picks = saved ? saved.picks.slice() : new Array(qs.length).fill(null);
    const guidedBox = h('div', { class: 'guided-after' }, null, view);
    const switchBox = h('div', null, null, view);

    const unfold = () => {
      const M = window.Motion;
      if (M.level() !== 'full') { M.enter(guidedBox, { rise: 0 }); return; }
      const h = guidedBox.scrollHeight;
      guidedBox.style.overflow = 'hidden';
      const a = guidedBox.animate([{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: 320, easing: M.ease.outCss });
      const done = () => { guidedBox.style.overflow = ''; };
      a.onfinish = done;
      a.oncancel = done;
    };
    const reveal = () => {
      guidedBox.textContent = '';
      h('h3', null, 'The explanation', guidedBox);
      topicGuided(guidedBox, topic);
      h('p', { class: 'connects' }, topic.connects, guidedBox);
      renderDoIt(guidedBox, topic);
    };
    const offer = () => {
      switchBox.textContent = '';
      const ts = topicState(topic.id);
      if (ts.streak >= 3 && ts.stage < 3) {
        h('button', { type: 'button', class: 'btn' }, 'Three weeks in a row at full marks. Switch to Analyst?', switchBox)
          .addEventListener('click', () => setStage(topic.id, 3));
      }
    };

    h('h3', null, 'Answer first, then read', view);
    if (saved) h('p', { class: 'muted' }, 'You answered these this week. Your answers are locked.', view);
    const finish = () => {
      const correct = qs.map((q, i) => picks[i] === q.key());
      const data = { kind: 'hints', topic: topic.id, weekOf, picks: picks.slice(), correct, total: qs.length, at: new Date().toISOString() };
      saveAnswer(key, data);
      const ts = topicState(topic.id);
      if (ts.lastWeek !== weekOf) {
        let streak;
        if (correct.some((c) => !c)) streak = 0;
        else if (ts.lastWeek === mondayMinus7(weekOf)) streak = ts.streak + 1;
        else streak = 1;
        progress.topics[topic.id] = { ...ts, streak, lastWeek: weekOf };
        saveProgress();
      }
      reveal();
      unfold();
      offer();
    };

    qs.forEach((q, i) => {
      const fs = h('fieldset', null, null, view);
      h('legend', null, q.q, fs);
      const fb = h('div', { role: 'status' }, null, null);
      const radios = [], labs = [];
      q.choices.forEach((c, ci) => {
        const lab = h('label', null, null, fs);
        labs.push(lab);
        const r = h('input', { type: 'radio', name: `q-${topic.id}-${i}`, value: String(ci) }, null, lab);
        lab.append(c);
        radios.push(r);
        r.addEventListener('change', () => answer(ci, true));
      });
      fs.appendChild(fb);
      const answer = (ci, fresh) => {
        const right = q.key();
        radios.forEach((r, k) => { r.disabled = true; if (k === ci) r.checked = true; });
        fb.textContent = '';
        h('p', null, ci === right ? 'Right.' : `Not quite. The answer is ${q.choices[right]}.`, fb);
        h('p', null, q.why, fb);
        h('p', { class: 'muted' }, latestLine(q), fb);
        if (fresh) flash(fb, labs[ci], ci === right);
        if (fresh) {
          picks[i] = ci;
          if (picks.every((p) => p !== null)) finish();
        }
      };
      if (picks[i] !== null && picks[i] !== undefined) answer(picks[i], false);
    });
    if (saved) { reveal(); }
    offer();
  }

  // ---- stage 3: analyst
  const PROMPTS = [
    'Level: where is it compared with normal or the target? Name the number you are comparing with.',
    'Direction: which way has it moved over the last 3 months, and the last 12?',
    'Speed: is the change speeding up or slowing down?',
    'Expectations: what do the official forecasts say comes next, and do you agree?',
    'Change my mind: what one data release would change your read, and in which direction?',
    'Connect it: which other topic does this affect, and how?',
  ];

  function renderAnalyst(view, topic) {
    const weekOf = window.DATA.weekOf;
    const key = `a-${topic.id}-${weekOf}`;
    h('h3', null, 'Your read', view);
    const status = h('p', { class: 'muted status', role: 'status' }, '', view);
    const saved = answers[key] || {};
    const fields = [];
    let timer = null, retry = null;
    const current = () => {
      const d = { kind: 'analyst', topic: topic.id, weekOf, at: new Date().toISOString() };
      fields.forEach((f, i) => { d[`q${i + 1}`] = f.value; });
      return d;
    };
    const flush = async () => {
      clearTimeout(retry);
      const d = current();
      if (fields.every((f, i) => f.value === ((answers[key] || {})[`q${i + 1}`] || ''))) return;
      const r = await saveAnswer(key, d);
      if (r === 'saved') { fields.forEach((f) => delete drafts[f.id]); status.textContent = ' Saved'; }
      else if (r === 'memory') { fields.forEach((f) => delete drafts[f.id]); status.textContent = ' Kept until you close the page.'; }
      else if (r === 'toolong') status.textContent = ' Too long to save.';
      else { status.textContent = ' Not saved. Retrying.'; retry = setTimeout(flush, 5000); }
      markStatus(status, r === 'saved' || r === 'memory');
    };
    PROMPTS.forEach((p, i) => {
      const id = `an-${topic.id}-q${i + 1}`;
      h('label', { for: id, class: 'prompt' }, p, view);
      const ta = h('textarea', { id, maxlength: '4000' }, null, view);
      ta.value = drafts[id] ?? saved[`q${i + 1}`] ?? '';
      ta.addEventListener('input', () => {
        drafts[id] = ta.value;
        clearTimeout(timer);
        timer = setTimeout(flush, 800);
      });
      fields.push(ta);
    });
    const det = h('details', null, null, view);
    h('summary', null, 'Compare with the explanation', det);
    topicGuided(det, topic);
    h('p', { class: 'connects' }, topic.connects, det);
  }

  // ---- scorecard
  const SC = [
    { key: 'fedfunds', title: 'Fed funds rate at year end', unit: '%' },
    { key: 'unemployment', title: 'Unemployment rate, fourth-quarter average', unit: '%' },
    { key: 'pce', title: 'PCE inflation, fourth quarter vs a year earlier', unit: '%' },
    { key: 'gdp', title: 'GDP growth, fourth quarter vs a year earlier', unit: '%' },
  ];
  const median = (a) => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  function bar(track, value, max, color, label) {
    const w = Math.min(50, (Math.abs(value) / max) * 50);
    const b = h('div', { class: 'bar', title: label }, null, track);
    b.style.background = color;
    b.style.width = w + '%';
    b.style.left = (value >= 0 ? 50 : 50 - w) + '%';
    b.style.transformOrigin = value >= 0 ? 'left center' : 'right center'; // grows out from the zero line
  }

  function renderScorecard(view) {
    const h2 = h('h2', null, 'How good are official forecasts?', view);
    h('p', { class: 'lede' }, 'Each December the Fed publishes where it expects four numbers to land in the year ahead. Here is what happened.', view);
    for (const sc of SC) {
      const rows = window.DATA.scorecard[sc.key].filter((r) => r.forecast !== null);
      const sec = h('section', { class: 'panel sc-section' }, null, view);
      h('h3', null, sc.title, sec);
      const legend = h('p', { class: 'muted' }, null, sec);
      const k1 = h('span', { class: 'sw3' }, null, legend); k1.style.background = 'var(--s3)';
      legend.append(' Forecast   ');
      const k2 = h('span', { class: 'sw3' }, null, legend); k2.style.background = 'var(--accent)';
      legend.append(' Actual');
      const max = Math.max(0.1, ...rows.flatMap((r) => [Math.abs(r.forecast), r.actual === null ? 0 : Math.abs(r.actual)]));
      const misses = [];
      for (const r of rows) {
        const row = h('div', { class: 'sc-row' }, null, sec);
        h('div', { class: 'sc-label' }, `Made in ${r.madeIn} for ${r.year}`, row);
        const track = h('div', { class: 'track' }, null, row);
        h('div', { class: 'zero' }, null, track);
        bar(track, r.forecast, max, 'var(--s3)', 'Forecast');
        if (r.actual !== null) bar(track, r.actual, max, 'var(--accent)', 'Actual');
        const nums = h('div', { class: 'sc-nums' }, null, row);
        if (r.actual === null) nums.textContent = `Forecast ${sign(r.forecast)} · Actual: Pending`;
        else {
          const miss = r.actual - r.forecast;
          misses.push({ year: r.year, miss });
          nums.textContent = `Forecast ${sign(r.forecast)} · Actual ${sign(r.actual)} · Miss ${sign(miss)}`;
        }
      }
      if (misses.length) {
        const abs = misses.map((m) => Math.abs(m.miss));
        const big = misses.reduce((a, b) => (Math.abs(b.miss) > Math.abs(a.miss) ? b : a));
        h('p', { class: 'sc-stats' }, `Average miss a year ahead: ${(abs.reduce((a, b) => a + b, 0) / abs.length).toFixed(1)} points. Typical (median) miss: ${median(abs).toFixed(1)}. Biggest miss: ${big.year} (${sign(big.miss)}).`, sec);
      }
    }
    const g = h('section', { class: 'panel' }, null, view);
    h('h3', null, 'GDPNow: the last 12 quarters', g);
    const t = h('table', { class: 'forecasts' }, null, g);
    const hr = h('tr', null, null, h('thead', null, null, t));
    for (const c of ['Quarter', 'Nowcast', 'Actual', 'Miss']) h('th', { scope: 'col' }, c, hr);
    const tb = h('tbody', null, null, t);
    for (const r of window.DATA.gdpnowScore) {
      const tr = h('tr', null, null, tb);
      h('td', null, r.quarter, tr); h('td', null, sign(r.nowcast, 2), tr); h('td', null, sign(r.actual, 2), tr); h('td', null, sign(r.actual - r.nowcast, 2), tr);
    }
    h('p', { class: 'muted' }, "Actual is today's revised figure, which can differ from the first estimate GDPNow was aiming at.", g);
    h('p', null, 'Every forecast here has a miss. When you write your own read, say how far off you could be.', view);
    return h2;
  }

  // ---- notebook
  function renderNotebook(view) {
    const h2 = h('h2', null, 'Notebook', view);
    h('p', { class: 'lede' }, 'Your stage for each topic, and everything you have written.', view);
    for (const [id, name] of Object.entries(TOPIC_NAMES)) {
      const row = h('div', { class: 'nb-stage' }, null, view);
      h('span', { class: 'nb-name' }, name, row);
      const seg = h('div', { class: 'seg', role: 'group', 'aria-label': `${name} stage` }, null, row);
      const st = topicState(id).stage;
      STAGES.forEach((label, i) => {
        h('button', { type: 'button', 'aria-pressed': String(st === i + 1) }, label, seg).addEventListener('click', () => setStage(id, i + 1));
      });
    }
    const list = Object.values(answers).sort((a, b) => (a.at < b.at ? 1 : -1));
    h('h3', null, 'Your answers', view);
    const lines = [];
    if (!list.length) h('p', null, 'Nothing here yet. Answers you save will appear here.', view);
    for (const a of list) {
      const box = h('article', { class: 'panel' }, null, view);
      const kind = a.kind === 'weekly' ? 'Weekly question' : a.kind === 'hints' ? 'Hints' : 'Analyst read';
      const name = TOPIC_NAMES[a.topic] || 'Weekly note';
      const head = `${monDayYear((a.at || '').slice(0, 10) || a.weekOf)} · ${name} · ${kind}`;
      h('p', { class: 'muted' }, head, box);
      lines.push(head);
      if (a.kind === 'weekly') {
        h('p', null, a.prompt, box); h('p', null, a.text, box);
        lines.push(a.prompt, a.text, '');
      } else if (a.kind === 'hints') {
        const s = `${a.correct.filter(Boolean).length} of ${a.total} right`;
        h('p', null, s, box); lines.push(s, '');
      } else {
        PROMPTS.forEach((p, i) => {
          const v = a[`q${i + 1}`];
          if (!v) return;
          h('p', { class: 'prompt' }, p, box); h('p', null, v, box);
          lines.push(p, v);
        });
        lines.push('');
      }
    }
    if (list.length) {
      const msg = h('p', { class: 'muted', role: 'status' }, '', view);
      const fallback = h('textarea', { readonly: 'readonly', 'aria-label': 'All your answers as text' }, null, view);
      fallback.hidden = true;
      h('button', { type: 'button', class: 'btn' }, 'Copy all as text', view).addEventListener('click', async () => {
        const all = lines.join('\n');
        try {
          await navigator.clipboard.writeText(all);
          msg.textContent = 'Copied.';
          fallback.hidden = true;
        } catch (e) {
          msg.textContent = 'Copy failed. Select the text below instead.';
          fallback.value = all;
          fallback.hidden = false;
        }
      });
    }
    return h2;
  }

  // ---- state keep and boot
  window.claude?.hot?.snapshot(() => ({ hash: location.hash, drafts: { ...drafts } }));
  const boot = (d) => { if (d && d.hash && !location.hash) location.hash = d.hash; start(d); };
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}

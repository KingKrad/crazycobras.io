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
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAY = 864e5;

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

  // ---- data helpers (window.fmt and window.valueAt come from charts.js)
  const ser = (id) => window.DATA.series[id];
  window.L = (id) => ser(id).last.value;
  window.D = (id) => ser(id).last.date;
  window.A = (id, days) => window.valueAt(ser(id).points, new Date(Date.parse(window.D(id) + 'T00:00:00Z') - days * DAY).toISOString().slice(0, 10));
  window.P = (id, year) => {
    const p = ser(id).points.find((x) => x[0] === `${year}-01-01`);
    return p ? p[1] : null;
  };
  window.arrow = (now, before, eps = 0.1) => (now - before > eps ? '▲' : now - before < -eps ? '▼' : '▬');

  // ---- boot
  let note = null;
  async function start(saved) {
    const asof = $('asof');
    asof.textContent = 'Loading the latest data…';
    const view = $('view');
    let dataRes, noteRes;
    try {
      [dataRes, noteRes] = await Promise.all([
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
  }

  function banner(text) {
    const b = h('div', { class: 'banner', role: 'status' }, text);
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
  function render() {
    const id = currentId();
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
    else if (topic) heading = renderTopic(view, topic);
    else {
      heading = h('h2', null, route.name, view);
      h('p', null, 'Coming next.', view);
    }
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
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
    return h2;
  }

  // ---- topic (stage 1 for now; phase 3 adds the other stages)
  function renderTopic(view, topic) {
    const h2 = h('h2', null, topic.name, view);
    h('p', { class: 'lede' }, topic.lede, view);
    for (const c of topic.charts) {
      const box = h('div', null, null, view);
      view.appendChild(box);
      window.drawChart(box, c);
    }
    topic.headings.forEach((head, i) => {
      const key = ['whatIs', 'why', 'read', 'forecasts'][i];
      h('h3', null, head, view);
      h('p', null, topic.guided[key], view);
    });
    renderDoIt(view, topic);
    return h2;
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

  // ---- state keep and boot
  window.claude?.hot?.snapshot(() => ({ hash: location.hash }));
  const boot = (d) => { if (d && d.hash && !location.hash) location.hash = d.hash; start(d); };
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}

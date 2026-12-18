// Hand-written SVG charts. No libraries. All text is set with textContent.
// window.drawChart(el, spec): spec = {title, series:[{id,label,color,type,dash}], range, ref}
{
  const NS = 'http://www.w3.org/2000/svg';
  const DAY = 864e5;
  const ms = (d) => Date.parse(d + 'T00:00:00Z');
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const STEPS = (() => {
    const out = [0.1, 0.2, 0.25, 0.5];
    for (let k = 0; k < 8; k++) for (const m of [1, 2, 2.5, 5]) out.push(m * 10 ** k);
    return out;
  })();

  function h(tag, attrs, text, parent) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  let uid = 0; // clip-path ids, unique per chart on the page
  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  window.valueAt = window.valueAt || function valueAt(points, date) {
    let r = null;
    for (const p of points) { if (p[0] <= date) r = p[1]; else break; }
    return r;
  };
  window.fmt = window.fmt || function fmt(v, units) {
    if (v == null || !Number.isFinite(v)) return 'n/a';
    units = units || '';
    if (units.includes('percentage points')) return v.toFixed(2);
    if (units.startsWith('%')) return v.toFixed(1) + '%';
    if (Math.abs(v) >= 100) return Math.round(v).toLocaleString('en-US');
    return v.toFixed(1);
  };
  const suffix = (units) => (units.startsWith('%') ? units.slice(1) : ' ' + units);
  const fmtDate = (d, freq) => {
    const [y, m, dd] = d.split('-').map(Number);
    return freq === 'd' || freq === 'w' ? `${MONTHS[m - 1]} ${dd}, ${y}` : `${MONTHS[m - 1]} ${y}`;
  };
  const xDate = (meta, d) => (meta.freq === 'a' ? d.slice(0, 4) + '-11-15' : d);
  const tickText = (v, step) => {
    const dec = Number.isInteger(step) ? 0 : Math.round(step * 100) % 10 === 0 ? 1 : 2;
    const out = (Math.abs(v) < 1e-9 ? 0 : v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return out;
  };

  window.drawChart = function drawChart(el, spec) {
    const DATA = window.DATA;
    const S = spec.series.map((sp, i) => {
      const meta = DATA.series[sp.id];
      return { ...sp, i, meta, pts: meta.points.map((p) => [xDate(meta, p[0]), p[1]]) };
    });
    const windowed = S.filter((x) => !x.meta.projection && !x.meta.future);
    const endDate = windowed.map((x) => x.pts[x.pts.length - 1][0]).sort().pop();
    const endMs = ms(endDate);
    const minMs = Math.min(...windowed.map((x) => ms(x.pts[0][0])));
    const earliest = new Date(minMs).toISOString().slice(0, 10);
    const sinceLabel = earliest > '2000-01-01' ? 'All data' : 'Since 2000';
    let range = spec.range || '10y';
    const first = S[0];

    el.textContent = '';
    el.classList.add('chart');
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', `${spec.title || first.label} chart`);

    // ---- static parts
    if (spec.title) h('p', { class: 'ctitle' }, spec.title, el);
    const readout = h('p', { class: 'readout' }, null, el);
    if (first.meta.last) {
      const m = first.meta;
      const lastV = m.last.value;
      const unitTail = m.units.startsWith('%') ? '' : suffix(m.units);
      let txt = `${first.label} ${window.fmt(lastV, m.units)}${unitTail} (${fmtDate(m.last.date, m.freq)})`;
      readout.textContent = txt;
      for (const [days, name] of [[91, 'vs 3 months ago'], [365, 'vs a year ago']]) {
        const before = window.valueAt(m.points, new Date(ms(m.last.date) - days * DAY).toISOString().slice(0, 10));
        if (before == null || !window.arrow) continue;
        const eps = Math.abs(lastV) >= 100 ? Math.abs(lastV) * 0.005 : 0.1;
        const dir = lastV - before > eps ? 'up from' : lastV - before < -eps ? 'down from' : 'about the same as';
        readout.append(' · ');
        h('span', { 'aria-hidden': 'true' }, window.arrow(lastV, before, eps), readout);
        readout.append(` ${name}`);
        h('span', { class: 'sr' }, `, ${dir} ${window.fmt(before, m.units)}`, readout);
      }
    }
    const legend = h('div', { class: 'legend' }, null, el);
    for (const x of S) {
      const item = h('span', null, null, legend);
      const sw = h('span', { class: 'sw' }, null, item);
      sw.style.background = x.color;
      const v = window.valueAt(x.pts, endDate);
      h('span', null, v == null ? x.label : `${x.label} ${window.fmt(v, x.meta.units)}`, item);
    }
    const bandLegend = h('span', null, null, legend);
    h('span', { class: 'sw band' }, null, bandLegend);
    h('span', null, 'Grey band = recession', bandLegend);

    const ranges = h('div', { class: 'ranges' }, null, el);
    const rangeBtns = {};
    for (const [key, label] of [['2y', '2Y'], ['10y', '10Y'], ['all', sinceLabel]]) {
      const b = h('button', { type: 'button', 'aria-pressed': 'false' }, label, ranges);
      b.addEventListener('click', () => { range = key; stretch(); });
      rangeBtns[key] = b;
    }
    const svg = s('svg', { tabindex: '0', role: 'img' }, null);
    el.appendChild(svg);
    const tip = h('div', { class: 'tip' }, null, el);
    const live = h('div', { class: 'sr', 'aria-live': 'polite' }, null, el);
    const sources = [...new Set(S.map((x) => x.meta.source))];
    h('p', { class: 'src' }, `Source: ${sources.join(', ')}. Via FRED.`, el);
    const det = h('details', null, null, el);
    h('summary', null, 'Show the last 12 readings', det);
    const table = h('table', null, null, det);
    {
      const head = h('tr', null, null, h('thead', null, null, table));
      h('th', { scope: 'col' }, 'Date', head);
      for (const x of S) h('th', { scope: 'col' }, `${x.label} (${x.meta.units})`, head);
      const body = h('tbody', null, null, table);
      for (const p of first.pts.slice(-12).reverse()) {
        const tr = h('tr', null, null, body);
        h('td', null, fmtDate(p[0], first.meta.freq), tr);
        for (const x of S) {
          const v = window.valueAt(x.pts, p[0]);
          h('td', null, v == null ? '' : window.fmt(v, x.meta.units), tr);
        }
      }
    }

    // ---- drawing
    let lastWidth = 0;
    let cur = null; // { px, xmin, xmax, idx, pts, ml, pw, mt, ph }
    let tipIdx = -1;

    function hideTip() { tip.classList.remove('on'); cur && cur.rule && cur.rule.setAttribute('visibility', 'hidden'); tipIdx = -1; }

    function showTip(idx) {
      if (!cur || !cur.pts.length) return;
      idx = Math.max(0, Math.min(cur.pts.length - 1, idx));
      tipIdx = idx;
      const d = cur.pts[idx][0];
      const x = cur.px(ms(d));
      cur.rule.setAttribute('x1', x); cur.rule.setAttribute('x2', x); cur.rule.setAttribute('visibility', 'visible');
      tip.textContent = '';
      h('div', { style: 'font-weight:600' }, fmtDate(d, first.meta.freq), tip);
      const lines = [fmtDate(d, first.meta.freq)];
      for (const q of S) {
        const v = window.valueAt(q.pts, d);
        if (v == null) continue;
        const t = `${q.label}: ${window.fmt(v, q.meta.units)}${suffix(q.meta.units).replace(/^%/, '')}`;
        h('div', null, t, tip);
        lines.push(t);
      }
      live.textContent = lines.join('. ');
      const wasOff = !tip.classList.contains('on');
      if (wasOff) tip.classList.add('jump');
      tip.classList.add('on');
      const sr = svg.getBoundingClientRect(), er = el.getBoundingClientRect();
      const offX = sr.left - er.left, offY = sr.top - er.top;
      const left = offX + x + 12;
      const maxLeft = el.clientWidth - tip.offsetWidth - 4;
      tip.style.left = Math.max(4, left > maxLeft ? offX + x - tip.offsetWidth - 12 : left) + 'px';
      tip.style.top = offY + 8 + 'px';
      if (wasOff) { void tip.offsetWidth; tip.classList.remove('jump'); }
    }

    // the time window and value range a range button shows
    function domainFor(r) {
      const xmin = r === 'all' ? minMs : Math.max(endMs - (r === '2y' ? 730 : 3652) * DAY, minMs);
      let xmax = endMs;
      for (const x of S) {
        if (x.type === 'dots' || x.meta.projection) for (const p of x.pts) { const t = ms(p[0]); if (t > xmax) xmax = t; }
      }
      const vals = [];
      let hasBar = false;
      for (const x of S) {
        for (const p of x.pts) { const t = ms(p[0]); if (t >= xmin && t <= xmax) vals.push(p[1]); }
        if (x.type === 'bar') hasBar = true;
      }
      if (spec.ref) vals.push(spec.ref.y);
      if (hasBar) vals.push(0);
      let lo = Math.min(...vals), hi = Math.max(...vals);
      if (lo === hi) { lo -= 1; hi += 1; }
      const pad = (hi - lo) * 0.08;
      lo -= pad; hi += pad;
      if (hasBar) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
      return { xmin, xmax, lo, hi };
    }

    // ---- motion state: first-visit reveal, and the stretch between ranges
    // only at full motion; with reduced motion the page fade is enough (a later fade would blink a chart already shown)
    let enterState = spec.enter && window.Motion && window.Motion.level() === 'full' ? 'pending' : 'done';
    let revealRect = null, barEls = [], lastDom = null, tw = null;

    function play() {
      if (enterState !== 'pending') return;
      const M = window.Motion;
      if (M.level() !== 'full') { enterState = 'done'; draw(); return; }
      enterState = 'running';
      const anims = [revealRect.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 800, easing: M.ease.inOutCss })];
      barEls.forEach((r, i) => anims.push(r.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
        { duration: 600, delay: barEls.length > 1 ? (i / (barEls.length - 1)) * 300 : 0, easing: M.ease.outCss, fill: 'backwards' })));
      revealRect.style.transform = '';
      for (const r of barEls) r.style.transform = '';
      Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => { if (enterState === 'running') enterState = 'done'; });
    }

    function stretch() {
      hideTip();
      const from = lastDom, to = domainFor(range);
      if (tw) { tw.cancel(); tw = null; }
      if (!from) { draw(); return; }
      const L = window.Motion.lerp;
      let mine = null;
      const t = window.Motion.tween(450, (p) => {
        if (mine && tw !== mine) return;
        if (p >= 1) { draw(); return; }
        draw({
          xmin: L(from.xmin, to.xmin, p), xmax: L(from.xmax, to.xmax, p), lo: L(from.lo, to.lo, p), hi: L(from.hi, to.hi, p),
          wmin: Math.min(from.xmin, to.xmin), wmax: Math.max(from.xmax, to.xmax),
        });
      });
      mine = t;
      tw = t;
      t.done.then(() => { if (tw === t) tw = null; });
    }

    function draw(dom) {
      const width = el.clientWidth;
      if (!width) return;
      lastWidth = width;
      if (enterState === 'running') enterState = 'done'; // a redraw mid-reveal just shows the finished chart
      const height = width < 500 ? 180 : 240;
      const ml = 44, mr = 12, mt = 12, mb = 28;
      const pw = width - ml - mr, ph = height - mt - mb;
      for (const k in rangeBtns) rangeBtns[k].setAttribute('aria-pressed', String(k === range));

      const D = dom || domainFor(range);
      lastDom = D;
      const { xmin, xmax, lo, hi } = D;
      const wmin = D.wmin ?? xmin, wmax = D.wmax ?? xmax; // mid-stretch, draw the union of both windows (clipped)
      const visible = (x) => x.pts.filter((p) => { const t = ms(p[0]); return t >= wmin && t <= wmax; });
      // bars are centred on their date, so inset the scale by half a bar to keep them off the axis labels
      const nBars = Math.max(0, ...S.filter((x) => x.type === 'bar').map((x) => visible(x).length));
      const inset = nBars ? pw / nBars / 2 : 0;
      const px = (t) => ml + inset + ((t - xmin) / (xmax - xmin)) * (pw - 2 * inset);
      const step = STEPS.find((st) => (hi - lo) / st <= 5) || STEPS[STEPS.length - 1];
      const py = (v) => mt + ((hi - v) / (hi - lo)) * ph;

      svg.textContent = '';
      svg.setAttribute('width', width); svg.setAttribute('height', height);
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      // marks sit in the plot clip (so a stretch never spills over the axes); lines, dots and the
      // reference line also sit in the reveal clip, which wipes in left to right on a first visit
      const cid = `cc${++uid}`;
      const defs = s('defs', null, svg);
      s('rect', { x: ml - 5, y: mt - 5, width: pw + 10, height: ph + 10 }, s('clipPath', { id: `${cid}p` }, defs)); // 5px spare so edge dots stay round
      revealRect = s('rect', { x: ml - 4, y: 0, width: pw + 8, height }, s('clipPath', { id: `${cid}r` }, defs));
      revealRect.style.transformOrigin = `${ml - 4}px 0`;
      if (enterState === 'pending') revealRect.style.transform = 'scaleX(0)';
      barEls = [];
      const m = first.meta;
      svg.setAttribute('aria-label', `${first.label}, latest ${window.fmt(m.last.value, m.units)}${suffix(m.units).replace(/^%/, '')} (${fmtDate(m.last.date, m.freq)})`);

      // grid + y ticks
      for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
        const vv = Math.round(v / step) * step;
        s('line', { x1: ml, x2: ml + pw, y1: py(vv), y2: py(vv), stroke: 'var(--line)', 'stroke-width': 1 }, svg);
        const t = s('text', { x: ml - 6, y: py(vv) + 4, 'text-anchor': 'end', fill: 'var(--muted)', 'font-size': 13 }, svg);
        t.textContent = tickText(vv, step);
      }
      // x ticks
      const yearStep = range === '2y' ? 1 : range === '10y' ? 2 : 5;
      const y0 = new Date(xmin).getUTCFullYear(), y1 = new Date(xmax).getUTCFullYear();
      let lastTx = -99;
      for (let y = y0; y <= y1 + 1; y++) {
        const t = ms(`${y}-01-01`);
        if (t < xmin || t > xmax || y % yearStep !== 0 && range !== '2y') continue;
        const x = px(t);
        if (x - lastTx < 36) continue;
        lastTx = x;
        const tt = s('text', { x, y: height - 8, 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 13 }, svg);
        tt.textContent = String(y);
      }
      // recession bands
      let bands = 0;
      for (const [a, b] of DATA.recessions) {
        const t0 = ms(a);
        const bd = new Date(ms(b)); bd.setUTCMonth(bd.getUTCMonth() + 1);
        const t1 = bd.getTime();
        if (t1 < xmin || t0 > xmax) continue;
        const x0 = px(Math.max(t0, xmin)), x1 = px(Math.min(t1, xmax));
        s('rect', { x: x0, y: mt, width: Math.max(1, x1 - x0), height: ph, fill: 'var(--rec)' }, svg);
        bands++;
      }
      bandLegend.hidden = bands === 0;
      const plotG = s('g', { 'clip-path': `url(#${cid}p)` }, svg);
      const revealG = s('g', { 'clip-path': `url(#${cid}r)` }, svg);
      const lineG = s('g', { 'clip-path': `url(#${cid}p)` }, revealG);
      // ref
      if (spec.ref) {
        s('line', { x1: ml, x2: ml + pw, y1: py(spec.ref.y), y2: py(spec.ref.y), stroke: 'var(--ink)', 'stroke-width': 1, 'stroke-dasharray': '4 3' }, lineG);
        const t = s('text', { x: width < 500 ? ml + 4 : ml + pw, y: py(spec.ref.y) - 5, 'text-anchor': width < 500 ? 'start' : 'end', fill: 'var(--ink)', 'font-size': 13, stroke: 'var(--panel)', 'stroke-width': 3, 'paint-order': 'stroke' }, revealG);
        t.textContent = spec.ref.label;
      }
      // marks
      const lineCount = S.filter((x) => (x.type || 'line') === 'line').length;
      const labels = [];
      S.forEach((x, idx) => {
        const type = x.type || 'line';
        const pts = visible(x);
        if (!pts.length) return;
        if (type === 'bar') {
          const bw = Math.max(1, pw / pts.length - 1);
          for (const p of pts) {
            const y = py(p[1]), y0p = py(0);
            const r = s('rect', { x: px(ms(p[0])) - bw / 2, y: Math.min(y, y0p), width: bw, height: Math.max(0.5, Math.abs(y0p - y)), fill: x.color }, plotG);
            r.style.transformOrigin = `0 ${y0p}px`;
            if (enterState === 'pending') r.style.transform = 'scaleY(0)';
            barEls.push(r);
          }
        } else if (type === 'dots') {
          const d = pts.map((p, i) => `${i ? 'L' : 'M'}${px(ms(p[0])).toFixed(1)},${py(p[1]).toFixed(1)}`).join('');
          if (pts.length > 1) s('path', { d, fill: 'none', stroke: x.color, 'stroke-width': 1, 'stroke-dasharray': '3 3' }, lineG);
          for (const p of pts) s('circle', { cx: px(ms(p[0])), cy: py(p[1]), r: 4, fill: x.color }, lineG);
        } else {
          const d = pts.map((p, i) => `${i ? 'L' : 'M'}${px(ms(p[0])).toFixed(1)},${py(p[1]).toFixed(1)}`).join('');
          const dash = x.dash ? '5 4' : idx === 2 ? '2 3' : null;
          const attrs = { d, fill: 'none', stroke: x.color, 'stroke-width': 2, 'stroke-linejoin': 'round' };
          if (dash) attrs['stroke-dasharray'] = dash;
          s('path', attrs, lineG);
          if (lineCount >= 2 && width >= 500) {
            const lp = pts[pts.length - 1];
            labels.push({ text: x.label, y: py(lp[1]) - 6, color: x.color });
          }
        }
      });
      // direct labels, nudged apart
      labels.sort((a, b) => a.y - b.y);
      for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 15) labels[i].y = labels[i - 1].y + 15;
      for (const l of labels) {
        const t = s('text', { x: ml + pw - 2, y: Math.min(l.y, height - mb - 2), 'text-anchor': 'end', fill: l.color, 'font-size': 13, stroke: 'var(--panel)', 'stroke-width': 3, 'paint-order': 'stroke' }, revealG);
        t.textContent = l.text;
      }

      // tooltip layer
      const rule = s('line', { y1: mt, y2: mt + ph, stroke: 'var(--ink)', 'stroke-width': 1, visibility: 'hidden' }, svg);
      const tpts = visible(first);
      cur = { px, pts: tpts, ml, pw, xmin, xmax, rule };
      const overlay = s('rect', { x: ml, y: mt, width: pw, height: ph, fill: 'transparent', style: 'touch-action:pan-y' }, svg);
      const nearest = (clientX) => {
        const r = svg.getBoundingClientRect();
        const t = xmin + ((clientX - r.left - ml) / pw) * (xmax - xmin);
        let best = 0, bd = Infinity;
        tpts.forEach((p, i) => { const dd = Math.abs(ms(p[0]) - t); if (dd < bd) { bd = dd; best = i; } });
        return best;
      };
      overlay.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') showTip(nearest(e.clientX)); });
      overlay.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') showTip(nearest(e.clientX)); });
      overlay.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hideTip(); });
      tipIdx = -1;
    }

    svg.addEventListener('keydown', (e) => {
      if (!cur || !cur.pts.length) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); showTip(tipIdx < 0 ? cur.pts.length - 1 : tipIdx - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); showTip(tipIdx < 0 ? cur.pts.length - 1 : tipIdx + 1); }
      else if (e.key === 'Escape') hideTip();
    });
    document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !el.contains(e.target)) hideTip(); });

    draw();
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === lastWidth) return;
      if (tw) { tw.cancel(); tw = null; }
      draw();
    });
    ro.observe(el);
    if (enterState === 'pending') {
      if (typeof IntersectionObserver === 'undefined') play();
      else {
        const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); play(); } }, { threshold: 0.3 });
        io.observe(el);
      }
    }
  };
}

/* Interactive figures that follow the tech report: animated line/bar charts,
   counters, view toggles, step cyclers, the 52-D channel layout and video slots. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const still = /[?&]still\b/.test(location.search);
  if (still) document.documentElement.classList.add('pc-still');
  const reduce = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const svg = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  const once = (node, fn, threshold = 0.25) => {
    if (reduce || !('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); }
    }, {threshold});
    io.observe(node);
  };
  const specOf = node => JSON.parse(node.querySelector('script[type="application/json"]').textContent);
  const fmt = (v, d) => (d == null ? (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : v.toFixed(1)) : v.toFixed(d));
  const label = (parent, text, attrs) => {
    const t = svg('text', attrs, parent);
    const lines = String(text).split('\n');
    lines.forEach((line, i) => {
      const s = svg('tspan', {x: attrs.x, dy: i ? '1.2em' : (lines.length > 1 ? `${-(lines.length - 1) * 0.6}em` : null)}, t);
      s.textContent = line;
    });
    return t;
  };

  /* ---------- shared tooltip ---------- */
  const tip = document.createElement('div');
  tip.className = 'pc-tip';
  document.body.appendChild(tip);
  const showTip = (e, html) => {
    tip.innerHTML = html;
    tip.classList.add('on');
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY - r.height - 12;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y < 8) y = e.clientY + 16;
    tip.style.transform = `translate(${x}px,${y}px)`;
  };
  const hideTip = () => tip.classList.remove('on');
  const hoverable = (node, html) => {
    node.addEventListener('pointerenter', e => showTip(e, html));
    node.addEventListener('pointermove', e => showTip(e, html));
    node.addEventListener('pointerleave', hideTip);
  };

  const legend = (root, items, onHover) => {
    const box = document.createElement('div');
    box.className = 'pc-legend';
    for (const it of items) {
      const s = document.createElement('span');
      s.className = 'pc-key' + (it.dash ? ' dash' : '') + (it.bold ? ' bold' : '');
      s.style.setProperty('--c', it.color);
      if (it.light) s.style.setProperty('--c2', it.light);
      s.innerHTML = `<i class="${it.marker || 'line'}"></i>${it.label}`;
      if (onHover && it.key) {
        s.addEventListener('pointerenter', () => onHover(it.key));
        s.addEventListener('pointerleave', () => onHover(null));
        s.tabIndex = 0;
        s.addEventListener('focus', () => onHover(it.key));
        s.addEventListener('blur', () => onHover(null));
      }
      box.appendChild(s);
    }
    root.appendChild(box);
    return box;
  };

  const marker = (g, kind, x, y, color, r = 4.2) => {
    if (kind === 'square') return svg('rect', {x: x - r, y: y - r, width: 2 * r, height: 2 * r, rx: 1.5, fill: color, stroke: '#fff', 'stroke-width': 1.4}, g);
    if (kind === 'tri') return svg('path', {d: `M${x} ${y - r * 1.25}L${x + r * 1.15} ${y + r * .8}H${x - r * 1.15}Z`, fill: '#fff', stroke: color, 'stroke-width': 1.6}, g);
    if (kind === 'diamond') return svg('path', {d: `M${x} ${y - r * 1.3}L${x + r * 1.3} ${y}L${x} ${y + r * 1.3}L${x - r * 1.3} ${y}Z`, fill: color, stroke: '#fff', 'stroke-width': 1.4}, g);
    if (kind === 'ring') return svg('circle', {cx: x, cy: y, r, fill: '#fff', stroke: color, 'stroke-width': 2}, g);
    return svg('circle', {cx: x, cy: y, r, fill: color, stroke: '#fff', 'stroke-width': 1.4}, g);
  };

  /* ---------- line chart ---------- */
  function lineChart(root, spec) {
    const all = [];
    const highlight = key => all.forEach(({g, k}) => g.classList.toggle('dim', key != null && k !== key));
    if (spec.legend) legend(root, spec.legend, highlight);
    if (spec.callouts) {
      const row = document.createElement('div');
      row.className = 'pc-callouts';
      spec.callouts.forEach(c => {
        const card = document.createElement('article');
        card.innerHTML = `<b>${c.k}</b><span>${c.t}</span><small>${c.s}</small>`;
        row.appendChild(card);
      });
      root.appendChild(row);
    }
    const host = document.createElement('div');
    host.className = 'pc-panels';
    root.appendChild(host);
    const rows = spec.rows || [spec.panels.map((_, i) => i)];
    function render() {
      host.textContent = '';
      all.length = 0;
      const cells = [];
      for (const r of rows) {
        const row = document.createElement('div');
        row.className = 'pc-row';
        row.style.gridTemplateColumns = r.map(i => `minmax(0,${spec.panels[i].weight || 1}fr)`).join(' ');
        host.appendChild(row);
        for (const pi of r) {
          const cell = document.createElement('div');
          cell.className = 'pc-panel';
          row.appendChild(cell);
          cells.push([cell, pi]);
        }
      }
      for (const [cell, pi] of cells) panel(cell, spec.panels[pi], pi, Math.max(200, cell.clientWidth));
    }
    function panel(cell, p, pi, W) {
      const H = spec.height || 236;
      const bl = p.baselines || [];
      const gut = bl.length ? 10 + 6.4 * Math.max(...bl.map(b => String(b.label).length)) : 0;
      const m = {l: p.ylabel ? 56 : 42, r: 12 + gut, t: p.title ? 30 : 12, b: p.xlabel ? 54 : 40};
      const s = svg('svg', {viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': p.title || spec.aria || ''}, cell);
      const [x0, x1] = p.xlim || [0, (p.x || []).length - 1];
      const [y0, y1] = p.ylim;
      const lx = v => Math.log10(v);
      const X = p.x
        ? i => m.l + 18 + (W - m.l - m.r - 36) * (p.x.length === 1 ? .5 : i / (p.x.length - 1))
        : v => m.l + (W - m.l - m.r) * (p.xlog ? (lx(v) - lx(x0)) / (lx(x1) - lx(x0)) : (v - x0) / (x1 - x0));
      const Y = v => m.t + (H - m.t - m.b) * (1 - (p.ylog ? (lx(v) - lx(y0)) / (lx(y1) - lx(y0)) : (v - y0) / (y1 - y0)));
      const axis = svg('g', {class: 'pc-axis'}, s);
      for (const t of p.yticks) {
        svg('path', {d: `M${m.l} ${Y(t)}H${W - m.r}`, class: 'grid'}, axis);
        label(axis, p.ytickFmt ? p.ytickFmt.replace('{}', t) : (p.ylog ? String(t) : t), {x: m.l - 7, y: Y(t) + 4, 'text-anchor': 'end'});
      }
      const xt = p.x ? p.x.map((_, i) => i) : p.xticks;
      xt.forEach((t, i) => {
        const tx = X(t);
        if (!p.x) svg('path', {d: `M${tx} ${m.t}V${H - m.b}`, class: 'grid v'}, axis);
        label(axis, p.x ? p.x[i] : (p.xtickLabels ? p.xtickLabels[i] : t), {x: tx, y: H - m.b + 18, 'text-anchor': 'middle', class: p.boldX === i ? 'b' : null});
      });
      svg('path', {d: `M${m.l} ${H - m.b}H${W - m.r}`, class: 'base'}, axis);
      if (p.title) label(axis, p.title, {x: m.l - (p.ylabel ? 40 : 30), y: 16, class: 'title'});
      if (p.xlabel) label(axis, p.xlabel, {x: (m.l + W - m.r) / 2, y: H - 10, 'text-anchor': 'middle', class: 'axl'});
      if (p.ylabel) label(axis, p.ylabel, {x: -(m.t + H - m.b) / 2, y: 12, 'text-anchor': 'middle', transform: 'rotate(-90)', class: 'axl'});
      const ly = bl.map(b => Y(b.y) + 4).sort((a, b) => a - b);
      for (let i = 1; i < ly.length; i++) ly[i] = Math.max(ly[i], ly[i - 1] + 12);
      bl.slice().sort((a, b) => Y(a.y) - Y(b.y)).forEach((b, i) => {
        const bg = svg('g', {class: 'pc-baseline'}, s);
        svg('path', {d: `M${m.l} ${Y(b.y)}H${W - m.r + 4}`, stroke: b.color, 'stroke-dasharray': '5 4'}, bg);
        label(bg, b.label, {x: W - m.r + 8, y: ly[i], 'text-anchor': 'start', fill: b.color});
      });
      const xs = p.x ? p.x.map((_, i) => i) : p.xs;
      p.series.forEach((se, si) => {
        const g = svg('g', {class: 'pc-series'}, s);
        g.style.setProperty('--d', `${si * 0.12 + pi * 0.08}s`);
        all.push({g, k: se.key});
        if (se.band) {
          const top = xs.map((x, i) => `${X(x)},${Y(se.band.hi[i])}`), bot = xs.map((x, i) => `${X(x)},${Y(se.band.lo[i])}`).reverse();
          svg('polygon', {points: top.concat(bot).join(' '), fill: se.color, opacity: .14}, g);
        }
        if (se.fit) {
          const n = 48, pts = [];
          for (let i = 0; i <= n; i++) {
            const v = x0 * Math.pow(x1 / x0, i / n);
            pts.push(`${X(v)},${Y(se.fit.a * Math.pow(v / (se.fit.scale || 1), -se.fit.b))}`);
          }
          svg('polyline', {points: pts.join(' '), class: 'fit'}, g);
        }
        const vals = se.values;
        const pts = xs.map((x, i) => vals[i] == null ? null : [X(x), Y(vals[i])]).filter(Boolean);
        const smooth = se.smooth && pts.length > 2;
        let d = `M${pts[0][0]} ${pts[0][1]}`;
        for (let i = 1; i < pts.length; i++) {
          if (smooth) {
            const [ax, ay] = pts[i - 1], [bx, by] = pts[i], c = (bx - ax) / 2;
            d += `C${ax + c} ${ay} ${bx - c} ${by} ${bx} ${by}`;
          } else d += `L${pts[i][0]} ${pts[i][1]}`;
        }
        if (se.marker !== 'only') svg('path', {d, fill: 'none', stroke: se.color, 'stroke-width': se.width || 2.2, 'stroke-dasharray': se.dash, class: 'ln'}, g);
        const mg = svg('g', {class: 'pc-pts'}, g);
        xs.forEach((x, i) => {
          if (vals[i] == null || se.marker === 'none') return;
          const mk = marker(mg, se.marker || 'circle', X(x), Y(vals[i]), se.color, se.r || 4.2);
          mk.style.setProperty('--i', i);
          const xl = p.x ? p.x[i].replace('\n', ' ') : (p.xFmt ? p.xFmt.replace('{}', x) : x);
          hoverable(mk, `<b style="color:${se.color}">${se.label || ''}</b><br>${p.titlePlain || p.title || ''}${p.titlePlain || p.title ? ' · ' : ''}${xl}: <b>${fmt(vals[i], se.digits ?? spec.digits)}${spec.unit || ''}</b>`);
          if (se.labels) {
            const off = (se.labelOffsets && se.labelOffsets[i]) || se.labelDy || -10;
            label(mg, fmt(vals[i], se.digits ?? spec.digits), {x: X(x), y: Y(vals[i]) + off, 'text-anchor': 'middle', class: 'pv', fill: se.color});
          }
        });
      });
      (p.marks || []).forEach((mk, mi) => {
        const g = svg('g', {class: 'pc-marks'}, s);
        const head = (x, y, dx, dy, color) => {
          const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, px = -uy, py = ux, L = 8, w = 3.6;
          const bx = x - ux * L, by = y - uy * L;
          svg('path', {d: `M${x} ${y}L${bx + px * w} ${by + py * w}L${bx - px * w} ${by - py * w}Z`, fill: color}, g);
        };
        if (mk.type === 'h') {
          const y = Y(mk.y), x0 = X(mk.i0), x1 = X(mk.i1);
          svg('path', {d: `M${x0} ${y}H${x1 - 9}`, fill: 'none', stroke: mk.color, 'stroke-width': 1.6, 'stroke-dasharray': '4 3'}, g);
          head(x1, y, 1, 0, mk.color);
          const lx = (x0 + x1) / 2;
          svg('rect', {x: lx - 16, y: y - 24, width: 32, height: 16, rx: 8, fill: mk.color}, g);
          label(g, mk.label, {x: lx, y: y - 12, 'text-anchor': 'middle', class: 'tag-tx'});
        } else if (mk.type === 'v') {
          const x = X(mk.i) + 14, y0 = Y(mk.y0), y1 = Y(mk.y1);
          const id = `mkGrad${pi}-${mi}`;
          const defs = svg('defs', {}, g);
          const lg = svg('linearGradient', {id, x1: x, y1: y0, x2: x, y2: y1, gradientUnits: 'userSpaceOnUse'}, defs);
          svg('stop', {offset: '0%', 'stop-color': mk.from}, lg);
          svg('stop', {offset: '100%', 'stop-color': mk.to}, lg);
          svg('path', {d: `M${x - 5} ${y0}h10M${x} ${y0}V${y1 + 9}M${x - 5} ${y1}h10`, fill: 'none', stroke: `url(#${id})`, 'stroke-width': 1.8}, g);
          head(x, y1, 0, -1, mk.to);
          label(g, mk.label, {x, y: y1 - 8, 'text-anchor': 'middle', class: 'tag', fill: mk.to});
        }
      });
    }
    render();
    return {play: () => root.classList.add('pc-play'), render};
  }

  /* ---------- grouped bar chart with metric switch ---------- */
  function barChart(root, spec) {
    let mi = 0, played = false, raf, s, gridG, bars = [], W, H, m;
    if (spec.legend !== false) legend(root, spec.series.map(se => ({label: se.label, color: se.color, marker: 'sq', light: se.light, bold: se.bold})));
    let switcher;
    if (spec.metrics.length > 1) {
      switcher = document.createElement('div');
      switcher.className = 'pc-switch';
      spec.metrics.forEach((mt, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = mt.label;
        b.setAttribute('aria-pressed', i === 0);
        b.addEventListener('click', () => {
          played = true;
          if (spec.metrics[i].groups) { mi = i; render(); } else set(i, true);
        });
        switcher.appendChild(b);
      });
      root.appendChild(switcher);
    }
    const host = document.createElement('div');
    host.className = 'pc-barhost';
    root.appendChild(host);
    const metric = () => spec.metrics[mi];
    const groups = () => metric().groups || spec.groups;
    const unit = mt => mt.unit ?? spec.unit ?? '';
    function tipFor(si, gi) {
      const mt = metric(), se = spec.series[si];
      let h = `<b style="color:${se.color}">${se.label}</b><br>${groups()[gi].replace('\n', ' ')}: <b>${fmt(mt.values[se.key][gi], spec.digits)}${unit(mt)}</b>`;
      if (spec.capKey) h += `<br>${spec.capLabel}: <b>${fmt(mt[spec.capKey][se.key][gi], spec.digits)}${unit(mt)}</b>`;
      return h;
    }
    const Y = v => m.t + (H - m.b - m.t) * (1 - v / metric().ymax);
    function render() {
      host.textContent = '';
      W = Math.max(300, Math.min(spec.width || 9999, host.clientWidth));
      H = spec.height || 290;
      m = {l: 44, r: 8, t: 22, b: spec.groupLines > 1 ? 60 : 46};
      s = svg('svg', {viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': spec.aria || ''}, host);
      const G = groups(), ng = G.length, ns = spec.series.length;
      const gw = (W - m.l - m.r) / ng, gap = 4, bw = Math.max(6, Math.min(spec.barWidth || 24, (gw - 14 - (ns - 1) * gap) / ns));
      const axis = svg('g', {class: 'pc-axis'}, s);
      if (spec.shadeLast) svg('rect', {x: m.l + gw * (ng - 1) + 3, y: m.t - 8, width: gw - 6, height: H - m.b - m.t + 8, rx: 8, class: 'shade'}, axis);
      gridG = svg('g', {}, axis);
      G.forEach((gname, gi) => label(axis, gname, {x: m.l + gw * (gi + .5), y: H - m.b + (spec.groupLines > 1 ? 30 : 20), 'text-anchor': 'middle', class: spec.shadeLast && gi === ng - 1 ? 'b' : null}));
      svg('path', {d: `M${m.l} ${H - m.b}H${W - m.r}`, class: 'base'}, axis);
      if (spec.note) label(axis, spec.note, {x: (m.l + W) / 2, y: H - 6, 'text-anchor': 'middle', class: 'note'});
      bars = [];
      spec.series.forEach((se, si) => {
        G.forEach((_, gi) => {
          const x = m.l + gw * gi + (gw - (ns * bw + (ns - 1) * gap)) / 2 + si * (bw + gap);
          const g = svg('g', {class: 'pc-bar'}, s);
          const cap = spec.capKey ? svg('rect', {x, width: bw, rx: 3, fill: se.light || se.color, opacity: .9}, g) : null;
          const r = svg('rect', {x, width: bw, rx: 3, fill: se.color}, g);
          const t = svg('text', {x: x + bw / 2, 'text-anchor': 'middle', class: 'bv', fill: se.text || se.color}, g);
          const ct = cap ? svg('text', {x: x + bw / 2, 'text-anchor': 'middle', class: 'bv cv', fill: se.text || se.color}, g) : null;
          for (const ev of ['pointerenter', 'pointermove']) g.addEventListener(ev, e => showTip(e, tipFor(si, gi)));
          g.addEventListener('pointerleave', hideTip);
          bars.push({si, gi, r, t, cap, ct, cur: 0, curCap: 0, delay: gi * 55 + si * 25});
        });
      });
      drawGrid();
      bars.forEach(b => { place(b, 0, 0); b.t.style.opacity = 0; if (b.ct) b.ct.style.opacity = 0; });
      if (played) set(mi, true);
    }
    function drawGrid() {
      gridG.textContent = '';
      const mt = metric();
      for (const t of mt.yticks) {
        svg('path', {d: `M${m.l} ${Y(t)}H${W - m.r}`, class: 'grid'}, gridG);
        svg('text', {x: m.l - 7, y: Y(t) + 4, 'text-anchor': 'end'}, gridG).textContent = t + (mt.tickUnit || '');
      }
    }
    function place(b, v, c) {
      b.r.setAttribute('y', Y(v));
      b.r.setAttribute('height', Math.max(0, Y(0) - Y(v)));
      const inside = b.cap && c - v > 4 && Y(0) - Y(v) > 20;
      b.t.setAttribute('y', inside ? Y(v) + 14 : b.cap && c - v > 4 ? Y(v) - 5 : Y(Math.max(v, c ?? 0)) - 5);
      b.t.classList.toggle('in', !!inside);
      if (b.cap) {
        b.cap.setAttribute('y', Y(c));
        b.cap.setAttribute('height', Math.max(0, Y(0) - Y(c)));
        b.ct.setAttribute('y', Y(c) - 5);
      }
    }
    function set(i, instant) {
      mi = i;
      if (switcher) [...switcher.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
      drawGrid();
      const mt = metric();
      const start = performance.now();
      bars.forEach(b => {
        b.from = b.cur; b.fromCap = b.curCap;
        b.to = mt.values[spec.series[b.si].key][b.gi];
        b.toCap = spec.capKey ? mt[spec.capKey][spec.series[b.si].key][b.gi] : 0;
        b.t.textContent = b.cap && !b.to && b.toCap ? '' : fmt(b.to, spec.digits);
        if (b.ct) b.ct.textContent = b.toCap - b.to > 4 ? fmt(b.toCap, spec.digits) : '';
      });
      cancelAnimationFrame(raf);
      const dur = reduce ? 0 : 700;
      const step = now => {
        let busy = false;
        for (const b of bars) {
          const k = dur ? Math.min(1, Math.max(0, (now - start - (instant ? 0 : b.delay)) / dur)) : 1;
          if (k < 1) busy = true;
          const e = 1 - Math.pow(1 - k, 3);
          b.cur = b.from + (b.to - b.from) * e;
          b.curCap = b.fromCap + (b.toCap - b.fromCap) * e;
          place(b, b.cur, b.curCap);
          b.t.style.opacity = k > .6 ? 1 : 0;
          if (b.ct) b.ct.style.opacity = k > .6 ? .8 : 0;
        }
        if (busy) raf = requestAnimationFrame(step);
      };
      if (dur) raf = requestAnimationFrame(step); else step(start);
    }
    render();
    return {play: () => { played = true; set(mi, false); }, render};
  }

  const GRADE = [['L5', '#C4B3ED', 1.6], ['L4', '#A68CE2', 1.7], ['L3', '#8464D6', 1.8], ['L2', '#6E92EE', 2.2], ['L1', '#2E5CE0', 2.6]];
  const builders = {
    grade(D, t) {
      const g = D.grade;
      const lines = src => GRADE.map(([k, color, width]) => ({key: k, label: k, color, width, marker: 'none', values: src[k]}));
      return {
        digits: 0, unit: '%', height: 250,
        legend: GRADE.map(([k, color]) => ({key: k, label: k === 'L1' || k === 'L2' ? `${k} ${t.action}` : k, color}))
          .concat([{key: 'raw', label: t.raw, color: '#6A7088', dash: 1}, {key: 'robot', label: t.robot, color: '#12152A', dash: 1}]),
        panels: [
          {title: t.a, xs: g.err_x, xlim: [0, 180], xticks: [0, 50, 100, 150], ylim: [0, 100], yticks: [0, 25, 50, 75, 100],
            ylabel: t.y, xlabel: t.ax, series: lines(g.err)},
          {title: t.b, xs: g.jerk_x, xlog: true, xlim: [18, 1800], xticks: [20, 50, 100, 200, 500, 1000], ylim: [0, 100],
            yticks: [0, 25, 50, 75, 100], xlabel: t.bx,
            series: [{key: 'raw', label: t.raw, color: '#6A7088', dash: '5 4', width: 1.6, marker: 'none', values: g.jerk_raw}]
              .concat(lines(g.jerk), [{key: 'robot', label: t.robot, color: '#12152A', dash: '6 3', width: 1.8, marker: 'none', values: g.jerk_robot}])}
        ]
      };
    },
    scaling(D, t) {
      const S = D.scaling, xs = S.hours_k;
      const P = [['action', '#4572E7', [0.0168, 0.0245], [0.018, 0.020, 0.022, 0.024], 4],
        ['vision', '#8659AB', [0.0308, 0.0466], [0.034, 0.038, 0.042, 0.046], 4],
        ['vqa', '#2E9C95', [0.1685, 0.199], [0.175, 0.180, 0.185, 0.190, 0.195], 3]];
      return {
        unit: '', height: 250,
        legend: [{label: t.measured, color: '#4572E7', marker: 'dot'}, {label: t.fit, color: '#12152A', dash: 1}, {label: t.ci, color: '#C9D6F8', marker: 'sq'}],
        panels: P.map(([k, color, ylim, yticks, d], i) => {
          const c = S.curves[k];
          return {title: t.titles[i], ylabel: t.ylabels[i], xs, xlog: true, ylog: true, xlim: [27, 110], xticks: xs,
            xtickLabels: xs.map(h => `${h}k`), xlabel: t.x, xFmt: `{}k ${t.hours}`, ylim, yticks,
            series: [{key: k, label: t.titles[i].replace(/^\(\w\)\s*/, ''), color, values: c.mean, digits: d,
              band: {lo: c.lo, hi: c.hi}, fit: {a: c.a, b: c.b, scale: 10}, labels: true, labelDy: -11}]};
        })
      };
    }
  };

  const charts = [];
  for (const root of document.querySelectorAll('.pc-chart')) {
    const spec = specOf(root);
    if (spec.source) Object.assign(spec, builders[spec.source](window.PAPER_DATA, spec.text));
    const chart = spec.type === 'bars' ? barChart(root, spec) : lineChart(root, spec);
    charts.push({root, chart, w: root.clientWidth});
    once(root, chart.play);
  }
  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      for (const c of charts) if (c.root.clientWidth !== c.w) { c.w = c.root.clientWidth; c.chart.render(); }
    }, 150);
  });

  /* ---------- counters ---------- */
  for (const n of document.querySelectorAll('[data-count]')) {
    const target = parseFloat(n.dataset.count), dec = +(n.dataset.dec || 0);
    n.textContent = (0).toFixed(dec);
    once(n, () => {
      const t0 = performance.now(), dur = reduce ? 0 : 1400;
      const tick = now => {
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        n.textContent = (target * (1 - Math.pow(1 - k, 4))).toFixed(dec);
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, 0.6);
  }

  /* ---------- in-view play class (CSS-driven animations) ---------- */
  for (const n of document.querySelectorAll('.pc-onview, .pc-reveal, .pc-stat')) once(n, () => n.classList.add('pc-play'), 0.3);

  /* ---------- cyclers: view toggles and step walkthroughs ---------- */
  for (const root of document.querySelectorAll('[data-cycle]')) {
    const buttons = [...root.querySelectorAll('[data-go]')];
    const views = [...root.querySelectorAll('[data-view]')];
    const n = Math.max(...views.map(v => +v.dataset.view), ...buttons.map(b => +b.dataset.go)) + 1;
    const ms = +root.dataset.cycle || 4000;
    let cur = 0, timer = null, pinned = false, visible = false;
    root.style.setProperty('--ms', `${ms}ms`);
    const show = i => {
      cur = (i + n) % n;
      views.forEach(v => v.classList.toggle('on', +v.dataset.view === cur));
      buttons.forEach(b => b.setAttribute('aria-pressed', +b.dataset.go === cur));
      root.dataset.at = cur;
    };
    const run = () => {
      clearInterval(timer);
      root.classList.remove('cycling');
      if (!pinned && visible && !reduce) {
        void root.offsetWidth;
        root.classList.add('cycling');
        timer = setInterval(() => show(cur + 1), ms);
      }
    };
    const replay = i => {
      const again = i === cur;
      views.forEach(v => v.classList.remove('replay'));
      buttons.filter(b => +b.dataset.go === i).forEach(b => b.setAttribute('aria-pressed', 'false'));
      delete root.dataset.at;
      void root.offsetWidth;
      show(i);
      if (again) views.filter(v => +v.dataset.view === i).forEach(v => v.classList.add('replay'));
      root.dispatchEvent(new CustomEvent('pc-replay', {detail: i}));
    };
    buttons.forEach(b => b.addEventListener('click', () => { pinned = true; root.classList.add('pinned'); root.classList.remove('cycling'); clearInterval(timer); replay(+b.dataset.go); }));
    root.addEventListener('pointerenter', () => { clearInterval(timer); root.classList.remove('cycling'); });
    root.addEventListener('pointerleave', run);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }, {threshold: .35}).observe(root);
    show(0);
  }

  /* ---------- G2 retargeting walkthrough: step videos + synced overlays ---------- */
  for (const root of document.querySelectorAll('.pc-g2')) {
    const spec = specOf(root);
    const W = 400, H = 96, PAD = 30, YMAX = 250;
    const y = mm => H - 14 - (H - 22) * Math.sqrt(Math.min(mm, YMAX) / YMAX);
    const charts = [...root.querySelectorAll('.g2-err')].map(el => {
      const data = spec[el.dataset.series], n = data.length;
      const x = i => PAD + (W - PAD - 4) * i / (n - 1);
      const pts = data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      const id = `g2c-${el.dataset.series}`;
      const clip = svg('clipPath', {id}, svg('defs', {}, el));
      const rect = svg('rect', {x: 0, y: 0, width: reduce ? W : PAD, height: H}, clip);
      for (const [mm, txt] of [[20, 'L1 20'], [100, '100'], [250, '250 mm']]) {
        svg('line', {x1: PAD, x2: W - 4, y1: y(mm), y2: y(mm), stroke: mm === 20 ? '#29B878' : '#e3e6f0', 'stroke-dasharray': mm === 20 ? '4 3' : null}, el);
        label(el, txt, {x: PAD - 4, y: y(mm) + 3, 'text-anchor': 'end'});
      }
      svg('line', {x1: PAD, x2: W - 4, y1: H - 14, y2: H - 14, stroke: '#cfd4e4'}, el);
      label(el, '0', {x: PAD - 4, y: H - 11, 'text-anchor': 'end'});
      svg('polyline', {points: pts, fill: 'none', stroke: '#dde1ee', 'stroke-width': 1.5}, el);
      const g = svg('g', {'clip-path': `url(#${id})`}, el);
      svg('polyline', {points: pts, fill: 'none', stroke: (el.dataset.tone || (el.dataset.series === 'clean' ? 'ok' : 'lo')) === 'ok' ? '#29B878' : '#E0A030', 'stroke-width': 2, 'stroke-linejoin': 'round'}, g);
      const dot = svg('circle', {r: 3.5, fill: '#283265', cx: PAD, cy: y(data[0]), opacity: reduce ? 0 : 1}, el);
      const vid = (el.closest('.g2-human') || el.parentNode).querySelector('video');
      return {vid, set: f => { const i = Math.min(n - 1, f); rect.setAttribute('width', x(i)); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(data[i])); }};
    });
    const chips = [...root.querySelectorAll('.g2-chk')].map(el => ({el, flags: spec[el.dataset.flags], vid: el.closest('.g2-vid').querySelector('video')}));
    const videos = [...root.querySelectorAll('video')];
    let visible = false, raf = 0;
    const tick = () => {
      for (const c of charts) if (!c.vid.paused) c.set(Math.floor(c.vid.currentTime * spec.fps));
      for (const c of chips) if (!c.vid.paused) c.el.classList.toggle('bad', !!c.flags[Math.min(c.flags.length - 1, Math.floor(c.vid.currentTime * spec.fps))]);
      raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      for (const v of videos) {
        const view = v.closest('[data-view]');
        const on = visible && (!view || view.classList.contains('on'));
        if (on && v.paused) {
          if (!v.src) v.src = v.dataset.src;
          v.currentTime = 0;
          v.play().catch(() => {});
        } else if (!on && !v.paused) v.pause();
      }
    };
    if (reduce) {
      for (const v of videos) { v.src = v.dataset.src; v.controls = true; }
      for (const c of chips) c.el.classList.toggle('bad', c.flags.some(Boolean));
      continue;
    }
    for (const v of root.querySelectorAll('[data-view]')) new MutationObserver(sync).observe(v, {attributes: true, attributeFilter: ['class']});
    root.addEventListener('pc-replay', ({detail}) => {
      for (const c of chips) c.el.classList.remove('bad');
      for (const v of root.querySelectorAll(`[data-view="${detail}"] video`)) {
        if (!visible) continue;
        if (!v.src) v.src = v.dataset.src;
        v.currentTime = 0;
        v.play().catch(() => {});
      }
    });
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(tick);
    }, {threshold: .2}).observe(root);
  }

  /* ---------- 52-D shared action layout ---------- */
  for (const root of document.querySelectorAll('.pc-channels')) {
    const spec = specOf(root);
    const grid = root.querySelector('.ch-grid');
    const cells = [];
    for (const side of spec.sides) {
      const row = document.createElement('div');
      row.className = 'ch-side';
      row.innerHTML = `<span class="ch-name">${side}</span>`;
      const strip = document.createElement('div');
      strip.className = 'ch-strip';
      spec.groups.forEach(([name, size], gi) => {
        const grp = document.createElement('div');
        grp.className = `ch-grp g${gi}`;
        grp.style.flex = `${size} 1 0`;
        grp.innerHTML = `<small>${name}</small>`;
        const box = document.createElement('div');
        box.className = 'ch-cells';
        for (let i = 0; i < size; i++) {
          const c = document.createElement('i');
          box.appendChild(c);
          cells.push({c, gi, i});
        }
        grp.appendChild(box);
        strip.appendChild(grp);
      });
      row.appendChild(strip);
      grid.appendChild(row);
    }
    const out = root.querySelector('.ch-out');
    const set = k => {
      const e = spec.embodiments[k];
      let n = 0;
      cells.forEach(({c, gi, i}) => {
        const on = i < e.fill[gi];
        if (on) n++;
        c.classList.toggle('on', on);
        c.style.transitionDelay = reduce ? '0s' : `${(gi * 6 + i) * 14}ms`;
      });
      out.innerHTML = e.note.replace('{n}', `<b>${n}</b>`);
      root.querySelectorAll('[data-emb]').forEach(b => b.setAttribute('aria-pressed', b.dataset.emb === k));
      root.style.setProperty('--ch', e.color);
    };
    root.querySelectorAll('[data-emb]').forEach(b => b.addEventListener('click', () => set(b.dataset.emb)));
    set(Object.keys(spec.embodiments)[0]);
  }

  /* ---------- zero-shot task wall across pre-training scales ---------- */
  const ZS_RAMP = ['#EDEFF5', '#C9D5F7', '#9DB2F1', '#6F8DEA', '#4A6BD6', '#2F4F9E'];
  for (const root of document.querySelectorAll('.zs-wall')) {
    const spec = specOf(root), Z = window.PAPER_DATA.zeroshot, zh = spec.zh, M = Z.metrics;
    const seg = root.querySelector('.zs-scales'), kpiBox = root.querySelector('.zs-kpis'), wall = root.querySelector('.zs-rows');
    const kpis = [['solved', spec.t.solved, '/100', 0], ['sr', spec.t.sr, '%', 1], ['grasp', spec.t.grasp, '/500', 0], ['covered', spec.t.covered, '/8', 0], ['full', spec.t.full, '/100', 0]]
      .map(([k, name, suf, dec]) => {
        const d = document.createElement('div');
        d.className = 'zs-kpi' + (k === 'grasp' ? ' down' : '');
        d.innerHTML = `<strong><span>0</span><small>${suf}</small></strong><em></em><small class="nm">${name}</small>`;
        kpiBox.appendChild(d);
        return {k, dec, num: d.querySelector('span'), delta: d.querySelector('em'), cur: 0};
      });
    const tiles = [], rows = [];
    Z.cats.forEach((c, ci) => {
      const row = document.createElement('div');
      row.className = 'zs-row';
      row.dataset.cat = ci;
      row.innerHTML = `<span class="zs-name">${zh ? c.zh : c.en}<small>${c.ids.length}</small></span><div class="zs-tiles"></div><span class="zs-sr"><span class="tr"><i></i></span><b></b></span>`;
      const box = row.querySelector('.zs-tiles');
      c.ids.forEach((id, j) => {
        const tk = Z.tasks[id], el = document.createElement('i');
        el.style.transitionDelay = reduce ? '0s' : `${j * 28 + ci * 18}ms`;
        el.addEventListener('pointerenter', e => showTip(e, tipOf(tk, ci)));
        el.addEventListener('pointermove', e => showTip(e, tipOf(tk, ci)));
        el.addEventListener('pointerleave', hideTip);
        box.appendChild(el);
        tiles.push({el, tk});
      });
      wall.appendChild(row);
      rows.push({row, bar: row.querySelector('.zs-sr i'), val: row.querySelector('.zs-sr b'), ci});
    });
    function tipOf(tk, ci) {
      const dots = tk.s.map((v, k) => `<span class="zs-tip-s${k === cur ? ' on' : ''}"><i style="background:${ZS_RAMP[v]}"></i>${spec.scales[k]} <b>${v}/5</b></span>`).join('');
      return `<b>${zh ? tk.zh : tk.en}</b>${zh ? `<br><small>${tk.en}</small>` : ''}<br><small>${zh ? Z.cats[ci].zh : Z.cats[ci].en}</small><div class="zs-tip-row">${dots}</div>`;
    }
    let cur = -1, timer = null, pinned = false, visible = false;
    const buttons = spec.scales.map((s, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = s + (zh ? ' 小时' : ' h');
      b.addEventListener('click', () => { pin(); show(k); });
      seg.appendChild(b);
      return b;
    });
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'zs-replay';
    replay.textContent = spec.t.replay;
    replay.addEventListener('click', () => { pinned = false; root.classList.remove('pinned'); show(0); run(); });
    seg.appendChild(replay);
    function pin() { pinned = true; root.classList.add('pinned'); clearInterval(timer); }
    function tween(o, to) {
      const from = o.cur, t0 = performance.now(), dur = reduce ? 0 : 600;
      o.cur = to;
      const step = now => {
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        o.num.textContent = (from + (to - from) * (1 - Math.pow(1 - k, 3))).toFixed(o.dec);
        if (k < 1) requestAnimationFrame(step);
      };
      if (dur) requestAnimationFrame(step); else step(t0);
    }
    function show(k) {
      cur = k;
      root.dataset.at = k;
      buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === k));
      for (const {el, tk} of tiles) {
        el.style.background = ZS_RAMP[tk.s[k]];
        el.classList.toggle('full', tk.s[k] === 5);
      }
      for (const r of rows) {
        const v = M.cat_sr[r.ci][k];
        r.bar.style.width = `${v}%`;
        r.val.textContent = `${Math.round(v)}%`;
      }
      for (const o of kpis) {
        tween(o, M[o.k][k]);
        const d = M[o.k][k] - M[o.k][0];
        o.delta.textContent = k ? `${d > 0 ? '+' : ''}${fmt(d, o.dec)} ${spec.t.vs}` : '';
        o.delta.className = !k || d === 0 ? '' : ((d > 0) !== (o.k === 'grasp') ? 'up' : 'dn');
      }
    }
    function run() {
      clearInterval(timer);
      if (pinned || !visible || reduce) return;
      timer = setInterval(() => {
        if (cur >= spec.scales.length - 1) { clearInterval(timer); return; }
        show(cur + 1);
      }, 1700);
    }
    show(reduce ? spec.scales.length - 1 : 0);
    root.addEventListener('pointerenter', () => clearInterval(timer));
    root.addEventListener('pointerleave', run);
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }, {threshold: .3}).observe(root);
    for (const card of document.querySelectorAll('.zs-card[data-cat]')) {
      const r = rows[+card.dataset.cat];
      card.addEventListener('pointerenter', () => { wall.classList.add('focus'); r.row.classList.add('hl'); });
      card.addEventListener('pointerleave', () => { wall.classList.remove('focus'); r.row.classList.remove('hl'); });
    }
  }

  /* ---------- model architecture: joint denoising + attention pattern ---------- */
  for (const root of document.querySelectorAll('.pc-arch')) {
    const spec = specOf(root), T = spec.t;
    const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
    const rgb = q('.pa-rgb'), pred = q('.pa-pred'), gt = q('.pa-gt'), noise = q('.pa-noise'), ctx = noise.getContext('2d');
    const tv = q('.pa-tv span'), tbar = q('.pa-tbar i'), which = q('.pa-which'), layerBox = q('.pa-layer');
    const taskBtns = qa('.pa-tasks button'), cmpBtns = qa('.pa-cmp button');
    const toks = qa('.pa-tok.n').map(el => ({el, at: 0.08 + Math.random() * 0.84}));
    const src = (k, part) => `figures/vl/${k}-${part}.webp`;
    for (const k of spec.tasks) for (const p of ['rgb', 'pred', 'gt']) (new Image()).src = src(k, p);

    const AX = ['I', 'I', 'L', 'L', 'S', 'V', 'V', 'A', 'A'];
    const mat = q('.pa-mat'), cells = [];
    const corner = document.createElement('b');
    mat.appendChild(corner);
    AX.forEach(a => { const h = document.createElement('b'); h.textContent = a; mat.appendChild(h); });
    AX.forEach((r, i) => {
      const h = document.createElement('b');
      h.textContent = r;
      mat.appendChild(h);
      AX.forEach((c, j) => {
        const el = document.createElement('i'), qi = i >= 4, kj = j >= 4;
        const kind = !qi && !kj ? (j <= i ? 'g1' : '') : qi && !kj ? 'g2' : qi && kj ? 'g3' : '';
        if (kind) el.className = kind;
        mat.appendChild(el);
        cells.push(el);
      });
    });

    let task = 0, cmp = 'pred', pinned = false, visible = false, raf = 0, t0 = 0, layer = 0, lastLayer = 0, lastNoise = 0;
    const setTask = k => {
      task = k;
      const key = spec.tasks[k];
      rgb.src = src(key, 'rgb'); pred.src = src(key, 'pred'); gt.src = src(key, 'gt');
      taskBtns.forEach((b, j) => b.setAttribute('aria-pressed', j === k));
    };
    const setCmp = c => {
      cmp = c;
      root.classList.toggle('show-gt', c === 'gt');
      which.textContent = T[c];
      cmpBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.cmp === c));
    };
    const drawNoise = () => {
      const img = ctx.createImageData(noise.width, noise.height);
      for (let i = 0; i < img.data.length; i += 4) {
        img.data[i] = 60 + Math.random() * 190; img.data[i + 1] = 60 + Math.random() * 190;
        img.data[i + 2] = 60 + Math.random() * 190; img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    };
    const setT = tt => {
      tv.textContent = tt.toFixed(2);
      tbar.style.width = `${(1 - tt) * 100}%`;
      noise.style.opacity = tt;
      pred.style.filter = `blur(${(tt * 6).toFixed(1)}px)`;
      for (const o of toks) o.el.classList.toggle('n', tt > o.at);
    };
    const setLayer = l => {
      layer = l % 40;
      const b = Math.floor(layer / 5), k = layer % 5, joint = k === 4;
      root.dataset.attn = joint ? 'joint' : 'cross';
      layerBox.innerHTML = `${T.block} <b>${b + 1}</b>/8 · ${T.layer} <b>${k + 1}</b>/5 — ${joint ? T.joint : T.cross}`;
    };
    const DEN = 3400, HOLD = 1800, GT = 1800, CYCLE = DEN + HOLD + GT;
    const frame = now => {
      const e = now - t0;
      if (now - lastLayer > 380) { setLayer(layer + 1); lastLayer = now; }
      if (e < DEN) {
        const k = e / DEN;
        setT(1 - (1 - Math.pow(1 - k, 2.2)));
        if (now - lastNoise > 90) { drawNoise(); lastNoise = now; }
        if (cmp !== 'pred') setCmp('pred');
      } else if (e < DEN + HOLD) {
        setT(0);
      } else if (e < CYCLE) {
        if (!pinned && cmp !== 'gt') setCmp('gt');
      } else if (!pinned) {
        setTask((task + 1) % spec.tasks.length);
        t0 = now;
      } else {
        t0 = now;
      }
      raf = requestAnimationFrame(frame);
    };
    const start = () => { cancelAnimationFrame(raf); if (!reduce && visible) { t0 = performance.now(); raf = requestAnimationFrame(frame); } };
    taskBtns.forEach((b, k) => b.addEventListener('click', () => { pinned = true; setTask(k); setCmp('pred'); start(); }));
    cmpBtns.forEach(b => b.addEventListener('click', () => {
      pinned = true; cancelAnimationFrame(raf); setT(0); setCmp(b.dataset.cmp);
    }));
    setTask(0); setCmp('pred'); setLayer(0); drawNoise();
    if (reduce) { setT(0); root.dataset.attn = 'all'; layerBox.textContent = T.all; }
    else setT(1);
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start(); else cancelAnimationFrame(raf);
    }, {threshold: .3}).observe(root);
  }

  /* ---------- real-robot video slots ---------- */
  for (const box of document.querySelectorAll('.pc-vqat')) {
    const btns = [...box.querySelectorAll('.pc-seg button')];
    btns.forEach((b, k) => b.addEventListener('click', () => {
      btns.forEach((x, i) => x.setAttribute('aria-pressed', String(i === k)));
      for (const tr of box.querySelectorAll('tr[data-v]')) {
        const abc = JSON.parse(tr.dataset.v)[k], mx = Math.max(...abc), best = mx > Math.min(...abc) ? mx : null, d = abc[2] - abc[1];
        tr.querySelectorAll('.gst-c').forEach((s, i) => {
          s.style.setProperty('--w', abc[i] + '%');
          s.textContent = abc[i].toFixed(1);
          s.classList.toggle('best', best !== null && abc[i] === best);
        });
        const ds = tr.querySelector('.gst-d');
        ds.className = 'gst-d ' + (d > .05 ? 'up' : d < -.05 ? 'down' : 'eq');
        ds.textContent = (d > 0 ? '+' : '') + d.toFixed(1);
      }
    }));
  }

  const attach = v => {
    if (v.getAttribute('src') || !v.dataset.src) return;
    v.preload = 'auto';
    v.src = v.dataset.src;
  };
  const playWhenReady = v => {
    v.dataset.wantPlay = '1';
    if (v.readyState >= 3) { v.play().catch(() => {}); return; }
    if (v.dataset.arming) return;
    v.dataset.arming = '1';
    v.addEventListener('canplay', () => {
      delete v.dataset.arming;
      if (v.dataset.wantPlay === '1') v.play().catch(() => {});
    }, {once: true});
  };
  const stop = v => { delete v.dataset.wantPlay; v.pause(); };
  // Fetch a clip shortly before it scrolls in, and only decode it while it is on screen.
  const nearIO = 'IntersectionObserver' in window && !reduce ? new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) attach(e.target);
  }, {rootMargin: '500px 0px'}) : null;
  const playIO = 'IntersectionObserver' in window && !reduce ? new IntersectionObserver(es => {
    for (const e of es) e.isIntersecting ? (attach(e.target), playWhenReady(e.target)) : stop(e.target);
  }, {threshold: .4}) : null;
  for (const slot of document.querySelectorAll('.video-slot[data-src]')) {
    if (!slot.dataset.src) continue;
    const frame = slot.querySelector('.vs-frame');
    const v = document.createElement('video');
    v.dataset.src = slot.dataset.src;
    Object.assign(v, {muted: true, loop: true, playsInline: true, controls: true, preload: 'none'});
    if (slot.dataset.poster) v.poster = slot.dataset.poster;
    const cap = document.createElement('figcaption');
    if (frame.classList.contains('ours')) cap.classList.add('ours');
    for (const el of frame.querySelectorAll('b, small')) cap.appendChild(el);
    frame.replaceWith(v);
    slot.appendChild(cap);
    slot.classList.add('filled');
    if (nearIO) nearIO.observe(v);
    if (playIO) playIO.observe(v);
    else attach(v);
  }
  for (const v of document.querySelectorAll('.pc-ood video[data-src]')) {
    if (nearIO) nearIO.observe(v);
    if (playIO) playIO.observe(v);
    else attach(v);
  }

  /* ---------- cut-out videos: VP9 with alpha where supported; Safari keeps the MP4 on the page colour ---------- */
  const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  const vp9 = document.createElement('video').canPlayType('video/webm; codecs="vp9"');
  if (!safari && vp9) for (const v of document.querySelectorAll('video[data-alpha]')) { v.src = v.dataset.alpha; if (v.autoplay) v.play().catch(() => {}); }

  /* ---------- post-training task map: highlight the hovered capability column ---------- */
  for (const tb of document.querySelectorAll('.pc-tmap .tm')) {
    const clear = () => tb.querySelectorAll('.col').forEach(c => c.classList.remove('col'));
    tb.addEventListener('mouseover', e => {
      const cell = e.target.closest('td, thead th');
      clear();
      if (!cell || cell.cellIndex < 1) return;
      for (const r of tb.rows) if (r.cells.length > 1 && r.cells[cell.cellIndex]) r.cells[cell.cellIndex].classList.add('col');
    });
    tb.addEventListener('mouseleave', clear);
  }

  /* ---------- initial-pose perturbation: the robot moves between its five start poses ---------- */
  for (const root of document.querySelectorAll('.pc-pose')) {
    const spec = JSON.parse(root.querySelector('script').textContent);
    const P = spec.poses, rad = d => d * Math.PI / 180;
    const A = root.querySelector('.pp-a'), B = root.querySelector('.pp-b');
    const ghosts = [...root.querySelectorAll('.pp-g')];
    const btns = [...root.querySelectorAll('[data-pose]')];
    for (const k in spec.src) new Image().src = spec.src[k];
    const ORDER = ['nominal', 'up', 'nominal', 'down', 'nominal', 'fwd', 'nominal', 'back'];
    const MOVE = 1100, HOLD = 1500;
    let cur = 'nominal', step = 0, timer = 0, pinned = false, visible = false, raf = 0;
    const mark = (k, to) => {
      btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.pose === (to || k)));
      ghosts.forEach(g => { g.classList.toggle('at', g.dataset.k === k && !to); g.classList.toggle('to', g.dataset.k === to); });
    };
    const ease = u => u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    // rigid transform taking pose i onto pose j, applied to the pose-i image
    const rel = (i, j) => {
      const a = rad(P[j].a - P[i].a), ci = Math.cos(rad(-P[i].a)), si = Math.sin(rad(-P[i].a));
      const ix = -(ci * P[i].x - si * P[i].y), iy = -(si * P[i].x + ci * P[i].y);
      const cj = Math.cos(rad(P[j].a)), sj = Math.sin(rad(P[j].a));
      return {a, x: cj * ix - sj * iy + P[j].x, y: sj * ix + cj * iy + P[j].y};
    };
    const go = (to, done) => {
      cancelAnimationFrame(raf);
      if (to === cur) { mark(cur); done && done(); return; }
      const r = rel(cur, to), t0 = performance.now();
      B.setAttribute('href', spec.src[to]);
      mark(cur, to);
      const frame = now => {
        const u = Math.min(1, (now - t0) / MOVE), e = ease(u), c = Math.cos(r.a * e), s = Math.sin(r.a * e);
        A.setAttribute('transform', `matrix(${c} ${s} ${-s} ${c} ${r.x * e} ${r.y * e})`);
        const f = Math.min(1, Math.max(0, (u - .45) / .5));
        B.setAttribute('opacity', f);
        A.setAttribute('opacity', 1 - f);
        if (u < 1) { raf = requestAnimationFrame(frame); return; }
        A.setAttribute('href', spec.src[to]);
        A.removeAttribute('transform');
        A.setAttribute('opacity', 1);
        B.setAttribute('opacity', 0);
        cur = to;
        mark(cur);
        done && done();
      };
      raf = requestAnimationFrame(frame);
    };
    const loop = () => {
      clearTimeout(timer);
      if (pinned || !visible) return;
      step = (step + 1) % ORDER.length;
      go(ORDER[step], () => { timer = setTimeout(loop, HOLD); });
    };
    btns.forEach(b => b.addEventListener('click', () => { pinned = true; clearTimeout(timer); go(b.dataset.pose); }));
    mark(cur);
    if (reduce) continue;
    new IntersectionObserver(es => {
      visible = es[0].isIntersecting;
      clearTimeout(timer);
      if (visible && !pinned) timer = setTimeout(loop, 700);
    }, {threshold: .35}).observe(root);
  }

  /* ---------- long-horizon player: one clip, same step switch as the other figures ---------- */
  for (const root of document.querySelectorAll('.lh-panel')) {
    const v = root.querySelector('video'), bar = root.querySelector('.lh-bar');
    const track = bar.querySelector('.lh-track'), thumb = bar.querySelector('.lh-thumb');
    const now = root.querySelector('.lh-now');
    const segs = [...bar.querySelectorAll('.lh-s')], chips = [...root.querySelectorAll('.lh-chip')];
    const dur = +bar.dataset.dur;
    let drag = false, resume = false, cur = -2, want = 0, raf = 0, inflight = false;
    const at = time => segs.findIndex(s => time >= +s.dataset.t0 && time < +s.dataset.t1);
    const show = time => {
      thumb.style.left = `${Math.min(100, Math.max(0, time / dur * 100))}%`;
      const i = at(time);
      if (i === cur) return;
      cur = i;
      segs.forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.toggle('done', i >= 0 && k < i); });
      chips.forEach(c => c.classList.toggle('on', segs[i] && c.dataset.n === segs[i].dataset.n));
      const tpl = i >= 0 && segs[i].querySelector('template');
      now.innerHTML = tpl ? tpl.innerHTML : now.dataset.idle;
    };
    const fromX = x => {
      const r = track.getBoundingClientRect();
      return Math.max(0, Math.min(.999, (x - r.left) / r.width)) * dur;
    };
    // One seek at a time. A new target waits for `seeked`, otherwise the browser
    // cancels the in-flight seek and the frame never moves.
    const seekTo = time => {
      want = Math.max(0, Math.min(dur - 0.04, time));
      show(want);
      if (inflight) return;
      if (Math.abs(v.currentTime - want) < 0.05) return;
      inflight = true;
      const arm = setTimeout(() => { if (!inflight) return; inflight = false; seekTo(want); }, 600);
      v.addEventListener('seeked', () => clearTimeout(arm), { once: true });
      v.currentTime = want;
    };
    v.addEventListener('seeked', () => {
      inflight = false;
      if (Math.abs(v.currentTime - want) > 0.12) { seekTo(want); return; }
      if (!drag && resume) { resume = false; v.play().catch(() => {}); }
    });
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const loop = () => {
      raf = 0;
      if (v.paused) return;
      if (!drag && !v.seeking) {
        if (v.currentTime >= dur) v.currentTime = 0;
        show(v.currentTime);
      }
      raf = requestAnimationFrame(loop);
    };
    v.addEventListener('play', kick);
    bar.addEventListener('pointerdown', e => {
      drag = true; resume = !v.paused; v.pause();
      bar.setPointerCapture(e.pointerId);
      seekTo(fromX(e.clientX));
    });
    bar.addEventListener('pointermove', e => { if (drag) seekTo(fromX(e.clientX)); });
    const end = () => {
      if (!drag) return;
      drag = false;
      seekTo(want);
      if (resume && !v.seeking && Math.abs(v.currentTime - want) < 0.12) {
        resume = false; v.play().catch(() => {});
      }
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
    chips.forEach(c => c.addEventListener('click', () => {
      const s = segs.find(s => s.dataset.n === c.dataset.n);
      if (!s) return;
      seekTo(+s.dataset.t0 + .05);
    }));
    root.querySelector('.lh-play').addEventListener('click', () => {
      if (v.paused) { delete root.dataset.held; v.play().catch(() => {}); }
      else { root.dataset.held = '1'; v.pause(); }
    });
    v.addEventListener('play', () => root.classList.remove('paused'));
    v.addEventListener('pause', () => root.classList.add('paused'));
    show(0);
  }
  const lh = document.getElementById('lh-players');
  if (lh) {
    const panels = [...lh.querySelectorAll('.lh-panel')];
    const steps = [...lh.querySelectorAll('.pc-steps button')];
    const arm = vid => {
      if (!vid.getAttribute('src') && vid.dataset.src) { vid.preload = 'auto'; vid.src = vid.dataset.src; }
    };
    const go = i => {
      const n = (i + panels.length) % panels.length;
      panels.forEach((p, k) => {
        const on = k === n;
        p.classList.toggle('on', on);
        const vid = p.querySelector('video');
        if (!on) { vid.pause(); return; }
        arm(vid);
        if (p.dataset.held) return;
        if (vid.readyState >= 3) vid.play().catch(() => {});
        else vid.addEventListener('canplay', () => { if (p.classList.contains('on') && !p.dataset.held) vid.play().catch(() => {}); }, {once: true});
      });
      steps.forEach((b, k) => b.setAttribute('aria-pressed', k === n ? 'true' : 'false'));
    };
    steps.forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));
    lh.querySelectorAll('.lh-nav').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      go(panels.findIndex(p => p.classList.contains('on')) + (b.classList.contains('next') ? 1 : -1));
    }));
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(es => {
        const p = panels.find(p => p.classList.contains('on'));
        const vid = p && p.querySelector('video');
        if (!vid) return;
        if (es[0].isIntersecting) {
          if (!vid.getAttribute('src') && vid.dataset.src) { vid.preload = 'auto'; vid.src = vid.dataset.src; }
          if (!p.dataset.held) {
            if (vid.readyState >= 3) vid.play().catch(() => {});
            else vid.addEventListener('canplay', () => { if (p.classList.contains('on') && !p.dataset.held) vid.play().catch(() => {}); }, {once: true});
          }
        } else vid.pause();
      }, {threshold: .4}).observe(lh);
    }
  }
})();

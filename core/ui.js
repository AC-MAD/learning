/**
 * Shared DOM, SVG, math, code, and rubric UI components.
 * Zero external dependencies, zero CDN.
 */

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k];
      if (k === 'class') el.className = v || '';
      else if (k === 'dataset' && v && typeof v === 'object') {
        for (const dk in v) el.dataset[dk] = v[dk];
      } else if (k.startsWith('on') && typeof v === 'function') {
        el.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v === true) {
        el.setAttribute(k, '');
      } else if (v !== false && v != null) {
        el.setAttribute(k, String(v));
      }
    }
  }
  for (const child of kids.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function sv(tag, attrs, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const k in attrs) {
      if (attrs[k] != null && attrs[k] !== false) el.setAttribute(k, String(attrs[k]));
    }
  }
  for (const child of kids.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return el;
}

/**
 * Offline formula formatter: converts simple math strings like `5n^2 + 4n - 3`, `n_0`, `log_2(n)`,
 * `O(n^3)`, `<=`, `>=` into crisp HTML nodes without any CDN.
 */
export function formula(expr, tag = 'span') {
  const el = h(tag, { class: 'math' });
  const text = String(expr ?? '')
    .replace(/<=/g, '≤')
    .replace(/>=/g, '≥')
    .replace(/!=/g, '≠')
    .replace(/->/g, '→')
    .replace(/\*/g, '·')
    .replace(/ in /g, ' ∈ ');
  const re = /(\^\{[^}]+\}|\^[A-Za-z0-9+\-()]+|_\{[^}]+\}|_[A-Za-z0-9]+)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) el.append(document.createTextNode(text.slice(last, m.index)));
    const tok = m[0];
    if (tok.startsWith('^')) {
      const inner = tok.startsWith('^{') ? tok.slice(2, -1) : tok.slice(1);
      el.append(h('sup', {}, inner));
    } else {
      const inner = tok.startsWith('_{') ? tok.slice(2, -1) : tok.slice(1);
      el.append(h('sub', {}, inner));
    }
    last = m.index + tok.length;
  }
  if (last < text.length) el.append(document.createTextNode(text.slice(last)));
  return el;
}

/**
 * Honest origin badge required on every exam item.
 */
export function originBadge(origin, src = '') {
  const map = {
    protocol: ['p', 'Protokoll'],
    altklausur: ['a', 'Altklausur'],
    source: ['s', 'Quelle'],
    derived: ['d', 'Übung'],
  };
  const [cls, label] = map[origin] || ['d', origin || 'unbekannt'];
  return h('span', { class: `origin-wrap` },
    h('span', { class: `tag ${cls}`, title: src }, label),
    src ? h('span', { class: 'src-note' }, src) : null
  );
}

/**
 * Visual array bar with optional indices, sorted underline range, pointers (i/j/min/pivot), and highlights.
 */
export function arrayView(arr, opts = {}) {
  const {
    sortedRange = null,   // [from, to] inclusive
    activeIndices = [],   // highlighted indices
    swapIndices = [],     // swapped indices
    pivotIndex = null,
    pointers = {},        // { i: 2, j: 5, m: 3, min: 1 }
    showIndex = true,
    caption = null,
  } = opts;

  const ptrByIdx = {};
  for (const [name, idx] of Object.entries(pointers)) {
    if (idx == null || idx < 0 || idx >= arr.length) continue;
    (ptrByIdx[idx] = ptrByIdx[idx] || []).push(name);
  }

  return h('div', { class: 'arr-wrap' },
    caption ? h('div', { class: 'arr-cap' }, caption) : null,
    h('div', { class: 'arr-cells' },
      arr.map((v, i) => {
        const isSorted = sortedRange && i >= sortedRange[0] && i <= sortedRange[1];
        const isSwap = swapIndices.includes(i);
        const isAct = activeIndices.includes(i);
        const isPivot = pivotIndex === i;
        const cls = ['arr-cell', isSorted && 'is-sorted', isAct && 'is-active', isSwap && 'is-swap', isPivot && 'is-pivot'].filter(Boolean).join(' ');
        return h('div', { class: 'arr-col' },
          h('div', { class: 'arr-ptr' }, (ptrByIdx[i] || []).join(',')),
          h('div', { class: cls }, String(v)),
          showIndex ? h('div', { class: 'arr-idx' }, String(i)) : null
        );
      })
    )
  );
}

/**
 * Scroll-safe step trace table with optional active/wrong row highlights.
 */
export function stepTable(headers, rows, opts = {}) {
  const { activeRow = -1, wrongRow = -1, caption = null } = opts;
  return h('div', { class: 'tbl-scroll' },
    h('table', { class: 'trace-tbl' },
      caption ? h('caption', {}, caption) : null,
      h('thead', {}, h('tr', {}, headers.map(hd => h('th', {}, hd)))),
      h('tbody', {}, rows.map((row, r) => {
        const cls = r === wrongRow ? 'row-bad' : (r === activeRow ? 'row-act' : '');
        return h('tr', { class: cls }, row.map(cell => (cell && cell.nodeType) ? h('td', {}, cell) : h('td', {}, String(cell ?? ''))));
      }))
    )
  );
}

/**
 * SVG binary tree visualizer with optional node highlighting and traversal order badge.
 */
export function treeView(root, opts = {}) {
  if (!root) return h('div', { class: 'hint' }, '(leerer Baum)');
  const { highlight = null, visited = [], maxWidth = 520, title = 'Binärbaum' } = opts;
  const xs = {};
  const ys = {};
  let col = 0;
  let maxDepth = 0;
  (function layout(n, d) {
    if (!n) return;
    maxDepth = Math.max(maxDepth, d);
    layout(n.l, d + 1);
    xs[n.v] = col++;
    ys[n.v] = d;
    layout(n.r, d + 1);
  })(root, 0);

  const sx = 54;
  const sy = 58;
  const padX = 28;
  const padY = 28;
  const W = Math.max(180, (col - 1) * sx + padX * 2);
  const H = maxDepth * sy + padY * 2;
  const svg = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': title, style: `max-width:${maxWidth}px;width:100%` });

  (function drawEdges(n) {
    if (!n) return;
    const x1 = padX + xs[n.v] * sx;
    const y1 = padY + ys[n.v] * sy;
    for (const k of [n.l, n.r]) {
      if (!k) continue;
      svg.append(sv('line', { x1, y1, x2: padX + xs[k.v] * sx, y2: padY + ys[k.v] * sy }));
      drawEdges(k);
    }
  })(root);

  (function drawNodes(n) {
    if (!n) return;
    const x = padX + xs[n.v] * sx;
    const y = padY + ys[n.v] * sy;
    const isHi = highlight === n.v;
    const isVis = visited.includes(n.v);
    const cls = isHi ? 'node-active' : (isVis ? 'node-done' : '');
    svg.append(
      sv('circle', { cx: x, cy: y, r: 19, class: cls }),
      sv('text', { x, y: y + 5, 'text-anchor': 'middle' }, n.v)
    );
    drawNodes(n.l);
    drawNodes(n.r);
  })(root);

  return svg;
}

/**
 * SVG 2-3 search tree visualizer.
 */
export function tree23View(root, opts = {}) {
  if (!root) return h('div', { class: 'hint' }, '(leerer 2-3-Baum)');
  const { maxWidth = 560, title = '2-3-Suchbaum' } = opts;
  const gapX = 16;
  const nodeW = n => n.keys.length === 2 ? 68 : 42;
  const nodeH = 30;
  const lvH = 62;

  function measure(n) {
    if (!n.kids || !n.kids.length) return nodeW(n);
    const sub = n.kids.reduce((s, c) => s + measure(c), 0) + gapX * (n.kids.length - 1);
    return Math.max(nodeW(n), sub);
  }

  let maxD = 0;
  const boxes = [];
  const edges = [];
  function place(n, left, depth) {
    maxD = Math.max(maxD, depth);
    const w = measure(n);
    const nw = nodeW(n);
    const x = left + (w - nw) / 2;
    const y = 18 + depth * lvH;
    boxes.push({ x, y, w: nw, keys: n.keys });
    if (n.kids && n.kids.length) {
      let cx = left;
      const kidsTotal = n.kids.reduce((s, c) => s + measure(c), 0) + gapX * (n.kids.length - 1);
      if (kidsTotal < w) cx += (w - kidsTotal) / 2;
      n.kids.forEach((k, idx) => {
        const kw = measure(k);
        const childCenter = cx + kw / 2;
        const px = n.keys.length === 1
          ? (idx === 0 ? x + 8 : x + nw - 8)
          : (idx === 0 ? x + 8 : idx === 1 ? x + nw / 2 : x + nw - 8);
        edges.push({ x1: px, y1: y + nodeH, x2: childCenter, y2: 18 + (depth + 1) * lvH });
        place(k, cx, depth + 1);
        cx += kw + gapX;
      });
    }
  }

  const totalW = Math.max(200, measure(root) + 32);
  place(root, 16, 0);
  const totalH = (maxD + 1) * lvH + 10;
  const svg = sv('svg', { class: 'fig', viewBox: `0 0 ${totalW} ${totalH}`, role: 'img', 'aria-label': title, style: `max-width:${maxWidth}px;width:100%` });
  for (const e of edges) svg.append(sv('line', { x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2 }));
  for (const b of boxes) {
    svg.append(sv('rect', { x: b.x, y: b.y, width: b.w, height: nodeH, rx: 6, class: 'node-rect' }));
    if (b.keys.length === 2) {
      svg.append(sv('line', { x1: b.x + b.w / 2, y1: b.y, x2: b.x + b.w / 2, y2: b.y + nodeH }));
      svg.append(sv('text', { x: b.x + b.w * 0.25, y: b.y + 20, 'text-anchor': 'middle' }, b.keys[0]));
      svg.append(sv('text', { x: b.x + b.w * 0.75, y: b.y + 20, 'text-anchor': 'middle' }, b.keys[1]));
    } else {
      svg.append(sv('text', { x: b.x + b.w / 2, y: b.y + 20, 'text-anchor': 'middle' }, b.keys[0]));
    }
  }
  return svg;
}

/**
 * SVG Graph visualizer (directed or undirected, weighted or unweighted).
 * Supports bidirectional curved edges, active/done node highlights, and path edge highlights.
 */
export function graphView(graph, pos, opts = {}) {
  const {
    W = 420,
    H = 240,
    maxWidth = 520,
    activeNode = null,
    doneNodes = [],
    highlightEdges = [], // ["s->a", "a->b"]
    markerId = 'arrow-' + Math.random().toString(36).slice(2, 7),
    title = 'Graph',
  } = opts;

  const svg = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': title, style: `max-width:${maxWidth}px;width:100%` });
  if (graph.directed) {
    svg.append(sv('defs', {},
      sv('marker', { id: markerId, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' },
        sv('path', { d: 'M0 0 L10 5 L0 10 z', class: 'arrow-head' })
      ),
      sv('marker', { id: markerId + '-hi', viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' },
        sv('path', { d: 'M0 0 L10 5 L0 10 z', class: 'arrow-head-hi' })
      )
    ));
  }

  const pairCount = {};
  for (const [a, b] of graph.edges) pairCount[a + '|' + b] = true;

  for (const [a, b, w] of graph.edges) {
    const p1 = pos[a];
    const p2 = pos[b];
    if (!p1 || !p2) continue;
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const L = Math.hypot(dx, dy) || 1;
    const ux = dx / L;
    const uy = dy / L;
    const nx = -uy;
    const ny = ux;
    const isBi = graph.directed && pairCount[b + '|' + a];
    const isHi = highlightEdges.includes(`${a}->${b}`) || (!graph.directed && highlightEdges.includes(`${b}->${a}`));
    const rStart = 20;
    const rEnd = graph.directed ? 23 : 20;
    const sx = p1[0] + ux * rStart;
    const sy = p1[1] + uy * rStart;
    const ex = p2[0] - ux * rEnd;
    const ey = p2[1] - uy * rEnd;

    let lx = (p1[0] + p2[0]) / 2 + nx * 13;
    let ly = (p1[1] + p2[1]) / 2 + ny * 13 + 4;

    if (isBi) {
      const curve = 20;
      const cx = (p1[0] + p2[0]) / 2 + nx * curve;
      const cy = (p1[1] + p2[1]) / 2 + ny * curve;
      svg.append(sv('path', {
        d: `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`,
        class: isHi ? 'edge-hi' : 'e',
        'marker-end': graph.directed ? `url(#${markerId}${isHi ? '-hi' : ''})` : null,
      }));
      lx = cx + nx * 9;
      ly = cy + ny * 9 + 4;
    } else {
      svg.append(sv('line', {
        x1: sx, y1: sy, x2: ex, y2: ey,
        class: isHi ? 'edge-hi' : '',
        'marker-end': graph.directed ? `url(#${markerId}${isHi ? '-hi' : ''})` : null,
      }));
    }

    if (w != null && graph.weighted !== false) {
      svg.append(
        sv('rect', { x: lx - 12, y: ly - 12, width: 24, height: 16, rx: 4, class: 'w-bg' }),
        sv('text', { x: lx, y: ly, 'text-anchor': 'middle', class: isHi ? 'w hi' : 'w' }, String(w))
      );
    }
  }

  for (const n of graph.nodes) {
    const p = pos[n];
    if (!p) continue;
    const isAct = activeNode === n;
    const isDone = doneNodes.includes(n);
    const label = n.length > 3 ? n[0] : n;
    const r = 20;
    svg.append(
      sv('circle', { cx: p[0], cy: p[1], r, class: isAct ? 'node-active' : (isDone ? 'node-done' : '') }),
      sv('text', { x: p[0], y: p[1] + 5, 'text-anchor': 'middle' }, label)
    );
  }
  return svg;
}

/**
 * Code block with line numbers and optional active line highlights.
 */
export function codeView(code, opts = {}) {
  const { highlightLines = [], lineNumbers = true, label = null } = opts;
  const lines = String(code ?? '').split('\n');
  return h('div', { class: 'code-box' },
    label ? h('div', { class: 'code-lbl' }, label) : null,
    h('pre', { class: 'code-pre' },
      lines.map((line, idx) => {
        const ln = idx + 1;
        const hi = highlightLines.includes(ln);
        return h('div', { class: 'code-ln' + (hi ? ' is-hi' : '') },
          lineNumbers ? h('span', { class: 'ln-no' }, String(ln)) : null,
          h('span', { class: 'ln-tx' }, line || ' ')
        );
      })
    )
  );
}

/**
 * Point-by-point Erwartungshorizont self-marking checklist.
 * Each criterion: { label, pts, hint? }.
 */
export function rubricSelfMark(criteria, onChange) {
  const checked = criteria.map(() => false);
  const totalMax = criteria.reduce((s, c) => s + c.pts, 0);
  const de = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
  const sumEl = h('span', { class: 'rubric-sum' }, `0 / ${de(totalMax)} P.`);

  const update = () => {
    const got = Math.round(criteria.reduce((s, c, i) => s + (checked[i] ? c.pts : 0), 0) * 10) / 10;
    sumEl.textContent = `${de(got)} / ${de(totalMax)} P.`;
    if (onChange) onChange({ got, max: totalMax, checked: checked.slice() });
  };

  const rows = criteria.map((c, i) => {
    const cb = h('input', { type: 'checkbox', onchange: () => { checked[i] = cb.checked; update(); } });
    return h('label', { class: 'rubric-item' },
      cb,
      h('span', { class: 'rubric-tx' }, c.label, c.hint ? h('small', { class: 'hint' }, ' — ' + c.hint) : null),
      h('span', { class: 'rubric-pts' }, `${de(c.pts)} P.`)
    );
  });

  const el = h('div', { class: 'rubric' },
    h('div', { class: 'rubric-head' }, h('b', {}, 'Selbstbewertung (Erwartungshorizont)'), sumEl),
    ...rows
  );

  return {
    el,
    getScore() {
      const got = Math.round(criteria.reduce((s, c, i) => s + (checked[i] ? c.pts : 0), 0) * 10) / 10;
      return { got, max: totalMax, checked: checked.slice() };
    },
    checkAll(val = true) {
      el.querySelectorAll('input[type="checkbox"]').forEach((cb, i) => {
        cb.checked = val;
        checked[i] = val;
      });
      update();
    },
  };
}

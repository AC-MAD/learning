'use strict';
/* AlgoDat Klausurtrainer: eigene Oberfläche für Trace-Tabellen, Bäume, Graphen, Dijkstra, Java. */
const $ = s => document.querySelector(s);
const app = $('#app');
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const svgNS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, ...kids) { const e = document.createElementNS(svgNS, tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); return e; }
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[rnd(0, a.length - 1)];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const r1 = x => Math.round(x * 10) / 10;
function setPage(...k) { app.replaceChildren(...k.flat()); window.scrollTo(0, 0); }

/* ---------- state ---------- */
const KEY = 'algodat_v1';
let ST = { known: {}, miss: {}, runs: {}, mocks: [] };
try { Object.assign(ST, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} };
const bump = (kind, ok) => { const r = ST.runs[kind] = ST.runs[kind] || { n: 0, ok: 0 }; r.n++; if (ok) r.ok++; ST.miss[kind] = ok ? Math.max(0, (ST.miss[kind] || 0) - 1) : (ST.miss[kind] || 0) + 1; save(); };
const EXAM = new Date('2026-12-22T09:00:00+01:00'); // voraussichtlich DI 22.12.2026 (Vorlesung 0); Uhrzeit unbestätigt

/* ---------- algorithms (reference) ---------- */
const clone = a => a.slice();
function selectionStates(arr, desc) {
  const a = clone(arr), out = [];
  for (let i = 0; i < a.length - 1; i++) {
    let m = i;
    for (let j = i + 1; j < a.length; j++) if (desc ? a[j] > a[m] : a[j] < a[m]) m = j;
    [a[i], a[m]] = [a[m], a[i]];
    out.push({ a: clone(a), sorted: i + 1 });
  }
  return out;
}
function insertionStates(arr, desc) {
  const a = clone(arr), out = [];
  for (let k = 1; k < a.length; k++) {
    const x = a[k]; let j = k - 1;
    while (j >= 0 && (desc ? a[j] < x : a[j] > x)) { a[j + 1] = a[j]; j--; }
    a[j + 1] = x;
    out.push({ a: clone(a), sorted: k + 1 });
  }
  return out;
}
function bubbleStates(arr, desc) {
  const a = clone(arr), out = [], n = a.length;
  for (let p = 0; p < n; p++) {
    for (let i = 0; i < n - 1 - p; i++) if (desc ? a[i] < a[i + 1] : a[i] > a[i + 1]) [a[i], a[i + 1]] = [a[i + 1], a[i]];
    out.push({ a: clone(a), sorted: Math.min(n, p + 1) });
  }
  return out;
}
const SORTS = { selection: ['SelectionSort', selectionStates], insertion: ['InsertionSort', insertionStates], bubble: ['BubbleSort', bubbleStates] };
function dijkstra(g) {
  const nodes = g.nodes, d = {}, prev = {}, done = {}, rows = [];
  nodes.forEach(n => d[n] = Infinity); d.s = 0;
  for (;;) {
    let u = null;
    for (const n of nodes) if (!done[n] && d[n] < Infinity && (u === null || d[n] < d[u])) u = n;
    if (u === null) break;
    done[u] = true;
    for (const [x, y, w] of g.edges) if (x === u && !done[y] && d[u] + w < d[y]) { d[y] = d[u] + w; prev[y] = u; }
    rows.push({ u, d: Object.assign({}, d), done: Object.assign({}, done), pr: Object.assign({}, prev) });
  }
  const path = []; for (let n = 't'; n; n = prev[n]) { path.unshift(n); if (n === 's') break; }
  return { d, rows, path, prev };
}
/* trees */
const pre = t => t ? [t.v, ...pre(t.l), ...pre(t.r)] : [];
const ino = t => t ? [...ino(t.l), t.v, ...ino(t.r)] : [];
const post = t => t ? [...post(t.l), ...post(t.r), t.v] : [];
function treeInfo(t) {
  const nodes = {}; (function w(n, p) { if (!n) return; nodes[n.v] = { p, kids: [n.l, n.r].filter(Boolean).map(x => x.v) }; w(n.l, n.v); w(n.r, n.v); })(t, null);
  return nodes;
}
function randTree(n) {
  const L = shuffle('ABCDEFGHIJK'.split('')).slice(0, n);
  const root = { v: L[0], l: null, r: null }, all = [root];
  for (let i = 1; i < n; i++) {
    for (;;) { const p = pick(all); const s = Math.random() < .5 ? 'l' : 'r'; if (!p[s]) { p[s] = { v: L[i], l: null, r: null }; all.push(p[s]); break; } }
  }
  return root;
}
/* 2-3 tree (insert) */
function t23insert(root, k) {
  function ins(n) {
    if (n.leaf) { n.keys.push(k); n.keys.sort((a, b) => a - b); return n.keys.length > 2 ? split(n) : null; }
    let i = 0; while (i < n.keys.length && k > n.keys[i]) i++;
    const r = ins(n.kids[i]);
    if (r) { n.keys.splice(i, 0, r.mid); n.kids.splice(i, 1, r.l, r.r); return n.keys.length > 2 ? split(n) : null; }
    return null;
  }
  function split(n) {
    const mid = n.keys[1];
    const l = { leaf: n.leaf, keys: [n.keys[0]], kids: n.leaf ? [] : n.kids.slice(0, 2) };
    const r = { leaf: n.leaf, keys: [n.keys[2]], kids: n.leaf ? [] : n.kids.slice(2) };
    return { mid, l, r };
  }
  if (!root) return { leaf: true, keys: [k], kids: [] };
  const r = ins(root);
  return r ? { leaf: false, keys: [r.mid], kids: [r.l, r.r] } : root;
}
function t23text(n) {
  const lv = []; (function w(x, d) { if (!x) return; (lv[d] = lv[d] || []).push('[' + x.keys.join('|') + ']'); x.kids.forEach(c => w(c, d + 1)); })(n, 0);
  return lv.map(l => l.join('  ')).join('\n');
}

/* ---------- figures ---------- */
function treeSvg(t) {
  const xs = {}, ys = {}; let c = 0;
  (function w(n, d) { if (!n) return; w(n.l, d + 1); xs[n.v] = c++; ys[n.v] = d; w(n.r, d + 1); })(t, 0);
  const sx = 52, sy = 60, W = c * sx + 40, H = (Math.max(...Object.values(ys)) + 1) * sy + 30;
  const s = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, width: Math.min(W, 520) });
  (function w(n) { if (!n) return; for (const k of [n.l, n.r]) if (k) { s.append(sv('line', { x1: 20 + xs[n.v] * sx + 12, y1: 24 + ys[n.v] * sy + 12, x2: 20 + xs[k.v] * sx + 12, y2: 24 + ys[k.v] * sy + 12 })); w(k); } })(t);
  for (const v in xs) { const x = 20 + xs[v] * sx + 12, y = 24 + ys[v] * sy + 12; s.append(sv('circle', { cx: x, cy: y, r: 18 }), sv('text', { x, y: y + 5, 'text-anchor': 'middle' }, v)); }
  return s;
}
const POS5 = { A: [60, 40], B: [60, 190], C: [200, 190], D: [200, 40], E: [330, 115] };
function graphSvg(g, pos, W, H) {
  const s = sv('svg', { class: 'fig', viewBox: `0 0 ${W} ${H}`, width: Math.min(W, 520) });
  if (g.directed) s.append(sv('defs', {}, sv('marker', { id: 'ar', viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto' }, sv('path', { d: 'M0 0L10 5L0 10z', fill: 'currentColor', style: 'fill:#8b949e' }))));
  for (const [a, b, w] of g.edges) {
    const [x1, y1] = pos[a], [x2, y2] = pos[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const bend = g.bend && g.bend[a + b] ? g.bend[a + b] : 0;
    const sx = x1 + ux * 19, sy = y1 + uy * 19, ex = x2 - ux * (g.directed ? 22 : 19), ey = y2 - uy * (g.directed ? 22 : 19);
    s.append(sv('line', Object.assign({ x1: sx, y1: sy, x2: ex, y2: ey }, g.directed ? { 'marker-end': 'url(#ar)' } : {})));
    if (w != null) s.append(sv('text', { class: 'w', x: (x1 + x2) / 2 + (-uy) * 12 + bend, y: (y1 + y2) / 2 + ux * 12 + 4, 'text-anchor': 'middle' }, w));
  }
  for (const n of g.nodes) { const [x, y] = pos[n]; s.append(sv('circle', { cx: x, cy: y, r: 18 }), sv('text', { x, y: y + 5, 'text-anchor': 'middle' }, n)); }
  return s;
}
const POSD = { s: [90, 175], a: [90, 55], b: [230, 100], c: [330, 175], t: [350, 45] };
function dijkstraSvg(g) { return graphSvg(g, POSD, 420, 230); }

/* ---------- task components: each returns {el, grade(): {got,max,detail[]}, solution(): Node} ---------- */
const letters = s => s.toUpperCase().replace(/[^A-Z]/g, '').split('');
const norm = s => String(s).trim().toLowerCase();
function mark(inp, ok) { inp.classList.remove('ok', 'no'); inp.classList.add(ok ? 'ok' : 'no'); return ok; }
const poly = (terms) => terms.map(([c, e], i) => (i && c > 0 ? ' + ' : i ? ' − ' : c < 0 ? '−' : '') + (Math.abs(c) === 1 && e > 0 ? '' : Math.abs(c)) + (e === 0 ? '' : e === 1 ? 'n' : 'n' + '²³⁴'[e - 2])).join('');
const bigO = k => k === 0 ? 'O(1)' : k === 1 ? 'O(n)' : 'O(n' + '²³⁴'[k - 2] + ')';

function taskSort(cfg, pts) {
  cfg = cfg || {}; const kind = cfg.kind || pick(Object.keys(SORTS)), desc = cfg.desc != null ? cfg.desc : false;
  const arr = cfg.arr || shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 7);
  const st = SORTS[kind][1](arr, desc), mx = Math.max(...arr), W = String(mx).length;
  const inputs = st.map(() => arr.map(() => h('input', { class: 'c', inputmode: 'numeric', maxlength: W, autocomplete: 'off' })));
  inputs.forEach((row, ri) => row.forEach((inp, ci) => inp.oninput = () => { if (inp.value.length >= W) (row[ci + 1] || (inputs[ri + 1] || [])[0] || inp).focus(); }));
  const rows = st.map((s, i) => h('div', { class: 'row' }, h('span', { class: 'mono hint' }, `Iter. ${i + 1}`), ...inputs[i]));
  const el = h('div', {}, h('p', { class: 'q' }, `Das Feld (${arr.join(', ')}) soll mit ${SORTS[kind][0]} ${desc ? '(absteigend)' : '(aufsteigend)'} sortiert werden. Schreibe den Zustand des Felds nach jedem Iterationsschritt auf.`), ...rows,
    h('p', { class: 'hint' }, kind === 'bubble' ? 'BubbleSort: ein Durchlauf (Pass) = ein Iterationsschritt, wie in Blatt 1 (n Durchläufe, der letzte ändert nichts mehr).' : 'Im Exam wird der bereits sortierte Teil unterstrichen; hier siehst du ihn in der Lösung.'));
  return {
    el, pts, kind: 'sort-' + kind, fill() { st.forEach((x, i) => inputs[i].forEach((inp, j) => inp.value = x.a[j])); },
    grade() { let ok = 0; st.forEach((s, i) => { const v = inputs[i].map(x => x.value.trim()); const good = same(v.map(Number), s.a) && v.every(x => x !== ''); inputs[i].forEach((x, j) => mark(x, +x.value === s.a[j] && x.value !== '')); if (good) ok++; }); return { got: r1(ok / st.length * pts), max: pts, detail: [`${ok}/${st.length} Iterationen richtig`] }; },
    solution() { return h('div', { class: 'sol' }, st.map((s, i) => h('div', { class: 'mono' }, `Iter. ${i + 1}: `, s.a.map((v, j) => h('span', { class: (desc || kind !== 'bubble') && j < s.sorted || kind === 'bubble' && j >= arr.length - s.sorted ? 'sorted' : '' }, v + ' ')))), h('p', { class: 'hint' }, 'Unterstrichen = bereits sortierter Teil.')); },
  };
}
function taskBigO(cfg, pts) {
  const terms = (cfg && cfg.terms) || (() => { const k = pick([2, 2, 3]); const t = [[rnd(2, 6), k]]; if (Math.random() < .8) t.push([pick([-1, 1]) * rnd(1, 5), k - 1 === 0 ? 1 : pick([1, k - 1])]); t.push([pick([-1, 1]) * rnd(1, 6), 0]); return t; })();
  const k = Math.max(...terms.map(t => t[1])), a = terms.find(t => t[1] === k)[0];
  const f = n => terms.reduce((s, [c, e]) => s + c * Math.pow(n, e), 0);
  const modelC = terms.reduce((s, [c]) => s + Math.abs(c), 0);
  const cls = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(n³)', 'O(2ⁿ)'];
  let chosen = null; const cb = cls.map(c => h('button', { class: 'btn', type: 'button', onclick: e => { chosen = c; cb.forEach(b => b.classList.remove('sel')); e.target.classList.add('sel'); } }, c));
  const ci = h('input', { class: 't', inputmode: 'numeric', placeholder: 'c =', autocomplete: 'off', style: 'width:130px;margin-right:8px' }), ni = h('input', { class: 't', inputmode: 'numeric', placeholder: 'n₀ =', autocomplete: 'off', style: 'width:130px' });
  const el = h('div', {}, h('p', { class: 'q' }, `Für einen Algorithmus wurde herausgefunden, dass seine Ausführung f(n) = ${poly(terms)} Arbeitsschritte in Abhängigkeit von der Problemgröße n benötigt. Welche Laufzeitkomplexität hat er in O-Notation? Beweise deine Antwort!`),
    h('div', { class: 'row' }, cb), h('p', { class: 'hint' }, 'Beweis: finde Konstanten c > 0 und n₀ mit f(n) ≤ c · g(n) für alle n ≥ n₀.'), h('div', { class: 'row' }, ci, ni));
  return {
    el, pts, kind: 'bigO', fill() { cb.find(b => b.textContent === bigO(k)).click(); ci.value = modelC; ni.value = 1; },
    grade() {
      const okC = chosen === bigO(k), c = +ci.value, n0 = +ni.value; let okP = false;
      if (c > 0 && n0 >= 1 && Number.isFinite(c) && Number.isFinite(n0)) { okP = true; for (let n = n0; n <= 4000; n++) if (f(n) > c * Math.pow(n, k) + 1e-9) { okP = false; break; } if (c < a && okP) okP = false; }
      mark(ci, okP); mark(ni, okP);
      return { got: r1((okC ? pts * .4 : 0) + (okC && okP ? pts * .6 : 0)), max: pts, detail: [okC ? 'Klasse richtig' : 'Klasse falsch (richtig: ' + bigO(k) + ')', okP ? 'c und n₀ funktionieren' : 'c/n₀ erfüllen f(n) ≤ c·n^' + k + ' nicht für alle n ≥ n₀'] };
    },
    solution() { return h('div', { class: 'sol' }, h('p', {}, `f(n) = ${poly(terms)} ∈ ${bigO(k)}`), h('p', {}, `Beweis: Für alle n ≥ 1 gilt f(n) ≤ ${terms.map(([c, e]) => `${Math.abs(c)}·n^${e}`).join(' + ')} ≤ ${terms.map(([c]) => Math.abs(c)).join(' + ')} · n^${k} = ${modelC} · n^${k}.`), h('p', {}, `Also c = ${modelC}, n₀ = 1 (jedes größere c und n₀ ≥ 1, die f(n) ≤ c·n^${k} erfüllen, sind auch richtig).`)); },
  };
}
const CODE = {
  getMax: { title: 'DoubleLinkedList.getMax()', q: 'Ergänze die Methode getMax()! Sie soll in der doppelt verketteten Liste nach dem maximalen gespeicherten Wert suchen und ihn zurückgeben. Ist die Liste leer, soll stattdessen eine EmptyListException geworfen werden.',
    skel: 'public class DoubleLinkedList {\n  private Node head;\n  private Node tail;\n  private class Node { int value; Node next; Node previous; }\n  public int getMax() throws EmptyListException {\n    // dein Code\n  }\n}',
    model: '  public int getMax() throws EmptyListException {\n    if (head == null) {\n      throw new EmptyListException();\n    }\n    int max = head.value;\n    Node current = head.next;\n    while (current != null) {\n      if (current.value > max) {\n        max = current.value;\n      }\n      current = current.next;\n    }\n    return max;\n  }',
    must: [['leere Liste prüfen (head == null)', /head\s*==\s*null|tail\s*==\s*null|isEmpty|size\s*==\s*0/], ['EmptyListException werfen', /throw\s+new\s+EmptyListException/], ['mit head.value starten', /head\.value|head\s*;|=\s*head/], ['Schleife über die Knoten', /while|for/], ['zum nächsten Knoten (next)', /\.next/], ['Werte vergleichen', />|</], ['Ergebnis zurückgeben', /return\s+\w+/]] },
  getMin: { title: 'DoubleLinkedList.getMin()', q: 'Ergänze die Methode getMin()! Sie soll in der doppelt verketteten Liste nach dem minimalen gespeicherten Wert suchen und ihn zurückgeben. Ist die Liste leer, soll eine EmptyListException geworfen werden.',
    skel: 'public int getMin() throws EmptyListException {\n  // dein Code\n}', model: '  public int getMin() throws EmptyListException {\n    if (head == null) {\n      throw new EmptyListException();\n    }\n    int min = head.value;\n    Node current = head.next;\n    while (current != null) {\n      if (current.value < min) {\n        min = current.value;\n      }\n      current = current.next;\n    }\n    return min;\n  }',
    must: [['leere Liste prüfen', /head\s*==\s*null|tail\s*==\s*null|isEmpty|size\s*==\s*0/], ['EmptyListException werfen', /throw\s+new\s+EmptyListException/], ['mit head.value starten', /head\.value|=\s*head/], ['Schleife', /while|for/], ['.next weiterlaufen', /\.next/], ['kleiner-Vergleich', /</], ['return', /return\s+\w+/]] },
  getInt: { title: 'DoubleLinkedList.getInt(index)', q: 'Implementiere die Methode getInt(int index) der doppelt verketteten Liste. Sie soll den gespeicherten Wert an der Stelle index zurückgeben. Gibt es dort keinen Wert, soll eine Fehlermeldung (Exception) geworfen werden. (Aufgabenstellung im Protokoll WS 2024/25 nur sinngemäß überliefert.)',
    skel: 'public int getInt(int index) throws EmptyListException {\n  // dein Code\n}', model: '  public int getInt(int index) throws EmptyListException {\n    if (head == null || index < 0) {\n      throw new EmptyListException();\n    }\n    Node current = head;\n    for (int i = 0; i < index; i++) {\n      current = current.next;\n      if (current == null) {\n        throw new EmptyListException();\n      }\n    }\n    return current.value;\n  }',
    must: [['Fehlerfall (leer/negativer Index) prüfen', /head\s*==\s*null|index\s*<\s*0/], ['Exception werfen', /throw\s+new\s+\w*Exception/], ['bei head starten', /=\s*head/], ['index-mal weitergehen (Schleife)', /for|while/], ['.next', /\.next/], ['Ende der Liste (null) abfangen', /==\s*null|!=\s*null/], ['return …value', /return\s+\w+\.value/]] },
  bstMax: { title: 'BinarySearchTree.getMax()', q: 'Ergänze getMax()! Sie soll den maximalen Wert im binären Suchbaum zurückgeben (bzw. EmptySearchTreeException werfen, wenn der Suchbaum leer ist).',
    skel: 'public class BinarySearchTree {\n  private class TreeNode { int key; TreeNode leftChild; TreeNode rightChild; }\n  private TreeNode root;\n  public int getMax() throws EmptySearchTreeException {\n    // dein Code\n  }\n}', model: '  public int getMax() throws EmptySearchTreeException {\n    if (root == null) {\n      throw new EmptySearchTreeException();\n    }\n    TreeNode current = root;\n    while (current.rightChild != null) {\n      current = current.rightChild;\n    }\n    return current.key;\n  }',
    must: [['leeren Baum prüfen (root == null)', /root\s*==\s*null/], ['EmptySearchTreeException werfen', /throw\s+new\s+EmptySearchTreeException/], ['bei root starten', /=\s*root/], ['immer nach rechts (rightChild)', /rightChild/], ['Schleife/Rekursion', /while|for|getMax\(/], ['key zurückgeben', /return\s+\w+\.key|return\s+\w*[Kk]ey/]] },
};
function taskCode(cfg, pts) {
  const id = (cfg && cfg.id) || pick(Object.keys(CODE)), c = CODE[id];
  const ta = h('textarea', { spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', placeholder: '// Java-Methode hier schreiben' });
  const el = h('div', {}, h('p', { class: 'q' }, c.q), h('pre', {}, c.skel), ta, h('p', { class: 'hint' }, 'Die automatische Prüfung sucht nur nach Bausteinen (Schätzung). Vergleiche am Ende mit der Musterlösung.'));
  return {
    el, pts, kind: 'code-' + id, fill() { ta.value = c.model; },
    grade() { const t = ta.value, res = c.must.map(([l, re]) => [l, re.test(t)]), n = res.filter(x => x[1]).length; mark(ta, n === res.length); return { got: r1(n / res.length * pts), max: pts, detail: res.map(([l, ok]) => (ok ? '✓ ' : '✗ ') + l), estimate: true }; },
    solution() { return h('div', { class: 'sol' }, h('pre', {}, c.model), h('p', { class: 'hint' }, 'Prüfungsstil: erst Sonderfall (leer → Exception), dann starten, durchlaufen, vergleichen, zurückgeben.')); },
  };
}
function taskTree(cfg, pts) {
  const t = (cfg && cfg.tree) || randTree(9), info = treeInfo(t), nodes = Object.keys(info), leaves = nodes.filter(v => !info[v].kids.length).sort();
  const par = pick(nodes.filter(v => info[v].p)), kidsOf = pick(nodes.filter(v => info[v].kids.length));
  const mk = p => h('input', { class: 't', placeholder: p, autocomplete: 'off', autocapitalize: 'characters', style: 'margin:6px 0' });
  const iRoot = mk('Wurzel'), iLeaf = mk('Blätter, z. B. A D F'), iPar = mk(`Eltern-Knoten von ${par}`), iKid = mk(`Kind-Knoten von ${kidsOf}`), iPre = mk('Preorder'), iIn = mk('Inorder'), iPost = mk('Postorder');
  const el = h('div', {}, h('p', { class: 'q' }, 'Gegeben ist der folgende Binärbaum:'), treeSvg(t),
    h('p', {}, 'a) Wie heißt die Wurzel?'), iRoot, h('p', {}, 'b) Wie heißen die Blätter?'), iLeaf, h('p', {}, `c) Wie heißt der Eltern-Knoten des Knotens ${par}?`), iPar, h('p', {}, `d) Wie heißen die Kind-Knoten des Knotens ${kidsOf}?`), iKid, h('p', {}, 'e) Gib den Baum in Preorder, Inorder und Postorder aus!'), iPre, iIn, iPost);
  const parts = [[iRoot, [t.v], 0.05, 'Wurzel', 1], [iLeaf, leaves, 0.2, 'Blätter', 0], [iPar, [info[par].p], 0.05, 'Eltern-Knoten', 1], [iKid, info[kidsOf].kids.slice().sort(), 0.1, 'Kind-Knoten', 0], [iPre, pre(t), 0.2, 'Preorder', 1], [iIn, ino(t), 0.2, 'Inorder', 1], [iPost, post(t), 0.2, 'Postorder', 1]];
  return {
    el, pts, kind: 'tree', tree: t, fill() { parts.forEach(([inp, ans]) => inp.value = ans.join(' ')); },
    grade() { let got = 0; const detail = []; for (const [inp, ans, w, name, ordered] of parts) { const v = letters(inp.value), ok = mark(inp, ordered ? same(v, ans) : same(v.slice().sort(), ans)); if (ok) got += w * pts; detail.push((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ': ' + ans.join(' '))); } return { got: r1(got), max: pts, detail }; },
    solution() { return h('div', { class: 'sol mono' }, `Wurzel: ${t.v}`, h('br'), `Blätter: ${leaves.join(' ')}`, h('br'), `Eltern von ${par}: ${info[par].p}`, h('br'), `Kinder von ${kidsOf}: ${info[kidsOf].kids.join(' ')}`, h('br'), `Preorder: ${pre(t).join(' ')}`, h('br'), `Inorder: ${ino(t).join(' ')}`, h('br'), `Postorder: ${post(t).join(' ')}`, h('p', { class: 'hint' }, 'Pre = Wurzel, links, rechts · In = links, Wurzel, rechts · Post = links, rechts, Wurzel')); },
  };
}
function randRail() {
  const N = ['A', 'B', 'C', 'D', 'E'], all = []; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) all.push([N[i], N[j]]);
  for (;;) { const es = shuffle(all).slice(0, rnd(5, 6)).map(([a, b]) => [a, b, rnd(2, 18) * 5]); const seen = new Set(['A']); for (let r = 0; r < 5; r++) es.forEach(([a, b]) => { if (seen.has(a) || seen.has(b)) { seen.add(a); seen.add(b); } }); if (seen.size === 5) return { nodes: N, edges: es, directed: false }; }
}
function randMail() {
  const N = ['Alexander', 'Beate', 'Christian', 'Daniela', 'Elias'], es = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (i !== j && Math.random() < .38) es.push([N[i], N[j], rnd(3, 30)]);
  if (es.length < 6) return randMail(); return { nodes: N, edges: es, directed: true };
}
function taskGraph(cfg, pts) {
  const mail = cfg && cfg.mail != null ? cfg.mail : Math.random() < .4, g = (cfg && cfg.graph) || (mail ? randMail() : randRail()), N = g.nodes, n = N.length;
  const W = {}; g.edges.forEach(([a, b, w]) => { W[a + '|' + b] = w; if (!g.directed) W[b + '|' + a] = w; });
  const pos = mail ? { Alexander: [60, 40], Beate: [60, 190], Christian: [200, 190], Daniela: [200, 40], Elias: [330, 115] } : POS5;
  const ro = (name, opts) => { const r = { v: null, name }; r.el = h('div', { class: 'row' }, h('span', { class: 'hint' }, name + ':'), opts.map(o => h('button', { class: 'btn', type: 'button', onclick: e => { r.v = o; [...r.el.querySelectorAll('button')].forEach(b => b.classList.remove('sel')); e.target.classList.add('sel'); } }, o))); return r; };
  const rDir = ro('Gerichtet?', ['gerichtet', 'ungerichtet']), rWt = ro('Gewichtet?', ['gewichtet', 'ungewichtet']);
  let body, gradeB;
  if (mail) {
    const li = N.map(() => h('input', { class: 't', placeholder: 'Nachfolger, z. B. Beate, Daniela', autocomplete: 'off', style: 'margin:4px 0' }));
    body = h('div', {}, h('p', { class: 'q' }, 'Wie lautet die Adjazenzliste? Reihenfolge der Knoten: alphabetisch. Gewichte müssen nicht angegeben werden.'), ...N.map((x, i) => h('div', {}, h('span', { class: 'mono' }, x + ' →'), li[i])));
    gradeB = () => { let ok = 0; N.forEach((x, i) => { const exp = g.edges.filter(e => e[0] === x).map(e => e[1].toUpperCase()).sort(), v = li[i].value.toUpperCase().split(/[^A-ZÄÖÜ]+/).filter(Boolean).sort(); if (mark(li[i], same(exp, v))) ok++; }); return [ok / n, `Adjazenzliste: ${ok}/${n} Zeilen richtig`]; };
  } else {
    const cells = N.map(() => N.map(() => h('input', { class: 'c', inputmode: 'numeric', maxlength: 3, style: 'width:3em', autocomplete: 'off' })));
    body = h('div', {}, h('p', { class: 'q' }, 'Wie lautet die Adjazenzmatrix? Reihenfolge: alphabetisch. Kein Eintrag/keine Kante = 0.'), h('table', {}, h('tr', {}, h('th', {}), N.map(x => h('th', {}, x))), N.map((x, i) => h('tr', {}, h('th', {}, x), N.map((y, j) => h('td', {}, cells[i][j]))))));
    gradeB = () => { let ok = 0; N.forEach((x, i) => N.forEach((y, j) => { const exp = W[x + '|' + y] || 0, v = cells[i][j].value.trim(), got = /^[0∞-]?$/.test(v) && exp === 0 ? 0 : +v; if (mark(cells[i][j], v !== '' || exp === 0 ? got === exp : false)) ok++; })); return [ok / (n * n), `Adjazenzmatrix: ${ok}/${n * n} Felder richtig`]; };
  }
  const draw = h('div', {}, graphSvg(g, pos, 400, 230));
  const rate = { v: null }, rateEl = h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Zeichnung (selbst bewerten, 0–4 P.):'), [0, 1, 2, 3, 4].map(k => h('button', { class: 'btn', type: 'button', onclick: e => { rate.v = k; [...rateEl.querySelectorAll('button')].forEach(b => b.classList.remove('sel')); e.target.classList.add('sel'); } }, k)));
  const txt = mail ? 'Alexander, Beate, Christian, Daniela und Elias schreiben sich E-Mails: ' + g.edges.map(([a, b, w]) => `${a} → ${b} (${w})`).join(', ') + '.' : 'Eisenbahnnetz: ' + g.edges.map(([a, b, w]) => `${a}–${b} ${w} km`).join(', ') + '.';
  const el = h('div', {}, h('p', { class: 'q' }, txt), h('p', {}, 'a) Zeichne den Graphen (Papier!). Gerichtet oder ungerichtet? Gewichtet?'), rDir.el, rWt.el, rateEl, h('p', {}, 'b)'), body);
  return {
    el, pts, kind: mail ? 'graph-liste' : 'graph-matrix', fill() { const bs = [...el.querySelectorAll('button')]; bs.find(b => b.textContent === (g.directed ? 'gerichtet' : 'ungerichtet')).click(); bs.find(b => b.textContent === 'gewählt'.slice(0, 0) + 'gewichtet').click(); bs.find(b => b.textContent === '4').click(); const ins = [...el.querySelectorAll('input')]; if (mail) N.forEach((x, i) => ins[i].value = g.edges.filter(e => e[0] === x).map(e => e[1]).join(', ')); else N.forEach((x, i) => N.forEach((y, j) => ins[i * n + j].value = W[x + '|' + y] || 0)); },
    grade() { const okD = rDir.v === (g.directed ? 'gerichtet' : 'ungerichtet'), okW = rWt.v === 'gewichtet'; const [f, d] = gradeB(); const a = (okD ? 1 : 0) + (okW ? 1 : 0) + (rate.v || 0), got = a / 6 * (pts * .6) + f * pts * .4; return { got: r1(got), max: pts, detail: [(okD ? '✓' : '✗') + ' ' + (g.directed ? 'gerichtet' : 'ungerichtet'), (okW ? '✓' : '✗') + ' gewichtet', d, rate.v == null ? 'Zeichnung nicht bewertet (0 P.)' : 'Zeichnung: ' + rate.v + '/4'], estimate: true }; },
    solution() {
      const m = mail ? h('pre', {}, N.map(x => x + ' → ' + (g.edges.filter(e => e[0] === x).map(e => e[1]).join(', ') || '—')).join('\n')) : h('table', {}, h('tr', {}, h('th', {}), N.map(x => h('th', {}, x))), N.map(x => h('tr', {}, h('th', {}, x), N.map(y => h('td', {}, W[x + '|' + y] || 0)))));
      return h('div', { class: 'sol' }, h('p', {}, `${g.directed ? 'Gerichtet' : 'Ungerichtet'}, gewichtet.`), draw, m);
    },
  };
}
function randDij() {
  for (;;) {
    const e = [['s', 'a', rnd(1, 4)], ['s', 'b', rnd(2, 7)], ['s', 'c', rnd(7, 12)], ['a', 'b', rnd(1, 4)], ['b', 'c', rnd(2, 6)], ['b', 't', rnd(8, 12)], ['c', 't', rnd(3, 6)]];
    const g = { nodes: ['s', 'a', 'b', 'c', 't'], edges: e, directed: true }, d = dijkstra(g);
    // eindeutiger kürzester Weg und kein Gleichstand beim Auswählen
    const ok = d.rows.every(r => { const v = Object.keys(r.d).filter(k => !(r.done[k]) && r.d[k] < Infinity).map(k => r.d[k]).sort((x, y) => x - y); return new Set(v).size === v.length; }) && d.d.t < Infinity;
    if (ok) return g;
  }
}
function taskDijkstra(cfg, pts) {
  const g = (cfg && cfg.graph) || randDij(), ref = dijkstra(g), N = g.nodes;
  const done = {}, d = {}, pr = {}; N.forEach(n => d[n] = Infinity); d.s = 0;
  let step = 0, errs = 0, picks = 0; const log = h('tbody'), btns = h('div', { class: 'row' }), msg = h('p', { class: 'hint' }, 'Wähle in jedem Schritt den noch nicht festgelegten Knoten mit der kleinsten vorläufigen Distanz.');
  const showD = v => v === Infinity ? '∞' : v;
  const qs = () => '<' + N.filter(n => !done[n]).map(n => `(${n}:${showD(d[n])})`).join(', ') + '>';
  function row(u) { log.append(h('tr', {}, h('td', {}, step), h('td', {}, u), N.map(n => h('td', { class: done[n] ? 'ok-t' : '' }, showD(d[n]) + (done[n] ? '✓' : ''))), N.filter(n => n !== 's').map(n => h('td', {}, pr[n] || '–')), h('td', { class: 'hint' }, qs()))); }
  function draw() { btns.replaceChildren(...N.filter(n => !done[n]).map(n => h('button', { class: 'btn', type: 'button', onclick: () => choose(n) }, n))); }
  function choose(n) {
    picks++;
    const cand = N.filter(x => !done[x] && d[x] < Infinity).sort((a, b) => d[a] - d[b]);
    if (!cand.length) return;
    if (d[n] !== d[cand[0]]) { errs++; msg.textContent = `✗ ${n} hat d = ${showD(d[n])}. Gesucht: der kleinste vorläufige Wert (${d[cand[0]]} bei ${cand[0]}).`; msg.className = 'no-t'; return; }
    msg.className = 'ok-t'; msg.textContent = `✓ ${n} wird endgültig (d = ${d[n]}). Nachbarn werden aktualisiert.`;
    step++; done[n] = true; for (const [x, y, w] of g.edges) if (x === n && !done[y] && d[n] + w < d[y]) { d[y] = d[n] + w; pr[y] = n; }
    row(n); draw();
    if (N.every(x => done[x] || d[x] === Infinity)) { btns.replaceChildren(); msg.textContent += ' Fertig: trage Pfad und Länge ein.'; }
  }
  const iPath = h('input', { class: 't', placeholder: 'kürzester Pfad, z. B. s b c t', autocomplete: 'off', style: 'margin:6px 0' }), iLen = h('input', { class: 't', inputmode: 'numeric', placeholder: 'Länge', autocomplete: 'off', style: 'width:140px' });
  draw();
  const el = h('div', {}, h('p', { class: 'q' }, 'Gegeben ist der folgende Graph. Bestimme den kürzesten Pfad von s nach t mit dem Dijkstra-Algorithmus. Wie lang ist er? Schreibe die Zwischenschritte auf.'), dijkstraSvg(g), msg, btns,
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Schritt'), h('th', {}, 'gewählt'), N.map(n => h('th', {}, 'D(' + n + ')')), N.filter(n => n !== 's').map(n => h('th', {}, 'pred(' + n + ')')), h('th', {}, 'Q'))), log), iPath, iLen);
  return {
    el, pts, kind: 'dijkstra', fill() { ref.rows.forEach(r => [...btns.querySelectorAll('button')].find(b => b.textContent === r.u).click()); iPath.value = ref.path.join(' '); iLen.value = ref.d.t; },
    grade() {
      const okSteps = Math.max(0, 1 - errs / Math.max(picks, 1)), complete = N.every(x => done[x] || d[x] === Infinity);
      const okP = mark(iPath, same(letters(iPath.value).map(x => x.toLowerCase()), ref.path)), okL = mark(iLen, +iLen.value === ref.d.t);
      const got = (complete ? okSteps * 14 : 0) / 20 * pts + (okP ? 3 : 0) / 20 * pts + (okL ? 3 : 0) / 20 * pts;
      return { got: r1(got), max: pts, detail: [complete ? `Schritte: ${errs} Fehlgriffe` : 'Schritte nicht vollständig durchlaufen', (okP ? '✓' : '✗') + ' Pfad ' + ref.path.join(' '), (okL ? '✓' : '✗') + ' Länge ' + ref.d.t] };
    },
    solution() { return h('div', { class: 'sol' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Schritt'), h('th', {}, 'gewählt'), N.map(n => h('th', {}, 'D(' + n + ')')), N.filter(n => n !== 's').map(n => h('th', {}, 'pred(' + n + ')')), h('th', {}, 'Q'))), h('tbody', {}, ref.rows.map((r, i) => h('tr', {}, h('td', {}, i + 1), h('td', {}, r.u), N.map(n => h('td', { class: r.done[n] ? 'ok-t' : '' }, showD(r.d[n]) + (r.done[n] ? '✓' : ''))), N.filter(n => n !== 's').map(n => h('td', {}, r.pr[n] || '–')), h('td', { class: 'hint' }, '<' + N.filter(n => !r.done[n]).map(n => `(${n}:${showD(r.d[n])})`).join(', ') + '>'))))), h('p', { class: 'mono' }, `Pfad: ${ref.path.join(' → ')}, Länge ${ref.d.t}`)); },
  };
}
function taskAdt(cfg, pts) {
  const ops = (cfg && cfg.real) ? [['S', 'push', 1], ['S', 'push', 2], ['S', 'top'], ['S', 'pop'], ['S', 'top'], ['S', 'isEmpty'], ['Q', 'enter', 1], ['Q', 'enter', 2], ['Q', 'front'], ['Q', 'leave'], ['Q', 'front'], ['Q', 'isEmpty'], ['Q', 'enter', 3], ['Q', 'front']] : (() => {
    const o = [], vs = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]); let k = 0; const s = [], q = [];
    const gen = (T, add, show, rem) => { let c = 0; for (let i = 0; i < rnd(5, 7); i++) { const sz = T === 'S' ? s.length : q.length; const r = Math.random(); if (sz < 1 || r < .35) { const v = vs[k++ % 9]; o.push([T, add, v]); (T === 'S' ? s : q).push(v); } else if (r < .65) o.push([T, show]); else if (r < .85) { o.push([T, rem]); T === 'S' ? s.pop() : q.shift(); } else o.push([T, 'isEmpty']); } };
    gen('S', 'push', 'top', 'pop'); gen('Q', 'enter', 'front', 'leave'); return o;
  })();
  const S = [], Q = [], out = []; let src = 'Stack<Integer> stack = new ListStack<Integer>();\nQueue<Integer> queue = new ListQueue<Integer>();\n';
  for (const [T, op, v] of ops) {
    const obj = T === 'S' ? 'stack' : 'queue', A = T === 'S' ? S : Q;
    if (op === 'push' || op === 'enter') { src += `${obj}.${op}(${v});\n`; A.push(v); }
    else if (op === 'pop') { src += 'stack.pop();\n'; S.pop(); } else if (op === 'leave') { src += 'queue.leave();\n'; Q.shift(); }
    else if (op === 'isEmpty') { src += `System.out.println(${obj}.isEmpty());\n`; out.push(String(A.length === 0)); }
    else { src += `System.out.println(${obj}.${op}());\n`; out.push(String(T === 'S' ? S[S.length - 1] : Q[0])); }
  }
  // Sonderfall: Zugriff auf leere Struktur vermeiden
  if (out.some(x => x === 'undefined')) return taskAdt(cfg, pts);
  const ta = h('textarea', { spellcheck: 'false', placeholder: 'Ausgabe, eine Zeile pro println' });
  const el = h('div', {}, h('p', { class: 'q' }, 'Die Klasse Adt verwendet die ADTs Stapel (Stack: push, pop, top, isEmpty) und Warteschlange (Queue: enter, leave, front, isEmpty), intern auf einer doppelt verketteten Liste. Was gibt das Programm aus?'), h('pre', {}, src), ta);
  return {
    el, pts, kind: 'adt', fill() { ta.value = out.join('\n'); },
    grade() { const v = ta.value.trim().split(/\s*[\n,; ]+\s*/).filter(Boolean).map(x => x.toLowerCase()); const ok = same(v, out); mark(ta, ok); const hit = out.filter((x, i) => v[i] === x).length; return { got: r1(hit / out.length * pts), max: pts, detail: [`${hit}/${out.length} Zeilen richtig`, 'Richtig: ' + out.join(' ')] }; },
    solution() { return h('div', { class: 'sol' }, h('pre', {}, out.join('\n')), h('p', { class: 'hint' }, 'Stack = LIFO (top = zuletzt eingefügt), Queue = FIFO (front = zuerst eingefügt).')); },
  };
}
function task23(cfg, pts) {
  const seq = (cfg && cfg.seq) || shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 5); let root = null; const states = seq.map(k => { root = t23insert(root, k); return t23text(root); });
  const el = h('div', {}, h('p', { class: 'q' }, `Beginnend mit einem leeren 2-3-Suchbaum werden der Reihe nach ${seq.join(', ')} eingefügt. Zeichne den Baum nach jedem Einfügen (auf Papier).`), h('p', { class: 'hint' }, 'Regel: Blatt wird zum 3-Knoten; wird er zum 4-Knoten (3 Schlüssel), wandert der mittlere Schlüssel nach oben, der Knoten teilt sich.'));
  const rate = { v: null }, rateEl = h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Nach dem Aufdecken selbst bewerten:'), [0, 25, 50, 75, 100].map(k => h('button', { class: 'btn', type: 'button', onclick: e => { rate.v = k; [...rateEl.querySelectorAll('button')].forEach(b => b.classList.remove('sel')); e.target.classList.add('sel'); } }, k + '%')));
  el.append(rateEl);
  return { el, pts, kind: '23', grade() { return { got: r1((rate.v || 0) / 100 * pts), max: pts, detail: ['Selbstbewertung ' + (rate.v == null ? '–' : rate.v + '%')] }; }, solution() { return h('div', { class: 'sol' }, states.map((s, i) => h('div', {}, h('b', { class: 'mono' }, `nach ${seq[i]}:`), h('pre', {}, s))), h('p', { class: 'hint' }, 'Darstellung: Ebene für Ebene, [a|b] = 3-Knoten.')); } };
}

/* ---------- generic runner ---------- */
const TRAIN = [
  ['sort', 'Sortier-Traces', 'Selection / Insertion / Bubble: Zustand nach jeder Iteration', c => taskSort(c, 6)],
  ['bigO', 'O-Notation + Beweis', 'f(n) → Klasse, dann c und n₀', c => taskBigO(c, 5)],
  ['code', 'Java: Liste / Baum', 'getMax, getMin, getInt, BST getMax', c => taskCode(c, 9)],
  ['adt', 'Stack / Queue Ausgabe', 'Was gibt das Programm aus?', c => taskAdt(c, 7)],
  ['tree', 'Binärbaum', 'Wurzel, Blätter, Eltern/Kinder, Pre/In/Post', c => taskTree(c, 10)],
  ['graph', 'Graph: Matrix / Liste', 'Eisenbahnnetz oder E-Mail-Graph', c => taskGraph(c, 10)],
  ['dijkstra', 'Dijkstra', 'Schritt für Schritt auswählen, Pfad + Länge', c => taskDijkstra(c, 20)],
  ['t23', '2-3-Suchbaum', 'Einfügen mit Aufspalten', c => task23(c, 10)],
];
function runTask(def, cfg, back) {
  let comp = def[3](cfg), graded = false;
  const res = h('div', {}), sol = h('div', {});
  const check = h('button', { class: 'btn primary', type: 'button', onclick: () => { const r = comp.grade(); graded = true; bump(def[0], r.got >= r.max * 0.8); res.replaceChildren(h('div', { class: 'card ' + (r.got >= r.max * .8 ? 'pass' : 'fail') }, h('div', { class: 'score' }, `${r.got} / ${r.max} P.` + (r.estimate ? ' (Schätzung)' : '')), r.detail.map(x => h('div', { class: 'mono' }, x)))); } }, 'Prüfen');
  const show = h('button', { class: 'btn', type: 'button', onclick: () => sol.replaceChildren(comp.solution()) }, 'Lösung zeigen');
  const next = h('button', { class: 'btn', type: 'button', onclick: () => runTask(def, null, back) }, 'Neue Aufgabe');
  setPage(h('h1', {}, def[1]), h('div', { class: 'card' }, comp.el), h('div', { class: 'row' }, check, show, next, h('button', { class: 'btn ghost', type: 'button', onclick: back }, 'Zurück')), res, sol);
}
function viewTrain() {
  setPage(h('h1', {}, 'Trainer'), h('p', { class: 'lead' }, 'Jede Aufgabe wird zufällig erzeugt und automatisch geprüft. So übst du genau die Aufgabentypen, die jedes Jahr in der Klausur vorkommen.'),
    h('div', { class: 'grid' }, TRAIN.map(d => { const r = ST.runs[d[0]]; return h('button', { class: 'tile', onclick: () => runTask(d, null, viewTrain) }, h('b', {}, d[1]), h('span', {}, d[2]), r ? h('div', { class: 'hint' }, `${r.ok}/${r.n} sicher gelöst`) : null); })));
}

/* ---------- mock: exact protocol structure ---------- */
const MOCK_MIN = 60;
function realMock() {
  return [
    ['Aufgabe 1 · Sortieren', taskSort({ kind: 'selection', arr: [2, 9, 5, 7, 8, 1, 3], desc: true }, 6)],
    ['Aufgabe 2 · O-Notation', taskBigO({ terms: [[5, 3], [4, 1], [-3, 0]] }, 5)],
    ['Aufgabe 3 · Java', taskCode({ id: 'getMax' }, 9)],
    ['Aufgabe 4 · Binärbaum', taskTree({ tree: { v: 'E', l: { v: 'B', l: { v: 'A' }, r: { v: 'C', r: { v: 'D' } } }, r: { v: 'G', l: { v: 'F' }, r: { v: 'H', r: { v: 'I' } } } } }, 10)],
    ['Aufgabe 5 · Graph (Eisenbahn)', taskGraph({ mail: false, graph: { nodes: ['A', 'B', 'C', 'D', 'E'], directed: false, edges: [['A', 'D', 90], ['B', 'D', 30], ['C', 'D', 35], ['C', 'E', 50], ['D', 'E', 25]] } }, 10)],
    ['Aufgabe 6 · Dijkstra', taskDijkstra({ graph: { nodes: ['s', 'a', 'b', 'c', 't'], directed: true, edges: [['s', 'a', 2], ['s', 'b', 3], ['s', 'c', 9], ['a', 'b', 2], ['b', 'c', 5], ['b', 't', 10], ['c', 't', 4]] } }, 20)],
  ];
}
function randomMock() {
  return [
    ['Aufgabe 1 · Sortieren', taskSort({ kind: pick(['selection', 'insertion']), desc: Math.random() < .4 }, 6)],
    ['Aufgabe 2 · O-Notation', taskBigO(null, 5)],
    ['Aufgabe 3 · Java / ADT', Math.random() < .5 ? taskCode(null, 9) : taskAdt(null, 9)],
    ['Aufgabe 4 · Baum', taskTree(null, 10)],
    ['Aufgabe 5 · Graph', taskGraph(null, 10)],
    ['Aufgabe 6 · Dijkstra', taskDijkstra(null, 20)],
  ];
}
let mockTimer = null;
function viewMock() {
  clearInterval(mockTimer);
  const best = ST.mocks.length ? Math.max(...ST.mocks.map(m => m.got)) : null;
  setPage(h('h1', {}, 'Probeklausur'), h('p', { class: 'lead' }, 'Wie im Protokoll: 6 Aufgaben, 60 Punkte, 60 Minuten. Punkte pro Aufgabe nach WS 2025/26: 6 · 5 · 9 · 10 · 10 · 20. Kein Hilfsmittel bekannt (bitte bestätigen).'),
    h('div', { class: 'card' }, h('table', {}, h('tr', {}, ['Aufgabe', 'Thema', 'Punkte'].map(x => h('th', {}, x))), [['1', 'Sortier-Trace', 6], ['2', 'O-Notation + Beweis', 5], ['3', 'Java (Liste/Baum) oder ADT-Ausgabe', 9], ['4', 'Binärbaum', 10], ['5', 'Graph (Matrix/Liste)', 10], ['6', 'Dijkstra', 20], ['', 'Summe', 60]].map(r => h('tr', {}, r.map(c => h('td', {}, c))))), best != null ? h('p', { class: 'hint' }, `Bestes Ergebnis bisher: ${best} / 60`) : null),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => startMock(realMock, 'WS 2025/26 (Originalaufgaben)') }, 'Klausur WS 2025/26 (Original)'), h('button', { class: 'btn', onclick: () => startMock(randomMock, 'Zufallsvariante') }, 'Zufallsvariante (neue Zahlen)')),
    h('p', { class: 'hint' }, 'Zufallsvarianten erzeugen neue Arrays, Bäume, Graphen und Polynome in derselben Struktur.'));
}
function startMock(make, label) {
  const parts = make(); let left = MOCK_MIN * 60, finished = false;
  const timer = h('span', { class: 'timer' }), fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const finish = () => {
    if (finished) return; finished = true; clearInterval(mockTimer);
    const rs = parts.map(([t, c]) => [t, c.grade(), c]); const got = r1(rs.reduce((s, r) => s + r[1].got, 0));
    ST.mocks.push({ t: Date.now(), label, got }); rs.forEach(([t, r, c]) => { bump(c.kind, r.got >= r.max * .8); }); save();
    setPage(h('h1', {}, 'Ergebnis'), h('div', { class: 'card ' + (got >= 30 ? 'pass' : 'fail') }, h('div', { class: 'score' }, `${got} / 60 Punkte`), h('p', { class: 'hint' }, `${label} · Zeit genutzt: ${fmt(MOCK_MIN * 60 - left)} von ${MOCK_MIN}:00`)),
      rs.map(([t, r, c]) => h('div', { class: 'card ' + (r.got >= r.max * .8 ? 'pass' : 'fail') }, h('h3', {}, `${t}: ${r.got} / ${r.max}${r.estimate ? ' (Schätzung)' : ''}`), r.detail.map(x => h('div', { class: 'mono' }, x)), h('details', {}, h('summary', {}, 'Lösung'), c.solution()))),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: viewMock }, 'Fertig')));
  };
  const tick = () => { left--; timer.textContent = fmt(left); if (left <= 0) finish(); };
  timer.textContent = fmt(left); mockTimer = setInterval(tick, 1000);
  setPage(h('div', { class: 'row' }, h('h1', {}, 'Klausur'), timer), parts.map(([t, c]) => h('div', { class: 'card' }, h('h2', {}, `${t} (${c.pts} P.)`), c.el)),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: finish }, 'Abgeben und auswerten'), h('button', { class: 'btn ghost', onclick: () => { clearInterval(mockTimer); viewMock(); } }, 'Abbrechen')));
}

/* ---------- protocol memorize ---------- */
let PROTO = null, CHEAT = null;
const load = (u) => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); });
function figNode(f) {
  if (!f) return null;
  if (f.type === 'tree') return treeSvg(f.root);
  if (f.type === 'array') return h('pre', {}, '(' + f.values.join(', ') + ')');
  if (f.type === 'graph') { const N = f.nodes; const pos = {}; N.forEach((n, i) => { const a = i / N.length * 2 * Math.PI - Math.PI / 2; pos[n] = [200 + 130 * Math.cos(a), 115 + 85 * Math.sin(a)]; }); if (N.includes('s') && N.includes('t')) return graphSvg(f, POSD, 420, 230); return graphSvg(f, pos, 400, 230); }
  return null;
}
function viewProto(sel) {
  if (!PROTO) return load('data/protocol.json').then(d => { PROTO = d; viewProto(sel); }).catch(() => setPage(h('h1', {}, 'Protokoll'), h('p', { class: 'no-t' }, 'Daten konnten nicht geladen werden.')));
  const ex = PROTO.exams, cur = ex.find(e => e.id === sel) || ex[0];
  const all = ex.flatMap(e => e.tasks), nk = all.filter(t => ST.known[t.id]).length;
  const cnt = {}; all.forEach(t => cnt[t.origin] = (cnt[t.origin] || 0) + 1);
  setPage(h('h1', {}, 'Protokoll · alle Aufgaben mit Lösung'), h('p', { class: 'lead' }, `${all.length} Aufgaben aus ${ex.length} Klausuren. Gemerkt: ${nk}/${all.length}. Herkunft: ${Object.entries(cnt).map(([k, v]) => k + ' ' + v).join(' · ')}.`),
    h('div', { class: 'bar' }, h('i', { style: `width:${nk / all.length * 100}%` })),
    h('div', { class: 'row' }, ex.map(e => h('button', { class: 'btn' + (e.id === cur.id ? ' sel' : ''), onclick: () => viewProto(e.id) }, e.label.split(' (')[0]))),
    h('p', { class: 'hint' }, cur.label + ' · ' + cur.pts + ' P.'),
    cur.tasks.map(t => { const hid = h('div', { class: 'sol hid', onclick: e => e.currentTarget.classList.remove('hid') }, ...(t.solution || []).map(l => h('div', { class: 'mono' }, l)), t.code ? h('pre', {}, t.code) : null, t.rule ? h('p', { class: 'hint' }, t.rule) : null);
      return h('div', { class: 'card' }, h('h3', {}, `Aufgabe ${t.no} · ${t.title} `, h('span', { class: 'hint' }, `(${t.pts} P.)`)), h('span', { class: 'tag ' + (t.origin === 'protocol' ? 'p' : 'd') }, t.origin), h('span', { class: 'hint' }, t.src || ''), h('p', { class: 'q' }, t.q), figNode(t.fig), h('p', { class: 'hint' }, 'Tippe auf die Lösung zum Aufdecken.'), hid,
        h('div', { class: 'row' }, h('button', { class: 'btn ' + (ST.known[t.id] ? 'good' : ''), onclick: () => { ST.known[t.id] = !ST.known[t.id]; save(); viewProto(cur.id); } }, ST.known[t.id] ? '✓ gemerkt' : 'Kann ich'))); }));
}

/* ---------- cheat sheet ---------- */
function viewCheat() {
  if (!CHEAT) return load('data/cheat.json').then(d => { CHEAT = d; viewCheat(); }).catch(() => setPage(h('h1', {}, 'Spickzettel'), h('p', { class: 'no-t' }, 'Daten konnten nicht geladen werden.')));
  setPage(h('h1', {}, 'Spickzettel'), h('div', { class: 'card' }, h('h3', {}, 'Zeitplan 60 Minuten'), h('div', { class: 'mono' }, 'A1 Sortieren 6P ≈ 6 Min · A2 O-Notation 5P ≈ 5 Min · A3 Java 9P ≈ 9 Min · A4 Baum 10P ≈ 8 Min · A5 Graph 10P ≈ 8 Min · A6 Dijkstra 20P ≈ 18 Min · 6 Min Puffer')),
    CHEAT.sections.map(s => h('div', {}, h('h2', {}, s.title), s.cards.map(c => h('div', { class: 'card' }, h('h3', {}, c.h), c.lines.map(l => h('div', {}, '• ' + l)), c.code ? h('pre', {}, c.code) : null)))),
    CHEAT.coverage ? h('div', { class: 'card' }, h('h3', {}, 'Abdeckung der Quellen'), h('div', { class: 'hint' }, 'In den Drive-Folien: ' + (CHEAT.coverage.in_drive || []).join(', ')), h('div', { class: 'or-t' }, 'Nicht in den vorliegenden Unterlagen: ' + (CHEAT.coverage.missing_in_drive || []).join(', '))) : null,
    h('h2', {}, 'Fragen & Antworten'), (CHEAT.qa || []).map(q => h('details', {}, h('summary', {}, q.q), h('p', {}, q.a))));
}

/* ---------- weaknesses / home ---------- */
function viewWeak() {
  const ks = TRAIN.filter(d => (ST.miss[d[0]] || 0) > 0).sort((a, b) => ST.miss[b[0]] - ST.miss[a[0]]);
  setPage(h('h1', {}, 'Schwächen'), ks.length ? h('div', { class: 'grid' }, ks.map(d => h('button', { class: 'tile', onclick: () => runTask(d, null, viewWeak) }, h('b', {}, d[1]), h('span', {}, `${ST.miss[d[0]]} offene Fehler`)))) : h('p', { class: 'lead' }, 'Noch keine Fehler gespeichert. Löse Trainer-Aufgaben, dann erscheinen hier deine schwachen Typen.'));
}
function viewHome() {
  const dd = Math.ceil((EXAM - Date.now()) / 864e5), unknown = !PROTO;
  const go = id => () => { location.hash = '#' + id; };
  setPage(h('h1', {}, 'Algorithmen und Datenstrukturen'), h('p', { class: 'lead' }, `Klausur: 60 Minuten, 60 Punkte · voraussichtlich Di 22.12.2026 (${dd > 0 ? 'noch ' + dd + ' Tage' : 'heute/vorbei'}; Uhrzeit unbestätigt)`),
    h('div', { class: 'card' }, h('b', {}, 'Jedes Jahr dieselben 6 Aufgaben'), h('p', { class: 'hint' }, '1 Sortier-Trace · 2 O-Notation mit Beweis · 3 Java auf Liste/Baum oder ADT-Ausgabe · 4 Binärbaum (Pre/In/Post) · 5 Graph als Matrix/Liste · 6 Dijkstra (20 P.). Quelle: Gedächtnisprotokolle 2020/21 bis 2025/26.'), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: go('mock') }, 'Probeklausur'), h('button', { class: 'btn', onclick: go('train') }, 'Trainer'), h('button', { class: 'btn', onclick: go('proto') }, 'Alle Aufgaben + Lösungen'))),
    h('div', { class: 'grid' }, TRAIN.map(d => h('button', { class: 'tile', onclick: () => runTask(d, null, viewHome) }, h('b', {}, d[1]), h('span', {}, d[2])))),
    h('p', { class: 'hint' }, 'Offene Punkte: Hilfsmittel und Uhrzeit der Klausur unbestätigt. Folien zu Bäumen, Graphen und Dijkstra liegen im Drive nicht vor (nur Vorlesung 0–4); Lösungen dazu sind nach Standard-Algorithmen berechnet.'));
}

/* ---------- router ---------- */
const R = { home: viewHome, mock: viewMock, proto: () => viewProto(), train: viewTrain, weak: viewWeak, cheat: viewCheat };
function route() { clearInterval(mockTimer); const r = (location.hash || '#home').slice(1); document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === r)); (R[r] || viewHome)(); }
window.addEventListener('hashchange', route); route();
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { const b = h('button', { class: 'btn primary', style: 'position:fixed;left:12px;right:12px;top:12px;z-index:9', onclick: () => location.reload() }, 'Neue Version, tippen zum Neuladen'); document.body.append(b); } });
}
window.__algo = { taskSort, taskBigO, taskCode, taskTree, taskGraph, taskAdt, taskDijkstra, task23, CODE,  selectionStates, insertionStates, bubbleStates, dijkstra, t23insert, t23text, pre, ino, post };

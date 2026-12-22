/**
 * Pictures from plain data. A figure is { k: kind, ... , cap? }; content files only hold the data.
 * HTML kinds wrap on phones, SVG kinds scale; everything uses the theme colours.
 */
import { h, sv } from './ui.js';

let uid = 0;
const TONE = { g: 'var(--ac)', b: 'var(--bl)', o: 'var(--or)', r: 'var(--rd)', p: 'var(--pu)', m: 'var(--mut)' };
const tone = (t) => TONE[t] || t || null;
const r1 = (v) => Math.round(v * 10) / 10;
export const de = (v, d = 2) => Number(v).toLocaleString('de-DE', { maximumFractionDigits: d });

const bold = (s) => String(s).split(/(\*\*[^*]+\*\*)/).map((t) => (t.startsWith('**') && t.length > 4 ? h('b', {}, t.slice(2, -2)) : t));
const box = (x, cls = '') => { const [a, b, t] = Array.isArray(x) ? x : [x]; return h('div', { class: 'f-box ' + cls, style: t ? `--t:${tone(t)}` : null }, h('b', {}, a), b ? h('span', {}, bold(b)) : null); };

/* ---------- SVG helpers ---------- */
const T = (x, y, s, o = {}) => sv('text', { x: r1(x), y: r1(y), 'text-anchor': o.a || 'middle', class: o.c || null, style: o.t ? `fill:${tone(o.t)}` : null }, s);
export function wrap(s, n) {
  const out = []; let l = '';
  for (const w of String(s).split(/\s+/)) { if (l && (l + ' ' + w).length > n) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; }
  if (l) out.push(l); return out;
}
const lines = (x, y, s, n, o = {}) => { const L = wrap(s, n), d = o.d || 15; return L.map((t, i) => T(x, y + (i - (L.length - 1) / 2) * d + 4.5, t, o)); };
const line = (a, b, c, d, cls = 'ln', m) => sv('line', { x1: r1(a), y1: r1(b), x2: r1(c), y2: r1(d), class: cls, 'marker-end': m ? `url(#${m})` : null });
const rect = (x, y, w, hh, o = {}) => sv('rect', { x: r1(x), y: r1(y), width: r1(w), height: r1(hh), rx: o.rx ?? 6, class: o.c || 'nd', style: o.t ? `stroke:${tone(o.t)}` : null });
function svg(W, H, label, kids, o = {}) {
  const id = 'ar' + ++uid, body = kids(id);
  const el = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dia', role: 'img', 'aria-label': label, style: `max-width:${o.max || W}px;${o.min ? `min-width:${o.min}px` : ''}` },
    sv('defs', {}, sv('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, sv('path', { d: 'M0 0 L10 5 L0 10 z', class: 'ah' }))), body);
  return o.min ? h('div', { class: 'tbl-scroll' }, el) : el;
}

/* ---------- curves with axes ---------- */
function curve(f) {
  const W = 420, H = f.H || 250, L = 44, B = 36, R = 14, O = 16, all = f.s.flatMap((s) => s.p);
  const x0 = f.x0 ?? 0, x1 = f.x1 ?? Math.max(...all.map((p) => p[0])), y0 = f.y0 ?? Math.min(0, ...all.map((p) => p[1])), y1 = f.y1 ?? Math.max(...all.map((p) => p[1])) * 1.08;
  const X = (v) => L + (v - x0) / (x1 - x0) * (W - L - R), Y = (v) => H - B - (v - y0) / (y1 - y0) * (H - B - O);
  return svg(W, H, f.alt || `${f.y} über ${f.x}`, (ar) => [
    line(L, H - B, W - 4, H - B, 'ax', ar), line(L, H - B, L, 6, 'ax', ar), y0 < 0 ? line(L, Y(0), W - R, Y(0), 'gl') : null,
    T((L + W) / 2, H - 6, f.x, { c: 'sm' }), sv('text', { transform: `translate(13 ${(H - B) / 2}) rotate(-90)`, 'text-anchor': 'middle', class: 'sm' }, f.y),
    (f.xt || []).map(([v, t]) => [line(X(v), H - B, X(v), H - B + 4, 'ax'), T(X(v), H - B + 16, t, { c: 'sm' })]), (f.yt || []).map(([v, t]) => [line(L - 4, Y(v), L, Y(v), 'ax'), T(L - 6, Y(v) + 4, t, { a: 'end', c: 'sm' })]),
    (f.v || []).map(([v, t, c]) => [sv('line', { x1: r1(X(v)), x2: r1(X(v)), y1: O, y2: H - B, class: 'gl', style: c ? `stroke:${tone(c)}` : null }), t ? T(X(v), O - 4, t, { c: 'sm', t: c }) : null]),
    (f.hz || []).map(([v, t, c]) => [sv('line', { x1: L, x2: W - R, y1: r1(Y(v)), y2: r1(Y(v)), class: 'gl', style: c ? `stroke:${tone(c)}` : null }), t ? T(W - R, Y(v) - 5, t, { a: 'end', c: 'sm', t: c }) : null]),
    f.s.map((s) => sv('path', { d: s.p.map((p, i) => (i ? 'L' : 'M') + r1(X(p[0])) + ' ' + r1(Y(p[1]))).join(''), class: 'cu', style: `stroke:${tone(s.c) || 'var(--bl)'}${s.dash ? ';stroke-dasharray:6 5' : ''}` })),
    f.s.map((s) => { if (!s.l) return null; const [px, py] = s.at || s.p.at(-1); return T(Math.min(W - R - 2, X(px)), Math.max(12, Y(py) - 8), s.l, { a: s.a || 'end', c: 'lb', t: s.c || 'b' }); }),
    (f.m || []).map(([x, y, t, c, dx, dy]) => [sv('circle', { cx: r1(X(x)), cy: r1(Y(y)), r: 4.5, class: 'pt', style: c ? `fill:${tone(c)}` : null }), t ? T(X(x) + (dx ?? 8), Y(y) + (dy ?? -9), t, { a: dx < 0 ? 'end' : 'start', c: 'lb' }) : null])]);
}

/* ---------- entity relationship diagram (Chen), entities in a row ---------- */
function er(f) {
  const S = 262, W = f.e.length * S, my = 130, H = 260, cx = (i) => S / 2 + i * S, idx = (n) => f.e.findIndex((e) => e.n === n);
  const slot = [[-68, -52], [68, -52], [0, -96], [-68, 52], [68, 52], [0, 96]];
  return svg(W, H, 'ER-Diagramm: ' + f.r.map((r) => `${r[0]} ${r[1]} zu ${r[3]} ${r[4]}`).join(', '), () => [
    f.r.map(([a, ca, name, cb, b]) => { const i = idx(a), j = idx(b), x = (cx(i) + cx(j)) / 2, w = 44, d = j > i ? 1 : -1;
      return [line(cx(i) + 52 * d, my, x - w * d, my), line(x + w * d, my, cx(j) - 52 * d, my), sv('path', { d: `M${x - w} ${my}L${x} ${my - 27}L${x + w} ${my}L${x} ${my + 27}Z`, class: 'nd re' }), lines(x, my, name, 11, { c: 'sm', d: 12 }), T(cx(i) + 62 * d, my - 8, ca, { c: 'card' }), T(cx(j) - 62 * d, my - 8, cb, { c: 'card' })]; }),
    f.e.map((e, i) => { const x = cx(i); return [e.a.map((a, k) => { const key = a.startsWith('*'), t = key ? a.slice(1) : a, [dx, dy] = slot[k], w = Math.max(30, t.length * 3.7 + 9);
      return [line(x + dx * 0.4, my + Math.sign(dy) * 17, x + dx, my + dy - Math.sign(dy) * 13), sv('ellipse', { cx: x + dx, cy: my + dy, rx: r1(Math.min(63, w)), ry: 15, class: 'nd at' }), sv('text', { x: x + dx, y: my + dy + 4, 'text-anchor': 'middle', class: 'sm' + (key ? ' key' : '') }, t)]; }),
      rect(x - 52, my - 18, 104, 36, { rx: 2, c: 'nd en' }), T(x, my + 5, e.n, { c: 'lb' })]; })], { min: Math.min(W, f.e.length > 2 ? 640 : 460), max: W });
}

/* ---------- database tables with keys ---------- */
const db = (f) => h('div', { class: 'f-db' }, f.t.map((t) => h('div', { class: 'f-tab' }, h('b', {}, t.n), t.c.map((c) => { const pk = c.includes('*'), fk = c.includes('>'), [n, to] = c.replace(/[*>]/g, '').split('→');
  return h('span', { class: (pk ? 'pk ' : '') + (fk ? 'fk' : '') }, h('u', { class: pk ? 'on' : '' }, n.trim()), pk || fk ? h('small', {}, [pk ? 'PK' : '', fk ? `FK → ${(to || '').trim()}` : ''].filter(Boolean).join(', ')) : null); }))));

/* ---------- event-driven process chain ---------- */
function epk(f) {
  const NW = 148, NH = 46, G = 22, HG = 16, R = 14, sym = { XOR: '×', UND: '∧', ODER: '∨' };
  const size = (seq) => { let w = NW, hh = 0; seq.forEach((n, i) => { const s = one(n); w = Math.max(w, s.w); hh += s.h + (i ? G : 0); }); return { w, h: hh }; };
  const one = (n) => { if (typeof n === 'string') return { w: NW, h: NH }; const b = n.b.map(size); return { w: b.reduce((s, x) => s + x.w, 0) + HG * (b.length - 1), h: R * 2 + G + Math.max(...b.map((x) => x.h)) + (n.j ? G + R * 2 : 0) }; };
  const out = [], tot = size(f.s), W = tot.w + 16, H = tot.h + 16;
  return svg(W, H, 'Ereignisgesteuerte Prozesskette', (ar) => {
    const seqAt = (seq, x, y) => { let last = null; for (const n of seq) { if (last != null) out.push(line(x, last, x, last + G, 'ln', ar)); const y0 = last == null ? y : last + G; last = nodeAt(n, x, y0); } return last ?? y; };
    const con = (x, y, t) => out.push(sv('circle', { cx: x, cy: y + R, r: R, class: 'nd co' }), T(x, y + R + 6, sym[t], { c: 'lb' }));
    function nodeAt(n, x, y) {
      if (typeof n === 'string') { const ev = n[0] === 'E', t = n.slice(2), a = x - NW / 2, b = x + NW / 2, m = y + NH / 2;
        out.push(ev ? sv('path', { d: `M${a} ${m}L${a + 14} ${y}L${b - 14} ${y}L${b} ${m}L${b - 14} ${y + NH}L${a + 14} ${y + NH}Z`, class: 'nd ev' }) : rect(a, y, NW, NH, { rx: 12, c: 'nd fu' }), lines(x, m, t, ev ? 18 : 20, { c: 'sm', d: 13 })); return y + NH; }
      con(x, y, n.x); const b = n.b.map(size), w = b.reduce((s, q) => s + q.w, 0) + HG * (b.length - 1), top = y + R * 2 + G, maxH = Math.max(...b.map((q) => q.h)), jy = top + maxH + G; let l = x - w / 2;
      n.b.forEach((seq, i) => { const bx = l + b[i].w / 2; l += b[i].w + HG; out.push(sv('path', { d: `M${x + Math.sign(bx - x) * R} ${y + R}L${bx} ${y + R}L${bx} ${seq.length || !n.j ? top : jy + R}`, class: 'ln', fill: 'none', 'marker-end': seq.length ? `url(#${ar})` : null }));
        const e = seq.length ? seqAt(seq, bx, top) : jy + R; if (n.j) out.push(sv('path', { d: `M${bx} ${e}L${bx} ${jy + R}L${x + Math.sign(bx - x) * R} ${jy + R}`, class: 'ln', fill: 'none', 'marker-end': `url(#${ar})` })); });
      if (n.j) { con(x, jy, n.j === true ? n.x : n.j); return jy + R * 2; } return top + maxH;
    }
    seqAt(f.s, W / 2, 8); return out;
  }, { min: Math.min(W, W > 480 ? 560 : 300), max: W });
}

/* ---------- process states ---------- */
const states = (f) => svg(420, f.four ? 250 : 200, 'Zustände eines Prozesses', (ar) => {
  const P = { L: [90, 42], B: [330, 42], W: [210, 160], I: [370, 215] }, N = (k, a, b, t) => [rect(P[k][0] - 58, P[k][1] - 20, 116, 40, { rx: 20, t }), T(P[k][0], P[k][1] + (b ? 0 : 5), a, { c: 'lb' }), b ? T(P[k][0], P[k][1] + 13, b, { c: 'sm' }) : null];
  return [line(272, 32, 150, 32, 'ln', ar), T(211, 25, '1 zugeteilt', { c: 'sm' }), line(148, 52, 270, 52, 'ln', ar), T(211, 68, '2 verdrängt', { c: 'sm' }), line(105, 63, 175, 139, 'ln', ar), T(98, 112, '3 wartet', { c: 'sm' }), T(98, 125, 'auf E/A', { c: 'sm' }), line(245, 139, 315, 63, 'ln', ar), T(325, 112, '4 Ereignis', { c: 'sm' }), T(325, 125, 'da', { c: 'sm' }),
    N('L', 'laufend', 'running', 'g'), N('B', 'bereit', 'ready', 'b'), N('W', 'wartend', 'blockiert', 'o'), f.four ? [line(385, 195, 385, 64, 'ln', ar), T(404, 150, 'Start', { c: 'sm' }), N('I', 'inaktiv', '', 'm')] : null];
});

const KINDS = {
  /** steps in a row */
  flow: (f) => h('div', { class: 'f-flow' + (f.v ? ' v' : f.n.length > 4 ? ' many' : '') }, f.n.map((x, i) => [i ? h('i', { class: 'f-arr', 'aria-hidden': 'true' }) : null, box(x)]), f.back ? h('div', { class: 'f-back' }, '↩ ' + f.back) : null),
  /** layers, widest at the bottom with up:true */
  stack: (f) => h('div', { class: 'f-stack' }, f.n.map((x, i) => { const n = f.n.length, w = f.flat ? 100 : f.up ? 46 + (54 * (i + 1)) / n : 100 - (44 * i) / n, b = box(x); b.style.width = r1(w) + '%'; return b; }), f.side ? h('div', { class: 'hint' }, f.side) : null),
  /** four fields: top left, top right, bottom left, bottom right */
  quad: (f) => h('div', { class: 'f-quad' }, h('div', { class: 'f-y' }, h('span', {}, f.y)), h('div', { class: 'f-cells' }, f.c.map((c) => box(c))), h('div', { class: 'f-x' }, f.x)),
  cmp: (f) => h('div', { class: 'tbl-scroll' }, h('table', { class: 'f-cmp' }, h('tr', {}, f.h.map((c) => h('th', {}, c))), f.r.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', {}, bold(c))))))),
  tree: (f) => h('div', { class: 'f-tree' }, box(f.n, 'root'), h('div', { class: 'f-kids' }, f.c.map((c) => h('div', { class: 'f-kid' }, box(Array.isArray(c) ? c[0] : c), Array.isArray(c) && c[1] ? h('ul', {}, c[1].map((x) => h('li', {}, bold(x)))) : null)))),
  cycle: (f) => svg(420, 290, 'Kreislauf: ' + f.n.join(', '), (ar) => { const n = f.n.length, P = f.n.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [210 + 142 * Math.cos(a), 145 + 108 * Math.sin(a), a]; });
    const arc = (i) => { const pt = (t) => [210 + 142 * Math.cos(t), 145 + 108 * Math.sin(t)], a0 = P[i][2], st = (2 * Math.PI) / n, s = pt(a0 + st * 0.38), e = pt(a0 + st * 0.62); return sv('path', { d: `M${r1(s[0])} ${r1(s[1])}A142 108 0 0 1 ${r1(e[0])} ${r1(e[1])}`, class: 'ln', fill: 'none', 'marker-end': `url(#${ar})` }); };
    return [P.map((_, i) => arc(i)), P.map(([x, y], i) => [rect(x - 62, y - 21, 124, 42, { rx: 10, t: i ? null : 'g' }), lines(x, y, f.n[i], 17, { c: 'sm', d: 13 })]), f.mid ? lines(210, 145, f.mid, 20, { c: 'lb' }) : null]; }),
  tri: (f) => svg(420, 250, 'Dreieck: ' + f.n.map((x) => x[0]).join(', '), (ar) => { const P = [[210, 48], [84, 196], [336, 196]]; return [[[0, 1], [1, 2], [2, 0]].map(([a, b]) => { const [x, y] = P[a], [u, v] = P[b], L = Math.hypot(u - x, v - y), d = a === 1 ? 80 : 56; return sv('line', { x1: r1(x + (u - x) / L * d), y1: r1(y + (v - y) / L * d), x2: r1(u - (u - x) / L * d), y2: r1(v - (v - y) / L * d), class: 'ln', 'marker-end': `url(#${ar})`, 'marker-start': `url(#${ar})` }); }),
    f.n.map(([a, b, t], i) => [rect(P[i][0] - 78, P[i][1] - 34, 156, 72, { rx: 14, t }), T(P[i][0], P[i][1] - 14, a, { c: 'lb' }), lines(P[i][0], P[i][1] + 12, b, 25, { c: 'sm', d: 13 })]), f.mid ? lines(210, 142, f.mid, 14, { c: 'lb', t: 'o' }) : null]; }),
  curve, er, epk, db, states,
  bars: (f) => { const m = f.max || Math.max(...f.n.map((x) => x[1])); return h('div', { class: 'f-bars' + (f.n.some((x) => x[0].length > 18) ? ' long' : '') }, f.n.map(([a, v, t, c]) => h('div', {}, h('span', {}, a), h('i', { style: `width:${r1(Math.max(1, (v / m) * 100))}%;background:${tone(c) || 'var(--bl)'}` }), h('b', {}, t ?? de(v))))); },
  /** rows [name, [[from, to], ...]] */
  gantt: (f) => { const L = 34, W = 420, u = (W - L - 10) / f.t, H = f.r.length * 32 + 30; return svg(W, H, 'Zeitplan', () => [Array.from({ length: Math.floor(f.t / (f.st || 1)) + 1 }, (_, i) => i * (f.st || 1)).map((v) => [line(L + v * u, 4, L + v * u, H - 22, 'gl'), T(L + v * u, H - 6, v, { c: 'sm' })]), f.r.map(([n, b, c], i) => [T(14, i * 32 + 24, n, { c: 'lb' }), b.map(([a, z]) => rect(L + a * u, i * 32 + 8, (z - a) * u, 22, { rx: 4, c: 'gb', t: c || ['g', 'b', 'o', 'p'][i % 4] }))])]); },
  bits: (f) => h('div', { class: 'f-bits' }, f.g.map(([b, l, c]) => h('div', { style: `--t:${tone(c)}` }, h('code', {}, b), h('span', {}, l)))),
  sim: (f) => SIMS[f.id](),
};

/* ---------- sliders to play with ---------- */
function sim(title, sliders, fn) {
  const v = Object.fromEntries(sliders.map((s) => [s.id, s.v])), out = h('div', {}), show = () => { const { out: o, fig: g, say } = fn(v); out.replaceChildren(h('div', { class: 'f-out' }, o.map(([a, b]) => h('div', {}, h('span', {}, a), h('b', {}, b)))), figure(g), h('p', { class: 'f-say' }, say)); };
  const el = h('div', { class: 'f-sim' }, h('b', {}, title), sliders.map((s) => { const lab = h('b', {}, s.f(s.v)), id = 'sl' + ++uid; return h('label', { for: id }, h('span', {}, s.l, ' ', lab), h('input', { type: 'range', id, min: s.min, max: s.max, step: s.st, value: s.v, oninput: (e) => { v[s.id] = Number(e.target.value); lab.textContent = s.f(v[s.id]); show(); } })); }), out);
  show(); return el;
}
const span = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, f(x)]; });
const SIMS = {
  andler: () => sim('Schieb die Regler: Was macht die Losgröße?', [{ id: 'k', l: 'Rüstkosten je Los', min: 20, max: 200, st: 10, v: 50, f: (x) => x + ' €' }, { id: 'j', l: 'Lagerzinssatz', min: 5, max: 25, st: 1, v: 10, f: (x) => x + ' %' }], ({ k, j }) => {
    const B = 3600, kv = 4, x = Math.sqrt((200 * B * k) / (j * kv)), Kr = (q) => (B / q) * k, Kl = (q) => (q / 2) * kv * (j / 100), hi = 3000;
    return { out: [['Beste Losgröße', de(x, 0) + ' Stück'], ['Lose pro Jahr', de(B / x, 1)]], say: 'Teures Rüsten macht große Lose sinnvoll, teures Lagern kleine Lose. Der Tiefpunkt der Summe liegt genau dort, wo sich beide Kosten treffen.',
      fig: { k: 'curve', x: 'Losgröße x', y: 'Kosten pro Jahr', x1: hi, y1: 1500, s: [{ p: span(150, hi, 60, (q) => Math.min(1500, Kr(q) + Kl(q))), c: 'g', l: 'Summe' }, { p: span(150, hi, 60, (q) => Math.min(1500, Kr(q))), c: 'o', l: 'Rüsten' }, { p: span(0, hi, 20, (q) => Math.min(1500, Kl(q))), c: 'b', l: 'Lager', at: [hi * 0.72, Math.min(1400, Kl(hi * 0.72))] }], m: x < hi ? [[x, Kr(x) + Kl(x), 'x opt', 'r']] : [] } }; }),
  lernkurve: () => sim('Schieb die Lernrate: Wie schnell wird der Mensch?', [{ id: 'l', l: 'Lernrate', min: 0.7, max: 0.95, st: 0.01, v: 0.8, f: (x) => de(x) }], ({ l }) => { const p = -Math.log(l) / Math.log(2), t = (x) => 100 * (x / 100) ** -p;
    return { out: [['Aufwand sinkt je Verdopplung um', de((1 - l) * 100, 0) + ' %'], ['Zeit beim 1.600. Stück', de(t(1600), 1) + ' min']], say: 'Kleine Lernrate heißt: Es wird viel gelernt. Bei 0,95 passiert fast nichts mehr, das ist typisch für Maschinen.', fig: { k: 'curve', x: 'kumulierte Stückzahl', y: 'Minuten je Stück', x1: 1650, y1: 110, xt: [[100, '100'], [400, '400'], [800, '800'], [1600, '1.600']], s: [{ p: span(100, 1600, 60, t), c: 'b' }], m: [100, 200, 400, 800, 1600].map((x) => [x, t(x), x === 1600 ? '' : de(t(x), 0), 'g']) } }; }),
  glaettung: () => sim('Schieb α: Wie schnell folgt die Prognose?', [{ id: 'a', l: 'α', min: 0.1, max: 0.9, st: 0.1, v: 0.3, f: (x) => de(x, 1) }], ({ a }) => { const x = [100, 104, 97, 103, 99, 101, 140, 142, 138, 141, 139, 141], v = [100]; x.forEach((z) => v.push(a * z + (1 - a) * v.at(-1)));
    return { out: [['Prognose für Periode 13', de(v[12], 1)], ['Abstand zum neuen Niveau 140', de(140 - v[12], 1)]], say: a >= 0.6 ? 'Großes α: Die Prognose springt schnell mit, folgt aber auch jedem Zufall.' : 'Kleines α: Die Prognose bleibt ruhig, hinkt dem Sprung ab Periode 7 aber lange hinterher.', fig: { k: 'curve', x: 'Periode', y: 'Bedarf', x0: 1, x1: 13, y0: 80, y1: 155, xt: [[1, '1'], [4, '4'], [7, '7'], [10, '10'], [13, '13']], s: [{ p: x.map((z, i) => [i + 1, z]), c: 'm', l: 'Bedarf', at: [6, 142] }, { p: v.map((z, i) => [i + 1, z]), c: 'g', l: 'Prognose', at: [13, v[12] - 18] }] } }; }),
  bullwhip: () => sim('Schieb den Aufschlag: Was kommt beim letzten Lieferanten an?', [{ id: 's', l: 'Sicherheitsaufschlag je Stufe', min: 0, max: 30, st: 5, v: 10, f: (x) => x + ' %' }], ({ s }) => { const q = Array.from({ length: 8 }, (_, i) => 100 * (1 + s / 100) ** i), d = q.map((z, i) => z / (10 - i));
    return { out: [['Kunde kauft', '100 Stück'], ['Stufe 8 produziert', de(q[7], 0) + ' Stück'], ['pro Tag statt 10', de(d[7], 0) + ' Stück']], say: 'Zwei Dinge schaukeln sich auf: Jede Stufe schlägt etwas drauf, und jede weitere Stufe hat einen Tag weniger Zeit.', fig: { k: 'bars', n: d.map((z, i) => ['Stufe ' + (i + 1), z, de(z, 1) + ' pro Tag', i > 5 ? 'r' : i > 2 ? 'o' : 'g']) } }; }),
  degression: () => sim('Schieb die Menge: Was kostet ein Stück?', [{ id: 'x', l: 'Produktionsmenge', min: 100, max: 2000, st: 50, v: 300, f: (x) => de(x) + ' Stück' }], ({ x }) => { const F = 60000, kv = 40, k = (q) => F / q + kv;
    return { out: [['Fixkosten je Stück', de(F / x) + ' €'], ['Stückkosten', de(k(x)) + ' €']], say: 'Die 60.000 € Miete, Maschinen und Verwaltung bleiben gleich. Je mehr Stück, desto kleiner der Anteil pro Stück. Die 40 € Material je Stück ändern sich nicht.', fig: { k: 'curve', x: 'Menge', y: 'Kosten je Stück in €', x1: 2050, y1: 660, hz: [[40, 'variable Kosten je Stück', 'o']], s: [{ p: span(100, 2000, 60, k), c: 'b' }], m: [[x, k(x), de(k(x), 0) + ' €', 'r']] } }; }),
  breakeven: () => sim('Move the price: where does profit start?', [{ id: 'p', l: 'Price', min: 12, max: 40, st: 1, v: 20, f: (x) => '$' + x }], ({ p }) => { const F = 6000, c = 8, q = F / (p - c), hi = 1600;
    return { out: [['Contribution per unit', '$' + (p - c)], ['Break-even', Math.ceil(q) + ' units']], say: 'Every unit pays its own $8 first. What is left covers the fixed costs of $6,000. A higher price needs fewer units.', fig: { k: 'curve', x: 'Units', y: 'Dollars', x1: hi, y1: 40000, s: [{ p: [[0, 0], [Math.min(hi, 40000 / p), p * Math.min(hi, 40000 / p)]], c: 'g', l: 'Revenue' }, { p: [[0, F], [hi, F + c * hi]], c: 'o', l: 'Total cost' }], m: q < hi ? [[q, p * q, 'break-even', 'r']] : [] } }; }),
  cache: () => sim('Schieb die Trefferrate: Wie schnell ist der Speicher im Mittel?', [{ id: 'h', l: 'Trefferrate h', min: 0.5, max: 1, st: 0.01, v: 0.9, f: (x) => de(x * 100, 0) + ' %' }], ({ h: q }) => { const t = q * 1 + (1 - q) * 60;
    return { out: [['T eff = h · 1 ns + (1 − h) · 60 ns', de(t) + ' ns']], say: 'Schon wenige Fehlgriffe kosten viel, weil der Hauptspeicher 60-mal langsamer ist. Deshalb liegen gute Trefferraten über 90 %.', fig: { k: 'bars', max: 60, n: [['Cache', 1, '1 ns', 'g'], ['im Mittel', t, de(t) + ' ns', 'b'], ['Hauptspeicher', 60, '60 ns', 'o']] } }; }),
};

/** The only entry point: data in, element out. Unknown kinds are loud in tests, silent for the learner. */
export function figure(f) {
  if (!f) return null; const make = KINDS[f.k]; if (!make) { console.error('unknown figure', f.k); return null; }
  return h('figure', { class: 'fig-w' }, make(f), f.cap ? h('figcaption', {}, bold(f.cap)) : null);
}
export const FIG_KINDS = Object.keys(KINDS), SIM_IDS = Object.keys(SIMS);

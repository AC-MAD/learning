/**
 * Pictures from plain data. A figure is { k: kind, ... , cap? }; content files only hold the data.
 * HTML kinds wrap on phones, SVG kinds scale; everything uses the theme colours.
 */
import { h, sv } from './ui.js';
import { SHEETS } from './sheets.js';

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
  return o.min ? wide(el, o.mid) : el;
}
/** Diagram that may be wider than the phone: scrolls sideways, says so, and starts in the middle if asked. */
function wide(el, mid) {
  const box = h('div', { class: 'tbl-scroll' }, el), tip = h('p', { class: 'swipe', hidden: true }, 'Zur Seite wischen für den Rest'); let first = true;
  const look = () => { const more = box.scrollWidth - box.clientWidth; tip.hidden = more < 8; if (first && box.clientWidth) { first = false; if (mid && more > 8) box.scrollLeft = more / 2; } };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(look).observe(box); return h('div', {}, box, tip);
}

/* ---------- curves with axes ---------- */
const textW = (s, px = 13) => String(s).length * px * 0.55;
const over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
/** Finds free places for labels: every label tries a few spots and takes the one that hits the fewest lines and labels. */
function placer(paths, dots, bound) {
  const pts = paths.flatMap((P) => P.flatMap(([x, y], i) => { if (!i) return [[x, y]]; const [u, v] = P[i - 1], n = Math.ceil(Math.hypot(x - u, y - v) / 4); return Array.from({ length: n }, (_, k) => [u + ((x - u) * (k + 1)) / n, v + ((y - v) * (k + 1)) / n]); })), taken = dots.map(([x, y]) => [x - 5, y - 5, x + 5, y + 5]);
  const box = (x, y, w, a) => [a === 'end' ? x - w : a === 'start' ? x : x - w / 2, y - 12, a === 'end' ? x : a === 'start' ? x + w : x + w / 2, y + 4];
  const cost = (b) => pts.filter(([x, y]) => x > b[0] - 2 && x < b[2] + 2 && y > b[1] - 1 && y < b[3] + 1).length * 2 + taken.reduce((s, o) => s + over(b, o) / 8, 0) + (Math.max(0, bound[0] - b[0]) + Math.max(0, b[2] - bound[2]) + Math.max(0, bound[1] - b[1]) + Math.max(0, b[3] - bound[3])) * 6;
  return { block: (b) => taken.push(b), put(s, spots, px = 14.5) { const w = textW(s, px); let best = null; spots.forEach(([x, y, a, extra = 0], i) => { const b = box(x, y, w, a), c = cost(b) + i * 0.35 + extra; if (!best || c < best.c) best = { x, y, a, b, c }; }); taken.push(best.b); return best; } };
}
function curve(f) {
  const xt = f.xt || [], yt = f.yt || [], W = 372, O = 20, R = 14, L = Math.max(32, 24 + Math.max(0, ...yt.map(([, s]) => textW(s, 13)))), all = f.s.flatMap((s) => s.p), x0 = f.x0 ?? 0, x1 = f.x1 ?? Math.max(...all.map((p) => p[0]));
  const X = (v) => L + (v - x0) / (x1 - x0) * (W - L - R), sorted = xt.slice().sort((a, b) => a[0] - b[0]), tight = sorted.some(([v, s], i) => i && X(v) - X(sorted[i - 1][0]) < (textW(s) + textW(sorted[i - 1][1])) / 2 + 5), B = tight ? 56 : 42, H = (f.H || 250) + (tight ? 14 : 0);
  const y0 = f.y0 ?? Math.min(0, ...all.map((p) => p[1])), y1 = f.y1 ?? Math.max(...all.map((p) => p[1])) * 1.08, Y = (v) => H - B - (v - y0) / (y1 - y0) * (H - B - O), px = (p) => [X(p[0]), Y(p[1])];
  const fit = placer(f.s.map((s) => s.p.map(px)), (f.m || []).map(px), [L + 3, 2, W - 1, H - B - 2]), v = f.v || [], hz = f.hz || [], label = (o, s, c, t) => T(o.x, o.y, s, { a: o.a, c: c + ' halo', t });
  const vl = v.filter((q) => q[1]).map(([w, s, c]) => { const x = Math.max(L + textW(s) / 2, Math.min(W - textW(s) / 2 - 1, X(w))); fit.block([x - textW(s) / 2, 0, x + textW(s) / 2, O - 2]); return T(x, O - 6, s, { c: 'sm', t: c }); });
  const ml = (f.m || []).filter((q) => q[2]).map(([a, b, s, , dx, dy]) => { const [x, y] = px([a, b]), own = dx != null || dy != null ? [[x + (dx ?? 8), y + (dy ?? -9), (dx ?? 8) < 0 ? 'end' : 'start']] : [];
    return label(fit.put(s, [...own, [x + 9, y - 9, 'start'], [x - 9, y - 9, 'end'], [x + 9, y + 18, 'start'], [x - 9, y + 18, 'end'], [x, y - 12, 'middle'], [x, y + 21, 'middle'], [x + 12, y + 5, 'start'], [x - 12, y + 5, 'end']]), s, 'lb'); });
  const sl = f.s.filter((s) => s.l).map((s) => { const P = s.p, at = s.at || P.at(-1), [ax, ay] = px(at), spots = [[ax, ay - 8, s.a || 'end'], [ax, ay - 8, 'middle', 0.5], [ax, ay + 18, 'end', 0.5], [ax, ay + 18, 'middle', 0.5]];
    for (const q of [0.97, 0.85, 0.72, 0.6, 0.48, 0.36, 0.24, 0.12]) { const i = q * (P.length - 1), k = Math.min(P.length - 2, Math.floor(i)), [x, y] = px([P[k][0] + (P[k + 1][0] - P[k][0]) * (i - k), P[k][1] + (P[k + 1][1] - P[k][1]) * (i - k)]), far = 1.5 + Math.hypot(x - ax, y - ay) / 60; for (const [dx, dy, a] of [[0, -11, 'middle'], [0, 21, 'middle'], [9, -7, 'start'], [-9, -7, 'end'], [9, 15, 'start'], [-9, 15, 'end']]) spots.push([x + dx, y + dy, a, far]); }
    return label(fit.put(s.l, spots), s.l, 'lb', s.c || 'b'); });
  const hl = hz.filter((q) => q[1]).map(([w, s, c]) => { const y = Y(w); return label(fit.put(s, [[W - R, y - 6, 'end'], [L + 8, y - 6, 'start'], [W - R, y + 16, 'end'], [L + 8, y + 16, 'start'], [(L + W) / 2, y - 6, 'middle'], [(L + W) / 2, y + 16, 'middle']], 13), s, 'sm', c); });
  return svg(W, H, f.alt || `${f.y} über ${f.x}`, (ar) => [
    v.map(([w, , c]) => sv('line', { x1: r1(X(w)), x2: r1(X(w)), y1: O, y2: H - B, class: 'gl', style: c ? `stroke:${tone(c)}` : null })), hz.map(([w, , c]) => sv('line', { x1: r1(L), x2: W - R, y1: r1(Y(w)), y2: r1(Y(w)), class: 'gl', style: c ? `stroke:${tone(c)}` : null })), y0 < 0 ? line(L, Y(0), W - R, Y(0), 'gl') : null,
    line(L, H - B, W - 2, H - B, 'ax', ar), line(L, H - B, L, 4, 'ax', ar),
    T((L + W) / 2, H - 5, f.x, { c: 'sm mu' }), sv('text', { transform: `translate(12 ${r1((H - B) / 2 + 4)}) rotate(-90)`, 'text-anchor': 'middle', class: 'sm mu' }, f.y),
    sorted.map(([w, s], i) => { const half = textW(s) / 2; return [line(X(w), H - B, X(w), H - B + 5, 'ax'), T(Math.max(half + 1, Math.min(W - half - 1, X(w))), H - B + 18 + (tight && i % 2 ? 14 : 0), s, { c: 'sm' })]; }), yt.map(([w, s]) => [line(L - 4, Y(w), L, Y(w), 'ax'), T(L - 7, Y(w) + 4.5, s, { a: 'end', c: 'sm' })]),
    f.s.map((s) => sv('path', { d: s.p.map((p, i) => (i ? 'L' : 'M') + px(p).map(r1).join(' ')).join(''), class: 'cu', style: `stroke:${tone(s.c) || 'var(--bl)'}${s.dash ? ';stroke-dasharray:2 7;stroke-width:2.6' : ''}` })),
    (f.m || []).map(([a, b, , c]) => sv('circle', { cx: r1(X(a)), cy: r1(Y(b)), r: 6, class: 'pt', style: c ? `fill:${tone(c)}` : null })), vl, hl, sl, ml], { max: 500 });
}

/* ---------- entity relationship diagram (Chen), entities in a row ---------- */
function er(f) {
  const S = 262, W = f.e.length * S, most = Math.max(...f.e.map((e) => e.a.length)), up = most > 2 ? 122 : most ? 78 : 36, down = most > 5 ? 122 : most > 3 ? 78 : 36, my = up, H = up + down, cx = (i) => S / 2 + i * S, idx = (n) => f.e.findIndex((e) => e.n === n);
  const slot = [[-68, -52], [68, -52], [0, -96], [-68, 52], [68, 52], [0, 96]];
  return svg(W, H, 'ER-Diagramm: ' + f.r.map((r) => `${r[0]} ${r[1]} zu ${r[3]} ${r[4]}`).join(', '), () => [
    f.r.map(([a, ca, name, cb, b]) => { const i = idx(a), j = idx(b), x = (cx(i) + cx(j)) / 2, w = 44, d = j > i ? 1 : -1;
      return [line(cx(i) + 52 * d, my, x - w * d, my), line(x + w * d, my, cx(j) - 52 * d, my), sv('path', { d: `M${x - w} ${my}L${x} ${my - 27}L${x + w} ${my}L${x} ${my + 27}Z`, class: 'nd re' }), lines(x, my, name, 11, { c: name.length > 9 ? 'xs' : 'sm', d: 12 }), T(cx(i) + 62 * d, my - 8, ca, { c: 'card' }), T(cx(j) - 62 * d, my - 8, cb, { c: 'card' })]; }),
    f.e.map((e, i) => { const x = cx(i); return [e.a.map((a, k) => { const key = a.startsWith('*'), t = key ? a.slice(1) : a, [dx, dy] = slot[k], tiny = t.length > 13, w = Math.max(32, t.length * (tiny ? 3.35 : 3.8) + 10);
      return [line(x + dx * 0.4, my + Math.sign(dy) * 17, x + dx, my + dy - Math.sign(dy) * 13), sv('ellipse', { cx: x + dx, cy: my + dy, rx: r1(Math.min(66, w)), ry: 17, class: 'nd at' }), sv('text', { x: x + dx, y: my + dy + 4.5, 'text-anchor': 'middle', class: (tiny ? 'xs' : 'sm') + (key ? ' key' : '') }, t)]; }),
      rect(x - 52, my - 18, 104, 36, { rx: 2, c: 'nd en' }), T(x, my + 5, e.n, { c: 'lb' })]; })], { min: Math.min(W, f.e.length > 2 ? 640 : 460), max: W });
}

/* ---------- database tables with keys ---------- */
const db = (f) => h('div', { class: 'f-db' }, f.t.map((t) => h('div', { class: 'f-tab' }, h('b', {}, t.n), t.c.map((c) => { const pk = c.includes('*'), fk = c.includes('>'), [n, to] = c.replace(/[*>]/g, '').split('→');
  return h('span', { class: (pk ? 'pk ' : '') + (fk ? 'fk' : '') }, h('u', { class: pk ? 'on' : '' }, n.trim()), pk || fk ? h('small', {}, [pk ? 'PK' : '', fk ? `FK → ${(to || '').trim()}` : ''].filter(Boolean).join(', ')) : null); }))));

/* ---------- event-driven process chain ---------- */
function epk(f) {
  const NW = 156, NH = 52, G = 22, HG = 16, R = 14, sym = { XOR: '×', UND: '∧', ODER: '∨' };
  const size = (seq) => { let w = NW, hh = 0; seq.forEach((n, i) => { const s = one(n); w = Math.max(w, s.w); hh += s.h + (i ? G : 0); }); return { w, h: hh }; };
  const one = (n) => { if (typeof n === 'string') return { w: NW, h: NH }; const b = n.b.map(size); return { w: b.reduce((s, x) => s + x.w, 0) + HG * (b.length - 1), h: R * 2 + G + Math.max(...b.map((x) => x.h)) + (n.j ? G + R * 2 : 0) }; };
  const out = [], tot = size(f.s), W = tot.w + 16, H = tot.h + 16;
  return svg(W, H, 'Ereignisgesteuerte Prozesskette', (ar) => {
    const seqAt = (seq, x, y) => { let last = null; for (const n of seq) { if (last != null) out.push(line(x, last, x, last + G, 'ln', ar)); const y0 = last == null ? y : last + G; last = nodeAt(n, x, y0); } return last ?? y; };
    const con = (x, y, t) => out.push(sv('circle', { cx: x, cy: y + R, r: R, class: 'nd co' }), T(x, y + R + 6, sym[t], { c: 'lb' }));
    function nodeAt(n, x, y) {
      if (typeof n === 'string') { const ev = n[0] === 'E', t = n.slice(2), a = x - NW / 2, b = x + NW / 2, m = y + NH / 2;
        out.push(ev ? sv('path', { d: `M${a} ${m}L${a + 14} ${y}L${b - 14} ${y}L${b} ${m}L${b - 14} ${y + NH}L${a + 14} ${y + NH}Z`, class: 'nd ev' }) : rect(a, y, NW, NH, { rx: 12, c: 'nd fu' }), lines(x, m, t, ev ? 17 : 19, { c: 'sm', d: 15 })); return y + NH; }
      con(x, y, n.x); const b = n.b.map(size), w = b.reduce((s, q) => s + q.w, 0) + HG * (b.length - 1), top = y + R * 2 + G, maxH = Math.max(...b.map((q) => q.h)), jy = top + maxH + G; let l = x - w / 2;
      // near = a branch (almost) straight below the symbol: its line starts and ends at the edge of the circle, not in the middle
      n.b.forEach((seq, i) => { const bx = l + b[i].w / 2, d = bx - x, near = Math.abs(d) < R + 4, cut = near ? Math.sqrt(Math.max(0, R * R - d * d)) : 0, end = near ? jy + R - cut : jy + R, side = x + Math.sign(d) * R; l += b[i].w + HG;
        out.push(sv('path', { d: `${near ? `M${bx} ${y + R + cut}` : `M${side} ${y + R}L${bx} ${y + R}`}L${bx} ${seq.length || !n.j ? top : end}`, class: 'ln', fill: 'none', 'marker-end': seq.length || (near && n.j) ? `url(#${ar})` : null }));
        const e = seq.length ? seqAt(seq, bx, top) : end; if (n.j && (seq.length || !near)) out.push(sv('path', { d: `M${bx} ${e}L${bx} ${end}${near ? '' : `L${side} ${end}`}`, class: 'ln', fill: 'none', 'marker-end': `url(#${ar})` })); });
      if (n.j) { con(x, jy, n.j === true ? n.x : n.j); return jy + R * 2; } return top + maxH;
    }
    seqAt(f.s, W / 2, 8); return out;
  }, { min: Math.min(W, W > 480 ? 560 : 300), max: W, mid: true });
}

/* ---------- process states ---------- */
const states = (f) => svg(f.four ? 436 : 420, f.four ? 244 : 186, 'Zustände eines Prozesses', (ar) => {
  const P = { L: [90, 42], B: [330, 42], W: [210, 160], I: [370, 215] }, N = (k, a, b, t) => [rect(P[k][0] - 58, P[k][1] - 20, 116, 40, { rx: 20, t }), T(P[k][0], P[k][1] + (b ? 0 : 5), a, { c: 'lb' }), b ? T(P[k][0], P[k][1] + 13, b, { c: 'sm' }) : null];
  return [line(272, 32, 150, 32, 'ln', ar), T(211, 25, '1 zugeteilt', { c: 'sm' }), line(148, 52, 270, 52, 'ln', ar), T(211, 68, '2 verdrängt', { c: 'sm' }), line(105, 63, 175, 139, 'ln', ar), T(98, 112, '3 wartet', { c: 'sm' }), T(98, 125, 'auf E/A', { c: 'sm' }), line(245, 139, 315, 63, 'ln', ar), T(325, 112, '4 Ereignis', { c: 'sm' }), T(325, 125, 'da', { c: 'sm' }),
    N('L', 'laufend', 'running', 'g'), N('B', 'bereit', 'ready', 'b'), N('W', 'wartend', 'blockiert', 'o'), f.four ? [line(385, 195, 385, 64, 'ln', ar), T(404, 150, 'Start', { c: 'sm' }), N('I', 'inaktiv', '', 'm')] : null];
});

const KINDS = {
  ...SHEETS,
  /** steps in a row */
  flow: (f) => h('div', { class: 'f-flow' + (f.v ? ' v' : f.n.length > 4 ? ' many' : '') }, f.n.map((x, i) => [i ? h('i', { class: 'f-arr', 'aria-hidden': 'true' }) : null, box(x)]), f.back ? h('div', { class: 'f-back' }, '↩ ' + f.back) : null),
  /** layers, widest at the bottom with up:true */
  stack: (f) => h('div', { class: 'f-stack' }, f.n.map((x, i) => { const n = f.n.length, w = f.flat ? 100 : f.up ? 46 + (54 * (i + 1)) / n : 100 - (44 * i) / n, b = box(x); b.style.width = r1(w) + '%'; return b; }), f.side ? h('div', { class: 'hint' }, f.side) : null),
  /** four fields: top left, top right, bottom left, bottom right */
  quad: (f) => h('div', { class: 'f-quad' }, h('div', { class: 'f-y' }, h('span', {}, f.y)), h('div', { class: 'f-cells' }, f.c.map((c) => box(c))), h('div', { class: 'f-x' }, f.x)),
  cmp: (f) => h('div', { class: 'tbl-scroll' }, h('table', { class: 'f-cmp' }, h('tr', {}, f.h.map((c) => h('th', {}, c))), f.r.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', {}, bold(c))))))),
  tree: (f) => h('div', { class: 'f-tree' }, box(f.n, 'root'), h('div', { class: 'f-kids' }, f.c.map((c) => h('div', { class: 'f-kid' }, box(Array.isArray(c) ? c[0] : c), Array.isArray(c) && c[1] ? h('ul', {}, c[1].map((x) => h('li', {}, bold(x)))) : null)))),
  cycle: (f) => { const n = f.n.length, ry = n > 4 ? 152 : 112, my = ry + 27, HW = 65, HH = 24; return svg(380, 2 * my, 'Kreislauf: ' + f.n.join(', '), (ar) => { const P = f.n.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [190 + 122 * Math.cos(a), my + ry * Math.sin(a)]; });
    const link = ([x, y], [u, v]) => { const dx = u - x, dy = v - y, L = Math.hypot(dx, dy), out = Math.min(HW / Math.abs(dx || 1e-9), HH / Math.abs(dy || 1e-9)) + 5 / L; return line(x + dx * out, y + dy * out, u - dx * out, v - dy * out, 'ln', ar); };
    return [P.map((p, i) => link(p, P[(i + 1) % n])), P.map(([x, y], i) => [rect(x - HW, y - HH, HW * 2, HH * 2, { rx: 13, t: i ? null : 'g' }), lines(x, y, f.n[i], 17, { c: 'sm', d: 15 })]), f.mid ? lines(190, my, f.mid, 15, { c: 'lb', d: 18 }) : null]; }); },
  tri: (f) => svg(380, 282, 'Dreieck: ' + f.n.map((x) => x[0]).join(', '), (ar) => { const P = [[190, 46], [82, 234], [298, 234]]; return [[[0, 1], [1, 2], [2, 0]].map(([a, b]) => { const [x, y] = P[a], [u, v] = P[b], L = Math.hypot(u - x, v - y), d = a === 1 ? 84 : 58; return sv('line', { x1: r1(x + (u - x) / L * d), y1: r1(y + (v - y) / L * d), x2: r1(u - (u - x) / L * d), y2: r1(v - (v - y) / L * d), class: 'ln', 'marker-end': `url(#${ar})`, 'marker-start': `url(#${ar})` }); }),
    f.n.map(([a, b, t], i) => [rect(P[i][0] - 80, P[i][1] - 42, 160, 86, { rx: 16, t }), T(P[i][0], P[i][1] - 20, a, { c: 'lb' }), lines(P[i][0], P[i][1] + 14, b, 21, { c: 'sm', d: 15.5 })]), f.mid ? lines(190, 146, f.mid, 14, { c: 'lb', t: 'o', d: 17 }) : null]; }),
  curve, er, epk, db, states,
  bars: (f) => { const m = f.max || Math.max(...f.n.map((x) => x[1])); return h('div', { class: 'f-bars' + (f.n.some((x) => x[0].length > 18) ? ' long' : '') }, f.n.map(([a, v, t, c]) => h('div', {}, h('span', {}, a), h('i', { style: `width:${r1(Math.max(1, (v / m) * 100))}%;background:${tone(c) || 'var(--bl)'}` }), h('b', {}, t ?? de(v))))); },
  /** rows [name, [[from, to], ...]] */
  gantt: (f) => { const L = Math.max(34, 16 + Math.max(...f.r.map((x) => textW(x[0], 14.5)))), W = 380, u = (W - L - 10) / f.t, H = f.r.length * 32 + 30; return svg(W, H, 'Zeitplan', () => [Array.from({ length: Math.floor(f.t / (f.st || 1)) + 1 }, (_, i) => i * (f.st || 1)).map((v) => [line(L + v * u, 4, L + v * u, H - 22, 'gl'), T(L + v * u, H - 6, v, { c: 'sm' })]), f.r.map(([n, b, c], i) => [T(2, i * 32 + 24, n, { c: 'lb', a: 'start' }), b.map(([a, z]) => rect(L + a * u, i * 32 + 8, (z - a) * u, 22, { rx: 4, c: 'gb', t: c || ['g', 'b', 'o', 'p'][i % 4] }))])]); },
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

/** The only entry point: data in, element out; a list gives one figure below the other. Unknown kinds are loud in tests, silent for the learner. */
export function figure(f) {
  if (!f) return null; if (Array.isArray(f)) return h('div', {}, f.map(figure)); const make = KINDS[f.k]; if (!make) { console.error('unknown figure', f.k); return null; }
  return h('figure', { class: 'fig-w' }, make(f), f.cap ? h('figcaption', {}, bold(f.cap)) : null);
}
/** Too wide for half a screen: diagrams with many parts, tables with many columns. */
const forks = (s, d = 0) => Math.max(d, ...s.map((n) => (n.b ? Math.max(n.b.length - 1, ...n.b.map((x) => forks(x, d + 1))) : d)));
export const isWide = (f) => f?.k === 'betrieb' || (f?.k === 'er' && f.e.length > 2) || (f?.k === 'epk' && forks(f.s) > 1) || (f?.k === 'db' && f.t.length > 2) || (f?.k === 'cmp' && f.h.length > 3) || (f?.k === 'bits' && f.g.length > 3);
export const FIG_KINDS = Object.keys(KINDS), SIM_IDS = Object.keys(SIMS);

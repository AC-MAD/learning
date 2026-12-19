/**
 * Dijkstra written down the way the current lecture does (07-Graphen, pp. 12-18):
 * after every WHILE pass: extracted node k, all pred(...) so far, and Q sorted by distance.
 */
import { h } from '../core/ui.js';

const INF = /^(∞|inf|infinity|unendlich|oo|-|–)$/i;
const show = (v) => (v === Infinity ? '∞' : String(v));

/** Expected protocol rows from the trace. Row 0 is the state after initialisation. */
export function protocolRows(graph, steps, start = 's') {
  const sortQ = (d, done) => graph.nodes.filter((n) => !done[n]).map((n) => [n, d[n]]).sort((a, b) => a[1] - b[1]);
  const d0 = Object.fromEntries(graph.nodes.map((n) => [n, n === start ? 0 : Infinity]));
  return [{ k: null, pred: {}, q: sortQ(d0, {}) }, ...steps.map((s) => ({ k: s.u, pred: Object.fromEntries(Object.entries(s.prev).filter(([, p]) => p)), q: sortQ(s.d, s.done) }))];
}
export const fmtQ = (q) => (q.length ? q.map(([n, v]) => `${n}: ${show(v)}`).join(', ') : 'leer');
export const fmtPred = (p) => Object.entries(p).map(([n, v]) => `pred(${n}) = ${v}`).join(', ') || '–';

export function parseQ(raw) {
  const s = String(raw || '').trim().replace(/[<>{}()⟨⟩]/g, ' ').replace(/^Q\s*=/i, '');
  if (/^\s*(leer|empty|∅|-|–)?\s*$/i.test(s)) return /\S/.test(String(raw || '')) ? [] : null;
  return [...s.matchAll(/([a-z])\s*[:=]?\s*(∞|inf\w*|unendlich|oo|\d+|-|–)/gi)].map((m) => [m[1].toLowerCase(), INF.test(m[2]) || /^inf/i.test(m[2]) ? Infinity : Number(m[2])]);
}
export function parsePred(raw) {
  return Object.fromEntries([...String(raw || '').toLowerCase().replace(/pred/g, '').matchAll(/([a-z])\s*\)?\s*[=:]\s*([a-z])/g)].map((m) => [m[1], m[2]]));
}
export function checkRow(row, { k, q, pred }) {
  const g = parseQ(q), want = Object.fromEntries(row.q), p = parsePred(pred);
  const qOk = g !== null && g.length === row.q.length && new Set(g.map((x) => x[0])).size === g.length && g.every(([n, v]) => want[n] === v);
  const sorted = qOk && g.every((x, i) => !i || g[i - 1][1] <= x[1]);
  const keys = Object.keys(row.pred);
  return { k: row.k === null || String(k || '').trim().toLowerCase() === row.k, q: qOk && sorted, unsorted: qOk && !sorted, pred: Object.keys(p).length === keys.length && keys.every((n) => p[n] === row.pred[n]) };
}

export const lectureTable = (rows) => h('div', { class: 'tbl-scroll' }, h('table', { class: 'wide' },
  h('tr', {}, ['', 'Knoten k', 'pred', 'Q (nach Distanz sortiert)'].map((c) => h('th', {}, c))),
  rows.map((r, i) => h('tr', {}, h('td', {}, i ? `nach ${i}. Durchlauf` : 'Initialisierung'), h('td', {}, r.k || '–'), h('td', {}, fmtPred(r.pred)), h('td', {}, fmtQ(r.q))))));

/** Input form; result() returns { errs, picks, firstErr, complete }. */
export function stepForm(rows) {
  const inputs = rows.map((r, i) => i ? { k: inp('k', 'z. B. a'), pred: inp('pred', 'a=s, b=s'), q: inp('Q', 'b:4, c:9, t:∞') } : null);
  function inp(l, ph) { return h('input', { class: 't', placeholder: ph, 'aria-label': l, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }); }
  const marks = rows.map(() => h('div', { class: 'small-line' }));
  const el = h('div', {}, h('p', { class: 'hint' }, `Start: Q = ${fmtQ(rows[0].q)}. Notiere nach jedem Schleifendurchlauf den entnommenen Knoten k, alle Vorgänger bis jetzt und die sortierte Queue. Für ∞ kannst du „inf“ tippen, eine leere Queue heißt „leer“.`),
    rows.map((r, i) => i ? h('div', { style: 'margin:14px 0' }, h('b', { class: 'mono' }, `nach ${i}. Durchlauf`), h('div', { style: 'display:grid;grid-template-columns:72px 1fr;gap:8px;margin-top:4px' }, inputs[i].k, inputs[i].pred, h('span', { class: 'hint', style: 'align-self:center' }, 'Q ='), inputs[i].q), marks[i]) : null));
  return { el, result() {
    let errs = 0, firstErr = null;
    rows.forEach((r, i) => {
      if (!i) return;
      const x = inputs[i], c = checkRow(r, { k: x.k.value, pred: x.pred.value, q: x.q.value });
      for (const f of ['k', 'pred', 'q']) { x[f].classList.add(c[f] ? 'ok' : 'no'); if (!c[f]) { errs++; firstErr ||= `${i}. Durchlauf, ${f === 'k' ? `Knoten k: richtig ist ${r.k}` : f === 'q' ? (c.unsorted ? 'Q ist nicht nach Distanz sortiert' : `Q: richtig ist ${fmtQ(r.q)}`) : `pred: richtig ist ${fmtPred(r.pred)}`}`; } }
      if (!(c.k && c.pred && c.q)) marks[i].textContent = `k = ${r.k} · ${fmtPred(r.pred)} · Q = ${fmtQ(r.q)}`;
    });
    return { errs, picks: (rows.length - 1) * 3, firstErr, complete: true };
  } };
}

/**
 * Dijkstra from zero: idea, what to hand in, three words, the rule, then every single calculation,
 * written down the way the lecture does (Vorlesung 7). Also the guided version with new numbers.
 */
import { h, graphView } from '../core/ui.js';
import { dijkstraTrace, POS_DIJKSTRA } from './generators.js';
import { protocolRows, fmtQ, fmtPred } from './dijkstra-steps.js';

/** Own teaching graph: one value is improved, one is not, and the best way is a surprise. */
export const LESSON_GRAPH = { nodes: ['s', 'a', 'b', 'c', 't'], directed: true, weighted: true, edges: [['s', 'a', 2], ['s', 'b', 6], ['s', 'c', 9], ['a', 'b', 3], ['b', 'c', 5], ['b', 't', 8], ['c', 't', 2]] };
const inf = (v) => (v === Infinity ? '∞' : String(v));

/** One entry per loop pass: node k, why it is next, and each edge calculation. */
export function rounds(graph, start = 's', target = 't') {
  const tr = dijkstraTrace(graph, start, target), rows = protocolRows(graph, tr.steps, start);
  const list = tr.steps.map((s, i) => {
    const before = i ? tr.steps[i - 1].d : Object.fromEntries(graph.nodes.map((n) => [n, n === start ? 0 : Infinity]));
    const calc = graph.edges.filter(([x, y]) => x === s.u && !s.done[y]).map(([, y, w]) => ({ to: y, w, base: before[s.u], sum: before[s.u] + w, old: before[y], better: before[s.u] + w < before[y] }));
    const skipped = graph.edges.filter(([x, y]) => x === s.u && s.done[y]).map(([, y]) => y);
    return { no: i + 1, k: s.u, dist: before[s.u], before, queue: rows[i].q, calc, skipped, row: rows[i + 1], done: graph.nodes.filter((n) => s.done[n]) };
  });
  return { list, rows, path: tr.path, distance: tr.distance, pathEdges: tr.pathEdges, prev: tr.prev };
}

const draw = (g, o = {}) => graphView(g, POS_DIJKSTRA, { W: 420, H: 240, title: 'Graph mit Orten s, a, b, c, t', ...o });
/** The written answer, growing pass by pass. */
export const paper = (R, upto, hi = upto) => h('div', { class: 'paper' }, h('div', { class: 'eyebrow' }, 'So steht es auf deinem Blatt'),
  h('div', { class: 'pl' + (hi === 0 ? ' new' : '') }, h('b', {}, 'Nach der Initialisierung'), h('div', {}, `Q = ${fmtQ(R.rows[0].q)}`)),
  R.list.slice(0, upto).map((r) => h('div', { class: 'pl' + (r.no === hi ? ' new' : '') }, h('b', {}, `Nach dem ${r.no}. Durchlauf (Knoten ${r.k})`), h('div', {}, fmtPred(r.row.pred).replace(/ = /g, '\u00a0=\u00a0')), h('div', {}, r.row.q.length ? `Q = ${fmtQ(r.row.q)}` : 'Q ist leer, also fertig'))));
const calcLine = (r, c) => h('li', {}, h('b', { class: 'mono' }, `${r.k} → ${c.to}:  ${c.base} + ${c.w} = ${c.sum}`),
  h('div', {}, `Bisher stand bei ${c.to}: ${inf(c.old)}. `, c.better
    ? [h('span', { class: 'ok-t' }, `${c.sum} ist kleiner. `), `Also neu: ${c.to}: ${c.sum} und pred(${c.to}) = ${r.k}.`]
    : [h('span', { class: 'no-t' }, `${c.sum} ist nicht kleiner. `), 'Also nichts ändern.']));
const whyK = (r) => r.no === 1 ? 'Am Anfang hat nur s eine Zahl: 0. Darum ist s zuerst dran.' : `In Q steht ${r.k} mit ${r.dist} ganz vorne, also die kleinste Zahl. Darum ist ${r.k} jetzt dran und danach fertig.`;

export function createDijkstraLesson({ onDone } = {}) {
  const G = LESSON_GRAPH, R = rounds(G), S = [];
  const add = (chapter, title, ...body) => S.push({ chapter, title, body });

  const out = h('div', { 'aria-live': 'polite' }), tries = [['s → a → b → t', [2, 3, 8]], ['s → c → t', [9, 2]], ['s → a → b → c → t', [2, 3, 5, 2]]];
  add('Idee', 'Worum geht es?', h('p', {}, 'Die Kreise sind Orte. Die Zahl an einem Pfeil sagt, wie lang dieses Stück ist, zum Beispiel in Minuten. Pfeile gehen nur in eine Richtung.'), draw(G),
    h('p', {}, h('b', {}, 'Du startest in s und willst auf dem kürzesten Weg nach t. '), 'Was schätzt du?'),
    h('div', { class: 'row' }, tries.map(([n, w]) => h('button', { class: 'btn', type: 'button', onclick: () => { const sum = w.reduce((a, b) => a + b, 0); out.replaceChildren(h('div', { class: 'fb-box ' + (sum === R.distance ? 'ok' : 'bad') }, `${n} ist ${w.join(' + ')} = ${sum} lang. `, sum === R.distance ? h('b', {}, 'Das ist der kürzeste Weg.') : 'Es geht kürzer.')); } }, n))), out,
    h('p', {}, 'Mit Probieren klappt das nur bei kleinen Bildern. Dijkstra ist ein fester Ablauf, der den kürzesten Weg sicher findet. Diesen Ablauf musst du in der Klausur aufschreiben.'));
  add('Idee', 'Was musst du in der Klausur abgeben?', h('p', {}, 'Du bekommst ein Bild mit Pfeilen und Zahlen. Du gibst drei Dinge ab:'),
    h('ol', { class: 'how' }, h('li', {}, h('b', {}, 'Alle Zwischenschritte. '), 'Nach jedem Durchlauf schreibst du deinen Stand auf.'), h('li', {}, h('b', {}, 'Den kürzesten Weg, '), 'zum Beispiel s → c → t.'), h('li', {}, h('b', {}, 'Seine Länge, '), 'zum Beispiel 11.')),
    h('p', { class: 'fb-misc' }, 'Nur das Ergebnis reicht nicht. Die Aufgabe verlangt die Zwischenschritte.'), h('p', {}, 'Die Aufgabe bringt 20 von 60 Punkten und kam in allen 5 alten Klausuren.'));
  add('Wörter', 'Drei Wörter, mehr brauchst du nicht', h('dl', { class: 'words' },
    h('dt', {}, 'D(a)'), h('dd', {}, 'Distanz: So lang ist der kürzeste Weg von s nach a, ', h('b', {}, 'den du bis jetzt kennst'), '. Am Anfang steht überall ∞, das heißt „noch kein Weg bekannt“. Nur s hat 0, denn da bist du schon.'),
    h('dt', {}, 'pred(a)'), h('dd', {}, 'Vorgänger (englisch predecessor): Aus welchem Ort kommst du direkt nach a? pred(a) = s heißt: Du kommst aus s.'),
    h('dt', {}, 'Q'), h('dd', {}, 'Die Warteschlange: alle Orte, die noch nicht fertig sind, mit ihrer Zahl. ', h('b', {}, 'Die kleinste Zahl steht immer vorne.'))),
    h('p', {}, 'Beispiel: ', h('code', {}, 'Q = a: 2, b: 6'), ' heißt: a und b sind noch offen. Nach a kennst du einen Weg der Länge 2, nach b einen der Länge 6.'));
  add('Regel', 'Die Regel: immer dieselben drei Handgriffe', h('ol', { class: 'how' },
    h('li', {}, h('b', {}, 'Nimm den Ersten aus Q. '), 'Das ist der Ort mit der kleinsten Zahl. Wir nennen ihn k. Er ist jetzt fertig.'),
    h('li', {}, h('b', {}, 'Schau dir alle Pfeile an, die von k weggehen. '), 'Nur zu Orten, die noch in Q stehen.'),
    h('li', {}, h('b', {}, 'Rechne: Zahl von k + Zahl am Pfeil. '), 'Ist das kleiner als die bisherige Zahl am Ziel? Dann schreib die neue Zahl hin und setze pred auf k. Sonst bleibt alles.')),
    h('p', {}, 'Das wiederholst du, bis Q leer ist.'),
    h('details', {}, h('summary', {}, 'Warum ist der Ort mit der kleinsten Zahl schon fertig?'), h('p', {}, 'Jeder andere Weg dorthin müsste erst über einen Ort gehen, der jetzt schon weiter weg ist. Danach kommt noch etwas dazu, denn keine Zahl am Pfeil ist negativ. Kürzer kann es also nicht mehr werden.')));
  add('Beispiel', 'Vor dem Start', h('p', {}, 'Wir rechnen das Bild vom Anfang komplett durch. Zuerst schreibst du den Startzustand auf: s hat 0, alle anderen haben ∞.'), draw(G, { activeNode: 's' }), paper(R, 0));
  R.list.forEach((r) => add('Beispiel', `${r.no}. Durchlauf: ${r.k} ist dran`,
    h('p', {}, h('b', {}, `Warum ${r.k}? `), whyK(r)), draw(G, { activeNode: r.k, doneNodes: r.done.filter((n) => n !== r.k), highlightEdges: r.calc.map((c) => `${r.k}->${c.to}`) }),
    r.calc.length ? [h('p', {}, `Von ${r.k} ${r.calc.length === 1 ? 'geht ein Pfeil' : `gehen ${r.calc.length} Pfeile`} weg:`), h('ul', { class: 'calc' }, r.calc.map((c) => calcLine(r, c)))] : h('p', {}, `Von ${r.k} geht kein Pfeil mehr weg. Es gibt nichts zu rechnen. Q ist leer, also bist du fertig.`),
    paper(R, r.no)));
  const back = R.path.slice().reverse();
  add('Ergebnis', 'Den Weg ablesen: rückwärts', h('p', {}, 'Fang beim Ziel t an und frag immer: Wo komme ich her?'),
    h('ul', { class: 'calc' }, back.slice(0, -1).map((n) => h('li', {}, h('b', { class: 'mono' }, `pred(${n}) = ${R.prev[n]}`), h('div', {}, `Nach ${n} kommst du aus ${R.prev[n]}.`)))),
    h('p', {}, 'Jetzt umdrehen: ', h('b', {}, `${R.path.join(' → ')}`), '. Die Länge ist die letzte Zahl von t: ', h('b', {}, String(R.distance)), '.'), draw(G, { highlightEdges: R.pathEdges, doneNodes: R.path }),
    h('div', { class: 'paper' }, h('div', { class: 'eyebrow' }, 'Letzte Zeile auf deinem Blatt'), h('div', { class: 'pl new' }, `Kürzester Weg: ${R.path.join(', ')} mit Länge ${R.distance}`)));
  add('Ergebnis', 'Hier gehen Punkte verloren', h('ul', { class: 'how' },
    h('li', {}, h('b', {}, 'Nur den Pfeil genommen. '), 'Du rechnest immer Zahl von k + Pfeil, nie nur den Pfeil.'), h('li', {}, h('b', {}, 'Q nicht sortiert. '), 'Die kleinste Zahl steht vorne.'), h('li', {}, h('b', {}, 'Größere Zahl eingetragen. '), 'Nur ändern, wenn es wirklich kleiner wird.'),
    h('li', {}, h('b', {}, 'Pfeil rückwärts benutzt. '), 'Nur Pfeile, die von k weggehen.'), h('li', {}, h('b', {}, 'Weg oder Länge vergessen. '), 'Beides extra hinschreiben.')),
    h('p', {}, h('b', {}, 'Merksatz: '), 'Kleinsten nehmen, Pfeile rechnen, kleiner? Dann eintragen.'));

  const chapters = [...new Set(S.map((s) => s.chapter))], el = h('section', { class: 'card lesson' }); let i = 0;
  const show = (n, scroll = true) => {
    i = Math.max(0, Math.min(S.length - 1, n)); const s = S[i], last = i === S.length - 1;
    el.replaceChildren(h('div', { class: 'chapters' }, chapters.map((c) => h('button', { type: 'button', class: c === s.chapter ? 'on' : '', onclick: () => show(S.findIndex((x) => x.chapter === c)) }, c))),
      h('div', { class: 'bar sm', role: 'progressbar', 'aria-valuenow': i + 1, 'aria-valuemin': 1, 'aria-valuemax': S.length }, h('i', { style: `width:${((i + 1) / S.length) * 100}%` })),
      h('h2', {}, s.title), ...s.body.flat(),
      h('div', { class: 'row foot' }, h('button', { class: 'btn', type: 'button', disabled: i === 0, onclick: () => show(i - 1) }, 'Zurück'), last ? h('button', { class: 'btn primary', type: 'button', onclick: () => onDone?.() }, 'Verstanden, zusammen lösen') : h('button', { class: 'btn primary', type: 'button', onclick: () => show(i + 1) }, 'Weiter'), h('span', { class: 'hint' }, `${i + 1} von ${S.length}`)));
    if (scroll) el.scrollIntoView({ block: 'start' });
  };
  show(0, false);
  return { el, dispose() {}, show, count: S.length };
}

/** Solve a new graph together: pick k, do each sum, decide, then see what to write down. */
export function createDijkstraGuided(inst, { onDone } = {}) {
  const R = rounds(inst.graph), el = h('section', { class: 'card lesson' }); let r = 0, c = -1;
  const fb = h('div', { 'aria-live': 'polite' });
  const ok = (t) => h('div', { class: 'fb-box ok' }, t), bad = (t) => h('div', { class: 'fb-box bad' }, t);
  const btn = (t, f, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: f }, t);
  const frame = (title, ...kids) => { fb.replaceChildren(); const x = R.list[Math.min(r, R.list.length - 1)];
    el.replaceChildren(h('div', { class: 'bar sm' }, h('i', { style: `width:${(r / (R.list.length + 1)) * 100}%` })), h('h2', {}, title),
      draw(inst.graph, r < R.list.length ? { activeNode: c >= 0 ? x.k : null, doneNodes: r ? R.list[r - 1].done : [], highlightEdges: c >= 0 && x.calc[c] ? [`${x.k}->${x.calc[c].to}`] : [] } : {}), ...kids.flat(), fb); };
  const now = (x) => x.before && Object.fromEntries(Object.entries(x.before));
  const status = (x) => { const d = now(x); x.calc.slice(0, Math.max(0, c)).forEach((e) => { if (e.better) d[e.to] = e.sum; }); return h('div', { class: 'chips', 'aria-label': 'Aktueller Stand' }, inst.graph.nodes.map((n) => { const fin = (r ? R.list[r - 1].done : []).includes(n) || (c >= 0 && n === x.k); return h('span', { class: fin ? 'fin' : '' }, `${n}: ${inf(d[n])}`, fin ? ' ✓' : ''); })); };

  function choose() {
    const x = R.list[r]; c = -1; const openN = x.queue.map(([n]) => n).sort();
    frame(`${x.no}. Durchlauf: Wer ist dran?`, status(x), h('p', { class: 'hint' }, '✓ heißt fertig. ∞ heißt: noch kein Weg bekannt.'), h('p', {}, h('b', {}, 'Welcher offene Ort hat jetzt die kleinste Zahl?')),
      h('div', { class: 'row' }, openN.map((n) => btn(n, () => n === x.k ? (c = 0, x.calc.length ? sum() : write()) : fb.replaceChildren(bad(`${n} hat ${inf(x.before[n])}. Es gibt einen offenen Ort mit einer kleineren Zahl.`))))));
  }
  function sum() {
    const x = R.list[r], e = x.calc[c], inp = h('input', { class: 't short', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Summe' });
    const check = () => { if (inp.value.trim() === '') return; if (Number(inp.value) !== e.sum) return fb.replaceChildren(bad(Number(inp.value) === e.w ? `Das ist nur der Pfeil. Du brauchst den ganzen Weg ab s: Zahl von ${x.k} (${e.base}) + Pfeil (${e.w}).` : `Nicht ganz. Rechne Zahl von ${x.k} (${e.base}) + Pfeil (${e.w}).`));
      inp.disabled = true; inp.classList.add('ok'); ask.remove();
      const go = (b) => b === e.better ? (fb.replaceChildren(ok(e.better ? `Genau. Neu: ${e.to}: ${e.sum} und pred(${e.to}) = ${x.k}.` : `Genau. ${e.sum} ist nicht kleiner als ${inf(e.old)}, also bleibt alles.`)), q.replaceWith(btn('Weiter', () => { c++; c < x.calc.length ? sum() : write(); }, 'primary'))) : fb.replaceChildren(bad(e.better ? `${e.sum} ist kleiner als ${inf(e.old)}. Also eintragen.` : `${e.sum} ist nicht kleiner als ${inf(e.old)}. Nur kleinere Zahlen eintragen.`));
      const q = h('div', {}, h('p', {}, h('b', {}, `Bei ${e.to} steht bisher ${inf(e.old)}. Was machst du?`)), h('div', { class: 'row' }, btn(`${e.sum} eintragen`, () => go(true)), btn('Nichts ändern', () => go(false))));
      fb.replaceChildren(); fb.before(q); };
    const ask = btn('Prüfen', check, 'primary'); inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') check(); });
    frame(`${x.no}. Durchlauf: Pfeil ${x.k} → ${e.to}`, status(x), h('p', {}, `Pfeil ${c + 1} von ${x.calc.length}, die von ${x.k} weggehen. `, h('b', {}, `Wie lang ist der Weg nach ${e.to}, wenn du über ${x.k} gehst?`)), h('div', { class: 'row' }, inp, ask));
    inp.focus({ preventScroll: true });
  }
  function write() {
    const x = R.list[r]; c = x.calc.length;
    frame(`${x.no}. Durchlauf: aufschreiben`, x.calc.length ? null : h('p', {}, `Von ${x.k} geht kein Pfeil zu einem offenen Ort. Es gibt nichts zu rechnen.`), h('p', {}, 'Schreib das jetzt auch auf dein eigenes Blatt. Genau das gibst du in der Klausur ab.'), paper(R, x.no),
      h('div', { class: 'row' }, btn(r + 1 < R.list.length ? 'Nächster Durchlauf' : 'Weg ablesen', () => { r++; r < R.list.length ? choose() : finish(); }, 'primary')));
  }
  function finish() {
    const P = h('input', { class: 't', placeholder: 's … t', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', id: 'dj-p' }), L = h('input', { class: 't short', inputmode: 'numeric', autocomplete: 'off', id: 'dj-l' });
    const b = btn('Prüfen', () => { const p = (P.value.toLowerCase().match(/[a-z]/g) || []).join(''), g1 = p === R.path.join(''), g2 = Number(L.value) === R.distance && L.value.trim() !== '';
      P.classList.toggle('ok', g1); P.classList.toggle('no', !g1); L.classList.toggle('ok', g2); L.classList.toggle('no', !g2);
      if (g1 && g2) { b.remove(); fb.replaceChildren(ok(h('b', {}, 'Geschafft. Du hast die ganze Aufgabe gelöst.')), h('div', { class: 'row' }, btn('Jetzt allein lösen', () => onDone?.('solo'), 'primary'), btn('Noch einmal mit anderen Zahlen', () => onDone?.('again')))); onDone?.('finished'); }
      else fb.replaceChildren(bad(!g1 ? `Geh rückwärts: t kommt aus ${R.prev.t}. Und woher kommt ${R.prev.t}? Am Ende umdrehen, sodass s vorne steht.` : 'Die Länge ist die letzte Zahl, die bei t stand.')); }, 'primary');
    frame('Zum Schluss: den Weg ablesen', paper(R, R.list.length, -1), h('p', {}, 'Fang bei t an und folge pred rückwärts bis s.'), h('div', { class: 'fields' }, h('div', { class: 'field' }, h('label', { for: 'dj-p' }, 'Kürzester Weg, von s nach t'), P), h('div', { class: 'field' }, h('label', { for: 'dj-l' }, 'Länge'), L)), h('div', { class: 'row' }, b));
  }
  choose();
  return { el, dispose() {}, rounds: R };
}

/**
 * Grundlagen: the small steps inside the big maths tasks, trained one by one until they are fast.
 * Content: gen/basics.js (GROUPS, BASICS, task). Progress: store.state.q['base:<skill>'], never in the list of attempts.
 * First part: what an answer means, without any DOM, so node can test it. Second part: formula with live boxes, round, pages.
 */
import { h } from './ui.js';
import { bold, tx, head as fat, alike } from './math.js';
import { icon } from './icons.js';
import { focusTop, foot, ibtn } from './focus.js';
import { newSeed } from './rng.js';
import { GROUPS, BASICS, task } from './gen/basics.js';

/* ================= state of a skill ================= */
const KEY = (id) => 'base:' + id, BLANK = { days: 0, day: '', n: 0, row: 0, lvl: 1, ms: [] }, TOP = 3, SLOW = 90000;
const dayOf = (now) => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const can = (r) => Boolean(r?.ok) && r.lvl >= TOP && r.row >= 3;

/**
 * State after one more answer. row counts the right ones in a row on the current level: two lift it, on level 3 the third one means "kann ich".
 * helped: the rule was open, so a right answer proves nothing. test: right within 2.5 times the goal starts at level 3, one short of "kann ich".
 */
export function answered(old, { ok, helped = false, test = false, ms = 0, sec = 10 }, now = Date.now()) {
  const r = { ...BLANK, ...old }, out = { t: now, ok: Boolean(ok), sure: true, days: r.days, day: r.day, n: r.n + 1, row: r.row, lvl: r.lvl, ms: r.ms };
  if (!ok) return { ...out, days: 0, day: '', row: 0, lvl: Math.max(1, r.lvl - 1) };
  if (helped) return { ...out, ok: old ? r.ok : true };
  if (ms) out.ms = [...r.ms, Math.round(Math.min(ms, SLOW))].slice(-5);
  const quick = test && ms <= sec * 2500;
  if (quick && (r.lvl < TOP || r.row < 2)) { out.lvl = TOP; out.row = 2; } else if (test && !quick && r.lvl < 2) { out.lvl = 2; out.row = 1; } else { out.row = r.row + 1; if (out.lvl < TOP && out.row >= 2) { out.lvl++; out.row = 0; } }
  if (can(out) && out.day !== dayOf(now)) { out.days++; out.day = dayOf(now); }
  return out;
}
export const WORD = { new: 'neu', due: 'dran', once: 'übt', can: 'kann ich', safe: 'sitzt' };
/** new, due (last one wrong), once (practising), can, safe (can on two different days) */
export const stateOf = (r) => (!r?.n ? 'new' : !r.ok ? 'due' : !can(r) ? 'once' : r.days >= 2 ? 'safe' : 'can');

/* ================= what comes next ================= */
/** Weakest first: wrong last time, then practising (low level, long ago), then "kann ich" from another day, new ones, and at the end what is done for today. */
export function byNeed(list, get, now = Date.now()) {
  const today = dayOf(now), rank = (r) => { const s = stateOf(r); return s === 'due' ? 0 : s === 'once' ? 1 : s === 'can' && r.day !== today ? 2 : s === 'new' ? 3 : s === 'can' ? 4 : 5; };
  return list.map((s, i) => { const r = get(s.id), k = rank(r); return { s, k, a: k === 1 ? r.lvl * 10 + r.row : 0, t: k > 1 ? r?.t || 0 : 0, i }; }).sort((x, y) => x.k - y.k || x.a - y.a || x.t - y.t || x.i - y.i);
}
/** The chosen skills one after the other, then again from the front, so the same one never comes twice in a row. */
const spread = (ids, n) => (ids.length ? Array.from({ length: n }, (_, i) => ids[i % ids.length]) : []);
/** Mixed round: at most six skills, at most two of them new, new ones only while there is not enough to repair. */
export function mixIds(list, get, n = 10, now = Date.now()) {
  const all = byNeed(list, get, now), due = all.filter((x) => x.k === 0).length, old = all.filter((x) => x.k !== 3), fresh = all.filter((x) => x.k === 3).slice(0, due > 4 ? 0 : 2);
  const first = old.filter((x) => x.k < 3).slice(0, 6 - fresh.length), pick = [...first, ...fresh]; for (const x of old) if (pick.length < 6 && !pick.includes(x)) pick.push(x);
  return spread(pick.map((x) => x.s.id), n);
}
/** Warm-up before a big task: only skills this topic needs. */
export const topicIds = (list, get, topic, n = 8, now = Date.now()) => spread(byNeed(list.filter((s) => s.types.includes(topic)), get, now).slice(0, n).map((x) => x.s.id), n);
/** A missed skill comes back two tasks later, at most twice per round. at = place of the task that went wrong. */
export function comeBack(queue, at) { const id = queue[at].id; if (queue.filter((x) => x.id === id && x.back).length >= 2) return false; queue.splice(Math.min(at + 2, queue.length), 0, { id, back: true }); return true; }

/* ================= typing and checking ================= */
const M = '−';
/** Text of a box after one more key: digits, comma, slash, minus (switches the sign), back. */
export function typed(s, key) {
  if (key === 'back') return s.slice(0, -1);
  if (key === M) return s[0] === M ? s.slice(1) : M + s;
  if (s.length >= 8) return s;
  if (key === ',') return s.split('/').pop().includes(',') ? s : s + (/\d$/.test(s) ? ',' : '0,');
  if (key === '/') return s.includes('/') || !/\d$/.test(s) ? s : s + '/';
  return s + key;
}
/** Number behind the typed text, null while it is unfinished. */
export function valueOf(s) { const m = /^(−?)(\d+(?:,\d+)?)(?:\/(\d+(?:,\d+)?))?$/.exec(s), x = (t) => Number(t.replace(',', '.')); return m ? (m[1] ? -1 : 1) * x(m[2]) / (m[3] ? x(m[3]) : 1) : null; }
const same = (a, b) => a != null && Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
/** What belongs into every box and whether the typed text is that value; with anyOrder the boxes may be swapped. */
export function check(item, texts) {
  const vals = texts.map(valueOf); if (!item.anyOrder) return item.boxes.map((b, i) => ({ ok: same(vals[i], b.v), b }));
  const left = [...item.boxes], out = vals.map((v) => { const k = left.findIndex((b) => same(v, b.v)); return k < 0 ? null : { ok: true, b: left.splice(k, 1)[0] }; });
  return out.map((x) => x || { ok: false, b: left.shift() });
}
/** A solution the way one would type it. */
export function written({ v, frac }) {
  const s = v < 0 ? M : '', a = Math.abs(v), dec = Math.round(a * 1e4) / 1e4;
  if (frac || Math.abs(dec - a) > 1e-9) for (let d = 1; d <= 1000; d++) if (Math.abs(a * d - Math.round(a * d)) < 1e-7) return s + Math.round(a * d) + (d > 1 ? '/' + d : '');
  return s + String(dec).replace('.', ',');
}

/* ================= formula with live boxes ================= */
/** Room for a box, in em of the formula. Boxes in exponents are drawn a little larger than KaTeX would, so they stay readable. */
const rule = (k) => `\\rule[${(-0.36 * k).toFixed(3)}em]{${(1.5 * k).toFixed(3)}em}{${(1.4 * k).toFixed(3)}em}`;
const boxTex = (i) => `\\mathord{\\htmlClass{bs-b${i}}{\\mathchoice{${rule(1)}}{${rule(1)}}{\\htmlClass{bs-s}{${rule(0.8)}}}{\\htmlClass{bs-ss}{${rule(0.8)}}}}}`;
/** Lines of an aligned block without their alignment: on the phone that leaves more room for each line. */
function rowsOf(tex) {
  const m = /^\s*\\begin\{aligned\}([\s\S]*)\\end\{aligned\}\s*$/.exec(tex); if (!m) return null; let deep = 0, row = ''; const out = [];
  for (const [k] of m[1].matchAll(/\\(?:begin|end)\{[a-z*]+\}|\\\\(?:\[[^\]]*\])?|\\[a-zA-Z]+|\\.|[^\\]/g)) { if (k.startsWith('\\begin')) deep++; else if (k.startsWith('\\end')) deep--; if (!deep && k.startsWith('\\\\')) { out.push(row); row = ''; } else if (deep || k !== '&') row += k; }
  return [...out, row];
}
/** Cuts a formula where a line may end: strong at \quad, weak in front of "=". Never inside braces, brackets or a matrix. gap = space in em that falls away when the line breaks there. */
export function parts(tex, narrow = false) {
  const lines = narrow && rowsOf(tex); if (lines) return lines.flatMap((t, i) => parts(t).map((p, k) => (i && !k ? { ...p, how: 'line', gap: 0 } : p)));
  const out = [], re = /\\(?:begin|end)\{[a-z*]+\}|\\left(?![a-z])|\\right(?![a-z])|\\q?quad(?![a-z])|\\[a-zA-Z]+|\\.|[{}=]/g; let deep = 0, from = 0, how = '', gap = 0, m;
  const cut = (end, start, kind, space) => { const t = tex.slice(from, end).trim(); if (t) out.push({ t, how, gap }); if (t || !out.length) { how = kind; gap = space; } from = start; };
  while ((m = re.exec(tex))) {
    const k = m[0], end = re.lastIndex;
    if (k === '{' || k === '\\left' || k.startsWith('\\begin')) deep++; else if (k === '}' || k === '\\right' || k.startsWith('\\end')) deep--;
    else if (!deep && k === '=' && tex.slice(from, m.index).trim()) cut(m.index, m.index, 'weak', 0);
    else if (!deep && /quad$/.test(k) && !/^\s*\\(?:Long)?[Rr]ightarrow\s*$/.test(tex.slice(from, m.index))) cut(m.index, end, 'strong', k === '\\qquad' ? 2 : 1);
  }
  cut(tex.length, tex.length, '', 0); return out;
}
const katex = () => (document.documentElement.classList.contains('has-math') ? window.katex : null);
const OPT = { throwOnError: true, strict: 'ignore', output: 'html', trust: (c) => c.command === '\\htmlClass' && /^bs-(b\d|ss?)$/.test(c.class) };

/** The formula of one item. boxes[i].el is the box, set(i, text) fills it, fit() chooses size and line breaks. */
export function drawFormula(item, { live = true } = {}) {
  if (item.options) live = false; // the place of the right option is only looked at
  const pick = Boolean(item.options) && /^[^?]*\?[^?]*$/.test(item.tex), n = pick ? 1 : item.boxes?.length || 0, K = katex(), f = h('div', { class: 'bs-f' }), boxes = Array.from({ length: n }, (_, i) => { const v = h('span', { class: 'bs-v' }), el = h('span', { class: 'bs-box', role: live ? 'textbox' : null, tabindex: live ? '0' : null, 'aria-label': live ? (n > 1 ? `Feld ${i + 1} von ${n}` : 'Dein Ergebnis') : null, dataset: { i } }, v); return { el, v }; });
  let segs = [], drawn = false;
  if (K) try {
    segs = parts(item.options ? item.tex.replace('?', '\\box{0}') : item.tex, innerWidth < 600).map(({ t, how, gap }, i) => {
      const box = h('template', {}); box.innerHTML = K.renderToString((i ? '{}' : '') + '\\displaystyle ' + t.replace(/^\\Rightarrow\s*\\q?quad/, '\\Rightarrow\\;\\;').replace(/\\box\{(\d)\}/g, (_, k) => boxTex(k)), OPT);
      return { how, gap, br: h('i', { class: 'bs-br', style: gap ? `width:${gap}em` : null, 'aria-hidden': 'true' }), el: h('span', { class: 'bs-seg' }, box.content) };
    });
    segs.forEach((s) => f.append(s.br, s.el)); boxes.forEach((b, i) => { const at = f.querySelector('.bs-b' + i); if (!at) throw new Error('box ' + i + ' is missing'); (at.querySelector('.bs-s, .bs-ss') || at).replaceChildren(b.el); });
    // only the boxes speak, the formula itself is read from the typed text
    const quiet = (el) => { for (const c of el.children) if (c.classList.contains('bs-box')) continue; else if (c.querySelector('.bs-box')) quiet(c); else c.setAttribute('aria-hidden', 'true'); };
    f.querySelectorAll('.katex-html').forEach((x) => x.removeAttribute('aria-hidden')); quiet(f); f.prepend(h('span', { class: 'vh' }, item.say.replace(/▢/g, ' … '))); drawn = true; if (pick) { boxes[0].el.classList.add('pick'); boxes[0].v.textContent = '?'; }
  } catch (e) { console.warn('formula stays typed:', item.tex, e.message); }
  if (!drawn) { segs = []; f.classList.add('typed'); f.replaceChildren(h('p', {}, item.say), ...(n && !pick ? [h('div', { class: 'bs-plain' }, boxes.map((b) => b.el))] : [])); }

  /** keep: only the size may change, the line breaks stay (while typing). */
  function fit(W, H, max, keep) {
    if (!drawn || !(W > 0)) return;
    const ref = 20; f.style.fontSize = ref + 'px'; f.classList.remove('wraps');
    const size = segs.map((s) => { const r = s.el.getBoundingClientRect(); return { w: r.width / ref, h: Math.max(1.3, r.height / ref) }; });
    const at = (on) => { let w = 0, hi = 0, line = 0, wide = 0; size.forEach((s, i) => { if (i && on[i]) { hi += line + 0.35; line = 0; w = 0; } else if (i) w += segs[i].gap; w += s.w; wide = Math.max(wide, w); line = Math.max(line, s.h); }); return Math.min(max, W / (wide + 0.04), H / (hi + line)); };
    const steps = segs.some((s) => s.how === 'strong' || s.how === 'line'); let best = segs.map((s) => s.br.classList.contains('on'));
    if (!keep) { let top = -1; for (let c = 0; c < 2 ** (segs.length - 1); c++) {
      const on = segs.map((s, i) => i > 0 && Boolean(c & (2 ** (i - 1)))); if (segs.some((s, i) => s.how === 'line' && !on[i])) continue; const strong = segs.some((s, i) => s.how === 'strong' && !on[i]), weak = segs.some((s, i) => s.how === 'weak' && on[i]);
      const size1 = at(on), score = size1 * (size1 < 21 ? 0.6 : 1) * 0.82 ** on.filter(Boolean).length * (weak && strong ? 0.6 : weak && steps ? 0.72 : 1); if (score > top) { top = score; best = on; } } }
    segs.forEach((s, i) => s.br.classList.toggle('on', Boolean(best[i]))); const px = at(best);
    f.style.fontSize = Math.max(16, Math.floor(px * 10) / 10) + 'px'; f.classList.toggle('wraps', px < 16);
  }
  return { el: f, boxes, fit, set: (i, t) => { boxes[i].v.textContent = t; },
    /** The right option at its place in the formula. */
    option(ok) { if (!pick || !drawn) return; boxes[0].v.replaceChildren(...[tx(item.answer)].flat()); boxes[0].el.classList.add(ok ? 'ok' : 'fix'); },
    /** Right values in place; what was typed instead stays readable next to it, crossed out. */
    solve(res, texts) { res.forEach((r, i) => { const { el, v } = boxes[i], right = written(r.b), wrong = !r.ok && texts?.[i]; el.classList.add(r.ok ? 'ok' : 'fix'); if (!r.ok) v.replaceChildren(wrong ? h('s', {}, wrong) : '', h('b', {}, right)); if (live) { el.setAttribute('aria-readonly', 'true'); el.setAttribute('aria-label', r.ok ? 'richtig' : `richtig ist ${right}${wrong ? `, deine Antwort war ${wrong}` : ''}`); } }); } };
}
/** Solved formula for a list, as large as the list allows. */
function solvedFormula(item) {
  const f = drawFormula(item, { live: false }), el = h('span', { class: 'bs-done' }, f.el); if (item.options) { f.option(true); if (!f.boxes.length) el.append(tx(item.answer)); } else { f.solve(item.boxes.map((b) => ({ ok: true, b }))); f.boxes.forEach((b, i) => f.set(i, written(item.boxes[i]))); }
  new ResizeObserver(() => f.fit(el.clientWidth, 400, 23)).observe(el); return el;
}

/** The styles belong to maths alone, so no other subject loads them. */
export const loadStyle = () => new Promise((ok) => { const l = h('link', { rel: 'stylesheet', href: new URL('./basics.css', import.meta.url).href, onload: ok, onerror: ok }); document.head.append(l); setTimeout(ok, 4000); });

/* ================= links from other pages ================= */
const get = (store) => (id) => store.state.q[KEY(id)], skill = (id) => BASICS.find((s) => s.id === id);
const count = (store) => { const c = { new: 0, due: 0, once: 0, can: 0, safe: 0 }; for (const s of BASICS) c[stateOf(get(store)(s.id))]++; return { ...c, all: BASICS.length, done: c.can + c.safe }; };
export const allDone = (store) => { const c = count(store); return c.done === c.all; };
/** The quick test leads only on the first visit, later it is the quiet second way. */
const testFirst = (c) => c.new === c.all;
let origin = null; // the big task a warm-up was opened from

/** Card on the start page. */
export function basicsCard(store, go) {
  const c = count(store), t = testFirst(c), weak = byNeed(BASICS, get(store)).filter((x) => x.k < 2).slice(0, 2).map((x) => x.s.title);
  return h('section', { class: 'card warm bs-card' }, h('span', { class: 'mark soft' }, icon('basics', 25)), h('div', {}, h('div', { class: 'eyebrow' }, 'Zum Warmwerden'), h('p', {}, h('b', {}, 'Grundlagen. '), t ? 'Vorzeichen, Klammern, Potenzen, Ableiten: kleine Aufgaben, bis jeder Schritt schnell geht.' : weak.length ? [`${c.done} von ${c.all} kannst du. Als Nächstes: `, fat(weak.join(' und ')), '.'] : `${c.done} von ${c.all} kannst du.`)),
    h('div', { class: 'bs-card-b' }, h('button', { class: 'btn', type: 'button', onclick: () => go(t ? 'basics/test' : 'basics/mix') }, t ? 'Schnelltest' : '10 kleine Aufgaben'), h('button', { class: 'btn ghost', type: 'button', onclick: () => go('errors') }, 'Fehlertraining')));
}
/** One line for the short way: how far the basics are. */
export const basicsLine = (store) => { const c = count(store); return c.new === c.all ? 'Kleine Schritte üben' : `${c.done} von ${c.all} kannst du`; };
/** Quiet line at a big task: the small steps it is made of. */
export function stepsLine(store, topic, label = 'Kleine Schritte dafür') {
  const l = byNeed(BASICS.filter((s) => s.types.includes(topic)), get(store)); if (!l.length) return null; const names = l.slice(0, 3).map((x) => x.s.title).join(' · ');
  return h('a', { class: 'bs-link', href: '#basics/t-' + encodeURIComponent(topic), onclick: () => { origin = location.hash; } }, icon('basics', 21), h('span', {}, h('b', {}, label + ': '), names, l.length > 3 ? ` · ${l.length - 3} weitere` : ''), icon('next', 19, 2.2));
}

/* ================= pages ================= */
export function basicsPage({ store, app, head, param, topics, sprint }) {
  const of = get(store), go = (x) => app.navigate(x ? 'basics/' + x : 'basics');
  if (!param) return overview();
  if (param === 'mix') return round({ kind: 'mix', title: 'Kleine Aufgaben', sub: 'Gemischt, ohne Taschenrechner', ids: mixIds(BASICS, of) });
  if (param === 'test') { const all = GROUPS.flatMap((g) => BASICS.filter((s) => s.group === g.id)), open = all.filter((s) => stateOf(of(s.id)) === 'new'), list = open.length ? open : all; return round({ kind: 'test', title: 'Schnelltest', sub: list[0].title, ids: list.map((s) => s.id) }); }
  if (skill(param)) return round({ kind: 'one', title: skill(param).title, sub: 'Stufe 1', ids: Array(8).fill(param) });
  const t = param.startsWith('t-') && topics.find((x) => x.id === decodeURIComponent(param.slice(2))), ids = t ? topicIds(BASICS, of, t.id) : [];
  if (!ids.length) return go(''); const home = `#train/${encodeURIComponent(t.id)}/`;
  return round({ kind: 'warm', title: 'Kleine Schritte', sub: t.title, ids, topic: t, close: origin?.startsWith(home) ? origin : home + (sprint ? 'kern' : 'gefuehrt') });

  /* ---------- all skills ---------- */
  function overview() {
    const c = count(store), t = testFirst(c), next = [...new Set(mixIds(BASICS, of))].slice(0, 3).map((id) => skill(id).title), mins = Math.max(2, Math.round(BASICS.filter((s) => stateOf(of(s.id)) === 'new').reduce((n, s) => n + s.sec * 1.1, 0) / 60));
    const hero = t ? [h('h2', {}, 'Schnelltest'), h('p', {}, `Eine kleine Aufgabe zu jeder Regel, zusammen ${c.all}, etwa ${mins} Minuten. Danach weißt du, was dir fehlt. Aufhören geht jederzeit.`), h('div', { class: 'row' }, ibtn('>right', 'Test starten', () => go('test'), 'primary big'), h('button', { class: 'btn ghost', type: 'button', onclick: () => go('mix') }, 'Lieber gleich üben'))]
      : [h('h2', {}, '10 kleine Aufgaben'), h('p', {}, c.done === c.all ? 'Du kannst alles. Eine Runde am Tag hält es frisch.' : ['Zuerst: ', fat(next.join(', ')), '.']), h('div', { class: 'row' }, ibtn('>right', 'Los geht’s', () => go('mix'), 'primary big'), h('button', { class: 'btn ghost', type: 'button', onclick: () => go('test') }, c.new ? `Schnelltest fortsetzen (noch ${c.new})` : 'Schnelltest wiederholen'))];
    const legend = [['safe', c.safe === 1 ? 'sitzt' : 'sitzen'], ['can', 'kannst du'], ['once', 'übst du'], ['due', 'dran'], ['new', 'neu']].filter(([k]) => c[k]).map(([k, w]) => h('span', { class: 'is-' + k }, h('i', { 'aria-hidden': 'true' }), `${c[k]} ${w}`));
    app.setPage(head('Grundlagen', 'Die kleinen Schritte aus den großen Aufgaben, einzeln geübt.'),
      h('section', { class: 'card hero next bs-hero' }, h('div', { class: 'hero-pic', 'aria-hidden': 'true' }, icon('basics', 210, 1.1)), hero),
      c.new === c.all ? null : h('section', { class: 'bs-tally', 'aria-label': 'Dein Stand' }, h('div', { 'aria-hidden': 'true' }, GROUPS.map((g) => h('span', {}, BASICS.filter((s) => s.group === g.id).map((s) => h('i', { class: 'is-' + stateOf(of(s.id)) }))))), h('p', {}, legend)),
      GROUPS.map((g) => { const l = BASICS.filter((s) => s.group === g.id), said = c.new < c.all; if (!l.length) return null; const ok = l.filter((s) => can(of(s.id))).length;
        return h('section', { class: 'bs-group' }, h('div', { class: 'bs-group-h' }, h('h2', {}, g.title), h('span', { class: 'path-n' }, `${ok} von ${l.length}`)), h('ul', {}, l.map((s) => { const st = stateOf(of(s.id)); return h('li', {}, h('button', { class: 'bs-skill is-' + st, type: 'button', onclick: () => go(s.id) }, h('b', {}, fat(s.title)), h('span', { class: 'bs-r' }, bold(s.rule)), h('span', { class: 'st' }, st === 'can' || st === 'safe' ? icon('check', 16, 3) : null, said ? WORD[st] : null))); }))); }),
      h('a', { class: 'bs-link', href: '#errors' }, icon('target', 21), h('span', {}, h('b', {}, 'Fehlertraining: '), 'zehn Denkfehler aus deinen eigenen Rechnungen'), icon('next', 19, 2.2)));
  }

  /* ---------- a round ---------- */
  function round({ kind, title, sub, ids, topic, close = '#basics' }) {
    const queue = ids.map((id) => ({ id })), one = kind === 'one', test = kind === 'test', begin = new Map(ids.map((id) => [id, stateOf(of(id))])), done = [], lastTex = new Map(), groupAt = (i) => skill(queue[i].id).group, before = test && ids.length < BASICS.length ? BASICS.length - ids.length : 0;
    const top = focusTop({ close, title, sub, cls: test ? 'bs-test' : '' }), subEl = top.querySelector('.fx-t p'), stage = h('section', { class: 'bs-stage' }), desk = h('section', { class: 'bs-desk' }), say = h('p', { class: 'vh', role: 'status', 'aria-live': 'polite' }), page = h('div', { class: 'bs' }, stage, desk, say);
    let at = -1, cur = null, timer = 0;
    mark(1); app.setPage(top, page); addEventListener('keydown', onKey); const eye = new ResizeObserver(() => cur?.fit(true)); eye.observe(page); next();
    return () => { clearTimeout(timer); removeEventListener('keydown', onKey); removeEventListener('pointerdown', tapOn); eye.disconnect(); };

    /** Place in the round; the test shows its groups instead of single tasks. */
    function mark(i, rest) {
      top.set(before + i - (rest ? 1 : 0), before + queue.length); if (!test) return; const left = queue.slice(i - 1).map((x) => skill(x.id).group);
      top.querySelector('.pl-bar').replaceChildren(...GROUPS.map((g) => { const all = BASICS.filter((s) => s.group === g.id).length, open = left.filter((x) => x === g.id).length; return h('i', { style: `flex:${all} 1 0;--p:${Math.round((1 - open / all) * 100)}%` }); }));
    }
    /** Small stop between two groups of the test. */
    function stop() {
      const g = groupAt(at), l = done.filter((x) => x.s.group === g), to = groupAt(at + 1), n = queue.filter((x, i) => i > at && skill(x.id).group === to).length, name = (id) => GROUPS.find((x) => x.id === id).title, shown = Date.now();
      const on = ibtn('>right', 'Weiter', () => Date.now() - shown > 300 && next(true), 'primary'); delete page.dataset.at; mark(at + 2, true); subEl.textContent = 'Kurze Pause';
      stage.onpointerdown = null; stage.replaceChildren(h('div', { class: 'bs-stop' }, h('p', {}, name(g)), h('h2', {}, `${l.filter((x) => x.ok).length} von ${l.length} richtig`), h('p', { class: 'hint' }, `Als Nächstes: ${name(to)}, ${n === 1 ? 'eine Aufgabe' : n + ' Aufgaben'}.`)));
      desk.className = 'bs-desk rest'; desk.replaceChildren(on, h('button', { class: 'btn ghost', type: 'button', onclick: () => go('mix') }, 'Für heute genug, jetzt üben')); cur = { fit() {}, live: () => false, on: () => on.click() }; on.focus({ preventScroll: true });
    }
    function next(on) {
      clearTimeout(timer); removeEventListener('pointerdown', tapOn); cur = null; if (test && on !== true && at >= 0 && at + 1 < queue.length && groupAt(at) !== groupAt(at + 1)) return stop(); at++; if (at >= queue.length) return end();
      const { id } = queue[at], s = skill(id), lvl = test ? 2 : of(id)?.lvl || 1; let it, k = 0;
      do it = task(id, lvl, newSeed()); while (it.tex + (it.say || '') === lastTex.get(id) && ++k < 6); lastTex.set(id, it.tex + (it.say || ''));
      mark(at + 1); if (one) subEl.textContent = 'Stufe ' + lvl; if (test) subEl.textContent = GROUPS.find((g) => g.id === s.group)?.title || '';
      show(s, it);
    }
    function show(s, it) {
      const choice = Boolean(it.options), texts = (it.boxes || []).map(() => ''), started = Date.now(); let act = 0, open = false, helped = false, over = false;
      const f = drawFormula(it), slot = h('div', { class: 'bs-slot' }, f.el), ruleBox = h('div', { class: 'bs-rule' }), ask = h('h2', { class: 'bs-ask', tabindex: '-1' }, tx(it.ask));
      const ruleB = h('button', { class: 'btn', type: 'button', 'aria-expanded': 'false', onclick: () => look(!open) }), dunno = h('button', { class: 'btn', type: 'button', onclick: () => fresh() || finish(false) }, 'Weiß ich nicht');
      const fit = (all) => { const wide = stage.clientWidth; f.fit(wide - 4, stage.firstChild.clientHeight - ask.offsetHeight - 24, wide < 480 ? 38 : wide < 700 ? 56 : 62, !all); };
      const slash = it.boxes?.some((b) => b.frac) && !store.state.settings.slash ? h('p', { class: 'hint bs-slash' }, 'Tippe den Bruch mit der Taste ', h('b', {}, '/'), ', zum Beispiel 1/2.') : '';
      const fresh = () => Date.now() - started < 220 || over; // a tap that still belonged to the task before
      stage.replaceChildren(h('div', { class: 'bs-q' }, ask, slot), ruleBox); look(one && at === 0);
      let main = null, opts = [];
      if (choice) { const w = alike(it.options); opts = it.options.map((o, i) => h('button', { class: 'line', type: 'button', onclick: () => fresh() || finish(o === it.answer, o) }, h('i', { 'aria-hidden': 'true' }, 'ABCD'[i]), h('span', {}, w(o)))); desk.replaceChildren(h('div', { class: 'bs-aids' }, ruleB, dunno), h('div', { class: 'lines' }, opts)); }
      else { main = h('button', { class: 'btn primary bs-go', type: 'button', onclick: () => fresh() || enter() }); desk.replaceChildren(h('div', { class: 'bs-aids' }, ruleB, dunno), h('div', { class: 'bs-pad', role: 'group', 'aria-label': 'Zahlen eingeben' }, ['7', '8', '9', 'back', '4', '5', '6', M, '1', '2', '3', '/', '0', ','].map(padKey), main)); }
      desk.className = 'bs-desk' + (choice ? ' pick' : '');
      f.boxes.forEach(({ el }, i) => { el.addEventListener('focus', () => focusOn(i, false)); });
      // the whole stage listens: the box closest to the finger is meant
      stage.onpointerdown = (e) => { if (over || choice || e.target.closest('button, a, .bs-rule')) return; e.preventDefault(); const d = f.boxes.map(({ el }) => { const r = el.getBoundingClientRect(); return Math.hypot(e.clientX - Math.max(r.left, Math.min(e.clientX, r.right)), e.clientY - Math.max(r.top, Math.min(e.clientY, r.bottom))); }); focusOn(d.indexOf(Math.min(...d))); };
      cur = { fit, key }; fit(true); if (choice) ask.focus({ preventScroll: true }); else focusOn(0);
      if (at && stage.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) stage.firstChild.animate([{ opacity: 0, transform: 'translateX(14px)' }, { opacity: 1, transform: 'none' }], { duration: 150, easing: 'ease-out' });

      function padKey(k) {
        const name = { back: 'Löschen', [M]: 'Minus', '/': 'Bruchstrich', ',': 'Komma' }[k]; let down = false;
        const b = h('button', { class: 'bs-key' + (/\d/.test(k) ? '' : ' op'), type: 'button', tabindex: '-1', 'aria-label': name, dataset: { k } }, k === 'back' ? icon('back', 26) : k);
        b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); down = true; key(k); }); b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('click', () => { if (!down) key(k); down = false; }); return b;
      }
      function look(on) { open = on; if (on) helped = true; ruleB.textContent = on ? 'Regel ausblenden' : 'Regel ansehen'; ruleB.setAttribute('aria-expanded', String(on)); ruleBox.replaceChildren(...(on ? [h('p', { class: 'bs-rule-r' }, bold(s.rule)), h('p', { class: 'bs-rule-e' }, 'Beispiel: ', tx(s.ex)), h('p', { class: 'hint' }, 'Mit Regel zählt die Aufgabe noch nicht als gekonnt.')] : []), slash); cur?.fit(); if (cur && !choice) focusOn(act); }
      function focusOn(i, move = true) { if (over) return; act = i; f.boxes.forEach((b, k) => b.el.classList.toggle('on', k === i)); if (move && document.activeElement !== f.boxes[i].el) f.boxes[i].el.focus({ preventScroll: true }); label(); }
      /** Next box that still needs something, null when every box is filled. */
      function gap() { const n = texts.length; for (let k = 1; k <= n; k++) { const i = (act + k) % n; if (valueOf(texts[i]) == null) return i; } return null; }
      function label() { if (!main) return; const g = gap(), ready = valueOf(texts[act]) != null; main.textContent = ready && g != null ? 'Nächstes Feld' : 'Prüfen'; main.classList.toggle('soft', !ready); }
      function key(k) { if (over || choice) return; const before = texts[act]; texts[act] = typed(before, k); if (texts[act] === before) return; f.set(act, texts[act]); label(); fit(); }
      function enter() { if (valueOf(texts[act]) == null) { const el = f.boxes[act].el; focusOn(act); el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); return; } const g = gap(); if (g != null) return focusOn(g); const res = check(it, texts); finish(res.every((x) => x.ok), res); }
      cur.enter = enter; cur.step = (d) => focusOn((act + d + texts.length) % texts.length); cur.opts = opts; cur.live = () => !over;
      // KaTeX writes the lower part of a fraction first, so the way with Tab is set by hand: box after box, then the buttons
      cur.tab = (back) => { if (!f.boxes.some((b) => b.el === document.activeElement)) return false; const to = act + (back ? -1 : 1); if (texts[to] != null) focusOn(to); else (back ? top.querySelector('.fx-x') : ruleB).focus(); return true; };

      function finish(ok, got) {
        over = true; cur.live = () => false; const ms = Date.now() - started, id = s.id, res = choice ? null : got || texts.map((_, i) => ({ ok: false, b: it.boxes[i] }));
        store.state.q[KEY(id)] = answered(of(id), { ok, helped, test, ms, sec: s.sec }); if (slash && ok) store.state.settings.slash = true; store.save(); done.push({ s, it, ok, helped, ms });
        if (!ok && !test) { comeBack(queue, at); mark(at + 1); } page.dataset.at = ok ? 'right' : 'wrong';
        if (choice) { f.option(ok); fit(); } if (choice) opts.forEach((b, i) => { const o = it.options[i], right = o === it.answer; b.disabled = true; if (!right && o !== got) return void b.classList.add('off'); b.classList.add(right ? 'rightline' : 'wrongline'); b.firstChild.replaceChildren(icon(right ? 'check' : 'cross', 18, 3)); });
        else { f.boxes.forEach((b) => b.el.classList.remove('on')); f.solve(res, got ? texts : null); fit(); }
        if (ok) { say.textContent = 'Richtig.'; if (main) { main.classList.add('done'); main.replaceChildren(icon('check', 26, 3), helped ? 'Richtig, mit Regel' : 'Richtig'); } timer = setTimeout(() => page.isConnected && next(), 700); setTimeout(() => over && page.isConnected && cur?.live && addEventListener('pointerdown', tapOn), 0); cur.on = next; return; }
        say.textContent = `Noch nicht. Richtig ist ${choice ? it.answer : res.map((r) => written(r.b)).join(' und ')}.`; const shown = Date.now(), last = at === queue.length - 1, on = ibtn('>right', last ? 'Zum Ergebnis' : 'Weiter', () => Date.now() - shown > 300 && next(), 'primary');
        ruleBox.replaceChildren(h('p', { class: 'bs-why' }, String(it.why).split('\n').flatMap((l, i) => [i ? h('br') : null, tx(l)]))); ruleBox.classList.add('told'); desk.classList.add('told'); desk.replaceChildren(h('div', { class: 'bs-told' }, choice ? h('div', { class: 'lines' }, opts.filter((b) => !b.classList.contains('off'))) : null, h('div', { class: 'bs-again' }, h('b', {}, fat(s.title)), h('p', {}, bold(s.rule)), s.tip ? h('p', { class: 'hint' }, bold(s.tip)) : null)), on); cur.on = () => on.click(); fit(); on.focus({ preventScroll: true });
      }
    }
    function tapOn(e) { if (!e.target.closest?.('.fx-top')) next(); }
    function onKey(e) {
      if (!page.isConnected) return removeEventListener('keydown', onKey);
      if (!cur || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return; const isB = /^(BUTTON|A)$/.test(e.target.tagName) && e.target.closest('.shell');
      if (!cur.live()) { if (e.key === 'Enter' && !e.repeat && !isB) { e.preventDefault(); cur.on?.(); } return; }
      const k = e.key === 'Backspace' || e.key === 'Delete' ? 'back' : e.key === '-' || e.key === M || e.key === '–' ? M : e.key === '.' || e.key === 'Decimal' ? ',' : e.key;
      if (cur.opts.length) { const i = /^[1-4]$/.test(k) ? k - 1 : /^[a-d]$/i.test(k) ? k.toLowerCase().charCodeAt(0) - 97 : -1; if (cur.opts[i] && !e.repeat) { e.preventDefault(); cur.opts[i].click(); } return; }
      if (k === 'Tab') { if (cur.tab(e.shiftKey)) e.preventDefault(); return; }
      if (/^(\d|back|−|,|\/)$/.test(k)) { e.preventDefault(); cur.key(k); } else if (k === 'Enter' && !e.repeat && !isB) { e.preventDefault(); cur.enter(); } else if ((k === 'ArrowRight' || k === 'ArrowLeft') && !isB) { e.preventDefault(); cur.step(k === 'ArrowRight' ? 1 : -1); }
    }

    /* ---------- what the round showed ---------- */
    function end() {
      cur = null; eye.disconnect(); delete page.dataset.at; top.querySelectorAll('.pl-bar i').forEach((x) => { x.className = 'on'; x.style.setProperty('--p', '100%'); }); const right = done.filter((x) => x.ok).length, timed = done.filter((x) => x.ok && !x.helped), avg = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length, sec = timed.length ? avg(timed, (x) => Math.min(x.ms, SLOW) / 1000) : 0, goal = timed.length ? avg(timed, (x) => x.s.sec) : 0;
      const missed = [...new Map(done.filter((x) => !x.ok).map((x) => [x.s.id, x])).values()], up = [...begin].filter(([id, was]) => was !== 'can' && was !== 'safe' && can(of(id))).map(([id]) => skill(id)), all = right === done.length, helped = done.filter((x) => x.ok && x.helped).length;
      const early = test ? BASICS.filter((s) => stateOf(of(s.id)) === 'due' && !missed.some((x) => x.s === s)) : [], gaps = missed.length + early.length;
      const say2 = test ? (gaps ? `${gaps === 1 ? 'Eine Regel fehlt' : gaps + ' Regeln fehlen'} dir noch. ${gaps === 1 ? 'Sie kommt' : 'Sie kommen'} jetzt zuerst.` : 'Dir fehlt keine einzige Regel. Jetzt nur noch schneller werden.') : all ? (one && !can(of(ids[0])) ? 'Alles richtig. Noch ein paar davon, dann kannst du es.' : 'Alles richtig.') : 'Das kommt bald wieder.';
      const row = (x) => h('li', {}, h('button', { class: 'bs-miss', type: 'button', onclick: () => app.navigate('basics/' + x.s.id) }, h('b', {}, fat(x.s.title)), x.it ? solvedFormula(x.it) : null, h('span', { class: 'bs-r' }, bold(x.s.rule)), icon('next', 20, 2.2)));
      const main = kind === 'warm' ? ['Zur großen Aufgabe', () => { location.hash = close; }] : kind === 'test' || kind === 'mix' ? [kind === 'mix' ? 'Noch 10 Aufgaben' : '10 kleine Aufgaben', () => go('mix')] : can(of(ids[0])) ? ['Gemischt weiterüben', () => go('mix')] : ['Noch eine Runde', () => go(ids[0])];
      page.className = 'bs-end'; page.replaceChildren(...[h('div', { class: 'bs-sum' }, h('div', {}, h('h2', {}, h('span', { class: 'bs-big' }, right), h('span', {}, `von ${done.length} richtig`)), h('p', {}, say2)),
        timed.length ? h('dl', { class: 'bs-time' }, h('div', {}, h('dt', {}, 'Dein Tempo'), h('dd', {}, `${Math.max(1, Math.round(sec))} s`)), h('div', {}, h('dt', {}, 'Ziel'), h('dd', {}, `${Math.round(goal)} s`))) : null),
      up.length ? h('p', { class: 'bs-up' }, icon('check', 20, 2.8), h('span', {}, h('b', {}, 'Neu gekonnt: '), fat(up.map((x) => x.title).join(', ')))) : null, helped ? h('p', { class: 'hint' }, `${helped === 1 ? 'Eine Aufgabe' : helped + ' Aufgaben'} mit Regel gelöst, das zählt noch nicht als gekonnt.`) : null,
      gaps ? h('ul', { class: 'bs-missed' }, [...missed, ...early.map((s) => ({ s }))].map(row)) : one || test ? null : h('ul', { class: 'bs-missed bs-trained' }, [...begin.keys()].map((id) => { const st = stateOf(of(id)); return h('li', { class: 'bs-skill is-' + st }, h('b', {}, fat(skill(id).title)), h('span', { class: 'bs-r' }, bold(skill(id).rule)), h('span', { class: 'st' }, st === 'can' || st === 'safe' ? icon('check', 16, 3) : null, WORD[st])); })), foot(h('button', { class: 'btn ghost', type: 'button', onclick: () => go('') }, 'Alle Regeln'), ibtn('>right', main[0], main[1], 'primary'))].filter(Boolean));
      window.scrollTo(0, 0);
    }
  }
}

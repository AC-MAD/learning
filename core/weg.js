/**
 * „Unterwegs“: one wave of 10 small cards over all subjects, made for one thumb. Contract: tasks/unterwegs.md.
 * First part without DOM (which cards, when again), then the page. Content: site/unterwegs/data.json from tools/build.mjs.
 * State per fact: store.state.q['weg:<topic>/<id>'] = { t, ok, sure, days, day, n, row, due }; n 0 = read, not asked yet.
 */
import { h } from './ui.js';
import { icon, subjectIcon } from './icons.js';
import { SUBJECTS, daysLeft } from './subjects.js';
import { SPRINT, CORE, solved, kindOf } from './topics.js';
import { createStore } from './store.js';
import { qid } from './walk.js';
import { bold, head, alike, loadMath } from './math.js';
import { openSheet, keys, ibtn } from './focus.js';
import { loadData } from './vault.js';
import { syncAll } from './sync.js';

/* ---------- when a fact comes again ---------- */
export const SIZE = 10, NEW = 3;
const WAIT = [1, 3, 7], addDays = (t, n) => { const d = new Date(t); return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); };
/** 1, 3, 7 days after the first, second, third day with a right answer. The day before the exam is the last regular one, the day of the exam the very last. Facts to learn by heart: the next day, then the day before the exam, and that is the end. */
export function dueAfter(days, exam, now, kind) {
  const end = +new Date(exam + 'T00:00'); if (kind === 'fact') { const eve = addDays(end, -1), next = addDays(now, 1); return days < 2 && next < eve ? next : now < eve ? eve : addDays(end, 1) - 1; }
  const want = addDays(now, WAIT[Math.min(3, Math.max(1, days)) - 1]);
  return want < end ? want : Math.min(Math.max(addDays(now, 1), addDays(end, -1)), addDays(end, 1) - 1);
}
export function answered(rec, ok, exam, now, kind) {
  const o = rec || {}, d = new Date(now), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, days = !ok ? 0 : (o.days || 0) + (o.day === day ? 0 : 1);
  return { t: now, ok, sure: true, days, day: ok ? day : o.day || '', n: (o.n || 0) + 1, row: ok ? (o.row || 0) + 1 : 0, due: ok ? dueAfter(days, exam, now, kind) : now };
}
export const seen = (now) => ({ t: now, ok: true, sure: true, days: 0, day: '', n: 0, row: 0, due: now });
/** wrong, due, first (never asked, topic already learned: the question may come first), new (the fact comes first), rest (known for now) */
export function stateOf(rec, learned, now) {
  if (!rec || (!rec.n && now - rec.t > 36 * 36e5)) return learned ? 'first' : 'new';
  return rec.n && !rec.ok ? 'wrong' : rec.due <= now ? 'due' : 'rest';
}

/* ---------- which cards ---------- */
/** Subjects with an exam ahead. Mixed waves leave a subject alone from noon on its exam day; nobody wants it on the way home. */
export const live = (now, mixed = false) => SUBJECTS.filter((s) => { const d = daysLeft(s.date, new Date(now)); return !s.ext && (d > 0 || (d === 0 && !(mixed && new Date(now).getHours() >= 12))); });
/** Topics to learn by heart come mainly in the last days before the exam; earlier at a quarter of the weight, because a few cards early cost nothing. In the last days it is the other way round: recipes no longer stick. */
const LATE = 4, EARLY = 0.25, OTHERS = 0.4;
/** All facts that may come now, each with its subject's weight, its place in the order of importance and its record. */
export function factsOf(data, states, now, only = null) {
  return live(now, !only).filter((s) => !only || s.id === only).flatMap((s) => {
    const st = states[s.id] || {}, left = daysLeft(s.date, new Date(now)), place = (id, i) => { const a = (SPRINT[s.id] || []).indexOf(id), b = (CORE[s.id] || []).indexOf(id); return a >= 0 ? a : b >= 0 ? 100 + b : 1000 + i; };
    return (data?.subjects?.[s.id] || []).flatMap((t, i) => { const p = st.settings?.steps?.[t.id], learned = Boolean(p?.v || p?.g || solved(st, t.id));
      return t.facts.map((f, k) => { const key = `weg:${t.id}/${f.id}`; return { ...f, s: s.id, key, topic: t.id, exam: s.date, today: !left, learned, order: place(t.id, i) * 1000 + k, kind: kindOf(s.id, t.id), early: left > LATE && kindOf(s.id, t.id) === 'fact', weight: (s.share || 1) / (left + 3), rec: st.q?.[key], ask: (f.ask || []).map((q) => ({ q, id: qid(q), t: st.q?.[qid(q)]?.t || 0 })) }; }); });
  });
}
/** Next question of a fact: one not used in this wave, never asked first, then the oldest. */
function question(f, used) {
  const q = f.ask.filter((x) => !used.has(x.id)).sort((a, b) => a.t - b.t)[0];
  if (q) { used.add(q.id); return { kind: 'ask', f, q: q.q, id: q.id }; }
  return null;
}
const flipped = (f) => (f.flip ? { kind: 'flip', f } : null), anyCard = (f, used) => question(f, used) || flipped(f) || (f.ask[0] ? { kind: 'ask', f, q: f.ask[0].q, id: f.ask[0].id } : null);
/** Lot over [value, weight]: every subject has its chance, the important ones the bigger one. */
const draw = (list, r) => { let left = r * list.reduce((a, x) => a + x[1], 0); return (list.find((x) => (left -= x[1]) < 0) || list.at(-1))[0]; };

/** One wave. Pure: same facts, time and random numbers, same cards. */
export function wave(facts, { now, rnd = Math.random, size = SIZE }) {
  const by = { wrong: [], due: [], first: [], new: [], rest: [] }, used = new Set(), taken = new Set(), topics = new Set(), cnt = {}, all = new Set(); let flips = 0;
  for (const f of facts) if (f.ask.length || f.flip) { const k = stateOf(f.rec, f.learned, now); if (k !== 'new' || !f.today) by[k].push(f); all.add(f.s); } // nothing new on the day of the exam
  by.wrong.sort((a, b) => a.rec.t - b.rec.t); by.due.sort((a, b) => a.rec.due - b.rec.due); by.rest.sort((a, b) => a.rec.due - b.rec.due || a.rec.t - b.rec.t); by.first.sort((a, b) => a.order - b.order); by.new.sort((a, b) => a.order - b.order);
  const P = [], N = [], room = () => size - P.length - 2 * N.length, many = all.size > 1;
  const take = (into, list, n, cap, spread) => { while (n-- > 0) {
    const left = list.filter((f) => !taken.has(f.key) && (cnt[f.s] || 0) < cap); if (!left.length) return;
    const fresh = list === by.new || list === by.first, s = draw([...new Set(left.map((f) => f.s))].map((x) => [x, Math.max(...left.filter((f) => f.s === x).map((f) => f.weight * (fresh && f.early ? EARLY : 1))) / ((cnt[x] || 0) + 0.5)]), rnd()), of = left.filter((f) => f.s === s), heart = (f) => f.kind === 'fact', some = fresh && of.some(heart) && !of.every(heart) ? draw(of.some((f) => f.early) ? [[true, EARLY], [false, 1]] : [[true, 1], [false, OTHERS]], rnd()) : null, own = some == null ? of : of.filter((f) => heart(f) === some), f = (spread && own.find((x) => !topics.has(x.topic))) || own[0];
    taken.add(f.key); topics.add(f.topic); cnt[s] = (cnt[s] || 0) + (into === N ? 2 : 1); into.push(f);
  } };
  for (const cap of many ? [Math.ceil(size * 0.6), Infinity] : [Infinity]) { // first round: no subject fills the wave alone
    const keep = by.new.length && !N.length ? 2 : 0; // something new in every wave, even with many repeats
    take(P, by.wrong, room() - keep, cap); take(P, by.due, room() - keep, cap); take(N, by.new, Math.min(NEW - N.length, Math.floor(room() / 2)), cap);
    take(P, by.first, room(), cap, true); take(P, by.rest, room(), cap, true);
  }
  const out = [], at = new Map(), last = new Map(), news = [...N], put = (c) => { last.set(c.f.key, out.length); out.push(c); };
  while (P.length || N.length || at.size || out.length < size) {
    const i = out.length, prev = out[i - 1];
    if (at.has(i)) { put(at.get(i)); at.delete(i); continue; }
    if (P.length && (!N.length || !prev || prev.kind === 'fact')) {
      const f = P.splice(Math.max(0, P.findIndex((x) => x.s !== prev?.f.s)), 1)[0], turn = f.flip && f.rec?.n && f.rec.ok && flips < 2 && rnd() < 0.35, c = turn ? flipped(f) : anyCard(f, used);
      if (c.kind === 'flip') flips++; put({ ...c, plain: true }); continue;
    }
    if (N.length) { const f = N.shift(), q = anyCard(f, used), spots = [2, 3].map((n) => i + n).filter((n) => !at.has(n)); put({ kind: 'fact', f }); at.set(spots.length > 1 && i + 3 < size && rnd() < 0.5 ? spots[1] : spots[0], q); continue; }
    // a gap or room at the end: a second question about something new from this wave
    let c = null; if (out.length + at.size < size) for (const f of news.filter((x) => last.has(x.key) && last.get(x.key) < i - 1 && out[last.get(x.key)].kind !== 'fact' && ![...at.values()].some((y) => y.f === x)).sort((a, b) => last.get(a.key) - last.get(b.key))) { c = question(f, used) || (out.some((x) => x.kind === 'flip' && x.f === f) ? null : flipped(f)); if (c) break; }
    if (c) put({ ...c, plain: true }); else if (at.size) { const n = Math.min(...at.keys()); put(at.get(n)); at.delete(n); } else break;
  }
  return out;
}
const fine = (l) => l.every((c, i) => { if (c.kind !== 'fact') return true; const d = l.findIndex((x, k) => k > i && x.f === c.f) - i; return d === 2 || d === 3; });
/** A wrong fact comes back 3 cards later with another question, once per wave; an ordinary card makes room. Returns whether it comes back. */
export function comeBack(list, i) {
  const { f, again } = list[i]; if (again) return false; if (list.some((c, k) => k > i && c.f === f)) return true;
  if (list.length - 1 - i < 2) return false; // too close to the end: it is in the list there and comes first next time
  const card = { ...anyCard(f, new Set(list.filter((c) => c.id).map((c) => c.id))), again: true }, tries = [];
  if (list[i + 3]?.plain) tries.push(list.with ? list.with(i + 3, card) : list.map((c, k) => (k === i + 3 ? card : c)));
  for (const at of [i + 3, i + 4, i + 5]) if (at <= list.length) { const l = [...list.slice(0, at), card, ...list.slice(at)]; for (let k = l.length - 1; k > at; k--) if (l[k].plain) tries.push(l.filter((_, x) => x !== k)); tries.push(l); }
  list.splice(0, list.length, ...(tries.find(fine) || tries[0])); return true;
}

/* ====================================================== page ====================================================== */
const PLAIN = { bold: (s) => String(s).split(/(\*\*[^*]+\*\*)/).map((t) => (t.startsWith('**') && t.length > 4 ? h('b', {}, t.slice(2, -2)) : t)), head: (s) => s, alike: () => (s) => s };
const T = (f) => (f.s === 'mathe' ? { bold, head, alike } : PLAIN); // formulas only in maths, the other subjects keep their text
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, subj = (id) => SUBJECTS.find((s) => s.id === id);

async function start() {
  const app = document.getElementById('app'), stores = Object.fromEntries(SUBJECTS.map((s) => [s.id, createStore(s.key)])), from = live(Date.now()).find((s) => '#' + s.id === location.hash)?.id || null;
  const theme = Object.values(stores).map((s) => s.getTheme()).find((t) => t !== 'auto'); if (theme) document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
  let math = null, drawn = false; const formulas = () => (math ||= loadMath().catch(() => {}).then(() => { drawn = true; }));
  if (!from || from === 'mathe') formulas();
  const data = await loadData('data.json', app);

  let only = from, list = [], i = 0, right = 0, asked = 0, miss = new Map(), waves = 0, rested = false, main = null, timer = 0, card = null, dirty = false;
  const home = from ? `../${from}/` : '../', marks = h('div', { class: 'wg-m', role: 'img' }), pick = h('button', { class: 'wg-p', type: 'button', onclick: choose }), say = h('p', { class: 'vh', 'aria-live': 'polite' }), stage = h('div', { class: 'wg-stage' });
  const root = h('div', { class: 'wg' }, h('header', { class: 'wg-top' }, h('a', { class: 'icon-btn', href: home, 'aria-label': 'Schließen' }, icon('cross')), marks, pick), stage, say);

  /* A tap counts only if the finger went down after the last change: a double tap never answers the next card. */
  let shut = 0, open = 0, down = 0; const clock = () => performance.now(), hold = (ms) => { shut = clock(); open = shut + ms; };
  stage.addEventListener('pointerdown', () => { down = clock(); }, true);
  stage.addEventListener('click', (e) => { if (clock() < open || (down >= shut && down < open)) { e.stopPropagation(); e.preventDefault(); } }, true);
  root.addEventListener('keydown', (e) => { if (e.repeat && /^(Enter| )$/.test(e.key)) e.preventDefault(); });
  let y0 = null; stage.addEventListener('touchstart', (e) => { y0 = e.touches.length === 1 && !e.target.closest('.wg-x.long') ? e.touches[0].clientY : null; }, { passive: true });
  stage.addEventListener('touchend', (e) => { if (y0 !== null && main && !card.matches('.end') && y0 - e.changedTouches[0].clientY > 60 && clock() > open) main.click(); y0 = null; }, { passive: true });

  function draw() {
    marks.replaceChildren(...list.map((_, k) => h('i', { class: k < i ? 'on' : k === i ? 'now' : '' }))); marks.setAttribute('aria-label', i < list.length ? `Karte ${i + 1} von ${list.length}` : 'Fertig');
    pick.replaceChildren(...(only ? [subjectIcon(only, 20, 3), subj(only).short] : ['Alle']), icon('down', 18, 2.4)); pick.setAttribute('aria-label', `Fach wählen, jetzt ${only ? subj(only).name : 'alle Fächer'}`); if (only) pick.dataset.s = only; else delete pick.dataset.s;
  }
  /** Long texts get smaller step by step until everything fits; only then the text itself may scroll. */
  function fit() {
    const x = card.querySelector('.wg-x'); if (!x || card.matches('.end')) return; x.classList.remove('long');
    for (const k of [1, 0.94, 0.88, 0.82, 0.76, 0.7]) { card.style.setProperty('--k', k); if (x.scrollHeight <= x.clientHeight + 1 && x.scrollWidth <= x.clientWidth + 1) return; }
    x.classList.add('long');
  }
  function show(next) {
    const old = card; card = next; clearTimeout(timer); draw(); stage.append(card); fit();
    if (old && card.animate && !calm()) { // the whole strip moves up, like a stack pushed by the thumb
      const o = { duration: 260, easing: 'cubic-bezier(.25, .75, .3, 1)', fill: 'both' }; old.inert = true; hold(330);
      old.animate([{ transform: 'none' }, { transform: 'translateY(calc(-100% - 80px))' }], o).finished.finally(() => old.remove()); card.animate([{ transform: 'translateY(calc(100% + 24px))' }, { transform: 'none' }], { ...o, fill: 'backwards' });
    } else { old?.remove(); hold(old ? 260 : 0); }
    card.focus({ preventScroll: true });
  }
  const frame = (f, cls, note, x, a) => h('section', { class: 'wg-c ' + cls, 'data-s': f.s, tabindex: '-1', 'aria-label': subj(f.s).name }, h('p', { class: 'wg-s' }, subjectIcon(f.s, 24, 3), h('span', {}, subj(f.s).short), note ? h('em', {}, note) : null), h('div', { class: 'wg-x', lang: subj(f.s).lang || null }, h('div', {}, x)), h('div', { class: 'wg-a' }, a));
  const go = () => { clearTimeout(timer); main = null; i++; if (i < list.length) turn(); else finish(); };
  const button = (label, fn, cls = '') => h('button', { class: 'wg-b ' + cls, type: 'button', onclick: fn }, label);
  const save = (f, rec, q, ok) => { const st = stores[f.s]; st.load(); st.state.q[f.key] = f.rec = rec(st.state.q[f.key]); dirty = true; if (q) st.setQuick(q, ok, true); else st.save(); }; // load first: the sync may have written meanwhile
  /** Saves an answer; returns whether the fact comes back in this wave. */
  function mark(c, ok) {
    save(c.f, (r) => answered(r, ok, c.f.exam, Date.now(), c.f.kind), c.kind === 'ask' ? c.id : null, ok);
    if (!c.again) { asked++; if (ok) right++; } if (ok) return false; miss.set(c.f.key, c.f); return comeBack(list, i);
  }

  const VIEW = {
    fact(c) {
      const f = c.f, t = T(f); main = button('Weiter', () => { save(f, () => seen(Date.now())); go(); });
      const el = frame(f, 'fact', 'Neu', [h('h1', {}, t.head(f.t)), h('p', { class: 'wg-t' }, t.bold(f.say))], main); el.prepend(h('div', { class: 'wg-pic', 'aria-hidden': 'true' }, subjectIcon(f.s, 230, 1.3))); return el;
    },
    ask(c) {
      const f = c.f, t = T(f), [q, opts, why] = c.q, word = t.alike(opts), box = h('div', { class: 'wg-os' }), mix = opts.map((o, k) => ({ o, ok: !k, r: Math.random() })).sort((a, b) => a.r - b.r);
      const el = frame(f, 'ask', c.again ? 'Noch einmal' : '', h('h1', { class: 'wg-q', lang: subj(f.s).lang || null }, t.bold(q)), box); main = null;
      const answer = (m, b) => {
        const ok = m.ok, back = mark(c, ok); box.querySelectorAll('button').forEach((x, k) => { const y = mix[k]; x.disabled = true; if (y.ok || x === b) { x.classList.add(y.ok ? 'ok' : 'no'); x.append(icon(y.ok ? 'check' : 'cross', 22, 3)); } else x.classList.add('off'); });
        say.textContent = ok ? 'Richtig.' : 'Nicht ganz. Richtig ist: ' + opts[0]; el.classList.add(ok ? 'right' : 'wrong');
        if (ok) { hold(200); main = el; el.addEventListener('click', () => { if (clock() >= open) go(); }); el.focus({ preventScroll: true }); const wait = () => { if (document.querySelector('dialog[open]')) timer = setTimeout(wait, 400); else go(); }; timer = setTimeout(wait, 700); return; }
        hold(420); box.querySelector('.off')?.remove(); draw(); main = button('Weiter', go);
        const note = el.querySelector('.wg-s em') || el.querySelector('.wg-s').appendChild(h('em', {})); note.textContent = back ? 'Kommt gleich wieder' : '';
        el.querySelector('.wg-x > div').append(box, h('div', { class: 'wg-why' }, why ? h('p', {}, t.bold(why)) : null, h('div', { class: 'wg-f' }, h('b', {}, t.head(f.t)), h('p', {}, t.bold(f.say))))); el.querySelector('.wg-a').replaceChildren(main); fit(); main.focus({ preventScroll: true });
      };
      box.append(...mix.map((m) => { const b = h('button', { class: 'wg-o', type: 'button', lang: subj(f.s).lang || null, onclick: () => answer(m, b) }, h('span', {}, word(m.o))); return b; })); return el;
    },
    flip(c) {
      const f = c.f, t = T(f), over = () => {
        const swap = () => { el.classList.add('back'); el.querySelector('.wg-x > div').append(h('p', { class: 'wg-t' }, t.bold(f.flip[1]))); main = null; el.querySelector('.wg-a').replaceChildren(h('div', { class: 'wg-2' }, button('Noch nicht', () => { mark(c, false); go(); }, 'pale'), button('Wusste ich', () => { mark(c, true); go(); }))); fit(); say.textContent = 'Antwort: ' + f.flip[1].replaceAll('**', ''); el.focus({ preventScroll: true }); };
        hold(calm() ? 260 : 420); if (!el.animate || calm()) return swap(); const deg = (a, b, o) => el.animate([{ transform: `perspective(1400px) rotateY(${a}deg)` }, { transform: `perspective(1400px) rotateY(${b}deg)` }], o);
        deg(0, 90, { duration: 120, easing: 'ease-in' }).finished.then(() => { swap(); deg(-90, 0, { duration: 170, easing: 'ease-out' }); }, () => {});
      };
      main = button('Umdrehen', over); const el = frame(f, 'flip', 'Weißt du es noch?', h('h1', { class: 'wg-q' }, t.bold(f.flip[0])), main); return el;
    },
  };
  async function turn() {
    const c = list[i]; if (c.f.s === 'mathe' && !drawn) { hold(1500); await Promise.race([formulas(), new Promise((r) => { setTimeout(r, 1500); })]); if (c !== list[i]) return; }
    say.textContent = ''; show(VIEW[c.kind](c));
  }

  function begin() {
    const now = Date.now(), states = Object.fromEntries(Object.entries(stores).map(([id, s]) => [id, s.load()]));
    clearTimeout(timer); list = wave(factsOf(data, states, now, only), { now }); i = right = asked = 0; miss = new Map(); main = null;
    if (list.length) return turn(); waves = 0;
    const done = !live(now).length; main = done || !only ? h('a', { class: 'wg-b', href: '../' }, 'Zur Startseite') : button('Alle Fächer', () => { only = null; begin(); });
    show(h('section', { class: 'wg-c end', tabindex: '-1' }, h('div', { class: 'wg-x' }, h('div', {}, h('h1', {}, done ? 'Alle Klausuren sind geschrieben.' : 'Hier gibt es noch keine Karten.'))), h('div', { class: 'wg-a' }, main)));
  }
  function finish() {
    waves++; const rest = waves >= 3 && !rested, gaps = [...miss.values()]; if (rest) rested = true; quiet();
    const more = button('Noch eine Welle', begin, rest ? 'pale' : ''), end = h('a', { class: 'wg-b' + (rest ? '' : ' pale'), href: home }, 'Fertig'); main = null;
    const text = rest ? 'Das war die dritte Welle am Stück. Eine Pause bringt jetzt mehr als eine vierte.' : gaps.length ? 'Das war noch nicht sicher:' : 'Nichts verwechselt. In den nächsten Tagen fragt die Seite nach, ob es noch da ist.';
    show(h('section', { class: 'wg-c end', tabindex: '-1', 'aria-label': 'Ende der Welle' }, h('div', { class: 'wg-x long' }, h('div', {}, h('h1', {}, 'Welle geschafft'), h('p', { class: 'wg-n' }, h('b', {}, `${right} von ${asked}`), ' richtig'), h('p', { class: 'wg-l' }, text),
      gaps.length ? h('ul', { class: 'wg-g' }, gaps.map((f) => h('li', { 'data-s': f.s, lang: subj(f.s).lang || null }, subjectIcon(f.s, 24, 3), h('div', {}, h('b', {}, T(f).head(f.t)), h('p', {}, T(f).bold(f.say)))))) : null)), h('div', { class: 'wg-a' }, h('div', { class: 'wg-2' }, end, more))));
  }
  function choose() {
    const now = Date.now(), set = (id) => { d.close(); if (id === only) return; only = id; history.replaceState(null, '', id ? '#' + id : location.pathname); waves = 0; begin(); };
    const row = (id, name, pic) => h('button', { class: 'wg-r', type: 'button', 'data-s': id, 'aria-pressed': String(id === only), onclick: () => set(id) }, h('span', { class: 'mark soft' }, pic), h('span', {}, name), id === only ? icon('check', 22, 3) : null);
    const d = openSheet('Welches Fach?', h('div', { class: 'wg-rs' }, row(null, 'Alle gemischt', icon('mix', 23)), live(now).filter((s) => data.subjects?.[s.id]?.length).map((s) => row(s.id, s.short, subjectIcon(s.id, 25, 3)))));
  }
  function quiet() { dirty = false; return syncAll(SUBJECTS.map((s) => s.key)).catch(() => {}); }

  if (!from && location.hash) history.replaceState(null, '', location.pathname);
  app.replaceChildren(root); keys(root, { options: () => [...(card?.querySelectorAll('.wg-os button:not(:disabled)') || [])], next: () => main });
  begin();
  addEventListener('resize', () => { if (card && !card.matches('.end')) fit(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && dirty) quiet(); });
  setTimeout(quiet, 1500);
}

if (typeof document !== 'undefined' && document.body?.dataset.subject === 'unterwegs') {
  globalThis.wegOk = true;
  start().catch((e) => { console.warn('Unterwegs:', e.message); globalThis.wegBroken?.(); });
}

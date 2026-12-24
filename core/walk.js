/**
 * Learning in small screens: one idea, one picture, one question. Also the quick round over the whole
 * material, the introduction of a subject and the chapter list. Data comes from data.json -> learn.
 */
import { h } from './ui.js';
import { figure, isWide } from './figs.js';
import { icon, ring } from './icons.js';
import { foot as footBar, ibtn, keys, glide } from './focus.js';

const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: fn }, label);
const bold = (s) => String(s).split(/(\*\*[^*]+\*\*)/).map((t) => (t.startsWith('**') && t.length > 4 ? h('b', {}, t.slice(2, -2)) : t));

/** Text with "- " lists, "1. " steps and | tables |. */
export function rich(s) {
  const out = []; let list = null, tab = null;
  for (const l of String(s ?? '').split('\n')) {
    const li = /^- (.*)/.exec(l), no = /^\d+\. (.*)/.exec(l), row = /^\|(.*)\|$/.exec(l.trim());
    if (li || no) { const tag = li ? 'ul' : 'ol'; if (list?.tagName !== tag.toUpperCase()) { list = h(tag, { class: 'how' }); out.push(list); } list.append(h('li', {}, bold((li || no)[1]))); tab = null; continue; }
    list = null;
    if (row) { const c = row[1].split('|').map((x) => x.trim()); if (!tab) { tab = h('table', { class: 'f-cmp' }); out.push(h('div', { class: 'tbl-scroll' }, tab)); tab.append(h('tr', {}, c.map((x) => h('th', {}, bold(x))))); } else tab.append(h('tr', {}, c.map((x, i) => h(i ? 'td' : 'th', {}, bold(x))))); continue; }
    tab = null; if (l.trim()) out.push(h('p', {}, bold(l)));
  }
  return out;
}

/* ---------- quick questions: [question, [right, wrong, ...], why] ---------- */
export const qid = (q) => { let x = 5381; for (const c of q[0]) x = ((x * 33) ^ c.charCodeAt(0)) >>> 0; return 'q:' + x.toString(36); };
export const questionsOf = (learn, id) => { const w = learn?.walk?.[id]; return w ? [...w.s.map((s) => s[3]).filter(Boolean), ...(w.q || [])] : []; };
const mix = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
/** A question "sits" after right answers on two different days. */
export function known(learn, store, ids) { const q = ids.flatMap((id) => questionsOf(learn, id)).map((x) => store.state.q[qid(x)]); return { n: q.length, ok: q.filter((x) => x?.days >= 2).length, once: q.filter((x) => x?.days === 1).length }; }
const DE = { right: 'Richtig.', wrong: 'Nicht ganz.', answer: 'Richtig ist: ', sure: 'Sicher', guess: 'Geraten', lucky: 'Richtig, aber geraten. Kommt morgen nochmal.', trap: 'Hier warst du dir sicher. Lies den Grund genau.' };
export const EN = { right: 'Right.', wrong: 'Not quite.', answer: 'Right answer: ', sure: 'Sure', guess: 'Guessed', lucky: 'Right, but guessed. It comes back tomorrow.', trap: 'You were sure here. Read the reason carefully.' };

/** ask: node for the two buttons "sure" and "guessed", which come after choosing. Without it the choice counts at once. */
export function choice(q, store, onDone, L = DE, ask = null) {
  const out = h('div', { class: 'qz-why', 'aria-live': 'polite' }), opts = mix(q[1].map((t, i) => ({ t, ok: !i }))); let sel = null;
  const finish = (sure) => {
    const o = opts[sel]; ask?.remove();
    bs.forEach((b, i) => { b.disabled = true; b.classList.remove('sel'); if (!opts[i].ok && i !== sel) return void b.classList.add('off'); b.classList.add(opts[i].ok ? 'ok' : 'no'); b.firstChild.replaceChildren(icon(opts[i].ok ? 'check' : 'cross', 18, 3)); });
    store.setQuick(qid(q), o.ok, sure);
    out.className = 'qz-why fb-box ' + (o.ok ? 'ok' : 'bad');
    out.replaceChildren(h('b', {}, o.ok ? L.right : L.wrong), o.ok ? '' : h('p', { class: 'fb-first' }, L.answer, bold(q[1][0])), q[2] ? h('p', {}, bold(q[2])) : '', ask && o.ok && !sure ? h('p', { class: 'hint' }, L.lucky) : ask && !o.ok && sure ? h('p', { class: 'hint' }, L.trap) : '');
    onDone?.(o.ok, sure); out.scrollIntoView({ block: 'nearest', behavior: glide() });
  };
  const bs = opts.map((o, i) => h('button', { type: 'button', class: 'qz-o', onclick: () => { sel = i; if (!ask) return finish(true); bs.forEach((b, k) => b.classList.toggle('sel', k === i)); ask.querySelectorAll('button').forEach((b) => { b.disabled = false; }); } }, h('i', { 'aria-hidden': 'true' }, 'ABCDEFGHI'[i]), h('span', {}, bold(o.t))));
  if (ask) { ask.append(btn(L.sure, () => finish(true), 'half'), btn(L.guess, () => finish(false), 'half')); ask.querySelectorAll('button').forEach((b) => { b.disabled = true; }); }
  return h('div', { class: 'qz' }, h('p', { class: 'qz-q' }, bold(q[0])), h('div', { class: 'qz-os' }, bs), out);
}

/* ---------- player: screens with progress, back and next ---------- */
const place = new Map();
/** top: bar from focusTop, shows how far; skip: { label, go } on the first screen */
export function player({ screens, key, store, last, onFinish, skip, top, L }) {
  let i = Math.min(place.get(key) || 0, screens.length - 1), next;
  const body = h('div', { class: 'pl-body' }), foot = h('div', { class: 'pl-foot' }), root = h('section', { class: 'play', tabindex: '-1' }, body, foot);
  const show = (jump) => {
    const s = screens[i]; place.set(key, i); top?.set(i + 1, screens.length);
    const go = () => { if (i === screens.length - 1) { place.delete(key); onFinish(); } else { i++; show(true); } };
    next = i === screens.length - 1 ? btn(last, go, 'primary') : ibtn('>right', 'Weiter', go, 'primary');
    let ready = !s.q; const gate = () => { next.classList.toggle('soft', !ready); }, figs = [].concat(s.fig || []);
    const parts = [h('div', { class: 'pl-text' }, s.h ? h('h2', {}, s.h) : null, s.x ? rich(s.x) : null, s.el ? s.el() : null), figs.length ? h('div', { class: 'pl-fig' }, figs.map(figure)) : null, s.q ? choice(s.q, store, () => { ready = true; gate(); }, L) : null].filter(Boolean);
    body.className = 'pl-body' + (figs.length ? (figs.some(isWide) ? ' wide' : ' fig') : '') + (s.q ? ' ask' : ''); body.replaceChildren(...parts);
    gate(); foot.replaceChildren(...[i ? ibtn('left', h('span', { class: 'l-full' }, 'Zurück'), () => { i--; show(true); }, 'ghost back-b') : skip ? btn(skip.label, skip.go, 'ghost') : null, next].filter(Boolean)); foot.firstChild.classList.contains('back-b') && foot.firstChild.setAttribute('aria-label', 'Zurück');
    if (jump) { scrollTo(0, 0); root.focus({ preventScroll: true }); if (body.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) body.animate([{ opacity: 0.2, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'ease-out' }); }
  };
  show(); keys(root, { options: () => [...body.querySelectorAll('.qz-o')], next: () => next }); return root;
}

/** Lessons written before the player existed become screens too. */
export const fromLesson = (l) => [
  { h: 'Worum geht es?', x: l.about, el: () => h('div', { class: 'inexam' }, h('div', {}, h('b', {}, 'Du bekommst'), h('span', {}, bold(l.get))), h('div', {}, h('b', {}, 'Du gibst ab'), h('span', {}, bold(l.give)))) },
  l.words ? { h: 'Diese Wörter brauchst du', el: () => h('dl', { class: 'words' }, l.words.map(([a, b]) => [h('dt', {}, a), h('dd', {}, bold(b))])) } : null,
  { h: 'So gehst du vor', el: () => h('ol', { class: 'how' }, l.steps.map((x) => h('li', {}, bold(x)))) },
  l.mistakes ? { h: 'Hier gehen Punkte verloren', el: () => h('ul', { class: 'how' }, l.mistakes.map((x) => h('li', {}, bold(x)))) } : null].filter(Boolean);
export const toScreens = (w) => w.s.map(([hd, x, fig, q]) => ({ h: hd, x, fig, q }));

/** Last screen of a topic: say it yourself, then compare. */
export const recall = (title, w, lesson) => ({ h: 'Jetzt du, aus dem Kopf', el: () => {
  const steps = w?.r || lesson?.steps || [], tip = w?.m || lesson?.trick, ta = h('textarea', { style: 'min-height:110px', placeholder: 'In zwei, drei Sätzen oder laut sprechen …', 'aria-label': 'Deine Erklärung' }), out = h('div', {});
  const b = ibtn('eye', 'Mit dem Merkzettel vergleichen', () => { b.remove(); out.append(h('div', { class: 'sol' }, steps.length ? h('ol', { class: 'how' }, steps.map((x) => h('li', {}, bold(x)))) : null, tip ? h('p', { class: 'step-why trick' }, icon('bulb', 22), h('span', {}, h('b', {}, 'Merksatz: '), bold(tip))) : null)); });
  return h('div', {}, h('p', {}, `Erkläre „${title}“ so, als hätte dein Gegenüber noch nie davon gehört. Das kostet eine Minute und bringt mehr als nochmal lesen.`), ta, h('div', { class: 'row' }, b), out);
} });

/* ---------- quick round: 7 choice questions and 3 in your own words ---------- */
const DAYMS = 864e5, WAIT = [0, 1, 3, 7];
/** 0 wrong, 1 due again, 2 never asked, 3 answered today or not due yet */
export const rank = (e, now = Date.now()) => (!e ? 2 : !e.ok ? 0 : (new Date(now).setHours(0, 0, 0, 0) - new Date(e.t).setHours(0, 0, 0, 0)) / DAYMS >= WAIT[Math.min(3, Math.max(1, e.days))] ? 1 : 3);
/** At most `fresh` new questions and two per topic, as long as there is enough else. */
export function choose(all, n, fresh = 3, per = 2) {
  const out = [], cnt = {}, take = (list, lim, p) => { for (const x of list) if (out.length < n && lim-- > 0 && !out.includes(x) && (cnt[x.id] || 0) < p) { out.push(x); cnt[x.id] = (cnt[x.id] || 0) + 1; } };
  const g = [0, 1, 2, 3].map((r) => mix(all.filter((x) => x.r === r)));
  take(g[0], n, per); take(g[1], n - out.length, per); take(g[2], fresh, per); take(g[3], n, per); take([...g[0], ...g[1], ...g[2], ...g[3]], n, 99); return mix(out);
}
export function roundView({ learn, store, ids, cards = () => [], size = 10, title, toTopic, home, again, top, L = DE, rateCard }) {
  const mc = ids.flatMap((id) => questionsOf(learn, id).map((q) => ({ id, q, r: rank(store.state.q[qid(q)]) }))), learned = new Set(mc.filter((x) => x.r !== 2).map((x) => x.id));
  const open = ids.flatMap((id) => cards(id).map((c) => ({ id, card: c, r: c.miss ? 0 : c.due ? (c.seen ? 1 : 2) : 3 }))).filter((c) => c.r < 3), known1 = open.filter((c) => learned.has(c.id));
  const free = choose(known1.length >= 3 ? known1 : open, ids.length > 1 ? 3 : 2, 3, 1), list = mix([...choose(mc, size - free.length), ...free]);
  const body = h('div', { class: 'round' }), miss = [], conf = { n: 0, ok: 0 }; let i = 0, ok = 0, main = null;
  const step = () => {
    scrollTo(0, 0); top?.set(Math.min(i + 1, list.length), list.length); main = null;
    if (i >= list.length) {
      const w = [...new Map(miss.map((m) => [m.id, m])).values()], part = ok / Math.max(1, list.length);
      return body.replaceChildren(h('section', { class: 'card result' }, h('div', { class: 'res-top' }, h('div', { class: 'ring-w big' }, ring(part, 132, 10), h('span', {}, `${ok} / ${list.length}`)), h('div', {}, h('h2', {}, `${ok} von ${list.length} richtig`), h('p', {}, w.length ? 'Diese Themen haben noch Lücken. Lies dort kurz nach, die Fragen kommen in der nächsten Runde zuerst.' : 'Keine Lücke in dieser Runde. Morgen fragt die Seite nach, ob es noch da ist.'), conf.n ? h('p', { class: 'hint' }, `Bei „${L.sure}“ lagst du ${conf.ok} von ${conf.n} Mal richtig.`) : null)),
        w.length ? h('div', { class: 'gaps' }, w.map((m) => h('button', { class: 'gap', type: 'button', onclick: () => toTopic(m.id) }, icon('book', 22), h('b', {}, title(m.id)), h('span', {}, 'Nachlesen'), icon('next', 20, 2.2)))) : null, footBar(btn('Zur Übersicht', home, 'ghost'), ibtn('again', 'Noch eine Runde', again, 'primary'))));
    }
    const { id, q, card } = list[i], go = (r) => { if (r) ok++; else miss.push({ id }); i++; }, name = h('p', { class: 'eyebrow' }, title(id));
    if (card) {
      const ta = h('textarea', { placeholder: 'Aus dem Kopf, in Stichworten …', 'aria-label': 'Antwort' }), out = h('div', {}), rate = (v) => { rateCard(card, v); go(v === 1); step(); };
      const show = ibtn('eye', 'Vergleichen', () => { ta.readOnly = true; bar.replaceChildren(ibtn('cross', 'Fehlte', () => rate(0), 'bad third'), btn('Teilweise', () => rate(0.5), 'third'), ibtn('check', 'Stand da', () => rate(1), 'good third')); out.append(h('div', { class: 'sol' }, h('div', { class: 'eyebrow' }, 'So steht es in der Lösung'), rich(card.a)), h('p', { class: 'hint' }, 'Steht es wirklich da? Im Zweifel nicht.')); out.scrollIntoView({ block: 'nearest', behavior: glide() }); }, 'primary'), bar = footBar(show);
      return body.replaceChildren(h('section', { class: 'card ask-card' }, h('div', { class: 'qz free' }, h('div', { class: 'qz-l' }, name, h('p', { class: 'qz-q' }, bold(card.q))), h('div', { class: 'qz-r' }, ta, out)), bar));
    }
    const sure = h('div', { class: 'qz-why sure' }), bar = footBar(sure), el = choice(q, store, (r, s) => { if (s) { conf.n++; if (r) conf.ok++; } go(r); main = i === list.length ? btn('Ergebnis', step, 'primary') : ibtn('>right', 'Weiter', step, 'primary'); bar.append(main); main.focus({ preventScroll: true }); }, L, sure);
    el.prepend(name); body.replaceChildren(h('section', { class: 'card ask-card' }, el, bar));
  };
  step(); keys(body, { options: () => [...body.querySelectorAll('.qz-o')], next: () => main }); return body;
}

/* ---------- introduction of a subject ---------- */
export function introScreens(I) {
  const good = (s) => h('div', { class: 'ab' }, h('p', {}, h('b', {}, `Frage (${s.pts} Punkte): `), bold(s.q)), h('div', { class: 'ab-n' }, h('b', { class: 'no-t' }, 'So gibt es wenig Punkte'), rich(s.bad)), h('div', { class: 'ab-y' }, h('b', { class: 'ok-t' }, 'So gibt es alle Punkte'), rich(s.good)), h('p', { class: 'step-why trick' }, icon('bulb', 22), h('span', {}, h('b', {}, 'Der Unterschied: '), bold(s.why))));
  return [...I.story.map(([hd, x, fig]) => ({ h: hd, x, fig })), // only to read: nobody can answer questions about topics that come later
    { h: 'So sieht die Klausur aus', el: () => h('div', {}, h('dl', { class: 'words' }, I.exam.map(([a, b]) => [h('dt', {}, a), h('dd', {}, bold(b))])), I.ask ? [h('h3', {}, 'Was die Aufgaben von dir wollen'), h('dl', { class: 'words' }, I.ask.map(([a, b]) => [h('dt', {}, a), h('dd', {}, bold(b))]))] : null) },
    I.sample ? { h: 'Gleiches Wissen, andere Punkte', el: () => good(I.sample) } : null, { h: 'Dein Weg bis zur Klausur', x: I.plan }].filter(Boolean);
}

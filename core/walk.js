/**
 * Learning in small screens: one idea, one picture, one question. Also the quick round over the whole
 * material, the introduction of a subject and the chapter list. Data comes from data.json -> learn.
 */
import { h } from './ui.js';
import { figure } from './figs.js';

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
const DE = { right: 'Richtig.', wrong: 'Nicht ganz.', answer: 'Richtig: ', sure: 'Sicher', guess: 'Geraten', lucky: 'Richtig, aber geraten. Kommt morgen nochmal.', trap: 'Hier warst du dir sicher. Lies den Grund genau.' };
export const EN = { right: 'Right.', wrong: 'Not quite.', answer: 'Right answer: ', sure: 'Sure', guess: 'Guessed', lucky: 'Right, but guessed. It comes back tomorrow.', trap: 'You were sure here. Read the reason carefully.' };

/** ask = true: after choosing, say whether you were sure. */
export function choice(q, store, onDone, L = DE, ask = false) {
  const out = h('div', { class: 'qz-why', 'aria-live': 'polite' }), opts = mix(q[1].map((t, i) => ({ t, ok: !i }))); let sel = null;
  const finish = (sure) => { const o = opts[sel]; bs.forEach((b, i) => { b.disabled = true; b.classList.remove('sel'); if (opts[i].ok) b.classList.add('ok'); }); if (!o.ok) bs[sel].classList.add('no'); store.setQuick(qid(q), o.ok, sure);
    out.replaceChildren(h('span', {}, h('b', { class: o.ok ? 'ok-t' : 'no-t' }, o.ok ? L.right : L.wrong), ' ', o.ok ? null : [L.answer, h('b', {}, bold(q[1][0])), '. '], bold(q[2] || '')), ask && o.ok && !sure ? h('p', { class: 'hint' }, L.lucky) : ask && !o.ok && sure ? h('p', { class: 'hint' }, L.trap) : ''); onDone?.(o.ok, sure); };
  const bs = opts.map((o, i) => h('button', { type: 'button', class: 'qz-o', onclick: () => { sel = i; if (!ask) return finish(true); bs.forEach((b, k) => b.classList.toggle('sel', k === i)); if (!out.firstChild) out.append(h('div', { class: 'row' }, btn(L.sure, () => finish(true), 'primary'), btn(L.guess, () => finish(false)))); } }, h('i', { 'aria-hidden': 'true' }), h('span', {}, bold(o.t))));
  return h('div', { class: 'qz' }, h('p', { class: 'qz-q' }, bold(q[0])), h('div', { class: 'qz-os' }, bs), out);
}

/* ---------- player: screens with progress, back and next ---------- */
const place = new Map();
export function player({ screens, key, store, last, onFinish, skip, L }) {
  let i = Math.min(place.get(key) || 0, screens.length - 1), max = i;
  const bar = h('div', { class: 'pl-bar', 'aria-hidden': 'true' }), body = h('div', { class: 'pl-body' }), foot = h('div', { class: 'pl-foot' }), root = h('section', { class: 'card play', tabindex: '-1' }, bar, body, foot);
  const show = (jump) => {
    const s = screens[i]; max = Math.max(max, i); place.set(key, i);
    bar.replaceChildren(...screens.map((_, k) => h('i', { class: k < i ? 'on' : k === i ? 'now' : '' })));
    const next = btn(i === screens.length - 1 ? last : 'Weiter', () => { if (i === screens.length - 1) { place.delete(key); onFinish(); } else { i++; show(true); } }, 'primary');
    let ready = !s.q; const gate = () => { next.classList.toggle('soft', !ready); };
    body.replaceChildren(...[s.h ? h('h2', {}, s.h) : null, s.x ? rich(s.x) : null, [].concat(s.fig || []).map(figure), s.el ? s.el() : null, s.q ? choice(s.q, store, () => { ready = true; gate(); foot.scrollIntoView({ block: 'nearest' }); }, L) : null].flat(3).filter(Boolean));
    gate(); foot.replaceChildren(...[i ? btn('Zurück', () => { i--; show(true); }) : null, h('span', { class: 'hint' }, `${i + 1} von ${screens.length}`), next].filter(Boolean));
    if (jump) { const y = root.getBoundingClientRect().top; if (y < 0 || y > innerHeight * 0.5) root.scrollIntoView({ block: 'start' }); root.focus({ preventScroll: true }); }
  };
  show(); return h('div', {}, root, skip || null);
}

/** Lessons written before the player existed become screens too. */
export const fromLesson = (l) => [
  { h: 'Worum geht es?', x: l.about, el: () => h('div', { class: 'inexam' }, h('div', {}, h('b', {}, 'Du bekommst: '), bold(l.get)), h('div', {}, h('b', {}, 'Du gibst ab: '), bold(l.give))) },
  l.words ? { h: 'Diese Wörter brauchst du', el: () => h('dl', { class: 'words' }, l.words.map(([a, b]) => [h('dt', {}, a), h('dd', {}, bold(b))])) } : null,
  { h: 'So gehst du vor', el: () => h('ol', { class: 'how' }, l.steps.map((x) => h('li', {}, bold(x)))) },
  l.mistakes ? { h: 'Hier gehen Punkte verloren', el: () => h('ul', { class: 'how' }, l.mistakes.map((x) => h('li', {}, bold(x)))) } : null].filter(Boolean);
export const toScreens = (w) => w.s.map(([hd, x, fig, q]) => ({ h: hd, x, fig, q }));

/** Last screen of a topic: say it yourself, then compare. */
export const recall = (title, w, lesson) => ({ h: 'Jetzt du, aus dem Kopf', el: () => {
  const steps = w?.r || lesson?.steps || [], tip = w?.m || lesson?.trick, ta = h('textarea', { style: 'min-height:110px', placeholder: 'In zwei, drei Sätzen oder laut sprechen …', 'aria-label': 'Deine Erklärung' }), out = h('div', {});
  const b = btn('Mit dem Merkzettel vergleichen', () => { b.remove(); out.append(h('div', { class: 'sol' }, steps.length ? h('ol', { class: 'how' }, steps.map((x) => h('li', {}, bold(x)))) : null, tip ? h('p', { class: 'step-why' }, h('b', {}, 'Merksatz: '), bold(tip)) : null)); });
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
export function roundView({ learn, store, ids, name, cards = () => [], size = 10, title, toTopic, home, again, L = DE, rateCard }) {
  const mc = ids.flatMap((id) => questionsOf(learn, id).map((q) => ({ id, q, r: rank(store.state.q[qid(q)]) }))), learned = new Set(mc.filter((x) => x.r !== 2).map((x) => x.id));
  const open = ids.flatMap((id) => cards(id).map((c) => ({ id, card: c, r: c.miss ? 0 : c.due ? (c.seen ? 1 : 2) : 3 }))).filter((c) => c.r < 3), known1 = open.filter((c) => learned.has(c.id));
  const free = choose(known1.length >= 3 ? known1 : open, ids.length > 1 ? 3 : 2, 3, 1), list = mix([...choose(mc, size - free.length), ...free]);
  const body = h('div', {}), miss = [], conf = { n: 0, ok: 0 }; let i = 0, ok = 0;
  const step = () => {
    if (i >= list.length) {
      const w = [...new Map(miss.map((m) => [m.id, m])).values()];
      return body.replaceChildren(h('section', { class: 'card hero' }, h('h2', { style: 'margin-top:0' }, `${ok} von ${list.length} richtig`), conf.n ? h('p', {}, `Bei „${L.sure}“ lagst du ${conf.ok} von ${conf.n} Mal richtig.`) : null, h('p', {}, w.length ? 'Diese Themen haben noch Lücken. Lies dort kurz nach, die Fragen kommen in der nächsten Runde zuerst.' : 'Keine Lücke in dieser Runde. Morgen fragt die Seite nach, ob es noch da ist.'), w.map((m) => h('div', { class: 'plan-row' }, h('span', { class: 'plan-info' }, title(m.id)), btn('Nachlesen', () => toTopic(m.id), 'sm'))), h('div', { class: 'row' }, btn('Noch eine Runde', again, 'primary'), btn('Zur Übersicht', home))));
    }
    const { id, q, card } = list[i], nx = h('div', { class: 'row' }), go = (r) => { if (r) ok++; else miss.push({ id }); i++; };
    const top = [h('div', { class: 'pl-bar' }, list.map((_, k) => h('i', { class: k < i ? 'on' : k === i ? 'now' : '' }))), h('div', { class: 'hint' }, title(id))];
    if (card) {
      const ta = h('textarea', { style: 'min-height:96px', placeholder: 'Aus dem Kopf, in Stichworten …', 'aria-label': 'Antwort' }), out = h('div', {}), rate = (v) => { rateCard(card, v); go(v === 1); step(); };
      const show = btn('Vergleichen', () => { show.remove(); ta.readOnly = true; out.append(h('div', { class: 'sol' }, rich(card.a)), h('p', { class: 'hint' }, 'Steht es wirklich da? Im Zweifel nicht.'), h('div', { class: 'row' }, btn('Fehlte', () => rate(0), 'bad'), btn('Teilweise', () => rate(0.5)), btn('Stand da', () => rate(1), 'good'))); }, 'primary');
      return body.replaceChildren(h('section', { class: 'card' }, top, h('p', { class: 'qz-q' }, bold(card.q)), ta, h('div', { class: 'row' }, show), out));
    }
    body.replaceChildren(h('section', { class: 'card' }, top, choice(q, store, (r, sure) => { if (sure) { conf.n++; if (r) conf.ok++; } go(r); nx.append(btn(i === list.length ? 'Ergebnis' : 'Weiter', step, 'primary')); nx.firstChild.focus({ preventScroll: true }); }, L, true), nx));
  };
  step(); return [h('p', { class: 'lead' }, name), body];
}

/* ---------- introduction of a subject ---------- */
export function introScreens(I) {
  const good = (s) => h('div', { class: 'ab' }, h('p', {}, h('b', {}, `Frage (${s.pts} Punkte): `), bold(s.q)), h('div', { class: 'ab-n' }, h('b', { class: 'no-t' }, 'So gibt es wenig Punkte'), rich(s.bad)), h('div', { class: 'ab-y' }, h('b', { class: 'ok-t' }, 'So gibt es alle Punkte'), rich(s.good)), h('p', { class: 'step-why' }, h('b', {}, 'Der Unterschied: '), bold(s.why)));
  return [...I.story.map(([hd, x, fig, q]) => ({ h: hd, x, fig, q })),
    { h: 'So sieht die Klausur aus', el: () => h('div', {}, h('dl', { class: 'words' }, I.exam.map(([a, b]) => [h('dt', {}, a), h('dd', {}, bold(b))])), I.ask ? [h('h3', {}, 'Was die Aufgaben von dir wollen'), h('dl', { class: 'words' }, I.ask.map(([a, b]) => [h('dt', {}, a), h('dd', {}, bold(b))]))] : null) },
    I.sample ? { h: 'Gleiches Wissen, andere Punkte', el: () => good(I.sample) } : null, { h: 'Dein Weg bis zur Klausur', x: I.plan }].filter(Boolean);
}

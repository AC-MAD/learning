/**
 * Start page over all subjects: what to do now, the rest of today, the exams, every subject with its progress.
 * Everything else (how it works, long plan, backup) waits behind closed lines at the end.
 */
import { SUBJECTS, daysLeft, percent } from './subjects.js';
import { h } from './ui.js';
import { plan, minutesDone, mockToday, BLOCK } from './plan.js';
import { merge } from './merge.js';
import { syncAll } from './sync.js';
import { createStore } from './store.js';
import { icon, subjectIcon, ring } from './icons.js';
import { coreDone, sprintDone, solved as isSolved } from './topics.js';

const app = document.getElementById('app');
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const mine = (k) => k !== 'learning_vault' && !k.startsWith('sync_'); // key and sync notes belong to this device
const sub = (id) => SUBJECTS.find((s) => s.id === id), name = (id) => sub(id).short;
const hours = (n) => `${Math.floor((n * BLOCK) / 60)} h${(n * BLOCK) % 60 ? ` ${(n * BLOCK) % 60} min` : ''}`.replace(/^0 h /, '');
const day = (d, o) => new Date(d).toLocaleDateString('de-DE', o), DM = { day: 'numeric', month: 'short' };
const mark = (id, size = 28, cls = '') => h('span', { class: 'mark ' + cls }, subjectIcon(id, size));
let states, midnight, open = new Set();

/** Core topics solved alone at least once, and how many topics wait for a repeat. */
function solved(s, st) {
  const ids = Object.keys(st.mastery || {}).filter((t) => !/^(card|drill|kurz):/.test(t) && isSolved(st, t));
  return { ...coreDone(s.id, st), due: ids.filter((t) => (st.mastery[t].nextDue || Infinity) <= Date.now()).length };
}
const started = (st) => Boolean(st.attempts?.length || Object.keys(st.settings?.steps || {}).length || Object.keys(st.q || {}).length);

/* ---------- light, dark, auto: one switch for all subjects on this device ---------- */
const theme = () => SUBJECTS.map((s) => read(s.key).settings?.theme).find((t) => t === 'light' || t === 'dark') || 'auto';
function paint() {
  const t = theme(); if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  return t;
}
function themeButton() {
  const pic = { auto: 'auto', dark: 'moon', light: 'sun' }, word = { auto: 'Auto', dark: 'Dunkel', light: 'Hell' }, b = h('button', { class: 'icon-btn', type: 'button', onclick: () => { const next = { auto: 'dark', dark: 'light', light: 'auto' }[theme()]; for (const s of SUBJECTS) if (localStorage.getItem(s.key) || next !== 'auto') createStore(s.key).setSetting('theme', next); show(); } });
  const show = () => { const t = paint(); b.replaceChildren(icon(pic[t], 23)); b.setAttribute('aria-label', `Farbschema wechseln (aktuell: ${word[t]})`); }; show(); return b;
}

/* ---------- today ---------- */
const PARTS = [['5 min', 'Schnellrunde', 'quiz'], ['30 min', 'ein Thema', 'weiter'], ['10 min', 'aus dem Kopf', 'cards']];
function now(t, list, next) {
  if (t.exams.length) return h('section', { class: 'card hero now', 'aria-label': 'Heute Klausur' }, h('div', { class: 'hero-pic', 'aria-hidden': 'true' }, icon('exam', 250, 0.7)), h('p', { class: 'eyebrow' }, 'Heute'), h('h1', {}, t.exams.length > 1 ? `${t.exams.length} Klausuren` : `Klausur ${name(t.exams[0])}`), h('p', {}, 'Viel Erfolg! Vorher höchstens noch einmal das Merkblatt lesen. Dazwischen essen, trinken und kurz gehen.'),
    h('div', { class: 'row' }, t.exams.map((id) => h('a', { class: 'btn', href: `${id}/#sheet` }, subjectIcon(id, 22, 3), name(id)))));
  const cur = list.find((x) => !x.done);
  if (cur) { const { s, b, today, st } = cur, k = solved(s, st), isNew = !started(st), mock = mockToday(s.id) && !(st.mocks || []).some((m) => m.t >= midnight);
    return h('section', { class: 'card hero now', 'data-s': s.id, 'aria-label': 'Jetzt dran' }, h('div', { class: 'hero-pic', 'aria-hidden': 'true' }, subjectIcon(s.id, 250, 1.4)),
      h('p', { class: 'eyebrow' }, `${today ? 'Weiter mit' : list.some((x) => x.done) ? 'Als Nächstes' : 'Jetzt dran'} · ${hours(b.n)}`), h('h1', {}, s.name),
      h('p', {}, mock ? `Heute steht eine Probeklausur im Plan: ${s.minutes} Minuten auf Papier, danach nur die Fehler.` : isNew ? 'Du startest mit einem kurzen Überblick, danach kommt das wichtigste Thema.' : `${k.n} von ${k.all} Kernthemen gelöst. Du machst genau da weiter, wo du aufgehört hast.`),
      h('div', { class: 'row' }, h('a', { class: 'btn primary big', href: `${s.id}/#${mock ? 'mock/next' : 'weiter'}` }, mock ? 'Zur Probeklausur' : today || !isNew ? 'Weiterlernen' : 'Starten', icon('right', 23, 2.4))),
      isNew || mock ? null : h('div', { class: 'beat', role: 'group', 'aria-label': 'So teilst du 45 Minuten ein' }, PARTS.map(([m, l, r]) => h('a', { href: `${s.id}/#${r}` }, h('i', { 'aria-hidden': 'true' }), h('b', {}, m), h('span', {}, l))))); }
  return h('section', { class: 'card hero now', 'aria-label': 'Heute fertig' }, h('p', { class: 'eyebrow' }, 'Heute'), h('h1', {}, list.length ? 'Alles für heute ist erledigt.' : 'Heute ist nichts geplant.'), h('p', {}, next ? `Morgen geht es mit ${name(next)} weiter. Schlaf gehört zum Lernen dazu.` : 'Ruh dich aus.'));
}
const tick = (x, cur) => h('span', { class: 'tick' + (x.done ? ' done' : x === cur ? ' cur' : '') }, x.done ? icon('check', 18, 3.2) : null);
function today(t, list, per) {
  const cur = list.find((x) => !x.done), total = t.blocks.reduce((s, b) => s + b.n, 0);
  return h('section', { class: 'card day', 'aria-label': 'Plan für heute' }, h('div', { class: 'day-h' }, h('div', {}, h('h2', {}, 'Heute'), h('p', { class: 'hint' }, total ? `${list.filter((x) => x.done).length} von ${list.length} Fächern geschafft` : 'frei')),
      h('label', {}, h('span', { class: 'vh' }, 'Lernzeit heute'), h('select', { onchange: (e) => { try { localStorage.setItem('lern_blocks', e.target.value); } catch { /* private mode */ } draw(); } }, [2, 3, 4, 5, 6, 8].map((n) => h('option', { value: n, selected: n === per }, hours(n)))))),
    list.map((x) => h('a', { class: 'todo' + (x.done ? ' done' : x === cur ? ' cur' : ''), 'data-s': x.s.id, href: x.s.id + '/' }, tick(x, cur), mark(x.s.id, 24, 'soft'), h('b', {}, x.s.short), h('span', { class: 'm' }, hours(x.b.n)), x.today && !x.done ? h('span', { class: 'bar', role: 'img', 'aria-label': `etwa ${x.today} Minuten geschafft` }, h('i', { style: `width:${Math.min(100, (x.today / (x.b.n * BLOCK)) * 100)}%` })) : null)),
    t.note ? h('p', { class: 'day-n' }, icon('info', 20), h('span', {}, t.note)) : null);
}

/* ---------- exams in order of their day ---------- */
function exams() {
  const days = [...new Set(SUBJECTS.filter((s) => !s.ext).map((s) => s.date))].sort(), first = days.find((d) => daysLeft(d) >= 0);
  return h('section', { class: 'exams', 'aria-label': 'Deine Klausuren' }, h('h2', {}, 'Klausuren'), h('ol', { class: 'line-t' }, days.map((d) => { const n = daysLeft(d), of = SUBJECTS.filter((s) => s.date === d && !s.ext);
    return h('li', { class: n < 0 ? 'past' : d === first ? 'next' : '' }, h('span', { class: 'when' }, day(d, { weekday: 'short', ...DM })), n < 0 ? h('b', { class: 'n' }, icon('check', 34, 2.8), h('small', {}, 'geschrieben')) : n < 2 ? h('b', { class: 'n word' }, n ? 'Morgen' : 'Heute') : h('b', { class: 'n' }, n, h('small', {}, 'Tage')),
      h('span', { class: 'who' }, of.map((s) => h('span', { 'data-s': s.id, title: `${s.name}, ${s.minutes} Minuten, ${s.who}` }, subjectIcon(s.id, 21, 3.2), s.short))),
      h('span', { class: 'worth' }, h('span', {}, `${of.length > 1 ? of.length + ' × ' : ''}${of[0].minutes} min`), h('span', {}, `${percent(of.reduce((x, s) => x + s.share, 0))} % der Endnote`))); })));
}
function tile({ s, st }) {
  const k = solved(s, st), week = (st.attempts || []).filter((x) => x.t > Date.now() - 7 * 864e5 && !String(x.type).startsWith('card:')).length, m = (st.mocks || []).at(-1), n = daysLeft(s.date);
  return h('a', { class: 'subj' + (n < 0 ? ' past' : ''), 'data-s': s.id, href: s.id + '/' }, h('span', { class: 'subj-t' }, mark(s.id, 34), h('span', { class: 'ring-w' }, ring(k.n / Math.max(1, k.all), 54, 10), h('span', {}, k.n))), h('b', {}, s.id === 'rechner' ? 'Rechner\u00adarchitektur' : s.id === 'winfo' ? 'Wirtschafts\u00adinformatik' : s.name),
    h('span', { class: 'hint' }, `${k.n} von ${k.all} Kernthemen`), week || k.due || m ? h('span', { class: 'hint more-i' }, [k.due ? `${k.due} zum Wiederholen` : '', week ? `${week} ${week === 1 ? 'Aufgabe' : 'Aufgaben'} diese Woche` : '', m ? `letzte Probeklausur ${Math.round((m.got / m.max) * 100)} %` : ''].filter(Boolean).map((x) => h('span', {}, x))) : null);
}

/** Quick learning on the phone: one tap, first card. */
const way = () => h('a', { class: 'way', href: 'unterwegs/' }, h('span', { class: 'mark all' }, icon('way', 25)), h('span', {}, h('b', {}, 'Unterwegs'), h('small', {}, '10 kurze Karten, etwa 2 Minuten')), icon('next', 22, 2.2));

/** The short way: one tap into the cut-down list of a subject. */
const sprint = (live) => h('section', { class: 'sprint-h', 'aria-label': 'Endspurt' }, h('h2', {}, icon('flag', 24), 'Endspurt'), h('p', {}, 'Wenig Zeit? Hier steht nur, was für eine 2,5 nötig ist.'),
  h('div', { class: 'sprint-g' }, live.filter((s) => daysLeft(s.date) >= 0).sort((a, b) => a.date.localeCompare(b.date)).map((s) => { const k = sprintDone(s.id, states[s.id]); return h('a', { 'data-s': s.id, href: s.id + '/#endspurt' }, mark(s.id, 24, 'soft'), h('b', {}, s.short), h('span', { class: 'hint' }, `${k.n} von ${k.all}`)); })));

/* ---------- backup and sync ---------- */
function backup() {
  const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (mine(k)) data[k] = localStorage.getItem(k); }
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ app: 'learning', t: Date.now(), data })], { type: 'application/json' })), download: `lernstand-${new Date().toISOString().slice(0, 10)}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const msg = h('p', { class: 'hint', role: 'status' }), file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async () => {
  try { const j = JSON.parse(await file.files[0].text()); if (j.app !== 'learning') throw 0;
    for (const [k, v] of Object.entries(j.data)) if (mine(k) && typeof v === 'string') localStorage.setItem(k, SUBJECTS.some((s) => s.key === k) ? JSON.stringify(merge(null, read(k), JSON.parse(v))) : v); location.reload();
  } catch { msg.textContent = 'Diese Datei ist kein gesicherter Lernstand.'; } } });
const cloud = h('span', { role: 'status', id: 'cloud' });
const CLOUD = {
  off: 'Dein Fortschritt liegt nur auf diesem Gerät. Für ein anderes Gerät hier sichern und dort laden.',
  locked: 'Auf diesem Gerät noch nicht verbunden. Öffne ein Fach und gib einmal dein Passwort ein. Danach ist dein Fortschritt auf allen Geräten gleich.',
  busy: 'Wird mit deinen anderen Geräten abgeglichen …',
  ok: 'Auf allen Geräten gleich. Dein Fortschritt wird verschlüsselt gespeichert.',
  fail: 'Der Abgleich geht gerade nicht, zum Beispiel ohne Internet. Hier ist alles gespeichert und wird später abgeglichen.',
};
const fold = (id, pic, title, ...kids) => h('details', { id, open: open.has(id), ontoggle: (e) => (e.target.open ? open.add(id) : open.delete(id)) }, h('summary', {}, icon(pic, 22), title), h('div', { class: 'fold-b' }, kids));

function draw() {
  midnight = new Date().setHours(0, 0, 0, 0); states = Object.fromEntries(SUBJECTS.map((s) => [s.id, read(s.key)]));
  let per = 4; try { per = Number(localStorage.getItem('lern_blocks')) || 4; } catch { /* private mode */ }
  const days = plan(SUBJECTS, states, per), t = days[0], live = SUBJECTS.filter((s) => !s.ext), left = live.some((s) => daysLeft(s.date) >= 0);
  const list = left && t ? t.blocks.map((b) => { const st = states[b.id], m = Math.max(0, minutesDone(st) - minutesDone(st, midnight)); return { b, s: sub(b.id), st, today: m, done: m >= b.n * BLOCK * 0.85 }; }) : [];
  const top = h('header', { class: 'hub-h' }, h('p', {}, day(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })), themeButton());
  app.replaceChildren(...[top,
    left && t ? h('div', { class: 'hub-now' }, h('div', { class: 'hub-l' }, now(t, list, days[1]?.blocks[0]?.id), way()), list.length ? today(t, list, per) : null) : h('section', { class: 'card hero now' }, h('p', { class: 'eyebrow' }, 'Semester 1'), h('h1', {}, 'Alle Klausuren sind geschrieben.')),
    exams(), left ? sprint(live) : null, h('section', { 'aria-label': 'Fächer' }, h('h2', {}, 'Fächer'), h('div', { class: 'subjs' }, live.map((s) => ({ s, st: states[s.id] })).sort((a, b) => (daysLeft(a.s.date) < 0) - (daysLeft(b.s.date) < 0) || a.s.date.localeCompare(b.s.date)).map(tile)),
      h('p', { class: 'old' }, 'Schon geschrieben: ', h('a', { href: 'algo/', 'data-s': 'algo' }, subjectIcon('algo', 22, 3), 'AlgoDat'), h('a', { href: 'english/', 'data-s': 'english' }, subjectIcon('english', 22, 3), 'Englisch, Teil 1'))),
    h('section', { class: 'folds', 'aria-label': 'Mehr' },
      fold('hilfe', 'help', 'So funktioniert’s', h('ol', { class: 'how' }, h('li', {}, 'Oben steht, was jetzt dran ist. Der große Knopf bringt dich direkt zum nächsten Schritt.'), h('li', {}, 'Jedes Thema hat drei Schritte: Erklärung, zusammen lösen, allein lösen. Kannst du es schon, überspringst du es mit einer schweren Aufgabe.'), h('li', {}, 'Im Endspurt stehen nur die Themen, die für eine 2,5 nötig sind.'), h('li', {}, 'Ein Block dauert 45 Minuten: 5 Minuten Schnellrunde, 30 Minuten ein Thema, 10 Minuten aus dem Kopf. Dann 10 Minuten Pause.'), h('li', {}, 'Leg das Handy vorher in ein anderes Zimmer. An einem schweren Tag reicht eine Schnellrunde.'))),
      left ? fold('plan', 'calendar', 'Plan bis zur letzten Klausur', h('table', { class: 'plan-t' }, days.slice(1).map((d) => h('tr', { class: d.exams.length ? 'ex' : '' }, h('td', {}, day(d.date, { weekday: 'short', ...DM })), h('td', {}, h('div', { class: 'plan-b' }, d.exams.map((id) => h('span', { 'data-s': id, class: 'full' }, subjectIcon(id, 19, 3.4), `Klausur ${name(id)}`)), d.blocks.map((b) => h('span', { 'data-s': b.id }, subjectIcon(b.id, 19, 3.4), `${name(b.id)} ${hours(b.n)}`)), d.exams.length || d.blocks.length ? null : 'frei'), d.note ? h('div', { class: 'hint' }, d.note) : null))))) : null,
      fold('lernstand', 'save', 'Lernstand sichern oder laden', h('p', { class: 'hint' }, 'Zusätzlich zum Abgleich kannst du deinen Stand als Datei sichern. Beim Laden kommt er zum Stand auf diesem Gerät dazu, es geht nichts verloren.'), h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: backup }, icon('save', 20), 'Sichern'), h('button', { class: 'btn', type: 'button', onclick: () => file.click() }, icon('load', 20), 'Laden')), msg)),
    h('p', { class: 'cloud' }, icon('cloud', 21), cloud), file].filter(Boolean));
}

let running = false;
async function refresh() {
  if (running) return; running = true; cloud.textContent = CLOUD.busy;
  const r = await syncAll(SUBJECTS.map((s) => s.key)); running = false;
  if (r.changed) draw(); cloud.textContent = CLOUD[r.state]; cloud.dataset.state = r.state;
}
draw(); refresh();
addEventListener('pageshow', (e) => { if (e.persisted) { draw(); refresh(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { draw(); refresh(); } });
addEventListener('online', refresh);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

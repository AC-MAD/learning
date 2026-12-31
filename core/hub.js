/**
 * Start page over all subjects: what to do now, the rest of today, the exams, every subject with its progress.
 * Everything else (how it works, long plan, backup) waits behind closed lines at the end.
 */
import { SUBJECTS, daysLeft, percent } from './subjects.js';
import { h } from './ui.js';
import { keyOf, numberOf, routeOf, BLOCK } from './plan.js';
import { planNow, blocks, setBlocks, readState as read, MAX } from './today.js';
import { readQuiet } from './vault.js';
import { merge } from './merge.js';
import { syncAll } from './sync.js';
import { createStore } from './store.js';
import { dueCount } from './errbook.js';
import { icon, subjectIcon, ring } from './icons.js';
import { coreDone, sprintDone, readOnly, solved as isSolved, knew } from './topics.js';

const app = document.getElementById('app');
const mine = (k) => k !== 'learning_vault' && !k.startsWith('sync_'); // key and sync notes belong to this device
const sub = (id) => SUBJECTS.find((s) => s.id === id), name = (id) => sub(id).short;
const time = (m) => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`.replace(/^0 h /, '').replaceAll(' ', '\u00a0'), many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const day = (d, o) => new Date(d).toLocaleDateString('de-DE', o), DM = { day: 'numeric', month: 'short' };
const mark = (id, size = 28, cls = '') => h('span', { class: 'mark ' + cls }, subjectIcon(id, size));
let states, names = null, open = new Set();

/** Core topics solved alone at least once, and how many topics wait for a repeat. */
function solved(s, st) {
  const ids = Object.keys(st.mastery || {}).filter((t) => !/^(card|drill|kurz):/.test(t) && isSolved(st, t));
  return { ...coreDone(s.id, st), due: ids.filter((t) => !knew(st, t) && (st.mastery[t].nextDue || Infinity) <= Date.now()).length };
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
/** Name of a work item. Topic names are encrypted; without the key it is the number on the path. */
const title = (x) => (x.kind === 'topic' || x.kind === 'again' ? names?.[x.s]?.[x.id] || `${name(x.s)}, Thema ${numberOf(x.s, x.id)}` : { mock: 'Probeklausur', sheet: 'A5-Blatt schreiben', errors: 'Eigene Fehler', repeat: `${x.ids?.length} Themen wiederholen` }[x.kind]);
/** What the topic needs in the head, in one word. */
const WORD = { build: 'aufbauen', skill: 'üben', idea: 'verstehen', fact: 'merken' };
const under = (x) => [x.id && !names?.[x.s]?.[x.id] ? '' : name(x.s), x.kind === 'again' ? 'neue Aufgabe' : '', time(x.min), x.kind === 'topic' ? (readOnly(x.s, x.id) ? 'nur lesen' : WORD[x.memory]) : ''].filter(Boolean).join(' · ');
const link = (x) => `${x.s}/#${routeOf(x, states[x.s])}`;
const WHAT = {
  mock: (x) => `${sub(x.s).minutes} Minuten mit Uhr auf Papier, danach nur die Fehler.`, sheet: () => 'Schreib dein erlaubtes Blatt von Hand. Ein Vorschlag steht bereit.',
  errors: () => 'Nur die Aufgaben, bei denen dir Punkte gefehlt haben. Nichts Neues mehr.', again: () => 'Das hast du schon gelöst. Eine neue Aufgabe mit etwas Abstand macht es sicher.', repeat: () => 'Je Thema eine neue Aufgabe, damit es hängen bleibt.',
  topic: (x) => (x.started ? 'Du hast schon angefangen. Es geht da weiter, wo du aufgehört hast.' : readOnly(x.s, x.id) ? 'Hier reicht es, die Erklärung einmal zu lesen.' : x.short ? 'Kurz erklären lassen, dann eine Klausuraufgabe. Ab 80 % ist das Thema geschafft.' : 'Erst die Erklärung, dann zusammen lösen, dann allein.'),
};
/** Long German words get a smaller size on the phone instead of being cut. */
const big = (s) => { const n = Math.max(...s.split(/[\s-]/).map((w) => w.length)); return n > 18 ? 'w2' : n > 13 ? 'w1' : null; };
function now(p) {
  const t = p.days[0], list = t.items, cur = list.find((x) => !x.done), go = (href, label, cls = 'primary big') => h('a', { class: 'btn ' + cls, href }, label, icon('right', 23, 2.4));
  if (t.exams.length) return h('section', { class: 'card hero now', 'aria-label': 'Heute Klausur' }, h('div', { class: 'hero-pic', 'aria-hidden': 'true' }, icon('exam', 250, 0.7)), h('p', { class: 'eyebrow' }, 'Heute'), h('h1', {}, t.exams.length > 1 ? `${t.exams.length} Klausuren` : `Klausur ${name(t.exams[0])}`), h('p', {}, 'Viel Erfolg! Vorher höchstens noch einmal das Merkblatt lesen. Dazwischen essen, trinken und kurz gehen.'),
    h('div', { class: 'row' }, t.exams.map((id) => h('a', { class: 'btn', href: `${id}/#sheet` }, subjectIcon(id, 22, 3), name(id)))));
  if (cur) { const isNew = cur.kind === 'topic' && !started(states[cur.s]);
    return h('section', { class: 'card hero now', 'data-s': cur.s, 'aria-label': 'Jetzt dran' }, h('div', { class: 'hero-pic', 'aria-hidden': 'true' }, subjectIcon(cur.s, 250, 1.4)),
      h('p', { class: 'eyebrow' }, `${list.some((x) => x.done) ? 'Als Nächstes' : 'Jetzt dran'} · ${under(cur)}`), h('h1', { class: big(title(cur)) }, title(cur)), h('p', {}, isNew ? 'Du startest mit einem kurzen Überblick über das Fach. Danach kommt dieses Thema.' : WHAT[cur.kind](cur)),
      h('div', { class: 'row' }, go(isNew ? `${cur.s}/#weiter` : link(cur), cur.kind === 'mock' ? 'Zur Probeklausur' : cur.started ? 'Weitermachen' : 'Los geht’s'))); }
  const next = p.days.slice(1).flatMap((d) => d.items).find((x) => x.kind === 'topic' || x.kind === 'mock');
  return h('section', { class: 'card hero now', 'aria-label': 'Heute fertig' }, h('p', { class: 'eyebrow' }, 'Heute'), h('h1', {}, list.length ? 'Alles für heute ist erledigt.' : next || t.limit === 0 ? 'Für heute ist Schluss.' : 'Alles geschafft.'), h('p', {}, next ? `Weiter geht es mit ${name(next.s)}: ${title(next)}. Schlaf gehört zum Lernen dazu.` : 'Mehr steht nicht im Plan. Ruh dich aus.'),
    next?.kind === 'topic' && list.length ? h('div', { class: 'row' }, h('a', { class: 'btn', href: link(next) }, 'Dieses Thema vorziehen')) : null);
}
const tick = (x, cur) => h('span', { class: 'tick' + (x.done ? ' done' : x === cur ? ' cur' : '') }, x.done ? icon('check', 18, 3.2) : null);
/** What moved since the last day with a plan. Only a fact, and only if there is one. */
function moved(p) {
  const m = p.missed, n = m.length; if (!n || !Object.values(states).some(started)) return null; const out = new Set(p.dropped.map(keyOf)), gone = m.filter((x) => out.has(keyOf(x))).length, all = m.every((x) => x.kind === 'topic') ? ['Thema', 'Themen'] : ['Aufgabe', 'Aufgaben'];
  return h('p', { class: 'day-n' }, icon('calendar', 20), h('span', {}, `${m[0].ago === 1 ? 'Gestern' : m[0].ago === 2 ? 'Vorgestern' : 'Zuletzt'} ${n === 1 ? 'blieb' : 'blieben'} ${many(n, ...all)} offen. `, !gone ? (n === 1 ? 'Der Plan holt es in den nächsten Tagen nach.' : 'Sie sind auf die nächsten Tage verteilt.') : gone === n ? 'Dafür reicht die Zeit nicht mehr, der Kern geht vor.' : `${n - gone} ${n - gone === 1 ? 'ist' : 'sind'} neu verteilt, für ${gone} reicht die Zeit nicht mehr.`));
}
/** What does not fit any more: one line, closed. */
function leftOut(p) {
  const l = p.dropped.filter((x) => !x.chosen); if (p.tight === 'ok' || !l.length) return null;
  const of = (s, core) => l.filter((x) => x.s === s && (core ? x.kind === 'mock' || x.level === 'A' : x.kind === 'topic' && x.level === 'B')).map(title).join(', '), small = (s) => l.filter((x) => x.s === s && x.kind === 'topic' && x.level === 'C').length, more = p.more && p.more.topics > 1 && blocks() < MAX ? h('button', { class: 'btn more-b', type: 'button', onclick: () => change(blocks() + p.more.blocks) }, icon('clock', 21), h('span', {}, `Mit ${p.more.blocks * BLOCK} Minuten mehr am Tag passen ${p.more.topics} weitere Themen.`)) : null;
  return [h('details', { class: 'left', id: 'fehlt', open: open.has('fehlt'), ontoggle: (e) => (e.target.open ? open.add('fehlt') : open.delete('fehlt')) }, h('summary', {}, icon('info', 20), h('span', {}, p.tight === 'cut' ? 'Selbst der Kern passt nicht mehr ganz. Das Wichtigste kommt zuerst.' : 'Es passt nicht mehr alles. Der Plan ist auf den Kern gekürzt.')),
    h('div', { class: 'left-b' }, h('p', { class: 'hint' }, `${p.tight === 'core' ? 'Der Kern passt ganz.' : p.tight === 'short' ? 'Der Kern passt, viele Themen aber nur in kurzer Form: eine Seite und eine Klausuraufgabe.' : 'Die Zeit reicht für die Themen, die am meisten Punkte bringen.'} Das fehlt im Plan:`),
      h('dl', {}, SUBJECTS.filter((s) => l.some((x) => x.s === s.id)).map((s) => h('div', { 'data-s': s.id }, h('dt', {}, subjectIcon(s.id, 20, 3.2), s.short), of(s.id, true) ? h('dd', { class: 'core-l' }, of(s.id, true)) : null, of(s.id, false) || small(s.id) ? h('dd', {}, [of(s.id, false), small(s.id) ? `${of(s.id, false) ? 'dazu ' : ''}${many(small(s.id), 'Thema', 'Themen')} außerhalb der Kernliste` : ''].filter(Boolean).join(', ')) : null))))), more];
}
function change(n) { setBlocks(n); draw(); document.querySelector('.day-h select')?.focus(); }
function today(p) {
  const list = p.days[0].items, cur = list.find((x) => !x.done), rest = list.filter((x) => !x.done).reduce((a, x) => a + x.min, 0), per = blocks();
  return h('section', { class: 'card day', 'aria-label': 'Plan für heute' }, h('div', { class: 'day-h' }, h('div', {}, h('h2', {}, 'Heute'), h('p', { class: 'hint' }, !list.length ? 'frei' : rest ? [h('span', { class: 'nb' }, `${list.filter((x) => x.done).length} von ${list.length} geschafft,`), ' ', h('span', { class: 'nb' }, `noch ${time(rest)}`)] : 'alles geschafft')),
      h('label', {}, h('span', { class: 'vh' }, 'Lernzeit am Tag'), h('select', { onchange: (e) => change(Number(e.target.value)) }, Array.from({ length: MAX }, (_, i) => i + 1).map((n) => h('option', { value: n, selected: n === per }, time(n * BLOCK)))))),
    moved(p), h('ul', { class: 'todos' }, list.map((x) => h('li', {}, h('a', { class: 'todo' + (x.done ? ' done' : x === cur ? ' cur' : ''), 'data-s': x.s, 'data-k': x.kind, href: link(x), 'aria-current': x === cur ? 'step' : null }, tick(x, cur), mark(x.s, 24, 'soft'), h('span', { class: 'tt' }, h('b', {}, title(x)), h('small', {}, under(x)), x.done ? h('span', { class: 'vh' }, ', geschafft') : null))))),
    p.days[0].note ? h('p', { class: 'day-n' }, icon('info', 20), h('span', {}, p.days[0].note)) : null, ownErrors(), leftOut(p));
}
/** Own mistakes that are due: one quiet line, to the subject with the most. */
function ownErrors() {
  const l = SUBJECTS.map((s) => ({ s, n: dueCount(states[s.id], s.date) })).filter((x) => x.n).sort((a, b) => b.n - a.n), top = l[0], rest = l.slice(1).reduce((a, x) => a + x.n, 0);
  return top ? h('a', { class: 'day-n own', 'data-s': top.s.id, href: top.s.id + '/#fehler' }, icon('again', 20), h('span', {}, h('b', {}, `${many(top.n, 'eigener', 'eigene')} Fehler üben`), ` · ${top.s.short}${rest ? `, dazu ${rest} in anderen Fächern` : ''}`), icon('next', 19, 2.2)) : null;
}
/** Why the days look like this, with the date of this very plan; nothing if it is not true for it. */
function why(days) {
  const at = (k) => days.flatMap((d, i) => d.items.filter((x) => x.kind === 'topic' && x.memory === k).map(() => i)), grow = at('build'), facts = at('fact'), from = facts[Math.floor(facts.length * 0.3)]; if (!grow.length || facts.length < 3 || from < 2 || grow[Math.floor(grow.length / 2)] >= from) return null;
  return h('p', { class: 'hint' }, `Zuerst kommt, was Zeit zum Wachsen braucht. Der meiste Merkstoff kommt ab ${day(days[from].date, { day: 'numeric', month: 'long' })}, kurz vor den Klausuren.`);
}
/** All days until the last exam: subject, names, time. */
const table = (days) => h('ol', { class: 'plan-t' }, days.map((d) => { const by = [...new Set(d.items.map((x) => x.s))].map((s) => [s, d.items.filter((x) => x.s === s)]);
  return h('li', {}, h('h3', {}, day(d.date, { weekday: 'short', ...DM })), h('div', { class: 'plan-d' }, d.exams.length ? h('div', { class: 'plan-b' }, d.exams.map((id) => h('span', { 'data-s': id }, subjectIcon(id, 19, 3.4), `Klausur ${name(id)}`))) : null,
    by.map(([s, l]) => h('div', { class: 'plan-s', 'data-s': s }, subjectIcon(s, 21, 3.2), h('p', {}, h('b', {}, name(s)), ' ', l.map((x, i) => [i ? ', ' : '', x.kind === 'mock' ? h('strong', {}, 'Probeklausur') : [names || !x.id ? title(x) : `Thema ${numberOf(x.s, x.id)}`, x.kind === 'again' ? ' (noch einmal)' : '']])), h('span', { class: 'm' }, time(l.reduce((a, x) => a + x.min, 0))))),
    d.exams.length || by.length ? null : h('p', { class: 'hint' }, 'frei'), d.note ? h('p', { class: 'hint' }, d.note) : null)); }));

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
/** Photo or voice to the assistant, two taps to the camera. */
const asking = () => h('a', { class: 'way', href: 'fragen/' }, h('span', { class: 'mark all' }, icon('photo', 25)), h('span', {}, h('b', {}, 'Fragen'), h('small', {}, 'Foto vom Blatt oder sprechen')), icon('next', 22, 2.2));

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
  const p = planNow(), t = p.days[0], live = SUBJECTS.filter((s) => !s.ext), left = Boolean(t); states = p.states;
  const top = h('header', { class: 'hub-h' }, h('p', {}, day(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })), themeButton());
  app.replaceChildren(...[top,
    left ? h('div', { class: 'hub-now' }, h('div', { class: 'hub-l' }, now(p), h('div', { class: 'ways' }, way(), asking())), t.limit ? today(p) : null) : h('section', { class: 'card hero now' }, h('p', { class: 'eyebrow' }, 'Semester 1'), h('h1', {}, 'Alle Klausuren sind geschrieben.')),
    exams(), left ? sprint(live) : null, h('section', { 'aria-label': 'Fächer' }, h('h2', {}, 'Fächer'), h('div', { class: 'subjs' }, live.map((s) => ({ s, st: states[s.id] })).sort((a, b) => (daysLeft(a.s.date) < 0) - (daysLeft(b.s.date) < 0) || a.s.date.localeCompare(b.s.date)).map(tile)),
      h('p', { class: 'old' }, 'Schon geschrieben: ', h('a', { href: 'algo/', 'data-s': 'algo' }, subjectIcon('algo', 22, 3), 'AlgoDat'), h('a', { href: 'english/', 'data-s': 'english' }, subjectIcon('english', 22, 3), 'Englisch, Teil 1'))),
    h('section', { class: 'folds', 'aria-label': 'Mehr' },
      fold('hilfe', 'help', 'So funktioniert’s', h('ol', { class: 'how' }, h('li', {}, 'Oben steht, was jetzt dran ist. Der große Knopf bringt dich direkt zum nächsten Schritt.'), h('li', {}, 'Jedes Thema hat drei Schritte: Erklärung, zusammen lösen, allein lösen. Kannst du es schon, überspringst du es mit einer schweren Aufgabe.'), h('li', {}, 'Im Endspurt stehen nur die Themen, die für eine 2,5 nötig sind.'), h('li', {}, 'Der Plan rechnet mit deinem Fortschritt. Was du an einem Tag nicht schaffst, kommt in den nächsten Tagen. Wird die Zeit knapp, bleibt der Kern.'), h('li', {}, 'Lern 45 Minuten, dann 10 Minuten Pause.'), h('li', {}, 'Leg das Handy vorher in ein anderes Zimmer. An einem schweren Tag reicht eine Schnellrunde.'))),
      left ? fold('plan', 'calendar', 'Plan bis zur letzten Klausur', why(p.days.slice(1)), table(p.days.slice(1))) : null,
      fold('lernstand', 'save', 'Lernstand sichern oder laden', h('p', { class: 'hint' }, 'Zusätzlich zum Abgleich kannst du deinen Stand als Datei sichern. Beim Laden kommt er zum Stand auf diesem Gerät dazu, es geht nichts verloren.'), h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: backup }, icon('save', 20), 'Sichern'), h('button', { class: 'btn', type: 'button', onclick: () => file.click() }, icon('load', 20), 'Laden')), msg)),
    h('p', { class: 'cloud' }, icon('cloud', 21), cloud), file].filter(Boolean));
}

let running = false;
async function refresh() {
  if (running) return; running = true; cloud.textContent = CLOUD.busy;
  const r = await syncAll(SUBJECTS.map((s) => s.key)); running = false;
  if (r.changed) draw(); cloud.textContent = CLOUD[r.state]; cloud.dataset.state = r.state;
}
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), load = () => readQuiet('plan.json').then((x) => { if (x && !names) { names = x; return true; } return false; }), first = load();
await Promise.race([first, wait(350)]); const shown = Boolean(names); draw(); refresh(); first.then((x) => { if (x && !shown) draw(); });
const again = async () => { draw(); refresh(); if (!names && await load()) draw(); }; // the password may have been typed in a subject meanwhile
addEventListener('pageshow', (e) => { if (e.persisted) again(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') again(); });
addEventListener('online', refresh);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

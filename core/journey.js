/**
 * The learning path every subject shares: one next step, topics sorted by what old exams asked,
 * three steps per topic, and a help page. Pure helpers first, views below.
 */
import { h } from './ui.js';
import { masteryProgress } from './schedule.js';

export const STEPS = ['Erklärung', 'Zusammen lösen', 'Allein lösen'];
const de = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

/** Flags from the lecture material of this year beat the count: base = needed everywhere, now = where this year's material has it, deck = new lecturer has slides on it, old = no longer taught. */
export function flagged(t, count) {
  if (t.base) return { level: 0, text: 'Grundlage für fast jede Aufgabe', cls: 'p' };
  if (t.old) return { level: 3, text: `${t.years[0] || 'früher'}, nicht mehr im Skript`, cls: '' };
  const ev = evidence(t.years, count), n = t.years.length;
  if (t.deck === false) return { level: 3, text: 'noch keine Folien von Dr. Khan', cls: '' };
  if (t.deck) return n > 1 ? { level: 0, text: `Folien von Dr. Khan, früher in ${n} von ${count} Klausuren`, cls: 'p' } : { level: 1, text: 'Folien von Dr. Khan', cls: 'a' };
  return t.now && ev.level > 1 ? { level: 2, text: n ? `in 1 von ${count} Klausuren und ${t.now}` : t.now, cls: 'a' } : ev;
}
/** How sure is it that a topic comes up? Only from old exams, never a promise. */
export function evidence(years, examCount, unconfirmed) {
  const n = years.length;
  if (unconfirmed && !n) return { level: 3, text: 'nicht bestätigt', cls: '' };
  if (n >= 2 && n / examCount >= 0.75) return { level: 0, text: n === examCount ? `in allen ${n} alten Klausuren` : `in ${n} von ${examCount} alten Klausuren`, cls: 'p' };
  if (n >= 2) return { level: 1, text: `in ${n} von ${examCount} alten Klausuren`, cls: 'a' };
  if (n === 1) return { level: 2, text: `in 1 von ${examCount} alten Klausuren`, cls: 'd' };
  return { level: 3, text: 'im Stoff, noch nie gefragt', cls: '' };
}
export const GROUPS = [
  ['Zuerst lernen', 'Kam fast in jeder alten Klausur.'],
  ['Danach', 'Kam in mehreren alten Klausuren.'],
  ['Auch lernen', 'Kam einmal dran oder steht im Stoff dieses Jahres. Bei AlgoDat kamen genau solche Themen dran.'],
  ['Zum Schluss', 'Gehört zum Stoff, kam in den alten Klausuren aber nicht vor.'],
];

/** Steps of one topic: read, solved together, solved alone (how often). */
export function progress(store, id, examDate) {
  const s = store.state.settings.steps?.[id] || {}, m = masteryProgress(store.state, id, examDate), solo = store.state.attempts.some((a) => a.type === id && a.mode !== 'diagnose' && a.mode !== 'help' && a.ok);
  const read = !!s.v || solo, guided = !!s.g || solo;
  return { read, guided, solo, safe: m.mastered, due: solo && !m.mastered && (store.state.mastery[id]?.nextDue || 0) <= Date.now(), done: read + guided + solo, next: !read ? 0 : !guided ? 1 : 2 };
}
export function markStep(store, id, key) {
  const all = store.state.settings.steps || {};
  store.setSetting('steps', { ...all, [id]: { ...all[id], [key]: all[id]?.[key] || Date.now() } });
}

/** Path order: how often asked, then points. */
export const pathOrder = (types) => types.slice().sort((a, b) => a.ev.level - b.ev.level || Boolean(b.base) - Boolean(a.base) || b.examPts * Math.max(1, b.years.length) - a.examPts * Math.max(1, a.years.length));

/** The one thing to do now. kind: learn | review | mock */
export function nextStep(types, store, examDate) {
  const path = pathOrder(types).map((t) => ({ t, p: progress(store, t.id, examDate) }));
  const open = path.find((x) => x.p.done > 0 && !x.p.solo); if (open) return { kind: 'learn', ...open };
  const core = path.filter((x) => x.t.ev.level <= 1), fresh = core.find((x) => !x.p.solo), due = path.find((x) => x.p.due);
  if (due && path.filter((x) => x.p.solo).length % 3 === 0) return { kind: 'review', ...due };
  if (fresh) return { kind: 'learn', ...fresh };
  if (!store.state.mocks.length) return { kind: 'mock' };
  if (due) return { kind: 'review', ...due };
  const rest = path.find((x) => !x.p.solo); return rest ? { kind: 'learn', ...rest } : { kind: 'mock' };
}

const yr = (y) => Number((String(y).match(/\d{4}/) || [0])[0]);
export const latest = (years) => years.slice().sort((a, b) => yr(b) - yr(a))[0];

/* ---------- views ---------- */
export const dots = (p) => h('span', { class: 'dots', role: 'img', 'aria-label': p.safe ? 'sitzt' : `${p.done} von 3 Schritten` }, [0, 1, 2].map((i) => h('i', { class: i < p.done ? 'on' : '' })));
export const evTag = (ev) => h('span', { class: 'tag ' + ev.cls }, ev.text);

/** Home page body shared by all subjects. cfg: {types, store, examDate, totalPts, minutes, open(id, step), go(route), extra} */
export function homeView({ types, store, examDate, totalPts, open, go, note, extra, pathNote, warm, groups = GROUPS, intro, chapters, order, setOrder, knownOf }) {
  const n = nextStep(types, store, examDate), done = types.filter((t) => progress(store, t.id, examDate).solo).length, isNew = !done && n.kind === 'learn' && !n.p.done;
  const big = (label, fn) => h('button', { class: 'btn primary big', type: 'button', onclick: fn }, label);
  const fresh = intro && !store.state.settings.steps?._intro?.v && isNew;
  const hero = fresh
    ? [h('h2', {}, intro), h('p', {}, 'Vier Minuten Überblick: worum es im Fach geht, wie die Klausur aussieht und wofür es Punkte gibt.'), h('div', { class: 'row' }, big('Einführung starten', () => go('intro')), h('button', { class: 'btn', type: 'button', onclick: () => open(n.t.id, n.p.next) }, 'Direkt zum ersten Thema'))]
    : n.kind === 'mock'
    ? [h('h2', {}, 'Probeklausur unter Zeit'), h('p', {}, 'Du hast alle häufigen Themen einmal allein gelöst. Jetzt zeigt eine Probeklausur, wo noch Punkte fehlen.'), big('Zur Probeklausur', () => go('mock'))]
    : n.kind === 'review'
      ? [h('h2', {}, n.t.title), h('p', {}, 'Wiederholen: Du hast das schon einmal allein geschafft. Mit einer neuen Aufgabe bleibt es hängen.'), big('Aufgabe lösen', () => open(n.t.id, 2))]
      : [h('h2', {}, n.t.title), h('p', {}, h('b', {}, `Schritt ${n.p.next + 1} von 3: ${STEPS[n.p.next]}. `), n.t.base ? 'Ohne sicheres Ableiten verlierst du bei fast jeder Aufgabe Punkte.' : n.t.deck ? `Bringt etwa ${de(n.t.examPts)} von ${totalPts} Punkten und steht in den Folien von Dr. Khan.` : n.t.now && n.t.ev.level === 2 ? `Steht ${n.t.now} und kann deshalb drankommen.` : n.t.ev.level < 3 ? `Bringt etwa ${de(n.t.examPts)} von ${totalPts} Punkten und kam ${n.t.ev.text}.` : 'Gehört zum Stoff, wurde in den alten Klausuren aber noch nie gefragt.'), big(n.p.done ? 'Weitermachen' : 'Los geht’s', () => open(n.t.id, n.p.next))];
  let no = 0; const path = pathOrder(types), top = Math.min(...path.map((t) => t.ev.level)), byCh = chapters && order === 'kapitel';
  const row = (t) => { const p = progress(store, t.id, examDate); no++;
    return h('button', { class: 'topic' + (n.t?.id === t.id ? ' now' : ''), type: 'button', onclick: () => open(t.id, p.next) },
      h('span', { class: 'no' }, p.solo ? '✓' : no), h('span', { class: 'tt' }, h('b', {}, t.title), h('span', { class: 'hint' }, t.ev.text + (t.examPts ? ` · etwa ${de(t.examPts)} P.` : ''))),
      h('span', { class: 'st' }, dots(p), h('span', { class: 'hint' }, p.safe ? 'sitzt' : p.due ? 'wiederholen' : p.done ? STEPS[p.next] : 'neu'))); };
  const chapterList = () => chapters.map(([name, ids], i) => { const k = knownOf(ids);
    return h('section', { class: 'path' }, h('div', { class: 'chap' }, h('h3', {}, name), k.n ? h('span', { class: 'hint' }, `${k.ok} von ${k.n} Fragen sitzen`) : null, k.n ? h('button', { class: 'btn', type: 'button', onclick: () => go('quiz/k' + i) }, 'Schnellrunde') : null), k.n ? h('div', { class: 'bar' }, h('i', { style: `width:${(k.ok / k.n) * 100}%` })) : null, ids.map((id) => types.find((t) => t.id === id)).filter(Boolean).map(row)); });
  return [
    note ? h('p', { class: 'note' }, note) : null,
    h('section', { class: 'card hero next' }, h('div', { class: 'eyebrow' }, 'Dein nächster Schritt'), hero), warm,
    h('details', { class: 'howto', open: isNew }, h('summary', {}, 'So lernst du hier'), howSteps(), h('p', {}, h('a', { href: '#help' }, 'Ausführliche Hilfe: Wo finde ich was?'))),
    h('h2', { id: 'themen' }, 'Alle Themen'),
    chapters ? h('div', { class: 'seg', role: 'group', 'aria-label': 'Sortierung' }, [['wichtig', 'Nach Klausur'], ['kapitel', 'Nach Kapitel']].map(([id, l]) => h('button', { type: 'button', class: (order === id ? 'on' : ''), 'aria-pressed': String(order === id), onclick: () => setOrder(id) }, l))) : null,
    h('p', { class: 'hint' }, byCh ? 'In der Reihenfolge der Vorlesung. So bleibt kein Kapitel liegen.' : pathNote || 'Von oben nach unten lernen. Die Reihenfolge kommt aus den alten Klausuren.', ` Geschafft: ${done} von ${types.length}.`),
    h('div', { class: 'bar' }, h('i', { style: `width:${(done / types.length) * 100}%` })),
    byCh ? chapterList() : groups.map(([g, why], l) => {
      const list = path.filter((t) => t.ev.level === l); if (!list.length) return null;
      return h('section', { class: 'path' }, h('h3', {}, l === top ? groups[0][0] : g), h('p', { class: 'hint' }, why), list.map(row));
    }), extra];
}
const howSteps = () => h('ol', { class: 'how' },
  h('li', {}, h('b', {}, 'Erklärung. '), 'Was wird gefragt, was bedeuten die Wörter, wie geht es Schritt für Schritt.'),
  h('li', {}, h('b', {}, 'Zusammen lösen. '), 'Eine Aufgabe in kleinen Schritten, mit Hilfe bei jedem Schritt.'),
  h('li', {}, h('b', {}, 'Allein lösen. '), 'Eine neue Aufgabe wie in der Klausur, danach siehst du deine Punkte und die Lösung.'));

/** Topic header: what it is worth, how often it came, and the three steps. tabs: [[id,label]] */
export function topicHead({ t, p, totalPts, mode, tabs, go, source }) {
  return [h('p', { class: 'back' }, h('a', { href: '#home' }, '← Alle Themen')), h('h1', {}, t.title),
    h('div', { class: 'facts' }, evTag(t.ev), t.examPts ? h('span', { class: 'tag' }, `etwa ${de(t.examPts)} von ${totalPts} Punkten`) : null, h('span', { class: 'hint' }, [source ? 'Stoff: ' + source : '', t.years.length ? 'zuletzt ' + latest(t.years) : ''].filter(Boolean).join(' · '))),
    h('nav', { class: 'steps3', 'aria-label': 'Lernschritte' }, tabs.map(([id, label], i) => { const ok = i < 3 && [p.read, p.guided, p.solo][i];
      return h('button', { type: 'button', class: (id === mode ? 'on' : '') + (ok ? ' ok' : ''), 'aria-current': id === mode ? 'step' : null, onclick: () => go(id) }, h('i', {}, i < 3 ? (ok ? '✓' : i + 1) : '★'), label); }))];
}

/** Help page. places: [[route, name, text]] */
export const helpView = ({ places, sure, start, theme }) => [
  h('h1', {}, 'Hilfe'), h('p', { class: 'lead' }, 'Wie du hier lernst und wo du was findest.'),
  h('section', { class: 'card' }, h('h2', {}, 'In drei Schritten pro Thema'), howSteps(), h('p', {}, 'Du musst nichts auswählen: Auf der Startseite steht immer dein nächster Schritt. ', h('a', { href: '#home' }, 'Zur Startseite'))),
  h('section', { class: 'card' }, h('h2', {}, 'Wo finde ich was?'), places.map(([r, n, x]) => h('a', { class: 'place', href: r }, h('b', {}, n), h('span', { class: 'hint' }, x)))),
  h('section', { class: 'card' }, h('h2', {}, 'Was kommt in der Klausur?'), h('p', {}, sure), h('dl', { class: 'legend' },
    [[evTag({ text: 'in 5 von 5 alten Klausuren', cls: 'p' }), 'Zuerst lernen. Kam fast immer.'], [evTag({ text: 'in 2 von 5 alten Klausuren', cls: 'a' }), 'Danach lernen.'], [evTag({ text: 'im Stoff, noch nie gefragt', cls: '' }), 'Zum Schluss. Kann trotzdem kommen.'],
      [dots({ done: 2 }), 'Zwei von drei Schritten geschafft.'], [h('b', {}, 'sitzt'), 'Drei verschiedene Aufgaben richtig, mit Pause dazwischen.']].map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))),
  start ? h('section', { class: 'card' }, h('h2', {}, 'Wenn wenig Zeit ist'), h('p', {}, start)) : null,
  theme ? h('p', {}, h('button', { class: 'btn', type: 'button', onclick: theme }, 'Hell oder dunkel umschalten')) : null];

/** Text with | a | b | rows becomes text and small tables. */
function example(s) {
  const out = []; let rows = [];
  const flush = () => { if (rows.length) out.push(h('table', { class: 'tableau' }, rows.map((r, i) => h('tr', { class: i && i === rows.length - 1 ? 'zrow' : '' }, r.map((c) => h(i ? 'td' : 'th', { class: c.startsWith('**') ? 'pivot' : '' }, c.replace(/\*\*/g, ''))))))); rows = []; };
  for (const l of s.split('\n')) if (/^\|.*\|$/.test(l)) rows.push(l.slice(1, -1).split('|').map((c) => c.trim())); else { flush(); if (l || out.length) out.push(h('div', {}, l ? bold(l) : ' ')); }
  flush(); return out;
}

/* ---------- a lesson in plain words ---------- */
export const bold = (s) => String(s).split(/(\*\*[^*]+\*\*)/).map((t) => t.startsWith('**') && t.length > 4 ? h('b', {}, t.slice(2, -2)) : t);
export function lessonView(l) {
  return h('section', { class: 'card lesson' },
    h('h2', {}, 'Worum geht es?'), h('p', {}, bold(l.about)),
    h('div', { class: 'inexam' }, h('div', {}, h('b', {}, 'Du bekommst: '), bold(l.get)), h('div', {}, h('b', {}, 'Du gibst ab: '), bold(l.give))),
    l.words ? [h('h2', {}, 'Diese Wörter musst du kennen'), h('dl', { class: 'words' }, l.words.map(([a, b]) => [h('dt', {}, a), h('dd', {}, bold(b))]))] : null,
    h('h2', {}, 'So gehst du vor'), h('ol', { class: 'how' }, l.steps.map((x) => h('li', {}, bold(x)))),
    l.example ? [h('h2', {}, 'Mini-Beispiel'), h('div', { class: 'paper q' }, example(l.example))] : null,
    l.trick ? h('p', { class: 'step-why' }, h('b', {}, 'Merksatz: '), bold(l.trick)) : null,
    l.mistakes ? [h('h2', {}, 'Hier gehen Punkte verloren'), h('ul', { class: 'how' }, l.mistakes.map((x) => h('li', {}, bold(x))))] : null);
}
/** Short reminder next to a task. */
export const peek = (steps, onOpen) => steps?.length ? h('details', { class: 'peek', ontoggle: (e) => e.target.open && onOpen?.() }, h('summary', {}, 'Kurz nachsehen: So gehst du vor'), h('ol', { class: 'how' }, steps.map((x) => h('li', {}, bold(x))))) : null;

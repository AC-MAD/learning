/**
 * The learning path every subject shares: one next step, topics sorted by what old exams asked,
 * three steps per topic, and a help page. Pure helpers first, views below.
 */
import { h, sv } from './ui.js';
import { bold, tx } from './math.js';
import { icon, subjectIcon, ring } from './icons.js';
import { focusTop } from './focus.js';
import { masteryProgress } from './schedule.js';
import { inForm, solved, knew } from './topics.js';

export const STEPS = ['Erklärung', 'Zusammen lösen', 'Allein lösen'];
const de = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

/** Flags from the lecture material of this year beat the count: base = needed everywhere, now = where this year's material has it, deck = new lecturer has slides on it, old = no longer taught. */
export function flagged(t, count) {
  if (t.base) return { level: 0, text: 'Grundlage für fast jede Aufgabe', cls: 'p' };
  if (t.old) return { level: 3, text: `${t.years[0] || 'früher'}, nicht mehr im Skript`, cls: '' };
  const ev = evidence(t.years, count), n = t.years.length;
  if (t.deck === false) return n > 1 ? { level: 1, text: `im Kursplan, früher in ${n} von ${count} Klausuren`, cls: 'a' } : { level: 3, text: 'im Kursplan, noch keine Folien', cls: '' };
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

/** Steps of one topic: read, solved together, solved alone (how often). Solved comes from the wins that are kept for good; the list of attempts is cut off after 600. */
export function progress(store, id, examDate) {
  const s = store.state.settings.steps?.[id] || {}, m = masteryProgress(store.state, id, examDate), solo = solved(store.state, id) || store.state.attempts.some((a) => a.type === id && a.mode !== 'diagnose' && a.mode !== 'help' && a.ok && inForm(id, a.seed));
  const read = !!s.v || solo, guided = !!s.g || solo, known = knew(store.state, id); // known: never asked again by itself
  return { read, guided, solo, safe: m.mastered, known, tried: read || guided || Boolean(store.state.mastery[id]), due: solo && !known && !m.mastered && (store.state.mastery[id]?.nextDue || 0) <= Date.now(), done: read + guided + solo, next: !read ? 0 : !guided ? 1 : 2 };
}
export function markStep(store, id, key) {
  const all = store.state.settings.steps || {};
  store.setSetting('steps', { ...all, [id]: { ...all[id], [key]: all[id]?.[key] || Date.now() } });
}

const inCore = (t) => (t.core ?? -1) >= 0;
/** Path order: the core list first, then how often asked, then points. One order for the list and the big button. */
export const pathOrder = (types) => types.slice().sort((a, b) => inCore(b) - inCore(a) || (inCore(a) ? a.core - b.core : 0) || a.ev.level - b.ev.level || Boolean(b.base) - Boolean(a.base) || (a.deck === undefined ? Boolean(b.years.length) - Boolean(a.years.length) || (a.priority === 3) - (b.priority === 3) : 0) || b.examPts * Math.max(1, b.years.length) - a.examPts * Math.max(1, a.years.length));

/** The one thing to do now, if the study plan has nothing left for today. kind: learn | review | mock */
export function nextStep(types, store, examDate) {
  const path = pathOrder(types).map((t) => ({ t, p: progress(store, t.id, examDate) })), listed = types.some(inCore), ready = (x) => x.p.solo || (x.t.lite && x.p.read);
  const open = path.find((x) => x.p.done > 0 && !ready(x)); if (open) return { kind: 'learn', ...open };
  const core = path.filter((x) => (listed ? inCore(x.t) : x.t.ev.level <= 1)), fresh = core.find((x) => !x.p.solo), due = path.find((x) => x.p.due);
  if (due && path.filter((x) => x.p.solo).length % 3 === 0) return { kind: 'review', ...due };
  if (fresh) return { kind: 'learn', ...fresh };
  if (!store.state.mocks.length) return { kind: 'mock' };
  if (due) return { kind: 'review', ...due };
  const rest = path.find((x) => !ready(x)); return rest ? { kind: 'learn', ...rest } : { kind: 'mock' };
}

const yr = (y) => Number((String(y).match(/\d{4}/) || [0])[0]);
export const latest = (years) => years.slice().sort((a, b) => yr(b) - yr(a))[0];

/* ---------- views ---------- */
export const dots = (p) => h('span', { class: 'dots', role: 'img', 'aria-label': p.safe ? 'sitzt' : `${p.done} von 3 Schritten` }, [0, 1, 2].map((i) => h('i', { class: i < p.done ? 'on' : '' })));
export const evTag = (ev) => h('span', { class: 'tag ' + ev.cls }, ev.text);

/** One word for where a topic stands, the same on the path and in the help. */
export const stateOf = (p) => (p.got ? ['once', 'Gelesen'] : p.safe ? ['safe', 'Sitzt'] : p.known ? ['once', 'Verstanden'] : p.due ? ['due', 'Wiederholen'] : p.solo ? ['once', 'Einmal gelöst'] : p.done ? ['started', `Schritt ${p.next + 1} von 3`] : ['new', 'Neu']);
/** Station on the path: three arcs for the three steps, filled once the topic was solved alone. */
export function station(p, no) {
  const [st] = stateOf(p), R = 21, C = 2 * Math.PI * R, seg = C / 3, gap = 7;
  return h('span', { class: 'stn is-' + st, 'aria-hidden': 'true' },
    sv('svg', { viewBox: '0 0 48 48', class: 'arcs' }, p.solo || p.got ? sv('circle', { cx: 24, cy: 24, r: 22, class: 'full' }) : [0, 1, 2].map((i) => sv('circle', { cx: 24, cy: 24, r: R, class: i < p.done ? 'on' : '', 'stroke-dasharray': `${seg - gap} ${C - seg + gap}`, transform: `rotate(${-90 + i * 120 + (gap / 2 / C) * 360} 24 24)` }))),
    st === 'due' ? icon('again', 22, 2.3) : p.solo || p.got ? icon('check', 24, 2.8) : h('b', {}, no));
}
/** The three steps as a small row; now = index of the current one. */
export const stepRow = (p, now, labels = STEPS) => h('ol', { class: 'steps-mini' }, labels.map((s, i) => { const ok = [p.read, p.guided, p.solo][i]; return h('li', { class: i === now ? 'now' : ok ? 'ok' : '' }, h('i', { 'aria-hidden': 'true' }, ok && i !== now ? icon('check', 14, 3.2) : i + 1), h('span', { class: 'l-full' }, s), h('span', { class: 'l-short' }, SHORT[s] || s)); }));

/** Button beside a topic he has started: „verstanden“ on or off. set(id, on) */
export const knowButton = (t, p, set) => (set && (p.known || (p.tried && !p.solo)) ? h('button', { class: 'icon-btn know-b' + (p.known ? ' on' : ''), type: 'button', 'aria-pressed': String(p.known), title: p.known ? 'Verstanden. Tippen zum Zurücknehmen' : 'Als verstanden abhaken', 'aria-label': `${p.known ? 'Nicht mehr als verstanden zählen' : 'Als verstanden abhaken'}: ${t.title}`, onclick: () => set(t.id, !p.known) }, icon('check', 21, 2.8)) : null);
export const knowNote = (list) => (list.some((p) => p.tried && (p.known || !p.solo)) ? h('p', { class: 'hint skip-n' }, icon('check', 19, 2.8), h('span', {}, 'Du weißt, wo du anfängst und was zu tun ist? Dann hak das Thema ab. Es zählt als geschafft, auch wenn das Ergebnis noch nicht stimmte.')) : null);

/**
 * Home page body shared by all subjects: next step, progress and tools, then the path.
 * cfg: {types, store, examDate, totalPts, open(id, step), go(route), tools: nodes, extra, warm, planned: next item of the study plan in the form of nextStep(), ...}
 */
export function homeView({ types, store, examDate, totalPts, open, go, note, extra, tools, estimate, pathNote, warm, groups = GROUPS, core, planned, intro, chapters, order, setOrder, knownOf, skip, know }) {
  const prog = (t) => { const p = progress(store, t.id, examDate); return t.lite && p.read && !p.solo ? { ...p, got: true } : p; }, main = core ? types.filter(inCore) : types, others = core ? types.filter((t) => !inCore(t)) : [], more = others.filter((t) => { const p = prog(t); return p.solo || p.got; }).length;
  const n = planned || nextStep(types, store, examDate), done = main.map(prog).filter((p) => p.solo).length, byHand = main.map(prog).filter((p) => p.known).length, isNew = !done && n.kind === 'learn' && !n.p.done;
  const big = (label, fn) => h('button', { class: 'btn primary big', type: 'button', onclick: fn }, label, icon('right', 22, 2.4)), begin = (step) => (n.route ? go(n.route) : open(n.t.id, step));
  const fresh = intro && !store.state.settings.steps?._intro?.v && isNew;
  const [eyebrow, ...hero] = fresh
    ? ['Zum Einstieg, 4 Minuten', h('h2', {}, intro), h('p', {}, 'Worum es im Fach geht, wie die Klausur aussieht und wofür es Punkte gibt.'), h('div', { class: 'row' }, big('Einführung starten', () => go('intro')), h('button', { class: 'btn ghost', type: 'button', onclick: () => begin(n.p.next) }, 'Direkt zum ersten Thema'))]
    : n.kind === 'mock'
    ? [n.today ? 'Heute im Plan' : 'Als Nächstes', h('h2', {}, 'Probeklausur unter Zeit'), h('p', {}, n.today ? 'Papier und Stift bereitlegen, Handy weg. Danach nur die Aufgaben, bei denen Punkte fehlen.' : 'Du hast die Kernliste einmal allein gelöst. Jetzt zeigt eine Probeklausur, wo noch Punkte fehlen.'), h('div', { class: 'row' }, big('Zur Probeklausur', () => go(core ? 'mock/next' : 'mock')))]
    : n.kind === 'sheet' ? ['Heute im Plan', h('h2', {}, 'A5-Blatt schreiben'), h('p', {}, 'Schreib dein erlaubtes Blatt von Hand. Ein Vorschlag steht bereit.'), h('div', { class: 'row' }, big('Zum Spickzettel', () => go(n.route)))]
    : n.kind === 'errors' ? ['Heute im Plan', h('h2', {}, 'Eigene Fehler'), h('p', {}, 'Nur die Aufgaben, bei denen dir Punkte gefehlt haben. Nichts Neues mehr.'), h('div', { class: 'row' }, big('Los geht’s', () => go(n.route)))]
    : n.kind === 'review'
      ? ['Als Nächstes: Wiederholen', h('h2', {}, n.t.title), h('p', {}, 'Du hast das schon einmal allein geschafft. Mit einer neuen Aufgabe bleibt es hängen.'), h('div', { class: 'row' }, big('Aufgabe lösen', () => begin(2)))]
      : [n.t.lite ? 'Als Nächstes: nur lesen' : n.short ? 'Als Nächstes: kurze Form' : `Als Nächstes: Schritt ${n.p.next + 1} von 3`, h('h2', {}, n.t.title), n.t.lite || n.short ? null : stepRow(n.p, n.p.next), h('p', {}, n.t.deck === false ? 'Steht im Kursplan. Folien dazu gibt es noch nicht.' : n.t.base ? 'Ohne sicheres Ableiten verlierst du bei fast jeder Aufgabe Punkte.' : n.t.deck ? `Bringt etwa ${de(n.t.examPts)} von ${totalPts} Punkten und steht in den Folien von Dr. Khan.` : n.t.now && n.t.ev.level === 2 ? `Steht ${n.t.now} und kann deshalb drankommen.` : n.t.ev.level < 3 ? `Bringt etwa ${de(n.t.examPts)} von ${totalPts} Punkten und kam ${n.t.ev.text}.` : 'Gehört zum Stoff, wurde in den alten Klausuren aber noch nie gefragt.'), h('div', { class: 'row' }, big(n.p.done ? 'Weitermachen' : 'Los geht’s', () => begin(n.p.next)), skip ? h('button', { class: 'btn ghost', type: 'button', onclick: () => skip(n.t.id) }, icon('skip', 20), 'Überspringen') : null)];
  let no = 0; const path = pathOrder(types), top = Math.min(...path.map((t) => t.ev.level)), byCh = chapters && order === 'kapitel';
  const row = (t) => { const p = prog(t), now = !fresh && n.t?.id === t.id, [st, word] = stateOf(p); no++;
    const mine = knowButton(t, p, know); return h('li', { class: skip || know ? 'has-skip' : null }, h('button', { class: `topic is-${st}${now ? ' now' : ''}`, type: 'button', 'aria-current': now ? 'step' : null, onclick: () => open(t.id, p.next) },
      station(p, no), h('span', { class: 'tt' }, h('b', {}, t.title), h('span', { class: 'hint' }, t.ev.text + (t.examPts ? ` · etwa ${de(t.examPts)} P.` : ''))),
      h('span', { class: 'st' }, now ? 'Jetzt' : t.lite && st === 'new' ? 'Lesen' : word), icon('next', 20, 2.2)), mine || (skip && !p.solo ? h('button', { class: 'icon-btn skip-b', type: 'button', title: 'Überspringen', 'aria-label': `Überspringen: ${t.title}`, onclick: () => skip(t.id) }, icon('skip', 21)) : null)); };
  const part = (title, why, list, extra) => { if (!list.length) return null; const ok = list.filter((t) => { const p = prog(t); return p.solo || p.got; }).length;
    return h('section', { class: 'path' }, h('div', { class: 'path-h' }, h('div', {}, h('h3', {}, title), why ? h('p', { class: 'hint' }, why) : null), h('span', { class: 'path-n' }, `${ok} von ${list.length}`), extra), h('ol', {}, list.map(row))); };
  const chapterList = () => chapters.map(([name, ids], i) => { const k = knownOf(ids);
    return part(name, k.n ? `${k.ok} von ${k.n} Fragen sitzen` : null, ids.map((id) => types.find((t) => t.id === id)).filter(Boolean), k.n ? h('button', { class: 'btn sm', type: 'button', 'aria-label': 'Schnellrunde zu ' + name, onclick: () => go('quiz/k' + i) }, icon('bolt', 20), h('span', {}, 'Schnellrunde')) : null); });
  return h('div', { class: 'home' },
    h('section', { class: 'card hero next' }, h('div', { class: 'hero-pic', 'aria-hidden': 'true' }, subjectIcon(document.body.dataset.subject || 'algo', 210, 1.5)), h('div', { class: 'eyebrow' }, eyebrow), hero),
    h('aside', { class: 'side' },
      h('section', { class: 'card sum' }, h('div', { class: 'ring-w' }, ring(done / main.length, 76, 9), h('span', {}, `${Math.round((done / main.length) * 100)} %`)), h('div', {}, h('b', {}, core ? `${done} von ${main.length} Kernthemen ${byHand ? 'geschafft' : 'gelöst'}` : `${done} von ${types.length} Themen gelöst`), h('p', { class: 'hint' }, byHand ? `${byHand} davon als verstanden abgehakt. ` : '', more ? `Dazu ${more} von ${others.length} weiteren. ` : '', estimate || ''))),
      warm, tools?.length ? h('nav', { class: 'tools', 'aria-label': 'Üben und nachsehen' }, tools) : null, note ? h('p', { class: 'note' }, note) : null, extra,
      h('details', { class: 'howto' }, h('summary', {}, icon('info', 22), 'So lernst du hier'), howSteps(), h('p', {}, intro ? [h('a', { href: '#intro' }, 'Einführung nochmal ansehen'), ' · '] : null, h('a', { href: '#help' }, 'Ausführliche Hilfe')))),
    h('section', { class: 'way' }, h('div', { class: 'way-h' }, h('h2', { id: 'themen' }, 'Dein Weg'),
      chapters ? h('div', { class: 'seg', role: 'group', 'aria-label': 'Sortierung' }, [['wichtig', 'Nach Klausur'], ['kapitel', 'Nach Kapitel']].map(([id, l]) => h('button', { type: 'button', class: (order === id ? 'on' : ''), 'aria-pressed': String(order === id), onclick: () => setOrder(id) }, l))) : null),
      h('p', { class: 'hint' }, byCh ? 'In der Reihenfolge der Vorlesung. So bleibt kein Kapitel liegen.' : pathNote || 'Von oben nach unten. Die Reihenfolge kommt aus den alten Klausuren.'),
      skip ? h('p', { class: 'hint skip-n' }, icon('skip', 19), h('span', {}, 'Kannst du ein Thema schon? Löse eine schwere Aufgabe ohne Hilfe. Ab 80 % ist es übersprungen.')) : null, know ? knowNote(types.map(prog)) : null,
      byCh ? chapterList() : core ? [part(core[0], core[1], path.filter(inCore)), part(core[2], core[3], path.filter((t) => !inCore(t)))] : groups.map(([g, why], l) => part(l === top ? groups[0][0] : g, why, path.filter((t) => t.ev.level === l)))));
}
/** Icon tile: name and one line what it is for. */
export const tool = (pic, name, text, go) => h(typeof go === 'string' ? 'a' : 'button', { class: 'tool', ...(typeof go === 'string' ? { href: go, ...(go.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {}) } : { type: 'button', onclick: go }) }, h('span', { class: 'mark soft' }, icon(pic, 23)), h('span', {}, h('b', {}, name), h('small', {}, text)));
const howSteps = () => h('ol', { class: 'how' },
  h('li', {}, h('b', {}, 'Erklärung. '), 'Was wird gefragt, was bedeuten die Wörter, wie geht es Schritt für Schritt.'),
  h('li', {}, h('b', {}, 'Zusammen lösen. '), 'Eine Aufgabe in kleinen Schritten. Du schreibst jeden Schritt erst selbst auf und deckst ihn dann auf.'),
  h('li', {}, h('b', {}, 'Allein lösen. '), 'Eine Aufgabe in der Form der Klausur, am besten auf Papier. Danach siehst du deine Punkte und die Lösung.'));

const SHORT = { 'Zusammen lösen': 'Zusammen', 'Allein lösen': 'Allein', 'Echte Klausur': 'Klausur' };
/** Top bar of a topic: close, name, one quiet line of facts and the steps. tabs: [[id,label]]; extra: nodes on the right */
export function topicHead({ t, p, totalPts, mode, tabs, go, extra }) {
  const nav = h('nav', { class: 'steps3', 'aria-label': 'Lernschritte' }, tabs.map(([id, label], i) => { const ok = i < 3 && [p.read, p.guided, p.solo][i];
    return h('button', { type: 'button', class: (id === mode ? 'on' : '') + (ok ? ' ok' : ''), 'aria-current': id === mode ? 'step' : null, 'aria-label': label + (ok ? ', geschafft' : ''), onclick: () => go(id) }, h('span', {}, ok ? icon('check', 15, 3) : null, h('span', { class: 'l-full' }, label), h('span', { class: 'l-short' }, SHORT[label] || label))); }));
  return focusTop({ closeLabel: 'Schließen, zurück zu allen Themen', title: t.title, sub: [t.examPts ? `etwa ${de(t.examPts)} von ${totalPts} Punkten` : '', t.ev.text].filter(Boolean).join(' · '), row: nav, extra, cls: 'fx-topic' });
}

const PLACE = { home: 'home', intro: 'book', quiz: 'bolt', cards: 'cards', mock: 'exam', errors: 'target', fehler: 'again', basics: 'basics', sheet: 'sheet', cheat: 'sheet', mixed: 'mix', weiter: 'ask', proto: 'archive', weak: 'target', videos: 'play' };
/** Help page. places: [[route, name, text]] */
export const helpView = ({ places, sure, start, theme }) => [
  h('h1', {}, 'Hilfe'), h('p', { class: 'lead' }, 'Wie du hier lernst und wo du was findest.'),
  h('section', { class: 'card' }, h('h2', {}, 'In drei Schritten pro Thema'), howSteps(), h('p', {}, 'Du musst nichts auswählen: Auf der Startseite steht immer dein nächster Schritt. ', h('a', { href: '#home' }, 'Zur Startseite'))),
  h('section', { class: 'card' }, h('h2', {}, 'Wo finde ich was?'), places.map(([r, n, x]) => h('a', { class: 'place', href: r }, h('span', { class: 'mark soft' }, icon(n === 'Thema antippen' ? 'pair' : PLACE[r.replace('#', '')] || (n === 'Blatt-Prüfer' ? 'photo' : 'grid'), 22)), h('span', {}, h('b', {}, n), h('span', { class: 'hint' }, x)), icon('next', 20, 2.2)))),
  h('section', { class: 'card' }, h('h2', {}, 'Was kommt in der Klausur?'), h('p', {}, sure), h('dl', { class: 'legend' },
    [[evTag({ text: 'in fast allen alten Klausuren', cls: 'p' }), 'Kam fast immer.'], [evTag({ text: 'in mehreren alten Klausuren', cls: 'a' }), 'Kam öfter.'], [evTag({ text: 'im Stoff, noch nie gefragt', cls: '' }), 'Kann trotzdem kommen.'],
      [station({ done: 2 }, 4), 'Zwei von drei Schritten geschafft.'], [station({ done: 3, solo: 1 }), 'Einmal allein gelöst.'], [station({ done: 3, solo: 1, due: 1 }), 'Heute wiederholen.'], [station({ done: 3, solo: 1, safe: 1 }), 'Sitzt: drei verschiedene Aufgaben richtig, mit Pause dazwischen.']].map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))),
  start ? h('section', { class: 'card' }, h('h2', {}, 'Wenn wenig Zeit ist'), h('p', {}, start)) : null,
  theme ? h('p', {}, h('button', { class: 'btn', type: 'button', onclick: theme }, icon('auto', 20), 'Hell oder dunkel umschalten')) : null];

/** Text with | a | b | rows becomes text and small tables. */
function example(s) {
  const out = []; let rows = [];
  const flush = () => { if (rows.length) out.push(h('table', { class: 'tableau' }, rows.map((r, i) => h('tr', { class: i && i === rows.length - 1 ? 'zrow' : '' }, r.map((c) => h(i ? 'td' : 'th', { class: c.startsWith('**') ? 'pivot' : '' }, tx(c.replace(/\*\*/g, ''), true))))))); rows = []; };
  for (const l of s.split('\n')) if (/^\|.*\|$/.test(l)) rows.push(l.slice(1, -1).split('|').map((c) => c.trim())); else { flush(); if (l || out.length) out.push(h('div', {}, l ? bold(l) : ' ')); }
  flush(); return out;
}

/* ---------- a lesson in plain words ---------- */
export const trick = (x) => h('p', { class: 'step-why trick' }, icon('bulb', 22), h('span', {}, h('b', {}, 'Merksatz: '), bold(x)));
export function lessonView(l) {
  return h('section', { class: 'card lesson' },
    h('h2', {}, 'Worum geht es?'), h('p', {}, bold(l.about)),
    h('div', { class: 'inexam' }, h('div', {}, h('b', {}, 'Du bekommst'), h('span', {}, bold(l.get))), h('div', {}, h('b', {}, 'Du gibst ab'), h('span', {}, bold(l.give)))),
    l.words ? [h('h2', {}, 'Diese Wörter musst du kennen'), h('dl', { class: 'words' }, l.words.map(([a, b]) => [h('dt', {}, tx(a)), h('dd', {}, bold(b))]))] : null,
    h('h2', {}, 'So gehst du vor'), h('ol', { class: 'how' }, l.steps.map((x) => h('li', {}, bold(x)))),
    l.example ? [h('h2', {}, 'Mini-Beispiel'), h('div', { class: 'paper q' }, example(l.example))] : null,
    l.trick ? trick(l.trick) : null,
    l.mistakes ? [h('h2', {}, 'Hier gehen Punkte verloren'), h('ul', { class: 'how' }, l.mistakes.map((x) => h('li', {}, bold(x))))] : null);
}
/** Short reminder next to a task. */
export const peek = (steps, onOpen) => steps?.length ? h('details', { class: 'peek', ontoggle: (e) => e.target.open && onOpen?.() }, h('summary', {}, icon('bulb', 21), 'Kurz nachsehen: So gehst du vor'), h('ol', { class: 'how' }, steps.map((x) => h('li', {}, bold(x))))) : null;

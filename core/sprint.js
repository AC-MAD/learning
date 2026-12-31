/**
 * Endspurt: the short way through a subject. Only the topics from SPRINT, one page of notes each, then one exam task.
 * It uses the same progress as the full path, so a topic proved here is done there as well.
 */
import { h } from './ui.js';
import { icon, subjectIcon, ring } from './icons.js';
import { station, stateOf, progress, knowButton, knowNote } from './journey.js';
import { figure } from './figs.js';
import { SPRINT } from './topics.js';

const de = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
/** One honest line per subject: what the cut is based on and where it can go wrong. */
const RISK = {
  bwl: 'Alles andere kommt auf dein A5-Blatt. Der Vorschlag dafür ist schon fertig.',
  marketing: 'Dr. Khans Klausur kennt noch niemand. Die Auswahl folgt seinen Folien und den Themen, die früher am häufigsten kamen. Sicher ist sie nicht.',
  logistik: 'Prof. Gissel fragt gern von allem etwas. In diesem Fach ist Weglassen am riskantesten.',
  rechner: 'Virtueller Speicher und Deadlock fehlen hier. Sie kamen nur in den älteren Klausuren.',
  winfo: 'ER-Diagramm, Tabellen und EPK bringen zusammen die Hälfte der Punkte. Fang damit an.',
  mathe: 'Die Auswahl folgt der Klausur vom letzten Winter. Ältere Klausuren hatten andere Aufgaben. Kommt so eine wieder, reicht der Endspurt nicht.',
};

/** Switch between the full path and the short one, on top of the start page. */
export const waySwitch = (sprint, set) => h('div', { class: 'seg way-sw', role: 'group', 'aria-label': 'Lernweg' }, [[false, 'book', 'Ganzer Weg'], [true, 'flag', 'Endspurt']].map(([v, pic, l]) => h('button', { type: 'button', class: v === sprint ? 'on' : '', 'aria-pressed': String(v === sprint), onclick: () => v !== sprint && set(v) }, icon(pic, 20), l)));

/** Next topic of the short way: first the one from the study plan, then what is open, then what is due again. */
export function nextSprint(types, store, examDate, subject, first) {
  const list = SPRINT[subject].map((id) => types.find((t) => t.id === id)).map((t) => ({ t, p: progress(store, t.id, examDate) }));
  return { list, n: list.find((x) => x.t.id === first && !x.p.solo) || list.find((x) => !x.p.solo) || list.find((x) => x.p.due) || null };
}

/** Start page of the short way. cover: result of sprintCover, empty when no old exam fits. */
export function sprintView({ first, types, store, examDate, subject, totalPts, cover, open, go, tools, warm, know }) {
  const { list, n } = nextSprint(types, store, examDate, subject, first), done = list.filter((x) => x.p.solo).length, left = types.length - list.length, again = n?.p.solo;
  const big = (label, fn) => h('button', { class: 'btn primary big', type: 'button', onclick: fn }, label, icon('right', 22, 2.4));
  return h('div', { class: 'home sprint' },
    h('section', { class: 'card hero next' }, h('div', { class: 'hero-pic', 'aria-hidden': 'true' }, subjectIcon(subject, 210, 1.5)), n
      ? [h('div', { class: 'eyebrow' }, again ? 'Kurz wiederholen' : `Thema ${done + 1} von ${list.length}`), h('h2', {}, n.t.title), h('p', {}, again ? 'Das hast du schon geschafft. Eine neue Aufgabe hält es fest.' : 'Kurz erklären lassen, dann eine Klausuraufgabe. Ab 80 % ist das Thema geschafft.'), h('div', { class: 'row' }, big(again ? 'Aufgabe lösen' : 'Los geht’s', () => open(n.t.id, again)))]
      : [h('div', { class: 'eyebrow' }, 'Endspurt geschafft'), h('h2', {}, 'Jetzt eine Probeklausur'), h('p', {}, 'Sie zeigt dir, ob es wirklich reicht. Danach nur noch die Themen, bei denen Punkte fehlen.'), h('div', { class: 'row' }, big('Zur Probeklausur', () => go('mock/next')))]),
    h('aside', { class: 'side' },
      h('section', { class: 'card sum' }, h('div', { class: 'ring-w' }, ring(done / list.length, 76, 9), h('span', {}, `${done}/${list.length}`)), h('div', {}, h('b', {}, `${done} von ${list.length} Themen geschafft`), h('p', { class: 'hint' }, 'Zählt auch im ganzen Weg.'))),
      warm,
      tools?.length ? h('nav', { class: 'tools', 'aria-label': 'Üben und nachsehen' }, tools) : null,
      h('section', { class: 'card cover-s' }, h('h2', {}, 'Reicht das für eine 2,5?'), cover.length ? [h('p', {}, 'So viele Punkte hätten nur diese Themen gebracht:'), figure({ k: 'bars', max: 100, n: cover.map(([y, a, b]) => [y, (a / b) * 100, `${de(a)} von ${de(b)}`, a / b >= 0.75 ? 'g' : a / b >= 0.5 ? 'o' : 'r']) }), h('p', { class: 'hint' }, 'Eine 2,5 braucht meist etwa 75 % der Punkte. Der Notenschlüssel deiner Hochschule kann abweichen.')] : null, h('p', { class: 'note' }, RISK[subject]))),
    h('section', { class: 'way' }, h('div', { class: 'way-h' }, h('h2', { id: 'themen' }, 'Nur das hier')),
      h('p', { class: 'hint' }, `${list.length} Themen, das Wichtigste zuerst. ${left} weitere fehlen mit Absicht: Kommt eins davon dran, verlierst du dort Punkte.`), know ? knowNote(list.map((x) => x.p)) : null,
      h('section', { class: 'path' }, h('ol', {}, list.map(({ t, p }, i) => { const [st, word] = stateOf(p), now = n?.t.id === t.id;
        return h('li', { class: know ? 'has-skip' : null }, h('button', { class: `topic is-${st}${now ? ' now' : ''}`, type: 'button', 'aria-current': now ? 'step' : null, onclick: () => open(t.id) }, station(p, i + 1), h('span', { class: 'tt' }, h('b', {}, t.title), h('span', { class: 'hint' }, `${t.ev.text} · etwa ${de(t.examPts)} von ${totalPts} P.`)), h('span', { class: 'st' }, now ? 'Jetzt' : p.solo ? word : ''), icon('next', 20, 2.2)), knowButton(t, p, know)); })))));
}

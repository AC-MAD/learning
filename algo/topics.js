/** AlgoDat start page, help and topic pages (Erklärung, Zusammen lösen, Allein lösen, Echte Klausur). */
import { h } from '../core/ui.js';
import { newSeed } from '../core/rng.js';
import { expectedPoints, computePriorities, nextDueAfter } from '../core/schedule.js';
import { evidence, homeView, helpView, topicHead, lessonView, peek, progress, markStep } from '../core/journey.js';
import { EXAM_DATE, REAL_EXAMS } from './config.js';
import { generate } from './generators.js';
import { createTaskWidget, createWorkedExample, createGuidedWidget, renderFeedback } from './widgets.js';
import { createDijkstraLesson, createDijkstraGuided } from './dijkstra-lesson.js';

export const NAMES = { dijkstra: 'Dijkstra: kürzester Weg', tree: 'Binärbaum: Begriffe und Reihenfolgen', graph: 'Graph zeichnen, Matrix und Liste', code: 'Java-Methode ergänzen', sort: 'Sortieren Schritt für Schritt', bigO: 'O-Notation mit Beweis', adt: 'Stack und Queue: Ausgabe', t23: '2-3-Baum: Einfügen', quicksort: 'QuickSort', search: 'Suchen im Feld', growth: 'Wie groß darf n sein?' };
const STEP_MODES = ['verstehen', 'gefuehrt', 'solo'];
const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: fn }, label);

/** ctx: { store, shell: () => shell, data: () => ({BLUEPRINT, LESSONS}), ensure, head, setDispose, clear } */
export function createTopicViews(ctx) {
  const { store } = ctx, sh = () => ctx.shell();
  const topics = () => { const B = ctx.data().BLUEPRINT; return B.types.map((t) => { const years = Object.entries(t.byYear || {}).filter(([, p]) => p > 0).map(([y]) => y); return { ...t, title: NAMES[t.id] || t.shortTitle, years, ev: evidence(years, B.examCount) }; }); };
  const ready = (again) => { const d = ctx.data(); if (d.BLUEPRINT && d.LESSONS) return true; sh().setPage(ctx.head('Algorithmen und Datenstrukturen', 'Lädt …')); ctx.ensure().then(again).catch((e) => sh().setPage(ctx.head('Fehler', e.message))); return false; };

  function home() {
    if (!ready(home)) return;
    const n = Math.round((new Date('2026-12-22T00:00') - new Date().setHours(0, 0, 0, 0)) / 864e5), exp = expectedPoints(ctx.data().BLUEPRINT, store.state, EXAM_DATE, Date.now()), last = store.state.mocks.at(-1);
    const go = (r, label) => btn(label, () => sh().navigate(r));
    sh().setPage(ctx.head('Algorithmen und Datenstrukturen', `${n > 1 ? `Noch ${n} Tage` : n === 1 ? 'Morgen' : n === 0 ? 'Heute' : 'Geschrieben'} · Dienstag, 22. Dezember · 60 Minuten · 60 Punkte`),
      homeView({ types: topics(), store, examDate: EXAM_DATE, totalPts: 60, open: (id, step = 0) => sh().navigate(`loop/${id}/${STEP_MODES[step]}`), go: (r) => sh().navigate(r),
        pathNote: 'Von oben nach unten lernen. Die ersten sechs Themen sind zusammen eine ganze Klausur.',
        extra: h('section', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Mehr üben'),
          h('p', {}, exp.hasData ? `Geschätzt schaffst du gerade etwa ${exp.expected} von ${exp.max} Punkten.` : 'Sobald du Aufgaben allein gelöst hast, steht hier eine Schätzung deiner Punkte.', last ? ` Letzte Probeklausur: ${last.got} von ${last.max || 60}.` : ''),
          h('div', { class: 'row' }, go('mock', 'Probeklausur'), go('loop/mixed/gemischt', 'Gemischte Aufgabe'), go('weak', 'Meine Fehler')), h('p', {}, h('a', { href: '../' }, 'Zu allen Fächern'))) }));
  }

  function help() {
    sh().setPage(helpView({ sure: 'Das weiß vorher niemand. In den fünf alten Klausuren und Protokollen seit 2020 kamen aber fast immer dieselben sechs Aufgaben. Bei jedem Thema steht, wie oft es vorkam.',
      places: [['#home', 'Start', 'Dein nächster Schritt und alle Themen.'], ['#home', 'Thema antippen', 'Erklärung, gemeinsames Lösen, eigene Aufgaben und die echte Klausuraufgabe dazu.'], ['#mock', 'Probeklausur', '60 Minuten mit Uhr: eine alte Klausur oder neue Zahlen.'], ['#proto', 'Alte Klausuren', 'Alle Aufgaben seit 2020 mit Lösung.'], ['#cheat', 'Merkblatt', 'Alles Wichtige auf einer Seite, zum Drucken.'], ['#weak', 'Meine Fehler', 'Themen, bei denen du zuletzt Punkte verloren hast.']],
      start: 'Lerne zuerst Dijkstra (20 Punkte), dann Binärbaum (10), Graph (10) und Sortieren (6). Das sind 46 von 60 Punkten mit festen Rezepten. Danach Java und O-Notation.', theme: () => sh().cycleTheme() }));
  }

  function mixedType() {
    const pr = computePriorities(ctx.data().BLUEPRINT, store.state, EXAM_DATE, Date.now()), due = pr.filter((p) => p.due), pool = due.length ? due.slice(0, 4) : pr.slice(0, 5);
    return pool[Math.floor(Math.random() * pool.length)]?.id || 'dijkstra';
  }

  function topic(param) {
    if (!ready(() => topic(param))) return;
    const [rt, rm] = (param || '').split('/'); if (!rt) return void sh().navigate('home');
    const mixed = rt === 'mixed' || rm === 'gemischt', id = mixed ? mixedType() : rt, t = topics().find((x) => x.id === id); if (!t) return void sh().navigate('home');
    const mode = mixed ? 'gemischt' : [...STEP_MODES, 'diagnose'].includes(rm) ? rm : 'verstehen', lesson = ctx.data().LESSONS[id] || {}, go = (m) => sh().navigate(`loop/${id}/${m}`);
    const real = [...REAL_EXAMS.ws2526.tasks.map((x) => [x, 'WS 2025/26']), ...REAL_EXAMS.ws2425.tasks.map((x) => [x, 'WS 2024/25'])].find(([x]) => x.typeId === id);
    const inst = generate(id, newSeed(), mode === 'diagnose' && real ? { ...real[0].spec, pts: real[0].pts } : {});
    const tabs = [['verstehen', 'Erklärung'], ['gefuehrt', 'Zusammen lösen'], ['solo', 'Allein lösen'], ...(real ? [['diagnose', 'Echte Klausur']] : [])];
    const page = (...body) => sh().setPage(mixed ? [h('p', { class: 'back' }, h('a', { href: '#home' }, '← Alle Themen')), h('h1', {}, 'Gemischte Aufgabe'), h('p', { class: 'lead' }, 'Erkennst du selbst, welches Verfahren passt?')]
      : topicHead({ t, p: progress(store, id, EXAM_DATE), totalPts: 60, mode, tabs, go, source: lesson.source }), ...body);
    ctx.clear();

    if (mode === 'verstehen') {
      const next = () => { markStep(store, id, 'v'); go('gefuehrt'); };
      if (id === 'dijkstra') { page(createDijkstraLesson({ onDone: next }).el); return ctx.clear; }
      const w = createWorkedExample(inst); ctx.setDispose(w.dispose);
      page(lesson.about ? lessonView(lesson) : null, h('section', { class: 'card lesson' }, h('h2', {}, 'Beispiel zum Durchklicken'), h('p', { class: 'hint' }, 'Überlege bei jedem Schritt kurz selbst, was kommt. Dann auf „Weiter“.'), w.el, h('div', { class: 'row' }, btn('Anderes Beispiel', () => topic(param), 'ghost'))),
        h('div', { class: 'row' }, btn('Verstanden, zusammen lösen', next, 'primary big')));
      return ctx.clear;
    }
    if (mode === 'gefuehrt') {
      if (id === 'dijkstra') {
        const w = createDijkstraGuided(inst, { onDone: (what) => { if (what === 'finished') markStep(store, id, 'g'); else if (what === 'solo') go('solo'); else topic(param); } });
        page(w.el, h('div', { class: 'row' }, btn('Erklärung noch einmal ansehen', () => go('verstehen'), 'ghost'))); return ctx.clear;
      }
      const w = createGuidedWidget(inst); ctx.setDispose(w.dispose);
      page(peek(lesson.steps), w.el, h('div', { class: 'row' }, btn('Fertig, jetzt allein lösen', () => { markStep(store, id, 'g'); go('solo'); }, 'primary'), btn('Andere Aufgabe', () => topic(param)), btn('Erklärung ansehen', () => go('verstehen'), 'ghost')));
      return ctx.clear;
    }

    const w = createTaskWidget(inst), out = h('div'); ctx.setDispose(w.dispose); let graded = false;
    const again = btn(mode === 'diagnose' ? 'Ähnliche Aufgabe mit neuen Zahlen' : 'Nächste Aufgabe', () => mode === 'diagnose' ? go('solo') : topic(param));
    const solution = () => [h('h2', {}, 'So sieht die Lösung aus'), w.solution()];
    const look = btn('Lösung zeigen', () => { graded = true; check.remove(); look.remove(); again.classList.add('primary'); out.replaceChildren(h('p', { class: 'hint' }, 'Zählt nicht als gelöst. Versuch danach eine neue Aufgabe.'), ...solution(), h('div', { class: 'row' }, again)); }, 'ghost');
    const check = btn('Prüfen', () => {
      const res = w.grade(), good = res.max > 0 ? res.got >= res.max * 0.8 : res.ok;
      if (!graded) { graded = true; const passed = store.recordAttempt({ type: id, mode: mixed ? 'mixed' : mode === 'diagnose' ? 'mock' : mode, seed: mode === 'diagnose' ? 'exam:' + id : inst.seed, got: res.got, max: res.max, ok: good, firstError: res.firstError }); store.setNextDue(id, nextDueAfter(store.state.mastery[id]?.intervalIdx || 0, passed, EXAM_DATE)); }
      check.remove(); look.remove(); again.classList.add('primary');
      out.replaceChildren(renderFeedback(res), ...solution(), h('div', { class: 'row' }, again, good ? null : btn('Erklärung noch einmal ansehen', () => go('verstehen')))); out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 'primary');
    page(h('section', { class: 'card' }, mode === 'diagnose' && real ? h('p', { class: 'hint' }, `Diese Aufgabe kam in der Klausur ${real[1]} und brachte ${real[0].pts} Punkte.`) : null, mixed ? null : peek(lesson.steps), w.el, h('div', { class: 'row' }, check, look)), out);
    return ctx.clear;
  }
  return { home, help, topic };
}

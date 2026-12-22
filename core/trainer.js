/** Data-driven exam trainer: one engine for every subject folder (body[data-subject]). */
import { h, sv, originBadge, rubricSelfMark } from './ui.js';
import { createStore } from './store.js';
import { createShell } from './shell.js';
import { createPad } from './pad.js';
import { newSeed } from './rng.js';
import { expectedPoints, computePriorities, masteryProgress, nextDueAfter } from './schedule.js';
import { SUBJECTS, daysLeft } from './subjects.js';
import { GENS } from './gens.js';
import { gradeTask, checkField, showAnswer, rubricOf } from './answer.js';
import { loadData } from './vault.js';
import { attachSync } from './sync.js';
import { SKILLS, skillState, errorsPage, warmCard, whyChips } from './errors.js';
import { PAPER, paperLink, examLink } from './paper-url.js';
import { figure as picture } from './figs.js';
import { player, toScreens, fromLesson, recall, roundView, introScreens, known, EN } from './walk.js';
import { flagged, GROUPS, homeView, helpView, topicHead, lessonView, peek, progress, markStep } from './journey.js';

const S = SUBJECTS.find((s) => s.id === document.body.dataset.subject);
const store = createStore(S.key);
const gens = GENS[S.id] || {}, MA = S.id === 'mathe';
const r1 = (x) => Math.round(x * 10) / 10;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const de = (x) => String(r1(x)).replace('.', ',');
let D, BP, app, lastMixed;

/* ---------- text rendering: bold, tables, code-like figures ---------- */
const inline = (s) => String(s).split(/(\*\*[^*]+\*\*)/).map((t) => t.startsWith('**') && t.length > 4 ? h('b', {}, t.slice(2, -2)) : t);
function text(v) {
  if (v == null || v === '') return null;
  if (Array.isArray(v)) return h('ol', {}, v.map((x) => h('li', { class: 'q' }, typeof x === 'object' ? text(x) : inline(x))));
  if (typeof v === 'object') return h('div', {}, Object.entries(v).map(([k, x]) => h('div', {}, h('b', {}, k + ': '), typeof x === 'object' ? text(x) : inline(x))));
  const out = []; let buf = [], tab = [];
  const flush = () => { if (buf.length) out.push(h('div', { class: 'q' }, inline(buf.join('\n').trim()))); buf = []; };
  const flushT = () => {
    if (!tab.length) return;
    const rows = tab.filter((l) => !/^\|[\s:|-]+\|?$/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
    out.push(h('div', { class: 'tbl-scroll' }, h('table', {}, rows.map((r, i) => h('tr', {}, r.map((c) => h(i ? 'td' : 'th', {}, inline(c))))))));
    tab = [];
  };
  for (const l of String(v).split('\n')) { if (/^\s*\|.*\|/.test(l)) { flush(); tab.push(l.trim()); } else { flushT(); buf.push(l); } }
  flushT(); flush();
  return out.length === 1 ? out[0] : h('div', {}, out);
}
const figure = (v) => v ? (typeof v === 'string' && !v.includes('\n') ? h('p', { class: 'hint' }, v) : h('pre', {}, typeof v === 'string' ? v : JSON.stringify(v, null, 2))) : null;
const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: fn }, label);
const srcText = (it) => [it.year, it.task != null ? `Aufgabe ${it.task}${it.sub || ''}` : ''].filter(Boolean).join(' · ');
const keyNote = (it) => it.keyBy && it.keyBy !== 'professor' && it.keyBy !== 'official' ? h('p', { class: 'hint' }, 'Musterlösung vom Trainer erstellt, nicht vom Dozenten.') : null;

/* ---------- data helpers ---------- */
const typeOf = (id) => BP.types.find((t) => t.id === id);
const itemsOf = (id) => D.protocol.filter((p) => p.type === id);
const ptsOf = (it) => Number(it.points) > 0 ? Number(it.points) : Math.max(2, Math.round((typeOf(it.type)?.examPts || 4) / Math.max(1, D.protocol.filter((p) => p.type === it.type && p.year === it.year).length)));
const cardsOf = (t) => D.knowledge.filter((k) => (k.types || []).includes(t.id));
const minutesFor = (p) => Math.max(1, Math.round((p * S.minutes) / S.points));
const attempt = (type, mode, seed, got, max, firstError) => {
  store.recordAttempt({ type, mode, seed, got, max, ok: got >= max * 0.8, firstError });
  store.setNextDue(type, nextDueAfter(store.state.mastery[type].intervalIdx, got >= max * 0.8, S.date));
};

/* ---------- widgets ---------- */
function genWidget(task, pts = task.points) {
  const inputs = {}, marks = {};
  const el = h('div', {}, h('div', { class: 'q' }, inline(task.prompt)),
    task.table ? h('div', { class: 'tbl-scroll' }, h('table', {}, h('tr', {}, task.table.head.map((c) => h('th', {}, c))), task.table.rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, c)))))) : null,
    h('div', { class: 'fields' }, task.fields.map((f) => {
      const id = `f-${f.id}-${task.seed}`;
      inputs[f.id] = f.kind === 'choice'
        ? h('select', { class: 't', id }, h('option', { value: '' }, '–'), f.options.map((o) => h('option', { value: o }, o)))
        : h('input', { class: 't', id, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', inputmode: f.kind === 'bits' || f.kind === 'bitsExact' ? 'numeric' : 'text', placeholder: f.kind === 'sequence' ? 'mit Leerzeichen trennen' : f.kind === 'numSet' ? 'Werte mit ; trennen' : '' });
      marks[f.id] = h('div', { class: 'small-line', 'aria-live': 'polite' });
      return h('div', { class: 'field' }, h('label', { for: id }, f.label), inputs[f.id], marks[f.id]);
    })));
  return { el, auto: true, pts,
    grade() {
      const raws = Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])), g = gradeTask(task, raws, pts);
      task.fields.forEach((f, i) => { inputs[f.id].classList.add(g.ok[i] ? 'ok' : 'no'); inputs[f.id].disabled = true; marks[f.id].replaceChildren(g.ok[i] ? h('span', { class: 'ok-t' }, 'richtig') : h('span', { class: 'no-t mono' }, 'richtig wäre: ' + showAnswer(f))); });
      return { ...g, firstError: g.first?.label || null };
    },
    solution: () => h('div', { class: 'sol' }, stepList(task.steps), task.trap ? h('p', { class: 'fb-misc' }, 'Typischer Fehler: ' + task.trap) : null) };
}
const stepList = (steps) => h('ol', { class: 'steps' }, (steps || []).map((s) => h('li', {}, typeof s === 'string' ? h('div', { class: 'q' }, inline(s)) : [h('div', { class: 'q mono' }, s.do), s.tab ? tabView(s.tab) : null, s.plot ? plotView(s.plot) : null, s.why ? h('div', { class: 'step-why' }, s.why) : null])));
/** Sketch: axes, curve, dashed asymptotes and named points. */
const plotView = (p) => {
  const [x0, x1, y0, y1] = p.box, W = 320, T = 210, X = (x) => 10 + (x - x0) / (x1 - x0) * (W - 20), Y = (y) => T - 10 - (y - y0) / (y1 - y0) * (T - 20), q = (v) => Math.round(v * 10) / 10;
  let path = '', up = true; for (const pt of p.pts) { if (!pt) { up = true; continue; } path += (up ? 'M' : 'L') + q(X(pt[0])) + ' ' + q(Y(pt[1])); up = false; }
  const line = (a, b, c, e, cls) => sv('line', { x1: q(a), y1: q(b), x2: q(c), y2: q(e), class: cls }), kids = [];
  if (y0 <= 0 && y1 >= 0) kids.push(line(10, Y(0), W - 10, Y(0), 'ax')); if (x0 <= 0 && x1 >= 0) kids.push(line(X(0), 10, X(0), T - 10, 'ax'));
  if (p.asym) kids.push(line(10, Y(p.asym), W - 10, Y(p.asym), 'as')); for (const v of p.poles || []) kids.push(line(X(v), 10, X(v), T - 10, 'as'));
  kids.push(sv('path', { d: path, class: 'cv' })); for (const [n, x, y] of p.marks) { const down = Y(y) < 30; kids.push(sv('circle', { cx: q(X(x)), cy: q(Y(y)), r: 4, class: 'pt' }), sv('text', { x: q(Math.min(W - 40, X(x) + 7)), y: q(Y(y) + (down ? 18 : -8)) }, n)); }
  return sv('svg', { viewBox: `0 0 ${W} ${T}`, class: 'sketch', role: 'img', 'aria-label': 'Skizze der Funktion mit ' + p.marks.map((m) => m[0]).join(', ') }, ...kids);
};
const tabView = (t) => h('div', { class: 'tbl-scroll' }, h('table', { class: 'tableau' }, h('tr', {}, t.head.map((c) => h('th', {}, c))), t.rows.map((r, i) => h('tr', { class: i === t.rows.length - 1 ? 'zrow' : '' }, r.map((c, j) => h('td', { class: t.mark && t.mark[0] === i && t.mark[1] === j ? 'pivot' : '' }, c))))));

function openWidget(it, pts = ptsOf(it)) {
  const ta = h('textarea', { placeholder: S.lang === 'en' ? 'Write your answer in English, as in the exam …' : 'Antwort wie in der Klausur ausformulieren …', 'aria-label': 'Deine Antwort' });
  const pad = createPad({ collapsed: true, height: 300 });
  let rub = null;
  return { el: h('div', {}, text(it.prompt), it.figure && it.kind !== 'derived' && !/diagram|→|--/.test(String(typeof it.figure === 'string' ? it.figure : '')) ? figure(it.figure) : null, ta, pad.el), auto: false, pts,
    answered: () => ta.value.trim().length > 0 || pad.hasInk(), typed: () => ta.value.trim(),
    solution: () => ((ta.readOnly = true), h('div', { class: 'sol' }, h('h3', {}, 'Musterlösung'), text(it.solution), it.draw ? picture(it.draw) : it.figure ? figure(it.figure) : null, it.steps?.length ? h('details', {}, h('summary', {}, 'Lösungsweg'), stepList(it.steps)) : null, keyNote(it))),
    rubric(onChange) { rub = rubricSelfMark(rubricOf(it, pts), onChange); return rub.el; },
    score: () => rub ? Math.min(pts, r1(rub.getScore().got)) : 0 };
}

/* ---------- one task with check, feedback and next ---------- */
function newTask(typeId, mode, avoid) {
  const g = gens[typeId], old = realItems(typeId), its = mode === 'original' && old.length ? old : itemsOf(typeId);
  if (g && (mode !== 'original')) { const seed = newSeed(); const t = pick(g)(seed); return { w: genWidget(t), seed: `${t.type}:${seed}`, badge: originBadge('derived', t.seenIn?.length ? `Neue Zahlen, Aufgabentyp aus ${t.seenIn.join(', ')}` : 'Neue Zahlen, Thema der Übungsblätter dieses Jahres'), t }; }
  if (!its.length) return null;
  const seen = (it) => store.state.attempts.filter((a) => a.seed === it.id).length;
  const pool = its.filter((i) => i.id !== avoid), min = Math.min(...(pool.length ? pool : its).map(seen));
  const it = pick((pool.length ? pool : its).filter((i) => seen(i) === min));
  return { w: openWidget(it), seed: it.id, badge: originBadge(it.origin, srcText(it)), it };
}
function taskCard(typeId, mode, avoid, onNext, hide) {
  const t = newTask(typeId, mode, avoid);
  if (!t) return h('div', { class: 'card' }, 'Zu diesem Typ gibt es noch keine Aufgabe.');
  const out = h('div', {}), started = Date.now(); let helped = false;
  const done = (got, first) => {
    attempt(typeId, helped ? 'help' : 'solo', t.seed, got, t.w.pts, first);
    const min = (Date.now() - started) / 6e4, target = minutesFor(t.w.pts);
    return h('p', { class: min > target * 1.15 ? 'or-t' : 'hint' }, helped ? 'Mit Hilfe gelöst. Jetzt eine ohne. ' : '', `Zeit: ${de(min)} min, in der Klausur hast du dafür etwa ${target} min.`);
  };
  const check = btn('Prüfen', () => {
    check.remove();
    if (t.w.auto) {
      const g = t.w.grade();
      out.append(h('div', { class: 'fb-box ' + (g.got === g.max ? 'ok' : 'bad') }, h('b', {}, `${de(g.got)} / ${de(g.max)} Punkte`), g.first ? h('p', { class: 'fb-first' }, 'Erster Fehler bei: ' + g.first.label) : null), done(g.got, g.firstError), t.w.solution(), h('div', { class: 'row' }, btn('Nächste Aufgabe', onNext, 'primary'), g.got < g.max * 0.8 ? btn('Erklärung ansehen', () => toTopic(typeId)) : null), MA && g.got < g.max ? whyChips(store, typeId, (id) => app.navigate('errors/' + id)) : null);
    } else {
      const save = btn('Punkte speichern', () => { save.remove(); const got = t.w.score(); out.append(done(got, null), h('div', { class: 'row' }, btn('Nächste Aufgabe', onNext, 'primary'), got < t.w.pts * 0.8 ? btn('Erklärung ansehen', () => toTopic(typeId)) : null)); }, 'primary');
      out.append(t.w.solution(), h('p', { class: 'hint' }, 'Steht der Punkt wirklich da? Im Zweifel nicht abhaken.'), t.w.rubric(), h('div', { class: 'row' }, save));
    }
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 'primary');
  return h('section', { class: 'card' }, h('div', { class: 'mock-card-head' }, t.badge, h('span', { class: 'hint' }, `${de(t.w.pts)} P. · Zielzeit ${minutesFor(t.w.pts)} min`)), hide ? null : peek(D.learn?.walk?.[typeId]?.r || D.lessons?.[typeId]?.steps, () => { helped = true; }), t.w.el, h('div', { class: 'row' }, check, PAPER && t.t && !['termsTrueFalse', 'integralChoice'].includes(t.t.type) ? h('a', { class: 'btn', href: paperLink(S.id, t.t), target: '_blank', rel: 'noopener' }, 'Auf Papier lösen, Foto prüfen') : null, PAPER && t.it ? examButton(t.w, t.it) : null), out);
}
/** Opens the checker with this task; a typed answer travels along in the clipboard, never in the address. */
function examButton(w, it) {
  const say = h('span', { class: 'hint', 'aria-live': 'polite' });
  return [h('a', { class: 'btn', href: examLink(S.id, it.id), target: '_blank', rel: 'noopener', onclick: () => { const t = w.typed?.(); if (t) navigator.clipboard?.writeText(t).then(() => { say.textContent = 'Deine Antwort ist kopiert. Füge sie im Blatt-Prüfer ein.'; }, () => {}); } }, 'Von Claude prüfen lassen'), say];
}

/* ---------- pages ---------- */
const head = (title, lead) => [h('div', { class: 'page-head' }, h('h1', {}, title)), lead ? h('p', { class: 'lead' }, lead) : null];
const dueCards = () => { const now = Date.now(); return D.knowledge.flatMap((k) => (k.questions || []).map((q, i) => ({ k, q, id: `card:${k.id}:${i}` }))).filter((c) => (store.state.mastery[c.id]?.nextDue || 0) <= now); };

/** Title without the parts in brackets, also nested ones. */
const shortTitle = (s) => { let t = s, o; do { o = t; t = t.replace(/\s*\([^()]*\)/g, ''); } while (t !== o); return t.replace(/[\s,;:]+$/, '').trim() || s; };
const topics = () => BP.types.map((t) => ({ ...t, title: shortTitle(t.title), ev: flagged(t, BP.examCount) }));
const MODES = [['verstehen', 'Erklärung'], ['gefuehrt', 'Zusammen lösen'], ['solo', 'Allein lösen'], ['original', 'Echte Klausur']];
const toTopic = (id, step = 0) => app.navigate(`train/${encodeURIComponent(id)}/${MODES[step][0]}`);
const realItems = (id) => itemsOf(id).filter((i) => i.origin !== 'derived');

function home() {
  const n = daysLeft(S.date), ep = expectedPoints(BP, store.state, S.date), est = Math.min(S.points, ep.byType.reduce((s, t) => s + t.examPts * Math.min(1, t.freq / BP.examCount) * t.confidence / 100, 0) * S.points / BP.rawSum), due = dueCards().length, go = (r, label) => btn(label, () => app.navigate(r)), last = store.state.mocks.at(-1);
  app.setPage(head(S.name, `${n > 1 ? `Noch ${n} Tage` : n === 1 ? 'Morgen' : n === 0 ? 'Heute' : 'Geschrieben'} · ${new Date(S.date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })} · ${S.minutes} Minuten · ${S.points} Punkte`),
    homeView({ types: topics(), store, examDate: S.date, totalPts: S.points, open: toTopic, go: (r) => app.navigate(r), note: D.learn?.intro ? null : S.note, intro: D.learn?.intro?.title, chapters: D.learn?.chapters, order: store.state.settings.order || (S.id === 'logistik' ? 'kapitel' : 'wichtig'), setOrder: (o) => { const y = scrollY; store.setSetting('order', o); home(); scrollTo(0, y); }, knownOf: (ids) => known(D.learn, store, ids), warm: MA ? warmCard(store, (id) => app.navigate(id ? 'errors/' + id : 'errors')) : null, groups: MA ? [[GROUPS[0][0], 'Kam fast in jeder alten Klausur oder ist die Grundlage dafür.'], GROUPS[1], ['Auch lernen', 'Steht auf den Übungsblättern dieses Jahres. Bei AlgoDat kamen genau solche Themen dran.'], ['Zum Schluss', 'Kam früher vor, steht aber nicht mehr im Skript.']] : S.id === 'marketing' ? [[GROUPS[0][0], 'Eigene Folien von Dr. Khan, und auch früher oft gefragt.'], ['Genauso wichtig', 'Eigene Folien von Dr. Khan. Der frühere Dozent hat es kaum gefragt, das sagt über seine Klausur nichts.'], GROUPS[2], ['Zum Schluss', 'Dazu gibt es bisher keine Folien von Dr. Khan.']] : GROUPS,
      pathNote: S.id === 'marketing' ? 'Von oben nach unten lernen. Grundlage sind die Folien von Dr. Khan. Alte Klausuren sind nur ein Hinweis, sie stammen vom früheren Dozenten.' : null,
      extra: h('section', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Mehr üben'),
        h('p', {}, ep.hasData ? `Geschätzt schaffst du gerade etwa ${Math.round(est)} von ${S.points} Punkten.` : 'Sobald du Aufgaben allein gelöst hast, steht hier eine Schätzung deiner Punkte.', last ? ` Letzte Probeklausur: ${de(last.got)} von ${de(last.max)}.` : ''),
        h('div', { class: 'row' }, D.learn ? go('quiz', 'Schnellrunde') : null, go('mock', 'Probeklausur'), go('cards', `Karteikarten (${due})`), go('mixed', 'Gemischte Aufgaben'), PAPER ? h('a', { class: 'btn', href: PAPER, target: '_blank', rel: 'noopener' }, 'Blatt prüfen lassen') : null), h('p', {}, D.learn?.intro ? [h('a', { href: '#intro' }, 'Einführung nochmal ansehen'), ' · '] : null, h('a', { href: '../' }, 'Zu allen Fächern'))) }));
}
function help() {
  app.setPage(helpView({ theme: () => app.cycleTheme(),
    sure: S.id === 'marketing' ? 'Das weiß vorher niemand. Dr. Khan ist neu, seine Klausur kennt noch keiner. Die alten Klausuren sind vom früheren Dozenten und zeigen nur, welche Themen wichtig sind. Lerne deshalb auch die Themen weiter unten.' : `Das weiß vorher niemand. Grundlage sind ${BP.examCount} alte Klausuren und Gedächtnisprotokolle. Bei jedem Thema steht, in wie vielen davon es vorkam.`,
    places: [['#home', 'Start', 'Dein nächster Schritt und alle Themen.'], ['#home', 'Thema antippen', 'Erklärung, gemeinsames Lösen, eigene Aufgaben und echte Klausuraufgaben dazu.'], ...(D.learn ? [['#intro', 'Einführung', 'Worum es im Fach geht, wie die Klausur aussieht und wofür es Punkte gibt.'], ['#quiz', 'Schnellrunde', 'Zehn Fragen quer durch alle Kapitel, etwa drei Minuten. Falsche Fragen kommen zuerst wieder.']] : []), ['#cards', 'Karteikarten', 'Kurze Fragen zum Auswendiglernen. Was du nicht wusstest, kommt wieder.'], ['#mock', 'Probeklausur', `${S.minutes} Minuten mit Uhr: eine alte Klausur oder eine neu gemischte.`], ...(MA ? [['#errors', 'Fehlertraining', 'Zehn kurze Übungen zu den Fehlern aus deinen eigenen Rechnungen.']] : []), ...(PAPER ? [[PAPER, 'Blatt-Prüfer', 'Auf Papier lösen, Foto hochladen, Claude zeigt die erste falsche Zeile.']] : []), ['#sheet', S.sheet ? 'Spickzettel' : 'Merkblatt', S.sheet ? 'Hilft dir, dein erlaubtes A5-Blatt zu planen.' : 'Das Wichtigste auf einer Seite, zum Drucken.'], ['#mixed', 'Gemischte Aufgaben', 'Das Thema steht nicht dabei, wie in der Klausur.'], ['../', 'Alle Fächer', 'Tagesplan für alle Klausuren und Sicherung deines Lernstands.']],
    start: 'Nimm nur die Themen unter „Zuerst lernen“, jeweils alle drei Schritte. Danach eine Probeklausur und die Themen, bei denen Punkte fehlten.' }));
}
/** Long paragraphs become one point per line, so nobody has to read a wall of text. */
const points = (s) => s.replace(/\s+\((\d)\)\s+/g, '\u0000').split(/\u0000|(?<=[a-zäöüß)“"*%]{2}[.!?])(?<!\b(?:bzw|usw|etc|vgl|sog|evtl|inkl|ggf|Abb|Nr|Mio|Mrd|Std|Min|ca|Art|Dr)\.)\s+(?=[A-ZÄÖÜ„*])/).map((x) => x.trim()).filter(Boolean);
function explain(v) {
  if (typeof v !== 'string') return text(v);
  return h('div', {}, v.split(/\n{2,}/).map((p) => { const ps = !p.includes('\n') && !p.includes('|') && p.length > 300 ? points(p) : []; return ps.length > 2 ? h('div', {}, h('p', {}, inline(ps[0])), h('ul', { class: 'how' }, ps.slice(1).map((x) => h('li', {}, inline(x))))) : text(p); }));
}
function train(param) {
  if (!param) return void app.navigate('home');
  const [rawId, m] = param.split('/'), t = topics().find((x) => x.id === decodeURIComponent(rawId)), mode = m || 'verstehen';
  if (!t) return app.navigate('home');
  const body = h('div', {}), real = realItems(t.id), go = (x) => app.navigate(`train/${rawId}/${x}`);
  const next = (avoid) => { const c = taskCard(t.id, mode, avoid, () => next()); body.replaceChildren(c); window.scrollTo(0, 0); };
  const W = D.learn?.walk?.[t.id];
  if (mode === 'verstehen' && (W || D.lessons?.[t.id])) {
    const L = D.lessons?.[t.id], ks = cardsOf(t), year = (p) => parseInt(String(p.year).match(/\d{4}/)?.[0]) || 0, ask = real.slice().sort((a, b) => year(b) - year(a))[0], done = () => { markStep(store, t.id, 'v'); go('gefuehrt'); };
    const screens = [...(W ? toScreens(W) : fromLesson(L)), ask ? { h: 'So wurde das gefragt', el: () => h('div', {}, h('p', { class: 'hint' }, srcText(ask) + (ask.points ? ` · ${de(ask.points)} Punkte` : '')), h('div', { class: 'paper' }, text(ask.prompt)), h('p', {}, 'Lies nur die Aufgabe. Weißt du, womit du anfängst?')) } : null, recall(t.title, W, L)].filter(Boolean);
    body.append(h('div', { class: 'row' }, btn('Kann ich schon, gleich testen', () => go('solo'))), player({ screens, key: `${S.id}/${t.id}`, store, last: 'Verstanden, zusammen lösen', onFinish: done, L: S.lang === 'en' ? EN : undefined }), h('h2', {}, 'Zum Nachlesen'), L ? h('details', { class: 'more' }, h('summary', {}, 'Alles auf einer Seite'), lessonView(L)) : W ? h('details', { class: 'more' }, h('summary', {}, 'Merkzettel zu diesem Thema'), h('section', { class: 'card lesson' }, h('ol', { class: 'how' }, W.r.map((x) => h('li', {}, inline(x)))), h('p', { class: 'step-why' }, h('b', {}, 'Merksatz: '), inline(W.m)))) : null, ...ks.map((k) => h('details', { class: 'more' }, h('summary', {}, 'Mehr dazu: ' + k.title), knowledgeCard(k))));
  } else if (mode === 'verstehen') {
    const ks = cardsOf(t), ask = real.slice().sort((a, b) => (parseInt(String(b.year).match(/\d{4}/)?.[0]) || 0) - (parseInt(String(a.year).match(/\d{4}/)?.[0]) || 0))[0];
    if (ask) body.append(h('div', { class: 'asked' }, h('b', {}, `So wurde gefragt: ${srcText(ask)}`), text(ask.prompt)));
    const lesson = D.lessons?.[t.id], first = lesson ? 0 : 2; if (lesson) body.append(lessonView(lesson));
    body.append(...ks.slice(0, first).map(knowledgeCard), ...ks.slice(first).map((k) => h('details', { class: 'more' }, h('summary', {}, 'Mehr dazu: ' + k.title), knowledgeCard(k))), ...(ks.length ? [] : [h('div', { class: 'card' }, h('p', {}, 'Für dieses Thema gibt es noch keine Erklärung. Geh direkt zu „Zusammen lösen“.'))]),
      h('div', { class: 'row' }, btn('Verstanden, zusammen lösen', () => { markStep(store, t.id, 'v'); go('gefuehrt'); }, 'primary big')));
  } else if (mode === 'gefuehrt') body.append(guided(t, rawId)); else next();
  app.setPage(topicHead({ t, p: progress(store, t.id, S.date), totalPts: S.points, mode, tabs: MODES.filter(([id]) => id !== 'original' || real.length), go, source: t.topic && t.topic !== t.id ? t.topic : '' }), body);
}
const knowledgeCard = (k) => h('section', { class: 'card lesson' }, h('h3', {}, k.title), explain(k.explain), k.example ? h('div', { class: 'step-why' }, h('b', {}, 'Beispiel: '), text(k.example)) : null, k.mnemonic ? h('p', {}, h('b', {}, 'Merksatz: '), inline(k.mnemonic)) : null, (k.pitfalls || []).map((p) => h('p', { class: 'fb-misc' }, 'Achtung: ' + p)), k.unconfirmed ? h('p', { class: 'hint' }, 'Noch nicht mit den aktuellen Folien abgeglichen.') : null);

/** Worked example: predict each step before it is shown. */
function guided(t, rawId, half = false) {
  const g = gens[t.id]; let steps, top, badge;
  if (g) { const x = pick(g)(newSeed()); steps = x.steps; const w = genWidget(x); top = w.el; if (half) return halfDone(t, rawId, x, w); top.querySelector('.fields')?.remove(); badge = originBadge('derived', 'Beispiel mit neuen Zahlen'); }
  else {
    const its = itemsOf(t.id), it = pick(its.filter((i) => i.steps?.length > 1).length ? its.filter((i) => i.steps?.length > 1) : its);
    if (!it) return h('div', { class: 'card' }, 'Noch kein Beispiel vorhanden.');
    steps = it.steps?.length > 1 ? it.steps : rubricOf(it, ptsOf(it)).map((r) => ({ do: r.label, why: `${de(r.pts)} P. im Erwartungshorizont` })).concat([{ do: '', sol: it }]);
    top = text(it.prompt); badge = originBadge(it.origin, srcText(it));
  }
  const list = h('ol', { class: 'steps' }); let i = 0;
  const box = h('div', { class: 'card' }, badge, top, h('p', { class: 'hint' }, 'Überlege bei jedem Schritt erst selbst, was kommt, und schreib es kurz auf. Dann aufdecken und vergleichen.'), list);
  const more = btn(`Schritt 1 von ${steps.length} aufdecken`, () => {
    const s = steps[i++];
    list.append(h('li', {}, typeof s === 'string' ? h('div', { class: 'q' }, inline(s)) : s.sol ? h('div', {}, h('b', {}, 'Vollständige Lösung'), text(s.sol.solution), s.sol.draw ? picture(s.sol.draw) : figure(s.sol.figure), keyNote(s.sol)) : [h('div', { class: 'q mono' }, s.do), s.tab ? tabView(s.tab) : null, s.plot ? plotView(s.plot) : null, s.why ? h('div', { class: 'step-why' }, s.why) : null]));
    if (i < steps.length) more.textContent = `Schritt ${i + 1} von ${steps.length} aufdecken`;
    else { markStep(store, t.id, 'g'); more.replaceWith(h('div', { class: 'row' }, gens[t.id] ? btn('Nächste: den Schluss machst du', () => box.replaceWith(guided(t, rawId, true)), 'primary') : null, btn('Jetzt allein lösen', () => app.navigate(`train/${rawId}/solo`), gens[t.id] ? '' : 'primary'), btn('Noch ein Beispiel', () => box.replaceWith(guided(t, rawId))))); }
  }, 'primary');
  box.append(h('div', { class: 'row' }, more));
  return box;
}

/** Quick round over everything, one chapter (k0, k1, ...) or one topic. */
function quiz(param) {
  const L = D.learn, ch = /^k(\d+)$/.exec(param || ''), all = topics(); if (!L) return void app.navigate('cards');
  const ids = ch ? L.chapters[ch[1]]?.[1] || [] : param ? [decodeURIComponent(param)] : L.chapters.flatMap((c) => c[1]), k = known(L, store, ids);
  app.setPage(h('div', { class: 'page-head' }, h('h1', {}, 'Schnellrunde')), roundView({ learn: L, store, ids, name: `${ch ? L.chapters[ch[1]]?.[0] : param ? all.find((t) => t.id === ids[0])?.title || '' : 'Quer durch alle Kapitel'} · ${k.ok} sitzen, ${k.once} einmal richtig, ${k.n - k.ok - k.once} offen`, L: S.lang === 'en' ? EN : undefined, rateCard: (c, v) => attempt(c.id, 'solo', String(Date.now()), v, 1, null),
    cards: (id) => cardsOf({ id }).flatMap((c) => (c.questions || []).map((x, i) => { const cid = `card:${c.id}:${i}`, m = store.state.mastery[cid]; return { id: cid, q: x.q ?? x.question, a: x.a ?? x.answer, seen: Boolean(m), miss: (store.state.miss[cid] || 0) > 0, due: (m?.nextDue || 0) <= Date.now() }; })), title: (id) => all.find((t) => t.id === id)?.title || id, toTopic: (id) => toTopic(id), home: () => app.navigate('home'), again: () => quiz(param) }));
}
function intro() {
  const I = D.learn?.intro; if (!I) return void app.navigate('home');
  app.setPage(h('p', { class: 'back' }, h('a', { href: '#home' }, '← Zur Übersicht')), h('h1', {}, I.title), player({ screens: introScreens(I), key: S.id + '/intro', store, last: 'Los geht’s mit dem ersten Thema', onFinish: () => { markStep(store, '_intro', 'v'); app.navigate('home'); }, L: S.lang === 'en' ? EN : undefined }));
}

/** Second round: the first half of the way is given, the learner finishes and enters the results. */
function halfDone(t, rawId, x, w) {
  const n = Math.max(1, Math.floor(x.steps.length / 2)), out = h('div', {}), box = h('div', { class: 'card' }, originBadge('derived', 'Halb gelöst, neue Zahlen'), h('p', {}, h('b', {}, 'Die erste Hälfte steht da. Den Schluss machst du.')), w.el, h('h3', {}, 'So weit ist es schon'), stepList(x.steps.slice(0, n)));
  const check = btn('Prüfen', () => { check.remove(); const g = w.grade(); out.append(h('div', { class: 'fb-box ' + (g.got === g.max ? 'ok' : 'bad') }, h('b', {}, g.got === g.max ? 'Stimmt alles.' : 'Noch nicht ganz.'), g.first ? h('p', { class: 'fb-first' }, 'Erster Fehler bei: ' + g.first.label) : null), h('h3', {}, 'Der Rest des Wegs'), stepList(x.steps.slice(n)), h('div', { class: 'row' }, btn('Jetzt allein lösen', () => app.navigate(`train/${rawId}/solo`), 'primary'), btn('Noch eine halbe', () => box.replaceWith(guided(t, rawId, true))))); }, 'primary');
  box.append(h('div', { class: 'row' }, check), out); return box;
}

function mixed() {
  const body = h('div', {});
  const next = () => {
    const all = computePriorities({ ...BP, types: BP.types.map((t) => ({ ...t, inExam: true })) }, store.state, S.date).filter((p) => gens[p.id] || itemsOf(p.id).length), won = all.filter((p) => store.state.attempts.some((a) => a.type === p.id && a.ok && a.mode !== 'help')), pr = (won.length >= 3 ? won : all.slice(0, 8)).filter((p, _, l) => l.length < 2 || p.id !== lastMixed); if (!pr.length) return;
    let x = Math.random() * pr.reduce((s, p) => s + p.score, 0); const p = pr.find((q) => (x -= q.score) <= 0) || pr[0]; lastMixed = p.id;
    body.replaceChildren(taskCard(p.id, 'solo', null, next, true)); window.scrollTo(0, 0);
  };
  app.setPage(head('Gemischte Aufgaben', 'Das Thema steht absichtlich nicht dabei. In der Klausur musst du es auch selbst erkennen.'), body); next();
}

function cards() {
  const q = dueCards().sort((a, b) => (store.state.miss[b.id] || 0) - (store.state.miss[a.id] || 0) || Math.random() - 0.5), rest = q.splice(8).length, tries = new Map(), body = h('div', {}); let n = 0;
  const next = () => {
    const c = q.shift();
    if (!c) return body.replaceChildren(h('div', { class: 'card pass' }, h('b', {}, n ? `${n} Karten geschafft.` : 'Gerade ist keine Karte fällig.'), h('p', {}, n ? 'Morgen kurz auffrischen, dann bleiben sie.' : 'Morgen kommen die nächsten.'), rest ? h('div', { class: 'row' }, btn(`Nächster Stapel (${rest} warten)`, cards, 'primary')) : null));
    const ta = h('textarea', { style: 'min-height:90px', placeholder: 'Aus dem Kopf in Stichworten …', 'aria-label': 'Antwort' }), out = h('div', {});
    const rate = (v) => { attempt(c.id, 'solo', String(Date.now()), v, 1, null); const k = (tries.get(c.id) || 0) + 1; tries.set(c.id, k); if (v < 1 && k < 3) q.splice(4, 0, c); else n++; next(); };
    const show = btn('Antwort zeigen', () => {
      show.remove();
      out.append(h('div', { class: 'sol' }, text(c.q.a ?? c.q.answer)), (c.q.rubric || []).length ? h('ul', {}, [].concat(c.q.rubric).map((r) => h('li', {}, typeof r === 'string' ? r : r.point || r.label))) : null, h('div', { class: 'row' }, h('span', { class: 'hint', style: 'flex-basis:100%' }, 'Nicht gewusst kommt gleich nochmal.'), btn('Wusste ich nicht', () => rate(0), 'bad'), btn('Teilweise', () => rate(0.5)), btn('Gewusst', () => rate(1), 'good')));
    }, 'primary');
    body.replaceChildren(h('section', { class: 'card' }, h('div', { class: 'hint' }, `${c.k.topic || c.k.title} · noch ${q.length + 1}`), h('div', { class: 'q' }, h('b', {}, inline(c.q.q ?? c.q.question))), ta, h('div', { class: 'row' }, show), out));
    ta.focus({ preventScroll: true });
  };
  app.setPage(head('Karteikarten', 'Erst aus dem Kopf antworten, dann vergleichen.'), body); next();
}

/* ---------- exam simulation with honest marking afterwards ---------- */
const groups = () => { const m = new Map(); for (const p of D.protocol) { const k = p.origin === 'derived' ? p.id : `${p.year}|${p.task}`; m.set(k, [...(m.get(k) || []), p]); } return [...m.values()]; };
/** Best of many draws, so length and points match the real exam. */
function randomExam() {
  let best = null, gap = Infinity;
  for (let i = 0; i < 80 && gap > 0.5; i++) { const x = drawExam(), g = Math.abs(x.reduce((s, p) => s + ptsOf(p), 0) - S.points); if (g < gap) { best = x; gap = g; } }
  return best;
}
function drawExam() {
  const order = BP.types.filter((t) => t.inExam).sort((a, b) => (b.freq * (0.5 + Math.random())) - (a.freq * (0.5 + Math.random()))), all = groups(), tasks = [], covered = new Set(); let sum = 0;
  for (const t of order) {
    if (covered.has(t.id) || sum >= S.points * 0.95) continue;
    const gs = all.filter((g) => g.some((p) => p.type === t.id) && !g.some((p) => covered.has(p.type)));
    const now = gs.filter((g) => !/Menon/.test(g[0].year)), g = gs.length ? pick(now.length ? now : gs) : gens[t.id] ? [{ type: t.id, points: t.examPts, gen: true }] : null; if (!g) continue;
    g.forEach((p) => { covered.add(p.type); sum += ptsOf(p); tasks.push(p); });
  }
  return tasks;
}
/** Cover sheet of one mock exam in the lecturer's style: rules, time plan, then the clock starts. */
function cover(e) {
  const items = e.items.map((x) => (x.id ? D.protocol.find((p) => p.id === x.id) : x)).filter(Boolean), sum = items.reduce((s, i) => s + ptsOf(i), 0), per = {}; items.forEach((i) => { per[i.task] = (per[i.task] || 0) + ptsOf(i); });
  app.setPage(h('p', { class: 'back' }, h('a', { href: '#mock' }, '← Alle Probeklausuren')), h('section', { class: 'card hero cover' }, h('h1', {}, `${e.title}: ${S.name}`), h('p', { class: 'lead' }, `Im Stil von ${S.who} · ${S.minutes} Minuten · ${de(sum)} Punkte. Selbst erstellt, keine echte Klausur.`),
    h('h2', {}, 'Hinweise'), h('ul', { class: 'how' }, (D.learn.cover || []).map((c) => h('li', {}, c))),
    h('h2', {}, 'Dein Zeitplan'), Object.entries(per).map(([n, p]) => h('div', { class: 'plan-row' }, h('b', {}, `Aufgabe ${n}`), h('span', { class: 'plan-info' }, `${de(p)} Punkte`), h('span', {}, `etwa ${minutesFor(p)} min`))),
    h('p', { class: 'hint' }, 'Lies zuerst alles einmal durch und fang mit der Aufgabe an, die dir am leichtesten fällt. Rechne und schreibe auf Papier, trag dann ein.'), h('div', { class: 'row' }, btn('Uhr starten', () => runExam(e.title, items, false), 'primary big'))));
}
function mock(param) {
  const pick1 = D.learn?.exams?.[Number(param) - 1]; if (pick1) return void cover(pick1);
  const years = [...new Set(D.protocol.map((p) => p.year))].sort().reverse(), hist = store.state.mocks.slice(-6).reverse();
  const E = D.learn?.exams || [], best = (t) => { const m = store.state.mocks.filter((x) => x.label === t).at(-1); return m ? `Zuletzt ${de(m.got)} von ${de(m.max)} Punkten` : 'Noch nicht geschrieben'; };
  app.setPage(head('Probeklausur', `${S.minutes} Minuten unter Klausurbedingungen: Handy weg, Papier bereit.`),
    E.length ? [h('h2', {}, `Im Stil von ${S.who}`), h('div', { class: 'grid' }, E.map((e, i) => h('button', { class: 'tile', type: 'button', onclick: () => app.navigate('mock/' + (i + 1)) }, h('b', {}, e.title), h('span', {}, e.note), h('span', { class: 'tile-meta' }, best(e.title))))), h('h2', {}, 'Neu gemischt')] : null,
    h('section', { class: 'card hero' }, h('b', {}, 'Zufallsklausur'), h('p', { class: 'hint' }, 'Aufgabentypen nach echter Häufigkeit, Rechenaufgaben mit neuen Zahlen.'), btn('Starten', () => runExam('Zufallsklausur', randomExam(), true), MA ? '' : 'primary')),
    MA ? h('section', { class: 'card hero' }, h('b', {}, 'Wie im Januar 2026'), h('p', { class: 'hint' }, 'Gleicher Aufbau mit neuen Zahlen: 40 Punkte wie im OLAT-Teil, dann drei Aufgaben zu je 20 Punkten wie auf Papier. Ob es 2027 wieder so wird, steht noch nicht fest.'), btn('Starten', () => runExam('Aufbau wie Januar 2026', REAL.map((x) => ({ gen: true, ...x })), true), 'primary')) : null,
    h('h2', {}, 'Alte Klausuren und Protokolle'), h('div', { class: 'grid' }, years.map((y) => { const its = D.protocol.filter((p) => p.year === y), p = its.reduce((s, i) => s + ptsOf(i), 0); return h('button', { class: 'tile', type: 'button', onclick: () => runExam(String(y), its, false) }, h('b', {}, y), h('span', {}, `${its.length} Teilaufgaben · ${de(p)} P.${its.some((i) => !(Number(i.points) > 0)) ? ' (Punkte teils geschätzt)' : ''}`)); })),
    hist.length ? [h('h2', {}, 'Bisher'), h('div', { class: 'card' }, hist.map((m) => h('div', { class: 'plan-row' }, h('span', {}, `${new Date(m.t).toLocaleDateString('de-DE')} · ${m.label}`), h('b', {}, `${de(m.got)} / ${de(m.max)} P.`))))] : null);
}
const REAL = [['oek_begriffe_mc', 5, 'termsTrueFalse'], ['oek_begriffe_mc', 5, 'termsTrueFalse'], ['kurvendiskussion_lücken', 12, 'gaps'], ['elastizitaet', 10, 'elasticityRange'], ['integral_unbestimmt', 4, 'integralChoice'], ['integral_unbestimmt', 4, 'integralChoice'], ['produktions_gewinnmax', 20, 'profitProduction'], ['gewinnmax_multivar', 20, 'profitPriceAds'], ['input_output', 20, 'leontief']].map(([type, points, by]) => ({ type, points, by }));
function runExam(label, items, fresh) {
  const cnt = {}, total = items.reduce((s, i) => s + ptsOf(i), 0), minutes = Math.max(10, Math.round((total * S.minutes) / S.points));
  const tasks = items.map((it) => {
    const g = gens[it.type], k = (cnt[it.type] = (cnt[it.type] ?? -1) + 1), pts = ptsOf(it);
    if (g && (it.gen || fresh)) { const seed = newSeed(), t = (g.find((x) => x.name === it.by) || g[k % g.length])(seed); return { it, pts, w: genWidget(t, pts), seed: `${t.type}:${seed}` }; }
    return { it, pts, w: openWidget(it, pts), seed: it.id };
  });
  const end = Date.now() + minutes * 6e4, timer = h('span', { class: 'timer' }); let iv, sure = 0;
  const tick = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); timer.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; timer.classList.toggle('is-urgent', s < 600); if (!s) finish(); };
  const title = (i) => { const it = tasks[i].it; return !fresh && /^\d+$/.test(String(it.task ?? '')) ? `Aufgabe ${it.task}${it.sub ? ` ${it.sub})` : ''}` : `Aufgabe ${i + 1}`; };
  const hand = btn('Abgeben', () => { if (Date.now() - sure < 5000) return finish(); sure = Date.now(); hand.textContent = 'Wirklich abgeben?'; setTimeout(() => { hand.textContent = 'Abgeben'; }, 5000); }, 'primary');
  app.setPage(h('div', { class: 'mock-bar' }, h('div', { class: 'mock-bar-left' }, h('b', {}, label), timer), h('div', { class: 'mock-nav' }, tasks.map((_, i) => h('button', { class: 'btn sm mock-nav-btn', type: 'button', onclick: () => document.getElementById('t' + i).scrollIntoView({ behavior: 'smooth' }) }, title(i).replace('Aufgabe ', '').replace(')', ''))))),
    tasks.map((t, i) => h('section', { class: 'card', id: 't' + i }, h('div', { class: 'mock-card-head' }, h('h2', { style: 'margin:0' }, title(i)), h('span', { class: 'hint' }, `${de(t.pts)} P.`)), t.w.el)), h('div', { class: 'row' }, hand, btn('Abbrechen', () => { clearInterval(iv); mock(); }, 'ghost')));
  iv = setInterval(tick, 1000); tick(); app.registerCleanup(() => clearInterval(iv));
  function finish() {
    clearInterval(iv);
    const used = minutes - Math.max(0, (end - Date.now()) / 6e4), sum = h('div', { class: 'score' });
    const res = tasks.map((t) => t.w.auto ? t.w.grade() : null);
    const score = (i) => tasks[i].w.auto ? res[i].got : tasks[i].w.score();
    const refresh = () => { const got = tasks.reduce((s, _, i) => s + score(i), 0); sum.textContent = `${de(got)} / ${de(total)} Punkte (${Math.round((got / total) * 100)} %)`; };
    const save = btn('Ergebnis speichern', () => {
      const got = tasks.reduce((s, _, i) => s + score(i), 0), by = {};
      tasks.forEach((t, i) => { const b = (by[t.it.type] ||= { got: 0, max: 0 }); b.got += score(i); b.max += t.pts; attempt(t.it.type, 'mock', t.seed, score(i), t.pts, res[i]?.firstError); });
      store.recordMock({ label, got: r1(got), max: r1(total), byType: by, durationSec: Math.round(used * 60) });
      const weak = Object.entries(by).map(([id, b]) => ({ id, lost: b.max - b.got })).filter((x) => x.lost > 0.4).sort((a, b) => b.lost - a.lost).slice(0, 4);
      app.setPage(head('Auswertung', `${label}: ${de(got)} von ${de(total)} Punkten in ${Math.round(used)} min`), h('div', { class: 'card hero' }, h('b', {}, weak.length ? 'Hier liegen deine verlorenen Punkte' : 'Alles richtig.'), weak.map((x) => h('div', { class: 'plan-row' }, h('span', { class: 'plan-info' }, `${typeOf(x.id)?.title || x.id}: ${de(x.lost)} P. verloren`), btn('Üben', () => app.navigate('train/' + encodeURIComponent(x.id) + '/verstehen'), 'sm primary')))), D.learn?.chapters ? h('div', { class: 'card' }, h('h2', { style: 'margin-top:0' }, 'Nach Kapiteln'), picture({ k: 'bars', max: 100, n: D.learn.chapters.map(([n, ids]) => { const g = ids.reduce((s, id) => s + (by[id]?.got || 0), 0), m = ids.reduce((s, id) => s + (by[id]?.max || 0), 0); return m ? [n, (g / m) * 100, `${de(g)} / ${de(m)} P.`, g / m >= 0.8 ? 'g' : g / m >= 0.5 ? 'o' : 'r'] : null; }).filter(Boolean) })) : null, btn('Zur Übersicht', () => app.navigate('home')));
    }, 'primary');
    app.setPage(head('Korrektur', 'Rechenaufgaben sind schon bewertet. Textaufgaben vergleichst du mit dem Erwartungshorizont: hake nur ab, was wirklich dasteht.'), h('div', { class: 'mock-bar' }, sum, save),
      tasks.map((t, i) => h('section', { class: 'card' }, h('h3', {}, `${title(i)} · ${typeOf(t.it.type)?.title || ''}`), t.w.el, t.w.auto ? h('b', {}, `${de(res[i].got)} / ${de(t.pts)} P.`) : null, t.w.solution(), t.w.auto ? null : t.w.rubric(refresh))));
    refresh();
  }
}

/* ---------- cheat sheet: allowed A5 page or a summary to print ---------- */
function sheet() {
  const LIMIT = 1700, st = store.state.settings.sheet || {}, count = h('b', {}), bar = h('i', {});
  const note = (t) => { const w = D.learn?.walk?.[t.id]; return w ? [{ id: 'w:' + t.id, title: t.title, mnemonic: [w.m, ...w.r].join('\n') }] : []; };
  const rows = BP.types.slice().sort((a, b) => b.examPts * b.freq - a.examPts * a.freq).flatMap((t) => (cardsOf(t).length ? cardsOf(t) : note(t)).map((k) => ({ t, k }))).filter((x, i, a) => a.findIndex((y) => y.k.id === x.k.id) === i);
  const upd = () => { const n = rows.reduce((s, r) => s + (st[r.k.id]?.on ? st[r.k.id].tx.length : 0), 0); count.textContent = `etwa ${n} von ${LIMIT} Zeichen`; count.className = n > LIMIT ? 'no-t' : 'ok-t'; bar.style.width = Math.min(100, (n / LIMIT) * 100) + '%'; store.setSetting('sheet', st); };
  app.setPage(head(S.sheet ? 'Spickzettel planen' : 'Merkblatt', S.sheet ? 'Wähle aus, kürze, und schreib dann alles von Hand auf dein A5-Blatt. Ausdrucken ist nicht erlaubt.' : 'Die Kernsätze je Aufgabentyp, zum Durchlesen und Drucken.'),
    S.sheet ? h('div', { class: 'mock-bar' }, h('div', { style: 'flex:1' }, count, h('div', { class: 'bar' }, bar), h('span', { class: 'hint' }, 'Richtwert für eine A5-Seite, Schrift ein Kästchen hoch. Deine Handschrift entscheidet.'))) : h('div', { class: 'row no-print' }, btn('Drucken', () => print())),
    rows.map(({ t, k }) => {
      const s = (st[k.id] ||= { on: false, tx: (k.mnemonic || k.title).replace(/\*\*/g, '') });
      if (!S.sheet) return h('div', { class: 'cheat-box', style: 'margin:8px 0' }, h('h3', {}, k.title), text(k.mnemonic || k.explain));
      const ta = h('textarea', { style: 'min-height:64px', 'aria-label': k.title, oninput: () => { s.tx = ta.value; upd(); } }, s.tx), cb = h('input', { type: 'checkbox', checked: s.on, onchange: () => { s.on = cb.checked; upd(); } });
      return h('section', { class: 'card' }, h('label', { class: 'rubric-item' }, cb, h('span', { class: 'rubric-tx' }, h('b', {}, k.title), h('div', { class: 'hint' }, `${t.title} · ${de(t.examPts)} P.`))), ta);
    }));
  if (S.sheet) upd();
}

/** Result handed back by the paper checker: #papier/<generator>-<seed> or k-<exam task id>/<got2>-<max2>/<skill|x>/<time> */
function paperBack(param) {
  const m = /^([A-Za-z0-9-]+)\/(\d{1,3})-(\d{1,3})\/([a-z]+)\/(\d{12,14})$/.exec(param || ''), it = m?.[1].startsWith('k-') && D.protocol.find((p) => p.id === m[1].slice(2)), g = m && /^([A-Za-z0-9]+)-\d{1,12}$/.exec(m[1])?.[1];
  const by = it ? it.type : g && Object.entries(gens).find(([, gs]) => gs.some((x) => x(1).type === g))?.[0]; if (!m || (!by && g !== 'eigene')) return app.navigate('home');
  const got = m[2] / 2, max = m[3] / 2, sk = MA && SKILLS.find((s) => s.id === m[4]), seed = `papier:${m[1]}:${m[5]}`;
  if (!(max > 0 && got <= max) || store.state.attempts.some((a) => a.seed === seed)) return app.navigate('home');
  if (by) attempt(by, 'solo', seed, got, max, sk ? sk.title : null);
  if (sk) store.recordAttempt({ type: 'drill:' + sk.id, mode: 'paper', seed, got: 0, max: 1, ok: false });
  history.replaceState(null, '', '#eingetragen');
  app.setPage(head('Eingetragen'), h('section', { class: 'card hero' }, by ? [h('h2', {}, `${de(got)} von ${de(max)} Punkten`), h('p', {}, topics().find((t) => t.id === by).title)] : null, sk ? h('p', {}, h('b', {}, 'Dein Fehler: ' + sk.title + '. '), inline(sk.rule)) : null, h('div', { class: 'row' }, sk ? btn('Genau das jetzt 2 Minuten üben', () => app.navigate('errors/' + sk.id), 'primary') : null, btn('Zum nächsten Schritt', () => app.navigate('home'), sk ? '' : 'primary'))));
}
const errors = (param) => (MA ? errorsPage({ store, app, head, param, toTopic, topics: topics() }) : app.navigate('home'));

/* ---------- start ---------- */
async function start() {
  const main = document.getElementById('app');
  D = await loadData('data.json', main);
  const years = new Set(D.protocol.map((p) => p.year));
  BP = { totalPts: S.points, examCount: Math.max(1, D.examCount || years.size), types: D.types.map((t) => ({ ...t, years: t.years || [], examPts: Number(t.points) || 4, freq: Math.max(t.deck ? 3 : 1, (t.years || []).length), inExam: t.priority <= 2 })) };
  const sum = BP.types.filter((t) => t.inExam).reduce((s, t) => s + t.examPts * Math.min(1, t.freq / BP.examCount), 0) || 1;
  BP.rawSum = sum;
  BP.totalPts = S.points;
  app = createShell({ brand: S.short, subtitle: 'Klausurtrainer', store, swPath: '../sw.js',
    nav: [{ id: 'home', label: 'Start' }, ...(MA ? [{ id: 'errors', label: 'Fehlertraining', short: 'Fehler' }] : []), D.learn ? { id: 'quiz', label: 'Schnellrunde', short: 'Runde' } : { id: 'cards', label: 'Karteikarten', short: 'Karten' }, { id: 'mock', label: 'Probeklausur', short: 'Klausur' }, { id: 'sheet', label: S.sheet ? 'Spickzettel' : 'Merkblatt', short: S.sheet ? 'Zettel' : 'Merkblatt' }, { id: 'help', label: 'Hilfe' }],
    parents: { train: 'home', intro: 'home', cards: D.learn ? 'home' : 'cards', mixed: 'home', papier: 'home', eingetragen: 'home' },
    routes: { home, help, intro, quiz, train, mixed, cards, mock, sheet, errors, papier: paperBack, eingetragen: () => app.navigate('home') } });
  await attachSync(store, () => { if (!location.hash || location.hash === '#home') app.renderRoute(); });
  app.renderRoute();
}
start().catch((e) => { document.getElementById('app').replaceChildren(h('div', { class: 'card fail' }, h('b', {}, 'Die Daten konnten nicht geladen werden.'), h('p', {}, e.message), btn('Neu laden', () => location.reload(), 'primary'))); });
export { checkField, masteryProgress };

/** Data-driven exam trainer: one engine for every subject folder (body[data-subject]). */
import { h, sv, originBadge, rubricSelfMark } from './ui.js';
import { bold as inline, tx, head as fat, alike, formulas, loadMath } from './math.js';
import { createStore } from './store.js';
import { createShell } from './shell.js';
import { createPad } from './pad.js';
import { newSeed } from './rng.js';
import { expectedPoints, computePriorities, masteryProgress, nextDueAfter } from './schedule.js';
import { SUBJECTS, daysLeft, percent } from './subjects.js';
import { GENS } from './gens.js';
import { gradeTask, checkField, showAnswer, rubricOf, missingUnit } from './answer.js';
import { loadData } from './vault.js';
import { attachSync } from './sync.js';
import { SKILLS, skillState, errorsPage, warmCard, whyChips } from './errors.js';
import { createErrors, loadStyle as errStyle } from './errpage.js';
import { PAPER, paperLink, examLink } from './paper-url.js';
import { figure as picture } from './figs.js';
import { player, toScreens, fromLesson, recall, roundView, introScreens, known, EN } from './walk.js';
import { flagged, homeView, helpView, topicHead, lessonView, peek, progress, markStep, nextStep, pathOrder, tool, trick } from './journey.js';
import { icon, subjectIcon, ring } from './icons.js';
import { FORM, DRAW, formTasks, isMockTask, inForm, coreIndex, readOnly, kindOf, PASS, hardTasks, hardGens, sampleTask, sprintCover } from './topics.js';
import { sprintView, waySwitch, nextSprint } from './sprint.js';
import { SHEET } from './sheets.js';
import { routeOf } from './plan.js';
import { planNow } from './today.js';
import { focusTop, openSheet, foot, ibtn, glide } from './focus.js';
import { createTutor } from './tutor.js';
import { calcOf, rough, CALC_TEXT, CALC_COVER } from './calc.js';
import { videosOf, videosPage } from './video.js';

const S = SUBJECTS.find((s) => s.id === document.body.dataset.subject);
const store = createStore(S.key);
const gens = GENS[S.id] || {}, MA = S.id === 'mathe';
const r1 = (x) => Math.round(x * 10) / 10;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const de = (x) => String(r1(x)).replace('.', ',');
let D, BP, app, lastMixed, tutor, own, G = null; // own: errpage.js, his own mistakes; G: basics.js, only in maths

/* ---------- text rendering: tables, code-like figures; bold and formulas come from math.js ---------- */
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
const figure = (v) => v ? (typeof v === 'string' && !v.includes('\n') ? h('p', { class: 'hint' }, tx(v)) : h('pre', {}, typeof v === 'string' ? v : JSON.stringify(v, null, 2))) : null;
const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: fn }, label);
const srcText = (it) => [it.year, it.task != null ? `Aufgabe ${it.task}${it.sub || ''}` : ''].filter(Boolean).join(' · ');
/** Keeps short terms like p = 25 on one line. */
const hold = (s) => String(s).replace(/(^|[\s(])([\w()']{1,5}) ([=≤≥]) (?=[−-]?[\w,]{1,6})/gm, '$1$2\u00a0$3\u00a0').replace(/(\d) (?=[%€])/g, '$1\u00a0');
/** Task on the left, answer on the right; one below the other on the phone. */
const split = (q, a) => ({ el: h('div', { class: 'task' }, q, a), q, a });
const keyNote = (it) => it.keyBy && it.keyBy !== 'professor' && it.keyBy !== 'official' ? h('p', { class: 'hint' }, 'Musterlösung vom Trainer erstellt, nicht vom Dozenten.') : null;

/* ---------- data helpers ---------- */
const typeOf = (id) => BP.types.find((t) => t.id === id);
const itemsOf = (id) => D.protocol.filter((p) => p.type === id);
const ptsOf = (it) => Number(it.points) > 0 ? Number(it.points) : Math.max(2, Math.round((typeOf(it.type)?.examPts || 4) / Math.max(1, D.protocol.filter((p) => p.type === it.type && p.year === it.year).length)));
const cardsOf = (t) => D.knowledge.filter((k) => (k.types || []).includes(t.id));
const notesOf = (t) => cardsOf(t).filter((k) => k.explain); // with a text to read, not only questions
const minutesFor = (p) => Math.max(1, Math.round((p * S.minutes) / S.points));
/** The quick calculation of a drawing or writing topic is kept apart: it never makes the topic solved. */
const attempt = (type, mode, seed, got, max, firstError, min) => {
  const quick = !inForm(type, seed);
  store.recordAttempt({ type: quick ? 'kurz:' + type : type, mode, seed, got, max, ok: got >= max * 0.8, firstError, min });
  if (!quick) store.setNextDue(type, nextDueAfter(store.state.mastery[type].intervalIdx, got >= max * 0.8, S.date));
};

/* ---------- widgets ---------- */
/** A <select> cannot show formulas: answer buttons, native radios inside. Behaves like an input (value, disabled, ok/no). */
function pickOne(f, id) {
  const say = alike(f.options), rs = f.options.map((o) => h('input', { type: 'radio', name: id, value: o })), on = () => rs.find((r) => r.checked);
  const el = h('div', { class: 'opts', role: 'radiogroup', id, 'aria-labelledby': id + '-l' }, f.options.map((o, i) => h('label', { class: 'qz-o' }, rs[i], h('i', { 'aria-hidden': 'true' }, 'ABCDEFGHI'[i]), h('span', {}, say(o)))));
  Object.defineProperties(el, { value: { get: () => on()?.value || '', set: (v) => rs.forEach((r) => { r.checked = r.value === v; }) },
    disabled: { get: () => rs[0].disabled, set: (d) => rs.forEach((r, i) => { r.disabled = d; const b = r.nextSibling, right = checkField(f, r.value); if (d && (right || r.checked)) { b.replaceChildren(icon(right ? 'check' : 'cross', 18, 3)); r.parentNode.classList.add(right ? 'ok' : 'no'); } else if (d) r.parentNode.classList.add('off'); }) } });
  return el;
}
/** Calculator or not, on top of every task with something to calculate. */
const calcLine = (x) => { const c = calcOf(S.id, x); return c ? h('p', { class: 'calc ' + c }, icon(c === 'no' ? 'nocalc' : 'calc', 21), h('span', {}, h('b', {}, CALC_TEXT[c]), x.task?.rough ? '. Eine Nachkommastelle reicht.' : null)) : null; };
function genWidget(raw, pts = raw.points) {
  const inputs = {}, marks = {}, task = rough(S.id, raw);
  const parts = split(h('div', { class: 'task-q' }, calcLine({ task }), h('div', { class: 'q' }, inline(hold(task.prompt))),
    task.table ? h('div', { class: 'tbl-scroll' }, h('table', {}, h('tr', {}, task.table.head.map((c) => h('th', {}, tx(c)))), task.table.rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, tx(c))))))) : null),
    h('div', { class: 'task-a' }, h('div', { class: 'fields' }, task.fields.map((f) => {
      const id = `f-${f.id}-${task.seed}`;
      const drawn = f.kind === 'choice' && formulas(f.options);
      inputs[f.id] = drawn ? pickOne(f, id) : f.kind === 'choice'
        ? h('select', { class: 't', id }, h('option', { value: '' }, '–'), f.options.map((o) => h('option', { value: o }, o)))
        : h('input', { class: 't', id, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', inputmode: f.kind === 'bits' || f.kind === 'bitsExact' ? 'numeric' : 'text', placeholder: f.kind === 'sequence' ? 'mit Leerzeichen trennen' : f.kind === 'numSet' ? 'Werte mit ; trennen' : '' });
      marks[f.id] = h('div', { class: 'small-line', 'aria-live': 'polite' });
      return h('div', { class: 'field' }, drawn ? h('div', { class: 'label', id: id + '-l' }, tx(f.label)) : h('label', { for: id }, tx(f.label)), inputs[f.id], marks[f.id]);
    }))));
  return { ...parts, task, auto: true, pts, filled: () => Object.values(inputs).some((i) => i.value.trim()), get: () => Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])), set: (v) => Object.entries(v || {}).forEach(([k, x]) => { if (inputs[k]) inputs[k].value = x; }),
    grade() {
      const raws = Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])), g = gradeTask(task, raws, pts);
      task.fields.forEach((f, i) => { inputs[f.id].classList.add(g.ok[i] ? 'ok' : 'no'); inputs[f.id].disabled = true; const u = missingUnit(f, raws[f.id]); marks[f.id].replaceChildren(g.ok[i] ? h('span', { class: 'ok-t mark-l' }, icon('check', 16, 3), u ? `richtig, in der Klausur mit Einheit: ${u}` : 'richtig') : h('span', { class: 'no-t mark-l' }, icon('cross', 16, 3), h('span', {}, 'richtig wäre: ', h('b', {}, tx(showAnswer(f)))))); });
      return { ...g, firstError: g.first?.label || null };
    },
    solution: () => h('div', { class: 'sol' }, h('h3', {}, 'Lösungsweg'), stepList(task.steps), task.trap ? warn(tx('Typischer Fehler: ' + task.trap)) : null) };
}
const warn = (x) => h('p', { class: 'fb-misc' }, icon('alert', 21), h('span', {}, x));
const stepBody = (s) => [h('div', { class: 'q mono' }, tx(s.do)), s.tab ? tabView(s.tab) : null, s.plot ? plotView(s.plot) : null, s.why ? h('div', { class: 'step-why' }, tx(s.why)) : null];
const stepList = (steps) => h('ol', { class: 'steps' }, (steps || []).map((s) => h('li', {}, typeof s === 'string' ? h('div', { class: 'q' }, inline(s)) : stepBody(s))));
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
const tabView = (t) => h('div', { class: 'tbl-scroll' }, h('table', { class: 'tableau' }, h('tr', {}, t.head.map((c) => h('th', {}, tx(c, true)))), t.rows.map((r, i) => h('tr', { class: i === t.rows.length - 1 ? 'zrow' : '' }, r.map((c, j) => h('td', { class: t.mark && t.mark[0] === i && t.mark[1] === j ? 'pivot' : '' }, tx(c, true)))))));

/** Printed sheet of the exam, for example the ASCII table. */
const sheetOf = (type) => { const s = SHEET[type]; return s ? h('details', { class: 'peek' }, h('summary', {}, icon('sheet', 21), 'Beiblatt: ' + s[1]), picture({ k: s[0] })) : null; };
/** Text and result of the part before, when a task builds on it. */
const basisOf = (it) => { const b = it.needs && D.protocol.find((p) => p.id === it.needs); return b ? h('div', { class: 'basis' }, h('p', { class: 'eyebrow' }, 'Aus dem Aufgabenteil davor'), text(b.prompt), h('details', { class: 'peek' }, h('summary', {}, icon('eye', 21), 'Ergebnis davon ansehen'), b.draw ? picture(b.draw) : text(b.solution))) : null; };
/** The picture belongs to the solution, it never stands next to an open task. */
const solPic = (it) => (it.draw ? picture(it.draw) : it.given || SHEET[it.type] ? null : figure(it.figure));
function openWidget(it, pts = ptsOf(it), { exam, whole } = {}) {
  const ta = h('textarea', { placeholder: S.lang === 'en' ? 'Write your answer in English, as in the exam …' : 'Antwort wie in der Klausur ausformulieren …', 'aria-label': 'Deine Antwort' });
  const pad = createPad({ collapsed: exam || !DRAW.includes(it.type), height: DRAW.includes(it.type) ? 420 : 300 });
  let rub = null;
  return { ...split(h('div', { class: 'task-q' }, calcLine({ it }), whole ? null : basisOf(it), text(it.prompt), it.given ? picture(it.given) : null, sheetOf(it.type)), h('div', { class: 'task-a' }, ta, pad.el)), it, auto: false, pts,
    get: () => ({ t: ta.value, p: pad.data() }), set: (v) => { ta.value = v?.t || ''; pad.load(v?.p); },
    filled: () => ta.value.trim().length > 0 || pad.hasInk(), typed: () => ta.value.trim(),
    solution: () => ((ta.readOnly = true), h('div', { class: 'sol' }, h('h3', {}, 'Musterlösung'), text(it.solution), solPic(it), it.steps?.length ? h('details', {}, h('summary', {}, 'Lösungsweg'), stepList(it.steps)) : null, keyNote(it))),
    rubric(onChange) { rub = rubricSelfMark(rubricOf(it, pts).map((r) => ({ ...r, label: tx(r.label) })), onChange); return rub.el; },
    score: () => rub ? Math.min(pts, r1(rub.getScore().got)) : 0 };
}

/* ---------- one task with check, feedback and next ---------- */
function newTask(typeId, mode, avoid) {
  const g = gens[typeId], F = FORM[typeId], all = itemsOf(typeId), fair = all.filter((i) => !isMockTask(i)), own = fair.filter((i) => i.origin === 'derived'), old = realItems(typeId), turn = (store.state.runs[typeId]?.n || 0) % 3 === 2;
  const form = F && mode !== 'kurz' && mode !== 'original' ? formTasks(typeId, all) : null, text3 = g && !F && own.length && turn; // every third task of a calculation topic is a whole text task
  const its = mode === 'original' && old.length ? old : form || (text3 ? own : fair.length ? fair : all);
  if (g && mode !== 'original' && !form && !text3) { const seed = newSeed(); const t = pick(g)(seed); const w = genWidget(t), sh = sheetOf(typeId); if (sh) w.q.append(sh); return { w, seed: `${t.type}:${seed}`, badge: originBadge('derived', t.seenIn?.length ? `Neue Zahlen, Aufgabentyp aus ${t.seenIn.join(', ')}` : 'Neue Zahlen, Thema der Übungsblätter dieses Jahres'), t }; }
  if (!its.length) return null;
  const seen = (it) => store.state.attempts.filter((a) => a.seed === it.id).length;
  const pool = its.filter((i) => i.id !== avoid), min = Math.min(...(pool.length ? pool : its).map(seen));
  const next = (pool.length ? pool : its).filter((i) => seen(i) === min), it = form ? next[0] : pick(next);
  return { w: openWidget(it), seed: it.id, badge: originBadge(it.origin, srcText(it)), it };
}
function taskCard(typeId, mode, avoid, onNext, hide) {
  const t = newTask(typeId, mode, avoid);
  if (!t) return h('div', { class: 'card' }, 'Zu diesem Typ gibt es noch keine Aufgabe.');
  const out = h('div', { class: 'after' }), started = Date.now(), F = t.it && FORM[typeId]; let helped = false;
  if (!hide) tutor.task(t.w, () => { helped = true; });
  const done = (got, first) => {
    const min = (Date.now() - started) / 6e4; attempt(typeId, helped ? 'help' : 'solo', t.seed, got, t.w.pts, first, min);
    const target = minutesFor(t.w.pts), late = min > target * 1.15;
    return h('p', { class: 'took ' + (late ? 'or-t' : 'hint') }, icon('clock', 19), h('span', {}, helped ? 'Mit Hilfe gelöst. Jetzt eine ohne. ' : '', `${min < 1 ? 'Unter einer Minute' : de(min) + ' min'} gebraucht, in der Klausur hast du dafür etwa ${target} min.`));
  };
  const after = (weak) => bar.replaceChildren(weak ? ibtn('book', 'Erklärung ansehen', () => toTopic(typeId), 'ghost') : F && gens[typeId] && !hide ? ibtn('bolt', F.quick, () => app.navigate(`train/${encodeURIComponent(typeId)}/kurz`), 'ghost') : '', ibtn('>right', 'Nächste Aufgabe', onNext, 'primary'));
  const check = btn('Prüfen', () => {
    alt.remove();
    if (t.w.auto) {
      const g = t.w.grade(); after(g.got < g.max * 0.8);
      out.append(...[h('div', { class: 'fb-box ' + (g.got === g.max ? 'ok' : 'bad') }, h('b', {}, `${de(g.got)} / ${de(g.max)} Punkte`), g.first ? h('p', { class: 'fb-first' }, tx('Erster Fehler bei: ' + g.first.label)) : null), done(g.got, g.firstError), MA && g.got < g.max ? whyChips(store, typeId, (id) => app.navigate('errors/' + id)) : null, g.got < g.max ? smallSteps(typeId) : null, t.w.solution()].filter(Boolean));
    } else {
      const save = btn('Punkte speichern', () => { const got = t.w.score(); after(got < t.w.pts * 0.8); out.append(done(got, null)); }, 'primary');
      out.append(t.w.solution(), h('p', { class: 'hint' }, 'Steht der Punkt wirklich da? Im Zweifel nicht abhaken.'), t.w.rubric()); bar.replaceChildren(save);
    }
    out.scrollIntoView({ behavior: glide(), block: 'start' });
  }, 'primary'), bar = foot(check);
  const alt = h('div', { class: 'alt' }, PAPER && t.t && !['termsTrueFalse', 'integralChoice'].includes(t.t.type) ? h('a', { class: 'btn ghost', href: paperLink(S.id, t.t), target: '_blank', rel: 'noopener' }, icon('photo', 21), 'Auf Papier lösen, Foto prüfen') : null, PAPER && t.it ? examButton(t.w, t.it) : null);
  t.w.q.prepend(h('div', { class: 'mock-card-head' }, t.badge, h('span', { class: 'hint' }, `${de(t.w.pts)} P. · Zielzeit ${minutesFor(t.w.pts)} min`)));
  if (F && !hide) t.w.q.append(h('p', { class: 'note onpaper' }, icon('pen', 21), h('span', {}, h('b', {}, S.lang === 'en' ? 'On paper, as in the exam. ' : 'Auf Papier, wie in der Klausur. '), F.say)));
  if (mode === 'kurz') t.w.q.prepend(h('p', { class: 'note onpaper' }, icon('bolt', 21), h('span', {}, 'Zum Festigen. Als gelöst zählt das Thema erst mit der ganzen Klausuraufgabe.')));
  if (!hide) t.w.q.append(peek(D.learn?.walk?.[typeId]?.r || D.lessons?.[typeId]?.steps, () => { helped = true; }) || '');
  t.w.a.append(out);
  return h('section', { class: 'card task-card' }, t.w.el, bar, alt.firstChild ? alt : null);
}
/** Opens the checker with this task; a typed answer travels along in the clipboard, never in the address. */
function examButton(w, it) {
  const say = h('span', { class: 'hint', 'aria-live': 'polite' });
  return [h('a', { class: 'btn ghost', href: examLink(S.id, it.id), target: '_blank', rel: 'noopener', onclick: () => { const t = w.typed?.(); if (t) navigator.clipboard?.writeText(t).then(() => { say.textContent = 'Deine Antwort ist kopiert. Füge sie im Blatt-Prüfer ein.'; }, () => {}); } }, icon('photo', 21), 'Von Claude prüfen lassen'), say];
}

/* ---------- pages ---------- */
const head = (title, lead) => [h('div', { class: 'page-head' }, h('h1', {}, title)), lead ? h('p', { class: 'lead' }, lead) : null];
const begun = (id) => Boolean(store.state.settings.steps?.[id] || store.state.mastery[id]);
/** Cards wait for you only after you opened their topic; a new card is no backlog. */
const dueCards = () => { const now = Date.now(); return D.knowledge.flatMap((k) => (k.questions || []).map((q, i) => ({ k, q, id: `card:${k.id}:${i}` }))).filter((c) => { const m = store.state.mastery[c.id]; return m ? (m.nextDue || 0) <= now : (c.k.types || []).some(begun); }); };

/** Title without the parts in brackets, also nested ones. */
const shortTitle = (s) => { let t = s, o; do { o = t; t = t.replace(/\s*\([^()]*\)/g, ''); } while (t !== o); return t.replace(/[\s,;:]+$/, '').trim() || s; };
const topics = () => BP.types.map((t) => ({ ...t, title: shortTitle(t.title), ev: flagged(t, BP.examCount), core: coreIndex(S.id, t.id), lite: readOnly(S.id, t.id) }));
/** What the study plan has for this subject today. Worked out again after every change and every hour. */
let planned = null; store.onSave(() => { planned = null; });
function todays() { const hour = Math.floor(Date.now() / 36e5); if (planned?.hour !== hour) planned = { hour, list: (planNow().days[0]?.items || []).filter((x) => x.s === S.id && !x.extra) }; return planned.list; }
/** Its next open item in the form of nextStep(), null if nothing is left for today: then the old order counts. */
function planStep() {
  const x = todays().find((y) => !y.done); if (!x) return null; const route = routeOf(x, store.state), id = x.id || (x.kind === 'repeat' && decodeURIComponent(route.split('/')[1])), t = id && topics().find((y) => y.id === id);
  return { kind: { topic: 'learn', repeat: 'review' }[x.kind] || x.kind, today: true, route, short: x.short, ...(t ? { t, p: progress(store, t.id, S.date) } : {}) };
}
/** One line on how to learn this kind of topic. It only names repeats that are really in the plan. */
function howTo(id) {
  if (progress(store, id, S.date).solo) return null; const kind = kindOf(S.id, id), all = planNow().days, n = all.flatMap((d) => d.items).filter((x) => x.kind === 'again' && x.id === id && !x.done).length, last = all.some((d) => +d.date === +new Date(new Date(S.date + 'T00:00') - 432e5).setHours(0, 0, 0, 0) && d.items.some((x) => x.kind === 'repeat' && x.s === S.id && x.ids.includes(id)));
  return h('p', { class: 'how-to' }, icon({ build: 'mix', skill: 'pen', idea: 'bulb', fact: 'cards' }[kind], 21), h('span', {}, { build: `Das wächst über mehrere Tage.${n ? ` Nach dieser Aufgabe kommt es noch ${['', 'einmal', 'zweimal', 'dreimal'][n]} dran.` : ''}`, skill: 'Ein festes Rezept. Einmal mit Hilfe, einmal allein auf Papier.', idea: 'Erklär es dir danach laut in eigenen Worten.',
    fact: S.sheet ? 'Lesen und die Stichworte auf dein A5-Blatt schreiben.' : `${S.lang === 'en' ? 'Lesen, zudecken, auf Englisch aufschreiben.' : 'Lesen, zudecken, aufsagen.'}${last ? ' Am Tag vor der Klausur kommt es noch einmal dran.' : ''}` }[kind]));
}
/** Short form: one page, then an exam task. For the whole subject (Endspurt) or because the plan is tight for this topic. */
const brief = (id) => inSprint() || todays().some((x) => x.id === id && x.short);
const MODES = [['verstehen', 'Erklärung'], ['gefuehrt', 'Zusammen lösen'], ['solo', 'Allein lösen'], ['original', 'Echte Klausur']];
const toTopic = (id, step = 0) => app.navigate(`train/${encodeURIComponent(id)}/${MODES[step][0]}`);
const realItems = (id) => itemsOf(id).filter((i) => i.origin !== 'derived');

/** Head of the start page: way back to all subjects, sign, name and exam facts. */
const subHead = (n) => h('header', { class: 'sub-head' }, h('div', { class: 'bar-top' }, h('a', { class: 'quiet', href: '../' }, icon('grid', 21), 'Alle Fächer'), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Hell oder dunkel umschalten', onclick: () => app.cycleTheme() }, icon('auto', 22))),
  h('span', { class: 'mark' }, subjectIcon(S.id, 38)), h('div', {}, h('h1', {}, S.name), h('p', { class: 'lead' }, h('b', {}, n > 1 ? `Noch ${n} Tage` : n === 1 ? 'Morgen' : n === 0 ? 'Heute' : 'Geschrieben'), h('span', {}, new Date(S.date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })), h('span', {}, `${S.minutes} Minuten, ${S.points} Punkte`), h('span', { title: S.weight }, `${percent(S.share)} % der Endnote`))));
/** Full path or Endspurt: the choice stays until it is changed. */
const inSprint = () => store.state.settings.way === 'endspurt';
/** „Verstanden“ in the list: the page stays where it is. */
const know = (id, on) => { const y = scrollY; store.setKnown(id, on); home(); scrollTo(0, y); };
/** The same at the end of a topic page. Nothing to mark if a task was solved for real. */
function knowBar(t) {
  const box = h('section', { class: 'card know' }), draw = () => { const p = progress(store, t.id, S.date); if (p.solo && !p.known) return void box.remove();
    box.replaceChildren(p.known ? h('p', { role: 'status' }, icon('check', 22, 3), h('span', {}, h('b', {}, 'Verstanden. '), 'Das Thema zählt als geschafft.')) : h('p', {}, h('span', {}, h('b', {}, 'Du weißt, wie es geht? '), 'Dann hak das Thema ab, auch wenn das Ergebnis noch nicht stimmte.')),
      h('div', { class: 'row' }, p.known ? [btn('Zurücknehmen', () => set(false), 'ghost'), ibtn('>right', 'Nächstes Thema', jump, 'primary')] : ibtn('check', 'Verstanden, abhaken', () => set(true)))); }, set = (on) => { store.setKnown(t.id, on); draw(); };
  draw(); return progress(store, t.id, S.date).solo && !progress(store, t.id, S.date).known ? null : box;
}
const setWay = (v) => { store.setSetting('way', v ? 'endspurt' : 'ganz'); app.navigate('home'); };
const toTest = (id) => app.navigate(`train/${encodeURIComponent(id)}/test`);
/** Straight to the next step, used by the big button of the hub. */
function jump() {
  const w = planStep(); if (inSprint() && (!w || w.kind === 'review')) { const { n } = nextSprint(topics(), store, S.date, S.id); return void location.replace('#' + (n ? `train/${encodeURIComponent(n.t.id)}/${n.p.solo ? 'test' : 'kern'}` : 'mock/next')); }
  const n = w || nextStep(topics(), store, S.date), fresh = !inSprint() && D.learn?.intro && !store.state.settings.steps?._intro?.v && n.kind === 'learn' && !n.p.done && !topics().some((t) => progress(store, t.id, S.date).solo);
  location.replace('#' + (fresh ? 'intro' : n.route ? n.route : n.kind === 'mock' ? 'mock/next' : `train/${encodeURIComponent(n.t.id)}/${MODES[n.kind === 'review' ? 2 : n.p.next][0]}`));
}
function home() {
  if (pending()) return;
  const n = daysLeft(S.date), ep = expectedPoints(BP, store.state, S.date), est = Math.min(S.points, ep.byType.reduce((s, t) => s + t.examPts * Math.min(1, t.freq / BP.examCount) * t.confidence / 100, 0) * S.points / BP.rawSum), due = dueCards().length, go = (r) => () => app.navigate(r), last = store.state.mocks.at(-1);
  if (inSprint()) return void app.setPage(subHead(n), waySwitch(true, setWay), sprintView({ first: planStep()?.t?.id, types: topics(), store, examDate: S.date, subject: S.id, totalPts: S.points, cover: S.id === 'marketing' ? [] : sprintCover(S.id, D.protocol, S.points), go: (r) => app.navigate(r), open: (id, test) => (test ? toTest(id) : app.navigate(`train/${encodeURIComponent(id)}/kern`)),
    tools: [videoTool(), tool('sheet', S.sheet ? 'Spickzettel' : 'Merkblatt', S.sheet ? 'Dein A5-Blatt für den Rest' : 'Das Wichtigste, zum Drucken', go('sheet')), tool('exam', 'Probeklausur', `${S.minutes} Minuten mit Uhr`, go('mock')), tool('way', 'Unterwegs', '10 kurze Karten fürs Handy', '../unterwegs/#' + S.id), ownTool(), ...(G ? [tool('basics', 'Grundlagen', G.basicsLine(store), go('basics')), tool('target', 'Fehlertraining', 'Deine zehn Denkfehler', go('errors'))] : [])].filter(Boolean), warm: own.card(), know }));
  app.setPage(subHead(n), waySwitch(false, setWay),
    homeView({ skip: toTest, know, types: topics(), store, examDate: S.date, totalPts: S.points, planned: planStep(), open: toTopic, go: (r) => app.navigate(r), note: D.learn?.intro ? null : S.note, intro: D.learn?.intro?.title, chapters: D.learn?.chapters, order: store.state.settings.order || 'wichtig', setOrder: (o) => { const y = scrollY; store.setSetting('order', o); home(); scrollTo(0, y); }, knownOf: (ids) => known(D.learn, store, ids), warm: [own.card(), G && !G.allDone(store) ? G.basicsCard(store, (r) => app.navigate(r)) : MA ? warmCard(store, (id) => app.navigate(id ? 'errors/' + id : 'errors')) : null], core: ['Kernliste', S.id === 'marketing' ? 'Diese Themen ganz: alle drei Schritte, die Antworten auf Englisch mit der Hand.' : 'Diese Themen ganz: alle drei Schritte. Sie bringen die meisten Punkte.', ...(MA ? ['Danach', 'Übungsblätter dieses Jahres und ältere Aufgaben. Je Thema eine Aufgabe reicht.'] : ['Nur Erklärung lesen', S.id === 'marketing' ? 'Gehört auch zum Stoff. Dr. Khans Klausur kennt noch niemand, deshalb einmal lesen.' : 'Gehört auch zum Stoff. Einmal lesen reicht, mehr nur, wenn Zeit bleibt.'])],
      pathNote: S.id === 'marketing' ? 'Zuerst die Kernliste. Alte Klausuren sind nur ein Hinweis, sie stammen vom früheren Dozenten.' : 'Zuerst die Kernliste. Sie folgt den alten Klausuren und den Punkten.',
      estimate: (ep.hasData ? `Geschätzt schaffst du gerade etwa ${Math.round(est)} von ${S.points} Punkten.` : 'Nach den ersten Aufgaben steht hier eine Schätzung deiner Punkte.') + (last ? ` Letzte Probeklausur: ${de(last.got)} von ${de(last.max)}.` : ''),
      tools: [videoTool(), D.learn ? tool('bolt', 'Schnellrunde', '10 Fragen, 3 Minuten', go('quiz')) : null, tool('way', 'Unterwegs', '10 kurze Karten fürs Handy', '../unterwegs/#' + S.id), tool('cards', 'Karteikarten', due ? `${due} aus deinen Themen` : Object.keys(store.state.settings.steps || {}).some((k) => k[0] !== '_') ? 'Heute alles erledigt' : 'Kommen nach dem ersten Thema', go('cards')), tool('exam', 'Probeklausur', `${S.minutes} Minuten mit Uhr`, go('mock')), ownTool(), tool('mix', 'Gemischt', 'Thema selbst erkennen', go('mixed')), tool('sheet', S.sheet ? 'Spickzettel' : 'Merkblatt', S.sheet ? 'Dein A5-Blatt planen' : 'Das Wichtigste, zum Drucken', go('sheet')), PAPER ? tool('photo', 'Blatt-Prüfer', 'Foto vom Lösungsweg', PAPER) : null].filter(Boolean) }));
}
function help() {
  app.setPage(helpView({ theme: () => app.cycleTheme(),
    sure: S.id === 'marketing' ? 'Das weiß vorher niemand. Dr. Khan ist neu, seine Klausur kennt noch keiner. Die alten Klausuren sind vom früheren Dozenten und zeigen nur, welche Themen wichtig sind. Lerne deshalb auch die Themen weiter unten.' : `Das weiß vorher niemand. Grundlage sind ${BP.examCount} alte Klausuren und Gedächtnisprotokolle. Bei jedem Thema steht, in wie vielen davon es vorkam.`,
    places: [['#home', 'Start', 'Dein nächster Schritt und alle Themen.'], ['#endspurt', 'Endspurt', 'Nur die Themen, die für eine 2,5 nötig sind. Eine Seite lesen, eine Klausuraufgabe, fertig.'], ['#home', 'Thema antippen', 'Erklärung, gemeinsames Lösen, eigene Aufgaben und echte Klausuraufgaben dazu.'], ...(D.learn ? [['#intro', 'Einführung', 'Worum es im Fach geht, wie die Klausur aussieht und wofür es Punkte gibt.'], ['#quiz', 'Schnellrunde', 'Zehn Fragen quer durch alle Kapitel, etwa drei Minuten. Falsche Fragen kommen zuerst wieder.']] : []), ...(tutor.on() ? [['#weiter', 'Fragen', 'Auf jeder Themenseite oben rechts. Ein Tutor nur für dieses Thema, der die Seite kennt und kurz antwortet.']] : []), ...(D.learn?.videos ? [['#videos', 'Videos', 'Kurze Erklärvideos zu den Themen. Sie laufen hier auf der Seite.']] : []), ['#fehler', 'Meine Fehler', 'Was der Tutor in deinen Rechnungen gefunden hat, zum Üben bis es sitzt.'], ['#cards', 'Karteikarten', 'Kurze Fragen zum Auswendiglernen. Was du nicht wusstest, kommt wieder.'], ['#mock', 'Probeklausur', `${S.minutes} Minuten mit Uhr: eine alte Klausur oder eine neu gemischte.`], ...(G ? [['#basics', 'Grundlagen', 'Kleine Aufgaben von 5 bis 20 Sekunden: Vorzeichen, Klammern, Potenzen, Ableiten. Bis jeder Schritt schnell geht.']] : []), ...(MA ? [['#errors', 'Fehlertraining', 'Zehn kurze Übungen zu den Fehlern aus deinen eigenen Rechnungen.']] : []), ...(PAPER ? [[PAPER, 'Blatt-Prüfer', 'Auf Papier lösen, Foto hochladen, Claude zeigt die erste falsche Zeile.']] : []), ['#sheet', S.sheet ? 'Spickzettel' : 'Merkblatt', S.sheet ? 'Hilft dir, dein erlaubtes A5-Blatt zu planen.' : 'Das Wichtigste auf einer Seite, zum Drucken.'], ['#mixed', 'Gemischte Aufgaben', 'Das Thema steht nicht dabei, wie in der Klausur.'], ['../', 'Alle Fächer', 'Tagesplan für alle Klausuren und Sicherung deines Lernstands.']],
    start: 'Schalte auf der Startseite auf „Endspurt“. Dort stehen nur die Themen, die am häufigsten drankamen. Danach eine Probeklausur und die Themen, bei denen Punkte fehlten.' }));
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
  tutor.at(t, mode);
  if (mode === 'test') return void testPage(t); if (mode === 'kern') return void kern(t);
  const body = h('div', {}), real = realItems(t.id), go = (x) => app.navigate(`train/${rawId}/${x}`), lite = t.lite && !store.state.mastery[t.id];
  const next = (avoid) => { const c = taskCard(t.id, mode, avoid, () => next()); body.replaceChildren(c); window.scrollTo(0, 0); };
  const W = D.learn?.walk?.[t.id];
  let extra = null; const hd = () => topicHead({ t, p: progress(store, t.id, S.date), totalPts: S.points, mode: mode === 'kurz' ? 'solo' : mode, tabs: MODES.filter(([id]) => id !== 'original' || real.length), go, extra });
  if (mode === 'verstehen' && (W || D.lessons?.[t.id])) {
    const L = D.lessons?.[t.id], ks = notesOf(t), year = (p) => parseInt(String(p.year).match(/\d{4}/)?.[0]) || 0, ask = real.slice().sort((a, b) => year(b) - year(a))[0], done = () => { markStep(store, t.id, 'v'); if (brief(t.id)) go('kern'); else if (lite) jump(); else go('gefuehrt'); };
    if (ask) tutor.task({ it: ask });
    const screens = [...(W ? toScreens(W) : fromLesson(L)), ask ? { h: 'So wurde das gefragt', el: () => h('div', {}, h('p', { class: 'hint' }, srcText(ask) + (ask.points ? ` · ${de(ask.points)} Punkte` : '')), h('div', { class: 'paper' }, text(ask.prompt)), h('p', {}, 'Lies nur die Aufgabe. Weißt du, womit du anfängst?')) } : null, recall(t.title, W, L)].filter(Boolean);
    const how = howTo(t.id); screens[0] = { ...screens[0], get top() { return [videosOf(D.learn?.videos?.[t.id], store), how].filter(Boolean); } };
    const read = () => openSheet('Zum Nachlesen', h('h3', {}, t.title), h('p', { class: 'hint' }, [t.topic && t.topic !== t.id ? 'Stoff: ' + t.topic : '', t.years.length ? 'Kam in: ' + t.years.join(', ') : ''].filter(Boolean).join(' · ')), L ? lessonView(L) : W ? h('section', { class: 'lesson' }, h('ol', { class: 'how' }, W.r.map((x) => h('li', {}, inline(x)))), trick(W.m)) : null, ...ks.map((k) => h('details', { class: 'more' }, h('summary', {}, tx('Mehr dazu: ' + k.title)), knowledgeCard(k))));
    extra = h('button', { class: 'btn sm ghost read-b', type: 'button', 'aria-label': 'Zum Nachlesen: alles auf einer Seite', onclick: read }, icon('book', 22), h('span', {}, 'Nachlesen'));
    const top = hd(); body.append(player({ screens, key: `${S.id}/${t.id}`, store, last: inSprint() ? 'Verstanden, zurück zum Endspurt' : brief(t.id) ? 'Verstanden, weiter' : lite ? 'Gelesen, nächstes Thema' : 'Verstanden, zusammen lösen', onFinish: done, top, skip: { label: 'Überspringen', go: () => go('test') }, L: S.lang === 'en' ? EN : undefined }));
    return app.setPage(top, body);
  } else if (mode === 'verstehen') {
    const ks = notesOf(t), ask = real.slice().sort((a, b) => (parseInt(String(b.year).match(/\d{4}/)?.[0]) || 0) - (parseInt(String(a.year).match(/\d{4}/)?.[0]) || 0))[0];
    if (ask) body.append(h('div', { class: 'asked' }, h('b', {}, `So wurde gefragt: ${srcText(ask)}`), text(ask.prompt)));
    const lesson = D.lessons?.[t.id], first = lesson ? 0 : 2; if (lesson) body.append(lessonView(lesson));
    body.append(...ks.slice(0, first).map(knowledgeCard), ...ks.slice(first).map((k) => h('details', { class: 'more' }, h('summary', {}, tx('Mehr dazu: ' + k.title)), knowledgeCard(k))), ...(ks.length ? [] : [h('div', { class: 'card' }, h('p', {}, 'Für dieses Thema gibt es noch keine Erklärung. Geh direkt zu „Zusammen lösen“.'))]),
      foot(btn('Verstanden, zusammen lösen', () => { markStep(store, t.id, 'v'); go('gefuehrt'); }, 'primary')));
  } else if (mode === 'gefuehrt') { if (!progress(store, t.id, S.date).solo) extra = h('button', { class: 'btn sm ghost read-b', type: 'button', 'aria-label': 'Thema überspringen', onclick: () => go('test') }, icon('skip', 22), h('span', {}, 'Überspringen')); body.append(guided(t, rawId)); } else next();
  app.setPage(hd(), body, mode === 'verstehen' ? null : knowBar(t));
}
const knowledgeCard = (k) => h('section', { class: 'card lesson' }, h('h3', {}, fat(k.title)), explain(k.explain), k.example ? h('div', { class: 'step-why' }, h('b', {}, 'Beispiel: '), text(k.example)) : null, k.mnemonic ? trick(k.mnemonic) : null, (k.pitfalls || []).map((p) => warn(tx('Achtung: ' + p))), k.unconfirmed ? h('p', { class: 'hint' }, 'Noch nicht mit den aktuellen Folien abgeglichen.') : null);

/* ---------- the hard task: skips a topic, or ends an Endspurt topic ---------- */
/** Numbers are checked by the page where the exam asks for numbers; everywhere else it is a whole written task. */
const byNumbers = (id) => Boolean(gens[id]) && !FORM[id] && ['rechner', 'mathe', 'logistik'].includes(S.id);
const lastTest = {};
function testTasks(id) {
  if (byNumbers(id)) return hardGens(gens[id]).map((g) => { const seed = newSeed(), t = g(seed), w = genWidget(t), sh = sheetOf(id); if (sh) w.q.append(sh); return { w, seed: `${t.type}:${seed}`, badge: originBadge('derived', 'Neue Zahlen') }; });
  const seen = (i) => store.state.attempts.filter((a) => a.seed === i.id).length, hard = hardTasks(id, itemsOf(id)), pool = hard.length > 1 ? hard : [...hard, ...itemsOf(id).filter((i) => !isMockTask(i) && !hard.includes(i) && !(FORM[id]?.not || []).includes(i.id))];
  const it = pool.filter((i) => i.id !== lastTest[id] || pool.length < 2).sort((a, b) => seen(a) - seen(b))[0]; if (!it) return [];
  lastTest[id] = it.id; return [{ w: openWidget(it), seed: it.id, badge: originBadge(it.origin, srcText(it)), it }];
}
function testPage(t) {
  const list = testTasks(t.id), sprint = brief(t.id), id = encodeURIComponent(t.id), started = Date.now(), res = []; let helped = false; if (!list.length) return void app.navigate(`train/${id}/solo`);
  tutor.task(list.map((x) => x.w), () => { helped = true; });
  const max = list.reduce((s, x) => s + x.w.pts, 0), out = h('div', {}), learn = () => app.navigate(`train/${id}/${sprint ? 'kern' : 'verstehen'}`), F = FORM[t.id];
  const finish = () => {
    const got = r1(list.reduce((s, x, i) => s + (x.w.auto ? res[i].got : x.w.score()), 0)), ok = got >= max * PASS, first = res.find((g) => g?.firstError)?.firstError || null;
    attempt(t.id, helped ? 'help' : 'solo', list[0].seed, got, max, first, (Date.now() - started) / 6e4); bar.remove(); if (ok && helped) return withHelp(got);
    out.replaceChildren(h('section', { class: 'card result' }, h('div', { class: 'res-top' }, h('div', { class: 'ring-w big' }, ring(got / max, 132, 10), h('span', {}, `${Math.floor((got / max) * 100)} %`)), h('div', { 'aria-live': 'polite' }, h('h2', {}, ok ? (sprint ? 'Geschafft.' : 'Thema übersprungen.') : 'Noch nicht.'), h('p', {}, ok ? `${de(got)} von ${de(max)} Punkten ohne Hilfe. Das Thema zählt jetzt überall als gelöst.` : `${de(got)} von ${de(max)} Punkten. Du brauchst ${de(max * PASS)}. ${sprint ? 'Lies die eine Seite nochmal und nimm dann eine neue Aufgabe.' : 'Mach die drei Schritte, dann sitzt es.'}`))),
      h('div', { class: 'row' }, ...(ok ? [btn('Zur Übersicht', () => app.navigate('home'), 'ghost'), ibtn('>right', 'Nächstes Thema', jump, 'primary')] : [btn('Neue Aufgabe', () => testPage(t), 'ghost'), ibtn('>right', sprint ? 'Seite nochmal lesen' : 'Zur Erklärung', learn, 'primary')])), ok ? null : smallSteps(t.id)));
    out.scrollIntoView({ behavior: glide(), block: 'center' });
  };
  /** An answer before checking: good practice, but no proof. The topic stays open and a new task waits. */
  const withHelp = (got) => { out.replaceChildren(h('section', { class: 'card result' }, h('div', { class: 'res-top' }, h('div', { class: 'ring-w big' }, ring(got / max, 132, 10), h('span', {}, `${Math.floor((got / max) * 100)} %`)), h('div', { 'aria-live': 'polite' }, h('h2', {}, 'Mit Hilfe gelöst. Jetzt eine ohne.'), h('p', {}, `${de(got)} von ${de(max)} Punkten. Als gelöst zählt das Thema erst mit einer Aufgabe ohne Hilfe.`))), h('div', { class: 'row' }, btn('Zur Übersicht', () => app.navigate('home'), 'ghost'), ibtn('>right', 'Neue Aufgabe', () => testPage(t), 'primary')))); out.scrollIntoView({ behavior: glide(), block: 'center' }); };
  const check = btn('Prüfen', () => {
    list.forEach((x, i) => { if (x.w.auto) { const g = (res[i] = x.w.grade()); x.w.a.append(h('div', { class: 'fb-box ' + (g.got === g.max ? 'ok' : 'bad') }, h('b', {}, `${de(g.got)} / ${de(g.max)} Punkte`)), x.w.solution()); } else x.w.a.append(x.w.solution(), h('p', { class: 'hint' }, 'Steht der Punkt wirklich da? Im Zweifel nicht abhaken.'), x.w.rubric()); });
    if (list.every((x) => x.w.auto)) finish(); else { bar.replaceChildren(btn('Punkte zählen', finish, 'primary')); list[0].w.a.querySelector('.sol')?.scrollIntoView({ behavior: glide(), block: 'start' }); }
  }, 'primary'), bar = foot(btn('Lieber erst lernen', learn, 'ghost'), check);
  list.forEach((x, i) => { x.w.q.prepend(h('div', { class: 'mock-card-head' }, list.length > 1 ? h('b', {}, `Aufgabe ${i + 1} von ${list.length}`) : x.badge, h('span', { class: 'hint' }, `${de(x.w.pts)} P. · Zielzeit ${minutesFor(x.w.pts)} min`))); if (F) x.w.q.append(h('p', { class: 'note onpaper' }, icon('pen', 21), h('span', {}, h('b', {}, 'Auf Papier, wie in der Klausur. '), F.say))); });
  app.setPage(focusTop({ closeLabel: 'Schließen, zurück zu allen Themen', title: sprint ? 'Klausuraufgabe' : 'Thema überspringen', sub: `${t.title} · ohne Hilfe, ab 80 % geschafft`, bar: false }), h('div', { class: 'test' }, list.map((x) => h('section', { class: 'card task-card' }, x.w.el)), bar, out), knowBar(t));
}
/** Endspurt: everything a topic needs on one page, how it is asked, what to know, one solved task. */
function kern(t) {
  const W = D.learn?.walk?.[t.id], L = D.lessons?.[t.id], id = encodeURIComponent(t.id), num = byNumbers(t.id), it = num ? null : sampleTask(t.id, itemsOf(t.id)); let q = null, sol = null, hint = '';
  if (num) { const x = hardGens(gens[t.id])[0](newSeed()); tutor.task({ task: x }); q = genWidget(x).q; const sh = sheetOf(t.id); if (sh) q.append(sh); sol = [stepList(x.steps), x.trap ? warn(tx('Typischer Fehler: ' + x.trap)) : null]; hint = 'Aufgabentyp der alten Klausuren, neue Zahlen'; }
  else if (it) { q = h('div', {}, calcLine({ it }), basisOf(it), text(it.prompt), it.given ? picture(it.given) : null, sheetOf(it.type)); sol = [text(it.solution), solPic(it), keyNote(it)]; hint = it.origin === 'derived' ? 'Selbst erstellte Aufgabe' : srcText(it); }
  if (it) tutor.task({ it });
  const know = W?.r || L?.steps || [], tip = W?.m || L?.trick, isNew = !progress(store, t.id, S.date).read, learn = () => app.navigate(`train/${id}/verstehen`);
  app.setPage(focusTop({ closeLabel: inSprint() ? 'Schließen, zurück zum Endspurt' : 'Schließen, zurück zu allen Themen', title: t.title, sub: `${inSprint() ? 'Endspurt' : 'Kurze Form'} · etwa ${de(t.examPts)} von ${S.points} Punkten · ${t.ev.text}`, bar: false }),
    h('section', { class: 'card lesson kern' }, howTo(t.id), isNew ? h('p', { class: 'note' }, 'Das Thema ist neu für dich? Lass es dir zuerst Schritt für Schritt erklären. Danach kommst du hierher zurück.') : null, h('div', { class: 'kern-g' }, h('div', {}, videosOf(D.learn?.videos?.[t.id], store), h('h2', {}, 'Das musst du können'), h('ol', { class: 'how' }, know.map((x) => h('li', {}, inline(x)))), tip ? trick(tip) : null, smallSteps(t.id)),
      q ? h('div', {}, h('h2', {}, 'So wird gefragt'), h('p', { class: 'hint' }, hint), h('div', { class: 'paper' }, q), h('details', { class: 'more' }, h('summary', {}, icon('eye', 21), 'Lösung dazu ansehen'), h('div', { class: 'sol' }, sol))) : null),
      foot(...(isNew ? [btn('Klausuraufgabe lösen', () => toTest(t.id), 'ghost'), ibtn('>right', 'Erst erklären lassen', learn, 'primary')] : [btn('Ganze Erklärung', learn, 'ghost'), ibtn('>right', 'Klausuraufgabe lösen', () => toTest(t.id), 'primary')]))), isNew ? null : knowBar(t));
}

/** Worked example: predict each step before it is shown. */
function guided(t, rawId, half = false) {
  const F = FORM[t.id], g = F ? null : gens[t.id]; let steps, top, badge;
  if (g) { const x = pick(g)(newSeed()); tutor.task({ task: x }); steps = x.steps; const w = genWidget(x); if (half) return halfDone(t, rawId, x, w); top = w.q; badge = originBadge('derived', 'Beispiel mit neuen Zahlen'); }
  else {
    const fair = F ? formTasks(t.id, itemsOf(t.id)) : itemsOf(t.id).filter((i) => !isMockTask(i)), old = F ? fair.filter((i) => i.origin !== 'derived') : [], its = old.length ? old : fair.length ? fair : itemsOf(t.id), it = pick(its.filter((i) => i.steps?.length > 1).length ? its.filter((i) => i.steps?.length > 1) : its);
    if (!it) return h('div', { class: 'card' }, 'Noch kein Beispiel vorhanden.');
    tutor.task({ it });
    steps = it.steps?.length > 1 ? it.steps : rubricOf(it, ptsOf(it)).map((r) => ({ do: r.label, why: `${de(r.pts)} P. im Erwartungshorizont` })).concat([{ do: '', sol: it }]);
    if (it.steps?.length > 1 && it.draw) steps = steps.concat([{ do: '', sol: it }]);
    top = h('div', { class: 'task-q' }, calcLine({ it }), basisOf(it), text(it.prompt), it.given ? picture(it.given) : null, sheetOf(it.type), F ? h('p', { class: 'note onpaper' }, icon('pen', 21), h('span', {}, h('b', {}, 'Mach mit. '), 'Schreib oder zeichne jeden Schritt erst selbst auf Papier, dann deck ihn auf.')) : null); badge = originBadge(it.origin, srcText(it));
  }
  const list = h('ol', { class: 'steps big' }), ask = h('div', { class: 'think' }, icon('bulb', 24), h('div', {}, h('b', {}, 'Was kommt zuerst?'), h('p', { class: 'hint' }, 'Überlege selbst und schreib es kurz auf. Dann aufdecken und vergleichen.'))); let i = 0;
  top.prepend(h('div', { class: 'mock-card-head' }, badge)); top.append(smallSteps(t.id) || '');
  const box = h('section', { class: 'card task-card' }, h('div', { class: 'task' }, top, h('div', { class: 'task-a' }, list, ask)));
  const again = (last) => { box.replaceWith(guided(t, rawId, last)); scrollTo(0, 0); };
  const more = ibtn('eye', `Schritt 1 von ${steps.length} aufdecken`, () => {
    const s = steps[i++];
    list.append(h('li', {}, typeof s === 'string' ? h('div', { class: 'q' }, inline(s)) : s.sol ? h('div', {}, h('b', {}, 'Vollständige Lösung'), text(s.sol.solution), solPic(s.sol), keyNote(s.sol)) : stepBody(s)));
    if (i < steps.length) { more.lastChild.textContent = `Schritt ${i + 1} von ${steps.length} aufdecken`; ask.querySelector('b').textContent = 'Was kommt als Nächstes?'; ask.querySelector('p').textContent = 'Erst selbst überlegen, dann aufdecken.'; }
    else { markStep(store, t.id, 'g'); ask.remove(); const solo = () => app.navigate(`train/${rawId}/solo`); bar.replaceChildren(btn('Noch ein Beispiel', () => again(), 'ghost'), g ? btn('Jetzt allein lösen', solo) : '', g ? ibtn('>right', 'Nächste: den Schluss machst du', () => again(true), 'primary') : ibtn('>right', 'Jetzt allein lösen', solo, 'primary')); }
    list.lastChild.scrollIntoView({ block: 'nearest', behavior: glide() });
  }, 'primary'), bar = foot(more);
  box.append(bar); return box;
}

/** Quick round over everything, one chapter (k0, k1, ...) or one topic. */
function quiz(param) {
  const L = D.learn, ch = /^k(\d+)$/.exec(param || ''), all = topics(); if (!L) return void app.navigate('cards');
  const ids = ch ? L.chapters[ch[1]]?.[1] || [] : param ? [decodeURIComponent(param)] : L.chapters.flatMap((c) => c[1]), k = known(L, store, ids);
  const top = focusTop({ title: 'Schnellrunde', sub: `${ch ? L.chapters[ch[1]]?.[0] : param ? all.find((t) => t.id === ids[0])?.title || '' : 'Quer durch alle Kapitel'} · ${k.ok} sitzen, ${k.once} einmal richtig, ${k.n - k.ok - k.once} offen` });
  app.setPage(top, roundView({ learn: L, store, ids, top, L: S.lang === 'en' ? EN : undefined, rateCard: (c, v) => attempt(c.id, 'solo', String(Date.now()), v, 1, null),
    cards: (id) => cardsOf({ id }).flatMap((c) => (c.questions || []).map((x, i) => { const cid = `card:${c.id}:${i}`, m = store.state.mastery[cid]; return { id: cid, q: x.q ?? x.question, a: x.a ?? x.answer, seen: Boolean(m), miss: (store.state.miss[cid] || 0) > 0, due: (m?.nextDue || 0) <= Date.now() }; })), title: (id) => all.find((t) => t.id === id)?.title || id, toTopic: (id) => toTopic(id), home: () => app.navigate('home'), again: () => quiz(param) }));
}
function intro() {
  const I = D.learn?.intro; if (!I) return void app.navigate('home');
  const top = focusTop({ title: I.title, sub: 'Einführung, etwa 4 Minuten' });
  app.setPage(top, player({ screens: introScreens(I), key: S.id + '/intro', store, last: 'Los geht’s mit dem ersten Thema', onFinish: () => { markStep(store, '_intro', 'v'); app.navigate('home'); }, top, L: S.lang === 'en' ? EN : undefined }));
}

/** Second round: the first half of the way is given, the learner finishes and enters the results. */
function halfDone(t, rawId, x, w) {
  const n = Math.max(1, Math.floor(x.steps.length / 2)), out = h('div', { class: 'after' });
  const check = btn('Prüfen', () => { const g = w.grade(); out.append(h('div', { class: 'fb-box ' + (g.got === g.max ? 'ok' : 'bad') }, h('b', {}, g.got === g.max ? 'Stimmt alles.' : 'Noch nicht ganz.'), g.first ? h('p', { class: 'fb-first' }, tx('Erster Fehler bei: ' + g.first.label)) : null), h('div', { class: 'sol' }, h('h3', {}, 'Der Rest des Wegs'), stepList(x.steps.slice(n)))); bar.replaceChildren(btn('Noch eine halbe', () => { box.replaceWith(guided(t, rawId, true)); scrollTo(0, 0); }, 'ghost'), ibtn('>right', 'Jetzt allein lösen', () => app.navigate(`train/${rawId}/solo`), 'primary')); out.scrollIntoView({ behavior: glide(), block: 'start' }); }, 'primary'), bar = foot(check);
  w.q.prepend(h('div', { class: 'mock-card-head' }, originBadge('derived', 'Halb gelöst, neue Zahlen'))); w.q.append(h('h3', {}, 'So weit ist es schon'), stepList(x.steps.slice(0, n)));
  w.a.prepend(h('p', {}, h('b', {}, 'Die erste Hälfte steht da. Den Schluss machst du.'))); w.a.append(out);
  const box = h('section', { class: 'card task-card' }, w.el, bar); return box;
}

function mixed() {
  const body = h('div', {});
  const next = () => {
    const all = computePriorities({ ...BP, types: BP.types.map((t) => ({ ...t, inExam: true })) }, store.state, S.date).filter((p) => gens[p.id] || itemsOf(p.id).length), won = all.filter((p) => store.state.attempts.some((a) => a.type === p.id && a.ok && a.mode !== 'help')), pr = (won.length >= 3 ? won : all.slice(0, 8)).filter((p, _, l) => l.length < 2 || p.id !== lastMixed); if (!pr.length) return;
    let x = Math.random() * pr.reduce((s, p) => s + p.score, 0); const p = pr.find((q) => (x -= q.score) <= 0) || pr[0]; lastMixed = p.id;
    body.replaceChildren(taskCard(p.id, 'solo', null, next, true)); window.scrollTo(0, 0);
  };
  app.setPage(focusTop({ title: 'Gemischte Aufgaben', sub: 'Das Thema steht absichtlich nicht dabei, wie in der Klausur.', bar: false }), body); next();
}

function cards() {
  const q = dueCards().sort((a, b) => (store.state.miss[b.id] || 0) - (store.state.miss[a.id] || 0) || Math.random() - 0.5), rest = q.splice(8).length, tries = new Map(), body = h('div', { class: 'round' }), all = q.length, top = focusTop({ title: 'Karteikarten', sub: 'Erst aus dem Kopf antworten, dann vergleichen.' }); let n = 0;
  const next = () => {
    const c = q.shift(); scrollTo(0, 0); top.set(Math.min(n + 1, all || 1), all || 1);
    if (!c) return body.replaceChildren(h('section', { class: 'card result' }, h('div', { class: 'res-top' }, h('div', { class: 'ring-w big' }, ring(1, 132, 10), h('span', {}, icon('check', 52, 2.6))), h('div', {}, h('h2', {}, n ? `${n} Karten geschafft.` : 'Gerade ist keine Karte fällig.'), h('p', {}, n ? 'Morgen kurz auffrischen, dann bleiben sie.' : 'Neue Karten kommen, sobald du zu einem Thema die Erklärung gelesen hast.'))), foot(btn('Zur Übersicht', () => app.navigate('home'), rest ? 'ghost' : 'primary'), rest ? btn(`Nächster Stapel (${rest} warten)`, cards, 'primary') : '')));
    const ta = h('textarea', { placeholder: 'Aus dem Kopf in Stichworten …', 'aria-label': 'Antwort' }), out = h('div', {});
    const rate = (v) => { attempt(c.id, 'solo', String(Date.now()), v, 1, null); const k = (tries.get(c.id) || 0) + 1; tries.set(c.id, k); if (v < 1 && k < 3) q.splice(4, 0, c); else n++; next(); };
    const show = ibtn('eye', 'Antwort zeigen', () => {
      out.append(h('div', { class: 'sol' }, h('div', { class: 'eyebrow' }, 'Antwort'), text(c.q.a ?? c.q.answer), (c.q.rubric || []).length ? h('ul', {}, [].concat(c.q.rubric).map((r) => h('li', {}, tx(typeof r === 'string' ? r : r.point || r.label)))) : null), h('p', { class: 'hint' }, 'Nicht gewusst kommt gleich nochmal.'));
      bar.replaceChildren(ibtn('cross', 'Wusste ich nicht', () => rate(0), 'bad third'), btn('Teilweise', () => rate(0.5), 'third'), ibtn('check', 'Gewusst', () => rate(1), 'good third')); out.scrollIntoView({ block: 'nearest', behavior: glide() });
    }, 'primary'), bar = foot(show);
    body.replaceChildren(h('section', { class: 'card ask-card' }, h('div', { class: 'qz free' }, h('div', { class: 'qz-l' }, h('p', { class: 'eyebrow' }, shortTitle(c.k.topic || c.k.title)), h('p', { class: 'qz-q' }, inline(c.q.q ?? c.q.question))), h('div', { class: 'qz-r' }, ta, out)), bar));
    ta.focus({ preventScroll: true });
  };
  app.setPage(top, body); next();
}

/* ---------- exam simulation with honest marking afterwards ---------- */
const groups = () => { const m = new Map(); for (const p of D.protocol.filter((x) => !isMockTask(x))) { const k = p.origin === 'derived' ? p.id : `${p.year}|${p.task}`; m.set(k, [...(m.get(k) || []), p]); } return [...m.values()]; };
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
  app.setPage(h('a', { class: 'quiet', href: '#mock' }, icon('left', 20, 2.2), 'Alle Probeklausuren'), h('section', { class: 'card cover' }, h('div', { class: 'cover-h' }, h('div', {}, h('p', { class: 'eyebrow' }, S.name), h('h1', {}, e.title)), h('dl', { class: 'facts3' }, [[S.minutes, 'Minuten'], [de(sum), 'Punkte'], [Object.keys(per).length, 'Aufgaben']].map(([a, b]) => h('div', {}, h('dt', {}, b), h('dd', {}, a))))),
    h('p', { class: 'hint' }, `Im Stil von ${S.who} · ${S.minutes} Minuten · ${de(sum)} Punkte. Selbst erstellt, keine echte Klausur.`),
    h('div', { class: 'cover-b' }, h('div', {}, h('h2', {}, 'Hinweise'), h('ul', { class: 'how' }, [...(D.learn.cover || []), CALC_COVER[S.id]].filter(Boolean).map((c) => h('li', {}, c)))),
      h('div', {}, h('h2', {}, 'Dein Zeitplan'), Object.entries(per).map(([n, p]) => h('div', { class: 'plan-row' }, h('b', {}, `Aufgabe ${n}`), h('span', { class: 'plan-info' }, `${de(p)} Punkte`), h('span', { class: 'mins' }, `etwa ${minutesFor(p)} min`), h('div', { class: 'bar' }, h('i', { style: `width:${(p / sum) * 100}%` })))))),
    h('p', { class: 'note' }, 'Lies zuerst alles einmal durch und fang mit der Aufgabe an, die dir am leichtesten fällt. Rechne und schreibe auf Papier, trag dann ein.'), foot(h('span', { class: 'hint' }, 'Handy weg, Papier und Stift bereit?'), ibtn('clock', 'Uhr starten', () => runExam(e.title, items, false), 'primary big'))));
}
function mock(param) {
  if (pending()) return;
  const all = D.learn?.exams || [], next = all.findIndex((e) => !store.state.mocks.some((m) => m.label === e.title)), pick1 = param === 'next' ? all[next < 0 ? all.length - 1 : next] : all[Number(param) - 1]; if (pick1) return void cover(pick1);
  const years = [...new Set(D.protocol.map((p) => p.year))].sort().reverse(), hist = store.state.mocks.slice(-6).reverse();
  const E = D.learn?.exams || [], best = (t) => { const m = store.state.mocks.filter((x) => x.label === t).at(-1); return m ? `Zuletzt ${de(m.got)} von ${de(m.max)} Punkten` : 'Noch nicht geschrieben'; }, old = years.filter((y) => !E.some((e) => e.title === y));
  const start = (name, hint, run, cls) => h('section', { class: 'card start' }, h('span', { class: 'mark soft' }, icon('mix', 24)), h('div', {}, h('b', {}, name), h('p', { class: 'hint' }, hint)), btn('Starten', run, cls));
  app.setPage(head('Probeklausur', `${S.minutes} Minuten unter Klausurbedingungen: Handy weg, Papier bereit.`),
    E.length ? [h('h2', {}, `Im Stil von ${S.who}`), h('div', { class: 'grid' }, E.map((e, i) => h('button', { class: 'tile exam-t', type: 'button', onclick: () => app.navigate('mock/' + (i + 1)) }, h('span', { class: 'mark soft' }, h('b', {}, i + 1)), h('b', {}, e.title), h('span', {}, e.note), h('span', { class: 'tile-meta' }, best(e.title))))), h('h2', {}, 'Neu gemischt')] : null,
    start('Zufallsklausur', 'Aufgabentypen nach echter Häufigkeit, Rechenaufgaben mit neuen Zahlen.', () => runExam('Zufallsklausur', randomExam(), true), MA ? '' : 'primary'),
    MA ? start('Wie im Januar 2026', 'Gleicher Aufbau mit neuen Zahlen: 40 Punkte wie im OLAT-Teil, dann drei Aufgaben zu je 20 Punkten wie auf Papier. Ob es 2027 wieder so wird, steht noch nicht fest.', () => runExam('Aufbau wie Januar 2026', REAL.map((x) => ({ gen: true, ...x })), true), 'primary') : null,
    h('h2', {}, 'Alte Klausuren und Protokolle'), h('div', { class: 'list card' }, old.map((y) => { const its = D.protocol.filter((p) => p.year === y), p = its.reduce((s, i) => s + ptsOf(i), 0); return h('button', { class: 'li', type: 'button', onclick: () => runExam(String(y), its, false) }, icon('archive', 23), h('span', {}, h('b', {}, y), h('span', { class: 'hint' }, `${its.length} Teilaufgaben · ${de(p)} P.${its.some((i) => !(Number(i.points) > 0)) ? ' (Punkte teils geschätzt)' : ''}`)), icon('next', 20, 2.2)); })),
    hist.length ? [h('h2', {}, 'Bisher geschrieben'), h('div', { class: 'card hist' }, hist.map((m) => h('div', { class: 'plan-row' }, h('span', { class: 'plan-info' }, h('b', {}, m.label), h('div', { class: 'hint' }, new Date(m.t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }))), h('div', { class: 'bar' }, h('i', { style: `width:${(m.got / m.max) * 100}%` })), h('b', {}, `${de(m.got)} / ${de(m.max)} P.`))))] : null);
}
const REAL = [['oek_begriffe_mc', 5, 'termsTrueFalse'], ['oek_begriffe_mc', 5, 'termsTrueFalse'], ['kurvendiskussion_lücken', 12, 'gaps'], ['elastizitaet', 10, 'elasticityRange'], ['integral_unbestimmt', 4, 'integralChoice'], ['integral_unbestimmt', 4, 'integralChoice'], ['produktions_gewinnmax', 20, 'profitProduction'], ['gewinnmax_multivar', 20, 'profitPriceAds'], ['input_output', 20, 'leontief']].map(([type, points, by]) => ({ type, points, by }));
const RUN = S.key + '_exam', dropRun = () => { try { localStorage.removeItem(RUN); } catch { /* private mode */ } };
function readRun() { try { const r = JSON.parse(localStorage.getItem(RUN)); return r?.items?.length && r.items.every((i) => typeof i !== 'string' || D.protocol.some((p) => p.id === i)) ? r : null; } catch { return null; } }
/** A started mock exam waits here until it is marked or given up. */
function pending() {
  const r = readRun(); if (!r) return false; const min = Math.ceil((r.end - Date.now()) / 6e4), over = r.used != null || min <= 0;
  app.setPage(head(over ? 'Deine Probeklausur wartet auf die Korrektur' : 'Deine Probeklausur läuft noch'), h('section', { class: 'card hero next' }, h('p', { class: 'eyebrow' }, r.label), h('h2', {}, over ? 'Alle Antworten sind gespeichert.' : `Noch ${min} Minuten`), h('p', {}, over ? 'Vergleiche jetzt mit der Lösung und trag deine Punkte ein.' : 'Alles, was du eingetragen hast, ist noch da. Die Uhr läuft weiter, wie in der Klausur.'),
    h('div', { class: 'row' }, ibtn('>right', over ? 'Zur Korrektur' : 'Weiterschreiben', () => runExam(r.label, r.items.map((i) => (typeof i === 'string' ? D.protocol.find((p) => p.id === i) : i)), r.fresh, r), 'primary big'), btn('Verwerfen', () => { dropRun(); app.navigate('mock'); app.renderRoute(); }, 'ghost'))));
  return true;
}
function runExam(label, items, fresh, saved) {
  const cnt = {}, total = items.reduce((s, i) => s + ptsOf(i), 0), minutes = Math.max(10, Math.round((total * S.minutes) / S.points));
  const here = new Set(items.map((i) => i.id)), tasks = items.map((it, i) => {
    const old = saved?.tasks[i], g = gens[it.type], k = (cnt[it.type] = (cnt[it.type] ?? -1) + 1), pts = ptsOf(it);
    if (saved ? old : g && (it.gen || (fresh && !FORM[it.type]))) { const at = old ? old[0] : Math.max(g.findIndex((x) => x.name === it.by), -1), no = at < 0 ? k % g.length : at, seed = old ? old[1] : newSeed(), t = g[no](seed), w = genWidget(t, pts), sh = sheetOf(it.type); if (sh) w.q.append(sh); return { it, pts, w, gen: [no, seed], seed: `${t.type}:${seed}` }; }
    return { it, pts, w: openWidget(it, pts, { exam: true, whole: here.has(it.needs) }), seed: it.id };
  });
  if (saved) tasks.forEach((t, i) => t.w.set(saved.vals[i]));
  let end = saved?.end ?? Date.now() + minutes * 6e4, usedMin = saved?.used ?? null, late = 0;
  const keep = () => { clearTimeout(late); late = 0; const r = { label, fresh, end, used: usedMin, items: items.map((i) => i.id || { type: i.type, points: i.points, by: i.by, task: i.task, sub: i.sub, gen: true }), tasks: tasks.map((t) => t.gen || null), vals: tasks.map((t) => t.w.get()) }; try { localStorage.setItem(RUN, JSON.stringify(r)); } catch { r.vals = r.vals.map((v) => (v && v.p ? { t: v.t } : v)); try { localStorage.setItem(RUN, JSON.stringify(r)); } catch { /* storage full */ } } };
  const soon = () => { if (!late) late = setTimeout(keep, 1500); }, leave = () => { if (document.visibilityState === 'hidden' && late) keep(); };
  const timer = h('span', { class: 'timer' }); let iv, sure = 0;
  const tick = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); timer.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; timer.classList.toggle('is-urgent', s < 600); if (!s || usedMin != null) finish(); };
  const title = (i) => { const it = tasks[i].it; return !fresh && /^\d+$/.test(String(it.task ?? '')) ? `Aufgabe ${it.task}${it.sub ? ` ${it.sub})` : ''}` : `Aufgabe ${i + 1}`; };
  const hand = btn('Abgeben', () => { if (Date.now() - sure < 5000) return finish(); sure = Date.now(); hand.textContent = 'Wirklich abgeben?'; setTimeout(() => { hand.textContent = 'Abgeben'; }, 5000); }, 'primary big');
  const jumpTo = (id) => document.getElementById(id).scrollIntoView({ behavior: glide(), block: 'start' });
  const chips = tasks.map((_, i) => h('button', { class: 'mock-nav-btn', type: 'button', 'aria-label': title(i), onclick: () => jumpTo('t' + i) }, title(i).replace('Aufgabe ', '').replace(')', ''))), filled = h('p', { class: 'hint' }), nav = h('nav', { class: 'mock-nav', 'aria-label': 'Aufgaben' }, chips, h('button', { class: 'mock-nav-btn end', type: 'button', 'aria-label': 'Zum Abgeben', onclick: () => jumpTo('hand') }, icon('flag', 20)));
  const mark = () => { const f = tasks.map((t) => t.w.filled()); f.forEach((x, i) => chips[i].classList.toggle('has', x)); filled.textContent = `${f.filter(Boolean).length} von ${f.length} Aufgaben haben schon eine Antwort. Was auf deinem Papier steht, zählt hier nicht mit.`; };
  const where = () => { const y = innerHeight * 0.35; let on = 0; tasks.forEach((_, i) => { if ((document.getElementById('t' + i)?.getBoundingClientRect().top ?? 1e9) < y) on = i; }); chips.forEach((c, i) => { if (c.classList.toggle('on', i === on) && c.dataset.on !== '1') nav.scrollTo({ left: c.offsetLeft - nav.clientWidth / 2, behavior: glide() }); c.dataset.on = i === on ? '1' : ''; }); };
  app.setPage(focusTop({ close: () => { clearInterval(iv); clearTimeout(late); late = 1; dropRun(); app.navigate('mock'); app.renderRoute(); }, closeLabel: 'Klausur abbrechen', sure: 'Nochmal tippen: Klausur abbrechen', title: label, sub: `${de(total)} Punkte in ${minutes} Minuten`, extra: h('span', { class: 'clock' }, icon('clock', 20), timer), row: nav, cls: 'mock-bar' }),
    h('div', { class: 'exam-l', oninput: () => { mark(); soon(); }, onpointerup: () => { setTimeout(mark); soon(); } }, tasks.map((t, i) => h('section', { class: 'card', id: 't' + i }, h('div', { class: 'mock-card-head' }, h('h2', {}, title(i)), h('span', { class: 'hint' }, `${de(t.pts)} P.`)), t.w.el)), h('div', { class: 'hand', id: 'hand' }, h('div', {}, h('h2', {}, 'Fertig?'), filled), hand)));
  mark(); where(); addEventListener('scroll', where, { passive: true }); document.addEventListener('visibilitychange', leave); keep();
  iv = setInterval(tick, 1000); app.registerCleanup(() => { clearInterval(iv); if (late && late !== 1) keep(); removeEventListener('scroll', where); document.removeEventListener('visibilitychange', leave); }); tick();
  function finish() {
    clearInterval(iv); removeEventListener('scroll', where); usedMin ??= minutes - Math.max(0, (end - Date.now()) / 6e4); keep();
    const used = usedMin, sum = h('div', { class: 'score' });
    const res = tasks.map((t) => t.w.auto ? t.w.grade() : null);
    const score = (i) => tasks[i].w.auto ? res[i].got : tasks[i].w.score();
    const refresh = () => { const got = tasks.reduce((s, _, i) => s + score(i), 0); sum.replaceChildren(`${de(got)} / ${de(total)} `, h('small', {}, `Punkte (${Math.round((got / total) * 100)} %)`)); };
    const save = btn('Ergebnis speichern', () => {
      dropRun();
      const got = tasks.reduce((s, _, i) => s + score(i), 0), by = {};
      tasks.forEach((t, i) => { const b = (by[t.it.type] ||= { got: 0, max: 0 }); b.got += score(i); b.max += t.pts; attempt(t.it.type, 'mock', t.seed, score(i), t.pts, res[i]?.firstError); });
      store.recordMock({ label, got: r1(got), max: r1(total), byType: by, durationSec: Math.round(used * 60) });
      const weak = Object.entries(by).map(([id, b]) => ({ id, lost: b.max - b.got, ...b })).filter((x) => x.lost > 0.4).sort((a, b) => b.lost - a.lost), part = got / total, name = (id) => shortTitle(typeOf(id)?.title || id), go = (id) => app.navigate('train/' + encodeURIComponent(id) + '/verstehen');
      app.setPage(head('Auswertung', `${label}, ${Math.round(used)} Minuten gebraucht`),
        h('div', { class: 'res' }, h('section', { class: 'card res-sum' }, h('div', { class: 'ring-w big' }, ring(part, 168, 9), h('span', {}, `${Math.round(part * 100)} %`)), h('div', { class: 'score' }, `${de(got)} von ${de(total)} Punkten`)),
          h('section', { class: 'card hero next' }, weak.length ? [h('div', { class: 'eyebrow' }, 'Hier hast du am meisten verloren'), h('h2', {}, name(weak[0].id)), h('p', {}, `${de(weak[0].lost)} von ${de(weak[0].max)} Punkten fehlen. Lies die Erklärung und löse danach eine neue Aufgabe.`), h('div', { class: 'row' }, ibtn('>right', 'Das jetzt üben', () => go(weak[0].id), 'primary big'))] : [h('h2', {}, 'Alles richtig.'), h('p', {}, 'Morgen eine andere Klausur, dann siehst du, ob es hält.'), h('div', { class: 'row' }, btn('Zur Übersicht', () => app.navigate('home'), 'primary big'))]),
          weak.length ? h('section', { class: 'card' }, h('h2', {}, 'Deine verlorenen Punkte'), h('div', { class: 'lost' }, weak.map((x) => h('button', { class: 'li', type: 'button', onclick: () => go(x.id) }, h('span', {}, h('b', {}, name(x.id)), h('span', { class: 'lost-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${(x.got / x.max) * 100}%` }))), h('span', { class: 'lost-n' }, `−${de(x.lost)}`, h('small', {}, `von ${de(x.max)} P.`)), icon('next', 20, 2.2))))) : null,
          D.learn?.chapters ? h('section', { class: 'card' }, h('h2', {}, 'Nach Kapiteln'), picture({ k: 'bars', max: 100, n: D.learn.chapters.map(([n, ids]) => { const g = ids.reduce((s, id) => s + (by[id]?.got || 0), 0), m = ids.reduce((s, id) => s + (by[id]?.max || 0), 0); return m ? [n, (g / m) * 100, `${de(g)} / ${de(m)} P.`, g / m >= 0.8 ? 'g' : g / m >= 0.5 ? 'o' : 'r'] : null; }).filter(Boolean) })) : null), h('div', { class: 'row' }, btn('Zur Übersicht', () => app.navigate('home'), 'ghost')));
    }, 'primary');
    app.setPage(focusTop({ close: () => { dropRun(); app.navigate('mock'); app.renderRoute(); }, closeLabel: 'Ohne Speichern schließen', sure: 'Nochmal tippen: ohne Speichern schließen', title: 'Korrektur', extra: sum, cls: 'mock-bar', bar: false }),
      h('p', { class: 'note' }, 'Rechenaufgaben sind schon bewertet. Textaufgaben vergleichst du mit dem Erwartungshorizont: hake nur ab, was wirklich dasteht.'),
      h('div', { class: 'exam-l' }, tasks.map((t, i) => { const g = res[i]; t.w.a.append(...[t.w.auto ? h('div', { class: 'fb-box ' + (g.got === g.max ? 'ok' : 'bad') }, h('b', {}, `${de(g.got)} / ${de(t.pts)} P.`), g.first ? h('p', {}, tx('Erster Fehler bei: ' + g.first.label)) : null) : null, t.w.solution(), t.w.auto ? null : t.w.rubric(refresh)].filter(Boolean));
        return h('section', { class: 'card' }, h('div', { class: 'mock-card-head' }, h('h2', {}, title(i)), h('span', { class: 'hint' }, shortTitle(typeOf(t.it.type)?.title || '')), tutor.ask(topics().find((x) => x.id === t.it.type), t.w)), t.w.el); }), foot(h('span', { class: 'hint' }, 'Alles verglichen?'), save)));
    refresh();
  }
}

/* ---------- cheat sheet: allowed A5 page or a summary to print ---------- */
function sheet() {
  const LIMIT = 1050, st = store.state.settings.sheet || {}, count = h('b', {}), bar = h('i', {});
  const note = (t) => { const w = D.learn?.walk?.[t.id]; return w ? [{ id: 'w:' + t.id, title: t.title, mnemonic: [w.m, ...w.r].join('\n') }] : []; };
  const rows = BP.types.slice().sort((a, b) => b.examPts * b.freq - a.examPts * a.freq).flatMap((t) => (notesOf(t).length ? notesOf(t) : note(t)).map((k) => ({ t, k }))).filter((x, i, a) => a.findIndex((y) => y.k.id === x.k.id) === i);
  const tips = S.sheet && D.learn?.spick ? D.learn.spick.map(([title, tx, on], i) => ({ t: { id: 'v' + i }, k: { id: 's:' + i, title, mnemonic: tx, pre: Boolean(on) } })) : [], fresh = !Object.values(st).some((x) => x.on); rows.unshift(...tips);
  const upd = () => { const n = rows.reduce((s, r) => s + (st[r.k.id]?.on ? st[r.k.id].tx.length : 0), 0); count.textContent = `etwa ${n} von ${LIMIT} Zeichen`; count.className = n > LIMIT ? 'no-t' : 'ok-t'; bar.style.width = Math.min(100, (n / LIMIT) * 100) + '%'; store.setSetting('sheet', st); };
  app.setPage(head(S.sheet ? 'Spickzettel planen' : 'Merkblatt', S.sheet ? tips.length ? 'Der Vorschlag passt auf eine A5-Seite, wenn jeder Buchstabe ein Kästchen hoch ist. Oben steht, was die meisten Punkte brachte. Ändere, was du willst, und schreib dann alles von Hand ab. Ausdrucken ist nicht erlaubt.' : 'Wähle aus, kürze, und schreib dann alles von Hand auf dein A5-Blatt. Ausdrucken ist nicht erlaubt.' : 'Die Kernsätze je Aufgabentyp, zum Durchlesen und Drucken.'),
    S.sheet ? h('div', { class: 'mock-bar' }, h('div', { class: 'grow' }, count, h('div', { class: 'bar' }, bar), h('span', { class: 'hint' }, 'Richtwert für eine A5-Seite, Schrift ein Kästchen hoch. Deine Handschrift entscheidet.'))) : h('div', { class: 'row no-print' }, ibtn('print', 'Drucken', () => print())),
    h('div', { class: S.sheet ? 'picks' : 'cheat-sheet flow' }, rows.map(({ t, k }) => {
      const s = (st[k.id] ||= { on: Boolean(fresh && k.pre), tx: (k.mnemonic || k.title).replace(/\*\*/g, '') });
      if (!S.sheet) return h('div', { class: 'cheat-box' }, h('h3', {}, fat(k.title)), text(k.mnemonic || k.explain));
      const ta = h('textarea', { class: 'low', 'aria-label': k.title, oninput: () => { s.tx = ta.value; upd(); } }, s.tx), cb = h('input', { type: 'checkbox', checked: s.on, onchange: () => { s.on = cb.checked; upd(); } });
      return h('section', { class: 'card' }, h('label', { class: 'rubric-item' }, cb, h('span', { class: 'rubric-tx' }, h('b', {}, k.title), h('div', { class: 'hint' }, 'pre' in k ? (k.pre ? 'Teil des Vorschlags' : 'Nur wenn noch Platz ist') : `${t.title} · ${de(t.examPts)} P.`))), ta);
    })));
  if (S.sheet) { upd(); const end = h('div', { class: 'row' }), show = () => end.replaceChildren(store.state.settings.steps?._sheet?.v ? h('p', { class: 'ok-t', role: 'status' }, 'Dein Blatt ist fertig. Pack es zu deinen Klausursachen.') : btn('Mein Blatt ist fertig geschrieben', () => { markStep(store, '_sheet', 'v'); show(); })); show(); document.getElementById('app').append(end); }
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
  app.setPage(head('Eingetragen'), h('section', { class: 'card result' }, by ? [h('div', { class: 'res-top' }, h('div', { class: 'ring-w big' }, ring(got / max, 132, 10), h('span', {}, `${Math.round((got / max) * 100)} %`)), h('div', {}, h('h2', {}, `${de(got)} von ${de(max)} Punkten`), h('p', {}, topics().find((t) => t.id === by).title)))] : null, sk ? h('p', { class: 'note' }, h('b', {}, 'Dein Fehler: ' + sk.title + '. '), inline(sk.rule)) : null, h('div', { class: 'row' }, sk ? btn('Genau das jetzt 2 Minuten üben', () => app.navigate('errors/' + sk.id), 'primary') : null, btn('Zum nächsten Schritt', () => app.navigate('home'), sk ? '' : 'primary'))));
}
/** Maths only: the small steps behind a big task. */
const smallSteps = (id, label) => (G ? G.stepsLine(store, id, label) : null);
const basics = (param) => (G ? G.basicsPage({ store, app, head, param, topics: topics(), sprint: inSprint() }) : app.navigate('home'));
const errors = (param) => (MA ? errorsPage({ store, app, head, param, toTopic, topics: topics(), own: own.own() }) : app.navigate('home'));
/** His own mistakes, in every subject. */
const ownTool = () => { const s = own.sum(); return s ? tool('again', 'Meine Fehler', s, () => app.navigate('fehler')) : null; };
/** Explaining videos: the core list first, in the order of the path. */
const videoTool = () => { const V = D.learn?.videos; return V ? tool('play', 'Videos', `${new Set(Object.values(V).flat().map((v) => v.id)).size} Erklärvideos`, () => app.navigate('videos')) : null; };
function videos() {
  const V = D.learn?.videos; if (!V) return void app.navigate('home'); const list = pathOrder(topics()), core = (t) => (t.core ?? -1) >= 0;
  app.setPage(head('Videos'), ...videosPage({ groups: [['Kernliste', 'Zuerst diese.', list.filter(core)], ['Danach', 'Nur, wenn Zeit bleibt.', list.filter((t) => !core(t))]], videos: V, store, open: (id) => toTopic(id) }));
}
/** A new task of a topic that the page can check, for the training of own mistakes. */
function checkedTask(id) {
  const g = gens[id]; if (!g) return null; const seed = newSeed(), t = pick(g)(seed), w = genWidget(t), sh = sheetOf(id); if (sh) w.q.append(sh);
  return { w, badge: originBadge('derived', 'Neue Zahlen'), done: (r, min) => attempt(id, 'solo', `${t.type}:${seed}`, r.got, r.max, r.firstError, min) };
}

/* ---------- start ---------- */
async function start() {
  const main = document.getElementById('app'), drawn = MA ? loadMath() : null, styled = errStyle();
  D = await loadData('data.json', main); await drawn; await styled; if (MA) G = await import('./basics.js').then(async (m) => { await m.loadStyle(); return m; }).catch((e) => { console.warn('Grundlagen fehlen:', e.message); return null; });
  const years = new Set(D.protocol.map((p) => p.year));
  BP = { totalPts: S.points, examCount: Math.max(1, D.examCount || years.size), types: D.types.map((t) => ({ ...t, years: t.years || [], examPts: Number(t.points) || 4, freq: Math.max(t.deck ? 3 : 1, (t.years || []).length), inExam: t.priority <= 2 })) };
  const sum = BP.types.filter((t) => t.inExam).reduce((s, t) => s + t.examPts * Math.min(1, t.freq / BP.examCount), 0) || 1;
  BP.rawSum = sum;
  BP.totalPts = S.points;
  app = createShell({ brand: S.short, subtitle: 'Klausurtrainer', store, swPath: '../sw.js',
    nav: [{ id: 'home', label: 'Start' }, ...(G ? [{ id: 'basics', label: 'Grundlagen' }] : MA ? [{ id: 'errors', label: 'Fehlertraining', short: 'Fehler' }] : []), D.learn ? { id: 'quiz', label: 'Schnellrunde', short: 'Runde' } : { id: 'cards', label: 'Karteikarten', short: 'Karten' }, { id: 'mock', label: 'Probeklausur', short: 'Klausur' }, { id: 'sheet', label: S.sheet ? 'Spickzettel' : 'Merkblatt', short: S.sheet ? 'Zettel' : 'Merkblatt' }, { id: 'help', label: 'Hilfe' }],
    parents: { train: 'home', intro: 'home', videos: 'home', cards: D.learn ? 'home' : 'cards', mixed: 'home', papier: 'home', fehler: 'home', eingetragen: 'home', ...(G ? { errors: 'basics' } : {}) },
    routes: { home, endspurt: () => { store.setSetting('way', 'endspurt'); location.replace('#home'); }, weiter: jump, help, intro, videos, quiz, train, mixed, cards, mock, sheet, errors, basics, fehler: (p) => own.page(p), papier: paperBack, eingetragen: () => app.navigate('home') } });
  own = createErrors({ store, app, head, date: S.date, learn: D.learn, lang: S.lang, title: (id) => { const t = typeOf(id); return t ? shortTitle(t.title) : null; }, toTopic, drills: MA, task: checkedTask, pic: (id) => tutor.pic?.(id) });
  tutor = createTutor({ subject: S, store, data: D, skills: MA ? SKILLS.map(({ id, title }) => ({ id, title })) : [] }); await tutor.ready;
  await attachSync(store, () => { planned = null; tutor.refresh(); if (!location.hash || ['#home', '#fehler'].includes(location.hash)) app.renderRoute(); });
  app.renderRoute();
}
start().catch((e) => { document.getElementById('app').replaceChildren(h('section', { class: 'card lock' }, h('span', { class: 'mark soft' }, icon('cloud', 30)), h('h1', {}, 'Die Daten konnten nicht geladen werden.'), h('p', { class: 'hint' }, e.message), h('p', {}, 'Meistens fehlt nur kurz das Internet. Dein Fortschritt ist gespeichert.'), h('div', { class: 'row' }, ibtn('again', 'Neu laden', () => location.reload(), 'primary big')))); });
export { checkField, masteryProgress };

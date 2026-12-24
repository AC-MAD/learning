/**
 * A small tutor for every topic. It gets the topic's own lesson, the page that is open and the current task,
 * keeps one talk per topic (store.chat, synced) and answers through the tutor server.
 * trainer.js only reports: at(topic, mode), task(widget), ask(topic, widget) for the marked exam. The rest is read from the page.
 */
import { h } from './ui.js';
import { icon } from './icons.js';
import { rich, questionsOf } from './walk.js';
import { showAnswer, rubricOf } from './answer.js';
import { loginToken } from './sync.js';
import { TUTOR } from './tutor-url.js';

const MAX = { brief: 9000, page: 5000, task: 4000, text: 1500, messages: 10 };

/* ---------- answer text: the one place where it becomes nodes ---------- */
/** Models write lists and headings in many ways; this brings them to "- ", "1. " and **bold**. */
export function tidy(s) {
  const t = String(s ?? '').replace(/\r/g, '').replace(/^[ \t]*[*•][ \t]+/gm, '- ').replace(/^[ \t]+(?=(?:- |\d+[.)] ))/gm, '').replace(/^(\d+)\) /gm, '$1. ')
    .replace(/^#{1,6}[ \t]+(.*)$/gm, (_, x) => `**${x.replace(/\*\*/g, '')}**`).replace(/`([^`\n]+)`/g, '$1').replace(/\n{2,}(?=(?:- |\d+\. ))/g, '\n');
  const i = (t.match(/\*\*/g) || []).length % 2 ? t.lastIndexOf('**') : -1; // bold that is not closed yet while the answer comes in
  return i < 0 ? t : t.slice(0, i) + t.slice(i + 2);
}
/** Every answer goes through here. Text nodes only; whatever rich() learns to draw, such as formulas, works here too. */
export const renderAnswer = (text) => rich(tidy(text));

/* ---------- plain text for the server ---------- */
/** Shortens at the end of a line or sentence, never longer than n. */
export function cut(s, n) {
  s = String(s ?? '').trim(); if (s.length <= n) return s;
  const p = s.slice(0, n - 2), i = Math.max(p.lastIndexOf('\n'), p.lastIndexOf('. ') + 1);
  return (i > n * 0.6 ? p.slice(0, i) : p.slice(0, Math.max(p.lastIndexOf(' '), n * 0.5))).trimEnd() + ' …';
}
const li = (a) => [].concat(a || []).map((x) => '- ' + x).join('\n'), ol = (a) => [].concat(a || []).map((x, i) => `${i + 1}. ${x}`).join('\n');
const part = (name, s) => (s ? `${name}:\n${s}` : ''), join = (a, sep = '\n\n') => a.filter(Boolean).join(sep);
const flat = (v) => (v == null ? '' : typeof v !== 'object' ? String(v) : Array.isArray(v) ? v.map(flat).join('\n') : Object.entries(v).map(([k, x]) => `${k}: ${flat(x)}`).join('\n'));
const rows = (t) => (t ? [t.head, ...t.rows].map((r) => r.join(' | ')).join('\n') : '');
const figText = (f) => (!f ? '' : f.k === 'cmp' ? rows({ head: f.h, rows: f.r }) : f.k === 'flow' || f.k === 'stack' ? f.n.map((x) => [].concat(x).slice(0, 2).filter(Boolean).join(': ')).join(f.k === 'flow' ? ' → ' : '\n') : f.cap || '');
const askText = (q) => `${q[0]}\n  Richtig: ${q[1][0]}${q[2] ? `\n  Grund: ${q[2]}` : ''}`;

/** What the tutor knows about its topic, only from the data of this topic, most useful things first. */
export function briefOf(D, t) {
  const W = D.learn?.walk?.[t.id], L = D.lessons?.[t.id], cards = (D.knowledge || []).filter((k) => (k.types || []).includes(t.id));
  return cut(join([`Thema: ${t.title}`, t.ev?.text ? `In der Klausur: ${t.ev.text}${t.examPts ? `, etwa ${t.examPts} Punkte` : ''}` : '',
    part('Regeln', ol(W?.r)), W?.m || L?.trick ? `Merksatz: ${W?.m || L.trick}` : '', part('So geht man vor', ol(L?.steps)),
    part('Typische Fehler', li([...(L?.mistakes || []), ...cards.flatMap((k) => k.pitfalls || [])])),
    part('Erklärung', (W?.s || []).map(([hd, x, fig]) => join([`# ${hd}`, x, ...[].concat(fig || []).map(figText)], '\n')).join('\n')),
    part('Fragen mit Antwort und Grund', li(questionsOf(D.learn, t.id).map(askText))),
    L ? join([`Worum es geht: ${L.about}`, `Gegeben ist: ${L.get}`, `Abzugeben ist: ${L.give}`, part('Wörter', li((L.words || []).map(([a, b]) => `${a}: ${b}`))), part('Beispiel', L.example)], '\n') : '',
    ...cards.map((k) => join([`Karte: ${k.title}`, flat(k.explain), k.example ? `Beispiel: ${flat(k.example)}` : '', k.mnemonic && k.mnemonic !== W?.m ? `Merksatz: ${k.mnemonic}` : ''], '\n')),
    part('Prüfungsfragen', li(cards.flatMap((k) => k.questions || []).map((q) => `${q.q ?? q.question} Antwort: ${flat(q.a ?? q.answer)}`)))]), MAX.brief);
}

const stepText = (s) => (typeof s === 'string' ? s : join([s.do, rows(s.tab), s.why ? `(${s.why})` : ''], '\n'));
/** One task with everything that belongs to its solution. x: { task } from a generator or { it } from the exam collection */
export function taskText(D, { task: g, it }, max = MAX.task) {
  if (g) return cut(join([`Aufgabe:\n${g.prompt}`, rows(g.table), part('Gesucht, mit der richtigen Antwort', li(g.fields.map((f) => `${f.label}: ${showAnswer(f)}`))), part('Lösungsweg', ol((g.steps || []).map(stepText))), g.trap ? `Typischer Fehler: ${g.trap}` : '']), max);
  if (!it) return '';
  const b = it.needs && (D.protocol || []).find((p) => p.id === it.needs);
  return cut(join([b ? cut(`Aufgabenteil davor:\n${flat(b.prompt)}\nErgebnis davon:\n${flat(b.solution)}`, max / 4) : '', `Aufgabe:\n${flat(it.prompt)}`, it.given?.rows ? part('Gegebene Tabelle', it.given.rows.map((r) => r.join(' | ')).join('\n')) : '',
    part('Musterlösung', flat(it.solution)), part('Lösungsweg', ol((it.steps || []).map(stepText))), part('Dafür gibt es Punkte', li(rubricOf(it, Number(it.points) || 0).map((r) => r.label + (r.pts ? ` (${String(r.pts).replace('.', ',')} P.)` : ''))))]), max);
}

/* ---------- reading the page ---------- */
const seen = (el) => (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0);
const SKIP = '.fx-top, .btn, .alt, .pad-bar, .pad-canvas, .vh, script, style, .rubric-sum', BLOCK = /^(P|DIV|LI|H[1-6]|SECTION|TABLE|TR|OL|UL|DL|DT|DD|LABEL|DETAILS|SUMMARY|FIGURE|FIGCAPTION|PRE|BUTTON|HEADER)$/;
/** Text of an element; a drawn formula gives what was typed, not its parts. */
const typed = (el) => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('.mx').forEach((m) => m.replaceWith(m.dataset.t || '')); return c.textContent; };
/** Visible text of an element with typed and chosen answers. Formulas give their source text. */
export function readPage(root) {
  let out = '';
  const go = (n) => {
    if (n.nodeType === 3) { out += getComputedStyle(n.parentElement).whiteSpace.startsWith('pre') ? n.data : n.data.replace(/\s+/g, ' '); return; }
    if (n.nodeType !== 1) return;
    if (n.matches('.mx')) { out += n.dataset.t || ''; return; }
    if (n.matches(SKIP) || (n.getAttribute('aria-hidden') === 'true' && n.tagName !== 'svg') || !seen(n)) return;
    if (n.tagName === 'svg') { const t = [n.getAttribute('aria-label'), ...[...n.querySelectorAll('text')].map((x) => x.textContent)].filter(Boolean).join(', '); if (t) out += ` (Bild: ${t}) `; return; }
    if (n.type === 'checkbox') { out += n.checked ? '[x] ' : '[ ] '; return; }
    if (n.type === 'radio') { out += n.checked ? '[gewählt] ' : ''; return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) { out += ` [${n.value.trim() ? 'eingetragen: ' + n.value.trim() : 'noch leer'}] `; return; }
    if (n.tagName === 'SUP') out += '^'; if (n.tagName === 'SUB') out += '_';
    const block = BLOCK.test(n.tagName); if (block) out += '\n';
    n.childNodes.forEach(go);
    if (n.matches('.tag, .src-note, .origin-wrap, .rubric-tx, i')) out += ' '; if (n.matches('.qz-o')) out += n.matches('.sel') ? ' [gewählt]' : n.matches('.ok') ? ' [richtig]' : n.matches('.no') ? ' [gewählt, falsch]' : '';
    if (/^T[DH]$/.test(n.tagName) && n.nextElementSibling) out += ' | '; if (block) out += '\n';
  };
  go(root); return out.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
}
const MODE = { verstehen: 'Erklärung lesen, ein Bildschirm nach dem anderen', gefuehrt: 'Zusammen lösen, die Schritte werden einzeln aufgedeckt', solo: 'Allein lösen', kurz: 'Kurze Rechnung zum Festigen', original: 'Echte Klausuraufgabe allein lösen', test: 'Schwere Aufgabe ohne Hilfe, schon geprüft', kern: 'Endspurt, das Wichtigste auf einer Seite', korrektur: 'Korrektur der Probeklausur' };

/* ---------- questions to tap ---------- */
const TAPS = { lesson: ['Erklär es einfacher', 'Ein Beispiel', 'Wozu brauche ich das?'], quiz: ['Was will die Frage?', 'Erklär es einfacher', 'Ein Beispiel'], task: ['Was will die Aufgabe?', 'Womit fange ich an?', 'Welche Regel brauche ich?'],
  guided: ['Was will die Aufgabe?', 'Was kommt als Nächstes?', 'Warum dieser Schritt?'], done: ['Erklär die Lösung einfacher', 'Woran erkenne ich so eine Aufgabe?', 'Worauf achte ich in der Klausur?'], wrong: ['Was war mein Fehler?', 'Erklär die Lösung einfacher', 'Wie merke ich mir das?'], kern: ['Erklär es einfacher', 'Was will die Aufgabe?', 'Was muss ich auswendig können?'] };
const AFTER = ['Kürzer', 'Beispiel', 'Warum?'];
const SAY = { off: 'Du bist gerade offline. Deine Frage bleibt hier stehen.', net: 'Der Tutor ist gerade nicht erreichbar. Versuch es gleich nochmal.', busy: 'Der Tutor ist gerade überlastet. Versuch es in einer Minute nochmal.', limit: 'Gerade sind keine Fragen mehr frei. Versuch es später nochmal.', login: 'Die Anmeldung beim Tutor hat nicht geklappt. Lade die Seite neu.', long: 'Das war zu lang. Kürze deine Frage etwas.', bad: 'Diese Frage kam nicht an. Schreib sie etwas anders.' };
class Trouble extends Error { constructor(kind) { super(kind); this.kind = SAY[kind] ? kind : 'busy'; } }

export function createTutor({ subject, store, data }) {
  const main = document.getElementById('app'), $ = (s) => (cur?.card || main).querySelector(s), any = (s) => [...(cur?.card || main).querySelectorAll(s)].some(seen);
  const live = new Map(), drafts = new Map(); // running answers and unsent text, both per topic
  let token = null, styled = false, cur = null, open = false, n = 0, view = null, from = null, lastPlace = '', timer = 0;

  /* ---------- where am I ---------- */
  const shown = () => (cur.card ? true : $('.steps.big') ? !$('.think') : any('.after .sol, .task-a > .sol, .kern .sol'));
  const lessonQ = () => { const f = (s) => String(s ?? '').replace(/[^\p{L}\d]/gu, ''), hd = f(typed($('.pl-text h2'))); return $('.play .qz') ? data.learn?.walk?.[cur.id]?.s.find((s) => s[3] && f(s[0]) === hd)?.[3] || null : null; };
  /** hide: there is an open task and its solution is not on the page yet */
  function now() {
    if (cur.mode !== 'verstehen') return { kind: cur.mode === 'kern' ? 'kern' : !cur.task ? 'lesson' : shown() ? (any('.fb-box.bad, .no-t') ? 'wrong' : 'done') : $('.steps.big') && $('.steps.big').children.length ? 'guided' : 'task', task: cur.task, hide: Boolean(cur.task) && !shown() };
    if (cur.task && $('.play .paper')) return { kind: 'task', task: cur.task, hide: true };
    const q = lessonQ(), asks = any('.play .qz-o:not(:disabled)'); return { kind: asks ? 'quiz' : 'lesson', task: q ? 'Frage auf der Seite: ' + askText(q) : null, hide: asks };
  }
  const usable = () => Boolean(TUTOR && token && styled && cur) && (cur.card ? cur.card.isConnected : location.hash.startsWith('#train/') && (cur.mode !== 'test' || shown()));
  const place = () => `${n}|${$('h2')?.textContent}|${now().hide}`;
  const talk = (id = cur.id) => store.state.chat?.[id] || [];
  function pageText() {
    const root = cur.card || main, f = [...root.querySelectorAll('.field, .task-a textarea, .free textarea')].filter(seen).map((x) => { const i = x.matches('.field') ? x.querySelector('.opts, input, select') : x; return `- ${typed(x.querySelector?.('.label, label')) || 'Antwort'}: ${i?.value.trim() || 'noch leer'}`; });
    const res = [...root.querySelectorAll('.fb-box, .result h2, .result p, .fields .no-t, .rubric-sum')].filter(seen).map((x) => (x.matches('.rubric-sum') ? '- selbst bewertet: ' : x.closest('.field') ? `- ${typed(x.closest('.field').querySelector('.label, label'))}: ` : '- ') + readPage(x).replace(/\s+/g, ' ').trim());
    return cut(join([`Modus: ${MODE[cur.mode] || cur.mode}${main.querySelector('.fx-n .vh') ? `, Bildschirm ${main.querySelector('.fx-n .vh').textContent}` : ''}`, $('h2') && seen($('h2')) ? `Überschrift: ${typed($('h2'))}` : '',
      f.length ? 'Bisher eingetragen:\n' + cut(f.join('\n'), 1600) : '', res.length ? 'Ergebnis nach dem Prüfen:\n' + cut(res.join('\n'), 900) : '', any('.pad-canvas') ? 'Das Zeichenfeld und Papier sind hier nicht zu sehen.' : '', 'Auf der Seite steht:\n' + readPage(root)], '\n'), MAX.page);
  }
  function request(c, q) {
    const s = now(), msgs = [...talk(c.id), { role: 'user', text: q }].slice(-MAX.messages).map((m) => ({ role: m.role, text: cut(m.text, MAX.text) }));
    while (msgs[0].role !== 'user') msgs.shift();
    const list = [].concat(s.task || []), task = typeof s.task === 'string' ? cut(s.task, MAX.task) : list.map((x, i) => (list.length > 1 ? `Aufgabe ${i + 1} von ${list.length}\n` : '') + taskText(data, x, Math.floor(MAX.task / list.length) - 30)).join('\n\n');
    return { subject: subject.id, topic: c.id, title: c.title, lang: subject.lang === 'en' ? 'en' : 'de', brief: briefOf(data, c.t), page: pageText(), task: task || null, hide: s.hide, messages: msgs };
  }

  /* ---------- talking to the server ---------- */
  async function stream(body, ctrl, onText) {
    let quiet; const alive = () => { clearTimeout(quiet); quiet = setTimeout(() => ctrl.abort('slow'), 30000); };
    try {
      if (navigator.onLine === false) throw new Trouble('off');
      alive(); const res = await fetch(TUTOR + '/v1/ask', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body), signal: ctrl.signal });
      if (!res.ok) throw new Trouble({ 400: 'bad', 401: 'login', 413: 'long', 429: 'limit' }[res.status] || 'busy');
      const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '', text = '';
      for (;;) {
        const { done, value } = await rd.read(); alive(); buf += dec.decode(value, { stream: !done }); const lines = buf.split('\n'); buf = done ? '' : lines.pop();
        for (const l of lines) {
          if (!l.startsWith('data:')) continue; let d; try { d = JSON.parse(l.slice(5)); } catch { continue; }
          if (d.error) throw new Trouble(d.error); if (d.t) onText((text += d.t)); if (d.done) { if (!text.trim()) throw new Trouble('busy'); return { text: text.trim(), left: d.left }; }
        }
        if (done) throw new Trouble('net'); // cut off in the middle
      }
    } catch (e) { throw e instanceof Trouble ? e : new Trouble(navigator.onLine === false ? 'off' : 'net'); } finally { clearTimeout(quiet); }
  }
  async function send(q) {
    q = q.trim().slice(0, MAX.text); if (!q || !usable() || live.has(cur.id)) return;
    const c = cur, asked = Date.now(), before = now().hide, help = c.help, run = { q, text: '', ctrl: new AbortController(), place: place() }, body = request(c, q);
    live.set(c.id, run); c.error = c.left = ''; drafts.delete(c.id); view.input.value = ''; draw(); toEnd();
    try {
      const { text, left } = await stream(body, run.ctrl, (t) => { if (!run.text && before && help) { help(); if (c.help === help) c.used = true; } run.text = t; if (cur?.id === c.id) grow(run); });
      if (live.get(c.id) !== run) return; // cleared in the meantime
      live.delete(c.id); store.addChat(c.id, q, text, asked); c.answered = run.place; if (left <= 5) c.left = left ? `Heute noch ${left} ${left === 1 ? 'Frage' : 'Fragen'}.` : 'Das war die letzte freie Frage für heute.';
      if (cur?.id === c.id) { cur.left = c.left; cur.answered = c.answered; draw(); if (open) view.say.textContent = view.log.lastElementChild?.textContent || ''; }
    } catch (e) {
      if (live.get(c.id) !== run) return;
      live.delete(c.id); const typed = cur?.id === c.id ? view.input.value : drafts.get(c.id) || '', back = typed && typed !== q ? `${q}\n${typed}` : q; drafts.set(c.id, back);
      if (cur?.id === c.id) { cur.error = SAY[e.kind] || SAY.net; view.input.value = back; size(); draw(); }
    }
  }

  /* ---------- panel ---------- */
  function build() {
    const note = h('p', { class: 'tut-note' }, 'Deine Frage und der Text dieser Seite gehen zur Antwort an Cloudflare. KI kann sich irren.'), log = h('div', { class: 'tut-log' }), taps = h('div', { class: 'tut-taps' }), body = h('div', { class: 'tut-b' }, note, log, taps);
    const title = h('h2', {}), again = h('button', { class: 'tut-new', type: 'button', onclick: clear }, 'Neu anfangen'), say = h('div', { class: 'vh', 'aria-live': 'polite' }), err = h('p', { class: 'tut-err', role: 'alert' }), rule = h('p', { class: 'tut-rule' });
    const input = h('textarea', { rows: 1, maxlength: MAX.text, placeholder: 'Deine Frage', 'aria-label': 'Deine Frage an den Tutor', enterkeyhint: 'send', oninput: size }), go = h('button', { class: 'tut-go', type: 'submit', 'aria-label': 'Frage senden' }, icon('send', 24, 2.4));
    const form = h('form', { class: 'tut-f', onsubmit: (e) => { e.preventDefault(); send(input.value); } }, input, go);
    const el = h('aside', { class: 'tut', tabindex: '-1', hidden: true }, h('header', { class: 'tut-h' }, title, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Tutor schließen', onclick: () => toggle(false) }, icon('cross'))), body, h('div', { class: 'tut-low' }, err, rule, form), say);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(input.value); } });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); if (!e.altKey) e.stopPropagation(); }); // keys typed here never answer a question of the page
    document.body.append(el); return { el, title, again, body, note, log, taps, err, rule, input, go, say };
  }
  function size() { const i = view.input; if (cur) drafts.set(cur.id, i.value); i.style.height = 'auto'; i.style.height = Math.min(150, i.scrollHeight) + 'px'; }
  const toEnd = () => { view.body.scrollTop = view.body.scrollHeight; }, atEnd = () => view.body.scrollHeight - view.body.scrollTop - view.body.clientHeight < 60;
  const pair = (m) => (m.role === 'user' ? h('p', { class: 'tut-q' }, h('span', { class: 'vh' }, 'Du: '), m.text) : h('div', { class: 'tut-a' }, renderAnswer(m.text)));
  function grow(run) { if (run.frame) return; run.frame = requestAnimationFrame(() => { run.frame = 0; if (live.get(cur?.id) !== run) return; const end = atEnd(); view.log.lastElementChild?.replaceChildren(...renderAnswer(run.text)); if (end) toEnd(); }); }
  function draw() {
    if (!view || !cur) return; const run = live.get(cur.id), old = talk(), end = atEnd(), s = now(), same = cur.answered && cur.answered === place();
    view.title.textContent = `Tutor: ${cur.title}`; view.el.setAttribute('aria-label', `Tutor: ${cur.title}`);
    view.log.replaceChildren(...old.map(pair), ...(run ? [pair({ role: 'user', text: run.q }), h('div', { class: 'tut-a' }, run.text ? renderAnswer(run.text) : h('p', { class: 'hint' }, 'Einen Moment …'))] : []));
    if (cur.left && !run) view.log.append(h('p', { class: 'hint' }, cur.left));
    if (old.length || run) view.body.append(view.again); else view.again.remove();
    view.taps.replaceChildren(...(run ? [] : old.length && same ? AFTER : TAPS[s.kind]).map((t) => h('button', { type: 'button', onclick: () => { send(t); view.el.focus({ preventScroll: true }); } }, t))); lastPlace = place();
    view.err.textContent = cur.error || ''; view.rule.textContent = cur.help && s.hide && !cur.used ? 'Fragst du vor dem Prüfen, zählt die Aufgabe als mit Hilfe gelöst.' : '';
    view.go.disabled = Boolean(run); if (end) toEnd();
  }
  function clear() {
    const b = view.again; if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Nochmal tippen: Gespräch löschen'; clearTimeout(timer); timer = setTimeout(calm, 4000); return; }
    calm(); const run = live.get(cur.id); live.delete(cur.id); run?.ctrl.abort(); store.clearChat(cur.id); cur.error = cur.left = cur.answered = ''; draw(); view.el.focus({ preventScroll: true });
  }
  const calm = () => { clearTimeout(timer); view.again.classList.remove('sure'); view.again.textContent = 'Neu anfangen'; };

  /** Opening makes the page narrower; what is being read stays where it is. */
  function toggle(on, by = null) {
    if (on && !view) { view = build(); fit(); }
    if (!view || (on === open && !by)) return;
    const bar = main.querySelector('.fx-top')?.getBoundingClientRect().bottom || 0, spot = [...main.querySelectorAll('h2, p, li, .q, .field, .qz-o, textarea')].find((x) => x.getBoundingClientRect().top >= bar && seen(x)), y = spot?.getBoundingClientRect().top, moved = on !== open;
    open = on; view.el.hidden = !on; document.body.classList.toggle('tut-on', on);
    if (on) { if (by) from = by; view.input.value = drafts.get(cur.id) || ''; size(); calm(); draw(); toEnd(); }
    if (moved) { dispatchEvent(new Event('resize')); if (spot?.isConnected) scrollBy(0, spot.getBoundingClientRect().top - y); }
    if (on) (matchMedia('(hover: hover) and (pointer: fine)').matches ? view.input : view.el).focus({ preventScroll: true });
    else { const back = from?.isConnected ? from : main.querySelector('.tut-open'); if (view.el.contains(document.activeElement) || document.activeElement === document.body) back?.focus({ preventScroll: true }); from = null; }
    refresh();
  }
  /** The keyboard of the iPad lies over the page: the panel ends above it. */
  function fit() {
    const v = window.visualViewport, st = document.documentElement.style; if (!v) return;
    const set = () => { const zoom = v.scale > 1.02, low = zoom ? 0 : Math.max(0, innerHeight - v.height - v.offsetTop), end = view && atEnd(); st.setProperty('--tut-top', `${zoom ? 0 : v.offsetTop}px`); st.setProperty('--tut-low', `${low}px`); st.setProperty('--tut-vh', `${zoom ? innerHeight : v.height}px`); if (end && open) toEnd(); };
    v.addEventListener('resize', set); v.addEventListener('scroll', set); set();
  }

  /* ---------- keeping up with the page ---------- */
  function refresh() {
    const ok = usable(), bar = main.querySelector('.fx-e'), b = main.querySelector('.tut-open');
    if (!ok) { b?.remove(); if (open) toggle(false); return; }
    if (cur.card) b?.remove(); else if (bar && !b) bar.append(button());
    main.querySelector('.tut-open')?.setAttribute('aria-expanded', String(open));
    if (open && lastPlace !== place()) draw(); else if (open) view.rule.textContent = cur.help && now().hide && !cur.used ? view.rule.textContent : '';
  }
  const label = () => [icon('ask', 22, 2), h('span', {}, 'Fragen')];
  function button() { const b = h('button', { class: 'tut-open', type: 'button', 'aria-expanded': 'false', 'aria-label': 'Fragen: Tutor zu diesem Thema', onclick: () => toggle(!open, b) }, label()); return b; }
  function enter(t, mode, more = {}) {
    if (cur && view && open) drafts.set(cur.id, view.input.value);
    const other = cur?.id !== t.id; cur = { id: t.id, title: t.title, t, mode, task: null, ...more }; n++;
    if (view && other) { view.input.value = drafts.get(t.id) || ''; calm(); size(); draw(); toEnd(); }
  }

  let frame = 0; if (TUTOR) new MutationObserver(() => { frame ||= requestAnimationFrame(() => { frame = 0; refresh(); }); }).observe(main, { childList: true, subtree: true });
  addEventListener('hashchange', () => { if (open && !matchMedia('(min-width: 1000px)').matches) toggle(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && !document.querySelector('dialog[open]')) toggle(false); });
  // the page never waits for the tutor: only for the login on this device, the button comes once its style is there
  const ready = (TUTOR ? loginToken() : Promise.resolve(null)).then((k) => { if (!k) return; token = k; document.head.append(h('link', { rel: 'stylesheet', href: new URL('./tutor.css', import.meta.url).href, onload: () => { styled = true; refresh(); } })); });

  return {
    ready, refresh: () => { refresh(); if (open) draw(); }, on: () => Boolean(token),
    /** A topic page was opened. */
    at: (t, mode) => enter(t, mode),
    /** The page shows this task; x: widget, { it }, { task } or a list of them. help: called when a question is answered before checking. */
    task(x, help = null) { if (!cur) return; Object.assign(cur, { task: x, help, used: false, error: '', card: null }); n++; },
    /** Button for one task of a marked exam. */
    ask(t, x) { if (!token || !t) return null; const b = h('button', { class: 'btn sm tut-one', type: 'button', onclick: () => { enter(t, 'korrektur', { task: x, card: b.closest('.card') }); toggle(true, b); } }, label()); return b; },
  };
}

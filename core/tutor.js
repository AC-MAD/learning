/**
 * A small tutor for every topic. It gets the topic's own lesson, the page that is open and the current task,
 * keeps one talk per topic (store.chat, synced) and answers through the tutor server.
 * trainer.js only reports: at(topic, mode), task(widget), ask(topic, widget) for the marked exam. The rest is read from the page.
 * How a question travels, also from the phone to here, is in ask.js; this file is the panel and what it knows about the page.
 */
import { h } from './ui.js';
import { icon } from './icons.js';
import { openSheet } from './focus.js';
import { sealer } from './sync.js';
import { memory } from './errbook.js';
import { keep } from './media.js';
import { MAX, SAY, CHECK, askText, briefOf, freeBrief, cut, join, taskText, createAsker, createComposer, createTalkView } from './ask.js';
import { TUTOR } from './tutor-url.js';
export { renderAnswer } from './ask.js';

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
const MODE = { verstehen: 'Erklärung lesen, ein Bildschirm nach dem anderen', gefuehrt: 'Zusammen lösen, die Schritte werden einzeln aufgedeckt', solo: 'Allein lösen', kurz: 'Kurze Rechnung zum Festigen', original: 'Echte Klausuraufgabe allein lösen', test: 'Schwere Aufgabe allein lösen', kern: 'Endspurt, das Wichtigste auf einer Seite', korrektur: 'Korrektur der Probeklausur' };

/* ---------- questions to tap ---------- */
const TAPS = { lesson: ['Erklär es einfacher', 'Ein Beispiel', 'Wozu brauche ich das?'], quiz: ['Was will die Frage?', 'Erklär es einfacher', 'Ein Beispiel'], task: ['Was will die Aufgabe?', 'Womit fange ich an?', 'Welche Regel brauche ich?'],
  guided: ['Was will die Aufgabe?', 'Was kommt als Nächstes?', 'Warum dieser Schritt?'], done: ['Erklär die Lösung einfacher', 'Woran erkenne ich so eine Aufgabe?', 'Worauf achte ich in der Klausur?'], wrong: ['Was war mein Fehler?', 'Erklär die Lösung einfacher', 'Wie merke ich mir das?'], kern: ['Erklär es einfacher', 'Was will die Aufgabe?', 'Was muss ich auswendig können?'] };
const AFTER = ['Kürzer', 'Beispiel', 'Warum?'], READY = new Set([...Object.entries(TAPS).flatMap(([k, l]) => (k === 'wrong' ? [] : l)), ...AFTER]);

export function createTutor({ subject, store, data, skills = [] }) {
  const main = document.getElementById('app'), $ = (s) => (cur?.card || main).querySelector(s), any = (s) => [...(cur?.card || main).querySelectorAll(s)].some(seen);
  const drafts = new Map(), noted = new Set(); // unsent text and photos per topic; answers already looked through for a mistake
  let asker = null, talkView = null, styled = false, cur = null, open = false, n = 0, view = null, from = null, lastPlace = '', timer = 0, dirty = true, desk = null, deskAt = '', tried = false;

  /* ---------- where am I ---------- */
  const shown = () => (cur.card ? true : $('.steps.big') ? !$('.think') : any('.after .sol, .task-a > .sol, .kern .sol'));
  const lessonQ = () => { const f = (s) => String(s ?? '').replace(/[^\p{L}\d]/gu, ''), hd = f(typed($('.pl-text h2'))); return $('.play .qz') ? data.learn?.walk?.[cur.id]?.s.find((s) => s[3] && f(s[0]) === hd)?.[3] || null : null; };
  /** hide: there is an open task and its solution is not on the page yet */
  function now() {
    if (cur.mode !== 'verstehen') return { kind: cur.mode === 'kern' ? 'kern' : !cur.task ? 'lesson' : shown() ? (any('.fb-box.bad, .no-t') ? 'wrong' : 'done') : $('.steps.big') && $('.steps.big').children.length ? 'guided' : 'task', task: cur.task, hide: Boolean(cur.task) && !shown() };
    if (cur.task && $('.play .paper')) return { kind: 'task', task: cur.task, hide: true };
    const q = lessonQ(), asks = any('.play .qz-o:not(:disabled)'); return { kind: asks ? 'quiz' : 'lesson', task: q ? 'Frage auf der Seite: ' + askText(q) : null, hide: asks };
  }
  const usable = () => Boolean(asker && styled && cur) && (cur.card ? cur.card.isConnected : location.hash.startsWith('#train/'));
  const place = () => `${n}|${$('h2')?.textContent}|${now().hide}`, exam = () => Boolean(main.querySelector('.timer'));
  const talk = (id = cur.id) => store.state.chat?.[id] || [], running = () => asker.runs(cur.id, subject.id);
  function pageText() {
    const root = cur.card || main, f = [...root.querySelectorAll('.field, .task-a textarea, .free textarea')].filter(seen).map((x) => { const i = x.matches('.field') ? x.querySelector('.opts, input, select') : x; return `- ${typed(x.querySelector?.('.label, label')) || 'Antwort'}: ${i?.value.trim() || 'noch leer'}`; });
    const res = [...root.querySelectorAll('.fb-box, .result h2, .result p, .fields .no-t, .rubric-sum')].filter(seen).map((x) => (x.matches('.rubric-sum') ? '- selbst bewertet: ' : x.closest('.field') ? `- ${typed(x.closest('.field').querySelector('.label, label'))}: ` : '- ') + readPage(x).replace(/\s+/g, ' ').trim());
    return cut(join([`Modus: ${MODE[cur.mode] || cur.mode}${main.querySelector('.fx-n .vh') ? `, Bildschirm ${main.querySelector('.fx-n .vh').textContent}` : ''}`, $('h2') && seen($('h2')) ? `Überschrift: ${typed($('h2'))}` : '',
      f.length ? 'Bisher eingetragen:\n' + cut(f.join('\n'), 1600) : '', res.length ? 'Ergebnis nach dem Prüfen:\n' + cut(res.join('\n'), 900) : '', any('.pad-canvas') ? 'Das Zeichenfeld und Papier sind hier nicht zu sehen.' : '', 'Auf der Seite steht:\n' + readPage(root)], '\n'), MAX.page);
  }
  const lang = subject.lang === 'en' ? 'en' : 'de';
  /** Everything an answer to the open page needs, also for another device that has to answer in place of this one. */
  function context() {
    const s = now(), list = [].concat(s.task || []), task = typeof s.task === 'string' ? cut(s.task, MAX.task) : list.map((x, i) => (list.length > 1 ? `Aufgabe ${i + 1} von ${list.length}\n` : '') + taskText(data, x, Math.floor(MAX.task / list.length) - 30)).join('\n\n');
    return { v: 1, subject: subject.id, topic: cur.id, title: cur.title, lang, mode: cur.mode, hide: s.hide, brief: briefOf(data, cur.t), page: pageText(), task: task || null, skills, known: memory(store, cur.id), help: Boolean(cur.help && s.hide && !cur.used) };
  }
  function onDesk() { if (!usable() || exam()) return (desk = null); const p = place(); if (dirty || p !== deskAt || !desk) { dirty = false; deskAt = p; desk = context(); } return desk; }
  const here = (run) => usable() && !exam() && run.subject === subject.id && run.topic === cur.id;

  /* ---------- questions from here and from other devices ---------- */
  function send(q, pics = []) {
    if (!usable() || running().length) return false;
    cur.error = cur.left = ''; asker.ask({ subject: subject.id, topic: cur.id, title: cur.title, q, pics, alone: true, ctx: context() }); draw(); toEnd(); return true;
  }
  const helped = (c) => { if (c.help) { const f = c.help; f(); if (c.help === f) c.used = true; } };
  const on = {
    changed(run) { if (view && cur && run.topic === cur.id && run.subject === subject.id) draw(); },
    grew(run) { if (!view || cur?.id !== run.topic || run.frame) return; run.frame = requestAnimationFrame(() => { run.frame = 0; if (!running().includes(run)) return; const end = atEnd(); talkView.grow(run); if (end) toEnd(); }); },
    /** The first word of an answer before checking makes the task one that was solved with help. */
    begin(run) { if (!here(run)) return null; const c = cur, before = now().hide; run.place = place(); run.cur = c; return before ? () => helped(c) : null; },
    opened() { toggle(true, null, true); toEnd(); },
    done(run, a, { fresh }) {
      const same = cur?.id === run.topic && run.subject === subject.id; let left = ''; if (run.mine && a.left <= 5) left = a.left ? `Heute noch ${a.left} ${a.left === 1 ? 'Frage' : 'Fragen'}.` : 'Das war die letzte freie Frage für heute.';
      if (same) { cur.left = left; if (run.place && run.cur === cur) cur.answered = run.place; }
      if (here(run)) { if (!run.place && fresh && run.tq >= cur.since) { if (now().hide) helped(cur); cur.answered = place(); if (!run.mine) on.opened(); } if (open) view.say.textContent = a.text; } else if (fresh && !exam() && !(same && open)) quiet(run, a);
    },
    failed(run, kind) {
      const back = run.mine && kind !== 'gone', same = cur?.id === run.topic && run.subject === subject.id;
      if (same && view && kind !== 'gone') cur.error = SAY[kind] || SAY.busy; if (!back) return;
      if (same && view) return view.c.back(run.q, run.pics);
      const d = drafts.get(run.topic); drafts.set(run.topic, { text: join([run.q === CHECK && run.pics.length ? '' : run.q, d?.text], '\n'), pics: [...run.pics.filter((p) => p.blob).map((p) => ({ ...p, url: asker.room.hold(p.id, p.blob).url, ready: Promise.resolve() })), ...(d?.pics || [])] });
    },
  };
  /** An answer to something that is not open here: one line that waits, nothing jumps. */
  function quiet(run, a) {
    document.querySelector('.tut-line')?.remove();
    const see = () => { line.remove(); const once = { state: { chat: { [run.topic]: [{ t: run.tq, role: 'user', text: run.q, ...(run.pics.length ? { pics: run.pics.map((p) => p.id) } : {}) }, { t: a.ta, role: 'assistant', text: a.text, ...(a.read ? { read: a.read } : {}) }] }, errs: run.subject === subject.id ? store.state.errs : {} } };
      openSheet(run.title, h('div', { class: 'tut-log' }, talkView.nodes(once, run.topic, [])), h('a', { class: 'btn', href: `../fragen/#${run.subject}/${encodeURIComponent(run.topic)}` }, 'Dort weiterfragen')); };
    const line = h('div', { class: 'tut-line', role: 'status' }, h('p', {}, 'Deine Frage zu ', h('b', {}, run.title)), h('button', { class: 'btn sm primary', type: 'button', onclick: see }, 'Antwort ansehen'), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Hinweis schließen', onclick: () => line.remove() }, icon('cross', 20))); document.body.append(line);
  }

  /* ---------- panel ---------- */
  function build() {
    const note = h('p', { class: 'tut-note' }, 'Deine Frage, auch Foto und Ton, und der Text dieser Seite gehen zur Antwort an Cloudflare. KI kann sich irren.'), log = h('div', { class: 'tut-log' }), taps = h('div', { class: 'tut-taps' }), body = h('div', { class: 'tut-b' }, note, log, taps);
    const title = h('h2', {}), again = h('button', { class: 'tut-new', type: 'button', onclick: clear }, 'Neu anfangen'), say = h('div', { class: 'vh', 'aria-live': 'polite' }), err = h('p', { class: 'tut-err', role: 'alert' }), rule = h('p', { class: 'tut-rule' });
    const c = createComposer({ asker, onSend: send, say: (kind) => { cur.error = SAY[kind] || ''; err.textContent = cur.error; }, hint: () => `${subject.name}: ${cur.title}`, draft: () => `panel:${subject.id}/${cur.id}`, label: 'Deine Frage an den Tutor' });
    const el = h('aside', { class: 'tut', tabindex: '-1', hidden: true }, h('header', { class: 'tut-h' }, title, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Tutor schließen', onclick: () => toggle(false) }, icon('cross'))), body, h('div', { class: 'tut-low' }, err, rule, c.strip, c.form), say);
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); if (!e.altKey) e.stopPropagation(); }); // keys typed here never answer a question of the page
    document.body.append(el); return { el, title, again, body, note, log, taps, err, rule, c, say };
  }
  /** Follows a growing answer, but never pushes the beginning of the last question out of sight. */
  const low = () => { const b = view.body, max = b.scrollHeight - b.clientHeight, last = view.log.querySelector('.tut-t:last-of-type'); return last ? Math.min(max, last.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 6) : max; };
  const toEnd = () => { view.body.scrollTop = low(); }, atEnd = () => Math.abs(low() - view.body.scrollTop) < 60;
  const ruleText = (s) => (cur.help && s.hide && !cur.used ? 'Fragst du vor dem Prüfen, zählt die Aufgabe als mit Hilfe gelöst.' : '');
  function draw() {
    if (!view || !cur || !usable()) return; const runs = running(), old = talk(), end = atEnd(), s = now(), same = cur.answered && cur.answered === place(), last = old.at(-1), lastQ = old.at(-2);
    view.title.textContent = `Tutor: ${cur.title}`; view.el.setAttribute('aria-label', `Tutor: ${cur.title}`);
    view.log.replaceChildren(...talkView.nodes(store, cur.id, runs, { hide: s.hide }));
    if (cur.left && !runs.length) view.log.append(h('p', { class: 'hint' }, cur.left));
    if (old.length || runs.length) view.body.append(view.again); else view.again.remove();
    view.taps.replaceChildren(...(runs.length ? [] : old.length && same ? AFTER : TAPS[s.kind]).map((t) => h('button', { type: 'button', onclick: () => { view.c.send(t); view.el.focus({ preventScroll: true }); } }, t)));
    if (!runs.length && same && last?.role === 'assistant' && !lastQ?.pics && !READY.has(lastQ?.text) && !noted.has(last.t) && !talkView.errOf(store, last.t)) view.taps.append(book(last.t));
    lastPlace = place(); view.err.textContent = cur.error || ''; view.rule.textContent = ruleText(s); view.c.lock(runs.length > 0); if (end) toEnd();
  }
  /** Was the last answer about a mistake of his? Then it goes into the book. */
  function book(ta) {
    const c = cur, b = h('button', { type: 'button', class: 'book', onclick: async () => {
      b.disabled = true; b.textContent = 'Ich schaue nach …';
      try { const e = await asker.note({ subject: subject.id, topic: c.id, title: c.title }, skills); noted.add(ta); if (!e) c.left = 'Hier war kein eigener Fehler dabei.'; } catch (e) { c.error = SAY[e.kind] || SAY.net; }
      if (cur === c) draw();
    } }, 'Ins Fehlerheft'); return b;
  }
  function clear() {
    const b = view.again; if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Nochmal tippen: Gespräch löschen'; clearTimeout(timer); timer = setTimeout(calm, 4000); return; }
    calm(); asker.drop(cur.id, subject.id); store.clearChat(cur.id); cur.error = cur.left = cur.answered = ''; draw(); view.el.focus({ preventScroll: true });
  }
  const calm = () => { clearTimeout(timer); view.again.classList.remove('sure'); view.again.textContent = 'Neu anfangen'; };
  const pull = () => { const d = drafts.get(cur.id); view.c.set(d?.text, d?.pics); }, put = () => { if (cur && view) drafts.set(cur.id, { text: view.c.value, pics: view.c.pics }); };

  /** Opening makes the page narrower; what is being read stays where it is. still: opened by a question from elsewhere, the cursor stays in the answer he types. */
  function toggle(want, by = null, still = false) {
    if (want && !view) { view = build(); fit(); pull(); }
    if (!view || (want === open && !by)) return;
    const bar = main.querySelector('.fx-top')?.getBoundingClientRect().bottom || 0, spot = [...main.querySelectorAll('h2, p, li, .q, .field, .qz-o, textarea')].find((x) => x.getBoundingClientRect().top >= bar && seen(x)), y = spot?.getBoundingClientRect().top, moved = want !== open;
    open = want; view.el.hidden = !want; document.body.classList.toggle('tut-on', want); if (!want) view.c.stop();
    if (want) { if (by) from = by; view.c.size(); calm(); draw(); toEnd(); document.querySelector('.tut-line')?.remove(); }
    if (moved) { dispatchEvent(new Event('resize')); if (spot?.isConnected) scrollBy(0, spot.getBoundingClientRect().top - y); }
    if (want) { if (!still || document.activeElement === document.body) (matchMedia('(hover: hover) and (pointer: fine)').matches && !still ? view.c.input : view.el).focus({ preventScroll: true }); }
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
    if (open && lastPlace !== place()) draw(); else if (open) view.rule.textContent = view.rule.textContent && ruleText(now());
    if (!tried && !cur.card) { tried = true; keep.get(`panel:${subject.id}/${cur.id}`).then((d) => { if (d?.pics?.length && Date.now() - d.at < 30 * 60000 && usable()) { toggle(true); view.c.restore(); } }); } // iOS closed the page behind the camera
  }
  const label = () => [icon('ask', 22, 2), h('span', {}, 'Fragen')];
  function button() { const b = h('button', { class: 'tut-open', type: 'button', 'aria-expanded': 'false', 'aria-label': 'Fragen: Tutor zu diesem Thema', onclick: () => toggle(!open, b) }, label()); return b; }
  function enter(t, mode, more = {}) {
    const other = cur?.id !== t.id; if (other) { put(); view?.c.stop(); }
    cur = { id: t.id, title: t.title, t, mode, task: null, since: Date.now(), ...more }; n++; dirty = true; asker?.room.nudge(); if (view && other) { pull(); calm(); draw(); toEnd(); }
  }

  let frame = 0; if (TUTOR) { new MutationObserver(() => { dirty = true; frame ||= requestAnimationFrame(() => { frame = 0; refresh(); }); }).observe(main, { childList: true, subtree: true }); main.addEventListener('input', () => { dirty = true; }); }
  addEventListener('hashchange', () => { asker?.room.nudge(); if (open && !matchMedia('(min-width: 1000px)').matches) toggle(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && !document.querySelector('dialog[open]')) toggle(false); });
  // the page never waits for the tutor: only for the login on this device, the button comes once its style is there
  const ready = (TUTOR ? sealer() : Promise.resolve(null)).then((box) => {
    if (!box) return;
    asker = createAsker({ box, desk: onDesk, here, on, storeOf: (id) => (id === subject.id ? store : null),
      context: async (run, live) => { if (live) return context(); const t = data.types.find((x) => x.id === run.topic); return { lang, mode: '', hide: false, brief: t ? briefOf(data, t) : freeBrief(data, run.q || ''), page: '', task: null, skills, known: memory(store, run.topic) }; } });
    talkView = createTalkView({ room: asker.room, link: (id) => `#fehler/${id}/ueben`, changed: () => draw() });
    document.head.append(h('link', { rel: 'stylesheet', href: new URL('./tutor.css', import.meta.url).href, onload: () => { styled = true; refresh(); asker.start(); } }));
  });

  return {
    ready, refresh: () => { refresh(); if (open) draw(); }, on: () => Boolean(asker),
    /** A topic page was opened. */
    at: (t, mode) => enter(t, mode),
    /** The page shows this task; x: widget, { it }, { task } or a list of them. help: called when a question is answered before checking. */
    task(x, help = null) { if (!cur) return; Object.assign(cur, { task: x, help, used: false, error: '', card: null, since: Date.now() }); n++; dirty = true; if (open && cur.mode === 'test') toggle(false); }, // the hard task starts without him
    /** Address of a stored photo, for the page of a mistake; null if it is gone. */
    pic: async (id) => (await asker?.room.pic(id))?.url || null,
    /** Button for one task of a marked exam. */
    ask(t, x) { if (!asker || !t) return null; const b = h('button', { class: 'btn sm tut-one', type: 'button', onclick: () => { enter(t, 'korrektur', { task: x, card: b.closest('.card') }); toggle(true, b); } }, label()); return b; },
  };
}

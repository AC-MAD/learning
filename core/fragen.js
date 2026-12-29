/**
 * „Fragen“ (/fragen/#subject/topic): photo or voice from the phone to the task that is open on the other device, contract tasks/assistent.md 4.5.
 * Nothing open there: a topic or the whole subject, answered here. The talk is the one of the topic pages (store.chat), whole subject = topic "_frei".
 */
import { h } from './ui.js';
import { icon, subjectIcon } from './icons.js';
import { SUBJECTS, daysLeft } from './subjects.js';
import { CORE } from './topics.js';
import { createStore } from './store.js';
import { loadMath } from './math.js';
import { openSheet } from './focus.js';
import { loadData, readQuiet } from './vault.js';
import { sealer, syncAll } from './sync.js';
import { memory } from './errbook.js';
import { SAY, FREE, briefOf, freeBrief, createAsker, createComposer, createTalkView } from './ask.js';

const ALL = SUBJECTS.filter((s) => !s.ext), subj = (id) => ALL.find((s) => s.id === id), LAST = 'sync_ask'; // "sync_" keys stay on this device
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function start() {
  const app = document.getElementById('app'), stores = Object.fromEntries(ALL.map((s) => [s.id, createStore(s.key)]));
  const theme = Object.values(stores).map((s) => s.getTheme()).find((t) => t !== 'auto'); if (theme) document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
  const names = await loadData('../plan.json', app), box = await sealer(); // the small file: opens fast and asks for the password once
  if (!box) return void app.replaceChildren(h('section', { class: 'card lock' }, h('h1', {}, 'Noch nicht verbunden.'), h('p', {}, 'Öffne einmal ein Fach und gib dein Passwort ein. Danach geht es hier weiter.'), h('a', { class: 'btn primary big', href: '../' }, 'Zur Startseite')));

  /* ---------- what the question is about ---------- */
  const titleOf = (s, t) => (t === FREE ? 'Allgemeine Frage' : names?.[s]?.[t]), known = (x) => (x && subj(x.subject) && titleOf(x.subject, x.topic) ? { subject: x.subject, topic: x.topic } : null);
  const saved = () => { try { return JSON.parse(localStorage.getItem(LAST)); } catch { return null; } }, asked = () => { const [s, t] = location.hash.slice(1).split('/'); let topic = FREE; try { topic = decodeURIComponent(t || FREE); } catch { /* keep the whole subject */ } return known({ subject: s, topic }); };
  let chosen = Boolean(asked()), sel = asked() || known(saved()) || { subject: ALL.filter((s) => daysLeft(s.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0]?.id || ALL[0].id, topic: FREE };
  const store = (id = sel.subject) => { const s = stores[id]; s?.load(); return s || null; }; // load first: the sync may have written meanwhile
  const desk = () => { const d = asker.room.desk; return d && subj(d.subject) ? d : null; }, joined = () => { const d = desk(); return d && d.subject === sel.subject && d.topic === sel.topic ? d : null; };
  function set(x, by = false) { if (by) chosen = true; const other = x.subject !== sel.subject || x.topic !== sel.topic; sel = { subject: x.subject, topic: x.topic }; try { localStorage.setItem(LAST, JSON.stringify(sel)); } catch { /* storage blocked */ } if (other) { err.textContent = ''; dataOf(sel.subject); formulas(); } draw(); }

  const files = {}, dataOf = (s) => (files[s] ||= readQuiet(`../${s}/data.json`).then((d) => { if (!d) delete files[s]; return d; }));
  const skillsOf = (s) => (s === 'mathe' ? import('./gen/drills.js').then((m) => m.SKILLS.map(({ id, title }) => ({ id, title })), () => []) : []);
  let math = null; const formulas = () => { if (sel.subject === 'mathe') math ||= loadMath().then(() => { view.reset(); draw(); }, () => {}); return math; };

  /* ---------- asking ---------- */
  const err = h('p', { class: 'tut-err', role: 'alert' }), say = h('p', { class: 'vh', 'aria-live': 'polite' }), log = h('div', { class: 'tut-log fr-log' });
  let syncing = null; const quiet = () => (syncing ||= syncAll(ALL.map((s) => s.key)).then((r) => { if (r.changed) draw(); }, () => {}).finally(() => { syncing = null; }));
  const shows = (run) => run.subject === sel.subject && run.topic === sel.topic;
  const asker = createAsker({ box, any: true, here: () => false, storeOf: store,
    context: async (run) => { const D = await dataOf(run.subject); if (!D) return null; const t = D.types.find((x) => x.id === run.topic); return { lang: subj(run.subject).lang === 'en' ? 'en' : 'de', mode: '', hide: false, brief: t ? briefOf(D, t) : freeBrief(D, run.q || ''), page: '', task: null, skills: await skillsOf(run.subject), known: memory(store(run.subject), run.topic) }; },
    on: { room: follow, changed: (run) => { if (shows(run)) draw(); }, grew(run) { if (!shows(run) || run.frame) return; run.frame = requestAnimationFrame(() => { run.frame = 0; view.grow(run); }); },
      done(run, a) { if (shows(run)) say.textContent = a.text; quiet(); }, failed(run, kind) { if (!run.mine || kind === 'gone') return; if (shows(run) || c.empty) { if (!shows(run)) set(run); err.textContent = SAY[kind] || SAY.busy; c.back(run.q, run.pics); } } } });
  const view = createTalkView({ room: asker.room, link: (id) => `../${sel.subject}/#fehler/${id}/ueben`, changed: () => { draw(); quiet(); } });
  const c = createComposer({ asker, big: true, label: 'Deine Frage', draft: () => 'page', painted: () => buttons(), hint: () => `${subj(sel.subject).name}: ${titleOf(sel.subject, sel.topic)}`, say: (kind) => { err.textContent = SAY[kind] || ''; },
    onSend(q, pics) { err.textContent = ''; const d = joined(), free = sel.topic === FREE; asker.ask({ ...sel, title: d?.title || (free ? `${subj(sel.subject).name}, alle Themen` : titleOf(sel.subject, sel.topic)), q, pics, ctx: d, alone: !d }); chosen = chosen && !d; draw(); scrollTo({ top: 0 }); return true; } });
  /** Follows the task on the other device, but never under a photo or a text that is already there. */
  function follow() { const d = desk(); if (d && !chosen && c.empty && (d.subject !== sel.subject || d.topic !== sel.topic)) return set(d); draw(); }

  /* ---------- page ---------- */
  const what = h('button', { class: 'fr-w', type: 'button', onclick: choose }), there = h('button', { class: 'fr-d', type: 'button', hidden: true, onclick: () => { chosen = false; if (desk()) set(desk()); } }), hint = h('p', { class: 'hint fr-h' });
  const go = h('button', { class: 'btn ask-b primary', type: 'button', onclick: () => c.send() }, icon('send', 27, 2.3), h('span', {}, 'Abschicken')), row = h('div', { class: 'fr-b' });
  function buttons() { const rec = c.mode === 'rec', pic = c.pics.length > 0; row.classList.toggle('one', rec); c.cam.classList.add('primary'); c.mic.classList.toggle('primary', rec); go.disabled = Boolean(c.mode); row.replaceChildren(...(rec ? [c.mic] : pic ? [go, c.mic] : [c.cam, c.mic])); c.lib.hidden = pic || rec; c.input.placeholder = pic ? 'Frage dazu, wenn du willst' : 'Oder tippe deine Frage'; root.classList.toggle('pic', pic); }
  function draw() {
    const s = subj(sel.subject), d = desk(), on = joined(); root.dataset.s = sel.subject;
    what.replaceChildren(h('span', { class: 'mark soft' }, subjectIcon(sel.subject, 28)), h('span', { class: 'tt' }, h('small', {}, on ? 'Auf dem anderen Gerät offen' : s.short), h('b', {}, on ? `${s.short}, ${titleOf(sel.subject, sel.topic) || on.title}` : titleOf(sel.subject, sel.topic))), icon('down', 22, 2.2)); what.setAttribute('aria-label', `Thema ändern, jetzt ${s.name}, ${titleOf(sel.subject, sel.topic)}`);
    there.hidden = !d || Boolean(on); if (d && !on) there.replaceChildren(h('span', {}, 'Auf dem anderen Gerät offen: ', h('b', {}, `${subj(d.subject).short}, ${names?.[d.subject]?.[d.topic] || d.title}`)), icon('next', 19, 2.2));
    hint.textContent = on ? (on.help ? 'Dein Foto geht dorthin. Vor dem Prüfen zählt das als Hilfe.' : 'Dein Foto geht dorthin, die Antwort auf beide.') : 'Öffnest du auf einem anderen Gerät ein Thema, geht dein Foto dorthin.'; hint.hidden = Boolean(d && !on || !on && store().state.chat?.[sel.topic]?.length);
    const list = view.nodes(store(), sel.topic, asker.runs(sel.topic, sel.subject), { newest: true, hide: Boolean(on?.hide) }); log.replaceChildren(...list);
  }
  /** First the subject, then the topic: the whole subject on top, then the core list, then the rest. */
  function choose() {
    const list = h('div', { class: 'fr-l' }), box2 = h('div', {}), d = openSheet('Worum geht es?', box2, list);
    const pick = (s, t) => { d.close(); set({ subject: s, topic: t }, true); history.replaceState(null, '', `#${s}/${encodeURIComponent(t)}`); }, one = (label, on, fn, pic) => h('button', { class: 'fr-r', type: 'button', 'aria-pressed': String(on), onclick: fn }, pic || null, h('span', {}, label), on ? icon('check', 21, 3) : null);
    const show = (s) => { const n = names?.[s] || {}, core = (CORE[s] || []).filter((t) => n[t]), ids = [...core, ...Object.keys(n).filter((t) => !core.includes(t))];
      box2.replaceChildren(h('div', { class: 'fr-s' }, ALL.map((x) => h('button', { type: 'button', 'data-s': x.id, 'aria-pressed': String(x.id === s), onclick: () => show(x.id) }, subjectIcon(x.id, 26, 3), h('span', {}, x.short)))));
      list.dataset.s = s; list.replaceChildren(...[FREE, ...ids].map((t) => one(titleOf(s, t), s === sel.subject && t === sel.topic, () => pick(s, t)))); };
    show(sel.subject);
  }
  const root = h('div', { class: 'fr' }, h('header', { class: 'fr-top' }, h('a', { class: 'icon-btn', href: '../', 'aria-label': 'Zur Startseite' }, icon('cross')), h('h1', {}, 'Fragen')), h('section', { class: 'fr-a', 'aria-label': 'Deine Frage' }, what, there, hint, c.strip, row, err, c.form, c.lib), log,
    h('p', { class: 'tut-note' }, 'Frage, Foto und Ton gehen zur Antwort an Cloudflare. KI kann sich irren.'), say);
  buttons(); formulas(); if (math) await Promise.race([math, wait(1200)]);
  app.replaceChildren(root); draw(); dataOf(sel.subject);
  if (await c.restore()) chosen = true; // the page was closed behind the camera: photo and topic are still there
  addEventListener('hashchange', () => { const x = asked(); if (x) set(x, true); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { quiet(); draw(); } });
  asker.start(); quiet();
}

globalThis.wegOk = true;
start().catch((e) => { console.warn('Fragen:', e.message); globalThis.wegBroken?.(); });

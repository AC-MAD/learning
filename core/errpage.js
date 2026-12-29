/**
 * "Meine Fehler": the list, one mistake, and the training round. For every subject; the state lives in errbook.js.
 * Round: first the own wrong line (find it before it is shown), then a new task whose answer the page can check: a drill question
 * for a skill, else a generated task of the topic, else a quick question of its lesson. Nothing here is made by an AI.
 */
import { h } from './ui.js';
import { bold, tx, head as fat } from './math.js';
import { icon, ring } from './icons.js';
import { focusTop, foot, ibtn, keys, glide, openSheet } from './focus.js';
import { newSeed } from './rng.js';
import { SKILLS, drill } from './errors.js';
import { choice, questionsOf, qid, rank, EN } from './walk.js';
import { mistakes, dueCount, dropMistake } from './errbook.js';

const btn = (l, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: fn }, l), times = (n) => (n > 1 ? `${n}-mal passiert` : '');
export const loadStyle = () => new Promise((ok) => { document.head.append(h('link', { rel: 'stylesheet', href: new URL('./errbook.css', import.meta.url).href, onload: ok, onerror: ok })); });

const words = (s) => [...new Set(s.toLowerCase().match(/[\p{L}]{5,}/gu) || [])];
/** Word and look of a line in the list. */
const WORD = { new: 'neu', due: 'heute dran', once: 'morgen wieder', safe: 'sitzt' };
const lookOf = (e) => (e.state === 'due' ? (e.good.length || e.seen.length > 1 ? 'due' : 'new') : e.state === 'wait' ? 'once' : 'safe');
/** A line of the calculation: his own (no), the right one (ok), or without a verdict. */
const line = (label, text, cls = '') => h('div', { class: 'eb-l ' + cls }, cls ? h('i', { 'aria-hidden': 'true' }, icon(cls === 'ok' ? 'check' : 'cross', 18, 3)) : null, h('div', {}, label ? h('small', {}, label) : null, h('div', { class: 'eb-t' }, tx(text))));
const rule = (e) => (e.rule ? h('p', { class: 'step-why trick' }, icon('bulb', 22), h('span', {}, bold(e.rule))) : null);

/**
 * cfg: { store, app, head, date: day of the exam, learn: lessons, lang, title: id -> name of the topic or null, toTopic,
 *   drills: this subject has the ten skills of errors.js (maths), task: id -> { w: widget, badge, done(result, minutes) } or null, pic: picture id -> promise of an image address or null }
 */
export function createErrors({ store, app, head, date, learn, lang, title, toTopic, task, pic, drills }) {
  const all = () => mistakes(store), due = () => (dueCount(store.state, date) ? all().filter((e) => e.state === 'due') : []), topic = (e) => title(e.topic) || 'Allgemein';
  const row = (e) => { const look = lookOf(e); return h('li', {}, h('button', { class: 'topic is-' + look, type: 'button', onclick: () => app.navigate('fehler/' + e.id) }, h('span', { class: 'mark soft' }, icon(look === 'safe' ? 'check' : look === 'once' ? 'clock' : 'again', 22)),
    h('span', { class: 'tt' }, h('b', {}, fat(e.title)), h('span', { class: 'hint' }, [topic(e), times(e.seen.length)].filter(Boolean).join(' · '))), h('span', { class: 'st' }, WORD[look]), icon('next', 20, 2.2))); };
  const group = (name, list, extra) => (list.length ? h('section', { class: 'path plain' }, h('div', { class: 'path-h' }, h('div', {}, h('h3', {}, name)), extra || h('span', { class: 'path-n' }, list.length)), h('ol', {}, list.map(row))) : null);
  const start = () => app.navigate('fehler/ueben');

  /* ---------- list and one mistake ---------- */
  function page(param) {
    const [id, more] = (param || '').split('/'); if (id === 'ueben') return round(due().slice(0, 6)); if (!id) return list();
    const e = all().find((x) => x.id === id); if (!e) return app.navigate('fehler'); if (more === 'ueben') return round([e]); one(e);
  }
  function list() {
    const l = all(), n = due().length, is = (s) => l.filter((e) => e.state === s), over = !n && is('due').length > 0;
    app.setPage(head('Meine Fehler', l.length ? 'Fehler, die der Tutor in deinen Rechnungen gefunden hat. Einer sitzt, wenn du an zwei verschiedenen Tagen eine neue Aufgabe dazu richtig löst.' : null),
      !l.length ? h('section', { class: 'card eb-empty' }, h('span', { class: 'mark soft' }, icon('photo', 28)), h('div', {}, h('h2', {}, 'Noch kein Fehler gespeichert.'), h('p', {}, 'Zeig dem Tutor auf einer Themenseite deine Rechnung. Findet er einen Fehler, steht er danach hier und du kannst ihn üben.')))
        : h('section', { class: 'card hero next' }, h('h2', {}, n ? `${n} heute dran` : 'Heute ist keiner dran.'), h('p', {}, over ? 'Die Klausur ist geschrieben.' : n ? 'Erst siehst du deine eigene Zeile und suchst den Fehler. Dann kommt eine neue Aufgabe dazu.' : is('wait').length ? 'Morgen kommen die nächsten wieder.' : 'Alle sitzen. Tippe einen an, wenn du ihn trotzdem üben willst.'), n ? h('div', { class: 'row' }, ibtn('>right', n > 6 ? 'Die ersten 6 üben' : 'Üben', start, 'primary big')) : null),
      group(over ? 'Noch offen' : 'Heute dran', is('due')), group('Morgen wieder', is('wait')), group('Sitzt', is('safe')));
  }
  function one(e) {
    const last = new Date(e.seen.at(-1)).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }), photo = h('div', { class: 'eb-pic' }); let sure = 0;
    if (e.pic && pic) Promise.resolve(pic(e.pic)).then((src) => { if (!src) return; const img = () => h('img', { src, alt: 'Foto von deinem Blatt' }); photo.append(h('button', { type: 'button', 'aria-label': 'Foto groß ansehen', onclick: () => openSheet('Dein Blatt', h('div', { class: 'eb-big' }, img())) }, img())); }, () => {});
    const drop = btn('Entfernen', () => { if (Date.now() - sure > 4000) { sure = Date.now(); drop.textContent = 'Wirklich entfernen?'; setTimeout(() => { drop.textContent = 'Entfernen'; }, 4000); return; } dropMistake(store, e.id); app.navigate('fehler'); }, 'ghost');
    app.setPage(h('a', { class: 'quiet back', href: '#fehler' }, icon('left', 20), 'Meine Fehler'), head(fat(e.title), [topic(e), WORD[lookOf(e)], e.seen.length > 1 ? `${times(e.seen.length)}, zuletzt am ${last}` : `vom ${last}`].join(' · ')),
      h('section', { class: 'card eb-one' }, h('div', { class: 'eb-pair' }, e.wrong ? line('Bei dir', e.wrong, 'no') : null, e.right ? line('Richtig', e.right, 'ok') : null), rule(e), photo,
        h('div', { class: 'row' }, ibtn('>right', 'Üben', () => app.navigate(`fehler/${e.id}/ueben`), 'primary'), title(e.topic) ? ibtn('book', 'Zur Erklärung', () => toTopic(e.topic)) : null, drop)));
  }

  /* ---------- training round ---------- */
  function round(items) {
    if (!items.length) return app.navigate('fehler');
    const body = h('div', { class: 'round' }), top = focusTop({ close: '#fehler', title: 'Meine Fehler', sub: 'Erst deine Zeile, dann eine neue Aufgabe' }), res = []; let i = 0, main = null, part = 0;
    app.setPage(top, body); keys(body, { options: () => [...body.querySelectorAll('.line, .qz-o')], next: () => main });
    const screen = (...kids) => { body.className = 'round'; body.replaceChildren(h('section', { class: 'card ask-card' }, kids)); scrollTo(0, 0); };
    think();
    /** Everything is answered: the same button in the foot for all kinds of tasks. */
    function done(bar, ok) {
      const e = items[i]; res.push({ e, ok }); if (ok) store.goodErr(e.id); i++;
      main = i < items.length ? ibtn('>right', 'Nächster Fehler', think, 'primary') : btn('Fertig', end, 'primary'); bar.replaceChildren(main); main.focus({ preventScroll: true });
    }
    function think() {
      const e = items[i], bar = foot(), out = h('div', { class: 'eb-out', 'aria-live': 'polite' }), own = line('', e.wrong || e.title); part = 1; top.set(i + 1, items.length);
      const ta = h('textarea', { placeholder: 'Schreib es richtig auf …', 'aria-label': 'So muss es heißen' });
      main = ibtn('eye', 'Aufdecken', () => {
        if (part !== 1) return; part = 2; ta.readOnly = true; if (!ta.value.trim()) ta.remove(); if (e.wrong) own.replaceWith(line('Bei dir', e.wrong, 'no'));
        out.append(...[h('h3', {}, fat(e.title)), e.right ? line('Richtig', e.right, 'ok') : null, rule(e)].filter(Boolean)); const t = next(e);
        if (t) { main = ibtn('>right', 'Neue Aufgabe dazu', t, 'primary'); bar.replaceChildren(main); main.focus({ preventScroll: true }); } else { main = null; bar.replaceChildren(ibtn('cross', 'Wusste ich nicht', () => { done(bar, false); }, 'bad half'), ibtn('check', 'Wusste ich', () => done(bar, true), 'good half')); }
        out.scrollIntoView({ behavior: glide(), block: 'nearest' });
      }, 'primary'); bar.append(main);
      screen(h('div', { class: 'qz free' }, h('div', { class: 'qz-l' }, h('p', { class: 'eyebrow' }, topic(e)), h('h2', { class: 'qz-q' }, e.wrong ? 'Was stimmt hier nicht?' : 'Wie geht das richtig?'), own), h('div', { class: 'qz-r' }, ta, out)), bar);
    }
    /** The new task for a mistake, as a function that shows it; null if the site has none. */
    function next(e) {
      const skill = drills && SKILLS.find((s) => s.id === e.skill), t = !skill && task(e.topic), mine = words(`${e.title} ${e.wrong} ${e.right}`), near = (q) => words([q[0], ...q[1]].join(' ')).filter((w) => mine.includes(w)).length;
      const qs = skill || t ? [] : questionsOf(learn, e.topic).map((q) => ({ q, r: rank(store.state.q[qid(q)]), n: near(q), x: Math.random() })).sort((a, b) => (a.r === 3) - (b.r === 3) || b.n - a.n || a.r - b.r || a.x - b.x); // closest to the mistake, but not one he knew today
      return skill ? () => skillTask(skill) : t ? () => bigTask(t) : qs.length ? () => question(e, qs[0].q) : null;
    }
    function skillTask(s) {
      const seed = newSeed(), out = h('div', { 'aria-live': 'polite' }), bar = foot(h('span', { class: 'hint wait' }, 'Tippe eine Antwort an.')); main = null;
      screen(h('div', { class: 'qz' }, h('p', { class: 'eyebrow' }, 'Neue Aufgabe dazu'), drill(s.id, seed, Math.random() < 0.35, (ok, why) => {
        store.recordAttempt({ type: 'drill:' + s.id, mode: 'solo', seed: String(seed), got: ok ? 1 : 0, max: 1, ok }); out.append(h('div', { class: 'fb-box ' + (ok ? 'ok' : 'bad') }, h('b', {}, ok ? 'Richtig.' : 'Noch nicht.'), h('div', {}, why))); done(bar, ok); out.scrollIntoView({ behavior: glide(), block: 'nearest' });
      }), out), bar);
    }
    function question(e, q) {
      const sure = h('div', { class: 'qz-why sure' }), bar = foot(sure), el = choice(q, store, (ok, s) => done(bar, ok && s), lang === 'en' ? EN : undefined, sure); main = null;
      el.prepend(h('p', { class: 'eyebrow' }, `Neue Frage zu ${topic(e)}`)); screen(el, bar);
    }
    function bigTask({ w, badge, done: save }) {
      const t0 = Date.now(), out = h('div', { class: 'after' }), bar = foot(); w.q.prepend(h('div', { class: 'mock-card-head' }, badge)); w.a.append(out);
      main = btn('Prüfen', () => { const g = w.grade(), ok = g.got >= g.max * 0.8; save(g, (Date.now() - t0) / 6e4); out.append(h('div', { class: 'fb-box ' + (ok ? 'ok' : 'bad') }, h('b', {}, g.got === g.max ? 'Richtig.' : ok ? 'Fast alles richtig.' : 'Noch nicht.'), g.first ? h('p', { class: 'fb-first' }, tx('Erster Fehler bei: ' + g.first.label)) : null), w.solution()); done(bar, ok); out.scrollIntoView({ behavior: glide(), block: 'start' }); }, 'primary');
      bar.append(main); body.className = ''; body.replaceChildren(h('section', { class: 'card task-card' }, w.el, bar)); scrollTo(0, 0);
    }
    function end() {
      const ok = res.filter((x) => x.ok).length, bad = res.filter((x) => !x.ok).map((x) => x.e.id), now = all(); main = null; body.className = 'round'; scrollTo(0, 0);
      body.replaceChildren(h('section', { class: 'card result' }, h('div', { class: 'res-top' }, h('div', { class: 'ring-w big' }, ring(ok / res.length, 132, 10), h('span', {}, `${ok} / ${res.length}`)), h('div', {}, h('h2', {}, `${ok} von ${res.length} richtig`), h('p', {}, bad.length ? 'Was noch nicht geklappt hat, bleibt heute dran.' : 'Zur Sicherheit kommt jeder an einem anderen Tag noch einmal, bis er sitzt.'))),
        h('div', { class: 'gaps' }, res.map((x) => { const e = now.find((y) => y.id === x.e.id) || x.e; return h('button', { class: 'gap', type: 'button', onclick: () => app.navigate('fehler/' + e.id) }, icon(x.ok ? 'check' : 'again', 22), h('b', {}, fat(e.title)), h('span', {}, x.ok ? WORD[lookOf(e)] : 'bleibt dran'), icon('next', 20, 2.2)); })),
        foot(btn('Alle Fehler', () => app.navigate('fehler'), 'ghost'), bad.length ? ibtn('again', 'Nochmal üben', () => round(all().filter((e) => bad.includes(e.id))), 'primary') : btn('Zum nächsten Schritt', () => app.navigate('home'), 'primary'))));
    }
  }

  return {
    page,
    /** Card on the start page of the subject, only if something is due. */
    card() {
      const l = due(); if (!l.length) return null; const names = [...new Set(l.map((e) => title(e.topic)).filter(Boolean))];
      return h('section', { class: 'card warm' }, h('span', { class: 'mark soft' }, icon('again', 25)), h('div', {}, h('p', {}, h('b', {}, `Deine Fehler: ${l.length} heute dran`)), h('p', { class: 'hint' }, names.length ? 'Aus ' + names.slice(0, 2).join(' und ') + (names.length > 2 ? ' und mehr' : '') : 'Aus deinen Fragen')), btn('Üben', start));
    },
    /** On top of the error training in maths: up to four of his own. */
    own() {
      const l = all(); if (!l.length) return null;
      const el = group('Aus deinen eigenen Rechnungen', l.slice(0, 4), due().length ? btn('Üben', start, 'sm eb-go') : null); if (l.length > 4) el.append(h('a', { class: 'eb-all', href: '#fehler' }, `Alle ${l.length} ansehen`, icon('next', 18, 2.2))); return el;
    },
    /** One line for the tools: how many there are. Null while the list is empty. */
    sum() { const l = all(), n = due().length; return l.length ? (n ? `${n} heute dran` : `${l.filter((e) => e.state === 'safe').length} von ${l.length} sitzen`) : null; },
  };
}

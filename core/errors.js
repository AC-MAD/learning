/**
 * Error training: ten skills behind the most common wrong calculations.
 * Progress lives in the normal store as attempts of type "drill:<id>", so it syncs like everything else.
 */
import { h } from './ui.js';
import { bold, tx, head as fat, alike } from './math.js';
import { icon, ring } from './icons.js';
import { focusTop, foot, ibtn, keys, glide } from './focus.js';
import { newSeed } from './rng.js';
import { SKILLS, quick, find } from './gen/drills.js';
export { SKILLS };

const DAY = 864e5, btn = (l, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick: fn }, l);

/** Weak = often wrong lately, never tried, or not seen for days. safe = last 5 right on two different days. */
export function skillState(store, id, now = Date.now()) {
  const a = store.state.attempts.filter((x) => x.type === 'drill:' + id), last = a.slice(-6), wrong = last.filter((x) => !x.ok).length, t = a.at(-1)?.t || 0;
  let row = 0; for (let i = a.length - 1; i >= 0 && a[i].ok; i--) row++;
  const run = a.slice(a.length - row), safe = row >= 5 && run.at(-1).t - run[0].t > DAY / 2;
  const score = a.length ? wrong * 2 + (a.at(-1).ok ? 0 : 3) + Math.min(3, (now - t) / DAY) + (safe ? -2 : 0) : 4;
  return { n: a.length, wrong, row, safe, score, text: !a.length ? 'neu' : safe ? 'sitzt' : !a.at(-1).ok ? 'zuletzt falsch' : `${row} in Folge richtig` };
}
const order = (store) => SKILLS.map((s) => ({ s, st: skillState(store, s.id) })).sort((a, b) => b.st.score - a.st.score);

/** Card on the start page: a short warm-up with the weakest skills. */
export function warmCard(store, go) {
  const list = order(store), bad = list.filter((x) => x.st.n && !x.st.safe).slice(0, 2), left = list.filter((x) => !x.st.safe).length;
  return h('section', { class: 'card warm' }, h('span', { class: 'mark soft' }, icon('target', 25)), h('div', {}, h('div', { class: 'eyebrow' }, 'Zum Warmwerden, 2 Minuten'), h('p', {}, h('b', {}, 'Fehlertraining. '), !left ? 'Alle zehn Fehler sitzen. Einmal am Tag reicht jetzt.' : bad.length ? `Gerade wichtig: ${bad.map((x) => x.s.title).join(' und ')}.` : 'Zehn Fehler aus deinen eigenen Rechnungen. Der erste kostet am meisten: das Minus vor der Klammer.')), btn('8 kurze Fragen', () => go('mix')));
}

/** After a wrong answer: the student names the reason, which also schedules the matching drill. */
export function whyChips(store, typeId, go) {
  const list = SKILLS.filter((s) => s.types.includes(typeId)); if (!list.length) return null;
  const box = h('div', { class: 'why' }, h('p', {}, h('b', {}, 'Woran lag es? '), 'Vergleiche mit der Lösung und tippe an, was passt.'), h('div', { class: 'row' }, list.map((s) => btn(s.title, () => { store.recordAttempt({ type: 'drill:' + s.id, mode: 'self', seed: String(Date.now()), got: 0, max: 1, ok: false }); box.replaceChildren(h('p', {}, h('b', {}, s.title + ': '), bold(s.rule)), h('div', { class: 'row' }, ibtn('>right', 'Jetzt kurz üben', () => go(s.id)))); }, 'sm')), btn('Etwas anderes', () => box.remove(), 'sm ghost')));
  return box;
}

/** One question of a skill: choose the right answer, or find the wrong line. finish(ok, why) comes once, after the tap. */
export function drill(id, seed, isFind, finish) {
  if (isFind) {
    const t = find(id, seed), bs = t.lines.map((l, k) => h('button', { class: 'line', type: 'button', onclick: () => { bs.forEach((b, x) => { b.disabled = true; if (x === t.bad) b.classList.add('wrongline'); else if (x === k) b.classList.add('pick'); }); finish(k === t.bad, [k === t.bad ? '' : `Der Fehler passiert in Zeile ${t.bad + 1}. `, h('div', { class: 'q mono' }, tx('Richtig: ' + t.fix)), tx(t.why)]); } }, h('i', {}, k + 1), h('span', { class: 'mono' }, tx(l))));
    return [h('h2', {}, 'In welcher Zeile passiert der Fehler?'), h('p', { class: 'q' }, tx(t.q)), h('div', { class: 'lines' }, bs)];
  }
  const t = quick(id, seed), say = alike(t.options), bs = t.options.map((o) => h('button', { class: 'line', type: 'button', onclick: () => { bs.forEach((b, x) => { b.disabled = true; const right = t.options[x] === t.answer; if (!right && t.options[x] !== o) return void b.classList.add('off'); b.classList.add(right ? 'rightline' : 'wrongline'); b.firstChild.replaceChildren(icon(right ? 'check' : 'cross', 18, 3)); }); finish(o === t.answer, tx(t.why)); } }, h('i', { 'aria-hidden': 'true' }, 'ABCDEF'[t.options.indexOf(o)]), h('span', {}, say(o))));
  return [h('p', { class: 'q qz-q' }, tx(t.q)), h('div', { class: 'lines' }, bs)];
}

/** own: the student's own mistakes, on top of the list. */
export function errorsPage({ store, app, head, param, toTopic, topics, own }) {
  if (param) return round(param);
  const list = order(store), safe = list.filter((x) => x.st.safe).length;
  app.setPage(document.querySelector('#nav [data-r=basics]') ? h('a', { class: 'quiet back', href: '#basics' }, icon('left', 20), 'Grundlagen') : null, head('Fehlertraining', 'Diese zehn Fehler stehen in deinen eigenen Rechnungen und Notizen. Wer sie abstellt, holt mehr Punkte als mit jedem neuen Thema.'), own,
    h('section', { class: 'card hero next' }, h('h2', {}, '8 kurze Fragen, gemischt'), h('p', {}, `Was dir schwerfällt, kommt öfter. ${safe} von ${SKILLS.length} sitzen schon.`), h('div', { class: 'row' }, ibtn('>right', 'Los geht’s', () => app.navigate('errors/mix'), 'primary big'))),
    h('section', { class: 'path plain' }, h('div', { class: 'path-h' }, h('h3', {}, 'Einzeln üben')), h('ol', {}, list.map(({ s, st }) => h('li', {}, h('button', { class: 'topic is-' + (st.safe ? 'safe' : st.n && !st.row ? 'due' : st.n ? 'once' : 'new'), type: 'button', onclick: () => app.navigate('errors/' + s.id) }, h('span', { class: 'mark soft' }, icon(st.safe ? 'check' : st.n && !st.row ? 'again' : 'target', 22)), h('span', { class: 'tt' }, h('b', {}, fat(s.title)), h('span', { class: 'hint' }, bold(s.rule))), h('span', { class: 'st' }, st.text), icon('next', 20, 2.2)))))));

  function round(which) {
    const one = SKILLS.find((s) => s.id === which); if (!one && which !== 'mix') return app.navigate('errors');
    const N = one ? 6 : 8, ids = one ? Array(N).fill(one.id) : pickMix(), body = h('div', { class: 'round' }), top = focusTop({ close: '#errors', title: one ? one.title : 'Fehlertraining', sub: one ? 'Sechs kurze Fragen' : 'Acht kurze Fragen, gemischt' }); let i = 0, right = 0, main = null; const missed = new Set();
    app.setPage(top, body); next(); keys(body, { options: () => [...body.querySelectorAll('.line')], next: () => main });
    function pickMix() { const o = order(store).map((x) => x.s.id), top = o.slice(0, 5); return [...top.slice(0, 3), ...top, ...o.slice(5)].slice(0, N).sort(() => Math.random() - 0.5); }
    function done(ok, id, seed) { store.recordAttempt({ type: 'drill:' + id, mode: 'solo', seed: String(seed), got: ok ? 1 : 0, max: 1, ok }); if (ok) right++; else missed.add(id); }
    function next() {
      top.set(Math.min(i + 1, ids.length), ids.length); main = null; if (i >= ids.length) return end();
      const id = ids[i], s = SKILLS.find((x) => x.id === id), seed = newSeed(), no = one ? h('p', { class: 'step-why trick' }, icon('bulb', 22), h('span', {}, bold(one.rule))) : h('p', { class: 'eyebrow' }, s.title), out = h('div', { 'aria-live': 'polite' }), bar = foot(h('span', { class: 'hint wait' }, 'Tippe eine Antwort an.')), kids = drill(id, seed, i % 3 === 2, finish); i++;
      function finish(ok, text) { done(ok, id, seed); main = i < ids.length ? ibtn('>right', 'Weiter', next, 'primary') : btn('Fertig', next, 'primary'); bar.replaceChildren(main); out.append(h('div', { class: 'fb-box ' + (ok ? 'ok' : 'bad') }, h('b', {}, ok ? 'Richtig.' : 'Noch nicht.'), h('div', {}, text)), ok || one ? '' : h('p', { class: 'step-why trick' }, icon('bulb', 22), h('span', {}, bold(s.rule)))); main.focus({ preventScroll: true }); out.scrollIntoView({ behavior: glide(), block: 'nearest' }); }
      body.replaceChildren(h('section', { class: 'card ask-card' }, h('div', { class: 'qz' }, no, kids, out), bar));
      window.scrollTo(0, 0);
    }
    function end() {
      const s = [...missed].map((id) => SKILLS.find((x) => x.id === id)), t = s[0] && topics.find((x) => s[0].types.includes(x.id));
      body.replaceChildren(h('section', { class: 'card result' }, h('div', { class: 'res-top' }, h('div', { class: 'ring-w big' }, ring(right / ids.length, 132, 10), h('span', {}, `${right} / ${ids.length}`)), h('div', {}, h('h2', {}, `${right} von ${ids.length} richtig`), h('p', {}, s.length ? 'Das nimmst du mit:' : 'Kein einziger Fehler. Jetzt eine ganze Aufgabe rechnen, damit es auch dort klappt.'))), s.length ? h('ul', { class: 'how' }, s.map((x) => h('li', {}, h('b', {}, x.title + ': '), bold(x.rule)))) : null,
        t ? h('div', { class: 'gaps' }, h('button', { class: 'gap', type: 'button', onclick: () => toTopic(t.id, 2) }, icon('pen', 22), h('b', {}, t.title), h('span', {}, 'Aufgabe'), icon('next', 20, 2.2))) : null,
        foot(btn('Alle zehn', () => app.navigate('errors'), 'ghost'), s.length ? ibtn('again', `${s[0].title} noch einmal`, () => { app.navigate('errors/' + s[0].id); if (one) round(which); }, 'primary') : btn('Zum nächsten Schritt', () => app.navigate('home'), 'primary'))));
      window.scrollTo(0, 0);
    }
  }
}

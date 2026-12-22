/**
 * Error training: ten skills behind the most common wrong calculations.
 * Progress lives in the normal store as attempts of type "drill:<id>", so it syncs like everything else.
 */
import { h } from './ui.js';
import { bold } from './journey.js';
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
  return h('section', { class: 'card warm' }, h('div', { class: 'eyebrow' }, 'Zum Warmwerden, 2 Minuten'), h('p', {}, h('b', {}, 'Fehlertraining. '), !left ? 'Alle zehn Fehler sitzen. Einmal am Tag reicht jetzt.' : bad.length ? `Gerade wichtig: ${bad.map((x) => x.s.title).join(' und ')}.` : 'Zehn Fehler aus deinen eigenen Rechnungen. Der erste kostet am meisten: das Minus vor der Klammer.'), btn('8 kurze Fragen', () => go('mix')));
}

/** After a wrong answer: the student names the reason, which also schedules the matching drill. */
export function whyChips(store, typeId, go) {
  const list = SKILLS.filter((s) => s.types.includes(typeId)); if (!list.length) return null;
  const box = h('div', { class: 'why' }, h('p', {}, h('b', {}, 'Woran lag es? '), 'Vergleiche mit der Lösung und tippe an, was passt.'), h('div', { class: 'row' }, list.map((s) => btn(s.title, () => { store.recordAttempt({ type: 'drill:' + s.id, mode: 'self', seed: String(Date.now()), got: 0, max: 1, ok: false }); box.replaceChildren(h('p', {}, h('b', {}, s.title + ': '), bold(s.rule)), h('div', { class: 'row' }, btn('Jetzt kurz üben', () => go(s.id), 'primary'))); }, 'sm')), btn('Etwas anderes', () => box.remove(), 'sm ghost')));
  return box;
}

export function errorsPage({ store, app, head, param, toTopic, topics }) {
  if (param) return round(param);
  const list = order(store), safe = list.filter((x) => x.st.safe).length;
  app.setPage(head('Fehlertraining', 'Diese zehn Fehler stehen in deinen eigenen Rechnungen und Notizen. Wer sie abstellt, holt mehr Punkte als mit jedem neuen Thema.'),
    h('section', { class: 'card hero' }, h('b', {}, '8 kurze Fragen, gemischt'), h('p', { class: 'hint' }, `Was dir schwerfällt, kommt öfter. ${safe} von ${SKILLS.length} sitzen schon.`), btn('Los geht’s', () => app.navigate('errors/mix'), 'primary big')),
    list.map(({ s, st }) => h('button', { class: 'topic', type: 'button', onclick: () => app.navigate('errors/' + s.id) }, h('span', { class: 'no' }, st.safe ? '✓' : '!'), h('span', { class: 'tt' }, h('b', {}, s.title), h('span', { class: 'hint' }, bold(s.rule))), h('span', { class: 'st' }, h('span', { class: 'hint' }, st.text)))));

  function round(which) {
    const one = SKILLS.find((s) => s.id === which); if (!one && which !== 'mix') return app.navigate('errors');
    const N = one ? 6 : 8, ids = one ? Array(N).fill(one.id) : pickMix(), body = h('div', {}); let i = 0, right = 0; const missed = new Set();
    app.setPage(head(one ? one.title : 'Fehlertraining', null), one ? h('p', { class: 'step-why' }, bold(one.rule)) : null, body); next();
    function pickMix() { const o = order(store).map((x) => x.s.id), top = o.slice(0, 5); return [...top.slice(0, 3), ...top, ...o.slice(5)].slice(0, N).sort(() => Math.random() - 0.5); }
    function done(ok, id, seed) { store.recordAttempt({ type: 'drill:' + id, mode: 'solo', seed: String(seed), got: ok ? 1 : 0, max: 1, ok }); if (ok) right++; else missed.add(id); }
    function next() {
      if (i >= ids.length) return end();
      const id = ids[i], s = SKILLS.find((x) => x.id === id), seed = newSeed(), isFind = i % 3 === 2, no = h('div', { class: 'hint' }, `${i + 1} von ${ids.length}${one ? '' : ' · ' + s.title}`), out = h('div', { 'aria-live': 'polite' }); i++;
      const finish = (ok, text) => { done(ok, id, seed); const b = btn(i < ids.length ? 'Weiter' : 'Fertig', next, 'primary'); out.append(h('div', { class: 'fb-box ' + (ok ? 'ok' : 'bad') }, h('b', {}, ok ? 'Richtig. ' : 'Noch nicht. '), text), ok ? null : h('p', { class: 'step-why' }, bold(s.rule)), h('div', { class: 'row' }, b)); b.focus({ preventScroll: true }); out.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
      if (isFind) {
        const t = find(id, seed), bs = t.lines.map((l, k) => h('button', { class: 'line', type: 'button', onclick: () => { bs.forEach((b, x) => { b.disabled = true; if (x === t.bad) b.classList.add('wrongline'); else if (x === k) b.classList.add('pick'); }); finish(k === t.bad, [k === t.bad ? '' : `Der Fehler passiert in Zeile ${t.bad + 1}. `, h('div', { class: 'q mono' }, 'Richtig: ' + t.fix), t.why]); } }, h('i', {}, k + 1), h('span', { class: 'mono' }, l)));
        body.replaceChildren(h('section', { class: 'card' }, no, h('h2', {}, 'In welcher Zeile passiert der Fehler?'), h('p', { class: 'q' }, t.q), h('div', { class: 'lines' }, bs), out));
      } else {
        const t = quick(id, seed), bs = t.options.map((o) => h('button', { class: 'line', type: 'button', onclick: () => { bs.forEach((b, x) => { b.disabled = true; if (t.options[x] === t.answer) b.classList.add('rightline'); else if (t.options[x] === o) b.classList.add('wrongline'); }); finish(o === t.answer, t.why); } }, h('span', { class: 'mono' }, o)));
        body.replaceChildren(h('section', { class: 'card' }, no, h('p', { class: 'q ask' }, t.q), h('div', { class: 'lines' }, bs), out));
      }
      window.scrollTo(0, 0);
    }
    function end() {
      const s = [...missed].map((id) => SKILLS.find((x) => x.id === id)), t = s[0] && topics.find((x) => s[0].types.includes(x.id));
      body.replaceChildren(h('section', { class: 'card hero' }, h('h2', {}, `${right} von ${ids.length} richtig`), s.length ? [h('p', {}, 'Das nimmst du mit:'), h('ul', { class: 'how' }, s.map((x) => h('li', {}, h('b', {}, x.title + ': '), bold(x.rule))))] : h('p', {}, 'Kein einziger Fehler. Jetzt eine ganze Aufgabe rechnen, damit es auch dort klappt.'),
        h('div', { class: 'row' }, s.length ? btn(`${s[0].title} noch einmal`, () => { app.navigate('errors/' + s[0].id); if (one) round(which); }, 'primary') : btn('Zum nächsten Schritt', () => app.navigate('home'), 'primary'), t ? btn(`Aufgabe: ${t.title}`, () => toTopic(t.id, 2)) : null, btn('Alle zehn', () => app.navigate('errors')))));
      window.scrollTo(0, 0);
    }
  }
}

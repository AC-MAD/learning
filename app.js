'use strict';
/* Business English Klausurtrainer – no framework, no build step. Content lives in data/*.json */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat(9).forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = n => (Math.round(n * 100) / 100).toString().replace('.', ',');

/* ---------- state (localStorage; wrapped because Safari private mode can throw) ---------- */
const KEY = 'learning-exam-v1';
let S = {};
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
S.cards = S.cards || {}; S.stats = S.stats || {}; S.miss = S.miss || {}; S.mocks = S.mocks || []; S.newDay = S.newDay || {d: 0, n: 0};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const today = () => Math.floor(Date.now() / 864e5);

const TAGS = {
  pp_prog: 'Present Perfect: Simple vs. Progressive', pp_simple: 'Past Simple vs. Present Perfect', so_far: 'so far + Anzahl',
  tenses: 'Zeitformen gemischt', transform: 'Transformation (Schlüsselwort)', spelling: 'Irregular spelling',
  discreet: 'discreet / discrete', vocab: 'Vokabeln im Kontext', direct: 'Direkte Vokabeln', defs: 'Definitionen zuordnen', letter: 'Bewerbungsbrief'
};

/* ---------- answer comparison ---------- */
function nz(s) {
  s = String(s || '').toLowerCase().replace(/[’‘`´]/g, "'");
  s = s.replace(/\bwon't\b/g, 'will not').replace(/\bcan't\b/g, 'cannot').replace(/n't\b/g, ' not')
    .replace(/'ve\b/g, ' have').replace(/'re\b/g, ' are').replace(/'m\b/g, ' am').replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would');
  s = s.replace(/\b(sb|sth)\b\.?/g, ' ').replace(/\b(somebody|something|someone)\b/g, ' ');
  s = s.replace(/[-–—_\/]/g, ' ').replace(/[.,!?;:()"“”„]/g, ' ').replace(/\s+/g, ' ').trim();
  return s;
}
const strip = s => nz(s).replace(/^(to|a|an|the) /, '');
function accepts(input, ans) {
  const v = strip(input); if (!v) return false;
  return String(ans).split('|').some(a => strip(a) === v || strip(String(a).replace(/\([^)]*\)/g, ' ')) === v);
}
const firstAns = a => String(a).split('|')[0];
/* Strict spelling: a near-miss (payed/paid, discrete/discreet, recieve/receive) is never accepted; it is flagged as a spelling error instead. */
function lev(a, b) {
  const d = Array.from({length: a.length + 1}, (_, i) => [i].concat(Array(b.length).fill(0)));
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const TRAPS = {payed: 'paid', brang: 'brought', bringed: 'brought', layed: 'laid', dealed: 'dealt', costed: 'cost', leaded: 'led', lead: 'led', teached: 'taught', builded: 'built', spended: 'spent', discrete: 'discreet', discreet: 'discrete', economic: 'economical', economical: 'economic', effect: 'affect', affect: 'effect'};
function trapFix(input, ans) { /* deterministic spelling-trap pre-check: a known trap word that becomes correct when replaced */
  const n = nz(input); if (!n || accepts(input, ans)) return false;
  const rep = n.split(' ').map(t => TRAPS[t] || t).join(' ');
  return rep !== n && accepts(rep, ans);
}
function isNear(input, ans) {
  const v = strip(input); if (!v || accepts(input, ans)) return false;
  if (trapFix(input, ans)) return true;
  return String(ans).split('|').some(a => { const t = strip(a); return t && Math.abs(t.length - v.length) <= 2 && lev(v, t) <= (t.length >= 4 && v[0] === t[0] ? 2 : 1); });
}
const typoNote = t => t.length ? `<br><small><span class="trap">Spelling Trap</span> Rechtschreibung zählt, „fast richtig“ gibt keinen Punkt: ${esc(t.join(' · '))}</small>` : '';

/* ---------- data ---------- */
let G = {}, V = [], ALLV = [];
const rebuildV = () => { const seen = new Set(); V = ALLV.filter(i => i.exam_eligible !== false && (S.prov || !i.prov)).filter(i => { const k = i.en[0].toLowerCase().replace(/^to /, ''); return seen.has(k) ? false : (seen.add(k), true); }); };
const byId = {};

/* ---------- question blocks ----------
   Every block: {id, tag, w (points per gap/unit), el, check(show) -> {got,max}} ; check(false) is side-effect free */
let lastFocus = null, NODICT = false;
function gapInput(ans) {
  const inp = h('input', {class: 'gin', type: 'text', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', size: Math.max(6, firstAns(ans || '').length + 2)});
  inp.addEventListener('focus', () => lastFocus = inp); return inp;
}
function fbBox() { return h('div', {class: 'fb', role: 'status', 'aria-live': 'polite'}); }
function showFb(box, ok, html, why) {
  box.className = 'fb show ' + ok; box.innerHTML = html + (why ? `<small>${esc(why)}</small>` : '');
}
function markInputs(list, show) {
  let ok = 0, near = 0; const wrong = [], typo = [];
  list.forEach(({inp, a}) => {
    const r = accepts(inp.value, a); if (r) ok++; else { wrong.push(firstAns(a)); if (isNear(inp.value, a)) { near++; typo.push(`${inp.value.trim()} → ${firstAns(a)}`); } }
    if (show) { inp.classList.toggle('ok', r); inp.classList.toggle('bad', !r); inp.disabled = true; }
  });
  return {ok, wrong, near, typo};
}
function gapBlock(item) {
  const ins = [], p = h('p', {class: 'sent'}), parts = item.s.split('___');
  parts.forEach((t, i) => { p.append(t); if (i < parts.length - 1) { const inp = gapInput(item.a[i]); ins.push({inp, a: item.a[i] || ''}); p.append(inp); } });
  const fb = fbBox(), w = 0.5;
  return {id: item.id, tag: item.tag, kind: 'gap', w: w * 1, el: h('div', {class: 'q'}, p, fb),
    check(show) {
      const {ok, wrong, near, typo} = markInputs(ins, show), all = ok === ins.length;
      if (show) showFb(fb, all ? 'ok' : 'bad', all ? 'Richtig.' : `Noch nicht ganz. Richtig: <b>${esc(wrong.join(' · '))}</b>${typoNote(typo)}`, item.why);
      return {got: w * ok / ins.length, max: w, near};
    }};
}
function choiceBlock(item, w) {
  let sel = null; const fb = fbBox(), btns = [];
  const box = h('div', {class: 'opts', role: 'group'});
  shuffle(item.o).forEach(o => {
    const b = h('button', {type: 'button', class: 'opt', 'aria-pressed': 'false', onclick: () => { if (b.disabled) return; sel = o; btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); }}, o);
    btns.push(b); box.append(b);
  });
  return {id: item.id || item.s, tag: item.tag, kind: 'choice', w, el: h('div', {class: 'q'}, h('p', {class: 'sent'}, item.s.replace('___', '_____')), box, fb),
    check(show) {
      const r = sel === item.a;
      if (show) {
        btns.forEach(b => { b.disabled = true; if (b.textContent === item.a) b.classList.add('right'); else if (b.getAttribute('aria-pressed') === 'true') b.classList.add('bad'); });
        showFb(fb, r ? 'ok' : 'bad', r ? 'Richtig.' : `Richtig: <b>${esc(item.a)}</b>`, item.why);
      }
      return {got: r ? w : 0, max: w};
    }};
}
const STOP = new Set('the a an of to in on at for and or is are was were be been that this it as by with from our we i you he she they its their his her my your will would can could do does did has have had not'.split(' '));
function autoCheck(user, item) { /* hint only: content-word coverage + tense signal against the best model variant; never sets the score */
  const toks = s => nz(s).replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
  const vars = [item.en].concat(String(item.alt || '').split(/\s*[|;]\s*/).filter(x => x.length > 8)), u = new Set(toks(user)); let best = null;
  vars.forEach(v => { const kw = [...new Set(toks(v).filter(t => t.length > 3 && !STOP.has(t)))], miss = kw.filter(t => !u.has(t) && !u.has(t.replace(/s$|ed$|ing$/, ''))); const c = kw.length ? 1 - miss.length / kw.length : 1; if (!best || c > best.c) best = {c, miss, v}; });
  const aux = /\b(has|have) been\b/.test(best.v) ? 'Progressive' : /\b(has|have|had)\b/.test(best.v) ? 'Perfect' : 'Simple/Past';
  const uAux = /\b(has|have) been\b/i.test(user) ? 'Progressive' : /\b(has|have|had)\b/i.test(user) ? 'Perfect' : 'Simple/Past';
  return `Auto-Hilfe: ${Math.round(best.c * 100)} % der Kernwörter${best.miss.length ? ' · fehlt: ' + best.miss.slice(0, 6).join(', ') : ''} · Zeitform Muster: ${aux}, deine: ${uAux}${aux === uAux ? '' : ' (prüfen!)'}`;
}
function transBlock(item) {
  const w = 2, ta = h('textarea', {class: 'txt', rows: 3, placeholder: 'Deine englische Übersetzung …', autocapitalize: 'sentences', spellcheck: 'false'});
  let rating = null, shown = false, onRate = () => {};
  const fb = fbBox(), rate = h('div', {class: 'rate3'});
  const blk = {id: item.id, tag: item.tag, kind: 'trans', w, el: h('div', {class: 'q'}, h('p', {class: 'de'}, item.de), item.hint && !NODICT ? h('p', {class: 'hint'}, 'Hilfe: ' + item.hint) : null, ta, fb, rate), set onRate(f) { onRate = f; },
    check(show) {
      if (show && !shown) {
        shown = true; ta.disabled = true;
        if (nz(ta.value) === nz(item.en) && rating == null) rating = 2;
        showFb(fb, 'info', `Musterlösung: <b>${esc(item.en)}</b>${item.alt ? '<br>Auch möglich: ' + esc(item.alt) : ''}${ta.value.trim() ? '<br><small>' + esc(autoCheck(ta.value, item)) + '</small>' : ''}`, 'Vergleiche ehrlich: Zeitform, Fachbegriffe, Wortstellung, Rechtschreibung.');
        [['Stimmt', 2], ['Kleiner Fehler', 1], ['Falsch', 0]].forEach(([l, v]) => {
          const b = h('button', {type: 'button', class: 'btn', 'aria-pressed': String(rating === v), onclick: () => { rating = v; [...rate.children].forEach(c => c.classList.remove('primary')); b.classList.add('primary'); onRate(); }}, l);
          if (rating === v) b.classList.add('primary'); rate.append(b);
        });
      }
      return {got: rating == null ? 0 : w * rating / 2, max: w};
    }};
  return blk;
}
function transformBlock(item) {
  const w = 1, frame = item.fill != null;
  const ta = h('input', {class: 'txt', type: 'text', placeholder: frame ? 'Lücke ergänzen …' : 'Neuer Satz mit dem Schlüsselwort …', autocapitalize: 'off', spellcheck: 'false'});
  let override = false, shown = false, onRate = () => {};
  const fb = fbBox(), extra = h('div', {class: 'row'});
  const kwOk = () => new RegExp('\\b' + item.kw.toLowerCase() + '\\b').test(ta.value.toLowerCase());
  const auto = () => accepts(ta.value, (frame ? item.fill : item.a).join('|')) && kwOk();
  const example = () => frame ? `${item.pre} ${item.fill[0]} ${item.post}` : item.a[0];
  return {id: item.id, tag: item.tag, kind: 'transform', w, set onRate(f) { onRate = f; },
    el: h('div', {class: 'q'}, h('p', {class: 'sent'}, item.s), h('p', {}, 'Schlüsselwort (nicht verändern): ', h('span', {class: 'kw'}, item.kw)), frame ? h('p', {class: 'hint'}, `${item.pre} … ${item.post}`) : null, ta, fb, extra),
    check(show) {
      if (show && !shown) {
        shown = true; ta.disabled = true; const a = auto(); ta.classList.add(a ? 'ok' : 'bad');
        showFb(fb, a ? 'ok' : 'bad', a ? 'Richtig.' : `Beispiel: <b>${esc(example())}</b>${kwOk() ? '' : '<br>Das Schlüsselwort fehlt oder wurde verändert.'}`, item.why);
        if (!a) extra.append(h('button', {type: 'button', class: 'btn', onclick: ev => { override = true; ev.target.remove(); showFb(fb, 'ok', 'Als richtig gewertet.', item.why); onRate(); }}, 'Meine Variante ist auch richtig'));
      }
      return {got: (override || auto()) ? w : 0, max: w};
    }};
}
function bankBlock(set, kind) {
  const ins = [], rows = [], fb = fbBox(), w = set.w || 0.5;
  set.items.forEach(it => {
    const parts = it.s.split('___'), p = h('p', {class: 'sent'});
    parts.forEach((t, i) => { p.append(t); if (i < parts.length - 1) { const inp = gapInput(it.a[i]); ins.push({inp, a: it.a[i] || ''}); p.append(inp); } });
    rows.push(p);
  });
  const bank = set.open ? null : h('div', {class: 'bank', 'aria-label': kind === 'verbbank' ? 'Verben (richtige Form einsetzen)' : 'Wörter'}, shuffle(set.bank).map(wd => h('button', {type: 'button', class: 'chip', onclick: () => {
    const t = ins.find(x => x.inp === lastFocus && !x.inp.disabled) || ins.find(x => !x.inp.value && !x.inp.disabled); if (t) { t.inp.value = wd; t.inp.focus(); }
  }}, wd)));
  const hint = set.open ? h('p', {class: 'hint'}, 'Open cloze: ein Wort pro Lücke (oft eine Präposition oder ein Fachbegriff). Kein Wortkasten.') : kind === 'verbbank' ? h('p', {class: 'hint'}, 'Setze das passende Verb in der richtigen Zeitform ein (jedes Verb nur einmal).') : h('p', {class: 'hint'}, 'Tippe auf ein Wort, um es in die markierte Lücke zu setzen, oder schreibe es selbst.');
  return {id: set.id, tag: 'vocab', kind, w, el: h('div', {class: 'q'}, hint, bank, rows, fb),
    check(show) {
      const {ok, wrong, near, typo} = markInputs(ins, show);
      if (show) showFb(fb, ok === ins.length ? 'ok' : 'bad', ok === ins.length ? 'Alles richtig.' : `${ok} von ${ins.length} richtig. Fehlend/falsch – richtig wäre: <b>${esc(wrong.join(' · '))}</b>${typoNote(typo)}`);
      return {got: w * ok, max: w * ins.length, near};
    }};
}
function missingBlock(item) {
  const inp = gapInput(item.w), fb = fbBox(), w = 0.5;
  inp.size = Math.max(10, item.w.length + 2);
  return {id: item.s, tag: 'spelling', kind: 'missing', w, el: h('div', {class: 'q'}, h('p', {class: 'sent'}, item.s), h('p', {}, 'Ganzes Wort: ', inp, NODICT ? null : h('span', {class: 'hint'}, ' (' + item.h + ')')), fb),
    check(show) {
      const r = accepts(inp.value, item.w), nr = isNear(inp.value, item.w);
      if (show) { inp.classList.toggle('ok', r); inp.classList.toggle('bad', !r); inp.disabled = true; showFb(fb, r ? 'ok' : 'bad', r ? 'Richtig.' : `Richtig: <b>${esc(item.w)}</b>${typoNote(nr ? [inp.value.trim() + ' → ' + item.w] : [])}`); }
      return {got: r ? w : 0, max: w, near: nr ? 1 : 0};
    }};
}
function vocabBlock(v) {
  const inp = h('input', {class: 'txt', type: 'text', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', placeholder: 'English …'}), fb = fbBox(), w = 0.5;
  return {id: v.id, tag: 'direct', kind: 'vocab', w, el: h('div', {class: 'q'}, h('p', {class: 'de'}, v.de, v.prov ? h('span', {class: 'tag'}, ' provisorisch') : null), inp, fb),
    check(show) {
      const r = accepts(inp.value, v.en.join('|')), nr = isNear(inp.value, v.en.join('|'));
      if (show) { inp.classList.toggle('ok', r); inp.classList.toggle('bad', !r); inp.disabled = true; showFb(fb, r ? 'ok' : 'bad', r ? 'Richtig.' : `Richtig: <b>${esc(v.en.join(' / '))}</b>${typoNote(nr ? [inp.value.trim() + ' → ' + v.en[0]] : [])}`); }
      return {got: r ? w : 0, max: w, near: nr ? 1 : 0};
    }};
}


function defBlock(set) {
  const sels = [], fb = fbBox(), w = 0.5, terms = set.terms || set.items.map(i => i.t).sort();
  const bank = h('div', {class: 'bank', 'aria-label': 'Begriffe'}, terms.map(t => h('span', {class: 'chip'}, t)));
  const rows = set.items.map((it, n) => {
    const sel = h('select', {class: 'txt', 'aria-label': 'Begriff für Definition ' + (n + 1)}, h('option', {value: ''}, '– Begriff wählen –'), terms.map(t => h('option', {value: t}, t)));
    sels.push({sel, it}); return h('div', {class: 'mockq'}, h('p', {style: 'margin:0 0 6px'}, `${n + 1}. ${it.d}`), sel);
  });
  return {id: set.id, tag: 'defs', kind: 'defmatch', w, el: h('div', {class: 'q'}, h('p', {class: 'hint'}, 'Ordne jeder Definition den passenden Begriff zu. Zwei Begriffe bleiben übrig.'), bank, rows, fb),
    check(show) {
      let ok = 0; const wrong = [];
      sels.forEach(({sel, it}, n) => { const r = sel.value === it.t; if (r) ok++; else wrong.push(`${n + 1} = ${it.t}`); if (show) { sel.classList.toggle('ok', r); sel.classList.toggle('bad', !r); sel.disabled = true; } });
      if (show) showFb(fb, ok === sels.length ? 'ok' : 'bad', ok === sels.length ? 'Alles richtig zugeordnet.' : `${ok} von ${sels.length} richtig. Richtig wäre: <b>${esc(wrong.join(' · '))}</b>`);
      return {got: w * ok, max: w * sels.length};
    }};
}
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';
function letterChecks(t, task) {
  const wc = (t.trim().match(/\S+/g) || []).length, low = t.toLowerCase();
  const unknown = /dear\s+(sir|madam|hiring)/i.test(t), named = /dear\s+(ms|mr|dr|prof)/i.test(t);
  const pair = (unknown && /yours faithfully/i.test(t) && !/yours sincerely/i.test(t)) || (named && /yours sincerely/i.test(t) && !/yours faithfully/i.test(t));
  const terms = task.terms || ['team', 'english', 'communication', 'reliab', 'business', 'sales', 'social media'], need = task.terms ? 3 : 2;
  return [
    ['Anrede „Dear …“ (named: Ms./Mr. · unbekannt: Sir or Madam)', unknown || named],
    ['Anrede und Schlussformel passen: Ms./Mr. → Yours sincerely · Sir or Madam → Yours faithfully (−1 P.)', pair],
    ['Datum im Format 18 December 2026', new RegExp('\\b\\d{1,2}\\s+(' + MONTHS + ')\\s+20\\d\\d\\b', 'i').test(t)],
    ['Position genannt', new RegExp(task.pos, 'i').test(t)],
    ['Present Perfect (ongoing) und Past Simple mit Zeitangabe (last …, ago, in 20xx)', /\b(have|has)\s+(been|\w+ed|gained|done|had|made|taken|written|led|run|worked|studied|completed|developed)\b/i.test(t) && /\b(last\s+\w+|\w+\s+ago|in\s+20\d\d|during)\b/i.test(t)],
    ['Förmlich: keine Kurzformen wie I’m, I’ve, don’t (−0,5 P.)', !/\b\w+n['’]t\b|\bI['’](m|ve|d|ll)\b|\bit['’]s\b/i.test(t)],
    [`Fachbegriffe aus der Aufgabe (mind. ${need})`, terms.filter(w => low.includes(w)).length >= need],
    ['Schluss: „I look forward to hearing from you“ (nicht: to hear)', /look forward to hearing/i.test(t) && !/look forward to hear\b/i.test(t)],
    [`Länge ${task.min}–${task.max} Wörter (jetzt ${wc})`, wc >= task.min && wc <= task.max]
  ].map(([l, ok]) => ({l, ok}));
}
function letterBlock(task) {
  const ta = h('textarea', {class: 'txt', rows: 14, placeholder: 'Dear Sir or Madam, …', spellcheck: 'false', autocapitalize: 'sentences'}), cnt = h('div', {class: 'hint'}, '0 Wörter'), fb = fbBox(), w = 15;
  ta.addEventListener('input', () => { cnt.textContent = (ta.value.trim().match(/\S+/g) || []).length + ' Wörter (Ziel ' + task.min + '–' + task.max + ')'; });
  const sc = () => { const c = letterChecks(ta.value, task); return w * c.filter(x => x.ok).length / c.length; };
  return {id: task.id, tag: 'letter', kind: 'letter', w, el: h('div', {class: 'q'}, h('p', {class: 'hint'}, 'Schreibe eine Bewerbung auf diese Anzeige:'), h('div', {class: 'card'}, task.ad), ta, cnt, fb),
    check(show) {
      if (show) { ta.disabled = true; const c = letterChecks(ta.value, task); showFb(fb, 'info', '<b>Checkliste (automatische Schätzung)</b><ul>' + c.map(x => `<li>${x.ok ? '✓' : '✗'} ${esc(x.l)}</li>`).join('') + '</ul>', 'Grammatik und Stil bewertest du zusätzlich selbst.'); }
      return {got: sc(), max: w};
    }};
}

/* ---------- formats ---------- */
const KINDS = {
  gap:       {label: 'Verben einsetzen', sub: 'Lückentext · 5 P.', pool: () => G.gap, make: i => gapBlock(i), n: 10, sec: 'Grammar · Verbs in the correct tense', pts: 5},
  mc:        {label: 'Zeitform wählen', sub: 'Multiple Choice · 2,5 P.', pool: () => G.mc, make: i => choiceBlock(i, 0.5), n: 5, sec: 'Grammar · Multiple choice', pts: 2.5},
  trans:     {label: 'Übersetzung DE → EN', sub: 'Sätze · 10 P.', pool: () => G.trans, make: i => transBlock(i), n: 5, sec: 'Grammar · Translation DE → EN', pts: 10},
  transform: {label: 'Umformung', sub: 'Schlüsselwort · 2 P.', pool: () => G.transform, make: i => transformBlock(i), n: 2, sec: 'Grammar · Transformation', pts: 2},
  wordbank:  {label: 'Wortkasten', sub: 'Kontext · 4,5 P.', pool: () => G.wordbank, make: i => bankBlock(i, 'wordbank'), n: 1, sec: 'Vocabulary in context · Word bank', pts: 4.5},
  opt3:      {label: 'Drei Möglichkeiten', sub: 'Kontext · 2,5 P.', pool: () => G.opt3, make: i => choiceBlock(i, 0.5), n: 5, sec: 'Vocabulary in context · Three options', pts: 2.5},
  opt2:      {label: 'Zwei Möglichkeiten', sub: 'Kontext · 2 P.', pool: () => G.opt2, make: i => choiceBlock(i, 0.5), n: 4, sec: 'Vocabulary in context · Two options', pts: 2},
  missing:   {label: 'Fehlende Buchstaben', sub: 'Kontext · 2,5 P.', pool: () => G.missing, make: i => missingBlock(i), n: 5, sec: 'Vocabulary in context · Missing letters', pts: 2.5},
  verbbank:  {label: 'Verbkasten', sub: 'Kontext · 5 P.', pool: () => G.verbbank, make: i => bankBlock(i, 'verbbank'), n: 1, sec: 'Vocabulary in context · Verb bank', pts: 5},
  defmatch:  {label: 'Definitionen zuordnen (Zusatz)', sub: 'Nicht Teil der Klausur', pool: () => G.defmatch, make: i => defBlock(i), n: 1, sec: 'Zusatz · Definition matching (nicht Teil der Klausur)', pts: 5},
  orgcloze:  {label: 'Cloze: Unternehmen (Zusatz)', sub: 'Nicht Teil der Klausur', pool: () => G.orgcloze, make: i => bankBlock(i, 'orgcloze'), n: 1, sec: 'Zusatz · Cloze Company organisation (nicht Teil der Klausur)', pts: 5},
  letter:    {label: 'Bewerbungsbrief (Zusatz)', sub: 'Nicht Teil der Klausur · keine Prüfungspunkte', pool: () => G.letters, make: i => letterBlock(i), n: 1, sec: 'Zusatz · Cover letter (nicht Teil der Klausur)', pts: 15},
  vocab:     {label: 'Direkte Vokabeln', sub: '28 Wörter DE → EN · 14 P.', pool: () => V, make: v => vocabBlock(v), n: 28, sec: 'Direct vocabulary · DE → EN', pts: 14}
};
const CORE = ['gap', 'mc', 'trans', 'transform', 'wordbank', 'opt3', 'opt2', 'missing', 'verbbank', 'vocab'];
const EXT = ['defmatch', 'orgcloze'], LETTER_PTS = 15;
const ORDER = CORE.concat(['defmatch', 'orgcloze']);
function sample(kind, n, weak, exact) {
  const K = KINDS[kind]; let pool = shuffle(K.pool());
  if (exact && kind === 'vocab') {
    pool = pool.filter(x => !x.prov);
    const t1 = pool.filter(x => x.tier === 1), t2 = pool.filter(x => x.tier === 2), rest = pool.filter(x => x.tier !== 1 && x.tier !== 2);
    const want = n || K.n, k1 = Math.min(t1.length, Math.round(want * 0.7)), k2 = Math.min(t2.length, want - k1);   /* R7: 20 x Tier 1 + 8 x Tier 2 of 28 */
    pool = t1.slice(0, k1).concat(t2.slice(0, k2), shuffle(t1.slice(k1).concat(t2.slice(k2), rest)));
    return pool.slice(0, want).map(it => { const b = K.make(it); b.kindKey = kind; return b; });
  }
  if (exact && (kind === 'wordbank' || kind === 'verbbank')) pool = pool.filter(x => x.items.reduce((a, i) => a + i.a.length, 0) === (kind === 'wordbank' ? 9 : 10));
  if (weak) pool.sort((a, b) => (S.miss[b.id || b.s] || 0) - (S.miss[a.id || a.s] || 0));
  return pool.slice(0, n || K.n).map(it => { const b = K.make(it); b.kindKey = kind; return b; });
}
function record(b, r) {
  const f = r.max ? r.got / r.max : 0, st = S.stats[b.tag] = S.stats[b.tag] || {ok: 0, n: 0};
  st.ok += f; st.n += 1;
  if (r.near) { const sp = S.stats.spelling = S.stats.spelling || {ok: 0, n: 0}; sp.n += r.near; }
  S.gq = S.gq || {};
  if (f < 1) { const q = S.gq[b.id] || {st: -1}; q.st = Math.min(q.st + 1, 2); q.at = Date.now() + [10 * 6e4, 36e5, 3 * 36e5][q.st]; S.gq[b.id] = q; } else if (S.gq[b.id]) delete S.gq[b.id];
  if (f < 1) S.miss[b.id] = Math.min(9, (S.miss[b.id] || 0) + 1); else if (S.miss[b.id]) { S.miss[b.id]--; if (!S.miss[b.id]) delete S.miss[b.id]; }
}

/* ---------- views ---------- */
const app = () => $('#app');
let timerId = null;
function setPage(...kids) { clearInterval(timerId); const m = app(); m.replaceChildren(h('div', {class: 'page'}, ...kids)); window.scrollTo(0, 0); }

function viewLearn() {
  const steps = {
    q1: {q: 'Steht ein abgeschlossener Zeitpunkt im Satz?', hint: 'yesterday, last week, in 2020, two years ago, when …?', yes: 'ps', no: 'q2'},
    q2: {q: 'Geht es darum, wie lange etwas schon dauert?', hint: 'seit / for / since / how long / all morning', yes: 'q3', no: 'q4'},
    q3: {q: 'Ist das Verb ein Zustandsverb?', hint: 'be, know, have (besitzen), want, need, own, belong, like, understand, seem …', yes: 'pps', no: 'ppp'},
    q4: {q: 'Geht es um Ergebnis, Anzahl oder Erfahrung bis jetzt?', hint: 'so far, already, yet, ever, never, just, how many, this year', yes: 'pps', no: 'ps2'}
  };
  const res = {
    ps: ['Past Simple', 'Ort/Zeit abgeschlossen: <i>I sent the invoice yesterday.</i> Frage/Verneinung mit did + Grundform: <i>Did you send it?</i>'],
    ps2: ['Past Simple (oder Present Perfect, wenn es jetzt relevant ist)', 'Reine Erzählung der Vergangenheit → Past Simple. Folge für heute → Present Perfect.'],
    pps: ['Present Perfect Simple', '<i>have/has + 3. Form</i>: <i>Sales have risen by 8 % so far. I have known her for years.</i>'],
    ppp: ['Present Perfect Progressive', '<i>have/has been + -ing</i>: <i>I have been working here since 2021. How long have you been waiting?</i>']
  };
  const box = h('div', {class: 'card tree'});
  const show = k => {
    box.replaceChildren();
    if (res[k]) {
      box.append(h('p', {class: 'hint'}, 'Ergebnis'), h('div', {class: 'res'}, res[k][0]), h('p', {html: res[k][1]}), h('button', {class: 'btn', onclick: () => show('q1')}, 'Nochmal von vorn'));
    } else {
      const s = steps[k];
      box.append(h('p', {class: 'hint'}, 'Entscheidungsbaum'), h('h3', {}, s.q), h('p', {class: 'hint'}, s.hint),
        h('div', {class: 'row'}, h('button', {class: 'btn primary', onclick: () => show(s.yes)}, 'Ja'), h('button', {class: 'btn', onclick: () => show(s.no)}, 'Nein')));
    }
  };
  show('q1');
  const trap = (t, body) => h('details', {}, h('summary', {}, t), h('div', {html: body}));
  const gDue = Object.values(S.gq || {}).filter(q => q.at <= Date.now()).length;
  const left = examMs() - Date.now(), hrs = Math.floor(left / 36e5), nMiss = Object.keys(S.miss).length, dueN = V.filter(v => S.cards[v.id] && cardDue(S.cards[v.id], today())).length;
  const wk = Object.entries(S.stats).filter(([t, x]) => t !== 'spelling' && x.n >= 3).map(([t, x]) => [t, x.ok / x.n, x.n]).sort((a, b) => a[1] - b[1]).slice(0, 3);
  const heute = h('div', {class: 'card'}, h('h3', {}, left > 0 ? `Noch ${hrs} Std. bis zur Klausur` : 'Heute'),
    h('p', {class: 'hint'}, wk.length ? 'Schwächste Themen: ' + wk.map(([t, r, n]) => `${t} ${Math.round(r * 100)} % (${n})`).join(' · ') : 'Noch zu wenig Daten. Zwei Drills, dann zeigt sich, wo es hakt.'),
    h('div', {class: 'row'}, h('button', {class: 'btn primary', onclick: startWeak}, `Meine Schwächen (${nMiss}${gDue ? ', ' + gDue + ' jetzt fällig' : ''})`), h('button', {class: 'btn', onclick: () => { location.hash = '#cards'; }}, `Karten fällig (${dueN})`), h('button', {class: 'btn', onclick: () => { location.hash = '#mock'; }}, 'Probeklausur'), h('button', {class: 'btn', onclick: () => { location.hash = '#gruener'; }}, 'Frau Grüner Klausur'), h('button', {class: 'btn', onclick: () => { location.hash = '#tenses'; }}, '72 Zeitformen-Sätze (schwer)')));
  setPage(h('h1', {}, 'Lernen'), h('p', {class: 'lead'}, 'Eine Seite, die du am Freitagmorgen noch einmal ansehen kannst. Beginne mit dem Entscheidungsbaum.'), h('div', {class: 'card'}, h('b', {}, 'Neu: 72 schwere Zeitformen-Sätze (ohne Signalwort-Hilfe)'), h('p', {class: 'hint'}, 'Wähle die richtige Zeitform, tippe auf Wörter für die Übersetzung.'), h('button', {class: 'btn primary', onclick: () => { location.hash = '#tenses'; }}, 'Jetzt üben')), heute, h('div', {class: 'card'}, h('b', {}, 'Prüfungsmorgen'), h('p', {class: 'hint'}, 'Alles Wichtige auf einer Seite.'), h('button', {class: 'btn primary', onclick: () => { location.hash = '#cheat'; }}, 'Spickzettel öffnen')), box,
    h('div', {class: 'card'}, h('h3', {}, 'Die drei Zeiten'), h('div', {html: `<table><tr><th>Zeit</th><th>Bildung</th><th>Signal</th></tr>
      <tr><td><b>Past Simple</b></td><td>2. Form · did + Grundform</td><td>yesterday, last week, in 2020, ago</td></tr>
      <tr><td><b>Present Perfect Simple</b></td><td>have/has + 3. Form</td><td>so far, already, yet, ever, never, how many</td></tr>
      <tr><td><b>Present Perfect Progressive</b></td><td>have/has been + -ing</td><td>for, since, how long, all morning</td></tr></table>`})),
    h('div', {class: 'card'}, h('h3', {}, 'Deine Stolperstellen'),
      trap('Simple oder Progressive?', '<p>Dauer/Tätigkeit bis jetzt → <b>Progressive</b> (<i>I have been working here since 2021</i>). Zahl, Ergebnis, Zustand → <b>Simple</b> (<i>I have written three reports. I have known him for years.</i>).</p><p>Zustandsverben (know, be, have = besitzen, want, need, own, belong) haben <b>kein -ing</b>.</p>'),
      trap('so far + Anzahl', '<p><b>so far</b> und eine Anzahl → Present Perfect Simple: <i>We have sold 50 units so far.</i> Nicht: ~~We sold 50 units so far~~, nicht: ~~have been selling 50~~.</p>'),
      trap('Umformung mit Schlüsselwort', '<ol><li>Das Schlüsselwort <b>nie verändern</b> und im Satz benutzen.</li><li>Bedeutung gleich lassen, Satzanfang beachten.</li><li>Typische Muster: <i>started … in 2021 → have been working … since 2021</i> · <i>last time … → have not … since</i> · <i>first time → This is the first time I have …</i> · <i>… ago → for</i>.</li><li>Zeitform zuerst bestimmen, dann for/since.</li></ol>'),
      trap('since oder for?', '<p><b>since</b> + Zeitpunkt (since 2019, since Monday, since I joined). <b>for</b> + Zeitraum (for two hours, for years).</p><p><b>Falle:</b> „Ich arbeite seit drei Jahren hier“ = <i>I have been working here for three years</i>, nicht <i>I work</i>.</p>'),
      trap('discreet / discrete', '<p><b>discreet</b> = diskret, verschwiegen (<i>Please be discreet about the salaries.</i>)<br><b>discrete</b> = einzeln, getrennt (<i>five discrete categories</i>). Merke: <i>discreet</i> hat die zwei <b>ee</b> – die beiden e sind „verschwiegen“ zusammen.</p>'),
      trap('Irregular spelling', '<p>received · necessary · separate · responsible · experience · occurred · committed · cancelled (UK) · definitely · colleague · career · environment · independent · accommodation · recommend.</p><p>Unregelmäßige Verben: be-was-been · begin-began-begun · buy-bought · choose-chose-chosen · do-did-done · get-got-got · give-gave-given · go-went-gone · have-had-had · hold-held · lead-led · leave-left · lose-lost · meet-met · pay-paid · rise-rose-risen · run-ran-run · sell-sold · send-sent · speak-spoke-spoken · take-took-taken · write-wrote-written.</p>')),
    h('div', {class: 'card'}, h('h3', {}, 'So ist die Klausur aufgebaut (50 P.)'), h('div', {html: `<table><tr><th>Teil</th><th>Punkte</th></tr>${CORE.map(k => `<tr><td>${esc(KINDS[k].sec)}</td><td>${fmt(KINDS[k].pts)}</td></tr>`).join('')}</table>`}),
      h('p', {class: 'hint'}, 'Grammar 19,5 · Vocabulary in context 16,5 · Direct vocabulary 14. 60 Minuten, ohne Wörterbuch, kein Bewerbungsbrief. Definitionen und Cloze im Trainer sind Zusatzübungen und nicht Teil der Klausur.')),
    h('p', {class: 'hint'}, 'Auf dem iPad: Teilen-Symbol → „Zum Home-Bildschirm“. Danach läuft alles auch ohne Internet.'));
}

function viewDrill() {
  const weak = Object.keys(S.miss).length;
  setPage(h('h1', {}, 'Üben'), h('p', {class: 'lead'}, 'Kurze Runden, sofort freundliche Rückmeldung mit Erklärung. Wähle ein Aufgabenformat der Klausur.'),
    weak ? h('div', {class: 'card'}, h('b', {}, `${weak} Aufgaben noch nicht sicher`), h('div', {class: 'row'}, h('button', {class: 'btn primary', onclick: () => startWeak()}, 'Meine Schwächen üben'))) : null,
    h('div', {class: 'grid'}, ORDER.map(k => h('button', {class: 'tile', onclick: () => startDrill(k)}, h('b', {}, KINDS[k].label), h('span', {}, KINDS[k].sub))), h('button', {class: 'tile', onclick: () => { location.hash = '#tenses'; }}, h('b', {}, '72 Zeitformen-Sätze (schwer)'), h('span', {}, 'gemischte Signalwörter, auch ohne Hinweis · mit Vokabel-Übersetzung')), h('button', {class: 'tile', onclick: () => { location.hash = '#gruener'; }}, h('b', {}, 'Frau Grüner Klausur'), h('span', {}, '78 Aufgaben · lernen und drillen')), h('button', {class: 'tile', onclick: () => { location.hash = '#letter'; }}, h('b', {}, 'Bewerbungsbrief (Zusatz)'), h('span', {}, 'Nicht Teil der Klausur')), h('button', {class: 'tile', onclick: startLetterDrills}, h('b', {}, 'Brief-Drills (Zusatz)'), h('span', {}, `${(G.letterDrills || []).length} Übungen · nicht Teil der Klausur`))));
}
const TENSE_TAGS = ['pp_prog', 'pp_simple', 'so_far', 'tenses'];
function startDrill(kind) { const n = kind === 'vocab' ? 10 : kind === 'gap' ? 8 : kind === 'trans' ? 4 : null; runDrill(KINDS[kind].label, sample(kind, n), () => startDrill(kind)); }
function letterDrillBlock(d) {
  let b;
  if (d.type === 'gap') b = gapBlock({id: d.id, s: d.p, a: d.a, tag: d.tag, why: d.why});
  else if (d.type === 'choice') b = choiceBlock({id: d.id, s: d.p, o: d.o, a: d.a, tag: d.tag, why: d.why}, 1);
  else b = transBlock({id: d.id, de: d.p, en: d.a, alt: '', hint: '', tag: 'letter'});
  return b;
}
function startLetterDrills() { runDrill('Brief-Drills', shuffle(G.letterDrills || []).map(letterDrillBlock), startLetterDrills); }
function startWeak() {
  const blocks = [];
  ORDER.forEach(k => { KINDS[k].pool().filter(it => S.miss[it.id || it.s]).forEach(it => { const b = KINDS[k].make(it); blocks.push(b); }); });
  const gd = it => { const q = (S.gq || {})[it]; return q && q.at <= Date.now() ? 0 : 1; };
  blocks.sort((a, b) => gd(a.id) - gd(b.id) || Math.random() - .5);
  runDrill('Meine Schwächen', blocks.slice(0, 12), startWeak);
}
function runDrill(title, blocks, again) {
  if (!blocks.length) { setPage(h('h1', {}, title), h('p', {class: 'lead'}, 'Hier ist noch nichts offen. Gut so.'), h('button', {class: 'btn', onclick: viewDrill}, 'Zurück')); return; }
  let i = 0, got = 0, max = 0; const streak = {};
  const step = () => {
    if (i >= blocks.length) return done();
    const b = blocks[i]; let checked = false;
    const bar = h('i'); bar.style.width = (i / blocks.length * 100) + '%';
    const btn = h('button', {class: 'btn primary', type: 'button'}, 'Prüfen');
    btn.onclick = () => {
      if (!checked) {
        b.check(true); checked = true; btn.textContent = i + 1 < blocks.length ? 'Weiter' : 'Fertig';
        const r = b.check(false), f = r.max ? r.got / r.max : 0;
        if (b.kind !== 'trans' && TENSE_TAGS.includes(b.tag)) {
          streak[b.tag] = f < 1 ? (streak[b.tag] || 0) + 1 : 0;
          if (streak[b.tag] >= 2) b.el.append(h('details', {class: 'card', open: true}, h('summary', {}, 'Merkhilfe: 4-Schritte-Baum'), h('p', {html: '1) Abgeschlossene Zeit (yesterday, ago, last …, in 2023)? → <b>Past Simple</b>. 2) Sonst: Zahl, Ergebnis, Zustandsverb? → <b>Present Perfect Simple</b>. 3) Dauer oder sichtbare Folge (since, all morning, exhausted)? → <b>Present Perfect Progressive</b>.'})));
        }
      }
      else { const r = b.check(false); record(b, r); got += r.got; max += r.max; save(); i++; step(); }
    };
    setPage(h('div', {class: 'meta'}, h('span', {}, title), h('span', {}, `${i + 1} / ${blocks.length}`)), h('div', {class: 'prog'}, bar), b.el, h('div', {class: 'row end'}, h('button', {class: 'btn ghost', onclick: viewDrill}, 'Beenden'), btn));
    const f = b.el.querySelector('input,textarea'); if (f) f.focus({preventScroll: true});
    app().onkeydown = e => {
      if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA') return;
      if (e.target.tagName === 'INPUT') { const all = [...b.el.querySelectorAll('input:not(:disabled)')], k = all.indexOf(e.target); if (!checked && k >= 0 && k < all.length - 1) { all[k + 1].focus(); e.preventDefault(); return; } }
      if (e.target.tagName !== 'BUTTON') { e.preventDefault(); btn.click(); }
    };
  };
  const done = () => {
    app().onkeydown = null;
    const pct = max ? Math.round(got / max * 100) : 0;
    setPage(h('h1', {}, 'Geschafft'), h('div', {class: 'card'}, h('div', {class: 'big'}, pct + ' %'), h('p', {class: 'lead'}, `${fmt(got)} von ${fmt(max)} Punkten. ${pct >= 80 ? 'Das sitzt schon gut.' : pct >= 50 ? 'Solide Basis, die Fehler landen in deinen Schwächen.' : 'Kein Problem: Genau dafür übst du. Nochmal, ruhig und Schritt für Schritt.'}`)),
      h('div', {class: 'row'}, h('button', {class: 'btn primary', onclick: again}, 'Noch eine Runde'), h('button', {class: 'btn', onclick: viewDrill}, 'Anderes Format'), h('button', {class: 'btn ghost', onclick: viewWeak}, 'Schwächen ansehen')));
  };
  step();
}

/* ---------- flashcards (SM-2 light) ---------- */
const EXAM_DEFAULT = '2026-12-18T08:00';
const examMs = () => new Date(S.exam || EXAM_DEFAULT).getTime();
const cram = () => { const d = examMs() - Date.now(); return d > 0 && d < 24 * 36e5; };   /* exam within 24 h: no interval longer than 6 h */
const cardDue = (c, t) => c.dueAt ? c.dueAt <= Date.now() : c.due <= t;
function rateCard(id, q) { // q: 0 again, 1 hard, 2 good, 3 easy
  const c = S.cards[id] = S.cards[id] || {ef: 2.5, iv: 0, n: 0, due: 0, lapses: 0};
  if (q === 0) { c.n = 0; c.iv = 0; c.lapses++; c.ef = Math.max(1.3, c.ef - 0.2); c.due = today(); }
  else {
    c.ef = Math.max(1.3, c.ef + (q === 1 ? -0.15 : q === 3 ? 0.1 : 0));
    c.iv = c.n === 0 ? (q === 3 ? 3 : 1) : c.n === 1 ? (q === 3 ? 6 : 3) : Math.round(c.iv * c.ef * (q === 1 ? 0.8 : q === 3 ? 1.3 : 1));
    c.n++; c.due = today() + Math.max(1, c.iv);
  }
  if (cram()) c.dueAt = Date.now() + [10 * 6e4, 60 * 6e4, 3 * 36e5, 6 * 36e5][q]; else delete c.dueAt;
  save();
}
function viewCards() {
  const t = today(), left = Math.max(0, 20 - (S.newDay.d === t ? S.newDay.n : 0));
  const due = V.filter(v => S.cards[v.id] && cardDue(S.cards[v.id], t)).sort((a, b) => (S.cards[a.id].dueAt || S.cards[a.id].due * 864e5) - (S.cards[b.id].dueAt || S.cards[b.id].due * 864e5));
  const fresh = V.filter(v => !S.cards[v.id]).slice(0, left);
  const known = Object.keys(S.cards).length;
  const pv = h('input', {type: 'checkbox', checked: !!S.prov, onchange: e => { S.prov = e.target.checked; save(); rebuildV(); viewCards(); }});
  const ex = h('input', {type: 'datetime-local', class: 'txt', value: S.exam || EXAM_DEFAULT, onchange: e => { S.exam = e.target.value || null; save(); viewCards(); }});
  setPage(h('h1', {}, 'Karteikarten'), h('p', {class: 'lead'}, 'Deutsch → Englisch. Die Abstände wachsen, sobald du eine Karte sicher kannst.'),
    cram() ? h('div', {class: 'card'}, h('b', {}, 'Prüfungsmodus: Klausur in weniger als 24 Stunden'), h('p', {class: 'hint'}, 'Karten kommen jetzt nach 10 Minuten bis höchstens 6 Stunden wieder.')) : null,
    h('details', {class: 'noprint'}, h('summary', {}, 'Einstellungen'), h('label', {style: 'display:flex;gap:10px;align-items:center;min-height:44px'}, pv, 'Erweiterte, ungeprüfte Karten (provisorische Liste) einbeziehen'), h('label', {style: 'display:block'}, 'Klausurbeginn (bitte korrigieren)', ex)),
    h('div', {class: 'grid'}, [['Fällig', due.length], ['Neu heute', fresh.length], ['Schon gelernt', known]].map(([l, n]) => h('div', {class: 'card'}, h('div', {class: 'big'}, n), h('span', {class: 'hint'}, l)))),
    (due.length + fresh.length) ? h('button', {class: 'btn primary', onclick: () => runCards(due.concat(fresh))}, 'Starten') : h('p', {class: 'lead'}, 'Für heute ist alles erledigt. Morgen warten neue Karten.'));
}
function runCards(queue) {
  queue = queue.slice(); const total = queue.length; let doneN = 0;
  const step = () => {
    if (!queue.length) { app().onkeydown = null; setPage(h('h1', {}, 'Fertig für jetzt'), h('p', {class: 'lead'}, 'Ruhig und sauber gearbeitet.'), h('button', {class: 'btn primary', onclick: viewCards}, 'Zurück')); return; }
    const v = queue[0], inp = h('input', {class: 'txt', type: 'text', placeholder: 'English …', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false'});
    const fb = fbBox(), rate = h('div', {class: 'rate', hidden: true}), bar = h('i'); bar.style.width = (doneN / total * 100) + '%';
    let shown = false;
    const reveal = () => {
      if (shown) return; shown = true; inp.disabled = true; const r = accepts(inp.value, v.en.join('|')); if (inp.value) inp.classList.add(r ? 'ok' : 'bad');
      showFb(fb, r ? 'ok' : 'info', `<b>${esc(v.en.join(' / '))}</b>`); rate.hidden = false; check.hidden = true;
      if (r) { /* suggest */ rate.children[2].classList.add('primary'); }
    };
    const check = h('button', {class: 'btn primary', type: 'button', onclick: reveal}, 'Prüfen');
    ['Nochmal', 'Schwer', 'Gut', 'Leicht'].forEach((l, q) => rate.append(h('button', {class: 'btn', type: 'button', onclick: () => {
      const isNew = !S.cards[v.id]; rateCard(v.id, q);
      if (isNew) { if (S.newDay.d !== today()) S.newDay = {d: today(), n: 0}; S.newDay.n++; save(); }
      queue.shift(); if (q === 0) queue.splice(Math.min(3, queue.length), 0, v); else doneN++; step();
    }}, `${l}`)));
    setPage(h('div', {class: 'meta'}, h('span', {}, 'Karten'), h('span', {}, `${doneN} / ${total}`)), h('div', {class: 'prog'}, bar), h('div', {class: 'card'}, h('p', {class: 'de'}, v.de), inp, fb), h('div', {class: 'row end'}, check), rate);
    inp.focus({preventScroll: true});
    app().onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!shown) reveal(); else rate.children[2].click(); } else if (shown && '1234'.includes(e.key)) rate.children[+e.key - 1].click(); };
  };
  step();
}

/* ---------- mock exam ---------- */
const MOCK_MIN = 60;
function viewMock() {
  const last = S.mocks[S.mocks.length - 1];
  const ext = h('input', {type: 'checkbox', id: 'ext'}), nd = h('input', {type: 'checkbox', id: 'nd', checked: true});
  const total = e => CORE.concat(e ? EXT : []).reduce((a, k) => a + KINDS[k].pts, 0);
  const opts = () => ({ext: ext.checked, nodict: nd.checked});
  setPage(h('h1', {}, 'Probeklausur'), h('p', {class: 'lead'}, `Frau Grüner Klausur: ${MOCK_MIN} Minuten, genau 50 Punkte, kein Wörterbuch, kein Brief. Rückmeldung gibt es erst am Ende.`),
    h('div', {class: 'card'}, h('div', {html: `<table>${CORE.map(k => `<tr><td>${esc(KINDS[k].sec)}</td><td>${fmt(KINDS[k].pts)} P.</td></tr>`).join('')}<tr><td><b>Summe</b></td><td><b>${fmt(total(false))} P.</b></td></tr></table>`}),
      h('p', {class: 'hint'}, `Klausur: ${fmt(total(false))} P. in ${MOCK_MIN} Minuten. Grammatik 19,5 + Kontext-Vokabeln 16,5 + Direkte Vokabeln 14.`),
            h('label', {style: 'display:flex;gap:10px;align-items:center;min-height:44px'}, nd, 'Ohne Wörterbuch und ohne Hilfen')),
    last ? h('p', {class: 'hint'}, `Letzter Versuch: ${fmt(last.got)} / ${fmt(last.max)} Punkte (${new Date(last.t).toLocaleDateString('de-DE')}).`) : null,
    h('p', {class: 'hint'}, 'Geprüfte, festgepinnte Klausuren (je 50 P., 60 Min.):'), h('div', {class: 'row'}, [0, 1, 2].filter(i => G.mocks && G.mocks[i]).map((i, k) => h('button', {class: 'btn' + (k === 0 ? ' primary' : ''), onclick: () => runMock(Object.assign(opts(), {mock: i}))}, G.mocks[i].btn || 'Feste Klausur ' + (i + 1)))),
    h('details', {}, h('summary', {}, 'Zufällige Übungsklausur (50 P., 60 Min.)'), h('div', {class: 'row'}, h('button', {class: 'btn', onclick: () => runMock(opts())}, 'Zufällige Probeklausur'))),
    h('details', {}, h('summary', {}, 'Zusatzübungen (nicht Teil der Frau Grüner Klausur)'), h('p', {class: 'hint'}, 'Definitionen, Cloze und erweiterte Teile stehen nicht im Protokoll. Sie bringen keine Klausurpunkte.'), h('label', {style: 'display:flex;gap:10px;align-items:center;min-height:44px'}, ext, 'Zufällige Klausur mit Zusatzteilen (Definitionen, Cloze)'), h('div', {class: 'row'}, h('button', {class: 'btn', onclick: () => runMock(Object.assign(opts(), {mock: 3}))}, G.mocks && G.mocks[3] ? G.mocks[3].btn : 'Klausur 4'))),
    h('p', {class: 'hint'}, 'Klausuren 1 bis 3 haben genau 50 Punkte, so wie die Frau Grüner Klausur.'));
}
function sectionBlocks(sp) {
  const ch = i => choiceBlock(i, 0.5);
  const B = {gap: () => sp.items.map(gapBlock), mc: () => sp.items.map(ch), opt3: () => sp.items.map(ch), trans: () => sp.items.map(transBlock), transform: () => sp.items.map(transformBlock), opt2: () => sp.items.map(ch), missing: () => sp.items.map(missingBlock),
    vocab: () => sp.items.map(vocabBlock), orgcloze: () => [bankBlock(sp.set, 'orgcloze')], wordbank: () => [bankBlock(sp.set, 'wordbank')], verbbank: () => [bankBlock(sp.set, 'verbbank')], defmatch: () => [defBlock(sp.set)]};
  return B[sp.k]().map(b => { b.kindKey = sp.k; return b; });
}
function fixedBlocks(mk, k) {
  if (!mk[k]) return [];
  return sectionBlocks({k, items: mk[k], set: mk[k]});
}
function runMock(o) {
  o = o || {ext: true, nodict: true}; NODICT = !!o.nodict;
  const fixed = o.mock != null ? G.mocks[o.mock] : null, MIN = fixed && fixed.min || MOCK_MIN;
  let sections;
  if (fixed && fixed.sections) {
    sections = fixed.sections.map(s => ({k: s.k, title: s.title || KINDS[s.k].sec, blocks: sectionBlocks(s)}));
  } else {
    sections = CORE.map(k => ({k, title: KINDS[k].sec, blocks: fixed ? fixedBlocks(fixed, k) : sample(k, null, false, true)}));
    if (o.ext) EXT.forEach(k => sections.push({k, title: KINDS[k].sec, blocks: sample(k)}));
  }
  let left = MIN * 60, submitted = false;
  const clock = h('b', {}, ''), summary = h('div');
  const tick = () => { clock.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0'); };
  const parts = [];
  sections.forEach(s => {
    const max = s.blocks.reduce((a, b) => a + b.check(false).max, 0);
    parts.push(h('div', {class: 'sec'}, h('h3', {}, s.title), h('span', {}, fmt(max) + ' P.')));
    s.blocks.forEach(b => parts.push(h('div', {class: 'mockq'}, b.el)));
  });
  const compute = () => {
    let got = 0, max = 0, lg = null; const rows = [];
    sections.forEach(s => {
      const r = s.blocks.reduce((a, b) => { const c = b.check(false); return {got: a.got + c.got, max: a.max + c.max}; }, {got: 0, max: 0});
      if (s.track === 'letter') lg = r; else { got += r.got; max += r.max; rows.push([s.title, r]); }
    });
    return {got, max, rows, letter: lg};
  };
  const showSummary = () => {
    const c = compute(), pct = Math.round(c.got / c.max * 100);
    S.mocks[S.mocks.length - 1] = {t: Date.now(), got: c.got, max: c.max}; save();
    summary.replaceChildren(h('div', {class: 'card'}, h('div', {class: 'big'}, `${fmt(c.got)} / ${fmt(c.max)}`), h('p', {class: 'lead'}, `${pct} %. ${pct >= 50 ? 'Bestanden-Bereich. Schau dir unten jede Korrektur in Ruhe an.' : 'Noch nicht ganz. Die Korrekturen unten zeigen dir genau, wo die Punkte liegen.'} Übersetzungen und Umformungen sind teils Selbstbewertung.`),
      h('div', {html: `<table>${c.rows.map(([n, r]) => `<tr><td>${esc(n)}</td><td>${fmt(r.got)} / ${fmt(r.max)}</td></tr>`).join('')}</table>`}),
      h('div', {class: 'row'}, h('button', {class: 'btn primary', onclick: startWeak}, 'Fehler üben'), h('button', {class: 'btn', onclick: viewMock}, 'Fertig'))));
  };
  const submit = () => {
    if (submitted) return; submitted = true; clearInterval(timerId);
    sections.forEach(s => s.blocks.forEach(b => { b.onRate = showSummary; const r = b.check(true); record(b, r); }));
    S.mocks.push({t: Date.now(), got: 0, max: 50}); NODICT = false; showSummary(); save(); submitBtn.remove(); clockRow.remove();
    window.scrollTo({top: 0, behavior: 'smooth'});
  };
  const submitBtn = h('button', {class: 'btn primary', onclick: submit}, 'Abgeben und auswerten');
  const clockRow = h('div', {class: 'timer'}, h('span', {}, 'Verbleibende Zeit'), clock);
  setPage(h('h1', {}, 'Probeklausur'), clockRow, summary, parts, h('div', {class: 'row end'}, submitBtn));
  tick(); timerId = setInterval(() => { left--; tick(); if (left <= 0) submit(); }, 1000);
}

/* ---------- cover-letter studio ---------- */
function viewLetter() {
  S.letters = S.letters || {};
  let task = G.letters[0];
  const wrap = h('div');
  const draw = () => {
    const ta = h('textarea', {class: 'txt', rows: 16, spellcheck: 'false', autocapitalize: 'sentences', placeholder: 'Dear Sir or Madam, …'});
    ta.value = S.letters[task.id] || '';
    const cnt = h('div', {class: 'hint'}), saved = h('span', {class: 'hint'}, ''), list = h('div', {class: 'card'});
    let t;
    const upd = () => {
      const c = letterChecks(ta.value, task), wc = (ta.value.trim().match(/\S+/g) || []).length;
      cnt.textContent = `${wc} Wörter · Ziel ${task.min}–${task.max}`;
      list.replaceChildren(h('b', {}, 'Rubrik (automatisch)'), h('ul', {style: 'list-style:none;padding:0;margin:8px 0 0'}, c.map(x => h('li', {}, (x.ok ? '✓ ' : '○ ') + x.l))), h('p', {class: 'hint'}, 'Prüfe zusätzlich selbst: since/for, Rechtschreibung, False Friends, Absätze.'));
    };
    ta.addEventListener('input', () => { upd(); clearTimeout(t); t = setTimeout(() => { S.letters[task.id] = ta.value; save(); saved.textContent = 'Entwurf gespeichert'; }, 500); });
    const ins = ph => { const a = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, a) + ph.replace(/ …$/, ' ') + ta.value.slice(a); ta.focus(); ta.dispatchEvent(new Event('input')); };
    const bank = h('div', {}, Object.keys(G.phrases).map(k => h('details', {}, h('summary', {}, k), h('div', {class: 'bank'}, G.phrases[k].map(ph => h('button', {type: 'button', class: 'chip', onclick: () => ins(ph)}, ph))))));
    wrap.replaceChildren(h('div', {class: 'row'}, G.letters.map(l => h('button', {class: 'btn' + (l === task ? ' primary' : ''), onclick: () => { task = l; draw(); }}, l.title))),
      h('div', {class: 'card'}, h('p', {class: 'hint'}, 'Anzeige'), h('p', {}, task.ad), h('p', {class: 'hint'}, 'Aufbau'), h('ol', {}, task.scaffold.map(x => h('li', {}, x)))),
      ta, h('div', {class: 'row between'}, cnt, saved), list, h('h3', {}, 'Formulierungen'), bank,
      h('h3', {}, 'Musterbriefe'), (G.models || []).map(m => h('details', {}, h('summary', {}, m.title), m.paras.map(p => h('p', {}, p)), m.notes.length ? h('p', {class: 'hint'}, m.notes.join(' · ')) : null)),
      h('div', {class: 'row'}, h('button', {class: 'btn ghost', onclick: () => { if (confirm('Entwurf löschen?')) { delete S.letters[task.id]; save(); draw(); } }}, 'Entwurf löschen')));
    upd();
  };
  draw();
  setPage(h('h1', {}, 'Bewerbungsbrief (Zusatz)'), h('p', {class: 'lead'}, 'Zusatzübung: Der Bewerbungsbrief ist nicht Teil der Frau Grüner Klausur und bringt keine Prüfungspunkte. Dein Entwurf wird automatisch auf diesem Gerät gespeichert.'), wrap);
}

/* ---------- exam-morning cheat sheet (own R3 sheet + Gemini R5 15-minute sheet, merged) ---------- */
function viewCheat() {
  const T = (head, rows) => h('div', {html: `<table><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`});
  const card = (title, ...kids) => h('div', {class: 'card'}, h('h3', {}, title), ...kids);
  const list = items => h('ul', {html: items.map(i => `<li>${i}</li>`).join('')});
  setPage(h('h1', {}, 'Spickzettel für Freitag'), h('p', {class: 'lead'}, '10 Minuten vor der Klausur lesen, nicht mehr lernen. Funktioniert offline. Drucken oder als PDF sichern über das Teilen-Menü.'),
    h('div', {class: 'row noprint'}, h('button', {class: 'btn', onclick: () => window.print()}, 'Drucken')),
    card('1 · Der Entscheidungsbaum (2 Min.)', list([
      '<b>Schritt 1: Abgeschlossene Zeit?</b> (yesterday, last week/quarter, in 2023, two days ago, when I joined) → <b>Past Simple</b> (worked, rose, paid, brought, led, dealt, laid, cost). Deutsches Perfekt + abgeschlossene Zeit wird im Englischen Past Simple.',
      '<b>Schritt 2: Offene Zeit / Bezug zu jetzt?</b> (so far, up to now, yet, already, just, today, this week/quarter, since, for) → weiter zu Schritt 3.',
      '<b>Schritt 3: Zahl, Prozent, fertiges Ergebnis oder Zustandsverb?</b> (by 15 %, 4 emails, 12 clients, completed today; know, own, belong, need, hold rights) → <b>Present Perfect Simple</b> (has risen by 15 %, have signed 14 deals, have known).',
      '<b>Schritt 4: Andauernde Tätigkeit oder sichtbare Folge?</b> (all morning, since 8 a.m., for 4 hours; exhausted, hoarse voice, messy desk) → <b>Present Perfect Progressive</b> (have been negotiating).'])),
    card('2 · Die sechs Sperren', list([
      '<b>Zahl/Betrag = Simple:</b> has risen by 15 % (nie: has been rising by 15 %).',
      '<b>so far / up to now + Anzahl = Simple:</b> So far this quarter, we have closed 19 deals (nie Past Simple).',
      '<b>Heute schon fertig = Simple:</b> I have finished three reports today.',
      '<b>Schlüsselwort (BOLD) nie ändern</b> und alle Nomen des Ausgangssatzes behalten, sonst 0 P.',
      '<b>first / second / third time:</b> This is the second time (that) our CEO has pitched … (Present Perfect).',
      '<b>ages / X years since:</b> It is ages since we last met · It has been two years since the board approved … (Past Simple nach since).',
      '<b>„seit“ im Deutschen steht im Präsens, im Englischen Present Perfect:</b> have been working since 2021.'])),
    card('3 · Rechtschreib- und Verwechslungsfallen (strikt, 0 P.)', T(['richtig', 'falsch'], [
      ['<b>brought</b>', '<s>brang, bringed</s>'], ['<b>paid</b>', '<s>payed</s>'], ['<b>laid</b>', '<s>layed</s>'], ['<b>dealt</b>', '<s>dealed</s>'], ['<b>led</b>', '<s>lead, leaded</s>'], ['<b>cost</b> (Preis)', '<s>costed</s>'],
      ['<b>discreet</b> = verschwiegen · <b>discrete</b> = einzeln, getrennt', 'nicht vertauschen'], ['<b>economical</b> = sparsam · economic = wirtschaftlich', '<s>economic van</s>'],
      ['<b>affect</b> (Verb) · effect (Nomen)', '<s>will effect margin</s>'], ['<b>current</b> = aktuell · actual = tatsächlich', '<s>my actual CEO</s>'],
      ['<b>possibly</b> = eventuell · eventually = schließlich', '<s>could eventually relocate</s>'], ['<b>ensure</b> = sicherstellen · insure = versichern', '<s>insure quality</s>'],
      ['<b>principle</b> = Grundsatz · principal = Haupt-/Leiter', '<s>core principal</s>'], ['<b>stationery</b> = Schreibwaren · stationary = stillstehend', '<s>office stationary</s>'],
      ['<b>complement</b> = ergänzen · compliment = loben', '<s>compliment our suite</s>'], ['<b>minutes</b> (Sitzungsprotokoll, immer Plural)', '<s>protocol</s>'],
      ['<b>headquarters</b> (immer mit -s; keine Abkürzung)', '<s>headquarter, HQ</s>'], ['<b>subsidiary</b> · parent company', '<s>subsidary, mother company</s>'],
      ['<b>personnel</b> = Personal · personal = persönlich', '<s>personal files (HR)</s>'], ['<b>stakeholder</b> = Interessenträger · shareholder = Aktionär', 'nicht vertauschen']]),
      h('p', {class: 'hint'}, 'Weitere Wörter mit Falle: consensus · bottleneck · outsource · accommodation · necessary · separate · received · definitely · colleague · environment · independent · recommend · responsible · occurred · committed. Keine Abkürzungen: chief executive officer, annual general meeting, unique selling proposition, curriculum vitae.')),
    card('4 · Zusatz: Unternehmensorganisation, feste Verbindungen (nicht im Protokoll)', list([
      'headquartered <b>in</b> · based <b>in</b> · reports <b>to</b> · accountable <b>to</b> … <b>for</b> · in <b>charge</b> of · responsible <b>for</b> · owned <b>by</b> · outsource … <b>to</b> · delegate … <b>to</b>',
      'flat <b>hierarchy</b> · matrix structure · lines of <b>accountability</b> / authority / command · reporting lines',
      'board of directors (Vorstand) · supervisory board (Aufsichtsrat) · annual general meeting · parent company · subsidiary · branch · spin off · head up · preside over'])),
    card('5 · Wichtige Vokabelpaare', T(['Deutsch', 'English'], [['Jahresabschluss', 'annual financial statements'], ['Gemeinkosten', 'overhead'], ['Verbindlichkeit (Bilanz)', 'liability'], ['Umsatz', 'revenue / turnover'], ['Gewinnschwelle', 'break-even point'], ['Probezeit', 'probationary period'], ['Kündigungsfrist', 'notice period'], ['Abfindung', 'severance pay'], ['Vorstandsvorsitzender', 'chief executive officer'], ['Beschaffung / Einkauf', 'procurement / purchasing'], ['Übernahme / Fusion', 'acquisition / merger'], ['Zielgruppe', 'target audience']])),
    card('6 · Zeitplan: 60 Minuten, kein Wörterbuch', list([
      '<b>0–18 Min. Grammatik (19,5 P.):</b> Entscheidungsbaum mechanisch anwenden, paid / brought / led prüfen, Schlüsselwort unverändert, Übersetzungen (10 P.) nicht auslassen.',
      '<b>18–38 Min. Vokabeln im Kontext (16,5 P.):</b> Wortkasten, drei Möglichkeiten, zwei Möglichkeiten, fehlende Buchstaben, Verbkasten. Benutzte Wörter im Kasten durchstreichen.',
      '<b>38–54 Min. Direkte Vokabeln (14 P.):</b> 28 Wörter DE → EN, genau schreiben, keine Abkürzungen.',
      '<b>54–60 Min. Fallen-Check:</b> brang/payed, discreet/discrete, veränderte Schlüsselwörter, Pflicht-Nomen im Umformungssatz.',
      'Sichere Punkte zuerst: Lückentexte und Vokabeln. Nichts leer lassen.'])),
    h('p', {class: 'hint'}, 'Du hast das geübt. Ruhig atmen, Satz für Satz.'));
}

/* ---------- weakness tracker ---------- */
function viewWeak() {
  const tags = Object.keys(S.stats).map(t => [t, S.stats[t].ok / S.stats[t].n, S.stats[t].n]).sort((a, b) => a[1] - b[1]);
  const items = [];
  ORDER.forEach(k => KINDS[k].pool().forEach(it => { const m = S.miss[it.id || it.s]; if (m) items.push({m, k, it}); }));
  items.sort((a, b) => b.m - a.m);
  const label = x => x.it.s || x.it.de || x.it.title || '';
  const hist = S.mocks.filter(m => m.got).slice(-5);
  setPage(h('h1', {}, 'Schwächen'), h('p', {class: 'lead'}, tags.length ? 'Hier siehst du, wo Punkte liegen. Oben steht, was als Nächstes dran ist.' : 'Sobald du ein paar Aufgaben gemacht hast, erscheint hier dein Profil.'),
    tags.length ? h('div', {class: 'card'}, h('h3', {}, 'Nach Thema'), tags.map(([t, p, n]) => h('div', {style: 'margin:10px 0'}, h('div', {class: 'meta'}, h('span', {}, TAGS[t] || t), h('span', {}, `${Math.round(p * 100)} % · ${n}`)), h('div', {class: 'bar'}, h('i', {class: p < .5 ? 'low' : p < .8 ? 'mid' : '', style: `width:${Math.round(p * 100)}%`}))))) : null,
    items.length ? h('div', {class: 'card'}, h('h3', {}, 'Noch nicht sicher'), h('ul', {}, items.slice(0, 12).map(x => h('li', {}, label(x).replace('___', '___').slice(0, 110), h('span', {class: 'tag'}, ' ' + x.m + '×')))), h('button', {class: 'btn primary', onclick: startWeak}, 'Diese Aufgaben üben')) : null,
    hist.length ? h('div', {class: 'card'}, h('h3', {}, 'Probeklausuren'), h('div', {html: `<table>${hist.map(m => `<tr><td>${new Date(m.t).toLocaleDateString('de-DE')}</td><td>${fmt(m.got)} / ${fmt(m.max)}</td></tr>`).join('')}</table>`})) : null,
    h('div', {class: 'card'}, h('p', {class: 'hint'}, 'Dein Fortschritt liegt nur auf diesem Gerät.'), h('button', {class: 'btn ghost', onclick: () => { if (confirm('Fortschritt wirklich zurücksetzen?')) { S = {cards: {}, stats: {}, miss: {}, mocks: [], newDay: {d: 0, n: 0}, theme: S.theme, exam: S.exam, prov: S.prov}; save(); viewWeak(); } }}, 'Fortschritt zurücksetzen')));
}

/* ---------- router, theme, boot ---------- */
/* ---------- Frau Grüner Klausur: isolated mode (own data file, own storage key gruener_memorize_v1) ---------- */
const GK = 'gruener_memorize_v1'; let GS = {st: {}, pos: 0, filter: 'all', hide: false};
try { Object.assign(GS, JSON.parse(localStorage.getItem(GK)) || {}); } catch (e) {}
const gsave = () => { try { localStorage.setItem(GK, JSON.stringify(GS)); } catch (e) {} };
let GD = null, gTab = 'memo';
const gst = id => (GS.st[id] = GS.st[id] || {s: 0, last: -9, m: false, miss: 0, seen: 0});
const GORIGIN = {protocol: ['gp', 'Protokoll 1:1'], source: ['gs', 'Echte Aufgabe aus Quelle'], vocablist: ['gv', 'Aus Vokabelliste'], derived: ['gd', 'abgeleitet/erfunden · kein Match in den Quellen']};
const gBadge = it => h('span', {class: 'tag ' + GORIGIN[it.origin][0]}, GORIGIN[it.origin][1]);
const gSrc = it => it.src ? h('p', {class: 'hint'}, (it.origin === 'source' ? 'Quelle: ' : 'Liste: ') + it.src + (it.keyBy === 'trainer' ? ' · Lösung von uns bestimmt (Quelle ohne Schlüssel)' : it.keyBy === 'notebooklm' ? ' · Lösung laut NotebookLM-Abgleich' : '') + (it.note ? ' · ' + it.note : '')) : null;
const GFILT = {
  all: ['Alle', i => true], proto: ['Nur Protokoll', i => i.origin === 'protocol'], src: ['Echte Quellen', i => i.origin === 'source'], extra: ['Zusatz Vince Ex.4', i => true], gram: ['Grammatik', i => i.sec[0] === 'G'], voc: ['Vokabeln', i => i.sec[0] === 'V'],
  de: ['DE → EN', i => i.sec === 'T1'], open: ['Noch nicht gemeistert', i => !gst(i.id).m]
};
function gLead() {
  const c = o => GD.items.filter(i => i.origin === o).length;
  return `Gedächtnisprotokoll WiSe 25/26: ${GD.items.length} Aufgaben, 50 Punkte, 60 Minuten, kein Brief. Herkunft: ${c('protocol')} 1:1 aus dem Protokoll, ${c('source')} echte Aufgaben aus deinen Kursunterlagen (Vince, Work, A good fit, I'm so confused), ${c('vocablist')} aus der Vokabelliste, ${c('derived')} erfunden ohne Quelle (G3, V2, V5, zwei V1). Dieser Modus ist von den Probeklausuren getrennt.`;
}
function gBars() {
  const P = GD.items.filter(i => i.origin === 'protocol'), mp = P.filter(i => gst(i.id).m).length, ma = GD.items.filter(i => gst(i.id).m).length;
  const bar = (l, a, b) => h('div', {class: 'gbar'}, h('span', {}, `${l}: ${a}/${b}`), h('div', {class: 'gtrack'}, h('i', {style: `width:${b ? Math.round(100 * a / b) : 0}%`})));
  return h('div', {class: 'card'}, bar('Protokoll 1:1', mp, P.length), bar('Ganze Klausur', ma, GD.items.length));
}
function viewGruener() {
  gload().then(() => gView()).catch(() => setPage(h('h1', {}, 'Frau Grüner Klausur'), h('p', {class: 'lead'}, 'Die Daten konnten nicht geladen werden. Einmal online öffnen, danach geht es offline.')));
}
const gload = () => GD ? Promise.resolve(GD) : fetch('data/gruener.json').then(r => r.json()).then(d => (GD = d));
function gView() {
  const tabs = h('div', {class: 'row noprint'}, [['memo', 'Alle Lösungen lernen'], ['drill', 'Drill bis 100 %']].map(([k, l]) => h('button', {class: 'btn' + (gTab === k ? ' primary' : ''), 'aria-pressed': String(gTab === k), onclick: () => { gTab = k; gView(); }}, l)));
  const head = [h('h1', {}, 'Frau Grüner Klausur'), h('p', {class: 'lead'}, gLead()), tabs, gBars()];
  if (gTab === 'memo') return setPage(...head, ...gMemo());
  gMenu(head);
}
function gMemo() {
  const out = [h('div', {class: 'row noprint'}, h('button', {class: 'btn', onclick: () => { GS.hide = !GS.hide; gsave(); gView(); }}, GS.hide ? 'Lösungen zeigen' : 'Lösungen verdecken (antippen zum Aufdecken)'))];
  GD.sections.forEach(sec => {
    const its = GD.items.filter(i => i.sec === sec.id);
    out.push(h('div', {class: 'card'}, h('h3', {}, `${sec.id} · ${sec.title}`), h('p', {class: 'hint'}, `${sec.n} × ${fmt(sec.each)} P. = ${fmt(sec.pts)} Punkte`),
      sec.bank ? h('p', {class: 'hint'}, 'Wortkasten: ' + sec.bank.join(' · ')) : null,
      its.map(it => {
        const sol = h('div', {class: 'gsol' + (GS.hide ? ' hid' : ''), tabindex: 0, role: 'button', onclick: e => e.currentTarget.classList.toggle('hid')}, it.sol, it.acc.length > 1 ? h('small', {}, ' · auch: ' + it.acc.slice(1).join(' / ')) : null);
        return h('div', {class: 'q gq'}, h('p', {class: 'de'}, gBadge(it), ' ', it.prompt), it.opts ? h('p', {class: 'hint'}, it.opts.map((o, k) => 'abc'[k] + ') ' + o).join('   ')) : null, sol, h('p', {class: 'hint'}, it.rule), gSrc(it), gst(it.id).m ? h('span', {class: 'tag'}, 'gemeistert') : null);
      })));
  });
  if ((GD.extras || []).length) out.push(h('div', {class: 'card'}, h('h3', {}, 'Zusatz · weitere echte Aufgaben aus Vince Ex.4 (zählen nicht zu den 78)'), h('p', {class: 'hint'}, 'Die Prüfung nimmt "basically Vince Nr. 4 mit anderen Sätzen". Hier die übrigen Sätze aus der Quelle zum Üben.'),
    GD.extras.map(it => h('div', {class: 'q gq'}, h('p', {class: 'de'}, gBadge(it), ' ', it.prompt), h('div', {class: 'gsol' + (GS.hide ? ' hid' : ''), tabindex: 0, role: 'button', onclick: e => e.currentTarget.classList.toggle('hid')}, it.sol), h('p', {class: 'hint'}, it.rule), gSrc(it)))));
  const tot = GD.items.reduce((a, i) => a + i.pts, 0);
  out.push(h('div', {class: 'card'}, h('b', {}, `Summe: ${GD.items.length} Aufgaben · ${fmt(tot)} Punkte · Grammatik 19,5 + Kontext-Vokabeln 16,5 + Direkte Vokabeln 14`)));
  return out;
}
function gMenu(head) {
  const pills = h('div', {class: 'row'}, Object.entries(GFILT).map(([k, [l, f]]) => h('button', {class: 'btn' + (GS.filter === k ? ' primary' : ''), 'aria-pressed': String(GS.filter === k), onclick: () => { GS.filter = k; gsave(); gView(); }}, `${l} (${(k === 'extra' ? GD.extras || [] : GD.items).filter(f).length})`)));
  const set = (GS.filter === 'extra' ? GD.extras || [] : GD.items).filter(GFILT[GS.filter][1]).filter(i => !gst(i.id).m);
  setPage(...head, h('div', {class: 'card'}, h('h3', {}, 'Was drillen?'), pills, h('p', {class: 'hint'}, `${set.length} offene Aufgaben in dieser Auswahl. Gemeistert heißt: zweimal richtig, mit mindestens 2 anderen Karten dazwischen, ohne Hinweis und ohne Rechtschreibfalle. Ein Fehler setzt zurück und bringt die Karte nach 3 Karten wieder.`),
    h('div', {class: 'row'}, h('button', {class: 'btn primary', disabled: !set.length, onclick: () => gRun(gOrder(set, false))}, 'Der Reihe nach (Protokoll zuerst)'), h('button', {class: 'btn', disabled: !set.length, onclick: () => gRun(gOrder(set, true))}, 'Gemischt'),
      h('button', {class: 'btn ghost', onclick: () => { if (confirm('Fortschritt in diesem Modus zurücksetzen?')) { GS.st = {}; GS.pos = 0; gsave(); gView(); } }}, 'Zurücksetzen'))));
}
function gOrder(set, mix) { return mix ? shuffle(set) : set.slice().sort((a, b) => (b.origin === 'protocol') - (a.origin === 'protocol')); }
function gRun(queue) {
  const total = queue.length, start = queue.filter(i => !gst(i.id).m).length;
  const step = () => {
    if (!queue.length) {
      const bad = GD.items.filter(i => gst(i.id).miss).length;
      return setPage(h('h1', {}, 'Geschafft'), h('div', {class: 'card'}, h('p', {}, `${total} Aufgaben gemeistert. Gesamt: ${GD.items.filter(i => gst(i.id).m).length}/${GD.items.length}.`)), gBars(), h('button', {class: 'btn primary', onclick: gView}, 'Zurück'));
    }
    const it = queue[0], stt = gst(it.id), typed = !it.opts;
    let hint = false, done = false, inp = null, chosen = null, inps = [];
    const fb = fbBox(), sec = GD.sections.find(s => s.id === it.sec);
    const finish = (clean, html) => {
      if (done) return; done = true; queue.shift();
      stt.seen++; GS.pos++;
      let again = false;
      if (!clean) { stt.s = 0; stt.miss++; stt.m = false; again = true; }
      else if (stt.s === 0) { stt.s = 1; stt.last = GS.pos; again = true; }
      else if (GS.pos - stt.last - 1 >= Math.min(2, queue.length)) { stt.s = 2; stt.m = true; }
      else { stt.last = GS.pos; again = true; }
      if (again) queue.splice(Math.min(3, queue.length), 0, it);
      gsave();
      showFb(fb, clean ? 'ok' : 'bad', html + `<br>Lösung: <b>${esc(it.sol)}</b>${it.acc.length > 1 ? '<small>Auch richtig: ' + esc(it.acc.slice(1).join(' / ')) + '</small>' : ''}<small>${esc(it.rule)}</small><small>${stt.m ? 'Gemeistert.' : clean ? 'Noch einmal richtig, dann ist sie gemeistert.' : 'Kommt in 3 Karten wieder.'}</small>`);
      let adv = false; const nxt = () => { if (adv) return; adv = true; step(); };
      go.textContent = 'Weiter'; go.onclick = nxt; if (clean) setTimeout(nxt, 1200); if (!clean && (it.sec === 'G3' || it.sec === 'G4')) fb.append(h('button', {class: 'btn', type: 'button', onclick: () => { stt.s = 1; stt.last = GS.pos; stt.m = false; gsave(); fb.append(h('p', {}, 'Als richtig gewertet (eigene Variante). Die Karte kommt noch einmal.')); }}, 'Meine Variante war auch richtig'));
      show.disabled = true; if (inp) inp.disabled = true; inps.forEach(x => x.disabled = true); opts && [...opts.children].forEach(b => b.disabled = true);
    };
    const check = () => {
      if (done) return; const val = typed ? (it.gaps ? inps.map(x => x.value).join(' ') : inp.value) : chosen; if (!val || !String(val).trim() || (it.gaps && inps.some(x => !x.value.trim()))) return;
      const gl = it.gaps || null, ok = gl ? gl.every((a, k) => accepts(inps[k].value, a.join('|'))) : accepts(val, it.acc.join('|'));
      if (ok) return finish(!hint, hint ? 'Richtig, aber mit Hinweis. Zählt nicht.' : 'Richtig.');
      const trap = typed && (it.gaps ? it.gaps.some((a, k) => !accepts(inps[k].value, a.join('|')) && (trapFix(inps[k].value, a.join('|')) || isNear(inps[k].value, a.join('|')))) : (trapFix(val, it.acc.join('|')) || isNear(val, it.acc.join('|'))));
      finish(false, trap ? '<span class="trap">Spelling Trap</span> Rechtschreibung zählt, „fast richtig“ gibt keinen Punkt.' : 'Nicht ganz.');
    };
    const showSol = () => { if (done) return; hint = true; finish(false, 'Lösung angesehen. Das zählt als Fehler.'); };
    const go = h('button', {class: 'btn primary', type: 'button', onclick: check}, 'Prüfen'), show = h('button', {class: 'btn ghost', type: 'button', onclick: showSol}, 'Lösung zeigen');
    let opts = null;
    if (typed && it.gaps) { inps = it.gaps.map((a, k) => h('input', {class: 'txt', type: 'text', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', placeholder: `Lücke ${k + 1} …`, onkeydown: e => { if (e.key === 'Enter') (done ? go.click() : check)(); }})); inp = h('div', {}, inps); }
    else if (typed) inp = h('input', {class: 'txt', type: 'text', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', placeholder: it.sec === 'T1' ? 'English …' : 'Deine Antwort …', onkeydown: e => { if (e.key === 'Enter') (done ? go.click() : check)(); }});
    else opts = h('div', {class: 'opts'}, it.opts.map(o => h('button', {class: 'btn', type: 'button', onclick: e => { chosen = o; [...opts.children].forEach(c => c.classList.remove('primary')); e.currentTarget.classList.add('primary'); check(); }}, o)));
    const bank = sec.bank && (it.sec === 'V1' || it.sec === 'V5') ? h('p', {class: 'hint'}, 'Wortkasten: ' + shuffle(sec.bank).join(' · ')) : null;
    setPage(h('h1', {}, 'Frau Grüner Klausur'), h('p', {class: 'hint'}, `${GD.items.filter(i => gst(i.id).m).length}/${GD.items.length} gemeistert · noch ${queue.length} Karten in dieser Runde`), h('div', {class: 'card'}, h('p', {class: 'hint'}, `${sec.id} · ${sec.title} `, gBadge(it)), h('p', {class: 'de'}, it.prompt), gSrc(it), bank, inp, opts, fb, h('div', {class: 'row'}, go, show), h('div', {class: 'row noprint'}, h('button', {class: 'btn ghost', onclick: gView}, 'Beenden'))));
    if (inp) setTimeout(() => (inps[0] || inp).focus(), 50);
  };
  step();
}
/* ---------- 70 tense sentences with clickable vocabulary (own storage key) ---------- */
const TK = 'tense70_v1'; let TS = {done: {}, wrong: {}};
try { Object.assign(TS, JSON.parse(localStorage.getItem(TK)) || {}); } catch (e) {}
const tsave = () => { try { localStorage.setItem(TK, JSON.stringify(TS)); } catch (e) {} };
let TD = null;
function viewTenses() {
  (TD ? Promise.resolve(TD) : fetch('data/tenses.json').then(r => r.json()).then(d => (TD = d))).then(tMenu)
    .catch(() => setPage(h('h1', {}, 'Zeitformen-Sätze'), h('p', {class: 'lead'}, 'Daten nicht geladen. Einmal online öffnen, danach geht es offline.')));
}
function tMenu() {
  const n = TD.length, ok = Object.keys(TS.done).length, bad = Object.keys(TS.wrong).length;
  setPage(h('h1', {}, 'Zeitformen-Sätze'), h('p', {class: 'lead'}, `${n} Sätze. Wähle die richtige Form: Past Simple, Present Perfect Simple oder Present Perfect Progressive. Tippe auf ein markiertes Wort, um die deutsche Übersetzung zu sehen.`),
    h('div', {class: 'card'}, h('p', {}, `Richtig gelöst: ${ok}/${n} · Offene Fehler: ${bad}`),
      h('div', {class: 'row'}, h('button', {class: 'btn primary', onclick: () => tRun(TD.filter(x => !TS.done[x.id]))}, 'Weiter (offene Sätze)'), h('button', {class: 'btn', onclick: () => tRun(shuffle(TD))}, 'Alle gemischt'),
        h('button', {class: 'btn', disabled: !bad, onclick: () => tRun(TD.filter(x => TS.wrong[x.id]))}, `Nur Fehler (${bad})`), h('button', {class: 'btn ghost', onclick: () => { if (confirm('Fortschritt zurücksetzen?')) { TS = {done: {}, wrong: {}}; tsave(); tMenu(); } }}, 'Zurücksetzen'))));
}
function tSentence(it) {
  const p = h('p', {class: 'de'}), pop = h('div', {class: 'fb info show', style: 'display:none'}); let rest = it.s;
  const vs = (it.v || []).map(([w, de]) => ({w, de, i: rest.toLowerCase().indexOf(w.toLowerCase())})).filter(x => x.i >= 0).sort((a, b) => a.i - b.i);
  let pos = 0;
  vs.forEach(x => {
    if (x.i < pos) return;
    p.append(document.createTextNode(rest.slice(pos, x.i)));
    p.append(h('button', {type: 'button', class: 'vw', onclick: () => { pop.style.display = 'block'; pop.innerHTML = `<b>${esc(x.w)}</b> = ${esc(x.de)}`; }}, rest.slice(x.i, x.i + x.w.length)));
    pos = x.i + x.w.length;
  });
  p.append(document.createTextNode(rest.slice(pos)));
  return [p, pop];
}
function tRun(queue) {
  queue = queue.slice(); const total = queue.length; let seen = 0;
  const step = () => {
    if (!queue.length) return setPage(h('h1', {}, 'Runde fertig'), h('div', {class: 'card'}, h('p', {}, `Gesamt richtig gelöst: ${Object.keys(TS.done).length}/${TD.length}. Offene Fehler: ${Object.keys(TS.wrong).length}.`)), h('button', {class: 'btn primary', onclick: tMenu}, 'Zurück'));
    const it = queue.shift(), fb = fbBox(); let answered = false;
    const [p, pop] = tSentence(it);
    const opts = h('div', {class: 'opts'}, shuffle(it.o).map(o => h('button', {class: 'btn', type: 'button', onclick: e => {
      if (answered) return; answered = true; const ok = o === it.a; seen++;
      if (ok) { TS.done[it.id] = 1; delete TS.wrong[it.id]; } else { TS.wrong[it.id] = 1; queue.splice(Math.min(3, queue.length), 0, it); }
      tsave(); e.currentTarget.classList.add('primary'); [...opts.children].forEach(b => b.disabled = true);
      showFb(fb, ok ? 'ok' : 'bad', `${ok ? 'Richtig' : 'Nicht ganz'}: <b>${esc(it.a)}</b><small>${esc(it.why)}</small>` + (it.v || []).map(([w, de]) => `<small>${esc(w)} = ${esc(de)}</small>`).join(''));
      next.style.display = ''; if (ok) setTimeout(go, 800);
    }}, o)));
    let adv = false; const go = () => { if (adv) return; adv = true; step(); };
    const next = h('button', {class: 'btn primary', type: 'button', style: 'display:none', onclick: go}, 'Weiter');
    setPage(h('h1', {}, 'Zeitformen-Sätze'), h('p', {class: 'hint'}, `Noch ${queue.length + 1} in dieser Runde · richtig gelöst ${Object.keys(TS.done).length}/${TD.length}`), h('div', {class: 'card'}, p, pop, opts, fb, h('div', {class: 'row'}, next, h('button', {class: 'btn ghost', onclick: tMenu}, 'Beenden'))));
  };
  step();
}

const ROUTES = {tenses: viewTenses, gruener: viewGruener, learn: viewLearn, drill: viewDrill, cards: viewCards, letter: viewLetter, mock: viewMock, weak: viewWeak, cheat: viewCheat};
function route() {
  app().onkeydown = null;
  const r = (location.hash || '#learn').slice(1), name = ROUTES[r] ? r : 'learn';
  document.querySelectorAll('#nav a').forEach(a => a.getAttribute('data-r') === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  ROUTES[name]();
}
function applyTheme() { if (S.theme) document.documentElement.setAttribute('data-theme', S.theme); else document.documentElement.removeAttribute('data-theme'); }
applyTheme();
$('#theme').addEventListener('click', () => { const dark = document.documentElement.getAttribute('data-theme') === 'dark' || (!S.theme && matchMedia('(prefers-color-scheme:dark)').matches); S.theme = dark ? 'light' : 'dark'; save(); applyTheme(); });
window.addEventListener('hashchange', route);
Promise.all(['grammar', 'vocab', 'extra', 'r2', 'r4', 'c1', 'r5', 'inbox'].map(n => fetch('data/' + n + '.json').then(r => r.json()).catch(() => n === 'inbox' ? [] : Promise.reject(n)))).then(([g, v, x, r, r4, c1, r5, inbox]) => {
  G = Object.assign(g, x);
  ['gap', 'mc', 'trans', 'transform', 'wordbank', 'opt3', 'opt2', 'missing', 'verbbank'].forEach(k => { G[k] = (G[k] || []).concat(r[k] || [], r5[k] || []); });
  G.letterDrills = r5.letterDrills || [];
  G.mocks = (r.mocks || []).concat([Object.assign(r4.mock, {btn: 'Zusatz: Klausur 4 (erweitert, 65 P.)'})]);
  /* exam_eligible gate: excluded topics, abbreviations and multi-translation prompts never reach cards, drills or mocks */
  G.letters = (G.letters || []).concat([r4.mock.letter]); G.models = (G.models || []).concat([r4.mock.letter_model]);
  ALLV = v.concat(r.vocab || [], c1, inbox || []); ALLV.sort((a, b) => (a.rank || 9999) - (b.rank || 9999)); rebuildV(); route();
})
  .catch(() => { app().textContent = 'Inhalte konnten nicht geladen werden. Bitte einmal mit Internet öffnen.'; });
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
document.addEventListener('focusin', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) setTimeout(() => { try { e.target.scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (x) {} }, 300); });
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || document.getElementById('upd')) return;
    const b = h('button', {id: 'upd', class: 'btn primary noprint', style: 'position:fixed;left:12px;right:12px;bottom:76px;z-index:50;min-height:48px', onclick: () => location.reload()}, 'Neue Version, tippen zum Neuladen');
    document.body.append(b);
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {}));
}

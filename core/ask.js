/**
 * Asking the assistant: what the panel of a topic (tutor.js) and the page „Fragen“ (fragen.js) share.
 * 1 answer text  2 what goes to the server  3 the server  4 createAsker: one question from photo to stored answer, over all devices
 * 5 drawing a talk  6 createComposer: field, photos, speech
 */
import { h } from './ui.js';
import { icon } from './icons.js';
import { tx } from './math.js';
import { rich, questionsOf } from './walk.js';
import { showAnswer, rubricOf } from './answer.js';
import { createRoom } from './live.js';
import { shrink, strips, listen, keep, MANY } from './media.js';
import { saveMistake, dropMistake } from './errbook.js';
import { TUTOR } from './tutor-url.js';

export const MAX = { brief: 9000, page: 5000, task: 4000, text: 1500, messages: 10, known: 1200, skills: 12 };
export const CHECK = 'Stimmt meine Rechnung? Wo ist mein Fehler?', FREE = '_frei';

/* ---------- 1 answer text: the one place where it becomes nodes ---------- */
/** Models write lists and headings in many ways; this brings them to "- ", "1. " and **bold**. */
export function tidy(s) {
  const t = String(s ?? '').replace(/\r/g, '').replace(/^[ \t]*[*•][ \t]+/gm, '- ').replace(/^[ \t]+(?=(?:- |\d+[.)] ))/gm, '').replace(/^(\d+)\) /gm, '$1. ')
    .replace(/^#{1,6}[ \t]+(.*)$/gm, (_, x) => `**${x.replace(/\*\*/g, '')}**`).replace(/`([^`\n]+)`/g, '$1').replace(/\n{2,}(?=(?:- |\d+\. ))/g, '\n');
  const i = (t.match(/\*\*/g) || []).length % 2 ? t.lastIndexOf('**') : -1; // bold that is not closed yet while the answer comes in
  return i < 0 ? t : t.slice(0, i) + t.slice(i + 2);
}
/** Every answer goes through here. Text nodes only; whatever rich() learns to draw, such as formulas, works here too. */
export const renderAnswer = (text) => rich(tidy(text));

/* ---------- 2 plain text for the server ---------- */
/** Shortens at the end of a line or sentence, never longer than n. */
export function cut(s, n) {
  s = String(s ?? '').trim(); if (s.length <= n) return s;
  const p = s.slice(0, n - 2), i = Math.max(p.lastIndexOf('\n'), p.lastIndexOf('. ') + 1);
  return (i > n * 0.6 ? p.slice(0, i) : p.slice(0, Math.max(p.lastIndexOf(' '), n * 0.5))).trimEnd() + ' …';
}
const li = (a) => [].concat(a || []).map((x) => '- ' + x).join('\n'), ol = (a) => [].concat(a || []).map((x, i) => `${i + 1}. ${x}`).join('\n');
const part = (name, s) => (s ? `${name}:\n${s}` : ''); export const join = (a, sep = '\n\n') => a.filter(Boolean).join(sep);
const flat = (v) => (v == null ? '' : typeof v !== 'object' ? String(v) : Array.isArray(v) ? v.map(flat).join('\n') : Object.entries(v).map(([k, x]) => `${k}: ${flat(x)}`).join('\n'));
const rows = (t) => (t ? [t.head, ...t.rows].map((r) => r.join(' | ')).join('\n') : '');
const figText = (f) => (!f ? '' : f.k === 'cmp' ? rows({ head: f.h, rows: f.r }) : f.k === 'flow' || f.k === 'stack' ? f.n.map((x) => [].concat(x).slice(0, 2).filter(Boolean).join(': ')).join(f.k === 'flow' ? ' → ' : '\n') : f.cap || '');
export const askText = (q) => `${q[0]}\n  Richtig: ${q[1][0]}${q[2] ? `\n  Grund: ${q[2]}` : ''}`;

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
const STOP = new Set('aber alle also auch beim bitte dann dass dein deine denn dieser dieses doch eine einen einer eines etwas fehler frage ganz gibt haben hier ihre immer jetzt kann kannst kommt machen mehr mein meine meinen muss nach nicht noch oder rechnung schon sein sich sind stimmt über unter wann warum welche wenn werden wieso wird wozu zwischen'.split(' '));
const words = (s) => [...new Set(String(s).toLowerCase().match(/[\p{L}\d]{4,}/gu) || [])].filter((w) => !STOP.has(w));
/** A question about the whole subject: every topic by name, and what is known about the topics the question talks about. */
export function freeBrief(D, question) {
  const ask = words(question), near = D.types.map((t) => {
    const W = D.learn?.walk?.[t.id], title = words(t.title + ' ' + (t.topic || '')), all = words(join([t.title, t.topic, ...(W?.r || []), W?.m, ...(W?.s || []).map((s) => s[0])], ' ')), hit = (l, w) => l.some((x) => x === w || (w.length > 5 && x.length > 5 && (x.startsWith(w.slice(0, -2)) || w.startsWith(x.slice(0, -2)))));
    return { t, n: ask.reduce((s, w) => s + (hit(title, w) ? 3 : hit(all, w) ? 1 : 0), 0) }; }).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 4);
  return cut(join([part('Alle Themen des Fachs', li(D.types.map((t) => t.title))), ...near.map(({ t }) => cut(briefOf(D, t), Math.floor(5600 / near.length)))]), MAX.brief);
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

/* ---------- 3 the server ---------- */
export const SAY = { off: 'Du bist gerade offline. Deine Frage bleibt hier stehen.', net: 'Der Tutor ist gerade nicht erreichbar. Versuch es gleich nochmal.', busy: 'Der Tutor ist gerade überlastet. Versuch es in einer Minute nochmal.', limit: 'Gerade sind keine Fragen mehr frei. Versuch es später nochmal.', login: 'Die Anmeldung beim Tutor hat nicht geklappt. Lade die Seite neu.', long: 'Das war zu lang. Kürze deine Frage etwas.', bad: 'Diese Frage kam nicht an. Schreib sie etwas anders.',
  unread: 'Auf dem Foto war nichts zu lesen. Geh näher ran und achte auf gutes Licht.', pic: 'Dieses Bild lässt sich nicht öffnen. Mach ein neues Foto.', mic: 'Erlaube das Mikrofon in den Einstellungen, oder tippe deine Frage.', silent: 'Ich habe nichts gehört. Sprich nochmal, oder tippe deine Frage.', many: `Mehr als ${MANY} Fotos gehen nicht auf einmal.` };
export class Trouble extends Error { constructor(kind) { super(kind); this.kind = SAY[kind] ? kind : 'busy'; } }
const CODE = { 400: 'bad', 401: 'login', 413: 'long', 429: 'limit' };
async function send(token, path, body, signal) {
  if (navigator.onLine === false) throw new Trouble('off');
  const res = await fetch(TUTOR + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body), signal });
  if (!res.ok) { const j = await res.json().catch(() => null); throw new Trouble(CODE[res.status] || (['unread', 'silent', 'limit'].includes(j?.error) ? j.error : 'busy')); }
  return res;
}
const plainTrouble = (e) => (e instanceof Trouble ? e : new Trouble(navigator.onLine === false ? 'off' : 'net'));
/** One answer. on: { step(name), read(text), text(all so far) }. Resolves to { text, left, read, mistake }. */
async function stream(body, token, ctrl, on) {
  let quiet; const alive = () => { clearTimeout(quiet); quiet = setTimeout(() => ctrl.abort('slow'), body.images ? 60000 : 30000); };
  try {
    alive(); const res = await send(token, '/v1/ask', body, ctrl.signal), rd = res.body.getReader(), dec = new TextDecoder(); let buf = '', text = '', read = '', mistake = null;
    for (;;) {
      const { done, value } = await rd.read(); alive(); buf += dec.decode(value, { stream: !done }); const lines = buf.split('\n'); buf = done ? '' : lines.pop();
      for (const l of lines) {
        if (!l.startsWith('data:')) continue; let d; try { d = JSON.parse(l.slice(5)); } catch { continue; }
        if (d.error) throw new Trouble(d.error); if (d.step) on.step?.(d.step); if (d.read) on.read?.((read = String(d.read))); if (d.mistake) mistake = d.mistake; if (d.t) on.text((text += d.t));
        if (d.done) { if (!text.trim()) throw new Trouble('busy'); return { text: text.trim(), left: d.left, read, mistake }; }
      }
      if (done) throw new Trouble('net'); // cut off in the middle
    }
  } catch (e) { throw plainTrouble(e); } finally { clearTimeout(quiet); }
}
async function hear(token, audio, hint) {
  for (let i = 0; ; i++) try { return ((await (await send(token, '/v1/hear', { audio, lang: 'de', hint: cut(hint, 200) }, AbortSignal.timeout?.(45000))).json()).text || '').trim(); }
  catch (e) { const t = plainTrouble(e); if (i || t.kind !== 'net') throw t; } // spoken once is spoken: one more try before he has to repeat it
}

/* ---------- 4 one question, over all devices ---------- */
/** Of an own mistake: then the answer is looked through for something to practise, without being asked. */
const OWN = /\b(mein|meine|meinen|meinem)\b[^.?!]{0,40}\b(fehler|falsch)|was (war|ist|habe ich|hab ich)[^.?!]{0,30}falsch|falsch gemacht|warum[^.?!]{0,30}falsch/i;
const LATE = 6000, SILENT = 26000, OLD = 15 * 60000;

/**
 * The page tells: storeOf(subject) -> store or null; context(run, live) -> { lang, mode, hide, brief, page, task, skills } for answering here, live true = the open page;
 * here(run): this task is open here right now; any: also finish what another device left lying.
 * The page hears: changed(run), grew(run), begin(run) -> function for the first word, opened(run): a question from elsewhere starts here,
 * done(run, answer, { entry, fresh }), failed(run, kind), room(): somebody came or went.
 * A run: { id, subject, topic, title, q, pics: [{ id, blob }], tq, mine, phase: send | sent | work | away, step, text, read }
 */
export function createAsker({ box, desk, storeOf, context, here, any = false, on }) {
  const runs = new Map(), late = new Map(), settled = new Set(), clock = () => performance.now();
  const room = createRoom({ box, desk, news, busy: () => runs.size > 0, change: () => on.room?.() });
  const list = (topic, subject) => [...runs.values()].filter((r) => r.topic === topic && r.subject === subject).sort((a, b) => a.tq - b.tq);

  function body(run, ctx, images) {
    const old = storeOf(run.subject)?.state.chat?.[run.topic] || [], msgs = [...old.filter((m) => m.t < run.tq), { role: 'user', text: run.q }].slice(-MAX.messages).map((m) => ({ role: m.role, text: cut(m.text, MAX.text) })); while (msgs[0].role !== 'user') msgs.shift();
    const { lang, brief, page, task, hide, skills, mode, known } = ctx; return { subject: run.subject, topic: run.topic, title: run.title, lang, brief, page, task, hide, messages: msgs, ...(known ? { known: cut(known, MAX.known) } : {}), ...(images.length ? { images, mode: mode || '', skills: (skills || []).slice(0, MAX.skills) } : {}) };
  }

  /** Answers here. The room, if there is one, hears of every step; whoever loses the question to another device stops. */
  async function work(run, ctx) {
    if (run.phase === 'work') return; Object.assign(run, { phase: 'work', step: '', text: '', read: '', ctrl: new AbortController() }); const word = on.begin?.(run); on.changed(run);
    let free; const over = new Promise((r) => { free = r; }); navigator.locks?.request('ask:' + run.id, () => over); // another page of this device sees that somebody works on it
    const tell = async (s) => { run.step = s; on.changed(run); if (run.held && (await room.step(run.id, s)) === 'lost') give(run); }, beat = setInterval(() => { if (run.held) tell(run.step || 'write'); }, 9000);
    try {
      ctx ||= await context(run, here(run)); if (!ctx) throw new Trouble('net');
      const blobs = await Promise.all(run.pics.map((p) => p.blob || room.pic(p.id).then((x) => x?.blob))); if (blobs.some((b) => !b)) throw new Trouble('net');
      const images = blobs.length ? await strips(blobs) : [], out = await stream(body(run, ctx, images), box.token, run.ctrl, { step: tell, read: (t) => { run.read = t; }, text: (t) => { if (!run.text) word?.(); run.text = t; on.grew(run); } });
      if (runs.get(run.id) !== run || run.phase !== 'work') return;
      const answer = { ...out, ta: Math.max(Date.now(), run.tq + 1) }; clearInterval(beat);
      const known = run.sharing ? await Promise.race([run.sharing, new Promise((r) => { setTimeout(() => r('later'), 1500); })]) : run.held;
      if (known === 'later') run.sharing.then((ok) => ok && room.done(run.id, answer)); // answered before the photo was up: the others get it afterwards
      else if (known) { const r = await room.done(run.id, answer); if (r === 'lost') return give(run); if (r === 'down') late.set(run.id, answer); }
      if (runs.get(run.id) === run) finish(run, answer);
    } catch (e) {
      if (runs.get(run.id) !== run || run.phase !== 'work') return; const kind = SAY[e.kind] ? e.kind : plainTrouble(e).kind, off = kind === 'net' || kind === 'off';
      if (!run.mine && off) return give(run); // the connection of this device: another one may do better
      if (run.held) room.fail(run.id, kind);
      runs.delete(run.id); settled.add(run.id); on.failed(run, kind); on.changed(run);
    } finally { clearInterval(beat); free(); }
  }
  /** Another device has it now. */
  function give(run) { if (run.phase !== 'work') return; run.phase = 'away'; run.held = false; run.text = ''; run.seen = clock(); run.ctrl.abort(); on.changed(run); }

  function finish(run, a, fresh = true) {
    runs.delete(run.id); settled.add(run.id); const s = storeOf(run.subject), pics = run.pics.map((p) => p.id); let entry = null;
    if (s) { s.addTurn(run.topic, { tq: run.tq, ta: a.ta, q: run.q, a: a.text, ...(pics.length ? { pics } : {}), ...(a.read ? { read: a.read } : {}) }); if (a.mistake) entry = saveMistake(s, run.topic, a.mistake, { ta: a.ta, pic: pics[0] || null, src: pics.length ? 'foto' : 'frage' }); }
    on.done(run, a, { entry, fresh }); on.changed(run);
    if (s && run.phase === 'work' && !pics.length && !entry && OWN.test(run.q)) note(run).catch(() => {}); // nobody asked for it, so nobody hears of a failure
  }

  /** Was a mistake of his explained here? Saves it; resolves to the entry or null. */
  async function note({ subject, topic, title }, skills) {
    const s = storeOf(subject), talk = (s?.state.chat?.[topic] || []).slice(-6), ta = talk.at(-1)?.t; if (talk.at(-1)?.role !== 'assistant') return null;
    const all = skills || (await context({ subject, topic, title }, false).catch(() => null))?.skills || [];
    const { mistake } = await (await send(box.token, '/v1/note', { subject, topic, title, talk: talk.map((m) => ({ role: m.role, text: cut(m.text, MAX.text) })), skills: all.slice(0, MAX.skills) }, AbortSignal.timeout?.(40000)).catch((e) => { throw plainTrouble(e); })).json();
    const entry = mistake && saveMistake(storeOf(subject), topic, mistake, { ta, src: 'frage' }); if (entry) on.changed({ subject, topic }); return entry || null;
  }

  /** Shares a question that is answered here, next to the answering. Resolves to true once it is ours in the room. */
  async function share(run, card, up) { try { await up; await room.post(run.id, card); if (await room.take(run.id)) { run.held = true; if (run.step) room.step(run.id, run.step); return true; } give(run); } catch { /* works alone */ } return false; }

  /** A new question from this device. ctx: known context, for example from the desk of the other device. */
  async function ask({ subject, topic, title, q, pics = [], ctx = null, alone = false }) {
    const s = storeOf(subject), old = s?.state.chat?.[topic]?.at(-1)?.t || 0, tq = Math.max(Date.now(), old + 1, (s?.state.chatAt?.[topic] || 0) + 1), run = { id: crypto.randomUUID(), subject, topic, title, q: q.slice(0, MAX.text), pics, tq, mine: true, phase: 'send', step: '', text: '', read: '', ctx };
    runs.set(run.id, run); const card = { v: 1, subject, topic, title, text: run.q, pics: pics.map((p) => p.id), tq, self: alone }, up = Promise.all(pics.map((p) => p.up || room.putPic(p.id, p.blob))); up.catch(() => {});
    if (ctx && pics.length) keep.set('ctx', { id: run.id, ctx });
    if (alone || !room.up) { run.sharing = room.up ? share(run, card, up) : null; work(run, ctx); return run; }
    on.changed(run);
    try { await up; await room.post(run.id, card); if (run.phase === 'send') { run.phase = 'sent'; run.at = clock(); on.changed(run); } room.nudge(); setTimeout(room.poll, LATE + 150); } catch { run.held = true; work(run, ctx); } // held: it may have arrived all the same, then done() finds out
    return run;
  }

  /** What changed in the room. */
  async function news(items, now) {
    for (const it of items) {
      const b = it.body, known = runs.get(it.id), old = now - it.t > OLD; if (settled.has(it.id)) { if (late.has(it.id) && it.state !== 'done') { room.done(it.id, late.get(it.id)); late.delete(it.id); } continue; }
      const run = known || { id: it.id, subject: b.subject, topic: b.topic, title: b.title, q: b.text, pics: (b.pics || []).map((id) => ({ id })), tq: b.tq, mine: it.from === room.me, self: b.self, phase: 'sent', step: '', text: '', read: '' };
      if (it.state === 'done') { if (!it.answer?.text) continue; if (known?.phase === 'work') { known.phase = 'away'; known.ctrl.abort(); } finish(run, it.answer, !old); continue; }
      if (it.state === 'failed') { settled.add(it.id); if (known && known.phase !== 'work') { runs.delete(it.id); if (known.mine) on.failed(known, it.step); on.changed(known); } continue; }
      if (old && !known || !storeOf(b.subject)) continue;
      runs.set(it.id, run); if (it.seq !== run.item?.seq) run.seen = clock(); run.item = it; run.when = clock() - (now - it.t);
      if (run.phase !== 'work') { run.phase = it.state === 'taken' ? 'away' : 'sent'; run.step = it.step || ''; on.changed(run); }
    }
    for (const run of runs.values()) { if (run.phase === 'work') continue; if (run.when !== undefined && clock() - run.when > OLD) { runs.delete(run.id); on.changed(run); } else if (!run.trying && (run.item || run.phase === 'sent')) consider(run); }
    if (!runs.size) room.mark();
  }
  /** Held by this device, but no page of it works on it: the page was loaded again in the middle. */
  const orphan = async (run) => run.item?.by === room.me && navigator.locks && !(await navigator.locks.query()).held.some((l) => l.name === 'ask:' + run.id);
  /** The device where the task is open answers at once; the one that asked after 6 s; a silent holder loses it. */
  async function consider(run) {
    const age = clock() - (run.when ?? run.at ?? clock()), open = here(run), taken = run.item?.state === 'taken', own = open || run.mine || any, want = taken ? own && (clock() - run.seen > SILENT || run.item.by === room.me) : open && !run.self || age > LATE && (open || run.mine || any && age > LATE * 2);
    if (!want) return; run.trying = true;
    try {
      if (taken && run.item.by === room.me && !(await orphan(run))) return;
      if (!(await room.take(run.id))) { if (taken) run.seen = clock() - SILENT + 5000; return; }
      if (runs.get(run.id) !== run) return; run.held = true; if (!run.mine) on.opened?.(run);
      work(run, open ? null : run.ctx || (await keep.get('ctx').then((x) => (x?.id === run.id ? x.ctx : null))));
    } catch { if (run.mine && !taken && age > LATE * 2 && run.phase !== 'work') { run.held = true; work(run, run.ctx); } /* the room went away meanwhile; otherwise the next round */ } finally { run.trying = false; }
  }

  return { room, runs: list, ask, note, start: () => room.start(), hear: (audio, hint) => hear(box.token, audio, hint),
    /** The talk was cleared: whatever still runs in it ends without an answer. */
    drop(topic, subject) { for (const r of list(topic, subject)) { runs.delete(r.id); settled.add(r.id); r.ctrl?.abort(); if (r.held) room.fail(r.id, 'gone'); } } };
}

/* ---------- 5 drawing a talk ---------- */
/** Large view of a photo: the whole sheet, a tap makes it as wide as it really is. */
function openPhoto(url) {
  const img = h('img', { src: url, alt: 'Dein Foto', onclick: () => d.classList.toggle('near') }), d = h('dialog', { class: 'ph-big', 'aria-label': 'Foto' }, h('div', {}, img), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Foto schließen', onclick: () => d.close() }, icon('cross')));
  d.addEventListener('click', (e) => { if (e.target !== img) d.close(); }); d.addEventListener('keydown', (e) => e.stopPropagation()); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
}
export function thumb(room, id) {
  const img = h('img', { alt: '', decoding: 'async' }), b = h('button', { class: 'ph', type: 'button', disabled: true, 'aria-label': 'Foto groß ansehen', onclick: () => openPhoto(img.src) }, img), set = (u) => { img.src = u; b.disabled = false; };
  const u = room.url(id); if (u) set(u); else room.pic(id).then((p) => { if (p) set(p.url); else b.replaceWith(h('span', { class: 'ph none' }, icon('photo', 22), h('span', { class: 'vh' }, 'Foto nicht mehr da'))); });
  return b;
}
const question = (room, q, pics) => h('div', { class: 'tut-q' + (pics?.length === 1 ? ' one' : '') }, h('span', { class: 'vh' }, 'Du: '), pics?.length ? h('span', { class: 'phs' }, pics.map((id) => thumb(room, id))) : null, h('span', { class: 'tut-qt' }, q));
const asRead = (read) => h('details', { class: 'tut-read' }, h('summary', {}, 'So habe ich dein Blatt gelesen'), h('div', {}, read.split('\n').filter((x) => x.trim()).map((l) => h('p', {}, tx(l)))));
const STEPS = [['read', 'Ich lese dein Blatt …'], ['check', 'Ich prüfe die Rechnung …']];
function waiting(run) {
  if (run.phase === 'send') return h('p', { class: 'hint' }, run.pics.length ? 'Dein Foto wird geschickt …' : 'Einen Moment …');
  if (run.phase === 'sent') return h('p', { class: 'hint' }, run.mine ? 'Angekommen. Die Antwort kommt hier und auf dem anderen Gerät.' : 'Einen Moment …');
  if (!run.pics.length) return h('p', { class: 'hint' }, 'Einen Moment …');
  const at = run.step && run.step !== 'read' ? 1 : 0; return h('ol', { class: 'tut-steps' }, STEPS.map(([, t], i) => h('li', { class: i < at ? 'ok' : i === at ? 'now' : '' }, h('i', { 'aria-hidden': 'true' }, i < at ? icon('check', 14, 3.4) : null), t)));
}
/**
 * Draws talks. The nodes of a finished question stay the same as long as nothing changed, so an opened line stays open.
 * link(id): address of a saved mistake.
 */
export function createTalkView({ room, link, changed }) {
  const made = new Map();
  /** Messages as pairs. Two answers to one question can only come from two devices that lost each other; the last one counts. */
  const pairs = (msgs) => { const out = []; for (const m of msgs) { const l = out.at(-1); if (m.role === 'user' || !l) out.push(m.role === 'user' ? { q: m } : { a: m }); else l.a = m; } return out; };
  const errOf = (store, ta) => { const x = Object.entries(store.state.errs || {}).find(([, e]) => !e.off && (e.seen || []).includes(ta)); return x ? { id: x[0], ...x[1] } : null; };
  /** Only the name of the mistake: what is right can be the result of the task he still works on. The way to the book, where it stands, comes after checking. */
  function mistake(store, e, hide) {
    return h('div', { class: 'tut-mk' }, h('p', {}, h('span', {}, 'Im Fehlerheft: '), h('b', {}, tx(e.title))), hide ? null : h('a', { href: link(e.id) }, 'Üben'), h('button', { type: 'button', onclick: () => { dropMistake(store, e.id); changed(); } }, 'Entfernen'));
  }
  return {
    errOf, /** newest: the last pair first, for the phone. hide: the task is still open. */
    nodes(store, topic, runs, { newest = false, hide = false } = {}) {
      const out = pairs(store.state.chat?.[topic] || []).map(({ q, a }) => {
        const key = `${topic}|${q?.t}|${a?.t}|${a?.text.length}`, el = made.get(key) || h('section', { class: 'tut-t' }, q ? question(room, q.text, q.pics) : null, a ? h('div', { class: 'tut-a' }, renderAnswer(a.text)) : null, a?.read || q?.read ? asRead(a?.read || q.read) : null, h('div', { class: 'tut-x' })); made.set(key, el);
        const e = a && errOf(store, a.t), x = el.querySelector('.tut-x'), now = e ? `${e.id}|${e.title}|${hide}` : ''; if ((x.dataset.e || '') !== now) { x.dataset.e = now; x.replaceChildren(...(e ? [mistake(store, e, hide)] : [])); } return el; });
      for (const run of runs) { const el = (run.el ||= h('section', { class: 'tut-t run' }, question(room, run.q, run.pics.map((p) => p.id)), h('div', { class: 'tut-a' }))), a = el.lastChild, state = run.text ? '' : `${run.phase}|${run.step}`; if (run.text) this.grow(run); else if (run.state !== state) a.replaceChildren(waiting(run)); run.state = state; out.push(el); }
      return newest ? out.reverse() : out;
    },
    reset() { made.clear(); },
    grow(run) { run.el?.lastChild.replaceChildren(...renderAnswer(run.text)); },
  };
}

/* ---------- 6 field, photos, speech ---------- */
const clockText = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/**
 * onSend(text, pics) -> false if it cannot go now. say(kind | ''): shows a problem. hint(): title for the speech recognition.
 * draft(): name of the note that keeps a chosen photo over a reload. big: two large buttons outside the field (page „Fragen“).
 */
export function createComposer({ asker, onSend, say, hint, draft, painted, big = false, label }) {
  const { room } = asker; let pics = [], mode = '', rec = null, seconds = 0, turn = 0, locked = false, timer = 0, made = false;
  const strip = h('div', { class: 'ph-strip', hidden: true }), input = h('textarea', { rows: 1, maxlength: MAX.text, placeholder: 'Deine Frage', 'aria-label': label, enterkeyhint: 'send' });
  const file = (more) => h('input', { class: 'vh', type: 'file', accept: 'image/*', ...more, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; add(l); } });
  const cam = big ? h('label', { class: 'btn ask-b' }, file({ capture: 'environment' }), icon('photo', 27, 2), h('span', {}, 'Foto machen')) : h('label', { class: 'tut-i', title: 'Foto' }, file({ multiple: true, 'aria-label': 'Foto vom Blatt' }), icon('photo', 25, 1.9));
  const more = big ? h('label', { class: 'ph-more' }, file(), icon('photo', 24), 'Noch eins') : null;
  const lib = big ? h('label', { class: 'quiet ask-lib' }, file({ multiple: true }), 'Foto aus der Mediathek') : null;
  const mic = h('button', { class: big ? 'btn ask-b' : 'tut-i', type: 'button', title: big ? null : 'Sprechen', onclick: () => (mode === 'rec' ? heard() : speak()) }), go = h('button', { class: 'tut-go', type: 'submit', 'aria-label': 'Frage senden' }, icon('send', 24, 2.4));
  const state = h('span', { role: 'status' }), time = h('b', { 'aria-hidden': 'true' }), off = h('button', { class: 'tut-i', type: 'button', 'aria-label': 'Aufnahme verwerfen', onclick: () => stop() }, icon('cross', 23));
  const line = h('div', { class: 'tut-rec', hidden: true }, off, h('i', { 'aria-hidden': 'true' }), state, time), form = h('form', { class: 'tut-f' + (big ? ' big' : ''), onsubmit: (e) => { e.preventDefault(); send(); } }, input, line, big ? null : cam, big ? null : mic, go);
  input.addEventListener('input', () => { size(); note(); }); input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  input.addEventListener('paste', (e) => { const l = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/')); if (l.length) { e.preventDefault(); add(l); } });

  /** One line next to the buttons; as soon as the text needs more, it gets the whole width. */
  function size() {
    if (!input.value) form.classList.remove('tall'); input.style.height = 'auto'; if (!form.classList.contains('tall') && input.scrollHeight > 50 && !big) { form.classList.add('tall'); }
    input.style.height = Math.min(150, Math.max(44, input.scrollHeight)) + 'px';
  }
  function paint() {
    const recs = mode === 'rec', busy = mode === 'hear' || mode === 'wait'; form.classList.toggle('rec', Boolean(mode)); input.hidden = Boolean(mode); line.hidden = !mode; off.hidden = !recs; line.classList.toggle('on', recs);
    state.textContent = recs ? 'Ich höre zu' : mode === 'hear' ? 'Ich schreibe mit …' : ''; time.textContent = recs ? clockText(seconds) : '';
    mic.replaceChildren(...(big ? [icon(recs ? 'stop' : 'mic', 27, 2), h('span', {}, recs ? 'Fertig' : 'Sprechen')] : [icon(recs ? 'stop' : 'mic', 25, 1.9)])); mic.classList.toggle('on', recs); mic.setAttribute('aria-label', recs ? 'Aufnahme beenden und fragen' : big ? 'Sprechen' : 'Frage sprechen'); mic.disabled = busy || (locked && !recs);
    cam.classList.toggle('off', Boolean(mode)); cam.querySelector('input').disabled = Boolean(mode); go.hidden = Boolean(mode); go.disabled = locked || Boolean(mode);
    strip.hidden = !pics.length; strip.replaceChildren(...pics.map((p) => (p.el ||= h('div', { class: 'ph-c' }, h('img', { alt: 'Gewähltes Foto', hidden: true }), h('button', { type: 'button', 'aria-label': 'Foto entfernen', onclick: () => { pics = pics.filter((x) => x !== p); paint(); note(); } }, h('i', {}, icon('cross', 15, 3)))))));
    if (more && pics.length && pics.length < MANY) strip.append(more);
    for (const p of pics) if (p.url) { const img = p.el.firstChild; if (img.hidden) { img.src = p.url; img.hidden = false; } }
    if (made) painted?.();
  }
  /** Shows a photo at once, makes it small and sends it ahead: when he taps "send", it is already there. */
  function add(files) {
    if (!files.length) return; say(''); if (files.length > MANY - pics.length) say('many');
    for (const f of files.slice(0, MANY - pics.length)) { const p = { id: crypto.randomUUID() }; pics.push(p); p.ready = shrink(f).then(({ blob }) => ready(p, blob)).catch(() => { pics = pics.filter((x) => x !== p); say('pic'); paint(); }); }
    paint(); if (!big && matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true }); // on the iPad the keyboard would only cover the sheet
  }
  function ready(p, blob) { p.blob = blob; p.url = room.hold(p.id, blob).url; if (room.up) { p.up = room.putPic(p.id, blob); p.up.catch(() => { p.up = null; }); } paint(); note(); }

  /** Remembers the draft on this device: iOS may throw the page away while the camera is open. */
  function note() { const k = draft(); clearTimeout(timer); timer = setTimeout(async () => { const l = pics.filter((p) => p.blob); if (!l.length && !input.value.trim()) return keep.del(k); keep.set(k, { at: Date.now(), text: input.value, pics: await Promise.all(l.map(async (p) => ({ id: p.id, buf: await p.blob.arrayBuffer() }))) }); }, 250); }
  async function restore() {
    const d = await keep.get(draft()); if (!d || Date.now() - d.at > 30 * 60000 || pics.length || input.value) return false; input.value = d.text || ''; size();
    for (const { id, buf } of d.pics || []) { const p = { id, ready: Promise.resolve() }; pics.push(p); ready(p, new Blob([buf], { type: 'image/jpeg' })); } paint(); return Boolean(d.pics?.length);
  }

  async function send(text) {
    if (mode || locked) return; const typed = (text ?? input.value).trim(); if (!typed && !pics.length) return void input.focus();
    if (pics.some((p) => !p.blob)) { mode = 'wait'; paint(); await Promise.all(pics.map((p) => p.ready)); mode = ''; paint(); if (!typed && !pics.length) return; }
    const l = pics.map(({ id, blob, up }) => ({ id, blob, up })); if (onSend(typed || CHECK, l) === false) return;
    pics = []; if (text === undefined || text === typed && input.value.trim() === typed) input.value = ''; clearTimeout(timer); keep.del(draft()); size(); paint();
  }

  async function speak() {
    if (mode || locked) return; say(''); const my = ++turn; mode = 'wait'; seconds = 0; const start = listen({ tick: (s) => { seconds = s; time.textContent = clockText(s); }, full: () => { if (my === turn) heard(); } });
    try { rec = await start; if (my !== turn) return void rec.cancel(); mode = 'rec'; paint(); mic.focus({ preventScroll: true }); } catch (e) { if (my !== turn) return; mode = ''; paint(); say(e.kind || 'mic'); }
  }
  async function heard() {
    if (mode !== 'rec') return; const my = turn, r = rec; rec = null; mode = 'hear'; paint();
    try { const text = await asker.hear(await r.stop(), hint()); if (my !== turn) return; if (!text) throw { kind: 'silent' }; mode = ''; input.value = join([input.value.trim(), text], '\n'); paint(); send(); }
    catch (e) { if (my === turn) { mode = ''; paint(); say(e.kind || 'silent'); } }
  }
  /** Ends whatever listens, without a question. */
  function stop() { turn++; rec?.cancel(); rec = null; if (mode) { mode = ''; paint(); } }

  paint(); made = true;
  return { form, strip, input, mic, cam, lib, go, size, send, stop, restore, get value() { return input.value; }, get pics() { return pics; }, get mode() { return mode; }, get empty() { return !pics.length && !input.value.trim() && !mode; },
    set(text = '', list = []) { input.value = text; pics = list; size(); paint(); },
    /** A question that failed comes back, together with what was typed meanwhile. */
    back(q, list) { const t = input.value.trim(), old = q === CHECK && list.length ? '' : q; input.value = t && old && t !== old ? `${old}\n${t}` : old || t; const have = new Set(pics.map((p) => p.id)); pics = [...list.filter((p) => p.blob && !have.has(p.id)).map((p) => ({ ...p, url: room.hold(p.id, p.blob).url, ready: Promise.resolve() })), ...pics].slice(0, MANY); size(); paint(); note(); },
    lock(on) { if (locked !== on) { locked = on; paint(); } } };
}
